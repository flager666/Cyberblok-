import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bulletThreat,
  cameraPose,
  createCameraPose,
  CYBER_VIEWS,
  edgeArrow,
  hitSide,
  lerpPose,
  loadCyberView,
  nextCyberView,
  parseCyberView,
  projectToScreen,
  saveCyberView,
  type CyberView,
} from './cyberCamera';
import { groundUnitTransform } from '../three/shmupGround';
import { GROUND_UNIT_SCROLL_FACTOR } from './cyberspaceEngine';

const S = 1 / 34;
const W = 680 * S;
const D = 820 * S;
// the ship's range in the engine: x 36..644, y 60..774
const XS = [36, 340, 644].map((x) => (x - 340) * S);
const ZS = [60, 410, 774].map((y) => (y - 410) * S);
const DESKTOP = 16 / 9;
const PHONE = 390 / 844;
const at = (view: CyberView, x: number, z: number, aspect: number) =>
  cameraPose(createCameraPose(), view, x, z, aspect, W, D);
const see = (view: CyberView, aspect: number, sx: number, sz: number, x: number, z: number) =>
  projectToScreen({ nx: 0, ny: 0, depth: 0 }, at(view, sx, sz, aspect), aspect, x, 0.35, z);

test('The view from above is the original camera', () => {
  assert.deepEqual(at('top', 5, -3, DESKTOP), { x: 0, y: 27.5, z: 7.6, lx: 0, ly: 0, lz: 0.6, fov: 44 });
  // on an upright phone it slides sideways with the ship exactly as before
  const seen = Math.tan((22 * Math.PI) / 180) * Math.hypot(27.5, 7) * PHONE;
  const pan = (XS[2] / (W / 2)) * (W / 2 + 0.4 - seen * 0.92);
  const p = at('top', XS[2], 0, PHONE);
  assert.ok(Math.abs(p.x - pan) < 1e-9 && Math.abs(p.lx - pan) < 1e-9);
});

test('The ship stays in the picture from anywhere in the arena, in every view and shape of screen', () => {
  for (const view of CYBER_VIEWS) {
    for (const aspect of [DESKTOP, 4 / 3, PHONE, 844 / 390]) {
      for (const x of XS) {
        for (const z of ZS) {
          const p = see(view, aspect, x, z, x, z);
          assert.ok(p.depth > 0, `${view} ${aspect} ship ahead of the camera`);
          assert.ok(Math.abs(p.nx) < 0.97 && Math.abs(p.ny) < 1, `${view} ${aspect.toFixed(2)} ${x},${z}: ${p.nx},${p.ny}`);
        }
      }
    }
  }
});

test('The tilted view shows the whole arena on a landscape screen', () => {
  for (const aspect of [DESKTOP, 4 / 3]) {
    for (const x of [-W / 2, W / 2]) {
      for (const z of [-D / 2, 0, ZS[2]]) {
        const p = see('tilt', aspect, 0, 0, x, z);
        assert.ok(Math.abs(p.nx) < 1 && Math.abs(p.ny) < 1, `${x},${z}: ${p.nx},${p.ny}`);
      }
    }
  }
});

test('The low views look up the arena from behind the ship', () => {
  for (const view of ['chase', 'cockpit'] as const) {
    const p = at(view, 2, 4, DESKTOP);
    assert.ok(p.z > 4 && p.lz < 4);
    // what is ahead is above the ship on screen and further away
    const ship = see(view, DESKTOP, 2, 4, 2, 4);
    const ahead = see(view, DESKTOP, 2, 4, 2, -6);
    assert.ok(ahead.ny > ship.ny && ahead.depth > ship.depth && ahead.ny < 1);
    // right stays right
    assert.ok(see(view, DESKTOP, 2, 4, 5, -2).nx > 0);
  }
});

test('A tank down on the floor is drawn exactly over the spot that can be hit', () => {
  // (from behind the ship the floor itself comes up to the play field instead)
  for (const view of ['top', 'tilt'] as const) {
    for (const aspect of [DESKTOP, PHONE]) {
      for (const shipX of XS) {
        const pose = at(view, shipX, 4, aspect);
        for (const [x, z] of [[-7, -9], [2, 0], [6, 8]]) {
          const g = groundUnitTransform(x, z, pose, 0.35, GROUND_UNIT_SCROLL_FACTOR);
          const hit = projectToScreen({ nx: 0, ny: 0, depth: 0 }, pose, aspect, x, 0.35, z);
          const drawn = projectToScreen({ nx: 0, ny: 0, depth: 0 }, pose, aspect, g.x, g.y, g.z);
          assert.ok(Math.hypot(hit.nx - drawn.nx, hit.ny - drawn.ny) < 1e-6, `${view} ${aspect} ${x},${z}`);
        }
      }
    }
  }
});

test('An arrow points to what is out of view, on its own side', () => {
  const p = at('chase', 0, 0, DESKTOP);
  assert.equal(edgeArrow(p, DESKTOP, 0, -6), null, 'in view: no arrow');
  const left = edgeArrow(p, DESKTOP, -14, 4)!;
  assert.ok(left.nx < -0.9 && left.angle < 0);
  const right = edgeArrow(p, DESKTOP, 14, 4)!;
  assert.ok(right.nx > 0.9 && right.angle > 0);
  const behind = edgeArrow(p, DESKTOP, 1, 14)!;
  assert.equal(behind.ny, -1);
  assert.ok(behind.nx > 0 && Math.abs(behind.angle) > Math.PI / 2, 'points down');
});

test('A bullet is a threat only when it is about to hit', () => {
  assert.ok(bulletThreat(0, -60, 0, 200, 14) > 0.5, 'coming straight on');
  assert.ok(bulletThreat(0, -20, 0, 200, 14) > bulletThreat(0, -100, 0, 200, 14), 'grows as it closes in');
  assert.equal(bulletThreat(60, -60, 0, 200, 14), 0, 'passes well beside');
  assert.equal(bulletThreat(0, 60, 0, 200, 14), 0, 'already past');
  assert.equal(bulletThreat(0, -900, 0, 200, 14), 0, 'too far off');
});

test('The side of a hit', () => {
  assert.equal(hitSide(-40, 5), 'left');
  assert.equal(hitSide(40, 5), 'right');
  assert.equal(hitSide(5, -40), 'front');
  assert.equal(hitSide(5, 40), 'back');
});

test('Views cycle, blend, and the choice is remembered', () => {
  let v: CyberView = 'top';
  const seen: CyberView[] = [];
  for (let i = 0; i < 4; i++) seen.push((v = nextCyberView(v)));
  assert.deepEqual(seen, ['tilt', 'chase', 'cockpit', 'top']);
  const a = at('top', 0, 0, DESKTOP);
  const b = at('chase', 0, 0, DESKTOP);
  assert.deepEqual(lerpPose(createCameraPose(), a, b, 0), a);
  assert.ok(Math.abs(lerpPose(createCameraPose(), a, b, 1).y - b.y) < 1e-9);

  assert.equal(parseCyberView('bogus'), 'top');
  assert.equal(parseCyberView(null), 'top');
  const store = new Map<string, string>();
  const g = globalThis as { window?: unknown };
  const before = g.window;
  g.window = {
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, s: string) => store.set(k, s) },
  };
  try {
    assert.equal(loadCyberView(), 'top', 'nothing chosen yet');
    saveCyberView('chase');
    assert.equal(loadCyberView(), 'chase');
  } finally {
    g.window = before;
  }
});
