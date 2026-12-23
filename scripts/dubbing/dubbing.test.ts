import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { splitSubtitles } from '../../src/game/subtitles';
import { listVoiceLines } from '../../src/game/voiceLines';
import { effectFor, loadDirections, loadSample, loadVoices, MANIFEST, VOICE_DIR } from './project';
import { reviewTake, transcriptMismatch } from './review';
import { alignmentFromWords, buildSpeech, computeTiming, timingFromPauses, toSpeech, type Alignment } from './speech';
import type { VoiceEntry } from '../../src/game/voice';

const pl = listVoiceLines('pl');
const line = (id: string) => pl.find((l) => l.id === id)!;

/** Każdy znak trwa 0,1 s; `skip` pomija tagi tak, jak może to zrobić usługa. */
function fakeAlignment(text: string, lead = 0, skipTags = false): Alignment {
  const characters = [...(skipTags ? text.replace(/\[[^\]]*\]\s*/g, '') : text)];
  return {
    characters,
    character_start_times_seconds: characters.map((_, i) => lead + i * 0.1),
    character_end_times_seconds: characters.map((_, i) => lead + (i + 1) * 0.1),
  };
}

test('lista kwestii: unikalne id, epilog i warianty tonu, ta sama liczba po angielsku', () => {
  assert.equal(new Set(pl.map((l) => l.id)).size, pl.length);
  assert.ok(line('ep_21_to_be_continued'));
  assert.ok(pl.some((l) => l.variant && l.id.endsWith('_v1')));
  const en = listVoiceLines('en');
  assert.deepEqual(en.map((l) => l.id), pl.map((l) => l.id));
  assert.notEqual(en[0].textHash, pl[0].textHash);
});

test('każda postać ma obsadę, a reżyseria i próbka wskazują istniejące kwestie', () => {
  const voices = loadVoices();
  for (const l of pl) assert.ok(voices[l.speaker], l.speaker);
  const ids = new Set(pl.map((l) => l.id));
  for (const id of [...Object.keys(loadDirections('pl')), ...loadSample()]) assert.ok(ids.has(id), id);
});

test('Flager mówi przez radio, dopóki nie stoi obok', () => {
  const flager = loadVoices().flager!;
  assert.equal(effectFor(line('act1_intro_2'), flager, undefined), 'radio');
  assert.equal(effectFor(line('act4_crisis_2'), flager, undefined), 'none');
  assert.equal(effectFor(line('act4_crisis_2'), flager, { effect: 'radio' }), 'radio');
});

