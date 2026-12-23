/**
 * Strona odsłuchowa z gotowymi nagraniami.
 *
 *   npx tsx scripts/dubbing/listen.ts --sample
 *   npx tsx scripts/dubbing/listen.ts --match ^act2_ --name akt2 [--lang en]
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { SPEAKERS } from '../../src/assets/portraits';
import { listVoiceLines } from '../../src/game/voiceLines';
import { writePage, type PageGroup } from './page';
import { loadSample, loadTakes, outFile, WORK } from './project';

const { values: args } = parseArgs({
  options: {
    lang: { type: 'string', default: 'pl' },
    sample: { type: 'boolean', default: false },
    match: { type: 'string' },
    name: { type: 'string', default: 'odsluch' },
  },
});
const lang = args.lang === 'en' ? 'en' : 'pl';
const takes = loadTakes()[lang] ?? {};
const lines = listVoiceLines(lang).filter(
  (l) =>
    takes[l.id]?.textHash === l.textHash &&
    fs.existsSync(outFile(lang, l.id)) &&
    (!args.sample || loadSample().includes(l.id)) &&
    (!args.match || new RegExp(args.match).test(l.id))
);
const groups = new Map<string, PageGroup>();
for (const l of lines) {
  const title = SPEAKERS[l.speaker].name;
  if (!groups.has(title)) groups.set(title, { title, items: [] });
  groups.get(title)!.items.push({
    id: l.id,
    title: l.id,
    meta: `${takes[l.id].duration.toFixed(1)} s${l.note ? ` · ${l.note}` : ''}`,
    text: l.text,
    audio: outFile(lang, l.id),
    warn: takes[l.id].issues.join('; ') || undefined,
  });
}
const file = path.join(WORK, `${args.name}.html`);
writePage(file, 'Odsłuch dubbingu', `Nagrań: ${lines.length}. Zaznacz te do poprawki i wklej skopiowany wynik na czacie.`, 'flag', [...groups.values()]);
console.log(`${lines.length} nagrań → ${file}`);
