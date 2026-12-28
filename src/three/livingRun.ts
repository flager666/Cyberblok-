import * as THREE from 'three';
import type { HumanoidRig } from './proceduralGait';
import { bakeKeyedClip, type PoseContext } from './prologueChoreography';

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

export interface LivingRunSource {
  /** Left+right cycles in the clip. */
  cycles: number;
  /** Model units travelled per cycle. */
  strideLength: number;
}

interface ModelPose {
  /** Model-space rotation of every bone from its rest pose. */
  turns: Map<THREE.Object3D, THREE.Quaternion>;
  hips: THREE.Vector3;
}

/** `L_Hand` <-> `R_Hand`, `LeftArm` <-> `RightArm`; bones on the midline are their own mirror. */
function mirrorName(name: string): string {
  if (/^L_/.test(name)) return name.replace(/^L_/, 'R_');
  if (/^R_/.test(name)) return name.replace(/^R_/, 'L_');
  if (/Left/.test(name)) return name.replace('Left', 'Right');
  if (/Right/.test(name)) return name.replace('Right', 'Left');
  return name;
}

/** Plays `clip` on the rig and returns model-space poses at any time; the rig is left as it was. */
function samplePoses(
  model: THREE.Object3D,
  rig: HumanoidRig,
  clip: THREE.AnimationClip,
  times: readonly number[]
): ModelPose[] {
  model.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const bones: THREE.Object3D[] = [];
  rig.hips.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.push(o);
  });
  const saved: Array<[THREE.Object3D, THREE.Vector3, THREE.Quaternion, THREE.Vector3]> = [];
  model.traverse((o) => saved.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]));
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const rotationOf = (o: THREE.Object3D) => {
    const q = new THREE.Quaternion();
    m.multiplyMatrices(rootInv, o.matrixWorld).decompose(p, q, s);
    return q;
  };
  const restInv = new Map(bones.map((b) => [b, rotationOf(b).invert()] as const));

  const mixer = new THREE.AnimationMixer(model);
  const action = mixer.clipAction(clip);
  action.play();
  try {
    return times.map((t) => {
      action.time = THREE.MathUtils.clamp(t, 0, clip.duration * 0.99999);
      mixer.update(0);
      model.updateMatrixWorld(true);
      const turns = new Map(bones.map((b) => [b, rotationOf(b).multiply(restInv.get(b)!)] as const));
      return { turns, hips: new THREE.Vector3().setFromMatrixPosition(rig.hips.matrixWorld).applyMatrix4(rootInv) };
    });
  } finally {
    action.stop();
    mixer.uncacheRoot(model);
    for (const [o, pos, q, sc] of saved) {
      o.position.copy(pos);
      o.quaternion.copy(q);
      o.scale.copy(sc);
    }
    model.updateMatrixWorld(true);
  }
}

/** Weighted mean of rotations that lie close together. */
function meanRotation(items: ReadonlyArray<{ q: THREE.Quaternion; w: number }>): THREE.Quaternion {
  const out = new THREE.Quaternion(0, 0, 0, 0);
  const ref = items[0].q;
  for (const { q, w } of items) {
    const k = q.dot(ref) < 0 ? -w : w;
    out.set(out.x + q.x * k, out.y + q.y * k, out.z + q.z * k, out.w + q.w * k);
  }
  return out.normalize();
}

/**
 * One left+right cycle out of a mocap run: at every phase, the mean of all the mocap's cycles and
 * of their mirror images half a cycle later. The hips keep their sway, bob and surge; the steady
 * forward travel is taken out. Every sample fades out towards the ends of the clip, so the cycle
 * closes on itself whatever the mocap's first and last frame look like.
 */
