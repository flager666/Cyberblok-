import { useEffect, useRef, useState } from 'react';
import { sound } from '../game/audio';
import { TRANSITION_COVER_DELAY, TRANSITION_DURATION, type TransitionId } from '../game/cinematics';
import { t } from '../i18n';

/** Frames the screen stays covered after the switch, so the new scene has drawn before it shows. */
const FRAMES_AFTER_SWITCH = 8;
const FADE_OUT = 0.45;

/**
 * Full-screen transitions of the cutscenes (cinematics.ts): the service elevator down to -2,
 * jacking into the network and being pulled out of it. They cover the map / mode switch that the
 * node's effects make (App delays those effects by TRANSITION_COVER_DELAY, while this is opaque),
 * whichever viewport is underneath.
 */
export function CinematicTransition({ id, onDone }: { id: TransitionId; onDone: () => void }) {
  const seconds = TRANSITION_DURATION[id];
  const [floor, setFloor] = useState(-1);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Opaque from the first frame; held until the switch underneath has rendered a few frames (a
  // heavy scene can block the page for a moment), then faded out. Driven by frames, not a CSS
  // animation, so a stalled main thread never reveals the switch half-done.
  useEffect(() => {
    const start = performance.now();
    let framesAfterSwitch = 0;
    let fadeStart = 0;
    let raf = 0;
    let finished = false;
    const step = (now: number) => {
      const t = (now - start) / 1000;
      if (t > TRANSITION_COVER_DELAY) framesAfterSwitch++;
      const el = rootRef.current;
      if (!fadeStart && t >= seconds - FADE_OUT && framesAfterSwitch >= FRAMES_AFTER_SWITCH) fadeStart = now;
      const fade = fadeStart ? Math.min(1, (now - fadeStart) / 1000 / FADE_OUT) : 0;
      if (el) el.style.opacity = String(1 - fade);
      if (fade >= 1) {
        if (!finished) {
          finished = true;
          onDone();
        }
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // onDone is stable for the lifetime of one transition (keyed by App).
  }, [seconds]);

  useEffect(() => {
    if (import.meta.env.DEV) console.debug(`[cinematic] transition ${id} start`);
    if (id === 'elevator') sound.playElevatorRumble();
    if (id === 'jack_in') sound.playCableClick();
    if (id === 'jack_out') {
      sound.playGlitch();
      sound.playSpark();
    }
    const timers: number[] = [];
    if (id === 'elevator') timers.push(window.setTimeout(() => setFloor(-2), seconds * 550));
    if (id === 'jack_in') timers.push(window.setTimeout(() => sound.playHoloMaterialize(), 350));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [id, seconds]);

  return (
    <div
      data-testid="cinematic-transition"
      data-transition={id}
      aria-hidden="true"
      ref={rootRef}
      className="pointer-events-auto fixed inset-0 z-[70] overflow-hidden"
    >
      {id === 'elevator' && (
        <div className="absolute inset-0 bg-black animate-elevator-shake">
          <div className="absolute inset-0 animate-elevator-bands opacity-70" />
          <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-3">
            <div className="font-mono text-[11px] font-bold tracking-[0.4em] text-amber-400/80">{t('WINDA SERWISOWA')}</div>
            <div className="border border-amber-500/50 bg-black/70 px-6 py-2 font-mono text-5xl font-bold tabular-nums text-amber-300 shadow-[0_0_24px_rgba(245,158,11,0.35)]">
              {floor}
            </div>
            <div className="font-mono text-[10px] tracking-[0.3em] text-slate-400">
              {floor === -1 ? t('POZIOM MIESZKALNY') : t('SERWEROWNIA · BRAK W SPISIE PIĘTER')}
            </div>
          </div>
        </div>
      )}
      {id === 'jack_in' && (
        <div className="absolute inset-0 bg-[#020611]">
          <div className="absolute inset-0 animate-jack-grid" />
          <div className="absolute inset-0 animate-jack-flash bg-white" />
          <div className="absolute bottom-[18vh] left-1/2 -translate-x-1/2 font-mono text-[11px] font-bold tracking-[0.35em] text-cyan-300">
            {t('SYNCHRONIZACJA SYNAPS · PORT RDZENIA OTWARTY')}
          </div>
        </div>
      )}
      {id === 'jack_out' && (
        <div className="absolute inset-0 bg-black">
          <div className="absolute inset-0 animate-jack-out-collapse">
            <div className="absolute inset-0 animate-rust-noise" />
          </div>
          <div className="absolute bottom-[18vh] left-1/2 -translate-x-1/2 font-mono text-[11px] font-bold tracking-[0.35em] text-red-400/90">
            {t('ODŁĄCZONO · KABEL WYRWANY Z PORTU')}
          </div>
        </div>
      )}
    </div>
  );
}
