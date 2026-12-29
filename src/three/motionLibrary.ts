import * as THREE from 'three';

/**
 * Fagatka's recorded movement: every frame of `fagatka_ruch.glb` (a clip per recording, built by
 * scripts/mocap/build.ts) laid out so that the frame which suits a moment of the game best can be
 * found fast. See motionMatching.ts for the choosing and docs/ruch/zrodla.md for where it comes from.
 *
 * Lengths are in leg lengths, so the same recordings fit every model. A frame is described from
 * the root: the point on the floor under the hips, facing where the body heads (+Z ahead, +X left).
 */
export interface MotionLibrary {
  fps: number;
  /** Number of frames in all takes together. */
  count: number;
  /** Bones the recordings move; a parent always comes before its children. */
  bones: string[];
  parent: number[];
  /** The bone on the other side of the body (its own index for the middle ones). */
  twin: number[];
  /** Rotation of every bone from its rest pose, 4 numbers a bone. */
  turns: Float32Array;
  /** Hips from the root. */
  hips: Float32Array;
  /** How the root moves: to the left and ahead (legs/s), and how fast it turns (rad/s). */
  speed: Float32Array;
  /** The way of the root over the floor within its take: left, ahead (legs) and heading (radians). */
  root: Float32Array;
  /** Balls of both feet from the root, legs. */
  balls: Float32Array;
  /** Both shoulders from the root, legs. */
  shoulders: Float32Array;
  /** Bit 1: the left foot is on the ground, bit 2: the right one. */
  down: Uint8Array;
  /** For each foot, left and right: first and last frame of the stance it is in or lands in next; -1 without one. */
  stance: Int32Array;
  takes: MotionTake[];
  /** Index of the take a frame belongs to. */
  takeOf: Uint8Array;
  /** `FEATURES` numbers a frame, already weighted: near in this space is near to the eye. */
  features: Float32Array;
  /** What a raw feature was multiplied by. */
  scale: Float32Array;
  /** Height of the ball of the foot while it stands. */
  ballHeight: number;
}

export interface MotionTake {
  name: string;
  tag: string;
  source: string;
  start: number;
  /** One past the last frame. */
  end: number;
  /** A run that goes round: frames of one stride. The take holds it three times, the middle one is played. */
  stride: number;
}

/** How far ahead the way is compared, seconds. */
export const LOOK_AHEAD = [0.2, 0.4, 0.6] as const;
/**
 * The way first (it rules out most frames), then the pose:
 * 0-5 where she will be (left, ahead), 6-11 where she will face (left, ahead), 12-14 how the root moves,
 * 15-20 both feet, 21-26 how they move.
 */
export const FEATURES = 27;
const WEIGHTS: ReadonlyArray<{ from: number; to: number; weight: number }> = [
  { from: 0, to: 6, weight: 1.2 },
  { from: 6, to: 12, weight: 1.3 },
  { from: 12, to: 15, weight: 0.9 },
  { from: 15, to: 21, weight: 0.8 },
  { from: 21, to: 27, weight: 0.9 },
];

const FEET = [
  { ball: 'L_ToeBase', bit: 1 },
  { ball: 'R_ToeBase', bit: 2 },
] as const;
const SHOULDERS = ['L_Upperarm', 'R_Upperarm'] as const;

interface GltfJson {
  nodes: Array<{ name: string; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }>;
  animations: Array<{
    name: string;
    extras?: { tag?: string; source?: string; stride?: number };
    samplers: Array<{ input: number; output: number }>;
    channels: Array<{ sampler: number; target: { node: number; path: string } }>;
  }>;
  accessors: Array<{ bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }>;
  bufferViews: Array<{ byteOffset?: number; byteLength: number }>;
}

const WIDTH: Record<string, number> = { SCALAR: 1, VEC3: 3, VEC4: 4 };

