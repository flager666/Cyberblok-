import type { SpeakerId } from '../assets/portraits';

export type ShellState =
  | 'title'
  | 'character_creation'
  | 'prologue'
  | 'playing'
  | 'paused'
  | 'epilogue'
  | 'gameover';

export type ActNumber = 1 | 2 | 3 | 4 | 5;

export type MapId =
  | 'capsule'
  | 'corridor'
  | 'basement'
  | 'server_room'
  | 'street'
  | 'alley'
  | 'shed'
  | 'danek_den';

export type ActiveModal =
  | null
  | 'router_minigame'
  | 'neo_vinted'
  | 'predictive_logs'
  | 'stream_duel'
  | 'inventory';

export type CoreStatKey = 'lutownica' | 'skrypty' | 'antyJulek' | 'gadane' | 'cwaniactwo';

export type ArchetypeId = 'dlubacz' | 'netrunner' | 'cwaniak' | 'custom';

export interface PlayerStats {
  lutownica: number;
  skrypty: number;
  antyJulek: number;
  gadane: number;
  cwaniactwo: number;
  ping: number;
  kredyty: number;
  autonomia: number;
}

export interface CharacterBuild {
  archetypeId: ArchetypeId;
  signatureStat: CoreStatKey;
  coreStats: Record<CoreStatKey, number>;
}

export interface InventoryItem {
  id: string;
  name: string;
  description: string;
  category: 'quest' | 'consumable' | 'hardware' | 'perk';
  quantity: number;
  icon?: string;
}

export interface JournalEntry {
  id: string;
  title: string;
  body: string;
  act: ActNumber;
}

export type VendingState = 'intact' | 'hacked_free' | 'smashed' | 'alarmed';
export type NeighborState = 'meditating' | 'awakened' | 'reprogrammed' | 'fled';
export type MinerState = 'running' | 'cut' | 'hijacked';
export type MelciState = 'unmet' | 'success' | 'dismissed' | 'slapped';
export type ShedDoorMethod = 'locked' | 'tech' | 'forced';
export type GoatState = 'locked' | 'hacked' | 'calmed' | 'forced';
export type GpuOutcome = 'none' | 'mounted' | 'sold' | 'gifted_flager';
/** How the live audit went (pionized callers): triumph ≥ 3, mixed = 2, flop ≤ 1. */
export type StreamResult = 'none' | 'triumph' | 'mixed' | 'flop';
export type RedPixelOutcome = 'none' | 'patched_dns' | 'soldered_clean' | 'hijacked_ads' | 'taped_over';
/**
 * „Minority Control” (Danek Jasnowidz): three cycles, one per act. Per cycle: `gather` the three
 * ingredients, `vision` (trance, target named), `target` (target removed, report back), then
 * `rest` until the next act opens the next commission.
 */
export type DanekStage =
  | 'unmet'
  | 'c1_gather'
  | 'c1_vision'
  | 'c1_target'
  | 'c1_rest'
  | 'c2_gather'
  | 'c2_vision'
  | 'c2_target'
  | 'c2_rest'
  | 'c3_gather'
  | 'c3_vision'
  | 'c3_target'
  | 'complete';

export interface StoryFlags {
  nuggetsyDebuff: boolean;
  talkedBackAct1: boolean;
  tookJacket: boolean;
  collectedDdr4: boolean;
  soldDdr4: boolean;
  talkedNeighbor: boolean;
  routerFixed: boolean;
  rustTraceFound: boolean;
  neoVintedUnlocked: boolean;
  kondzioArrived: boolean;
  logsInspected: boolean;
  paulinaRoute: boolean;
  paulinaGlitchProven?: boolean;
  act2Complete: boolean;
  boughtFirewall: boolean;
  boughtCooling: boolean;
  streamDone: boolean;
  // Akt III, po transmisji (kapsuła, przed zejściem do Serwerowni)
  streamResult: StreamResult;
  kondzioDebriefed: boolean;
  kondzioDealWon: boolean;
  bandwidthLeakSpotted: boolean;
  /** The stream replay was watched: Witek's rusty frame showed up (rust terminal screen). */
  witekPinged: boolean;
  /** The rusty frame was traced (SKRYPTY): helps decode Witek's routing in Act IV. */
  witekSignalTraced: boolean;
  descentLeashCheckDone: boolean;
  thermalCrisisActive: boolean;
  pionizedFlager: boolean;
  bossDefeated: boolean;
  endingId: 'cisza_radiowa' | 'salata' | 'architekt' | 'symbioza' | null;

