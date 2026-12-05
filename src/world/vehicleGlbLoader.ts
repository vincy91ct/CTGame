import * as THREE from 'three';
import type { BuiltCar, CarType } from './CarFactory';
import { preloadDashboardGlb } from './dashboardGlbLoader';
import { getSharedGltfLoader } from './sharedGltfLoader';

export type GlbModelKey =
  | 'police'
  | 'sports'
  | 'gtr'
  | 'ambulance'
  | 'taxi'
  | 'bmw'
  | 'chevrolet'
  | 'lambo'
  | 'motorcycle'
  | 'scooter'
  | 'bus_city'
  | 'bus_montreal'
  | 'truck'
  | 'firetruck'
  | 'van';

export type GlbBackedCarType =
  | 'police'
  | 'sports'
  | 'gtr'
  | 'ambulance'
  | 'taxi'
  | 'sedan'
  | 'lambo'
  | 'motorcycle'
  | 'scooter'
  | 'bus'
  | 'truck'
  | 'firetruck'
  | 'van';

export interface GlbVehicleSpec {
  readonly key: GlbModelKey;
  /** Target length in BuiltCar local space (multiplied by VEHICLE_VISUAL_SCALE for 1:1 world meters) */
  readonly targetLength: number;
  /** Optional Y-axis pre-rotation (radians) applied before bounding-box normalization so front faces +Z */
  readonly preRotateY?: number;
  /** Curated metallic/gloss paint variants; index 0 preserves the model's original finish */
  readonly paintVariants: readonly number[];
  /** True if traffic/parked spawns should cycle across paintVariants */
  readonly allowTrafficRepaint: boolean;
  /** Exhaust flame local X offsets & height aligned to rear bumper/muffler */
  readonly exhaustOffsetsX: readonly number[];
  readonly exhaustY: number;
  /** True when the GLB preserves embedded diffuse maps on its primary body */
  readonly texturedBody?: boolean;
  /** Optional 1st-person driver seat Y target (defaults to CarFactory base) */
  readonly seatY?: number;
  /** Optional 1st-person driver seat Z target (for two-wheel vehicles) */
  readonly seatZ?: number;
  /** Base procedural seatY in CarFactory before GLB adjustment (for aligning interiorGroup) */
  readonly baseSeatY?: number;
  /** Two-wheel rider & handlebar alignment inside leanGroup */
  readonly isTwoWheel?: boolean;
  readonly riderPos?: { readonly x: number; readonly y: number; readonly z: number };
  readonly steerPos?: { readonly x: number; readonly y: number; readonly z: number };
  /** Optional chassis width override (keeps narrow lane clearance on wide-mirror scooters) */
  readonly colliderWidthOverride?: number;
}

export const GLB_VEHICLE_SPECS: Readonly<Record<GlbModelKey, GlbVehicleSpec>> = {
  police: {
    key: 'police',
    targetLength: 4.65, // W ~2.22 m, H ~1.54 m (with lightbar), L 4.65 m
    paintVariants: [0xeff2f6], // Authentic Quaternius black & white cruiser livery
    allowTrafficRepaint: false,
    exhaustOffsetsX: [-0.45, 0.45],
    exhaustY: 0.36,
    seatY: 1.32,
    baseSeatY: 1.46,
  },
  sports: {
    key: 'sports',
    targetLength: 4.55, // W ~2.17 m, H ~1.39 m, L 4.55 m
    paintVariants: [
      0xedf1f6, // 0: Original Pearl White
      0xd82828, // 1: Rosso Corsa
      0xf2be22, // 2: Giallo Modena
      0x1d66d4, // 3: Blu Elettrico
      0xeb5e1e, // 4: Arancio Etna
      0x454e5c, // 5: Grigio Grafite
      0x1e965a, // 6: Verde Smeraldo
      0x1a1e26, // 7: Nero Ossidiana
    ],
    allowTrafficRepaint: true,
    exhaustOffsetsX: [-0.48, 0.48],
    exhaustY: 0.35,
    seatY: 1.22,
    baseSeatY: 1.46,
  },
  gtr: {
    key: 'gtr',
    targetLength: 4.71, // Real R35 GT-R 1:1 (4.71m L, 1.84m W, 1.40m H)
    paintVariants: [
      0x1f4da8, // 0: Original Bayside Blue
      0xeef2f7, // 1: Pearl White
      0x4b525c, // 2: Gun Metallic
      0xc71d27, // 3: Vibrant Red
      0x3f2166, // 4: Midnight Purple
      0xb6bec9, // 5: Ultimate Silver
      0xe0581b, // 6: Blaze Orange
      0x181c22, // 7: Jet Black
    ],
    allowTrafficRepaint: true,
    exhaustOffsetsX: [-0.52, 0.52],
    exhaustY: 0.33,
    seatY: 1.20,
    baseSeatY: 1.46,
  },
  ambulance: {
    key: 'ambulance',
    targetLength: 5.05, // W ~2.33 m, H ~2.52 m, L 5.05 m (118 Ducato ambulance)
    paintVariants: [0xffffff], // Original embedded Ambulance texture
    allowTrafficRepaint: false,
    exhaustOffsetsX: [-0.52, 0.52],
    exhaustY: 0.38,
    texturedBody: true,
    seatY: 1.82,
    baseSeatY: 1.92,
  },
  taxi: {
    key: 'taxi',
    targetLength: 4.65, // W ~1.99 m, H ~1.44 m (with roof sign), L 4.65 m
    paintVariants: [0xf2be24], // Authentic Taxi Yellow
    allowTrafficRepaint: false,
    exhaustOffsetsX: [-0.42, 0.42],
    exhaustY: 0.36,
    seatY: 1.32,
    baseSeatY: 1.46,
  },
  bmw: {
    key: 'bmw',
    targetLength: 4.62, // W ~1.97 m, H ~1.39 m, L 4.62 m (Convertible)
    paintVariants: [0xffffff], // Original embedded BMW Convertible texture
    allowTrafficRepaint: false,
    exhaustOffsetsX: [-0.46, 0.46],
    exhaustY: 0.34,
    texturedBody: true,
    seatY: 1.20,
    baseSeatY: 1.46,
  },
  chevrolet: {
    key: 'chevrolet',
    targetLength: 4.68, // W ~2.29 m, H ~1.45 m, L 4.68 m (Chevrolet Coupe)
    paintVariants: [
      0xa81c24, // 0: Original Crimson Red
      0xedf1f6, // 1: Summit White
      0x1c4594, // 2: Hyper Blue Metallic
      0xf0be24, // 3: Rally Yellow
      0x4c535e, // 4: Nightfall Gray
      0xb7bfc9, // 5: Silver Ice
      0x181b21, // 6: Mosaic Black
      0x1e8a55, // 7: Emerald Green
    ],
    allowTrafficRepaint: true,
    exhaustOffsetsX: [-0.48, 0.48],
    exhaustY: 0.34,
    seatY: 1.22,
    baseSeatY: 1.46,
  },
  lambo: {
    key: 'lambo',
    targetLength: 4.78, // Real Lamborghini Aventador 1:1 (4.78m L, 2.25m W, 1.15m H)
    paintVariants: [0xffffff], // Original embedded Lamborghini Aventador texture
    allowTrafficRepaint: false,
    exhaustOffsetsX: [-0.26, 0.26],
    exhaustY: 0.34,
    texturedBody: true,
    seatY: 1.06,
    baseSeatY: 1.46,
  },
  motorcycle: {
    key: 'motorcycle',
    // Local 2.66m * visualScale 0.84 = 2.23m world length, 0.75m width, 1.18m height (1:1 sport motorcycle)
    targetLength: 2.66,
    preRotateY: Math.PI, // Raw Motorcycle.glb front fairing & handlebars face -Z -> rotate 180° to +Z
    paintVariants: [0xffffff], // Original embedded Motorcycle diffuse texture
    allowTrafficRepaint: false,
    exhaustOffsetsX: [-0.24],
    exhaustY: 0.48,
    texturedBody: true,
    isTwoWheel: true,
    seatY: 1.48,
    seatZ: -0.18,
    riderPos: { x: 0, y: 0.99, z: -0.34 },
    steerPos: { x: 0, y: 0.76, z: 0.63 },
  },
  scooter: {
    key: 'scooter',
    // Local 2.24m * visualScale 0.85 = 1.90m world length, 0.68m body width (1:1 classic Vespa)
    targetLength: 2.24,
    preRotateY: Math.PI / 2, // Raw Vespa.glb front wheel & legshield face -X -> rotate +90° to +Z
    paintVariants: [
      0xf4f5f7, // 0: Original Bianco Perla
      0xd92626, // 1: Rosso Passione
      0x58b8e0, // 2: Celeste Sicilia
      0x5cc4a4, // 3: Verde Menta
      0xf2c938, // 4: Giallo Limone
      0x2658a8, // 5: Blu Mediterraneo
      0xe6643a, // 6: Corallo Etna
      0x4e5662, // 7: Grigio Titanio
    ],
    allowTrafficRepaint: true,
    exhaustOffsetsX: [-0.20],
    exhaustY: 0.34,
    isTwoWheel: true,
    seatY: 1.54,
    seatZ: -0.22,
    riderPos: { x: 0, y: 1.03, z: -0.38 },
    steerPos: { x: 0, y: 1.18, z: 0.20 },
    colliderWidthOverride: 0.88,
  },
  bus_city: {
    key: 'bus_city',
    targetLength: 8.1, // W ~2.58 m, H ~2.51 m, L 8.10 m (1:1 urban city bus)
    paintVariants: [0xffffff], // Original embedded Bus.glb texture
    allowTrafficRepaint: false,
    exhaustOffsetsX: [-0.62, 0.62],
    exhaustY: 0.42,
    texturedBody: true,
    seatY: 1.82,
    baseSeatY: 1.88,
  },
  bus_montreal: {
    key: 'bus_montreal',
    targetLength: 10.2, // W ~2.51 m, H ~2.76 m, L 10.20 m (1:1 transit bus coach)
    preRotateY: 0.8015, // Raw Montreal Bus .glb faces -45.92° from +Z -> align nose-forward +Z
    paintVariants: [
      0xf4f6f9, // 0: Original White + Blue transit livery
      0xeb6a24, // 1: AMTS Arancio Catania
      0x2060b2, // 2: Blu Metropolitano
      0xf2c22e, // 3: Giallo Alibus Fontanarossa
    ],
    allowTrafficRepaint: true,
    exhaustOffsetsX: [-0.62, 0.62],
    exhaustY: 0.42,
    seatY: 1.90,
    baseSeatY: 1.88,
  },
  truck: {
    key: 'truck',
    targetLength: 8.5, // W ~2.13 m, H ~3.08 m, L 8.50 m (1:1 articulated freight cargo truck)
    paintVariants: [
      0xeef1f5, // 0: Original Pearl White haulage fleet
      0x265694, // 1: Blu Tirreno Trasporti
      0xb8382c, // 2: Rosso Sicilia Cargo
      0x444c58, // 3: Grigio Grafite
      0x2b6e49, // 4: Verde Logistica
      0xd98a26, // 5: Ocra Etna
    ],
    allowTrafficRepaint: true,
    exhaustOffsetsX: [-0.78, 0.78],
    exhaustY: 0.44,
    seatY: 1.94,
    baseSeatY: 2.40,
  },
  firetruck: {
    key: 'firetruck',
    targetLength: 6.8, // W ~2.58 m, H ~3.26 m (roof ladder), L 6.80 m (Vigili del Fuoco 115)
    preRotateY: -Math.PI / 2, // Raw Fire Truck.glb cab nose faces +X -> rotate -90° to +Z
    paintVariants: [0xe81c17], // Authentic Vigili del Fuoco Crimson Red
    allowTrafficRepaint: false,
    exhaustOffsetsX: [-0.72, 0.72],
    exhaustY: 0.44,
    seatY: 2.22,
    baseSeatY: 2.40,
  },
  van: {
    key: 'van',
    targetLength: 4.65, // Body W ~2.16 m (2.54 m w/ mirrors), H ~1.99 m, L 4.65 m
    paintVariants: [0xffffff], // Original embedded Van diffuse texture
    allowTrafficRepaint: false,
    exhaustOffsetsX: [-0.48, 0.48],
    exhaustY: 0.34,
    texturedBody: true,
    seatY: 1.56,
    baseSeatY: 1.86,
    colliderWidthOverride: 2.16,
  },
};

