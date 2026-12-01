import * as THREE from 'three';
import { LUNGOMARE_FRAME, LUNGOMARE_METRICS, lungomareLocalToWorld } from './lungomare/lungomareLayout';
import { frameGroupPosition } from './orientedFrame';
import type { EffectiveCataniaEnvironment } from './CataniaEnvironmentData';
import { clamp, damp, lerp } from '../utils';

export const PORTO_COASTLINE_Z = 760.0;
const SEA_MEAN_Y = -1.18;

const SEA_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uWaveAmp;
uniform float uWaveFreq;
uniform float uSteepness;
uniform vec2 uWaveDir;
uniform vec2 uEastCoastOrigin;
uniform vec2 uEastCoastNormal;
uniform float uCoastZ;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vCrest;
varying float vShoreMask;

// Single directional Gerstner wave contribution (position + analytical tangent/binormal derivatives)
void gerstnerWave(
  vec2 xz,
  vec2 dir,
  float amp,
  float wl,
  float speed,
  float steep,
  inout vec3 disp,
  inout vec3 tangent,
  inout vec3 binormal
) {
  float k = 6.2831853 / wl;
  float phase = k * dot(dir, xz) - speed * uTime;
  float c = cos(phase);
  float s = sin(phase);
  float qa = steep * amp;

  disp.x += dir.x * qa * c;
  disp.y += amp * s;
  disp.z += dir.y * qa * c;

  float wa = k * amp;
  tangent += vec3(
    -dir.x * dir.x * (steep * wa * s),
    dir.x * (wa * c),
    -dir.x * dir.y * (steep * wa * s)
  );
  binormal += vec3(
    -dir.x * dir.y * (steep * wa * s),
    dir.y * (wa * c),
    -dir.y * dir.y * (steep * wa * s)
  );
}

