// Raiden (PC Engine) inspired 3-Stage Vertical Top-Down Shooter + Cosmic Battleship Boss WITEK-OMEGA
// Pure, deterministic simulation module decoupled from Three.js/React for fast unit testing.

export type StageNumber = 1 | 2 | 3;
export type WeaponKind = 'vulcan' | 'laser';
export type EnemyKind = 'scout' | 'interceptor' | 'turret' | 'heavy' | 'carrier' | 'cruiser';
export type PowerUpKind = 'weapon' | 'missile' | 'bomb' | 'shield';
export type ShmupSoundEvent =
  | 'vulcan'
  | 'laser'
  | 'explosion'
  | 'big_explosion'
  | 'powerup'
  | 'bomb'
  | 'hit'
  | 'warning'
  | 'stage_clear';

export interface ShmupEnemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  age: number;
  fireCooldown: number;
  patternPhase: number;
  scoreValue: number;
  hitFlash: number;
  dropKind?: PowerUpKind;
}

export interface ShmupBullet {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  fromPlayer: boolean;
  kind: 'vulcan' | 'laser' | 'missile' | 'enemy_orb' | 'enemy_needle' | 'boss_plasma';
  life: number;
}

export interface ShmupPowerUp {
  id: number;
  x: number;
  y: number;
  vy: number;
  kind: PowerUpKind;
  weaponColor: WeaponKind; // Cycles red (vulcan) <-> blue (laser) like PC Engine Raiden!
  cycleTimer: number;
  age: number;
}

export interface BossTurret {
  side: 'left' | 'right';
  offsetX: number;
  offsetY: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  fireCooldown: number;
  hitFlash: number;
}

export type BossLungeState = 'none' | 'telegraph' | 'lunge' | 'recover';

export interface WitekBossShip {
  active: boolean;
  entering: boolean;
  destroyed: boolean;
  x: number;
  y: number;
  targetY: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  phaseTime: number;
  patternIndex: number;
  attackName: string;
  hitFlash: number;
  attackTimer: number;
  subBurstTimer: number;
  subBurstCount: number;
  spiralAngle: number;
  feintTimer: number;
  dashVx: number;
  lungeState: BossLungeState;
  lungeTimer: number;
  lungeTargetX: number;
  laserState: 'idle' | 'charging' | 'firing';
  laserTimer: number;
  leftTurret: BossTurret;
  rightTurret: BossTurret;
  explosionTimer: number;
}

export interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface StageWaveEvent {
  time: number;
  kind: EnemyKind;
  count: number;
  xPattern: 'left' | 'right' | 'center' | 'spread' | 'v_formation';
  dropKind?: PowerUpKind;
}

export interface ShmupInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  moveX?: number;
  moveY?: number;
  fireHeld: boolean;
  bombPressed: boolean;
}

export interface ShmupSnapshot {
  stage: StageNumber;
  stageName: string;
  stageProgress: number; // 0..100
  score: number;
  lives: number;
  maxLives: number;
  shield: number;
  maxShield: number;
  weapon: WeaponKind;
  weaponLevel: number;
  hasMissiles: boolean;
  bombs: number;
  bombActive: boolean;
  bossActive: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: 1 | 2 | 3;
  bossAttackName: string;
  bossLungeState: BossLungeState;
  bossLeftAlive: boolean;
  bossRightAlive: boolean;
  goldenSilicon: boolean;
  flagerAegisCharges: number;
  frozen: boolean;
  defeated: boolean;
}

export interface CyberWorld {
  width: number;
  height: number;
  elapsed: number;
  scrollDistance: number;
  stage: StageNumber;
  stageTimer: number;
  stageDuration: number;
  stageTransitionTimer: number;
  waveCursor: number;
  score: number;
  player: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    bankAngle: number;
    lives: number;
    maxLives: number;
    shield: number;
    maxShield: number;
    invulnTimer: number;
    hitFlash: number;
    weapon: WeaponKind;
    weaponLevel: number; // 1..4
    hasMissiles: boolean;
    fireCooldown: number;
    missileCooldown: number;
    bombs: number;
    bombWaveTimer: number;
    bombWaveX: number;
    bombWaveY: number;
    skrypty: number;
    goldenSilicon: boolean;
    flagerAegisCharges: number;
  };
  boss: WitekBossShip;
  enemies: ShmupEnemy[];
  bullets: ShmupBullet[];
  powerUps: ShmupPowerUp[];
  particles: PooledParticle[];
  particleCursor: number;
  hitstop: number;
  trauma: number;
  nextId: number;
  frozenClimax: boolean;
  climaxTimer: number;
  climaxReported: boolean;
  defeated: boolean;
  statusBanner: string;
  bannerTimer: number;
  warningTimer: number;
  pendingSounds: ShmupSoundEvent[];
}

export const STAGE_NAMES: Record<StageNumber, string> = {
  1: 'POZIOM 1 · KANAŁY DANYCH CYBERBLOKU',
  2: 'POZIOM 2 · ORBITALNA MAGISTRALA 2025',
  3: 'POZIOM 3 · GŁĘBOKA PRÓŻNIA RDZENIA',
};

const STAGE_DURATIONS: Record<StageNumber, number> = {
  1: 24,
  2: 26,
  3: 22, // Followed immediately by Boss Dreadnought WITEK-OMEGA!
};

const STAGE_WAVES: Record<StageNumber, StageWaveEvent[]> = {
  1: [
    { time: 1.5, kind: 'scout', count: 4, xPattern: 'left' },
    { time: 4.0, kind: 'scout', count: 4, xPattern: 'right' },
    { time: 6.5, kind: 'carrier', count: 1, xPattern: 'center', dropKind: 'weapon' },
    { time: 8.2, kind: 'turret', count: 2, xPattern: 'spread' },
    { time: 10.5, kind: 'scout', count: 5, xPattern: 'v_formation' },
    { time: 13.5, kind: 'heavy', count: 1, xPattern: 'center' },
    { time: 16.0, kind: 'carrier', count: 1, xPattern: 'left', dropKind: 'missile' },
    { time: 17.5, kind: 'turret', count: 2, xPattern: 'spread' },
    { time: 19.5, kind: 'scout', count: 5, xPattern: 'v_formation' },
    { time: 21.5, kind: 'heavy', count: 2, xPattern: 'spread' },
  ],
  2: [
    { time: 1.4, kind: 'interceptor', count: 4, xPattern: 'left' },
    { time: 3.8, kind: 'interceptor', count: 4, xPattern: 'right' },
    { time: 6.0, kind: 'carrier', count: 1, xPattern: 'center', dropKind: 'weapon' },
    { time: 7.5, kind: 'cruiser', count: 1, xPattern: 'center' },
    { time: 10.5, kind: 'turret', count: 3, xPattern: 'spread' },
    { time: 13.2, kind: 'interceptor', count: 5, xPattern: 'v_formation' },
    { time: 15.8, kind: 'carrier', count: 1, xPattern: 'right', dropKind: 'bomb' },
    { time: 17.8, kind: 'heavy', count: 2, xPattern: 'spread' },
    { time: 20.5, kind: 'cruiser', count: 1, xPattern: 'left' },
    { time: 22.8, kind: 'cruiser', count: 1, xPattern: 'right' },
  ],
  3: [
    { time: 1.4, kind: 'interceptor', count: 5, xPattern: 'v_formation' },
    { time: 4.2, kind: 'heavy', count: 2, xPattern: 'spread' },
    { time: 6.8, kind: 'carrier', count: 1, xPattern: 'center', dropKind: 'weapon' },
    { time: 9.0, kind: 'cruiser', count: 2, xPattern: 'spread' },
    { time: 12.5, kind: 'interceptor', count: 5, xPattern: 'left' },
    { time: 14.8, kind: 'carrier', count: 1, xPattern: 'center', dropKind: 'shield' },
    { time: 16.5, kind: 'cruiser', count: 1, xPattern: 'center' },
    { time: 19.0, kind: 'heavy', count: 2, xPattern: 'spread' },
  ],
};

const POOL_SIZE = 180;

