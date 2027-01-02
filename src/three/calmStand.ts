import * as THREE from 'three';
import type { HumanoidRig } from './proceduralGait';
import { bakeKeyedClip, keyed, type PoseContext } from './prologueChoreography';

/**
 * How Fagatka stands when nothing is going on. The mocap `wait` is a pose for a picture: the hip
 * thrust out by 12 cm, the pelvis 14° askew, the elbows behind the back. Here the trunk is upright,
 * the weight a little over the right leg and the other knee loose, and the arms hang free of the
 * body; only the hands are as she holds them in her own `look_around`. She sways a little.
 */
export const CALM_STAND_CLIP = 'stand_calm';
/** Her `look_around` with the arms hanging like that: in the mocap her hand goes through the hip at the end. */
export const CALM_LOOK_CLIP = 'look_calm';

const SECONDS = 6;
const FPS = 15;
/** Her hands hang at ease here in `look_around` (seconds). */
const HANDS_AT = 9.8;

/** Lengths are shares of her leg (78 cm), angles degrees. */
const STANCE = {
  /** Ankles to the side of the middle, the resting foot ahead of the other one, toes outwards. */
  ankle: 0.1,
  ahead: 0.035,
  toesOut: 9,
  /** The hips are this far over to the right leg and ahead of the ankles, and that leg is this straight. */
  over: 0.059,
  front: 0.035,
  straight: 0.995,
};
/** From the hips to the head: turned to her left, bowed, leant to her right. The shoulders even out the hips. */
const TRUNK = { hips: [3, 1, -2.7], spine: [[2, 1, -1.5], [1, 1.5, 0], [-1, 2, 1.2]], neck: [0, 6, 0.8], head: [1, 3, -0.8] } as const;
/** Which way the upper arm and the forearm hang: outwards, ahead. Never quite the same on both sides. */
const ARMS = {
  left: { upper: [17, -4], fore: [13, 20] },
  right: { upper: [18, -2], fore: [14, 23] },
} as const;

export function bakeCalmStandClip(model: THREE.Object3D, rig: HumanoidRig, lookAround: THREE.AnimationClip): THREE.AnimationClip {
  const clip = bakeKeyedClip(
    model,
    rig,
    CALM_STAND_CLIP,
    SECONDS,
    FPS,
    true,
    (ctx, t) => {
      const wave = (times: number, from: number) => Math.sin(2 * Math.PI * ((times * t) / SECONDS + from));
      const sway = 0.5 * wave(1, 0);
      const bow = 0.35 * wave(1, 0.3) + 0.15 * wave(2, 0.1);
      const point = (bone: THREE.Object3D, [yaw, pitch, roll]: readonly number[], share: number) => {
        const way = ctx.yaw(yaw).multiply(ctx.pitch(pitch + share * bow)).multiply(ctx.roll(roll + share * sway));
        ctx.turn(bone, way.multiply(ctx.rotation(bone).invert()));
      };
      point(rig.hips, TRUNK.hips, 0);
      rig.spine.forEach((bone, i) => point(bone, TRUNK.spine[Math.min(i, 2)], (i + 1) / rig.spine.length));
      for (const bone of rig.neck) point(bone, TRUNK.neck, 1);
      point(rig.head, TRUNK.head, 0.4);

      const from = (a: THREE.Object3D, b: THREE.Object3D) => ctx.pos(b).sub(ctx.pos(a));
      const middle = ctx.restHips.clone().setY(0);
      const [left, right] = ([1, -1] as const).map((side) =>
        middle.clone().add(ctx.v(0, side === 1 ? STANCE.ahead : 0, side * STANCE.ankle)).setY(ctx.rest(side === 1 ? rig.left.foot : rig.right.foot).y)
      );
      // As high as the straight leg holds them.
      const hip = from(rig.hips, rig.right.thigh);
      const hips = middle.add(ctx.v(0, STANCE.front + 0.002 * bow, -STANCE.over - 0.004 * sway));
      const aside = hips.clone().add(hip).sub(right).setY(0).lengthSq();
      hips.y = right.y + Math.sqrt((STANCE.straight * ctx.L) ** 2 - aside) - hip.y;
      ctx.setHips(hips, ctx.rotation(rig.hips));

      for (const side of [1, -1] as const) {
        const leg = side === 1 ? rig.left : rig.right;
        const foot = ctx.yaw(side * STANCE.toesOut);
        ctx.leg(side, side === 1 ? left : right, ctx.fwd.clone().applyQuaternion(foot), foot);

      }
      hangArms(ctx);
    },
    { base: stillOf(lookAround, HANDS_AT) }
  );
  clip.userData = { procedural: true };
  return clip;
}

/** Turning to her right (about second 2.5 and again at 6.5) she pushes the hem of the jacket into that arm: then it hangs so many degrees wider. */
const LOOK_WIDER = 6.5;
const LOOK_TURNS = [[1, 0], [2.2, 0.35], [4.8, 0.35], [6, 1], [7.2, 1], [8.4, 0]] as const;

/** Bakes her looking around with her arms at ease. */
export function bakeCalmLookClip(model: THREE.Object3D, rig: HumanoidRig, lookAround: THREE.AnimationClip): THREE.AnimationClip {
  const clip = bakeKeyedClip(model, rig, CALM_LOOK_CLIP, lookAround.duration, 20, false, (ctx, t) => hangArms(ctx, LOOK_WIDER * keyed(t, LOOK_TURNS)), { base: lookAround });
  clip.userData = { procedural: true };
  return clip;
}

/** Lets both arms hang by her sides, whichever way her shoulders are turned, the right one `wider` by so many degrees. */
function hangArms(ctx: PoseContext, wider = 0): void {
  const { left, right } = ctx.rig;
  const line = ctx.pos(left.upperarm).sub(ctx.pos(right.upperarm));
  const turned = ctx.yaw(Math.atan2(-line.dot(ctx.fwd), line.dot(ctx.left)) * THREE.MathUtils.RAD2DEG);
  for (const side of [1, -1] as const) {
    const arm = side === 1 ? left : right;
    const hang = side === 1 ? ARMS.left : ARMS.right;
    const swing = (bone: THREE.Object3D, end: THREE.Object3D, [out, ahead]: readonly [number, number]) => {
      const slope = (deg: number) => Math.tan(deg * THREE.MathUtils.DEG2RAD);
      const way = ctx.v(-1, slope(ahead), side * slope(side === 1 ? out : out + wider)).normalize().applyQuaternion(turned);
      const now = ctx.pos(end).sub(ctx.pos(bone)).normalize();
      ctx.turn(bone, new THREE.Quaternion().setFromUnitVectors(now, way));
    };
    swing(arm.upperarm, arm.forearm, hang.upper);
    swing(arm.forearm, arm.hand, hang.fore);
  }
}

/** One moment of a clip, held. */
function stillOf(clip: THREE.AnimationClip, at: number): THREE.AnimationClip {
  const tracks = clip.tracks.map((track) => {
    const size = track.getValueSize();
    const key = Math.max(0, track.times.findIndex((time) => time >= at));
    const values = Array.from(track.values.slice(key * size, (key + 1) * size));
    return new (track.constructor as new (name: string, times: number[], values: number[]) => THREE.KeyframeTrack)(track.name, [0, SECONDS], [...values, ...values]);
  });
  return new THREE.AnimationClip(`${clip.name}_still`, SECONDS, tracks);
}
