import * as THREE from 'three';
import type { SpeakerId } from '../assets/portraits';
import type { EpilogueStagingCue } from '../game/epilogue';
import { getCustomGlbClip, hasCustomGlbSlot, instantiateCustomGlb, type GlbTargetSlot } from './customGlbRegistry';
import { bakeDialogueGestureClips, type BakedGestureClip } from './dialogueGestureClips';
import { wearOn } from './flagerFace';
import { resolveHumanoidRig, type HumanoidRig } from './proceduralGait';
import { bakeKeyedClip, keyed, namedFingers, type PoseContext } from './prologueChoreography';

/**
 * Fagatka, Flager and Kondzio of the epilogue: their models, the movements only the epilogue has,
 * and who is where doing what in every line. `godot/game/epilogue.gd` plays the same clips (made by
 * scripts/godot/export-characters.ts) and has the same plan as `stageHeroes` below.
 */
export type HeroId = 'fagatka' | 'flager' | 'kondzio';
export const EPILOGUE_SLOTS = { fagatka: 'player', flager: 'flager', kondzio: 'hologram' } as const satisfies Record<HeroId, GlbTargetSlot>;

// ── Movements ────────────────────────────────────────────────────────────────────────────────────
// All in metres: x to the character's left, y up from the floor, z ahead of the root.

const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Top of the crates they sit on and of the table. */
const CRATE = 0.465;
const TABLE = 0.82;
/** The bicycle is a little big for him. */
export const BIKE_SCALE = 0.9;
/** His root is under the saddle, this far behind the middle of the bicycle. */
export const SADDLE_BACK = 0.24 * BIKE_SCALE;
/** From the root to the near edge of the table. */
const EDGE: Record<HeroId, number> = { fagatka: 0.305, flager: 0.245, kondzio: 0.225 };
/** Hands on the table, from the middle. */
const APART: Record<HeroId, number> = { fagatka: 0.22, flager: 0.27, kondzio: 0.27 };
/** Handle of the soldering iron on the table (x, z), where she reaches it. */
export const IRON = [0.36, -0.48] as const;
/** How long the pencil takes round the sector on the map, and one turn of the pedals (seconds). */
const ROUND = (2 * Math.PI) / 3.4;
const PEDALS = 1.2;

interface Body {
  hip: THREE.Vector3;
  hips: number;
  lean: number;
  head: number;
  yaw?: number;
}

function body(ctx: PoseContext, b: Body): void {
  ctx.setHips(b.hip, ctx.pitch(b.hips));
  const look = ctx.yaw(b.yaw ?? 0).multiply(ctx.pitch(b.head));
  ctx.trunk(ctx.yaw((b.yaw ?? 0) * 0.3).multiply(ctx.pitch(b.lean)), look);
}

const sides = [1, -1] as const;
const ankleY = (ctx: PoseContext, side: 1 | -1) => ctx.rest((side === 1 ? ctx.rig.left : ctx.rig.right).foot).y;

function feet(ctx: PoseContext, x: number, z: number, out = 9, apart = 0.05): void {
  for (const side of sides) {
    ctx.leg(side, at(side * x, ankleY(ctx, side), z - (side === 1 ? 0 : apart)), at(side * 0.12, 0.5, 1), ctx.yaw(side * out));
  }
}

interface Hand {
  wrist: THREE.Vector3;
  fingers: THREE.Vector3;
  palm: THREE.Vector3;
  /** Degrees per joint for index and middle, and for the other two. */
  curl?: readonly [number, number];
  thumb?: number;
  pole?: THREE.Vector3;
}

