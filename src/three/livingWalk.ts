import * as THREE from 'three';
import {
  amplify,
  cleanCycle,
  cycleMeans,
  elbowAngle,
  pelvisBones,
  reach,
  setElbow,
  setPose,
  type CycleMeans,
  type MocapSource,
  type ModelPose,
} from './mocapCycle';
import type { HumanoidRig } from './proceduralGait';
import { bakeKeyedClip } from './prologueChoreography';

/**
 * Fagatka's walk, baked once from her mocap `walk`. The mocap leans back by 3-6°, barely moves the
 * arms and takes steps so short that at the game's walking pace it plays a third too fast. Kept:
 * the legs' timing, the weight going from foot to foot. Changed:
 * - one clean cycle, left matching right (see `cleanCycle`);
 * - longer steps, so the same speed takes fewer of them; the hips dip where the legs are widest;
 * - the trunk over the hips with a hint of forward lean, the head level;
 * - pelvis and chest turn against each other, the arms swing loosely from the shoulders.
 * `walk_easy` is the same walk with short steps, for a lightly tilted stick.
 */

export const LIVING_WALK_CLIP = 'walk_live';
export const EASY_WALK_CLIP = 'walk_easy';
/** Step length against the mocap's. */
export const LIVING_WALK_STEP = 1.16;
export const EASY_WALK_STEP = 0.72;

const FPS = 30;
/** Degrees of forward lean added to the mocap: at the pelvis, and shared over the spine. */
const PELVIS_LEAN = 2.5;
const SPINE_LEAN = 4;
/** Pelvis turn and tilt, and chest counter-turn, against the mocap's own. */
const PELVIS_WORK = 1.4;
const CHEST_WORK = 1.4;
/** Arm swing relative to the chest, against the mocap's own. */
const ARM_SWING = 1.45;
/** Upper arms turned forward again, against the chest's added lean, and a little out (degrees). */
const ARMS_FORWARD = 3;
const ARMS_OUT = 2;
/** Elbow at the middle of the swing (degrees, 180 straight), and its give against the mocap's. */
const ELBOW_MID = 159;
const ELBOW_SWING = 1.25;
/** Hands hang loosely curled. */
const FINGER_CURL = [20, 28, 18];
const THUMB_CURL = [8, 10, 8];
/** The longest a leg may stretch, as a share of its length. */
const LEG_REACH = 0.998;

