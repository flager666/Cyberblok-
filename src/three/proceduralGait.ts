import * as THREE from 'three';

/**
 * Procedural, UE5-mannequin-style locomotion cycles (walk / jog) baked into regular
 * THREE.AnimationClips for humanoid GLB rigs (Tripo `L_Thigh` style, Mixamo, UE `thigh_l`).
 *
 * The cycle is authored the way a mocap-cleaned UE5 `MM_Walk_Fwd` / `MM_Jog_Fwd` loop behaves:
 * - feet are planted with analytic 2-bone leg IK (heel strike -> foot flat -> heel-off -> toe-off),
 *   so the stance foot slides backward at exactly stride / cycle-time and never skates,
 * - pelvis bob, lateral weight shift, transverse rotation and frontal list,
 * - thorax counter-rotation, forward lean and a stabilised head,
 * - relaxed arms hanging close to the body that counter-swing the legs with a slight lag,
 *   soft elbows, small wrist follow-through and a relaxed finger curl.
 *
 * All motion is defined as model-space rotation deltas on top of the rig's rest pose, so it does
 * not depend on each bone's local axis convention.
 */

export type GaitKind = 'walk' | 'jog';

export interface GaitProfile {
  name: string;
  kind: GaitKind;
  /** Seconds for one full cycle (left heel strike -> next left heel strike) at reference speed. */
  cycleDuration: number;
  /** Full-cycle stride length (two steps) measured in leg lengths (hip joint -> ankle). */
  strideLegs: number;
  /** Fraction of the cycle a foot is on the ground (walk ~0.6, jog < 0.5 gives a flight phase). */
  stanceFraction: number;
  /** Forward offset of the stance footprint relative to the hip, in leg lengths. */
  footAnchorOffset: number;
  heelStrikePitch: number;
  toeOffPitch: number;
  /** Fraction of stance at which the foot is flat after heel strike. */
  heelRockerEnd: number;
  /** Fraction of stance at which the heel starts to rise. */
  heelOffStart: number;
  /** Peak ankle lift during swing, in leg lengths. */
  swingLift: number;
  footWidthScale: number;
  toeOutYaw: number;
  /** Constant pelvis lowering (soft knees), in leg lengths. */
  pelvisDrop: number;
  /** Vertical pelvis oscillation amplitude, in leg lengths. */
  pelvisBob: number;
  /** Walk vaults over a straight leg (highest at mid-stance); a jog is lowest at mid-stance. */
  bobHighAtMidstance: boolean;
  pelvisSway: number;
  pelvisYaw: number;
  pelvisList: number;
  pelvisTilt: number;
  spineLean: number;
  /** Thorax yaw amplitude in the opposite direction to the pelvis (radians). */
  thoraxYaw: number;
  headPitch: number;
  /** Desired angle of the upper arm away from the body in the frontal plane (radians). */
  armHang: number;
  armSwing: number;
  armSwingForwardBias: number;
  /** Phase lag of the arms behind the legs (fraction of the cycle). */
  armLag: number;
  /** Inward rotation of the upper arm, carrying the bent forearms toward the midline (radians). */
  armInward: number;
  elbowFlex: number;
  elbowFlexSwing: number;
  wristFlex: number;
  fingerCurl: number;
}

const DEG = Math.PI / 180;

/** UE5 Quinn/Manny-like relaxed walk (~1.0 s cycle). */
export const UE5_WALK_PROFILE: GaitProfile = {
  name: 'ue5_walk_fwd',
  kind: 'walk',
  cycleDuration: 1.04,
  strideLegs: 1.66,
  stanceFraction: 0.61,
  footAnchorOffset: -0.07,
  heelStrikePitch: 14 * DEG,
  toeOffPitch: 34 * DEG,
  heelRockerEnd: 0.14,
  heelOffStart: 0.58,
  swingLift: 0.115,
  footWidthScale: 0.78,
  toeOutYaw: 7 * DEG,
  pelvisDrop: 0.06,
  pelvisBob: 0.02,
  bobHighAtMidstance: true,
  pelvisSway: 0.04,
  pelvisYaw: 6 * DEG,
  pelvisList: 4.5 * DEG,
  pelvisTilt: 3 * DEG,
  spineLean: 3.5 * DEG,
  thoraxYaw: 5 * DEG,
  headPitch: 3 * DEG,
  armHang: 9 * DEG,
  armSwing: 19 * DEG,
  armSwingForwardBias: 3 * DEG,
  armLag: 0.04,
  armInward: 3 * DEG,
  elbowFlex: 14 * DEG,
  elbowFlexSwing: 20 * DEG,
  wristFlex: 6 * DEG,
  fingerCurl: 22 * DEG,
};

/** UE5 Quinn/Manny-like jog (~0.68 s cycle, short flight phase). */
export const UE5_JOG_PROFILE: GaitProfile = {
  name: 'ue5_jog_fwd',
  kind: 'jog',
  cycleDuration: 0.68,
  strideLegs: 2.55,
  stanceFraction: 0.4,
  footAnchorOffset: -0.11,
  heelStrikePitch: 10 * DEG,
  toeOffPitch: 40 * DEG,
  heelRockerEnd: 0.18,
  heelOffStart: 0.45,
  swingLift: 0.28,
  footWidthScale: 0.72,
  toeOutYaw: 5 * DEG,
  pelvisDrop: 0.09,
  pelvisBob: 0.035,
  bobHighAtMidstance: false,
  pelvisSway: 0.022,
  pelvisYaw: 9 * DEG,
  pelvisList: 3.5 * DEG,
  pelvisTilt: 6 * DEG,
  spineLean: 9 * DEG,
  thoraxYaw: 9 * DEG,
  headPitch: -3 * DEG,
  armHang: 9 * DEG,
  armSwing: 28 * DEG,
  // Runners drive the elbow back further than the hand comes forward.
  armSwingForwardBias: -6 * DEG,
  armLag: 0.03,
  armInward: 10 * DEG,
  elbowFlex: 80 * DEG,
  elbowFlexSwing: 6 * DEG,
  wristFlex: 4 * DEG,
  fingerCurl: 48 * DEG,
};

interface SideBones {
  thigh: THREE.Bone;
  calf: THREE.Bone;
  foot: THREE.Bone;
  toe: THREE.Bone | null;
  upperarm: THREE.Bone;
  forearm: THREE.Bone;
  hand: THREE.Bone;
  fingers: THREE.Bone[][];
  thumb: THREE.Bone[] | null;
}

export interface HumanoidRig {
  hips: THREE.Bone;
  spine: THREE.Bone[];
  neck: THREE.Bone[];
  head: THREE.Bone;
  left: SideBones;
  right: SideBones;
}

function compactName(name: string): string {
  return name
    .toLowerCase()
    .replace(/^mixamorig\d*[:_]?/, '')
    .replace(/[^a-z0-9]/g, '');
}

function sideNames(base: string[], side: 'l' | 'r'): string[] {
  const word = side === 'l' ? 'left' : 'right';
  const out: string[] = [];
  for (const b of base) {
    out.push(`${side}${b}`, `${b}${side}`, `${word}${b}`, `${b}${word}`);
  }
  return out;
}

const NAME_TABLE = {
  thigh: ['thigh', 'upleg', 'upperleg'],
  calf: ['calf', 'leg', 'shin', 'lowerleg', 'knee'],
  foot: ['foot', 'ankle'],
  toe: ['toebase', 'toe', 'ball', 'toes'],
  upperarm: ['upperarm', 'arm'],
  forearm: ['forearm', 'lowerarm', 'elbow'],
  hand: ['hand', 'wrist'],
};

function findBone(bones: Map<string, THREE.Bone>, candidates: string[]): THREE.Bone | null {
  for (const c of candidates) {
    const hit = bones.get(c);
    if (hit) return hit;
  }
  return null;
}

function boneChildren(bone: THREE.Object3D): THREE.Bone[] {
  return bone.children.filter((c): c is THREE.Bone => (c as THREE.Bone).isBone === true);
}

