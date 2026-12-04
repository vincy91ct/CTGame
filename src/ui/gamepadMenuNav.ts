/** Pure helpers for gamepad menu focus stepping, slider stepping, tab cycling, and controller glyphs */
import type { ControllerFamily } from '../game/GamepadManager';

export interface GamepadGlyphs {
  confirm: string;
  back: string;
  altX: string;
  altY: string;
  lb: string;
  rb: string;
  lt: string;
  rt: string;
  start: string;
  select: string;
  r3: string;
}

const GLYPHS_BY_FAMILY: Record<ControllerFamily, GamepadGlyphs> = {
  xbox: {
    confirm: 'A',
    back: 'B',
    altX: 'X',
    altY: 'Y',
    lb: 'LB',
    rb: 'RB',
    lt: 'LT',
    rt: 'RT',
    start: 'Menu',
    select: 'View',
    r3: 'R3',
  },
  playstation: {
    confirm: '✕',
    back: '○',
    altX: '□',
    altY: '△',
    lb: 'L1',
    rb: 'R1',
    lt: 'L2',
    rt: 'R2',
    start: 'Options',
    select: 'Share',
    r3: 'R3',
  },
  switch: {
    confirm: 'B',
    back: 'A',
    altX: 'Y',
    altY: 'X',
    lb: 'L',
    rb: 'R',
    lt: 'ZL',
    rt: 'ZR',
    start: '+',
    select: '−',
    r3: 'R3',
  },
  generic: {
    confirm: 'A',
    back: 'B',
    altX: 'X',
    altY: 'Y',
    lb: 'LB',
    rb: 'RB',
    lt: 'LT',
    rt: 'RT',
    start: 'Start',
    select: 'Select',
    r3: 'R3',
  },
};

export function getGamepadGlyphs(family: ControllerFamily): GamepadGlyphs {
  return GLYPHS_BY_FAMILY[family] ?? GLYPHS_BY_FAMILY.generic;
}

/** Step a linear focus index with optional wrap-around. Returns -1 when count <= 0. */
export function stepFocusIndex(
  current: number,
  delta: -1 | 0 | 1,
  count: number,
  wrap = true,
): number {
  if (count <= 0) return -1;
  const clampedCur = Math.max(0, Math.min(count - 1, Math.trunc(current)));
  if (delta === 0) return clampedCur;
  const next = clampedCur + delta;
  if (wrap) {
    return ((next % count) + count) % count;
  }
  return Math.max(0, Math.min(count - 1, next));
}

/** Cycle a tab/category index with wrap-around. */
export function cycleIndex(current: number, delta: -1 | 0 | 1, count: number): number {
  return stepFocusIndex(current, delta, count, true);
}

/**
 * Step a numeric slider cleanly along its discrete step grid,
 * ensuring fine-grained 0..1 sliders still move smoothly (~5% per step minimum).
 */
export function stepSliderValue(
  current: number,
  delta: -1 | 0 | 1,
  min: number,
  max: number,
  step: number,
): number {
  if (max <= min) return min;
  const baseStep = step > 0 && Number.isFinite(step) ? step : (max - min) / 20;
  const minCoarseStep = (max - min) / 20;
  const effectiveStep =
    baseStep < minCoarseStep ? Math.max(baseStep, Math.round(minCoarseStep / baseStep) * baseStep) : baseStep;
  const raw = current + delta * effectiveStep;
  const clamped = Math.max(min, Math.min(max, raw));
  // Snap to step grid and trim IEEE 754 representation drift
  const snapped = min + Math.round((clamped - min) / baseStep) * baseStep;
  const finalClamped = Math.max(min, Math.min(max, snapped));
  return Number(finalClamped.toFixed(6));
}
