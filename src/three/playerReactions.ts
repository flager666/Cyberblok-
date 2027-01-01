import * as THREE from 'three';
import { normalizeAngle, RUN_ANIM_SPEED_THRESHOLD, type LocomotionState } from '../game/locomotion';
import type { Manner } from '../game/manner';
import { Balance, type Sway, type Thrown } from './balance';
import { Eased } from './eased';
import type { Posture, ReachInput } from './reach';

/**
 * How Fagatka answers to what is around her and to what she has been through: hands against a wall
 * she runs into, a shoulder drawn back beside people and a glance at them, breath after a long run,
 * a hunch in the rain, her balance lost and caught again, and the manner the story gives her. Looks
 * only: nothing here changes where or how fast she goes. Everything draws back while a scene, a
 * gesture or a thing in her hand needs her body (`busy`).
 */

export interface Person {
  id: string;
  /** Between the eyes (world). */
  head: THREE.Vector3;
}

export interface Surroundings {
  x: number;
  z: number;
  loco: LocomotionState;
  /** Speed over the ground, tiles/s. */
  speed: number;
  /** Where the controls send her, as a yaw, or null. */
  goYaw: number | null;
  people: readonly Person[];
  /** Somebody she has just run into. */
  bumped?: Person | null;
  rain: boolean;
  weak: boolean;
  manner: Manner;
  busy: boolean;
  /** May the middle of her body be there? */
  walkable(x: number, z: number): boolean;
  /** The first solid surface that way, no further than `far`. Asked once per wall. */
  probe(from: THREE.Vector3, way: THREE.Vector3, far: number): THREE.Vector3 | null;
}

export interface Reaction {
  brace: readonly ReachInput[];
  posture: Posture;
  sway: Sway;
  /** A recording that has part of her trunk and arms while she catches her balance. */
  thrown: Thrown | null;
  watch: { point: THREE.Vector3; weight: number } | null;
}

/** Seconds of running until she is out of breath, weak and well; and until she has it back. */
const RUN_OUT = 13;
const RUN_OUT_WEAK = 6;
const GET_BACK = 9;
/** So much of it goes unnoticed. */
const BREATH_FROM = 0.4;
/** Breaths per second: just noticeable, and spent. */
const BREATH_RATE = [0.45, 0.72] as const;

/** Rain: how long she still minds it a lot, and what stays (0..1). */
const RAIN_FRESH = 5;
const RAIN_USED_TO = 0.6;

/** Beside people: from how far she draws her shoulder back (tiles, middle to middle), and how much. */
const PASS_FROM = 1.4;
const PASS_CLOSE = 0.9;
const PASS_TURN = 0.4;
const PASS_TILT = 0.055;

const GLANCE_FROM = 3.4;
const GLANCE_ROUND = 1.35;
/** A glance lasts this long, and the same person is left alone for so long afterwards (seconds). */
const GLANCE = 1.5;
const GLANCE_AGAIN = 14;
/** Somebody else may come next after this. */
const GLANCE_NEXT = 2.2;

/** What each manner does to her on top of the way she walks (radians; see Posture). */
const MANNERS: Record<Manner, Pick<Posture, 'stoop' | 'nod' | 'shrug' | 'guard' | 'crouch'>> = {
  free: { stoop: 0, nod: 0, shrug: 0, guard: 0, crouch: 0 },
  sleepy: { stoop: 0.07, nod: 0.1, shrug: -0.09, guard: 0, crouch: 0 },
  wary: { stoop: 0.1, nod: 0, shrug: 0.08, guard: 0.7, crouch: 0.012 },
  bold: { stoop: -0.035, nod: -0.03, shrug: -0.05, guard: 0, crouch: 0 },
};
const MANNER_KEYS = ['stoop', 'nod', 'shrug', 'guard', 'crouch'] as const;
/** She takes to it, and lets go of it, this fast (1/s). */
const MANNER_RATE = 3;

/** Wary, she looks aside this often and for so long (seconds), this far round (radians). */
const ASIDE_EVERY = [2.4, 4.6] as const;
const ASIDE_FOR = [0.75, 1.25] as const;
const ASIDE_ROUND = [0.65, 1.05] as const;
const ASIDE_FAR = 4;
const EYES = 1.35;

