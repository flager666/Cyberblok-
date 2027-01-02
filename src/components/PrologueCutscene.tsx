import { useCallback, useEffect, useRef, useState } from 'react';
import { sound } from '../game/audio';
import { pollGamepadState } from '../game/gamepad';
import {
  PrologueSceneController,
  type PrologueCue,
  type PrologueProgressSnapshot,
} from '../three/prologueScene';
import { t } from '../i18n';
import { ImplantView } from './ImplantView';

interface PrologueCutsceneProps {
  muted: boolean;
  onComplete: () => void;
}

export function PrologueCutscene({ muted, onComplete }: PrologueCutsceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const completedRef = useRef(false);
  const [snap, setSnap] = useState<PrologueProgressSnapshot>({
    elapsed: 0,
    progress: 0,
    shotIndex: 0,
    fadeOpacity: 1,
    showTitleCard: false,
    implantAge: null,
  });

  const finishPrologue = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    sound.stopPrologueAmbience();
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    sound.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    sound.startPrologueAmbience();

    let lastUiUpdate = 0;
    const controller = new PrologueSceneController(container, {
      onProgress: (nextSnap) => {
        const now = performance.now();
        if (now - lastUiUpdate >= 45 || nextSnap.progress >= 1) {
          lastUiUpdate = now;
          setSnap(nextSnap);
        }
      },
      onCue: (cue: PrologueCue) => {
        if (cue === 'phase_exterior') {
          sound.setPrologueAmbiencePhase('exterior');
        } else if (cue === 'phase_corridor') {
          sound.setPrologueAmbiencePhase('corridor');
        } else if (cue === 'phase_capsule') {
          sound.setPrologueAmbiencePhase('capsule');
        } else if (cue === 'eye_flash') {
          sound.playEyeFlash();
        } else if (cue === 'wake_up') {
          sound.playGlitch();
        } else if (cue === 'radio_chirp') {
          sound.playRadioChirp();
        }
      },
      onComplete: finishPrologue,
    });

    return () => {
      controller.dispose();
      sound.stopPrologueAmbience();
    };
  }, [finishPrologue]);

  // Allow skipping via Escape / Space or Gamepad B / Start
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        sound.playUiClick();
        finishPrologue();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    let prevSkip = false;
    const gpInterval = window.setInterval(() => {
      const gp = pollGamepadState();
      const skipPressed = gp.b || gp.start;
      if (skipPressed && !prevSkip) {
        sound.playUiClick();
        finishPrologue();
      }
      prevSkip = skipPressed;
    }, 80);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearInterval(gpInterval);
    };
  }, [finishPrologue]);

  return (
    <div
      data-testid="prologue-cutscene"
      className="fixed inset-0 z-40 overflow-hidden bg-[#04060a] select-none"
    >
      {/* Full-Viewport 3D Prologue Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {snap.implantAge !== null && <ImplantView age={snap.implantAge} />}

      {/* Subtle transition veil between shots and at intro/outro */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-100"
        style={{ opacity: snap.fadeOpacity }}
      />

      {/* Top Cinematic Letterbox Bar */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-10 h-10 sm:h-12 bg-black/95 flex items-center justify-between px-4 sm:px-6"
        style={{
          paddingTop: 'env(safe-area-inset-top)',
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
        }}
      >
        <span className="font-mono text-[10px] sm:text-xs tracking-[0.22em] text-slate-400 uppercase">
          {t('PROLOG · 06:30')}
        </span>
        <button
          type="button"
          data-testid="prologue-skip-btn"
          onClick={() => {
            sound.playUiClick();
            finishPrologue();
          }}
          className="pointer-events-auto px-3 py-1 border border-slate-700 hover:border-[#38bdf8] bg-[#0b1118]/90 text-[11px] font-mono uppercase tracking-wider text-slate-200 hover:text-[#7dd3fc] cursor-pointer transition-colors"
        >
          {t('Pomiń')}
        </button>
      </div>

      {/* Opening Timestamp Title Card (only visible during exterior establishing shot) */}
      <div
        aria-hidden={!snap.showTitleCard}
        className={`pointer-events-none fixed inset-x-0 bottom-16 sm:bottom-20 z-10 flex flex-col items-center text-center px-4 transition-opacity duration-700 ${
          snap.showTitleCard ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="font-mono text-[10px] sm:text-xs tracking-[0.35em] text-[#7dd3fc]/90 uppercase">
          {t('NOWA WARSZAWA 2031 · POZIOM -2')}
        </div>
        <div className="font-display font-bold text-2xl sm:text-4xl tracking-[0.18em] text-white/95 mt-0.5 uppercase drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
          CYBERBLOK 4 · 06:30
        </div>
      </div>

      {/* Bottom Cinematic Letterbox Bar with Thin Timeline Progress */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-10 sm:h-12 bg-black/95 flex items-center px-4 sm:px-6"
        style={{
          paddingBottom: 'env(safe-area-inset-bottom)',
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
        }}
      >
        <div className="w-full h-1 bg-slate-800/90 overflow-hidden">
          <div
            className="h-full bg-[#38bdf8] origin-left transition-transform duration-75"
            style={{ transform: `scaleX(${snap.progress})` }}
          />
        </div>
      </div>
    </div>
  );
}
