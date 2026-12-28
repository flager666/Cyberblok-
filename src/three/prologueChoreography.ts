import * as THREE from 'three';
import type { HumanoidRig } from './proceduralGait';

/**
 * Hand-keyed cutscene animation for Fagatka in the prologue, baked for her Tripo rig:
 * - `prolog_sen`: asleep on her back on the lower bunk, face turned to the room, one forearm over
 *   her forehead, a hand on her belly, the wall-side knee drawn up; slow breathing (loop);
 * - `prolog_zryw`: the implant flash hits: a spasm (head thrown back, arms jerk), then she curls up
 *   onto one elbow with a hand pressed to her temple, panting (one-shot, holds the last pose);
 * - `prolog_wstawanie`: sitting on the bunk edge clutching her eye, she pushes off the mattress,
 *   stands up, sways, lowers the hand and shakes her head, ending in a relaxed stand that blends
 *   into the mocap `wait` idle (one-shot).
 *
 * Poses are set as model-space rotations per bone (same convention as `bakePoseClip` in
 * proceduralGait.ts: frame axes from the rest pose, two-bone IK for arms and legs) and converted
 * to local quaternion tracks. `ClipSequencer` then plays clips by absolute cutscene time, so any
 * second of the prologue can be shown exactly (and seeking in DEV works).
 */

const DEG = Math.PI / 180;
const IDENTITY = new THREE.Quaternion();

export type PrologueClipName = 'prolog_sen' | 'prolog_zryw' | 'prolog_wstawanie';

function smooth01(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

/** Smooth interpolation through sorted [time, value] keys (eases in and out of every key). */
export function keyed(t: number, keys: ReadonlyArray<readonly [number, number]>): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    const [t0, v0] = keys[i - 1];
    if (t <= t1) return v0 + (v1 - v0) * smooth01((t - t0) / Math.max(1e-6, t1 - t0));
  }
  return keys[keys.length - 1][1];
}

/** 0 outside [a, b], 1 inside, with soft edges of `edge` seconds. */
function windowed(t: number, a: number, b: number, edge = 0.15): number {
  return smooth01((t - a) / edge) * (1 - smooth01((t - (b - edge)) / edge));
}

interface RestInfo {
  pos: THREE.Vector3;
  /** Rest (bind pose) model-space rotation. */
  quat: THREE.Quaternion;
  parentQuat: THREE.Quaternion;
  localQuat: THREE.Quaternion;
}

/** Everything a frame function needs to pose the rig in model space. */
export interface PoseContext {
  rig: HumanoidRig;
  up: THREE.Vector3;
  left: THREE.Vector3;
  fwd: THREE.Vector3;
  /** Thigh + calf length, the unit every offset below is measured in. */
  L: number;
  restHips: THREE.Vector3;
  /** Rest (bind pose) model-space position of a bone. */
  rest(bone: THREE.Object3D): THREE.Vector3;
  yaw(deg: number): THREE.Quaternion;
  pitch(deg: number): THREE.Quaternion;
  roll(deg: number): THREE.Quaternion;
  setHips(pos: THREE.Vector3, rot: THREE.Quaternion): void;
  /** Trunk: spine bones blend from the hips rotation to `thorax`; neck and head likewise to `head`. */
  trunk(thorax: THREE.Quaternion, head: THREE.Quaternion): void;
  /** Animated model-space position of a bone (forward kinematics over what is set so far). */
  pos(bone: THREE.Object3D): THREE.Vector3;
  /** Point given relative to the head (head-frame offset in L units), in model space. */
  headPoint(up: number, fwd: number, left: number): THREE.Vector3;
  /** The head's model-space rotation from its rest pose (turns head-frame directions). */
  headRotation(): THREE.Quaternion;
  arm(side: 1 | -1, wrist: THREE.Vector3, pole: THREE.Vector3, handExtra?: THREE.Quaternion): void;
  leg(side: 1 | -1, ankle: THREE.Vector3, pole: THREE.Vector3, foot?: THREE.Quaternion): void;
  /** Wrist target for an arm hanging relaxed at the side. */
  armDown(side: 1 | -1): THREE.Vector3;
  /** A vector from axis weights: v(up, fwd, left) in L units. */
  v(up: number, fwd: number, left: number): THREE.Vector3;
  /** Rotates a bone and everything under it, in model space, about the bone's own joint. */
  turn(bone: THREE.Object3D, delta: THREE.Quaternion): void;
  /**
   * With a base clip: blends a bone's subtree from the base pose (`weight` 0) to what has been set
   * on it so far (1). Without one, from the rest pose.
   */
  mix(bone: THREE.Object3D, weight: number): void;
  /**
   * Turns the hand (call after `arm`) so its fingers point along `fingerDir` and its palm faces
   * `palmDir`, in model space. The fingers start straight, as in the rest pose; with
   * `straighten` < 1 they keep that much of the curl they had from the base clip, measured
   * relative to the hand. Returns the hand's axes for `curl`, or null without finger bones.
   */
  handTo(side: 1 | -1, fingerDir: THREE.Vector3, palmDir: THREE.Vector3, straighten?: number): HandFrame | null;
  /** The model-space hand rotation `handTo` would set (null without finger bones). */
  handRotationFor(side: 1 | -1, fingerDir: THREE.Vector3, palmDir: THREE.Vector3): THREE.Quaternion | null;
  /** Like `handTo`, from a hand rotation (e.g. one blended between two poses). */
  setHand(side: 1 | -1, rotation: THREE.Quaternion, straighten?: number): HandFrame | null;
  /** Current model-space rotation of a bone from its rest pose. */
  rotation(bone: THREE.Object3D): THREE.Quaternion;
  /** Bends the bones of a finger chain about `axis` (model space), knuckle first, by `degs`. */
  curl(chain: readonly THREE.Object3D[] | null | undefined, degs: readonly number[], axis: THREE.Vector3): void;
  /** Animated position of a finger's tip: past its last joint by most of its last segment. */
  fingertip(chain: readonly THREE.Object3D[]): THREE.Vector3;
}