export function isGlbVehicleType(type: CarType): type is GlbBackedCarType {
  return (
    type === 'police' ||
    type === 'sports' ||
    type === 'gtr' ||
    type === 'ambulance' ||
    type === 'taxi' ||
    type === 'sedan' ||
    type === 'lambo' ||
    type === 'motorcycle' ||
    type === 'scooter' ||
    type === 'bus' ||
    type === 'truck' ||
    type === 'firetruck' ||
    type === 'van'
  );
}

let sedanAlternator = 0;
let busAlternator = 0;

/**
 * Resolves the concrete GLB model key for a vehicle type:
 * - alternates BMW & Chevrolet for `'sedan'`
 * - alternates `Bus.glb` (`'bus_city'`) & `Montreal Bus .glb` (`'bus_montreal'`) for `'bus'`
 */
export function resolveGlbModelKey(type: GlbBackedCarType): GlbModelKey {
  if (type === 'sedan') {
    const key: GlbModelKey = sedanAlternator % 2 === 0 ? 'bmw' : 'chevrolet';
    sedanAlternator++;
    return key;
  }
  if (type === 'bus') {
    const key: GlbModelKey = busAlternator % 2 === 0 ? 'bus_city' : 'bus_montreal';
    busAlternator++;
    return key;
  }
  return type;
}

const GLB_URLS: Record<GlbModelKey, string> = {
  police: new URL('../assets/vehicles/Police Car by Quaternius - BwwnUrWGmV.glb', import.meta.url).href,
  sports: new URL('../assets/vehicles/Sports Car by Quaternius - 1mkmFkAz5v.glb', import.meta.url).href,
  gtr: new URL('../assets/vehicles/Nissan GTR by David Sirera - a_HKCtYAv2W.glb', import.meta.url).href,
  ambulance: new URL('../assets/vehicles/Ambulance.glb', import.meta.url).href,
  taxi: new URL('../assets/vehicles/Taxi.glb', import.meta.url).href,
  bmw: new URL('../assets/vehicles/BMW.glb', import.meta.url).href,
  chevrolet: new URL('../assets/vehicles/Chevrolet.glb', import.meta.url).href,
  lambo: new URL('../assets/vehicles/Lambo.glb', import.meta.url).href,
  motorcycle: new URL('../assets/vehicles/Motorcycle.glb', import.meta.url).href,
  scooter: new URL('../assets/vehicles/Vespa.glb', import.meta.url).href,
  bus_city: new URL('../assets/vehicles/Bus.glb', import.meta.url).href,
  bus_montreal: new URL('../assets/vehicles/Montreal Bus .glb', import.meta.url).href,
  truck: new URL('../assets/vehicles/Cargo Truck .glb', import.meta.url).href,
  firetruck: new URL('../assets/vehicles/Fire Truck.glb', import.meta.url).href,
  van: new URL('../assets/vehicles/Van.glb', import.meta.url).href,
};

const variantCounters: Record<GlbModelKey, number> = {
  police: 0,
  sports: 0,
  gtr: 0,
  ambulance: 0,
  taxi: 0,
  bmw: 0,
  chevrolet: 0,
  lambo: 0,
  motorcycle: 0,
  scooter: 0,
  bus_city: 0,
  bus_montreal: 0,
  truck: 0,
  firetruck: 0,
  van: 0,
};

/** Cycles paint variant index deterministically (0 = original GLB color, then curated variants). */
export function nextVehiclePaintVariant(key: GlbModelKey): number {
  const spec = GLB_VEHICLE_SPECS[key];
  if (!spec.allowTrafficRepaint || spec.paintVariants.length <= 1) return 0;
  const idx = variantCounters[key] % spec.paintVariants.length;
  variantCounters[key]++;
  return idx;
}

// ============================================================================
// UV-FREE SHARED TAILLIGHT MATERIALS (safe for both textured & non-UV GLBs)
// ============================================================================

const glbTaillightMats: Partial<Record<'normal' | 'brake' | 'off', THREE.MeshStandardMaterial>> = {};

export function getGlbTaillightMaterial(state: 'normal' | 'brake' | 'off'): THREE.MeshStandardMaterial {
  let mat = glbTaillightMats[state];
  if (!mat) {
    if (state === 'brake') {
      mat = new THREE.MeshStandardMaterial({
        color: 0xff2a20,
        emissive: 0xff241a,
        emissiveIntensity: 2.8,
        roughness: 0.18,
        metalness: 0.12,
      });
    } else if (state === 'off') {
      mat = new THREE.MeshStandardMaterial({
        color: 0x3b0c0c,
        emissive: 0x4a0808,
        emissiveIntensity: 0.04,
        roughness: 0.35,
        metalness: 0.12,
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        color: 0xb81616,
        emissive: 0xe61c18,
        emissiveIntensity: 1.25,
        roughness: 0.22,
        metalness: 0.15,
      });
    }
    glbTaillightMats[state] = mat;
  }
  return mat;
}

