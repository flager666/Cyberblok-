import { useState } from 'react';
import { sound } from '../game/audio';
import { t } from '../i18n';

interface PredictiveLogsModalProps {
  onComplete: () => void;
}

const LOG_ENTRIES = [
  {
    id: 'clash_2020',
    date: '2020-04-12',
    code: 'CLASH_ROYALE_MATCH_01 // FIFI_BRIDGE',
    status: 'Inkubator relacji: Kreatywny (Fagatka) + Pragmatyk (Flager) + Wizjoner (Kondzio)',
    detail:
      'Pierwsze uruchomienie Clash Royale, poznanie Fifiego (przewidywany sukces relacji: 94.2%) oraz pierwszy montaż „Twierdzy Krzyżowiec” dla Kondzia. To nie był losowy matchmaking — algorytm zmapował Wasze profile dekadę temu.',
  },
  {
    id: 'pred_2031',
    date: '2031-07-15 [WPIS Z JUTRA]',
    code: 'BUFOR_ROUTERA_SEKTOR_-2 // SCENARIUSZ_B',
    status: 'Fagatka podejmuje decyzję o współpracy (Predykcja zapisana dzień wcześniej)',
    detail:
      'Log wygenerowany z datą jutrzejszą w lokalnym routerze piwnicznym. „Mieliśmy też scenariusz B, na wypadek gdybyś odmówił, ale on zakładał... cóż, brak tlenu w twoim sektorze. Cieszę się, że jesteś racjonalny.”',
  },
  {
    id: 'paulina_404',
    date: '2031-07-14 06:55:00 [ZA 12 MINUT]',
    code: 'ANOMALIA_404 // PAULINA (BIOLOGICAL GLITCH)',
    status: 'Zdarzenie: Akceptacja warunków. Status: Zgodny z planem. Uwaga: Monitorować anomalie typu: Paulina',
    detail:
      'Jedyny rekord z błędem śledzenia (OFFLINE w martwej strefie). Prawdziwa ziemia i słońce zamiast hydroponiki pod fioletowymi LED-ami są dla systemu czystym szumem — sałata nie ma adresu MAC i nie wymaga aktualizacji sterowników.',
  },
];

export function PredictiveLogsModal({ onComplete }: PredictiveLogsModalProps) {
  const [opened, setOpened] = useState<string[]>([]);

  const toggleOpen = (id: string) => {
    sound.playUiClick();
    if (!opened.includes(id)) {
      setOpened((prev) => [...prev, id]);
    }
  };

  const allInspected = opened.length === LOG_ENTRIES.length;

  return (
    <div
      role="dialog"
      aria-label={t('Arkusz Logów Predykcyjnych Kondzia')}
      className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-2 sm:p-4"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
      }}
    >
      <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden bg-[#0b0d16] border border-violet-500/70 shadow-2xl p-3.5 sm:p-5">
        <div className="shrink-0 pb-2.5 sm:pb-3 border-b border-violet-900/50">
          <div className="text-[11px] font-mono text-violet-400">
            {t('HOLOGRAM KONDZIA')} <span aria-hidden="true">·</span> {t('ARCHIWUM PREDYKCYJNE')}
          </div>
          <h2 className="font-display font-bold text-xl sm:text-2xl text-white tracking-wide mt-0.5 leading-tight">
            {t('KLIKNIJ 3 PODŚWIETLONE WPISY W LOGACH')}
          </h2>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain mt-2.5 sm:mt-3 pr-1 space-y-2.5">
          {LOG_ENTRIES.map((entry) => {
            const isRead = opened.includes(entry.id);
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => toggleOpen(entry.id)}
                className={`w-full text-left p-3 sm:p-3.5 border transition-colors cursor-pointer ${
                  isRead
                    ? 'bg-[#141326] border-violet-400 text-slate-100'
                    : 'bg-[#10121d] hover:bg-[#16192a] border-slate-700 text-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-mono">
                  <span className="text-violet-300">
                    {t(entry.date)} <span aria-hidden="true">·</span> {t(entry.code)}
                  </span>
                  <span className={isRead ? 'text-emerald-400' : 'text-amber-400'}>
                    {isRead ? t('ODCZYTANO') : t('KLIKNIJ ABY ODSZYFROWAĆ')}
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-semibold text-white mt-1">{t(entry.status)}</div>
                {isRead && (
                  <p className="text-[11px] sm:text-xs text-slate-300 mt-1.5 leading-relaxed pt-1.5 border-t border-violet-900/50">
                    {t(entry.detail)}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        <div className="shrink-0 mt-3 pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            {t('ZBADANE REKORDY:')} {opened.length} / {LOG_ENTRIES.length}
          </div>
          <button
            type="button"
            disabled={!allInspected}
            onClick={onComplete}
            className={`px-4 py-2 font-display font-bold text-base sm:text-lg tracking-wider uppercase whitespace-nowrap ${
              allInspected
                ? 'bg-violet-500 hover:bg-violet-400 text-white cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {t('Zamknij logi i odpowiedz')}
          </button>
        </div>
      </div>
    </div>
  );
}
