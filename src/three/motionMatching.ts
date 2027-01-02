import * as THREE from 'three';
import { normalizeAngle, RUN_ANIM_SPEED_THRESHOLD, stepLocomotion, type LocomotionState } from '../game/locomotion';
import type { Manner } from '../game/manner';
import type { Thrown } from './balance';
import {
  FEATURES, getMotionLibrary, LOOK_AHEAD, mirrorFeatures, SPIN_IN_LEGS, type MotionLibrary, type MotionTake,
} from './motionLibrary';

/**
 * Fagatka moves the way a recorded actor did. Several times a second the frame is looked up whose
 * pose is closest to hers and whose way ahead is closest to where the controls are about to take
 * her; the recording plays on from there. The movement itself stays with `stepLocomotion`: the
 * recording never decides where she goes, it is only played as fast as she moves.
 *
 * Runs behind the animation mixer: `restore` before it, `update` after it.
 */

/** Seconds between two searches while nothing changes. */
const SEARCH_EVERY = 0.12;
/** A search does not leave the recording that plays for less than this gain. */
const STAY = 0.9;
/** What a walk costs while she runs. */
const WRONG_GAIT = 14;
/** The same take again so soon costs this much, less and less over so many seconds. */
const AGAIN = 1.4;
const AGAIN_FOR = 3;
/** Frames this close to the one that plays are the same place in the recording. */
const SAME_PLACE = 8;
/** The last frames of a take are no place to start from. */
const TAIL = 8;
/** A stride may go round so often; from then on it costs more each time, until another takes over. */
const LAPS_BEFORE_BORED = 3;
const BORED = 0.8;
/** She rather goes where the recording lasts: what the end of a take costs, and from how many frames before it. */
const NEAR_END = 1.6;
const NEAR_END_FROM = 40;
/** How much slower or faster than recorded a take may play. */
const RATE_MIN = 0.72;
const RATE_MAX = 1.6;
/** Worn out she drags herself along; made to hurry she takes more steps, not longer ones. */
const RATE_MAX_TIRED = 2.1;
/** In a manner of her own it is the other way round: longer steps, not more of them. */
const RATE_MAX_MANNER = 1.05;
/** On the spot the actors take their time; she does not. */
const RATE_MAX_TURNING = 2.4;
/** Half-life of the difference to the old pose after a jump, seconds. */
const BLEND = 0.085;
const BLEND_TO_CLIP = 0.16;
/** How far the body may trail or lead where the controls have her (tiles), and how fast it catches up. */
const SLACK_MAX = 0.1;
const SLACK_BACK = 5;
/** After she stops, the recording settles her for this long before the standing clip takes over. */
const SETTLE = 0.5;

export interface MotionWish {
  loco: LocomotionState;
  /** Direction of the movement input as a yaw, or null without input. */
  goYaw: number | null;
  /** Speed the input asks for, tiles/s. */
  targetSpeed: number;
  /** Somebody she turns to while she stands. */
  faceYaw?: number | null;
  quick?: boolean;
  /** She is worn out and drags herself along. */
  tired?: boolean;
  /** How she carries herself; the walk of another manner is not hers. */
  manner?: Manner;
  /** She picks something up: a take asked for by name, posed by how far along she is. */
  act?: ActWish | null;
  /** Her balance goes: trunk, head and arms do this on top, the legs go on. */
  thrown?: Thrown | null;
}

/** A recorded bend that takes a hand down to a thing and up again. */
export interface ActWish {
  take: string;
  /** 1: with the left hand, -1: with the right one. */
  side: 1 | -1;
  /** Where her wrist is when she has the thing (world), and how far from the shoulder it may be. */
  wrist: THREE.Vector3;
  arm: number;
  /** How much of the way down, then up, is over, 0..1. */
  down: number;
  up: number;
}

/** How far she will have come in a while (world directions), turned, and the length of the way there. */
interface Way {
  x: number;
  z: number;
  yaw: number;
  far: number;
}

const UP = new THREE.Vector3(0, 1, 0);
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/** Where a foot that swings comes down, as recorded. */
export interface Landing {
  /** Seconds until it does, and until half of the time it then stands is over. */
  lands: number;
  middle: number;
  /** How much of the swing is over, 0..1; 1 while it stands. */
  progress: number;
  /** The ball of the foot in the middle of its stance, from the root of that moment (tiles, body space). */
  ball: THREE.Vector3;
  /** The same from the root as the foot lands, the way the actor went on. */
  place: THREE.Vector3;
  /** How much the actor turns between the two, radians. */
  turn: number;
}

/** Takes at a walking pace. */
const WALKS = new Set(['walk', 'turn', 'tired', 'sleepy', 'bold']);
/** Walks for one manner only. */
const MANNERS = new Set(['sleepy', 'bold']);
const isHers = ({ tag }: MotionTake, { tired, manner }: MotionWish) =>
  (tag === 'tired') === Boolean(tired) && (!MANNERS.has(tag) || tag === manner);