function ancestorsUntil(bone: THREE.Object3D, stop: THREE.Object3D): THREE.Bone[] | null {
  const chain: THREE.Bone[] = [];
  let cur: THREE.Object3D | null = bone.parent;
  while (cur && cur !== stop) {
    if (!(cur as THREE.Bone).isBone) return null;
    chain.unshift(cur as THREE.Bone);
    cur = cur.parent;
  }
  return cur === stop ? chain : null;
}

function isAncestor(maybeAncestor: THREE.Object3D, node: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = node.parent;
  while (cur) {
    if (cur === maybeAncestor) return true;
    cur = cur.parent;
  }
  return false;
}

function collectFingerChains(hand: THREE.Bone): { fingers: THREE.Bone[][]; thumb: THREE.Bone[] | null } {
  const fingers: THREE.Bone[][] = [];
  let thumb: THREE.Bone[] | null = null;
  for (const start of boneChildren(hand)) {
    const chain: THREE.Bone[] = [];
    let cur: THREE.Bone | undefined = start;
    while (cur && chain.length < 4) {
      chain.push(cur);
      cur = boneChildren(cur)[0];
    }
    if (chain.length < 2) continue;
    if (/thumb/i.test(start.name)) thumb = chain;
    else if (/index|mid|middle|ring|pinky|little/i.test(start.name)) fingers.push(chain);
  }
  return { fingers, thumb };
}

/**
 * Resolves the humanoid bones needed for procedural locomotion. Returns null for rigs that
 * are not recognisably humanoid (props, animals), so callers can fall back to baked clips.
 */
export function resolveHumanoidRig(root: THREE.Object3D): HumanoidRig | null {
  const bones = new Map<string, THREE.Bone>();
  root.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      const key = compactName(obj.name);
      if (!bones.has(key)) bones.set(key, obj as THREE.Bone);
    }
  });
  if (bones.size < 15) return null;

  const resolveSide = (side: 'l' | 'r'): SideBones | null => {
    const thigh = findBone(bones, sideNames(NAME_TABLE.thigh, side));
    const calf = findBone(bones, sideNames(NAME_TABLE.calf, side));
    const foot = findBone(bones, sideNames(NAME_TABLE.foot, side));
    const toe = findBone(bones, sideNames(NAME_TABLE.toe, side));
    const upperarm = findBone(bones, sideNames(NAME_TABLE.upperarm, side));
    const forearm = findBone(bones, sideNames(NAME_TABLE.forearm, side));
    const hand = findBone(bones, sideNames(NAME_TABLE.hand, side));
    if (!thigh || !calf || !foot || !upperarm || !forearm || !hand) return null;
    if (calf.parent !== thigh || foot.parent !== calf || forearm.parent !== upperarm || hand.parent !== forearm) {
      return null;
    }
    const { fingers, thumb } = collectFingerChains(hand);
    return {
      thigh,
      calf,
      foot,
      toe: toe && toe.parent === foot ? toe : null,
      upperarm,
      forearm,
      hand,
      fingers,
      thumb,
    };
  };

  const left = resolveSide('l');
  const right = resolveSide('r');
  const head = findBone(bones, ['head']);
  if (!left || !right || !head) return null;

  // Hips = deepest common ancestor of both thighs and the head (owns the spine and the legs).
  let hips: THREE.Object3D | null = left.thigh.parent;
  while (hips && !(isAncestor(hips, right.thigh) && isAncestor(hips, head))) {
    hips = hips.parent;
  }
  if (!hips || !(hips as THREE.Bone).isBone) return null;

  const armChain = ancestorsUntil(left.upperarm, hips);
  const headChain = ancestorsUntil(head, hips);
  if (!armChain || !headChain) return null;

  // Spine = bones shared by the head chain and the arm chain (waist -> chest).
  const spine = headChain.filter((b) => armChain.includes(b));
  const neck = headChain.filter((b) => !spine.includes(b));
  if (spine.length === 0) return null;

  return { hips: hips as THREE.Bone, spine, neck, head, left, right };
}

interface RestInfo {
  worldPos: THREE.Vector3;
  worldQuat: THREE.Quaternion;
  parentWorldQuat: THREE.Quaternion;
  localQuat: THREE.Quaternion;
}

interface GaitFrame {
  fwd: THREE.Vector3;
  up: THREE.Vector3;
  left: THREE.Vector3;
}

const _v = new THREE.Vector3();

function axisAngle(axis: THREE.Vector3, angle: number): THREE.Quaternion {
  return new THREE.Quaternion().setFromAxisAngle(axis, angle);
}

function smoothstep01(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

/** Piecewise smooth interpolation through sorted [t, value] keys. */
function smoothKeys(keys: ReadonlyArray<readonly [number, number]>, t: number): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    const [t0, v0] = keys[i - 1];
    if (t <= t1) {
      const f = smoothstep01((t - t0) / Math.max(1e-6, t1 - t0));
      return v0 + (v1 - v0) * f;
    }
  }
  return keys[keys.length - 1][1];
}

