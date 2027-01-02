import * as THREE from 'three';
import {
  isTurningOnTheSpot,
  normalizeAngle,
  RUN_ANIM_SPEED_THRESHOLD,
  stoppingOffset,
  turnProgress,
  type LocomotionState,
} from '../game/locomotion';
import type { Manner } from '../game/manner';
import type { Sway, Thrown } from './balance';
import type { CustomGlbAnimator } from './customGlbRegistry';
import { HEEL_FIRST } from './motionLibrary';
import { RecordedMotion, type ActWish } from './motionMatching';
import { ReachLayer, type Posture, type ReachInput } from './reach';
import { resolveHumanoidRig, type HumanoidRig } from './proceduralGait';
import { WeightShift } from './weightShift';

/**
 * What the clips cannot know: where the ground is under Fagatka's feet and where she is about to
 * go. Runs every frame on top of the animation mixer:
 * - a foot that carries weight stays where it stands in the world, the leg bends to it;
 * - on the spot (turning, about-turn, coming to rest) the feet take real steps to their new places;
 * - head first, then shoulders: they turn towards the input before the hips do, and towards where
 *   the camera looks while she stands or strolls.
 * `animate` runs a whole frame. By hand: `before` ahead of the mixer and `after` behind it (the
 * mixer skips bones whose clip value did not change, so without the restore the corrections would
 * pile up).
 */

const DEG = Math.PI / 180;
/** How far head and shoulders turn from the hips. */
const HEAD_MAX = 62 * DEG;
const CHEST_MAX = 17 * DEG;
const CHEST_SHARE = 0.27;
/** Looking further back than this strains the neck: she looks ahead instead (and comes back in). */
const LOOK_GIVE_UP = 118 * DEG;
const LOOK_COME_BACK = 100 * DEG;
const PITCH_MAX = 16 * DEG;
/** Looking at a thing she bends her neck further. */
const WATCH_DOWN = 34 * DEG;
const WATCH_UP = 22 * DEG;

/** A foot this close to its place stays put (leg lengths, radians). */
const STAND_SLACK = 0.07;
const TURN_SLACK = 0.09;
const HEADING_SLACK = 16 * DEG;
/** How far a foot may be turned out ahead of the hips as it lands. */
const OPEN_MAX = 72 * DEG;
/** Below this speed a stop is stepped out instead of faded out (tiles/s). */
const SETTLE_SPEED = 1.5;
/** Lean against the motion she is braking (radians per tile/s) and how far ahead she plants for it. */
const BRAKE_LEAN = 0.075;
const BRAKE_LEAN_MAX = 0.2;
const PLANT_AHEAD = 0.11;
/** How far past its place a foot may come down when she stops (leg lengths). */
const PAST_MAX = 0.3;
/** Setting off she leans into it: how much the speed she has yet to gain counts against the above. */
const SET_OFF_LEAN = 1.9;
/** How far a heel may rise so the leg reaches (radians). */
const HEEL_RISE_MAX = 0.8;
/** The recording's own roll counted in, a foot never stands steeper on its toes than this. */
const STEEPEST = 1.25;
/** How straight the trailing leg gets before that (share of its length). */
const TRAILING_REACH = 0.988;
/** Further away than this a foot does not wait for the other one to land (leg lengths). */
const LEFT_BEHIND = 0.66;
/** How much wider she stands while a foot is dug in (leg lengths). */
const PIVOT_WIDER = 0.05;
/** How fast a freed foot closes in on the clip (1/s). */
const EASE_RATE = 17;
/** How fast its heel comes up to where the clip has it (1/s). */
const HEEL_RATE = 16;
/** A swinging foot clears the floor by this much at full speed (leg lengths). */
const CLEARANCE = 0.034;
/** A foot this low is on the ground, whatever the clip's own rounding (leg lengths). */
const GROUND_SLACK = 0.018;
/** A planted foot is let go when the clip has moved this far away from it. */
const LOCK_MAX = 0.24;
/** The same for the only foot she stands on, walking. */
const LOCK_MAX_ALONE = 0.3;
const LOCK_TURN_MAX = 55 * DEG;
/** The same with recordings: their feet land where the body is about to be, so they may stand longer. */
const LOCK_MAX_RECORDED = 0.26;
/** A standing foot turned further than this from the body turns on its ball, and how fast (1/s). */
const SWIVEL_FROM = 26 * DEG;
const SWIVEL_RATE = 11;
/** How fast a swinging foot takes to another landing place, 1/s. */
const LEAD_RATE = 30;
/** So much of its swing over, a foot that touches the floor stays there. */
const SWUNG = 0.92;
/** While the recording stands on it, a foot counts as down up to so many times the slack above. */
const STANDS_BELOW = 1.6;
/** Slower than this over the floor, a foot that is low stands (tiles/s). */
const SLOW = 1.8;
/** How far across the middle a foot may land (leg lengths). */
const CROSS_MAX = 0.02;
/** How fast a step under way follows when its place changes, 1/s. */
const PLACE_RATE = 24;
/** Left behind while the clip still stands on it, a foot steps after: how long and how high (leg lengths). */
const CATCH_UP = 0.17;
const CATCH_UP_LIFT = 0.06;

/** Her weight on braking legs: the hips give by this much of the braking (tiles for each tile/s²)... */
const GIVE = 0.0085;
const GIVE_MOST = 0.09;
/** Hips that are this low already (of their height at rest) do not give any more, and up to here they give in full. */
const GIVE_NOT_BELOW = 0.87;
const GIVE_IN_FULL = 0.95;
/** ...sink into it and come back: how fast (rad/s) and how much without bouncing (1: not at all). */
const GIVE_RATE = 10;
const GIVE_DAMPING = 0.8;
/** Braking harder than so is a wall, not her legs (tiles/s²). */
const BRAKES_MOST = 13;

/** From here on a leg gets straight ever more slowly, so that the knee neither locks nor snaps (share of its length). */
const SOFT_FROM = 0.99;
const SOFT_MOST = 0.998;

/**
 * Out of a straight leg a hair's breadth at the foot is a hand's breadth at the knee. Off the ground
 * the knee does not set off any faster than this (tiles/s²): the foot comes along a frame later.
 */
const KNEE_STARTS = 190;

/** How far the clip's knee must stand out of the line of the leg to be trusted (leg lengths). */
const KNEE_CLEAR = 0.12;
/** And how far in front of that line the knee is at least: between two recordings a leg may bend back. */
const KNEE_FORWARD = 0.04;

const UP = new THREE.Vector3(0, 1, 0);

export interface PlayerBodyInput {
  loco: LocomotionState;
  /** Direction of the movement input as a yaw, or null without input. */
  goYaw: number | null;
  /** Where the camera looks: yaw and pitch (+ down). Null when the view does not follow her. */
  look: { yaw: number; pitch: number } | null;
  /** Speed over the ground, tiles/s. */
  speed: number;
  /** Speed the input asks for, tiles/s (0 without input). */
  targetSpeed?: number;
  /** Somebody she turns to while she stands. */
  faceYaw?: number | null;
  /** She turns there without taking her time (see LocomotionInput). */
  quick?: boolean;
  /** She is worn out. */
  tired?: boolean;
  /** How she carries herself in this part of the story. */
  manner?: Manner;
  /** Something solid holds her back, whatever the input asks for: she stands against it. */
  held?: boolean;
  /** Her hand on a thing, and the recorded bend that takes it down to one that lies low. */
  reach?: ReachInput | null;
  act?: Omit<ActWish, 'wrist' | 'arm'> | null;
  /** Hands against a wall, and how she carries herself (see PlayerReactions). */
  brace?: readonly ReachInput[];
  posture?: Posture | null;
  /** Out of balance: her hips are off their place, and a foot goes after them (see Balance). */
  sway?: Sway | null;
  /** A recording that has part of her trunk and arms while she catches her balance. */
  thrown?: Thrown | null;
  /** Something she looks at, whatever else goes on, and how much (0..1). */
  watch?: { point: THREE.Vector3; weight: number } | null;
  /** A gesture or a scene drives head and trunk. */
  headBusy: boolean;
  /** A full-body clip (looking around) drives the feet as well. */
  feetBusy: boolean;
}

