/**
 * Eksport scenariusza do nagrań dubbingu.
 *
 *   npx tsx scripts/export-dubbing.ts
 *
 * Zapisuje docs/dubbing/scenariusz.csv (arkusz dla studia) i scenariusz.md
 * (czytelna wersja). Każda kwestia ma swój `textHash` — wpisz go do
 * public/voice/manifest.json razem z nazwą pliku nagrania. Po zmianie tekstu
 * skrót przestaje pasować i gra wraca do lektora AI, aż kwestia zostanie
 * nagrana ponownie.
 */
import fs from 'node:fs';
import path from 'node:path';
import { SPEAKERS } from '../src/assets/portraits';
import { DIALOGUES } from '../src/game/script';
import { splitSubtitles } from '../src/game/subtitles';
import { hashDialogueText } from '../src/game/voice';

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

for (const [nodeId, node] of Object.entries(DIALOGUES)) {
  const speaker = SPEAKERS[node.speaker]?.name ?? node.speaker;
  const variants = [
    { label: '', text: node.text, note: node.stageNote ?? '' },
    ...(node.toneVariants ?? []).map((v, i) => ({
      label: `wariant ${i + 1}${v.tiers ? ` (${v.tiers.join('/')})` : ''}${v.julkizacja ? ' (julkizacja)' : ''}`,
      text: v.text,
      note: v.stageNote ?? node.stageNote ?? '',
    })),
  ];
  for (const [vi, v] of variants.entries()) {
    const hash = hashDialogueText(v.text);
    const file = `${nodeId}${vi > 0 ? `_v${vi}` : ''}.ogg`;
    const lines = splitSubtitles(v.text);
    lines.forEach((text, i) =>
      rows.push({
        nodeId,
        variant: v.label,
        speaker,
        line: i + 1,
        text,
        note: i === 0 ? v.note : '',
        textHash: hash,
        suggestedFile: file,
      })
    );
    sections.push(
      [
        `### ${nodeId}${v.label ? ` — ${v.label}` : ''}`,
        `**${speaker}** · plik \`${file}\` · skrót \`${hash}\`${v.note ? `  \n_${v.note}_` : ''}`,
        '',
        ...lines.map((l, i) => `${i + 1}. ${l}`),
        '',
      ].join('\n')
    );
  }
}

const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
const header: (keyof Row)[] = ['nodeId', 'variant', 'speaker', 'line', 'text', 'note', 'textHash', 'suggestedFile'];
const csv = [header.join(','), ...rows.map((r) => header.map((h) => csvCell(r[h])).join(','))].join('\n');

const outDir = path.resolve(import.meta.dirname, '../docs/dubbing');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'scenariusz.csv'), `\uFEFF${csv}\n`);

const kwestie = new Set(rows.map((r) => `${r.nodeId}|${r.suggestedFile}`)).size;
const md = [
  '# Scenariusz dubbingu — CyberBlok 4',
  '',
  'Wygenerowane przez `npx tsx scripts/export-dubbing.ts` — nie edytuj ręcznie.',
  '',
  `Kwestii do nagrania: **${kwestie}**, napisów: **${rows.length}**.`,
  '',
  '## Jak dodać nagranie',
  '1. Nagraj kwestię jako jeden plik (np. OGG/MP3) i wrzuć do `public/voice/`.',
  '2. Dopisz wpis do `public/voice/manifest.json`:',
  '   ```json',
  '   { "act1_intro_1": { "file": "act1_intro_1.ogg", "textHash": "…" } }',
  '   ```',
  '   Kwestie z wariantami tonu: tablica wpisów pod tym samym kluczem.',
  '3. Opcjonalnie `cues`: `[{ "start": 0.0, "end": 2.3 }, …]` w sekundach, po jednym na napis z listy poniżej.',
  '   Bez nich napisy dzielą czas nagrania proporcjonalnie do długości zdań.',
  '',
  '---',
  '',
  ...sections,
].join('\n');
fs.writeFileSync(path.join(outDir, 'scenariusz.md'), md);

console.log(`Zapisano ${kwestie} kwestii (${rows.length} napisów) do ${path.relative(process.cwd(), outDir)}/`);
