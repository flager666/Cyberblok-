import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildSegmentPlans,
  lockTime,
  segmentState,
  transformCameraBlend,
  transformTimeScale,
  WITEK_ASSEMBLY_ORDER,
  WITEK_SEGMENT_MAP,
  WITEK_SHIP_TURRETS,
  type RestPose,
} from './witekChoreography';

function restPoses(names: string[], spread: number, salt: number): Map<string, RestPose> {
  const out = new Map<string, RestPose>();
  names.forEach((n, i) => {
    out.set(n, {
      position: new THREE.Vector3(Math.sin(i * 1.3 + salt) * spread, 0.2 * i, Math.cos(i * 0.7 + salt) * spread),
      quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(i * 0.3, salt + i * 0.2, -i * 0.1)),
    });
  });
  return out;
}

const plans = buildSegmentPlans(
  restPoses(WITEK_SEGMENT_MAP.map((m) => m.ship), 2.5, 0),
  restPoses(WITEK_SEGMENT_MAP.map((m) => m.mech), 1.2, 1)
);

test('Every mech part has exactly one ship donor; the wing cannons are not donors', () => {
  const mech = WITEK_SEGMENT_MAP.map((m) => m.mech);
  const ship = WITEK_SEGMENT_MAP.map((m) => m.ship);
  assert.equal(new Set(mech).size, 11);
  assert.equal(new Set(ship).size, 11);
  assert.ok(!ship.includes(WITEK_SHIP_TURRETS.left) && !ship.includes(WITEK_SHIP_TURRETS.right));
  assert.deepEqual([...WITEK_ASSEMBLY_ORDER.flat()].sort(), [...mech].sort(), 'each part locks in once');
  assert.equal(plans.length, 11);
});

test('The show starts as the ship and ends as the assembled mech', () => {
  for (const p of plans) {
    const a = segmentState(p, 0);
    assert.ok(a.position.distanceTo(p.ship.position) < 1e-9);
    assert.ok(a.quaternion.angleTo(p.ship.quaternion) < 1e-6);
    assert.equal(a.shipScale, 1);
    assert.equal(a.mechScale, 0);
    const z = segmentState(p, 1);
    assert.ok(z.position.distanceTo(p.mech.position) < 1e-9);
    assert.ok(z.quaternion.angleTo(p.mech.quaternion) < 1e-6);
    assert.equal(z.shipScale, 0);
    assert.equal(z.mechScale, 1);
    assert.equal(z.locked, true);
  }
});

test('Assembly order: legs before the torso, the head before the cannon, which locks last', () => {
  const lockOf = (name: string) => {
    const p = plans.find((x) => x.mechName === name)!;
    return lockTime(p.rank, p.rankCount);
  };
  assert.ok(lockOf('tripo_part_4') < lockOf('tripo_part_0'), 'shin before torso');
  assert.ok(lockOf('tripo_part_6') < lockOf('tripo_part_0'), 'thigh before torso');
  assert.ok(lockOf('tripo_part_0') < lockOf('tripo_part_10'), 'torso before head');
  const cannon = lockOf('tripo_part_1');
  for (const p of plans) if (p.mechName !== 'tripo_part_1') assert.ok(lockOf(p.mechName) < cannon);
  assert.ok(cannon <= 0.9 + 1e-9, 'all locked before the wake-up');
});

test('Pieces move smoothly: no jumps, and the scales stay in range', () => {
  for (const p of plans) {
    let prev = segmentState(p, 0).position.clone();
    for (let i = 1; i <= 2000; i++) {
      const s = segmentState(p, i / 2000);
      // the visible piece never teleports (the swap hides behind a pinch to zero scale)
      assert.ok(s.position.distanceTo(prev) < 0.15, `jump at t=${i / 2000}`);
      assert.ok(s.shipScale >= 0 && s.shipScale <= 1);
      assert.ok(s.mechScale >= 0 && s.mechScale <= 1.2);
      assert.ok(s.flash >= 0 && s.flash <= 1);
      assert.ok(!(s.shipScale > 0 && s.mechScale > 0), 'never both pieces at once');
      prev = s.position.clone();
    }
  }
});

test('Camera closes in for the show and the backdrop slows in the middle', () => {
  assert.equal(transformCameraBlend(0), 0);
  assert.equal(transformCameraBlend(0.5), 1);
  assert.equal(transformCameraBlend(1), 0);
  assert.equal(transformTimeScale(0), 1);
  assert.ok(transformTimeScale(0.45) < 0.4);
  assert.ok(transformTimeScale(1) > 0.99);
});
