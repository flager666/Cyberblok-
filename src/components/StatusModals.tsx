import { useEffect, useState, type ReactNode } from 'react';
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
import { getXpProgress, getXpRank } from '../game/rules';
import type { GameSnapshot } from '../game/types';
import { getLocale, t } from '../i18n';
import { LanguageSwitch } from './LanguageSwitch';

interface PauseModalProps {
  touchControlsEnabled: boolean;
  narratorEnabled: boolean;
  onToggleTouchControls: () => void;
  onToggleNarrator: () => void;
  onOpenSaveSlots: () => void;
  onOpenDriveModels: () => void;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({
  touchControlsEnabled,
  narratorEnabled,
  onToggleTouchControls,
  onToggleNarrator,
  onOpenSaveSlots,
  onOpenDriveModels,
  onResume,
  onRestart,
  onTitle,
}: PauseModalProps) {
  const [brightness, setBrightnessState] = useState(getBrightness);
  useEffect(() => subscribeBrightness(setBrightnessState), []);
  const [shotsOn, setShotsOn] = useState(getConversationShots);
  useEffect(() => subscribeConversationShots(setShotsOn), []);
  return (
    <div
      role="dialog"
      aria-label={t('Gra wstrzymana')}
      className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-4 phone-land:p-2"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
      }}
    >
      <div className="w-full max-w-md phone-land:max-w-2xl max-h-[90dvh] phone-land:max-h-full overflow-y-auto overscroll-contain bg-[#0b1016] border border-slate-700 p-4 sm:p-6 phone-land:p-3 shadow-2xl">
        <div className="text-xs font-mono text-[#38bdf8] tracking-widest phone-land:hidden">{t('SYSTEM WSTRZYMANY')}</div>
        <h2 className="font-display font-bold text-4xl phone-land:text-2xl text-white tracking-wide mt-1 mb-5 phone-land:mt-0 phone-land:mb-2">
          {t('PAUZA')}
        </h2>

