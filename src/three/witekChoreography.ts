import * as THREE from 'three';

/**
 * WITEK-OMEGA's transformation, battleship → mech, as pure timing and motion: the renderer feeds in
 * where each piece rests in both forms and gets back where it is at time `t` (0 → 1 over the
 * engine's BOSS_TRANSFORM_TIME). The two models are cut into different pieces, so every mech part
 * has one ship piece as its donor.
 *
 * The show: the hull overloads (cracks of light, the camera closing in), pulls in on itself and
 * bursts; the pieces circle an energy core, tethered to it by arcs, and each dissolves into its mech
 * part; the parts fly in on arcs and slot home one after another, legs first, the cannon last —
 * all of it hanging in the air on the core's power — and the finished mech drops to the floor.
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
  /** cracks of light spread over the hull while the camera closes in */
  approach: 0.12,
  /** the hull pulls in on itself just before it blows apart */
  compress: 0.17,
  /** pieces have burst off the hull */
  burst: 0.36,
  /** every piece has turned into its mech part (the slowed-down middle) */
  morph: 0.56,
  /** the last part has locked into the mech */
  assemble: 0.88,
  /** the jets holding the finished mech up cut out */
  drop: 0.905,
  /** the mech hits the floor */
  land: 0.94,
} as const;

const BURST_DELAY_STEP = 0.007;
const BURST_TIME = 0.13;
const SWAP_START = 0.36;
const SWAP_SPAN = 0.15;
/** how long one piece takes to dissolve from ship plating into its mech part */
const SWAP_TIME = 0.05;
const FLIGHT_TIME = 0.11;
/** share of the flight spent swinging round to the part's slot (the rest is the slide home) */
const FLIGHT_ARC = 0.68;
/** circle the pieces swing round the core on, in boss-local units */
const RING_RADIUS = 2.7;
const RING_HEIGHT = 1.9;
/** height (towards the camera, boss-local) of the circle the loose pieces swing round the core on */
export const TRANSFORM_RING_HEIGHT = RING_HEIGHT;
/** slow swing round the core while the pieces change (radians per unit of t) */
const RING_SPIN = Math.PI * 2.2;
/** how far from its slot a part lines up before sliding home */
const SLOT_OFFSET = 0.6;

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
  /** scale of the ship piece (1, squeezed a little before the burst) */
  shipScale: number;
  /** scale of the mech part (1, with a little kick when it locks) */
  mechScale: number;
  /** 0 solid → 1 gone: the ship piece dissolving away at the swap */
  shipDissolve: number;
  /** 1 gone → 0 solid: the mech part forming in its place */
  mechDissolve: number;
  /** 0..1 white-hot flash when the part locks */
  flash: number;
  /** 0..1 how strongly the arc to the core holds the piece (loose pieces only) */
  tether: number;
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

function easeInOutSine(k: number): number {
  return 0.5 - 0.5 * Math.cos(Math.PI * clamp01(k));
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
  return TRANSFORM_STAGES.compress + index * BURST_DELAY_STEP;
}

/** Middle of the piece's dissolve from ship plating into its mech part. */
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

/** Camera close-up weight: in over the overload, held, back out once the mech has landed. */
export function transformCameraBlend(t: number): number {
  return smoothstep(0, TRANSFORM_STAGES.approach * 0.85, t) * (1 - smoothstep(TRANSFORM_STAGES.land, 1, t));
}

/** Camera swing round the boss during the show (radians about the vertical, −0.3 → 0.3). */
export function transformCameraOrbit(t: number): number {
  return -0.3 + 0.6 * easeInOutSine((t - 0.06) / 0.84);
}

/** Short camera kicks: the burst and the landing. */
export function transformCameraPunch(t: number): number {
  return Math.max(bump(t, TRANSFORM_STAGES.compress + 0.008, 0.03), bump(t, TRANSFORM_STAGES.land + 0.006, 0.02));
}

/** Speed of the backdrop and loose particles: slowed right down through the middle of the show. */
export function transformTimeScale(t: number): number {
  const slow = smoothstep(0.17, 0.3, t) * (1 - smoothstep(0.58, 0.86, t));
  return 1 - 0.65 * slow;
}

/** 0 → 1 once the last part is in: eyes, core and jets of the assembled mech power up. */
export function transformWake(t: number): number {
  return smoothstep(TRANSFORM_STAGES.assemble, 0.96, t);
}

