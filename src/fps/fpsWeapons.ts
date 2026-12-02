/**
 * Pure 2-slot Halo-Classic weapon loadout controller (Three.js-free).
 * Slot 0: Fucile d'Assalto MA5 (automatic rapid-fire rifle, 32-round mag)
 * Slot 1: Pistola Magnum M6 (high-precision semi-auto pistol, 8-round mag, 2x optical zoom)
 */

export type WeaponId = 'assault_rifle' | 'magnum';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  fireMode: 'auto' | 'semi';
  fireRate: number;        // rounds per second
  magSize: number;
  reserveStart: number;
  reserveMax: number;
  reloadTime: number;      // seconds
  swapTime: number;        // seconds to draw
  damageNpc: number;       // damage to police/gang HP (officers have ~2.2-3.5 HP)
  damageCar: number;       // damage to vehicles
  maxRange: number;        // meters
  baseSpread: number;      // radians standing still
  moveSpread: number;      // extra radians at full move speed
  jumpSpread: number;      // extra radians while airborne
  bloomPerShot: number;    // 0..1 normalized bloom impulse per shot
  bloomDecay: number;      // bloom decay per second
  crouchSpreadMul: number; // spread multiplier while crouched
  adsSpreadMul: number;    // spread multiplier while aiming down sights
  adsFovFirst: number;     // target FOV in 1st-person ADS (Magnum = 2x Halo zoom!)
  adsFovThird: number;     // target FOV in 3rd-person ADS
  recoilKick: number;      // viewmodel kick impulse
  cameraKickPitch: number; // radians upward camera kick per shot
  cameraKickYaw: number;   // max radians horizontal camera kick per shot
  tracerColor: number;     // hex color for tracer bolt
}

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  assault_rifle: {
    id: 'assault_rifle',
    name: "Fucile d'Assalto",
    shortName: 'MA5 ASSALTO',
    fireMode: 'auto',
    fireRate: 10.2,
    magSize: 32,
    reserveStart: 160,
    reserveMax: 256,
    reloadTime: 1.7,
    swapTime: 0.28,
    damageNpc: 0.62,
    damageCar: 9,
    maxRange: 84,
    baseSpread: 0.015,
    moveSpread: 0.022,
    jumpSpread: 0.032,
    bloomPerShot: 0.14,
    bloomDecay: 2.35,
    crouchSpreadMul: 0.58,
    adsSpreadMul: 0.62,
    adsFovFirst: 58,
    adsFovThird: 46,
    recoilKick: 0.34,
    cameraKickPitch: 0.011,
    cameraKickYaw: 0.007,
    tracerColor: 0xffe49c,
  },
  magnum: {
    id: 'magnum',
    name: 'Pistola Magnum',
    shortName: 'M6 MAGNUM',
    fireMode: 'semi',
    fireRate: 3.4,
    magSize: 8,
    reserveStart: 48,
    reserveMax: 72,
    reloadTime: 1.25,
    swapTime: 0.22,
    damageNpc: 1.45,
    damageCar: 18,
    maxRange: 108,
    baseSpread: 0.0035,
    moveSpread: 0.009,
    jumpSpread: 0.018,
    bloomPerShot: 0.36,
    bloomDecay: 2.9,
    crouchSpreadMul: 0.55,
    adsSpreadMul: 0.24,
    adsFovFirst: 38,
    adsFovThird: 36,
    recoilKick: 0.62,
    cameraKickPitch: 0.032,
    cameraKickYaw: 0.009,
    tracerColor: 0xfff3c4,
  },
};

export interface WeaponSlotState {
  id: WeaponId;
  mag: number;
  reserve: number;
}