function hermite(p0: number, p1: number, m0: number, m1: number, s: number): number {
  const s2 = s * s;
  const s3 = s2 * s;
  return (
    (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * m0 + (-2 * s3 + 3 * s2) * p1 + (s3 - s2) * m1
  );
}

function snapToAxis(dir: THREE.Vector3): THREE.Vector3 {
  const ax = Math.abs(dir.x);
  const ay = Math.abs(dir.y);
  const az = Math.abs(dir.z);
  if (ay >= ax && ay >= az) return new THREE.Vector3(0, Math.sign(dir.y), 0);
  if (ax >= az) return new THREE.Vector3(Math.sign(dir.x), 0, 0);
  return new THREE.Vector3(0, 0, Math.sign(dir.z));
}

function wrap01(x: number): number {
  return ((x % 1) + 1) % 1;
}

export interface GaitClipInfo {
  clip: THREE.AnimationClip;
  /** Full-cycle stride length in the rig's model units (before instance scaling). */
  strideLength: number;
  /** Highest leg-extension ratio reached (|hip->ankle| / (thigh + calf)), for diagnostics. */
  maxLegExtension: number;
  /** Foot phase (0 = heel strike) at which the leg is most extended. */
  maxLegExtensionAt: number;
}

interface LegSolveResult {
  footPitch: number;
  toePitch: number;
  ankle: THREE.Vector3;
}

/**
 * Bakes one looping, in-place locomotion cycle for the given rig.
 * `modelRoot` must be the object the AnimationMixer will be bound to (all bones in rest pose).
 */
export function bakeGaitClip(
  modelRoot: THREE.Object3D,
  rig: HumanoidRig,
  profile: GaitProfile,
  fps = 30
): GaitClipInfo {
  modelRoot.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(modelRoot.matrixWorld).invert();

  // --- Rest pose in model space ---------------------------------------------------------
  const allBones: THREE.Bone[] = [];
  rig.hips.traverse((o) => {
    if ((o as THREE.Bone).isBone) allBones.push(o as THREE.Bone);
  });

  const rest = new Map<THREE.Object3D, RestInfo>();
  const tmpM = new THREE.Matrix4();
  const tmpS = new THREE.Vector3();
  const restOf = (obj: THREE.Object3D): RestInfo => {
    let info = rest.get(obj);
    if (info) return info;
    tmpM.multiplyMatrices(rootInv, obj.matrixWorld);
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    tmpM.decompose(worldPos, worldQuat, tmpS);
    const parentWorldQuat = new THREE.Quaternion();
    if (obj.parent && obj.parent !== modelRoot) {
      tmpM.multiplyMatrices(rootInv, obj.parent.matrixWorld);
      tmpM.decompose(_v, parentWorldQuat, tmpS);
    }
    info = { worldPos, worldQuat, parentWorldQuat, localQuat: obj.quaternion.clone() };
    rest.set(obj, info);
    return info;
  };
  for (const b of allBones) restOf(b);

  const P = (b: THREE.Object3D) => restOf(b).worldPos;

  // --- Body frame: up, forward, left (left = character's own left) ---------------------
  const hipsPos = P(rig.hips);
  // Ground normal: the model axis closest to hips -> head (spines lean, gravity does not).
  const spineDir = new THREE.Vector3().subVectors(P(rig.head), hipsPos).normalize();
  const up = snapToAxis(spineDir);
  const left = new THREE.Vector3().subVectors(P(rig.left.thigh), P(rig.right.thigh));
  left.addScaledVector(up, -left.dot(up)).normalize();
  const fwd = new THREE.Vector3().crossVectors(left, up).normalize();
  const frame: GaitFrame = { fwd, up, left };

  const yawQ = (a: number) => axisAngle(frame.up, a);
  const pitchQ = (a: number) => axisAngle(frame.left, a); // + = top goes forward / bottom goes back
  const rollQ = (a: number) => axisAngle(frame.fwd, a); // + = left side up

  const along = (v: THREE.Vector3, axis: THREE.Vector3) => v.dot(axis);

  const thighLen = P(rig.left.calf).distanceTo(P(rig.left.thigh));
  const calfLen = P(rig.left.foot).distanceTo(P(rig.left.calf));
  const legLen = thighLen + calfLen;
  const stride = profile.strideLegs * legLen;

  // Ground plane height measured along `up` (lowest foot / toe joint, minus a small sole).
  const footJointH = Math.min(along(P(rig.left.foot), up), along(P(rig.right.foot), up));
  const toeJointH = rig.left.toe ? along(P(rig.left.toe), up) : footJointH * 0.25;
  const groundH = Math.max(0, toeJointH - (footJointH - toeJointH) * 0.25);

  // --- Per-frame pose solve ---------------------------------------------------------------
  const C = new Map<THREE.Object3D, THREE.Quaternion>();
  const animPos = new Map<THREE.Object3D, THREE.Vector3>();

  const getC = (b: THREE.Object3D): THREE.Quaternion => C.get(b) ?? IDENTITY;

  /** Forward-kinematics position of `bone` given C of its ancestors (from hips down). */
  const fkPos = (bone: THREE.Object3D): THREE.Vector3 => {
    const cached = animPos.get(bone);
    if (cached) return cached;
    const parent = bone.parent!;
    const pp = fkPos(parent);
    const offset = new THREE.Vector3().subVectors(P(bone), P(parent)).applyQuaternion(getC(parent));
    const pos = pp.clone().add(offset);
    animPos.set(bone, pos);
    return pos;
  };

  const legState = (side: 1 | -1, u: number): LegSolveResult => {
    const bones = side === 1 ? rig.left : rig.right;
    const beta = profile.stanceFraction;
    const restAnkle = P(bones.foot);
    const restToe = bones.toe ? P(bones.toe) : restAnkle.clone().addScaledVector(fwd, legLen * 0.15);
    const footLen = Math.max(0.05 * legLen, along(_v.subVectors(restToe, restAnkle), fwd));

    // Rest-relative pivot offsets (from the ankle) for heel and ball contacts.
    const ankleH = along(restAnkle, up) - groundH;
    const heelOff = new THREE.Vector3().addScaledVector(up, -ankleH).addScaledVector(fwd, -footLen * 0.42);
    const ballOff = new THREE.Vector3()
      .addScaledVector(up, -ankleH)
      .addScaledVector(fwd, along(_v.subVectors(restToe, restAnkle), fwd));

    const lateral = along(_v.subVectors(restAnkle, hipsPos), left) * profile.footWidthScale;
    const baseFlat = (anchor: number) =>
      new THREE.Vector3()
        .copy(hipsPos)
        .addScaledVector(up, -along(hipsPos, up) + along(restAnkle, up))
        .addScaledVector(left, lateral)
        .addScaledVector(fwd, anchor);

    const stanceAnchor = (uu: number) => profile.footAnchorOffset * legLen - (uu - beta / 2) * stride;

    const pitchAt = (uu: number) => {
      const st = uu / beta;
      if (st <= profile.heelRockerEnd) {
        return profile.heelStrikePitch * (1 - smoothstep01(st / profile.heelRockerEnd));
      }
      if (st < profile.heelOffStart) return 0;
      const k = (st - profile.heelOffStart) / (1 - profile.heelOffStart);
      return -profile.toeOffPitch * k * k;
    };

    const stanceAnkle = (uu: number, pitch: number) => {
      const flat = baseFlat(stanceAnchor(uu));
      const pivotOff = pitch >= 0 ? heelOff : ballOff;
      const pivot = flat.clone().add(pivotOff);
      const rel = pivotOff.clone().negate().applyQuaternion(pitchQ(-pitch));
      return pivot.add(rel);
    };

    if (u < beta) {
      const pitch = pitchAt(u);
      const ankle = stanceAnkle(u, pitch);
      return { footPitch: pitch, toePitch: Math.max(0, pitch), ankle };
    }

    // Swing: Hermite from toe-off to the next heel strike, with an early-swing lift peak.
    const s = (u - beta) / (1 - beta);
    const a0 = stanceAnkle(beta, -profile.toeOffPitch);
    const a1 = stanceAnkle(0, profile.heelStrikePitch);
    const stanceVel = -stride * (1 - beta) * 0.5;
    const z0 = along(a0, fwd);
    const z1 = along(a1, fwd);
    const z = hermite(z0, z1, stanceVel, stanceVel, s);
    const h0 = along(a0, up);
    const h1 = along(a1, up);
    const lift = Math.sin(Math.PI * Math.pow(s, 0.72)) * profile.swingLift * legLen;
    const h = h0 + (h1 - h0) * smoothstep01(s) + lift;
    const x = along(a0, left) + (along(a1, left) - along(a0, left)) * smoothstep01(s);
    const ankle = new THREE.Vector3()
      .addScaledVector(fwd, z)
      .addScaledVector(up, h)
      .addScaledVector(left, x);
    const footPitch = smoothKeys(
      [
        [0, -profile.toeOffPitch],
        [0.32, -profile.toeOffPitch * 0.3],
        [0.72, profile.heelStrikePitch * 0.35],
        [1, profile.heelStrikePitch],
      ],
      s
    );
    const toePitch = footPitch < 0 ? footPitch * smoothstep01(s / 0.35) : footPitch;
    return { footPitch, toePitch, ankle };
  };

  let maxLegExtension = 0;
  let maxLegExtensionAt = 0;

  const solveLeg = (side: 1 | -1, u: number, pelvisYaw: number) => {
    const bones = side === 1 ? rig.left : rig.right;
    const { footPitch, toePitch, ankle } = legState(side, u);
    const hip = fkPos(bones.thigh);
    const parentC = getC(bones.thigh.parent!);

    const d = new THREE.Vector3().subVectors(ankle, hip);
    let dist = d.length();
    const reach = (thighLen + calfLen) * 0.9985;
    const extension = dist / (thighLen + calfLen);
    if (extension > maxLegExtension) {
      maxLegExtension = extension;
      maxLegExtensionAt = u;
    }
    dist = THREE.MathUtils.clamp(dist, Math.abs(thighLen - calfLen) + 1e-4, reach);
    const dHat = d.normalize();

    // Knee points forward (following pelvis yaw + toe-out) and slightly outward.
    const pole = fwd
      .clone()
      .applyQuaternion(yawQ(pelvisYaw * 0.6 + side * profile.toeOutYaw * 0.5))
      .addScaledVector(left, side * 0.08);
    pole.addScaledVector(dHat, -pole.dot(dHat)).normalize();

    const a = (thighLen * thighLen - calfLen * calfLen + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, thighLen * thighLen - a * a));
    const knee = hip.clone().addScaledVector(dHat, a).addScaledVector(pole, h);
    const target = hip.clone().addScaledVector(dHat, dist);

    const restThighDir = new THREE.Vector3().subVectors(P(bones.calf), P(bones.thigh)).normalize();
    const restCalfDir = new THREE.Vector3().subVectors(P(bones.foot), P(bones.calf)).normalize();

    const thighFrom = restThighDir.clone().applyQuaternion(parentC);
    const thighTo = new THREE.Vector3().subVectors(knee, hip).normalize();
    const cThigh = new THREE.Quaternion().setFromUnitVectors(thighFrom, thighTo).multiply(parentC);
    C.set(bones.thigh, cThigh);

    const calfFrom = restCalfDir.clone().applyQuaternion(cThigh);
    const calfTo = new THREE.Vector3().subVectors(target, knee).normalize();
    const cCalf = new THREE.Quaternion().setFromUnitVectors(calfFrom, calfTo).multiply(cThigh);
    C.set(bones.calf, cCalf);

    const footYaw = yawQ(side * profile.toeOutYaw + pelvisYaw * 0.25);
    C.set(bones.foot, footYaw.clone().multiply(pitchQ(-footPitch)));
    if (bones.toe) C.set(bones.toe, footYaw.clone().multiply(pitchQ(-toePitch)));
  };

  // Arm rest geometry for adduction toward the body.
  const armAdduct = (side: 1 | -1) => {
    const bones = side === 1 ? rig.left : rig.right;
    const dir = new THREE.Vector3().subVectors(P(bones.forearm), P(bones.upperarm)).normalize();
    const out = along(dir, left) * side;
    const down = -along(dir, up);
    const restAngle = Math.atan2(out, down);
    return -side * (restAngle - profile.armHang);
  };
  const adductL = armAdduct(1);
  const adductR = armAdduct(-1);

  // Elbow and wrist hinges in rest space: across each bone, square to `fwd`, so flexing folds the
  // forearm forward in the arm's own plane. Flexing about the body's left axis instead splayed the
  // forearms of an A-posed rig out sideways ("chicken wings" seen from behind).
  const armHinges = (side: 1 | -1) => {
    const bones = side === 1 ? rig.left : rig.right;
    const upperDir = new THREE.Vector3().subVectors(P(bones.forearm), P(bones.upperarm)).normalize();
    const foreDir = new THREE.Vector3().subVectors(P(bones.hand), P(bones.forearm)).normalize();
    const elbow = new THREE.Vector3().crossVectors(upperDir, fwd).normalize();
    const wrist = new THREE.Vector3().crossVectors(foreDir, fwd).normalize();
    // Inward (internal) rotation about the upper arm turns its forward side toward the midline.
    const probe = fwd.clone().applyQuaternion(axisAngle(upperDir, 0.1));
    const inwardSign = probe.dot(left) * -side >= 0 ? 1 : -1;
    return { upperDir, elbow, wrist, inwardSign };
  };
  const hingesL = armHinges(1);
  const hingesR = armHinges(-1);

  // Finger curl axes (across the palm) and curl direction toward the palm.
  const fingerCurlSetup = (side: 1 | -1) => {
    const bones = side === 1 ? rig.left : rig.right;
    if (bones.fingers.length < 2) return null;
    const first = bones.fingers[0][0];
    const last = bones.fingers[bones.fingers.length - 1][0];
    const across = new THREE.Vector3().subVectors(P(first), P(last));
    const fingerDir = new THREE.Vector3()
      .subVectors(P(bones.fingers[0][1] ?? first), P(bones.hand))
      .normalize();
    across.addScaledVector(fingerDir, -across.dot(fingerDir));
    if (across.lengthSq() < 1e-10) return null;
    across.normalize();
    const towardMidline = left.clone().multiplyScalar(-side);
    const motion = new THREE.Vector3().crossVectors(across, fingerDir);
    const sign = motion.dot(towardMidline) >= 0 ? 1 : -1;
    return { axis: across, sign };
  };
  const curlL = fingerCurlSetup(1);
  const curlR = fingerCurlSetup(-1);

  const solveArm = (side: 1 | -1, p: number, thoraxYaw: number) => {
    const bones = side === 1 ? rig.left : rig.right;
    // Left arm swings forward while the right leg is forward (p = 0.5).
    const armPhase = 2 * Math.PI * (p - profile.armLag);
    const swingWave = -side * Math.cos(armPhase);
    const swing = profile.armSwing * swingWave + profile.armSwingForwardBias;
    const forwardness = Math.max(0, swingWave);

    // Clavicles ride the thorax (inherited); the arm itself hangs like a pendulum in model space,
    // keeping a little of the chest twist and arcing slightly toward the midline when forward.
    const adduct = side === 1 ? adductL : adductR;
    const hinges = side === 1 ? hingesL : hingesR;
    const cUpper = yawQ(thoraxYaw * 0.4 - side * forwardness * 0.12)
      .multiply(pitchQ(-swing))
      .multiply(rollQ(adduct))
      .multiply(axisAngle(hinges.upperDir, hinges.inwardSign * profile.armInward));
    C.set(bones.upperarm, cUpper);

    const flex = profile.elbowFlex + profile.elbowFlexSwing * forwardness;
    const cFore = cUpper.clone().multiply(axisAngle(hinges.elbow, flex));
    C.set(bones.forearm, cFore);

    // Wrist trails the swing a little (follow-through).
    const wrist = profile.wristFlex * (1 + 0.6 * side * Math.sin(armPhase));
    const cHand = cFore.clone().multiply(axisAngle(hinges.wrist, wrist));
    C.set(bones.hand, cHand);

    const curl = side === 1 ? curlL : curlR;
    if (curl) {
      for (const chain of bones.fingers) {
        let parentC = cHand;
        chain.forEach((bone, idx) => {
          const amount = profile.fingerCurl * (idx === 0 ? 0.55 : idx === 1 ? 1 : 0.8);
          const c = parentC.clone().multiply(axisAngle(curl.axis, curl.sign * amount));
          C.set(bone, c);
          parentC = c;
        });
      }
      if (bones.thumb) {
        let parentC = cHand;
        bones.thumb.forEach((bone, idx) => {
          const amount = profile.fingerCurl * (idx === 0 ? 0.15 : 0.35);
          const c = parentC.clone().multiply(axisAngle(curl.axis, curl.sign * amount));
          C.set(bone, c);
          parentC = c;
        });
      }
    }
  };

  const hipsParent = rig.hips.parent!;
  const hipsParentInv = new THREE.Matrix4();
  {
    tmpM.multiplyMatrices(rootInv, hipsParent.matrixWorld);
    hipsParentInv.copy(tmpM).invert();
  }

  const frameCount = Math.max(8, Math.round(profile.cycleDuration * fps));
  const times: number[] = [];
  const quatValues = new Map<THREE.Bone, number[]>();
  const hipPosValues: number[] = [];
  const prevLocal = new Map<THREE.Bone, THREE.Quaternion>();
  const maxDeviation = new Map<THREE.Bone, number>();

  for (let i = 0; i <= frameCount; i++) {
    const p = i === frameCount ? 0 : i / frameCount;
    times.push((i / frameCount) * profile.cycleDuration);

    C.clear();
    animPos.clear();

    // Pelvis motion.
    const bobPhase = profile.bobHighAtMidstance
      ? Math.cos(4 * Math.PI * (p - profile.stanceFraction / 2))
      : -Math.cos(4 * Math.PI * (p - profile.stanceFraction / 2));
    const hipY = -profile.pelvisDrop * legLen + profile.pelvisBob * legLen * bobPhase;
    const hipX = profile.pelvisSway * legLen * Math.cos(2 * Math.PI * (p - profile.stanceFraction / 2));
    const pelvisYaw = -profile.pelvisYaw * Math.cos(2 * Math.PI * p);
    const pelvisRoll = profile.pelvisList * Math.cos(2 * Math.PI * (p - 0.15));
    const cHips = yawQ(pelvisYaw).multiply(rollQ(pelvisRoll)).multiply(pitchQ(profile.pelvisTilt));
    C.set(rig.hips, cHips);
    const hipsAnimPos = hipsPos.clone().addScaledVector(up, hipY).addScaledVector(left, hipX);
    animPos.set(rig.hips, hipsAnimPos);

    // Spine counter-rotation, lean and level shoulders.
    const thoraxYaw = profile.thoraxYaw * Math.cos(2 * Math.PI * p);
    const thoraxC = yawQ(thoraxYaw)
      .multiply(pitchQ(profile.spineLean))
      .multiply(rollQ(-pelvisRoll * 0.25));
    rig.spine.forEach((bone, idx) => {
      const t = (idx + 1) / rig.spine.length;
      C.set(bone, cHips.clone().slerp(thoraxC, t));
    });
    const headC = yawQ(thoraxYaw * 0.15).multiply(pitchQ(profile.headPitch));
    rig.neck.forEach((bone, idx) => {
      const t = (idx + 1) / (rig.neck.length + 1);
      C.set(bone, thoraxC.clone().slerp(headC, t));
    });
    C.set(rig.head, headC);

    // Propagate rigid-follow C to every bone that has no explicit value yet (parent-first).
    const ensure = (b: THREE.Bone) => {
      if (!C.has(b) && b !== rig.hips) C.set(b, getC(b.parent!).clone());
    };

    // Legs (need FK positions of the thigh joints, which depend on hips/pelvis C only).
    allBones.forEach((b) => {
      if (isAncestor(b, rig.left.thigh) || isAncestor(b, rig.right.thigh)) ensure(b);
    });
    solveLeg(1, wrap01(p), pelvisYaw);
    solveLeg(-1, wrap01(p + 0.5), pelvisYaw);

    // Arms.
    allBones.forEach((b) => {
      if (isAncestor(b, rig.left.upperarm) || isAncestor(b, rig.right.upperarm)) ensure(b);
    });
    solveArm(1, p, thoraxYaw);
    solveArm(-1, p, thoraxYaw);

    allBones.forEach(ensure);

    // Convert model-space deltas into local quaternions.
    for (const b of allBones) {
      const r = restOf(b);
      const cSelf = getC(b);
      const cParent = b === rig.hips ? IDENTITY : getC(b.parent!);
      // local = Pw^-1 * Cp^-1 * C * Pw * qL
      const local = r.parentWorldQuat
        .clone()
        .invert()
        .multiply(cParent.clone().invert())
        .multiply(cSelf)
        .multiply(r.parentWorldQuat)
        .multiply(r.localQuat)
        .normalize();
      const prev = prevLocal.get(b);
      if (prev && prev.dot(local) < 0) {
        local.set(-local.x, -local.y, -local.z, -local.w);
      }
      prevLocal.set(b, local);
      let arr = quatValues.get(b);
      if (!arr) {
        arr = [];
        quatValues.set(b, arr);
      }
      arr.push(local.x, local.y, local.z, local.w);
      const dev = 1 - Math.abs(local.dot(r.localQuat));
      maxDeviation.set(b, Math.max(maxDeviation.get(b) ?? 0, dev));
    }

    const localHip = hipsAnimPos.clone().applyMatrix4(hipsParentInv);
    hipPosValues.push(localHip.x, localHip.y, localHip.z);
  }

  const tracks: THREE.KeyframeTrack[] = [];
  for (const [bone, values] of quatValues) {
    if ((maxDeviation.get(bone) ?? 0) < 1e-7) continue;
    // Make the loop seam use the same hemisphere as the first key.
    const n = values.length;
    const dot =
      values[0] * values[n - 4] + values[1] * values[n - 3] + values[2] * values[n - 2] + values[3] * values[n - 1];
    if (dot < 0) {
      for (let k = n - 4; k < n; k++) values[k] = -values[k];
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone.name}.quaternion`, times.slice(), values));
  }
  tracks.push(new THREE.VectorKeyframeTrack(`${rig.hips.name}.position`, times.slice(), hipPosValues));

  const clip = new THREE.AnimationClip(profile.name, profile.cycleDuration, tracks);
  clip.userData = {
    procedural: true,
    gaitKind: profile.kind,
    strideLength: stride,
    cycleDuration: profile.cycleDuration,
  };

  return { clip, strideLength: stride, maxLegExtension, maxLegExtensionAt };
}

const IDENTITY = new THREE.Quaternion();

export type SeatedPoseId = 'sit_cross' | 'sit_trance' | 'sit_desk' | 'sit_rest';

/** Sitting at a desk, in metres for somebody 1.72 m tall, seen from the seat: up, forward, to the side. */
const DESK_SEAT = { hip: 0.585, feet: [0.4, 0.13], keys: [0.815, 0.43, 0.105], armrest: [0.765, 0.14, 0.255] } as const;
const KEY_FINGERS = ['Index', 'Mid', 'Ring', 'Pinky'];

/** Which finger is down on a key at `t` seconds into the loop: two runs of typing with a pause after each. */
function keyDown(side: 1 | -1, finger: number, t: number): number {
  let down = 0;
  for (const [from, strokes] of [[0.35, 17], [3.5, 13]] as const) {
    for (let k = 0; k < strokes; k++) {
      const pick = Math.floor(gaitFract(Math.sin(k * 12.9898 + from * 78.233) * 43758.5453) * 8);
      if (pick !== finger + (side === 1 ? 0 : 4)) continue;
      const off = Math.abs(t - (from + k * 0.145 + (k > strokes / 2 ? 0.12 : 0)));
      down = Math.max(down, 1 - off / 0.085);
    }
  }
  return Math.max(0, down);
}
const gaitFract = (v: number) => v - Math.floor(v);

export interface SeatedPoseInfo {
  clip: THREE.AnimationClip;
  /** Seat height of the hip joint above the ground, in model units. */
  hipHeight: number;
  /** World (model-space) ankle and knee positions of the solved pose, for diagnostics. */
  leftAnkle: THREE.Vector3;
  rightAnkle: THREE.Vector3;
  leftKnee: THREE.Vector3;
  rightKnee: THREE.Vector3;
  groundHeight: number;
  legLength: number;
}

/**
 * Bakes a seated, looping pose for a humanoid rig: tailor sitting (legs crossed, knees out,
 * hands on the knees) or the same seat slumped in a trance (head down, hands limp in the lap);
 * in a chair, typing (`sit_desk`) or leaning back with the arms on the armrests (`sit_rest`).
 * The loop only breathes (thorax, clavicles, head sway), so the clip can be the base of an
 * NPC that never stands up. Same pose machinery as `bakeGaitClip`: model-space delta rotations
 * per bone, converted to local quaternions, plus a `Hip.position` track lowering the pelvis.
 */
export function bakePoseClip(
  modelRoot: THREE.Object3D,
  rig: HumanoidRig,
  pose: SeatedPoseId,
  fps = pose === 'sit_desk' ? 30 : 15
): SeatedPoseInfo {
  modelRoot.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(modelRoot.matrixWorld).invert();
  const allBones: THREE.Bone[] = [];
  rig.hips.traverse((o) => {
    if ((o as THREE.Bone).isBone) allBones.push(o as THREE.Bone);
  });

  const rest = new Map<THREE.Object3D, RestInfo>();
  const tmpM = new THREE.Matrix4();
  const tmpS = new THREE.Vector3();
  const restOf = (obj: THREE.Object3D): RestInfo => {
    let info = rest.get(obj);
    if (info) return info;
    tmpM.multiplyMatrices(rootInv, obj.matrixWorld);
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    tmpM.decompose(worldPos, worldQuat, tmpS);
    const parentWorldQuat = new THREE.Quaternion();
    if (obj.parent && obj.parent !== modelRoot) {
      tmpM.multiplyMatrices(rootInv, obj.parent.matrixWorld);
      tmpM.decompose(_v, parentWorldQuat, tmpS);
    }
    info = { worldPos, worldQuat, parentWorldQuat, localQuat: obj.quaternion.clone() };
    rest.set(obj, info);
    return info;
  };
  for (const b of allBones) restOf(b);
  const P = (b: THREE.Object3D) => restOf(b).worldPos;

  const hipsPos = P(rig.hips);
  const up = snapToAxis(new THREE.Vector3().subVectors(P(rig.head), hipsPos).normalize());
  const left = new THREE.Vector3().subVectors(P(rig.left.thigh), P(rig.right.thigh));
  left.addScaledVector(up, -left.dot(up)).normalize();
  const fwd = new THREE.Vector3().crossVectors(left, up).normalize();
  const yawQ = (a: number) => axisAngle(up, a);
  const pitchQ = (a: number) => axisAngle(left, a);
  const rollQ = (a: number) => axisAngle(fwd, a);
  const along = (v: THREE.Vector3, axis: THREE.Vector3) => v.dot(axis);

  const thighLen = P(rig.left.calf).distanceTo(P(rig.left.thigh));
  const calfLen = P(rig.left.foot).distanceTo(P(rig.left.calf));
  const legLen = thighLen + calfLen;
  const footJointH = Math.min(along(P(rig.left.foot), up), along(P(rig.right.foot), up));
  const toeJointH = rig.left.toe ? along(P(rig.left.toe), up) : footJointH * 0.25;
  const groundH = Math.max(0, toeJointH - (footJointH - toeJointH) * 0.25);

  const trance = pose === 'sit_trance';
  const typing = pose === 'sit_desk';
  const chair = typing || pose === 'sit_rest';
  const duration = trance || chair ? 6 : 4;
  const metre = along(hipsPos, up) / 0.956;
  // Hip joint ~0.22 leg lengths above the seat: buttocks + pelvis depth of a seated adult.
  const seatHipH = chair ? DESK_SEAT.hip * metre : groundH + 0.22 * legLen;
  const hipsDrop = seatHipH - along(hipsPos, up);
  const hipsAnimPos = hipsPos.clone().addScaledVector(up, hipsDrop).addScaledVector(fwd, chair ? 0 : -0.04 * legLen);

  const C = new Map<THREE.Object3D, THREE.Quaternion>();
  const animPos = new Map<THREE.Object3D, THREE.Vector3>();
  const getC = (b: THREE.Object3D): THREE.Quaternion => C.get(b) ?? IDENTITY;
  const fkPos = (bone: THREE.Object3D): THREE.Vector3 => {
    const cached = animPos.get(bone);
    if (cached) return cached;
    const parent = bone.parent!;
    const pp = fkPos(parent);
    const offset = new THREE.Vector3().subVectors(P(bone), P(parent)).applyQuaternion(getC(parent));
    const pos = pp.clone().add(offset);
    animPos.set(bone, pos);
    return pos;
  };

  /** Two-bone IK in model space: sets C for `upper` and `lower` so `end` reaches `target`. */
  const solveTwoBone = (
    upper: THREE.Bone,
    lower: THREE.Bone,
    end: THREE.Bone,
    target: THREE.Vector3,
    poleHint: THREE.Vector3
  ): THREE.Vector3 => {
    const l1 = P(lower).distanceTo(P(upper));
    const l2 = P(end).distanceTo(P(lower));
    const root = fkPos(upper);
    const parentC = getC(upper.parent!);
    const d = new THREE.Vector3().subVectors(target, root);
    const dist = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * 0.998);
    const dHat = d.normalize();
    const pole = poleHint.clone().addScaledVector(dHat, -poleHint.dot(dHat)).normalize();
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const mid = root.clone().addScaledVector(dHat, a).addScaledVector(pole, h);
    const tip = root.clone().addScaledVector(dHat, dist);
    const restUpper = new THREE.Vector3().subVectors(P(lower), P(upper)).normalize().applyQuaternion(parentC);
    const cUpper = new THREE.Quaternion()
      .setFromUnitVectors(restUpper, new THREE.Vector3().subVectors(mid, root).normalize())
      .multiply(parentC);
    C.set(upper, cUpper);
    const restLower = new THREE.Vector3().subVectors(P(end), P(lower)).normalize().applyQuaternion(cUpper);
    const cLower = new THREE.Quaternion()
      .setFromUnitVectors(restLower, new THREE.Vector3().subVectors(tip, mid).normalize())
      .multiply(cUpper);
    C.set(lower, cLower);
    return mid;
  };

  const ensure = (b: THREE.Bone) => {
    if (!C.has(b) && b !== rig.hips) C.set(b, getC(b.parent!).clone());
  };

  const hipsParentInv = new THREE.Matrix4();
  tmpM.multiplyMatrices(rootInv, rig.hips.parent!.matrixWorld);
  hipsParentInv.copy(tmpM).invert();

  const frameCount = Math.max(8, Math.round(duration * fps));
  const times: number[] = [];
  const quatValues = new Map<THREE.Bone, number[]>();
  const hipPosValues: number[] = [];
  const prevLocal = new Map<THREE.Bone, THREE.Quaternion>();
  const knees = { left: new THREE.Vector3(), right: new THREE.Vector3() };
  const ankles = { left: new THREE.Vector3(), right: new THREE.Vector3() };

  for (let i = 0; i <= frameCount; i++) {
    const p = i === frameCount ? 0 : i / frameCount;
    times.push((i / frameCount) * duration);
    C.clear();
    animPos.clear();

    const breath = Math.sin(2 * Math.PI * p);
    // Pelvis rolled slightly back on the seat; the slouch itself lives in the spine so seated
    // gesture composites (which replace the spine) still sit upright on a level pelvis.
    const cHips = pitchQ((typing ? 4 : chair ? -8 : -5) * DEG);
    C.set(rig.hips, cHips);
    animPos.set(rig.hips, hipsAnimPos);

    const slouch = (trance ? 20 : typing ? 14 : chair ? -9 : 11) * DEG;
    const thoraxC = pitchQ(slouch + breath * (trance ? 0.8 : 1.3) * DEG).multiply(
      yawQ(Math.sin(2 * Math.PI * p + 0.6) * (trance ? 0.5 : 1.5) * DEG)
    );
    rig.spine.forEach((bone, idx) => {
      C.set(bone, cHips.clone().slerp(thoraxC, (idx + 1) / rig.spine.length));
    });
    const headC = trance
      ? thoraxC.clone().multiply(pitchQ(32 * DEG + breath * 1.2 * DEG)).multiply(rollQ(9 * DEG))
      : thoraxC
          .clone()
          .multiply(pitchQ((typing ? -9 : chair ? 9 : -6) * DEG))
          // At the desk the eyes go from screen to screen
          .multiply(yawQ((typing ? Math.sin(2 * Math.PI * p) * 9 + Math.sin(4 * Math.PI * p + 1) * 5 : Math.sin(2 * Math.PI * p) * 4) * DEG));
    rig.neck.forEach((bone, idx) => {
      C.set(bone, thoraxC.clone().slerp(headC, (idx + 1) / (rig.neck.length + 1)));
    });
    C.set(rig.head, headC);

    // Legs: ankles crossed in front of the pelvis, each foot under the opposite knee.
    allBones.forEach((b) => {
      if (isAncestor(b, rig.left.thigh) || isAncestor(b, rig.right.thigh)) ensure(b);
    });
    for (const side of [1, -1] as const) {
      const bones = side === 1 ? rig.left : rig.right;
      const restAnkleH = along(P(bones.foot), up) - groundH;
      if (chair) {
        const foot = hipsAnimPos.clone()
          .addScaledVector(up, along(P(bones.foot), up) - along(hipsAnimPos, up))
          .addScaledVector(fwd, (DESK_SEAT.feet[0] + (side === 1 ? 0 : -0.07)) * metre)
          .addScaledVector(left, side * DESK_SEAT.feet[1] * metre);
        const ahead = fwd.clone().addScaledVector(up, 0.9).addScaledVector(left, side * 0.1);
        const kneeAt = solveTwoBone(bones.thigh, bones.calf, bones.foot, foot, ahead);
        (side === 1 ? knees.left : knees.right).copy(kneeAt);
        (side === 1 ? ankles.left : ankles.right).copy(foot);
        C.set(bones.foot, yawQ(side * 6 * DEG));
        if (bones.toe) C.set(bones.toe, yawQ(side * 6 * DEG));
        continue;
      }
      const target = hipsAnimPos
        .clone()
        .addScaledVector(up, -along(hipsAnimPos, up) + groundH + restAnkleH * 0.75 + (side === 1 ? 0 : 0.04 * legLen))
        .addScaledVector(fwd, (side === 1 ? 0.4 : 0.5) * legLen)
        .addScaledVector(left, -side * 0.17 * legLen);
      const pole = left.clone().multiplyScalar(side).addScaledVector(up, 0.35).addScaledVector(fwd, 0.25);
      const knee = solveTwoBone(bones.thigh, bones.calf, bones.foot, target, pole);
      (side === 1 ? knees.left : knees.right).copy(knee);
      (side === 1 ? ankles.left : ankles.right).copy(target);
      // Foot on its outer edge, toes pointing across to the other side.
      const footC = yawQ(-side * 72 * DEG).multiply(rollQ(-side * 55 * DEG));
      C.set(bones.foot, footC);
      if (bones.toe) C.set(bones.toe, footC.clone());
    }

    // Arms: hands on the knees (trance: limp in the lap), elbows back and out.
    allBones.forEach((b) => {
      if (isAncestor(b, rig.left.upperarm) || isAncestor(b, rig.right.upperarm)) ensure(b);
    });
    for (const side of [1, -1] as const) {
      const bones = side === 1 ? rig.left : rig.right;
      if (chair) {
        const [h, ahead, out] = typing ? DESK_SEAT.keys : DESK_SEAT.armrest;
        const drift = typing ? Math.sin(2 * Math.PI * p * 2 + side) * 0.012 : 0;
        const wristAt = hipsAnimPos.clone()
          .addScaledVector(up, h * metre - along(hipsAnimPos, up) + breath * 0.002 * metre)
          .addScaledVector(fwd, ahead * metre)
          .addScaledVector(left, (side * out + drift) * metre);
        const elbow = up.clone().multiplyScalar(-1).addScaledVector(left, side * (typing ? 0.45 : 0.2)).addScaledVector(fwd, -0.5);
        solveTwoBone(bones.upperarm, bones.forearm, bones.hand, wristAt, elbow);
        // Palms down, fingers ahead and a little inwards
        const handAt = yawQ(-side * (typing ? 82 : 96) * DEG).multiply(rollQ(-side * (typing ? 4 : 20) * DEG));
        handAt.premultiply(yawQ(-side * (typing ? 14 : 0) * DEG));
        C.set(bones.hand, handAt);
        bones.hand.traverse((b) => {
          const m = /(Thumb|Index|Mid|Ring|Pinky)([123])$/.exec(b.name);
          if (!m) return;
          const joint = Number(m[2]);
          const finger = KEY_FINGERS.indexOf(m[1]);
          const curl = finger < 0 ? joint * 6
            : joint * (typing ? 15 : 19) + (typing ? keyDown(side, finger, p * duration) * 11 : 0);
          C.set(b, handAt.clone().multiply(rollQ(-side * curl * DEG)));
        });
        continue;
      }
      const knee = side === 1 ? knees.left : knees.right;
      const wrist = trance
        ? hipsAnimPos
            .clone()
            .addScaledVector(fwd, 0.3 * legLen)
            .addScaledVector(left, side * 0.1 * legLen)
            .addScaledVector(up, 0.05 * legLen)
        : knee
            .clone()
            .addScaledVector(up, 0.09 * legLen)
            .addScaledVector(left, -side * 0.06 * legLen)
            .addScaledVector(fwd, -0.04 * legLen);
      wrist.addScaledVector(up, breath * 0.004 * legLen);
      const pole = fwd.clone().multiplyScalar(-0.6).addScaledVector(left, side * 0.8).addScaledVector(up, -0.2);
      solveTwoBone(bones.upperarm, bones.forearm, bones.hand, wrist, pole);
      const handC = getC(bones.forearm).clone().multiply(pitchQ(trance ? -10 * DEG : 18 * DEG));
      C.set(bones.hand, handC);
    }

    allBones.forEach(ensure);

    for (const b of allBones) {
      const r = restOf(b);
      const cSelf = getC(b);
      const cParent = b === rig.hips ? IDENTITY : getC(b.parent!);
      const local = r.parentWorldQuat
        .clone()
        .invert()
        .multiply(cParent.clone().invert())
        .multiply(cSelf)
        .multiply(r.parentWorldQuat)
        .multiply(r.localQuat)
        .normalize();
      const prev = prevLocal.get(b);
      if (prev && prev.dot(local) < 0) local.set(-local.x, -local.y, -local.z, -local.w);
      prevLocal.set(b, local);
      let arr = quatValues.get(b);
      if (!arr) {
        arr = [];
        quatValues.set(b, arr);
      }
      arr.push(local.x, local.y, local.z, local.w);
    }
    const localHip = hipsAnimPos.clone().applyMatrix4(hipsParentInv);
    hipPosValues.push(localHip.x, localHip.y, localHip.z);
  }

  const tracks: THREE.KeyframeTrack[] = [];
  for (const [bone, values] of quatValues) {
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone.name}.quaternion`, times.slice(), values));
  }
  tracks.push(new THREE.VectorKeyframeTrack(`${rig.hips.name}.position`, times.slice(), hipPosValues));
  const clip = new THREE.AnimationClip(pose, duration, tracks);
  clip.userData = { procedural: true, seatedPose: pose };
  return {
    clip,
    hipHeight: seatHipH - groundH,
    leftAnkle: ankles.left,
    rightAnkle: ankles.right,
    leftKnee: knees.left,
    rightKnee: knees.right,
    groundHeight: groundH,
    legLength: legLen,
  };
}