function hand(ctx: PoseContext, side: 1 | -1, h: Hand): void {
  ctx.arm(side, h.wrist, h.pole ?? at(side * 0.45, -1, -0.35));
  const frame = ctx.handTo(side, h.fingers, h.palm);
  if (!frame) return;
  const s = side === 1 ? ctx.rig.left : ctx.rig.right;
  const f = namedFingers(s.fingers);
  const [a, b] = h.curl ?? [14, 18];
  for (const chain of [f.index, f.middle]) ctx.curl(chain, [a], frame.curlAxis);
  for (const chain of [f.ring, f.little]) ctx.curl(chain, [b], frame.curlAxis);
  if (s.thumb) ctx.curl([s.thumb[0]], [h.thumb ?? 10], frame.thumbAxis);
}

const DOWN = at(0, -1, 0);
const wave = (t: number, period: number, shift = 0) => Math.sin((2 * Math.PI * t) / period + shift);

/** Leaning on the table with both hands; `hold` leaves out a hand that does something else. */
function atTable(ctx: PoseContext, who: HeroId, t: number, period: number, more: Partial<Body> = {}, hold: 1 | -1 | 0 = 0): void {
  const rest = ctx.restHips.y;
  const breath = wave(t, period, who === 'flager' ? 1.5 : 0);
  body(ctx, {
    hip: at(0.012 * wave(t, period, 2), rest - 0.035, -0.05),
    hips: 8, lean: (who === 'flager' ? 31 : 25) + breath * 0.9, head: 16 + breath, yaw: 7 * wave(t, period, 0.7),
    ...more,
  });
  feet(ctx, 0.13, -0.06, 9, 0.16);
  for (const side of sides) {
    if (side === hold) continue;
    hand(ctx, side, { wrist: at(side * APART[who], TABLE + 0.045, EDGE[who] + 0.06), fingers: at(-side * 0.25, -0.16, 1), palm: DOWN, curl: [3, 4], thumb: 4 });
  }
}

type Bake = { seconds: number; loop: boolean; fps?: number; pose: (ctx: PoseContext, t: number) => void };

const SIT = (ctx: PoseContext) => at(0, CRATE + 0.088, -0.03 * ctx.L);

