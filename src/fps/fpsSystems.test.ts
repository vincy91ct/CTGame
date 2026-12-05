import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createFpsMovementState,
  stepFpsMovement,
  getFirstPersonEyeOffset,
  getMovementSpeedMultiplier,
  getPlayerHitboxHeight,
  HALO_MOVEMENT_CONFIG,
} from './fpsMovement';
import {
  createWeaponLoadout,
  getActiveSlot,
  toggleWeaponSlot,
  selectWeaponSlot,
  cycleWeaponWheel,
  tryFireActiveWeapon,
  stepWeaponLoadout,
  startWeaponReload,
  computeWeaponSpreadRad,
} from './fpsWeapons';
import {
  createHealthRegenState,
  applyHealthDamage,
  stepHealthRegen,
  healHealth,
  HEALTH_REGEN_CONFIG,
} from './fpsHealthRegen';
import {
  createDamageIndicatorState,
  computeRelativeHitAngleDeg,
  pushDirectionalHit,
  stepDamageIndicators,
} from './fpsDamageIndicator';
import {
  ALTERUNA_FIRE_DURATION,
  evaluateFireAnimation,
  evaluateLocomotionMotion,
  evaluateReloadAnimation,
} from './fpsViewmodelMotion';
import { Input } from '../game/Input';

// ============================================================================
// HALO MOVEMENT TESTS
// ============================================================================

test('Halo jump arc rises cleanly and lands with landing impulse', () => {
  const st = createFpsMovementState();
  stepFpsMovement(st, 0.016, { jumpPressed: true, crouchHold: false, crouchTogglePressed: false });
  assert.equal(st.justJumped, true);
  assert.equal(st.grounded, false);
  assert.ok(st.y > 0);

  let apex = 0;
  let landed = false;
  for (let i = 0; i < 120; i++) {
    stepFpsMovement(st, 0.016, { jumpPressed: false, crouchHold: false, crouchTogglePressed: false });
    if (st.y > apex) apex = st.y;
    if (st.justLanded) landed = true;
  }

  assert.ok(apex > 1.5 && apex < 2.2, `expected Halo jump apex ~1.8m, got ${apex}`);
  assert.equal(landed, true);
  assert.equal(st.grounded, true);
  assert.equal(st.y, 0);
});

test('crouch toggle and hold lower eye height, hitbox, and movement speed', () => {
  const st = createFpsMovementState();
  const standEye = getFirstPersonEyeOffset(st);
  const standHitbox = getPlayerHitboxHeight(st);

  // Press C toggle
  stepFpsMovement(st, 0.016, { jumpPressed: false, crouchHold: false, crouchTogglePressed: true });
  for (let i = 0; i < 40; i++) {
    stepFpsMovement(st, 0.016, { jumpPressed: false, crouchHold: false, crouchTogglePressed: false });
  }

  assert.equal(st.crouching, true);
  assert.ok(st.crouchAlpha > 0.95);
  assert.ok(getFirstPersonEyeOffset(st) < standEye - 0.45);
  assert.ok(getPlayerHitboxHeight(st) < standHitbox - 0.45);
  assert.ok(getMovementSpeedMultiplier(st) < 0.62);

  // Sprinting while grounded stands up from toggled crouch
  stepFpsMovement(st, 0.016, { jumpPressed: false, crouchHold: false, crouchTogglePressed: false, sprinting: true });
  assert.equal(st.crouching, false);
});

test('jump buffer triggers immediately upon landing', () => {
  const st = createFpsMovementState();
  st.grounded = false;
  st.y = 0.06;
  st.vy = -6.0;
  st.coyoteTimer = 0;

  // Press space right before touching ground
  stepFpsMovement(st, 0.016, { jumpPressed: true, crouchHold: false, crouchTogglePressed: false });
  assert.equal(st.grounded, true);
  assert.ok(st.jumpBufferTimer > 0);

  // Next frame immediately jumps from buffered input
  stepFpsMovement(st, 0.016, { jumpPressed: false, crouchHold: false, crouchTogglePressed: false });
  assert.equal(st.justJumped, true);
  assert.equal(st.grounded, false);
  assert.ok(st.vy > HALO_MOVEMENT_CONFIG.jumpSpeed * 0.8);
});

