import test from 'node:test';
import assert from 'node:assert/strict';
import { backdropTheme, scaleHex } from './shmupBackdrop';

// Bullet colours drawn by Cyberspace3DViewport: enemy orb / player vulcan, needle, boss plasma,
// laser, missile.
const BULLETS = [0xfb923c, 0xf472b6, 0xfef08a, 0x38bdf8, 0x4ade80];

function hsl(hex: number): { h: number; s: number; l: number } {
  const r = ((hex >> 16) & 0xff) / 255;
  const g = ((hex >> 8) & 0xff) / 255;
  const b = (hex & 0xff) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return { h: (h * 60 + 360) % 360, s, l };
}

function luminance(hex: number): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * lin((hex >> 16) & 0xff) + 0.7152 * lin((hex >> 8) & 0xff) + 0.0722 * lin(hex & 0xff)
  );
}

const contrast = (a: number, b: number) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const THEMES = [
  ['stage 1', backdropTheme(1, false)],
  ['stage 2', backdropTheme(2, false)],
  ['stage 3', backdropTheme(3, false)],
  ['boss', backdropTheme(3, true)],
] as const;

test('The deck, ridges and lines are dark, low-saturation greys in every stage', () => {
  for (const [name, t] of THEMES) {
    for (const [part, hex] of [['deck', t.deck], ['ridge', t.ridge], ['line', t.line]] as const) {
      const c = hsl(hex);
      assert.ok(c.s <= 0.25, `${name} ${part} saturation ${c.s.toFixed(2)}`);
      assert.ok(c.l <= 0.35, `${name} ${part} lightness ${c.l.toFixed(2)}`);
    }
    // Near black, HSL saturation swings on a single step of a channel: bound the spread instead
    const bg = [(t.background >> 16) & 0xff, (t.background >> 8) & 0xff, t.background & 0xff];
    assert.ok(Math.max(...bg) - Math.min(...bg) <= 10, `${name} background stays neutral`);
    assert.ok(hsl(t.background).l < 0.1, `${name} background is dark`);
    assert.ok(hsl(t.line).l > hsl(t.deck).l, `${name}: lines are a few tones lighter than the deck`);
  }
});

test('Every bullet colour stands out against the deck lines by at least 3:1', () => {
  for (const [name, t] of THEMES) {
    for (const bullet of BULLETS) {
      const ratio = contrast(bullet, t.line);
      assert.ok(ratio >= 3, `${name}: bullet #${bullet.toString(16)} vs line ${ratio.toFixed(2)}`);
    }
  }
});

test('Stages keep a hint of their own hue', () => {
  const hues = THEMES.map(([, t]) => hsl(t.deck).h);
  assert.equal(new Set(hues.map((h) => Math.round(h / 10))).size, hues.length);
});

test('scaleHex dims each channel', () => {
  assert.equal(scaleHex(0xff8040, 0.5), 0x804020);
  assert.equal(scaleHex(0x00f0ff, 0), 0);
});
