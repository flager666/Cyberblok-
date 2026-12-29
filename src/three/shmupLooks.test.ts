import test from 'node:test';
import assert from 'node:assert/strict';
import { BUNKER_PURPLE_HUE, TANK_GREEN_HUE, HULL_SHADE, enemyLook, gradeDrawnTexels } from './shmupLooks';

test('every other turret is the square one, and stage 1 wears the second colour', () => {
  assert.deepEqual(enemyLook('turret', 4, 1), { bunker: true, lightHue: BUNKER_PURPLE_HUE });
  assert.deepEqual(enemyLook('turret', 5, 1), { bunker: false, lightHue: TANK_GREEN_HUE });
  assert.deepEqual(enemyLook('turret', 4, 2), { bunker: true, lightHue: null });
  assert.deepEqual(enemyLook('turret', 5, 3), { bunker: false, lightHue: null });
  assert.deepEqual(enemyLook('cruiser', 2, 1), { bunker: false, lightHue: null });
});

const paint = (rgb: number[], hue: number | null) => {
  const data = Uint8ClampedArray.from([...rgb, 255]);
  gradeDrawnTexels(data, hue);
  return [...data];
};

test('red lights take the new hue at the same brightness, or stay as drawn', () => {
  assert.deepEqual(paint([240, 40, 40], 120), [40, 240, 40, 255]);
  assert.deepEqual(paint([240, 40, 40], 270), [140, 40, 240, 255]);
  assert.deepEqual(paint([240, 40, 40], null), [240, 40, 40, 255]);
  const [r, g, b] = paint([230, 90, 50], TANK_GREEN_HUE);
  assert.ok(g === 230 && r < g && b === 50);
});

test('green lights are kept, never repainted', () => {
  assert.deepEqual(paint([40, 230, 80], null), [40, 230, 80, 255]);
  assert.deepEqual(paint([40, 230, 80], 285), [40, 230, 80, 255]);
});

test('hull paint, rust, hazard yellow and dark reds only get darker', () => {
  for (const rgb of [[110, 120, 80], [140, 90, 70], [220, 180, 40], [80, 10, 10], [128, 128, 128]]) {
    paint(rgb, 120)
      .slice(0, 3)
      .forEach((v, k) => assert.ok(Math.abs(v - rgb[k] * HULL_SHADE) <= 1));
  }
});