/** Recordings of setting off and of stopping: at a steady pace they make her steps uneven. */
const CHANGES_PACE = /_(start|stop)/;
const UNEVEN = 3;
/** Where there is a walk in her manner, the common one costs this much. */
const NOT_HER_MANNER = 5;
/** Within this much of the speed she wants, and going straight on, her pace is steady (tiles/s, rad/s). */
const STEADY = 0.12;
const STRAIGHT = 0.4;

/**
 * A bend sharper than these (rad/s), walking and running, is not looked for in the recordings: they
 * have none, and what comes closest are starts and stops. The feet are taken round it instead.
 */
const BEND_WALKING = 0.7;
const BEND_RUNNING = 0;
/** The way of the input keeps turning as it did (the camera follows her), but not for ever (seconds). */
const GO_ON_TURNING = 0.7;
/** Input that turns faster than this was not turned but pressed anew (rad/s). */
const PRESSED_ANEW = 9;
/** In a bend the shoulder stays this much higher than the hand (tiles). */
const SHOULDER_OVER = 0.26;
/** Thrown off balance: how much of it the hips turn with, and what stays as it is. */
const HIPS_SHARE = 0.4;
const LEGS = /Thigh|Calf|Foot|Toe/;
/** How fast the hips come over the feet in a bend, 1/s. */
const FEET_RATE = 12;

interface Bone {
  bone: THREE.Object3D;
  /** Rest rotation of the bone, and of its parent undone, in body space. */
  rest: THREE.Quaternion;
  parentRest: THREE.Quaternion;
  /** Where the recording began after a jump. */
  first: THREE.Quaternion;
  /** What the mixer had. */
  saved: THREE.Quaternion;
  /** What was shown last, and the frame before that. */
  shown: THREE.Quaternion;
  /** What is left of the old pose: a rotation vector, and how it changes. */
  off: THREE.Vector3;
  offSpeed: THREE.Vector3;
  /** How the shown pose moves, rad/s. */
  moving: THREE.Vector3;
}

export class RecordedMotion {
  /** The recording has the body; otherwise the clips have it (and the old pose may still fade). */
  active = false;

  private library: MotionLibrary | null = null;
  private bones: Bone[] = [];
  private readonly rests = new Map<string, { bone: THREE.Object3D; rest: THREE.Quaternion; parentRest: THREE.Quaternion }>();
  private readonly hipsSpace = new THREE.Matrix4();
  private readonly savedHips = new THREE.Vector3();
  private readonly shownHips = new THREE.Vector3();
  private readonly hipsOff = new THREE.Vector3();
  private readonly hipsOffSpeed = new THREE.Vector3();
  private readonly hipsMoving = new THREE.Vector3();
  private written = false;
  private begun = false;
  private blend = BLEND;

  private raise = 0;
  private head = 0;
  /** Where the head of the recording points against the body, radians. */
  headYaw = 0;

  /** Where in the library she is (a fraction of a frame counts), and whether it is seen in a mirror. */
  private frame = 0;
  private mirror = false;
  private rate = 1;
  private sinceSearch = 0;
  private stoodFor = SETTLE;
  /** How many times the stride that goes round has done so. */
  private laps = 0;
  private lastGo: number | null = null;
  private goBefore: number | null = null;
  /** How the direction of the input turns, rad/s. */
  private goRate = 0;
  private lastMode = 'stand';
  private lastTarget = 0;
  private readonly slack = new THREE.Vector2();
  private stepped = false;
  private sinceStep = 1;
  /** When each take was last on, by her own clock. */
  private time = 0;
  private playedAt: number[] = [];

  private readonly query = new Float32Array(FEATURES);
  private readonly queryMirror = new Float32Array(FEATURES);
  private readonly pose = new Float32Array(FEATURES);
  private turns: THREE.Quaternion[] = [];
  /** What throws her, how it turns the bones, and how much of it each one takes. */
  private thrown: Thrown | null = null;
  private thrownTurns: THREE.Quaternion[] = [];
  private shares: number[] = [];
  private readonly thrownHips = new THREE.Vector3();
  private readonly q1 = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly hips = new THREE.Vector3();

  /** Call while the model is in its rest pose. `leg` and `ballHeight` in tiles. */
  constructor(
    private readonly pivot: THREE.Object3D,
    private readonly model: THREE.Object3D,
    private readonly leg: number,
    private readonly ballHeight: number
  ) {
    pivot.updateWorldMatrix(true, true);
    const inv = pivot.getWorldQuaternion(new THREE.Quaternion()).invert();
    model.traverse((bone) => {
      if (!(bone as THREE.Bone).isBone || this.rests.has(bone.name)) return;
      this.rests.set(bone.name, {
        bone,
        rest: bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(inv),
        parentRest: bone.parent!.getWorldQuaternion(new THREE.Quaternion()).premultiply(inv),
      });
    });
  }

