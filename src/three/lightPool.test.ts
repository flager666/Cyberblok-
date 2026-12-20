import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  LIGHT_POOL_FADE_SECONDS,
  PointLightPool,
  rankLightSources,
  stepPoolSlots,
  type LightSourceSample,
  type PoolSlotState,
} from './lightPool';

const src = (key: number, x: number, intensity = 2, distance = 8): LightSourceSample => ({
  key,
  x,
  y: 2,
  z: 0,
  intensity,
  distance,
});
const focus = { x: 0, y: 0.5, z: 0 };

test('ranking prefers strong and near sources and never exceeds the pool', () => {
  const sources = [src(1, 20), src(2, 1), src(3, 3), src(4, 2, 6), src(5, 0, 0)];
  const picked = rankLightSources(sources, focus, 3, new Set());
  assert.deepEqual(picked, [4, 2, 3]);
  assert.equal(rankLightSources(sources, focus, 10, new Set()).length, 4, 'dark source is skipped');
});

test('hysteresis keeps a shown light that is only slightly weaker', () => {
  const sources = [src(1, 3.0), src(2, 2.9)];
  assert.deepEqual(rankLightSources(sources, focus, 1, new Set()), [2]);
  assert.deepEqual(rankLightSources(sources, focus, 1, new Set([1])), [1]);
});

test('slots fade in, hand over and fade out without exceeding the pool', () => {
  const slots: PoolSlotState[] = [
    { key: null, fade: 0 },
    { key: null, fade: 0 },
  ];
  stepPoolSlots(slots, [1, 2], 0.05);
  assert.deepEqual(slots.map((s) => s.key), [1, 2]);
  for (let i = 0; i < 20; i++) stepPoolSlots(slots, [1, 2], 0.05);
  assert.ok(slots.every((s) => s.fade === 1));
  // source 3 replaces 2: it waits until 2 has faded out and freed its slot
  stepPoolSlots(slots, [1, 3], 0.05);
  assert.deepEqual(slots.map((s) => s.key), [1, 2]);
  for (let t = 0; t < LIGHT_POOL_FADE_SECONDS + 0.1; t += 0.05) stepPoolSlots(slots, [1, 3], 0.05);
  assert.deepEqual(slots.map((s) => s.key).sort(), [1, 3]);
  for (let i = 0; i < 20; i++) stepPoolSlots(slots, [1, 3], 0.05);
  assert.ok(slots.every((s) => s.fade === 1));
});

test('pool hides scene lights, keeps a constant light count and mirrors the best sources', () => {
  const scene = new THREE.Scene();
  const pool = new PointLightPool(2);
  scene.add(pool.group);
  const room = new THREE.Group();
  const near = new THREE.PointLight(0xff0000, 3, 6, 2);
  near.position.set(1, 2, 0);
  const far = new THREE.PointLight(0x00ff00, 3, 6, 2);
  far.position.set(30, 2, 0);
  const mid = new THREE.PointLight(0x0000ff, 3, 6, 2);
  mid.position.set(4, 2, 0);
  const hiddenParent = new THREE.Group();
  hiddenParent.visible = false;
  const hidden = new THREE.PointLight(0xffffff, 50, 6, 2);
  hidden.position.set(0, 2, 0);
  hiddenParent.add(hidden);
  room.add(near, far, mid, hiddenParent);
  scene.add(room);
  scene.updateMatrixWorld(true);

  const f = new THREE.Vector3(0, 0.5, 0);
  pool.setSources([room], f);
  assert.ok([near, far, mid, hidden].every((l) => !l.visible), 'scene lights are hidden from the renderer');
  pool.update(0.016, f);
  let visibleLights = 0;
  scene.traverseVisible((o) => {
    if ((o as THREE.PointLight).isPointLight) visibleLights++;
  });
  assert.equal(visibleLights, 2, 'renderer sees exactly the pool');
  const pooled = pool.group.children as THREE.PointLight[];
  assert.deepEqual(
    pooled.map((l) => l.color.getHex()).sort(),
    [0x0000ff, 0xff0000].sort(),
    'the two nearest visible sources'
  );
  near.intensity = 1.5; // flicker
  pool.update(0.016, f);
  assert.equal(pooled.find((l) => l.color.getHex() === 0xff0000)?.intensity, 1.5);
  pool.dispose();
});
