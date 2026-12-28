import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTargetSpeed,
  createLocomotionState,
  isTurningOnTheSpot,
  normalizeAngle,
  roomAround,
  RUN_ANIM_SPEED_THRESHOLD,
  stepLocomotion,
  stoppingOffset,
  TURN_IN_PLACE,
  TURN_PIVOT,
  turnProgress,
  type LocomotionInput,
  type LocomotionState,
} from './locomotion';
import { BASE_MOVE_SPEED } from './rules';

const DEG = Math.PI / 180;
const walk = computeTargetSpeed(BASE_MOVE_SPEED, 1, false);
const run = computeTargetSpeed(BASE_MOVE_SPEED, 1, true);

const go = (degrees: number, targetSpeed: number, blocked = false): LocomotionInput => ({
  dirX: Math.sin(degrees * DEG),
  dirZ: Math.cos(degrees * DEG),
  targetSpeed,
  blocked,
});
const idle: LocomotionInput = { dirX: 0, dirZ: 0, targetSpeed: 0 };

interface Moment extends LocomotionState {
  t: number;
  x: number;
  z: number;
}

/** Feeds the inputs one after another, `seconds` each, and keeps every frame. */
function play(legs: Array<[LocomotionInput, number]>, fps = 60, s = createLocomotionState(0)): Moment[] {
  const dt = 1 / fps;
  const out: Moment[] = [];
  let x = 0;
  let z = 0;
  for (const [input, seconds] of legs) {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      stepLocomotion(s, input, dt);
      x += s.vx * dt;
      z += s.vz * dt;
      out.push({ ...s, t: (out.length + 1) * dt, x, z });
    }
  }
  return out;
}

const off = (m: LocomotionState, degrees: number) => Math.abs(normalizeAngle(degrees * DEG - m.yaw)) / DEG;
const facing = (track: Moment[], degrees: number, from = 0) =>
  track.find((m) => m.t > from && off(m, degrees) < 4)!.t - from;
const last = <T>(list: T[]) => list[list.length - 1];

test('locomotion: turning round from standing takes as long as a person needs', () => {
  for (const fps of [30, 60]) {
    const quarter = facing(play([[go(90, walk), 2]], fps), 90);
    const half = facing(play([[go(180, walk), 2]], fps), 180);
    assert.ok(quarter > 0.24 && quarter < 0.45, `90° in ${quarter.toFixed(2)} s at ${fps} fps`);
    assert.ok(half > 0.42 && half < 0.65, `180° in ${half.toFixed(2)} s at ${fps} fps`);
  }
});

test('locomotion: a turn has weight, it does not start or stop at full speed', () => {
  const track = play([[go(180, walk), 1]]);
  track.reduce((a, b) => {
    assert.ok(Math.abs(b.yawRate - a.yawRate) <= TURN_IN_PLACE.accel / 60 + 1e-6);
    return b;
  });
  assert.ok(track[0].yawRate < 1.2);
});

test('locomotion: a running about-turn digs in, turns and is back at speed within 0.8 s', () => {
  for (const fps of [30, 60]) {
    const track = play([[go(0, run), 2], [go(180, run), 2]], fps);
    const after = track.filter((m) => m.t > 2);
    assert.equal(after[0].mode, 'pivot');
    // The foot is planted before the body turns.
    assert.ok(after.filter((m) => m.t < 2.06).every((m) => off(m, 0) < 1));
    const back = after.find((m) => m.vz < -0.9 * run)!.t - 2;
    assert.ok(back > 0.5 && back < 0.8, `back at speed after ${back.toFixed(2)} s at ${fps} fps`);
    // Not a dead stop on a coin, not a long slide either.
    const overshoot = Math.max(...after.map((m) => m.z)) - track.find((m) => m.t >= 2)!.z;
    assert.ok(overshoot > 0.15 && overshoot < 0.6, `${overshoot.toFixed(2)} tiles too far`);
  }
});

