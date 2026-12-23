/**
 * Nagrania dubbingu w ElevenLabs. Bez `--go` nic nie wysyła i nic nie kosztuje.
 *
 *   npx tsx scripts/dubbing/generate.ts                    co zostało do nagrania
 *   … --sample | --only id,id | --match ^act1_             wybór kwestii
 *   … --go [--max-chars 8000]                              nagraj (płatne)
 *   … --only id --retake --go                              powtórz ujęcie
 *   … --render                                             nałóż efekty od nowa z surowych plików
 *   … --verify [--go]                                      porównaj nagrania z tekstem (transkrypcja, płatne)
 *   … --check                                              brakujące, nieaktualne i podejrzane nagrania
 *   … --lang en                                            angielska wersja
 *
 * W środowisku z proxy: NODE_USE_ENV_PROXY=1.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { splitSubtitles } from '../../src/game/subtitles';
import { listVoiceLines, type VoiceLine } from '../../src/game/voiceLines';
import { ApiError, callApi, MODEL } from './api';
import { audioDuration, meanVolume, renderVoice } from './audio';
import {
  effectFor, loadDirections, loadSample, loadTakes, loadVoices, outFile, rawFile, saveTakes, writeManifest,
  type DubLang, type Take,
} from './project';
import { reviewTake, transcriptMismatch } from './review';
import { buildSpeech, computeTiming, type Alignment } from './speech';

const { values: args } = parseArgs({
  options: {
    lang: { type: 'string', default: 'pl' },
    go: { type: 'boolean', default: false },
    sample: { type: 'boolean', default: false },
    only: { type: 'string' },
    match: { type: 'string' },
    retake: { type: 'boolean', default: false },
    render: { type: 'boolean', default: false },
    verify: { type: 'boolean', default: false },
    check: { type: 'boolean', default: false },
    'max-chars': { type: 'string', default: '8000' },
  },
});

if (args.lang !== 'pl' && args.lang !== 'en') throw new Error('--lang: pl albo en');
const lang: DubLang = args.lang;
const maxChars = Number(args['max-chars']);
if (!Number.isFinite(maxChars) || maxChars <= 0) throw new Error('--max-chars: liczba większa od zera');

const voices = loadVoices();
const directions = loadDirections(lang);
const allTakes = loadTakes();
const takes = (allTakes[lang] ??= {});
const all = listVoiceLines(lang);

function selectLines(): VoiceLine[] {
  let lines = all;
  if (args.sample) lines = lines.filter((l) => loadSample().includes(l.id));
  if (args.only) {
    const ids = args.only.split(',').map((s) => s.trim());
    const unknown = ids.filter((id) => !all.some((l) => l.id === id));
    if (unknown.length) throw new Error(`Nieznane kwestie: ${unknown.join(', ')}`);
    lines = lines.filter((l) => ids.includes(l.id));
  }
  if (args.match) lines = lines.filter((l) => new RegExp(args.match!).test(l.id));
  return lines;
}

const speechOf = (line: VoiceLine) => buildSpeech(line, lang, directions[line.id]);
const save = () => {
  saveTakes(allTakes);
  writeManifest(allTakes);
};
const isCurrent = (line: VoiceLine) =>
  takes[line.id]?.textHash === line.textHash && fs.existsSync(outFile(lang, line.id));

async function record(line: VoiceLine): Promise<Take> {
  const voice = voices[line.speaker];
  if (!voice?.voiceId) throw new Error(`Brak głosu dla „${line.speaker}” — najpierw cast.ts`);
  const speech = speechOf(line);
  const take = (takes[line.id]?.take ?? 0) + 1;
  const res = await callApi('/v1/text-to-dialogue/with-timestamps?output_format=mp3_44100_128', {
    model_id: MODEL,
    language_code: lang,
    inputs: [{ text: speech.text, voice_id: voice.voiceId }],
    settings: { stability: voice.stability },
    seed: (parseInt(line.textHash, 16) + take) >>> 0,
  });
  const data = (await res.json()) as { audio_base64: string; alignment?: Alignment | null };
  const raw = rawFile(lang, line.id);
  fs.mkdirSync(path.dirname(raw), { recursive: true });
  fs.writeFileSync(raw, Buffer.from(data.audio_base64, 'base64'));

  const timing = computeTiming(speech, data.alignment ?? null, audioDuration(raw));
  const effect = effectFor(line, voice, directions[line.id]);
  return finish(line, {
    textHash: line.textHash,
    speech: speech.text,
    voiceId: voice.voiceId,
    take,
    requestId: res.headers.get('history-item-id') ?? res.headers.get('request-id'),
    duration: 0,
    trim: timing?.trim ?? null,
    cues: timing?.cues ?? null,
    effect,
    issues: [],
  });
}

/** Surowy plik → plik gry, plus automatyczna kontrola. */
function finish(line: VoiceLine, take: Take): Take {
  const out = outFile(lang, line.id);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  renderVoice(rawFile(lang, line.id), out, take.effect, take.trim);
  take.duration = Math.round(audioDuration(out) * 1000) / 1000;
  take.issues = reviewTake({
    speech: take.speech,
    duration: take.duration,
    meanDb: meanVolume(out),
    cues: take.cues,
    subtitles: splitSubtitles(line.text).length,
  });
  return take;
}

