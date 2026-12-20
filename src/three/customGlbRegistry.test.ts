import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  createAmbientGestureScheduler,
  createPlayerIdleBreaker,
  measureLegLength,
  parentQuaternionSampler,
  retargetClipTracks,
} from './customGlbRegistry';
import { buildRig as buildTripoRig } from './testRigFixture';

type BoneSpec = [name: string, parent: string | null, x: number, y: number, z: number];

/**
 * Tripo-style bone layout (names as in every character GLB of the game), with the leg chain
 * scaled so source and target rigs have a deliberately different stature.
 */
function buildRig(legScale: number): { root: THREE.Group; bones: Map<string, THREE.Bone> } {
  const spec: BoneSpec[] = [
    ['BoneRoot', null, 0, 0, 0],
    ['Hip', 'BoneRoot', 0, 0.54 * legScale, 0.004],
    ['Pelvis', 'Hip', 0.001 * legScale, 0.019, 0],
    ['L_Thigh', 'Pelvis', 0.053, -0.046 * legScale, -0.002],
    ['L_Calf', 'L_Thigh', 0.008, -0.222 * legScale, -0.004],
    ['L_Foot', 'L_Calf', 0.003, -0.223 * legScale, -0.015],
    ['Waist', 'Hip', 0, 0.055, -0.002],
    ['Spine01', 'Waist', 0, 0.059 * legScale, -0.004],
    ['Head', 'Spine01', 0, 0.152, -0.005],
  ];
  const root = new THREE.Group();
  const bones = new Map<string, THREE.Bone>();
  for (const [name, parent, x, y, z] of spec) {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    if (parent) bones.get(parent)!.add(bone);
    else root.add(bone);
    bones.set(name, bone);
  }
  root.updateMatrixWorld(true);
  return { root, bones };
}

function sourceClip(src: Map<string, THREE.Bone>): THREE.AnimationClip {
  const times = [0, 0.5, 1];
  const hipRest = src.get('Hip')!.position;
  const pelvisRest = src.get('Pelvis')!.position;
  const tracks: THREE.KeyframeTrack[] = [
    // The one translation track that carries real motion: a 0.05-unit vertical bob.
    new THREE.VectorKeyframeTrack(
      'Hip.position',
      times,
      [
        hipRest.x, hipRest.y, hipRest.z,
        hipRest.x, hipRest.y + 0.05, hipRest.z,
        hipRest.x, hipRest.y, hipRest.z,
      ]
    ),
    // A baked rest-pose constant of the SOURCE rig: must not travel to the target.
    new THREE.VectorKeyframeTrack(
      'Pelvis.position',
      times,
      [
        pelvisRest.x, pelvisRest.y, pelvisRest.z,
        pelvisRest.x, pelvisRest.y, pelvisRest.z,
        pelvisRest.x, pelvisRest.y, pelvisRest.z,
      ]
    ),
    new THREE.VectorKeyframeTrack('L_Thigh.scale', times, [1, 1, 1, 1, 1, 1, 1, 1, 1]),
    new THREE.QuaternionKeyframeTrack(
      'Pelvis.quaternion',
      times,
      [0, 0, 0, 1, 0, 0.1, 0, 0.99498743710662, 0, 0, 0, 1]
    ),
    new THREE.QuaternionKeyframeTrack(
      'Head.quaternion',
      times,
      [0, 0, 0, 1, 0.2, 0, 0, 0.9797958971132712, 0, 0, 0, 1]
    ),
    // A bone the target rig does not have.
    new THREE.QuaternionKeyframeTrack(
      'L_Wing.quaternion',
      times,
      [0, 0, 0, 1, 0, 0, 0.3, 0.9539392014169456, 0, 0, 0, 1]
    ),
  ];
  return new THREE.AnimationClip('idle', 1, tracks);
}

