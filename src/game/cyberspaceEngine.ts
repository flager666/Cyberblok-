// Raiden (PC Engine) inspired 3-Stage Vertical Top-Down Shooter + WITEK-OMEGA (ship → mech) boss.
// Pure, deterministic simulation module decoupled from Three.js/React for fast unit testing.

import {
  GUARDIAN_NAMES,
  GUARDIAN_STATS,
  guardianHealth,
  guardianTelegraphs,
  isGuardianKind,
  stepGuardian,
  type GuardianState,
} from './cyberGuardians';

import { hazardStopsBullet, scheduleHazards, stepHazards, type CyberHazard } from './cyberHazards';

export type StageNumber = 1 | 2 | 3;
/** Picked before the flight; `normal` is the fight as it was tuned, the others scale it. */
export type Difficulty = 'easy' | 'normal' | 'hard';
export type WeaponKind = 'vulcan' | 'laser';
export type EnemyKind = 'scout' | 'interceptor' | 'turret' | 'battery' | 'heavy' | 'carrier' | 'cruiser' | 'guardian' | 'hunter';
export type PowerUpKind = 'weapon' | 'missile' | 'bomb' | 'shield' | 'speed' | 'shield_max';

/** Ship speed multiplier while the speed capsule's drive boost is on (lost with the ship). */
export const SPEED_BOOST = 1.15;
/** Base player speed (px/s). */
export const PLAYER_SPEED = 340;
/** Most extra shield segments the shield capsules can add over the starting maximum. */
export const SHIELD_BONUS_MAX = 2;

/** Seconds after a kill within which the next kill keeps the combo going. */
export const COMBO_WINDOW = 2.5;
/** The camera dips behind the ship and returns while the stage's name shows. */
export const STAGE_INTRO_TIME = 2.6;
/** Kills per +0.5 step of the score multiplier, which tops out at COMBO_MAX_MULT. */
export const COMBO_STEP = 4;
export const COMBO_MAX_MULT = 4;

/** Score multiplier for a combo of `combo` chained kills: x1, x1.5, x2 ... x4. */
export function comboMultiplier(combo: number): number {
  return Math.min(COMBO_MAX_MULT, 1 + Math.floor(Math.max(0, combo) / COMBO_STEP) * 0.5);
}

/** Capsules within this distance (px) of the ship fly to it on their own. */
export const MAGNET_RADIUS = 130;

/** Seconds of warning glow before an enemy or WITEK-OMEGA fires. */
export const TELEGRAPH_TIME = 0.4;

/** One-shot visual events for the renderer: bullet impacts and explosions (drained each frame). */
export interface CyberFx {
  /** `stomp`: dust and sparks where the mech's foot (or its whole body, after a leap) hits the deck. */
  kind: 'hit' | 'explosion' | 'big_explosion' | 'stomp';
  x: number;
  y: number;
  /** Impact colour (hex) for hits. */
  color?: number;
}

/**
 * An attack about to happen, for the renderer to warn about: a charging muzzle glow, or the lane a
 * mech dash is about to cross. `progress` runs 0 → 1 as the attack nears.
 */
export type AttackTelegraph =
  | {
      kind: 'muzzle';
      x: number;
      y: number;
      progress: number;
      size: number;
      tone: 'orb' | 'needle' | 'plasma';
    }
  | {
      kind: 'lane';
      /** From the mech's centre to where the dash ends, padded by its body's half-size. */
      x: number;
      y: number;
      x2: number;
      halfWidth: number;
      halfHeight: number;
      progress: number;
    }
  | {
      /** The line a stage-2 hunter is about to dive along, from its nose off the screen. */
      kind: 'dive';
      x: number;
      y: number;
      x2: number;
      y2: number;
      halfWidth: number;
      progress: number;
    }
  | {
      /** Where the leaping mech will come down, and the radius its landing hurts. */
      kind: 'landing';
      x: number;
      y: number;
      radius: number;
      progress: number;
    };
export type ShmupSoundEvent =
  | 'vulcan'
  | 'laser'
  | 'explosion'
  | 'big_explosion'
  | 'powerup'
  | 'bomb'
  | 'hit'
  | 'orb_break'
  | 'warning'
  | 'stage_clear'
  | 'transform'
  | 'dash'
  | 'cannon_charge'
  | 'cannon_fire'
  | 'hazard'
  | 'beam_charge'
  | 'beam_fire'
  | 'stomp';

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
  /** set for enemies that enter from a side and cross the screen diagonally */
  sweepVx?: number;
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
  /** enemies a laser bolt has already gone through (each is hurt once) */
  pierced?: number[];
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

/** WITEK-OMEGA is a battleship in phase 1 and a mech from phase 2 on. */
export type BossForm = 'ship' | 'transforming' | 'mech';
export type BossDashState = 'none' | 'windup' | 'dash';
/** Back-mounted heavy cannon: the red aim line tracks, then locks, then the one-shot beam fires. */
export type BossCannonState = 'idle' | 'tracking' | 'locked' | 'firing';
/**
 * The mech's moves between dashes: it marches at the player stomping the deck (`advance`), jets back
 * (`retreat`), or crouches, leaps and comes down on a marked spot (`leap_*`).
 */
export type BossManeuver = 'none' | 'advance' | 'retreat' | 'leap_crouch' | 'leap_air' | 'leap_land';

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
  form: BossForm;
  transformTimer: number;
  dashState: BossDashState;
  dashTimer: number;
  dashCooldown: number;
  dashFromX: number;
  dashToX: number;
  /** dashes still to do in the current chain (phase 3 chains 2–3) */
  dashChainLeft: number;
  dashCount: number;
  cannonState: BossCannonState;
  cannonTimer: number;
  cannonCooldown: number;
  cannonAimX: number;
  cannonAimY: number;
  maneuver: BossManeuver;
  maneuverTimer: number;
  maneuverFromX: number;
  maneuverFromY: number;
  maneuverToX: number;
  maneuverToY: number;
  /** footfalls so far in the current march */
  stepIndex: number;
  /** position in the phase's move rotation (dash, march, dash, leap …) */
  moveCycle: number;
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

export type WavePattern =
  | 'left'
  | 'right'
  | 'center'
  | 'spread'
  | 'v_formation'
  | 'sweep_left'
  | 'sweep_right';

export interface StageWaveEvent {
  time: number;
  kind: EnemyKind;
  count: number;
  xPattern: WavePattern;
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
  /** a fresh press or tap: cuts the stage intro short */
  skipIntro?: boolean;
}

/** How the flight is going, for the summary at its end. Carried over a „Ponów”. */
export interface CyberRun {
  bestCombo: number;
  shipsLost: number;
  retries: number;
  /** seconds in flight, failed attempts included */
  time: number;
  /** the easiest level used on the way: the record counts there */
  easiest: Difficulty;
}

/** Where „Ponów” restarts after a defeat: the stage (or the boss) and the loadout held on entry. */
export interface CyberCheckpoint {
  stage: StageNumber | 'boss';
  weapon: WeaponKind;
  weaponLevel: number;
  hasMissiles: boolean;
  bombs: number;
  /** Optional so checkpoints saved before these capsules existed still load. */
  speedBoost?: boolean;
  bonusShield?: number;
  /** score on entering the stage, and the flight so far */
  score?: number;
  run?: CyberRun;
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
  speedBoost: boolean;
  combo: number;
  comboMultiplier: number;
  /** 1 right after a kill, falling to 0 as the combo window runs out. */
  comboTimeLeft: number;
  bombActive: boolean;
  bossActive: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: 1 | 2 | 3;
  bossForm: BossForm;
  bossAttackName: string;
  bossCannonState: BossCannonState;
  bossManeuver: BossManeuver;
  /** the stage guardian on the field and its HP, 0..1 */
  guardianName: string | null;
  guardianHp: number;
  /** the stage's number and name are on screen */
  intro: boolean;
  bossLeftAlive: boolean;
  bossRightAlive: boolean;
  goldenSilicon: boolean;
  flagerAegisCharges: number;
  frozen: boolean;
  defeated: boolean;
}

export interface CyberWorld {
  difficulty: Difficulty;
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
    /** Extra segments from shield capsules (already counted in maxShield), kept for the run. */
    bonusShield: number;
    /** +15% speed from the speed capsule, until the ship is lost. */
    speedBoost: boolean;
    invulnTimer: number;
    hitFlash: number;
    /** Seconds the shield is still seen: it lights up only where it stops an enemy shot. */
    shieldFlash: number;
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
  /** the fight that closes stages 1 and 2; null until its warning */
  guardian: GuardianState | null;
  /** firewalls, scrap and beams on the field (cyberHazards.ts) and the next one on the schedule */
  hazards: CyberHazard[];
  hazardCursor: number;
  /** seconds left of the stage intro: the stage clock and all guns wait for it */
  intro: number;
  introsEnabled: boolean;
  /** seconds left of WITEK's interference at the edges of the screen */
  glitch: number;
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
  /** Ids of enemies shot down during the last step (not ones that flew off-screen): drawn as wrecks. */
  pendingKills: number[];
  /** Impacts and explosions since the renderer last drained the list. */
  pendingFx: CyberFx[];
  /** Kills chained within COMBO_WINDOW of each other; a hit on the player breaks it. */
  combo: number;
  comboTimer: number;
  checkpoint: CyberCheckpoint;
  run: CyberRun;
}

export const STAGE_NAMES: Record<StageNumber, string> = {
  1: 'POZIOM 1 · KANAŁY DANYCH CYBERBLOKU',
  2: 'POZIOM 2 · ORBITALNA MAGISTRALA 2025',
  3: 'POZIOM 3 · GŁĘBOKA PRÓŻNIA RDZENIA',
};

export const STAGE_DURATIONS: Record<StageNumber, number> = {
  1: 120,
  2: 120,
  3: 120, // Followed immediately by WITEK-OMEGA
};

/**
 * Per-stage difficulty: enemy HP multiplier, fire-cooldown multiplier (lower = fires more often)
 * and enemy bullet speed multiplier. Stage 1 is already sharper than the old tutorial pace.
 */
export const STAGE_DIFFICULTY: Record<StageNumber, { hp: number; fire: number; speed: number }> = {
  1: { hp: 1.0, fire: 0.8, speed: 1.0 },
  2: { hp: 1.25, fire: 0.68, speed: 1.1 },
  3: { hp: 1.5, fire: 0.58, speed: 1.2 },
};

/**
 * What the chosen difficulty does on top of the stage: enemy and boss HP, the pause between shots,
 * bullet speed, extra shield segments and score. `normal` must stay all ones.
 */
export const DIFFICULTY_TUNING: Record<
  Difficulty,
  { hp: number; fire: number; speed: number; shield: number; score: number }
> = {
  easy: { hp: 0.8, fire: 1.3, speed: 0.88, shield: 1, score: 1 },
  normal: { hp: 1, fire: 1, speed: 1, shield: 0, score: 1 },
  hard: { hp: 1.25, fire: 0.8, speed: 1.1, shield: 0, score: 1.5 },
};

type WaveDef = Omit<StageWaveEvent, 'time'>;

/** One wave every `every` seconds starting at `start`; null leaves a pause for a hazard. */
function waveSeq(start: number, every: number, defs: (WaveDef | null)[]): StageWaveEvent[] {
  return defs.flatMap((d, i) => (d ? [{ ...d, time: Math.round((start + i * every) * 10) / 10 }] : []));
}

function w(kind: EnemyKind, count: number, xPattern: WavePattern, dropKind?: PowerUpKind): WaveDef {
  return dropKind ? { kind, count, xPattern, dropKind } : { kind, count, xPattern };
}

function sortedWaves(...groups: StageWaveEvent[][]): StageWaveEvent[] {
  return groups.flat().sort((a, b) => a.time - b.time);
}

