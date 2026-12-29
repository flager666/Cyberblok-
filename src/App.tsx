import { DANEK_CACHE_DIALOGUES, getDanekDenDialogue } from './game/danekQuest';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { DialogueBox } from './components/DialogueBox';
import { HudOverlay } from './components/HudOverlay';
import { GameOverModal, PauseModal } from './components/StatusModals';
import { TitleScreen } from './components/TitleScreen';
import { TopDown3DViewport } from './components/TopDown3DViewport';

const CharacterCreationModal = lazy(() =>
  import('./components/CharacterCreationModal').then((m) => ({
    default: m.CharacterCreationModal,
  }))
);
const Cyberspace3DViewport = lazy(() =>
  import('./components/Cyberspace3DViewport').then((m) => ({
    default: m.Cyberspace3DViewport,
  }))
);
const DriveModelsModal = lazy(() =>
  import('./components/DriveModelsModal').then((m) => ({
    default: m.DriveModelsModal,
  }))
);
const EpilogueCutscene = lazy(() =>
  import('./components/EpilogueCutscene').then((m) => ({
    default: m.EpilogueCutscene,
  }))
);
const PrologueCutscene = lazy(() =>
  import('./components/PrologueCutscene').then((m) => ({
    default: m.PrologueCutscene,
  }))
);
const InventoryDrawer = lazy(() =>
  import('./components/InventoryDrawer').then((m) => ({
    default: m.InventoryDrawer,
  }))
);
const NeoVintedModal = lazy(() =>
  import('./components/NeoVintedModal').then((m) => ({
    default: m.NeoVintedModal,
  }))
);
const PredictiveLogsModal = lazy(() =>
  import('./components/PredictiveLogsModal').then((m) => ({
    default: m.PredictiveLogsModal,
  }))
);
const RouterMinigame = lazy(() =>
  import('./components/RouterMinigame').then((m) => ({
    default: m.RouterMinigame,
  }))
);
const SaveSlotsModal = lazy(() =>
  import('./components/SaveSlotsModal').then((m) => ({
    default: m.SaveSlotsModal,
  }))
);
const StreamDuelModal = lazy(() =>
  import('./components/StreamDuelModal').then((m) => ({
    default: m.StreamDuelModal,
  }))
);
import { sound } from './game/audio';
import {
  isEpilogueUnlocked,
  isGoodEndingId,
  markEpilogueUnlocked,
} from './game/epilogue';
import { triggerGamepadRumble, useGlobalGamepadNavigation } from './game/gamepad';
import {
  narrator,
  persistNarratorEnabled,
  resolveInitialNarratorEnabled,
} from './game/narrator';
import {
  applyDialogueEffect,
  buyShopItem,
  chargeKartofelBank,
  consumeCyberMilk,
  CORE_STATS_META,
  createInitialState,
  dischargeKartofelBank,
  evaluatePassiveChecks,
  getAct1BlikReward,
  getXpRank,
  grantXp,
  hasNegativeStatus,
  getUnfinishedSideQuests,
  resolveAct3AftermathInteraction,
  streamResultFor,
  applyRouterShock,
  KARTOFEL_CHARGED_ITEM,
  KARTOFEL_HUD_TOAST,
  sellDdr4InShop,
  spendSkillPoint,
  tradeDdr4ForPotato,
} from './game/rules';
import { getNpcRelationship } from './game/relationships';
import {
  buildDefaultSlotLabel,
  deleteSaveSlot,
  formatSaveTimestamp,
  getLatestSaveSlot,
  getSlotDisplayTitle,
  hasAnySavedSlot,
  importBundleIntoStore,
  importSingleRecordIntoSlot,
  loadFromSlot,
  readSaveStore,
  renameSaveSlot,
  saveToSlot,
  type ManualSlotId,
  type SaveSlotId,
  type SaveSlotRecord,
  type SaveSlotsStore,
} from './game/saveSlots';
import { DIALOGUES } from './game/script';
import {
  buildBossTestState,
  getBossStartConfig,
  readUrlBossStart,
  type BossStartConfig,
  type BossTestConfig,
} from './game/bossTest';
import type { CyberCheckpoint, Difficulty } from './game/cyberspaceEngine';
import { BossTestModal } from './components/BossTestModal';
import { CyberDifficultyModal, CyberDifficultyRow } from './components/CyberDifficultyModal';
import { CyberResultModal } from './components/CyberResultModal';
import {
  flightGrade,
  GRADE_XP,
  GRADE_XP_SOURCE,
  gradeEarnsXp,
  loadDifficulty,
  loadRecords,
  saveDifficulty,
  submitFlight,
  type FlightResult,
} from './game/cyberRecords';
import {
  isTouchGhostClickBlocked,
  persistTouchControlsPreference,
  resolveInitialTouchControls,
} from './game/touchControls';
import type {
  ActNumber,
  MapId,
  CharacterBuild,
  CoreStatKey,
  DialogueChoice,
  GameState,
  MapInteractable,
  SkillRollResult,
  StoryFlags,
  StreamAuditSummary,
} from './game/types';
import { preloadBundledGlbModels } from './three/bundledGlbLoader';
import {
  CINEMATIC_PREVIEWS,
  CINEMATICS,
  getCinematicPreview,
  TRANSITION_COVER_DELAY,
  TRANSITIONS,
  type TransitionId,
} from './game/cinematics';
import { CinematicOverlay } from './components/CinematicOverlay';
import { CinematicTransition } from './components/CinematicTransition';
import { t, useLang } from './i18n';

const VALID_DIALOGUE_IDS: ReadonlySet<string> = new Set(Object.keys(DIALOGUES));

function readInitialMode():
  | 'normal'
  | 'autostart'
  | 'shooter'
  | 'stream'
  | 'act5'
  | 'street'
  | 'shed'
  | 'basement'
  | 'den'
  | 'prologue'
  | 'epilogue'
  | 'cinematic'
  | 'talk' {
  if (typeof window === 'undefined') return 'normal';
  const params = new URLSearchParams(window.location.search);
  if (import.meta.env.DEV && params.get('cinematic')) return 'cinematic';
  if (import.meta.env.DEV && params.get('talk')) return 'talk';
  if (params.get('prologue') === '1') return 'prologue';
  if (params.get('epilogue') === '1') return 'epilogue';
  if (params.get('basement') === '1') return 'basement';
  if (params.get('den') === '1') return 'den';
  if (params.get('shed') === '1') return 'shed';
  if (params.get('street') === '1') return 'street';
  if (params.get('act5') === '1') return 'act5';
  if (params.get('shooter') === '1') return 'shooter';
  if (params.get('stream') === '1') return 'stream';
  if (params.get('autostart') === '1') return 'autostart';
  return 'normal';
}

function readKartofelChargedParam(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('kartofel') === '1';
}


