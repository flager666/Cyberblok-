import * as THREE from 'three';
import { normalizeAngle, stepLocomotion, type LocomotionInput, type LocomotionState } from '../game/locomotion';
import type { MapInteractable } from '../game/types';
import type { ActWish } from './motionMatching';
import type { Grip, ReachInput } from './reach';

/**
 * Fagatka uses things with her hands: she steps up to one, turns to it, and what it does happens
 * the moment she touches it. `USE_MOTIONS` says how each kind of thing is touched; `UseAction`
 * runs one such motion from the press of the button until her arm hangs again.
 */

export type InteractableKind = MapInteractable['kind'];

/** Where her hand goes: a point on the object, and which way its surface looks (world). */
export interface TouchPoint {
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

export interface UseMotion {
  grip: Grip;
  /** Where along its height she touches it (tiles over the floor), if it goes that high. */
  height: number;
  /** She takes it from above: a thing lying around. */
  onTop?: boolean;
}

/** How she uses each kind of thing. Null: nothing to touch, she only talks or walks on. */
export const USE_MOTIONS: Record<InteractableKind, UseMotion | null> = {
  // People, pictures of people and the way out into the open.
  npc: null,
  npc_melci: null,
  jasnowidz: null,
  hologram: null,
  flager_desk: null,
  rysiek_stall: null,
  alley_passage: null,

  door: { grip: 'grip', height: 0.88 },
  shed_door: { grip: 'grip', height: 0.88 },
  coolant_valve: { grip: 'grip', height: 0.9 },

  terminal: { grip: 'press', height: 0.92 },
  console: { grip: 'press', height: 0.92 },
  vending: { grip: 'press', height: 1.02 },
  router: { grip: 'press', height: 1.0 },
  camera: { grip: 'press', height: 1.05 },
  crypto_miner: { grip: 'press', height: 0.9 },
  street_junction: { grip: 'press', height: 0.95 },
  transformer_station: { grip: 'press', height: 0.95 },
  inpost_locker: { grip: 'press', height: 1.02 },
  crt_stack: { grip: 'press', height: 0.95 },

  streetlamp: { grip: 'flat', height: 1.0 },
  apocalypse_board: { grip: 'flat', height: 1.12 },
  cyber_goat: { grip: 'flat', height: 0.7, onTop: true },
  bed: { grip: 'flat', height: 0.5, onTop: true },

  ddr4: { grip: 'grip', height: 0.4, onTop: true },
  bigos: { grip: 'grip', height: 0.4, onTop: true },
  jacket: { grip: 'grip', height: 0.95 },
  vent_stash: { grip: 'grip', height: 0.4, onTop: true },
  ewaste_pile: { grip: 'grip', height: 0.4, onTop: true },
  synth_grass: { grip: 'grip', height: 0.3, onTop: true },
  copper_wires: { grip: 'grip', height: 0.4, onTop: true },
  kartofel_scrap: { grip: 'grip', height: 0.4, onTop: true },
  paulina_crate: { grip: 'grip', height: 0.5, onTop: true },
  danek_jar: { grip: 'grip', height: 0.6, onTop: true },
  anomaly_cache: { grip: 'grip', height: 0.4, onTop: true },
};

const DOWN = new THREE.Vector3(0, -1, 0);
const ray = new THREE.Raycaster();

/** What of an object can be touched: no light beams, shadows, holograms or click areas. */
function solidMeshes(object: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  object.traverseVisible((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.interactableId || mesh.userData.isOutline) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const solid = mats.some(
      (m) => m && m.visible && !(m.transparent && m.opacity < 0.75) && m.blending !== THREE.AdditiveBlending
    );
    if (solid) out.push(mesh);
  });
  return out;
}

/**
 * The spot on an object she would touch from where she stands: straight ahead at `height`, or as
 * near to that as the object goes; on low things the top. Null when there is nothing solid.
 */