/** Reads the pack. Throws when the file is not one. */
export function readMotionLibrary(buffer: ArrayBuffer): MotionLibrary {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('not a GLB');
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength))) as GltfJson;
  const binStart = 20 + jsonLength + 8;
  const read = (index: number): { data: Float32Array | Int16Array; unit: number } => {
    const a = json.accessors[index];
    const at = binStart + (json.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0);
    const length = a.count * WIDTH[a.type];
    return a.componentType === 5122
      ? { data: new Int16Array(buffer, at, length), unit: 1 / 32767 }
      : { data: new Float32Array(buffer, at, length), unit: 1 };
  };

  // Rest pose.
  const nodes = json.nodes.map((n) => {
    const o = new THREE.Object3D();
    o.name = n.name;
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation as [number, number, number, number]);
    if (n.scale) o.scale.fromArray(n.scale);
    return o;
  });
  json.nodes.forEach((n, i) => n.children?.forEach((c) => nodes[i].add(nodes[c])));
  const top = nodes[0];
  top.updateMatrixWorld(true);
  const place = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  const facing = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());

  // The bones with a rotation track, parents first (glTF lists them as the skeleton branches).
  const first = json.animations[0];
  const moved = first.channels.filter((c) => c.target.path === 'rotation' && c.target.node !== 0).map((c) => c.target.node);
  moved.sort((a, b) => a - b);
  const bones = moved.map((i) => nodes[i].name);
  const parent = moved.map((i) => {
    for (let p = nodes[i].parent; p; p = p.parent) {
      const k = moved.indexOf(nodes.indexOf(p));
      if (k >= 0) return k;
    }
    return -1;
  });
  const twin = bones.map((n) => {
    const other = n.replace(/^([LR])_/, (_, s) => (s === 'L' ? 'R_' : 'L_'));
    return Math.max(0, bones.indexOf(other));
  });
  const B = bones.length;
  const rest = moved.map((i) => place(nodes[i]));
  const restInv = moved.map((i) => facing(nodes[i]).invert());
  const parentRest = moved.map((i) => facing(nodes[i].parent!));
  const find = (name: string) => bones.indexOf(name);
  const leg =
    rest[find('L_Thigh')].distanceTo(rest[find('L_Calf')]) + rest[find('L_Calf')].distanceTo(rest[find('L_Foot')]);
  const hipsParent = nodes[moved[0]].parent!.matrixWorld;

  const lengths = json.animations.map((a) => json.accessors[a.samplers[0].input].count);
  const count = lengths.reduce((x, y) => x + y, 0);
  const fps = 1 / (read(first.samplers[0].input).data[1] || 1 / 30);
  const lib: MotionLibrary = {
    fps, count, bones, parent, twin,
    turns: new Float32Array(count * B * 4),
    hips: new Float32Array(count * 3),
    speed: new Float32Array(count * 3),
    root: new Float32Array(count * 3),
    balls: new Float32Array(count * 6),
    shoulders: new Float32Array(count * 6),
    down: new Uint8Array(count),
    stance: new Int32Array(count * 4).fill(-1),
    takes: [],
    takeOf: new Uint8Array(count),
    features: new Float32Array(count * FEATURES),
    scale: new Float32Array(FEATURES).fill(1),
    ballHeight: (rest[find('L_ToeBase')].y + rest[find('R_ToeBase')].y) / 2 / leg,
  };

  const own = new THREE.Quaternion();
  const turn = Array.from({ length: B }, () => new THREE.Quaternion());
  const spot = Array.from({ length: B }, () => new THREE.Vector3());
  const v = new THREE.Vector3();
  let start = 0;
  json.animations.forEach((clip, t) => {
    const n = lengths[t];
    lib.takes.push({
      name: clip.name, tag: clip.extras?.tag ?? '', source: clip.extras?.source ?? '',
      start, end: start + n, stride: clip.extras?.stride ?? 0,
    });
    const track = (node: number, path: string) => {
      const c = clip.channels.find((x) => x.target.node === node && x.target.path === path);
      if (!c) throw new Error(`${clip.name} has no ${path} of ${json.nodes[node].name}`);
      return read(clip.samplers[c.sampler].output);
    };
    const way = track(0, 'translation').data;
    const heading = track(0, 'rotation');
    const hips = track(moved[0], 'translation').data;
    const rotations = moved.map((node) => track(node, 'rotation'));
    const yaw: number[] = [];
    // Balls of the feet from the root.
    const balls = FEET.map(() => new Float32Array(n * 3));
    for (let i = 0; i < n; i++) {
      const f = start + i;
      lib.takeOf[f] = t;
      const y = 2 * Math.atan2(heading.data[i * 4 + 1], heading.data[i * 4 + 3]);
      yaw.push(i === 0 ? y : yaw[i - 1] + wrap(y - yaw[i - 1]));
      v.fromArray(hips, i * 3).applyMatrix4(hipsParent);
      spot[0].copy(v);
      v.divideScalar(leg).toArray(lib.hips, f * 3);
      for (let b = 0; b < B; b++) {
        const { data, unit } = rotations[b];
        own.set(data[i * 4] * unit, data[i * 4 + 1] * unit, data[i * 4 + 2] * unit, data[i * 4 + 3] * unit);
        turn[b].copy(parentRest[b]).multiply(own).multiply(restInv[b]);
        const p = parent[b];
        if (p >= 0) {
          turn[b].premultiply(turn[p]);
          spot[b].subVectors(rest[b], rest[p]).applyQuaternion(turn[p]).add(spot[p]);
        }
        turn[b].normalize().toArray(lib.turns, (f * B + b) * 4);
      }
      SHOULDERS.forEach((name, k) => v.copy(spot[find(name)]).divideScalar(leg).toArray(lib.shoulders, f * 6 + k * 3));
      FEET.forEach(({ ball }, k) => v.copy(spot[find(ball)]).divideScalar(leg).toArray(balls[k], i * 3));
    }
    describe(lib, start, n, way, leg, yaw, balls);
    start += n;
  });
  weigh(lib);
  return lib;
}