export default function App() {
  // Zmiana języka przerysowuje całe UI.
  useLang();
  useEffect(() => {
    void preloadBundledGlbModels();
  }, []);

  const [state, setState] = useState<GameState>(() => {
    const mode = readInitialMode();
    if (mode === 'prologue') {
      return {
        ...createInitialState(true),
        shell: 'prologue',
      };
    }
    if (mode === 'cinematic') {
      // DEV: ?cinematic=<nodeId> opens the game straight on a cutscene (see cinematics.ts).
      const nodeId = new URLSearchParams(window.location.search).get('cinematic') ?? '';
      const cue = CINEMATICS[nodeId];
      const preview =
        getCinematicPreview(nodeId) ?? CINEMATIC_PREVIEWS.find((p) => cue && p.mapId === cue.mapId);
      if (preview && VALID_DIALOGUE_IDS.has(nodeId)) {
        const base = createInitialState(true);
        return {
          ...base,
          act: preview.act,
          mapId: preview.mapId,
          mode: preview.mode ?? 'physical',
          playerX: preview.x,
          playerY: preview.y,
          activeDialogueId: nodeId,
          flags: { ...base.flags, ...preview.flags },
        };
      }
    }
    if (mode === 'talk') {
      // DEV: ?talk=<nodeId>&map=<mapId>&px=&py=[&act=&used=<objectId>&danek=<stage>&jacket=0] opens a conversation
      // with the given positions, to look at its camera and gestures (conversationShots.ts).
      const params = new URLSearchParams(window.location.search);
      const nodeId = params.get('talk') ?? '';
      const base = createInitialState(true);
      return {
        ...base,
        act: Number(params.get('act') ?? 2) as ActNumber,
        mapId: (params.get('map') ?? 'corridor') as MapId,
        mode: 'physical',
        playerX: Number(params.get('px') ?? 6.5),
        playerY: Number(params.get('py') ?? 3.8),
        activeDialogueId: VALID_DIALOGUE_IDS.has(nodeId) ? nodeId : null,
        flags: {
          ...base.flags,
          nuggetsyDebuff: false,
          tookJacket: params.get('jacket') !== '0',
          routerFixed: true,
          kondzioArrived: true,
          danekStage: (params.get('danek') ?? base.flags.danekStage) as StoryFlags['danekStage'],
        },
      };
    }
    if (mode === 'epilogue') {
      const base = createInitialState(true);
      const finalFlags = {
        ...base.flags,
        nuggetsyDebuff: false,
        tookJacket: true,
        routerFixed: true,
        paulinaRoute: true,
        fifiQuestCompleted: true,
        bossDefeated: true,
        endingId: 'cisza_radiowa' as const,
      };
      return {
        ...base,
        shell: 'epilogue',
        act: 5,
        mapId: 'server_room',
        mode: 'physical',
        activeDialogueId: null,
        flags: finalFlags,
        snapshot: {
          outcome: 'victory',
          endingTitle: 'Zakończenie: Cisza Radiowa',
          endingSummary:
            'WITEK-OMEGA został rozproszony, a Ty i Flager zniknęliście z radarów Nowej Warszawy. Pięć lat później w Martwej Strefie nie ma już żadnego adresu MAC.',
          actReached: 5,
          level: base.level,
          xp: base.xp,
          xpRankTitle: getXpRank(base.xp, base.level).title,
          stats: { ...base.stats },
          playTimeSeconds: base.playTimeSeconds,
          flags: finalFlags,
        },
      };
    }
    if (mode === 'act5') {
      const base = createInitialState(true);
      return {
        ...base,
        act: 5,
        mapId: 'server_room',
        mode: 'physical',
        playerX: 8.5,
        playerY: 2.5,
        activeDialogueId: 'act5_cisza_1',
        flags: {
          ...base.flags,
          nuggetsyDebuff: false,
          tookJacket: true,
          routerFixed: true,
          rustTraceFound: true,
          paulinaRoute: true,
          thermalCrisisActive: true,
          flagerVisorOff: true,
          bossDefeated: true,
        },
      };
    }
    if (mode === 'shooter') {
      const base = createInitialState(true);
      const withKartofel = readKartofelChargedParam();
      return {
        ...base,
        act: 4,
        mapId: 'server_room',
        mode: 'cyberspace',
        activeDialogueId: null,
        inventory: withKartofel
          ? [...base.inventory, { ...KARTOFEL_CHARGED_ITEM, quantity: 1 }]
          : base.inventory,
        flags: {
          ...base.flags,
          nuggetsyDebuff: false,
          routerFixed: true,
          thermalCrisisActive: true,
          kartofelFound: withKartofel,
          kartofelCharged: withKartofel,
          kartofelQuestCompleted: withKartofel,
        },
      };
    }
    if (mode === 'stream') {
      const base = createInitialState(true);
      return {
        ...base,
        act: 3,
        mapId: 'capsule',
        activeDialogueId: null,
        activeModal: 'stream_duel',
        flags: {
          ...base.flags,
          nuggetsyDebuff: false,
          routerFixed: true,
          act2Complete: true,
        },
      };
    }
    if (mode === 'street') {
      const base = createInitialState(true);
      const isAct2Street =
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('act') === '2';
      return {
        ...base,
        act: isAct2Street ? 2 : 1,
        mapId: 'street',
        mode: 'physical',
        playerX: isAct2Street ? 9.8 : 4.8,
        playerY: isAct2Street ? 6.6 : 4.1,
        activeDialogueId: null,
        stats: {
          ...base.stats,
          ping: 20,
          kredyty: isAct2Street ? 160 : base.stats.kredyty,
        },
        flags: {
          ...base.flags,
          tookJacket: true,
          nuggetsyDebuff: false,
          routerFixed: true,
          logsInspected: isAct2Street,
          gpuQuestStarted: isAct2Street,
        },
      };
    }
    if (mode === 'shed') {
      const base = createInitialState(true);
      return {
        ...base,
        act: 1,
        mapId: 'shed',
        mode: 'physical',
        playerX: 2.2,
        playerY: 4.8,
        activeDialogueId: null,
        stats: {
          ...base.stats,
          ping: 20,
        },
        flags: {
          ...base.flags,
          tookJacket: true,
          nuggetsyDebuff: true,
          routerFixed: true,
          shedQuestStarted: true,
          shedDoorOpen: true,
          shedDoorMethod: 'tech',
        },
      };
    }
    if (mode === 'den') {
      // Debug: Danek's den with the quest at the requested stage (?den=1&danek=c1_gather, &act=2)
      const base = createInitialState(true);
      const params = new URLSearchParams(window.location.search);
      const stageParam = params.get('danek') as StoryFlags['danekStage'] | null;
      const actParam = Number(params.get('act') ?? 1);
      const act = (actParam >= 1 && actParam <= 3 ? actParam : 1) as ActNumber;
      return {
        ...base,
        act,
        mapId: 'danek_den',
        mode: 'physical',
        playerX: 5.5,
        playerY: 5.0,
        activeDialogueId: null,
        flags: {
          ...base.flags,
          tookJacket: true,
          nuggetsyDebuff: false,
          routerFixed: true,
          logsInspected: act >= 2,
          danekStage: stageParam ?? 'unmet',
        },
      };
    }
    if (mode === 'basement') {
      const base = createInitialState(true);
      return {
        ...base,
        act: 1,
        mapId: 'basement',
        mode: 'physical',
        playerX: 6.2,
        playerY: 3.2,
        activeDialogueId: null,
        stats: {
          ...base.stats,
          ping: 20,
        },
        flags: {
          ...base.flags,
          tookJacket: true,
          nuggetsyDebuff: false,
          routerFixed: true,
        },
      };
    }
    return createInitialState(mode === 'autostart');
  });
  const [saveStore, setSaveStore] = useState<SaveSlotsStore>(() =>
    readSaveStore(undefined, VALID_DIALOGUE_IDS)
  );
  const [saveModal, setSaveModal] = useState<{ open: boolean; initialTab: 'save' | 'load' }>({
    open: false,
    initialTab: 'load',
  });
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const hasSavedRun = hasAnySavedSlot(saveStore);
  const latestSave = getLatestSaveSlot(saveStore);
  const latestSaveSummary = latestSave
    ? `${getSlotDisplayTitle(latestSave.slotId)} · ${latestSave.label} (${formatSaveTimestamp(latestSave.savedAt)})`
    : null;
  const [bossRunKey, setBossRunKey] = useState(1);
  // Dev shortcut into the WITEK-OMEGA fight: boss arrival loadout (null = from stage 1), the
  // loadout picker, and a guard that keeps the test run out of the autosave slot.
  const [bossStart, setBossStart] = useState<BossStartConfig | null>(() =>
    typeof window === 'undefined' ? null : readUrlBossStart(window.location.search)
  );
  const [bossTestOpen, setBossTestOpen] = useState(false);
  // „Ponów” after a cyberspace defeat restarts at the stage (or boss) reached, with that loadout
  const [cyberCheckpoint, setCyberCheckpoint] = useState<CyberCheckpoint | null>(null);
  // Difficulty of the flight: asked for before each new dive (the dev shortcuts skip the question)
  const [cyberDifficulty, setCyberDifficulty] = useState<Difficulty>(loadDifficulty);
  const [cyberReady, setCyberReady] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      /[?&](boss|shooter)=1/.test(window.location.search) &&
      !/[?&]difficulty=ask/.test(window.location.search)
  );
  const devRunRef = useRef(false);
  // The flight's summary, shown between WITEK-OMEGA's fall and his last words
  const [flight, setFlight] = useState<{ result: FlightResult; previous: number; isRecord: boolean } | null>(null);
  const [touchControlsEnabled, setTouchControlsEnabled] = useState<boolean>(() =>
    resolveInitialTouchControls()
  );
  const [narratorEnabled, setNarratorEnabled] = useState<boolean>(() =>
    resolveInitialNarratorEnabled()
  );

  // Phone-friendly layouts key off the `touch:` CSS variant (see index.css).
  useEffect(() => {
    document.documentElement.classList.toggle('touch-ui', touchControlsEnabled);
  }, [touchControlsEnabled]);
  const [epilogueUnlocked, setEpilogueUnlocked] = useState<boolean>(() =>
    isEpilogueUnlocked()
  );
  const [epilogueReturnTarget, setEpilogueReturnTarget] = useState<'gameover' | 'title'>('gameover');
  const [epilogueRunKey, setEpilogueRunKey] = useState(1);
  const [activeVisualFx, setActiveVisualFx] = useState<
    'fade_reset' | 'slap_glitch' | 'shock_glitch' | null
  >(null);
  const visualFxTimerRef = useRef<number | null>(null);

  const triggerVisualFx = useCallback((fx: 'fade_reset' | 'slap_glitch' | 'shock_glitch') => {
    if (visualFxTimerRef.current !== null) {
      window.clearTimeout(visualFxTimerRef.current);
      visualFxTimerRef.current = null;
    }
    if (fx === 'slap_glitch') {
      sound.playSlap();
      triggerGamepadRumble(0.85, 0.95, 260);
      setActiveVisualFx('slap_glitch');
      visualFxTimerRef.current = window.setTimeout(() => {
        setActiveVisualFx((cur) => (cur === 'slap_glitch' ? null : cur));
        visualFxTimerRef.current = null;
      }, 750);
    } else if (fx === 'shock_glitch') {
      sound.playShock();
      triggerGamepadRumble(0.75, 0.9, 220);
      setActiveVisualFx('shock_glitch');
      visualFxTimerRef.current = window.setTimeout(() => {
        setActiveVisualFx((cur) => (cur === 'shock_glitch' ? null : cur));
        visualFxTimerRef.current = null;
      }, 600);
    } else if (fx === 'fade_reset') {
      sound.playBioReset();
      setActiveVisualFx('fade_reset');
      visualFxTimerRef.current = window.setTimeout(() => {
        setActiveVisualFx((cur) => (cur === 'fade_reset' ? null : cur));
        visualFxTimerRef.current = null;
      }, 2150);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (visualFxTimerRef.current !== null) {
        window.clearTimeout(visualFxTimerRef.current);
      }
    };
  }, []);

  // Trigger instant slap audio + retinal glitch + screen shake when Melci slaps Fagatka
  useEffect(() => {
    if (state.shell === 'playing' && state.activeDialogueId === 'street_melci_slap_1') {
      triggerVisualFx('slap_glitch');
    }
  }, [state.shell, state.activeDialogueId, triggerVisualFx]);

  // The hologram hijack of the PUBG lobby (start of Act II).
  useEffect(() => {
    if (state.shell === 'playing' && state.activeDialogueId === 'act2_pubg_freeze') {
      sound.playGlitch();
    }
  }, [state.shell, state.activeDialogueId]);

  useEffect(() => {
    if (state.shell === 'epilogue') return;
    if (state.shell !== 'playing' || state.muted || !state.activeDialogueId) {
      narrator.stop();
    }
  }, [state.shell, state.muted, state.activeDialogueId]);

  // Mirror shell state to document.body.dataset.state immediately
  useEffect(() => {
    document.body.dataset.state = state.shell;
    document.body.dataset.act = String(state.act);
    document.body.dataset.mode = state.mode;
  }, [state.shell, state.act, state.mode]);

  // Persist playing state cleanly into 'autosave' slot (debounced, skipping 1Hz playtime-only ticks)
  useEffect(() => {
    if (state.shell !== 'playing' || devRunRef.current) return;
    const timer = window.setTimeout(() => {
      const latest = stateRef.current;
      if (latest.shell !== 'playing' || devRunRef.current) return;
      const res = saveToSlot('autosave', latest, buildDefaultSlotLabel(latest));
      if (res.ok) {
        setSaveStore(res.store);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [
    state.shell,
    state.act,
    state.mapId,
    state.mode,
    state.playerX,
    state.playerY,
    state.activeDialogueId,
    state.xp,
    state.level,
    state.skillPoints,
    state.stats,
    state.flags,
    state.inventory,
    state.journal,
    state.failedWhiteChecks,
    state.attemptedRedChecks,
    state.seenPassives,
    state.claimedXpSources,
  ]);

  // Playtime timer while actively playing and no save modal is blocking
  useEffect(() => {
    if (state.shell !== 'playing' || saveModal.open) return;
    const id = window.setInterval(() => {
      setState((prev) =>
        prev.shell === 'playing' ? { ...prev, playTimeSeconds: prev.playTimeSeconds + 1 } : prev
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [state.shell, saveModal.open]);

  // Auto-dismiss toasts
  useEffect(() => {
    if (!state.toast) return;
    const id = window.setTimeout(() => {
      setState((prev) => (prev.toast?.id === state.toast?.id ? { ...prev, toast: null } : prev));
    }, 4400);
    return () => window.clearTimeout(id);
  }, [state.toast]);

  // Auto-dismiss floating +XP HUD popup
  useEffect(() => {
    if (!state.lastXpEvent) return;
    const targetId = state.lastXpEvent.id;
    const id = window.setTimeout(() => {
      setState((prev) =>
        prev.lastXpEvent?.id === targetId ? { ...prev, lastXpEvent: null } : prev
      );
    }, 2400);
    return () => window.clearTimeout(id);
  }, [state.lastXpEvent]);

  // Apply automatic passive voice side effects (unlockFlag & XP) once per passive check
  useEffect(() => {
    if (state.shell !== 'playing' || !state.activeDialogueId) return;
    const node = DIALOGUES[state.activeDialogueId];
    if (!node || !node.passiveChecks || node.passiveChecks.length === 0) return;

    const triggered = evaluatePassiveChecks(node, state.stats).filter(
      (pv) => !state.seenPassives[pv.id]
    );
    if (triggered.length === 0) return;

    setState((prev) => {
      let next = prev;
      const nextSeen = { ...prev.seenPassives };
      const nextFlags = { ...prev.flags };
      let totalXp = 0;
      const statLabels: string[] = [];

      for (const pv of triggered) {
        if (nextSeen[pv.id]) continue;
        nextSeen[pv.id] = true;
        if (pv.unlockFlag) {
          (nextFlags as Record<string, unknown>)[pv.unlockFlag] = true;
        }
        if (pv.xpReward) {
          totalXp += pv.xpReward;
          statLabels.push(CORE_STATS_META[pv.stat].label);
        }
      }

      next = {
        ...next,
        seenPassives: nextSeen,
        flags: nextFlags,
      };

      if (totalXp > 0) {
        const prevLevel = next.level;
        const label =
          statLabels.length === 1
            ? `Pasyw: ${statLabels[0]}`
            : `Głosy pasywne (${statLabels.length})`;
        next = grantXp(next, totalXp, { label });
        if (next.level > prevLevel) {
          sound.playLevelUp();
        }
      }

      return next;
    });
  }, [state.shell, state.activeDialogueId, state.stats, state.seenPassives]);

  const openCharacterCreation = useCallback(() => {
    sound.playUiClick();
    devRunRef.current = false;
    setCyberCheckpoint(null);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setState((prev) => ({
      ...createInitialState(false),
      shell: 'character_creation',
      muted: prev.muted,
    }));
  }, []);

  const confirmCharacterBuild = useCallback((build: CharacterBuild) => {
    sound.playLevelUp();
    document.body.dataset.state = 'prologue';
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setState((prev) => ({
      ...createInitialState(true, build),
      shell: 'prologue',
      muted: prev.muted,
    }));
  }, []);

  const handleCompletePrologue = useCallback(() => {
    document.body.dataset.state = 'playing';
    setState((prev) => ({
      ...prev,
      shell: 'playing',
    }));
  }, []);

  const applyLoadedState = useCallback((loaded: GameState, toastText: string) => {
    narrator.stop();
    // a real save never resumes inside a dev boss test
    devRunRef.current = false;
    setBossStart(null);
    setCyberCheckpoint(null);
    setCyberReady(false);
    setActiveVisualFx(null);
    setSaveModal((prev) => ({ ...prev, open: false }));
    if (loaded.mode === 'cyberspace') {
      setBossRunKey((k) => k + 1);
    }
    sound.playRadioChirp();
    document.body.dataset.state = 'playing';
    setState((prev) => ({
      ...loaded,
      shell: 'playing',
      activeModal: null,
      muted: prev.muted,
      toast: {
        id: Date.now(),
        text: toastText,
        tone: 'info',
      },
    }));
  }, []);

  const openSaveSlotsModal = useCallback((initialTab: 'save' | 'load') => {
    sound.playUiClick();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setSaveStore(readSaveStore(undefined, VALID_DIALOGUE_IDS));
    setSaveModal({ open: true, initialTab });
  }, []);

  const closeSaveSlotsModal = useCallback(() => {
    sound.playUiClick();
    setSaveModal((prev) => ({ ...prev, open: false }));
  }, []);

  const handleSaveToSlot = useCallback(
    (slotId: SaveSlotId, customLabel?: string): { ok: boolean; error?: string } => {
      const current = stateRef.current;
      const res = saveToSlot(slotId, current, customLabel);
      if (res.ok) {
        sound.playBlik();
        setSaveStore(res.store);
      }
      return { ok: res.ok, error: res.error };
    },
    []
  );

  const handleLoadFromSlot = useCallback(
    (slotId: SaveSlotId): { ok: boolean; error?: string } => {
      const res = loadFromSlot(slotId, undefined, VALID_DIALOGUE_IDS);
      if (!res.ok || !res.state) {
        return { ok: false, error: res.error ?? 'Nie udało się wczytać zapisu.' };
      }
      const title = getSlotDisplayTitle(slotId);
      const label = res.record?.label ? ` · ${res.record.label}` : '';
      applyLoadedState(res.state, `Wczytano ${title}${label}`);
      return { ok: true };
    },
    [applyLoadedState]
  );

  const handleRenameSlot = useCallback(
    (slotId: ManualSlotId, label: string): { ok: boolean; error?: string } => {
      const res = renameSaveSlot(slotId, label);
      if (res.ok) {
        sound.playUiClick();
        setSaveStore(res.store);
      }
      return { ok: res.ok, error: res.error };
    },
    []
  );

  const handleDeleteSlot = useCallback((slotId: SaveSlotId): { ok: boolean; error?: string } => {
    const res = deleteSaveSlot(slotId);
    if (res.ok) {
      sound.playUiClick();
      setSaveStore(res.store);
    }
    return { ok: res.ok, error: res.error };
  }, []);

  const handleImportSingleSlot = useCallback(
    (targetSlotId: SaveSlotId, record: SaveSlotRecord): { ok: boolean; error?: string } => {
      const res = importSingleRecordIntoSlot(targetSlotId, record);
      if (res.ok) {
        sound.playBlik();
        setSaveStore(res.store);
      }
      return { ok: res.ok, error: res.error };
    },
    []
  );

  const handleImportBundle = useCallback(
    (records: SaveSlotRecord[]): { ok: boolean; importedCount: number; error?: string } => {
      const res = importBundleIntoStore(records);
      if (res.ok) {
        sound.playBlik();
        setSaveStore(res.store);
      }
      return { ok: res.ok, importedCount: res.importedCount, error: res.error };
    },
    []
  );

  const handleQuickSave = useCallback(() => {
    const current = stateRef.current;
    if (current.shell !== 'playing' && current.shell !== 'paused') return;
    const res = saveToSlot('quicksave', current, buildDefaultSlotLabel(current));
    if (res.ok && res.record) {
      sound.playBlik();
      setSaveStore(res.store);
      setState((prev) => ({
        ...prev,
        toast: {
          id: Date.now(),
          text: `Szybki zapis [F5] · ${res.record!.label}`,
          tone: 'credit',
        },
      }));
    } else {
      setState((prev) => ({
        ...prev,
        toast: {
          id: Date.now(),
          text: res.error ?? 'Nie udało się wykonać szybkiego zapisu.',
          tone: 'warn',
        },
      }));
    }
  }, []);

  const handleQuickLoad = useCallback(() => {
    const res = loadFromSlot('quicksave', undefined, VALID_DIALOGUE_IDS);
    if (!res.ok || !res.state) {
      sound.playUiClick();
      setState((prev) => ({
        ...prev,
        toast: {
          id: Date.now(),
          text: 'Brak szybkiego zapisu [F9] — najpierw zapisz grę klawiszem F5.',
          tone: 'warn',
        },
      }));
      return;
    }
    applyLoadedState(
      res.state,
      `Wczytano Szybki zapis [F9] · ${res.record?.label ?? ''}`
    );
  }, [applyLoadedState]);

  const continueSavedGame = useCallback(() => {
    const store = readSaveStore(undefined, VALID_DIALOGUE_IDS);
    setSaveStore(store);
    const latest = getLatestSaveSlot(store);
    if (latest) {
      const loaded = handleLoadFromSlot(latest.slotId);
      if (loaded.ok) return;
    }
    openCharacterCreation();
  }, [handleLoadFromSlot, openCharacterCreation]);

  const toggleMute = useCallback(() => {
    setState((prev) => {
      const next = !prev.muted;
      sound.setMuted(next);
      if (next) {
        narrator.stop();
      }
      return { ...prev, muted: next };
    });
  }, []);

  const toggleNarrator = useCallback(() => {
    sound.playUiClick();
    setNarratorEnabled((prev) => {
      const next = !prev;
      persistNarratorEnabled(next);
      if (!next) {
        narrator.stop();
      }
      setState((cur) => ({
        ...cur,
        toast: {
          id: Date.now(),
          text: next
            ? 'Głos postaci włączony'
            : 'Głos postaci wyłączony',
          tone: 'info',
        },
      }));
      return next;
    });
  }, []);

  const toggleTouchControls = useCallback(() => {
    sound.playUiClick();
    setTouchControlsEnabled((prev) => {
      const next = !prev;
      persistTouchControlsPreference(next);
      setState((cur) => ({
        ...cur,
        toast: {
          id: Date.now(),
          text: next
            ? 'Sterowanie dotykowe włączone (wirtualny joystick + przycisk akcji)'
            : 'Sterowanie dotykowe wyłączone',
          tone: 'info',
        },
      }));
      return next;
    });
  }, []);

  const openPause = useCallback(() => {
    setState((prev) => (prev.shell === 'playing' ? { ...prev, shell: 'paused' } : prev));
  }, []);

  const resumeGame = useCallback(() => {
    sound.playUiClick();
    setState((prev) => (prev.shell === 'paused' ? { ...prev, shell: 'playing' } : prev));
  }, []);

  const returnToTitle = useCallback(() => {
    sound.playUiClick();
    devRunRef.current = false;
    setCyberCheckpoint(null);
    setState((prev) => ({ ...createInitialState(false), muted: prev.muted }));
  }, []);

  // Global keyboard shortcuts: F5 Quicksave, F9 Quickload, Escape / P Pause, I Inventory, M Mute, N Narrator, R Restart
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextField =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        Boolean(target?.isContentEditable);

      if (saveModal.open) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeSaveSlotsModal();
        }
        return;
      }

      if (driveModalOpen) {
        return;
      }

      if (isTextField) return;

      if (e.key === 'F5' && (state.shell === 'playing' || state.shell === 'paused')) {
        e.preventDefault();
        if (!e.repeat) {
          handleQuickSave();
        }
        return;
      }

      if (
        e.key === 'F9' &&
        (state.shell === 'playing' || state.shell === 'paused' || state.shell === 'gameover')
      ) {
        e.preventDefault();
        if (!e.repeat) {
          handleQuickLoad();
        }
        return;
      }

      if (
        state.shell === 'title' ||
        state.shell === 'character_creation' ||
        state.shell === 'epilogue' ||
        state.shell === 'gameover'
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'escape' || k === 'p') {
        e.preventDefault();
        if (state.activeModal === 'inventory') {
          setState((prev) => ({ ...prev, activeModal: null }));
        } else if (state.shell === 'paused') {
          resumeGame();
        } else if (state.shell === 'playing' && !state.activeModal) {
          openPause();
        }
      } else if (k === 'i' && state.shell === 'playing' && !state.activeDialogueId) {
        if (state.activeModal === 'inventory') {
          setState((prev) => ({ ...prev, activeModal: null }));
        } else if (!state.activeModal) {
          setState((prev) => ({ ...prev, activeModal: 'inventory' }));
        }
      } else if (k === 'm' && !e.repeat) {
        toggleMute();
      } else if (k === 'n' && !e.repeat) {
        toggleNarrator();
      } else if (k === 'r' && state.shell === 'paused') {
        openCharacterCreation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    saveModal.open,
    driveModalOpen,
    closeSaveSlotsModal,
    handleQuickSave,
    handleQuickLoad,
    state.shell,
    state.activeModal,
    state.activeDialogueId,
    openPause,
    resumeGame,
    toggleMute,
    toggleNarrator,
    openCharacterCreation,
  ]);

  const askDifficulty = state.mode === 'cyberspace' && state.shell === 'playing' && !cyberReady;
  const showFlight = state.mode === 'cyberspace' && state.shell === 'playing' && flight !== null;

  useGlobalGamepadNavigation({
    shell: state.shell,
    activeModal: state.activeModal,
    hasActiveDialogue: Boolean(state.activeDialogueId) || saveModal.open,
    hasOverlayMenu: askDifficulty || showFlight,
    onTogglePause: () => {
      if (saveModal.open) {
        closeSaveSlotsModal();
      } else if (state.shell === 'paused') {
        resumeGame();
      } else if (state.shell === 'playing' && !state.activeModal) {
        openPause();
      }
    },
    onToggleInventory: () => {
      if (saveModal.open) return;
      if (state.shell === 'playing' && !state.activeDialogueId) {
        setState((prev) => ({
          ...prev,
          activeModal: prev.activeModal === 'inventory' ? null : 'inventory',
        }));
      }
    },
    onCancelModal: () => {
      if (saveModal.open) {
        closeSaveSlotsModal();
      } else if (state.shell === 'paused') {
        resumeGame();
      } else if (state.shell === 'character_creation') {
        returnToTitle();
      } else if (
        state.activeModal === 'inventory' ||
        state.activeModal === 'neo_vinted' ||
        state.activeModal === 'router_minigame'
      ) {
        setState((prev) => ({ ...prev, activeModal: null }));
      }
    },
  });

  // Handle dialogue advancement
  // Cutscene transitions (elevator, jack in/out): the screen is covered first, then the node's
  // effects switch the map or the mode underneath (see cinematics.ts TRANSITIONS).
  const [cineTransition, setCineTransition] = useState<{ id: TransitionId; key: number } | null>(null);
  const transitionPendingRef = useRef(false);
  const endCineTransition = useCallback(() => setCineTransition(null), []);

  const advanceDialogueNow = useCallback(() => {
    setState((prev) => {
      if (!prev.activeDialogueId) return prev;
      const node = DIALOGUES[prev.activeDialogueId];
      if (!node) return { ...prev, activeDialogueId: null };

      sound.playDialogueBlip(node.speaker);
      if (node.effects?.visualFx) {
        triggerVisualFx(node.effects.visualFx);
      }
      if (node.effects?.consumeCyberMilk) {
        sound.playBioReset();
        sound.playRadioChirp();
      }
      const prevLevel = prev.level;
      let next = applyDialogueEffect(prev, node.effects, {
        sourceId: `node:${node.id}`,
        label: node.effects?.addItem
          ? `Zdobyto: ${node.effects.addItem.name}`
          : 'Postęp fabularny',
      });
      if (next.level > prevLevel) {
        sound.playLevelUp();
      }

      // Dynamic Act I Blik reward on act1_flager_blik (factors both talkedBack & GADANE negotiation)
      if (node.id === 'act1_flager_blik') {
        const blik = getAct1BlikReward(
          prev.flags.talkedBackAct1,
          prev.flags.negotiatedHigherBlik
        );
        sound.playBlik();
        next = {
          ...next,
          stats: { ...next.stats, kredyty: next.stats.kredyty + blik },
          toast: {
            id: Date.now(),
            text: `+${blik} Kredytów · Bliczek „szlugi i obladzanie”${
              prev.flags.negotiatedHigherBlik ? ' (+30 K stawka wynegocjowana!)' : ''
            }`,
            tone: 'credit',
          },
        };
      }

      if (node.effects?.triggerVictory) {
        sound.playVictory();
        if (isGoodEndingId(node.effects.triggerVictory)) {
          markEpilogueUnlocked();
          setEpilogueUnlocked(true);
          setEpilogueReturnTarget('gameover');
          setEpilogueRunKey((k) => k + 1);
          return { ...next, shell: 'epilogue', activeDialogueId: null };
        }
        return { ...next, activeDialogueId: null };
      }

      // Auto-trigger Act II side quest „Echa z 2020: Skrytka Fifiego” if player finished Kondzio without pausing first
      if (
        (node.id === 'act2_complete' || node.id === 'act2_complete_7030') &&
        !prev.flags.fifiQuestStarted
      ) {
        sound.playRadioChirp();
        return {
          ...next,
          activeDialogueId: 'fifi_impulse_1',
        };
      }

      return {
        ...next,
        activeDialogueId: node.nextNodeId ?? null,
      };
    });
  }, [triggerVisualFx]);

  const handleAdvanceDialogue = useCallback(() => {
    if (transitionPendingRef.current) return;
    const id = stateRef.current.activeDialogueId;
    const transition = id ? TRANSITIONS[id] : undefined;
    if (!transition) {
      advanceDialogueNow();
      return;
    }
    transitionPendingRef.current = true;
    setCineTransition({ id: transition, key: Date.now() });
    window.setTimeout(() => {
      transitionPendingRef.current = false;
      advanceDialogueNow();
    }, TRANSITION_COVER_DELAY * 1000);
  }, [advanceDialogueNow]);

  const handleDialogueChoice = useCallback(
    (choice: DialogueChoice) => {
      if (choice.effects?.visualFx) {
        triggerVisualFx(choice.effects.visualFx);
      }
      if (choice.effects?.consumeCyberMilk) {
        sound.playBioReset();
        sound.playRadioChirp();
      }
      setState((prev) => {
        sound.playUiClick();
        const prevLevel = prev.level;
        let next = applyDialogueEffect(prev, choice.effects, {
          sourceId: `choice:${prev.activeDialogueId ?? 'unknown'}:${choice.id}`,
          label: 'Wybór dialogowy',
        });
        if (choice.id === 'fifi_kartofel_bio' && prev.flags.kartofelCharged) {
          sound.playRadioChirp();
          next = dischargeKartofelBank(
            next,
            'Kartofel-Bank zasilił Skrytkę 404 poza siecią! (0% baterii · Zdobyto: Dysk SSD Fifiego)'
          ).nextState;
        }
        if (choice.id === 'gpu_kartofel_spoof' && prev.flags.kartofelCharged) {
          sound.playRadioChirp();
          next = dischargeKartofelBank(
            next,
            'Kartofel-Bank wysłał lewego bliczka (0 K)! (0% baterii · Rysiek zwinął kram)'
          ).nextState;
        }
        if (next.level > prevLevel) {
          sound.playLevelUp();
        }
        if (choice.effects?.triggerVictory) {
          sound.playVictory();
          if (isGoodEndingId(choice.effects.triggerVictory)) {
            markEpilogueUnlocked();
            setEpilogueUnlocked(true);
            setEpilogueReturnTarget('gameover');
            setEpilogueRunKey((k) => k + 1);
            return { ...next, shell: 'epilogue', activeDialogueId: null };
          }
          return { ...next, activeDialogueId: null };
        }
        return {
          ...next,
          activeDialogueId: choice.nextNodeId ?? null,
        };
      });
    },
    [triggerVisualFx]
  );

  const handleSkillRollComplete = useCallback(
    (choice: DialogueChoice, result: SkillRollResult) => {
      const sc = choice.skillCheck;
      if (!sc) return;

      const branchEffect = result.success ? sc.successEffects : sc.failureEffects;
      if (branchEffect?.visualFx) {
        triggerVisualFx(branchEffect.visualFx);
      }

      setState((prev) => {
        const prevLevel = prev.level;
        const nextFailedWhite = { ...prev.failedWhiteChecks };
        const nextAttemptedRed = { ...prev.attemptedRedChecks };

        if (sc.kind === 'red') {
          nextAttemptedRed[sc.id] = true;
        } else if (!result.success) {
          // Remember the effective value (stat + modifiers) so a new item/modifier also unlocks a retry.
          nextFailedWhite[sc.id] = result.statValue + result.modifierTotal;
        } else {
          delete nextFailedWhite[sc.id];
        }

        let next: GameState = {
          ...prev,
          failedWhiteChecks: nextFailedWhite,
          attemptedRedChecks: nextAttemptedRed,
        };

        const totalCheckXp =
          (branchEffect?.xp ?? 0) +
          ((result.success ? sc.xpOnSuccess : sc.xpOnFailure) ?? 0);

        // Apply non-XP branch effects first, then grant unified deduplicated check XP once
        if (branchEffect) {
          const { xp: _ignoredXp, ...restEffect } = branchEffect;
          next = applyDialogueEffect(next, restEffect);
        }

        if (totalCheckXp > 0) {
          const statLabel = CORE_STATS_META[sc.stat].label;
          next = grantXp(next, totalCheckXp, {
            sourceId: result.success ? `check_win:${sc.id}` : `check_fail:${sc.id}`,
            label: result.success
              ? `Test ${statLabel} (Sukces)`
              : `Test ${statLabel} (Próba)`,
          });
        }

        if (next.level > prevLevel) {
          sound.playLevelUp();
        }

        return {
          ...next,
          activeDialogueId: result.success ? sc.successNodeId : sc.failureNodeId,
        };
      });
    },
    [triggerVisualFx]
  );

  const handleConsumeCyberMilk = useCallback(() => {
    setState((prev) => {
      const { nextState, consumed } = consumeCyberMilk(prev);
      if (!consumed) return prev;
      sound.playBioReset();
      sound.playRadioChirp();
      return {
        ...nextState,
        activeModal: null,
        activeDialogueId: 'shed_flager_milk_comment',
      };
    });
  }, []);

  const handleChargeKartofelBank = useCallback(() => {
    setState((prev) => {
      const prevLevel = prev.level;
      const { nextState, charged, firstTime } = chargeKartofelBank(prev);
      if (!charged) return prev;
      sound.playBioReset();
      if (firstTime) {
        sound.playBlik();
      }
      if (nextState.level > prevLevel) {
        sound.playLevelUp();
      }
      return {
        ...nextState,
        activeModal: null,
        activeDialogueId: firstTime ? 'kartofel_charge_scene_1' : 'kartofel_recharge_scene',
      };
    });
  }, []);

  const handleKartofelBypass = useCallback(
    (choice: DialogueChoice) => {
      const sc = choice.skillCheck;
      if (!sc) return;

      if (sc.successEffects?.visualFx) {
        triggerVisualFx(sc.successEffects.visualFx);
      }

      setState((prev) => {
        if (!prev.flags.kartofelCharged) return prev;
        const prevLevel = prev.level;
        sound.playCheckSuccess();
        sound.playRadioChirp();

        let { nextState: next } = dischargeKartofelBank(prev, KARTOFEL_HUD_TOAST);

        const nextFailedWhite = { ...next.failedWhiteChecks };
        const nextAttemptedRed = { ...next.attemptedRedChecks };
        if (sc.kind === 'red') {
          nextAttemptedRed[sc.id] = true;
        } else {
          delete nextFailedWhite[sc.id];
        }
        next = {
          ...next,
          failedWhiteChecks: nextFailedWhite,
          attemptedRedChecks: nextAttemptedRed,
        };

        const totalCheckXp = (sc.successEffects?.xp ?? 0) + (sc.xpOnSuccess ?? 0);
        if (sc.successEffects) {
          const { xp: _ignoredXp, toast: _ignoredToast, ...restEffect } = sc.successEffects;
          next = applyDialogueEffect(next, restEffect);
        }
        if (totalCheckXp > 0) {
          const statLabel = CORE_STATS_META[sc.stat].label;
          next = grantXp(next, totalCheckXp, {
            sourceId: `check_win:${sc.id}`,
            label: `Ciche hakowanie · ${statLabel}`,
          });
        }
        if (next.level > prevLevel) {
          sound.playLevelUp();
        }
        return {
          ...next,
          activeDialogueId: sc.successNodeId,
        };
      });
    },
    [triggerVisualFx]
  );

  const handleUseKartofelPowerbank = useCallback(() => {
    setState((prev) => dischargeKartofelBank(prev, KARTOFEL_HUD_TOAST).nextState);
  }, []);

  const handleSpendSkillPoint = useCallback((stat: CoreStatKey) => {
    setState((prev) => {
      const { nextState, message } = spendSkillPoint(prev, stat);
      if (nextState !== prev) {
        sound.playLevelUp();
      }
      return {
        ...nextState,
        toast: { id: Date.now(), text: message, tone: 'credit' },
      };
    });
  }, []);

  // Handle physical 3D map object interaction (state-aware for all local consequences)
  const handleInteract = useCallback((obj: MapInteractable) => {
    sound.playUiClick();
    setState((prev) => {
      const cacheDialogue = DANEK_CACHE_DIALOGUES[obj.id];
      if (cacheDialogue) return { ...prev, activeDialogueId: cacheDialogue };
      // Act III after the stream: the capsule scene (Kondzio, replay, messages, descent with Flager)
      const aftermathDialogue = resolveAct3AftermathInteraction(prev, obj.id);
      if (aftermathDialogue) {
        if (aftermathDialogue === 'act3_vod_1') sound.playGlitch();
        return { ...prev, activeDialogueId: aftermathDialogue };
      }
      switch (obj.id) {
        case 'basement_to_den':
          if (!prev.flags.routerFixed) {
            return {
              ...prev,
              toast: {
                id: Date.now(),
                text: 'Drzwi do suszarni zaryglowane od środka. Najpierw przepnij router — Flager czeka.',
                tone: 'warn',
              },
            };
          }
          return { ...prev, mapId: 'danek_den', playerX: 5.5, playerY: 5.0 };
        case 'den_to_basement':
          return { ...prev, mapId: 'basement', playerX: 8.5, playerY: 5.2 };
        case 'den_danek':
          return { ...prev, activeDialogueId: getDanekDenDialogue(prev.flags, prev.act) };
        case 'den_board':
          return { ...prev, activeDialogueId: 'den_board_inspect' };
        case 'den_crt':
          // Act III fallback for cycle 2: Kondzio's hologram is gone, the CRT fans hold the same dust.
          if (prev.flags.danekStage === 'c2_gather' && !prev.flags.danekIng2 && prev.act >= 3) {
            return { ...prev, activeDialogueId: 'danek_c2_ing2_crt' };
          }
          return { ...prev, activeDialogueId: 'den_crt_inspect' };
        case 'den_jar':
          return { ...prev, activeDialogueId: 'den_jar_inspect' };
        case 'capsule_bigos':
          return { ...prev, activeDialogueId: 'act1_bigos' };
        case 'capsule_bed':
          return { ...prev, activeDialogueId: 'act1_bed' };
        case 'capsule_vent_stash':
          return { ...prev, activeDialogueId: 'act1_vent_stash' };
        case 'capsule_ddr4':
          return { ...prev, activeDialogueId: 'act1_ddr4_pickup' };
        case 'capsule_jacket':
          return { ...prev, activeDialogueId: 'act1_jacket_pickup' };
        case 'capsule_terminal':
          if (prev.flags.fifiDriveFound && !prev.flags.fifiQuestCompleted) {
            return { ...prev, activeDialogueId: 'fifi_decrypt_1' };
          }
          if (prev.flags.gpuAcquired && !prev.flags.gpuQuestCompleted) {
            return {
              ...prev,
              activeDialogueId:
                prev.flags.gpuBoughtBlind && !prev.flags.gpuServiced
                  ? 'gpu_capsule_blind_service'
                  : prev.flags.gpuServiced
                    ? 'gpu_capsule_decision'
                    : 'gpu_capsule_clean_service',
            };
          }
          return { ...prev, activeModal: 'neo_vinted' };
        case 'server_shop_term':
          return { ...prev, activeModal: 'neo_vinted' };
        case 'capsule_camera': {
          const unfinished = getUnfinishedSideQuests(prev.flags);
          if (unfinished.length > 0) {
            return {
              ...prev,
              activeDialogueId: 'act3_stream_point_of_no_return',
              toast: {
                id: Date.now(),
                text: `Niedokończone: ${unfinished.join(' · ')}`,
                tone: 'warn',
              },
            };
          }
          return { ...prev, activeDialogueId: 'act3_stream_intro_1' };
        }
        case 'capsule_kondzio':
          return {
            ...prev,
            activeDialogueId: prev.flags.logsInspected
              ? prev.flags.fifiQuestStarted
                ? 'act2_kondzio_choice'
                : 'act2_after_logs'
              : 'act2_kondzio_logs',
          };
        case 'capsule_door':
          if (!prev.flags.tookJacket) {
            return { ...prev, activeDialogueId: 'act1_need_jacket' };
          }
          return { ...prev, mapId: 'corridor', playerX: 2.5, playerY: 2.6 };
        case 'corridor_to_capsule':
          return { ...prev, mapId: 'capsule', playerX: 4.5, playerY: 5.0 };
        case 'corridor_neighbor':
          if (prev.flags.neighborState === 'fled') {
            return { ...prev, activeDialogueId: 'act1_neighbor_after_fled' };
          }
          if (prev.flags.redPixelCompleted) {
            return { ...prev, activeDialogueId: 'redpixel_after_done' };
          }
          if (prev.flags.redPixelQuestStarted) {
            return { ...prev, activeDialogueId: 'redpixel_hub' };
          }
          if (prev.flags.neighborState === 'awakened') {
            return { ...prev, activeDialogueId: 'act1_neighbor_after_awake' };
          }
          if (prev.flags.neighborState === 'reprogrammed') {
            return { ...prev, activeDialogueId: 'act1_neighbor_after_reprog' };
          }
          return { ...prev, activeDialogueId: 'act1_neighbor' };
        case 'corridor_vending':
          if (prev.flags.vendingState === 'hacked_free') {
            return { ...prev, activeDialogueId: 'act1_vending_after_free' };
          }
          if (prev.flags.vendingState === 'smashed') {
            return { ...prev, activeDialogueId: 'act1_vending_after_smashed' };
          }
          return { ...prev, activeDialogueId: 'act1_vending' };
        case 'corridor_to_basement':
          return { ...prev, mapId: 'basement', playerX: 2.5, playerY: 5.0 };
        case 'corridor_to_street': {
          // Only after the router: in early Act I the shed would pull the player off the main job.
          const shouldHint =
            prev.flags.routerFixed &&
            hasNegativeStatus(prev) &&
            !prev.flags.shedFlagerHintSeen &&
            !prev.flags.cyberMilkObtained;
          if (shouldHint) {
            sound.playRadioChirp();
          }
          return {
            ...prev,
            mapId: 'street',
            playerX: 2.5,
            playerY: 2.8,
            activeDialogueId: shouldHint ? 'shed_flager_hint' : prev.activeDialogueId,
          };
        }
        case 'street_to_corridor':
          return { ...prev, mapId: 'corridor', playerX: 12.2, playerY: 2.6 };
        case 'street_melci':
          if (prev.flags.melciState === 'slapped') {
            return { ...prev, activeDialogueId: 'street_melci_after_slap' };
          }
          if (prev.flags.melciState === 'dismissed') {
            return { ...prev, activeDialogueId: 'street_melci_after_dismissed' };
          }
          return { ...prev, activeDialogueId: 'street_melci_1' };
        case 'street_lamp':
          return { ...prev, activeDialogueId: 'street_lamp_inspect' };
        case 'street_ewaste':
          return { ...prev, activeDialogueId: 'street_ewaste_inspect' };
        case 'street_junction':
          return { ...prev, activeDialogueId: 'street_junction_inspect' };
        case 'street_vending':
          return { ...prev, activeDialogueId: 'street_vending_inspect' };
        case 'street_transformer':
          return { ...prev, activeDialogueId: 'shed_transformer_inspect' };
        case 'street_shed_door':
          if (prev.flags.shedDoorOpen) {
            return {
              ...prev,
              mapId: 'shed',
              playerX: 2.2,
              playerY: 4.8,
              flags: { ...prev.flags, shedQuestStarted: true },
            };
          }
          return {
            ...prev,
            activeDialogueId: 'shed_door_locked',
            flags: { ...prev.flags, shedQuestStarted: true },
          };
        case 'street_to_alley':
          return {
            ...prev,
            mapId: 'alley',
            playerX: 2.2,
            playerY: 3.5,
          };
        case 'alley_to_street':
          return {
            ...prev,
            mapId: 'street',
            playerX: 12.1,
            playerY: 6.5,
          };
        case 'street_paulina_crate':
          return {
            ...prev,
            activeDialogueId: prev.flags.paulinaCrateOpened
              ? 'paulina_crate_empty'
              : 'paulina_crate_inspect',
          };
        case 'street_inpost_locker':
          if (prev.flags.fifiLockerOpened) {
            return { ...prev, activeDialogueId: 'street_inpost_done' };
          }
          if (prev.flags.fifiQuestStarted || prev.flags.logsInspected) {
            return { ...prev, activeDialogueId: 'street_inpost_inspect' };
          }
          return { ...prev, activeDialogueId: 'street_inpost_before_act2' };
        case 'street_rysiek_stall':
          if (prev.flags.rysiekClosed) {
            return { ...prev, activeDialogueId: 'street_rysiek_closed' };
          }
          if (prev.flags.gpuAcquired) {
            return { ...prev, activeDialogueId: 'street_rysiek_done' };
          }
          if (prev.act < 2 || !prev.flags.logsInspected) {
            return { ...prev, activeDialogueId: 'street_rysiek_before_act2' };
          }
          if (prev.flags.gpuNegotiatedPrice === 50) {
            return { ...prev, activeDialogueId: 'street_rysiek_miner_discount' };
          }
          if (prev.flags.gpuNegotiatedPrice === 60) {
            return { ...prev, activeDialogueId: 'street_rysiek_tech_discount' };
          }
          if (prev.flags.gpuNegotiatedPrice === 70) {
            return { ...prev, activeDialogueId: 'street_rysiek_bluff_discount' };
          }
          return { ...prev, activeDialogueId: 'street_rysiek_intro' };
        case 'shed_to_street':
          return { ...prev, mapId: 'street', playerX: 12.2, playerY: 3.1 };
        case 'shed_synth_grass':
          return { ...prev, activeDialogueId: 'shed_grass_pickup' };
        case 'shed_copper_wires':
          return { ...prev, activeDialogueId: 'shed_cables_pickup' };
        case 'shed_goat':
          return {
            ...prev,
            activeDialogueId: prev.flags.cyberMilkObtained ? 'shed_goat_done' : 'shed_goat_intro',
          };
        case 'basement_to_corridor':
          return { ...prev, mapId: 'corridor', playerX: 11.5, playerY: 4.2 };
        case 'basement_kartofel_scrap':
          return {
            ...prev,
            activeDialogueId: prev.flags.kartofelFound
              ? 'kartofel_scrap_done'
              : 'kartofel_scrap_inspect',
          };
        case 'basement_router':
          if (prev.flags.danekMinerTip && !prev.flags.minerDiscovered) {
            return { ...prev, activeDialogueId: 'danek_miner_tip' };
          }
          if (prev.flags.routerFixed) {
            if (
              prev.flags.redPixelQuestStarted &&
              !prev.flags.redPixelCompleted &&
              !prev.flags.redPixelHostsDumped
            ) {
              return { ...prev, activeDialogueId: 'redpixel_router_hosts' };
            }
            return {
              ...prev,
              toast: {
                id: Date.now(),
                text: `Router działa stabilnie (Ping ${prev.stats.ping} ms). Wróć do kapsuły!`,
                tone: 'info',
              },
            };
          }
          return { ...prev, activeDialogueId: 'act1_router_prep' };
        case 'basement_miner':
          if (prev.flags.minerState === 'cut') {
            return { ...prev, activeDialogueId: 'act1_miner_after_cut' };
          }
          if (prev.flags.minerState === 'hijacked') {
            return { ...prev, activeDialogueId: 'act1_miner_after_hijacked' };
          }
          return { ...prev, activeDialogueId: 'act1_miner' };
        case 'server_coolant_valve':
          return {
            ...prev,
            activeDialogueId: prev.flags.serverCooled
              ? 'act4_coolant_already'
              : 'act4_coolant_valve',
          };
        case 'server_main_console':
          if (prev.act === 5) {
            return {
              ...prev,
              activeDialogueId: prev.flags.sharedLastCig ? 'act5_cisza_8' : 'act5_cisza_4',
            };
          }
          if (!prev.flags.thermalCrisisActive) {
            sound.playGlitch();
            return { ...prev, activeDialogueId: 'act4_crisis_1' };
          }
          return {
            ...prev,
            toast: {
              id: Date.now(),
              text: prev.flags.serverCooled
                ? 'Rdzeń schłodzony azotem! Podejdź do Stanowiska Flagera po prawej!'
                : 'Temperatura rdzenia 92%! Podejdź do Stanowiska Flagera lub Zaworu Azotu po lewej!',
              tone: 'rust',
            },
          };
        case 'server_flager_desk':
          if (prev.act === 5) {
            return {
              ...prev,
              activeDialogueId: prev.flags.sharedLastCig ? 'act5_cisza_8' : 'act5_cisza_1',
            };
          }
          if (!prev.flags.thermalCrisisActive) {
            return { ...prev, activeDialogueId: 'act4_flager_idle' };
          }
          return { ...prev, activeDialogueId: 'act4_reversal_1' };
        case 'server_kondzio_holo':
          return { ...prev, activeDialogueId: 'act4_kondzio_holo' };
        default:
          return prev;
      }
    });
  }, []);

  const handlePlayerMoveSync = useCallback((x: number, y: number) => {
    setState((prev) => ({ ...prev, playerX: x, playerY: y }));
  }, []);

  // Minigame & Modal callbacks
  const handleRouterSuccess = useCallback((result?: { flawless: boolean }) => {
    sound.playGlitch();
    setState((prev) => {
      let next: GameState = {
        ...prev,
        activeModal: null,
        activeDialogueId: 'act1_router_anomaly',
      };
      if (result?.flawless) {
        const prevLevel = next.level;
        next = grantXp(next, 25, {
          sourceId: 'milestone:router_flawless',
          label: 'Bezbłędne spięcie światłowodu',
        });
        if (next.level > prevLevel) {
          sound.playLevelUp();
        }
      }
      return next;
    });
  }, []);

  const handleBuyItem = useCallback((itemId: string) => {
    setState((prev) => {
      const prevLevel = prev.level;
      const { nextState, message } = buyShopItem(prev, itemId);
      sound.playBlik();
      if (nextState.level > prevLevel) {
        sound.playLevelUp();
      }
      return {
        ...nextState,
        toast: nextState.level > prevLevel ? nextState.toast : { id: Date.now(), text: message, tone: 'credit' },
      };
    });
  }, []);

  const handleSellDdr4 = useCallback(() => {
    setState((prev) => {
      const prevLevel = prev.level;
      const { nextState, message } = sellDdr4InShop(prev);
      sound.playBlik();
      if (nextState.level > prevLevel) {
        sound.playLevelUp();
      }
      return {
        ...nextState,
        toast: nextState.level > prevLevel ? nextState.toast : { id: Date.now(), text: message, tone: 'credit' },
      };
    });
  }, []);

  const handleTradeDdr4ForPotato = useCallback(() => {
    setState((prev) => {
      const prevLevel = prev.level;
      const { nextState, message } = tradeDdr4ForPotato(prev);
      sound.playBlik();
      if (nextState.level > prevLevel) {
        sound.playLevelUp();
      }
      return {
        ...nextState,
        toast: nextState.level > prevLevel ? nextState.toast : { id: Date.now(), text: message, tone: 'credit' },
      };
    });
  }, []);

  const handleLaunchPubg = useCallback(() => {
    // Act II opens with a long uninterrupted scene, so confirm first and list open threads.
    setState((prev) => {
      const unfinished = getUnfinishedSideQuests(prev.flags);
      return {
        ...prev,
        activeModal: null,
        activeDialogueId: 'act1_pubg_confirm',
        toast:
          unfinished.length > 0
            ? { id: Date.now(), text: `Otwarte wątki: ${unfinished.join(' · ')}`, tone: 'warn' }
            : prev.toast,
      };
    });
  }, []);

  const handleInspectGpuAlert = useCallback(() => {
    sound.playRadioChirp();
    setState((prev) => ({
      ...prev,
      activeModal: null,
      // Replaying the tip must not re-announce the quest.
      activeDialogueId: prev.flags.gpuQuestStarted ? 'gpu_alert_flager_replay' : 'gpu_alert_flager',
    }));
  }, []);

  const handlePredictiveLogsComplete = useCallback(() => {
    sound.playUiClick();
    setState((prev) => {
      const prevLevel = prev.level;
      const next = grantXp(
        {
          ...prev,
          activeModal: null,
          flags: { ...prev.flags, logsInspected: true },
          activeDialogueId: 'act2_after_logs',
        },
        35,
        {
          sourceId: 'milestone:predictive_logs',
          label: 'Analiza Logów Predykcyjnych',
        }
      );
      if (next.level > prevLevel) {
        sound.playLevelUp();
      }
      return next;
    });
  }, []);

  const handleStreamComplete = useCallback((summary: StreamAuditSummary) => {
    sound.playBlik();
    setState((prev) => {
      const prevLevel = prev.level;
      const next = applyDialogueEffect(
        prev,
        {
          stats: {
            kredyty: summary.totalPayout,
            autonomia: summary.autonomiaDelta,
            antyJulek: summary.antyJulekDelta,
          },
          xp: summary.xpEarned,
          flags: { streamResult: streamResultFor(summary.pionizedCount) },
          addJournal: {
            id: 'entry_act3_stream_result',
            title: `Akt III: Transmisja zakończona (${summary.pionizedCount}/${summary.totalCallers} spionizowanych)`,
            body: `Transmisja przyniosła +${summary.totalPayout.toLocaleString('pl-PL')} Kredytów (${summary.pionizedCount}/${summary.totalCallers} spionizowanych dzwoniących, zaangażowanie ${summary.finalEngagement}%). Kamery gasną — przed zejściem na -2 trzeba się rozliczyć z Kondziem.`,
            act: 3,
          },
          toast: `+${summary.totalPayout.toLocaleString('pl-PL')} K z transmisji (${summary.pionizedCount}/${summary.totalCallers} spionizowanych)!`,
        },
        {
          sourceId: 'milestone:stream_duel',
          label: 'Transmisja Pionizacja',
        }
      );
      if (next.level > prevLevel) {
        sound.playLevelUp();
      }
      return {
        ...next,
        activeModal: null,
        activeDialogueId: 'act3_stream_outro',
      };
    });
  }, []);

  useEffect(() => {
    if (state.mode === 'cyberspace') return;
    setCyberReady(false);
    setFlight(null);
  }, [state.mode]);

  const changeCyberDifficulty = useCallback((d: Difficulty) => {
    sound.playUiClick();
    setCyberDifficulty(d);
    saveDifficulty(d);
  }, []);

  const handlePickDifficulty = useCallback(
    (d: Difficulty) => {
      changeCyberDifficulty(d);
      setCyberReady(true);
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    },
    [changeCyberDifficulty]
  );

  const handleBossClimax = useCallback((result: FlightResult) => {
    sound.playGlitch();
    setCyberCheckpoint(null);
    // Flights started from a dev shortcut show the summary but leave the records alone
    const dev = devRunRef.current || /[?&](boss|shooter)=1/.test(window.location.search);
    const outcome = dev
      ? { previous: loadRecords()[result.easiest]?.score ?? 0, isRecord: false }
      : submitFlight(result);
    setFlight({ result, ...outcome });
    if (outcome.isRecord) sound.playVictory();
  }, []);

  const handleFlightContinue = useCallback(() => {
    if (!flight) return;
    sound.playUiClick();
    setFlight(null);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const earned = gradeEarnsXp(flightGrade(flight.result));
    setState((prev) => {
      const prevLevel = prev.level;
      const beaten = grantXp(
        {
          ...prev,
          act: 5,
          flags: { ...prev.flags, bossDefeated: true },
          activeDialogueId: 'act5_freeze_1',
        },
        100,
        {
          sourceId: 'milestone:boss_witek',
          label: 'Pokonanie WITEK-OMEGA',
        }
      );
      const next = earned
        ? grantXp(beaten, GRADE_XP, { sourceId: GRADE_XP_SOURCE, label: 'Ocena lotu przez cyberprzestrzeń' })
        : beaten;
      if (next.level > prevLevel) {
        sound.playLevelUp();
      }
      return next;
    });
  }, [flight]);

  const handleBossDefeat = useCallback(
    (phaseReached: number, hpRemaining: number, checkpoint: CyberCheckpoint) => {
      setCyberCheckpoint(checkpoint);
      setState((prev) => {
        const rank = getXpRank(prev.xp, prev.level);
        return {
          ...prev,
          shell: 'gameover',
          snapshot: {
            outcome: 'defeat',
            endingTitle: 'Synapsy Przepalone',
            endingSummary:
              'WITEK-OMEGA zalał Twój bufor neuronowy rdzawym kodem. Flager odciął kevlarowy kabel w ostatniej milisekundzie — możesz spróbować ponownie wejść do rdzenia.',
            actReached: 4,
            level: prev.level,
            xp: prev.xp,
            xpRankTitle: rank.title,
            stats: { ...prev.stats },
            playTimeSeconds: prev.playTimeSeconds,
            bossPhaseReached: phaseReached,
            bossHpPercent: hpRemaining,
            flags: { ...prev.flags },
          },
        };
      });
    },
    []
  );

  const handleRetryBoss = useCallback(() => {
    sound.playUiClick();
    setBossRunKey((k) => k + 1);
    setState((prev) => ({
      ...prev,
      shell: 'playing',
      mode: 'cyberspace',
      snapshot: null,
      activeDialogueId: null,
    }));
  }, []);

  const openBossTest = useCallback(() => {
    sound.playUiClick();
    setBossTestOpen(true);
  }, []);

  const startBossTest = useCallback((cfg: BossTestConfig) => {
    sound.playUiClick();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    devRunRef.current = true;
    setCyberCheckpoint(null);
    setCyberDifficulty(cfg.difficulty);
    setCyberReady(true);
    setBossTestOpen(false);
    setBossStart(getBossStartConfig(cfg));
    setBossRunKey((k) => k + 1);
    setState((prev) => ({
      ...buildBossTestState(createInitialState(true), cfg),
      muted: prev.muted,
    }));
  }, []);

  const handleWatchEpilogueFromTitle = useCallback(() => {
    sound.playUiClick();
    setEpilogueReturnTarget('title');
    setEpilogueRunKey((k) => k + 1);
    setState((prev) => ({
      ...prev,
      shell: 'epilogue',
      activeDialogueId: null,
      activeModal: null,
    }));
  }, []);

  const handleReplayEpilogueFromVictory = useCallback(() => {
    sound.playUiClick();
    setEpilogueReturnTarget('gameover');
    setEpilogueRunKey((k) => k + 1);
    setState((prev) => ({
      ...prev,
      shell: 'epilogue',
      activeDialogueId: null,
      activeModal: null,
    }));
  }, []);

  const handleCompleteEpilogue = useCallback(() => {
    markEpilogueUnlocked();
    setEpilogueUnlocked(true);
    setState((prev) => {
      if (epilogueReturnTarget === 'title' || !prev.snapshot) {
        return { ...createInitialState(false), muted: prev.muted };
      }
      return {
        ...prev,
        shell: 'gameover',
      };
    });
  }, [epilogueReturnTarget]);

  const activeDialogue = state.activeDialogueId ? DIALOGUES[state.activeDialogueId] : null;
  const inputLocked =
    state.shell !== 'playing' ||
    Boolean(activeDialogue) ||
    Boolean(state.activeModal) ||
    saveModal.open ||
    driveModalOpen;

  return (
    <main
      className={`relative w-full h-full overflow-hidden bg-[#080a0d] ${
        activeVisualFx === 'slap_glitch' || activeVisualFx === 'shock_glitch'
          ? 'animate-slap-shake'
          : ''
      }`}
    >
      <Suspense fallback={null}>
      {state.shell === 'title' ? (
        <>
          <TitleScreen
            onStart={openCharacterCreation}
            hasSavedRun={hasSavedRun}
            latestSaveSummary={latestSaveSummary}
            modalOpen={saveModal.open || bossTestOpen}
            onContinue={continueSavedGame}
            onOpenLoadSlots={() => openSaveSlotsModal('load')}
            epilogueUnlocked={epilogueUnlocked}
            onWatchEpilogue={handleWatchEpilogueFromTitle}
            onDevBossTest={openBossTest}
          />
          {bossTestOpen && (
            <BossTestModal
              initialStats={{
                lutownica: state.stats.lutownica,
                skrypty: state.stats.skrypty,
                antyJulek: state.stats.antyJulek,
                gadane: state.stats.gadane,
                cwaniactwo: state.stats.cwaniactwo,
              }}
              onConfirm={startBossTest}
              onCancel={() => setBossTestOpen(false)}
            />
          )}
        </>
      ) : state.shell === 'character_creation' ? (
        <CharacterCreationModal
          onConfirm={confirmCharacterBuild}
          onCancel={returnToTitle}
        />
      ) : state.shell === 'prologue' ? (
        <PrologueCutscene
          muted={state.muted}
          onComplete={handleCompletePrologue}
        />
      ) : state.shell === 'epilogue' ? (
        <EpilogueCutscene
          key={epilogueRunKey}
          narratorEnabled={narratorEnabled}
          muted={state.muted}
          hasFifiDrive={Boolean(
            state.snapshot?.flags.fifiQuestCompleted || state.flags.fifiQuestCompleted
          )}
          onToggleNarrator={toggleNarrator}
          onToggleMute={toggleMute}
          onComplete={handleCompleteEpilogue}
        />
      ) : (
        <>
          {/* Isolated 3D WebGL Layer: Physical World OR Cyberspace Boss Arena */}
          {state.mode === 'physical' ? (
            <TopDown3DViewport
              mapId={state.mapId}
              act={state.act}
              initialX={state.playerX}
              initialY={state.playerY}
              stats={state.stats}
              flags={state.flags}
              inputLocked={inputLocked}
              touchControlsEnabled={touchControlsEnabled}
              activeVisualFx={activeVisualFx}
              onPlayerMoveSync={handlePlayerMoveSync}
              onInteract={handleInteract}
            />
          ) : (
            <Cyberspace3DViewport
              key={bossRunKey}
              skrypty={state.stats.skrypty}
              boughtFirewall={state.flags.boughtFirewall}
              serverCooled={state.flags.serverCooled}
              biologicalReset={state.flags.biologicalReset}
              kartofelCharged={state.flags.kartofelCharged}
              goldenSilicon={state.flags.gpuOutcome === 'mounted'}
              flagerGpuAegis={state.flags.gpuOutcome === 'gifted_flager'}
              bossStart={bossStart}
              resumeFrom={cyberCheckpoint}
              paused={
                state.shell !== 'playing' ||
                askDifficulty ||
                showFlight ||
                Boolean(activeDialogue) ||
                saveModal.open ||
                driveModalOpen
              }
              difficulty={cyberDifficulty}
              touchControlsEnabled={touchControlsEnabled}
              onUseKartofelPowerbank={handleUseKartofelPowerbank}
              onPause={openPause}
              radioTiers={{
                flager: getNpcRelationship('flager', state.flags, state.stats).tier,
                witek: getNpcRelationship('witek', state.flags, state.stats).tier,
              }}
              onClimaxReached={handleBossClimax}
              onDefeat={handleBossDefeat}
            />
          )}

          {/* World-Matched Perimeter HUD — the Act IV fight draws its own minimal HUD instead */}
          {state.mode !== 'cyberspace' && (
            <HudOverlay
              state={state}
              touchControlsEnabled={touchControlsEnabled}
              narratorEnabled={narratorEnabled}
              onToggleTouchControls={toggleTouchControls}
              onToggleNarrator={toggleNarrator}
              onToggleInventory={() =>
                setState((prev) => ({
                  ...prev,
                  activeModal: prev.activeModal === 'inventory' ? null : 'inventory',
                }))
              }
              onOpenSaveSlots={() => openSaveSlotsModal('save')}
              onOpenDriveModels={() => {
                sound.playUiClick();
                setDriveModalOpen(true);
              }}
              onToggleMute={toggleMute}
              onPause={openPause}
              onRestart={openCharacterCreation}
            />
          )}

          {/* Capture-phase Touch Ghost-Click Guard for DialogueBox & all interactive modals */}
          <div
            data-testid="overlay-ghost-click-guard"
            onClickCapture={(e) => {
              if (isTouchGhostClickBlocked()) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            onPointerUpCapture={(e) => {
              if (isTouchGhostClickBlocked()) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            onTouchEndCapture={(e) => {
              if (isTouchGhostClickBlocked()) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
          >
            {/* In-engine cutscenes: cinema bars, REC / stream split, transitions over map switches */}
            {state.shell === 'playing' && <CinematicOverlay />}
            {cineTransition && (
              <CinematicTransition key={cineTransition.key} id={cineTransition.id} onDone={endCineTransition} />
            )}

            {/* MGS-style Implant Dialogue Overlay + Disco Elysium Passive Voices & 2d6 Checks */}
            {activeDialogue && state.shell === 'playing' && (
              <DialogueBox
                node={activeDialogue}
                act={state.act}
                stats={state.stats}
                flags={state.flags}
                failedWhiteChecks={state.failedWhiteChecks}
                attemptedRedChecks={state.attemptedRedChecks}
                narratorEnabled={narratorEnabled}
                muted={state.muted}
                onToggleNarrator={toggleNarrator}
                onAdvance={handleAdvanceDialogue}
                onChoose={handleDialogueChoice}
                onSkillRollComplete={handleSkillRollComplete}
                onKartofelBypass={handleKartofelBypass}
              />
            )}

            {/* Minigames & Terminals */}
            {/* Their own Suspense: the first time one loads, the game behind it stays on screen. */}
            <Suspense fallback={null}>
            {state.activeModal === 'router_minigame' && (
              <RouterMinigame
                lutownica={state.stats.lutownica}
                onSuccess={handleRouterSuccess}
                onCancel={() => setState((prev) => ({ ...prev, activeModal: null }))}
                onShock={() => setState((prev) => applyRouterShock(prev))}
              />
            )}

            {state.activeModal === 'neo_vinted' && (
              <NeoVintedModal
                state={state}
                onBuy={handleBuyItem}
                onSellDdr4={handleSellDdr4}
                onTradeDdr4ForPotato={handleTradeDdr4ForPotato}
                onLaunchPubg={handleLaunchPubg}
                onInspectGpuAlert={handleInspectGpuAlert}
                onClose={() => setState((prev) => ({ ...prev, activeModal: null }))}
              />
            )}

            {state.activeModal === 'predictive_logs' && (
              <PredictiveLogsModal onComplete={handlePredictiveLogsComplete} />
            )}

            {state.activeModal === 'stream_duel' && (
              <StreamDuelModal
                act={state.act}
                stats={state.stats}
                flags={state.flags}
                onComplete={handleStreamComplete}
              />
            )}

            {state.activeModal === 'inventory' && (
              <InventoryDrawer
                state={state}
                onSpendSkillPoint={handleSpendSkillPoint}
                onConsumeCyberMilk={handleConsumeCyberMilk}
                onChargeKartofelBank={handleChargeKartofelBank}
                onClose={() => setState((prev) => ({ ...prev, activeModal: null }))}
              />
            )}
            </Suspense>
          </div>

          {/* Status Modals */}
          {state.shell === 'paused' && !saveModal.open && !driveModalOpen && (
            <PauseModal
              touchControlsEnabled={touchControlsEnabled}
              narratorEnabled={narratorEnabled}
              onToggleTouchControls={toggleTouchControls}
              onToggleNarrator={toggleNarrator}
              onOpenSaveSlots={() => openSaveSlotsModal('save')}
              onOpenDriveModels={() => {
                sound.playUiClick();
                setDriveModalOpen(true);
              }}
              onResume={resumeGame}
              onRestart={openCharacterCreation}
              onTitle={returnToTitle}
            />
          )}

          {askDifficulty && !activeDialogue && !saveModal.open && (
            <CyberDifficultyModal initial={cyberDifficulty} onPick={handlePickDifficulty} />
          )}

          {showFlight && flight && !saveModal.open && (
            <CyberResultModal
              result={flight.result}
              previous={flight.previous}
              isRecord={flight.isRecord}
              xpAvailable={!state.claimedXpSources[GRADE_XP_SOURCE]}
              onContinue={handleFlightContinue}
            />
          )}

          {state.shell === 'gameover' && state.snapshot && (
            <GameOverModal
              snapshot={state.snapshot}
              onRetryBoss={state.mode === 'cyberspace' ? handleRetryBoss : undefined}
              retryLabel={
                !cyberCheckpoint || cyberCheckpoint.stage === 'boss'
                  ? 'Powtórz walkę z WITEK-OMEGA'
                  : `Ponów od poziomu ${cyberCheckpoint.stage}`
              }
              retryOptions={<CyberDifficultyRow value={cyberDifficulty} onChange={changeCyberDifficulty} />}
              onReplayEpilogue={
                state.snapshot.outcome === 'victory' &&
                isGoodEndingId(state.snapshot.flags.endingId)
                  ? handleReplayEpilogueFromVictory
                  : undefined
              }
              onRestart={openCharacterCreation}
              onTitle={returnToTitle}
            />
          )}

          {/* Compositor-only Visual FX Overlays (Slap Retinal Glitch & Reset Biologiczny Fade) */}
          {activeVisualFx === 'slap_glitch' && (
            <div
              data-testid="fx-slap-glitch"
              className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-red-600/35 animate-retinal-glitch"
            >
              <div className="border-2 border-red-400 bg-black/85 px-5 py-2.5 font-mono text-xs sm:text-sm tracking-[0.2em] text-red-300 shadow-[0_0_32px_rgba(239,68,68,0.8)]">
                OPTIC_ERR // BIOMETRIC TRAUMA · -15% HEP
              </div>
            </div>
          )}

          {activeVisualFx === 'shock_glitch' && (
            <div
              data-testid="fx-shock-glitch"
              className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-sky-400/35 animate-shock-flash"
            >
              <div className="border-2 border-sky-300 bg-[#040c16]/90 px-5 py-2.5 font-mono text-xs sm:text-sm tracking-[0.2em] text-sky-200 shadow-[0_0_32px_rgba(56,189,248,0.85)]">
                {t('ESD_DISCHARGE // PORAŻENIE ELEKTROSTATYCZNE')}
              </div>
            </div>
          )}

          {activeVisualFx === 'fade_reset' && (
            <div
              data-testid="fx-fade-reset"
              className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center bg-[#03050a] animate-bio-fade"
            >
              <div className="border border-emerald-400/70 bg-black/90 px-6 py-3 font-mono text-xs sm:text-sm tracking-[0.22em] text-emerald-300 text-center">
                {t('RESET BIOLOGICZNY · NANOBOTY MEDYCZNE AKTYWNE')}
              </div>
            </div>
          )}
        </>
      )}

      <Suspense fallback={null}>
      {saveModal.open && (
        <SaveSlotsModal
          store={saveStore}
          currentState={state.shell === 'playing' || state.shell === 'paused' ? state : null}
          canSave={state.shell === 'playing' || state.shell === 'paused'}
          initialTab={saveModal.initialTab}
          validDialogueIds={VALID_DIALOGUE_IDS}
          onSaveSlot={handleSaveToSlot}
          onLoadSlot={handleLoadFromSlot}
          onRenameSlot={handleRenameSlot}
          onDeleteSlot={handleDeleteSlot}
          onImportSingle={handleImportSingleSlot}
          onImportBundle={handleImportBundle}
          onClose={closeSaveSlotsModal}
        />
      )}
      </Suspense>

      <Suspense fallback={null}>
      {driveModalOpen && (
        <DriveModelsModal
          onClose={() => {
            sound.playUiClick();
            setDriveModalOpen(false);
          }}
          onModelApplied={(message) => {
            setState((prev) => ({
              ...prev,
              toast: { id: Date.now(), text: message, tone: 'info' },
            }));
          }}
        />
      )}
      </Suspense>
      </Suspense>
    </main>
  );
}
