import { useState } from 'react';
import { sound } from '../game/audio';
import { evaluateRouterConnections } from '../game/rules';
import { t } from '../i18n';

interface RouterMinigameProps {
  lutownica: number;
  onSuccess: (result: { flawless: boolean }) => void;
  onCancel: () => void;
  /** Touching the 230 V lead hurts: the parent applies the HEP damage. */
  onShock?: () => void;
}

const LEFT_PINS = [
  { id: 'A', label: 'TX-01 (Błękitny)', color: '#38bdf8' },
  { id: 'B', label: 'RX-02 (Bursztynowy)', color: '#f59e0b' },
  { id: 'C', label: 'GND-03 (Zielony)', color: '#10b981' },
];

const RIGHT_PINS = [
  { id: '2', label: 'STYK B-02 (Bursztynowy)', color: '#f59e0b' },
  { id: 'RED', label: 'PRZEWÓD 230V (NIE DOTYKAJ)', color: '#ef4444' },
  { id: '1', label: 'STYK A-01 (Błękitny)', color: '#38bdf8' },
  { id: '3', label: 'STYK C-03 (Zielony)', color: '#10b981' },
];

const REQUIRED = { A: '1', B: '2', C: '3' };

export function RouterMinigame({ lutownica, onSuccess, onCancel, onShock }: RouterMinigameProps) {
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [connections, setConnections] = useState<Record<string, string>>({});
  const [statusMsg, setStatusMsg] = useState(
    'Połącz 3 pary światłowodów kolorami. Nie zewrzyj czerwonego przewodu 230V.'
  );
  const [shortedFlash, setShortedFlash] = useState(false);
  const [shortCount, setShortCount] = useState(0);

  const handleRightClick = (rightId: string) => {
    if (!selectedLeft) {
      setStatusMsg('Najpierw wybierz złącze po lewej stronie skrzynki.');
      return;
    }
    if (rightId === 'RED') {
      sound.playGlitch();
      setShortCount((c) => c + 1);
      setShortedFlash(true);
      setConnections({});
      setSelectedLeft(null);
      onShock?.();
      setStatusMsg('ZWARCIE! Kopnęło cię 230 V (-5% HEP) — połączenia zresetowane!');
      window.setTimeout(() => setShortedFlash(false), 380);
      return;
    }

    const next = { ...connections, [selectedLeft]: rightId };
    setConnections(next);
    setSelectedLeft(null);
    sound.playUiClick();

    const evalRes = evaluateRouterConnections(next, REQUIRED, false);
    if (evalRes.complete) {
      sound.playNodeCapture();
      setStatusMsg(
        shortCount === 0
          ? 'Wszystkie 3 pary spięte czysto bez zwarcia (+25 XP premii)! Kliknij „Przełącz obejście”.'
          : 'Wszystkie 3 pary spięte czysto! Kliknij „Przełącz obejście”.'
      );
    } else {
      setStatusMsg(`Poprawne pary: ${evalRes.matchedCount} / 3.`);
    }
  };

  const evalState = evaluateRouterConnections(connections, REQUIRED, false);

  return (
    <div
      role="dialog"
      aria-label={t('Minigra: Przepięcie Światłowodu')}
      className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4 phone-land:p-2"
    >
      <div
        className={`w-full max-w-2xl max-h-[90dvh] overflow-y-auto overscroll-contain bg-[#0c1016] border ${
          shortedFlash ? 'border-red-500' : 'border-slate-700'
        } shadow-2xl p-4 sm:p-6`}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <div className="text-xs font-mono text-amber-400">
              {t('PIWNICA CYBERBLOKU 4')} <span aria-hidden="true">·</span> {t('LUTOWNICA')} {lutownica}
            </div>
            <h2 className="font-display font-bold text-3xl text-white tracking-wide mt-0.5">
              {t('PRZEPIĘCIE ŚWIATŁOWODU')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 touch:min-h-[44px] bg-[#151c26] hover:bg-[#1e2938] border border-slate-700 text-xs font-mono text-slate-300 cursor-pointer"
          >
            {t('Anuluj')}
          </button>
        </div>

        <p className="text-sm text-slate-300 mt-4 mb-5">{t(statusMsg)}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {/* Left Pins */}
          <div className="space-y-2.5">
            <div className="text-xs font-mono text-slate-400">{t('WEJŚCIE Z DRONA / WĘZŁA')}</div>
            {LEFT_PINS.map((pin) => {
              const linkedTo = connections[pin.id];
              const isSelected = selectedLeft === pin.id;
              return (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => {
                    sound.playUiClick();
                    setSelectedLeft(pin.id);
                  }}
                  className={`w-full px-3.5 py-3 touch:min-h-[48px] phone-land:py-2 border text-left transition-colors flex items-center justify-between cursor-pointer ${
                    isSelected
                      ? 'bg-[#172536] border-[#38bdf8] text-white'
                      : linkedTo
                        ? 'bg-[#101c19] border-emerald-700 text-slate-200'
                        : 'bg-[#121821] hover:bg-[#1a222f] border-slate-700 text-slate-200'
                  }`}
                >
                  <span className="font-mono text-sm flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 inline-block shrink-0"
                      style={{ backgroundColor: pin.color }}
                    />
                    {t(pin.label)}
                  </span>
                  <span className="text-xs font-mono text-slate-400">
                    {linkedTo ? `→ ${t(linkedTo)}` : isSelected ? t('WYBRANO') : t('WYBIERZ')}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Pins */}
          <div className="space-y-2.5">
            <div className="text-xs font-mono text-slate-400">{t('STARY ROUTER — STYKI OBEJŚCIA')}</div>
            {RIGHT_PINS.map((pin) => {
              const isMatched = Object.values(connections).includes(pin.id);
              const isDanger = pin.id === 'RED';
              return (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => handleRightClick(pin.id)}
                  className={`w-full px-3.5 py-3 border text-left transition-colors flex items-center justify-between cursor-pointer ${
                    isDanger
                      ? 'bg-[#211011] hover:bg-[#311517] border-red-800/80 text-red-300'
                      : isMatched
                        ? 'bg-[#101c19] border-emerald-700 text-emerald-200'
                        : 'bg-[#121821] hover:bg-[#1a222f] border-slate-700 text-slate-200'
                  }`}
                >
                  <span className="font-mono text-sm flex items-center gap-2.5">
                    <span
                      className="w-3 h-3 inline-block shrink-0"
                      style={{ backgroundColor: pin.color }}
                    />
                    {t(pin.label)}
                  </span>
                  <span className="text-xs font-mono">
                    {isDanger ? t('ZWORNE!') : isMatched ? t('PODPIĘTO') : t('POŁĄCZ')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between gap-4">
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            {t('ZESTAWIONE PARY:')} {evalState.matchedCount} / 3
            <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
            <span className={shortCount === 0 ? 'text-emerald-400' : 'text-amber-400'}>
              {shortCount === 0 ? t('BEZ ZWARĆ (+25 XP)') : t('ZWARCIA: {0}', shortCount)}
            </span>
          </div>
          <button
            type="button"
            disabled={!evalState.complete}
            onClick={() => onSuccess({ flawless: shortCount === 0 })}
            className={`px-5 py-2.5 font-display font-bold text-lg tracking-wider uppercase transition-colors whitespace-nowrap ${
              evalState.complete
                ? 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#051018] cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {t('Przełącz obejście')}
          </button>
        </div>
      </div>
    </div>
  );
}