// ============================================================================
// GEOMETRY NORMALIZATION, WINDING CORRECTION & TRIANGLE SPLITTING HELPERS
// ============================================================================

type BodyPartRole =
  | 'paint'
  | 'glass'
  | 'headlight'
  | 'taillight'
  | 'amber'
  | 'lightbar_left'
  | 'lightbar_right'
  | 'lightbar_center'
  | 'trim';

interface TemplateBodyPart {
  geo: THREE.BufferGeometry;
  role: BodyPartRole;
  sharedMat: THREE.MeshStandardMaterial;
  castShadow: boolean;
}

interface TemplateWheelPart {
  geo: THREE.BufferGeometry;
  sharedMat: THREE.MeshStandardMaterial;
}

interface TemplateWheel {
  parts: TemplateWheelPart[];
  isFront: boolean;
  lx: number;
  ly: number;
  lz: number;
}

interface PreparedGlbVehicleTemplate {
  key: GlbModelKey;
  bodyParts: TemplateBodyPart[];
  /** 4 independent wheels [fl, fr, rl, rr], or empty for single-mesh textured models (Ambulance, BMW) */
  wheels: TemplateWheel[];
  paintMaterials: THREE.MeshStandardMaterial[];
  glassMaterial: THREE.MeshStandardMaterial;
  dims: {
    width: number;
    length: number;
    height: number;
    rearAxleZ: number;
    noseZ: number;
  };
}

/**
 * Reverses triangle winding order on a BufferGeometry. Required after baking a negative-determinant
 * transform matrix (such as mirrored right-side wheels with scale [-1, -1, -1]) so faces point outward.
 */
function flipGeometryWinding(geo: THREE.BufferGeometry): void {
  const idx = geo.index;
  if (idx) {
    const arr = idx.array as Uint16Array | Uint32Array;
    for (let i = 0; i + 2 < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    idx.needsUpdate = true;
  } else {
    const pos = geo.getAttribute('position');
    if (!pos) return;
    const attrNames = Object.keys(geo.attributes);
    for (const name of attrNames) {
      const attr = geo.getAttribute(name);
      const sz = attr.itemSize;
      const arr = attr.array as Float32Array;
      for (let i = 0; i + 2 < attr.count; i += 3) {
        const i1 = (i + 1) * sz;
        const i2 = (i + 2) * sz;
        for (let k = 0; k < sz; k++) {
          const tmp = arr[i1 + k];
          arr[i1 + k] = arr[i2 + k];
          arr[i2 + k] = tmp;
        }
      }
      attr.needsUpdate = true;
    }
  }
  geo.computeVertexNormals();
}

/** Clones mesh geometry into world space, fixing inverted winding on negatively-scaled nodes. */
function cloneMeshToWorldGeometry(mesh: THREE.Mesh): THREE.BufferGeometry {
  const g = mesh.geometry.clone();
  g.applyMatrix4(mesh.matrixWorld);
  if (mesh.matrixWorld.determinant() < 0) {
    flipGeometryWinding(g);
  } else if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  return g;
}

/**
 * Splits a BufferGeometry into two clean non-indexed geometries by testing each triangle's
 * centroid against `predicate(cx, cy, cz)`. Used to separate combined rear wheel axles and
 * Quaternius Police Car's shared roof-beacon / rear-taillight mesh without losing a triangle.
 */
function splitBufferGeometryByPredicate(
  source: THREE.BufferGeometry,
  predicate: (cx: number, cy: number, cz: number) => boolean,
): { pass: THREE.BufferGeometry | null; fail: THREE.BufferGeometry | null } {
  const nonIndexed = source.index ? source.toNonIndexed() : source;
  const posAttr = nonIndexed.getAttribute('position');
  if (!posAttr || posAttr.count < 3) {
    if (nonIndexed !== source) nonIndexed.dispose();
    return { pass: null, fail: null };
  }

  const attrNames = Object.keys(nonIndexed.attributes);
  const passData: Record<string, number[]> = {};
  const failData: Record<string, number[]> = {};
  const itemSizes: Record<string, number> = {};
  for (const name of attrNames) {
    passData[name] = [];
    failData[name] = [];
    itemSizes[name] = nonIndexed.getAttribute(name).itemSize;
  }

  for (let i = 0; i + 2 < posAttr.count; i += 3) {
    const cx = (posAttr.getX(i) + posAttr.getX(i + 1) + posAttr.getX(i + 2)) / 3;
    const cy = (posAttr.getY(i) + posAttr.getY(i + 1) + posAttr.getY(i + 2)) / 3;
    const cz = (posAttr.getZ(i) + posAttr.getZ(i + 1) + posAttr.getZ(i + 2)) / 3;
    const target = predicate(cx, cy, cz) ? passData : failData;

    for (const name of attrNames) {
      const attr = nonIndexed.getAttribute(name);
      const sz = itemSizes[name];
      const arr = target[name];
      for (let v = 0; v < 3; v++) {
        const vi = i + v;
        arr.push(attr.getX(vi));
        if (sz >= 2) arr.push(attr.getY(vi));
        if (sz >= 3) arr.push(attr.getZ(vi));
        if (sz >= 4) arr.push(attr.getW(vi));
      }
    }
  }

  const buildGeo = (buckets: Record<string, number[]>): THREE.BufferGeometry | null => {
    if (buckets.position.length === 0) return null;
    const g = new THREE.BufferGeometry();
    for (const name of attrNames) {
      g.setAttribute(name, new THREE.Float32BufferAttribute(buckets[name], itemSizes[name]));
    }
    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  };

  const result = { pass: buildGeo(passData), fail: buildGeo(failData) };
  if (nonIndexed !== source) nonIndexed.dispose();
  return result;
}

function bakeNormalizedGeo(
  src: THREE.BufferGeometry,
  offsetX: number,
  offsetY: number,
  offsetZ: number,
  scale: number,
): THREE.BufferGeometry {
  const g = src.clone();
  g.translate(offsetX, offsetY, offsetZ);
  g.scale(scale, scale, scale);
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

function getSourceMaterialColor(mat: THREE.Material, fallbackHex: number): THREE.Color {
  const std = mat as THREE.MeshStandardMaterial;
  if (std && std.color instanceof THREE.Color) {
    return std.color.clone();
  }
  return new THREE.Color(fallbackHex);
}

function extractColorMap(origMat: THREE.Material): THREE.Texture | null {
  const std = origMat as THREE.MeshStandardMaterial;
  if (std && std.map) {
    std.map.colorSpace = THREE.SRGBColorSpace;
    std.map.anisotropy = Math.max(std.map.anisotropy ?? 1, 4);
    std.map.needsUpdate = true;
    return std.map;
  }
  return null;
}

function makePolishedPaintMat(
  key: GlbModelKey,
  hexColor: number,
  diffuseMap: THREE.Texture | null = null,
): THREE.MeshStandardMaterial {
  if (diffuseMap) {
    const isAmbulance = key === 'ambulance';
    const isLambo = key === 'lambo';
    const isMoto = key === 'motorcycle';
    const isBus = key === 'bus_city';
    const isVan = key === 'van';
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: diffuseMap,
      roughness: isBus ? 0.36 : isAmbulance || isVan ? 0.34 : isLambo ? 0.22 : isMoto ? 0.30 : 0.28,
      metalness: isBus || isAmbulance || isVan ? 0.14 : isLambo ? 0.36 : isMoto ? 0.24 : 0.28,
      envMapIntensity: isBus ? 0.92 : isAmbulance || isVan ? 0.96 : isMoto ? 1.10 : 1.25,
    });
  }
  const isSporty = key === 'gtr' || key === 'chevrolet' || key === 'sports';
  const isScooter = key === 'scooter';
  const isTransitBus = key === 'bus_montreal';
  const isTruck = key === 'truck';
  const isFire = key === 'firetruck';
  return new THREE.MeshStandardMaterial({
    color: hexColor,
    roughness: key === 'gtr' ? 0.21 : isSporty ? 0.23 : isScooter ? 0.24 : isFire ? 0.26 : isTruck || isTransitBus ? 0.32 : 0.26,
    metalness: key === 'gtr' ? 0.46 : isSporty ? 0.40 : isScooter ? 0.24 : isTruck || isFire ? 0.22 : isTransitBus ? 0.18 : 0.26,
    envMapIntensity: isSporty ? 1.28 : isFire ? 1.15 : isTransitBus || isTruck ? 1.02 : 1.15,
  });
}

