import * as THREE from 'three';

// Test fixture shared by the rig tests (not imported by the game).

export type BoneSpec = [name: string, parent: string | null, x: number, y: number, z: number];

// Tripo-style humanoid (Y up, +Z forward, +X = character's left), A-pose, ~0.92 units tall,
// mirroring the joint layout of public/models/fagatka.glb.
export const SPEC: BoneSpec[] = [
  ['BoneRoot', null, 0, 0.54, 0],
  ['Hip', 'BoneRoot', 0, 0.54, 0.004],
  ['Pelvis', 'Hip', 0, 0.559, 0],
  ['L_Thigh', 'Pelvis', 0.053, 0.513, -0.002],
  ['L_Calf', 'L_Thigh', 0.061, 0.291, -0.006],
  ['L_Foot', 'L_Calf', 0.064, 0.068, -0.021],
  ['L_ToeBase', 'L_Foot', 0.08, 0.014, 0.041],
  ['R_Thigh', 'Pelvis', -0.049, 0.513, -0.002],
  ['R_Calf', 'R_Thigh', -0.057, 0.291, -0.006],
  ['R_Foot', 'R_Calf', -0.061, 0.068, -0.021],
  ['R_ToeBase', 'R_Foot', -0.077, 0.014, 0.041],
  ['Waist', 'Hip', 0, 0.595, -0.002],
  ['Spine01', 'Waist', 0, 0.654, -0.006],
  ['Spine02', 'Spine01', 0, 0.728, -0.018],
  ['NeckTwist01', 'Spine02', 0, 0.806, -0.021],
  ['Head', 'NeckTwist01', 0, 0.861, -0.01],
  ['L_Clavicle', 'Spine02', 0.037, 0.791, -0.021],
  ['L_Upperarm', 'L_Clavicle', 0.08, 0.783, -0.025],
  ['L_Forearm', 'L_Upperarm', 0.158, 0.65, -0.021],
  ['L_Hand', 'L_Forearm', 0.228, 0.531, 0.018],
  ['L_Index1', 'L_Hand', 0.245, 0.5, 0.035],
  ['L_Index2', 'L_Index1', 0.255, 0.48, 0.04],
  ['L_Pinky1', 'L_Hand', 0.24, 0.5, 0.0],
  ['L_Pinky2', 'L_Pinky1', 0.25, 0.482, -0.002],
  ['R_Clavicle', 'Spine02', -0.033, 0.791, -0.021],
  ['R_Upperarm', 'R_Clavicle', -0.076, 0.783, -0.025],
  ['R_Forearm', 'R_Upperarm', -0.154, 0.65, -0.021],
  ['R_Hand', 'R_Forearm', -0.222, 0.536, 0.017],
  ['R_Index1', 'R_Hand', -0.24, 0.505, 0.034],
  ['R_Index2', 'R_Index1', -0.25, 0.485, 0.039],
  ['R_Pinky1', 'R_Hand', -0.235, 0.505, -0.001],
  ['R_Pinky2', 'R_Pinky1', -0.245, 0.487, -0.003],
];

/** Arm joints below each shoulder, raised about the forward axis into a T-pose. */
function tPoseSpec(): BoneSpec[] {
  const shoulder = new Map<string, THREE.Vector3>();
  for (const [name, , x, y, z] of SPEC) if (/_Upperarm$/.test(name)) shoulder.set(name[0], new THREE.Vector3(x, y, z));
  return SPEC.map(([name, parent, x, y, z]) => {
    const side = name[0];
    if (!/^[LR]_(Forearm|Hand|Index|Pinky)/.test(name)) return [name, parent, x, y, z];
    const s = shoulder.get(side)!;
    const elbow = SPEC.find(([n]) => n === `${side}_Forearm`)!;
    const down = Math.atan2(elbow[3] - s.y, Math.abs(elbow[2] - s.x));
    const p = new THREE.Vector3(x, y, z)
      .sub(s)
      .applyAxisAngle(new THREE.Vector3(0, 0, 1), side === 'L' ? -down : down)
      .add(s);
    return [name, parent, p.x, p.y, p.z];
  });
}

/**
 * Builds the skeleton with deliberately scrambled local bone axes (like real exported rigs); a
 * different `axesSeed` gives the same joints with other axes, like two Tripo exports. `tPose`
 * raises the arms level, like Danek Jasnowidz's export (the others rest in an A-pose).
 */
export function buildRig(
  axesSeed = 7,
  tPose = false
): { root: THREE.Group; bones: Map<string, THREE.Bone> } {
  const root = new THREE.Group();
  const bones = new Map<string, THREE.Bone>();
  const worldQuat = new Map<string, THREE.Quaternion>();
  let seed = axesSeed;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (const [name, parent, x, y, z] of tPose ? tPoseSpec() : SPEC) {
    const bone = new THREE.Bone();
    bone.name = name;
    const wq = new THREE.Quaternion()
      .setFromEuler(new THREE.Euler(rand() * 6.28, rand() * 6.28, rand() * 6.28))
      .normalize();
    worldQuat.set(name, wq);
    const wp = new THREE.Vector3(x, y, z);
    if (parent) {
      const p = bones.get(parent)!;
      p.updateMatrixWorld(true);
      const pInv = new THREE.Matrix4().copy(p.matrixWorld).invert();
      bone.position.copy(wp.applyMatrix4(pInv));
      bone.quaternion.copy(worldQuat.get(parent)!.clone().invert().multiply(wq));
      p.add(bone);
    } else {
      bone.position.copy(wp);
      bone.quaternion.copy(wq);
      root.add(bone);
    }
    bone.updateMatrixWorld(true);
    bones.set(name, bone);
  }
  root.updateMatrixWorld(true);
  return { root, bones };
}