test('measureLegLength: measures the hip-to-ankle chain and scales with the rig', () => {
  const short = measureLegLength(buildRig(1).root);
  const tall = measureLegLength(buildRig(1.2).root);
  assert.ok(short && tall);
  assert.ok(Math.abs(short - (0.222 + 0.223)) < 0.03, `short leg ${short}`);
  assert.ok(tall > short * 1.15, `tall ${tall} vs short ${short}`);
  assert.equal(measureLegLength(new THREE.Group()), null);
});

test('retargetClipTracks: drops scale and non-root translation tracks', () => {
  const src = buildRig(1);
  const dst = buildRig(1.2);
  const clip = retargetClipTracks(sourceClip(src.bones), src.root, dst.root);
  assert.ok(clip);

  const names = clip.tracks.map((t) => t.name);
  assert.equal(names.filter((n) => n.endsWith('.scale')).length, 0);
  assert.deepEqual(
    names.filter((n) => n.endsWith('.position')),
    ['Hip.position']
  );
  // Bones missing on the target are skipped, the rest come through.
  assert.ok(!names.includes('L_Wing.quaternion'));
  assert.ok(names.includes('Pelvis.quaternion'));
  assert.ok(names.includes('Head.quaternion'));
  assert.equal(clip.duration, 1);
  assert.equal(clip.name, 'idle');
});

test('retargetClipTracks: the target keeps its own rest-pose proportions', () => {
  const src = buildRig(1);
  const dst = buildRig(1.2);
  const dstPelvisRest = dst.bones.get('Pelvis')!.position.clone();
  const srcPelvisRest = src.bones.get('Pelvis')!.position.clone();
  assert.ok(
    Math.abs(dstPelvisRest.x - srcPelvisRest.x) > 1e-5,
    'the two rigs must differ for this test to mean anything'
  );

  const clip = retargetClipTracks(sourceClip(src.bones), src.root, dst.root);
  assert.ok(clip);
  const mixer = new THREE.AnimationMixer(dst.root);
  mixer.clipAction(clip).play();
  mixer.update(0.5);

  // Playing the grafted clip must not stamp the source's skeleton offsets onto the target.
  assert.ok(
    dst.bones.get('Pelvis')!.position.distanceTo(dstPelvisRest) < 1e-6,
    `Pelvis drifted to ${JSON.stringify(dst.bones.get('Pelvis')!.position)}`
  );
});

test('retargetClipTracks: hip translation is re-anchored and scaled by leg length', () => {
  const src = buildRig(1);
  const dst = buildRig(1.2);
  const clip = retargetClipTracks(sourceClip(src.bones), src.root, dst.root);
  assert.ok(clip);

  const hipTrack = clip.tracks.find((t) => t.name === 'Hip.position');
  assert.ok(hipTrack);
  const srcHip = src.bones.get('Hip')!.position;
  const dstHip = dst.bones.get('Hip')!.position;
  const ratio = measureLegLength(dst.root)! / measureLegLength(src.root)!;
  assert.ok(ratio > 1.15, `ratio ${ratio}`);

  // Frame 0 and 2 sit on the target's rest pose, frame 1 is the bob scaled by the leg ratio.
  const v = hipTrack.values;
  assert.ok(Math.abs(v[1] - dstHip.y) < 1e-6, `frame 0 y ${v[1]} vs rest ${dstHip.y}`);
  assert.ok(Math.abs(v[7] - dstHip.y) < 1e-6, `frame 2 y ${v[7]} vs rest ${dstHip.y}`);
  assert.ok(Math.abs(v[4] - (dstHip.y + 0.05 * ratio)) < 1e-6, `frame 1 y ${v[4]}`);
  // Without re-anchoring the hip would sit at the SOURCE height (the rigs differ).
  assert.ok(Math.abs(v[1] - srcHip.y) > 0.05, 'hip was not re-anchored on the target rest pose');
});

