import { setLang, useLang, type Lang } from '../i18n';

const OPTIONS: ReadonlyArray<{ lang: Lang; short: string; name: string }> = [
  { lang: 'pl', short: 'PL', name: 'Polski' },
  { lang: 'en', short: 'EN', name: 'English' },
];

/** Wybór języka gry. Nazwy języków celowo nie są tłumaczone. */
export function LanguageSwitch({ testId, compact = false }: { testId: string; compact?: boolean }) {
  const current = useLang();
  return (
    <div
      role="group"
      aria-label="Język / Language"
      data-testid={testId}
      className="inline-flex shrink-0 border border-slate-600 bg-[#0b131c]/90"
    >
      {OPTIONS.map((o) => {
        const active = o.lang === current;
        return (
          <button
            key={o.lang}
            type="button"
            lang={o.lang}
            aria-label={o.name}
            aria-pressed={active}
            data-testid={`${testId}-${o.lang}`}
            onClick={(e) => {
              e.stopPropagation();
              setLang(o.lang);
            }}
            className={`cursor-pointer font-mono text-xs font-bold transition-colors touch:min-h-[44px] touch:min-w-[44px] ${
              compact ? 'px-2.5 py-1' : 'px-3 py-1.5'
            } ${active ? 'bg-[#38bdf8] text-[#051018]' : 'text-slate-300 hover:bg-[#19283a] hover:text-white'}`}
          >
            {compact ? o.short : o.name}
          </button>
        );
      })}
    </div>
  );
}
