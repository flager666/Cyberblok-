import * as THREE from 'three';
import { normalizeAngle } from '../game/locomotion';
import { StreetWalkers, type StreetNow, type Walker } from '../game/pedestrians';
import { Balance } from './balance';
import { hasCustomGlbSlot, instantiateCustomGlb, type CustomGlbAnimator, type GlbTargetSlot } from './customGlbRegistry';
import { findHeadBone } from './conversationActors';
import { getMotionLibrary } from './motionLibrary';
import { PlayerBody } from './playerBody';
import type { Person } from './playerReactions';
import type { ReachInput } from './reach';
import { resolveHumanoidRig, type HumanoidRig } from './proceduralGait';
import type { TextureBank } from './textures';
import { UMBRELLA_RADIUS, UMBRELLA_SHAFT, UmbrellaMaker, VEIL_HEAD, VEIL_TEST, type Veil } from './umbrella';

/**
 * The people of game/pedestrians.ts to look at. One has a model of her own; the others (prompts for
 * two are in docs/tripo/lista_modeli.md) borrow the build and the clothes of people from the game,
 * dyed, and keep their faces under an umbrella. They walk by the same recordings as the
 * heroine.
 */

interface Look {
  slot: GlbTargetSlot;
  height: number;
  /** Multiplies the colours of the model, which are very dark ones. */
  dye: number;
  brighter: number;
  /** 0: as they are, 1: grey. */
  fade: number;
  cloth: number;
  light: number;
  /** Hand with the umbrella: 1 left, -1 right. */
  side: 1 | -1;
  /** Holds the umbrella this much higher and further ahead (metres): tall hair, longer arms. */
  lift?: number;
  ahead?: number;
  /** Modelled with dead straight arms: the free one never locks at the elbow. */
  softElbow?: boolean;
}

export const LOOKS: readonly Look[] = [
  { slot: 'passer_girl', height: 1.52, dye: 0xffffff, brighter: 1, fade: 0, cloth: 0x2a0d12, light: 0xfca5a5, side: 1, lift: 0.01, ahead: 0.04, softElbow: true },
  { slot: 'hologram', height: 1.55, dye: 0x9fb0d6, brighter: 2.4, fade: 0.5, cloth: 0x2a1220, light: 0xf472b6, side: -1 },
  { slot: 'npc', height: 1.5, dye: 0x9db0a4, brighter: 1.7, fade: 0.6, cloth: 0x0d2226, light: 0xfbbf24, side: -1 },
];

/** Walks in place of the passer-by with her own model until that file comes. */
export const STAND_IN: Look = {
  slot: 'npc', height: 1.6, dye: 0xc9a988, brighter: 1.9, fade: 0.45, cloth: 0x10151d, light: 0x7dd3fc, side: 1,
};
/** How long the others wait for her (seconds on the Street). */
const WAIT_FOR_HER = 6;

/** Where the hand holds the umbrella, seen from the hips: to its own side, up, ahead (tiles at 1.54 tall). */
const HOLD = { side: 0.09, up: 0.19, ahead: 0.21 } as const;
/** The canopy leans into the rain, and away from who passes close by (radians). */
const LEAN = 0.12;
const LEAN_AWAY = 0.2;
const LIFT_FOR_OTHERS = 0.05;
/** How strongly the shaft lights up its owner. */
const SHINE = 2.2;
const SOFT_ELBOW = (155 * Math.PI) / 180;
/** Drawn while within this of the picture (tiles): their shadows and umbrellas reach further than they do. */
const MARGIN = 1.3;
/** So much of whoever walks between the camera and her is left out of the picture. */
const VEIL = 0.8;
const VEIL_RATE = 9;
/** Half as wide as an umbrella and she are together, and as high as an umbrella and a body tilted under it. */
const COVER = UMBRELLA_RADIUS + 0.12;
const COVER_HEIGHT = 2;
const HER_CHEST = 0.95;

interface Point {
  x: number;
  z: number;
}

/** Does somebody at `who` stand before the camera at `eye` so that she, at `her`, cannot be seen? */
export function inTheWay(eye: { x: number; y: number; z: number }, her: Point, who: Point): boolean {
  const dx = her.x - eye.x;
  const dz = her.z - eye.z;
  const far = Math.max(1e-3, Math.hypot(dx, dz));
  const along = ((who.x - eye.x) * dx + (who.z - eye.z) * dz) / far;
  if (along < -COVER || along > far - 0.15) return false;
  const beside = Math.abs((who.x - eye.x) * dz - (who.z - eye.z) * dx) / far;
  // Seen from high above the line to her passes over their heads.
  const height = eye.y + (HER_CHEST - eye.y) * Math.max(0, along / far);
  return beside < COVER && height < COVER_HEIGHT;
}

