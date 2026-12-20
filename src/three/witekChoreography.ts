import * as THREE from 'three';

/**
 * WITEK-OMEGA's transformation, battleship → mech, as pure timing and motion: the renderer feeds in
 * where each piece rests in both forms and gets back where it is at time `t` (0 → 1 over the
 * engine's BOSS_TRANSFORM_TIME). The two models are cut into different pieces, so every mech part
 * has one ship piece as its donor: the donor flies out, turns into the part in a flash while the
 * pieces circle the core, and the part then flies in and locks into the mech, legs first.
 */

/** Ship segment → mech part, matched by role and by side of the screen. */
export const WITEK_SEGMENT_MAP: readonly { ship: string; mech: string; role: string }[] = [
  { ship: 'tripo_part_0', mech: 'tripo_part_0', role: 'kadłub → tors' },
  { ship: 'tripo_part_5', mech: 'tripo_part_10', role: 'nos → głowa' },
  { ship: 'tripo_part_1', mech: 'tripo_part_1', role: 'działo → działo' },
  { ship: 'tripo_part_6', mech: 'tripo_part_2', role: 'szczypce → prawa ręka' },
  { ship: 'tripo_part_10', mech: 'tripo_part_3', role: 'szczypce → lewa ręka' },
  { ship: 'tripo_part_4', mech: 'tripo_part_8', role: 'skrzydło → prawy naramiennik' },
  { ship: 'tripo_part_9', mech: 'tripo_part_9', role: 'skrzydło → lewy naramiennik' },
  { ship: 'tripo_part_2', mech: 'tripo_part_4', role: 'silnik → prawe podudzie' },
  { ship: 'tripo_part_3', mech: 'tripo_part_5', role: 'silnik → lewe podudzie' },
  { ship: 'tripo_part_8', mech: 'tripo_part_6', role: 'kapsuła → lewe udo' },
  { ship: 'tripo_part_11', mech: 'tripo_part_7', role: 'ogon → prawe udo' },
];

/** The ship's wing cannons: shot off when the transformation starts, so they have no mech part. */
export const WITEK_SHIP_TURRETS = { left: 'tripo_part_12', right: 'tripo_part_7' } as const;

/** Order the mech parts lock in: shins, thighs, torso, arms, shoulders, head, and the cannon last. */
export const WITEK_ASSEMBLY_ORDER: readonly string[][] = [
  ['tripo_part_4', 'tripo_part_5'],
  ['tripo_part_6', 'tripo_part_7'],
  ['tripo_part_0'],
  ['tripo_part_2', 'tripo_part_3'],
  ['tripo_part_8', 'tripo_part_9'],
  ['tripo_part_10'],
  ['tripo_part_1'],
];

/** Stage boundaries on the 0 → 1 timeline. */
export const TRANSFORM_STAGES = {
  /** camera closes in, the ship shudders */
  approach: 0.1,
  /** pieces have burst off the hull */
  burst: 0.35,
  /** every piece has turned into its mech part (the slowed-down middle) */
  morph: 0.55,
  /** the last part has locked into the mech */
  assemble: 0.9,
} as const;

const BURST_DELAY_STEP = 0.008;
const BURST_TIME = 0.14;
const SWAP_START = 0.38;
const SWAP_SPAN = 0.15;
const FLIGHT_TIME = 0.12;
/** circle the pieces swing round the core on, in boss-local units */
const RING_RADIUS = 2.7;
const RING_HEIGHT = 1.9;
/** slow swing round the core while the pieces change (radians per unit of t) */
const RING_SPIN = Math.PI * 2.2;

export interface RestPose {
  /** centre of the piece, boss-local (x right, y towards the camera, z down the screen) */
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
}

export interface SegmentPlan {
  ship: RestPose;
  mech: RestPose;
  /** position in WITEK_SEGMENT_MAP */
  index: number;
  count: number;
  /** step of WITEK_ASSEMBLY_ORDER this part locks in */
  rank: number;
  rankCount: number;
}

export interface SegmentState {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  /** scale of the ship piece (shrinking away at the swap) */
  shipScale: number;
  /** scale of the mech part (growing in at the swap, with a little kick when it locks) */
  mechScale: number;
  /** 0..1 white-hot flash at the swap and when the part locks */
  flash: number;
  /** true once the part sits in its place in the mech */
  locked: boolean;
}

