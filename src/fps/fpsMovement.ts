/**
 * Pure Halo-Classic FPS movement & stance physics (Three.js-free for deterministic unit testing).
 * Handles floaty Halo jump arc, coyote time, jump input buffering, crouch toggle/hold,
 * mid-air crouch-jump tuck, smooth eye-height transitions, and landing dip impulse.
 */

export const HALO_MOVEMENT_CONFIG = {
  gravity: 19.5,            // m/s^2 — classic Halo floaty jump arc
  jumpSpeed: 8.35,          // m/s — ~1.79m apex
  coyoteDuration: 0.12,     // seconds after leaving ground where jump still fires
  jumpBufferDuration: 0.14, // seconds before landing where jump press is queued
  crouchSpeedMul: 0.56,     // speed multiplier when crouched on ground
  airSpeedMul: 0.92,        // horizontal speed cap in mid-air
  airControlDamp: 3.6,      // softer horizontal steering in air
  groundControlDamp: 11.5,  // snappy Halo ground strafe acceleration
  standEyeHeight: 1.43,     // first-person standing eye height (m)
  crouchEyeHeight: 0.94,    // first-person crouched eye height (m)
  thirdStandHeight: 1.36,   // third-person pivot height standing
  thirdCrouchHeight: 0.95,  // third-person pivot height crouched
  crouchLerpRate: 12.0,     // crouch blend speed
  crouchJumpLift: 0.24,     // extra foot clearance when tucking knees mid-air
} as const;

export interface FpsMovementState {
  /** Height offset above local terrain groundY (>= 0) */
  y: number;
  /** Vertical velocity (m/s) */
  vy: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  /** Logical crouch intent (after hold/toggle resolution) */
  crouching: boolean;
  /** Smooth 0..1 crouch posture alpha for camera & character animation */
  crouchAlpha: number;
  /** Toggle memory for C key */
  crouchToggled: boolean;
  /** Landing impact camera dip 0..1 */
  landImpulse: number;
  /** One-frame event flags */
  justJumped: boolean;
  justLanded: boolean;
}

export interface FpsMovementInput {
  /** True on the exact frame Space was pressed */
  jumpPressed: boolean;
  /** True while Space is held */
  jumpHeld?: boolean;
  /** Hold-to-crouch key (e.g., Ctrl) */
  crouchHold: boolean;
  /** Toggle-crouch key pressed this frame (e.g., C) */
  crouchTogglePressed: boolean;
  /** Sprint cancels toggled crouch automatically */
  sprinting?: boolean;
}

export function createFpsMovementState(): FpsMovementState {
  return {
    y: 0,
    vy: 0,
    grounded: true,
    coyoteTimer: HALO_MOVEMENT_CONFIG.coyoteDuration,
    jumpBufferTimer: 0,
    crouching: false,
    crouchAlpha: 0,
    crouchToggled: false,
    landImpulse: 0,
    justJumped: false,
    justLanded: false,
  };
}

export function resetFpsMovementState(state: FpsMovementState): void {
  state.y = 0;
  state.vy = 0;
  state.grounded = true;
  state.coyoteTimer = HALO_MOVEMENT_CONFIG.coyoteDuration;
  state.jumpBufferTimer = 0;
  state.crouching = false;
  state.crouchAlpha = 0;
  state.crouchToggled = false;
  state.landImpulse = 0;
  state.justJumped = false;
  state.justLanded = false;
}

