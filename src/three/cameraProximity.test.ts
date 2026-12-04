import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { collectCameraProximityTargets, renderedBounds, updateCameraProximity } from './cameraProximity';

function propAt(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2, 0.1), new THREE.MeshBasicMaterial());
  post.position.y = 1;
  g.add(post);
  // invisible interaction proxy, much larger than the visible prop
  const proxy = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial({ visible: false }));
  g.add(proxy);
  return g;
}

test('rendered bounds ignore invisible hit proxies', () => {
  const b = renderedBounds(propAt(3, 4));
  assert.ok(Math.abs(b.min.x - 2.95) < 1e-6 && Math.abs(b.max.x - 3.05) < 1e-6);
  assert.ok(Math.abs(b.max.y - 2) < 1e-6);
});

test('props the TPP camera clips into are hidden, and shown again in ISO', () => {
  const root = new THREE.Group();
  const near = propAt(1.5, 2.9);
  const far = propAt(6, 2);
  root.add(near, far);
  const targets = collectCameraProximityTargets([near, far], 0.28);
  const cam = new THREE.Vector3(1.28, 1.93, 3.0);
  assert.equal(updateCameraProximity(targets, cam, true), 1);
  assert.equal(near.visible, false);
  assert.equal(far.visible, true);
  updateCameraProximity(targets, cam, false);
  assert.equal(near.visible, true);
  cam.set(1.0, 1.9, 3.5);
  assert.equal(updateCameraProximity(targets, cam, true), 0);
  assert.equal(near.visible, true);
});
