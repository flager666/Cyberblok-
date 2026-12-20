/**
 * WITEK-OMEGA's footwork, as pure numbers. The mech is seen from the front, standing on the screen
 * as on a floor: its feet stay planted where they touched down while the body moves, and a foot
 * steps when it is left too far behind (sideways) or after a stride of walking up or down the
 * screen. While it flies (dash, leap, jet retreat) the feet hang off the body; on landing they drop
 * to the floor. The march is stepped to the engine's own footfalls.
 *
 * World units across the screen for `x`; `lift` is a 0..1 fraction of the step's height.
 */

export type FootIndex = 0 | 1;
/** Foot 0 is the right foot (screen left, −X), foot 1 the left foot (screen right, +X). */
export const FOOT_SIDE: readonly [number, number] = [-1, 1];

export interface GaitConfig {
  /** body centre → each foot's resting spot across the screen */
  stance: number;
  /** a foot this far from its resting spot steps */
  trigger: number;
  /** seconds per step */
  stepTime: number;
  /** a step lands this many seconds of velocity ahead of the resting spot */
  lead: number;
  /** distance walked up or down the screen per step */
  stride: number;
}

export interface FootState {
  /** where the foot is across the screen (planted, or on its way) */
  x: number;
  /** 0 on the floor → 1 at the top of the step (× `height`) */
  lift: number;
  /** step height of the current step (1 normal, more for a stomp) */
  height: number;
  /** forward swing of the knee during the step, 0..1 */
  swing: number;
  stepping: boolean;
  /** 0..1 through the current step */
  k: number;
  fromX: number;
  toX: number;
  dur: number;
  /** this step ends in a stomp (a landing) */
  heavy: boolean;
}

export interface Footfall {
  foot: FootIndex;
  x: number;
  /** a stomp (march, landing) rather than an ordinary step */
  heavy: boolean;
}

/** Height curve of a step: quick lift, short hang, then accelerating into the floor. */
export function stepLift(k: number): number {
  if (k <= 0 || k >= 1) return 0;
  if (k < 0.45) {
    const u = 1 - k / 0.45;
    return 1 - u * u;
  }
  const u = (k - 0.45) / 0.55;
  return 1 - u * u;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const k = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return k * k * (3 - 2 * k);
}

function makeFoot(x: number): FootState {
  return { x, lift: 0, height: 1, swing: 0, stepping: false, k: 0, fromX: x, toX: x, dur: 0.3, heavy: false };
}

export class MechGait {
  readonly feet: [FootState, FootState];
  private depth = 0;
  private last: FootIndex = 1;
  private idle = 0;
  private airborne = false;
  private marchStep = -1;

  constructor(x: number, cfg: GaitConfig) {
    this.feet = [makeFoot(x - cfg.stance), makeFoot(x + cfg.stance)];
  }

  /** Plants both feet at their resting spots (no footfalls). */
  reset(x: number, cfg: GaitConfig) {
    for (const i of [0, 1] as const) {
      Object.assign(this.feet[i], makeFoot(x + FOOT_SIDE[i] * cfg.stance));
    }
    this.depth = 0;
    this.idle = 0;
    this.airborne = false;
    this.marchStep = -1;
  }

  get isAirborne(): boolean {
    return this.airborne;
  }

  /** How far through a step the body is (0 when both feet are down), for the body's rise. */
  get stepPhase(): number {
    for (const f of this.feet) if (f.stepping) return f.k;
    return 0;
  }

  /** The foot carrying the weight while the other steps (null when both are down). */
  get stanceFoot(): FootIndex | null {
    if (this.feet[0].stepping) return 1;
    if (this.feet[1].stepping) return 0;
    return null;
  }

  private idealX(i: FootIndex, x: number, vx: number, cfg: GaitConfig, stanceScale: number): number {
    return x + FOOT_SIDE[i] * cfg.stance * stanceScale + vx * cfg.lead;
  }

  private startStep(i: FootIndex, toX: number, dur: number, height: number, fromK = 0, heavy = false) {
    const f = this.feet[i];
    f.stepping = true;
    f.k = fromK;
    f.fromX = f.x;
    f.toX = toX;
    f.dur = Math.max(0.05, dur);
    f.height = height;
    f.heavy = heavy;
    this.last = i;
    this.idle = 0;
  }

  private advance(i: FootIndex, dt: number, out: Footfall[]) {
    const f = this.feet[i];
    if (!f.stepping) {
      f.lift = 0;
      f.swing = 0;
      return;
    }
    f.k = Math.min(1, f.k + dt / f.dur);
    f.x = f.fromX + (f.toX - f.fromX) * smoothstep(0, 0.9, f.k);
    f.lift = stepLift(f.k);
    f.swing = Math.sin(Math.PI * f.k);
    if (f.k >= 1) {
      f.stepping = false;
      f.x = f.toX;
      f.lift = 0;
      f.swing = 0;
      out.push({ foot: i, x: f.x, heavy: f.heavy });
    }
  }

