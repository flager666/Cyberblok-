import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceToStage,
  createCyberWorld,
  getCyberSnapshot,
  spawnWitekBoss,
  stepCyberWorld,
  triggerKartofelPowerbank,
  triggerSmartBomb,
} from './cyberspaceEngine';

const IDLE_INPUT = {
  up: false,
  down: false,
  left: false,
  right: false,
  fireHeld: false,
  bombPressed: false,
};

test('Raiden shooter survives opening 3 seconds without player input', () => {
  const world = createCyberWorld(3, false);
  for (let i = 0; i < 60; i++) {
    stepCyberWorld(world, 0.05, IDLE_INPUT);
  }
  assert.equal(world.defeated, false);
  assert.equal(world.stage, 1);
  assert.ok(world.player.lives > 0);
});

test('Firing Vulcan emits player bullets and weapon capsules cycle Red Vulcan <-> Blue Laser', () => {
  const world = createCyberWorld(3, false);
  stepCyberWorld(world, 0.016, { ...IDLE_INPUT, fireHeld: true });
  assert.ok(world.bullets.some((b) => b.fromPlayer && b.kind === 'vulcan'));

  // Spawn cycling weapon powerup right above player and wait 2.3s to verify color cycle
  world.powerUps.push({
    id: 500,
    x: world.player.x,
    y: world.player.y - 260,
    vy: 20,
    kind: 'weapon',
    weaponColor: 'vulcan',
    cycleTimer: 2.2,
    age: 0,
  });
  for (let i = 0; i < 48; i++) {
    stepCyberWorld(world, 0.05, IDLE_INPUT);
  }
  assert.equal(world.powerUps[0].weaponColor, 'laser');

  // Collect Blue Laser capsule -> switches player weapon to laser
  world.powerUps[0].x = world.player.x;
  world.powerUps[0].y = world.player.y;
  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.equal(world.player.weapon, 'laser');
});

test('Smart Bomb EMP clears all enemy bullets and damages active enemies', () => {
  const world = createCyberWorld(4, true);
  world.bullets.push({
    id: 901,
    x: 300,
    y: 400,
    vx: 0,
    vy: 150,
    radius: 6,
    damage: 1,
    fromPlayer: false,
    kind: 'enemy_orb',
    life: 3,
  });
  world.enemies.push({
    id: 902,
    kind: 'scout',
    x: 320,
    y: 220,
    vx: 0,
    vy: 100,
    radius: 18,
    hp: 30,
    maxHp: 30,
    age: 1,
    fireCooldown: 2,
    patternPhase: 0,
    scoreValue: 150,
    hitFlash: 0,
  });

  const bombsBefore = world.player.bombs;
  const fired = triggerSmartBomb(world);
  assert.equal(fired, true);
  assert.equal(world.player.bombs, bombsBefore - 1);
  assert.equal(world.bullets.filter((b) => !b.fromPlayer).length, 0);
  assert.equal(world.enemies.length, 0);
});

test('3-stage progression advances Stage 1 -> Stage 2 -> Stage 3 -> Cosmic Boss WITEK-OMEGA', () => {
  const world = createCyberWorld(4, false);
  assert.equal(world.stage, 1);

  advanceToStage(world, 2);
  assert.equal(world.stage, 2);
  assert.equal(world.boss.active, false);

  advanceToStage(world, 3);
  assert.equal(world.stage, 3);

  spawnWitekBoss(world);
  assert.equal(world.boss.active, true);
  assert.equal(world.boss.entering, true);

  // Let dreadnought descend into battle position
  for (let i = 0; i < 80; i++) {
    stepCyberWorld(world, 0.05, IDLE_INPUT);
  }
  assert.equal(world.boss.entering, false);
  assert.ok(Math.abs(world.boss.y - world.boss.targetY) <= 26);
});

