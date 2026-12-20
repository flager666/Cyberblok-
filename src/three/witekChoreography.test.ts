import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  buildSegmentPlans,
  launchTime,
  lockTime,
  segmentState,
  swapTime,
  transformAirLift,
  transformCameraBlend,
  transformCore,
  transformCrack,
  transformTimeScale,
  TRANSFORM_STAGES,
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
    assert.equal(a.shipDissolve, 0);
    assert.equal(a.mechDissolve, 1);
    assert.equal(a.tether, 0);
    const z = segmentState(p, 1);
    assert.ok(z.position.distanceTo(p.mech.position) < 1e-9);
    assert.ok(z.quaternion.angleTo(p.mech.quaternion) < 1e-6);
    assert.equal(z.shipScale, 0);
    assert.equal(z.mechScale, 1);
    assert.equal(z.mechDissolve, 0);
    assert.equal(z.tether, 0);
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
    const swap = swapTime(p.index, p.count);
    for (let i = 1; i <= 2000; i++) {
      const t = i / 2000;
      const s = segmentState(p, t);
      assert.ok(s.position.distanceTo(prev) < 0.12, `jump at t=${t}`);
      assert.ok(s.shipScale >= 0 && s.shipScale <= 1);
      assert.ok(s.mechScale >= 0 && s.mechScale <= 1.1);
      assert.ok(s.flash >= 0 && s.flash <= 1);
      assert.ok(s.tether >= 0 && s.tether <= 1);
      assert.ok(s.shipDissolve >= 0 && s.shipDissolve <= 1 && s.mechDissolve >= 0 && s.mechDissolve <= 1);
      // both forms show only while one dissolves into the other
      if (s.shipScale > 0 && s.mechScale > 0) assert.ok(Math.abs(t - swap) < 0.03, `overlap at t=${t}`);
      prev = s.position.clone();
    }
  }
});

test('Each part is whole before it flies in, and slides home along its slot', () => {
  for (const p of plans) {
    const launch = launchTime(p.rank, p.rankCount);
    const formed = segmentState(p, launch);
    assert.equal(formed.mechDissolve, 0, 'formed before launch');
    assert.equal(formed.shipScale, 0, 'ship piece gone before launch');
    const lock = lockTime(p.rank, p.rankCount);
    // just before the clunk it is right by its slot, already facing the right way
    const late = segmentState(p, lock - 0.004);
    assert.ok(late.position.distanceTo(p.mech.position) < 0.2);
    assert.ok(late.quaternion.angleTo(p.mech.quaternion) < 1e-6);
    // the slot approach comes from above (towards the camera)
    const mid = segmentState(p, lock - 0.03);
    assert.ok(mid.position.y > p.mech.position.y);
  }
});

test('Tethers hold the loose pieces only; the core flares and the assembly lands', () => {
  for (const p of plans) {
    assert.ok(segmentState(p, 0.45).tether > 0.5, 'tethered while circling');
    assert.equal(segmentState(p, lockTime(p.rank, p.rankCount) + 0.001).tether, 0, 'free once locked');
  }
  assert.equal(transformCrack(0), 0);
  assert.equal(transformCrack(TRANSFORM_STAGES.approach), 1);
  assert.ok(transformCore(TRANSFORM_STAGES.compress + 0.01) > transformCore(0.3), 'blazes at the burst');
  assert.ok(transformCore(0) < 0.05);
  assert.equal(transformAirLift(0), 0);
  assert.equal(transformAirLift(0.75), 1, 'hangs in the air while assembling');
  assert.equal(transformAirLift(TRANSFORM_STAGES.land), 0, 'down on the floor');
  assert.equal(transformAirLift(1), 0);
  let prev = 1;
  for (let i = 0; i <= 20; i++) {
    const t = TRANSFORM_STAGES.drop + ((TRANSFORM_STAGES.land - TRANSFORM_STAGES.drop) * i) / 20;
    const h = transformAirLift(t);
    assert.ok(h <= prev + 1e-9, 'falls');
    prev = h;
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