function makeWheelMaterial(
  key: GlbModelKey,
  matName: string,
  origMat: THREE.Material,
  retainedTextures: Set<THREE.Texture>,
): THREE.MeshStandardMaterial {
  const diffuseMap = extractColorMap(origMat);
  if (diffuseMap) {
    retainedTextures.add(diffuseMap);
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: diffuseMap,
      roughness: key === 'lambo' ? 0.44 : 0.55,
      metalness: key === 'lambo' ? 0.35 : 0.25,
      envMapIntensity: 1.05,
    });
  }

  const lower = matName.toLowerCase();
  if (lower.includes('rim') || lower.includes('grey') || lower.includes('gray') || lower.includes('kidney')) {
    return new THREE.MeshStandardMaterial({
      color: lower.includes('rim') || lower.includes('kidney') ? 0xc2c9d2 : 0x9098a4,
      roughness: 0.24,
      metalness: 0.80,
      envMapIntensity: 1.25,
    });
  }
  // Tire rubber (Black / tire / rubber)
  const base = getSourceMaterialColor(origMat, 0x1a1b1f);
  base.lerp(new THREE.Color(0x1b1d21), 0.45);
  return new THREE.MeshStandardMaterial({
    color: base,
    roughness: 0.88,
    metalness: 0.04,
    envMapIntensity: 0.55,
  });
}

function classifyBodyRole(key: GlbModelKey, matName: string): BodyPartRole {
  const lower = matName.toLowerCase();
  if (key === 'ambulance' || key === 'bmw' || key === 'motorcycle' || key === 'bus_city' || key === 'van') {
    return 'paint';
  }
  if (key === 'truck') {
    if (lower === 'truck_base_colour') return 'paint';
    if (lower === 'truck_windows') return 'glass';
    if (lower === 'truck_headlight') return 'headlight';
    if (lower === 'truck_backlight') return 'taillight';
    return 'trim';
  }
  if (key === 'firetruck') {
    if (lower === 'mat8') return 'paint'; // Primary fire engine red shell
    if (lower === 'mat25') return 'headlight'; // Front bumper headlights
    if (lower === 'mat12') return 'amber'; // Upper grille auxiliary amber lamps
    if (lower === 'mat13') return 'taillight'; // Rear brake/tail markers (front/side split into amber)
    return 'trim';
  }
  if (key === 'bus_montreal') {
    if (lower === 'mat21') return 'paint'; // Primary bus body shell
    if (lower === 'mat25') return 'glass'; // Panoramic front windshield & passenger glass
    if (lower === 'mat14' || lower === 'mat8') return 'taillight'; // Rear brake/tail lamps
    if (lower === 'mat12') return 'headlight'; // Front headlights (rear yellow split in prepareGlbTemplate)
    if (lower === 'mat13') return 'amber'; // Amber side/turn markers
    return 'trim';
  }
  if (key === 'scooter') {
    if (lower === 'mat21') return 'paint'; // Main Vespa painted body shell
    if (lower === 'mat25') return 'glass'; // Translucent mirror glass / flyscreen
    if (lower === 'mat24') return 'headlight'; // Round Italian headlight lens
    if (lower === 'mat13') return 'amber'; // Front amber indicator / turn lens
    return 'trim';
  }
  if (key === 'lambo') {
    if (lower.includes('glass')) return 'glass';
    return 'paint';
  }
  if (key === 'chevrolet') {
    if (lower === 'bodywork') return 'paint';
    if (lower === 'glass') return 'glass';
    if (lower === 'lights') return 'headlight';
    if (lower === 'back_lights') return 'taillight';
    if (lower.includes('extra') && lower.includes('2')) return 'amber';
    return 'trim';
  }
  if (key === 'gtr') {
    if (lower === 'chasis' || lower === 'chasis_none') return 'paint';
    if (lower === 'glass') return 'glass';
    if (lower === 'light') return 'headlight';
    if (lower === 'redlight') return 'taillight';
    if (lower === 'ambar') return 'amber';
    return 'trim';
  }
  if (key === 'police') {
    if (lower === 'white') return 'paint';
    if (lower === 'windows') return 'glass';
    if (lower === 'headlights') return 'headlight';
    if (lower === 'taillights') return 'taillight';
    if (lower === 'bluelights') return 'lightbar_left';
    if (lower === 'whitelights') return 'lightbar_center';
    return 'trim';
  }
  if (key === 'taxi') {
    if (lower === 'yellow') return 'paint';
    if (lower === 'windows') return 'glass';
    if (lower === 'headlights') return 'headlight';
    if (lower === 'taillights') return 'taillight';
    return 'trim';
  }
  // sports
  if (lower === 'white') return 'paint';
  if (lower === 'windows') return 'glass';
  if (lower === 'headlights') return 'headlight';
  if (lower === 'taillights') return 'taillight';
  return 'trim';
}

