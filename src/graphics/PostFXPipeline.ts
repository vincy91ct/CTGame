import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

export type PostFXPreset = 'performance' | 'alto' | 'ultra';

export interface PostFXOptions {
  isSoftwareGl?: boolean;
  excludeFromGtao?: THREE.Object3D[];
}

export interface PostFXOverrides {
  ambientOcclusion?: boolean;
  bloom?: boolean;
  antiAliasing?: boolean;
}

export interface PostFXStatus {
  activeComposer: boolean;
  gtaoEnabled: boolean;
  bloomEnabled: boolean;
  smaaEnabled: boolean;
}

/**
 * Post-processing pipeline encapsulating EffectComposer, half-res architectural GTAO,
 * high-threshold HDR UnrealBloom, ACES/sRGB OutputPass, and SMAA anti-aliasing.
 */
export class PostFXPipeline {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.Camera;
  private readonly isSoftwareGl: boolean;

  private readonly composerTarget: THREE.WebGLRenderTarget | null = null;
  private readonly composer: EffectComposer | null = null;
  private readonly renderPass: RenderPass | null = null;
  private readonly gtaoPass: GTAOPass | null = null;
  private readonly bloomPass: UnrealBloomPass | null = null;
  private readonly outputPass: OutputPass | null = null;
  private readonly smaaPass: SMAAPass | null = null;

  private readonly excludedFromGtao = new Set<THREE.Object3D>();
  private readonly gtaoHiddenScratch: THREE.Object3D[] = [];

  private activeComposer = false;
  private currentPreset: PostFXPreset = 'alto';
  private nightWeight = 0;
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
    const w = Math.max(1, Math.floor(size.x > 0 ? size.x : fallbackW));
    const h = Math.max(1, Math.floor(size.y > 0 ? size.y : fallbackH));
    const halfW = Math.max(1, Math.floor(w / 2));
    const halfH = Math.max(1, Math.floor(h / 2));

