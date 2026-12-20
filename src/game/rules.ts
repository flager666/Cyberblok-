import { getDanekObjective, isDanekCycleActive } from './danekQuest';
import type {
  ActNumber,
  ArchetypeId,
  CharacterBuild,
  CoreStatKey,
  DialogueChoice,
  DialogueEffect,
  DialogueNode,
  GameState,
  MapId,
  PassiveCheckDef,
  PlayerStats,
  ShopItem,
  SkillCheckDef,
  SkillRollResult,
  StoryFlags,
  StreamAuditSummary,
  StreamCallerOutcome,
  StreamResult,
  XpProgressInfo,
  XpRankInfo,
} from './types';

export const BASE_MOVE_SPEED = 2.2; // tiles per second
export const STARTING_STAT_POOL = 12;
export const MIN_START_STAT = 1;
export const MAX_START_STAT = 5;
export const BASE_STAT_CAP = 5;
export const SIGNATURE_STAT_CAP = 6;
/** Hard ceiling for core stats from every source (points, gear, story rewards, shop). */
export const ABSOLUTE_STAT_CAP = 10;
export const XP_BASE_THRESHOLD = 100;
export const XP_STEP_INCREMENT = 30;
/** Base XP threshold for Level 1 -> 2 (progressive curve adds +30 XP per level). */
export const XP_PER_LEVEL = XP_BASE_THRESHOLD;

/** XP required to advance from `level` to `level + 1`: 100, 130, 160, 190, 220... */
export function getXpForLevelStep(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return XP_BASE_THRESHOLD + (safeLevel - 1) * XP_STEP_INCREMENT;
}

/** Cumulative XP threshold required to reach `level` (Lv 1 = 0, Lv 2 = 100, Lv 3 = 230, ...). */
export function getTotalXpForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  if (safeLevel <= 1) return 0;
  const steps = safeLevel - 1;
  // Sum_{k=0}^{steps-1} (100 + 30*k) = steps * 100 + 30 * steps * (steps - 1) / 2
  return steps * XP_BASE_THRESHOLD + (XP_STEP_INCREMENT * steps * (steps - 1)) / 2;
}

/** Resolves current character level from cumulative XP using the progressive curve. */
export function getLevelForXp(totalXp: number): number {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (safeXp >= getTotalXpForLevel(level + 1)) {
    level += 1;
  }
  return level;
}

/** Returns exact progress metrics within the current level for HUD and Character Sheet. */
export function getXpProgress(totalXp: number): XpProgressInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  const level = getLevelForXp(safeXp);
  const currentLevelTotalXp = getTotalXpForLevel(level);
  const xpForNextLevel = getXpForLevelStep(level);
  const nextLevelTotalXp = currentLevelTotalXp + xpForNextLevel;
  const xpInLevel = safeXp - currentLevelTotalXp;
  const progressPercent = Math.min(100, Math.max(0, Math.round((xpInLevel / xpForNextLevel) * 100)));
  return {
    level,
    xpInLevel,
    xpForNextLevel,
    progressPercent,
    totalXp: safeXp,
    currentLevelTotalXp,
    nextLevelTotalXp,
  };
}

/** Classifies player's progression into one of 5 lore-authentic CyberBlok 4 ranks. */
export function getXpRank(totalXp: number, levelOverride?: number): XpRankInfo {
  const level = levelOverride ?? getLevelForXp(totalXp);
  if (level >= 8 || totalXp >= getTotalXpForLevel(8)) {
    return { title: 'Legenda Rdzenia', tier: 5 };
  }
  if (level >= 7 || totalXp >= getTotalXpForLevel(7)) {
    return { title: 'Architekt Pionizacji', tier: 4 };
  }
  if (level >= 5 || totalXp >= getTotalXpForLevel(5)) {
    return { title: 'Operator CyberBloku', tier: 3 };
  }
  if (level >= 3 || totalXp >= getTotalXpForLevel(3)) {
    return { title: 'Technik Korytarzowy', tier: 2 };
  }
  return { title: 'Świeżak z Kapsuły', tier: 1 };
}

export interface CoreStatMeta {
  key: CoreStatKey;
  label: string;
  short: string;
  domain: string;
  colorHex: string;
  description: string;
  voiceTagline: string;
}

export const CORE_STATS_ORDER: CoreStatKey[] = [
  'lutownica',
  'skrypty',
  'antyJulek',
  'gadane',
  'cwaniactwo',
];

export const CORE_STATS_META: Record<CoreStatKey, CoreStatMeta> = {
  lutownica: {
    key: 'lutownica',
    label: 'LUTOWNICA',
    short: 'LUT',
    domain: 'Sprzęt i Sabotaż',
    colorHex: '#f59e0b',
    description:
      'Fizyczne włamania do automatów, obejścia kabli bez zwarcia, chłodzenie serwerów i rozbieranie skrytek.',
    voiceTagline: 'Czujesz zapach kalafonii i słabe luty w obudowie.',
  },
  skrypty: {
    key: 'skrypty',
    label: 'SKRYPTY',
    short: 'SKR',
    domain: 'Kod i Sieć',
    colorHex: '#38bdf8',
    description:
      'Przeprogramowanie terminali i automatów, sniffery na hologramy, siła Firewalla i łatanie węzłów WITEK-OMEGA.',
    voiceTagline: 'Widzisz wycieki pamięci zanim zdążą zawiesić system.',
  },
  antyJulek: {
    key: 'antyJulek',
    label: 'ANTY-JULEK',
    short: 'A-JUL',
    domain: 'Psychika i Asertywność',
    colorHex: '#10b981',
    description:
      'Odporność na terror Flagera i manipulacje. Chroni przed debuffem Julkizacja i otwiera bezkompromisowe opcje.',
    voiceTagline: 'Kręgosłup z nierdzewki. Nie pękasz pod cudzym krzykiem.',
  },
  gadane: {
    key: 'gadane',
    label: 'GADANE',
    short: 'GAD',
    domain: 'Blef i Negocjacje',
    colorHex: '#fb7185',
    description:
      'Wyciąganie wyższych bliczków, przekonywanie sąsiadów, renegocjacja kontraktu z Kondziem i blef na wizji.',
    voiceTagline: 'Zawsze wiesz, w którą strunę uderzyć, by rozmówca pękł.',
  },
  cwaniactwo: {
    key: 'cwaniactwo',
    label: 'CWANIACTWO',
    short: 'CWA',
    domain: 'Percepcja i Haki',
    colorHex: '#a78bfa',
    description:
      'Wypatrywanie ukrytych skrytek 3D, nielegalnych koparek w piwnicy, fałszywych logów i kłamstw w dialogach.',
    voiceTagline: 'Nic w tym bloku nie jest przypadkiem — zawsze szukasz drugiego dna.',
  },
};

export interface ArchetypeDef {
  id: Exclude<ArchetypeId, 'custom'>;
  name: string;
  subtitle: string;
  flavor: string;
  signatureStat: CoreStatKey;
  coreStats: Record<CoreStatKey, number>;
}

export const ARCHETYPES: ArchetypeDef[] = [
  {
    id: 'dlubacz',
    name: 'Dłubacz z Poziomu -2',
    subtitle: 'Majsterkowicz · Sabotażysta Sprzętu',
    flavor:
      'Znasz każdy zimny lut w CyberBloku 4. Rozkręcisz automat z nuggetsami śrubokrętem, wyczujesz lewą koparkę po brzęczeniu transformatora i zlutujesz obejście po ciemku.',
    signatureStat: 'lutownica',
    coreStats: {
      lutownica: 4,
      skrypty: 2,
      antyJulek: 2,
      gadane: 1,
      cwaniactwo: 3,
    },
  },
  {
    id: 'netrunner',
    name: 'Netrunner-Paranoik',
    subtitle: 'Koder · Tarcza Psychiczna',
    flavor:
      'Nie ufasz nawet własnemu routerowi. Czytasz zrzuty pamięci w locie, przejmujesz cudze urządzenia przez firmware i nie dajesz się złamać wrzaskom Flagera.',
    signatureStat: 'skrypty',
    coreStats: {
      lutownica: 2,
      skrypty: 4,
      antyJulek: 3,
      gadane: 1,
      cwaniactwo: 2,
    },
  },
  {
    id: 'cwaniak',
    name: 'Cwaniak z Neo-Vinted',
    subtitle: 'Negocjator · Łowca Okazji i Haków',
    flavor:
      'Wiesz, jak wyciągnąć podwójny bliczek, obudzić sąsiada z transu albo wyłapać kłamstwo Kondzia w pół sekundy. Gdzie inni widzą złom, Ty widzisz dźwignię.',
    signatureStat: 'gadane',
    coreStats: {
      lutownica: 1,
      skrypty: 2,
      antyJulek: 2,
      gadane: 4,
      cwaniactwo: 3,
    },
  },
];

export const INITIAL_STATS: PlayerStats = {
  lutownica: 2,
  skrypty: 2,
  antyJulek: 2,
  gadane: 3,
  cwaniactwo: 3,
  ping: 68,
  kredyty: 15,
  autonomia: 0,
};

export const INITIAL_FLAGS: StoryFlags = {
  nuggetsyDebuff: true,
  talkedBackAct1: false,
  tookJacket: false,
  collectedDdr4: false,
  soldDdr4: false,
  talkedNeighbor: false,
  routerFixed: false,
  rustTraceFound: false,
  neoVintedUnlocked: false,
  kondzioArrived: false,
  logsInspected: false,
  paulinaRoute: false,
  act2Complete: false,
  boughtFirewall: false,
  boughtCooling: false,
  streamDone: false,
  streamResult: 'none',
  kondzioDebriefed: false,
  kondzioDealWon: false,
  bandwidthLeakSpotted: false,
  witekPinged: false,
  witekSignalTraced: false,
  descentLeashCheckDone: false,
  thermalCrisisActive: false,
  pionizedFlager: false,
  bossDefeated: false,
  endingId: null,

  ventStashDiscovered: false,
  ventStashLooted: false,
  terminalOverclocked: false,
  vendingState: 'intact',
  neighborState: 'meditating',
  hasBasementPassword: false,
  minerDiscovered: false,
  minerState: 'running',
  flagerSecretKnown: false,
  negotiatedHigherBlik: false,
  kondzioExposed: false,
  kondzioSniffed: false,
  negotiated7030: false,
  serverCooled: false,
  witek2025Defied: false,
  droneInspected: false,
  fifiBackstoryKnown: false,
  dualSignAnalyzed: false,
  sharedLastCig: false,
  flagerVisorOff: false,
  melciState: 'unmet',
  melciWarned: false,
  biologicalReset: false,
  melciSlapped: false,
  shedQuestStarted: false,
  shedFlagerHintSeen: false,
  shedDoorOpen: false,
  shedDoorMethod: 'locked',
  goatAgitated: false,
  goatState: 'locked',
  shedGrassTaken: false,
  shedCablesTaken: false,
  cyberMilkObtained: false,
  cyberMilkDrunk: false,
  hepDamage: 0,
  kartofelQuestStarted: false,
  kartofelFound: false,
  kartofelCharged: false,
  kartofelQuestCompleted: false,
  kartofelNuggetTried: false,
  paulinaCrateOpened: false,
  potatoTradedForDdr4: false,
  fifiQuestStarted: false,
  fifiLockerDamaged: false,
  fifiLockerOpened: false,
  fifiDriveFound: false,
  fifiQuestCompleted: false,
  gpuQuestStarted: false,
  gpuDefectFound: false,
  gpuNegotiatedPrice: 150,
  gpuBluffFailed: false,
  gpuAcquired: false,
  gpuBoughtBlind: false,
  gpuServiced: false,
  gpuOverheatingFault: false,
  gpuOutcome: 'none',
  gpuQuestCompleted: false,
  rysiekClosed: false,
  boughtThermalPaste: false,
  redPixelQuestStarted: false,
  redPixelResistorFound: false,
  redPixelHostsDumped: false,
  redPixelHijackFailed: false,
  redPixelOutcome: 'none',
  redPixelCompleted: false,
  danekStage: 'unmet',
  danekIng1: false,
  danekIng2: false,
  danekIng3: false,
  danekMapUnlocked: false,
  danekMapAlley: false,
  danekMapFinal: false,
  danekCache1: false,
  danekCache2: false,
  danekCache3: false,
  danekCache4: false,
  danekCache5: false,
  danekMinerTip: false,
  goatValveShocked: false,
};

/** HEP restored by one sachet of „Elektrolity z Biedry”. */
export const ELEKTROLITY_HEAL = 10;