/** 0..1 glowing cracks spreading over the hull before it bursts. */
export function transformCrack(t: number): number {
  return smoothstep(0.015, TRANSFORM_STAGES.approach, t);
}

/** 0..1 how far the hull has pulled in on itself before the burst (a piece holds it until it flies). */
export function transformCompress(t: number): number {
  return smoothstep(TRANSFORM_STAGES.approach, TRANSFORM_STAGES.compress, t);
}

/**
 * The energy core the pieces circle: 0..1 brightness (it flares through the cracks, blazes at the
 * burst, shrinks into the mech's chest as the parts lock).
 */
export function transformCore(t: number): number {
  const rise = smoothstep(0.04, TRANSFORM_STAGES.compress, t);
  const fade = 1 - smoothstep(TRANSFORM_STAGES.morph + 0.08, TRANSFORM_STAGES.assemble, t);
  return rise * (0.75 + 0.25 * fade) * (fade * 0.9 + 0.1) + 0.6 * bump(t, TRANSFORM_STAGES.compress + 0.01, 0.04);
}

/**
 * How high (0..1 of the lift) the assembly hangs off the floor: it rises with the core while the
 * parts come in, hangs on the jets, then falls when they cut out and lands with a thud.
 */
export function transformAirLift(t: number): number {
  const { drop, land } = TRANSFORM_STAGES;
  if (t < drop) return smoothstep(0.5, 0.62, t);
  if (t >= land) return 0;
  const k = (t - drop) / (land - drop);
  return 1 - k * k;
}

const tmpAxis = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpV = new THREE.Vector3();
const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tFrom = new THREE.Vector3();
const tPre = new THREE.Vector3();
const tCtrl = new THREE.Vector3();
const tDir = new THREE.Vector3();

function burstOffset(plan: SegmentPlan, out: THREE.Vector3): THREE.Vector3 {
  const p = plan.ship.position;
  const flat = Math.hypot(p.x, p.z);
  const a = flat > 0.15 ? Math.atan2(p.z, p.x) : seedOf(plan.index, 1) * Math.PI * 2;
  const reach = 1.6 + seedOf(plan.index, 2) * 0.9;
  return out.set(Math.cos(a) * reach, 1.15 + seedOf(plan.index, 3) * 0.75, Math.sin(a) * reach);
}

/** The ship piece pulled in towards the core (the squeeze before the burst). */
function compressedPosition(plan: SegmentPlan, out: THREE.Vector3): THREE.Vector3 {
  const p = plan.ship.position;
  return out.set(p.x * 0.93, p.y, p.z * 0.93);
}

/** Where a piece is `k` (0..1) of the way through bursting off the hull. */
function burstPosition(plan: SegmentPlan, k: number, out: THREE.Vector3): THREE.Vector3 {
  burstOffset(plan, tmpV);
  return compressedPosition(plan, out).addScaledVector(tmpV, easeOutCubic(k));
}

/**
 * A loose piece from the burst on: flung off the hull, then drawn onto the circle round the core
 * (one continuous path, whatever the piece's own burst delay).
 */
function loosePosition(plan: SegmentPlan, t: number, out: THREE.Vector3): THREE.Vector3 {
  const start = burstStart(plan.index);
  burstPosition(plan, clamp01((t - start) / BURST_TIME), out);
  const end = burstPosition(plan, 1, tmpA);
  const a = Math.atan2(end.z, end.x) + Math.max(0, t - start - BURST_TIME * 0.6) * RING_SPIN;
  const bob = Math.sin(t * 40 + plan.index * 1.9) * 0.12;
  const blend = smoothstep(start + BURST_TIME * 0.6, start + BURST_TIME + 0.1, t);
  return out.lerp(tmpB.set(Math.cos(a) * RING_RADIUS, RING_HEIGHT + bob, Math.sin(a) * RING_RADIUS), blend);
}

