import * as THREE from 'three';
import type { EffectiveCataniaEnvironment } from './CataniaEnvironmentData';
import type { SeaLightingParams } from './IonianSea';
import { clamp, damp, lerp } from '../utils';

const SKY_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldDir;
void main() {
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uGroundColor;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunVis;
uniform float uCloudCover;
uniform float uTime;
uniform vec2 uWindVec;
uniform float uStormDark;
uniform float uLightning;
uniform float uDayFactor;

varying vec3 vWorldDir;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = p * 2.04 + vec2(13.7, 29.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float elev = dir.y;

  // Base vertical atmospheric gradient
  float skyT = pow(clamp(elev, 0.0, 1.0), 0.52);
  vec3 col = mix(uHorizonColor, uZenithColor, skyT);
  if (elev < 0.0) {
    col = mix(uHorizonColor, uGroundColor, clamp(-elev * 5.0, 0.0, 1.0));
  }

  // Solar scattering glow (golden horizon halo + crisp solar disc)
  float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
  if (uSunVis > 0.01) {
    float mieHalo = pow(sunDot, 7.0) * 0.42 + pow(sunDot, 48.0) * 0.45;
    float sunDisc = smoothstep(0.99915, 0.99972, sunDot) * 2.2;
    float cloudAtten = 1.0 - uCloudCover * 0.78;
    col += uSunColor * (mieHalo * (0.45 + 0.55 * cloudAtten) + sunDisc * cloudAtten) * uSunVis;
  }

  // Procedural drifting Mediterranean cloud deck projected onto upper sky dome
  if (elev > 0.015 && uCloudCover > 0.03) {
    vec2 cloudUv = (dir.xz / (elev + 0.14)) * 1.15 - uWindVec * uTime * 0.028;
    float c1 = fbm(cloudUv);
    float c2 = fbm(cloudUv * 2.15 + vec2(4.2, -3.1) - uWindVec * uTime * 0.012);
    float density = c1 * 0.68 + c2 * 0.32;

    float thresh = mix(0.76, 0.24, uCloudCover);
    float cloudAlpha = smoothstep(thresh, thresh + 0.26, density) * smoothstep(0.015, 0.16, elev);
    cloudAlpha *= mix(0.68, 0.96, uCloudCover);

    // Cloud lit top vs shadowy storm belly
    vec3 cloudLit = mix(vec3(0.14, 0.18, 0.26), mix(vec3(0.96, 0.97, 1.0), uSunColor * 1.08, 0.35), uDayFactor);
    vec3 cloudDark = mix(vec3(0.06, 0.08, 0.13), vec3(0.36, 0.40, 0.47), uDayFactor);
    cloudLit = mix(cloudLit, vec3(0.38, 0.42, 0.48), uStormDark * 0.65);
    cloudDark = mix(cloudDark, vec3(0.12, 0.14, 0.18), uStormDark * 0.75);

    float sunRim = pow(sunDot, 5.0) * uSunVis * (1.0 - uStormDark * 0.55);
    vec3 cloudCol = mix(cloudDark, cloudLit, clamp(0.32 + (c2 - 0.35) * 1.15 + sunRim * 0.6, 0.0, 1.0));
    cloudCol += vec3(0.65, 0.78, 1.0) * uLightning * 0.95;

    col = mix(col, cloudCol, cloudAlpha);
  }

  // Subtle sheet-lightning sky flash
  col += vec3(0.45, 0.58, 0.82) * uLightning * 0.35;

  gl_FragColor = vec4(col, 1.0);
}
`;

const ENV_SKY_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uZenithColor;
uniform vec3 uHorizonColor;
uniform vec3 uGroundColor;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunVis;

varying vec3 vWorldDir;

void main() {
  vec3 dir = normalize(vWorldDir);
  float elev = dir.y;

  // Base vertical atmospheric gradient matching main sky dome
  float skyT = pow(clamp(elev, 0.0, 1.0), 0.52);
  vec3 col = mix(uHorizonColor, uZenithColor, skyT);

  // Lower hemisphere: blend horizon into warm Sicilian urban ground bounce
  if (elev < 0.0) {
    vec3 urbanBounce = uGroundColor * vec3(1.18, 1.02, 0.84) + vec3(0.085, 0.058, 0.032);
    col = mix(uHorizonColor, urbanBounce, clamp(-elev * 3.8, 0.0, 1.0));
  }

  // Solar scattering glow + softened solar disc for smooth PMREM reflections
  float sunDot = max(0.0, dot(dir, normalize(uSunDir)));
  if (uSunVis > 0.01) {
    float mieHalo = pow(sunDot, 7.0) * 0.42 + pow(sunDot, 48.0) * 0.55;
    float sunDisc = smoothstep(0.994, 0.9988, sunDot) * 1.65;
    col += uSunColor * (mieHalo + sunDisc) * uSunVis;
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

const MOON_VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/**
 * Physically inspired lunar disc shader:
 * Renders procedural lunar maria + exact spherical phase terminator (uMoonPhase 0..1)
 * matching Catania's Northern Hemisphere view (waxing lights right side, waning lights left side).
 */
const MOON_FRAGMENT_SHADER = /* glsl */ `
uniform float uMoonPhase;
uniform float uVisibility;
uniform float uCloudAtten;

varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);

  // Soft outer atmospheric lunar halo
  float halo = exp(-r * 2.8) * 0.38 * (0.25 + 0.75 * (0.5 - 0.5 * cos(uMoonPhase * 6.2831853)));

  // Moon disc occupies r <= 0.44 inside the billboard quad
  float discR = 0.44;
  vec2 sp = p / discR;
  float r2 = dot(sp, sp);

  vec3 col = vec3(0.74, 0.84, 1.0) * halo;
  float alpha = halo;

  if (r2 <= 1.0) {
    float z = sqrt(max(0.0, 1.0 - r2));
    vec3 N = normalize(vec3(sp.x, sp.y, z));

    // Sun direction relative to Moon for phase 0..1:
    // phase = 0.0 (New Moon): sun behind moon (0, 0, -1)
    // phase = 0.25 (First Quarter): right side lit (+1, 0, 0) in Northern Hemisphere
    // phase = 0.5 (Full Moon): front lit (0, 0, +1)
    // phase = 0.75 (Last Quarter): left side lit (-1, 0, 0)
    float phi = uMoonPhase * 6.2831853;
    vec3 L = normalize(vec3(sin(phi), 0.14 * sin(phi), -cos(phi)));

    float ndl = dot(N, L);
    float lit = smoothstep(-0.04, 0.12, ndl);

    // Procedural lunar surface albedo (highlands vs darker basalt maria)
    float maria = vnoise(sp * 3.1 + vec2(1.7, 2.4)) * 0.65 + vnoise(sp * 7.4 + vec2(4.2, -1.1)) * 0.35;
    vec3 highlands = vec3(0.95, 0.94, 0.90);
    vec3 seas = vec3(0.66, 0.68, 0.72);
    vec3 albedo = mix(seas, highlands, smoothstep(0.32, 0.72, maria));

    // Subtle earthshine on unlit limb so crescent moons read unmistakably against night sky
    float earthshine = 0.045;
    float edgeSoft = 1.0 - smoothstep(0.94, 1.0, sqrt(r2));

    vec3 moonLit = albedo * (earthshine + lit * 1.18);
    col = mix(col, moonLit, edgeSoft);
    alpha = max(alpha, edgeSoft * (0.28 + lit * 0.72));
  }

  float finalAlpha = clamp(alpha * uVisibility * uCloudAtten, 0.0, 1.0);
  if (finalAlpha < 0.004) discard;
  gl_FragColor = vec4(col * uVisibility * uCloudAtten, finalAlpha);
}
`;

const STAR_VERTEX_SHADER = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute vec3 aColor;
uniform float uTime;
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vColor = aColor;
  float twinkle = 0.72 + 0.28 * sin(uTime * (1.8 + aPhase * 2.1) + aPhase * 24.0);
  vAlpha = uOpacity * twinkle;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * (280.0 / max(-mv.z, 1.0));
  gl_Position = projectionMatrix * mv;
}
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c);
  if (d > 0.25) discard;
  float core = exp(-d * 18.0);
  gl_FragColor = vec4(vColor, core * vAlpha);
}
`;

