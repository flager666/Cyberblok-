import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  bakeGaitClip,
  bakePoseClip,
  buildProceduralGaitSet,
  composeUpperBodyClip,
  resolveHumanoidRig,
  UE5_JOG_PROFILE,
  UE5_WALK_PROFILE,
} from './proceduralGait';

type BoneSpec = [name: string, parent: string | null, x: number, y: number, z: number];

// Tripo-style humanoid (Y up, +Z forward, +X = character's left), A-pose, ~0.92 units tall,
// mirroring the joint layout of public/models/fagatka.glb.
const SPEC: BoneSpec[] = [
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

/** Builds the skeleton with deliberately scrambled local bone axes (like real exported rigs). */
function buildRig(): { root: THREE.Group; bones: Map<string, THREE.Bone> } {
  const root = new THREE.Group();
  const bones = new Map<string, THREE.Bone>();
  const worldQuat = new Map<string, THREE.Quaternion>();
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (const [name, parent, x, y, z] of SPEC) {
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

test('proceduralGait: resolves a Tripo-style humanoid rig', () => {
  const { root } = buildRig();
  const rig = resolveHumanoidRig(root);
  assert.ok(rig);
  assert.equal(rig.hips.name, 'Hip');
  assert.deepEqual(
    rig.spine.map((b) => b.name),
    ['Waist', 'Spine01', 'Spine02']
  );
  assert.deepEqual(
    rig.neck.map((b) => b.name),
    ['NeckTwist01']
  );
  assert.equal(rig.left.thigh.name, 'L_Thigh');
  assert.equal(rig.right.toe?.name, 'R_ToeBase');
  assert.equal(rig.left.fingers.length, 2);
});

test('proceduralGait: rejects non-humanoid hierarchies', () => {
  const root = new THREE.Group();
  let parent: THREE.Object3D = root;
  for (let i = 0; i < 20; i++) {
    const b = new THREE.Bone();
    b.name = `Tail${i}`;
    parent.add(b);
    parent = b;
  }
  assert.equal(resolveHumanoidRig(root), null);
});

function sampleAnkle(
  root: THREE.Object3D,
  clip: THREE.AnimationClip,
  bone: THREE.Bone,
  phase: number
): THREE.Vector3 {
  const mixer = new THREE.AnimationMixer(root);
  const action = mixer.clipAction(clip);
  action.play();
  action.time = phase * clip.duration;
  mixer.update(0);
  root.updateMatrixWorld(true);
  const p = bone.getWorldPosition(new THREE.Vector3());
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  return p;
}

for (const profile of [UE5_WALK_PROFILE, UE5_JOG_PROFILE]) {
  test(`proceduralGait: ${profile.kind} plants the stance foot without sliding`, () => {
    const { root, bones } = buildRig();
    const rig = resolveHumanoidRig(root)!;
    const info = bakeGaitClip(root, rig, profile);

    assert.ok(info.maxLegExtension < 1.01, `leg over-extended: ${info.maxLegExtension}`);
    assert.ok(info.strideLength > 0.5 && info.strideLength < 1.5);

    // Foot-flat part of stance: the ankle must move backward at exactly stride / cycle
    // (in place clip) and stay at a constant height.
    const beta = profile.stanceFraction;
    const u0 = beta * (profile.heelRockerEnd + 0.03);
    const u1 = beta * (profile.heelOffStart - 0.03);
    const ankle = bones.get('L_Foot')!;
    const a0 = sampleAnkle(root, info.clip, ankle, u0);
    const a1 = sampleAnkle(root, info.clip, ankle, u1);
    const expectedDz = -(u1 - u0) * info.strideLength;
    assert.ok(Math.abs(a1.z - a0.z - expectedDz) < 0.004, `slide: ${a1.z - a0.z} vs ${expectedDz}`);
    assert.ok(Math.abs(a1.y - a0.y) < 0.003, `stance foot bobbing: ${a1.y - a0.y}`);

    // Swing foot clears the ground.
    const swing = sampleAnkle(root, info.clip, ankle, beta + (1 - beta) * 0.35);
    assert.ok(swing.y > a0.y + 0.02, 'swing foot should lift');

    // Seamless loop: first and last keyframes are identical.
    for (const track of info.clip.tracks) {
      const size = track.getValueSize();
      const n = track.values.length;
      for (let k = 0; k < size; k++) {
        assert.ok(Math.abs(track.values[k] - track.values[n - size + k]) < 1e-6, `${track.name} seam`);
      }
    }
  });
}

test('proceduralGait: left and right legs are half a cycle apart and arms counter-swing', () => {
  const { root, bones } = buildRig();
  const set = buildProceduralGaitSet(root)!;
  const clip = set.walk.clip;
  const l0 = sampleAnkle(root, clip, bones.get('L_Foot')!, 0.1);
  const r5 = sampleAnkle(root, clip, bones.get('R_Foot')!, 0.6);
  assert.ok(Math.abs(Math.abs(l0.x) - Math.abs(r5.x)) < 0.01);
  assert.ok(Math.abs(l0.y - r5.y) < 0.005);
  assert.ok(Math.abs(l0.z - r5.z) < 0.01);

  // At left heel strike (phase 0) the right hand is forward of the left hand.
  const lHand = sampleAnkle(root, clip, bones.get('L_Hand')!, 0);
  const rHand = sampleAnkle(root, clip, bones.get('R_Hand')!, 0);
  assert.ok(rHand.z > lHand.z + 0.03, `arms not counter-swinging: L ${lHand.z} R ${rHand.z}`);
  // Arms hang close to the body (A-pose removed).
  assert.ok(Math.abs(lHand.x) < 0.2 && Math.abs(rHand.x) < 0.2);
});

test('proceduralGait: an authored walk with root motion is measured and preferred over the baked one', () => {
  const { root } = buildRig();
  const baked = buildProceduralGaitSet(root)!;
  // Fake a mocap clip: the baked walk played twice, travelling forward (+Z) one stride per cycle.
  const src = baked.walk.clip;
  const dur = src.duration;
  const tracks = src.tracks.map((t) => {
    const times = Array.from(t.times, (v) => v).concat(Array.from(t.times, (v) => v + dur).slice(1));
    const size = t.getValueSize();
    const vals = Array.from(t.values).concat(Array.from(t.values).slice(size));
    if (t.name.endsWith('.position')) {
      for (let k = 0; k < times.length; k++) vals[k * 3 + 2] += (times[k] / dur) * baked.walk.strideLength;
      return new THREE.VectorKeyframeTrack(t.name, times, vals);
    }
    return new THREE.QuaternionKeyframeTrack(t.name, times, vals);
  });
  const mocapWalk = new THREE.AnimationClip('Walk_Loop', dur * 2, tracks);
  const run = new THREE.AnimationClip('run', 1, []);
  const set = buildProceduralGaitSet(root, [run, mocapWalk])!;
  assert.ok(set.authoredWalk, 'authored walk not picked up');
  assert.equal(set.authoredWalk!.clipName, 'Walk_Loop');
  assert.equal(set.authoredWalk!.cycles, 2);
  assert.ok(set.authoredWalk!.fromRootMotion);
  const rel = set.authoredWalk!.strideLength / baked.walk.strideLength;
  assert.ok(Math.abs(rel - 1) < 0.03, `stride ${rel}`);
  // Same left-foot phase origin as the baked cycle it was made from.
  const d = Math.abs(set.authoredWalk!.leftForwardAt * 2 - (set.walkCycle!.leftForwardAt % 1));
  assert.ok(Math.min(d, 1 - d) < 0.06, `phase ${set.authoredWalk!.leftForwardAt} vs ${set.walkCycle!.leftForwardAt}`);
  // The rig is back in its rest pose after measuring.
  const again = buildProceduralGaitSet(root)!;
  assert.ok(Math.abs(again.walk.strideLength - baked.walk.strideLength) < 1e-9);
});

function samplePose(
  root: THREE.Object3D,
  clip: THREE.AnimationClip,
  names: string[],
  bones: Map<string, THREE.Bone>,
  time = 0
): Record<string, THREE.Vector3> {
  const mixer = new THREE.AnimationMixer(root);
  const action = mixer.clipAction(clip);
  action.play();
  action.time = time;
  mixer.update(0);
  root.updateMatrixWorld(true);
  const out: Record<string, THREE.Vector3> = {};
  for (const n of names) out[n] = bones.get(n)!.getWorldPosition(new THREE.Vector3());
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  return out;
}

for (const pose of ['sit_cross', 'sit_trance'] as const) {
  test(`proceduralGait: ${pose} sits cross-legged on the ground`, () => {
    const { root, bones } = buildRig();
    const rig = resolveHumanoidRig(root)!;
    const info = bakePoseClip(root, rig, pose);
    assert.equal(info.clip.name, pose);
    const p = samplePose(
      root,
      info.clip,
      ['Hip', 'L_Thigh', 'R_Thigh', 'L_Calf', 'R_Calf', 'L_Foot', 'R_Foot', 'Head', 'L_Hand', 'R_Hand'],
      bones
    );
    const L = info.legLength;
    // Pelvis low: the hip joints sit ~0.22 leg lengths above the ground (standing: ~1 leg length).
    const hipH = (p.L_Thigh.y + p.R_Thigh.y) / 2 - info.groundHeight;
    assert.ok(hipH > 0.12 * L && hipH < 0.35 * L, `hip height ${hipH / L} L`);
    // Ankles near the ground, in front of the pelvis, crossed: each under the opposite knee.
    for (const side of ['L', 'R'] as const) {
      const other = side === 'L' ? 'R' : 'L';
      const foot = p[`${side}_Foot`];
      const ownKnee = p[`${side}_Calf`];
      const otherKnee = p[`${other}_Calf`];
      assert.ok(foot.y - info.groundHeight < 0.2 * L, `${side} ankle too high`);
      assert.ok(foot.z > p.Hip.z + 0.2 * L, `${side} ankle not in front`);
      assert.ok(Math.sign(foot.x) !== Math.sign(ownKnee.x), `${side} foot not crossed`);
      assert.ok(Math.abs(foot.x - otherKnee.x) < Math.abs(foot.x - ownKnee.x), `${side} foot not under the other knee`);
      // Knees out to the side and above the ankles.
      assert.ok(Math.abs(ownKnee.x) > 0.3 * L, `${side} knee not out`);
      assert.ok(ownKnee.y > foot.y, `${side} knee below ankle`);
      // Legs are bent, never over-extended.
      const thigh = p[`${side}_Thigh`];
      assert.ok(thigh.distanceTo(foot) < 0.9 * (thigh.distanceTo(ownKnee) + ownKnee.distanceTo(foot)));
    }
    // Upright torso, head above the pelvis; trance hangs the head and drops the hands into the lap.
    assert.ok(p.Head.y > p.Hip.y + 0.3 * L);
    if (pose === 'sit_trance') {
      assert.ok(Math.abs(p.L_Hand.x - p.R_Hand.x) < 0.5 * L, 'trance hands not in lap');
    }
    // Seamless loop.
    for (const track of info.clip.tracks) {
      const size = track.getValueSize();
      const n = track.values.length;
      for (let k = 0; k < size; k++) {
        assert.ok(Math.abs(track.values[k] - track.values[n - size + k]) < 1e-6, `${track.name} seam`);
      }
    }
  });
}

test('proceduralGait: composeUpperBodyClip keeps the seat and takes the torso from the gesture', () => {
  const { root, bones } = buildRig();
  const rig = resolveHumanoidRig(root)!;
  const seat = bakePoseClip(root, rig, 'sit_cross').clip;
  const walk = bakeGaitClip(root, rig, UE5_WALK_PROFILE).clip;
  const composed = composeUpperBodyClip(walk, seat, rig, 'sit_walk');
  assert.equal(composed.name, 'sit_walk');
  assert.ok(Math.abs(composed.duration - walk.duration) < 1e-9);

  const names = ['L_Foot', 'R_Foot', 'L_Calf', 'Hip', 'L_Hand', 'Head'];
  const seated = samplePose(root, seat, names, bones);
  const gesture = samplePose(root, walk, names, bones, walk.duration * 0.3);
  const mixed = samplePose(root, composed, names, bones, walk.duration * 0.3);
  // Legs and pelvis stay seated for the whole gesture.
  for (const n of ['L_Foot', 'R_Foot', 'L_Calf', 'Hip']) {
    assert.ok(mixed[n].distanceTo(seated[n]) < 1e-3, `${n} left the seat`);
  }
  // Spine, arms and head play the gesture's own tracks; the hands really move with it.
  for (const name of ['Waist', 'Spine02', 'L_Upperarm', 'R_Forearm', 'Head']) {
    const src = walk.tracks.find((t) => t.name === `${name}.quaternion`)!;
    const dst = composed.tracks.find((t) => t.name === `${name}.quaternion`)!;
    assert.deepEqual(Array.from(dst.values), Array.from(src.values), `${name} not from gesture`);
  }
  const later = samplePose(root, composed, names, bones, walk.duration * 0.8);
  assert.ok(later.L_Hand.distanceTo(mixed.L_Hand) > 0.01, 'hand frozen');
  assert.ok(gesture.L_Hand.y > 0);
  // No gesture position/scale tracks leak in (root motion would lift the seated body).
  const hipTracks = composed.tracks.filter((t) => t.name.endsWith('.position'));
  assert.deepEqual(hipTracks.map((t) => t.name), ['Hip.position']);
});
