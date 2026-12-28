import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { modelBuffer } from '../../src/three/playerTestKit';
import { resolveHumanoidRig } from '../../src/three/proceduralGait';
import { readActor, type Actor } from './actors';
import { loop } from './loop';
import { readSkeleton, retarget, type Skeleton, type Take } from './retarget';
import { ACTORS, TAKES } from './takes';

/**
 * Puts the recordings listed in takes.ts on Fagatka's skeleton and writes them as one GLB with a
 * clip per take (public/models/fagatka_ruch.glb): the skeleton without a body, the way across the
 * floor on its root node. The game reads it in src/three/motionLibrary.ts; Godot and Unity open it
 * as any other animation file.
 *
 *   npx tsx scripts/mocap/build.ts <CMU data directory> [out.glb]
 *
 * The recordings themselves are not in the repository, see docs/ruch/zrodla.md.
 */

const FPS = 30;

/** Only the frames between two moments of a recording. */
function cut(actor: Actor, from = 0, to = Infinity): Actor {
  return { ...actor, frames: actor.frames.slice(Math.round(from * actor.fps), Math.min(actor.frames.length, Math.round(to * actor.fps) + 1)) };
}

async function main() {
  const [cmu, out = 'public/models/fagatka_ruch.glb'] = process.argv.slice(2);
  if (!cmu) throw new Error('usage: build.ts <CMU data directory> [out.glb]');
  (globalThis as { self?: unknown }).self ??= globalThis;
  const gltf = await new GLTFLoader().parseAsync(modelBuffer('fagatka.glb'), '');
  const rig = resolveHumanoidRig(gltf.scene);
  if (!rig) throw new Error('fagatka.glb has no humanoid skeleton');
  const sk = readSkeleton(gltf.scene, rig);

  const takes = TAKES.map((source) => {
    const text = readFileSync(join(cmu, ACTORS[source.actor].path(source.file)), 'utf8');
    const pace = source.pace ?? 1;
    const from = (source.from ?? 0) / pace;
    const to = (source.to ?? Infinity) / pace;
    // A second more on both sides where there is one: smoothing needs what comes before and after.
    const spare = Math.min(1, from);
    const take = retarget(cut(readActor(text, source.actor, FPS, pace), from - spare, to + 1), sk, source.style);
    const first = Math.round(spare * FPS);
    const last = Math.min(take.root.length, first + Math.round((to - from) * FPS) + 1);
    const part = slice(take, first, last);
    return { source, ...(source.loop ? loop(part, sk) : { take: part }) };
  });
  const glb = write(gltf.scene, rig.hips, sk, takes);
  writeFileSync(out, glb);
  const frames = takes.reduce((a, t) => a + t.take.root.length, 0);
  console.log(`${out}: ${takes.length} takes, ${(frames / FPS).toFixed(0)} s, ${(glb.length / 1e6).toFixed(2)} MB`);
}

function slice(t: Take, a: number, b: number): Take {
  return { fps: t.fps, root: t.root.slice(a, b), hips: t.hips.slice(a, b), turns: t.turns.slice(a, b), down: t.down.slice(a, b) };
}

type Named = { source: (typeof TAKES)[number]; take: Take; stride?: number };

