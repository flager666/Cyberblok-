import * as THREE from 'three';
import type { SpeakerId } from '../assets/portraits';
import type { DialogueGestureId } from '../game/types';
import type { CustomGlbAnimator, GlbTargetSlot } from './customGlbRegistry';
import type { HumanoidRig } from './proceduralGait';
import { bakeKeyedClip, keyed, namedFingers, type HandFrame } from './prologueChoreography';

/**
 * Conversation gestures that no mocap clip covers, baked for the Tripo rig on top of the idle
 * (`wait`), so only one arm and the head move while the rest of the body keeps breathing:
 * - `radio_listen`: Flager talks over the implant link: the index and middle fingertips settle on
 *   the outside of the left headphone cup, the head leans into the hand, the hand comes back down;
 * - `radio_talk`: she answers him: the index finger alone presses the cup (the knuckle gives, the
 *   wrist pushes in), chin down to talk, then lets go;
 * - `implant_touch`: an implant notification: two fingers to the right temple, a small wince.
 * The forearm comes up from below with the elbow out and forward, so it never crosses the face. Each clip
 * starts and ends exactly in the idle pose, so it fades in and out without a pop.
 */

export type TouchGestureClip = 'radio_listen' | 'radio_talk' | 'implant_touch';
/**
 * Talking hands, for every character with a skeleton: the hands leave the idle, do one phrase in
 * front of the chest and go back. (A listener's `nod` is not a clip: HeadLook adds it on the fly.)
 */
export type TalkGestureClip =
  | 'explain'
  | 'explain_left'
  | 'open_hands'
  | 'question'
  | 'shrug'
  | 'point'
  | 'deny'
  | 'think';
export type BakedGestureClip = TouchGestureClip | TalkGestureClip;
export const TOUCH_GESTURE_CLIPS: readonly TouchGestureClip[] = ['radio_listen', 'radio_talk', 'implant_touch'];
export const TALK_GESTURE_CLIPS: readonly TalkGestureClip[] = [
  'explain',
  'explain_left',
  'open_hands',
  'question',
  'shrug',
  'point',
  'deny',
  'think',
];
export const BAKED_GESTURE_CLIPS: readonly BakedGestureClip[] = [...TOUCH_GESTURE_CLIPS, ...TALK_GESTURE_CLIPS];

const FPS = 30;
/** Talking hands move slower than a fingertip finding an earpiece; half the keys to bake. */
const TALK_FPS = 20;

/**
 * Outer face of the left headphone cup and the temple, in head-frame L units (up, fwd, out to the
 * gesture's side) from the head joint. Measured by raycasting fagatka.glb and fagatka_bielizna.glb
 * in the bind pose: the cup face sits 0.17–0.175 L out, centre 0.07–0.09 L up, 0.01 L forward.
 */
export const EARCUP_FACE = [0.085, 0.012, 0.172] as const;
/** The temple in front of the cup, skin or hair surface (raycast: 0.09–0.105 L out at 0.12 up, 0.1 forward). */
export const TEMPLE_POINT = [0.13, 0.1, 0.098] as const;

type Vec3Tuple = readonly [number, number, number];
type Shape = { index: readonly number[]; middle: readonly number[]; ring: readonly number[]; little: readonly number[]; thumb: number };
type Keys = ReadonlyArray<readonly [number, number]>;

