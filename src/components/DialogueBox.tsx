import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SPEAKERS } from '../assets/portraits';
import { sound } from '../game/audio';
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
  isJulkizacjaActive,
  resolveSkillCheck,
} from '../game/rules';
import type {
  ActNumber,
  DialogueChoice,
  DialogueNode,
  PlayerStats,
  SkillRollResult,
  StoryFlags,
} from '../game/types';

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

function DieFace({ value, accentHex, settled }: { value: number; accentHex: string; settled: boolean }) {
  return (
    <div
      className="w-9 h-9 sm:w-11 sm:h-11 bg-[#070a0f] border-2 flex items-center justify-center font-mono text-lg sm:text-xl font-bold tabular-nums transition-colors"
      style={{
        borderColor: settled ? accentHex : '#475569',
        color: settled ? accentHex : '#e2e8f0',
      }}
    >
      {value}
    </div>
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
  const [visibleChars, setVisibleChars] = useState(0);
  const [imgError, setImgError] = useState(false);
  const [activeRoll, setActiveRoll] = useState<ActiveRollState | null>(null);
  const [selectedChoiceIdx, setSelectedChoiceIdx] = useState(0);
  const [narratorState, setNarratorState] = useState<NarratorSnapshot>(() =>
    narrator.getSnapshot()
  );
  const rollIntervalRef = useRef<number | null>(null);
  const rollTimeoutRef = useRef<number | null>(null);

  const presentation = useMemo(
    () => resolveDialoguePresentation(node, flags, stats),
    [node, flags, stats]
  );
  const fullText = presentation.text;
  const stageNote = presentation.stageNote;
  const relationship = presentation.relationship;
  const isTyping = visibleChars < fullText.length;

  const visibleChoices = useMemo(() => {
    if (!node.choices) return [];
    return node.choices.filter(
      (ch) =>
        !(ch.hideIfFlag && flags[ch.hideIfFlag]) &&
        (!ch.showIfFlag || Boolean(flags[ch.showIfFlag]))
    );
  }, [node.choices, flags]);

  const passiveVoices = useMemo(() => evaluatePassiveChecks(node, stats), [node, stats]);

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

  useEffect(() => {
    clearRollTimers();
    setActiveRoll(null);
    setVisibleChars(0);
    setImgError(false);
    const firstAllowed = visibleChoices.findIndex(
      (ch) => canSelectChoice(ch, stats, flags, failedWhiteChecks, attemptedRedChecks, act).allowed
    );
    setSelectedChoiceIdx(firstAllowed >= 0 ? firstAllowed : 0);
    const id = window.setInterval(() => {
      setVisibleChars((prev) => {
        if (prev >= fullText.length) {
          window.clearInterval(id);
          return prev;
        }
        return Math.min(fullText.length, prev + 8);
      });
    }, 26);
    return () => {
      window.clearInterval(id);
      clearRollTimers();
    };
  }, [node.id, fullText, clearRollTimers]);

  // Subscribe to AI narrator status & auto-narrate active dialogue node
  useEffect(() => {
    return narrator.subscribe(setNarratorState);
  }, []);

  useEffect(() => {
    if (!narratorEnabled || muted) {
      narrator.stop();
      return;
    }
    void narrator.speak(node.id, fullText, node.speaker);
    return () => {
      narrator.stop();
    };
  }, [node.id, fullText, node.speaker, narratorEnabled, muted]);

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
      if (!muted) {
        void narrator.speak(node.id, fullText, node.speaker);
      }
      return;
    }
    if (!muted) {
      void narrator.speak(node.id, fullText, node.speaker);
    }
  }, [isNarratingThisNode, narratorEnabled, muted, node.id, fullText, node.speaker, onToggleNarrator]);

  const triggerChoice = useCallback(
    (ch: DialogueChoice) => {
      if (activeRoll) return;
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
        displayDice: [
          Math.floor(Math.random() * 6) + 1,
          Math.floor(Math.random() * 6) + 1,
        ],
        settled: false,
      });

      rollIntervalRef.current = window.setInterval(() => {
        setActiveRoll((prev) =>
          prev && !prev.settled
            ? {
                ...prev,
                displayDice: [
                  Math.floor(Math.random() * 6) + 1,
                  Math.floor(Math.random() * 6) + 1,
                ],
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
        setActiveRoll((prev) =>
          prev
            ? {
                ...prev,
                displayDice: [result.d1, result.d2],
                settled: true,
              }
            : null
        );
      }, 520);
    },
    [act, activeRoll, clearRollTimers, flags, onChoose, stats]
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
          if (
            canSelectChoice(
              visibleChoices[cand],
              stats,
              flags,
              failedWhiteChecks,
              attemptedRedChecks,
              act
            ).allowed
          ) {
            return cand;
          }
        }
        return (prev + delta + len) % len;
      });
    },
    [visibleChoices, stats, flags, failedWhiteChecks, attemptedRedChecks, act]
  );

  const handlePrimaryConfirm = useCallback(() => {
    if (activeRoll) {
      if (activeRoll.settled) {
        confirmSettledRoll();
      }
      return;
    }
    if (isTyping) {
      setVisibleChars(fullText.length);
      return;
    }
    if (visibleChoices.length === 0) {
      onAdvance();
      return;
    }
    const target = visibleChoices[selectedChoiceIdx] ?? visibleChoices[0];
    if (
      target &&
      canSelectChoice(target, stats, flags, failedWhiteChecks, attemptedRedChecks, act).allowed
    ) {
      triggerChoice(target);
    }
  }, [
    activeRoll,
    confirmSettledRoll,
    isTyping,
    fullText.length,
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
      if (e.key === 'ArrowUp' && !activeRoll && !isTyping && visibleChoices.length > 0) {
        e.preventDefault();
        cycleChoice(-1);
        return;
      }
      if (e.key === 'ArrowDown' && !activeRoll && !isTyping && visibleChoices.length > 0) {
        e.preventDefault();
        cycleChoice(1);
        return;
      }

      if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        handlePrimaryConfirm();
        return;
      }

      if (!activeRoll && !isTyping && visibleChoices.length > 0) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < visibleChoices.length) {
          const ch = visibleChoices[idx];
          if (canSelectChoice(ch, stats, flags, failedWhiteChecks, attemptedRedChecks, act).allowed) {
            e.preventDefault();
            setSelectedChoiceIdx(idx);
            triggerChoice(ch);
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    activeRoll,
    isTyping,
    visibleChoices,
    cycleChoice,
    handlePrimaryConfirm,
    stats,
    flags,
    failedWhiteChecks,
    attemptedRedChecks,
    act,
    triggerChoice,
  ]);

  // Gamepad polling for DialogueBox (D-Pad / Left Stick Y cycles choices; Pad A skips/advances/confirms)
  const confirmRef = useRef(handlePrimaryConfirm);
  const cycleRef = useRef(cycleChoice);
  useEffect(() => {
    confirmRef.current = handlePrimaryConfirm;
    cycleRef.current = cycleChoice;
  }, [handlePrimaryConfirm, cycleChoice]);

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
        if (navY !== 0 && navY !== prevNavY) {
          cycleRef.current(navY);
        }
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

  return (
    <div
      role="dialog"
      aria-label={`Dialog: ${speaker.name}`}
      className="fixed inset-x-0 bottom-0 z-30 pointer-events-none flex justify-center md:p-4"
      style={{
        paddingTop: '0.25rem',
        paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
      }}
    >
      <div className="pointer-events-auto w-full max-w-3xl bg-[#0b0f14]/96 border border-slate-700/90 shadow-[0_-10px_32px_rgba(0,0,0,0.85)] max-h-[88vh] flex flex-col phone-land:max-w-none phone-land:max-h-[82vh]">
        {/* Top metallic signal bar */}
        <div
          className="h-0.5 sm:h-1 w-full shrink-0"
          style={{ backgroundColor: speaker.accentHex }}
          aria-hidden="true"
        />

        <div className="p-2 sm:p-3 md:p-4 flex flex-col gap-1.5 sm:gap-2 overflow-y-auto overscroll-contain phone-land:grid phone-land:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] phone-land:grid-rows-[minmax(0,1fr)] phone-land:gap-3 phone-land:overflow-hidden phone-land:flex-1 phone-land:min-h-0">
          {/* Left column on phones held sideways: speaker, line and inner voices */}
          <div className="flex flex-col gap-1.5 sm:gap-2 min-h-0 phone-land:overflow-y-auto phone-land:overscroll-contain phone-land:pr-1">
          {/* Top Row: Compact Portrait + Speaker Header + Prose (always horizontal to save vertical space) */}
          <div className="flex flex-row gap-2.5 sm:gap-3 items-start">
            {/* MGS-style Implant Portrait Frame */}
            <div className="shrink-0 w-11 h-11 sm:w-14 sm:h-14 md:w-20 md:h-20 bg-[#070a0e] border border-slate-700 relative overflow-hidden">
              {speaker.image && !imgError ? (
                <img
                  src={speaker.image}
                  alt={speaker.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-1 text-center bg-[#0d131b]">
                  <svg viewBox="0 0 48 48" className="w-7 h-7 sm:w-9 sm:h-9" aria-hidden="true">
                    <rect x="8" y="8" width="32" height="32" fill="none" stroke={speaker.accentHex} strokeWidth="2" />
                    <circle cx="24" cy="20" r="6" fill={speaker.accentHex} fillOpacity="0.65" />
                    <path d="M13 37 C15 29 33 29 35 37" fill="none" stroke={speaker.accentHex} strokeWidth="2.5" />
                  </svg>
                </div>
              )}
              <div aria-hidden="true" className="absolute inset-0 crt-scanlines opacity-60" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-1.5 mb-0.5">
                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                  <span
                    className="font-display font-bold text-sm sm:text-base md:text-lg tracking-wide uppercase leading-tight truncate"
                    style={{ color: speaker.accentHex }}
                  >
                    {speaker.name}
                  </span>
                  {relationship && (
                    <span
                      data-testid="dialogue-relationship-tag"
                      className="px-1.5 py-0 border text-[9px] sm:text-[10px] font-mono uppercase tracking-wider leading-tight shrink-0 bg-[#0b1118]/80"
                      style={{
                        borderColor: `${relationship.colorHex}70`,
                        color: relationship.colorHex,
                      }}
                    >
                      {relationship.label}
                    </span>
                  )}
                  <span className="text-[10px] sm:text-[11px] font-mono text-slate-400 truncate">
                    {speaker.role}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {julkizacja && (
                    <span className="text-[10px] font-mono text-red-400">
                      JULKIZACJA
                    </span>
                  )}
                  <button
                    type="button"
                    data-testid="dialogue-narrator-btn"
                    disabled={muted}
                    onClick={handleNarratorButtonClick}
                    title={
                      muted
                        ? 'Dźwięk wyciszony [M]'
                        : isNarratingThisNode
                          ? 'Zatrzymaj lektora AI'
                          : narratorEnabled
                            ? 'Odsłuchaj kwestię ponownie (Lektor AI)'
                            : 'Włącz Lektora AI [N]'
                    }
                    className={`px-1.5 py-0.5 border text-[10px] font-mono uppercase tracking-wider flex items-center gap-1 transition-colors touch:min-h-[32px] touch:px-2 ${
                      muted
                        ? 'bg-[#0b1016] border-slate-800 text-slate-600 cursor-not-allowed'
                        : isNarratingThisNode
                          ? 'bg-[#0b2336] hover:bg-[#11314a] border-[#38bdf8] text-[#7dd3fc] cursor-pointer'
                          : narratorEnabled
                            ? 'bg-[#101822] hover:bg-[#192638] border-slate-700 hover:border-[#38bdf8]/70 text-slate-200 cursor-pointer'
                            : 'bg-[#0c1118] hover:bg-[#161f2b] border-slate-800 text-slate-400 cursor-pointer'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-1.5 h-1.5 shrink-0 ${
                        muted
                          ? 'bg-slate-600'
                          : narratorState.status === 'playing' && narratorState.activeKey === node.id
                            ? 'bg-emerald-400 animate-pulse motion-reduce:animate-none'
                            : narratorState.status === 'loading' && narratorState.activeKey === node.id
                              ? 'bg-amber-400 animate-pulse motion-reduce:animate-none'
                              : narratorEnabled
                                ? 'bg-[#38bdf8]'
                                : 'bg-slate-500'
                      }`}
                    />
                    <span>
                      {muted
                        ? 'WYCISZONY'
                        : narratorState.status === 'loading' && narratorState.activeKey === node.id
                          ? 'LEKTOR...'
                          : narratorState.status === 'playing' && narratorState.activeKey === node.id
                            ? 'STOP'
                            : narratorEnabled
                              ? 'GŁOS'
                              : 'GŁOS WYŁ'}
                    </span>
                  </button>
                </div>
              </div>

              {narratorState.status === 'error' &&
                narratorState.activeKey === node.id &&
                narratorState.error && (
                  <div
                    data-testid="dialogue-narrator-error"
                    className="mb-1 px-2 py-0.5 bg-amber-950/50 border border-amber-500/40 text-[10px] font-mono text-amber-300"
                  >
                    Lektor AI: {narratorState.error}
                  </div>
                )}

              {stageNote && (
                <div className="text-[10px] italic text-slate-400 mb-0.5 leading-tight">[{stageNote}]</div>
              )}

              <div
                onClick={() => {
                  if (isTyping) setVisibleChars(fullText.length);
                }}
                className="text-slate-100 text-xs sm:text-[13px] md:text-sm leading-snug whitespace-pre-line max-h-[24vh] overflow-y-auto pr-1 touch:text-[13px] touch:leading-normal phone-land:max-h-none phone-land:overflow-visible"
              >
                {fullText.slice(0, visibleChars)}
                {isTyping && <span className="inline-block w-1.5 h-3.5 bg-[#38bdf8] ml-1 align-middle" />}
              </div>
            </div>
          </div>

          {/* Disco Elysium-style Automatic Passive Skill Inner Voices */}
          {passiveVoices.length > 0 && (
            <div className="space-y-1" data-testid="passive-voices">
              {passiveVoices.map((pv) => {
                const meta = CORE_STATS_META[pv.stat];
                return (
                  <div
                    key={pv.id}
                    data-testid={`passive-voice-${pv.id}`}
                    className="px-2 py-1 bg-[#0e141d] border border-slate-700/80"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono leading-tight">
                      <span
                        className="w-1.5 h-1.5 shrink-0"
                        style={{ backgroundColor: meta.colorHex }}
                        aria-hidden="true"
                      />
                      <span className="font-bold tracking-wider" style={{ color: meta.colorHex }}>
                        {meta.label}
                      </span>
                      <span className="text-slate-400">
                        [Pasywny: {getDifficultyLabel(pv.difficulty)}]
                      </span>
                      {pv.xpReward && (
                        <span className="text-amber-400 ml-auto">+{pv.xpReward} XP</span>
                      )}
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-200 italic mt-0.5 leading-snug">
                      {pv.text}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          </div>

          {/* Right column on phones held sideways: roll / choices / continue */}
          <div className="min-h-0 phone-land:overflow-y-auto phone-land:overscroll-contain phone-land:pr-1">
          {/* Active 2d6 Skill Roll Overlay Panel */}
          {activeRoll ? (
            <div
              data-testid="skill-roll-panel"
              className="p-2.5 sm:p-3 bg-[#090d13] border border-slate-600 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-mono">
                <span
                  className="font-bold tracking-wider"
                  style={{ color: CORE_STATS_META[activeRoll.result.stat].colorHex }}
                >
                  {activeRoll.result.kind === 'red' ? 'CZERWONY TEST' : 'BIAŁY TEST'} ·{' '}
                  {CORE_STATS_META[activeRoll.result.stat].label}
                </span>
                <span className="text-slate-400 tabular-nums">
                  ST {activeRoll.result.difficulty} ({getDifficultyLabel(activeRoll.result.difficulty)}) · Szansa{' '}
                  {activeRoll.result.chancePercent}%
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <DieFace
                    value={activeRoll.displayDice[0]}
                    accentHex={
                      activeRoll.settled
                        ? activeRoll.result.success
                          ? '#10b981'
                          : '#ef4444'
                        : '#38bdf8'
                    }
                    settled={activeRoll.settled}
                  />
                  <span className="font-mono text-slate-400 text-sm">+</span>
                  <DieFace
                    value={activeRoll.displayDice[1]}
                    accentHex={
                      activeRoll.settled
                        ? activeRoll.result.success
                          ? '#10b981'
                          : '#ef4444'
                        : '#38bdf8'
                    }
                    settled={activeRoll.settled}
                  />
                </div>

                <div className="flex-1 min-w-[150px] font-mono text-[11px] sm:text-xs space-y-0.5">
                  {!activeRoll.settled ? (
                    <div className="text-[#38bdf8]">Rzut 2k6 w toku...</div>
                  ) : (
                    <>
                      <div
                        data-testid="skill-roll-verdict"
                        className={`font-display font-bold text-base sm:text-lg tracking-wider leading-tight ${
                          activeRoll.result.success ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {activeRoll.result.isCritSuccess
                          ? 'KRYTYCZNY SUKCES (6+6)!'
                          : activeRoll.result.isCritFail
                            ? 'KRYTYCZNY PECH (1+1)!'
                            : activeRoll.result.success
                              ? 'TEST ZDANY'
                              : 'TEST NIEZDANY'}
                      </div>
                      <div className="text-slate-300 tabular-nums">
                        Kości {activeRoll.result.d1 + activeRoll.result.d2} +{' '}
                        {CORE_STATS_META[activeRoll.result.stat].short}{' '}
                        {activeRoll.result.statValue}
                        {activeRoll.result.modifierTotal !== 0 && (
                          <>
                            {' '}
                            {activeRoll.result.modifierTotal > 0 ? '+' : ''}
                            {activeRoll.result.modifierTotal} mod
                          </>
                        )}{' '}
                        = <strong className="text-white">{activeRoll.result.total}</strong> vs ST{' '}
                        {activeRoll.result.difficulty}
                      </div>
                    </>
                  )}
                </div>

                {activeRoll.settled && (
                  <button
                    type="button"
                    data-testid="skill-roll-continue"
                    onClick={confirmSettledRoll}
                    className="px-3 py-1.5 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#051018] font-mono text-[11px] font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 touch:min-h-[44px] touch:px-5 touch:text-xs"
                  >
                    Kontynuuj
                  </button>
                )}
              </div>
            </div>
          ) : visibleChoices.length > 0 ? (
            <div className="space-y-1 pt-1.5 border-t border-slate-800 touch:space-y-1.5 phone-land:pt-0 phone-land:border-t-0">
              {visibleChoices.map((ch, idx) => {
                const status = canSelectChoice(
                  ch,
                  stats,
                  flags,
                  failedWhiteChecks,
                  attemptedRedChecks,
                  act
                );
                const sc = ch.skillCheck;
                const scMeta = sc ? CORE_STATS_META[sc.stat] : null;
                const mods = sc ? computeSkillModifiers(sc, flags, stats, act) : null;
                const chance =
                  sc && mods
                    ? calculate2d6Chance(stats[sc.stat], mods.bonus, sc.difficulty)
                    : null;
                const isHighlighted = idx === selectedChoiceIdx && status.allowed;
                const canKartofelBypass = Boolean(
                  sc &&
                    onKartofelBypass &&
                    canBypassCheckWithKartofel(sc, flags) &&
                    (status.allowed || (sc.kind === 'white' && failedWhiteChecks[sc.id] !== undefined))
                );
                const hasMetaLine = Boolean(
                  !status.allowed ||
                    ch.sublabel ||
                    (sc && status.allowed) ||
                    (mods && mods.labels.length > 0 && status.allowed)
                );

                return (
                  <div key={ch.id} className="space-y-1">
                    <button
                      type="button"
                      data-testid={`choice-${ch.id}`}
                      data-selected={isHighlighted ? 'true' : 'false'}
                      disabled={!status.allowed}
                      onMouseEnter={() => {
                        if (status.allowed) setSelectedChoiceIdx(idx);
                      }}
                      onClick={() => triggerChoice(ch)}
                      className={`w-full text-left px-2.5 py-1.5 border transition-colors flex flex-col gap-0.5 touch:min-h-[44px] touch:py-2 touch:justify-center active:brightness-125 ${
                        !status.allowed
                          ? 'bg-[#0c1015] border-slate-800 text-slate-500 cursor-not-allowed'
                          : sc?.kind === 'red'
                            ? isHighlighted
                              ? 'bg-[#25171c] border-rose-400 ring-1 ring-rose-400/60 text-slate-100 cursor-pointer'
                              : 'bg-[#191114] hover:bg-[#25171c] border-rose-800/80 hover:border-rose-400 text-slate-100 cursor-pointer'
                            : sc?.kind === 'white'
                              ? isHighlighted
                                ? 'bg-[#192536] border-[#38bdf8] ring-1 ring-[#38bdf8]/60 text-slate-100 cursor-pointer'
                                : 'bg-[#111924] hover:bg-[#192536] border-slate-600 hover:border-[#38bdf8] text-slate-100 cursor-pointer'
                              : isHighlighted
                                ? 'bg-[#1a2433] border-[#38bdf8] ring-1 ring-[#38bdf8]/60 text-slate-100 cursor-pointer'
                                : 'bg-[#121822] hover:bg-[#1a2433] border-slate-700 hover:border-[#38bdf8] text-slate-100 cursor-pointer'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-1.5">
                        <div className="flex items-start gap-1.5 text-[11px] sm:text-xs md:text-[13px] font-medium leading-tight min-w-0 flex-1 touch:text-[13px] touch:leading-snug">
                          <span className="font-mono text-[10px] text-[#38bdf8] mt-0.5 shrink-0 touch:hidden">
                            [{idx + 1}]
                          </span>
                          <span>{resolveChoiceLabel(ch, relationship)}</span>
                        </div>

                        {sc && scMeta && chance !== null && (
                          <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px] tabular-nums">
                            <span
                              className={`px-1 py-0 border ${
                                sc.kind === 'red'
                                  ? 'border-rose-500/70 text-rose-300 bg-rose-950/50'
                                  : 'border-slate-500/70 text-slate-200 bg-slate-900/70'
                              }`}
                            >
                              {sc.kind === 'red' ? 'CZERW.' : 'BIAŁY'} · {scMeta.short}
                            </span>
                            <span
                              className={`font-bold ${
                                chance >= 70
                                  ? 'text-emerald-400'
                                  : chance >= 40
                                    ? 'text-amber-400'
                                    : 'text-rose-400'
                              }`}
                            >
                              {chance}%
                            </span>
                          </div>
                        )}
                      </div>

                      {hasMetaLine && (
                        <div className="pl-5 flex flex-wrap items-center gap-x-2 gap-y-0 text-[10px] font-mono text-slate-400 leading-tight touch:pl-0 touch:text-[11px] touch:leading-snug">
                          {(!status.allowed || ch.sublabel) && (
                            <span>{status.allowed ? ch.sublabel : status.reason}</span>
                          )}
                          {sc && status.allowed && (
                            <span className="text-slate-500 tabular-nums">
                              ST {sc.difficulty} ({getDifficultyLabel(sc.difficulty)})
                            </span>
                          )}
                          {mods && mods.labels.length > 0 && status.allowed && (
                            <span className="text-emerald-400">
                              [{mods.labels.join(' · ')}]
                            </span>
                          )}
                        </div>
                      )}
                    </button>

                    {canKartofelBypass && onKartofelBypass && (
                      <button
                        type="button"
                        data-testid={`kartofel-bypass-${ch.id}`}
                        onClick={() => onKartofelBypass(ch)}
                        className="w-full text-left px-2.5 py-1 bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-500/80 text-emerald-200 font-mono text-[10px] flex flex-wrap items-center justify-between gap-1.5 cursor-pointer transition-colors"
                      >
                        <span>
                          KARTOFEL-BANK · Ciche hakowanie (100% sukces, 0% śladu)
                        </span>
                        <span className="text-emerald-400 font-semibold">
                          ROZŁADOWUJE PENDRIVE
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center justify-end pt-1.5 border-t border-slate-800/80 phone-land:h-full phone-land:items-end phone-land:border-t-0">
              <button
                type="button"
                data-testid="dialogue-advance-btn"
                onClick={() => {
                  if (isTyping) {
                    setVisibleChars(fullText.length);
                  } else {
                    onAdvance();
                  }
                }}
                className="px-3 py-1.5 bg-[#17212e] hover:bg-[#223144] border border-slate-600 text-xs font-mono text-[#38bdf8] transition-colors cursor-pointer whitespace-nowrap shrink-0 touch:min-h-[44px] touch:min-w-[120px] touch:text-sm"
              >
                {isTyping
                  ? 'Pomiń tekst'
                  : node.nextNodeId
                    ? 'Dalej'
                    : 'Zamknij'}
              </button>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
