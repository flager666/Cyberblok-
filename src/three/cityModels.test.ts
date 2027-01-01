import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isTileWalkable, MAPS } from '../game/maps';
import { STREET_ROUTES } from '../game/pedestrians';
import { CITY_MODEL_SLOTS, CITY_MODELS, METRO, METRO_SHAFT, STORE, type CityModel, type CityPlace } from './cityModels';

/** Node transforms and accessor corners of a GLB, no textures and no decoder needed. */
function glb(slot: CityModel): { lo: number[]; hi: number[]; tris: number; bytes: number } {
  const file = readFileSync(new URL(`../../public/models/${slot}.glb`, import.meta.url));
  const json = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  let tris = 0;
  for (const node of json.nodes) {
    if (node.mesh === undefined) continue;
    const s = node.scale ?? [1, 1, 1];
    const t = node.translation ?? [0, 0, 0];
    for (const p of json.meshes[node.mesh].primitives) {
      const a = json.accessors[p.attributes.POSITION];
      const unit = !a.normalized ? 1 : a.componentType === 5122 ? 32767 : a.componentType === 5123 ? 65535 : 127;
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], (a.min[i] / unit) * s[i] + t[i]);
        hi[i] = Math.max(hi[i], (a.max[i] / unit) * s[i] + t[i]);
      }
      tris += json.accessors[p.indices].count / 3;
    }
  }
  return { lo, hi, tris, bytes: file.length };
}

test('the files are there, light, and as large as the code takes them to be', () => {
  for (const slot of CITY_MODEL_SLOTS) {
    const file = glb(slot);
    assert.ok(file.tris <= 25000, `${slot}: ${file.tris} triangles`);
    assert.ok(file.bytes < 1.5e6, `${slot}: ${file.bytes} bytes`);
    for (let i = 0; i < 3; i++) {
      assert.ok(Math.abs(file.lo[i] - CITY_MODELS[slot].lo[i]) < 0.01, `${slot} starts at ${file.lo}`);
      assert.ok(Math.abs(file.hi[i] - CITY_MODELS[slot].hi[i]) < 0.01, `${slot} ends at ${file.hi}`);
    }
  }
});

test('the shop and the metro stand beyond where anybody walks', () => {
  const rect = (slot: CityModel, at: CityPlace) => {
    const { lo, hi } = CITY_MODELS[slot];
    return { x0: at.x + lo[0] * at.scale, x1: at.x + hi[0] * at.scale, z0: at.z + lo[2] * at.scale, z1: at.z + hi[2] * at.scale };
  };
  const all = [rect('store_247', STORE), rect('metro_entrance', METRO), METRO_SHAFT];
  for (const r of all) {
    for (let y = 0; y < MAPS.street.rows; y++) {
      for (let x = 0; x < MAPS.street.cols; x++) {
        if (isTileWalkable(MAPS.street, x, y, 1, {})) assert.ok(x >= r.x1 || x + 1 <= r.x0 || y >= r.z1 || y + 1 <= r.z0, `over tile ${x}, ${y}`);
      }
    }
    for (const route of STREET_ROUTES) for (const p of route) assert.ok(p.x < r.x0 || p.x > r.x1 || p.z < r.z0 - 0.28, `in the way at ${p.x}, ${p.z}`);
  }
  assert.ok(all[0].x1 < all[1].x0, 'the shop and the metro do not touch');
});

test('the signs keep to their wall', () => {
  for (const slot of ['signs_block', 'signs_alley'] as const) assert.ok(CITY_MODELS[slot].hi[2] < 1.7);
  assert.ok(CITY_MODELS.signs_block.lo[1] > 1.75);
});
