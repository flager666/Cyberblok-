import * as THREE from 'three';

/**
 * Procedural posing for WITEK-OMEGA's rigged mech. Tripo's bones carry arbitrary local axes, so every
 * move is given as a turn about an axis of the model itself (X = the mech's left, Y = up, Z =
 * forward) and converted to the bone's parent frame. Each frame: reset to the rest pose, let the
 * walk clip (if any) write its pose, then layer these turns on top with `applyMechPose`.
 */

export const MECH_BONES = [
  'Hip',
  'Pelvis',
  'Waist',
  'Spine01',
  'Spine02',
  'NeckTwist01',
  'Head',
  'L_Clavicle',
  'R_Clavicle',
  'L_Upperarm',
  'R_Upperarm',
  'L_Forearm',
  'R_Forearm',
  'L_Hand',
  'R_Hand',
  'L_Thigh',
  'R_Thigh',
  'L_Calf',
  'R_Calf',
  'L_Foot',
  'R_Foot',
] as const;
export type MechBoneName = (typeof MECH_BONES)[number];

export const MODEL_X = new THREE.Vector3(1, 0, 0);
export const MODEL_Y = new THREE.Vector3(0, 1, 0);
export const MODEL_Z = new THREE.Vector3(0, 0, 1);

interface RigBone {
  bone: THREE.Object3D;
  rest: THREE.Quaternion;
  restPos: THREE.Vector3;
  /** inverse of the parent's rest orientation in model space: model axis → parent-local axis */
  parentInv: THREE.Quaternion;
  /** the bone's own rest orientation and position in model space */
  restModelQ: THREE.Quaternion;
  restModelPos: THREE.Vector3;
}

export interface MechRig {
  root: THREE.Object3D;
  bones: Map<string, RigBone>;
}

/**
 * Finds the named bones under `root` (the model's own root, in its export pose) and remembers their
 * rest orientations. Missing bones are skipped: every call on them is a no-op.
 */
export function createMechRig(root: THREE.Object3D, names: readonly string[] = MECH_BONES): MechRig {
  root.updateMatrixWorld(true);
  const rootInv = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const rootMatInv = root.matrixWorld.clone().invert();
  const bones = new Map<string, RigBone>();
  const wanted = new Set(names);
  root.traverse((obj) => {
    if (!wanted.has(obj.name) || bones.has(obj.name)) return;
    const parentQ = obj.parent ? obj.parent.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion();
    const parentModel = rootInv.clone().multiply(parentQ);
    bones.set(obj.name, {
      bone: obj,
      rest: obj.quaternion.clone(),
      restPos: obj.position.clone(),
      parentInv: parentModel.invert(),
      restModelQ: rootInv.clone().multiply(obj.getWorldQuaternion(new THREE.Quaternion())),
      restModelPos: obj.getWorldPosition(new THREE.Vector3()).applyMatrix4(rootMatInv),
    });
  });
  return { root, bones };
}

/** Puts every rigged bone back in its rest orientation and place. */
export function resetMechRig(rig: MechRig) {
  for (const b of rig.bones.values()) {
    b.bone.quaternion.copy(b.rest);
    b.bone.position.copy(b.restPos);
  }
}

const tmpAxis = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();

/** Turns a bone by `angle` about a model-space axis (on top of whatever pose it has now). */
export function turnBone(rig: MechRig, name: string, axis: THREE.Vector3, angle: number) {
  if (Math.abs(angle) < 1e-6) return;
  const b = rig.bones.get(name);
  if (!b) return;
  tmpAxis.copy(axis).applyQuaternion(b.parentInv).normalize();
  tmpQ.setFromAxisAngle(tmpAxis, angle);
  b.bone.quaternion.premultiply(tmpQ);
}

/**
 * Layered pose of the mech, all angles in radians. Signs follow the model's axes: a positive
 * `crouch` bends the knees, positive leg/arm swings move a limb forward (towards the player).
 */
export interface MechPose {
  /** sideways bend of the spine towards +X (the mech's left) */
  lean: number;
  /** turn of the upper body about the vertical */
  twist: number;
  /** 0..1 knees bent, hips back, back hunched */
  crouch: number;
  /** forward swing of each leg (+ = knee forward) */
  legL: number;
  legR: number;
  /** legs spread sideways (+ = feet apart) */
  legSpread: number;
  /** extra knee bend per leg (tucked legs mid-air, the trailing leg in a strafe) */
  kneeL: number;
  kneeR: number;
  /** forward swing of each arm (+ = hand forward) */
  armL: number;
  armR: number;
  /** arms raised out to the sides (+ = out) */
  armOut: number;
  /** elbow bend (+ = forearm up) */
  elbow: number;
  /** head turn (+ = towards +X) and nod (+ = chin down) */
  headYaw: number;
  headPitch: number;
  /** 0..1 cannon kick: the right shoulder and the chest snap back */
  recoil: number;
  /** -1..1 hit flinch, the sign picks the side */
  flinch: number;
}