function cleanCycle(
  model: THREE.Object3D,
  rig: HumanoidRig,
  clip: THREE.AnimationClip,
  source: LivingRunSource,
  frames: number,
  axes: { left: THREE.Vector3; fwd: THREE.Vector3 }
): ModelPose[] {
  const half = frames / 2;
  const total = frames * source.cycles;
  const poses = samplePoses(
    model,
    rig,
    clip,
    Array.from({ length: total + 1 }, (_, i) => (i / total) * clip.duration)
  );
  const byName = new Map<string, THREE.Object3D>();
  for (const b of poses[0].turns.keys()) byName.set(b.name, b);
  const mirrorOf = (b: THREE.Object3D) => byName.get(mirrorName(b.name)) ?? b;
  // Reflection across the body's midplane.
  const flip = (v: THREE.Vector3) => v.addScaledVector(axes.left, -2 * v.dot(axes.left));
  const flipTurn = (q: THREE.Quaternion) => {
    const v = flip(new THREE.Vector3(q.x, q.y, q.z));
    return new THREE.Quaternion(-v.x, -v.y, -v.z, q.w);
  };
  const restHips = new THREE.Vector3().setFromMatrixPosition(
    new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().copy(model.matrixWorld).invert(), rig.hips.matrixWorld)
  );
  const start = poses[0].hips.dot(axes.fwd);
  // Hips offset from rest, without the travel.
  const offsets = poses.map((p, i) => {
    const travelled = start + (i / frames) * source.strideLength;
    return p.hips.clone().sub(restHips).addScaledVector(axes.fwd, restHips.dot(axes.fwd) - travelled);
  });
  const surge = offsets.reduce((a, o) => a + o.dot(axes.fwd), 0) / offsets.length;
  for (const o of offsets) o.addScaledVector(axes.fwd, -surge);

  const fade = frames * 0.3;
  const weight = (i: number) => {
    const x = THREE.MathUtils.clamp(Math.min(i, total - i) / fade, 0, 1);
    return x * x * (3 - 2 * x);
  };
  const out: ModelPose[] = [];
  for (let k = 0; k < frames; k++) {
    const direct: Array<{ i: number; w: number }> = [];
    const mirrored: Array<{ i: number; w: number }> = [];
    for (let i = k; i <= total; i += frames) direct.push({ i, w: weight(i) });
    for (let i = (k + half) % frames; i <= total; i += frames) mirrored.push({ i, w: weight(i) });
    const turns = new Map<THREE.Object3D, THREE.Quaternion>();
    for (const b of poses[0].turns.keys()) {
      const twin = mirrorOf(b);
      const items = direct.map(({ i, w }) => ({ q: poses[i].turns.get(b)!, w }));
      for (const { i, w } of mirrored) items.push({ q: flipTurn(poses[i].turns.get(twin)!), w });
      items.sort((x, y) => y.w - x.w);
      turns.set(b, meanRotation(items));
    }
    const hips = new THREE.Vector3();
    let sum = 0;
    for (const { i, w } of direct) {
      hips.addScaledVector(offsets[i], w);
      sum += w;
    }
    for (const { i, w } of mirrored) {
      hips.addScaledVector(flip(offsets[i].clone()), w);
      sum += w;
    }
    out.push({ turns, hips: hips.divideScalar(sum).add(restHips) });
  }
  return out;
}

/**
 * Bends the middle joint and swings the limb so its end reaches `target`, keeping the plane the
 * limb already bends in (an IK solve from scratch would twist it away from the mocap).
 */
function reach(
  ctx: PoseContext,
  upper: THREE.Object3D,
  lower: THREE.Object3D,
  end: THREE.Object3D,
  target: THREE.Vector3
): void {
  const root = ctx.pos(upper);
  const mid = ctx.pos(lower);
  const u = root.clone().sub(mid);
  const w = ctx.pos(end).sub(mid);
  const a = u.length();
  const b = w.length();
  const d = THREE.MathUtils.clamp(target.distanceTo(root), Math.abs(a - b) + 1e-5, (a + b) * 0.995);
  const want = Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  const hinge = new THREE.Vector3().crossVectors(u, w);
  if (hinge.lengthSq() > 1e-12) {
    ctx.turn(lower, new THREE.Quaternion().setFromAxisAngle(hinge.normalize(), want - u.angleTo(w)));
  }
  const now = ctx.pos(end).sub(root).normalize();
  const to = target.clone().sub(root).normalize();
  ctx.turn(upper, new THREE.Quaternion().setFromUnitVectors(now, to));
}