function makeRoleMaterial(
  key: GlbModelKey,
  role: BodyPartRole,
  matName: string,
  origMat: THREE.Material,
  sharedGlassMat: THREE.MeshStandardMaterial,
  defaultPaintMat: THREE.MeshStandardMaterial,
): THREE.MeshStandardMaterial {
  switch (role) {
    case 'paint':
      return defaultPaintMat;
    case 'glass':
      return sharedGlassMat;
    case 'headlight':
      return new THREE.MeshStandardMaterial({
        color: 0xfff8e6,
        emissive: 0xffebc2,
        emissiveIntensity: 1.95,
        roughness: 0.14,
        metalness: 0.12,
      });
    case 'taillight':
      return getGlbTaillightMaterial('normal');
    case 'amber':
      return new THREE.MeshStandardMaterial({
        color: 0xffa024,
        emissive: 0xff8514,
        emissiveIntensity: 0.72,
        roughness: 0.22,
        metalness: 0.12,
      });
    case 'lightbar_left':
      return new THREE.MeshStandardMaterial({
        color: 0x3ba4ff,
        emissive: 0x2688ff,
        emissiveIntensity: 1.55,
        roughness: 0.14,
        metalness: 0.12,
      });
    case 'lightbar_right':
      return new THREE.MeshStandardMaterial({
        color: 0xff4238,
        emissive: 0xff3024,
        emissiveIntensity: 1.55,
        roughness: 0.14,
        metalness: 0.12,
      });
    case 'lightbar_center':
      return new THREE.MeshStandardMaterial({
        color: 0xf4f8ff,
        emissive: 0xdbeeff,
        emissiveIntensity: 0.75,
        roughness: 0.18,
        metalness: 0.12,
      });
    case 'trim':
    default: {
      const lower = matName.toLowerCase();
      const base = getSourceMaterialColor(origMat, 0x1c2026);
      if (key === 'police' && lower === 'black') {
        return new THREE.MeshStandardMaterial({
          color: 0x16191f,
          roughness: 0.28,
          metalness: 0.28,
          envMapIntensity: 1.18,
        });
      }
      if (lower === 'chevrolet_inside') {
        return new THREE.MeshStandardMaterial({
          color: 0xd6a63a,
          roughness: 0.28,
          metalness: 0.76,
          envMapIntensity: 1.25,
        });
      }
      if (lower === 'kidney') {
        return new THREE.MeshStandardMaterial({
          color: 0xbcc4ce,
          roughness: 0.24,
          metalness: 0.84,
          envMapIntensity: 1.28,
        });
      }
      if (key === 'bus_montreal') {
        if (lower === 'mat5') {
          // Signature transit blue livery stripe
          return new THREE.MeshStandardMaterial({
            color: base,
            roughness: 0.28,
            metalness: 0.22,
            envMapIntensity: 1.12,
          });
        }
        if (lower === 'mat23') {
          // Matte black tires & rubber bumper moldings
          return new THREE.MeshStandardMaterial({
            color: 0x15171c,
            roughness: 0.88,
            metalness: 0.04,
            envMapIntensity: 0.52,
          });
        }
        if (lower === 'mat17') {
          // Dark tinted window mullions & roof air-con housing
          return new THREE.MeshStandardMaterial({
            color: 0x1d232c,
            roughness: 0.42,
            metalness: 0.22,
            envMapIntensity: 0.92,
          });
        }
        if (lower === 'mat15' || lower === 'mat22') {
          // Brushed alloy wheel hubs & metallic bumper trim
          return new THREE.MeshStandardMaterial({
            color: 0xb6bec9,
            roughness: 0.28,
            metalness: 0.72,
            envMapIntensity: 1.18,
          });
        }
      }
      if (key === 'scooter') {
        if (lower === 'mat23') {
          // Matte black tires & rubber handlebar grips
          return new THREE.MeshStandardMaterial({
            color: 0x16181c,
            roughness: 0.86,
            metalness: 0.05,
            envMapIntensity: 0.55,
          });
        }
        if (lower === 'mat22') {
          // Chrome/alloy fork, wheel rims & exhaust trim
          return new THREE.MeshStandardMaterial({
            color: 0xbac2cc,
            roughness: 0.24,
            metalness: 0.78,
            envMapIntensity: 1.25,
          });
        }
        if (lower === 'mat17') {
          // Dark slate chassis / floorboard trim
          return new THREE.MeshStandardMaterial({
            color: 0x1d252e,
            roughness: 0.54,
            metalness: 0.18,
            envMapIntensity: 0.85,
          });
        }
        if (lower === 'mat14') {
          // Classic Vespa red trim / saddle accent
          return new THREE.MeshStandardMaterial({
            color: base,
            roughness: 0.36,
            metalness: 0.14,
            envMapIntensity: 0.95,
          });
        }
        if (lower === 'mat8' || lower === 'mat12' || lower === 'mat10') {
          // Dashboard pilot indicator LEDs
          return new THREE.MeshStandardMaterial({
            color: base,
            emissive: base,
            emissiveIntensity: 0.75,
            roughness: 0.24,
            metalness: 0.10,
          });
        }
      }
      if (key === 'truck') {
        if (lower === 'truck_black_colour') {
          return new THREE.MeshStandardMaterial({
            color: 0x16181c,
            roughness: 0.88,
            metalness: 0.04,
            envMapIntensity: 0.52,
          });
        }
        if (lower === 'truck_metal_light') {
          return new THREE.MeshStandardMaterial({
            color: 0xb6bec8,
            roughness: 0.28,
            metalness: 0.68,
            envMapIntensity: 1.15,
          });
        }
        if (lower === 'truck_metal_colour') {
          return new THREE.MeshStandardMaterial({
            color: 0x262c34,
            roughness: 0.48,
            metalness: 0.56,
            envMapIntensity: 1.0,
          });
        }
        if (lower === 'truck_bc_colour2') {
          return new THREE.MeshStandardMaterial({
            color: 0x343b45,
            roughness: 0.42,
            metalness: 0.36,
            envMapIntensity: 0.95,
          });
        }
      }
      if (key === 'firetruck') {
        if (lower === 'mat23') {
          return new THREE.MeshStandardMaterial({
            color: 0x15171c,
            roughness: 0.88,
            metalness: 0.04,
            envMapIntensity: 0.52,
          });
        }
        if (lower === 'mat22') {
          // Brushed aluminum extension ladder & chrome bumper/fittings
          return new THREE.MeshStandardMaterial({
            color: 0xc0c8d2,
            roughness: 0.24,
            metalness: 0.80,
            envMapIntensity: 1.22,
          });
        }
        if (lower === 'mat21') {
          return new THREE.MeshStandardMaterial({
            color: 0xf4f6f9,
            roughness: 0.28,
            metalness: 0.14,
            envMapIntensity: 1.05,
          });
        }
        if (lower === 'mat15') {
          return new THREE.MeshStandardMaterial({
            color: 0xb4bec6,
            roughness: 0.28,
            metalness: 0.72,
            envMapIntensity: 1.15,
          });
        }
        if (lower === 'mat16') {
          // Dark tinted cab windows & heavy fenders
          return new THREE.MeshStandardMaterial({
            color: 0x1b2631,
            roughness: 0.22,
            metalness: 0.36,
            envMapIntensity: 1.25,
          });
        }
        if (lower === 'mat17') {
          return new THREE.MeshStandardMaterial({
            color: 0x1c252e,
            roughness: 0.46,
            metalness: 0.28,
            envMapIntensity: 0.92,
          });
        }
        if (lower === 'mat14') {
          return new THREE.MeshStandardMaterial({
            color: base,
            roughness: 0.32,
            metalness: 0.20,
            envMapIntensity: 1.05,
          });
        }
      }
      if (lower === 'black' || lower === 'bottom' || lower === 'plastic' || lower === 'mesh') {
        return new THREE.MeshStandardMaterial({
          color: 0x15181d,
          roughness: 0.44,
          metalness: 0.26,
          envMapIntensity: 0.92,
        });
      }
      return new THREE.MeshStandardMaterial({
        color: base,
        roughness: 0.36,
        metalness: 0.42,
        envMapIntensity: 1.05,
      });
    }
  }
}

function isWheelNodeName(key: GlbModelKey, name: string): boolean {
  const lower = name.toLowerCase();
  if (key === 'gtr') {
    return lower.startsWith('circle');
  }
  if (key === 'truck') {
    return lower.includes('tires');
  }
  return lower.includes('wheel');
}

function collectMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) meshes.push(obj);
  });
  return meshes;
}

/**
 * Recursively partitions a GLTF scene hierarchy into wheel subtrees (for steering & spinning)
 * and remaining body meshes (handling both flat Quaternius scenes and nested RootNode hierarchies like Chevrolet).
 */
function partitionSceneNodes(
  key: GlbModelKey,
  root: THREE.Object3D,
): { wheelRoots: THREE.Object3D[]; bodyMeshes: THREE.Mesh[] } {
  const wheelRoots: THREE.Object3D[] = [];
  const bodyMeshes: THREE.Mesh[] = [];

  const visit = (node: THREE.Object3D) => {
    if (node !== root && isWheelNodeName(key, node.name)) {
      wheelRoots.push(node);
      return;
    }
    if (node instanceof THREE.Mesh) {
      bodyMeshes.push(node);
    }
    for (let i = 0; i < node.children.length; i++) {
      visit(node.children[i]);
    }
  };

  visit(root);
  return { wheelRoots, bodyMeshes };
}

