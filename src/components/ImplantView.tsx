import type { CSSProperties } from 'react';
import { t } from '../i18n';
import { IMPLANT, IMPLANT_TEXTS, keyedAt } from '../three/prologueShots';

/** One eyelid: a black sheet with a bent edge, `open` of the way out of the picture. */
function lid(top: boolean, open: number): CSSProperties {
  const edge = 52 - open * 66;
  return {
    [top ? 'top' : 'bottom']: 0,
    height: `${Math.max(0, edge + 14)}%`,
    background: `radial-gradient(ellipse 75% ${28 - open * 8}% at 50% ${top ? 100 : 0}%, transparent 96%, black 100%)`,
  };
}

/** What the implant shows Fagatka in the prologue, `age` seconds after the eye opened. */
export function ImplantView({ age }: { age: number }) {
  const at = (keys: (typeof IMPLANT)[keyof typeof IMPLANT]) => keyedAt(keys, age);
  const [open, pulse, noise, text, done, blur] = [at(IMPLANT.lids), at(IMPLANT.pulse), at(IMPLANT.noise), at(IMPLANT.text), at(IMPLANT.done), at(IMPLANT.blur)];
  const shake = Math.sin(Math.floor(age * 24) * 12.9898) * 43758.5453;
  const jump = (shake - Math.floor(shake) - 0.5) * noise;
  return (
    <div data-testid="implant-view" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0" style={{ backdropFilter: `blur(${(blur * 9).toFixed(1)}px) saturate(${1 - blur * 0.4})`, background: 'rgba(255,30,45,0.07)' }} />
      <div className="absolute inset-0" style={{ opacity: 0.25 + noise * 0.35, background: 'repeating-linear-gradient(0deg, rgba(5,10,16,0.55) 0 1px, transparent 1px 3px)' }} />
      {[0.22, 0.58, 0.81].map((y, i) => (
        <div key={y} className="absolute inset-x-0" style={{ top: `${(y + jump * (i - 1) * 0.3) * 100}%`, height: `${1 + noise * 5}%`, opacity: noise * 0.32, background: i === 1 ? '#22d3ee' : '#ff2a40', mixBlendMode: 'screen', transform: `translateX(${jump * 40}%)` }} />
      ))}
      <div className="absolute inset-x-0 h-[16%]" style={{ top: `${pulse * 100 - 8}%`, opacity: pulse > -0.1 && pulse < 1.1 ? 0.75 : 0, background: 'linear-gradient(transparent, rgba(56,189,248,0.8), transparent)', mixBlendMode: 'screen' }} />
      <div className="absolute inset-0 flex items-center justify-center font-mono" style={{ opacity: text, transform: `translateX(${jump * 26}px)` }}>
        <div className="w-[min(88%,34rem)] border border-[#ff3b4e]/80 bg-[#150508]/75 px-5 py-4 text-[#ffd7db]">
          <div className="text-[10px] sm:text-xs tracking-[0.2em] text-[#ff7c88]">{t(IMPLANT_TEXTS.head)}</div>
          <div className="mt-1 text-lg sm:text-2xl font-bold text-white">{t(IMPLANT_TEXTS.title)}</div>
          <div className="mt-1 text-xs sm:text-sm">{t(IMPLANT_TEXTS.overdue)}</div>
          <div className="mt-3 h-2 border border-[#ff3b4e]/70">
            <div className="h-full origin-left bg-[#ff3b4e]" style={{ transform: `scaleX(${done})` }} />
          </div>
          <div className="mt-1 flex justify-between text-[10px] sm:text-xs text-[#ff9aa4]">
            <span>{t(IMPLANT_TEXTS.busy)}</span>
            <span>{Math.round(done * 100)}%</span>
          </div>
        </div>
      </div>
      <div className="absolute inset-x-0" style={lid(true, open)} />
      <div className="absolute inset-x-0" style={lid(false, open)} />
    </div>
  );
}
