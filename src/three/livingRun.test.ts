import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  addLivingRunClip,
  graftAnimationClipBetweenSlots,
  instantiateCustomGlb,
  type GlbTargetSlot,
} from './customGlbRegistry';
import { EASY_RUN_CLIP, LIVING_RUN_CLIP } from './livingRun';
import { resolveHumanoidRig } from './proceduralGait';
import {
  computeTargetSpeed,
  RUN_ANIM_SPEED_THRESHOLD,
} from '../game/locomotion';
import { BASE_MOVE_SPEED } from '../game/rules';
import { framesOf, loadPlayers, mean, PLAYERS, spread } from './playerTestKit';

// The run is tuned for one mocap on one character, so it is tested on the shipped models.
before(loadPlayers);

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