const _dayZenith = new THREE.Color(0x3a7bc2);
const _dayHorizon = new THREE.Color(0xc5def0);
const _twiZenith = new THREE.Color(0x283c6b);
const _twiHorizon = new THREE.Color(0xee8a58);
const _nightZenith = new THREE.Color(0x0f1f40);
const _nightHorizon = new THREE.Color(0x243b63);
const _overcastZenith = new THREE.Color(0x525d6b);
const _overcastHorizon = new THREE.Color(0x8894a1);
const _stormZenith = new THREE.Color(0x232a35);
const _stormHorizon = new THREE.Color(0x414a56);

const _daySun = new THREE.Color(0xfff1d6);
const _twiSun = new THREE.Color(0xff9b52);
const _moonTint = new THREE.Color(0xc8deff);

const _dayHemiSky = new THREE.Color(0x8cc2eb);
const _dayHemiGround = new THREE.Color(0x70645a);
const _twiHemiSky = new THREE.Color(0xe6a17c);
const _twiHemiGround = new THREE.Color(0x56443e);
const _nightHemiSky = new THREE.Color(0x4e70ad);
const _nightHemiGround = new THREE.Color(0x4a3d30);

const _tmpColor = new THREE.Color();

export interface AtmosphereCallbacks {
  onThunder?: (strength: number) => void;
  /** When true, AtmosphereManager owns sky dome, fog, lights & PMREM IBL; only stars, moon, rain & thunder run. */
  skipSkyAndIbl?: boolean;
}

