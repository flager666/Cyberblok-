import {
  damagePlayer,
  spawnParticles,
  addScore,
  type CyberWorld,
  type ShmupBullet,
  type StageNumber,
} from './cyberspaceEngine';

/**
 * What sets the stages apart besides their waves. Stage 1: firewalls with one gap to fly through.
 * Stage 2: orbital scrap that hurts to touch but stops everyone's bullets. Stage 3: WITEK reaches
 * into the feed with beams across the arena.
 *
 * Every hazard is announced for over a second, always leaves a way through and takes one shield
 * segment at most. They enter in pauses left for them in STAGE_WAVES, and never during a guardian
 * or boss fight.
 */
export const HAZARD_PLAYER_RADIUS = 9;

export const BARRIER_WARN = 1.6;
export const BARRIER_SPEED = 150;
export const BARRIER_HALF_HEIGHT = 9;
export const BARRIER_HALF_GAP = 85;
/** A moving gap slides at this speed and turns back after this much to either side. */
export const BARRIER_GAP_SPEED = 45;
const BARRIER_GAP_TRAVEL = 90;

export const DEBRIS_WARN = 1.2;
const DEBRIS_SPEED = 92;

export const BEAM_WARN = 1.35;
export const BEAM_FIRE = 0.65;
export const BEAM_HALF_WIDTH = 24;

interface HazardBase {
  id: number;
  /** seconds of warning left; the hazard does nothing until it runs out */
  warn: number;
  /** already hurt the ship once: harmless from now on */
  spent: boolean;
}

export interface BarrierHazard extends HazardBase {
  kind: 'barrier';
  y: number;
  gapX: number;
  gapV: number;
  gapMin: number;
  gapMax: number;
}

export interface DebrisHazard extends HazardBase {
  kind: 'debris';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  /** points inside, 0 for plain scrap */
  loot: number;
  age: number;
}

export interface BeamHazard extends HazardBase {
  kind: 'beam';
  /** entry point on the arena's edge and unit direction across it */
  x: number;
  y: number;
  dx: number;
  dy: number;
  fire: number;
}

export type CyberHazard = BarrierHazard | DebrisHazard | BeamHazard;

type HazardDef =
  | { kind: 'barrier'; gapX: number; moving?: 1 | -1 }
  | { kind: 'debris'; x: number; dy: number; radius: number; vx?: number; loot?: number }
  /** `aimed` puts the first beam on the ship's place; the others keep their distance from it */
  | { kind: 'beam'; across: 'down' | 'side'; at: 'aimed' | number; tilt?: number };

export interface HazardEvent {
  time: number;
  items: HazardDef[];
}

export const HAZARD_SCHEDULE: Record<StageNumber, HazardEvent[]> = {
  1: [
    { time: 25.5, items: [{ kind: 'barrier', gapX: 470 }] },
    { time: 53.5, items: [{ kind: 'barrier', gapX: 200 }] },
    { time: 77.5, items: [{ kind: 'barrier', gapX: 430, moving: -1 }] },
    { time: 91.5, items: [{ kind: 'barrier', gapX: 250, moving: 1 }] },
    { time: 94, items: [{ kind: 'barrier', gapX: 440, moving: -1 }] },
  ],
  2: [
    {
      time: 20.5,
      items: [
        { kind: 'debris', x: 150, dy: 0, radius: 52 },
        { kind: 'debris', x: 500, dy: -90, radius: 46, loot: 600 },
        { kind: 'debris', x: 320, dy: -250, radius: 56 },
        { kind: 'debris', x: 590, dy: -360, radius: 44 },
      ],
    },
    {
      time: 46,
      items: [
        { kind: 'debris', x: 540, dy: 0, radius: 56, vx: -10 },
        { kind: 'debris', x: 210, dy: -120, radius: 48, vx: 8, loot: 800 },
        { kind: 'debris', x: 430, dy: -290, radius: 44, vx: -8 },
        { kind: 'debris', x: 90, dy: -370, radius: 54, vx: 10 },
        { kind: 'debris', x: 570, dy: -480, radius: 46, loot: 800 },
      ],
    },
    {
      time: 81,
      items: [
        { kind: 'debris', x: 340, dy: 0, radius: 58 },
        { kind: 'debris', x: 110, dy: -140, radius: 46, vx: 12, loot: 1000 },
        { kind: 'debris', x: 580, dy: -170, radius: 50, vx: -12 },
        { kind: 'debris', x: 300, dy: -340, radius: 46, loot: 1000 },
      ],
    },
  ],
  3: [
    { time: 23, items: [{ kind: 'beam', across: 'down', at: 'aimed' }] },
    { time: 25.4, items: [{ kind: 'beam', across: 'side', at: 'aimed' }] },
    {
      time: 50,
      items: [
        { kind: 'beam', across: 'down', at: 'aimed' },
        { kind: 'beam', across: 'down', at: 230 },
      ],
    },
    { time: 52.4, items: [{ kind: 'beam', across: 'side', at: 'aimed', tilt: 0.16 }] },
    {
      time: 80,
      items: [
        { kind: 'beam', across: 'down', at: 'aimed', tilt: 0.14 },
        { kind: 'beam', across: 'side', at: 330 },
      ],
    },
    {
      time: 82.6,
      items: [
        { kind: 'beam', across: 'down', at: 'aimed' },
        { kind: 'beam', across: 'down', at: 230 },
        { kind: 'beam', across: 'down', at: -230 },
      ],
    },
    {
      time: 97.5,
      items: [
        { kind: 'beam', across: 'side', at: 'aimed' },
        { kind: 'beam', across: 'down', at: 'aimed' },
      ],
    },
  ],
};