// ============================================================================
// 2-SLOT HALO WEAPONS TESTS
// ============================================================================

test('2-slot loadout switches cleanly via Q, direct slot, and mouse wheel', () => {
  const loadout = createWeaponLoadout();
  assert.equal(getActiveSlot(loadout).id, 'assault_rifle');
  assert.equal(getActiveSlot(loadout).mag, 32);

  assert.equal(toggleWeaponSlot(loadout), true);
  assert.equal(getActiveSlot(loadout).id, 'magnum');
  assert.equal(getActiveSlot(loadout).mag, 8);
  assert.ok(loadout.swapTimer > 0);

  // Cannot fire while swap animation is active
  const blocked = tryFireActiveWeapon(loadout, true, { speedNorm: 0, crouching: false, airborne: false, aiming: false });
  assert.equal(blocked.fired, false);

  // Advance past swap duration
  for (let i = 0; i < 20; i++) stepWeaponLoadout(loadout, 0.02);
  assert.equal(loadout.swapTimer, 0);

  // Wheel swaps back to assault rifle
  assert.equal(cycleWeaponWheel(loadout, 100), true);
  assert.equal(getActiveSlot(loadout).id, 'assault_rifle');
  assert.equal(selectWeaponSlot(loadout, 0), false); // already active
});

test('Assault Rifle is full-auto while Magnum enforces semi-auto trigger release', () => {
  const loadout = createWeaponLoadout();
  const opts = { speedNorm: 0, crouching: false, airborne: false, aiming: false };

  // Assault Rifle fires continuously while held
  const r1 = tryFireActiveWeapon(loadout, true, opts, () => 0);
  assert.equal(r1.fired, true);
  stepWeaponLoadout(loadout, 0.15);
  const r2 = tryFireActiveWeapon(loadout, true, opts, () => 0);
  assert.equal(r2.fired, true);
  assert.equal(getActiveSlot(loadout).mag, 30);

  // Switch to Magnum and finish swap
  selectWeaponSlot(loadout, 1);
  for (let i = 0; i < 20; i++) stepWeaponLoadout(loadout, 0.02);

  const m1 = tryFireActiveWeapon(loadout, true, opts, () => 0);
  assert.equal(m1.fired, true);
  for (let i = 0; i < 4; i++) stepWeaponLoadout(loadout, 0.1);
  // Still holding trigger -> must NOT fire again on semi-auto Magnum
  const mHeld = tryFireActiveWeapon(loadout, true, opts, () => 0);
  assert.equal(mHeld.fired, false);
  // Release then pull again -> fires
  tryFireActiveWeapon(loadout, false, opts, () => 0);
  const m2 = tryFireActiveWeapon(loadout, true, opts, () => 0);
  assert.equal(m2.fired, true);
  assert.equal(getActiveSlot(loadout).mag, 6);
});

test('crouching and ADS tighten weapon spread and reload refills magazine', () => {
  const loadout = createWeaponLoadout();
  const sOpen = computeWeaponSpreadRad(loadout, { speedNorm: 1, crouching: false, airborne: true, aiming: false });
  const sCover = computeWeaponSpreadRad(loadout, { speedNorm: 0, crouching: true, airborne: false, aiming: true });
  assert.ok(sCover < sOpen * 0.35);

  getActiveSlot(loadout).mag = 20;
  assert.equal(startWeaponReload(loadout), true);
  let finished = false;
  for (let i = 0; i < 120; i++) {
    const res = stepWeaponLoadout(loadout, 0.02);
    if (res.reloaded) finished = true;
  }
  assert.equal(finished, true);
  assert.equal(getActiveSlot(loadout).mag, 32);
  assert.equal(getActiveSlot(loadout).reserve, 148);
});

// ============================================================================
// SINGLE HEALTH BAR & COVER REGEN TESTS
// ============================================================================