/** From the ball of the foot to the tip of the toes, and how gently a wall stops them (tiles). */
const TOE_ROOM = 0.07;
const WALL_SOFT = 0.05;

/** Speed below which she counts as standing (tiles/s). */
export const MOVING_SPEED = 0.08;

interface Step {
  t: number;
  dur: number;
  from: THREE.Vector3;
  /** Motion the foot already had, tiles/s. */
  speed: THREE.Vector3;
  fromHeading: number;
  /** How the foot was rolled when it left, against the body: from here it goes flat. */
  turn: THREE.Quaternion;
  /** How it was rolling then, rad/s; it runs out along the way. */
  roll: THREE.Vector3;
  lift: number;
  /** How far the foot opens ahead of the hips as it lands (follows a change of mind softly). */
  open: number;
  /** Where it is going to land and how it will point; follows a change of mind softly. */
  place: THREE.Vector3 | null;
  heading: number;
  /** How far past its place it is set down, against the motion she brakes (tiles, world). */
  past: THREE.Vector3;
}

interface Foot {
  side: 1 | -1;
  bones: HumanoidRig['left'];
  /** Rest pose: ankle and ball height, and the flat foot's rotation in body space. */
  restAnkleY: number;
  restBallY: number;
  restTurn: THREE.Quaternion;
  /** Ball to ankle in body space, foot flat. */
  restAnkle: THREE.Vector3;
  /** Where the ball is when the model just stands, in body space. */
  restBall: THREE.Vector3;
  /** Where the ball of the foot stands, and the foot's yaw against the clip's. */
  at: THREE.Vector3;
  heading: number;
  planted: boolean;
  /** It stands on its heel, the ball of the foot is still coming down. */
  onHeel: boolean;
  /** Seconds since it last took weight. */
  stood: number;
  /** 1: held flat by the step logic, 0: as the clip rolls it. */
  flat: number;
  step: Step | null;
  /** How the foot moves over the ground, tiles/s. */
  moving: THREE.Vector3;
  last: THREE.Vector3;
  /** The foot as it was shown, against the body, and how it rolls (rad/s). */
  shown: THREE.Quaternion;
  rolling: THREE.Vector3;
  /** How far the knee is out of the line from hip to ankle (tiles), and how fast that grows. */
  bend: { out: number; speed: number } | null;
  /** Taken over in mid-step just now, and what is left of the roll it had, in body space. */
  handed: boolean;
  rolled: THREE.Quaternion | null;
  /** Heel raised to reach, radians. */
  heel: number;
  /** Where it stands when she has stood a while, in body space; null until she has. */
  stance: THREE.Vector3 | null;
  /** Stepping after the clip's standing foot: seconds since it left, and from how far. */
  catching: { t: number; gap: THREE.Vector3; heading: number } | null;
  /** Closing in on the clip, and how fast the gap changes. */
  eased: boolean;
  gapSpeed: THREE.Vector3;
  /** Where a swinging foot is taken: along the clip, to where the body will be. And its yaw against the clip's. */
  aim: THREE.Vector3;
  aimHeading: number;
  /** How much of its swing is over by the recording, 0..1; 1 while it stands, null when that is not known. */
  swung: number | null;
  /** How far that is from the clip's foot (x, yaw, z), and how fast it changes. */
  lead: THREE.Vector3;
  leadSpeed: THREE.Vector3;
  /** The clip's foot this frame, upright world space. */
  ball: THREE.Vector3;
  ankle: THREE.Vector3;
  turn: THREE.Quaternion;
}

interface Saved {
  bone: THREE.Object3D;
  q: THREE.Quaternion;
}

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/** How long the leg gets for a foot this far from the hip (both as shares of its length). */
const softReach = (far: number) =>
  far <= SOFT_FROM ? far : SOFT_MOST - (SOFT_MOST - SOFT_FROM) * Math.exp((SOFT_FROM - far) / (SOFT_MOST - SOFT_FROM));

export class PlayerBody {
  private readonly rig: HumanoidRig;
  private readonly feet: [Foot, Foot];
  private readonly legLength: number;
  private readonly restHipsY: number;
  private readonly saved: Saved[];
  /** Recorded movement, once the recordings are loaded. */
  readonly recorded: RecordedMotion;
  readonly hands: ReachLayer | null;
  readonly shift: WeightShift;
  private readonly hipsPos = new THREE.Vector3();
  private changed = false;
  private ready = false;
  private drop = 0;
  /** How far her weight has pressed the hips down (tiles), and how fast that goes. */
  private readonly weight = { down: 0, speed: 0 };
  private lastPace = 0;
  private lean = new THREE.Vector2();
  private headYaw = 0;
  private headPitch = 0;
  private chestYaw = 0;
  private gaveUp = false;
  /** The foot that catches her, and how far from its place it does (tiles, world). */
  private readonly caught = { foot: null as Foot | null, x: 0, z: 0 };
  /** Seconds she has stood still. */
  private still = 0;
  private stepSound = false;
  private readonly lastPos = new THREE.Vector3();

  private readonly pos = new THREE.Vector3();
  private readonly yawQ = new THREE.Quaternion();
  private readonly flatten = new THREE.Quaternion();
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly v3 = new THREE.Vector3();
  private readonly v4 = new THREE.Vector3();
  private readonly v5 = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly q1 = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly q3 = new THREE.Quaternion();
  private readonly q4 = new THREE.Quaternion();
  private readonly s1 = new THREE.Vector3();

  get hips(): THREE.Object3D {
    return this.rig.hips;
  }

  /** `pivot`: turned and tilted by the game, its origin on the floor; `model` hangs under it. */
  static create(pivot: THREE.Object3D, model: THREE.Object3D): PlayerBody | null {
    const rig = resolveHumanoidRig(model);
    return rig?.left.toe && rig.right.toe ? new PlayerBody(pivot, model, rig) : null;
  }