  // Disco Elysium-style local world & narrative consequence flags
  ventStashDiscovered: boolean;
  ventStashLooted: boolean;
  terminalOverclocked: boolean;
  vendingState: VendingState;
  neighborState: NeighborState;
  hasBasementPassword: boolean;
  minerDiscovered: boolean;
  minerState: MinerState;
  flagerSecretKnown: boolean;
  negotiatedHigherBlik: boolean;
  kondzioExposed: boolean;
  kondzioSniffed: boolean;
  negotiated7030: boolean;
  serverCooled: boolean;
  witek2025Defied: boolean;
  droneInspected: boolean;
  fifiBackstoryKnown: boolean;
  dualSignAnalyzed: boolean;
  sharedLastCig: boolean;
  flagerVisorOff: boolean;

  // Side Quest: „Sygnał pod latarnią” (Ulica przed CyberBlokiem 4)
  melciState: MelciState;
  melciWarned: boolean;
  biologicalReset: boolean;
  melciSlapped: boolean;

  // Side Quest: „Biały Szum” (Szopa przy ulicy & Cyber-Koza)
  shedQuestStarted: boolean;
  shedFlagerHintSeen: boolean;
  shedDoorOpen: boolean;
  shedDoorMethod: ShedDoorMethod;
  goatAgitated: boolean;
  goatState: GoatState;
  shedGrassTaken: boolean;
  shedCablesTaken: boolean;
  cyberMilkObtained: boolean;
  cyberMilkDrunk: boolean;
  hepDamage: number;

  // Side Quest: „Ziemniak bez adresu MAC” (Bio-Pendrive „Kartofel-Bank”)
  kartofelQuestStarted: boolean;
  kartofelFound: boolean;
  kartofelCharged: boolean;
  kartofelQuestCompleted: boolean;
  kartofelNuggetTried: boolean;
  paulinaCrateOpened: boolean;
  potatoTradedForDdr4: boolean;

  // Side Quest (Akt II): „Echa z 2020: Skrytka Fifiego”
  fifiQuestStarted: boolean;
  fifiLockerDamaged: boolean;
  fifiLockerOpened: boolean;
  fifiDriveFound: boolean;
  fifiQuestCompleted: boolean;

  // Side Quest (Akt II): „Relikt 1080 Ti” (Kram „BGA” & GTX 1080 Ti)
  gpuQuestStarted: boolean;
  gpuDefectFound: boolean;
  gpuNegotiatedPrice: number;
  gpuBluffFailed: boolean;
  gpuAcquired: boolean;
  gpuBoughtBlind: boolean;
  gpuServiced: boolean;
  gpuOverheatingFault: boolean;
  gpuOutcome: GpuOutcome;
  gpuQuestCompleted: boolean;
  rysiekClosed: boolean;
  boughtThermalPaste: boolean;

  // Side Quest (Akt I/II): „Czerwony Piksel Sąsiada 4B”
  redPixelQuestStarted: boolean;
  redPixelResistorFound: boolean;
  redPixelHostsDumped: boolean;
  redPixelHijackFailed: boolean;
  redPixelOutcome: RedPixelOutcome;
  redPixelCompleted: boolean;

  // Side Quest (Akt I–III): „Minority Control: Najlepszy Temat na Mieście” (Danek Jasnowidz)
  danekStage: DanekStage;
  /** ingredients of the CURRENT cycle (reset when a new cycle starts) */
  danekIng1: boolean;
  danekIng2: boolean;
  danekIng3: boolean;
  /** Mapa Anomalii: caches revealed after cycle 1 / 2 / 3 */
  danekMapUnlocked: boolean;
  danekMapAlley: boolean;
  danekMapFinal: boolean;
  danekCache1: boolean;
  danekCache2: boolean;
  danekCache3: boolean;
  danekCache4: boolean;
  danekCache5: boolean;
  /** Danek told Fagatka to follow the thick cable from the junction box (reveals the miner). */
  danekMinerTip: boolean;
  /** The naive valve press at the Cyber-Goat already shocked the player once. */
  goatValveShocked: boolean;
}

export type StatKey = keyof PlayerStats;

export interface StatRequirement {
  stat: StatKey;
  min: number;
  label: string;
}

export interface SkillCheckModifier {
  flag: keyof StoryFlags;
  equals?: string | boolean;
  bonus: number;
  label: string;
}

export interface SkillCheckDef {
  id: string;
  stat: CoreStatKey;
  difficulty: number;
  kind: 'white' | 'red';
  title?: string;
  modifiers?: SkillCheckModifier[];
  successNodeId: string;
  failureNodeId: string;
  successEffects?: DialogueEffect;
  failureEffects?: DialogueEffect;
  xpOnSuccess?: number;
  xpOnFailure?: number;
}