function movesOf(who: HeroId): Record<string, Bake> {
  const table: Bake = { seconds: 6, loop: true, pose: (ctx, t) => atTable(ctx, who, t, 6) };
  if (who === 'fagatka') {
    return {
      // Elbow on the knee, a cigarette between two fingers, one drag each time round
      epi_sit_smoke: {
        seconds: 8,
        loop: true,
        pose: (ctx, t) => {
          const drag = keyed(t, [[2.6, 0], [3.6, 1], [4.7, 1], [5.9, 0]]);
          const breath = wave(t, 4);
          body(ctx, { hip: SIT(ctx), hips: 2, lean: 25 + breath - drag * 5, head: 3 - drag * 2 + breath * 0.5, yaw: keyed(t, [[0, 16], [1.2, 24], [2.6, 4], [5.9, 4], [7.2, 20], [8, 16]]) });
          feet(ctx, 0.15, 0.36, 12, 0.07);
          const mouth = ctx.headPoint(0, 0, 0).add(at(0.055, -0.185, 0.155));
          hand(ctx, 1, {
            wrist: at(0.13, 0.72, 0.39).add(at(0, breath * 0.004, 0)).lerp(mouth, drag),
            fingers: at(-0.35, 0.75, 0.55).lerp(at(-0.25, 0.95, -0.12), drag),
            palm: at(-0.55, 0.1, -0.75),
            curl: [7, 34], thumb: 16, pole: at(0.35, -1, 0.1),
          });
          hand(ctx, -1, { wrist: at(-0.13, 0.535, 0.2), fingers: at(0.2, -0.35, 1), palm: DOWN, curl: [14, 17] });
        },
      },
      epi_table: table,
      // The board goes to the middle of the map under her hand
      epi_slide: {
        seconds: 3.4,
        loop: false,
        pose: (ctx, t) => {
          const gone = 1 - (1 - THREE.MathUtils.clamp((t - BOARD_WAITS) / BOARD_TAKES, 0, 1)) ** 3;
          const out = keyed(t, [[0, 0], [BOARD_WAITS, 1], [2.3, 1], [3.2, 0]]);
          atTable(ctx, who, t, 6, { hip: at(0, ctx.restHips.y - 0.035, -0.05 + 0.07 * out * gone), lean: 25 + 22 * out * gone, head: 16 + 10 * out }, -1);
          const board = at(0.02, TABLE + 0.07 + (1 - gone) * 0.12, 0.88 - 0.34 + 0.38 * gone - 0.13);
          hand(ctx, -1, {
            wrist: at(-APART.fagatka, TABLE + 0.045, EDGE.fagatka + 0.06).lerp(board.add(at(-0.03, 0, 0)), out),
            fingers: at(0.25, -0.16, 1).lerp(at(0.15, -0.3, 1), out), palm: DOWN, curl: [8, 10],
          });
        },
      },
      // A tap of the iron on the table, and the hand stays on it
      epi_tap: {
        seconds: 2,
        loop: false,
        pose: (ctx, t) => {
          const tap = Math.sin(Math.min(1, t / 0.55) * Math.PI);
          atTable(ctx, who, t, 6, { head: 12 - 6 * keyed(t, [[0.5, 0], [1.2, 1]]) }, 1);
          hand(ctx, 1, {
            wrist: at(IRON[0] + 0.045, TABLE + 0.075 + tap * 0.075, IRON[1] + 0.88 - 0.065), fingers: at(-0.5, -0.45, 0.8), palm: at(-0.35, -1, -0.1), curl: [34, 38], thumb: 26,
          });
        },
      },
    };
  }
  if (who === 'flager') {
    return {
      epi_sit_rest: {
        seconds: 6,
        loop: true,
        pose: (ctx, t) => {
          const breath = wave(t, 6);
          body(ctx, { hip: SIT(ctx), hips: 0, lean: 21 + breath, head: 2 + breath * 0.6, yaw: -12 + 9 * wave(t, 6, 1) });
          feet(ctx, 0.17, 0.42, 12, 0.08);
          for (const side of sides) {
            hand(ctx, side, { wrist: at(side * 0.1, 0.6 + breath * 0.003, 0.4 - (side === 1 ? 0 : 0.03)), fingers: at(-side * 0.45, -0.75, 0.5), palm: at(-side * 0.8, -0.3, -0.4), curl: [16, 20] });
          }
        },
      },
      epi_table: table,
      // The notebook comes down on the table under his hand
      epi_slam: {
        seconds: 2.2,
        loop: false,
        pose: (ctx, t) => {
          const high = Math.max(0, 1 - t * 3.4) ** 2 * 0.28;
          const back = keyed(t, [[1.1, 0], [1.9, 1]]);
          atTable(ctx, who, t, 6, { lean: 31 - high * 40, head: 16 - high * 30 }, -1);
          hand(ctx, -1, {
            wrist: at(-0.17, TABLE + 0.085 + high, 0.48).lerp(at(-APART.flager, TABLE + 0.045, EDGE.flager + 0.06), back),
            fingers: at(0.1, -0.16, 1), palm: DOWN, curl: [4, 5], thumb: 4,
          });
        },
      },
    };
  }
  const pedal = (ctx: PoseContext, t: number) => {
    for (const side of sides) {
      const a = (2 * Math.PI * t) / PEDALS + (side === 1 ? 0 : Math.PI);
      const k = BIKE_SCALE;
      ctx.leg(side, at(side * 0.11, 0.36 * k + 0.13 * Math.cos(a) + ankleY(ctx, side), 0.16 * k + 0.13 * Math.sin(a) - 0.07), at(side * 0.1, 0.4, 1), ctx.pitch(8 - 8 * Math.cos(a)));
    }
  };
  const bars = (ctx: PoseContext) => {
    for (const side of sides) {
      hand(ctx, side, { wrist: at(side * 0.225, 0.95 * BIKE_SCALE + 0.045, 0.62 * BIKE_SCALE - 0.075), fingers: at(-side * 0.1, -0.35, 1), palm: at(0, -1, -0.35), curl: [44, 46], thumb: 30, pole: at(side * 0.7, -1, -0.2) });
    }
  };
  return {
    epi_ride: {
      seconds: PEDALS, loop: true, fps: 24,
      pose: (ctx, t) => {
        body(ctx, { hip: at(0.008 * wave(t, PEDALS), 0.91 * BIKE_SCALE + 0.085, 0.02), hips: 14, lean: 33, head: 4, yaw: 2 * wave(t, PEDALS) });
        pedal(ctx, t);
        bars(ctx);
      },
    },
    // Stopped: off the saddle, both feet on the ground
    epi_straddle: {
      seconds: 4, loop: true,
      pose: (ctx, t) => {
        body(ctx, { hip: at(0, ctx.restHips.y - 0.03, 0.14), hips: 8, lean: 20 + wave(t, 4), head: 2, yaw: 8 });
        feet(ctx, 0.17, 0.1, 8, 0.1);
        bars(ctx);
      },
    },
    epi_table: table,
    // Round and round the sector with the red pencil
    epi_trace: {
      seconds: ROUND * 2, loop: true, fps: 24,
      pose: (ctx, t) => {
        atTable(ctx, who, t, ROUND * 2, { hip: at(0, ctx.restHips.y - 0.05, 0.08), hips: 16, lean: 62, head: 34, yaw: 0 }, -1);
        const a = (2 * Math.PI * t) / ROUND;
        hand(ctx, -1, {
          wrist: at(-0.03 + 0.045 * Math.cos(a), TABLE + 0.08, 0.87 + 0.045 * Math.sin(a)), fingers: at(0.3, -0.5, 0.85), palm: at(0.55, -0.75, -0.2), curl: [22, 34], thumb: 24,
        });
      },
    },
  };
}

