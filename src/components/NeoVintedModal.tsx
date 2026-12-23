import { useState } from 'react';
import { NEO_VINTED_SHOP } from '../game/rules';
import type { GameState } from '../game/types';
import { getLocale, t } from '../i18n';

interface NeoVintedModalProps {
  state: GameState;
  onBuy: (itemId: string) => void;
  onSellDdr4: () => void;
  onTradeDdr4ForPotato: () => void;
  onInspectGpuAlert?: () => void;
  onLaunchPubg: () => void;
  onClose: () => void;
}

export function NeoVintedModal({
  state,
  onBuy,
  onSellDdr4,
  onTradeDdr4ForPotato,
  onInspectGpuAlert,
  onLaunchPubg,
  onClose,
}: NeoVintedModalProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const ownedPotatoes =
    state.inventory.find((i) => i.id === 'organic_potato')?.quantity ?? 0;

  const visibleItems = NEO_VINTED_SHOP.filter((item) => item.minAct <= state.act);
  const canLaunchPubg = state.act === 1 && state.flags.routerFixed;
  const discountFactor = state.flags.terminalOverclocked ? 0.85 : 1;
  const ddr4Price = state.stats.gadane >= 4 ? 50 : 35;

  return (
    <div
      role="dialog"
      aria-label={t('Terminal Kapsuły — Neo-Vinted i Gry')}
      className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4 touch:p-0"
    >
      {/* On touch the terminal fills the screen like the character card (safe-area aware). */}
      <div className="w-full max-w-3xl bg-[#0b1016] border border-slate-700 shadow-2xl p-6 max-h-[90vh] overflow-y-auto overscroll-contain touch:max-w-none touch:h-full touch:max-h-none touch:border-0 touch:px-[max(1rem,env(safe-area-inset-left))] touch:pr-[max(1rem,env(safe-area-inset-right))] touch:pt-[max(0.75rem,env(safe-area-inset-top))] touch:pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800 touch:sticky touch:top-0 touch:z-10 touch:bg-[#0b1016] touch:pb-2.5 touch:pt-1 touch:-mt-1">
          <div>
            <div className="text-xs font-mono text-[#38bdf8]">
              {t('TERMINAL FAGATKI')} <span aria-hidden="true">·</span> {t('POZIOM -2')}
              {state.flags.terminalOverclocked && (
                <span className="text-emerald-400"> {t('· OVERCLOCK (-15% CENY)')}</span>
              )}
            </div>
            <h2 className="font-display font-bold text-3xl touch:text-2xl text-white tracking-wide mt-0.5">
              NEO-VINTED &amp; SYSTEM
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[11px] font-mono text-slate-400">{t('SALDO KONTA')}</div>
              <div className="font-display font-bold text-2xl text-amber-400 tabular-nums">
                {state.stats.kredyty.toLocaleString(getLocale())} K
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('Zamknij terminal')}
              className="px-3.5 py-2 touch:min-h-[44px] touch:min-w-[44px] bg-[#161e29] hover:bg-[#1f2a39] border border-slate-700 text-xs font-mono text-slate-200 cursor-pointer"
            >
              <span className="touch:hidden">{t('Zamknij')}</span>
              <span className="hidden touch:inline text-base">✕</span>
            </button>
          </div>
        </div>

        {feedback && (
          <div className="mt-4 px-3.5 py-2 bg-[#101c26] border border-[#38bdf8]/60 text-xs font-mono text-[#7dd3fc]">
            {t(feedback)}
          </div>
        )}

        {/* Primary Story Action in Act I after fixing router */}
        {canLaunchPubg && (
          <div className="mt-5 p-4 bg-[#101824] border border-[#38bdf8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-mono text-[#38bdf8]">
                {t('SIEĆ PRZYWRÓCONA · PING')} {state.stats.ping} MS
              </div>
              <div className="text-base font-semibold text-white mt-0.5">
                {t('Wbij do lobby (PUBG — Samolot Transportowy)')}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {t('Rozpoczyna Akt II: Nieproszony Gość. Możesz najpierw sprzedać DDR4 lub kupić tabletki.')}
              </div>
            </div>
            <button
              type="button"
              onClick={onLaunchPubg}
              className="px-5 py-2.5 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#051018] font-display font-bold text-lg tracking-wider uppercase cursor-pointer whitespace-nowrap shrink-0"
            >
              {t('Wbij do lobby')}
            </button>
          </div>
        )}

        {/* Act II+ Neo-Vinted Alert: Side Quest „Relikt 1080 Ti” */}
        {state.act >= 2 &&
          state.flags.logsInspected &&
          !state.flags.gpuQuestCompleted &&
          !state.flags.gpuAcquired &&
          !state.flags.rysiekClosed &&
          onInspectGpuAlert && (
            <div
              data-testid="neo-vinted-gpu-alert"
              className="mt-5 p-4 bg-[#171126] border border-purple-400/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_0_24px_rgba(168,85,247,0.2)]"
            >
              <div>
                <div className="text-xs font-mono text-purple-300 tracking-wider">
                  {t('ALERT NEO-VINTED · NOWA OFERTA Z ZAUŁKA (2017)')}
                </div>
                <div className="text-base font-semibold text-white mt-0.5">
                  {t('„ZABYTEK 2017 — GTX 1080 Ti 11GB, TRZY WENTYLATORY. PŁACZĘ JAK SPRZEDAJĘ.”')}
                </div>
                <div className="text-xs text-slate-300 mt-0.5">
                  {t('Odbiór osobisty w zaułku za CyberBlokiem 4 (Kram „BGA” Ryśka). 150 Kredytów. Bez marudzenia.')}
                </div>
              </div>
              <button
                type="button"
                data-testid="inspect-gpu-alert-btn"
                onClick={onInspectGpuAlert}
                className="px-4 py-2.5 bg-purple-500 hover:bg-purple-400 text-[#0c0617] font-display font-bold text-sm tracking-wider uppercase cursor-pointer whitespace-nowrap shrink-0"
              >
                {state.flags.gpuQuestStarted ? t('Odsłuchaj cynk Flagera') : t('Sprawdź cynk (Zaułek)')}
              </button>
            </div>
          )}

        {/* Sell DDR4 Section */}
        {state.flags.neoVintedUnlocked && (
          <div className="mt-5">
            <div className="text-xs font-mono text-slate-400 mb-2">{t('TWOJE OGŁOSZENIA SPRZEDAŻY')}</div>
            <div className="p-3.5 bg-[#121821] border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-slate-100">
                  {t('Skrzynka starych pamięci DDR4')}
                </div>
                <div className="text-xs text-slate-400">
                  {state.flags.potatoTradedForDdr4
                    ? t('Wymieniono u kolekcjonera na przemyconego Organicznego Ziemniaka.')
                    : state.flags.soldDdr4
                      ? t('Sprzedane kolekcjonerowi za {0} K.', ddr4Price)
                      : state.flags.collectedDdr4
                        ? state.stats.gadane >= 4
                          ? t('Gotowe do wystawienia (+50 K · premia GADANE 4+) lub wymiany na Organicznego Ziemniaka.')
                          : t('Gotowe do wystawienia (+35 K) lub wymiany barterowej na Organicznego Ziemniaka.')
                        : t('Nie znaleziono jeszcze w kapsule (sprawdź karton pod biurkiem).')}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {state.flags.collectedDdr4 && !state.flags.soldDdr4 && (
                  <button
                    type="button"
                    data-testid="trade-ddr4-potato-btn"
                    onClick={() => {
                      onTradeDdr4ForPotato();
                      setFeedback('Wymieniono Skrzynkę DDR4 na Organicznego Ziemniaka!');
                    }}
                    className="px-3.5 py-2 text-xs font-mono whitespace-nowrap bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-400 text-emerald-200 font-semibold cursor-pointer"
                  >
                    {t('Wymień na Ziemniaka')}
                  </button>
                )}
                <button
                  type="button"
                  disabled={!state.flags.collectedDdr4 || state.flags.soldDdr4}
                  onClick={() => {
                    onSellDdr4();
                    setFeedback(`Sprzedano Skrzynkę DDR4 za +${ddr4Price} Kredytów!`);
                  }}
                  className={`px-4 py-2 text-xs font-mono whitespace-nowrap shrink-0 ${
                    state.flags.collectedDdr4 && !state.flags.soldDdr4
                      ? 'bg-amber-500 hover:bg-amber-400 text-[#0c0a04] font-semibold cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {state.flags.potatoTradedForDdr4
                    ? t('Wymieniono')
                    : state.flags.soldDdr4
                      ? t('Sprzedano')
                      : t('Wystaw za +{0} K', ddr4Price)}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Shop Catalog */}
        <div className="mt-5">
          <div className="text-xs font-mono text-slate-400 mb-2">
            {t('RYNEK NEO-VINTED — SPRZĘT I ZAOPATRZENIE')}
          </div>
          {!state.flags.neoVintedUnlocked ? (
            <div className="p-4 bg-[#11161f] border border-slate-800 text-sm text-slate-400">
              {t('Brak połączenia z rynkiem Neo-Vinted. Najpierw napraw światłowód w piwnicy CyberBloku 4.')}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 phone-land:grid-cols-2 gap-3">
              {visibleItems.map((item) => {
                const finalPrice = Math.floor(item.price * discountFactor);
                const alreadyOwned = Boolean(item.once && item.purchasedFlag && state.flags[item.purchasedFlag]);
                const alreadyCured =
                  (item.id === 'tabletka' && !state.flags.nuggetsyDebuff) ||
                  (item.id === 'elektrolity' && state.flags.hepDamage <= 0);
                const canAfford = state.stats.kredyty >= finalPrice;
                const disabled = alreadyOwned || alreadyCured || !canAfford;

                return (
                  <div
                    key={item.id}
                    className="p-4 bg-[#111720] border border-slate-800 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-100">{t(item.name)}</h3>
                        <span className="font-mono text-sm text-amber-400 tabular-nums shrink-0">
                          {finalPrice} K
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                        {t(item.description)}
                      </p>
                      <div className="text-[11px] font-mono text-[#38bdf8] mt-2">
                        {t(item.effectLabel)}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`shop-buy-${item.id}`}
                      disabled={disabled}
                      onClick={() => {
                        onBuy(item.id);
                        setFeedback(`Zrealizowano zakup: ${item.name} (${finalPrice} K)`);
                      }}
                      className={`w-full py-2 touch:min-h-[44px] text-xs font-mono uppercase tracking-wider transition-colors ${
                        disabled
                          ? 'bg-slate-800/80 text-slate-500 cursor-not-allowed'
                          : 'bg-[#1a2737] hover:bg-[#23354b] border border-slate-600 text-slate-100 cursor-pointer'
                      }`}
                    >
                      {alreadyOwned
                        ? t('Zainstalowano')
                        : alreadyCured
                          ? item.id === 'elektrolity'
                            ? t('HEP pełny')
                            : t('Żołądek stabilny')
                          : canAfford
                            ? item.id === 'organic_potato' && ownedPotatoes > 0
                              ? t('Kup kolejnego ({0} K · masz ×{1})', finalPrice, ownedPotatoes)
                              : t('Kup ({0} K)', finalPrice)
                            : t('Za mało kredytów')}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