test('retargetClipTracks: carries motion between exports with different bone axes', () => {
  // Same joints, other local axes on every bone (BoneRoot included), like Fagatka's two models.
  const src = buildTripoRig(7);
  const dst = buildTripoRig(29);
  const times = [0, 1];
  const tracks: THREE.KeyframeTrack[] = [];
  const turn = (name: string, axis: THREE.Vector3, deg: number) => {
    const b = src.bones.get(name)!;
    const parentWorld = b.parent!.getWorldQuaternion(new THREE.Quaternion());
    const local = axis.clone().applyQuaternion(parentWorld.clone().invert()).normalize();
    const posed = new THREE.Quaternion().setFromAxisAngle(local, (deg * Math.PI) / 180).multiply(b.quaternion);
    tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, [...b.quaternion.toArray(), ...posed.toArray()]));
  };
  // Every bone keyed at rest (as Tripo clips do), a few of them moving.
  for (const [name, b] of src.bones) {
    if (['BoneRoot', 'Hip', 'L_Thigh', 'L_Calf', 'Spine02', 'L_Upperarm'].includes(name)) continue;
    tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, [...b.quaternion.toArray(), ...b.quaternion.toArray()]));
  }
  turn('BoneRoot', new THREE.Vector3(0, 1, 0), 0);
  turn('Hip', new THREE.Vector3(0, 0, 1), 8);
  turn('L_Thigh', new THREE.Vector3(1, 0, 0), -35);
  turn('L_Calf', new THREE.Vector3(1, 0, 0), 50);
  turn('Spine02', new THREE.Vector3(1, 0, 0), 12);
  turn('L_Upperarm', new THREE.Vector3(0, 0, 1), -40);
  const hip = src.bones.get('Hip')!.position;
  tracks.push(new THREE.VectorKeyframeTrack('Hip.position', times, [...hip.toArray(), hip.x, hip.y - 0.03, hip.z]));
  const clip = new THREE.AnimationClip('crouch', 1, tracks);

  const grafted = retargetClipTracks(clip, src.root, dst.root);
  assert.ok(grafted);
  const play = (rig: { root: THREE.Group }, c: THREE.AnimationClip) => {
    const mixer = new THREE.AnimationMixer(rig.root);
    const action = mixer.clipAction(c);
    action.play();
    action.time = 1;
    mixer.update(0);
    rig.root.updateMatrixWorld(true);
  };
  play(src, clip);
  play(dst, grafted);
  for (const name of ['Hip', 'L_Calf', 'L_Foot', 'R_Foot', 'Head', 'L_Hand', 'R_Hand']) {
    const a = src.bones.get(name)!.getWorldPosition(new THREE.Vector3());
    const b = dst.bones.get(name)!.getWorldPosition(new THREE.Vector3());
    assert.ok(a.distanceTo(b) < 1e-4, `${name}: ${a.distanceTo(b).toFixed(4)} away from the source pose`);
  }
});