function addHazard(world: CyberWorld, def: HazardDef) {
  const base = { id: world.nextId++, spent: false };
  if (def.kind === 'barrier') {
    const lo = BARRIER_HALF_GAP + 30;
    const hi = world.width - lo;
    world.hazards.push({
      ...base,
      kind: 'barrier',
      warn: BARRIER_WARN,
      y: -BARRIER_HALF_HEIGHT,
      gapX: def.gapX,
      gapV: (def.moving ?? 0) * BARRIER_GAP_SPEED,
      gapMin: Math.max(lo, def.gapX - BARRIER_GAP_TRAVEL),
      gapMax: Math.min(hi, def.gapX + BARRIER_GAP_TRAVEL),
    });
  } else if (def.kind === 'debris') {
    const hp = Math.round(def.radius * 5.5);
    world.hazards.push({
      ...base,
      kind: 'debris',
      warn: DEBRIS_WARN,
      x: def.x,
      y: -def.radius - 10 + def.dy,
      vx: def.vx ?? 0,
      vy: DEBRIS_SPEED,
      radius: def.radius,
      hp,
      maxHp: hp,
      hitFlash: 0,
      loot: def.loot ?? 0,
      age: 0,
    });
  } else {
    const pl = world.player;
    const down = def.across === 'down';
    const size = down ? world.width : world.height;
    // Numbers are offsets from the ship; one that would fall outside goes to its other side
    const own = down ? pl.x : pl.y;
    let at = own;
    if (def.at !== 'aimed') {
      const off = down ? def.at : -def.at;
      at = own + off;
      if (at < 30 || at > size - 30) at = own - off;
      if (at < 30 || at > size - 30) return;
    }
    const tilt = def.tilt ?? 0;
    const dx = down ? Math.sin(tilt) : Math.cos(tilt);
    const dy = down ? Math.cos(tilt) : Math.sin(tilt);
    // A tilted beam still runs through the point it was aimed at
    const x = down ? at - (dx / dy) * pl.y : 0;
    const y = down ? 0 : at - (dy / dx) * pl.x;
    world.hazards.push({ ...base, kind: 'beam', warn: BEAM_WARN, x, y, dx, dy, fire: BEAM_FIRE });
  }
}

/** Distance of a point from a beam's axis. */
export function beamDistance(h: BeamHazard, x: number, y: number): number {
  return Math.abs((x - h.x) * h.dy - (y - h.y) * h.dx);
}

/** Launches the stage's hazards on time. Called while the stage clock runs. */
export function scheduleHazards(world: CyberWorld) {
  const events = HAZARD_SCHEDULE[world.stage];
  while (world.hazardCursor < events.length && world.stageTimer >= events[world.hazardCursor].time) {
    const ev = events[world.hazardCursor++];
    if (world.stageTimer - ev.time > 1) continue; // the clock was moved past it
    for (const def of ev.items) addHazard(world, def);
    world.pendingSounds.push(ev.items[0].kind === 'beam' ? 'beam_charge' : 'hazard');
    if (world.stage === 3) world.glitch = 0.55;
  }
}

