// Writes the story (dialogues, maps, quests, shop, cutscenes, epilogue), its English translation
// and the recorded voices for the Godot project.
// Run from the repository root: npx tsx scripts/godot/export-story.ts
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { ASSETS, SPEAKERS } from '../../src/assets/portraits';
import * as C from '../../src/game/cinematics';
import * as D from '../../src/game/danekQuest';
import { EPILOGUE_BEATS } from '../../src/game/epilogue';
import { MAPS } from '../../src/game/maps';
import * as P from '../../src/game/pedestrians';
import * as R from '../../src/game/rules';
import { DIALOGUES } from '../../src/game/script';
import { EN } from '../../src/i18n/en';

const root = new URL('../../', import.meta.url).pathname;
const out = `${root}godot/data/`;
mkdirSync(out, { recursive: true });

const write = (name: string, data: unknown) => {
  writeFileSync(`${out}${name}.json`, `${JSON.stringify(data, null, 1)}\n`);
  console.log(`${name}.json`);
};

write('dialogues', DIALOGUES);
write('maps', MAPS);
write('story', {
  initial_state: R.createInitialState(false),
  archetypes: R.ARCHETYPES,
  core_stats: R.CORE_STATS_ORDER.map((k) => R.CORE_STATS_META[k]),
  shop: R.NEO_VINTED_SHOP,
  stream_callers: R.STREAM_CALLERS,
  kartofel_empty: R.KARTOFEL_EMPTY_ITEM,
  kartofel_charged: R.KARTOFEL_CHARGED_ITEM,
  organic_potato: R.ORGANIC_POTATO_ITEM,
  danek_cycles: D.DANEK_CYCLES,
  danek_caches: D.DANEK_CACHE_DIALOGUES,
  speakers: SPEAKERS,
  title_image: ASSETS.titleBg,
  epilogue: EPILOGUE_BEATS,
  cinematics: C.CINEMATICS,
  transitions: C.TRANSITIONS,
  street_routes: P.STREET_ROUTES,
  street_solids: P.STREET_SOLIDS,
});
write('story_en', EN);

write('voice', JSON.parse(readFileSync(`${root}public/voice/manifest.json`, 'utf8')));

// The recordings are Opus, which Godot does not play; it gets them as Vorbis (needs ffmpeg).
const from = `${root}public/voice/pl/`;
const to = `${root}godot/voice/pl/`;
mkdirSync(to, { recursive: true });
const run = promisify(execFile);
const jobs = readdirSync(from).filter((f) => !existsSync(to + f) || statSync(to + f).mtimeMs < statSync(from + f).mtimeMs);
await Promise.all(
  [0, 1, 2, 3].map(async () => {
    for (let f = jobs.pop(); f; f = jobs.pop()) {
      await run('ffmpeg', ['-v', 'error', '-y', '-i', from + f, '-c:a', 'libvorbis', '-q:a', '2', '-ac', '1', '-ar', '32000', to + f]);
    }
  })
);