export function stepFpsMovement(
  state: FpsMovementState,
  dt: number,
  input: FpsMovementInput,
): FpsMovementState {
  const safeDt = Math.max(0, Math.min(dt, 0.1));
  state.justJumped = false;
  state.justLanded = false;

  // 1. Resolve crouch intent (hold OR toggle; sprinting while grounded stands up)
  if (input.crouchTogglePressed) {
    state.crouchToggled = !state.crouchToggled;
  }
  if (input.sprinting && state.grounded && !input.crouchHold && state.crouchToggled) {
    state.crouchToggled = false;
  }
  state.crouching = input.crouchHold || state.crouchToggled;

  // 2. Coyote time & jump input buffer
  if (state.grounded) {
    state.coyoteTimer = HALO_MOVEMENT_CONFIG.coyoteDuration;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - safeDt);
  }

  if (input.jumpPressed) {
    state.jumpBufferTimer = HALO_MOVEMENT_CONFIG.jumpBufferDuration;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - safeDt);
  }

  // 3. Fire jump if buffered and within coyote window
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = HALO_MOVEMENT_CONFIG.jumpSpeed;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    state.justJumped = true;
    // Standing up from toggle-crouch on jump feels crisp like Halo Classic
    if (state.crouchToggled && !input.crouchHold) {
      state.crouchToggled = false;
      state.crouching = false;
    }
  }

  // 4. Integrate vertical Halo arc
  if (!state.grounded || state.vy > 0 || state.y > 0) {
    state.vy -= HALO_MOVEMENT_CONFIG.gravity * safeDt;
    state.y += state.vy * safeDt;

    if (state.y <= 0) {
      const impactSpeed = Math.abs(state.vy);
      state.y = 0;
      state.vy = 0;
      if (!state.grounded) {
        state.grounded = true;
        state.justLanded = true;
        state.landImpulse = Math.min(1, impactSpeed / (HALO_MOVEMENT_CONFIG.jumpSpeed * 1.15));
      }
    }
  }

  // 5. Smooth crouch posture & landing dip decay
  const targetCrouch = state.crouching ? 1 : 0;
  const crouchStep = 1 - Math.exp(-HALO_MOVEMENT_CONFIG.crouchLerpRate * safeDt);
  state.crouchAlpha += (targetCrouch - state.crouchAlpha) * crouchStep;
  if (Math.abs(state.crouchAlpha - targetCrouch) < 0.002) {
    state.crouchAlpha = targetCrouch;
  }

  state.landImpulse = Math.max(0, state.landImpulse - safeDt * 4.8);
  return state;
}

/** First-person eye height offset above terrain groundY (includes jump height, crouch drop & landing dip) */
export function getFirstPersonEyeOffset(state: FpsMovementState): number {
  const baseEye =
    HALO_MOVEMENT_CONFIG.standEyeHeight +
    (HALO_MOVEMENT_CONFIG.crouchEyeHeight - HALO_MOVEMENT_CONFIG.standEyeHeight) * state.crouchAlpha;
  const crouchJumpOffset = !state.grounded ? state.crouchAlpha * HALO_MOVEMENT_CONFIG.crouchJumpLift : 0;
  const landDip = state.landImpulse * 0.095;
  return state.y + baseEye + crouchJumpOffset - landDip;
}

/** Third-person camera pivot height offset above terrain groundY */
export function getThirdPersonPivotOffset(state: FpsMovementState): number {
  const basePivot =
    HALO_MOVEMENT_CONFIG.thirdStandHeight +
    (HALO_MOVEMENT_CONFIG.thirdCrouchHeight - HALO_MOVEMENT_CONFIG.thirdStandHeight) * state.crouchAlpha;
  const landDip = state.landImpulse * 0.06;
  return state.y + basePivot - landDip;
}

/** Horizontal speed multiplier based on crouch / airborne state */
export function getMovementSpeedMultiplier(state: FpsMovementState): number {
  if (!state.grounded) return HALO_MOVEMENT_CONFIG.airSpeedMul;
  return 1 - (1 - HALO_MOVEMENT_CONFIG.crouchSpeedMul) * state.crouchAlpha;
}

/** Player hitbox height above groundY (shorter when crouched behind low cover!) */
export function getPlayerHitboxHeight(state: FpsMovementState): number {
  return 1.60 - state.crouchAlpha * 0.52;
}
