import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

export type PostFXPreset = 'performance' | 'alto' | 'ultra';
export type PostFXAntiAliasingMode = 'off' | 'msaa2' | 'msaa4' | 'smaa';
export type PostFXAoQuality = 'off' | 'low' | 'high';

export interface PostFXOptions {
  isSoftwareGl?: boolean;
  excludeFromGtao?: THREE.Object3D[];
}

export interface PostFXOverrides {
  ambientOcclusion?: boolean;
  aoQuality?: PostFXAoQuality;
  bloom?: boolean;
  antiAliasing?: boolean;
  aaMode?: PostFXAntiAliasingMode;
}

export interface PostFXStatus {
  activeComposer: boolean;
  gtaoEnabled: boolean;
  bloomEnabled: boolean;
  smaaEnabled: boolean;
  msaaSamples: number;
}

/**
 * WebGL2-accelerated Post-Processing Pipeline:
 * - Zero per-frame full-scene traversal in GTAO (cached exclusion list refreshed only on graph changes)
 * - Hardware WebGL2 MSAA (samples: 2|4) on EffectComposer FBO when GTAO is off and Bloom is active
 * - Direct native WebGL2 backbuffer bypass when only native MSAA is needed (max FPS)
 * - Automatic SMAA edge smoothing when GTAO requires non-MSAA depth targets or when user selects SMAA
 */
export class PostFXPipeline {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.Camera;
  private readonly isSoftwareGl: boolean;
  private readonly maxHardwareSamples: number;

  private composerTarget: THREE.WebGLRenderTarget | null = null;
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private gtaoPass: GTAOPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private outputPass: OutputPass | null = null;
  private smaaPass: SMAAPass | null = null;

  private readonly excludedFromGtao = new Set<THREE.Object3D>();
  private readonly cachedTaggedGtaoExclusions: THREE.Object3D[] = [];
  private readonly gtaoHiddenScratch: THREE.Object3D[] = [];
  private cachedSceneChildCount = -1;
  private gtaoCacheDirty = true;

  private activeComposer = false;
  private currentPreset: PostFXPreset = 'alto';
  private currentMsaaSamples = 0;
  private currentNeedGtao = false;
  private currentNeedBloom = false;
  private currentNeedSmaa = false;
  private currentAoQuality: PostFXAoQuality = 'off';
  private nightWeight = 0;
  private lastWidth = 1;
  private lastHeight = 1;
  private lastPixelRatio = 1;
  private disposed = false;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    opts?: PostFXOptions,
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.isSoftwareGl = Boolean(opts?.isSoftwareGl);