function write(scene: THREE.Object3D, hips: THREE.Object3D, sk: Skeleton, takes: Named[]): Buffer {
  // Every node from the root of the skeleton down to the bones that move.
  const moved = new Map(sk.names.map((n, i) => [scene.getObjectByName(n)!, i]));
  let top: THREE.Object3D = hips;
  while (top.parent && top.parent !== scene) top = top.parent;
  const kept = new Set<THREE.Object3D>();
  for (const b of moved.keys()) for (let o: THREE.Object3D | null = b; o && o !== scene; o = o.parent) kept.add(o);
  const list: THREE.Object3D[] = [];
  top.traverse((o) => kept.has(o) && list.push(o));
  const nodes = list.map((o) => {
    const children = o.children.filter((c) => kept.has(c)).map((c) => list.indexOf(c));
    return {
      name: o.name, translation: o.position.toArray(), rotation: o.quaternion.toArray(), scale: o.scale.toArray(),
      ...(children.length ? { children } : {}),
    };
  });

  const chunks: Buffer[] = [];
  let size = 0;
  const accessors: object[] = [];
  const views: object[] = [];
  const push = (data: Float32Array | Int16Array, type: 'SCALAR' | 'VEC3' | 'VEC4', extra: object = {}) => {
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    const width = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type];
    views.push({ buffer: 0, byteOffset: size, byteLength: bytes.length });
    chunks.push(bytes);
    size += bytes.length;
    accessors.push({
      bufferView: views.length - 1, componentType: data instanceof Int16Array ? 5122 : 5126,
      ...(data instanceof Int16Array ? { normalized: true } : {}), count: data.length / width, type, ...extra,
    });
    return accessors.length - 1;
  };

  // One time line for all: a take uses as much of it as it is long.
  const longest = Math.max(...takes.map((t) => t.take.root.length));
  push(Float32Array.from({ length: longest }, (_, i) => i / FPS), 'SCALAR', { min: [0], max: [(longest - 1) / FPS] });
  const timeOf = new Map<number, number>([[longest, 0]]);
  const time = (count: number) => {
    let a = timeOf.get(count);
    if (a === undefined) {
      a = accessors.push({ bufferView: 0, componentType: 5126, count, type: 'SCALAR', min: [0], max: [(count - 1) / FPS] }) - 1;
      timeOf.set(count, a);
    }
    return a;
  };

  scene.updateMatrixWorld(true);
  const world = (o: THREE.Object3D) => o.getWorldQuaternion(new THREE.Quaternion());
  const hipsInv = new THREE.Matrix4().copy(hips.parent!.matrixWorld).invert();
  const animations = takes.map(({ source, take, stride }) => {
    const n = take.root.length;
    const input = time(n);
    const samplers: object[] = [];
    const channels: object[] = [];
    const add = (node: number, path: string, output: number) => {
      samplers.push({ input, output, interpolation: 'LINEAR' });
      channels.push({ sampler: samplers.length - 1, target: { node, path } });
    };
    const start = take.root[0];
    const way = new Float32Array(n * 3);
    const heading = new Int16Array(n * 4);
    take.root.forEach((r, i) => {
      way.set([r.x - start.x, 0, r.z - start.z], i * 3);
      heading.set([0, Math.round(Math.sin(r.yaw / 2) * 32767), 0, Math.round(Math.cos(r.yaw / 2) * 32767)], i * 4);
    });
    add(0, 'translation', push(way, 'VEC3'));
    add(0, 'rotation', push(heading, 'VEC4'));
    const at = new Float32Array(n * 3);
    take.hips.forEach((h, i) => at.set(h.clone().applyMatrix4(hipsInv).toArray(), i * 3));
    add(list.indexOf(hips), 'translation', push(at, 'VEC3'));
    const q = new THREE.Quaternion();
    for (const [bone, b] of moved) {
      const parent = world(bone.parent!);
      const rest = world(bone);
      const values = new Int16Array(n * 4);
      const last = new THREE.Quaternion();
      take.turns.forEach((turns, i) => {
        // local = (parent's turn · parent's rest)⁻¹ · (own turn · own rest)
        q.copy(parent);
        if (sk.parent[b] >= 0) q.premultiply(turns[sk.parent[b]]);
        q.invert().multiply(turns[b]).multiply(rest).normalize();
        if (i > 0 && q.dot(last) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        last.copy(q);
        values.set([q.x, q.y, q.z, q.w].map((v) => Math.round(v * 32767)), i * 4);
      });
      add(list.indexOf(bone), 'rotation', push(values, 'VEC4'));
    }
    return {
      name: source.name, samplers, channels,
      extras: { tag: source.tag, source: `${source.actor}:${source.file}`, ...(stride ? { stride } : {}) },
    };
  });

  const json = Buffer.from(JSON.stringify({
    asset: { version: '2.0', generator: 'scripts/mocap/build.ts' },
    scene: 0, scenes: [{ nodes: [0] }], nodes, animations, accessors, bufferViews: views, buffers: [{ byteLength: size }],
  }));
  const pad = (b: Buffer, fill: number) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]);
  const jsonChunk = pad(json, 0x20);
  const bin = pad(Buffer.concat(chunks), 0);
  const head = Buffer.alloc(20);
  head.write('glTF', 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + jsonChunk.length + bin.length, 8);
  head.writeUInt32LE(jsonChunk.length, 12);
  head.write('JSON', 16);
  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(bin.length, 0);
  binHead.write('BIN\0', 4);
  return Buffer.concat([head, jsonChunk, binHead, bin]);
}

await main();
