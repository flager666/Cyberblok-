import * as THREE from 'three';
import type { HumanoidRig } from './proceduralGait';
import {
  cleanCycle,
  cycleMeans,
  elbowAngle,
  pelvisBones,
  reach,
  setElbow,
  setPose,
  type ArmMean,
  type MocapSource,
  type ModelPose,
} from './mocapCycle';
import { bakeKeyedClip } from './prologueChoreography';

/**
 * Fagatka's run, baked once from a mocap sprint (`run`, shipped with kondzio.glb and retargeted
 * onto her rig). The mocap has what the IK jog never had (hips that load and push off, a working
 * chest, soft knees), but raw it reads as a panicked dash: trunk 30° forward, eyes on the ground,
 * arms flung out and back, and a loop that jumps. Kept and changed here:
 * - one clean cycle: both cycles of the mocap and their mirror images are averaged, faded out
 *   towards the ends of the clip, so the loop has no seam and left matches right;
 * - the legs keep the mocap's knees and feet; the steps move forward under the straighter body;
 * - the trunk comes up to an easy lean, the head is level and looks ahead;
 * - the arms swing less, elbows stay bent and close to the body.
 * `run_easy` is the same run with short, low steps, for when she is too worn out to run properly:
 * slowing the full run down to that speed would play it in slow motion.
 */

export const LIVING_RUN_CLIP = 'run_live';
export const EASY_RUN_CLIP = 'run_easy';
/** Step length of `run_easy`, as a share of the full run's. */
export const EASY_RUN_STEP = 0.62;

const FPS = 48;
/** Degrees taken out of the mocap's forward lean: at the pelvis, and shared over the spine. */
const PELVIS_UP = 9;
const SPINE_UP = 14;
/** The mocap sprints crouched; an easy run is taller. In leg lengths. */
const HIPS_UP = 0.066;
/** How far the feet move forward under the body, in leg lengths. */
const STEP_FORWARD = 0.12;
/** Share of the mocap's arm swing, relative to the chest, that is kept. */
const ARM_SWING = 0.62;
/** Upper arms turned back from the mocap's middle, so the hands work beside the ribs (degrees). */
const ARMS_BACK = 10;
/** Elbow: opening angle at the middle of the swing, and the share of its bending that is kept. */
const ELBOW_MID = 88;
const ELBOW_SWING = 0.4;

const FINGER_CURL = [34, 46, 30];
const THUMB_CURL = [14, 18, 14];

/**
 * Bakes the run over the mocap `base` (which may travel; `source` says how far per cycle). With
 * `step` < 1 the feet cover that share of the ground and lift less, and the arms swing less.
 */
export function bakeLivingRunClip(
  model: THREE.Object3D,
  rig: HumanoidRig,
  base: THREE.AnimationClip,
  source: MocapSource,
  { name = LIVING_RUN_CLIP, step = 1 }: { name?: string; step?: number } = {}
): THREE.AnimationClip {
  // Lift, foot roll and arms shrink less than the step does.
  const ease = (1 + step) / 2;
  const duration = base.duration / source.cycles;
  const frames = 2 * Math.max(8, Math.round((duration * FPS) / 2));
  const sides = [rig.left, rig.right] as const;
  let cycle: ModelPose[] | null = null;
  let floor = Infinity;
  let armMean: ArmMean[] = [];
  const chest = rig.spine[rig.spine.length - 1];
  const pelvis = pelvisBones(rig);

  const clip = bakeKeyedClip(model, rig, name, duration, frames / duration, true, (ctx, t) => {
    if (!cycle) {
      cycle = cleanCycle(model, rig, base, source, frames, ctx);
      ({ arms: armMean, floor } = cycleMeans(ctx, cycle));
    }
    const pose = cycle[Math.round((t / duration) * frames) % frames];
    setPose(ctx, pose);

    // Pelvis taller and less tipped; the feet keep the mocap's steps, further forward under a body
    // that no longer falls onto them.
    const feet = sides.map((s) => {
      const ankle = ctx.pos(s.foot).addScaledVector(ctx.fwd, STEP_FORWARD * ctx.L);
      const ahead = ankle.dot(ctx.fwd) - ctx.restHips.dot(ctx.fwd);
      ankle.addScaledVector(ctx.fwd, ahead * (step - 1));
      ankle.addScaledVector(ctx.up, (ankle.dot(ctx.up) - floor) * (ease - 1));
      return { ankle, turn: new THREE.Quaternion().slerp(ctx.rotation(s.foot), ease) };
    });
    ctx.setHips(
      pose.hips.clone().addScaledVector(ctx.up, HIPS_UP * ctx.L),
      ctx.pitch(-PELVIS_UP).multiply(pose.turns.get(rig.hips)!)
    );
    for (const b of pelvis) ctx.turn(b, ctx.pitch(-PELVIS_UP));
    sides.forEach((s, i) => {
      reach(ctx, s.thigh, s.calf, s.foot, feet[i].ankle);
      ctx.turn(s.foot, feet[i].turn.multiply(ctx.rotation(s.foot).invert()));
    });

    // Trunk up to an easy lean, a share per spine bone (the pelvis carried it part of the way).
    ctx.turn(rig.spine[0], ctx.pitch(-PELVIS_UP));
    const lift = ctx.pitch(-SPINE_UP / rig.spine.length);
    for (const b of rig.spine) ctx.turn(b, lift);

    // Head level, eyes ahead, following only a little of the chest.
    const look = new THREE.Quaternion().slerp(ctx.rotation(chest), 0.18).premultiply(ctx.pitch(2));
    rig.neck.forEach((b, i) => {
      const want = ctx.rotation(chest).slerp(look, (i + 1) / (rig.neck.length + 1));
      ctx.turn(b, want.multiply(ctx.rotation(b).invert()));
    });
    ctx.turn(rig.head, look.clone().multiply(ctx.rotation(rig.head).invert()));

    // Arms: a smaller swing about the mocap's own middle, elbows bent.
    sides.forEach((s, i) => {
      const mean = armMean[i];
      const chestTurn = ctx.rotation(chest);
      const rel = pose.turns.get(chest)!.clone().invert().multiply(pose.turns.get(s.upperarm)!);
      const upper = ctx.pitch(ARMS_BACK).multiply(chestTurn).multiply(mean.upper.clone().slerp(rel, ARM_SWING * ease));
      const bend = elbowAngle(ctx, s);
      ctx.turn(s.upperarm, upper.multiply(ctx.rotation(s.upperarm).invert()));
      const want = ELBOW_MID + (bend - mean.elbow) * ELBOW_SWING;
      setElbow(ctx, s, want);
      const hand = ctx.rotation(s.forearm).multiply(mean.hand);
      const frame = ctx.setHand(i === 0 ? 1 : -1, hand);
      if (!frame) {
        ctx.turn(s.hand, hand.multiply(ctx.rotation(s.hand).invert()));
        return;
      }
      // Loose fists.
      for (const finger of s.fingers) ctx.curl(finger, FINGER_CURL, frame.curlAxis);
      ctx.curl(s.thumb, THUMB_CURL, frame.thumbAxis);
    });
  });
  clip.userData = { procedural: true, livingRun: true };
  return clip;
}
