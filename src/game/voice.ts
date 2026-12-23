/**
 * Kanał głosu dla dialogów i epilogu.
 *
 * Kolejność źródeł dla kwestii:
 * 1. nagranie z `public/voice/manifest.json` (gdy skrót tekstu pasuje),
 * 2. lektor AI na żywo (`/api/tts`; w aplikacji na telefon go nie ma),
 * 3. brak głosu — napisy na tempie czytania.
 *
 * Format manifestu:
 * {
 *   "intro_wake": { "file": "intro_wake.ogg", "textHash": "1a2b3c4d",
 *                   "cues": [{ "start": 0, "end": 2.4 }, ...] },
 *   "node_z_wariantami": [ { ...wariant A }, { ...wariant B } ]
 * }
 * `file` jest względny wobec `voice/`, `cues` (sekundy) są opcjonalne —
 * jeśli liczbą pasują do napisów, wyznaczają ich czas co do klatki.
 */

import type { SpeakerId } from '../assets/portraits';
import { narrator, prepareDialogueSpeechText } from './narrator';

export interface VoiceCueDef {
  start: number;
  end: number;
}

export interface VoiceEntry {
  file: string;
  textHash: string;
  cues?: VoiceCueDef[];
}

export type VoiceManifest = Record<string, VoiceEntry | VoiceEntry[]>;

/** Skrót FNV-1a (8 znaków hex) z tekstu kwestii — wykrywa nieaktualne nagrania. */
export function hashDialogueText(text: string): string {
  const clean = prepareDialogueSpeechText(text);
  let h = 0x811c9dc5;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export interface RecordedVoice {
  url: string;
  cues?: VoiceCueDef[];
}

/** Nagranie kwestii albo null, gdy go nie ma lub tekst się zmienił. */
export function findRecordedVoice(
  manifest: VoiceManifest | null,
  nodeId: string,
  text: string
): RecordedVoice | null {
  if (!manifest) return null;
  const raw = manifest[nodeId];
  if (!raw) return null;
  const entries = Array.isArray(raw) ? raw : [raw];
  const hash = hashDialogueText(text);
  const match = entries.find((e) => e && typeof e.file === 'string' && e.textHash === hash);
  if (!match) return null;
  return { url: `./voice/${match.file}`, cues: match.cues };
}

let manifestPromise: Promise<VoiceManifest> | null = null;
let manifestCache: VoiceManifest | null = null;

/** Wczytuje manifest nagrań raz na sesję; brak pliku = pusty manifest. */
export function loadVoiceManifest(): Promise<VoiceManifest> {
  if (manifestPromise) return manifestPromise;
  if (typeof fetch === 'undefined') {
    manifestCache = {};
    manifestPromise = Promise.resolve(manifestCache);
    return manifestPromise;
  }
  const task: Promise<VoiceManifest> = fetch('./voice/manifest.json')
    .then((res) => (res.ok ? (res.json() as Promise<unknown>) : {}))
    .catch(() => ({}))
    .then((m) => {
      const manifest: VoiceManifest =
        m && typeof m === 'object' && !Array.isArray(m) ? (m as VoiceManifest) : {};
      manifestCache = manifest;
      return manifest;
    });
  manifestPromise = task;
  return task;
}

/** Manifest, jeśli już wczytany (synchronicznie). */
export function getLoadedVoiceManifest(): VoiceManifest | null {
  return manifestCache;
}

export interface VoiceLineRequest {
  /** Klucz odtwarzania w `narrator` (po nim widok poznaje swoją kwestię). */
  key: string;
  /** Id węzła dialogu albo kwestii epilogu w manifeście. */
  lineId: string;
  /** Tekst w języku gry. */
  text: string;
  speaker: SpeakerId;
  isCancelled: () => boolean;
  /** Czasy napisów z nagrania; `undefined`, gdy czyta lektor na żywo. */
  onCues?: (cues: VoiceCueDef[] | undefined) => void;
}

/** Czyta kwestię najlepszym dostępnym głosem; kończy się, gdy głos ruszył albo go nie ma. */
export async function playVoiceLine({ key, lineId, text, speaker, isCancelled, onCues }: VoiceLineRequest): Promise<void> {
  const manifest = await loadVoiceManifest();
  if (isCancelled()) return;
  const recorded = findRecordedVoice(manifest, lineId, text);
  if (recorded) {
    onCues?.(recorded.cues);
    if ((await narrator.playUrl(key, recorded.url)) || isCancelled()) return;
  }
  onCues?.(undefined);
  await narrator.speak(key, text, speaker);
}

/** Przygotowuje głos następnej kwestii. Nagrania są lokalne, więc dotyczy to tylko lektora na żywo. */
export async function prefetchVoiceLine(lineId: string, text: string, speaker: SpeakerId): Promise<void> {
  if (!findRecordedVoice(await loadVoiceManifest(), lineId, text)) narrator.prefetch(text, speaker);
}