test('single health bar tracks trailing ghost bar and regenerates after cover delay', () => {
  const hp = createHealthRegenState();
  assert.equal(hp.hp, 100);
  assert.equal(hp.ghostHp, 100);

  const hit = applyHealthDamage(hp, 40, 0);
  assert.equal(hit.netDamage, 40);
  assert.equal(hp.hp, 60);
  assert.equal(hp.ghostHp, 100); // ghost holds briefly!

  // After 2 seconds: ghost caught down to 60, regen NOT started yet (delay = 4.0s)
  for (let i = 0; i < 20; i++) stepHealthRegen(hp, 0.1, false);
  assert.equal(hp.hp, 60);
  assert.equal(hp.ghostHp, 60);
  assert.equal(hp.isRegenerating, false);

  // Taking another hit resets the regen timer
  applyHealthDamage(hp, 35, 0);
  assert.equal(hp.hp, 25);
  assert.equal(hp.critical, true);
  assert.equal(hp.timeSinceDamage, 0);

  // Crouching behind cover (inCover=true) starts regen faster (3.1s) and heals back to 100
  for (let i = 0; i < 35; i++) stepHealthRegen(hp, 0.1, true);
  assert.equal(hp.isRegenerating, true);
  assert.ok(hp.hp > 25);

  for (let i = 0; i < 50; i++) stepHealthRegen(hp, 0.1, true);
  assert.equal(hp.hp, HEALTH_REGEN_CONFIG.maxHp);
  assert.equal(hp.isRegenerating, false);
  assert.equal(hp.critical, false);
});

test('medkit heal works while alive and lethal damage sets dead flag', () => {
  const hp = createHealthRegenState();
  applyHealthDamage(hp, 60, 0);
  const healed = healHealth(hp, 35);
  assert.equal(healed, 35);
  assert.equal(hp.hp, 75);

  const lethal = applyHealthDamage(hp, 90, 0);
  assert.equal(lethal.died, true);
  assert.equal(hp.dead, true);
  assert.equal(hp.hp, 0);
});

// ============================================================================
// DIRECTIONAL RED DAMAGE GLOW TESTS
// ============================================================================

test('directional hit angle maps all 4 cardinal directions relative to camera yaw', () => {
  // At camYaw = 0: forward = (0, -1) North, right = (+1, 0) East
  assert.ok(Math.abs(computeRelativeHitAngleDeg(0, 0, 0, 0, -10) - 0) < 0.01);       // Front -> 0°
  assert.ok(Math.abs(computeRelativeHitAngleDeg(0, 0, 0, 10, 0) - 90) < 0.01);       // Right -> +90°
  assert.ok(Math.abs(computeRelativeHitAngleDeg(0, 0, 0, -10, 0) - (-90)) < 0.01);   // Left -> -90°
  assert.ok(Math.abs(Math.abs(computeRelativeHitAngleDeg(0, 0, 0, 0, 10)) - 180) < 0.01); // Behind -> ±180°

  // Rotate camera 90° left (camYaw = +PI/2 -> looking West (-1, 0), right is North (0, -1)):
  // Attacker at North (0, -10) is now on our RIGHT (+90°)!
  const rotatedAngle = computeRelativeHitAngleDeg(0, 0, Math.PI / 2, 0, -10);
  assert.ok(Math.abs(rotatedAngle - 90) < 0.1, `expected +90° after turning left, got ${rotatedAngle}`);
});

test('directional damage indicator tracks multiple attackers, updates edge glow, and decays cleanly', () => {
  const ind = createDamageIndicatorState();
  // Shot from RIGHT (+X) while looking North (yaw=0)
  pushDirectionalHit(ind, 0, 0, 0, 12, 0, 20);
  assert.equal(ind.arcs.length, 1);
  assert.ok(ind.edges.right > 0.7);
  assert.equal(ind.edges.left, 0);

  // Second shot from BEHIND (+Z)
  pushDirectionalHit(ind, 0, 0, 0, 0, 12, 20);
  assert.equal(ind.arcs.length, 2);
  assert.ok(ind.edges.bottom > 0.7);
  assert.ok(ind.edges.right > 0.7);

  // Player turns right (yaw = -PI/2 -> looking East +X): the first attacker at +X is now in FRONT (top)!
  stepDamageIndicators(ind, 0.1, 0, 0, -Math.PI / 2);
  assert.ok(ind.edges.top > 0.5, `expected top edge glow after turning toward shooter, got ${ind.edges.top}`);

  // Decay to completion
  for (let i = 0; i < 15; i++) stepDamageIndicators(ind, 0.1, 0, 0, -Math.PI / 2);
  assert.equal(ind.arcs.length, 0);
  assert.equal(ind.edges.maxIntensity, 0);
});

