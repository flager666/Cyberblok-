import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { SPEAKERS } from '../assets/portraits';
import * as danek from '../game/danekQuest';
import { EPILOGUE_BEATS } from '../game/epilogue';
import { MAPS } from '../game/maps';
import * as rules from '../game/rules';
import { getSlotDisplayTitle } from '../game/saveSlots';
import { DIALOGUES } from '../game/script';
import { matchLinesToCues } from '../game/dialogueGestures';
import { splitSubtitles } from '../game/subtitles';
import { EN } from './en';
import { pickInitialLang } from './index';
import { createTranslator } from './translate';

const POLISH = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
/** Pola danych, które gra pokazuje graczowi. */
const TEXT_FIELDS = new Set([
  'text', 'stageNote', 'label', 'sublabel', 'toast', 'title', 'body', 'name', 'description', 'role',
  'subtitle', 'flavor', 'domain', 'voiceTagline', 'short', 'hint', 'effectLabel', 'reason',
]);

function collect(value: unknown, key: string | null, out: Set<string>): Set<string> {
  if (typeof value === 'string') {
    if (key && TEXT_FIELDS.has(key) && /\p{L}/u.test(value)) out.add(value.trim());
  } else if (Array.isArray(value)) {
    value.forEach((v) => collect(v, key, out));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) collect(v, key === 'toneLabels' ? 'label' : k, out);
  }
  return out;
}

function objectsOf(mod: Record<string, unknown>): unknown[] {
  return Object.values(mod).filter((v) => typeof v === 'object');
}

test('każdy tekst dialogów, epilogu, map i zasad ma angielski wpis', () => {
  const texts = collect(
    [DIALOGUES, EPILOGUE_BEATS, MAPS, SPEAKERS, objectsOf(rules), objectsOf(danek)],
    null,
    new Set()
  );
  assert.ok(texts.size > 1700, `za mało tekstów: ${texts.size}`);
  assert.deepEqual([...texts].filter((s) => !Object.hasOwn(EN, s)), []);
});

test('każde t(…) w kodzie ma angielski wpis', () => {
  const missing: string[] = [];
  let count = 0;
  const files = ['src/App.tsx', ...fs.readdirSync('src/components').map((f) => `src/components/${f}`)];
  for (const file of files.filter((f) => f.endsWith('.tsx'))) {
    const src = fs.readFileSync(file, 'utf8');
    for (const m of src.matchAll(/(?<![\w.])t\('((?:[^'\\]|\\.)*)'/g)) {
      count++;
      const key = m[1].replace(/\\n/g, '\n').replace(/\\(.)/g, '$1').trim();
      if (!Object.hasOwn(EN, key)) missing.push(`${path.basename(file)}: ${key}`);
    }
  }
  assert.ok(count > 300);
  assert.deepEqual(missing, []);
});

test('komunikaty sklejane w logice gry tłumaczą się bez braków', () => {
  const missing: string[] = [];
  let file = '';
  const translate = createTranslator(EN, (text) => missing.push(`${file}: ${text}`));
  // Wzorce gestów, narzędzia i teksty, które nigdy nie trafiają na ekran.
  const skip = /^\[danekQuest\]|\(\?:|^(św|inż|śr)$/;
  const files = [
    'src/App.tsx', 'src/game/rules.ts', 'src/game/danekQuest.ts', 'src/game/cyberspaceEngine.ts',
    'src/game/cyberRecords.ts', 'src/game/cyberGuardians.ts', 'src/game/cyberRadio.ts', 'src/game/cyberCamera.ts',
    'src/game/saveSlots.ts', 'src/game/relationships.ts', 'src/game/epilogue.ts', 'src/game/narrator.ts',
    'src/three/customGlbRegistry.ts', 'src/services/googleDriveModels.ts', 'src/services/googleDriveAuth.ts',
    ...fs
      .readdirSync('src/components')
      .filter((f) => f !== 'BossTestModal.tsx')
      .map((f) => `src/components/${f}`),
  ];
  for (file of files) {
    const src = fs
      .readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '')
      // Kotwice gestów to fragmenty polskich kwestii do dopasowania, nie teksty na ekran.
      .replace(/onText: '[^'\n]*'/g, '')
      .replace(/\s\/\/ .*$/gm, '');
    for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)+)'|`((?:[^`\\]|\\.)+)`/g)) {
      const raw = (m[1] ?? m[2]).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');
      const text = raw.replace(/\$\{[^{}]*\}/g, '7');
      if (!POLISH.test(text) || skip.test(text) || Object.hasOwn(EN, raw.trim()) || text.includes('${')) continue;
      translate(text);
    }
  }
  assert.deepEqual([...new Set(missing)], []);
});