function createBossShip(width: number): WitekBossShip {
  return {
    active: false,
    entering: false,
    destroyed: false,
    x: width / 2,
    y: -140,
    targetY: 165,
    vx: 105,
    vy: 0,
    hp: 900,
    maxHp: 900,
    phase: 1,
    phaseTime: 0,
    patternIndex: 0,
    attackName: 'ZAPORA KLESZCZOWA',
    hitFlash: 0,
    attackTimer: 1.2,
    subBurstTimer: 0,
    subBurstCount: 0,
    spiralAngle: 0,
    feintTimer: 2.0,
    dashVx: 0,
    lungeState: 'none',
    lungeTimer: 3.4,
    lungeTargetX: width / 2,
    laserState: 'idle',
    laserTimer: 0,
    leftTurret: {
      side: 'left',
      offsetX: -128,
      offsetY: 28,
      hp: 210,
      maxHp: 210,
      destroyed: false,
      fireCooldown: 1.25,
      hitFlash: 0,
    },
    rightTurret: {
      side: 'right',
      offsetX: 128,
      offsetY: 28,
      hp: 210,
      maxHp: 210,
      destroyed: false,
      fireCooldown: 1.55,
      hitFlash: 0,
    },
    explosionTimer: 0,
  };
}

export function createCyberWorld(
  skrypty: number,
  boughtFirewall: boolean,
  serverCooled = false,
  biologicalReset = false,
  options?: {
    goldenSilicon?: boolean;
    flagerGpuAegis?: boolean;
  }
): CyberWorld {
  const width = 680;
  const height = 820;
  const particles: PooledParticle[] = Array.from({ length: POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 0.4,
    size: 3,
    color: '#38bdf8',
  }));

  const maxShield =
    2 + (boughtFirewall ? 1 : 0) + (serverCooled ? 1 : 0) + (biologicalReset ? 1 : 0);
  const startWeaponLevel = skrypty >= 6 ? 2 : 1;
  const startBombs = 3 + (boughtFirewall ? 1 : 0);
  const goldenSilicon = Boolean(options?.goldenSilicon);
  const flagerAegisCharges = options?.flagerGpuAegis ? 1 : 0;

  return {
    width,
    height,
    elapsed: 0,
    scrollDistance: 0,
    stage: 1,
    stageTimer: 0,
    stageDuration: STAGE_DURATIONS[1],
    stageTransitionTimer: 0,
    waveCursor: 0,
    score: 0,
    player: {
      x: width / 2,
      y: height - 150,
      vx: 0,
      vy: 0,
      bankAngle: 0,
      lives: 3,
      maxLives: 3,
      shield: maxShield,
      maxShield,
      invulnTimer: 2.0,
      hitFlash: 0,
      weapon: 'vulcan',
      weaponLevel: startWeaponLevel,
      hasMissiles: skrypty >= 5,
      fireCooldown: 0,
      missileCooldown: 0,
      bombs: startBombs,
      bombWaveTimer: 0,
      bombWaveX: width / 2,
      bombWaveY: height / 2,
      skrypty,
      goldenSilicon,
      flagerAegisCharges,
    },
    boss: createBossShip(width),
    enemies: [],
    bullets: [],
    powerUps: [],
    particles,
    particleCursor: 0,
    hitstop: 0,
    trauma: 0,
    nextId: 1,
    frozenClimax: false,
    climaxTimer: 0,
    climaxReported: false,
    defeated: false,
    statusBanner: `${STAGE_NAMES[1]} — PRZEDZIERAMY SIĘ DO RDZENIA!`,
    bannerTimer: 4.2,
    warningTimer: 0,
    pendingSounds: [],
  };
}

export function spawnParticles(
  world: CyberWorld,
  x: number,
  y: number,
  count: number,
  color: string,
  speedMin = 50,
  speedMax = 210,
  sizeBase = 3.2
) {
  for (let i = 0; i < count; i++) {
    const p = world.particles[world.particleCursor];
    world.particleCursor = (world.particleCursor + 1) % POOL_SIZE;
    const angle = Math.random() * Math.PI * 2;
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
    p.life = 0.25 + Math.random() * 0.4;
    p.maxLife = p.life;
    p.size = sizeBase * (0.65 + Math.random() * 0.8);
    p.color = color;
  }
}

export function advanceToStage(world: CyberWorld, stage: StageNumber) {
  world.stage = stage;
  world.stageTimer = 0;
  world.stageDuration = STAGE_DURATIONS[stage];
  world.waveCursor = 0;
  world.stageTransitionTimer = 0;
  world.enemies = [];
  world.bullets = world.bullets.filter((b) => b.fromPlayer);
  // Reward shield top-up between stages
  world.player.shield = Math.min(world.player.maxShield, world.player.shield + 1);
  world.statusBanner = `${STAGE_NAMES[stage]}`;
  world.bannerTimer = 4.2;
}

export function spawnWitekBoss(world: CyberWorld) {
  world.stage = 3;
  world.boss = createBossShip(world.width);
  world.boss.active = true;
  world.boss.entering = true;
  world.warningTimer = 2.6;
  world.statusBanner = 'UWAGA! OKRĘT FLAGOWY WITEK-OMEGA WCHODZI NA ORBITĘ BOJOWĄ!';
  world.bannerTimer = 4.6;
  world.pendingSounds.push('warning');
}

function spawnWave(world: CyberWorld, ev: StageWaveEvent) {
  const w = world.width;
  const statsByKind: Record<EnemyKind, { hp: number; radius: number; vy: number; score: number }> = {
    scout: { hp: 18, radius: 18, vy: 165, score: 150 },
    interceptor: { hp: 28, radius: 19, vy: 215, score: 250 },
    turret: { hp: 46, radius: 22, vy: 95, score: 350 },
    heavy: { hp: 95, radius: 30, vy: 82, score: 750 },
    carrier: { hp: 36, radius: 24, vy: 112, score: 500 },
    cruiser: { hp: 155, radius: 36, vy: 64, score: 1200 },
  };
  const cfg = statsByKind[ev.kind];

  for (let i = 0; i < ev.count; i++) {
    let x = w / 2;
    let y = -45 - i * 48;
    if (ev.xPattern === 'left') {
      x = 120 + (i % 3) * 65;
    } else if (ev.xPattern === 'right') {
      x = w - 120 - (i % 3) * 65;
    } else if (ev.xPattern === 'spread') {
      const frac = ev.count === 1 ? 0.5 : i / (ev.count - 1);
      x = 115 + frac * (w - 230);
      y = -48 - (i % 2) * 32;
    } else if (ev.xPattern === 'v_formation') {
      const mid = (ev.count - 1) / 2;
      const offset = i - mid;
      x = w / 2 + offset * 76;
      y = -50 - Math.abs(offset) * 44;
    } else {
      x = w / 2 + (i - (ev.count - 1) / 2) * 84;
    }

    world.enemies.push({
      id: world.nextId++,
      kind: ev.kind,
      x: Math.max(55, Math.min(w - 55, x)),
      y,
      vx: 0,
      vy: cfg.vy,
      radius: cfg.radius,
      hp: cfg.hp,
      maxHp: cfg.hp,
      age: 0,
      fireCooldown: 0.75 + i * 0.22,
      patternPhase: i * 1.1,
      scoreValue: cfg.score,
      hitFlash: 0,
      dropKind: ev.kind === 'carrier' ? ev.dropKind ?? 'weapon' : undefined,
    });
  }
}

