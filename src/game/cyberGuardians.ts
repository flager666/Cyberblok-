import {
  coolDown,
  DIFFICULTY_TUNING,
  pushEnemyBullet,
  spawnEnemies,
  STAGE_DIFFICULTY,
  TELEGRAPH_TIME,
  type AttackTelegraph,
  type CyberWorld,
  type EnemyKind,
  type ShmupEnemy,
} from './cyberspaceEngine';

/**
 * The guardians that close stages 1 and 2. They live in `world.enemies` as kinds of their own, so
 * shots, bombs, missiles, wrecks and explosions treat them like any other craft; only their flight
 * and attacks are here.
 *
 * Stage 1: one slow gunship that alternates an aimed fan with a curtain that has a gap, and calls
 * two fighters in below half HP. Stage 2: a pair of hunters that shoot from both sides and then dive
 * across the arena along lanes marked beforehand; the survivor of the pair is faster.
 */
export const GUARDIAN_TIME = 105;
/** The waves stop this long before it, so the arena is nearly clear when it arrives. */
export const GUARDIAN_WARNING = 3;

export const GUARDIAN_NAMES: Record<1 | 2, string> = {
  1: 'STRAŻNIK ZAPORY',
  2: 'PARA ŁOWCÓW',
};

export const GUARDIAN_STATS = {
  guardian: { hp: 6200, radius: 60, score: 6000 },
  hunter: { hp: 3000, radius: 36, score: 4000 },
} as const;

/**
 * HP by the weapon level the player arrives with: a lost ship costs an upgrade, and without this the
 * same fight would run from 20 seconds to almost two minutes.
 */
export const GUARDIAN_HP_BY_LEVEL = [0.55, 1, 1.4, 1.7] as const;

const GATE_Y = 165;
const ESCORT_EVERY = 13;
const CURTAIN_COLS = 11;
/** columns left open in the curtain: about 170 px */
const CURTAIN_GAP = 3;

const HUNTER_Y = 150;
const HUNTER_SIDE = 165;
/** How long the lanes stay marked before the dive. */
export const HUNTER_WINDUP = 1.1;
export const HUNTER_DIVE_SPEED = 860;
/** Half-width of a dive lane as marked on screen (the hunter's hull plus a little air). */
export const HUNTER_LANE = 44;

export interface GuardianState {
  stage: 1 | 2;
  phase: 'warning' | 'fight' | 'down';
  timer: number;
  maxHp: number;
  /** gunship: attack number; hunters: volleys left before the next dive */
  cycle: number;
  /** column where the next curtain opens */
  gap: number;
  escort: number;
  move: 'volley' | 'windup' | 'dive';
}

export function isGuardianKind(kind: EnemyKind): boolean {
  return kind === 'guardian' || kind === 'hunter';
}

/** Starts, runs and ends the fight. Returns true while the stage has to wait for it. */
export function stepGuardian(world: CyberWorld, dt: number): boolean {
  if (world.stage === 3) return false;
  const g = world.guardian;
  if (!g) {
    if (world.stageTimer < GUARDIAN_TIME - GUARDIAN_WARNING) return true;
    world.guardian = {
      stage: world.stage,
      phase: 'warning',
      timer: GUARDIAN_WARNING,
      maxHp: 1,
      cycle: 0,
      gap: 0,
      escort: 2,
      move: 'volley',
    };
    world.warningTimer = 2.4;
    world.statusBanner = `UWAGA! ${GUARDIAN_NAMES[world.stage]}!`;
    world.bannerTimer = GUARDIAN_WARNING;
    world.pendingSounds.push('warning');
    return true;
  }
  if (g.phase === 'warning') {
    g.timer -= dt;
    if (g.timer > 0) return true;
    g.phase = 'fight';
    g.timer = 2.4;
    const kind: EnemyKind = g.stage === 1 ? 'guardian' : 'hunter';
    const cfg = GUARDIAN_STATS[kind];
    const hp = Math.round(
      cfg.hp *
        DIFFICULTY_TUNING[world.difficulty].hp *
        GUARDIAN_HP_BY_LEVEL[Math.max(1, Math.min(4, world.player.weaponLevel)) - 1]
    );
    const xs = g.stage === 1 ? [world.width / 2] : [HUNTER_SIDE, world.width - HUNTER_SIDE];
    g.maxHp = hp * xs.length;
    g.cycle = g.stage === 1 ? 0 : 2;
    xs.forEach((x, i) => {
      world.enemies.push({
        id: world.nextId++,
        kind,
        x,
        y: -90,
        vx: 0,
        vy: 130,
        radius: cfg.radius,
        hp,
        maxHp: hp,
        age: 0,
        fireCooldown: 2.4 + i * 0.7,
        patternPhase: i,
        scoreValue: cfg.score,
        hitFlash: 0,
      });
    });
    return true;
  }
  if (g.phase === 'down') return false;
  const alive = world.enemies.filter((e) => isGuardianKind(e.kind));
  if (alive.length > 0) {
    if (g.stage === 1) runGate(world, g, alive[0], dt);
    else runHunters(world, g, alive, dt);
    return true;
  }
  // Down: whatever it left in the air goes with it, and so do the fighters it called
  g.phase = 'down';
  world.bullets = world.bullets.filter((b) => b.fromPlayer);
  world.trauma = Math.min(1, world.trauma + 0.4);
  world.hitstop = 0.06;
  world.statusBanner = `${GUARDIAN_NAMES[g.stage]} — ZNISZCZENIE POTWIERDZONE`;
  world.bannerTimer = 2.4;
  return false;
}

