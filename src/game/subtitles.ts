/**
 * Dzieli kwestie dialogowe na krótkie napisy (jedno zdanie lub fraza na raz)
 * i wylicza, jak długo każdy napis ma być na ekranie: z czasu nagrania głosu,
 * jawnych znaczników z dubbingu albo z tempa czytania.
 */

/** Napis dłuższy niż tyle znaków dzielimy przy przecinku/myślniku. */
export const SUBTITLE_MAX_CHARS = 110;
/** Krótkie wtrącenia („Co?”, „No.”) sklejamy z sąsiadem do takiej długości. */
const MERGE_SHORT_BELOW = 26;
const MERGE_MAX_CHARS = 72;
const MIN_SPLIT_PART = 24;

const OPENING_QUOTES = '„«"(“';
const CLOSING_QUOTES = '”»")’\'';
const TERMINATORS = '.!?…';
const ABBREVIATIONS = new Set([
  'np', 'tzw', 'tj', 'dr', 'ul', 'nr', 'wg', 'św', 'godz', 'ok', 'tzn', 'prof', 'inż', 'mgr', 'pt',
  'vs', 'etc', 'eg', 'ie', 'approx',
]);

function normalizeWhitespace(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim();
}

function isUpperStart(ch: string | undefined): boolean {
  if (!ch) return false;
  if (OPENING_QUOTES.includes(ch) || ch === '—' || ch === '-' || ch === '[' || ch === '*') return true;
  if (/[0-9]/.test(ch)) return true;
  return ch !== ch.toLowerCase() && ch === ch.toUpperCase();
}

function precedingWord(text: string, end: number): string {
  let i = end - 1;
  while (i >= 0 && /[\p{L}]/u.test(text[i])) i--;
  return text.slice(i + 1, end);
}

/** Dzieli tekst na zdania, nie rozbijając cytatów, skrótów i wielokropków w środku zdania. */
function splitSentences(paragraph: string): string[] {
  const out: string[] = [];
  let start = 0;
  let quoteDepth = 0;
  let i = 0;
  while (i < paragraph.length) {
    const ch = paragraph[i];
    if (ch === '„' || ch === '«' || ch === '“') quoteDepth++;
    else if ((ch === '”' || ch === '»') && quoteDepth > 0) quoteDepth--;

    if (!TERMINATORS.includes(ch)) {
      i++;
      continue;
    }

    const termStart = i;
    let j = i;
    while (j < paragraph.length && TERMINATORS.includes(paragraph[j])) j++;
    // Cudzysłów zamykający zaraz po kropce należy jeszcze do zdania.
    while (j < paragraph.length && CLOSING_QUOTES.includes(paragraph[j])) {
      if ((paragraph[j] === '”' || paragraph[j] === '»') && quoteDepth > 0) quoteDepth--;
      j++;
    }
    const afterSpace = paragraph[j] === ' ';
    const next = paragraph[j + 1];

    let isBreak = afterSpace && quoteDepth === 0 && isUpperStart(next);
    if (isBreak && paragraph[termStart] === '.' && j - termStart === 1) {
      const word = precedingWord(paragraph, termStart);
      if (ABBREVIATIONS.has(word.toLowerCase()) && word === word.toLowerCase()) isBreak = false;
      // „2031 r. To...” — skrót roku po liczbie.
      if (word === 'r' && /\d/.test(paragraph[termStart - 3] ?? '')) isBreak = false;
    }

    if (isBreak) {
      out.push(paragraph.slice(start, j).trim());
      start = j + 1;
    }
    i = j;
  }
  const tail = paragraph.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

/** Miejsca, w których wolno przeciąć za długie zdanie (indeks = koniec lewej części). */
function clauseBreakPoints(sentence: string): number[] {
  const points: number[] = [];
  const re = /(,|;|:|\.\.\.|…) | (—|–|-) | \/\/ /g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sentence)) !== null) {
    if (m[2] || m[0].startsWith(' //')) points.push(m.index); // przed myślnikiem
    else points.push(m.index + m[0].length - 1); // po przecinku
  }
  return points;
}

