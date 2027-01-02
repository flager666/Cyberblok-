import type { Flat, Opening } from './kit/towerWindows';

/**
 * Who lives in CyberBlok 4, seen from outside: the flats behind the windows, the people with a model
 * of their own in the nearest ones, and the small figures further off. Only numbers: the old game
 * reads them from here and Godot from `godot/data/tenants.json` (scripts/godot/export-data.ts).
 */
type V3 = [number, number, number];
export type TenantPlace = 'exterior' | 'street';

/** The front of the block in the prologue: its left end, the lowest floor and the plane of the wall. */
export const TOWER = { x0: -6, x1: 6, y0: 3.1, z: 0.75 } as const;

/** The flats of the prologue's block, from the first floor up, each from left to right. */
export const FLATS: readonly (readonly Flat[])[] = [
  [
    { kind: 'cat', dressing: 'open', outside: 'plain' },
    { kind: 'telly', dressing: 'sheer', outside: 'plain' },
    { kind: 'jungle', outside: 'aircon' },
    { kind: 'bunks', dressing: 'blinds', down: 0.3, outside: 'bars' },
  ],
  [
    { kind: 'library', dressing: 'open', outside: 'flowers' },
    { kind: 'kitchen', dressing: 'open', outside: 'plain' },
    { kind: 'miners', outside: 'aircon' },
    { kind: 'grow', outside: 'bars' },
  ],
  [
    { kind: 'telly', outside: 'ribs', kept: ['bike', 'lights'] },
    { kind: 'screens', dressing: 'blinds', down: 0.2, outside: 'aircon' },
    { kind: 'boarded', outside: 'dish' },
    { kind: 'library', dressing: 'sheer', outside: 'sheet', kept: ['washing'] },
  ],
  [
    { kind: 'grow', outside: 'aircon' },
    { kind: 'laundry', outside: 'slats', kept: ['dish', 'chair'] },
    { kind: 'party', dressing: 'open', outside: 'plain' },
    { kind: 'dark', dressing: 'half', outside: 'dish' },
  ],
  [
    { kind: 'kitchen', dressing: 'open', outside: 'flowers' },
    { kind: 'aquarium', outside: 'dish' },
    { kind: 'moving', outside: 'ribs', kept: ['chair', 'flowers'] },
    { kind: 'telly', dressing: 'roller', down: 0.4, outside: 'aircon' },
  ],
  [
    { kind: 'workshop', outside: 'dish' },
    { kind: 'dark', dressing: 'sheer', outside: 'sheet', kept: ['washing', 'dish'] },
    { kind: 'jungle', outside: 'flowers' },
    { kind: 'bunks', dressing: 'roller', down: 0.5, outside: 'bars' },
  ],
  [
    { kind: 'library', dressing: 'blinds', down: 0.6, outside: 'plain' },
    { kind: 'moving', outside: 'aircon' },
    { kind: 'kitchen', dressing: 'sheer', outside: 'slats', kept: ['washing', 'flowers'] },
    { kind: 'screens', outside: 'dish' },
  ],
];

/** Windows of the block on the Street: barred on the ground floor, and a low first floor. */
const barred = { y: 1.75, z: 2.006, w: 1.1, h: 0.8, sill: 1.5, depth: 1.45, low: true, grille: true };
const first = { y: 3.69, z: 2.006, w: 1.3, h: 0.76, sill: 1.27, depth: 1.45, low: true };
const second = { y: 4.88, z: 2.006, w: 1.1, h: 1, sill: 1.35, depth: 1.45, low: true };
const behindRail = { ...second, y: 5.14, h: 0.6, sill: 1.55 };
export const STREET_WINDOWS: readonly Opening[] = [
  { ...barred, x: 5, kind: 'kitchen', dressing: 'open' },
  { ...barred, x: 9, kind: 'workshop' },
  { ...barred, x: 12.3, kind: 'bunks', dressing: 'blinds', down: 0.3 },
  { ...first, x: 3.65, kind: 'laundry' },
  { ...first, x: 8, kind: 'library', dressing: 'open' },
  { ...first, x: 13.3, kind: 'grow' },
  { ...second, x: 2.5, w: 1.3, kind: 'jungle' },
  { ...behindRail, x: 5.2, w: 1.3, kind: 'aquarium' },
  { ...behindRail, x: 9.45, wide: 1.65, kind: 'telly', dressing: 'sheer' },
  { ...second, x: 11.2, wide: 1.65, kind: 'party' },
  { ...behindRail, x: 12.9, wide: 1.65, kind: 'dark', dressing: 'half' },
].map((o, i) => ({ ...o, seed: 40 + i }) as Opening);