export function findTouch(object: THREE.Object3D, from: { x: number; z: number }, height: number): TouchPoint | null {
  object.updateWorldMatrix(true, true);
  const meshes = solidMeshes(object);
  if (meshes.length === 0) return null;
  const box = new THREE.Box3();
  for (const m of meshes) box.expandByObject(m);
  if (box.isEmpty()) return null;
  const y = THREE.MathUtils.clamp(height, box.min.y + 0.02, box.max.y - 0.02);
  const centre = box.getCenter(new THREE.Vector3());
  const away = new THREE.Vector3(centre.x - from.x, 0, centre.z - from.z);
  if (away.lengthSq() < 1e-6) return null;
  const reach = away.length() + box.getSize(new THREE.Vector3()).length();
  away.normalize();
  for (const off of [0, -0.06, 0.06, -0.14, 0.14, -0.26, 0.26]) {
    const at = y + off;
    if (at < box.min.y || at > box.max.y) continue;
    ray.set(new THREE.Vector3(from.x, at, from.z), away);
    ray.far = reach;
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit) continue;
    const normal = hit.face!.normal.clone().transformDirection(hit.object.matrixWorld);
    if (normal.dot(away) > 0) normal.negate();
    return { point: hit.point.clone(), normal };
  }
  return { point: centre.clone().setY(y).addScaledVector(away, -0.05), normal: away.clone().negate() };
}

/** The top of a low object near the side she comes from, looked for below `under`. */
export function findTop(object: THREE.Object3D, from: { x: number; z: number }, under = 1.2): TouchPoint | null {
  const side = findTouch(object, from, 0.12);
  if (!side) return null;
  const meshes = solidMeshes(object);
  const away = new THREE.Vector3(side.point.x - from.x, 0, side.point.z - from.z).normalize();
  for (const deep of [0.12, 0.05, 0.2, 0.3, 0.02]) {
    ray.set(side.point.clone().addScaledVector(away, deep).setY(under), DOWN);
    ray.far = under;
    const hit = ray.intersectObjects(meshes, false)[0];
    if (hit && hit.point.y > 0.03) return { point: hit.point.clone(), normal: new THREE.Vector3(0, 1, 0) };
  }
  // Too thin to be met from above: its upper edge.
  return findTouch(object, from, under);
}

/** Where she touches a thing, the way its motion wants it. */
export function findTouchFor(motion: UseMotion, object: THREE.Object3D, from: { x: number; z: number }): TouchPoint | null {
  return motion.onTop ? findTop(object, from, motion.height + 0.5) : findTouch(object, from, motion.height);
}

/** Below this she bends down for a thing, tiles over the floor. */
const BEND_BELOW = 0.78;
/** What a thing does happens this long after the button at the latest (seconds). */
export const TOUCH_AT_MOST = 0.6;
/** The same on the clock, when frames come so slowly that the game's own time lags behind. */
export const TOUCH_LATEST = 0.9;
/** An arm needs its time, and a bend its own once she stands still enough for it. */
const REACH_TIME = 0.4;
const BEND_TIME = 0.46;
const STILL = 0.7;
const FACED = 0.5;
/** She walks this far to a thing at most (tiles). Further away it is used as it is. */
const STEP_MAX = 1.35;
/** Where a thing is best in front of her: how far ahead, and how far to the side of the hand. */
const AHEAD = 0.46;
const AHEAD_LOW = 0.42;
const ASIDE = 0.13;
/** The hand stays on the thing for a moment, longer when she is still coming closer. */
const HOLD = 0.13;
const HOLD_MAX = 0.4;
const LET_GO = 0.42;
const GIVE_UP = 1.6;
const RISE = 0.85;
/** Walking off she lets go at once. */
const LET_GO_QUICKLY = 0.2;
/** A thing further round than this to the left is taken with the left hand. */
const LEFT_HAND_FROM = 0.5;
/** Starts and ends without a jolt. */
const swing = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (t * (6 * t - 15) + 10);
};

type Bend = Omit<ActWish, 'wrist' | 'arm'>;

export interface Standing {
  x: number;
  z: number;
  loco: LocomotionState;
}

