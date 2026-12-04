/**
 * Pure locomotion & third-person chase camera math for CyberBlok 4.
 * Kept free of Three.js / DOM dependencies so it is 100% unit-testable.
 */

export const SPRINT_SPEED_MULTIPLIER = 1.62;
export const SPRINT_DEBUFF_MULTIPLIER = 1.22;
export const RUN_ANIM_SPEED_THRESHOLD = 2.7;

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
 * Computes desired movement speed (tiles/s) with 3 natural analog tiers:
 * - Light stick tilt (< 0.45): slow deliberate walk
 * - Full stick tilt: standard walk
 * - Sprint held: fast run (reduced when nuggetsyDebuff is active)
 */
export function computeTargetSpeed(
  baseWalkSpeed: number,
  analogMagnitude: number,
  isSprinting: boolean,
  hasDebuff = false
): number {
  const mag = Math.max(0, Math.min(1, analogMagnitude));
  if (mag <= 0.01) return 0;

  // Smooth response curve: light stick gives gentle slow walk (~0.42-0.65x), full stick = 1.0x
  const throttle = mag < 0.45 ? 0.38 + (mag / 0.45) * 0.27 : 0.65 + ((mag - 0.45) / 0.55) * 0.35;
  const sprintMult =
    isSprinting && mag >= 0.45
      ? hasDebuff
        ? SPRINT_DEBUFF_MULTIPLIER
        : SPRINT_SPEED_MULTIPLIER
      : 1.0;

  return baseWalkSpeed * throttle * sprintMult;
}

/**
 * Exponentially damps current velocity toward target velocity for weighty console-RPG inertia.
 */
export function stepLocomotionVelocity(
  currentVx: number,
  currentVz: number,
  targetVx: number,
  targetVz: number,
  dt: number
): { vx: number; vz: number } {
  const hasTarget = Math.hypot(targetVx, targetVz) > 0.01;
  const rate = hasTarget ? 12.5 : 10.5;
  const alpha = 1 - Math.exp(-rate * Math.max(0, dt));
  let vx = currentVx + (targetVx - currentVx) * alpha;
  let vz = currentVz + (targetVz - currentVz) * alpha;
  if (!hasTarget && Math.hypot(vx, vz) < 0.02) {
    vx = 0;
    vz = 0;
  }
  return { vx, vz };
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
