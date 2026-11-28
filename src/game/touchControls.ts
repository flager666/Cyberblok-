export interface JoystickVector {
  /** Normalized horizontal axis in [-1, 1] */
  x: number;
  /** Normalized vertical axis in [-1, 1] */
  y: number;
  /** Visual knob pixel offset X clamped inside maxRadius */
  knobX: number;
  /** Visual knob pixel offset Y clamped inside maxRadius */
  knobY: number;
  /** Magnitude after deadzone rescaling in [0, 1] */
  magnitude: number;
}

export const ZERO_JOYSTICK_VECTOR: JoystickVector = {
  x: 0,
  y: 0,
  knobX: 0,
  knobY: 0,
  magnitude: 0,
};

/**
 * Computes clamped visual knob offsets and deadzone-rescaled analog vector [-1, 1]
 * from pointer delta relative to the virtual joystick center.
 */
export function computeJoystickVector(
  rawDx: number,
  rawDy: number,
  maxRadius = 42,
  deadzone = 0.12
): JoystickVector {
  if (!Number.isFinite(rawDx) || !Number.isFinite(rawDy) || maxRadius <= 0) {
    return ZERO_JOYSTICK_VECTOR;
  }

  const dist = Math.hypot(rawDx, rawDy);
  if (dist < 1e-6) {
    return ZERO_JOYSTICK_VECTOR;
  }

  const clampedDist = Math.min(dist, maxRadius);
  const nx = rawDx / dist;
  const ny = rawDy / dist;
  const knobX = nx * clampedDist;
  const knobY = ny * clampedDist;

  const rawMag = clampedDist / maxRadius;
  if (rawMag <= deadzone) {
    return {
      x: 0,
      y: 0,
      knobX,
      knobY,
      magnitude: 0,
    };
  }

  const scaledMag = Math.min(1, (rawMag - deadzone) / (1 - deadzone));
  return {
    x: nx * scaledMag,
    y: ny * scaledMag,
    knobX,
    knobY,
    magnitude: scaledMag,
  };
}

export const TOUCH_PREF_STORAGE_KEY = 'cyberblok4_touch_controls_v1';

/**
 * Detects whether the current device/viewport should default to on-screen touch controls.
 * Respects explicit URL override (`?touch=1` / `?touch=0`) and saved localStorage preference.
 */
export function resolveInitialTouchControls(): boolean {
  if (typeof window === 'undefined') return false;

  const params = new URLSearchParams(window.location.search);
  const urlFlag = params.get('touch');
  if (urlFlag === '1' || urlFlag === 'true') return true;
  if (urlFlag === '0' || urlFlag === 'false') return false;

  try {
    const saved = window.localStorage.getItem(TOUCH_PREF_STORAGE_KEY);
    if (saved === 'on') return true;
    if (saved === 'off') return false;
  } catch {
    // Ignore storage access errors in restricted iframes
  }

  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const hasTouchPoints =
    typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0;
  const narrowViewport = window.innerWidth < 768;

  return coarsePointer || hasTouchPoints || narrowViewport;
}

export function persistTouchControlsPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOUCH_PREF_STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // Ignore storage quota errors
  }
}

export type HapticPattern = number | readonly number[];

export const HAPTIC_PATTERNS = {
  /** Crisp short vibration pulse when interacting with an object in the 3D world */
  interact: 25,
  /** Distinct double-pulse when detonating an EMP Smart Bomb in Act IV Cyberspace */
  emp: [25, 35, 45] as readonly number[],
  /** Subtle light tap for secondary touch UI buttons (e.g., camera toggle) */
  uiTap: 12,
} as const;

const MAX_HAPTIC_SEGMENT_MS = 200;

export function normalizeHapticPattern(pattern: HapticPattern): number | number[] | null {
  if (typeof pattern === 'number') {
    if (!Number.isFinite(pattern) || pattern <= 0) return null;
    return Math.min(MAX_HAPTIC_SEGMENT_MS, Math.round(pattern));
  }

  if (Array.isArray(pattern) && pattern.length > 0) {
    const cleaned: number[] = [];
    let hasPositive = false;
    for (const seg of pattern) {
      if (!Number.isFinite(seg) || seg < 0) return null;
      const clamped = Math.min(MAX_HAPTIC_SEGMENT_MS, Math.round(seg));
      if (clamped > 0) hasPositive = true;
      cleaned.push(clamped);
    }
    return hasPositive ? cleaned : null;
  }

  return null;
}

/**
 * Triggers short device haptic vibration via the Web Vibration API (`navigator.vibrate`).
 * Safe no-op on browsers/devices without vibration support. Returns true if vibration was invoked.
 */
export function triggerTouchHaptic(pattern: HapticPattern = HAPTIC_PATTERNS.interact): boolean {
  const normalized = normalizeHapticPattern(pattern);
  if (normalized === null) return false;

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      const result = navigator.vibrate(normalized);
      return result !== false;
    } catch {
      // Ignore browser haptic permission restrictions
      return false;
    }
  }
  return false;
}

/**
 * Duration (ms) after a touch AKCJA tap during which synthetic trailing clicks/pointerups
 * on newly mounted dialogs or modals are absorbed to prevent touch click-through ("ghost clicks").
 */
export const TOUCH_GHOST_CLICK_GUARD_MS = 340;

let lastTouchActionAtMs: number | null = null;

function readNowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function isWithinGhostClickWindow(
  lastActionTimestampMs: number | null,
  nowMs: number,
  guardMs = TOUCH_GHOST_CLICK_GUARD_MS
): boolean {
  if (lastActionTimestampMs === null || !Number.isFinite(lastActionTimestampMs) || !Number.isFinite(nowMs)) {
    return false;
  }
  const elapsed = nowMs - lastActionTimestampMs;
  return elapsed >= 0 && elapsed < guardMs;
}

export function markTouchActionExecuted(nowMs: number = readNowMs()): number {
  lastTouchActionAtMs = nowMs;
  return nowMs;
}

export function isTouchGhostClickBlocked(
  nowMs: number = readNowMs(),
  guardMs = TOUCH_GHOST_CLICK_GUARD_MS
): boolean {
  return isWithinGhostClickWindow(lastTouchActionAtMs, nowMs, guardMs);
}

export function resetTouchActionGuard(): void {
  lastTouchActionAtMs = null;
}

export interface ButtonRectLike {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Checks whether a released touch point stays inside the action button bounds (with thumb slop).
 * Allows sliding a finger off the button to cancel an accidental press.
 */
export function isPointerWithinButtonBounds(
  clientX: number,
  clientY: number,
  rect: ButtonRectLike,
  slopPx = 18
): boolean {
  if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return false;
  return (
    clientX >= rect.left - slopPx &&
    clientX <= rect.right + slopPx &&
    clientY >= rect.top - slopPx &&
    clientY <= rect.bottom + slopPx
  );
}
