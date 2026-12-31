/**
 * Stands in for `src/three/playerTestKit.ts` in the old game's motion tests (see motion-test.mjs):
 * the same tests with the same limits, but `perform` hands them what Fagatka does in Godot.
 *   MOTION=record  runs the old game, writes down what was asked for and what she did
 *   MOTION=check   answers with the tracks Godot made of the same requests
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { getMotionLibrary } from '../../src/three/motionLibrary';
import * as kit from '../../src/three/playerTestKit';
import { loadCast } from './cast';

export * from '../../src/three/playerTestKit';

const dir = process.env.MOTION_DIR!;
const names = readFileSync(`${dir}/takes.json`, { encoding: 'utf8', flag: 'a+' });
const takes: string[] = names ? JSON.parse(names) : [];
const MODES = ['stand', 'move', 'turn', 'pivot'] as const;
const LOCO = ['yaw', 'yawRate', 'speed', 'slideX', 'slideZ', 'vx', 'vz', 'turnTotal', 'turnDone', 'turnTime', 'turnSpeed'] as const;
const JOINTS = ['head', 'hips', 'leftHand', 'rightHand', 'leftFoot', 'rightFoot', 'leftKnee', 'rightKnee'];
/** Numbers for each frame, in the order `write` has them. */
export const WIDTH = 74;

// She looks round when she feels like it: here always after the same time. (three.js names its things by chance too.)
const chance = Math.random;
let looks = 0.5;
Math.random = () => (new Error().stack!.includes('generateUUID') ? chance() : looks);

/** The clips she has in the game; the old tests make do with fewer. */
export async function loadPlayers(): Promise<void> {
  await loadCast(['hologram', 'player', 'player_underwear']);
}

type Options = NonNullable<Parameters<typeof kit.perform>[2]>;

/** Walls in these tests run across her way: how far she gets, and where the wall itself is. */
function describe(around: Options['around']) {
  if (!around) return null;
  const { walkable, probe, people, rain, busy } = around;
  let end: number | null = null;
  if (walkable && !walkable(0, 50)) {
    let [free, shut] = [0, 50];
    for (let i = 0; i < 60; i++) {
      const mid = (free + shut) / 2;
      if (walkable(0, mid)) free = mid;
      else shut = mid;
    }
    end = shut;
  }
  const wall = probe?.(new THREE.Vector3(0, 1, 2.72), new THREE.Vector3(0, 0, 1), 5);
  return { end, wall: wall?.z ?? null, people: (people ?? []).map((p) => ({ id: p.id, head: p.head.toArray() })), rain: !!rain, busy: !!busy };
}

function write(track: kit.Moment[]): Buffer {
  const out = new Float64Array(track.length * WIDTH);
  track.forEach((m, f) => {
    const { hand, brace } = m;
    const row = [
      m.t, m.x, m.z, MODES.indexOf(m.loco.mode), ...LOCO.map((k) => m.loco[k]), m.speed,
      ...m.toes.flatMap((t) => [...t.p.toArray(), t.height]), ...m.feet, ...m.kneeWay, ...m.under.flatMap((u) => [u.left, u.ahead]), ...m.knees,
      ...JOINTS.flatMap((j) => m.joints[j].toArray()), m.head, m.chest, +m.stepped, takes.indexOf(m.playing), +m.used,
      hand ? 1 : 0, hand?.off ?? 0, hand?.weight ?? 0, hand?.elbow ?? 0,
      brace.length, ...[0, 1].flatMap((i) => (brace[i] ? [brace[i].off, brace[i].weight, brace[i].elbow] : [0, 0, 0])),
    ];
    if (row.length !== WIDTH) throw new Error(`${row.length} numbers`);
    out.set(row, f * WIDTH);
  });
  return Buffer.from(out.buffer);
}

function read(file: string): kit.Moment[] {
  const bytes = readFileSync(file);
  const all = new Float64Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  return Array.from({ length: all.length / WIDTH }, (_, f) => {
    let i = f * WIDTH;
    const next = () => all[i++];
    const v = () => new THREE.Vector3(next(), next(), next());
    const pair = <T,>(one: () => T) => [one(), one()];
    const t = next(), x = next(), z = next(), mode = MODES[next()];
    const loco = { mode, ...Object.fromEntries(LOCO.map((k) => [k, next()])) } as kit.Moment['loco'];
    const speed = next();
    const toes = pair(() => ({ p: v(), height: next() }));
    const feet = pair(next), kneeWay = pair(next), under = pair(() => ({ left: next(), ahead: next() })), knees = pair(next);
    const joints = Object.fromEntries(JOINTS.map((j) => [j, v()]));
    const head = next(), chest = next(), stepped = next() === 1, playing = takes[next()] ?? '', used = next() === 1;
    const holds = () => ({ off: next(), weight: next(), elbow: next() });
    const has = next(), hand = holds(), count = next(), brace = pair(holds).slice(0, count);
    return { t, x, z, loco, speed, toes, feet, kneeWay, under, knees, joints, head, chest, stepped, playing, used, hand: has ? hand : null, brace };
  });
}

export const perform: typeof kit.perform = (slot, legs, options = {}) => {
  if (options.figurine) return kit.perform(slot, legs, options);
  const { fps = 60, look = null, busy = false, tired = false, manner = 'free', around = null } = options;
  const uses = legs.map(({ use, ...leg }) => (use ? { ...leg, use: { ...use, motion: [use.motion.grip, use.motion.height, use.motion.onTop ?? false] } } : leg));
  // The tests of how she stands were made without that
  looks = legs.some((leg) => !leg.speed && leg.seconds > 25) ? 1e6 : 0.5;
  const asked = JSON.stringify({ slot, legs: uses, fps, look, looks, busy, tired, manner, around: describe(around), clips: !getMotionLibrary() });
  const file = `${dir}/${createHash('sha1').update(asked).digest('hex').slice(0, 16)}`;
  if (process.env.MOTION === 'check') return read(`${file}.new`);
  const track = kit.perform(slot, legs, options);
  if (!existsSync(`${file}.json`)) {
    writeFileSync(`${file}.old`, write(track));
    writeFileSync(`${file}.json`, asked);
  }
  return track;
};