  /** Name of the take that plays, for tests and tuning. */
  get playing(): string {
    const lib = this.library;
    return lib && this.active ? `${lib.takes[lib.takeOf[Math.floor(this.frame)]].name}${this.mirror ? '*' : ''}` : '';
  }

  /** True once for every foot that came down. */
  consumeStep(): boolean {
    const s = this.stepped;
    this.stepped = false;
    return s;
  }

  /** Gives the bones back to the mixer (it skips those whose clip value did not change). */
  restore(): void {
    if (!this.written) return;
    for (const b of this.bones) b.bone.quaternion.copy(b.saved);
    this.bones[0].bone.position.copy(this.savedHips);
    this.written = false;
  }

  /**
   * `clipOwnsBody`: a gesture or a scene is playing on the whole body. `stance`: the middle between
   * her feet as seen from her (left, ahead), for a bend to be balanced over it.
   */
  update(dt: number, wish: MotionWish, clipOwnsBody: boolean, stance: { x: number; z: number } | null = null): void {
    if (!this.library && !this.bind()) return;
    for (const b of this.bones) b.saved.copy(b.bone.quaternion);
    this.savedHips.copy(this.bones[0].bone.position);
    if (dt <= 0) return;

    const { loco } = wish;
    this.watchInput(dt, wish.goYaw);
    this.thrown = clipOwnsBody || wish.act ? null : wish.thrown ?? null;
    this.stoodFor = loco.mode === 'stand' && loco.speed < 0.05 && wish.goYaw === null ? this.stoodFor + dt : 0;
    const take = clipOwnsBody || !wish.act ? undefined : this.library!.takes.find((t) => t.name === wish.act!.take);
    const acted = this.acting;
    if (take) this.stoodFor = SETTLE;
    else this.acting = null;
    // The recording keeps her until she has her balance back.
    const want = !clipOwnsBody && (take !== undefined || this.stoodFor < SETTLE || (this.active && this.thrown !== null));
    if (take) {
      this.active = true;
      this.perform(dt, take, wish.act!, loco.yaw, stance);
    } else if (want !== this.active || (want && acted)) {
      this.active = want;
      if (want) {
        this.readPose();
        this.slack.set(0, 0);
        this.rate = 1;
        this.search(wish, false);
        this.jump(BLEND);
      } else {
        this.jump(BLEND_TO_CLIP);
      }
    } else if (want) {
      this.play(dt, wish);
    }
    this.sinceStep += dt;
    this.time += dt;
    if (this.active) this.playedAt[this.library!.takeOf[Math.floor(this.frame)]] = this.time;
    this.show(dt);
  }

  /** Steering with the camera behind her, the input turns on and on. */
  private watchInput(dt: number, go: number | null): void {
    const by = go === null || this.goBefore === null ? 0 : normalizeAngle(go - this.goBefore) / dt;
    this.goBefore = go;
    if (go === null || Math.abs(by) > PRESSED_ANEW) this.goRate = 0;
    else this.goRate += (by - this.goRate) * (1 - Math.exp(-9 * dt));
  }

  /**
   * How far she will have come (world directions) and turned after each of `times` (seconds, going
   * up), if the controls go on as they do.
   */
  ahead({ loco, goYaw, targetSpeed, faceYaw, quick }: Omit<MotionWish, 'act'>, times: readonly number[]): Way[] {
    const s = { ...loco };
    const out: Way[] = [];
    let far = 0;
    let x = 0;
    let z = 0;
    let t = 0;
    let turned = 0;
    for (const until of times) {
      while (t < until - 1e-6) {
        const h = Math.min(0.05, until - t);
        const go = goYaw === null ? 0 : goYaw + this.goRate * GO_ON_TURNING * (1 - Math.exp(-(t + h) / GO_ON_TURNING));
        const was = s.yaw;
        stepLocomotion(
          s,
          {
            dirX: goYaw === null ? 0 : Math.sin(go), dirZ: goYaw === null ? 0 : Math.cos(go),
            targetSpeed: goYaw === null ? 0 : targetSpeed, faceYaw, quick,
          },
          h
        );
        turned += normalizeAngle(s.yaw - was);
        x += s.vx * h;
        z += s.vz * h;
        far += Math.hypot(s.vx, s.vz) * h;
        t += h;
      }
      out.push({ x, z, yaw: turned, far });
    }
    return out;
  }