/** The board sets off this long after its line begins and takes so long (seconds). */
export const BOARD_WAITS = 0.7;
export const BOARD_TAKES = 1.3;

/** Gestures while they speak: over which clip, and under which name they go. */
const SPEAKS: Record<HeroId, ReadonlyArray<readonly [base: string, prefix: string, gestures: readonly BakedGestureClip[]]>> = {
  fagatka: [['epi_sit_smoke', 'epi_sit_', ['explain']], ['epi_table', 'epi_table_', ['explain', 'deny']]],
  flager: [['idle', 'epi_stand_', ['explain', 'question']], ['epi_sit_rest', 'epi_sit_', ['explain', 'question']], ['epi_table', 'epi_table_', ['explain', 'question']]],
  kondzio: [['idle', 'epi_stand_', ['explain', 'question']], ['epi_table', 'epi_table_', ['explain', 'question']]],
};

/** All the movements of the epilogue for a model in its bind pose, straight out of `instantiateCustomGlb`. */
export function bakeEpilogueClips(who: HeroId, root: THREE.Object3D, model: THREE.Object3D): THREE.AnimationClip[] {
  root.updateMatrixWorld(true);
  const rig: HumanoidRig | null = resolveHumanoidRig(model);
  if (!rig) return [];
  const clips = Object.entries(movesOf(who)).map(([name, m]) => bakeKeyedClip(root, rig, name, m.seconds, m.fps ?? 15, m.loop, m.pose));
  for (const [base, prefix, names] of SPEAKS[who]) {
    const under = clips.find((c) => c.name === base) ?? getCustomGlbClip(EPILOGUE_SLOTS[who], base, model);
    if (under) clips.push(...bakeDialogueGestureClips(root, rig, under, names, prefix));
  }
  return clips;
}

// ── What they carry ──────────────────────────────────────────────────────────────────────────────

const matt = (color: number, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });

