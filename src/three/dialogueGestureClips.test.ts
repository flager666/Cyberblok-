import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  BAKED_GESTURE_CLIPS,
  EARCUP_FACE,
  TALK_GESTURE_CLIPS,
  TEMPLE_POINT,
  bakeDialogueGestureClips,
  gestureClipPatterns,
} from './dialogueGestureClips';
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
      const b = pose(base, t % base.duration);
      for (const n of tracked) {
        assert.ok(pos(g, n).distanceTo(pos(b, n)) < 2e-3, `${clip.name} @${t.toFixed(2)}: ${n} odbiega od spoczynku`);
      }
    }
  }
});

/** Leg length, the unit of the head-frame offsets (thigh + calf, as in bakeKeyedClip). */
function legLength() {
  const { bones } = buildRig();
  return pos(bones, 'L_Thigh').distanceTo(pos(bones, 'L_Calf')) + pos(bones, 'L_Calf').distanceTo(pos(bones, 'L_Foot'));
}

/** A point in head-frame L units [up, fwd, out to `side`] → model space, as the clips place it. */
function headFrame(g: Map<string, THREE.Bone>) {
  const bind = buildRig().bones.get('Head')!.getWorldQuaternion(new THREE.Quaternion());
  const turn = g.get('Head')!.getWorldQuaternion(new THREE.Quaternion()).multiply(bind.invert());
  const back = turn.clone().invert();
  const L = legLength();
  const head = pos(g, 'Head');
  return {
    /** Head-frame [up, fwd, out] of a model-space point, in L units. */
    of(p: THREE.Vector3, side: 1 | -1) {
      const d = p.clone().sub(head).applyQuaternion(back).multiplyScalar(1 / L);
      return { up: d.y, fwd: d.z, out: d.x * side };
    },
    point([up, fwd, out]: readonly number[], side: 1 | -1) {
      return head.clone().add(new THREE.Vector3(side * out, up, fwd).multiplyScalar(L).applyQuaternion(turn));
    },
  };
}

/** Fingertip as the clips measure it: the last joint plus 0.75 of the last segment. */
const tip = (g: Map<string, THREE.Bone>, finger: string) => {
  const a = pos(g, `${finger}1`);
  const b = pos(g, `${finger}2`);
  return b.clone().add(b.clone().sub(a).multiplyScalar(0.75));
};

/** How far a finger is bent against its hand, degrees (bind pose = 0). */
function bend(g: Map<string, THREE.Bone>, hand: string, finger: string) {
  const rest = buildRig().bones;
  const delta = (m: Map<string, THREE.Bone>, n: string) => m.get(n)!.getWorldQuaternion(new THREE.Quaternion());
  const c = (n: string) => delta(g, n).multiply(delta(rest, n).invert());
  return (c(finger).angleTo(c(hand)) * 180) / Math.PI;
}

