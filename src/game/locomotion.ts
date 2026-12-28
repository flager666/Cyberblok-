/**
 * Pure locomotion & third-person chase camera math for CyberBlok 4.
 * Kept free of Three.js / DOM dependencies so it is 100% unit-testable.
 */

/**
 * Full-stick / WASD moves at a natural walking pace (~1.28 tiles/s for the 1.54-tile-tall Fagatka,
 * ~115 steps/min with the steps of livingWalk.ts) instead of the raw `BASE_MOVE_SPEED`, so the walk
 * looks unhurried.
 */
export const WALK_PACE_FACTOR = 0.58;
/** Sprint = UE5-style jog (~2.9 tiles/s), relative to the walking pace. */
export const SPRINT_SPEED_MULTIPLIER = 2.26;
export const SPRINT_DEBUFF_MULTIPLIER = 1.6;
export const RUN_ANIM_SPEED_THRESHOLD = 2.0;

/** Weight of the body, GTA-like: quick to answer, but nothing starts, turns or stops at once. */
export const GROUND_ACCELERATION = 7.5; // tiles/s²
/** Braking with the input released: constant part, and the part that grows with speed. */
export const BRAKING_DECELERATION = 6.0; // tiles/s²
export const BRAKING_FRICTION = 1.4; // 1/s

/** Top turning speed (rad/s) and how fast it builds up and dies down (rad/s²). */
export interface TurnTuning {
  rate: number;
  accel: number;
}
/** Turning on the spot: 90° in ~0.37 s, 180° in ~0.55 s. */
export const TURN_IN_PLACE: TurnTuning = { rate: 8.6, accel: 46 };
export const TURN_WALKING: TurnTuning = { rate: 6.0, accel: 42 };
export const TURN_RUNNING: TurnTuning = { rate: 4.5, accel: 30 };
/** Turning to face somebody, nobody pushing the stick. */
export const TURN_FACING: TurnTuning = { rate: 4.6, accel: 24 };
/** Running about-turn: after the foot is planted the body whips round. */
export const TURN_PIVOT: TurnTuning = { rate: 9.4, accel: 54 };

/** From standing, a turn larger than this is stepped round before walking off (radians). */
export const STEP_TURN_ANGLE = 0.87;
/** On the move, input further behind than this stops and turns instead of walking an arc. */
export const ABOUT_TURN_ANGLE = 2.0;
/** A running about-turn: how long the foot digs in before the body turns, and its braking. */
export const PIVOT_PLANT_SECONDS = 0.08;
export const PIVOT_BRAKING = 12; // tiles/s²
/** Braking of the old motion while she steps round on the spot. */
export const TURN_BRAKING = 12; // tiles/s²
/** Share of a turn that is left when she already moves off. */
const MOVE_OFF_LEFT = 0.36;

export interface Vec2 {
  x: number;
  y: number;
}

/**
 * Wraps an angle in radians to the range [-PI, PI].
 */
export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Converts screen-space input (inputX: right +, inputY: down/back +) into world XZ movement
 * relative to the current camera yaw.
 *
 * Camera convention:
 *   Camera sits behind the player along (+sin(camYaw), +cos(camYaw))
 *   and looks forward along (-sin(camYaw), -cos(camYaw)).
 *   When camYaw === 0: forward = (0, -1), right = (1, 0).
 */
export function computeCameraRelativeMove(
  inputX: number,
  inputY: number,
  camYaw: number
): { dx: number; dz: number; magnitude: number } {
  const rawLen = Math.hypot(inputX, inputY);
  if (rawLen < 1e-4) {
    return { dx: 0, dz: 0, magnitude: 0 };
  }

  const clampedMag = Math.min(1, rawLen);
  const nx = inputX / rawLen;
  const ny = inputY / rawLen;

  const sinY = Math.sin(camYaw);
  const cosY = Math.cos(camYaw);

  // forward = (-sinY, -cosY), right = (cosY, -sinY)
  // inputY < 0 is forward (up on stick / W), inputY > 0 is backward (down / S)
  const forwardAmount = -ny;
  const rightAmount = nx;

  const dx = rightAmount * cosY + forwardAmount * -sinY;
  const dz = rightAmount * -sinY + forwardAmount * -cosY;

  return { dx, dz, magnitude: clampedMag };
}