function firePlayerWeapons(world: CyberWorld) {
  const pl = world.player;
  const dmgBoost = 1 + Math.min(0.45, pl.skrypty * 0.06);

  if (pl.weapon === 'vulcan') {
    // Classic PC Engine Raiden RED VULCAN spreading plasma fan!
    const anglesByLevel: Record<number, number[]> = {
      1: [0],
      2: [-0.14, 0, 0.14],
      3: [-0.26, -0.12, 0, 0.12, 0.26],
      4: [-0.36, -0.22, -0.09, 0, 0.09, 0.22, 0.36],
    };
    const angles = anglesByLevel[Math.min(4, Math.max(1, pl.weaponLevel))];
    const speed = 760;
    const dmg = Math.round(13 * dmgBoost);
    for (const a of angles) {
      world.bullets.push({
        id: world.nextId++,
        x: pl.x + Math.sin(a) * 14,
        y: pl.y - 22,
        vx: Math.sin(a) * speed,
        vy: -Math.cos(a) * speed,
        radius: 6,
        damage: dmg,
        fromPlayer: true,
        kind: 'vulcan',
        life: 1.5,
      });
    }
    pl.fireCooldown = pl.goldenSilicon ? 0.125 * 0.85 : 0.125;
    world.pendingSounds.push('vulcan');
  } else {
    // Classic PC Engine Raiden BLUE LASER focused twin/quad high-DPS beam!
    const offsetsByLevel: Record<number, number[]> = {
      1: [0],
      2: [-11, 11],
      3: [-16, 0, 16],
      4: [-22, -8, 8, 22],
    };
    const offsets = offsetsByLevel[Math.min(4, Math.max(1, pl.weaponLevel))];
    const dmg = Math.round((pl.weaponLevel >= 3 ? 16 : 18) * dmgBoost);
    for (const ox of offsets) {
      world.bullets.push({
        id: world.nextId++,
        x: pl.x + ox,
        y: pl.y - 26,
        vx: 0,
        vy: -940,
        radius: 7,
        damage: dmg,
        fromPlayer: true,
        kind: 'laser',
        life: 1.25,
      });
    }
    pl.fireCooldown = pl.goldenSilicon ? 0.115 * 0.85 : 0.115;
    world.pendingSounds.push('laser');
  }

  // Secondary Homing/Forward Cyber-Missiles if unlocked
  if (pl.hasMissiles && pl.missileCooldown <= 0) {
    pl.missileCooldown = 0.48;
    const target = pickNearestTarget(world, pl.x, pl.y);
    for (const side of [-1, 1]) {
      let vx = side * 60;
      let vy = -540;
      if (target) {
        const dx = target.x - (pl.x + side * 20);
        const dy = target.y - pl.y;
        const d = Math.hypot(dx, dy) || 1;
        vx = (dx / d) * 560;
        vy = (dy / d) * 560;
      }
      world.bullets.push({
        id: world.nextId++,
        x: pl.x + side * 20,
        y: pl.y - 10,
        vx,
        vy,
        radius: 7,
        damage: Math.round(24 * dmgBoost),
        fromPlayer: true,
        kind: 'missile',
        life: 2.0,
      });
    }
  }
}

function pickNearestTarget(world: CyberWorld, px: number, py: number): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestDist = Infinity;
  for (const e of world.enemies) {
    if (e.y < 0 || e.y > world.height) continue;
    const d = Math.hypot(e.x - px, e.y - py);
    if (d < bestDist) {
      bestDist = d;
      best = { x: e.x, y: e.y };
    }
  }
  if (!best && world.boss.active && !world.boss.destroyed) {
    best = { x: world.boss.x, y: world.boss.y };
  }
  return best;
}

export function triggerSmartBomb(world: CyberWorld): boolean {
  const pl = world.player;
  if (pl.bombs <= 0 || pl.bombWaveTimer > 0) return false;

  pl.bombs -= 1;
  pl.bombWaveTimer = 0.95;
  pl.bombWaveX = pl.x;
  pl.bombWaveY = pl.y;
  pl.invulnTimer = Math.max(pl.invulnTimer, 1.5);
  world.trauma = Math.min(1, world.trauma + 0.75);
  world.hitstop = 0.05;
  world.pendingSounds.push('bomb');

  // Clear ALL enemy bullets immediately (authentic Raiden bomb!)
  const clearedCount = world.bullets.filter((b) => !b.fromPlayer).length;
  world.bullets = world.bullets.filter((b) => b.fromPlayer);
  world.score += clearedCount * 25;

  spawnParticles(world, pl.x, pl.y, 44, '#38bdf8', 140, 440, 4.5);
  spawnParticles(world, pl.x, pl.y, 28, '#f59e0b', 90, 320, 4.0);

  // Heavy AoE damage to all active enemies
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    e.hp -= 140;
    e.hitFlash = 0.2;
    if (e.hp <= 0) {
      destroyEnemy(world, i);
    }
  }

  // Heavy damage to WITEK-OMEGA Boss and its turrets
  if (world.boss.active && !world.boss.destroyed && !world.boss.entering) {
    if (!world.boss.leftTurret.destroyed) {
      world.boss.leftTurret.hp -= 70;
      world.boss.leftTurret.hitFlash = 0.2;
      checkTurretDestroyed(world, world.boss.leftTurret);
    }
    if (!world.boss.rightTurret.destroyed) {
      world.boss.rightTurret.hp -= 70;
      world.boss.rightTurret.hitFlash = 0.2;
      checkTurretDestroyed(world, world.boss.rightTurret);
    }
    damageBossCore(world, 95);
  }

  return true;
}

/**
 * Bio-Pendrive „Kartofel-Bank” emergency powerbank activation during Cyberspace boss fight.
 * Restores 100% shields, resets weapon/missile cooldowns, grants +1 EMP bomb, 2.5s invulnerability,
 * and clears nearby enemy projectiles in a green galvanic pulse.
 */
export function triggerKartofelPowerbank(world: CyberWorld): boolean {
  if (world.defeated || world.frozenClimax) return false;
  const pl = world.player;

  pl.shield = pl.maxShield;
  pl.fireCooldown = 0;
  pl.missileCooldown = 0;
  pl.bombs = Math.min(5, pl.bombs + 1);
  pl.invulnTimer = Math.max(pl.invulnTimer, 2.5);
  world.trauma = Math.min(1, world.trauma + 0.35);
  world.pendingSounds.push('powerup');

  const clearRadiusSq = 260 * 260;
  let cleared = 0;
  world.bullets = world.bullets.filter((b) => {
    if (b.fromPlayer) return true;
    const dx = b.x - pl.x;
    const dy = b.y - pl.y;
    if (dx * dx + dy * dy <= clearRadiusSq) {
      cleared += 1;
      return false;
    }
    return true;
  });
  world.score += cleared * 25;

  spawnParticles(world, pl.x, pl.y, 34, '#22c55e', 110, 340, 4.2);
  spawnParticles(world, pl.x, pl.y, 20, '#f59e0b', 80, 260, 3.6);

  world.statusBanner =
    'ZASILANIE ORGANICZNE AKTYWNE · 100% TARCZ · RESET BRONI · +1 EMP · 0% ŚLADU W SIECI';
  world.bannerTimer = 3.2;
  return true;
}

function destroyEnemy(world: CyberWorld, index: number) {
  const e = world.enemies[index];
  world.score += e.scoreValue;
  const isBig = e.kind === 'heavy' || e.kind === 'cruiser';
  spawnParticles(world, e.x, e.y, isBig ? 28 : 14, '#f97316', 70, isBig ? 280 : 190, isBig ? 4.5 : 3.0);
  spawnParticles(world, e.x, e.y, isBig ? 14 : 6, '#fde047', 40, 150, 2.6);
  world.pendingSounds.push(isBig ? 'big_explosion' : 'explosion');
  if (isBig) {
    world.trauma = Math.min(1, world.trauma + 0.28);
  }

  if (e.dropKind) {
    world.powerUps.push({
      id: world.nextId++,
      x: e.x,
      y: e.y,
      vy: 82,
      kind: e.dropKind,
      weaponColor: world.player.weapon === 'vulcan' ? 'vulcan' : 'laser',
      cycleTimer: 2.2,
      age: 0,
    });
  }
  world.enemies.splice(index, 1);
}

