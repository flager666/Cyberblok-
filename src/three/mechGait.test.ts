import test from 'node:test';
import assert from 'node:assert/strict';
import { MechGait, Spring, stepLift, type Footfall, type GaitConfig } from './mechGait';

const CFG: GaitConfig = { stance: 0.9, trigger: 0.32, stepTime: 0.34, lead: 0.18, stride: 1.1 };
const DT = 1 / 60;

test('stepLift: off the floor only during the step, peaking early and slamming down', () => {
  assert.equal(stepLift(0), 0);
  assert.equal(stepLift(1), 0);
  assert.ok(Math.abs(stepLift(0.45) - 1) < 1e-9);
  let prev = 0;
  for (let i = 1; i <= 45; i++) {
    assert.ok(stepLift(i / 100) >= prev - 1e-9, 'rises');
    prev = stepLift(i / 100);
  }
  for (let i = 46; i < 100; i++) {
    assert.ok(stepLift(i / 100) <= prev + 1e-9, 'falls');
    prev = stepLift(i / 100);
  }
  // the fall speeds up into the floor
  assert.ok(stepLift(0.95) - stepLift(0.99) > stepLift(0.5) - stepLift(0.54));
});

test('Standing still: no steps, the feet stay where they are', () => {
  const g = new MechGait(0, CFG);
  const out: Footfall[] = [];
  for (let i = 0; i < 120; i++) g.walk(DT, 0, 0, 0, CFG, out);
  assert.equal(out.length, 0);
  assert.equal(g.feet[0].x, -CFG.stance);
  assert.equal(g.feet[1].x, CFG.stance);
});

test('Walking sideways: planted feet never slide, steps alternate and keep up with the body', () => {
  const g = new MechGait(0, CFG);
  const out: Footfall[] = [];
  let x = 0;
  const vx = 1.6;
  const planted = [g.feet[0].x, g.feet[1].x];
  for (let i = 0; i < 240; i++) {
    x += vx * DT;
    g.walk(DT, x, vx, 0, CFG, out);
    for (const f of [0, 1] as const) {
      const foot = g.feet[f];
      if (!foot.stepping && foot.lift === 0) {
        if (out.some((e) => e.foot === f)) planted[f] = foot.x;
        // a planted foot holds its spot until it steps again
        assert.ok(Math.abs(foot.x - planted[f]) < 1e-9 || out.some((e) => e.foot === f), 'no sliding');
      }
    }
    assert.ok(g.feet[0].x < g.feet[1].x, 'feet never cross');
    assert.ok(!(g.feet[0].stepping && g.feet[1].stepping), 'one foot at a time');
  }
  assert.ok(out.length >= 6, `steps taken (${out.length})`);
  for (let i = 1; i < out.length; i++) assert.notEqual(out[i].foot, out[i - 1].foot, 'alternating feet');
  // the feet kept up: both within reach of the body at the end
  for (const f of g.feet) assert.ok(Math.abs(f.x - x) < CFG.stance + CFG.trigger + vx * CFG.lead * 2 + 0.4);
  assert.ok(out.every((e) => !e.heavy), 'ordinary steps');
});

test('Walking up or down the screen steps in place after each stride', () => {
  const g = new MechGait(0, CFG);
  const out: Footfall[] = [];
  for (let i = 0; i < 180; i++) g.walk(DT, 0, 0, 1.4, CFG, out);
  // 3 s × 1.4 per s ≈ 4.2 of depth: a step per stride
  assert.ok(out.length >= 3 && out.length <= 5, `${out.length} steps`);
  for (let i = 1; i < out.length; i++) assert.notEqual(out[i].foot, out[i - 1].foot);
});

test('The march lands a stomp on every whole footfall, right foot first', () => {
  const g = new MechGait(0, CFG);
  const out: Footfall[] = [];
  const steps = 4;
  for (let i = 0; i <= steps * 20; i++) {
    const s = i / 20;
    g.march(0, s, CFG, out);
    const active = g.feet[Math.floor(s) % 2];
    if (s % 1 > 0.2 && s % 1 < 0.7) assert.ok(active.lift * active.height > 0.5, 'the stepping foot is up');
  }
  assert.deepEqual(
    out.map((e) => e.foot),
    [0, 1, 0, 1]
  );
  assert.ok(out.every((e) => e.heavy));
});

test('Landing: hanging feet drop to the floor and stomp', () => {
  const g = new MechGait(0, CFG);
  const out: Footfall[] = [];
  for (let i = 0; i < 20; i++) g.air(2, CFG, 0.8, 0.8);
  assert.ok(g.isAirborne);
  for (let i = 0; i < 30; i++) g.walk(DT, 2, 0, 0, CFG, out);
  assert.equal(out.length, 2, 'both feet came down');
  assert.ok(out.every((e) => e.heavy));
  assert.ok(Math.abs(g.feet[0].x - (2 - CFG.stance)) < 1e-6);
  assert.ok(Math.abs(g.feet[1].x - (2 + CFG.stance)) < 1e-6);
  assert.equal(g.feet[0].lift, 0);
});

test('A teleport plants the feet without stepping', () => {
  const g = new MechGait(0, CFG);
  const out: Footfall[] = [];
  g.walk(DT, 20, 0, 0, CFG, out);
  assert.equal(out.length, 0);
  assert.ok(Math.abs(g.feet[1].x - (20 + CFG.stance)) < 1e-6);
});

test('Spring settles on its target, and a kick dips then recovers', () => {
  const s = new Spring(180, 16);
  for (let i = 0; i < 120; i++) s.step(1, DT);
  assert.ok(Math.abs(s.x - 1) < 1e-3);
  s.kick(-5);
  let min = s.x;
  for (let i = 0; i < 120; i++) min = Math.min(min, s.step(1, DT));
  assert.ok(min < 0.9, 'dipped');
  assert.ok(Math.abs(s.x - 1) < 1e-3, 'recovered');
  // long frames stay stable
  s.reset(0);
  for (let i = 0; i < 20; i++) s.step(1, 0.1);
  assert.ok(Math.abs(s.x - 1) < 0.05);
});
