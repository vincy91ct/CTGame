import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import type { SeaLightingParams } from '../world/IonianSea';
import type { WeatherKind } from '../world/CataniaEnvironmentData';
import { clamp, damp, lerp } from '../utils';

export type TimeOfDayPreset = 'alba' | 'mattina' | 'pomeriggio' | 'tramonto' | 'notte';

export interface AtmosphereWeatherInput {
  weatherKind: WeatherKind;
  cloudCover: number;
  rainIntensity?: number;
  lightningFlash?: number;
  immediate?: boolean;
}

export interface AtmosphereCityMaterials {
  asphaltMat?: THREE.MeshStandardMaterial | null;
  lampMats?: THREE.MeshStandardMaterial[];
  facadeMats?: THREE.MeshStandardMaterial[];
  lampPoolMat?: THREE.MeshBasicMaterial | null;
  wetReflectionsEnabled?: boolean;
}

export interface AtmosphereSeaLighting extends SeaLightingParams {
  fogDensity: number;
}

export interface AtmosphereState {
  preset: TimeOfDayPreset;
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fogColor: THREE.Color;
  fogDensity: number;
  exposure: number;
  envIntensity: number;
  dayFactor: number;
  twilightFactor: number;
  nightFactor: number;
  lampEmissive: number;
  windowEmissive: number;
}

interface PresetConfig {
  sunDir: THREE.Vector3;
  turbidity: number;
  rayleigh: number;
  mieCoefficient: number;
  mieDirectionalG: number;
  exposure: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fogColor: THREE.Color;
  fogDensity: number;
  lampEmissive: number;
  windowEmissive: number;
  envIntensity: number;
  dayFactor: number;
  twilightFactor: number;
  nightFactor: number;
  skyNightWeight: number;
}

const PRESETS: Record<TimeOfDayPreset, PresetConfig> = {
  alba: {
    sunDir: new THREE.Vector3(0.92, 0.20, 0.34).normalize(),
    turbidity: 3.6,
    rayleigh: 1.9,
    mieCoefficient: 0.0046,
    mieDirectionalG: 0.76,
    exposure: 1.0,
    sunColor: new THREE.Color(0xffb478),
    sunIntensity: 1.95,
    hemiSky: new THREE.Color(0xb896b8),
    hemiGround: new THREE.Color(0x52423a),
    hemiIntensity: 0.50,
    fogColor: new THREE.Color(0xdba48c),
    fogDensity: 0.00036,
    lampEmissive: 0.65,
    windowEmissive: 0.45,
    envIntensity: 0.48,
    dayFactor: 0.35,
    twilightFactor: 0.92,
    nightFactor: 0.12,
    skyNightWeight: 0.0,
  },
  mattina: {
    sunDir: new THREE.Vector3(0.62, 0.72, 0.32).normalize(),
    turbidity: 1.4,
    rayleigh: 0.90,
    mieCoefficient: 0.0014,
    mieDirectionalG: 0.62,
    exposure: 0.96,
    sunColor: new THREE.Color(0xfff6e5),
    sunIntensity: 2.35,
    hemiSky: new THREE.Color(0x8ec4fa),
    hemiGround: new THREE.Color(0x706352),
    hemiIntensity: 0.52,
    fogColor: new THREE.Color(0xbcd8f2),
    fogDensity: 0.00018,
    lampEmissive: 0.0,
    windowEmissive: 0.0,
    envIntensity: 0.48,
    dayFactor: 1.0,
    twilightFactor: 0.0,
    nightFactor: 0.0,
    skyNightWeight: 0.0,
  },
  pomeriggio: {
    sunDir: new THREE.Vector3(-0.68, 0.52, 0.52).normalize(),
    turbidity: 2.2,
    rayleigh: 1.25,
    mieCoefficient: 0.0022,
    mieDirectionalG: 0.68,
    exposure: 0.96,
    sunColor: new THREE.Color(0xffe0ad),
    sunIntensity: 2.15,
    hemiSky: new THREE.Color(0xa6c8ef),
    hemiGround: new THREE.Color(0x7c644c),
    hemiIntensity: 0.50,
    fogColor: new THREE.Color(0xe6d2b5),
    fogDensity: 0.00030,
    lampEmissive: 0.1,
    windowEmissive: 0.05,
    envIntensity: 0.45,
    dayFactor: 0.85,
    twilightFactor: 0.15,
    nightFactor: 0.0,
    skyNightWeight: 0.0,
  },
  tramonto: {
    sunDir: new THREE.Vector3(-0.92, 0.16, -0.35).normalize(),
    turbidity: 4.5,
    rayleigh: 2.2,
    mieCoefficient: 0.0055,
    mieDirectionalG: 0.78,
    exposure: 1.02,
    sunColor: new THREE.Color(0xff9248),
    sunIntensity: 2.05,
    hemiSky: new THREE.Color(0xd28264),
    hemiGround: new THREE.Color(0x4a3634),
    hemiIntensity: 0.48,
    fogColor: new THREE.Color(0xd1825a),
    fogDensity: 0.00042,
    lampEmissive: 0.7,
    windowEmissive: 0.7,
    envIntensity: 0.50,
    dayFactor: 0.25,
    twilightFactor: 1.0,
    nightFactor: 0.15,
    skyNightWeight: 0.0,
  },
  notte: {
    sunDir: new THREE.Vector3(0.42, 0.62, -0.66).normalize(),
    turbidity: 1.6,
    rayleigh: 0.65,
    mieCoefficient: 0.003,
    mieDirectionalG: 0.76,
    exposure: 1.16,
    sunColor: new THREE.Color(0x94b8ed),
    sunIntensity: 0.62,
    hemiSky: new THREE.Color(0x1f335a),
    hemiGround: new THREE.Color(0x171b24),
    hemiIntensity: 0.38,
    fogColor: new THREE.Color(0x0c1526),
    fogDensity: 0.00048,
    lampEmissive: 2.6,
    windowEmissive: 1.68,
    envIntensity: 0.44,
    dayFactor: 0.0,
    twilightFactor: 0.0,
    nightFactor: 1.0,
    skyNightWeight: 1.0,
  },
};