/** Bakes the walk over the mocap `base`. `step` is the step length against the mocap's. */
export function bakeLivingWalkClip(
  model: THREE.Object3D,
  rig: HumanoidRig,
  base: THREE.AnimationClip,
  source: MocapSource,
  { name = LIVING_WALK_CLIP, step = LIVING_WALK_STEP }: { name?: string; step?: number } = {}
): THREE.AnimationClip {
  // Everything but the step itself changes less than the step does.
  const ease = Math.min(1, (1 + step / LIVING_WALK_STEP) / 2);
  const duration = base.duration / source.cycles;
  const frames = 2 * Math.max(8, Math.round((duration * FPS) / 2));
  const sides = [rig.left, rig.right] as const;
  const chest = rig.spine[rig.spine.length - 1];
  const pelvis = pelvisBones(rig);
  let cycle: ModelPose[] | null = null;
  let means: CycleMeans | null = null;

  const clip = bakeKeyedClip(model, rig, name, duration, frames / duration, true, (ctx, t) => {
    if (!cycle || !means) {
      cycle = cleanCycle(model, rig, base, source, frames, ctx);
      means = cycleMeans(ctx, cycle);
    }
    const pose = cycle[Math.round((t / duration) * frames) % frames];
    const { arms, floor } = means;
    setPose(ctx, pose);

    const feet = sides.map((s) => {
      const ankle = ctx.pos(s.foot).clone();
      const ahead = ankle.dot(ctx.fwd) - ctx.restHips.dot(ctx.fwd);
      ankle.addScaledVector(ctx.fwd, ahead * (step - 1));
      ankle.addScaledVector(ctx.up, (ankle.dot(ctx.up) - floor) * (ease - 1));
      return { ankle, turn: new THREE.Quaternion().slerp(ctx.rotation(s.foot), ease) };
    });

    // Pelvis: more of its own turn and tilt, tipped forward out of the backward lean.
    const hipTurn = pose.turns.get(rig.hips)!;
    const work = amplify(means.hips, hipTurn, PELVIS_WORK * ease);
    const turned = ctx.pitch(PELVIS_LEAN).multiply(work);
    const extra = turned.clone().multiply(hipTurn.clone().invert());
    ctx.setHips(pose.hips, turned);
    for (const b of pelvis) ctx.turn(b, extra);
    // Down until both legs reach their feet.
    let drop = 0;
    sides.forEach((s, i) => {
      const hip = ctx.pos(s.thigh);
      const flat = feet[i].ankle.clone().sub(hip);
      const rise = -flat.dot(ctx.up);
      flat.addScaledVector(ctx.up, rise);
      const most = Math.sqrt(Math.max(0, (LEG_REACH * ctx.L) ** 2 - flat.lengthSq()));
      drop = Math.max(drop, rise - most);
    });
    ctx.setHips(pose.hips.clone().addScaledVector(ctx.up, -drop), turned);
    sides.forEach((s, i) => {
      reach(ctx, s.thigh, s.calf, s.foot, feet[i].ankle, LEG_REACH);
      ctx.turn(s.foot, feet[i].turn.multiply(ctx.rotation(s.foot).invert()));
    });

    // Trunk: over the hips, the chest working against the pelvis.
    const chestTurn = pose.turns.get(chest)!;
    const chestWant = ctx.pitch(PELVIS_LEAN + SPINE_LEAN).multiply(amplify(means.chest, chestTurn, CHEST_WORK * ease));
    rig.spine.forEach((b, i) => {
      const want = turned.clone().slerp(chestWant, (i + 1) / rig.spine.length);
      ctx.turn(b, want.multiply(ctx.rotation(b).invert()));
    });

    // Head level, following only a little of the chest.
    const look = new THREE.Quaternion().slerp(ctx.rotation(chest), 0.15);
    rig.neck.forEach((b, i) => {
      const want = ctx.rotation(chest).slerp(look, (i + 1) / (rig.neck.length + 1));
      ctx.turn(b, want.multiply(ctx.rotation(b).invert()));
    });
    ctx.turn(rig.head, look.clone().multiply(ctx.rotation(rig.head).invert()));

    sides.forEach((s, i) => {
      const mean = arms[i];
      const rel = chestTurn.clone().invert().multiply(pose.turns.get(s.upperarm)!);
      const swung = amplify(mean.upper, rel, ARM_SWING * ease);
      const bend = elbowAngle(ctx, s);
      ctx.turn(s.upperarm, ctx.pitch(-ARMS_FORWARD).multiply(ctx.roll(i === 0 ? ARMS_OUT : -ARMS_OUT)).multiply(ctx.rotation(chest)).multiply(swung).multiply(ctx.rotation(s.upperarm).invert()));
      setElbow(ctx, s, ELBOW_MID + (bend - mean.elbow) * ELBOW_SWING * ease);
      const hand = ctx.rotation(s.forearm).multiply(mean.hand);
      const frame = ctx.setHand(i === 0 ? 1 : -1, hand);
      if (!frame) {
        ctx.turn(s.hand, hand.multiply(ctx.rotation(s.hand).invert()));
        return;
      }
      for (const finger of s.fingers) ctx.curl(finger, FINGER_CURL, frame.curlAxis);
      ctx.curl(s.thumb, THUMB_CURL, frame.thumbAxis);
    });
  });
  clip.userData = { procedural: true, livingWalk: true };
  return clip;
}
