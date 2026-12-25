import * as THREE from 'three';
import type { DialogueGestureId } from '../game/types';
import { keyed } from './prologueChoreography';

/**
 * Body language between lines: heads that follow whoever they talk to, and simple talking motions
 * for characters built of plain shapes (Rysiek has no skeleton, so no clip can move him).
 */

const MAX_YAW = THREE.MathUtils.degToRad(55);
const MAX_PITCH = THREE.MathUtils.degToRad(20);
/** Past this the other one stands behind: a head that strains over the shoulder looks broken. */
const GIVE_UP_YAW = THREE.MathUtils.degToRad(105);
const NOD_SEC = 1.3;
const NOD_PITCH = [
  [0.05, 0],
  [0.32, 0.17],
  [0.58, 0.01],
  [0.82, 0.11],
  [1.2, 0],
] as const;
const UP = new THREE.Vector3(0, 1, 0);

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Yaw and pitch (radians, + = chin down) that turn a head towards a point, within human limits. */
export function headTurnTowards(
  head: { x: number; y: number; z: number },
  bodyYaw: number,
  target: { x: number; y: number; z: number }
): { yaw: number; pitch: number } | null {
  const dx = target.x - head.x;
  const dz = target.z - head.z;
  const flat = Math.hypot(dx, dz);
  if (flat < 0.05) return null;
  const yaw = wrap(Math.atan2(dx, dz) - bodyYaw);
  if (Math.abs(yaw) > GIVE_UP_YAW) return null;
  return {
    yaw: THREE.MathUtils.clamp(yaw, -MAX_YAW, MAX_YAW),
    pitch: THREE.MathUtils.clamp(Math.atan2(head.y - target.y, flat), -MAX_PITCH, MAX_PITCH),
  };
}

/** The head bone of a character model, or null. */
export function findHeadBone(root: THREE.Object3D): THREE.Object3D | null {
  let head: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (!head && (o as THREE.Bone).isBone && /head$/i.test(o.name)) head = o;
  });
  return head;
}

/**
 * Turns a head (and a bit of the neck) on top of whatever clip plays. Call `restore` before the
 * animation mixer runs and `apply` after it: the mixer skips bones whose clip value did not change,
 * so without the restore the turn would pile up frame by frame.
 */
export class HeadLook {
  private head: THREE.Object3D | null = null;
  private neck: THREE.Object3D | null = null;
  private readonly savedHead = new THREE.Quaternion();
  private readonly savedNeck = new THREE.Quaternion();
  private turned = false;
  private yaw = 0;
  private pitch = 0;
  private readonly headPos = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly part = new THREE.Quaternion();
  private readonly parentQ = new THREE.Quaternion();
  private readonly pitchQ = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();

  private nodT = Infinity;

  /** A listener's small nod, on top of the clip and the turn. */
  nod(): boolean {
    if (!this.head) return false;
    this.nodT = 0;
    return true;
  }

  setHead(head: THREE.Object3D | null): void {
    if (head === this.head) return;
    this.head = head;
    const parent = head?.parent ?? null;
    this.neck = parent && (parent as THREE.Bone).isBone && /neck/i.test(parent.name) ? parent : null;
    this.turned = false;
    this.yaw = 0;
    this.pitch = 0;
  }

  restore(): void {
    if (!this.turned) return;
    this.head?.quaternion.copy(this.savedHead);
    this.neck?.quaternion.copy(this.savedNeck);
    this.turned = false;
  }

  /** `target` null lets the head drift back to the clip. */
  apply(bodyYaw: number, target: THREE.Vector3 | null, dt: number): void {
    const head = this.head;
    if (!head) return;
    let wantYaw = 0;
    let wantPitch = 0;
    if (target) {
      head.getWorldPosition(this.headPos);
      const turn = headTurnTowards(this.headPos, bodyYaw, target);
      if (turn) {
        wantYaw = turn.yaw;
        wantPitch = turn.pitch;
      }
    }
    const k = 1 - Math.exp(-5 * dt);
    this.yaw += (wantYaw - this.yaw) * k;
    this.pitch += (wantPitch - this.pitch) * k;
    let nod = 0;
    if (this.nodT < NOD_SEC) {
      this.nodT += dt;
      nod = keyed(this.nodT, NOD_PITCH);
    }
    if (Math.abs(this.yaw) < 1e-3 && Math.abs(this.pitch) < 1e-3 && nod === 0) return;

    this.savedHead.copy(head.quaternion);
    if (this.neck) this.savedNeck.copy(this.neck.quaternion);
    this.turned = true;
    this.axis.set(Math.cos(bodyYaw), 0, -Math.sin(bodyYaw));
    this.q.setFromAxisAngle(UP, this.yaw).multiply(this.pitchQ.setFromAxisAngle(this.axis, this.pitch + nod));
    if (this.neck) {
      this.turnBone(this.neck, 0.4);
      this.turnBone(head, 0.6);
    } else {
      this.turnBone(head, 1);
    }
  }

