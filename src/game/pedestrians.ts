import { createLocomotionState, normalizeAngle, stepLocomotion, type LocomotionInput, type LocomotionState } from './locomotion';

/**
 * People who pass through the Street. They come from behind one house and leave behind another,
 * keep to the pavements and the zebra crossing, and make way: for the heroine first, then for each
 * other. They are company, not obstacles: nothing in the game waits for them. Run into, they stagger
 * out of the way, and she goes on as she was going.
 *
 * Positions are tiles, as on the map (x to the east, z to the south).
 */

export interface Point {
  x: number;
  z: number;
}

interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** What stands on the Street outside the tiles she can walk on. */
export const STREET_SOLIDS: readonly Rect[] = [
  { x0: -10.25, z0: -4, x1: -4.75, z1: 6.5 }, // houses at both ends
  { x0: -9.25, z0: 9.5, x1: -4.25, z1: 20 },
  { x0: 18, z0: 2.75, x1: 23.9, z1: 9 },
  { x0: 18.25, z0: 10.5, x1: 23.9, z1: 20 },
  { x0: -5, z0: -4, x1: 18, z1: 2 }, // CyberBlok 4 and its neighbours, the shops opposite
  { x0: -6, z0: 13.5, x1: 20, z1: 20 },
  { x0: 0.5, z0: 1.75, x1: 13, z1: 3 }, // doorways and corners between machines: hers, not theirs
  { x0: -1, z0: 1.75, x1: 0.25, z1: 3.75 }, // dumpsters
  { x0: 14, z0: 7.5, x1: 15.25, z1: 9 },
  { x0: 0.4, z0: 5.25, x1: 1, z1: 6 }, // neon post
  { x0: 13, z0: 4.75, x1: 17.9, z1: 7.25 }, // the way into the alley
  { x0: 0.5, z0: 9, x1: 2.5, z1: 9.75 }, // barriers
  { x0: 3.5, z0: 9, x1: 8.5, z1: 9.75 },
  { x0: 9.5, z0: 9, x1: 11.75, z1: 9.75 },
  { x0: 12.5, z0: 9, x1: 14.5, z1: 9.75 },
  { x0: 4, z0: 9.75, x1: 7, z1: 10.75 }, // van, bus shelter
  { x0: 9.5, z0: 9.75, x1: 12.25, z1: 11 },
  { x0: -3.75, z0: 11.25, x1: -2.75, z1: 12.5 }, // lamps on the far pavement
  { x0: 2.25, z0: 11.25, x1: 3.25, z1: 12.5 },
  { x0: 8.25, z0: 11.25, x1: 9.25, z1: 12.5 },
  { x0: 14.25, z0: 11.25, x1: 15.25, z1: 12.5 },
];

/** Behind the houses, out of anybody's sight. */
const WEST: readonly Point[] = [
  { x: -9.9, z: 11.6 },
  { x: -9.9, z: 8.3 },
];
const EAST: readonly Point[] = [
  { x: 24.6, z: 12.2 },
  { x: 24.5, z: 9.8 },
  { x: 18.2, z: 9.75 },
  { x: 16.9, z: 10.6 },
  { x: 16, z: 13 },
];

/** Every way is walked from either end. */
export const STREET_ROUTES: ReadonlyArray<readonly Point[]> = [
  // Along the lit shop windows on the far side.
  [...WEST, { x: -4, z: 8.4 }, { x: -1.6, z: 10.6 }, { x: 0, z: 13 }, ...[...EAST].reverse()],
  // Past the door of CyberBlok 4, then over to the shops.
  [
    ...WEST,
    { x: -4.2, z: 7.9 },
    { x: -1.4, z: 5 },
    { x: 0.4, z: 4.4 },
    { x: 1.6, z: 3.5 },
    { x: 6.8, z: 3.5 },
    { x: 7.9, z: 4.6 },
    { x: 8, z: 7.6 },
    { x: 9, z: 9 },
    { x: 8.9, z: 10.1 },
    { x: 7.6, z: 11.3 },
    { x: 8, z: 13 },
    ...[...EAST].reverse(),
  ],
  // Over the zebra crossing and home to the west.
  [
    ...[...EAST],
    { x: 4.2, z: 13 },
    { x: 3.8, z: 11.4 },
    { x: 3, z: 10 },
    { x: 3, z: 9 },
    { x: 2.6, z: 7.8 },
    { x: 2.5, z: 4.8 },
    { x: 1.4, z: 4.2 },
    { x: 0.2, z: 4.35 },
    { x: -1.6, z: 5 },
    { x: -4.2, z: 7.6 },
    ...[...WEST].reverse(),
  ],
];

