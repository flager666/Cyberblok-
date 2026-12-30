import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { detachGun, detachGunParts, splitGunIndices, traverseGun, type GunCut } from './shmupGun';

const CUT: GunCut = { pivotY: 0.4, pivotZ: 0, reach: 0.2, minUp: 0.05, barrelHalfWidth: 0.08 };

/** One geometry holding several boxes: [up, forward, side] centres and sizes. */
function boxes(...list: Array<[number[], number[]]>) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [at, size] of list) {
    const g = new THREE.BoxGeometry(size[0], size[1], size[2]).translate(at[0], at[1], at[2]);
    const base = pos.length / 3;
    pos.push(...(g.attributes.position.array as Float32Array));
    idx.push(...Array.from(g.index!.array, (i) => i + base));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

const vehicle = () =>
  boxes(
    [[-0.1, 0.5, 0], [0.2, 1, 0.6]], // hull
    [[0.1, 0.4, 0], [0.1, 0.3, 0.3]], // turret
    [[0.12, 0.8, 0], [0.06, 0.4, 0.06]], // barrel
    [[0.1, 0.1, 0.25], [0.05, 0.1, 0.05]] // canister on the hull's rear deck
  );

test('turret and barrel go to the gun, hull and its deck cargo stay', () => {
  const g = vehicle();
  const { gun, hull } = splitGunIndices(g.attributes.position, g.index!.array, CUT);
  assert.equal(gun.length, 2 * 36);
  assert.equal(hull.length, 2 * 36);
  assert.deepEqual([...new Set(gun)].map((i) => Math.floor(i / 24)).filter((b) => b !== 1 && b !== 2), []);
});

test('the detached gun turns about its pivot, the same way as the whole craft', () => {
  const root = new THREE.Group();
  root.add(new THREE.Mesh(vehicle(), new THREE.MeshStandardMaterial()));
  const pivot = detachGun(root, CUT);
  assert.ok(pivot);
  pivot.rotation.x = 0.5;
  root.updateMatrixWorld(true);
  const gun = pivot.children[0] as THREE.Mesh;
  const tip = new THREE.Vector3(0.12, 1, 0).applyMatrix4(gun.matrixWorld);
  assert.ok(Math.abs(Math.hypot(tip.y - 0.4, tip.z) - 0.6) < 1e-6);
  // turning the craft about its up axis (x here) by the same angle gives the same bearing
  const whole = new THREE.Vector3(0.12, 0.6, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.5);
  assert.ok(Math.abs(tip.z - whole.z) < 1e-6 && Math.abs(tip.y - 0.4 - whole.y) < 1e-6);
});

test('a model with nothing to detach is left alone', () => {
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(boxes([[-0.1, 0.5, 0], [0.2, 1, 0.6]]), new THREE.MeshStandardMaterial());
  const before = mesh.geometry;
  root.add(mesh);
  assert.equal(detachGun(root, CUT), null);
  assert.equal(mesh.geometry, before);
});

test('a gun made of named parts turns the same way, about the top (+Z) of the model', () => {
  const root = new THREE.Group();
  const frame = new THREE.Group();
  root.add(frame);
  for (const name of ['hull', 'turret', 'barrel']) {
    const part = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial());
    part.name = name;
    part.position.set(0, name === 'barrel' ? 1 : 0.4, 0.1);
    part.scale.setScalar(0.5);
    frame.add(part);
  }
  const pivot = detachGunParts(root, { nodes: ['turret', 'barrel'], pivotX: 0, pivotY: 0.4 });
  assert.ok(pivot);
  const at = (name: string) => {
    root.updateMatrixWorld(true);
    return new THREE.Vector3().setFromMatrixPosition(root.getObjectByName(name)!.matrixWorld);
  };
  assert.ok(at('barrel').distanceTo(new THREE.Vector3(0, 1, 0.1)) < 1e-6, 'nothing moves until it turns');
  pivot.rotation.x = 0.5;
  const whole = new THREE.Vector3(0, 0.6, 0.1).applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.5);
  assert.ok(at('barrel').distanceTo(whole.add(new THREE.Vector3(0, 0.4, 0))) < 1e-6);
  assert.ok(at('hull').distanceTo(new THREE.Vector3(0, 0.4, 0.1)) < 1e-6);
  assert.equal(detachGunParts(root, { nodes: ['missing'], pivotX: 0, pivotY: 0 }), null);
});

test('the gun takes the short way round', () => {
  const next = traverseGun(3, -3, 0.05);
  assert.ok(next > 3 && next < 3 + (2 * Math.PI - 6));
  assert.ok(Math.abs(traverseGun(0, 1, 10) - 1) < 1e-6);
});