// ── People with a model ──────────────────────────────────────────────────────────────────────────

export interface Tenant {
  id: string;
  place: TenantPlace;
  model: 'npc' | 'hologram';
  /** Feet; `yaw` 0 looks out of the window. */
  at: V3;
  yaw: number;
  height: number;
  /** Their clothes in another colour, as with the people on the Street. */
  dye: number;
  brighter: number;
  fade: number;
  /** The lamp of their room; it lights nothing else. */
  lamp: { at: V3; hex: number; power: number };
  /** What goes round and round, and what they do on top of it, by the clock. */
  base: string;
  acts: ReadonlyArray<{ clip: string; at: number }>;
  /** Seconds until the acts begin again (made longer to a whole number of rounds of `base`). */
  round: number;
}

export const TENANTS: readonly Tenant[] = [
  {
    id: 'angry', place: 'exterior', model: 'hologram', at: [-1.92, 6.18, -0.28], yaw: 1.25, height: 1.64, dye: 0xd98a74, brighter: 4, fade: 0.7,
    lamp: { at: [-1.5, 8, 0], hex: 0xffc98a, power: 2 }, base: 'idle', acts: [{ clip: 'angry_01', at: 0.6 }, { clip: 'explain', at: 4 }, { clip: 'angry_01', at: 5.9 }, { clip: 'deny', at: 9 }], round: 15,
  },
  {
    id: 'calm', place: 'exterior', model: 'npc', at: [-1.02, 6.18, -0.34], yaw: -1.2, height: 1.74, dye: 0x8fa7c4, brighter: 3.6, fade: 0.6,
    lamp: { at: [-1.5, 8, 0], hex: 0xffc98a, power: 2 }, base: 'wait', acts: [{ clip: 'shrug', at: 2.4 }, { clip: 'deny', at: 4.4 }, { clip: 'explain_left', at: 6.3 }, { clip: 'fold_arms', at: 9 }], round: 30,
  },
  {
    id: 'reader', place: 'exterior', model: 'npc', at: [-4.3, 6.18, -0.3], yaw: 2.75, height: 1.66, dye: 0xc99a62, brighter: 5, fade: 0.85,
    lamp: { at: [-5.1, 7.75, 0], hex: 0xffb866, power: 2.7 }, base: 'wait', acts: [{ clip: 'look_around', at: 1.5 }], round: 24,
  },
  {
    id: 'miner', place: 'exterior', model: 'hologram', at: [1.1, 6.18, -0.25], yaw: 2.5, height: 1.68, dye: 0x9fb8a8, brighter: 4, fade: 0.75,
    lamp: { at: [1.5, 7.6, -0.5], hex: 0x52ffbe, power: 2.34 }, base: 'idle', acts: [{ clip: 'think', at: 2 }, { clip: 'think', at: 6.2 }, { clip: 'agree', at: 10 }], round: 15,
  },
  {
    id: 'fixer', place: 'street', model: 'npc', at: [8.8, 0.25, 1.3], yaw: 0.5, height: 1.72, dye: 0x9db0c4, brighter: 3, fade: 0.7,
    lamp: { at: [9.3, 2.1, 1.1], hex: 0xe4f1ff, power: 1.6 }, base: 'wait', acts: [{ clip: 'think', at: 5 }, { clip: 'shrug', at: 11 }, { clip: 'look_around', at: 20 }], round: 42,
  },
  {
    id: 'watcher', place: 'street', model: 'hologram', at: [8.15, 2.42, 1.3], yaw: -0.3, height: 1.62, dye: 0xc8a888, brighter: 3.4, fade: 0.8,
    lamp: { at: [7.5, 3.95, 1.1], hex: 0xffc27a, power: 1.6 }, base: 'idle', acts: [{ clip: 'look_around', at: 4 }, { clip: 'fold_arms', at: 26 }], round: 46,
  },
];

// ── Small figures ────────────────────────────────────────────────────────────────────────────────

/** One joint that swings: `mid` + `by`·sin; radians, or metres from where it was put. */
export interface Swing {
  /** Name of the joint, after the figure's own name; '' is the whole figure. */
  joint: '' | 'Torso' | 'Head' | 'ArmL' | 'ArmR' | 'ForeL' | 'ForeR' | 'LegL' | 'LegR' | 'Tail';
  on: 'x' | 'y' | 'z' | 'rx' | 'ry' | 'rz';
  mid: number;
  by: number;
  /** Seconds for one swing, and how far into it they begin (0..1). */
  every: number;
  late?: number;
  /** Rests at both ends. */
  hold?: boolean;
}

