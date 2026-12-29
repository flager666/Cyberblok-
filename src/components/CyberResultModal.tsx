import { useEffect, useRef } from 'react';
import {
  DIFFICULTY_LABELS,
  flightGrade,
  GRADE_XP,
  gradeEarnsXp,
  type FlightGrade,
  type FlightResult,
} from '../game/cyberRecords';
import { getLocale, t } from '../i18n';

interface CyberResultModalProps {
  result: FlightResult;
  /** the record before this flight (0 = none) and whether it fell */
  previous: number;
  isRecord: boolean;
  /** the XP for an A or S has not been given yet */
  xpAvailable: boolean;
  onContinue: () => void;
}

const GRADE_COLORS: Record<FlightGrade, string> = {
  S: 'text-amber-300 border-amber-300',
  A: 'text-emerald-300 border-emerald-300',
  B: 'text-[#7dd3fc] border-[#7dd3fc]',
  C: 'text-slate-300 border-slate-400',
};

/** After WITEK-OMEGA falls and before he speaks: how the flight went. */
export function CyberResultModal({ result, previous, isRecord, xpAvailable, onContinue }: CyberResultModalProps) {
  const button = useRef<HTMLButtonElement | null>(null);
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = performance.now();
    button.current?.focus();
  }, []);

  const grade = flightGrade(result);
  const mins = Math.floor(result.time / 60);
  const secs = Math.floor(result.time % 60);
  const rows: Array<[string, string]> = [
    [t('Najdłuższe combo'), String(result.bestCombo)],
    [t('Stracone statki'), String(result.shipsLost)],
    [t('Ponowienia'), String(result.retries)],
    [t('Czas lotu'), `${mins}:${String(secs).padStart(2, '0')}`],
    [t('Poziom trudności'), t(DIFFICULTY_LABELS[result.easiest].name)],
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Podsumowanie lotu')}
      data-testid="cyber-result-modal"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md phone-land:max-w-2xl max-h-[92dvh] overflow-y-auto overscroll-contain bg-[#0a0f15] border border-[#38bdf8]/70 p-4 sm:p-6 shadow-2xl">
        <div className="text-xs font-mono tracking-widest text-[#38bdf8]">{t('WITEK-OMEGA POKONANY')}</div>
        <h2 className="font-display font-bold text-3xl text-white tracking-wide mt-1">{t('Podsumowanie lotu')}</h2>

        <div className="phone-land:grid phone-land:grid-cols-2 phone-land:gap-5">
          <div className="mt-4 flex items-center gap-4">
            <div
              data-testid="cyber-result-grade"
              aria-label={t('Ocena {0}', grade)}
              className={`shrink-0 w-20 h-20 border-2 flex items-center justify-center font-display font-bold text-6xl leading-none ${GRADE_COLORS[grade]}`}
            >
              {grade}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-slate-400">{t('WYNIK')}</div>
              <div className="font-display font-bold text-4xl text-slate-50 tabular-nums leading-tight">
                {result.score.toLocaleString(getLocale())}
              </div>
              <div className={`text-sm ${isRecord ? 'text-amber-300 font-bold' : 'text-slate-300'}`}>
                {isRecord
                  ? t('Nowy rekord!')
                  : previous > 0
                    ? t('Rekord: {0}', previous.toLocaleString(getLocale()))
                    : ''}
              </div>
            </div>
          </div>

          <dl className="mt-4 border-t border-slate-800">
            {rows.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-3 py-1.5 border-b border-slate-800">
                <dt className="text-sm text-slate-300">{label}</dt>
                <dd className="font-mono text-sm text-slate-50 tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {xpAvailable && gradeEarnsXp(grade) && (
          <div className="mt-3 text-sm text-amber-300">{t('Premia za ocenę: +{0} XP', GRADE_XP)}</div>
        )}

        <button
          type="button"
          ref={button}
          data-start="true"
          data-testid="cyber-result-continue"
          onClick={() => {
            // The fire key may still be held from the fight
            if (performance.now() - openedAt.current > 700) onContinue();
          }}
          className="mt-5 w-full min-h-[48px] px-6 py-3 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#051018] font-display font-bold text-xl tracking-wider uppercase cursor-pointer"
        >
          {t('Dalej')}
        </button>
      </div>
    </div>
  );
}