/**
 * Computes desired movement speed (tiles/s), UE5 analog-walk style:
 * - Light stick tilt (< 0.45): slow deliberate walk
 * - Full stick tilt / WASD: natural walk (`baseMoveSpeed * WALK_PACE_FACTOR`)
 * - Sprint held: jog (reduced when nuggetsyDebuff is active)
 *
 * `baseMoveSpeed` is the stat-driven speed from `getPlayerMoveSpeed` (ping bonus, debuffs).
 */
export function computeTargetSpeed(
  baseMoveSpeed: number,
  analogMagnitude: number,
  isSprinting: boolean,
  hasDebuff = false
): number {
  const mag = Math.max(0, Math.min(1, analogMagnitude));
  if (mag <= 0.01) return 0;

  // Smooth response curve: light stick gives a gentle slow walk (~0.4-0.65x), full stick = 1.0x
  const throttle = mag < 0.45 ? 0.4 + (mag / 0.45) * 0.25 : 0.65 + ((mag - 0.45) / 0.55) * 0.35;
  const sprintMult =
    isSprinting && mag >= 0.45
      ? hasDebuff
        ? SPRINT_DEBUFF_MULTIPLIER
        : SPRINT_SPEED_MULTIPLIER
      : 1.0;

  return baseMoveSpeed * WALK_PACE_FACTOR * throttle * sprintMult;
}

/**
 * - `stand`: no input (she may still be braking);
 * - `move`: walking or running where she faces, curving towards the input;
 * - `turn`: stepping round on the spot;
 * - `pivot`: running about-turn, one foot dug in.
 */
export type LocomotionMode = 'stand' | 'move' | 'turn' | 'pivot';

export interface LocomotionState {
  mode: LocomotionMode;
  /** Facing (+sin, +cos) and how fast it changes, rad/s. */
  yaw: number;
  yawRate: number;
  /** Speed along the facing, tiles/s. */
  speed: number;
  /** What is left of the old motion while she turns against it, tiles/s. */
  slideX: number;
  slideZ: number;
  /** Resulting velocity, tiles/s. */
  vx: number;
  vz: number;
  /** The turn or pivot in progress: signed whole angle, how much of it is done, seconds in it. */
  turnTotal: number;
  turnDone: number;
  turnTime: number;
  /** Speed at which a pivot started. */
  turnSpeed: number;
}

export interface LocomotionInput {
  /** World direction of the input; any length > 0 with `targetSpeed` > 0 means "go". */
  dirX: number;
  dirZ: number;
  targetSpeed: number;
  /** With no movement input: a yaw to turn to (somebody she talks to). */
  faceYaw?: number | null;
  /** She turns there as quickly as the controls would turn her, not as in a talk. */
  quick?: boolean;
  /** A wall stopped her last frame. */
  blocked?: boolean;
}

export function createLocomotionState(yaw = 0): LocomotionState {
  return {
    mode: 'stand',
    yaw,
    yawRate: 0,
    speed: 0,
    slideX: 0,
    slideZ: 0,
    vx: 0,
    vz: 0,
    turnTotal: 0,
    turnDone: 0,
    turnTime: 0,
    turnSpeed: 0,
  };
}

/** 0..1 through the turn or pivot in progress (by angle, not by time). */
export function turnProgress(s: LocomotionState): number {
  if (s.mode !== 'turn' && s.mode !== 'pivot') return 1;
  return s.turnTotal === 0 ? 1 : Math.max(0, Math.min(1, s.turnDone / s.turnTotal));
}

/**
 * True while the feet step round under her instead of walking: she has not moved off again yet.
 */