async function recordAll(lines: VoiceLine[]): Promise<void> {
  const todo = lines.filter((l) => args.retake || !isCurrent(l));
  const chars = todo.reduce((n, l) => n + speechOf(l).text.length, 0);
  const missing = [...new Set(todo.map((l) => l.speaker))].filter((s) => !voices[s]?.voiceId);
  console.log(`Kwestii: ${lines.length}, do nagrania: ${todo.length}, znaków: ${chars}`);
  if (missing.length) console.log(`Bez wybranego głosu: ${missing.join(', ')}`);
  if (!args.go) {
    console.log('Przebieg na sucho. Nagrywanie (płatne): dodaj --go');
    return;
  }
  if (missing.length) process.exit(1);

  let spent = 0;
  let next = 0;
  let fatal: unknown = null;
  const failed: string[] = [];
  const worker = async () => {
    while (!fatal && next < todo.length) {
      const line = todo[next];
      const cost = speechOf(line).text.length;
      if (spent + cost > maxChars) return;
      next++;
      spent += cost;
      try {
        const take = await record(line);
        takes[line.id] = take;
        save();
        console.log(`✓ ${line.id} ${take.duration.toFixed(1)} s${take.issues.length ? ` — ${take.issues.join('; ')}` : ''}`);
      } catch (err) {
        // Zły klucz albo brak środków: dalsze próby nic nie dadzą.
        if (err instanceof ApiError && [401, 402, 403].includes(err.status)) fatal = err;
        failed.push(line.id);
        console.error(`✗ ${line.id}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  console.log(`Wysłano ok. ${spent} znaków. Zostało: ${todo.length - next}. Nieudane: ${failed.join(', ') || 'brak'}`);
  if (fatal || failed.length) process.exitCode = 1;
}

function renderAll(lines: VoiceLine[]): void {
  let done = 0;
  const lost: string[] = [];
  for (const line of lines) {
    const take = takes[line.id];
    if (!take) continue;
    if (!fs.existsSync(rawFile(lang, line.id))) {
      lost.push(line.id);
      continue;
    }
    const voice = voices[line.speaker];
    if (voice) take.effect = effectFor(line, voice, directions[line.id]);
    finish(line, take);
    done++;
  }
  save();
  console.log(`Przetworzono ${done}. Bez surowego pliku: ${lost.join(', ') || 'brak'}`);
}

async function verifyAll(lines: VoiceLine[]): Promise<void> {
  const todo = lines.filter(isCurrent);
  const seconds = todo.reduce((n, l) => n + takes[l.id].duration, 0);
  console.log(`Do sprawdzenia: ${todo.length} nagrań, ${(seconds / 60).toFixed(1)} min`);
  if (!args.go) return console.log('Przebieg na sucho. Transkrypcja (płatna): dodaj --go');
  for (const line of todo) {
    const form = new FormData();
    form.set('model_id', 'scribe_v3');
    form.set('language_code', lang);
    form.set('numbers_format', 'words');
    form.set('tag_audio_events', 'false');
    const file = fs.existsSync(rawFile(lang, line.id)) ? rawFile(lang, line.id) : outFile(lang, line.id);
    form.set('file', new Blob([fs.readFileSync(file)]), path.basename(file));
    const { text } = (await (await callApi('/v1/speech-to-text', form)).json()) as { text: string };
    const take = takes[line.id];
    take.issues = take.issues.filter((i) => !i.startsWith('inny tekst'));
    const issue = transcriptMismatch(take.speech, text);
    if (issue) {
      take.issues.push(issue);
      console.log(`! ${line.id}: ${issue}\n    słychać: ${text}`);
    }
    save();
  }
}

function check(lines: VoiceLine[]): void {
  const missing = lines.filter((l) => !takes[l.id]);
  const stale = lines.filter((l) => takes[l.id] && takes[l.id].textHash !== l.textHash);
  const lost = lines.filter((l) => takes[l.id] && !fs.existsSync(outFile(lang, l.id)));
  const redirected = lines.filter((l) => isCurrent(l) && takes[l.id].speech !== speechOf(l).text);
  const suspicious = lines.filter((l) => isCurrent(l) && takes[l.id].issues.length > 0);
  const names = (ls: VoiceLine[]) => (ls.length > 0 && ls.length <= 40 ? `: ${ls.map((l) => l.id).join(', ')}` : '');
  console.log(`Nagrane: ${lines.filter(isCurrent).length}/${lines.length}`);
  console.log(`Brak nagrania: ${missing.length}${names(missing)}`);
  console.log(`Zmieniony tekst: ${stale.length}${names(stale)}`);
  console.log(`Zaginiony plik: ${lost.length}${names(lost)}`);
  console.log(`Zmieniona reżyseria lub zapis: ${redirected.length}${names(redirected)}`);
  console.log(`Podejrzane: ${suspicious.length}`);
  for (const l of suspicious) console.log(`  ${l.id}: ${takes[l.id].issues.join('; ')}`);
}

const lines = selectLines();
if (args.check) check(lines);
else if (args.render) renderAll(lines);
else if (args.verify) await verifyAll(lines);
else await recordAll(lines);