const NIGHT_SKY_HEX = 0x0e182a;
const IBL_THRESHOLD = 0.04;
const PRESET_DAMP_LAMBDA = 3.2;

const _skySunVec = new THREE.Vector3();
const _nightColor = new THREE.Color(NIGHT_SKY_HEX);
const _overcastFogDay = new THREE.Color(0x8793a1);
const _overcastFogNight = new THREE.Color(0x1b2434);
const _stormFogDay = new THREE.Color(0x4c5664);
const _stormFogNight = new THREE.Color(0x121824);
const _mistFogDay = new THREE.Color(0xb8c3cf);
const _mistFogNight = new THREE.Color(0x1f2b3d);
const _overcastHemiDay = new THREE.Color(0x8fa0b2);
const _overcastHemiNight = new THREE.Color(0x283650);
const _stormHemiDay = new THREE.Color(0x5b6778);
const _stormHemiNight = new THREE.Color(0x1b2538);
const _tmpWeatherCol = new THREE.Color();
const _effFogColor = new THREE.Color();
const _effHemiSky = new THREE.Color();
const _effHemiGround = new THREE.Color();
const _effSunColor = new THREE.Color();

const ENV_DOME_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const ENV_DOME_FRAG = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform float uSunWeight;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float e = d.y;
  vec3 col = e >= 0.0
    ? mix(uHorizon, uZenith, pow(clamp(e, 0.0, 1.0), 0.58))
    : mix(uHorizon, uGround, clamp(-e * 3.5, 0.0, 1.0));
  float s = max(0.0, dot(d, normalize(uSunDir)));
  col += uSunCol * (pow(s, 8.0) * 0.25 + pow(s, 48.0) * 0.45) * uSunWeight;
  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * Physically based Catania atmosphere & dynamic PMREM IBL controller built around
 * Three.js `Sky` (Preetham scattering), `FogExp2`, and 4 smoothly interpolable
 * Sicilian time-of-day presets (`mattina`, `pomeriggio`, `tramonto`, `notte`).
 */
export class AtmosphereManager {
  private readonly isSoftwareGl: boolean;
  private readonly sky: Sky;

  private readonly envScene: THREE.Scene;
  private readonly envDome: THREE.Mesh;
  private readonly envDomeMat: THREE.ShaderMaterial;
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;

  private iblEnabled = true;
  private iblStaticOnly = false;
  private forceIblRefresh = true;
  private rendererConfigured = false;
  private elapsed = 0;

  private targetPreset: TimeOfDayPreset = 'mattina';

