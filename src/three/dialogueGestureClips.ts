import * as THREE from 'three';
import type { SpeakerId } from '../assets/portraits';
import type { DialogueGestureId } from '../game/types';
import type { CustomGlbAnimator, GlbTargetSlot } from './customGlbRegistry';
import type { HumanoidRig } from './proceduralGait';
import { bakeKeyedClip, keyed, type PoseContext } from './prologueChoreography';

/**
 * Conversation gestures that no mocap clip covers, baked for the Tripo rig on top of the idle
 * (`wait`), so only one arm and the head move while the rest of the body keeps breathing:
 * - `radio_listen`: Flager talks over the implant link: two fingers go to the left earpiece, the
 *   head tilts towards it as she listens, the hand comes back down;
 * - `radio_talk`: she answers him: hand to the earpiece, a short press, chin down to talk;
 * - `implant_touch`: an implant notification: two fingers to the right temple, a small wince.
 * Each clip starts and ends exactly in the idle pose, so it fades in and out without a pop.
 */

export type BakedGestureClip = 'radio_listen' | 'radio_talk' | 'implant_touch';
export const BAKED_GESTURE_CLIPS: readonly BakedGestureClip[] = ['radio_listen', 'radio_talk', 'implant_touch'];

const FPS = 30;

/**
 * Earpiece and temple, in head-frame L units (up, fwd, left) from the head joint, measured on
 * fagatka.glb: eyes 0.047 units above the joint, 0.05 in front of it; leg length 0.445.
 */
export const EAR_POINT = [0.09, 0.0, 0.1] as const;
export const TEMPLE_POINT = [0.12, 0.08, 0.085] as const;

/**
 * Wrist offsets (up, fwd, out) from the point the fingertips should touch: the hand comes from in
 * front with the elbow forward and out at shoulder height (fitted on the rig, see the tests).
 */
const EAR_WRIST_OFFSET = [-0.04, 0.08, 0.11] as const;
const TEMPLE_WRIST_OFFSET = [-0.08, 0.08, 0.08] as const;

function wristFor(
  ctx: PoseContext,
  point: readonly [number, number, number],
  offset: readonly [number, number, number],
  side: 1 | -1
): THREE.Vector3 {
  const [u, f, l] = point;
  return ctx.headPoint(u + offset[0], f + offset[1], side * (l + offset[2]));
}

interface ReachKeys {
  /** [time, 0..1] envelope from idle (0) to the reach pose (1). */
  reach: ReadonlyArray<readonly [number, number]>;
  /** Extra pull of the wrist towards the head (a press), in L units. */
  press: ReadonlyArray<readonly [number, number]>;
  /** Head roll towards the hand, pitch (+ = chin down) and yaw towards the hand, in degrees. */
  roll: number;
  pitch: number;
  yaw: number;
}

function reachGesture(
  model: THREE.Object3D,
  rig: HumanoidRig,
  base: THREE.AnimationClip,
  name: BakedGestureClip,
  duration: number,
  side: 1 | -1,
  point: readonly [number, number, number],
  keys: ReachKeys
): THREE.AnimationClip {
  return bakeKeyedClip(
    model,
    rig,
    name,
    duration,
    FPS,
    false,
    (ctx, t) => {
      const e = keyed(t, keys.reach);
      const press = keyed(t, keys.press);
      // Head first (the hand target is relative to it): the neck takes 40 %, the head the rest.
      const tilt = ctx
        .roll(-side * keys.roll * e)
        .multiply(ctx.pitch(keys.pitch * e))
        .multiply(ctx.yaw(side * keys.yaw * e));
      const neck = rig.neck[0];
      if (neck) ctx.turn(neck, new THREE.Quaternion().slerp(tilt, 0.4));
      ctx.turn(rig.head, neck ? new THREE.Quaternion().slerp(tilt, 0.6) : tilt);

      const s = side === 1 ? rig.left : rig.right;
      const offset = point === EAR_POINT ? EAR_WRIST_OFFSET : TEMPLE_WRIST_OFFSET;
      const wrist = wristFor(ctx, point, offset, side).add(ctx.v(0.005 * press, -0.01 * press, -side * 0.02 * press));
      // Elbow forward and out, wrist flexed so the fingers curl onto the earpiece.
      ctx.arm(side, wrist, ctx.v(-1, 0.3, side * 0.6), ctx.pitch(-20));
      ctx.mix(s.upperarm, e);
    },
    { base }
  );
}

