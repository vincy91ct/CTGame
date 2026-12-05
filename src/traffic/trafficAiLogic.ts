import { angleDiff, clamp } from '../utils';

/**
 * Pure Three.js-free Traffic Bot Driver AI Kinematics & Decision Helpers.
 *
 * Implements:
 *  - Correct negative-feedback ArcadeCar steering law (`heading -= steer * turnRate * dt`);
 *  - Intelligent Driver Model (IDM) smooth following speed & proportional throttle/brake;
 *  - Predictive upcoming-curve speed modulation for multi-segment polylines;
 *  - Forward pedestrian / player-on-foot safety yielding cone;
 *  - Smooth lane-change / overtake bypass around stationary obstacles, wrecks & parked cars;
 *  - Anti-deadlock reverse-and-countersteer recovery state machine.
 */

/**
 * Computes convergent steering command [-1..1] for ArcadeCar physics.
 *
 * CRITICAL polarity: ArcadeCar integrates `heading -= steer * turnRate * dt` while driving
 * forward, so a positive heading error `angleDiff(desired, current) > 0` requires NEGATIVE
 * `steer` to increase `heading` toward `desired`.
 */
export function computeTrafficSteer(
  desiredHeading: number,
  currentHeading: number,
  headingGain = 2.65,
  lateralError = 0,
  lateralSign = 0,
  lateralGain = 0.24,
  obstacleBias = 0,
): number {
  const hErr = angleDiff(desiredHeading, currentHeading);
  const latTerm = lateralSign !== 0 ? clamp(lateralError * lateralGain, -0.75, 0.75) * lateralSign : 0;
  return clamp(-hErr * headingGain + latTerm + obstacleBias, -1, 1);
}

export interface DriverPersonality {
  /** Individual speed preference multiplier (~0.86..1.14). */
  cruiseMul: number;
  /** Desired time headway in seconds (~0.95..1.55 s). */
  timeHeadway: number;
  /** Minimum standstill bumper gap in meters (~3.8..5.6 m). */
  minGap: number;
  /** Braking smoothness / assertiveness (~0.85..1.2). */
  responsiveness: number;
}

export interface IdmDecisionInput {
  currentSpeed: number;
  freeSpeed: number;
  /** Forward bumper-to-bumper clearance to nearest vehicle in lane (Infinity if clear). */
  leadGap: number;
  /** Forward speed of the lead vehicle along our travel direction (m/s). */
  leadSpeed: number;
  /** Forward distance to nearest pedestrian / player on foot in safety cone (Infinity if clear). */
  pedDist: number;
  /** Upcoming curve bend angle in radians (0 = straight, PI/2 = 90° turn). */
  upcomingTurnRad: number;
  /** Distance to the upcoming bend vertex in meters. */
  distToTurn: number;
  /** True when yielding to an approaching emergency siren. */
  yieldForSiren: boolean;
  /** True when emergency vehicle is very close (< 22 m) requiring a full stop. */
  emergencyClose: boolean;
  /** True when cross-traffic occupies an imminent intersection box. */
  intersectionBlocked: boolean;
  /** Distance to intersection stop line in meters. */
  intersectionDist: number;
  /** True when actively executing a lateral overtake around a stationary obstacle. */
  overtaking: boolean;
  personality: DriverPersonality;
}

export interface IdmDecisionOutput {
  targetSpeed: number;
  /** Smooth proportional throttle [-1..1] for ArcadeCar. */
  throttle: number;
  /** True when vehicle is intentionally braking hard / yielding to a pedestrian. */
  yieldingToPed: boolean;
}

/** Deterministic per-car driver personality so traffic feels organically varied like real Catania drivers. */
export function createDriverPersonality(seedIndex: number, isHeavy: boolean): DriverPersonality {
  // Golden-ratio fractional hash for uniform variety without RNG coupling
  const h1 = ((seedIndex * 0.61803398875) % 1 + 1) % 1;
  const h2 = ((seedIndex * 0.38196601125 + 0.27) % 1 + 1) % 1;
  return {
    cruiseMul: isHeavy ? 0.9 + h1 * 0.14 : 0.87 + h1 * 0.27,
    timeHeadway: isHeavy ? 1.35 + h2 * 0.35 : 0.95 + h2 * 0.55,
    minGap: isHeavy ? 5.6 + h1 * 1.1 : 3.9 + h1 * 1.3,
    responsiveness: 0.88 + h2 * 0.28,
  };
}

