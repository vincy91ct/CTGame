/**
 * Pure 360-degree Directional Red Damage Glow calculator ("bagliore rosso" stile nuovi FPS).
 * Computes exact screen-relative angle from the player's camera yaw toward each attacker's
 * world (x, z) position, supporting multiple simultaneous damage arcs + directional screen-edge glow.
 */

export interface DamageArc {
  id: number;
  sourceX: number;
  sourceZ: number;
  /** Peak intensity 0.45..1.0 based on incoming damage */
  peakIntensity: number;
  /** Current faded alpha 0..1 */
  alpha: number;
  age: number;
  duration: number;
  /**
   * Relative angle in degrees where:
   *   0   = straight ahead (top of screen)
   *  +90  = right of camera (right edge)
   *  180 / -180 = directly behind (bottom edge)
   *  -90  = left of camera (left edge)
   */
  angleDeg: number;
}

export interface DirectionalEdgeGlow {
  top: number;
  right: number;
  bottom: number;
  left: number;
  /** Overall peak pulse for subtle screen-border flash */
  maxIntensity: number;
}

export interface DamageIndicatorState {
  nextId: number;
  arcs: DamageArc[];
  edges: DirectionalEdgeGlow;
}

const MAX_ACTIVE_ARCS = 6;

export function createDamageIndicatorState(): DamageIndicatorState {
  return {
    nextId: 1,
    arcs: [],
    edges: { top: 0, right: 0, bottom: 0, left: 0, maxIntensity: 0 },
  };
}

export function clearDamageIndicators(state: DamageIndicatorState): void {
  state.arcs.length = 0;
  state.edges.top = 0;
  state.edges.right = 0;
  state.edges.bottom = 0;
  state.edges.left = 0;
  state.edges.maxIntensity = 0;
}

/**
 * Computes screen-relative angle in degrees [-180, 180] from player toward attacker.
 * Matches CameraRig's horizontal basis:
 *   forward = (-sin(camYaw), -cos(camYaw))
 *   right   = ( cos(camYaw), -sin(camYaw))
 */
export function computeRelativeHitAngleDeg(
  playerX: number,
  playerZ: number,
  camYaw: number,
  sourceX: number,
  sourceZ: number,
): number {
  const dx = sourceX - playerX;
  const dz = sourceZ - playerZ;
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return 0;

  const fwX = -Math.sin(camYaw);
  const fwZ = -Math.cos(camYaw);
  const rightX = Math.cos(camYaw);
  const rightZ = -Math.sin(camYaw);

  const forwardDot = (dx * fwX + dz * fwZ) / len;
  const rightDot = (dx * rightX + dz * rightZ) / len;

  return Math.atan2(rightDot, forwardDot) * (180 / Math.PI);
}

/** Registers a new incoming hit from world position (sourceX, sourceZ). */
export function pushDirectionalHit(
  state: DamageIndicatorState,
  playerX: number,
  playerZ: number,
  camYaw: number,
  sourceX: number,
  sourceZ: number,
  damageAmount: number,
  duration = 0.92,
): DamageArc {
  const angleDeg = computeRelativeHitAngleDeg(playerX, playerZ, camYaw, sourceX, sourceZ);
  const peakIntensity = Math.max(0.55, Math.min(1.0, 0.45 + damageAmount / 40));

  // Merge if an existing very recent arc is within 18 degrees to keep HUD crisp
  for (let i = 0; i < state.arcs.length; i++) {
    const a = state.arcs[i];
    let diff = Math.abs(a.angleDeg - angleDeg);
    if (diff > 180) diff = 360 - diff;
    if (diff < 18 && a.age < 0.35) {
      a.sourceX = sourceX;
      a.sourceZ = sourceZ;
      a.angleDeg = angleDeg;
      a.peakIntensity = Math.max(a.peakIntensity, peakIntensity);
      a.alpha = a.peakIntensity;
      a.age = 0;
      a.duration = Math.max(a.duration, duration);
      recomputeEdgeGlow(state);
      return a;
    }
  }

  const arc: DamageArc = {
    id: state.nextId++,
    sourceX,
    sourceZ,
    peakIntensity,
    alpha: peakIntensity,
    age: 0,
    duration,
    angleDeg,
  };
  state.arcs.push(arc);
  if (state.arcs.length > MAX_ACTIVE_ARCS) {
    state.arcs.shift();
  }
  recomputeEdgeGlow(state);
  return arc;
}

/**
 * Updates all active directional hit indicators as time passes and as the player rotates the camera.
 */
export function stepDamageIndicators(
  state: DamageIndicatorState,
  dt: number,
  playerX: number,
  playerZ: number,
  camYaw: number,
): DamageIndicatorState {
  const safeDt = Math.max(0, Math.min(dt, 0.1));
  for (let i = state.arcs.length - 1; i >= 0; i--) {
    const arc = state.arcs[i];
    arc.age += safeDt;
    if (arc.age >= arc.duration) {
      state.arcs.splice(i, 1);
      continue;
    }
    const t = arc.age / arc.duration;
    // Fast initial punch, smooth ease-out glow tail
    const fade = Math.pow(1 - t, 1.55);
    arc.alpha = arc.peakIntensity * fade;
    arc.angleDeg = computeRelativeHitAngleDeg(playerX, playerZ, camYaw, arc.sourceX, arc.sourceZ);
  }
  recomputeEdgeGlow(state);
  return state;
}

function recomputeEdgeGlow(state: DamageIndicatorState): void {
  let top = 0;
  let right = 0;
  let bottom = 0;
  let left = 0;
  let maxI = 0;

  for (let i = 0; i < state.arcs.length; i++) {
    const arc = state.arcs[i];
    const rad = (arc.angleDeg * Math.PI) / 180;
    const cosA = Math.cos(rad); // +1 top (front), -1 bottom (behind)
    const sinA = Math.sin(rad); // +1 right, -1 left

    // Directional cosine weighting with soft cone falloff so diagonals illuminate two adjacent edges
    const wTop = Math.max(0, cosA) * arc.alpha;
    const wBottom = Math.max(0, -cosA) * arc.alpha;
    const wRight = Math.max(0, sinA) * arc.alpha;
    const wLeft = Math.max(0, -sinA) * arc.alpha;

    top = Math.min(1, Math.max(top, wTop));
    bottom = Math.min(1, Math.max(bottom, wBottom));
    right = Math.min(1, Math.max(right, wRight));
    left = Math.min(1, Math.max(left, wLeft));
    if (arc.alpha > maxI) maxI = arc.alpha;
  }

  state.edges.top = top;
  state.edges.right = right;
  state.edges.bottom = bottom;
  state.edges.left = left;
  state.edges.maxIntensity = maxI;
}
