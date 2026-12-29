import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { jerk, loadPlayers, loadRecordings, perform, PLAYERS, type Moment } from './playerTestKit';

before(async () => {
  await loadPlayers();
  loadRecordings();
});

/** 0: her hips are over the right foot, 1: over the left one. */
const onLeft = ({ joints: { hips, leftFoot, rightFoot } }: Moment) => (hips.x - rightFoot.x) / (leftFoot.x - rightFoot.x);

/** When she has moved over to the other leg. */
function shifts(track: Moment[]): number[] {
  let leg = onLeft(track[0]) > 0.5;
  return track.flatMap((m) => {
    const now = onLeft(m);
    if (leg ? now > 0.25 : now < 0.75) return [];
    leg = !leg;
    return [m.t];
  });
}

for (const slot of PLAYERS) {
  test(`weightShift: ${slot} stands on one leg, then on the other, her feet where they are`, () => {
    const track = perform(slot, [{ go: 0, speed: 1.276, seconds: 2 }, { seconds: 40 }]).filter((m) => m.t > 5);
    const times = [5, ...shifts(track), 42];
    assert.ok(times.length > 4, `${times.length - 2} times`);
    for (let i = 1; i < times.length; i++) {
      assert.ok(times[i] - times[i - 1] < 15, `${(times[i] - times[i - 1]).toFixed(1)} s on one leg`);
    }
    for (const side of [0, 1]) {
      const from = track[0].toes[side].p;
      const off = Math.max(...track.map((m) => m.toes[side].p.distanceTo(from)));
      assert.ok(off < 0.005, `a foot moves by ${off.toFixed(4)}`);
    }
    // The leg she stands on is straight, the other one rests.
    for (const m of track.filter((m) => Math.abs(onLeft(m) - 0.5) > 0.38)) {
      const [left, right] = onLeft(m) > 0.5 ? m.knees : [m.knees[1], m.knees[0]];
      assert.ok(left > 160 && right < left - 5, `at ${m.t.toFixed(1)} s: ${left.toFixed(0)}° and ${right.toFixed(0)}°`);
    }
    const { size, what } = jerk(track);
    assert.ok(size < 0.6, `${what} by ${size.toFixed(2)}`);
  });
}

test('weightShift: talking to somebody she keeps still for longer', () => {
  const stand = [{ seconds: 60 }];
  const alone = shifts(perform('player', stand)).length;
  const talking = shifts(perform('player', stand, { busy: true })).length;
  assert.ok(talking >= 1 && talking < alone, `${talking} times against ${alone}`);
});

test('weightShift: from either leg and half way across she walks off, turns and faces somebody without a jolt', () => {
  for (const slot of PLAYERS) {
    for (const wait of [8.5, 9.7, 14]) {
      for (const next of [{ go: 0, speed: 1.276 }, { go: 0, speed: 2.884 }, { go: 180, speed: 1.276 }, { face: 120 }]) {
        const track = perform(slot, [{ go: 0, speed: 1.276, seconds: 2 }, { seconds: wait - 2 }, { ...next, seconds: 1.2 }]);
        const { size, what } = jerk(track.filter((m) => m.t > wait - 0.1));
        assert.ok(size < 5, `${slot} after ${wait} s, ${JSON.stringify(next)}: ${what} by ${size.toFixed(1)} tiles/s`);
      }
    }
  }
});