export function isTurningOnTheSpot(s: LocomotionState): boolean {
  return (s.mode === 'turn' && s.speed < 0.35) || (s.mode === 'pivot' && s.speed < 0.9);
}

/** How far she still travels before she stands still, if nothing changes (tiles). */
export function stoppingOffset(s: LocomotionState): { x: number; z: number } {
  const brake = s.mode === 'pivot' ? PIVOT_BRAKING : TURN_BRAKING;
  const slide = Math.hypot(s.slideX, s.slideZ) / (2 * brake);
  const own = s.mode === 'stand' ? s.speed / (2 * BRAKING_DECELERATION + BRAKING_FRICTION * s.speed) : 0;
  return {
    x: s.slideX * slide + Math.sin(s.yaw) * s.speed * own,
    z: s.slideZ * slide + Math.cos(s.yaw) * s.speed * own,
  };
}

/** Simulation step: small and fixed, so 30 and 120 frames per second turn and stop alike. */
const LOCOMOTION_STEP = 1 / 240;

/**
 * Advances how Fagatka moves by `dt` seconds, in place. She only ever moves where she faces: the
 * input turns her body, and the body takes the motion with it. Every turn can be redirected or
 * dropped half way.
 */
export function stepLocomotion(s: LocomotionState, input: LocomotionInput, dt: number): LocomotionState {
  const n = Math.max(1, Math.ceil(Math.max(0, dt) / LOCOMOTION_STEP - 1e-6));
  for (let i = 0; i < n; i++) stepOnce(s, input, Math.max(0, dt) / n);
  s.vx = Math.sin(s.yaw) * s.speed + s.slideX;
  s.vz = Math.cos(s.yaw) * s.speed + s.slideZ;
  return s;
}

function stepOnce(s: LocomotionState, input: LocomotionInput, h: number): void {
  const go = input.targetSpeed > 0 && Math.hypot(input.dirX, input.dirZ) > 1e-4;
  const face = !go && s.speed < 0.3 ? input.faceYaw ?? null : null;
  const wantYaw = go ? Math.atan2(input.dirX, input.dirZ) : face;
  let left = wantYaw === null ? 0 : normalizeAngle(wantYaw - s.yaw);

  if (s.mode === 'stand' || s.mode === 'move') {
    const off = Math.abs(left);
    if (go && off > ABOUT_TURN_ANGLE && s.speed > RUN_ANIM_SPEED_THRESHOLD * 0.85 && !input.blocked) {
      startTurn(s, 'pivot', left);
    } else if (go && off > (s.speed < 0.45 ? STEP_TURN_ANGLE : ABOUT_TURN_ANGLE)) {
      startTurn(s, 'turn', left);
    } else if (face !== null && off > 0.45) {
      startTurn(s, 'turn', left);
    } else {
      s.mode = go ? 'move' : 'stand';
    }
  }

  if (s.mode === 'turn' || s.mode === 'pivot') {
    s.turnTime += h;
    if (s.mode === 'pivot' && input.blocked) s.mode = 'turn';
    const way = Math.sign(s.turnTotal);
    if (wantYaw === null) {
      // Let go half way: she settles where the turn's momentum takes her.
      left = way * ((s.yawRate * s.yawRate) / (2 * TURN_IN_PLACE.accel));
    } else if (Math.sign(left) !== way && Math.abs(left) > 2.4) {
      // Nearly opposite: keep going round the way she started.
      left += way * Math.PI * 2;
    }
    if (Math.sign(left) !== way && Math.abs(left) > 0.3) {
      startTurn(s, 'turn', left);
    }
    const planted = s.mode === 'pivot' && s.turnTime < PIVOT_PLANT_SECONDS;
    const tuning = s.mode === 'pivot' ? TURN_PIVOT : face !== null && !input.quick ? TURN_FACING : TURN_IN_PLACE;
    const turned = planted ? 0 : turnBy(s, left, tuning, h);
    s.turnDone += turned;
    left -= turned;
    s.turnTotal = s.turnDone + left;

    const brake = (s.mode === 'pivot' ? PIVOT_BRAKING : TURN_BRAKING) * h;
    const slide = Math.hypot(s.slideX, s.slideZ);
    const keep = slide > brake ? (slide - brake) / slide : 0;
    s.slideX *= keep;
    s.slideZ *= keep;
    const nearly = Math.abs(left) < MOVE_OFF_LEFT * Math.abs(s.turnTotal);
    if (go && nearly) s.speed = Math.min(Math.max(s.speed, input.targetSpeed), s.speed + pushOff(s) * h);
    else if (!go) s.speed = braked(s.speed, h);

    if (Math.abs(left) < 0.03 && (wantYaw !== null || Math.abs(s.yawRate) < 0.3)) {
      s.mode = go ? 'move' : 'stand';
      s.speed = Math.max(0, s.speed + s.slideX * Math.sin(s.yaw) + s.slideZ * Math.cos(s.yaw));
      s.slideX = 0;
      s.slideZ = 0;
    }
    return;
  }

  if (go) {
    const running = Math.max(0, Math.min(1, (s.speed - 1.4) / 0.9));
    turnBy(
      s,
      left,
      {
        rate: TURN_WALKING.rate + (TURN_RUNNING.rate - TURN_WALKING.rate) * running,
        accel: TURN_WALKING.accel + (TURN_RUNNING.accel - TURN_WALKING.accel) * running,
      },
      h
    );
    // Sharp bends are taken slower.
    const bend = Math.max(0, Math.abs(left) - 0.35) / (ABOUT_TURN_ANGLE - 0.35);
    const target = input.targetSpeed * (1 - 0.55 * Math.min(1, bend));
    if (s.speed > target) s.speed = Math.max(target, braked(s.speed, h));
    else s.speed = Math.min(target, s.speed + GROUND_ACCELERATION * h);
  } else {
    // Small corrections while she stands: no steps, just a shift.
    turnBy(s, left, input.quick ? TURN_IN_PLACE : TURN_FACING, h);
    s.speed = braked(s.speed, h);
  }
}

