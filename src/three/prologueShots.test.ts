import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { IMPLANT, IMPLANT_TEXTS, PROLOGUE_MOVES, PROLOGUE_SHOTS, PROLOGUE_STROLLS, PROLOGUE_TIMES, fadeAt, keyedAt, shotIndexAt } from './prologueShots';

test('prologueShots: the shots follow each other without a gap', () => {
  assert.equal(PROLOGUE_SHOTS[0].from, 0);
  PROLOGUE_SHOTS.slice(1).forEach((s, i) => assert.equal(s.from, PROLOGUE_SHOTS[i].to, s.id));
  for (const s of PROLOGUE_SHOTS) {
    assert.ok(s.to - s.from >= 1.3 && s.to - s.from <= 7, `${s.id} lasts ${s.to - s.from} s`);
    assert.ok((s.fadeIn ?? 0) + (s.fadeOut ?? 0) < s.to - s.from, s.id);
    assert.equal(PROLOGUE_SHOTS[shotIndexAt((s.from + s.to) / 2)], s);
  }
  assert.ok(PROLOGUE_TIMES.length > 42 && PROLOGUE_TIMES.length < 54, `${PROLOGUE_TIMES.length} s`);
});

test('prologueShots: it starts and ends in black, and every change of place goes through black', () => {
  assert.equal(fadeAt(PROLOGUE_SHOTS[0], 0), 1);
  assert.equal(fadeAt(PROLOGUE_SHOTS[PROLOGUE_SHOTS.length - 1], PROLOGUE_TIMES.length), 1);
  PROLOGUE_SHOTS.slice(1).forEach((s, i) => {
    const last = PROLOGUE_SHOTS[i];
    if (last.set !== s.set) assert.ok(fadeAt(last, last.to) === 1 && fadeAt(s, s.from) === 1, s.id);
  });
});

test('prologueShots: the events fall into their shots', () => {
  const at = (t: number) => PROLOGUE_SHOTS[shotIndexAt(t)].id;
  const { clock, flash, implant, wake, lookAround, title } = PROLOGUE_TIMES;
  assert.deepEqual([clock, flash, implant, wake, lookAround, title[1]].map(at), ['clock', 'face', 'implant', 'wake', 'finale', 'block']);
  for (const m of PROLOGUE_MOVES) assert.ok(m.to > m.from);
  for (const s of PROLOGUE_STROLLS) assert.ok(Math.hypot(s.toX - s.x, s.toZ - s.z) > s.pace * 2.6, 'somebody arrives too soon');
});

test('prologueShots: the eye opens, reads the message and closes again', () => {
  const { from, to } = PROLOGUE_SHOTS.find((s) => s.id === 'implant')!;
  assert.equal(keyedAt(IMPLANT.lids, 0), 0);
  assert.equal(keyedAt(IMPLANT.lids, to - from), 0);
  for (const keys of Object.values(IMPLANT)) keys.slice(1).forEach(([t], i) => assert.ok(t > keys[i][0]));
  // Long enough to read it with the eye open
  let open = 0;
  let clear = 0;
  for (let t = 0; t < to - from; t += 0.01) {
    if (keyedAt(IMPLANT.lids, t) < 0.6) continue;
    if (keyedAt(IMPLANT.text, t) > 0.5) open += 0.01;
    else if (t > 2) clear += 0.01;
  }
  assert.ok(open > 3.5, `${open.toFixed(2)} s`);
  assert.ok(clear > 1, `the room without the message for ${clear.toFixed(2)} s`);
  assert.equal(keyedAt(IMPLANT.done, 5.2), 1);
});

test('prologueShots: Godot has the same plan', { skip: !existsSync('godot/data/prologue.json') }, () => {
  const there = JSON.parse(readFileSync('godot/data/prologue.json', 'utf8'));
  const here = { shots: PROLOGUE_SHOTS, times: PROLOGUE_TIMES, moves: PROLOGUE_MOVES, strolls: PROLOGUE_STROLLS, implant: IMPLANT, texts: IMPLANT_TEXTS };
  assert.deepEqual(there, JSON.parse(JSON.stringify(here)), 'npm --prefix scripts/godot run data');
});