/** HP left of the guardian on the field, 0..1, or null when there is none. */
export function guardianHealth(world: CyberWorld): number | null {
  if (world.guardian?.phase !== 'fight') return null;
  let hp = 0;
  for (const e of world.enemies) if (isGuardianKind(e.kind)) hp += Math.max(0, e.hp);
  return hp / world.guardian.maxHp;
}

function curtainX(world: CyberWorld, col: number): number {
  return 40 + (col / (CURTAIN_COLS - 1)) * (world.width - 80);
}

function runGate(world: CyberWorld, g: GuardianState, e: ShmupEnemy, dt: number) {
  const pl = world.player;
  const fire = STAGE_DIFFICULTY[1].fire * DIFFICULTY_TUNING[world.difficulty].fire;
  if (e.y < GATE_Y) {
    e.y = Math.min(GATE_Y, e.y + e.vy * dt);
    g.timer = 0;
    return;
  }
  g.timer += dt;
  e.vx = Math.cos(g.timer * 0.55) * 82;
  e.x = Math.max(150, Math.min(world.width - 150, e.x + e.vx * dt));

  const wounded = e.hp <= e.maxHp / 2;
  if (wounded) {
    g.escort -= dt;
    if (g.escort <= 0) {
      g.escort = ESCORT_EVERY;
      spawnEnemies(world, { kind: 'interceptor', count: 2, xPattern: 'spread' });
    }
  }

  e.fireCooldown -= dt;
  if (e.fireCooldown > 0) return;
  if (g.cycle % 2 === 0) {
    const aim = Math.atan2(pl.y - e.y, pl.x - e.x);
    const n = wounded ? 11 : 9;
    for (let i = 0; i < n; i++) {
      pushEnemyBullet(world, e.x, e.y + 40, aim + (i - (n - 1) / 2) * 0.14, 230, 'enemy_orb', 6.5, 5);
    }
    // The next curtain opens to one side of the ship, never straight over it, never far
    const at = Math.round(((pl.x - 40) / (world.width - 80)) * (CURTAIN_COLS - 1));
    const step = at > (CURTAIN_COLS - 1) / 2 ? -3 : 3;
    g.gap = Math.max(1, Math.min(CURTAIN_COLS - 2, at + step));
  } else {
    for (let c = 0; c < CURTAIN_COLS; c++) {
      if (Math.abs(c - g.gap) <= (CURTAIN_GAP - 1) / 2) continue;
      pushEnemyBullet(world, curtainX(world, c), e.y + 40, Math.PI / 2, 190, 'boss_plasma', 7, 6);
    }
  }
  g.cycle += 1;
  e.fireCooldown = (wounded ? 1.9 : 2.3) * fire;
}

