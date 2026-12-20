import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bakeLivingIdleClip, breathAt, LIVING_IDLE_CLIP } from './livingIdle';
import { resolveHumanoidRig } from './proceduralGait';
import { buildRig } from './testRigFixture';

/** A 6 s idle like Fagatka's `wait`: hands brought in to the hips, the body barely moving. */
function waitClip(): THREE.AnimationClip {
  const { bones } = buildRig();
  const times = [0, 3, 6];
  const tracks: THREE.KeyframeTrack[] = [];
  const turn = (name: string, worldAxis: THREE.Vector3, degs: number[]) => {
    const b = bones.get(name)!;
    const parentWorld = b.parent!.getWorldQuaternion(new THREE.Quaternion());
    const axis = worldAxis.clone().applyQuaternion(parentWorld.invert()).normalize();
    const values: number[] = [];
    for (const d of degs) {
      values.push(...new THREE.Quaternion().setFromAxisAngle(axis, (d * Math.PI) / 180).multiply(b.quaternion).toArray());
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, values));
  };
  turn('L_Forearm', new THREE.Vector3(0, 0, 1), [-50, -48, -50]);
  turn('R_Forearm', new THREE.Vector3(0, 0, 1), [50, 48, 50]);
  turn('Waist', new THREE.Vector3(0, 0, 1), [0, 1.5, 0]);
  return new THREE.AnimationClip('wait', 6, tracks);
}

function poseAt(clip: THREE.AnimationClip, t: number) {
  const { root, bones } = buildRig();
  const mixer = new THREE.AnimationMixer(root);
  const action = mixer.clipAction(clip);
  action.play();
  action.time = t;
  mixer.update(0);
  root.updateMatrixWorld(true);
  return {
    pos: (n: string) => bones.get(n)!.getWorldPosition(new THREE.Vector3()),
    rot: (n: string) => bones.get(n)!.getWorldQuaternion(new THREE.Quaternion()),
  };
}

function bake() {
  const { root } = buildRig();
  const rig = resolveHumanoidRig(root);
  assert.ok(rig);
  const base = waitClip();
  return { base, clip: bakeLivingIdleClip(root, rig, base) };
}

test('livingIdle: breath is a short in-breath and a longer out-breath', () => {
  assert.equal(breathAt(0), 0);
  assert.ok(Math.abs(breathAt(0.4) - 1) < 1e-9);
  assert.ok(Math.abs(breathAt(1) - breathAt(0)) < 1e-9);
  assert.ok(breathAt(0.2) > 0.4 && breathAt(0.7) > 0.4 && breathAt(0.95) < 0.05);
});

test('livingIdle: loops seamlessly over whole loops of the base idle', () => {
  const { clip } = bake();
  assert.equal(clip.name, LIVING_IDLE_CLIP);
  assert.equal(clip.duration, 12);
  for (const track of clip.tracks) {
    const size = track.getValueSize();
    const n = track.values.length;
    for (let k = 0; k < size; k++) {
      assert.ok(Math.abs(track.values[k] - track.values[n - size + k]) < 1e-6, `${track.name} seam`);
    }
  }
});

test('livingIdle: breathes and looks around, hands and feet stay where the idle puts them', () => {
  const { base, clip } = bake();
  let chestRange = 0;
  let headRange = 0;
  const rest = poseAt(base, 0);
  for (let t = 0; t < 12; t += 0.25) {
    const live = poseAt(clip, t);
    const idle = poseAt(base, t % 6);
    for (const n of ['L_Hand', 'R_Hand', 'L_Foot', 'R_Foot', 'Hip']) {
      assert.ok(live.pos(n).distanceTo(idle.pos(n)) < 2e-3, `${n} @${t}: ${live.pos(n).distanceTo(idle.pos(n)).toFixed(4)}`);
    }
    // Hands keep their orientation on the hips too.
    assert.ok(live.rot('L_Hand').angleTo(idle.rot('L_Hand')) < 0.01, `L_Hand turned @${t}`);
    const chest = live.rot('Spine02').angleTo(idle.rot('Spine02'));
    chestRange = Math.max(chestRange, chest);
    headRange = Math.max(headRange, live.rot('Head').angleTo(rest.rot('Head')));
  }
  const deg = (r: number) => (r * 180) / Math.PI;
  assert.ok(deg(chestRange) > 1.2, `chest barely breathes: ${deg(chestRange).toFixed(2)}°`);
  assert.ok(deg(headRange) > 3, `head stays frozen: ${deg(headRange).toFixed(2)}°`);
  assert.ok(deg(headRange) < 9, `head swings too far: ${deg(headRange).toFixed(2)}°`);
});