interface TouchSpec {
  side: 1 | -1;
  /** Surface point to touch (head frame, L units: up, fwd, out). */
  point: Vec3Tuple;
  /** Where the fingertips sit relative to `point` (head frame, L units; out = pad thickness). */
  contact: Vec3Tuple;
  /** Which fingertips aim at the contact point (their midpoint). */
  fingers: ReadonlyArray<'index' | 'middle'>;
  /** Finger direction and palm direction in the head frame (up, fwd, out). */
  fingerDir: Vec3Tuple;
  palmDir: Vec3Tuple;
  /** Elbow pole (up, fwd, out), L units. */
  pole: Vec3Tuple;
  /** Finger curl in degrees per joint, knuckle first; thumb swing across the palm. */
  shape: Shape;
  /** Envelope from idle (0) to the touch (1). */
  reach: Keys;
  /** Fingers change from the idle curl to `shape` (lags the arm on the way in, leads it out). */
  fingersIn: Keys;
  /** Press into the surface (0..1): the knuckle gives, the contact moves in. */
  press: Keys;
  /** Extra index knuckle flex at full press, degrees; contact depth at full press, L units. */
  pressFlex: number;
  pressDepth: number;
  /** Lift-off before the arm drops (0..1), L units out at 1. */
  lift: Keys;
  /** Head roll towards the hand, pitch (+ = chin down) and yaw towards the hand, degrees. */
  roll: number;
  pitch: number;
  yaw: number;
}

function touchGesture(
  model: THREE.Object3D,
  rig: HumanoidRig,
  base: THREE.AnimationClip,
  name: string,
  duration: number,
  spec: TouchSpec
): THREE.AnimationClip {
  const side = spec.side;
  const s = side === 1 ? rig.left : rig.right;
  const named = namedFingers(s.fingers);
  return bakeKeyedClip(
    model,
    rig,
    name,
    duration,
    FPS,
    false,
    (ctx, t) => {
      const e = keyed(t, spec.reach);
      const fingersIn = keyed(t, spec.fingersIn);
      const press = keyed(t, spec.press);
      const lift = keyed(t, spec.lift);

      // Head first (the touch point rides on it): the neck takes 40 %, the head the rest.
      const tilt = ctx
        .roll(-side * spec.roll * e)
        .multiply(ctx.pitch(spec.pitch * e))
        .multiply(ctx.yaw(side * spec.yaw * e));
      const neck = rig.neck[0];
      if (neck) ctx.turn(neck, new THREE.Quaternion().slerp(tilt, 0.4));
      ctx.turn(rig.head, neck ? new THREE.Quaternion().slerp(tilt, 0.6) : tilt);

      // Idle arm, before anything below moves it: where the path starts.
      const idleWrist = ctx.pos(s.hand);
      const idleElbow = ctx.pos(s.forearm);
      const shoulder = ctx.pos(s.upperarm);
      const idleHand = ctx.rotation(s.hand);

      const headQ = ctx.headRotation();
      const inHead = (u: number, f: number, o: number) => ctx.v(u, f, side * o).applyQuaternion(headQ);
      const [pu, pf, po] = spec.point;
      const [cu, cf, co] = spec.contact;
      const target = ctx.headPoint(pu + cu, pf + cf, side * (po + co - spec.pressDepth * press + 0.03 * lift));
      const fingerDir = inHead(...spec.fingerDir);
      const palmDir = inHead(...spec.palmDir);
      const pole = inHead(...spec.pole).normalize();

      const curlFingers = (frame: HandFrame | null, shapeWeight: number) => {
        if (!frame) return;
        const scale = (degs: readonly number[]) => degs.map((d) => d * shapeWeight);
        const indexDegs = spec.shape.index.map((d, i) => (i === 0 ? d + spec.pressFlex * press : d));
        ctx.curl(named.index, scale(indexDegs), frame.curlAxis);
        ctx.curl(named.middle, scale(spec.shape.middle), frame.curlAxis);
        ctx.curl(named.ring, scale(spec.shape.ring), frame.curlAxis);
        ctx.curl(named.little, scale(spec.shape.little), frame.curlAxis);
        if (s.thumb) ctx.curl([s.thumb[0]], [spec.shape.thumb * shapeWeight], frame.thumbAxis);
      };
      const tipNow = () => {
        const tips = spec.fingers
          .map((k) => named[k])
          .filter((c): c is THREE.Bone[] => Boolean(c))
          .map((c) => ctx.fingertip(c));
        if (tips.length === 0) return ctx.pos(s.hand);
        return tips.reduce((acc, p) => acc.add(p), new THREE.Vector3()).multiplyScalar(1 / tips.length);
      };

      // The touch: fingertip IK. Solve the arm for a wrist guess, pose the hand, see where the
      // fingertips landed and move the wrist by the miss; a few rounds converge to well under 1 mm.
      const touchHand = ctx.handRotationFor(side, fingerDir, palmDir);
      const wrist = target.clone().addScaledVector(fingerDir, -0.2 * ctx.L);
      for (let i = 0; i < 5; i++) {
        ctx.arm(side, wrist, pole);
        curlFingers(touchHand ? ctx.setHand(side, touchHand) : null, 1);
        wrist.add(new THREE.Vector3().subVectors(target, tipNow()));
      }
      const touchElbow = ctx.pos(s.forearm);

      // The way there and back: the wrist rises on an arc bowed forward, in front of the shoulder
      // (a straight line from the hip would pass the shoulder so close that the arm folds and the
      // elbow flies up like a wing); the hand turns from its idle angle to the touch angle a little
      // behind the arm.
      const arc = Math.sin(Math.PI * e);
      const path = idleWrist
        .clone()
        .lerp(wrist, e)
        .add(ctx.v(0, 0.16 * arc, side * 0.04 * arc));
      // Elbow: its own path from the idle spot to the touch spot, bowed forward and a little down;
      // the IK pole points at it, so the elbow glides instead of flipping between planes.
      const elbowAt = idleElbow
        .clone()
        .lerp(touchElbow, THREE.MathUtils.smoothstep(e, 0, 1))
        .add(ctx.v(-0.06 * arc, 0.12 * arc, side * 0.04 * arc));
      const swing = elbowAt.sub(shoulder.clone().lerp(path, 0.5));
      ctx.arm(side, path, swing.lengthSq() > 1e-10 ? swing.normalize() : pole);
      const handTurn = THREE.MathUtils.smoothstep(e, 0.15, 0.85);
      const hand = touchHand ? idleHand.clone().slerp(touchHand, handTurn) : null;
      curlFingers(hand ? ctx.setHand(side, hand, fingersIn) : null, fingersIn);
      // The solved arm matches the idle one closely at e = 0; this makes it exact.
      ctx.mix(s.upperarm, THREE.MathUtils.smoothstep(e, 0, 0.12));
    },
    { base }
  );
}