function checkTurretDestroyed(world: CyberWorld, turret: BossTurret) {
  if (turret.destroyed || turret.hp > 0) return;
  turret.destroyed = true;
  turret.hp = 0;
  world.score += 2500;
  world.trauma = Math.min(1, world.trauma + 0.45);
  world.hitstop = 0.05;
  world.pendingSounds.push('big_explosion');
  const tx = world.boss.x + turret.offsetX;
  const ty = world.boss.y + turret.offsetY;
  spawnParticles(world, tx, ty, 32, '#f97316', 80, 300, 4.6);
  spawnParticles(world, tx, ty, 16, '#38bdf8', 50, 190, 3.2);
  world.statusBanner =
    turret.side === 'left'
      ? 'LEWE DZIAŁO SKRZYDŁOWE WITEK-OMEGA ZNISZCZONE!'
      : 'PRAWE DZIAŁO SKRZYDŁOWE WITEK-OMEGA ZNISZCZONE!';
  world.bannerTimer = 2.6;
}

function damageBossCore(world: CyberWorld, amount: number) {
  const b = world.boss;
  if (!b.active || b.destroyed) return;
  // Slightly armored while both turrets are still up
  const mult = !b.leftTurret.destroyed && !b.rightTurret.destroyed ? 0.8 : 1.0;
  b.hp = Math.max(0, b.hp - amount * mult);
  b.hitFlash = 0.08;

  const hpFrac = b.hp / b.maxHp;
  if (hpFrac <= 0.3 && b.phase < 3) {
    b.phase = 3;
    b.phaseTime = 0;
    b.patternIndex = 0;
    b.attackTimer = 0.25;
    b.subBurstCount = 0;
    b.lungeState = 'none';
    b.lungeTimer = 2.2;
    b.attackName = 'SUPERNOWA OMEGA';
    world.trauma = Math.min(1, world.trauma + 0.5);
    world.statusBanner = 'WITEK-OMEGA · FAZA 3: PRZECIĄŻENIE OMEGA — SZARŻA I SUPERNOWA!';
    world.bannerTimer = 3.2;
    world.pendingSounds.push('warning');
    spawnParticles(world, b.x, b.y, 28, '#ef4444', 80, 260, 4.2);
  } else if (hpFrac <= 0.65 && b.phase < 2) {
    b.phase = 2;
    b.phaseTime = 0;
    b.patternIndex = 0;
    b.attackTimer = 0.35;
    b.subBurstCount = 0;
    b.attackName = 'PODWÓJNA HELISA';
    world.trauma = Math.min(1, world.trauma + 0.38);
    world.statusBanner = 'WITEK-OMEGA · FAZA 2: PROTOKÓŁ KWANTU — PODWÓJNA HELISA I LASER!';
    world.bannerTimer = 3.2;
    world.pendingSounds.push('warning');
    spawnParticles(world, b.x, b.y, 24, '#e879f9', 70, 240, 3.8);
  }

  if (b.hp <= 0) {
    b.destroyed = true;
    b.laserState = 'idle';
    b.lungeState = 'none';
    b.explosionTimer = 0;
    world.score += 15000;
    for (const eb of world.bullets) {
      if (!eb.fromPlayer) eb.life = -1;
    }
    world.enemies = [];
    world.frozenClimax = true;
    world.climaxTimer = 0;
    world.trauma = 0.85;
    world.statusBanner = 'OKRĘT FLAGOWY WITEK-OMEGA ZNISZCZONY — PRZEJĘCIE RDZENIA!';
    world.bannerTimer = 4.0;
    world.pendingSounds.push('big_explosion');
    spawnParticles(world, b.x, b.y, 60, '#f97316', 100, 380, 5.5);
    spawnParticles(world, b.x, b.y, 35, '#38bdf8', 80, 300, 4.2);
  }
}

function damagePlayer(world: CyberWorld) {
  const pl = world.player;
  if (pl.invulnTimer > 0) return;

  // Hidden Option C (Prezent dla Flagera): Flager's 1080 Ti Uplink absorbs the first hit completely!
  if (pl.flagerAegisCharges > 0) {
    pl.flagerAegisCharges -= 1;
    pl.invulnTimer = 1.6;
    pl.hitFlash = 0.12;
    world.hitstop = 0.04;
    world.trauma = Math.min(1, world.trauma + 0.22);
    world.pendingSounds.push('powerup');
    spawnParticles(world, pl.x, pl.y, 26, '#facc15', 85, 240, 3.8);
    spawnParticles(world, pl.x, pl.y, 14, '#38bdf8', 70, 200, 3.2);
    world.statusBanner =
      'FLAGER (1080 Ti UPLINK): „Tarcza trzyma! Pierwszy atak roju pochłonięty!”';
    world.bannerTimer = 3.2;
    return;
  }

  world.hitstop = 0.055;
  world.trauma = Math.min(1, world.trauma + 0.5);
  pl.hitFlash = 0.2;
  world.pendingSounds.push('hit');

  if (pl.shield > 1) {
    pl.shield -= 1;
    pl.invulnTimer = 1.25;
    spawnParticles(world, pl.x, pl.y, 18, '#38bdf8', 70, 220, 3.4);
    return;
  }

  // Lose a ship life
  pl.lives -= 1;
  spawnParticles(world, pl.x, pl.y, 36, '#f97316', 90, 300, 4.4);
  world.pendingSounds.push('big_explosion');

  if (pl.lives <= 0) {
    pl.shield = 0;
    world.defeated = true;
    return;
  }

  // Respawn with invulnerability and cleared nearby enemy bullets
  pl.shield = pl.maxShield;
  pl.weaponLevel = Math.max(1, pl.weaponLevel - 1);
  pl.invulnTimer = 2.4;
  world.bullets = world.bullets.filter(
    (b) => b.fromPlayer || Math.hypot(b.x - pl.x, b.y - pl.y) > 170
  );
  world.statusBanner = `PANCERZ PRZEBITY — POZOSTAŁE STATKI: ${pl.lives}`;
  world.bannerTimer = 2.4;
}

function collectPowerUp(world: CyberWorld, pu: ShmupPowerUp) {
  const pl = world.player;
  world.score += 500;
  world.pendingSounds.push('powerup');
  spawnParticles(world, pu.x, pu.y, 16, '#38bdf8', 60, 180, 3.0);

  if (pu.kind === 'weapon') {
    if (pl.weapon === pu.weaponColor) {
      pl.weaponLevel = Math.min(4, pl.weaponLevel + 1);
      world.statusBanner =
        pl.weapon === 'vulcan'
          ? `VULCAN POZIOM ${pl.weaponLevel} (SZEROKI OSTRZAŁ)`
          : `LASER POZIOM ${pl.weaponLevel} (WIĄZKA PRZEBIJAJĄCA)`;
    } else {
      pl.weapon = pu.weaponColor;
      world.statusBanner =
        pl.weapon === 'vulcan'
          ? `PRZEŁĄCZONO NA RED VULCAN (POZ. ${pl.weaponLevel})`
          : `PRZEŁĄCZONO NA BLUE LASER (POZ. ${pl.weaponLevel})`;
    }
    world.bannerTimer = 2.2;
  } else if (pu.kind === 'missile') {
    pl.hasMissiles = true;
    pl.weaponLevel = Math.min(4, pl.weaponLevel + 1);
    world.statusBanner = 'ZAINSTALOWANO RAKIETY SAMONAPROWADZAJĄCE [M]!';
    world.bannerTimer = 2.4;
  } else if (pu.kind === 'bomb') {
    pl.bombs = Math.min(6, pl.bombs + 1);
    world.statusBanner = `+1 BOMBA EMP [X / SHIFT] (RAZEM: ${pl.bombs})`;
    world.bannerTimer = 2.2;
  } else if (pu.kind === 'shield') {
    pl.shield = pl.maxShield;
    world.statusBanner = 'TARCZE STATKU FAGATKA-01 ZREGENEROWANE!';
    world.bannerTimer = 2.2;
  }
}

