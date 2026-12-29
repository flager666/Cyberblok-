import { useEffect, useRef, useState } from 'react';
import type { ActiveModal, ShellState } from './types';

export interface GamepadFrameState {
  connected: boolean;
  id: string;
  shortName: string;
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  a: boolean;
  b: boolean;
  x: boolean;
  y: boolean;
  lb: boolean;
  rb: boolean;
  lt: boolean;
  rt: boolean;
  select: boolean;
  start: boolean;
  l3: boolean;
  r3: boolean;
  dpadUp: boolean;
  dpadDown: boolean;
  dpadLeft: boolean;
  dpadRight: boolean;
}

export interface GamepadLikeButton {
  pressed: boolean;
  value?: number;
}

export interface GamepadLike {
  id: string;
  connected?: boolean;
  axes: readonly number[];
  buttons: readonly GamepadLikeButton[];
  vibrationActuator?: {
    playEffect?: (
      type: string,
      params: {
        startDelay?: number;
        duration: number;
        weakMagnitude: number;
        strongMagnitude: number;
      }
    ) => Promise<unknown> | void;
  } | null;
}

declare global {
  interface Window {
    __MOCK_GAMEPAD__?: GamepadLike | null;
  }
}

export const EMPTY_GAMEPAD_STATE: GamepadFrameState = {
  connected: false,
  id: '',
  shortName: '',
  moveX: 0,
  moveY: 0,
  lookX: 0,
  lookY: 0,
  a: false,
  b: false,
  x: false,
  y: false,
  lb: false,
  rb: false,
  lt: false,
  rt: false,
  select: false,
  start: false,
  l3: false,
  r3: false,
  dpadUp: false,
  dpadDown: false,
  dpadLeft: false,
  dpadRight: false,
};

/**
 * Applies a radial/axial deadzone and smoothly rescales [deadzone..1] -> [0..1].
 */
export function applyDeadzone(raw: number, deadzone = 0.18): number {
  if (!Number.isFinite(raw)) return 0;
  const abs = Math.abs(raw);
  if (abs <= deadzone) return 0;
  const sign = raw < 0 ? -1 : 1;
  const normalized = (abs - deadzone) / (1 - deadzone);
  return sign * Math.min(1, Math.max(0, normalized));
}

export function formatControllerShortName(rawId: string): string {
  const lower = rawId.toLowerCase();
  if (lower.includes('dualsense') || lower.includes('ps5')) return 'DualSense PS5';
  if (lower.includes('dualshock') || lower.includes('ps4')) return 'DualShock 4';
  if (lower.includes('xbox') || lower.includes('xinput')) return 'Xbox Pad';
  if (lower.includes('pro controller') || lower.includes('nintendo')) return 'Switch Pro Pad';
  if (lower.includes('steam')) return 'Steam Pad';
  const cleaned = rawId.replace(/\([^)]*\)/g, '').trim();
  if (!cleaned) return 'Gamepad';
  return cleaned.length > 20 ? `${cleaned.slice(0, 18).trim()}…` : cleaned;
}

function isBtnPressed(buttons: readonly GamepadLikeButton[], index: number, threshold = 0.45): boolean {
  const b = buttons[index];
  if (!b) return false;
  if (b.pressed) return true;
  if (typeof b.value === 'number' && b.value >= threshold) return true;
  return false;
}

