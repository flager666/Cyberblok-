import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as THREE from 'three';
import { createLocomotionState } from '../game/locomotion';
import { PlayerReactions, type Person, type Surroundings } from './playerReactions';
import { DEG, jerk, loadPlayers, loadRecordings, mean, perform, PLAYERS, slides, spread, type Moment } from './playerTestKit';

const WALK = 1.276;
const RUN = 2.884;

before(async () => {
  await loadPlayers();
  loadRecordings();
});

/** A wall across her way at z = 3; she herself stops 0.28 tiles before it. */
const wall = (surface = 3.03) => ({
  walkable: (_x: number, z: number) => z < 2.72,
  probe: (from: THREE.Vector3, way: THREE.Vector3, far: number) =>
    way.z > 0.5 && surface - from.z < far ? new THREE.Vector3(from.x, from.y, surface) : null,
});

const still = (over: Partial<Surroundings> = {}): Surroundings => ({
  x: 0,
  z: 0,
  loco: createLocomotionState(0),
  speed: 0,
  goYaw: null,
  people: [],
  rain: false,
  weak: false,
  manner: 'free',
  busy: false,
  walkable: () => true,
  probe: () => null,
  ...over,
});

/** Runs the reactions alone for a while and hands every frame to `see`. */
function live(r: PlayerReactions, seconds: number, around: Surroundings, see?: (out: ReturnType<PlayerReactions['update']>, t: number) => void, fps = 60) {
  for (let i = 1; i <= Math.round(seconds * fps); i++) see?.(r.update(1 / fps, around), i / fps);
  if (!see) for (let i = 0; i < Math.round(seconds * fps); i++) r.update(1 / fps, around);
}

test('playerReactions: running into a wall she has both hands on it before she is there', () => {
  for (const slot of PLAYERS) {
    for (const fps of [60, 30]) {
      const track = perform(slot, [{ seconds: 0.5 }, { seconds: 2.4, speed: RUN }, { seconds: 1.2 }], { fps, around: wall() });
      const what = `${slot} at ${fps} fps`;
      const hit = track.find((m) => m.t > 1 && m.loco.speed <= 0.5)!;
      assert.equal(hit.brace.length, 2, `${what}: both hands`);
      for (const { off, weight } of hit.brace) {
        assert.ok(weight > 0.95, `${what}: hands on their way (${weight.toFixed(2)}) when she is there`);
        assert.ok(off < 0.02, `${what}: hands ${off.toFixed(3)} from the wall`);
      }
      for (const m of track) {
        for (const { off, weight, elbow } of m.brace) {
          if (weight > 0.999) assert.ok(off < 0.02, `${what}: hand slips by ${off.toFixed(3)} at ${m.t.toFixed(2)} s`);
          assert.ok(elbow > 20 && elbow < 170, `${what}: elbow at ${elbow.toFixed(0)}°`);
        }
      }
      const { size, what: which } = jerk(track.filter((m) => m.t > 0.7));
      assert.ok(size < 8.5, `${what}: ${which} by ${size.toFixed(1)} tiles/s`);
      assert.equal(track.at(-1)!.brace.length, 0, `${what}: she lets go`);
      // Held up, she stands; she does not run on the spot.
      const feet = track.filter((m) => m.t > hit.t + 0.7 && m.t < 2.9).flatMap((m) => m.toes.map((toe) => toe.height));
      assert.ok(Math.max(...feet) < 0.06, `${what}: a foot still goes up ${Math.max(...feet).toFixed(2)}`);
    }
  }
});

test('playerReactions: one hand does at a walk, and slantwise only until she slides along', () => {
  for (const slot of PLAYERS) {
    const walks = perform(slot, [{ seconds: 0.5 }, { seconds: 2.8, speed: WALK }], { around: wall() });
    assert.equal(Math.max(...walks.map((m) => m.brace.length)), 1, slot);
    const slants = perform(slot, [{ seconds: 0.5 }, { seconds: 2.6, speed: RUN, go: 25 }], { around: wall() });
    assert.equal(Math.max(...slants.map((m) => m.brace.length)), 1, slot);
    for (const m of slants) for (const b of m.brace) if (b.weight > 0.999) assert.ok(b.off < 0.03, `${slot}: ${b.off.toFixed(3)}`);
    const held = slants.filter((m) => m.brace.length > 0).length / 60;
    assert.ok(held > 0.4 && held < 1.1, `${slot}: ${held.toFixed(2)} s`);
  }
});

