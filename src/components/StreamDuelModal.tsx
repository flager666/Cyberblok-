import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Dices,
  Flame,
  PhoneIncoming,
  PhoneOff,
  Radio,
  Sparkles,
  Tv,
  Users,
  XCircle,
} from 'lucide-react';
import {
  CORE_STATS_META,
  STREAM_CALLERS,
  calculate2d6Chance,
  computeConditionModifiers,
  calculateStreamAuditSummary,
  getDifficultyLabel,
  resolveStreamOptionChoice,
  type StreamDialogueOption,
} from '../game/rules';
import type {
  ActNumber,
  PlayerStats,
  SkillRollResult,
  StoryFlags,
  StreamAuditSummary,
  StreamCallerOutcome,
} from '../game/types';
import { sound } from '../game/audio';

interface StreamDuelModalProps {
  act?: ActNumber;
  stats: PlayerStats;
  flags: StoryFlags;
  onComplete: (summary: StreamAuditSummary) => void;
}

interface TranscriptEntry {
  speaker: 'CALLER' | 'FAGATKA' | 'FLGR' | 'KNDZ' | 'SYS' | 'PASSIVE';
  label: string;
  text: string;
  colorHex?: string;
}

export const StreamDuelModal: React.FC<StreamDuelModalProps> = ({
  act = 3,
  stats,
  flags,
  onComplete,
}) => {
  const hasGoldenSilicon = flags.gpuOutcome === 'mounted';
  const hasOverheatFault = Boolean(flags.gpuOverheatingFault && flags.gpuOutcome === 'mounted');

  const [callerIdx, setCallerIdx] = useState(0);
  const [turnIdx, setTurnIdx] = useState(0);
  const [callerJulkizacja, setCallerJulkizacja] = useState(
    Math.min(100, STREAM_CALLERS[0].initialJulkizacja + (hasOverheatFault ? 10 : 0))
  );
  const [engagement, setEngagement] = useState(hasOverheatFault ? 55 : 65);
  const [callerPhase, setCallerPhase] = useState<'talking' | 'resolved'>('talking');
  const [currentOutcome, setCurrentOutcome] = useState<StreamCallerOutcome | null>(null);
  const [outcomes, setOutcomes] = useState<StreamCallerOutcome[]>([]);
  const [lastRoll, setLastRoll] = useState<SkillRollResult | null>(null);
  const [showSummary, setShowSummary] = useState(false);

  const currentCaller = STREAM_CALLERS[callerIdx];
  const currentTurn = currentCaller.turns[turnIdx];

  const buildInitialLog = (cIdx: number): TranscriptEntry[] => {
    const caller = STREAM_CALLERS[cIdx];
    const entries: TranscriptEntry[] = [
      {
        speaker: 'SYS',
        label: 'LINIA NA ŻYWO',
        text: `POŁĄCZENIE #${cIdx + 1}/${STREAM_CALLERS.length}: ${caller.handle} (${caller.sector}) · TEMAT: ${caller.topic}`,
      },
    ];
    if (cIdx === 0 && hasOverheatFault) {
      entries.push({
        speaker: 'SYS',
        label: 'ALERT TERMICZNY GTX 1080 Ti',
        text: 'Nieserwisowana karta GTX 1080 Ti przegrzała się i wywołała spięcie na starcie transmisji! (+10 Julkizacji widza, -10% Zaangażowania).',
      });
    } else if (cIdx === 0 && hasGoldenSilicon) {
      entries.push({
        speaker: 'SYS',
        label: 'PERK: ZŁOTA ERA KRZEMU (GTX 1080 Ti)',
        text: '11 GB GDDR5X trzyma pełną stabilność transmisji — otrzymujesz +1 do wszystkich testów 2k6 obrony przed falą Julkizacji!',
      });
    }
    if (caller.turns[0].hostNote) {
      entries.push({
        speaker: 'FLGR',
        label: 'STUDIO',
        text: caller.turns[0].hostNote,
      });
    }
    entries.push({
      speaker: 'CALLER',
      label: caller.handle,
      text: caller.turns[0].callerPrompt,
    });
    const p = caller.passiveHint;
    if (stats[p.stat] + 6 >= p.difficulty) {
      const meta = CORE_STATS_META[p.stat];
      entries.push({
        speaker: 'PASSIVE',
        label: `${meta.label} [Pasywny Sukces]`,
        text: p.text,
        colorHex: meta.colorHex,
      });
    }
    return entries;
  };

  const [transcript, setTranscript] = useState<TranscriptEntry[]>(() =>
    buildInitialLog(0)
  );
  const logEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, lastRoll, callerPhase]);

  const handleSelectOption = (option: StreamDialogueOption) => {
    if (callerPhase !== 'talking') return;

    const res = resolveStreamOptionChoice(
      option,
      callerJulkizacja,
      engagement,
      stats,
      flags,
      undefined,
      act
    );

    if (res.roll) {
      setLastRoll(res.roll);
      if (res.roll.success) sound.playBlik();
      else sound.playGlitch();
    } else {
      setLastRoll(null);
      if (res.julkizacjaDelta < 0) sound.playUiClick();
      else sound.playGlitch();
    }

    setEngagement(res.engagement);

    const newEntries: TranscriptEntry[] = [
      {
        speaker: 'FAGATKA',
        label: 'FAGATKA (NA ŻYWO)',
        text: res.fagatkaReply,
      },
      {
        speaker: res.reactionSpeaker,
        label:
          res.reactionSpeaker === 'CALLER'
            ? currentCaller.handle
            : res.reactionSpeaker === 'FLGR'
              ? 'FLAGER'
              : 'KONDZIO',
        text: res.reactionText,
      },
    ];

    const isLastTurn = turnIdx >= currentCaller.turns.length - 1;
    const earlyWin = !res.instantFail && res.julkizacja <= 0;
    const earlyFail = res.instantFail || res.julkizacja >= 100;

    if (earlyFail || earlyWin || isLastTurn) {
      const pionized = !res.instantFail && res.julkizacja <= 25;
      const finalJulk = pionized ? 0 : Math.max(40, res.julkizacja);
      setCallerJulkizacja(finalJulk);

      const payout = pionized ? currentCaller.baseReward : 0;
      const summaryNote = pionized
        ? `Spionizowano na żywo (+${payout} K)`
        : res.instantFail
          ? 'Widz zerwał połączenie / kompromitacja na antenie (0 K)'
          : 'Nie zbito Julkizacji widza — brak wpłaty (0 K)';

      newEntries.push({
        speaker: 'SYS',
        label: pionized ? 'AUDYT ZAKOŃCZONY SUKCESEM' : 'PORAŻKA AUDYTU WIDZA',
        text: pionized
          ? `${currentCaller.handle} został SPIONIZOWANY! Bliczki widzów dla tego połączenia: +${payout} K.`
          : `Nie udało się spionizować użytkownika ${currentCaller.handle} (Julkizacja: ${finalJulk}%). Przepadła pula ${currentCaller.baseReward} K.`,
      });

      const outcome: StreamCallerOutcome = {
        callerId: currentCaller.id,
        callerHandle: currentCaller.handle,
        callerSector: currentCaller.sector,
        topic: currentCaller.topic,
        pionized,
        finalJulkizacja: finalJulk,
        payout,
        summaryNote,
      };

      setCurrentOutcome(outcome);
      setOutcomes((prev) => [...prev, outcome]);
      setCallerPhase('resolved');
      setTranscript((prev) => [...prev, ...newEntries]);
      return;
    }

    // Move to next turn of the same caller
    const nextTurnIdx = turnIdx + 1;
    const nextTurn = currentCaller.turns[nextTurnIdx];
    setCallerJulkizacja(res.julkizacja);
    setTurnIdx(nextTurnIdx);

    newEntries.push({
      speaker: 'CALLER',
      label: currentCaller.handle,
      text: nextTurn.callerPrompt,
    });

    setTranscript((prev) => [...prev, ...newEntries]);
  };

  const handleNextCaller = () => {
    sound.playUiClick();
    const nextIdx = callerIdx + 1;
    if (nextIdx >= STREAM_CALLERS.length) {
      setShowSummary(true);
      return;
    }
    const nextCaller = STREAM_CALLERS[nextIdx];
    setCallerIdx(nextIdx);
    setTurnIdx(0);
    setCallerJulkizacja(nextCaller.initialJulkizacja);
    setCallerPhase('talking');
    setCurrentOutcome(null);
    setLastRoll(null);
    setTranscript(buildInitialLog(nextIdx));
  };

  const auditSummary = showSummary
    ? calculateStreamAuditSummary(outcomes, engagement, flags)
    : null;

  return (
    <div
      id="modal-stream-duel"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-3 backdrop-blur-md touch:p-0"
    >
      <div className="relative flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden touch:max-w-none touch:h-full touch:max-h-none touch:border-0 touch:pl-[env(safe-area-inset-left)] touch:pr-[env(safe-area-inset-right)] touch:pt-[env(safe-area-inset-top)] touch:pb-[env(safe-area-inset-bottom)] border-2 border-red-500/70 bg-[#070a10] shadow-[0_0_60px_rgba(239,68,68,0.28)]">
        {/* Top Broadcast Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-500/40 bg-red-950/30 px-5 py-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 bg-red-600 px-2.5 py-0.5 font-mono text-xs font-bold tracking-widest text-white uppercase animate-pulse">
              <Radio className="h-3.5 w-3.5" /> NA ŻYWO · 20:00
            </span>
            <div>
              <h2 className="font-mono text-sm font-bold tracking-wider text-slate-100 uppercase">
                PROGRAM PIONIZACJA — AUDYT WIDZÓW NA ANTENIE
              </h2>
              <p className="font-mono text-[11px] text-slate-400">
                4 rozmowy na żywo · Uważaj, co mówisz: błędna rada lub oblany test pogrąży rozmowę i obetnie wypłatę
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 font-mono text-xs text-red-300">
              <Users className="h-4 w-4 text-red-400" />
              <span>15 000 000 WIDZÓW</span>
            </div>
            <div className="border border-cyan-500/40 bg-cyan-950/30 px-2.5 py-1 font-mono text-xs text-cyan-300">
              ZAANGAŻOWANIE: <span className="font-bold text-white">{engagement}%</span>
            </div>
          </div>
        </div>

        {/* 4-Caller Queue Strip */}
        <div className="grid grid-cols-2 gap-1.5 border-b border-slate-800 bg-slate-950/90 px-5 py-2.5 sm:grid-cols-4">
          {STREAM_CALLERS.map((caller, idx) => {
            const doneOutcome = outcomes.find((o) => o.callerId === caller.id);
            const isCurrent = !showSummary && idx === callerIdx;
            return (
              <div
                key={caller.id}
                className={`flex items-center justify-between border px-2.5 py-1.5 font-mono text-[11px] transition ${
                  doneOutcome
                    ? doneOutcome.pionized
                      ? 'border-emerald-500/50 bg-emerald-950/25 text-emerald-300'
                      : 'border-red-500/50 bg-red-950/25 text-red-300'
                    : isCurrent
                      ? 'border-amber-400 bg-amber-950/30 text-amber-200'
                      : 'border-slate-800 bg-slate-900/40 text-slate-500'
                }`}
              >
                <div className="truncate">
                  <span className="mr-1 font-bold">#{idx + 1}</span>
                  <span>{caller.handle}</span>
                </div>
                <span className="ml-1.5 shrink-0 text-[10px] font-bold uppercase">
                  {doneOutcome
                    ? doneOutcome.pionized
                      ? 'OK'
                      : 'FLOP'
                    : isCurrent
                      ? 'LIVE'
                      : 'CZEKA'}
                </span>
              </div>
            );
          })}
        </div>

        {showSummary && auditSummary ? (
          /* Final Broadcast Summary Screen */
          <div className="flex-1 overflow-y-auto p-6">
            <div className="mx-auto max-w-3xl space-y-5">
              <div className="border border-cyan-500/40 bg-slate-900/80 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="font-mono text-xs tracking-widest text-cyan-400 uppercase">
                      RAPORT KOŃCOWY TRANSMISJI
                    </div>
                    <h3 className="mt-1 font-mono text-xl font-bold text-white uppercase">
                      SPIONIZOWANI WIDZOWIE: {auditSummary.pionizedCount} / {auditSummary.totalCallers}
                    </h3>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-[11px] text-slate-400 uppercase">
                      ŁĄCZNA WYPŁATA Z BLICZKÓW
                    </div>
                    <div className="text-2xl font-bold text-emerald-400">
                      +{auditSummary.totalPayout.toLocaleString('pl-PL')} K
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  {auditSummary.callerOutcomes.map((item, idx) => (
                    <div
                      key={item.callerId}
                      className={`flex flex-wrap items-center justify-between gap-2 border p-3 font-mono text-xs ${
                        item.pionized
                          ? 'border-emerald-500/40 bg-emerald-950/20'
                          : 'border-red-500/40 bg-red-950/20'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {item.pionized ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0 text-red-400" />
                        )}
                        <div>
                          <div className="font-bold text-slate-100">
                            Rozmowa #{idx + 1}: {item.callerHandle}{' '}
                            <span className="font-normal text-slate-400">({item.callerSector})</span>
                          </div>
                          <div className="text-[11px] text-slate-400">{item.summaryNote}</div>
                        </div>
                      </div>
                      <div
                        className={`font-bold ${
                          item.pionized ? 'text-emerald-300' : 'text-red-400'
                        }`}
                      >
                        {item.pionized ? `+${item.payout} K` : '0 K'}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800 pt-4 font-mono text-xs sm:grid-cols-4">
                  <div className="border border-slate-800 bg-slate-950/70 p-2.5">
                    <div className="text-[10px] text-slate-400 uppercase">ZAANGAŻOWANIE WIDOWNI</div>
                    <div className="mt-0.5 text-sm font-bold text-cyan-300">
                      {auditSummary.finalEngagement}%
                    </div>
                  </div>
                  <div className="border border-slate-800 bg-slate-950/70 p-2.5">
                    <div className="text-[10px] text-slate-400 uppercase">KONTRAKT Z KONDZIEM</div>
                    <div className="mt-0.5 text-sm font-bold text-amber-300">
                      {flags.negotiated7030 ? '70/30 (+15% wypłaty)' : 'Standard 60/40'}
                    </div>
                  </div>
                  <div className="border border-slate-800 bg-slate-950/70 p-2.5">
                    <div className="text-[10px] text-slate-400 uppercase">DOŚWIADCZENIE</div>
                    <div className="mt-0.5 text-sm font-bold text-purple-300">
                      +{auditSummary.xpEarned} XP
                    </div>
                  </div>
                  <div className="border border-slate-800 bg-slate-950/70 p-2.5">
                    <div className="text-[10px] text-slate-400 uppercase">WPŁYW NA PSYCHIKĘ</div>
                    <div className="mt-0.5 text-sm font-bold text-emerald-300">
                      {auditSummary.autonomiaDelta > 0
                        ? `+${auditSummary.autonomiaDelta} AUTONOMIA`
                        : auditSummary.antyJulekDelta < 0
                          ? '-1 ANTY-JULEK'
                          : 'Stabilny'}
                    </div>
                  </div>
                </div>
              </div>

              <button
                id="btn-finish-stream"
                onClick={() => {
                  sound.playBlik();
                  onComplete(auditSummary);
                }}
                className="w-full border-2 border-emerald-400 bg-emerald-500/20 py-3.5 font-mono text-sm font-bold tracking-wider text-emerald-200 uppercase transition hover:bg-emerald-500/30"
              >
                Zakończ transmisję i odbierz przelew (+{auditSummary.totalPayout.toLocaleString('pl-PL')} K)
              </button>
            </div>
          </div>
        ) : (
          /* Active Caller Interface */
          <div className="flex flex-1 flex-col overflow-y-auto p-5 space-y-4">
            {/* Studio + Caller Split Header */}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              {/* Studio Hosts Mini-Cards */}
              <div className="grid grid-cols-3 gap-2 lg:col-span-5">
                <div className="border border-cyan-500/30 bg-slate-900/80 p-2.5">
                  <div className="flex items-center justify-between font-mono text-[10px] text-cyan-300">
                    <span>CAM-01 · KONDZIO</span>
                    <Tv className="h-3 w-3" />
                  </div>
                  <div className="mt-1 font-mono text-[11px] font-bold text-white">PROWADZĄCY</div>
                  <div className="mt-0.5 text-[10px] text-slate-400">Kontrola słupków</div>
                </div>

                <div className="border border-red-500/40 bg-red-950/20 p-2.5">
                  <div className="flex items-center justify-between font-mono text-[10px] text-red-400">
                    <span>CAM-02 · FLAGER</span>
                    <Flame className="h-3 w-3" />
                  </div>
                  <div className="mt-1 font-mono text-[11px] font-bold text-white">MENTOR</div>
                  <div className="mt-0.5 text-[10px] text-red-300">Ciśnienie: Max</div>
                </div>

                <div className="border border-emerald-500/40 bg-emerald-950/20 p-2.5">
                  <div className="flex items-center justify-between font-mono text-[10px] text-emerald-300">
                    <span>CAM-03 · FAGATKA</span>
                    <Sparkles className="h-3 w-3" />
                  </div>
                  <div className="mt-1 font-mono text-[11px] font-bold text-white">EKSPERT</div>
                  <div className="mt-0.5 text-[10px] text-emerald-300">
                    Etap {turnIdx + 1}/{currentCaller.turns.length}
                  </div>
                </div>
              </div>

              {/* Active Caller Feed & Meters */}
              <div className="flex flex-col justify-between border border-amber-500/40 bg-slate-900/90 p-3 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center border border-amber-400/60 bg-amber-950/50 font-mono text-xs font-bold text-amber-300">
                      {currentCaller.avatarBadge}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 font-mono text-xs font-bold text-white">
                        <PhoneIncoming className="h-3.5 w-3.5 text-amber-400" />
                        <span>
                          DZWONIĄCY #{callerIdx + 1}: {currentCaller.handle}
                        </span>
                        <span className="border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-normal text-slate-300">
                          {currentCaller.sector}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-amber-300/90">
                        Temat: {currentCaller.topic}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs">
                    <span className="text-[10px] text-slate-400 uppercase">PULA WIDZA: </span>
                    <span className="font-bold text-emerald-400">
                      {currentCaller.baseReward} K
                    </span>
                  </div>
                </div>

                {/* Julkizacja Bar for Current Caller */}
                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between font-mono text-[11px]">
                    <span className="text-amber-300 uppercase">
                      OPÓR / JULKIZACJA DZWONIĄCEGO ({currentCaller.handle})
                    </span>
                    <span className="font-bold text-white">{callerJulkizacja}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden bg-slate-950">
                    <div
                      className={`h-full transition-all duration-300 ${
                        callerJulkizacja <= 25
                          ? 'bg-emerald-500'
                          : callerJulkizacja >= 85
                            ? 'bg-red-500'
                            : 'bg-gradient-to-r from-amber-500 to-red-500'
                      }`}
                      style={{ width: `${callerJulkizacja}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Live Transcript Box */}
            <div className="max-h-56 overflow-y-auto border border-slate-800 bg-slate-950/95 p-3.5 font-mono text-xs space-y-2.5">
              {transcript.map((item, idx) => (
                <div
                  key={idx}
                  className={`leading-relaxed ${
                    item.speaker === 'PASSIVE'
                      ? 'border-l-2 pl-2.5 py-1 bg-slate-900/70'
                      : item.speaker === 'SYS'
                        ? 'text-amber-300 font-bold'
                        : ''
                  }`}
                  style={
                    item.speaker === 'PASSIVE' && item.colorHex
                      ? { borderColor: item.colorHex }
                      : undefined
                  }
                >
                  <span
                    className={`mr-2 font-bold uppercase ${
                      item.speaker === 'CALLER'
                        ? 'text-amber-400'
                        : item.speaker === 'FAGATKA'
                          ? 'text-emerald-400'
                          : item.speaker === 'FLGR'
                            ? 'text-red-400'
                            : item.speaker === 'KNDZ'
                              ? 'text-cyan-400'
                              : item.speaker === 'PASSIVE'
                                ? 'text-purple-300'
                                : 'text-amber-300'
                    }`}
                    style={
                      item.speaker === 'PASSIVE' && item.colorHex
                        ? { color: item.colorHex }
                        : undefined
                    }
                  >
                    [{item.label}]:
                  </span>
                  <span className="text-slate-200">{item.text}</span>
                </div>
              ))}
              <div ref={logEndRef} />
            </div>

            {/* 2d6 Roll Result Banner if a Skill Check was just rolled */}
            {lastRoll && (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 border px-3.5 py-2 font-mono text-xs ${
                  lastRoll.success
                    ? 'border-emerald-500/60 bg-emerald-950/30 text-emerald-200'
                    : 'border-red-500/60 bg-red-950/30 text-red-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Dices className="h-4 w-4 shrink-0" />
                  <span className="font-bold uppercase">
                    TEST {CORE_STATS_META[lastRoll.stat].label}:{' '}
                    {lastRoll.success ? 'SUKCES NA WIZJI!' : 'PORAŻKA NA WIZJI!'}
                  </span>
                </div>
                <div>
                  Kości 2k6: [{lastRoll.d1} + {lastRoll.d2}] + statystyka {lastRoll.statValue}
                  {lastRoll.modifierTotal !== 0
                    ? ` ${lastRoll.modifierTotal > 0 ? '+' : ''}${lastRoll.modifierTotal} (1080 Ti)`
                    : ''}{' '}
                  = <span className="font-bold text-white">{lastRoll.total}</span> vs DC{' '}
                  {lastRoll.difficulty}
                </div>
              </div>
            )}

            {/* Choice Buttons OR Caller Resolution Banner */}
            {callerPhase === 'talking' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between font-mono text-[11px] text-slate-400 uppercase">
                  <span>
                    Wybierz odpowiedź na żywo (Rozmowa {callerIdx + 1}/{STREAM_CALLERS.length} ·
                    Etap {turnIdx + 1}/{currentCaller.turns.length}):
                  </span>
                  <span className="text-slate-500">
                    Brak podpowiedzi wyniku — oceń sytuację dzwoniącego
                  </span>
                </div>

                {currentTurn.options.map((opt, idx) => {
                  const sc = opt.skillCheck;
                  const meta = sc ? CORE_STATS_META[sc.stat] : null;
                  const gpuBonus = hasGoldenSilicon ? 1 : 0;
                  const conditionBonus = sc
                    ? computeConditionModifiers(sc.stat, stats, flags, act).bonus
                    : 0;
                  const chance = sc
                    ? calculate2d6Chance(stats[sc.stat], gpuBonus + conditionBonus, sc.difficulty)
                    : null;

                  return (
                    <button
                      key={opt.id}
                      id={`stream-choice-${idx}`}
                      onClick={() => handleSelectOption(opt)}
                      className={`group flex w-full flex-col gap-1 border p-3 text-left transition ${
                        sc
                          ? 'border-amber-500/50 bg-amber-950/15 hover:border-amber-400 hover:bg-amber-950/30'
                          : 'border-slate-700 bg-slate-900/80 hover:border-cyan-400 hover:bg-slate-800/90'
                      }`}
                    >
                      {sc && meta && (
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                          <span
                            className=" inline-flex items-center gap-1 border px-1.5 py-0.5 font-bold uppercase"
                            style={{
                              borderColor: meta.colorHex,
                              color: meta.colorHex,
                            }}
                          >
                            <Dices className="h-3 w-3" />
                            TEST 2K6: {meta.label}
                          </span>
                          <span className="text-slate-300">
                            Trudność: {getDifficultyLabel(sc.difficulty)} (DC {sc.difficulty})
                          </span>
                          <span className="font-bold text-amber-300">
                            Szansa: {chance}%
                          </span>
                          {hasGoldenSilicon && (
                            <span className="border border-emerald-500/40 bg-emerald-950/50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                              +1 GTX 1080 Ti
                            </span>
                          )}
                        </div>
                      )}
                      <div className="font-mono text-xs leading-relaxed text-slate-100 group-hover:text-white">
                        <span className="mr-2 font-bold text-cyan-400">[{idx + 1}]</span>
                        {opt.text}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              /* Caller Resolved Box */
              currentOutcome && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-4 border p-4 ${
                    currentOutcome.pionized
                      ? 'border-emerald-500/60 bg-emerald-950/25'
                      : 'border-red-500/60 bg-red-950/25'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {currentOutcome.pionized ? (
                      <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-400" />
                    ) : (
                      <PhoneOff className="h-6 w-6 shrink-0 text-red-400" />
                    )}
                    <div>
                      <div
                        className={`font-mono text-sm font-bold uppercase ${
                          currentOutcome.pionized ? 'text-emerald-300' : 'text-red-300'
                        }`}
                      >
                        {currentOutcome.pionized
                          ? `WIDZ SPIONIZOWANY: ${currentOutcome.callerHandle}`
                          : `PORAŻKA ROZMOWY: ${currentOutcome.callerHandle}`}
                      </div>
                      <div className="font-mono text-xs text-slate-300">
                        {currentOutcome.summaryNote}
                      </div>
                    </div>
                  </div>

                  <button
                    id="btn-next-caller"
                    onClick={handleNextCaller}
                    className="border-2 border-cyan-400 bg-cyan-500/20 px-5 py-2.5 font-mono text-xs font-bold tracking-wider text-cyan-200 uppercase transition hover:bg-cyan-500/30"
                  >
                    {callerIdx + 1 < STREAM_CALLERS.length
                      ? `Następny dzwoniący na linii (${callerIdx + 2}/${STREAM_CALLERS.length}) →`
                      : 'Podsumowanie transmisji i wypłata →'}
                  </button>
                </div>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
};