/** Axes of a posed hand (model space). */
export interface HandFrame {
  /** Along the fingers. */
  finger: THREE.Vector3;
  /** Across the knuckles, from the little finger to the index. */
  across: THREE.Vector3;
  /** Out of the palm. */
  palm: THREE.Vector3;
  /** Rotation axis that curls the fingers into the palm (positive angles). */
  curlAxis: THREE.Vector3;
  /** Rotation axis that swings the thumb across the palm (positive angles). */
  thumbAxis: THREE.Vector3;
}

/** Index, middle, ring and little finger chains of a hand, by bone name (any may be missing). */
export function namedFingers(fingers: readonly THREE.Bone[][]): {
  index?: THREE.Bone[];
  middle?: THREE.Bone[];
  ring?: THREE.Bone[];
  little?: THREE.Bone[];
} {
  const find = (re: RegExp) => fingers.find((c) => re.test(c[0].name));
  return {
    index: find(/index/i),
    middle: find(/mid/i),
    ring: find(/ring/i),
    little: find(/pinky|little/i),
  };
}

export interface BakeKeyedOptions {
  /**
   * Clip the frame function starts from instead of the rest pose, sampled at the same time (it
   * loops if shorter). Every bone then starts posed as in the base, so a gesture can move just an
   * arm and the head while the body keeps breathing in its idle. `trunk` is not meant for this
   * mode: it would leave the arms behind; use `turn`.
   */
  base?: THREE.AnimationClip;
}

/**
 * Bakes `frame(ctx, t)` over `duration` seconds into a clip of local quaternion tracks for every
 * bone under the hips plus a hips position track. A looping clip repeats its first frame at the end.
 */