export interface Walker {
  id: string;
  /** On the Street; otherwise behind the houses until it is time. */
  out: boolean;
  x: number;
  z: number;
  /** Over the ground, tiles/s. */
  speed: number;
  loco: LocomotionState;
  /** What the legs were told this step. */
  input: LocomotionInput;
  /** 0..1: how close somebody passes, and on which side (+ to the left). */
  passing: number;
  passingSide: number;
  /** She ran into them in this step: which way that throws them (yaw), and how hard (0..1). */
  hit: { way: number; hard: number } | null;
}

export interface StreetNow {
  player: { x: number; z: number; vx: number; vz: number };
  /** Where the camera hangs: they would rather not walk through the picture. */
  eye?: { x: number; z: number } | null;
  /** Room that has to stay free: two people talking and the camera on them. */
  keepOut?: { x: number; z: number; r: number } | null;
  /** Is that tile of the map free? Asked only for the tiles in `STREET_TILES`. */
  free(tileX: number, tileY: number): boolean;
}

/** The tiles of the map she can walk on at all; round them the Street goes on. */
export const STREET_TILES = { x0: 1, y0: 2, x1: 13, y1: 8 } as const;

/** Room for a body from its middle. */
const BODY = 0.28;
/** Middle to middle: so close they come to her, and to each other (umbrellas). */
const TO_PLAYER = 0.95;
const TO_WALKER = 1.05;
/** Round the camera, tiles; never worth stopping for. */
const TO_EYE = 0.9;
/** Closer than this they do not wait to be walked into, they get out of the way at once. */
const SHOVE = 0.58;
const SHOVE_SPEED = 3.2;
/** So much further away for every tile/s the other one comes at them with. */
const SHOVE_SOONER = 0.13;
/** Running at them this fast (tiles/s), and this close to straight, she runs into them; not twice in a row (seconds). */
const HIT_FROM = 1.9;
const HIT_BESIDE = 0.42;
const HIT_AGAIN = 2.5;
/** So close they touch (tiles, middle to middle). */
const HIT_AT = 0.7;
/** They are knocked out of her way, this far to the side of it, and stand for a moment (seconds). */
const HIT_ASIDE = 0.6;
const HIT_THROWS = 0.4;
const HIT_HALTS = 0.75;
const SIDESTEPS = [0, 0.6, -0.6, 1.1, -1.1, 1.57, -1.57] as const;
/** How far ahead they look for people, seconds. */
const FORESIGHT = 1.7;
/** And for walls: those further on are no concern of theirs, the way bends before it gets there. */
const WALL_FORESIGHT = 0.6;
const LOOKS = 6;
/** Headings they weigh up, radians off the way they want to go. */
const HEADINGS = [0, 0.26, -0.26, 0.52, -0.52, 0.8, -0.8, 1.1, -1.1, 1.45, -1.45] as const;
/** They make up their minds this often, seconds. */
const THINK = 0.1;
/** How far ahead on the way they aim, tiles. */
const AIM = 0.9;
/** Held up for so long they go back the way they came; no two of them equally patient. */
const PATIENCE = 2;
const PATIENCE_MORE = 0.8;
const PACE = [1.02, 1.26] as const;
const PAUSE = [2, 11] as const;
/** On entering the Street nobody pops up closer to her than this. */
const FAR_ENOUGH = 5;

interface Way {
  points: readonly Point[];
  /** Length up to each point. */
  at: number[];
  length: number;
}

function wayOf(points: readonly Point[]): Way {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  return { points, at, length: at[at.length - 1] };
}

const WAYS: readonly Way[] = STREET_ROUTES.flatMap((r) => [wayOf(r), wayOf([...r].reverse())]);