function prepareGlbTemplate(key: GlbModelKey, sceneRoot: THREE.Group): PreparedGlbVehicleTemplate {
  const spec = GLB_VEHICLE_SPECS[key];
  if (spec.preRotateY) {
    sceneRoot.rotation.y += spec.preRotateY;
  }
  sceneRoot.updateMatrixWorld(true);

  const overallBox = new THREE.Box3().setFromObject(sceneRoot);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  overallBox.getSize(rawSize);
  overallBox.getCenter(rawCenter);

  const safeRawLen = Math.max(0.1, rawSize.z);
  const scale = spec.targetLength / safeRawLen;
  const offX = -rawCenter.x;
  const offY = -overallBox.min.y;
  const offZ = -rawCenter.z;

  const { wheelRoots, bodyMeshes } = partitionSceneNodes(key, sceneRoot);
  const retainedTextures = new Set<THREE.Texture>();

  // Locate primary body diffuse texture (for Ambulance, BMW, Lambo, Motorcycle) before creating paint materials
  let primaryBodyMap: THREE.Texture | null = null;
  if (spec.texturedBody) {
    for (const m of bodyMeshes) {
      const origMat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (classifyBodyRole(key, origMat?.name || '') === 'paint') {
        const tex = extractColorMap(origMat);
        if (tex) {
          primaryBodyMap = tex;
          retainedTextures.add(tex);
          break;
        }
      }
    }
  }

  const paintMaterials = spec.paintVariants.map((hex) => makePolishedPaintMat(key, hex, primaryBodyMap));
  const defaultPaintMat = paintMaterials[0];
  const isLambo = key === 'lambo';
  const isScooter = key === 'scooter';
  const isMontrealBus = key === 'bus_montreal';
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: isScooter ? 0xd4e4e0 : isMontrealBus ? 0x1b2b38 : isLambo ? 0x0c131c : key === 'gtr' ? 0x14202d : 0x18232e,
    roughness: isScooter ? 0.14 : 0.08,
    metalness: isScooter ? 0.18 : 0.34,
    envMapIntensity: 1.48,
    transparent: isLambo || isScooter || isMontrealBus,
    opacity: isScooter ? 0.44 : isMontrealBus ? 0.78 : isLambo ? 0.80 : 1.0,
    side: isScooter ? THREE.DoubleSide : THREE.FrontSide,
  });

  const bodyParts: TemplateBodyPart[] = [];
  const extractedWheels: TemplateWheel[] = [];
  const wheelMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const roleMatCache = new Map<string, THREE.MeshStandardMaterial>();

  const getWheelMat = (orig: THREE.Material): THREE.MeshStandardMaterial => {
    const cacheKey = orig.name || orig.uuid;
    let m = wheelMatCache.get(cacheKey);
    if (!m) {
      m = makeWheelMaterial(key, orig.name || '', orig, retainedTextures);
      wheelMatCache.set(cacheKey, m);
    }
    return m;
  };

  const getBodyRoleMat = (role: BodyPartRole, orig: THREE.Material): THREE.MeshStandardMaterial => {
    const cacheKey = `${role}|${orig.name || orig.uuid}`;
    let m = roleMatCache.get(cacheKey);
    if (!m) {
      m = makeRoleMaterial(key, role, orig.name || '', orig, glassMaterial, defaultPaintMat);
      roleMatCache.set(cacheKey, m);
    }
    return m;
  };

  // 1. Extract & normalize wheels
  for (const wheelNode of wheelRoots) {
    const nodeMeshes = collectMeshes(wheelNode);
    if (nodeMeshes.length === 0) continue;

    const lowerName = wheelNode.name.toLowerCase();
    const isCombinedBackAxle = lowerName.includes('backwheels') || lowerName.includes('tires');

    if (isCombinedBackAxle) {
      // Split combined left+right axles (Quaternius BackWheels, Cargo Truck tire pairs) into Left (+X) & Right (-X)
      const isFrontAxle = lowerName.includes('front');
      const sides: Array<{ pred: (x: number) => boolean }> = [
        { pred: (x) => x >= 0 },
        { pred: (x) => x < 0 },
      ];
      for (const side of sides) {
        const splitGeos: Array<{ geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }> = [];
        const sideBox = new THREE.Box3();
        for (const m of nodeMeshes) {
          const worldGeo = cloneMeshToWorldGeometry(m);
          const split = splitBufferGeometryByPredicate(worldGeo, (cx) => side.pred(cx));
          worldGeo.dispose();
          if (split.pass) {
            split.pass.computeBoundingBox();
            if (split.pass.boundingBox) sideBox.union(split.pass.boundingBox);
            const origMat = Array.isArray(m.material) ? m.material[0] : m.material;
            splitGeos.push({ geo: split.pass, mat: getWheelMat(origMat) });
          }
          if (split.fail) split.fail.dispose();
        }
        if (splitGeos.length > 0 && !sideBox.isEmpty()) {
          const wc = sideBox.getCenter(new THREE.Vector3());
          const parts: TemplateWheelPart[] = splitGeos.map(({ geo, mat }) => {
            const baked = bakeNormalizedGeo(geo, -wc.x, -wc.y, -wc.z, scale);
            geo.dispose();
            return { geo: baked, sharedMat: mat };
          });
          extractedWheels.push({
            parts,
            isFront: isFrontAxle,
            lx: (wc.x + offX) * scale,
            ly: (wc.y + offY) * scale,
            lz: (wc.z + offZ) * scale,
          });
        }
      }
    } else {
      // Single independent wheel node (GT-R, Chevrolet, Lambo, Quaternius front wheels)
      const wBox = new THREE.Box3();
      const worldParts: Array<{ geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial }> = [];
      for (const m of nodeMeshes) {
        const worldGeo = cloneMeshToWorldGeometry(m);
        worldGeo.computeBoundingBox();
        if (worldGeo.boundingBox) wBox.union(worldGeo.boundingBox);
        const origMat = Array.isArray(m.material) ? m.material[0] : m.material;
        worldParts.push({ geo: worldGeo, mat: getWheelMat(origMat) });
      }
      if (worldParts.length > 0 && !wBox.isEmpty()) {
        const wc = wBox.getCenter(new THREE.Vector3());
        const parts: TemplateWheelPart[] = worldParts.map(({ geo, mat }) => {
          const baked = bakeNormalizedGeo(geo, -wc.x, -wc.y, -wc.z, scale);
          geo.dispose();
          return { geo: baked, sharedMat: mat };
        });
        extractedWheels.push({
          parts,
          isFront: wc.z > rawCenter.z,
          lx: (wc.x + offX) * scale,
          ly: (wc.y + offY) * scale,
          lz: (wc.z + offZ) * scale,
        });
      }
    }
  }

  // 2. Extract & normalize body meshes
  for (const m of bodyMeshes) {
    const origMat = Array.isArray(m.material) ? m.material[0] : m.material;
    const matName = origMat?.name || '';
    const role = classifyBodyRole(key, matName);
    const worldGeo = cloneMeshToWorldGeometry(m);

    // Police Car: split shared TailLights primitive into roof red beacon (y > 1.05) + rear taillights (y <= 1.05)
    if (key === 'police' && role === 'taillight') {
      const split = splitBufferGeometryByPredicate(worldGeo, (_cx, cy) => cy > 1.05);
      worldGeo.dispose();
      if (split.pass) {
        const bakedBeacon = bakeNormalizedGeo(split.pass, offX, offY, offZ, scale);
        split.pass.dispose();
        bodyParts.push({
          geo: bakedBeacon,
          role: 'lightbar_right',
          sharedMat: getBodyRoleMat('lightbar_right', origMat),
          castShadow: false,
        });
      }
      if (split.fail) {
        const bakedTail = bakeNormalizedGeo(split.fail, offX, offY, offZ, scale);
        split.fail.dispose();
        bodyParts.push({
          geo: bakedTail,
          role: 'taillight',
          sharedMat: getBodyRoleMat('taillight', origMat),
          castShadow: false,
        });
      }
      continue;
    }

    // Montreal Bus: split shared mat12 yellow lights into front headlights (cz > rawCenter.z + 1.0) & amber markers
    if (key === 'bus_montreal' && role === 'headlight') {
      const frontThresholdZ = rawCenter.z + rawSize.z * 0.28;
      const split = splitBufferGeometryByPredicate(worldGeo, (_cx, _cy, cz) => cz > frontThresholdZ);
      worldGeo.dispose();
      if (split.pass) {
        const bakedHead = bakeNormalizedGeo(split.pass, offX, offY, offZ, scale);
        split.pass.dispose();
        bodyParts.push({
          geo: bakedHead,
          role: 'headlight',
          sharedMat: getBodyRoleMat('headlight', origMat),
          castShadow: false,
        });
      }
      if (split.fail) {
        const bakedAmber = bakeNormalizedGeo(split.fail, offX, offY, offZ, scale);
        split.fail.dispose();
        bodyParts.push({
          geo: bakedAmber,
          role: 'amber',
          sharedMat: getBodyRoleMat('amber', origMat),
          castShadow: false,
        });
      }
      continue;
    }

    // Fire Truck: split shared mat13 orange markers into rear taillights (cz < rearThresholdZ) & front/side amber lamps
    if (key === 'firetruck' && role === 'taillight') {
      const rearThresholdZ = rawCenter.z - rawSize.z * 0.32;
      const split = splitBufferGeometryByPredicate(worldGeo, (_cx, _cy, cz) => cz < rearThresholdZ);
      worldGeo.dispose();
      if (split.pass) {
        const bakedTail = bakeNormalizedGeo(split.pass, offX, offY, offZ, scale);
        split.pass.dispose();
        bodyParts.push({
          geo: bakedTail,
          role: 'taillight',
          sharedMat: getBodyRoleMat('taillight', origMat),
          castShadow: false,
        });
      }
      if (split.fail) {
        const bakedAmber = bakeNormalizedGeo(split.fail, offX, offY, offZ, scale);
        split.fail.dispose();
        bodyParts.push({
          geo: bakedAmber,
          role: 'amber',
          sharedMat: getBodyRoleMat('amber', origMat),
          castShadow: false,
        });
      }
      continue;
    }

    const baked = bakeNormalizedGeo(worldGeo, offX, offY, offZ, scale);
    worldGeo.dispose();
    const castShadow = role === 'paint';
    bodyParts.push({
      geo: baked,
      role,
      sharedMat: getBodyRoleMat(role, origMat),
      castShadow,
    });
  }

  // Sort wheels consistently: Front (-X, +X) then Rear (-X, +X) matching CarFactory order
  extractedWheels.sort((a, b) => {
    if (a.isFront !== b.isFront) return a.isFront ? -1 : 1;
    return a.lx - b.lx;
  });

  // Dispose raw GLTF geometries & unused materials while preserving retained diffuse textures
  sceneRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map && retainedTextures.has(std.map)) {
          std.map = null;
        }
        mat.dispose?.();
      }
    }
  });

  const rearWheels = extractedWheels.filter((w) => !w.isFront);
  const rearAxleZ = rearWheels.length > 0
    ? rearWheels.reduce((acc, w) => acc + w.lz, 0) / rearWheels.length
    : -spec.targetLength * 0.31;

  return {
    key,
    bodyParts,
    wheels: extractedWheels,
    paintMaterials,
    glassMaterial,
    dims: {
      width: spec.colliderWidthOverride ?? rawSize.x * scale,
      length: rawSize.z * scale,
      height: rawSize.y * scale,
      rearAxleZ,
      noseZ: (rawSize.z * scale) * 0.48,
    },
  };
}

// ============================================================================
// AMBULANCE 118 ROOF BLUE LED LIGHTBAR (SHARED GEOMETRIES)
// ============================================================================