test('retargetClipTracks: an A-pose clip lands on a T-pose rig with the arms down', () => {
  // Kondzio and Fagatka rest in an A-pose, Danek Jasnowidz in a T-pose: a clip keyed at the
  // source's rest must hang the target's arms the same way, not keep them level.
  const src = buildTripoRig(7);
  const dst = buildTripoRig(29, true);
  const times = [0, 1];
  const tracks: THREE.KeyframeTrack[] = [];
  for (const [name, b] of src.bones) {
    const posed = b.quaternion.clone();
    if (name === 'L_Forearm') {
      const parentWorld = b.parent!.getWorldQuaternion(new THREE.Quaternion());
      const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(parentWorld.invert()).normalize();
      posed.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, -0.9));
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, [...b.quaternion.toArray(), ...posed.toArray()]));
  }
  const clip = new THREE.AnimationClip('elbow', 1, tracks);
  const grafted = retargetClipTracks(clip, src.root, dst.root);
  assert.ok(grafted);
  const restHand = dst.bones.get('L_Hand')!.getWorldPosition(new THREE.Vector3());
  for (const time of [0, 1]) {
    for (const [rig, c] of [[src, clip], [dst, grafted]] as const) {
      const mixer = new THREE.AnimationMixer(rig.root);
      const action = mixer.clipAction(c);
      action.play();
      action.time = time;
      mixer.update(0);
      rig.root.updateMatrixWorld(true);
    }
    for (const name of ['L_Forearm', 'L_Hand', 'L_Index2', 'R_Hand', 'R_Pinky2', 'L_Foot']) {
      const a = src.bones.get(name)!.getWorldPosition(new THREE.Vector3());
      const b = dst.bones.get(name)!.getWorldPosition(new THREE.Vector3());
      // Shortest arcs leave the forearm's roll a fraction of a degree off: < 2 mm on a 0.92 rig.
      assert.ok(a.distanceTo(b) < 2e-3, `t=${time} ${name}: ${a.distanceTo(b).toFixed(4)} away from the source pose`);
    }
  }
  const hand = dst.bones.get('L_Hand')!.getWorldPosition(new THREE.Vector3());
  assert.ok(restHand.y - hand.y > 0.15, `the T-pose hand dropped only ${(restHand.y - hand.y).toFixed(3)}`);
});

test('parentQuaternionSampler: follows the root rotation the clip keys, not the rest pose', () => {
  // A grafted clip turns BoneRoot its own way (another export's axes): the in-place pass must read
  // Hip travel in that frame, sampled per key.
  const { root, bones } = buildTripoRig(7);
  const boneRoot = bones.get('BoneRoot')!;
  const turned = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2).multiply(boneRoot.quaternion);
  const clip = new THREE.AnimationClip('graft', 1, [
    new THREE.QuaternionKeyframeTrack('BoneRoot.quaternion', [0, 1], [...boneRoot.quaternion.toArray(), ...turned.toArray()]),
  ]);
  const at = parentQuaternionSampler(clip, bones.get('Hip')!, root);
  const q = new THREE.Quaternion();
  assert.ok(at(0, q).angleTo(boneRoot.quaternion) < 1e-6, 'rest at the first key');
  assert.ok(at(1, q).angleTo(turned) < 1e-6, 'keyed rotation at the last key');
  assert.ok(Math.abs(at(0.5, q).angleTo(boneRoot.quaternion) - Math.PI / 4) < 1e-4, 'slerped between keys');
  // Ancestors the clip does not key keep the model's own rotation.
  const calf = parentQuaternionSampler(clip, bones.get('L_Calf')!, root);
  const thighWorld = turned.clone().multiply(bones.get('Hip')!.quaternion).multiply(bones.get('Pelvis')!.quaternion).multiply(bones.get('L_Thigh')!.quaternion);
  assert.ok(calf(1, q).angleTo(thighWorld) < 1e-6, 'unkeyed ancestors use their own rotation');
});

