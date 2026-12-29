import { normalizeAngle } from '../game/locomotion';
import { Eased } from './eased';
import type { Posture } from './reach';

/**
 * Losing her balance and catching it: the trunk goes on when the legs have stopped, a shoulder is
 * knocked back, a toe catches the ground. Each is a short score of leans that plays on top of
 * whatever moves her. Looks only, and it is dropped the moment the player wants something else.
 */

/** Seconds and how much, from one extreme to the next; it starts from nothing. */
type Curve = ReadonlyArray<readonly [number, number]>;

interface Score {
  lasts: number;
  stoop?: Curve;
  nod?: Curve;
  /** Towards the side it came from (see `side` below). */
  turn?: Curve;
  tilt?: Curve;
  guard?: Curve;
  wide?: Curve;
  crouch?: Curve;
  /** Hips along the way she is thrown, and across it, to the side (tiles). */
  hips?: Curve;
  across?: Curve;
  /** One foot goes that way as well, for so long (seconds, tiles). */
  foot?: { from: number; to: number; far: number };
}

export type Mishap = 'brake' | 'rebound' | 'bump' | 'stumble';

const SCORES: Record<Mishap, Score> = {
  // From a run to a stand: the legs hold, the trunk tips over them, one more step catches it.
  brake: {
    lasts: 1.45,
    stoop: [[0.14, -0.03], [0.52, 0.52], [1, -0.08], [1.42, 0]],
    nod: [[0.14, 0], [0.52, -0.24], [1, 0.05], [1.42, 0]],
    turn: [[0.5, 0.1], [1.2, 0]],
    wide: [[0.14, 0], [0.44, 0.6], [0.62, 0.45], [1.05, 0]],
    crouch: [[0.2, 0], [0.55, 0.05], [1.15, 0]],
    hips: [[0.22, 0], [0.58, 0.095], [1.12, -0.012], [1.45, 0]],
    foot: { from: 0.24, to: 0.86, far: 0.2 },
  },
  // The arms push her off a wall: a step back.
  rebound: {
    lasts: 1.6,
    stoop: [[0.16, 0], [0.42, -0.09], [0.85, 0.02], [1.3, 0]],
    nod: [[0.16, 0.05], [0.42, 0.08], [1, 0]],
    crouch: [[0.14, 0.03], [0.44, 0.045], [1.1, 0]],
    hips: [[0.12, 0], [0.42, 0.09], [1.1, 0.05], [1.5, 0]],
    foot: { from: 0.1, to: 1.18, far: 0.2 },
  },
  // Into somebody: the shoulder springs back, a step to the side.
  bump: {
    lasts: 1.15,
    stoop: [[0.12, 0.08], [0.5, -0.02], [0.9, 0]],
    turn: [[0.13, 0.62], [0.52, -0.1], [0.95, 0]],
    tilt: [[0.15, -0.13], [0.55, 0.03], [0.95, 0]],
    guard: [[0.18, 0.6], [0.45, 0.45], [0.95, 0]],
    crouch: [[0.2, 0.03], [0.8, 0]],
    hips: [[0.2, 0.1], [0.5, 0.11], [1.1, 0]],
    foot: { from: 0.03, to: 0.74, far: 0.19 },
  },
  // A toe catches: over she goes, the arms fly out, and a few steps later she has it back.
  stumble: {
    lasts: 1.25,
    stoop: [[0.2, 0.36], [0.5, 0.24], [0.95, -0.03], [1.25, 0]],
    nod: [[0.2, -0.05], [0.55, 0.1], [1.1, 0]],
    turn: [[0.18, 0.2], [0.5, -0.14], [0.95, 0]],
    tilt: [[0.22, 0.12], [0.55, -0.06], [1, 0]],
    wide: [[0.18, 0.8], [0.5, 0.65], [1.05, 0]],
    crouch: [[0.08, 0], [0.28, 0.075], [0.6, 0.02], [0.95, 0]],
    hips: [[0.22, 0.05], [0.8, 0]],
    across: [[0.3, 0.09], [0.75, -0.04], [1.2, 0]],
  },
};