function startTurn(s: LocomotionState, mode: 'turn' | 'pivot', angle: number): void {
  s.mode = mode;
  s.turnTotal = angle;
  s.turnDone = 0;
  s.turnTime = 0;
  s.turnSpeed = s.speed;
  // The motion she had carries on along its own line while the body turns.
  s.slideX += Math.sin(s.yaw) * s.speed;
  s.slideZ += Math.cos(s.yaw) * s.speed;
  s.speed = 0;
}

function pushOff(s: LocomotionState): number {
  return s.mode === 'pivot' ? 9 : GROUND_ACCELERATION;
}

function braked(speed: number, h: number): number {
  const next = speed - (BRAKING_DECELERATION + BRAKING_FRICTION * speed) * h;
  return next < 0.02 ? 0 : next;
}

/** Turns towards `left` radians away, speeding up and slowing down; returns the angle turned. */
function turnBy(s: LocomotionState, left: number, { rate, accel }: TurnTuning, h: number): number {
  if (Math.abs(left) < 1e-4 && Math.abs(s.yawRate) < accel * h) {
    s.yawRate = 0;
    s.yaw = normalizeAngle(s.yaw + left);
    return left;
  }
  // The fastest she may turn and still stop in time.
  const want = Math.sign(left) * Math.min(rate, Math.sqrt(2 * accel * 0.9 * Math.abs(left)));
  const change = Math.max(-accel * h, Math.min(accel * h, want - s.yawRate));
  s.yawRate += change;
  let by = s.yawRate * h;
  if (Math.sign(by) === Math.sign(left) && Math.abs(by) > Math.abs(left)) by = left;
  s.yaw = normalizeAngle(s.yaw + by);
  return by;
}

/** How much room she keeps to walls and things (tiles), and the least she makes do with to use one. */
const ROOM = [0.28, 0.24, 0.2, 0.16, 0.12];