/**
 * Timing of a looping locomotion clip, measured by playing it on the rig: how far the body
 * travels per left+right cycle, how many cycles the clip holds and where the left foot is
 * furthest forward (used as the shared phase origin, so different clips stay foot-synced).
 */
export interface LocomotionCycleInfo {
  clipName: string;
  /** Model units travelled per full left+right cycle. */
  strideLength: number;
  /** Full cycles contained in the clip. */
  cycles: number;
  duration: number;
  /** Clip-time fraction (0..1 of the whole clip) at which the left foot is furthest forward. */
  leftForwardAt: number;
  /** Part of a cycle between the foot being furthest forward and touching down (footstep sound). */
  contactDelay: number;
  /** True when the stride came from root motion (authored clip), false when estimated from the feet. */
  fromRootMotion: boolean;
}

/**
 * Plays `clip` on `modelRoot` (bones must be in rest pose) and measures stride, cycle count and the
 * left-foot phase. The rig is restored to its rest pose afterwards.
 */
export function measureLocomotionClip(
  modelRoot: THREE.Object3D,
  rig: HumanoidRig,
  clip: THREE.AnimationClip,
  knownStride?: number
): LocomotionCycleInfo | null {
  if (clip.duration <= 0.05) return null;
  const saved: Array<[THREE.Object3D, THREE.Vector3, THREE.Quaternion, THREE.Vector3]> = [];
  modelRoot.traverse((o) => saved.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]));

  modelRoot.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(modelRoot.matrixWorld).invert();
  const pos = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(rootInv);
  const up = snapToAxis(new THREE.Vector3().subVectors(pos(rig.head), pos(rig.hips)).normalize());
  const left = new THREE.Vector3().subVectors(pos(rig.left.thigh), pos(rig.right.thigh));
  left.addScaledVector(up, -left.dot(up)).normalize();
  const bodyFwd = new THREE.Vector3().crossVectors(left, up).normalize();
  const legLen = pos(rig.left.calf).distanceTo(pos(rig.left.thigh)) + pos(rig.left.foot).distanceTo(pos(rig.left.calf));

  const mixer = new THREE.AnimationMixer(modelRoot);
  const action = mixer.clipAction(clip);
  action.play();
  const samples = Math.max(48, Math.round(clip.duration * 60));
  const hip: THREE.Vector3[] = [];
  const footL: THREE.Vector3[] = [];
  try {
    for (let k = 0; k <= samples; k++) {
      mixer.setTime((k / samples) * clip.duration * 0.99999);
      modelRoot.updateMatrixWorld(true);
      hip.push(pos(rig.hips));
      footL.push(pos(rig.left.foot));
    }
  } finally {
    action.stop();
    mixer.uncacheRoot(modelRoot);
    for (const [o, p, q, sc] of saved) {
      o.position.copy(p);
      o.quaternion.copy(q);
      o.scale.copy(sc);
    }
    modelRoot.updateMatrixWorld(true);
  }

  const travel = new THREE.Vector3().subVectors(hip[samples], hip[0]);
  travel.addScaledVector(up, -travel.dot(up));
  const fromRootMotion = travel.length() > legLen * 0.25 && travel.dot(bodyFwd) > 0;
  const fwd = fromRootMotion ? travel.clone().normalize() : bodyFwd;

  // Left foot's forward offset from the pelvis: one maximum per cycle.
  const sig = footL.map((f, k) => _v.subVectors(f, hip[k]).dot(fwd));
  const mean = sig.reduce((a, b) => a + b, 0) / sig.length;
  const range = Math.max(...sig) - Math.min(...sig);
  if (range < legLen * 0.05) return null;
  const hyst = range * 0.15;
  let cycles = 0;
  let armed = sig[0] < mean - hyst;
  for (const v of sig) {
    if (v < mean - hyst) armed = true;
    else if (armed && v > mean + hyst) {
      cycles++;
      armed = false;
    }
  }
  cycles = Math.max(1, cycles);
  const perCycle = Math.max(2, Math.floor(samples / cycles));
  let best = 0;
  for (let k = 1; k < perCycle; k++) if (sig[k] > sig[best]) best = k;

  // Touchdown: the ankle comes down to within a little of its lowest point.
  const heights = footL.map((f) => f.dot(up));
  const floor = Math.min(...heights) + legLen * 0.03;
  let contact = 0;
  while (contact < perCycle / 2 && heights[(best + contact) % samples] > floor) contact++;

  const strideLength = fromRootMotion
    ? travel.length() / cycles
    : knownStride ?? range / 0.62;
  return {
    clipName: clip.name,
    strideLength,
    cycles,
    duration: clip.duration,
    leftForwardAt: best / samples,
    contactDelay: contact / perCycle,
    fromRootMotion,
  };
}