export class UseAction {
  private motion: UseMotion | null = null;
  private point = new THREE.Vector3();
  private side: 1 | -1 = -1;
  private low = false;
  /** Where she ends up, and which way she faces there. */
  private readonly place = new THREE.Vector2();
  /** Still on its way back from the last thing, the hand goes on to the next one from there. */
  private readonly before = { weight: 0, point: new THREE.Vector3() };
  private readonly target = new THREE.Vector3();
  private yaw = 0;
  private t = 0;
  /** The hand sets off, and how long it takes to the thing. Null: she is not there yet. */
  private setOff: number | null = null;
  private takes = REACH_TIME;
  /** When the hand got there. */
  private held: number | null = null;
  private there = false;
  private touched = false;
  /** Letting go: since when, from how firm a hold, and how long it takes. */
  private back: { t: number; from: number; time: number } | null = null;
  private weight = 0;
  private walkedOff = false;
  private effect: (() => void) | null = null;
  private readonly wrist: ReachInput = { side: -1, point: this.point, onTop: false, grip: 'press', weight: 0 };
  private readonly bend: Bend = { take: 'pick_up', side: -1, down: 0, up: 0 };
  private readonly look = { point: this.point, weight: 0 };

  /** She is at it, from the button until the arm hangs again. */
  get active(): boolean {
    return this.motion !== null;
  }

  /** The thing has not been touched yet: the controls are hers again once it is. */
  get reaching(): boolean {
    return this.motion !== null && !this.touched;
  }

  /**
   * Starts using a thing; `effect` runs once, when she touches it. Returns false when there is
   * nothing to show (it is too far away): then the effect is up to the caller.
   */
  begin(motion: UseMotion, touch: Pick<TouchPoint, 'point'>, from: Standing, effect: () => void): boolean {
    const dx = touch.point.x - from.x;
    const dz = touch.point.z - from.z;
    const far = Math.hypot(dx, dz);
    const way = far > 1e-3 ? Math.atan2(dx, dz) : from.loco.yaw;
    const round = normalizeAngle(way - from.loco.yaw);
    const low = touch.point.y < BEND_BELOW;
    const out = this.motion !== null && this.weight > 0.02;
    const side = out ? this.side : round > LEFT_HAND_FROM && round < 2.6 ? 1 : -1;
    const yaw = normalizeAngle(way - side * Math.asin(Math.min(0.7, ASIDE / Math.max(0.2, far))));
    const ahead = far * Math.cos(way - yaw) - (low ? AHEAD_LOW : AHEAD);
    if (ahead > STEP_MAX) return false;

    this.before.weight = out ? this.weight : 0;
    this.before.point.copy(this.point);
    this.motion = motion;
    this.target.copy(touch.point);
    if (!out) this.point.copy(touch.point);
    this.low = low;
    this.side = side;
    this.yaw = yaw;
    const step = Math.max(0, ahead);
    this.place.set(from.x + Math.sin(yaw) * step, from.z + Math.cos(yaw) * step);
    this.t = 0;
    this.there = step === 0;
    this.touched = false;
    this.walkedOff = false;
    this.back = null;
    this.effect = effect;
    this.held = null;
    this.takes = low ? BEND_TIME : REACH_TIME;
    // An arm reaches out while she still walks, a bend waits for her feet.
    this.setOff = low ? null : THREE.MathUtils.clamp(this.timeToGet(from) + 0.06, REACH_TIME, TOUCH_AT_MOST) - REACH_TIME;
    return true;
  }

  /** Plays the way there in advance: how long until she stands in front of it. */
  private timeToGet(from: Standing): number {
    const s = { ...from.loco };
    const at = { x: from.x, z: from.z };
    const there = this.there;
    let t = 0;
    while (t < TOUCH_AT_MOST) {
      const input = this.steer({ ...at, loco: s });
      if (!input) break;
      stepLocomotion(s, input, 1 / 60);
      at.x += s.vx / 60;
      at.z += s.vz / 60;
      t += 1 / 60;
      if (this.there && Math.abs(normalizeAngle(this.yaw - s.yaw)) < 0.4) break;
    }
    this.there = there;
    return t;
  }

