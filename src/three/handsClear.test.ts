import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { loadCast } from '../../scripts/godot/cast';
import { loadRecordings, perform, PLAYERS, type Leg } from './playerTestKit';

/** Her hands and forearms against her hips and thighs, on the skin itself: bones alone do not show what goes through what. */

// With every clip and option she has in the game: she stands there otherwise than in the plain recording.
await loadCast(['hologram', ...PLAYERS]);
loadRecordings();

/** So far skin is pressed in, not passed through, and so far the padded sleeve of her jacket (tiles; she is 1.54 tall). */
const PRESSED = { hand: 0.014, sleeve: 0.02 };
const WALK = 1.276;
const RUN = 2.884;
const stand = (seconds: number): Leg => ({ seconds });
const go = (way: number, speed: number, seconds: number): Leg => ({ go: way, speed, seconds });
const bend = (steer: number, speed: number): Leg => ({ steer, speed, seconds: 2 });
const bumped = (left: number) => {
  let asked = 0;
  return { get bumped() { return ++asked > 130 && asked < 134 ? { id: 'a', head: new THREE.Vector3(left, 1.42, 4) } : null; } };
};
type Options = NonNullable<Parameters<typeof perform>[2]>;
const SCENES: Array<[string, () => [Leg[], Options?]]> = [
  ['stands', () => [[stand(16)]]],
  ['puts her hands on them', () => [[stand(7.5)], { gesture: 'hands_on_hips' }]],
  ['looks around', () => [[stand(11)], { gesture: 'look_calm' }]],
  ['walks and stops', () => [[stand(0.5), go(0, WALK, 4), stand(2)]]],
  ['runs and stops', () => [[stand(0.5), go(0, RUN, 4), stand(2)]]],
  ['walks round bends', () => [[go(0, WALK, 1), bend(90, WALK), bend(-90, WALK)]]],
  ['runs round bends', () => [[go(0, RUN, 1), bend(90, RUN), bend(-90, RUN)]]],
  ['turns back at a walk', () => [[stand(0.5), go(180, WALK, 2), go(0, WALK, 2)]]],
  ['turns back at a run', () => [[go(0, RUN, 2), go(180, RUN, 2), stand(1)]]],
  ['is bumped from the left', () => [[stand(0.5), go(0, RUN, 3.5)], { around: bumped(3) }]],
  ['is bumped from the right', () => [[stand(0.5), go(0, WALK, 3.5)], { around: bumped(-3) }]],
  ['is worn out', () => [[stand(0.5), go(0, 2.04, 8)], { tired: true, around: {} }]],
  ...(['sleepy', 'wary', 'bold'] as const).map((manner): [string, () => [Leg[], Options]] => [
    `walks, ${manner}`, () => [[stand(0.5), go(0, WALK, 4), stand(1)], { manner, around: {} }],
  ]),
];

interface Part {
  at: THREE.Vector3[];
  /** Straight out of the skin. */
  out: THREE.Vector3[];
}