/** A foot coming down this slowly over the floor has landed (legs/s). */
const TOUCH_SPEED = 3;
/** She lands on the heel: the ball of the foot is still this high then (legs over where it stands), and this fast. */
export const HEEL_FIRST = 0.075;
const HEEL_SPEED = 1.2;

/** Root motion, foot contacts and raw features of one take. */
function describe(
  lib: MotionLibrary, start: number, n: number, way: ArrayLike<number>, leg: number, yaw: number[], balls: Float32Array[]
): void {
  const { fps, features } = lib;
  // Past its ends a take goes on as it did there.
  const edge = Math.min(3, n - 1);
  const along = (get: (i: number) => number) => {
    const head = (get(edge) - get(0)) / edge;
    const tail = (get(n - 1) - get(n - 1 - edge)) / edge;
    return (at: number) => {
      if (at <= 0) return get(0) + at * head;
      if (at >= n - 1) return get(n - 1) + (at - n + 1) * tail;
      const i = Math.floor(at);
      return get(i) + (get(i + 1) - get(i)) * (at - i);
    };
  };
  const x = along((i) => way[i * 3] / leg);
  const z = along((i) => way[i * 3 + 2] / leg);
  const turned = along((i) => yaw[i]);
  // Ball of a foot over the floor of the studio.
  const world = balls.map((b) => {
    const at = (i: number, axis: 0 | 1 | 2) => {
      if (axis === 1) return b[i * 3 + 1];
      const s = Math.sin(yaw[i]);
      const c = Math.cos(yaw[i]);
      return axis === 0
        ? way[i * 3] / leg + b[i * 3] * c + b[i * 3 + 2] * s
        : way[i * 3 + 2] / leg - b[i * 3] * s + b[i * 3 + 2] * c;
    };
    return [along((i) => at(i, 0)), along((i) => at(i, 1)), along((i) => at(i, 2))];
  });
  for (let i = 0; i < n; i++) {
    const f = start + i;
    const o = f * FEATURES;
    const s = Math.sin(yaw[i]);
    const c = Math.cos(yaw[i]);
    // A direction over the floor, as seen from the root: to the left, ahead.
    const left = (dx: number, dz: number) => dx * c - dz * s;
    const ahead = (dx: number, dz: number) => dx * s + dz * c;
    LOOK_AHEAD.forEach((t, k) => {
      const dx = x(i + t * fps) - x(i);
      const dz = z(i + t * fps) - z(i);
      features[o + k * 2] = left(dx, dz);
      features[o + k * 2 + 1] = ahead(dx, dz);
      const by = turned(i + t * fps) - yaw[i];
      features[o + 6 + k * 2] = Math.sin(by);
      features[o + 7 + k * 2] = Math.cos(by);
    });
    const vx = ((x(i + 1) - x(i - 1)) * fps) / 2;
    const vz = ((z(i + 1) - z(i - 1)) * fps) / 2;
    const spin = ((turned(i + 1) - turned(i - 1)) * fps) / 2;
    lib.speed.set([left(vx, vz), ahead(vx, vz), spin], f * 3);
    lib.root.set([x(i), z(i), yaw[i]], f * 3);
    balls.forEach((b, k) => lib.balls.set([b[i * 3], b[i * 3 + 1], b[i * 3 + 2]], f * 6 + k * 3));
    features.set([left(vx, vz), ahead(vx, vz), spin * SPIN_IN_LEGS], o + 12);
    FEET.forEach(({ bit }, k) => {
      const [wx, wy, wz] = world[k];
      for (let a = 0; a < 3; a++) features[o + 15 + k * 3 + a] = balls[k][i * 3 + a];
      const fx = ((wx(i + 1) - wx(i - 1)) * fps) / 2;
      const fy = ((wy(i + 1) - wy(i - 1)) * fps) / 2;
      const fz = ((wz(i + 1) - wz(i - 1)) * fps) / 2;
      features.set([left(fx, fz), fy, ahead(fx, fz)], o + 21 + k * 3);
      if (balls[k][i * 3 + 1] < lib.ballHeight + 0.02 && Math.hypot(fx, fz) < 0.55) lib.down[f] |= bit;
    });
  }
  FEET.forEach(({ bit }, k) => {
    let from = -1;
    let to = -1;
    for (let f = start + n - 1; f >= start; f--) {
      const o = f * FEATURES + 21 + k * 3;
      const over = lib.balls[f * 6 + k * 3 + 1] - lib.ballHeight;
      const speed = Math.hypot(features[o], features[o + 2]);
      // It touches down a little before it has come to rest.
      const lands = (from === f + 1 || f === start + n - 1) && ((over < 0.02 && speed < TOUCH_SPEED) || (over < HEEL_FIRST && speed < HEEL_SPEED));
      if (lib.down[f] & bit || lands) {
        if (from !== f + 1) to = f;
        from = f;
      }
      lib.stance[f * 4 + k * 2] = from;
      lib.stance[f * 4 + k * 2 + 1] = to;
    }
    // While it stands: since when.
    for (let f = start + 1; f < start + n; f++) {
      const at = f * 4 + k * 2;
      if (lib.stance[at] === f && lib.stance[at + 1] === lib.stance[at - 3]) lib.stance[at] = lib.stance[at - 4];
    }
  });
}