/**
 * Real-time Catania sky dome, sun, phase-accurate moon, starfield,
 * drifting wind-driven clouds, 3D slanted rain, thunderstorm lightning,
 * and coordinated day/twilight/moonlit-night lighting rig.
 */
export class CataniaAtmosphere {
  /** Sky + celestial objects (hidden during GTAO G-buffer pass) */
  readonly skyGroup = new THREE.Group();
  /** 3D rain curtain following the player/camera (hidden during GTAO G-buffer pass) */
  readonly rainGroup = new THREE.Group();

  private skyMesh: THREE.Mesh | null = null;
  private skyMat: THREE.ShaderMaterial | null = null;
  private moonMesh: THREE.Mesh;
  private moonMat: THREE.ShaderMaterial;
  private starsPoints: THREE.Points;
  private starsMat: THREE.ShaderMaterial;

  // 3D rain streaks (zero-GC pre-allocated Float32Array)
  private rainLines: THREE.LineSegments;
  private rainMat: THREE.LineBasicMaterial;
  private rainPositions: Float32Array;
  private rainDropsX: Float32Array;
  private rainDropsY: Float32Array;
  private rainDropsZ: Float32Array;
  private rainDropsSpeed: Float32Array;
  private readonly rainCount: number;
  private readonly rainSpan = 92;
  private readonly rainHeight = 42;

  // Current interpolated optical/lighting state (shared with IonianSea)
  readonly lightDir = new THREE.Vector3(0.5, 0.8, 0.35).normalize();
  readonly seaLighting: SeaLightingParams = {
    sunDir: new THREE.Vector3(0.5, 0.7, 0.4).normalize(),
    sunColor: new THREE.Color(0xfff1d6),
    sunIntensity: 1.0,
    moonDir: new THREE.Vector3(-0.4, 0.5, -0.5).normalize(),
    moonColor: new THREE.Color(0xbad4ff),
    moonIntensity: 0.0,
    skyHorizon: new THREE.Color(0xc5def0),
    skyZenith: new THREE.Color(0x3a7bc2),
    fogColor: new THREE.Color(0xc5def0),
    fogNear: 190,
    fogFar: 520,
    dayFactor: 1.0,
  };

  private elapsed = 0;
  private curCloud = 0.25;
  private curRain = 0;
  private curFogBoost = 0;
  private curStorm = 0;
  private lightningFlash = 0;
  private curFlashPulse = 0;
  private lightningCooldown = 5.5;
  private callbacks: AtmosphereCallbacks;

  // Dynamic PMREM IBL state (lazily initialized on GPU-accelerated WebGL)
  private readonly isSoftwareGl: boolean;
  private readonly skipSkyAndIbl: boolean;
  private iblEnabled = true;
  private forceIblRefresh = true;
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private envScene: THREE.Scene | null = null;
  private envSkyGeo: THREE.SphereGeometry | null = null;
  private envSkyMat: THREE.ShaderMaterial | null = null;
  private envSkyMesh: THREE.Mesh | null = null;
  private lastIblDay = -1;
  private lastIblTwilight = -1;
  private lastIblCloud = -1;
  private lastIblSunY = -99;

