import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceToStage,
  createCyberWorld,
  getAttackTelegraphs,
  getCyberSnapshot,
  stepCyberWorld,
  triggerSmartBomb,
  type CyberWorld,
  type Difficulty,
} from './cyberspaceEngine';
import { HUNTER_LANE, HUNTER_WINDUP, isGuardianKind, skipToGuardian } from './cyberGuardians';

const IDLE = { up: false, down: false, left: false, right: false, fireHeld: false, bombPressed: false };

function arrive(stage: 1 | 2, difficulty: Difficulty = 'normal'): CyberWorld {
  const world = createCyberWorld(4, false, false, false, { difficulty });
  if (stage === 2) advanceToStage(world, 2);
  skipToGuardian(world);
  for (let i = 0; i < 60 * 4; i++) stepCyberWorld(world, 1 / 60, IDLE);
  return world;
}
const guards = (w: CyberWorld) => w.enemies.filter((e) => isGuardianKind(e.kind));

test('Stages 1 and 2 end only once their guardian is down', () => {
  for (const stage of [1, 2] as const) {
    const world = arrive(stage);
    assert.equal(guards(world).length, stage);
    assert.ok(getCyberSnapshot(world).guardianName);
    world.player.invulnTimer = 999;
    for (let i = 0; i < 60 * 60; i++) stepCyberWorld(world, 1 / 60, IDLE);
    assert.equal(world.stage, stage, 'the stage waits');
    assert.equal(world.stageTransitionTimer, 0);
    for (const e of guards(world)) e.hp = 1;
    while (guards(world).length > 0) {
      const e = guards(world)[0];
      e.y = Math.max(60, Math.min(500, e.y));
      world.bullets.push({
        id: world.nextId++, x: e.x, y: e.y, vx: 0, vy: -1, radius: 7, damage: 20, fromPlayer: true, kind: 'laser', life: 1,
      });
      stepCyberWorld(world, 1 / 60, IDLE);
      world.hitstop = 0;
    }
    for (let i = 0; i < 60 * 4; i++) stepCyberWorld(world, 1 / 60, IDLE);
    assert.equal(world.stage, stage + 1);
  }
});

test('A guardian stops the laser, and one bomb does not finish it', () => {
  const world = arrive(1);
  const g = guards(world)[0];
  const hp = g.hp;
  world.bullets.push({
    id: world.nextId++, x: g.x, y: g.y + 30, vx: 0, vy: -940, radius: 7, damage: 20, fromPlayer: true, kind: 'laser', life: 1,
  });
  stepCyberWorld(world, 1 / 60, IDLE);
  assert.equal(g.hp, hp - 20);
  assert.ok(!world.bullets.some((b) => b.fromPlayer));
  triggerSmartBomb(world);
  assert.ok(g.hp > hp * 0.8);
});

test('The gunship curtain always opens within reach of the ship', () => {
  for (const x of [36, 200, 340, 480, 644]) {
    const world = arrive(1);
    world.player.invulnTimer = 999;
    world.player.x = x;
    let checked = 0;
    for (let i = 0; i < 60 * 20; i++) {
      const before = new Set(world.bullets.map((b) => b.id));
      stepCyberWorld(world, 1 / 60, IDLE);
      const wall = world.bullets.filter((b) => !before.has(b.id) && b.kind === 'boss_plasma').map((b) => b.x);
      if (wall.length === 0) continue;
      const edges = [-20, ...wall.sort((a, b) => a - b), world.width + 20];
      let best = Infinity;
      for (let k = 1; k < edges.length; k++) {
        if (edges[k] - edges[k - 1] < 150) continue;
        best = Math.min(best, Math.abs((edges[k] + edges[k - 1]) / 2 - x));
      }
      assert.ok(best < 340, `gap ${best} px away from x=${x}`);
      checked++;
    }
    assert.ok(checked >= 3);
  }
});

test('Hunters mark their lanes for over a second and dive inside them', () => {
  const world = arrive(2);
  world.player.invulnTimer = 999;
  let marked = 0;
  let lanes: Array<{ x: number; y: number; x2: number; y2: number }> = [];
  let dives = 0;
  for (let i = 0; i < 60 * 40; i++) {
    world.player.x = 340 + Math.sin(i / 50) * 280;
    stepCyberWorld(world, 1 / 60, IDLE);
    const now = getAttackTelegraphs(world).flatMap((t) => (t.kind === 'dive' ? [t] : []));
    if (now.length > 0) {
      marked += 1 / 60;
      lanes = now;
    } else if (world.guardian?.move === 'dive') {
      if (marked > 0) {
        assert.ok(marked >= HUNTER_WINDUP - 0.05 && marked >= 1, `marked for ${marked.toFixed(2)} s`);
        marked = 0;
        dives++;
      }
      guards(world).forEach((e, k) => {
        const l = lanes[k];
        const len = Math.hypot(l.x2 - l.x, l.y2 - l.y);
        const off = Math.abs((e.x - l.x) * (l.y2 - l.y) - (e.y - l.y) * (l.x2 - l.x)) / len;
        assert.ok(off < HUNTER_LANE - e.radius + 1, `off the lane by ${off}`);
      });
    }
  }
  assert.ok(dives >= 3, `${dives} dives`);
});

test('A level 1 weapon is enough for both guardians', () => {
  for (const stage of [1, 2] as const) {
    const world = createCyberWorld(1, false);
    if (stage === 2) advanceToStage(world, 2);
    skipToGuardian(world);
    let t = 0;
    while (world.stage === stage && t < 150) {
      const target = guards(world).find((e) => e.y > 0 && e.y < world.player.y);
      const dx = target ? target.x - world.player.x : 0;
      world.player.invulnTimer = 9;
      stepCyberWorld(world, 1 / 60, { ...IDLE, moveX: Math.max(-1, Math.min(1, dx / 30)), moveY: 0, fireHeld: true });
      t += 1 / 60;
    }
    assert.ok(t < 100, `stage ${stage} guardian took ${t.toFixed(0)} s`);
  }
});
