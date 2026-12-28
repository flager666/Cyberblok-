import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { addLivingWalkClips, getCustomGlbSlotSummary } from './customGlbRegistry';
import { EASY_WALK_CLIP, LIVING_WALK_CLIP } from './livingWalk';
import { framesOf, loadPlayers, mean, perform, PLAYERS, slides, spread } from './playerTestKit';
import { computeTargetSpeed } from '../game/locomotion';
import { BASE_MOVE_SPEED } from '../game/rules';

before(loadPlayers);

/** What is wrong with a walk: empty when she walks upright and loosely. */
function problems({ frames, rest, height }: ReturnType<typeof framesOf>, { ease = 1, cycles = 1 } = {}): string[] {
  const out: string[] = [];
  const expect = (ok: boolean, what: string) => {
    if (!ok) out.push(what);
  };
  const steps = frames.map((f, i) => {
    const next = frames[(i + 1) % frames.length];
    return Math.max(...f.joints.map((p, j) => p.distanceTo(next.joints[j])));
  });
  expect(steps[steps.length - 1] < 1.3 * Math.max(...steps.slice(0, -1)), 'jumps at the seam');
  const half = frames.length / 2 / cycles;
  const uneven = Math.max(...frames.map((f, i) => Math.abs(f.sides[0].knee - frames[(i + half) % frames.length].sides[1].knee)));
  expect(uneven < 8, `knees differ by ${uneven.toFixed(0)}°`);
  // Standing, her neck is a little behind her hips; walking, the trunk comes over them.
  const lean = mean(frames.map((f) => f.lean)) - rest.lean;
  expect(lean > 3 && lean < 9, `leans ${lean.toFixed(1)}°`);
  const nod = Math.max(...frames.map((f) => Math.abs(f.headTilt)));
  expect(nod < 7, `head tips ${nod.toFixed(1)}°`);
  for (const i of [0, 1]) {
    const swing = spread(frames.map((f) => f.sides[i].hand.z - f.hips.z)) / height;
    expect(swing > 0.24 * ease && swing < 0.55, `hand swings ${swing.toFixed(2)} of her height`);
    const elbows = frames.map((f) => f.sides[i].elbow);
    expect(Math.min(...elbows) > 130 && Math.max(...elbows) < 176, 'elbow locks or folds');
    expect(spread(elbows) > 6 * ease, `elbow gives only ${spread(elbows).toFixed(0)}°`);
    expect(Math.max(...frames.map((f) => f.sides[i].knee)) < 178.5, 'knee locks');
  }
  const floor = Math.min(...rest.sides.map((s) => s.toe.y));
  const low = frames.map((f) => Math.min(...f.sides.map((s) => s.toe.y)) - floor);
  expect(Math.min(...low) > -0.02 && Math.max(...low) < 0.02, `feet off the floor by ${Math.min(...low).toFixed(3)}..${Math.max(...low).toFixed(3)}`);
  return out;
}

test('livingWalk: is baked over the mocap once', () => {
  for (const slot of PLAYERS) {
    assert.equal(addLivingWalkClips(slot), true, slot);
    const names = getCustomGlbSlotSummary(slot)!.animationNames;
    assert.equal(addLivingWalkClips(slot), true);
    assert.deepEqual(getCustomGlbSlotSummary(slot)!.animationNames, names);
  }
  assert.equal(addLivingWalkClips('hologram'), false);
});

for (const slot of PLAYERS) {
  test(`livingWalk: ${slot} walks upright and loosely`, () => {
    assert.deepEqual(problems(framesOf(slot, LIVING_WALK_CLIP)), []);
    assert.deepEqual(problems(framesOf(slot, EASY_WALK_CLIP), { ease: 0.7 }), []);
  });
}

test('livingWalk: the mocap walk it replaces does not pass', () => {
  const found = problems(framesOf('player', 'walk'), { cycles: 2 });
  assert.ok(found.some((p) => p.startsWith('leans')), found.join('; '));
  assert.ok(found.some((p) => p.startsWith('hand swings')), found.join('; '));
});

test('livingWalk: longer steps, a calmer cadence', () => {
  const cadence = (figurine: boolean, analog: number) => {
    const speed = computeTargetSpeed(BASE_MOVE_SPEED, analog, false);
    const track = perform('player', [{ seconds: 6, go: 0, speed }], { figurine }).filter((m) => m.t > 1.5);
    const steps = track.filter((m) => m.stepped).map((m) => m.t);
    return (60 * (steps.length - 1)) / (steps[steps.length - 1] - steps[0]);
  };
  const full = cadence(false, 1);
  assert.ok(full > 108 && full < 122, `${full.toFixed(0)} steps/min`);
  // A lightly tilted stick: shorter steps, not slow motion.
  const stroll = cadence(false, 0.3);
  assert.ok(stroll > 65 && stroll < full, `${stroll.toFixed(0)} steps/min at a stroll`);
});

test('livingWalk: the foot stays where it stands', () => {
  for (const analog of [0.3, 1]) {
    const speed = computeTargetSpeed(BASE_MOVE_SPEED, analog, false);
    const track = perform('player', [{ seconds: 4, go: 0, speed }]).filter((m) => m.t > 1);
    assert.ok(mean(slides(track)) < 0.02 * speed, `${mean(slides(track)).toFixed(3)} tiles/s`);
  }
});
