import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  applyMechPose,
  blendMechPose,
  createMechRig,
  MODEL_X,
  neutralMechPose,
  resetMechRig,
  turnBone,
} from './mechRig';

/** Root → Hip → L_Thigh → L_Calf → tip, with deliberately odd local axes like Tripo's rigs. */
function oddLeg() {
  const root = new THREE.Group();
  root.rotation.set(0.4, -1.1, 0.25); // the model sits rotated in the scene
  const hip = new THREE.Bone();
  hip.name = 'Hip';
  hip.quaternion.setFromEuler(new THREE.Euler(1.2, 0.3, -2.0));
  root.add(hip);
  const thigh = new THREE.Bone();
  thigh.name = 'L_Thigh';
  thigh.position.set(0.1, 0, 0);
  thigh.quaternion.setFromEuler(new THREE.Euler(-0.7, 2.2, 0.9));
  hip.add(thigh);
  const calf = new THREE.Bone();
  calf.name = 'L_Calf';
  calf.position.set(0, 1, 0);
  thigh.add(calf);
  const tip = new THREE.Object3D();
  tip.position.set(0, 1, 0);
  calf.add(tip);
  root.updateMatrixWorld(true);
  return { root, thigh, calf, tip };
}

/** A point's position in the model's own frame (undoing the root's placement). */
function inModel(root: THREE.Object3D, obj: THREE.Object3D) {
  root.updateMatrixWorld(true);
  return root.worldToLocal(obj.getWorldPosition(new THREE.Vector3()));
}

test('turnBone turns about a model-space axis whatever the bone and scene axes are', () => {
  const { root, thigh, calf } = oddLeg();
  const rig = createMechRig(root);
  const pivot = inModel(root, thigh);
  const before = inModel(root, calf).sub(pivot);
  turnBone(rig, 'L_Thigh', MODEL_X, 0.6);
  const after = inModel(root, calf).sub(pivot);
  const expected = before.clone().applyAxisAngle(MODEL_X, 0.6);
  assert.ok(after.distanceTo(expected) < 1e-6, `${after.toArray()} vs ${expected.toArray()}`);
});

test('A child turn follows its parent: the knee bends about the model axis carried by the thigh', () => {
  const { root, calf, tip } = oddLeg();
  const rig = createMechRig(root);
  const knee = inModel(root, calf);
  const before = inModel(root, tip).sub(knee);
  turnBone(rig, 'L_Calf', MODEL_X, -0.8);
  const after = inModel(root, tip).sub(knee);
  assert.ok(after.distanceTo(before.clone().applyAxisAngle(MODEL_X, -0.8)) < 1e-6);
});

test('Reset restores the rest pose; missing bones are ignored', () => {
  const { root, thigh } = oddLeg();
  const rig = createMechRig(root);
  const rest = thigh.quaternion.clone();
  const pose = neutralMechPose();
  pose.crouch = 1;
  pose.armL = 0.5; // no arm bones in this rig: a no-op
  pose.headYaw = 0.4;
  applyMechPose(rig, pose);
  assert.ok(thigh.quaternion.angleTo(rest) > 0.1);
  resetMechRig(rig);
  assert.ok(thigh.quaternion.angleTo(rest) < 1e-6);
  turnBone(rig, 'NoSuchBone', MODEL_X, 1);
});

test('blendMechPose eases towards the target and reaches it', () => {
  const cur = neutralMechPose();
  const target = { ...neutralMechPose(), crouch: 1, lean: -0.4 };
  blendMechPose(cur, target, 10, 0.05);
  assert.ok(cur.crouch > 0.3 && cur.crouch < 1);
  for (let i = 0; i < 200; i++) blendMechPose(cur, target, 10, 0.05);
  assert.ok(Math.abs(cur.crouch - 1) < 1e-6 && Math.abs(cur.lean + 0.4) < 1e-6);
});

test('solveLegIK puts the ankle on the target with the knee forward and the foot flat', async () => {
  const { buildRig } = await import('./testRigFixture');
  const { solveLegIK, setBoneModelOffset, boneModelPosition } = await import('./mechRig');
  const { root } = buildRig();
  root.rotation.set(-Math.PI / 2, 0, 0.3); // lying in the scene like the boss
  root.position.set(3, 0.4, -2);
  root.updateMatrixWorld(true);
  const rig = createMechRig(root, ['Hip', 'Pelvis', 'L_Thigh', 'L_Calf', 'L_Foot', 'R_Thigh', 'R_Calf', 'R_Foot']);
  const restAnkle = boneModelPosition(rig, 'L_Foot', new THREE.Vector3())!;
  const restFootQ = rig.bones.get('L_Foot')!.restModelQ.clone();
  // lower the body: the planted foot must stay put, the knee bends forward
  setBoneModelOffset(rig, 'Hip', new THREE.Vector3(0.01, -0.06, 0));
  const target = restAnkle.clone().add(new THREE.Vector3(0.02, 0.03, 0.01));
  const reach = solveLegIK(rig, 'L', target, new THREE.Vector3(0, 0, 1));
  assert.ok(reach > 0.5 && reach < 1);
  const ankle = boneModelPosition(rig, 'L_Foot', new THREE.Vector3())!;
  assert.ok(ankle.distanceTo(target) < 1e-4, `ankle ${ankle.toArray()} vs ${target.toArray()}`);
  const hip = boneModelPosition(rig, 'L_Thigh', new THREE.Vector3())!;
  const knee = boneModelPosition(rig, 'L_Calf', new THREE.Vector3())!;
  const mid = hip.clone().lerp(ankle, 0.5);
  assert.ok(knee.z - mid.z > 0.01, 'knee bent forward');
  // foot flat: its model-space orientation is its rest one
  root.updateMatrixWorld(true);
  const rootQ = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const footQ = rootQ.multiply(rig.bones.get('L_Foot')!.bone.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(footQ.angleTo(restFootQ) < 1e-4, `foot turned by ${footQ.angleTo(restFootQ)}`);
});

test('solveLegIK stretches towards an out-of-reach target without flipping', async () => {
  const { buildRig } = await import('./testRigFixture');
  const { solveLegIK, boneModelPosition } = await import('./mechRig');
  const { root } = buildRig();
  const rig = createMechRig(root, ['Hip', 'Pelvis', 'R_Thigh', 'R_Calf', 'R_Foot']);
  const hip = boneModelPosition(rig, 'R_Thigh', new THREE.Vector3())!;
  const far = hip.clone().add(new THREE.Vector3(0, -2, 0));
  const reach = solveLegIK(rig, 'R', far, new THREE.Vector3(0, 0, 1));
  assert.equal(reach, 1);
  const ankle = boneModelPosition(rig, 'R_Foot', new THREE.Vector3())!;
  const dir = ankle.clone().sub(hip).normalize();
  assert.ok(dir.y < -0.99, 'leg points at the target');
  // repeated solves from the solved pose stay put
  const again = ankle.clone();
  solveLegIK(rig, 'R', far, new THREE.Vector3(0, 0, 1));
  assert.ok(boneModelPosition(rig, 'R_Foot', new THREE.Vector3())!.distanceTo(again) < 1e-4);
});