  /**
   * One frame of walking: the body is at `x` moving `vx` across and `vz` up/down the screen.
   * `stanceScale` widens the stance (bracing). Pushes the feet that touched down onto `out`.
   */
  walk(dt: number, x: number, vx: number, vz: number, cfg: GaitConfig, out: Footfall[], stanceScale = 1): Footfall[] {
    this.marchStep = -1;
    if (this.airborne) {
      // coming down: every foot still in the air drops to the floor from where it hangs
      this.airborne = false;
      for (const i of [0, 1] as const) {
        const f = this.feet[i];
        const target = this.idealX(i, x, 0, cfg, stanceScale);
        if (f.lift > 0.02) {
          // from the top of the step curve: the remaining fall takes 55% of the step time
          this.startStep(i, target, 0.2, f.lift * f.height, 0.45, true);
        } else {
          f.x = target;
        }
      }
    }
    for (const i of [0, 1] as const) this.advance(i, dt, out);

    // a teleport (phase reset, debug jump): plant the feet without stepping
    for (const i of [0, 1] as const) {
      const f = this.feet[i];
      if (Math.abs(f.x - this.idealX(i, x, 0, cfg, stanceScale)) > cfg.stance * 6) {
        Object.assign(f, makeFoot(this.idealX(i, x, 0, cfg, stanceScale)));
      }
    }

    this.depth += Math.abs(vz) * dt;
    this.idle += dt;
    if (this.feet[0].stepping || this.feet[1].stepping) return out;

    const d0 = Math.abs(this.feet[0].x - this.idealX(0, x, vx, cfg, stanceScale));
    const d1 = Math.abs(this.feet[1].x - this.idealX(1, x, vx, cfg, stanceScale));
    const far = Math.max(d0, d1);
    let foot: FootIndex | null = null;
    if (far > cfg.trigger) {
      // the foot left furthest behind goes first; a tie alternates
      foot = Math.abs(d0 - d1) < cfg.trigger * 0.25 ? (this.last === 0 ? 1 : 0) : d0 > d1 ? 0 : 1;
    } else if (this.depth > cfg.stride) {
      foot = this.last === 0 ? 1 : 0;
    } else if (this.idle > 0.9 && far > cfg.trigger * 0.3) {
      // settle into a neat stance after moving
      foot = d0 > d1 ? 0 : 1;
    }
    if (foot !== null) {
      this.depth = Math.max(0, this.depth - cfg.stride);
      const to = this.idealX(foot, x, vx, cfg, stanceScale) + vx * cfg.lead * 0.5;
      this.startStep(foot, to, cfg.stepTime, 1);
    }
    return out;
  }

  /**
   * The march, stepped to the engine: `steps` counts footfalls (0 → n), the right foot first, each
   * landing as `steps` reaches a whole number. Footfalls come out heavy (stomps).
   */
  march(x: number, steps: number, cfg: GaitConfig, out: Footfall[], height = 1.6): Footfall[] {
    this.airborne = false;
    const n = Math.floor(steps);
    if (this.marchStep >= 0 && n > this.marchStep) {
      // the foot of the finished step slams down
      const done = (this.marchStep % 2) as FootIndex;
      const f = this.feet[done];
      f.stepping = false;
      f.lift = 0;
      f.swing = 0;
      f.x = x + FOOT_SIDE[done] * cfg.stance;
      out.push({ foot: done, x: f.x, heavy: true });
    }
    this.marchStep = n;
    const active = (n % 2) as FootIndex;
    const other = active === 0 ? 1 : 0;
    const k = steps - n;
    const a = this.feet[active];
    a.stepping = true;
    a.k = k;
    a.height = height;
    a.x = x + FOOT_SIDE[active] * cfg.stance;
    a.fromX = a.toX = a.x;
    a.lift = stepLift(k);
    a.swing = Math.sin(Math.PI * k);
    const o = this.feet[other];
    o.stepping = false;
    o.lift = 0;
    o.swing = 0;
    o.x = x + FOOT_SIDE[other] * cfg.stance;
    this.last = active;
    return out;
  }

  /**
   * In the air: the feet hang off the body at `spread` × the stance, lifted `lift` (0..1+) and
   * shifted `trail` across the screen (legs trailing a dash).
   */
  air(x: number, cfg: GaitConfig, lift: number, spread = 1, trail = 0) {
    this.airborne = true;
    this.marchStep = -1;
    for (const i of [0, 1] as const) {
      const f = this.feet[i];
      f.stepping = false;
      f.k = 0;
      f.x = x + FOOT_SIDE[i] * cfg.stance * spread + trail;
      f.lift = lift;
      f.height = 1;
      f.swing = 0;
    }
  }
}

/** A damped spring for the body's bob, sway and landing squash (frame-rate independent enough). */
export class Spring {
  x = 0;
  v = 0;

  constructor(
    public stiffness: number,
    public damping: number
  ) {}

  step(target: number, dt: number): number {
    // sub-step long frames so a stiff spring stays stable
    const n = Math.max(1, Math.ceil(dt / 0.02));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = -this.stiffness * (this.x - target) - this.damping * this.v;
      this.v += a * h;
      this.x += this.v * h;
    }
    return this.x;
  }

  kick(dv: number) {
    this.v += dv;
  }

  reset(x = 0) {
    this.x = x;
    this.v = 0;
  }
}
