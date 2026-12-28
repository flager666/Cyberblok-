import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import {
  addLivingRunClip,
  getCustomGlbClip,
  graftAnimationClipBetweenSlots,
  instantiateCustomGlb,
  registerCustomGlbFromBuffer,
  type GlbTargetSlot,
} from './customGlbRegistry';
import { EASY_RUN_CLIP, LIVING_RUN_CLIP } from './livingRun';
import { resolveHumanoidRig } from './proceduralGait';
import {
  computeTargetSpeed,
  RUN_ANIM_SPEED_THRESHOLD,
} from '../game/locomotion';
import { BASE_MOVE_SPEED } from '../game/rules';

// The run is tuned for one mocap on one character, so it is tested on the shipped models.

/** A shipped GLB without its materials (Node has no image decoder). */
function modelBuffer(file: string): ArrayBuffer {
  const glb = readFileSync(new URL(`../../public/models/${file}`, import.meta.url));
  const jsonLength = glb.readUInt32LE(12);
  const gltf = JSON.parse(glb.subarray(20, 20 + jsonLength).toString());
  for (const key of ['materials', 'textures', 'images', 'samplers', 'extensionsUsed', 'extensionsRequired']) {
    delete gltf[key];
  }
  for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) delete primitive.material;
  let json = JSON.stringify(gltf);
  while (Buffer.byteLength(json) % 4) json += ' ';
  const body = Buffer.from(json);
  const rest = glb.subarray(20 + jsonLength);
  const head = Buffer.alloc(20);
  head.write('glTF', 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + body.length + rest.length, 8);
  head.writeUInt32LE(body.length, 12);
  head.write('JSON', 16);
  const out = new Uint8Array(20 + body.length + rest.length);
  out.set(head, 0);
  out.set(body, 20);
  out.set(rest, 20 + body.length);
  return out.buffer;
}

const PLAYERS = ['player', 'player_underwear'] as const;
const DEG = 180 / Math.PI;

before(async () => {
  (globalThis as { self?: unknown }).self ??= globalThis;
  const options = { scale: 1, rotationYDeg: 0, applyCelShading: false, lockRootMotion: true, animationMode: 'auto' as const };
  await registerCustomGlbFromBuffer('player', 't', 'fagatka.glb', modelBuffer('fagatka.glb'), options);
  await registerCustomGlbFromBuffer('player_underwear', 't', 'fagatka_rano.glb', modelBuffer('fagatka_rano.glb'), options);
  await registerCustomGlbFromBuffer('hologram', 't', 'kondzio.glb', modelBuffer('kondzio.glb'), { ...options, animationMode: 'loop' });
  for (const clip of ['wait', 'walk']) graftAnimationClipBetweenSlots('player', 'player_underwear', new RegExp(`^${clip}$`));
});

interface Frame {
  hips: THREE.Vector3;
  lean: number;
  headTilt: number;
  sides: Array<{ knee: number; elbow: number; ankle: THREE.Vector3; toe: THREE.Vector3; hand: THREE.Vector3; elbowOut: number }>;
  joints: THREE.Vector3[];
}

