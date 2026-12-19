import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUND_UNIT_SCROLL_FACTOR } from '../game/cyberspaceEngine';
import {
  DECK_RIDGE_TOP_Y,
  groundUnitTransform,
  projectAlongCameraRay,
  SHADOW_PLANE_Y,
  shadowOffset,
} from './shmupGround';

// The shooter's camera rest pose and play plane (Cyberspace3DViewport.tsx)
const CAM = { x: 0, y: 27.5, z: 7.6 };
const PLANE_Y = 0.35;
const F = GROUND_UNIT_SCROLL_FACTOR;
const close = (a: number, b: number, eps = 1e-9) => Math.abs(a - b) < eps;

test('A ground unit is drawn on the camera ray through its hitbox, at the same on-screen size', () => {
  for (const [px, pz] of [[0, 0], [-7.5, -9], [6.2, 8.4]]) {
    const g = groundUnitTransform(px, pz, CAM, PLANE_Y, F);
    // collinear: the hitbox point and the drawn point sit on one ray from the camera
    const d1 = { x: px - CAM.x, y: PLANE_Y - CAM.y, z: pz - CAM.z };
    const d2 = { x: g.x - CAM.x, y: g.y - CAM.y, z: g.z - CAM.z };
    const cross = [d1.y * d2.z - d1.z * d2.y, d1.z * d2.x - d1.x * d2.z, d1.x * d2.y - d1.y * d2.x];
    assert.ok(cross.every((c) => close(c, 0, 1e-9)), `collinear for ${px},${pz}`);
    assert.ok(g.y < PLANE_Y - 3, 'drawn well below the play plane');
    assert.ok(close(g.scale * F, 1), 'scaled by its extra distance from the camera');
  }
});

test('Moving d * factor in the play plane moves the drawn unit d: it stands still on the deck', () => {
  const d = 1.7;
  const a = groundUnitTransform(2, -3, CAM, PLANE_Y, F);
  const b = groundUnitTransform(2, -3 + d * F, CAM, PLANE_Y, F);
  assert.ok(close(b.z - a.z, d));
  assert.ok(close(b.x - a.x, 0));
});

test('A tank about 1.42 units tall clears the deck ridges and sits on top of its shadow', () => {
  const g = groundUnitTransform(0, 0, CAM, PLANE_Y, F);
  const bottom = g.y - (1.42 * g.scale) / 2;
  assert.ok(bottom > DECK_RIDGE_TOP_Y, `bottom ${bottom}`);
  assert.ok(SHADOW_PLANE_Y > DECK_RIDGE_TOP_Y, 'shadows lie over the ridges too');
  assert.ok(bottom > SHADOW_PLANE_Y, 'the tank is not cut by its own shadow');
});

test('Shadows fall away from the key light and grow with height', () => {
  const light = { x: 12, y: 26, z: 10 };
  const low = shadowOffset(light, 1, 0.55);
  const high = shadowOffset(light, 4.5, 0.55);
  assert.ok(low.x < 0 && low.z < 0, 'light at +x,+z throws the shadow to -x,-z');
  assert.ok(close(high.x / low.x, 4.5) && close(high.z / low.z, 4.5));
});

test('A shadow projected along the camera ray keeps its craft-relative offset on screen', () => {
  // Same ray: projecting the play-plane point down to the shadow plane and back gives it again
  for (const [x, z] of [[-6, -10], [0, 0], [7, 9]]) {
    const sp = projectAlongCameraRay(x, PLANE_Y, z, CAM, SHADOW_PLANE_Y);
    const back = projectAlongCameraRay(sp.x, SHADOW_PLANE_Y, sp.z, CAM, PLANE_Y);
    assert.ok(close(back.x, x) && close(back.z, z));
    assert.ok(close(sp.scale * back.scale, 1));
    assert.ok(sp.scale > 1, 'farther from the camera, so drawn larger to keep its size');
  }
  // groundUnitTransform is the same projection, to the depth set by the scroll factor
  const g = groundUnitTransform(3, -4, CAM, PLANE_Y, F);
  const r = projectAlongCameraRay(3, PLANE_Y, -4, CAM, g.y);
  assert.ok(close(r.x, g.x) && close(r.z, g.z) && close(r.scale, g.scale));
});