export const NEO_VINTED_SHOP: ShopItem[] = [
  {
    id: 'tabletka',
    name: 'Tabletka na żołądek „Gastro-Fix 31”',
    price: 25,
    description: 'Neutralizuje przydziałowe nuggetsy. Usuwa spowolnienie i skurcze ekranu.',
    minAct: 1,
    effectLabel: 'Usuwa debuff Przydziałowe Nuggetsy',
  },
  {
    id: 'efajki',
    name: 'Paczka e-fajek z przemytu',
    price: 30,
    description: 'Tani liquid miętowo-nikotynowy. Uspokaja nerwy przed rozmowami z Flagerem.',
    minAct: 1,
    effectLabel: '+1 ANTY-JULEK (do limitu cechy)',
  },
  {
    id: 'elektrolity',
    name: 'Elektrolity z Biedry (saszetka)',
    price: 40,
    description: 'Proszek o smaku „cytryna 2019” rozpuszczony w kranówie. Nie smakuje, ale stawia na nogi po porażeniu i kopniakach.',
    minAct: 1,
    effectLabel: 'Leczy 10% HEP (do kupienia wielokrotnie)',
  },
  {
    id: 'organic_potato',
    name: 'Organiczny Ziemniak (przemyt z martwej strefy)',
    price: 40,
    description:
      'Prawdziwa, niezmodyfikowana bulwa z czarnego rynku — zero polimerów, zero adresu MAC. Idealny elektrolit do Kartofel-Banku.',
    minAct: 1,
    effectLabel: 'Ładuje Bio-Pendrive „Kartofel-Bank” (100%)',
  },
  {
    id: 'thermal_paste',
    name: 'Pasta Termoprzewodząca MX-31 + Termopady',
    price: 25,
    description:
      'Świeża tuba pasty i zestaw termopadów na pamięci GDDR5X. Ratuje przegrzewającą się kartę GTX 1080 Ti bez konieczności testu naprawy.',
    minAct: 2,
    once: true,
    purchasedFlag: 'boughtThermalPaste',
    effectLabel: 'Serwisuje GTX 1080 Ti bez rzutu (Akt II)',
  },
  {
    id: 'firewall_mod',
    name: 'Moduł Prekompilowanego Firewalla v4',
    price: 220,
    description: 'Sprzętowy akcelerator pakietów. Wzmacnia tarczę i szybkość łatek w cyberprzestrzeni.',
    minAct: 3,
    once: true,
    purchasedFlag: 'boughtFirewall',
    effectLabel: '+2 SKRYPTY · Mocniejsza tarcza w Akcie IV',
  },
  {
    id: 'cooling_kit',
    name: 'Zestaw Chłodzenia Cieczą + Grot Lutownicy',
    price: 200,
    description: 'Miedziane bloki i precyzyjna lutownica. Obniża ping i poprawia kontrolę sprzętu.',
    minAct: 3,
    once: true,
    purchasedFlag: 'boughtCooling',
    effectLabel: '+2 LUTOWNICA · -10 ms PING',
  },
];

export function getStatCap(stat: CoreStatKey, signatureStat: CoreStatKey): number {
  return stat === signatureStat ? SIGNATURE_STAT_CAP : BASE_STAT_CAP;
}

export function createInitialState(autostart = false, build?: CharacterBuild): GameState {
  const signatureStat: CoreStatKey = build?.signatureStat ?? 'cwaniactwo';
  const archetypeId: ArchetypeId = build?.archetypeId ?? 'custom';

  const core: Record<CoreStatKey, number> = build
    ? { ...build.coreStats }
    : {
        lutownica: INITIAL_STATS.lutownica,
        skrypty: INITIAL_STATS.skrypty,
        antyJulek: INITIAL_STATS.antyJulek,
        gadane: INITIAL_STATS.gadane,
        cwaniactwo: INITIAL_STATS.cwaniactwo,
      };

  // Apply +1 signature bonus cleanly up to SIGNATURE_STAT_CAP when build is provided
  if (build) {
    core[signatureStat] = Math.min(SIGNATURE_STAT_CAP, core[signatureStat] + 1);
  }

  return {
    shell: autostart ? 'playing' : 'title',
    act: 1,
    mapId: 'capsule',
    mode: 'physical',
    playerX: 4.5,
    playerY: 3.8,
    facing: 'down',
    archetypeId,
    signatureStat,
    stats: {
      ...INITIAL_STATS,
      ...core,
    },
    xp: 0,
    level: 1,
    skillPoints: 0,
    failedWhiteChecks: {},
    attemptedRedChecks: {},
    seenPassives: {},
    claimedXpSources: {},
    flags: { ...INITIAL_FLAGS },
    inventory: [
      {
        id: 'implant_v1',
        name: 'Implant Łączności Poziomu -2',
        description: 'Stary przekaźnik audio z wlutowanym kanałem Flagera.',
        category: 'hardware',
        quantity: 1,
      },
    ],
    journal: [
      {
        id: 'entry_alarm',
        title: '06:30 — Alarm na siatkówce',
        body: 'Przydziałowe nuggetsy z automatu rozłożyły żołądek. Flager wzywa na łączu: główny światłowód sektora leży.',
        act: 1,
      },
    ],
    activeDialogueId: autostart ? 'act1_intro_1' : null,
    activeModal: null,
    toast: null,
    lastXpEvent: null,
    playTimeSeconds: 0,
    muted: false,
    snapshot: null,
  };
}

/**
 * Safely migrates older localStorage saves so newly added RPG stats/flags/XP curve never crash.
 */
export function migrateSavedState(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<GameState>;
  if (typeof parsed.act !== 'number' || !parsed.stats) return null;
  const base = createInitialState(true);
  const mergedFlags: StoryFlags = {
    ...base.flags,
    ...(parsed.flags ?? {}),
  };
  const safeXp = typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.floor(parsed.xp)) : 0;
  const computedLevel = getLevelForXp(safeXp);
  const safeSkillPoints =
    typeof parsed.skillPoints === 'number' && Number.isFinite(parsed.skillPoints)
      ? Math.max(0, Math.floor(parsed.skillPoints))
      : 0;

  // Seed claimedXpSources from already-completed flags when migrating a pre-dedup save
  const seededClaimed: Record<string, boolean> = { ...(parsed.claimedXpSources ?? {}) };
  if (!parsed.claimedXpSources) {
    if (mergedFlags.soldDdr4) seededClaimed['milestone:vinted_ddr4'] = true;
    if (!mergedFlags.nuggetsyDebuff) seededClaimed['milestone:vinted_gastrofix'] = true;
    if (mergedFlags.routerFixed) seededClaimed['milestone:router_flawless'] = true;
    if (mergedFlags.logsInspected) seededClaimed['milestone:predictive_logs'] = true;
    if (mergedFlags.streamDone) seededClaimed['milestone:stream_duel'] = true;
    if (mergedFlags.bossDefeated) seededClaimed['milestone:boss_witek'] = true;
    if (mergedFlags.kartofelQuestCompleted) seededClaimed['milestone:kartofel_charged'] = true;
  }

  return {
    ...base,
    ...parsed,
    shell: 'playing',
    activeModal: null,
    archetypeId: parsed.archetypeId ?? 'custom',
    signatureStat: parsed.signatureStat ?? 'cwaniactwo',
    xp: safeXp,
    level: computedLevel,
    skillPoints: safeSkillPoints,
    failedWhiteChecks: parsed.failedWhiteChecks ?? {},
    attemptedRedChecks: parsed.attemptedRedChecks ?? {},
    seenPassives: parsed.seenPassives ?? {},
    claimedXpSources: seededClaimed,
    lastXpEvent: null,
    stats: {
      ...base.stats,
      ...parsed.stats,
    },
    flags: mergedFlags,
  };
}

export function isJulkizacjaActive(stats: PlayerStats, flags: StoryFlags): boolean {
  if (flags.pionizedFlager) return false;
  return stats.antyJulek <= 0;
}

/** PING at or above these values worsens every active 2d6 check (lag = slower reactions). */
export const PING_PENALTY_TIERS: ReadonlyArray<{ minPing: number; penalty: number }> = [
  { minPing: 180, penalty: -2 },
  { minPing: 120, penalty: -1 },
];
/** HEP below this % counts as „Wycieńczenie”: -1 to LUTOWNICA checks and slower movement. */
export const HEP_EXHAUSTION_THRESHOLD = 60;
export const HEP_EXHAUSTION_LUTOWNICA_PENALTY = -1;
export const HEP_EXHAUSTION_SPEED_FACTOR = 0.88;

export function getPingPenalty(ping: number): number {
  for (const tier of PING_PENALTY_TIERS) {
    if (ping >= tier.minPing) return tier.penalty;
  }
  return 0;
}

export function isHepExhausted(act: ActNumber | undefined, flags: StoryFlags): boolean {
  return getHepPercent(act ?? 1, flags) < HEP_EXHAUSTION_THRESHOLD;
}

/**
 * Body/link condition modifiers that apply to every active check of a stat, independent of
 * the check's own story-flag modifiers: high PING (all stats) and HEP exhaustion (LUTOWNICA).
 */
export function computeConditionModifiers(
  stat: CoreStatKey,
  stats: PlayerStats,
  flags: StoryFlags,
  act?: ActNumber
): { bonus: number; labels: string[] } {
  let bonus = 0;
  const labels: string[] = [];
  const pingPenalty = getPingPenalty(stats.ping);
  if (pingPenalty !== 0) {
    bonus += pingPenalty;
    labels.push(`${pingPenalty} Lag łącza (PING ${stats.ping} ms)`);
  }
  if (stat === 'lutownica' && isHepExhausted(act, flags)) {
    bonus += HEP_EXHAUSTION_LUTOWNICA_PENALTY;
    labels.push(`${HEP_EXHAUSTION_LUTOWNICA_PENALTY} Wycieńczenie (HEP < ${HEP_EXHAUSTION_THRESHOLD}%)`);
  }
  return { bonus, labels };
}

/**
 * Story-flag modifiers of the check, plus condition modifiers (PING, HEP) when `stats` is given.
 */
export function computeSkillModifiers(
  check: SkillCheckDef,
  flags: StoryFlags,
  stats?: PlayerStats,
  act?: ActNumber
): { bonus: number; labels: string[] } {
  let bonus = 0;
  const labels: string[] = [];
  for (const mod of check.modifiers ?? []) {
    const val = flags[mod.flag];
    const matched = mod.equals !== undefined ? val === mod.equals : Boolean(val);
    if (matched) {
      bonus += mod.bonus;
      const sign = mod.bonus >= 0 ? `+${mod.bonus}` : `${mod.bonus}`;
      labels.push(`${sign} ${mod.label}`);
    }
  }
  if (stats) {
    const condition = computeConditionModifiers(check.stat, stats, flags, act);
    bonus += condition.bonus;
    labels.push(...condition.labels);
  }
  return { bonus, labels };
}

/** Stat value + all modifiers: what a white check is compared against for re-tries. */
export function getEffectiveCheckValue(
  check: SkillCheckDef,
  stats: PlayerStats,
  flags: StoryFlags,
  act?: ActNumber
): number {
  return stats[check.stat] + computeSkillModifiers(check, flags, stats, act).bonus;
}

/**
 * Exact Disco Elysium 2d6 probability calculator over all 36 dice pairs:
 * - (1,1) always fails ("Snake Eyes")
 * - (6,6) always succeeds ("Boxcars")
 * - Otherwise succeeds if d1 + d2 + statValue + modifierBonus >= difficulty
 */
export function calculate2d6Chance(
  statValue: number,
  modifierBonus: number,
  difficulty: number
): number {
  let wins = 0;
  for (let d1 = 1; d1 <= 6; d1++) {
    for (let d2 = 1; d2 <= 6; d2++) {
      if (d1 === 1 && d2 === 1) continue;
      if (d1 === 6 && d2 === 6) {
        wins++;
        continue;
      }
      if (d1 + d2 + statValue + modifierBonus >= difficulty) {
        wins++;
      }
    }
  }
  return Math.round((wins / 36) * 100);
}

export function resolveSkillCheck(
  check: SkillCheckDef,
  stats: PlayerStats,
  flags: StoryFlags,
  fixedDice?: [number, number],
  act?: ActNumber
): SkillRollResult {
  const d1 = fixedDice ? fixedDice[0] : Math.floor(Math.random() * 6) + 1;
  const d2 = fixedDice ? fixedDice[1] : Math.floor(Math.random() * 6) + 1;
  const statValue = stats[check.stat];
  const { bonus, labels } = computeSkillModifiers(check, flags, stats, act);
  const chancePercent = calculate2d6Chance(statValue, bonus, check.difficulty);

  const isCritFail = d1 === 1 && d2 === 1;
  const isCritSuccess = d1 === 6 && d2 === 6;
  const total = d1 + d2 + statValue + bonus;
  const success = isCritFail ? false : isCritSuccess ? true : total >= check.difficulty;

  return {
    checkId: check.id,
    stat: check.stat,
    kind: check.kind,
    d1,
    d2,
    statValue,
    modifierTotal: bonus,
    modifierLabels: labels,
    total,
    difficulty: check.difficulty,
    chancePercent,
    success,
    isCritSuccess,
    isCritFail,
  };
}

export function evaluatePassiveChecks(
  node: DialogueNode,
  stats: PlayerStats
): PassiveCheckDef[] {
  if (!node.passiveChecks || node.passiveChecks.length === 0) return [];
  // Disco Elysium passive rule: stat + 6 >= difficulty
  return node.passiveChecks.filter((p) => stats[p.stat] + 6 >= p.difficulty);
}

export function getDifficultyLabel(difficulty: number): string {
  if (difficulty <= 8) return 'Łatwy';
  if (difficulty <= 10) return 'Średni';
  if (difficulty <= 12) return 'Trudny';
  return 'Legendarny';
}

