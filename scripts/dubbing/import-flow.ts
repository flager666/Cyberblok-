/**
 * Nagrania zrobione przez wtyczkę ElevenLabs (bez klucza API) → pliki gry.
 *
 *   npx tsx scripts/dubbing/import-flow.ts wynik.json [--match ^act1_] [--retake]
 *
 * `wynik.json` to odpowiedź narzędzia `creative_get_flow_run_status`. Czasy słów są w niej
 * tylko dla 20 nagrań z jednego węzła; dla reszty napisy wyznaczamy z pauz w nagraniu.
 * Kwestię rozpoznajemy po głosie i dokładnym tekście. Nic nie generuje i nic nie kosztuje.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { listVoiceLines } from '../../src/game/voiceLines';
import { audioDuration, silences } from './audio';
import { finishTake } from './finish';
import { effectFor, loadDirections, loadTakes, loadVoices, outFile, rawFile, saveTakes, writeManifest } from './project';
import { alignmentFromWords, buildSpeech, computeTiming, timingFromPauses } from './speech';

interface Media {
  generation_id: string;
  url: string;
  master_url?: string;
  prompt: string;
  voice?: { voice_id: string };
  words?: { text: string; type: string; start: number; end: number }[];
}

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: { match: { type: 'string' }, retake: { type: 'boolean', default: false } },
});
if (positionals.length === 0) throw new Error('Podaj plik z odpowiedzią creative_get_flow_run_status');

const lang = 'pl';
const voices = loadVoices();
const directions = loadDirections(lang);
const allTakes = loadTakes();
const takes = (allTakes[lang] ??= {});
const lines = listVoiceLines(lang).filter((l) => !args.match || new RegExp(args.match).test(l.id));
/** Długie teksty w `generations` są obcięte do tylu znaków. */
const PROMPT_CUT = 200;

interface Result {
  media: Media[];
  generations?: { id: string; model_id: string; status: string; prompt?: string; content_url?: string }[];
}

/** Nagrania z czasami słów, a za nimi pozostałe z listy `generations`. */
function readMedia(file: string): Media[] {
  const result = JSON.parse(fs.readFileSync(file, 'utf8')) as Result;
  const sessionOf = (url: string) => url.split('/content_generation/')[1]?.split('/')[0];
  const voiceBySession = new Map(result.media.map((m) => [sessionOf(m.url), m.voice]));
  const known = new Set(result.media.map((m) => m.generation_id));
  const rest = (result.generations ?? []).flatMap((g) =>
    g.status === 'completed' && g.prompt && g.content_url && !known.has(g.id)
      ? [{ generation_id: g.id, url: g.content_url, prompt: g.prompt, voice: voiceBySession.get(sessionOf(g.content_url)) }]
      : [],
  );
  return [...result.media, ...rest];
}

const media = positionals.flatMap(readMedia);

const used = new Set<string>();
let added = 0;
for (const m of media) {
  // Ten sam tekst może wystąpić w kilku kwestiach: jedno nagranie obsługuje wszystkie.
  const prompt = m.prompt.trim();
  const matching = lines.filter((l) => {
    if (voices[l.speaker]?.voiceId !== m.voice?.voice_id) return false;
    const text = buildSpeech(l, lang, directions[l.id]).text;
    return text === prompt || (!m.words && m.prompt.length >= PROMPT_CUT && text.startsWith(prompt));
  });
  // Obcięty tekst pasujący do różnych kwestii nic nie mówi o tym, którą nagrano.
  if (new Set(matching.map((l) => buildSpeech(l, lang, directions[l.id]).text)).size > 1) continue;
  if (matching.length) used.add(m.generation_id);
  for (const line of matching) {
    const old = takes[line.id];
    if (old?.requestId === m.generation_id) continue;
    if (old && old.textHash === line.textHash && fs.existsSync(outFile(lang, line.id)) && !args.retake) continue;
    const raw = rawFile(lang, line.id);
    fs.mkdirSync(path.dirname(raw), { recursive: true });
    execFileSync('curl', ['-sSf', '--retry', '4', '--retry-all-errors', '-m', '60', '-o', raw, m.master_url ?? m.url]);
    const speech = buildSpeech(line, lang, directions[line.id]);
    const words = (m.words ?? []).filter((w) => w.type === 'word');
    const timing = words.length
      ? computeTiming(speech, alignmentFromWords(words), audioDuration(raw))
      : timingFromPauses(speech, silences(raw), audioDuration(raw));
    const voice = voices[line.speaker]!;
    const take = finishTake(lang, line, {
      textHash: line.textHash,
      speech: speech.text,
      voiceId: voice.voiceId!,
      take: (old?.take ?? 0) + 1,
      requestId: m.generation_id,
      duration: 0,
      trim: timing?.trim ?? null,
      cues: timing?.cues ?? null,
      effect: effectFor(line, voice, directions[line.id]),
      issues: [],
    });
    takes[line.id] = take;
    saveTakes(allTakes);
    writeManifest(allTakes);
    added++;
    console.log(`✓ ${line.id} ${take.duration.toFixed(1)} s${take.issues.length ? ` — ${take.issues.join('; ')}` : ''}`);
  }
}
const unknown = media.filter((m) => !used.has(m.generation_id));
console.log(`Dodano ${added} z ${media.length} nagrań.`);
for (const m of unknown) console.log(`? bez pasującej kwestii: ${m.prompt.slice(0, 80)}`);
if (unknown.length) process.exitCode = 1;