/** Bakes the requested gestures for a model in its bind pose, over its idle clip. */
export function bakeDialogueGestureClips(
  model: THREE.Object3D,
  rig: HumanoidRig,
  base: THREE.AnimationClip,
  names: readonly BakedGestureClip[] = BAKED_GESTURE_CLIPS
): THREE.AnimationClip[] {
  const out: THREE.AnimationClip[] = [];
  for (const name of names) {
    let clip: THREE.AnimationClip;
    if (name === 'radio_listen') {
      clip = reachGesture(model, rig, base, name, 1.6, 1, EAR_POINT, {
        reach: [[0.04, 0], [0.48, 1], [1.08, 1], [1.56, 0]],
        press: [[0.5, 0], [0.62, 0.6], [0.8, 0]],
        roll: 10,
        pitch: 3,
        yaw: 6,
      });
    } else if (name === 'radio_talk') {
      clip = reachGesture(model, rig, base, name, 1.5, 1, EAR_POINT, {
        reach: [[0.04, 0], [0.42, 1], [1.02, 1], [1.46, 0]],
        press: [[0.46, 0], [0.56, 1], [0.86, 1], [0.98, 0]],
        roll: 5,
        pitch: 8,
        yaw: 0,
      });
    } else {
      clip = reachGesture(model, rig, base, name, 1.5, -1, TEMPLE_POINT, {
        reach: [[0.04, 0], [0.46, 1], [1.0, 1], [1.46, 0]],
        press: [[0.46, 0], [0.6, 0.5], [0.9, 0.3], [1.0, 0]],
        roll: 4,
        pitch: 7,
        yaw: -4,
      });
    }
    clip.userData = { procedural: true, dialogueGesture: name };
    out.push(clip);
  }
  return out;
}

/** Mocap clip names per gesture (each character has its own subset); `sit_` for seated ones. */
const CLIP_NAMES: Record<DialogueGestureId, readonly string[]> = {
  radio_listen: ['radio_listen'],
  radio_talk: ['radio_talk'],
  implant_touch: ['implant_touch'],
  agree: ['agree'],
  angry: ['angry_01'],
  frustrated: ['frustrated_02'],
  fold_arms: ['fold_arms'],
  look_around: ['look_around'],
  greet: ['greet_03'],
  cry: ['cry'],
  clap: ['clap'],
};

/**
 * Patterns that play a gesture on a character, tried in order with `playOneShot`; a character
 * without any of them skips the gesture. Seated characters (base loop `sit_*`) only get the
 * seated composites, since a standing clip would pull them up off the mattress.
 */
export function gestureClipPatterns(gesture: DialogueGestureId, seated: boolean): RegExp[] {
  const names = CLIP_NAMES[gesture] ?? [];
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const out: RegExp[] = [];
  for (const n of names) {
    if (seated) out.push(new RegExp(`^sit_${esc(n)}$`));
    else out.push(new RegExp(`^${esc(n)}$`));
  }
  return out;
}

/** Characters with a body on the maps, by the GLB slot their prop instantiates. */
export const SPEAKER_GLB_SLOTS: Partial<Record<SpeakerId, GlbTargetSlot>> = {
  sasiad: 'npc',
  melci: 'npc_melci',
  kondzio: 'hologram',
  danek: 'jasnowidz',
};

/** Slots whose resting loop is seated (`sit_cross`). */
export const SEATED_GLB_SLOTS: ReadonlySet<GlbTargetSlot> = new Set<GlbTargetSlot>(['jasnowidz']);

/** Plays a gesture on an animator; false when the character has no clip for it. */
export function playDialogueGesture(
  animator: CustomGlbAnimator | undefined,
  gesture: DialogueGestureId,
  seated: boolean
): boolean {
  if (!animator?.playOneShot) return false;
  for (const pattern of gestureClipPatterns(gesture, seated)) {
    if (animator.playOneShot(pattern)) return true;
  }
  return false;
}