function poser(slot: GlbTargetSlot) {
  const { model } = instantiateCustomGlb(slot, null)!;
  const rig = resolveHumanoidRig(model)!;
  const at = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  const read = (): Frame => {
    model.updateMatrixWorld(true);
    const hips = at(rig.hips);
    const neck = at(rig.neck[0]).sub(hips);
    const face = new THREE.Vector3(0, 1, 0).applyQuaternion(headTurn());
    return {
      hips,
      lean: Math.atan2(neck.z, neck.y) * DEG,
      headTilt: Math.atan2(face.z, face.y) * DEG,
      sides: ([rig.left, rig.right] as const).map((s, i) => {
        const joint = (a: THREE.Object3D, b: THREE.Object3D, c: THREE.Object3D) =>
          at(a).sub(at(b)).angleTo(at(c).sub(at(b))) * DEG;
        return {
          knee: joint(s.thigh, s.calf, s.foot),
          elbow: joint(s.upperarm, s.forearm, s.hand),
          ankle: at(s.foot),
          toe: at(s.toe!),
          hand: at(s.hand),
          elbowOut: (i === 0 ? 1 : -1) * (at(s.forearm).x - hips.x),
        };
      }),
      joints: [rig.head, rig.left.hand, rig.right.hand, rig.left.foot, rig.right.foot, rig.hips].map(at),
    };
  };
  model.updateMatrixWorld(true);
  const headRest = rig.head.getWorldQuaternion(new THREE.Quaternion()).invert();
  const headTurn = () => rig.head.getWorldQuaternion(new THREE.Quaternion()).multiply(headRest);
  const height = new THREE.Box3().setFromPoints([at(rig.head), at(rig.left.toe!)]).getSize(new THREE.Vector3()).y;
  return { model, rig, read, rest: read(), height };
}

function framesOf(slot: GlbTargetSlot, clipName: string, count = 48) {
  const p = poser(slot);
  const clip = getCustomGlbClip(slot, clipName, p.model)!;
  assert.ok(clip, `${slot} has no ${clipName}`);
  const mixer = new THREE.AnimationMixer(p.model);
  const action = mixer.clipAction(clip).play();
  const frames: Frame[] = [];
  for (let i = 0; i < count; i++) {
    action.time = (i / count) * clip.duration;
    mixer.update(0);
    frames.push(p.read());
  }
  return { ...p, clip, frames };
}

const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

test('livingRun: without the mocap the IK jog stays in place', () => {
  assert.equal(addLivingRunClip('player'), false);
  assert.ok(instantiateCustomGlb('player', null)!.animator);
});

test('livingRun: bakes the run once the mocap is there', () => {
  for (const slot of PLAYERS) {
    assert.equal(graftAnimationClipBetweenSlots('hologram', slot, /\brun\b/i), true);
    assert.equal(addLivingRunClip(slot), true, slot);
    assert.equal(addLivingRunClip(slot), true, 'a second call changes nothing');
  }
});

for (const slot of PLAYERS) {
  for (const clipName of [LIVING_RUN_CLIP, EASY_RUN_CLIP]) {
    test(`livingRun: ${slot} ${clipName} loops without a jump, left like right`, () => {
      const { frames, height } = framesOf(slot, clipName);
      const steps = frames.map((f, i) => {
        const next = frames[(i + 1) % frames.length];
        return Math.max(...f.joints.map((p, j) => p.distanceTo(next.joints[j])));
      });
      const seam = steps[steps.length - 1];
      assert.ok(seam < 1.3 * Math.max(...steps.slice(0, -1)), `jump at the seam: ${seam.toFixed(4)}`);
      // Half a cycle later the other side does the same.
      frames.forEach((f, i) => {
        const g = frames[(i + frames.length / 2) % frames.length];
        assert.ok(Math.abs(f.sides[0].knee - g.sides[1].knee) < 8, `knees differ @${i}`);
        assert.ok(Math.abs(f.sides[0].hand.y - g.sides[1].hand.y) < 0.03 * height, `hands differ @${i}`);
      });
    });

    test(`livingRun: ${slot} ${clipName} holds an easy posture`, () => {
      const { frames, rest } = framesOf(slot, clipName);
      const lean = mean(frames.map((f) => f.lean)) - rest.lean;
      assert.ok(lean > 8 && lean < 20, `lean ${lean.toFixed(1)}°`);
      for (const f of frames) {
        assert.ok(Math.abs(f.headTilt) < 12, `head tips ${f.headTilt.toFixed(1)}°`);
        for (const s of f.sides) {
          assert.ok(s.elbow > 65 && s.elbow < 115, `elbow ${s.elbow.toFixed(0)}°`);
          assert.ok(s.knee < 172, `knee locks: ${s.knee.toFixed(0)}°`);
        }
      }
      // It moves: the trunk works, knees fold, elbows give.
      assert.ok(spread(frames.map((f) => f.sides[0].knee)) > 55);
      assert.ok(spread(frames.map((f) => f.sides[0].elbow)) > 8);
      assert.ok(spread(frames.map((f) => f.hips.y)) > 0.01);
    });

    test(`livingRun: ${slot} ${clipName} keeps the feet on the floor`, () => {
      const { frames, rest } = framesOf(slot, clipName);
      const floor = Math.min(...rest.sides.map((s) => s.toe.y));
      const lowest = frames.map((f) => Math.min(...f.sides.map((s) => s.toe.y)) - floor);
      assert.ok(Math.min(...lowest) > -0.02, `toes sink ${Math.min(...lowest).toFixed(3)}`);
      assert.ok(Math.min(...lowest) < 0.015, `never touches down: ${Math.min(...lowest).toFixed(3)}`);
    });
  }
}