let ambBarBaseGeo: THREE.BoxGeometry | null = null;
let ambBarBaseMat: THREE.MeshStandardMaterial | null = null;
let ambStrobeGeo: THREE.BoxGeometry | null = null;

function createEmergencyBlueLightbar(
  mountY: number,
  mountZ: number,
  name: string,
  onMaterialCreated?: (mat: THREE.Material) => void,
): { group: THREE.Group; left: THREE.Mesh; right: THREE.Mesh } {
  if (!ambBarBaseGeo) ambBarBaseGeo = new THREE.BoxGeometry(1.18, 0.075, 0.28);
  if (!ambBarBaseMat) {
    ambBarBaseMat = new THREE.MeshStandardMaterial({
      color: 0x1a1f28,
      roughness: 0.42,
      metalness: 0.48,
    });
  }
  if (!ambStrobeGeo) ambStrobeGeo = new THREE.BoxGeometry(0.46, 0.145, 0.24);

  const barGroup = new THREE.Group();
  barGroup.name = name;
  barGroup.position.set(0, mountY, mountZ);

  onMaterialCreated?.(ambBarBaseMat);
  const baseMesh = new THREE.Mesh(ambBarBaseGeo, ambBarBaseMat);
  baseMesh.castShadow = false;
  baseMesh.receiveShadow = true;
  barGroup.add(baseMesh);

  const makeBlueBeaconMat = () => {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x3ba8ff,
      emissive: 0x1d8cff,
      emissiveIntensity: 1.65,
      roughness: 0.14,
      metalness: 0.10,
    });
    onMaterialCreated?.(mat);
    return mat;
  };

  const left = new THREE.Mesh(ambStrobeGeo, makeBlueBeaconMat());
  left.position.set(-0.34, 0.085, 0);
  const right = new THREE.Mesh(ambStrobeGeo, makeBlueBeaconMat());
  right.position.set(0.34, 0.085, 0);
  barGroup.add(left, right);

  return { group: barGroup, left, right };
}

// ============================================================================
// ASYNC CACHE & PRELOADER
// ============================================================================

const templateCache = new Map<GlbModelKey, PreparedGlbVehicleTemplate>();
const templatePromises = new Map<GlbModelKey, Promise<PreparedGlbVehicleTemplate | null>>();
let _globalVehicleMaterialHook: ((mat: THREE.Material) => void) | null = null;
const _appliedVehicleMaterials = new Set<THREE.Material>();

/** Register a global material hook (e.g. CSM setup) for all current & future vehicle GLB materials. */
export function setVehicleGlbMaterialHook(cb: ((mat: THREE.Material) => void) | null): void {
  _globalVehicleMaterialHook = cb;
  if (cb) {
    for (const mat of _appliedVehicleMaterials) {
      cb(mat);
    }
  }
}

function canLoadGlbsInRuntime(): boolean {
  return typeof window !== 'undefined' && typeof fetch === 'function';
}

function loadGlbTemplate(key: GlbModelKey): Promise<PreparedGlbVehicleTemplate | null> {
  const cached = templateCache.get(key);
  if (cached) return Promise.resolve(cached);

  const inFlight = templatePromises.get(key);
  if (inFlight) return inFlight;

  if (!canLoadGlbsInRuntime()) {
    return Promise.resolve(null);
  }

  const url = GLB_URLS[key];
  const promise = new Promise<PreparedGlbVehicleTemplate | null>((resolve) => {
    getSharedGltfLoader().load(
      url,
      (gltf) => {
        try {
          const prepared = prepareGlbTemplate(key, gltf.scene);
          templateCache.set(key, prepared);
          resolve(prepared);
        } catch (err) {
          console.warn(`[VehicleGlbLoader] Failed to prepare ${key} GLB:`, err);
          templatePromises.delete(key);
          resolve(null);
        }
      },
      undefined,
      (err) => {
        console.warn(`[VehicleGlbLoader] Failed to load ${key} GLB from ${url}:`, err);
        templatePromises.delete(key);
        resolve(null);
      },
    );
  });

  templatePromises.set(key, promise);
  return promise;
}

/** Kick off parallel background download of all vehicle & dashboard GLB models early at game boot. */
export function preloadVehicleGlbs(): void {
  if (!canLoadGlbsInRuntime()) return;
  preloadDashboardGlb();
  const keys = Object.keys(GLB_URLS) as GlbModelKey[];
  for (let i = 0; i < keys.length; i++) {
    loadGlbTemplate(keys[i]);
  }
}

// ============================================================================
// APPLY NORMALIZED GLB VISUALS ONTO AN EXISTING BuiltCar INSTANCE
// ============================================================================

function disposeRemovedProceduralObject(obj: THREE.Object3D): void {
  obj.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry && !mesh.geometry.userData?.sharedGeometry) {
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (mat && !mat.userData?.sharedMaterial) {
        mat.dispose();
      }
    }
  });
}

