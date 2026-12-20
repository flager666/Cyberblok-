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