function runHunters(world: CyberWorld, g: GuardianState, pair: ShmupEnemy[], dt: number) {
  const pl = world.player;
  const alone = pair.length === 1;
  const pace = alone ? 1.35 : 1;
  const fire = STAGE_DIFFICULTY[2].fire * DIFFICULTY_TUNING[world.difficulty].fire;
  const home = (e: ShmupEnemy) => (e.patternPhase === 0 ? HUNTER_SIDE : world.width - HUNTER_SIDE);

  if (g.move === 'volley' || g.move === 'windup') {
    g.timer = g.move === 'volley' ? coolDown(world, g.timer, dt * pace) : g.timer - dt;
    let settled = true;
    for (const e of pair) {
      if (g.move === 'windup') continue; // holds still while its lane is marked
      const wantX = home(e) + Math.sin(world.elapsed * 1.3 + e.patternPhase * Math.PI) * 60;
      const wantY = HUNTER_Y + Math.sin(world.elapsed * 1.9 + e.patternPhase) * 18;
      const k = 1 - Math.exp(-dt * 3.2 * pace);
      const nx = e.x + (wantX - e.x) * k;
      const ny = e.y + (wantY - e.y) * k;
      e.vx = (nx - e.x) / Math.max(dt, 1e-4);
      e.vy = (ny - e.y) / Math.max(dt, 1e-4);
      e.x = nx;
      e.y = ny;
      if (e.y < HUNTER_Y - 40) {
        settled = false;
        continue;
      }
      e.fireCooldown -= dt * pace;
      if (e.fireCooldown > 0) continue;
      const aim = Math.atan2(pl.y - e.y, pl.x - e.x);
      for (const s of alone ? [-0.26, -0.09, 0.09, 0.26] : [-0.15, 0, 0.15]) {
        pushEnemyBullet(world, e.x, e.y + 24, aim + s, 265, 'enemy_needle', 5.8, 4.6);
      }
      e.fireCooldown = 1.5 * fire;
    }
    if (g.timer > 0 || !settled) return;
    if (g.move === 'volley') {
      // Mark the lanes: one hunter dives through the ship's place, the other across its own side
      g.move = 'windup';
      g.timer = HUNTER_WINDUP;
      pair.forEach((e, i) => {
        const toX = i === g.cycle % pair.length ? pl.x : world.width - home(e);
        const dx = toX - e.x;
        const dy = pl.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        // a dive always runs down the screen, never flatter than about 40 degrees
        const uy = Math.max(0.64, dy / d);
        const ux = Math.sign(dx) * Math.sqrt(1 - uy * uy) * Math.min(1, Math.abs(dx) / 30);
        const n = Math.hypot(ux, uy);
        e.vx = (ux / n) * HUNTER_DIVE_SPEED;
        e.vy = (uy / n) * HUNTER_DIVE_SPEED;
      });
      world.pendingSounds.push('dash');
    } else {
      g.move = 'dive';
    }
    return;
  }

  let done = true;
  for (const e of pair) {
    if (g.move === 'dive') {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.y < world.height + 90) done = false;
    }
  }
  if (!done) return;
  // Off the bottom: they come back in from the top on their own sides
  for (const e of pair) {
    e.x = home(e);
    e.y = -80;
    e.vx = 0;
    e.vy = 0;
    e.fireCooldown = 1.2 + e.patternPhase * 0.6;
  }
  g.cycle += 1;
  g.move = 'volley';
  g.timer = 4.6;
}

export function guardianTelegraphs(world: CyberWorld, out: AttackTelegraph[]) {
  const g = world.guardian;
  if (g?.phase !== 'fight') return;
  for (const e of world.enemies) {
    if (e.kind === 'guardian') {
      if (e.y < GATE_Y || e.fireCooldown > TELEGRAPH_TIME) continue;
      const progress = 1 - Math.max(0, e.fireCooldown) / TELEGRAPH_TIME;
      if (g.cycle % 2 === 0) {
        out.push({ kind: 'muzzle', x: e.x, y: e.y + 40, progress, size: 1.7, tone: 'orb' });
      } else {
        for (let c = 0; c < CURTAIN_COLS; c++) {
          if (Math.abs(c - g.gap) <= (CURTAIN_GAP - 1) / 2) continue;
          out.push({ kind: 'muzzle', x: curtainX(world, c), y: e.y + 40, progress, size: 0.75, tone: 'plasma' });
        }
      }
    } else if (e.kind === 'hunter') {
      if (g.move === 'windup') {
        const reach = (world.height + 60 - e.y) / Math.max(1, e.vy);
        out.push({
          kind: 'dive',
          x: e.x,
          y: e.y,
          x2: e.x + e.vx * reach,
          y2: e.y + e.vy * reach,
          halfWidth: HUNTER_LANE,
          progress: 1 - Math.max(0, g.timer) / HUNTER_WINDUP,
        });
      } else if (g.move === 'volley' && e.y > HUNTER_Y - 40 && e.fireCooldown <= TELEGRAPH_TIME) {
        const progress = 1 - Math.max(0, e.fireCooldown) / TELEGRAPH_TIME;
        out.push({ kind: 'muzzle', x: e.x, y: e.y + 24, progress, size: 1.1, tone: 'needle' });
      }
    }
  }
}

/** Puts a fresh stage right before its guardian (dev shortcut and tests). */
export function skipToGuardian(world: CyberWorld) {
  world.stageTimer = GUARDIAN_TIME - GUARDIAN_WARNING;
  world.waveCursor = Infinity;
  world.hazardCursor = Infinity;
  world.intro = 0;
}