// ── Talking hands ──────────────────────────────────────────────────────────────────────────────

/** One arm of a talking gesture. Offsets are in L units from the shoulder joint: up, fwd, out. */
interface TalkArm {
  side: 1 | -1;
  /** Wrist path: time, then up / fwd / out. Eased between the keys. */
  wrist: ReadonlyArray<readonly [number, number, number, number]>;
  /** Fingers and palm directions in the body frame (up, fwd, out). */
  fingerDir: Vec3Tuple;
  palmDir: Vec3Tuple;
  /** Finger curl in degrees per joint. */
  shape: Shape;
}

interface TalkSpec {
  duration: number;
  /** Envelope from the idle (0) to the gesture (1) and back. */
  reach: Keys;
  arms: readonly TalkArm[];
  /** Head pitch (+ = chin down), yaw (+ = to her left) and roll, degrees. */
  pitch?: Keys;
  yaw?: Keys;
  roll?: Keys;
  /** Shoulder lift, degrees. */
  shoulders?: Keys;
}

/** A relaxed open hand. */
const OPEN: Shape = { index: [6, 10, 6], middle: [10, 14, 8], ring: [14, 18, 10], little: [18, 20, 10], thumb: 8 };
const POINTING: Shape = { index: [2, 4, 2], middle: [62, 78, 45], ring: [70, 82, 48], little: [74, 82, 48], thumb: 30 };

/** Elbows hang down and a little out: hands in front of the chest never lift them like wings. */
const TALK_POLE: Vec3Tuple = [-1, -0.35, 0.35];