test('dialogueGestureClips: przy łączu opuszki leżą na nauszniku, a ciało zostaje w spoczynku', () => {
  const { base, clips } = bake();
  const L = legLength();
  const restRig = pose(base, 0.8);
  const outAt: Record<string, number> = {};
  for (const [name, t, contact, depth] of [
    ['radio_listen', 0.8, [0.03, 0.004, 0.012], 0],
    ['radio_talk', 0.7, [0.018, 0.02, 0.01], 0.012],
  ] as const) {
    const g = pose(clips.find((c) => c.name === name)!, t);
    const frame = headFrame(g);
    // The fixture hand has only index and little fingers, so the index tip alone hits the target.
    const target = frame.point(
      [EARCUP_FACE[0] + contact[0], EARCUP_FACE[1] + contact[1], EARCUP_FACE[2] + contact[2] - depth],
      1
    );
    const index = tip(g, 'L_Index');
    assert.ok(index.distanceTo(target) < 0.005 * L, `${name}: opuszka ${(index.distanceTo(target) / L).toFixed(4)} L od nausznika`);
    const at = frame.of(index, 1);
    outAt[name] = at.out;
    assert.ok(at.out > 0.16, `${name}: opuszka w głowie (${at.out.toFixed(3)} L w bok)`);
    // Index straight, little finger tucked in.
    assert.ok(bend(g, 'L_Hand', 'L_Index1') < 30, `${name}: wskazujący zgięty ${bend(g, 'L_Hand', 'L_Index1').toFixed(0)}°`);
    assert.ok(bend(g, 'L_Hand', 'L_Pinky1') > 50, `${name}: mały prosty ${bend(g, 'L_Hand', 'L_Pinky1').toFixed(0)}°`);
    // Elbow out past the shoulder, wrist beside the head rather than in front of the face.
    const elbow = frame.of(pos(g, 'L_Forearm'), 1);
    const shoulder = frame.of(pos(g, 'L_Upperarm'), 1);
    const wrist = frame.of(pos(g, 'L_Hand'), 1);
    assert.ok(elbow.out > shoulder.out + 0.05, `${name}: łokieć nie wychodzi za bark`);
    assert.ok(elbow.up < shoulder.up, `${name}: łokieć nad barkiem`);
    assert.ok(wrist.out > 0.12 && wrist.fwd < 0.15, `${name}: nadgarstek przed twarzą`);
    // Only the left arm and the head move.
    for (const n of ['R_Hand', 'L_Foot', 'R_Foot', 'Hip', 'Spine02']) {
      assert.ok(pos(g, n).distanceTo(pos(restRig, n)) < 2e-3, `${name}: ${n} nie powinno się ruszać`);
    }
  }
  // Talking presses the cup: the fingertip sits deeper than while listening.
  assert.ok(outAt.radio_talk < outAt.radio_listen - 0.008, 'radio_talk: brak docisku');

  const touch = clips.find((c) => c.name === 'implant_touch')!;
  const g = pose(touch, 0.8);
  const temple = headFrame(g).point([TEMPLE_POINT[0], TEMPLE_POINT[1], TEMPLE_POINT[2] + 0.008], -1);
  assert.ok(tip(g, 'R_Index').distanceTo(temple) < 0.005 * L, 'implant_touch: palce przy skroni');
  assert.ok(pos(g, 'L_Hand').distanceTo(pos(restRig, 'L_Hand')) < 2e-3, 'implant_touch: lewa ręka w spoczynku');
});

test('dialogueGestureClips: siedzący dostają tylko wersje sit_', () => {
  assert.deepEqual(gestureClipPatterns('agree', false).map(String), ['/^agree$/']);
  assert.deepEqual(gestureClipPatterns('agree', true).map(String), ['/^sit_agree$/']);
  assert.deepEqual(gestureClipPatterns('angry', false).map(String), ['/^angry_01$/']);
});

test('dialogueGestureClips: przy mówieniu dłonie są przed tułowiem, a nogi stoją', () => {
  const { base, clips } = bake();
  const L = legLength();
  for (const name of TALK_GESTURE_CLIPS) {
    const clip = clips.find((c) => c.name === name)!;
    let raised = 0;
    for (let k = 0; k <= 20; k++) {
      const t = (k / 20) * (clip.duration - 1e-3);
      const g = pose(clip, t);
      const b = pose(base, t % base.duration);
      const chest = pos(g, 'Spine02');
      for (const n of ['L_Foot', 'R_Foot', 'Hip']) {
        assert.ok(pos(g, n).distanceTo(pos(b, n)) < 2e-3, `${name}: ${n} nie powinno się ruszać`);
      }
      for (const hand of ['L_Hand', 'R_Hand']) {
        const p = pos(g, hand);
        assert.ok(Number.isFinite(p.x + p.y + p.z), `${name}: NaN`);
        const moved = p.distanceTo(pos(b, hand)) / L;
        raised = Math.max(raised, moved);
        // Never through the trunk: a hand near the middle line is well in front of the chest.
        if (moved > 0.15 && Math.abs(p.x - chest.x) < 0.14 * L) {
          assert.ok(p.z - chest.z > 0.12 * L, `${name} @${t.toFixed(2)}: ${hand} w tułowiu`);
        }
      }
    }
    assert.ok(raised > 0.2, `${name}: ręka prawie się nie rusza (${raised.toFixed(2)} L)`);
  }
});

test('dialogueGestureClips: przeczenie kręci głową w obie strony', () => {
  const { clips } = bake();
  const deny = clips.find((c) => c.name === 'deny')!;
  const yawAt = (t: number) => {
    const rest = buildRig().bones.get('Head')!.getWorldQuaternion(new THREE.Quaternion());
    const q = pose(deny, t).get('Head')!.getWorldQuaternion(new THREE.Quaternion()).multiply(rest.invert());
    const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    return (Math.atan2(f.x, f.z) * 180) / Math.PI;
  };
  assert.ok(yawAt(0.45) > 10, `w lewo: ${yawAt(0.45).toFixed(1)}°`);
  assert.ok(yawAt(0.8) < -10, `w prawo: ${yawAt(0.8).toFixed(1)}°`);
});