/** A radian of turning weighs as much as this many legs of way. */
export const SPIN_IN_LEGS = 0.35;

/** Brings every group of features to the same spread, times its weight. */
function weigh(lib: MotionLibrary): void {
  const { features, count, scale } = lib;
  // Those asked for by name do not count.
  const counted = Array.from({ length: count }, (_, f) => f).filter((f) => lib.takes[lib.takeOf[f]].tag !== 'act');
  for (const { from, to, weight } of WEIGHTS) {
    let spread = 0;
    for (let k = from; k < to; k++) {
      let mean = 0;
      for (const f of counted) mean += features[f * FEATURES + k];
      mean /= counted.length;
      let sum = 0;
      for (const f of counted) sum += (features[f * FEATURES + k] - mean) ** 2;
      spread += Math.sqrt(sum / counted.length);
    }
    scale.fill(weight / Math.max(1e-6, spread / (to - from)), from, to);
  }
  for (let f = 0; f < count; f++) for (let k = 0; k < FEATURES; k++) features[f * FEATURES + k] *= scale[k];
}

function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/** Seen in a mirror: left and right change places, everything sideways changes sign. */
export function mirrorFeatures(from: ArrayLike<number>, out: Float32Array): void {
  for (let k = 0; k < 12; k += 2) {
    out[k] = -from[k];
    out[k + 1] = from[k + 1];
  }
  out[12] = -from[12];
  out[13] = from[13];
  out[14] = -from[14];
  for (const at of [15, 21]) {
    for (const [a, b] of [[at, at + 3], [at + 3, at]]) {
      out[a] = -from[b];
      out[a + 1] = from[b + 1];
      out[a + 2] = from[b + 2];
    }
  }
}

let current: MotionLibrary | null = null;

/** The recordings, once they are loaded; until then the baked clips stand in. */
export function getMotionLibrary(): MotionLibrary | null {
  return current;
}

const RECORDINGS_URL = './models/fagatka_ruch.glb';
let loading: Promise<void> | null = null;

/** Fetches the recordings once. Without them she goes on moving by the baked clips. */
export function loadMotionLibrary(): Promise<void> {
  loading ??= (async () => {
    try {
      const res = await fetch(RECORDINGS_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setMotionLibrary(readMotionLibrary(await res.arrayBuffer()));
    } catch (err) {
      console.warn('[motionLibrary] No recorded movement:', err);
    }
  })();
  return loading;
}

export function setMotionLibrary(library: MotionLibrary | null): void {
  current = library;
}