// ============================================================================
// CHORDED MOUSE AIM + FIRE INPUT TESTS
// ============================================================================

test('Input captures chorded left-click fire while holding right-click aim and buffers fast taps', () => {
  const winListeners = new Map<string, Array<(e: any) => void>>();
  const docListeners = new Map<string, Array<(e: any) => void>>();

  const prevWindow = (globalThis as any).window;
  const prevDocument = (globalThis as any).document;

  (globalThis as any).window = {
    innerWidth: 1280,
    innerHeight: 720,
    addEventListener: (type: string, fn: (e: any) => void) => {
      const list = winListeners.get(type) ?? [];
      list.push(fn);
      winListeners.set(type, list);
    },
    removeEventListener: (type: string, fn: (e: any) => void) => {
      const list = winListeners.get(type) ?? [];
      winListeners.set(type, list.filter((f) => f !== fn));
    },
  };
  (globalThis as any).document = {
    pointerLockElement: null,
    documentElement: {},
    addEventListener: (type: string, fn: (e: any) => void) => {
      const list = docListeners.get(type) ?? [];
      list.push(fn);
      docListeners.set(type, list);
    },
    removeEventListener: (type: string, fn: (e: any) => void) => {
      const list = docListeners.get(type) ?? [];
      docListeners.set(type, list.filter((f) => f !== fn));
    },
  };

  const emitWin = (type: string, ev: any) => {
    for (const fn of winListeners.get(type) ?? []) fn(ev);
  };

  try {
    const input = new Input();
    const canvasTarget = { closest: () => null };

    // 1. User holds Right Mouse Button (aim): pointerdown + mousedown fire
    emitWin('pointerdown', { pointerType: 'mouse', button: 2, buttons: 2, clientX: 640, clientY: 360, target: canvasTarget });
    emitWin('mousedown', { button: 2, buttons: 2, clientX: 640, clientY: 360, target: canvasTarget });
    assert.equal(input.rightMouseDown, true);
    assert.equal(input.leftMouseDown, false);

    // 2. While still holding Right Mouse Button, user presses Left Mouse Button (fire):
    // Per W3C Pointer Events spec, pointerdown does NOT fire for the second button — only mousedown + pointermove fire!
    emitWin('mousedown', { button: 0, buttons: 3, clientX: 640, clientY: 360, target: canvasTarget });
    assert.equal(input.rightMouseDown, true);
    assert.equal(input.leftMouseDown, true);
    assert.equal(input.leftTriggerActive, true);

    // 3. Releasing Left Mouse Button while Right Mouse Button stays held fires mouseup (not pointerup)
    emitWin('mouseup', { button: 0, buttons: 2 });
    assert.equal(input.leftMouseDown, false);
    assert.equal(input.rightMouseDown, true);
    // Buffered tap remains active until frameEnd() so rapid shots between frames still fire!
    assert.equal(input.leftTriggerActive, true);

    input.frameEnd();
    assert.equal(input.leftTriggerActive, false);
    assert.equal(input.rightMouseDown, true);

    // 4. pointermove with buttons bitmask sync also catches chorded fire if mousedown happened off-window or via lock
    emitWin('pointermove', { pointerType: 'mouse', button: 0, buttons: 3, clientX: 642, clientY: 361 });
    assert.equal(input.leftMouseDown, true);
    assert.equal(input.leftTriggerActive, true);
    assert.equal(input.rightMouseDown, true);

    // 5. Synthetic locked mousemove with buttons=0 (Chromium pointer-lock re-centering) must NEVER clear held buttons
    const emitDoc = (type: string, ev: any) => {
      for (const fn of docListeners.get(type) ?? []) fn(ev);
    };
    (globalThis as any).document.pointerLockElement = canvasTarget;
    emitDoc('mousemove', { buttons: 0, movementX: 0, movementY: 0 });
    assert.equal(input.rightMouseDown, true);
    assert.equal(input.leftMouseDown, true);
    (globalThis as any).document.pointerLockElement = null;

    // 6. Clicking HUD interactive button does not trigger shooting
    const hudButtonTarget = { closest: (sel: string) => (sel.includes('button') ? {} : null) };
    emitWin('mouseup', { button: 0, buttons: 0 });
    input.frameEnd();
    emitWin('mousedown', { button: 0, buttons: 1, clientX: 100, clientY: 100, target: hudButtonTarget });
    assert.equal(input.leftMouseDown, false);
    assert.equal(input.leftTriggerActive, false);

    input.dispose();
  } finally {
    (globalThis as any).window = prevWindow;
    (globalThis as any).document = prevDocument;
  }
});

