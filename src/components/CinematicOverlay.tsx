import { useEffect, useRef, useState } from 'react';
import type { CinematicCue } from '../game/cinematics';
import { dialogueStage } from '../game/dialogueStage';
import { DIALOGUES } from '../game/script';
import { getLocale, t } from '../i18n';

/**
 * DOM layer of the in-engine cutscenes: cinema bars, the stream's REC badge and split screen,
 * the rust vignette after the jack-out. The 3D shots themselves are framed by the viewport; this
 * only follows the same cue from dialogueStage. Sits under the dialogue box (z-30) and over the
 * HUD (z-20), which is dimmed while a cutscene plays.
 */

function useCinematicCue(): { nodeId: string | null; cue: CinematicCue | null } {
  const [state, setState] = useState<{ nodeId: string | null; cue: CinematicCue | null }>(() => {
    const cur = dialogueStage.getCinematic();
    return cur ? { nodeId: cur.nodeId, cue: cur.cue } : { nodeId: null, cue: null };
  });
  useEffect(
    () =>
      dialogueStage.subscribe((ev) => {
        if (ev.type === 'cinematic') setState({ nodeId: ev.nodeId, cue: ev.cue });
      }),
    []
  );
  return state;
}

function ViewerCounter() {
  const [viewers, setViewers] = useState(14_871_206);
  useEffect(() => {
    const id = window.setInterval(() => {
      setViewers((v) => v + Math.floor(800 + Math.random() * 6400));
    }, 420);
    return () => window.clearInterval(id);
  }, []);
  return <span className="tabular-nums">{viewers.toLocaleString(getLocale())}</span>;
}

function RecBadge() {
  return (
    <div
      data-testid="cinematic-rec"
      className="flex items-center gap-2 font-mono text-[11px] font-bold tracking-[0.18em] text-white/90 phone-land:text-[9px]"
    >
      <span className="h-2.5 w-2.5 animate-rec-blink rounded-full bg-red-500 shadow-[0_0_10px_#ef4444]" />
      <span>REC</span>
      <span className="text-red-300/90">{t('NA ŻYWO · 20:00')}</span>
      <span className="text-slate-300/80">
        · <ViewerCounter /> {t('widzów')}
      </span>
    </div>
  );
}

function Oscilloscope() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let raf = 0;
    const draw = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = 'rgba(8, 6, 2, 0.35)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      const t = now / 1000;
      for (let x = 0; x <= w; x += 3) {
        const p = x / w;
        const y =
          h / 2 +
          Math.sin(p * 18 + t * 7) * h * 0.18 * Math.sin(t * 1.7 + p * 3) +
          Math.sin(p * 61 - t * 13) * h * 0.06 +
          (Math.random() - 0.5) * h * 0.04;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} width={320} height={140} className="h-full w-full" />;
}

