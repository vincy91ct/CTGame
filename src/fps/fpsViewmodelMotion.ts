import { clamp } from '../utils';
import type { WeaponId } from './fpsWeapons';

/**
 * Pure First-Person Viewmodel Motion & Reload Choreography (Three.js-free for unit tests).
 * Ported from Multiplayer FPS Template (AlterunaFPS):
 *  - Pistol Fire.anim (0.4167s multi-stage kick + overshoot recovery, slide blowback, trigger & hammer)
 *  - Pistol Reload.anim (normalized 0..1 tactical reload: tilt, mag release, mag drop/swap, slide rack, HandIKLeft)
 *  - Assault Rifle tactical reload adaptation (bullpup mag drop/insert + charging bolt rack + HandIKLeft)
 *  - CharacterAnimationController locomotion/jump/land + GunLooker aim-follow inertia
 */

export const ALTERUNA_FIRE_DURATION = 0.4167;
const DEG2RAD = Math.PI / 180;

export interface Vec3Tuple {
  0: number;
  1: number;
  2: number;
}

type Key1 = readonly [number, number];
type Key3 = readonly [number, number, number, number]; // [t, x, y, z]

function sampleKey1(keys: readonly Key1[], t: number): number {
  if (t <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (t >= last[0]) return last[1];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= a[0] && t <= b[0]) {
      const span = b[0] - a[0];
      const u = span > 1e-6 ? (t - a[0]) / span : 0;
      // Smooth hermite-like ease for natural animation curves
      const s = u * u * (3 - 2 * u);
      return a[1] + (b[1] - a[1]) * s;
    }
  }
  return last[1];
}

function sampleKey3(keys: readonly Key3[], t: number, out: [number, number, number]): [number, number, number] {
  if (t <= keys[0][0]) {
    out[0] = keys[0][1];
    out[1] = keys[0][2];
    out[2] = keys[0][3];
    return out;
  }
  const last = keys[keys.length - 1];
  if (t >= last[0]) {
    out[0] = last[1];
    out[1] = last[2];
    out[2] = last[3];
    return out;
  }
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= a[0] && t <= b[0]) {
      const span = b[0] - a[0];
      const u = span > 1e-6 ? (t - a[0]) / span : 0;
      const s = u * u * (3 - 2 * u);
      out[0] = a[1] + (b[1] - a[1]) * s;
      out[1] = a[2] + (b[2] - a[2]) * s;
      out[2] = a[3] + (b[3] - a[3]) * s;
      return out;
    }
  }
  out[0] = last[1];
  out[1] = last[2];
  out[2] = last[3];
  return out;
}

// ============================================================================
// 1. PISTOL / RIFLE FIRE ANIMATION (from AlterunaFPS Pistol Fire.anim)
// ============================================================================

// Exact keyframe shapes from Pistol Fire.anim (t in 0..0.4167s), mapped to Three.js viewmodel space (+X right, +Y up, -Z forward)
const FIRE_BODY_ROT_DEG: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.0333, 0, 0, 0],
  [0.10, 16.126, -3.2, 3.269],
  [0.30, -4.8, 1.4, -3.4],
  [0.3667, 1.378, 0, 0],
  [0.4167, 0, 0, 0],
];

const FIRE_BODY_POS: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.0333, 0, 0, 0],
  [0.10, -0.004, 0.012, 0.048],
  [0.30, 0.002, -0.004, -0.012],
  [0.3667, 0, 0.002, 0.003],
  [0.4167, 0, 0, 0],
];

const FIRE_SLIDE_Z: readonly Key1[] = [
  [0.0, 0],
  [0.025, 0],
  [0.0833, 1.0],
  [0.25, 0],
  [0.2833, 0.22],
  [0.3333, 0],
  [0.4167, 0],
];

const FIRE_TRIGGER_PULL: readonly Key1[] = [
  [0.0, 0],
  [0.0167, 1.0],
  [0.0667, 1.0],
  [0.15, 0],
  [0.4167, 0],
];

const FIRE_HAMMER_COCK: readonly Key1[] = [
  [0.0, 0],
  [0.0167, 1.0],
  [0.05, 1.0],
  [0.1833, 1.0],
  [0.25, 0],
  [0.2833, 0.55],
  [0.3833, 0],
  [0.4167, 0],
];

export interface FireAnimSample {
  bodyPos: [number, number, number];
  bodyRot: [number, number, number];
  slideTravel: number;   // 0..1 normalized blowback
  triggerPull: number;   // 0..1 trigger & right-index finger squeeze
  hammerCock: number;    // 0..1 hammer snap
}

