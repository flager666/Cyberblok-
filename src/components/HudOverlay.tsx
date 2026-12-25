import {
  BRIGHTNESS_MAX,
  BRIGHTNESS_MIN,
  getBrightness,
  getConversationShots,
  setBrightness,
  setConversationShots,
  subscribeBrightness,
  subscribeConversationShots,
} from '../game/display';
import { useEffect, useState } from 'react';
import { useGamepadStatus } from '../game/gamepad';
import { MAPS } from '../game/maps';
import {
  CORE_STATS_META,
  CORE_STATS_ORDER,
  getCurrentObjective,
  getHepPercent,
  getXpProgress,
  isJulkizacjaActive,
} from '../game/rules';
import type { GameState } from '../game/types';
import { getLocale, t } from '../i18n';
import { LanguageSwitch } from './LanguageSwitch';

interface HudOverlayProps {
  state: GameState;
  touchControlsEnabled: boolean;
  narratorEnabled: boolean;
  onToggleTouchControls: () => void;
  onToggleNarrator: () => void;
  onToggleInventory: () => void;
  onOpenSaveSlots: () => void;
  onOpenDriveModels: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
}

/** AUTONOMIA grows by +1/+2 per decision; a thorough run ends around 10. */
const AUTONOMIA_BAR_MAX = 10;

const ACT_TITLES: Record<number, string> = {
  1: 'AKT I · STAN UMYSŁU',
  2: 'AKT II · NIEPROSZONY GOŚĆ',
  3: 'AKT III · PIONIZACJA',
  4: 'AKT IV · PROTOKÓŁ WITEK',
  5: 'AKT V · NOWY RDZEŃ',
};