/** She follows the score this closely, and lets go of it this fast when it is dropped (1/s). */
const FOLLOW = 24;
const LET_GO = 9;
/** Another way than the one she went when it happened: the player has other plans (radians). */
const OTHER_WAY = 0.7;

const LEANS = ['stoop', 'nod', 'turn', 'tilt', 'guard', 'wide', 'crouch'] as const;

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

function at(curve: Curve | undefined, t: number): number {
  let from: readonly [number, number] = [0, 0];
  for (const to of curve ?? []) {
    if (t < to[0]) return from[1] + (to[1] - from[1]) * smooth((t - from[0]) / (to[0] - from[0]));
    from = to;
  }
  return from[1];
}

/** How far the hips are off their place, and where one foot is set down to catch her (tiles, world). */
export interface Sway {
  x: number;
  z: number;
  foot: { x: number; z: number } | null;
}

interface Playing {
  score: Score;
  kind: Mishap;
  t: number;
  /** Which way she is thrown (yaw), how hard (0..1), and from which side it came (1: her left). */
  way: number;
  hard: number;
  side: 1 | -1;
  /** Where the controls sent her then. */
  goYaw: number | null;
}

export class Balance {
  readonly lean: Pick<Posture, (typeof LEANS)[number]> = { stoop: 0, nod: 0, turn: 0, tilt: 0, guard: 0, wide: 0, crouch: 0 };
  readonly sway: Sway = { x: 0, z: 0, foot: null };
  private readonly leans = LEANS.map(() => new Eased(FOLLOW));
  private readonly hips = [new Eased(FOLLOW), new Eased(FOLLOW)];
  private now: Playing | null = null;

  get playing(): Mishap | null {
    return this.now?.kind ?? null;
  }

  /** `way`: where it throws her; `goYaw`: where she is being sent at that moment. */
  lose(kind: Mishap, way: number, hard: number, side: 1 | -1, goYaw: number | null): void {
    this.now = { score: SCORES[kind], kind, t: 0, way, hard: Math.min(1, hard), side, goYaw };
  }

  /** She has it back, at once: something else needs her body. */
  drop(): void {
    this.now = null;
  }

  reset(): void {
    this.now = null;
    for (const e of [...this.leans, ...this.hips]) e.reset();
  }

  update(dt: number, goYaw: number | null): void {
    const n = this.now;
    if (n) {
      n.t += dt;
      if (n.t > n.score.lasts || this.isOver(n, goYaw)) this.now = null;
    }
    const p = this.now;
    const rate = p ? FOLLOW : LET_GO;
    LEANS.forEach((key, i) => {
      const side = key === 'turn' || key === 'tilt' ? p?.side ?? 1 : 1;
      this.lean[key] = this.leans[i].to(p ? at(p.score[key], p.t) * p.hard * side : 0, dt, rate);
    });
    const along = p ? at(p.score.hips, p.t) * p.hard : 0;
    // To her left of the way she goes.
    const across = p ? at(p.score.across, p.t) * p.hard * p.side : 0;
    const [sin, cos] = p ? [Math.sin(p.way), Math.cos(p.way)] : [0, 0];
    this.sway.x = this.hips[0].to(sin * along + cos * across, dt, rate);
    this.sway.z = this.hips[1].to(cos * along - sin * across, dt, rate);
    const foot = p?.score.foot;
    const steps = p && foot && p.t >= foot.from && p.t < foot.to;
    this.sway.foot = steps ? { x: sin * foot.far * p.hard, z: cos * foot.far * p.hard } : null;
  }

  /** Has the player made another move since? */
  private isOver({ kind, goYaw: was }: Playing, goYaw: number | null): boolean {
    if (goYaw === null) return kind === 'stumble';
    return was === null || Math.abs(normalizeAngle(goYaw - was)) > OTHER_WAY;
  }
}
