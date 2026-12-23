import { useCallback, useEffect, useRef, useState } from 'react';
import { sound } from '../game/audio';
import {
  EPILOGUE_BEATS,
  estimateBeatReadingMs,
  getEpilogueActLabel,
  type EpilogueActId,
} from '../game/epilogue';
import { narrator, type NarratorSnapshot } from '../game/narrator';
import { playVoiceLine, prefetchVoiceLine } from '../game/voice';
import { EpilogueSceneController } from '../three/epilogueScene';
import { t } from '../i18n';

interface EpilogueCutsceneProps {
  narratorEnabled: boolean;
  muted: boolean;
  hasFifiDrive?: boolean;
  onToggleNarrator: () => void;
  onToggleMute: () => void;
  onComplete: () => void;
}

const SPEAKER_COLOR_CLASS: Record<string, string> = {
  fagatka: 'text-[#38bdf8]',
  flager: 'text-amber-400',
  kondzio: 'text-emerald-400',
  system: 'text-slate-300',
};

export function EpilogueCutscene({
  narratorEnabled,
  muted,
  hasFifiDrive = false,
  onToggleNarrator,
  onToggleMute,
  onComplete,
}: EpilogueCutsceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<EpilogueSceneController | null>(null);

  const [beatIndex, setBeatIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [autoPlay, setAutoPlay] = useState(true);
  const [actTransitionVeil, setActTransitionVeil] = useState(false);
  const [beatProgress, setBeatProgress] = useState(0);
  const [narratorSnap, setNarratorSnap] = useState<NarratorSnapshot>(() => narrator.getSnapshot());
  const [fallbackModeForKey, setFallbackModeForKey] = useState<string | null>(null);

  const prevActRef = useRef<EpilogueActId>(EPILOGUE_BEATS[0].act);
  const completedRef = useRef(false);
  const beat = EPILOGUE_BEATS[beatIndex] ?? EPILOGUE_BEATS[0];
  const beatKey = `epilogue:${beat.id}:${beatIndex}`;
  const isLastBeat = beatIndex >= EPILOGUE_BEATS.length - 1;

  const finishEpilogue = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    narrator.stop();
    sound.stopEpilogueAmbience();
    onComplete();
  }, [onComplete]);

  const goNext = useCallback(() => {
    sound.playUiClick();
    if (beatIndex >= EPILOGUE_BEATS.length - 1) {
      finishEpilogue();
    } else {
      setBeatIndex((i) => Math.min(EPILOGUE_BEATS.length - 1, i + 1));
    }
  }, [beatIndex, finishEpilogue]);

  const goPrev = useCallback(() => {
    sound.playUiClick();
    setBeatIndex((i) => Math.max(0, i - 1));
  }, []);

  const restartFromStart = useCallback(() => {
    sound.playUiClick();
    setPaused(false);
    setBeatIndex(0);
  }, []);

  const togglePaused = useCallback(() => {
    sound.playUiClick();
    setPaused((prev) => {
      const next = !prev;
      if (next) {
        narrator.pause();
      } else {
        narrator.resume();
      }
      return next;
    });
  }, []);

  // Mount Three.js 3D real-time Epilogue Scene once and clean up completely on unmount
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const controller = new EpilogueSceneController(container, EPILOGUE_BEATS[0], hasFifiDrive);
    sceneRef.current = controller;

    return () => {
      controller.dispose();
      sceneRef.current = null;
      narrator.stop();
      sound.stopEpilogueAmbience();
    };
  }, [hasFifiDrive]);

  // Mirror paused state into 3D scene
  useEffect(() => {
    sceneRef.current?.setPaused(paused);
  }, [paused]);

  // Subscribe to AI Narrator status & duck Dead Zone ambience while narrator is speaking
  useEffect(() => {
    return narrator.subscribe((snap) => {
      setNarratorSnap(snap);
      sound.setEpilogueAmbienceDucked(snap.status === 'playing');
    });
  }, []);

  // Apply beat changes to 3D scene, ambience phase, one-shot SFX, and brief cinema crossfade between acts
  useEffect(() => {
    const prevAct = prevActRef.current;
    const actChanged = prevAct !== beat.act;
    prevActRef.current = beat.act;

    sound.startEpilogueAmbience(beat.ambience);

    if (beat.sfx) {
      sound.playEpilogueCue(beat.sfx);
    }

    if (actChanged) {
      setActTransitionVeil(true);
      const swapTimer = window.setTimeout(() => {
        sceneRef.current?.applyBeat(beat, true);
      }, 220);
      const clearTimer = window.setTimeout(() => {
        setActTransitionVeil(false);
      }, 520);
      return () => {
        window.clearTimeout(swapTimer);
        window.clearTimeout(clearTimer);
      };
    }

    sceneRef.current?.applyBeat(beat, false);
    return undefined;
  }, [beat]);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // Głos kwestii: nagranie → lektor AI na żywo → licznik czasu czytania
  useEffect(() => {
    setFallbackModeForKey(null);
    setBeatProgress(0);

    if (!narratorEnabled || muted) {
      narrator.stop();
      setFallbackModeForKey(beatKey);
      return;
    }

    let cancelled = false;
    // Prefetch upcoming beat immediately to keep pacing seamless
    const nextBeat = EPILOGUE_BEATS[beatIndex + 1];
    if (nextBeat) {
      void prefetchVoiceLine(nextBeat.id, t(nextBeat.text), nextBeat.speaker);
    }

    void playVoiceLine({
      key: beatKey,
      lineId: beat.id,
      text: t(beat.text),
      speaker: beat.speaker,
      isCancelled: () => cancelled,
    }).then(() => {
      if (cancelled) return;
      if (pausedRef.current) {
        narrator.pause();
      }
      const snap = narrator.getSnapshot();
      // If TTS errored or browser autoplay policy blocked playback without playing, switch smoothly to reading timer
      if (snap.status === 'error' || (snap.status === 'idle' && snap.endedKey !== beatKey)) {
        setFallbackModeForKey(beatKey);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [beatIndex, beat.id, beat.text, beat.speaker, beatKey, narratorEnabled, muted]);

  // Auto-advance when AI Narrator finishes speaking naturally
  useEffect(() => {
    if (!autoPlay || paused) return;
    if (narratorSnap.endedKey !== beatKey) return;

    setBeatProgress(1);
    const breathMs = beat.isFinaleTitle ? 3200 : 900;
    const id = window.setTimeout(() => {
      if (isLastBeat) {
        finishEpilogue();
      } else {
        setBeatIndex((i) => Math.min(EPILOGUE_BEATS.length - 1, i + 1));
      }
    }, breathMs);

    return () => window.clearTimeout(id);
  }, [autoPlay, paused, narratorSnap.endedKey, beatKey, beat.isFinaleTitle, isLastBeat, finishEpilogue]);

  // Fallback reading-speed timer when narrator is off/muted/unavailable/blocked
  const usingFallbackTimer =
    !narratorEnabled ||
    muted ||
    fallbackModeForKey === beatKey ||
    (narratorSnap.status === 'error' && narratorSnap.activeKey === beatKey);

  useEffect(() => {
    if (!autoPlay || paused || !usingFallbackTimer) return;

    const totalMs = estimateBeatReadingMs(beat);
    const startTime = performance.now();
    let raf = 0;

    const step = (now: number) => {
      const ratio = Math.min(1, (now - startTime) / totalMs);
      setBeatProgress(ratio);
      if (ratio >= 1) {
        if (isLastBeat) {
          finishEpilogue();
        } else {
          setBeatIndex((i) => Math.min(EPILOGUE_BEATS.length - 1, i + 1));
        }
        return;
      }
      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [autoPlay, paused, usingFallbackTimer, beat, isLastBeat, finishEpilogue]);

  // Pasek postępu idzie za nagraniem; gdy długość nie jest znana, za szacunkiem czytania
  useEffect(() => {
    if (usingFallbackTimer || paused) return;
    if (narratorSnap.status !== 'playing' || narratorSnap.activeKey !== beatKey) return;

    const estMs = estimateBeatReadingMs(beat);
    const startTime = performance.now();
    let raf = 0;

    const step = (now: number) => {
      const playback = narrator.getPlayback();
      const ratio = Math.min(
        0.96,
        playback?.duration ? playback.currentTime / playback.duration : (now - startTime) / estMs
      );
      setBeatProgress(ratio);
      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [usingFallbackTimer, paused, narratorSnap.status, narratorSnap.activeKey, beatKey, beat]);

  // Dedicated cinema keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishEpilogue();
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePaused();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key.toLowerCase() === 'm' && !e.repeat) {
        e.preventDefault();
        onToggleMute();
      } else if (e.key.toLowerCase() === 'n' && !e.repeat) {
        e.preventDefault();
        onToggleNarrator();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finishEpilogue, togglePaused, goNext, goPrev, onToggleMute, onToggleNarrator]);

  const speakerColor = SPEAKER_COLOR_CLASS[beat.speaker] ?? 'text-slate-200';
  const overallProgress = (beatIndex + beatProgress) / EPILOGUE_BEATS.length;
  const narratorStatusLabel =
    narratorEnabled && !muted
      ? narratorSnap.status === 'loading' && narratorSnap.activeKey === beatKey
        ? 'Ładowanie głosu…'
        : narratorSnap.status === 'playing' && narratorSnap.activeKey === beatKey
          ? 'Głos postaci'
          : null
      : null;

  return (
    <section
      data-testid="epilogue-cutscene"
      data-act-id={beat.act}
      data-beat-index={beatIndex}
      aria-label={t('Epilog 3D: Martwa Strefa 2036')}
      className="fixed inset-0 z-40 overflow-hidden bg-[#06080c] select-none"
    >
      {/* Full-Viewport Real-Time Three.js 3D Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Brief black crossfade veil when changing between Act I, Act II and Act III */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-[#05070a] transition-opacity duration-500 ${
          actTransitionVeil ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Top Cinema Letterbox Header Bar (no backdrop-blur over WebGL) */}
      <header className="relative z-10 flex items-center justify-between gap-4 px-5 md:px-10 h-11 md:h-12 bg-[#06080c]/92 border-b border-slate-800/70">
        <div
          data-testid="epilogue-act-label"
          className="font-mono text-[11px] md:text-xs tracking-widest text-amber-200/90 truncate"
        >
          {t(getEpilogueActLabel(beat.act))}
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <span
            data-testid="epilogue-beat-counter"
            className="font-mono text-xs text-slate-400 tabular-nums"
          >
            {String(beatIndex + 1).padStart(2, '0')} / {String(EPILOGUE_BEATS.length).padStart(2, '0')}
          </span>
          <button
            type="button"
            data-testid="epilogue-skip-btn"
            onClick={finishEpilogue}
            className="px-3 py-1 bg-[#121720] hover:bg-[#1c2432] border border-slate-700 text-slate-200 text-xs font-mono uppercase tracking-wider cursor-pointer transition-colors"
          >
            {t('Pomiń epilog [Esc]')}
          </button>
        </div>
      </header>

      {/* Final Beat Centered Title Card ("Ciąg dalszy nastąpi...") */}
      {beat.isFinaleTitle && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center">
          <div className="pointer-events-auto max-w-2xl px-8 py-7 bg-[#06080c]/80 border border-slate-700/80">
            <div className="font-mono text-xs tracking-[0.28em] text-amber-400/90 uppercase">
              {t('CYBERBLOK 4 · MARTWA STREFA 2036')}
            </div>
            <h1
              data-testid="epilogue-finale-title"
              className="mt-3 font-display font-bold text-4xl sm:text-6xl text-slate-100 tracking-wide"
            >
              {t(beat.text)}
            </h1>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                data-testid="epilogue-finish-btn"
                onClick={finishEpilogue}
                className="px-6 py-2.5 bg-amber-400 hover:bg-amber-300 text-[#090b0f] font-display font-bold text-lg tracking-wider uppercase cursor-pointer transition-colors"
              >
                {t('Przejdź do podsumowania')}
              </button>
              <button
                type="button"
                data-testid="epilogue-restart-btn"
                onClick={restartFromStart}
                className="px-5 py-2.5 bg-[#121720] hover:bg-[#1c2432] border border-slate-700 text-slate-200 font-mono text-xs uppercase tracking-wider cursor-pointer transition-colors"
              >
                {t('Obejrzyj od początku')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Cinema Subtitle & Control Dock */}
      <footer className="absolute inset-x-0 bottom-0 z-10 bg-[#06080c]/94 border-t border-slate-800/80">
        {/* Overall cutscene timeline progress bar */}
        <div className="w-full h-0.5 bg-slate-900 overflow-hidden">
          <div
            className="h-full w-full origin-left bg-amber-400/85"
            style={{ transform: `scaleX(${Math.max(0.02, Math.min(1, overallProgress))})` }}
          />
        </div>

        <div className="max-w-4xl mx-auto px-5 md:px-8 pt-3.5 pb-4">
          {!beat.isFinaleTitle && (
            <div className="mb-3.5">
              <div className="flex items-baseline justify-between gap-3 mb-1">
                <div
                  data-testid="epilogue-speaker"
                  className={`font-display font-bold text-lg md:text-xl tracking-wider uppercase ${speakerColor}`}
                >
                  {t(beat.speakerLabel)}
                </div>
                {narratorStatusLabel && (
                  <span className="font-mono text-[11px] text-slate-400 tracking-wider uppercase">
                    {t(narratorStatusLabel)}
                  </span>
                )}
              </div>
              <p
                data-testid="epilogue-subtitle"
                className="text-slate-100 text-sm sm:text-base md:text-[17px] leading-relaxed"
              >
                {t(beat.text)}
              </p>
            </div>
          )}

          {/* Compact Playback & Audio Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-800/70">
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="epilogue-prev-btn"
                disabled={beatIndex === 0}
                onClick={goPrev}
                className="px-3 py-1.5 bg-[#121720] hover:bg-[#1c2432] disabled:opacity-40 disabled:cursor-not-allowed border border-slate-700 text-slate-200 font-mono text-xs cursor-pointer transition-colors"
              >
                {t('← Poprzednia')}
              </button>
              <button
                type="button"
                data-testid="epilogue-pause-btn"
                aria-pressed={paused}
                onClick={togglePaused}
                className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-[#090b0f] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                {paused ? t('Wznów') : t('Pauza')}
              </button>
              <button
                type="button"
                data-testid="epilogue-next-btn"
                onClick={goNext}
                className="px-3 py-1.5 bg-[#121720] hover:bg-[#1c2432] border border-slate-700 text-slate-200 font-mono text-xs cursor-pointer transition-colors"
              >
                {isLastBeat ? t('Zakończ →') : t('Następna →')}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="epilogue-autoplay-btn"
                aria-pressed={autoPlay}
                onClick={() => {
                  sound.playUiClick();
                  setAutoPlay((v) => !v);
                }}
                className={`px-3 py-1.5 border font-mono text-xs cursor-pointer transition-colors ${
                  autoPlay
                    ? 'bg-[#1a1810] border-amber-500/70 text-amber-200'
                    : 'bg-[#121720] border-slate-700 text-slate-400'
                }`}
              >
                Auto: {autoPlay ? t('WŁ') : t('WYŁ')}
              </button>

              <button
                type="button"
                data-testid="epilogue-narrator-btn"
                aria-pressed={narratorEnabled}
                onClick={onToggleNarrator}
                className={`px-3 py-1.5 border font-mono text-xs cursor-pointer transition-colors ${
                  narratorEnabled
                    ? 'bg-[#0b2336] border-[#38bdf8]/75 text-[#e0f2fe]'
                    : 'bg-[#121720] border-slate-700 text-slate-400'
                }`}
              >
                {t('Głos postaci:')} {narratorEnabled ? t('WŁ') : t('WYŁ')}
              </button>

              <button
                type="button"
                data-testid="epilogue-mute-btn"
                aria-pressed={muted}
                onClick={onToggleMute}
                className={`px-3 py-1.5 border font-mono text-xs cursor-pointer transition-colors ${
                  muted
                    ? 'bg-[#261414] border-red-500/60 text-red-200'
                    : 'bg-[#121720] border-slate-700 text-slate-200'
                }`}
              >
                {muted ? t('Wyciszono') : t('Dźwięk: WŁ')}
              </button>
            </div>
          </div>
        </div>
      </footer>
    </section>
  );
}
