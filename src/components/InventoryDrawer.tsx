import { useState } from 'react';
import {
  ARCHETYPES,
  CORE_STATS_META,
  getHepPercent,
  CORE_STATS_ORDER,
  getStatCap,
  getXpProgress,
  getXpRank,
} from '../game/rules';
import type { CoreStatKey, GameState } from '../game/types';
import { getLocale, t } from '../i18n';

interface InventoryDrawerProps {
  state: GameState;
  onSpendSkillPoint: (stat: CoreStatKey) => void;
  onConsumeCyberMilk: () => void;
  onChargeKartofelBank: () => void;
  onClose: () => void;
}

export function InventoryDrawer({
  state,
  onSpendSkillPoint,
  onConsumeCyberMilk,
  onChargeKartofelBank,
  onClose,
}: InventoryDrawerProps) {
  const [tab, setTab] = useState<'stats' | 'items' | 'journal'>('stats');
  const [upgradeNote, setUpgradeNote] = useState<string | null>(null);
  const [brokenIcons, setBrokenIcons] = useState<Record<string, boolean>>({});

  const archetypeLabel =
    ARCHETYPES.find((a) => a.id === state.archetypeId)?.name ?? 'Własny profil';
  const sigMeta = CORE_STATS_META[state.signatureStat];
  const xpProgress = getXpProgress(state.xp);
  const xpRank = getXpRank(state.xp, xpProgress.level);
  const hepPercent = getHepPercent(state.act, state.flags);

  const worldEvents: { label: string; status: string; accent: string }[] = [];
  if (state.flags.ventStashLooted) {
    worldEvents.push({
      label: 'Kratka w Kapsule',
      status: 'Skrytka otwarta i opróżniona',
      accent: 'text-emerald-400',
    });
  } else if (state.flags.ventStashDiscovered) {
    worldEvents.push({
      label: 'Kratka w Kapsule',
      status: 'Zauważono ukrytą kasetkę',
      accent: 'text-amber-300',
    });
  }
  if (state.flags.terminalOverclocked) {
    worldEvents.push({
      label: 'Terminal Kapsuły',
      status: 'Podkręcony (-15% na Neo-Vinted)',
      accent: 'text-[#38bdf8]',
    });
  }
  if (state.flags.vendingState !== 'intact') {
    const mapLabel =
      state.flags.vendingState === 'hacked_free'
        ? 'Tryb FREE MODE (zielone diody)'
        : state.flags.vendingState === 'smashed'
          ? 'Rozbity i iskrzący'
          : 'Alarm bezpieczeństwa aktywny';
    worldEvents.push({
      label: 'Automat z Nuggetsami',
      status: mapLabel,
      accent: state.flags.vendingState === 'hacked_free' ? 'text-emerald-400' : 'text-amber-400',
    });
  }
  if (state.flags.neighborState !== 'meditating') {
    const mapLabel =
      state.flags.neighborState === 'awakened'
        ? 'Obudzony (odłożył słuchawki, oddał hasło)'
        : state.flags.neighborState === 'reprogrammed'
          ? 'Przeprogramowany strumień audio (cyjan)'
          : 'Uciekł z korytarza (zostawił notatkę)';
    worldEvents.push({
      label: 'Sąsiad z 4B',
      status: mapLabel,
      accent: state.flags.neighborState === 'fled' ? 'text-rose-400' : 'text-[#38bdf8]',
    });
  }
  if (state.flags.minerDiscovered) {
    const mapLabel =
      state.flags.minerState === 'cut'
        ? 'Odłączona od prądu (-10 ms PING)'
        : state.flags.minerState === 'hijacked'
          ? 'Przekierowana na portfel Fagatki'
          : 'Zlokalizowana (pracuje w kącie piwnicy)';
    worldEvents.push({
      label: 'Lewe Koparki Flagera',
      status: mapLabel,
      accent: 'text-amber-300',
    });
  }
  if (state.flags.kondzioExposed || state.flags.kondzioSniffed) {
    worldEvents.push({
      label: 'Hologram Kondzia',
      status: state.flags.kondzioExposed
        ? 'Zdemaskowane kłamstwo (dźwignia w Akcie II)'
        : 'Podpięty sniffer pakietów',
      accent: 'text-violet-300',
    });
  }
  if (state.flags.serverCooled) {
    worldEvents.push({
      label: 'Serwerownia Poziomu -2',
      status: 'Awaryjne chłodzenie azotem aktywne',
      accent: 'text-cyan-300',
    });
  }
  if (
    state.flags.shedQuestStarted ||
    state.flags.shedDoorOpen ||
    state.flags.cyberMilkObtained ||
    state.flags.cyberMilkDrunk
  ) {
    const goatStatus = state.flags.cyberMilkDrunk
      ? 'Cyber-Mleko wypite (układ biologiczny zresetowany)'
      : state.flags.cyberMilkObtained
        ? 'Cyber-Mleko w ekwipunku (gotowe do wypicia)'
        : state.flags.goatState === 'hacked'
          ? 'DRM obejście aktywne (zielona dioda)'
          : state.flags.goatState === 'calmed'
            ? 'Uspokojona przekąską (optyka bursztynowa)'
            : state.flags.shedDoorOpen
              ? 'Szopa otwarta (Cyber-Koza: blokada DRM)'
              : 'Szopa przy ulicy zlokalizowana';
    worldEvents.push({
      label: 'Szopa i Cyber-Koza („Biały Szum”)',
      status: goatStatus,
      accent: state.flags.cyberMilkDrunk
        ? 'text-emerald-400'
        : state.flags.cyberMilkObtained
          ? 'text-cyan-300'
          : 'text-amber-300',
    });
  }
  if (
    state.flags.kartofelQuestStarted ||
    state.flags.kartofelFound ||
    state.flags.kartofelCharged ||
    state.flags.paulinaCrateOpened
  ) {
    const kartofelStatus = state.flags.kartofelCharged
      ? 'Naładowany 100% (gotowy do cichego hakowania / Powerbanku [Q])'
      : state.flags.kartofelQuestCompleted
        ? 'Rozładowany (0% — doładuj kolejnym Organicznym Ziemniakiem)'
        : state.flags.paulinaCrateOpened
          ? 'Skrzynka Pauliny otwarta · połącz ziemniaka z Kartofel-Bankiem'
          : state.flags.kartofelFound
            ? 'Prototyp znaleziony (0% — szukaj Organicznego Ziemniaka)'
            : 'Trop hydroponiki aktywny';
    worldEvents.push({
      label: 'Kartofel-Bank („Ziemniak bez adresu MAC”)',
      status: kartofelStatus,
      accent: state.flags.kartofelCharged
        ? 'text-emerald-400'
        : state.flags.kartofelQuestCompleted
          ? 'text-cyan-300'
          : 'text-amber-300',
    });
  }

  const hasEmptyKartofel = state.inventory.some(
    (i) => i.id === 'kartofel_bank_empty' && i.quantity > 0
  );
  const hasOrganicPotato = state.inventory.some(
    (i) => i.id === 'organic_potato' && i.quantity > 0
  );

  return (
    <div
      role="dialog"
      data-testid="inventory-drawer"
      aria-label={t('Karta Postaci, Ekwipunek i Dziennik')}
      className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4 touch:p-0"
    >
      <div
        className="w-full max-w-3xl bg-[#0b1016] border border-slate-700 shadow-2xl p-5 sm:p-6 max-h-[90vh] flex flex-col touch:h-full touch:max-h-none touch:max-w-none touch:border-0 touch:p-3 touch:pt-[max(0.75rem,env(safe-area-inset-top))] touch:pb-[max(0.75rem,env(safe-area-inset-bottom))] touch:pl-[max(0.75rem,env(safe-area-inset-left))] touch:pr-[max(0.75rem,env(safe-area-inset-right))]"
      >
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800 touch:pb-2 phone-land:pb-1.5">
          <div className="min-w-0">
            <div className="text-xs font-mono text-[#38bdf8] truncate touch:text-[11px] phone-land:hidden">
              {t('IMPLANT FAGATKI')} <span aria-hidden="true">·</span> {t('AKT')} {state.act}{' '}
              <span aria-hidden="true">·</span> {t(archetypeLabel).toUpperCase()}
            </div>
            <h2 className="font-display font-bold text-3xl text-white tracking-wide touch:text-xl touch:leading-tight">
              <span className="touch:hidden">{t('KARTA POSTACI I ARCHIWUM')}</span>
              <span className="hidden touch:inline">{t('IMPLANT · ARCHIWUM')}</span>
              <span className="hidden phone-land:inline text-xs font-mono font-normal text-[#38bdf8] tracking-normal ml-2">
                {t('AKT')} {state.act} · {t(archetypeLabel).toUpperCase()}
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Zamknij kartę postaci')}
            className="px-3.5 py-2 bg-[#161e29] hover:bg-[#202c3c] border border-slate-700 text-xs font-mono text-slate-200 cursor-pointer shrink-0 touch:w-11 touch:h-11 touch:p-0 touch:flex touch:items-center touch:justify-center touch:text-lg"
          >
            <span className="touch:hidden">{t('Zamknij [I]')}</span>
            <span className="hidden touch:inline" aria-hidden="true">✕</span>
          </button>
        </div>

        {/* Segmented tabs: short labels + count pills on phones, 44px touch targets */}
        <div
          role="tablist"
          className="flex items-center gap-1 p-1 bg-[#080c11] border border-slate-800 mt-4 touch:mt-2"
        >
          {(
            [
              { id: 'stats', long: 'Karta Postaci', short: 'Postać', count: state.skillPoints, accent: true },
              { id: 'items', long: 'Ekwipunek', short: 'Ekwipunek', count: state.inventory.length, accent: false },
              { id: 'journal', long: 'Dziennik', short: 'Dziennik', count: state.journal.length, accent: false },
            ] as const
          ).map((tb) => (
            <button
              key={tb.id}
              type="button"
              role="tab"
              aria-selected={tab === tb.id}
              onClick={() => setTab(tb.id)}
              className={`flex-1 min-w-0 py-2 px-1 text-xs font-mono uppercase cursor-pointer transition-colors flex items-center justify-center gap-1.5 touch:min-h-[44px] phone-land:min-h-[38px] phone-land:py-1 ${
                tab === tb.id
                  ? 'bg-[#192638] text-[#38bdf8] font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="truncate touch:hidden">{t(tb.long)}</span>
              <span className="truncate hidden touch:inline">{t(tb.short)}</span>
              {(tb.count > 0 || !tb.accent) && (
                <span
                  className={`shrink-0 px-1.5 min-w-[1.25rem] text-[10px] leading-4 tabular-nums border ${
                    tb.accent
                      ? 'bg-amber-500/20 border-amber-400/80 text-amber-300'
                      : 'bg-[#0e1520] border-slate-700 text-slate-300'
                  }`}
                >
                  {tb.accent ? `+${tb.count}` : tb.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="mt-4 overflow-y-auto overscroll-contain flex-1 min-h-0 pr-1 touch:mt-2 touch:pr-0">
          {tab === 'stats' && (
            <div className="space-y-4">
              {/* XP, Skill Points & resources header */}
              <div className="p-3.5 bg-[#0e1520] border border-slate-700/80 space-y-3 touch:p-3 touch:space-y-2.5 phone-land:space-y-0 phone-land:grid phone-land:grid-cols-2 phone-land:gap-3 phone-land:items-center phone-land:p-2.5">
                <div className="space-y-3 touch:space-y-2 phone-land:space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 text-xs font-mono">
                    <div className="text-slate-200 font-semibold leading-snug">
                      {t('POZIOM')} {xpProgress.level} · <span className="text-[#38bdf8]">{t(xpRank.title)}</span>
                    </div>
                    <div className="text-slate-400 leading-snug">
                      {t('SYGNATURA:')} <span style={{ color: sigMeta.colorHex }}>{t(sigMeta.label)}</span>
                    </div>
                  </div>
                  <div
                    className={`text-right font-mono shrink-0 px-2.5 py-1 border ${
                      state.skillPoints > 0
                        ? 'border-amber-400/80 bg-amber-500/10'
                        : 'border-slate-800 bg-transparent'
                    }`}
                  >
                    <div className="text-[10px] text-slate-400 leading-tight">{t('PUNKTY ROZWOJU')}</div>
                    <div
                      data-testid="drawer-skill-points"
                      className={`text-xl font-bold tabular-nums leading-tight ${
                        state.skillPoints > 0 ? 'text-amber-400' : 'text-slate-400'
                      }`}
                    >
                      {state.skillPoints}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-mono mb-1">
                    <span className="text-slate-500">XP</span>
                    <span data-testid="drawer-xp-readout" className="text-slate-400 tabular-nums">
                      {xpProgress.xpInLevel} / {xpProgress.xpForNextLevel} {t('XP (Łącznie')} {xpProgress.totalXp})
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[#070b10] border border-slate-800 overflow-hidden">
                    <div
                      className="h-full w-full origin-left bg-[#38bdf8] transition-transform duration-200 motion-reduce:transition-none"
                      style={{ transform: `scaleX(${xpProgress.progressPercent / 100})` }}
                    />
                  </div>
                </div>
                </div>

                <div className="grid grid-cols-4 gap-1.5 font-mono">
                  {[
                    { label: 'PING', value: `${state.stats.ping} ms`, color: state.stats.ping >= 120 ? '#f87171' : '#38bdf8' },
                    { label: 'KREDYTY', value: `${state.stats.kredyty.toLocaleString(getLocale())} K`, color: '#fbbf24' },
                    { label: 'AUTONOMIA', value: String(state.stats.autonomia), color: '#34d399' },
                    { label: 'HEP', value: `${hepPercent}%`, color: hepPercent < 60 ? '#f87171' : '#a5f3fc' },
                  ].map((r) => (
                    <div key={r.label} className="px-2 py-1.5 bg-[#0a1018] border border-slate-800 min-w-0">
                      <div className="text-[9px] text-slate-500 tracking-wider truncate">{t(r.label)}</div>
                      <div className="text-sm font-bold tabular-nums truncate" style={{ color: r.color }}>
                        {t(r.value)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {upgradeNote && (
                <div className="px-3.5 py-2 bg-[#101c26] border border-[#38bdf8]/60 text-xs font-mono text-[#7dd3fc]">
                  {t(upgradeNote)}
                </div>
              )}

              {/* 5 Core Stats with Upgrade Controls */}
              <div className="space-y-2.5 phone-land:space-y-0 phone-land:grid phone-land:grid-cols-2 phone-land:gap-2">
                {CORE_STATS_ORDER.map((key) => {
                  const meta = CORE_STATS_META[key];
                  const val = state.stats[key];
                  const cap = getStatCap(key, state.signatureStat);
                  const canUpgrade = state.skillPoints > 0 && val < cap;
                  const lockedWhites = Object.keys(state.failedWhiteChecks).filter((id) =>
                    id.startsWith(`${key}:`)
                  ).length;

                  return (
                    <div
                      key={key}
                      className="p-3.5 bg-[#10161f] border border-slate-800 space-y-2 touch:p-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2">
                            <span
                              className="font-display font-bold text-lg tracking-wide"
                              style={{ color: meta.colorHex }}
                            >
                              {t(meta.label)}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">
                              {t(meta.domain)}
                              {state.signatureStat === key ? t(' · SYGNATURA') : ''}
                            </span>
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5 touch:text-[11px] touch:leading-snug">
                            {t(meta.description)}
                          </div>
                          {lockedWhites > 0 && (
                            <div className="text-[11px] font-mono text-amber-400 mt-1">
                              {t('Podniesienie tej cechy odblokuje')} {lockedWhites} {t('nieudany Biały Test.')}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div
                            className="font-mono text-xl font-bold tabular-nums"
                            style={{ color: meta.colorHex }}
                          >
                            {val}
                            <span className="text-xs text-slate-500">/{cap}</span>
                          </div>
                          <button
                            type="button"
                            data-testid={`upgrade-stat-${key}`}
                            disabled={!canUpgrade}
                            onClick={() => {
                              onSpendSkillPoint(key);
                              setUpgradeNote(
                                `Zwiększono ${meta.label} do ${val + 1}${
                                  lockedWhites > 0 ? ' · Odblokowano zablokowane Białe Testy!' : ''
                                }`
                              );
                            }}
                            aria-label={t('Podnieś {0} o 1', meta.label)}
                            className={`px-3 py-1.5 text-xs font-mono uppercase border transition-colors touch:w-11 touch:h-11 touch:p-0 touch:text-sm ${
                              canUpgrade
                                ? 'bg-amber-500/20 hover:bg-amber-500/35 border-amber-400 text-amber-300 cursor-pointer'
                                : 'bg-[#0b1016] border-slate-800 text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            +1
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-6 gap-1.5" aria-hidden="true">
                        {[1, 2, 3, 4, 5, 6].map((slot) => (
                          <div
                            key={slot}
                            className="h-1.5"
                            style={{
                              backgroundColor:
                                slot <= val
                                  ? meta.colorHex
                                  : slot > cap
                                    ? '#0a0f16'
                                    : '#1e293b',
                              opacity: slot <= val ? 0.9 : 0.4,
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Local World Consequences */}
              {worldEvents.length > 0 && (
                <div className="p-3.5 bg-[#0d131b] border border-slate-800">
                  <div className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-2">
                    {t('STAN CYBERBLOKU 4')}
                    <span className="touch:hidden"> {t('(LOKALNE KONSEKWENCJE 3D)')}</span>
                  </div>
                  <div className="space-y-1.5">
                    {worldEvents.map((ev) => (
                      <div
                        key={ev.label}
                        className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0 text-xs font-mono touch:flex-col touch:items-start"
                      >
                        <span className="text-slate-300">{t(ev.label)}</span>
                        <span className={ev.accent}>{t(ev.status)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'items' && (
            <div className="space-y-2.5 phone-land:space-y-0 phone-land:grid phone-land:grid-cols-2 phone-land:gap-2">
              {state.inventory.length === 0 ? (
                <p className="text-sm text-slate-400">{t('Brak przedmiotów w ekwipunku.')}</p>
              ) : (
                state.inventory.map((item) => {
                  const canChargeHere =
                    (item.id === 'kartofel_bank_empty' || item.id === 'organic_potato') &&
                    hasEmptyKartofel &&
                    hasOrganicPotato;

                  return (
                    <div
                      key={item.id}
                      data-testid={`inventory-item-${item.id}`}
                      className="p-3.5 bg-[#10161f] border border-slate-800 flex items-center justify-between gap-3 touch:p-3"
                    >
                      {item.icon && (
                        <div className="w-14 h-14 shrink-0 border border-emerald-500/70 bg-[#0b1016] overflow-hidden flex items-center justify-center">
                          {!brokenIcons[item.id] ? (
                            <img
                              src={item.icon}
                              alt={t(item.name)}
                              data-testid={`item-icon-${item.id}`}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenIcons((prev) => ({ ...prev, [item.id]: true }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <svg viewBox="0 0 48 48" className="w-10 h-10" aria-hidden="true">
                              <ellipse cx="26" cy="29" rx="14" ry="10" fill="#a67c52" stroke="#d97706" strokeWidth="1.5" />
                              <rect x="8" y="10" width="16" height="10" fill="#1e293b" stroke="#22c55e" strokeWidth="1.5" />
                              <line x1="20" y1="20" x2="23" y2="25" stroke="#d97706" strokeWidth="2" />
                              <line x1="14" y1="20" x2="18" y2="26" stroke="#cbd5e1" strokeWidth="2" />
                              <circle cx="12" cy="15" r="2" fill="#22c55e" />
                            </svg>
                          )}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-slate-100">{t(item.name)}</div>
                        <div className="text-xs text-slate-400 mt-0.5">{t(item.description)}</div>
                        {item.id === 'kartofel_bank_charged' && (
                          <div className="text-[11px] font-mono text-emerald-400 mt-1">
                            {t('ZASILANIE ORGANICZNE 100% · Ciche hakowanie 2k6 (SKRYPTY/LUTOWNICA) lub Powerbank [Q] w walce z bossem')}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {item.id === 'cyber_milk' && item.quantity > 0 && (
                          <button
                            type="button"
                            data-testid="use-cyber-milk-btn"
                            onClick={onConsumeCyberMilk}
                            className="min-h-[40px] px-3.5 py-2 bg-[#0c273b] hover:bg-[#133b57] border border-[#38bdf8] text-xs font-mono font-semibold text-[#7dd3fc] uppercase tracking-wider cursor-pointer transition-colors"
                          >
                            {t('Wypij')}
                          </button>
                        )}
                        {canChargeHere && (
                          <button
                            type="button"
                            data-testid={
                              item.id === 'kartofel_bank_empty'
                                ? 'charge-kartofel-btn'
                                : 'charge-kartofel-potato-btn'
                            }
                            onClick={onChargeKartofelBank}
                            className="min-h-[40px] px-3.5 py-2 bg-emerald-950/80 hover:bg-emerald-900/80 border border-emerald-400 text-xs font-mono font-semibold text-emerald-200 uppercase tracking-wider cursor-pointer transition-colors"
                          >
                            {t('Naładuj ziemniakiem')}
                          </button>
                        )}
                        <span className="font-mono text-xs text-amber-400 tabular-nums">
                          ×{item.quantity}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'journal' && (
            <div className="space-y-2.5 phone-land:space-y-0 phone-land:grid phone-land:grid-cols-2 phone-land:gap-2">
              {state.journal.map((entry) => (
                <div key={entry.id} className="p-3.5 bg-[#10161f] border border-slate-800">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-slate-400">
                    <span className="text-[#38bdf8] font-semibold">{t(entry.title)}</span>
                    <span>{t('AKT')} {entry.act}</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{t(entry.body)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