test('zapis do czytania zamienia skróty i kody, a nawiasy nie udają tagów', () => {
  const say = (s: string) => toSpeech(s, 'pl', 'fagatka');
  assert.equal(say('Poziom -2, drzwi 4B.'), 'Poziom minus 2, drzwi cztery be.');
  assert.equal(say('Widzimy się o 20:00.'), 'Widzimy się o dwudziestej.');
  assert.equal(say('94.2% szans'), '94 i 2 dziesiąte procent szans');
  assert.equal(say('Dzwoni po kopniaku (-15% HEP). Au.'), 'Dzwoni po kopniaku. Au.');
  assert.equal(say('EJ! Co ty robisz?'), 'ej! Co ty robisz?');
  for (const l of pl) {
    const { text } = buildSpeech(l, 'pl');
    assert.doesNotMatch(text, /[[\]_>`→·]|\/\//, l.id);
    assert.ok(text.length > 0 && text.length <= 2000, l.id);
  }
});

test('cues: po jednym na napis, rosnące, z tagiem i bez niego w odpowiedzi', () => {
  for (const l of pl) {
    const speech = buildSpeech(l, 'pl', { tag: '[whispers]' });
    for (const skip of [false, true]) {
      const alignment = fakeAlignment(speech.text, 0.5, skip);
      const total = 0.5 + alignment.characters.length * 0.1 + 1;
      const timing = computeTiming(speech, alignment, total);
      assert.ok(timing, l.id);
      assert.equal(timing.cues.length, splitSubtitles(l.text).length, l.id);
      timing.cues.forEach((c, i) => {
        assert.ok(c.end >= c.start, l.id);
        if (i > 0) assert.equal(c.start, timing.cues[i - 1].end, l.id);
      });
      assert.ok(timing.trim.end <= total);
    }
  }
});

test('cues: przycina ciszę bez tagu, a śmiech z tagu zostawia', () => {
  const l = line('act1_intro_2');
  const plain = buildSpeech(l, 'pl');
  assert.equal(computeTiming(plain, fakeAlignment(plain.text, 1), 99)!.trim.start, 0.92);
  const tagged = buildSpeech(l, 'pl', { tag: '[laughs]' });
  assert.equal(computeTiming(tagged, fakeAlignment(tagged.text, 1, true), 99)!.trim.start, 0);
  assert.equal(computeTiming(plain, fakeAlignment('zupełnie inny tekst'), 99), null);
  assert.equal(computeTiming(plain, null, 99), null);
});

test('kontrola nagrań łapie ucięcie, ciszę i inny tekst', () => {
  const speech = 'Główny światłowód w twoim sektorze leży i kwiczy.';
  const ok = { speech, duration: 3.4, meanDb: -20, cues: [{ start: 0, end: 3.4 }], subtitles: 1 };
  assert.deepEqual(reviewTake(ok), []);
  assert.equal(reviewTake({ ...ok, duration: 1 }).length, 1);
  assert.equal(reviewTake({ ...ok, duration: 12 }).length, 1);
  assert.equal(reviewTake({ ...ok, meanDb: -60, cues: null }).length, 2);
  assert.equal(transcriptMismatch(`[tense] ${speech}`, 'główny światłowód w twoim sektorze leży i kwiczy'), null);
  assert.ok(transcriptMismatch(speech, 'dziękuję za uwagę i do widzenia państwu'));
});

test('manifest gry: każdy wpis ma plik i tyle czasów, ile napisów', () => {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) as Record<string, VoiceEntry[]>;
  const lines = [...pl, ...listVoiceLines('en')];
  for (const [key, entries] of Object.entries(manifest)) {
    for (const e of [entries].flat()) {
      assert.ok(fs.existsSync(path.join(VOICE_DIR, e.file)), e.file);
      const l = lines.find((x) => x.key === key && x.textHash === e.textHash);
      assert.ok(l, `nieaktualne nagranie: ${e.file} (generate.ts --render odświeża manifest)`);
      if (e.cues) assert.equal(e.cues.length, splitSubtitles(l.text).length, e.file);
    }
  }
});

test('czasy słów z wtyczki dają czasy napisów mimo tagu na początku', () => {
  const speech = { text: '[tense] Ten Kondzio? Twój szef.', segments: [{ start: 8, end: 20 }, { start: 21, end: 31 }] };
  const words = [
    { text: '[tense]', start: 0, end: 0.06 }, { text: 'Ten', start: 0.08, end: 0.32 },
    { text: 'Kondzio?', start: 0.48, end: 1.32 }, { text: 'Twój', start: 1.6, end: 1.84 },
    { text: 'szef.', start: 1.92, end: 2.4 },
  ];
  const timing = computeTiming(speech, alignmentFromWords(words), 3);
  assert.deepEqual(timing?.cues, [{ start: 0, end: 1.6 }, { start: 1.6, end: 2.7 }]);
});

test('bez czasów słów granica napisów trafia w pauzę', () => {
  const speech = { text: 'aaaaaaaaaa bbbbbbbbbb', segments: [{ start: 0, end: 10 }, { start: 11, end: 21 }] };
  const { trim, cues } = timingFromPauses(speech, [{ start: 0, end: 0.2 }, { start: 2.3, end: 2.8 }], 4);
  assert.equal(trim.start, 0.12);
  assert.equal(cues.length, 2);
  assert.equal(cues[1].start, 2.68);
});