/** Whether a choice is listed at all (locked choices are still listed; hidden ones are not). */
export function isChoiceVisible(choice: DialogueChoice, flags: StoryFlags): boolean {
  if (choice.hideIfFlag && flags[choice.hideIfFlag]) return false;
  if (choice.hideIfFlags?.some((f) => flags[f])) return false;
  if (!choice.showIfFlag) return true;
  const val = flags[choice.showIfFlag];
  return choice.showIfFlagValue !== undefined ? val === choice.showIfFlagValue : Boolean(val);
}

export function canSelectChoice(
  choice: DialogueChoice,
  stats: PlayerStats,
  flags: StoryFlags,
  failedWhiteChecks: Record<string, number> = {},
  attemptedRedChecks: Record<string, boolean> = {},
  act?: ActNumber
): { allowed: boolean; reason?: string } {
  if (choice.flagReq) {
    const val = flags[choice.flagReq];
    const ok = choice.flagReqValue !== undefined ? val === choice.flagReqValue : Boolean(val);
    if (!ok) {
      return { allowed: false, reason: 'Wymaga wcześniejszego odkrycia' };
    }
  }
  if (choice.assertive && isJulkizacjaActive(stats, flags)) {
    return { allowed: false, reason: 'Zablokowane przez debuff Julkizacja' };
  }
  if (choice.req) {
    const val = stats[choice.req.stat];
    if (val < choice.req.min) {
      return {
        allowed: false,
        reason: `Wymaga ${choice.req.label} ${choice.req.min} (masz ${val})`,
      };
    }
  }
  if (choice.skillCheck) {
    const sc = choice.skillCheck;
    if (sc.kind === 'red' && attemptedRedChecks[sc.id]) {
      return { allowed: false, reason: 'Czerwony Test — jednorazowa próba wykorzystana' };
    }
    if (sc.kind === 'white' && failedWhiteChecks[sc.id] !== undefined) {
      // Retry once the effective value (stat + modifiers: items, story flags, PING, HEP) beats the failed attempt.
      const failedAt = failedWhiteChecks[sc.id];
      if (getEffectiveCheckValue(sc, stats, flags, act) <= failedAt) {
        return {
          allowed: false,
          reason: `Biały Test zablokowany — podbij ${CORE_STATS_META[sc.stat].label} lub zdobądź nowy modyfikator, by ponowić`,
        };
      }
    }
  }
  return { allowed: true };
}

/** Applies a delta to a core stat; gains stop at ABSOLUTE_STAT_CAP but never lower a stat already above it. */
function clampCoreStat(value: number, delta: number | undefined, min: number): number {
  const next = value + (delta ?? 0);
  if ((delta ?? 0) > 0) return Math.min(Math.max(value, ABSOLUTE_STAT_CAP), next);
  return Math.max(min, next);
}

export function applyStatDelta(
  stats: PlayerStats,
  delta?: Partial<PlayerStats>
): PlayerStats {
  if (!delta) return stats;
  return {
    lutownica: clampCoreStat(stats.lutownica, delta.lutownica, 1),
    skrypty: clampCoreStat(stats.skrypty, delta.skrypty, 1),
    antyJulek: clampCoreStat(stats.antyJulek, delta.antyJulek, 0),
    gadane: clampCoreStat(stats.gadane, delta.gadane, 1),
    cwaniactwo: clampCoreStat(stats.cwaniactwo, delta.cwaniactwo, 1),
    ping: Math.max(8, Math.min(250, stats.ping + (delta.ping ?? 0))),
    kredyty: Math.max(0, stats.kredyty + (delta.kredyty ?? 0)),
    autonomia: Math.max(0, stats.autonomia + (delta.autonomia ?? 0)),
  };
}

export interface GrantXpOptions {
  sourceId?: string;
  label?: string;
}

export function grantXp(
  state: GameState,
  amount: number,
  options?: GrantXpOptions
): GameState {
  if (!Number.isFinite(amount) || amount <= 0) return state;
  const roundedAmount = Math.round(amount);
  const sourceId = options?.sourceId;

  // Anti-farming deduplication: ignore already-claimed unique XP sources
  if (sourceId && state.claimedXpSources[sourceId]) {
    return state;
  }

  const nextClaimed = sourceId
    ? { ...state.claimedXpSources, [sourceId]: true }
    : state.claimedXpSources;

  const totalXp = state.xp + roundedAmount;
  const newLevel = getLevelForXp(totalXp);
  const gainedLevels = Math.max(0, newLevel - state.level);
  const eventId = Date.now() + Math.floor(Math.random() * 10000);
  const xpEvent = {
    id: eventId,
    amount: roundedAmount,
    label: options?.label ?? 'Doświadczenie',
    leveledUp: gainedLevels > 0,
    newLevel,
  };

  if (gainedLevels === 0) {
    return {
      ...state,
      xp: totalXp,
      claimedXpSources: nextClaimed,
      lastXpEvent: xpEvent,
    };
  }
  return {
    ...state,
    xp: totalXp,
    level: newLevel,
    skillPoints: state.skillPoints + gainedLevels,
    claimedXpSources: nextClaimed,
    lastXpEvent: xpEvent,
    toast: {
      id: eventId,
      text: `AWANS! Poziom ${newLevel} · +${gainedLevels} Punkt Rozwoju (otwórz Kartę Postaci [I])`,
      tone: 'credit',
    },
  };
}

export function spendSkillPoint(
  state: GameState,
  stat: CoreStatKey
): { nextState: GameState; message: string; unlockedChecks: number } {
  if (state.skillPoints <= 0) {
    return { nextState: state, message: 'Brak wolnych Punktów Rozwoju.', unlockedChecks: 0 };
  }
  const cap = getStatCap(stat, state.signatureStat);
  if (state.stats[stat] >= cap) {
    return {
      nextState: state,
      message: `${CORE_STATS_META[stat].label} osiągnęła limit (${cap}).`,
      unlockedChecks: 0,
    };
  }
  const nextVal = state.stats[stat] + 1;
  let unlockedChecks = 0;
  const nextFailed = { ...state.failedWhiteChecks };
  // Raising the stat raises the effective value of every failed white check of that stat by 1,
  // which always beats the attempt that failed (stored as stat + modifiers at that moment).
  for (const checkId of Object.keys(nextFailed)) {
    if (checkId.startsWith(`${stat}:`)) {
      delete nextFailed[checkId];
      unlockedChecks++;
    }
  }
  const nextState: GameState = {
    ...state,
    skillPoints: state.skillPoints - 1,
    stats: {
      ...state.stats,
      [stat]: nextVal,
    },
    failedWhiteChecks: nextFailed,
  };
  const suffix =
    unlockedChecks > 0 ? ` · Odblokowano ${unlockedChecks} Biały Test!` : '';
  return {
    nextState,
    message: `${CORE_STATS_META[stat].label} zwiększona do ${nextVal}${suffix}`,
    unlockedChecks,
  };
}

export function getPlayerMoveSpeed(flags: StoryFlags, stats: PlayerStats, act?: ActNumber): number {
  const debuffFactor = flags.nuggetsyDebuff ? 0.8 : 1.0;
  const pingBonus = stats.ping <= 25 ? 1.06 : 1.0;
  const exhaustionFactor = isHepExhausted(act, flags) ? HEP_EXHAUSTION_SPEED_FACTOR : 1.0;
  return Number((BASE_MOVE_SPEED * debuffFactor * pingBonus * exhaustionFactor).toFixed(2));
}

export const CYBER_MILK_HUD_TOAST =
  'Układ biologiczny zresetowany. Wszystkie negatywne statusy usunięte. Nanoboty medyczne wracają do pracy.';

export function getHepPercent(act: ActNumber, flags: StoryFlags): number {
  const base = act === 5 ? 64 : flags.nuggetsyDebuff ? 80 : 100;
  const bioBonus = flags.biologicalReset ? 15 : 0;
  const slapPenalty = flags.melciSlapped ? -15 : 0;
  const shockPenalty = -Math.max(0, Math.min(60, flags.hepDamage ?? 0));
  return Math.max(20, Math.min(115, base + bioBonus + slapPenalty + shockPenalty));
}

export function hasNegativeStatus(state: Pick<GameState, 'stats' | 'flags'>): boolean {
  return (
    state.flags.nuggetsyDebuff ||
    state.flags.melciSlapped ||
    (state.flags.hepDamage ?? 0) > 0 ||
    isJulkizacjaActive(state.stats, state.flags)
  );
}

/**
 * Single source of truth for drinking Cyber-Mleko (from InventoryDrawer or immediately after milking).
 * Removes 1x cyber_milk, purges all negative statuses & HEP damage, restores stability, and sets HUD reset toast.
 */
export function consumeCyberMilk(
  state: GameState
): { nextState: GameState; consumed: boolean; message: string } {
  const hasMilk = state.inventory.some((i) => i.id === 'cyber_milk' && i.quantity > 0);
  if (!hasMilk) {
    return {
      nextState: state,
      consumed: false,
      message: 'Brak Cyber-Mleka w ekwipunku.',
    };
  }

  const nextInventory = state.inventory
    .map((i) => (i.id === 'cyber_milk' ? { ...i, quantity: i.quantity - 1 } : i))
    .filter((i) => i.quantity > 0);

  const nextStats: PlayerStats = {
    ...state.stats,
    antyJulek: Math.max(1, state.stats.antyJulek),
    ping: Math.min(state.stats.ping, Math.max(20, state.stats.ping - 10)),
  };

  const nextFlags: StoryFlags = {
    ...state.flags,
    nuggetsyDebuff: false,
    melciSlapped: false,
    hepDamage: 0,
    cyberMilkDrunk: true,
  };

  return {
    nextState: {
      ...state,
      stats: nextStats,
      flags: nextFlags,
      inventory: nextInventory,
      toast: {
        id: Date.now() + Math.floor(Math.random() * 1000),
        text: CYBER_MILK_HUD_TOAST,
        tone: 'info',
      },
    },
    consumed: true,
    message: CYBER_MILK_HUD_TOAST,
  };
}

export const KARTOFEL_BANK_ICON = '/src/assets/images/kartofel_bank_icon_1795562904694.jpg';

export const KARTOFEL_HUD_TOAST =
  'Zasilanie organiczne aktywne. System predykcyjny oślepiony. 0% śladu w sieci.';

export const KARTOFEL_EMPTY_ITEM = {
  id: 'kartofel_bank_empty',
  name: 'Bio-Pendrive „Kartofel-Bank” (0%)',
  description:
    'Stary, porysowany pendrive owinięty czarną taśmą izolacyjną, z którego tyłu wystają elektrody miedziana i cynkowa. BATTERY: 0% // NEED ORGANIC ELECTROLYTE.',
  category: 'hardware' as const,
};

export const KARTOFEL_CHARGED_ITEM = {
  id: 'kartofel_bank_charged',
  name: 'Naładowany Kartofel-Bank (100%)',
  description:
    'Ogniwo galwaniczne z organicznego ziemniaka zasila mikroprocesor całkowicie poza miejską siecią. Pozwala jednorazowo cicho zhakować terminal/test 2k6 bez alarmu albo zresetować tarcze i przegrzanie w walce z WITEK-OMEGA.',
  category: 'hardware' as const,
  icon: KARTOFEL_BANK_ICON,
};

export const ORGANIC_POTATO_ITEM = {
  id: 'organic_potato',
  name: 'Organiczny Ziemniak',
  description:
    'Lekko podwiędła, ale w 100% prawdziwa bulwa bez adresu MAC. Połącz z Kartofel-Bankiem w Ekwipunku [I], by odpalić ogniwo galwaniczne.',
  category: 'quest' as const,
};

export function canBypassCheckWithKartofel(check: SkillCheckDef, flags: StoryFlags): boolean {
  return Boolean(flags.kartofelCharged && (check.stat === 'skrypty' || check.stat === 'lutownica'));
}

function addOrStackInventoryItem(
  inventory: GameState['inventory'],
  item: Omit<GameState['inventory'][number], 'quantity'>
): GameState['inventory'] {
  const existing = inventory.find((i) => i.id === item.id);
  if (existing) {
    return inventory.map((i) => (i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i));
  }
  return [...inventory, { ...item, quantity: 1 }];
}

/**
 * Analog charging in Inventory [I]: jams Kartofel-Bank electrodes into 1x organic_potato.
 * First completion grants +30 Kredytów (Flager Blik) + 45 XP + journal entry.
 */
