import * as THREE from 'three';
import {
  cleanCycle,
  cycleMeans,
  pelvisBones,
  reach,
  setElbow,
  setPose,
  type CycleMeans,
  type MocapSource,
  type ModelPose,
} from './mocapCycle';
import type { HumanoidRig } from './proceduralGait';
import { bakeKeyedClip, keyed, type PoseContext } from './prologueChoreography';

/**
 * How Fagatka carries herself through a turn: `turn_l` / `turn_r` stepping round on the spot,
 * `pivot_l` / `pivot_r` for the running about-turn, one foot dug in. The clips do not turn her and
 * are not played by the clock: the animator sets their time from how far the turn has come (0..1),
 * so one clip fits any angle. They hold the hips, trunk and arms; the feet stand in a neutral
 * stance and are stepped round in the world by playerBody.ts, which also lets the head and the
 * shoulders lead.
 *
 * The arms trail behind the turn (left turn: left arm forward, right arm back), lift away from the
 * body with its speed and settle at the end.
 */

export const TURN_CLIPS = { left: 'turn_l', right: 'turn_r' } as const;
export const PIVOT_CLIPS = { left: 'pivot_l', right: 'pivot_r' } as const;

const FPS = 24;

interface TurnShape {
  /** How far the hips sink (leg lengths) by progress. */
  dip: ReadonlyArray<readonly [number, number]>;
  /** Trunk pitch, + forward (degrees). */
  lean: ReadonlyArray<readonly [number, number]>;
  /** Tilt into the turn (degrees). */
  tilt: ReadonlyArray<readonly [number, number]>;
  /** The arms' trailing swing about the shoulders, and their lift from the sides (degrees). */
  trail: ReadonlyArray<readonly [number, number]>;
  lift: ReadonlyArray<readonly [number, number]>;
  /** Elbow opening (degrees). */
  elbow: ReadonlyArray<readonly [number, number]>;
}

const TURN: TurnShape = {
  dip: [[0, 0.004], [0.4, 0.05], [0.75, 0.035], [1, 0.006]],
  lean: [[0, 1], [0.35, 4], [1, 2]],
  tilt: [[0, 0], [0.4, 3], [0.8, 1], [1, 0]],
  trail: [[0, 2], [0.45, 22], [0.85, 4], [1, -3]],
  lift: [[0, 2], [0.45, 10], [1, 3]],
  elbow: [[0, 156], [0.4, 140], [1, 154]],
};

const PIVOT: TurnShape = {
  dip: [[0, 0.1], [0.3, 0.17], [0.7, 0.12], [1, 0.04]],
  lean: [[0, 4], [0.35, 13], [0.75, 14], [1, 9]],
  tilt: [[0, 0], [0.35, 6], [0.75, 4], [1, 0]],
  trail: [[0, 6], [0.4, 34], [0.8, 10], [1, -4]],
  lift: [[0, 16], [0.4, 24], [1, 8]],
  elbow: [[0, 118], [0.4, 108], [1, 96]],
};

const FINGER_CURL = [24, 32, 20];
const THUMB_CURL = [8, 10, 8];

/** Bakes the four turn clips; the standing pose comes from the middle of the mocap walk `walk`. */
export function bakeLivingTurnClips(
  model: THREE.Object3D,
  rig: HumanoidRig,
  walk: THREE.AnimationClip,
  source: MocapSource
): THREE.AnimationClip[] {
  const sides = [rig.left, rig.right] as const;
  const chest = rig.spine[rig.spine.length - 1];
  const pelvis = pelvisBones(rig);
  let cycle: ModelPose[] | null = null;
  let means: CycleMeans | null = null;

  const pose = (ctx: PoseContext, p: number, shape: TurnShape, way: 1 | -1) => {
    if (!cycle || !means) {
      cycle = cleanCycle(model, rig, walk, source, 24, ctx);
      means = cycleMeans(ctx, cycle);
    }
    setPose(ctx, cycle[0]);
    const lean = keyed(p, shape.lean);
    const tilt = ctx.roll(-way * keyed(p, shape.tilt));
    // Hips: over the feet, sinking into the turn; the chest carries most of the lean.
    const hipTurn = tilt.clone().multiply(ctx.pitch(4 + lean * 0.3)).multiply(means.hips);
    const extra = hipTurn.clone().multiply(cycle[0].turns.get(rig.hips)!.clone().invert());
    const hips = ctx.restHips.clone().addScaledVector(ctx.up, -keyed(p, shape.dip) * ctx.L);
    ctx.setHips(hips, hipTurn);
    for (const b of pelvis) ctx.turn(b, extra);
    sides.forEach((s) => {
      reach(ctx, s.thigh, s.calf, s.foot, ctx.rest(s.foot), 0.996);
      ctx.turn(s.foot, ctx.rotation(s.foot).invert());
    });
    const chestWant = tilt.clone().multiply(ctx.pitch(5 + lean)).multiply(means.chest);
    rig.spine.forEach((b, i) => {
      const want = hipTurn.clone().slerp(chestWant, (i + 1) / rig.spine.length);
      ctx.turn(b, want.multiply(ctx.rotation(b).invert()));
    });
    const level = new THREE.Quaternion();
    rig.neck.forEach((b, i) => {
      const want = ctx.rotation(chest).slerp(level, (i + 1) / (rig.neck.length + 1));
      ctx.turn(b, want.multiply(ctx.rotation(b).invert()));
    });
    ctx.turn(rig.head, ctx.rotation(rig.head).invert());

    const trail = keyed(p, shape.trail);
    const lift = keyed(p, shape.lift);
    sides.forEach((s, i) => {
      const side = i === 0 ? 1 : -1;
      // pitch(-x) swings a hanging arm forward: the arm on the inside of the turn goes ahead.
      const swing = ctx.roll(side * lift).multiply(ctx.pitch(-side * way * trail));
      const mean = means!.arms[i];
      ctx.turn(
        s.upperarm,
        swing.multiply(ctx.rotation(chest)).multiply(mean.upper).multiply(ctx.rotation(s.upperarm).invert())
      );
      setElbow(ctx, s, keyed(p, shape.elbow));
      const hand = ctx.rotation(s.forearm).multiply(mean.hand);
      const frame = ctx.setHand(side, hand);
      if (!frame) {
        ctx.turn(s.hand, hand.multiply(ctx.rotation(s.hand).invert()));
        return;
      }
      for (const finger of s.fingers) ctx.curl(finger, FINGER_CURL, frame.curlAxis);
      ctx.curl(s.thumb, THUMB_CURL, frame.thumbAxis);
    });
  };

  const bake = (name: string, shape: TurnShape, way: 1 | -1) => {
    const clip = bakeKeyedClip(model, rig, name, 1, FPS / 2, false, (ctx, t) => pose(ctx, t, shape, way));
    clip.userData = { procedural: true, livingTurn: true };
    return clip;
  };
  return [
    bake(TURN_CLIPS.left, TURN, 1),
    bake(TURN_CLIPS.right, TURN, -1),
    bake(PIVOT_CLIPS.left, PIVOT, 1),
    bake(PIVOT_CLIPS.right, PIVOT, -1),
  ];
}