export function stepCyberWorld(world: CyberWorld, rawDt: number, input: ShmupInput): void {
  const dt = Math.min(rawDt, 0.05);
  world.pendingSounds.length = 0;

  if (world.defeated) return;

  // Always update trauma, timers, and particles in real dt
  world.trauma = Math.max(0, world.trauma - dt * 1.85);
  world.bannerTimer = Math.max(0, world.bannerTimer - dt);
  world.warningTimer = Math.max(0, world.warningTimer - dt);
  world.player.hitFlash = Math.max(0, world.player.hitFlash - dt);
  world.boss.hitFlash = Math.max(0, world.boss.hitFlash - dt);
  world.boss.leftTurret.hitFlash = Math.max(0, world.boss.leftTurret.hitFlash - dt);
  world.boss.rightTurret.hitFlash = Math.max(0, world.boss.rightTurret.hitFlash - dt);
  world.player.bombWaveTimer = Math.max(0, world.player.bombWaveTimer - dt);

  for (let i = 0; i < POOL_SIZE; i++) {
    const p = world.particles[i];
    if (!p.active) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= dt;
    if (p.life <= 0) p.active = false;
  }

  // Victory chain-explosion climax after destroying WITEK-OMEGA Battleship
  if (world.frozenClimax) {
    world.climaxTimer += dt;
    world.boss.explosionTimer += dt;
    if (world.boss.explosionTimer >= 0.22 && world.climaxTimer < 2.0) {
      world.boss.explosionTimer = 0;
      const ox = (Math.random() - 0.5) * 260;
      const oy = (Math.random() - 0.5) * 110;
      spawnParticles(world, world.boss.x + ox, world.boss.y + oy, 22, '#f97316', 70, 280, 4.8);
      world.pendingSounds.push('explosion');
      world.trauma = Math.min(1, world.trauma + 0.25);
    }
    if (world.climaxTimer >= 2.2) {
      world.climaxReported = true;
    }
    return;
  }

  if (world.hitstop > 0) {
    world.hitstop = Math.max(0, world.hitstop - dt);
    return;
  }

  world.elapsed += dt;
  const scrollSpeed = world.stage === 3 ? (world.boss.active ? 220 : 185) : 145;
  world.scrollDistance += scrollSpeed * dt;

  // --- Player movement & firing ---
  const pl = world.player;
  pl.invulnTimer = Math.max(0, pl.invulnTimer - dt);
  pl.fireCooldown = Math.max(0, pl.fireCooldown - dt);
  pl.missileCooldown = Math.max(0, pl.missileCooldown - dt);

  const digX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const digY = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const padX = input.moveX ?? 0;
  const padY = input.moveY ?? 0;

  let mx = Math.abs(digX) > Math.abs(padX) ? digX : padX;
  let my = Math.abs(digY) > Math.abs(padY) ? digY : padY;
  const mag = Math.hypot(mx, my);
  if (mag > 1) {
    mx /= mag;
    my /= mag;
  }
  const speed = 340;
  pl.vx = mx * speed;
  pl.vy = my * speed;
  pl.x = Math.max(36, Math.min(world.width - 36, pl.x + pl.vx * dt));
  pl.y = Math.max(60, Math.min(world.height - 46, pl.y + pl.vy * dt));

  const targetBank = -mx * 0.42;
  pl.bankAngle += (targetBank - pl.bankAngle) * Math.min(1, dt * 11);

  if (input.bombPressed) {
    triggerSmartBomb(world);
  }
  if (input.fireHeld && pl.fireCooldown <= 0) {
    firePlayerWeapons(world);
  }

  // --- Stage Progression & Wave Spawning ---
  if (world.stageTransitionTimer > 0) {
    world.stageTransitionTimer -= dt;
    if (world.stageTransitionTimer <= 0) {
      advanceToStage(world, (world.stage + 1) as StageNumber);
    }
  } else if (!world.boss.active) {
    world.stageTimer += dt;
    const waves = STAGE_WAVES[world.stage];
    while (world.waveCursor < waves.length && world.stageTimer >= waves[world.waveCursor].time) {
      spawnWave(world, waves[world.waveCursor]);
      world.waveCursor += 1;
    }

    // End of stage check once timer passes stageDuration and screen is clear (or grace cap)
    const wavesDone = world.waveCursor >= waves.length;
    if (
      wavesDone &&
      (world.stageTimer >= world.stageDuration || (world.enemies.length === 0 && world.stageTimer >= world.stageDuration - 3))
    ) {
      if (world.stage < 3) {
        world.stageTransitionTimer = 2.6;
        world.score += 1500 * world.stage;
        world.statusBanner = `POZIOM ${world.stage} UKOŃCZONY! PRZELOT DO SEKTORA ${world.stage + 1}...`;
        world.bannerTimer = 2.6;
        world.pendingSounds.push('stage_clear');
      } else {
        spawnWitekBoss(world);
      }
    }
  }

  // --- Update Enemies ---
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    e.age += dt;
    e.hitFlash = Math.max(0, e.hitFlash - dt);

    if (e.kind === 'scout') {
      e.vx = Math.sin(e.age * 4.2 + e.patternPhase) * 125;
      e.x = Math.max(38, Math.min(world.width - 38, e.x + e.vx * dt));
      e.y += e.vy * dt;
    } else if (e.kind === 'interceptor') {
      e.vx = Math.cos(e.age * 3.6 + e.patternPhase) * 160;
      e.x = Math.max(38, Math.min(world.width - 38, e.x + e.vx * dt));
      e.y += e.vy * dt;
    } else if (e.kind === 'heavy' || e.kind === 'cruiser') {
      const hoverY = e.kind === 'cruiser' ? 190 : 230;
      if (e.y < hoverY) {
        e.y += e.vy * dt;
      } else if (e.age > 9.5) {
        e.y += e.vy * 1.4 * dt;
      } else {
        e.vx = Math.sin(e.age * 1.8 + e.patternPhase) * 90;
        e.x = Math.max(65, Math.min(world.width - 65, e.x + e.vx * dt));
      }
    } else {
      // turret & carrier scroll vertically
      e.y += e.vy * dt;
    }

    if (e.y > world.height + 65) {
      world.enemies.splice(i, 1);
      continue;
    }

    // Enemy firing logic (only while visible above bottom safety zone)
    if (e.kind !== 'carrier' && e.y > 24 && e.y < world.height - 170) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0) {
        const dx = pl.x - e.x;
        const dy = pl.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        const aimAngle = Math.atan2(dy, dx);

        if (e.kind === 'scout' || e.kind === 'turret') {
          const spd = e.kind === 'turret' ? 245 : 230;
          world.bullets.push({
            id: world.nextId++,
            x: e.x,
            y: e.y + 12,
            vx: (dx / dist) * spd,
            vy: (dy / dist) * spd,
            radius: 6,
            damage: 1,
            fromPlayer: false,
            kind: 'enemy_orb',
            life: 4.5,
          });
          e.fireCooldown = e.kind === 'turret' ? 1.85 : 1.95;
        } else if (e.kind === 'interceptor') {
          for (const spread of [-0.14, 0.14]) {
            world.bullets.push({
              id: world.nextId++,
              x: e.x,
              y: e.y + 12,
              vx: Math.cos(aimAngle + spread) * 265,
              vy: Math.sin(aimAngle + spread) * 265,
              radius: 5.5,
              damage: 1,
              fromPlayer: false,
              kind: 'enemy_needle',
              life: 4.2,
            });
          }
          e.fireCooldown = 1.65;
        } else if (e.kind === 'heavy') {
          for (const spread of [-0.28, 0, 0.28]) {
            world.bullets.push({
              id: world.nextId++,
              x: e.x,
              y: e.y + 18,
              vx: Math.cos(aimAngle + spread) * 235,
              vy: Math.sin(aimAngle + spread) * 235,
              radius: 6.5,
              damage: 1,
              fromPlayer: false,
              kind: 'enemy_orb',
              life: 4.5,
            });
          }
          e.fireCooldown = 1.8;
        } else if (e.kind === 'cruiser') {
          for (let k = -2; k <= 2; k++) {
            const a = aimAngle + k * 0.22;
            world.bullets.push({
              id: world.nextId++,
              x: e.x,
              y: e.y + 24,
              vx: Math.cos(a) * 230,
              vy: Math.sin(a) * 230,
              radius: 7,
              damage: 1,
              fromPlayer: false,
              kind: 'boss_plasma',
              life: 4.8,
            });
          }
          e.fireCooldown = 2.05;
        }
      }
    }

    // Player collision with enemy ship (small fair arcade player hitbox radius = 11)
    if (Math.hypot(pl.x - e.x, pl.y - e.y) < e.radius + 11) {
      damagePlayer(world);
      e.hp -= 40;
      if (e.hp <= 0) {
        destroyEnemy(world, i);
      }
    }
  }

  // --- Update WITEK-OMEGA Cosmic Dreadnought Boss (3 Unique Phases & Unpredictable Movement) ---
  if (world.boss.active && !world.boss.destroyed) {
    const b = world.boss;
    if (b.entering) {
      b.y += 105 * dt;
      if (b.y >= b.targetY) {
        b.y = b.targetY;
        b.entering = false;
      }
    } else {
      b.phaseTime += dt;

      // 1. PHASE-SPECIFIC UNPREDICTABLE MOVEMENT CHOREOGRAPHY
      if (b.phase === 1) {
        // Phase 1: Variable Pendulum with Sudden Braking Feints & Vertical Surge
        b.feintTimer -= dt;
        if (b.feintTimer <= 0) {
          // Unpredictably snap direction toward or across the player's lane
          const towardPlayer = pl.x >= b.x ? 1 : -1;
          const feintFlip = (b.patternIndex % 2 === 0 ? 1 : -1) * towardPlayer;
          b.vx = feintFlip * (105 + (b.patternIndex % 3) * 22);
          b.feintTimer = 1.65 + (b.patternIndex % 3) * 0.45;
        }
        const surge = 1 + 0.48 * Math.sin(b.phaseTime * 3.1);
        b.x += b.vx * surge * dt;
        const desiredY = b.targetY + Math.sin(b.phaseTime * 2.3) * 24;
        b.vy = (desiredY - b.y) * 4.5;
        b.y += b.vy * dt;
      } else if (b.phase === 2) {
        // Phase 2: Lissajous Figure-8 Stalker + Rapid Lateral Micro-Dashes & Sweeping Laser
        b.feintTimer -= dt;
        if (b.feintTimer <= 0 && b.laserState === 'idle') {
          const deltaX = pl.x - b.x;
          b.dashVx = Math.max(-270, Math.min(270, deltaX * 2.2));
          b.feintTimer = 1.85;
        }
        b.dashVx *= Math.pow(0.12, dt);

        if (b.laserState === 'firing') {
          // Slowly sweep the active Mega-Laser toward the player's side!
          const sweepDir = pl.x >= b.x ? 1 : -1;
          b.vx = sweepDir * 72;
          b.x += b.vx * dt;
          b.vy = (b.targetY - b.y) * 4;
          b.y += b.vy * dt;
        } else {
          const fig8Vx =
            Math.cos(b.phaseTime * 1.9) * 135 +
            Math.sin(b.phaseTime * 3.5) * 65 +
            b.dashVx;
          b.vx = fig8Vx;
          b.x += b.vx * dt;
          const desiredY =
            b.targetY +
            Math.sin(b.phaseTime * 3.8) * 36 +
            Math.cos(b.phaseTime * 1.9) * 14;
          b.vy = (desiredY - b.y) * 5.2;
          b.y += b.vy * dt;
        }
      } else {
        // Phase 3: Erratic High-Speed Jukes + Deep Forward Ramming Lunge
        if (b.lungeState === 'none') {
          const erraticVx =
            Math.sin(b.phaseTime * 3.4) * 175 +
            Math.cos(b.phaseTime * 7.2) * 95;
          b.vx = erraticVx;
          b.x += b.vx * dt;
          const desiredY = b.targetY + Math.sin(b.phaseTime * 5.0) * 32;
          b.vy = (desiredY - b.y) * 6.0;
          b.y += b.vy * dt;

          b.lungeTimer -= dt;
          if (b.lungeTimer <= 0 && b.laserState === 'idle') {
            b.lungeState = 'telegraph';
            b.lungeTimer = 0.65;
            b.lungeTargetX = Math.max(175, Math.min(world.width - 175, pl.x));
            b.attackName = 'SZARŻA TARANUJĄCA!';
            world.statusBanner = 'UWAGA! WITEK-OMEGA NAMIERZA TOR SZARŻY TARANUJĄCEJ!';
            world.bannerTimer = 1.6;
            world.pendingSounds.push('warning');
          }
        } else if (b.lungeState === 'telegraph') {
          // Align with locked lane & rear back slightly before ramming
          b.vx = (b.lungeTargetX - b.x) * 7.5;
          b.x += b.vx * dt;
          const prepY = b.targetY - 26;
          b.vy = (prepY - b.y) * 7.0;
          b.y += b.vy * dt;
          b.lungeTimer -= dt;
          if (b.lungeTimer <= 0) {
            b.lungeState = 'lunge';
            b.lungeTimer = 0.72;
            world.trauma = Math.min(1, world.trauma + 0.38);
          }
        } else if (b.lungeState === 'lunge') {
          // Surge deep down the arena toward the player, forcing lateral + vertical evasion
          const lungePeakY = 345;
          b.vy = (lungePeakY - b.y) * 7.8;
          b.y += b.vy * dt;
          b.vx = Math.sin(b.phaseTime * 15) * 55;
          b.x += b.vx * dt;
          b.lungeTimer -= dt;
          if (b.lungeTimer <= 0) {
            // Detonate 14-way Omega Shrapnel Nova at apex of lunge
            const shrapnelCount = 14;
            for (let s = 0; s < shrapnelCount; s++) {
              const a = (s / shrapnelCount) * Math.PI * 2;
              const isNeedle = s % 2 === 1;
              const spd = isNeedle ? 275 : 215;
              world.bullets.push({
                id: world.nextId++,
                x: b.x,
                y: b.y + 34,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                radius: isNeedle ? 6 : 7.5,
                damage: 1,
                fromPlayer: false,
                kind: isNeedle ? 'enemy_needle' : 'boss_plasma',
                life: 4.8,
              });
            }
            spawnParticles(world, b.x, b.y + 30, 24, '#f97316', 90, 280, 4.2);
            b.lungeState = 'recover';
            b.lungeTimer = 0.9;
          }
        } else if (b.lungeState === 'recover') {
          b.vy = (b.targetY - b.y) * 5.2;
          b.y += b.vy * dt;
          b.vx = Math.cos(b.phaseTime * 4.2) * 115;
          b.x += b.vx * dt;
          b.lungeTimer -= dt;
          if (b.lungeTimer <= 0) {
            b.lungeState = 'none';
            b.lungeTimer = 3.8;
            b.attackName = 'SUPERNOWA OMEGA';
          }
        }
      }

      // Keep dreadnought cleanly within corridor bounds
      if (b.x > world.width - 175) {
        b.x = world.width - 175;
        b.vx = -Math.abs(b.vx);
      } else if (b.x < 175) {
        b.x = 175;
        b.vx = Math.abs(b.vx);
      }

      // 2. WING CANNON TURRETS (Predictive Lead Aiming & Phase-Escalating Crossfire)
      for (const turret of [b.leftTurret, b.rightTurret]) {
        if (turret.destroyed) continue;
        turret.fireCooldown -= dt;
        if (turret.fireCooldown <= 0) {
          const tx = b.x + turret.offsetX;
          const ty = b.y + turret.offsetY;
          // Predictive lead aiming based on player's velocity vector
          const leadFactor = b.phase === 1 ? 0.28 : b.phase === 2 ? 0.36 : 0.42;
          const aimX = Math.max(40, Math.min(world.width - 40, pl.x + pl.vx * leadFactor));
          const aimY = pl.y + pl.vy * 0.2;
          const a = Math.atan2(aimY - ty, aimX - tx);

          if (b.phase === 1) {
            // Phase 1: 2-orb predictive pincer shells
            for (const spread of [-0.14, 0.14]) {
              world.bullets.push({
                id: world.nextId++,
                x: tx,
                y: ty + 14,
                vx: Math.cos(a + spread) * 235,
                vy: Math.sin(a + spread) * 235,
                radius: 6.5,
                damage: 1,
                fromPlayer: false,
                kind: 'enemy_orb',
                life: 4.5,
              });
            }
            turret.fireCooldown = 1.85;
          } else if (b.phase === 2) {
            // Phase 2: 3-dart high-velocity needle fan
            for (const spread of [-0.22, 0, 0.22]) {
              world.bullets.push({
                id: world.nextId++,
                x: tx,
                y: ty + 14,
                vx: Math.cos(a + spread) * 270,
                vy: Math.sin(a + spread) * 270,
                radius: 5.5,
                damage: 1,
                fromPlayer: false,
                kind: 'enemy_needle',
                life: 4.2,
              });
            }
            turret.fireCooldown = 1.65;
          } else {
            // Phase 3: 4-shot alternating needle + orb cross-barrage
            for (let k = 0; k < 4; k++) {
              const spread = (k - 1.5) * 0.19;
              const isNeedle = k === 1 || k === 2;
              const spd = isNeedle ? 285 : 240;
              world.bullets.push({
                id: world.nextId++,
                x: tx,
                y: ty + 14,
                vx: Math.cos(a + spread) * spd,
                vy: Math.sin(a + spread) * spd,
                radius: isNeedle ? 5.5 : 6.5,
                damage: 1,
                fromPlayer: false,
                kind: isNeedle ? 'enemy_needle' : 'enemy_orb',
                life: 4.5,
              });
            }
            turret.fireCooldown = 1.45;
          }
        }
      }

      // 3. MULTI-WAVE SUB-BURSTS (Double Helix / Rapid Vortex / Staggered Pincer Waves)
      if (b.subBurstCount > 0 && b.laserState === 'idle') {
        b.subBurstTimer -= dt;
        if (b.subBurstTimer <= 0) {
          b.subBurstCount -= 1;
          if (b.phase === 1) {
            // Staggered aimed plasma wave (alternating 5 / 6 spokes so player must weave)
            b.subBurstTimer = 0.24;
            const spokes = b.subBurstCount % 2 === 0 ? 6 : 5;
            const baseAim = Math.atan2(pl.y - (b.y + 40), pl.x - b.x);
            for (let s = 0; s < spokes; s++) {
              const a = baseAim + (s - (spokes - 1) / 2) * 0.21;
              world.bullets.push({
                id: world.nextId++,
                x: b.x,
                y: b.y + 42,
                vx: Math.cos(a) * 220,
                vy: Math.sin(a) * 220,
                radius: 7,
                damage: 1,
                fromPlayer: false,
                kind: 'boss_plasma',
                life: 4.8,
              });
            }
          } else if (b.phase === 2) {
            // Counter-Rotating Double Helix pulse (clockwise plasma + counter-clockwise needles)
            b.subBurstTimer = 0.19;
            b.spiralAngle += 0.36;
            const arms = 6;
            for (let s = 0; s < arms; s++) {
              const cwAngle = b.spiralAngle + (s / arms) * Math.PI * 2;
              const ccwAngle = -b.spiralAngle * 1.15 + (s / arms) * Math.PI * 2 + 0.26;
              world.bullets.push({
                id: world.nextId++,
                x: b.x - 18,
                y: b.y + 42,
                vx: Math.cos(cwAngle) * 215,
                vy: Math.sin(cwAngle) * 215,
                radius: 7,
                damage: 1,
                fromPlayer: false,
                kind: 'boss_plasma',
                life: 4.8,
              });
              world.bullets.push({
                id: world.nextId++,
                x: b.x + 18,
                y: b.y + 42,
                vx: Math.cos(ccwAngle) * 255,
                vy: Math.sin(ccwAngle) * 255,
                radius: 5.5,
                damage: 1,
                fromPlayer: false,
                kind: 'enemy_needle',
                life: 4.5,
              });
            }
          } else {
            // Phase 3: High-velocity accelerating Overload Vortex
            b.subBurstTimer = 0.15;
            b.spiralAngle += 0.48;
            const spokes = 8;
            const isNeedleWave = b.subBurstCount % 2 === 1;
            const spd = isNeedleWave ? 275 : 225;
            for (let s = 0; s < spokes; s++) {
              const a = b.spiralAngle + (s / spokes) * Math.PI * 2;
              world.bullets.push({
                id: world.nextId++,
                x: b.x,
                y: b.y + 42,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                radius: isNeedleWave ? 5.8 : 7.2,
                damage: 1,
                fromPlayer: false,
                kind: isNeedleWave ? 'enemy_needle' : 'boss_plasma',
                life: 4.8,
              });
            }
          }
        }
      }

      // 4. CENTRAL REACTOR PRIMARY ATTACK SCHEDULER (3 Unique Phase Arsenals)
      b.attackTimer -= dt;
      if (b.laserState === 'idle') {
        if (b.attackTimer <= 0 && b.lungeState !== 'lunge') {
          const pat = b.patternIndex;
          b.patternIndex += 1;

          if (b.phase === 1) {
            if (pat % 2 === 0) {
              // Phase 1 Pattern A: Multi-wave staggered pincer fan
              b.attackName = 'ZAPORA KLESZCZOWA';
              b.subBurstCount = 3;
              b.subBurstTimer = 0.01;
              b.attackTimer = 1.95;
            } else {
              // Phase 1 Pattern B: 10-orb Horizontal Plasma Curtain Wall with Safe Dodge Gap
              b.attackName = 'FALA ZAPOROWA Z LUKĄ';
              const totalCols = 10;
              // Place safe 2-column gap shifted away from player's current column to force lateral dodge
              const playerCol = Math.floor(((pl.x - 90) / (world.width - 180)) * totalCols);
              const gapCol = (playerCol + 4) % (totalCols - 2) + 1;
              for (let c = 0; c < totalCols; c++) {
                if (c === gapCol || c === gapCol + 1) continue;
                const bx = 95 + (c / (totalCols - 1)) * (world.width - 190);
                world.bullets.push({
                  id: world.nextId++,
                  x: bx,
                  y: b.y + 46,
                  vx: (bx - b.x) * 0.18,
                  vy: 215,
                  radius: 7.2,
                  damage: 1,
                  fromPlayer: false,
                  kind: 'boss_plasma',
                  life: 4.8,
                });
              }
              b.attackTimer = 1.65;
            }
          } else if (b.phase === 2) {
            const p2 = pat % 3;
            if (p2 === 0) {
              // Phase 2 Pattern A: Counter-Rotating Double Helix
              b.attackName = 'PODWÓJNA HELISA';
              b.subBurstCount = 3;
              b.subBurstTimer = 0.01;
              b.attackTimer = 1.85;
            } else if (p2 === 1) {
              // Phase 2 Pattern B: Quantum Cross-Spear (Aimed V-Spearhead of needles + flanking plasma arcs)
              b.attackName = 'WŁÓCZNIA KWANTU';
              const aim = Math.atan2(pl.y - (b.y + 42), pl.x - b.x);
              for (let k = -2; k <= 2; k++) {
                const spd = 290 - Math.abs(k) * 18;
                world.bullets.push({
                  id: world.nextId++,
                  x: b.x + k * 10,
                  y: b.y + 44,
                  vx: Math.cos(aim + k * 0.08) * spd,
                  vy: Math.sin(aim + k * 0.08) * spd,
                  radius: 5.8,
                  damage: 1,
                  fromPlayer: false,
                  kind: 'enemy_needle',
                  life: 4.5,
                });
              }
              for (const side of [-1, 1]) {
                for (let w = 1; w <= 3; w++) {
                  const wingAngle = aim + side * (0.34 + w * 0.16);
                  world.bullets.push({
                    id: world.nextId++,
                    x: b.x + side * 34,
                    y: b.y + 38,
                    vx: Math.cos(wingAngle) * 215,
                    vy: Math.sin(wingAngle) * 215,
                    radius: 7.2,
                    damage: 1,
                    fromPlayer: false,
                    kind: 'boss_plasma',
                    life: 4.8,
                  });
                }
              }
              b.attackTimer = 1.45;
            } else {
              // Phase 2 Pattern C: Sweeping Mega Laser + Containment Needles
              b.attackName = 'ŚLEDZĄCY MEGA-LASER';
              b.laserState = 'charging';
              b.laserTimer = 0.85;
              b.attackTimer = 2.4;
            }
          } else {
            // Phase 3 Arsenal
            const p3 = pat % 3;
            if (p3 === 0) {
              // Phase 3 Pattern A: Dual-Velocity Supernova Rings + Aimed Snipe
              b.attackName = 'SUPERNOWA OMEGA';
              const ringCount = 10;
              b.spiralAngle += 0.31;
              for (let s = 0; s < ringCount; s++) {
                const fastA = b.spiralAngle + (s / ringCount) * Math.PI * 2;
                const slowA = fastA + Math.PI / ringCount;
                // Fast outer needle ring
                world.bullets.push({
                  id: world.nextId++,
                  x: b.x,
                  y: b.y + 42,
                  vx: Math.cos(fastA) * 280,
                  vy: Math.sin(fastA) * 280,
                  radius: 5.8,
                  damage: 1,
                  fromPlayer: false,
                  kind: 'enemy_needle',
                  life: 4.5,
                });
                // Slower inner plasma ring
                world.bullets.push({
                  id: world.nextId++,
                  x: b.x,
                  y: b.y + 42,
                  vx: Math.cos(slowA) * 185,
                  vy: Math.sin(slowA) * 185,
                  radius: 7.5,
                  damage: 1,
                  fromPlayer: false,
                  kind: 'boss_plasma',
                  life: 5.0,
                });
              }
              b.attackTimer = 1.25;
            } else if (p3 === 1) {
              // Phase 3 Pattern B: 4-Pulse Accelerating Overload Vortex
              b.attackName = 'WIR PRZECIĄŻENIA';
              b.subBurstCount = 4;
              b.subBurstTimer = 0.01;
              b.attackTimer = 1.45;
            } else {
              // Phase 3 Pattern C: Rapid-Charge Overload Mega Laser
              b.attackName = 'LASER PRZECIĄŻENIOWY';
              b.laserState = 'charging';
              b.laserTimer = 0.65;
              b.attackTimer = 2.1;
            }
          }
        }
      } else if (b.laserState === 'charging') {
        b.laserTimer -= dt;
        if (b.laserTimer <= 0) {
          b.laserState = 'firing';
          b.laserTimer = b.phase === 3 ? 1.15 : 1.05;
          world.trauma = Math.min(1, world.trauma + 0.32);
          world.pendingSounds.push('laser');
          // Emit flanking containment needles when laser ignites so player cannot camp far corners lazily
          for (const side of [-1, 1]) {
            for (const angOffset of [0.42, 0.64]) {
              const a = Math.PI / 2 + side * angOffset;
              world.bullets.push({
                id: world.nextId++,
                x: b.x + side * 42,
                y: b.y + 48,
                vx: Math.cos(a) * 255,
                vy: Math.sin(a) * 255,
                radius: 5.8,
                damage: 1,
                fromPlayer: false,
                kind: 'enemy_needle',
                life: 4.5,
              });
            }
          }
        }
      } else if (b.laserState === 'firing') {
        b.laserTimer -= dt;
        // Beam hitbox down center of boss ship
        if (Math.abs(pl.x - b.x) < 28 && pl.y > b.y + 30) {
          damagePlayer(world);
        }
        if (b.laserTimer <= 0) {
          b.laserState = 'idle';
        }
      }

      // Direct ship body collision with boss hull
      if (Math.abs(pl.x - b.x) < 130 && Math.abs(pl.y - b.y) < 58) {
        damagePlayer(world);
      }
    }
  }

  // --- Update Bullets & Collisions ---
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const bul = world.bullets[i];
    if (!bul) continue;
    bul.x += bul.vx * dt;
    bul.y += bul.vy * dt;
    bul.life -= dt;

    if (
      bul.life <= 0 ||
      bul.x < -30 ||
      bul.x > world.width + 30 ||
      bul.y < -30 ||
      bul.y > world.height + 30
    ) {
      world.bullets.splice(i, 1);
      continue;
    }

    if (bul.fromPlayer) {
      let consumed = false;

      // Hit regular enemies
      for (let ei = world.enemies.length - 1; ei >= 0; ei--) {
        const e = world.enemies[ei];
        if (Math.hypot(bul.x - e.x, bul.y - e.y) < e.radius + bul.radius) {
          e.hp -= bul.damage;
          e.hitFlash = 0.08;
          spawnParticles(world, bul.x, bul.y, 4, bul.kind === 'laser' ? '#38bdf8' : '#fbbf24', 40, 120, 2.0);
          if (e.hp <= 0) {
            destroyEnemy(world, ei);
          }
          consumed = true;
          break;
        }
      }

      // Hit WITEK-OMEGA Boss turrets & core
      if (!consumed && world.boss.active && !world.boss.destroyed && !world.boss.entering) {
        const b = world.boss;
        for (const turret of [b.leftTurret, b.rightTurret]) {
          if (turret.destroyed) continue;
          const tx = b.x + turret.offsetX;
          const ty = b.y + turret.offsetY;
          if (Math.hypot(bul.x - tx, bul.y - ty) < 38 + bul.radius) {
            turret.hp -= bul.damage;
            turret.hitFlash = 0.08;
            spawnParticles(world, bul.x, bul.y, 5, '#fb923c', 50, 140, 2.2);
            checkTurretDestroyed(world, turret);
            consumed = true;
            break;
          }
        }
        if (!consumed && Math.hypot(bul.x - b.x, bul.y - b.y) < 62 + bul.radius) {
          damageBossCore(world, bul.damage);
          spawnParticles(world, bul.x, bul.y, 5, '#38bdf8', 50, 140, 2.2);
          consumed = true;
        }
      }

      if (consumed) {
        world.bullets.splice(i, 1);
      }
    } else {
      // Enemy bullet vs Player (fair Raiden small core hitbox: radius 9)
      if (Math.hypot(pl.x - bul.x, pl.y - bul.y) < bul.radius + 9) {
        world.bullets.splice(i, 1);
        damagePlayer(world);
      }
    }
  }

  // --- Update Power-Ups (Raiden Red/Blue cycling capsules!) ---
  for (let i = world.powerUps.length - 1; i >= 0; i--) {
    const pu = world.powerUps[i];
    pu.age += dt;
    pu.y += pu.vy * dt;
    pu.x += Math.sin(pu.age * 3.0) * 28 * dt;
    if (pu.kind === 'weapon') {
      pu.cycleTimer -= dt;
      if (pu.cycleTimer <= 0) {
        pu.cycleTimer = 2.2;
        pu.weaponColor = pu.weaponColor === 'vulcan' ? 'laser' : 'vulcan';
      }
    }

    if (Math.hypot(pl.x - pu.x, pl.y - pu.y) < 30) {
      collectPowerUp(world, pu);
      world.powerUps.splice(i, 1);
      continue;
    }

    if (pu.y > world.height + 40) {
      world.powerUps.splice(i, 1);
    }
  }
}

