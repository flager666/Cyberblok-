import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FEATURES, mirrorFeatures, readMotionLibrary } from './motionLibrary';

const PACK = new URL('../../public/models/fagatka_ruch.glb', import.meta.url);
const file = readFileSync(PACK);
const library = readMotionLibrary(new Uint8Array(file).buffer);

test('motionLibrary: every take in the pack has its source and licence written down', () => {
  const sources = readFileSync(new URL('../../docs/ruch/zrodla.md', import.meta.url), 'utf8');
  assert.ok(library.takes.length > 20);
  for (const { name, source } of library.takes) {
    assert.ok(sources.includes(`| \`${name}\` |`) && sources.includes(`\`${source}\``), `${name} (${source}) is missing`);
    // Only recordings that may also be sold; anything else needs its own words in the list first.
    assert.match(source, /^cmu:\d+_\d+$/);
  }
});

test('motionLibrary: the pack is small enough for a phone and all of it can be used', () => {
  assert.ok(file.length < 1.5e6, `${(file.length / 1e6).toFixed(2)} MB`);
  const seconds = library.count / library.fps;
  assert.ok(seconds > 120 && seconds < 260, `${seconds.toFixed(0)} s`);
  assert.ok(library.features.every(Number.isFinite) && library.turns.every(Number.isFinite));
  for (const tag of ['walk', 'jog', 'run', 'turn', 'tired']) assert.ok(library.takes.some((t) => t.tag === tag), tag);
  library.takes.forEach((take, k) => {
    assert.ok(take.end > take.start && library.takeOf[take.start] === k && library.takeOf[take.end - 1] === k);
  });
});

test('motionLibrary: walks are walks and runs are runs', () => {
  const pace = (tag: string) => {
    const speeds = library.takes
      .filter((t) => t.tag === tag)
      .flatMap((t) => Array.from({ length: t.end - t.start }, (_, i) => (t.start + i) * 3))
      .map((o) => Math.hypot(library.speed[o], library.speed[o + 1]));
    return speeds.sort((a, b) => a - b)[Math.floor(speeds.length * 0.7)];
  };
  // Leg lengths a second; Fagatka walks at 1.66 and runs at 3.75.
  assert.ok(pace('tired') < pace('walk') && pace('walk') < pace('jog'), 'the paces are mixed up');
  assert.ok(pace('walk') > 1.3 && pace('walk') < 2.2, `walks at ${pace('walk').toFixed(2)}`);
  assert.ok(pace('run') > 3, `runs at ${pace('run').toFixed(2)}`);
});

test('motionLibrary: seen in a mirror twice, a frame is itself again', () => {
  const once = new Float32Array(FEATURES);
  const twice = new Float32Array(FEATURES);
  for (let f = 0; f < library.count; f += 251) {
    const own = library.features.subarray(f * FEATURES, (f + 1) * FEATURES);
    mirrorFeatures(own, once);
    mirrorFeatures(once, twice);
    assert.deepEqual([...twice], [...own]);
  }
  library.twin.forEach((other, bone) => assert.equal(library.twin[other], bone));
});