/** She has to come at a wall this fast (tiles/s) and this squarely (cosine) to put a hand up. */
const BRACE_FROM = 1.05;
const BRACE_SQUARE = 0.75;
/** Faster than this it takes both hands, unless she comes slantwise and slides along. */
const BRACE_BOTH = 1.9;
const BRACE_STRAIGHT = 0.95;
/** Sliding along she takes the hand off after so far (tiles). */
const BRACE_ALONG = 0.22;
/** The hands go up this long before she is there. */
const BRACE_AHEAD = 0.26;
const BRACE_UP = 0.2;
const BRACE_OFF = 0.38;
/** Pushing on, she stands with her hands on the wall so long at most. */
const BRACE_HOLD = 1.1;
const BRACE_HEIGHT = 1.13;
/** Hands to the side of the middle, and how far from there the wall may be (tiles). */
const BRACE_APART = 0.17;
const BRACE_NEAR = 0.16;
const BRACE_FAR = 0.62;
/** How far she tips towards the wall, running into it flat out (radians). */
const BRACE_GIVE = 0.17;

/** So long at a full run (seconds, tiles/s) and a sudden stop takes a moment to get over. */
const FULL_RUN = 1.95;
const RAN_FOR = 1;
/** Running into a wall or somebody at this speed she is thrown back (tiles/s). */
const THROWN_FROM = 1.9;
/** This close to where the way ends somebody stands there, not a wall (tiles). */
const IN_THE_WAY = 0.85;
/** Out of breath or weak, running, she stumbles after this long (seconds), and not again for so long. */
const STUMBLE_AFTER = [2.5, 7] as const;
const STUMBLE_AGAIN = 12;
const STUMBLE_SPENT = 0.97;
const STUMBLE_SPENT_WEAK = 0.4;

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
const swing = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (t * (6 * t - 15) + 10);
};

interface Brace {
  hands: ReachInput[];
  t: number;
  /** Where she stands against the wall. */
  x: number;
  z: number;
  /** Into the wall, as a yaw. */
  way: number;
  speed: number;
  /** When she got there, and when she lets go again. */
  hit: number | null;
  back: number | null;
  from: number;
}

export class PlayerReactions {
  /** 0: rested, 1: spent. */
  private spent = 0;
  private phase = 0;
  private wetFor = 0;
  private readonly breath = new Eased(5);
  private readonly wet = new Eased(4);
  private readonly slump = new Eased(3.5);
  private readonly pass = new Eased(9);
  private readonly give = new Eased(16);
  private readonly watching = new Eased(9);
  private readonly manner = MANNER_KEYS.map(() => new Eased(MANNER_RATE));
  /** A glance to the side, at nothing. */
  private aside: { until: number } | null = null;
  private nextAside: number = ASIDE_EVERY[0];
  private asides = 0;

  private readonly balance = new Balance(true);
  /** Seconds she has been running flat out, and how fast that was. */
  private ranFor = 0;
  private ranAt = 0;
  private stumbleIn: number = STUMBLE_AFTER[0];
  private stumbles = 0;

  private brace: Brace | null = null;
  /** The wall ahead has had its answer; the next one comes when the way has been free again. */
  private braced = false;
  /** Somebody stands where she is running: who, and how fast she comes. */
  private meets: { who: Person; speed: number; t: number } | null = null;

  private clock = 0;
  private glance: { id: string; until: number } | null = null;
  private nextGlance = 0;
  private readonly seen = new Map<string, number>();
  private readonly watched = new THREE.Vector3();

  private readonly out: Reaction = {
    sway: this.balance.sway,
    thrown: null,
    brace: [],
    posture: { stoop: 0, nod: 0, turn: 0, tilt: 0, shrug: 0, guard: 0, wide: 0, crouch: 0 },
    watch: null,
  };

  /** Another room: nothing there is known yet. She is as tired as before. */
  reset(): void {
    this.brace = null;
    this.braced = false;
    this.glance = null;
    this.aside = null;
    this.seen.clear();
    this.nextGlance = this.clock + 0.6;
    this.nextAside = this.clock + 1.2;
    this.wetFor = 0;
    this.ranFor = 0;
    this.meets = null;
    this.balance.reset();
    for (const e of [this.pass, this.give, this.watching]) e.reset();
  }

  update(dt: number, around: Surroundings): Reaction {
    this.clock += dt;
    this.updateBrace(dt, around);
    this.updateBalance(dt, around);
    this.updateGlance(dt, around);
    this.updatePosture(dt, around);
    return this.out;
  }

