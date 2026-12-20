import * as THREE from 'three';
import type { CinematicAnchor, SceneFxCue, SceneFxId } from '../game/cinematics';
import { PERSISTENT_FX } from '../game/cinematics';
import { sound } from '../game/audio';
import type { PointLightPool } from './lightPool';
import type { BuiltWorldScene } from './worldScene';

/**
 * Scene effects of the in-engine cutscenes (see game/cinematics.ts). Only lights, particles and
 * the materials of objects already in the room: no new models. Every light here is a source of
 * the shared light pool (adding real lights would recompile every shader mid-scene), and every
 * mesh is built once up front so the first cutscene does not stall on shader compilation.
 */

export interface CinematicFxContext {
  scene: THREE.Scene;
  lightPool: PointLightPool;
  getWorld: () => BuiltWorldScene | null;
  /** World position of an anchor (players' head, an object's tile centre...). */
  resolveAnchor: (anchor: CinematicAnchor, out: THREE.Vector3) => THREE.Vector3;
  /** World position of the tip of Fagatka's cigarette (her head when there is none). */
  playerEmber: (out: THREE.Vector3) => THREE.Vector3;
  /** The grading pass colour multiplier (absent with the software renderer). */
  tint?: THREE.Vector3;
}

interface ActiveFx {
  id: SceneFxId;
  t: number;
  /** Fade-out progress once the cutscene ended (persistent fx), 0..1. */
  ending: number;
  anchor?: CinematicAnchor;
  data: Record<string, unknown>;
}

const RUST = new THREE.Color(0xc2410c);
/** Multiplies a screen texture toward rust red. */
const RUST_SCREEN = new THREE.Color(1.6, 0.42, 0.18);
const SPARK_COUNT = 48;
const SPARK_LIFE = 1.1;