  /** Where the recording has the foot (1 left, -1 right) stand next, or now; null when the take ends first. */
  landing(side: 1 | -1): Landing | null {
    const lib = this.library;
    if (!lib || !this.active) return null;
    const f = Math.min(lib.count - 1, Math.floor(this.frame));
    const k = (side === 1) !== this.mirror ? 0 : 1;
    const from = lib.stance[f * 4 + k * 2];
    const to = lib.stance[f * 4 + k * 2 + 1];
    if (from < 0) return null;
    const touch = Math.max(f, from);
    const middle = Math.max(f, Math.round((from + to) / 2));
    let left = f;
    const { start } = lib.takes[lib.takeOf[f]];
    while (left > start && ((lib.down[left - 1] >> k) & 1) === 0) left--;
    const sign = this.mirror ? -1 : 1;
    const pace = lib.fps * Math.max(0.3, this.rate);
    const at = middle * 6 + k * 3;
    const ball = new THREE.Vector3(lib.balls[at] * sign, lib.balls[at + 1], lib.balls[at + 2]).multiplyScalar(this.leg);
    const [x, z, yaw] = lib.root.subarray(touch * 3, touch * 3 + 3);
    const dx = (lib.root[middle * 3] - x) * this.leg;
    const dz = (lib.root[middle * 3 + 1] - z) * this.leg;
    const turn = (lib.root[middle * 3 + 2] - yaw) * sign;
    const place = ball.clone().applyAxisAngle(UP, turn);
    place.x += (dx * Math.cos(yaw) - dz * Math.sin(yaw)) * sign;
    place.z += dx * Math.sin(yaw) + dz * Math.cos(yaw);
    return {
      lands: Math.max(0, touch - this.frame) / pace,
      middle: Math.max(0, middle - this.frame) / pace,
      progress: from <= f ? 1 : (this.frame - left) / Math.max(1, from - left),
      ball, place, turn,
    };
  }

  private bind(): boolean {
    const lib = getMotionLibrary();
    if (!lib || !lib.bones.every((n) => this.rests.has(n))) return false;
    this.library = lib;
    this.bones = lib.bones.map((n) => {
      const { bone, rest, parentRest } = this.rests.get(n)!;
      return {
        bone, rest, parentRest,
        first: new THREE.Quaternion(), saved: new THREE.Quaternion(), shown: bone.quaternion.clone(),
        off: new THREE.Vector3(), offSpeed: new THREE.Vector3(), moving: new THREE.Vector3(),
      };
    });
    this.head = lib.bones.indexOf('Head');
    this.turns = lib.bones.map(() => new THREE.Quaternion());
    this.thrownTurns = lib.bones.map(() => new THREE.Quaternion());
    this.shares = lib.bones.map((n, i) => (i === 0 ? HIPS_SHARE : LEGS.test(n) ? 0 : 1));
    // Body space to the space of the hips' own position.
    const hipsParent = this.bones[0].bone.parent!;
    hipsParent.updateWorldMatrix(true, false);
    this.pivot.updateWorldMatrix(true, false);
    this.hipsSpace.copy(hipsParent.matrixWorld).invert().multiply(this.pivot.matrixWorld);
    this.shownHips.copy(this.bones[0].bone.position);
    this.setHeight();
    return true;
  }

  /** Her legs are not quite the actor's: raises the hips so that the feet that stand are on the floor. */
  private setHeight(): void {
    const lib = this.library!;
    const saved = this.bones.map((b) => b.bone.quaternion.clone());
    const hips = this.bones[0].bone.position.clone();
    const inv = this.pivot.matrixWorld.clone().invert();
    const toes = ['L_ToeBase', 'R_ToeBase'].map((n) => this.rests.get(n)!.bone);
    let off = 0;
    let count = 0;
    this.raise = 0;
    for (let f = 0; f < lib.count; f += 37) {
      if (lib.down[f] === 0 || lib.takes[lib.takeOf[f]].tag === 'act') continue;
      this.strike(f);
      this.bones[0].bone.updateWorldMatrix(true, true);
      toes.forEach((toe, k) => {
        if (((lib.down[f] >> k) & 1) === 0) return;
        off += this.v1.setFromMatrixPosition(toe.matrixWorld).applyMatrix4(inv).y - this.ballHeight;
        count++;
      });
    }
    this.raise = count > 0 ? -off / count : 0;
    this.bones.forEach((b, i) => b.bone.quaternion.copy(saved[i]));
    this.bones[0].bone.position.copy(hips);
    this.bones[0].bone.updateWorldMatrix(true, true);
  }

  private acting: { side: number; rising: boolean; first: number; low: number } | null = null;

