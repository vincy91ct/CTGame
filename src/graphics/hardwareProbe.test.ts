import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyHardwareCapabilities,
  isSoftwareRendererName,
} from './HardwareProbe';
import { AdaptiveQualityController } from './AdaptiveQualityController';

describe('HardwareProbe classifier', () => {
  it('detects software renderers and clamps them to low/performance tier', () => {
    assert.equal(isSoftwareRendererName('Google SwiftShader'), true);
    assert.equal(isSoftwareRendererName('llvmpipe (LLVM 15.0.7, 256 bits)'), true);
    assert.equal(isSoftwareRendererName('ANGLE (NVIDIA GeForce RTX 4080 Direct3D11)'), false);

    const profile = classifyHardwareCapabilities({
      rendererName: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)',
      vendorName: 'Google Inc.',
      webgl2: true,
      maxTextureSize: 8192,
      maxSamples: 4,
      hardwareConcurrency: 8,
      deviceMemoryGb: 8,
      devicePixelRatio: 2,
      gpuBenchMs: 38,
    });

    assert.equal(profile.isSoftwareRenderer, true);
    assert.equal(profile.tier, 'low');
    assert.equal(profile.recommendedPreset, 'performance');
    assert.equal(profile.recommendation.shadowQuality, 'off');
    assert.equal(profile.recommendation.aoQuality, 'off');
    assert.equal(profile.recommendation.aaMode, 'off');
    assert.ok(profile.recommendation.drawDistance <= 260);
  });

  it('classifies integrated Intel UHD GPU as medium tier with safe MSAA and medium shadows', () => {
    const profile = classifyHardwareCapabilities({
      rendererName: 'ANGLE (Intel, Intel(R) UHD Graphics 630 Direct3D11 vs_5_0 ps_5_0)',
      vendorName: 'Intel',
      webgl2: true,
      maxTextureSize: 8192,
      maxSamples: 4,
      hardwareConcurrency: 6,
      deviceMemoryGb: 8,
      devicePixelRatio: 1,
      gpuBenchMs: 14,
    });

    assert.equal(profile.isSoftwareRenderer, false);
    assert.equal(profile.tier, 'medium');
    assert.equal(profile.recommendedPreset, 'medio');
    assert.equal(profile.recommendation.shadowQuality, 'medium');
    assert.equal(profile.recommendation.aaMode, 'msaa2');
    assert.equal(profile.recommendation.adaptiveFps, true);
  });

  it('classifies mobile GPUs conservatively even with high DPR', () => {
    const profile = classifyHardwareCapabilities({
      rendererName: 'Adreno (TM) 640',
      vendorName: 'Qualcomm',
      webgl2: true,
      maxTextureSize: 8192,
      maxSamples: 4,
      hardwareConcurrency: 8,
      deviceMemoryGb: 4,
      devicePixelRatio: 3,
      gpuBenchMs: 26,
      isMobile: true,
    });

    assert.equal(profile.isSoftwareRenderer, false);
    assert.ok(profile.tier === 'low' || profile.tier === 'medium');
    assert.ok(profile.recommendation.resolutionScale <= 1.0);
    assert.equal(profile.recommendation.aoQuality, 'off');
  });

  it('classifies mid-high dedicated GPU (RTX 3060) as high tier with hardware MSAA 4x and medium CSM', () => {
    const profile = classifyHardwareCapabilities({
      rendererName: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
      vendorName: 'NVIDIA',
      webgl2: true,
      maxTextureSize: 16384,
      maxSamples: 8,
      hardwareConcurrency: 12,
      deviceMemoryGb: 16,
      devicePixelRatio: 1,
      gpuBenchMs: 7.5,
    });

    assert.equal(profile.tier, 'high');
    assert.equal(profile.recommendedPreset, 'alto');
    assert.equal(profile.recommendation.aaMode, 'msaa4');
    assert.equal(profile.recommendation.aoQuality, 'off');
    assert.equal(profile.recommendation.shadowQuality, 'medium');
    assert.equal(profile.recommendation.bloom, true);
    assert.equal(profile.recommendation.foliageWind, true);
    assert.equal(profile.recommendation.adaptiveFps, true);
  });

  it('classifies flagship GPU (RTX 4090 / Apple M3 Max) as ultra tier with full WebGL2 visual features', () => {
    const profile = classifyHardwareCapabilities({
      rendererName: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 Direct3D11 vs_5_0 ps_5_0)',
      vendorName: 'NVIDIA',
      webgl2: true,
      maxTextureSize: 16384,
      maxSamples: 8,
      hardwareConcurrency: 16,
      deviceMemoryGb: 32,
      devicePixelRatio: 2,
      gpuBenchMs: 1.8,
    });

    assert.equal(profile.tier, 'ultra');
    assert.equal(profile.recommendedPreset, 'ultra');
    assert.equal(profile.recommendation.shadowQuality, 'ultra');
    assert.equal(profile.recommendation.aoQuality, 'low');
    assert.equal(profile.recommendation.reflectionsQuality, 'dynamic');
    assert.equal(profile.recommendation.adaptiveFps, true);
    assert.ok(profile.recommendation.drawDistance >= 480);
  });

  it('caps mobile resolutionScale <= 1.0 and drawDistance conservatively across tiers', () => {
    const mobileLow = classifyHardwareCapabilities({
      rendererName: 'Adreno (TM) 530',
      vendorName: 'Qualcomm',
      webgl2: true,
      maxTextureSize: 4096,
      maxSamples: 0,
      hardwareConcurrency: 4,
      deviceMemoryGb: 4,
      devicePixelRatio: 3,
      gpuBenchMs: 50,
      isMobile: true,
    });
    assert.equal(mobileLow.tier, 'low');
    assert.equal(mobileLow.recommendation.resolutionScale, 0.75);
    assert.ok(mobileLow.recommendation.drawDistance <= 220);

    const mobileMedium = classifyHardwareCapabilities({
      rendererName: 'Adreno (TM) 640',
      vendorName: 'Qualcomm',
      webgl2: true,
      maxTextureSize: 8192,
      maxSamples: 4,
      hardwareConcurrency: 8,
      deviceMemoryGb: 4,
      devicePixelRatio: 3,
      gpuBenchMs: 12,
      isMobile: true,
    });
    assert.equal(mobileMedium.tier, 'medium');
    assert.equal(mobileMedium.recommendation.resolutionScale, 0.9);
    assert.ok(mobileMedium.recommendation.drawDistance <= 300);

    const mobileHigh = classifyHardwareCapabilities({
      rendererName: 'Apple M3',
      vendorName: 'Apple Inc.',
      webgl2: true,
      maxTextureSize: 16384,
      maxSamples: 4,
      hardwareConcurrency: 8,
      deviceMemoryGb: 8,
      devicePixelRatio: 3,
      gpuBenchMs: 4.0,
      isMobile: true,
    });
    assert.equal(mobileHigh.tier, 'high');
    assert.equal(mobileHigh.recommendation.resolutionScale, 1.0);
    assert.ok(mobileHigh.recommendation.drawDistance <= 360);

    const mobileUltra = classifyHardwareCapabilities({
      rendererName: 'Apple M3 Max',
      vendorName: 'Apple Inc.',
      webgl2: true,
      maxTextureSize: 16384,
      maxSamples: 4,
      hardwareConcurrency: 16,
      deviceMemoryGb: 16,
      devicePixelRatio: 3,
      gpuBenchMs: 2.0,
      isMobile: true,
    });
    assert.equal(mobileUltra.tier, 'ultra');
    assert.equal(mobileUltra.recommendation.resolutionScale, 1.0);
    assert.ok(mobileUltra.recommendation.drawDistance <= 360);
  });
});

