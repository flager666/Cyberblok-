import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createLocomotionState } from '../game/locomotion';
import { MAPS } from '../game/maps';
import { jerk, loadPlayers, loadRecordings, perform, PLAYERS, slides } from './playerTestKit';
import { findTop, findTouch, TOUCH_AT_MOST, USE_MOTIONS, UseAction } from './useActions';

await loadPlayers();
loadRecordings();

/** What she uses, where it is touched: to the left, over the floor, ahead (tiles). */
const PLACES: Array<{ name: string; kind: keyof typeof USE_MOTIONS; x: number; y: number; z: number }> = [
  { name: 'a terminal right in front', kind: 'terminal', x: 0, y: 0.92, z: 0.35 },
  { name: 'a terminal a step away', kind: 'terminal', x: 0.1, y: 0.92, z: 1.2 },
  { name: 'a terminal to her left', kind: 'terminal', x: 0.7, y: 0.92, z: 0.2 },
  { name: 'a terminal behind her', kind: 'terminal', x: -0.2, y: 0.92, z: -0.7 },
  { name: 'a door', kind: 'door', x: 0, y: 0.88, z: 0.7 },
  { name: 'a board', kind: 'apocalypse_board', x: 0, y: 1.12, z: 0.6 },
  { name: 'a box on the floor', kind: 'ddr4', x: 0, y: 0.36, z: 0.5 },
  { name: 'scrap a step away', kind: 'ewaste_pile', x: -0.2, y: 0.28, z: 1.1 },
  { name: 'a pot to her left', kind: 'bigos', x: 0.7, y: 0.4, z: 0.1 },
  { name: 'a jar on a stool', kind: 'danek_jar', x: 0, y: 0.68, z: 0.6 },
];

test('every kind of thing on the maps has a motion or is left out on purpose', () => {
  const kinds = new Set(Object.values(MAPS).flatMap((m) => m.interactables.map((o) => o.kind)));
  for (const kind of kinds) assert.ok(kind in USE_MOTIONS, kind);
  const left = [...kinds].filter((k) => USE_MOTIONS[k] === null).sort();
  assert.deepEqual(left, ['alley_passage', 'flager_desk', 'hologram', 'jasnowidz', 'npc', 'npc_melci', 'rysiek_stall']);
});

for (const slot of PLAYERS) {
  for (const { name, kind, x, y, z } of PLACES) {
    test(`${slot}: her hand lands on ${name}`, () => {
      const run = (fps: number) =>
        perform(slot, [{ seconds: 1.2 }, { seconds: 2.3, use: { motion: USE_MOTIONS[kind]!, x, y, z } }], { fps });
      const at = [60, 30].map((fps) => {
        const track = run(fps);
        const effect = track.find((m) => m.used);
        assert.ok(effect && effect.t - 1.2 <= TOUCH_AT_MOST + 1.5 / fps, `takes effect after ${effect && effect.t - 1.2} s`);
        const hands = track.flatMap((m) => (m.hand ? [{ ...m.hand, t: m.t }] : []));
        const there = hands.filter((h) => h.weight > 0.999);
        assert.ok(there.length >= 0.1 * fps, 'the hand stays for a moment');
        for (const h of there) assert.ok(h.off < 0.03, `the hand is ${h.off.toFixed(3)} away at ${h.t.toFixed(2)} s`);
        for (const h of hands) assert.ok(h.elbow > 25 && h.elbow < 172, `the elbow is at ${h.elbow.toFixed(0)}° at ${h.t.toFixed(2)} s`);
        assert.equal(track.at(-1)!.hand, null, 'her arm hangs again');
        const knees = Math.min(...track.flatMap((m) => m.knees));
        assert.ok(knees > 50, `a knee is bent to ${knees.toFixed(0)}°`);
        const hard = jerk(track.filter((m) => m.t > 1.1));
        assert.ok(hard.size < (fps === 60 ? 7 : 10), `${hard.what} jerks by ${hard.size.toFixed(1)}`);
        const slide = slides(track.filter((m) => m.t > 1.1));
        const mean = slide.reduce((a, b) => a + b, 0) / slide.length;
        assert.ok(mean < 0.06, `her feet slide at ${mean.toFixed(3)} tiles/s`);
        return there[0].t;
      });
      assert.ok(Math.abs(at[0] - at[1]) < 0.1, `at 60 frames ${at[0].toFixed(2)} s, at 30 ${at[1].toFixed(2)} s`);
    });
  }
}

test('walking off, she lets go at once and goes where the controls say', () => {
  for (const kind of ['terminal', 'ddr4'] as const) {
    const motion = USE_MOTIONS[kind]!;
    const track = perform('player', [
      { seconds: 1 },
      { seconds: 0.7, use: { motion, x: 0, y: motion.onTop ? 0.36 : 0.92, z: 0.6 } },
      { seconds: 1, go: 180, speed: 1.276 },
    ]);
    const off = track.filter((m) => m.t > 1.7);
    assert.ok(off.findIndex((m) => m.hand === null) < 0.25 * 60, `${kind}: the hand still holds on`);
    assert.ok(off.find((m) => m.t > 2.35)!.speed > 1, `${kind}: she is slow to walk off`);
    const hard = jerk(track.filter((m) => m.t > 1.6));
    assert.ok(hard.size < 7, `${kind}: ${hard.what} jerks by ${hard.size.toFixed(1)}`);
  }
});

test('the button again skips the motion, something else in between calls it off', () => {
  const from = { x: 0, z: 0, loco: createLocomotionState(0) };
  const touch = { point: new THREE.Vector3(0, 0.92, 0.8) };
  const calls: string[] = [];
  const effect = () => calls.push('used');
  const done = () => calls.length;
  const use = new UseAction();
  assert.ok(use.begin(USE_MOTIONS.terminal!, touch, from, effect));
  use.update(1 / 60);
  assert.ok(use.reaching && done() === 0);
  use.skip();
  assert.ok(!use.reaching && done() === 1);
  for (let i = 0; i < 60; i++) use.update(1 / 60);
  assert.ok(!use.active && done() === 1, 'once is enough');

  assert.ok(use.begin(USE_MOTIONS.terminal!, touch, from, effect));
  use.update(1 / 60);
  use.cancel();
  for (let i = 0; i < 60; i++) use.update(1 / 60);
  assert.ok(!use.active && done() === 1);

  assert.equal(use.begin(USE_MOTIONS.terminal!, { point: new THREE.Vector3(0, 0.92, 2.4) }, from, effect), false);
  assert.ok(!use.active, 'too far away: nothing begins');
});

test('she touches what is solid, a low thing from above', () => {
  const thing = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.4), new THREE.MeshStandardMaterial());
  box.position.set(0, 0.2, 1);
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 3, 0.8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.2 })
  );
  beam.position.set(0, 1.5, 1);
  thing.add(box, beam);
  const from = { x: 0, z: 0 };
  const front = findTouch(thing, from, 0.92)!;
  assert.ok(Math.abs(front.point.z - 0.8) < 1e-3 && front.point.y < 0.4, 'the front, at its upper edge');
  assert.ok(front.normal.z < -0.99);
  const top = findTop(thing, from)!;
  assert.ok(Math.abs(top.point.y - 0.4) < 1e-3 && top.point.z > 0.8 && top.point.z < 1.1);
  thing.remove(box);
  assert.equal(findTouch(thing, from, 0.92), null, 'only light: nothing to touch');
});
