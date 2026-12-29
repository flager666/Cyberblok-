import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceToStage,
  createCyberWorld,
  PLAYER_SPEED,
  stepCyberWorld,
  triggerSmartBomb,
  type CyberWorld,
  type StageNumber,
} from './cyberspaceEngine';
import {
  BARRIER_HALF_GAP,
  BARRIER_SPEED,
  BARRIER_WARN,
  BEAM_HALF_WIDTH,
  BEAM_WARN,
  beamDistance,
  HAZARD_PLAYER_RADIUS,
  HAZARD_SCHEDULE,
  type BarrierHazard,
  type BeamHazard,
  type DebrisHazard,
} from './cyberHazards';
import { GUARDIAN_TIME, GUARDIAN_WARNING } from './cyberGuardians';

const IDLE = { up: false, down: false, left: false, right: false, fireHeld: false, bombPressed: false };

/** A stage right before one of its hazard events, with no waves. */
function before(stage: StageNumber, event: number): CyberWorld {
  const world = createCyberWorld(4, false);
  if (stage > 1) advanceToStage(world, stage);
  world.waveCursor = 999;
  world.hazardCursor = event;
  world.stageTimer = HAZARD_SCHEDULE[stage][event].time - 0.01;
  world.player.invulnTimer = 0;
  return world;
}
function run(world: CyberWorld, seconds: number, input: Partial<typeof IDLE> & { moveX?: number; moveY?: number } = {}) {
  for (let i = 0; i < seconds * 60; i++) stepCyberWorld(world, 1 / 60, { ...IDLE, ...input });
}

test('Every stage has its own hazard and all of them are over before the guardian', () => {
  const kinds = { 1: 'barrier', 2: 'debris', 3: 'beam' } as const;
  for (const stage of [1, 2, 3] as const) {
    const events = HAZARD_SCHEDULE[stage];
    assert.ok(events.length >= 3);
    assert.ok(events.every((e, i) => i === 0 || e.time > events[i - 1].time));
    assert.ok(events.every((e) => e.items.every((d) => d.kind === kinds[stage])));
  }
  const world = before(1, HAZARD_SCHEDULE[1].length - 1);
  world.player.invulnTimer = 99;
  while (world.stageTimer < GUARDIAN_TIME - GUARDIAN_WARNING) stepCyberWorld(world, 1 / 60, IDLE);
  assert.equal(world.hazards.length, 0);
});

test('The gap of every firewall can be reached from anywhere in the arena', () => {
  HAZARD_SCHEDULE[1].forEach((_, event) => {
    for (const x of [36, 340, 644]) {
      for (const y of [60, 400, 774]) {
        const world = before(1, event);
        world.player.x = x;
        world.player.y = y;
        stepCyberWorld(world, 1 / 60, IDLE);
        const wall = world.hazards[0] as BarrierHazard;
        assert.ok(wall.warn > BARRIER_WARN - 0.05);
        const full = world.player.shield;
        for (let i = 0; i < 60 * 8; i++) {
          // the lowest wall that has not gone past yet
          const next = (world.hazards as BarrierHazard[]).find((h) => h.y < world.player.y + 25);
          const dx = next ? next.gapX - world.player.x : 0;
          stepCyberWorld(world, 1 / 60, { ...IDLE, moveX: Math.max(-1, Math.min(1, dx / 12)), moveY: 0 });
        }
        assert.equal(world.player.shield, full, `event ${event} from ${x},${y}`);
      }
    }
  });
  // two walls in a row: the second gap is reachable from the first in the time between them
  const [a, b] = HAZARD_SCHEDULE[1].slice(-2);
  const worst = 680 - 2 * (BARRIER_HALF_GAP + 30);
  assert.ok((b.time - a.time) * PLAYER_SPEED > worst);
  assert.ok((b.time - a.time) * BARRIER_SPEED > 200, 'room to move between them');
});