function talkGesture(
  model: THREE.Object3D,
  rig: HumanoidRig,
  base: THREE.AnimationClip,
  name: string,
  spec: TalkSpec
): THREE.AnimationClip {
  const track = (keys: Keys | undefined, t: number) => (keys ? keyed(t, keys) : 0);
  return bakeKeyedClip(
    model,
    rig,
    name,
    spec.duration,
    TALK_FPS,
    false,
    (ctx, t) => {
      const e = keyed(t, spec.reach);
      const look = ctx
        .yaw(track(spec.yaw, t))
        .multiply(ctx.pitch(track(spec.pitch, t)))
        .multiply(ctx.roll(track(spec.roll, t)));
      const neck = rig.neck[0];
      if (neck) ctx.turn(neck, new THREE.Quaternion().slerp(look, 0.4));
      ctx.turn(rig.head, neck ? new THREE.Quaternion().slerp(look, 0.6) : look);

      const lift = track(spec.shoulders, t);
      if (lift !== 0) {
        const chest = rig.spine[rig.spine.length - 1];
        for (const side of [1, -1] as const) {
          const clavicle = (side === 1 ? rig.left : rig.right).upperarm.parent;
          if (clavicle && (clavicle as THREE.Bone).isBone && clavicle !== chest) ctx.turn(clavicle, ctx.roll(side * lift));
        }
      }
      if (e <= 0) return;

      for (const arm of spec.arms) {
        const side = arm.side;
        const s = side === 1 ? rig.left : rig.right;
        const named = namedFingers(s.fingers);
        const dir = ([u, f, o]: Vec3Tuple) => ctx.v(u, f, side * o).normalize();
        const idleWrist = ctx.pos(s.hand);
        const idleElbow = ctx.pos(s.forearm);
        const shoulder = ctx.pos(s.upperarm);
        const idleHand = ctx.rotation(s.hand);
        const at = (axis: 1 | 2 | 3) => keyed(t, arm.wrist.map((k) => [k[0], k[axis]] as const));
        const target = shoulder.clone().add(ctx.v(at(1), at(2), side * at(3)));

        // Where the elbow sits in the full pose, so the way there glides instead of flipping.
        ctx.arm(side, target, dir(TALK_POLE));
        const poseElbow = ctx.pos(s.forearm);
        const arc = Math.sin(Math.PI * e);
        const wrist = idleWrist.clone().lerp(target, e).add(ctx.v(0, 0.1 * arc, side * 0.05 * arc));
        const elbow = idleElbow
          .clone()
          .lerp(poseElbow, THREE.MathUtils.smoothstep(e, 0, 1))
          .add(ctx.v(-0.05 * arc, 0, side * 0.05 * arc));
        const swing = elbow.sub(shoulder.clone().lerp(wrist, 0.5));
        ctx.arm(side, wrist, swing.lengthSq() > 1e-10 ? swing.normalize() : dir(TALK_POLE));

        const poseHand = ctx.handRotationFor(side, dir(arm.fingerDir), dir(arm.palmDir));
        const open = THREE.MathUtils.smoothstep(e, 0.1, 0.9);
        const frame = poseHand ? ctx.setHand(side, idleHand.clone().slerp(poseHand, open), open) : null;
        if (frame) {
          const scale = (degs: readonly number[]) => degs.map((d) => d * open);
          ctx.curl(named.index, scale(arm.shape.index), frame.curlAxis);
          ctx.curl(named.middle, scale(arm.shape.middle), frame.curlAxis);
          ctx.curl(named.ring, scale(arm.shape.ring), frame.curlAxis);
          ctx.curl(named.little, scale(arm.shape.little), frame.curlAxis);
          if (s.thumb) ctx.curl([s.thumb[0]], [arm.shape.thumb * open], frame.thumbAxis);
        }
        ctx.mix(s.upperarm, THREE.MathUtils.smoothstep(e, 0, 0.12));
      }
    },
    { base }
  );
}