void main() {
  vec4 wp0 = modelMatrix * vec4(position, 1.0);
  vec2 xz = wp0.xz;

  // Distance to nearest 1:1 Catania coastline (Angled East Lungomare OR South Porto z = uCoastZ)
  float signedEast = dot(xz - uEastCoastOrigin, uEastCoastNormal);
  float distEast = max(0.0, signedEast);
  float distSouth = max(0.0, xz.y - uCoastZ);
  float coastDist = (signedEast > 0.0 && xz.y > uCoastZ)
    ? length(vec2(distEast, distSouth))
    : (signedEast >= 0.0 ? distEast : distSouth);

  // Dampen vertical displacement gently right against the seawall so waves surge without clipping over roads
  float wallDamp = smoothstep(0.0, 14.0, coastDist);
  float ampScale = uWaveAmp * (0.28 + 0.72 * wallDamp);
  float steep = uSteepness * (0.35 + 0.65 * wallDamp);

  vec2 d0 = normalize(uWaveDir);
  vec2 d1 = normalize(vec2(d0.x * 0.90 - d0.y * 0.43, d0.x * 0.43 + d0.y * 0.90));
  vec2 d2 = normalize(vec2(d0.x * 0.84 + d0.y * 0.54, -d0.x * 0.54 + d0.y * 0.84));
  vec2 d3 = normalize(vec2(-d0.y * 0.72 + d0.x * 0.69, d0.x * 0.72 + d0.y * 0.69));
  vec2 d4 = normalize(vec2(d0.x * 0.96 + d0.y * 0.28, -d0.x * 0.28 + d0.y * 0.96));

  vec3 disp = vec3(0.0);
  vec3 tangent = vec3(1.0, 0.0, 0.0);
  vec3 binormal = vec3(0.0, 0.0, 1.0);

  float spd = uWaveFreq;
  gerstnerWave(xz, d0, ampScale * 0.52, 46.0, 1.35 * spd, steep * 0.68, disp, tangent, binormal);
  gerstnerWave(xz, d1, ampScale * 0.28, 26.0, 1.85 * spd, steep * 0.55, disp, tangent, binormal);
  gerstnerWave(xz, d2, ampScale * 0.17, 15.5, 2.35 * spd, steep * 0.48, disp, tangent, binormal);
  gerstnerWave(xz, d3, ampScale * 0.10, 9.2,  3.10 * spd, steep * 0.42, disp, tangent, binormal);
  gerstnerWave(xz, d4, ampScale * 0.06, 5.4,  3.95 * spd, steep * 0.32, disp, tangent, binormal);

  vec3 finalWorld = wp0.xyz + disp;
  vWorldPos = finalWorld;
  vWorldNormal = normalize(cross(binormal, tangent));
  vCrest = clamp((disp.y / max(uWaveAmp, 0.08)) * 0.5 + 0.5, 0.0, 1.25);
  vShoreMask = 1.0 - smoothstep(0.0, 26.0, coastDist);

  gl_Position = projectionMatrix * viewMatrix * vec4(finalWorld, 1.0);
}
`;

const SEA_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uRoughness01;
uniform float uWaveAmp;
uniform vec2 uWaveDir;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform float uMoonIntensity;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyZenith;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uFogDensity;
uniform float uFoamIntensity;
uniform float uDayFactor;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vCrest;
varying float vShoreMask;

// Fast procedural wave-ripple hash & value noise
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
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
  float a = 0.55;
  for (int i = 0; i < 2; i++) {
    v += a * vnoise(p);
    p = p * 2.07 + vec2(17.1, 31.7);
    a *= 0.45;
  }
  return v;
}

// 2-octave cross-flowing FBM wave height field for finite-difference normal ripples
float rippleHeight(vec2 xz) {
  vec2 waveDir = normalize(uWaveDir);
  vec2 perpDir = vec2(-waveDir.y, waveDir.x);
  vec2 flow1 = normalize(waveDir * 0.84 + perpDir * 0.54);
  vec2 flow2 = normalize(waveDir * 0.74 - perpDir * 0.67);
  vec2 uv1 = xz * 0.22 - flow1 * (uTime * (0.44 + uRoughness01 * 0.58));
  vec2 uv2 = xz * 0.48 - flow2 * (uTime * (0.34 + uRoughness01 * 0.44));
  return fbm(uv1) * 0.65 + fbm(uv2) * 0.35;
}

void main() {
  vec3 V = normalize(cameraPosition - vWorldPos);
  float camDist = length(cameraPosition - vWorldPos);

  // 2-octave cross-flowing normal-mapped ripples via finite-difference gradients (fades at range to prevent aliasing)
  float detailFade = 1.0 - smoothstep(140.0, 720.0, camDist);
  vec3 baseNormal = normalize(vWorldNormal);
  vec3 N = baseNormal;
  if (detailFade > 0.002) {
    const float eps = 0.16;
    float hC = rippleHeight(vWorldPos.xz);
    float hX = rippleHeight(vWorldPos.xz + vec2(eps, 0.0));
    float hZ = rippleHeight(vWorldPos.xz + vec2(0.0, eps));
    float rippleStrength = (0.72 + uRoughness01 * 1.45) * detailFade;
    float dNx = ((hC - hX) / eps) * rippleStrength;
    float dNz = ((hC - hZ) / eps) * rippleStrength;
    N = normalize(baseNormal + vec3(dNx, 0.0, dNz));
  }

  // Mediterranean Ionian Sea palette:
  // dark volcanic basalt seafloor absorption near coast -> translucent emerald-turquoise shallows -> deep cobalt offshore
  vec3 deepDay = vec3(0.018, 0.118, 0.278);
  vec3 shallowDay = vec3(0.048, 0.430, 0.465);
  vec3 basaltDay = vec3(0.048, 0.052, 0.062);

  vec3 deepNight = vec3(0.012, 0.042, 0.106);
  vec3 shallowNight = vec3(0.030, 0.125, 0.198);
  vec3 basaltNight = vec3(0.014, 0.016, 0.022);

  vec3 deepCol = mix(deepNight, deepDay, uDayFactor);
  vec3 shallowCol = mix(shallowNight, shallowDay, uDayFactor);
  vec3 basaltCol = mix(basaltNight, basaltDay, uDayFactor);

  float ndv = max(dot(N, V), 0.0);
  float shoreTint = smoothstep(0.0, 0.80, vShoreMask);
  vec3 waterColumn = mix(deepCol, shallowCol, shoreTint * 0.88);

  // Steep downward viewing angles reveal dark volcanic basalt seafloor absorption near the coastline
  float nearShoreFloor = smoothstep(0.48, 0.98, vShoreMask);
  float steepAngle = pow(clamp(ndv, 0.0, 1.0), 0.75);
  float seafloorVisibility = nearShoreFloor * steepAngle * 0.68;
  vec3 submergedBasalt = basaltCol * vec3(0.60, 0.90, 0.94) + shallowCol * 0.16;
  vec3 waterBase = mix(waterColumn, submergedBasalt, seafloorVisibility);

  // Subsurface sunlit emerald glow shining through steep wave crests
  vec3 sssCol = vec3(0.04, 0.44, 0.48);
  float backLight = pow(max(0.0, dot(V, -uSunDir)), 3.0) * 0.5 + 0.5;
  float sss = smoothstep(0.55, 1.12, vCrest) * backLight * uSunIntensity * 0.36;
  waterBase += sssCol * sss;

  // Real Schlick Fresnel sky/sunset reflection (water F0 = 0.02)
  float F0 = 0.02;
  float fresnel = F0 + (1.0 - F0) * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, N);
  vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, clamp(pow(max(R.y, 0.0), 0.70) * 1.38, 0.0, 1.0));
  vec3 color = mix(waterBase, skyRefl, clamp(fresnel, 0.0, 0.98));

  // Crisp Sun specular glints & glitter path
  if (uSunIntensity > 0.01 && uSunDir.y > -0.05) {
    vec3 Hsun = normalize(uSunDir + V);
    float ndhSun = max(dot(N, Hsun), 0.0);
    float glintSun = pow(ndhSun, mix(520.0, 110.0, uRoughness01)) * 2.35 * (0.35 + 0.65 * detailFade);
    float specSun = pow(ndhSun, mix(140.0, 42.0, uRoughness01)) * 0.95;
    float broadSun = pow(ndhSun, 18.0) * 0.10;
    color += uSunColor * (glintSun + specSun + broadSun) * uSunIntensity;
  }

  // Silvery Moonlight shimmer & crisp night glints across the Ionian swells
  if (uMoonIntensity > 0.01 && uMoonDir.y > 0.0) {
    vec3 Hmoon = normalize(uMoonDir + V);
    float ndhMoon = max(dot(N, Hmoon), 0.0);
    float glintMoon = pow(ndhMoon, mix(420.0, 96.0, uRoughness01)) * 1.85 * (0.35 + 0.65 * detailFade);
    float specMoon = pow(ndhMoon, mix(125.0, 38.0, uRoughness01)) * 0.78;
    float broadMoon = pow(ndhMoon, 20.0) * 0.12;
    color += uMoonColor * (glintMoon + specMoon + broadMoon) * uMoonIntensity;
  }

  // Dual-octave animated seafoam noise (primary surging lace + finer aerated filigree near camera)
  float foamOct1 = fbm(vWorldPos.xz * 0.34 - uWaveDir * (uTime * 0.68));
  float foamOct2 = detailFade > 0.05
    ? fbm(vWorldPos.xz * 0.88 + vec2(uWaveDir.y, -uWaveDir.x) * (uTime * 0.44) - uWaveDir * (uTime * 0.32))
    : foamOct1;
  float dualFoam = mix(foamOct1, foamOct1 * 0.62 + foamOct2 * 0.38, detailFade);

  // Dynamic whitecaps on steep crests (visible when sea is mosso / molto mosso / agitato)
  float crestThresh = mix(1.18, 0.68, uRoughness01);
  float whitecap = smoothstep(crestThresh, crestThresh + 0.24, vCrest + (dualFoam - 0.45) * 0.38) * smoothstep(0.18, 0.62, uRoughness01);

  // Dual-octave rhythmic breaking surf & sea foam against Catania's basalt coast & Porto seawall
  float surf1 = 0.5 + 0.5 * sin(vShoreMask * 20.0 - uTime * (2.2 + uRoughness01 * 2.0) + foamOct1 * 4.4);
  float surf2 = 0.5 + 0.5 * sin(vShoreMask * 34.0 - uTime * (3.1 + uRoughness01 * 2.4) + foamOct2 * 3.8 + 1.2);
  float surfWave = surf1 * 0.66 + surf2 * 0.34;
  float wallCollar = smoothstep(0.76, 0.99, vShoreMask) * (0.55 + 0.45 * dualFoam);
  float shoreFoam = smoothstep(0.30, 0.92, vShoreMask * (0.72 + uRoughness01 * 0.68) * (0.52 + 0.68 * surfWave))
                  * smoothstep(0.22, 0.66, dualFoam + vShoreMask * 0.45);
  shoreFoam = max(shoreFoam, wallCollar * (0.65 + uRoughness01 * 0.35));

  float totalFoam = clamp((whitecap * 0.85 + shoreFoam * 0.94) * uFoamIntensity, 0.0, 0.96);
  vec3 foamTint = mix(vec3(0.55, 0.64, 0.76) * (0.58 + uMoonIntensity * 0.55), vec3(0.95, 0.97, 0.99), uDayFactor);
  color = mix(color, foamTint, totalFoam);

  // Seamless FogExp2 matching when uFogDensity > 0, else linear smoothstep fallback
  float fogFactor = (uFogDensity > 0.0)
    ? (1.0 - exp(-pow(uFogDensity * camDist, 2.0)))
    : smoothstep(uFogNear, max(uFogFar, uFogNear + 1.0), camDist);
  fogFactor = clamp(fogFactor, 0.0, 1.0);
  color = mix(color, uFogColor, fogFactor);

  gl_FragColor = vec4(color, 1.0);
}
`;

