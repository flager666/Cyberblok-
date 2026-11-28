import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDeadzone,
  formatControllerShortName,
  pickNextSpatialIndex,
  pollGamepadState,
  type GamepadLike,
} from './gamepad';

test('applyDeadzone ignores micro-drift within deadzone and rescales smoothly beyond it', () => {
  assert.equal(applyDeadzone(0, 0.18), 0);
  assert.equal(applyDeadzone(0.15, 0.18), 0);
  assert.equal(applyDeadzone(-0.18, 0.18), 0);

  const mid = applyDeadzone(0.59, 0.18);
  assert.ok(Math.abs(mid - 0.5) < 0.01);
  assert.equal(applyDeadzone(1, 0.18), 1);
  assert.equal(applyDeadzone(-1, 0.18), -1);
});

test('formatControllerShortName recognizes Xbox, DualSense, DualShock and Switch controllers', () => {
  assert.equal(
    formatControllerShortName('Xbox 360 Controller (XInput STANDARD GAMEPAD)'),
    'Xbox Pad'
  );
  assert.equal(
    formatControllerShortName('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c)'),
    'DualSense PS5'
  );
  assert.equal(
    formatControllerShortName('Wireless Controller (STANDARD GAMEPAD PS4)'),
    'DualShock 4'
  );
  assert.equal(
    formatControllerShortName('Pro Controller (STANDARD GAMEPAD Vendor: 057e)'),
    'Switch Pro Pad'
  );
});

test('pollGamepadState normalizes analog sticks, D-Pad, face buttons, and analog triggers', () => {
  const empty = pollGamepadState([]);
  assert.equal(empty.connected, false);
  assert.equal(empty.moveX, 0);
  assert.equal(empty.a, false);

  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  buttons[0] = { pressed: true, value: 1 }; // A
  buttons[7] = { pressed: false, value: 0.85 }; // RT analog trigger
  buttons[12] = { pressed: true, value: 1 }; // D-Pad Up

  const mockPad: GamepadLike = {
    id: 'Xbox Wireless Controller (STANDARD GAMEPAD)',
    connected: true,
    axes: [0.6, 0.05, -0.5, 0.8],
    buttons,
  };

  const state = pollGamepadState([mockPad]);
  assert.equal(state.connected, true);
  assert.equal(state.shortName, 'Xbox Pad');
  assert.equal(state.a, true);
  assert.equal(state.b, false);
  assert.equal(state.rt, true);
  assert.equal(state.dpadUp, true);
  assert.ok(state.moveX > 0.35);
  assert.ok(state.moveY < -0.75); // D-Pad Up overrides tiny Y drift
  assert.ok(state.lookX < -0.35);
  assert.ok(state.lookY > 0.7);
});

test('pickNextSpatialIndex navigates 2D grids and falls back to sequential wrap-around', () => {
  const grid = [
    { left: 0, top: 0, width: 100, height: 40 }, // 0: top-left
    { left: 120, top: 0, width: 100, height: 40 }, // 1: top-right
    { left: 0, top: 60, width: 100, height: 40 }, // 2: bottom-left
    { left: 120, top: 60, width: 100, height: 40 }, // 3: bottom-right
  ];

  assert.equal(pickNextSpatialIndex(grid, 0, 'right'), 1);
  assert.equal(pickNextSpatialIndex(grid, 0, 'down'), 2);
  assert.equal(pickNextSpatialIndex(grid, 3, 'left'), 2);
  assert.equal(pickNextSpatialIndex(grid, 3, 'up'), 1);

  // Wrap-around when at top edge and pressing up
  assert.equal(pickNextSpatialIndex(grid, 0, 'up'), 3);
});
