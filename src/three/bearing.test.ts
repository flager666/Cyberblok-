import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { loadCast } from '../../scripts/godot/cast';
import { DEG, loadRecordings, perform, PLAYERS, poser, type Leg } from './playerTestKit';

/** How she bears herself: upright when she stands, and with room between her arms and her body when she walks. */

await loadCast(['hologram', ...PLAYERS]);
loadRecordings();

const WALK = 1.276;
/** Centimetres to a tile. */
const CM = 107;
const UP = new THREE.Vector3(0, 1, 0);

interface Bearing {
  t: number;
  /** The pelvis out of level, in any direction (degrees). */
  askew: number;
  /** The hips to the side of the middle of her feet (cm). */
  aside: number;
  /** Outwards from the body (degrees): upper arms and forearms. */
  upper: number[];
  fore: number[];
  /** The wrists to the side of her middle (cm). */
  wrist: number[];
}

function bearings(slot: (typeof PLAYERS)[number], legs: Leg[], options: Parameters<typeof perform>[2] = {}): Bearing[] {
  const found: Bearing[] = [];
  const { rig } = poser(slot);
  const level = rig.hips.getWorldQuaternion(new THREE.Quaternion()).invert();
  const names = {
    hips: rig.hips.name,
    sides: [rig.left, rig.right].map((s) => [s.thigh, s.foot, s.upperarm, s.forearm, s.hand].map((b) => b.name)),
  };
  perform(slot, legs, { ...options, fps: 30, watch: (shown, t) => {
    const bones = new Map<string, THREE.Object3D>();
    shown.traverse((o) => void bones.set(o.name, o));
    const at = (name: string) => new THREE.Vector3().setFromMatrixPosition(bones.get(name)!.matrixWorld);
    const [left, right] = names.sides.map((side) => side.map(at));
    const across = left[0].clone().sub(right[0]).setY(0).normalize();
    const hips = left[0].clone().add(right[0]).multiplyScalar(0.5);
    const feet = left[1].clone().add(right[1]).multiplyScalar(0.5);
    const out = (from: THREE.Vector3, to: THREE.Vector3, side: number) => {
      const way = to.clone().sub(from).normalize();
      return Math.asin(way.dot(across) * side) * DEG;
    };
    const turned = bones.get(names.hips)!.getWorldQuaternion(new THREE.Quaternion()).multiply(level);
    found.push({
      t,
      askew: UP.clone().applyQuaternion(turned).angleTo(UP) * DEG,
      aside: Math.abs(hips.clone().sub(feet).dot(across)) * CM,
      upper: [left, right].map((s, i) => out(s[2], s[3], i ? -1 : 1)),
      fore: [left, right].map((s, i) => out(s[3], s[4], i ? -1 : 1)),
      wrist: [left, right].map((s, i) => s[4].clone().sub(hips).dot(across) * (i ? -1 : 1) * CM),
    });
  } });
  return found;
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];
const range = (values: number[]) => [Math.min(...values), median(values), Math.max(...values)] as const;
const told = (what: string, values: number[]) => {
  const [least, middle, most] = range(values);
  if (process.env.REPORT) console.log(`@@ ${what.padEnd(44)}${least.toFixed(1)} … ${middle.toFixed(1)} … ${most.toFixed(1)}`);
  return { least, middle, most };
};

for (const slot of PLAYERS) {
  test(`bearing: ${slot} stands upright, her arms hanging free`, () => {
    // Long enough to move her weight over, too short for her to do something with her hands.
    const found = bearings(slot, [{ seconds: 13.5 }]);
    const askew = told(`${slot} stands: pelvis`, found.map((f) => f.askew));
    const aside = told(`${slot} stands: hips aside`, found.map((f) => f.aside));
    assert.ok(askew.most <= 5, `the pelvis is ${askew.most.toFixed(1)}° askew`);
    assert.ok(aside.most <= 5, `the hips are ${aside.most.toFixed(1)} cm aside`);
    for (const i of [0, 1]) {
      const upper = told(`${slot} stands: upper arm ${i}`, found.map((f) => f.upper[i]));
      assert.ok(upper.least >= 10 && upper.most <= 20, `an upper arm ${upper.least.toFixed(1)}–${upper.most.toFixed(1)}° out`);
    }
  });

  test(`bearing: ${slot} keeps her arms off her body at a walk`, () => {
    const found = bearings(slot, [{ seconds: 0.4 }, { go: 0, speed: WALK, seconds: 7 }]).filter((f) => f.t > 1.4);
    for (const i of [0, 1]) {
      const upper = told(`${slot} walks: upper arm ${i}`, found.map((f) => f.upper[i]));
      const fore = told(`${slot} walks: forearm ${i}`, found.map((f) => f.fore[i]));
      told(`${slot} walks: wrist ${i}`, found.map((f) => f.wrist[i]));
      assert.ok(upper.least >= 10, `an upper arm only ${upper.least.toFixed(1)}° out`);
      assert.ok(upper.middle >= 15 && upper.middle <= 22, `an upper arm ${upper.middle.toFixed(1)}° out on the whole`);
      assert.ok(fore.least >= -15, `a forearm ${(-fore.least).toFixed(1)}° across her`);
    }
  });

  test(`bearing: ${slot} puts her hands on her hips after a while and takes them off as soon as she walks`, () => {
    // The gesture is drawn by chance: 20 s on, the second of the two. (Not one number over and over: three.js draws its ids here too.)
    const chance = Math.random;
    Math.random = () => 0.6 + 0.01 * chance();
    try {
      const found = bearings(slot, [{ seconds: 24 }, { go: 0, speed: WALK, seconds: 2 }]);
      const resting = found.filter((f) => f.t > 23 && f.t < 23.9);
      assert.ok(Math.min(...resting.flatMap((f) => f.upper)) > 35, 'her hands are on her hips');
      const askew = told(`${slot} hands on her hips: pelvis`, resting.map((f) => f.askew));
      assert.ok(askew.most <= 5, `the pelvis is ${askew.most.toFixed(1)}° askew`);
      const after = told(`${slot} walks off: upper arms`, found.filter((f) => f.t > 24.8).flatMap((f) => f.upper));
      assert.ok(after.most < 30, `an upper arm still ${after.most.toFixed(1)}° out`);
    } finally {
      Math.random = chance;
    }
  });
}