  // Interpolated scalar state
  private curTurbidity = PRESETS.mattina.turbidity;
  private curRayleigh = PRESETS.mattina.rayleigh;
  private curMieCoeff = PRESETS.mattina.mieCoefficient;
  private curMieG = PRESETS.mattina.mieDirectionalG;
  private curSkyNightWeight = PRESETS.mattina.skyNightWeight;

  // Interpolated weather state
  private curCloudCover = 0.22;
  private curRain = 0;
  private curStorm = 0;
  private curFogBoost = 0;

  // Last IBL snapshot for thresholded regeneration
  private lastIblSunDir = new THREE.Vector3(99, 99, 99);
  private lastIblTurbidity = -1;
  private lastIblNightWeight = -1;
  private lastIblCloud = -1;
  private lastIblStorm = -1;
  private lastIblUpdateTime = -999;
  private lastAppliedLampVal = -1;
  private lastAppliedWinVal = -1;

  readonly currentState: AtmosphereState;
  readonly seaLighting: AtmosphereSeaLighting;
  readonly effectiveSunColor = new THREE.Color(0xfff6e5);
  effectiveSunIntensity = PRESETS.mattina.sunIntensity;

  constructor(isSoftwareGl = false) {
    this.isSoftwareGl = isSoftwareGl;

    const init = PRESETS.mattina;
    this.currentState = {
      preset: 'mattina',
      sunDir: init.sunDir.clone(),
      sunColor: init.sunColor.clone(),
      sunIntensity: init.sunIntensity,
      hemiSky: init.hemiSky.clone(),
      hemiGround: init.hemiGround.clone(),
      hemiIntensity: init.hemiIntensity,
      fogColor: init.fogColor.clone(),
      fogDensity: init.fogDensity,
      exposure: init.exposure,
      envIntensity: init.envIntensity,
      dayFactor: init.dayFactor,
      twilightFactor: init.twilightFactor,
      nightFactor: init.nightFactor,
      lampEmissive: init.lampEmissive,
      windowEmissive: init.windowEmissive,
    };

    this.seaLighting = {
      sunDir: this.currentState.sunDir.clone(),
      sunColor: init.sunColor.clone(),
      sunIntensity: init.sunIntensity,
      moonDir: PRESETS.notte.sunDir.clone(),
      moonColor: PRESETS.notte.sunColor.clone(),
      moonIntensity: 0,
      skyHorizon: init.fogColor.clone(),
      skyZenith: init.hemiSky.clone(),
      fogColor: init.fogColor.clone(),
      fogNear: 360,
      fogFar: 4600,
      fogDensity: init.fogDensity,
      dayFactor: init.dayFactor,
    };

    // Main Sky dome: soft-compress Preetham HDR sky radiance so offscreen HalfFloat EffectComposer
    // preserves rich Mediterranean blue gradients without triggering full-sky UnrealBloom haze.
    this.sky = new Sky();
    this.sky.scale.setScalar(5600);
    this.sky.material.depthWrite = false;
    this.sky.frustumCulled = false;
    this.sky.userData.excludeFromGtao = true;
    this.sky.material.fragmentShader = this.sky.material.fragmentShader.replace(
      'gl_FragColor = vec4( texColor, 1.0 );',
      'texColor = texColor / ( vec3( 1.0 ) + texColor * 0.78 );\n\t\t\tgl_FragColor = vec4( texColor, 1.0 );',
    );
    this.sky.material.needsUpdate = true;
    const skyUniforms = this.sky.material.uniforms;
    skyUniforms.showSunDisc.value = 0;
    skyUniforms.cloudCoverage.value = 0.22;
    skyUniforms.cloudDensity.value = 0.36;
    skyUniforms.cloudElevation.value = 0.55;
    this.applySkyUniforms(this.sky, init.sunDir, init.turbidity, init.rayleigh, init.mieCoefficient, init.mieDirectionalG);

    // Offscreen PMREM scene: calibrated HDR-bounded gradient dome (prevents Preetham Sky raw-radiance blowout)
    this.envScene = new THREE.Scene();
    this.envScene.background = new THREE.Color(init.fogColor);

    this.envDomeMat = new THREE.ShaderMaterial({
      uniforms: {
        uZenith: { value: init.hemiSky.clone() },
        uHorizon: { value: init.fogColor.clone() },
        uGround: { value: init.hemiGround.clone() },
        uSunDir: { value: init.sunDir.clone() },
        uSunCol: { value: init.sunColor.clone() },
        uSunWeight: { value: 1.0 },
      },
      vertexShader: ENV_DOME_VERT,
      fragmentShader: ENV_DOME_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.envDome = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), this.envDomeMat);
    this.envScene.add(this.envDome);
  }