function applyTemplateToBuiltCar(
  car: BuiltCar,
  template: PreparedGlbVehicleTemplate,
  paintVariant: number,
  onMaterialCreated?: (mat: THREE.Material) => void,
): void {
  if (car.group.userData?.__disposed) return;
  // Mount 4-wheel cars into chassisGroup, and 2-wheel bikes/scooters into leanGroup so they lean in turns
  const chassis = car.chassisGroup ?? car.leanGroup ?? car.group;
  const spec = GLB_VEHICLE_SPECS[template.key];
  const isTwoWheel = !!spec.isTwoWheel;

  // Preserve cockpit interior, rider rig, steering grip anchors & exhaust flames while removing procedural shell
  const keepSet = new Set<THREE.Object3D>();
  if (car.cockpit?.interiorGroup) keepSet.add(car.cockpit.interiorGroup);
  if (isTwoWheel && car.cockpit?.steeringWheel) keepSet.add(car.cockpit.steeringWheel);
  if (isTwoWheel && car.motoRider?.root) keepSet.add(car.motoRider.root);
  if (car.exhaustFlames) {
    for (const f of car.exhaustFlames) keepSet.add(f);
  }
  for (const w of car.wheels) keepSet.add(w.group);

  const toRemove: THREE.Object3D[] = [];
  for (let i = 0; i < chassis.children.length; i++) {
    const child = chassis.children[i];
    if (!keepSet.has(child) && child.name !== 'blobShadow') {
      toRemove.push(child);
    }
  }
  for (let i = 0; i < toRemove.length; i++) {
    chassis.remove(toRemove[i]);
    disposeRemovedProceduralObject(toRemove[i]);
  }

  // On 2-wheel GLBs, strip procedural fork/bar/cowl meshes from steerGroup while preserving live arm grip targets & hands
  if (isTwoWheel && car.cockpit?.steeringWheel) {
    const steerGroup = car.cockpit.steeringWheel;
    const steerKeep = new Set<THREE.Object3D>();
    if (car.cockpit.driverArms?.leftGripTarget) steerKeep.add(car.cockpit.driverArms.leftGripTarget);
    if (car.cockpit.driverArms?.rightGripTarget) steerKeep.add(car.cockpit.driverArms.rightGripTarget);
    if (car.motoRider?.handlebarHands) steerKeep.add(car.motoRider.handlebarHands);
    const fpHands = car.cockpit.interiorGroup?.userData?.fpGripHands as THREE.Object3D | undefined;
    if (fpHands) steerKeep.add(fpHands);

    const steerRemove: THREE.Object3D[] = [];
    for (let i = 0; i < steerGroup.children.length; i++) {
      const ch = steerGroup.children[i];
      if (!steerKeep.has(ch)) steerRemove.push(ch);
    }
    for (let i = 0; i < steerRemove.length; i++) {
      steerGroup.remove(steerRemove[i]);
      disposeRemovedProceduralObject(steerRemove[i]);
    }
    if (spec.steerPos) {
      steerGroup.position.set(spec.steerPos.x, spec.steerPos.y, spec.steerPos.z);
    }
  }

  // Align seated 3rd-person rider smoothly onto the GLB motorcycle/Vespa saddle
  if (isTwoWheel && car.motoRider?.root && spec.riderPos) {
    car.motoRider.root.position.set(spec.riderPos.x, spec.riderPos.y, spec.riderPos.z);
  }

  // Pick paint variant material (0 = original GLB finish)
  const variantIdx = Math.abs(paintVariant) % template.paintMaterials.length;
  const paintMat = template.paintMaterials[variantIdx];
  const glassMat = template.glassMaterial;

  const registerMat = (mat: THREE.Material) => {
    onMaterialCreated?.(mat);
  };
  registerMat(paintMat);
  registerMat(glassMat);

  // Mount normalized GLB exterior shell into chassisGroup / leanGroup
  const glbBodyGroup = new THREE.Group();
  glbBodyGroup.name = `glb_body_${template.key}`;

  const taillightMeshes: THREE.Mesh[] = [];
  let lightBarLeft: THREE.Mesh | null = null;
  let lightBarRight: THREE.Mesh | null = null;

  for (let i = 0; i < template.bodyParts.length; i++) {
    const part = template.bodyParts[i];
    let mat: THREE.MeshStandardMaterial;

    if (part.role === 'paint') {
      mat = paintMat;
    } else if (part.role === 'glass') {
      mat = glassMat;
    } else if (part.role === 'lightbar_left' || part.role === 'lightbar_right') {
      // Per-cruiser beacon material so each emergency car flashes independently
      mat = part.sharedMat.clone();
      registerMat(mat);
    } else {
      mat = part.sharedMat;
      registerMat(mat);
    }

    const mesh = new THREE.Mesh(part.geo, mat);
    mesh.castShadow = part.castShadow;
    mesh.receiveShadow = true;

    if (part.role === 'taillight') {
      mesh.userData.useGlbTaillight = true;
      taillightMeshes.push(mesh);
    } else if (part.role === 'lightbar_left') {
      lightBarLeft = mesh;
    } else if (part.role === 'lightbar_right') {
      lightBarRight = mesh;
    }

    glbBodyGroup.add(mesh);
  }

  // Attach flashing blue roof LED beacons on Ambulance 118 & Vigili del Fuoco 115 Fire Truck
  if (template.key === 'ambulance') {
    const bar118 = createEmergencyBlueLightbar(
      template.dims.height + 0.04,
      template.dims.length * 0.125,
      'ambulance_118_lightbar',
      registerMat,
    );
    glbBodyGroup.add(bar118.group);
    lightBarLeft = bar118.left;
    lightBarRight = bar118.right;
  } else if (template.key === 'firetruck') {
    const bar115 = createEmergencyBlueLightbar(
      template.dims.height * 0.858,
      template.dims.length * 0.39,
      'firetruck_115_lightbar',
      registerMat,
    );
    glbBodyGroup.add(bar115.group);
    lightBarLeft = bar115.left;
    lightBarRight = bar115.right;
  }

  chassis.add(glbBodyGroup);

  // Swap procedural wheels inside existing spinners, rebuild wheel rigs when axle counts differ (e.g. 10-wheel Cargo Truck),
  // or hide fallback wheels for single-mesh GLBs (Ambulance, BMW, Fire Truck, Van, Bus)
  if (template.wheels.length > 0) {
    if (template.wheels.length !== car.wheels.length) {
      for (let i = 0; i < car.wheels.length; i++) {
        car.wheels[i].group.parent?.remove(car.wheels[i].group);
      }
      car.wheels.length = 0;
      for (let i = 0; i < template.wheels.length; i++) {
        const wGroup = new THREE.Group();
        const spinner = new THREE.Group();
        wGroup.add(spinner);
        car.group.add(wGroup);
        car.wheels.push({
          group: wGroup,
          spinner,
          isFront: template.wheels[i].isFront,
          lx: template.wheels[i].lx,
          lz: template.wheels[i].lz,
        });
      }
    }

    for (let i = 0; i < car.wheels.length; i++) {
      const targetWheel = car.wheels[i];
      const srcWheel = template.wheels[i];
      targetWheel.spinner.visible = true;
      targetWheel.spinner.clear();
      targetWheel.group.position.set(srcWheel.lx, srcWheel.ly, srcWheel.lz);
      targetWheel.isFront = srcWheel.isFront;
      targetWheel.lx = srcWheel.lx;
      targetWheel.lz = srcWheel.lz;

      for (let p = 0; p < srcWheel.parts.length; p++) {
        const wp = srcWheel.parts[p];
        registerMat(wp.sharedMat);
        const wm = new THREE.Mesh(wp.geo, wp.sharedMat);
        wm.castShadow = false;
        wm.receiveShadow = true;
        targetWheel.spinner.add(wm);
      }
    }
  } else if (template.wheels.length === 0) {
    // Single combined mesh (wheels baked into body) — hide procedural wheels to prevent double-wheel overlap
    const halfTrackX = isTwoWheel ? 0 : template.dims.width * 0.42;
    const frontZ = template.dims.length * (isTwoWheel ? 0.36 : 0.30);
    const rearZ = -template.dims.length * (isTwoWheel ? 0.34 : 0.31);
    for (let i = 0; i < car.wheels.length; i++) {
      const targetWheel = car.wheels[i];
      targetWheel.spinner.visible = false;
      targetWheel.spinner.clear();
      targetWheel.lx = isTwoWheel ? 0 : targetWheel.lx < 0 ? -halfTrackX : halfTrackX;
      targetWheel.lz = targetWheel.isFront ? frontZ : rearZ;
    }
  }

  // Update blob shadow footprint to exact GLB dimensions
  const blobShadow = car.group.getObjectByName('blobShadow');
  if (blobShadow) {
    blobShadow.scale.set(template.dims.width * 1.14, 1, template.dims.length * 1.06);
  }

  // Align NOS / backfire exhaust flames cleanly behind the GLB rear bumper / muffler
  if (car.exhaustFlames && car.exhaustFlames.length > 0) {
    const flameZ = -template.dims.length * 0.5 - 0.02;
    for (let i = 0; i < car.exhaustFlames.length; i++) {
      const fx = spec.exhaustOffsetsX[i % spec.exhaustOffsetsX.length];
      car.exhaustFlames[i].position.set(fx, spec.exhaustY, flameZ);
    }
  }

  // Wire BuiltCar references for ArcadeCar (damage, fire, taillights, lightbar, 1st-person cockpit hide)
  car.bodyMat = paintMat;
  car.cabinMat = glassMat;
  car.taillightMeshes = taillightMeshes;
  car.taillightMats = [getGlbTaillightMaterial('normal')];
  car.usesGlbTaillights = true;

  if (lightBarLeft && lightBarRight) {
    car.lightBar = { left: lightBarLeft, right: lightBarRight };
  }

  // Hide exterior shell in 1st-person view on enclosed cars, but keep front fairing/handlebars visible on 2-wheelers
  car.cockpit.exteriorHide = isTwoWheel ? [] : [glbBodyGroup];

  // Calibrate driver eye height & interior dashboard gently to the GLB roofline / fairing
  if (spec.seatY !== undefined) {
    car.cockpit.seatLocal = {
      x: car.cockpit.seatLocal.x,
      y: spec.seatY,
      z: spec.seatZ ?? car.cockpit.seatLocal.z,
    };
    if (!isTwoWheel && spec.baseSeatY !== undefined && car.cockpit.interiorGroup) {
      car.cockpit.interiorGroup.position.y = spec.seatY - spec.baseSeatY;
    }
  }

  car.dims.width = template.dims.width;
  car.dims.length = template.dims.length;
  car.dims.rearAxleZ = template.dims.rearAxleZ;
  car.dims.noseZ = template.dims.noseZ;
}

/**
 * Attaches the normalized GLB 3D model onto `car` (immediately if already cached, otherwise
 * asynchronously as soon as the GLB finishes loading). No-ops safely in headless Node test runs.
 * Returns the resolved GlbModelKey immediately (e.g. 'bmw' or 'chevrolet' for 'sedan').
 */
export function attachVehicleGlb(
  car: BuiltCar,
  type: GlbBackedCarType,
  options?: {
    modelKey?: GlbModelKey;
    paintVariant?: number;
    onMaterialCreated?: (mat: THREE.Material) => void;
    onApplied?: () => void;
  },
): GlbModelKey {
  const modelKey = options?.modelKey ?? resolveGlbModelKey(type);
  const paintVariant = options?.paintVariant ?? nextVehiclePaintVariant(modelKey);
  car.glbModelKey = modelKey;

  const combinedOnMat = (mat: THREE.Material) => {
    _appliedVehicleMaterials.add(mat);
    options?.onMaterialCreated?.(mat);
    _globalVehicleMaterialHook?.(mat);
  };

  const cached = templateCache.get(modelKey);
  if (cached) {
    if (!car.group.userData?.__disposed) {
      applyTemplateToBuiltCar(car, cached, paintVariant, combinedOnMat);
      options?.onApplied?.();
    }
    return modelKey;
  }

  if (!canLoadGlbsInRuntime()) return modelKey;

  loadGlbTemplate(modelKey).then((template) => {
    if (!template || car.group.userData?.__disposed) return;
    applyTemplateToBuiltCar(car, template, paintVariant, combinedOnMat);
    options?.onApplied?.();
  });

  return modelKey;
}
