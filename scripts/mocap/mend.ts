import * as THREE from 'three';

/** Nobody's ankle, knee or wrist turns faster than this, rad/s. */
const TOO_FAST = 26;
/** Two such jumps this close together (seconds): the joint was turned over in between. */
const TURNED_OVER = 0.28;
/** Frames next to a fault that are off as well. */
const MARGIN = 4;
/** The fastest a joint is taken to move into a gap, rad/s. */
const INTO_GAP = 12;

/** The good frames on both sides of a fault; -1 or past the end where there is none. */
export interface Gap {
  from: number;
  to: number;
}

/**
 * The recordings have faults: for a fifth of a second in every stride the runner's foot points
 * backwards, now and then a knee flips. Finds them by their speed, and by a joint further than
 * `most` radians from `rest`. `rel` holds one joint against its parent, frame by frame.
 */
export function faults(rel: THREE.Quaternion[], frameTime: number, rest?: THREE.Quaternion, most = Infinity): Gap[] {
  const gaps: Gap[] = [];
  for (let i = 0; i < rel.length; i++) {
    const jumps = i > 0 && rel[i - 1].angleTo(rel[i]) / frameTime > TOO_FAST;
    if (!jumps && !(rest && rest.angleTo(rel[i]) > most)) continue;
    const last = gaps[gaps.length - 1];
    if (last && i - 1 - last.to <= TURNED_OVER / frameTime) last.to = i + MARGIN;
    else gaps.push({ from: i - 1 - MARGIN, to: i + MARGIN });
  }
  return gaps;
}

/** The same track with the gaps bridged, from the motion before to the motion after. */
export function bridge(rel: THREE.Quaternion[], gaps: readonly Gap[], frameTime: number): THREE.Quaternion[] {
  const n = rel.length;
  const track = rel.map((q) => q.clone());
  for (const { from, to } of gaps) {
    const a = Math.max(0, from);
    const b = Math.min(n - 1, to);
    const [noStart, noEnd] = [from < 0, to > n - 1];
    // Where the recording begins or ends with a fault, the joint stays as it is next to it.
    const start = rel[noStart ? b : a];
    const end = rel[noEnd ? a : b];
    const span = (b - a) * frameTime;
    // Turns as vectors, seen from the start: small enough for a plain curve between them.
    const seen = (q: THREE.Quaternion) => turnOf(start.clone().invert().multiply(q));
    const over = seen(end);
    const speed = (i: number, j: number) =>
      noStart || noEnd || i < 0 || j > n - 1
        ? new THREE.Vector3()
        : seen(rel[j]).sub(seen(rel[i])).divideScalar((j - i) * frameTime).clampLength(0, INTO_GAP);
    const before = speed(a - 3, a);
    const after = speed(b, b + 3);
    for (let i = noStart ? 0 : a + 1; i < (noEnd ? n : b); i++) {
      const u = (i - a) / (b - a);
      const v = over
        .clone()
        .multiplyScalar(u * u * (3 - 2 * u))
        .addScaledVector(before, span * u * (1 - u) * (1 - u))
        .addScaledVector(after, -span * u * u * (1 - u));
      const angle = v.length();
      track[i] = start.clone();
      if (angle > 1e-9) track[i].multiply(new THREE.Quaternion().setFromAxisAngle(v.divideScalar(angle), angle));
    }
  }
  return track;
}

/** Axis times angle, the short way round. */
function turnOf(q: THREE.Quaternion): THREE.Vector3 {
  const k = q.w < 0 ? -1 : 1;
  const v = new THREE.Vector3(q.x * k, q.y * k, q.z * k);
  const sin = v.length();
  return sin < 1e-9 ? v.set(0, 0, 0) : v.multiplyScalar((2 * Math.atan2(sin, q.w * k)) / sin);
}