  /**
   * Configures renderer color space, ACES Filmic tone mapping, and shadow map mode.
   */
  configureRenderer(renderer: THREE.WebGLRenderer): void {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    this.rendererConfigured = true;
  }

  /**
   * Switches the target Catania time-of-day preset.
   */
  setPreset(preset: TimeOfDayPreset, immediate = false): void {
    this.targetPreset = preset;
    this.currentState.preset = preset;
    if (immediate) {
      this.snapToPreset(preset);
      this.forceIblRefresh = true;
    }
  }

  getPreset(): TimeOfDayPreset {
    return this.targetPreset;
  }

  getSkyMesh(): Sky {
    return this.sky;
  }

  setIblEnabled(enabled: boolean, scene?: THREE.Scene): void {
    if (this.iblEnabled === enabled) return;
    this.iblEnabled = enabled;
    if (!enabled) {
      if (scene) {
        scene.environment = null;
      }
    } else {
      this.forceIblRefresh = true;
      if (scene && this.envTarget) {
        scene.environment = this.envTarget.texture;
      }
    }
  }

  /** Configure IBL mode ('off' | 'static' | 'dynamic'); 'static' bakes once without periodic PMREM refreshes. */
  setIblMode(mode: 'off' | 'static' | 'dynamic', scene?: THREE.Scene): void {
    this.iblStaticOnly = mode === 'static';
    this.setIblEnabled(mode !== 'off', scene);
  }

  /** Rebuild PMREM generator and environment target cleanly after WebGL context loss/restore. */
  onContextRestored(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
    if (this.envTarget) {
      this.envTarget.dispose();
      this.envTarget = null;
    }
    if (this.pmremGenerator) {
      this.pmremGenerator.dispose();
      this.pmremGenerator = null;
    }
    this.rendererConfigured = false;
    this.configureRenderer(renderer);
    if (this.iblEnabled && !this.isSoftwareGl) {
      this.forceIblRefresh = true;
      scene.environment = null;
    }
  }