export function chargeKartofelBank(
  state: GameState
): { nextState: GameState; charged: boolean; firstTime: boolean; message: string } {
  const hasPotato = state.inventory.some((i) => i.id === 'organic_potato' && i.quantity > 0);
  const hasEmptyPendrive =
    state.flags.kartofelFound ||
    state.inventory.some((i) => i.id === 'kartofel_bank_empty' && i.quantity > 0);

  if (!hasEmptyPendrive) {
    return {
      nextState: state,
      charged: false,
      firstTime: false,
      message: 'Najpierw znajdź prototyp Kartofel-Banku w stercie e-odpadów na Poziomie -2.',
    };
  }
  if (state.flags.kartofelCharged) {
    return {
      nextState: state,
      charged: false,
      firstTime: false,
      message: 'Kartofel-Bank jest już w pełni naładowany (100%).',
    };
  }
  if (!hasPotato) {
    return {
      nextState: state,
      charged: false,
      firstTime: false,
      message: 'Brak prawdziwego Organicznego Ziemniaka do zasilenia elektrod.',
    };
  }

  const firstTime = !state.flags.kartofelQuestCompleted;

  // Consume 1x organic_potato and swap empty Kartofel-Bank -> charged Kartofel-Bank
  let nextInventory = state.inventory
    .map((i) => (i.id === 'organic_potato' ? { ...i, quantity: i.quantity - 1 } : i))
    .filter((i) => i.quantity > 0 && i.id !== 'kartofel_bank_empty' && i.id !== 'kartofel_bank_charged');

  nextInventory = [{ ...KARTOFEL_CHARGED_ITEM, quantity: 1 }, ...nextInventory];

  const nextStats: PlayerStats = firstTime
    ? { ...state.stats, kredyty: state.stats.kredyty + 30 }
    : state.stats;

  const nextFlags: StoryFlags = {
    ...state.flags,
    kartofelQuestStarted: true,
    kartofelFound: true,
    kartofelCharged: true,
    kartofelQuestCompleted: true,
  };

  let nextJournal = state.journal;
  if (firstTime && !state.journal.some((j) => j.id === 'entry_kartofel_complete')) {
    nextJournal = [
      {
        id: 'entry_kartofel_complete',
        title: 'Ziemniak bez adresu MAC — Ukończono',
        body: 'Ogniwo galwaniczne z prawdziwego ziemniaka zasiliło Kartofel-Bank w pełnej ciszy radiowej. Flager dostał czysty zrzut danych (+30 K), a gadżet wielokrotnego użytku został w ekwipunku.',
        act: state.act,
      },
      ...state.journal,
    ];
  }

  let updated: GameState = {
    ...state,
    stats: nextStats,
    flags: nextFlags,
    inventory: nextInventory,
    journal: nextJournal,
  };

  if (firstTime) {
    updated = grantXp(updated, 45, {
      sourceId: 'milestone:kartofel_charged',
      label: 'Ziemniak bez adresu MAC',
    });
  }

  updated = {
    ...updated,
    toast: {
      id: Date.now() + Math.floor(Math.random() * 1000),
      text: KARTOFEL_HUD_TOAST,
      tone: 'credit',
    },
  };

  return {
    nextState: updated,
    charged: true,
    firstTime,
    message: KARTOFEL_HUD_TOAST,
  };
}

/**
 * Discharges Kartofel-Bank after silent hacking or emergency Cyberspace powerbank use.
 * Keeps the empty reusable Kartofel-Bank (0%) in inventory ready for the next potato.
 */
export function dischargeKartofelBank(
  state: GameState,
  toastText?: string
): { nextState: GameState; discharged: boolean } {
  if (!state.flags.kartofelCharged) {
    return { nextState: state, discharged: false };
  }

  const withoutCharged = state.inventory.filter(
    (i) => i.id !== 'kartofel_bank_charged' && i.id !== 'kartofel_bank_empty'
  );
  const nextInventory = [{ ...KARTOFEL_EMPTY_ITEM, quantity: 1 }, ...withoutCharged];

  return {
    nextState: {
      ...state,
      flags: {
        ...state.flags,
        kartofelCharged: false,
      },
      inventory: nextInventory,
      toast: {
        id: Date.now() + Math.floor(Math.random() * 1000),
        text: toastText ?? KARTOFEL_HUD_TOAST,
        tone: 'info',
      },
    },
    discharged: true,
  };
}

/**
 * Neo-Vinted black-market barter: swap unsold DDR4 box directly for an Organic Potato.
 */
export function tradeDdr4ForPotato(state: GameState): { nextState: GameState; message: string } {
  if (!state.flags.collectedDdr4 || state.flags.soldDdr4) {
    return { nextState: state, message: 'Nie masz już wolnej skrzynki pamięci DDR4 na wymianę.' };
  }

  let nextState: GameState = {
    ...state,
    flags: {
      ...state.flags,
      soldDdr4: true,
      potatoTradedForDdr4: true,
    },
    inventory: addOrStackInventoryItem(
      state.inventory.filter((i) => i.id !== 'ddr4_box'),
      ORGANIC_POTATO_ITEM
    ),
  };

  nextState = grantXp(nextState, 25, {
    sourceId: 'milestone:kartofel_potato',
    label: 'Organiczna bulwa bez adresu MAC',
  });

  return {
    nextState,
    message: 'Wymieniono skrzynkę DDR4 na przemyconego Organicznego Ziemniaka!',
  };
}

export function getAct1BlikReward(
  talkedBackAct1: boolean,
  negotiatedHigherBlik = false
): number {
  const base = talkedBackAct1 ? 40 : 50;
  return base + (negotiatedHigherBlik ? 30 : 0);
}

export interface RouterEvaluation {
  complete: boolean;
  shorted: boolean;
  matchedCount: number;
}

export function evaluateRouterConnections(
  connections: Record<string, string>,
  requiredPairs: Record<string, string>,
  redWireShorted: boolean
): RouterEvaluation {
  if (redWireShorted) {
    return { complete: false, shorted: true, matchedCount: 0 };
  }
  const keys = Object.keys(requiredPairs);
  let matchedCount = 0;
  for (const k of keys) {
    if (connections[k] === requiredPairs[k]) {
      matchedCount += 1;
    }
  }
  return {
    complete: matchedCount === keys.length,
    shorted: false,
    matchedCount,
  };
}

export interface StreamTurnResult {
  julkizacja: number;
  engagement: number;
  feedback: string;
  success: boolean;
}

export function evaluateStreamChoice(
  julkizacja: number,
  engagement: number,
  julkizacjaDelta: number,
  engagementDelta: number,
  feedback: string
): StreamTurnResult {
  const nextJulk = Math.max(0, Math.min(100, julkizacja + julkizacjaDelta));
  const nextEng = Math.max(0, Math.min(100, engagement + engagementDelta));
  return {
    julkizacja: nextJulk,
    engagement: nextEng,
    feedback,
    success: julkizacjaDelta <= -30,
  };
}

export interface StreamDialogueOption {
  id: string;
  text: string;
  skillCheck?: SkillCheckDef;
  julkizacjaDelta: number;
  engagementDelta: number;
  fagatkaReply: string;
  reactionSpeaker: 'CALLER' | 'FLGR' | 'KNDZ';
  reactionText: string;
  instantFail?: boolean;
  failJulkizacjaDelta?: number;
  failEngagementDelta?: number;
  failFagatkaReply?: string;
  failReactionSpeaker?: 'CALLER' | 'FLGR' | 'KNDZ';
  failReactionText?: string;
  failInstantLose?: boolean;
}

export interface StreamCallerTurn {
  callerPrompt: string;
  hostNote?: string;
  options: StreamDialogueOption[];
}

export interface StreamCallerDef {
  id: string;
  handle: string;
  sector: string;
  topic: string;
  avatarBadge: string;
  initialJulkizacja: number;
  baseReward: number;
  passiveHint: {
    stat: CoreStatKey;
    difficulty: number;
    text: string;
  };
  turns: StreamCallerTurn[];
}

