import { useEffect, useState } from 'react';
import { ASSETS } from '../assets/portraits';
import { useGamepadStatus } from '../game/gamepad';
import { t } from '../i18n';
import { LanguageSwitch } from './LanguageSwitch';

interface TitleScreenProps {
  onStart: () => void;
  hasSavedRun: boolean;
  latestSaveSummary?: string | null;
  modalOpen?: boolean;
  onContinue: () => void;
  onOpenLoadSlots: () => void;
  epilogueUnlocked?: boolean;
  onWatchEpilogue?: () => void;
  /** developer shortcut: loadout picker, then straight into the WITEK-OMEGA fight */
  onDevBossTest?: () => void;
}

export function TitleScreen({
  onStart,
  hasSavedRun,
  latestSaveSummary,
  modalOpen = false,
  onContinue,
  onOpenLoadSlots,
  epilogueUnlocked = false,
  onWatchEpilogue,
  onDevBossTest,
}: TitleScreenProps) {
  const [showControls, setShowControls] = useState(false);
  const [bgFailed, setBgFailed] = useState(false);
  const gamepad = useGamepadStatus();

  useEffect(() => {
    if (modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart, modalOpen]);

  return (
    <section
      aria-label={t('Ekran tytułowy CyberBlok 4')}
      className="relative w-full h-full overflow-hidden bg-[#080a0d] flex flex-col justify-between"
    >
      {/* Full-bleed illustrated key art */}
      {!bgFailed ? (
        <img
          src={ASSETS.titleBg}
          alt={t('Korytarz Poziomu -2 w CyberBloku 4')}
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-90"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_72%_45%,#16242f_0%,#090b0f_65%)]"
        />
      )}

      {/* Measured contrast scrim preserving the dark negative space on the left 45% */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#07090c]/95 via-[#07090c]/75 to-[#07090c]/20"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#07090c]/90 via-transparent to-[#07090c]/40"
      />
      <div aria-hidden="true" className="absolute inset-0 crt-scanlines" />

      {/* Scrolls when a short (landscape) phone screen cannot fit the lockup and the buttons */}
      <div
        className="relative z-10 h-full overflow-y-auto overscroll-contain"
        style={{
          paddingTop: 'env(safe-area-inset-top)',
          paddingBottom: 'env(safe-area-inset-bottom)',
          paddingLeft: 'env(safe-area-inset-left)',
          paddingRight: 'env(safe-area-inset-right)',
        }}
      >
      <div className="min-h-full flex flex-col justify-between gap-6 phone-land:gap-3">
      {/* Top safe margin spacer */}
      <div className="relative z-10 px-8 md:px-14 pt-8 phone-land:px-6 phone-land:pt-4 touch-port:px-6 flex items-center justify-between">
        <div className="text-xs font-mono tracking-widest text-slate-400">
          CYBERBLOK 4 <span aria-hidden="true">·</span> {t('POZIOM -2')} <span aria-hidden="true">·</span> 2031
        </div>
        <div className="flex items-center gap-2">
        {gamepad.connected && (
          <div
            data-testid="title-gamepad-badge"
            className="px-2.5 py-1 bg-[#0b131c]/90 border border-emerald-500/60 text-xs font-mono text-emerald-400"
          >
            {t('KONTROLER AKTYWNY:')} {gamepad.shortName}
          </div>
        )}
        <LanguageSwitch testId="title-lang" compact />
        </div>
      </div>

      {/* Left-third negative-space hero lockup */}
      <div className="relative z-10 px-8 md:px-14 phone-land:px-6 touch-port:px-6 max-w-2xl">
        {/* Custom inline SVG industrial cyberpunk emblem */}
        <svg
          viewBox="0 0 540 160"
          className="w-full max-w-[500px] phone-land:max-w-[300px] h-auto mb-5 phone-land:mb-2"
          role="img"
          aria-label={t('CyberBlok 4: Protokół Pionizacja')}
        >
          <defs>
            <clipPath id="emblemCut">
              <polygon points="0,0 520,0 540,20 540,160 16,160 0,144" />
            </clipPath>
          </defs>
          <g clipPath="url(#emblemCut)">
            <rect x="0" y="0" width="540" height="2" fill="#38bdf8" fillOpacity="0.65" />
            <rect x="0" y="10" width="38" height="4" fill="#f59e0b" />
            <rect x="44" y="10" width="12" height="4" fill="#38bdf8" />
            <text
              x="0"
              y="76"
              fill="#f1f5f9"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="700"
              fontSize="66"
              letterSpacing="2"
            >
              CYBERBLOK 4
            </text>
            <text
              x="2"
              y="126"
              fill="#38bdf8"
              fontFamily="Barlow Condensed, sans-serif"
              fontWeight="600"
              fontSize="40"
              letterSpacing="4"
            >
              {t('PROTOKÓŁ PIONIZACJA')}
            </text>
            <rect x="0" y="144" width="210" height="2" fill="#ea580c" fillOpacity="0.85" />
            <rect x="218" y="144" width="84" height="2" fill="#475569" />
          </g>
        </svg>

        <p className="text-slate-300 text-base md:text-lg leading-relaxed max-w-lg mb-8 phone-land:text-sm phone-land:mb-3 phone-land:line-clamp-2 touch-port:text-[15px] touch-port:mb-6">
          {t('Top-down narrative RPG z Poziomu -2. Pięć aktów od spalonego routera w piwnicy, przez transmisję na piętnaście milionów widzów, po starcie z WITEK-OMEGA w rdzeniu sieci.')}
        </p>

        {/* Primary title actions */}
        <div className="flex flex-wrap items-center gap-3 phone-land:gap-2 touch-port:flex-col touch-port:items-stretch">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="px-7 py-3.5 phone-land:py-2.5 phone-land:min-h-[44px] phone-land:text-lg touch-port:py-4 bg-[#38bdf8] hover:bg-[#7dd3fc] active:translate-y-px text-[#061018] font-display font-bold text-xl tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('Rozpocznij grę')}
          </button>

          {hasSavedRun && (
            <button
              type="button"
              data-testid="title-continue-btn"
              title={latestSaveSummary ? t('Najnowszy zapis: {0}', latestSaveSummary) : t('Kontynuuj ostatni zapis')}
              onClick={onContinue}
              className="px-6 py-3.5 phone-land:py-2.5 phone-land:min-h-[44px] phone-land:text-lg bg-[#121821] hover:bg-[#1a2330] border border-slate-600 text-slate-100 font-display font-semibold text-xl tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t('Kontynuuj')}
            </button>
          )}

          <button
            type="button"
            data-testid="title-load-slots-btn"
            onClick={onOpenLoadSlots}
            className="px-5 py-3.5 phone-land:py-2.5 phone-land:min-h-[44px] bg-[#121821]/95 hover:bg-[#1a2330] border border-slate-700 text-slate-200 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {hasSavedRun ? t('Wczytaj slot') : t('Wczytaj / Importuj')}
          </button>

          <button
            type="button"
            onClick={() => setShowControls((v) => !v)}
            aria-expanded={showControls}
            className="px-5 py-3.5 phone-land:py-2.5 phone-land:min-h-[44px] bg-[#0e131a]/90 hover:bg-[#18212d] border border-slate-700 text-slate-300 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {showControls ? t('Ukryj sterowanie') : t('Sterowanie')}
          </button>

          <a
            href="/cyberblok-4-projekt.zip"
            download="cyberblok-4-projekt.zip"
            data-testid="title-download-zip-btn"
            className="touch:hidden px-5 py-3.5 bg-[#0e1824]/95 hover:bg-[#162638] border border-[#38bdf8]/60 text-[#7dd3fc] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('Pobierz projekt (.zip)')}
          </a>
        </div>

        {hasSavedRun && latestSaveSummary && (
          <div className="mt-2.5 text-xs font-mono text-slate-400">
            {t('Ostatni zapis:')} <span className="text-slate-300">{t(latestSaveSummary)}</span>
          </div>
        )}

        {onDevBossTest && (
          <div className="mt-3">
            <button
              type="button"
              data-testid="title-dev-boss-btn"
              onClick={onDevBossTest}
              className="px-4 min-h-[44px] bg-[#16130d]/95 hover:bg-[#241e14] border border-dashed border-amber-500/70 text-amber-200 font-mono text-xs tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap"
            >
              {t('DEV · Walka z WITEK-OMEGA')}
            </button>
          </div>
        )}

        {epilogueUnlocked && onWatchEpilogue && (
          <div className="mt-3">
            <button
              type="button"
              data-testid="title-epilogue-replay-btn"
              onClick={onWatchEpilogue}
              className="px-4 py-2 bg-[#16130d]/95 hover:bg-[#241e14] border border-amber-500/60 text-amber-200 font-mono text-xs tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap"
            >
              {t('Epilog: Martwa Strefa 2036 (Powtórka 3D)')}
            </button>
          </div>
        )}

        {showControls && (
          <div className="hidden touch:block mt-4 phone-land:mt-2 p-3 bg-[#0d1218]/95 border border-slate-700/80 max-w-lg text-sm text-slate-300 space-y-1.5">
            <div className="font-mono text-xs text-[#38bdf8] mb-1">{t('STEROWANIE DOTYKOWE')}</div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">{t('Ruch')}</span>
              <span className="text-slate-100">{t('Joystick po lewej')}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">{t('Rozmowa / użycie')}</span>
              <span className="text-slate-100">{t('AKCJA (lub dotknij podpowiedzi)')}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">{t('Bieg / kamera')}</span>
              <span className="text-slate-100">{t('Przytrzymaj BIEG · TPP')}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">{t('Ekwipunek / menu')}</span>
              <span className="text-slate-100">{t('Ikony w prawym górnym rogu')}</span>
            </div>
          </div>
        )}

        {showControls && (
          <div className="touch:hidden mt-5 p-4 bg-[#0d1218]/95 border border-slate-700/80 max-w-lg text-sm text-slate-300 space-y-1.5">
            <div className="font-mono text-xs text-[#38bdf8] mb-2">
              {t('KLAWISZOLOGIA & PEŁNA OBSŁUGA GAMEPADA (XBOX / DUALSENSE / SWITCH)')}
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">{t('Ruch 3D / Lot myśliwcem Raiden')}</span>
              <span className="font-mono text-slate-100">{t('WASD / Lewy Analog / D-Pad')}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">{t('Interakcja / Potwierdź / Strzał')}</span>
              <span className="font-mono text-slate-100">{t('E / Spacja / Pad A (Krzyżyk) · RT')}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">{t('Bomba EMP (Raiden) / Wstecz')}</span>
              <span className="font-mono text-slate-100">{t('X / Shift / Pad B (Kółko) · LT')}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">{t('Kamera 3D / Zoom / Auto-Ogień')}</span>
              <span className="font-mono text-slate-100">{t('V / Pad X · Prawy Analog · Pad Y')}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">{t('Kamera w cyberprzestrzeni')}</span>
              <span className="font-mono text-slate-100">{t('V / Pad R3')}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">{t('Ekwipunek i Karta / Pauza')}</span>
              <span className="font-mono text-slate-100">I (Select) · Esc / P (Start)</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-400">{t('Szybki zapis / Szybkie wczytanie')}</span>
              <span className="font-mono text-slate-100">F5 · F9</span>
            </div>
          </div>
        )}
      </div>

      {/* Clean single-line borderless control hint in bottom safe margin */}
      <div className="touch:hidden relative z-10 px-8 md:px-14 pb-7 flex flex-wrap items-center justify-between gap-4 text-xs font-mono text-slate-400">
        <div>
          {t('WASD / Pad Analog Ruch')} <span aria-hidden="true">·</span> {t('E / Pad A Interakcja')} <span aria-hidden="true">·</span>{' '}
          {t('I / Select Ekwipunek')} <span aria-hidden="true">·</span> {t('Esc / Start Pauza')}
        </div>
        <div>{t('Naciśnij Enter, Spację lub Pad [A], aby rozpocząć')}</div>
      </div>
      {/* Keeps the bottom gap on touch, where the keyboard hint row is hidden */}
      <div aria-hidden="true" className="hidden touch:block h-4" />
      </div>
      </div>
    </section>
  );
}
