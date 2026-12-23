/** Automatyczna kontrola nagrań. Czysta logika, bez sieci i plików. */
import type { VoiceCueDef } from '../../src/game/voice';

export interface ReviewInput {
  speech: string;
  duration: number;
  meanDb: number;
  cues: VoiceCueDef[] | null;
  subtitles: number;
}

const withoutTags = (s: string) => s.replace(/\[[^\]]*\]/g, ' ');

export function reviewTake({ speech, duration, meanDb, cues, subtitles }: ReviewInput): string[] {
  const issues: string[] = [];
  const spoken = withoutTags(speech).trim();
  const digits = (spoken.match(/\d/g) ?? []).length;
  // Cyfra czytana słowem trwa mniej więcej tyle co sześć liter.
  const perSecond = (spoken.length + digits * 5) / Math.max(0.1, duration);
  if (spoken.length > 25 && perSecond > 24) issues.push(`za szybko lub ucięte (${perSecond.toFixed(0)} zn./s)`);
  if (spoken.length > 25 && perSecond < 7) issues.push(`za wolno lub dogadane (${perSecond.toFixed(0)} zn./s)`);
  if (meanDb < -36) issues.push(`za cicho (${meanDb} dB)`);
  if (!cues) issues.push('brak czasów napisów');
  else if (cues.length !== subtitles) issues.push(`czasów ${cues.length}, napisów ${subtitles}`);
  return issues;
}

const words = (s: string): string[] =>
  withoutTags(s)
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter((w) => w.length > 1);

function editDistance(a: string[], b: string[]): number {
  let prev = b.map((_, i) => i + 1);
  prev.unshift(0);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length];
}

/** `null`, gdy transkrypcja zgadza się z tekstem. Drobne różnice w pisowni są normalne. */
export function transcriptMismatch(speech: string, transcript: string, limit = 0.3): string | null {
  const want = words(speech);
  if (want.length === 0) return null;
  // Liczby słownie w transkrypcji nie mają odpowiednika w tekście z cyframi.
  const slack = (speech.match(/\d+/g) ?? []).length * 4;
  const diff = Math.max(0, editDistance(want, words(transcript)) - slack) / want.length;
  return diff > limit ? `inny tekst (${Math.round(diff * 100)}% słów)` : null;
}
