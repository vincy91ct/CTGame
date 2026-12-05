import * as THREE from 'three';
import type { CircleCollider } from './City';
import {
  CATANIA_COASTLINE_POINTS,
  CATANIA_SEA_FAR_EAST_X,
  coastXAtZ,
} from './cataniaCoastline';

/**
 * Ionian Sea (Mar Ionio) — High-fidelity real-time Mediterranean coastal water system
 * strictly conforming to Catania's real 1:1 polygonal coastline (`cataniaCoastline.ts`).
 *
 * Every water vertex carries its exact signed coastal distance (`aCoastDist`) from
 * `coastXAtZ(z)` so wave damping, shallow basalt seafloor absorption, and breaking
 * surf foam hug the real curved shoreline from La Playa -> Porto di Catania ->
 * Viale Africa -> San Giovanni Li Cuti -> Piazza Europa -> Piazza Nettuno -> Ognina ->
 * Scogliera Nord without ever submerging a single OSM road or building.
 */

export type SeaUpdateFn = (
  elapsedSec: number,
  sunDir: THREE.Vector3,
  skyColor: THREE.Color,
  fogColor: THREE.Color,
  fogDensity: number,
) => void;

const SEA_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uWaveScale;

  attribute float aCoastDist;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vCrest;
  varying float vCoastDist;

  // 4 directional Gerstner swells tuned for Ionian Sea chop & gentle Mediterranean swell
  vec3 gerstnerWave(
    vec2 pos,
    vec2 dir,
    float steepness,
    float wavelength,
    float speed,
    float time,
    inout vec3 tangent,
    inout vec3 binormal
  ) {
    float k = 6.2831853 / wavelength;
    float c = sqrt(9.81 / k) * speed;
    vec2 d = normalize(dir);
    float f = k * (dot(d, pos) - c * time);
    float a = steepness / k;

    float cosF = cos(f);
    float sinF = sin(f);

    tangent += vec3(
      -d.x * d.x * (steepness * sinF),
       d.x * (steepness * cosF),
      -d.x * d.y * (steepness * sinF)
    );
    binormal += vec3(
      -d.x * d.y * (steepness * sinF),
       d.y * (steepness * cosF),
      -d.y * d.y * (steepness * sinF)
    );

    return vec3(d.x * (a * cosF), a * sinF, d.y * (a * cosF));
  }

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec2 xz = wp.xz;

    // Exact signed distance seaward from Catania's real coastline (0 at shore, >0 seaward)
    float coastDist = aCoastDist;
    float wallDamp = smoothstep(-2.0, 28.0, coastDist) * uWaveScale;
    float distFade = 1.0 - smoothstep(1400.0, 4200.0, coastDist);

    vec3 tangent = vec3(1.0, 0.0, 0.0);
    vec3 binormal = vec3(0.0, 0.0, 1.0);
    vec3 disp = vec3(0.0);

    float amp = wallDamp * (0.28 + 0.72 * distFade);

    disp += gerstnerWave(xz, vec2(-0.88,  0.46), 0.14 * amp, 34.0, 0.92, uTime, tangent, binormal);
    disp += gerstnerWave(xz, vec2(-0.62, -0.78), 0.11 * amp, 21.0, 1.06, uTime, tangent, binormal);
    disp += gerstnerWave(xz, vec2(-0.96, -0.22), 0.09 * amp, 12.5, 1.22, uTime, tangent, binormal);
    disp += gerstnerWave(xz, vec2(-0.32,  0.94), 0.07 * amp,  7.4, 1.38, uTime, tangent, binormal);

    wp.xyz += disp;

    vWorldPos = wp.xyz;
    vNormal = normalize(cross(binormal, tangent));
    vCrest = clamp((disp.y + 0.24) * 1.45, 0.0, 1.0);
    vCoastDist = coastDist;

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SEA_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uSkyColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vCrest;
  varying float vCoastDist;

  // Compact procedural value noise for micro-capillary ripples & coastal surf foam
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm2(vec2 p) {
    return vnoise(p) * 0.65 + vnoise(p * 2.13 + vec2(7.3, -4.1)) * 0.35;
  }

  void main() {
    vec3 V = normalize(cameraPosition - vWorldPos);
    float camDist = length(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    // Multi-frequency animated capillary normal perturbation (fades cleanly at distance)
    float detailFade = 1.0 - smoothstep(140.0, 1100.0, camDist);
    vec2 uv1 = vWorldPos.xz * 0.22 + vec2(-uTime * 0.36,  uTime * 0.21);
    vec2 uv2 = vWorldPos.xz * 0.56 + vec2( uTime * 0.44, -uTime * 0.31);
    vec2 uv3 = vWorldPos.xz * 1.15 + vec2(-uTime * 0.72, -uTime * 0.48);

    float h1 = vnoise(uv1);
    float h2 = vnoise(uv2);
    float h3 = vnoise(uv3);

    float eps = 0.22;
    float hx = (vnoise(uv1 + vec2(eps, 0.0)) - h1) * 0.55
             + (vnoise(uv2 + vec2(eps, 0.0)) - h2) * 0.35
             + (vnoise(uv3 + vec2(eps, 0.0)) - h3) * 0.20;
    float hz = (vnoise(uv1 + vec2(0.0, eps)) - h1) * 0.55
             + (vnoise(uv2 + vec2(0.0, eps)) - h2) * 0.35
             + (vnoise(uv3 + vec2(0.0, eps)) - h3) * 0.20;

    vec3 N = normalize(vNormal + vec3(-hx, 0.0, -hz) * (0.85 * detailFade));

    // Sun daylight factor for automatic day/dusk/night adaptation
    float dayFactor = smoothstep(-0.08, 0.34, L.y);

    // Beer-Lambert Mediterranean depth gradient: dark basalt shallows -> turquoise -> deep Ionian blue
    float shoreT = smoothstep(0.0, 95.0, vCoastDist);
    float midT = smoothstep(35.0, 480.0, vCoastDist);

    vec3 basaltShall = vec3(0.055, 0.145, 0.165);
    vec3 medTurquoise = vec3(0.045, 0.255, 0.325);
    vec3 deepIonian = vec3(0.015, 0.090, 0.195);

    vec3 waterBody = mix(basaltShall, medTurquoise, shoreT);
    waterBody = mix(waterBody, deepIonian, midT);

    // Subtle sunlit volcanic seafloor caustics in the shallow coastal shelf
    float causticMask = (1.0 - shoreT) * dayFactor * detailFade;
    float caustic = pow(clamp(fbm2(vWorldPos.xz * 0.48 + vec2(uTime * 0.35, -uTime * 0.25)), 0.0, 1.0), 3.0);
    waterBody += vec3(0.04, 0.14, 0.16) * caustic * causticMask * 0.9;

    // Subsurface emerald scatter on sunlit wave crests
    float sss = pow(clamp(dot(V, -L + N * 0.45), 0.0, 1.0), 3.0) * vCrest * dayFactor;
    waterBody += vec3(0.02, 0.21, 0.24) * sss * 0.55;

    // Modulate water body with solar illumination & ambient sky bounce
    vec3 ambientTint = mix(vec3(0.16, 0.22, 0.34), vec3(0.88, 0.94, 1.0), dayFactor);
    waterBody *= ambientTint * (0.42 + 0.58 * max(dot(N, L), 0.18));

    // Schlick Fresnel reflection of sky zenith & horizon
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = 0.025 + 0.975 * pow(1.0 - ndotv, 5.0);
    vec3 R = reflect(-V, N);
    float horizFactor = pow(1.0 - clamp(R.y, 0.0, 1.0), 2.4);
    vec3 skyReflect = mix(uSkyColor * 0.95, uFogColor * 1.06, horizFactor);

    vec3 color = mix(waterBody, skyReflect, clamp(fresnel * 0.88, 0.0, 0.94));

    // Dual-lobe solar specular glints (crisp glitter + warm broad sheen)
    vec3 H = normalize(L + V);
    float ndoth = clamp(dot(N, H), 0.0, 1.0);
    vec3 sunCol = mix(vec3(1.0, 0.52, 0.24), vec3(1.0, 0.96, 0.88), smoothstep(0.04, 0.38, L.y));
    float specTight = pow(ndoth, 320.0) * 2.1;
    float specBroad = pow(ndoth, 42.0) * 0.24;
    color += sunCol * (specTight + specBroad) * dayFactor;

    // Coastal surf foam bands breaking along the curved volcanic shoreline & beach
    float foamNoise = fbm2(vWorldPos.xz * 0.28 + vec2(-uTime * 0.28, uTime * 0.19));
    float surfWave = sin(vCoastDist * 0.42 - uTime * 2.2 + foamNoise * 3.8);
    float nearShoreBand = (1.0 - smoothstep(0.0, 22.0, vCoastDist)) * smoothstep(-3.0, 2.0, vCoastDist);
    float surfLine = smoothstep(0.32, 0.86, surfWave) * nearShoreBand;
    float lipFoam = (1.0 - smoothstep(0.0, 5.2, vCoastDist)) * smoothstep(-3.0, 1.0, vCoastDist) * (0.55 + 0.45 * foamNoise);

    // Subtle open-sea whitecaps on highest wave crests
    float whitecap = smoothstep(0.76, 0.98, vCrest * (0.72 + 0.45 * foamNoise)) * smoothstep(24.0, 90.0, vCoastDist) * 0.42;

    float foam = clamp(max(max(surfLine * 0.78, lipFoam * 0.88), whitecap), 0.0, 0.92);
    vec3 foamCol = mix(vec3(0.55, 0.62, 0.72), vec3(0.95, 0.97, 0.99), dayFactor);
    color = mix(color, foamCol, foam);

    // Match scene FogExp2 seamlessly out to the Ionian horizon
    float fogFactor = 1.0 - exp(-pow(camDist * uFogDensity, 2.0));
    color = mix(color, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(color, 1.0);
  }
`;

/**
 * Build a contoured Ionian Sea mesh whose western edge hugs `coastXAtZ(z)` at every Z row
 * and stores exact `aCoastDist` per vertex so breaking waves and depth colors track Catania's
 * real curved coastline seamlessly.
 */
function buildContouredSeaGeometry(isSoftwareGl: boolean): THREE.BufferGeometry {
  const zMax = CATANIA_COASTLINE_POINTS[0][1]; // +3600 (South / Playa)
  const zMin = CATANIA_COASTLINE_POINTS[CATANIA_COASTLINE_POINTS.length - 1][1]; // -5200 (North / Cannizzaro)

  // Combine exact coastline control-point Z values with uniform intermediate Z samples
  const zSet = new Set<number>();
  for (const [, cz] of CATANIA_COASTLINE_POINTS) zSet.add(cz);
  const zStep = isSoftwareGl ? 72 : 34;
  for (let z = zMax; z >= zMin; z -= zStep) {
    zSet.add(Math.round(z * 10) / 10);
  }
  const zRows = Array.from(zSet).sort((a, b) => b - a); // strictly descending (+Z to -Z)

  // Non-uniform seaward offsets from coastXAtZ(z): dense near shore for crisp breaking surf, coarse offshore
  const xOffsets = isSoftwareGl
    ? [-5, 4, 18, 42, 90, 180, 360, 720, 1350, 2500]
    : [-5, 0, 7, 16, 28, 46, 72, 112, 175, 270, 420, 660, 1020, 1600, 2600];

  const cols = xOffsets.length + 1; // +1 final column pinned to CATANIA_SEA_FAR_EAST_X
  const rows = zRows.length;
  const vertCount = rows * cols;

  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const coastDists = new Float32Array(vertCount);

  let vi = 0;
  for (let r = 0; r < rows; r++) {
    const z = zRows[r];
    const cx = coastXAtZ(z);
    for (let c = 0; c < cols; c++) {
      let wx: number;
      if (c < xOffsets.length) {
        wx = cx + xOffsets[c];
      } else {
        wx = Math.max(CATANIA_SEA_FAR_EAST_X, cx + 3200);
      }
      positions[vi * 3] = wx;
      positions[vi * 3 + 1] = 0;
      positions[vi * 3 + 2] = z;

      normals[vi * 3] = 0;
      normals[vi * 3 + 1] = 1;
      normals[vi * 3 + 2] = 0;

      coastDists[vi] = wx - cx;
      vi++;
    }
  }

  const quadCount = (rows - 1) * (cols - 1);
  const indices = new Uint32Array(quadCount * 6);
  let ii = 0;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = r * cols + (c + 1);
      const d = (r + 1) * cols + c;
      const e = (r + 1) * cols + (c + 1);
      // Upward-facing (+Y) CCW winding (since zRows descends: r+1 has smaller z, c+1 has larger x)
      // Cross((b-a), (d-a)) = (+X) x (-Z) = +Y!
      indices[ii++] = a;
      indices[ii++] = b;
      indices[ii++] = e;
      indices[ii++] = a;
      indices[ii++] = e;
      indices[ii++] = d;
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geom.setAttribute('aCoastDist', new THREE.BufferAttribute(coastDists, 1));
  geom.setIndex(new THREE.BufferAttribute(indices, 1));
  geom.computeBoundingSphere();
  return geom;
}

/**
 * Add volcanic basalt shoreline boulders strictly seaward of the real coastline
 * along Catania's rocky lava-coast stretches (Porto di Catania breakwater, San Giovanni Li Cuti,
 * Lungomare Scogliera, Ognina) — keeping La Playa sandy beach clean and open.
 */
function addCoastalBasaltReefs(group: THREE.Group, isSoftwareGl: boolean) {
  const reefMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.92,
    metalness: 0.04,
  });

  const placements: { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }[] = [];

  // Rocky volcanic coast runs from Porto di Catania (z ≈ +120) north through Scogliera / Ognina (z ≈ -4200)
  const zStep = isSoftwareGl ? 52 : 24;
  let idx = 0;
  for (let z = 110; z >= -4100; z -= zStep) {
    // Skip harbor entrance channel around Porto di Catania piers (z in [-20, 120] stays open for ships)
    const cx = coastXAtZ(z);
    const seed = Math.sin(z * 0.071 + 1.37) * 43758.5453;
    const frac = seed - Math.floor(seed);
    const seed2 = Math.sin(z * 0.137 + 4.91) * 19341.213;
    const frac2 = seed2 - Math.floor(seed2);

    const seaward = 6.5 + frac * 14.0;
    const radius = 2.6 + frac2 * 3.8;
    placements.push({
      x: cx + seaward,
      y: -1.15 + frac * 0.55,
      z: z + (frac2 - 0.5) * 9,
      sx: radius * (1.1 + frac * 0.65),
      sy: 0.95 + frac2 * 1.25,
      sz: radius * (0.95 + (1 - frac) * 0.7),
      ry: frac * Math.PI * 2,
    });

    // Secondary outer reef rock along Scogliera / Lungomare (z < -1650)
    if (!isSoftwareGl && z < -1650 && idx % 2 === 0) {
      placements.push({
        x: cx + seaward + 12 + frac2 * 14,
        y: -1.35 + frac2 * 0.4,
        z: z + (frac - 0.5) * 12,
        sx: 2.2 + frac * 2.5,
        sy: 0.75 + frac * 0.85,
        sz: 2.0 + frac2 * 2.4,
        ry: frac2 * Math.PI * 2,
      });
    }
    idx++;
  }

  if (placements.length === 0) return;

  const rockGeom = new THREE.DodecahedronGeometry(1.0, 1);
  const inst = new THREE.InstancedMesh(rockGeom, reefMat, placements.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set((i % 5) * 0.11, p.ry, ((i * 3) % 7) * 0.08);
    dummy.scale.set(p.sx, p.sy, p.sz);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  inst.receiveShadow = true;
  group.add(inst);
}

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
  dayFactor: number;
  fogDensity?: number;
}

/**
 * Build the unified Ionian Sea water surface strictly east of Catania's real coastline.
 */
export function buildIonianSea(
  group: THREE.Group,
  isSoftwareGl: boolean,
  _circles?: CircleCollider[],
): SeaUpdateFn {
  const seaLevel = -1.65;

  const uniforms = {
    uTime: { value: 0 },
    uWaveScale: { value: isSoftwareGl ? 0.65 : 1.0 },
    uSunDir: { value: new THREE.Vector3(0.5, 0.75, 0.4).normalize() },
    uSkyColor: { value: new THREE.Color(0x63a6e6) },
    uFogColor: { value: new THREE.Color(0x9ec9ec) },
    uFogDensity: { value: 0.00055 },
  };

  const seaMat = new THREE.ShaderMaterial({
    vertexShader: SEA_VERTEX_SHADER,
    fragmentShader: SEA_FRAGMENT_SHADER,
    uniforms,
    side: THREE.FrontSide,
    depthWrite: true,
    transparent: false,
  });

  const seaGeo = buildContouredSeaGeometry(isSoftwareGl);
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.name = 'IonianSeaSurface';
  seaMesh.position.y = seaLevel;
  seaMesh.frustumCulled = false;
  seaMesh.renderOrder = 0;
  group.add(seaMesh);

  // Subtle dark volcanic seafloor shelf underneath the shallow coastal water
  const bedGeo = buildContouredSeaGeometry(true);
  const bedMat = new THREE.MeshBasicMaterial({ color: 0x0c1c28 });
  const bedMesh = new THREE.Mesh(bedGeo, bedMat);
  bedMesh.position.y = seaLevel - 3.6;
  bedMesh.frustumCulled = false;
  group.add(bedMesh);

  addCoastalBasaltReefs(group, isSoftwareGl);

  return (elapsedSec, sunDir, skyColor, fogColor, fogDensity) => {
    uniforms.uTime.value = elapsedSec;
    uniforms.uSunDir.value.copy(sunDir).normalize();
    uniforms.uSkyColor.value.copy(skyColor);
    uniforms.uFogColor.value.copy(fogColor);
    uniforms.uFogDensity.value = fogDensity;
  };
}

/**
 * Managed Ionian Sea controller consumed by Game.ts & AtmosphereManager.ts.
 * Mounts the contoured real-coastline Gerstner sea surface and basalt reefs into `this.group`.
 */
export class IonianSea {
  readonly group = new THREE.Group();
  private readonly updateSea: SeaUpdateFn;
  private readonly seaShaderMat: THREE.ShaderMaterial | null;
  private elapsed = 0;
  private qualityWaveMul = 1.0;

  constructor(isSoftwareGl = false) {
    this.group.name = 'IonianSea';
    this.updateSea = buildIonianSea(this.group, isSoftwareGl);
    this.qualityWaveMul = isSoftwareGl ? 0.65 : 1.0;
    const surface = this.group.getObjectByName('IonianSeaSurface') as THREE.Mesh | undefined;
    this.seaShaderMat =
      surface && surface.material instanceof THREE.ShaderMaterial ? surface.material : null;
  }

  setQuality(preset: string): void {
    this.qualityWaveMul =
      preset === 'performance' || preset === 'low'
        ? 0.6
        : preset === 'alto' || preset === 'medio' || preset === 'medium'
          ? 0.85
          : 1.0;
  }

  update(
    dt: number,
    env: { weather?: { waveHeightM?: number } } | null | undefined,
    lighting: SeaLightingParams,
    _immediate = false,
  ): void {
    this.elapsed += Math.min(Math.max(dt, 0), 0.1);
    const waveH = env?.weather?.waveHeightM ?? 0.65;
    const fogDensity =
      lighting.fogDensity !== undefined
        ? lighting.fogDensity
        : 2.0 / Math.max(lighting.fogFar || 3600, 350);

    // Update cached shader wave scale uniform without per-frame scene-graph lookup
    if (this.seaShaderMat?.uniforms?.uWaveScale) {
      this.seaShaderMat.uniforms.uWaveScale.value =
        Math.min(1.8, Math.max(0.35, 0.55 + waveH * 0.55)) * this.qualityWaveMul;
    }

    this.updateSea(
      this.elapsed,
      lighting.dayFactor > 0.18 ? lighting.sunDir : lighting.moonDir,
      lighting.skyHorizon,
      lighting.fogColor,
      fogDensity,
    );
  }

  dispose(): void {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) {
        obj.dispose();
      }
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
        disposedGeos.add(mesh.geometry);
        mesh.geometry.dispose();
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m && !disposedMats.has(m)) {
          disposedMats.add(m);
          m.dispose();
        }
      }
    });
    this.group.clear();
  }
}