export interface ProceduralGaitSet {
  walk: GaitClipInfo;
  jog: GaitClipInfo;
  /** Phase timing of the baked clips (same phase origin as authored clips). */
  walkCycle: LocomotionCycleInfo | null;
  jogCycle: LocomotionCycleInfo | null;
  /**
   * The model's own walk clip (mocap / authored), measured. When present it replaces the
   * procedural walk: real motion capture reads far less mechanical than an IK-baked cycle.
   */
  authoredWalk: LocomotionCycleInfo | null;
  /** The walk baked from that mocap (see livingWalk.ts), measured, and the same with short steps. */
  livingWalk: LocomotionCycleInfo | null;
  livingEasyWalk: LocomotionCycleInfo | null;
  /** The run baked from a mocap sprint (see livingRun.ts), measured. Replaces the procedural jog. */
  authoredRun: LocomotionCycleInfo | null;
  /** The same run with short steps, for speeds between the walk and the run. */
  authoredEasyRun: LocomotionCycleInfo | null;
}

/** Finds an authored in-place-able walk clip in a model's animation list. */
export function findAuthoredWalkClip(clips: readonly THREE.AnimationClip[]): THREE.AnimationClip | null {
  return clips.find((c) => /(^|[^a-z])walk([^a-z]|$)/i.test(c.name) && !/run|jog|sprint/i.test(c.name)) ?? null;
}

