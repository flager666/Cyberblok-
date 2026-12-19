/**
 * Backdrop palette of the cyberspace shooter. The deck sits behind everything that matters, so it
 * stays a dark, low-contrast graphite with only a hint of each stage's hue; colour on screen is
 * left to the craft, bullets, capsules and explosions. Values are sRGB hex.
 */
export interface ShmupBackdropTheme {
  /** clear colour and fog */
  background: number;
  /** deck plates (multiplies the neutral plate texture) */
  deck: number;
  /** raised cross ridges and the side walls */
  ridge: number;
  ridgeEmissive: number;
  /** lanes and cross-bus lines drawn on the deck */
  line: number;
  /** the arena's side rails (the bounds of the play field) */
  rail: number;
  railEmissive: number;
}

/** Brightness kept on the side towers' LED strips: neon stays at the edges, muted. */
export const TOWER_LED_SCALE = 0.35;
/** Opacity of the deck lines: they show the scroll, nothing more. */
export const DECK_LINE_OPACITY = 0.35;

const STAGE_THEMES: Record<1 | 2 | 3, ShmupBackdropTheme> = {
  // cool graphite
  1: {
    background: 0x0b0e13,
    deck: 0x1c2128,
    ridge: 0x2a313a,
    ridgeEmissive: 0x0f141a,
    line: 0x434c58,
    rail: 0x8a96a3,
    railEmissive: 0x1e252d,
  },
  // warm graphite
  2: {
    background: 0x110e0c,
    deck: 0x24201c,
    ridge: 0x37312a,
    ridgeEmissive: 0x16120e,
    line: 0x524a40,
    rail: 0xa0968a,
    railEmissive: 0x2a241d,
  },
  // violet graphite
  3: {
    background: 0x0e0c12,
    deck: 0x201d26,
    ridge: 0x312c3a,
    ridgeEmissive: 0x131019,
    line: 0x4d4659,
    rail: 0x978ea3,
    railEmissive: 0x241e2d,
  },
};

// reddish graphite while WITEK-OMEGA is on the field
const BOSS_THEME: ShmupBackdropTheme = {
  background: 0x120c0c,
  deck: 0x261c1c,
  ridge: 0x3a2b2b,
  ridgeEmissive: 0x1a0f0f,
  line: 0x5a4343,
  rail: 0xa38e8e,
  railEmissive: 0x2d1e1e,
};

export function backdropTheme(stage: number, bossActive: boolean): ShmupBackdropTheme {
  if (bossActive) return BOSS_THEME;
  return STAGE_THEMES[stage === 2 ? 2 : stage === 3 ? 3 : 1];
}

/** Scales an sRGB hex colour's channels by `k` (used to dim the tower LEDs). */
export function scaleHex(hex: number, k: number): number {
  const r = Math.round(((hex >> 16) & 0xff) * k);
  const g = Math.round(((hex >> 8) & 0xff) * k);
  const b = Math.round((hex & 0xff) * k);
  return (r << 16) | (g << 8) | b;
}