export function getRawGamepads(): readonly (GamepadLike | null)[] {
  if (typeof window !== 'undefined' && window.__MOCK_GAMEPAD__) {
    return [window.__MOCK_GAMEPAD__];
  }
  if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
    try {
      return navigator.getGamepads() as unknown as readonly (GamepadLike | null)[];
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Polls the first connected HTML5 Gamepad (or test mock) and returns a normalized frame state.
 */
export function pollGamepadState(
  customList?: readonly (GamepadLike | null)[],
  deadzone = 0.18
): GamepadFrameState {
  const list = customList ?? getRawGamepads();
  let active: GamepadLike | null = null;
  for (const gp of list) {
    if (gp && gp.connected !== false) {
      active = gp;
      break;
    }
  }

  if (!active) {
    return EMPTY_GAMEPAD_STATE;
  }

  const axes = active.axes ?? [];
  const buttons = active.buttons ?? [];

  const stickLX = applyDeadzone(axes[0] ?? 0, deadzone);
  const stickLY = applyDeadzone(axes[1] ?? 0, deadzone);
  const stickRX = applyDeadzone(axes[2] ?? 0, deadzone);
  const stickRY = applyDeadzone(axes[3] ?? 0, deadzone);

  const dpadUp = isBtnPressed(buttons, 12);
  const dpadDown = isBtnPressed(buttons, 13);
  const dpadLeft = isBtnPressed(buttons, 14);
  const dpadRight = isBtnPressed(buttons, 15);

  const dpadX = (dpadRight ? 1 : 0) - (dpadLeft ? 1 : 0);
  const dpadY = (dpadDown ? 1 : 0) - (dpadUp ? 1 : 0);

  let moveX = Math.abs(dpadX) > Math.abs(stickLX) ? dpadX : stickLX;
  let moveY = Math.abs(dpadY) > Math.abs(stickLY) ? dpadY : stickLY;
  const moveLen = Math.hypot(moveX, moveY);
  if (moveLen > 1) {
    moveX /= moveLen;
    moveY /= moveLen;
  }

  return {
    connected: true,
    id: active.id || 'Standard Gamepad',
    shortName: formatControllerShortName(active.id || 'Gamepad'),
    moveX,
    moveY,
    lookX: stickRX,
    lookY: stickRY,
    a: isBtnPressed(buttons, 0),
    b: isBtnPressed(buttons, 1),
    x: isBtnPressed(buttons, 2),
    y: isBtnPressed(buttons, 3),
    lb: isBtnPressed(buttons, 4),
    rb: isBtnPressed(buttons, 5),
    lt: isBtnPressed(buttons, 6, 0.35),
    rt: isBtnPressed(buttons, 7, 0.35),
    select: isBtnPressed(buttons, 8),
    start: isBtnPressed(buttons, 9),
    l3: isBtnPressed(buttons, 10),
    r3: isBtnPressed(buttons, 11),
    dpadUp,
    dpadDown,
    dpadLeft,
    dpadRight,
  };
}

/**
 * Triggers dual-rumble haptic feedback on the active controller if supported.
 */
export function triggerGamepadRumble(
  weakMagnitude = 0.4,
  strongMagnitude = 0.6,
  durationMs = 120
): void {
  const list = getRawGamepads();
  for (const gp of list) {
    if (!gp || gp.connected === false) continue;
    const actuator = gp.vibrationActuator;
    if (actuator && typeof actuator.playEffect === 'function') {
      try {
        void actuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration: Math.max(20, Math.min(1000, Math.round(durationMs))),
          weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
          strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
        });
      } catch {
        // Ignore unsupported vibration actuator errors
      }
    }
    break;
  }
}

export interface GamepadStatusInfo {
  connected: boolean;
  shortName: string;
}

/**
 * Lightweight hook tracking whether an HTML5 Gamepad is currently connected.
 */
export function useGamepadStatus(): GamepadStatusInfo {
  const [status, setStatus] = useState<GamepadStatusInfo>(() => {
    const initial = pollGamepadState();
    return { connected: initial.connected, shortName: initial.shortName };
  });

  useEffect(() => {
    const sync = () => {
      const st = pollGamepadState();
      setStatus((prev) =>
        prev.connected === st.connected && prev.shortName === st.shortName
          ? prev
          : { connected: st.connected, shortName: st.shortName }
      );
    };

    window.addEventListener('gamepadconnected', sync);
    window.addEventListener('gamepaddisconnected', sync);
    const intervalId = window.setInterval(sync, 250);
    return () => {
      window.removeEventListener('gamepadconnected', sync);
      window.removeEventListener('gamepaddisconnected', sync);
      window.clearInterval(intervalId);
    };
  }, []);

  return status;
}

export type NavDirection = 'up' | 'down' | 'left' | 'right';

export interface ButtonRectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Pure 2D spatial + sequential fallback navigator for selecting the next button in a direction.
 */
export function pickNextSpatialIndex(
  rects: readonly ButtonRectLike[],
  currentIndex: number,
  dir: NavDirection
): number {
  if (rects.length === 0) return -1;
  if (currentIndex < 0 || currentIndex >= rects.length) return 0;
  if (rects.length === 1) return 0;

  const cur = rects[currentIndex];
  const cx = cur.left + cur.width / 2;
  const cy = cur.top + cur.height / 2;

  let bestIdx = -1;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let i = 0; i < rects.length; i++) {
    if (i === currentIndex) continue;
    const r = rects[i];
    const tx = r.left + r.width / 2;
    const ty = r.top + r.height / 2;
    const dx = tx - cx;
    const dy = ty - cy;

    if (dir === 'up' && dy < -8) {
      const score = Math.abs(dy) + Math.abs(dx) * 2.15;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    } else if (dir === 'down' && dy > 8) {
      const score = Math.abs(dy) + Math.abs(dx) * 2.15;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    } else if (dir === 'left' && dx < -8) {
      const score = Math.abs(dx) + Math.abs(dy) * 2.35;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    } else if (dir === 'right' && dx > 8) {
      const score = Math.abs(dx) + Math.abs(dy) * 2.35;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
  }

  if (bestIdx !== -1) return bestIdx;

  // Sequential wrap-around fallback
  const step = dir === 'down' || dir === 'right' ? 1 : -1;
  return (currentIndex + step + rects.length) % rects.length;
}