/** A rolled cigarette between the index and the middle finger of her left hand; returns the ember. */
function cigarette(root: THREE.Object3D): THREE.Mesh {
  const cig = new THREE.Group();
  const roll = new THREE.Group();
  roll.position.set(0.006, -0.034, -0.012);
  roll.rotation.set(0, 0, -Math.PI / 2 + 0.15);
  const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0038, 0.075, 8), matt(0xefe7d6));
  paper.position.y = 0.02;
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff6a1a }));
  ember.position.y = 0.058;
  roll.add(paper, ember);
  cig.add(roll);
  wearOn(root, 'L_Index1', cig);
  return ember;
}

function pencil(root: THREE.Object3D): THREE.Object3D {
  const held = new THREE.Group();
  const wood = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.15, 6), matt(0xc22b2b, 0.65));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.018, 6), matt(0xd8b48a));
  wood.position.set(0.012, -0.05, 0.014);
  wood.rotation.set(0.5, 0, 0);
  tip.rotation.x = Math.PI;
  tip.position.y = -0.084;
  wood.add(tip);
  held.add(wood);
  wearOn(root, 'R_Index1', held);
  return held;
}

function backpack(root: THREE.Object3D, model: THREE.Object3D): THREE.Object3D {
  const pack = new THREE.Group();
  const canvas = matt(0x3e4430, 0.92);
  const dark = matt(0x35312a, 0.85);
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    pack.add(m);
  };
  root.updateMatrixWorld(true);
  const joint = model.getObjectByName('Spine02')!.getWorldPosition(new THREE.Vector3());
  const y = 1.17 - joint.y;
  const z = -0.25 - joint.z;
  box(0.34, 0.46, 0.2, canvas, 0, y, z);
  box(0.36, 0.12, 0.22, dark, 0, y + 0.19, z);
  box(0.1, 0.22, 0.13, dark, 0.2, y - 0.07, z);
  const worn = new THREE.Group();
  worn.add(pack);
  wearOn(root, 'Spine02', worn);
  return worn;
}

// ── On the stage ─────────────────────────────────────────────────────────────────────────────────

const FADE = 0.45;

/** A hero with a model: stands where the plan says and plays what it says. */
export class EpilogueHero {
  readonly root: THREE.Object3D;
  readonly ember: THREE.Mesh | null = null;
  readonly pack: THREE.Object3D | null = null;
  readonly pencil: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer;
  private clips = new Map<string, THREE.AnimationClip>();
  private playing = '';
  private action: THREE.AnimationAction | null = null;

  /** null without the model: then the blocks of the first version stand in. */
  static create(who: HeroId, evening: boolean): EpilogueHero | null {
    return hasCustomGlbSlot(EPILOGUE_SLOTS[who]) ? new EpilogueHero(who, evening) : null;
  }

  private constructor(private who: HeroId, evening: boolean) {
    const { root, model } = instantiateCustomGlb(EPILOGUE_SLOTS[who], null)!;
    for (const clip of bakeEpilogueClips(who, root, model)) this.clips.set(clip.name, clip);
    if (who === 'fagatka' && !evening) this.ember = cigarette(root);
    if (who === 'flager' && !evening) this.pack = backpack(root, model);
    if (who === 'kondzio' && evening) this.pencil = pencil(root);
    this.root = new THREE.Group();
    this.root.add(root);
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = true;
    });
    this.mixer = new THREE.AnimationMixer(model);
    this.model = model;
  }

  private model: THREE.Object3D;

  /** Goes over to a clip, unless it plays already; one that doesn't loop stays in its last pose. */
  play(name: string, loop = true, rate = 1, fade = FADE): void {
    if (name !== this.playing) {
      const clip = this.clips.get(name) ?? getCustomGlbClip(EPILOGUE_SLOTS[this.who], name, this.model);
      if (!clip) return;
      const next = this.mixer.clipAction(clip).reset();
      next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      next.clampWhenFinished = true;
      next.fadeIn(this.action ? fade : 0).play();
      this.action?.fadeOut(fade);
      this.action = next;
      this.playing = name;
    }
    this.action?.setEffectiveTimeScale(rate);
  }

  put(s: HeroStage): void {
    this.root.position.set(s.x, s.y ?? 0, s.z);
    this.root.rotation.y = s.yaw;
    this.play(s.clip, s.loop ?? true, s.rate ?? 1, s.fade ?? FADE);
  }

  update(dt: number): void {
    this.mixer.update(dt);
  }
}