export interface Figure {
  name: string;
  place: TenantPlace;
  kind: 'person' | 'cat';
  at: V3;
  height: number;
  skin: number;
  hair: number;
  top: number;
  legs: number;
  longHair?: boolean;
  item?: 'cigarette' | 'phone' | 'ladle';
  /** Colour of the light behind them. */
  rim: number;
  swings: readonly Swing[];
}

const still = (joint: Swing['joint'], on: Swing['on'], mid: number): Swing => ({ joint, on, mid, by: 0, every: 1 });

const BLOCK_FIGURES: readonly Figure[] = [
  {
    // On the balcony with the telly still on behind him
    name: 'Smoker', place: 'exterior', kind: 'person', at: [-4.1, 9.25, 1.28], height: 1.76, skin: 0xc09070, hair: 0x2a1c14, top: 0x6a7480, legs: 0x2c3444, item: 'cigarette', rim: 0x62b4ff,
    swings: [
      still('', 'ry', 0.35), { joint: 'Torso', on: 'rx', mid: 0.14, by: 0.02, every: 4 }, { joint: 'Head', on: 'rx', mid: 0, by: 0.12, every: 7, hold: true }, { joint: 'Head', on: 'ry', mid: 0, by: 0.3, every: 11 },
      { joint: 'ArmR', on: 'rx', mid: -0.75, by: 0.2, every: 7, hold: true, late: 0.5 }, still('ArmR', 'rz', -0.1), { joint: 'ForeR', on: 'rx', mid: -1.35, by: -0.85, every: 7, hold: true },
      still('ArmL', 'rx', -0.6), still('ForeL', 'rx', -0.75),
    ],
  },
  {
    name: 'Dancer', place: 'exterior', kind: 'person', at: [1.15, 12.25, -0.1], height: 1.66, skin: 0xd8a488, hair: 0x5a1e3c, top: 0x3fb0a8, legs: 0x2a2440, longHair: true, rim: 0xff5fb0,
    swings: [
      { joint: '', on: 'x', mid: 0, by: 0.09, every: 1 }, { joint: '', on: 'y', mid: 0, by: 0.03, every: 0.5 }, { joint: 'Torso', on: 'rz', mid: 0, by: 0.1, every: 1, late: 0.25 }, { joint: 'Torso', on: 'ry', mid: 0.2, by: 0.3, every: 2 },
      { joint: 'Head', on: 'rz', mid: 0, by: 0.18, every: 1 }, { joint: 'ArmR', on: 'rz', mid: -2.3, by: 0.3, every: 1 }, { joint: 'ForeR', on: 'rz', mid: -0.5, by: 0.4, every: 1, late: 0.2 },
      { joint: 'ArmL', on: 'rz', mid: 2.3, by: 0.3, every: 1, late: 0.5 }, { joint: 'ForeL', on: 'rz', mid: 0.5, by: 0.4, every: 1, late: 0.7 },
    ],
  },
  {
    name: 'Partner', place: 'exterior', kind: 'person', at: [1.88, 12.25, -0.4], height: 1.78, skin: 0xa87858, hair: 0x15100e, top: 0xd0a040, legs: 0x262c38, rim: 0xff5fb0,
    swings: [
      { joint: '', on: 'x', mid: 0, by: 0.06, every: 1, late: 0.5 }, still('', 'ry', -0.5), { joint: 'Torso', on: 'rz', mid: 0, by: 0.08, every: 1 }, { joint: 'Head', on: 'rx', mid: 0.05, by: 0.14, every: 0.5 },
      { joint: 'ArmR', on: 'rx', mid: -0.7, by: 0.3, every: 1 }, { joint: 'ForeR', on: 'rx', mid: -1.4, by: 0.3, every: 1 }, { joint: 'ArmL', on: 'rx', mid: -0.7, by: 0.3, every: 1, late: 0.5 }, { joint: 'ForeL', on: 'rx', mid: -1.4, by: 0.3, every: 1, late: 0.5 },
    ],
  },
  {
    // Up and down between the boxes
    name: 'Caller', place: 'exterior', kind: 'person', at: [1.5, 15.25, 0], height: 1.72, skin: 0xd0a080, hair: 0x6a4020, top: 0xb04a3c, legs: 0x343c50, longHair: true, item: 'phone', rim: 0xffdca8,
    swings: [
      { joint: '', on: 'x', mid: 0, by: 0.5, every: 6.4 }, { joint: '', on: 'ry', mid: 0, by: 1.3, every: 6.4, late: 0.25, hold: true }, { joint: 'LegL', on: 'rx', mid: 0, by: 0.4, every: 1.1 }, { joint: 'LegR', on: 'rx', mid: 0, by: 0.4, every: 1.1, late: 0.5 },
      still('ArmR', 'rx', -0.6), still('ArmR', 'rz', -0.35), still('ForeR', 'rx', -2.35), { joint: 'ArmL', on: 'rx', mid: -0.5, by: 0.35, every: 1.9 }, { joint: 'ForeL', on: 'rx', mid: -1.1, by: 0.45, every: 1.9, late: 0.15 }, { joint: 'Head', on: 'rx', mid: 0.08, by: 0.1, every: 2.3 },
    ],
  },
  {
    name: 'Cook', place: 'exterior', kind: 'person', at: [-4.7, 15.2, -0.25], height: 1.68, skin: 0xe0b090, hair: 0x807468, top: 0xe4ddc8, legs: 0x4a3a34, item: 'ladle', rim: 0xffd394,
    swings: [
      still('', 'ry', 0.9), { joint: 'Torso', on: 'rx', mid: 0.12, by: 0.03, every: 1.4 }, { joint: 'ArmR', on: 'rx', mid: -0.8, by: 0.12, every: 1.4 }, { joint: 'ArmR', on: 'rz', mid: 0, by: 0.16, every: 1.4, late: 0.25 }, still('ForeR', 'rx', -0.8),
      still('ArmL', 'rx', -0.5), still('ForeL', 'rx', -1), { joint: 'Head', on: 'rx', mid: 0.25, by: 0.1, every: 5 },
    ],
  },
  {
    name: 'Typist', place: 'exterior', kind: 'person', at: [-1.35, 8.86, -0.5], height: 1.72, skin: 0xb08468, hair: 0x1a1420, top: 0x404a5c, legs: 0x20242c, rim: 0x58d8ff,
    swings: [
      still('', 'ry', 2.9), { joint: 'Torso', on: 'rx', mid: 0.1, by: 0.02, every: 3 }, { joint: 'Head', on: 'ry', mid: 0, by: 0.28, every: 5, hold: true },
      { joint: 'ArmR', on: 'rx', mid: -0.7, by: 0.03, every: 0.4 }, { joint: 'ForeR', on: 'rx', mid: -0.8, by: 0.08, every: 0.37 }, { joint: 'ArmL', on: 'rx', mid: -0.7, by: 0.03, every: 0.45 }, { joint: 'ForeL', on: 'rx', mid: -0.8, by: 0.08, every: 0.41 },
    ],
  },
  {
    name: 'Cat', place: 'exterior', kind: 'cat', at: [-4.15, 4.03, 0.5], height: 0.34, skin: 0xe09a50, hair: 0xa05a24, top: 0xd08a42, legs: 0, rim: 0xffb26a,
    swings: [still('', 'ry', 0.5), { joint: 'Tail', on: 'rz', mid: 0.15, by: 0.35, every: 3.2 }, { joint: 'Head', on: 'ry', mid: 0.1, by: 0.55, every: 6, hold: true }],
  },
];

/** Those on the Street do what some of them do over there. */
const double = (of: string, name: string, at: V3, more: Partial<Figure>): Figure => ({ ...BLOCK_FIGURES.find((f) => f.name === of)!, name, place: 'street', at, ...more });
export const FIGURES: readonly Figure[] = [
  ...BLOCK_FIGURES,
  double('Cook', 'StreetCook', [4.75, 0.25, 1.35], { top: 0x7a8fa0, hair: 0x2c1c14 }),
  double('Dancer', 'StreetDancer', [11.25, 3.5, 1.35], { height: 1.62, top: 0xd0b040, hair: 0x1c1416 }),
];

/** Where a joint is at `t`. */
export function swingAt(s: Swing, t: number): number {
  let w = Math.sin(2 * Math.PI * (t / s.every + (s.late ?? 0)));
  if (s.hold) w = Math.sin((Math.PI / 2) * Math.min(1, Math.max(-1, w * 2.2)));
  return s.mid + s.by * w;
}

/** The acts come round after a whole number of rounds of what goes on under them. */
export const wholeRound = (round: number, base: number): number => Math.max(1, Math.ceil(round / base - 1e-6)) * base;
