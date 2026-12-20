import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { resolveHumanoidRig } from './proceduralGait';
import {
  ClipSequencer,
  bakeKeyedClip,
  bakeLyingClips,
  bakeStandUpClip,
  keyed,
  namedFingers,
} from './prologueChoreography';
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

test('prologueChoreography: handTo points the fingers and the palm, curl bends towards the palm', () => {
  const names = ['L_Hand', 'L_Index1', 'L_Index2', 'L_Pinky1', 'R_Hand', 'R_Index1', 'R_Index2', 'R_Pinky1'];
  const up = new THREE.Vector3(0, 1, 0);
  const back = new THREE.Vector3(0, 0, -1);
  const pose = (curlDeg: number) => {
    const { root, rig } = setup();
    const clip = bakeKeyedClip(root, rig, 'hand', 0.1, 10, false, (ctx) => {
      for (const side of [1, -1] as const) {
        const s = side === 1 ? rig.left : rig.right;
        const frame = ctx.handTo(side, up, back);
        assert.ok(frame);
        ctx.curl(namedFingers(s.fingers).index, [curlDeg], frame.curlAxis);
      }
    });
    return sample(clip, 0, names);
  };
  const straight = pose(0);
  const curled = pose(60);
  for (const p of ['L', 'R'] as const) {
    const side = p === 'L' ? 1 : -1;
    const finger = straight[`${p}_Index1`].clone().sub(straight[`${p}_Hand`]).normalize();
    assert.ok(finger.dot(up) > 0.999, `${p}: fingers point up`);
    const across = straight[`${p}_Index1`].clone().sub(straight[`${p}_Pinky1`]);
    const palm = finger.clone().cross(across).multiplyScalar(side).normalize();
    assert.ok(palm.dot(back) > 0.99, `${p}: palm faces back`);
    // Bending the knuckle swings the next segment towards the palm side.
    const seg = (q: Record<string, THREE.Vector3>) => q[`${p}_Index2`].clone().sub(q[`${p}_Index1`]).normalize();
    assert.ok(seg(curled).dot(back) - seg(straight).dot(back) > 0.5, `${p}: curl bends into the palm`);
    assert.ok(curled[`${p}_Index1`].distanceTo(straight[`${p}_Index1`]) < 1e-4, `${p}: curl leaves the hand alone`);
  }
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
