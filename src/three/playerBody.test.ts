import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { addLivingRunClip, addLivingWalkClips, graftAnimationClipBetweenSlots } from './customGlbRegistry';
import { setMotionLibrary } from './motionLibrary';
import { DEG, jerk, loadPlayers, loadRecordings, mean, perform, PLAYERS, slides, spread, type Leg, type Moment } from './playerTestKit';
import { computeTargetSpeed } from '../game/locomotion';
import type { Manner } from '../game/manner';
import { BASE_MOVE_SPEED } from '../game/rules';

before(async () => {
  await loadPlayers();
  for (const slot of PLAYERS) {
    assert.ok(graftAnimationClipBetweenSlots('hologram', slot, /\brun\b/i));
    assert.ok(addLivingRunClip(slot));
    assert.ok(addLivingWalkClips(slot));
  }
});

const walk = computeTargetSpeed(BASE_MOVE_SPEED, 1, false);
const run = computeTargetSpeed(BASE_MOVE_SPEED, 1, true);
const wornOut = computeTargetSpeed(BASE_MOVE_SPEED * 0.8, 1, true, true);

const ALL_MANNERS: readonly Manner[] = ['free', 'sleepy', 'wary', 'bold'];

const stand = (seconds: number): Leg => ({ seconds });
const go = (degrees: number, speed: number, seconds: number): Leg => ({ go: degrees, speed, seconds });

interface Limits {
  /** Seconds of settling in before it counts. */
  from: number;
  /** Mean slide of the feet on the ground, tiles/s. */
  slide: number;
  jerk?: number;
  /** How low the hips may go against their highest. */
  hips?: number;
}

/** A real runner takes off and lands: more up and down than the clips have. */
const IN_FLIGHT = 0.8;

/** What is wrong with how she moves; empty when her feet carry her. */
function problems(track: Moment[], { from, slide, jerk: hardest = 4.6, hips: lowest = 0.86 }: Limits): string[] {
  const part = track.filter((m) => m.t > from);
  const out: string[] = [];
  const expect = (ok: boolean, what: string) => {
    if (!ok) out.push(what);
  };
  const drift = mean(slides(part));
  expect(drift < slide, `feet slide at ${drift.toFixed(2)} tiles/s`);
  const low = Math.min(...part.flatMap((m) => m.toes.map((t) => t.height)));
  expect(low > -0.015, `toes sink ${low.toFixed(3)}`);
  const { size, what } = jerk(part);
  expect(size < hardest, `${what} jerks by ${size.toFixed(1)} tiles/s`);
  const straight = Math.max(...part.flatMap((m) => m.knees));
  expect(straight < 176, `knee locks at ${straight.toFixed(0)}°`);
  const nod = Math.max(...part.map((m) => Math.abs(m.head))) * DEG;
  expect(nod < 75, `head turns ${nod.toFixed(0)}°`);
  const hips = part.map((m) => m.joints.hips.y);
  expect(Math.min(...hips) > lowest * Math.max(...hips), `hips drop to ${(Math.min(...hips) / Math.max(...hips)).toFixed(2)}`);
  return out;
}

const SCENES: Array<[string, Leg[], Limits]> = [
  ['walks', [go(0, walk, 4)], { from: 1, slide: 0.03 }],
  ['runs', [go(0, run, 4)], { from: 1, slide: 0.08 }],
  ['runs worn out', [go(0, wornOut, 4)], { from: 1, slide: 0.08 }],
  ['sets off', [stand(1), go(0, walk, 1.5)], { from: 0.9, slide: 0.08 }],
  ['stops', [stand(1), go(0, walk, 2.1), stand(1.4)], { from: 3, slide: 0.05 }],
  ['stops from a run', [stand(1), go(0, run, 2.1), stand(1.4)], { from: 3, slide: 0.05 }],
  ['turns by 45°', [stand(1), go(45, walk, 1.5)], { from: 0.9, slide: 0.1 }],
  ['turns by 90°', [stand(1), go(90, walk, 1.5)], { from: 0.9, slide: 0.05 }],
  ['turns by 135° to the right', [stand(1), go(-135, walk, 1.5)], { from: 0.9, slide: 0.05 }],
  ['turns right round', [stand(1), go(180, walk, 1.5)], { from: 0.9, slide: 0.05 }],
  ['turns right round while walking', [go(0, walk, 2.2), go(180, walk, 1.5)], { from: 2.1, slide: 0.08 }],
  ['turns right round while running', [go(0, run, 2.2), go(180, run, 1.5)], { from: 2.1, slide: 0.35 }],
  ['changes her mind', [stand(1), go(120, walk, 0.2), go(-60, walk, 0.3), go(180, walk, 1.2)], { from: 0.9, slide: 0.2, jerk: 7 }],
  ['turns to somebody', [stand(1), { face: 150, seconds: 1.5 }], { from: 0.9, slide: 0.05 }],
];