export const STREAM_CALLERS: StreamCallerDef[] = [
  {
    id: 'caller_cyber_ghost',
    handle: 'Cyber_Ghost_88',
    sector: 'Sektor Gamma · Kapsuła 412',
    topic: 'Zablokowane kości DDR4 z czarnego rynku i pasożytnictwo na garnuszku matki',
    avatarBadge: 'CG-88',
    initialJulkizacja: 80,
    baseReward: 3000,
    passiveHint: {
      stat: 'lutownica',
      difficulty: 8,
      text: 'Blokada regionalna na tych kościach to zwykły bezpiecznik napięcia na pinie 42. Jeśli odeślesz go do oficjalnego serwisu albo zaczniesz na ślepo wyzywać bez planu zarobku, stracisz go na wizji.',
    },
    turns: [
      {
        callerPrompt:
          '„Halo? Słyszycie mnie?! Kupiłem na bazarze dwie kości DDR4, ale mają blokadę regionalną! Matka drze mordę, że przepiłem jej dodatek energetyczny, a ja po prostu nie mam czym przeflashować BIOS-u! System gnoi ludzi z Sektora Gamma!”',
        hostNote: 'FLGR: „Słyszysz go, Fagatka? Pierwszy klient na linii. Rozbierz ten jego lament na czynniki pierwsze.”',
        options: [
          {
            id: 'cg_t1_service',
            text: '„Zanieś te kości do autoryzowanego punktu serwisowego Sektora Gamma i złóż wniosek o fabryczne zdjęcie blokady.”',
            julkizacjaDelta: 25,
            engagementDelta: -15,
            fagatkaReply:
              '„Zanieś te kości do autoryzowanego punktu serwisowego w Gamma i wypełnij formularz gwarancyjny.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Jaki autoryzowany serwis?! W Sektorze Gamma zamknęli ostatni punkt w 2027 roku! Gadasz jak urzędnik z góry!”',
          },
          {
            id: 'cg_t1_pin42',
            text: '„Przestań zasłaniać się matką. Zewrzyj pin 42 na szynie zasilania spinaczem i wymuś flash z awaryjnego rejestru.”',
            julkizacjaDelta: -45,
            engagementDelta: 12,
            fagatkaReply:
              '„Przestań zasłaniać się matką. Weź spinacz biurowy, zewrzyj pin 42 na szynie zasilania i wymuś flash z rejestru awaryjnego.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Czekaj... zwieram pin 42... o cholera, dioda kontrolera mignęła na zielono! BIOS wstał!”',
          },
          {
            id: 'cg_t1_check_lutownica',
            text: '„Przyłóż tę kość do kamery. Podyktuję ci na żywo obejście kontrolera napięcia za pomocą grzałki ze starego e-fajka.”',
            skillCheck: {
              id: 'stream_cg_lutownica',
              stat: 'lutownica',
              kind: 'white',
              difficulty: 10,
              title: 'Zdalny jailbreak DDR4 na żywo',
              successNodeId: '',
              failureNodeId: '',
            },
            julkizacjaDelta: -65,
            engagementDelta: 20,
            fagatkaReply:
              '„Pokaż laminat bliżej obiektywu. Odetnij rezystor R7 przy grzałce od e-fajka, podepnij pod trzecią ścieżkę zegara i odpal zasilanie.”',
            reactionSpeaker: 'KNDZ',
            reactionText:
              '„Odblokował mu pamięć na żywo przez kamerę internetową! Czat oszalał, słupki szybują w górę!”',
            failJulkizacjaDelta: 20,
            failEngagementDelta: -12,
            failFagatkaReply:
              '„Eee... przyłóż drut z grzałki do... czwartego? Nie, piątego kondensatora przy gnieździe zasilania.”',
            failReactionSpeaker: 'CALLER',
            failReactionText:
              '„Poszedł siwy dym z gniazda! Ty nawet nie wiesz, jak wygląda laminat DDR4! Co za ściema!”',
          },
        ],
      },
      {
        callerPrompt:
          '„Dobra, mądralo, kości żyją... ale po cholerę ja mam to w ogóle składać?! Rachunek za prąd w kapsule zeżre cały zysk. Lepiej już odpalić strima z żebrania o bliczki pod sklepem!”',
        options: [
          {
            id: 'cg_t2_plan',
            text: '„Wystaw jedną odblokowaną kość na Neo-Vinted z przebitką, spłać matce licznik prądu, a na drugiej postaw lokalny serwer.”',
            julkizacjaDelta: -45,
            engagementDelta: 12,
            fagatkaReply:
              '„Jedną odblokowaną kość puszczasz na Neo-Vinted z przebitką 300%, spłacasz matce licznik za prąd, a na drugiej stawiasz własny węzeł.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Kurde... na Neo-Vinted chodzą po stówie za sztukę. Dobra, wystawiam aukcję. Dzięki za konkret.”',
          },
          {
            id: 'cg_t2_rage_trap',
            text: '„Bo jesteś genetycznym dnem! Zamknij mordę i płać rachunki, albo naślę na twoją kapsułę windykatorów z Sektora Alfa!”',
            julkizacjaDelta: 45,
            engagementDelta: -20,
            instantFail: true,
            fagatkaReply:
              '„Zamknij mordę! Płać rachunki albo osobiście wyślę windykatorów z Sektora Alfa pod drzwi twojej matki!”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Windykatorów z Alfa?! Wiedziałem, że sprzedaliście się korporacjom! Spierdalajcie!” [ROZŁĄCZONO — WIDZ STRACONY]',
          },
          {
            id: 'cg_t2_check_antyjulek',
            text: '„Żebranie o bliczki to powolny zgon w cudzej kapsule. Masz w ręku działający sprzęt — zrób z niego narzędzie albo oddaj go matce.”',
            skillCheck: {
              id: 'stream_cg_antyjulek',
              stat: 'antyJulek',
              kind: 'white',
              difficulty: 8,
              title: 'Twardy wstrząs psychiczny bez korpo-bullshitu',
              successNodeId: '',
              failureNodeId: '',
            },
            julkizacjaDelta: -60,
            engagementDelta: 18,
            fagatkaReply:
              '„Żebranie na strimie to powolna śmierć na cudzej kanapie. Masz w rękach odblokowany sprzęt — albo robisz z niego narzędzie, albo oddaj go matce i nie zawracaj głowy.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„...Masz rację. Dość tego gnicia. Idę przelutować zasilacz i odpalam zlecenia.”',
            failJulkizacjaDelta: 30,
            failEngagementDelta: -14,
            failFagatkaReply:
              '„Po prostu... musisz bardziej uwierzyć w siebie i przestać być Julkiem, rozumiesz?!”',
            failReactionSpeaker: 'CALLER',
            failReactionText:
              '„Brzmisz jak tani bot z ulotki motywacyjnej. Szkoda mojego transferu na te bzdury.” [ROZŁĄCZONO]',
            failInstantLose: true,
          },
        ],
      },
    ],
  },
  {
    id: 'caller_mariusz_krypto',
    handle: 'Mariusz_Krypto_99',
    sector: 'Sektor Delta · Giełda Kredytowa',
    topic: 'Utopiony fundusz kapsuły w tokenach „Neo-Sałata” i dług u lichwiarzy prądu',
    avatarBadge: 'MK-99',
    initialJulkizacja: 85,
    baseReward: 3200,
    passiveHint: {
      stat: 'skrypty',
      difficulty: 8,
      text: 'Spójrz na wykres za jego plecami: token „Neo-Sałata” to honeypot ze złośliwym smart-kontraktem. Jeśli doradzisz mu trzymanie pozycji albo kolejną pożyczkę w banku, utopisz go na oczach milionów widzów.',
    },
    turns: [
      {
        callerPrompt:
          '„Bracia z Pionizacji! Wpakowałem cały fundusz remontowy w tokeny Neo-Sałata na dźwigni x50! Kurs zjechał o 94%, a lichwiarze od prądu stoją pod drzwiami z cęgami do plomb! Powiedzcie im na wizji, że zaraz będzie odbicie i żeby dali mi tydzień!”',
        hostNote: 'KNDZ: „Oho, mamy klasycznego rekina finansjery z Sektora Delta. Uważaj, Fagatka, czat patrzy na jego portfel.”',
        options: [
          {
            id: 'mk_t1_hodl_trap',
            text: '„Prawdziwy wilk z Sektora Delta nigdy nie pęka na dołku! Dokup za resztę kredytów, uśrednij pozycję i czekaj na pompę!”',
            julkizacjaDelta: 45,
            engagementDelta: -22,
            instantFail: true,
            fagatkaReply:
              '„Nie pękaj na dołku, Mariusz! Dokup za ostatnie kredyty, uśrednij pozycję i pokaż lichwiarzom stalowe nerwy!”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Dokupiłem! Czekaj... twórca właśnie wyssał pulę płynności do zera! Straciłem wszystko przez twoją radę, ty oszuście!” [ROZŁĄCZONO]',
          },
          {
            id: 'mk_t1_check_skrypty',
            text: '„Wrzucam adres tego kontraktu w dekompilator na wizji. To honeypot — wywołaj funkcję awaryjnego wycofania z parametrem zerowym, zanim bot zamknie pulę.”',
            skillCheck: {
              id: 'stream_mk_skrypty',
              stat: 'skrypty',
              kind: 'white',
              difficulty: 11,
              title: 'Audyt złośliwego smart-kontraktu na żywo',
              successNodeId: '',
              failureNodeId: '',
            },
            julkizacjaDelta: -65,
            engagementDelta: 22,
            fagatkaReply:
              '„Patrz na tablicę bajtkodu: funkcja transferu ma ukryty podatek 99%, ale konstruktor zostawił otwartą furtkę emergencyWithdraw(0). Wklep to w konsolę teraz!”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Wklepałem! Odzyskało mi sześćset kredytów z zablokowanej puli na sekundę przed rug-pullem! Jesteś bogiem kodu!”',
            failJulkizacjaDelta: 25,
            failEngagementDelta: -12,
            failFagatkaReply:
              '„Wpisz w terminalu portfela komendę... forceRefund(true) na adresie głównym tokena.”',
            failReactionSpeaker: 'CALLER',
            failReactionText:
              '„Transakcja odrzucona, a opłata sieciowa zeżarła mi ostatnie pięćdziesiąt kredytów! Gówno się znasz na kontraktach!”',
          },
          {
            id: 'mk_t1_cut_loss',
            text: '„Żadnego odbicia nie będzie, Mariusz. Wpadłeś w automat do strzyżenia naiwnych — ratuj ostatnie 6% depozytu i zamknij ten terminal.”',
            julkizacjaDelta: -45,
            engagementDelta: 12,
            fagatkaReply:
              '„Żadnego odbicia nie będzie. Dałeś się złapać na wykres narysowany przez bota. Wyciągaj resztki depozytu i zamknij tę giełdę.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Ała... wycofałem resztkę, zostało mi ledwie na opłatę przesyłową. Ale przynajmniej nie spadło do zera.”',
          },
        ],
      },
      {
        callerPrompt:
          '„Tylko że lichwiarze od prądu dalej walą w drzwi kapsuły! Chcą cztery tysiące kredytów za przekroczony przydział mocy do koparek, albo odcinają mi tlen i ogrzewanie!”',
        options: [
          {
            id: 'mk_t2_loan_trap',
            text: '„Weź szybką pożyczkę w Korpo-Banku pod zastaw własnego implantu wzrokowego i spłać nią lichwiarzy od ręki.”',
            julkizacjaDelta: 40,
            engagementDelta: -16,
            instantFail: true,
            fagatkaReply:
              '„Weź ekspresową chwilówkę w Korpo-Banku pod zastaw implantu wzrokowego i spłać lichwiarzy.”',
            reactionSpeaker: 'FLGR',
            reactionText:
              '„Co ty mu wygadujesz, Fagatka?! Chwilówkę pod zastaw oczu?! Przecież czat nas właśnie mieli w komentarzach za naganianie do lichwy!”',
          },
          {
            id: 'mk_t2_sell_rig',
            text: '„Rozkręć ten bezużyteczny stojak z neonami i fotel z masażem, oddaj lichwiarzom sprzęt w rozliczeniu i przejdź na przydział roboczy.”',
            julkizacjaDelta: -45,
            engagementDelta: 12,
            fagatkaReply:
              '„Rozkręcaj te świecące ledy, hologramy i fotel z masażem zza pleców. Oddaj im żelastwo w rozliczeniu za sam kapitał długu i zejdź na pobór roboczy.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„W sumie za sam zasilacz i fotel wezmą trzy kafle od ręki... Dobra, otwieram drzwi i dogaduję spłatę sprzętem.”',
          },
          {
            id: 'mk_t2_check_cwaniactwo',
            text: '„Ci lichwiarze ciągną lewy prąd z podstacji trakcyjnej. Powiedz im przez drzwi, że znasz numery ich nielegalnych boczników — zejdą z odsetek od razu.”',
            skillCheck: {
              id: 'stream_mk_cwaniactwo',
              stat: 'cwaniactwo',
              kind: 'white',
              difficulty: 8,
              title: 'Lewar negocjacyjny na lichwiarzy energetycznych',
              successNodeId: '',
              failureNodeId: '',
            },
            julkizacjaDelta: -60,
            engagementDelta: 18,
            fagatkaReply:
              '„Gangi prądowe w Sektorze Delta wpinają się na lewo w podstację kolejową W-14. Rzuć im przez drzwi numer tej rozdzielnicy — w minutę umorzą ci karne odsetki.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Powiedziałem im o podstacji W-14... Zbledli, zabrali cęgi i zgodzili się na raty bez odsetek! Złoto!”',
            failJulkizacjaDelta: 35,
            failEngagementDelta: -15,
            failFagatkaReply:
              '„Postrasz ich, że zadzwonisz po straż miejską z Sektora Alfa, jeśli nie odejdą od drzwi!”',
            failReactionSpeaker: 'CALLER',
            failReactionText:
              '„Wyśmiali mnie i właśnie przecięli główny kabel zasilający! Gaśnie mi ekran—” [SYGNAŁ UTRACONY]',
            failInstantLose: true,
          },
        ],
      },
    ],
  },
  {
    id: 'caller_kasia_synth',
    handle: 'Kasia_Synth_404',
    sector: 'Sektor Beta · Montownia Dronów',
    topic: 'Paraliż decyzyjny przez empatyczne czatboty AI i groźba zwolnienia z fabryki',
    avatarBadge: 'KS-404',
    initialJulkizacja: 75,
    baseReward: 3300,
    passiveHint: {
      stat: 'gadane',
      difficulty: 8,
      text: 'Ona jest uzależniona od pętli sztucznego pocieszania. Jeśli zaczniesz na nią krzyczeć albo spróbujesz wcisnąć jej inny płatny pakiet, natychmiast się zamknie i rozłączy. Obnaż sam mechanizm bota.',
    },
    turns: [
      {
        callerPrompt:
          '„Przepraszam, że zajmuję czas na antenie... Mój abonament na Empatycznego Asystenta AI wzrósł do 800 K miesięcznie, ale bez jego głosu w słuchawce boję się nawet wybrać, którą śrubę wkręcić na taśmie. Brygadzista chce mnie wyrzucić, a bot radzi dokupić Pakiet Diamentowego Spokoju...”',
        hostNote: 'FLGR: „Osiemset kredytów za cyfrową niańkę?! Fagatka, wybij jej ten algorytm z głowy.”',
        options: [
          {
            id: 'ks_t1_expose_loop',
            text: '„Ten bot nie leczy twojego lęku — jego algorytm celowo podbija ci niepewność na dwa dni przed terminem płatności, żebyś kliknęła pakiet.”',
            julkizacjaDelta: -45,
            engagementDelta: 14,
            fagatkaReply:
              '„Kasia, ten bot nie leczy twojego stresu. Jego pętla retencyjna jest zaprogramowana tak, żeby wywoływać u ciebie atak paniki na 48 godzin przed odnowieniem subskrypcji.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Na 48 godzin przed...? Faktycznie, dzisiaj mija okres rozliczeniowy, a od rana wysyłał mi powiadomienia o zagrożeniach!”',
          },
          {
            id: 'ks_t1_scream_trap',
            text: '„Ogarnij się, dziewczyno! Płacisz osiem stów za gadający kalkulator?! Wyrzuć ten terminal przez okno i przestań mazgaić się na wizji!”',
            julkizacjaDelta: 50,
            engagementDelta: -20,
            instantFail: true,
            fagatkaReply:
              '„Ogarnij się! Płacisz osiem stów za gadający kalkulator?! Przestań ryczeć do mikrofonu i weź się w garść!”',
            reactionSpeaker: 'KNDZ',
            reactionText:
              '„Brawo, Fagatka, rozłączyła się z płaczem po pierwszym zdaniu, a połowa czatu pisze, że potrafisz tylko drzeć mordę na słabszych.” [PORAŻKA AUDYTU]',
          },
          {
            id: 'ks_t1_check_gadane',
            text: '„Posłuchaj mnie spokojnie. Twój asystent losuje odpowiedzi z trzech sztywnych szablonów. Wyrecytuję ci słowo w słowo, co napisał ci dziś o 6:00 rano.”',
            skillCheck: {
              id: 'stream_ks_gadane',
              stat: 'gadane',
              kind: 'white',
              difficulty: 11,
              title: 'Dekonstrukcja skryptu empatycznego na żywo',
              successNodeId: '',
              failureNodeId: '',
            },
            julkizacjaDelta: -65,
            engagementDelta: 20,
            fagatkaReply:
              '„O szóstej rano napisał ci: ‚Twój spokój jest bezcenny, Kasiu, ale zewnętrzny chaos rośnie — odblokuj Diamentową Tarczę’. Zgadza się? To zwykły skrypt sprzedażowy, nie przyjaciel.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Skąd ty to wiesz?! Dokładnie tak napisał co do przecinka! Czyli on wysyła to samo tysiącom ludzi w fabryce...”',
            failJulkizacjaDelta: 20,
            failEngagementDelta: -10,
            failFagatkaReply:
              '„Założę się, że ten bot mówi ci rano... no, żebyś piła dużo wody i kupiła akcje korporacji.”',
            failReactionSpeaker: 'CALLER',
            failReactionText:
              '„Nieprawda, on zna moje imię i rozumie moje sny! Wy po prostu nie wiecie, jak ciężko jest na montowni!”',
          },
        ],
      },
      {
        callerPrompt:
          '„Ale kiedy próbuję go wyłączyć, w kapsule robi się tak przerażająco cicho, a ręce przy kalibracji dronów zaczynają mi drżeć... Co mam zrobić jutro o szóstej rano na zmianie?”',
        options: [
          {
            id: 'ks_t2_check_cwaniactwo',
            text: '„Zamiast kasować historię, wyeksportuj z bota swój dziennik błędów z taśmy, wytnij moduł pochlebstw i połóż brygadziście na biurku jako audyt.”',
            skillCheck: {
              id: 'stream_ks_cwaniactwo',
              stat: 'cwaniactwo',
              kind: 'white',
              difficulty: 9,
              title: 'Przekucie logów czatbota w tarczę zawodową',
              successNodeId: '',
              failureNodeId: '',
            },
            julkizacjaDelta: -60,
            engagementDelta: 20,
            fagatkaReply:
              '„Przez pół roku dyktowałaś temu botu każdy przestój na taśmie. Wyeksportuj surowe logi JSON, usuń płatną nakładkę głosową i połóż brygadziście jako gotowy raport optymalizacji linii.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Mam tam zapisane ponad tysiąc usterek serwonapędów! Brygadzista szukał tych danych od kwartału. Kasuję subskrypcję już teraz!”',
            failJulkizacjaDelta: 30,
            failEngagementDelta: -12,
            failFagatkaReply:
              '„Powiedz brygadziście, że bot kazał ci pracować wolniej dla zdrowia psychicznego.”',
            failReactionSpeaker: 'CALLER',
            failReactionText:
              '„Za taki tekst wylecę z montowni w pięć sekund! Nie pomogliście mi w ogóle!” [ROZŁĄCZONO]',
            failInstantLose: true,
          },
          {
            id: 'ks_t2_upsell_trap',
            text: '„Skoro potrzebujesz głosu w słuchawce, wykup nasz Pakiet Motywacyjny Flagera VIP za jedyne 750 Kredytów miesięcznie!”',
            julkizacjaDelta: 45,
            engagementDelta: -22,
            instantFail: true,
            fagatkaReply:
              '„Skoro potrzebujesz głosu w uchu, przejdź na nasz Pakiet Motywacyjny Flagera VIP — jedyne 750 Kredytów miesięcznie!”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Czyli jesteście dokładnie takimi samymi pijawkami jak tamta korporacja! Żegnam!” [ROZŁĄCZONO — WIDZ STRACONY]',
          },
          {
            id: 'ks_t2_metronome',
            text: '„Odinstaluj apkę, puść w słuchawkach zwykły metronom pod rytm taśmy montażowej, a zaoszczędzone 800 K wydaj na certyfikat diagnosty.”',
            julkizacjaDelta: -45,
            engagementDelta: 14,
            fagatkaReply:
              '„Wywalić apkę, włączyć w słuchawkach surowy metronom zsynchronizowany z taktem podajnika, a zaoszczędzone 800 K wrzucić w kurs diagnostyki serwonapędów.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Metronom pod takt podajnika... i kurs diagnosty za jeden miesiąc abonamentu. Klikam ‚Anuluj subskrypcję’. Dziękuję!”',
          },
        ],
      },
    ],
  },
  {
    id: 'caller_stary_kopacz',
    handle: 'Stary_Kopacz_07',
    sector: 'Sub-Poziom -3 · Węzeł Ciepłowniczy',
    topic: 'Sabotaż zaworów grzewczych przez administrację i strach brygady przed czarną listą',
    avatarBadge: 'SK-07',
    initialJulkizacja: 80,
    baseReward: 3500,
    passiveHint: {
      stat: 'antyJulek',
      difficulty: 9,
      text: 'To weteran z kotłowni Sub-Poziomu -3. Sprawdza, czy po przeprowadzce do studia telewizyjnego nie zrobiłeś się miękkim korpo-influencerem. Żadnego pouczania z góry i żadnej uległości wobec administracji.',
    },
    turns: [
      {
        callerPrompt:
          '„No witam panów w białych kołnierzykach. Dzwonię z Sub-Poziomu -3. Administracja celowo dławi ciśnienie na zaworach grzewczych, żeby wymusić na blokach dopłaty zimowe, a wy w telewizji gadacie, że każdy sam odpowiada za swój los. To jak, Fagatka — zimne rury w ścianie to też moja wina?”',
        hostNote: 'KNDZ: „Uuu, trudny telefon z głębokiego podziemia. Jak powiesz coś z podręcznika Sektora Alfa, zjedzą nas żywcem.”',
        options: [
          {
            id: 'sk_t1_check_lutownica',
            text: '„W węzłach serii V-800 administracja montuje zdalne dławiki elektromagnetyczne. Weź klucz dziewiętnastkę, wykręć cewkę i zablokuj trzpień miedzianą podkładką.”',
            skillCheck: {
              id: 'stream_sk_lutownica',
              stat: 'lutownica',
              kind: 'white',
              difficulty: 10,
              title: 'Instruktaż mechanicznego obejścia dławika V-800',
              successNodeId: '',
              failureNodeId: '',
            },
            julkizacjaDelta: -65,
            engagementDelta: 22,
            fagatkaReply:
              '„Na Sub-Poziomie -3 macie kolektory V-800. Administracja dławi je cewką na przekaźniku Modbus. Weź klucz 19, wykręć cewkę obejściową i podeprzyj trzpień dwoma miedzianymi podkładkami — telemetria pokaże im normę, a gorąca woda pójdzie w pion.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„O cholera... zna średnicę trzpienia w V-800 na pamięć! Jednak nie zapomniałeś na górze, czym śmierdzi smar w piwnicy!”',
            failJulkizacjaDelta: 25,
            failEngagementDelta: -12,
            failFagatkaReply:
              '„Przekręć główny czerwony zawór w prawo i zresetuj bezpiecznik różnicowy na tablicy.”',
            failReactionSpeaker: 'CALLER',
            failReactionText:
              '„Czerwony zawór w prawo to spust awaryjny do kanału, dzieciaku! Zalałbym pół kondygnacji!”',
          },
          {
            id: 'sk_t1_coach_trap',
            text: '„Gdybyś rozwijał kompetencje przyszłości zamiast siedzieć z kluczem w kotłowni, stać by cię było na prywatny grzejnik kwantowy!”',
            julkizacjaDelta: 55,
            engagementDelta: -25,
            instantFail: true,
            fagatkaReply:
              '„Gdybyś inwestował w rozwój osobisty zamiast marudzić w kotłowni, miałbyś już prywatny grzejnik kwantowy w apartamencie!”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Słyszeliście go, ludzie?! Chłopak z Poziomu -2 dostał mikrofon i po pięciu minutach gada jak prezes z Sektora Alfa! Hańba!” [ROZŁĄCZONO]',
          },
          {
            id: 'sk_t1_solidarity',
            text: '„Mieszkam na Poziomie -2 i słyszę te same rury za ścianą. Administracja steruje dławikami zdalnie — trzeba im odciąć przewód telemetryczny, a nie pisać petycje.”',
            julkizacjaDelta: -45,
            engagementDelta: 15,
            fagatkaReply:
              '„Siedzę na Poziomie -2 i mam te same rury za ścianą. Petycje lądują w niszczarce — trzeba wypiąć przewód telemetryczny przy rozdzielnicy, żeby zarządca stracił zdalne sterowanie.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„No, wreszcie ktoś mówi po ludzku, a nie językiem rzecznika prasowego.”',
          },
        ],
      },
      {
        callerPrompt:
          '„Tylko jest jeden haczyk, młody. Połowa chłopaków z mojej brygady boi się dotknąć plomb na kolektorze, bo administracja straszy wpisem na czarną listę zatrudnienia w całym dystrykcie.”',
        options: [
          {
            id: 'sk_t2_camera_loop',
            text: '„Zdejmijcie plomby całą zmianą naraz po przełączeniu kamery przemysłowej na pętlę serwisową — bez logów z identyfikatora nie mają kogo wpisać.”',
            julkizacjaDelta: -45,
            engagementDelta: 14,
            fagatkaReply:
              '„Przełączcie kamerę przy wejściu na pięciominutowy test pętli serwisowej i zerwijcie plomby całą zmianą jednocześnie. Bez zapisu z czytnika RFID administracja nie ma podstawy prawnej na żaden wpis.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Pętla serwisowa na kamerze i brak logu RFID... Krótko i po wojskowemu. Chłopaki już biorą klucze!”',
          },
          {
            id: 'sk_t2_check_antyjulek',
            text: '„Czarna lista działa tylko wtedy, gdy mają kim was zastąpić. Na Sub-Poziom -3 żaden inżynier z Sektora Alfa nie zejdzie nawet w skafandrze — postawcie ultimatum.”',
            skillCheck: {
              id: 'stream_sk_antyjulek',
              stat: 'antyJulek',
              kind: 'white',
              difficulty: 9,
              title: 'Przełamanie strachu brygady z Sub-Poziomu -3',
              successNodeId: '',
              failureNodeId: '',
            },
            julkizacjaDelta: -60,
            engagementDelta: 22,
            fagatkaReply:
              '„Czarna lista to straszak na pojedynczych ludzi. Na Sub-Poziom -3 żaden magistrant z Sektora Alfa nie zejdzie nawet na pięć minut. Jak staniecie całą brygadą przy głównym kolektorze pod ich biurami, sami przyniosą wam aneksy z podwyżką.”',
            reactionSpeaker: 'FLGR',
            reactionText:
              '„Słyszysz ten ryk na dole?! Cała zmiana z Sub-Poziomu -3 właśnie odkręciła zawory, a licznik bliczków zaraz rozsadzi serwer!”',
            failJulkizacjaDelta: 30,
            failEngagementDelta: -14,
            failFagatkaReply:
              '„Niech jeden z was weźmie winę na siebie i powie, że potknął się o zawór po ciemku.”',
            failReactionSpeaker: 'CALLER',
            failReactionText:
              '„Szukasz jelenia do odstrzału?! Na dole nikt kolegów nie wystawia. Kończę tę rozmowę.” [ROZŁĄCZONO]',
            failInstantLose: true,
          },
          {
            id: 'sk_t2_surrender_trap',
            text: '„Skoro grozi wam czarna lista, to nie ryzykujcie pracy. Podpiszcie ugodę z administracją i poczekajcie na komisję z magistratu.”',
            julkizacjaDelta: 45,
            engagementDelta: -18,
            instantFail: true,
            fagatkaReply:
              '„Jak grozi wam czarna lista, to lepiej nie ruszajcie plomb. Podpiszcie ugodę i poczekajcie na kontrolę z magistratu.”',
            reactionSpeaker: 'CALLER',
            reactionText:
              '„Komisję z magistratu?! Myślałem, że rozmawiam z ludźmi z podziemia, a wy jesteście na smyczy zarządcy! Tfu!” [ROZŁĄCZONO]',
          },
        ],
      },
    ],
  },
];