export function createFireAnimSample(): FireAnimSample {
  return {
    bodyPos: [0, 0, 0],
    bodyRot: [0, 0, 0],
    slideTravel: 0,
    triggerPull: 0,
    hammerCock: 0,
  };
}

export function evaluateFireAnimation(
  elapsedSec: number,
  weaponId: WeaponId,
  aiming: boolean,
  out: FireAnimSample = createFireAnimSample(),
): FireAnimSample {
  if (elapsedSec < 0 || elapsedSec >= ALTERUNA_FIRE_DURATION) {
    out.bodyPos[0] = out.bodyPos[1] = out.bodyPos[2] = 0;
    out.bodyRot[0] = out.bodyRot[1] = out.bodyRot[2] = 0;
    out.slideTravel = 0;
    out.triggerPull = 0;
    out.hammerCock = 0;
    return out;
  }

  // Assault rifle fires faster, so compress the kick scale cleanly while keeping Alteruna's snappy rebound feel
  const rotScale = (weaponId === 'magnum' ? 1.0 : 0.42) * (aiming ? 0.58 : 1.0);
  const posScale = (weaponId === 'magnum' ? 1.0 : 0.65) * (aiming ? 0.62 : 1.0);

  sampleKey3(FIRE_BODY_POS, elapsedSec, out.bodyPos);
  out.bodyPos[0] *= posScale;
  out.bodyPos[1] *= posScale;
  out.bodyPos[2] *= posScale;

  sampleKey3(FIRE_BODY_ROT_DEG, elapsedSec, out.bodyRot);
  out.bodyRot[0] *= DEG2RAD * rotScale;
  out.bodyRot[1] *= DEG2RAD * rotScale;
  out.bodyRot[2] *= DEG2RAD * rotScale;

  out.slideTravel = sampleKey1(FIRE_SLIDE_Z, elapsedSec);
  out.triggerPull = sampleKey1(FIRE_TRIGGER_PULL, elapsedSec);
  out.hammerCock = sampleKey1(FIRE_HAMMER_COCK, elapsedSec);
  return out;
}

// ============================================================================
// 2. RELOAD CHOREOGRAPHY (from AlterunaFPS Pistol Reload.anim, normalized 0..1)
// ============================================================================

// Magnum reload curves (normalized from t / 3.05s of Pistol Reload.anim)
const MAG_RELOAD_BODY_ROT_DEG: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.1038, 7.19, 19.5, 34.0],    // tilt pistol inward/sideways toward viewer
  [0.1530, 10.53, 22.5, 36.5],
  [0.3552, 7.63, 21.0, 36.0],
  [0.4372, 6.95, 19.0, 21.5],
  [0.4973, 1.01, 16.0, 19.5],    // magazine seated
  [0.7200, 12.5, -6.0, -4.0],    // rotate slightly right so left hand reaches slide
  [0.8470, 18.12, -14.5, -3.5],
  [0.8579, 27.5, -15.5, -4.0],   // crisp rack impulse
  [0.9071, 21.0, -13.0, -3.0],
  [0.9891, 0, 0, 0],
  [1.0, 0, 0, 0],
];

const MAG_RELOAD_BODY_POS: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.153, -0.028, -0.042, 0.035],
  [0.355, -0.026, -0.045, 0.032],
  [0.497, -0.022, -0.025, 0.030],
  [0.847, 0.012, -0.014, 0.022],
  [0.868, 0.015, -0.026, 0.032], // slide-rack jolt
  [0.920, 0.005, -0.010, 0.012],
  [1.0, 0, 0, 0],
];

// Magazine offset relative to seated position in Magnum grip
const MAG_RELOAD_MAG_POS: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.104, 0, 0, 0],
  [0.164, 0, -0.045, 0.012],
  [0.230, -0.045, -0.220, 0.065], // dropped out to pouch
  [0.328, -0.045, -0.220, 0.065],
  [0.437, 0, -0.045, 0.012],      // fresh mag guided up
  [0.492, 0, 0, 0],               // seated
  [1.0, 0, 0, 0],
];

const MAG_RELOAD_MAG_ROT_DEG: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.164, 0, 0, 0],
  [0.230, -18, 12, -16],
  [0.328, -18, 12, -16],
  [0.437, 0, 0, 0],
  [1.0, 0, 0, 0],
];

