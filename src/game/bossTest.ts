import { skipToGuardian } from './cyberGuardians';
import {
  advanceToStage,
  createCyberWorld,
  recordCheckpoint,
  setBossMechPhase,
  spawnWitekBoss,
  type CyberWorld,
  type Difficulty,
  type WeaponKind,
} from './cyberspaceEngine';
import { ABSOLUTE_STAT_CAP, CORE_STATS_ORDER, KARTOFEL_CHARGED_ITEM } from './rules';
import type { CoreStatKey, GameState } from './types';

/**
 * Developer shortcut from the title screen: jump straight into the Act IV cyberspace fight
 * with WITEK-OMEGA, with a hand-picked loadout. The pure helpers live here so they can be
 * tested; App.tsx only wires the modal to them.
 */

export type BossTestStart = 'stage1' | 'guardian1' | 'guardian2' | 'boss1' | 'boss2' | 'boss3';
export type BossTestGpu = 'none' | 'mounted' | 'gifted_flager';

export interface BossStartConfig {
  /** right before the guardian of this stage instead of WITEK-OMEGA */
  guardian?: 1 | 2;
  phase: 1 | 2 | 3;
  weapon: WeaponKind;
  weaponLevel: number;
  missiles: boolean;
}

export interface BossTestConfig {
  start: BossTestStart;
  stats: Record<CoreStatKey, number>;
  /** Moduł Prekompilowanego Firewalla v4 (Neo-Vinted): +1 tarcza, +1 bomba EMP */
  firewall: boolean;
  /** Naładowany Kartofel-Bank: jednorazowy reset tarcz w walce */
  kartofel: boolean;
  /** GTX 1080 Ti: zamontowana (Złoty Krzem, szybszy ostrzał) albo oddana Flagerowi (osłona) */
  gpu: BossTestGpu;
  /** Serwer schłodzony w Akcie IV: +1 tarcza */
  serverCooled: boolean;
  /** Reset biologiczny: +1 tarcza */
  biologicalReset: boolean;
  /** weapon on arrival at the boss (stage 1 starts from the stats, like the real run) */
  weapon: WeaponKind;
  weaponLevel: number;
  missiles: boolean;
  difficulty: Difficulty;
}

export const BOSS_TEST_START_LABELS: Record<BossTestStart, string> = {
  stage1: 'Od początku cyberprzestrzeni (3 etapy + boss)',
  guardian1: 'Strażnik Zapory (finał etapu 1)',
  guardian2: 'Para Łowców (finał etapu 2)',
  boss1: 'Boss — faza 1 (100% HP)',
  boss2: 'Boss — faza 2 (55% HP)',
  boss3: 'Boss — faza 3 (25% HP)',
};

export function createDefaultBossTestConfig(stats: Record<CoreStatKey, number>): BossTestConfig {
  return {
    start: 'boss1',
    stats: { ...stats },
    firewall: false,
    kartofel: false,
    gpu: 'none',
    serverCooled: false,
    biologicalReset: false,
    weapon: 'vulcan',
    weaponLevel: 3,
    missiles: true,
    difficulty: 'normal',
  };
}

export function clampStat(value: number): number {
  return Math.max(1, Math.min(ABSOLUTE_STAT_CAP, Math.round(value)));
}

/** Boss arrival settings, or null when the run starts at stage 1. */
export function getBossStartConfig(cfg: BossTestConfig): BossStartConfig | null {
  if (cfg.start === 'stage1') return null;
  return {
    ...(cfg.start === 'guardian1' ? { guardian: 1 as const } : {}),
    ...(cfg.start === 'guardian2' ? { guardian: 2 as const } : {}),
    phase: cfg.start === 'boss3' ? 3 : cfg.start === 'boss2' ? 2 : 1,
    weapon: cfg.weapon,
    weaponLevel: Math.max(1, Math.min(4, Math.round(cfg.weaponLevel))),
    missiles: cfg.missiles,
  };
}