function spinQuat(plan: SegmentPlan, turns: number, out: THREE.Quaternion): THREE.Quaternion {
  tmpAxis
    .set(seedOf(plan.index, 4) - 0.5, seedOf(plan.index, 5) - 0.5 + 0.8, seedOf(plan.index, 6) - 0.5)
    .normalize();
  return out.setFromAxisAngle(tmpAxis, turns * Math.PI * 2);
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

/** Direction a part slides home along: out from the mech's middle and up towards the camera. */
function slotDirection(plan: SegmentPlan, out: THREE.Vector3): THREE.Vector3 {
  const p = plan.mech.position;
  out.set(p.x, 0, p.z);
  if (out.lengthSq() < 1e-4) out.set(seedOf(plan.index, 8) - 0.5, 0, seedOf(plan.index, 9) - 0.5);
  out.normalize();
  return out.set(out.x * 0.8, 0.75, out.z * 0.8).normalize();
}

/** Where a piece of the transformation is at time t (0 → 1). */
export function segmentState(plan: SegmentPlan, tRaw: number, out?: SegmentState): SegmentState {
  const t = clamp01(tRaw);
  const s: SegmentState = out ?? {
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion(),
    shipScale: 1,
    mechScale: 0,
    shipDissolve: 0,
    mechDissolve: 1,
    flash: 0,
    tether: 0,
    locked: false,
  };
  const swap = swapTime(plan.index, plan.count);
  const launch = launchTime(plan.rank, plan.rankCount);
  const lock = launch + FLIGHT_TIME;
  const start = burstStart(plan.index);

  // the swap: the ship plating eats away along glowing edges while the mech part forms within it
  s.shipDissolve = smoothstep(swap - SWAP_TIME * 0.5, swap + SWAP_TIME * 0.5, t);
  s.mechDissolve = 1 - smoothstep(swap - SWAP_TIME * 0.2, swap + SWAP_TIME * 0.8, t);
  const squeeze = transformCompress(t) * (1 - smoothstep(start, start + 0.06, t));
  s.shipScale = s.shipDissolve >= 1 ? 0 : 1 - 0.06 * squeeze;
  s.mechScale = s.mechDissolve >= 1 ? 0 : 1;
  s.flash = bump(t, lock + 0.006, 0.022);
  s.locked = t >= lock;
  s.tether = t >= lock ? 0 : smoothstep(start + 0.02, TRANSFORM_STAGES.burst, t) * (1 - smoothstep(lock - 0.03, lock, t));
  const mech = t >= swap;

  if (t >= lock) {
    s.position.copy(plan.mech.position);
    s.quaternion.copy(plan.mech.quaternion);
    s.mechScale = 1 + 0.07 * bump(t, lock + 0.01, 0.02);
    return s;
  }
  if (t >= launch) {
    const k = (t - launch) / FLIGHT_TIME;
    slotDirection(plan, tDir);
    tPre.copy(plan.mech.position).addScaledVector(tDir, SLOT_OFFSET);
    if (k < FLIGHT_ARC) {
      // swing round to line up with the slot on a raised arc, turning to face the right way
      const u = easeInOutSine(k / FLIGHT_ARC);
      loosePosition(plan, launch, tFrom);
      tCtrl.copy(tFrom).add(tPre).multiplyScalar(0.5);
      tCtrl.y += 1.1;
      const iu = 1 - u;
      s.position
        .copy(tFrom)
        .multiplyScalar(iu * iu)
        .addScaledVector(tCtrl, 2 * iu * u)
        .addScaledVector(tPre, u * u);
      looseQuat(plan, launch, true, s.quaternion);
      s.quaternion.slerp(plan.mech.quaternion, easeOutCubic(Math.min(1, k / FLIGHT_ARC)));
    } else {
      // slide home along the slot and settle with a little overshoot
      const u = (k - FLIGHT_ARC) / (1 - FLIGHT_ARC);
      s.position.copy(tPre).lerp(plan.mech.position, easeOutBack(u, 1.4));
      s.quaternion.copy(plan.mech.quaternion);
    }
    return s;
  }
  if (t >= start) {
    loosePosition(plan, t, s.position);
    looseQuat(plan, t, mech, s.quaternion);
    return s;
  }
  // overload: the hull shudders harder and harder, then squeezes in before it blows
  // (the rattle dies out just as the piece lets go, so it leaves the hull without a jump)
  const shake =
    (0.02 + 0.08 * smoothstep(0, TRANSFORM_STAGES.compress, t)) * smoothstep(0, 0.03, t) * (1 - smoothstep(start - 0.012, start, t));
  const ph = t * 260 + plan.index * 1.7;
  s.position
    .copy(plan.ship.position)
    .lerp(compressedPosition(plan, tmpA), transformCompress(t))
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