  private updatePosture(dt: number, s: Surroundings): void {
    const { busy, speed } = s;
    const runs = speed >= RUN_ANIM_SPEED_THRESHOLD || (s.weak && speed > 1.5);
    const moving = smooth(speed / 0.9);
    this.spent = THREE.MathUtils.clamp(this.spent + (runs ? dt / (s.weak ? RUN_OUT_WEAK : RUN_OUT) : -dt / GET_BACK), 0, 1);
    const short = smooth((this.spent - BREATH_FROM) / (0.85 - BREATH_FROM));
    // Running, the recording breathes for her.
    const breath = this.breath.to(busy || runs ? 0 : short * (1 - 0.45 * moving), dt);
    this.phase = (this.phase + 2 * Math.PI * THREE.MathUtils.lerp(...BREATH_RATE, short) * dt) % (2 * Math.PI);
    // In quickly, out slowly.
    const air = Math.sin(this.phase + 0.45 * Math.sin(this.phase));

    this.wetFor = s.rain ? this.wetFor + dt : 0;
    const minds = 1 - (1 - RAIN_USED_TO) * smooth((this.wetFor - RAIN_FRESH) / 4);
    const wet = this.wet.to(s.rain && !busy ? minds : 0, dt);
    const slump = this.slump.to(s.weak && !busy ? 1 - 0.7 * moving : 0, dt);

    let close = 0;
    for (const { head } of s.people) {
      const dx = head.x - s.x;
      const dz = head.z - s.z;
      const left = dx * Math.cos(s.loco.yaw) - dz * Math.sin(s.loco.yaw);
      const ahead = dx * Math.sin(s.loco.yaw) + dz * Math.cos(s.loco.yaw);
      const near = smooth((PASS_FROM - Math.hypot(dx, dz)) / (PASS_FROM - PASS_CLOSE));
      const beside = smooth((1 - Math.abs(ahead)) / 0.6) * smooth(Math.abs(left) / 0.35);
      if (near * beside > Math.abs(close)) close = near * beside * Math.sign(left);
    }
    const pass = this.pass.to(busy ? 0 : close * smooth((speed - 0.3) / 0.6), dt);

    // Running, a run is a run; and what the rain does to her shoulders is enough.
    const own = busy ? MANNERS.free : MANNERS[s.manner];
    const slow = 1 - smooth((speed - 1.6) / 1);
    const share = { stoop: slow, nod: slow, shrug: 1 - wet, guard: slow * moving, crouch: slow * moving };
    const [stoop, nod, shrug, guard, crouch] = MANNER_KEYS.map((key, i) => this.manner[i].to(own[key] * share[key], dt));

    const { posture } = this.out;
    const { lean } = this.balance;
    posture.stoop = breath * (0.23 - 0.065 * air) + wet * 0.17 + slump * 0.09 + this.give.value + stoop + lean.stoop;
    posture.nod = breath * (0.14 - 0.07 * air) + wet * 0.24 + slump * 0.09 - this.give.value * 0.4 + nod + lean.nod;
    posture.shrug = breath * (0.06 + 0.11 * air) + wet * 0.24 - slump * 0.04 + shrug;
    posture.guard = Math.max(guard, lean.guard);
    posture.wide = lean.wide;
    posture.crouch = crouch + lean.crouch;
    posture.turn = pass * PASS_TURN + lean.turn;
    posture.tilt = -pass * PASS_TILT + lean.tilt;
  }

  private updateBalance(dt: number, s: Surroundings): void {
    const { balance } = this;
    if (s.busy) balance.drop();
    else {
      if (s.bumped && s.speed > THROWN_FROM && balance.playing !== 'bump') this.bumpInto(s.bumped, s, s.speed);
      this.runOn(dt, s);
    }
    if (this.meets) {
      const { who, speed } = this.meets;
      this.meets.t += dt;
      const there = s.goYaw !== null && s.loco.speed <= 0.5 && s.loco.mode === 'move';
      if (there && speed > THROWN_FROM && !s.busy) this.bumpInto(who, s, speed);
      if (there || s.busy || this.meets.t > 0.5) this.meets = null;
    }
    balance.update(dt, s.goYaw);
    this.out.thrown = balance.thrown;
  }

  /** What a run may end in: a sudden stop, or a toe that catches when she is spent. */
  private runOn(dt: number, s: Surroundings): void {
    const { loco, speed, goYaw } = s;
    if (speed > FULL_RUN && loco.mode === 'move') {
      this.ranFor += dt;
      this.ranAt = speed;
    } else if (this.ranFor > 0) {
      if (this.ranFor > RAN_FOR && goYaw === null && loco.mode === 'stand' && !this.brace && !this.balance.playing) {
        this.balance.lose('brake', loco.yaw, this.ranAt / 2.9, this.stumbles % 2 ? 1 : -1, null);
      }
      this.ranFor = 0;
    }
    const spent = this.spent >= (s.weak ? STUMBLE_SPENT_WEAK : STUMBLE_SPENT);
    if (!spent || this.ranFor < RAN_FOR || Math.abs(loco.yawRate) > 0.8 || this.brace || this.balance.playing) return;
    this.stumbleIn -= dt;
    if (this.stumbleIn > 0) return;
    this.stumbles += 1;
    const chance = Math.abs(Math.sin(this.stumbles * 12.9898));
    this.stumbleIn = STUMBLE_AGAIN + (STUMBLE_AFTER[1] - STUMBLE_AFTER[0]) * chance;
    this.balance.lose('stumble', loco.yaw, 1, this.stumbles % 2 ? 1 : -1, goYaw);
  }

