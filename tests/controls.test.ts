import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAxisDeadzone,
  applyRadialDeadzone,
  applyTriggerDeadzone,
  createEmptyGamepadFrame,
  formatGamepadLabel,
  mapStandardGamepad,
  type GamepadButtonLike,
  type GamepadLike,
} from '../src/game/GamepadManager';

function makeButtons(overrides: Record<number, Partial<GamepadButtonLike>> = {}): GamepadButtonLike[] {
  const arr: GamepadButtonLike[] = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  for (const [k, v] of Object.entries(overrides)) {
    const idx = Number(k);
    arr[idx] = {
      pressed: v.pressed ?? ((v.value ?? 0) > 0.5),
      value: v.value ?? (v.pressed ? 1 : 0),
    };
  }
  return arr;
}

function makePad(partial: Partial<GamepadLike> = {}): GamepadLike {
  return {
    id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)',
    index: 0,
    connected: true,
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: makeButtons(),
    ...partial,
  };
}

test('applyAxisDeadzone filters noise inside deadzone and preserves symmetry', () => {
  assert.equal(applyAxisDeadzone(0.05, 0.14), 0);
  assert.equal(applyAxisDeadzone(-0.14, 0.14), 0);
  const pos = applyAxisDeadzone(0.6, 0.14);
  const neg = applyAxisDeadzone(-0.6, 0.14);
  assert.ok(pos > 0 && pos < 1);
  assert.ok(Math.abs(pos + neg) < 1e-9);
  assert.equal(applyAxisDeadzone(1.5, 0.14), 1);
  assert.equal(applyAxisDeadzone(-1.5, 0.14), -1);
});

test('applyRadialDeadzone preserves diagonal direction and clamps magnitude', () => {
  const dead = applyRadialDeadzone(0.08, 0.08, 0.14);
  assert.equal(dead.x, 0);
  assert.equal(dead.y, 0);
  assert.equal(dead.mag, 0);

  const diag = applyRadialDeadzone(0.7, -0.7, 0.14);
  assert.ok(diag.mag > 0.8 && diag.mag <= 1.0);
  assert.ok(Math.abs(diag.x + diag.y) < 1e-6);
});

test('mapStandardGamepad maps analog sticks, triggers, and D-pad fallback cleanly', () => {
  const prev: boolean[] = [];
  const frame = createEmptyGamepadFrame();

  // Analog driving + right stick camera look
  const gp = makePad({
    axes: [0.85, -0.5, -0.6, 0.4],
    buttons: makeButtons({
      7: { pressed: true, value: 0.72 }, // RT throttle / fire
      6: { pressed: false, value: 0.35 }, // LT brake / aim
      5: { pressed: true, value: 1 }, // RB handbrake
    }),
  });
  mapStandardGamepad(gp, prev, frame);

  assert.equal(frame.connected, true);
  assert.equal(frame.active, true);
  assert.ok(frame.moveX > 0.6);
  assert.ok(frame.moveY < -0.3);
  assert.ok(frame.lookX < -0.25);
  assert.ok(frame.lookY > 0.15);
  assert.ok(Math.abs(frame.throttle - applyTriggerDeadzone(0.72)) < 1e-6);
  assert.ok(Math.abs(frame.brake - applyTriggerDeadzone(0.35)) < 1e-6);
  assert.equal(frame.fire, true);
  assert.equal(frame.aim, true);
  assert.equal(frame.handbrake, true);

  // D-pad fallback when sticks are centered (diagonal movement normalized, full steering authority)
  const dpadGp = makePad({
    axes: [0, 0, 0, 0],
    buttons: makeButtons({ 12: { pressed: true }, 14: { pressed: true } }),
  });
  mapStandardGamepad(dpadGp, prev, frame);
  assert.ok(Math.abs(frame.moveY - -Math.SQRT1_2) < 1e-6);
  assert.ok(Math.abs(frame.moveX - -Math.SQRT1_2) < 1e-6);
  assert.equal(frame.throttle, 1);
  assert.equal(frame.steer, -1);
});

test('mapStandardGamepad edge-triggers interact, reload, camera, and pause only once per press', () => {
  const prev: boolean[] = [];
  const frame = createEmptyGamepadFrame();

  // Frame 1: buttons pressed down
  const pressedGp = makePad({
    buttons: makeButtons({
      3: { pressed: true }, // Y interact
      2: { pressed: true }, // X reload
      8: { pressed: true }, // Select map
      11: { pressed: true }, // R3 camera
      9: { pressed: true }, // Start pause
    }),
  });
  mapStandardGamepad(pressedGp, prev, frame);
  assert.equal(frame.interactPressed, true);
  assert.equal(frame.reloadPressed, true);
  assert.equal(frame.mapPressed, true);
  assert.equal(frame.cameraPressed, true);
  assert.equal(frame.pausePressed, true);

  // Frame 2: same buttons still held — edge flags must be false
  mapStandardGamepad(pressedGp, prev, frame);
  assert.equal(frame.interactPressed, false);
  assert.equal(frame.reloadPressed, false);
  assert.equal(frame.mapPressed, false);
  assert.equal(frame.cameraPressed, false);
  assert.equal(frame.pausePressed, false);

  // Frame 3: release and re-press Y -> interact triggers again
  mapStandardGamepad(makePad(), prev, frame);
  mapStandardGamepad(makePad({ buttons: makeButtons({ 3: { pressed: true } }) }), prev, frame);
  assert.equal(frame.interactPressed, true);

  // Disconnected resets cleanly
  mapStandardGamepad(null, prev, frame);
  assert.equal(frame.connected, false);
  assert.equal(frame.active, false);
  assert.equal(frame.interactPressed, false);
});

test('formatGamepadLabel strips verbose hardware IDs cleanly', () => {
  assert.equal(
    formatGamepadLabel('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)'),
    'Xbox Wireless Controller'
  );
  assert.equal(formatGamepadLabel(''), 'Controller');
});