test('retargetClipTracks: returns null when no track survives', () => {
  const src = buildRig(1);
  const clip = new THREE.AnimationClip('idle', 1, [
    new THREE.QuaternionKeyframeTrack('L_Wing.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
  ]);
  assert.equal(retargetClipTracks(clip, src.root, buildRig(1).root), null);
});

function seededRng(values: readonly number[]): () => number {
  let i = 0;
  return () => values[i++ % values.length];
}

test('ambientGestures: fires once the delay elapses and never repeats a gesture back to back', () => {
  const scheduler = createAmbientGestureScheduler(
    { clips: ['look_around', 'fold_arms', 'agree'], minDelaySec: 10, maxDelaySec: 20 },
    seededRng([0])
  );
  assert.ok(scheduler);

  assert.equal(scheduler.update(9.5, false), null);
  assert.equal(scheduler.update(0.4, false), null);
  // rng 0 => wait = minDelaySec, pick index 0
  assert.equal(scheduler.update(0.2, false), 'look_around');
  assert.equal(scheduler.update(5, false), null);
  // The same index is drawn every time here, so the scheduler steps on instead of repeating.
  let previous = 'look_around';
  for (let i = 0; i < 6; i++) {
    const next = scheduler.update(10, false);
    assert.ok(next, `gesture ${i} did not fire`);
    assert.notEqual(next, previous, `gesture ${i} repeated ${previous}`);
    previous = next;
  }
});

test('ambientGestures: the delay is drawn from the configured range', () => {
  const scheduler = createAmbientGestureScheduler(
    { clips: ['a', 'b'], minDelaySec: 10, maxDelaySec: 20 },
    seededRng([1, 0.5])
  );
  assert.ok(scheduler);
  // rng 1 => wait = maxDelaySec
  assert.equal(scheduler.update(19.5, false), null);
  assert.ok(scheduler.update(0.6, false));
});

test('ambientGestures: stays quiet while another animation drives the character', () => {
  const scheduler = createAmbientGestureScheduler(
    { clips: ['a', 'b'], minDelaySec: 10, maxDelaySec: 10 },
    seededRng([0])
  );
  assert.ok(scheduler);
  assert.equal(scheduler.update(60, true), null);
  assert.equal(scheduler.update(60, true), null);
  // The countdown did not advance while busy.
  assert.equal(scheduler.update(9.5, false), null);
  assert.ok(scheduler.update(1, false));
});

test('ambientGestures: reset restarts the countdown, and an empty pool yields no scheduler', () => {
  const scheduler = createAmbientGestureScheduler(
    { clips: ['a', 'b'], minDelaySec: 10, maxDelaySec: 10 },
    seededRng([0])
  );
  assert.ok(scheduler);
  assert.ok(scheduler.update(10, false));
  scheduler.reset();
  assert.equal(scheduler.update(9.5, false), null);
  assert.ok(scheduler.update(1, false));

  assert.equal(
    createAmbientGestureScheduler({ clips: [], minDelaySec: 5, maxDelaySec: 9 }),
    null
  );
});

test('createPlayerIdleBreaker: looks around after standing a while, never while busy or moving', () => {
  const breaker = createPlayerIdleBreaker({ clips: ['look_around'], minDelaySec: 14, maxDelaySec: 14 }, () => 0)!;
  const idle = { standing: true, busy: false, oneShotActive: false };
  const run = (secs: number, state: typeof idle) => {
    const started: string[] = [];
    let cancelled = false;
    for (let t = 0; t < secs; t += 0.1) {
      const step = breaker.update(0.1, state);
      cancelled ||= step.cancel;
      if (step.start) {
        // The animator now plays it: stop here, the caller says what happens next.
        started.push(step.start);
        break;
      }
    }
    return { started, cancelled };
  };
  // 13 s standing: not yet; walking resets the countdown.
  assert.deepEqual(run(13, idle).started, []);
  run(1, { ...idle, standing: false });
  assert.deepEqual(run(13, idle).started, []);
  // A long conversation never triggers it, and the countdown starts over after it.
  run(1, idle);
  assert.deepEqual(run(60, { ...idle, busy: true }).started, []);
  assert.deepEqual(run(13, idle).started, []);
  assert.deepEqual(run(1.2, idle).started, ['look_around']);
  // Moving off during the breaker fades it out.
  assert.equal(run(0.2, { ...idle, oneShotActive: true, standing: false }).cancelled, true);
  // So does a conversation starting.
  assert.deepEqual(run(15, idle).started, ['look_around']);
  assert.equal(run(0.2, { ...idle, oneShotActive: true, busy: true }).cancelled, true);
  // A conversation gesture playing does not count as standing idle.
  breaker.external();
  assert.deepEqual(run(30, { ...idle, oneShotActive: true }).started, []);
});