export function HudOverlay({
  state,
  touchControlsEnabled,
  narratorEnabled,
  onToggleTouchControls,
  onToggleNarrator,
  onToggleInventory,
  onOpenSaveSlots,
  onOpenDriveModels,
  onToggleMute,
  onPause,
  onRestart,
}: HudOverlayProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [objectiveExpanded, setObjectiveExpanded] = useState(false);
  const [brightness, setBrightnessState] = useState(getBrightness);
  useEffect(() => subscribeBrightness(setBrightnessState), []);
  const [shotsOn, setShotsOn] = useState(getConversationShots);
  useEffect(() => subscribeConversationShots(setShotsOn), []);
  const gamepad = useGamepadStatus();
  const objective =
    state.mode === 'cyberspace'
      ? 'Przebij się przez 3 sektory (WASD / Pad Analog + Spacja/A + X/B Bomba) i zniszcz WITEK-OMEGA'
      : getCurrentObjective(state.act, state.mapId, state.flags);
  const mapDef = MAPS[state.mapId];
  // On touch the compact objective card would sit under dialogues and full-screen modals.
  const touchHudHidden = Boolean(state.activeDialogueId || state.activeModal);
  // The header already names the place, so the collapsed card shows only the task after „Miejsce — …”.
  // The English lines use „Place: …” instead.
  const objectiveText = t(objective);
  const objectiveTask = objective.includes(' — ')
    ? objectiveText.replace(/^.*?(?: — |: )/, '')
    : objectiveText;
  const julkizacja = isJulkizacjaActive(state.stats, state.flags);
  const hepPercent = getHepPercent(state.act, state.flags);
  const xpProgress = getXpProgress(state.xp);
  const statusFloorLabel =
    state.mapId === 'street'
      ? 'Level 0'
      : state.mapId === 'alley'
        ? 'Level 0 · Zaułek'
        : state.mapId === 'shed'
          ? 'Level 0 · Szopa'
          : state.mapId === 'server_room' ||
              state.mapId === 'basement' ||
              state.mapId === 'danek_den'
            ? 'Level -2'
            : 'Level -1';

  return (
    <div
      data-hud-root
      className={`fixed inset-0 ${mobileMenuOpen ? 'z-40' : 'z-20'} pointer-events-none flex flex-col justify-between md:p-4`}
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.625rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.625rem, env(safe-area-inset-right))',
      }}
    >
      {/* Open menu sits above the touch controls; tapping outside it closes it */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          data-testid="hud-menu-backdrop"
          className="fixed inset-0 pointer-events-auto bg-black/25"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}
      {/* Top Perimeter HUD: compact smartphone header + full desktop corner clusters */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Act, Location & Live Objective */}
        <div
          data-testid="hud-objective-card"
          onClick={() => setObjectiveExpanded((prev) => !prev)}
          className={`pointer-events-auto ${
            touchControlsEnabled
              ? touchHudHidden
                ? 'hidden'
                : 'block max-w-[min(28rem,calc(100vw-7.5rem))] phone-land:max-w-[44vw]'
              : 'hidden md:block max-w-md'
          } flex-1 min-w-0 bg-[#0b0f15]/90 border border-slate-700/80 px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 shadow-lg cursor-pointer md:cursor-default`}
        >
          <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] font-mono text-[#38bdf8] tracking-wider truncate">
            <span className="shrink-0">{t(ACT_TITLES[state.act])}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-300 truncate">
              {state.mode === 'cyberspace' ? t('CYBERPRZESTRZEŃ · RDZEŃ') : t(mapDef.title)}
            </span>
            {gamepad.connected && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span
                  data-testid="gamepad-status-badge"
                  className="text-emerald-400 font-bold shrink-0"
                  title={t('Podłączony kontroler: {0}', gamepad.shortName)}
                >
                  PAD: {gamepad.shortName}
                </span>
              </>
            )}
          </div>
          <div
            data-testid="hud-objective-text"
            className={`text-[11px] sm:text-sm font-medium text-slate-100 mt-0.5 leading-snug ${
              objectiveExpanded
                ? ''
                : touchControlsEnabled
                  ? 'line-clamp-1'
                  : 'line-clamp-2 md:line-clamp-none'
            }`}
          >
            {touchControlsEnabled && !objectiveExpanded ? objectiveTask : objectiveText}
          </div>
          <div className={`mt-1 flex ${touchControlsEnabled ? '' : 'md:hidden'} items-center flex-wrap gap-x-2 gap-y-0.5 text-[10px] font-mono tabular-nums`}>
            <span className="text-[#38bdf8] font-semibold">{t('POZ')} {xpProgress.level}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-amber-400 font-semibold">
              {state.stats.kredyty.toLocaleString(getLocale())} K
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span
              className={`font-semibold ${
                hepPercent > 100
                  ? 'text-fuchsia-300'
                  : state.flags.melciSlapped || state.flags.hepDamage > 0
                    ? 'text-rose-400'
                    : 'text-cyan-300'
              }`}
            >
              HEP {hepPercent}%
            </span>
            {objectiveExpanded && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                {CORE_STATS_ORDER.map((k) => (
                  <span key={k} style={{ color: CORE_STATS_META[k].colorHex }}>
                    {t(CORE_STATS_META[k].short)} {state.stats[k]}
                  </span>
                ))}
              </>
            )}
          </div>
          {/* Mobile hairline XP bar integrated inside Top-Left card */}
          <div
            data-testid="hud-xp-bar-mobile"
            className={`mt-1 ${touchControlsEnabled ? '' : 'md:hidden'}`}
            title={t('Poziom {0}: {1} / {2} XP', xpProgress.level, xpProgress.xpInLevel, xpProgress.xpForNextLevel)}
          >
            <div className="h-1 w-full bg-slate-900 overflow-hidden">
              <div
                className="h-full w-full origin-left bg-[#38bdf8] transition-transform duration-200 motion-reduce:transition-none"
                style={{ transform: `scaleX(${xpProgress.progressPercent / 100})` }}
              />
            </div>
          </div>
          {(state.flags.nuggetsyDebuff ||
            julkizacja ||
            state.flags.pionizedFlager ||
            state.flags.serverCooled ||
            state.flags.biologicalReset ||
            state.flags.melciSlapped ||
            state.flags.hepDamage > 0) && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] sm:text-[11px] font-mono">
              {state.flags.nuggetsyDebuff && (
                <span className="text-amber-400">
                  <span className="md:hidden">{t('NUGGETSY (-20%)')}</span>
                  <span className="hidden md:inline">{t('DEBUFF: Przydziałowe Nuggetsy (-20% ruchu)')}</span>
                </span>
              )}
              {julkizacja && (
                <span className="text-red-400">
                  <span className="md:hidden">{t('JULKIZACJA')}</span>
                  <span className="hidden md:inline">{t('DEBUFF: Julkizacja')}</span>
                </span>
              )}
              {state.flags.hepDamage > 0 && (
                <span data-testid="debuff-hep-damage" className="text-sky-300">
                  <span className="md:hidden">-{state.flags.hepDamage}% HEP</span>
                  <span className="hidden md:inline">{t('URAZ / PORAŻENIE (-')}{state.flags.hepDamage}% HEP)</span>
                </span>
              )}
              {state.flags.biologicalReset && (
                <span data-testid="perk-biological-reset" className="text-fuchsia-300">
                  <span className="md:hidden">{t('RESET BIO (+15%)')}</span>
                  <span className="hidden md:inline">{t('PERK: Reset Biologiczny (+15% HEP · +1 Tarcza)')}</span>
                </span>
              )}
              {state.flags.melciSlapped && !state.flags.biologicalReset && (
                <span data-testid="debuff-melci-slap" className="text-rose-400">
                  <span className="md:hidden">{t('LIŚĆ (-15% HEP)')}</span>
                  <span className="hidden md:inline">{t('TRAUMA: Liść pod latarnią (-15% HEP)')}</span>
                </span>
              )}
              {state.flags.pionizedFlager && (
                <span className="text-emerald-400">
                  <span className="md:hidden">{t('PIONIZACJA')}</span>
                  <span className="hidden md:inline">{t('PERK: Uczeń Przerósł Mistrza')}</span>
                </span>
              )}
              {state.flags.serverCooled && (
                <span className="text-cyan-300">
                  <span className="md:hidden">{t('KRIO-SERWER')}</span>
                  <span className="hidden md:inline">{t('SERWER: Krio-Chłodzenie')}</span>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: Core 5 RPG Stats + Credits/Ping + Compact XP Strip + Utility Buttons */}
        <div className="pointer-events-auto shrink-0 ml-auto flex flex-col items-end gap-1.5 relative">
          <div className="flex items-start gap-1.5 sm:gap-2">
            <div className={`bg-[#0b0f15]/92 border border-slate-700/80 px-3 py-2 shadow-lg ${touchControlsEnabled ? 'hidden' : 'hidden md:flex'} flex-col gap-1.5`}>
              <div className="flex items-center gap-3.5">
                <div>
                  <div className="text-[10px] font-mono text-slate-400 tracking-wider">
                    {t('POZ')} {xpProgress.level} {t('· KREDYTY')}
                  </div>
                  <div className="font-display font-bold text-2xl leading-none text-amber-400 tabular-nums">
                    {state.stats.kredyty.toLocaleString(getLocale())} K
                  </div>
                </div>
                <div className="h-7 w-px bg-slate-800" aria-hidden="true" />
                <div className="grid grid-cols-6 gap-2.5 text-center">
                  {CORE_STATS_ORDER.map((k) => {
                    const meta = CORE_STATS_META[k];
                    const isLowAnty = k === 'antyJulek' && julkizacja;
                    return (
                      <div key={k} title={`${t(meta.label)} (${t(meta.domain)})`}>
                        <div className="text-[10px] font-mono" style={{ color: meta.colorHex }}>
                          {t(meta.short)}
                        </div>
                        <div
                          className={`font-mono text-sm font-semibold tabular-nums ${
                            isLowAnty ? 'text-red-400' : 'text-slate-100'
                          }`}
                        >
                          {state.stats[k]}
                        </div>
                      </div>
                    );
                  })}
                  <div>
                    <div className="text-[10px] font-mono text-slate-400">PING</div>
                    <div
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        state.stats.ping <= 25 ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {state.stats.ping}ms
                    </div>
                  </div>
                </div>
              </div>
              {/* Slim desktop XP progress bar integrated inside stat card */}
              <div
                data-testid="hud-xp-bar"
                className="flex items-center gap-2.5 pt-1 border-t border-slate-800/80"
              >
                <span className="text-[10px] font-mono text-[#38bdf8] tabular-nums whitespace-nowrap">
                  XP {xpProgress.xpInLevel}/{xpProgress.xpForNextLevel}
                </span>
                <div className="flex-1 h-1.5 bg-slate-900 border border-slate-800 overflow-hidden">
                  <div
                    className="h-full w-full origin-left bg-[#38bdf8] transition-transform duration-200 motion-reduce:transition-none"
                    style={{ transform: `scaleX(${xpProgress.progressPercent / 100})` }}
                  />
                </div>
                <span className="text-[10px] font-mono text-slate-400 tabular-nums whitespace-nowrap">
                  {t('POZ')} {xpProgress.level + 1}
                </span>
              </div>
            </div>

          {state.skillPoints > 0 && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-skillpoints-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleInventory();
              }}
              className={`${touchControlsEnabled ? 'hidden' : 'hidden md:block'} h-9 sm:h-10 px-2 sm:px-2.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400 text-amber-300 font-mono text-[11px] sm:text-xs font-bold tabular-nums cursor-pointer whitespace-nowrap`}
            >
              +{state.skillPoints} {t('PKT')}
            </button>
          )}

          {/* Smartphone Compact Toolbar (< md): Inventory, Pause, and Collapsible Menu */}
          <div className={`${touchControlsEnabled ? 'flex' : 'flex md:hidden'} items-center gap-1.5`}>
            {touchControlsEnabled && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-inventory-btn-touch"
                aria-label={t('Ekwipunek, karta postaci i dziennik')}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setMobileMenuOpen(false);
                  onToggleInventory();
                }}
                className="relative w-[44px] h-[44px] bg-[#0b0f15]/92 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="4" y="7" width="16" height="13" rx="1.5" />
                  <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M4 12h16" />
                </svg>
                {state.skillPoints > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-amber-400 text-[#0b0f15] text-[10px] font-mono font-bold leading-[18px] text-center">
                    +{state.skillPoints}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-mobile-menu-btn"
              aria-expanded={mobileMenuOpen}
              aria-label={t('Więcej opcji HUD')}
              onClick={(e) => {
                e.currentTarget.blur();
                setMobileMenuOpen((prev) => !prev);
              }}
              className={`${touchControlsEnabled ? 'w-[44px] h-[44px]' : 'w-9 h-9'} border flex items-center justify-center cursor-pointer transition-colors ${
                mobileMenuOpen
                  ? 'bg-[#0b2336]/95 border-[#38bdf8] text-[#7dd3fc]'
                  : 'bg-[#0b0f15]/92 border-slate-700 text-slate-200'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                <circle cx="5" cy="12" r="1.8" />
                <circle cx="12" cy="12" r="1.8" />
                <circle cx="19" cy="12" r="1.8" />
              </svg>
            </button>
          </div>

          {/* Desktop / Tablet Full Utility Icon Buttons (>= md) */}
          <div className={`${touchControlsEnabled ? 'hidden' : 'hidden md:flex'} items-center gap-1.5`}>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-touch-toggle-btn"
              aria-pressed={touchControlsEnabled}
              aria-label={
                touchControlsEnabled
                  ? t('Wyłącz sterowanie dotykowe (smartfon)')
                  : t('Włącz sterowanie dotykowe (smartfon)')
              }
              title={
                touchControlsEnabled
                  ? t('Sterowanie dotykowe: WŁĄCZONE (kliknij, aby wyłączyć)')
                  : t('Sterowanie dotykowe: WYŁĄCZONE (kliknij, aby włączyć)')
              }
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleTouchControls();
              }}
              className={`w-10 h-10 border flex items-center justify-center cursor-pointer transition-colors ${
                touchControlsEnabled
                  ? 'bg-[#0b2336]/95 border-[#38bdf8] text-[#7dd3fc] shadow-[0_0_12px_rgba(56,189,248,0.28)]'
                  : 'bg-[#0b0f15]/92 hover:bg-[#17212e] border-slate-700 text-slate-300'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="7" y="3" width="10" height="18" rx="1.5" />
                <circle cx="12" cy="17.5" r="0.9" fill="currentColor" stroke="none" />
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-inventory-btn"
              aria-label={t('Karta Postaci, Ekwipunek i Dziennik [I]')}
              title={t('Karta Postaci, Ekwipunek i Dziennik [I]')}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleInventory();
              }}
              className="w-10 h-10 bg-[#0b0f15]/92 hover:bg-[#17212e] border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="4" y="6" width="16" height="14" />
                <path d="M9 6V4h6v2M9 12h6" />
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-save-slots-btn"
              aria-label={t('Zapisz lub wczytaj grę (F5 Szybki zapis · F9 Wczytaj)')}
              title={t('Zapisz / Wczytaj grę · F5 Szybki zapis · F9 Wczytaj')}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSaveSlots();
              }}
              className="w-10 h-10 bg-[#0b0f15]/92 hover:bg-[#17212e] border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M5 4h11l3 3v13H5V4z" />
                <path d="M8 4v5h7V4" />
                <rect x="8" y="13" width="8" height="7" />
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-drive-models-btn"
              aria-label={t('Modele 3D z Dysku Google (.glb / .gltf)')}
              title={t('Modele 3D z Dysku Google (.glb / .gltf)')}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenDriveModels();
              }}
              className="w-10 h-10 bg-[#0b0f15]/92 hover:bg-[#17212e] border border-[#38bdf8]/70 text-[#7dd3fc] flex items-center justify-center cursor-pointer transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M12 3L4 7.5v9L12 21l8-4.5v-9L12 3z" />
                <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-narrator-toggle-btn"
              aria-pressed={narratorEnabled}
              aria-label={
                narratorEnabled
                  ? t('Wyłącz głos postaci [N]')
                  : t('Włącz głos postaci [N]')
              }
              title={
                narratorEnabled
                  ? t('Głos postaci: WŁĄCZONY [N]')
                  : t('Głos postaci: WYŁĄCZONY [N]')
              }
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleNarrator();
              }}
              className={`w-10 h-10 border flex items-center justify-center cursor-pointer transition-colors ${
                narratorEnabled
                  ? 'bg-[#0b2336]/95 border-[#38bdf8] text-[#7dd3fc] shadow-[0_0_12px_rgba(56,189,248,0.28)]'
                  : 'bg-[#0b0f15]/92 hover:bg-[#17212e] border-slate-700 text-slate-400'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0" />
                <path d="M12 18v3M8.5 21h7" />
                {!narratorEnabled && <path d="M4 4l16 16" />}
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={state.muted ? t('Włącz dźwięk [M]') : t('Wycisz dźwięk [M]')}
              title={state.muted ? t('Włącz dźwięk [M]') : t('Wycisz dźwięk [M]')}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-10 h-10 bg-[#0b0f15]/92 hover:bg-[#17212e] border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
            >
              {state.muted ? (
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M11 5L6 9H3v6h3l5 4V5z" />
                  <path d="M16 9l5 6M21 9l-5 6" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M11 5L6 9H3v6h3l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" />
                </svg>
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={t('Pauza [P]')}
              title={t('Pauza [P]')}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-10 h-10 bg-[#0b0f15]/92 hover:bg-[#17212e] border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="6" y="5" width="4" height="14" />
                <rect x="14" y="5" width="4" height="14" />
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Restart [R]"
              title="Restart [R]"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-10 h-10 bg-[#0b0f15]/92 hover:bg-[#17212e] border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M4 12a8 8 0 1 1 2.3 5.6" />
                <path d="M4 17v-5h5" />
              </svg>
            </button>
          </div>
          </div>

          {/* Collapsible Smartphone Utility Dropdown (< md) */}
          {mobileMenuOpen && (
            <div className={`${touchControlsEnabled ? '' : 'md:hidden'} mt-1 w-60 phone-land:w-[min(30rem,62vw)] phone-land:grid phone-land:grid-cols-2 max-h-[calc(100dvh-5rem)] overflow-y-auto bg-[#0b0f15]/96 border border-slate-700/90 shadow-xl p-1.5 flex flex-col gap-1 text-xs font-mono`}>
              <div className={`${touchControlsEnabled ? 'hidden' : ''} px-2.5 py-1.5 border-b border-slate-800 text-[11px]`}>
                <div className="text-[#38bdf8] truncate">
                  {t(ACT_TITLES[state.act])} · {state.mode === 'cyberspace' ? t('CYBERPRZESTRZEŃ') : t(mapDef.title)}
                </div>
                <div className="text-slate-100 mt-0.5 leading-snug">{t(objective)}</div>
                <div className="mt-1 flex flex-wrap gap-x-2 tabular-nums">
                  <span className="text-[#38bdf8]">{t('POZ')} {xpProgress.level}</span>
                  <span className="text-amber-400">{state.stats.kredyty.toLocaleString(getLocale())} K</span>
                  <span className="text-emerald-400">HEP {hepPercent}%</span>
                  <span className="text-slate-400">XP {xpProgress.xpInLevel}/{xpProgress.xpForNextLevel}</span>
                </div>
              </div>
              <button
                type="button"
                data-testid="hud-inventory-btn-mobile"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onToggleInventory();
                }}
                className="w-full px-2.5 py-2 touch:min-h-[44px] text-left text-slate-200 active:bg-[#17212e] border border-transparent hover:border-slate-700 flex items-center justify-between"
              >
                <span>{t('Ekwipunek / Postać')}</span>
                <span className={state.skillPoints > 0 ? 'text-amber-300' : 'text-slate-500'}>
                  {state.skillPoints > 0 ? t('+{0} PKT', state.skillPoints) : touchControlsEnabled ? '' : 'I'}
                </span>
              </button>
              <div className="px-2.5 py-2 text-slate-200" data-testid="hud-brightness">
                <div className="flex items-center justify-between mb-1">
                  <span>{t('Jasność')}</span>
                  <span className="text-slate-400 tabular-nums">{Math.round(brightness * 100)}%</span>
                </div>
                <input
                  type="range"
                  aria-label={t('Jasność obrazu')}
                  min={BRIGHTNESS_MIN}
                  max={BRIGHTNESS_MAX}
                  step={0.05}
                  value={brightness}
                  onChange={(e) => setBrightness(parseFloat(e.target.value))}
                  className="w-full accent-sky-400"
                />
              </div>
              <button
                type="button"
                data-testid="hud-conversation-shots"
                aria-pressed={shotsOn}
                onClick={() => setConversationShots(!shotsOn)}
                className="w-full px-2.5 py-2 touch:min-h-[44px] text-left text-slate-200 active:bg-[#17212e] border border-transparent hover:border-slate-700 flex items-center justify-between"
              >
                <span>{t('Ujęcia w rozmowach')}</span>
                <span className={shotsOn ? 'text-sky-300' : 'text-slate-500'}>{shotsOn ? t('WŁ') : t('WYŁ')}</span>
              </button>
              <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-slate-200">
                <span>{t('Język')}</span>
                <LanguageSwitch testId="hud-lang" compact />
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onPause();
                }}
                className="w-full px-2.5 py-2 touch:min-h-[44px] text-left text-slate-200 active:bg-[#17212e] border border-transparent hover:border-slate-700 flex items-center justify-between"
              >
                <span>{t('Pauza')}</span>
                {!touchControlsEnabled && <span className="text-slate-500">P</span>}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenSaveSlots();
                }}
                className="w-full px-2.5 py-2 touch:min-h-[44px] text-left text-slate-200 active:bg-[#17212e] border border-transparent hover:border-slate-700 flex items-center justify-between"
              >
                <span>{t('Zapisz / Wczytaj')}</span>
                {!touchControlsEnabled && <span className="text-slate-500">F5</span>}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenDriveModels();
                }}
                className="touch:hidden w-full px-2.5 py-2 touch:min-h-[44px] text-left text-[#7dd3fc] active:bg-[#17212e] border border-transparent hover:border-slate-700 flex items-center justify-between"
              >
                <span>{t('Modele 3D (.glb)')}</span>
                <span className="text-sky-400">3D</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onToggleTouchControls();
                }}
                className="w-full px-2.5 py-2 touch:min-h-[44px] text-left text-slate-200 active:bg-[#17212e] border border-transparent hover:border-slate-700 flex items-center justify-between"
              >
                <span>{t('Sterowanie dotyk.')}</span>
                <span className={touchControlsEnabled ? 'text-emerald-400' : 'text-slate-500'}>
                  {touchControlsEnabled ? t('WŁ') : t('WYŁ')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onToggleNarrator();
                }}
                className="w-full px-2.5 py-2 touch:min-h-[44px] text-left text-slate-200 active:bg-[#17212e] border border-transparent hover:border-slate-700 flex items-center justify-between"
              >
                <span>{t('Głos postaci')}</span>
                <span className={narratorEnabled ? 'text-emerald-400' : 'text-slate-500'}>
                  {narratorEnabled ? t('WŁ') : t('WYŁ')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onToggleMute();
                }}
                className="w-full px-2.5 py-2 touch:min-h-[44px] text-left text-slate-200 active:bg-[#17212e] border border-transparent hover:border-slate-700 flex items-center justify-between"
              >
                <span>{t('Dźwięk')}</span>
                <span className={state.muted ? 'text-rose-400' : 'text-emerald-400'}>
                  {state.muted ? t('CISZA') : t('WŁ')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onRestart();
                }}
                className="w-full px-2.5 py-2 touch:min-h-[44px] text-left text-rose-300 active:bg-[#2a1218] border-t border-slate-800 mt-0.5 pt-2 flex items-center justify-between"
              >
                <span>{t('Restart gry')}</span>
                <span className="text-rose-500">↺</span>
              </button>
            </div>
          )}

          {/* Non-blocking live +XP feedback indicator beneath top-right HUD */}
          {state.lastXpEvent && (
            <div
              key={state.lastXpEvent.id}
              data-testid="hud-xp-popup"
              role="status"
              aria-live="polite"
              className={`pointer-events-none ${touchControlsEnabled ? 'block max-w-[60vw] truncate' : 'hidden md:block'} px-2.5 py-1 sm:px-3 bg-[#09121c]/95 border text-[11px] sm:text-xs font-mono tabular-nums shadow-lg transition-opacity duration-200 motion-reduce:transition-none ${
                state.lastXpEvent.leveledUp
                  ? 'border-amber-400 text-amber-300'
                  : 'border-[#38bdf8]/75 text-[#7dd3fc]'
              }`}
            >
              <span className="font-bold">+{state.lastXpEvent.amount} XP</span>
              <span aria-hidden="true" className="mx-1.5 text-slate-500">·</span>
              <span className="text-slate-200">{t(state.lastXpEvent.label)}</span>
              {state.lastXpEvent.leveledUp && (
                <>
                  <span aria-hidden="true" className="mx-1.5 text-amber-500">·</span>
                  <span className="text-amber-300 font-bold">
                    {t('AWANS POZ')} {state.lastXpEvent.newLevel}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Left Concept Art STATUS Telemetry Box (Desktop / Tablet only so smartphones stay uncluttered) */}
      <div className="flex items-end justify-between gap-3">
        {state.mode === 'physical' && !state.activeDialogueId ? (
          <div
            data-testid="concept-status-box"
            className={`pointer-events-none ${touchControlsEnabled ? 'hidden' : 'hidden md:block'} bg-[#070d14]/92 border border-[#38bdf8]/65 px-3 py-2 w-56 shadow-[0_0_20px_rgba(56,189,248,0.14)]`}
          >
            <div className="flex items-center justify-between border-b border-[#38bdf8]/35 pb-1 mb-1.5">
              <span className="text-[11px] font-mono font-bold tracking-widest text-[#e2e8f0]">
                STATUS
              </span>
              <span className="text-[10px] font-mono text-[#38bdf8]">
                {t(statusFloorLabel)}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              {/* Cyber-Implant / Battery Box Icon from Concept Art */}
              <div className="w-8 h-11 border border-[#38bdf8]/75 bg-[#0b1724] flex flex-col items-center justify-between p-1 shrink-0">
                <div className="w-3.5 h-1 bg-[#38bdf8]" />
                <div className="w-full h-5 border border-[#38bdf8]/50 flex items-center justify-center">
                  <div
                    className={`w-3 h-3 ${
                      state.act === 5 || state.flags.thermalCrisisActive
                        ? 'bg-red-500'
                        : state.flags.biologicalReset
                          ? 'bg-fuchsia-400'
                          : 'bg-[#38bdf8]'
                    }`}
                  />
                </div>
                <div className="w-full h-1 bg-emerald-400" />
              </div>

              {/* 3 Telemetry Progress Bars: HEP, ADP, RCE */}
              <div className="flex-1 space-y-1.5 font-mono text-[10px]">
                <div>
                  <div className="flex justify-between text-cyan-300">
                    <span>HEP</span>
                    <span
                      data-testid="hud-hep-value"
                      className={`tabular-nums ${
                        hepPercent > 100
                          ? 'text-fuchsia-300 font-bold'
                          : state.flags.melciSlapped || state.flags.hepDamage > 0
                            ? 'text-rose-400'
                            : ''
                      }`}
                    >
                      {hepPercent}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 border border-cyan-500/40">
                    <div
                      className={`h-full ${
                        hepPercent > 100
                          ? 'bg-fuchsia-400'
                          : state.flags.melciSlapped || state.flags.hepDamage > 0
                            ? 'bg-rose-500'
                            : 'bg-[#38bdf8]'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.round((hepPercent / 115) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-emerald-300">
                    <span>ADP</span>
                    <span className="tabular-nums">
                      {Math.min(100, Math.round((state.stats.autonomia / AUTONOMIA_BAR_MAX) * 100))}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 border border-emerald-500/40">
                    <div
                      className="h-full bg-emerald-400"
                      style={{
                        width: `${Math.min(100, Math.max(20, Math.round((state.stats.autonomia / AUTONOMIA_BAR_MAX) * 100)))}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-fuchsia-300">
                    <span>RCE</span>
                    <span className="tabular-nums">
                      {Math.min(100, Math.round((state.stats.antyJulek / 15) * 100))}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-900 border border-fuchsia-500/40">
                    <div
                      className="h-full bg-fuchsia-400"
                      style={{
                        width: `${Math.min(100, Math.max(15, Math.round((state.stats.antyJulek / 15) * 100)))}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div />
        )}

        {/* Live Toast Notification (non-blocking, lifted above touch controls on smartphones) */}
        {state.toast && (
          <div
            className={`self-center pointer-events-none max-w-[90vw] ${
              touchControlsEnabled ? 'mb-28 sm:mb-32' : 'mb-2'
            }`}
          >
            <div
              className={`px-3 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs font-mono border shadow-lg text-center ${
                state.toast.tone === 'credit'
                  ? 'bg-[#12160f]/95 border-amber-500/70 text-amber-300'
                  : state.toast.tone === 'rust'
                    ? 'bg-[#1c100b]/95 border-orange-500/80 text-orange-300'
                    : 'bg-[#0b1118]/95 border-[#38bdf8]/70 text-[#7dd3fc]'
              }`}
            >
              {t(state.toast.text)}
            </div>
          </div>
        )}
        <div />
      </div>
    </div>
  );
}
