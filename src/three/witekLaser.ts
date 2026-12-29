import * as THREE from 'three';
import type { BossCannonState } from '../game/cyberspaceEngine';
import {
  createLaserBeamMaterial,
  createLaserSightMaterial,
  createReticleTexture,
  createScorchMaterial,
  createStreakTexture,
  createStripGeometry,
  hash,
} from './witekFx';

/**
 * WITEK-OMEGA's heavy cannon as a laser: a sight that scans out of the muzzle while it tracks and
 * hardens when it locks, a reticle on the target, the muzzle charging (glow, motes spiralling in,
 * a closing ring, a lens streak), then the beam itself — it shoots out to the edge of the arena,
 * holds with energy streaming along it and narrows out — and the line it leaves burning on the deck.
 */

/** One frame of the cannon, in world units. */
export interface LaserFrame {
  dt: number;
  elapsed: number;
  state: BossCannonState;
  /** 0..1 through the current state */
  progress: number;
  /** seconds left in the current state */
  timeLeft: number;
  /** beam origin on the deck and its unit direction (world XZ) */
  ox: number;
  oz: number;
  dx: number;
  dz: number;
  /** beam length and the half-width of its deadly corridor (world) */
  length: number;
  halfWidth: number;
  /** the muzzle in 3D (raised off the deck on the mech's shoulder) */
  muzzle: THREE.Vector3;
  /** the point the cannon is aiming at, for the reticle */
  aimX: number;
  aimZ: number;
  /** how far the deck scrolled this frame (world z) */
  drift: number;
  /** 0 seen from above, 1 from behind the ship: the beam gets a second face and starts at the muzzle */
  low: number;
}

export interface LaserFrameResult {
  /** 0..1 how hard the screen should flash this frame */
  flash: number;
  /** red light from the beam: where and how strong */
  lightX: number;
  lightZ: number;
  light: number;
  /** points along the beam throwing sparks this frame */
  sparks: { x: number; z: number }[];
  /** the beam just started (for the shock ring and the sound) */
  fired: boolean;
}

interface Scorch {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  age: number;
}

const SCORCH_LIFE = 1.7;
const MOTES = 10;
const SIGHT_Y = 0.6;
const BEAM_Y = 0.64;
const LINK_Z = new THREE.Vector3(0, 0, 1);
const LINK_DIR = new THREE.Vector3();

export class WitekLaserFx {
  readonly root = new THREE.Group();
  private readonly strip = createStripGeometry();
  private readonly sightMat = createLaserSightMaterial();
  private readonly beamMat = createLaserBeamMaterial();
  private readonly sight: THREE.Mesh;
  private readonly beam: THREE.Mesh;
  private readonly sightEdge: THREE.Mesh;
  private readonly beamEdge: THREE.Mesh;
  /** from the standing mech's high muzzle down to the line across the arena */
  private readonly link = new THREE.Group();
  private readonly linkMeshes: THREE.Mesh[] = [];
  private readonly reticleTex = createReticleTexture();
  private readonly streakTex = createStreakTexture();
  private readonly reticle: THREE.Mesh;
  private readonly glowOuter: THREE.Sprite;
  private readonly glowCore: THREE.Sprite;
  private readonly streak: THREE.Sprite;
  private readonly chargeRing: THREE.Sprite;
  private readonly shock: THREE.Sprite;
  private readonly motes: THREE.Sprite[] = [];
  private readonly scorches: Scorch[] = [];
  private prevState: BossCannonState = 'idle';
  private stateTime = 0;
  private charge = 0;
  private shockAge = 99;
  private lastBeam = { ox: 0, oz: 0, yaw: 0, len: 0, w: 0 };
  private readonly result: LaserFrameResult = { flash: 0, lightX: 0, lightZ: 0, light: 0, sparks: [], fired: false };