/**
 * Builds the UE5-style walk + jog cycles for a humanoid rig, or null when the rig is not humanoid.
 * `clips` are the model's own animations; an authored walk among them is measured and preferred.
 */
export function buildProceduralGaitSet(
  modelRoot: THREE.Object3D,
  clips: readonly THREE.AnimationClip[] = []
): ProceduralGaitSet | null {
  const rig = resolveHumanoidRig(modelRoot);
  if (!rig) return null;
  const walk = bakeGaitClip(modelRoot, rig, UE5_WALK_PROFILE);
  const jog = bakeGaitClip(modelRoot, rig, UE5_JOG_PROFILE);
  return {
    walk,
    jog,
    walkCycle: measureLocomotionClip(modelRoot, rig, walk.clip, walk.strideLength),
    jogCycle: measureLocomotionClip(modelRoot, rig, jog.clip, jog.strideLength),
    authoredWalk: measureAuthoredWalk(modelRoot, rig, clips, walk.strideLength),
    livingWalk: null,
    livingEasyWalk: null,
    authoredRun: null,
    authoredEasyRun: null,
  };
}

function measureAuthoredWalk(
  modelRoot: THREE.Object3D,
  rig: HumanoidRig,
  clips: readonly THREE.AnimationClip[],
  bakedWalkStride: number
): LocomotionCycleInfo | null {
  const authoredClip = findAuthoredWalkClip(clips);
  if (!authoredClip) return null;
  const m = measureLocomotionClip(modelRoot, rig, authoredClip);
  // Only trust clips that really travel forward with a sensible stride (0.8–2.6 leg lengths).
  const legLen = bakedWalkStride / UE5_WALK_PROFILE.strideLegs;
  return m && m.fromRootMotion && m.strideLength > legLen * 0.8 && m.strideLength < legLen * 2.6 ? m : null;
}