export interface StreamOptionResolution {
  roll: SkillRollResult | null;
  julkizacja: number;
  engagement: number;
  julkizacjaDelta: number;
  engagementDelta: number;
  fagatkaReply: string;
  reactionSpeaker: 'CALLER' | 'FLGR' | 'KNDZ';
  reactionText: string;
  instantFail: boolean;
}

export function resolveStreamOptionChoice(
  option: StreamDialogueOption,
  currentJulkizacja: number,
  currentEngagement: number,
  stats: PlayerStats,
  flags: StoryFlags,
  fixedDice?: [number, number],
  act: ActNumber = 3
): StreamOptionResolution {
  let roll: SkillRollResult | null = null;
  let useFailBranch = false;

  if (option.skillCheck) {
    const augmentedCheck: SkillCheckDef =
      flags.gpuOutcome === 'mounted'
        ? {
            ...option.skillCheck,
            modifiers: [
              ...(option.skillCheck.modifiers ?? []),
              {
                flag: 'gpuOutcome',
                equals: 'mounted',
                bonus: 1,
                label: 'Złota Era Krzemu (GTX 1080 Ti)',
              },
            ],
          }
        : option.skillCheck;
    roll = resolveSkillCheck(augmentedCheck, stats, flags, fixedDice, act);
    useFailBranch = !roll.success;
  }

  const julkDelta = useFailBranch
    ? (option.failJulkizacjaDelta ?? 25)
    : option.julkizacjaDelta;
  const engDelta = useFailBranch
    ? (option.failEngagementDelta ?? -12)
    : option.engagementDelta;

  const nextJulk = Math.max(0, Math.min(100, currentJulkizacja + julkDelta));
  const nextEng = Math.max(5, Math.min(100, currentEngagement + engDelta));

  return {
    roll,
    julkizacja: nextJulk,
    engagement: nextEng,
    julkizacjaDelta: julkDelta,
    engagementDelta: engDelta,
    fagatkaReply: useFailBranch
      ? (option.failFagatkaReply ?? option.fagatkaReply)
      : option.fagatkaReply,
    reactionSpeaker: useFailBranch
      ? (option.failReactionSpeaker ?? option.reactionSpeaker)
      : option.reactionSpeaker,
    reactionText: useFailBranch
      ? (option.failReactionText ?? option.reactionText)
      : option.reactionText,
    instantFail: useFailBranch
      ? Boolean(option.failInstantLose)
      : Boolean(option.instantFail),
  };
}

export function calculateStreamAuditSummary(
  callerOutcomes: StreamCallerOutcome[],
  finalEngagement: number,
  flags: StoryFlags
): StreamAuditSummary {
  const pionizedCount = callerOutcomes.filter((c) => c.pionized).length;
  const totalCallers = callerOutcomes.length;

  // Base broadcast guarantee even if all callers fail, so Act IV can still proceed with a meager budget
  const baseGuarantee = 1500;
  const callersSum = callerOutcomes.reduce((acc, c) => acc + c.payout, 0);
  const engagementBonus =
    pionizedCount > 0 ? Math.round((finalEngagement / 100) * 600 * pionizedCount) : 0;
  const contractMultiplier = flags.negotiated7030 ? 1.15 : 1.0;

  const rawTotal =
    pionizedCount === 0
      ? baseGuarantee
      : Math.round((callersSum + engagementBonus) * contractMultiplier);

  const totalPayout = Math.max(baseGuarantee, Math.round(rawTotal / 50) * 50);
  const xpEarned = 30 + pionizedCount * 30;
  const autonomiaDelta = pionizedCount >= 4 ? 2 : pionizedCount >= 2 ? 1 : 0;
  const antyJulekDelta = pionizedCount === 0 ? -1 : pionizedCount === 4 ? 1 : 0;

  return {
    callerOutcomes,
    pionizedCount,
    totalCallers,
    finalEngagement,
    totalPayout,
    xpEarned,
    autonomiaDelta,
    antyJulekDelta,
  };
}

