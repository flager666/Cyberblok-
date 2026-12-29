/**
 * Cameras of the cyberspace shooter: from above (the original), tilted three-quarter, chase and
 * cockpit. Pure geometry in the viewport's world units (the arena centred on the origin, x to the
 * right, z towards the bottom of the screen, y up), so it can be tested without a renderer. The
 * fight itself never looks at the camera: only the picture changes.
 */

export type CyberView = 'top' | 'tilt' | 'chase' | 'cockpit';

export const CYBER_VIEWS: readonly CyberView[] = ['top', 'tilt', 'chase', 'cockpit'];

export const CYBER_VIEW_LABELS: Record<CyberView, string> = {
  top: 'Z GÓRY',
  tilt: '3/4',
  chase: 'TPP',
  cockpit: 'KOKPIT',
};

/** Seconds a change of view takes. */
export const VIEW_BLEND_TIME = 0.5;
/** Seconds the name of the view stays on screen after a change. */
export const VIEW_LABEL_TIME = 1.5;

const STORAGE_KEY = 'cyberblok4_cyber_view_v1';

export function nextCyberView(view: CyberView): CyberView {
  return CYBER_VIEWS[(CYBER_VIEWS.indexOf(view) + 1) % CYBER_VIEWS.length];
}

export function parseCyberView(raw: unknown): CyberView {
  return CYBER_VIEWS.includes(raw as CyberView) ? (raw as CyberView) : 'top';
}