test('A firewall takes one shield segment and stops bullets from both sides', () => {
  const world = before(1, 0);
  world.player.x = 60;
  const full = world.player.shield;
  stepCyberWorld(world, 1 / 60, IDLE);
  const wall = world.hazards[0] as BarrierHazard;
  run(world, 3);
  const shot = (y: number, vy: number, fromPlayer: boolean, x: number) => {
    const id = world.nextId++;
    world.bullets.push({ id, x, y, vx: 0, vy, radius: 5, damage: 10, fromPlayer, kind: fromPlayer ? 'vulcan' : 'enemy_orb', life: 3 });
    return id;
  };
  const up = shot(wall.y + 60, -940, true, 60);
  const down = shot(wall.y - 40, 420, false, 100);
  const through = shot(wall.y + 60, -940, true, wall.gapX);
  run(world, 0.15);
  const left = world.bullets.map((b) => b.id);
  assert.ok(!left.includes(up) && !left.includes(down));
  assert.ok(left.includes(through));
  run(world, 4);
  assert.equal(world.player.shield, full - 1);
});

test('Scrap leaves a way past, shelters from fire and cracks for points', () => {
  HAZARD_SCHEDULE[2].forEach((ev, event) => {
    const world = before(2, event);
    world.player.invulnTimer = 99;
    for (let i = 0; i < 60 * 16; i++) {
      stepCyberWorld(world, 1 / 60, IDLE);
      // at any height the ship fits between the plates
      for (let y = 100; y < 780; y += 40) {
        const cut = world.hazards
          .flatMap((h) => (h.kind === 'debris' && Math.abs(h.y - y) < h.radius + 12 ? [h as DebrisHazard] : []))
          .sort((a, b) => a.x - b.x);
        let from = 24;
        let widest = 0;
        for (const h of cut) {
          widest = Math.max(widest, h.x - h.radius - from);
          from = h.x + h.radius;
        }
        widest = Math.max(widest, 656 - from);
        assert.ok(widest > 110, `event ${event}: only ${widest.toFixed(0)} px at y=${y}`);
      }
    }
    assert.ok(ev.items.some((d) => d.kind === 'debris' && (d.loot ?? 0) > 0));
  });

  const world = before(2, 0);
  world.player.invulnTimer = 99;
  run(world, 4);
  const plate = world.hazards.find((h) => h.kind === 'debris' && h.loot > 0) as DebrisHazard;
  world.bullets = [
    { id: 9001, x: plate.x, y: plate.y - plate.radius - 20, vx: 0, vy: 240, radius: 6, damage: 0, fromPlayer: false, kind: 'enemy_orb', life: 5 },
  ];
  run(world, 1);
  assert.equal(world.bullets.length, 0, 'an enemy shot does not get through');
  assert.equal(plate.hp, plate.maxHp, 'and does not wear the plate down');
  const score = world.score;
  triggerSmartBomb(world);
  run(world, 0.2);
  assert.ok(!world.hazards.includes(plate));
  assert.ok(world.score >= score + plate.loot);
});

test('Beams are marked for over a second and there is time to step out of all of them', () => {
  assert.ok(BEAM_WARN >= 1);
  HAZARD_SCHEDULE[3].forEach((_, event) => {
    for (const x of [36, 200, 340, 644]) {
      for (const y of [60, 420, 774]) {
        const world = before(3, event);
        world.player.x = x;
        world.player.y = y;
        stepCyberWorld(world, 1 / 60, IDLE);
        const beams = world.hazards as BeamHazard[];
        assert.ok(beams.length > 0 && beams.every((b) => b.warn > BEAM_WARN - 0.05));
        const safe = BEAM_HALF_WIDTH + HAZARD_PLAYER_RADIUS + 2;
        let reach = Infinity;
        for (let px = 36; px <= 644; px += 8) {
          for (let py = 60; py <= 774; py += 7) {
            if (beams.every((b) => beamDistance(b, px, py) > safe)) reach = Math.min(reach, Math.hypot(px - x, py - y));
          }
        }
        // half the warning is left for noticing it
        assert.ok(reach / PLAYER_SPEED < BEAM_WARN / 2, `event ${event} from ${x},${y}: ${reach.toFixed(0)} px away`);
      }
    }
  });
});

test('Standing in a beam costs one segment, and no hazard outlives the stage', () => {
  const world = before(3, 0);
  const full = world.player.shield;
  run(world, BEAM_WARN - 0.1);
  assert.equal(world.player.shield, full, 'harmless while it is only marked');
  run(world, 0.9);
  assert.equal(world.player.shield, full - 1);
  world.hazardCursor = 0;
  world.stageTimer = HAZARD_SCHEDULE[3][0].time;
  stepCyberWorld(world, 1 / 60, IDLE);
  assert.ok(world.hazards.length > 0);
  advanceToStage(world, 2);
  assert.equal(world.hazards.length, 0);
  assert.equal(world.hazardCursor, 0);
});
