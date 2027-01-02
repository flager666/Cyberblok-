import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { FIGURES, FLATS, STREET_WINDOWS, TENANTS, TOWER, swingAt, wholeRound } from './tenants';
import { openingOf } from './kit/towerWindows';
import { buildFigure } from './kit/windowFigures';

/** Every window there is: its middle, its floor, and how far its room goes back. */
const WINDOWS = {
  exterior: FLATS.flatMap((row, f) => row.map((flat, c) => ({ ...openingOf(TOWER.x0, TOWER.y0, f, c, flat), z: TOWER.z, depth: 1.7 }))),
  street: STREET_WINDOWS.map((o) => ({ ...o, depth: o.depth! })),
};

test('tenants: no flat looks like the one beside, above or below it', () => {
  FLATS.forEach((row, f) => row.forEach((flat, c) => {
    for (const other of [row[c + 1], FLATS[f + 1]?.[c]]) if (other) assert.notEqual(flat.kind, other.kind, `floor ${f}, flat ${c}`);
  }));
  assert.equal(new Set(STREET_WINDOWS.map((o) => o.kind)).size, STREET_WINDOWS.length);
});

test('tenants: everybody stands in a room, on its floor, behind its window', () => {
  for (const who of TENANTS) {
    const [x, y, z] = who.at;
    const room = WINDOWS[who.place].find((o) => Math.abs(x - o.x) < o.w / 2 + 0.1 && Math.abs(y - (o.y - o.sill)) < 0.1);
    assert.ok(room, `${who.id} is at no window`);
    assert.ok(z < room.z - 0.45 && z > room.z - room.depth + 0.3, `${who.id} is in the glass or in the wall`);
    assert.ok(who.at[1] + who.height > room.y - room.h / 2 + 0.3, `${who.id} can't be seen`);
  }
  for (const f of FIGURES) {
    const reach = Math.max(0, ...f.swings.filter((s) => s.joint === '' && s.on === 'x').map((s) => Math.abs(s.mid) + s.by));
    const room = WINDOWS[f.place].find((o) => Math.abs(f.at[0] - o.x) + reach < 1.25 && Math.abs(f.at[1] - (o.y - o.sill)) < 1.2);
    assert.ok(room, `${f.name} is at no window`);
    assert.ok(f.at[2] > room.z - room.depth + 0.2, `${f.name} is in the wall`);
  }
});

test('tenants: the Street stays light', () => {
  assert.ok(TENANTS.filter((t) => t.place === 'street').length <= 2);
  assert.ok(FIGURES.filter((f) => f.place === 'street').length <= 2);
});

test('tenants: the figures have the joints that move, and their own names', () => {
  assert.equal(new Set(FIGURES.map((f) => f.name)).size, FIGURES.length);
  for (const f of FIGURES) {
    const figure = buildFigure(f);
    const unseen = f.place === 'street' ? /^Leg/ : /^$/;
    for (const s of f.swings) if (!unseen.test(s.joint) || s.joint === '') assert.ok(figure.getObjectByName(f.name + s.joint), f.name + s.joint);
  }
});

test('tenants: a swing stays between its ends', () => {
  const s = { joint: 'Head', on: 'rx', mid: 0.2, by: 0.3, every: 4, hold: true } as const;
  assert.ok(Math.abs(swingAt(s, 1) - 0.5) < 1e-9 && Math.abs(swingAt(s, 3) + 0.1) < 1e-9);
  for (let t = 0; t < 4; t += 0.1) assert.ok(Math.abs(swingAt(s, t) - 0.2) <= 0.3 + 1e-9);
  assert.equal(wholeRound(24, 6), 24);
  assert.equal(wholeRound(25, 6), 30);
});

test('tenants: every model knows its moves, and they fit into the round', { skip: !existsSync('godot/characters/npc.clips') }, () => {
  for (const who of TENANTS) {
    const file = readFileSync(`godot/characters/${who.model}.clips`);
    const { clips } = JSON.parse(file.toString('utf8', 4, 4 + file.readUInt32LE(0))) as { clips: { name: string; length: number }[] };
    const long = new Map(clips.map((c) => [c.name, c.length]));
    for (const clip of [who.base, ...who.acts.map((a) => a.clip)]) assert.ok(long.has(clip), `${who.model} has no ${clip}`);
    const round = wholeRound(who.round, long.get(who.base)!);
    for (const a of who.acts) assert.ok(a.at + long.get(a.clip)! <= round + 0.01, `${who.id}: ${a.clip} is cut off`);
  }
});

test('tenants: Godot has the same people', { skip: !existsSync('godot/data/tenants.json') }, () => {
  const there = JSON.parse(readFileSync('godot/data/tenants.json', 'utf8'));
  assert.deepEqual(there, JSON.parse(JSON.stringify({ people: TENANTS, figures: FIGURES })), 'npm --prefix scripts/godot run data');
});