export function loadCyberView(): CyberView {
  try {
    return parseCyberView(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return 'top';
  }
}

export function saveCyberView(view: CyberView) {
  try {
    window.localStorage.setItem(STORAGE_KEY, view);
  } catch {
    // storage unavailable (private mode): the choice still holds for this flight
  }
}

/** 1 in the views from behind the ship, where the floor comes up and flat effects turn to the camera. */
export function viewLowness(view: CyberView): number {
  return view === 'chase' || view === 'cockpit' ? 1 : 0;
}

export interface CameraPose {
  x: number;
  y: number;
  z: number;
  /** the point looked at */
  lx: number;
  ly: number;
  lz: number;
  /** vertical field of view, degrees */
  fov: number;
}

export function createCameraPose(): CameraPose {
  return { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 44 };
}

export function copyPose(out: CameraPose, from: CameraPose): CameraPose {
  return Object.assign(out, from);
}

export function lerpPose(out: CameraPose, a: CameraPose, b: CameraPose, k: number): CameraPose {
  for (const key of ['x', 'y', 'z', 'lx', 'ly', 'lz', 'fov'] as const) out[key] = a[key] + (b[key] - a[key]) * k;
  return out;
}

const tanHalf = (fov: number) => Math.tan((fov * Math.PI) / 360);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Height of the camera's play plane (the craft and bullets fly here). */
const PLANE = 0.35;

/**
 * Where the camera stands for `view`, following the ship at (`shipX`, `shipZ`) — the caller passes
 * a smoothed position. `arenaW` / `arenaD` are the size of the play field.
 */
export function cameraPose(
  out: CameraPose,
  view: CyberView,
  shipX: number,
  shipZ: number,
  aspect: number,
  arenaW: number,
  arenaD: number
): CameraPose {
  // 0 on a landscape screen, 1 on an upright phone: the low views step back to show enough sideways
  const upright = clamp01((1.15 - aspect) / 0.6);
  if (view === 'chase') {
    out.fov = 50 + 14 * upright;
    out.x = shipX * 0.94;
    out.y = 6.4 + 2.4 * upright;
    out.z = shipZ + 8.6 + 1.8 * upright;
    out.lx = shipX * 0.97;
    out.ly = 0.3;
    out.lz = shipZ - 6;
    return out;
  }
  if (view === 'cockpit') {
    out.fov = 60 + 14 * upright;
    out.x = shipX;
    out.y = 2.7 + 0.5 * upright;
    out.z = shipZ + 2.7;
    out.lx = shipX;
    out.ly = 0;
    out.lz = shipZ - 9;
    return out;
  }
  const tilt = view === 'tilt';
  out.fov = 44;
  out.x = 0;
  out.y = tilt ? 23.6 : 27.5;
  out.z = tilt ? 20 : 7.6;
  out.lx = 0;
  out.ly = 0;
  out.lz = tilt ? 0.4 : 0.6;
  // A narrow (portrait) screen shows only the middle of the arena: slide sideways with the ship
  const dx = out.y - out.ly;
  const dz = out.z - out.lz;
  const dist = Math.hypot(dx, dz);
  // tilted, the row nearest to the camera shows the least of the arena's width
  const depth = tilt ? dist - ((arenaD / 2) * dz) / dist : dist;
  const seenHalf = tanHalf(out.fov) * depth * aspect;
  const reach = Math.max(0, arenaW / 2 + 0.4 - seenHalf * 0.92);
  const pan = (shipX / (arenaW / 2)) * reach;
  out.x += pan;
  out.lx += pan;
  return out;
}

export interface ScreenPoint {
  /** −1..1 across the screen, right positive (past ±1 = off screen) */
  nx: number;
  /** −1..1, up positive */
  ny: number;
  /** distance along the view, negative behind the camera */
  depth: number;
}

/** Where a world point lands on the screen of `pose`. */
export function projectToScreen(
  out: ScreenPoint,
  pose: CameraPose,
  aspect: number,
  x: number,
  y: number,
  z: number
): ScreenPoint {
  // the camera never rolls far, and its sideways turn is slight: build its axes from the look line
  let fx = pose.lx - pose.x;
  let fy = pose.ly - pose.y;
  let fz = pose.lz - pose.z;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl;
  fy /= fl;
  fz /= fl;
  // right = forward × up
  const rl = Math.hypot(fx, fz) || 1;
  const rx = -fz / rl;
  const rz = fx / rl;
  // up = right × forward
  const ux = -rz * fy;
  const uy = rz * fx - rx * fz;
  const uz = rx * fy;
  const px = x - pose.x;
  const py = y - pose.y;
  const pz = z - pose.z;
  const depth = px * fx + py * fy + pz * fz;
  const d = Math.max(0.05, Math.abs(depth)) * tanHalf(pose.fov);
  out.nx = (px * rx + pz * rz) / (d * aspect);
  out.ny = (px * ux + py * uy + pz * uz) / d;
  out.depth = depth;
  return out;
}

export interface EdgeArrow {
  /** −1..1 position on the screen's rim */
  nx: number;
  ny: number;
  /** which way it points, radians clockwise from up */
  angle: number;
}

const probe: ScreenPoint = { nx: 0, ny: 0, depth: 0 };

/** The arrow at the edge of the screen for something out of view, or null when it is in view. */
export function edgeArrow(pose: CameraPose, aspect: number, x: number, z: number): EdgeArrow | null {
  const p = projectToScreen(probe, pose, aspect, x, PLANE, z);
  let { nx, ny } = p;
  if (p.depth > 0 && Math.abs(nx) < 1 && Math.abs(ny) < 1) return null;
  if (p.depth <= 0) {
    // behind the camera: on the bottom rim, on its own side
    nx = Math.max(-1, Math.min(1, nx));
    ny = -1;
  } else {
    const k = Math.max(Math.abs(nx), Math.abs(ny));
    nx /= k;
    ny /= k;
  }
  return { nx, ny, angle: Math.atan2(nx * aspect, ny) };
}

/**
 * 0..1: how close an enemy bullet is to hitting the ship if both hold their course (1 = about to).
 * Engine units; `reach` is the sum of the two radii.
 */
export function bulletThreat(dx: number, dy: number, vx: number, vy: number, reach: number, horizon = 0.8): number {
  const v2 = vx * vx + vy * vy;
  if (v2 < 1) return 0;
  // (dx, dy) from the ship to the bullet: time of closest approach
  const t = -(dx * vx + dy * vy) / v2;
  if (t <= 0 || t > horizon) return 0;
  const miss = Math.hypot(dx + vx * t, dy + vy * t);
  if (miss > reach * 1.4) return 0;
  return 1 - t / horizon;
}

export type HitSide = 'left' | 'right' | 'front' | 'back';

/** Which side of the ship something at (dx, dy) from it is on (engine units, y down the screen). */
export function hitSide(dx: number, dy: number): HitSide {
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'front' : 'back';
}