function StreamSplit({ speaker }: { speaker: string | undefined }) {
  const ring = (who: string) =>
    speaker === who ? 'border-red-400 shadow-[0_0_18px_rgba(248,113,113,0.45)]' : 'border-slate-600/70';
  return (
    <div data-testid="cinematic-stream-split" className="absolute inset-0">
      {/* The third window: the 3D scene shows through, everything around it is the stream layout. */}
      <div
        className={`absolute top-[calc(var(--cine-bar)+2.5vh)] right-[2.5vw] bottom-[34vh] left-[31vw] border-2 ${ring('fagatka')} transition-[border-color,box-shadow] duration-300 phone-land:bottom-[38vh]`}
        style={{ boxShadow: '0 0 0 100vmax rgba(4, 6, 10, 0.86)' }}
      >
        <div className="absolute top-2 left-2 flex items-center gap-2 bg-black/55 px-2 py-1 font-mono text-[10px] font-bold tracking-widest text-white/90">
          <span className="h-2 w-2 animate-rec-blink rounded-full bg-red-500" />
          {t('KAM 1 · FAGATKA · POZIOM -2')}
        </div>
      </div>
      <div className="absolute top-[calc(var(--cine-bar)+2.5vh)] bottom-[34vh] left-[2.5vw] flex w-[26.5vw] flex-col gap-[1.6vh] phone-land:bottom-[38vh]">
        <div
          className={`relative flex-1 overflow-hidden border-2 ${ring('kondzio')} transition-[border-color,box-shadow] duration-300`}
          style={{
            background:
              'radial-gradient(circle at 50% 38%, rgba(196,181,253,0.55), rgba(109,40,217,0.55) 38%, rgba(30,10,60,0.95) 75%)',
          }}
        >
          {/* A silhouette in the Sector Alpha studio */}
          <div className="absolute bottom-0 left-1/2 h-[46%] w-[46%] -translate-x-1/2 rounded-t-[50%] bg-[#1e1036]/90" />
          <div className="absolute bottom-[40%] left-1/2 aspect-square h-[30%] -translate-x-1/2 rounded-full bg-[#1e1036]/90" />
          <div className="absolute top-1.5 left-2 font-mono text-[10px] font-bold tracking-widest text-violet-100/90">
            {t('KONDZIO · SEKTOR ALFA')}
          </div>
          <div className="absolute right-2 bottom-1.5 font-mono text-[9px] text-violet-200/80">{t('♪ cyfrowa harmonia')}</div>
        </div>
        <div className={`relative flex-1 overflow-hidden border-2 bg-[#0b0803] ${ring('flager')} transition-[border-color,box-shadow] duration-300`}>
          <Oscilloscope />
          <div className="absolute top-1.5 left-2 font-mono text-[10px] font-bold tracking-widest text-amber-300/90">
            {t('FLAGER · WIZJER · AUDIO')}
          </div>
        </div>
      </div>
      <div className="absolute top-[calc(var(--cine-bar)+0.4vh)] right-[2.5vw] left-[2.5vw] flex items-center justify-between">
        <span className="font-mono text-[11px] font-bold tracking-[0.3em] text-violet-200/90 phone-land:text-[9px]">
          {t('PROGRAM PIONIZACJA · LIVE')}
        </span>
        <RecBadge />
      </div>
    </div>
  );
}

export function CinematicOverlay() {
  const { nodeId, cue } = useCinematicCue();
  const active = Boolean(cue);
  const letterbox = active && cue?.letterbox !== false;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('cinematic-on', active);
    return () => root.classList.remove('cinematic-on');
  }, [active]);

  const speaker = nodeId ? DIALOGUES[nodeId]?.speaker : undefined;

  return (
    <div
      data-testid="cinematic-overlay"
      data-cinematic-node={nodeId ?? ''}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[25] [--cine-bar:9vh] phone-land:[--cine-bar:7vh]"
    >
      <div
        data-testid="cinematic-letterbox"
        className="absolute inset-x-0 top-0 bg-black transition-[height] duration-700 ease-out"
        style={{ height: letterbox ? 'var(--cine-bar)' : 0 }}
      />
      <div
        className="absolute inset-x-0 bottom-0 bg-black transition-[height] duration-700 ease-out"
        style={{ height: letterbox ? 'var(--cine-bar)' : 0 }}
      />
      {cue?.overlay === 'rec' && (
        <div className="absolute top-[calc(var(--cine-bar)+1.2vh)] right-[3vw] animate-fade-in">
          <RecBadge />
        </div>
      )}
      {cue?.overlay === 'stream_split' && <StreamSplit speaker={speaker} />}
      {cue?.overlay === 'rust_vignette' && (
        <div
          data-testid="cinematic-rust"
          className="absolute inset-0 animate-rust-pulse"
          style={{
            background:
              'radial-gradient(ellipse at 50% 45%, transparent 42%, rgba(127,29,29,0.35) 70%, rgba(69,10,10,0.82) 100%)',
          }}
        >
          <div className="absolute top-0 bottom-0 left-[62%] w-[3px] bg-gradient-to-b from-transparent via-red-700/70 to-transparent blur-[1px]" />
        </div>
      )}
    </div>
  );
}
