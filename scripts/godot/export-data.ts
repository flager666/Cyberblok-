// Writes the shooter's numbers, texts and translations as JSON for the Godot project.
// Run from the repository root: npx tsx scripts/godot/export-data.ts
import { writeFileSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import * as E from '../../src/game/cyberspaceEngine';
import * as G from '../../src/game/cyberGuardians';
import * as H from '../../src/game/cyberHazards';
import * as R from '../../src/game/cyberRadio';
import * as P from '../../src/three/prologueShots';
import { FIGURES, TENANTS } from '../../src/three/tenants';

const out = new URL('../../godot/data/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const data = {
  stage_names: E.STAGE_NAMES,
  stage_durations: E.STAGE_DURATIONS,
  stage_difficulty: E.STAGE_DIFFICULTY,
  difficulty: E.DIFFICULTY_TUNING,
  waves: E.STAGE_WAVES,
  mech_tuning: E.MECH_TUNING,
  mech_moves: E.MECH_MOVE_ORDER,
  guardian_names: G.GUARDIAN_NAMES,
  guardian_stats: G.GUARDIAN_STATS,
  guardian_hp_by_level: G.GUARDIAN_HP_BY_LEVEL,
  hazards: H.HAZARD_SCHEDULE,
  radio: R.RADIO_LINES,
};
writeFileSync(`${out}cyber.json`, `${JSON.stringify(data, null, 1)}\n`);

writeFileSync(
  `${out}prologue.json`,
  `${JSON.stringify({ shots: P.PROLOGUE_SHOTS, times: P.PROLOGUE_TIMES, moves: P.PROLOGUE_MOVES, strolls: P.PROLOGUE_STROLLS, implant: P.IMPLANT, texts: P.IMPLANT_TEXTS }, null, 1)}\n`
);

writeFileSync(`${out}tenants.json`, `${JSON.stringify({ people: TENANTS, figures: FIGURES }, null, 1)}\n`);

// Every text the Godot project shows is a Polish string from the old game or one listed in
// texts-pl.json; the English ones come from the old translation, new texts from texts-en.json.
const en: Record<string, string> = {};
const enDir = new URL('../../src/i18n/en/', import.meta.url).pathname;
for (const f of readdirSync(enDir).filter((n) => n.endsWith('.ts'))) {
  const mod = await import(`${enDir}${f}`);
  for (const dict of Object.values(mod)) if (dict && typeof dict === 'object') Object.assign(en, dict);
}
const own = JSON.parse(readFileSync(new URL('./texts-en.json', import.meta.url), 'utf8')) as Record<string, string>;
const wanted = new Set<string>([
  ...Object.values(E.STAGE_NAMES),
  ...Object.values(G.GUARDIAN_NAMES),
  ...R.RADIO_LINES.map((l) => l.text),
  ...(JSON.parse(readFileSync(new URL('./texts-pl.json', import.meta.url), 'utf8')) as string[]),
]);
const table: Record<string, string> = { ...own };
const missing: string[] = [];
for (const text of wanted) {
  if (typeof en[text] === 'string') table[text] = en[text];
  else if (!(text in own)) missing.push(text);
}
if (missing.length) throw new Error(`No English for:\n${missing.join('\n')}`);
writeFileSync(`${out}en.json`, `${JSON.stringify(table, null, 1)}\n`);
console.log(`cyber.json, en.json (${Object.keys(table).length} texts)`);