export interface WeaponLoadoutState {
  slots: [WeaponSlotState, WeaponSlotState];
  activeIndex: 0 | 1;
  fireCd: number;
  reloading: boolean;
  reloadT: number;
  /** >0 while holstering/drawing a weapon during swap */
  swapTimer: number;
  swapDuration: number;
  /** 0..1 dynamic bloom */
  bloom: number;
  /** 0..1 viewmodel recoil kick */
  recoil: number;
  /** Tracks previous trigger press to enforce semi-auto gating on Magnum */
  triggerHeldPrev: boolean;
}

export interface WeaponStepResult {
  reloaded: boolean;
  swapped: boolean;
}

export interface WeaponFireResult {
  fired: boolean;
  spec: WeaponSpec;
  spreadRad: number;
  kickPitch: number;
  kickYaw: number;
  autoReloadStarted: boolean;
}

export function createWeaponLoadout(): WeaponLoadoutState {
  return {
    slots: [
      {
        id: 'assault_rifle',
        mag: WEAPON_SPECS.assault_rifle.magSize,
        reserve: WEAPON_SPECS.assault_rifle.reserveStart,
      },
      {
        id: 'magnum',
        mag: WEAPON_SPECS.magnum.magSize,
        reserve: WEAPON_SPECS.magnum.reserveStart,
      },
    ],
    activeIndex: 0,
    fireCd: 0,
    reloading: false,
    reloadT: 0,
    swapTimer: 0,
    swapDuration: 0.26,
    bloom: 0,
    recoil: 0,
    triggerHeldPrev: false,
  };
}

export function getActiveSlot(state: WeaponLoadoutState): WeaponSlotState {
  return state.slots[state.activeIndex];
}

export function getSecondarySlot(state: WeaponLoadoutState): WeaponSlotState {
  return state.slots[state.activeIndex === 0 ? 1 : 0];
}

export function getActiveSpec(state: WeaponLoadoutState): WeaponSpec {
  return WEAPON_SPECS[state.slots[state.activeIndex].id];
}

export function getReloadProgress(state: WeaponLoadoutState): number {
  if (!state.reloading) return 0;
  const spec = getActiveSpec(state);
  return Math.min(1, state.reloadT / spec.reloadTime);
}

export function getSwapProgress(state: WeaponLoadoutState): number {
  if (state.swapTimer <= 0 || state.swapDuration <= 0) return 0;
  return Math.max(0, Math.min(1, state.swapTimer / state.swapDuration));
}

export function selectWeaponSlot(state: WeaponLoadoutState, targetIndex: 0 | 1): boolean {
  if (state.activeIndex === targetIndex) return false;
  state.activeIndex = targetIndex;
  const spec = getActiveSpec(state);
  state.reloading = false;
  state.reloadT = 0;
  state.fireCd = 0;
  state.swapDuration = spec.swapTime;
  state.swapTimer = spec.swapTime;
  state.bloom = Math.min(state.bloom, 0.25);
  state.triggerHeldPrev = false;
  return true;
}

export function toggleWeaponSlot(state: WeaponLoadoutState): boolean {
  return selectWeaponSlot(state, state.activeIndex === 0 ? 1 : 0);
}

export function cycleWeaponWheel(state: WeaponLoadoutState, wheelDeltaY: number): boolean {
  if (Math.abs(wheelDeltaY) < 1) return false;
  return toggleWeaponSlot(state);
}

export function startWeaponReload(state: WeaponLoadoutState): boolean {
  if (state.reloading || state.swapTimer > 0) return false;
  const slot = getActiveSlot(state);
  const spec = WEAPON_SPECS[slot.id];
  if (slot.mag >= spec.magSize || slot.reserve <= 0) return false;
  state.reloading = true;
  state.reloadT = 0;
  return true;
}