/** Runs the real player animator at a steady speed and watches the feet on the ground. */
function runAt(slot: GlbTargetSlot, speed: number, seconds = 3) {
  const inst = instantiateCustomGlb(slot, null)!;
  const rig = resolveHumanoidRig(inst.model)!;
  const dt = 1 / 60;
  const steps: number[] = [];
  const track: Array<{ t: number; toes: THREE.Vector3[] }> = [];
  let z = 0;
  for (let t = 0; t < seconds; t += dt) {
    z += speed * dt;
    inst.root.position.z = z;
    inst.animator!.update(dt, true, speed, speed >= RUN_ANIM_SPEED_THRESHOLD);
    inst.root.updateMatrixWorld(true);
    if (t < 1.2) {
      inst.animator!.consumeFootstep!();
      continue;
    }
    if (inst.animator!.consumeFootstep!()) steps.push(t);
    track.push({
      t,
      toes: [rig.left.toe!, rig.right.toe!].map((b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld)),
    });
  }
  const low = Math.min(...track.flatMap((f) => f.toes.map((p) => p.y)));
  const slides: number[] = [];
  for (let i = 1; i < track.length; i++) {
    for (const side of [0, 1]) {
      const a = track[i - 1].toes[side];
      const b = track[i].toes[side];
      if (a.y < low + 0.012 && b.y < low + 0.012) slides.push(Math.abs(b.z - a.z) / dt);
    }
  }
  return { steps, slide: mean(slides), low, track };
}

const sprint = computeTargetSpeed(BASE_MOVE_SPEED, 1, true);
const wornOut = computeTargetSpeed(BASE_MOVE_SPEED * 0.8, 1, true, true);

test('livingRun: in the game the planted foot does not skate, at full and at worn-out pace', () => {
  for (const speed of [sprint, wornOut]) {
    const { slide } = runAt('player', speed);
    assert.ok(slide < 0.12 * speed, `foot slides at ${slide.toFixed(2)} of ${speed.toFixed(2)} tiles/s`);
  }
});

test('livingRun: an easy cadence when she runs, no slow motion when she is worn out', () => {
  for (const speed of [sprint, wornOut]) {
    const { steps } = runAt('player', speed, 5);
    const perMinute = (60 * (steps.length - 1)) / (steps[steps.length - 1] - steps[0]);
    assert.ok(perMinute > 135 && perMinute < 175, `${perMinute.toFixed(0)} steps/min at ${speed.toFixed(2)}`);
  }
});

test('livingRun: the step sounds as the foot lands', () => {
  const { steps, track, low } = runAt('player', sprint, 4);
  assert.ok(steps.length > 5);
  for (const t of steps) {
    const near = track.filter((f) => Math.abs(f.t - t) < 0.05);
    const lowest = Math.min(...near.flatMap((f) => f.toes.map((p) => p.y)));
    assert.ok(lowest < low + 0.03, `step at ${t.toFixed(2)} s with both feet in the air`);
  }
});
