/**
 * Eksport scenariusza dubbingu do czytania.
 *
 *   npx tsx scripts/export-dubbing.ts
 *
 * Zapisuje docs/dubbing/scenariusz.csv i scenariusz.md: dialogi z wariantami
 * tonu i epilog. Same nagrania robi `scripts/dubbing/generate.ts`. Po zmianie
 * tekstu jego `textHash` przestaje pasować i gra pomija stare nagranie.
 */
import fs from 'node:fs';
import path from 'node:path';
import { SPEAKERS } from '../src/assets/portraits';
import { splitSubtitles } from '../src/game/subtitles';
import { listVoiceLines } from '../src/game/voiceLines';

interface Row {
  nodeId: string;
  variant: string;
  speaker: string;
  line: number;
  text: string;
  note: string;
  textHash: string;
  suggestedFile: string;
}

const rows: Row[] = [];
const sections: string[] = [];
const voiceLines = listVoiceLines('pl');

for (const v of voiceLines) {
  const speaker = SPEAKERS[v.speaker]?.name ?? v.speaker;
  const file = `pl/${v.id}.ogg`;
  const lines = splitSubtitles(v.text);
  lines.forEach((text, i) =>
    rows.push({
      nodeId: v.key,
      variant: v.variant,
      speaker,
      line: i + 1,
      text,
      note: i === 0 ? v.note : '',
      textHash: v.textHash,
      suggestedFile: file,
    })
  );
  sections.push(
    [
      `### ${v.key}${v.variant ? ` — ${v.variant}` : ''}`,
      `**${speaker}** · plik \`${file}\` · skrót \`${v.textHash}\`${v.note ? `  \n_${v.note}_` : ''}`,
      '',
      ...lines.map((l, i) => `${i + 1}. ${l}`),
      '',
    ].join('\n')
  );
}

const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
const header: (keyof Row)[] = ['nodeId', 'variant', 'speaker', 'line', 'text', 'note', 'textHash', 'suggestedFile'];
const csv = [header.join(','), ...rows.map((r) => header.map((h) => csvCell(r[h])).join(','))].join('\n');

const outDir = path.resolve(import.meta.dirname, '../docs/dubbing');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'scenariusz.csv'), `\uFEFF${csv}\n`);

const md = [
  '# Scenariusz dubbingu — CyberBlok 4',
  '',
  'Wygenerowane przez `npx tsx scripts/export-dubbing.ts` — nie edytuj ręcznie.',
  '',
  `Kwestii do nagrania: **${voiceLines.length}**, napisów: **${rows.length}**.`,
  '',
  'Nagrania AI robi `scripts/dubbing/generate.ts` (opis w `docs/dubbing/README.md`).',
  '',
  '## Jak dodać nagranie ręcznie',
  '1. Nagraj kwestię jako jeden plik (OGG/MP3) i wrzuć do `public/voice/pl/`.',
  '2. Dopisz wpis do `public/voice/manifest.json`:',
  '   ```json',
  '   { "act1_intro_1": [{ "file": "pl/act1_intro_1.ogg", "textHash": "…" }] }',
  '   ```',
  '   Warianty tonu i inne języki: kolejne wpisy w tej samej tablicy.',
  '3. Opcjonalnie `cues`: `[{ "start": 0.0, "end": 2.3 }, …]` w sekundach, po jednym na napis z listy poniżej.',
  '   Bez nich napisy dzielą czas nagrania proporcjonalnie do długości zdań.',
  '',
  '---',
  '',
  ...sections,
].join('\n');
fs.writeFileSync(path.join(outDir, 'scenariusz.md'), md);

console.log(`Zapisano ${voiceLines.length} kwestii (${rows.length} napisów) do ${path.relative(process.cwd(), outDir)}/`);
