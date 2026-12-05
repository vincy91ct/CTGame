import type { VehicleType } from '../config';

export interface NfsDriveInput {
  throttle: number; // -1..1
  steer: number; // -1..1 (+1 = right, -1 = left)
  handbrake: boolean;
  boost: boolean;
}

export interface NfsVehicleSpec {
  type: VehicleType;
  maxSpeed: number;
  reverseSpeed: number;
  accel: number;
  brakeForce: number;
  drag: number;
  grassDrag: number;
  grassMaxSpeed: number;
  grassAccelMul: number;
  steerMaxLow: number;
  steerMaxHigh: number;
  steerSpeedRef: number;
  yawResponse: number;
  grip: number;
  handbrakeGrip: number;
  isMoto: boolean;
  isHeavy: boolean;
}

export interface NfsDriveState {
  // Nitrous / NOS
  nos: number; // 0..100
  nosActive: boolean;
  nosHeat: number; // 0..1 smooth exhaust flame envelope
  nosLockout: boolean; // prevents stutter at 0%

  // Transmission & Engine
  gear: number; // -1 = R, 0 = N, 1..6 = forward gears
  rpmNorm: number; // 0..1
  justShifted: boolean;
  shiftKick: number; // 0..1 decays smoothly
  backfireTimer: number; // >0 triggers exhaust pop flame

  // Drift state machine
  drifting: boolean;
  driftIntensity: number; // 0..1
  driftAngleRad: number; // signed slip angle
  driftDir: -1 | 0 | 1;
  driftTime: number;
  driftScore: number; // live accumulating score
  driftCombo: number; // 1..5
  driftHoldTimer: number; // grace window for linking chicanes
  lastBankedScore: number; // single-frame event > 0 when banking a drift
  totalDriftScore: number;
  exitBoostTimer: number; // slingshot boost after clean drift

  // Arcade launch / brake-to-drift helpers
  burnout: number; // 0..1 wheelspin intensity
  brakeTapTimer: number;
  prevBraking: boolean;
  braking: boolean;
  steerSmooth: number;
  steerVisual: number; // steering wheel angle including counter-steer cue (-1..1)
  nearMissFlash: number; // 0..1
  wallScrape: number; // 0..1
  speedKmh: number;
}