test('Destroying WITEK-OMEGA wing turrets and core transitions through Phases 1-3 to climax', () => {
  const world = createCyberWorld(6, true, true);
  spawnWitekBoss(world);
  world.boss.entering = false;
  world.boss.y = world.boss.targetY;
  world.player.weapon = 'laser';
  world.player.weaponLevel = 4;

  // Target left turret, then right turret, then center core with direct laser fire
  world.player.x = world.boss.x + world.boss.leftTurret.offsetX;
  for (let i = 0; i < 90 && !world.boss.leftTurret.destroyed; i++) {
    world.player.invulnTimer = 1;
    world.player.x = world.boss.x + world.boss.leftTurret.offsetX;
    stepCyberWorld(world, 0.05, { ...IDLE_INPUT, fireHeld: true });
  }
  assert.equal(world.boss.leftTurret.destroyed, true);

  for (let i = 0; i < 90 && !world.boss.rightTurret.destroyed; i++) {
    world.player.invulnTimer = 1;
    world.player.x = world.boss.x + world.boss.rightTurret.offsetX;
    stepCyberWorld(world, 0.05, { ...IDLE_INPUT, fireHeld: true });
  }
  assert.equal(world.boss.rightTurret.destroyed, true);

  for (let i = 0; i < 240 && !world.climaxReported; i++) {
    world.player.invulnTimer = 1;
    world.player.x = world.boss.x;
    stepCyberWorld(world, 0.05, { ...IDLE_INPUT, fireHeld: true });
  }

  const snap = getCyberSnapshot(world);
  assert.equal(world.boss.destroyed, true);
  assert.equal(snap.bossPhase, 3);
  assert.equal(snap.frozen, true);
  assert.equal(world.climaxReported, true);
});

test('WITEK-OMEGA Phase 1, Phase 2, and Phase 3 execute distinct attack patterns and 2D movement', () => {
  const world = createCyberWorld(5, true);
  spawnWitekBoss(world);
  world.boss.entering = false;
  world.boss.y = world.boss.targetY;
  world.player.invulnTimer = 99;

  // --- Phase 1: Pendulum Feints + ZAPORA KLESZCZOWA & FALA ZAPOROWA Z LUKĄ ---
  const seenPhase1Patterns = new Set<string>();
  const phase1YPositions = new Set<number>();
  for (let i = 0; i < 95; i++) {
    stepCyberWorld(world, 0.05, IDLE_INPUT);
    seenPhase1Patterns.add(world.boss.attackName);
    phase1YPositions.add(Math.round(world.boss.y));
  }
  assert.equal(world.boss.phase, 1);
  assert.ok(seenPhase1Patterns.has('ZAPORA KLESZCZOWA'));
  assert.ok(seenPhase1Patterns.has('FALA ZAPOROWA Z LUKĄ'));
  assert.ok(phase1YPositions.size > 3, 'Phase 1 should vary vertical Y as well as X');

  // --- Phase 2: Figure-8 Stalker + PODWÓJNA HELISA, WŁÓCZNIA KWANTU & ŚLEDZĄCY MEGA-LASER ---
  world.boss.hp = Math.round(world.boss.maxHp * 0.55);
  world.boss.phase = 2;
  world.boss.phaseTime = 0;
  world.boss.patternIndex = 0;
  world.boss.attackTimer = 0.05;
  world.boss.subBurstCount = 0;
  world.bullets = [];

  const seenPhase2Patterns = new Set<string>();
  for (let i = 0; i < 140; i++) {
    stepCyberWorld(world, 0.05, IDLE_INPUT);
    seenPhase2Patterns.add(world.boss.attackName);
  }
  assert.ok(seenPhase2Patterns.has('PODWÓJNA HELISA'));
  assert.ok(seenPhase2Patterns.has('WŁÓCZNIA KWANTU'));
  assert.ok(seenPhase2Patterns.has('ŚLEDZĄCY MEGA-LASER'));
  assert.ok(
    world.bullets.some((b) => !b.fromPlayer && b.kind === 'enemy_needle'),
    'Phase 2 double helix and spear should emit high-speed enemy_needle projectiles'
  );

  // --- Phase 3: Erratic Jukes + Ramming Lunge (SZARŻA TARANUJĄCA!) & SUPERNOWA OMEGA ---
  world.boss.hp = Math.round(world.boss.maxHp * 0.22);
  world.boss.phase = 3;
  world.boss.phaseTime = 0;
  world.boss.patternIndex = 0;
  world.boss.laserState = 'idle';
  world.boss.attackTimer = 0.05;
  world.boss.lungeState = 'none';
  world.boss.lungeTimer = 0.4;

  const seenLungeStates = new Set<string>();
  let maxBossY = world.boss.y;
  for (let i = 0; i < 80; i++) {
    stepCyberWorld(world, 0.05, IDLE_INPUT);
    seenLungeStates.add(world.boss.lungeState);
    if (world.boss.y > maxBossY) maxBossY = world.boss.y;
  }
  assert.ok(seenLungeStates.has('telegraph'), 'Phase 3 should telegraph ramming lunge');
  assert.ok(seenLungeStates.has('lunge'), 'Phase 3 should execute forward ramming lunge');
  assert.ok(maxBossY > 240, 'Phase 3 ramming lunge should surge deep down the arena');
});

