/**
 * Multi-stage Adaptive Dynamic Resolution & Quality Controller.
 *
 * Smoothly steps down internal render pixel-ratio multiplier and progressively
 * trims expensive secondary effects (draw distance, foliage wind, bloom, shadow
 * quality) across stages 0..3 when sustained FPS drops below target, and restores
 * crispness when GPU headroom returns, with hysteresis to prevent oscillation.
 */

export const SCALE_STEPS = [1.0, 0.88, 0.78, 0.68] as const;
const DRAW_DISTANCE_OFFSETS = [0, 0, -60, -120] as const;

export class AdaptiveQualityController {
  private enabled = false;
  private stepIdx = 0;
  private emaFrameMs = 16.67;
  private lowFpsAccumSec = 0;
  private highFpsAccumSec = 0;

  setEnabled(enabled: boolean): boolean {
    if (this.enabled === enabled) return false;
    this.enabled = enabled;
    this.lowFpsAccumSec = 0;
    this.highFpsAccumSec = 0;
    if (!enabled && this.stepIdx !== 0) {
      this.stepIdx = 0;
      return true;
    }
    return false;
  }

  get stage(): number {
    return this.enabled ? this.stepIdx : 0;
  }

  get scaleMultiplier(): number {
    return this.enabled ? SCALE_STEPS[this.stepIdx] : 1.0;
  }

  get drawDistanceOffset(): number {
    return DRAW_DISTANCE_OFFSETS[this.stage];
  }

  get disableFoliageWind(): boolean {
    return this.stage >= 2;
  }

  get disableBloom(): boolean {
    return this.stage >= 3;
  }

  get shadowDowngradeSteps(): number {
    return this.stage >= 3 ? 1 : 0;
  }

  get smoothedFps(): number {
    return this.emaFrameMs > 0.1 ? 1000 / this.emaFrameMs : 60;
  }

  /**
   * Feed real unscaled frame delta (seconds). Returns `true` ONLY when the
   * resolution scale multiplier changed and the renderer should resize DPR.
   */
  sample(unscaledDtSec: number): boolean {
    if (!this.enabled) return false;
    // Ignore pause spikes / tab switches
    if (unscaledDtSec <= 0.001 || unscaledDtSec > 0.25) return false;

    const frameMs = unscaledDtSec * 1000;
    this.emaFrameMs = this.emaFrameMs * 0.92 + frameMs * 0.08;

    // Step down if sustained < 45 FPS (> 22.0 ms) for 1.0 seconds (faster drop on severe lag)
    if (this.emaFrameMs > 22.0) {
      this.lowFpsAccumSec += unscaledDtSec;
      this.highFpsAccumSec = 0;
      const threshold = this.emaFrameMs > 34 ? 0.5 : 1.0;
      if (this.lowFpsAccumSec >= threshold && this.stepIdx < SCALE_STEPS.length - 1) {
        this.stepIdx++;
        this.lowFpsAccumSec = 0;
        return true;
      }
    } else if (this.emaFrameMs < 18.2 && this.stepIdx > 0) {
      // Recover gradually if sustained > 55 FPS (< 18.2 ms) for 3.5 seconds
      this.highFpsAccumSec += unscaledDtSec;
      this.lowFpsAccumSec = 0;
      if (this.highFpsAccumSec >= 3.5) {
        this.stepIdx--;
        this.highFpsAccumSec = 0;
        return true;
      }
    } else {
      this.lowFpsAccumSec = Math.max(0, this.lowFpsAccumSec - unscaledDtSec * 0.5);
      this.highFpsAccumSec = Math.max(0, this.highFpsAccumSec - unscaledDtSec * 0.5);
    }

    return false;
  }

  reset(): void {
    this.stepIdx = 0;
    this.emaFrameMs = 16.67;
    this.lowFpsAccumSec = 0;
    this.highFpsAccumSec = 0;
  }
}
