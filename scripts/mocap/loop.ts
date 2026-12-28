import * as THREE from 'three';
import { fk, type Skeleton, type Take } from './retarget';

/** A stride (both feet) takes this long, seconds. */
const STRIDE = [0.5, 0.9];
/** Over so many frames the end of the stride becomes the run-up to its beginning. */
const SEAM = 4;
/** A foot that stands in one of the two and swings in the other: worse than any difference of pose. */
const OUT_OF_STEP = 1;
/** The same for a leg length a standing foot slips on the way round. */
const SLIP = 8;
/** How often the stride stands in the take: the one that is played, one before and one after it. */
export const LAPS = 3;

/**
 * The runners were recorded for hardly more than a stride. This finds the stride that ends best
 * where it began, closes the seam and lays it down three times: the game goes round in the middle
 * one, with a true past and future on both sides.
 */
export function loop(take: Take, sk: Skeleton): { take: Take; stride: number } {
  const n = take.root.length;
  const { fps, turns } = take;
  const apart = (i: number, j: number) => {
    let sum = 0;
    // The hands may differ, the legs may not.
    turns[i].forEach((q, b) => (sum += q.angleTo(turns[j][b]) ** 2));
    take.down[i].forEach((d, k) => (sum += d === take.down[j][k] ? 0 : OUT_OF_STEP));
    return sum + ((take.hips[i].y - take.hips[j].y) * 8) ** 2;
  };
  const pace = (i: number) => {
    const p = take.root[i];
    const q = take.root[Math.min(n - 1, i + 1)];
    return Math.hypot(q.x - p.x, q.z - p.z);
  };
  const lay = (a: number, len: number) =>
    Array.from({ length: len }, (_, i) => {
      const at = a + i;
      const w = THREE.MathUtils.smoothstep(i, len - 1 - SEAM, len);
      const before = Math.max(0, at - len);
      return {
        down: w > 0.5 ? take.down[before] : take.down[at],
        ahead: pace(Math.min(n - 2, at)) * (1 - w) + pace(before) * w,
        hips: take.hips[at].clone().lerp(take.hips[before], w),
        turns: turns[at].map((q, b) => q.clone().slerp(turns[before][b], w)),
      };
    });
  /** How far the standing feet slip in a lap, legs. */
  const slip = (lap: ReturnType<typeof lay>) => {
    const feet = lap.map((f) => fk(sk, f.turns, f.hips)).map((p) => [p[sk.index.toeL], p[sk.index.toeR]]);
    let sum = 0;
    lap.forEach((f, i) => {
      const next = (i + 1) % lap.length;
      f.down.forEach((d, k) => {
        if (d && lap[next].down[k]) sum += Math.hypot(feet[next][k].x - feet[i][k].x, feet[next][k].z + f.ahead - feet[i][k].z);
      });
    });
    return sum / sk.leg;
  };
  let best = { cost: Infinity, lap: [] as ReturnType<typeof lay> };
  for (let len = Math.round(STRIDE[0] * fps); len <= STRIDE[1] * fps; len++) {
    for (let a = SEAM; a + len < n; a++) {
      let cost = 0;
      for (let k = 0; k <= SEAM; k++) cost += apart(a - k, a + len - k);
      if (cost > best.cost) continue;
      const lap = lay(a, len);
      cost += SLIP * slip(lap);
      if (cost < best.cost) best = { cost, lap };
    }
  }
  const { lap } = best;
  const len = lap.length;
  if (!len) throw new Error('too short for a stride');

  let z = 0;
  const all = Array.from({ length: LAPS * len + 1 }, (_, i) => lap[i % len]);
  return {
    stride: len,
    take: {
      fps,
      root: all.map((f) => {
        const r = { x: 0, z, yaw: 0 };
        z += f.ahead;
        return r;
      }),
      hips: all.map((f) => f.hips.clone()),
      turns: all.map((f) => f.turns.map((q) => q.clone())),
      down: all.map((f) => f.down),
    },
  };
}
