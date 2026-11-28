import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SPEAKERS } from '../assets/portraits';
import { sound } from '../game/audio';
import { pollGamepadState, triggerGamepadRumble } from '../game/gamepad';
import { narrator, type NarratorSnapshot } from '../game/narrator';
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
  DialogueChoice,
  DialogueNode,
  PlayerStats,
  SkillRollResult,
  StoryFlags,
} from '../game/types';

interface DialogueBoxProps {
  node: DialogueNode;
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
      className="w-12 h-12 sm:w-14 sm:h-14 bg-[#070a0f] border-2 flex items-center justify-center font-mono text-2xl sm:text-3xl font-bold tabular-nums transition-colors"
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

  const fullText = node.text;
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
      (ch) => canSelectChoice(ch, stats, flags, failedWhiteChecks, attemptedRedChecks).allowed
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
    void narrator.speak(node.id, node.text, node.speaker);
    return () => {
      narrator.stop();
    };
  }, [node.id, node.text, node.speaker, narratorEnabled, muted]);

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
        void narrator.speak(node.id, node.text, node.speaker);
      }
      return;
    }
    if (!muted) {
      void narrator.speak(node.id, node.text, node.speaker);
    }
  }, [isNarratingThisNode, narratorEnabled, muted, node.id, node.text, node.speaker, onToggleNarrator]);

  const triggerChoice = useCallback(
    (ch: DialogueChoice) => {
      if (activeRoll) return;
      if (!ch.skillCheck) {
        onChoose(ch);
        return;
      }

      const result = resolveSkillCheck(ch.skillCheck, stats, flags);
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
    [activeRoll, clearRollTimers, flags, onChoose, stats]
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
              attemptedRedChecks
            ).allowed
          ) {
            return cand;
          }
        }
        return (prev + delta + len) % len;
      });
    },
    [visibleChoices, stats, flags, failedWhiteChecks, attemptedRedChecks]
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
      canSelectChoice(target, stats, flags, failedWhiteChecks, attemptedRedChecks).allowed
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
          if (canSelectChoice(ch, stats, flags, failedWhiteChecks, attemptedRedChecks).allowed) {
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
      className="fixed inset-x-0 bottom-0 z-30 p-3 md:p-5 pointer-events-none flex justify-center"
    >
      <div className="pointer-events-auto w-full max-w-4xl bg-[#0b0f14]/96 border border-slate-700/90 shadow-[0_-12px_40px_rgba(0,0,0,0.85)] max-h-[82vh] flex flex-col">
        {/* Top metallic signal bar */}
        <div
          className="h-1 w-full shrink-0"
          style={{ backgroundColor: speaker.accentHex }}
          aria-hidden="true"
        />

        <div className="p-4 md:p-5 flex flex-col sm:flex-row gap-4 md:gap-5 items-start overflow-y-auto">
          {/* MGS-style Implant Portrait Frame */}
          <div className="shrink-0 w-24 h-24 sm:w-28 sm:h-28 bg-[#070a0e] border border-slate-700 relative overflow-hidden">
            {speaker.image && !imgError ? (
              <img
                src={speaker.image}
                alt={speaker.name}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center bg-[#0d131b]">
                <svg viewBox="0 0 48 48" className="w-12 h-12 mb-1" aria-hidden="true">
                  <rect x="8" y="8" width="32" height="32" fill="none" stroke={speaker.accentHex} strokeWidth="2" />
                  <circle cx="24" cy="20" r="6" fill={speaker.accentHex} fillOpacity="0.65" />
                  <path d="M13 37 C15 29 33 29 35 37" fill="none" stroke={speaker.accentHex} strokeWidth="2.5" />
                </svg>
                <span className="font-mono text-[10px] text-slate-400 truncate max-w-full">
                  {speaker.name}
                </span>
              </div>
            )}
            <div aria-hidden="true" className="absolute inset-0 crt-scanlines opacity-60" />
          </div>

          {/* Dialogue prose, passive voices, dice roll & choices */}
          <div className="flex-1 min-w-0 w-full">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <div className="flex items-baseline gap-2.5">
                <span
                  className="font-display font-bold text-xl tracking-wide uppercase"
                  style={{ color: speaker.accentHex }}
                >
                  {speaker.name}
                </span>
                <span className="text-xs font-mono text-slate-400">{speaker.role}</span>
              </div>
              <div className="flex items-center gap-2">
                {julkizacja && (
                  <span className="text-xs font-mono text-red-400">
                    DEBUFF: JULKIZACJA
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
                  className={`px-2.5 py-1 border text-[11px] font-mono uppercase tracking-wider flex items-center gap-1.5 transition-colors ${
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
                        ? 'LEKTOR AI...'
                        : narratorState.status === 'playing' && narratorState.activeKey === node.id
                          ? 'STOP GŁOS'
                          : narratorEnabled
                            ? 'ODSŁUCHAJ'
                            : 'LEKTOR WYŁ'}
                  </span>
                </button>
              </div>
            </div>

            {narratorState.status === 'error' &&
              narratorState.activeKey === node.id &&
              narratorState.error && (
                <div
                  data-testid="dialogue-narrator-error"
                  className="mb-2 px-2.5 py-1 bg-amber-950/50 border border-amber-500/40 text-[11px] font-mono text-amber-300"
                >
                  Lektor AI: {narratorState.error}
                </div>
              )}

            {node.stageNote && (
              <div className="text-xs italic text-slate-400 mb-2">[{node.stageNote}]</div>
            )}

            <div
              onClick={() => {
                if (isTyping) setVisibleChars(fullText.length);
              }}
              className="text-slate-100 text-[15px] md:text-base leading-relaxed whitespace-pre-line min-h-[2.8rem] mb-3"
            >
              {fullText.slice(0, visibleChars)}
              {isTyping && <span className="inline-block w-2 h-4 bg-[#38bdf8] ml-1 align-middle" />}
            </div>

            {/* Disco Elysium-style Automatic Passive Skill Inner Voices */}
            {passiveVoices.length > 0 && (
              <div className="space-y-2 mb-3" data-testid="passive-voices">
                {passiveVoices.map((pv) => {
                  const meta = CORE_STATS_META[pv.stat];
                  return (
                    <div
                      key={pv.id}
                      data-testid={`passive-voice-${pv.id}`}
                      className="px-3.5 py-2.5 bg-[#0e141d] border border-slate-700/80"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                        <span
                          className="w-2 h-2 shrink-0"
                          style={{ backgroundColor: meta.colorHex }}
                          aria-hidden="true"
                        />
                        <span className="font-bold tracking-wider" style={{ color: meta.colorHex }}>
                          {meta.label}
                        </span>
                        <span className="text-slate-400">
                          [Pasywny: {getDifficultyLabel(pv.difficulty)} · Sukces]
                        </span>
                        {pv.xpReward && (
                          <span className="text-amber-400 ml-auto">+{pv.xpReward} XP</span>
                        )}
                      </div>
                      <p className="text-xs sm:text-[13px] text-slate-200 italic mt-1 leading-relaxed">
                        {pv.text}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Active 2d6 Skill Roll Overlay Panel */}
            {activeRoll ? (
              <div
                data-testid="skill-roll-panel"
                className="p-4 bg-[#090d13] border border-slate-600 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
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

                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2.5">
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
                    <span className="font-mono text-slate-400 text-lg">+</span>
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

                  <div className="flex-1 min-w-[180px] font-mono text-xs sm:text-sm space-y-1">
                    {!activeRoll.settled ? (
                      <div className="text-[#38bdf8]">Rzut 2k6 w toku...</div>
                    ) : (
                      <>
                        <div
                          data-testid="skill-roll-verdict"
                          className={`font-display font-bold text-xl tracking-wider ${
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
                      className="px-4 py-2.5 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#051018] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Kontynuuj [Spacja / Pad A]
                    </button>
                  )}
                </div>
              </div>
            ) : visibleChoices.length > 0 ? (
              <div className="space-y-2 pt-2 border-t border-slate-800">
                {visibleChoices.map((ch, idx) => {
                  const status = canSelectChoice(
                    ch,
                    stats,
                    flags,
                    failedWhiteChecks,
                    attemptedRedChecks
                  );
                  const sc = ch.skillCheck;
                  const scMeta = sc ? CORE_STATS_META[sc.stat] : null;
                  const mods = sc ? computeSkillModifiers(sc, flags) : null;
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

                  return (
                    <div key={ch.id} className="space-y-1.5">
                      <button
                        type="button"
                        data-testid={`choice-${ch.id}`}
                        data-selected={isHighlighted ? 'true' : 'false'}
                        disabled={!status.allowed}
                        onMouseEnter={() => {
                          if (status.allowed) setSelectedChoiceIdx(idx);
                        }}
                        onClick={() => triggerChoice(ch)}
                        className={`w-full text-left px-3.5 py-2.5 border transition-colors flex flex-col gap-1 ${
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
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5 text-sm md:text-[15px] font-medium min-w-0 flex-1">
                            <span className="font-mono text-xs text-[#38bdf8] mt-0.5 shrink-0">
                              [{idx + 1}{isHighlighted ? ' · Pad A' : ''}]
                            </span>
                            <span>{ch.label}</span>
                          </div>

                          {sc && scMeta && chance !== null && (
                            <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] tabular-nums">
                              <span
                                className={`px-1.5 py-0.5 border ${
                                  sc.kind === 'red'
                                    ? 'border-rose-500/70 text-rose-300 bg-rose-950/50'
                                    : 'border-slate-500/70 text-slate-200 bg-slate-900/70'
                                }`}
                              >
                                {sc.kind === 'red' ? 'CZERWONY' : 'BIAŁY'} · {scMeta.short}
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

                        <div className="pl-7 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-mono text-slate-400">
                          <span>
                            {status.allowed ? ch.sublabel ?? 'Wybierz odpowiedź' : status.reason}
                          </span>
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
                      </button>

                      {canKartofelBypass && onKartofelBypass && (
                        <button
                          type="button"
                          data-testid={`kartofel-bypass-${ch.id}`}
                          onClick={() => onKartofelBypass(ch)}
                          className="w-full text-left px-3.5 py-2 bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-500/80 text-emerald-200 font-mono text-xs flex flex-wrap items-center justify-between gap-2 cursor-pointer transition-colors"
                        >
                          <span>
                            KARTOFEL-BANK · Ciche hakowanie (100% sukces, 0% śladu w sieci)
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
              <div className="flex items-center justify-end pt-2 border-t border-slate-800/80">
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
                  className="px-4 py-2 bg-[#17212e] hover:bg-[#223144] border border-slate-600 text-sm font-mono text-[#38bdf8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isTyping
                    ? 'Pomiń tekst [Spacja / Pad A]'
                    : node.nextNodeId
                      ? 'Dalej [Spacja / Pad A]'
                      : 'Zamknij [Spacja / Pad A]'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