function splitLong(sentence: string): string[] {
  if (sentence.length <= SUBTITLE_MAX_CHARS) return [sentence];
  const mid = sentence.length / 2;
  const candidates = clauseBreakPoints(sentence).filter(
    (p) => p >= MIN_SPLIT_PART && sentence.length - p >= MIN_SPLIT_PART
  );
  let cut = -1;
  if (candidates.length > 0) {
    cut = candidates.reduce((best, p) => (Math.abs(p - mid) < Math.abs(best - mid) ? p : best));
  } else {
    // Brak przecinków — tniemy na spacji najbliżej środka.
    let bestDist = Infinity;
    for (let k = 0; k < sentence.length; k++) {
      if (sentence[k] === ' ' && Math.abs(k - mid) < bestDist) {
        bestDist = Math.abs(k - mid);
        cut = k;
      }
    }
  }
  if (cut <= 0) return [sentence];
  const left = sentence.slice(0, cut).trim();
  const right = sentence.slice(cut).trim();
  if (!left || !right) return [sentence];
  return [...splitLong(left), ...splitLong(right)];
}

function mergeShort(parts: string[]): string[] {
  const out: string[] = [];
  for (const part of parts) {
    const prev = out[out.length - 1];
    if (
      prev !== undefined &&
      (prev.length < MERGE_SHORT_BELOW || part.length < MERGE_SHORT_BELOW) &&
      prev.length + 1 + part.length <= MERGE_MAX_CHARS
    ) {
      out[out.length - 1] = `${prev} ${part}`;
    } else {
      out.push(part);
    }
  }
  return out;
}

/**
 * Dzieli kwestię na napisy: zdania, za długie zdania przy przecinkach,
 * bardzo krótkie wtrącenia sklejone z sąsiadem. Treść się nie zmienia —
 * `lines.join(' ')` daje tekst z ujednoliconymi odstępami.
 */
export function splitSubtitles(text: string): string[] {
  const normalized = normalizeWhitespace(text);
  if (!normalized) return [];
  const paragraphs = normalized.split(/\s*\n+\s*/).filter(Boolean);
  const sentences = paragraphs.flatMap(splitSentences);
  return mergeShort(sentences.flatMap(splitLong));
}

/** Czas czytania napisu bez głosu (ms). */
export function estimateCueMs(line: string): number {
  return Math.max(1600, Math.min(7000, 1100 + line.length * 55));
}

export interface SubtitleCue {
  /** Początek napisu w ms od startu kwestii. */
  start: number;
  /** Koniec napisu w ms od startu kwestii. */
  end: number;
}

/** Waga napisu przy dzieleniu nagrania: znaki + pauza oddechowa na końcu zdania. */
function speechWeight(line: string): number {
  const pause = /[.!?…]["”»)]*$/.test(line) ? 8 : /[,;:—–-]$/.test(line) ? 4 : 2;
  return line.length + pause;
}

/**
 * Oś czasu napisów kwestii:
 * 1. jawne znaczniki z dubbingu (sekundy), gdy pasują liczbą do napisów;
 * 2. nagranie o znanej długości — podział proporcjonalny do długości zdań;
 * 3. bez głosu — tempo czytania.
 */
export function buildCueTimeline(
  lines: string[],
  audioDurationSec: number | null,
  explicitCues?: ReadonlyArray<{ start: number; end: number }>
): SubtitleCue[] {
  if (lines.length === 0) return [];
  if (explicitCues && explicitCues.length === lines.length) {
    return explicitCues.map((c) => ({ start: c.start * 1000, end: c.end * 1000 }));
  }
  if (audioDurationSec !== null && Number.isFinite(audioDurationSec) && audioDurationSec > 0) {
    const total = audioDurationSec * 1000;
    const weights = lines.map(speechWeight);
    const sum = weights.reduce((a, b) => a + b, 0);
    let t = 0;
    return weights.map((w) => {
      const start = t;
      t += (w / sum) * total;
      return { start, end: t };
    });
  }
  let t = 0;
  return lines.map((line) => {
    const start = t;
    t += estimateCueMs(line);
    return { start, end: t };
  });
}

/** Indeks napisu, który powinien być widoczny w chwili `elapsedMs` (ostatni po końcu). */
export function cueIndexAt(timeline: SubtitleCue[], elapsedMs: number): number {
  if (timeline.length === 0) return -1;
  for (let i = 0; i < timeline.length; i++) {
    if (elapsedMs < timeline[i].end) return i;
  }
  return timeline.length - 1;
}
