import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DANEK_DIALOGUES } from './danekQuest';
import { DIALOGUES } from './script';
import {
  SUBTITLE_MAX_CHARS,
  buildCueTimeline,
  cueIndexAt,
  estimateCueMs,
  splitSubtitles,
} from './subtitles';

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

test('splitSubtitles dzieli po zdaniach', () => {
  assert.deepEqual(
    splitSubtitles('Zimny impuls przebiega przez nerw wzrokowy. Nad głową mruga czerwona dioda awaryjna.'),
    ['Zimny impuls przebiega przez nerw wzrokowy.', 'Nad głową mruga czerwona dioda awaryjna.']
  );
});

test('splitSubtitles nie tnie cytatów, wielokropków w zdaniu ani skrótów', () => {
  const quoted = splitSubtitles(
    '„Nie bądź jak Julek... Julek to stan umysłu...” Kurde, ale mocny przekaz! Masz tu trzydzieści kredytów za kalibrację.'
  );
  assert.equal(quoted[0], '„Nie bądź jak Julek... Julek to stan umysłu...”');
  assert.ok(quoted[1].startsWith('Kurde, ale mocny przekaz!'));

  const ellipsis = splitSubtitles('Czekaj... jak długo ja tu siedziałem? Głowa mnie pęka od tego szumu w kablach.');
  assert.equal(ellipsis[0], 'Czekaj... jak długo ja tu siedziałem?');

  const abbrev = splitSubtitles('To było w 2031 r. Wtedy wszystko padło, np. Sektor Alfa i cała sieć na dzielnicy.');
  assert.equal(abbrev.length, 1);
});

test('splitSubtitles tnie za długie zdania przy przecinku lub myślniku', () => {
  const long =
    'Ostatnia generacja, zanim korporacje wmówiły ludziom, że nie potrzebują wydajności, bo wszystko im „domaluje” jakiś pieprzony Neural Rendering.';
  const lines = splitSubtitles(long);
  assert.ok(lines.length >= 2);
  for (const l of lines) assert.ok(l.length <= SUBTITLE_MAX_CHARS, l);
  assert.equal(norm(lines.join(' ')), norm(long));
});

test('splitSubtitles skleja krótkie wtrącenia', () => {
  assert.deepEqual(splitSubtitles('Co? No dobra.'), ['Co? No dobra.']);
});

test('każdy węzeł dialogu dzieli się bez utraty treści i bez za długich napisów', () => {
  const nodes = [...Object.values(DIALOGUES), ...Object.values(DANEK_DIALOGUES)];
  assert.ok(nodes.length > 200);
  for (const node of nodes) {
    for (const text of [node.text, ...(node.toneVariants ?? []).map((v) => v.text)]) {
      const lines = splitSubtitles(text);
      assert.equal(norm(lines.join(' ')), norm(text), node.id);
      for (const l of lines) assert.ok(l.length <= SUBTITLE_MAX_CHARS + 10, `${node.id}: ${l}`);
    }
  }
});

test('buildCueTimeline bez głosu używa tempa czytania', () => {
  const lines = ['Krótkie zdanie.', 'Trochę dłuższe zdanie do przeczytania na ekranie.'];
  const cues = buildCueTimeline(lines, null);
  assert.equal(cues[0].start, 0);
  assert.equal(cues[0].end, estimateCueMs(lines[0]));
  assert.equal(cues[1].start, cues[0].end);
  assert.ok(cues[1].end - cues[1].start > cues[0].end - cues[0].start);
});

test('buildCueTimeline dzieli nagranie proporcjonalnie i kończy się z nim', () => {
  const lines = ['Raz.', 'To jest znacznie dłuższe zdanie, które zajmie więcej czasu.'];
  const cues = buildCueTimeline(lines, 6);
  assert.equal(cues[0].start, 0);
  assert.ok(Math.abs(cues[1].end - 6000) < 1e-6);
  assert.ok(cues[1].end - cues[1].start > cues[0].end - cues[0].start);
});

test('buildCueTimeline preferuje jawne znaczniki z dubbingu', () => {
  const cues = buildCueTimeline(['A.', 'B.'], 10, [
    { start: 0.2, end: 1.5 },
    { start: 1.8, end: 4 },
  ]);
  assert.deepEqual(cues, [
    { start: 200, end: 1500 },
    { start: 1800, end: 4000 },
  ]);
  // Liczba znaczników nie pasuje — wracamy do podziału nagrania.
  assert.equal(buildCueTimeline(['A.', 'B.'], 4, [{ start: 0, end: 1 }]).length, 2);
});

test('cueIndexAt wybiera bieżący napis i zostaje na ostatnim', () => {
  const cues = [
    { start: 0, end: 1000 },
    { start: 1000, end: 2500 },
  ];
  assert.equal(cueIndexAt(cues, 0), 0);
  assert.equal(cueIndexAt(cues, 1200), 1);
  assert.equal(cueIndexAt(cues, 9999), 1);
  assert.equal(cueIndexAt([], 5), -1);
});
