import { useEffect, useRef } from 'react';
import type { Difficulty } from '../game/cyberspaceEngine';
import { DIFFICULTIES, DIFFICULTY_LABELS } from '../game/cyberRecords';
import { t } from '../i18n';

interface CyberDifficultyModalProps {
  /** last choice, focused first */
  initial: Difficulty;
  onPick: (d: Difficulty) => void;
}

/** Shown once the cable is in, before the flight starts: one press picks the level and launches. */
export function CyberDifficultyModal({ initial, onPick }: CyberDifficultyModalProps) {
  const refs = useRef<Partial<Record<Difficulty, HTMLButtonElement | null>>>({});
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  useEffect(() => {
    refs.current[initial]?.focus();
  }, [initial]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const byNumber = DIFFICULTIES[Number(e.key) - 1];
      if (byNumber && !e.repeat) {
        e.preventDefault();
        pickRef.current(byNumber);
        return;
      }
      const down = e.key === 'ArrowDown' || e.key === 'ArrowRight';
      const up = e.key === 'ArrowUp' || e.key === 'ArrowLeft';
      if (!down && !up) return;
      e.preventDefault();
      const cur = DIFFICULTIES.findIndex((d) => refs.current[d] === document.activeElement);
      const n = DIFFICULTIES.length;
      refs.current[DIFFICULTIES[((cur < 0 ? 0 : cur) + (down ? 1 : -1) + n) % n]]?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Poziom trudności')}
      data-testid="cyber-difficulty-modal"
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain bg-[#0a0f15] border border-[#38bdf8]/70 p-4 sm:p-6 phone-land:max-w-2xl shadow-2xl">
        <div className="text-xs font-mono tracking-widest text-[#38bdf8]">{t('POŁĄCZENIE Z RDZENIEM')}</div>
        <h2 className="font-display font-bold text-3xl text-white tracking-wide mt-1 mb-4 phone-land:mb-3">
          {t('Poziom trudności')}
        </h2>
        <div className="grid gap-2.5 phone-land:grid-cols-3">
          {DIFFICULTIES.map((d) => (
            <button
              key={d}
              type="button"
              ref={(el) => {
                refs.current[d] = el;
              }}
              data-testid={`cyber-difficulty-${d}`}
              onClick={() => onPick(d)}
              className="w-full min-h-[56px] px-4 py-2.5 text-left bg-[#111c29] hover:bg-[#19283a] border border-slate-700 focus:border-[#38bdf8] focus:bg-[#0b2336] outline-none cursor-pointer transition-colors"
            >
              <span className="block font-display font-bold text-xl text-slate-100 tracking-wider">
                {t(DIFFICULTY_LABELS[d].name)}
              </span>
              <span className="block text-sm text-slate-300">{t(DIFFICULTY_LABELS[d].hint)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The same choice as a compact row, for the „Ponów” screen. */
export function CyberDifficultyRow({ value, onChange }: { value: Difficulty; onChange: (d: Difficulty) => void }) {
  return (
    <div className="mt-5" role="group" aria-label={t('Poziom trudności')} data-testid="cyber-difficulty-row">
      <div className="text-[11px] font-mono text-slate-400 mb-1.5">{t('Poziom trudności')}</div>
      <div className="grid grid-cols-3 gap-2">
        {DIFFICULTIES.map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={value === d}
            data-testid={`cyber-difficulty-row-${d}`}
            onClick={() => onChange(d)}
            className={`min-h-[44px] px-1 border font-display font-bold text-base tracking-wide cursor-pointer transition-colors ${
              value === d
                ? 'border-[#38bdf8] bg-[#0b2336] text-[#e0f2fe]'
                : 'border-slate-700 bg-[#101620] text-slate-300 hover:border-slate-500'
            }`}
          >
            {t(DIFFICULTY_LABELS[d].name)}
          </button>
        ))}
      </div>
    </div>
  );
}