export function neutralMechPose(): MechPose {
  return {
    lean: 0,
    twist: 0,
    crouch: 0,
    legL: 0,
    legR: 0,
    legSpread: 0,
    kneeL: 0,
    kneeR: 0,
    armL: 0,
    armR: 0,
    armOut: 0,
    elbow: 0,
    headYaw: 0,
    headPitch: 0,
    recoil: 0,
    flinch: 0,
  };
}

/** Eases `cur` towards `target` field by field (frame-rate independent, `rate` per second). */
export function blendMechPose(cur: MechPose, target: MechPose, rate: number, dt: number) {
  const k = 1 - Math.exp(-rate * dt);
  for (const key of Object.keys(cur) as (keyof MechPose)[]) {
    cur[key] += (target[key] - cur[key]) * k;
  }
}

/**
 * Layers `pose` on the rig's current bone orientations. With `legs` false the legs are left alone
 * (they are placed by `solveLegIK` instead) and the crouch only hunches the upper body.
 */
export function applyMechPose(rig: MechRig, pose: MechPose, legs = true) {
  const c = pose.crouch;
  if (legs) {
    // Thighs forward (knee up) and calves back for the crouch; − about X swings a limb forward.
    turnBone(rig, 'L_Thigh', MODEL_X, -(pose.legL + c * 0.75));
    turnBone(rig, 'R_Thigh', MODEL_X, -(pose.legR + c * 0.75));
    turnBone(rig, 'L_Thigh', MODEL_Z, pose.legSpread);
    turnBone(rig, 'R_Thigh', MODEL_Z, -pose.legSpread);
    turnBone(rig, 'L_Calf', MODEL_X, c * 1.3 + pose.kneeL);
    turnBone(rig, 'R_Calf', MODEL_X, c * 1.3 + pose.kneeR);
    turnBone(rig, 'L_Foot', MODEL_X, -c * 0.45);
    turnBone(rig, 'R_Foot', MODEL_X, -c * 0.45);
  }

  // Spine: hunch forward in the crouch, lean, twist, kick back from the cannon, flinch from hits.
  turnBone(rig, 'Waist', MODEL_X, c * 0.35 - pose.recoil * 0.12 - Math.abs(pose.flinch) * 0.15);
  turnBone(rig, 'Waist', MODEL_Z, -pose.lean * 0.5 + pose.flinch * 0.12);
  turnBone(rig, 'Spine01', MODEL_Z, -pose.lean * 0.5);
  turnBone(rig, 'Spine01', MODEL_Y, pose.twist * 0.6);
  turnBone(rig, 'Spine02', MODEL_Y, pose.twist * 0.4);
  turnBone(rig, 'Spine02', MODEL_X, c * 0.2 - pose.recoil * 0.25);

  // Arms: swing, raise to the sides, bend the elbows; the cannon kick lifts the right shoulder.
  turnBone(rig, 'L_Upperarm', MODEL_X, -pose.armL);
  turnBone(rig, 'R_Upperarm', MODEL_X, -pose.armR);
  turnBone(rig, 'L_Upperarm', MODEL_Z, pose.armOut);
  turnBone(rig, 'R_Upperarm', MODEL_Z, -pose.armOut);
  turnBone(rig, 'L_Forearm', MODEL_X, -pose.elbow);
  turnBone(rig, 'R_Forearm', MODEL_X, -pose.elbow);
  turnBone(rig, 'R_Clavicle', MODEL_X, pose.recoil * 0.35);

  // Head: tracks the player, ducks into the crouch.
  turnBone(rig, 'Head', MODEL_Y, pose.headYaw);
  turnBone(rig, 'Head', MODEL_X, pose.headPitch + c * 0.15);
}

// --- Placing the body and the feet in the model's own frame ---

const tmpM = new THREE.Matrix4();
const tmpV = new THREE.Vector3();
const rootQInv = new THREE.Quaternion();
const parentQ = new THREE.Quaternion();
const conj = new THREE.Quaternion();
const hipP = new THREE.Vector3();
const kneeP = new THREE.Vector3();
const ankleP = new THREE.Vector3();
const want = new THREE.Vector3();
const dirV = new THREE.Vector3();
const perpV = new THREE.Vector3();
const fromV = new THREE.Vector3();
const toV = new THREE.Vector3();
const footQ = new THREE.Quaternion();
const turnQ = new THREE.Quaternion();

/** World position of `obj` in the model's frame (matrices must be current). */
function modelPos(rig: MechRig, obj: THREE.Object3D, out: THREE.Vector3): THREE.Vector3 {
  return obj.getWorldPosition(out).applyMatrix4(tmpM.copy(rig.root.matrixWorld).invert());
}

/** Current orientation of `obj`'s parent in the model's frame. */
function parentModelQ(rig: MechRig, obj: THREE.Object3D, out: THREE.Quaternion): THREE.Quaternion {
  rig.root.getWorldQuaternion(rootQInv).invert();
  if (!obj.parent) return out.copy(rootQInv);
  return out.copy(rootQInv).multiply(obj.parent.getWorldQuaternion(parentQ));
}

