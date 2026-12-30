import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceToStage,
  ARMOR_SPARK_COLOR,
  applyCheckpoint,
  BOSS_PHASE2_FRACTION,
  BOSS_TRANSFORM_TIME,
  createCyberWorld,
  cyberScrollSpeed,
  destroyPlayerShip,
  DIFFICULTY_TUNING,
  LASER_PIERCE,
  setCyberDifficulty,
  GROUND_UNIT_SCROLL_FACTOR,
  groundUnitSpeed,
  getBossCannonLine,
  getBossCannonOrigin,
  getBossCannonPivot,
  getBossLeapHeight,
  getCyberSnapshot,
  isBossArmorHit,
  MECH_ADVANCE_DEPTH,
  MECH_CANNON_BARREL,
  MECH_LEAP_DROP,
  MECH_LEAP_SPLASH,
  MECH_MOVE_ORDER,
  isPointInCannonBeam,
  MECH_DASH_MARGIN,
  MECH_TUNING,
  COMBO_WINDOW,
  comboMultiplier,
  getAttackTelegraphs,
  MAGNET_RADIUS,
  TELEGRAPH_TIME,
  PLAYER_SPEED,
  SHIELD_BONUS_MAX,
  SPEED_BOOST,
  setBossMechPhase,
  spawnWitekBoss,
  STAGE_DIFFICULTY,
  STAGE_DURATIONS,
  STAGE_WAVES,
  stepCyberWorld,
  triggerKartofelPowerbank,
  triggerSmartBomb,
  type CyberWorld,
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
  assert.deepEqual(world.pendingKills, [902], 'the EMP kill is reported for the wreck');
});

