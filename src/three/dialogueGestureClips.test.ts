import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BAKED_GESTURE_CLIPS, bakeDialogueGestureClips, gestureClipPatterns } from './dialogueGestureClips';
import { resolveHumanoidRig } from './proceduralGait';
import { buildRig } from './testRigFixture';

/** A small idle for the fixture: arms lowered from the A-pose, the chest breathing. */
function idleClip(): THREE.AnimationClip {
  const { bones } = buildRig();
  const tracks: THREE.KeyframeTrack[] = [];
  const times = [0, 1, 2];
  const quatTrack = (name: string, worldAxis: THREE.Vector3, degs: number[]) => {
    const b = bones.get(name)!;
    const parentWorld = b.parent!.getWorldQuaternion(new THREE.Quaternion());
    const values: number[] = [];
    for (const d of degs) {
      // A rotation about a world axis, expressed in the bone's parent frame.
      const axis = worldAxis.clone().applyQuaternion(parentWorld.clone().invert()).normalize();
      const q = new THREE.Quaternion().setFromAxisAngle(axis, (d * Math.PI) / 180).multiply(b.quaternion);
      values.push(q.x, q.y, q.z, q.w);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, values));
  };
  quatTrack('L_Upperarm', new THREE.Vector3(0, 0, 1), [-25, -24, -25]);
  quatTrack('R_Upperarm', new THREE.Vector3(0, 0, 1), [25, 24, 25]);
  quatTrack('Spine02', new THREE.Vector3(1, 0, 0), [0, 2, 0]);
  return new THREE.AnimationClip('wait', 2, tracks);
}

function pose(clip: THREE.AnimationClip, t: number) {
  const { root, bones } = buildRig();
  const mixer = new THREE.AnimationMixer(root);
  const action = mixer.clipAction(clip);
  action.play();
  action.time = t;
  mixer.update(0);
  root.updateMatrixWorld(true);
  return bones;
}

const pos = (bones: Map<string, THREE.Bone>, n: string) => bones.get(n)!.getWorldPosition(new THREE.Vector3());

function bake() {
  const { root } = buildRig();
  const rig = resolveHumanoidRig(root);
  assert.ok(rig);
  const base = idleClip();
  return { base, clips: bakeDialogueGestureClips(root, rig, base) };
}

test('dialogueGestureClips: każdy gest zaczyna i kończy się w pozie spoczynku', () => {
  const { base, clips } = bake();
  assert.deepEqual(clips.map((c) => c.name), [...BAKED_GESTURE_CLIPS]);
  const tracked = ['Head', 'L_Hand', 'R_Hand', 'L_Index2', 'Spine02', 'L_Foot', 'Hip'];
  for (const clip of clips) {
    for (const t of [0, clip.duration - 1e-3]) {
      const g = pose(clip, t);
      const b = pose(base, t);
      for (const n of tracked) {
        assert.ok(pos(g, n).distanceTo(pos(b, n)) < 2e-3, `${clip.name} @${t.toFixed(2)}: ${n} odbiega od spoczynku`);
      }
    }
  }
});

test('dialogueGestureClips: przy łączu palce lądują przy uchu, a ciało zostaje w spoczynku', () => {
  const { base, clips } = bake();
  const restRig = pose(base, 0.8);
  const restHead = restRig.get('Head')!;
  for (const name of ['radio_listen', 'radio_talk'] as const) {
    const clip = clips.find((c) => c.name === name)!;
    const g = pose(clip, 0.8);
    const head = g.get('Head')!;
    // The ear rides with the head: rest offset (up 0.04, left 0.045) turned by the head's rotation.
    const turn = head
      .getWorldQuaternion(new THREE.Quaternion())
      .multiply(restHead.getWorldQuaternion(new THREE.Quaternion()).invert());
    const ear = pos(g, 'Head').add(new THREE.Vector3(0.045, 0.04, 0).applyQuaternion(turn));
    const finger = pos(g, 'L_Index2');
    assert.ok(finger.distanceTo(ear) < 0.035, `${name}: palec ${finger.distanceTo(ear).toFixed(3)} od ucha`);
    // Only the left arm and the head move.
    for (const n of ['R_Hand', 'L_Foot', 'R_Foot', 'Hip', 'Spine02']) {
      assert.ok(pos(g, n).distanceTo(pos(restRig, n)) < 2e-3, `${name}: ${n} nie powinno się ruszać`);
    }
  }
  const touch = clips.find((c) => c.name === 'implant_touch')!;
  const g = pose(touch, 0.8);
  const temple = pos(g, 'Head').add(new THREE.Vector3(-0.038, 0.053, 0.036));
  assert.ok(pos(g, 'R_Index2').distanceTo(temple) < 0.04, 'implant_touch: palce przy skroni');
  assert.ok(pos(g, 'L_Hand').distanceTo(pos(restRig, 'L_Hand')) < 2e-3, 'implant_touch: lewa ręka w spoczynku');
});

test('dialogueGestureClips: siedzący dostają tylko wersje sit_', () => {
  assert.deepEqual(gestureClipPatterns('agree', false).map(String), ['/^agree$/']);
  assert.deepEqual(gestureClipPatterns('agree', true).map(String), ['/^sit_agree$/']);
  assert.deepEqual(gestureClipPatterns('angry', false).map(String), ['/^angry_01$/']);
});