  constructor(
    glowTex: THREE.Texture,
    ringTex: THREE.Texture,
    private readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
  ) {
    this.root.name = 'WitekLaserFx';
    this.sight = new THREE.Mesh(this.strip, this.sightMat);
    this.sight.renderOrder = 6;
    this.sight.frustumCulled = false;
    this.beam = new THREE.Mesh(this.strip, this.beamMat);
    this.beam.renderOrder = 7;
    this.beam.frustumCulled = false;
    const edge = (mat: THREE.Material, order: number) => {
      const m = new THREE.Mesh(this.strip, mat);
      m.renderOrder = order;
      m.frustumCulled = false;
      m.visible = false;
      return m;
    };
    this.sightEdge = edge(this.sightMat, 6);
    this.beamEdge = edge(this.beamMat, 7);
    for (const turn of [0, Math.PI / 2]) {
      const m = edge(this.sightMat, 6);
      m.visible = true;
      m.rotation.z = turn;
      this.linkMeshes.push(m);
      this.link.add(m);
    }
    this.link.visible = false;

    const reticleMat = new THREE.MeshBasicMaterial({
      map: this.reticleTex,
      color: 0xff3030,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
    this.reticle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), reticleMat);
    this.reticle.renderOrder = 6;

    const sprite = (map: THREE.Texture, color: number, order = 8) => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map,
          color,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          depthTest: false,
          toneMapped: false,
        })
      );
      s.renderOrder = order;
      s.visible = false;
      return s;
    };
    this.glowOuter = sprite(glowTex, 0xff2a1a);
    this.glowCore = sprite(glowTex, 0xfff1ee, 9);
    this.streak = sprite(this.streakTex, 0xff6a5a, 9);
    this.chargeRing = sprite(ringTex, 0xff4636);
    this.shock = sprite(ringTex, 0xffd2c8);
    for (let i = 0; i < MOTES; i++) {
      const m = sprite(glowTex, i % 3 === 0 ? 0xfff1ee : 0xff5040);
      this.motes.push(m);
      this.root.add(m);
    }
    this.root.add(this.sight, this.beam, this.sightEdge, this.beamEdge, this.link, this.reticle, this.glowOuter, this.glowCore, this.streak, this.chargeRing, this.shock);
    this.hideLive();
  }

  private hideLive() {
    this.sight.visible = false;
    this.beam.visible = false;
    this.sightEdge.visible = false;
    this.beamEdge.visible = false;
    this.link.visible = false;
    this.reticle.visible = false;
    this.glowOuter.visible = false;
    this.glowCore.visible = false;
    this.streak.visible = false;
    this.chargeRing.visible = false;
    for (const m of this.motes) m.visible = false;
  }

  /** Distance along the beam to where it leaves the arena (so sparks and light stay on screen). */
  private visibleLength(ox: number, oz: number, dx: number, dz: number, len: number): number {
    const b = this.bounds;
    let t = len;
    if (dx > 1e-4) t = Math.min(t, (b.maxX - ox) / dx);
    else if (dx < -1e-4) t = Math.min(t, (b.minX - ox) / dx);
    if (dz > 1e-4) t = Math.min(t, (b.maxZ - oz) / dz);
    else if (dz < -1e-4) t = Math.min(t, (b.minZ - oz) / dz);
    return Math.max(0, t);
  }

  /** The cannon is idle or gone: let the muzzle cool and the scorch marks fade. */
  update(f: LaserFrame | null, dt: number, elapsed: number): LaserFrameResult {
    const r = this.result;
    r.flash = 0;
    r.light = 0;
    r.sparks.length = 0;
    r.fired = false;
    this.updateScorches(f ? f.drift : 0, dt, elapsed);
    this.updateShock(dt);
    if (!f || f.state === 'idle') {
      if (this.prevState === 'firing') this.leaveScorch(elapsed);
      this.prevState = 'idle';
      this.charge = Math.max(0, this.charge - dt * 3);
      this.hideLive();
      return r;
    }
    if (f.state !== this.prevState) {
      if (this.prevState === 'firing') this.leaveScorch(elapsed);
      if (f.state === 'firing') {
        r.fired = true;
        this.shockAge = 0;
        this.shock.position.copy(f.muzzle);
      }
      this.prevState = f.state;
      this.stateTime = 0;
    }
    this.stateTime += dt;

    const yaw = Math.atan2(f.dx, f.dz);
    const t = elapsed % 100;
    const vis = this.visibleLength(f.ox, f.oz, f.dx, f.dz, f.length);
    this.lastBeam = { ox: f.ox, oz: f.oz, yaw, len: f.length, w: f.halfWidth };

    // charge level drives the muzzle effects
    const target = f.state === 'tracking' ? f.progress * 0.7 : f.state === 'locked' ? 0.7 + 0.3 * f.progress : 1;
    this.charge += (target - this.charge) * (1 - Math.exp(-10 * dt));
    const c = this.charge;

    if (f.state === 'firing') {
      this.sight.visible = false;
      this.reticle.visible = false;
      this.beam.visible = true;
      const ft = this.stateTime;
      const left = Math.max(0, f.timeLeft);
      const snap = ft < 0.045 ? ft / 0.045 : 1;
      const end = left < 0.14 ? left / 0.14 : 1;
      const surge = 1 + 0.4 * Math.exp(-Math.max(0, ft - 0.045) * 11);
      const thrum = 1 + 0.05 * Math.sin(elapsed * 95) + 0.03 * Math.sin(elapsed * 211);
      const width = f.halfWidth * 2 * 3 * surge * thrum * (0.25 + 0.75 * end) * (0.4 + 0.6 * snap);
      this.beam.position.set(f.ox, BEAM_Y, f.oz);
      this.beam.rotation.set(0, yaw, 0);
      this.beam.scale.set(width, 1, f.length);
      const u = this.beamMat.uniforms;
      u.uTime.value = t;
      u.uLength.value = f.length;
      u.uFront.value = Math.min(1, ft / 0.07);
      u.uIntensity.value = (0.6 + 0.4 * snap) * surge * end;
      r.flash = Math.max(0, 0.55 - ft * 4) + 0.06 * end;
      r.light = 10 * end * surge;
      const mid = Math.min(vis, 9) * 0.5;
      r.lightX = f.ox + f.dx * mid;
      r.lightZ = f.oz + f.dz * mid;
      // sparks spray off the beam where it crosses the arena
      const front = Math.min(1, ft / 0.07) * vis;
      for (let i = 0; i < 4 && front > 0.5; i++) {
        const s = Math.random() * front;
        const across = (Math.random() - 0.5) * f.halfWidth * 1.6;
        r.sparks.push({ x: f.ox + f.dx * s + f.dz * across, z: f.oz + f.dz * s - f.dx * across });
      }
    } else {
      this.beam.visible = false;
      const locked = f.state === 'locked';
      this.sight.visible = true;
      this.sight.position.set(f.ox, SIGHT_Y, f.oz);
      this.sight.rotation.set(0, yaw, 0);
      const blink = locked ? (Math.sin(elapsed * 62) > 0 ? 1 : 0.45) : 1;
      const w = locked ? 0.34 + 0.06 * Math.sin(elapsed * 40) : 0.16 + 0.08 * f.progress;
      this.sight.scale.set(w, 1, f.length);
      const su = this.sightMat.uniforms;
      su.uTime.value = t;
      su.uLength.value = f.length;
      su.uLocked.value = locked ? 1 : 0;
      su.uIntensity.value = (locked ? 1.25 : 0.6 + 0.5 * f.progress) * blink;
      r.light = locked ? 2.5 + 1.5 * blink : 1.2 * f.progress;
      r.lightX = f.muzzle.x;
      r.lightZ = f.muzzle.z;

      // reticle on the aim point: closing in while tracking, small and blinking once locked
      this.reticle.visible = true;
      this.reticle.position.set(f.aimX, SIGHT_Y + 0.02, f.aimZ);
      const size = locked ? 1.25 + 0.1 * Math.sin(elapsed * 40) : 2.6 - 1.1 * f.progress;
      this.reticle.scale.set(size, 1, size);
      this.reticle.rotation.set(0, locked ? Math.PI / 4 : elapsed * 2.2, 0);
      const rm = this.reticle.material as THREE.MeshBasicMaterial;
      rm.opacity = locked ? blink : 0.45 + 0.45 * f.progress;
    }

    this.lowBeam(f);

    // --- muzzle: glow growing with the charge, motes spiralling in, a closing ring, a streak ---
    const m = f.muzzle;
    const firing = f.state === 'firing';
    this.glowOuter.visible = true;
    this.glowCore.visible = true;
    const pulse = 1 + 0.15 * Math.sin(elapsed * (firing ? 70 : 34));
    const outer = firing ? 3.6 * pulse : (0.5 + 2.0 * c) * pulse;
    this.glowOuter.position.copy(m);
    this.glowOuter.scale.setScalar(outer);
    this.glowOuter.material.opacity = firing ? 1 : 0.35 + 0.65 * c;
    this.glowCore.position.copy(m);
    this.glowCore.scale.setScalar(outer * (firing ? 0.5 : 0.32 + 0.12 * c));
    this.glowCore.material.opacity = firing ? 1 : c * c;

    const showStreak = firing || f.state === 'locked';
    this.streak.visible = showStreak;
    if (showStreak) {
      this.streak.position.copy(m);
      const sw = firing ? 9 * (1 + 0.2 * Math.sin(elapsed * 50)) : 3.4 + 1.2 * Math.sin(elapsed * 31);
      this.streak.scale.set(sw, firing ? 0.75 : 0.4, 1);
      this.streak.material.opacity = firing ? Math.min(1, f.timeLeft / 0.12) : 0.8;
    }

    this.chargeRing.visible = f.state === 'locked';
    if (this.chargeRing.visible) {
      const k = (elapsed * 3.2) % 1;
      this.chargeRing.position.copy(m);
      this.chargeRing.scale.setScalar(0.5 + 3.2 * (1 - k));
      this.chargeRing.material.opacity = 0.9 * k;
    }

    const showMotes = f.state === 'tracking' || f.state === 'locked';
    for (let i = 0; i < MOTES; i++) {
      const mote = this.motes[i];
      mote.visible = showMotes;
      if (!showMotes) continue;
      const ph = (elapsed * (1.1 + 0.9 * c) + i / MOTES + hash(i) * 0.3) % 1;
      const rad = (1 - ph) * (1.7 + 0.9 * c);
      const ang = i * 2.39996 + ph * 2.4;
      mote.position.set(m.x + Math.cos(ang) * rad, m.y + 0.2, m.z + Math.sin(ang) * rad);
      mote.scale.setScalar(0.16 + 0.22 * ph);
      mote.material.opacity = Math.sin(ph * Math.PI) * (0.35 + 0.65 * c);
    }
    return r;
  }

  /** Seen from behind the ship: turn a copy of the beam on edge and lead it down from the muzzle. */
  private lowBeam(f: LaserFrame) {
    const on = f.low > 0.02;
    const firing = f.state === 'firing';
    const main = firing ? this.beam : this.sight;
    const edge = firing ? this.beamEdge : this.sightEdge;
    this.beamEdge.visible = this.sightEdge.visible = this.link.visible = false;
    if (!on) return;
    // the line itself starts a little way out; the link covers the first stretch
    const start = Math.min(4.5, f.length * 0.4) * f.low;
    main.position.x += f.dx * start;
    main.position.z += f.dz * start;
    main.scale.z = f.length - start;
    edge.visible = true;
    edge.position.copy(main.position);
    edge.rotation.set(0, main.rotation.y, Math.PI / 2, 'YXZ');
    edge.scale.set(main.scale.x * 0.6 * f.low, 1, main.scale.z);
    this.link.visible = true;
    this.link.position.copy(f.muzzle);
    LINK_DIR.copy(main.position).sub(f.muzzle);
    const len = LINK_DIR.length();
    if (len > 1e-3) this.link.quaternion.setFromUnitVectors(LINK_Z, LINK_DIR.divideScalar(len));
    for (const m of this.linkMeshes) {
      m.material = main.material;
      m.renderOrder = main.renderOrder;
      m.scale.set(main.scale.x * 0.8, 1, len);
    }
  }

  private updateShock(dt: number) {
    this.shockAge += dt;
    const life = 0.3;
    this.shock.visible = this.shockAge < life;
    if (!this.shock.visible) return;
    const k = this.shockAge / life;
    this.shock.scale.setScalar(0.8 + 6.5 * (1 - (1 - k) * (1 - k)));
    this.shock.material.opacity = Math.pow(1 - k, 1.5);
  }

  private leaveScorch(elapsed: number) {
    const b = this.lastBeam;
    if (b.len <= 0) return;
    let s = this.scorches.find((x) => !x.mesh.visible);
    if (!s) {
      if (this.scorches.length >= 3) s = this.scorches[0];
      else {
        const material = createScorchMaterial();
        const mesh = new THREE.Mesh(this.strip, material);
        mesh.renderOrder = 1;
        mesh.frustumCulled = false;
        this.root.add(mesh);
        s = { mesh, material, age: 0 };
        this.scorches.push(s);
      }
    }
    s.age = 0;
    s.mesh.visible = true;
    s.mesh.position.set(b.ox, 0.37, b.oz);
    s.mesh.rotation.set(0, b.yaw, 0);
    s.mesh.scale.set(b.w * 2 * 1.3, 1, b.len);
    s.material.uniforms.uLength.value = b.len;
    s.material.uniforms.uTime.value = elapsed % 100;
  }

  private updateScorches(drift: number, dt: number, elapsed: number) {
    for (const s of this.scorches) {
      if (!s.mesh.visible) continue;
      s.age += dt;
      if (s.age >= SCORCH_LIFE) {
        s.mesh.visible = false;
        continue;
      }
      s.mesh.position.z += drift;
      const k = s.age / SCORCH_LIFE;
      s.material.uniforms.uHeat.value = Math.pow(1 - k, 1.4);
      s.material.uniforms.uTime.value = elapsed % 100;
    }
  }

  /** Hides everything at once (boss gone, stage reset). */
  hide() {
    this.hideLive();
    this.shock.visible = false;
    for (const s of this.scorches) s.mesh.visible = false;
    this.prevState = 'idle';
    this.charge = 0;
  }

  dispose() {
    this.strip.dispose();
    this.sightMat.dispose();
    this.beamMat.dispose();
    this.reticleTex.dispose();
    this.streakTex.dispose();
    (this.reticle.material as THREE.Material).dispose();
    this.reticle.geometry.dispose();
    for (const s of [this.glowOuter, this.glowCore, this.streak, this.chargeRing, this.shock, ...this.motes]) {
      s.material.dispose();
    }
    for (const s of this.scorches) s.material.dispose();
  }
}