function getActiveScreenButtons(): HTMLButtonElement[] {
  if (typeof document === 'undefined') return [];
  // Prefer buttons inside the topmost dialog / fixed z-40/z-50 modal overlay if one is mounted
  const modals = Array.from(
    document.querySelectorAll<HTMLElement>(
      '[role="dialog"], .fixed.inset-0.z-50, .fixed.inset-0.z-40'
    )
  );
  const scopeRoot: ParentNode = modals.length > 0 ? modals[modals.length - 1] : document;

  const rawButtons = Array.from(scopeRoot.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
  return rawButtons.filter((btn) => {
    if (btn.dataset.gamepadIgnore === 'true') return false;
    const rect = btn.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

export interface GlobalGamepadOptions {
  shell: ShellState;
  activeModal: ActiveModal;
  hasActiveDialogue: boolean;
  /** a dialog of buttons over the running game (e.g. the cyberspace difficulty) */
  hasOverlayMenu?: boolean;
  onTogglePause: () => void;
  onToggleInventory: () => void;
  onCancelModal: () => void;
}

/**
 * Global Gamepad controller manager for modal spatial navigation (D-Pad / Left Stick + A/B)
 * and system shortcuts (Start = Pause, Select = Inventory/Character Sheet, B = Back/Close).
 */
export function useGlobalGamepadNavigation(options: GlobalGamepadOptions): void {
  const optsRef = useRef(options);
  useEffect(() => {
    optsRef.current = options;
  }, [options]);

  useEffect(() => {
    let rafId = 0;
    let prevA = false;
    let prevB = false;
    let prevStart = false;
    let prevSelect = false;
    let prevDir: NavDirection | null = null;
    let nextRepeatAt = 0;

    const extractDirection = (gp: GamepadFrameState): NavDirection | null => {
      if (gp.dpadUp || gp.moveY < -0.55) return 'up';
      if (gp.dpadDown || gp.moveY > 0.55) return 'down';
      if (gp.dpadLeft || gp.moveX < -0.55) return 'left';
      if (gp.dpadRight || gp.moveX > 0.55) return 'right';
      return null;
    };

    const tick = (now: number) => {
      const gp = pollGamepadState();
      const {
        shell,
        activeModal,
        hasActiveDialogue,
        hasOverlayMenu,
        onTogglePause,
        onToggleInventory,
        onCancelModal,
      } = optsRef.current;

      if (gp.connected) {
        const justA = gp.a && !prevA;
        const justB = gp.b && !prevB;
        const justStart = gp.start && !prevStart;
        const justSelect = gp.select && !prevSelect;

        if (justStart) {
          onTogglePause();
          triggerGamepadRumble(0.2, 0.35, 55);
        } else if (justSelect && shell === 'playing' && !hasActiveDialogue) {
          onToggleInventory();
          triggerGamepadRumble(0.2, 0.3, 45);
        } else if (justB) {
          if (
            activeModal === 'inventory' ||
            activeModal === 'neo_vinted' ||
            activeModal === 'router_minigame' ||
            shell === 'paused' ||
            shell === 'character_creation'
          ) {
            onCancelModal();
            triggerGamepadRumble(0.18, 0.28, 45);
          }
        }

        // Modal & Menu navigation (when not in free 3D world or DialogueBox)
        const inMenuOrModal = shell !== 'playing' || activeModal !== null || Boolean(hasOverlayMenu);
        if (inMenuOrModal) {
          const dir = extractDirection(gp);
          const shouldNavigate =
            dir !== null && (dir !== prevDir || now >= nextRepeatAt);

          if (shouldNavigate && dir) {
            prevDir = dir;
            nextRepeatAt = now + (nextRepeatAt === 0 ? 310 : 145);

            const buttons = getActiveScreenButtons();
            if (buttons.length > 0) {
              const activeEl = document.activeElement as HTMLButtonElement | null;
              const curIdx = activeEl ? buttons.indexOf(activeEl) : -1;
              const rects = buttons.map((b) => b.getBoundingClientRect());
              const nextIdx = pickNextSpatialIndex(rects, curIdx, dir);
              const target = buttons[nextIdx];
              if (target) {
                target.focus();
                target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              }
            }
          } else if (dir === null) {
            prevDir = null;
            nextRepeatAt = 0;
          }

          if (justA) {
            const buttons = getActiveScreenButtons();
            if (buttons.length > 0) {
              const activeEl = document.activeElement as HTMLButtonElement | null;
              const target =
                activeEl && buttons.includes(activeEl) ? activeEl : buttons[0];
              if (target) {
                target.focus();
                target.click();
                triggerGamepadRumble(0.22, 0.35, 50);
              }
            }
          }
        } else {
          prevDir = null;
          nextRepeatAt = 0;
        }
      }

      prevA = gp.a;
      prevB = gp.b;
      prevStart = gp.start;
      prevSelect = gp.select;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);
}