test('playerReactions: no hands on what is not there, along a wall, or while they are busy', () => {
  const hands = (legs: Parameters<typeof perform>[1], around: NonNullable<Parameters<typeof perform>[2]>['around']) =>
    Math.max(...perform('player', legs, { around }).map((m) => m.brace.length));
  const into = [{ seconds: 0.4 }, { seconds: 2, speed: RUN }];
  assert.equal(hands(into, { ...wall(), probe: () => null }), 0, 'a low table');
  assert.equal(hands(into, wall(4)), 0, 'a wall out of reach');
  assert.equal(hands(into, { ...wall(), busy: true }), 0, 'busy');
  assert.equal(hands([{ seconds: 0.4 }, { seconds: 2, speed: RUN, go: 80 }], wall()), 0, 'along the wall');

  // One look at the world per wall, however long she pushes on.
  let asked = 0;
  const looks = { ...wall(), probe: () => (asked++, null) };
  perform('player', [{ seconds: 0.4 }, { seconds: 4, speed: RUN }], { around: looks });
  assert.ok(asked > 0 && asked <= 2, `asked ${asked} times`);
});

test('playerReactions: beside somebody the near shoulder goes back, and she looks at them', () => {
  for (const slot of PLAYERS) {
    for (const side of [1, -1]) {
      const people: Person[] = [{ id: 'a', head: new THREE.Vector3(0.75 * side, 1.42, 2.6) }];
      const legs = [{ seconds: 0.5 }, { seconds: 3.6, speed: WALK }];
      const track = perform(slot, legs, { around: { people } });
      const alone = perform(slot, legs);
      const beside = track.reduce((best, m, i) => (Math.abs(m.z - 2.6) < Math.abs(track[best].z - 2.6) ? i : best), 0);
      const turned = (track[beside].chest - alone[beside].chest) * DEG * side;
      assert.ok(turned > 8 && turned < 40, `${slot}, side ${side}: chest turns ${turned.toFixed(0)}°`);
      const looks = Math.max(...track.map((m, i) => (m.head - alone[i].head) * DEG * side));
      assert.ok(looks > 12 && looks < 75, `${slot}, side ${side}: head turns ${looks.toFixed(0)}°`);
      const after = track.at(-1)!;
      assert.ok(Math.abs(after.chest - alone.at(-1)!.chest) * DEG < 3, `${slot}: still turned afterwards`);
      const { size, what } = jerk(track.filter((m) => m.t > 0.4));
      assert.ok(size < Math.max(4.5, jerk(alone.filter((m) => m.t > 0.4)).size + 0.5), `${slot}: ${what} by ${size.toFixed(1)}`);
    }
  }
});

test('playerReactions: a glance is short, and nobody is stared at', () => {
  const r = new PlayerReactions();
  const people: Person[] = [
    { id: 'near', head: new THREE.Vector3(0.4, 1.4, 1.5) },
    { id: 'far', head: new THREE.Vector3(-0.8, 1.4, 2.4) },
    { id: 'behind', head: new THREE.Vector3(0, 1.4, -1) },
  ];
  const glances: Array<{ z: number; from: number; to: number }> = [];
  live(r, 13, still({ people }), ({ watch }, t) => {
    if (!watch || watch.weight < 0.3) return;
    const last = glances.at(-1);
    if (last && t - last.to < 0.1 && last.z === watch.point.z) last.to = t;
    else glances.push({ z: watch.point.z, from: t, to: t });
  });
  assert.deepEqual(glances.map((g) => g.z), [1.5, 2.4], 'each of the two once, the nearer first');
  for (const g of glances) assert.ok(g.to - g.from > 0.7 && g.to - g.from < 2.2, `${(g.to - g.from).toFixed(1)} s`);
});

test('playerReactions: a long run leaves her breathing hard, a short one does not', () => {
  const heave = (ran: number, waits: number, weak = false) => {
    const r = new PlayerReactions();
    live(r, ran, still({ speed: RUN, weak }));
    live(r, waits, still({ weak }));
    let low = Infinity;
    let high = -Infinity;
    live(r, 2.2, still({ weak }), ({ posture }) => {
      low = Math.min(low, posture.shrug);
      high = Math.max(high, posture.shrug);
    });
    return high - low;
  };
  assert.ok(heave(3, 1) < 0.005, 'after three seconds nothing');
  assert.ok(heave(14, 1) > 0.12, 'after a long run the shoulders heave');
  assert.ok(heave(14, 9) < 0.02, 'and she gets it back');
  assert.ok(heave(6, 1, true) > heave(6, 1) + 0.05, 'weak she is out of breath sooner');
});