function crackDebris(world: CyberWorld, h: DebrisHazard) {
  world.pendingFx.push({ kind: 'explosion', x: h.x, y: h.y });
  world.pendingSounds.push('explosion');
  spawnParticles(world, h.x, h.y, 16, h.loot > 0 ? '#fde68a' : '#94a3b8', 60, 220, 3.6);
  if (h.loot > 0) addScore(world, h.loot);
}

/** Moves the hazards and hurts the ship; each one at most once. */
export function stepHazards(world: CyberWorld, dt: number) {
  world.glitch = Math.max(0, world.glitch - dt);
  const pl = world.player;
  for (let i = world.hazards.length - 1; i >= 0; i--) {
    const h = world.hazards[i];
    if (h.warn > 0) {
      h.warn -= dt;
      if (h.warn <= 0 && h.kind === 'beam') {
        world.pendingSounds.push('beam_fire');
        world.trauma = Math.min(1, world.trauma + 0.12);
      }
      continue;
    }
    let touches = false;
    if (h.kind === 'barrier') {
      h.y += BARRIER_SPEED * dt;
      h.gapX += h.gapV * dt;
      if (h.gapX <= h.gapMin) h.gapV = Math.abs(h.gapV);
      else if (h.gapX >= h.gapMax) h.gapV = -Math.abs(h.gapV);
      if (h.y > world.height + 30) {
        world.hazards.splice(i, 1);
        continue;
      }
      touches =
        Math.abs(pl.y - h.y) < BARRIER_HALF_HEIGHT + HAZARD_PLAYER_RADIUS &&
        Math.abs(pl.x - h.gapX) > BARRIER_HALF_GAP - HAZARD_PLAYER_RADIUS;
    } else if (h.kind === 'debris') {
      h.age += dt;
      h.hitFlash = Math.max(0, h.hitFlash - dt);
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      if (h.hp <= 0) {
        crackDebris(world, h);
        world.hazards.splice(i, 1);
        continue;
      }
      if (h.y > world.height + h.radius + 20) {
        world.hazards.splice(i, 1);
        continue;
      }
      touches = Math.hypot(pl.x - h.x, pl.y - h.y) < h.radius + HAZARD_PLAYER_RADIUS;
      if (touches && pl.invulnTimer > 0 && !h.spent) touches = false;
    } else {
      h.fire -= dt;
      if (h.fire <= 0) {
        world.hazards.splice(i, 1);
        continue;
      }
      touches = beamDistance(h, pl.x, pl.y) < BEAM_HALF_WIDTH + HAZARD_PLAYER_RADIUS;
    }
    if (touches && !h.spent && pl.invulnTimer <= 0) {
      h.spent = true;
      damagePlayer(world);
      if (h.kind === 'debris') h.hp = 0;
    }
  }
}

/** Walls and scrap stop shots from both sides. Returns true if the bullet is gone. */
export function hazardStopsBullet(world: CyberWorld, b: ShmupBullet): boolean {
  for (const h of world.hazards) {
    if (h.warn > 0) continue;
    if (h.kind === 'barrier') {
      // bullets cover up to ~47 px a step: check the whole way, not just where it ended up
      const reach = BARRIER_HALF_HEIGHT + Math.abs(b.vy) / 120;
      if (Math.abs(b.y - h.y) < reach && Math.abs(b.x - h.gapX) > BARRIER_HALF_GAP) {
        if (b.fromPlayer) world.pendingFx.push({ kind: 'hit', x: b.x, y: h.y, color: 0xff4d6d });
        return true;
      }
    } else if (h.kind === 'debris') {
      if (h.hp <= 0 || h.y < -h.radius) continue;
      if (Math.hypot(b.x - h.x, b.y - h.y) < h.radius + b.radius * 0.5) {
        if (b.fromPlayer) {
          h.hp -= b.damage;
          h.hitFlash = 0.08;
        }
        world.pendingFx.push({ kind: 'hit', x: b.x, y: b.y, color: 0xcbd5e1 });
        return true;
      }
    }
  }
  return false;
}