    let maxSamples = 0;
    try {
      const gl = renderer.getContext();
      if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
        maxSamples = Number(gl.getParameter(gl.MAX_SAMPLES) ?? 0);
      }
    } catch {
      maxSamples = 0;
    }
    this.maxHardwareSamples = this.isSoftwareGl ? 0 : Math.min(4, Math.max(0, maxSamples));

    if (opts?.excludeFromGtao) {
      for (const obj of opts.excludeFromGtao) {
        this.excludedFromGtao.add(obj);
      }
    }

    if (this.isSoftwareGl) {
      this.activeComposer = false;
      this.currentPreset = 'performance';
      return;
    }

    const size = new THREE.Vector2();
    renderer.getSize(size);
    const fallbackW = typeof window !== 'undefined' ? window.innerWidth : 1;
    const fallbackH = typeof window !== 'undefined' ? window.innerHeight : 1;
    this.lastWidth = Math.max(1, Math.floor(size.x > 0 ? size.x : fallbackW));
    this.lastHeight = Math.max(1, Math.floor(size.y > 0 ? size.y : fallbackH));
    this.lastPixelRatio = Math.max(0.25, renderer.getPixelRatio());
    // Composer is built lazily on first applyPreset() from Game.applySettings() to avoid double FBO churn at boot
  }

  private buildComposer(
    msaaSamples: number,
    needGtao: boolean,
    needBloom: boolean,
    needSmaa: boolean,
  ): void {
    const w = this.lastWidth;
    const h = this.lastHeight;
    const physW = Math.max(1, Math.floor(w * this.lastPixelRatio));
    const physH = Math.max(1, Math.floor(h * this.lastPixelRatio));
    const halfW = Math.max(1, Math.floor(physW / 2));
    const halfH = Math.max(1, Math.floor(physH / 2));

    this.disposeComposerOnly();

    const safeSamples = msaaSamples > 0 ? Math.min(this.maxHardwareSamples, msaaSamples) : 0;
    this.currentMsaaSamples = safeSamples;
    this.currentNeedGtao = needGtao;
    this.currentNeedBloom = needBloom;
    this.currentNeedSmaa = needSmaa;

    this.composerTarget = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      samples: safeSamples,
    });
    this.composer = new EffectComposer(this.renderer, this.composerTarget);

    // 1. Base scene render
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    // 2. Half-res GTAO (allocated ONLY when AO is enabled to save VRAM and FBOs)
    if (needGtao) {
      this.gtaoPass = new GTAOPass(this.scene, this.camera, halfW, halfH);
      this.gtaoPass.updateGtaoMaterial({
        radius: 0.95,
        distanceExponent: 2.0,
        thickness: 0.72,
        distanceFallOff: 1.15,
        scale: 1.0,
        samples: 10,
      });
      this.gtaoPass.blendIntensity = 0.92;

      const origGtaoRender = this.gtaoPass.render.bind(this.gtaoPass);
      this.gtaoPass.render = (
        passRenderer: THREE.WebGLRenderer,
        writeBuffer: THREE.WebGLRenderTarget,
        readBuffer: THREE.WebGLRenderTarget,
        deltaTime: number,
        maskActive: boolean,
      ) => {
        if (this.gtaoCacheDirty || this.scene.children.length !== this.cachedSceneChildCount) {
          this.rebuildTaggedGtaoCache();
        }

        const hidden = this.gtaoHiddenScratch;
        hidden.length = 0;

        for (const obj of this.excludedFromGtao) {
          if (obj.visible) {
            obj.visible = false;
            hidden.push(obj);
          }
        }

        // Iterate ONLY pre-cached excluded nodes instead of traversing the entire city scene graph every frame
        for (let i = 0; i < this.cachedTaggedGtaoExclusions.length; i++) {
          const obj = this.cachedTaggedGtaoExclusions[i];
          if (obj.visible) {
            obj.visible = false;
            hidden.push(obj);
          }
        }

        try {
          origGtaoRender(passRenderer, writeBuffer, readBuffer, deltaTime, maskActive);
        } finally {
          for (let i = 0; i < hidden.length; i++) {
            hidden[i].visible = true;
          }
          hidden.length = 0;
        }
      };
      this.composer.addPass(this.gtaoPass);
    }

    // 3. Selective HDR bloom at half resolution (4x less fill-rate)
    if (needBloom) {
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(halfW, halfH), 0.24, 0.45, 1.42);
      this.composer.addPass(this.bloomPass);
    }

    // 4. Tone mapping + linear-to-sRGB output (always present when composer is active)
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // 5. Post-tone-map SMAA edge anti-aliasing (allocated only when SMAA is active)
    if (needSmaa) {
      this.smaaPass = new SMAAPass();
      this.composer.addPass(this.smaaPass);
    }

    this.applyComposerSize(w, h, this.lastPixelRatio);
  }

  private rebuildTaggedGtaoCache(): void {
    this.cachedTaggedGtaoExclusions.length = 0;
    this.scene.traverse((obj) => {
      if (obj.userData?.excludeFromGtao === true && !this.excludedFromGtao.has(obj)) {
        this.cachedTaggedGtaoExclusions.push(obj);
      }
    });
    this.cachedSceneChildCount = this.scene.children.length;
    this.gtaoCacheDirty = false;
  }

  /** Force refresh of cached `userData.excludeFromGtao` nodes after dynamic scene additions. */
  refreshGtaoExclusions(): void {
    this.gtaoCacheDirty = true;
  }

  /** Replace the explicit list of objects hidden during GTAO depth/normal rendering. */
  setExcludedFromGtao(objects: THREE.Object3D[]): void {
    this.excludedFromGtao.clear();
    for (const obj of objects) {
      this.excludedFromGtao.add(obj);
    }
    this.gtaoCacheDirty = true;
  }

  /** Add a single object to the explicit GTAO exclusion set. */
  addExcludedFromGtao(obj: THREE.Object3D): void {
    this.excludedFromGtao.add(obj);
  }

  /** Apply a quality preset with optional granular user overrides (MSAA 2x/4x, SMAA, GTAO quality, Bloom). */
  applyPreset(preset: PostFXPreset, overrides?: PostFXOverrides): void {
    this.currentPreset = preset;

    if (this.isSoftwareGl) {
      this.activeComposer = false;
      this.disposeComposerOnly();
      return;
    }

    const aoQuality: PostFXAoQuality =
      overrides?.aoQuality ??
      (overrides?.ambientOcclusion !== undefined
        ? overrides.ambientOcclusion
          ? preset === 'ultra'
            ? 'high'
            : 'low'
          : 'off'
        : preset === 'ultra'
          ? 'high'
          : 'off');

    const aoOn = aoQuality !== 'off';
    const bloomOn = overrides?.bloom ?? preset !== 'performance';

    const aaMode: PostFXAntiAliasingMode =
      overrides?.aaMode ??
      (overrides?.antiAliasing !== undefined
        ? overrides.antiAliasing
          ? 'smaa'
          : 'off'
        : preset === 'performance'
          ? 'off'
          : 'smaa');

    // Decide whether we can bypass EffectComposer completely (max FPS with native WebGL2 MSAA backbuffer)
    const hasNativeAa = Boolean(this.renderer.getContextAttributes()?.antialias);
    const wantsMsaa = aaMode === 'msaa2' || aaMode === 'msaa4';
    const needsSmaaPass =
      aaMode === 'smaa' ||
      (aoOn && aaMode !== 'off') ||
      (wantsMsaa && !bloomOn && !hasNativeAa && this.maxHardwareSamples === 0);
    const desiredFboMsaa =
      !aoOn && (bloomOn || (wantsMsaa && !hasNativeAa)) && wantsMsaa
        ? Math.min(this.maxHardwareSamples, aaMode === 'msaa4' ? 4 : 2)
        : 0;
    const smaaOn = needsSmaaPass || (bloomOn && aaMode !== 'off' && desiredFboMsaa === 0);

    // If neither GTAO, Bloom, SMAA, nor offscreen FBO MSAA is required, render directly to the hardware backbuffer!
    if (!aoOn && !bloomOn && !smaaOn && desiredFboMsaa === 0) {
      this.activeComposer = false;
      this.currentNeedGtao = false;
      this.currentNeedBloom = false;
      this.currentNeedSmaa = false;
      this.currentAoQuality = 'off';
      this.disposeComposerOnly();
      return;
    }

    this.currentAoQuality = aoQuality;

    const passesChanged =
      !this.composer ||
      desiredFboMsaa !== this.currentMsaaSamples ||
      aoOn !== Boolean(this.gtaoPass) ||
      bloomOn !== Boolean(this.bloomPass) ||
      smaaOn !== Boolean(this.smaaPass);

    if (passesChanged) {
      this.buildComposer(desiredFboMsaa, aoOn, bloomOn, smaaOn);
    }

    this.activeComposer = true;
    if (this.gtaoPass) {
      this.gtaoPass.updateGtaoMaterial({ samples: aoQuality === 'high' ? 12 : 6 });
      this.gtaoPass.enabled = true;
    }
    if (this.bloomPass) {
      this.bloomPass.enabled = true;
    }
    if (this.smaaPass) {
      this.smaaPass.enabled = true;
    }

    this.syncNightWeights();
  }

  /** Toggle bloom pass enabled without rebuilding composer or reallocating render targets. */
  setBloomEnabledFast(enabled: boolean): void {
    if (this.bloomPass) {
      this.bloomPass.enabled = enabled;
    }
  }

  /** Scale GTAO blend intensity and bloom strength smoothly across day/night transitions. */
  setNightWeight(nightWeight: number): void {
    this.nightWeight = THREE.MathUtils.clamp(nightWeight, 0, 1);
    this.syncNightWeights();
  }

  private applyComposerSize(w: number, h: number, pr: number): void {
    if (!this.composer) return;
    // Set _pixelRatio directly before calling setSize once (avoids EffectComposer reallocating RTs twice!)
    (this.composer as unknown as { _pixelRatio: number })._pixelRatio = pr;
    this.composer.setSize(w, h);
    const halfW = Math.max(1, Math.floor((w * pr) / 2));
    const halfH = Math.max(1, Math.floor((h * pr) / 2));
    this.gtaoPass?.setSize(halfW, halfH);
    this.bloomPass?.setSize(halfW, halfH);
  }

  /** Resize composer buffers, full-res passes, and half-res GTAO/Bloom passes (no-op if unchanged). */
  setSize(width: number, height: number, pixelRatio: number): void {
    const nextW = Math.max(1, Math.floor(width));
    const nextH = Math.max(1, Math.floor(height));
    const nextPr = Math.max(0.25, pixelRatio);
    if (
      nextW === this.lastWidth &&
      nextH === this.lastHeight &&
      Math.abs(nextPr - this.lastPixelRatio) < 1e-4
    ) {
      return;
    }
    this.lastWidth = nextW;
    this.lastHeight = nextH;
    this.lastPixelRatio = nextPr;
    this.applyComposerSize(nextW, nextH, nextPr);
  }

  /** Render the current frame via EffectComposer or direct renderer bypass. */
  render(): void {
    if (!this.activeComposer || !this.composer) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.composer.render();
  }

  /** Inspect active post-processing pass states. */
  getStatus(): PostFXStatus {
    return {
      activeComposer: this.activeComposer,
      gtaoEnabled: this.activeComposer && Boolean(this.gtaoPass?.enabled),
      bloomEnabled: this.activeComposer && Boolean(this.bloomPass?.enabled),
      smaaEnabled: this.activeComposer && Boolean(this.smaaPass?.enabled),
      msaaSamples: this.activeComposer ? this.currentMsaaSamples : 0,
    };
  }

  private disposeComposerOnly(): void {
    this.gtaoPass?.dispose();
    this.bloomPass?.dispose();
    this.outputPass?.dispose();
    this.smaaPass?.dispose();
    this.renderPass?.dispose();
    this.composer?.dispose();
    this.composerTarget?.dispose();
    this.gtaoPass = null;
    this.bloomPass = null;
    this.outputPass = null;
    this.smaaPass = null;
    this.renderPass = null;
    this.composer = null;
    this.composerTarget = null;
  }

  /** Rebuilds the EffectComposer and render targets after a WebGL context restore. */
  onContextRestored(): void {
    if (this.disposed || this.isSoftwareGl || !this.activeComposer) return;
    const msaaSamples = this.currentMsaaSamples;
    const needGtao = this.currentNeedGtao || Boolean(this.gtaoPass);
    const needBloom = this.currentNeedBloom || Boolean(this.bloomPass);
    const needSmaa = this.currentNeedSmaa || Boolean(this.smaaPass);
    this.disposeComposerOnly();
    this.buildComposer(msaaSamples, needGtao, needBloom, needSmaa);
    if (this.gtaoPass) {
      this.gtaoPass.updateGtaoMaterial({ samples: this.currentAoQuality === 'high' ? 12 : 6 });
      this.gtaoPass.enabled = true;
    }
    if (this.bloomPass) {
      this.bloomPass.enabled = true;
    }
    if (this.smaaPass) {
      this.smaaPass.enabled = true;
    }
    this.setSize(this.lastWidth, this.lastHeight, this.lastPixelRatio);
    this.syncNightWeights();
  }

  /** Dispose all render targets, passes, and composer resources. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.activeComposer = false;
    this.currentNeedGtao = false;
    this.currentNeedBloom = false;
    this.currentNeedSmaa = false;

    this.disposeComposerOnly();
    this.excludedFromGtao.clear();
    this.cachedTaggedGtaoExclusions.length = 0;
    this.gtaoHiddenScratch.length = 0;
  }

  private syncNightWeights(): void {
    if (this.gtaoPass) {
      this.gtaoPass.blendIntensity = THREE.MathUtils.lerp(0.95, 0.58, this.nightWeight);
    }
    if (this.bloomPass) {
      if (this.currentPreset === 'ultra') {
        this.bloomPass.strength = THREE.MathUtils.lerp(0.22, 0.30, this.nightWeight);
      } else if (this.currentPreset === 'alto') {
        this.bloomPass.strength = THREE.MathUtils.lerp(0.18, 0.26, this.nightWeight);
      } else {
        this.bloomPass.strength = THREE.MathUtils.lerp(0.16, 0.24, this.nightWeight);
      }
    }
  }
}
