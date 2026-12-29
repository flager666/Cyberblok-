import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { addLivingRunClip, addLivingWalkClips, graftAnimationClipBetweenSlots } from './customGlbRegistry';
import { getMotionLibrary, setMotionLibrary } from './motionLibrary';
import { jerk, loadPlayers, loadRecordings, mean, perform, PLAYERS, slides, type Leg, type Moment } from './playerTestKit';
import { computeTargetSpeed } from '../game/locomotion';
import { BASE_MOVE_SPEED } from '../game/rules';

before(async () => {
  await loadPlayers();
  for (const slot of PLAYERS) {
    assert.ok(graftAnimationClipBetweenSlots('hologram', slot, /\brun\b/i));
    assert.ok(addLivingRunClip(slot));
    assert.ok(addLivingWalkClips(slot));
  }
  loadRecordings();
});

const walk = computeTargetSpeed(BASE_MOVE_SPEED, 1, false);
const run = computeTargetSpeed(BASE_MOVE_SPEED, 1, true);
const stand = (seconds: number): Leg => ({ seconds });
const go = (degrees: number, speed: number, seconds: number): Leg => ({ go: degrees, speed, seconds });

const nameOf = (m: Moment) => m.playing.replace('*', '');
const tagOf = (m: Moment) => getMotionLibrary()!.takes.find((t) => t.name === nameOf(m))?.tag ?? '';
/** The recordings one after another, without the mirror sign. */
const line = (track: Moment[]) => track.map(nameOf).filter((n, i, all) => n && n !== all[i - 1]);

test('motionMatching: walks are played to a walk, runs to a run', () => {
  const share = (track: Moment[], tags: string[]) =>
    track.filter((m) => m.t > 1.5 && tags.includes(tagOf(m))).length / track.filter((m) => m.t > 1.5).length;
  assert.ok(share(perform('player', [stand(0.5), go(0, walk, 5)]), ['walk']) > 0.95);
  assert.ok(share(perform('player', [stand(0.5), go(0, run, 5)]), ['run', 'jog']) > 0.95);
});

test('motionMatching: standing for a while, she has her own way of standing', () => {
  const track = perform('player', [stand(1), go(0, walk, 1.5), stand(2)]);
  assert.ok(track.filter((m) => m.t < 1).every((m) => m.playing === ''));
  assert.ok(track.filter((m) => m.t > 1.1 && m.t < 2.5).every((m) => m.playing !== ''));
  assert.ok(track.filter((m) => m.t > 3.8).every((m) => m.playing === ''));
});

test('motionMatching: a long way is not the same two steps over and over', () => {
  for (const [speed, seconds] of [[walk, 20], [run, 20]]) {
    const played = line(perform('player', [stand(0.5), go(0, speed, seconds)]));
    assert.ok(new Set(played).size >= 3, played.join(' '));
  }
});

test('motionMatching: the recordings slide less than the clips did', () => {
  const scenes: Record<string, [Leg[], number]> = {
    'about-turn at a run': [[stand(0.4), go(0, run, 1.2), go(178, run, 1.5)], 0.1],
    'bend at a walk': [[stand(0.4), go(0, walk, 1), go(90, walk, 1), go(0, walk, 1)], 0.04],
    'stop from a run': [[stand(0.4), go(0, run, 1.6), stand(1.6)], 0.04],
  };
  try {
    for (const [what, [legs, limit]] of Object.entries(scenes)) {
      loadRecordings();
      const recorded = mean(slides(perform('player', legs)));
      setMotionLibrary(null);
      const clips = mean(slides(perform('player', legs)));
      assert.ok(recorded < limit && recorded < clips, `${what}: ${recorded.toFixed(3)}, clips ${clips.toFixed(3)}`);
    }
  } finally {
    loadRecordings();
  }
});

test('motionMatching: whenever she turns round in her stride, nothing snaps', () => {
  for (const slot of PLAYERS) {
    for (const before of [0.8, 1, 1.2, 1.35, 1.5, 1.7, 2]) {
      for (const degrees of [178, -120, 60]) {
        const { size, what } = jerk(perform(slot, [stand(0.4), go(0, run, before), go(degrees, run, 1.2)]));
        assert.ok(size < 8.5, `${slot}, ${degrees}° after ${before} s: ${what} by ${size.toFixed(1)} tiles/s`);
      }
    }
  }
});

test('motionMatching: a walk turns as a walk, it does not duck like a runner', () => {
  const track = perform('player', [stand(0.5), go(0, walk, 1.5), go(90, walk, 1.2), go(0, walk, 1.2), go(-45, walk, 1.2)]);
  assert.ok(track.every((m) => !['run', 'jog'].includes(tagOf(m))), line(track).join(' '));
});

test('motionMatching: leaning far into a cut is for about-turns, not for bends', () => {
  const cuts = (legs: Leg[]) => perform('player', [stand(0.3), go(0, run, 0.8), ...legs]).filter((m) => tagOf(m) === 'cut').length;
  for (const steer of [45, -90]) assert.equal(cuts([{ steer, speed: run, seconds: 3 }]), 0, `${steer}°`);
  assert.equal(cuts([go(45, run, 1.2)]), 0);
  assert.ok(cuts([go(178, run, 1.2)]) > 0);
});

test('motionMatching: a step is heard for every step she takes', () => {
  const steps = (speed: number) => perform('player', [stand(0.5), go(0, speed, 6)]).filter((m) => m.stepped && m.t > 2.5).length / 4;
  assert.ok(steps(walk) > 1.6 && steps(walk) < 2.4, `${steps(walk)} steps a second at a walk`);
  assert.ok(steps(run) > 2.1 && steps(run) < 3.4, `${steps(run)} steps a second at a run`);
});

test('motionMatching: only worn out does she drag herself along', () => {
  const legs = [stand(0.5), go(0, walk * 0.8, 3)];
  const tired = perform('player', legs, { tired: true }).filter((m) => m.playing);
  assert.ok(tired.length > 0 && tired.every((m) => tagOf(m) === 'tired'));
  assert.ok(perform('player', legs).every((m) => tagOf(m) !== 'tired'));
});

test('motionMatching: a manner with a walk of its own keeps to it, worn out or not hers she does not', () => {
  const walks = (options: Parameters<typeof perform>[2]) =>
    [...new Set(perform('player', [go(0, walk, 9)], options).filter((m) => m.t > 2).map(tagOf))].sort().join();
  assert.equal(walks({ manner: 'sleepy' }), 'sleepy');
  assert.equal(walks({ manner: 'bold' }), 'bold');
  assert.equal(walks({ manner: 'wary' }), 'walk');
  assert.equal(walks({}), 'walk');
  assert.equal(walks({ manner: 'bold', tired: true }), 'tired');
  // From one step to the next she is herself again.
  const back = perform('player', [{ ...go(0, walk, 3), manner: 'bold' }, { ...go(0, walk, 3), manner: 'free' }]);
  assert.ok(back.filter((m) => m.t > 3.3).every((m) => tagOf(m) === 'walk'));
});

test('motionMatching: picking the movement costs next to nothing', () => {
  const legs = [go(0, run, 3), go(120, walk, 3), go(-60, run, 3)];
  perform('player', legs);
  loadRecordings();
  const time = () => {
    const from = performance.now();
    const frames = perform('player', legs).length;
    return (performance.now() - from) / frames;
  };
  const best = Math.min(time(), time(), time());
  // The whole player: movement, mixer, picking, feet. The game has 16 ms for everything.
  assert.ok(best < 1, `${best.toFixed(2)} ms a frame`);
});