  /** Puts her as far into a bend as she is, over her own feet. */
  private perform(dt: number, take: MotionTake, act: ActWish, yaw: number, stance: { x: number; z: number } | null): void {
    const lib = this.library!;
    // The shoulder that goes down in the recording.
    let arm = 0;
    let low = take.start;
    for (let f = take.start; f < take.end; f++) {
      for (const k of [0, 1]) {
        if (lib.shoulders[f * 6 + k * 3 + 1] < lib.shoulders[low * 6 + arm * 3 + 1]) [low, arm] = [f, k];
      }
    }
    this.mirror = (arm === 0) !== (act.side === 1);
    const side = this.mirror ? -1 : 1;
    // How far the middle between her feet is from the recorded one (left, ahead).
    const off = (f: number) => this.v2.set(
      (stance?.x ?? 0) - ((lib.balls[f * 6] + lib.balls[f * 6 + 3]) / 2) * side * this.leg,
      0,
      (stance?.z ?? 0) - ((lib.balls[f * 6 + 2] + lib.balls[f * 6 + 5]) / 2) * this.leg
    );
    const wrist = this.v1.setFromMatrixPosition(this.pivot.matrixWorld).negate().add(act.wrist).applyAxisAngle(UP, -yaw);
    // No deeper than the arm needs it.
    const far = (f: number) => {
      const { x, z } = off(f);
      return Math.hypot(
        lib.shoulders[f * 6 + arm * 3] * side * this.leg + x - wrist.x,
        lib.shoulders[f * 6 + arm * 3 + 1] * this.leg + this.raise - wrist.y,
        lib.shoulders[f * 6 + arm * 3 + 2] * this.leg + z - wrist.z
      );
    };
    let there = take.start;
    for (let f = take.start; f <= low && far(there) > act.arm; f++) {
      if (lib.shoulders[f * 6 + arm * 3 + 1] * this.leg + this.raise < wrist.y + SHOULDER_OVER) break;
      if (far(f) < far(there)) there = f;
    }
    const rising = act.up > 0;
    const begun = this.acting?.rising === rising && this.acting.side === act.side;
    let first = begun ? this.acting!.first : take.start;
    if (rising && !begun) {
      // Up from as low as she got.
      const height = (f: number) => lib.shoulders[f * 6 + arm * 3 + 1];
      const now = this.acting ? height(Math.floor(this.frame)) : height(low);
      first = low;
      while (first < take.end - 2 && height(first) < now) first++;
    }
    // While her feet are still on their way it changes with every step how deep that is.
    const deep = begun ? this.acting!.low + (there - this.acting!.low) * (1 - Math.exp(-FEET_RATE * dt)) : there;
    const at = rising ? first + (take.end - 1.001 - first) * smooth(act.up) : first + (deep - first) * smooth(act.down);
    const was = begun ? this.frame : first;
    this.rate = Math.max(0, at - was) / (dt * lib.fps);
    this.frame = at;
    const to = off(Math.floor(at));
    if (this.acting) {
      // Her feet may still be on their way: the hips follow them softly.
      const k = 1 - Math.exp(-FEET_RATE * dt);
      this.slack.x += (to.x - this.slack.x) * k;
      this.slack.y += (to.z - this.slack.y) * k;
    } else {
      this.slack.set(to.x, to.z);
    }
    if (!begun) {
      // Shown from the frame before, so that what the recording moves is known.
      this.frame = was;
      this.jump(BLEND);
    }
    this.acting = { side: act.side, rising, first, low: deep };
  }

  // ---- Choosing ------------------------------------------------------------------------------

  private play(dt: number, wish: MotionWish): void {
    const lib = this.library!;
    const { loco } = wish;
    this.follow(dt, wish);
    const before = Math.floor(this.frame);
    this.frame += dt * lib.fps * this.rate;
    const take = lib.takes[lib.takeOf[before]];
    const over = this.frame >= take.end - 1;
    if (over) this.frame = take.end - 1.001;
    this.listen(before, Math.floor(this.frame), Math.abs(loco.speed) > 0.3);
    if (take.stride && this.frame >= take.start + 2 * take.stride) {
      this.frame -= take.stride;
      this.laps++;
    }

    this.sinceSearch += dt;
    const turned = this.lastGo === null || wish.goYaw === null
      ? this.lastGo !== wish.goYaw
      : Math.abs(normalizeAngle(this.lastGo - wish.goYaw)) > 0.4;
    const news = turned || loco.mode !== this.lastMode || Math.abs(wish.targetSpeed - this.lastTarget) > 0.4;
    if (over || (news && this.sinceSearch > 0.05) || this.sinceSearch >= SEARCH_EVERY) {
      if (this.search(wish, !over)) this.jump(BLEND);
    }
  }

  /** A foot that comes down in the recording makes a sound. */
  private listen(from: number, to: number, moving: boolean): void {
    const { down } = this.library!;
    for (let f = from + 1; f <= to; f++) {
      if ((down[f] & ~down[f - 1]) !== 0 && moving && this.sinceStep > 0.2) {
        this.stepped = true;
        this.sinceStep = 0;
      }
    }
  }

