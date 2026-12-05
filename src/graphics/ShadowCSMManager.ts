import * as THREE from 'three';
import { CSM } from 'three/addons/csm/CSM.js';

export type GraphicsQualityPreset = 'performance' | 'alto' | 'ultra';

export interface ShadowCSMManagerOptions {
  camera: THREE.Camera;
  scene: THREE.Scene;
  fallbackLight?: THREE.DirectionalLight;
  quality?: GraphicsQualityPreset;
  shadowsEnabled?: boolean;
  isSoftwareGl?: boolean;
  mediumShadowMapSize?: 1024 | 1536;
  onRebuild?: () => void;
}

type CompileHook = (
  shader: THREE.WebGLProgramParametersWithUniforms,
  renderer: THREE.WebGLRenderer,
) => void;

const FALLBACK_SHADOW_SIZE = 1024;
const FALLBACK_FRUSTUM_HALF = 70;
const FALLBACK_LIGHT_DISTANCE = 160;
const CSM_NORMAL_BIAS = 0.025;

const _sunDir = new THREE.Vector3();
const _lightForward = new THREE.Vector3();
const _lightOrient = new THREE.Matrix4();
const _lightOrientInv = new THREE.Matrix4();
const _focusLocal = new THREE.Vector3();
const _origin = new THREE.Vector3(0, 0, 0);
const _up = new THREE.Vector3(0, 1, 0);

function isCsmSupportedMaterial(mat: THREE.Material): boolean {
  const m = mat as THREE.Material & {
    isMeshStandardMaterial?: boolean;
    isMeshPhysicalMaterial?: boolean;
    isMeshLambertMaterial?: boolean;
    isMeshPhongMaterial?: boolean;
  };
  return Boolean(
    m.isMeshStandardMaterial ||
      m.isMeshPhysicalMaterial ||
      m.isMeshLambertMaterial ||
      m.isMeshPhongMaterial,
  );
}

/**
 * Manages Cascaded Shadow Maps (`alto` / `ultra`) with safe `onBeforeCompile`
 * chaining, or a texel-snapped single fallback `DirectionalLight` (`performance` /
 * shadows disabled / software WebGL).
 */
export class ShadowCSMManager {
  private readonly camera: THREE.Camera;
  private readonly scene: THREE.Scene;
  private readonly fallbackLight: THREE.DirectionalLight;
  private readonly isSoftwareGl: boolean;

  private quality: GraphicsQualityPreset;
  private shadowsEnabled: boolean;
  private mediumShadowMapSize: 1024 | 1536 = 1024;
  private onRebuildCallback: (() => void) | null = null;
  private csm: CSM | null = null;
  private readonly setupMaterials = new Set<THREE.Material>();

  constructor(options: ShadowCSMManagerOptions) {
    this.camera = options.camera;
    this.scene = options.scene;
    this.isSoftwareGl = options.isSoftwareGl ?? false;
    this.quality = options.quality ?? 'alto';
    this.shadowsEnabled = options.shadowsEnabled ?? !this.isSoftwareGl;
    this.mediumShadowMapSize = options.mediumShadowMapSize ?? 1024;
    this.onRebuildCallback = options.onRebuild ?? null;

    if (options.fallbackLight) {
      this.fallbackLight = options.fallbackLight;
    } else {
      this.fallbackLight = new THREE.DirectionalLight(0xfff8eb, 2.85);
    }
    this.configureFallbackLight();
    this.rebuildMode(this.scene);
  }

  private configureFallbackLight(): void {
    const light = this.fallbackLight;
    light.shadow.mapSize.set(FALLBACK_SHADOW_SIZE, FALLBACK_SHADOW_SIZE);
    const cam = light.shadow.camera;
    cam.left = -FALLBACK_FRUSTUM_HALF;
    cam.right = FALLBACK_FRUSTUM_HALF;
    cam.top = FALLBACK_FRUSTUM_HALF;
    cam.bottom = -FALLBACK_FRUSTUM_HALF;
    cam.near = 10;
    cam.far = 360;
    cam.updateProjectionMatrix();
    light.shadow.bias = -0.0006;
    light.shadow.normalBias = CSM_NORMAL_BIAS;
  }

  private attachFallbackLight(): void {
    if (this.fallbackLight.parent !== this.scene) {
      this.scene.add(this.fallbackLight);
    }
    if (this.fallbackLight.target.parent !== this.scene) {
      this.scene.add(this.fallbackLight.target);
    }
    this.fallbackLight.visible = true;
    this.fallbackLight.castShadow = this.shadowsEnabled && !this.isSoftwareGl;
  }

  private detachFallbackLight(): void {
    this.fallbackLight.castShadow = false;
    if (this.fallbackLight.target.parent) {
      this.fallbackLight.target.parent.remove(this.fallbackLight.target);
    }
    if (this.fallbackLight.parent) {
      this.fallbackLight.parent.remove(this.fallbackLight);
    }
  }

  private shouldUseCsm(): boolean {
    return (
      !this.isSoftwareGl &&
      this.shadowsEnabled &&
      (this.quality === 'alto' || this.quality === 'ultra')
    );
  }