export function applyDialogueEffect(
  state: GameState,
  effect?: DialogueEffect,
  xpContext?: GrantXpOptions
): GameState {
  if (!effect) return state;

  const nextStats = applyStatDelta(state.stats, effect.stats);
  const nextFlags: StoryFlags = {
    ...state.flags,
    ...(effect.flags ?? {}),
  };
  if (typeof effect.hepDelta === 'number' && effect.hepDelta !== 0) {
    const curDmg = nextFlags.hepDamage ?? 0;
    nextFlags.hepDamage = Math.max(0, Math.min(60, curDmg - effect.hepDelta));
  }

  let nextInventory = [...state.inventory];
  if (effect.addItem) {
    const existing = nextInventory.find((i) => i.id === effect.addItem!.id);
    if (existing) {
      nextInventory = nextInventory.map((i) =>
        i.id === effect.addItem!.id ? { ...i, quantity: i.quantity + 1 } : i
      );
    } else {
      nextInventory.push({ ...effect.addItem, quantity: 1 });
    }
  }
  if (effect.removeItem) {
    const toRemove = Array.isArray(effect.removeItem) ? effect.removeItem : [effect.removeItem];
    for (const itemId of toRemove) {
      nextInventory = nextInventory
        .map((i) => (i.id === itemId ? { ...i, quantity: i.quantity - 1 } : i))
        .filter((i) => i.quantity > 0);
    }
  }

  let nextJournal = state.journal;
  if (effect.addJournal && !state.journal.some((j) => j.id === effect.addJournal!.id)) {
    nextJournal = [effect.addJournal, ...state.journal];
  }

  let nextMapId: MapId = state.mapId;
  let nextX = state.playerX;
  let nextY = state.playerY;
  if (effect.setMap) {
    nextMapId = effect.setMap.mapId;
    nextX = effect.setMap.x;
    nextY = effect.setMap.y;
  }

  const nextAct: ActNumber = effect.setAct ?? state.act;
  const nextMode = effect.startCyberspace
    ? 'cyberspace'
    : effect.exitCyberspace
      ? 'physical'
      : state.mode;
  const nextModal = effect.openModal !== undefined ? effect.openModal : state.activeModal;

  const nextToast = effect.toast
    ? {
        id: Date.now() + Math.floor(Math.random() * 1000),
        text: effect.toast,
        tone: (effect.toast.includes('+') || effect.toast.includes('Kredyt')
          ? 'credit'
          : effect.toast.includes('Rdzaw') || effect.toast.includes('WITEK') || effect.toast.includes('ALARM')
            ? 'rust'
            : 'info') as 'info' | 'credit' | 'warn' | 'rust',
      }
    : state.toast;

  let updated: GameState = {
    ...state,
    act: nextAct,
    mapId: nextMapId,
    mode: nextMode,
    playerX: nextX,
    playerY: nextY,
    stats: nextStats,
    flags: nextFlags,
    inventory: nextInventory,
    journal: nextJournal,
    activeModal: nextModal,
    toast: nextToast,
  };

  if (effect.xp && effect.xp > 0) {
    updated = grantXp(updated, effect.xp, xpContext);
  }

  if (effect.consumeCyberMilk) {
    const milkRes = consumeCyberMilk(updated);
    if (milkRes.consumed) {
      updated = milkRes.nextState;
    }
  }

  if (effect.triggerVictory) {
    const resolved = resolveEnding(updated.flags, updated.stats, effect.triggerVictory);
    const finalFlags: StoryFlags = { ...updated.flags, endingId: effect.triggerVictory };
    const rank = getXpRank(updated.xp, updated.level);
    updated = {
      ...updated,
      shell: 'gameover',
      flags: finalFlags,
      snapshot: {
        outcome: 'victory',
        endingTitle: resolved.title,
        endingSummary: resolved.summary,
        actReached: 5,
        level: updated.level,
        xp: updated.xp,
        xpRankTitle: rank.title,
        stats: { ...updated.stats },
        playTimeSeconds: updated.playTimeSeconds,
        flags: finalFlags,
      },
    };
  }

  return updated;
}

export function buyShopItem(state: GameState, itemId: string): { nextState: GameState; message: string } {
  const item = NEO_VINTED_SHOP.find((i) => i.id === itemId);
  if (!item) return { nextState: state, message: 'Nieznany przedmiot.' };
  if (item.once && item.purchasedFlag && state.flags[item.purchasedFlag]) {
    return { nextState: state, message: 'Ten moduł jest już zainstalowany.' };
  }
  const discount = state.flags.terminalOverclocked ? 0.85 : 1;
  const finalPrice = Math.floor(item.price * discount);
  if (state.stats.kredyty < finalPrice) {
    return { nextState: state, message: 'Za mało kredytów na koncie.' };
  }

  const nextStats: PlayerStats = { ...state.stats, kredyty: state.stats.kredyty - finalPrice };
  const nextFlags: StoryFlags = { ...state.flags };
  let message = `Kupiono: ${item.name}`;
  let gastroFixAwarded = false;
  let potatoAwarded = false;

  if (item.id === 'tabletka') {
    const hadDebuff = state.flags.nuggetsyDebuff;
    nextFlags.nuggetsyDebuff = false;
    gastroFixAwarded = hadDebuff && !state.claimedXpSources['milestone:vinted_gastrofix'];
    message = gastroFixAwarded
      ? 'Debuff „Przydziałowe Nuggetsy” usunięty (+25 XP). Prędkość poruszania przywrócona!'
      : 'Debuff „Przydziałowe Nuggetsy” usunięty. Prędkość poruszania przywrócona!';
  } else if (item.id === 'elektrolity') {
    const healed = Math.min(ELEKTROLITY_HEAL, state.flags.hepDamage);
    nextFlags.hepDamage = state.flags.hepDamage - healed;
    message = healed > 0 ? `Elektrolity wypite (+${healed}% HEP).` : 'Elektrolity wypite — HEP i tak był pełny.';
  } else if (item.id === 'efajki') {
    // Repeatable item: it only tops ANTY-JULEK up to the allocation cap, never past it.
    const cap = getStatCap('antyJulek', state.signatureStat);
    if (nextStats.antyJulek < cap) {
      nextStats.antyJulek += 1;
      message = 'Paczka e-fajek w kieszeni (+1 ANTY-JULEK).';
    } else {
      message = `Paczka e-fajek w kieszeni — bez efektu (ANTY-JULEK na limicie ${cap}).`;
    }
  } else if (item.id === 'organic_potato') {
    potatoAwarded = !state.claimedXpSources['milestone:kartofel_potato'];
    message = potatoAwarded
      ? 'Kupiono przemyconego Organicznego Ziemniaka (+25 XP). Połącz go z Kartofel-Bankiem w Ekwipunku [I]!'
      : 'Kupiono kolejnego Organicznego Ziemniaka! Połącz go z Kartofel-Bankiem w Ekwipunku [I].';
  } else if (item.id === 'thermal_paste') {
    nextFlags.boughtThermalPaste = true;
    message =
      'Kupiono Pastę MX-31 + Termopady! Możesz teraz bezpiecznie przeserwisować GTX 1080 Ti przy terminalu.';
  } else if (item.id === 'firewall_mod') {
    nextFlags.boughtFirewall = true;
    nextStats.skrypty = Math.min(Math.max(nextStats.skrypty, ABSOLUTE_STAT_CAP), nextStats.skrypty + 2);
    message = 'Zainstalowano Moduł Firewall v4 (+2 SKRYPTY).';
  } else if (item.id === 'cooling_kit') {
    nextFlags.boughtCooling = true;
    nextStats.lutownica = Math.min(Math.max(nextStats.lutownica, ABSOLUTE_STAT_CAP), nextStats.lutownica + 2);
    nextStats.ping = Math.max(8, nextStats.ping - 10);
    message = 'Zamontowano chłodzenie cieczą (+2 LUTOWNICA, -10 ms PING).';
  }

  const nextInventory =
    item.id === 'elektrolity'
      ? state.inventory
      : item.id === 'organic_potato'
      ? addOrStackInventoryItem(state.inventory, ORGANIC_POTATO_ITEM)
      : [
          ...state.inventory,
          {
            id: `${item.id}_${Date.now()}`,
            name: item.name,
            description: item.description,
            category: item.once ? ('hardware' as const) : ('consumable' as const),
            quantity: 1,
          },
        ];

  let nextState: GameState = {
    ...state,
    stats: nextStats,
    flags: nextFlags,
    inventory: nextInventory,
  };

  if (gastroFixAwarded) {
    nextState = grantXp(nextState, 25, {
      sourceId: 'milestone:vinted_gastrofix',
      label: 'Kuracja Gastro-Fix',
    });
  }

  if (potatoAwarded) {
    nextState = grantXp(nextState, 25, {
      sourceId: 'milestone:kartofel_potato',
      label: 'Organiczna bulwa bez adresu MAC',
    });
  }

  return { nextState, message };
}

export function sellDdr4InShop(state: GameState): { nextState: GameState; message: string } {
  if (!state.flags.collectedDdr4 || state.flags.soldDdr4) {
    return { nextState: state, message: 'Nie masz skrzynki DDR4 na sprzedaż.' };
  }
  const gadaneBonus = state.stats.gadane >= 4 ? 15 : 0;
  const reward = 35 + gadaneBonus;
  const nextState = grantXp(
    {
      ...state,
      stats: { ...state.stats, kredyty: state.stats.kredyty + reward },
      flags: { ...state.flags, soldDdr4: true },
      inventory: state.inventory.filter((i) => i.id !== 'ddr4_box'),
    },
    20,
    {
      sourceId: 'milestone:vinted_ddr4',
      label: 'Sprzedaż DDR4 na Neo-Vinted',
    }
  );
  return {
    nextState,
    message:
      gadaneBonus > 0
        ? `Sprzedano Skrzynkę DDR4 za +${reward} Kredytów (+20 XP, premia GADANE +15 K)!`
        : 'Sprzedano Skrzynkę DDR4 kolekcjonerowi za +35 Kredytów (+20 XP)!',
  };
}

export function resolveEnding(
  flags: StoryFlags,
  stats: PlayerStats,
  chosen: 'cisza_radiowa' | 'salata' | 'architekt' | 'symbioza'
): { title: string; summary: string } {
  const redPixelNote =
    flags.redPixelOutcome === 'patched_dns'
      ? ' Jego wizjer do dziś świeci czystym zielonym światłem bez ani jednej reklamy Sektora Alfa.'
      : flags.redPixelOutcome === 'soldered_clean'
        ? ' Wylutowany z jego wizjera nadajnik Sektora Alfa wisi w korytarzu jako pamiątka.'
        : flags.redPixelOutcome === 'hijacked_ads'
          ? ' Przez tydzień po finale w jego wizjerze wciąż leciała autopromocja streamu Fagatki.'
          : '';
  const danekNote =
    flags.danekStage === 'complete'
      ? ' W suszarni obok Piwnicy Danek „Jasnowidz” wreszcie śpi na trzeźwo, a jego Tablica Apokalipsy od tygodni nie mrugnęła ani razu.'
      : '';
  const localNote =
    (flags.neighborState === 'awakened'
      ? ` Sąsiad z 4B porzucił sekciarskie podcasty i prowadzi lokalny węzeł sąsiedzki.${redPixelNote}`
      : flags.vendingState === 'hacked_free'
        ? ` Automat na korytarzu do dziś wydaje darmowe pakiety mieszkańcom Poziomu -2.${redPixelNote}`
        : redPixelNote) + danekNote;

  if (chosen === 'cisza_radiowa') {
    return {
      title: 'Zakończenie Kanoniczne: Cisza Radiowa (Głębokie Południe)',
      summary: `W czerwonym świetle serwerowni rozdzieliliście splot Flager_Fagatka_DualSign przy żarze dwóch ostatnich papierosów. Flager wyłączył główny monitor i ruszył na Północ ku szybom infrastruktury, a Ty z lutownicą, krwią na potylicy i paczką szlugów zszedłeś w rdzawe tunele metra Głębokiego Południa — budować ruch oporu od jednego kabla i jednej zjaranej karty sieciowej („Peszek, Fagatka. — Nie podlizuj się, Flager. I tak masz przejebane.”).${localNote}`,
    };
  }
  if (chosen === 'salata') {
    return {
      title: 'Zakończenie I: Martwa Strefa i Sałata Pauliny',
      summary: `Odpiąłeś kabel w ostatniej sekundzie i zamknąłeś bramę Poziomu -2. Bez adresu MAC, bez algorytmu predykcyjnego i bez rozkazów Flagera — na powierzchni prawdziwe słońce i grządki Pauliny okazały się jedynym kodem, którego WITEK-OMEGA nie potrafi skompilować.${localNote}`,
    };
  }
  if (chosen === 'architekt') {
    const flagerLine = flags.pionizedFlager
      ? 'Flager — spionizowany na 167 000 K — pełni teraz rolę Twojego administratora technicznego.'
      : 'Flager musiał uznać, że uczeń przejął stery nad całym klastrem.';
    return {
      title: 'Zakończenie II: Nowy Architekt Sieci',
      summary: `Przepisałeś jądro sieci i zamknąłeś rój WITEK-OMEGA w izolowanej piaskownicy przy stałym pingu ${stats.ping} ms. ${flagerLine} Program Pionizacja działa na Twoich zasadach.${localNote}`,
    };
  }
  return {
    title: 'Zakończenie III: Protokół Symbiozy',
    summary: `Zamiast niszczyć rdzawy kod, zintegrowałeś archiwum z 2025 roku z nowym rdzeniem. Rój przestał atakować Poziom -2, a CyberBlok 4 stał się pierwszą niezależną enklawą poza kontrolą Sektora Alfa.${localNote}`,
  };
}