test('Player defeat is genuinely reachable when shield and lives hit 0', () => {
  const world = createCyberWorld(1, false);
  world.player.lives = 1;
  world.player.shield = 1;
  world.player.invulnTimer = 0;
  world.bullets.push({
    id: 777,
    x: world.player.x,
    y: world.player.y,
    vx: 0,
    vy: 0,
    radius: 8,
    damage: 1,
    fromPlayer: false,
    kind: 'enemy_orb',
    life: 2,
  });

  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.equal(world.player.lives, 0);
  assert.equal(world.defeated, true);
});

test('Reset Biologiczny perk grants +1 maxShield and starting shield in Act IV Cyberspace', () => {
  const baseline = createCyberWorld(3, false, false, false);
  const boosted = createCyberWorld(3, false, false, true);
  assert.equal(baseline.player.maxShield, 2);
  assert.equal(baseline.player.shield, 2);
  assert.equal(boosted.player.maxShield, 3);
  assert.equal(boosted.player.shield, 3);
});

test('Kartofel-Bank emergency powerbank restores 100% shields, resets cooldowns, adds EMP bomb, and clears nearby enemy bullets', () => {
  const world = createCyberWorld(4, true, false, false);
  world.player.shield = 1;
  world.player.fireCooldown = 0.8;
  world.player.missileCooldown = 1.2;
  const bombsBefore = world.player.bombs;

  // Add one nearby enemy bullet (cleared) and one far enemy bullet (preserved)
  world.bullets.push(
    {
      id: 801,
      x: world.player.x + 40,
      y: world.player.y - 50,
      vx: 0,
      vy: 120,
      radius: 6,
      damage: 1,
      fromPlayer: false,
      kind: 'enemy_orb',
      life: 3,
    },
    {
      id: 802,
      x: world.player.x,
      y: world.player.y - 450,
      vx: 0,
      vy: 120,
      radius: 6,
      damage: 1,
      fromPlayer: false,
      kind: 'enemy_orb',
      life: 3,
    }
  );

  const triggered = triggerKartofelPowerbank(world);
  assert.equal(triggered, true);
  assert.equal(world.player.shield, world.player.maxShield);
  assert.equal(world.player.fireCooldown, 0);
  assert.equal(world.player.missileCooldown, 0);
  assert.equal(world.player.bombs, Math.min(5, bombsBefore + 1));
  assert.ok(world.player.invulnTimer >= 2.5);
  assert.equal(world.bullets.some((b) => b.id === 801), false);
  assert.equal(world.bullets.some((b) => b.id === 802), true);
  assert.ok(world.statusBanner.toLowerCase().includes('organiczne'));
});