  /**
   * Advances preset interpolation, updates Sky, FogExp2, renderer exposure,
   * hemisphere fill, dynamic PMREM IBL, sea lighting, and city materials.
   */
  update(
    dt: number,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    hemiLight?: THREE.HemisphereLight,
    cityMaterials?: AtmosphereCityMaterials,
    weather?: AtmosphereWeatherInput,
  ): void {
    if (!this.rendererConfigured) {
      this.configureRenderer(renderer);
    }

    const clampedDt = Math.min(Math.max(dt, 0), 0.1);
    this.elapsed += clampedDt;

    const target = PRESETS[this.targetPreset];
    const alpha = weather?.immediate
      ? 1
      : clampedDt > 0
        ? damp(PRESET_DAMP_LAMBDA, clampedDt)
        : 0;

    // Interpolate directional sun/moon key & sky scattering parameters
    if (alpha > 0) {
      this.currentState.sunDir.lerp(target.sunDir, alpha).normalize();
      this.currentState.sunColor.lerp(target.sunColor, alpha);
      this.currentState.sunIntensity = lerp(
        this.currentState.sunIntensity,
        target.sunIntensity,
        alpha,
      );
      this.currentState.hemiSky.lerp(target.hemiSky, alpha);
      this.currentState.hemiGround.lerp(target.hemiGround, alpha);
      this.currentState.hemiIntensity = lerp(
        this.currentState.hemiIntensity,
        target.hemiIntensity,
        alpha,
      );
      this.currentState.fogColor.lerp(target.fogColor, alpha);
      this.currentState.fogDensity = lerp(
        this.currentState.fogDensity,
        target.fogDensity,
        alpha,
      );
      this.currentState.exposure = lerp(
        this.currentState.exposure,
        target.exposure,
        alpha,
      );
      this.currentState.envIntensity = lerp(
        this.currentState.envIntensity,
        target.envIntensity,
        alpha,
      );
      this.currentState.dayFactor = lerp(
        this.currentState.dayFactor,
        target.dayFactor,
        alpha,
      );
      this.currentState.twilightFactor = lerp(
        this.currentState.twilightFactor,
        target.twilightFactor,
        alpha,
      );
      this.currentState.nightFactor = lerp(
        this.currentState.nightFactor,
        target.nightFactor,
        alpha,
      );
      this.currentState.lampEmissive = lerp(
        this.currentState.lampEmissive,
        target.lampEmissive,
        alpha,
      );
      this.currentState.windowEmissive = lerp(
        this.currentState.windowEmissive,
        target.windowEmissive,
        alpha,
      );

      this.curTurbidity = lerp(this.curTurbidity, target.turbidity, alpha);
      this.curRayleigh = lerp(this.curRayleigh, target.rayleigh, alpha);
      this.curMieCoeff = lerp(this.curMieCoeff, target.mieCoefficient, alpha);
      this.curMieG = lerp(this.curMieG, target.mieDirectionalG, alpha);
      this.curSkyNightWeight = lerp(
        this.curSkyNightWeight,
        target.skyNightWeight,
        alpha,
      );
    }

    // Interpolate meteorological modulation (clouds, fog, rain, storm, lightning)
    let flashPulse = 0;
    if (weather) {
      const wk = weather.weatherKind;
      const targetCloud = clamp(weather.cloudCover, 0, 1);
      const targetRain =
        weather.rainIntensity !== undefined
          ? clamp(weather.rainIntensity, 0, 1)
          : wk === 'storm'
            ? 1.0
            : wk === 'rain'
              ? 0.72
              : wk === 'drizzle'
                ? 0.36
                : 0;
      const targetStorm = wk === 'storm' ? 1.0 : wk === 'rain' ? 0.35 : 0;
      const targetFog =
        wk === 'fog'
          ? 1.0
          : wk === 'storm'
            ? 0.62
            : wk === 'rain'
              ? 0.42
              : wk === 'drizzle'
                ? 0.22
                : wk === 'overcast'
                  ? 0.16
                  : 0;

      const wkAlpha = weather.immediate
        ? 1
        : clampedDt > 0
          ? damp(2.6, clampedDt)
          : 0;
      if (wkAlpha > 0) {
        this.curCloudCover = lerp(this.curCloudCover, targetCloud, wkAlpha);
        this.curRain = lerp(this.curRain, targetRain, wkAlpha);
        this.curStorm = lerp(this.curStorm, targetStorm, wkAlpha);
        this.curFogBoost = lerp(this.curFogBoost, targetFog, wkAlpha);
      }
      flashPulse = clamp(weather.lightningFlash ?? 0, 0, 1);
    }

    const nightWeight = clamp(this.curSkyNightWeight, 0, 1);
    const dayWeight = 1 - nightWeight;
    const dayLum = clamp(this.currentState.dayFactor + this.currentState.twilightFactor * 0.35, 0, 1);

    // Dip the Preetham sun below the horizon as nightWeight approaches 1 so the sky
    // fades smoothly before skyMesh.visible flips off at dayWeight <= 0.03.
    _skySunVec.copy(this.currentState.sunDir);
    if (nightWeight > 0.001) {
      _skySunVec.y = lerp(_skySunVec.y, -0.08, smoothstep01(nightWeight));
      _skySunVec.normalize();
    }

    // Weather-modulated fog color & density
    _effFogColor.copy(this.currentState.fogColor);
    const overcastWeight = clamp(this.curCloudCover * 0.78, 0, 0.82);
    if (overcastWeight > 0.02) {
      _tmpWeatherCol.copy(_overcastFogNight).lerp(_overcastFogDay, dayLum);
      _effFogColor.lerp(_tmpWeatherCol, overcastWeight * 0.72);
    }
    if (this.curFogBoost > 0.02) {
      _tmpWeatherCol.copy(_mistFogNight).lerp(_mistFogDay, dayLum);
      _effFogColor.lerp(_tmpWeatherCol, clamp(this.curFogBoost * 0.65, 0, 0.75));
    }
    if (this.curStorm > 0.02) {
      _tmpWeatherCol.copy(_stormFogNight).lerp(_stormFogDay, dayLum);
      _effFogColor.lerp(_tmpWeatherCol, this.curStorm * 0.68);
    }
    if (flashPulse > 0.01) {
      _effFogColor.r = Math.min(1, _effFogColor.r + flashPulse * 0.24);
      _effFogColor.g = Math.min(1, _effFogColor.g + flashPulse * 0.28);
      _effFogColor.b = Math.min(1, _effFogColor.b + flashPulse * 0.38);
    }

    const effFogDensity =
      this.currentState.fogDensity +
      this.curFogBoost * 0.00215 +
      this.curRain * 0.00055 +
      this.curStorm * 0.00045;

    // Weather-modulated sun & hemisphere lighting (stored back on currentState for CSM consumers)
    const cloudAtten = 1 - this.curCloudCover * 0.42 - this.curStorm * 0.26 - this.curFogBoost * 0.18;
    const effSunScale = clamp(lerp(1.0, cloudAtten, dayWeight), 0.28, 1.0);
    _effSunColor.copy(this.currentState.sunColor);
    if (overcastWeight > 0.05) {
      _tmpWeatherCol.setRGB(0.86, 0.90, 0.96);
      _effSunColor.lerp(_tmpWeatherCol, overcastWeight * 0.45 * dayWeight);
    }
    const effSunIntensity = this.currentState.sunIntensity * effSunScale + flashPulse * 2.4;

    _effHemiSky.copy(this.currentState.hemiSky);
    _effHemiGround.copy(this.currentState.hemiGround);
    if (overcastWeight > 0.02) {
      _tmpWeatherCol.copy(_overcastHemiNight).lerp(_overcastHemiDay, dayLum);
      _effHemiSky.lerp(_tmpWeatherCol, overcastWeight * 0.65);
    }
    if (this.curStorm > 0.02) {
      _tmpWeatherCol.copy(_stormHemiNight).lerp(_stormHemiDay, dayLum);
      _effHemiSky.lerp(_tmpWeatherCol, this.curStorm * 0.58);
    }
    const effHemiIntensity =
      this.currentState.hemiIntensity * (1 - this.curStorm * 0.16 + this.curFogBoost * 0.08) +
      flashPulse * 0.72;

    const effExposure =
      this.currentState.exposure * (1 - this.curStorm * 0.08 * dayWeight) +
      flashPulse * 0.14;

    // Update main Sky dome (Preetham scattering + dynamic weather clouds)
    this.sky.position.set(camera.position.x, 0, camera.position.z);
    const skyOpacityVisible = dayWeight > 0.03 && this.curFogBoost < 0.92;
    this.sky.visible = skyOpacityVisible;
    if (this.sky.visible) {
      const effTurbidity = clamp(
        this.curTurbidity + this.curCloudCover * 3.2 + this.curFogBoost * 4.5 + this.curStorm * 3.8,
        1.0,
        14.0,
      );
      const effRayleigh = clamp(
        this.curRayleigh * (1 - this.curCloudCover * 0.45 - this.curStorm * 0.32),
        0.18,
        3.5,
      );
      const effMie = clamp(
        this.curMieCoeff + this.curFogBoost * 0.012 + this.curCloudCover * 0.004,
        0.001,
        0.03,
      );
      this.applySkyUniforms(
        this.sky,
        _skySunVec,
        effTurbidity,
        effRayleigh,
        effMie,
        this.curMieG,
      );
      const su = this.sky.material.uniforms;
      su.cloudCoverage.value = lerp(0.05, 0.96, this.curCloudCover);
      su.cloudDensity.value = lerp(0.18, 0.95, clamp(this.curCloudCover * 0.78 + this.curStorm * 0.42, 0, 1));
      su.time.value = this.elapsed;
    }

    // Scene background & FogExp2
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(_effFogColor);
      if (nightWeight > 0.85 && this.curFogBoost < 0.2) {
        scene.background.lerp(_nightColor, (nightWeight - 0.85) / 0.15);
      }
    } else {
      scene.background = _effFogColor.clone();
    }

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(_effFogColor);
      scene.fog.density = effFogDensity;
    } else {
      scene.fog = new THREE.FogExp2(
        _effFogColor.getHex(),
        effFogDensity,
      );
    }

    // Renderer tone-mapping exposure
    renderer.toneMappingExposure = effExposure;

    // Hemisphere fill light
    if (hemiLight) {
      hemiLight.color.copy(_effHemiSky);
      hemiLight.groundColor.copy(_effHemiGround);
      hemiLight.intensity = effHemiIntensity;
    }

    // Dynamic PMREM IBL
    this.updateIbl(renderer, scene, _skySunVec, nightWeight, dayWeight, _effHemiSky, _effFogColor, _effHemiGround, _effSunColor);

    // Expose effective sun & fog on currentState for CSM / lighting consumers (without corrupting base preset interpolation next frame: expose effective copies on seaLighting & helper getters)
    this.effectiveSunColor.copy(_effSunColor);
    this.effectiveSunIntensity = effSunIntensity;

    // Expose seaLighting (compatible with IonianSea + fogDensity)
    this.seaLighting.sunDir.copy(this.currentState.sunDir);
    this.seaLighting.sunColor.copy(_effSunColor);
    this.seaLighting.sunIntensity =
      (this.currentState.dayFactor + this.currentState.twilightFactor * 0.45) * effSunScale;
    this.seaLighting.moonDir.copy(PRESETS.notte.sunDir);
    this.seaLighting.moonColor.copy(PRESETS.notte.sunColor);
    this.seaLighting.moonIntensity = this.currentState.nightFactor * 0.95 * (1 - this.curCloudCover * 0.55);
    this.seaLighting.skyHorizon.copy(_effFogColor).lerp(_effHemiSky, 0.22);
    this.seaLighting.skyZenith.copy(_effHemiSky).multiplyScalar(lerp(0.85, 0.52, this.currentState.dayFactor));
    this.seaLighting.fogColor.copy(_effFogColor);
    this.seaLighting.fogDensity = effFogDensity;
    this.seaLighting.fogNear = lerp(420, 120, clamp(this.curFogBoost + this.currentState.twilightFactor * 0.3, 0, 1));
    this.seaLighting.fogFar = clamp(2.2 / Math.max(effFogDensity, 1e-5), 650, 6200);
    this.seaLighting.dayFactor = this.currentState.dayFactor;

    // City material responses
    if (cityMaterials) {
      this.updateCityMaterials(cityMaterials);
    }
  }

  private snapToPreset(preset: TimeOfDayPreset): void {
    const p = PRESETS[preset];
    this.currentState.preset = preset;
    this.currentState.sunDir.copy(p.sunDir);
    this.currentState.sunColor.copy(p.sunColor);
    this.currentState.sunIntensity = p.sunIntensity;
    this.currentState.hemiSky.copy(p.hemiSky);
    this.currentState.hemiGround.copy(p.hemiGround);
    this.currentState.hemiIntensity = p.hemiIntensity;
    this.currentState.fogColor.copy(p.fogColor);
    this.currentState.fogDensity = p.fogDensity;
    this.currentState.exposure = p.exposure;
    this.currentState.envIntensity = p.envIntensity;
    this.currentState.dayFactor = p.dayFactor;
    this.currentState.twilightFactor = p.twilightFactor;
    this.currentState.nightFactor = p.nightFactor;
    this.currentState.lampEmissive = p.lampEmissive;
    this.currentState.windowEmissive = p.windowEmissive;

    this.curTurbidity = p.turbidity;
    this.curRayleigh = p.rayleigh;
    this.curMieCoeff = p.mieCoefficient;
    this.curMieG = p.mieDirectionalG;
    this.curSkyNightWeight = p.skyNightWeight;
  }

  private applySkyUniforms(
    sky: Sky,
    sunDir: THREE.Vector3,
    turbidity: number,
    rayleigh: number,
    mieCoeff: number,
    mieG: number,
  ): void {
    const u = sky.material.uniforms;
    (u.sunPosition.value as THREE.Vector3).copy(sunDir);
    u.turbidity.value = turbidity;
    u.rayleigh.value = rayleigh;
    u.mieCoefficient.value = mieCoeff;
    u.mieDirectionalG.value = mieG;
  }

  private updateIbl(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    skySunDir: THREE.Vector3,
    nightWeight: number,
    dayWeight: number,
    hemiSky: THREE.Color,
    fogCol: THREE.Color,
    hemiGround: THREE.Color,
    sunCol: THREE.Color,
  ): void {
    if (this.isSoftwareGl || !this.iblEnabled) return;

    if (!this.pmremGenerator) {
      this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    }

    const sunDelta = skySunDir.distanceTo(this.lastIblSunDir);
    const turbDelta = Math.abs(this.curTurbidity - this.lastIblTurbidity);
    const nightDelta = Math.abs(nightWeight - this.lastIblNightWeight);
    const cloudDelta = Math.abs(this.curCloudCover - this.lastIblCloud);
    const stormDelta = Math.abs(this.curStorm - this.lastIblStorm);

    const cooledDown = !this.iblStaticOnly && (this.elapsed - this.lastIblUpdateTime) >= 2.5;
    const needsRefresh =
      this.forceIblRefresh ||
      this.envTarget === null ||
      (cooledDown && (
        sunDelta > Math.max(IBL_THRESHOLD, 0.12) ||
        turbDelta > Math.max(IBL_THRESHOLD, 0.18) ||
        nightDelta > Math.max(IBL_THRESHOLD, 0.12) ||
        cloudDelta > 0.18 ||
        stormDelta > 0.18
      ));

    if (needsRefresh) {
      const u = this.envDomeMat.uniforms;
      (u.uZenith.value as THREE.Color).copy(hemiSky).multiplyScalar(lerp(0.65, 0.85, dayWeight));
      (u.uHorizon.value as THREE.Color).copy(fogCol).multiplyScalar(lerp(0.75, 0.72, dayWeight));
      (u.uGround.value as THREE.Color).copy(hemiGround).multiplyScalar(0.65);
      (u.uSunDir.value as THREE.Vector3).copy(skySunDir);
      (u.uSunCol.value as THREE.Color).copy(sunCol);
      u.uSunWeight.value = dayWeight * (1 - this.curCloudCover * 0.65);

      if (this.envScene.background instanceof THREE.Color) {
        this.envScene.background.copy(u.uHorizon.value as THREE.Color);
      }

      const prevTarget = this.envTarget;
      this.envTarget = this.pmremGenerator.fromScene(this.envScene, 0.04);
      if (prevTarget) {
        prevTarget.dispose();
      }

      this.lastIblSunDir.copy(skySunDir);
      this.lastIblTurbidity = this.curTurbidity;
      this.lastIblNightWeight = nightWeight;
      this.lastIblCloud = this.curCloudCover;
      this.lastIblStorm = this.curStorm;
      this.lastIblUpdateTime = this.elapsed;
      this.forceIblRefresh = false;
    }

    if (this.envTarget) {
      scene.environment = this.envTarget.texture;
      scene.environmentIntensity = this.currentState.envIntensity * (1 - this.curStorm * 0.22);
    }
  }

  private updateCityMaterials(cityMaterials: AtmosphereCityMaterials): void {
    const duskOrNight = clamp(
      this.currentState.nightFactor + this.currentState.twilightFactor * 0.45,
      0,
      1,
    );
    const rainWetness = clamp(this.curRain, 0, 1);

    if (cityMaterials.asphaltMat) {
      if (cityMaterials.wetReflectionsEnabled !== false) {
        const dryRough = lerp(0.84, 0.56, duskOrNight);
        const dryEnv = lerp(0.5, 1.1, duskOrNight);
        cityMaterials.asphaltMat.roughness = lerp(dryRough, 0.24, rainWetness);
        cityMaterials.asphaltMat.envMapIntensity = lerp(dryEnv, 1.48, rainWetness);
      } else {
        cityMaterials.asphaltMat.roughness = lerp(0.92, 0.58, rainWetness);
        cityMaterials.asphaltMat.envMapIntensity = 0.35;
      }
    }

    const stormLampBoost = this.curStorm * 0.65 + this.curRain * 0.3;
    if (cityMaterials.lampMats) {
      const lampVal = Math.max(this.currentState.lampEmissive, stormLampBoost);
      if (Math.abs(lampVal - this.lastAppliedLampVal) > 0.002) {
        this.lastAppliedLampVal = lampVal;
        for (let i = 0; i < cityMaterials.lampMats.length; i++) {
          cityMaterials.lampMats[i].emissiveIntensity = lampVal;
        }
      }
    }

    if (cityMaterials.facadeMats) {
      const winVal = Math.max(this.currentState.windowEmissive, this.curStorm * 0.45);
      if (Math.abs(winVal - this.lastAppliedWinVal) > 0.002) {
        this.lastAppliedWinVal = winVal;
        for (let i = 0; i < cityMaterials.facadeMats.length; i++) {
          cityMaterials.facadeMats[i].emissiveIntensity = winVal;
        }
      }
    }

    if (cityMaterials.lampPoolMat) {
      cityMaterials.lampPoolMat.opacity = clamp(
        this.currentState.nightFactor * 0.60 +
          this.currentState.twilightFactor * 0.30 +
          this.curStorm * 0.14,
        0,
        0.64,
      );
    }
  }

  dispose(): void {
    this.sky.geometry.dispose();
    this.sky.material.dispose();

    this.envDome.geometry.dispose();
    this.envDomeMat.dispose();

    if (this.envTarget) {
      this.envTarget.dispose();
      this.envTarget = null;
    }
    if (this.pmremGenerator) {
      this.pmremGenerator.dispose();
      this.pmremGenerator = null;
    }
  }
}

function smoothstep01(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}