/**
 * Re-checks a gait set for a mocap walk once clips were grafted onto the model after its gait was
 * baked (a model shipped without `walk` that borrows one from a model with the same rig).
 * Returns true when the set now uses the authored walk.
 */
export function refreshAuthoredWalk(
  gait: ProceduralGaitSet,
  modelRoot: THREE.Object3D,
  clips: readonly THREE.AnimationClip[]
): boolean {
  if (gait.authoredWalk) return false;
  const rig = resolveHumanoidRig(modelRoot);
  if (!rig) return false;
  gait.authoredWalk = measureAuthoredWalk(modelRoot, rig, clips, gait.walk.strideLength);
  return gait.authoredWalk !== null;
}

/**
 * Splices a gesture onto a seated pose: the spine subtree (torso, arms, neck, head) plays the
 * gesture, everything else (pelvis, legs, `Hip.position`) holds the pose's first frame for the
 * whole gesture. A plain crossfade cannot do this: bones the gesture animates would pull the
 * legs back to the standing bind pose.
 */
export function composeUpperBodyClip(
  gesture: THREE.AnimationClip,
  basePose: THREE.AnimationClip,
  rig: HumanoidRig,
  name: string
): THREE.AnimationClip {
  const upper = new Set<string>();
  const torsoRoot = rig.spine[0] ?? rig.neck[0] ?? rig.head;
  torsoRoot.traverse((o) => {
    if (!o.name) return;
    upper.add(o.name);
    upper.add(THREE.PropertyBinding.sanitizeNodeName(o.name));
  });
  const nodeOf = (track: THREE.KeyframeTrack) => {
    const node = THREE.PropertyBinding.parseTrackName(track.name).nodeName;
    return node.includes('/') ? node.slice(node.lastIndexOf('/') + 1) : node;
  };
  const duration = Math.max(gesture.duration, 1e-3);
  const tracks: THREE.KeyframeTrack[] = [];
  const covered = new Set<string>();
  for (const track of gesture.tracks) {
    const node = nodeOf(track);
    if (!upper.has(node) || track.name.endsWith('.position') || track.name.endsWith('.scale')) continue;
    tracks.push(track.clone());
    covered.add(track.name);
  }
  for (const track of basePose.tracks) {
    if (covered.has(track.name)) continue;
    const size = track.getValueSize();
    const first = Array.from(track.values.slice(0, size));
    const TrackType = track.constructor as new (
      name: string,
      times: number[],
      values: number[]
    ) => THREE.KeyframeTrack;
    tracks.push(new TrackType(track.name, [0, duration], [...first, ...first]));
  }
  const clip = new THREE.AnimationClip(name, duration, tracks);
  clip.userData = { procedural: true, seatedGesture: gesture.name };
  return clip;
}