/**
 * Computes safe cornering speed factor (0.36..1.0) from upcoming bend angle and distance.
 */
export function computeCurveSpeedLimit(
  freeSpeed: number,
  upcomingTurnRad: number,
  distToTurn: number,
): number {
  const absTurn = Math.abs(upcomingTurnRad);
  if (absTurn < 0.14 || distToTurn > 34) return freeSpeed;
  // Sharper bend -> lower apex speed; ramps down smoothly as car approaches the bend
  const severity = clamp((absTurn - 0.14) / 1.15, 0, 1);
  const apexFactor = 1.0 - severity * 0.62; // down to ~38% speed for tight 80-90° turns
  const approachBlend = clamp(1.0 - (distToTurn - 6.0) / 28.0, 0, 1);
  const factor = 1.0 - (1.0 - apexFactor) * approachBlend;
  return Math.max(3.6, freeSpeed * factor);
}

/**
 * Evaluates smooth IDM-inspired target speed and proportional throttle/brake command.
 */
export function evaluateDriverSpeed(input: IdmDecisionInput): IdmDecisionOutput {
  const {
    currentSpeed,
    freeSpeed,
    leadGap,
    leadSpeed,
    pedDist,
    upcomingTurnRad,
    distToTurn,
    yieldForSiren,
    emergencyClose,
    intersectionBlocked,
    intersectionDist,
    overtaking,
    personality,
  } = input;

  // 1. Base cruise speed modulated by driver personality and predictive curve anticipation
  const personalFree = freeSpeed * personality.cruiseMul;
  let targetSpeed = computeCurveSpeedLimit(personalFree, upcomingTurnRad, distToTurn);
  let yieldingToPed = false;

  // 2. Siren yielding takes top priority (pull over right & slow/stop cleanly)
  if (yieldForSiren) {
    targetSpeed = emergencyClose ? 0 : Math.min(targetSpeed, 2.4);
  } else {
    // 3. Pedestrian / player-on-foot forward safety yielding
    const pedStopDist = 5.4 + Math.max(0, currentSpeed) * 0.35;
    const pedSlowDist = 13.5 + Math.max(0, currentSpeed) * 0.55;
    if (pedDist < pedStopDist) {
      targetSpeed = 0;
      yieldingToPed = true;
    } else if (pedDist < pedSlowDist) {
      const frac = clamp((pedDist - pedStopDist) / Math.max(1, pedSlowDist - pedStopDist), 0, 1);
      targetSpeed = Math.min(targetSpeed, frac * 5.2);
      yieldingToPed = frac < 0.55;
    }

    // 4. Intersection cross-traffic yielding (smooth deceleration to stop line)
    if (intersectionBlocked && intersectionDist < 14.5) {
      if (intersectionDist < 6.8) {
        targetSpeed = 0;
      } else {
        const frac = clamp((intersectionDist - 6.8) / 7.7, 0, 1);
        targetSpeed = Math.min(targetSpeed, frac * 4.8);
      }
    }

    // 5. IDM car-following with closing-rate (TTC) awareness
    if (Number.isFinite(leadGap)) {
      const closingSpeed = Math.max(0, currentSpeed - Math.max(0, leadSpeed));
      const dynamicDesiredGap =
        personality.minGap +
        Math.max(0, currentSpeed) * personality.timeHeadway +
        (closingSpeed * closingSpeed) / (2 * 4.6);

      if (overtaking) {
        // When actively swinging wide around a stopped wreck/parked car, creep cautiously past
        targetSpeed = Math.min(targetSpeed, Math.max(3.4, personalFree * 0.52));
      } else if (leadGap <= personality.minGap * 1.05) {
        targetSpeed = 0;
      } else if (leadGap < dynamicDesiredGap * 1.45) {
        const ratio = clamp(
          (leadGap - personality.minGap) / Math.max(1.5, dynamicDesiredGap * 1.45 - personality.minGap),
          0,
          1,
        );
        // Smoothly match lead vehicle's speed as gap approaches desired headway
        const matchSpeed = Math.max(0, leadSpeed) + (targetSpeed - Math.max(0, leadSpeed)) * ratio * ratio;
        targetSpeed = Math.min(targetSpeed, matchSpeed);
      }
    }
  }

  // 6. Smooth proportional throttle / brake mapping (no harsh binary chatter)
  const speedErr = targetSpeed - currentSpeed;
  let throttle = 0;
  if (targetSpeed <= 0.15) {
    throttle = currentSpeed > 0.25 ? -clamp(currentSpeed * 0.45 + 0.35, 0.35, 1.0) : 0;
  } else if (speedErr > 0.25) {
    throttle = clamp((speedErr / 3.4) * personality.responsiveness, 0.16, 1.0);
  } else if (speedErr < -0.55) {
    throttle = -clamp((-speedErr / 4.2) * personality.responsiveness, 0.18, 1.0);
  }

  return { targetSpeed, throttle, yieldingToPed };
}