interface Body {
  walker: Walker;
  look: Look;
  group: THREE.Group;
  pivot: THREE.Group;
  body: PlayerBody;
  rig: HumanoidRig;
  animator: CustomGlbAnimator;
  hips: THREE.Object3D;
  head: THREE.Object3D;
  person: Person;
  umbrella: THREE.Group;
  /** How the umbrella hangs behind the hand's motion. */
  swing: THREE.Vector2;
  swingSpeed: THREE.Vector2;
  reach: ReachInput;
  hipsWere: THREE.Vector3;
  balance: Balance;
  shaft: Shaft;
  veil: Veil;
}

/** The lit shaft as the shader sees it: its two ends before the camera, and its colour. */
export interface Shaft {
  low: THREE.Vector3;
  high: THREE.Vector3;
  light: THREE.Color;
  /** How fast its light fades with the distance. */
  falls: number;
}
/** By default only whoever holds the umbrella is lit. */
const SHAFT_FALLS = 36;

/**
 * Dyes a model's own (cloned) material without touching its textures, and lets the umbrella's
 * shaft shine on it: no real light, so nothing else on the Street gets darker or slower for it.
 */
export function dressUp(material: THREE.Material, look: Pick<Look, 'dye' | 'brighter' | 'fade'>, shaft: Shaft, veil: Veil): void {
  if (!('color' in material)) return;
  const dye = new THREE.Color(look.dye).multiplyScalar(look.brighter);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uDye: { value: dye },
      uFade: { value: look.fade },
      uShaftLow: { value: shaft.low },
      uShaftHigh: { value: shaft.high },
      uShaftLight: { value: shaft.light },
      uShaftFalls: { value: shaft.falls },
      uVeil: veil,
    });
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `${VEIL_HEAD}
uniform vec3 uDye;
uniform float uFade;
uniform vec3 uShaftLow;
uniform vec3 uShaftHigh;
uniform vec3 uShaftLight;
uniform float uShaftFalls;`
      )
      .replace('#include <clipping_planes_fragment>', VEIL_TEST)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), uFade) * uDye;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
{
  vec3 along = uShaftHigh - uShaftLow;
  float at = clamp(dot(-vViewPosition - uShaftLow, along) / dot(along, along), 0.0, 1.0);
  vec3 toShaft = uShaftLow + along * at + vViewPosition;
  float off = max(length(toShaft), 0.04);
  float lit = clamp(dot(normal, toShaft / off) * 0.8 + 0.2, 0.0, 1.0);
  totalEmissiveRadiance += diffuseColor.rgb * uShaftLight * lit / (1.0 + uShaftFalls * off * off);
}`
      );
  };
  material.customProgramCacheKey = () => 'pedestrian';
}

export class StreetCrowd {
  readonly root = new THREE.Group();
  readonly walkers: StreetWalkers;
  private readonly bodies: Array<Body | null>;
  private readonly umbrellas = new UmbrellaMaker();
  private readonly sphere = new THREE.Sphere(new THREE.Vector3(), MARGIN);
  private readonly frustum = new THREE.Frustum();
  private readonly m1 = new THREE.Matrix4();
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly v3 = new THREE.Vector3();
  private readonly q1 = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly seen: Person[] = [];
  /** Whom she has just run into. */
  private hit: Person | null = null;
  private here = false;
  /** A scene sent them away, or their models came late: they (re)appear out of the camera's sight. */
  private unseen = false;
  private waited = 0;

  constructor(count: number, private readonly shadows: boolean, seed?: number, walkers?: StreetWalkers) {
    this.root.name = 'street_crowd';
    this.root.visible = false;
    this.walkers = walkers ?? new StreetWalkers(count, seed);
    this.bodies = this.walkers.walkers.map(() => null);
  }

  /** Whoever can be seen right now, for the heroine to look at and make room for. */
  people(): readonly Person[] {
    return this.seen;
  }

  /** Whom she ran into in this frame. */
  get bumped(): Person | null {
    return this.hit;
  }

  /** Nobody is on the Street: another room, or (`forScene`) a scene that is not theirs. */
  leave(forScene = false): void {
    if (this.here) this.unseen = forScene;
    this.here = false;
    this.root.visible = false;
    this.seen.length = 0;
    this.hit = null;
  }

  update(dt: number, now: StreetNow, camera: THREE.Camera, tex: TextureBank | null): void {
    if (!this.build(tex)) {
      this.waited += dt;
      this.unseen = true;
      return;
    }
    this.frustum.setFromProjectionMatrix(this.m1.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    if (!this.here) {
      this.here = true;
      this.walkers.spread(now, this.unseen ? (x, z) => this.inView(x, z) : undefined);
      this.root.visible = true;
    }
    this.walkers.step(dt, now);
    this.seen.length = 0;
    this.hit = null;
    this.bodies.forEach((b, i) => {
      if (!b) return;
      if (b.look === STAND_IN && !b.group.visible && hasCustomGlbSlot('passer_girl')) this.relieve(b, i, tex);
      else this.show(b, dt, camera, now.player);
    });
  }

  private inView(x: number, z: number): boolean {
    this.sphere.center.set(x, 0.85, z);
    return this.frustum.intersectsSphere(this.sphere);
  }

  private show(b: Body, dt: number, camera: THREE.Camera, her: Point): void {
    const { walker: w, look, group, pivot, umbrella } = b;
    // The chase camera can end up under somebody's umbrella: then it looks through them.
    const eye = this.v1.setFromMatrixPosition(camera.matrixWorld);
    const under = eye.y < 2 && Math.hypot(eye.x - w.x, eye.z - w.z) < UMBRELLA_RADIUS + 0.12;
    if (!w.out || under || !this.inView(w.x, w.z)) {
      group.visible = false;
      return;
    }
    const veil = inTheWay(eye, her, w) ? VEIL : 0;
    b.veil.value += (veil - b.veil.value) * (1 - Math.exp(-VEIL_RATE * dt));
    if (b.veil.value < 0.02 && veil === 0) b.veil.value = 0;
    if (!group.visible) {
      b.body.reset();
      b.balance.reset();
    }
    group.visible = true;

    group.position.set(w.x, 0, w.z);
    pivot.rotation.y = w.loco.yaw;
    group.updateMatrixWorld(true);
    this.placeHand(b);
    const go = w.input.targetSpeed > 0;
    if (w.hit) {
      // The shoulder she runs into is the one on the far side of where it throws them.
      const side = normalizeAngle(w.hit.way - w.loco.yaw) > 0 ? -1 : 1;
      b.balance.lose('bump', w.hit.way, w.hit.hard, side, null);
      this.hit = b.person;
    }
    b.balance.update(dt, null);
    const { lean, sway } = b.balance;
    b.body.animate(b.animator, dt, {
      loco: w.loco,
      goYaw: go ? Math.atan2(w.input.dirX, w.input.dirZ) : null,
      targetSpeed: w.input.targetSpeed,
      look: null,
      speed: w.speed,
      headBusy: false,
      reach: b.reach,
      posture: { ...lean, stoop: 0.05 + lean.stoop, nod: 0.12 + lean.nod, shrug: 0.08 },
      sway,
    });
    group.updateMatrixWorld(true);
    if (look.softElbow) this.softenElbow(b);
    b.hipsWere.setFromMatrixPosition(b.hips.matrixWorld).sub(group.position);
    this.placeUmbrella(b, dt);
    umbrella.updateMatrixWorld(true);
    b.shaft.low.set(0, 0.06, 0).applyMatrix4(umbrella.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    b.shaft.high.set(0, UMBRELLA_SHAFT, 0).applyMatrix4(umbrella.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
    b.head.getWorldPosition(b.person.head).y += 0.07;
    this.seen.push(b.person);
  }

  /** Past 155 degrees the free elbow opens only half as far; the forearm swings forward for it. */
  private softenElbow(b: Body): void {
    const { upperarm, forearm, hand } = b.look.side === 1 ? b.rig.right : b.rig.left;
    const elbow = this.v1.setFromMatrixPosition(forearm.matrixWorld);
    const up = this.v2.setFromMatrixPosition(upperarm.matrixWorld).sub(elbow);
    const down = this.v3.setFromMatrixPosition(hand.matrixWorld).sub(elbow).normalize();
    const over = up.angleTo(down) - SOFT_ELBOW;
    if (over <= 0) return;
    const { yaw } = b.walker.loco;
    const axis = up.set(Math.sin(yaw), 0, Math.cos(yaw));
    axis.crossVectors(down, axis).normalize();
    // turn about a world axis, carried into the frame of the upper arm
    const parent = forearm.parent!.getWorldQuaternion(this.q1);
    axis.applyQuaternion(parent.invert());
    forearm.quaternion.premultiply(this.q2.setFromAxisAngle(axis, over / 2));
    forearm.updateMatrixWorld(true);
  }

  private placeHand(b: Body): void {
    const { walker: w, look } = b;
    const size = look.height / 1.54;
    const sin = Math.sin(w.loco.yaw);
    const cos = Math.cos(w.loco.yaw);
    const side = HOLD.side * look.side * size;
    const ahead = HOLD.ahead * size + (look.ahead ?? 0);
    b.reach.point.copy(b.group.position).add(b.hipsWere);
    b.reach.point.x += cos * side + sin * ahead;
    b.reach.point.z += -sin * side + cos * ahead;
    b.reach.point.y += (HOLD.up + LIFT_FOR_OTHERS * w.passing) * size + (look.lift ?? 0);
  }

  private placeUmbrella(b: Body, dt: number): void {
    const { walker: w, look, umbrella } = b;
    umbrella.position.copy(b.body.hands!.contact(look.side, 'grip')).sub(b.group.position);
    // Seen from the walker: ahead, and to the left.
    const ahead = LEAN + 0.05 * w.speed;
    const left = -LEAN_AWAY * w.passing * w.passingSide - 0.05 * w.loco.yawRate;
    // A springy lag: it nods with the steps and swings after a turn.
    const step = Math.min(dt, 1 / 30);
    for (let t = 0; t < dt - 1e-6; t += step) {
      this.v1.set(ahead - b.swing.x, left - b.swing.y, 0).multiplyScalar(70 * step);
      b.swingSpeed.x = (b.swingSpeed.x + this.v1.x) * Math.exp(-11 * step);
      b.swingSpeed.y = (b.swingSpeed.y + this.v1.y) * Math.exp(-11 * step);
      b.swing.addScaledVector(b.swingSpeed, step);
    }
    umbrella.rotation.set(b.swing.x, w.loco.yaw, -b.swing.y, 'YXZ');
  }

  /** As the models and the recordings come in. False until everybody is there. */
  private build(tex: TextureBank | null): boolean {
    if (!getMotionLibrary()) return false;
    let all = true;
    this.bodies.forEach((made, i) => {
      if (!made) this.bodies[i] = this.make(this.walkers.walkers[i], LOOKS[i % LOOKS.length], tex);
      if (!this.bodies[i] && this.waited > WAIT_FOR_HER && LOOKS[i % LOOKS.length].slot === 'passer_girl') {
        this.bodies[i] = this.make(this.walkers.walkers[i], STAND_IN, tex);
      }
      all &&= this.bodies[i] !== null;
    });
    return all;
  }

  /** Her model has come and nobody is looking: she takes the walk over from her stand-in. */
  private relieve(b: Body, i: number, tex: TextureBank | null): void {
    const her = this.make(b.walker, LOOKS[i % LOOKS.length], tex);
    if (!her) return;
    this.bodies[i] = her;
    this.root.remove(b.group);
    this.release(b.group);
  }

  private make(walker: Walker, look: Look, tex: TextureBank | null): Body | null {
    const inst = instantiateCustomGlb(look.slot, tex, look.height, { ambientGestures: null });
    if (!inst?.animator) return null;
    const pivot = new THREE.Group();
    const group = new THREE.Group();
    pivot.add(inst.root);
    group.add(pivot);
    group.updateMatrixWorld(true);
    const body = PlayerBody.create(pivot, inst.root);
    const head = findHeadBone(inst.root);
    const rig = resolveHumanoidRig(inst.root);
    if (!body?.hands || !head || !rig) return null;
    const shaft: Shaft = { low: new THREE.Vector3(), high: new THREE.Vector3(0, 1, 0), light: new THREE.Color(look.light).multiplyScalar(SHINE), falls: SHAFT_FALLS };
    const veil: Veil = { value: 0 };
    inst.root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const mesh = o as THREE.Mesh;
      if (!this.shadows) mesh.castShadow = false;
      for (const m of [mesh.material].flat()) dressUp(m, look, shaft, veil);
    });
    const umbrella = this.umbrellas.make(look.cloth, look.light, veil);
    if (!this.shadows) umbrella.traverse((o) => (o.castShadow = false));
    group.add(umbrella);
    group.name = walker.id;
    group.visible = false;
    this.root.add(group);
    const { hips } = body;
    return {
      walker, look, group, pivot, body, rig, hips, head, umbrella,
      animator: inst.animator,
      person: { id: walker.id, head: new THREE.Vector3() },
      swing: new THREE.Vector2(LEAN, 0),
      swingSpeed: new THREE.Vector2(),
      reach: { side: look.side, point: new THREE.Vector3(), onTop: false, grip: 'grip', weight: 1, pole: true },
      shaft,
      veil,
      balance: new Balance(),
      hipsWere: new THREE.Vector3().setFromMatrixPosition(hips.matrixWorld),
    };
  }

  private release(root: THREE.Object3D): void {
    root.traverse((o) => {
      if (o.name === 'umbrella' || o.parent?.name === 'umbrella') return;
      const mesh = o as THREE.Mesh;
      // (The shape belongs to the registry's template.)
      if (mesh.isMesh) for (const m of [mesh.material].flat()) m.dispose();
    });
  }

  dispose(): void {
    this.leave();
    this.root.removeFromParent();
    this.release(this.root);
    this.umbrellas.dispose();
    this.bodies.fill(null);
  }
}
