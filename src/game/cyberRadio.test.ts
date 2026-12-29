import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceToStage,
  createCyberWorld,
  setBossMechPhase,
  spawnWitekBoss,
  stepCyberWorld,
  type CyberWorld,
} from './cyberspaceEngine';
import { createRadio, RADIO_COMBO, RADIO_GAP, RADIO_LINES, stepRadio, type RadioLine } from './cyberRadio';
import type { RelationshipTier } from './types';

const IDLE = { up: false, down: false, left: false, right: false, fireHeld: false, bombPressed: false };

test('Every moment has something to say in every relationship, in one short caption', () => {
  const events = new Set(RADIO_LINES.map((l) => l.event));
  assert.equal(events.size, 15);
  assert.equal(new Set(RADIO_LINES.map((l) => l.id)).size, RADIO_LINES.length);
  for (const ev of events) {
    for (const flager of ['cold', 'warm']) {
      for (const witek of ['cold', 'warm']) {
        const fits = RADIO_LINES.some(
          (l) => l.event === ev && (!l.tone || l.tone === (l.speaker === 'flager' ? flager : witek))
        );
        assert.ok(fits, `${ev} for ${flager}/${witek}`);
      }
    }
  }
  assert.ok(RADIO_LINES.every((l) => l.text.length <= 72));
});

/** A whole flight, with ships lost and long chains on the way. */
function flight(tier: RelationshipTier) {
  const world: CyberWorld = createCyberWorld(4, false);
  const radio = createRadio({ flager: tier, witek: tier });
  const heard: Array<{ at: number; line: RadioLine }> = [];
  for (let i = 0; i < 20 * 420; i++) {
    world.player.invulnTimer = 9;
    world.player.lives = i % 900 === 899 ? 2 : 3;
    world.combo = i % 700 > 600 ? RADIO_COMBO + 1 : 0;
    world.comboTimer = 2;
    if (world.guardian?.phase === 'fight' && world.stageTimer > 120) world.enemies = [];
    stepCyberWorld(world, 0.05, IDLE);
    const line = stepRadio(radio, world, 0.05);
    if (line) heard.push({ at: radio.time, line });
  }
  return heard;
}

test('Radio keeps its distance and never repeats a line in one run', () => {
  for (const tier of ['hostile', 'trusted'] as const) {
    const heard = flight(tier);
    assert.ok(heard.length >= 10, `${heard.length} lines`);
    assert.equal(new Set(heard.map((h) => h.line.id)).size, heard.length);
    heard.forEach((h, i) => assert.ok(i === 0 || h.at - heard[i - 1].at >= RADIO_GAP - 1e-6));
    const wrong = tier === 'hostile' ? 'warm' : 'cold';
    assert.ok(heard.every((h) => h.line.tone !== wrong));
    for (const ev of ['stage1', 'hazard1', 'guardian1_in', 'stage2', 'boss_in']) {
      assert.ok(heard.some((h) => h.line.event === ev), `${tier}: ${ev}`);
    }
  }
});

test('WITEK answers his transformation and his fury', () => {
  const world = createCyberWorld(4, false);
  advanceToStage(world, 3);
  spawnWitekBoss(world);
  const radio = createRadio({ flager: 'neutral', witek: 'neutral' });
  assert.equal(stepRadio(radio, world, 0.05)?.event, 'boss_in');
  radio.time += RADIO_GAP;
  world.boss.form = 'transforming';
  assert.equal(stepRadio(radio, world, 0.05)?.event, 'transform');
  radio.time += RADIO_GAP;
  setBossMechPhase(world, 3, 0.3);
  assert.equal(stepRadio(radio, world, 0.05)?.event, 'fury');
});

test('Flager tells once which shots can be shot down, when there are some to shoot', () => {
  const world = createCyberWorld(4, false);
  world.intro = 0;
  const radio = createRadio({ flager: 'neutral', witek: 'neutral' });
  assert.equal(stepRadio(radio, world, 0.05)?.id, 's1c');
  radio.time += RADIO_GAP;
  assert.equal(stepRadio(radio, world, 0.05), null);
  const ball = { id: 1, x: 300, y: 300, vx: 0, vy: 0, radius: 6, damage: 1, fromPlayer: false, life: 9 };
  world.bullets = [{ ...ball, kind: 'boss_plasma' }];
  assert.equal(stepRadio(radio, world, 0.05), null);
  world.bullets = [{ ...ball, kind: 'enemy_orb' }];
  assert.equal(stepRadio(radio, world, 0.05)?.id, 's1o');
  radio.time += 60;
  assert.equal(stepRadio(radio, world, 0.05), null);
});
