/**
 * The plan of the prologue („Nowa Warszawa 2031 · 06:30”): which set is on show when, where the
 * camera goes, what moves and what the implant writes. Only numbers and texts: the old game plays it
 * from here (prologueScene.ts) and Godot from `godot/data/prologue.json` (scripts/godot/export-data.ts).
 */
export type V3 = [number, number, number];
export type PrologueSetId = 'exterior' | 'corridor' | 'capsule';

export interface PrologueShot {
  id: string;
  set: PrologueSetId;
  from: number;
  to: number;
  /** The camera's way, and that of the point it looks at. */
  cam: [V3, V3];
  look: [V3, V3];
  /** Seconds out of black at the start and into black at the end. */
  fadeIn?: number;
  fadeOut?: number;
  /** The camera follows Fagatka: how much, and how far below the bone. */
  follow?: [weight: number, drop: number];
}

export const PROLOGUE_SHOTS: readonly PrologueShot[] = [
  { id: 'block', set: 'exterior', from: 0, to: 5, cam: [[-4.5, 13.5, 15], [1.6, 5.2, 8.8]], look: [[0.4, 10.2, -2.5], [0.2, 5, -2.5]], fadeIn: 0.7 },
  { id: 'windows', set: 'exterior', from: 5, to: 8, cam: [[-3.5, 7.75, 4.5], [0.3, 7.85, 4.1]], look: [[-2.9, 7.7, 0], [0.75, 7.75, 0]] },
  { id: 'sign', set: 'exterior', from: 8, to: 10.2, cam: [[7.3, 8.5, 6.2], [6.7, 9.2, 5.4]], look: [[3.7, 10.6, 1.9], [3.9, 10.9, 1.9]] },
  { id: 'street', set: 'exterior', from: 10.2, to: 12.8, cam: [[-4.9, 0.55, 9.4], [-3.7, 0.8, 8.2]], look: [[1, 1.75, 0.8], [0.8, 1.7, 0.8]], fadeOut: 0.4 },
  { id: 'corridor', set: 'corridor', from: 12.8, to: 17.3, cam: [[0.05, 1.45, 2.2], [-0.08, 1.28, -7.8]], look: [[0, 1.22, -11.5], [0.1, 1.25, -11.8]], fadeIn: 0.4 },
  { id: 'door', set: 'corridor', from: 17.3, to: 19, cam: [[0.42, 1.42, -10.5], [0.7, 1.5, -10.95]], look: [[1.06, 1.5, -12], [1.13, 1.53, -12]], fadeOut: 0.35 },
  { id: 'room', set: 'capsule', from: 19, to: 23.5, cam: [[-2.05, 1.78, 1.95], [-0.9, 1.18, 0.78]], look: [[0.35, 0.9, -0.75], [0.95, 0.62, -0.55]], fadeIn: 0.45 },
  { id: 'clock', set: 'capsule', from: 23.5, to: 25.7, cam: [[-0.42, 0.86, -1.02], [-0.26, 0.8, -1.2]], look: [[0.24, 0.6, -1.84], [0.26, 0.6, -1.84]] },
  { id: 'sleep', set: 'capsule', from: 25.7, to: 30.7, cam: [[-0.55, 1.05, 0.35], [0.02, 0.92, -0.3]], look: [[1.1, 0.56, -0.5], [1.12, 0.6, -0.85]], follow: [0.35, -0.04] },
  { id: 'diode', set: 'capsule', from: 30.7, to: 32.1, cam: [[-0.95, 1.62, 0.42], [-0.82, 1.72, 0.28]], look: [[-0.12, 2.22, -0.55], [-0.14, 2.24, -0.55]] },
  { id: 'face', set: 'capsule', from: 32.1, to: 36.1, cam: [[0.12, 0.86, -0.36], [0.24, 0.98, -0.46]], look: [[1.08, 0.62, -0.98], [1.06, 0.72, -0.92]], follow: [0.85, -0.03], fadeOut: 0.35 },
  { id: 'implant', set: 'capsule', from: 36.1, to: 43.1, cam: [[0.62, 0.84, -0.9], [0.5, 0.95, -0.84]], look: [[-0.3, 1.75, -0.7], [-1.4, 1.02, -1.05]] },
  { id: 'wake', set: 'capsule', from: 43.1, to: 49.7, cam: [[-0.95, 0.95, 0.62], [-0.62, 1.18, 0.42]], look: [[0.62, 0.78, -0.45], [0.45, 1.1, -0.45]], follow: [0.6, -0.05], fadeIn: 0.35 },
  { id: 'finale', set: 'capsule', from: 49.7, to: 54.1, cam: [[-0.62, 1.18, 0.42], [-1.55, 1.55, -0.3]], look: [[0.45, 1.1, -0.45], [0.4, 1, -0.45]], follow: [0.55, -0.05], fadeOut: 1.6 },
];

