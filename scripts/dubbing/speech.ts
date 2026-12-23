/**
 * Zamienia napis z ekranu na zapis do czytania (liczby, skróty, kody systemowe)
 * i przelicza czasy znaków z ElevenLabs na `cues` napisów. Czysta logika, bez sieci.
 */
import type { SpeakerId } from '../../src/assets/portraits';
import { splitSubtitles } from '../../src/game/subtitles';
import type { VoiceCueDef } from '../../src/game/voice';
import type { VoiceLine } from '../../src/game/voiceLines';

export type EffectId = 'none' | 'radio' | 'hologram' | 'witek' | 'implant';

export interface Direction {
  /** Tagi reżyserskie v4 na początku kwestii, np. `[whispers]`. */
  tag?: string;
  /** Podmiany tylko dla tej kwestii: fragment napisu → jak go przeczytać. */
  say?: Record<string, string>;
  effect?: EffectId;
}

export interface Speech {
  /** Tekst wysyłany do syntezy. */
  text: string;
  /** Dla każdego napisu zakres znaków w `text`. */
  segments: { start: number; end: number }[];
}

type Rule = [RegExp, string | ((...m: string[]) => string)];

/** Mechanika w nawiasie jest dla oczu, nie dla aktora. Narrator-implant ją czyta. */
const MECHANICS: Rule = [/\s*\([+-]\d+%?\s*(?:HEP|XP|K)\b[^)]*\)/g, ''];