export function smoothstep(e0: number, e1: number, x: number): number {
  const k = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return k * k * (3 - 2 * k);
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function easeOutCubic(k: number): number {
  return 1 - Math.pow(1 - k, 3);
}

/** Overshoots a little before settling: parts snap into place with a clunk. */
export function easeOutBack(k: number, s = 1.70158): number {
  const c3 = s + 1;
  return 1 + c3 * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
}

/** 0..1 bump peaking at `at`, `width` wide on each side. */
function bump(t: number, at: number, width: number): number {
  const d = Math.abs(t - at) / width;
  return d >= 1 ? 0 : 1 - d * d;
}

/** Deterministic 0..1 per piece, for varied spins and heights. */
function seedOf(index: number, salt: number): number {
  const s = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function burstStart(index: number): number {
  return TRANSFORM_STAGES.approach + index * BURST_DELAY_STEP;
}

export function swapTime(index: number, count: number): number {
  return SWAP_START + (count > 1 ? index / (count - 1) : 0) * SWAP_SPAN;
}

/** When the parts of assembly step `rank` leave the circle for their place in the mech. */
export function launchTime(rank: number, rankCount: number): number {
  const span = TRANSFORM_STAGES.assemble - TRANSFORM_STAGES.morph - FLIGHT_TIME;
  return TRANSFORM_STAGES.morph + (rankCount > 1 ? rank / (rankCount - 1) : 0) * span;
}

/** When the parts of assembly step `rank` lock into place (the clunk). */
export function lockTime(rank: number, rankCount: number): number {
  return launchTime(rank, rankCount) + FLIGHT_TIME;
}

/** Camera close-up weight: in over the approach, held, back out over the wake-up. */
export function transformCameraBlend(t: number): number {
  return smoothstep(0, TRANSFORM_STAGES.approach, t) * (1 - smoothstep(TRANSFORM_STAGES.assemble, 1, t));
}

/** Speed of the backdrop and loose particles: slowed right down through the middle of the show. */
export function transformTimeScale(t: number): number {
  const slow = smoothstep(0.05, 0.3, t) * (1 - smoothstep(0.62, 0.95, t));
  return 1 - 0.65 * slow;
}

/** 0 → 1 over the last stretch: the assembled mech powers up (eyes, jets, cannon). */
export function transformWake(t: number): number {
  return smoothstep(TRANSFORM_STAGES.assemble, 1, t);
}

const tmpAxis = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpV = new THREE.Vector3();

function burstOffset(plan: SegmentPlan, out: THREE.Vector3): THREE.Vector3 {
  const p = plan.ship.position;
  const flat = Math.hypot(p.x, p.z);
  const a = flat > 0.15 ? Math.atan2(p.z, p.x) : seedOf(plan.index, 1) * Math.PI * 2;
  const reach = 1.5 + seedOf(plan.index, 2) * 0.9;
  return out.set(Math.cos(a) * reach, 1.1 + seedOf(plan.index, 3) * 0.7, Math.sin(a) * reach);
}

/** Where a piece is after bursting off the hull (end of the burst). */
function burstPosition(plan: SegmentPlan, k: number, out: THREE.Vector3): THREE.Vector3 {
  burstOffset(plan, tmpV);
  return out.copy(plan.ship.position).addScaledVector(tmpV, easeOutCubic(k));
}

function spinQuat(plan: SegmentPlan, turns: number, out: THREE.Quaternion): THREE.Quaternion {
  tmpAxis
    .set(seedOf(plan.index, 4) - 0.5, seedOf(plan.index, 5) - 0.5 + 0.8, seedOf(plan.index, 6) - 0.5)
    .normalize();
  return out.setFromAxisAngle(tmpAxis, turns * Math.PI * 2);
}

/** The circling position for t ≥ the end of the burst (blending in from where the burst left it). */
function ringPosition(plan: SegmentPlan, t: number, out: THREE.Vector3): THREE.Vector3 {
  const from = burstPosition(plan, 1, new THREE.Vector3());
  const a0 = Math.atan2(from.z, from.x);
  const a = a0 + (t - TRANSFORM_STAGES.burst) * RING_SPIN;
  const ringX = Math.cos(a) * RING_RADIUS;
  const ringZ = Math.sin(a) * RING_RADIUS;
  const blend = smoothstep(TRANSFORM_STAGES.burst, TRANSFORM_STAGES.burst + 0.1, t);
  return out.set(
    from.x + (ringX - from.x) * blend,
    from.y + (RING_HEIGHT - from.y) * blend,
    from.z + (ringZ - from.z) * blend
  );
}

/** Orientation while loose: the ship piece's or the mech part's own, tumbling. */
function looseQuat(plan: SegmentPlan, t: number, mech: boolean, out: THREE.Quaternion): THREE.Quaternion {
  const start = burstStart(plan.index);
  const tumble = Math.max(0, t - start) * (0.9 + seedOf(plan.index, 7) * 0.8);
  // ease the tumble in so the piece leaves the hull without a jolt
  const ramp = smoothstep(start, start + BURST_TIME, t);
  spinQuat(plan, tumble * ramp, tmpQ);
  return out.copy(tmpQ).multiply(mech ? plan.mech.quaternion : plan.ship.quaternion);
}

/** Where a piece of the transformation is at time t (0 → 1). */
export function segmentState(plan: SegmentPlan, tRaw: number, out?: SegmentState): SegmentState {
  const t = clamp01(tRaw);
  const s: SegmentState = out ?? {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    shipScale: 1,
    mechScale: 0,
    flash: 0,
    locked: false,
  };
  const swap = swapTime(plan.index, plan.count);
  const launch = launchTime(plan.rank, plan.rankCount);
  const lock = launch + FLIGHT_TIME;
  const mech = t >= swap;

  // the swap: the ship piece pinches away as the mech part swells in
  s.shipScale = 1 - smoothstep(swap - 0.03, swap, t);
  s.mechScale = smoothstep(swap, swap + 0.04, t);
  s.flash = Math.max(bump(t, swap, 0.03), bump(t, lock + 0.01, 0.025));
  s.locked = t >= lock;

  if (t >= lock) {
    s.position.copy(plan.mech.position);
    s.quaternion.copy(plan.mech.quaternion);
    s.mechScale *= 1 + 0.12 * bump(t, lock + 0.012, 0.02);
    return s;
  }
  if (t >= launch) {
    // flight into place, overshooting a touch
    const k = (t - launch) / FLIGHT_TIME;
    const from = ringPosition(plan, launch, tmpV);
    const e = easeOutBack(k, 1.2);
    s.position.copy(from).lerp(plan.mech.position, e);
    looseQuat(plan, launch, true, s.quaternion);
    s.quaternion.slerp(plan.mech.quaternion, easeOutCubic(k));
    return s;
  }
  if (t >= TRANSFORM_STAGES.burst) {
    ringPosition(plan, t, s.position);
    looseQuat(plan, t, mech, s.quaternion);
    return s;
  }
  const start = burstStart(plan.index);
  if (t >= start) {
    burstPosition(plan, clamp01((t - start) / BURST_TIME), s.position);
    looseQuat(plan, t, false, s.quaternion);
    return s;
  }
  // approach: the hull shudders, pieces rattling in place
  const shake = smoothstep(0, TRANSFORM_STAGES.approach, t) * 0.06;
  const ph = t * 220 + plan.index * 1.7;
  s.position
    .copy(plan.ship.position)
    .add(tmpV.set(Math.sin(ph) * shake, Math.sin(ph * 1.3) * shake * 0.5, Math.cos(ph * 0.9) * shake));
  s.quaternion.copy(plan.ship.quaternion);
  return s;
}

/** Plans for all mapped pieces, given each piece's rest pose in both forms (keyed by node name). */
export function buildSegmentPlans(
  shipRest: ReadonlyMap<string, RestPose>,
  mechRest: ReadonlyMap<string, RestPose>
): (SegmentPlan & { shipName: string; mechName: string })[] {
  const rankOf = new Map<string, number>();
  WITEK_ASSEMBLY_ORDER.forEach((names, r) => names.forEach((n) => rankOf.set(n, r)));
  const plans: (SegmentPlan & { shipName: string; mechName: string })[] = [];
  WITEK_SEGMENT_MAP.forEach((m, index) => {
    const ship = shipRest.get(m.ship);
    const mech = mechRest.get(m.mech);
    if (!ship || !mech) return;
    plans.push({
      ship,
      mech,
      index,
      count: WITEK_SEGMENT_MAP.length,
      rank: rankOf.get(m.mech) ?? WITEK_ASSEMBLY_ORDER.length - 1,
      rankCount: WITEK_ASSEMBLY_ORDER.length,
      shipName: m.ship,
      mechName: m.mech,
    });
  });
  return plans;
}