  private turnBone(bone: THREE.Object3D, share: number): void {
    this.part.identity().slerp(this.q, share);
    bone.parent!.getWorldQuaternion(this.parentQ);
    // local' = parent^-1 * turn * parent * local
    bone.quaternion.premultiply(this.parentQ).premultiply(this.part).premultiply(this.parentQ.invert());
  }
}

/** The moving parts of a character without a skeleton. */
export interface FigureParts {
  npcHead?: THREE.Object3D;
  npcTorso?: THREE.Object3D;
  npcArms?: { left: THREE.Object3D; right: THREE.Object3D };
}

const FIGURE_GESTURE_SEC = 1.9;

/** Talking motions for a figure of plain shapes: arms swing up from the shoulder, the head nods. */
export class FigureTalk {
  private gesture: DialogueGestureId | null = null;
  private t = 0;
  private headYaw = 0;
  private rest = new WeakMap<THREE.Object3D, { x: number; z: number; py: number; pz: number }>();

  play(gesture: DialogueGestureId): boolean {
    this.gesture = gesture;
    this.t = 0;
    return true;
  }

  /** Call after the scene's own breathing sways have set the parts. */
  update(parts: FigureParts, bodyYaw: number, target: THREE.Vector3 | null, dt: number, scratch: THREE.Vector3): void {
    const head = parts.npcHead;
    let want = 0;
    if (head && target) want = headTurnTowards(head.getWorldPosition(scratch), bodyYaw, target)?.yaw ?? 0;
    this.headYaw += (want - this.headYaw) * (1 - Math.exp(-5 * dt));
    if (head && target) head.rotation.y = this.headYaw + head.rotation.y * 0.25;
    if (parts.npcTorso && target) parts.npcTorso.rotation.y = this.headYaw * 0.3;

    let e = 0;
    let beat = 0;
    if (this.gesture) {
      this.t += dt;
      const p = this.t / FIGURE_GESTURE_SEC;
      if (p >= 1) this.gesture = null;
      else {
        e = Math.min(1, Math.sin(Math.PI * p) * 1.6);
        beat = Math.sin(this.t * 7) * e;
      }
    }
    const g = this.gesture;
    if (head && g) {
      if (g === 'deny') head.rotation.y += Math.sin(this.t * 9) * 0.28 * e;
      else if (g === 'agree' || g === 'nod' || g === 'explain') head.rotation.x += Math.max(0, beat) * 0.2;
      else if (g === 'question' || g === 'shrug') head.rotation.z = 0.16 * e;
      else if (g === 'angry') head.rotation.x += 0.12 * e;
    } else if (head) {
      head.rotation.z = 0;
    }
    if (!parts.npcArms) return;
    const both = g === 'open_hands' || g === 'shrug' || g === 'angry' || g === 'clap';
    this.arm(parts.npcArms.left, g && (both || g === 'explain_left') ? e : 0, beat, -1, g);
    this.arm(parts.npcArms.right, g && g !== 'explain_left' && g !== 'nod' && g !== 'agree' ? e : 0, beat, 1, g);
  }

  private arm(arm: THREE.Object3D, e: number, beat: number, side: 1 | -1, g: DialogueGestureId | null): void {
    let r = this.rest.get(arm);
    if (!r) {
      r = { x: arm.rotation.x, z: arm.rotation.z, py: arm.position.y, pz: arm.position.z };
      this.rest.set(arm, r);
    }
    const raise = g === 'point' ? -1.0 : g === 'angry' ? -0.95 : -0.65;
    const out = g === 'shrug' || g === 'open_hands' ? 0.45 : 0.12;
    arm.rotation.x = r.x + raise * e + beat * 0.12;
    arm.rotation.z = r.z + side * out * e;
    // The box turns about its middle: lifting and pushing it keeps the shoulder in place.
    arm.position.y = r.py + 0.07 * e;
    arm.position.z = r.pz + 0.09 * e;
  }
}
