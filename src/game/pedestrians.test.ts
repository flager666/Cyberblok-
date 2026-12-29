import assert from 'node:assert/strict';
import test from 'node:test';
import { roomAround } from './locomotion';
import { isInteractableVisible, isTileWalkable, MAPS } from './maps';
import { STREET_ROUTES, STREET_TILES, streetIsOpen, StreetWalkers, type StreetNow } from './pedestrians';

const map = MAPS.street;
const free = (x: number, y: number) => isTileWalkable(map, x, y, 1, {});
/** Where the heroine can stand, as in the game. */
const roomFor = (x: number, z: number) => roomAround(x, z, free);

/** Fits between the houses and the things on the Street. */
function open(x: number, z: number, room = 0.2): boolean {
  if (!streetIsOpen(x, z, room)) return false;
  const tx = Math.floor(x);
  const ty = Math.floor(z);
  const { x0, y0, x1, y1 } = STREET_TILES;
  return tx < x0 || tx > x1 || ty < y0 || ty > y1 || free(tx, ty);
}

type Player = StreetNow['player'];

function evening(
  { seed = 1, seconds = 240, fps = 30, count = 3, start = { x: 6.5, z: 6.5 } }: { seed?: number; seconds?: number; fps?: number; count?: number; start?: { x: number; z: number } },
  each: (s: { crowd: StreetWalkers; player: Player; t: number; dt: number }) => void,
  move: (player: Player, t: number, dt: number) => void = () => {},
  now: Partial<StreetNow> = {}
): StreetWalkers {
  const crowd = new StreetWalkers(count, seed);
  const player: Player = { ...start, vx: 0, vz: 0 };
  const dt = 1 / fps;
  crowd.spread({ player, free, ...now });
  for (let i = 0; i < seconds * fps; i++) {
    move(player, i * dt, dt);
    crowd.step(dt, { player, free, ...now });
    each({ crowd, player, t: i * dt, dt });
  }
  return crowd;
}

/** Somebody who runs, walks and stands about without looking where they go. */
function wanderer(seed: number) {
  let s = seed;
  const random = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  let yaw = 0;
  let speed = 0;
  let until = 0;
  return (p: Player, t: number, dt: number) => {
    if (t >= until) {
      yaw = random() * Math.PI * 2;
      speed = [0, 1.276, 2.884][Math.floor(random() * 3)];
      until = t + 0.6 + random() * 3;
    }
    p.vx = Math.sin(yaw) * speed;
    p.vz = Math.cos(yaw) * speed;
    if (roomFor(p.x + p.vx * dt, p.z) >= Math.min(0.28, roomFor(p.x, p.z))) p.x += p.vx * dt;
    if (roomFor(p.x, p.z + p.vz * dt) >= Math.min(0.28, roomFor(p.x, p.z))) p.z += p.vz * dt;
  };
}

