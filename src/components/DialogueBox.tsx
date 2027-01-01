import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SPEAKERS, type SpeakerId } from '../assets/portraits';
import { sound } from '../game/audio';
import { GestureDirector, isStrongLine, matchLinesToCues } from '../game/dialogueGestures';
import { CINEMATICS } from '../game/cinematics';
import { dialogueStage } from '../game/dialogueStage';
import { pollGamepadState, triggerGamepadRumble } from '../game/gamepad';
import { narrator, type NarratorSnapshot } from '../game/narrator';
import { resolveChoiceLabel, resolveDialoguePresentation } from '../game/relationships';
import {
  CORE_STATS_META,
  calculate2d6Chance,
  canBypassCheckWithKartofel,
  canSelectChoice,
  computeSkillModifiers,
  evaluatePassiveChecks,
  getDifficultyLabel,
  isChoiceVisible,
  isJulkizacjaActive,
  resolveSkillCheck,
} from '../game/rules';
import {
  buildCueTimeline,
  cueIndexAt,
  splitSubtitles,
  type SubtitleCue,
} from '../game/subtitles';
import type {
  ActNumber,
  DialogueChoice,
  DialogueNode,
  PlayerStats,
  SkillRollResult,
  StoryFlags,
} from '../game/types';
import { playVoiceLine, type VoiceCueDef } from '../game/voice';
import { t, useLang } from '../i18n';

interface DialogueBoxProps {
  node: DialogueNode;
  act?: ActNumber;
  stats: PlayerStats;
  flags: StoryFlags;
  failedWhiteChecks: Record<string, number>;
  attemptedRedChecks: Record<string, boolean>;
  narratorEnabled: boolean;
  muted: boolean;
  onToggleNarrator: () => void;
  onAdvance: () => void;
  onChoose: (choice: DialogueChoice) => void;
  onSkillRollComplete: (choice: DialogueChoice, result: SkillRollResult) => void;
  onKartofelBypass?: (choice: DialogueChoice) => void;
}

interface ActiveRollState {
  choice: DialogueChoice;
  result: SkillRollResult;
  displayDice: [number, number];
  settled: boolean;
}


interface HistoryEntry {
  id: number;
  who: string;
  colorHex: string;
  text: string;
  kind: 'line' | 'passive' | 'choice';
}

const PHONE_LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 540px)';

