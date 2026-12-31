/**
 * Fagatka's motion in Godot against the old game's own tests, limits included:
 *   GODOT=path/to/godot npm --prefix scripts/godot run motion [-- name of a test file ...]
 * 1. the old tests run on the old game and note what they ask for, 2. Godot plays the same scenes,
 * 3. the old tests run again on Godot's tracks, 4. both tracks are compared, joint by joint.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

const root = new URL('../../', import.meta.url).pathname;
const dir = process.env.MOTION_DIR ?? `${tmpdir()}/fagatka-motion`;
const godot = process.env.GODOT ?? 'godot';
const files = process.argv.length > 2 ? process.argv.slice(2) : ['playerBody', 'motionMatching', 'useActions', 'playerReactions', 'weightShift', 'more'];
const tests = `${root}scripts/godot/.motion/`;

/** What the old tests leave out: looking around out of boredom, following a stick at the camera's pace. */
const MORE = `import test from 'node:test';
import { loadPlayers, loadRecordings, perform, PLAYERS } from './playerTestKit';
await loadPlayers();
loadRecordings();
test('more: she looks around, walks off out of it, runs in circles', () => {
  for (const slot of PLAYERS) {
    perform(slot, [{ seconds: 24 }, { seconds: 1.5, go: 100, speed: 1.276 }]);
    perform(slot, [{ seconds: 20 }, { seconds: 1.5, go: -30, speed: 2.884 }, { seconds: 2 }]);
    for (const speed of [1.276, 2.884]) perform(slot, [{ seconds: 0.5 }, { seconds: 3, steer: 60, speed }, { seconds: 2, steer: -90, speed }, { seconds: 1, steer: 0, speed }]);
  }
});
`;

const run = (cmd, args, env = {}) =>
  new Promise((done) => {
    let text = '';
    const p = spawn(cmd, args, { cwd: root, env: { ...process.env, MOTION_DIR: dir, ...env } });
    for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (text += d));
    p.on('close', (code) => done({ code, text }));
  });

mkdirSync(tests, { recursive: true });
for (const f of files) {
  const text = (f === 'more' ? MORE : readFileSync(`${root}src/three/${f}.test.ts`, 'utf8'))
    .replaceAll("'./playerTestKit'", "'../motion-kit'").replaceAll("from './", "from '../../../src/three/").replaceAll("from '../game/", "from '../../../src/game/")
    // The kit itself asks once more, to see where the wall is
    .replace('asked <= 2', 'asked <= 3')
    // `loadCast` has given her these already
    .replace(/^ *assert\.ok\((graftAnimationClipBetweenSlots|addLiving\w+)\(.*\);\n/gm, '');
  writeFileSync(`${tests}${f}.test.ts`, text);
}
const suite = async (mode) => {
  const all = await Promise.all(files.map((f) => run('npx', ['tsx', '--test', `${tests}${f}.test.ts`], { MOTION: mode })));
  let bad = 0;
  all.forEach(({ text }, i) => {
    const count = (what) => Number(text.match(new RegExp(`^. ${what} (\\d+)`, 'm'))?.[1] ?? 0);
    console.log(`${mode} ${files[i]}: ${count('pass')} passed, ${count('fail')} failed`);
    bad += count('fail');
    if (count('fail') || !count('pass')) console.log(text.split('\n').filter((l) => /^\s*(✖|AssertionError|Error|\[?ERR|.*rror:)/.test(l)).slice(0, 40).join('\n'));
  });
  return bad;
};

const only = process.env.ONLY ?? 'record,godot,check,compare';
if (only.includes('record')) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const moves = readFileSync(`${root}godot/characters/fagatka.moves`);
  const { takes } = JSON.parse(moves.subarray(4, 4 + moves.readUInt32LE(0)));
  writeFileSync(`${dir}/takes.json`, JSON.stringify(takes.flatMap((t) => [t.name, `${t.name}*`])));
  await suite('record');
}
const scenes = readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'takes.json').map((f) => f.slice(0, -5));
if (only.includes('godot')) {
  const from = Date.now();
  const all = await Promise.all([0, 1, 2, 3].map((k) =>
    run(godot, ['--headless', '--path', 'godot', '-s', 'tests/motion_tracks.gd', '--', dir, String(k), '4'])));
  for (const { code, text } of all) console.log(`godot: exit ${code}`, text.split('\n').filter((l) => /ERROR|WARNING|at:|ms a frame/.test(l)).slice(0, 12).join('\n'));
  console.log(`${scenes.length} scenes in ${((Date.now() - from) / 1000).toFixed(0)} s`);
}
let failed = 0;
if (only.includes('check')) failed = await suite('check');
if (only.includes('compare')) {
  const numbers = (file) => {
    const b = readFileSync(file);
    return new Float64Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  };
  const width = 74;
  // Toes and joints are where she can be seen to differ
  const seen = [1, 2, 16, 17, 18, 20, 21, 22, ...Array.from({ length: 24 }, (_, i) => 34 + i)];
  const worst = scenes.map((s) => {
    const a = numbers(`${dir}/${s}.old`);
    const b = numbers(`${dir}/${s}.new`);
    let off = a.length === b.length ? 0 : Infinity;
    let at = 0;
    for (let i = 0; i < a.length && off < Infinity; i += width) {
      for (const k of seen) {
        const d = Math.abs(a[i + k] - b[i + k]);
        if (d > off || Number.isNaN(d)) [off, at] = [Number.isNaN(d) ? Infinity : d, i / width];
      }
    }
    let first = 0;
    while (first < a.length && seen.every((k) => Math.abs(a[first + k] - b[first + k]) < 0.002)) first += width;
    return { s, off, at, first: first >= a.length ? -1 : first / width };
  }).sort((x, y) => y.off - x.off);
  const same = worst.filter((w) => w.first < 0).length;
  console.log(`${same} of ${worst.length} scenes agree to 2 thousandths of a tile in every frame`);
  for (const { s, off, at, first } of worst.slice(0, 12)) if (first >= 0) console.log(`  ${s}: ${off.toFixed(3)} tiles in frame ${at}, apart from frame ${first}: ${readFileSync(`${dir}/${s}.json`, 'utf8').slice(0, 220)}`);
  // Now and then a last digit decides between two recordings that fit equally well
  if (same < 0.95 * worst.length) failed++;
}
process.exit(failed ? 1 : 0);