/**
 * Bakes the run over the mocap `base` (which may travel; `source` says how far per cycle). With
 * `step` < 1 the feet cover that share of the ground and lift less, and the arms swing less.
 */
export function bakeLivingRunClip(
  model: THREE.Object3D,
  rig: HumanoidRig,
  base: THREE.AnimationClip,
  source: LivingRunSource,
  { name = LIVING_RUN_CLIP, step = 1 }: { name?: string; step?: number } = {}
): THREE.AnimationClip {
  // Lift, foot roll and arms shrink less than the step does.
  const ease = (1 + step) / 2;
  const duration = base.duration / source.cycles;
  const frames = 2 * Math.max(8, Math.round((duration * FPS) / 2));
  const sides = [rig.left, rig.right] as const;
  let cycle: ModelPose[] | null = null;
  let floor = Infinity;
  let armMean: Array<{ upper: THREE.Quaternion; hand: THREE.Quaternion; elbow: number }> = [];
  const chest = rig.spine[rig.spine.length - 1];
  // Between the hips and the legs (Tripo's `Pelvis`): turns with the hips.
  const pelvisBones = rig.hips.children.filter(
    (o) => (o as THREE.Bone).isBone && o !== rig.spine[0] && o !== rig.left.thigh && o !== rig.right.thigh
  );

  const elbowAngle = (ctx: PoseContext, s: (typeof sides)[number]) => {
    const e = ctx.pos(s.forearm);
    return ctx.pos(s.upperarm).sub(e).angleTo(ctx.pos(s.hand).sub(e)) * THREE.MathUtils.RAD2DEG;
  };
  const setPose = (ctx: PoseContext, pose: ModelPose) => {
    ctx.setHips(pose.hips, pose.turns.get(rig.hips)!);
    // Parents come first, so each bone is turned from what its parent already gave it.
    for (const [bone, turn] of pose.turns) {
      if (bone !== rig.hips) ctx.turn(bone, turn.clone().multiply(ctx.rotation(bone).invert()));
    }
  };

  const clip = bakeKeyedClip(model, rig, name, duration, frames / duration, true, (ctx, t) => {
    if (!cycle) {
      cycle = cleanCycle(model, rig, base, source, frames, ctx);
      const sum = sides.map(() => ({ upper: [] as THREE.Quaternion[], hand: [] as THREE.Quaternion[], elbow: 0 }));
      for (const pose of cycle) {
        setPose(ctx, pose);
        const chestInv = pose.turns.get(chest)!.clone().invert();
        sides.forEach((s, i) => {
          sum[i].upper.push(chestInv.clone().multiply(pose.turns.get(s.upperarm)!));
          sum[i].hand.push(pose.turns.get(s.forearm)!.clone().invert().multiply(pose.turns.get(s.hand)!));
          sum[i].elbow += elbowAngle(ctx, s) / frames;
          floor = Math.min(floor, ctx.pos(s.foot).dot(ctx.up));
        });
      }
      armMean = sum.map((x) => ({
        upper: meanRotation(x.upper.map((q) => ({ q, w: 1 }))),
        hand: meanRotation(x.hand.map((q) => ({ q, w: 1 }))),
        elbow: x.elbow,
      }));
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
    for (const b of pelvisBones) ctx.turn(b, ctx.pitch(-PELVIS_UP));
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
      const e = ctx.pos(s.forearm);
      const hinge = new THREE.Vector3().crossVectors(ctx.pos(s.upperarm).sub(e), ctx.pos(s.hand).sub(e));
      if (hinge.lengthSq() > 1e-12) {
        ctx.turn(s.forearm, new THREE.Quaternion().setFromAxisAngle(hinge.normalize(), (want - bend) * THREE.MathUtils.DEG2RAD));
      }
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
