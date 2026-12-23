/** Obróbka nagrań w ffmpeg: przycięcie, efekt postaci, równa głośność, Opus mono. */
import { execFileSync, spawnSync } from 'node:child_process';
import type { EffectId } from './speech';

const EFFECTS: Record<EffectId, string> = {
  none: '',
  // Łącze implantowe: wąskie pasmo, mocna kompresja, lekki przester.
  radio:
    'highpass=f=320,lowpass=f=3400,acompressor=threshold=-22dB:ratio=6:attack=4:release=90:makeup=5dB,asoftclip=type=tanh:threshold=0.7',
  hologram: 'highpass=f=140,aecho=0.9:0.6:14:0.22,treble=g=2.5:f=5200',
  witek:
    'asetrate=44100*0.94,aresample=44100,atempo=1.0638,aecho=0.85:0.7:55|120:0.28|0.16,bass=g=4:f=110,asoftclip=type=tanh:threshold=0.8',
  implant: 'highpass=f=110,aecho=0.92:0.5:9:0.14',
};

/** Pogłos wybrzmiewa po ostatnim słowie, więc zostawiamy mu miejsce. */
const ECHO_TAIL: Partial<Record<EffectId, number>> = { witek: 0.35 };

export function renderVoice(
  input: string,
  output: string,
  effect: EffectId,
  trim: { start: number; end: number } | null
): void {
  const tail = ECHO_TAIL[effect] ?? 0;
  const chain = [
    trim ? `atrim=start=${trim.start}:end=${trim.end},asetpts=PTS-STARTPTS` : '',
    'aresample=44100',
    trim ? 'afade=t=in:d=0.02' : '',
    tail ? `apad=pad_dur=${tail}` : '',
    EFFECTS[effect],
    'loudnorm=I=-18:TP=-2:LRA=9',
    'aresample=48000',
  ].filter(Boolean);
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-i', input,
    '-af', chain.join(','), '-ac', '1', '-c:a', 'libopus', '-b:a', '40k', '-application', 'voip', output,
  ]);
}

export function audioDuration(file: string): number {
  const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return Number(out.toString().trim());
}

/** Średnia głośność w dB; cisza daje bardzo niską wartość. */
export function meanVolume(file: string): number {
  const cmd = 'ffmpeg -hide_banner -nostats -i "$0" -af volumedetect -f null - 2>&1';
  const out = execFileSync('sh', ['-c', cmd, file]).toString();
  return Number(/mean_volume: (-?[\d.]+)/.exec(out)?.[1] ?? -99);
}

/** Pauzy w nagraniu (do czasów napisów, gdy brak czasów słów). */
export function silences(file: string): { start: number; end: number }[] {
  const log = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'silencedetect=noise=-30dB:d=0.12', '-f', 'null', '-'], {
    encoding: 'utf8',
  }).stderr;
  const starts = [...log.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Math.max(0, Number(m[1])));
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  const total = audioDuration(file);
  return starts.map((start, i) => ({ start, end: ends[i] ?? total }));
}
