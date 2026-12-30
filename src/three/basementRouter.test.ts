import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import * as THREE from 'three';
import { createInitialState } from '../game/rules';
import { MAPS } from '../game/maps';
import { clearCustomGlbSlot, registerCustomGlbFromBuffer } from './customGlbRegistry';
import { buildPropModel } from './models';
import { modelBuffer } from './playerTestKit';
import type { TextureBank } from './textures';

const options = { scale: 1, rotationYDeg: -90, applyCelShading: false, lockRootMotion: true, animationMode: 'paused' as const };
const load = () => registerCustomGlbFromBuffer('old_router', 't', 'old_router.glb', modelBuffer('old_router.glb'), options);

before(async () => {
  (globalThis as { self?: unknown }).self ??= globalThis;
  await load();
});

function cabinet(routerFixed: boolean) {
  const obj = MAPS.basement.interactables.find((o) => o.id === 'basement_router')!;
  const { group, animatedParts } = buildPropModel(obj, {} as TextureBank, 1, { ...createInitialState(true).flags, routerFixed });
  group.updateMatrixWorld(true);
  const cables: THREE.Mesh<THREE.TubeGeometry>[] = [];
  group.traverse((o) => {
    if ((o as THREE.Mesh).geometry instanceof THREE.TubeGeometry) cables.push(o as THREE.Mesh<THREE.TubeGeometry>);
  });
  return { group, cables, lamp: (animatedParts!.beaconMesh!.material as THREE.MeshStandardMaterial).color.getHex(), rotors: animatedParts!.rotors! };
}

test('The router cabinet keeps its cables, fan and a lamp that turns green once it is mended', () => {
  const broken = cabinet(false);
  const mended = cabinet(true);
  for (const c of [broken, mended]) {
    assert.equal(c.cables.length, 7);
    assert.equal(c.rotors.length, 1);
  }
  assert.equal(broken.lamp, 0xef4444);
  assert.equal(mended.lamp, 0x10b981);
});

test('The router stands inside the cabinet and every cable starts at its front', () => {
  const { group, cables } = cabinet(false);
  const router = group.getObjectByName('CustomGLB_Instance_old_router')!;
  const box = new THREE.Box3().setFromObject(router);
  assert.ok(box.min.x > -0.4 && box.max.x < 0.4 && box.min.z > -0.25 && box.max.z < 0.29 && box.max.y < 1.54);
  for (const cable of cables) {
    const plug = cable.geometry.parameters.path.getPoint(0);
    assert.ok(plug.x > box.min.x && plug.x < box.max.x, 'within its width');
    assert.ok(Math.abs(plug.z - box.max.z) < 0.03, `on its front: ${plug.z} vs ${box.max.z}`);
  }
});

test('Without the model a plain router stands in', async () => {
  clearCustomGlbSlot('old_router');
  assert.equal(cabinet(false).cables.length, 7);
  await load();
});
