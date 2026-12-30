// Records flights of the old engine for godot/tests/golden_test.gd: the inputs of a dodging pilot
// and a summary of the world every 60 steps. Run from the repository root:
//   npx tsx scripts/godot/record-golden.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import * as E from '../../src/game/cyberspaceEngine';
import { skipToGuardian } from '../../src/game/cyberGuardians';
import { createRadio, stepRadio } from '../../src/game/cyberRadio';

const out = new URL('../../godot/tests/golden/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

let seed = 1;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

/** Looks a little ahead in nine directions and takes the safest; quantised so the JSON is exact. */
function pilot(w: E.CyberWorld): [number, number] {
  const p = w.player;
  const target = w.enemies.filter((e) => e.y > 0 && e.y < p.y - 40).sort((a, b) => b.y - a.y)[0];
  const aimX = w.boss.active ? w.boss.x : target ? target.x : 340;
  let best = -Infinity;
  let mv: [number, number] = [0, 0];
  for (let k = 0; k < 9; k++) {
    const mx = k === 8 ? 0 : Math.round(Math.cos((k * Math.PI) / 4) * 8) / 8;
    const my = k === 8 ? 0 : Math.round(Math.sin((k * Math.PI) / 4) * 8) / 8;
    let s = rnd() * 5;
    for (const t of [0.12, 0.25, 0.4]) {
      const x = Math.max(36, Math.min(644, p.x + mx * 340 * t));
      const y = Math.max(60, Math.min(774, p.y + my * 340 * t));
      for (const b of w.bullets) {
        if (b.fromPlayer) continue;
        const d = Math.hypot(b.x + b.vx * t - x, b.y + b.vy * t - y);
        if (d < b.radius + 13) s -= 60 / Math.sqrt(t);
      }
      for (const e of w.enemies) if (Math.hypot(e.x - x, e.y - y) < e.radius + 22) s -= 50;
      for (const h of w.hazards) {
        if (h.kind === 'barrier') s -= Math.max(0, Math.abs(x - h.gapX) - 60) * 0.15;
        if (h.kind === 'debris' && Math.hypot(h.x - x, h.y - y) < h.radius + 24) s -= 50;
        if (h.kind === 'beam' && Math.abs((x - h.x) * h.dy - (y - h.y) * h.dx) < 38) s -= 25;
      }
      if (t === 0.4) {
        s -= Math.abs(x - aimX) * 0.02 + Math.abs(y - 640) * 0.015;
        const pu = w.powerUps[0];
        if (pu) s -= Math.hypot(pu.x - x, pu.y - y) * 0.04;
      }
    }
    if (s > best) {
      best = s;
      mv = [mx, my];
    }
  }
  return mv;
}

function summary(w: E.CyberWorld, sounds: number): (number | string)[] {
  const b = w.boss;
  const p = w.player;
  const sum = { x: 0, y: 0, v: 0, ex: 0, ey: 0, hp: 0, h: 0 };
  for (const q of w.bullets) {
    sum.x += q.x;
    sum.y += q.y;
    sum.v += Math.abs(q.vx) + Math.abs(q.vy);
  }
  for (const e of w.enemies) {
    sum.ex += e.x;
    sum.ey += e.y;
    sum.hp += e.hp + Math.max(0, e.fireCooldown);
  }
  for (const h of w.hazards) sum.h += h.warn + h.y + (h.kind === 'barrier' ? h.gapX : h.x);
  const tg = E.getAttackTelegraphs(w);
  return [
    w.stage, w.stageTimer, w.score, w.combo, w.nextId, sounds, w.trauma,
    p.x, p.y, p.lives, p.shield, p.maxShield, p.weapon, p.weaponLevel, p.bombs, p.invulnTimer,
    w.bullets.length, sum.x, sum.y, sum.v, w.enemies.length, sum.ex, sum.ey, sum.hp,
    w.powerUps.length, w.hazards.length, sum.h, tg.length, tg.reduce((a, t) => a + t.progress + t.x, 0),
    b.form, b.phase, b.hp, b.x, b.y, b.leftTurret.hp, b.rightTurret.hp, b.dashState, b.maneuver,
    b.cannonState, b.cannonTimer, b.spiralAngle,
  ];
}

interface Flight {
  name: string;
  difficulty: E.Difficulty;
  options: Record<string, unknown>;
  /** frame times as fractions of a second (exact in both engines), repeated in order */
  dt: [number, number][];
  lives: number;
  start?: 'guardian1' | 'guardian2' | 'mech2' | 'mech3';
  level?: number;
  /** level 3 guns whenever the boss is up, so every flight reaches the end */
  rearm?: boolean;
  seconds: number;
  seed: number;
}

const FLIGHTS: Flight[] = [
  { name: 'normal', difficulty: 'normal', options: { skrypty: 3, intros: true }, dt: [[1, 60]], lives: 99, rearm: true, seconds: 700, seed: 11 },
  { name: 'easy', difficulty: 'easy', options: { skrypty: 6, firewall: true, golden_silicon: true }, dt: [[1, 60], [1, 50], [31, 1000]], lives: 99, seconds: 700, seed: 23 },
  { name: 'hard', difficulty: 'hard', options: { skrypty: 3, flager_aegis: true, server_cooled: true }, dt: [[1, 60]], lives: 99, rearm: true, seconds: 900, seed: 37 },
  { name: 'defeat', difficulty: 'hard', options: { skrypty: 0, biological_reset: true }, dt: [[1, 30]], lives: 1, seconds: 200, seed: 5 },
  { name: 'guardian1', difficulty: 'normal', options: { skrypty: 0 }, dt: [[1, 60]], lives: 99, start: 'guardian1', level: 1, seconds: 110, seed: 41 },
  { name: 'guardian2', difficulty: 'hard', options: { skrypty: 4 }, dt: [[1, 60]], lives: 99, start: 'guardian2', level: 4, seconds: 90, seed: 43 },
  { name: 'mech2', difficulty: 'normal', options: { skrypty: 4 }, dt: [[1, 60]], lives: 99, start: 'mech2', level: 1, seconds: 60, seed: 47 },
  { name: 'mech3', difficulty: 'hard', options: { skrypty: 4 }, dt: [[1, 20], [1, 144]], lives: 99, start: 'mech3', level: 2, rearm: true, seconds: 60, seed: 53 },
];

for (const f of FLIGHTS) {
  seed = f.seed;
  const o = f.options as Record<string, never>;
  const w = E.createCyberWorld(o.skrypty ?? 0, o.firewall ?? false, o.server_cooled ?? false, o.biological_reset ?? false, {
    difficulty: f.difficulty,
    goldenSilicon: o.golden_silicon,
    flagerGpuAegis: o.flager_aegis,
    intros: o.intros,
  });
  w.player.lives = f.lives;
  if (f.start === 'guardian2') E.advanceToStage(w, 2);
  if (f.start?.startsWith('guardian')) skipToGuardian(w);
  if (f.start?.startsWith('mech')) {
    E.spawnWitekBoss(w);
    w.boss.entering = false;
    w.boss.y = w.boss.targetY;
    E.setBossMechPhase(w, f.start === 'mech3' ? 3 : 2, f.start === 'mech3' ? 0.33 : 0.6);
  }
  if (f.level) w.player.weaponLevel = f.level;
  const radio = createRadio({ flager: 'warm', witek: 'cold' } as never);
  const lines: string[] = [];
  // one entry per decision: [steps, moveX, moveY, bomb]
  const inputs: [number, number, number, number][] = [];
  const states: (number | string)[][] = [];
  let sounds = 0;
  let steps = 0;
  let time = 0;
  while (time < f.seconds && !w.defeated && !w.climaxReported) {
    if (f.rearm && w.boss.active) w.player.weaponLevel = Math.max(3, w.player.weaponLevel);
    const hold = 5 + Math.floor(rnd() * 5);
    const [mx, my] = pilot(w);
    const bomb = rnd() < 0.004 ? 1 : 0;
    inputs.push([hold, mx, my, bomb]);
    for (let i = 0; i < hold; i++) {
      const [num, den] = f.dt[steps % f.dt.length];
      const dt = num / den;
      E.stepCyberWorld(w, dt, {
        up: false, down: false, left: false, right: false, moveX: mx, moveY: my, fireHeld: true, bombPressed: i === 0 && bomb === 1,
      });
      const l = stepRadio(radio, w, Math.min(dt, 0.05));
      if (l) lines.push(`${steps}:${l.id}`);
      for (const s of w.pendingSounds) sounds += s.length;
      w.pendingFx.length = 0;
      steps++;
      time += dt;
      if (steps % 60 === 0) states.push(summary(w, sounds));
    }
  }
  states.push(summary(w, sounds));
  const { bestCombo, shipsLost, retries, easiest } = w.run;
  writeFileSync(
    `${out}${f.name}.json`,
    `${JSON.stringify({ ...f, steps, inputs, radio: lines, run: [bestCombo, shipsLost, retries, w.run.time, easiest], states }, (_, v) =>
      typeof v === 'number' && !Number.isInteger(v) && Math.abs(v) > 1e-6 ? Number(v.toPrecision(12)) : v
    )}\n`
  );
  console.log(f.name, `${steps} steps, stage ${w.stage}, boss ${w.boss.form}${w.boss.phase} ${Math.round(w.boss.hp)}`, w.defeated ? 'defeated' : w.climaxReported ? 'won' : 'time', `lost ${shipsLost}`, lines.length, 'lines');
}