// HandIKLeft offset from default support grip (in weapon-local space) for Magnum
const MAG_RELOAD_LEFTHAND_POS: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.055, -0.045, -0.035, 0.045],  // detach from grip
  [0.104, -0.020, -0.105, 0.065],  // reach bottom of magwell
  [0.164, -0.020, -0.105, 0.065],
  [0.230, -0.065, -0.265, 0.110],  // drop old mag & grab fresh mag
  [0.328, -0.065, -0.265, 0.110],
  [0.437, -0.015, -0.115, 0.065],  // push fresh mag upward
  [0.492, -0.008, -0.065, 0.048],  // slap mag home
  [0.661, -0.078, 0.025, 0.010],   // sweep around toward slide
  [0.748, -0.048, 0.068, -0.065],  // reach top/side of slide
  [0.836, -0.036, 0.074, -0.048],  // grasp slide serrations
  [0.907, -0.036, 0.072, 0.015],   // rack slide rearward (+Z)
  [0.956, -0.052, 0.025, 0.015],   // release slide & return
  [1.0, 0, 0, 0],
];

const MAG_RELOAD_LEFTHAND_ROT_DEG: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.055, -18, 12, 24],
  [0.164, -22, 18, 35],
  [0.230, -28, 22, 40],
  [0.328, -28, 22, 40],
  [0.492, -16, 10, 22],
  [0.748, 14, -28, -42],
  [0.836, 18, -32, -48],
  [0.907, 14, -26, -38],
  [1.0, 0, 0, 0],
];

const MAG_RELOAD_SLIDE: readonly Key1[] = [
  [0.0, 0],
  [0.842, 0],
  [0.902, 1.0],
  [0.912, 1.0],
  [0.945, 0],
  [1.0, 0],
];

const MAG_RELOAD_MAG_RELEASE: readonly Key1[] = [
  [0.0, 0],
  [0.055, 0],
  [0.109, 1.0],
  [0.137, 0],
  [0.470, 0],
  [0.486, 1.0],
  [0.508, 0],
  [1.0, 0],
];

// Assault Rifle reload curves (adapted AlterunaFPS choreography for MA5 bullpup + charging bolt)
const AR_RELOAD_BODY_ROT_DEG: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.11, 10.5, 20.0, 28.0],   // cant rifle inward so left hand accesses rear bullpup mag
  [0.24, 13.0, 22.0, 31.0],
  [0.46, 8.0, 17.5, 23.0],
  [0.51, 12.5, 16.0, 21.0],   // mag slap upward impulse
  [0.70, 16.0, -11.0, -14.0], // tilt slightly left/up to expose right-side/top charging bolt
  [0.82, 21.0, -12.5, -16.0], // bolt pull tension
  [0.86, 15.0, -9.0, -10.0],  // bolt snap forward
  [1.0, 0, 0, 0],
];

const AR_RELOAD_BODY_POS: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.12, -0.025, -0.036, 0.035],
  [0.46, -0.022, -0.038, 0.032],
  [0.51, -0.018, -0.016, 0.024],
  [0.82, 0.016, -0.024, 0.036],
  [0.87, 0.008, -0.015, 0.015],
  [1.0, 0, 0, 0],
];

const AR_RELOAD_MAG_POS: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.14, 0, 0, 0],
  [0.21, 0, -0.06, 0.02],
  [0.28, -0.035, -0.25, 0.065],
  [0.37, -0.035, -0.25, 0.065],
  [0.45, 0, -0.055, 0.015],
  [0.50, 0, 0, 0],
  [1.0, 0, 0, 0],
];

const AR_RELOAD_MAG_ROT_DEG: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.21, 8, 0, 0],
  [0.28, 22, 10, -12],
  [0.37, 22, 10, -12],
  [0.45, 5, 0, 0],
  [0.50, 0, 0, 0],
  [1.0, 0, 0, 0],
];

// HandIKLeft relative to AR front handguard support grip -> reaches back to bullpup mag (z +0.30) then to bolt
const AR_RELOAD_LEFTHAND_POS: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.07, -0.045, -0.045, 0.085],  // detach from handguard
  [0.16, -0.015, -0.075, 0.275],  // grab bullpup mag
  [0.28, -0.055, -0.255, 0.320],  // drop old mag & fetch fresh mag
  [0.37, -0.055, -0.255, 0.320],
  [0.46, -0.015, -0.095, 0.285],  // insert fresh mag
  [0.51, -0.010, -0.055, 0.275],  // slap mag home
  [0.67, -0.075, 0.065, 0.115],   // sweep up to charging bolt
  [0.74, -0.052, 0.088, 0.075],   // hook charging handle
  [0.83, -0.052, 0.086, 0.145],   // pull bolt rearward (+Z)
  [0.88, -0.062, 0.055, 0.085],   // release bolt
  [1.0, 0, 0, 0],
];