  /** What moves her instead of the controls, or null when they have her. */
  steer(from: Standing, blocked = false): LocomotionInput | null {
    if (!this.motion || this.back) return null;
    const dx = this.place.x - from.x;
    const dz = this.place.y - from.z;
    const left = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw);
    if (left < 0.05 || blocked) this.there = true;
    const { mode, speed, yaw } = from.loco;
    if (this.there && mode === 'stand' && speed < STILL && Math.abs(normalizeAngle(this.yaw - yaw)) < FACED) {
      this.setOff ??= this.t;
    }
    if (this.there) return { dirX: 0, dirZ: 0, targetSpeed: 0, faceYaw: this.yaw, quick: true };
    return { dirX: dx, dirZ: dz, targetSpeed: Math.min(1.9, Math.sqrt(9 * left) + 0.15) };
  }

  /** The button again, or no time to wait: what the thing does happens now. */
  skip(): void {
    if (this.reaching) this.touch();
    if (this.motion && !this.back) this.letGo(LET_GO);
  }

  /** What the thing does happens now; her hand goes on. */
  hurry(): void {
    if (this.reaching) this.touch();
  }

  /** Something else came up: the hand goes back and nothing happens. */
  cancel(): void {
    if (!this.reaching) return;
    this.effect = null;
    this.touched = true;
    this.letGo(LET_GO_QUICKLY);
  }

  /** Forgets everything at once: another room, another model. */
  reset(): void {
    this.motion = null;
    this.effect = null;
    this.back = null;
    this.weight = 0;
  }

  /** `walking`: the controls ask her to go somewhere. `busy`: a gesture has her body. */
  update(dt: number, walking = false, busy = false): void {
    if (!this.motion) return;
    this.t += dt;
    if (this.on >= 1) this.held ??= this.t;
    if (!this.touched && (this.held !== null || this.t >= TOUCH_AT_MOST)) this.touch();
    if (!this.motion) return;
    if (this.touched && !this.back) {
      const held = this.held === null ? 0 : this.t - this.held;
      // Something may be in her way: she does not stand and wait for ever.
      const never = this.held === null && this.t > GIVE_UP;
      if (walking || busy || never) this.letGo(LET_GO_QUICKLY);
      else if (held >= HOLD && (this.there || held >= HOLD_MAX)) this.letGo(this.low ? RISE : LET_GO);
    } else if (this.back && (walking || busy) && !this.walkedOff) {
      this.letGo(LET_GO_QUICKLY);
    }
    if (walking || busy) this.walkedOff = true;
    if (this.back) {
      this.back.t += dt;
      if (this.back.t >= this.back.time) this.reset();
    }
  }

  /** How much of its way the hand has behind it, 0..1. */
  private get on(): number {
    return this.setOff === null ? 0 : Math.max(0, Math.min(1, (this.t - this.setOff) / this.takes + 1e-6));
  }

  private touch(): void {
    this.touched = true;
    const effect = this.effect;
    this.effect = null;
    effect?.();
  }

  private letGo(time: number): void {
    this.back = { t: 0, from: this.weight, time };
  }

  /** What her body does about it this frame. */
  pose(): { reach: ReachInput | null; act: Bend | null; watch: { point: THREE.Vector3; weight: number } | null } {
    if (!this.motion) return { reach: null, act: null, watch: null };
    const { motion, back, on } = this;
    if (!back) {
      // Going down, the recorded arm is on its way by itself: only the end of it is aimed.
      const w = swing(this.low ? (on - 0.2) / 0.8 : on);
      this.weight = this.before.weight + (1 - this.before.weight) * w;
      if (this.before.weight > 0) this.point.lerpVectors(this.before.point, this.target, w);
      this.look.weight = swing(this.low ? this.t / 0.3 : on * 1.6);
    } else {
      const u = back.t / back.time;
      this.weight = back.from * (1 - swing(this.low && !this.walkedOff ? u * 1.7 : u));
      this.look.weight = Math.min(this.look.weight, 1 - swing(u * 1.4));
    }
    this.wrist.side = this.side;
    this.wrist.onTop = motion.onTop ?? false;
    this.wrist.grip = motion.grip;
    this.wrist.weight = this.weight;
    let act: Bend | null = null;
    if (this.low && !this.walkedOff && on > 0) {
      act = this.bend;
      act.side = this.side;
      act.down = on;
      act.up = back ? Math.max(1e-3, Math.min(1, back.t / back.time)) : 0;
    }
    // Bent down, her head goes with the recording.
    return { reach: this.wrist, act, watch: act ? null : this.look };
  }
}
