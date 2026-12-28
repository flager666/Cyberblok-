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
  for (const tag of ['walk', 'jog', 'run', 'cut', 'turn', 'tired']) assert.ok(library.takes.some((t) => t.tag === tag), tag);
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

test('motionLibrary: a stride that goes round ends where it began', () => {
  const lib = library;
  const rounds = lib.takes.filter((t) => t.stride > 0);
  assert.ok(rounds.length >= 4 && rounds.every((t) => t.tag === 'run' || t.tag === 'jog'));
  const B = lib.bones.length * 4;
  for (const { name, start, end, stride } of rounds) {
    assert.ok(stride / lib.fps > 0.45 && stride / lib.fps < 0.95, `${name}: a stride of ${(stride / lib.fps).toFixed(2)} s`);
    assert.equal(end - start, 3 * stride + 1, name);
    const first = start + stride;
    for (let i = 0; i < B; i++) {
      assert.ok(Math.abs(lib.turns[first * B + i] - lib.turns[(first + stride) * B + i]) < 0.01, `${name}: the seam shows`);
    }
    // Both feet come down once in it.
    for (const bit of [1, 2]) {
      const down = Array.from({ length: stride + 1 }, (_, i) => (lib.down[first + i] & bit) > 0);
      assert.equal(down.filter((d, i) => i > 0 && d && !down[i - 1]).length, 1, `${name}: foot ${bit}`);
    }
  }
});

test('motionLibrary: a foot in the air knows where it comes down', () => {
  const lib = library;
  for (let f = 0; f < lib.count; f++) {
    const take = lib.takes[lib.takeOf[f]];
    for (const k of [0, 1]) {
      const [from, to] = lib.stance.subarray(f * 4 + k * 2, f * 4 + k * 2 + 2);
      if (from < 0) continue;
      assert.ok(from <= to && to >= f && from >= take.start && to < take.end, `${take.name}, frame ${f - take.start}`);
      if ((lib.down[f] >> k) & 1) assert.ok(from <= f, `${take.name}, frame ${f - take.start}: it stands already`);
    }
  }
});

test('motionLibrary: no foot jumps the way the raw recordings make it', () => {
  const lib = library;
  for (const { name, start, end } of lib.takes) {
    for (let f = start + 1; f < end - 1; f++) {
      for (const k of [0, 1]) {
        const at = (g: number, i: number) => lib.balls[g * 6 + k * 3 + i];
        const jump = Math.hypot(...[0, 1, 2].map((i) => at(f - 1, i) - 2 * at(f, i) + at(f + 1, i)));
        assert.ok(jump < 0.29, `${name}, frame ${f - start}: ${jump.toFixed(2)} legs`);
      }
    }
  }
});