export function pointOn(way: Way, s: number): Point {
  const d = Math.max(0, Math.min(way.length, s));
  let i = 1;
  while (i < way.at.length - 1 && way.at[i] < d) i++;
  const from = way.points[i - 1];
  const to = way.points[i];
  const t = (d - way.at[i - 1]) / Math.max(1e-6, way.at[i] - way.at[i - 1]);
  return { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
}

/** Is there room for a body on the Street, the tiles of the map apart? */
export function streetIsOpen(x: number, z: number, room = BODY): boolean {
  return STREET_SOLIDS.every((r) => x < r.x0 - room || x > r.x1 + room || z < r.z0 - room || z > r.z1 + room);
}

interface Mind extends Walker {
  way: number;
  /** How far along it. */
  s: number;
  pace: number;
  wait: number;
  held: number;
  /** Seconds until she can run into them again. */
  spared: number;
  /** Knocked aside: for how many more seconds, and which way (a unit vector). */
  thrown: number;
  throwX: number;
  throwZ: number;
  patience: number;
  think: number;
}

/** Everybody on the Street. Same seed, same evening. */
export class StreetWalkers {
  readonly walkers: Walker[];
  private readonly minds: Mind[];
  private seed: number;

  constructor(count: number, seed = 1) {
    this.seed = seed;
    this.minds = Array.from({ length: count }, (_, i) => ({
      id: `pedestrian_${i}`,
      out: false,
      x: 0,
      z: 0,
      speed: 0,
      loco: createLocomotionState(),
      input: { dirX: 0, dirZ: 1, targetSpeed: 0 },
      passing: 0,
      passingSide: 0,
      hit: null,
      spared: 0,
      thrown: 0,
      throwX: 0,
      throwZ: 0,
      way: 0,
      s: 0,
      pace: 1.1,
      wait: 0,
      held: 0,
      patience: PATIENCE + PATIENCE_MORE * i,
      think: 0,
    }));
    this.walkers = this.minds;
  }

  /** She enters the Street (or a scene is over): they are all somewhere on their way already. */
  spread(now: StreetNow, inSight?: (x: number, z: number) => boolean): void {
    for (const [i, m] of this.minds.entries()) {
      this.setOut(m, (i * 2 + (this.random() < 0.5 ? 0 : 1)) % WAYS.length);
      const way = WAYS[m.way];
      let found = false;
      for (let tries = 0; tries < 24 && !found; tries++) {
        const s = way.length * (0.12 + 0.76 * this.random());
        const p = pointOn(way, s);
        if (inSight?.(p.x, p.z)) continue;
        const alone = this.minds.every((o) => o === m || !o.out || Math.hypot(o.x - p.x, o.z - p.z) > 2.5);
        found = alone && Math.hypot(p.x - now.player.x, p.z - now.player.z) > FAR_ENOUGH && this.open(now, p.x, p.z);
        if (found) this.place(m, s);
      }
      if (!found) {
        m.out = false;
        m.wait = PAUSE[0] * (1 + this.random());
      }
    }
  }

  step(dt: number, now: StreetNow): void {
    for (const m of this.minds) {
      if (!m.out) {
        m.wait -= dt;
        if (m.wait > 0) continue;
        const way = Math.floor(this.random() * WAYS.length);
        const { x, z } = WAYS[way].points[0];
        if (this.minds.some((o) => o.out && Math.hypot(o.x - x, o.z - z) < 4)) m.wait = 1;
        else this.setOut(m, way);
        continue;
      }
      this.steer(m, dt, now);
      this.walk(m, dt, now);
      if (m.s > WAYS[m.way].length - 0.25) {
        m.out = false;
        m.wait = PAUSE[0] + (PAUSE[1] - PAUSE[0]) * this.random();
      }
    }
  }

  private random(): number {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private setOut(m: Mind, way: number): void {
    m.way = way;
    m.pace = PACE[0] + (PACE[1] - PACE[0]) * this.random();
    m.out = true;
    m.hit = null;
    m.held = 0;
    this.place(m, 0);
  }

  private place(m: Mind, s: number): void {
    const way = WAYS[m.way];
    const p = pointOn(way, s);
    const to = pointOn(way, s + AIM);
    m.s = s;
    m.x = p.x;
    m.z = p.z;
    Object.assign(m.loco, createLocomotionState(Math.atan2(to.x - p.x, to.z - p.z)), { mode: 'move', speed: m.pace });
    m.loco.vx = Math.sin(m.loco.yaw) * m.pace;
    m.loco.vz = Math.cos(m.loco.yaw) * m.pace;
    m.speed = m.pace;
    m.input = { dirX: Math.sin(m.loco.yaw), dirZ: Math.cos(m.loco.yaw), targetSpeed: m.pace };
    m.think = 0;
    m.passing = 0;
    m.passingSide = 0;
  }

  private open(now: StreetNow, x: number, z: number): boolean {
    if (!streetIsOpen(x, z)) return false;
    for (const cx of [x - BODY, x + BODY]) {
      for (const cz of [z - BODY, z + BODY]) {
        const tx = Math.floor(cx);
        const ty = Math.floor(cz);
        const { x0, y0, x1, y1 } = STREET_TILES;
        if (tx >= x0 && tx <= x1 && ty >= y0 && ty <= y1 && !now.free(tx, ty)) return false;
      }
    }
    return true;
  }

  private steer(m: Mind, dt: number, now: StreetNow): void {
    m.think -= dt;
    if (m.think > 0) return;
    m.think = Math.max(0, m.think + THINK);

    // How far along the way they are: never back, never past a bend they have not taken.
    const way = WAYS[m.way];
    let best = Infinity;
    let along = m.s;
    for (let s = m.s; s <= Math.min(way.length, m.s + 1.2); s += 0.08) {
      const p = pointOn(way, s);
      const d = Math.hypot(p.x - m.x, p.z - m.z);
      if (d < best - 1e-6) {
        best = d;
        along = s;
      }
    }
    m.s = along;
    // Well off the way (somebody stood on it) they aim further ahead.
    const aim = pointOn(way, m.s + AIM + Math.min(1.2, best));
    const straight = Math.atan2(aim.x - m.x, aim.z - m.z);

    let cost = Infinity;
    let veer = 0;
    let danger = 0;
    for (const h of HEADINGS) {
      const risk = this.risk(m, straight + h, now);
      const c = risk * 6 + h * h * 0.55 + Math.abs(normalizeAngle(straight + h - m.loco.yaw)) * 0.3;
      if (c < cost) {
        cost = c;
        veer = h;
        danger = risk;
      }
    }
    const stops = danger > 0.62;
    // (It counts whether they get anywhere, not whether they mean to.)
    m.held = stops || m.speed < 0.25 * m.pace ? m.held + THINK : Math.max(0, m.held - THINK / 2);
    const pace = stops ? 0 : m.pace * (1 - 0.45 * Math.min(1, danger / 0.62));
    m.input = { dirX: Math.sin(straight + veer), dirZ: Math.cos(straight + veer), targetSpeed: pace };
    if (m.held > m.patience) this.turnBack(m);
  }

  /** 0: nobody and nothing on that heading, 1: straight into something at once. */
  private risk(m: Mind, yaw: number, now: StreetNow): number {
    const dx = Math.sin(yaw) * m.pace;
    const dz = Math.cos(yaw) * m.pace;
    const { player, keepOut } = now;
    // Who has waited a while squeezes past closer.
    const squeeze = 1 - Math.min(0.36, m.held * 0.22);
    let worst = 0;
    for (let i = 1; i <= LOOKS; i++) {
      const t = (i / LOOKS) * FORESIGHT;
      const soon = 1 - 0.62 * (i / LOOKS);
      const x = m.x + dx * t;
      const z = m.z + dz * t;
      if (t <= WALL_FORESIGHT && !this.open(now, x, z)) worst = Math.max(worst, soon * (i === 1 ? 1.1 : 0.95));
      const near = (ox: number, oz: number, room: number, matters = 1) => {
        const d = Math.hypot(x - ox, z - oz);
        // Already too close: any heading that leads out will do.
        const was = Math.hypot(m.x - ox, m.z - oz);
        if (d < room && d < was + 0.02) worst = Math.max(worst, matters * soon * (0.35 + 0.65 * (1 - d / room)));
      };
      near(player.x + player.vx * t, player.z + player.vz * t, TO_PLAYER * squeeze);
      for (const o of this.minds) if (o !== m && o.out) near(o.x + o.loco.vx * t, o.z + o.loco.vz * t, TO_WALKER * squeeze);
      if (now.eye) near(now.eye.x, now.eye.z, TO_EYE, 0.5);
      if (keepOut) {
        const d = Math.hypot(x - keepOut.x, z - keepOut.z);
        if (d < keepOut.r && d < Math.hypot(m.x - keepOut.x, m.z - keepOut.z)) worst = Math.max(worst, soon);
      }
    }
    return worst;
  }

  private turnBack(m: Mind): void {
    const length = WAYS[m.way].length;
    m.way ^= 1;
    m.s = Math.max(0, length - m.s - 0.3);
    m.held = 0;
  }

  private walk(m: Mind, dt: number, now: StreetNow): void {
    const { player } = now;
    m.hit = null;
    m.spared = Math.max(0, m.spared - dt);
    m.thrown = Math.max(0, m.thrown - dt);
    stepLocomotion(m.loco, m.input, dt);
    let px = m.x + m.loco.vx * dt;
    let pz = m.z + m.loco.vz * dt;

    // Somebody walks right into them: they give way, whatever they were about to do.
    for (const o of [...this.minds, player]) {
      if (o === m || ('out' in o && !o.out)) continue;
      const { vx, vz } = 'loco' in o ? o.loco : o;
      const dx = px - o.x;
      const dz = pz - o.z;
      const d = Math.max(1e-3, Math.hypot(dx, dz));
      const pace = Math.hypot(vx, vz);
      const beside = (dx * vz - dz * vx) / Math.max(1e-3, pace);
      if (o === player && m.spared === 0 && pace > HIT_FROM && vx * dx + vz * dz > 0 && Math.abs(beside) < HIT_BESIDE) {
        // She has not looked, and nor have they: they notice each other as they touch.
        if (d >= HIT_AT) continue;
        m.hit = { way: Math.atan2(dx, dz), hard: Math.min(1, pace / 2.9) };
        m.spared = HIT_AGAIN;
        m.thrown = HIT_THROWS;
        m.throwX = ((beside < 0 ? -1 : 1) * vz) / pace;
        m.throwZ = ((beside < 0 ? 1 : -1) * vx) / pace;
        m.think = HIT_HALTS;
        m.input = { ...m.input, targetSpeed: 0 };
      }
      const aside = o === player && m.thrown > 0 && d > 0.5 && dx * m.throwX + dz * m.throwZ < HIT_ASIDE;
      // The faster the other one comes, the sooner.
      const room = SHOVE + SHOVE_SOONER * Math.max(0, (vx * dx + vz * dz) / d);
      if (d >= room) continue;
      // Nor do they walk any further into the other one while they get out of the way.
      const into = Math.max(0, -(m.loco.vx * dx + m.loco.vz * dz) / d);
      const by = Math.min(room - d, (SHOVE_SPEED + into) * dt);
      // Straight back or to the side, wherever that leaves most room in a moment.
      const away = Math.atan2(dx, dz);
      let most = d;
      let to: Point | null = null;
      const soon = 0.2 * Math.min(1, d / SHOVE);
      for (const side of SIDESTEPS) {
        const x = px + Math.sin(away + side) * by;
        const z = pz + Math.cos(away + side) * by;
        // Knocked aside, out of her way counts most.
        const left =
          Math.hypot(x + Math.sin(away + side) * 0.3 - o.x - vx * soon, z + Math.cos(away + side) * 0.3 - o.z - vz * soon) +
          // Chased, they do not dance round her: straight on, as long as there is room.
          (aside ? 30 * ((x - o.x) * m.throwX + (z - o.z) * m.throwZ + 1) : 0.25 * Math.cos(side));
        if ((to && left <= most) || !this.open(now, x, z)) continue;
        most = left;
        to = { x, z };
      }
      if (to) {
        px = to.x;
        pz = to.z;
      }
    }
    const from = { x: m.x, z: m.z };
    if (this.open(now, px, m.z) || !this.open(now, m.x, m.z)) m.x = px;
    if (this.open(now, m.x, pz) || !this.open(now, m.x, m.z)) m.z = pz;
    const speed = dt > 0 ? Math.hypot(m.x - from.x, m.z - from.z) / dt : 0;
    m.speed += (speed - m.speed) * (1 - Math.exp(-12 * dt));

    let close = 0;
    let side = 0;
    for (const o of [player, ...this.minds.filter((w) => w !== m && w.out)]) {
      const ox = o.x - m.x;
      const oz = o.z - m.z;
      const c = Math.max(0, Math.min(1, (1.7 - Math.hypot(ox, oz)) / 0.7));
      if (c > close) {
        close = c;
        side = Math.sign(normalizeAngle(Math.atan2(ox, oz) - m.loco.yaw)) || 1;
      }
    }
    m.passing += (close - m.passing) * (1 - Math.exp(-5 * dt));
    m.passingSide += (side - m.passingSide) * (1 - Math.exp(-5 * dt));
  }
}