export function stepWeaponLoadout(state: WeaponLoadoutState, dt: number): WeaponStepResult {
  const safeDt = Math.max(0, Math.min(dt, 0.1));
  const spec = getActiveSpec(state);
  state.fireCd = Math.max(0, state.fireCd - safeDt);
  state.recoil = Math.max(0, state.recoil - safeDt * 6.2);
  state.bloom = Math.max(0, state.bloom - safeDt * spec.bloomDecay);

  let swapped = false;
  if (state.swapTimer > 0) {
    state.swapTimer = Math.max(0, state.swapTimer - safeDt);
    if (state.swapTimer === 0) swapped = true;
  }

  let reloaded = false;
  if (state.reloading) {
    state.reloadT += safeDt;
    if (state.reloadT >= spec.reloadTime) {
      const slot = getActiveSlot(state);
      const need = spec.magSize - slot.mag;
      const take = Math.min(need, slot.reserve);
      slot.mag += take;
      slot.reserve -= take;
      state.reloading = false;
      state.reloadT = 0;
      reloaded = true;
    }
  }

  return { reloaded, swapped };
}

export function computeWeaponSpreadRad(
  state: WeaponLoadoutState,
  opts: { speedNorm: number; crouching: boolean; airborne: boolean; aiming: boolean },
): number {
  const spec = getActiveSpec(state);
  let spread =
    spec.baseSpread +
    spec.moveSpread * Math.max(0, Math.min(1.2, opts.speedNorm)) +
    (opts.airborne ? spec.jumpSpread : 0) +
    state.bloom * (spec.id === 'assault_rifle' ? 0.036 : 0.022);
  if (opts.crouching) spread *= spec.crouchSpreadMul;
  if (opts.aiming) spread *= spec.adsSpreadMul;
  return spread;
}

export function tryFireActiveWeapon(
  state: WeaponLoadoutState,
  triggerDown: boolean,
  opts: { speedNorm: number; crouching: boolean; airborne: boolean; aiming: boolean },
  randSigned: () => number = () => (Math.random() - 0.5) * 2,
): WeaponFireResult {
  const spec = getActiveSpec(state);
  const slot = getActiveSlot(state);
  const wasHeld = state.triggerHeldPrev;
  state.triggerHeldPrev = triggerDown;

  if (!triggerDown || state.reloading || state.swapTimer > 0 || state.fireCd > 0) {
    return { fired: false, spec, spreadRad: 0, kickPitch: 0, kickYaw: 0, autoReloadStarted: false };
  }

  // Semi-auto gating for Magnum
  if (spec.fireMode === 'semi' && wasHeld) {
    return { fired: false, spec, spreadRad: 0, kickPitch: 0, kickYaw: 0, autoReloadStarted: false };
  }

  if (slot.mag <= 0) {
    const started = startWeaponReload(state);
    return { fired: false, spec, spreadRad: 0, kickPitch: 0, kickYaw: 0, autoReloadStarted: started };
  }

  const spreadRad = computeWeaponSpreadRad(state, opts);
  slot.mag -= 1;
  state.fireCd = 1 / spec.fireRate;
  state.recoil = Math.min(1, state.recoil + spec.recoilKick);
  state.bloom = Math.min(1, state.bloom + spec.bloomPerShot);

  const crouchRecoilMul = opts.crouching ? 0.72 : 1.0;
  const adsRecoilMul = opts.aiming ? 0.78 : 1.0;
  const kickPitch = spec.cameraKickPitch * crouchRecoilMul * adsRecoilMul;
  const kickYaw = randSigned() * spec.cameraKickYaw * crouchRecoilMul * adsRecoilMul;

  let autoReloadStarted = false;
  if (slot.mag === 0 && slot.reserve > 0) {
    autoReloadStarted = startWeaponReload(state);
  }

  return {
    fired: true,
    spec,
    spreadRad,
    kickPitch,
    kickYaw,
    autoReloadStarted,
  };
}

export function refillLoadoutAmmo(state: WeaponLoadoutState, ratio = 0.5): void {
  for (const slot of state.slots) {
    const spec = WEAPON_SPECS[slot.id];
    const add = Math.round(spec.reserveMax * ratio);
    slot.reserve = Math.min(spec.reserveMax, slot.reserve + add);
  }
}