/** Telefon trzymany poziomo — tam odpowiedzi idą w jeden rząd, żeby nie zasłaniać sceny. */
function usePhoneLandscape(): boolean {
  const [match, setMatch] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(PHONE_LANDSCAPE_QUERY).matches
  );
  useEffect(() => {
    const mq = window.matchMedia(PHONE_LANDSCAPE_QUERY);
    const onChange = () => setMatch(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return match;
}

const AUTO_PREF_KEY = 'cyberblok4_dialogue_auto_v1';
/** Tyle czekamy na lektora, zanim napisy ruszą same. */
const VOICE_LOADING_WAIT_MS = 6000;
const AUTO_ADVANCE_DELAY_MS = 800;
const TICK_MS = 80;

function readAutoPref(): boolean {
  try {
    return window.localStorage.getItem(AUTO_PREF_KEY) === '1';
  } catch {
    return false;
  }
}

function chanceClass(chance: number): string {
  return chance >= 70 ? 'text-emerald-400' : chance >= 40 ? 'text-amber-400' : 'text-rose-400';
}

function DieFace({ value, accentHex }: { value: number; accentHex: string }) {
  return (
    <div
      className="flex h-9 w-9 items-center justify-center border-2 bg-[#070a0f] font-mono text-lg font-bold tabular-nums"
      style={{ borderColor: accentHex, color: accentHex }}
    >
      {value}
    </div>
  );
}

function IconButton({
  label,
  title,
  active,
  disabled,
  onClick,
  testId,
  children,
}: {
  label: string;
  title: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  testId?: string;
  children?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      title={t(title)}
      aria-label={t(title)}
      aria-pressed={active}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`flex items-center gap-1 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase transition-colors touch:min-h-[32px] touch:px-2 ${
        disabled
          ? 'cursor-not-allowed text-slate-600'
          : active
            ? 'cursor-pointer text-[#7dd3fc] hover:text-white'
            : 'cursor-pointer text-slate-500 hover:text-slate-200'
      }`}
    >
      {children}
      {t(label)}
    </button>
  );
}

export function DialogueBox({
  node,
  act,
  stats,
  flags,
  failedWhiteChecks,
  attemptedRedChecks,
  narratorEnabled,
  muted,
  onToggleNarrator,
  onAdvance,
  onChoose,
  onSkillRollComplete,
  onKartofelBypass,
}: DialogueBoxProps) {
  const speaker = SPEAKERS[node.speaker];
  const [activeRoll, setActiveRoll] = useState<ActiveRollState | null>(null);
  const [selectedChoiceIdx, setSelectedChoiceIdx] = useState(0);
  /** Rozwinięta odpowiedź (tylko jedna naraz); drugie kliknięcie w nią = wybór. */
  const [expandedChoiceIdx, setExpandedChoiceIdx] = useState<number | null>(null);
  const expandOnNavRef = useRef(false);
  const [narratorState, setNarratorState] = useState<NarratorSnapshot>(() => narrator.getSnapshot());
  const [autoAdvance, setAutoAdvance] = useState(readAutoPref);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [passiveDismissed, setPassiveDismissed] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [audioDuration, setAudioDuration] = useState<number | null>(null);
  const [explicitCues, setExplicitCues] = useState<VoiceCueDef[] | undefined>(undefined);
  const rollIntervalRef = useRef<number | null>(null);
  const rollTimeoutRef = useRef<number | null>(null);
  const historyIdRef = useRef(0);
  const loggedRef = useRef<{ key: string; upTo: number; passive: boolean }>({ key: '', upTo: -1, passive: false });
  const historyScrollRef = useRef<HTMLDivElement | null>(null);

  // Zegar napisów: `base` ms w chwili `anchor` (null = wstrzymany).
  const clockRef = useRef<{ base: number; anchor: number | null; loadingSince: number | null }>({
    base: 0,
    anchor: null,
    loadingSince: null,
  });

  const presentation = useMemo(() => resolveDialoguePresentation(node, flags, stats), [node, flags, stats]);
  useLang();
  /** Napisy, historia i lektor w wybranym języku; gesty dalej czytają polski oryginał. */
  const fullText = t(presentation.text);
  const stageNote = presentation.stageNote;
  const relationship = presentation.relationship;

  const visibleChoices = useMemo(() => {
    if (!node.choices) return [];
    return node.choices.filter((ch) => isChoiceVisible(ch, flags));
  }, [node.choices, flags]);

  const passiveVoices = useMemo(() => evaluatePassiveChecks(node, stats), [node, stats]);

  const lines = useMemo(() => splitSubtitles(fullText), [fullText]);
  const gestureLines = useMemo(
    () => matchLinesToCues(splitSubtitles(presentation.text), lines.length),
    [presentation.text, lines.length]
  );

  const timeline = useMemo<SubtitleCue[]>(
    () => buildCueTimeline(lines, audioDuration, explicitCues),
    [lines, audioDuration, explicitCues]
  );

  const totalMs = timeline.length > 0 ? timeline[timeline.length - 1].end : 0;
  const spokenEnd = totalMs;
  const finished = elapsed >= totalMs;
  const cueIdx = Math.max(0, cueIndexAt(timeline, elapsed));
  const showChoices = finished && visibleChoices.length > 0;
  const currentLine = lines[cueIdx] ?? null;
  /** Myśli cech wyskakują w okienku na górze chwilę po pierwszym zdaniu. */
  const passiveVisible =
    passiveVoices.length > 0 && !passiveDismissed && (finished || elapsed >= Math.min(1200, totalMs));
  const compact = usePhoneLandscape();

  const timelineRef = useRef({ timeline, spokenEnd, totalMs });
  timelineRef.current = { timeline, spokenEnd, totalMs };
  const historyOpenRef = useRef(historyOpen);
  historyOpenRef.current = historyOpen;

  // Gesty w scenie 3D: start każdego zdania (zgrany z głosem) to sygnał dla postaci.
  const gestureDirectorRef = useRef<GestureDirector | null>(null);
  gestureDirectorRef.current ??= new GestureDirector();
  const gestureKeyRef = useRef('');
  const castRef = useRef<SpeakerId[]>([]);
  useEffect(() => {
    if (!castRef.current.includes(node.speaker)) castRef.current = [...castRef.current, node.speaker];
    dialogueStage.setCast(castRef.current);
  }, [node.speaker]);
  useEffect(() => () => dialogueStage.end(), []);
  // Cutscenka: ujęcia kamery i efekty sceny dla węzła na ekranie (cinematics.ts).
  useEffect(() => {
    dialogueStage.setCinematic(node.id, CINEMATICS[node.id] ?? null);
  }, [node.id]);
  useEffect(() => {
    const key = `${node.id}|${fullText}|${cueIdx}`;
    if (lines.length === 0 || gestureKeyRef.current === key) return;
    gestureKeyRef.current = key;
    const start = { node, stageNote, lines: gestureLines, lineIdx: cueIdx, nowMs: performance.now() };
    dialogueStage.publishLine({ nodeId: node.id, lineIdx: cueIdx, speaker: node.speaker, strong: isStrongLine(start) });
    gestureDirectorRef.current!.faceToFace = dialogueStage.facingFlager();
    dialogueStage.publishGestures(gestureDirectorRef.current!.lineStarted(start));
  }, [node, fullText, stageNote, lines, gestureLines, cueIdx]);
  useEffect(() => {
    if (showChoices) dialogueStage.publishChoices();
  }, [showChoices, node.id]);

  const clearRollTimers = useCallback(() => {
    if (rollIntervalRef.current !== null) {
      window.clearInterval(rollIntervalRef.current);
      rollIntervalRef.current = null;
    }
    if (rollTimeoutRef.current !== null) {
      window.clearTimeout(rollTimeoutRef.current);
      rollTimeoutRef.current = null;
    }
  }, []);

  const readClock = useCallback((now: number) => {
    const c = clockRef.current;
    return c.base + (c.anchor !== null ? now - c.anchor : 0);
  }, []);

  const setClock = useCallback(
    (ms: number) => {
      const c = clockRef.current;
      c.base = ms;
      c.anchor = historyOpenRef.current ? null : performance.now();
      setElapsed(ms);
    },
    []
  );

  // Nowa kwestia: zerujemy napisy, rzut i wybór.
  useEffect(() => {
    clearRollTimers();
    setActiveRoll(null);
    setAudioDuration(null);
    setExplicitCues(undefined);
    clockRef.current = { base: 0, anchor: historyOpenRef.current ? null : performance.now(), loadingSince: null };
    setElapsed(0);
    const firstAllowed = visibleChoices.findIndex(
      (ch) => canSelectChoice(ch, stats, flags, failedWhiteChecks, attemptedRedChecks, act).allowed
    );
    setSelectedChoiceIdx(firstAllowed >= 0 ? firstAllowed : 0);
    setExpandedChoiceIdx(null);
    setPassiveDismissed(false);
    return () => clearRollTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.id, fullText, clearRollTimers]);

  useEffect(() => narrator.subscribe(setNarratorState), []);

  /** Głos kwestii: nagranie → lektor AI na żywo → same napisy. */
  const startVoice = useCallback(() => {
    let cancelled = false;
    clockRef.current = { base: 0, anchor: historyOpenRef.current ? null : performance.now(), loadingSince: null };
    setElapsed(0);
    void playVoiceLine({
      key: node.id,
      lineId: node.id,
      text: fullText,
      speaker: node.speaker,
      isCancelled: () => cancelled,
      onCues: setExplicitCues,
    });
    return () => {
      cancelled = true;
    };
  }, [node.id, fullText, node.speaker]);

  useEffect(() => {
    if (!narratorEnabled || muted || !fullText.trim()) {
      narrator.stop();
      return;
    }
    const cancel = startVoice();
    return () => {
      cancel();
      narrator.stop();
    };
  }, [narratorEnabled, muted, fullText, startVoice]);

  // Zegar: idzie za nagraniem, gdy gra; czeka na ładowanie lektora; inaczej tempo czytania.
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = performance.now();
      const c = clockRef.current;
      const snap = narrator.getSnapshot();
      const mine = snap.activeKey === node.id;
      const { spokenEnd: sEnd, totalMs: tMs } = timelineRef.current;

      if (historyOpenRef.current) {
        if (c.anchor !== null) {
          c.base = readClock(now);
          c.anchor = null;
        }
        return;
      }

      const pb = mine && snap.status === 'playing' ? narrator.getPlayback() : null;
      if (pb) {
        c.loadingSince = null;
        if (pb.duration !== null) setAudioDuration((d) => (d === pb.duration ? d : pb.duration));
        const audioMs = pb.currentTime * 1000;
        if (readClock(now) <= sEnd + 50) {
          c.base = audioMs;
          c.anchor = pb.paused ? null : now;
        }
      } else if (mine && snap.status === 'loading') {
        if (c.loadingSince === null) c.loadingSince = now;
        if (now - c.loadingSince < VOICE_LOADING_WAIT_MS) {
          if (c.anchor !== null) {
            c.base = readClock(now);
            c.anchor = null;
          }
          return;
        }
      }
      if (c.anchor === null) c.anchor = now;
      const value = Math.min(readClock(now), tMs + 1);
      setElapsed((prev) => (Math.abs(prev - value) < 1 ? prev : value));
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [node.id, readClock]);

  // Historia: dopisujemy zdania w miarę, jak się pokazują, i myśli cech, gdy wyskoczą.
  useEffect(() => {
    const key = `${node.id}|${fullText}`;
    if (loggedRef.current.key !== key) loggedRef.current = { key, upTo: -1, passive: false };
    const fresh: HistoryEntry[] = [];
    const upTo = finished ? lines.length - 1 : cueIdx;
    for (let i = loggedRef.current.upTo + 1; i <= upTo; i++) {
      if (lines[i] === undefined) continue;
      fresh.push({ id: historyIdRef.current++, who: speaker.name, colorHex: speaker.accentHex, text: lines[i], kind: 'line' });
    }
    loggedRef.current.upTo = Math.max(loggedRef.current.upTo, upTo);
    if (passiveVisible && !loggedRef.current.passive) {
      loggedRef.current.passive = true;
      for (const pv of passiveVoices) {
        fresh.push({
          id: historyIdRef.current++,
          who: CORE_STATS_META[pv.stat].label,
          colorHex: CORE_STATS_META[pv.stat].colorHex,
          text: pv.text,
          kind: 'passive',
        });
      }
    }
    if (fresh.length > 0) setHistory((h) => [...h, ...fresh].slice(-200));
  }, [cueIdx, finished, lines, passiveVisible, passiveVoices, node.id, fullText, speaker.name, speaker.accentHex]);

  useEffect(() => {
    if (historyOpen && historyScrollRef.current) {
      historyScrollRef.current.scrollTop = historyScrollRef.current.scrollHeight;
    }
  }, [historyOpen, history.length]);

  // Historia wstrzymuje głos razem z napisami.
  useEffect(() => {
    if (historyOpen) narrator.pause();
    else narrator.resume();
  }, [historyOpen]);

  /** Przeskok do następnego napisu (z przewinięciem nagrania). */
  const skipCue = useCallback(() => {
    const { timeline: tl, spokenEnd: sEnd, totalMs: tMs } = timelineRef.current;
    const now = performance.now();
    const current = readClock(now);
    const idx = Math.max(0, cueIndexAt(tl, current));
    const target = tl[idx + 1]?.start ?? tMs;
    const snap = narrator.getSnapshot();
    const mine = snap.activeKey === node.id && (snap.status === 'playing' || snap.status === 'loading');
    if (mine) {
      // Przeskok w trakcie ładowania lektora wyłącza głos tej kwestii — inaczej
      // nagranie zaczęłoby się od początku i cofnęło napisy.
      if (target < sEnd && snap.status === 'playing') narrator.seek(target / 1000);
      else narrator.stop();
    }
    setClock(target);
  }, [node.id, readClock, setClock]);

  const toggleAuto = useCallback(() => {
    setAutoAdvance((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AUTO_PREF_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }, []);

  // AUTO: po zakończonej kwestii bez wyborów przechodzimy dalej sami.
  const onAdvanceRef = useRef(onAdvance);
  onAdvanceRef.current = onAdvance;
  useEffect(() => {
    if (!autoAdvance || !finished || historyOpen || activeRoll || visibleChoices.length > 0) return;
    const id = window.setTimeout(() => onAdvanceRef.current(), AUTO_ADVANCE_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [autoAdvance, finished, historyOpen, activeRoll, visibleChoices.length, node.id, fullText]);

  const isNarratingThisNode =
    narratorState.activeKey === node.id &&
    (narratorState.status === 'loading' || narratorState.status === 'playing');

  const handleNarratorButtonClick = useCallback(() => {
    if (isNarratingThisNode) {
      narrator.stop();
      return;
    }
    if (!narratorEnabled) {
      onToggleNarrator();
      return;
    }
    if (!muted) startVoice();
  }, [isNarratingThisNode, narratorEnabled, muted, onToggleNarrator, startVoice]);

  const triggerChoice = useCallback(
    (ch: DialogueChoice) => {
      if (activeRoll) return;
      dialogueStage.publishGestures(gestureDirectorRef.current!.choiceMade(performance.now()));
      setHistory((h) => [
        ...h,
        {
          id: historyIdRef.current++,
          who: 'TY',
          colorHex: '#94a3b8',
          text: resolveChoiceLabel(ch, relationship),
          kind: 'choice' as const,
        },
      ].slice(-200));
      if (!ch.skillCheck) {
        onChoose(ch);
        return;
      }

      const result = resolveSkillCheck(ch.skillCheck, stats, flags, undefined, act);
      sound.playDiceRoll();
      triggerGamepadRumble(0.35, 0.5, 160);
      setActiveRoll({
        choice: ch,
        result,
        displayDice: [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1],
        settled: false,
      });

      rollIntervalRef.current = window.setInterval(() => {
        setActiveRoll((prev) =>
          prev && !prev.settled
            ? {
                ...prev,
                displayDice: [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1],
              }
            : prev
        );
      }, 65);

      rollTimeoutRef.current = window.setTimeout(() => {
        clearRollTimers();
        if (result.success) {
          sound.playCheckSuccess();
          triggerGamepadRumble(0.45, 0.7, 140);
        } else {
          sound.playCheckFail();
          triggerGamepadRumble(0.8, 1.0, 240);
        }
        setActiveRoll((prev) => (prev ? { ...prev, displayDice: [result.d1, result.d2], settled: true } : null));
      }, 520);
    },
    [act, activeRoll, clearRollTimers, flags, onChoose, stats, relationship]
  );

  const confirmSettledRoll = useCallback(() => {
    if (!activeRoll || !activeRoll.settled) return;
    const { choice, result } = activeRoll;
    setActiveRoll(null);
    onSkillRollComplete(choice, result);
  }, [activeRoll, onSkillRollComplete]);

  const cycleChoice = useCallback(
    (delta: number) => {
      if (visibleChoices.length === 0) return;
      setSelectedChoiceIdx((prev) => {
        const len = visibleChoices.length;
        for (let step = 1; step <= len; step++) {
          const cand = (prev + delta * step + len * 4) % len;
          if (canSelectChoice(visibleChoices[cand], stats, flags, failedWhiteChecks, attemptedRedChecks, act).allowed) {
            return cand;
          }
        }
        return (prev + delta + len) % len;
      });
    },
    [visibleChoices, stats, flags, failedWhiteChecks, attemptedRedChecks, act]
  );

  /** Strzałki / pad: przesuwają zaznaczenie i rozwijają nową odpowiedź. */
  const navigateChoice = useCallback(
    (delta: number) => {
      expandOnNavRef.current = true;
      cycleChoice(delta);
    },
    [cycleChoice]
  );

  useEffect(() => {
    if (!expandOnNavRef.current) return;
    expandOnNavRef.current = false;
    setExpandedChoiceIdx(selectedChoiceIdx);
  }, [selectedChoiceIdx]);

  /** Klik / dotyk / klawisz numeru: pierwszy rozwija, drugi w tę samą odpowiedź wybiera. */
  const pressChoice = useCallback(
    (idx: number) => {
      const ch = visibleChoices[idx];
      if (!ch) return;
      setSelectedChoiceIdx(idx);
      if (expandedChoiceIdx === idx) {
        if (canSelectChoice(ch, stats, flags, failedWhiteChecks, attemptedRedChecks, act).allowed) triggerChoice(ch);
        return;
      }
      setExpandedChoiceIdx(idx);
    },
    [visibleChoices, expandedChoiceIdx, stats, flags, failedWhiteChecks, attemptedRedChecks, act, triggerChoice]
  );

  const handlePrimaryConfirm = useCallback(() => {
    if (historyOpen) {
      setHistoryOpen(false);
      return;
    }
    if (activeRoll) {
      if (activeRoll.settled) confirmSettledRoll();
      return;
    }
    if (!finished) {
      skipCue();
      return;
    }
    if (visibleChoices.length === 0) {
      onAdvance();
      return;
    }
    // Pierwsze naciśnięcie rozwija zaznaczoną odpowiedź, drugie ją wybiera.
    if (expandedChoiceIdx !== selectedChoiceIdx) {
      setExpandedChoiceIdx(selectedChoiceIdx);
      return;
    }
    const target = visibleChoices[selectedChoiceIdx];
    if (target && canSelectChoice(target, stats, flags, failedWhiteChecks, attemptedRedChecks, act).allowed) {
      triggerChoice(target);
    }
  }, [
    expandedChoiceIdx,
    historyOpen,
    activeRoll,
    confirmSettledRoll,
    finished,
    skipCue,
    visibleChoices,
    onAdvance,
    selectedChoiceIdx,
    stats,
    flags,
    failedWhiteChecks,
    attemptedRedChecks,
    act,
    triggerChoice,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setHistoryOpen((o) => !o);
        return;
      }
      if (e.key === 'Escape' && historyOpen) {
        e.preventDefault();
        setHistoryOpen(false);
        return;
      }
      if (historyOpen) return;

      const choicesReady = !activeRoll && finished && visibleChoices.length > 0;
      if (e.key === 'ArrowUp' && choicesReady) {
        e.preventDefault();
        navigateChoice(-1);
        return;
      }
      if (e.key === 'ArrowDown' && choicesReady) {
        e.preventDefault();
        navigateChoice(1);
        return;
      }

      if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        handlePrimaryConfirm();
        return;
      }

      if (choicesReady) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < visibleChoices.length) {
          e.preventDefault();
          pressChoice(idx);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    historyOpen,
    activeRoll,
    finished,
    visibleChoices,
    navigateChoice,
    handlePrimaryConfirm,
    pressChoice,
  ]);

  // Pad: A = przeskok / dalej / wybór, krzyżak lub gałka = wybór odpowiedzi.
  const confirmRef = useRef(handlePrimaryConfirm);
  const cycleRef = useRef(navigateChoice);
  useEffect(() => {
    confirmRef.current = handlePrimaryConfirm;
    cycleRef.current = navigateChoice;
  }, [handlePrimaryConfirm, navigateChoice]);

  useEffect(() => {
    let rafId = 0;
    const initGp = pollGamepadState();
    let prevA = initGp.a;
    let prevNavY = 0;

    const poll = () => {
      const gp = pollGamepadState();
      if (gp.connected) {
        if (gp.a && !prevA) {
          confirmRef.current();
          triggerGamepadRumble(0.18, 0.28, 45);
        }
        const navY = gp.dpadUp || gp.moveY < -0.55 ? -1 : gp.dpadDown || gp.moveY > 0.55 ? 1 : 0;
        if (navY !== 0 && navY !== prevNavY) cycleRef.current(navY);
        prevNavY = navY;
      } else {
        prevNavY = 0;
      }
      prevA = gp.a;
      rafId = requestAnimationFrame(poll);
    };
    rafId = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const julkizacja = isJulkizacjaActive(stats, flags);
  const cueSpan = timeline[cueIdx] ? timeline[cueIdx].end - timeline[cueIdx].start : 1;
  const cueProgress = finished
    ? 1
    : timeline[cueIdx]
      ? Math.max(0, Math.min(1, (elapsed - timeline[cueIdx].start) / Math.max(1, cueSpan)))
      : 0;
  const voiceStatus = muted
    ? 'muted'
    : narratorState.activeKey === node.id
      ? narratorState.status
      : narratorEnabled
        ? 'idle'
        : 'off';

  const voiceError =
    narratorState.status === 'error' && narratorState.activeKey === node.id ? narratorState.error : null;

  const subtitleHidden = compact && showChoices && expandedChoiceIdx !== null;

  const subtitle = subtitleHidden ? null : (
    <div
      data-testid="dialogue-subtitle"
      role="button"
      tabIndex={-1}
      onClick={() => {
        if (!activeRoll && !showChoices) handlePrimaryConfirm();
      }}
      className={`pointer-events-auto w-full select-none text-center ${showChoices || activeRoll ? '' : 'cursor-pointer'}`}
    >
      <div className="mb-1 flex items-center justify-center gap-2 phone-land:mb-0.5">
        <span
          className="font-display text-sm font-bold tracking-[0.14em] uppercase sm:text-base phone-land:text-[13px]"
          style={{ color: speaker.accentHex }}
          data-testid="dialogue-speaker"
        >
          {t(speaker.name)}
        </span>
        {relationship && (
          <span
            data-testid="dialogue-relationship-tag"
            className="font-mono text-[10px] tracking-wider uppercase"
            style={{ color: relationship.colorHex }}
          >
            · {t(relationship.label)}
          </span>
        )}
        {julkizacja && <span className="font-mono text-[10px] text-red-400">{t('· JULKIZACJA')}</span>}
      </div>

      {stageNote && cueIdx === 0 && !finished && !compact && (
        <div className="mx-auto mb-1 max-w-[40rem] text-[11px] leading-snug text-slate-400 italic sm:text-xs">
          {t(stageNote)}
        </div>
      )}

      {currentLine !== null && (
        <div key={`${node.id}:${cueIdx}`} className="animate-subtitle-in mx-auto max-w-[46rem]" data-testid="dialogue-line">
          <p
            className={`text-[17px] leading-snug font-medium text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.95),0_0_14px_rgba(0,0,0,0.8)] sm:text-[19px] touch:text-[16px] phone-land:text-[15px] ${
              compact && showChoices ? 'line-clamp-2 text-[14px] text-slate-200' : ''
            }`}
          >
            {currentLine}
          </p>
        </div>
      )}

      {!showChoices && !activeRoll && (
        <div className="mt-2 flex items-center justify-center gap-3 phone-land:mt-1">
          {lines.length > 1 && (
            <div className="flex items-center gap-1" aria-hidden="true">
              {lines.map((_, i) => (
                <span key={i} className="relative h-[3px] w-4 overflow-hidden bg-white/15">
                  <span
                    className="absolute inset-y-0 left-0 bg-white/70"
                    style={{ width: `${i < cueIdx || finished ? 100 : i === cueIdx ? cueProgress * 100 : 0}%` }}
                  />
                </span>
              ))}
            </div>
          )}
          <button
            type="button"
            data-testid="dialogue-advance-btn"
            onClick={(e) => {
              e.stopPropagation();
              handlePrimaryConfirm();
            }}
            className={`font-mono text-[10px] tracking-wider uppercase transition-colors touch:min-h-[32px] touch:px-2 ${
              finished ? 'text-[#7dd3fc] hover:text-white' : 'text-slate-500 hover:text-slate-200'
            }`}
          >
            {finished ? (
              <span className={autoAdvance ? '' : 'animate-pulse motion-reduce:animate-none'}>
                {autoAdvance ? t('auto ▸') : node.nextNodeId ? t('▸ dalej') : t('▸ zamknij')}
                <span className="touch:hidden"> [E]</span>
              </span>
            ) : (
              <>
                {t('pomiń')}<span className="touch:hidden"> {t('[spacja]')}</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );

  /** Myśli cech: małe okienko na górze ekranu, poza napisami i odpowiedziami. */
  const passiveWindow = passiveVisible ? (
    <div
      data-testid="passive-voices"
      className="pointer-events-auto fixed top-[6.25rem] left-1/2 z-30 w-[min(30rem,calc(100vw-1.5rem))] -translate-x-1/2 touch:top-[5.5rem] phone-land:top-2 phone-land:w-[min(24rem,42vw)]"
      style={{ marginTop: 'env(safe-area-inset-top)' }}
    >
      <button
        type="button"
        onClick={() => setPassiveDismissed(true)}
        title={t('Ukryj myśl')}
        className="animate-subtitle-in block w-full cursor-pointer space-y-1.5 border border-slate-700/70 bg-[#05080c]/85 px-3 py-2 text-left shadow-lg backdrop-blur-sm"
      >
        {passiveVoices.map((pv) => {
          const meta = CORE_STATS_META[pv.stat];
          return (
            <div key={pv.id} data-testid={`passive-voice-${pv.id}`} className="border-l-2 pl-2" style={{ borderColor: meta.colorHex }}>
              <div className="flex items-center gap-2 font-mono text-[10px] font-bold tracking-wider uppercase">
                <span style={{ color: meta.colorHex }}>{t(meta.label)}</span>
                <span className="font-normal text-slate-500">{t('myśl ·')} {t(getDifficultyLabel(pv.difficulty))}</span>
                {pv.xpReward && <span className="ml-auto text-amber-400">+{pv.xpReward} XP</span>}
              </div>
              <p className="text-[12.5px] leading-snug text-slate-200 italic phone-land:text-[11.5px] phone-land:line-clamp-3">
                {t(pv.text)}
              </p>
            </div>
          );
        })}
      </button>
    </div>
  ) : null;

  /** Telefon poziomo: jeden rząd krótkich odpowiedzi, rozwinięta nad nim. */
  const compactChoices = (() => {
    const exp = expandedChoiceIdx !== null ? visibleChoices[expandedChoiceIdx] : undefined;
    const expStatus = exp ? canSelectChoice(exp, stats, flags, failedWhiteChecks, attemptedRedChecks, act) : null;
    const expSc = exp?.skillCheck;
    const expMods = expSc ? computeSkillModifiers(expSc, flags, stats, act) : null;
    const expMeta: string[] = [];
    if (exp && expStatus) {
      if (!expStatus.allowed && expStatus.reason) expMeta.push(expStatus.reason);
      if (expStatus.allowed && exp.sublabel) expMeta.push(exp.sublabel);
      if (expSc && expStatus.allowed) expMeta.push(`ST ${expSc.difficulty} · ${getDifficultyLabel(expSc.difficulty)}`);
      if (expMods && expMods.labels.length > 0 && expStatus.allowed) expMeta.push(expMods.labels.join(' · '));
    }
    const expBypass = Boolean(
      exp &&
        expSc &&
        expStatus &&
        onKartofelBypass &&
        canBypassCheckWithKartofel(expSc, flags) &&
        (expStatus.allowed || (expSc.kind === 'white' && failedWhiteChecks[expSc.id] !== undefined))
    );
    return (
      <div data-testid="dialogue-choices" className="animate-subtitle-in pointer-events-auto w-full space-y-1">
        {exp && expStatus && (
          <div className="mx-auto max-w-[40rem] bg-black/60 px-3 py-1.5 text-left backdrop-blur-[2px]">
            <button
              type="button"
              onClick={() => expandedChoiceIdx !== null && pressChoice(expandedChoiceIdx)}
              className={`block w-full text-left ${expStatus.allowed ? 'cursor-pointer text-white' : 'cursor-default text-slate-500'}`}
            >
              <span className="block text-[13.5px] leading-snug">{t(resolveChoiceLabel(exp, relationship))}</span>
              {expMeta.length > 0 && (
                <span className="mt-0.5 block font-mono text-[10px] leading-snug text-slate-400">{t(expMeta.join(' · '))}</span>
              )}
              {expStatus.allowed && (
                <span data-testid="choice-confirm-hint" className="mt-0.5 block font-mono text-[10px] tracking-wider text-[#7dd3fc] uppercase">
                  {t('dotknij ponownie, aby wybrać')}
                </span>
              )}
            </button>
            {expBypass && exp && onKartofelBypass && (
              <button
                type="button"
                data-testid={`kartofel-bypass-${exp.id}`}
                onClick={() => onKartofelBypass(exp)}
                className="mt-1 min-h-[32px] cursor-pointer font-mono text-[10px] text-emerald-300"
              >
                {t('↳ KARTOFEL-BANK: ciche hakowanie (100% sukces)')}
              </button>
            )}
          </div>
        )}
        <ol className="flex gap-1.5 overflow-x-auto overscroll-contain pb-0.5 [scrollbar-width:none]">
          {visibleChoices.map((ch, idx) => {
            const status = canSelectChoice(ch, stats, flags, failedWhiteChecks, attemptedRedChecks, act);
            const sc = ch.skillCheck;
            const scMeta = sc ? CORE_STATS_META[sc.stat] : null;
            const mods = sc ? computeSkillModifiers(sc, flags, stats, act) : null;
            const chance = sc && mods ? calculate2d6Chance(stats[sc.stat], mods.bonus, sc.difficulty) : null;
            const isExpanded = expandedChoiceIdx === idx;
            const accent = sc?.kind === 'red' ? 'border-rose-400' : 'border-[#38bdf8]';
            return (
              <li key={ch.id} className="min-w-[9rem] flex-1 basis-0">
                <button
                  type="button"
                  data-testid={`choice-${ch.id}`}
                  data-selected={isExpanded && status.allowed ? 'true' : 'false'}
                  data-expanded={isExpanded ? 'true' : 'false'}
                  aria-disabled={!status.allowed}
                  aria-expanded={isExpanded}
                  onClick={() => pressChoice(idx)}
                  className={`flex h-10 w-full items-center gap-1.5 border-b-2 bg-black/60 px-2.5 text-left outline-none backdrop-blur-[2px] transition-colors ${
                    !status.allowed
                      ? 'cursor-default border-transparent text-slate-600'
                      : isExpanded
                        ? `cursor-pointer bg-white/[0.12] text-white ${accent}`
                        : 'cursor-pointer border-transparent text-slate-200'
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate text-[12.5px]">{t(resolveChoiceLabel(ch, relationship))}</span>
                  {sc && scMeta && chance !== null && (
                    <span className="shrink-0 font-mono text-[10px] tabular-nums">
                      {sc.kind === 'red' && <span className="mr-0.5 text-rose-400">●</span>}
                      <span className={status.allowed ? chanceClass(chance) : ''}>{chance}%</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    );
  })();

  const choicesPanel = activeRoll ? (
    <div
      data-testid="skill-roll-panel"
      className="pointer-events-auto mx-auto flex w-full max-w-[40rem] flex-wrap items-center justify-center gap-3 bg-black/55 px-3 py-2 backdrop-blur-sm"
    >
      {(() => {
        const accent = activeRoll.settled ? (activeRoll.result.success ? '#10b981' : '#ef4444') : '#38bdf8';
        return (
          <div className="flex items-center gap-1.5">
            <DieFace value={activeRoll.displayDice[0]} accentHex={accent} />
            <span className="font-mono text-sm text-slate-500">+</span>
            <DieFace value={activeRoll.displayDice[1]} accentHex={accent} />
          </div>
        );
      })()}
      <div className="min-w-[10rem] text-left font-mono text-[11px]">
        <div style={{ color: CORE_STATS_META[activeRoll.result.stat].colorHex }} className="font-bold tracking-wider">
          {activeRoll.result.kind === 'red' ? t('CZERWONY') : t('BIAŁY')} {t('TEST ·')} {t(CORE_STATS_META[activeRoll.result.stat].label)}
        </div>
        {!activeRoll.settled ? (
          <div className="text-[#38bdf8]">{t('Rzut 2k6…')}</div>
        ) : (
          <>
            <div
              data-testid="skill-roll-verdict"
              className={`font-display text-base leading-tight font-bold tracking-wider ${
                activeRoll.result.success ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {activeRoll.result.isCritSuccess
                ? t('KRYTYCZNY SUKCES (6+6)!')
                : activeRoll.result.isCritFail
                  ? t('KRYTYCZNY PECH (1+1)!')
                  : activeRoll.result.success
                    ? t('TEST ZDANY')
                    : t('TEST NIEZDANY')}
            </div>
            <div className="text-slate-400 tabular-nums">
              {activeRoll.result.d1 + activeRoll.result.d2} + {t(CORE_STATS_META[activeRoll.result.stat].short)}{' '}
              {activeRoll.result.statValue}
              {activeRoll.result.modifierTotal !== 0 &&
                ` ${activeRoll.result.modifierTotal > 0 ? '+' : ''}${activeRoll.result.modifierTotal}`}{' '}
              = <strong className="text-white">{activeRoll.result.total}</strong> {t('vs ST')} {activeRoll.result.difficulty}
            </div>
          </>
        )}
      </div>
      {activeRoll.settled && (
        <button
          type="button"
          data-testid="skill-roll-continue"
          onClick={confirmSettledRoll}
          className="cursor-pointer bg-[#38bdf8] px-3 py-1.5 font-mono text-[11px] font-bold tracking-wider text-[#051018] uppercase hover:bg-[#7dd3fc] touch:min-h-[44px] touch:px-5"
        >
          {t('Dalej')}
        </button>
      )}
    </div>
  ) : showChoices && compact ? (
    compactChoices
  ) : showChoices ? (
    <ol
      data-testid="dialogue-choices"
      className="animate-subtitle-in pointer-events-auto mx-auto w-full max-w-[40rem] space-y-0.5 overflow-y-auto overscroll-contain bg-black/45 py-1 backdrop-blur-[2px] max-h-[42vh]"
    >
      {visibleChoices.map((ch, idx) => {
        const status = canSelectChoice(ch, stats, flags, failedWhiteChecks, attemptedRedChecks, act);
        const sc = ch.skillCheck;
        const scMeta = sc ? CORE_STATS_META[sc.stat] : null;
        const mods = sc ? computeSkillModifiers(sc, flags, stats, act) : null;
        const chance = sc && mods ? calculate2d6Chance(stats[sc.stat], mods.bonus, sc.difficulty) : null;
        const isExpanded = expandedChoiceIdx === idx;
        const isCursor = idx === selectedChoiceIdx && expandedChoiceIdx === null && status.allowed;
        const canKartofelBypass = Boolean(
          sc &&
            onKartofelBypass &&
            canBypassCheckWithKartofel(sc, flags) &&
            (status.allowed || (sc.kind === 'white' && failedWhiteChecks[sc.id] !== undefined))
        );
        const meta: string[] = [];
        if (!status.allowed && status.reason) meta.push(status.reason);
        if (status.allowed && ch.sublabel) meta.push(ch.sublabel);
        if (sc && status.allowed) meta.push(`ST ${sc.difficulty} · ${getDifficultyLabel(sc.difficulty)}`);
        const accentBorder = sc?.kind === 'red' ? 'border-rose-400' : 'border-[#38bdf8]';

        return (
          <li key={ch.id}>
            <button
              type="button"
              data-testid={`choice-${ch.id}`}
              data-selected={isExpanded && status.allowed ? 'true' : 'false'}
              data-expanded={isExpanded ? 'true' : 'false'}
              aria-disabled={!status.allowed}
              aria-expanded={isExpanded}
              onClick={() => pressChoice(idx)}
              className={`flex w-full gap-2.5 border-l-2 px-3 text-left outline-none transition-colors focus-visible:bg-white/[0.06] touch:min-h-[44px] ${
                isExpanded ? 'items-baseline py-2' : 'items-center py-1.5'
              } ${
                !status.allowed
                  ? `cursor-default text-slate-600 ${isExpanded ? 'border-slate-600 bg-white/[0.03]' : 'border-transparent'}`
                  : isExpanded
                    ? `cursor-pointer bg-white/[0.09] text-white ${accentBorder}`
                    : isCursor
                      ? `cursor-pointer text-slate-200 ${accentBorder}/50 hover:bg-white/[0.04]`
                      : 'cursor-pointer border-transparent text-slate-300 hover:bg-white/[0.04] hover:text-white'
              }`}
            >
              <span
                className={`w-3 shrink-0 font-mono text-[11px] touch:hidden ${isExpanded ? 'text-[#38bdf8]' : 'text-slate-500'}`}
              >
                {idx + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-baseline gap-1.5">
                  <span
                    className={`min-w-0 flex-1 text-[14px] leading-snug sm:text-[15px] ${isExpanded ? '' : 'truncate'}`}
                  >
                    {t(resolveChoiceLabel(ch, relationship))}
                  </span>
                  {sc && scMeta && chance !== null && (
                    <span className="shrink-0 font-mono text-[11px] whitespace-nowrap tabular-nums">
                      {sc.kind === 'red' && <span className="mr-1 text-rose-400">●</span>}
                      <span style={{ color: status.allowed ? scMeta.colorHex : undefined }}>{t(scMeta.short)}</span>{' '}
                      <span className={status.allowed ? chanceClass(chance) : ''}>{chance}%</span>
                    </span>
                  )}
                  {!sc && !status.allowed && !isExpanded && (
                    <span className="shrink-0 font-mono text-[10px] text-slate-600">{t('zablokowane')}</span>
                  )}
                </span>
                {isExpanded && (meta.length > 0 || (mods && mods.labels.length > 0)) && (
                  <span className="mt-0.5 block font-mono text-[10px] leading-snug text-slate-500 touch:text-[11px]">
                    {t(meta.join(' · '))}
                    {mods && mods.labels.length > 0 && status.allowed && (
                      <span className="text-emerald-400">
                        {meta.length > 0 ? ' · ' : ''}
                        {t(mods.labels.join(' · '))}
                      </span>
                    )}
                  </span>
                )}
                {isExpanded && status.allowed && (
                  <span
                    data-testid="choice-confirm-hint"
                    className="mt-1 block font-mono text-[10px] tracking-wider text-[#7dd3fc] uppercase"
                  >
                    <span className="touch:hidden">{t('kliknij ponownie lub [Enter], aby wybrać')}</span>
                    <span className="hidden touch:inline">{t('dotknij ponownie, aby wybrać')}</span>
                  </span>
                )}
              </span>
            </button>
            {isExpanded && canKartofelBypass && onKartofelBypass && (
              <button
                type="button"
                data-testid={`kartofel-bypass-${ch.id}`}
                onClick={() => onKartofelBypass(ch)}
                className="ml-8 cursor-pointer px-2 py-0.5 text-left font-mono text-[10px] text-emerald-300 hover:text-emerald-100 touch:min-h-[36px] touch:ml-3"
              >
                {t('↳ KARTOFEL-BANK: ciche hakowanie (100% sukces, rozładowuje pendrive)')}
              </button>
            )}
          </li>
        );
      })}
    </ol>
  ) : null;

  return (
    <div
      role="dialog"
      aria-label={t('Dialog: {0}', speaker.name)}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center"
      style={{
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
    >
      {/* Miękki cień pod napisami zamiast ramki */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[38vh] bg-gradient-to-t phone-land:h-[30vh] from-black/80 via-black/40 to-transparent"
      />

      <div className="relative flex w-full max-w-[52rem] flex-col items-center gap-2 phone-land:max-w-none">
        {/* Drobne przełączniki: AUTO, głos, historia */}
        <div className="pointer-events-auto flex items-center gap-1 self-end bg-black/30 phone-land:absolute phone-land:right-0 phone-land:bottom-full phone-land:mb-1">
          <IconButton
            label="AUTO"
            title={autoAdvance ? t('Auto-dalej włączone (kwestie przechodzą same)') : t('Włącz auto-dalej')}
            active={autoAdvance}
            onClick={toggleAuto}
            testId="dialogue-auto-btn"
          />
          <IconButton
            label={
              voiceStatus === 'muted'
                ? t('WYCISZ.')
                : voiceStatus === 'loading'
                  ? t('GŁOS…')
                  : voiceStatus === 'playing'
                    ? 'STOP'
                    : voiceStatus === 'off'
                      ? t('GŁOS WYŁ')
                      : t('GŁOS')
            }
            title={
              voiceError
                ? t('Głos niedostępny: {0}', voiceError)
                : muted
                ? t('Dźwięk wyciszony [M]')
                : isNarratingThisNode
                  ? t('Zatrzymaj głos')
                  : narratorEnabled
                    ? t('Odsłuchaj kwestię ponownie')
                    : t('Włącz głos [N]')
            }
            active={voiceStatus === 'playing' || voiceStatus === 'loading' || voiceStatus === 'idle'}
            disabled={muted}
            onClick={handleNarratorButtonClick}
            testId="dialogue-narrator-btn"
          >
            {voiceError && <span data-testid="dialogue-narrator-error" className="sr-only">{t(voiceError)}</span>}
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 shrink-0 ${
                voiceError
                  ? 'bg-amber-500/80'
                  : voiceStatus === 'playing'
                  ? 'animate-pulse bg-emerald-400 motion-reduce:animate-none'
                  : voiceStatus === 'loading'
                    ? 'animate-pulse bg-amber-400 motion-reduce:animate-none'
                    : voiceStatus === 'idle'
                      ? 'bg-[#38bdf8]'
                      : 'bg-slate-600'
              }`}
            />
          </IconButton>
          <IconButton
            label={t('HISTORIA')}
            title={t('Historia rozmowy [H]')}
            active={historyOpen}
            onClick={() => setHistoryOpen((o) => !o)}
            testId="dialogue-history-btn"
          />
        </div>

        <div className="flex w-full flex-col items-center gap-2 phone-land:gap-1">
          {subtitle}
          {choicesPanel}
        </div>
      </div>

      {!historyOpen && passiveWindow}

      {historyOpen && (
        <div
          data-testid="dialogue-history"
          className="pointer-events-auto fixed inset-y-0 right-0 z-40 flex w-full max-w-sm flex-col border-l border-slate-700/70 bg-[#05080c]/94 backdrop-blur-sm"
          style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
        >
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2">
            <span className="font-display text-sm font-bold tracking-[0.14em] text-slate-200 uppercase">
              {t('Historia rozmowy')}
            </span>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              className="cursor-pointer px-2 py-1 font-mono text-[11px] text-slate-400 hover:text-white touch:min-h-[40px]"
            >
              {t('zamknij')} <span className="touch:hidden">[H]</span>
            </button>
          </div>
          <div ref={historyScrollRef} className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-4 py-3">
            {history.length === 0 && <p className="text-sm text-slate-500">{t('Jeszcze nic nie padło.')}</p>}
            {history.map((h) => (
              <div key={h.id} className={h.kind === 'choice' ? 'border-l-2 border-slate-600 pl-2' : ''}>
                <div className="font-mono text-[10px] font-bold tracking-wider uppercase" style={{ color: h.colorHex }}>
                  {h.kind === 'choice' ? t('▸ Ty') : t(h.who)}
                </div>
                <p
                  className={`text-[13px] leading-snug ${
                    h.kind === 'passive' ? 'text-slate-300 italic' : h.kind === 'choice' ? 'text-slate-400' : 'text-slate-100'
                  }`}
                >
                  {t(h.text)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