test('locomotion: she never travels sideways', () => {
  for (const speed of [walk, run]) {
    for (const turn of [30, 60, 90, 110, 135, 180, -45, -120]) {
      const track = play([[go(0, speed), 2], [go(turn, speed), 1.5], [idle, 1]]);
      for (const m of track) {
        const v = Math.hypot(m.vx, m.vz);
        // Digging in, the old motion runs out along its own line; that is not walking.
        if (v < 0.05 || m.mode === 'pivot' || m.mode === 'turn') continue;
        const sideways = Math.abs(m.vx * Math.cos(m.yaw) - m.vz * Math.sin(m.yaw));
        assert.ok(sideways < 0.01 && m.speed > 0, `${sideways.toFixed(2)} tiles/s sideways at ${turn}°`);
      }
    }
  }
});

test('locomotion: she turns the shorter way', () => {
  for (const turn of [60, 100, 170, -60, -100, -170]) {
    for (const before of [idle, go(0, walk), go(0, run)]) {
      const track = play([[before, 1.5], [go(turn, walk), 1.5]]);
      let turned = 0;
      track.reduce((a, b) => {
        turned += normalizeAngle(b.yaw - a.yaw);
        return b;
      });
      assert.ok(Math.abs(turned / DEG - turn) < 1, `${turn}°: turned ${(turned / DEG).toFixed(0)}°`);
    }
  }
});

test('locomotion: a small correction is walked, not stepped round', () => {
  for (const speed of [0, walk, run]) {
    const track = play([[speed ? go(0, speed) : idle, 1.5], [go(45, speed || walk), 1]]);
    assert.ok(track.every((m) => m.mode === 'stand' || m.mode === 'move'));
    assert.ok(last(track).speed > 0.98 * (speed || walk));
  }
});

test('locomotion: on the move a bend is an arc, wider in a run', () => {
  const radius = (speed: number) => {
    const track = play([[go(0, speed), 2], [go(90, speed), 1.5]]).filter((m) => m.t > 2);
    assert.ok(track.every((m) => m.mode === 'move'));
    return last(track).z - track[0].z;
  };
  assert.ok(radius(run) > 2 * radius(walk), `${radius(run).toFixed(2)} against ${radius(walk).toFixed(2)}`);
});

test('locomotion: letting go half way stops the turn there', () => {
  const track = play([[go(180, walk), 0.2], [idle, 1]]);
  const end = last(track);
  const at = track[11].yaw / DEG;
  assert.equal(end.mode, 'stand');
  assert.ok(end.yaw / DEG - at < 60 && end.yaw / DEG < 130, `ended at ${(end.yaw / DEG).toFixed(0)}°`);
  assert.ok(Math.abs(end.yawRate) < 0.01 && Math.hypot(end.vx, end.vz) < 0.01);
});

test('locomotion: a turn can be redirected while it runs', () => {
  for (const [first, then] of [[180, -60], [120, -150], [90, 180], [-170, 10]]) {
    const track = play([[go(first, walk), 0.22], [go(then, walk), 1.5]]);
    const time = facing(track, then, 0.22);
    assert.ok(time < 0.75, `${first}° then ${then}°: ${time.toFixed(2)} s`);
    assert.ok(off(last(track), then) < 1 && last(track).speed > 0.98 * walk);
  }
});

test('locomotion: at a wall a running about-turn becomes a turn on the spot', () => {
  const s = createLocomotionState(0);
  play([[go(0, run), 1]], 60, s);
  stepLocomotion(s, go(180, run), 1 / 60);
  assert.equal(s.mode, 'pivot');
  stepLocomotion(s, go(180, run, true), 1 / 60);
  assert.equal(s.mode, 'turn');
  // Pressed against it, no about-turn into the wall to begin with.
  const pressed = createLocomotionState(0);
  play([[go(0, run), 1]], 60, pressed);
  stepLocomotion(pressed, go(180, run, true), 1 / 60);
  assert.equal(pressed.mode, 'turn');
});