  /** Plays the recording as fast as she moves; what is still between them the body gives way by. */
  private follow(dt: number, { loco, tired }: MotionWish): void {
    const lib = this.library!;
    const f = Math.floor(this.frame) * 3;
    const side = this.mirror ? -1 : 1;
    const own = Math.hypot(lib.speed[f], lib.speed[f + 1], lib.speed[f + 2] * SPIN_IN_LEGS);
    const speed = Math.hypot(loco.vx, loco.vz) / this.leg;
    const hers = Math.hypot(speed, loco.yawRate * SPIN_IN_LEGS);
    const onTheSpot = loco.mode === 'turn' || loco.mode === 'pivot' || (loco.mode === 'stand' && speed < 1);
    // Next to nothing against next to nothing plays as recorded.
    const inManner = MANNERS.has(lib.takes[lib.takeOf[f / 3]].tag);
    const most = onTheSpot ? RATE_MAX_TURNING : tired ? RATE_MAX_TIRED : inManner ? RATE_MAX_MANNER : RATE_MAX;
    const want = THREE.MathUtils.clamp((hers + 0.25) / (own + 0.25), RATE_MIN, most);
    this.rate += (want - this.rate) * (1 - Math.exp(-14 * dt));

    const s = Math.sin(loco.yaw);
    const c = Math.cos(loco.yaw);
    const left = loco.vx * c - loco.vz * s;
    const ahead = loco.vx * s + loco.vz * c;
    this.slack.x += (lib.speed[f] * side * this.rate * this.leg - left) * dt;
    this.slack.y += (lib.speed[f + 1] * this.rate * this.leg - ahead) * dt;
    this.slack.multiplyScalar(Math.exp(-SLACK_BACK * dt)).clampLength(0, SLACK_MAX);
  }

  /** Looks for the frame to go on from. Returns true when that is another place than now. */
  private search(wish: MotionWish, mayStay: boolean): boolean {
    const lib = this.library!;
    this.sinceSearch = 0;
    this.lastGo = wish.goYaw;
    this.lastMode = wish.loco.mode;
    this.lastTarget = wish.targetSpeed;
    const here = Math.min(lib.count - 1, Math.floor(this.frame));
    const { loco, targetSpeed } = wish;
    const steady =
      loco.mode === 'move' && targetSpeed > 0.5 && Math.abs(targetSpeed - loco.speed) < STEADY && Math.abs(loco.yawRate) < STRAIGHT;
    const own = lib.takes.some((take) => take.tag === wish.manner);
    const uneven = lib.takes.map(
      (take) =>
        (steady && CHANGES_PACE.test(take.name) ? UNEVEN : 0) +
        (own && take.tag === 'walk' && (steady || !CHANGES_PACE.test(take.name)) ? NOT_HER_MANNER : 0)
    );
    if (mayStay) {
      const at = here * FEATURES;
      if (this.mirror) mirrorFeatures(lib.features.subarray(at, at + FEATURES), this.pose);
      else this.pose.set(lib.features.subarray(at, at + FEATURES));
    }
    this.query.set(this.pose);
    this.lookAhead(wish);
    mirrorFeatures(this.query, this.queryMirror);

    let best = Infinity;
    const tedium = BORED * Math.max(0, this.laps - LAPS_BEFORE_BORED);
    // Suddenly well again, or in another mood: that was somebody else's walk.
    if (mayStay && isHers(lib.takes[lib.takeOf[here]], wish)) {
      best = Math.max(0, this.cost(here, this.mirror ? this.queryMirror : this.query, Infinity) - STAY + tedium + uneven[lib.takeOf[here]]);
    }
    let found = -1;
    let foundMirror = false;
    const running = Math.max(wish.targetSpeed, wish.loco.speed) >= RUN_ANIM_SPEED_THRESHOLD;
    const playing = lib.takeOf[here];
    const sharp = wish.loco.mode === 'pivot' || wish.loco.mode === 'turn';
    for (const [k, take] of lib.takes.entries()) {
      if (!isHers(take, wish)) continue;
      if (take.tag === 'act' || (take.tag === 'cut' && !sharp)) continue;
      const ran = !WALKS.has(take.tag);
      // At a walk nobody throws the arms about as at a run, however well the legs would fit.
      if (ran && !running) continue;
      const since = mayStay && k === playing ? Infinity : this.time - (this.playedAt[k] ?? -Infinity);
      const often = AGAIN * Math.max(0, 1 - since / AGAIN_FOR) + (k === playing ? tedium : 0);
      const base = (ran || !running ? 0 : WRONG_GAIT) + uneven[k] + often;
      const first = take.start + take.stride;
      const last = take.stride ? first + take.stride : take.end - TAIL;
      for (let f = first; f < last; f++) {
        const extra = base + (take.stride ? 0 : NEAR_END * Math.max(0, 1 - (take.end - f) / NEAR_END_FROM));
        // Back in the recording that plays, or its other side, is the same step again.
        const again = mayStay && k === playing ? AGAIN : 0;
        const own = extra + (this.mirror || f < here ? again : 0);
        const straight = this.cost(f, this.query, best - own) + own;
        if (straight < best) {
          best = straight;
          found = f;
          foundMirror = false;
        }
        const other = extra + (!this.mirror || f < here ? again : 0);
        const turned = this.cost(f, this.queryMirror, best - other) + other;
        if (turned < best) {
          best = turned;
          found = f;
          foundMirror = true;
        }
      }
    }
    if (found < 0) return false;
    if (mayStay && foundMirror === this.mirror && lib.takeOf[found] === playing) {
      const { stride } = lib.takes[playing];
      const off = Math.abs(found - here);
      if (Math.min(off, stride ? stride - off : off) < SAME_PLACE) return false;
    }
    if (lib.takeOf[found] !== playing) this.laps = 0;
    this.frame = found;
    this.mirror = foundMirror;
    return true;
  }

