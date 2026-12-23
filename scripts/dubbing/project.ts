/** Pliki i dane wspólne dla narzędzi dubbingu. */
import fs from 'node:fs';
import path from 'node:path';
import type { SpeakerId } from '../../src/assets/portraits';
import type { VoiceCueDef, VoiceEntry } from '../../src/game/voice';
import { listVoiceLines, type VoiceLine } from '../../src/game/voiceLines';
import type { Direction, EffectId } from './speech';

export type DubLang = 'pl' | 'en';

export const ROOT = path.resolve(import.meta.dirname, '../..');
export const HERE = import.meta.dirname;
/** Surowe nagrania i podglądy: poza repo. */
export const WORK = path.join(ROOT, '.dubbing');
export const VOICE_DIR = path.join(ROOT, 'public/voice');
export const MANIFEST = path.join(VOICE_DIR, 'manifest.json');
const TAKES = path.join(HERE, 'takes.json');
const VOICES = path.join(HERE, 'voices.json');

export interface Voice {
  name: string;
  description: string;
  stability: number;
  effect: EffectId;
  /** Efekt, gdy postać stoi obok, a nie mówi przez łącze. */
  inPersonEffect?: EffectId;
  /** Początki id kwestii, w których postać jest na miejscu. */
  inPerson?: string[];
  voiceId?: string;
}

/** Rejestr ujęć: co nagrano, czym i z jakim wynikiem kontroli. */
export interface Take {
  textHash: string;
  /** Dokładnie to, co poszło do syntezy. */
  speech: string;
  voiceId: string;
  take: number;
  requestId: string | null;
  duration: number;
  trim: { start: number; end: number } | null;
  cues: VoiceCueDef[] | null;
  effect: EffectId;
  /** Uwagi automatycznej kontroli; pusto = w porządku. */
  issues: string[];
}

type Takes = Partial<Record<DubLang, Record<string, Take>>>;

const readJson = <T>(file: string, fallback: T): T =>
  fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as T) : fallback;
const writeJson = (file: string, data: unknown) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`);
};

export const loadVoices = () => readJson<Partial<Record<SpeakerId, Voice>>>(VOICES, {});
export const saveVoices = (v: Partial<Record<SpeakerId, Voice>>) =>
  fs.writeFileSync(VOICES, `${JSON.stringify(v, null, 2)}\n`);
export const loadDirections = (lang: DubLang) =>
  readJson<Record<string, Direction>>(path.join(HERE, lang === 'pl' ? 'directions.json' : `directions.${lang}.json`), {});
export const loadSample = () => readJson<string[]>(path.join(HERE, 'sample.json'), []);
export const loadTakes = () => readJson<Takes>(TAKES, {});
export const saveTakes = (t: Takes) => writeJson(TAKES, t);
export const rawFile = (lang: DubLang, id: string) => path.join(WORK, 'raw', lang, `${id}.mp3`);
export const outFile = (lang: DubLang, id: string) => path.join(VOICE_DIR, lang, `${id}.ogg`);

export function effectFor(line: VoiceLine, voice: Voice, direction: Direction | undefined): EffectId {
  if (direction?.effect) return direction.effect;
  const near = voice.inPerson?.some((p) => line.key.startsWith(p));
  return near ? (voice.inPersonEffect ?? voice.effect) : voice.effect;
}

/** Manifest gry powstaje w całości z rejestru ujęć: tylko aktualne teksty z istniejącym plikiem. */
export function buildManifest(takes: Takes): Record<string, VoiceEntry[]> {
  const manifest: Record<string, VoiceEntry[]> = {};
  for (const lang of ['pl', 'en'] as const) {
    for (const line of listVoiceLines(lang)) {
      const take = takes[lang]?.[line.id];
      if (!take || take.textHash !== line.textHash || !fs.existsSync(outFile(lang, line.id))) continue;
      (manifest[line.key] ??= []).push({
        file: `${lang}/${line.id}.ogg`,
        textHash: take.textHash,
        ...(take.cues ? { cues: take.cues } : {}),
      });
    }
  }
  return manifest;
}

export function writeManifest(takes: Takes): void {
  fs.mkdirSync(VOICE_DIR, { recursive: true });
  fs.writeFileSync(MANIFEST, `${JSON.stringify(buildManifest(takes))}\n`);
}