for (const recorded of [false, true]) {
  test(`playerBody: ${recorded ? 'the recordings move her' : 'the clips move her'}`, () => {
    if (recorded) loadRecordings();
    else setMotionLibrary(null);
    const played = new Set(perform('player', [stand(1), go(0, walk, 1)]).map((m) => m.playing));
    assert.equal(played.size > 1, recorded);
  });
  for (const slot of PLAYERS) {
    for (const [what, legs, limits] of SCENES) {
      test(`playerBody: ${slot} ${what} on her own feet${recorded ? ', recorded' : ''}`, () => {
        assert.deepEqual(problems(perform(slot, legs), recorded ? { ...limits, hips: IN_FLIGHT } : limits), []);
      });
    }
  }
}

/** The share of the values a bend may not be judged by: single frames at a change of mind. */
const mostly = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length * 0.95)] ?? 0;

/** The stick held to the side while the camera follows her, as in the game: her way never stops bending. */
for (const slot of PLAYERS) {
  for (const [what, speed, most, slide] of [['walk', walk, 2.7, 0.03], ['run', run, 3.2, 0.08]] as const) {
    test(`playerBody: ${slot} takes a bend at a ${what} without her legs getting in each other's way`, () => {
      loadRecordings();
      // Running, she runs the same way in every manner.
      const ways = [45, 90, -90].flatMap((steer) => (speed === walk ? ALL_MANNERS : ALL_MANNERS.slice(0, 1)).map((manner) => ({ steer, manner })));
      for (const { steer, manner } of ways) {
        const legs: Leg[] = [stand(0.3), go(0, speed, 0.8), { steer, speed, seconds: 3 }];
        const track = perform(slot, legs, manner === 'free' ? {} : { manner, around: {} });
        assert.deepEqual(problems(track, { from: 1.1, slide, jerk: 5, hips: IN_FLIGHT }), [], `${steer}°, ${manner}`);
        const bend = track.filter((m) => m.t > 1.1);
        // How far a foot is over on the other one's side (tiles).
        const across = bend.flatMap((m) => [-m.under[0].left, m.under[1].left]);
        assert.ok(mostly(across) < 0.08, `${steer}°, ${manner}: feet cross by ${mostly(across).toFixed(2)}`);
        assert.ok(Math.max(...across) < 0.16, `${steer}°, ${manner}: feet cross by ${Math.max(...across).toFixed(2)} once`);
        // A foot flat on the ground points where she goes, give or take the bend.
        const flat = bend.flatMap((m) =>
          [m.joints.leftFoot, m.joints.rightFoot].flatMap((ankle, i) =>
            m.toes[i].height < 0.02 && ankle.y < 0.12 ? [Math.abs(m.feet[i]) * DEG] : []
          )
        );
        assert.ok(mostly(flat) < 55, `${steer}°, ${manner}: feet twisted by ${mostly(flat).toFixed(0)}°`);
        // Even strides, no hopping from one foot to the other: how often one comes to stand.
        const stands = [0, 1].map((i) =>
          bend.map((m, k) => k > 0 && m.toes[i].height < 0.02 && m.toes[i].p.distanceTo(bend[k - 1].toes[i].p) * 60 < 0.5)
        );
        const steps = stands.flatMap((s) => s.filter((_, k) => [0, 1, 2, 3].every((n) => s[k + n]) && ![1, 2, 3].some((n) => s[k - n])));
        const rate = steps.length / (bend.at(-1)!.t - bend[0].t);
        assert.ok(rate < most, `${steer}°, ${manner}: ${rate.toFixed(1)} steps a second`);
      }
    });
  }
}

const middle = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];