const shotAt = (id: string) => PROLOGUE_SHOTS.find((s) => s.id === id)!;

/** What happens when, seconds from the start. */
export const PROLOGUE_TIMES = {
  length: PROLOGUE_SHOTS[PROLOGUE_SHOTS.length - 1].to,
  title: [0.4, 4.7] as [number, number],
  /** The clock by the bunk turns to 06:30. */
  clock: shotAt('clock').from + 1.1,
  /** The implant flashes in her eye and she jolts awake. */
  flash: shotAt('face').from + 0.45,
  /** What she sees out of that eye. */
  implant: shotAt('implant').from,
  /** Cut to her on the edge of the bunk; she stands up. */
  wake: shotAt('wake').from,
  lookAround: shotAt('finale').from + 0.4,
  finale: shotAt('finale').from,
};

/** Named parts of the sets that go from one place to another between two seconds. */
export const PROLOGUE_MOVES: ReadonlyArray<{ part: string; set: PrologueSetId; from: number; to: number; way: [V3, V3] }> = [
  { part: 'DroneA', set: 'exterior', from: 0, to: 12.8, way: [[-15, 12.6, 3.2], [13, 13.6, 1.5]] },
  { part: 'DroneB', set: 'exterior', from: 6.5, to: 12.8, way: [[13.5, 12.4, -2.5], [-3, 11.4, -2.2]] },
  { part: 'DroneC', set: 'exterior', from: 0, to: 12.8, way: [[9, 17.5, -9], [-12, 16.2, -9]] },
];

/** People under the block: where they are at `at`, where they walk to, and how fast (m/s). */
export const PROLOGUE_STROLLS: ReadonlyArray<{ at: number; x: number; z: number; toX: number; toZ: number; pace: number }> = [
  { at: 10.2, x: 4.3, z: 2.9, toX: -9, toZ: 2.6, pace: 1.1 },
  { at: 10.2, x: -2.3, z: 2.1, toX: 12, toZ: 2.2, pace: 1.24 },
  { at: 10.2, x: 3.1, z: 6.6, toX: 2.9, toZ: 1.3, pace: 1.05 },
];

/** The view out of the eye, seconds into its shot → value; straight lines in between. */
export type Keys = ReadonlyArray<readonly [number, number]>;
export const IMPLANT = {
  /** How far the eyelids are open. */
  lids: [[0, 0], [0.35, 0.42], [0.6, 0.05], [0.85, 0.12], [1.4, 0.85], [2.3, 1], [3.2, 1], [3.28, 0.08], [3.42, 1], [6.6, 1], [6.95, 0]] as Keys,
  /** The cold blue impulse that runs down the picture (0..1, outside that nothing). */
  pulse: [[0.45, -0.1], [1.5, 1.1]] as Keys,
  /** Interference. */
  noise: [[0, 1], [0.7, 0.35], [1.4, 0.85], [1.75, 0.2], [3.15, 0.2], [3.28, 1], [3.6, 0.15], [5, 0.2], [5.3, 0.9], [5.6, 0.1], [6.4, 0.2], [6.8, 1]] as Keys,
  /** The message, and how much of the update is done; after it she sees the room clear for a moment. */
  text: [[1.3, 0], [1.5, 1], [5.3, 1], [5.45, 0]] as Keys,
  done: [[1.7, 0], [2.7, 0.31], [3.5, 0.34], [4.5, 0.99], [5, 0.99], [5.1, 1]] as Keys,
  /** The eye sees sharp only after a while. */
  blur: [[0, 1], [1.2, 0.8], [3.2, 0.25], [3.9, 0]] as Keys,
};

export const IMPLANT_TEXTS = {
  head: 'IMPLANT SIATKÓWKI · PRAWE OKO',
  title: 'PRZYMUSOWA AKTUALIZACJA',
  overdue: 'Nieopłacona od 3 miesięcy. Odmowa niedostępna.',
  busy: 'Nie zamykaj oczu',
} as const;

export function keyedAt(keys: Keys, t: number): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t < t1) {
      const [t0, v0] = keys[i - 1];
      return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
    }
  }
  return keys[keys.length - 1][1];
}

export function shotIndexAt(t: number): number {
  const i = PROLOGUE_SHOTS.findIndex((s) => t < s.to);
  return i < 0 ? PROLOGUE_SHOTS.length - 1 : i;
}

/** How black the picture is in a shot. */
export function fadeAt(shot: PrologueShot, t: number): number {
  const start = shot.fadeIn ? 1 - (t - shot.from) / shot.fadeIn : 0;
  const end = shot.fadeOut ? 1 - (shot.to - t) / shot.fadeOut : 0;
  return Math.min(1, Math.max(0, start, end));
}