test('playerReactions: in the rain she hunches, and minds it less after a while', () => {
  const r = new PlayerReactions();
  const at: Record<string, number> = {};
  live(r, 14, still({ rain: true }), ({ posture }, t) => {
    at[t.toFixed(1)] = posture.shrug;
  });
  assert.ok(at['3.0'] > 0.2 && at['14.0'] > 0.1 && at['14.0'] < 0.75 * at['3.0'], `${at['3.0']} → ${at['14.0']}`);

  for (const slot of PLAYERS) {
    const legs = [{ seconds: 2 }, { seconds: 2, speed: WALK }];
    const wet = perform(slot, legs, { around: { rain: true } });
    const dry = perform(slot, legs);
    const ahead = wet.at(-1)!.joints.head.z - dry.at(-1)!.joints.head.z;
    assert.ok(ahead > 0.02 && ahead < 0.15, `${slot}: head ${ahead.toFixed(3)} ahead`);
    assert.ok(jerk(wet).size < jerk(dry).size + 0.5, slot);
  }
});

test('playerReactions: a scene takes her body back, gently', () => {
  const r = new PlayerReactions();
  const people: Person[] = [{ id: 'a', head: new THREE.Vector3(0.7, 1.4, 0.2) }];
  const around = still({ people, rain: true, weak: true, speed: WALK });
  live(r, 14, { ...around, speed: RUN });
  live(r, 1, around);
  let last = { ...r.update(1 / 60, around).posture };
  let fastest = 0;
  live(r, 2, { ...around, busy: true }, ({ posture }) => {
    for (const k of Object.keys(posture) as Array<keyof typeof posture>) fastest = Math.max(fastest, Math.abs(posture[k] - last[k]) * 60);
    last = { ...posture };
  });
  assert.ok(fastest < 1.6, `lets go at ${fastest.toFixed(2)} rad/s`);
  const { posture, watch, brace } = r.update(1 / 60, { ...around, busy: true });
  for (const [k, v] of Object.entries(posture)) assert.ok(Math.abs(v) < 0.01, `${k} ${v}`);
  assert.equal(watch, null);
  assert.equal(brace.length, 0);
});

test('playerReactions: wary she looks to both sides, a second at a time, and keeps her hands close', () => {
  const legs = [{ seconds: 0.5 }, { seconds: 14, speed: WALK }];
  for (const slot of PLAYERS) {
    const [wary, free] = (['wary', 'free'] as const).map((manner) => perform(slot, legs, { manner, around: {} }).filter((m) => m.t > 2));
    const glances: Array<{ side: number; from: number; to: number }> = [];
    for (const [i, m] of wary.entries()) {
      const yaw = (m.head - free[i].head) * DEG;
      if (Math.abs(yaw) < 20) continue;
      const last = glances.at(-1);
      if (last && m.t - last.to < 0.1) last.to = m.t;
      else glances.push({ side: Math.sign(yaw), from: m.t, to: m.t });
    }
    assert.ok(glances.length >= 2 && glances.length <= 6, `${slot} looks aside ${glances.length} times`);
    assert.equal(new Set(glances.map((g) => g.side)).size, 2, `${slot} looks to one side only`);
    for (const g of glances) assert.ok(g.to - g.from < 1.8, `${slot} stares for ${(g.to - g.from).toFixed(1)} s`);
    const apart = (track: typeof wary) => mean(track.map(({ joints: { leftHand, rightHand } }) => Math.hypot(leftHand.x - rightHand.x, leftHand.z - rightHand.z)));
    const swing = (track: typeof wary) => spread(track.map(({ joints }) => joints.leftHand.z - joints.hips.z));
    assert.ok(apart(wary) < 0.8 * apart(free) && swing(wary) < 0.65 * swing(free), `${slot}: hands ${apart(wary).toFixed(2)} apart, swinging by ${swing(wary).toFixed(2)}`);
  }
  // Not at a stand, not running, not while something else has her.
  for (const over of [{ speed: 0 }, { speed: RUN }, { speed: WALK, busy: true }, { speed: WALK, manner: 'free' as const }]) {
    let looked = false;
    live(new PlayerReactions(), 12, still({ manner: 'wary', ...over }), ({ watch }) => (looked ||= watch !== null));
    assert.ok(!looked, JSON.stringify(over));
  }
});