  constructor(isSoftwareGl = false, callbacks: AtmosphereCallbacks = {}) {
    this.isSoftwareGl = isSoftwareGl;
    this.callbacks = callbacks;
    this.skipSkyAndIbl = Boolean(callbacks.skipSkyAndIbl);
    if (this.skipSkyAndIbl) {
      this.iblEnabled = false;
    }

    if (!this.skipSkyAndIbl) {
      // 0. Offscreen low-poly sky-environment scene for dynamic PMREM IBL
      this.envScene = new THREE.Scene();
      this.envSkyGeo = new THREE.SphereGeometry(12, 16, 10);
      this.envSkyMat = new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: ENV_SKY_FRAGMENT_SHADER,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uZenithColor: { value: _dayZenith.clone() },
          uHorizonColor: { value: _dayHorizon.clone() },
          uGroundColor: { value: new THREE.Color(0x3a4854) },
          uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.4) },
          uSunColor: { value: _daySun.clone() },
          uSunVis: { value: 1.0 },
        },
      });
      this.envSkyMesh = new THREE.Mesh(this.envSkyGeo, this.envSkyMat);
      this.envScene.add(this.envSkyMesh);

      // 1. Atmospheric Sky Dome
      this.skyMat = new THREE.ShaderMaterial({
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uZenithColor: { value: _dayZenith.clone() },
          uHorizonColor: { value: _dayHorizon.clone() },
          uGroundColor: { value: new THREE.Color(0x3a4854) },
          uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.4) },
          uSunColor: { value: _daySun.clone() },
          uSunVis: { value: 1.0 },
          uCloudCover: { value: 0.25 },
          uTime: { value: 0 },
          uWindVec: { value: new THREE.Vector2(0.8, -0.3) },
          uStormDark: { value: 0 },
          uLightning: { value: 0 },
          uDayFactor: { value: 1.0 },
        },
      });
      this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(11000, 32, 20), this.skyMat);
      this.skyMesh.renderOrder = -10;
      this.skyMesh.frustumCulled = false;
      this.skyGroup.add(this.skyMesh);
    }

    // 2. Twinkling Sicilian Night Starfield
    const starCount = isSoftwareGl ? 420 : 860;
    const starPos = new Float32Array(starCount * 3);
    const starSizes = new Float32Array(starCount);
    const starPhases = new Float32Array(starCount);
    const starColors = new Float32Array(starCount * 3);
    let seed = 42191;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const starPalette = [
      [0.82, 0.89, 1.0],
      [1.0, 0.98, 0.94],
      [1.0, 0.90, 0.76],
      [0.74, 0.84, 1.0],
    ];
    for (let i = 0; i < starCount; i++) {
      const u = rand();
      const v = rand();
      const theta = u * Math.PI * 2;
      const elev = Math.asin(0.06 + v * 0.94); // strictly above horizon
      const R = 9200;
      starPos[i * 3] = Math.cos(elev) * Math.cos(theta) * R;
      starPos[i * 3 + 1] = Math.sin(elev) * R;
      starPos[i * 3 + 2] = Math.cos(elev) * Math.sin(theta) * R;
      starSizes[i] = 1.6 + Math.pow(rand(), 2.4) * 3.4;
      starPhases[i] = rand();
      const c = starPalette[Math.floor(rand() * starPalette.length)];
      starColors[i * 3] = c[0];
      starColors[i * 3 + 1] = c[1];
      starColors[i * 3 + 2] = c[2];
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
    this.starsMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERTEX_SHADER,
      fragmentShader: STAR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
      },
    });
    this.starsPoints = new THREE.Points(starGeo, this.starsMat);
    this.starsPoints.renderOrder = -9;
    this.starsPoints.frustumCulled = false;
    this.skyGroup.add(this.starsPoints);

    // 3. Phase-Accurate 3D Moon Billboard
    this.moonMat = new THREE.ShaderMaterial({
      vertexShader: MOON_VERTEX_SHADER,
      fragmentShader: MOON_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        uMoonPhase: { value: 0.5 },
        uVisibility: { value: 0 },
        uCloudAtten: { value: 1 },
      },
    });
    this.moonMesh = new THREE.Mesh(new THREE.PlaneGeometry(980, 980), this.moonMat);
    this.moonMesh.renderOrder = -8;
    this.moonMesh.frustumCulled = false;
    this.skyGroup.add(this.moonMesh);

    // 4. 3D Slanted Rain Streaks
    this.rainCount = isSoftwareGl ? 360 : 760;
    this.rainPositions = new Float32Array(this.rainCount * 6);
    this.rainDropsX = new Float32Array(this.rainCount);
    this.rainDropsY = new Float32Array(this.rainCount);
    this.rainDropsZ = new Float32Array(this.rainCount);
    this.rainDropsSpeed = new Float32Array(this.rainCount);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainDropsX[i] = (rand() - 0.5) * this.rainSpan;
      this.rainDropsY[i] = rand() * this.rainHeight;
      this.rainDropsZ[i] = (rand() - 0.5) * this.rainSpan;
      this.rainDropsSpeed[i] = 28 + rand() * 14;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xc8ddf2,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.rainGroup.add(this.rainLines);
  }

  /** Effective rain intensity (0..1) for audio ambience / road wetness */
  get rainIntensity(): number {
    return this.curRain;
  }

  /** Instantaneous thunderstorm lightning pulse (0..1) for AtmosphereManager sky/light flashes */
  get lightningPulse(): number {
    return this.curFlashPulse;
  }

  /** Toggle dynamic PMREM image-based lighting on or off for the target scene. */
  setIblEnabled(enabled: boolean, scene: THREE.Scene) {
    this.iblEnabled = enabled;
    if (!enabled) {
      scene.environment = null;
      if (this.envTarget) {
        this.envTarget.dispose();
        this.envTarget = null;
      }
    } else {
      this.forceIblRefresh = true;
    }
  }

  /** Release PMREM generator, offscreen IBL scene, and atmosphere GPU resources. */
  dispose() {
    if (this.envTarget) {
      this.envTarget.dispose();
      this.envTarget = null;
    }
    if (this.pmremGenerator) {
      this.pmremGenerator.dispose();
      this.pmremGenerator = null;
    }
    this.envSkyGeo?.dispose();
    this.envSkyMat?.dispose();
    this.skyMesh?.geometry.dispose();
    this.skyMat?.dispose();
    this.starsPoints.geometry.dispose();
    this.starsMat.dispose();
    this.moonMesh.geometry.dispose();
    this.moonMat.dispose();
    this.rainLines.geometry.dispose();
    this.rainMat.dispose();
  }

  /**
   * Update sky dome, phase-accurate moon, starfield, rain, lightning, scene lights & fog
   * in sync with Catania's live (or previewed) astronomical + meteorological state.
   */
  update(
    dt: number,
    env: EffectiveCataniaEnvironment,
    camera: THREE.Camera,
    focusX: number,
    focusY: number,
    focusZ: number,
    scene: THREE.Scene,
    sunLight: THREE.DirectionalLight,
    hemiLight: THREE.HemisphereLight,
    renderer: THREE.WebGLRenderer,
    cityMaterials?: {
      asphaltMat?: THREE.MeshStandardMaterial | null;
      lampMats?: THREE.MeshStandardMaterial[];
      facadeMats?: THREE.MeshStandardMaterial[];
      lampPoolMat?: THREE.MeshBasicMaterial | null;
      wetReflectionsEnabled?: boolean;
    },
    immediate = false,
  ) {
    this.elapsed += dt;
    const astro = env.astronomy;
    const w = env.weather;
    const k = immediate ? 1 : damp(2.4, dt);

    // Smooth meteorological intensities
    const targetRain =
      w.weatherKind === 'storm' ? 1.0
      : w.weatherKind === 'rain' ? 0.72
      : w.weatherKind === 'drizzle' ? 0.36
      : 0;
    const targetStorm = w.weatherKind === 'storm' ? 1.0 : w.weatherKind === 'rain' ? 0.35 : 0;
    const targetFog =
      w.weatherKind === 'fog' ? 1.0
      : w.weatherKind === 'storm' ? 0.65
      : w.weatherKind === 'rain' ? 0.45
      : w.weatherKind === 'drizzle' ? 0.25
      : 0;

    this.curCloud = lerp(this.curCloud, clamp(w.cloudCover, 0, 1), k);
    this.curRain = lerp(this.curRain, targetRain, k);
    this.curStorm = lerp(this.curStorm, targetStorm, k);
    this.curFogBoost = lerp(this.curFogBoost, targetFog, k);

    // ---- Lightning flashes during thunderstorms ----
    if (w.weatherKind === 'storm') {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningFlash = 1.0;
        this.lightningCooldown = 5.5 + Math.random() * 9.5;
        this.callbacks.onThunder?.(0.65 + Math.random() * 0.35);
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    // Double-flicker pulse curve
    const flashPulse = this.lightningFlash > 0.45
      ? (this.lightningFlash - 0.45) / 0.55
      : this.lightningFlash > 0.15
        ? Math.sin(((this.lightningFlash - 0.15) / 0.3) * Math.PI) * 0.72
        : 0;
    this.curFlashPulse = flashPulse;

    // ---- Sun & Moon 3D directions ----
    const sunDir = this.seaLighting.sunDir.set(astro.sunDir.x, astro.sunDir.y, astro.sunDir.z).normalize();
    const moonDir = this.seaLighting.moonDir.set(astro.moonDir.x, astro.moonDir.y, astro.moonDir.z).normalize();

    const dayF = astro.dayFactor;
    const twiF = astro.twilightFactor;
    const nightF = astro.nightFactor;

    // Moon contribution at night (depends on real lunar phase illumination AND moon elevation above horizon)
    const moonAbove = clamp((astro.moonAltitudeRad + 0.06) / 0.32, 0, 1);
    const moonBright = (0.18 + astro.moon.illumination * 0.82) * moonAbove * (1 - this.curCloud * 0.65);

    // ---- Sky zenith & horizon color blending ----
    const zenith = this.seaLighting.skyZenith;
    const horizon = this.seaLighting.skyHorizon;

    zenith.copy(_nightZenith).lerp(_dayZenith, dayF);
    zenith.lerp(_twiZenith, twiF * 0.65);

    horizon.copy(_nightHorizon).lerp(_dayHorizon, dayF);
    horizon.lerp(_twiHorizon, twiF * (1 - this.curCloud * 0.55) * 0.85);

    // Subtle silvery-blue lift on moonlit clear nights
    if (nightF > 0.05 && moonBright > 0.05) {
      zenith.r += 0.03 * moonBright * nightF;
      zenith.g += 0.045 * moonBright * nightF;
      zenith.b += 0.075 * moonBright * nightF;
      horizon.r += 0.045 * moonBright * nightF;
      horizon.g += 0.062 * moonBright * nightF;
      horizon.b += 0.095 * moonBright * nightF;
    }

    // Overcast & storm cloud tinting (keep night sky legible rather than pitch-black)
    const cloudTint = clamp(this.curCloud * 0.72, 0, 0.75);
    _tmpColor.copy(_overcastZenith).multiplyScalar(0.36 + 0.64 * dayF);
    zenith.lerp(_tmpColor, cloudTint);
    _tmpColor.copy(_overcastHorizon).multiplyScalar(0.38 + 0.62 * dayF);
    horizon.lerp(_tmpColor, cloudTint);

    if (this.curStorm > 0.02) {
      _tmpColor.copy(_stormZenith).multiplyScalar(0.46 + 0.54 * dayF);
      zenith.lerp(_tmpColor, this.curStorm * 0.62);
      _tmpColor.copy(_stormHorizon).multiplyScalar(0.46 + 0.54 * dayF);
      horizon.lerp(_tmpColor, this.curStorm * 0.58);
    }

    // ---- Update Sky Dome uniforms (skipped when AtmosphereManager owns Sky & PMREM) ----
    this.skyGroup.position.set(camera.position.x, 0, camera.position.z);
    const windRad = (w.windDirectionDeg * Math.PI) / 180;
    const windSpd = clamp(w.windSpeedKmh / 24, 0.2, 2.8);
    if (this.skyMat) {
      const su = this.skyMat.uniforms;
      (su.uZenithColor.value as THREE.Color).copy(zenith);
      (su.uHorizonColor.value as THREE.Color).copy(horizon);
      (su.uGroundColor.value as THREE.Color).copy(horizon).multiplyScalar(0.45);
      (su.uSunDir.value as THREE.Vector3).copy(sunDir);
      (su.uSunColor.value as THREE.Color).copy(_daySun).lerp(_twiSun, twiF * 0.9);
      su.uSunVis.value = clamp((astro.sunAltitudeRad + 0.14) / 0.26, 0, 1);
      su.uCloudCover.value = this.curCloud;
      su.uTime.value = this.elapsed;
      (su.uWindVec.value as THREE.Vector2).set(-Math.sin(windRad) * windSpd, Math.cos(windRad) * windSpd);
      su.uStormDark.value = this.curStorm;
      su.uLightning.value = flashPulse;
      su.uDayFactor.value = dayF;
    }

    // ---- Update Starfield ----
    const starVis = clamp(nightF * 1.15 - this.curCloud * 0.9, 0, 1);
    this.starsPoints.visible = starVis > 0.01;
    this.starsMat.uniforms.uTime.value = this.elapsed;
    this.starsMat.uniforms.uOpacity.value = starVis;

    // ---- Update Phase-Accurate 3D Moon ----
    const moonVisibleElev = clamp((astro.moonAltitudeRad + 0.04) / 0.14, 0, 1);
    // Visible vividly at night & twilight, faintly visible in clear daytime sky like real life
    const moonSkyContrast = lerp(0.24, 1.0, clamp(nightF + twiF * 0.7, 0, 1));
    const moonVis = moonVisibleElev * moonSkyContrast;
    this.moonMesh.visible = moonVis > 0.015;
    if (this.moonMesh.visible) {
      const moonDist = 8200;
      this.moonMesh.position.set(moonDir.x * moonDist, moonDir.y * moonDist, moonDir.z * moonDist);
      this.moonMesh.lookAt(camera.position);
      this.moonMat.uniforms.uMoonPhase.value = astro.moon.phase;
      this.moonMat.uniforms.uVisibility.value = moonVis;
      this.moonMat.uniforms.uCloudAtten.value = 1 - this.curCloud * 0.72;
    }

    // Fast path when AtmosphereManager owns sky, fog, lighting & PMREM IBL
    if (this.skipSkyAndIbl) {
      this.updateRain(dt, focusX, focusY, focusZ, windRad, w.windSpeedKmh, dayF, flashPulse);
      return;
    }

    // ---- Update Scene Background & Fog ----
    const fogCol = this.seaLighting.fogColor.copy(horizon);
    if (flashPulse > 0.01) {
      fogCol.r = Math.min(1, fogCol.r + flashPulse * 0.25);
      fogCol.g = Math.min(1, fogCol.g + flashPulse * 0.30);
      fogCol.b = Math.min(1, fogCol.b + flashPulse * 0.40);
    }
    if (scene.background instanceof THREE.Color) {
      scene.background.copy(fogCol);
    }
    // Widen atmospheric visibility cleanly at altitude (Free-Fly / Panoramic Etna views) while keeping street haze natural
    const altBoost = Math.max(0, camera.position.y - 24) * 26;
    const fogNear = lerp(420, 120, this.curFogBoost) + altBoost * 0.35;
    const fogFar = lerp(5200, 1400, this.curFogBoost) + altBoost * 1.8;
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(fogCol);
      scene.fog.near = fogNear;
      scene.fog.far = fogFar;
    }
    this.seaLighting.fogNear = fogNear;
    this.seaLighting.fogFar = fogFar;
    this.seaLighting.dayFactor = dayF;

    // ---- Directional Key Light (Sun by day/twilight, Moon & starlight by night) ----
    const sunStrength = clamp((astro.sunAltitudeRad + 0.06) / 0.30, 0, 1) * (1 - this.curCloud * 0.52);
    const useMoonKey = sunStrength < 0.14;

    if (!useMoonKey) {
      this.lightDir.copy(sunDir);
      // Keep shadow-casting angle above minimum elevation so shadows stay clean & sharp
      if (this.lightDir.y < 0.26) {
        const horizLen = Math.hypot(this.lightDir.x, this.lightDir.z) || 1;
        const scale = Math.sqrt(1 - 0.26 * 0.26) / horizLen;
        this.lightDir.set(this.lightDir.x * scale, 0.26, this.lightDir.z * scale);
      }
      sunLight.color.copy(_daySun).lerp(_twiSun, twiF * 0.85);
      sunLight.intensity = lerp(0.82, 2.65, sunStrength) + flashPulse * 2.8;
    } else {
      if (moonAbove > 0.05) {
        this.lightDir.copy(moonDir);
        if (this.lightDir.y < 0.36) {
          const horizLen = Math.hypot(this.lightDir.x, this.lightDir.z) || 1;
          const scale = Math.sqrt(1 - 0.36 * 0.36) / horizLen;
          this.lightDir.set(this.lightDir.x * scale, 0.36, this.lightDir.z * scale);
        }
      } else {
        this.lightDir.set(0.35, 0.82, 0.45).normalize();
      }
      sunLight.color.copy(_moonTint);
      sunLight.intensity = 0.68 + moonBright * 0.68 + flashPulse * 3.1;
    }

    // Pass sun/moon optical lighting to IonianSea specular shader
    this.seaLighting.sunColor.copy(_daySun).lerp(_twiSun, twiF * 0.9);
    this.seaLighting.sunIntensity = sunStrength;
    this.seaLighting.moonColor.copy(_moonTint);
    this.seaLighting.moonIntensity = nightF * (0.28 + moonBright * 0.85);

    // ---- Hemisphere Ambient Fill (lifted sky & warm city ground bounce keep nocturnal Catania crisp) ----
    hemiLight.color.copy(_nightHemiSky).lerp(_dayHemiSky, dayF).lerp(_twiHemiSky, twiF * 0.55);
    hemiLight.groundColor.copy(_nightHemiGround).lerp(_dayHemiGround, dayF).lerp(_twiHemiGround, twiF * 0.45);
    const baseHemi = lerp(0.84 + moonBright * 0.26, 0.98, dayF) * (1 - this.curStorm * 0.14);
    hemiLight.intensity = baseHemi + flashPulse * 0.85;

    // Gentle exposure boost at night for clear architecture, roads & characters
    renderer.toneMappingExposure = lerp(1.38, 1.10, dayF) + flashPulse * 0.16;

    // ---- Dynamic PMREM Image-Based Lighting ----
    if (this.skyMat) {
      const su = this.skyMat.uniforms;
      this.updateIbl(
        renderer,
        scene,
        zenith,
        horizon,
        su.uGroundColor.value as THREE.Color,
        sunDir,
        su.uSunColor.value as THREE.Color,
        su.uSunVis.value as number,
        dayF,
        twiF,
      );
    }

    // ---- Wet asphalt, nighttime streetlamp glow, building windows & lamp pools ----
    if (cityMaterials?.asphaltMat) {
      const wetRefl = cityMaterials.wetReflectionsEnabled !== false;
      if (wetRefl) {
        cityMaterials.asphaltMat.roughness = lerp(0.92, 0.22, this.curRain);
        cityMaterials.asphaltMat.envMapIntensity = lerp(0.45, 1.45, this.curRain);
      } else {
        cityMaterials.asphaltMat.roughness = lerp(0.96, 0.55, this.curRain);
        cityMaterials.asphaltMat.envMapIntensity = 0.35;
      }
    }
    if (cityMaterials?.lampMats) {
      const lampEmissive = lerp(0.85, 3.25, clamp(nightF + twiF * 0.65, 0, 1));
      for (let i = 0; i < cityMaterials.lampMats.length; i++) {
        cityMaterials.lampMats[i].emissiveIntensity = lampEmissive;
      }
    }
    if (cityMaterials?.facadeMats) {
      const nightWindowFactor = clamp(nightF * 1.15 + twiF * 0.65, 0, 1);
      const facadeEmissive = lerp(0.0, 1.35, nightWindowFactor);
      for (let i = 0; i < cityMaterials.facadeMats.length; i++) {
        cityMaterials.facadeMats[i].emissiveIntensity = facadeEmissive;
      }
    }
    if (cityMaterials?.lampPoolMat) {
      cityMaterials.lampPoolMat.opacity = lerp(0.0, 0.40, clamp(nightF + twiF * 0.55, 0, 1));
    }

    // ---- 3D Wind-Slanted Rain Streaks ----
    this.updateRain(dt, focusX, focusY, focusZ, windRad, w.windSpeedKmh, dayF, flashPulse);
  }

  private updateIbl(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    zenith: THREE.Color,
    horizon: THREE.Color,
    groundColor: THREE.Color,
    sunDir: THREE.Vector3,
    sunColor: THREE.Color,
    sunVis: number,
    dayF: number,
    twiF: number,
  ) {
    if (this.isSoftwareGl || !this.iblEnabled || !this.envSkyMat || !this.envScene) return;

    if (!this.pmremGenerator) {
      this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    }

    const needsRefresh =
      this.forceIblRefresh ||
      this.envTarget === null ||
      Math.abs(dayF - this.lastIblDay) > 0.06 ||
      Math.abs(twiF - this.lastIblTwilight) > 0.06 ||
      Math.abs(this.curCloud - this.lastIblCloud) > 0.06 ||
      Math.abs(sunDir.y - this.lastIblSunY) > 0.06;

    if (needsRefresh) {
      const eu = this.envSkyMat.uniforms;
      (eu.uZenithColor.value as THREE.Color).copy(zenith);
      (eu.uHorizonColor.value as THREE.Color).copy(horizon);
      (eu.uGroundColor.value as THREE.Color).copy(groundColor);
      (eu.uSunDir.value as THREE.Vector3).copy(sunDir);
      (eu.uSunColor.value as THREE.Color).copy(sunColor);
      eu.uSunVis.value = sunVis * (1 - this.curCloud * 0.65);

      const prevTarget = this.envTarget;
      this.envTarget = this.pmremGenerator.fromScene(this.envScene, 0.04);
      if (prevTarget) {
        prevTarget.dispose();
      }

      this.lastIblDay = dayF;
      this.lastIblTwilight = twiF;
      this.lastIblCloud = this.curCloud;
      this.lastIblSunY = sunDir.y;
      this.forceIblRefresh = false;
    }

    if (this.envTarget) {
      scene.environment = this.envTarget.texture;
      const baseEnvIntensity = lerp(0.42, 0.96, dayF) + twiF * 0.14;
      scene.environmentIntensity = baseEnvIntensity * (1 - this.curStorm * 0.18);
    }
  }

  private updateRain(
    dt: number,
    focusX: number,
    focusY: number,
    focusZ: number,
    windRad: number,
    windKmh: number,
    dayF: number,
    flashPulse: number,
  ) {
    const active = this.curRain > 0.04;
    this.rainLines.visible = active;
    if (!active) return;

    this.rainMat.opacity = clamp(this.curRain * (0.28 + 0.16 * dayF) + flashPulse * 0.25, 0.08, 0.55);
    this.rainMat.color.setHex(dayF > 0.35 ? 0xd2e3f4 : 0x8ea9cc);

    const span = this.rainSpan;
    const half = span * 0.5;
    const height = this.rainHeight;
    const windFactor = clamp(windKmh / 14, 0.3, 4.5);
    const wx = -Math.sin(windRad) * windFactor * 2.2;
    const wz = Math.cos(windRad) * windFactor * 2.2;
    const streakScale = 0.032 + this.curRain * 0.022;
    const visibleDrops = Math.floor(this.rainCount * clamp(0.35 + this.curRain * 0.65, 0, 1));

    const pos = this.rainPositions;
    const dxArr = this.rainDropsX;
    const dyArr = this.rainDropsY;
    const dzArr = this.rainDropsZ;
    const spArr = this.rainDropsSpeed;

    for (let i = 0; i < this.rainCount; i++) {
      const i6 = i * 6;
      if (i >= visibleDrops) {
        pos[i6] = pos[i6 + 1] = pos[i6 + 2] = pos[i6 + 3] = pos[i6 + 4] = pos[i6 + 5] = 0;
        continue;
      }
      const vy = spArr[i] * (0.85 + this.curRain * 0.35);
      let rx = dxArr[i] + wx * dt;
      let ry = dyArr[i] - vy * dt;
      let rz = dzArr[i] + wz * dt;

      if (ry < 0) ry += height;
      if (rx > half) rx -= span;
      else if (rx < -half) rx += span;
      if (rz > half) rz -= span;
      else if (rz < -half) rz += span;

      dxArr[i] = rx;
      dyArr[i] = ry;
      dzArr[i] = rz;

      const x0 = focusX + rx;
      const y0 = focusY + ry - 2.0;
      const z0 = focusZ + rz;

      pos[i6] = x0;
      pos[i6 + 1] = y0;
      pos[i6 + 2] = z0;
      pos[i6 + 3] = x0 - wx * streakScale;
      pos[i6 + 4] = y0 + vy * streakScale;
      pos[i6 + 5] = z0 - wz * streakScale;
    }

    (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}