  /** The shoulder on that side springs back and she goes to the other one. */
  private bumpInto({ id, head }: Person, s: Surroundings, speed: number): void {
    const { yaw } = s.loco;
    const dx = head.x - s.x;
    const dz = head.z - s.z;
    const side = dx * Math.cos(yaw) - dz * Math.sin(yaw) >= 0 ? 1 : -1;
    // Mostly to the side, a little back.
    // ...and looks at them.
    this.glance = { id, until: this.clock + 1 };
    this.watched.copy(head);
    this.balance.lose('bump', yaw - side * 1.95, speed / 2.9, side, s.goYaw);
  }

  private updateGlance(dt: number, s: Surroundings): void {
    const at = (p: Person) => {
      const dx = p.head.x - s.x;
      const dz = p.head.z - s.z;
      return { far: Math.hypot(dx, dz), round: Math.abs(normalizeAngle(Math.atan2(dx, dz) - s.loco.yaw)) };
    };
    if (this.glance) {
      const who = s.people.find((p) => p.id === this.glance!.id);
      const where = who && at(who);
      if (!who || !where || s.busy || this.clock > this.glance.until || where.round > GLANCE_ROUND + 0.35) {
        this.seen.set(this.glance.id, this.clock);
        this.nextGlance = this.clock + GLANCE_NEXT;
        this.glance = null;
      } else {
        this.watched.copy(who.head);
      }
    } else if (!s.busy && this.clock > this.nextGlance) {
      const free = s.people
        .map((p) => ({ p, ...at(p) }))
        .filter(({ p, far, round }) => {
          const last = this.seen.get(p.id);
          return far < GLANCE_FROM && far > 0.4 && round < GLANCE_ROUND && (last === undefined || this.clock - last > GLANCE_AGAIN);
        })
        .sort((a, b) => a.far - b.far)[0];
      if (free) {
        // Not each time equally long.
        this.glance = { id: free.p.id, until: this.clock + GLANCE * (0.75 + 0.5 * Math.abs(Math.sin(this.clock * 7.3))) };
        // The eyes set out from where the last glance ended only if it still lingers.
        this.watched.copy(free.p.head);
      }
    }
    if (!this.glance) this.lookAside(s);
    else this.aside = null;
    const runs = smooth((s.speed - 1.6) / 1.2);
    const weight = this.watching.to(this.glance ? 0.85 - 0.45 * runs : this.aside ? 0.8 : 0, dt);
    this.out.watch = weight > 0.004 ? { point: this.watched, weight } : null;
  }