test('locomotion: the same at 30, 60 and 144 frames per second', () => {
  const legs: Array<[LocomotionInput, number]> = [[go(0, run), 1.5], [go(180, run), 1.5], [go(90, walk), 1], [idle, 1]];
  const [a, b, c] = [30, 60, 144].map((fps) => last(play(legs, fps)));
  for (const other of [a, c]) {
    assert.ok(Math.hypot(other.x - b.x, other.z - b.z) < 0.12, `${Math.hypot(other.x - b.x, other.z - b.z).toFixed(3)} apart`);
    assert.ok(Math.abs(normalizeAngle(other.yaw - b.yaw)) < 0.01);
  }
});

test('locomotion: she stops in a step, after a run in two', () => {
  const stop = (speed: number) => {
    const track = play([[go(0, speed), 2], [idle, 1]]);
    const from = track.find((m) => m.t >= 2)!;
    // The feet are placed by this forecast.
    const forecast = stoppingOffset({ ...from, mode: 'stand' });
    const went = last(track).z - from.z;
    assert.ok(Math.abs(forecast.z - went) < 0.05 + 0.15 * went, `${forecast.z.toFixed(2)} forecast, ${went.toFixed(2)} real`);
    assert.equal(last(track).speed, 0);
    return went;
  };
  assert.ok(stop(walk) < 0.2);
  assert.ok(stop(run) > 0.3 && stop(run) < 0.65);
});

test('locomotion: she turns to somebody without leaving her place', () => {
  const face = (degrees: number): LocomotionInput => ({ ...idle, faceYaw: degrees * DEG });
  for (const turn of [15, 90, -170]) {
    const track = play([[face(turn), 1.6]]);
    assert.ok(off(last(track), turn) < 1);
    assert.ok(track.every((m) => Math.hypot(m.x, m.z) < 1e-6));
    // A big turn is stepped, a small one is only a shift of the hips.
    assert.equal(track.some((m) => isTurningOnTheSpot(m)), Math.abs(turn) > 30);
  }
});

test('locomotion: progress of a turn runs from 0 to 1', () => {
  const track = play([[go(180, walk), 1]]).filter((m) => m.mode === 'turn');
  const progress = track.map(turnProgress);
  assert.ok(progress[0] < 0.05 && last(progress) > 0.9);
  progress.reduce((a, b) => {
    assert.ok(b >= a - 1e-6);
    return b;
  });
  assert.equal(turnProgress(createLocomotionState(1)), 1);
});

test('locomotion: walk and run keep their pace', () => {
  for (const speed of [walk, run]) assert.ok(Math.abs(last(play([[go(0, speed), 2]])).speed - speed) < 1e-6);
  assert.ok(walk < RUN_ANIM_SPEED_THRESHOLD && run > RUN_ANIM_SPEED_THRESHOLD);
  assert.ok(TURN_PIVOT.rate >= TURN_IN_PLACE.rate);
});

test('locomotion: she keeps her distance to a wall, and is never stuck closer to it', () => {
  const walkable = (_: number, tileY: number) => tileY >= 1;
  assert.equal(roomAround(2.5, 1.5, walkable), 0.28);
  assert.equal(roomAround(2.5, 1.29, walkable), 0.28);
  assert.equal(roomAround(2.5, 1.13, walkable), 0.12);
  assert.equal(roomAround(2.5, 1.05, walkable), 0);
  let before = 0;
  for (let y = 1; y < 1.4; y += 0.01) {
    const room = roomAround(2.5, y, walkable);
    assert.ok(room >= before, 'away from the wall there is ever more room');
    before = room;
  }
});

test('locomotion: to a thing she turns as quickly as the controls turn her', () => {
  const time = (input: LocomotionInput) => {
    const s = createLocomotionState(0);
    let t = 0;
    while (Math.abs(normalizeAngle(Math.PI / 2 - s.yaw)) > 0.05 && t < 2) {
      stepLocomotion(s, input, 1 / 60);
      t += 1 / 60;
    }
    return t;
  };
  const byControls = time(go(90, walk));
  const toThing = time({ ...idle, faceYaw: Math.PI / 2, quick: true });
  const toSomebody = time({ ...idle, faceYaw: Math.PI / 2 });
  assert.ok(Math.abs(toThing - byControls) < 0.05, `${toThing.toFixed(2)} s against ${byControls.toFixed(2)} s`);
  assert.ok(toSomebody > toThing + 0.1);
});