test('every way over the Street is free and starts and ends behind the houses', () => {
  for (const [k, route] of STREET_ROUTES.entries()) {
    for (let i = 1; i < route.length; i++) {
      const length = Math.hypot(route[i].x - route[i - 1].x, route[i].z - route[i - 1].z);
      for (let s = 0; s <= length; s += 0.05) {
        const x = route[i - 1].x + ((route[i].x - route[i - 1].x) * s) / length;
        const z = route[i - 1].z + ((route[i].z - route[i - 1].z) * s) / length;
        assert.ok(open(x, z, 0.28), `route ${k} runs into something at ${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
    }
    // Seen from anywhere on the map a house stands in between.
    for (const end of [route[0], route[route.length - 1]]) {
      for (let x = 1.3; x < 13.8; x += 0.5) {
        for (let z = 2.3; z < 8.8; z += 0.5) {
          let hidden = false;
          for (let t = 0; t <= 1 && !hidden; t += 0.004) {
            const px = x + (end.x - x) * t;
            const pz = z + (end.z - z) * t;
            // (Only the houses; nobody hides behind a barrier.)
            hidden = (px < -4.75 && px > -10.25 && (pz < 6.5 || pz > 9.5)) || (px > 18 && px < 23.9 && (pz < 9 || pz > 10.5));
          }
          assert.ok(hidden, `route ${k} ends in sight of ${x}, ${z}`);
        }
      }
    }
  }
});

test('they keep out of walls and things, out of her way and out of each other', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    let near = 0;
    let frames = 0;
    evening(
      { seed },
      ({ crowd, player }) => {
        for (const w of crowd.walkers) {
          if (!w.out) continue;
          assert.ok(open(w.x, w.z), `seed ${seed}: in a wall at ${w.x.toFixed(2)}, ${w.z.toFixed(2)}`);
          const d = Math.hypot(w.x - player.x, w.z - player.z);
          assert.ok(d > 0.45, `seed ${seed}: ${d.toFixed(2)} from her`);
          frames++;
          if (d < 0.75) near++;
          for (const o of crowd.walkers) {
            if (o !== w && o.out) assert.ok(Math.hypot(w.x - o.x, w.z - o.z) > 0.45, `seed ${seed}: two in one place`);
          }
        }
      },
      wanderer(seed * 77)
    );
    assert.ok(near / frames < 0.01, `seed ${seed}: so close ${((100 * near) / frames).toFixed(1)}% of the time`);
  }
});

test('nobody gets stuck: they cross the Street and come back, whatever she does', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const still = [0, 0, 0];
    const crossed = [0, 0, 0];
    const was = [true, true, true];
    evening(
      { seed },
      ({ crowd, dt }) =>
        crowd.walkers.forEach((w, i) => {
          if (was[i] && !w.out) crossed[i]++;
          was[i] = w.out;
          still[i] = w.out && w.speed < 0.1 ? still[i] + dt : 0;
          assert.ok(still[i] < 9, `seed ${seed}: ${w.id} stands at ${w.x.toFixed(1)}, ${w.z.toFixed(1)}`);
        }),
      wanderer(seed * 31)
    );
    for (const n of crossed) assert.ok(n >= 2, `seed ${seed}: ${crossed.join()} crossings in four minutes`);
  }
});

test('whoever finds her standing in the way walks round her', () => {
  // On the pavement by the door, where there is least room.
  for (const start of [{ x: 3.4, z: 3.5 }, { x: 1.9, z: 4.4 }, { x: 6, z: 3.45 }, { x: 8, z: 6 }]) {
    let passed = 0;
    let closest = Infinity;
    evening({ seed: 3, start, seconds: 180 }, ({ crowd, player }) => {
      for (const w of crowd.walkers) {
        if (!w.out) continue;
        const d = Math.hypot(w.x - player.x, w.z - player.z);
        closest = Math.min(closest, d);
        if (d < 1.5) passed++;
      }
    });
    assert.ok(passed > 0, `nobody came by ${start.x}, ${start.z}`);
    assert.ok(closest > 0.55, `${closest.toFixed(2)} from ${start.x}, ${start.z}`);
  }
});

test('they never close the way to a thing or a door', () => {
  const things = map.interactables.filter((o) => isInteractableVisible(o, 1, {} as never));
  assert.ok(things.length > 5);
  for (const o of things) {
    // She walks up to it from the middle of the Street and stands there: whoever is there leaves.
    const goal = { x: o.tileX + (o.width ?? 1) / 2, z: o.tileY + (o.height ?? 1) / 2 };
    let blocked = 0;
    let longest = 0;
    evening(
      { seed: 5, seconds: 90 },
      ({ crowd, player, dt }) => {
        const inWay = crowd.walkers.some((w) => w.out && Math.hypot(w.x - player.x, w.z - player.z) < 0.5);
        blocked = inWay ? blocked + dt : 0;
        longest = Math.max(longest, blocked);
      },
      (p, t, dt) => {
        const d = Math.max(0.01, Math.hypot(goal.x - p.x, goal.z - p.z));
        const go = t % 12 < 8 && d > 0.9 ? 1.276 : 0;
        const back = t % 12 >= 10 ? -1.276 : 0;
        p.vx = ((goal.x - p.x) / d) * (go + back);
        p.vz = ((goal.z - p.z) / d) * (go + back);
        if (roomFor(p.x + p.vx * dt, p.z) >= 0.28) p.x += p.vx * dt;
        if (roomFor(p.x, p.z + p.vz * dt) >= 0.28) p.z += p.vz * dt;
      }
    );
    assert.ok(longest < 0.4, `${o.id}: somebody in the way for ${longest.toFixed(2)} s`);
  }
});

test('they stay out of the room two people talk in, and let the talkers be', () => {
  const keepOut = { x: 8.7, z: 6.4, r: 2 };
  let inside = 0;
  evening({ seed: 2, start: { x: 8.2, z: 6.4 } }, ({ crowd, t }) => {
    // (Who was in there when they started may walk out.)
    if (t < 4) return;
    for (const w of crowd.walkers) if (w.out && Math.hypot(w.x - keepOut.x, w.z - keepOut.z) < keepOut.r - 0.25) inside++;
  }, undefined, { keepOut });
  assert.equal(inside, 0);
});

test('nobody appears next to her, or before the eyes of the camera after a scene', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const player = { x: 2 + (seed % 11), z: 3.5 + (seed % 5), vx: 0, vz: 0 };
    const crowd = new StreetWalkers(3, seed);
    crowd.spread({ player, free });
    for (const w of crowd.walkers) if (w.out) assert.ok(Math.hypot(w.x - player.x, w.z - player.z) > 5);
    assert.ok(crowd.walkers.filter((w) => w.out).length >= 2, 'the Street is not empty when she enters it');
    crowd.spread({ player, free }, (x) => x > -3);
    for (const w of crowd.walkers) if (w.out) assert.ok(w.x <= -3);
  }
});

test('an evening goes the same way at 30 and 60 frames a second', () => {
  const count = (fps: number) => {
    let walked = 0;
    let out = 0;
    // (Two evenings never run quite alike: enough of them that it shows if one kind is slower.)
    for (let seed = 1; seed <= 12; seed++) {
      evening({ seed, fps, seconds: 120 }, ({ crowd, dt }) => {
        for (const w of crowd.walkers) {
          if (!w.out) continue;
          out += dt;
          walked += w.speed * dt;
        }
      });
    }
    return { pace: walked / out, out };
  };
  const [a, b] = [count(30), count(60)];
  assert.ok(Math.abs(a.pace - b.pace) < 0.03, `${a.pace.toFixed(2)} and ${b.pace.toFixed(2)} tiles/s`);
  assert.ok(Math.abs(a.out - b.out) / a.out < 0.08);
  assert.ok(a.pace > 0.95 && a.pace < 1.3);
});

/** One of them on the way of somebody who comes along z = `z` from the west. */
function meeting(from: 'front' | 'behind', beside: number, speed: number, z = 6.5) {
  const crowd = new StreetWalkers(1, 3);
  const player: Player = { x: 2.5, z, vx: speed, vz: 0 };
  crowd.spread({ player, free });
  const w = crowd.walkers[0];
  const yaw = from === 'front' ? -Math.PI / 2 : Math.PI / 2;
  Object.assign(w, { out: true, x: from === 'front' ? 6 : 4.4, z: z + beside, way: 0, s: 0, pace: 1.1, think: 99 });
  Object.assign(w.loco, { yaw, mode: 'move', speed: 1.1 });
  w.input = { dirX: Math.sin(yaw), dirZ: 0, targetSpeed: 1.1 };
  const hits: Array<{ way: number; hard: number; apart: number }> = [];
  let least = Infinity;
  for (let i = 0; i < 60 * 2.2; i++) {
    player.x += player.vx / 60;
    crowd.step(1 / 60, { player, free });
    const apart = Math.hypot(w.x - player.x, w.z - player.z);
    least = Math.min(least, apart);
    assert.ok(open(w.x, w.z), `knocked into a wall at ${w.x.toFixed(2)}, ${w.z.toFixed(2)}`);
    if (w.hit) hits.push({ ...w.hit, apart });
  }
  return { hits, least };
}

test('run into, they are knocked out of her way, once', () => {
  for (const from of ['front', 'behind'] as const) {
    for (const beside of [-0.3, 0.05, 0.3]) {
      const { hits, least } = meeting(from, beside, 2.884);
      const what = `from ${from}, ${beside} beside`;
      assert.equal(hits.length, 1, `${what}: ${hits.length} times`);
      assert.ok(hits[0].apart > 0.5 && hits[0].apart < 0.8, `${what}: at ${hits[0].apart.toFixed(2)}`);
      assert.ok(Math.sin(hits[0].way) > 0.7 && hits[0].hard > 0.9, `${what}: thrown back at her`);
      assert.ok(least > 0.5, `${what}: she goes through them, ${least.toFixed(2)} apart`);
    }
    // On the pavement along the houses as well.
    assert.ok(meeting(from, 0.1, 2.884, 3.6).least > 0.45);
  }
});

test('they make way for a walker, and nobody is hit in passing', () => {
  for (const from of ['front', 'behind'] as const) {
    assert.equal(meeting(from, 0.05, 1.276).hits.length, 0, `${from}, at a walk`);
    assert.equal(meeting(from, 0.75, 2.884).hits.length, 0, `${from}, in passing`);
  }
});
