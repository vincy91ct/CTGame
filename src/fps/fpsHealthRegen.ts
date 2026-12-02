/**
 * Pure single regenerating Health Bar controller (0..100 HP) with cover regeneration
 * and trailing damage ghost bar (Three.js-free for deterministic unit testing).
 */

export const HEALTH_REGEN_CONFIG = {
  maxHp: 100,
  /** Seconds without taking damage before health begins regenerating (standing) */
  regenDelaySec: 4.0,
  /** Slightly faster delay when crouched / behind cover */
  coverRegenDelaySec: 3.1,
  /** HP restored per second while regenerating in the open */
  regenRatePerSec: 22,
  /** Multiplier when crouched or in cover out of enemy fire */
  coverRegenMultiplier: 1.35,
  /** Brief pause before trailing white/amber damage ghost starts catching up */
  ghostHoldSec: 0.42,
  /** Speed at which ghostHp catches down to hp (HP/s) */
  ghostCatchupRate: 52,
  /** Threshold at or below which critical low-HP warning activates */
  criticalThreshold: 30,
  /** Armor absorption cap at 100% armor */
  maxArmorAbsorb: 0.55,
} as const;

export interface HealthRegenState {
  hp: number;
  maxHp: number;
  /** Trailing damage indicator bar (always >= hp) */
  ghostHp: number;
  ghostHoldTimer: number;
  /** Seconds elapsed since the last hit taken */
  timeSinceDamage: number;
  isRegenerating: boolean;
  critical: boolean;
  dead: boolean;
  lastDamageAmount: number;
}

export function createHealthRegenState(maxHp: number = HEALTH_REGEN_CONFIG.maxHp): HealthRegenState {
  return {
    hp: maxHp,
    maxHp,
    ghostHp: maxHp,
    ghostHoldTimer: 0,
    timeSinceDamage: 99,
    isRegenerating: false,
    critical: false,
    dead: false,
    lastDamageAmount: 0,
  };
}

export function resetHealthRegenState(state: HealthRegenState): void {
  state.hp = state.maxHp;
  state.ghostHp = state.maxHp;
  state.ghostHoldTimer = 0;
  state.timeSinceDamage = 99;
  state.isRegenerating = false;
  state.critical = false;
  state.dead = false;
  state.lastDamageAmount = 0;
}

export interface DamageOutcome {
  netDamage: number;
  remainingArmor: number;
  died: boolean;
}

/**
 * Applies incoming damage to the 0..100 health pool, resetting cover regeneration
 * and holding the trailing ghost bar so the player clearly reads the chunk lost.
 */
export function applyHealthDamage(
  state: HealthRegenState,
  rawDamage: number,
  armorPct = 0,
): DamageOutcome {
  if (state.dead || rawDamage <= 0) {
    return { netDamage: 0, remainingArmor: armorPct, died: false };
  }

  const clampedArmor = Math.max(0, Math.min(100, armorPct));
  const absorb = (clampedArmor / 100) * HEALTH_REGEN_CONFIG.maxArmorAbsorb;
  const netDamage = Math.max(1, rawDamage * (1 - absorb));
  const remainingArmor = Math.max(0, clampedArmor - rawDamage * 0.55);

  if (state.ghostHp < state.hp) {
    state.ghostHp = state.hp;
  }
  state.hp = Math.max(0, state.hp - netDamage);
  state.ghostHoldTimer = HEALTH_REGEN_CONFIG.ghostHoldSec;
  state.timeSinceDamage = 0;
  state.isRegenerating = false;
  state.lastDamageAmount = netDamage;
  state.critical = state.hp > 0 && state.hp <= HEALTH_REGEN_CONFIG.criticalThreshold;

  let died = false;
  if (state.hp <= 0) {
    state.hp = 0;
    state.dead = true;
    state.critical = false;
    died = true;
  }

  return { netDamage, remainingArmor, died };
}

/** Direct heal (e.g., medkit pickup) */
export function healHealth(state: HealthRegenState, amount: number): number {
  if (state.dead || amount <= 0) return 0;
  const prev = state.hp;
  state.hp = Math.min(state.maxHp, state.hp + amount);
  if (state.ghostHp < state.hp) state.ghostHp = state.hp;
  state.critical = state.hp > 0 && state.hp <= HEALTH_REGEN_CONFIG.criticalThreshold;
  return state.hp - prev;
}

/**
 * Steps cover health regeneration and trailing ghost bar catch-up.
 * @param inCover true when crouched or shielded out of direct enemy line of sight
 */
export function stepHealthRegen(
  state: HealthRegenState,
  dt: number,
  inCover = false,
): HealthRegenState {
  const safeDt = Math.max(0, Math.min(dt, 0.1));
  if (state.dead) {
    state.isRegenerating = false;
    if (state.ghostHp > 0) {
      state.ghostHp = Math.max(0, state.ghostHp - HEALTH_REGEN_CONFIG.ghostCatchupRate * safeDt);
    }
    return state;
  }

  state.timeSinceDamage += safeDt;

  // Trailing damage ghost bar decays smoothly toward current HP after brief hold
  if (state.ghostHp > state.hp) {
    if (state.ghostHoldTimer > 0) {
      state.ghostHoldTimer = Math.max(0, state.ghostHoldTimer - safeDt);
    } else {
      state.ghostHp = Math.max(
        state.hp,
        state.ghostHp - HEALTH_REGEN_CONFIG.ghostCatchupRate * safeDt,
      );
    }
  } else {
    state.ghostHp = state.hp;
  }

  // Cover health regeneration after sustained time without taking fire
  const delay = inCover
    ? HEALTH_REGEN_CONFIG.coverRegenDelaySec
    : HEALTH_REGEN_CONFIG.regenDelaySec;

  if (state.hp < state.maxHp && state.timeSinceDamage >= delay) {
    const rate =
      HEALTH_REGEN_CONFIG.regenRatePerSec *
      (inCover ? HEALTH_REGEN_CONFIG.coverRegenMultiplier : 1.0);
    state.hp = Math.min(state.maxHp, state.hp + rate * safeDt);
    if (state.ghostHp < state.hp) state.ghostHp = state.hp;
    state.isRegenerating = state.hp < state.maxHp;
  } else {
    state.isRegenerating = false;
  }

  state.critical = state.hp > 0 && state.hp <= HEALTH_REGEN_CONFIG.criticalThreshold;
  return state;
}

/** Seconds remaining until cover regen begins (0 if full or already regenerating) */
export function getRegenCountdownSec(state: HealthRegenState, inCover = false): number {
  if (state.dead || state.hp >= state.maxHp || state.isRegenerating) return 0;
  const delay = inCover
    ? HEALTH_REGEN_CONFIG.coverRegenDelaySec
    : HEALTH_REGEN_CONFIG.regenDelaySec;
  return Math.max(0, delay - state.timeSinceDamage);
}