export function bakeKeyedClip(
  modelRoot: THREE.Object3D,
  rig: HumanoidRig,
  name: string,
  duration: number,
  fps: number,
  loop: boolean,
  frame: (ctx: PoseContext, t: number) => void,
  options: BakeKeyedOptions = {}
): THREE.AnimationClip {
  modelRoot.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(modelRoot.matrixWorld).invert();
  const bones: THREE.Bone[] = [];
  rig.hips.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone);
  });

  const m = new THREE.Matrix4();
  const tmpS = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  const restMap = new Map<THREE.Object3D, RestInfo>();
  const restOf = (obj: THREE.Object3D): RestInfo => {
    let info = restMap.get(obj);
    if (info) return info;
    m.multiplyMatrices(rootInv, obj.matrixWorld);
    const pos = new THREE.Vector3();
    const q = new THREE.Quaternion();
    m.decompose(pos, q, tmpS);
    const parentQuat = new THREE.Quaternion();
    if (obj.parent && obj.parent !== modelRoot) {
      m.multiplyMatrices(rootInv, obj.parent.matrixWorld);
      m.decompose(tmpP, parentQuat, tmpS);
    }
    info = { pos, quat: q, parentQuat, localQuat: obj.quaternion.clone() };
    restMap.set(obj, info);
    return info;
  };
  bones.forEach(restOf);
  const R = (b: THREE.Object3D) => restOf(b).pos;

  const restHips = R(rig.hips).clone();
  const snap = (d: THREE.Vector3) => {
    const a = [Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)];
    const i = a.indexOf(Math.max(...a));
    return new THREE.Vector3(i === 0 ? Math.sign(d.x) : 0, i === 1 ? Math.sign(d.y) : 0, i === 2 ? Math.sign(d.z) : 0);
  };
  const up = snap(new THREE.Vector3().subVectors(R(rig.head), restHips).normalize());
  const left = new THREE.Vector3().subVectors(R(rig.left.thigh), R(rig.right.thigh));
  left.addScaledVector(up, -left.dot(up)).normalize();
  const fwd = new THREE.Vector3().crossVectors(left, up).normalize();
  const L =
    R(rig.left.calf).distanceTo(R(rig.left.thigh)) + R(rig.left.foot).distanceTo(R(rig.left.calf));
  const armLen = (side: SideKey) =>
    R(rig[side].forearm).distanceTo(R(rig[side].upperarm)) + R(rig[side].hand).distanceTo(R(rig[side].forearm));

  const C = new Map<THREE.Object3D, THREE.Quaternion>();
  const animPos = new Map<THREE.Object3D, THREE.Vector3>();
  let hipsPos = restHips.clone();
  const getC = (b: THREE.Object3D): THREE.Quaternion => {
    const own = C.get(b);
    if (own) return own;
    if (b === rig.hips || !b.parent || b.parent === modelRoot) return IDENTITY;
    return getC(b.parent);
  };
  const setC = (b: THREE.Object3D, q: THREE.Quaternion) => {
    C.set(b, q);
    animPos.clear();
  };
  const fk = (b: THREE.Object3D): THREE.Vector3 => {
    if (b === rig.hips) return hipsPos;
    const cached = animPos.get(b);
    if (cached) return cached;
    const parent = b.parent!;
    const p = fk(parent).clone().add(new THREE.Vector3().subVectors(R(b), R(parent)).applyQuaternion(getC(parent)));
    animPos.set(b, p);
    return p;
  };

  const solveTwoBone = (
    upper: THREE.Bone,
    lower: THREE.Bone,
    end: THREE.Bone,
    target: THREE.Vector3,
    poleHint: THREE.Vector3
  ) => {
    const l1 = R(lower).distanceTo(R(upper));
    const l2 = R(end).distanceTo(R(lower));
    const root = fk(upper);
    const parentC = getC(upper.parent!);
    const d = new THREE.Vector3().subVectors(target, root);
    const dist = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.998);
    const dHat = d.normalize();
    const pole = poleHint.clone().addScaledVector(dHat, -poleHint.dot(dHat)).normalize();
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const mid = root.clone().addScaledVector(dHat, a).addScaledVector(pole, h);
    const tip = root.clone().addScaledVector(dHat, dist);
    const restUpper = new THREE.Vector3().subVectors(R(lower), R(upper)).normalize().applyQuaternion(parentC);
    const cUpper = new THREE.Quaternion()
      .setFromUnitVectors(restUpper, new THREE.Vector3().subVectors(mid, root).normalize())
      .multiply(parentC);
    setC(upper, cUpper);
    const restLower = new THREE.Vector3().subVectors(R(end), R(lower)).normalize().applyQuaternion(cUpper);
    setC(
      lower,
      new THREE.Quaternion().setFromUnitVectors(restLower, new THREE.Vector3().subVectors(tip, mid).normalize()).multiply(cUpper)
    );
  };

  type SideKey = 'left' | 'right';
  const sideKey = (side: 1 | -1): SideKey => (side === 1 ? 'left' : 'right');
  const v = (u: number, f: number, l: number) =>
    new THREE.Vector3().addScaledVector(up, u * L).addScaledVector(fwd, f * L).addScaledVector(left, l * L);

  // Rest axes of a hand: fingers from the wrist to the index knuckle, across from the little finger
  // to the index; the palm is side · (finger × across) (palms down in the T-pose, for both hands).
  const restHandAxes = (side: 1 | -1) => {
    const s = rig[sideKey(side)];
    const named = namedFingers(s.fingers);
    const first = named.index ?? s.fingers[0];
    const last = named.little ?? s.fingers[s.fingers.length - 1];
    if (!first || !last || first === last) return null;
    const finger = new THREE.Vector3().subVectors(R(first[0]), R(s.hand)).normalize();
    const a0 = new THREE.Vector3().subVectors(R(first[0]), R(last[0]));
    const across = a0.addScaledVector(finger, -a0.dot(finger)).normalize();
    return { finger, across, cross: new THREE.Vector3().crossVectors(finger, across) };
  };

  const ctx: PoseContext = {
    rig,
    up,
    left,
    fwd,
    L,
    restHips,
    rest: R,
    yaw: (deg) => new THREE.Quaternion().setFromAxisAngle(up, deg * DEG),
    pitch: (deg) => new THREE.Quaternion().setFromAxisAngle(left, deg * DEG),
    roll: (deg) => new THREE.Quaternion().setFromAxisAngle(fwd, deg * DEG),
    setHips: (pos, rot) => {
      hipsPos = pos.clone();
      setC(rig.hips, rot.clone());
    },
    trunk: (thorax, head) => {
      const base = getC(rig.hips);
      rig.spine.forEach((b, i) => setC(b, base.clone().slerp(thorax, (i + 1) / rig.spine.length)));
      rig.neck.forEach((b, i) => setC(b, thorax.clone().slerp(head, (i + 1) / (rig.neck.length + 1))));
      setC(rig.head, head.clone());
    },
    pos: (b) => fk(b).clone(),
    headPoint: (u, f, l) => fk(rig.head).clone().add(v(u, f, l).applyQuaternion(getC(rig.head))),
    headRotation: () => getC(rig.head).clone(),
    arm: (side, wrist, pole, handExtra) => {
      const s = rig[sideKey(side)];
      // Fingers posed by an earlier call (handTo/curl) start over, so arm() can run in a loop.
      s.hand.traverse((o) => {
        if (o !== s.hand) C.delete(o);
      });
      solveTwoBone(s.upperarm, s.forearm, s.hand, wrist, pole);
      const handC = getC(s.forearm).clone();
      if (handExtra) handC.multiply(handExtra);
      setC(s.hand, handC);
      // Seeded bones under the arm (twist bones, fingers) keep their pose relative to the hand.
      // Twist bones follow the solved joint above them; fingers follow the hand.
      if (seeded.size > 0) {
        const joints: THREE.Object3D[] = [s.upperarm, s.forearm, s.hand];
        const deltas = new Map(
          joints.map((j) => [j, getC(j).clone().multiply(seeded.get(j)!.clone().invert())] as const)
        );
        s.upperarm.traverse((o) => {
          const base = seeded.get(o);
          if (!base || joints.includes(o)) return;
          let j: THREE.Object3D | null = o.parent;
          while (j && !joints.includes(j)) j = j.parent;
          if (j) C.set(o, deltas.get(j)!.clone().multiply(base));
        });
        animPos.clear();
      }
    },
    leg: (side, ankle, pole, foot) => {
      const s = rig[sideKey(side)];
      solveTwoBone(s.thigh, s.calf, s.foot, ankle, pole);
      setC(s.foot, foot ? foot.clone() : getC(rig.hips).clone());
      if (s.toe) C.delete(s.toe);
    },
    armDown: (side) => {
      const s = rig[sideKey(side)];
      return fk(s.upperarm).clone().add(v(0, 0.05, side * 0.07).addScaledVector(up, -armLen(sideKey(side)) * 0.94));
    },
    v,
    turn: (bone, delta) => {
      if (!C.has(bone)) C.set(bone, getC(bone).clone());
      bone.traverse((o) => {
        const own = C.get(o);
        // Normalised: a frame that poses the rig many times over would otherwise pile up rounding.
        if (own) C.set(o, delta.clone().multiply(own).normalize());
      });
      animPos.clear();
    },
    mix: (bone, weight) => {
      const w = THREE.MathUtils.clamp(weight, 0, 1);
      bone.traverse((o) => {
        const own = C.get(o);
        if (!own) return;
        const from = seeded.get(o) ?? IDENTITY;
        C.set(o, from.clone().slerp(own, w));
      });
      animPos.clear();
    },
    handTo: (side, fingerDir, palmDir, straighten = 1) => {
      const q = ctx.handRotationFor(side, fingerDir, palmDir);
      return q ? ctx.setHand(side, q, straighten) : null;
    },
    handRotationFor: (side, fingerDir, palmDir) => {
      const rest = restHandAxes(side);
      if (!rest) return null;
      const f = fingerDir.clone().normalize();
      const p = palmDir.clone().addScaledVector(f, -palmDir.dot(f)).normalize();
      const a = new THREE.Vector3().crossVectors(p, f).multiplyScalar(side);
      const c = new THREE.Vector3().crossVectors(f, a);
      const restM = new THREE.Matrix4().makeBasis(rest.finger, rest.across, rest.cross);
      const wantM = new THREE.Matrix4().makeBasis(f, a, c);
      return new THREE.Quaternion().setFromRotationMatrix(wantM.multiply(restM.invert()));
    },
    setHand: (side, q, straighten = 1) => {
      const s = rig[sideKey(side)];
      const rest = restHandAxes(side);
      if (!rest) return null;
      const seedHand = seeded.get(s.hand);
      setC(s.hand, q.clone());
      const w = THREE.MathUtils.clamp(straighten, 0, 1);
      s.hand.traverse((o) => {
        if (o === s.hand) return;
        const seed = seeded.get(o);
        // The base clip's curl, relative to its hand, faded out by `straighten`.
        const rel = seed && seedHand ? seedHand.clone().invert().multiply(seed) : IDENTITY.clone();
        C.set(o, q.clone().multiply(rel.slerp(IDENTITY, w)));
      });
      animPos.clear();
      const f = rest.finger.clone().applyQuaternion(q);
      const a = rest.across.clone().applyQuaternion(q);
      const c = rest.cross.clone().applyQuaternion(q);
      return {
        finger: f,
        across: a,
        palm: c.clone().multiplyScalar(side),
        curlAxis: a.clone().multiplyScalar(-side),
        thumbAxis: f.clone().multiplyScalar(side),
      };
    },
    rotation: (bone) => getC(bone).clone(),
    curl: (chain, degs, axis) => {
      if (!chain) return;
      chain.forEach((bone, i) => {
        const d = degs[Math.min(i, degs.length - 1)] ?? 0;
        if (d !== 0) ctx.turn(bone, new THREE.Quaternion().setFromAxisAngle(axis, d * DEG));
      });
    },
    fingertip: (chain) => {
      const lastJoint = fk(chain[chain.length - 1]);
      const prev = chain.length > 1 ? fk(chain[chain.length - 2]) : fk(chain[0].parent!);
      return lastJoint.clone().addScaledVector(new THREE.Vector3().subVectors(lastJoint, prev), 0.75);
    },
  };

  // Base clip: every frame starts from its pose (see BakeKeyedOptions.base).
  const seeded = new Map<THREE.Object3D, THREE.Quaternion>();
  let seedBaseHips: THREE.Vector3 | null = null;
  const baseClip = options.base ?? null;
  const baseMixer = baseClip ? new THREE.AnimationMixer(modelRoot) : null;
  const baseAction = baseClip && baseMixer ? baseMixer.clipAction(baseClip) : null;
  const savedLocal = baseAction ? bones.map((b) => [b.position.clone(), b.quaternion.clone(), b.scale.clone()] as const) : [];
  baseAction?.play();
  const seedFromBase = (t: number) => {
    if (!baseAction || !baseMixer || !baseClip) return;
    const d = Math.max(baseClip.duration, 1e-3);
    baseAction.time = ((t % d) + d) % d;
    baseMixer.update(0);
    modelRoot.updateMatrixWorld(true);
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    for (const b of bones) {
      m.multiplyMatrices(rootInv, b.matrixWorld);
      m.decompose(p, q, tmpS);
      const c = q.clone().multiply(restOf(b).quat.clone().invert());
      C.set(b, c);
      seeded.set(b, c.clone());
      if (b === rig.hips) seedBaseHips = p.clone();
    }
    if (seedBaseHips) hipsPos = (seedBaseHips as THREE.Vector3).clone();
  };

  const hipsParentInv = new THREE.Matrix4();
  m.multiplyMatrices(rootInv, rig.hips.parent!.matrixWorld);
  hipsParentInv.copy(m).invert();

  const frameCount = Math.max(2, Math.round(duration * fps));
  const times: number[] = [];
  const quatValues = new Map<THREE.Bone, number[]>();
  const hipValues: number[] = [];
  const prevLocal = new Map<THREE.Bone, THREE.Quaternion>();

  for (let i = 0; i <= frameCount; i++) {
    const t = loop && i === frameCount ? 0 : (i / frameCount) * duration;
    times.push((i / frameCount) * duration);
    C.clear();
    animPos.clear();
    hipsPos = restHips.clone();
    seedFromBase(t);
    frame(ctx, t);

    for (const b of bones) {
      const r = restOf(b);
      const cParent = b === rig.hips ? IDENTITY : getC(b.parent!);
      const local = r.parentQuat
        .clone()
        .invert()
        .multiply(cParent.clone().invert())
        .multiply(getC(b))
        .multiply(r.parentQuat)
        .multiply(r.localQuat)
        .normalize();
      const prev = prevLocal.get(b);
      if (prev && prev.dot(local) < 0) local.set(-local.x, -local.y, -local.z, -local.w);
      prevLocal.set(b, local);
      let arr = quatValues.get(b);
      if (!arr) quatValues.set(b, (arr = []));
      arr.push(local.x, local.y, local.z, local.w);
    }
    const localHip = hipsPos.clone().applyMatrix4(hipsParentInv);
    hipValues.push(localHip.x, localHip.y, localHip.z);
  }

  if (baseMixer) {
    baseMixer.stopAllAction();
    baseMixer.uncacheRoot(modelRoot);
    bones.forEach((b, i) => {
      const [p, q, s] = savedLocal[i];
      b.position.copy(p);
      b.quaternion.copy(q);
      b.scale.copy(s);
    });
    modelRoot.updateMatrixWorld(true);
  }

  const tracks: THREE.KeyframeTrack[] = [];
  for (const [bone, values] of quatValues) {
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone.name}.quaternion`, times.slice(), values));
  }
  tracks.push(new THREE.VectorKeyframeTrack(`${rig.hips.name}.position`, times.slice(), hipValues));
  const clip = new THREE.AnimationClip(name, duration, tracks);
  clip.userData = { procedural: true, cutscene: true };
  return clip;
}

// ---------------------------------------------------------------------------------------------
// Lying on the lower bunk. The lying model is the standing model rotated onto its back, so in
// model space "towards the ceiling" is +fwd and the mattress lies behind the back (-fwd).
// Her right side (-left) faces the room and the camera.
// ---------------------------------------------------------------------------------------------

interface LyingState {
  /** 0 asleep, 1 propped up on the elbow. */
  rise: number;
  /** Spasm envelope at the flash. */
  spasm: number;
  /** 0 hand on the belly, 1 hand at the temple. */
  handUp: number;
  /** Breathing phase value (-1..1) and depth in degrees. */
  breath: number;
  breathDeg: number;
  /** Extra head yaw (tremble). */
  headYaw: number;
}

function poseLying(ctx: PoseContext, st: LyingState): void {
  const { rig, restHips } = ctx;
  const { rise: r, spasm: a } = st;

  const hips = ctx.yaw(-7 * (1 - r) - 3 * r).multiply(ctx.pitch(9 * r - 3 * a));
  ctx.setHips(restHips, hips);
  const thorax = ctx
    .yaw(-13 * (1 - r) - 5 * r)
    .multiply(ctx.pitch(-12 * a + 34 * r + st.breathDeg * st.breath))
    .multiply(ctx.roll(4 * r));
  const head = thorax
    .clone()
    .multiply(ctx.yaw(-34 * (1 - r) - 16 * r + st.headYaw))
    .multiply(ctx.pitch(-6 * (1 - r) - 24 * a + 14 * r))
    .multiply(ctx.roll(-7 * (1 - r)));
  ctx.trunk(thorax, head);

  // Wall-side arm: hand up on the pillow beside her head -> flung out -> hand pressed to the
  // forehead (the far side from the camera, so it never hides her face or the flashing eye).
  const pillow = ctx.pos(rig.head).add(ctx.v(0.16, -0.1, 0.24));
  const flung = ctx.pos(rig.left.upperarm).add(ctx.v(0.14, 0.16, 0.4));
  const brow = ctx.headPoint(0.16, 0.14, 0.1);
  const wallWrist = pillow.lerp(flung, a).lerp(brow, st.handUp);
  const wallPole = ctx.v(0.3, -0.6, 1).lerp(ctx.v(-0.3, 0.2, 1), st.handUp);
  ctx.arm(1, wallWrist, wallPole);

  // Room-side arm: hand resting on the belly -> jerks up -> propped on the elbow beside her.
  const belly = ctx.pos(rig.spine[0]).add(ctx.v(0.05, 0.12 + 0.01 * st.breath, -0.03));
  const jerk = ctx.pos(rig.right.upperarm).add(ctx.v(0.02, 0.26, -0.26));
  const prop = restHips.clone().add(ctx.v(0.34, -0.06, -0.32));
  const roomWrist = belly.lerp(jerk, a).lerp(prop, r);
  const roomPole = ctx.v(-0.1, -0.7, -1).lerp(ctx.v(0.1, -1, -0.5), r);
  ctx.arm(-1, roomWrist, roomPole);

  // Legs: room-side leg long and relaxed, wall-side knee drawn up with the foot on the mattress.
  const kneeUpFoot = ctx.pitch(72);
  ctx.leg(
    1,
    ctx.rest(rig.left.foot).clone().add(ctx.v(0.42 + 0.05 * a, 0, 0.03)),
    ctx.v(0, 1, 0.35),
    kneeUpFoot
  );
  ctx.leg(
    -1,
    ctx.rest(rig.right.foot).clone().add(ctx.v(0.03 + 0.09 * a + 0.14 * r, 0, -0.04)),
    ctx.v(0, 1, -0.1),
    ctx.yaw(-16).multiply(ctx.pitch(18 * a + 25 * r))
  );
}

function bakeSleep(model: THREE.Object3D, rig: HumanoidRig): THREE.AnimationClip {
  return bakeKeyedClip(model, rig, 'prolog_sen', 5, 15, true, (ctx, t) => {
    const p = t / 5;
    poseLying(ctx, {
      rise: 0,
      spasm: 0,
      handUp: 0,
      breath: Math.sin(2 * Math.PI * p),
      breathDeg: 1.4,
      headYaw: Math.sin(2 * Math.PI * p + 0.8) * 1.5,
    });
  });
}

/** Starts exactly on the sleep loop's first frame, so it can cut in at any breath. */
function bakeJolt(model: THREE.Object3D, rig: HumanoidRig): THREE.AnimationClip {
  return bakeKeyedClip(model, rig, 'prolog_zryw', 3.6, 30, false, (ctx, t) => {
    const settle = keyed(t, [[0.6, 0], [1.3, 1]]);
    const tremble = t > 0.3 ? Math.sin(2 * Math.PI * 9 * t) * 3 * Math.exp(-1.6 * (t - 0.3)) : 0;
    poseLying(ctx, {
      rise: keyed(t, [[0.16, 0], [1.0, 1]]),
      spasm: keyed(t, [[0, 0], [0.07, 1], [0.3, 0.2], [0.6, 0]]),
      handUp: keyed(t, [[0.12, 0], [0.6, 1]]),
      // Sleep breathing fades into fast panting.
      breath: Math.sin(2 * Math.PI * (2.1 * t * settle)),
      breathDeg: 1.4 + 1.6 * settle,
      headYaw: tremble,
    });
  });
}

// ---------------------------------------------------------------------------------------------
// Sitting up on the bunk edge and standing. Feet stay planted at the rest stance, so the clip
// ends exactly in place; while seated the hips sit `seatBack` behind the feet on the mattress.
// ---------------------------------------------------------------------------------------------

/** Horizontal distance from the feet back to the seated hips, in L units. */
export const SEAT_BACK_L = 0.4;

function bakeStandUp(model: THREE.Object3D, rig: HumanoidRig, seatHipHeight: number): THREE.AnimationClip {
  return bakeKeyedClip(model, rig, 'prolog_wstawanie', 6.6, 24, false, (ctx, t) => {
    const { rig: g, restHips, up, fwd, L } = ctx;
    const restH = restHips.dot(up);

    const forward = keyed(t, [[1.7, 0], [2.5, 0.8], [3.1, 1]]);
    const lift = keyed(t, [[1.9, 0], [3.1, 1]]);
    const sway = Math.sin(2 * Math.PI * 0.75 * (t - 3)) * keyed(t, [[3.0, 0], [3.4, 1], [4.6, 1], [5.8, 0.15]]);
    const lean = keyed(t, [[0, 22], [1.4, 22], [2.0, 42], [2.6, 30], [3.2, 8], [3.8, 5], [5.4, 2]]);
    const pant = Math.sin(2 * Math.PI * 1.6 * t) * keyed(t, [[0, 1], [3.5, 1], [6, 0.3]]);

    const hips = restHips
      .clone()
      .addScaledVector(fwd, -SEAT_BACK_L * L * (1 - forward))
      .addScaledVector(up, (seatHipHeight - restH) * (1 - lift) - 0.018 * L * lift)
      .add(ctx.v(0, 0, 0.025 * sway));
    ctx.setHips(hips, ctx.pitch(lean * 0.35).multiply(ctx.roll(1.5 * sway)));

    const shakeA = Math.sin(2 * Math.PI * 2.2 * (t - 0.7)) * 8 * windowed(t, 0.7, 1.5);
    const shakeB = Math.sin(2 * Math.PI * 3 * (t - 4.1)) * 15 * windowed(t, 4.05, 4.95, 0.12);
    const thorax = ctx.pitch(lean + 1.8 * pant).multiply(ctx.roll(3 * sway)).multiply(ctx.yaw(4 * sway));
    const headPitch = keyed(t, [[0, 20], [1.5, 22], [2.4, -4], [3.2, 6], [3.9, 12], [4.6, 0], [6.6, -2]]);
    const head = thorax.clone().multiply(ctx.yaw(shakeA + shakeB - 6 * keyed(t, [[3.4, 0], [3.9, 1], [4.6, 0]]))).multiply(ctx.pitch(headPitch));
    ctx.trunk(thorax, head);

    // Right hand over the flashing right eye until ~3.9 s, then down to the side.
    const onEye = ctx.headPoint(0.1, 0.2, -0.06);
    const handDown = keyed(t, [[3.8, 0], [4.6, 1]]);
    const rightWrist = onEye.lerp(ctx.armDown(-1), handDown);
    ctx.arm(-1, rightWrist, ctx.v(-0.4, -0.2, -1).lerp(ctx.v(0, -1, -0.3), handDown), ctx.pitch(-25 * (1 - handDown)));

    // Left hand on the mattress beside the hip, pushing off, then free for balance.
    const seatHand = restHips
      .clone()
      .addScaledVector(fwd, -SEAT_BACK_L * L - 0.04 * L)
      .addScaledVector(up, seatHipHeight - restH - 0.13 * L)
      .add(ctx.v(0, 0, 0.3));
    const leftFree = keyed(t, [[2.3, 0], [3.3, 1]]);
    const balance = ctx.v(0.02 * sway, 0.02, 0.05 + 0.06 * Math.max(0, -sway));
    const leftWrist = seatHand.lerp(ctx.armDown(1).add(balance), leftFree);
    ctx.arm(1, leftWrist, ctx.v(0.2, -1, 0.5).lerp(ctx.v(0, -1, 0.3), leftFree));

    // Feet planted, knees slightly apart.
    for (const side of [1, -1] as const) {
      const bones = side === 1 ? g.left : g.right;
      ctx.leg(side, ctx.rest(bones.foot).clone().add(ctx.v(0, 0, side * 0.025)), ctx.v(0.3, 1, side * 0.12), IDENTITY);
    }
  });
}

export interface StandUpClip {
  clip: THREE.AnimationClip;
  /** How far the seated hips sit behind the feet, in the units of the model's parent. */
  seatBack: number;
}

/** `prolog_sen` and `prolog_zryw` for a model in its bind pose. */
export function bakeLyingClips(
  model: THREE.Object3D,
  rig: HumanoidRig
): { sleep: THREE.AnimationClip; jolt: THREE.AnimationClip } {
  return { sleep: bakeSleep(model, rig), jolt: bakeJolt(model, rig) };
}

/**
 * `prolog_wstawanie` for a model in its bind pose, seated on a surface `seatHeight` above its
 * feet (in the units of the model's parent, like `seatBack`).
 */
export function bakeStandUpClip(model: THREE.Object3D, rig: HumanoidRig, seatHeight: number): StandUpClip {
  const w = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3());
  const parentL = w(rig.left.calf).distanceTo(w(rig.left.thigh)) + w(rig.left.foot).distanceTo(w(rig.left.calf));
  const scale = model.getWorldScale(new THREE.Vector3()).y || 1;
  const modelL = parentL / scale;
  // Hip joint ~0.12 leg lengths above the seat surface.
  const seatHipHeight = seatHeight / scale + 0.12 * modelL;
  return { clip: bakeStandUp(model, rig, seatHipHeight), seatBack: SEAT_BACK_L * parentL };
}

interface Segment {
  action: THREE.AnimationAction;
  start: number;
  fadeIn: number;
  fadeOut: number;
  loop: boolean;
  duration: number;
}

/**
 * Plays clips on one model by absolute cutscene time. Each segment starts at `start`, fades in
 * over `fadeIn` and takes weight from the segments before it; a one-shot either holds its last
 * frame or, with `fadeOut`, hands the weight back to what plays under it.
 */
export class ClipSequencer {
  private mixer: THREE.AnimationMixer;
  private segments: Segment[] = [];

  constructor(model: THREE.Object3D) {
    this.mixer = new THREE.AnimationMixer(model);
  }

  add(clip: THREE.AnimationClip, start: number, opts: { fadeIn?: number; fadeOut?: number; loop?: boolean } = {}): this {
    const action = this.mixer.clipAction(clip);
    action.setLoop(opts.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    action.clampWhenFinished = true;
    action.play();
    action.setEffectiveWeight(0);
    this.segments.push({
      action,
      start,
      fadeIn: opts.fadeIn ?? 0,
      fadeOut: opts.fadeOut ?? 0,
      loop: opts.loop ?? false,
      duration: clip.duration,
    });
    this.segments.sort((x, y) => x.start - y.start);
    return this;
  }

  update(t: number): void {
    let remaining = 1;
    for (let i = this.segments.length - 1; i >= 0; i--) {
      const s = this.segments[i];
      const local = t - s.start;
      let w = 0;
      if (local >= 0) {
        w = s.fadeIn > 0 ? smooth01(local / s.fadeIn) : 1;
        if (!s.loop && s.fadeOut > 0) w *= 1 - smooth01((local - (s.duration - s.fadeOut)) / s.fadeOut);
      }
      w = Math.min(w, remaining);
      remaining -= w;
      s.action.setEffectiveWeight(w);
      s.action.time = s.loop
        ? ((Math.max(0, local) % s.duration) + s.duration) % s.duration
        : THREE.MathUtils.clamp(local, 0, s.duration - 1e-3);
    }
    this.mixer.update(0);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
  }
}