export interface SeaLightingParams {
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  moonDir: THREE.Vector3;
  moonColor: THREE.Color;
  moonIntensity: number;
  skyHorizon: THREE.Color;
  skyZenith: THREE.Color;
  fogColor: THREE.Color;
  fogNear: number;
  fogFar: number;
  fogDensity?: number;
  dayFactor: number;
}

/**
 * Dynamic 3D Gerstner-wave Ionian Sea surrounding Catania's eastern Lungomare
 * (Piazza Europa / Ognina) and southern Porto di Catania breakwater.
 */
export class IonianSea {
  readonly group = new THREE.Group();
  readonly mesh: THREE.Mesh;
  private material: THREE.ShaderMaterial;
  private curWaveAmp = 0.35;
  private curWaveFreq = 1.0;
  private curSteepness = 0.4;
  private curRoughness = 0.3;
  private curWaveDirX = -0.88;
  private curWaveDirZ = 0.46;
  private elapsed = 0;

  constructor(isSoftwareGl = false) {
    this.group.userData.excludeFromGtao = true;

    // Angled East Lungomare coastline point & seaward outward unit normal (+local X in LUNGOMARE_FRAME)
    const eastCoastOrigin = lungomareLocalToWorld(LUNGOMARE_METRICS.coastX, -546.0);
    const eastCoastNormalX = LUNGOMARE_FRAME.cos;
    const eastCoastNormalZ = -LUNGOMARE_FRAME.sin;

    this.material = new THREE.ShaderMaterial({
      vertexShader: SEA_VERTEX_SHADER,
      fragmentShader: SEA_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uWaveAmp: { value: this.curWaveAmp },
        uWaveFreq: { value: this.curWaveFreq },
        uSteepness: { value: this.curSteepness },
        uWaveDir: { value: new THREE.Vector2(this.curWaveDirX, this.curWaveDirZ) },
        uEastCoastOrigin: { value: new THREE.Vector2(eastCoastOrigin.x, eastCoastOrigin.z) },
        uEastCoastNormal: { value: new THREE.Vector2(eastCoastNormalX, eastCoastNormalZ) },
        uCoastZ: { value: PORTO_COASTLINE_Z },
        uRoughness01: { value: this.curRoughness },
        uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.4) },
        uSunColor: { value: new THREE.Color(0xfff4d6) },
        uSunIntensity: { value: 1.0 },
        uMoonDir: { value: new THREE.Vector3(-0.4, 0.5, -0.5) },
        uMoonColor: { value: new THREE.Color(0xc8dcff) },
        uMoonIntensity: { value: 0.0 },
        uSkyHorizon: { value: new THREE.Color(0xbcd8eb) },
        uSkyZenith: { value: new THREE.Color(0x4b89c8) },
        uFogColor: { value: new THREE.Color(0xc8dcf0) },
        uFogNear: { value: 380 },
        uFogFar: { value: 1400 },
        uFogDensity: { value: 0.0 },
        uFoamIntensity: { value: isSoftwareGl ? 0.25 : 0.85 },
        uDayFactor: { value: 1.0 },
      },
    });

    const segMul = isSoftwareGl ? 0.5 : 1.0;
    const addSeaPatch = (
      parent: THREE.Object3D,
      x0: number,
      x1: number,
      z0: number,
      z1: number,
      segX: number,
      segZ: number,
    ) => {
      const w = x1 - x0;
      const d = z1 - z0;
      const geo = new THREE.PlaneGeometry(
        w,
        d,
        Math.max(8, Math.round(segX * segMul)),
        Math.max(8, Math.round(segZ * segMul)),
      );
      geo.rotateX(-Math.PI / 2);
      geo.computeBoundingSphere();
      if (geo.boundingSphere) geo.boundingSphere.radius += 6;
      const mesh = new THREE.Mesh(geo, this.material);
      mesh.name = 'ionian-sea';
      mesh.userData.excludeFromGtao = true;
      mesh.position.set((x0 + x1) * 0.5, SEA_MEAN_Y, (z0 + z1) * 0.5);
      mesh.frustumCulled = true;
      parent.add(mesh);
      return mesh;
    };

    // Mount East Ionian Sea aligned flush to LUNGOMARE_FRAME's true 27.9° NNE basalt coastline
    const eastSeaGroup = new THREE.Group();
    const fPos = frameGroupPosition(LUNGOMARE_FRAME);
    eastSeaGroup.position.set(fPos.x, 0, fPos.z);
    eastSeaGroup.rotation.y = LUNGOMARE_FRAME.yaw;
    this.group.add(eastSeaGroup);

    const localCoastX = LUNGOMARE_METRICS.coastX - 0.5;
    // 1. East Coastal Strip (San Giovanni Li Cuti -> Piazza Europa -> Ognina -> Scogliera / Aci Castello)
    this.mesh = addSeaPatch(eastSeaGroup, localCoastX, localCoastX + 1200, -4800, 1400, 72, 180);
    this.mesh.name = 'ionian-sea';
    // 2. East Far Ionian Horizon Ocean
    addSeaPatch(eastSeaGroup, localCoastX + 1200, localCoastX + 5200, -5600, 3600, 32, 54);

    // 3. South Coastal Sea (Porto di Catania / Playa di Catania / Golfo di Catania)
    const cz = PORTO_COASTLINE_Z - 0.5;
    addSeaPatch(this.group, -2400, 3200, cz, cz + 4000, 110, 80);

    // Southern Porto di Catania basalt seawall & volcanic breakwater boulders along z = PORTO_COASTLINE_Z
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x45464c, roughness: 0.93 });
    const portoWall = new THREE.Mesh(new THREE.BoxGeometry(2200, 2.4, 3.4), wallMat);
    portoWall.position.set(550, -0.58, PORTO_COASTLINE_Z + 0.4);
    portoWall.receiveShadow = true;
    this.group.add(portoWall);

    const rockGeo = new THREE.DodecahedronGeometry(3.4, 1);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x35373d, roughness: 0.96 });
    const rockCount = 56;
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    rockInst.frustumCulled = false;
    const pos = new THREE.Vector3();
    const euler = new THREE.Euler();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const mat4 = new THREE.Matrix4();
    let seed = 7319;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < rockCount; i++) {
      const rx = -400 + i * 34.0 + (rand() - 0.5) * 10;
      const rz = PORTO_COASTLINE_Z + 3.2 + rand() * 8.5;
      pos.set(rx, -1.25 + rand() * 0.45, rz);
      euler.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
      quat.setFromEuler(euler);
      scale.set(0.9 + rand() * 1.2, 0.35 + rand() * 0.45, 0.8 + rand() * 1.1);
      mat4.compose(pos, quat, scale);
      rockInst.setMatrixAt(i, mat4);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    this.group.add(rockInst);
  }

  /** Tune shader detail/foam intensity for quality presets without altering coastline geometry */
  setQuality(preset: 'performance' | 'alto' | 'ultra') {
    const foamByPreset: Record<'performance' | 'alto' | 'ultra', number> = {
      performance: 0.25,
      alto: 0.85,
      ultra: 1.0,
    };
    this.material.uniforms.uFoamIntensity.value = foamByPreset[preset];
  }

  /** Advance Gerstner swells smoothly in sync with Catania real wave height, period & lighting */
  update(dt: number, env: EffectiveCataniaEnvironment, lighting: SeaLightingParams, immediate = false) {
    this.elapsed += dt;
    const w = env.weather;
    const k = immediate ? 1 : damp(1.8, dt);

    // Map real significant wave height (0.05..4.5 m) into physically expressive 3D Gerstner swell amplitude
    const targetAmp = clamp(0.11 + w.waveHeightM * 0.46, 0.10, 2.05);
    const targetRough = clamp((w.waveHeightM - 0.20) / 2.6, 0, 1);
    const targetSteep = clamp(0.24 + targetRough * 0.62, 0.24, 0.88);
    // Shorter wave period or stronger wind accelerates chop speed
    const targetFreq = clamp(5.8 / Math.max(w.wavePeriodS, 2.8) + w.windSpeedKmh * 0.011, 0.65, 2.15);

    // Meteorological wave origin (degrees from North: 90 = from East/Ionio -> travels West -X toward Catania!)
    const rad = (w.waveDirectionDeg * Math.PI) / 180;
    const dirX = -Math.sin(rad);
    const dirZ = Math.cos(rad);

    this.curWaveAmp = lerp(this.curWaveAmp, targetAmp, k);
    this.curRoughness = lerp(this.curRoughness, targetRough, k);
    this.curSteepness = lerp(this.curSteepness, targetSteep, k);
    this.curWaveFreq = lerp(this.curWaveFreq, targetFreq, k);
    this.curWaveDirX = lerp(this.curWaveDirX, dirX, k);
    this.curWaveDirZ = lerp(this.curWaveDirZ, dirZ, k);

    const u = this.material.uniforms;
    u.uTime.value = this.elapsed;
    u.uWaveAmp.value = this.curWaveAmp;
    u.uWaveFreq.value = this.curWaveFreq;
    u.uSteepness.value = this.curSteepness;
    u.uRoughness01.value = this.curRoughness;
    (u.uWaveDir.value as THREE.Vector2).set(this.curWaveDirX, this.curWaveDirZ).normalize();

    (u.uSunDir.value as THREE.Vector3).copy(lighting.sunDir);
    (u.uSunColor.value as THREE.Color).copy(lighting.sunColor);
    u.uSunIntensity.value = lighting.sunIntensity;
    (u.uMoonDir.value as THREE.Vector3).copy(lighting.moonDir);
    (u.uMoonColor.value as THREE.Color).copy(lighting.moonColor);
    u.uMoonIntensity.value = lighting.moonIntensity;
    (u.uSkyHorizon.value as THREE.Color).copy(lighting.skyHorizon);
    (u.uSkyZenith.value as THREE.Color).copy(lighting.skyZenith);
    (u.uFogColor.value as THREE.Color).copy(lighting.fogColor);
    u.uFogNear.value = lighting.fogNear;
    u.uFogFar.value = lighting.fogFar;
    u.uFogDensity.value = lighting.fogDensity ?? 0.0;
    u.uDayFactor.value = lighting.dayFactor;
  }
}