// ── Who does what ────────────────────────────────────────────────────────────────────────────────

export interface HeroStage {
  x: number;
  y?: number;
  z: number;
  yaw: number;
  clip: string;
  loop?: boolean;
  rate?: number;
  fade?: number;
}

const smooth = (v: number) => {
  const u = THREE.MathUtils.clamp(v, 0, 1);
  return u * u * (3 - 2 * u);
};
const mix = THREE.MathUtils.lerp;

/** Speed of the walks at their own pace (metres a second). */
const HER_WALK = 0.91;
const HIS_WALK = 1.05;
/** The way to the tunnel once she is up: a curve round the crate. */
const WAY = [[-0.76, 0.67], [-1.3, 1.25], [-2.35, -1.2], [-3.4, -2.5]] as const;
const UP = 0.8;
const THERE = 5.2;

function bend(u: number): { x: number; z: number; yaw: number } {
  const v = 1 - u;
  const p = (i: 0 | 1) => v ** 3 * WAY[0][i] + 3 * v * v * u * WAY[1][i] + 3 * v * u * u * WAY[2][i] + u ** 3 * WAY[3][i];
  const d = (i: 0 | 1) => 3 * (v * v * (WAY[1][i] - WAY[0][i]) + 2 * v * u * (WAY[2][i] - WAY[1][i]) + u * u * (WAY[3][i] - WAY[2][i]));
  return { x: p(0), z: p(1), yaw: Math.atan2(d(0), d(1)) };
}