test('nazwy slotów zapisu i prefiksy prowadzących przetrwają tłumaczenie', () => {
  const tr = createTranslator(EN);
  assert.equal(tr(getSlotDisplayTitle('autosave')), 'Autosave');
  assert.equal(tr(getSlotDisplayTitle('quicksave')), 'Quick save');
  // StreamDuelModal ucina prefiks dopiero po tłumaczeniu, więc musi zostać na początku.
  for (const [pl, en] of Object.entries(EN)) {
    const host = /^(FLGR|KNDZ):\s/.exec(pl);
    if (host) assert.ok(en.startsWith(host[0]), en);
  }
  // Skrócony cel na telefonie: „Miejsce — zadanie” to po angielsku „Place: task”.
  const objective = 'Dziupla Danka — Wróć drzwiami do Piwnicy';
  assert.equal(tr(objective).replace(/^.*?(?: — |: )/, ''), 'Go back through the door to the Basement');
});

test('szablony mają te same wstawki po obu stronach', () => {
  const slots = (s: string) => [...new Set(s.match(/\{\d+\}/g) ?? [])].sort();
  for (const [pl, en] of Object.entries(EN)) assert.deepEqual(slots(en), slots(pl), pl);
});

test('angielskie teksty są po angielsku i zwracają się do Fagatki jak do mężczyzny', () => {
  for (const [pl, en] of Object.entries(EN)) {
    assert.ok(en.trim().length > 0, pl);
    assert.doesNotMatch(en, POLISH, en);
    assert.doesNotMatch(en, /[„]/, en);
    assert.equal(en.split('\n').length, pl.split('\n').length, en);
  }
  for (const node of Object.values(DIALOGUES)) {
    if (node.speaker !== 'fagatka' || !node.stageNote) continue;
    assert.doesNotMatch(EN[node.stageNote.trim()], /^(She|Her)\b/, node.id);
  }
});

test('tłumacz radzi sobie z sklejonymi tekstami', () => {
  const missing: string[] = [];
  const tr = createTranslator(
    {
      'Kupiono: {0}': 'Bought: {0}',
      Ziemniak: 'Potato',
      Piwnica: 'Basement',
      'Poziom -2': 'Level -2',
      'Sąsiad śpi.': 'The neighbor sleeps.',
      'Danek też.': 'So does Danek.',
      'Rzut {0} na {1}': 'A {1} roll of {0}',
    },
    (s) => missing.push(s)
  );
  assert.equal(tr('Kupiono: Ziemniak'), 'Bought: Potato');
  assert.equal(tr(' Piwnica · Poziom -2'), ' Basement · Level -2');
  assert.equal(tr('Sąsiad śpi. Danek też.'), 'The neighbor sleeps. So does Danek.');
  assert.equal(tr('Rzut 7 na Ziemniak'), 'A Potato roll of 7');
  assert.equal(tr('99%'), '99%');
  assert.deepEqual(missing, []);
  assert.equal(tr('Coś zupełnie nowegó'), 'Coś zupełnie nowegó');
  assert.deepEqual(missing, ['Coś zupełnie nowegó']);
});

test('podsumowania zakończeń tłumaczą się w całości', () => {
  const missing: string[] = [];
  const tr = createTranslator(EN, (s) => missing.push(s));
  const stats = { ...rules.INITIAL_STATS };
  for (const ending of ['cisza_radiowa', 'salata', 'architekt', 'symbioza'] as const) {
    for (const redPixelOutcome of ['patched_dns', 'soldered_clean', 'hijacked_ads'] as const) {
      for (const danekStage of ['complete', undefined] as const) {
        const flags = { ...rules.INITIAL_FLAGS, neighborState: 'awakened' as const, redPixelOutcome, danekStage: danekStage ?? rules.INITIAL_FLAGS.danekStage };
        const { title, summary } = rules.resolveEnding(flags, stats, ending);
        assert.doesNotMatch(tr(title) + tr(summary), POLISH);
        assert.doesNotMatch(tr(summary), / {2}/);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test('język startowy: zapis wygrywa, potem język urządzenia', () => {
  assert.equal(pickInitialLang(null, ['pl-PL', 'en-US']), 'pl');
  assert.equal(pickInitialLang(null, ['en-US']), 'en');
  assert.equal(pickInitialLang(null, ['de']), 'en');
  assert.equal(pickInitialLang('en', ['pl-PL']), 'en');
  assert.equal(pickInitialLang('pl', ['en-US']), 'pl');
  assert.equal(pickInitialLang('xx', ['pl']), 'pl');
  assert.equal(pickInitialLang('pl', ['pl'], 'en'), 'en');
});

test('matchLinesToCues: każde polskie zdanie trafia na dokładnie jeden napis', () => {
  assert.deepEqual(matchLinesToCues(['a', 'b'], 2), ['a', 'b']);
  assert.deepEqual(matchLinesToCues(['a', 'b', 'c'], 2), ['a b', 'c']);
  assert.deepEqual(matchLinesToCues(['a', 'b'], 4), ['a', '', 'b', '']);
  assert.deepEqual(matchLinesToCues([], 0), []);
});

test('angielskie kwestie dzielą się na napisy', () => {
  for (const node of Object.values(DIALOGUES)) {
    const en = EN[node.text.trim()];
    if (!en) continue;
    const lines = splitSubtitles(en);
    assert.ok(lines.length > 0, node.id);
    assert.ok(lines.every((l) => l.length <= 190), `${node.id}: ${lines.find((l) => l.length > 190)}`);
  }
});