  /** Wary, she makes sure nobody comes from the sides; each time a little differently. */
  private lookAside(s: Surroundings): void {
    if (s.manner !== 'wary' || s.busy || s.speed < 0.5 || s.speed > 1.9) {
      this.aside = null;
      this.nextAside = Math.max(this.nextAside, this.clock + 0.8);
      return;
    }
    const chance = (salt: number) => {
      const x = Math.sin((this.asides + 1) * 12.9898 + salt * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    const between = ([a, b]: readonly [number, number], salt: number) => a + (b - a) * chance(salt);
    if (this.aside) {
      if (this.clock < this.aside.until) return;
      this.aside = null;
      this.nextAside = this.clock + between(ASIDE_EVERY, 1);
    } else if (this.clock > this.nextAside && this.watching.value < 0.02) {
      // One side, then the other; now and then the same one again.
      this.asides += 1;
      const side = (this.asides % 2 === 0) === chance(2) > 0.2 ? 1 : -1;
      const way = s.loco.yaw + side * between(ASIDE_ROUND, 3);
      this.watched.set(s.x + Math.sin(way) * ASIDE_FAR, EYES, s.z + Math.cos(way) * ASIDE_FAR);
      this.aside = { until: this.clock + between(ASIDE_FOR, 4) };
    }
  }

  private updateBrace(dt: number, s: Surroundings): void {
    const b = this.brace;
    if (!b) {
      this.give.to(0, dt, 6);
      if (!s.busy) this.brace = this.seeWall(s);
      this.out.brace = this.brace?.hands ?? [];
      return;
    }
    b.t += dt;
    const into = s.goYaw !== null && Math.abs(normalizeAngle(s.goYaw - b.way)) < 1.05;
    const away = (b.x - s.x) * Math.sin(b.way) + (b.z - s.z) * Math.cos(b.way);
    if (b.hit === null && (away < 0.07 || (s.speed < 0.6 && b.t > 0.1))) {
      b.hit = b.t;
      if (b.speed > THROWN_FROM && away < 0.2 && !s.busy) this.balance.lose('rebound', b.way + Math.PI, b.speed / 2.9, 1, s.goYaw);
    }
    const held = b.hit === null ? 0 : b.t - b.hit;
    const along = Math.abs((s.x - b.x) * Math.cos(b.way) - (s.z - b.z) * Math.sin(b.way));
    const left = b.hit !== null && (away > 0.3 || along > BRACE_ALONG);
    const over = s.busy || !into || left || held > BRACE_HOLD || (b.hit === null && b.t > 1);
    if (b.back === null && over && (b.hit === null || held > 0.12 || left || s.busy)) {
      b.back = b.t;
      b.from = b.hands[0].weight;
    }
    const weight = b.back === null ? swing(b.t / BRACE_UP) : b.from * (1 - swing((b.t - b.back) / BRACE_OFF));
    for (const h of b.hands) h.weight = weight;
    // The arms take it up: she tips towards the wall and comes back.
    const hard = Math.min(1, b.speed / 2.9);
    this.give.to(b.hit !== null && held < 0.13 ? BRACE_GIVE * hard : 0, dt, held < 0.13 ? 16 : 6);
    if (b.back !== null && b.t - b.back >= BRACE_OFF) this.brace = null;
    this.out.brace = this.brace?.hands ?? [];
  }

  /** A wall right ahead that she will not get past. */
  private seeWall(s: Surroundings): Brace | null {
    const speed = Math.hypot(s.loco.vx, s.loco.vz);
    if (speed < BRACE_FROM || s.goYaw === null || s.loco.mode !== 'move') return null;
    const dx = s.loco.vx / speed;
    const dz = s.loco.vz / speed;
    const far = speed * BRACE_AHEAD;
    let stop = 0;
    while (stop < far && s.walkable(s.x + dx * stop, s.z + dz * stop)) stop += 0.04;
    if (stop >= far) this.braced = false;
    if (stop >= far || this.braced) return null;
    // Walls run along the tiles: which way is this one closed?
    const past = stop + 0.03;
    const alongX = s.walkable(s.x + dx * past, s.z + dz * (stop - 0.05));
    const alongZ = s.walkable(s.x + dx * (stop - 0.05), s.z + dz * past);
    const x = alongX === alongZ ? Math.abs(dx) > Math.abs(dz) : alongZ;
    const way = new THREE.Vector3(x ? Math.sign(dx) : 0, 0, x ? 0 : Math.sign(dz));
    const yaw = Math.atan2(way.x, way.z);
    if (dx * way.x + dz * way.z < BRACE_SQUARE || Math.abs(normalizeAngle(s.goYaw - yaw)) > 0.8) return null;

    const at = new THREE.Vector3(s.x + dx * Math.max(0, stop - 0.04), BRACE_HEIGHT, s.z + dz * Math.max(0, stop - 0.04));
    const who = s.people.find(({ head }) => Math.hypot(head.x - at.x, head.z - at.z) < IN_THE_WAY && (head.x - at.x) * way.x + (head.z - at.z) * way.z > 0.3);
    if (who) {
      // Nobody puts their hands on people.
      this.braced = true;
      this.meets = { who, speed, t: 0 };
      return null;
    }
    const hands = ([-1, 1] as const).flatMap((side): ReachInput[] => {
      const from = at.clone();
      from.x += way.z * BRACE_APART * side;
      from.z -= way.x * BRACE_APART * side;
      const point = s.probe(from, way, BRACE_FAR);
      if (!point || point.distanceTo(from) < BRACE_NEAR) return [];
      return [{ side, point, onTop: false, grip: 'flat', weight: 0, into: way }];
    });
    // Also when there is nothing to lean on: asked once per wall.
    this.braced = true;
    if (hands.length === 0) return null;
    if (hands.length === 2 && (speed < BRACE_BOTH || dx * way.x + dz * way.z < BRACE_STRAIGHT)) {
      // One will do: the one that is nearer to it.
      const left = normalizeAngle(yaw - s.loco.yaw) > 0.12;
      hands.splice(left ? 0 : 1, 1);
    }
    return { hands, t: 0, x: at.x, z: at.z, way: yaw, speed, hit: null, back: null, from: 0 };
  }
}