/** Frames in which a foot comes to the ground, with the frame it does so again. */
function strides(track: Moment[], side: number): Array<[number, number]> {
  const down = track.map((m) => m.toes[side].height < 0.015);
  const hits = track.flatMap((_, i) => (i > 6 && down[i] && ![1, 2, 3, 4].some((k) => down[i - k]) ? [i] : []));
  return hits.slice(1).flatMap((next, k): Array<[number, number]> => (next - hits[k] < 90 ? [[hits[k], next]] : []));
}

for (const slot of PLAYERS) {
  for (const manner of ALL_MANNERS) test(`playerBody: ${slot} walks (${manner}) over straight legs, heel first, in even steps`, () => {
    loadRecordings();
    const track = perform(slot, [go(0, walk, 9)], manner === 'free' ? {} : { manner, around: {} }).filter((m) => m.t > 2);
    const lands: number[] = [];
    const bears: number[] = [];
    const toesUp: number[] = [];
    for (const side of [0, 1]) {
      for (const [from, to] of strides(track, side)) {
        const knee = (i: number) => track[i].knees[side];
        const n = to - from;
        lands.push(Math.max(...Array.from({ length: 7 }, (_, k) => knee(from - k))));
        bears.push(Math.max(...Array.from({ length: Math.round(n * 0.3) }, (_, k) => knee(from + Math.round(n * 0.15) + k))));
        toesUp.push(Math.max(...Array.from({ length: 6 }, (_, k) => track[from - 1 - k].toes[side].height)));
      }
    }
    assert.ok(lands.length > 8, `${lands.length} steps`);
    // Wary she keeps her knees soft; and the actor's own are, sleepy and sure of himself.
    const [landing, bearing] = { free: [158, 165], sleepy: [158, 160], wary: [152, 160], bold: [158, 158] }[manner];
    assert.ok(middle(lands) >= landing, `lands on a knee of ${middle(lands).toFixed(1)}°`);
    assert.ok(middle(bears) >= bearing, `stands on a knee of ${middle(bears).toFixed(1)}°`);
    assert.ok(middle(toesUp) > 0.03, `toes ${middle(toesUp).toFixed(3)} up before they come down`);
    // Setting off and stopping are not a walk.
    assert.deepEqual([...new Set(track.map((m) => m.playing))].filter((name) => /_(start|stop)/.test(name)), []);
  });

  test(`playerBody: ${slot} stops with her weight: the legs give and push her up again`, () => {
    loadRecordings();
    for (const seconds of [2, 2.1, 2.2, 2.3]) {
      const after = perform(slot, [go(0, run, seconds), stand(1.6)]).filter((m) => m.t > seconds);
      const standing = after.at(-1)!.joints.hips.y;
      // From where she has lost most of her speed: before that the hips go up and down as in a run.
      const slow = after.filter((m) => m.speed < run / 2);
      const lowest = slow.reduce((a, b) => (b.joints.hips.y < a.joints.hips.y ? b : a));
      const down = 1 - lowest.joints.hips.y / standing;
      assert.ok(down >= 0.04 && down < 0.12, `${seconds} s: hips give by ${(100 * down).toFixed(1)}%`);
      const back = slow.find((m) => m.t > lowest.t && m.joints.hips.y > 0.985 * standing)!.t - lowest.t;
      assert.ok(back < 0.6, `${seconds} s: back up after ${back.toFixed(2)} s`);
    }
  });
}

test('playerBody: whatever her manner, she sets off, turns and stops on her own feet, and just as fast', () => {
  loadRecordings();
  for (const slot of PLAYERS) {
    for (const [what, legs, limits] of SCENES.filter(([, legs]) => legs.every((leg) => !leg.speed || leg.speed === walk))) {
      const free = perform(slot, legs, { around: {} });
      for (const manner of ALL_MANNERS.slice(1)) {
        const track = perform(slot, legs, { manner, around: {} });
        assert.deepEqual(problems(track, { ...limits, hips: IN_FLIGHT }), [], `${slot} ${what}, ${manner}`);
        assert.ok(track.every((m, i) => m.x === free[i].x && m.z === free[i].z && m.loco.yaw === free[i].loco.yaw), `${slot} ${what}, ${manner}: another way`);
      }
    }
  }
});

