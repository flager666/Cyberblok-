import { normalizeAngle } from '../game/locomotion';
import { Eased } from './eased';
import { getMotionLibrary } from './motionLibrary';
import type { Posture } from './reach';

/**
 * Losing her balance and catching it: the trunk goes on when the legs have stopped, a shoulder is
 * knocked back, a toe catches the ground. Each is a short score of leans that plays on top of
 * whatever moves her; for two of them trunk and arms come from a recording. Looks only, and it is dropped the moment the player wants something else.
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
  /**
   * Trunk, head and arms do what an actor did: the take, where it starts (seconds) and how fast it
   * plays, and how much of it she takes over. The actor goes over to his left.
   */
  taken?: { take: string; from: number; pace: number; much: Curve };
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

/** With the recordings (`scripts/mocap/takes.ts`) at hand these two are played instead. */
const TAKEN: Partial<Record<Mishap, Score>> = {
  bump: {
    lasts: 1.15,
    taken: { take: 'bump', from: 0.2, pace: 1.1, much: [[0.16, 0.6], [0.5, 0.52], [1.12, 0]] },
    turn: [[0.13, 0.5], [0.52, -0.05], [0.95, 0]],
    crouch: SCORES.bump.crouch,
    hips: SCORES.bump.hips,
    foot: SCORES.bump.foot,
  },
  stumble: {
    lasts: 1.25,
    taken: { take: 'stumble', from: 0.15, pace: 1.2, much: [[0.22, 0.72], [0.55, 0.62], [1.22, 0]] },
    crouch: SCORES.stumble.crouch,
    hips: SCORES.stumble.hips,
    across: SCORES.stumble.across,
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

/** A take that has part of her trunk, head and arms (see RecordedMotion). */
export interface Thrown {
  take: string;
  /** Seconds into it, and how much of it is seen, 0..1. */
  at: number;
  much: number;
  mirror: boolean;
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
  private readonly share = new Eased(FOLLOW);
  private readonly played: Thrown = { take: '', at: 0, much: 0, mirror: false };
  private now: Playing | null = null;

  /** `records`: her arms are free to do what the actor's did. */
  constructor(private readonly records = false) {}

  get playing(): Mishap | null {
    return this.now?.kind ?? null;
  }

  /** What she does of a recording at the moment. */
  get thrown(): Thrown | null {
    return this.played.much > 1e-3 ? this.played : null;
  }

  /** `way`: where it throws her; `goYaw`: where she is being sent at that moment. */
  lose(kind: Mishap, way: number, hard: number, side: 1 | -1, goYaw: number | null): void {
    const taken = this.records ? TAKEN[kind] : undefined;
    const has = taken && getMotionLibrary()?.takes.some((t) => t.name === taken.taken!.take);
    this.now = { score: has ? taken : SCORES[kind], kind, t: 0, way, hard: Math.min(1, hard), side, goYaw };
  }

  /** She has it back, at once: something else needs her body. */
  drop(): void {
    this.now = null;
  }

  reset(): void {
    this.now = null;
    this.played.much = 0;
    for (const e of [...this.leans, ...this.hips, this.share]) e.reset();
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
    const taken = p?.score.taken;
    const { played } = this;
    if (p && taken) {
      // Another one while the last still fades: she goes on with that, seamless enough as it is.
      played.take = taken.take;
      played.mirror = p.side === (p.kind === 'bump' ? 1 : -1);
      played.at = taken.from + p.t * taken.pace;
    }
    played.much = this.share.to(p && taken ? at(taken.much, p.t) * p.hard : 0, dt, rate);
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