  private constructor(
    private readonly pivot: THREE.Object3D,
    private readonly model: THREE.Object3D,
    rig: HumanoidRig
  ) {
    this.rig = rig;
    pivot.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(pivot.matrixWorld).invert();
    const at = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv);
    const pivotQ = pivot.getWorldQuaternion(new THREE.Quaternion()).invert();
    const makeFoot = (side: 1 | -1, bones: HumanoidRig['left']): Foot => {
      const ankle = at(bones.foot);
      const ball = at(bones.toe!);
      return {
        side,
        bones,
        restAnkleY: ankle.y,
        restBallY: ball.y,
        restTurn: bones.foot.getWorldQuaternion(new THREE.Quaternion()).premultiply(pivotQ),
        restAnkle: ankle.clone().sub(ball),
        restBall: ball.clone(),
        at: new THREE.Vector3(),
        heading: 0,
        planted: false,
        onHeel: false,
        stood: 0,
        flat: 0,
        step: null,
        moving: new THREE.Vector3(),
        last: new THREE.Vector3(),
        shown: new THREE.Quaternion(),
        rolling: new THREE.Vector3(),
        bend: null,
        handed: false,
        rolled: null,
        heel: 0,
        stance: null,
        catching: null,
        eased: false,
        gapSpeed: new THREE.Vector3(),
        aim: new THREE.Vector3(),
        aimHeading: 0,
        swung: null,
        lead: new THREE.Vector3(),
        leadSpeed: new THREE.Vector3(),
        ball: new THREE.Vector3(),
        ankle: new THREE.Vector3(),
        turn: new THREE.Quaternion(),
      };
    };
    this.feet = [makeFoot(1, rig.left), makeFoot(-1, rig.right)];
    this.restHipsY = at(rig.hips).y;
    this.legLength =
      at(rig.left.thigh).distanceTo(at(rig.left.calf)) + at(rig.left.calf).distanceTo(at(rig.left.foot));
    this.hands = ReachLayer.create(rig, pivot);
    this.shift = new WeightShift(pivot, rig.hips, [rig.left.thigh, rig.right.thigh], this.legLength);
    this.saved = this.shift.bones.map((bone) => ({ bone, q: new THREE.Quaternion() }));
    const ballHeight = (this.feet[0].restBallY + this.feet[1].restBallY) / 2;
    this.recorded = new RecordedMotion(pivot, model, this.legLength, ballHeight);
  }

  /** Forget where the feet stand (another room, another model). */
  reset(): void {
    this.ready = false;
  }

  /** The foot that should leave the ground first when she walks off now. */
  get nextFoot(): 'left' | 'right' {
    const [l, r] = this.feet;
    if (l.step) return 'left';
    if (r.step) return 'right';
    return l.stood >= r.stood ? 'left' : 'right';
  }

  /** True once per step taken on the spot. */
  consumeStep(): boolean {
    const s = this.stepSound;
    this.stepSound = false;
    return s;
  }

  /** A whole frame: the clips, then the body on top. Returns true when a foot came down. */
  animate(animator: CustomGlbAnimator, dt: number, asked: Omit<PlayerBodyInput, 'feetBusy'>): boolean {
    const input = asked.held
      ? { ...asked, loco: { ...asked.loco, mode: 'stand' as const, speed: Math.min(asked.speed, asked.loco.speed) }, goYaw: null, targetSpeed: 0 }
      : asked;
    const { loco, speed } = input;
    this.before();
    animator.setTurn?.(
      isTurningOnTheSpot(loco)
        ? {
            kind: loco.mode === 'pivot' ? 'pivot' : 'turn',
            side: loco.turnTotal >= 0 ? 'left' : 'right',
            progress: turnProgress(loco),
          }
        : null
    );
    animator.setLeadFoot?.(this.nextFoot);
    animator.update(dt, speed > MOVING_SPEED, speed, speed >= RUN_ANIM_SPEED_THRESHOLD);
    const gesturing = animator.isOneShotActive?.() ?? false;
    const goal = input.act && input.reach ? this.hands?.goal(input.reach, loco.yaw) : undefined;
    this.recorded.update(
      dt,
      {
        loco, goYaw: input.goYaw, targetSpeed: input.targetSpeed ?? speed, faceYaw: input.faceYaw, quick: input.quick,
        tired: input.tired, manner: input.manner, thrown: input.thrown, act: goal ? { ...input.act!, ...goal } : null,
      },
      gesturing,
      input.act ? this.stanceNow(loco.yaw) : null
    );
    this.after(dt, { ...input, headBusy: input.headBusy || gesturing, feetBusy: gesturing });
    const heard = animator.consumeFootstep?.() ?? false;
    const walked = this.recorded.active ? this.recorded.consumeStep() : heard;
    return this.consumeStep() || walked;
  }

  /** The middle between her feet, as seen from her. */
  private stanceNow(yaw: number): { x: number; z: number } | null {
    if (!this.ready) return null;
    const [a, b] = this.feet.map((f) => f.step?.place ?? f.at);
    const x = (a.x + b.x) / 2 - this.pos.x;
    const z = (a.z + b.z) / 2 - this.pos.z;
    return { x: x * Math.cos(yaw) - z * Math.sin(yaw), z: x * Math.sin(yaw) + z * Math.cos(yaw) };
  }

  before(): void {
    if (this.changed) {
      for (const { bone, q } of this.saved) bone.quaternion.copy(q);
      this.rig.hips.position.copy(this.hipsPos);
      this.changed = false;
    }
    this.recorded.restore();
  }

  after(dt: number, input: PlayerBodyInput): void {
    for (const s of this.saved) s.q.copy(s.bone.quaternion);
    this.hipsPos.copy(this.rig.hips.position);
    this.changed = true;
    this.pivot.updateWorldMatrix(true, false);
    this.model.parent?.updateWorldMatrix(true, false);
    this.model.updateMatrixWorld(true);

    // Everything about the feet is worked out for an upright body: the tilt into a bend or against
    // the brakes belongs to the hips and up.
    this.pos.setFromMatrixPosition(this.pivot.matrixWorld);
    const yaw = input.loco.yaw;
    this.yawQ.setFromAxisAngle(UP, yaw);
    this.pivot.matrixWorld.decompose(this.v1, this.flatten, this.s1);
    this.flatten.invert().premultiply(this.yawQ);
    if (this.lastPos.distanceToSquared(this.pos) > 0.6) this.ready = false;
    this.lastPos.copy(this.pos);
    for (const f of this.feet) this.readFoot(f);

    if (!this.ready) {
      for (const f of this.feet) {
        f.at.copy(f.ball);
        f.heading = 0;
        f.planted = f.ball.y < f.restBallY + 0.02 * this.legLength;
        f.onHeel = false;
        f.step = null;
        f.catching = null;
        f.flat = 0;
        f.stood = 0;
        f.moving.set(0, 0, 0);
        f.rolling.set(0, 0, 0);
        f.bend = null;
        f.heel = 0;
        f.last.copy(f.ball);
        // Nothing is left of the place she was in: neither where the foot was going nor how fast.
        f.eased = false;
        f.gapSpeed.set(0, 0, 0);
        f.lead.set(0, 0, 0);
        f.leadSpeed.set(0, 0, 0);
        f.aim.copy(f.ball);
        this.lastAim[f.side === 1 ? 0 : 1].copy(f.ball);
      }
      this.lean.set(0, 0);
      this.weight.down = this.weight.speed = 0;
      this.shift.reset();
      this.lastPace = Math.hypot(input.loco.vx, input.loco.vz);
      this.lastYaw = yaw;
      this.ready = true;
    }
    this.rememberStance(dt, input);
    this.shift.apply(dt, this.standsAlone(input), this.feet.map((f) => f.at), input.headBusy);
    // Headings are kept against the clip, which turns with the body.
    const turned = normalizeAngle(yaw - this.lastYaw);
    this.lastYaw = yaw;

    this.aimFeet(dt, input);
    this.leanAgainst(dt, input);
    this.bearWeight(dt, input);
    if (input.sway) this.moveHips(input.sway.x, 0, input.sway.z);
    this.catchWith(input);
    this.turnTrunk(dt, input);
    if (input.feetBusy) this.followClip(dt);
    else if (this.onTheSpot(input)) this.stepOnTheSpot(dt, turned, input);
    else this.walk(dt, turned, input.speed);
    for (const f of this.feet) {
      this.lastAim[f.side === 1 ? 0 : 1].copy(f.aim);
      if (dt > 0) f.moving.subVectors(f.at, f.last).divideScalar(dt);
      f.last.copy(f.at);
    }
    this.placeLegs(dt, input);
    this.hands?.apply(dt, yaw, [...(input.reach ? [input.reach] : []), ...(input.brace ?? [])], input.posture, input.feetBusy);
  }

  private lastYaw = 0;

  /**
   * The stance of the standing clip on its own. Coming to a stop the clips still mix it with the
   * stride, and a foot aimed at that would be dragged along as the stride fades.
   */
  private rememberStance(dt: number, { loco, speed, feetBusy, act }: PlayerBodyInput): void {
    this.still = loco.mode === 'stand' && speed === 0 && !feetBusy && !act ? this.still + dt : 0;
    for (const f of this.feet) {
      if (this.still < 1 && (f.stance || this.still === 0)) continue;
      f.stance ??= new THREE.Vector3();
      f.stance.subVectors(f.ball, this.pos).applyQuaternion(this.q1.copy(this.yawQ).invert());
    }
  }

  /** Nothing moves her but the clip she stands in, and both feet are down. */
  private standsAlone({ reach }: PlayerBodyInput): boolean {
    return this.still > 0 && !reach && !this.recorded.active && this.feet.every((f) => f.planted);
  }

  private onTheSpot({ loco, speed }: PlayerBodyInput): boolean {
    return isTurningOnTheSpot(loco) || (loco.mode === 'stand' && speed < SETTLE_SPEED);
  }

  private readFoot(f: Foot): void {
    f.ball.setFromMatrixPosition(f.bones.toe!.matrixWorld).sub(this.pos).applyQuaternion(this.flatten).add(this.pos);
    f.bones.foot.matrixWorld.decompose(f.ankle, f.turn, this.s1);
    f.ankle.sub(this.pos).applyQuaternion(this.flatten).add(this.pos);
    f.turn.premultiply(this.flatten);
  }

  /** The clip owns the feet: whatever was left of a correction fades out. */
  private followClip(dt: number): void {
    for (const f of this.feet) {
      f.step = null;
      f.catching = null;
      f.planted = false;
      this.easeToClip(f, dt);
    }
  }

  /** On the move the clip steps; a foot that takes weight is held to the ground until it lifts. */
  private walk(dt: number, turned: number, speed: number): void {
    const slack = GROUND_SLACK * this.legLength;
    this.feet.forEach((f, i) => {
      if (f.step) {
        // The clip's own swing takes over a step half way.
        f.step = null;
        f.handed = true;
        f.planted = false;
      }
      // A swinging foot may brush the floor, it does not stand there.
      const swings = this.recorded.active && f.swung !== null && f.swung > 0.08 && f.swung < SWUNG;
      const down = f.ball.y < f.restBallY + slack && !swings;
      // Between two recordings a foot that stands in both may seem to lift a little.
      const stands = this.recorded.active && f.swung === 1 && f.ball.y < f.restBallY + STANDS_BELOW * slack;
      // On the heel first: the ball of the foot comes down while the foot already stands.
      const onHeel = this.recorded.active && f.swung === 1 && f.ball.y < f.restBallY + HEEL_FIRST * this.legLength && this.rollOf(f, f.turn) < 0;
      if (!onHeel) f.onHeel = false;
      if (f.catching) {
        this.catchUp(f, dt);
        return;
      }
      // Walking there is always a foot on the ground; only a run leaves it.
      const alone = speed < SETTLE_SPEED && !this.feet[1 - i].planted;
      if (f.planted) {
        const away = Math.hypot(f.at.x - f.ball.x, f.at.z - f.ball.z);
        const most = this.recorded.active ? LOCK_MAX_RECORDED : alone ? LOCK_MAX_ALONE : LOCK_MAX;
        const lost = away > most * this.legLength || Math.abs(f.heading) > LOCK_TURN_MAX;
        const lifted = !down && !stands && !f.onHeel;
        if ((lifted && !alone) || lost) f.planted = false;
        if (lost && down && this.recorded.active) {
          f.catching = { t: 0, gap: new THREE.Vector3().subVectors(f.at, f.ball), heading: f.heading };
          this.catchUp(f, dt);
          return;
        }
      }
      if (!f.planted) {
        this.easeToClip(f, dt);
        f.stood = 0;
        // Taken to the ground by the clip and by what is left of the correction.
        if ((stands || (down && (f.swung ?? 1) >= SWUNG)) && f.at.y < f.restBallY + 0.03 * this.legLength) f.planted = true;
        else if (onHeel && f.at.y < f.ball.y + 0.02 * this.legLength) f.planted = f.onHeel = true;
        return;
      }
      f.eased = false;
      f.heading -= turned;
      if (this.recorded.active) this.swivel(f, dt);
      f.stood += dt;
      f.flat *= Math.exp(-16 * dt);
      const height = THREE.MathUtils.clamp(f.ball.y, f.restBallY, f.onHeel ? f.ball.y : f.restBallY + slack);
      f.at.y = height + (f.at.y - height) * Math.exp((f.onHeel ? -40 : -20) * dt);
    });
  }

  /** Where a foot points (yaw). Read across it: on tiptoe the toes point down, and past that back. */
  private headingOf(f: Foot, turn: THREE.Quaternion): number {
    const across = this.v5.set(1, 0, 0).applyQuaternion(this.q4.copy(f.restTurn).invert().premultiply(turn));
    return Math.atan2(-across.z, across.x);
  }

  /** How far a foot is rolled forwards onto its toes, radians. */
  private rollOf(f: Foot, turn: THREE.Quaternion): number {
    const flat = this.q4.copy(f.restTurn).invert().premultiply(turn);
    const down = -this.v5.set(0, 0, 1).applyQuaternion(flat).y;
    return Math.atan2(down, this.v5.set(0, 1, 0).applyQuaternion(flat).y);
  }

  /** She has turned far over a standing foot: it turns after her on its ball. */
  private swivel(f: Foot, dt: number): void {
    const out = normalizeAngle(this.headingOf(f, f.turn) - this.lastYaw + f.heading);
    const over = Math.abs(out) - SWIVEL_FROM;
    if (over > 0) f.heading -= Math.sign(out) * over * (1 - Math.exp(-SWIVEL_RATE * dt));
  }

  /** Lifts a foot that was left behind and sets it down where the clip stands. */
  private catchUp(f: Foot, dt: number): void {
    const c = f.catching!;
    c.t += dt;
    const u = Math.min(1, c.t / CATCH_UP);
    const left = 1 - smooth(u);
    f.at.copy(f.aim).addScaledVector(c.gap, left);
    f.at.y = Math.max(f.at.y, f.restBallY) + Math.sin(Math.PI * u) * CATCH_UP_LIFT * this.legLength;
    f.heading = c.heading * left;
    f.stood = 0;
    f.eased = false;
    if (u < 1) return;
    f.catching = null;
    // Unless the recording has lifted it meanwhile.
    f.planted = (f.swung ?? 1) >= SWUNG;
  }

  /**
   * Brings the foot to where the clip has it without a jerk: the gap between them closes like a
   * critically damped spring that starts with the speed the foot had.
   */
  private easeToClip(f: Foot, dt: number): void {
    const was = this.lastAim[f.side === 1 ? 0 : 1];
    const gap = this.v1.subVectors(f.at, was);
    if (!f.eased) {
      f.eased = true;
      f.gapSpeed.copy(f.moving);
      if (dt > 0) f.gapSpeed.sub(this.v2.subVectors(f.aim, was).divideScalar(dt)).clampLength(0, 6);
    }
    const decay = Math.exp(-EASE_RATE * dt);
    const push = this.v2.copy(f.gapSpeed).addScaledVector(gap, EASE_RATE);
    f.gapSpeed.addScaledVector(push, -EASE_RATE * dt).multiplyScalar(decay);
    gap.addScaledVector(push, dt).multiplyScalar(decay);
    f.at.copy(f.aim).add(gap);
    // Blended in from standing, the clip hardly lifts a foot that already swings.
    const over = Math.hypot(f.moving.x, f.moving.z);
    const swift = this.recorded.active ? smooth((over - 0.1) / 0.8) : smooth((over - 0.4) / 1.6);
    // The recorded foot also brushes the floor half way: only the end of its swing takes it down.
    // And only over its place: further away it still has a step to finish.
    const astray = smooth((Math.hypot(gap.x, gap.z) / this.legLength - 0.05) / 0.1);
    const landing = f.swung === null ? 0 : smooth((f.swung - 0.8) / 0.2) * (1 - astray);
    f.at.y = Math.max(f.at.y, f.restBallY + swift * (1 - landing) * CLEARANCE * this.legLength);
    f.heading = f.aimHeading + (f.heading - f.aimHeading) * decay;
    f.flat *= Math.exp(-HEEL_RATE * dt);
  }

  /**
   * A recorded foot lands where the actor's body went. Hers turns sharper than his: the foot is
   * taken to where it belongs in the middle of its stance, so that she turns over it.
   */
  private aimFeet(dt: number, input: PlayerBodyInput): void {
    const next = this.feet.map((f) => this.recorded.landing(f.side));
    const times = [...new Set(next.flatMap((n) => (n ? [n.lands, n.middle] : [])))].sort((a, b) => a - b);
    const ways = times.length > 0 ? this.recorded.ahead({ ...input, targetSpeed: input.targetSpeed ?? input.speed }, times) : [];
    const decay = Math.exp(-LEAD_RATE * dt);
    this.feet.forEach((f, i) => {
      const n = next[i];
      f.swung = n ? n.progress : null;
      if (!n && this.recorded.active && dt > 0) {
        // The recording ends before it stands again: it stands once it is low and slow.
        const was = this.lastAim[i];
        f.swung = Math.hypot(f.ball.x + f.lead.x - was.x, f.ball.z + f.lead.z - was.z) < SLOW * dt ? 1 : 0;
      }
      const want = this.v1.set(0, 0, 0);
      if (n) {
        // Seen from her body as the foot lands, so that until then it swings with her.
        const lands = ways[times.indexOf(n.lands)];
        const middle = ways[times.indexOf(n.middle)];
        const yaw = input.loco.yaw + lands.yaw;
        const turn = middle.yaw - lands.yaw;
        const across = Math.min(0, f.side * n.ball.x + CROSS_MAX * this.legLength);
        const way = this.v2.set(middle.x - lands.x, 0, middle.z - lands.z).applyAxisAngle(UP, -yaw);
        want.set(n.ball.x - f.side * across, 0, n.ball.z).applyAxisAngle(UP, turn).add(way);
        want.sub(this.v2.copy(n.place).setY(0)).applyAxisAngle(UP, input.loco.yaw);
        want.y = THREE.MathUtils.clamp(turn - n.turn, -OPEN_MAX, OPEN_MAX);
        // Thrown to a side she steps there.
        if (input.sway) want.add(this.v2.set(input.sway.x, 0, input.sway.z));
        want.multiplyScalar(smooth(n.progress));
      }
      if (f.planted) {
        // It has landed: from here on it is measured from the clip's foot again.
        this.lastAim[i].x -= f.lead.x;
        this.lastAim[i].z -= f.lead.z;
        f.lead.set(0, 0, 0);
        f.leadSpeed.set(0, 0, 0);
      } else {
        // Follows a change of mind (another recording) without a jerk.
        const gap = this.v2.subVectors(f.lead, want);
        const push = this.v3.copy(f.leadSpeed).addScaledVector(gap, LEAD_RATE);
        f.leadSpeed.addScaledVector(push, -LEAD_RATE * dt).multiplyScalar(decay);
        f.lead.copy(want).add(gap.addScaledVector(push, dt).multiplyScalar(decay));
      }
      f.aim.set(f.ball.x + f.lead.x, f.ball.y, f.ball.z + f.lead.z);
      f.aimHeading = f.lead.y;
    });
  }

  private readonly lastAim = [new THREE.Vector3(), new THREE.Vector3()];

  /** Turning, digging in or settling: the feet step to where the body will need them. */
  private stepOnTheSpot(dt: number, turned: number, { loco, goYaw }: PlayerBodyInput): void {
    const L = this.legLength;
    const active = loco.mode === 'turn' || loco.mode === 'pivot';
    const left = active ? loco.turnTotal - loco.turnDone : 0;
    const way = Math.sign(loco.turnTotal) || 1;
    const dur = active ? (loco.mode === 'pivot' ? 0.2 : goYaw === null ? 0.27 : 0.21) : 0.27;

    for (const f of this.feet) {
      f.catching = null;
      f.eased = false;
      f.heading -= turned;
      if (!f.step) f.flat += (1 - f.flat) * (1 - Math.exp(-16 * dt));
      f.stood += dt;
    }
    // About to land as it is: it stands.
    for (const f of this.feet) {
      if (f.planted || f.step || !this.recorded.active || f.at.y > f.restBallY + GROUND_SLACK * L) continue;
      f.planted = true;
      f.stood = 0;
    }
    // Caught in the air: a foot comes down from where it is, the lower one first.
    const flying = this.feet.filter((f) => !f.planted && !f.step).sort((x, y) => x.at.y - y.at.y);
    const braking = Math.hypot(loco.slideX, loco.slideZ) > 1.2;
    flying.forEach((f, i) => {
      const time = dur * (i === 0 ? 1 : 1.6);
      // High enough to be set down, not dragged there.
      const lift = Math.max(0, 0.07 * L - (f.at.y - f.restBallY));
      const s = this.beginStep(f, time, lift, this.opening(time, left, loco));
      if (i > 0) return;
      if (braking) this.digIn(s, loco);
      else if (!active) {
        // Already ahead of its place: it is set down there and takes the last of the motion.
        const place = this.landing(f, time, left, 0, loco, this.v1);
        const over = (f.at.x - place.x) * Math.sin(loco.yaw) + (f.at.z - place.z) * Math.cos(loco.yaw);
        const past = THREE.MathUtils.clamp(over, 0, PAST_MAX * L);
        s.past.set(Math.sin(loco.yaw), 0, Math.cos(loco.yaw)).multiplyScalar(past);
      }
    });

    // Sliding on, she may leave a foot too far behind to wait for its turn.
    for (const f of this.feet) {
      if (!this.recorded.active || !f.planted || f.step) continue;
      if (Math.hypot(f.at.x - this.pos.x, f.at.z - this.pos.z) < LEFT_BEHIND * L) continue;
      this.beginStep(f, dur * 1.3, 0.07 * L, this.opening(dur * 1.3, left, loco));
    }

    // The next foot: on a turn the one on the inside opens first, otherwise the worse placed one.
    const [a, b] = this.feet;
    const busy = a.step ?? b.step;
    const overlap = active ? 0.62 : 1.01;
    if (!busy || busy.t / busy.dur > overlap) {
      const need = this.feet
        .filter((f) => !f.step)
        .map((f) => {
          const open = this.opening(dur, left, loco);
          const place = this.landing(f, dur, left, open, loco, this.v1);
          const off = Math.hypot(place.x - f.at.x, place.z - f.at.z) / L;
          const twist = Math.abs(normalizeAngle(this.turnAhead(dur, left, loco) + open - f.heading));
          const slack = active ? TURN_SLACK : STAND_SLACK;
          return { f, off, twist, open, needed: off > slack || twist > HEADING_SLACK };
        })
        .filter((n) => n.needed && n.f.stood > (active ? 0.05 : 0.12));
      if (need.length > 0) {
        const inner = need.find((n) => n.f.side === way);
        const fresh = this.feet.every((f) => !f.step) && Math.abs(loco.turnDone) < 0.35 * Math.abs(loco.turnTotal);
        const pick =
          active && fresh && inner ? inner : need.sort((x, y) => y.off + y.twist * 0.4 - x.off - x.twist * 0.4)[0];
        const lift = Math.min(0.13, 0.05 + pick.off * 0.12 + pick.twist * 0.03) * L;
        const s = this.beginStep(pick.f, dur, lift, pick.open);
        if (braking && loco.turnTime < 0.12) this.digIn(s, loco);
      }
    }

    for (const f of this.feet) {
      const s = f.step;
      if (!s) {
        f.at.y += (f.restBallY - f.at.y) * (1 - Math.exp(-20 * dt));
        continue;
      }
      s.t += dt;
      const u = Math.min(1, s.t / s.dur);
      f.flat = smooth(u * 1.15);
      const rest = Math.max(0, s.dur - s.t);
      s.open += (this.opening(rest, left, loco) - s.open) * (1 - Math.exp(-14 * dt));
      const place = this.landing(f, rest, left, s.open, loco, this.v1).add(s.past);
      const from = normalizeAngle(s.fromHeading - loco.yaw);
      const to = this.turnAhead(rest, left, loco) + s.open;
      if (s.place) {
        const follow = 1 - Math.exp(-PLACE_RATE * dt);
        s.place.lerp(place, follow);
        s.heading = normalizeAngle(s.heading - turned);
        s.heading += normalizeAngle(to - s.heading) * follow;
      } else {
        s.place = place.clone();
        s.heading = to;
      }
      place.copy(s.place);
      const k = smooth(u);
      // The motion it had runs out along the way instead of stopping dead.
      const run = u * (1 - u) * (1 - u) * s.dur;
      f.at.x = s.from.x + (place.x - s.from.x) * k + s.speed.x * run;
      f.at.z = s.from.z + (place.z - s.from.z) * k + s.speed.z * run;
      f.at.y = Math.max(
        f.restBallY + Math.sin(Math.PI * u) * CLEARANCE * L,
        s.from.y + (f.restBallY - s.from.y) * k + s.speed.y * run + Math.sin(Math.PI * u) * s.lift
      );
      // `fromHeading` is kept against the world, `heading` against the turning body.
      f.heading = from + (s.heading - from) * k;
      if (u >= 1) {
        f.step = null;
        f.planted = true;
        f.stood = 0;
        f.at.y = f.restBallY;
        if (active) this.stepSound = true;
      }
    }
  }

  /** Which foot goes after her hips: the one on that side or further back; ahead the one that is off the ground or has stood longer. */
  private catchWith({ sway, loco, feetBusy }: PlayerBodyInput): void {
    const { caught } = this;
    if (!sway?.foot || feetBusy) {
      caught.foot = null;
      return;
    }
    const { x, z } = sway.foot;
    caught.x = x;
    caught.z = z;
    if (caught.foot) return;
    const far = Math.max(1e-6, Math.hypot(x, z));
    const left = (x * Math.cos(loco.yaw) - z * Math.sin(loco.yaw)) / far;
    const ahead = (x * Math.sin(loco.yaw) + z * Math.cos(loco.yaw)) / far;
    const [l, r] = this.feet;
    if (Math.abs(left) > 0.5) caught.foot = left > 0 ? l : r;
    else if (ahead < 0) caught.foot = (l.stance ?? l.restBall).z < (r.stance ?? r.restBall).z ? l : r;
    else caught.foot = this.nextFoot === 'left' ? l : r;
  }

  private digIn(step: Step, { slideX, slideZ }: LocomotionState): void {
    step.past.set(slideX, 0, slideZ).setLength(PLANT_AHEAD);
  }

  private beginStep(f: Foot, dur: number, lift: number, open: number): Step {
    const speed = f.planted ? new THREE.Vector3() : f.moving.clone().clampLength(0, 6);
    // Coming down in full swing it does not brush the floor on its way: the motion it had takes it
    // at most half of the way down (see `run` in stepOnTheSpot, 4/27 at its peak).
    speed.y = Math.max(speed.y, (-0.5 * Math.max(0, f.at.y - f.restBallY)) / ((4 / 27) * dur));
    f.flat = 0;
    f.step = {
      t: 0,
      dur,
      from: f.at.clone(),
      speed,
      fromHeading: f.heading + this.lastYaw,
      turn: f.shown.clone(),
      roll: f.planted ? new THREE.Vector3() : f.rolling.clone().clampLength(0, 20),
      lift,
      open,
      place: null,
      heading: 0,
      past: new THREE.Vector3(),
    };
    f.planted = false;
    return f.step;
  }

  /** How far the body will still turn in `t` seconds. */
  private turnAhead(t: number, left: number, loco: LocomotionState): number {
    if (left === 0) return 0;
    const by = Math.max(Math.abs(loco.yawRate), 5) * t * Math.sign(left);
    return Math.abs(by) > Math.abs(left) ? left : by;
  }

  /** How far a foot landing in `t` seconds turns out ahead of the hips: towards the end, no split. */
  private opening(t: number, left: number, loco: LocomotionState): number {
    return THREE.MathUtils.clamp(left - this.turnAhead(t, left, loco), -OPEN_MAX, OPEN_MAX);
  }

  /** Where the ball of the foot lands: the clip's stance, turned the way the body will be. */
  private landing(
    f: Foot,
    t: number,
    left: number,
    open: number,
    loco: LocomotionState,
    out: THREE.Vector3
  ): THREE.Vector3 {
    const heading = this.turnAhead(t, left, loco) + open;
    // The recording's own feet are on their way somewhere; the clips have hers where they belong.
    const stance = f.stance ?? (this.recorded.active ? f.restBall : null);
    if ((loco.mode === 'stand' || this.recorded.active) && stance) out.copy(stance).applyQuaternion(this.yawQ);
    else out.subVectors(f.ball, this.pos);
    out.y = 0;
    if (loco.mode === 'pivot') {
      const wider = f.side * PIVOT_WIDER * this.legLength;
      out.x += Math.cos(loco.yaw) * wider;
      out.z -= Math.sin(loco.yaw) * wider;
    }
    out.applyQuaternion(this.q1.setFromAxisAngle(UP, heading));
    const stop = stoppingOffset(loco);
    out.x += this.pos.x + stop.x;
    out.z += this.pos.z + stop.z;
    if (this.caught.foot === f) {
      out.x += this.caught.x;
      out.z += this.caught.z;
    }
    return out;
  }

  /** Bends both legs to their feet; the hips sink when a leg would not reach. */
  private placeLegs(dt: number, { brace }: PlayerBodyInput): void {
    const goals = this.feet.map((f) => {
      const flatTurn = this.q2.copy(this.yawQ).multiply(f.restTurn);
      const turn = f.turn.clone();
      if (f.step) {
        const { turn: from, roll, t, dur } = f.step;
        const u = Math.min(1, t / dur);
        const by = roll.length() * u * (1 - u) * (1 - u) * dur;
        turn.copy(from);
        if (by > 1e-5) turn.premultiply(this.q3.setFromAxisAngle(this.v1.copy(roll).normalize(), by));
        turn.premultiply(this.yawQ);
      }
      turn.slerp(flatTurn, f.flat);
      this.handOver(f, turn, dt);
      this.rememberRoll(f, turn, dt);
      const spin = new THREE.Quaternion().setFromAxisAngle(UP, f.heading);
      turn.premultiply(spin);
      // Ball to ankle goes with the foot, however it is rolled.
      const arm = f.restAnkle.clone().applyQuaternion(this.q2.copy(f.restTurn).invert().premultiply(turn));
      return { ankle: this.beforeWall(f.at.clone(), brace).add(arm), turn, arm };
    });

    let need = 0;
    const lengths = this.feet.map((f, i) => {
      const hip = this.v1.setFromMatrixPosition(f.bones.thigh.matrixWorld);
      // Short of straight: a knee that locks snaps open again.
      this.liftHeel(f, goals[i], hip, this.legLength * TRAILING_REACH, dt);
      const flat = Math.hypot(goals[i].ankle.x - hip.x, goals[i].ankle.z - hip.z);
      const rise = hip.y - goals[i].ankle.y;
      const longest = this.legLength * softReach(Math.hypot(flat, rise) / this.legLength);
      need = Math.max(need, rise - Math.sqrt(Math.max(0, longest * longest - flat * flat)));
      return longest;
    });
    need = Math.min(need, 0.2 * this.legLength);
    this.drop = need > this.drop ? this.drop + (need - this.drop) * (1 - Math.exp(-40 * dt)) : this.drop + (need - this.drop) * (1 - Math.exp(-12 * dt));
    this.lowerHips(this.drop);
    this.feet.forEach((f, i) => this.placeLeg(f, goals[i].ankle, goals[i].turn, lengths[i], dt));
  }

  /** The wall under her hands stops her toes as well, however long the stride was. */
  private beforeWall(ball: THREE.Vector3, brace: PlayerBodyInput['brace']): THREE.Vector3 {
    const hand = brace?.[0];
    if (!hand?.into) return ball;
    const over = this.v1.subVectors(ball, hand.point).dot(hand.into) + TOE_ROOM;
    const back = over >= WALL_SOFT ? over : over <= -WALL_SOFT ? 0 : (over + WALL_SOFT) ** 2 / (4 * WALL_SOFT);
    // (She lets go with her hands: by then the feet stand clear of it.)
    return ball.addScaledVector(hand.into, -back * Math.min(1, 2 * hand.weight));
  }

  /** A foot taken over in mid-step keeps its roll and lets go of it bit by bit. */
  private handOver(f: Foot, turn: THREE.Quaternion, dt: number): void {
    if (f.step) f.rolled = null;
    else if (f.handed) f.rolled = turn.clone().premultiply(this.q1.copy(this.yawQ).invert()).invert().premultiply(f.shown);
    f.handed = false;
    if (!f.rolled) return;
    f.rolled.slerp(this.q1.identity(), 1 - Math.exp(-HEEL_RATE * dt));
    if (f.rolled.angleTo(this.q1.identity()) < 0.01) f.rolled = null;
    else turn.premultiply(this.q1.copy(this.yawQ).invert()).premultiply(f.rolled).premultiply(this.yawQ);
  }

  private rememberRoll(f: Foot, turn: THREE.Quaternion, dt: number): void {
    const now = turn.clone().premultiply(this.q1.copy(this.yawQ).invert());
    const by = this.q1.copy(f.shown).invert().premultiply(now);
    if (by.w < 0) by.set(-by.x, -by.y, -by.z, -by.w);
    const sin = Math.hypot(by.x, by.y, by.z);
    if (sin < 1e-6 || dt <= 0) f.rolling.set(0, 0, 0);
    else f.rolling.set(by.x, by.y, by.z).multiplyScalar((2 * Math.atan2(sin, by.w)) / (sin * dt));
    f.shown.copy(now);
  }

  /** A leg left behind rolls over the ball of its foot before the hips have to come down for it. */
  private liftHeel(
    f: Foot,
    goal: { ankle: THREE.Vector3; turn: THREE.Quaternion; arm: THREE.Vector3 },
    hip: THREE.Vector3,
    longest: number,
    dt: number
  ): void {
    const toes = this.lastYaw + f.heading;
    const axis = this.v3.set(Math.cos(toes), 0, -Math.sin(toes));
    // Only forwards over the toes.
    const toHip = this.v2.set(hip.x - f.at.x, 0, hip.z - f.at.z);
    const along = (toHip.x * Math.sin(toes) + toHip.z * Math.cos(toes)) / Math.max(1e-6, toHip.length());
    let want = 0;
    if (along > 0.2 && goal.ankle.distanceTo(hip) > longest) {
      const reachAt = (angle: number) =>
        this.v4.copy(goal.arm).applyAxisAngle(axis, angle).add(f.at).distanceTo(hip);
      let low = 0;
      want = HEEL_RISE_MAX;
      for (let i = 0; i < 8 && reachAt(HEEL_RISE_MAX) < longest; i++) {
        const mid = (low + want) / 2;
        if (reachAt(mid) > longest) low = mid;
        else want = mid;
      }
      want *= smooth((along - 0.2) / 0.5);
    }
    const room = Math.max(0, STEEPEST - this.rollOf(f, goal.turn));
    f.heel = Math.min(room, f.heel + (Math.min(want, room) - f.heel) * (1 - Math.exp(-28 * dt)));
    if (f.heel < 1e-3) return;
    goal.arm.applyAxisAngle(axis, f.heel);
    goal.turn.premultiply(this.q1.setFromAxisAngle(axis, f.heel));
    goal.ankle.copy(f.at).add(goal.arm);
  }

  /** Where the knee points: as the clip has it; a leg that is almost straight there goes by the foot. */
  private kneeWay(f: Foot): THREE.Vector3 {
    const { thigh, calf, foot } = f.bones;
    const hip = this.v1.setFromMatrixPosition(thigh.matrixWorld);
    const way = new THREE.Vector3().setFromMatrixPosition(calf.matrixWorld).sub(hip);
    const leg = this.v2.setFromMatrixPosition(foot.matrixWorld).sub(hip).normalize();
    way.addScaledVector(leg, -way.dot(leg));
    const out = normalizeAngle(this.headingOf(f, f.turn) - this.lastYaw) * 0.5 + this.lastYaw;
    const weak = 1 - smooth(way.length() / (KNEE_CLEAR * this.legLength));
    const ahead = this.v2.set(Math.sin(out), 0, Math.cos(out));
    way.addScaledVector(ahead, weak * KNEE_FORWARD * this.legLength);
    way.addScaledVector(ahead, Math.max(0, KNEE_FORWARD * this.legLength - way.dot(ahead)));
    return way.applyAxisAngle(UP, f.heading * 0.5);
  }

  private placeLeg(f: Foot, ankle: THREE.Vector3, turn: THREE.Quaternion, longest: number, dt: number): void {
    const { thigh, calf, foot } = f.bones;
    const way = this.kneeWay(f);
    // The knee points between the hips and the foot.
    this.turnBone(thigh, this.q3.setFromAxisAngle(UP, f.heading * 0.5));
    this.refresh(thigh, calf, foot);
    const hip = this.v1.setFromMatrixPosition(thigh.matrixWorld);
    const knee = this.v2.setFromMatrixPosition(calf.matrixWorld);
    const end = this.v3.setFromMatrixPosition(foot.matrixWorld);
    const u = this.v4.subVectors(hip, knee);
    const w = this.target.subVectors(end, knee);
    const a = u.length();
    const b = w.length();
    const wanted = THREE.MathUtils.clamp(ankle.distanceTo(hip), Math.abs(a - b) + 1e-4, Math.max(longest, SOFT_FROM * (a + b)));
    const d = this.easeKnee(f, a, b, wanted, dt);
    const want = Math.acos(THREE.MathUtils.clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
    const now = u.angleTo(w);
    const hinge = u.cross(w);
    if (hinge.lengthSq() > 1e-12) {
      this.turnBone(calf, this.q3.setFromAxisAngle(hinge.normalize(), want - now));
      this.refresh(calf, foot);
    }
    const from = this.v3.setFromMatrixPosition(foot.matrixWorld).sub(hip).normalize();
    const to = this.target.copy(ankle).sub(hip).normalize();
    this.turnBone(thigh, this.q3.setFromUnitVectors(from, to));
    this.refresh(thigh, calf, foot);
    // Round the line from hip to ankle until the knee points its way.
    way.addScaledVector(to, -way.dot(to));
    const bent = this.v3.setFromMatrixPosition(calf.matrixWorld).sub(hip);
    bent.addScaledVector(to, -bent.dot(to));
    if (way.lengthSq() > 1e-8 && bent.lengthSq() > 1e-8) {
      const side = this.v4.crossVectors(bent, way).dot(to);
      this.turnBone(thigh, this.q3.setFromAxisAngle(to, Math.atan2(side, bent.dot(way))));
      this.refresh(thigh, calf, foot);
    }
    // local = parent^-1 * world
    calf.matrixWorld.decompose(this.v4, this.q1, this.s1);
    foot.quaternion.copy(this.q1.invert()).multiply(turn);
    foot.updateMatrix();
    foot.updateMatrixWorld(true);
  }

  /** The length of a leg (thigh `a`, calf `b`) that is to be `d` long, its knee not jerked out of straight. */
  private easeKnee(f: Foot, a: number, b: number, d: number, dt: number): number {
    if (dt <= 0) return d;
    const bent = (long: number) => a * Math.sqrt(Math.max(0, 1 - ((a * a + long * long - b * b) / (2 * a * long)) ** 2));
    const out = bent(d);
    const was = f.bend;
    f.bend = { out, speed: was ? (out - was.out) / dt : 0 };
    if (!was || f.planted || f.bend.speed <= was.speed + KNEE_STARTS * dt) return d;
    f.bend.speed = was.speed + KNEE_STARTS * dt;
    const eased = Math.max(bent(SOFT_MOST * (a + b)), was.out + f.bend.speed * dt);
    f.bend.out = eased;
    return Math.sqrt(a * a - eased * eased) + Math.sqrt(b * b - eased * eased);
  }

  private refresh(...chain: THREE.Object3D[]): void {
    for (const o of chain) {
      o.updateMatrix();
      o.matrixWorld.multiplyMatrices(o.parent!.matrixWorld, o.matrix);
    }
  }

  /** Turns a bone (and what hangs on it) by a world rotation. */
  private turnBone(bone: THREE.Object3D, by: THREE.Quaternion): void {
    bone.parent!.matrixWorld.decompose(this.s1, this.q1, this.v4);
    bone.quaternion.premultiply(this.q1).premultiply(by).premultiply(this.q1.invert());
  }

  private lowerHips(by: number): void {
    this.moveHips(0, -by, 0);
  }

  private moveHips(x: number, y: number, z: number): void {
    if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 1e-4) return;
    this.v1.set(x, y, z);
    this.rig.hips.parent!.matrixWorld.decompose(this.v2, this.q1, this.s1);
    this.v1.applyQuaternion(this.q1.invert()).divide(this.s1);
    this.rig.hips.position.add(this.v1);
    this.rig.hips.updateMatrixWorld(true);
  }

  /** What stops her is her legs: they bend under the weight that wants to go on, and push it up again. */
  private bearWeight(dt: number, { loco, posture }: PlayerBodyInput): void {
    const pace = Math.hypot(loco.vx, loco.vz);
    // Turning round she ducks as it is.
    const brakes = dt > 0 && loco.mode === 'stand' ? THREE.MathUtils.clamp((this.lastPace - pace) / dt, 0, BRAKES_MOST) : 0;
    this.lastPace = pace;
    const { weight } = this;
    const goal = brakes * GIVE;
    for (let left = dt; left > 1e-6; left -= 1 / 240) {
      const step = Math.min(left, 1 / 240);
      weight.speed += (GIVE_RATE * GIVE_RATE * (goal - weight.down) - 2 * GIVE_DAMPING * GIVE_RATE * weight.speed) * step;
      weight.down += weight.speed * step;
    }
    const { hips } = this.rig;
    const height = (hips.matrixWorld.elements[13] - this.pivot.matrixWorld.elements[13]) / this.restHipsY;
    const room = THREE.MathUtils.clamp((height - GIVE_NOT_BELOW) / (GIVE_IN_FULL - GIVE_NOT_BELOW), 0, 1);
    this.lowerHips((THREE.MathUtils.clamp(weight.down, 0, GIVE_MOST) + (posture?.crouch ?? 0) * this.legLength) * room);
  }

  /** Hips and up tip back against the motion she brakes and into the one she starts. */
  private leanAgainst(dt: number, { loco, speed }: PlayerBodyInput): void {
    const own =
      loco.mode === 'stand' ? loco.speed * 0.6 : -SET_OFF_LEAN * THREE.MathUtils.clamp(loco.speed - speed, 0, 0.8);
    const x = loco.slideX + Math.sin(loco.yaw) * own;
    const z = loco.slideZ + Math.cos(loco.yaw) * own;
    const k = Math.min(BRAKE_LEAN, BRAKE_LEAN_MAX / Math.max(1e-6, Math.hypot(x, z)));
    const follow = 1 - Math.exp(-13 * dt);
    this.lean.x += (x * k - this.lean.x) * follow;
    this.lean.y += (z * k - this.lean.y) * follow;
    const angle = this.lean.length();
    if (angle < 1e-3) return;
    // up × (against the motion)
    this.v1.set(-this.lean.y, 0, this.lean.x).divideScalar(angle);
    this.turnBone(this.rig.hips, this.q2.setFromAxisAngle(this.v1, angle));
    this.rig.hips.updateMatrixWorld(true);
  }

  private turnTrunk(dt: number, { loco, goYaw, look, speed, headBusy, watch }: PlayerBodyInput): void {
    let head = 0;
    let pitch = 0;
    if (!headBusy) {
      const ahead =
        loco.mode === 'turn' || loco.mode === 'pivot'
          ? loco.turnTotal - loco.turnDone
          : goYaw === null
            ? 0
            : normalizeAngle(goYaw - loco.yaw);
      let view = 0;
      if (look) {
        const rel = normalizeAngle(look.yaw - loco.yaw);
        const off = Math.abs(rel);
        this.gaveUp = off > (this.gaveUp ? LOOK_COME_BACK : LOOK_GIVE_UP);
        if (!this.gaveUp) {
          view = rel;
          pitch = THREE.MathUtils.clamp(look.pitch, -PITCH_MAX, PITCH_MAX);
        }
      }
      // Where she is going counts more the harder she turns; running, she watches the way.
      const going = smooth((Math.abs(ahead) - 0.08) / 0.4);
      const stroll = 1 - 0.6 * smooth((speed - 1.5) / 0.8);
      head = ahead * going + view * stroll * (1 - going);
      pitch *= (1 - going) * stroll;
    }
    if (watch && watch.weight > 0) {
      const eyes = this.v1.setFromMatrixPosition(this.rig.head.matrixWorld);
      const x = watch.point.x - eyes.x;
      const z = watch.point.z - eyes.z;
      const far = Math.hypot(x, z);
      const yaw = far > 0.05 ? normalizeAngle(Math.atan2(x, z) - loco.yaw) : 0;
      const down = THREE.MathUtils.clamp(Math.atan2(eyes.y - watch.point.y, Math.max(0.2, far)), -WATCH_UP, WATCH_DOWN);
      if (Math.abs(yaw) < LOOK_GIVE_UP) {
        head += (yaw - head) * watch.weight;
        pitch += (down - pitch) * watch.weight;
      }
    }
    // The actor may look aside as well: together no further than a neck goes.
    const own = this.recorded.active ? this.recorded.headYaw : 0;
    head = THREE.MathUtils.clamp(head, -HEAD_MAX - Math.min(0, own), HEAD_MAX - Math.max(0, own));
    const chest = THREE.MathUtils.clamp(head * CHEST_SHARE, -CHEST_MAX, CHEST_MAX);
    const quick = loco.mode === 'turn' || loco.mode === 'pivot' ? 17 : 6.5;
    this.headYaw += (head - this.headYaw) * (1 - Math.exp(-quick * dt));
    this.headPitch += (pitch - this.headPitch) * (1 - Math.exp(-(watch ? 11 : 6) * dt));
    this.chestYaw += (chest - this.chestYaw) * (1 - Math.exp(-quick * 0.7 * dt));
    if (Math.abs(this.headYaw) + Math.abs(this.chestYaw) + Math.abs(this.headPitch) < 1e-3) return;

    const { spine, neck, head: headBone } = this.rig;
    this.q2.setFromAxisAngle(UP, this.chestYaw / spine.length);
    for (const b of spine) {
      this.turnBone(b, this.q2);
      this.refresh(b);
    }
    // The head's share of the turn comes on top of the chest's.
    const rest = this.headYaw - this.chestYaw;
    const parts = neck.length * 0.8 + 1.2;
    this.v1.set(Math.cos(loco.yaw + this.headYaw), 0, -Math.sin(loco.yaw + this.headYaw));
    neck.forEach((b) => {
      this.turnBone(b, this.q2.setFromAxisAngle(UP, (rest * 0.8) / parts));
      this.refresh(b);
    });
    this.q2.setFromAxisAngle(UP, (rest * 1.2) / parts);
    this.q2.premultiply(this.q3.setFromAxisAngle(this.v1, this.headPitch));
    this.turnBone(headBone, this.q2);
    this.rig.hips.updateMatrixWorld(true);
  }
}