test('playerReactions: sleepy she hangs her head, sure of herself she holds it up, and nothing snaps in between', () => {
  for (const slot of PLAYERS) {
    const legs = (['free', 'sleepy', 'bold', 'wary', 'free'] as const).map((manner) => ({ seconds: 4, speed: WALK, manner }));
    const track = perform(slot, [...legs, { seconds: 1 }, { seconds: 2, manner: 'sleepy' as const }, { seconds: 2, manner: 'bold' as const }], { around: {} });
    const { size, what } = jerk(track.filter((m) => m.t > 1));
    assert.ok(size < 4.6, `${slot}: ${what} by ${size.toFixed(1)} tiles/s`);
    const lean = (from: number) =>
      mean(track.filter((m) => m.t > from + 1.5 && m.t < from + 4).map(({ joints: { head, hips } }) => Math.atan2(head.z - hips.z, head.y - hips.y))) * DEG;
    assert.ok(lean(4) > lean(0) + 3 && lean(8) < lean(0) - 0.8, `${slot}: sleepy ${lean(4).toFixed(1)}°, as usual ${lean(0).toFixed(1)}°, bold ${lean(8).toFixed(1)}°`);
  }
});

test('playerReactions: looks only, she goes where she went', () => {
  const legs = [{ seconds: 0.3 }, { seconds: 3, speed: RUN }, { seconds: 1.5, speed: WALK, go: 120 }, { seconds: 1 }];
  const people: Person[] = [{ id: 'a', head: new THREE.Vector3(0.6, 1.4, 3) }];
  const plain = perform('player', legs);
  const reacting = perform('player', legs, { around: { people, rain: true } });
  for (const [i, m] of plain.entries()) {
    assert.ok(Math.hypot(m.x - reacting[i].x, m.z - reacting[i].z) < 1e-9, `at ${m.t.toFixed(2)} s`);
  }
});

/** Somebody solid across her way at z = 3, a little to one side. */
const somebody = (left: number) => ({
  walkable: (_x: number, z: number) => z < 2.5,
  people: [{ id: 'a', head: new THREE.Vector3(left, 1.42, 3.28) }] as Person[],
});
const leanOf = ({ joints: { head, hips } }: Moment) => Math.atan2(head.z - hips.z, head.y - hips.y) * DEG;

test('playerReactions: a sudden stop after a run takes her a moment to get over, after a few steps it does not', () => {
  for (const slot of PLAYERS) {
    for (const [ran, thrown] of [[1.8, true], [0.7, false]] as const) {
      const legs = [{ seconds: ran, speed: RUN }, { seconds: 2.6 }];
      const plain = perform(slot, legs);
      const track = perform(slot, legs, { around: {} });
      const after = track.filter((m) => m.t > ran);
      const more = after.map((m, i) => leanOf(m) - leanOf(plain[track.length - after.length + i]));
      const what = `${slot}, ran for ${ran} s`;
      if (!thrown) {
        assert.ok(Math.max(...more.map(Math.abs)) < 0.5, `${what}: thrown by ${Math.max(...more).toFixed(0)}°`);
        continue;
      }
      const peak = more.indexOf(Math.max(...more));
      assert.ok(more[peak] > 9 && more[peak] < 24, `${what}: the trunk goes over by ${more[peak].toFixed(0)}°`);
      assert.ok(after[peak].t - ran > 0.35 && after[peak].t - ran < 0.75, `${what}: at ${(after[peak].t - ran).toFixed(2)} s`);
      assert.ok(Math.min(...more.slice(peak)) < -0.5, `${what}: and does not swing back`);
      // One foot goes out to catch her and comes back.
      const ahead = after.map((m) => Math.max(...m.under.map((u) => u.ahead)) - Math.max(...plain[track.indexOf(m)].under.map((u) => u.ahead)));
      assert.ok(Math.max(...ahead) > 0.12, `${what}: a step of ${Math.max(...ahead).toFixed(2)}`);
      const hands = (m: Moment) => m.joints.leftHand.distanceTo(m.joints.rightHand);
      assert.ok(Math.max(...after.map(hands)) > Math.max(...plain.filter((m) => m.t > ran).map(hands)) + 0.08, `${what}: hands not out`);
      const end = track.at(-1)!;
      assert.ok(Math.abs(more.at(-1)!) < 0.5 && end.speed === 0, `${what}: still leaning`);
      const { size, what: which } = jerk(after);
      assert.ok(size < Math.max(4, jerk(plain.filter((m) => m.t > ran)).size + 0.5), `${what}: ${which} by ${size.toFixed(1)}`);
      assert.ok(mean(slides(after)) < 0.06, `${what}: feet slide at ${mean(slides(after)).toFixed(3)}`);
    }
  }
});