test('playerBody: she runs leaning into it and with her arms, the same way in both outfits', () => {
  loadRecordings();
  const played = PLAYERS.map((slot) => {
    const track = perform(slot, [go(0, run, 9)]).filter((m) => m.t > 2);
    const lean = mean(track.map(({ joints: { head, hips } }) => Math.atan2(head.z - hips.z, head.y - hips.y))) * DEG;
    assert.ok(lean > 8 && lean < 13, `${slot} leans by ${lean.toFixed(1)}°`);
    for (const hand of ['leftHand', 'rightHand']) {
      const swing = spread(track.map(({ joints }) => joints[hand].z - joints.hips.z));
      assert.ok(swing > 0.4, `${slot}: ${hand} swings by ${swing.toFixed(2)}`);
    }
    return [...new Set(track.map((m) => m.playing.replace('*', '')))].sort();
  });
  assert.deepEqual(played[0], played[1]);
});

test('playerBody: a figurine on a turntable does not pass', () => {
  for (const what of ['turns right round', 'turns by 90°', 'runs', 'turns right round while running']) {
    const [, legs, limits] = SCENES.find(([name]) => name === what)!;
    const found = problems(perform('player', legs, { figurine: true }), limits);
    assert.ok(found.some((p) => p.startsWith('feet slide')), `${what}: ${found.join('; ')}`);
  }
});

test('playerBody: she takes real steps to turn round, the inside foot first', () => {
  for (const [degrees, inside] of [[180, 0], [-179, 1]]) {
    const track = perform('player', [stand(1), go(degrees, walk, 1)]).filter((m) => m.t > 1);
    const turning = track.filter((m) => m.loco.mode === 'turn');
    const lifted = [0, 1].map((side) => turning.find((m) => m.toes[side].height > 0.03)?.t ?? Infinity);
    assert.ok(lifted.every((t) => t < Infinity), 'both feet are lifted');
    assert.ok(lifted[inside] < lifted[1 - inside], `${degrees}°: the wrong foot goes first`);
    assert.ok(turning.filter((m) => m.stepped).length >= 1);
  }
});

test('playerBody: the head goes first, then the shoulders, then the hips', () => {
  const track = perform('player', [stand(1), go(170, walk, 1)]).filter((m) => m.t > 1);
  const reach = (yaw: (m: Moment) => number) => track.find((m) => yaw(m) * DEG > 25)!.t;
  const head = reach((m) => m.loco.yaw + m.head);
  const chest = reach((m) => m.loco.yaw + m.chest);
  const hips = reach((m) => m.loco.yaw);
  assert.ok(head < chest && chest < hips, `${head.toFixed(2)}, ${chest.toFixed(2)}, ${hips.toFixed(2)} s`);
});

test('playerBody: standing, she looks where the camera looks, within reason', () => {
  const looking = (degrees: number, legs: Leg[] = [stand(2)], busy = false) => {
    const m = perform('player', legs, { look: degrees, busy }).at(-1)!;
    return { head: m.head * DEG, chest: m.chest * DEG };
  };
  const ahead = looking(0);
  for (const side of [1, -1]) {
    const there = looking(45 * side);
    assert.ok(Math.abs(there.head - ahead.head - 45 * side) < 8, `head at ${there.head.toFixed(0)}°`);
    const chest = (there.chest - ahead.chest) * side;
    assert.ok(chest > 6 && chest < 18, `chest at ${chest.toFixed(0)}°`);
    // The furthest a neck goes, and nothing when the camera faces her.
    assert.ok(Math.abs(looking(100 * side).head) < 72);
    assert.ok(Math.abs(looking(170 * side).head - ahead.head) < 4);
  }
  // Running she watches the way; in a scene the scene has her head.
  assert.ok(Math.abs(looking(45, [go(0, run, 2)]).head) < 32);
  assert.ok(Math.abs(looking(45, [stand(2)], true).head - ahead.head) < 1);
});

test('playerBody: the same steps at 30 frames per second', () => {
  for (const name of ['walks', 'turns right round', 'stops', 'turns right round while running']) {
    const [, legs, limits] = SCENES.find(([what]) => what === name)!;
    const found = problems(perform('player', legs, { fps: 30 }), { ...limits, slide: limits.slide * 1.6, jerk: 9, hips: IN_FLIGHT });
    assert.deepEqual(found, [], name);
  }
});
