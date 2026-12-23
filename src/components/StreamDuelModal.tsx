import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Dices,
  Flame,
  HelpCircle,
  Lightbulb,
  PhoneIncoming,
  PhoneOff,
  Radio,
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
import { getLocale, t } from '../i18n';

interface StreamDuelModalProps {
  act?: ActNumber;
  stats: PlayerStats;
  flags: StoryFlags;
  onComplete: (summary: StreamAuditSummary) => void;
}

/** What one answer did: the dice (if any) and how far resistance and engagement moved. */
interface AnswerEffect {
  roll: SkillRollResult | null;
  julkDelta: number;
  engDelta: number;
  instantFail: boolean;
}

interface TranscriptEntry {
  speaker: 'CALLER' | 'FAGATKA' | 'FLGR' | 'KNDZ' | 'SYS' | 'PASSIVE' | 'EFFECT';
  label: string;
  text: string;
  colorHex?: string;
  /** SYS lines: green for a win, red for a loss, amber for alerts, grey for plain info */
  tone?: 'good' | 'bad' | 'alert' | 'info';
  effect?: AnswerEffect;
}

/** A caller is won once their resistance is at or below this. */
const PIONIZE_THRESHOLD = 25;

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

const HOST_PREFIX = /^(FLGR|KNDZ):\s*/;

/** Studio notes are written as „FLGR: …” or „KNDZ: …”: show them as that host's line. */
const hostEntry = (note: string): TranscriptEntry => {
  const speaker = HOST_PREFIX.exec(note)?.[1] === 'KNDZ' ? 'KNDZ' : 'FLGR';
  return { speaker, label: speaker === 'KNDZ' ? 'KONDZIO' : 'FLAGER', text: note };
};

