import * as THREE from 'three';
import type { HumanoidRig } from './proceduralGait';
import type { PoseContext } from './prologueChoreography';

/** Tools shared by the clips baked over a mocap walk or run (livingRun.ts, livingWalk.ts). */

/** A mocap locomotion clip, measured. */
export interface MocapSource {
  /** Left+right cycles in the clip. */
  cycles: number;
  /** Model units travelled per cycle. */
  strideLength: number;
}

/** The whole body in model space at one moment. */
export interface ModelPose {
  /** Model-space rotation of every bone from its rest pose. */
  turns: Map<THREE.Object3D, THREE.Quaternion>;
  hips: THREE.Vector3;
}

/** `L_Hand` <-> `R_Hand`, `LeftArm` <-> `RightArm`; bones on the midline are their own mirror. */
export function mirrorName(name: string): string {
  if (/^L_/.test(name)) return name.replace(/^L_/, 'R_');
  if (/^R_/.test(name)) return name.replace(/^R_/, 'L_');
  if (/Left/.test(name)) return name.replace('Left', 'Right');
  if (/Right/.test(name)) return name.replace('Right', 'Left');
  return name;
}

/** Plays `clip` on the rig and returns model-space poses at any time; the rig is left as it was. */
export function samplePoses(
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
export function meanRotation(items: ReadonlyArray<{ q: THREE.Quaternion; w: number }>): THREE.Quaternion {
  const out = new THREE.Quaternion(0, 0, 0, 0);
  const ref = items[0].q;
  for (const { q, w } of items) {
    const k = q.dot(ref) < 0 ? -w : w;
    out.set(out.x + q.x * k, out.y + q.y * k, out.z + q.z * k, out.w + q.w * k);
  }
  return out.normalize();
}

/**
 * One left+right cycle out of a mocap walk or run: at every phase, the mean of all the mocap's cycles and
 * of their mirror images half a cycle later. The hips keep their sway, bob and surge; the steady
 * forward travel is taken out. Every sample fades out towards the ends of the clip, so the cycle
 * closes on itself whatever the mocap's first and last frame look like.
 */
export function cleanCycle(
  model: THREE.Object3D,
  rig: HumanoidRig,
  clip: THREE.AnimationClip,
  source: MocapSource,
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
 * limb already bends in (an IK solve from scratch would twist it away from the mocap). `stretch`: the
 * longest the limb may get, as a share of its length.
 */
export function reach(
  ctx: PoseContext,
  upper: THREE.Object3D,
  lower: THREE.Object3D,
  end: THREE.Object3D,
  target: THREE.Vector3,
  stretch = 0.995
): void {
  const root = ctx.pos(upper);
  const mid = ctx.pos(lower);
  const u = root.clone().sub(mid);
  const w = ctx.pos(end).sub(mid);
  const a = u.length();
  const b = w.length();
  const d = THREE.MathUtils.clamp(target.distanceTo(root), Math.abs(a - b) + 1e-5, (a + b) * stretch);
  const want = Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  const hinge = new THREE.Vector3().crossVectors(u, w);
  if (hinge.lengthSq() > 1e-12) {
    ctx.turn(lower, new THREE.Quaternion().setFromAxisAngle(hinge.normalize(), want - u.angleTo(w)));
  }
  const now = ctx.pos(end).sub(root).normalize();
  const to = target.clone().sub(root).normalize();
  ctx.turn(upper, new THREE.Quaternion().setFromUnitVectors(now, to));
}

/** Puts the rig into a sampled pose. */
export function setPose(ctx: PoseContext, pose: ModelPose): void {
  ctx.setHips(pose.hips, pose.turns.get(ctx.rig.hips)!);
  // Parents come first, so each bone is turned from what its parent already gave it.
  for (const [bone, turn] of pose.turns) {
    if (bone !== ctx.rig.hips) ctx.turn(bone, turn.clone().multiply(ctx.rotation(bone).invert()));
  }
}

/** Opening angle of an arm's elbow, in degrees (180 straight). */
export function elbowAngle(ctx: PoseContext, s: HumanoidRig['left']): number {
  const e = ctx.pos(s.forearm);
  return ctx.pos(s.upperarm).sub(e).angleTo(ctx.pos(s.hand).sub(e)) * THREE.MathUtils.RAD2DEG;
}

/** Bends or opens the elbow to `want` degrees in the plane it already bends in. */
export function setElbow(ctx: PoseContext, s: HumanoidRig['left'], want: number): void {
  const e = ctx.pos(s.forearm);
  const hinge = new THREE.Vector3().crossVectors(ctx.pos(s.upperarm).sub(e), ctx.pos(s.hand).sub(e));
  if (hinge.lengthSq() < 1e-12) return;
  const by = (want - elbowAngle(ctx, s)) * THREE.MathUtils.DEG2RAD;
  ctx.turn(s.forearm, new THREE.Quaternion().setFromAxisAngle(hinge.normalize(), by));
}

/** The bones between the hips and the legs (Tripo's `Pelvis`), which turn with the hips. */
export function pelvisBones(rig: HumanoidRig): THREE.Object3D[] {
  return rig.hips.children.filter(
    (o) => (o as THREE.Bone).isBone && o !== rig.spine[0] && o !== rig.left.thigh && o !== rig.right.thigh
  );
}

/** The middle of an arm's swing over a cycle. */
export interface ArmMean {
  /** Upper arm, relative to the chest. */
  upper: THREE.Quaternion;
  /** Hand, relative to the forearm. */
  hand: THREE.Quaternion;
  /** Elbow opening, degrees. */
  elbow: number;
}

export interface CycleMeans {
  arms: ArmMean[];
  /** Middle turns of the hips and the chest. */
  hips: THREE.Quaternion;
  chest: THREE.Quaternion;
  /** Lowest ankle height. */
  floor: number;
}

/** Around what a cycle moves; poses the rig through it. */
export function cycleMeans(ctx: PoseContext, cycle: readonly ModelPose[]): CycleMeans {
  const { rig } = ctx;
  const sides = [rig.left, rig.right] as const;
  const chest = rig.spine[rig.spine.length - 1];
  const sum = sides.map(() => ({ upper: [] as THREE.Quaternion[], hand: [] as THREE.Quaternion[], elbow: 0 }));
  let floor = Infinity;
  for (const pose of cycle) {
    setPose(ctx, pose);
    const chestInv = pose.turns.get(chest)!.clone().invert();
    sides.forEach((s, i) => {
      sum[i].upper.push(chestInv.clone().multiply(pose.turns.get(s.upperarm)!));
      sum[i].hand.push(pose.turns.get(s.forearm)!.clone().invert().multiply(pose.turns.get(s.hand)!));
      sum[i].elbow += elbowAngle(ctx, s) / cycle.length;
      floor = Math.min(floor, ctx.pos(s.foot).dot(ctx.up));
    });
  }
  const mean = (qs: THREE.Quaternion[]) => meanRotation(qs.map((q) => ({ q, w: 1 })));
  return {
    arms: sum.map((x) => ({ upper: mean(x.upper), hand: mean(x.hand), elbow: x.elbow })),
    hips: mean(cycle.map((p) => p.turns.get(rig.hips)!)),
    chest: mean(cycle.map((p) => p.turns.get(chest)!)),
    floor,
  };
}

/** `turn` with its distance from `mean` scaled by `k` (above 1 the motion grows). */
export function amplify(mean: THREE.Quaternion, turn: THREE.Quaternion, k: number): THREE.Quaternion {
  const swing = mean.clone().invert().multiply(turn);
  if (swing.w < 0) swing.set(-swing.x, -swing.y, -swing.z, -swing.w);
  const half = Math.acos(Math.min(1, swing.w));
  const sin = Math.sin(half);
  if (sin < 1e-6) return turn.clone();
  const axis = new THREE.Vector3(swing.x, swing.y, swing.z).divideScalar(sin);
  return mean.clone().multiply(new THREE.Quaternion().setFromAxisAngle(axis, 2 * half * k));
}