export interface SkillRollResult {
  checkId: string;
  stat: CoreStatKey;
  kind: 'white' | 'red';
  d1: number;
  d2: number;
  statValue: number;
  modifierTotal: number;
  modifierLabels: string[];
  total: number;
  difficulty: number;
  chancePercent: number;
  success: boolean;
  isCritSuccess: boolean;
  isCritFail: boolean;
  bypassedWithKartofel?: boolean;
}

export interface PassiveCheckDef {
  id: string;
  stat: CoreStatKey;
  difficulty: number;
  text: string;
  unlockFlag?: keyof StoryFlags;
  xpReward?: number;
}

export interface DialogueEffect {
  stats?: Partial<PlayerStats>;
  flags?: Partial<StoryFlags>;
  xp?: number;
  addItem?: Omit<InventoryItem, 'quantity'>;
  removeItem?: string | string[];
  addJournal?: JournalEntry;
  toast?: string;
  setAct?: ActNumber;
  setMap?: { mapId: MapId; x: number; y: number };
  openModal?: ActiveModal;
  startCyberspace?: boolean;
  exitCyberspace?: boolean;
  visualFx?: 'fade_reset' | 'slap_glitch' | 'shock_glitch';
  hepDelta?: number;
  consumeCyberMilk?: boolean;
  triggerVictory?: 'cisza_radiowa' | 'salata' | 'architekt' | 'symbioza';
}

export type RelationshipNpcId = 'flager' | 'kondzio' | 'sasiad' | 'rysiek' | 'melci' | 'witek';

export type RelationshipTier = 'hostile' | 'tense' | 'neutral' | 'warm' | 'trusted';

export interface RelationshipStatus {
  npc: RelationshipNpcId;
  score: number;
  tier: RelationshipTier;
  label: string;
  colorHex: string;
}

export interface DialogueToneVariant {
  npc?: RelationshipNpcId;
  tiers?: RelationshipTier[];
  requireFlags?: Partial<StoryFlags>;
  minAutonomia?: number;
  julkizacja?: boolean;
  text: string;
  stageNote?: string;
}

export interface DialogueChoice {
  id: string;
  label: string;
  toneLabels?: Partial<Record<RelationshipTier, string>>;
  sublabel?: string;
  assertive?: boolean;
  req?: StatRequirement;
  flagReq?: keyof StoryFlags;
  flagReqValue?: string | boolean;
  showIfFlag?: keyof StoryFlags;
  /** With `showIfFlag`: show only while the flag equals this value (e.g. a quest stage). */
  showIfFlagValue?: string | boolean;
  hideIfFlag?: keyof StoryFlags;
  /** Hidden when any of these flags is set (for choices that need more than one `hideIfFlag`). */
  hideIfFlags?: (keyof StoryFlags)[];
  skillCheck?: SkillCheckDef;
  nextNodeId?: string;
  effects?: DialogueEffect;
}

/**
 * Body language played in the 3D scene when a subtitle line starts (see dialogueGestures.ts).
 * `radio_*` and `implant_touch` are baked for Fagatka; the rest map to the mocap clips each
 * character ships with (a character without the clip simply skips the gesture).
 */
export type DialogueGestureId =
  | 'radio_listen'
  | 'radio_talk'
  | 'implant_touch'
  | 'agree'
  | 'angry'
  | 'frustrated'
  | 'fold_arms'
  | 'look_around'
  | 'greet'
  | 'cry'
  | 'clap'
  // Talking hands, baked for every character (dialogueGestureClips.ts).
  | 'explain'
  | 'explain_left'
  | 'open_hands'
  | 'question'
  | 'shrug'
  | 'point'
  | 'deny'
  | 'think'
  /** A small nod of somebody listening. */
  | 'nod';

/** A hand-placed gesture in the script: fires when the subtitle line containing `onText` starts. */
export interface DialogueGestureCue {
  gesture: DialogueGestureId;
  /** Who performs it (`fagatka` is the player). Defaults to the node's speaker. */
  actor?: SpeakerId;
  /** Fragment of the line (case-insensitive) that triggers it. Defaults to the first line. */
  onText?: string;
}