  private createCSM(): void {
    const isUltra = this.quality === 'ultra';
    const cascades = isUltra ? 3 : 2;
    const maxFar = isUltra ? 400 : 280;
    const shadowMapSize = isUltra ? 2048 : this.mediumShadowMapSize;
    const lightMargin = isUltra ? 130 : 100;
    const shadowBias = isUltra ? -0.00035 : -0.0004;

    const csm = new CSM({
      camera: this.camera,
      parent: this.scene,
      cascades,
      maxFar,
      mode: 'custom',
      customSplitsCallback: (amount: number, _near: number, _far: number, target: number[]) => {
        if (amount === 2) {
          target.push(0.13, 1.0);
        } else if (amount === 3) {
          target.push(0.065, 0.28, 1.0);
        } else {
          for (let i = 1; i <= amount; i++) target.push(i / amount);
        }
      },
      shadowMapSize,
      lightMargin,
      shadowBias,
      lightNear: 1,
      lightFar: 650,
    });

    // CSM constructor initializes fade=false before updateFrustums(); enable and re-fit bounds.
    csm.fade = true;
    csm.updateFrustums();

    for (const light of csm.lights) {
      light.castShadow = true;
      light.shadow.normalBias = CSM_NORMAL_BIAS;
    }

    this.csm = csm;
  }

  private disposeCSM(): void {
    if (!this.csm) return;

    for (const light of this.csm.lights) {
      if (light.shadow.map) {
        light.shadow.map.dispose();
        light.shadow.map = null;
      }
      light.dispose();
    }

    this.csm.remove();
    this.csm.dispose();

    for (const mat of this.setupMaterials) {
      const preCompile = mat.userData.__preCsmOnBeforeCompile as
        | CompileHook
        | undefined;
      mat.onBeforeCompile = preCompile ?? (() => {});
      delete mat.userData.__preCsmOnBeforeCompile;

      const preCacheKey = mat.userData.__preCsmCacheKey as
        | (() => string)
        | undefined;
      if (preCacheKey) {
        mat.customProgramCacheKey = preCacheKey;
      } else {
        mat.customProgramCacheKey = THREE.Material.prototype.customProgramCacheKey;
      }
      delete mat.userData.__preCsmCacheKey;

      mat.needsUpdate = true;
    }

    this.setupMaterials.clear();
    this.csm = null;
  }

  private rebuildMode(sceneRoot?: THREE.Object3D): void {
    this.disposeCSM();

    if (this.shouldUseCsm()) {
      this.detachFallbackLight();
      this.createCSM();
      if (sceneRoot) {
        this.applyToObject(sceneRoot);
      }
      this.onRebuildCallback?.();
    } else {
      this.attachFallbackLight();
    }
  }

  /**
   * Registers a single shared or standalone material with the active CSM instance,
   * preserving any pre-existing `onBeforeCompile` hook (such as `FoliageWind`).
   */
  setupMaterial(mat: THREE.Material): void {
    if (!this.csm || !isCsmSupportedMaterial(mat) || this.setupMaterials.has(mat)) {
      return;
    }

    if (mat.userData.__preCsmOnBeforeCompile === undefined) {
      mat.userData.__preCsmOnBeforeCompile = mat.onBeforeCompile;
    }
    if (mat.userData.__preCsmCacheKey === undefined) {
      mat.userData.__preCsmCacheKey = mat.customProgramCacheKey;
    }

    this.csm.setupMaterial(mat);
    const csmCompile = mat.onBeforeCompile as CompileHook;
    const preCsmCompile = mat.userData.__preCsmOnBeforeCompile as
      | CompileHook
      | undefined;

    mat.onBeforeCompile = function (
      this: THREE.Material,
      shader: THREE.WebGLProgramParametersWithUniforms,
      renderer: THREE.WebGLRenderer,
    ) {
      csmCompile.call(this, shader, renderer);
      if (
        preCsmCompile &&
        preCsmCompile !== THREE.Material.prototype.onBeforeCompile
      ) {
        preCsmCompile.call(this, shader, renderer);
      }
    };

    const preCsmCacheKey = mat.userData.__preCsmCacheKey as
      | (() => string)
      | undefined;
    const csmTag = `csm-v1-${this.csm.cascades}`;
    mat.customProgramCacheKey = function (this: THREE.Material) {
      const base =
        preCsmCacheKey &&
        preCsmCacheKey !== THREE.Material.prototype.customProgramCacheKey
          ? preCsmCacheKey.call(this)
          : '';
      return base ? `${base}|${csmTag}` : csmTag;
    };

    mat.needsUpdate = true;
    this.setupMaterials.add(mat);
  }

  /**
   * Traverses a scene graph subtree and sets up CSM on every supported lit material.
   */
  applyToObject(root: THREE.Object3D): void {
    if (!this.csm) return;

    root.traverse((obj) => {
      const mesh = obj as THREE.Object3D & {
        isMesh?: boolean;
        material?: THREE.Material | THREE.Material[];
      };
      if (!mesh.isMesh || !mesh.material) return;

      if (Array.isArray(mesh.material)) {
        for (let i = 0; i < mesh.material.length; i++) {
          this.setupMaterial(mesh.material[i]);
        }
      } else {
        this.setupMaterial(mesh.material);
      }
    });
  }