export function getCyberSnapshot(world: CyberWorld): ShmupSnapshot {
  const stageProgress = world.boss.active
    ? 100
    : Math.min(100, Math.round((world.stageTimer / world.stageDuration) * 100));
  return {
    stage: world.stage,
    stageName: STAGE_NAMES[world.stage],
    stageProgress,
    score: world.score,
    lives: world.player.lives,
    maxLives: world.player.maxLives,
    shield: world.player.shield,
    maxShield: world.player.maxShield,
    weapon: world.player.weapon,
    weaponLevel: world.player.weaponLevel,
    hasMissiles: world.player.hasMissiles,
    bombs: world.player.bombs,
    bombActive: world.player.bombWaveTimer > 0,
    bossActive: world.boss.active,
    bossHp: Math.round(world.boss.hp),
    bossMaxHp: world.boss.maxHp,
    bossPhase: world.boss.phase,
    bossAttackName: world.boss.attackName,
    bossLungeState: world.boss.lungeState,
    bossLeftAlive: !world.boss.leftTurret.destroyed,
    bossRightAlive: !world.boss.rightTurret.destroyed,
    goldenSilicon: world.player.goldenSilicon,
    flagerAegisCharges: world.player.flagerAegisCharges,
    frozen: world.frozenClimax,
    defeated: world.defeated,
  };
}
