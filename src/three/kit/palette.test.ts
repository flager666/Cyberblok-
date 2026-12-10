import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ACT12_LOCATIONS,
  BLOOM,
  NEON,
  NEON_SIGN_EMISSIVE,
  WARM_BULB,
  getLocationLook,
} from './palette';

const PALETTE = new Set<number>([...Object.values(NEON), WARM_BULB]);
const OUTDOOR = new Set(['street', 'alley']);

test('every Act I–II location has a look in both acts', () => {
  for (const id of ACT12_LOCATIONS) {
    for (const act of [1, 2] as const) {
      const look = getLocationLook(id, act, {});
      assert.ok(look.tubes.length > 0, `${id}: tubes`);
      assert.ok(look.fogDensity > 0 && look.fogDensity < 0.06, `${id}: fog density`);
      assert.ok(look.envIntensity > 0 && look.envIntensity <= 1, `${id}: env intensity`);
    }
  }
});

test('Act I–II tubes, accents and trenches come from the shared neon palette', () => {
  for (const id of ACT12_LOCATIONS) {
    const look = getLocationLook(id, 1, {});
    for (const c of [...look.tubes, look.accent, look.trench]) {
      assert.ok(PALETTE.has(c), `${id}: #${c.toString(16)} is not a palette colour`);
    }
  }
});

test('underground interiors get a cool key light, not a warm sun', () => {
  for (const id of ACT12_LOCATIONS) {
    if (OUTDOOR.has(id)) continue;
    const key = new THREE.Color(getLocationLook(id, 1, {}).key.color);
    assert.ok(key.b >= key.r, `${id}: key light is warm`);
  }
});

test('interiors are lit no brighter than the old fill, outdoors stay as authored', () => {
  for (const id of ACT12_LOCATIONS) {
    const look = getLocationLook(id, 1, {});
    if (OUTDOOR.has(id)) continue;
    assert.ok(look.envIntensity < 0.85 && look.key.intensity < 1.15, `${id}: flat fill`);
  }
  assert.equal(getLocationLook('street', 1, {}).envIntensity, 0.5);
  assert.equal(getLocationLook('alley', 1, {}).fogDensity, 0.032);
});

test('the capsule turns violet once Kondzio arrives in Act II', () => {
  assert.notEqual(
    getLocationLook('capsule', 2, { kondzioArrived: true }).fogHex,
    getLocationLook('capsule', 1, {}).fogHex
  );
});

test('neon signs glow: their emissive is above the bloom threshold', () => {
  assert.ok(NEON_SIGN_EMISSIVE > BLOOM.threshold);
});

test('the server room keeps its Act V radio-silence red', () => {
  const look = getLocationLook('server_room', 5, {});
  assert.equal(look.tubes[0], 0xdc2626);
  assert.equal(look.trench, 0xdc2626);
});
