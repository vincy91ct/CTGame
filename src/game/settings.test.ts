import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  applyGraphicsProfileDefaults,
  applyHardwareProfileToSettings,
  computeEffectivePixelRatio,
  loadSettings,
  markGraphicsCustomized,
  syncLegacyGraphicsFlags,
  type GameSettings,
} from './Settings';
import { classifyHardwareCapabilities } from '../graphics/HardwareProbe';

function mockLocalStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() { return store.size; },
    clear() { store.clear(); },
    getItem(k: string) { return store.has(k) ? store.get(k)! : null; },
    key(idx: number) { return Array.from(store.keys())[idx] ?? null; },
    removeItem(k: string) { store.delete(k); },
    setItem(k: string, v: string) { store.set(k, v); },
  };
}

describe('Settings granular graphics & hardware auto-calibration', () => {
  it('migrates legacy v1 settings while keeping auto-probe ready', () => {
    mockLocalStorage({
      'catania-arcane-settings-fps-v1': JSON.stringify({
        quality: 'high',
        graphicsPreset: 'ultra',
        shadows: true,
        ambientOcclusion: true,
        bloom: true,
        antiAliasing: true,
        reflections: true,
      }),
    });

    const loaded = loadSettings();
    assert.equal(loaded.graphicsProfile, 'auto');
    assert.equal(loaded.userCustomizedGraphics, false);
    assert.equal(loaded.shadowQuality, 'ultra');
    assert.equal(loaded.aoQuality, 'high');
    assert.equal(loaded.aaMode, 'smaa');
  });

  it('clamps out-of-range values from storage safely', () => {
    mockLocalStorage({
      'catania-arcane-settings-fps-v1': JSON.stringify({
        graphicsProfile: 'custom',
        userCustomizedGraphics: true,
        resolutionScale: 9.5,
        drawDistance: 9999,
        populationScale: -2,
        aaMode: 'invalid_mode',
        touchSteerMode: 'tilt_invalid',
      }),
    });

    const loaded = loadSettings();
    assert.equal(loaded.graphicsProfile, 'custom');
    assert.equal(loaded.userCustomizedGraphics, true);
    assert.equal(loaded.resolutionScale, 2.0);
    assert.equal(loaded.drawDistance, 560);
    assert.equal(loaded.populationScale, 0.5);
    assert.equal(loaded.aaMode, 'msaa2');
    assert.equal(loaded.touchSteerMode, 'buttons');

    mockLocalStorage({
      'catania-arcane-settings-fps-v1': JSON.stringify({
        touchSteerMode: 'stick',
      }),
    });
    assert.equal(loadSettings().touchSteerMode, 'stick');
  });

  it('applies hardware recommendation only when in auto mode unless forced', () => {
    const s: GameSettings = { ...DEFAULT_SETTINGS };
    const lowHw = classifyHardwareCapabilities({
      rendererName: 'Google SwiftShader',
      vendorName: 'Google',
      webgl2: true,
      maxTextureSize: 4096,
      maxSamples: 0,
      hardwareConcurrency: 4,
      deviceMemoryGb: 4,
      devicePixelRatio: 1,
      gpuBenchMs: 40,
    });

    assert.equal(applyHardwareProfileToSettings(s, lowHw, false), true);
    assert.equal(s.shadowQuality, 'off');
    assert.equal(s.shadows, false);

    // User customizes a control -> auto probe must NOT overwrite user choices
    s.shadowQuality = 'medium';
    markGraphicsCustomized(s);
    assert.equal(s.graphicsProfile, 'custom');
    assert.equal(s.userCustomizedGraphics, true);
    assert.equal(s.shadows, true);
    assert.equal(applyHardwareProfileToSettings(s, lowHw, false), false);
    assert.equal(s.shadowQuality, 'medium');

    // Explicit re-run (force=true) resets back to auto recommendation
    assert.equal(applyHardwareProfileToSettings(s, lowHw, true), true);
    assert.equal(s.graphicsProfile, 'auto');
    assert.equal(s.userCustomizedGraphics, false);
    assert.equal(s.shadowQuality, 'off');
  });

  it('applies profile defaults and syncs legacy graphics flags cleanly', () => {
    const s: GameSettings = { ...DEFAULT_SETTINGS };
    applyGraphicsProfileDefaults(s, 'performance');
    assert.equal(s.graphicsProfile, 'performance');
    assert.equal(s.userCustomizedGraphics, true);
    assert.equal(s.shadowQuality, 'low');
    assert.equal(s.shadows, true);
    assert.equal(s.bloom, false);
    assert.equal(s.graphicsPreset, 'performance');

    applyGraphicsProfileDefaults(s, 'ultra');
    assert.equal(s.shadowQuality, 'ultra');
    assert.equal(s.aoQuality, 'high');
    assert.equal(s.shadows, true);
    assert.equal(s.ambientOcclusion, true);
    assert.equal(s.graphicsPreset, 'ultra');

    s.aaMode = 'off';
    syncLegacyGraphicsFlags(s);
    assert.equal(s.antiAliasing, false);
  });

  it('computes effective pixel ratio with software GL cap and dynamic scale', () => {
    const s: GameSettings = { ...DEFAULT_SETTINGS, resolutionScale: 1.5 };
    assert.equal(computeEffectivePixelRatio(s, true, 1.0), 1.0);
    assert.equal(computeEffectivePixelRatio(s, false, 1.0), 1.5);
    assert.ok(Math.abs(computeEffectivePixelRatio(s, false, 0.8) - 1.2) < 1e-6);
  });
});