export interface NfsStepResult {
  vx: number;
  vz: number;
  heading: number;
  vF: number;
  vL: number;
  turnRate: number;
  steer: number;
  braking: boolean;
  drifting: boolean;
  nosActive: boolean;
  justShifted: boolean;
  bankedDriftScore: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function damp(lambda: number, dt: number): number {
  return 1 - Math.exp(-lambda * dt);
}

export function createNfsDriveState(initialNos = 75): NfsDriveState {
  return {
    nos: clamp(initialNos, 0, 100),
    nosActive: false,
    nosHeat: 0,
    nosLockout: false,

    gear: 0,
    rpmNorm: 0.14,
    justShifted: false,
    shiftKick: 0,
    backfireTimer: 0,

    drifting: false,
    driftIntensity: 0,
    driftAngleRad: 0,
    driftDir: 0,
    driftTime: 0,
    driftScore: 0,
    driftCombo: 1,
    driftHoldTimer: 0,
    lastBankedScore: 0,
    totalDriftScore: 0,
    exitBoostTimer: 0,

    burnout: 0,
    brakeTapTimer: 0,
    prevBraking: false,
    braking: false,
    steerSmooth: 0,
    steerVisual: 0,
    nearMissFlash: 0,
    wallScrape: 0,
    speedKmh: 0,
  };
}

export interface NfsCategoryTuning {
  gearCount: number;
  nosTopSpeedMul: number;
  nosAccelMul: number;
  nosDrainPerSec: number;
  nosDriftRechargeMul: number;
  nosPassiveRecharge: number;
  lowEndTorqueMul: number;
  driftEase: number;
  driftGrip: number;
  driftMinSpeed: number;
  b2dMinSpeed: number;
  maxDriftAngle: number;
  kmhFactor: number;
}

export const NFS_CATEGORY_TUNING: Record<VehicleType, NfsCategoryTuning> = {
  sports:      { gearCount: 6, nosTopSpeedMul: 1.25, nosAccelMul: 1.82, nosDrainPerSec: 23, nosDriftRechargeMul: 1.05, nosPassiveRecharge: 2.8, lowEndTorqueMul: 1.48, driftEase: 1.15, driftGrip: 1.62, driftMinSpeed: 8.2,  b2dMinSpeed: 11.5, maxDriftAngle: 0.82, kmhFactor: 3.1 },
  gtr:         { gearCount: 6, nosTopSpeedMul: 1.28, nosAccelMul: 1.92, nosDrainPerSec: 22, nosDriftRechargeMul: 1.10, nosPassiveRecharge: 3.0, lowEndTorqueMul: 1.56, driftEase: 1.18, driftGrip: 1.58, driftMinSpeed: 8.2,  b2dMinSpeed: 11.5, maxDriftAngle: 0.84, kmhFactor: 3.1 },
  lambo:       { gearCount: 6, nosTopSpeedMul: 1.30, nosAccelMul: 1.98, nosDrainPerSec: 22, nosDriftRechargeMul: 1.12, nosPassiveRecharge: 3.1, lowEndTorqueMul: 1.62, driftEase: 1.20, driftGrip: 1.54, driftMinSpeed: 8.2,  b2dMinSpeed: 11.5, maxDriftAngle: 0.86, kmhFactor: 3.1 },
  police:      { gearCount: 6, nosTopSpeedMul: 1.24, nosAccelMul: 1.76, nosDrainPerSec: 21, nosDriftRechargeMul: 1.10, nosPassiveRecharge: 3.1, lowEndTorqueMul: 1.46, driftEase: 1.10, driftGrip: 1.70, driftMinSpeed: 8.2,  b2dMinSpeed: 11.5, maxDriftAngle: 0.78, kmhFactor: 3.1 },
  carabinieri: { gearCount: 6, nosTopSpeedMul: 1.25, nosAccelMul: 1.78, nosDrainPerSec: 21, nosDriftRechargeMul: 1.10, nosPassiveRecharge: 3.1, lowEndTorqueMul: 1.48, driftEase: 1.12, driftGrip: 1.68, driftMinSpeed: 8.2,  b2dMinSpeed: 11.5, maxDriftAngle: 0.80, kmhFactor: 3.1 },
  sedan:       { gearCount: 6, nosTopSpeedMul: 1.22, nosAccelMul: 1.70, nosDrainPerSec: 22, nosDriftRechargeMul: 1.05, nosPassiveRecharge: 2.8, lowEndTorqueMul: 1.40, driftEase: 1.02, driftGrip: 1.80, driftMinSpeed: 8.2,  b2dMinSpeed: 11.5, maxDriftAngle: 0.76, kmhFactor: 3.1 },
  taxi:        { gearCount: 6, nosTopSpeedMul: 1.22, nosAccelMul: 1.72, nosDrainPerSec: 21, nosDriftRechargeMul: 1.10, nosPassiveRecharge: 3.0, lowEndTorqueMul: 1.42, driftEase: 1.04, driftGrip: 1.80, driftMinSpeed: 8.2,  b2dMinSpeed: 11.5, maxDriftAngle: 0.76, kmhFactor: 3.1 },
  van:         { gearCount: 5, nosTopSpeedMul: 1.19, nosAccelMul: 1.60, nosDrainPerSec: 20, nosDriftRechargeMul: 1.00, nosPassiveRecharge: 2.9, lowEndTorqueMul: 1.35, driftEase: 0.80, driftGrip: 2.15, driftMinSpeed: 10.0, b2dMinSpeed: 13.5, maxDriftAngle: 0.64, kmhFactor: 3.1 },
  ambulance:   { gearCount: 5, nosTopSpeedMul: 1.20, nosAccelMul: 1.64, nosDrainPerSec: 19, nosDriftRechargeMul: 1.00, nosPassiveRecharge: 3.2, lowEndTorqueMul: 1.38, driftEase: 0.76, driftGrip: 2.20, driftMinSpeed: 10.5, b2dMinSpeed: 14.0, maxDriftAngle: 0.60, kmhFactor: 3.1 },
  firetruck:   { gearCount: 5, nosTopSpeedMul: 1.18, nosAccelMul: 1.58, nosDrainPerSec: 18, nosDriftRechargeMul: 0.90, nosPassiveRecharge: 3.2, lowEndTorqueMul: 1.34, driftEase: 0.68, driftGrip: 2.45, driftMinSpeed: 11.5, b2dMinSpeed: 15.0, maxDriftAngle: 0.55, kmhFactor: 3.1 },
  garbage:     { gearCount: 5, nosTopSpeedMul: 1.16, nosAccelMul: 1.52, nosDrainPerSec: 18, nosDriftRechargeMul: 0.88, nosPassiveRecharge: 3.2, lowEndTorqueMul: 1.28, driftEase: 0.64, driftGrip: 2.55, driftMinSpeed: 12.0, b2dMinSpeed: 15.5, maxDriftAngle: 0.52, kmhFactor: 3.1 },
  bus:         { gearCount: 5, nosTopSpeedMul: 1.18, nosAccelMul: 1.56, nosDrainPerSec: 18, nosDriftRechargeMul: 0.90, nosPassiveRecharge: 3.2, lowEndTorqueMul: 1.32, driftEase: 0.68, driftGrip: 2.45, driftMinSpeed: 11.5, b2dMinSpeed: 15.0, maxDriftAngle: 0.56, kmhFactor: 3.1 },
  truck:       { gearCount: 5, nosTopSpeedMul: 1.17, nosAccelMul: 1.54, nosDrainPerSec: 18, nosDriftRechargeMul: 0.90, nosPassiveRecharge: 3.2, lowEndTorqueMul: 1.30, driftEase: 0.66, driftGrip: 2.50, driftMinSpeed: 11.5, b2dMinSpeed: 15.0, maxDriftAngle: 0.54, kmhFactor: 3.1 },
  motorcycle:  { gearCount: 6, nosTopSpeedMul: 1.23, nosAccelMul: 1.72, nosDrainPerSec: 23, nosDriftRechargeMul: 1.05, nosPassiveRecharge: 2.9, lowEndTorqueMul: 1.44, driftEase: 0.88, driftGrip: 2.10, driftMinSpeed: 8.2,  b2dMinSpeed: 11.5, maxDriftAngle: 0.62, kmhFactor: 3.1 },
  scooter:     { gearCount: 5, nosTopSpeedMul: 1.24, nosAccelMul: 1.68, nosDrainPerSec: 20, nosDriftRechargeMul: 1.10, nosPassiveRecharge: 3.2, lowEndTorqueMul: 1.42, driftEase: 0.84, driftGrip: 2.15, driftMinSpeed: 8.2,  b2dMinSpeed: 11.5, maxDriftAngle: 0.60, kmhFactor: 3.1 },
};

export function getNfsTuning(spec: NfsVehicleSpec): NfsCategoryTuning {
  return NFS_CATEGORY_TUNING[spec.type] ?? NFS_CATEGORY_TUNING.sedan;
}

/** Award NOS + visual flash when player narrowly passes traffic at speed. */
export function registerNfsNearMiss(state: NfsDriveState, speedAbs: number): number {
  if (speedAbs < 16) return 0;
  const bonus = clamp(10 + (speedAbs - 16) * 0.25, 10, 18);
  state.nos = clamp(state.nos + bonus, 0, 100);
  state.nearMissFlash = 1.0;
  if (state.nos >= 14) state.nosLockout = false;
  return bonus;
}

/**
 * Pure NFS-style arcade driving physics step (strictly for the player-controlled vehicle).
 * Coordinate frame matches ArcadeCar:
 *   forward = (sin(heading), cos(heading))
 *   side    = (cos(heading), -sin(heading))  [+side is driver's left]
 *   steer > 0 turns right (decreases heading)
 */
export function stepNfsDriving(
  vx: number,
  vz: number,
  heading: number,
  state: NfsDriveState,
  input: NfsDriveInput,
  spec: NfsVehicleSpec,
  dt: number,
  opts?: { isGrass?: boolean; engineHealthMul?: number },
): NfsStepResult {
  const safeDt = Math.max(0.0005, Math.min(dt, 0.05));
  const isGrass = opts?.isGrass ?? false;
  const engineHealthMul = opts?.engineHealthMul ?? 1.0;
  const tune = getNfsTuning(spec);

  // Reset single-frame events
  state.justShifted = false;
  state.lastBankedScore = 0;
  state.shiftKick = Math.max(0, state.shiftKick - safeDt * 4.2);
  state.backfireTimer = Math.max(0, state.backfireTimer - safeDt);
  state.nearMissFlash = Math.max(0, state.nearMissFlash - safeDt * 1.9);
  state.wallScrape = Math.max(0, state.wallScrape - safeDt * 3.5);
  state.exitBoostTimer = Math.max(0, state.exitBoostTimer - safeDt);
  state.brakeTapTimer = Math.max(0, state.brakeTapTimer - safeDt);

  const fwdX = Math.sin(heading);
  const fwdZ = Math.cos(heading);
  const sideX = Math.cos(heading);
  const sideZ = -Math.sin(heading);

  let vF = vx * fwdX + vz * fwdZ;
  let vL = vx * sideX + vz * sideZ;
  const speedAbs = Math.hypot(vF, vL);

  const throttle = clamp(input.throttle, -1, 1);
  const targetSteer = clamp(input.steer, -1, 1);
  const handbrake = !!input.handbrake;

  // Snappy NFS progressive steering (faster turn-in & crisper return-to-center)
  const steerLambda = Math.abs(targetSteer) > Math.abs(state.steerSmooth) ? 13.5 : 16.0;
  state.steerSmooth = lerp(state.steerSmooth, targetSteer, damp(steerLambda, safeDt));

  // Detect fresh brake press for Brake-to-Drift
  const brakingNow = throttle < -0.15 && vF > 1.2;
  if (brakingNow && !state.prevBraking) {
    state.brakeTapTimer = 0.32;
  }
  state.prevBraking = brakingNow;
  state.braking = brakingNow || (handbrake && speedAbs > 2.0);

  // ---- Nitrous / NOS management ----
  const wantsBoost = !!input.boost && throttle >= -0.05 && vF >= -0.5;
  if (state.nos <= 0.5) {
    state.nosLockout = true;
  } else if (state.nos >= 14) {
    state.nosLockout = false;
  }
  const canBoost = wantsBoost && !state.nosLockout && state.nos > 1.0 && engineHealthMul > 0.5;
  if (canBoost) {
    if (!state.nosActive) {
      // Initial punch kick on NOS ignition
      state.shiftKick = Math.max(state.shiftKick, 0.72);
      state.backfireTimer = Math.max(state.backfireTimer, 0.24);
    }
    state.nosActive = true;
    state.nos = Math.max(0, state.nos - tune.nosDrainPerSec * safeDt);
    if (state.nos <= 0.5) {
      state.nosActive = false;
      state.nosLockout = true;
    }
  } else {
    state.nosActive = false;
  }
  state.nosHeat = lerp(state.nosHeat, state.nosActive ? 1.0 : 0.0, damp(state.nosActive ? 14 : 6, safeDt));

  // ---- Speed envelope ----
  const baseMax = (isGrass ? spec.grassMaxSpeed : spec.maxSpeed) * engineHealthMul;
  const exitBoostMul = state.exitBoostTimer > 0 ? 1.12 : 1.0;
  const nosSpeedMul = state.nosActive ? tune.nosTopSpeedMul : 1.0;
  const effectiveMax = baseMax * nosSpeedMul * exitBoostMul;
  const hardRoadCap = spec.maxSpeed * engineHealthMul * tune.nosTopSpeedMul * 1.12;

  // ---- Burnout / Launch wheelspin ----
  const launchingHard = throttle > 0.7 && vF >= -0.2 && vF < 11.0 && !isGrass;
  const burnoutTarget = (handbrake && throttle > 0.4 && vF < 5) ? 1.0 : launchingHard ? (1 - vF / 11.0) * 0.75 : 0;
  state.burnout = lerp(state.burnout, burnoutTarget, damp(8.5, safeDt));

  // ---- Longitudinal acceleration (punchy NFS torque curve) ----
  let engine = 0;
  const speedRatio = clamp(Math.max(0, vF) / Math.max(1, baseMax), 0, 1.35);
  // Strong low-to-mid torque curve so cars snap off corners and pull cleanly to top speed
  const torqueCurve = lerp(tune.lowEndTorqueMul, 0.88, clamp(speedRatio * 0.85, 0, 1));
  const grassAccel = isGrass ? spec.grassAccelMul : 1.0;
  const dragCoeff = isGrass ? spec.grassDrag : spec.drag * (throttle > 0.05 ? 0.32 : 0.72) * (state.nosActive ? 0.65 : 1.0);

  if (throttle > 0.02) {
    // Compensate rolling drag so equilibrium sits right at effectiveMax
    const headroom = clamp(1.12 - Math.pow(Math.max(0, vF) / Math.max(1, effectiveMax), 1.35), 0, 1.12);
    let boostAccel = 1.0;
    if (state.nosActive) boostAccel *= tune.nosAccelMul;
    if (state.exitBoostTimer > 0) boostAccel *= 1.30;
    // Slightly modulate forward pull while drifting so power-slides hold speed
    const driftDrive = state.drifting ? 0.94 : 1.0;
    engine =
      (spec.accel * torqueCurve + effectiveMax * dragCoeff * 0.92) *
      throttle *
      headroom *
      grassAccel *
      boostAccel *
      driftDrive;
    if (state.nosActive && vF < effectiveMax) {
      // Extra constant NOS jet thrust even near base top speed
      engine += spec.accel * 0.55 * grassAccel;
    }
  } else if (throttle < -0.02) {
    if (vF > 0.9) {
      // Brake-to-drift softens deceleration slightly so tapping brake into a corner doesn't kill drift speed
      const brakeMod = state.drifting && Math.abs(state.steerSmooth) > 0.35 ? 0.58 : 1.08;
      engine = -spec.brakeForce * Math.abs(throttle) * brakeMod;
    } else {
      engine = -spec.accel * 0.72 * Math.abs(throttle) * grassAccel;
    }
  }

  // Handbrake drag (stronger at low speed, gentler during high-speed power-slide initiation)
  if (handbrake && vF > 0.5) {
    const hbBrake = state.drifting ? spec.brakeForce * 0.20 : spec.brakeForce * 0.38;
    engine -= hbBrake;
  }

  // Aerodynamic + rolling drag
  engine -= vF * dragCoeff;

  vF += engine * safeDt;
  if (vF > effectiveMax) {
    vF = lerp(vF, effectiveMax, damp(state.nosActive ? 3.5 : 2.0, safeDt));
  }
  vF = clamp(vF, -spec.reverseSpeed * 1.15, hardRoadCap);

  // ---- NFS Drift Initiation & Stabilization ----
  const slipAngleNow = vF > 2.0 ? Math.atan2(vL, Math.max(2.5, vF)) : 0;
  const absSlip = Math.abs(slipAngleNow);
  const steerAbs = Math.abs(state.steerSmooth);

  const canInitiateHandbrakeDrift = handbrake && vF > tune.driftMinSpeed && steerAbs > 0.22;
  const canInitiateBrakeToDrift =
    (brakingNow || state.brakeTapTimer > 0) &&
    vF > tune.b2dMinSpeed &&
    steerAbs > 0.34;

  let enteredDrift = false;
  if (!state.drifting) {
    if (canInitiateHandbrakeDrift || canInitiateBrakeToDrift) {
      state.drifting = true;
      state.driftDir = state.steerSmooth >= 0 ? 1 : -1;
      state.driftHoldTimer = 0.75;
      enteredDrift = true;
      // Crisp rear-kick impulse so Brake-to-Drift immediately feels juicy
      const kickSpeed = clamp(vF * 0.16 * tune.driftEase, 2.2, 6.2);
      vL += state.driftDir * kickSpeed;
    }
  }

  // Steering yaw authority
  const steerSpeedT = clamp(speedAbs / Math.max(1, spec.steerSpeedRef), 0, 1);
  let steerMax = lerp(spec.steerMaxLow * 1.12, spec.steerMaxHigh * 1.16, steerSpeedT);
  const yawAuthority = clamp(speedAbs / 4.2, 0, 1) * 0.6 + 0.4 * clamp(speedAbs / 1.4, 0, 1);
  const revSign = vF < -0.5 ? -1 : 1;

  let turnRate = state.steerSmooth * steerMax * spec.yawResponse * yawAuthority * revSign;

  if (state.drifting) {
    // Allow linking S-curves smoothly when driver flips steering opposite while sliding
    const currentSign: -1 | 0 | 1 =
      absSlip > 0.08 ? (slipAngleNow >= 0 ? 1 : -1) : state.driftDir;
    if (currentSign !== 0) state.driftDir = currentSign;

    // Arcade drift yaw modulation:
    // - Steering INTO the drift adds responsive rotation up to maxDriftAngle
    // - Counter-steering smoothly widens the arc instead of snapping into a spin
    const sameDir = state.steerSmooth * state.driftDir > 0;
    const angleFrac = clamp(absSlip / tune.maxDriftAngle, 0, 1.35);

    if (sameDir) {
      // Progressive yaw boost that tapers off near maxDriftAngle so you never spin out
      const deepen = lerp(1.32, 0.42, clamp(angleFrac, 0, 1));
      turnRate *= deepen;
    } else if (steerAbs > 0.1) {
      // Smooth counter-steer control (lets you hold wide graceful slides around Piazza Duomo!)
      turnRate *= 0.78;
    }

    // Automatic arcade anti-spin stabilizer when slip approaches maxDriftAngle
    if (absSlip > tune.maxDriftAngle * 0.72) {
      const over = (absSlip - tune.maxDriftAngle * 0.72) / (tune.maxDriftAngle * 0.35);
      // Reduce heading rotation in the slip direction so the nose follows velocity
      turnRate -= Math.sign(slipAngleNow) * clamp(over, 0, 1.4) * 1.85;
    }

    // Sustain drift while moving fast enough and sliding or steering
    const keepDrifting =
      vF > tune.driftMinSpeed * 0.68 &&
      (absSlip > 0.11 || (handbrake && steerAbs > 0.2) || (steerAbs > 0.42 && state.driftTime < 0.35));

    if (keepDrifting) {
      state.driftTime += safeDt;
      state.driftHoldTimer = 0.75;
      // Accumulate live drift score & climb combo multiplier
      const speedFactor = clamp(vF / 22, 0.35, 2.2);
      const angleFactor = clamp(absSlip / 0.48, 0.25, 1.45);
      state.driftCombo = clamp(1 + Math.floor(state.driftTime / 1.45), 1, 5);
      state.driftScore += 185 * speedFactor * angleFactor * state.driftCombo * safeDt;
      // Drifting rapidly refills Nitrous!
      if (!state.nosActive) {
        state.nos = clamp(state.nos + 18.0 * tune.nosDriftRechargeMul * angleFactor * safeDt, 0, 100);
        if (state.nos >= 14) state.nosLockout = false;
      }
    } else {
      state.drifting = false;
      // Clean drift exit grants NFS Slingshot Boost!
      if (state.driftTime >= 0.55 && vF > 9.0 && throttle > 0.1) {
        state.exitBoostTimer = 0.72;
        state.backfireTimer = Math.max(state.backfireTimer, 0.20);
        state.shiftKick = Math.max(state.shiftKick, 0.55);
      }
      state.driftTime = 0;
    }
  } else {
    // Grace window to link chicanes before banking drift score
    if (state.driftScore > 0) {
      state.driftHoldTimer -= safeDt;
      if (state.driftHoldTimer <= 0 || vF < 3.0) {
        const banked = Math.round(state.driftScore);
        if (banked >= 50) {
          state.lastBankedScore = banked;
          state.totalDriftScore += banked;
        }
        state.driftScore = 0;
        state.driftCombo = 1;
        state.driftDir = 0;
      }
    }
  }

  // Passive clean high-speed NOS trickle recharge
  if (!state.nosActive && !state.drifting && !isGrass && vF > baseMax * 0.58) {
    state.nos = clamp(state.nos + tune.nosPassiveRecharge * safeDt, 0, 100);
    if (state.nos >= 14) state.nosLockout = false;
  }

  // Apply yaw rotation
  const newHeading = heading - turnRate * safeDt;
  const nfx = Math.sin(newHeading);
  const nfz = Math.cos(newHeading);
  const nsx = Math.cos(newHeading);
  const nsz = -Math.sin(newHeading);

  // Re-project velocity into rotated frame (natural velocity conservation during turn-in)
  const worldVx = fwdX * vF + sideX * vL;
  const worldVz = fwdZ * vF + sideZ * vL;
  let nvF = worldVx * nfx + worldVz * nfz;
  let nvL = worldVx * nsx + worldVz * nsz;

  // Lateral grip damping (drastically looser in drift, crisp high grip in normal cornering)
  let latGrip = spec.grip * 1.12;
  if (state.drifting) {
    latGrip = handbrake ? Math.min(spec.handbrakeGrip, tune.driftGrip * 0.78) : tune.driftGrip;
    // Keep a touch of forward drive so power-slides don't bleed all forward speed into lateral drag
    if (throttle > 0.25 && nvF > 6) {
      nvF = Math.min(effectiveMax, nvF + Math.abs(nvL) * 0.42 * safeDt);
    }
  } else if (handbrake) {
    latGrip = spec.handbrakeGrip;
  } else if (isGrass) {
    latGrip = spec.grip * 0.74;
  }
  nvL *= Math.exp(-latGrip * safeDt);

  // Clamp extreme sideways slide speed so arcade feel stays planted and controllable
  const maxLat = Math.max(3.5, Math.abs(nvF) * Math.tan(tune.maxDriftAngle));
  nvL = clamp(nvL, -maxLat, maxLat);

  // Update telemetry angles & intensity
  const finalSlip = nvF > 1.8 ? Math.atan2(nvL, Math.max(2.2, nvF)) : 0;
  state.driftAngleRad = lerp(state.driftAngleRad, finalSlip, damp(14, safeDt));
  const targetDriftVis = state.drifting
    ? clamp(Math.abs(finalSlip) / 0.46 + (enteredDrift ? 0.35 : 0), 0.25, 1.0)
    : clamp((Math.abs(finalSlip) - 0.14) / 0.36, 0, 0.85);
  state.driftIntensity = lerp(state.driftIntensity, targetDriftVis, damp(11, safeDt));

  // Steering wheel visual cues: shows subtle counter-steer into drifts!
  const counterSteerCue = state.drifting ? clamp(-state.driftAngleRad * 0.65, -0.55, 0.55) : 0;
  state.steerVisual = clamp(lerp(state.steerVisual, state.steerSmooth * 0.85 + counterSteerCue, damp(14, safeDt)), -1.15, 1.15);

  // ---- 6-Speed Automatic Transmission & RPM Model ----
  const prevGear = state.gear;
  const fwdSpeed = Math.max(0, nvF);
  const topRef = Math.max(12, spec.maxSpeed * tune.nosTopSpeedMul);
  let targetGear = 0;
  let targetRpm = 0.14;

  if (nvF < -0.5) {
    targetGear = -1;
    targetRpm = clamp(0.22 + (Math.abs(nvF) / Math.max(4, spec.reverseSpeed)) * 0.72, 0.2, 0.96);
  } else if (fwdSpeed < 0.45 && throttle <= 0.05) {
    targetGear = 0;
    targetRpm = 0.14;
  } else {
    // Progressive gear speed bands (shorter lower gears, longer top gears)
    const gc = tune.gearCount;
    const normSpd = clamp(fwdSpeed / topRef, 0, 1.08);
    // Curve maps normSpd^0.82 across gears 1..gc
    const gearFloat = Math.pow(clamp(normSpd, 0, 1.05), 0.82) * gc;
    targetGear = clamp(Math.floor(gearFloat) + 1, 1, gc);

    const gLo = Math.pow((targetGear - 1) / gc, 1 / 0.82);
    const gHi = Math.pow(targetGear / gc, 1 / 0.82);
    const inGearT = clamp((normSpd - gLo) / Math.max(0.05, gHi - gLo), 0, 1.08);

    // Base RPM inside gear + wheelspin/drift/NOS rev flare
    const wheelspinFlare = state.burnout * 0.42 + (state.drifting && throttle > 0.3 ? 0.14 : 0);
    const revBounce = inGearT > 0.96 && targetGear === gc ? Math.sin(fwdSpeed * 18) * 0.035 : 0;
    targetRpm = clamp(0.24 + inGearT * 0.72 + wheelspinFlare + revBounce, 0.18, 0.99);
  }

  // Detect upshift event (only when accelerating upward through forward gears)
  if (prevGear >= 1 && targetGear > prevGear && throttle > 0.15) {
    state.justShifted = true;
    state.shiftKick = 1.0;
    state.backfireTimer = Math.max(state.backfireTimer, 0.22);
    // Momentary RPM dip on shift for tactile audio & tach needle snap
    state.rpmNorm = Math.max(0.32, state.rpmNorm - 0.26);
  } else if (prevGear >= 2 && targetGear < prevGear && prevGear > 0 && targetGear > 0 && state.rpmNorm > 0.55) {
    // Downshift exhaust crackle
    state.backfireTimer = Math.max(state.backfireTimer, 0.14);
  }

  state.gear = targetGear;
  const rpmLambda = targetRpm > state.rpmNorm ? 12.5 : 8.5;
  state.rpmNorm = lerp(state.rpmNorm, targetRpm, damp(rpmLambda, safeDt));

  const outVx = nfx * nvF + nsx * nvL;
  const outVz = nfz * nvF + nsz * nvL;
  state.speedKmh = Math.hypot(outVx, outVz) * tune.kmhFactor;

  return {
    vx: outVx,
    vz: outVz,
    heading: newHeading,
    vF: nvF,
    vL: nvL,
    turnRate,
    steer: state.steerSmooth,
    braking: state.braking,
    drifting: state.drifting,
    nosActive: state.nosActive,
    justShifted: state.justShifted,
    bankedDriftScore: state.lastBankedScore,
  };
}

/**
 * Arcade wall-scrape deflection: glancing impacts glide along walls preserving tangential speed
 * instead of killing momentum, while head-on hits still produce solid impact impulse.
 */
export function resolveArcadeWallImpact(
  vx: number,
  vz: number,
  nx: number,
  nz: number,
  restitution: number,
): { vx: number; vz: number; impactImpulse: number; wallScrape: number } {
  const vn = vx * nx + vz * nz;
  if (vn >= 0) {
    return { vx, vz, impactImpulse: 0, wallScrape: 0 };
  }
  const speed = Math.hypot(vx, vz);
  const normalAbs = Math.abs(vn);
  const tx = -nz;
  const tz = nx;
  const vt = vx * tx + vz * tz;

  const isGlancing = speed > 4 && normalAbs < speed * 0.58;
  const effRestitution = isGlancing ? Math.min(0.14, restitution * 0.55) : restitution;
  const tangKeep = isGlancing ? 0.93 : 0.76;

  const newVn = -vn * effRestitution;
  const newVt = vt * tangKeep;
  const outVx = nx * newVn + tx * newVt;
  const outVz = nz * newVn + tz * newVt;
  const wallScrape = isGlancing ? clamp(Math.abs(vt) / 20, 0.2, 1.0) : 0;

  return {
    vx: outVx,
    vz: outVz,
    impactImpulse: isGlancing ? normalAbs * 0.55 : normalAbs,
    wallScrape,
  };
}