const AR_RELOAD_LEFTHAND_ROT_DEG: readonly Key3[] = [
  [0.0, 0, 0, 0],
  [0.16, -18, 16, 28],
  [0.28, -26, 24, 38],
  [0.37, -26, 24, 38],
  [0.51, -12, 12, 20],
  [0.74, 15, -26, -42],
  [0.83, 18, -30, -46],
  [1.0, 0, 0, 0],
];

const AR_RELOAD_BOLT: readonly Key1[] = [
  [0.0, 0],
  [0.74, 0],
  [0.83, 1.0],
  [0.855, 1.0],
  [0.895, 0],
  [1.0, 0],
];

export interface ReloadAnimSample {
  bodyPos: [number, number, number];
  bodyRot: [number, number, number];
  magPos: [number, number, number];
  magRot: [number, number, number];
  magVisible: boolean;
  magRelease: number;
  slidePull: number;
  hammerCock: number;
  leftHandPos: [number, number, number];
  leftHandRot: [number, number, number];
  /** 0 = normal grip, 1 = pinched fingers grabbing mag/slide */
  leftPinch: number;
}

export function createReloadAnimSample(): ReloadAnimSample {
  return {
    bodyPos: [0, 0, 0],
    bodyRot: [0, 0, 0],
    magPos: [0, 0, 0],
    magRot: [0, 0, 0],
    magVisible: true,
    magRelease: 0,
    slidePull: 0,
    hammerCock: 0,
    leftHandPos: [0, 0, 0],
    leftHandRot: [0, 0, 0],
    leftPinch: 0,
  };
}

export function evaluateReloadAnimation(
  reloadPct: number,
  weaponId: WeaponId,
  active: boolean,
  out: ReloadAnimSample = createReloadAnimSample(),
): ReloadAnimSample {
  if (!active) {
    out.bodyPos[0] = out.bodyPos[1] = out.bodyPos[2] = 0;
    out.bodyRot[0] = out.bodyRot[1] = out.bodyRot[2] = 0;
    out.magPos[0] = out.magPos[1] = out.magPos[2] = 0;
    out.magRot[0] = out.magRot[1] = out.magRot[2] = 0;
    out.magVisible = true;
    out.magRelease = 0;
    out.slidePull = 0;
    out.hammerCock = 0;
    out.leftHandPos[0] = out.leftHandPos[1] = out.leftHandPos[2] = 0;
    out.leftHandRot[0] = out.leftHandRot[1] = out.leftHandRot[2] = 0;
    out.leftPinch = 0;
    return out;
  }

  const p = clamp(reloadPct, 0, 1);
  if (weaponId === 'magnum') {
    sampleKey3(MAG_RELOAD_BODY_POS, p, out.bodyPos);
    sampleKey3(MAG_RELOAD_BODY_ROT_DEG, p, out.bodyRot);
    sampleKey3(MAG_RELOAD_MAG_POS, p, out.magPos);
    sampleKey3(MAG_RELOAD_MAG_ROT_DEG, p, out.magRot);
    sampleKey3(MAG_RELOAD_LEFTHAND_POS, p, out.leftHandPos);
    sampleKey3(MAG_RELOAD_LEFTHAND_ROT_DEG, p, out.leftHandRot);
    out.magVisible = p < 0.24 || p > 0.31;
    out.magRelease = sampleKey1(MAG_RELOAD_MAG_RELEASE, p);
    out.slidePull = sampleKey1(MAG_RELOAD_SLIDE, p);
    out.hammerCock = out.slidePull;
    out.leftPinch = (p > 0.14 && p < 0.48) || (p > 0.75 && p < 0.92) ? 1 : 0;
  } else {
    sampleKey3(AR_RELOAD_BODY_POS, p, out.bodyPos);
    sampleKey3(AR_RELOAD_BODY_ROT_DEG, p, out.bodyRot);
    sampleKey3(AR_RELOAD_MAG_POS, p, out.magPos);
    sampleKey3(AR_RELOAD_MAG_ROT_DEG, p, out.magRot);
    sampleKey3(AR_RELOAD_LEFTHAND_POS, p, out.leftHandPos);
    sampleKey3(AR_RELOAD_LEFTHAND_ROT_DEG, p, out.leftHandRot);
    out.magVisible = p < 0.29 || p > 0.36;
    out.magRelease = p > 0.11 && p < 0.19 ? 1 : 0;
    out.slidePull = sampleKey1(AR_RELOAD_BOLT, p);
    out.hammerCock = 0;
    out.leftPinch = (p > 0.14 && p < 0.50) || (p > 0.72 && p < 0.87) ? 1 : 0;
  }

  for (let i = 0; i < 3; i++) {
    out.bodyRot[i] *= DEG2RAD;
    out.magRot[i] *= DEG2RAD;
    out.leftHandRot[i] *= DEG2RAD;
  }
  return out;
}