    // Non-MSAA HalfFloat target so GTAOPass depth/normal passes stay free of framebuffer errors
    this.composerTarget = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
    });
    this.composer = new EffectComposer(renderer, this.composerTarget);

    // 1. Base scene render
    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    // 2. Half-res GTAO calibrated for Sicilian limestone & baroque architecture
    this.gtaoPass = new GTAOPass(scene, camera, halfW, halfH);
    this.gtaoPass.updateGtaoMaterial({
      radius: 0.95,
      distanceExponent: 2.0,
      thickness: 0.72,
      distanceFallOff: 1.15,
      scale: 1.0,
      samples: 12,
    });
    this.gtaoPass.blendIntensity = 0.95;

    const origGtaoRender = this.gtaoPass.render.bind(this.gtaoPass);
    this.gtaoPass.render = (
      passRenderer: THREE.WebGLRenderer,
      writeBuffer: THREE.WebGLRenderTarget,
      readBuffer: THREE.WebGLRenderTarget,
      deltaTime: number,
      maskActive: boolean,
    ) => {
      const hidden = this.gtaoHiddenScratch;
      hidden.length = 0;

      for (const obj of this.excludedFromGtao) {
        if (obj.visible) {
          obj.visible = false;
          hidden.push(obj);
        }
      }

      this.scene.traverseVisible((obj) => {
        if (obj.visible && obj.userData?.excludeFromGtao === true) {
          obj.visible = false;
          hidden.push(obj);
        }
      });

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

    // 3. Selective HDR bloom (threshold > 1.42 so daylight sky/limestone stays crisp while lamps/windows/glints bloom)
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(halfW, halfH), 0.24, 0.45, 1.42);
    this.composer.addPass(this.bloomPass);

    // 4. Tone mapping + linear-to-sRGB output
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // 5. Post-tone-map SMAA edge anti-aliasing for balconies, poles, and wires
    this.smaaPass = new SMAAPass();
    this.composer.addPass(this.smaaPass);

    this.setSize(w, h, renderer.getPixelRatio());
    this.applyPreset('alto');
  }

  /** Replace the explicit list of objects hidden during GTAO depth/normal rendering. */
  setExcludedFromGtao(objects: THREE.Object3D[]): void {
    this.excludedFromGtao.clear();
    for (const obj of objects) {
      this.excludedFromGtao.add(obj);
    }
  }

  /** Add a single object to the explicit GTAO exclusion set. */
  addExcludedFromGtao(obj: THREE.Object3D): void {
    this.excludedFromGtao.add(obj);
  }

  /** Apply a quality preset with optional user feature overrides. */
  applyPreset(preset: PostFXPreset, overrides?: PostFXOverrides): void {
    this.currentPreset = preset;

    if (this.isSoftwareGl || !this.composer || !this.gtaoPass || !this.bloomPass || !this.smaaPass) {
      this.activeComposer = false;
      if (this.gtaoPass) this.gtaoPass.enabled = false;
      if (this.bloomPass) this.bloomPass.enabled = false;
      if (this.smaaPass) this.smaaPass.enabled = false;
      return;
    }

    const defaultAo = preset === 'ultra';
    const defaultBloom = preset !== 'performance';
    const defaultSmaa = preset !== 'performance';

    const aoOn = overrides?.ambientOcclusion ?? defaultAo;
    const bloomOn = overrides?.bloom ?? defaultBloom;
    const smaaOn = overrides?.antiAliasing ?? defaultSmaa;

    if (!aoOn && !bloomOn && !smaaOn) {
      this.activeComposer = false;
      this.gtaoPass.enabled = false;
      this.bloomPass.enabled = false;
      this.smaaPass.enabled = false;
      return;
    }

    this.activeComposer = true;
    this.gtaoPass.updateGtaoMaterial({ samples: preset === 'ultra' ? 12 : 8 });
    this.gtaoPass.enabled = aoOn;
    this.bloomPass.enabled = bloomOn;
    this.smaaPass.enabled = smaaOn;

    this.syncNightWeights();
  }

  /** Scale GTAO blend intensity and bloom strength smoothly across day/night transitions. */
  setNightWeight(nightWeight: number): void {
    this.nightWeight = THREE.MathUtils.clamp(nightWeight, 0, 1);
    this.syncNightWeights();
  }

  /** Resize composer buffers, full-res passes, and half-res GTAO/Bloom passes. */
  setSize(width: number, height: number, pixelRatio: number): void {
    if (!this.composer || !this.gtaoPass || !this.bloomPass) return;
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    const pr = Math.max(0.25, pixelRatio);

    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    const halfW = Math.max(1, Math.floor(w / 2));
    const halfH = Math.max(1, Math.floor(h / 2));
    this.gtaoPass.setSize(halfW, halfH);
    // Keep UnrealBloomPass at half resolution so 5-level Gaussian blur costs 4x less fill-rate
    this.bloomPass.setSize(halfW, halfH);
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
    };
  }

  /** Dispose all render targets, passes, and composer resources. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.gtaoPass?.dispose();
    this.bloomPass?.dispose();
    this.outputPass?.dispose();
    this.smaaPass?.dispose();
    this.renderPass?.dispose();
    this.composer?.dispose();
    this.composerTarget?.dispose();

    this.excludedFromGtao.clear();
    this.gtaoHiddenScratch.length = 0;
  }

  private syncNightWeights(): void {
    if (!this.gtaoPass || !this.bloomPass) return;
    this.gtaoPass.blendIntensity = THREE.MathUtils.lerp(0.95, 0.58, this.nightWeight);
    if (this.currentPreset === 'ultra') {
      this.bloomPass.strength = THREE.MathUtils.lerp(0.24, 0.38, this.nightWeight);
    } else if (this.currentPreset === 'alto') {
      this.bloomPass.strength = THREE.MathUtils.lerp(0.20, 0.34, this.nightWeight);
    }
  }
}