// Weapon capsules are scarce on purpose (slow progression): 1 in stage 1, 1 + missiles in stage 2,
// 2 in stage 3 — catching all of them reaches level 4 with missiles only late in stage 3.
export const STAGE_WAVES: Record<StageNumber, StageWaveEvent[]> = {
  1: sortedWaves(
    waveSeq(2, 3.6, [
      w('scout', 4, 'left'),
      w('scout', 4, 'right'),
      w('scout', 4, 'sweep_left'),
      w('turret', 2, 'spread'),
      w('scout', 5, 'v_formation'),
      w('scout', 4, 'sweep_right'),
      w('heavy', 1, 'center'),
      null,
      w('scout', 5, 'right'),
      w('turret', 3, 'spread'),
    ]),
    [
      { time: 37, kind: 'battery', count: 1, xPattern: 'left' },
      { time: 40, kind: 'carrier', count: 1, xPattern: 'center', dropKind: 'weapon' },
      { time: 72, kind: 'battery', count: 1, xPattern: 'right' },
    ],
    waveSeq(44, 3.6, [
      w('scout', 5, 'v_formation'),
      w('heavy', 2, 'spread'),
      w('scout', 5, 'sweep_left'),
      null,
      w('scout', 5, 'sweep_right'),
      w('interceptor', 3, 'left'),
      w('scout', 7, 'v_formation'),
      w('heavy', 1, 'center'),
      w('turret', 2, 'spread'),
      w('scout', 5, 'left'),
    ]),
    [
      { time: 62, kind: 'carrier', count: 1, xPattern: 'left', dropKind: 'speed' },
      { time: 82, kind: 'carrier', count: 1, xPattern: 'right', dropKind: 'shield' },
    ],
    waveSeq(86, 3.4, [
      w('scout', 5, 'sweep_left'),
      w('scout', 5, 'sweep_right'),
      null,
      w('turret', 3, 'spread'),
      w('interceptor', 5, 'v_formation'),
      w('scout', 7, 'v_formation'),
    ])
  ),
  2: sortedWaves(
    waveSeq(2, 3.4, [
      w('interceptor', 4, 'left'),
      w('interceptor', 4, 'right'),
      w('interceptor', 5, 'sweep_left'),
      w('turret', 3, 'spread'),
      w('heavy', 2, 'spread'),
      w('interceptor', 5, 'v_formation'),
      null,
      w('cruiser', 1, 'center'),
      w('interceptor', 5, 'left'),
      w('turret', 3, 'spread'),
    ]),
    [
      { time: 34, kind: 'battery', count: 1, xPattern: 'right' },
      { time: 38, kind: 'carrier', count: 1, xPattern: 'center', dropKind: 'weapon' },
      { time: 68, kind: 'battery', count: 1, xPattern: 'left' },
    ],
    waveSeq(41, 3.4, [
      w('interceptor', 5, 'sweep_right'),
      w('heavy', 2, 'spread'),
      null,
      w('cruiser', 1, 'left'),
      w('scout', 6, 'sweep_left'),
      w('turret', 4, 'spread'),
      w('interceptor', 5, 'right'),
      w('heavy', 3, 'spread'),
    ]),
    [
      { time: 55, kind: 'carrier', count: 1, xPattern: 'right', dropKind: 'shield_max' },
      { time: 70, kind: 'carrier', count: 1, xPattern: 'left', dropKind: 'missile' },
    ],
    waveSeq(73, 3.2, [
      w('interceptor', 5, 'sweep_left'),
      w('interceptor', 5, 'sweep_right'),
      w('cruiser', 2, 'spread'),
      null,
      w('interceptor', 7, 'v_formation'),
      w('heavy', 3, 'spread'),
      w('scout', 7, 'v_formation'),
      w('interceptor', 5, 'left'),
    ]),
    [{ time: 100, kind: 'carrier', count: 1, xPattern: 'right', dropKind: 'bomb' }]
  ),
  3: sortedWaves(
    waveSeq(2, 3.2, [
      w('interceptor', 5, 'v_formation'),
      w('heavy', 2, 'spread'),
      w('interceptor', 6, 'sweep_left'),
      w('cruiser', 1, 'center'),
      w('interceptor', 6, 'sweep_right'),
      w('turret', 4, 'spread'),
      w('heavy', 3, 'spread'),
      null,
      w('interceptor', 5, 'right'),
      w('cruiser', 2, 'spread'),
    ]),
    [
      { time: 30, kind: 'carrier', count: 1, xPattern: 'center', dropKind: 'weapon' },
      { time: 40, kind: 'battery', count: 1, xPattern: 'left' },
      { time: 86, kind: 'battery', count: 1, xPattern: 'right' },
      { time: 45, kind: 'carrier', count: 1, xPattern: 'right', dropKind: 'speed' },
      { time: 60, kind: 'carrier', count: 1, xPattern: 'left', dropKind: 'shield' },
      { time: 75, kind: 'carrier', count: 1, xPattern: 'center', dropKind: 'shield_max' },
      { time: 88, kind: 'carrier', count: 1, xPattern: 'right', dropKind: 'weapon' },
      { time: 104, kind: 'carrier', count: 1, xPattern: 'center', dropKind: 'bomb' },
    ],
    waveSeq(36, 3.0, [
      w('interceptor', 7, 'v_formation'),
      w('scout', 7, 'sweep_left'),
      w('scout', 7, 'sweep_right'),
      w('heavy', 3, 'spread'),
      w('cruiser', 1, 'left'),
      null,
      w('turret', 4, 'spread'),
      w('interceptor', 6, 'sweep_left'),
      w('interceptor', 6, 'sweep_right'),
      w('heavy', 3, 'spread'),
      w('interceptor', 7, 'v_formation'),
      w('cruiser', 1, 'center'),
      w('turret', 4, 'spread'),
      w('interceptor', 5, 'left'),
      w('interceptor', 5, 'right'),
      null,
      w('cruiser', 2, 'spread'),
      w('interceptor', 7, 'v_formation'),
      w('scout', 7, 'v_formation'),
      w('interceptor', 6, 'sweep_left'),
      null,
      w('cruiser', 2, 'spread'),
      w('heavy', 3, 'spread'),
      w('interceptor', 7, 'v_formation'),
      w('turret', 4, 'spread'),
    ])
  ),
};

const POOL_SIZE = 180;
const PLAYER_HITBOX = 9;

// --- WITEK-OMEGA tuning ---
export const BOSS_MAX_HP = 22000;
const BOSS_TURRET_HP = 2600;
/** Phase 2 (mech) starts at 2/3 HP, phase 3 (mech fury) at 1/3. */
export const BOSS_PHASE2_FRACTION = 2 / 3;
export const BOSS_PHASE3_FRACTION = 1 / 3;
/** The ship takes itself apart and reassembles as the mech while the camera closes in on it. */
export const BOSS_TRANSFORM_TIME = 5.0;
/** Mech dash lanes: the two sides of the arena it crosses between. */
export const MECH_DASH_MARGIN = 110;
/** The mech hovers a little lower than the battleship so it clears the boss bar on screen. */
const MECH_HOVER_OFFSET = 40;
/**
 * The heavy cannon swings about its breech on the mech's right shoulder (left on screen, the mech
 * faces the player); the muzzle sits a barrel's length along the aim from there. Measured where the
 * model's raised mount and barrel show on the deck from the play camera.
 */
export const MECH_CANNON_PIVOT_X = -21;
export const MECH_CANNON_PIVOT_Y = -82;
export const MECH_CANNON_BARREL = 85;
/** How far down the screen a march takes the mech. */
export const MECH_ADVANCE_DEPTH = 150;
/** The leap comes down this far below the hover line, hurting a ship within this radius. */
export const MECH_LEAP_DROP = 60;
export const MECH_LEAP_SPLASH = 100;
export const MECH_RETREAT_TIME = 0.6;
export const MECH_LAND_TIME = 0.35;
/** Where the mech's feet are, for footfall dust (px from its centre). */
/** body box that hurts the player on contact (dashes, marches) */
const MECH_CONTACT = { halfWidth: 84, halfHeight: 100 };
const MECH_FOOT_X = 31;
const MECH_FOOT_Y = 93;
/** Half-width of the heavy cannon beam (player hitbox is added on top). */
export const CANNON_BEAM_HALF_WIDTH = 22;
const CANNON_BEAM_LENGTH = 1400;

interface MechTuning {
  dashCooldown: number;
  dashWindup: number;
  dashTime: number;
  ringCount: number;
  cannonCooldown: number;
  cannonTrack: number;
  cannonLock: number;
  cannonFire: number;
  /** seconds per footfall while marching, and footfalls per march */
  stepInterval: number;
  steps: number;
  /** slow orbs fanned at the player by each footfall */
  stompBullets: number;
  leapCrouch: number;
  leapAir: number;
}

export const MECH_TUNING: Record<2 | 3, MechTuning> = {
  2: {
    dashCooldown: 3.5,
    dashWindup: 0.35,
    dashTime: 0.3,
    ringCount: 16,
    cannonCooldown: 6.0,
    cannonTrack: 1.6,
    cannonLock: 0.5,
    cannonFire: 0.55,
    stepInterval: 0.55,
    steps: 4,
    stompBullets: 7,
    leapCrouch: 0.45,
    leapAir: 0.7,
  },
  3: {
    dashCooldown: 2.6,
    dashWindup: 0.22,
    dashTime: 0.24,
    ringCount: 24,
    cannonCooldown: 4.2,
    cannonTrack: 1.1,
    cannonLock: 0.35,
    cannonFire: 0.55,
    stepInterval: 0.4,
    steps: 4,
    stompBullets: 9,
    leapCrouch: 0.32,
    leapAir: 0.55,
  },
};

/** The mech's move rotation per phase; the first move is always a dash (a chain in phase 3). */
export const MECH_MOVE_ORDER: Record<2 | 3, readonly ('dash' | 'advance' | 'leap')[]> = {
  2: ['dash', 'advance', 'dash', 'leap'],
  3: ['dash', 'leap', 'dash', 'advance'],
};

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
    hp: BOSS_MAX_HP,
    maxHp: BOSS_MAX_HP,
    phase: 1,
    phaseTime: 0,
    patternIndex: 0,
    attackName: 'ZAPORA KLESZCZOWA',
    hitFlash: 0,
    attackTimer: 1.1,
    subBurstTimer: 0,
    subBurstCount: 0,
    spiralAngle: 0,
    feintTimer: 2.0,
    form: 'ship',
    transformTimer: 0,
    dashState: 'none',
    dashTimer: 0,
    dashCooldown: 1.5,
    dashFromX: width / 2,
    dashToX: width / 2,
    dashChainLeft: 0,
    dashCount: 0,
    cannonState: 'idle',
    cannonTimer: 0,
    cannonCooldown: 3.0,
    cannonAimX: width / 2,
    cannonAimY: 600,
    maneuver: 'none',
    maneuverTimer: 0,
    maneuverFromX: width / 2,
    maneuverFromY: 0,
    maneuverToX: width / 2,
    maneuverToY: 0,
    stepIndex: 0,
    moveCycle: 0,
    leftTurret: {
      side: 'left',
      offsetX: -128,
      // the wing cannons sit just behind the emblem on the model (see SHIP_MODEL_SHIFT)
      offsetY: 10,
      hp: BOSS_TURRET_HP,
      maxHp: BOSS_TURRET_HP,
      destroyed: false,
      fireCooldown: 1.1,
      hitFlash: 0,
    },
    rightTurret: {
      side: 'right',
      offsetX: 128,
      offsetY: 10,
      hp: BOSS_TURRET_HP,
      maxHp: BOSS_TURRET_HP,
      destroyed: false,
      fireCooldown: 1.4,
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
    difficulty?: Difficulty;
    /** show each stage's name over a short camera move before it starts */
    intros?: boolean;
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

  const difficulty = options?.difficulty ?? 'normal';
  const maxShield =
    2 +
    DIFFICULTY_TUNING[difficulty].shield + (boughtFirewall ? 1 : 0) + (serverCooled ? 1 : 0) + (biologicalReset ? 1 : 0);
  const startBombs = 3 + (boughtFirewall ? 1 : 0);
  const goldenSilicon = Boolean(options?.goldenSilicon);
  const flagerAegisCharges = options?.flagerGpuAegis ? 1 : 0;

  return {
    difficulty,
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
      bonusShield: 0,
      speedBoost: false,
      invulnTimer: 2.0,
      hitFlash: 0,
      shieldFlash: 0,
      weapon: 'vulcan',
      // Everyone starts with a single forward shot; upgrades come only from capsules.
      weaponLevel: 1,
      hasMissiles: false,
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
    guardian: null,
    hazards: [],
    hazardCursor: 0,
    glitch: 0,
    intro: options?.intros ? STAGE_INTRO_TIME : 0,
    introsEnabled: Boolean(options?.intros),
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
    pendingKills: [],
    pendingFx: [],
    combo: 0,
    comboTimer: 0,
    checkpoint: {
      stage: 1,
      weapon: 'vulcan',
      weaponLevel: 1,
      hasMissiles: false,
      bombs: startBombs,
    },
    run: { bestCombo: 0, shipsLost: 0, retries: 0, time: 0, easiest: difficulty },
  };
}