  /**
   * Updates CSM cascade bounds & light properties, or snaps the fallback directional
   * light to its shadow texel grid when CSM is inactive.
   *
   * @param sunDir Direction pointing FROM ground TOWARD the sun/moon.
   */
  update(
    sunDir: THREE.Vector3,
    sunColor: THREE.Color,
    sunIntensity: number,
    focusX: number,
    focusY: number,
    focusZ: number,
  ): void {
    _sunDir.copy(sunDir);
    if (_sunDir.lengthSq() < 1e-6) {
      _sunDir.set(0.5, 0.8, 0.3);
    }
    _sunDir.normalize();

    if (this.csm) {
      this.csm.lightDirection.copy(_sunDir).negate().normalize();
      this.csm.lightIntensity = sunIntensity;
      for (const light of this.csm.lights) {
        light.color.copy(sunColor);
        light.intensity = sunIntensity;
        light.castShadow = this.shadowsEnabled && !this.isSoftwareGl;
      }
      this.csm.update();
      return;
    }

    const light = this.fallbackLight;
    light.color.copy(sunColor);
    light.intensity = sunIntensity;
    light.castShadow = this.shadowsEnabled && !this.isSoftwareGl;

    _lightForward.copy(_sunDir).negate();
    _lightOrient.lookAt(_origin, _lightForward, _up);
    _lightOrientInv.copy(_lightOrient).invert();

    const texelWorld = (FALLBACK_FRUSTUM_HALF * 2) / FALLBACK_SHADOW_SIZE;
    _focusLocal.set(focusX, focusY, focusZ).applyMatrix4(_lightOrientInv);
    _focusLocal.x = Math.round(_focusLocal.x / texelWorld) * texelWorld;
    _focusLocal.y = Math.round(_focusLocal.y / texelWorld) * texelWorld;
    _focusLocal.applyMatrix4(_lightOrient);

    light.target.position.copy(_focusLocal);
    light.position
      .copy(_focusLocal)
      .addScaledVector(_sunDir, FALLBACK_LIGHT_DISTANCE);
    light.target.updateMatrixWorld();
  }

  /**
   * Refreshes cascade frustum splits after camera FOV or aspect ratio changes.
   */
  onCameraProjectionChanged(): void {
    this.csm?.updateFrustums();
  }

  /**
   * Switches between quality presets (`performance`, `alto`, `ultra`) or toggles
   * shadows, cleanly disposing GPU shadow targets and re-binding scene materials.
   */
  setQuality(
    preset: GraphicsQualityPreset,
    shadowsEnabled: boolean,
    sceneRoot: THREE.Object3D,
  ): void {
    const nextUseCsm =
      !this.isSoftwareGl &&
      shadowsEnabled &&
      (preset === 'alto' || preset === 'ultra');
    const prevUseCsm = this.csm !== null;

    if (
      preset === this.quality &&
      shadowsEnabled === this.shadowsEnabled &&
      nextUseCsm === prevUseCsm
    ) {
      return;
    }

    this.quality = preset;
    this.shadowsEnabled = shadowsEnabled;
    this.rebuildMode(sceneRoot);
  }

  /** Granular shadow quality setter ('off' | 'low' | 'medium' | 'ultra'). */
  setShadowQuality(
    mode: 'off' | 'low' | 'medium' | 'ultra',
    sceneRoot: THREE.Object3D,
  ): void {
    if (mode === 'off') {
      this.setQuality('performance', false, sceneRoot);
    } else if (mode === 'low') {
      this.setQuality('performance', true, sceneRoot);
    } else if (mode === 'medium') {
      this.setQuality('alto', true, sceneRoot);
    } else {
      this.setQuality('ultra', true, sceneRoot);
    }
  }

  /** Adjusts the cascade shadow map resolution used for the `alto` preset. */
  setMediumShadowMapSize(size: 1024 | 1536, sceneRoot: THREE.Object3D): void {
    if (this.mediumShadowMapSize === size) return;
    this.mediumShadowMapSize = size;
    if (this.csm !== null && this.quality === 'alto') {
      this.rebuildMode(sceneRoot);
    }
  }

  /** Rebuilds active shadow resources and material hooks after a WebGL context restore. */
  onContextRestored(sceneRoot: THREE.Object3D): void {
    this.rebuildMode(sceneRoot);
  }

  getCascadeCount(): number {
    return this.csm ? this.csm.cascades : 0;
  }

  isCsmActive(): boolean {
    return this.csm !== null;
  }

  getQuality(): GraphicsQualityPreset {
    return this.quality;
  }

  getFallbackLight(): THREE.DirectionalLight {
    return this.fallbackLight;
  }

  dispose(): void {
    this.disposeCSM();
    this.detachFallbackLight();
    if (this.fallbackLight.shadow.map) {
      this.fallbackLight.shadow.map.dispose();
      this.fallbackLight.shadow.map = null;
    }
    this.fallbackLight.dispose();
  }
}