export interface DialogueNode {
  id: string;
  speaker: SpeakerId;
  text: string;
  stageNote?: string;
  toneVariants?: DialogueToneVariant[];
  passiveChecks?: PassiveCheckDef[];
  nextNodeId?: string;
  effects?: DialogueEffect;
  choices?: DialogueChoice[];
  /** Hand-placed gestures, played on top of the automatic ones. */
  gestures?: DialogueGestureCue[];
  /** `false` turns the automatic gestures off for this node (hand-placed ones still play). */
  autoGestures?: false;
}

export interface ShopItem {
  id: string;
  name: string;
  price: number;
  description: string;
  minAct: ActNumber;
  once?: boolean;
  purchasedFlag?: keyof StoryFlags;
  effectLabel: string;
}

export interface XpGainEvent {
  id: number;
  amount: number;
  label: string;
  leveledUp: boolean;
  newLevel: number;
}

export interface XpProgressInfo {
  level: number;
  xpInLevel: number;
  xpForNextLevel: number;
  progressPercent: number;
  totalXp: number;
  currentLevelTotalXp: number;
  nextLevelTotalXp: number;
}

export interface XpRankInfo {
  title: string;
  tier: 1 | 2 | 3 | 4 | 5;
}

export interface GameSnapshot {
  outcome: 'victory' | 'defeat';
  endingTitle: string;
  endingSummary: string;
  actReached: ActNumber;
  level: number;
  xp: number;
  xpRankTitle: string;
  stats: PlayerStats;
  playTimeSeconds: number;
  bossPhaseReached?: number;
  bossHpPercent?: number;
  flags: StoryFlags;
}

export interface GameState {
  shell: ShellState;
  act: ActNumber;
  mapId: MapId;
  mode: 'physical' | 'cyberspace';
  playerX: number;
  playerY: number;
  facing: 'up' | 'down' | 'left' | 'right';
  archetypeId: ArchetypeId;
  signatureStat: CoreStatKey;
  stats: PlayerStats;
  xp: number;
  level: number;
  skillPoints: number;
  failedWhiteChecks: Record<string, number>;
  attemptedRedChecks: Record<string, boolean>;
  seenPassives: Record<string, boolean>;
  claimedXpSources: Record<string, boolean>;
  flags: StoryFlags;
  inventory: InventoryItem[];
  journal: JournalEntry[];
  activeDialogueId: string | null;
  activeModal: ActiveModal;
  toast: { id: number; text: string; tone: 'info' | 'credit' | 'warn' | 'rust' } | null;
  lastXpEvent: XpGainEvent | null;
  playTimeSeconds: number;
  muted: boolean;
  snapshot: GameSnapshot | null;
}

export interface MapInteractable {
  id: string;
  label: string;
  hint: string;
  tileX: number;
  tileY: number;
  width?: number;
  height?: number;
  kind:
    | 'terminal'
    | 'bed'
    | 'ddr4'
    | 'bigos'
    | 'jacket'
    | 'door'
    | 'npc'
    | 'vending'
    | 'router'
    | 'camera'
    | 'hologram'
    | 'console'
    | 'flager_desk'
    | 'vent_stash'
    | 'crypto_miner'
    | 'coolant_valve'
    | 'streetlamp'
    | 'npc_melci'
    | 'ewaste_pile'
    | 'street_junction'
    | 'shed_door'
    | 'transformer_station'
    | 'cyber_goat'
    | 'synth_grass'
    | 'copper_wires'
    | 'kartofel_scrap'
    | 'paulina_crate'
    | 'inpost_locker'
    | 'rysiek_stall'
    | 'jasnowidz'
    | 'apocalypse_board'
    | 'crt_stack'
    | 'danek_jar'
    | 'anomaly_cache'
    | 'alley_passage';
  solid: boolean;
  minAct?: ActNumber;
  maxAct?: ActNumber;
  hideIfFlag?: keyof StoryFlags;
  showIfFlag?: keyof StoryFlags;
  accent?: string;
}

export interface TileMapDef {
  id: MapId;
  title: string;
  subtitle: string;
  cols: number;
  rows: number;
  grid: number[][]; // 0 = floor, 1 = wall, 2 = cable/pipe floor detail, 3 = vent/grate
  interactables: MapInteractable[];
}

export interface StreamCallerOutcome {
  callerId: string;
  callerHandle: string;
  callerSector: string;
  topic: string;
  pionized: boolean;
  finalJulkizacja: number;
  payout: number;
  summaryNote: string;
}

export interface StreamAuditSummary {
  callerOutcomes: StreamCallerOutcome[];
  pionizedCount: number;
  totalCallers: number;
  finalEngagement: number;
  totalPayout: number;
  xpEarned: number;
  autonomiaDelta: number;
  antyJulekDelta: number;
}