const TALK_SPECS: Record<Exclude<TalkGestureClip, 'think'>, TalkSpec> = {
  // One hand lays it out, palm up, two beats.
  explain: {
    duration: 2.3,
    reach: [[0.02, 0], [0.5, 1], [1.7, 1], [2.26, 0]],
    arms: [
      {
        side: -1,
        wrist: [[0.4, -0.25, 0.34, 0.02], [0.75, -0.32, 0.42, 0.1], [1.05, -0.26, 0.37, 0.03], [1.4, -0.33, 0.44, 0.16], [1.8, -0.29, 0.38, 0.12]],
        fingerDir: [0.5, 0.8, -0.1],
        palmDir: [0.8, 0, -0.6],
        shape: OPEN,
      },
    ],
    pitch: [[0.45, 0], [0.75, 4], [1.05, 0], [1.4, 5], [1.9, 0]],
    yaw: [[0.3, 0], [0.8, -3], [1.7, 0]],
  },
  // The other hand, on edge: chops the point into slices.
  explain_left: {
    duration: 2.3,
    reach: [[0.02, 0], [0.48, 1], [1.7, 1], [2.26, 0]],
    arms: [
      {
        side: 1,
        wrist: [[0.4, -0.20, 0.36, -0.02], [0.68, -0.33, 0.40, 0.0], [0.95, -0.22, 0.37, 0.08], [1.22, -0.34, 0.41, 0.1], [1.7, -0.30, 0.38, 0.12]],
        fingerDir: [0.5, 0.85, -0.05],
        palmDir: [0.1, 0, -1],
        shape: OPEN,
      },
    ],
    pitch: [[0.42, 0], [0.68, 4], [0.95, 0], [1.22, 4], [1.8, 0]],
    yaw: [[0.3, 0], [0.8, 3], [1.7, 0]],
  },
  // Both hands open up and out.
  open_hands: {
    duration: 2.4,
    reach: [[0.02, 0], [0.55, 1], [1.7, 1], [2.36, 0]],
    arms: ([1, -1] as const).map((side) => ({
      side,
      wrist: [[0.5, -0.29, 0.36, -0.04], [0.95, -0.27, 0.40, 0.22], [1.7, -0.32, 0.36, 0.26]],
      fingerDir: [0.4, 0.8, 0.4],
      palmDir: [0.9, 0.1, -0.3],
      shape: OPEN,
    })),
    pitch: [[0.4, 0], [0.9, -4], [1.5, -2], [2.1, 0]],
    roll: [[0.5, 0], [1.0, 3], [2.0, 0]],
  },
  // Palm up to the side, the head tips: well?
  question: {
    duration: 2.1,
    reach: [[0.02, 0], [0.48, 1], [1.5, 1], [2.06, 0]],
    arms: [
      {
        side: -1,
        wrist: [[0.45, -0.28, 0.35, 0.12], [0.85, -0.22, 0.39, 0.24], [1.5, -0.25, 0.37, 0.24]],
        fingerDir: [0.4, 0.75, 0.5],
        palmDir: [0.95, 0, -0.1],
        shape: OPEN,
      },
    ],
    pitch: [[0.3, 0], [0.8, -5], [1.5, -4], [2.0, 0]],
    roll: [[0.3, 0], [0.8, 11], [1.5, 9], [2.0, 0]],
  },
  // Shoulders up, elbows in, palms out to the sides.
  shrug: {
    duration: 1.9,
    reach: [[0.02, 0], [0.45, 1], [1.2, 1], [1.86, 0]],
    arms: ([1, -1] as const).map((side) => ({
      side,
      wrist: [[0.4, -0.36, 0.30, 0.2], [0.65, -0.28, 0.32, 0.3], [1.2, -0.32, 0.31, 0.29]],
      fingerDir: [0.15, 0.6, 0.8],
      palmDir: [0.95, 0.1, 0],
      shape: OPEN,
    })),
    pitch: [[0.3, 0], [0.65, 3], [1.4, 0]],
    roll: [[0.3, 0], [0.65, -11], [1.2, -9], [1.8, 0]],
    shoulders: [[0.25, 0], [0.6, 17], [1.0, 15], [1.5, 0]],
  },
  // An arm out ahead, the index finger straight.
  point: {
    duration: 2.0,
    reach: [[0.02, 0], [0.45, 1], [1.35, 1], [1.96, 0]],
    arms: [
      {
        side: -1,
        wrist: [[0.4, -0.20, 0.52, 0.02], [0.6, -0.16, 0.62, 0.06], [0.85, -0.18, 0.58, 0.05], [1.35, -0.18, 0.60, 0.06]],
        fingerDir: [0.05, 1, 0.08],
        palmDir: [-0.75, 0, -0.65],
        shape: POINTING,
      },
    ],
    pitch: [[0.3, 0], [0.6, 3], [1.5, 0]],
    yaw: [[0.3, 0], [0.6, -5], [1.4, -4], [1.9, 0]],
  },
  // The head shakes, a flat hand waves it off.
  deny: {
    duration: 2.0,
    reach: [[0.02, 0], [0.45, 1], [1.4, 1], [1.96, 0]],
    arms: [
      {
        side: -1,
        wrist: [[0.4, -0.23, 0.38, -0.12], [0.7, -0.21, 0.40, 0.14], [1.0, -0.23, 0.39, -0.06], [1.35, -0.23, 0.39, 0.14]],
        fingerDir: [0.55, 0.75, -0.25],
        palmDir: [-0.55, 0.75, -0.1],
        shape: OPEN,
      },
    ],
    yaw: [[0.2, 0], [0.45, 17], [0.8, -17], [1.12, 13], [1.42, -8], [1.75, 0]],
    pitch: [[0.2, 0], [0.5, 3], [1.4, 2], [1.8, 0]],
  },
};