        <div className="space-y-2.5 phone-land:space-y-0 phone-land:grid phone-land:grid-cols-2 phone-land:gap-2">
          <button
            type="button"
            onClick={onResume}
            className="phone-land:col-span-2 phone-land:py-2 w-full py-3 bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#051018] font-display font-bold text-xl tracking-wider uppercase cursor-pointer"
          >
            {t('Wznów grę')}
          </button>
          <button
            type="button"
            data-testid="pause-save-slots-btn"
            onClick={onOpenSaveSlots}
            className="w-full py-2.5 px-3 touch:min-h-[44px] bg-[#111c29] hover:bg-[#19283a] border border-[#38bdf8]/60 text-slate-100 text-sm font-medium flex items-center justify-between cursor-pointer transition-colors"
          >
            <span>{t('Zapisz / Wczytaj grę')}</span>
            <span className="touch:hidden font-mono text-xs text-[#7dd3fc]">F5 / F9</span>
          </button>
          <button
            type="button"
            data-testid="pause-drive-models-btn"
            onClick={onOpenDriveModels}
            className="touch:hidden w-full py-2.5 px-3 touch:min-h-[44px] bg-[#111c29] hover:bg-[#19283a] border border-[#38bdf8]/60 text-slate-100 text-sm font-medium flex items-center justify-between cursor-pointer transition-colors"
          >
            <span>{t('Modele 3D z Dysku Google')}</span>
            <span className="font-mono text-xs text-[#7dd3fc]">.GLB</span>
          </button>
          <div className="w-full py-2.5 px-3 touch:min-h-[44px] bg-[#111c29] border border-slate-700 text-slate-100 text-sm" data-testid="pause-brightness">
            <div className="flex items-center justify-between mb-1.5">
              <span>{t('Jasność')}</span>
              <span className="font-mono text-xs text-[#7dd3fc]">{Math.round(brightness * 100)}%</span>
            </div>
            <input type="range" aria-label={t('Jasność obrazu')} min={BRIGHTNESS_MIN} max={BRIGHTNESS_MAX} step={0.05} value={brightness} onChange={(e) => setBrightness(parseFloat(e.target.value))} className="w-full accent-sky-400" />
          </div>
          <button
            type="button"
            data-testid="pause-conversation-shots"
            aria-pressed={shotsOn}
            onClick={() => setConversationShots(!shotsOn)}
            className={`w-full py-2.5 px-3 touch:min-h-[44px] border text-sm font-medium flex items-center justify-between cursor-pointer transition-colors ${
              shotsOn
                ? 'bg-[#0b2336] hover:bg-[#11314a] border-[#38bdf8] text-[#e0f2fe]'
                : 'bg-[#141c27] hover:bg-[#1d293a] border-slate-700 text-slate-200'
            }`}
          >
            <span>{t('Ujęcia w rozmowach')}</span>
            <span className={`font-mono text-xs font-bold ${shotsOn ? 'text-[#38bdf8]' : 'text-slate-400'}`}>
              {shotsOn ? t('WŁĄCZONE') : t('WYŁĄCZONE')}
            </span>
          </button>
          <a
            href="/cyberblok-4-projekt.zip"
            download="cyberblok-4-projekt.zip"
            data-testid="pause-download-zip-btn"
            className="touch:hidden w-full py-2.5 px-3 touch:min-h-[44px] bg-[#111c29] hover:bg-[#19283a] border border-slate-700 text-slate-100 text-sm font-medium flex items-center justify-between cursor-pointer transition-colors"
          >
            <span>{t('Pobierz wszystkie pliki projektu')}</span>
            <span className="font-mono text-xs text-[#7dd3fc]">.ZIP</span>
          </a>
          <button
            type="button"
            data-testid="pause-narrator-toggle-btn"
            aria-pressed={narratorEnabled}
            onClick={onToggleNarrator}
            className={`w-full py-2.5 px-3 touch:min-h-[44px] border text-sm font-medium flex items-center justify-between cursor-pointer transition-colors ${
              narratorEnabled
                ? 'bg-[#0b2336] hover:bg-[#11314a] border-[#38bdf8] text-[#e0f2fe]'
                : 'bg-[#141c27] hover:bg-[#1d293a] border-slate-700 text-slate-200'
            }`}
          >
            <span>
              {t('Głos postaci')}<span className="touch:hidden"> [N]</span>
            </span>
            <span
              className={`font-mono text-xs font-bold ${
                narratorEnabled ? 'text-[#38bdf8]' : 'text-slate-400'
              }`}
            >
              {narratorEnabled ? t('WŁĄCZONY') : t('WYŁĄCZONY')}
            </span>
          </button>
          <button
            type="button"
            data-testid="pause-touch-toggle-btn"
            aria-pressed={touchControlsEnabled}
            onClick={onToggleTouchControls}
            className={`w-full py-2.5 px-3 touch:min-h-[44px] border text-sm font-medium flex items-center justify-between cursor-pointer transition-colors ${
              touchControlsEnabled
                ? 'bg-[#0b2336] hover:bg-[#11314a] border-[#38bdf8] text-[#e0f2fe]'
                : 'bg-[#141c27] hover:bg-[#1d293a] border-slate-700 text-slate-200'
            }`}
          >
            <span>{t('Sterowanie dotykowe (joystick + akcja)')}</span>
            <span
              className={`font-mono text-xs font-bold ${
                touchControlsEnabled ? 'text-[#38bdf8]' : 'text-slate-400'
              }`}
            >
              {touchControlsEnabled ? t('WŁĄCZONE') : t('WYŁĄCZONE')}
            </span>
          </button>
          <div className="w-full py-1.5 px-3 bg-[#141c27] border border-slate-700 text-slate-200 text-sm font-medium flex items-center justify-between gap-2 touch:py-0 touch:pr-0">
            <span>Język / Language</span>
            <LanguageSwitch testId="pause-lang" />
          </div>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 touch:min-h-[44px] bg-[#141c27] hover:bg-[#1d293a] border border-slate-700 text-slate-100 text-sm font-medium cursor-pointer"
          >
            {t('Zacznij od nowa')}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2.5 touch:min-h-[44px] bg-[#0e131b] hover:bg-[#161e2b] border border-slate-800 text-slate-300 text-sm font-medium cursor-pointer"
          >
            {t('Wróć do ekranu tytułowego')}
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  snapshot: GameSnapshot;
  onRetryBoss?: () => void;
  /** label of the retry button (the cyberspace checkpoint decides where it restarts) */
  retryLabel?: string;
  /** extra choices above the buttons (the cyberspace difficulty) */
  retryOptions?: ReactNode;
  onReplayEpilogue?: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function GameOverModal({
  snapshot,
  onRetryBoss,
  retryLabel = 'Powtórz walkę z WITEK-OMEGA',
  retryOptions,
  onReplayEpilogue,
  onRestart,
  onTitle,
}: GameOverModalProps) {
  const isVictory = snapshot.outcome === 'victory';
  const mins = Math.floor(snapshot.playTimeSeconds / 60);
  const secs = Math.floor(snapshot.playTimeSeconds % 60);
  const xpProgress = getXpProgress(snapshot.xp ?? 0);
  const rankTitle = snapshot.xpRankTitle || getXpRank(snapshot.xp ?? 0, snapshot.level).title;

  return (
    <div
      role="dialog"
      aria-label={isVictory ? t('Ukończono grę') : t('Przegrana — Synapsy przepalone')}
      className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-4"
    >
      <div
        className={`w-full max-w-xl max-h-[90dvh] overflow-y-auto overscroll-contain bg-[#0a0f15] border ${
          isVictory ? 'border-[#38bdf8]' : 'border-orange-600'
        } p-4 sm:p-6 md:p-8 shadow-2xl`}
      >
        <div
          className={`text-xs font-mono tracking-widest ${
            isVictory ? 'text-[#38bdf8]' : 'text-orange-400'
          }`}
        >
          {isVictory ? t('PROTOKÓŁ ZAKOŃCZONY · AKT V') : t('PRZECIĄŻENIE KORY PRZEDCZOŁOWEJ · AKT IV')}
        </div>
        <h2 className="font-display font-bold text-4xl text-white tracking-wide mt-1">
          {t(snapshot.endingTitle)}
        </h2>
        <p className="text-sm md:text-base text-slate-300 leading-relaxed mt-3">
          {t(snapshot.endingSummary)}
        </p>

        {/* Level, Total XP & Earned Rank summary strip */}
        <div
          data-testid="gameover-xp-summary"
          className="mt-5 p-3.5 bg-[#0e1520] border border-slate-800 space-y-2"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <span className="text-[11px] font-mono text-slate-400">{t('RANGA EXP')}</span>
              <span className="font-display font-bold text-xl text-[#38bdf8] tracking-wide">
                {t(rankTitle)}
              </span>
            </div>
            <div className="font-mono text-xs text-slate-300 tabular-nums">
              {t('POZIOM')} {snapshot.level ?? xpProgress.level}
              <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
              <span className="text-amber-400 font-semibold">
                {xpProgress.totalXp.toLocaleString(getLocale())} XP
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="flex-1 h-1.5 bg-[#070b10] border border-slate-800 overflow-hidden">
              <div
                className="h-full w-full origin-left bg-[#38bdf8]"
                style={{ transform: `scaleX(${xpProgress.progressPercent / 100})` }}
              />
            </div>
            <span className="text-[10px] font-mono text-slate-400 tabular-nums whitespace-nowrap">
              {xpProgress.xpInLevel} / {xpProgress.xpForNextLevel} {t('do POZ')} {xpProgress.level + 1}
            </span>
          </div>
        </div>

        {/* 3 crisp tabular-nums stat tiles */}
        <div className="grid grid-cols-3 gap-3 mt-3">
          <div className="p-3 bg-[#101620] border border-slate-800">
            <div className="text-[11px] font-mono text-slate-400">{t('KREDYTY')}</div>
            <div className="font-display font-bold text-2xl text-amber-400 tabular-nums mt-0.5">
              {snapshot.stats.kredyty.toLocaleString(getLocale())} K
            </div>
          </div>
          <div className="p-3 bg-[#101620] border border-slate-800">
            <div className="text-[11px] font-mono text-slate-400">
              {isVictory ? t('AUTONOMIA / SKRYPTY') : t('SEKTOR / POZIOM')}
            </div>
            <div className="font-display font-bold text-2xl text-[#38bdf8] tabular-nums mt-0.5">
              {isVictory
                ? `${snapshot.stats.autonomia} / ${snapshot.stats.skrypty}`
                : `${snapshot.bossPhaseReached ?? 1} / 3`}
            </div>
          </div>
          <div className="p-3 bg-[#101620] border border-slate-800">
            <div className="text-[11px] font-mono text-slate-400">{t('CZAS SESJI')}</div>
            <div className="font-display font-bold text-2xl text-slate-100 tabular-nums mt-0.5">
              {mins}:{secs.toString().padStart(2, '0')}
            </div>
          </div>
        </div>

        {!isVictory && onRetryBoss && retryOptions}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {!isVictory && onRetryBoss && (
            <button
              type="button"
              data-start="true"
              onClick={onRetryBoss}
              className="px-6 py-3 bg-[#ea580c] hover:bg-[#f97316] text-white font-display font-bold text-xl tracking-wider uppercase cursor-pointer whitespace-nowrap"
            >
              {t(retryLabel)}
            </button>
          )}
          {isVictory && onReplayEpilogue && (
            <button
              type="button"
              data-testid="gameover-replay-epilogue-btn"
              onClick={onReplayEpilogue}
              className="px-5 py-3 bg-amber-400 hover:bg-amber-300 text-[#090b0f] font-display font-bold text-xl tracking-wider uppercase cursor-pointer whitespace-nowrap"
            >
              {t('Obejrzyj epilog ponownie')}
            </button>
          )}
          <button
            type="button"
            data-start={isVictory ? 'true' : undefined}
            onClick={onRestart}
            className={`px-6 py-3 font-display font-bold text-xl tracking-wider uppercase cursor-pointer whitespace-nowrap ${
              isVictory
                ? 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#051018]'
                : 'bg-[#161f2b] hover:bg-[#202d3f] border border-slate-700 text-slate-100'
            }`}
          >
            {t('Zagraj ponownie')}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="px-5 py-3 bg-[#0e131b] hover:bg-[#17202e] border border-slate-800 text-slate-300 text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            {t('Ekran tytułowy')}
          </button>
        </div>
      </div>
    </div>
  );
}