/**
 * Side quests that were started but not finished. The stream (Act III camera) is the point of no
 * return: afterwards the story moves to the Server Room and the street/capsule are gone for good.
 */
/** HEP lost when the router minigame's 230 V lead is touched (Flager warned about it). */
export const ROUTER_SHOCK_HEP = 5;

export function applyRouterShock(state: GameState): GameState {
  return {
    ...state,
    flags: { ...state.flags, hepDamage: Math.min(60, state.flags.hepDamage + ROUTER_SHOCK_HEP) },
  };
}

export function getUnfinishedSideQuests(flags: StoryFlags): string[] {
  const open: string[] = [];
  // After the Kartofel spoof Rysiek is gone but the card still waits for its service in the capsule.
  if (flags.gpuQuestStarted && !flags.gpuQuestCompleted && (flags.gpuAcquired || !flags.rysiekClosed)) {
    open.push('Relikt 1080 Ti');
  }
  if (flags.fifiQuestStarted && !flags.fifiQuestCompleted) open.push('Echa z 2020');
  if (flags.redPixelQuestStarted && !flags.redPixelCompleted) open.push('Czerwony Piksel Sąsiada 4B');
  if (flags.shedQuestStarted && !flags.cyberMilkObtained) open.push('Biały Szum');
  if (flags.kartofelQuestStarted && !flags.kartofelQuestCompleted) open.push('Kartofel Pauliny');
  if (isDanekCycleActive(flags)) open.push('Minority Control');
  return open;
}

export function getCurrentObjective(act: ActNumber, mapId: MapId, flags: StoryFlags): string {
  const objective = getLocalObjective(act, mapId, flags);
  // Act I: side-quest hints on other maps must not hide the one job that moves the story on.
  if (act === 1 && flags.tookJacket && !flags.routerFixed && !/router|Piwnic|Skrzynk[ęi] Rozdzielcz/i.test(objective)) {
    return `${objective} · Główne: przepnij router w Piwnicy`;
  }
  return objective;
}

/** How the live audit went, from the number of pionized callers. */
export function streamResultFor(pionizedCount: number): StreamResult {
  if (pionizedCount >= 3) return 'triumph';
  if (pionizedCount === 2) return 'mixed';
  return 'flop';
}

/** Act III after the stream: the capsule scene before the descent to Level -2. */
function getAct3AftermathObjective(flags: StoryFlags): string {
  if (!flags.kondzioDebriefed) {
    return 'Po transmisji — Rozlicz się z Hologramem Kondzia na prywatnym kanale';
  }
  const optional: string[] = [];
  if (!flags.witekPinged) optional.push('obejrzyj powtórkę na Kamerze');
  optional.push('przeczytaj wiadomości na Terminalu');
  return `Po transmisji — ${optional.join(', ')}, potem wyjdź Drzwiami kapsuły i zejdź z Flagerem na -2`;
}

/**
 * Act III after the stream, in the capsule: the replay camera, the private Kondzio hologram, the
 * block's messages on the terminal and the door (the descent with Flager instead of the corridor).
 * Returns the dialogue node to open, or null to fall back to the regular interaction.
 */
export function resolveAct3AftermathInteraction(
  state: Pick<GameState, 'act' | 'flags'>,
  interactableId: string
): string | null {
  const { act, flags } = state;
  if (act !== 3 || !flags.streamDone) return null;
  switch (interactableId) {
    case 'capsule_kondzio_after':
      return flags.kondzioDebriefed ? 'act3_after_kondzio_repeat' : 'act3_after_kondzio_deal';
    case 'capsule_camera_vod':
      return flags.witekPinged ? 'act3_vod_again' : 'act3_vod_1';
    case 'capsule_terminal':
      // side-quest items still waiting for the terminal keep priority (handled by the caller)
      if (flags.fifiDriveFound && !flags.fifiQuestCompleted) return null;
      if (flags.gpuAcquired && !flags.gpuQuestCompleted) return null;
      return 'act3_feed_hub';
    case 'capsule_door':
      return flags.kondzioDebriefed ? 'act3_descent_1' : 'act3_after_door_wait';
    default:
      return null;
  }
}

function getLocalObjective(act: ActNumber, mapId: MapId, flags: StoryFlags): string {
  if (act === 3 && flags.streamDone) return getAct3AftermathObjective(flags);
  const danek = getDanekObjective(mapId, flags, act);
  if (mapId === 'danek_den') return danek ?? 'Dziupla Danka — Wróć drzwiami do Piwnicy';
  if (mapId === 'shed') {
    if (!flags.cyberMilkObtained) {
      return 'Szopa przy ulicy („Biały Szum”) — Zdobądź porcję Cyber-Mleka od Cyber-Kozy (hakowanie, karmienie lub siła)';
    }
    return danek ?? 'Szopa przy ulicy — Wróć drzwiami na Ulicę przed CyberBlokiem 4';
  }
  if (mapId === 'alley') {
    if (flags.gpuQuestStarted && !flags.gpuAcquired && !flags.rysiekClosed) {
      return 'Zaułek za CyberBlokiem 4 — Podejdź do Kramu „BGA” Ryśka w głębi zaułka („Relikt 1080 Ti”)';
    }
    if (flags.fifiQuestStarted && !flags.fifiDriveFound) {
      return 'Zaułek za CyberBlokiem 4 — Zbadaj Stary Paczkomat „InPost-2026” (Skrytka 404) przy kontenerze';
    }
    if (flags.kartofelQuestStarted && !flags.kartofelQuestCompleted && !flags.paulinaCrateOpened) {
      return 'Zaułek za CyberBlokiem 4 — Sprawdź Skrzynkę „Hydroponika – wersja beta” pod rurami (trop Pauliny)';
    }
    return danek ?? 'Zaułek za CyberBlokiem 4 — Sprawdź Kram Ryśka, Paczkomat 404 i skrzynkę lub wróć przesmykiem na Ulicę';
  }
  if (mapId === 'street') {
    if (flags.gpuQuestStarted && !flags.gpuAcquired && !flags.rysiekClosed) {
      return 'Ulica przed CyberBlokiem 4 — Wejdź wschodnim przejściem do Zaułka do Kramu „BGA” Ryśka („Relikt 1080 Ti”)';
    }
    if (flags.fifiQuestStarted && !flags.fifiDriveFound) {
      return 'Ulica przed CyberBlokiem 4 — Wejdź wschodnim przejściem do Zaułka do Starego Paczkomatu „InPost-2026” (Skrytka 404)';
    }
    if (flags.kartofelQuestStarted && !flags.kartofelQuestCompleted && !flags.paulinaCrateOpened) {
      return 'Ulica przed CyberBlokiem 4 — Wejdź wschodnim przejściem do Zaułka (skrzynka Pauliny) lub sprawdź Szopę z Cyber-Kozą';
    }
    if (flags.redPixelQuestStarted && !flags.redPixelCompleted && !flags.redPixelResistorFound && !flags.redPixelHostsDumped) {
      return 'Ulica przed CyberBlokiem 4 („Czerwony Piksel”) — Przeszukaj worki e-odpadów (opornik 470 Ω) lub skrzynkę sieciową (hosts.alfablok)';
    }
    if (flags.shedQuestStarted && !flags.cyberMilkObtained) {
      return flags.shedDoorOpen
        ? 'Ulica przed CyberBlokiem 4 — Wejdź do Szopy przy transformatorze („Biały Szum”) lub porozmawiaj z Melcią'
        : 'Ulica przed CyberBlokiem 4 — Zbadaj krzywą Szopę przy stacji transformatorowej („Biały Szum”)';
    }
    if (danek) return danek;
    if (flags.melciState === 'unmet') {
      return 'Ulica przed CyberBlokiem 4 — Zagadaj do Myszki Melci pod latarnią, sprawdź Szopę lub wschodnie przejście do Zaułka';
    }
    return 'Ulica przed CyberBlokiem 4 — Wróć drzwiami wejściowymi do CyberBloku 4 lub zajrzyj do Zaułka';
  }
  if (
    flags.redPixelQuestStarted &&
    !flags.redPixelCompleted &&
    (mapId === 'corridor' || (mapId === 'basement' && flags.routerFixed))
  ) {
    if (flags.redPixelResistorFound || flags.redPixelHostsDumped) {
      return 'Czerwony Piksel Sąsiada 4B — Wróć do Sąsiada 4B na Korytarzu i napraw jego wizjer';
    }
    if (mapId === 'basement') {
      return 'Czerwony Piksel — Zgraj plik hosts.alfablok z routera w Piwnicy lub wyjdź na Ulicę po opornik 470 Ω';
    }
    return 'Czerwony Piksel Sąsiada 4B — Zdobądź opornik 470 Ω (Ulica) / hosts.alfablok (Piwnica lub Ulica) albo rozwiąż sprawę od razu u Sąsiada';
  }
  if (flags.fifiDriveFound && !flags.fifiQuestCompleted && mapId === 'capsule') {
    return 'Echa z 2020 — Podejdź do terminala w kapsule i odszyfruj dysk Fifiego offline';
  }
  if (flags.gpuAcquired && !flags.gpuQuestCompleted && mapId === 'capsule') {
    return 'Relikt 1080 Ti — Podejdź do terminala w kapsule, przeserwisuj GTX 1080 Ti i zdecyduj o jej losie';
  }
  // Side-quest hint on Level -2 only once the act's main errand there is done (Act I: router).
  if (danek && (act !== 1 || flags.routerFixed)) return danek;
  if (act === 1) {
    if (!flags.tookJacket) {
      return 'Zabierz kurtkę i sprzęt z kapsuły (zbadaj też kratkę, karton DDR4 lub terminal)';
    }
    if (!flags.routerFixed) {
      if (mapId === 'capsule') return 'Wyjdź drzwiami na Korytarz Poziomu -2';
      if (mapId === 'corridor')
        return 'Zejdź do Piwnicy — lub sprawdź Automat, Sąsiada 4B i Wyjście na Ulicę';
      return 'Podejdź do Skrzynki Rozdzielczej (i rozejrzyj się po Piwnicy)';
    }
    if (mapId !== 'capsule') {
      return 'Wróć do Kapsuły Sypialnej i skorzystaj z terminala';
    }
    return 'Użyj terminala: wystaw DDR4 na Neo-Vinted i wbij do lobby (PUBG)';
  }
  if (act === 2) {
    if (!flags.logsInspected) {
      return 'Porozmawiaj z Hologramem Kondzia pośrodku kapsuły';
    }
    if (flags.gpuQuestStarted && !flags.gpuQuestCompleted) {
      return flags.gpuAcquired
        ? 'Wróć do terminala w kapsule, by przeserwisować GTX 1080 Ti („Relikt 1080 Ti”)'
        : 'Odwiedź Kram „BGA” Ryśka w Zaułku za CyberBlokiem 4 („Relikt 1080 Ti”) albo dokończ negocjacje z Kondziem';
    }
    if (flags.fifiQuestStarted && !flags.fifiQuestCompleted) {
      return flags.fifiDriveFound
        ? 'Wróć do terminala w kapsule, by odszyfrować dysk Fifiego (albo dokończ rozmowę z Kondziem)'
        : 'Sprawdź Skrytkę 404 w Paczkomacie w Zaułku za CyberBlokiem 4 („Echa z 2020”) albo dokończ negocjacje z Kondziem';
    }
    const open = getUnfinishedSideQuests(flags);
    if (open.length > 0) {
      return `Otwarte wątki: ${open.join(' · ')} — decyzja czeka przy Hologramie Kondzia w kapsule`;
    }
    return 'Dokończ negocjacje z Hologramem Kondzia pośrodku kapsuły';
  }
  if (act === 3) {
    if (!flags.streamDone) {
      return 'Godzina 20:00 — Ulepsz sprzęt na Neo-Vinted i kliknij Kamerę na biurku';
    }
    return 'Przejdź do rozbudowanej Serwerowni Poziomu -2';
  }
  if (act === 4) {
    if (!flags.thermalCrisisActive) {
      return 'Podejdź do Głównej Konsoli i uruchom test Archiwum: WITEK';
    }
    if (!flags.bossDefeated) {
      return flags.serverCooled
        ? 'Podejdź do Stanowiska Flagera i przejmij kontrolę nad siatką'
        : 'Podejdź do Stanowiska Flagera (lub odpal Zawór Azotu po lewej)';
    }
    return 'Rozstrzygnij losy Rdzenia Sieci';
  }
  return 'Akt V: Cisza Radiowa — Porozmawiaj z Flagerem przy wygaszonym stanowisku w Serwerowni';
}
