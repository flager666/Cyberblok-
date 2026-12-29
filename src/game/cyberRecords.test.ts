import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceToStage,
  applyCheckpoint,
  createCyberWorld,
  recordCheckpoint,
  retryCheckpoint,
  setCyberDifficulty,
  stepCyberWorld,
} from './cyberspaceEngine';
import {
  flightGrade,
  flightPoints,
  GRADE_XP,
  GRADE_XP_SOURCE,
  loadRecords,
  submitFlight,
  type FlightResult,
} from './cyberRecords';
import { createInitialState, grantXp } from './rules';

const IDLE = { up: false, down: false, left: false, right: false, fireHeld: false, bombPressed: false };
const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

const flight = (over: Partial<FlightResult> = {}): FlightResult => ({
  score: 100000,
  bestCombo: 30,
  shipsLost: 0,
  retries: 0,
  time: 480,
  easiest: 'normal',
  ...over,
});

test('A clean flight is an S, and every loss or retry pulls the grade down', () => {
  assert.equal(flightGrade(flight()), 'S');
  assert.equal(flightGrade(flight({ bestCombo: 0 })), 'A');
  assert.equal(flightGrade(flight({ shipsLost: 1, bestCombo: 200 })), 'A');
  assert.equal(flightGrade(flight({ shipsLost: 3, retries: 1, bestCombo: 200 })), 'B');
  assert.equal(flightGrade(flight({ shipsLost: 9, retries: 3 })), 'C');
  for (let r = 0; r < 5; r++) {
    assert.ok(flightPoints(flight({ retries: r + 1 })) < flightPoints(flight({ retries: r })));
  }
});

test('Records are kept per difficulty and only a better score replaces them', () => {
  store.clear();
  assert.deepEqual(submitFlight(flight({ score: 500 })), { previous: 0, isRecord: true });
  assert.deepEqual(submitFlight(flight({ score: 400 })), { previous: 500, isRecord: false });
  assert.deepEqual(submitFlight(flight({ score: 100, easiest: 'hard' })), { previous: 0, isRecord: true });
  assert.equal(loadRecords().normal?.score, 500);
  assert.equal(loadRecords().hard?.score, 100);
  assert.equal(loadRecords().easy, undefined);
  store.set('cyberblok4_cyber_records_v1', '{"normal":{"score":"x"},"hard":5');
  assert.deepEqual(loadRecords(), {}, 'a damaged record is ignored');
});

test('A retry keeps the score from the stage start and remembers the losses', () => {
  const world = createCyberWorld(4, false);
  world.score = 7000;
  advanceToStage(world, 2);
  world.score = 9999;
  world.player.lives = 1;
  world.player.shield = 0;
  world.player.invulnTimer = 0;
  world.waveCursor = 999;
  world.bullets.push({
    id: 1, x: world.player.x, y: world.player.y, vx: 0, vy: 0, radius: 6, damage: 0, fromPlayer: false, kind: 'enemy_orb', life: 1,
  });
  stepCyberWorld(world, 1 / 60, IDLE);
  assert.ok(world.defeated);
  const cp = retryCheckpoint(world);
  const again = createCyberWorld(4, false, false, false, { difficulty: 'easy' });
  applyCheckpoint(again, cp);
  assert.equal(again.stage, 2);
  assert.equal(again.score, 7000);
  assert.equal(again.checkpoint.score, 7000);
  assert.equal(again.run.shipsLost, 1);
  assert.equal(again.run.retries, 1);
  assert.equal(again.run.easiest, 'easy', 'an easier retry counts as easy');
  setCyberDifficulty(again, 'hard');
  assert.equal(again.run.easiest, 'easy', 'and going back up does not undo it');
});

test('Old checkpoints without a score still load, and the first pick of the level is free', () => {
  const world = createCyberWorld(4, false);
  recordCheckpoint(world, 1);
  const { score: _s, run: _r, ...old } = world.checkpoint;
  const again = createCyberWorld(4, false);
  applyCheckpoint(again, old);
  assert.equal(again.score, 0);
  assert.equal(again.run.retries, 0);
  setCyberDifficulty(again, 'easy');
  setCyberDifficulty(again, 'hard');
  assert.equal(again.run.easiest, 'hard');
});

test('The XP for the grade is given once', () => {
  const start = createInitialState(true);
  const opts = { sourceId: GRADE_XP_SOURCE, label: 'x' };
  const once = grantXp(start, GRADE_XP, opts);
  assert.equal(once.xp, start.xp + GRADE_XP);
  assert.equal(grantXp(once, GRADE_XP, opts).xp, once.xp);
});