/** Turns a bone by a rotation given in the model's frame, about the bone's own pivot. */
function rotateInModel(rig: MechRig, bone: THREE.Object3D, q: THREE.Quaternion) {
  parentModelQ(rig, bone, conj);
  // local' = P⁻¹ · q · P · local
  const p = conj.clone();
  conj.invert().multiply(q).multiply(p);
  bone.quaternion.premultiply(conj).normalize();
  bone.updateMatrixWorld(true);
}

/**
 * Moves a bone (the Hip, say: the whole body over the planted feet) by `offset` from its rest
 * place, both in the model's frame.
 */
export function setBoneModelOffset(rig: MechRig, name: string, offset: THREE.Vector3) {
  const b = rig.bones.get(name);
  if (!b || !b.bone.parent) return;
  const parent = b.bone.parent;
  rig.root.updateWorldMatrix(true, false);
  parent.updateWorldMatrix(true, false);
  tmpV.copy(b.restModelPos).add(offset).applyMatrix4(rig.root.matrixWorld);
  b.bone.position.copy(parent.worldToLocal(tmpV));
}

/**
 * Two-bone IK for one leg in the model's frame: bends the thigh and the calf so the ankle (the
 * foot bone) reaches `target`, the knee pointing along `pole`, then sets the foot flat at its rest
 * orientation turned by `pitch` (toes down +) about the model's X and `roll` about its Z.
 * Returns how far the target is from the leg's full reach (1 = fully stretched, clamped).
 */
export function solveLegIK(
  rig: MechRig,
  side: 'L' | 'R',
  target: THREE.Vector3,
  pole: THREE.Vector3,
  pitch = 0,
  roll = 0
): number {
  const thigh = rig.bones.get(`${side}_Thigh`);
  const calf = rig.bones.get(`${side}_Calf`);
  const foot = rig.bones.get(`${side}_Foot`);
  if (!thigh || !calf || !foot) return 0;
  thigh.bone.updateWorldMatrix(true, true);
  modelPos(rig, thigh.bone, hipP);
  modelPos(rig, calf.bone, kneeP);
  modelPos(rig, foot.bone, ankleP);
  const a = hipP.distanceTo(kneeP);
  const b = kneeP.distanceTo(ankleP);
  want.subVectors(target, hipP);
  let d = want.length();
  const minD = Math.abs(a - b) + 1e-4;
  const maxD = (a + b) * 0.9995;
  const reach = Math.min(1, d / (a + b));
  if (d < 1e-6) want.set(0, -1, 0);
  d = Math.max(minD, Math.min(maxD, d));
  dirV.copy(want).normalize();
  // knee: in the plane of the hip, the target and the pole, at the thigh's length from the hip
  const cosA = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  perpV.copy(pole).addScaledVector(dirV, -pole.dot(dirV));
  if (perpV.lengthSq() < 1e-8) perpV.subVectors(kneeP, hipP).addScaledVector(dirV, -kneeP.clone().sub(hipP).dot(dirV));
  if (perpV.lengthSq() < 1e-8) perpV.set(0, 0, 1);
  perpV.normalize();
  const kneeWant = hipP.clone().addScaledVector(dirV, a * cosA).addScaledVector(perpV, a * sinA);
  const ankleWant = hipP.clone().addScaledVector(dirV, d);

  fromV.subVectors(kneeP, hipP).normalize();
  toV.subVectors(kneeWant, hipP).normalize();
  turnQ.setFromUnitVectors(fromV, toV);
  rotateInModel(rig, thigh.bone, turnQ);

  modelPos(rig, calf.bone, kneeP);
  modelPos(rig, foot.bone, ankleP);
  fromV.subVectors(ankleP, kneeP).normalize();
  toV.subVectors(ankleWant, kneeP).normalize();
  turnQ.setFromUnitVectors(fromV, toV);
  rotateInModel(rig, calf.bone, turnQ);

  // the foot: rest orientation in the model frame, tipped and rolled, expressed under the calf
  footQ.copy(foot.restModelQ);
  if (pitch !== 0) footQ.premultiply(turnQ.setFromAxisAngle(MODEL_X, pitch));
  if (roll !== 0) footQ.premultiply(turnQ.setFromAxisAngle(MODEL_Z, roll));
  parentModelQ(rig, foot.bone, conj);
  foot.bone.quaternion.copy(conj.invert().multiply(footQ));
  foot.bone.updateMatrixWorld(true);
  return reach;
}

/** Where a bone sits now, in the model's frame. */
export function boneModelPosition(rig: MechRig, name: string, out: THREE.Vector3): THREE.Vector3 | null {
  const b = rig.bones.get(name);
  if (!b) return null;
  b.bone.updateWorldMatrix(true, false);
  return modelPos(rig, b.bone, out);
}