const COMMON: Rule[] = [
  // Nawiasy kwadratowe byłyby dla v4 tagiem reżyserskim.
  [/\s*\[[A-Z]\](?=[\s.,!?]|$)/g, ''],
  [/[[\]]/g, ''],
  [/^>\s*/gm, ''],
  [/\s*>\s*/g, ' '],
  [/\s*(?:\/\/|→|·)\s*/g, ', '],
  [/`/g, ''],
  [/0xW1T3K/g, 'zero iks Witek'],
  [/W1TEK/g, 'Witek'],
  [/_/g, ' '],
];

const PL: Rule[] = [
  [/hosts\.alfablok/g, 'hosts kropka alfablok'],
  [/\.(LOG|txt)\b/g, (_, ext) => ` kropka ${ext === 'txt' ? 'te-iks-te' : 'log'}`],
  [/\b202004\b/g, 'dwadzieścia, dwadzieścia, zero cztery'],
  [/\bInPost-2026\b/g, 'InPost 2026'],
  [/\bMX-31\b/g, 'em-iks trzydzieści jeden'],
  [/\b[Oo] 20:00\b/g, (m) => `${m[0]} dwudziestej`],
  [/\b20:00[–-]22:47\b/g, 'od dwudziestej do dwudziestej drugiej czterdzieści siedem'],
  [/\b20:00\b/g, 'dwudziesta'],
  [/\b22:47\b/g, 'dwudziesta druga czterdzieści siedem'],
  [/\b6:30\b/g, 'szóstej trzydzieści'],
  [/(^|[\s(„])-(\d)/g, '$1minus $2'],
  [/(^|[\s(„])\+(\d)/g, '$1plus $2'],
  [/(\d)\.(\d)%/g, '$1 i $2 dziesiąte procent'],
  [/(\d)%/g, '$1 procent'],
  [/(\d) K\b/g, '$1 kredytów'],
  [/(\d) ?Ω/g, '$1 omów'],
  [/(\d) ?°C/g, '$1 stopni'],
  [/(\d) ?GB\b/g, '$1 gigabajtów'],
  [/(\d)V\b/g, '$1 woltów'],
  [/(\d{3})p\b/g, '$1 pe'],
  [/\b4B\b/g, 'cztery be'],
  [/\b4C\b/g, 'cztery ce'],
  [/\b1080 Ti\b/g, 'tysiąc osiemdziesiąt ti-aj'],
  [/\bGTX\b/g, 'gie-te-iks'],
  [/\bDDR4\b/g, 'de-de-er cztery'],
  [/\bGDDR5X\b/g, 'gie-de-de-er pięć iks'],
  [/\bGP102\b/g, 'gie-pe sto dwa'],
  [/\bUSB-C\b/g, 'u-es-be ce'],
  [/\bUSB\b/g, 'u-es-be'],
  [/\bSSD\b/g, 'es-es-de'],
  [/\bDRM(?=\b|-)/g, 'de-er-em'],
  [/\bGPS\b/g, 'dżi-pi-es'],
  [/\bCRT\b/g, 'ce-er-te'],
  [/\bBGA\b/g, 'be-gie-a'],
  [/\bIP\b/g, 'aj-pi'],
  [/\bMAC\b/g, 'mak'],
  [/\bSATA\b/g, 'sata'],
  [/\bHEP\b/g, 'hep'],
  [/\bPUBG\b/g, 'pabdżi'],
  [/\bSOS\b/g, 'es-o-es'],
  [/\bIII\b/g, 'trzeci'],
  [/\bII\b/g, 'drugi'],
  [/\bIV\b/g, 'czwarty'],
  [/HyperQuantumCPU/g, 'Hajper Kwantum ce-pe-u'],
];

const EN_RULES: Rule[] = [
  [/(^|[\s(“])-(\d)/g, '$1minus $2'],
  [/(\d) K\b/g, '$1 credits'],
  [/(\d) ?Ω/g, '$1 ohm'],
  [/HyperQuantumCPU/g, 'Hyper Quantum CPU'],
];

/** Kapitaliki są na ekranie krzykiem lub alertem; dla syntezy to zwykłe słowa. */
const NAMES = /^(?:WITE?K|FAGATK|FLAGER|KONDZI|JULEK|JULK|SEKTOR|OMEGA)/;
const UNSHOUT: Rule = [
  /\p{Lu}{2,}(?:-\p{Lu}{2,})*/gu,
  (w) => (NAMES.test(w) ? w[0] + w.slice(1).toLowerCase() : w.toLowerCase()),
];
/** Napis bez kropki, po którym zaczyna się nowe zdanie (alerty w osobnych wierszach). */
const startsSentence = (s: string | undefined): boolean => !!s && /^[>„“"—\s]*[\p{Lu}\d[]/u.test(s);

function applyRules(text: string, rules: Rule[]): string {
  return rules.reduce((s, [re, to]) => s.replace(re, to as string), text);
}

export function toSpeech(text: string, lang: 'pl' | 'en', speaker: SpeakerId, say: Record<string, string> = {}): string {
  let s = text;
  for (const [from, to] of Object.entries(say)) s = s.split(from).join(to);
  s = applyRules(s, speaker === 'system' ? COMMON : [MECHANICS, ...COMMON]);
  s = applyRules(s, lang === 'pl' ? [...PL, UNSHOUT] : EN_RULES);
  return s
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/^[\s,]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildSpeech(line: VoiceLine, lang: 'pl' | 'en', direction: Direction = {}): Speech {
  let text = direction.tag ? `${direction.tag} ` : '';
  const segments: Speech['segments'] = [];
  const subtitles = splitSubtitles(line.text);
  // Końce wierszy w tekście złączonym spacjami; napis urwany w środku zdania kropki nie dostaje.
  const rowEnds = new Set<number>();
  let rowEnd = -1;
  for (const row of line.text.split('\n').map((r) => r.replace(/\s+/g, ' ').trim()).filter(Boolean)) {
    rowEnd += row.length + 1;
    rowEnds.add(rowEnd);
  }
  let shown = -1;
  for (const [i, subtitle] of subtitles.entries()) {
    shown += subtitle.length + 1;
    let spoken = toSpeech(subtitle, lang, line.speaker, direction.say);
    if (startsSentence(subtitle)) spoken = spoken.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
    if (/[\p{L}\d]$/u.test(spoken) && rowEnds.has(shown) && startsSentence(subtitles[i + 1])) spoken += '.';
    const start = text.length;
    text += spoken;
    segments.push({ start, end: text.length });
    if (spoken) text += ' ';
  }
  return { text: text.trimEnd(), segments };
}

export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

/** Wtyczka ElevenLabs podaje czasy słów, nie znaków: rozkładamy je równo wewnątrz słowa. */
export function alignmentFromWords(words: { text: string; start: number; end: number }[]): Alignment {
  const out: Alignment = { characters: [], character_start_times_seconds: [], character_end_times_seconds: [] };
  for (const { text, start, end } of words) {
    const step = (end - start) / Math.max(1, text.length);
    for (let i = 0; i < text.length; i++) {
      out.characters.push(text[i]);
      out.character_start_times_seconds.push(start + i * step);
      out.character_end_times_seconds.push(start + (i + 1) * step);
    }
  }
  return out;
}

/**
 * Pozycja każdego znaku `text` w `alignment.characters`. Usługa może oddać tekst
 * z tagami albo bez nich, więc przy różnicy pomijamy tagi. `null`, gdy nic nie pasuje.
 */
function mapCharacters(text: string, characters: string[]): (number | undefined)[] | null {
  const given = characters.join('');
  const tryMap = (isTag: (i: number) => boolean): (number | undefined)[] | null => {
    const out: (number | undefined)[] = [];
    let j = 0;
    for (let i = 0; i < text.length; i++) {
      if (/\s/.test(text[i]) || isTag(i)) continue;
      while (j < characters.length && /^\s*$/.test(characters[j])) j++;
      if (characters[j] !== text[i]) return null;
      out[i] = j++;
    }
    return out;
  };
  if (!given) return null;
  const tags = [...text.matchAll(/\[[^\]]*\]/g)].map((m) => [m.index, m.index + m[0].length]);
  return tryMap(() => false) ?? tryMap((i) => tags.some(([a, b]) => i >= a && i < b));
}

export interface Timing {
  /** Fragment surowego nagrania, który zostaje (sekundy). */
  trim: { start: number; end: number };
  /** Czasy napisów po przycięciu. */
  cues: VoiceCueDef[];
}

const LEAD = 0.08;
const TAIL = 0.3;

/** `duration` — długość surowego pliku. `null`, gdy czasów nie da się dopasować. */
export function computeTiming(speech: Speech, alignment: Alignment | null, duration: number): Timing | null {
  if (!alignment) return null;
  const map = mapCharacters(speech.text, alignment.characters);
  if (!map) return null;
  const { character_start_times_seconds: from, character_end_times_seconds: to } = alignment;

  const spoken = speech.segments.map(({ start, end }) => {
    let a = Infinity;
    let b = -Infinity;
    for (let i = start; i < end; i++) {
      const j = map[i];
      if (j === undefined) continue;
      a = Math.min(a, from[j]);
      b = Math.max(b, to[j]);
    }
    return Number.isFinite(a) ? { a, b } : null;
  });
  const voiced = spoken.filter((s) => s !== null);
  if (voiced.length === 0) return null;

  // Tag na początku (śmiech, westchnienie) gra przed pierwszym słowem, więc go nie ucinamy.
  const hasLeadTag = speech.segments[0].start > 0;
  const start = hasLeadTag ? 0 : Math.max(0, voiced[0].a - LEAD);
  const end = Math.min(duration, voiced[voiced.length - 1].b + TAIL);
  const round = (n: number) => Math.round(n * 1000) / 1000;

  // Napis trwa do początku następnego, żeby ekran nie migał w pauzach.
  const starts: number[] = [];
  let next = end;
  for (let i = spoken.length - 1; i >= 0; i--) {
    starts[i] = spoken[i]?.a ?? next;
    next = starts[i];
  }
  starts[0] = start;
  const cues = starts.map((s, i) => ({
    start: round(s - start),
    end: round((starts[i + 1] ?? end) - start),
  }));
  return { trim: { start: round(start), end: round(end) }, cues };
}

export interface Pause {
  start: number;
  end: number;
}

/** O ile sekund pauza może odbiegać od szacunku, żeby uznać ją za granicę napisów. */
const PAUSE_REACH = 1.2;

/**
 * Czasy napisów, gdy usługa nie podała czasów słów: granicę szacujemy z liczby znaków,
 * a potem przesuwamy na koniec najbliższej pauzy w nagraniu.
 */
export function timingFromPauses(speech: Speech, pauses: Pause[], duration: number): Timing {
  const lead = pauses.find((p) => p.start <= 0.05);
  const tail = pauses.find((p) => p.end >= duration - 0.05);
  const first = lead?.end ?? 0;
  const last = tail && tail !== lead ? tail.start : duration;
  const hasLeadTag = speech.segments[0].start > 0;
  const start = hasLeadTag ? 0 : Math.max(0, first - LEAD);
  const end = Math.min(duration, last + TAIL);

  const inner = pauses.filter((p) => p.start > first && p.end < last);
  const lengths = speech.segments.map((s) => s.end - s.start);
  const total = lengths.reduce((a, b) => a + b, 0);
  const starts = [start];
  let left = total;
  for (let i = 1; i < lengths.length; i++) {
    // Liczymy od ostatniej znalezionej granicy, żeby błąd się nie przenosił.
    const from = i === 1 ? first : starts[i - 1];
    const guess = from + ((last - from) * lengths[i - 1]) / left;
    left -= lengths[i - 1];
    const near = inner
      .filter((p) => p.end > starts[i - 1] && Math.abs(p.end - guess) <= PAUSE_REACH)
      // Długa pauza częściej oddziela zdania niż krótka tuż obok szacunku.
      .sort((a, b) => Math.abs(a.end - guess) - (a.end - a.start) - (Math.abs(b.end - guess) - (b.end - b.start)))[0];
    starts.push(Math.max(starts[i - 1], near?.end ?? guess));
  }
  const round = (n: number) => Math.round(n * 1000) / 1000;
  const cues = starts.map((s, i) => ({ start: round(s - start), end: round((starts[i + 1] ?? end) - start) }));
  return { trim: { start: round(start), end: round(end) }, cues };
}