/** Where the bent index finger rests on the chin, head frame (up, fwd, out), L units. */
export const CHIN_POINT = [-0.08, 0.115, 0.012] as const;

/** Bakes the requested gestures for a model in its bind pose, over its idle clip. */
export function bakeDialogueGestureClips(
  model: THREE.Object3D,
  rig: HumanoidRig,
  base: THREE.AnimationClip,
  names: readonly BakedGestureClip[] = BAKED_GESTURE_CLIPS,
  /** Clip name prefix (`sit_` over a seated base). */
  prefix = ''
): THREE.AnimationClip[] {
  const out: THREE.AnimationClip[] = [];
  for (const name of names) {
    let clip: THREE.AnimationClip;
    if (name === 'think') {
      // Finger to the chin, eyes down and away.
      clip = touchGesture(model, rig, base, name, 2.4, {
        side: -1,
        point: CHIN_POINT,
        contact: [-0.012, 0.022, 0],
        fingers: ['index'],
        fingerDir: [0.75, -0.3, -0.45],
        palmDir: [0.1, -0.9, -0.3],
        pole: [-1, 0.15, 0.4],
        shape: { index: [20, 35, 20], middle: [55, 70, 40], ring: [62, 78, 45], little: [66, 80, 45], thumb: 20 },
        reach: [[0.04, 0], [0.62, 1], [1.7, 1], [2.36, 0]],
        fingersIn: [[0.2, 0], [0.6, 1], [1.66, 1], [2.1, 0]],
        press: [[0.6, 0], [0.8, 0.4], [1.0, 0]],
        pressFlex: 6,
        pressDepth: 0,
        lift: [[1.6, 0], [1.78, 1]],
        roll: 5,
        pitch: 6,
        yaw: 8,
      });
    } else if ((TALK_GESTURE_CLIPS as readonly string[]).includes(name)) {
      clip = talkGesture(model, rig, base, name, TALK_SPECS[name as Exclude<TalkGestureClip, 'think'>]);
    } else if (name === 'radio_listen') {
      clip = touchGesture(model, rig, base, name, 1.7, {
        side: 1,
        point: EARCUP_FACE,
        contact: [0.03, 0.004, 0.012],
        fingers: ['index', 'middle'],
        fingerDir: [0.75, -0.55, -0.3],
        palmDir: [0, 0.25, -1],
        pole: [-1, 0.45, 0.7],
        shape: { index: [2, 5, 3], middle: [3, 6, 3], ring: [70, 85, 50], little: [75, 85, 50], thumb: 30 },
        reach: [[0.04, 0], [0.56, 1], [1.2, 1], [1.68, 0]],
        fingersIn: [[0.18, 0], [0.5, 1], [1.12, 1], [1.4, 0]],
        press: [[0.46, 0], [0.56, 0.6], [0.72, 0]],
        pressFlex: 6,
        pressDepth: 0.006,
        lift: [[1.1, 0], [1.24, 1]],
        roll: 12,
        pitch: 5,
        yaw: 6,
      });
    } else if (name === 'radio_talk') {
      clip = touchGesture(model, rig, base, name, 1.5, {
        side: 1,
        point: EARCUP_FACE,
        contact: [0.018, 0.02, 0.01],
        fingers: ['index'],
        fingerDir: [0.7, -0.5, -0.45],
        palmDir: [0, 0.35, -1],
        pole: [-1, 0.5, 0.6],
        shape: { index: [4, 8, 6], middle: [55, 75, 45], ring: [75, 85, 50], little: [80, 85, 50], thumb: 35 },
        reach: [[0.04, 0], [0.4, 1], [1.02, 1], [1.46, 0]],
        fingersIn: [[0.14, 0], [0.4, 1], [0.98, 1], [1.24, 0]],
        press: [[0.42, 0], [0.52, 1], [0.86, 1], [0.96, 0]],
        pressFlex: 16,
        pressDepth: 0.012,
        lift: [[0.94, 0], [1.06, 1]],
        roll: 6,
        pitch: 10,
        yaw: 0,
      });
    } else {
      clip = touchGesture(model, rig, base, name, 1.5, {
        side: -1,
        point: TEMPLE_POINT,
        contact: [0, 0, 0.008],
        fingers: ['index', 'middle'],
        fingerDir: [0.8, -0.3, -0.4],
        palmDir: [0, 0.35, -1],
        pole: [-1, 0.55, 0.55],
        shape: { index: [8, 12, 8], middle: [8, 12, 8], ring: [70, 85, 50], little: [75, 85, 50], thumb: 30 },
        reach: [[0.04, 0], [0.46, 1], [1.0, 1], [1.46, 0]],
        fingersIn: [[0.16, 0], [0.46, 1], [0.96, 1], [1.22, 0]],
        press: [[0.46, 0], [0.6, 0.5], [0.9, 0.3], [1.0, 0]],
        pressFlex: 8,
        pressDepth: 0.006,
        lift: [[0.94, 0], [1.06, 1]],
        roll: 4,
        pitch: 7,
        yaw: -4,
      });
    }
    clip.name = `${prefix}${name}`;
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
  look_around: ['look_calm', 'look_around'],
  greet: ['greet_03'],
  cry: ['cry'],
  clap: ['clap'],
  explain: ['explain'],
  explain_left: ['explain_left'],
  open_hands: ['open_hands'],
  question: ['question'],
  shrug: ['shrug'],
  point: ['point'],
  deny: ['deny'],
  think: ['think'],
  // Added to the head on top of whatever plays (conversationActors.ts).
  nod: [],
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
  flager: 'flager',
};

/** Slots whose resting loop is seated (`sit_cross`, `sit_desk`). */
export const SEATED_GLB_SLOTS: ReadonlySet<GlbTargetSlot> = new Set<GlbTargetSlot>(['jasnowidz', 'flager']);

/** Characters who loop a clip ease into a gesture (Melcia first has to uncross her arms). */
const GESTURE_FADE_SEC = 0.3;

/** Plays a gesture on an animator; false when the character has no clip for it. */
export function playDialogueGesture(
  animator: CustomGlbAnimator | undefined,
  gesture: DialogueGestureId,
  seated: boolean
): boolean {
  if (!animator?.playOneShot) return false;
  for (const pattern of gestureClipPatterns(gesture, seated)) {
    if (animator.playOneShot(pattern, GESTURE_FADE_SEC)) return true;
  }
  return false;
}