/** The room she has at a spot, as far as she cares: 0 when she cannot stand there at all. */
export function roomAround(x: number, y: number, walkable: (tileX: number, tileY: number) => boolean): number {
  const fits = (m: number) =>
    walkable(Math.floor(x - m), Math.floor(y - m)) &&
    walkable(Math.floor(x + m), Math.floor(y - m)) &&
    walkable(Math.floor(x - m), Math.floor(y + m)) &&
    walkable(Math.floor(x + m), Math.floor(y + m));
  return ROOM.find(fits) ?? 0;
}

/**
 * Computes gentle auto-follow camera yaw rotation when the player steers laterally in TPP mode.
 * Avoids spinning 180 degrees when the player pulls straight backward toward the camera.
 */
export function computeTppAutoFollowYaw(
  currentCamYaw: number,
  playerYaw: number,
  inputX: number,
  inputY: number,
  speed: number,
  dt: number
): number {
  if (speed < 0.25) return currentCamYaw;

  // Don't whip the camera around when walking straight toward the camera
  const walkingStraightBack = inputY > 0.62 && Math.abs(inputX) < 0.35;
  if (walkingStraightBack) return currentCamYaw;

  // Player faces along (+sin(playerYaw), +cos(playerYaw)).
  // Camera looks along (-sin(camYaw), -cos(camYaw)), so behind-the-back camYaw = playerYaw + PI.
  const desiredCamYaw = normalizeAngle(playerYaw + Math.PI);
  const diff = normalizeAngle(desiredCamYaw - currentCamYaw);

  // Stronger follow when steering left/right, gentler when moving nearly straight ahead
  const steerWeight = Math.min(1, Math.abs(inputX) * 0.9 + 0.25);
  const speedWeight = Math.min(1, speed / 2.2);
  const followRate = 2.15 * steerWeight * speedWeight;
  const alpha = 1 - Math.exp(-followRate * Math.max(0, dt));

  return normalizeAngle(currentCamYaw + diff * alpha);
}

/**
 * Spring-arm camera collision: steps from the player's position toward the desired camera XZ
 * and pulls the camera inward if it would enter an unwalkable wall or leave the room bounds.
 */
export function computeCameraWallClamp(
  originX: number,
  originZ: number,
  desiredX: number,
  desiredZ: number,
  roomCols: number,
  roomRows: number,
  isTileBlocked: (tileX: number, tileZ: number) => boolean,
  minDistance = 1.05
): { x: number; z: number; hitFraction: number } {
  const vx = desiredX - originX;
  const vz = desiredZ - originZ;
  const totalDist = Math.hypot(vx, vz);
  if (totalDist < 1e-4) {
    return { x: desiredX, z: desiredZ, hitFraction: 1 };
  }

  const steps = Math.max(8, Math.ceil(totalDist / 0.22));
  const wallMargin = 0.38;
  let safeFraction = 1;

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sx = originX + vx * t;
    const sz = originZ + vz * t;

    const outOfBounds =
      sx < wallMargin ||
      sz < wallMargin ||
      sx > roomCols - wallMargin ||
      sz > roomRows - wallMargin;

    const tileBlocked =
      outOfBounds ||
      isTileBlocked(Math.floor(sx), Math.floor(sz)) ||
      isTileBlocked(Math.floor(sx - 0.16), Math.floor(sz)) ||
      isTileBlocked(Math.floor(sx + 0.16), Math.floor(sz)) ||
      isTileBlocked(Math.floor(sx), Math.floor(sz - 0.16)) ||
      isTileBlocked(Math.floor(sx), Math.floor(sz + 0.16));

    if (tileBlocked) {
      safeFraction = Math.max(0, (i - 1) / steps);
      break;
    }
  }

  const minFraction = Math.min(1, minDistance / totalDist);
  const clampedFraction = Math.max(minFraction, safeFraction);

  return {
    x: originX + vx * clampedFraction,
    z: originZ + vz * clampedFraction,
    hitFraction: clampedFraction,
  };
}