/** Shortest way round from one angle to another. */
const turn = (a: number, b: number, u: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u;

/** Where the bicycle is while he rides in, and where it leans afterwards. */
export const RIDE = { from: [8.2, 2.8], to: [2.55, 0.45], seconds: 4.2, yaw: Math.PI * 0.875 } as const;

const GESTURES: Record<HeroId, readonly string[]> = { fagatka: ['explain', 'deny'], flager: ['explain', 'question'], kondzio: ['explain', 'question'] };
/** They talk with their hands from here on, and again after so long (seconds). */
const FIRST_GESTURE = 0.9;
const NEXT_GESTURE = 4.6;
const GESTURE_TAKES = 2.2;

/** The clip of a speaker who stands, sits or leans in `base`. */
function talking(who: HeroId, speaker: SpeakerId, base: HeroStage, prefix: string, t: number): HeroStage {
  if (speaker !== who || t < FIRST_GESTURE) return base;
  const n = Math.floor((t - FIRST_GESTURE) / NEXT_GESTURE);
  if (t - FIRST_GESTURE - n * NEXT_GESTURE > GESTURE_TAKES) return base;
  const which = prefix === 'epi_sit_' && who === 'fagatka' ? 'explain' : GESTURES[who][n % 2];
  return { ...base, clip: prefix + which, loop: false, fade: 0.2 };
}

/** The farm by day, `t` seconds into a line; `sits`: Flager only now sits down. */
export function stageDay(cue: EpilogueStagingCue, speaker: SpeakerId, t: number, sits: boolean): Record<HeroId, HeroStage> {
  let fagatka: HeroStage = talking('fagatka', speaker, { x: -0.92, z: 0.36, yaw: 0.48, clip: 'epi_sit_smoke' }, 'epi_sit_', t);
  if (cue === 'fagatka_to_tunnel') {
    if (t < UP) {
      const u = smooth(t / UP);
      fagatka = { x: mix(-0.92, WAY[0][0], u), z: mix(0.36, WAY[0][1], u), yaw: 0.48, clip: 'idle_live', fade: UP };
    } else {
      const u = Math.min(1, (t - UP) / (THERE - UP));
      const way = bend(u);
      fagatka = { ...way, yaw: turn(0.48, way.yaw, smooth((t - UP) / 0.7)), clip: u < 1 ? 'walk_live' : 'idle_live', rate: u < 1 ? 4.35 / (THERE - UP) / HER_WALK : 1 };
    }
  }
  let flager: HeroStage = { x: 11.5, z: 4.2, yaw: -1.25, clip: 'idle' };
  if (cue === 'flager_approaching') {
    const u = Math.min(1, t / 5.4);
    flager = { x: mix(6.8, 1.15, u), z: mix(2.5, 0.85, u), yaw: turn(-1.855, -0.82, smooth((t - 4.7) / 0.9)), clip: u < 1 ? 'walk' : 'idle', rate: u < 1 ? 1.09 / HIS_WALK : 1 };
  } else if (cue === 'flager_arrived') {
    flager = talking('flager', speaker, { x: 1.15, z: 0.85, yaw: -0.82, clip: 'idle' }, 'epi_stand_', t);
  } else if (cue !== 'farm_establishing' && cue !== 'fagatka_crate') {
    const u = sits ? smooth(t / 0.9) : 1;
    flager = talking('flager', speaker, { x: mix(1.15, 0.92, u), z: mix(0.85, 0.48, u), yaw: mix(-0.82, -0.55, u), clip: 'epi_sit_rest', fade: u < 1 ? 0.9 : FADE }, 'epi_sit_', t);
  }
  let kondzio: HeroStage = talking('kondzio', speaker, { x: 2.15, z: 0.12, yaw: -0.95, clip: 'idle' }, 'epi_stand_', t);
  if (cue === 'kondzio_arriving') {
    const u = Math.min(1, t / RIDE.seconds);
    kondzio = {
      x: mix(RIDE.from[0], RIDE.to[0], u) - Math.cos(RIDE.yaw) * SADDLE_BACK, z: mix(RIDE.from[1], RIDE.to[1], u) + Math.sin(RIDE.yaw) * SADDLE_BACK,
      yaw: RIDE.yaw + Math.PI / 2, clip: u < 1 ? 'epi_ride' : 'epi_straddle',
    };
  }
  return { fagatka, flager, kondzio };
}

/** Round the table in the evening; `z` is where she stands now (she goes up to the table on her own). */
export function stageEvening(cue: EpilogueStagingCue, speaker: SpeakerId, t: number, z: number): Record<HeroId, HeroStage> {
  const wall = eveningGoal(cue) < -1;
  let fagatka: HeroStage = talking('fagatka', speaker, { x: 0, z, yaw: 0, clip: wall ? 'idle_live' : 'epi_table', fade: 0.7 }, 'epi_table_', t);
  if (cue === 'fagatka_pcb_reveal' && t < 3.4) fagatka = { ...fagatka, clip: 'epi_slide', loop: false };
  if (cue === 'fagatka_iron_tap') fagatka = { ...fagatka, clip: 'epi_tap', loop: false, fade: 0.12 };
  let flager = talking('flager', speaker, { x: 1.12, z: 0.05, yaw: -Math.PI / 2, clip: 'epi_table' }, 'epi_table_', t);
  if (cue === 'flager_notebook_slam' && t < 2.2) flager = { ...flager, clip: 'epi_slam', loop: false, fade: 0.1 };
  let kondzio = talking('kondzio', speaker, { x: -1.1, z: 0.12, yaw: Math.PI / 2, clip: 'epi_table' }, 'epi_table_', t);
  if (cue === 'kondzio_map_trace') kondzio = { ...kondzio, clip: 'epi_trace', loop: true };
  return { fagatka, flager, kondzio };
}

/** Where she stands in the cabin: by the window, or at the table once she has something to show. */
export const eveningGoal = (cue: EpilogueStagingCue) =>
  cue === 'cabin_establishing' || cue === 'kondzio_map_trace' || cue === 'flager_notebook_slam' ? -1.48 : -0.88;