  /** Squared distance; gives up once it is worse than `limit`. */
  private cost(f: number, query: Float32Array, limit: number): number {
    const { features } = this.library!;
    const o = f * FEATURES;
    let sum = 0;
    for (let k = 0; k < 12; k++) {
      const d = features[o + k] - query[k];
      sum += d * d;
    }
    if (sum >= limit) return sum;
    for (let k = 12; k < FEATURES; k++) {
      const d = features[o + k] - query[k];
      sum += d * d;
    }
    return sum;
  }

  /** Where the controls will have taken her, if they stay as they are. */
  private lookAhead(wish: MotionWish): void {
    const { scale } = this.library!;
    const sin = Math.sin(wish.loco.yaw);
    const cos = Math.cos(wish.loco.yaw);
    const set = (k: number, value: number) => (this.query[k] = value * scale[k]);
    const sharp = wish.loco.mode === 'turn' || wish.loco.mode === 'pivot';
    const bend = Math.max(wish.targetSpeed, wish.loco.speed) >= RUN_ANIM_SPEED_THRESHOLD ? BEND_RUNNING : BEND_WALKING;
    this.ahead(wish, LOOK_AHEAD).forEach(({ x, z, yaw, far }, k) => {
      if (!sharp) {
        // As if she went as far in a gentler bend.
        const most = bend * LOOK_AHEAD[k];
        const off = far < 1e-4 ? 0 : normalizeAngle(Math.atan2(x, z) - wish.loco.yaw);
        const half = THREE.MathUtils.clamp(off, -most / 2, most / 2);
        const way = Math.abs(half) < 1e-3 ? far : (far * Math.sin(half)) / half;
        x = Math.sin(wish.loco.yaw + half) * way;
        z = Math.cos(wish.loco.yaw + half) * way;
        yaw = THREE.MathUtils.clamp(yaw, -most, most);
      }
      set(k * 2, (x * cos - z * sin) / this.leg);
      set(k * 2 + 1, (x * sin + z * cos) / this.leg);
      set(6 + k * 2, Math.sin(yaw));
      set(7 + k * 2, Math.cos(yaw));
    });
  }

  /** The pose the clips have her in, standing still. */
  private readPose(): void {
    const { scale } = this.library!;
    this.pivot.updateWorldMatrix(true, false);
    this.model.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(this.pivot.matrixWorld).invert();
    this.pose.fill(0);
    ['L_ToeBase', 'R_ToeBase'].forEach((name, k) => {
      this.v1.setFromMatrixPosition(this.rests.get(name)!.bone.matrixWorld).applyMatrix4(inv).divideScalar(this.leg);
      this.pose[15 + k * 3] = this.v1.x * scale[15];
      this.pose[16 + k * 3] = this.v1.y * scale[15];
      this.pose[17 + k * 3] = this.v1.z * scale[15];
    });
  }

  // ---- Showing -------------------------------------------------------------------------------

  /** From here on another pose is shown: what was on screen fades out instead of vanishing. */
  private jump(halfLife: number): void {
    this.blend = halfLife;
    this.jumped = true;
  }

  private jumped = false;

  private show(dt: number): void {
    const hipsBone = this.bones[0].bone;
    if (this.active) this.strike(this.frame);
    if (!this.begun) {
      this.begun = true;
      this.jumped = false;
      this.shownHips.copy(hipsBone.position);
      for (const b of this.bones) b.shown.copy(b.bone.quaternion);
    }
    if (this.jumped) {
      this.jumped = false;
      // What was shown a frame ago against where the new recording starts.
      this.hipsOff.subVectors(this.shownHips, hipsBone.position);
      this.hipsOffSpeed.copy(this.hipsMoving);
      for (const b of this.bones) {
        this.vectorOf(this.q1.copy(b.shown).multiply(this.q2.copy(b.bone.quaternion).invert()), b.off);
        b.offSpeed.copy(b.moving).clampLength(0, 12);
        b.first.copy(b.bone.quaternion);
      }
      if (this.active) {
        // The recording goes on by this frame; what moves with it need not fade.
        const first = this.v2.copy(hipsBone.position);
        const { takes, takeOf, fps } = this.library!;
        this.frame = Math.min(takes[takeOf[Math.floor(this.frame)]].end - 1.001, this.frame + dt * fps * this.rate);
        this.strike(this.frame);
        this.hipsOffSpeed.addScaledVector(this.v1.subVectors(hipsBone.position, first), -1 / dt);
        for (const b of this.bones) {
          this.vectorOf(this.q1.copy(b.bone.quaternion).multiply(this.q2.copy(b.first).invert()), this.v1);
          b.offSpeed.addScaledVector(this.v1, -1 / dt).clampLength(0, 14);
        }
      }
    }
    const y = (4 * Math.LN2) / this.blend / 2;
    const fade = Math.exp(-y * dt);
    const settle = (x: THREE.Vector3, speed: THREE.Vector3) => {
      this.v1.copy(speed).addScaledVector(x, y);
      x.addScaledVector(this.v1, dt).multiplyScalar(fade);
      speed.addScaledVector(this.v1, -y * dt).multiplyScalar(fade);
    };
    settle(this.hipsOff, this.hipsOffSpeed);
    hipsBone.position.add(this.hipsOff);
    this.hipsMoving.subVectors(hipsBone.position, this.shownHips).divideScalar(dt);
    this.shownHips.copy(hipsBone.position);
    for (const b of this.bones) {
      settle(b.off, b.offSpeed);
      const angle = b.off.length();
      if (angle > 1e-5) {
        b.bone.quaternion.premultiply(this.q1.setFromAxisAngle(this.v1.copy(b.off).divideScalar(angle), angle));
      }
      this.vectorOf(this.q1.copy(b.bone.quaternion).multiply(this.q2.copy(b.shown).invert()), b.moving).divideScalar(dt);
      b.shown.copy(b.bone.quaternion);
    }
    this.written = true;
  }

