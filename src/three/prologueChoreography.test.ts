import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { resolveHumanoidRig } from './proceduralGait';
import { ClipSequencer, bakeLyingClips, bakeStandUpClip, keyed } from './prologueChoreography';
import { buildRig } from './testRigFixture';

/** World positions of the named bones after playing `clip` at time `t` on a fresh copy of the rig. */
function sample(clip: THREE.AnimationClip, t: number, names: string[]): Record<string, THREE.Vector3> {
  const { root, bones } = buildRig();
  const mixer = new THREE.AnimationMixer(root);
  const action = mixer.clipAction(clip);
  action.play();
  action.time = t;
  mixer.update(0);
  root.updateMatrixWorld(true);
  const out: Record<string, THREE.Vector3> = {};
  for (const n of names) out[n] = bones.get(n)!.getWorldPosition(new THREE.Vector3());
  return out;
}

function setup() {
  const { root } = buildRig();
  const rig = resolveHumanoidRig(root);
  assert.ok(rig);
  return { root, rig };
}

const TRACKED = ['Hip', 'Head', 'L_Hand', 'R_Hand', 'L_Foot', 'R_Foot'];

function maxDistance(a: Record<string, THREE.Vector3>, b: Record<string, THREE.Vector3>): number {
  return Math.max(...TRACKED.map((n) => a[n].distanceTo(b[n])));
}

test('prologueChoreography: keyed eases between keys and holds the ends', () => {
  const keys = [[1, 0], [2, 10], [3, 4]] as const;
  assert.equal(keyed(0, keys), 0);
  assert.equal(keyed(2, keys), 10);
  assert.equal(keyed(9, keys), 4);
  assert.ok(keyed(1.5, keys) > 0 && keyed(1.5, keys) < 10);
});

test('prologueChoreography: the sleep loop closes and the jolt starts on its first frame', () => {
  const { root, rig } = setup();
  const { sleep, jolt } = bakeLyingClips(root, rig);
  const sleepStart = sample(sleep, 0, TRACKED);
  const sleepEnd = sample(sleep, sleep.duration, TRACKED);
  assert.ok(maxDistance(sleepStart, sleepEnd) < 1e-3, 'sleep loop must be seamless');
  const joltStart = sample(jolt, 0, TRACKED);
  assert.ok(maxDistance(sleepStart, joltStart) < 2e-3, 'jolt must cut in without a pop');
  // Propped up at the end: the head is lifted off the pillow, towards the ceiling (model +Z).
  const joltEnd = sample(jolt, jolt.duration - 1e-3, TRACKED);
  assert.ok(joltEnd.Head.z - sleepStart.Head.z > 0.05, 'head should rise when she props herself up');
});

test('prologueChoreography: stand-up starts seated behind the feet and ends in place', () => {
  const { root, rig } = setup();
  const seatHeight = 0.28;
  const { clip, seatBack } = bakeStandUpClip(root, rig, seatHeight);
  const rest = setup();
  rest.root.updateMatrixWorld(true);
  const restHip = rest.rig.hips.getWorldPosition(new THREE.Vector3());
  const restFoot = rest.rig.left.foot.getWorldPosition(new THREE.Vector3());

  const seated = sample(clip, 0, TRACKED);
  assert.ok(seated.Hip.y < restHip.y - 0.1, 'hips are lowered onto the seat');
  assert.ok(Math.abs(restHip.z - seated.Hip.z - seatBack) < 0.01, 'hips sit seatBack behind the feet');
  assert.ok(seated.L_Foot.distanceTo(restFoot) < 0.02, 'feet stay planted while seated');

  const standing = sample(clip, clip.duration - 1e-3, TRACKED);
  assert.ok(standing.Hip.distanceTo(restHip) < 0.03, 'ends standing over its own feet');
  assert.ok(standing.L_Foot.distanceTo(restFoot) < 0.02, 'feet never slide');
});

test('prologueChoreography: the sequencer hands weight from one clip to the next', () => {
  const { root } = buildRig();
  const a = new THREE.AnimationClip('a', 2, []);
  const b = new THREE.AnimationClip('b', 1, []);
  const seq = new ClipSequencer(root).add(a, 0, { loop: true }).add(b, 5, { fadeIn: 1, fadeOut: 0.5 });
  const mixer = (seq as unknown as { mixer: THREE.AnimationMixer }).mixer;
  const wa = () => mixer.existingAction(a)!.getEffectiveWeight();
  const wb = () => mixer.existingAction(b)!.getEffectiveWeight();
  seq.update(3);
  assert.equal(wa(), 1);
  assert.equal(wb(), 0);
  seq.update(5.5);
  assert.ok(wb() > 0 && wb() < 1);
  assert.ok(Math.abs(wa() + wb() - 1) < 1e-9, 'weights always sum to one');
  seq.update(6.9);
  assert.ok(Math.abs(wa() + wb() - 1) < 1e-9);
  seq.update(8);
  assert.equal(wb(), 0, 'a returning one-shot gives the weight back');
  assert.equal(wa(), 1);
});