// ============================================================================
// 3. LOCOMOTION, JUMP / IN-AIR, LANDING, IDLE & GUNLOOKER INERTIA
//    (ported from CharacterAnimationController + PlayerController.Gun.cs)
// ============================================================================

export interface LocomotionMotionInput {
  time: number;
  bobT: number;
  speedNorm: number;
  sprintBlend: number;
  aimBlend: number;
  crouchBlend: number;
  airBlend: number;
  landImpulse: number;
  verticalVel: number;
  swayX: number;
  swayY: number;
}

export interface LocomotionMotionSample {
  posOffset: [number, number, number];
  rotOffset: [number, number, number];
}

export function createLocomotionMotionSample(): LocomotionMotionSample {
  return {
    posOffset: [0, 0, 0],
    rotOffset: [0, 0, 0],
  };
}

export function evaluateLocomotionMotion(
  inp: LocomotionMotionInput,
  out: LocomotionMotionSample = createLocomotionMotionSample(),
): LocomotionMotionSample {
  const adsMute = 1 - inp.aimBlend * 0.82;
  const idleFactor = clamp(1 - inp.speedNorm * 1.4, 0, 1) * (1 - inp.airBlend * 0.7);

  // Stand--Idle subtle breathing figure-8 (AlterunaFPS 4.93s calm cycle)
  const breathX = Math.sin(inp.time * 1.32) * 0.0026 * idleFactor * adsMute;
  const breathY = Math.cos(inp.time * 2.15) * 0.0032 * idleFactor * adsMute;
  const breathPitch = Math.sin(inp.time * 2.15) * 0.008 * idleFactor * adsMute;

  // Walk_N / Run_N figure-8 weapon bob + stride roll
  const moveAmp = clamp(inp.speedNorm, 0, 1.3) * (1 - inp.airBlend * 0.75) * adsMute;
  const sprintBoost = 1 + inp.sprintBlend * 0.65;
  const walkX = Math.sin(inp.bobT) * 0.0115 * moveAmp * sprintBoost;
  const walkY = -Math.abs(Math.cos(inp.bobT)) * 0.011 * moveAmp * sprintBoost;
  const walkRoll = Math.sin(inp.bobT) * 0.022 * moveAmp * sprintBoost;

  // Jump--Jump / Jump--InAir vertical velocity inertia & airborne float posture
  const airVelShift = clamp(-inp.verticalVel * 0.0032, -0.026, 0.026) * inp.airBlend;
  const airFloatY = -inp.airBlend * 0.014;
  const airPitch = clamp(-inp.verticalVel * 0.008, -0.055, 0.055) * inp.airBlend;

  // Walk_N_Land / Run_N_Land landing compression dip
  const landDip = -inp.landImpulse * 0.044;
  const landPitch = -inp.landImpulse * 0.11;
  const landRoll = inp.landImpulse * 0.045;

  // Crouch tactical cant
  const crouchX = -inp.crouchBlend * 0.015 * (1 - inp.aimBlend);
  const crouchY = -inp.crouchBlend * 0.010 * (1 - inp.aimBlend);
  const crouchRoll = inp.crouchBlend * 0.095 * (1 - inp.aimBlend);

  // Sprint tactical carry
  const sprintX = -inp.sprintBlend * 0.042;
  const sprintY = -inp.sprintBlend * 0.036;
  const sprintZ = inp.sprintBlend * 0.024;
  const sprintPitch = -inp.sprintBlend * 0.16;
  const sprintYaw = inp.sprintBlend * 0.28;
  const sprintRoll = inp.sprintBlend * 0.13;

  // GunLooker smooth look inertia + banking roll
  const lookX = inp.swayX;
  const lookY = inp.swayY;

  out.posOffset[0] = breathX + walkX + crouchX + sprintX + lookX;
  out.posOffset[1] = breathY + walkY + airFloatY + airVelShift + landDip + crouchY + sprintY + lookY;
  out.posOffset[2] = sprintZ;

  out.rotOffset[0] = breathPitch + airPitch + landPitch + sprintPitch + lookY * 1.45;
  out.rotOffset[1] = sprintYaw - lookX * 1.65;
  out.rotOffset[2] = walkRoll + landRoll + crouchRoll + sprintRoll - lookX * 1.25;

  return out;
}
