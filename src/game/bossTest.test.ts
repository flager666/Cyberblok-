import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBossStart,
  buildBossTestState,
  createDefaultBossTestConfig,
  getBossStartConfig,
  previewBossLoadout,
  readUrlBossStart,
} from './bossTest';
import { createCyberWorld } from './cyberspaceEngine';
import { KARTOFEL_CHARGED_ITEM, createInitialState } from './rules';

const base = () => createInitialState(true);
const stats = () => {
  const s = base().stats;
  return { lutownica: s.lutownica, skrypty: s.skrypty, antyJulek: s.antyJulek, gadane: s.gadane, cwaniactwo: s.cwaniactwo };
};

test('boss test state is Act IV cyberspace with the chosen stats, items and outcomes', () => {
  const cfg = {
    ...createDefaultBossTestConfig(stats()),
    stats: { ...stats(), skrypty: 9, gadane: 14 },
    kartofel: true,
    firewall: true,
    gpu: 'mounted' as const,
    serverCooled: true,
    biologicalReset: true,
  };
  const s = buildBossTestState(base(), cfg);
  assert.equal(s.shell, 'playing');
  assert.equal(s.act, 4);
  assert.equal(s.mode, 'cyberspace');
  assert.equal(s.mapId, 'server_room');
  assert.equal(s.activeDialogueId, null);
  assert.equal(s.stats.skrypty, 9);
  assert.equal(s.stats.gadane, 10, 'stats are clamped to the absolute cap');
  assert.ok(s.inventory.some((i) => i.id === KARTOFEL_CHARGED_ITEM.id));
  assert.equal(s.flags.kartofelCharged, true);
  assert.equal(s.flags.boughtFirewall, true);
  assert.equal(s.flags.gpuOutcome, 'mounted');
  assert.equal(s.flags.serverCooled, true);
  assert.equal(s.flags.biologicalReset, true);
  assert.equal(s.flags.routerFixed, true);
  assert.equal(s.flags.bossDefeated, false);
});

test('without the Kartofel-Bank no charged bank is in the inventory', () => {
  const s = buildBossTestState(base(), createDefaultBossTestConfig(stats()));
  assert.ok(!s.inventory.some((i) => i.id === KARTOFEL_CHARGED_ITEM.id));
  assert.equal(s.flags.kartofelCharged, false);
});

test('start option maps to boss arrival config (stage 1 = none)', () => {
  const cfg = createDefaultBossTestConfig(stats());
  assert.equal(getBossStartConfig({ ...cfg, start: 'stage1' }), null);
  assert.equal(getBossStartConfig({ ...cfg, start: 'boss2' })?.phase, 2);
  assert.equal(getBossStartConfig({ ...cfg, start: 'boss3', weaponLevel: 9 })?.weaponLevel, 4);
});

test('applyBossStart puts the boss in place at the requested phase with the chosen weapon', () => {
  const world = createCyberWorld(3, false);
  applyBossStart(world, { phase: 3, weapon: 'laser', weaponLevel: 2, missiles: false });
  assert.equal(world.boss.active, true);
  assert.equal(world.boss.entering, false);
  assert.equal(world.boss.phase, 3);
  assert.equal(world.boss.form, 'mech', 'phase 3 starts as the mech, without the transform');
  assert.equal(world.boss.hp, Math.round(world.boss.maxHp * 0.25));
  assert.equal(world.checkpoint.stage, 'boss');
  assert.equal(world.checkpoint.weapon, 'laser');
  assert.equal(world.player.weapon, 'laser');
  assert.equal(world.player.weaponLevel, 2);
  assert.equal(world.player.hasMissiles, false);
});

test('loadout preview follows the engine: shields, bombs, Złoty Krzem, Flager aegis', () => {
  const cfg = createDefaultBossTestConfig(stats());
  const plain = previewBossLoadout(cfg);
  const full = previewBossLoadout({ ...cfg, firewall: true, serverCooled: true, biologicalReset: true, gpu: 'gifted_flager' });
  assert.equal(full.shield, plain.shield + 3);
  assert.equal(full.bombs, plain.bombs + 1);
  assert.equal(full.flagerAegis, 1);
  assert.equal(previewBossLoadout({ ...cfg, gpu: 'mounted' }).goldenSilicon, true);
  const fromStage1 = previewBossLoadout({ ...cfg, start: 'stage1', stats: { ...cfg.stats, skrypty: 6 } });
  // From stage 1 everyone starts with the single forward shot, whatever the skrypty
  assert.equal(fromStage1.weaponLevel, 1);
  assert.equal(fromStage1.missiles, false);
});

test('?boss=1&phase=2 URL shortcut still works', () => {
  assert.equal(readUrlBossStart('?shooter=1'), null);
  assert.deepEqual(readUrlBossStart('?shooter=1&boss=1&phase=2'), {
    phase: 2,
    weapon: 'vulcan',
    weaponLevel: 3,
    missiles: true,
  });
});