  /** Puts the bones into a frame of the recording, the feet at her own height. */
  private strike(frame: number): void {
    this.sample(frame, this.mirror, this.turns, this.hips);
    if (this.thrown) this.throwOver(this.thrown);
    this.toLocal();
    const face = this.v1.set(0, 0, 1).applyQuaternion(this.turns[this.head]);
    this.headYaw = Math.atan2(face.x, face.z);
    this.hips.multiplyScalar(this.leg);
    this.hips.x += this.slack.x;
    this.hips.z += this.slack.y;
    this.hips.y += this.raise;
    this.bones[0].bone.position.copy(this.hips).applyMatrix4(this.hipsSpace);
  }

  /** The recorded body turns hers over as far as it goes; her legs run on under it. */
  private throwOver({ take, at, much, mirror }: Thrown): void {
    const lib = this.library!;
    const t = lib.takes.find(({ name }) => name === take);
    if (!t) return;
    this.sample(Math.min(t.end - 1.001, t.start + at * lib.fps), mirror, this.thrownTurns, this.thrownHips);
    this.turns.forEach((q, i) => q.slerp(this.thrownTurns[i], much * this.shares[i]));
  }

  /** Reads a frame out of the library: rotations from the rest pose, and the hips from the root. */
  private sample(at: number, mirror: boolean, turns: THREE.Quaternion[], hips: THREE.Vector3): void {
    const lib = this.library!;
    const i = Math.floor(at);
    const u = at - i;
    const end = lib.takes[lib.takeOf[i]].end;
    const j = Math.min(end - 1, i + 1);
    const B = lib.bones.length;
    for (let b = 0; b < B; b++) {
      const k = mirror ? lib.twin[b] : b;
      const p = (i * B + k) * 4;
      const n = (j * B + k) * 4;
      const t = lib.turns;
      const same = t[p] * t[n] + t[p + 1] * t[n + 1] + t[p + 2] * t[n + 2] + t[p + 3] * t[n + 3] < 0 ? -u : u;
      const q = turns[b].set(
        t[p] * (1 - u) + t[n] * same, t[p + 1] * (1 - u) + t[n + 1] * same,
        t[p + 2] * (1 - u) + t[n + 2] * same, t[p + 3] * (1 - u) + t[n + 3] * same
      ).normalize();
      if (mirror) q.set(q.x, -q.y, -q.z, q.w);
    }
    const h = lib.hips;
    hips.set(
      h[i * 3] * (1 - u) + h[j * 3] * u, h[i * 3 + 1] * (1 - u) + h[j * 3 + 1] * u, h[i * 3 + 2] * (1 - u) + h[j * 3 + 2] * u
    );
    if (mirror) hips.x = -hips.x;
  }

  /** local = (parent's turn · parent's rest)⁻¹ · own turn · own rest */
  private toLocal(): void {
    const { parent } = this.library!;
    this.bones.forEach((b, i) => {
      const q = b.bone.quaternion.copy(b.parentRest);
      if (parent[i] >= 0) q.premultiply(this.turns[parent[i]]);
      q.invert().multiply(this.turns[i]).multiply(b.rest).normalize();
    });
  }

  /** Axis times angle of a rotation, the short way round. */
  private vectorOf(q: THREE.Quaternion, out: THREE.Vector3): THREE.Vector3 {
    const sign = q.w < 0 ? -1 : 1;
    const sin = Math.hypot(q.x, q.y, q.z);
    if (sin < 1e-7) return out.set(0, 0, 0);
    const angle = 2 * Math.atan2(sin, q.w * sign);
    return out.set(q.x, q.y, q.z).multiplyScalar((angle * sign) / sin);
  }
}