/** Reads the skin of her arms and of her hips and thighs, and says how deep the one is in the other (tiles). */
function skinOf(model: THREE.Object3D): () => { hand: number; sleeve: number } {
  let mesh!: THREE.SkinnedMesh;
  model.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh ??= o as THREE.SkinnedMesh;
  });
  const { position, normal, skinIndex, skinWeight } = mesh.geometry.attributes;
  const names = mesh.skeleton.bones.map((b) => b.name);
  const vertices = { body: [] as number[], hand: [] as number[], sleeve: [] as number[] };
  for (let v = 0; v < position.count; v++) {
    const weights = [0, 1, 2, 3].map((k) => skinWeight.getComponent(v, k));
    const bone = names[skinIndex.getComponent(v, weights.indexOf(Math.max(...weights)))];
    if (/^(Hip|Pelvis|Waist|Spine01|Spine02|[LR]_Thigh(Twist\d+)?)$/.test(bone)) vertices.body.push(v);
    else if (/^[LR]_Forearm/.test(bone)) vertices.sleeve.push(v);
    else if (/^[LR]_(Hand|Pinky|Ring|Mid|Index|Thumb)/.test(bone)) vertices.hand.push(v);
  }
  const few = (all: number[], most: number) => all.filter((_, i) => i % Math.ceil(all.length / most) === 0);
  const bones = mesh.skeleton.bones.map(() => new THREE.Matrix4());
  const read = (which: number[]): Part => {
    const part: Part = { at: [], out: [] };
    for (const v of which) {
      const p = new THREE.Vector3().fromBufferAttribute(position, v);
      const n = new THREE.Vector3().fromBufferAttribute(normal, v);
      const at = new THREE.Vector3();
      const out = new THREE.Vector3();
      for (let k = 0; k < 4; k++) {
        const w = skinWeight.getComponent(v, k);
        if (!w) continue;
        const m = bones[skinIndex.getComponent(v, k)];
        at.addScaledVector(p.clone().applyMatrix4(m), w);
        out.addScaledVector(n.clone().transformDirection(m), w);
      }
      part.at.push(at);
      part.out.push(out.normalize());
    }
    return part;
  };
  const wanted = { body: vertices.body, hand: few(vertices.hand, 400), sleeve: few(vertices.sleeve, 200) };
  const between = new THREE.Vector3();
  const place = new Map(wanted.body.map((v, i) => [v, i]));
  const index = mesh.geometry.index!;
  const faces: number[][] = [];
  for (let i = 0; i < index.count; i += 3) {
    const face = [0, 1, 2].map((k) => place.get(index.getX(i + k)));
    if (face.every((v) => v !== undefined)) faces.push(face as number[]);
  }
  /** How much of all round the point is skin seen from within: more than half of it, and the point is inside. */
  const inside = (p: THREE.Vector3, at: THREE.Vector3[]): boolean => {
    const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
    let round = 0;
    for (const face of faces) {
      a.subVectors(at[face[0]], p);
      b.subVectors(at[face[1]], p);
      c.subVectors(at[face[2]], p);
      const [x, y, z] = [a.length(), b.length(), c.length()];
      const size = x * y * z + a.dot(b) * z + b.dot(c) * x + c.dot(a) * y;
      round += 2 * Math.atan2(a.dot(b.cross(c)), size);
    }
    return round > 2 * Math.PI;
  };
  /** From the point to the nearest face, at most `far`. */
  const toSkin = (p: THREE.Vector3, at: THREE.Vector3[], far: number): number => {
    const triangle = new THREE.Triangle();
    const on = new THREE.Vector3();
    for (const [a, b, c] of faces) {
      if (Math.min(at[a].distanceToSquared(p), at[b].distanceToSquared(p), at[c].distanceToSquared(p)) > (far + 0.1) ** 2) continue;
      triangle.set(at[a], at[b], at[c]).closestPointToPoint(p, on);
      far = Math.min(far, on.distanceTo(p));
    }
    return far;
  };
  return () => {
    mesh.skeleton.bones.forEach((b, i) => bones[i].multiplyMatrices(b.matrixWorld, mesh.skeleton.boneInverses[i]).multiply(mesh.bindMatrix));
    const body = read(wanted.body);
    const deep = (arm: Part) => Math.max(0, ...arm.at.map((p) => {
      let near = 0.14 ** 2;
      let under = 0;
      body.at.forEach((q, i) => {
        const far = q.distanceToSquared(p);
        if (far < near + 1e-8) under = Math.max(far < near - 1e-8 ? -1 : under, -between.subVectors(p, q).dot(body.out[i]));
        near = Math.min(near, far);
      });
      // At a hem the skin faces both ways: then only what lies all round the point tells.
      return under > 0 && near > 0.005 ** 2 && inside(p, body.at) ? toSkin(p, body.at, Math.sqrt(near)) : 0;
    }));
    return { hand: deep(read(wanted.hand)), sleeve: deep(read(wanted.sleeve)) };
  };
}

for (const slot of PLAYERS) {
  for (const [what, scene] of SCENES) {
    test(`handsClear: ${slot} ${what} without a hand in her hips`, () => {
      const [legs, options] = scene();
      let skin: ReturnType<typeof skinOf> | null = null;
      let frame = 0;
      const found: Array<{ t: number; hand: number; sleeve: number }> = [];
      perform(slot, legs, { ...options, fps: 30, watch: (model, t) => {
        skin ??= skinOf(model);
        if (frame++ % 2 === 0) found.push({ t, ...skin() });
      } });
      for (const part of ['hand', 'sleeve'] as const) {
        const worst = found.reduce((a, b) => (b[part] > a[part] ? b : a));
        if (process.env.REPORT) console.log(`@@ ${slot.padEnd(17)}${what.padEnd(25)}${part.padEnd(7)}${(worst[part] * 107).toFixed(1)} cm at ${worst.t.toFixed(2)} s`);
        assert.ok(worst[part] < PRESSED[part], `${part} ${(worst[part] * 107).toFixed(1)} cm deep at ${worst.t.toFixed(2)} s`);
      }
    });
  }
}
