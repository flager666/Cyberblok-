import { useState } from 'react';
import { sound } from '../game/audio';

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
      aria-label="Arkusz Logów Predykcyjnych Kondzia"
      className="fixed inset-0 z-40 bg-black/85 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl bg-[#0b0d16] border border-violet-500/70 shadow-2xl p-6">
        <div className="pb-4 border-b border-violet-900/50">
          <div className="text-xs font-mono text-violet-400">
            HOLOGRAM KONDZIA <span aria-hidden="true">·</span> ARCHIWUM PREDYKCYJNE
          </div>
          <h2 className="font-display font-bold text-3xl text-white tracking-wide mt-0.5">
            KLIKNIJ 3 PODŚWIETLONE WPISY W LOGACH
          </h2>
        </div>

        <div className="mt-4 space-y-3">
          {LOG_ENTRIES.map((entry) => {
            const isRead = opened.includes(entry.id);
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => toggleOpen(entry.id)}
                className={`w-full text-left p-4 border transition-colors cursor-pointer ${
                  isRead
                    ? 'bg-[#141326] border-violet-400 text-slate-100'
                    : 'bg-[#10121d] hover:bg-[#16192a] border-slate-700 text-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-violet-300">
                    {entry.date} <span aria-hidden="true">·</span> {entry.code}
                  </span>
                  <span className={isRead ? 'text-emerald-400' : 'text-amber-400'}>
                    {isRead ? 'ODCZYTANO' : 'KLIKNIJ ABY ODSZYFROWAĆ'}
                  </span>
                </div>
                <div className="text-sm font-semibold text-white mt-1">{entry.status}</div>
                {isRead && (
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed pt-2 border-t border-violet-900/50">
                    {entry.detail}
                  </p>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between gap-4">
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            ZBADANE REKORDY: {opened.length} / {LOG_ENTRIES.length}
          </div>
          <button
            type="button"
            disabled={!allInspected}
            onClick={onComplete}
            className={`px-5 py-2.5 font-display font-bold text-lg tracking-wider uppercase whitespace-nowrap ${
              allInspected
                ? 'bg-violet-500 hover:bg-violet-400 text-white cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            Zamknij logi i odpowiedz
          </button>
        </div>
      </div>
    </div>
  );
}