export interface RecoveryState {
  /** Accumulated seconds while stalled unexpectedly. */
  stallTimer: number;
  /** Remaining seconds in active reverse-and-steer recovery maneuver. */
  reverseTimer: number;
  /** Steering sign during reverse recovery (-1 or +1). */
  reverseSteerSign: number;
  /** Smooth lateral overtake offset (-1 = left bypass, 0 = normal lane, +1 = right). */
  laneBias: number;
}

export function createRecoveryState(): RecoveryState {
  return {
    stallTimer: 0,
    reverseTimer: 0,
    reverseSteerSign: 1,
    laneBias: 0,
  };
}

/**
 * Steps the anti-deadlock & lane-bypass state machine:
 *  - Smoothly engages left lateral bypass (`laneBias -> -1`) when blocked by a stationary
 *    obstacle/parked car and the adjacent lane is clear;
 *  - Triggers a clean 1.25 s reverse-and-countersteer maneuver if physically wedged (> 4.5 s);
 *  - Requests clean off-screen respawn only if hard-deadlocked for > 9.5 s.
 */
export function stepBotRecovery(
  state: RecoveryState,
  dt: number,
  speed: number,
  wantsToMove: boolean,
  blockedByStationary: boolean,
  adjacentClear: boolean,
  yieldingIntentional: boolean,
  seedSign: number,
): {
  reversing: boolean;
  reverseThrottle: number;
  reverseSteer: number;
  requestOffscreenRespawn: boolean;
} {
  // Active reverse-and-steer recovery phase
  if (state.reverseTimer > 0) {
    state.reverseTimer = Math.max(0, state.reverseTimer - dt);
    return {
      reversing: true,
      reverseThrottle: -0.68,
      reverseSteer: state.reverseSteerSign * 0.85,
      requestOffscreenRespawn: false,
    };
  }

  // Smooth lateral bypass around stationary parked cars / wrecks when passing lane is clear
  const wantBypass = blockedByStationary && adjacentClear && !yieldingIntentional;
  const targetBias = wantBypass ? -1.0 : 0.0;
  const biasRate = wantBypass ? 2.4 : 1.35;
  if (state.laneBias < targetBias) {
    state.laneBias = Math.min(targetBias, state.laneBias + dt * biasRate);
  } else if (state.laneBias > targetBias) {
    state.laneBias = Math.max(targetBias, state.laneBias - dt * biasRate);
  }

  // Track genuine unexpected stalls (not intentional siren/pedestrian/intersection stops)
  const isStalled = (wantsToMove || blockedByStationary) && !yieldingIntentional && Math.abs(speed) < 0.45;
  if (isStalled) {
    state.stallTimer += dt;
  } else {
    state.stallTimer = Math.max(0, state.stallTimer - dt * 2.5);
  }

  // Physically wedged -> back up cleanly with counter-steer to break out
  if (state.stallTimer >= 4.4 && state.stallTimer < 5.0) {
    state.reverseTimer = 1.25;
    state.reverseSteerSign = seedSign >= 0 ? 1 : -1;
    state.stallTimer = 5.2; // advance past trigger window so we don't infinite-loop
    return {
      reversing: true,
      reverseThrottle: -0.68,
      reverseSteer: state.reverseSteerSign * 0.85,
      requestOffscreenRespawn: false,
    };
  }

  const requestOffscreenRespawn = state.stallTimer >= 9.5;
  if (requestOffscreenRespawn) {
    state.stallTimer = 0;
  }

  return {
    reversing: false,
    reverseThrottle: 0,
    reverseSteer: 0,
    requestOffscreenRespawn,
  };
}