test('Shot-down enemies are reported in pendingKills; ones that fly off-screen are not', () => {
  const world = createCyberWorld(4, true);
  const base = {
    vx: 0,
    radius: 18,
    maxHp: 30,
    age: 1,
    fireCooldown: 99,
    patternPhase: 0,
    scoreValue: 150,
    hitFlash: 0,
  };
  world.enemies.push(
    { ...base, id: 7001, kind: 'scout', x: 200, y: 300, vy: 0, hp: 1 },
    { ...base, id: 7002, kind: 'scout', x: 480, y: world.height + 64, vy: 120, hp: 30 }
  );
  world.bullets.push({
    id: 7003,
    x: 200,
    y: 300,
    vx: 0,
    vy: 0,
    radius: 6,
    damage: 50,
    fromPlayer: true,
    kind: 'vulcan',
    life: 1,
  });
  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.ok(!world.enemies.some((e) => e.id === 7001 || e.id === 7002), 'both are gone');
  assert.deepEqual(world.pendingKills, [7001]);

  // The next step starts a fresh list.
  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.ok(!world.pendingKills.includes(7001));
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

function bossInPlace(world: CyberWorld) {
  spawnWitekBoss(world);
  world.boss.entering = false;
  world.boss.y = world.boss.targetY;
}

function enemyShotAtPlayer(world: CyberWorld, id: number) {
  world.bullets.push({
    id,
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
}

test('Every run starts with a single forward shot and no missiles, whatever the skrypty', () => {
  for (const skrypty of [1, 5, 6, 10]) {
    const world = createCyberWorld(skrypty, true, true, true);
    assert.equal(world.player.weaponLevel, 1);
    assert.equal(world.player.hasMissiles, false);
    stepCyberWorld(world, 0.016, { ...IDLE_INPUT, fireHeld: true });
    assert.equal(world.bullets.filter((b) => b.fromPlayer).length, 1);
    assert.equal(world.bullets[0].vx, 0, 'the single shot goes straight ahead');
  }
});

test('A hit while the shield holds costs only shield; a hit without shield costs a ship and an upgrade', () => {
  const world = createCyberWorld(3, false);
  world.player.weaponLevel = 3;
  world.player.hasMissiles = true;
  const shield = world.player.shield;

  world.player.invulnTimer = 0;
  enemyShotAtPlayer(world, 9001);
  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.equal(world.player.shield, shield - 1);
  assert.equal(world.player.lives, 3);
  assert.equal(world.player.weaponLevel, 3);
  assert.equal(world.player.hasMissiles, true);

  // Drain the shield to 0, then take an unshielded hit: missiles go first
  world.player.shield = 0;
  world.player.invulnTimer = 0;
  world.hitstop = 0;
  enemyShotAtPlayer(world, 9002);
  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.equal(world.player.lives, 2);
  assert.equal(world.player.hasMissiles, false);
  assert.equal(world.player.weaponLevel, 3);
  assert.equal(world.player.shield, world.player.maxShield, 'respawn refills the shield');

  // Next lost ship drops a weapon level
  world.player.shield = 0;
  world.player.invulnTimer = 0;
  world.hitstop = 0;
  enemyShotAtPlayer(world, 9003);
  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.equal(world.player.lives, 1);
  assert.equal(world.player.weaponLevel, 2);
});

test('Missile capsule adds missiles only; weapon capsules level up to 4', () => {
  const world = createCyberWorld(3, false);
  const drop = (kind: 'weapon' | 'missile', id: number) => {
    world.powerUps.push({
      id,
      x: world.player.x,
      y: world.player.y,
      vy: 0,
      kind,
      weaponColor: world.player.weapon,
      cycleTimer: 9,
      age: 0,
    });
    stepCyberWorld(world, 0.016, IDLE_INPUT);
  };
  drop('missile', 1);
  assert.equal(world.player.hasMissiles, true);
  assert.equal(world.player.weaponLevel, 1);
  for (let i = 0; i < 5; i++) drop('weapon', 10 + i);
  assert.equal(world.player.weaponLevel, 4);
});

test('Stages last about two minutes, get harder, and hand out weapon capsules sparingly', () => {
  for (const stage of [1, 2, 3] as const) {
    assert.ok(STAGE_DURATIONS[stage] >= 110 && STAGE_DURATIONS[stage] <= 130);
    const waves = STAGE_WAVES[stage];
    assert.ok(waves.length >= 25, `stage ${stage} should have many waves`);
    assert.ok(waves.every((wv, i) => i === 0 || wv.time >= waves[i - 1].time), 'waves sorted');
    assert.ok(waves[waves.length - 1].time < STAGE_DURATIONS[stage]);
  }
  const capsules = ([1, 2, 3] as const).map(
    (s) => STAGE_WAVES[s].filter((wv) => wv.dropKind === 'weapon').length
  );
  assert.deepEqual(capsules, [1, 1, 2]);
  assert.equal(STAGE_WAVES[2].filter((wv) => wv.dropKind === 'missile').length, 1);
  assert.ok(STAGE_DIFFICULTY[3].speed > STAGE_DIFFICULTY[1].speed);
  assert.ok(STAGE_DIFFICULTY[3].fire < STAGE_DIFFICULTY[1].fire);
  assert.ok(STAGE_DIFFICULTY[3].hp > STAGE_DIFFICULTY[1].hp);
});

test('Stage timer runs 1 -> 2 -> 3 -> WITEK-OMEGA only at the end of stage 3', () => {
  const world = createCyberWorld(4, false);
  const seenStages = new Set<number>();
  let bossAt = -1;
  let t = 0;
  for (let i = 0; i < 9000 && bossAt < 0; i++) {
    world.player.invulnTimer = 5;
    world.enemies = [];
    world.bullets = world.bullets.filter((b) => b.fromPlayer);
    stepCyberWorld(world, 0.05, IDLE_INPUT);
    t += 0.05;
    seenStages.add(world.stage);
    if (world.boss.active) bossAt = t;
  }
  assert.deepEqual([...seenStages].sort(), [1, 2, 3]);
  assert.ok(bossAt > 330, `boss should arrive after ~6 minutes, came at ${bossAt.toFixed(0)}s`);
  assert.equal(world.checkpoint.stage, 'boss');
});

test('Sweep waves cross the screen diagonally from the side', () => {
  const world = createCyberWorld(4, false);
  world.stageTimer = STAGE_WAVES[1][2].time - 0.01;
  world.waveCursor = 2;
  assert.equal(STAGE_WAVES[1][2].xPattern, 'sweep_left');
  world.player.invulnTimer = 99;
  stepCyberWorld(world, 0.05, IDLE_INPUT);
  const sweepers = world.enemies.filter((e) => e.sweepVx !== undefined);
  assert.ok(sweepers.length > 0);
  const startX = sweepers[0].x;
  assert.ok(startX < 0, 'enters from off-screen left');
  for (let i = 0; i < 30; i++) stepCyberWorld(world, 0.05, IDLE_INPUT);
  assert.ok(sweepers[0].x > startX + 200);
});

test('WITEK-OMEGA phase 1 is the battleship with its pendulum feints and two attack patterns', () => {
  const world = createCyberWorld(5, true);
  bossInPlace(world);
  world.player.invulnTimer = 99;
  const seen = new Set<string>();
  const ys = new Set<number>();
  for (let i = 0; i < 95; i++) {
    stepCyberWorld(world, 0.05, IDLE_INPUT);
    seen.add(world.boss.attackName);
    ys.add(Math.round(world.boss.y));
  }
  assert.equal(world.boss.phase, 1);
  assert.equal(world.boss.form, 'ship');
  assert.ok(seen.has('ZAPORA KLESZCZOWA'));
  assert.ok(seen.has('FALA ZAPOROWA Z LUKĄ'));
  assert.ok(ys.size > 3);
});

test('At 2/3 HP the ship transforms into a mech: invulnerable meanwhile, wing cannons gone', () => {
  const world = createCyberWorld(6, true);
  bossInPlace(world);
  world.boss.hp = Math.round(world.boss.maxHp * BOSS_PHASE2_FRACTION) + 5;
  world.player.weapon = 'laser';
  world.player.weaponLevel = 4;
  for (let i = 0; i < 40 && world.boss.form === 'ship'; i++) {
    world.player.invulnTimer = 1;
    world.player.x = world.boss.x;
    stepCyberWorld(world, 0.05, { ...IDLE_INPUT, fireHeld: true });
  }
  assert.equal(world.boss.form, 'transforming');
  assert.equal(world.boss.phase, 2);
  assert.equal(world.boss.leftTurret.destroyed, true);
  assert.equal(world.boss.rightTurret.destroyed, true);
  const hpAtTransform = world.boss.hp;

  let steps = 0;
  let hpWhileTransforming = hpAtTransform;
  while (world.boss.form === 'transforming' && steps < 200) {
    world.player.invulnTimer = 1;
    world.player.x = world.boss.x;
    stepCyberWorld(world, 0.05, { ...IDLE_INPUT, fireHeld: true });
    // the step that completes the mech may already land shots on it
    if (world.boss.form === 'transforming') hpWhileTransforming = world.boss.hp;
    steps++;
  }
  assert.equal(hpWhileTransforming, hpAtTransform, 'no damage while transforming');
  assert.ok(Math.abs(steps * 0.05 - BOSS_TRANSFORM_TIME) < 0.4);
  assert.equal(world.boss.form, 'mech');
  assert.equal(getCyberSnapshot(world).bossForm, 'mech');
});

test('Mech dashes from one side of the arena to the other and fires a ring after each dash', () => {
  const world = createCyberWorld(5, true);
  bossInPlace(world);
  setBossMechPhase(world, 2, 0.6);
  world.boss.cannonCooldown = 99; // isolate the dash
  world.player.invulnTimer = 99;
  world.player.y = world.height - 60;

  const startSide = world.boss.x < world.width / 2 ? 'left' : 'right';
  let ringFired = false;
  let sawDash = false;
  for (let i = 0; i < 120 && !ringFired; i++) {
    const before = world.bullets.filter((b) => !b.fromPlayer).length;
    const dashing = world.boss.dashState === 'dash';
    stepCyberWorld(world, 0.05, IDLE_INPUT);
    if (dashing) sawDash = true;
    const after = world.bullets.filter((b) => !b.fromPlayer).length;
    if (dashing && world.boss.dashState === 'none' && after - before >= MECH_TUNING[2].ringCount) {
      ringFired = true;
    }
  }
  assert.ok(sawDash);
  assert.ok(ringFired, 'a ring of bullets follows the dash');
  const endX = world.boss.x;
  const target = startSide === 'left' ? world.width - MECH_DASH_MARGIN : MECH_DASH_MARGIN;
  assert.ok(Math.abs(endX - target) < 1, `dash ends on the far side (${endX} vs ${target})`);
});

test('Heavy cannon: the red line tracks, locks, then the beam destroys the ship even with full shield', () => {
  const world = createCyberWorld(5, true);
  bossInPlace(world);
  setBossMechPhase(world, 2, 0.6);
  world.boss.dashCooldown = 99;
  world.boss.cannonCooldown = 0.01;
  world.player.invulnTimer = 0;
  world.player.x = world.width / 2;
  world.player.y = world.height - 120;
  const shield = world.player.shield;

  let lockedAt = -1;
  let firedAt = -1;
  let t = 0;
  for (let i = 0; i < 120 && firedAt < 0; i++) {
    // keep the player safe from stray bullets so only the beam can hit
    world.bullets = world.bullets.filter((b) => b.fromPlayer);
    stepCyberWorld(world, 0.05, IDLE_INPUT);
    t += 0.05;
    if (world.boss.cannonState === 'tracking') {
      const line = getBossCannonLine(world);
      assert.ok(line && line.state === 'tracking');
    }
    if (world.boss.cannonState === 'locked' && lockedAt < 0) lockedAt = t;
    if (world.boss.cannonState === 'firing' && firedAt < 0) firedAt = t;
    if (world.player.lives < 3) break;
  }
  assert.ok(lockedAt > 0, 'cannon locks before firing');
  assert.ok(firedAt - lockedAt >= MECH_TUNING[2].cannonLock - 0.06, 'lock warns before the shot');
  // the beam resolves within its firing window
  for (let i = 0; i < 6; i++) stepCyberWorld(world, 0.05, IDLE_INPUT);
  assert.equal(world.player.lives, 2, 'one-shot ship kill');
  assert.equal(shield, world.player.maxShield);
});

test('Cannon beam geometry: on the line is hit, off the line is safe', () => {
  const world = createCyberWorld(5, true);
  bossInPlace(world);
  setBossMechPhase(world, 2, 0.6);
  world.boss.cannonState = 'firing';
  world.boss.cannonTimer = 0.2;
  const pivot = getBossCannonPivot(world);
  world.boss.cannonAimX = pivot.x;
  world.boss.cannonAimY = world.height;
  const line = getBossCannonLine(world)!;
  assert.ok(line);
  assert.ok(isPointInCannonBeam(line, pivot.x, 600));
  assert.ok(!isPointInCannonBeam(line, pivot.x + 80, 600));
  assert.ok(!isPointInCannonBeam(line, pivot.x, pivot.y - 20), 'nothing behind the muzzle');

  // stepping aside avoids the beam
  world.player.invulnTimer = 0;
  world.player.x = pivot.x + 200;
  world.player.y = 600;
  world.bullets = [];
  stepCyberWorld(world, 0.05, IDLE_INPUT);
  assert.equal(world.player.lives, 3);
});

test('destroyPlayerShip ignores the shield but respects invulnerability and the Flager uplink', () => {
  const world = createCyberWorld(5, true, false, false, { flagerGpuAegis: true });
  world.player.invulnTimer = 1;
  assert.equal(destroyPlayerShip(world), false);
  world.player.invulnTimer = 0;
  assert.equal(destroyPlayerShip(world), true);
  assert.equal(world.player.lives, 3, 'the uplink absorbs the first shot');
  world.player.invulnTimer = 0;
  destroyPlayerShip(world);
  assert.equal(world.player.lives, 2);
});

test('Phase 3 mech fury chains two or more dashes in a row', () => {
  const world = createCyberWorld(5, true);
  bossInPlace(world);
  setBossMechPhase(world, 3, 0.25);
  world.boss.cannonCooldown = 99;
  world.player.invulnTimer = 99;
  world.player.y = world.height - 60;
  let maxChain = 0;
  let chain = 0;
  let prevState = world.boss.dashState;
  for (let i = 0; i < 160; i++) {
    stepCyberWorld(world, 0.05, IDLE_INPUT);
    if (prevState === 'dash' && world.boss.dashState !== 'dash') {
      chain += 1;
      maxChain = Math.max(maxChain, chain);
      if (world.boss.dashChainLeft === 0) chain = 0;
    }
    prevState = world.boss.dashState;
  }
  assert.ok(maxChain >= 2, `expected a dash chain, got ${maxChain}`);
});

test('Full fight: ship -> mech -> fury -> climax', () => {
  const world = createCyberWorld(6, true, true);
  bossInPlace(world);
  world.player.weapon = 'laser';
  world.player.weaponLevel = 4;
  world.player.hasMissiles = true;
  const phases = new Set<number>();
  for (let i = 0; i < 4000 && !world.climaxReported; i++) {
    world.player.invulnTimer = 1;
    world.player.x = world.boss.x;
    world.player.y = 560;
    stepCyberWorld(world, 0.05, { ...IDLE_INPUT, fireHeld: true });
    phases.add(world.boss.phase);
  }
  assert.deepEqual([...phases].sort(), [1, 2, 3]);
  assert.equal(world.boss.destroyed, true);
  assert.equal(world.climaxReported, true);
});

test('Checkpoint restarts at the stage reached with the loadout held on entry', () => {
  const world = createCyberWorld(4, false);
  world.player.weaponLevel = 3;
  world.player.hasMissiles = true;
  advanceToStage(world, 2);
  assert.deepEqual(world.checkpoint, {
    stage: 2,
    weapon: 'vulcan',
    weaponLevel: 3,
    hasMissiles: true,
    bombs: world.player.bombs,
    speedBoost: false,
    bonusShield: 0,
  });
  const retry = createCyberWorld(4, false);
  applyCheckpoint(retry, world.checkpoint);
  assert.equal(retry.stage, 2);
  assert.equal(retry.player.weaponLevel, 3);
  assert.equal(retry.player.hasMissiles, true);

  const bossRetry = createCyberWorld(4, false);
  applyCheckpoint(bossRetry, { ...world.checkpoint, stage: 'boss' });
  assert.equal(bossRetry.boss.active, true);
  assert.equal(bossRetry.boss.phase, 1);
});

test('Player defeat is genuinely reachable when shield and lives hit 0', () => {
  const world = createCyberWorld(1, false);
  world.player.lives = 1;
  world.player.shield = 0;
  world.player.invulnTimer = 0;
  enemyShotAtPlayer(world, 777);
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




test('Tank turrets ride the scrolling deck and fire faster to keep their shots per pass', () => {
  for (const stage of [1, 3] as const) {
    const world = createCyberWorld(3, false);
    if (stage === 3) advanceToStage(world, 3);
    world.player.invulnTimer = 99;
    const id = world.nextId++;
    world.enemies.push({
      id,
      kind: 'turret',
      x: 200,
      y: 200,
      vx: 0,
      vy: 95,
      radius: 22,
      hp: 999,
      maxHp: 999,
      age: 0,
      fireCooldown: 0.001,
      patternPhase: 0,
      scoreValue: 0,
      hitFlash: 0,
    });
    stepCyberWorld(world, 0.02, IDLE_INPUT);
    const tank = world.enemies.find((e) => e.id === id);
    assert.ok(tank, `stage ${stage}: the tank is still there`);
    const groundSpeed = groundUnitSpeed(cyberScrollSpeed(world));
    assert.equal(groundSpeed, cyberScrollSpeed(world) * GROUND_UNIT_SCROLL_FACTOR);
    assert.ok(Math.abs(tank.y - (200 + groundSpeed * 0.02)) < 1e-9, `stage ${stage}: moves with the deck`);
    const expected = 1.85 * (95 / groundSpeed) * STAGE_DIFFICULTY[world.stage].fire;
    assert.ok(Math.abs(tank.fireCooldown - expected) < 1e-9, `stage ${stage}: cooldown ${tank.fireCooldown}`);
    assert.ok(tank.fireCooldown < 1.85 * STAGE_DIFFICULTY[world.stage].fire);
  }
});

function grabCapsule(world: CyberWorld, kind: 'speed' | 'shield_max') {
  world.powerUps.push({
    id: world.nextId++,
    x: world.player.x,
    y: world.player.y,
    vy: 0,
    kind,
    weaponColor: 'vulcan',
    cycleTimer: 2.2,
    age: 0,
  });
  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.ok(!world.powerUps.some((p) => p.kind === kind), `${kind} capsule collected`);
}

function travelRight(world: CyberWorld): number {
  world.player.x = 200;
  const x0 = world.player.x;
  stepCyberWorld(world, 0.05, { ...IDLE_INPUT, right: true });
  return world.player.x - x0;
}

test('Speed capsule: +15% until the ship is lost, and it does not stack', () => {
  const world = createCyberWorld(3, false);
  world.enemies.length = 0;
  const base = travelRight(world);
  assert.ok(Math.abs(base - PLAYER_SPEED * 0.05) < 1e-6);

  grabCapsule(world, 'speed');
  assert.equal(world.player.speedBoost, true);
  assert.equal(getCyberSnapshot(world).speedBoost, true);
  const boosted = travelRight(world);
  assert.ok(Math.abs(boosted / base - SPEED_BOOST) < 1e-6, `${boosted} vs ${base}`);

  grabCapsule(world, 'speed');
  assert.ok(Math.abs(travelRight(world) / base - SPEED_BOOST) < 1e-6, 'a second capsule adds nothing');

  world.player.invulnTimer = 0;
  world.player.shield = 0;
  assert.equal(destroyPlayerShip(world), true);
  assert.equal(world.player.speedBoost, false);
  for (let i = 0; i < 10 && world.hitstop > 0; i++) stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.ok(Math.abs(travelRight(world) - base) < 1e-6, 'back to normal speed after losing a ship');
});

test('Shield capsule adds a segment and refills, up to the cap; segments survive a lost ship', () => {
  const world = createCyberWorld(3, false);
  world.enemies.length = 0;
  const start = world.player.maxShield;
  world.player.shield = 0;
  grabCapsule(world, 'shield_max');
  assert.equal(world.player.maxShield, start + 1);
  assert.equal(world.player.shield, start + 1);

  for (let i = 0; i < 3; i++) {
    world.player.shield = 1;
    grabCapsule(world, 'shield_max');
  }
  assert.equal(world.player.maxShield, start + SHIELD_BONUS_MAX, 'capped');
  assert.equal(world.player.shield, start + SHIELD_BONUS_MAX, 'still refills at the cap');

  world.player.invulnTimer = 0;
  world.player.shield = 0;
  destroyPlayerShip(world);
  assert.equal(world.player.maxShield, start + SHIELD_BONUS_MAX);
  assert.equal(world.player.shield, world.player.maxShield);
});

test('Checkpoints keep the drive boost and extra shield; old checkpoints still load', () => {
  const world = createCyberWorld(3, false);
  const base = world.player.maxShield;
  world.player.speedBoost = true;
  advanceToStage(world, 2);
  world.player.bonusShield = 1;
  world.player.maxShield = base + 1;
  advanceToStage(world, 3);
  assert.equal(world.checkpoint.speedBoost, true);
  assert.equal(world.checkpoint.bonusShield, 1);

  const retry = createCyberWorld(3, false);
  applyCheckpoint(retry, world.checkpoint);
  assert.equal(retry.player.speedBoost, true);
  assert.equal(retry.player.maxShield, base + 1);
  assert.equal(retry.player.shield, base + 1);

  const legacy = createCyberWorld(3, false);
  applyCheckpoint(legacy, { stage: 2, weapon: 'laser', weaponLevel: 2, hasMissiles: false, bombs: 3 });
  assert.equal(legacy.player.speedBoost, false);
  assert.equal(legacy.player.maxShield, base);
});

test('Speed and shield capsules are scheduled in every stage, waves stay sorted', () => {
  const count = (s: 1 | 2 | 3, k: string) => STAGE_WAVES[s].filter((wv) => wv.dropKind === k).length;
  assert.deepEqual([1, 2, 3].map((s) => count(s as 1 | 2 | 3, 'speed')), [1, 0, 1]);
  assert.deepEqual([1, 2, 3].map((s) => count(s as 1 | 2 | 3, 'shield_max')), [0, 1, 1]);
  for (const s of [1, 2, 3] as const) {
    const waves = STAGE_WAVES[s];
    assert.ok(waves.every((wv, i) => i === 0 || wv.time >= waves[i - 1].time));
  }
});

function addEnemy(world: CyberWorld, over: Partial<CyberWorld['enemies'][number]> = {}) {
  const e = {
    id: world.nextId++,
    kind: 'scout' as const,
    x: 300,
    y: 300,
    vx: 0,
    vy: 0,
    radius: 18,
    hp: 1,
    maxHp: 1,
    age: 1,
    fireCooldown: 99,
    patternPhase: 0,
    scoreValue: 100,
    hitFlash: 0,
    ...over,
  };
  world.enemies.push(e as CyberWorld['enemies'][number]);
  return e;
}

function shoot(world: CyberWorld, x: number, y: number) {
  world.bullets.push({
    id: world.nextId++, x, y, vx: 0, vy: 0, radius: 6, damage: 99, fromPlayer: true, kind: 'vulcan', life: 1,
  });
}

test('Combo: chained kills raise the score multiplier up to x4', () => {
  assert.deepEqual([0, 3, 4, 8, 12, 24, 100].map(comboMultiplier), [1, 1, 1.5, 2, 2.5, 4, 4]);
  const world = createCyberWorld(3, false);
  world.waveCursor = 9999;
  world.player.invulnTimer = 999;
  let expected = world.score;
  for (let k = 1; k <= 9; k++) {
    const e = addEnemy(world, { x: 100 + k * 40, y: 200 });
    shoot(world, e.x, e.y);
    stepCyberWorld(world, 0.016, IDLE_INPUT);
    expected += Math.round(100 * comboMultiplier(k));
  }
  assert.equal(world.combo, 9);
  assert.equal(world.score, expected, 'each kill scored with the multiplier reached');
  assert.equal(getCyberSnapshot(world).comboMultiplier, 2);
});

test('Combo runs out after the window and breaks when the player is hit', () => {
  const world = createCyberWorld(3, false);
  world.waveCursor = 9999;
  world.player.invulnTimer = 999;
  const e = addEnemy(world);
  shoot(world, e.x, e.y);
  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.equal(world.combo, 1);
  for (let t = 0; t < COMBO_WINDOW + 0.2; t += 0.05) stepCyberWorld(world, 0.05, IDLE_INPUT);
  assert.equal(world.combo, 0, 'timed out');

  const e2 = addEnemy(world);
  shoot(world, e2.x, e2.y);
  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.equal(world.combo, 1);
  world.player.invulnTimer = 0;
  world.bullets.push({
    id: world.nextId++, x: world.player.x, y: world.player.y, vx: 0, vy: 0, radius: 6, damage: 1,
    fromPlayer: false, kind: 'enemy_orb', life: 2,
  });
  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.equal(world.combo, 0, 'a hit breaks the combo');
});

test('Magnet pulls nearby capsules to the ship; distant ones keep drifting', () => {
  const world = createCyberWorld(3, false);
  world.waveCursor = 9999;
  world.enemies.length = 0;
  const pl = world.player;
  const mk = (dx: number) => ({
    id: world.nextId++, x: pl.x + dx, y: pl.y - 20, vy: 82, kind: 'bomb' as const,
    weaponColor: 'vulcan' as const, cycleTimer: 2.2, age: 0,
  });
  world.powerUps.push(mk(MAGNET_RADIUS - 15));
  const far = mk(-(MAGNET_RADIUS + 140));
  world.powerUps.push(far);
  const bombs = pl.bombs;
  for (let i = 0; i < 12; i++) stepCyberWorld(world, 0.05, IDLE_INPUT);
  assert.equal(pl.bombs, bombs + 1, 'the near capsule was pulled in and collected');
  const left = world.powerUps.find((p) => p.id === far.id);
  assert.ok(left, 'the far capsule is still out there');
  assert.ok(Math.abs(left!.x - far.x) < 30 || left!.x < pl.x - MAGNET_RADIUS, 'not pulled');
});

test('Telegraphs warn before enemies and WITEK-OMEGA fire, and before a mech dash', () => {
  const world = createCyberWorld(4, true);
  world.waveCursor = 9999;
  addEnemy(world, { kind: 'heavy', x: 300, y: 200, fireCooldown: TELEGRAPH_TIME / 2 });
  addEnemy(world, { kind: 'scout', x: 400, y: 200, fireCooldown: 1.5 });
  addEnemy(world, { kind: 'carrier', x: 200, y: 200, fireCooldown: 0.1 });
  let tg = getAttackTelegraphs(world);
  assert.equal(tg.length, 1, 'only the heavy about to fire');
  const m = tg[0];
  assert.equal(m.kind, 'muzzle');
  if (m.kind === 'muzzle') {
    assert.ok(Math.abs(m.progress - 0.5) < 1e-9);
    assert.equal(m.y, 218, 'at the muzzle the shots leave from');
  }

  world.enemies.length = 0;
  spawnWitekBoss(world);
  const b = world.boss;
  b.entering = false;
  b.leftTurret.fireCooldown = 0.2;
  b.rightTurret.fireCooldown = 5;
  b.attackTimer = 0.1;
  b.subBurstCount = 0;
  b.patternIndex = 1;
  tg = getAttackTelegraphs(world);
  assert.equal(tg.filter((t) => t.kind === 'muzzle' && t.tone === 'orb').length, 1, 'left wing cannon');
  assert.equal(tg.filter((t) => t.kind === 'muzzle' && t.tone === 'plasma').length, 10, 'curtain row');

  setBossMechPhase(world, 2, 0.6);
  b.dashState = 'windup';
  b.dashTimer = MECH_TUNING[2].dashWindup / 4;
  b.dashToX = world.width - MECH_DASH_MARGIN;
  tg = getAttackTelegraphs(world);
  const lane = tg.find((t) => t.kind === 'lane');
  assert.ok(lane && lane.kind === 'lane');
  assert.ok(Math.abs(lane.progress - 0.75) < 1e-9);
  assert.equal(lane.x2, world.width - MECH_DASH_MARGIN);
});

/** Steps the mech until its next move starts; returns 'dash' | 'advance' | 'leap'. */
function nextMechMove(world: CyberWorld, maxSteps = 400): string {
  const start = world.boss.moveCycle;
  for (let i = 0; i < maxSteps; i++) {
    world.bullets = world.bullets.filter((b) => b.fromPlayer);
    stepCyberWorld(world, 0.05, IDLE_INPUT);
    if (world.boss.moveCycle !== start) {
      if (world.boss.dashState === 'windup') return 'dash';
      if (world.boss.maneuver === 'advance') return 'advance';
      if (world.boss.maneuver === 'leap_crouch') return 'leap';
      return `?${world.boss.maneuver}`;
    }
  }
  return 'none';
}

function mechForMoves(phase: 2 | 3): CyberWorld {
  const world = createCyberWorld(5, true);
  bossInPlace(world);
  setBossMechPhase(world, phase, phase === 3 ? 0.25 : 0.6);
  world.boss.cannonCooldown = 999; // moves only
  world.player.invulnTimer = 999;
  world.player.y = world.height - 60;
  return world;
}

test('Mech move rotation: dash, march, dash, leap (phase 2) and chain, leap, chain, march (phase 3)', () => {
  for (const phase of [2, 3] as const) {
    const world = mechForMoves(phase);
    const seen = [0, 1, 2, 3].map(() => nextMechMove(world));
    assert.deepEqual(seen, [...MECH_MOVE_ORDER[phase]], `phase ${phase}`);
  }
});

test('March: the mech stomps down the screen at the player, fanning orbs, then jets back up', () => {
  const world = mechForMoves(2);
  world.boss.moveCycle = 1; // next move: the march
  world.player.x = world.boss.x;
  assert.equal(nextMechMove(world), 'advance');
  const startY = world.boss.y;
  const hoverY = world.boss.targetY + 40;
  let maxY = startY;
  let stomps = 0;
  let stompSounds = 0;
  let orbs = 0;
  for (let i = 0; i < 120 && world.boss.maneuver !== 'none'; i++) {
    const before = world.bullets.filter((b) => !b.fromPlayer).length;
    world.pendingFx.length = 0; // the renderer drains these each frame
    stepCyberWorld(world, 0.05, IDLE_INPUT);
    const fx = world.pendingFx.filter((f) => f.kind === 'stomp').length;
    stomps += fx;
    stompSounds += world.pendingSounds.filter((s) => s === 'stomp').length;
    if (fx > 0) orbs += world.bullets.filter((b) => !b.fromPlayer).length - before;
    maxY = Math.max(maxY, world.boss.y);
  }
  assert.equal(world.boss.maneuver, 'none');
  assert.equal(stomps, MECH_TUNING[2].steps, 'one stomp per step');
  assert.equal(stompSounds, stomps);
  assert.ok(orbs >= stomps * MECH_TUNING[2].stompBullets, `orbs fanned per stomp (${orbs})`);
  assert.ok(maxY - hoverY >= MECH_ADVANCE_DEPTH - 1, `marched down (${maxY - hoverY})`);
  assert.ok(Math.abs(world.boss.y - hoverY) < 2, 'back at the hover line');
});

test('Leap: the landing spot is marked first, the mech comes down on the player with a ring', () => {
  const world = mechForMoves(2);
  world.boss.moveCycle = 3; // next move: the leap
  world.player.invulnTimer = 0;
  world.player.x = 200;
  world.player.y = world.boss.targetY + 40 + MECH_LEAP_DROP;
  const shield = world.player.shield;
  assert.equal(nextMechMove(world), 'leap');
  const marks = getAttackTelegraphs(world).filter((tg) => tg.kind === 'landing');
  assert.equal(marks.length, 1, 'landing spot marked during the crouch');
  const mark = marks[0];
  assert.ok(mark.kind === 'landing' && mark.x === 200 && mark.radius === MECH_LEAP_SPLASH);

  let peak = 0;
  let ring = 0;
  let prevProgress = -1;
  for (let i = 0; i < 60 && world.boss.maneuver !== 'leap_land'; i++) {
    const tg = getAttackTelegraphs(world).find((t) => t.kind === 'landing');
    if (tg) {
      assert.ok(tg.progress >= prevProgress, 'the mark closes in steadily');
      prevProgress = tg.progress;
    }
    const before = world.bullets.filter((b) => !b.fromPlayer).length;
    stepCyberWorld(world, 0.05, IDLE_INPUT);
    ring = world.bullets.filter((b) => !b.fromPlayer).length - before;
    peak = Math.max(peak, getBossLeapHeight(world));
  }
  assert.equal(world.boss.maneuver, 'leap_land');
  assert.ok(peak > 0.9, 'the mech arcs up');
  assert.equal(world.boss.x, 200);
  assert.ok(ring >= MECH_TUNING[2].ringCount, 'a ring of shots on landing');
  assert.ok(world.player.shield < shield, 'landing on the ship costs shield');
});

test('The transformation clears enemy shots and keeps the ship safe while the camera is away', () => {
  const world = createCyberWorld(6, true);
  bossInPlace(world);
  world.boss.hp = Math.round(world.boss.maxHp * BOSS_PHASE2_FRACTION) + 5;
  world.player.invulnTimer = 0;
  for (let i = 0; i < 5; i++) {
    world.bullets.push({
      id: world.nextId++, x: 100 + i * 60, y: 500, vx: 0, vy: 40, radius: 6, damage: 1,
      fromPlayer: false, kind: 'enemy_orb', life: 4,
    });
  }
  shoot(world, world.boss.x, world.boss.y);
  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.equal(world.boss.form, 'transforming');
  assert.equal(world.bullets.filter((b) => !b.fromPlayer).length, 0);
  assert.ok(world.player.invulnTimer >= BOSS_TRANSFORM_TIME, 'invulnerable for the whole show');
});

test('The cannon beam leaves the end of the barrel, a barrel length from the breech', () => {
  const world = createCyberWorld(5, true);
  bossInPlace(world);
  setBossMechPhase(world, 2, 0.6);
  world.boss.cannonState = 'tracking';
  world.boss.cannonTimer = 1;
  world.boss.cannonAimX = world.boss.x + 150;
  world.boss.cannonAimY = world.height - 80;
  const pivot = getBossCannonPivot(world);
  const origin = getBossCannonOrigin(world);
  assert.ok(Math.abs(Math.hypot(origin.x - pivot.x, origin.y - pivot.y) - MECH_CANNON_BARREL) < 1e-6);
  const line = getBossCannonLine(world)!;
  assert.equal(line.x0, origin.x);
  assert.equal(line.y0, origin.y);
  // the beam points at the aim point
  const ax = world.boss.cannonAimX - pivot.x;
  const ay = world.boss.cannonAimY - pivot.y;
  assert.ok(Math.abs(line.dx * ay - line.dy * ax) < 1e-6 && line.dx * ax + line.dy * ay > 0);
});

test('Plating: off-core hull shots spark off without damage, shots in front of the core count', () => {
  const world = createCyberWorld(6, true);
  bossInPlace(world);
  world.player.invulnTimer = 999;
  const b = world.boss;
  const hp = b.hp;
  // wing root: inside the hull outline, away from the core and the wing cannon
  assert.ok(isBossArmorHit(b, b.x + 90, b.y + 60, 6));
  shoot(world, b.x + 90, b.y + 60);
  world.pendingFx.length = 0;
  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.equal(b.hp, hp, 'no damage from the plating');
  assert.equal(world.bullets.filter((x) => x.fromPlayer).length, 0, 'the shot is stopped');
  assert.ok(world.pendingFx.some((f) => f.kind === 'hit' && f.color === ARMOR_SPARK_COLOR));
  // the nose, right below the core
  shoot(world, b.x + 10, b.y + 110);
  stepCyberWorld(world, 0.016, IDLE_INPUT);
  assert.ok(b.hp < hp, 'the nose leads to the core');
  // the mech's outline is a box around its body
  setBossMechPhase(world, 2, 0.6);
  assert.ok(isBossArmorHit(b, b.x + 45, b.y - 50, 2));
  assert.ok(isBossArmorHit(b, b.x - 20, b.y + 108, 2), 'the feet');
  assert.ok(!isBossArmorHit(b, b.x + 110, b.y, 2));
});

function putEnemy(world: CyberWorld, x: number, y: number, hp = 1000, vx = 0): CyberWorld['enemies'][number] {
  const e = {
    id: world.nextId++, kind: 'carrier' as const, x, y, vx, vy: 0, radius: 20, hp, maxHp: hp, age: 0,
    fireCooldown: 99, patternPhase: 0, scoreValue: 100, hitFlash: 0,
  };
  world.enemies.push(e);
  return e;
}

function putShot(world: CyberWorld, kind: 'laser' | 'vulcan' | 'missile', x: number, y: number, vx: number, vy: number) {
  world.bullets.push({ id: world.nextId++, x, y, vx, vy, radius: 7, damage: 20, fromPlayer: true, kind, life: 3 });
}

test('Laser goes through three enemies, hurting each once and less every time; Vulcan stops at the first', () => {
  for (const kind of ['laser', 'vulcan'] as const) {
    const world = createCyberWorld(4, false);
    world.stageTimer = 0.1;
    world.waveCursor = STAGE_WAVES[1].length;
    const column = [600, 480, 360, 240].map((y) => putEnemy(world, 340, y));
    putShot(world, kind, 340, 700, 0, -940);
    for (let i = 0; i < 90; i++) stepCyberWorld(world, 1 / 120, IDLE_INPUT);
    const lost = column.map((e) => 1000 - e.hp);
    assert.deepEqual(lost, kind === 'laser' ? [...LASER_PIERCE.map((k) => 20 * k), 0] : [20, 0, 0, 0]);
  }
});

test('Missiles steer after a moving target instead of flying where it was', () => {
  const world = createCyberWorld(4, false);
  world.waveCursor = STAGE_WAVES[1].length;
  const target = putEnemy(world, 160, 200);
  putShot(world, 'missile', 340, 700, 0, -560);
  for (let i = 0; i < 180 && target.hp === 1000; i++) {
    target.x += 170 / 60;
    stepCyberWorld(world, 1 / 60, IDLE_INPUT);
  }
  assert.ok(target.hp < 1000, 'the missile should catch a target crossing the screen');
});

test('Difficulty: normal changes nothing, easy and hard scale HP, pace, bullets, shield and score', () => {
  assert.deepEqual(DIFFICULTY_TUNING.normal, { hp: 1, fire: 1, speed: 1, shield: 0, score: 1 });
  const run = (difficulty?: 'easy' | 'normal' | 'hard') => {
    const world = createCyberWorld(4, false, false, false, { difficulty });
    world.player.invulnTimer = 999;
    let shots = 0;
    let speed = 0;
    const seen = new Set<number>();
    for (let i = 0; i < 60 * 20; i++) {
      stepCyberWorld(world, 1 / 60, IDLE_INPUT);
      for (const b of world.bullets) {
        if (seen.has(b.id)) continue;
        seen.add(b.id);
        shots++;
        speed = Math.max(speed, Math.hypot(b.vx, b.vy));
      }
    }
    return { shots, speed: Math.round(speed), shield: world.player.maxShield };
  };
  const plain = run();
  assert.deepEqual(run('normal'), plain);
  const easy = run('easy');
  const hard = run('hard');
  assert.ok(easy.shots < plain.shots && plain.shots < hard.shots, `${easy.shots} < ${plain.shots} < ${hard.shots}`);
  assert.ok(easy.speed < plain.speed && plain.speed < hard.speed);
  assert.equal(easy.shield, plain.shield + 1);
  assert.equal(hard.shield, plain.shield);
});

test('Changing the difficulty before a retry rescales the boss and the shield, and back again', () => {
  const world = createCyberWorld(4, false);
  spawnWitekBoss(world);
  const hp = world.boss.hp;
  const shield = world.player.maxShield;
  setCyberDifficulty(world, 'hard');
  assert.equal(world.boss.maxHp, hp * 1.25);
  setCyberDifficulty(world, 'easy');
  assert.equal(world.player.maxShield, shield + 1);
  setCyberDifficulty(world, 'normal');
  assert.deepEqual([world.boss.hp, world.player.maxShield], [hp, shield]);
});

test('A stage intro holds the clock and the guns, ends by itself, and a bomb press only skips it', () => {
  assert.equal(createCyberWorld(4, false).intro, 0, 'off unless asked for');
  const world = createCyberWorld(4, false, false, false, { intros: true });
  const bombs = world.player.bombs;
  for (let i = 0; i < 60; i++) stepCyberWorld(world, 1 / 60, { ...IDLE_INPUT, fireHeld: true });
  assert.equal(world.stageTimer, 0);
  assert.equal(world.bullets.length, 0);
  for (let i = 0; i < 120; i++) stepCyberWorld(world, 1 / 60, { ...IDLE_INPUT, fireHeld: true });
  assert.ok(world.stageTimer > 0 && world.bullets.length > 0);
  advanceToStage(world, 2);
  assert.ok(world.intro > 0);
  stepCyberWorld(world, 1 / 60, { ...IDLE_INPUT, bombPressed: true });
  assert.equal(world.intro, 0);
  assert.equal(world.player.bombs, bombs);
  spawnWitekBoss(world);
  assert.equal(world.intro, 0);
});

/** One enemy ball in the way of one player shot, stepped until they have passed each other. */
function shotAtBall(
  shot: 'vulcan' | 'laser' | 'missile',
  ball: 'enemy_orb' | 'enemy_needle' | 'boss_plasma',
  dt: number,
  y = 300
) {
  const world = createCyberWorld(4, false);
  world.intro = 0;
  world.player.x = 40;
  const base = { damage: 10, life: 5, vx: 0 };
  world.bullets = [
    { ...base, id: 9001, x: 400, y: 500, vy: shot === 'laser' ? -940 : shot === 'vulcan' ? -760 : -560, radius: 6, fromPlayer: true, kind: shot },
    { ...base, id: 9002, x: 404, y, vy: 250, radius: 6.5, fromPlayer: false, kind: ball },
  ];
  for (let t = 0; t < 0.4; t += dt) stepCyberWorld(world, dt, { ...IDLE_KEYS, fireHeld: false });
  return {
    world,
    shot: world.bullets.some((b) => b.id === 9001),
    ball: world.bullets.some((b) => b.id === 9002),
  };
}
const IDLE_KEYS = { up: false, down: false, left: false, right: false, fireHeld: false, bombPressed: false };

test('Orange balls can be shot down with every weapon at any frame rate; violet ones never', () => {
  for (const shot of ['vulcan', 'laser', 'missile'] as const) {
    for (const dt of [1 / 120, 1 / 60, 1 / 20]) {
      for (const y of [300, 307, 315, 322]) {
        const hit = shotAtBall(shot, 'enemy_orb', dt, y);
        assert.equal(hit.ball, false, `${shot} at dt ${dt} from ${y}`);
        assert.equal(hit.shot, false, `${shot} is spent on it`);
        assert.equal(hit.world.score, 0, 'no points for a ball');
        assert.equal(hit.world.combo, 0);
      }
      for (const kind of ['enemy_needle', 'boss_plasma'] as const) {
        const miss = shotAtBall(shot, kind, dt);
        assert.ok(miss.ball && miss.shot, `${shot} passes ${kind}`);
      }
    }
  }
});

test('A shot takes the nearest ball only, the laser too', () => {
  for (const kind of ['vulcan', 'laser'] as const) {
    const world = createCyberWorld(4, false);
    world.intro = 0;
    world.player.x = 40;
    const base = { damage: 10, life: 5, vx: 0, x: 400 };
    world.bullets = [
      { ...base, id: 1, y: 330, vy: -760, radius: 6, fromPlayer: true, kind },
      { ...base, id: 2, y: 296, vy: 0, radius: 6.5, fromPlayer: false, kind: 'enemy_orb' },
      { ...base, id: 3, y: 305, vy: 0, radius: 6.5, fromPlayer: false, kind: 'enemy_orb' },
    ];
    stepCyberWorld(world, 0.05, IDLE_KEYS);
    assert.deepEqual(world.bullets.map((b) => b.id), [2], kind);
  }
});

test('Battery: warns in violet, then fires three balls at once that no weapon can shoot down', () => {
  const world = createCyberWorld(3, false);
  world.player.invulnTimer = 99;
  const battery = addEnemy(world, { kind: 'battery' as never, x: 200, y: 200, radius: 26, hp: 999, maxHp: 999, fireCooldown: TELEGRAPH_TIME / 2 });
  const warning = getAttackTelegraphs(world).find((t) => t.kind === 'muzzle' && t.x === battery.x);
  assert.ok(warning && warning.kind === 'muzzle' && warning.tone === 'plasma');
  battery.fireCooldown = 0.001;
  stepCyberWorld(world, 0.02, IDLE_INPUT);
  assert.ok(Math.abs(battery.y - (200 + groundUnitSpeed(cyberScrollSpeed(world)) * 0.02)) < 1e-9, 'rides the deck');
  const salvo = world.bullets.filter((b) => !b.fromPlayer);
  assert.deepEqual(salvo.map((b) => b.kind), ['boss_plasma', 'boss_plasma', 'boss_plasma']);
  const mid = salvo[1];
  shoot(world, mid.x, mid.y);
  stepCyberWorld(world, 0.001, IDLE_INPUT);
  assert.equal(world.bullets.filter((b) => !b.fromPlayer).length, 3);
  // slower to reload than a tank
  const tankReload = 1.85 * (95 / groundUnitSpeed(cyberScrollSpeed(world))) * STAGE_DIFFICULTY[1].fire;
  assert.ok(battery.fireCooldown > tankReload);
});

test('Batteries come one at a time, twice in every stage', () => {
  for (const s of [1, 2, 3] as const) {
    assert.deepEqual(STAGE_WAVES[s].filter((wv) => wv.kind === 'battery').map((wv) => wv.count), [1, 1]);
  }
});

test('The shield shows only when it stops an enemy shot, and fades away', () => {
  const world = createCyberWorld(3, false);
  const pl = world.player;
  const hit = () => {
    world.bullets.push({ id: world.nextId++, x: pl.x, y: pl.y, vx: 0, vy: 0, radius: 6, damage: 1, fromPlayer: false, kind: 'enemy_orb', life: 1 });
    stepCyberWorld(world, 0.001, IDLE_INPUT);
  };
  world.intro = 0;
  pl.invulnTimer = 0;
  stepCyberWorld(world, 0.02, IDLE_INPUT);
  assert.equal(pl.shieldFlash, 0, 'a full shield alone is not seen');
  hit();
  assert.ok(pl.shieldFlash > 0);
  for (let i = 0; i < 60; i++) stepCyberWorld(world, 0.02, IDLE_INPUT);
  assert.equal(pl.shieldFlash, 0);
  // rammed: the shield pays, but no shot has hit it
  pl.invulnTimer = 0;
  const shield = pl.shield;
  addEnemy(world, { x: pl.x, y: pl.y, hp: 999, maxHp: 999 });
  stepCyberWorld(world, 0.001, IDLE_INPUT);
  assert.equal(pl.shield, shield - 1);
  assert.equal(pl.shieldFlash, 0);
  // no shield left: the ship is lost without one lighting up
  world.enemies.length = 0;
  pl.shield = 0;
  pl.invulnTimer = 0;
  hit();
  assert.equal(pl.shieldFlash, 0);
});