const chanceTone = (chance: number) =>
  chance >= 70 ? 'text-emerald-300' : chance >= 40 ? 'text-amber-300' : 'text-red-300';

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
  const [lastEffect, setLastEffect] = useState<AnswerEffect | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  // the rules start open where there is room for them; on a phone they would push the question away
  const [showHelp, setShowHelp] = useState(
    () => typeof window === 'undefined' || !window.matchMedia('(max-width: 640px), (max-height: 700px)').matches
  );

  const currentCaller = STREAM_CALLERS[callerIdx];
  const currentTurn = currentCaller.turns[turnIdx];

  const buildInitialLog = (cIdx: number): TranscriptEntry[] => {
    const caller = STREAM_CALLERS[cIdx];
    // (who is on the line and the call number live in the caller card above the conversation)
    const entries: TranscriptEntry[] = [];
    if (cIdx === 0 && hasOverheatFault) {
      entries.push({
        speaker: 'SYS',
        tone: 'alert',
        label: 'ALERT TERMICZNY GTX 1080 Ti',
        text: 'Nieserwisowana karta GTX 1080 Ti przegrzała się i wywołała spięcie na starcie transmisji! (+10 Julkizacji widza, -10% Zaangażowania).',
      });
    } else if (cIdx === 0 && hasGoldenSilicon) {
      entries.push({
        speaker: 'SYS',
        tone: 'good',
        label: 'PERK: ZŁOTA ERA KRZEMU (GTX 1080 Ti)',
        text: '11 GB GDDR5X trzyma pełną stabilność transmisji — otrzymujesz +1 do wszystkich testów 2k6 obrony przed falą Julkizacji!',
      });
    }
    if (caller.turns[0].hostNote) {
      entries.push(hostEntry(caller.turns[0].hostNote));
    }
    entries.push({ speaker: 'CALLER', label: caller.handle, text: caller.turns[0].callerPrompt });
    const p = caller.passiveHint;
    if (stats[p.stat] + 6 >= p.difficulty) {
      const meta = CORE_STATS_META[p.stat];
      entries.push({
        speaker: 'PASSIVE',
        label: meta.label,
        text: p.text,
        colorHex: meta.colorHex,
      });
    }
    return entries;
  };

  const [transcript, setTranscript] = useState<TranscriptEntry[]>(() => buildInitialLog(0));
  /** Index of the first entry of the latest batch: the view scrolls so it starts there. */
  const [anchorIdx, setAnchorIdx] = useState(0);
  const logRef = useRef<HTMLDivElement | null>(null);
  const entryRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Show the newest exchange from its start (Fagatka's reply, its effect, the reaction and the
  // next question) instead of jumping to the very end and cutting the question in half.
  // If it does not all fit, the latest question from the caller wins: it is what the answers reply to.
  useLayoutEffect(() => {
    const box = logRef.current;
    const els = entryRefs.current.slice(0, transcript.length);
    const anchor = els[anchorIdx];
    const last = els[els.length - 1];
    if (!box || !anchor || !last) return;
    let callerAt = -1;
    for (let i = transcript.length - 1; i >= anchorIdx; i--) {
      if (transcript[i].speaker === 'CALLER') {
        callerAt = i;
        break;
      }
    }
    const anchorTop = anchor.offsetTop - 8;
    const end = last.offsetTop + last.offsetHeight + 8;
    let top = anchorTop;
    if (end - anchorTop > box.clientHeight) {
      const callerTop = callerAt >= 0 ? (els[callerAt]?.offsetTop ?? anchorTop) - 8 : end - box.clientHeight;
      top = Math.max(anchorTop, Math.min(end - box.clientHeight, callerTop));
    }
    box.scrollTo({ top: Math.max(0, top), behavior: anchorIdx === 0 ? 'auto' : 'smooth' });
  }, [anchorIdx, transcript]);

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
      if (res.roll.success) sound.playBlik();
      else sound.playGlitch();
    } else if (res.julkizacjaDelta < 0) sound.playUiClick();
    else sound.playGlitch();

    const effect: AnswerEffect = {
      roll: res.roll,
      julkDelta: res.julkizacja - callerJulkizacja,
      engDelta: res.engagement - engagement,
      instantFail: res.instantFail,
    };
    setLastEffect(effect);
    setEngagement(res.engagement);

    const newEntries: TranscriptEntry[] = [
      { speaker: 'FAGATKA', label: 'FAGATKA', text: res.fagatkaReply },
      { speaker: 'EFFECT', label: '', text: '', effect },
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

    setAnchorIdx(transcript.length);

    if (earlyFail || earlyWin || isLastTurn) {
      const pionized = !res.instantFail && res.julkizacja <= PIONIZE_THRESHOLD;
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
        tone: pionized ? 'good' : 'bad',
        label: pionized ? 'AUDYT ZAKOŃCZONY SUKCESEM' : 'PORAŻKA AUDYTU WIDZA',
        text: pionized
          ? `${currentCaller.handle} został SPIONIZOWANY! Bliczki widzów dla tego połączenia: +${payout} K.`
          : res.instantFail
            ? `Widz się rozłączył — ta odpowiedź od razu kończy rozmowę. Przepadła pula ${currentCaller.baseReward} K.`
            : `Nie udało się spionizować użytkownika ${currentCaller.handle} (opór ${finalJulk}%, cel to ${PIONIZE_THRESHOLD}% lub mniej). Przepadła pula ${currentCaller.baseReward} K.`,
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

    if (nextTurn.hostNote) {
      newEntries.push(hostEntry(nextTurn.hostNote));
    }
    newEntries.push({ speaker: 'CALLER', label: currentCaller.handle, text: nextTurn.callerPrompt });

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
    setLastEffect(null);
    setShowHelp(false);
    entryRefs.current = [];
    setAnchorIdx(0);
    setTranscript(buildInitialLog(nextIdx));
  };

  const auditSummary = showSummary
    ? calculateStreamAuditSummary(outcomes, engagement, flags)
    : null;

  const finish = useCallback(() => {
    if (!auditSummary) return;
    sound.playBlik();
    onComplete(auditSummary);
  }, [auditSummary, onComplete]);

  // Keyboard: 1–4 answer, Enter / Space moves on once a call is settled and closes the report.
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (showSummary) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        finish();
      }
      return;
    }
    if (callerPhase === 'talking') {
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= currentTurn.options.length) {
        e.preventDefault();
        handleSelectOption(currentTurn.options[n - 1]);
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleNextCaller();
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // --- pieces ---

  const header = (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-red-500/40 bg-red-950/30 px-4 py-2.5 phone-land:py-1.5">
      <span className="inline-flex items-center gap-1.5 bg-red-600 px-2 py-0.5 font-mono text-xs font-bold tracking-widest text-white uppercase animate-pulse">
        <Radio className="h-3.5 w-3.5" /> {t('NA ŻYWO')}
      </span>
      <h2 className="font-display text-lg leading-none font-bold tracking-wide text-slate-100 uppercase">
        {t('Pionizacja · audyt na żywo')}
      </h2>

      {/* the four calls: waiting, live, won, lost */}
      <div className="flex items-center gap-1.5" aria-label={t('Kolejka rozmów')}>
        {STREAM_CALLERS.map((caller, idx) => {
          const done = outcomes.find((o) => o.callerId === caller.id);
          const live = !showSummary && idx === callerIdx && !done;
          return (
            <span
              key={caller.id}
              title={`#${idx + 1} ${t(caller.handle)} — ${done ? (done.pionized ? t('spionizowany') : t('porażka')) : live ? t('na żywo') : t('czeka')}`}
              className={`flex h-6 min-w-6 items-center justify-center gap-0.5 border px-1 font-mono text-[11px] font-bold ${
                done
                  ? done.pionized
                    ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                    : 'border-red-400/70 bg-red-500/20 text-red-200'
                  : live
                    ? 'border-amber-300 bg-amber-400/25 text-amber-100'
                    : 'border-slate-700 bg-slate-900/60 text-slate-500'
              }`}
            >
              {done ? (
                done.pionized ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <XCircle className="h-3.5 w-3.5" />
                )
              ) : (
                idx + 1
              )}
            </span>
          );
        })}
      </div>

      <div className="ml-auto flex items-center gap-3">
        <span className="hidden items-center gap-1.5 font-mono text-xs text-red-300 sm:inline-flex">
          <Users className="h-4 w-4 text-red-400" /> {t('15 mln widzów')}
        </span>
        <div className="flex items-center gap-2 font-mono text-xs text-cyan-200" title={t('Zaangażowanie widowni wpływa na premię za transmisję')}>
          <span className="text-slate-300">{t('Zaangażowanie')}</span>
          <span className="relative h-2 w-16 overflow-hidden bg-slate-800">
            <span
              className="absolute inset-y-0 left-0 bg-cyan-400 transition-all duration-500"
              style={{ width: `${engagement}%` }}
            />
          </span>
          <span className="w-9 font-bold text-white">{engagement}%</span>
        </div>
        <button
          type="button"
          onClick={() => setShowHelp((v) => !v)}
          aria-expanded={showHelp}
          aria-label={t('Zasady audytu')}
          className={`flex h-7 w-7 items-center justify-center border transition ${
            showHelp ? 'border-cyan-300 bg-cyan-500/20 text-cyan-100' : 'border-slate-600 text-slate-300 hover:border-cyan-400'
          }`}
        >
          <HelpCircle className="h-4 w-4" />
        </button>
      </div>

      {showHelp && (
        <ul className="w-full space-y-0.5 border-t border-red-500/20 pt-2 text-[13px] leading-snug text-slate-200">
          <li>
            <span className="font-bold text-emerald-300">{t('Cel:')}</span> {t('zbij')} <b>{t('opór widza')}</b> {t('do')}{' '}
            {PIONIZE_THRESHOLD}{t('% lub mniej, a widz zostaje spionizowany i wpłaca pulę.')}
          </li>
          <li>
            <span className="font-bold text-red-300">{t('Porażka:')}</span> {t('opór 100% albo kompromitująca rada — widz się rozłącza i pula przepada.')}
          </li>
          <li>
            <span className="font-bold text-cyan-300">{t('Zaangażowanie')}</span> {t('rośnie przy dobrych odpowiedziach i podbija premię. Odpowiedzi z testem 2k6 to ryzyko z podaną szansą.')}
          </li>
        </ul>
      )}
    </div>
  );

  const resistTone =
    callerJulkizacja <= PIONIZE_THRESHOLD ? 'bg-emerald-500' : callerJulkizacja >= 85 ? 'bg-red-500' : 'bg-amber-500';

  const callerCard = (
    <div className="shrink-0 border-b border-slate-800 bg-slate-950/80 px-4 py-3 phone-land:px-3 phone-land:py-2">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-amber-400/60 bg-amber-950/50 font-mono text-xs font-bold text-amber-200 phone-land:h-8 phone-land:w-8">
          {t(currentCaller.avatarBadge)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <PhoneIncoming className="h-4 w-4 shrink-0 text-amber-400" />
            <span className="font-mono text-sm font-bold text-white">{t(currentCaller.handle)}</span>
            <span className="border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-300">
              {t(currentCaller.sector)}
            </span>
            <span className="ml-auto font-mono text-[11px] text-slate-300">
              {t('Rozmowa')} {callerIdx + 1}/{STREAM_CALLERS.length} {t('· Etap')} {Math.min(turnIdx + 1, currentCaller.turns.length)}/
              {currentCaller.turns.length} {t('· Pula')}{' '}
              <b className="text-emerald-300">{currentCaller.baseReward} K</b>
            </span>
          </div>
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-amber-100/90 phone-land:line-clamp-1" title={t(currentCaller.topic)}>
            {t(currentCaller.topic)}
          </p>
        </div>
      </div>

      {/* resistance: the number to drive down */}
      <div className="mt-2.5 phone-land:mt-1.5">
        <div className="mb-1 flex items-center justify-between font-mono text-[11px]">
          <span className="font-bold tracking-wide text-amber-200 uppercase">{t('Opór widza (Julkizacja)')}</span>
          <span className="flex items-center gap-2">
            {lastEffect && (
              <span
                key={`${callerIdx}-${turnIdx}-${callerPhase}`}
                className={`font-bold ${lastEffect.julkDelta <= 0 ? 'text-emerald-300' : 'text-red-300'}`}
              >
                {signed(lastEffect.julkDelta)}{t('% po odpowiedzi')}
              </span>
            )}
            <span className="text-sm font-bold text-white">{callerJulkizacja}%</span>
          </span>
        </div>
        <div className="relative h-3 w-full bg-slate-900">
          <div className={`h-full transition-all duration-500 ${resistTone}`} style={{ width: `${callerJulkizacja}%` }} />
          <div
            className="absolute inset-y-[-3px] w-0.5 bg-emerald-300"
            style={{ left: `${PIONIZE_THRESHOLD}%` }}
            aria-hidden
          />
        </div>
        <div className="relative mt-0.5 h-3.5 font-mono text-[10px] text-slate-400">
          <span className="absolute -translate-x-1/2 text-emerald-300" style={{ left: `${PIONIZE_THRESHOLD}%` }}>
            {t('▲ cel ≤')}{PIONIZE_THRESHOLD}%
          </span>
          <span className="absolute right-0 text-red-300">{t('100% = rozłącza się')}</span>
        </div>
      </div>
    </div>
  );

  const renderEffect = (fx: AnswerEffect) => {
    const r = fx.roll;
    const meta = r ? CORE_STATS_META[r.stat] : null;
    return (
      <div className="mx-auto flex max-w-[34rem] flex-wrap items-center justify-center gap-x-3 gap-y-1 border border-slate-700 bg-slate-900/80 px-3 py-1.5 font-mono text-[12px]">
        {r && meta && (
          <span className={`inline-flex items-center gap-1.5 font-bold ${r.success ? 'text-emerald-300' : 'text-red-300'}`}>
            <Dices className="h-3.5 w-3.5" />
            <span style={{ color: meta.colorHex }}>{t(meta.label)}</span>
            <span className="font-normal text-slate-300">
              {r.d1}+{r.d2} + {r.statValue}
              {r.modifierTotal !== 0 ? ` ${signed(r.modifierTotal)}` : ''} = <b className="text-white">{r.total}</b> vs DC{' '}
              {r.difficulty}
            </span>
            {r.success ? t('SUKCES') : t('PORAŻKA')}
          </span>
        )}
        <span className={fx.julkDelta <= 0 ? 'text-emerald-300' : 'text-red-300'}>
          {t('Opór')} {signed(fx.julkDelta)}%
        </span>
        <span className={fx.engDelta >= 0 ? 'text-cyan-300' : 'text-red-300'}>
          {t('Zaangażowanie')} {signed(fx.engDelta)}%
        </span>
        {fx.instantFail && (
          <span className="inline-flex items-center gap-1 font-bold text-red-300">
            <AlertTriangle className="h-3.5 w-3.5" /> {t('rozmowa zerwana')}
          </span>
        )}
      </div>
    );
  };

  const renderEntry = (item: TranscriptEntry) => {
    switch (item.speaker) {
      case 'CALLER':
        return (
          <div className="mr-8 max-w-prose border-l-4 border-amber-400 bg-amber-950/25 px-3 py-2">
            <div className="mb-0.5 font-mono text-[11px] font-bold tracking-wide text-amber-300 uppercase">
              {t(item.label)}
            </div>
            <p className="text-[15px] leading-relaxed text-slate-50">{t(item.text)}</p>
          </div>
        );
      case 'FAGATKA':
        return (
          <div className="ml-8 flex justify-end">
          <div className="max-w-prose border-r-4 border-emerald-400 bg-emerald-950/30 px-3 py-2 text-right">
            <div className="mb-0.5 font-mono text-[11px] font-bold tracking-wide text-emerald-300 uppercase">
              {t('Fagatka · na żywo')}
            </div>
            <p className="text-left text-[15px] leading-relaxed text-slate-50">{t(item.text)}</p>
          </div>
          </div>
        );
      case 'FLGR':
      case 'KNDZ': {
        const flager = item.speaker === 'FLGR';
        const Icon = flager ? Flame : Tv;
        return (
          <div className={`mx-4 flex gap-2 border px-3 py-1.5 ${flager ? 'border-red-500/30 bg-red-950/20' : 'border-cyan-500/30 bg-cyan-950/20'}`}>
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${flager ? 'text-red-400' : 'text-cyan-400'}`} />
            <p className="text-[14px] leading-relaxed text-slate-200">
              <span className={`mr-1.5 font-mono text-[11px] font-bold uppercase ${flager ? 'text-red-300' : 'text-cyan-300'}`}>
                Studio · {t(item.label)}
              </span>
              {t(item.text).replace(HOST_PREFIX, '')}
            </p>
          </div>
        );
      }
      case 'PASSIVE':
        return (
          <div
            className="mx-4 flex gap-2 border border-dashed bg-slate-900/70 px-3 py-2"
            style={{ borderColor: item.colorHex }}
          >
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" style={{ color: item.colorHex }} />
            <p className="text-[14px] leading-relaxed text-slate-200">
              <span className="mr-1.5 font-mono text-[11px] font-bold uppercase" style={{ color: item.colorHex }}>
                {t('Podpowiedź ·')} {t(item.label)}
              </span>
              {t(item.text)}
            </p>
          </div>
        );
      case 'EFFECT':
        return item.effect ? renderEffect(item.effect) : null;
      default: {
        const tone =
          item.tone === 'good'
            ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-100'
            : item.tone === 'bad'
              ? 'border-red-500/50 bg-red-950/30 text-red-100'
              : item.tone === 'alert'
                ? 'border-amber-500/50 bg-amber-950/30 text-amber-100'
                : 'border-slate-700 bg-slate-900/60 text-slate-300';
        return (
          <div className={`mx-auto max-w-[36rem] border px-3 py-1.5 text-center text-[13px] leading-snug ${tone}`}>
            <span className="mr-1.5 font-mono text-[11px] font-bold tracking-wide uppercase opacity-90">{t(item.label)}:</span>
            {t(item.text)}
          </div>
        );
      }
    }
  };

  const transcriptView = (
    <div
      ref={logRef}
      className="relative min-h-[7rem] flex-1 space-y-2.5 overflow-y-auto overscroll-contain bg-[#05080d] px-4 py-3 phone-land:px-3"
    >
      {transcript.map((item, idx) => (
        <div
          key={idx}
          ref={(el) => {
            entryRefs.current[idx] = el;
          }}
        >
          {renderEntry(item)}
        </div>
      ))}
    </div>
  );

  const answers =
    callerPhase === 'talking' ? (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[11px] text-slate-300 uppercase">
          <span className="font-bold text-slate-200">{t('Twoja odpowiedź na żywo')}</span>
          <span className="hidden text-slate-400 normal-case sm:inline">{t('Klawisze 1–')}{currentTurn.options.length}</span>
        </div>
        {currentTurn.options.map((opt, idx) => {
          const sc = opt.skillCheck;
          const meta = sc ? CORE_STATS_META[sc.stat] : null;
          const gpuBonus = hasGoldenSilicon ? 1 : 0;
          const conditionBonus = sc ? computeConditionModifiers(sc.stat, stats, flags, act).bonus : 0;
          const chance = sc ? calculate2d6Chance(stats[sc.stat], gpuBonus + conditionBonus, sc.difficulty) : null;

          return (
            <button
              key={opt.id}
              id={`stream-choice-${idx}`}
              type="button"
              onClick={() => handleSelectOption(opt)}
              className={`group flex min-h-12 w-full items-start gap-3 border p-2.5 text-left transition ${
                sc
                  ? 'border-amber-500/50 bg-amber-950/20 hover:border-amber-300 hover:bg-amber-950/40'
                  : 'border-slate-600 bg-slate-900/90 hover:border-cyan-300 hover:bg-slate-800'
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-cyan-400/60 bg-cyan-950/40 font-mono text-sm font-bold text-cyan-200 group-hover:bg-cyan-500/30">
                {idx + 1}
              </span>
              <span className="min-w-0 flex-1">
                {sc && meta && (
                  <span className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px]">
                    <span
                      className="inline-flex items-center gap-1 border px-1.5 py-0.5 font-bold uppercase"
                      style={{ borderColor: meta.colorHex, color: meta.colorHex }}
                    >
                      <Dices className="h-3 w-3" /> {t('Test 2k6:')} {t(meta.label)}
                    </span>
                    <span className="text-slate-300">
                      {t(getDifficultyLabel(sc.difficulty))} · DC {sc.difficulty}
                    </span>
                    <span className={`font-bold ${chanceTone(chance ?? 0)}`}>{t('Szansa')} {chance}%</span>
                    {hasGoldenSilicon && (
                      <span className="border border-emerald-500/40 bg-emerald-950/50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        +1 GTX 1080 Ti
                      </span>
                    )}
                  </span>
                )}
                <span className="block text-[15px] leading-snug text-slate-100 group-hover:text-white phone-land:text-[14px]">
                  {t(opt.text)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    ) : (
      currentOutcome && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border p-3 ${
            currentOutcome.pionized ? 'border-emerald-500/60 bg-emerald-950/30' : 'border-red-500/60 bg-red-950/30'
          }`}
        >
          <div className="flex items-center gap-3">
            {currentOutcome.pionized ? (
              <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-400" />
            ) : (
              <PhoneOff className="h-7 w-7 shrink-0 text-red-400" />
            )}
            <div>
              <div
                className={`font-display text-lg leading-tight font-bold uppercase ${
                  currentOutcome.pionized ? 'text-emerald-200' : 'text-red-200'
                }`}
              >
                {currentOutcome.pionized ? t('Spionizowany') : t('Porażka rozmowy')}: {t(currentOutcome.callerHandle)}
              </div>
              <div className="text-[13px] text-slate-200">
                {t(currentOutcome.summaryNote)} {t('· końcowy opór')} {currentOutcome.finalJulkizacja}%
              </div>
            </div>
          </div>

          <button
            id="btn-next-caller"
            type="button"
            onClick={handleNextCaller}
            autoFocus
            className="border-2 border-cyan-400 bg-cyan-500/20 px-4 py-2.5 font-mono text-xs font-bold tracking-wider text-cyan-100 uppercase transition hover:bg-cyan-500/30"
          >
            {callerIdx + 1 < STREAM_CALLERS.length
              ? t('Następny dzwoniący ({0}/{1}) →', callerIdx + 2, STREAM_CALLERS.length)
              : t('Podsumowanie i wypłata →')}
            <span className="ml-2 hidden font-normal text-cyan-300/80 normal-case sm:inline">[Enter]</span>
          </button>
        </div>
      )
    );

  return (
    <div
      id="modal-stream-duel"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-3 backdrop-blur-md touch:p-0"
    >
      <div className="relative flex h-[94dvh] w-full max-w-4xl flex-col overflow-hidden border-2 border-red-500/70 bg-[#070a10] shadow-[0_0_60px_rgba(239,68,68,0.28)] touch:h-full touch:max-w-none touch:border-0 touch:pt-[env(safe-area-inset-top)] touch:pr-[env(safe-area-inset-right)] touch:pb-[env(safe-area-inset-bottom)] touch:pl-[env(safe-area-inset-left)]">
        {header}

        {showSummary && auditSummary ? (
          /* Final Broadcast Summary Screen */
          <>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="mx-auto max-w-3xl space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <div className="font-mono text-xs tracking-widest text-cyan-300 uppercase">{t('Raport końcowy transmisji')}</div>
                    <h3 className="font-display text-2xl font-bold text-white uppercase">
                      {t('Spionizowani widzowie:')} {auditSummary.pionizedCount} / {auditSummary.totalCallers}
                    </h3>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-[11px] text-slate-300 uppercase">{t('Łączna wypłata z bliczków')}</div>
                    <div className="font-display text-3xl font-bold text-emerald-300">
                      +{auditSummary.totalPayout.toLocaleString(getLocale())} K
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  {auditSummary.callerOutcomes.map((item, idx) => (
                    <div
                      key={item.callerId}
                      className={`flex items-center justify-between gap-3 border p-3 ${
                        item.pionized ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-red-500/40 bg-red-950/20'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {item.pionized ? (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                        ) : (
                          <XCircle className="h-5 w-5 shrink-0 text-red-400" />
                        )}
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold text-slate-100">
                            #{idx + 1} {t(item.callerHandle)}{' '}
                            <span className="font-normal text-slate-300">({t(item.callerSector)})</span>
                          </div>
                          <div className="text-[13px] text-slate-300">{t(item.summaryNote)}</div>
                        </div>
                      </div>
                      <div className={`shrink-0 font-mono text-sm font-bold ${item.pionized ? 'text-emerald-300' : 'text-red-300'}`}>
                        {item.pionized ? `+${item.payout} K` : '0 K'}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    { label: 'Zaangażowanie widowni', value: `${auditSummary.finalEngagement}%`, cls: 'text-cyan-300' },
                    {
                      label: 'Kontrakt z Kondziem',
                      value: flags.negotiated7030 ? '70/30 (+15% wypłaty)' : 'Standard 60/40',
                      cls: 'text-amber-300',
                    },
                    { label: 'Doświadczenie', value: `+${auditSummary.xpEarned} XP`, cls: 'text-purple-300' },
                    {
                      label: 'Wpływ na psychikę',
                      value:
                        auditSummary.autonomiaDelta > 0
                          ? `+${auditSummary.autonomiaDelta} AUTONOMIA`
                          : auditSummary.antyJulekDelta < 0
                            ? '-1 ANTY-JULEK'
                            : 'Stabilny',
                      cls: 'text-emerald-300',
                    },
                  ].map((tile) => (
                    <div key={tile.label} className="border border-slate-800 bg-slate-950/70 p-2.5">
                      <div className="font-mono text-[10px] text-slate-300 uppercase">{t(tile.label)}</div>
                      <div className={`mt-0.5 text-sm font-bold ${tile.cls}`}>{t(tile.value)}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="shrink-0 border-t border-slate-800 bg-slate-950/95 p-3">
              <button
                id="btn-finish-stream"
                type="button"
                onClick={finish}
                autoFocus
                className="mx-auto block w-full max-w-3xl border-2 border-emerald-400 bg-emerald-500/20 py-3 font-mono text-sm font-bold tracking-wider text-emerald-100 uppercase transition hover:bg-emerald-500/30"
              >
                {t('Zakończ transmisję i odbierz przelew (+')}{auditSummary.totalPayout.toLocaleString(getLocale())} K)
              </button>
            </div>
          </>
        ) : (
          /* Active call: caller + conversation on one side, answers on the other (phone held sideways) */
          <div className="flex min-h-0 flex-1 flex-col phone-land:flex-row">
            <div className="flex min-h-0 flex-1 flex-col phone-land:basis-[54%] phone-land:border-r phone-land:border-slate-800">
              {callerCard}
              {transcriptView}
            </div>
            <div className="max-h-[46%] shrink-0 overflow-y-auto border-t border-slate-800 bg-slate-950/95 p-3 phone-land:max-h-none phone-land:basis-[46%] phone-land:border-t-0">
              {answers}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