/** Puts a fresh cyber world straight in front of WITEK-OMEGA at the requested phase. */
export function applyBossStart(world: CyberWorld, start: BossStartConfig): void {
  if (start.guardian) {
    if (start.guardian === 2) advanceToStage(world, 2);
    world.player.weapon = start.weapon;
    world.player.weaponLevel = start.weaponLevel;
    world.player.hasMissiles = start.missiles;
    skipToGuardian(world);
    return;
  }
  spawnWitekBoss(world);
  world.boss.entering = false;
  world.boss.y = world.boss.targetY;
  world.player.weapon = start.weapon;
  world.player.weaponLevel = start.weaponLevel;
  world.player.hasMissiles = start.missiles;
  if (start.phase === 2) {
    setBossMechPhase(world, 2, 0.6);
  } else if (start.phase === 3) {
    setBossMechPhase(world, 3, 0.25);
  }
  recordCheckpoint(world, 'boss');
}

/** What the loadout gives in the fight, computed by the real engine (shown in the modal). */
export function previewBossLoadout(cfg: BossTestConfig): {
  shield: number;
  bombs: number;
  lives: number;
  weapon: WeaponKind;
  weaponLevel: number;
  missiles: boolean;
  damageBonusPercent: number;
  goldenSilicon: boolean;
  flagerAegis: number;
} {
  const world = createCyberWorld(cfg.stats.skrypty, cfg.firewall, cfg.serverCooled, cfg.biologicalReset, {
    goldenSilicon: cfg.gpu === 'mounted',
    flagerGpuAegis: cfg.gpu === 'gifted_flager',
    difficulty: cfg.difficulty,
  });
  const start = getBossStartConfig(cfg);
  if (start) applyBossStart(world, start);
  const p = world.player;
  return {
    shield: p.maxShield,
    bombs: p.bombs,
    lives: p.lives,
    weapon: p.weapon,
    weaponLevel: p.weaponLevel,
    missiles: p.hasMissiles,
    damageBonusPercent: Math.round(Math.min(0.45, p.skrypty * 0.06) * 100),
    goldenSilicon: p.goldenSilicon,
    flagerAegis: p.flagerAegisCharges,
  };
}

/**
 * Act IV state right before the dive into the server core, with the chosen stats, items and
 * story outcomes. `base` is a fresh initial state (createInitialState(true)).
 */
export function buildBossTestState(base: GameState, cfg: BossTestConfig): GameState {
  const stats = { ...base.stats };
  for (const k of CORE_STATS_ORDER) stats[k] = clampStat(cfg.stats[k]);
  const inventory = base.inventory.filter((i) => i.id !== KARTOFEL_CHARGED_ITEM.id);
  if (cfg.kartofel) inventory.unshift({ ...KARTOFEL_CHARGED_ITEM, quantity: 1 });
  return {
    ...base,
    shell: 'playing',
    act: 4,
    mapId: 'server_room',
    mode: 'cyberspace',
    activeDialogueId: null,
    activeModal: null,
    stats,
    inventory,
    flags: {
      ...base.flags,
      nuggetsyDebuff: false,
      tookJacket: true,
      routerFixed: true,
      thermalCrisisActive: true,
      serverCooled: cfg.serverCooled,
      biologicalReset: cfg.biologicalReset,
      boughtFirewall: cfg.firewall,
      gpuOutcome: cfg.gpu,
      kartofelFound: cfg.kartofel,
      kartofelCharged: cfg.kartofel,
      kartofelQuestCompleted: cfg.kartofel,
    },
  };
}

/** `?boss=1[&phase=2|3][&guardian=1|2]` URL shortcut (kept for existing smoke tests). */
export function readUrlBossStart(search: string): BossStartConfig | null {
  const params = new URLSearchParams(search);
  if (params.get('boss') !== '1') return null;
  const phase = Number(params.get('phase'));
  const guardian = Number(params.get('guardian'));
  return {
    ...(guardian === 1 || guardian === 2 ? { guardian } : {}),
    phase: phase === 2 ? 2 : phase === 3 ? 3 : 1,
    weapon: 'vulcan',
    weaponLevel: 3,
    missiles: true,
  };
}
