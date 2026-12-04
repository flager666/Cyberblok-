/**
 * Pure locomotion & third-person chase camera math for CyberBlok 4.
 * Kept free of Three.js / DOM dependencies so it is 100% unit-testable.
 */

/**
 * Full-stick / WASD moves at a natural walking pace (~1.28 tiles/s for the 1.54-tile-tall Fagatka,
 * ~134 steps/min with her mocap walk's 1.15-tile stride) instead of the raw `BASE_MOVE_SPEED`, so
 * the walk cycle plays near its authored cadence instead of looking hurried.
 */
export const WALK_PACE_FACTOR = 0.58;
/** Sprint = UE5-style jog (~2.9 tiles/s), relative to the walking pace. */
export const SPRINT_SPEED_MULTIPLIER = 2.26;
export const SPRINT_DEBUFF_MULTIPLIER = 1.6;
export const RUN_ANIM_SPEED_THRESHOLD = 2.0;

/** UE5 CharacterMovement-like tuning, expressed in tiles. */
export const GROUND_ACCELERATION = 7.5; // tiles/s² (MaxAcceleration)
export const BRAKING_DECELERATION = 9.0; // tiles/s² (BrakingDecelerationWalking)
export const GROUND_FRICTION = 8.0; // GroundFriction: how fast velocity turns toward input
export const BRAKING_FRICTION = 4.0; // extra speed-proportional braking when input is released
/** RotationRate yaw (orient rotation to movement): ~515°/s walking, ~430°/s jogging. */
export const TURN_RATE_WALK = 9.0;
export const TURN_RATE_JOG = 7.5;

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
 * One step of UE5 `UCharacterMovementComponent::CalcVelocity` for walking, in tiles:
 * - with input: ground friction bends the velocity toward the input direction (no ice-skating on
 *   turns), then constant acceleration up to `maxSpeed`; overspeed (e.g. sprint released) brakes down;
 * - without input: constant braking deceleration plus speed-proportional braking friction.
 * `dirX/dirZ` is the world-space input direction (any length > 0 means "input held").
 */
export function stepCharacterVelocity(
  vx: number,
  vz: number,
  dirX: number,
  dirZ: number,
  maxSpeed: number,
  dt: number
): { vx: number; vz: number } {
  const step = Math.max(0, dt);
  const dirLen = Math.hypot(dirX, dirZ);
  let speed = Math.hypot(vx, vz);

  if (dirLen > 1e-4 && maxSpeed > 0) {
    const ax = dirX / dirLen;
    const az = dirZ / dirLen;

    const f = Math.min(1, step * GROUND_FRICTION);
    vx -= (vx - ax * speed) * f;
    vz -= (vz - az * speed) * f;
    speed = Math.hypot(vx, vz);

    if (speed > maxSpeed) {
      const newSpeed = Math.max(maxSpeed, speed - (BRAKING_DECELERATION + BRAKING_FRICTION * speed) * step);
      vx *= newSpeed / speed;
      vz *= newSpeed / speed;
    } else {
      vx += ax * GROUND_ACCELERATION * step;
      vz += az * GROUND_ACCELERATION * step;
      const s = Math.hypot(vx, vz);
      if (s > maxSpeed) {
        vx *= maxSpeed / s;
        vz *= maxSpeed / s;
      }
    }
    return { vx, vz };
  }

  if (speed < 1e-3) return { vx: 0, vz: 0 };
  const newSpeed = Math.max(0, speed - (BRAKING_DECELERATION + BRAKING_FRICTION * speed) * step);
  if (newSpeed < 0.02) return { vx: 0, vz: 0 };
  return { vx: (vx * newSpeed) / speed, vz: (vz * newSpeed) / speed };
}

/**
 * Turns `currentYaw` toward `targetYaw` at a constant angular speed (UE5 `RotationRate` with
 * `bOrientRotationToMovement`), taking the shortest way around.
 */
export function stepYawTowards(
  currentYaw: number,
  targetYaw: number,
  turnRate: number,
  dt: number
): number {
  const diff = normalizeAngle(targetYaw - currentYaw);
  const maxStep = Math.max(0, turnRate * dt);
  if (Math.abs(diff) <= maxStep) return normalizeAngle(targetYaw);
  return normalizeAngle(currentYaw + Math.sign(diff) * maxStep);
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
