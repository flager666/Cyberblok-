import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeJoystickVector,
  HAPTIC_PATTERNS,
  isPointerWithinButtonBounds,
  isTouchGhostClickBlocked,
  isWithinGhostClickWindow,
  markTouchActionExecuted,
  normalizeHapticPattern,
  resetTouchActionGuard,
  TOUCH_GHOST_CLICK_GUARD_MS,
  triggerTouchHaptic,
} from './touchControls';

test('computeJoystickVector ignores micro-deflections inside deadzone and keeps knob responsive', () => {
  const res = computeJoystickVector(3, 0, 42, 0.12);
  assert.equal(res.x, 0);
  assert.equal(res.y, 0);
  assert.equal(res.magnitude, 0);
  assert.equal(res.knobX, 3);
  assert.equal(res.knobY, 0);
});

test('computeJoystickVector clamps knob inside maxRadius and normalizes diagonal axes to unit circle', () => {
  const res = computeJoystickVector(120, 120, 42, 0.12);
  const knobDist = Math.hypot(res.knobX, res.knobY);
  const vecDist = Math.hypot(res.x, res.y);
  assert.ok(Math.abs(knobDist - 42) < 1e-6);
  assert.ok(Math.abs(vecDist - 1) < 1e-6);
  assert.ok(Math.abs(res.x - Math.SQRT1_2) < 1e-6);
  assert.ok(Math.abs(res.y - Math.SQRT1_2) < 1e-6);
});

test('computeJoystickVector smoothly rescales partial deflections past deadzone', () => {
  const half = computeJoystickVector(0, -21, 42, 0.12); // rawMag = 0.5
  const expected = (0.5 - 0.12) / (1 - 0.12);
  assert.equal(half.x, 0);
  assert.ok(Math.abs(half.y + expected) < 1e-6);
  assert.equal(half.knobY, -21);
});

test('computeJoystickVector handles zero or invalid inputs safely', () => {
  const zero = computeJoystickVector(0, 0, 42, 0.12);
  assert.equal(zero.x, 0);
  assert.equal(zero.y, 0);
  assert.equal(zero.magnitude, 0);

  const invalid = computeJoystickVector(Number.NaN, 10, 42, 0.12);
  assert.equal(invalid.magnitude, 0);
});

test('normalizeHapticPattern clamps valid patterns and rejects zero/invalid inputs', () => {
  assert.equal(normalizeHapticPattern(HAPTIC_PATTERNS.interact), 25);
  assert.equal(normalizeHapticPattern(500), 200);
  assert.deepEqual(normalizeHapticPattern(HAPTIC_PATTERNS.emp), [25, 35, 45]);
  assert.equal(normalizeHapticPattern(0), null);
  assert.equal(normalizeHapticPattern(-10), null);
  assert.equal(normalizeHapticPattern(Number.NaN), null);
  assert.equal(normalizeHapticPattern([]), null);
  assert.equal(normalizeHapticPattern([0, 0]), null);
});

test('triggerTouchHaptic invokes navigator.vibrate safely and returns false when unsupported', () => {
  const origDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const calls: Array<number | number[]> = [];

  try {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        vibrate: (pattern: number | number[]) => {
          calls.push(pattern);
          return true;
        },
      },
    });

    assert.equal(triggerTouchHaptic(HAPTIC_PATTERNS.interact), true);
    assert.deepEqual(calls, [25]);

    assert.equal(triggerTouchHaptic(HAPTIC_PATTERNS.emp), true);
    assert.deepEqual(calls, [25, [25, 35, 45]]);

    assert.equal(triggerTouchHaptic(0), false);
    assert.equal(calls.length, 2);

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {},
    });
    assert.equal(triggerTouchHaptic(HAPTIC_PATTERNS.interact), false);
  } finally {
    if (origDesc) {
      Object.defineProperty(globalThis, 'navigator', origDesc);
    }
  }
});

test('touch ghost-click guard blocks trailing synthetic clicks inside guard window and unblocks after', () => {
  resetTouchActionGuard();
  assert.equal(isTouchGhostClickBlocked(1000), false);
  assert.equal(isWithinGhostClickWindow(null, 1000), false);

  markTouchActionExecuted(1000);
  assert.equal(isTouchGhostClickBlocked(1000), true);
  assert.equal(isTouchGhostClickBlocked(1000 + TOUCH_GHOST_CLICK_GUARD_MS - 1), true);
  assert.equal(isTouchGhostClickBlocked(1000 + TOUCH_GHOST_CLICK_GUARD_MS), false);
  assert.equal(isTouchGhostClickBlocked(999), false);

  resetTouchActionGuard();
  assert.equal(isTouchGhostClickBlocked(1010), false);
});

test('isPointerWithinButtonBounds honors thumb slop and cancels slide-off taps', () => {
  const rect = { left: 300, right: 378, top: 740, bottom: 818 };
  assert.equal(isPointerWithinButtonBounds(339, 779, rect, 18), true);
  assert.equal(isPointerWithinButtonBounds(285, 779, rect, 18), true);
  assert.equal(isPointerWithinButtonBounds(250, 779, rect, 18), false);
  assert.equal(isPointerWithinButtonBounds(339, 700, rect, 18), false);
  assert.equal(isPointerWithinButtonBounds(Number.NaN, 779, rect, 18), false);
});
