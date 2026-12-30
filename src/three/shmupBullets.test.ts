import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BULLET_CORE_COLORS,
  BULLET_GLOW_COLORS,
  bulletLook,
  ENEMY_BALL,
  type ShmupBulletKind,
  WARNING_COLORS,
} from './shmupBullets';
import { backdropTheme } from './shmupBackdrop';

const KINDS: ShmupBulletKind[] = [
  'vulcan',
  'laser',
  'missile',
  'enemy_orb',
  'enemy_needle',
  'boss_plasma',
];

// Typical muzzle velocities (px/s) from cyberspaceEngine.
const SPEED: Record<ShmupBulletKind, number> = {
  vulcan: 760,
  laser: 940,
  missile: 560,
  enemy_orb: 250,
  enemy_needle: 285,
  boss_plasma: 230,
};

function luminance(hex: number): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * lin((hex >> 16) & 0xff) + 0.7152 * lin((hex >> 8) & 0xff) + 0.0722 * lin(hex & 0xff)
  );
}

test('Every bullet kind has a positive-sized core and glow', () => {
  for (const kind of KINDS) {
    for (const t of [0, 0.37, 1.9]) {
      const look = bulletLook(kind, 0, SPEED[kind], t, 7);
      const { core, glow } = look;
      for (const v of [core.w, core.h, core.len, glow.w, glow.len]) {
        assert.ok(Number.isFinite(v) && v > 0, `${kind}: ${v}`);
      }
      assert.ok(glow.back >= 0, `${kind}: glow must not lead the shot`);
      assert.ok(glow.w > core.w, `${kind}: glow wider than the core`);
    }
  }
});

test('The trail lies behind the shot, against its velocity, at any heading', () => {
  for (const kind of KINDS) {
    for (const a of [0, 0.7, 2.2, -1.4, Math.PI]) {
      const vx = Math.sin(a) * SPEED[kind];
      const vy = Math.cos(a) * SPEED[kind];
      const look = bulletLook(kind, vx, vy, 0.5, 3);
      // Local +Z (the flight direction) in world x/z for the viewport's yaw convention.
      const fx = Math.sin(look.yaw);
      const fz = Math.cos(look.yaw);
      const dot = (fx * vx + fz * vy) / SPEED[kind];
      assert.ok(dot > 0.999, `${kind} heading follows velocity (a=${a})`);
      // The glow's centre is at bullet - forward * back: behind (or on) the shot.
      const gx = -fx * look.glow.back;
      const gz = -fz * look.glow.back;
      assert.ok(gx * vx + gz * vy <= 1e-9, `${kind} glow behind the shot (a=${a})`);
    }
  }
});

test('Player trails grow with speed and are capped', () => {
  for (const kind of ['vulcan', 'laser'] as const) {
    const slow = bulletLook(kind, 0, -200, 0, 1).glow.len;
    const fast = bulletLook(kind, 0, -900, 0, 1).glow.len;
    const absurd = bulletLook(kind, 0, -90000, 0, 1).glow.len;
    assert.ok(fast > slow, `${kind}: ${fast} > ${slow}`);
    assert.ok(absurd <= 2.8 + 1e-9, `${kind} trail capped: ${absurd}`);
  }
  const missileMax = Math.max(
    ...Array.from({ length: 50 }, (_, i) => bulletLook('missile', 0, -90000, i * 0.013, i).glow.len)
  );
  assert.ok(missileMax <= 2.1 + 1e-9);
});

test('Pulses and flicker stay within bounds', () => {
  for (const kind of KINDS) {
    const base = bulletLook(kind, 0, SPEED[kind], 0, 0).glow.w;
    for (let i = 0; i < 200; i++) {
      const w = bulletLook(kind, 0, SPEED[kind], i * 0.0173, i).glow.w;
      assert.ok(w > base * 0.8 && w < base * 1.2, `${kind}: ${w} vs ${base}`);
    }
  }
});

test('Cores are white-hot: brighter than the old flat colours and well above the deck lines', () => {
  const lines = [1, 2, 3].map((s) => backdropTheme(s as 1 | 2 | 3, false).line);
  lines.push(backdropTheme(3, true).line);
  for (const kind of KINDS) {
    const core = luminance(BULLET_CORE_COLORS[kind]);
    assert.ok(core > luminance(BULLET_GLOW_COLORS[kind]), `${kind} core brighter than its glow`);
    for (const line of lines) {
      const ratio = (core + 0.05) / (luminance(line) + 0.05);
      assert.ok(ratio >= 7, `${kind} core vs line ${line.toString(16)}: ${ratio.toFixed(2)}`);
    }
  }
});

test('Enemy balls are as big as what hits, without pulsing or a trail', () => {
  for (const kind of ['enemy_orb', 'enemy_needle', 'boss_plasma'] as const) {
    const a = bulletLook(kind, 40, SPEED[kind], 0, 1);
    const b = bulletLook(kind, 40, SPEED[kind], 1.37, 9);
    assert.deepEqual(a, b);
    assert.equal(a.glow.back, 0);
    const hit = (2 * ENEMY_BALL[kind].radius) / 34;
    const drawn = kind === 'enemy_needle' ? Math.sqrt(a.core.w * a.core.len) : a.core.w;
    assert.ok(Math.abs(drawn / hit - 1) < 0.35, `${kind}: ${drawn} vs ${hit}`);
    assert.ok(a.glow.w - a.core.w < 0.12, `${kind}: a thin rim, not a halo`);
  }
});

test('Orange and violet balls stand off every deck and differ in brightness, not only in hue', () => {
  const contrast = (a: number, b: number) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const { enemy_orb: orb, boss_plasma: plasma, enemy_needle: needle } = ENEMY_BALL;
  assert.ok(contrast(orb.body, plasma.body) >= 4.5);
  assert.ok(contrast(orb.body, needle.body) >= 4.5);
  for (const ball of [orb, plasma, needle]) assert.ok(contrast(ball.body, ball.rim) >= 4.5);
  for (const deck of [1, 2, 3].map((s) => backdropTheme(s, false).deck).concat(backdropTheme(3, true).deck)) {
    for (const bright of [orb.body, plasma.rim, needle.rim]) assert.ok(contrast(bright, deck) >= 4.5);
  }
});

test('A warning flash has the hue of the ball it announces', () => {
  const hue = (hex: number) => {
    const [r, g, b] = [hex >> 16, (hex >> 8) & 255, hex & 255];
    return (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI;
  };
  const pairs = [['orb', 'enemy_orb'], ['needle', 'enemy_needle'], ['plasma', 'boss_plasma']] as const;
  for (const [tone, kind] of pairs) {
    const d = Math.abs(hue(WARNING_COLORS[tone]) - hue(ENEMY_BALL[kind].body));
    assert.ok(Math.min(d, 360 - d) < 8, `${tone}: ${d.toFixed(0)} degrees off`);
  }
});