describe('AdaptiveQualityController hysteresis', () => {
  it('steps down resolution scale under sustained low FPS and recovers under sustained high FPS', () => {
    const ctrl = new AdaptiveQualityController();
    assert.equal(ctrl.scaleMultiplier, 1.0);

    ctrl.setEnabled(true);
    let steppedDown = false;
    // Simulate 5 seconds of 30 FPS (33.3ms/frame)
    for (let i = 0; i < 150; i++) {
      if (ctrl.sample(1 / 30)) {
        steppedDown = true;
        break;
      }
    }
    assert.equal(steppedDown, true);
    assert.ok(ctrl.scaleMultiplier < 1.0);

    let recovered = false;
    // Simulate 8 seconds of smooth 60 FPS (16.6ms/frame)
    for (let i = 0; i < 480; i++) {
      if (ctrl.sample(1 / 60)) {
        recovered = true;
        break;
      }
    }
    assert.equal(recovered, true);
    assert.equal(ctrl.scaleMultiplier, 1.0);

    // Disabling immediately returns to 1.0
    ctrl.setEnabled(false);
    assert.equal(ctrl.scaleMultiplier, 1.0);
  });

  it('progresses through stages 0 -> 1 -> 2 -> 3 with feature trims and recovers back to stage 0', () => {
    const ctrl = new AdaptiveQualityController();
    assert.equal(ctrl.stage, 0);
    assert.equal(ctrl.scaleMultiplier, 1.0);
    assert.equal(ctrl.drawDistanceOffset, 0);
    assert.equal(ctrl.disableFoliageWind, false);
    assert.equal(ctrl.disableBloom, false);
    assert.equal(ctrl.shadowDowngradeSteps, 0);

    ctrl.setEnabled(true);

    const observedStages: number[] = [];
    for (let i = 0; i < 400 && ctrl.stage < 3; i++) {
      if (ctrl.sample(1 / 25)) {
        observedStages.push(ctrl.stage);
        if (ctrl.stage === 1) {
          assert.equal(ctrl.scaleMultiplier, 0.88);
          assert.equal(ctrl.drawDistanceOffset, 0);
          assert.equal(ctrl.disableFoliageWind, false);
          assert.equal(ctrl.disableBloom, false);
          assert.equal(ctrl.shadowDowngradeSteps, 0);
        } else if (ctrl.stage === 2) {
          assert.equal(ctrl.scaleMultiplier, 0.78);
          assert.equal(ctrl.drawDistanceOffset, -60);
          assert.equal(ctrl.disableFoliageWind, true);
          assert.equal(ctrl.disableBloom, false);
          assert.equal(ctrl.shadowDowngradeSteps, 0);
        } else if (ctrl.stage === 3) {
          assert.equal(ctrl.scaleMultiplier, 0.68);
          assert.equal(ctrl.drawDistanceOffset, -120);
          assert.equal(ctrl.disableFoliageWind, true);
          assert.equal(ctrl.disableBloom, true);
          assert.equal(ctrl.shadowDowngradeSteps, 1);
        }
      }
    }
    assert.deepEqual(observedStages, [1, 2, 3]);

    const recoveryStages: number[] = [];
    for (let i = 0; i < 1200 && ctrl.stage > 0; i++) {
      if (ctrl.sample(1 / 60)) {
        recoveryStages.push(ctrl.stage);
      }
    }
    assert.deepEqual(recoveryStages, [2, 1, 0]);
    assert.equal(ctrl.stage, 0);
    assert.equal(ctrl.scaleMultiplier, 1.0);
    assert.equal(ctrl.drawDistanceOffset, 0);
    assert.equal(ctrl.disableFoliageWind, false);
    assert.equal(ctrl.disableBloom, false);
    assert.equal(ctrl.shadowDowngradeSteps, 0);
  });
});