interface FloodEntry {
  /** Lit screens glow through `emissive`, unlit (basic) ones through `color`. */
  mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
  color: THREE.Color;
  intensity: number;
}

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export class CinematicFxDirector {
  private active: ActiveFx[] = [];
  private readonly tmp = new THREE.Vector3();
  private readonly tmp2 = new THREE.Vector3();

  // Sparks: one burst at a time (a new burst restarts it).
  private readonly sparkGeo = new THREE.BufferGeometry();
  private readonly sparkMat: THREE.PointsMaterial;
  private readonly sparks: THREE.Points;
  private readonly sparkVel = new Float32Array(SPARK_COUNT * 3);
  private readonly sparkLight = new THREE.PointLight(0xffb347, 0, 2.6, 2);

  // Embers of the last cigarette.
  private readonly emberMat = new THREE.MeshBasicMaterial({ color: 0xff4d1a, toneMapped: false });
  private readonly flyingEmber: THREE.Mesh;
  private readonly restingEmber: THREE.Mesh;
  private readonly emberLight = new THREE.PointLight(0xff3b12, 0, 2.2, 2);
  private readonly glowTex: THREE.Texture;
  private readonly glowMat: THREE.SpriteMaterial;
  private readonly playerHalo: THREE.Sprite;

  // Alarm, purple pulse, red light: pooled point lights moved around the room.
  private readonly alarmLight = new THREE.PointLight(0xff6a00, 0, 9, 1.6);
  private readonly moodLight = new THREE.PointLight(0x8b5cf6, 0, 7, 1.8);

  // Hologram build-up: a scan ring climbing the projection.
  private readonly scanRing: THREE.Mesh;

  private lastScale = 1;
  private envBase = 1;
  private envWritten = -1;
  private floodRestore: FloodEntry[] = [];

  constructor(private readonly ctx: CinematicFxContext) {
    const positions = new Float32Array(SPARK_COUNT * 3);
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.sparkMat = new THREE.PointsMaterial({
      color: 0xffc46b,
      size: 0.05,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.sparks = new THREE.Points(this.sparkGeo, this.sparkMat);
    this.sparks.frustumCulled = false;
    this.sparks.visible = false;

    const emberGeo = new THREE.SphereGeometry(0.026, 8, 6);
    this.flyingEmber = new THREE.Mesh(emberGeo, this.emberMat);
    this.restingEmber = new THREE.Mesh(emberGeo, this.emberMat);
    // A soft additive halo around each ember, so it reads in the dark from a few metres away.
    this.glowTex = makeGlowTexture();
    this.glowMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xff5a1f,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    for (const ember of [this.flyingEmber, this.restingEmber]) {
      const halo = new THREE.Sprite(this.glowMat);
      halo.scale.setScalar(0.3);
      ember.add(halo);
    }
    // Fagatka's own cigarette: the second ember of the pair.
    this.playerHalo = new THREE.Sprite(this.glowMat);
    this.playerHalo.scale.setScalar(0.26);
    this.playerHalo.visible = false;
    this.flyingEmber.visible = false;
    this.restingEmber.visible = false;

    this.scanRing = new THREE.Mesh(
      new THREE.RingGeometry(0.34, 0.4, 32),
      new THREE.MeshBasicMaterial({
        color: 0xc4b5fd,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
    );
    this.scanRing.rotation.x = -Math.PI / 2;
    this.scanRing.visible = false;

    for (const o of [this.sparks, this.flyingEmber, this.restingEmber, this.scanRing, this.playerHalo]) {
      ctx.scene.add(o);
    }
    for (const l of [this.sparkLight, this.emberLight, this.alarmLight, this.moodLight]) {
      ctx.scene.add(l);
      ctx.lightPool.addSource(l);
    }
    ctx.lightPool.scaleExempt.add(this.sparkLight.id);
    ctx.lightPool.scaleExempt.add(this.emberLight.id);
    ctx.lightPool.scaleExempt.add(this.alarmLight.id);
  }

  /** Re-registers the fx lights after the world was rebuilt (setSources forgets them). */
  reattachLights(): void {
    for (const l of [this.sparkLight, this.emberLight, this.alarmLight, this.moodLight]) {
      this.ctx.lightPool.addSource(l);
    }
  }

  get isIdle(): boolean {
    return this.active.length === 0;
  }

  trigger(cue: SceneFxCue): void {
    // A persistent fx already running (e.g. red light carried over to the next node) continues.
    const running = this.active.find((a) => a.id === cue.id && a.ending === 0);
    if (running && PERSISTENT_FX.has(cue.id)) return;
    if (running && cue.id === 'ember_arc') return;
    if (running) this.finish(running);
    const fx: ActiveFx = { id: cue.id, t: 0, ending: 0, anchor: cue.anchor, data: {} };
    this.active.push(fx);
    this.start(fx);
  }

  /** The cutscene ended: one-shot fx finish on their own, persistent ones fade out. */
  endAll(): void {
    for (const fx of this.active) {
      if (PERSISTENT_FX.has(fx.id) || fx.id === 'ember_arc') fx.ending = Math.max(fx.ending, 0.0001);
    }
  }

  private start(fx: ActiveFx): void {
    switch (fx.id) {
      case 'sparks': {
        const at = this.anchorPos(fx.anchor, this.tmp);
        const pos = this.sparkGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < SPARK_COUNT; i++) {
          pos.setXYZ(i, at.x, at.y, at.z);
          const a = Math.random() * Math.PI * 2;
          const up = 0.6 + Math.random() * 1.8;
          const out = 0.6 + Math.random() * 1.6;
          this.sparkVel[i * 3] = Math.cos(a) * out;
          this.sparkVel[i * 3 + 1] = up;
          this.sparkVel[i * 3 + 2] = Math.sin(a) * out;
        }
        pos.needsUpdate = true;
        this.sparks.visible = true;
        this.sparkLight.position.copy(at);
        // Right at the player's skin a full-strength flash would burn her out.
        fx.data.lightScale = typeof fx.anchor === 'string' ? 0.22 : 1;
        sound.playSpark();
        break;
      }
      case 'monitor_flood': {
        this.restoreFlood();
        const group = this.anchorGroup(fx.anchor);
        group?.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (!m || this.floodRestore.some((f) => f.mat === m)) continue;
            const sm = m as THREE.MeshStandardMaterial;
            if (sm.emissive) {
              if (sm.emissiveIntensity <= 0 || sm.emissive.getHex() === 0) continue;
              this.floodRestore.push({ mat: sm, color: sm.emissive.clone(), intensity: sm.emissiveIntensity });
            } else if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial && (m as THREE.MeshBasicMaterial).map) {
              // Unlit screen textures (monitor UIs).
              const bm = m as THREE.MeshBasicMaterial;
              this.floodRestore.push({ mat: bm, color: bm.color.clone(), intensity: 1 });
            }
          }
        });
        break;
      }
      case 'hologram_materialize': {
        sound.playHoloMaterialize();
        const group = this.anchorGroup(fx.anchor);
        fx.data.group = group;
        if (group) {
          fx.data.baseScaleY = group.scale.y;
          group.scale.y = 0.001;
        }
        this.anchorPos(fx.anchor, this.tmp);
        this.scanRing.position.set(this.tmp.x, 0.02, this.tmp.z);
        this.scanRing.visible = true;
        break;
      }
      case 'ember_arc': {
        this.ctx.playerEmber(this.tmp);
        fx.data.from = this.tmp.clone();
        fx.data.to = this.anchorPos(fx.anchor, this.tmp2).clone();
        this.flyingEmber.position.copy(this.tmp);
        this.flyingEmber.visible = true;
        this.restingEmber.visible = false;
        break;
      }
      case 'blackout':
        sound.playMonitorOff();
        break;
      default:
        break;
    }
    if (fx.id === 'monitor_flood') sound.playGlitch();
  }

  private finish(fx: ActiveFx): void {
    switch (fx.id) {
      case 'sparks':
        this.sparks.visible = false;
        this.sparkLight.intensity = 0;
        break;
      case 'monitor_flood':
        this.restoreFlood();
        break;
      case 'hologram_materialize': {
        const group = fx.data.group as THREE.Object3D | undefined;
        if (group) group.scale.y = (fx.data.baseScaleY as number) ?? 1;
        this.scanRing.visible = false;
        break;
      }
      case 'ember_arc':
        this.flyingEmber.visible = false;
        this.restingEmber.visible = false;
        this.playerHalo.visible = false;
        this.emberLight.intensity = 0;
        break;
      case 'alarm_sweep':
        this.alarmLight.intensity = 0;
        break;
      default:
        break;
    }
    this.active = this.active.filter((a) => a !== fx);
  }

  update(dt: number): void {
    let lightScale = 1;
    const tint = this.ctx.tint;
    let tr = 1;
    let tg = 1;
    let tb = 1;
    let mood = 0;
    const moodColor = this.moodLight.color;

    for (const fx of [...this.active]) {
      fx.t += dt;
      if (fx.ending > 0) fx.ending = Math.min(1, fx.ending + dt / 1.5);
      const fade = 1 - fx.ending;
      switch (fx.id) {
        case 'sparks': {
          const life = fx.t / SPARK_LIFE;
          if (life >= 1) {
            this.finish(fx);
            break;
          }
          const pos = this.sparkGeo.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < SPARK_COUNT; i++) {
            this.sparkVel[i * 3 + 1] -= 6.5 * dt;
            pos.setXYZ(
              i,
              pos.getX(i) + this.sparkVel[i * 3] * dt,
              Math.max(0.02, pos.getY(i) + this.sparkVel[i * 3 + 1] * dt),
              pos.getZ(i) + this.sparkVel[i * 3 + 2] * dt
            );
          }
          pos.needsUpdate = true;
          this.sparkMat.opacity = 1 - life * life;
          this.sparkLight.intensity =
            4.5 * ((fx.data.lightScale as number) ?? 1) * (1 - life) * (0.6 + Math.random() * 0.4);
          break;
        }
        case 'lights_flicker': {
          const d = 1.4;
          if (fx.t >= d) {
            this.finish(fx);
            break;
          }
          const k = Math.sin(fx.t * 47) * Math.sin(fx.t * 19.3) > 0.15 ? 0.12 : 0.85;
          lightScale *= THREE.MathUtils.lerp(k, 1, smooth((fx.t - 1.0) / 0.4));
          break;
        }
        case 'purple_pulse': {
          const pulse = Math.max(0, Math.sin(fx.t * 3.4)) * Math.exp(-fx.t * 0.35) + 0.25;
          const w = Math.min(1, fx.t * 4) * fade;
          mood = Math.max(mood, pulse * w);
          moodColor.setHex(0x8b5cf6);
          tr *= 1 + 0.06 * pulse * w;
          tg *= 1 - 0.1 * pulse * w;
          tb *= 1 + 0.14 * pulse * w;
          if (fx.ending >= 1) this.finish(fx);
          break;
        }
        case 'red_steady': {
          const w = Math.min(1, fx.t / 1.2) * fade;
          mood = Math.max(mood, 0.8 * w);
          moodColor.setHex(0xb91c1c);
          tr *= 1 + 0.12 * w;
          tg *= 1 - 0.2 * w;
          tb *= 1 - 0.24 * w;
          if (fx.ending >= 1) this.finish(fx);
          break;
        }
        case 'alarm_sweep': {
          const w = Math.min(1, fx.t / 0.5) * fade;
          let center = fx.data.center as THREE.Vector3 | undefined;
          if (!center) {
            center = new THREE.Vector3(7, 2.4, 4.5);
            const world = this.ctx.getWorld();
            if (world) {
              const box = new THREE.Box3().setFromObject(world.root);
              if (!box.isEmpty()) box.getCenter(center).setY(2.4);
            }
            fx.data.center = center;
          }
          const a = fx.t * 3.2;
          this.alarmLight.position.set(center.x + Math.cos(a) * 3.2, 2.4, center.z + Math.sin(a) * 2.2);
          const beat = 0.55 + 0.45 * Math.max(0, Math.sin(fx.t * 6.4));
          this.alarmLight.intensity = 14 * w * beat;
          tr *= 1 + 0.08 * w * beat;
          tb *= 1 - 0.1 * w * beat;
          if (fx.ending >= 1) this.finish(fx);
          break;
        }
        case 'monitor_flood': {
          const d = 2.2;
          if (fx.t >= d) {
            this.finish(fx);
            break;
          }
          const strobe = Math.sin(fx.t * 22) > 0 ? 1 : 0.45;
          const w = (1 - smooth((fx.t - 1.6) / 0.6)) * strobe;
          for (const f of this.floodRestore) {
            const sm = f.mat as THREE.MeshStandardMaterial;
            if (sm.emissive) {
              sm.emissive.copy(f.color).lerp(RUST, w);
              sm.emissiveIntensity = THREE.MathUtils.lerp(f.intensity, Math.max(1.6, f.intensity * 2), w);
            } else {
              f.mat.color.copy(f.color).lerp(RUST_SCREEN, w * 0.85);
            }
          }
          break;
        }
        case 'hologram_materialize': {
          const d = 2.2;
          const p = Math.min(1, fx.t / d);
          const group = fx.data.group as THREE.Object3D | undefined;
          if (group) {
            const base = (fx.data.baseScaleY as number) ?? 1;
            const glitch = p < 0.9 && Math.random() < 0.08 ? 0.6 : 1;
            group.scale.y = Math.max(0.001, base * smooth(p) * glitch);
          }
          this.scanRing.position.y = 0.02 + smooth(p) * 1.9;
          (this.scanRing.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - smooth((p - 0.8) / 0.2));
          mood = Math.max(mood, 0.7 * (1 - p));
          moodColor.setHex(0xa78bfa);
          if (p >= 1) this.finish(fx);
          break;
        }
        case 'ember_arc': {
          const from = fx.data.from as THREE.Vector3;
          const to = fx.data.to as THREE.Vector3;
          const d = 1.25;
          const p = Math.min(1, fx.t / d);
          if (p < 1) {
            this.tmp.lerpVectors(from, to, p);
            this.tmp.y += Math.sin(p * Math.PI) * 0.55;
            this.flyingEmber.position.copy(this.tmp);
          } else {
            this.flyingEmber.visible = false;
            this.restingEmber.visible = true;
            this.restingEmber.position.copy(to);
          }
          const glow = 0.75 + 0.25 * Math.sin(fx.t * 2.3) * Math.sin(fx.t * 5.1);
          this.playerHalo.visible = p >= 1;
          if (p >= 1) this.ctx.playerEmber(this.playerHalo.position);
          this.emberLight.position.copy(p < 1 ? this.flyingEmber.position : to);
          this.emberLight.intensity = 1.4 * glow * fade;
          this.emberMat.color.setRGB(2.4, 0.7 * glow, 0.18 * glow);
          this.glowMat.opacity = 0.55 + 0.35 * glow;
          if (fx.ending >= 1) this.finish(fx);
          break;
        }
        case 'blackout': {
          const w = smooth(fx.t / 2.4) * fade;
          lightScale *= THREE.MathUtils.lerp(1, 0.16, w);
          tr *= 1 - 0.05 * w;
          tg *= 1 - 0.16 * w;
          tb *= 1 - 0.12 * w;
          if (fx.ending >= 1) this.finish(fx);
          break;
        }
        default:
          break;
      }
    }

    // The mood light hangs above the player (wherever the camera is looking from).
    if (mood > 0.001) {
      this.ctx.resolveAnchor('player_head', this.tmp);
      this.moodLight.position.set(this.tmp.x, 2.3, this.tmp.z + 0.4);
      this.moodLight.intensity = 6 * mood;
    } else {
      this.moodLight.intensity = 0;
    }

    if (this.active.length === 0 && this.lastScale === 1 && lightScale === 1) {
      this.moodLight.intensity = 0;
      return;
    }
    this.lastScale = lightScale;
    this.ctx.lightPool.globalScale = lightScale;
    const scene = this.ctx.scene;
    if (scene.environmentIntensity !== this.envWritten) this.envBase = scene.environmentIntensity;
    this.envWritten = this.envBase * lightScale;
    scene.environmentIntensity = this.envWritten;
    this.scaleWorldLights(lightScale);
    tint?.set(tr, tg, tb);
  }

  private worldLightBase = new WeakMap<THREE.Light, number>();
  private worldLightWritten = new WeakMap<THREE.Light, number>();

  /** Ambient, hemisphere and key lights of the room (not pooled) follow the dimmer too. */
  private scaleWorldLights(scale: number): void {
    const world = this.ctx.getWorld();
    if (!world) return;
    for (const child of world.root.children) {
      const light = child as THREE.Light;
      if (!light.isLight || (light as THREE.PointLight).isPointLight) continue;
      const written = this.worldLightWritten.get(light);
      if (written === undefined || Math.abs(written - light.intensity) > 1e-6) {
        this.worldLightBase.set(light, light.intensity);
      }
      const next = (this.worldLightBase.get(light) ?? light.intensity) * scale;
      light.intensity = next;
      this.worldLightWritten.set(light, next);
    }
  }

  private restoreFlood(): void {
    for (const f of this.floodRestore) {
      const sm = f.mat as THREE.MeshStandardMaterial;
      if (sm.emissive) {
        sm.emissive.copy(f.color);
        sm.emissiveIntensity = f.intensity;
      } else {
        f.mat.color.copy(f.color);
      }
    }
    this.floodRestore = [];
  }

  private anchorPos(anchor: CinematicAnchor | undefined, out: THREE.Vector3): THREE.Vector3 {
    return this.ctx.resolveAnchor(anchor ?? 'player_head', out);
  }

  private anchorGroup(anchor: CinematicAnchor | undefined): THREE.Object3D | null {
    if (!anchor || typeof anchor === 'string' || !('interactable' in anchor)) return null;
    return this.ctx.getWorld()?.propsById.get(anchor.interactable)?.group ?? null;
  }

  /** Stops everything at once (map change under a transition, viewport teardown). */
  reset(): void {
    for (const fx of [...this.active]) this.finish(fx);
    this.ctx.lightPool.globalScale = 1;
    if (this.ctx.tint) this.ctx.tint.set(1, 1, 1);
    this.moodLight.intensity = 0;
    this.scaleWorldLights(1);
    this.lastScale = 1;
    if (this.envWritten >= 0) {
      this.ctx.scene.environmentIntensity = this.envBase;
      this.envWritten = -1;
    }
  }

  dispose(): void {
    this.reset();
    for (const o of [this.sparks, this.flyingEmber, this.restingEmber, this.scanRing, this.playerHalo]) {
      o.removeFromParent();
    }
    for (const l of [this.sparkLight, this.emberLight, this.alarmLight, this.moodLight]) {
      this.ctx.lightPool.removeSource(l);
      l.removeFromParent();
    }
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.emberMat.dispose();
    this.glowMat.dispose();
    this.glowTex.dispose();
    this.flyingEmber.geometry.dispose();
    this.scanRing.geometry.dispose();
    (this.scanRing.material as THREE.Material).dispose();
  }
}

function makeGlowTexture(): THREE.Texture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