test('playerReactions: thrown back by a wall she takes a step back, by somebody a step to the other side', () => {
  for (const slot of PLAYERS) {
    const legs = [{ seconds: 0.5 }, { seconds: 2.4, speed: RUN }, { seconds: 1.4 }];
    const track = perform(slot, legs, { around: wall() });
    const hit = track.find((m) => m.t > 1 && m.loco.speed <= 0.5)!.t;
    // (The wall is at z = 3.03.)
    const deep = Math.max(...track.flatMap((m) => m.toes.map((toe) => toe.p.z))) - 3.03;
    assert.ok(deep < -0.02, `${slot}: a foot ${deep.toFixed(2)} into the wall`);
    const soon = track.filter((m) => m.t > hit + 0.4 && m.t < hit + 1);
    const back = Math.min(...soon.flatMap((m) => m.under.map((u) => u.ahead)));
    assert.ok(back < -0.1, `${slot}: a step back of ${back.toFixed(2)}`);
    assert.ok(track.at(-1)!.under.every((u) => u.ahead > -0.08), `${slot}: stays there`);

    for (const side of [1, -1]) {
      const people = perform(slot, legs, { around: somebody(0.12 * side) });
      const alone = perform(slot, legs, { around: { walkable: somebody(0).walkable } });
      assert.ok(people.every((m) => m.brace.length === 0), 'nobody puts their hands on people');
      const at = people.find((m) => m.t > 1 && m.loco.speed <= 0.5)!.t;
      const then = people.map((m, i) => ({ m, was: alone[i] })).filter(({ m }) => m.t > at && m.t < at + 0.7);
      const shoulder = Math.max(...then.map(({ m, was }) => (m.chest - was.chest) * DEG * side));
      assert.ok(shoulder > 12 && shoulder < 45, `${slot}, side ${side}: the shoulder goes back by ${shoulder.toFixed(0)}°`);
      const foot = side === 1 ? 1 : 0;
      const over = Math.max(...then.map(({ m, was }) => side * (was.under[foot].left - m.under[foot].left)));
      assert.ok(over > 0.12, `${slot}, side ${side}: a step of ${over.toFixed(2)} aside`);
      const { size, what } = jerk(people.filter((m) => m.t > 0.7));
      assert.ok(size < Math.max(4.5, jerk(alone.filter((m) => m.t > 0.7)).size + 0.5), `${slot}, side ${side}: ${what} by ${size.toFixed(1)}`);
    }
  }
});

test('playerReactions: spent she stumbles now and then, never in a scene, at a walk or when she is well', () => {
  const stumbles = (options: NonNullable<Parameters<typeof perform>[2]>, speed: number, seconds = 34) => {
    const track = perform('player', [{ seconds, speed }], options);
    const plain = perform('player', [{ seconds, speed }], { tired: options.tired });
    const more = track.map((m, i) => leanOf(m) - leanOf(plain[i]));
    assert.ok(track.every((m, i) => m.x === plain[i].x && m.z === plain[i].z), 'another way');
    assert.ok(jerk(track.filter((m) => m.t > 1)).size < jerk(plain.filter((m) => m.t > 1)).size + 0.5, 'jerks');
    return track.filter((_, i) => i > 0 && more[i] > 9 && more[i - 1] <= 9).map((m) => m.t);
  };
  const weak = stumbles({ tired: true, around: {} }, 2.04);
  assert.ok(weak.length >= 2 && weak.length <= 3, `weak: at ${weak.map((t) => t.toFixed(1)).join()} s`);
  for (const [i, t] of weak.entries()) assert.ok(i === 0 || t - weak[i - 1] > 11.5, `again after ${(t - weak[i - 1]).toFixed(1)} s`);
  const late = stumbles({ around: {} }, RUN, 24);
  assert.ok(late.length === 1 && late[0] > 13, `well: at ${late.map((t) => t.toFixed(1)).join()} s`);
  assert.deepEqual(stumbles({ tired: true, around: { busy: true } }, 2.04, 20), []);
  assert.deepEqual(stumbles({ tired: true, around: {} }, WALK, 20), []);
});