// ============================================================================
// ALTERUNAFPS VIEWMODEL MOTION & RELOAD CHOREOGRAPHY TESTS
// ============================================================================

test('evaluateFireAnimation drives recoil kick, slide blowback, trigger squeeze, and settles at zero', () => {
  const peak = evaluateFireAnimation(0.085, 'magnum', false);
  assert.ok(peak.bodyRot[0] > 0.15, 'expected upward recoil pitch kick');
  assert.ok(peak.slideTravel > 0.85, 'expected slide blowback near peak');

  const trig = evaluateFireAnimation(0.04, 'magnum', false);
  assert.ok(trig.triggerPull > 0.85, 'expected trigger squeeze during shot');

  const settled = evaluateFireAnimation(ALTERUNA_FIRE_DURATION + 0.01, 'magnum', false);
  assert.equal(settled.bodyRot[0], 0);
  assert.equal(settled.slideTravel, 0);
  assert.equal(settled.triggerPull, 0);
});

test('evaluateReloadAnimation choreographs mag drop, left-hand swap, and slide/bolt rack for both weapons', () => {
  // Magnum: mag drops out around 28%, seats at 50%, slide racks around 88%
  const magDrop = evaluateReloadAnimation(0.28, 'magnum', true);
  assert.ok(magDrop.magPos[1] < -0.15, 'magnum mag should drop below grip');
  assert.ok(magDrop.leftHandPos[1] < -0.20, 'left hand should follow magazine down');
  assert.equal(magDrop.leftPinch, 1);

  const magSeat = evaluateReloadAnimation(0.50, 'magnum', true);
  assert.ok(Math.abs(magSeat.magPos[1]) < 0.01, 'magnum mag should be seated by 50%');

  const magRack = evaluateReloadAnimation(0.89, 'magnum', true);
  assert.ok(magRack.slidePull > 0.75, 'magnum slide should be racked near 89%');

  const magDone = evaluateReloadAnimation(1.0, 'magnum', true);
  assert.equal(magDone.slidePull, 0);
  assert.equal(magDone.leftHandPos[0], 0);

  // Assault Rifle: bullpup mag drop + left hand reach back + charging bolt rack
  const arDrop = evaluateReloadAnimation(0.32, 'assault_rifle', true);
  assert.ok(arDrop.magPos[1] < -0.15, 'rifle mag should drop');
  assert.ok(arDrop.leftHandPos[2] > 0.25, 'left hand should reach back to bullpup magwell');

  const arBolt = evaluateReloadAnimation(0.83, 'assault_rifle', true);
  assert.ok(arBolt.slidePull > 0.85, 'rifle charging bolt should be pulled back at 83%');
});

test('evaluateLocomotionMotion applies landing dip, sprint cant, and idle breathing', () => {
  const idle = evaluateLocomotionMotion({
    time: 1.0,
    bobT: 0,
    speedNorm: 0,
    sprintBlend: 0,
    aimBlend: 0,
    crouchBlend: 0,
    airBlend: 0,
    landImpulse: 0,
    verticalVel: 0,
    swayX: 0,
    swayY: 0,
  });
  assert.ok(Math.abs(idle.posOffset[0]) > 0.0005, 'idle breathing should subtly sway');

  const landed = evaluateLocomotionMotion({
    time: 1.0,
    bobT: 0,
    speedNorm: 0,
    sprintBlend: 0,
    aimBlend: 0,
    crouchBlend: 0,
    airBlend: 0,
    landImpulse: 1.0,
    verticalVel: 0,
    swayX: 0,
    swayY: 0,
  });
  assert.ok(landed.posOffset[1] < -0.03, 'landing impulse should compress weapon downward');
});