const DIFFICULTY_ORDER: readonly Difficulty[] = ['easy', 'normal', 'hard'];

function easierOf(a: Difficulty, b: Difficulty): Difficulty {
  return DIFFICULTY_ORDER.indexOf(a) <= DIFFICULTY_ORDER.indexOf(b) ? a : b;
}

/** What „Ponów” restarts with: the stage's loadout and score, but all the losses so far. */
export function retryCheckpoint(world: CyberWorld): CyberCheckpoint {
  return { ...world.checkpoint, run: { ...world.run, retries: world.run.retries + 1 } };
}

/** Stores the current loadout as the „Ponów” checkpoint for the given stage (or the boss). */
export function recordCheckpoint(world: CyberWorld, stage: StageNumber | 'boss') {
  const pl = world.player;
  world.checkpoint = {
    stage,
    weapon: pl.weapon,
    weaponLevel: pl.weaponLevel,
    hasMissiles: pl.hasMissiles,
    bombs: pl.bombs,
    speedBoost: pl.speedBoost,
    bonusShield: pl.bonusShield,
    ...(world.score > 0 ? { score: world.score } : {}),
  };
}

/** Restarts a fresh world at a checkpoint (stage 2/3 or the boss) with that loadout. */
export function applyCheckpoint(world: CyberWorld, cp: CyberCheckpoint) {
  const pl = world.player;
  pl.weapon = cp.weapon;
  pl.weaponLevel = Math.max(1, Math.min(4, Math.round(cp.weaponLevel)));
  pl.hasMissiles = cp.hasMissiles;
  pl.bombs = Math.max(0, Math.min(6, Math.round(cp.bombs)));
  pl.speedBoost = Boolean(cp.speedBoost);
  const bonus = Math.max(0, Math.min(SHIELD_BONUS_MAX, Math.round(cp.bonusShield ?? 0)));
  pl.maxShield += bonus - pl.bonusShield;
  pl.bonusShield = bonus;
  pl.shield = pl.maxShield;
  world.score = Math.max(0, Math.round(cp.score ?? 0));
  if (cp.run) world.run = { ...cp.run, easiest: easierOf(cp.run.easiest, world.difficulty) };
  if (cp.stage === 'boss') {
    advanceToStage(world, 3);
    spawnWitekBoss(world);
  } else if (cp.stage !== 1) {
    advanceToStage(world, cp.stage);
  } else {
    recordCheckpoint(world, 1);
  }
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

export function addScore(world: CyberWorld, points: number) {
  world.score += Math.round(points * DIFFICULTY_TUNING[world.difficulty].score);
}

/**
 * Runs an attack's cooldown at the difficulty's pace. The last TELEGRAPH_TIME always runs in real
 * time, so the warning before the shot is as long on every difficulty.
 */
export function coolDown(world: CyberWorld, timer: number, dt: number): number {
  return timer > TELEGRAPH_TIME ? timer - dt / DIFFICULTY_TUNING[world.difficulty].fire : timer - dt;
}

/** Switches a run to another difficulty: shield segments and the boss's HP follow. */
export function setCyberDifficulty(world: CyberWorld, difficulty: Difficulty) {
  if (difficulty === world.difficulty) return;
  const from = DIFFICULTY_TUNING[world.difficulty];
  const to = DIFFICULTY_TUNING[difficulty];
  world.difficulty = difficulty;
  // Picking the level before take-off is free; later only an easier one counts
  const { run } = world;
  run.easiest = run.time === 0 && run.retries === 0 ? difficulty : easierOf(run.easiest, difficulty);
  const pl = world.player;
  pl.maxShield += to.shield - from.shield;
  pl.shield = Math.max(0, Math.min(pl.maxShield, pl.shield + to.shield - from.shield));
  if (world.boss.active) {
    for (const part of [world.boss, world.boss.leftTurret, world.boss.rightTurret]) {
      part.maxHp = Math.round((part.maxHp * to.hp) / from.hp);
      part.hp = Math.round((part.hp * to.hp) / from.hp);
    }
  }
}

export function advanceToStage(world: CyberWorld, stage: StageNumber) {
  world.stage = stage;
  world.stageTimer = 0;
  world.stageDuration = STAGE_DURATIONS[stage];
  world.waveCursor = 0;
  world.stageTransitionTimer = 0;
  world.guardian = null;
  world.hazards = [];
  world.hazardCursor = 0;
  world.glitch = 0;
  world.intro = world.introsEnabled ? STAGE_INTRO_TIME : 0;
  world.enemies = [];
  world.bullets = world.bullets.filter((b) => b.fromPlayer);
  // Reward shield top-up between stages
  world.player.shield = Math.min(world.player.maxShield, world.player.shield + 1);
  world.statusBanner = `${STAGE_NAMES[stage]}`;
  world.bannerTimer = 4.2;
  recordCheckpoint(world, stage);
}

export function spawnWitekBoss(world: CyberWorld) {
  world.hazards = [];
  world.intro = 0;
  world.stage = 3;
  world.boss = createBossShip(world.width);
  const hpScale = DIFFICULTY_TUNING[world.difficulty].hp;
  for (const part of [world.boss, world.boss.leftTurret, world.boss.rightTurret]) {
    part.maxHp = Math.round(part.maxHp * hpScale);
    part.hp = part.maxHp;
  }
  world.boss.active = true;
  world.boss.entering = true;
  world.warningTimer = 2.6;
  world.statusBanner = 'UWAGA! OKRĘT FLAGOWY WITEK-OMEGA WCHODZI NA ORBITĘ BOJOWĄ!';
  world.bannerTimer = 4.6;
  world.pendingSounds.push('warning');
  recordCheckpoint(world, 'boss');
}

/**
 * Ground units (the tank turret) sit on the scrolling deck, which lies far below the play plane.
 * Seen through the play plane, the deck's parallax makes it move at this fraction of the scroll
 * speed, so a ground unit moving at `scrollSpeed * GROUND_UNIT_SCROLL_FACTOR` stays put on it.
 * The 3D viewport draws ground units at the matching depth (`groundUnitTransform`).
 */
export const GROUND_UNIT_SCROLL_FACTOR = 0.89;
/** The turret's designed crossing speed; its fire rate scales with the real one to keep its shots per pass. */
const TURRET_DESIGN_VY = 95;

/** Tanks and gun batteries stand on the deck instead of flying. */
export function isGroundUnit(kind: EnemyKind): boolean {
  return kind === 'turret' || kind === 'battery';
}

/** Speed of a ground unit (px/s) for the current scroll speed. */
export function groundUnitSpeed(scrollSpeed: number): number {
  return scrollSpeed * GROUND_UNIT_SCROLL_FACTOR;
}

/** Deck scroll speed in px/s: faster in stage 3, fastest during the boss. */
export function cyberScrollSpeed(world: Pick<CyberWorld, 'stage' | 'boss'>): number {
  return world.stage === 3 ? (world.boss.active ? 220 : 185) : 145;
}

function enemyStatsFor(kind: EnemyKind) {
  const statsByKind: Record<EnemyKind, { hp: number; radius: number; vy: number; score: number }> = {
    scout: { hp: 22, radius: 18, vy: 170, score: 150 },
    interceptor: { hp: 34, radius: 19, vy: 220, score: 250 },
    turret: { hp: 60, radius: 22, vy: TURRET_DESIGN_VY, score: 350 },
    battery: { hp: 90, radius: 26, vy: TURRET_DESIGN_VY, score: 500 },
    heavy: { hp: 130, radius: 30, vy: 82, score: 750 },
    carrier: { hp: 44, radius: 24, vy: 112, score: 500 },
    cruiser: { hp: 230, radius: 36, vy: 64, score: 1200 },
    guardian: { ...GUARDIAN_STATS.guardian, vy: 130 },
    hunter: { ...GUARDIAN_STATS.hunter, vy: 130 },
  };
  return statsByKind[kind];
}

export function spawnEnemies(world: CyberWorld, ev: WaveDef) {
  const w = world.width;
  const cfg = enemyStatsFor(ev.kind);
  const diff = STAGE_DIFFICULTY[world.stage];
  const tuning = DIFFICULTY_TUNING[world.difficulty];
  const hp = Math.round(cfg.hp * diff.hp * tuning.hp);

  for (let i = 0; i < ev.count; i++) {
    let x = w / 2;
    let y = -45 - i * 48;
    let vy = cfg.vy;
    let sweepVx: number | undefined;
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
    } else if (ev.xPattern === 'sweep_left' || ev.xPattern === 'sweep_right') {
      // A stream entering from one side and crossing the screen diagonally.
      const fromLeft = ev.xPattern === 'sweep_left';
      x = fromLeft ? -40 - i * 58 : w + 40 + i * 58;
      y = 70 + i * 12;
      sweepVx = (fromLeft ? 1 : -1) * 195;
      vy = 72;
    } else {
      x = w / 2 + (i - (ev.count - 1) / 2) * 84;
    }

    world.enemies.push({
      id: world.nextId++,
      kind: ev.kind,
      x: sweepVx === undefined ? Math.max(55, Math.min(w - 55, x)) : x,
      y,
      vx: sweepVx ?? 0,
      vy,
      radius: cfg.radius,
      hp,
      maxHp: hp,
      age: 0,
      fireCooldown: (0.75 + i * 0.22) * diff.fire * tuning.fire,
      patternPhase: i * 1.1,
      scoreValue: cfg.score,
      hitFlash: 0,
      dropKind: ev.kind === 'carrier' ? ev.dropKind ?? 'weapon' : undefined,
      sweepVx,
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
    if (e.y < 0 || e.y > world.height || e.x < 0 || e.x > world.width) continue;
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

/** Damage a laser bolt deals to the 1st, 2nd and 3rd enemy it goes through; the 3rd stops it. */
export const LASER_PIERCE = [1, 0.75, 0.5];
/** How fast a homing missile can turn (rad/s), and how far off its nose it can still see a target. */
const MISSILE_TURN = 6.5;
const MISSILE_VIEW = Math.cos((110 * Math.PI) / 180);

/** Turns a missile towards the nearest target ahead of it; one that has overshot flies on. */
function steerMissile(world: CyberWorld, m: ShmupBullet, dt: number) {
  const speed = Math.hypot(m.vx, m.vy) || 1;
  let bestX = 0;
  let bestY = 0;
  let bestDist = Infinity;
  const consider = (x: number, y: number) => {
    const dx = x - m.x;
    const dy = y - m.y;
    const d = Math.hypot(dx, dy);
    if (d < 1 || d >= bestDist || (dx * m.vx + dy * m.vy) / (d * speed) < MISSILE_VIEW) return;
    bestDist = d;
    bestX = dx;
    bestY = dy;
  };
  for (const e of world.enemies) {
    if (e.y >= 0 && e.y <= world.height && e.x >= 0 && e.x <= world.width) consider(e.x, e.y);
  }
  if (bestDist === Infinity && world.boss.active && !world.boss.destroyed) {
    consider(world.boss.x, world.boss.y);
  }
  if (bestDist === Infinity) return;
  const heading = Math.atan2(m.vy, m.vx);
  let turn = Math.atan2(bestY, bestX) - heading;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  const next = heading + Math.max(-MISSILE_TURN * dt, Math.min(MISSILE_TURN * dt, turn));
  m.vx = Math.cos(next) * speed;
  m.vy = Math.sin(next) * speed;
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
  addScore(world, clearedCount * 25);

  spawnParticles(world, pl.x, pl.y, 44, '#38bdf8', 140, 440, 4.5);
  spawnParticles(world, pl.x, pl.y, 28, '#f59e0b', 90, 320, 4.0);

  // Heavy AoE damage to all active enemies
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    e.hp -= 160;
    e.hitFlash = 0.2;
    if (e.hp <= 0) {
      destroyEnemy(world, i);
    }
  }

  for (const h of world.hazards) if (h.kind === 'debris' && h.y > -h.radius) h.hp = 0;

  // Heavy damage to WITEK-OMEGA, its turrets — and it cancels a charging heavy cannon
  const b = world.boss;
  if (b.active && !b.destroyed && !b.entering) {
    if (!b.leftTurret.destroyed) {
      b.leftTurret.hp -= b.leftTurret.maxHp * 0.3;
      b.leftTurret.hitFlash = 0.2;
      checkTurretDestroyed(world, b.leftTurret);
    }
    if (!b.rightTurret.destroyed) {
      b.rightTurret.hp -= b.rightTurret.maxHp * 0.3;
      b.rightTurret.hitFlash = 0.2;
      checkTurretDestroyed(world, b.rightTurret);
    }
    if (b.cannonState === 'tracking' || b.cannonState === 'locked') {
      b.cannonState = 'idle';
      b.cannonCooldown = 2.0;
    }
    damageBossCore(world, b.maxHp * 0.025);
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
  addScore(world, cleared * 25);

  spawnParticles(world, pl.x, pl.y, 34, '#22c55e', 110, 340, 4.2);
  spawnParticles(world, pl.x, pl.y, 20, '#f59e0b', 80, 260, 3.6);

  world.statusBanner =
    'ZASILANIE ORGANICZNE AKTYWNE · 100% TARCZ · RESET BRONI · +1 EMP · 0% ŚLADU W SIECI';
  world.bannerTimer = 3.2;
  return true;
}

function destroyEnemy(world: CyberWorld, index: number) {
  const e = world.enemies[index];
  world.combo += 1;
  world.run.bestCombo = Math.max(world.run.bestCombo, world.combo);
  world.comboTimer = COMBO_WINDOW;
  addScore(world, Math.round(e.scoreValue * comboMultiplier(world.combo)));
  const guardian = isGuardianKind(e.kind);
  const isBig = guardian || e.kind === 'heavy' || e.kind === 'cruiser';
  if (guardian) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      world.pendingFx.push({
        kind: 'big_explosion',
        x: e.x + Math.cos(a) * e.radius * 0.7,
        y: e.y + Math.sin(a) * e.radius * 0.7,
      });
    }
  }
  world.pendingFx.push({ kind: isBig ? 'big_explosion' : 'explosion', x: e.x, y: e.y });
  spawnParticles(world, e.x, e.y, isBig ? 28 : 14, '#f97316', 70, isBig ? 280 : 190, isBig ? 4.5 : 3.0);
  spawnParticles(world, e.x, e.y, isBig ? 14 : 6, '#fde047', 40, 150, 2.6);
  world.pendingSounds.push(isBig ? 'big_explosion' : 'explosion');
  world.pendingKills.push(e.id);
  if (isBig) {
    world.trauma = Math.min(1, world.trauma + 0.28);
  }

  if (e.dropKind) {
    world.powerUps.push({
      id: world.nextId++,
      x: Math.max(40, Math.min(world.width - 40, e.x)),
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

function impactColor(kind: ShmupBullet['kind']): number {
  return kind === 'laser' ? 0x7dd3fc : kind === 'missile' ? 0x86efac : 0xfde68a;
}

function checkTurretDestroyed(world: CyberWorld, turret: BossTurret) {
  if (turret.destroyed || turret.hp > 0) return;
  turret.destroyed = true;
  turret.hp = 0;
  addScore(world, 2500);
  world.trauma = Math.min(1, world.trauma + 0.45);
  world.hitstop = 0.05;
  world.pendingSounds.push('big_explosion');
  const tx = world.boss.x + turret.offsetX;
  const ty = world.boss.y + turret.offsetY;
  world.pendingFx.push({ kind: 'big_explosion', x: tx, y: ty });
  spawnParticles(world, tx, ty, 32, '#f97316', 80, 300, 4.6);
  spawnParticles(world, tx, ty, 16, '#38bdf8', 50, 190, 3.2);
  world.statusBanner =
    turret.side === 'left'
      ? 'LEWE DZIAŁO SKRZYDŁOWE WITEK-OMEGA ZNISZCZONE!'
      : 'PRAWE DZIAŁO SKRZYDŁOWE WITEK-OMEGA ZNISZCZONE!';
  world.bannerTimer = 2.6;
}

/** Phase 1 → 2: the battleship stops, sheds its wing cannons and unfolds into a mech. */
function startMechTransform(world: CyberWorld) {
  const b = world.boss;
  b.phase = 2;
  b.form = 'transforming';
  b.transformTimer = BOSS_TRANSFORM_TIME;
  b.phaseTime = 0;
  b.patternIndex = 0;
  b.subBurstCount = 0;
  b.attackTimer = 1.2;
  b.attackName = 'TRANSFORMACJA';
  b.hp = Math.min(b.hp, Math.round(b.maxHp * BOSS_PHASE2_FRACTION));
  for (const turret of [b.leftTurret, b.rightTurret]) {
    if (!turret.destroyed) {
      turret.hp = 0;
      checkTurretDestroyed(world, turret);
    }
  }
  world.trauma = Math.min(1, world.trauma + 0.5);
  world.statusBanner = 'WITEK-OMEGA · FAZA 2: TRANSFORMACJA W MECHA!';
  world.bannerTimer = 3.2;
  world.pendingSounds.push('transform');
  spawnParticles(world, b.x, b.y, 30, '#e879f9', 80, 280, 4.2);
  // The camera closes in on the boss for the show: nothing may hit the ship off screen meanwhile.
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const bul = world.bullets[i];
    if (bul.fromPlayer) continue;
    spawnParticles(world, bul.x, bul.y, 2, '#e879f9', 30, 90, 1.6);
    world.bullets.splice(i, 1);
  }
  world.player.invulnTimer = Math.max(world.player.invulnTimer, BOSS_TRANSFORM_TIME + 0.5);
  resetMechMoves(b);
}

/** Clears the mech's movement state (dash, march, leap) for a fresh start in mech form. */
function resetMechMoves(b: WitekBossShip) {
  b.dashState = 'none';
  b.dashChainLeft = 0;
  b.maneuver = 'none';
  b.maneuverTimer = 0;
  b.stepIndex = 0;
  b.moveCycle = 0;
}

/** Puts the boss straight into its mech form (used by the dev shortcut and checkpoints). */
export function setBossMechPhase(world: CyberWorld, phase: 2 | 3, hpFraction: number) {
  const b = world.boss;
  b.phase = phase;
  b.form = 'mech';
  b.transformTimer = 0;
  b.hp = Math.round(b.maxHp * hpFraction);
  b.leftTurret.destroyed = true;
  b.leftTurret.hp = 0;
  b.rightTurret.destroyed = true;
  b.rightTurret.hp = 0;
  b.phaseTime = 0;
  b.patternIndex = 0;
  b.subBurstCount = 0;
  resetMechMoves(b);
  b.dashCooldown = 1.2;
  b.cannonState = 'idle';
  b.cannonCooldown = phase === 3 ? 2.2 : 2.8;
  b.attackTimer = 1.0;
  b.attackName = phase === 3 ? 'FURIA MECHA' : 'PRZESKOK + PIERŚCIEŃ';
}

function damageBossCore(world: CyberWorld, amount: number) {
  const b = world.boss;
  if (!b.active || b.destroyed) return;
  // Invulnerable while unfolding into the mech
  if (b.form === 'transforming') return;
  // Slightly armored while both turrets are still up
  const mult = b.form === 'ship' && !b.leftTurret.destroyed && !b.rightTurret.destroyed ? 0.8 : 1.0;
  b.hp = Math.max(0, b.hp - amount * mult);
  b.hitFlash = 0.08;

  const hpFrac = b.hp / b.maxHp;
  if (b.phase === 1 && hpFrac <= BOSS_PHASE2_FRACTION) {
    startMechTransform(world);
    return;
  }
  if (b.phase === 2 && hpFrac <= BOSS_PHASE3_FRACTION) {
    b.phase = 3;
    b.phaseTime = 0;
    b.patternIndex = 0;
    b.subBurstCount = 0;
    b.attackTimer = 0.6;
    b.dashCooldown = Math.min(b.dashCooldown, 0.8);
    b.moveCycle = 0;
    b.attackName = 'FURIA MECHA';
    world.trauma = Math.min(1, world.trauma + 0.5);
    world.statusBanner = 'WITEK-OMEGA · FAZA 3: FURIA MECHA — ŁAŃCUCHY PRZESKOKÓW!';
    world.bannerTimer = 3.2;
    world.pendingSounds.push('warning');
    spawnParticles(world, b.x, b.y, 28, '#ef4444', 80, 260, 4.2);
  }

  if (b.hp <= 0) {
    b.destroyed = true;
    b.cannonState = 'idle';
    b.dashState = 'none';
    b.explosionTimer = 0;
    addScore(world, 15000);
    for (const eb of world.bullets) {
      if (!eb.fromPlayer) eb.life = -1;
    }
    world.enemies = [];
    world.frozenClimax = true;
    world.climaxTimer = 0;
    world.trauma = 0.85;
    world.statusBanner = 'WITEK-OMEGA ZNISZCZONY — PRZEJĘCIE RDZENIA!';
    world.bannerTimer = 4.0;
    world.pendingSounds.push('big_explosion');
    world.pendingFx.push({ kind: 'big_explosion', x: b.x, y: b.y });
    spawnParticles(world, b.x, b.y, 60, '#f97316', 100, 380, 5.5);
    spawnParticles(world, b.x, b.y, 35, '#38bdf8', 80, 300, 4.2);
  }
}

/** Loses a ship together with one weapon upgrade (missiles first, then a weapon level). */
function loseShip(world: CyberWorld) {
  const pl = world.player;
  pl.lives -= 1;
  world.run.shipsLost += 1;
  world.pendingFx.push({ kind: 'big_explosion', x: pl.x, y: pl.y });
  spawnParticles(world, pl.x, pl.y, 36, '#f97316', 90, 300, 4.4);
  world.pendingSounds.push('big_explosion');

  if (pl.lives <= 0) {
    pl.lives = 0;
    pl.shield = 0;
    world.defeated = true;
    return;
  }

  if (pl.hasMissiles) {
    pl.hasMissiles = false;
  } else {
    pl.weaponLevel = Math.max(1, pl.weaponLevel - 1);
  }
  pl.speedBoost = false; // the drive boost goes down with the ship; extra shield segments stay
  // Respawn with full shield, invulnerability and cleared nearby enemy bullets
  pl.shield = pl.maxShield;
  pl.invulnTimer = 2.4;
  world.bullets = world.bullets.filter(
    (b) => b.fromPlayer || Math.hypot(b.x - pl.x, b.y - pl.y) > 170
  );
  world.statusBanner = `STATEK STRACONY — POZOSTAŁE STATKI: ${pl.lives}`;
  world.bannerTimer = 2.4;
}

/** How long the shield stays in sight after it stops a shot. */
export const SHIELD_FLASH_TIME = 0.45;

/** Flager's 1080 Ti uplink absorbs the first hit of any kind completely. */
function absorbWithAegis(world: CyberWorld): boolean {
  const pl = world.player;
  if (pl.flagerAegisCharges <= 0) return false;
  pl.flagerAegisCharges -= 1;
  pl.invulnTimer = 1.6;
  pl.hitFlash = 0.12;
  world.hitstop = 0.04;
  world.trauma = Math.min(1, world.trauma + 0.22);
  world.pendingSounds.push('powerup');
  spawnParticles(world, pl.x, pl.y, 26, '#facc15', 85, 240, 3.8);
  spawnParticles(world, pl.x, pl.y, 14, '#38bdf8', 70, 200, 3.2);
  world.statusBanner = 'FLAGER (1080 Ti UPLINK): „Tarcza trzyma! Pierwszy atak pochłonięty!”';
  world.bannerTimer = 3.2;
  return true;
}

/**
 * A regular hit. While the shield holds it only costs one shield segment (the weapon is safe);
 * a hit with no shield left costs a ship and one weapon upgrade.
 */
function breakCombo(world: CyberWorld) {
  world.combo = 0;
  world.comboTimer = 0;
}

export function damagePlayer(world: CyberWorld) {
  const pl = world.player;
  if (pl.invulnTimer > 0) return;
  if (absorbWithAegis(world)) return;
  breakCombo(world);

  world.hitstop = 0.055;
  world.trauma = Math.min(1, world.trauma + 0.5);
  pl.hitFlash = 0.2;
  world.pendingSounds.push('hit');

  if (pl.shield > 0) {
    pl.shield -= 1;
    pl.invulnTimer = 1.25;
    spawnParticles(world, pl.x, pl.y, 18, '#38bdf8', 70, 220, 3.4);
    return;
  }
  loseShip(world);
}

/** The heavy cannon's one-shot: destroys the ship whatever the shield. Returns true if it hit. */
export function destroyPlayerShip(world: CyberWorld): boolean {
  const pl = world.player;
  if (pl.invulnTimer > 0 || world.defeated) return false;
  if (absorbWithAegis(world)) return true;
  breakCombo(world);
  world.hitstop = 0.08;
  world.trauma = Math.min(1, world.trauma + 0.8);
  pl.hitFlash = 0.25;
  world.pendingSounds.push('hit');
  loseShip(world);
  return true;
}

function collectPowerUp(world: CyberWorld, pu: ShmupPowerUp) {
  const pl = world.player;
  addScore(world, 500);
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
    world.statusBanner = 'ZAINSTALOWANO RAKIETY SAMONAPROWADZAJĄCE!';
    world.bannerTimer = 2.4;
  } else if (pu.kind === 'bomb') {
    pl.bombs = Math.min(6, pl.bombs + 1);
    world.statusBanner = `+1 BOMBA EMP [X / SHIFT] (RAZEM: ${pl.bombs})`;
    world.bannerTimer = 2.2;
  } else if (pu.kind === 'shield') {
    pl.shield = pl.maxShield;
    world.statusBanner = 'TARCZE STATKU FAGATKA-01 ZREGENEROWANE!';
    world.bannerTimer = 2.2;
  } else if (pu.kind === 'speed') {
    if (pl.speedBoost) {
      addScore(world, 500);
      world.statusBanner = 'NAPĘD JUŻ NA MAKSIMUM — +500 PKT';
    } else {
      pl.speedBoost = true;
      world.statusBanner = 'NAPĘD PODKRĘCONY: +15% PRĘDKOŚCI (DO UTRATY STATKU)';
    }
    world.bannerTimer = 2.4;
  } else if (pu.kind === 'shield_max') {
    if (pl.bonusShield < SHIELD_BONUS_MAX) {
      pl.bonusShield += 1;
      pl.maxShield += 1;
      pl.shield = pl.maxShield;
      world.statusBanner = `TARCZA +1 SEGMENT — RAZEM ${pl.maxShield}`;
    } else {
      pl.shield = pl.maxShield;
      world.statusBanner = 'TARCZA NA LIMICIE — ZREGENEROWANA!';
    }
    world.bannerTimer = 2.4;
  }
}

// ---------------------------------------------------------------------------------------------
// WITEK-OMEGA helpers
// ---------------------------------------------------------------------------------------------

/** Which enemy shots can be shot down: the orange balls. The dark violet ones have to be dodged. */
export function canShootDown(kind: ShmupBullet['kind']): boolean {
  return kind === 'enemy_orb';
}

/**
 * Orange balls come this much more often than they did when nothing could be shot down: it makes up
 * for the ones the player breaks (measured with a simulated player on all three difficulties).
 */
export const ORB_PACE = 0.75;

/**
 * Player shots meeting orange balls during this step. Both are followed along the whole step, so a
 * fast shot cannot jump over a ball at a low frame rate. A Vulcan round or a missile is spent on
 * the first ball in its way; the laser goes on at full strength. Worth no points and no combo.
 */
function shootDownOrbs(world: CyberWorld, dt: number) {
  const orbs = world.bullets.filter((b) => !b.fromPlayer && canShootDown(b.kind));
  if (orbs.length === 0) return;
  const gone = new Set<ShmupBullet>();
  for (const shot of world.bullets) {
    if (!shot.fromPlayer) continue;
    let first: ShmupBullet | null = null;
    let firstAt = Infinity;
    for (const orb of orbs) {
      if (gone.has(orb)) continue;
      const rx = orb.x - shot.x;
      const ry = orb.y - shot.y;
      const vx = (shot.vx - orb.vx) * dt;
      const vy = (shot.vy - orb.vy) * dt;
      const at = Math.max(0, Math.min(1, (rx * vx + ry * vy) / (vx * vx + vy * vy || 1)));
      if (Math.hypot(rx - vx * at, ry - vy * at) >= shot.radius + orb.radius) continue;
      if (shot.kind === 'laser') {
        gone.add(orb);
      } else if (at < firstAt) {
        first = orb;
        firstAt = at;
      }
    }
    if (first) {
      gone.add(first);
      gone.add(shot);
    }
  }
  if (gone.size === 0) return;
  for (const b of gone) {
    if (b.fromPlayer) continue;
    world.pendingFx.push({ kind: 'hit', x: b.x, y: b.y, color: 0xfb923c });
    spawnParticles(world, b.x, b.y, 3, '#ff9d3c', 50, 130, 1.8);
  }
  world.pendingSounds.push('orb_break');
  world.bullets = world.bullets.filter((b) => !gone.has(b));
}

export function pushEnemyBullet(
  world: CyberWorld,
  x: number,
  y: number,
  angle: number,
  speed: number,
  kind: 'enemy_orb' | 'enemy_needle' | 'boss_plasma',
  radius: number,
  life = 4.8
) {
  speed *= DIFFICULTY_TUNING[world.difficulty].speed;
  world.bullets.push({
    id: world.nextId++,
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius,
    damage: 1,
    fromPlayer: false,
    kind,
    life,
  });
}

const ENEMY_MUZZLE: Partial<Record<EnemyKind, { dy: number; size: number; tone: 'orb' | 'needle' | 'plasma' }>> = {
  scout: { dy: 12, size: 0.8, tone: 'orb' },
  turret: { dy: 12, size: 0.9, tone: 'orb' },
  battery: { dy: 14, size: 1.1, tone: 'plasma' },
  interceptor: { dy: 12, size: 0.8, tone: 'needle' },
  heavy: { dy: 18, size: 1.15, tone: 'orb' },
  cruiser: { dy: 24, size: 1.3, tone: 'plasma' },
};

/** True where an enemy is allowed to fire (same rule as the firing logic in stepCyberWorld). */
function enemyCanFire(world: CyberWorld, e: ShmupEnemy): boolean {
  return (
    e.kind !== 'carrier' && e.x > 10 && e.x < world.width - 10 && e.y > 24 && e.y < world.height - 170
  );
}

/**
 * Attacks that are about to land, for the renderer to telegraph: enemy and WITEK-OMEGA muzzles in
 * their last TELEGRAPH_TIME before firing, and the lane a mech dash is winding up to cross.
 */
export function getAttackTelegraphs(world: CyberWorld): AttackTelegraph[] {
  const out: AttackTelegraph[] = [];
  if (world.defeated || world.frozenClimax) return out;
  const charge = (cooldown: number) => 1 - Math.max(0, cooldown) / TELEGRAPH_TIME;

  for (const e of world.enemies) {
    const m = ENEMY_MUZZLE[e.kind];
    if (!m || !enemyCanFire(world, e) || e.fireCooldown > TELEGRAPH_TIME) continue;
    out.push({ kind: 'muzzle', x: e.x, y: e.y + m.dy, progress: charge(e.fireCooldown), size: m.size, tone: m.tone });
  }

  guardianTelegraphs(world, out);

  const b = world.boss;
  if (!b.active || b.destroyed || b.entering) return out;
  if (b.form === 'ship') {
    for (const turret of [b.leftTurret, b.rightTurret]) {
      if (turret.destroyed || turret.fireCooldown > TELEGRAPH_TIME) continue;
      out.push({
        kind: 'muzzle',
        x: b.x + turret.offsetX,
        y: b.y + turret.offsetY + 14,
        progress: charge(turret.fireCooldown),
        size: 1.0,
        tone: 'orb',
      });
    }
    if (b.subBurstCount === 0 && b.attackTimer <= TELEGRAPH_TIME) {
      const progress = charge(b.attackTimer);
      if (b.patternIndex % 2 === 0) {
        // Aimed plasma bursts from the core
        out.push({ kind: 'muzzle', x: b.x, y: b.y + 42, progress, size: 1.7, tone: 'plasma' });
      } else {
        // Curtain wall: the whole row of emitters lights up (the gap is chosen when it fires)
        const cols = 10;
        for (let c = 0; c < cols; c++) {
          const x = 95 + (c / (cols - 1)) * (world.width - 190);
          out.push({ kind: 'muzzle', x, y: b.y + 46, progress, size: 0.75, tone: 'plasma' });
        }
      }
    }
  } else if (b.form === 'mech' && b.dashState === 'windup') {
    const windup = MECH_TUNING[b.phase === 3 ? 3 : 2].dashWindup;
    out.push({
      kind: 'lane',
      x: b.x,
      y: b.y,
      x2: b.dashToX,
      // the mech's contact box (see the dash collision check)
      halfWidth: MECH_CONTACT.halfWidth,
      halfHeight: MECH_CONTACT.halfHeight,
      progress: 1 - Math.max(0, b.dashTimer) / windup,
    });
  } else if (b.form === 'mech' && (b.maneuver === 'leap_crouch' || b.maneuver === 'leap_air')) {
    // the marker shrinks onto the landing spot over the whole crouch + flight
    const t = MECH_TUNING[b.phase === 3 ? 3 : 2];
    const total = t.leapCrouch + t.leapAir;
    const left = b.maneuver === 'leap_crouch' ? b.maneuverTimer + t.leapAir : b.maneuverTimer;
    out.push({
      kind: 'landing',
      x: b.maneuverToX,
      y: b.maneuverToY,
      radius: MECH_LEAP_SPLASH,
      progress: Math.max(0, Math.min(1, 1 - left / total)),
    });
  }
  return out;
}

/** Breech of the shoulder cannon, the point it swings about (world units). */
export function getBossCannonPivot(world: CyberWorld): { x: number; y: number } {
  const b = world.boss;
  return { x: b.x + MECH_CANNON_PIVOT_X, y: b.y + MECH_CANNON_PIVOT_Y };
}

/**
 * Muzzle of the shoulder cannon (world units): a barrel's length from the breech towards the aim
 * point, so the beam always leaves the end of the barrel the renderer swings the same way.
 */
export function getBossCannonOrigin(world: CyberWorld): { x: number; y: number } {
  const b = world.boss;
  const p = getBossCannonPivot(world);
  let dx = b.cannonAimX - p.x;
  let dy = b.cannonAimY - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-3) {
    dx = 0;
    dy = 1;
  } else {
    dx /= d;
    dy /= d;
  }
  return { x: p.x + dx * MECH_CANNON_BARREL, y: p.y + dy * MECH_CANNON_BARREL };
}

export interface BossCannonLine {
  state: BossCannonState;
  x0: number;
  y0: number;
  /** unit direction */
  dx: number;
  dy: number;
  length: number;
  halfWidth: number;
  /** 0..1 progress through the current cannon state */
  progress: number;
}

/** The red aim line / beam of the heavy cannon, or null while it is idle. */
export function getBossCannonLine(world: CyberWorld): BossCannonLine | null {
  const b = world.boss;
  if (!b.active || b.destroyed || b.form !== 'mech' || b.cannonState === 'idle') return null;
  const o = getBossCannonOrigin(world);
  const p = getBossCannonPivot(world);
  // the direction runs breech → muzzle, i.e. along the barrel
  let dx = o.x - p.x;
  let dy = o.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  dx /= d;
  dy /= d;
  const t = MECH_TUNING[b.phase === 3 ? 3 : 2];
  const total =
    b.cannonState === 'tracking' ? t.cannonTrack : b.cannonState === 'locked' ? t.cannonLock : t.cannonFire;
  return {
    state: b.cannonState,
    x0: o.x,
    y0: o.y,
    dx,
    dy,
    length: CANNON_BEAM_LENGTH,
    halfWidth: CANNON_BEAM_HALF_WIDTH,
    progress: Math.max(0, Math.min(1, 1 - b.cannonTimer / total)),
  };
}

/** True when a point lies inside the beam corridor (in front of the muzzle). */
export function isPointInCannonBeam(line: BossCannonLine, px: number, py: number, pad = 0): boolean {
  const rx = px - line.x0;
  const ry = py - line.y0;
  const along = rx * line.dx + ry * line.dy;
  if (along < 0 || along > line.length) return false;
  const perp = Math.abs(rx * line.dy - ry * line.dx);
  return perp <= line.halfWidth + pad;
}

function emitBossRing(world: CyberWorld, count: number, twoSpeeds: boolean) {
  const b = world.boss;
  b.spiralAngle += 0.37;
  for (let s = 0; s < count; s++) {
    const a = b.spiralAngle + (s / count) * Math.PI * 2;
    const fast = twoSpeeds && s % 2 === 1;
    pushEnemyBullet(
      world,
      b.x,
      b.y + 30,
      a,
      fast ? 270 : 200,
      fast ? 'enemy_needle' : 'boss_plasma',
      fast ? 5.8 : 7.2
    );
  }
  spawnParticles(world, b.x, b.y + 30, 16, '#f97316', 80, 240, 3.6);
}

function updateBossShipPhase(world: CyberWorld, dt: number) {
  const b = world.boss;
  const pl = world.player;

  // Variable pendulum with sudden braking feints & vertical surge
  b.feintTimer -= dt;
  if (b.feintTimer <= 0) {
    const towardPlayer = pl.x >= b.x ? 1 : -1;
    const feintFlip = (b.patternIndex % 2 === 0 ? 1 : -1) * towardPlayer;
    b.vx = feintFlip * (115 + (b.patternIndex % 3) * 24);
    b.feintTimer = 1.5 + (b.patternIndex % 3) * 0.4;
  }
  const surge = 1 + 0.48 * Math.sin(b.phaseTime * 3.1);
  b.x += b.vx * surge * dt;
  const desiredY = b.targetY + Math.sin(b.phaseTime * 2.3) * 24;
  b.vy = (desiredY - b.y) * 4.5;
  b.y += b.vy * dt;
  if (b.x > world.width - 175) {
    b.x = world.width - 175;
    b.vx = -Math.abs(b.vx);
  } else if (b.x < 175) {
    b.x = 175;
    b.vx = Math.abs(b.vx);
  }

  // Wing cannons: predictive 2-orb pincer shells
  for (const turret of [b.leftTurret, b.rightTurret]) {
    if (turret.destroyed) continue;
    turret.fireCooldown = coolDown(world, turret.fireCooldown, dt);
    if (turret.fireCooldown <= 0) {
      const tx = b.x + turret.offsetX;
      const ty = b.y + turret.offsetY;
      const aimX = Math.max(40, Math.min(world.width - 40, pl.x + pl.vx * 0.3));
      const aimY = pl.y + pl.vy * 0.2;
      const a = Math.atan2(aimY - ty, aimX - tx);
      for (const spread of [-0.14, 0, 0.14]) {
        pushEnemyBullet(world, tx, ty + 14, a + spread, 250, 'enemy_orb', 6.5, 4.5);
      }
      turret.fireCooldown = 1.6 * ORB_PACE;
    }
  }

  // Staggered aimed plasma waves
  if (b.subBurstCount > 0) {
    b.subBurstTimer -= dt;
    if (b.subBurstTimer <= 0) {
      b.subBurstCount -= 1;
      b.subBurstTimer = 0.22;
      const spokes = b.subBurstCount % 2 === 0 ? 6 : 5;
      const baseAim = Math.atan2(pl.y - (b.y + 40), pl.x - b.x);
      for (let s = 0; s < spokes; s++) {
        pushEnemyBullet(world, b.x, b.y + 42, baseAim + (s - (spokes - 1) / 2) * 0.21, 230, 'boss_plasma', 7);
      }
    }
  }

  b.attackTimer = coolDown(world, b.attackTimer, dt);
  if (b.attackTimer <= 0) {
    const pat = b.patternIndex;
    b.patternIndex += 1;
    if (pat % 2 === 0) {
      b.attackName = 'ZAPORA KLESZCZOWA';
      b.subBurstCount = 3;
      b.subBurstTimer = 0.01;
      b.attackTimer = 1.75;
    } else {
      // 10-orb curtain wall with a safe 2-column gap away from the player's column
      b.attackName = 'FALA ZAPOROWA Z LUKĄ';
      const totalCols = 10;
      const playerCol = Math.floor(((pl.x - 90) / (world.width - 180)) * totalCols);
      const gapCol = ((playerCol + 4) % (totalCols - 2)) + 1;
      for (let c = 0; c < totalCols; c++) {
        if (c === gapCol || c === gapCol + 1) continue;
        const bx = 95 + (c / (totalCols - 1)) * (world.width - 190);
        world.bullets.push({
          id: world.nextId++,
          x: bx,
          y: b.y + 46,
          vx: (bx - b.x) * 0.18,
          vy: 225 * DIFFICULTY_TUNING[world.difficulty].speed,
          radius: 7.2,
          damage: 1,
          fromPlayer: false,
          kind: 'boss_plasma',
          life: 4.8,
        });
      }
      b.attackTimer = 1.5;
    }
  }

  if (Math.abs(pl.x - b.x) < 130 && Math.abs(pl.y - b.y) < 58) {
    damagePlayer(world);
  }
}

function updateBossTransform(world: CyberWorld, dt: number) {
  const b = world.boss;
  b.transformTimer -= dt;
  b.vx = (world.width / 2 - b.x) * 3.2;
  b.x += b.vx * dt;
  b.vy = (b.targetY - b.y) * 3.2;
  b.y += b.vy * dt;
  b.explosionTimer += dt;
  if (b.explosionTimer >= 0.3) {
    b.explosionTimer = 0;
    spawnParticles(world, b.x + (Math.random() - 0.5) * 160, b.y + (Math.random() - 0.5) * 60, 10, '#e879f9', 60, 200, 3.4);
  }
  if (b.transformTimer <= 0) {
    b.transformTimer = 0;
    b.form = 'mech';
    b.phaseTime = 0;
    resetMechMoves(b);
    b.dashCooldown = 1.2;
    b.cannonState = 'idle';
    b.cannonCooldown = 2.8;
    b.attackTimer = 1.4;
    b.attackName = 'PRZESKOK + PIERŚCIEŃ';
    world.trauma = Math.min(1, world.trauma + 0.4);
    spawnParticles(world, b.x, b.y, 34, '#f97316', 90, 320, 4.6);
  }
}

function updateBossMechPhase(world: CyberWorld, dt: number) {
  const b = world.boss;
  const pl = world.player;
  const fury = b.phase === 3;
  const t = MECH_TUNING[fury ? 3 : 2];
  const leftX = MECH_DASH_MARGIN;
  const rightX = world.width - MECH_DASH_MARGIN;

  const hoverY = b.targetY + MECH_HOVER_OFFSET;

  // --- Movement: hover / march / leap / dash windup / dash ---
  if (b.dashState === 'none' && b.maneuver !== 'none') {
    updateMechManeuver(world, dt, t, fury, hoverY, leftX, rightX);
  } else if (b.dashState === 'none') {
    const hoverVx = Math.sin(b.phaseTime * (fury ? 1.6 : 0.9)) * (fury ? 85 : 55);
    b.vx = hoverVx;
    b.x = Math.max(leftX, Math.min(rightX, b.x + b.vx * dt));
    // the mech stands on the deck: a slow drift up and down the screen, walked back at a stepping
    // pace after a march or a leap rather than slid
    const desiredY = hoverY + Math.sin(b.phaseTime * 0.8) * 10;
    b.vy = Math.max(-110, Math.min(110, (desiredY - b.y) * 4.2));
    b.y += b.vy * dt;

    b.dashCooldown = coolDown(world, b.dashCooldown, dt);
    const chaining = b.dashChainLeft > 0;
    if (b.cannonState === 'idle' && (b.dashCooldown <= 0 || chaining)) {
      const order = MECH_MOVE_ORDER[fury ? 3 : 2];
      const move = chaining ? 'dash' : order[b.moveCycle % order.length];
      if (!chaining) b.moveCycle += 1;
      if (move === 'advance') {
        b.maneuver = 'advance';
        b.maneuverTimer = t.steps * t.stepInterval;
        b.maneuverFromX = b.x;
        b.maneuverFromY = b.y;
        b.maneuverToY = hoverY + MECH_ADVANCE_DEPTH;
        b.stepIndex = 0;
        b.attackName = fury ? 'FURIA: NATARCIE' : 'NATARCIE';
      } else if (move === 'leap') {
        b.maneuver = 'leap_crouch';
        b.maneuverTimer = t.leapCrouch;
        b.maneuverToX = Math.max(leftX, Math.min(rightX, pl.x));
        b.maneuverToY = hoverY + MECH_LEAP_DROP;
        b.attackName = fury ? 'FURIA: SKOK' : 'SKOK MIAŻDŻĄCY';
      } else {
        if (!chaining) {
          // Phase 3 chains 2–3 dashes in a row
          b.dashChainLeft = fury ? 2 + (b.dashCount % 2) : 1;
        }
        b.dashState = 'windup';
        b.dashTimer = t.dashWindup;
        b.dashFromX = b.x;
        b.dashToX = b.x < world.width / 2 ? rightX : leftX;
        b.attackName = fury ? 'FURIA: ŁAŃCUCH PRZESKOKÓW' : 'PRZESKOK + PIERŚCIEŃ';
      }
    }
  } else if (b.dashState === 'windup') {
    b.dashTimer -= dt;
    // crouch back slightly before launching
    b.vx = 0;
    b.vy = (b.targetY + MECH_HOVER_OFFSET - 14 - b.y) * 8;
    b.y += b.vy * dt;
    if (b.dashTimer <= 0) {
      b.dashState = 'dash';
      b.dashTimer = t.dashTime;
      b.dashFromX = b.x;
      world.pendingSounds.push('dash');
      world.trauma = Math.min(1, world.trauma + 0.18);
    }
  } else {
    b.dashTimer -= dt;
    const k = Math.max(0, Math.min(1, 1 - Math.max(0, b.dashTimer) / t.dashTime));
    const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const nextX = b.dashFromX + (b.dashToX - b.dashFromX) * eased;
    b.vx = (nextX - b.x) / Math.max(dt, 1e-4);
    b.x = nextX;
    b.vy = (b.targetY + MECH_HOVER_OFFSET - b.y) * 6;
    b.y += b.vy * dt;
    if (b.dashTimer <= 0) {
      b.x = b.dashToX;
      b.vx = 0;
      b.dashState = 'none';
      b.dashCount += 1;
      b.dashChainLeft = Math.max(0, b.dashChainLeft - 1);
      emitBossRing(world, t.ringCount, fury);
      if (b.dashChainLeft > 0) {
        b.dashCooldown = 0;
      } else {
        b.dashCooldown = t.dashCooldown;
      }
    }
  }

  // --- Heavy back cannon: track → lock → one-shot beam ---
  if (b.cannonState === 'idle') {
    b.cannonCooldown = coolDown(world, b.cannonCooldown, dt);
    if (b.cannonCooldown <= 0 && b.dashState === 'none' && b.dashChainLeft === 0 && b.maneuver === 'none') {
      b.cannonState = 'tracking';
      b.cannonTimer = t.cannonTrack;
      b.cannonAimX = pl.x;
      b.cannonAimY = pl.y;
      b.attackName = 'CIĘŻKIE DZIAŁO';
      world.pendingSounds.push('cannon_charge');
    }
  } else if (b.cannonState === 'tracking') {
    // The line follows the player with a slight lag
    const follow = Math.min(1, dt * (fury ? 7 : 5));
    b.cannonAimX += (pl.x - b.cannonAimX) * follow;
    b.cannonAimY += (pl.y - b.cannonAimY) * follow;
    b.cannonTimer -= dt;
    if (b.cannonTimer <= 0) {
      b.cannonState = 'locked';
      b.cannonTimer = t.cannonLock;
      world.pendingSounds.push('warning');
    }
  } else if (b.cannonState === 'locked') {
    b.cannonTimer -= dt;
    if (b.cannonTimer <= 0) {
      b.cannonState = 'firing';
      b.cannonTimer = t.cannonFire;
      world.trauma = Math.min(1, world.trauma + 0.55);
      world.pendingSounds.push('cannon_fire');
      const o = getBossCannonOrigin(world);
      spawnParticles(world, o.x, o.y, 22, '#ef4444', 90, 300, 4.4);
    }
  } else {
    const line = getBossCannonLine(world);
    if (line && isPointInCannonBeam(line, pl.x, pl.y, PLAYER_HITBOX)) {
      destroyPlayerShip(world);
    }
    b.cannonTimer -= dt;
    if (b.cannonTimer <= 0) {
      b.cannonState = 'idle';
      b.cannonCooldown = t.cannonCooldown;
    }
  }

  // --- Light attacks between dashes: aimed needles (phase 2) / spinning spirals (phase 3) ---
  if (b.subBurstCount > 0) {
    b.subBurstTimer -= dt;
    if (b.subBurstTimer <= 0) {
      b.subBurstCount -= 1;
      b.subBurstTimer = 0.15;
      b.spiralAngle += 0.48;
      const spokes = 8;
      const isNeedleWave = b.subBurstCount % 2 === 1;
      for (let s = 0; s < spokes; s++) {
        pushEnemyBullet(
          world,
          b.x,
          b.y + 36,
          b.spiralAngle + (s / spokes) * Math.PI * 2,
          isNeedleWave ? 275 : 225,
          isNeedleWave ? 'enemy_needle' : 'boss_plasma',
          isNeedleWave ? 5.8 : 7.2
        );
      }
    }
  }
  b.attackTimer = coolDown(world, b.attackTimer, dt);
  // the march and the leap are attacks of their own: no needles on top of them
  if (b.attackTimer <= 0 && b.dashState === 'none' && b.maneuver === 'none' && b.cannonState !== 'firing') {
    if (fury) {
      b.subBurstCount = 4;
      b.subBurstTimer = 0.01;
      b.attackTimer = 1.6;
    } else {
      const aim = Math.atan2(pl.y - (b.y + 36), pl.x - b.x);
      for (const spread of [-0.16, 0, 0.16]) {
        pushEnemyBullet(world, b.x, b.y + 36, aim + spread, 285, 'enemy_needle', 5.8, 4.5);
      }
      b.attackTimer = 1.5;
    }
  }

  // Mech body is narrower and taller than the battleship (and out of reach mid-leap)
  if (
    b.maneuver !== 'leap_air' &&
    Math.abs(pl.x - b.x) < MECH_CONTACT.halfWidth &&
    Math.abs(pl.y - b.y) < MECH_CONTACT.halfHeight
  ) {
    damagePlayer(world);
  }
}

/** One footfall of the march: the deck shakes and slow orbs fan out at the player. */
function mechStomp(world: CyberWorld, t: MechTuning) {
  const b = world.boss;
  const pl = world.player;
  const side = b.stepIndex % 2 === 0 ? -1 : 1;
  const fx = b.x + side * MECH_FOOT_X;
  const fy = b.y + MECH_FOOT_Y;
  b.stepIndex += 1;
  world.trauma = Math.min(1, world.trauma + 0.14);
  world.pendingSounds.push('stomp');
  world.pendingFx.push({ kind: 'stomp', x: fx, y: fy });
  spawnParticles(world, fx, fy, 8, '#fb923c', 40, 150, 2.6);
  const aim = Math.atan2(pl.y - fy, pl.x - fx);
  const n = t.stompBullets;
  for (let s = 0; s < n; s++) {
    const spread = n > 1 ? (s / (n - 1) - 0.5) * 1.1 : 0;
    pushEnemyBullet(world, fx, fy, aim + spread, 165, 'enemy_orb', 6.5, 5.5);
  }
}

/** The march (with its jet back up), and the crouch → leap → landing. */
function updateMechManeuver(
  world: CyberWorld,
  dt: number,
  t: MechTuning,
  fury: boolean,
  hoverY: number,
  leftX: number,
  rightX: number
) {
  const b = world.boss;
  const pl = world.player;
  b.maneuverTimer -= dt;
  const done = b.maneuverTimer <= 0;

  if (b.maneuver === 'advance') {
    const total = t.steps * t.stepInterval;
    const k = Math.min(1, 1 - Math.max(0, b.maneuverTimer) / total);
    // closes in on the player's column while marching down the screen
    b.vx = Math.max(-70, Math.min(70, (pl.x - b.x) * 0.9));
    b.x = Math.max(leftX, Math.min(rightX, b.x + b.vx * dt));
    const nextY = b.maneuverFromY + (b.maneuverToY - b.maneuverFromY) * k;
    b.vy = (nextY - b.y) / Math.max(dt, 1e-4);
    b.y = nextY;
    // a footfall at the end of every step
    while (b.stepIndex < t.steps && k >= (b.stepIndex + 1) / t.steps - 1e-6) {
      mechStomp(world, t);
    }
    if (done) {
      b.maneuver = 'retreat';
      b.maneuverTimer = MECH_RETREAT_TIME;
      b.maneuverFromY = b.y;
      b.maneuverToY = hoverY;
    }
  } else if (b.maneuver === 'retreat') {
    const k = Math.min(1, 1 - Math.max(0, b.maneuverTimer) / MECH_RETREAT_TIME);
    const eased = 1 - (1 - k) * (1 - k);
    const nextY = b.maneuverFromY + (b.maneuverToY - b.maneuverFromY) * eased;
    b.vx = 0;
    b.vy = (nextY - b.y) / Math.max(dt, 1e-4);
    b.y = nextY;
    if (done) {
      b.maneuver = 'none';
      b.dashCooldown = t.dashCooldown;
    }
  } else if (b.maneuver === 'leap_crouch') {
    b.vx = 0;
    b.vy = (hoverY - 10 - b.y) * 8;
    b.y += b.vy * dt;
    if (done) {
      b.maneuver = 'leap_air';
      b.maneuverTimer = t.leapAir;
      b.maneuverFromX = b.x;
      b.maneuverFromY = b.y;
      world.pendingSounds.push('dash');
    }
  } else if (b.maneuver === 'leap_air') {
    const k = Math.min(1, 1 - Math.max(0, b.maneuverTimer) / t.leapAir);
    const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const nextX = b.maneuverFromX + (b.maneuverToX - b.maneuverFromX) * eased;
    const nextY = b.maneuverFromY + (b.maneuverToY - b.maneuverFromY) * eased;
    b.vx = (nextX - b.x) / Math.max(dt, 1e-4);
    b.vy = (nextY - b.y) / Math.max(dt, 1e-4);
    b.x = nextX;
    b.y = nextY;
    if (done) {
      b.x = b.maneuverToX;
      b.y = b.maneuverToY;
      b.vx = 0;
      b.vy = 0;
      b.maneuver = 'leap_land';
      b.maneuverTimer = MECH_LAND_TIME;
      world.trauma = Math.min(1, world.trauma + 0.4);
      world.pendingSounds.push('stomp');
      world.pendingFx.push({ kind: 'stomp', x: b.x, y: b.y + MECH_FOOT_Y * 0.6 });
      emitBossRing(world, t.ringCount, fury);
      if (Math.hypot(pl.x - b.x, pl.y - b.y) < MECH_LEAP_SPLASH + PLAYER_HITBOX) {
        damagePlayer(world);
      }
    }
  } else if (b.maneuver === 'leap_land') {
    b.vx = 0;
    b.vy = 0;
    if (done) {
      b.maneuver = 'none';
      b.dashCooldown = t.dashCooldown;
    }
  }
}

/** Spark colour of shots glancing off WITEK-OMEGA's plating. */
export const ARMOR_SPARK_COLOR = 0xcbd5e1;
/**
 * The battleship's model is drawn this far (px) down the screen from the boss centre, so its tail
 * stays on screen; the core (its chest emblem) still covers the centre.
 */
export const SHIP_MODEL_SHIFT = 30;
/** Hull outline of the battleship (an ellipse) and of the mech (a box), px about the boss centre. */
export const SHIP_ARMOR = { rx: 112, ry: 124, dy: SHIP_MODEL_SHIFT + 2 };
export const MECH_ARMOR = { halfWidth: 88, halfHeight: 102, dy: 14 };

/**
 * True when a shot touches the boss's plating: the part of the model outside the core and the wing
 * cannons. Such shots do no damage; this only stops them flying through the model.
 */
export function isBossArmorHit(b: WitekBossShip, x: number, y: number, r: number): boolean {
  if (b.form === 'transforming') return false;
  if (b.form === 'ship') {
    const nx = (x - b.x) / (SHIP_ARMOR.rx + r);
    const ny = (y - (b.y + SHIP_ARMOR.dy)) / (SHIP_ARMOR.ry + r);
    return nx * nx + ny * ny <= 1;
  }
  return (
    Math.abs(x - b.x) < MECH_ARMOR.halfWidth + r &&
    Math.abs(y - (b.y + MECH_ARMOR.dy)) < MECH_ARMOR.halfHeight + r
  );
}

/** 0 on the deck, rising to 1 at the top of a leap (for the renderer's arc and shadow). */
export function getBossLeapHeight(world: CyberWorld): number {
  const b = world.boss;
  if (b.maneuver !== 'leap_air') return 0;
  const air = MECH_TUNING[b.phase === 3 ? 3 : 2].leapAir;
  const k = Math.min(1, Math.max(0, 1 - b.maneuverTimer / air));
  return Math.sin(k * Math.PI);
}

export function stepCyberWorld(world: CyberWorld, rawDt: number, input: ShmupInput): void {
  const dt = Math.min(rawDt, 0.05);
  world.pendingSounds.length = 0;
  world.pendingKills.length = 0;

  if (world.defeated) return;

  // Always update trauma, timers, and particles in real dt
  world.trauma = Math.max(0, world.trauma - dt * 1.85);
  world.bannerTimer = Math.max(0, world.bannerTimer - dt);
  world.warningTimer = Math.max(0, world.warningTimer - dt);
  if (world.combo > 0 && !world.frozenClimax) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) breakCombo(world);
  }
  world.player.hitFlash = Math.max(0, world.player.hitFlash - dt);
  world.player.shieldFlash = Math.max(0, world.player.shieldFlash - dt);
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

  // Victory chain-explosion climax after destroying WITEK-OMEGA
  if (world.frozenClimax) {
    world.climaxTimer += dt;
    world.boss.explosionTimer += dt;
    if (world.boss.explosionTimer >= 0.22 && world.climaxTimer < 2.0) {
      world.boss.explosionTimer = 0;
      const ox = (Math.random() - 0.5) * 260;
      const oy = (Math.random() - 0.5) * 110;
      spawnParticles(world, world.boss.x + ox, world.boss.y + oy, 22, '#f97316', 70, 280, 4.8);
      world.pendingFx.push({ kind: 'explosion', x: world.boss.x + ox, y: world.boss.y + oy });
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
  world.run.time += dt;
  const scrollSpeed = cyberScrollSpeed(world);
  world.scrollDistance += scrollSpeed * dt;

  // --- Player movement & firing ---
  const pl = world.player;
  if (world.intro <= 0) pl.invulnTimer = Math.max(0, pl.invulnTimer - dt);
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
  const speed = PLAYER_SPEED * (pl.speedBoost ? SPEED_BOOST : 1);
  pl.vx = mx * speed;
  pl.vy = my * speed;
  pl.x = Math.max(36, Math.min(world.width - 36, pl.x + pl.vx * dt));
  pl.y = Math.max(60, Math.min(world.height - 46, pl.y + pl.vy * dt));

  const targetBank = -mx * 0.42;
  pl.bankAngle += (targetBank - pl.bankAngle) * Math.min(1, dt * 11);

  const introducing = world.intro > 0;
  if (introducing) {
    // The press that skips the intro does nothing else, so it never costs a bomb
    world.intro = input.skipIntro || input.bombPressed ? 0 : Math.max(0, world.intro - dt);
  } else if (input.bombPressed) {
    triggerSmartBomb(world);
  }
  if (input.fireHeld && pl.fireCooldown <= 0 && !introducing) {
    firePlayerWeapons(world);
  }

  // --- Stage Progression & Wave Spawning ---
  if (introducing) {
    // the stage starts once the camera is back
  } else if (world.stageTransitionTimer > 0) {
    world.stageTransitionTimer -= dt;
    if (world.stageTransitionTimer <= 0) {
      advanceToStage(world, (world.stage + 1) as StageNumber);
    }
  } else if (!world.boss.active) {
    world.stageTimer += dt;
    const waves = STAGE_WAVES[world.stage];
    while (world.waveCursor < waves.length && world.stageTimer >= waves[world.waveCursor].time) {
      spawnEnemies(world, waves[world.waveCursor]);
      world.waveCursor += 1;
    }

    scheduleHazards(world);

    // End of stage once the timer passes stageDuration, or the screen is clear near the end
    // (stages 1 and 2 also wait for their guardian to go down)
    const guarded = stepGuardian(world, dt);
    const wavesDone = world.waveCursor >= waves.length && !guarded;
    if (
      wavesDone &&
      (world.guardian !== null ||
        world.stageTimer >= world.stageDuration ||
        (world.enemies.length === 0 && world.stageTimer >= world.stageDuration - 3))
    ) {
      if (world.stage < 3) {
        world.stageTransitionTimer = 2.6;
        addScore(world, 1500 * world.stage);
        world.statusBanner = `POZIOM ${world.stage} UKOŃCZONY! PRZELOT DO SEKTORA ${world.stage + 1}...`;
        world.bannerTimer = 2.6;
        world.pendingSounds.push('stage_clear');
      } else {
        spawnWitekBoss(world);
      }
    }
  }

  // --- Update Enemies ---
  // (bullet speed gets its difficulty scale in pushEnemyBullet)
  const stageDiff = STAGE_DIFFICULTY[world.stage];
  const diff = {
    speed: stageDiff.speed,
    fire: stageDiff.fire * DIFFICULTY_TUNING[world.difficulty].fire,
  };
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    e.age += dt;
    e.hitFlash = Math.max(0, e.hitFlash - dt);

    if (isGuardianKind(e.kind)) {
      // flown by stepGuardian
    } else if (e.sweepVx !== undefined) {
      // Diagonal side-entry stream with a slight weave
      e.x += e.sweepVx * dt;
      e.y += (e.vy + Math.sin(e.age * 3.4 + e.patternPhase) * 40) * dt;
      if ((e.sweepVx > 0 && e.x > world.width + 90) || (e.sweepVx < 0 && e.x < -90)) {
        world.enemies.splice(i, 1);
        continue;
      }
    } else if (e.kind === 'scout') {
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
      } else if (e.age > 10.5) {
        e.y += e.vy * 1.4 * dt;
      } else {
        e.vx = Math.sin(e.age * 1.8 + e.patternPhase) * 90;
        e.x = Math.max(65, Math.min(world.width - 65, e.x + e.vx * dt));
      }
    } else if (isGroundUnit(e.kind)) {
      // A tank or a battery on the deck: rides the scrolling floor instead of flying its own speed
      e.vy = groundUnitSpeed(scrollSpeed);
      e.y += e.vy * dt;
    } else {
      // carrier scrolls vertically
      e.y += e.vy * dt;
    }

    if (e.y > world.height + 65 && e.kind !== 'hunter') {
      world.enemies.splice(i, 1);
      continue;
    }

    // Enemy firing logic (only while visible above bottom safety zone)
    const onScreen = e.x > 10 && e.x < world.width - 10 && e.y > 24 && e.y < world.height - 170;
    if (e.kind !== 'carrier' && !isGuardianKind(e.kind) && onScreen) {
      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0) {
        const dx = pl.x - e.x;
        const dy = pl.y - e.y;
        const aimAngle = Math.atan2(dy, dx);
        const spd = diff.speed;

        if (e.kind === 'scout' || e.kind === 'turret') {
          const base = e.kind === 'turret' ? 250 : 235;
          // (tanks keep their pace, tied to the scrolling deck, and get a second ball instead)
          const balls = world.stage === 3 || e.kind === 'turret' ? 2 : 1;
          const spreads = balls === 1 ? [0] : balls === 2 ? [-0.12, 0.12] : [-0.2, 0, 0.2];
          for (const s of spreads) {
            pushEnemyBullet(world, e.x, e.y + 12, aimAngle + s, base * spd, 'enemy_orb', 6, 4.5);
          }
          e.fireCooldown =
            e.kind === 'turret'
              ? 1.85 * (TURRET_DESIGN_VY / groundUnitSpeed(scrollSpeed)) * diff.fire
              : 1.95 * diff.fire * ORB_PACE;
        } else if (e.kind === 'battery') {
          // A tight salvo of violet balls, which cannot be shot down: sidestep it
          for (const s of [-0.16, 0, 0.16]) {
            pushEnemyBullet(world, e.x, e.y + 14, aimAngle + s, 225 * spd, 'boss_plasma', 7, 4.8);
          }
          e.fireCooldown = 2.7 * (TURRET_DESIGN_VY / groundUnitSpeed(scrollSpeed)) * diff.fire;
        } else if (e.kind === 'interceptor') {
          for (const s of [-0.14, 0.14]) {
            pushEnemyBullet(world, e.x, e.y + 12, aimAngle + s, 270 * spd, 'enemy_needle', 5.5, 4.2);
          }
          e.fireCooldown = 1.65 * diff.fire;
        } else if (e.kind === 'heavy') {
          const spreads = world.stage === 3 ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.28, 0, 0.28];
          for (const s of spreads) {
            pushEnemyBullet(world, e.x, e.y + 18, aimAngle + s, 240 * spd, 'enemy_orb', 6.5, 4.5);
          }
          e.fireCooldown = 1.8 * diff.fire * ORB_PACE;
        } else if (e.kind === 'cruiser') {
          const half = world.stage === 3 ? 3 : 2;
          for (let k = -half; k <= half; k++) {
            pushEnemyBullet(world, e.x, e.y + 24, aimAngle + k * 0.2, 235 * spd, 'boss_plasma', 7, 4.8);
          }
          e.fireCooldown = 2.05 * diff.fire;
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

  // --- Update WITEK-OMEGA (phase 1 ship → transform → phase 2/3 mech) ---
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
      if (b.form === 'ship') {
        updateBossShipPhase(world, dt);
      } else if (b.form === 'transforming') {
        updateBossTransform(world, dt);
      } else {
        updateBossMechPhase(world, dt);
      }
    }
  }

  stepHazards(world, dt);

  shootDownOrbs(world, dt);

  // --- Update Bullets & Collisions ---
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const bul = world.bullets[i];
    if (!bul) continue;
    if (bul.kind === 'missile') steerMissile(world, bul, dt);
    bul.x += bul.vx * dt;
    bul.y += bul.vy * dt;
    bul.life -= dt;

    if (
      bul.life <= 0 ||
      bul.x < -30 ||
      bul.x > world.width + 30 ||
      bul.y < -30 ||
      bul.y > world.height + 30 ||
      (world.hazards.length > 0 && hazardStopsBullet(world, bul))
    ) {
      world.bullets.splice(i, 1);
      continue;
    }

    if (bul.fromPlayer) {
      let consumed = false;

      // Hit regular enemies
      for (let ei = world.enemies.length - 1; ei >= 0; ei--) {
        const e = world.enemies[ei];
        if (bul.pierced?.includes(e.id)) continue;
        if (Math.hypot(bul.x - e.x, bul.y - e.y) < e.radius + bul.radius) {
          const passes = bul.pierced?.length ?? 0;
          e.hp -= bul.damage * LASER_PIERCE[passes];
          e.hitFlash = 0.08;
          world.pendingFx.push({ kind: 'hit', x: bul.x, y: bul.y, color: impactColor(bul.kind) });
          spawnParticles(world, bul.x, bul.y, 4, bul.kind === 'laser' ? '#38bdf8' : '#fbbf24', 40, 120, 2.0);
          if (e.hp <= 0) {
            destroyEnemy(world, ei);
          }
          if (bul.kind === 'laser' && !isGuardianKind(e.kind) && passes < LASER_PIERCE.length - 1) {
            // The beam goes on through, weaker with every hull
            (bul.pierced ??= []).push(e.id);
          } else {
            consumed = true;
          }
          break;
        }
      }

      // Hit WITEK-OMEGA turrets & core
      if (!consumed && world.boss.active && !world.boss.destroyed && !world.boss.entering) {
        const b = world.boss;
        if (b.form === 'ship') {
          for (const turret of [b.leftTurret, b.rightTurret]) {
            if (turret.destroyed) continue;
            const tx = b.x + turret.offsetX;
            const ty = b.y + turret.offsetY;
            if (Math.hypot(bul.x - tx, bul.y - ty) < 38 + bul.radius) {
              turret.hp -= bul.damage;
              turret.hitFlash = 0.08;
              world.pendingFx.push({ kind: 'hit', x: bul.x, y: bul.y, color: impactColor(bul.kind) });
              spawnParticles(world, bul.x, bul.y, 5, '#fb923c', 50, 140, 2.2);
              checkTurretDestroyed(world, turret);
              consumed = true;
              break;
            }
          }
        }
        const coreRadius = b.form === 'ship' ? 62 : 70;
        const armorHit = !consumed && isBossArmorHit(b, bul.x, bul.y, bul.radius);
        // A shot striking the plating straight below the core would reach the core next frame
        // anyway (the nose and legs face the player): it counts as a core hit right away.
        const frontOfCore = armorHit && bul.y > b.y && Math.abs(bul.x - b.x) < coreRadius + bul.radius;
        if (!consumed && (frontOfCore || Math.hypot(bul.x - b.x, bul.y - b.y) < coreRadius + bul.radius)) {
          damageBossCore(world, bul.damage);
          world.pendingFx.push({ kind: 'hit', x: bul.x, y: bul.y, color: impactColor(bul.kind) });
          spawnParticles(
            world,
            bul.x,
            bul.y,
            5,
            b.form === 'transforming' ? '#e2e8f0' : '#38bdf8',
            50,
            140,
            2.2
          );
          consumed = true;
        }
        if (!consumed && armorHit) {
          // Plating outside the core: the shot sparks off without damage instead of passing through
          world.pendingFx.push({ kind: 'hit', x: bul.x, y: bul.y, color: ARMOR_SPARK_COLOR });
          spawnParticles(world, bul.x, bul.y, 3, '#cbd5e1', 40, 120, 1.8);
          consumed = true;
        }
      }

      if (consumed) {
        world.bullets.splice(i, 1);
      }
    } else {
      // Enemy bullet vs Player (fair Raiden small core hitbox)
      if (Math.hypot(pl.x - bul.x, pl.y - bul.y) < bul.radius + PLAYER_HITBOX) {
        world.bullets.splice(i, 1);
        const held = pl.shield > 0 || pl.invulnTimer > 0 || pl.flagerAegisCharges > 0;
        damagePlayer(world);
        if (held) pl.shieldFlash = SHIELD_FLASH_TIME;
      }
    }
  }

  // --- Update Power-Ups (Raiden Red/Blue cycling capsules!) ---
  for (let i = world.powerUps.length - 1; i >= 0; i--) {
    const pu = world.powerUps[i];
    pu.age += dt;
    const toX = pl.x - pu.x;
    const toY = pl.y - pu.y;
    const dist = Math.hypot(toX, toY);
    if (dist < MAGNET_RADIUS && !world.defeated && dist > 1e-3) {
      // Magnet: the closer it gets, the faster it homes in on the ship.
      const pull = Math.min(dist, (260 + (1 - dist / MAGNET_RADIUS) * 420) * dt);
      pu.x += (toX / dist) * pull;
      pu.y += (toY / dist) * pull;
    } else {
      pu.y += pu.vy * dt;
      pu.x += Math.sin(pu.age * 3.0) * 28 * dt;
    }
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
    speedBoost: world.player.speedBoost,
    combo: world.combo,
    comboMultiplier: comboMultiplier(world.combo),
    comboTimeLeft: world.combo > 0 ? Math.max(0, world.comboTimer / COMBO_WINDOW) : 0,
    bombs: world.player.bombs,
    bombActive: world.player.bombWaveTimer > 0,
    bossActive: world.boss.active,
    bossHp: Math.round(world.boss.hp),
    bossMaxHp: world.boss.maxHp,
    bossPhase: world.boss.phase,
    bossForm: world.boss.form,
    bossAttackName: world.boss.attackName,
    bossCannonState: world.boss.cannonState,
    bossManeuver: world.boss.maneuver,
    guardianName:
      world.guardian?.phase === 'fight' ? GUARDIAN_NAMES[world.guardian.stage] : null,
    guardianHp: guardianHealth(world) ?? 0,
    intro: world.intro > 0,
    bossLeftAlive: !world.boss.leftTurret.destroyed,
    bossRightAlive: !world.boss.rightTurret.destroyed,
    goldenSilicon: world.player.goldenSilicon,
    flagerAegisCharges: world.player.flagerAegisCharges,
    frozen: world.frozenClimax,
    defeated: world.defeated,
  };
}