test('playerReactions: running into somebody she does as the actor did, away from them, and it is over soon', () => {
  const legs = [{ seconds: 0.5 }, { seconds: 4, speed: RUN }];
  for (const slot of PLAYERS) {
    const alone = perform(slot, legs, { around: { walkable: somebody(0).walkable } });
    for (const side of [1, -1]) {
      const track = perform(slot, legs, { around: somebody(0.12 * side) });
      const at = track.find((m) => m.t > 1 && m.loco.speed <= 0.5)!.t;
      const then = track.map((m, i) => ({ m, was: alone[i] })).filter(({ m }) => m.t > at);
      const aside = ({ joints: { head, hips } }: Moment) => (head.x - hips.x) * -side;
      const over = Math.max(...then.map(({ m, was }) => aside(m) - aside(was)));
      assert.ok(over > 0.08, `${slot}, side ${side}: she goes over by ${over.toFixed(2)}`);
      const near = (m: Moment) => (side === 1 ? m.joints.leftHand : m.joints.rightHand).y;
      const up = Math.max(...then.map(({ m, was }) => near(m) - near(was)));
      assert.ok(up > 0.15, `${slot}, side ${side}: the arm on that side rises by ${up.toFixed(2)}`);
      const late = then.filter(({ m }) => m.t > at + 1.5).map(({ m, was }) => Math.abs(aside(m) - aside(was)));
      assert.ok(Math.max(...late) < 0.04, `${slot}, side ${side}: still ${Math.max(...late).toFixed(2)} off`);
    }
  }
});

test('playerReactions: whatever throws her, she goes where she would have gone, and the next move ends it', () => {
  const settled = (track: Moment[], plain: Moment[], from: number, what: string) => {
    for (const [i, m] of track.entries()) {
      assert.ok(m.x === plain[i].x && m.z === plain[i].z && m.loco.yaw === plain[i].loco.yaw, `${what}: another way at ${m.t.toFixed(2)} s`);
      // (The feet may be in another place by now, what is above them is not.)
      if (m.t > from) assert.ok(Math.abs(leanOf(m) - leanOf(plain[i])) < 4, `${what}: ${(leanOf(m) - leanOf(plain[i])).toFixed(1)}° at ${m.t.toFixed(2)} s`);
    }
    const size = jerk(track.filter((m) => m.t > 0.7)).size;
    assert.ok(size < Math.max(5, jerk(plain.filter((m) => m.t > 0.7)).size + 0.8), `${what}: jerks by ${size.toFixed(1)}`);
  };
  for (const slot of PLAYERS) {
    for (const go of [0, 90, 180]) {
      for (const speed of [WALK, RUN]) {
        // In the middle of it, the trunk over her feet.
        const legs = [{ seconds: 1.8, speed: RUN }, { seconds: 0.5 }, { seconds: 1.6, speed, go }];
        settled(perform(slot, legs, { around: {} }), perform(slot, legs), 1.8 + 0.5 + 0.55, `${slot} ${go}° at ${speed}`);
      }
    }
  }
  const r = new PlayerReactions();
  const loco = { ...createLocomotionState(0), mode: 'move' as const, speed: RUN };
  live(r, 2, still({ speed: RUN, goYaw: 0, loco }));
  const stop = still({ speed: 1, loco: { ...loco, mode: 'stand' } });
  live(r, 0.5, stop);
  const { posture, sway } = r.update(1 / 60, stop);
  assert.ok(posture.stoop > 0.3 && posture.wide > 0.3 && sway.foot !== null, 'she catches her balance');
  r.update(1 / 60, still({ speed: 1, goYaw: 1, loco }));
  assert.equal(sway.foot, null, 'the step is off at once');
  live(r, 0.45, still({ speed: 1, goYaw: 1, loco }));
  assert.ok(Math.abs(posture.stoop) < 0.06 && posture.wide < 0.06, `still ${posture.stoop.toFixed(2)}, ${posture.wide.toFixed(2)}`);
});
