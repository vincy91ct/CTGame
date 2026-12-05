import * as THREE from 'three';
import { applyFoliageWindShader } from '../graphics/FoliageWind';
import { getSharedGltfLoader } from './sharedGltfLoader';

/**
 * Curated subset of high-impact nature GLB assets from `src/assets/nature/`.
 * Balances rich botanical variety (26 distinct models covering every family in the pack)
 * with fast download & low GPU draw-call overhead via centralized `InstancedMesh` batching.
 */
export type NatureGlbKey =
  | 'tree_1'
  | 'tree_2'
  | 'tree_3'
  | 'pine_1'
  | 'pine_2'
  | 'pine_3'
  | 'pine_4'
  | 'pine_5'
  | 'twisted_tree_1'
  | 'twisted_tree_2'
  | 'dead_tree_1'
  | 'dead_tree_2'
  | 'dead_tree_3'
  | 'dead_tree_4'
  | 'dead_tree_5'
  | 'dead_tree_6'
  | 'dead_tree_7'
  | 'dead_tree_8'
  | 'dead_tree_9'
  | 'dead_tree_10'
  | 'bush'
  | 'bush_flowers'
  | 'plant'
  | 'plant_big'
  | 'fern'
  | 'clover'
  | 'flower_group_1'
  | 'flower_group_2'
  | 'flower_single'
  | 'flower_petal'
  | 'grass'
  | 'grass_wispy'
  | 'tall_grass'
  | 'mushroom'
  | 'mushroom_shelf'
  | 'rock_medium_1'
  | 'rock_medium_2'
  | 'pebble_round'
  | 'pebble_square'
  | 'rock_path_round_wide'
  | 'rock_path_round_small'
  | 'rock_path_square_wide'
  | 'palm_1'
  | 'palm_2'
  | 'palm_3'
  | 'palm_4'
  | 'palm_5';

export interface NatureGlbSpec {
  readonly key: NatureGlbKey;
  /** File name inside `src/assets/nature/` */
  readonly fileName: string;
  /** Optional child node name to extract from a multi-asset pack GLB (e.g. `PalmTree_1`) */
  readonly nodeName?: string;
  /** Keep X/Z centered on the extracted node's trunk base instead of full canopy bbox center */
  readonly centerAtNodeOrigin?: boolean;
  /** Target real-world 1:1 height (meters) when instance scale = 1.0 */
  readonly targetHeight: number;
  /** Optional horizontal X/Z spread multiplier (e.g. widens narrow grass tufts into lush turf clumps) */
  readonly scaleXZ?: number;
  /** True if foliage/flower/grass materials should sway with GPU wind shader */
  readonly windSway: boolean;
  /** Wind sway amplitude when `windSway` is true */
  readonly windAmp: number;
  /** Wind sway frequency */
  readonly windFreq: number;
  /** Whether instances should cast shadows on GPU renderers */
  readonly castShadow: boolean;
  /** Vertical sink into ground (meters) so sloped ground never exposes floating roots */
  readonly sinkY: number;
}

export const NATURE_GLB_SPECS: Readonly<Record<NatureGlbKey, NatureGlbSpec>> = {
  tree_1: {
    key: 'tree_1',
    fileName: 'Tree.glb',
    targetHeight: 7.4,
    windSway: true,
    windAmp: 0.14,
    windFreq: 1.45,
    castShadow: true,
    sinkY: 0.08,
  },
  tree_2: {
    key: 'tree_2',
    fileName: 'Tree-aVOxaHRPWe.glb',
    targetHeight: 6.4,
    windSway: true,
    windAmp: 0.13,
    windFreq: 1.55,
    castShadow: true,
    sinkY: 0.08,
  },
  tree_3: {
    key: 'tree_3',
    fileName: 'Tree-qZtx0AHhcy.glb',
    targetHeight: 6.0,
    windSway: true,
    windAmp: 0.13,
    windFreq: 1.5,
    castShadow: true,
    sinkY: 0.08,
  },
  pine_1: {
    key: 'pine_1',
    fileName: 'Pine Trees.glb',
    nodeName: 'PineTree_1',
    centerAtNodeOrigin: true,
    targetHeight: 10.6,
    windSway: true,
    windAmp: 0.13,
    windFreq: 1.35,
    castShadow: true,
    sinkY: 0.1,
  },
  pine_2: {
    key: 'pine_2',
    fileName: 'Pine Trees.glb',
    nodeName: 'PineTree_2',
    centerAtNodeOrigin: true,
    targetHeight: 11.8,
    windSway: true,
    windAmp: 0.13,
    windFreq: 1.3,
    castShadow: true,
    sinkY: 0.1,
  },
  pine_3: {
    key: 'pine_3',
    fileName: 'Pine Trees.glb',
    nodeName: 'PineTree_3',
    centerAtNodeOrigin: true,
    targetHeight: 7.4,
    windSway: true,
    windAmp: 0.12,
    windFreq: 1.45,
    castShadow: true,
    sinkY: 0.08,
  },
  pine_4: {
    key: 'pine_4',
    fileName: 'Pine Trees.glb',
    nodeName: 'PineTree_4',
    centerAtNodeOrigin: true,
    targetHeight: 9.2,
    windSway: true,
    windAmp: 0.12,
    windFreq: 1.4,
    castShadow: true,
    sinkY: 0.1,
  },
  pine_5: {
    key: 'pine_5',
    fileName: 'Pine Trees.glb',
    nodeName: 'PineTree_5',
    centerAtNodeOrigin: true,
    targetHeight: 9.8,
    windSway: true,
    windAmp: 0.12,
    windFreq: 1.38,
    castShadow: true,
    sinkY: 0.1,
  },
  twisted_tree_1: {
    key: 'twisted_tree_1',
    fileName: 'Twisted Tree.glb',
    targetHeight: 9.8,
    windSway: true,
    windAmp: 0.10,
    windFreq: 1.25,
    castShadow: true,
    sinkY: 0.12,
  },
  twisted_tree_2: {
    key: 'twisted_tree_2',
    fileName: 'Twisted Tree-8oraKn9m0x.glb',
    targetHeight: 10.6,
    windSway: true,
    windAmp: 0.10,
    windFreq: 1.25,
    castShadow: true,
    sinkY: 0.12,
  },
  dead_tree_1: {
    key: 'dead_tree_1',
    fileName: 'Dead Trees.glb',
    nodeName: 'DeadTree_1',
    centerAtNodeOrigin: true,
    targetHeight: 7.8,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: true,
    sinkY: 0.10,
  },
  dead_tree_2: {
    key: 'dead_tree_2',
    fileName: 'Dead Trees.glb',
    nodeName: 'DeadTree_2',
    centerAtNodeOrigin: true,
    targetHeight: 7.4,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: true,
    sinkY: 0.10,
  },
  dead_tree_3: {
    key: 'dead_tree_3',
    fileName: 'Dead Trees.glb',
    nodeName: 'DeadTree_3',
    centerAtNodeOrigin: true,
    targetHeight: 6.4,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: true,
    sinkY: 0.10,
  },
  dead_tree_4: {
    key: 'dead_tree_4',
    fileName: 'Dead Trees.glb',
    nodeName: 'DeadTree_4',
    centerAtNodeOrigin: true,
    targetHeight: 6.2,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: true,
    sinkY: 0.10,
  },
  dead_tree_5: {
    key: 'dead_tree_5',
    fileName: 'Dead Trees.glb',
    nodeName: 'DeadTree_5',
    centerAtNodeOrigin: true,
    targetHeight: 4.8,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: true,
    sinkY: 0.08,
  },
  dead_tree_6: {
    key: 'dead_tree_6',
    fileName: 'Dead Trees-F5I0Q7TwO5.glb',
    nodeName: 'DeadTree_6',
    centerAtNodeOrigin: true,
    targetHeight: 7.2,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: true,
    sinkY: 0.10,
  },
  dead_tree_7: {
    key: 'dead_tree_7',
    fileName: 'Dead Trees-F5I0Q7TwO5.glb',
    nodeName: 'DeadTree_7',
    centerAtNodeOrigin: true,
    targetHeight: 6.8,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: true,
    sinkY: 0.10,
  },
  dead_tree_8: {
    key: 'dead_tree_8',
    fileName: 'Dead Trees-F5I0Q7TwO5.glb',
    nodeName: 'DeadTree_8',
    centerAtNodeOrigin: true,
    targetHeight: 7.0,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: true,
    sinkY: 0.10,
  },
  dead_tree_9: {
    key: 'dead_tree_9',
    fileName: 'Dead Trees-F5I0Q7TwO5.glb',
    nodeName: 'DeadTree_9',
    centerAtNodeOrigin: true,
    targetHeight: 4.6,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: true,
    sinkY: 0.08,
  },
  dead_tree_10: {
    key: 'dead_tree_10',
    fileName: 'Dead Trees-F5I0Q7TwO5.glb',
    nodeName: 'DeadTree_10',
    centerAtNodeOrigin: true,
    targetHeight: 8.0,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: true,
    sinkY: 0.10,
  },
  bush: {
    key: 'bush',
    fileName: 'Bush.glb',
    targetHeight: 1.28,
    windSway: true,
    windAmp: 0.06,
    windFreq: 1.8,
    castShadow: true,
    sinkY: 0.05,
  },
  bush_flowers: {
    key: 'bush_flowers',
    fileName: 'Bush with Flowers.glb',
    targetHeight: 1.38,
    windSway: true,
    windAmp: 0.065,
    windFreq: 1.85,
    castShadow: true,
    sinkY: 0.05,
  },
  plant: {
    key: 'plant',
    fileName: 'Plant.glb',
    targetHeight: 0.78,
    windSway: true,
    windAmp: 0.055,
    windFreq: 1.9,
    castShadow: false,
    sinkY: 0.03,
  },
  plant_big: {
    key: 'plant_big',
    fileName: 'Plant Big-MbhbP7JrTI.glb',
    targetHeight: 1.48,
    windSway: true,
    windAmp: 0.075,
    windFreq: 1.75,
    castShadow: true,
    sinkY: 0.04,
  },
  fern: {
    key: 'fern',
    fileName: 'Fern.glb',
    targetHeight: 0.82,
    windSway: true,
    windAmp: 0.16,
    windFreq: 2.0,
    castShadow: false,
    sinkY: 0.04,
  },
  clover: {
    key: 'clover',
    fileName: 'Clover.glb',
    targetHeight: 0.34,
    scaleXZ: 1.95,
    windSway: true,
    windAmp: 0.24,
    windFreq: 2.15,
    castShadow: false,
    sinkY: 0.02,
  },
  flower_group_1: {
    key: 'flower_group_1',
    fileName: 'Flower Group.glb',
    targetHeight: 0.62,
    windSway: true,
    windAmp: 0.05,
    windFreq: 2.15,
    castShadow: false,
    sinkY: 0.02,
  },
  flower_group_2: {
    key: 'flower_group_2',
    fileName: 'Flower Group-LqTljN6Wg2.glb',
    targetHeight: 0.68,
    windSway: true,
    windAmp: 0.055,
    windFreq: 2.1,
    castShadow: false,
    sinkY: 0.02,
  },
  flower_single: {
    key: 'flower_single',
    fileName: 'Flower Single.glb',
    targetHeight: 0.56,
    windSway: true,
    windAmp: 0.05,
    windFreq: 2.2,
    castShadow: false,
    sinkY: 0.02,
  },
  flower_petal: {
    key: 'flower_petal',
    fileName: 'Flower Petal.glb',
    targetHeight: 0.14,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: false,
    sinkY: 0.0,
  },
  grass: {
    key: 'grass',
    fileName: 'Grass.glb',
    targetHeight: 0.44,
    scaleXZ: 2.55,
    windSway: true,
    windAmp: 0.34,
    windFreq: 2.35,
    castShadow: false,
    sinkY: 0.03,
  },
  grass_wispy: {
    key: 'grass_wispy',
    fileName: 'Grass Wispy.glb',
    targetHeight: 0.54,
    scaleXZ: 1.65,
    windSway: true,
    windAmp: 0.36,
    windFreq: 2.25,
    castShadow: false,
    sinkY: 0.03,
  },
  tall_grass: {
    key: 'tall_grass',
    fileName: 'Tall Grass.glb',
    targetHeight: 0.88,
    scaleXZ: 1.45,
    windSway: true,
    windAmp: 0.28,
    windFreq: 2.05,
    castShadow: false,
    sinkY: 0.03,
  },
  mushroom: {
    key: 'mushroom',
    fileName: 'Mushroom.glb',
    targetHeight: 0.28,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: false,
    sinkY: 0.015,
  },
  mushroom_shelf: {
    key: 'mushroom_shelf',
    fileName: 'Mushroom Laetiporus.glb',
    targetHeight: 0.42,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: false,
    sinkY: 0.02,
  },
  rock_medium_1: {
    key: 'rock_medium_1',
    fileName: 'Rock Medium.glb',
    targetHeight: 1.35,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: true,
    sinkY: 0.08,
  },
  rock_medium_2: {
    key: 'rock_medium_2',
    fileName: 'Rock Medium-s1OJ3bBzqc.glb',
    targetHeight: 1.55,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: true,
    sinkY: 0.08,
  },
  pebble_round: {
    key: 'pebble_round',
    fileName: 'Pebble Round.glb',
    targetHeight: 0.14,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: false,
    sinkY: 0.01,
  },
  pebble_square: {
    key: 'pebble_square',
    fileName: 'Pebble Square.glb',
    targetHeight: 0.18,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: false,
    sinkY: 0.01,
  },
  rock_path_round_wide: {
    key: 'rock_path_round_wide',
    fileName: 'Rock Path Round Wide.glb',
    targetHeight: 0.12,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: false,
    sinkY: 0.01,
  },
  rock_path_round_small: {
    key: 'rock_path_round_small',
    fileName: 'Rock Path Round Small.glb',
    targetHeight: 0.11,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: false,
    sinkY: 0.01,
  },
  rock_path_square_wide: {
    key: 'rock_path_square_wide',
    fileName: 'Rock Path Square Wide.glb',
    targetHeight: 0.15,
    windSway: false,
    windAmp: 0,
    windFreq: 1,
    castShadow: false,
    sinkY: 0.01,
  },
  palm_1: {
    key: 'palm_1',
    fileName: 'Palm Trees.glb',
    nodeName: 'PalmTree_1',
    centerAtNodeOrigin: true,
    targetHeight: 11.2,
    windSway: true,
    windAmp: 0.18,
    windFreq: 1.45,
    castShadow: true,
    sinkY: 0.1,
  },
  palm_2: {
    key: 'palm_2',
    fileName: 'Palm Trees.glb',
    nodeName: 'PalmTree_2',
    centerAtNodeOrigin: true,
    targetHeight: 10.6,
    windSway: true,
    windAmp: 0.18,
    windFreq: 1.4,
    castShadow: true,
    sinkY: 0.1,
  },
  palm_3: {
    key: 'palm_3',
    fileName: 'Palm Trees.glb',
    nodeName: 'PalmTree_3',
    centerAtNodeOrigin: true,
    targetHeight: 9.2,
    windSway: true,
    windAmp: 0.17,
    windFreq: 1.5,
    castShadow: true,
    sinkY: 0.1,
  },
  palm_4: {
    key: 'palm_4',
    fileName: 'Palm Trees.glb',
    nodeName: 'PalmTree_4',
    centerAtNodeOrigin: true,
    targetHeight: 8.2,
    windSway: true,
    windAmp: 0.16,
    windFreq: 1.55,
    castShadow: true,
    sinkY: 0.1,
  },
  palm_5: {
    key: 'palm_5',
    fileName: 'Palm Trees.glb',
    nodeName: 'PalmTree_5',
    centerAtNodeOrigin: true,
    targetHeight: 6.4,
    windSway: true,
    windAmp: 0.14,
    windFreq: 1.6,
    castShadow: true,
    sinkY: 0.08,
  },
};

export const NATURE_GLB_KEYS: readonly NatureGlbKey[] = Object.keys(
  NATURE_GLB_SPECS,
) as NatureGlbKey[];

const PALM_PACK_URL = new URL('../assets/nature/Palm Trees.glb', import.meta.url).href;
const PINE_PACK_URL = new URL('../assets/nature/Pine Trees.glb', import.meta.url).href;
const DEAD_PACK_A_URL = new URL('../assets/nature/Dead Trees.glb', import.meta.url).href;
const DEAD_PACK_B_URL = new URL('../assets/nature/Dead Trees-F5I0Q7TwO5.glb', import.meta.url).href;

/** Static Vite asset URLs (bundled as hashed GLB assets by Vite assetsInclude). */
const NATURE_GLB_URLS: Record<NatureGlbKey, string> = {
  tree_1: new URL('../assets/nature/Tree.glb', import.meta.url).href,
  tree_2: new URL('../assets/nature/Tree-aVOxaHRPWe.glb', import.meta.url).href,
  tree_3: new URL('../assets/nature/Tree-qZtx0AHhcy.glb', import.meta.url).href,
  pine_1: PINE_PACK_URL,
  pine_2: PINE_PACK_URL,
  pine_3: PINE_PACK_URL,
  pine_4: PINE_PACK_URL,
  pine_5: PINE_PACK_URL,
  twisted_tree_1: new URL('../assets/nature/Twisted Tree.glb', import.meta.url).href,
  twisted_tree_2: new URL('../assets/nature/Twisted Tree-8oraKn9m0x.glb', import.meta.url).href,
  dead_tree_1: DEAD_PACK_A_URL,
  dead_tree_2: DEAD_PACK_A_URL,
  dead_tree_3: DEAD_PACK_A_URL,
  dead_tree_4: DEAD_PACK_A_URL,
  dead_tree_5: DEAD_PACK_A_URL,
  dead_tree_6: DEAD_PACK_B_URL,
  dead_tree_7: DEAD_PACK_B_URL,
  dead_tree_8: DEAD_PACK_B_URL,
  dead_tree_9: DEAD_PACK_B_URL,
  dead_tree_10: DEAD_PACK_B_URL,
  bush: new URL('../assets/nature/Bush.glb', import.meta.url).href,
  bush_flowers: new URL('../assets/nature/Bush with Flowers.glb', import.meta.url).href,
  plant: new URL('../assets/nature/Plant.glb', import.meta.url).href,
  plant_big: new URL('../assets/nature/Plant Big-MbhbP7JrTI.glb', import.meta.url).href,
  fern: new URL('../assets/nature/Fern.glb', import.meta.url).href,
  clover: new URL('../assets/nature/Clover.glb', import.meta.url).href,
  flower_group_1: new URL('../assets/nature/Flower Group.glb', import.meta.url).href,
  flower_group_2: new URL('../assets/nature/Flower Group-LqTljN6Wg2.glb', import.meta.url).href,
  flower_single: new URL('../assets/nature/Flower Single.glb', import.meta.url).href,
  flower_petal: new URL('../assets/nature/Flower Petal.glb', import.meta.url).href,
  grass: new URL('../assets/nature/Grass.glb', import.meta.url).href,
  grass_wispy: new URL('../assets/nature/Grass Wispy.glb', import.meta.url).href,
  tall_grass: new URL('../assets/nature/Tall Grass.glb', import.meta.url).href,
  mushroom: new URL('../assets/nature/Mushroom.glb', import.meta.url).href,
  mushroom_shelf: new URL('../assets/nature/Mushroom Laetiporus.glb', import.meta.url).href,
  rock_medium_1: new URL('../assets/nature/Rock Medium.glb', import.meta.url).href,
  rock_medium_2: new URL('../assets/nature/Rock Medium-s1OJ3bBzqc.glb', import.meta.url).href,
  pebble_round: new URL('../assets/nature/Pebble Round.glb', import.meta.url).href,
  pebble_square: new URL('../assets/nature/Pebble Square.glb', import.meta.url).href,
  rock_path_round_wide: new URL('../assets/nature/Rock Path Round Wide.glb', import.meta.url).href,
  rock_path_round_small: new URL('../assets/nature/Rock Path Round Small.glb', import.meta.url).href,
  rock_path_square_wide: new URL('../assets/nature/Rock Path Square Wide.glb', import.meta.url).href,
  palm_1: PALM_PACK_URL,
  palm_2: PALM_PACK_URL,
  palm_3: PALM_PACK_URL,
  palm_4: PALM_PACK_URL,
  palm_5: PALM_PACK_URL,
};

export interface NatureMeshPart {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.MeshStandardMaterial;
  readonly isFoliage: boolean;
}

export interface PreparedNatureTemplate {
  readonly key: NatureGlbKey;
  readonly spec: NatureGlbSpec;
  readonly parts: readonly NatureMeshPart[];
  readonly size: THREE.Vector3;
}

const templateCache = new Map<NatureGlbKey, PreparedNatureTemplate>();
const inflightLoads = new Map<NatureGlbKey, Promise<PreparedNatureTemplate | null>>();
const rawSceneLoads = new Map<string, Promise<THREE.Object3D | null>>();
const preparedMaterialCache = new Map<string, { material: THREE.MeshStandardMaterial; isFoliage: boolean }>();
let _natureMaterialHook: ((mat: THREE.Material) => void) | null = null;
let _natureAnisotropy = 4;

/** Register a material hook (e.g. CSM setup) for all cached & future nature GLB materials. */
export function setNatureGlbMaterialHook(cb: ((mat: THREE.Material) => void) | null): void {
  _natureMaterialHook = cb;
  if (cb) {
    for (const entry of preparedMaterialCache.values()) {
      cb(entry.material);
    }
  }
}

/** Configure texture anisotropy for loaded nature GLB foliage & bark maps. */
export function setNatureGlbAnisotropy(aniso: number): void {
  _natureAnisotropy = Math.max(1, Math.min(8, Math.floor(aniso)));
  for (const entry of preparedMaterialCache.values()) {
    if (entry.material.map) {
      entry.material.map.anisotropy = _natureAnisotropy;
      entry.material.map.needsUpdate = true;
    }
  }
}

function isBrowserRuntime(): boolean {
  return typeof window !== 'undefined' && typeof fetch === 'function';
}

function loadRawGltfScene(url: string): Promise<THREE.Object3D | null> {
  const existing = rawSceneLoads.get(url);
  if (existing) return existing;
  const p = new Promise<THREE.Object3D | null>((resolve) => {
    getSharedGltfLoader().load(
      url,
      (gltf) => resolve(gltf.scene),
      undefined,
      (err) => {
        console.warn(`[natureGlbLoader] Failed loading GLB (${url}):`, err);
        rawSceneLoads.delete(url);
        resolve(null);
      },
    );
  });
  rawSceneLoads.set(url, p);
  return p;
}

function isFoliageMaterialName(name: string, hasTransparency: boolean): boolean {
  const n = name.toLowerCase();
  if (
    n.includes('bark') ||
    n.includes('trunk') ||
    n.includes('rock') ||
    n.includes('stone') ||
    n.includes('mushroom')
  ) {
    return false;
  }
  return (
    hasTransparency ||
    n.includes('leaf') ||
    n.includes('leaves') ||
    n.includes('flower') ||
    n.includes('grass') ||
    n.includes('clover') ||
    n.includes('fern') ||
    n.includes('foliage') ||
    n.includes('petal')
  );
}

/**
 * Normalizes a GLB material for crisp PBR rendering under Catania's sunlight/night lighting:
 * - Converts `alphaMode: BLEND` foliage cards to clean `alphaTest` cutout so overlapping leaves
 *   never suffer transparency depth-sorting artifacts and cast accurate cutout shadows.
 * - Hooks GPU `applyFoliageWindShader` onto swaying botanical parts.
 */
function prepareNatureMaterial(
  rawMat: THREE.Material,
  spec: NatureGlbSpec,
): { material: THREE.MeshStandardMaterial; isFoliage: boolean } {
  const cacheKey = `${rawMat.uuid}|${spec.windSway ? 1 : 0}|${spec.windAmp}|${spec.windFreq}`;
  const cached = preparedMaterialCache.get(cacheKey);
  if (cached) return cached;

  const src = rawMat as THREE.MeshStandardMaterial;
  const mat = src.clone();
  const isFoliage = isFoliageMaterialName(mat.name || '', Boolean(mat.transparent || mat.alphaMap));

  if (mat.map) {
    mat.map.colorSpace = THREE.SRGBColorSpace;
    mat.map.anisotropy = _natureAnisotropy;
  }

  // Convert alpha-blended foliage cards to crisp depth-writing alpha-test cutout
  if (isFoliage && (mat.transparent || mat.alphaTest > 0 || mat.map)) {
    const wasBlend = mat.transparent || mat.alphaTest > 0;
    if (wasBlend) {
      mat.transparent = false;
      mat.alphaTest = 0.42;
      mat.depthWrite = true;
    }
    mat.side = THREE.DoubleSide;
    mat.roughness = Math.max(mat.roughness ?? 0.82, 0.78);
    mat.metalness = 0.0;
    mat.envMapIntensity = 0.55;
  } else {
    mat.roughness = Math.max(mat.roughness ?? 0.85, 0.82);
    mat.metalness = Math.min(mat.metalness ?? 0.0, 0.08);
    mat.envMapIntensity = 0.45;
  }

  if (spec.windSway && isFoliage) {
    applyFoliageWindShader(mat, spec.windAmp, spec.windFreq);
  }

  _natureMaterialHook?.(mat);
  mat.needsUpdate = true;
  const entry = { material: mat, isFoliage };
  preparedMaterialCache.set(cacheKey, entry);
  return entry;
}

/**
 * Extracts all meshes from a loaded GLB scene, bakes their local hierarchy transforms into
 * normalized geometries (centered on X/Z, grounded strictly at `minY = -spec.sinkY`,
 * scaled uniformly so total height = `spec.targetHeight`).
 */
function prepareNatureTemplate(
  key: NatureGlbKey,
  sceneRoot: THREE.Object3D,
): PreparedNatureTemplate {
  const spec = NATURE_GLB_SPECS[key];
  sceneRoot.updateMatrixWorld(true);

  const targetRoot =
    (spec.nodeName ? sceneRoot.getObjectByName(spec.nodeName) : null) ?? sceneRoot;
  targetRoot.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(targetRoot);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);

  let anchorX = rawCenter.x;
  let anchorZ = rawCenter.z;
  if (spec.centerAtNodeOrigin) {
    const nodePos = new THREE.Vector3();
    targetRoot.getWorldPosition(nodePos);
    anchorX = nodePos.x;
    anchorZ = nodePos.z;
  }

  const rawH = Math.max(rawSize.y, 0.01);
  const uniformScale = spec.targetHeight / rawH;
  const xzMul = spec.scaleXZ ?? 1.0;

  // Bake centering (X/Z), grounding (minY -> -sinkY), and 1:1 metric scale into each sub-mesh geometry
  const normMatrix = new THREE.Matrix4()
    .makeTranslation(0, -spec.sinkY, 0)
    .multiply(new THREE.Matrix4().makeScale(uniformScale * xzMul, uniformScale, uniformScale * xzMul))
    .multiply(new THREE.Matrix4().makeTranslation(-anchorX, -rawBox.min.y, -anchorZ));

  const parts: NatureMeshPart[] = [];
  const bakedMatrix = new THREE.Matrix4();

  targetRoot.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
    const rawMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const baseMat = rawMats[0];
    if (!baseMat) return;

    const geo = obj.geometry.clone();
    bakedMatrix.multiplyMatrices(normMatrix, obj.matrixWorld);
    geo.applyMatrix4(bakedMatrix);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    const { material, isFoliage } = prepareNatureMaterial(baseMat, spec);
    parts.push({ geometry: geo, material, isFoliage });
  });

  const finalSize = new THREE.Vector3(
    rawSize.x * uniformScale * xzMul,
    rawSize.y * uniformScale,
    rawSize.z * uniformScale * xzMul,
  );
  return { key, spec, parts, size: finalSize };
}

export function loadNatureGlbTemplate(
  key: NatureGlbKey,
): Promise<PreparedNatureTemplate | null> {
  const cached = templateCache.get(key);
  if (cached) return Promise.resolve(cached);

  if (!isBrowserRuntime()) {
    return Promise.resolve(null);
  }

  const inflight = inflightLoads.get(key);
  if (inflight) return inflight;

  const url = NATURE_GLB_URLS[key];
  const promise = loadRawGltfScene(url).then((scene) => {
    if (!scene) {
      inflightLoads.delete(key);
      return null;
    }
    try {
      const tpl = prepareNatureTemplate(key, scene);
      templateCache.set(key, tpl);
      return tpl;
    } catch (err) {
      console.warn(`[natureGlbLoader] Failed preparing "${key}":`, err);
      inflightLoads.delete(key);
      return null;
    }
  });

  inflightLoads.set(key, promise);
  return promise;
}

/** Preloads a set of nature GLB keys concurrently (safe no-op in headless Node). */
export function preloadNatureGlbTemplates(
  keys: readonly NatureGlbKey[] = NATURE_GLB_KEYS,
): Promise<void> {
  if (!isBrowserRuntime()) return Promise.resolve();
  return Promise.all(keys.map((k) => loadNatureGlbTemplate(k))).then(() => undefined);
}

/**
 * Mounts a single normalized GLB nature template into a target `THREE.Group` (used by
 * individual catalog asset builders in `src/assets/nature/*.ts`).
 * While loading, any synchronous fallback children remain visible; once the GLB resolves,
 * fallback children are removed and replaced by the real textured GLB meshes.
 */
export function attachNatureGlbToGroup(
  group: THREE.Group,
  key: NatureGlbKey,
  options: {
    scale?: number;
    castShadow?: boolean;
    receiveShadow?: boolean;
    tint?: THREE.ColorRepresentation;
  } = {},
): void {
  if (!isBrowserRuntime()) return;

  const applyTemplate = (tpl: PreparedNatureTemplate | null): void => {
    if (!tpl || group.userData.__disposed) return;

    // Remove fallback primitive placeholders
    for (let i = group.children.length - 1; i >= 0; i--) {
      const child = group.children[i];
      if (child.userData?.isGlbFallback) {
        group.remove(child);
        if (child instanceof THREE.Mesh && child.geometry && child.userData?.sharedGeometry !== true) {
          child.geometry.dispose();
        }
      }
    }

    const cast = options.castShadow ?? tpl.spec.castShadow;
    const recv = options.receiveShadow ?? true;
    const extraScale = options.scale ?? 1.0;

    const holder = new THREE.Group();
    holder.name = `glb_${key}`;
    holder.scale.setScalar(extraScale);

    for (const part of tpl.parts) {
      let mat = part.material;
      if (options.tint !== undefined && part.isFoliage) {
        mat = part.material.clone();
        mat.color.multiply(new THREE.Color(options.tint));
      }
      const mesh = new THREE.Mesh(part.geometry, mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = recv;
      mesh.userData.sharedGeometry = true;
      holder.add(mesh);
    }

    group.add(holder);
  };

  const cached = templateCache.get(key);
  if (cached) {
    applyTemplate(cached);
  } else {
    void loadNatureGlbTemplate(key).then(applyTemplate);
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
 * CITY-WIDE GPU INSTANCED NATURE COLLECTOR
 * ═══════════════════════════════════════════════════════════════════════════ */

export interface NatureInstanceSpec {
  readonly key: NatureGlbKey;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  /** Uniform scale multiplier relative to the template's 1:1 `targetHeight` */
  readonly scale: number;
  /** Optional non-uniform Y scale multiplier (defaults to 1.0) */
  readonly scaleY?: number;
  /** Optional per-instance color tint (multiplied on foliage/flower parts only) */
  readonly tintHex?: number;
}

/** Deterministic variant pickers for natural visual diversity across avenues & parks. */
const BROADLEAF_VARIANTS: readonly NatureGlbKey[] = ['tree_1', 'tree_2', 'tree_3'];
const PINE_VARIANTS: readonly NatureGlbKey[] = ['pine_1', 'pine_2', 'pine_3', 'pine_4', 'pine_5'];
const TWISTED_VARIANTS: readonly NatureGlbKey[] = ['twisted_tree_1', 'twisted_tree_2'];
const DEAD_TREE_VARIANTS: readonly NatureGlbKey[] = [
  'dead_tree_1',
  'dead_tree_2',
  'dead_tree_3',
  'dead_tree_4',
  'dead_tree_5',
  'dead_tree_6',
  'dead_tree_7',
  'dead_tree_8',
  'dead_tree_9',
  'dead_tree_10',
];
const PALM_VARIANTS: readonly NatureGlbKey[] = ['palm_1', 'palm_2', 'palm_3', 'palm_4', 'palm_5'];
const FLOWER_GROUP_VARIANTS: readonly NatureGlbKey[] = ['flower_group_1', 'flower_group_2'];
const ROCK_VARIANTS: readonly NatureGlbKey[] = ['rock_medium_1', 'rock_medium_2'];

export function pickNatureVariant(
  family: 'broadleaf' | 'pine' | 'twisted' | 'dead' | 'palm' | 'flower_group' | 'rock',
  seed: number,
): NatureGlbKey {
  const idx = Math.abs(Math.floor(seed * 9973)) | 0;
  switch (family) {
    case 'broadleaf':
      return BROADLEAF_VARIANTS[idx % BROADLEAF_VARIANTS.length];
    case 'pine':
      return PINE_VARIANTS[idx % PINE_VARIANTS.length];
    case 'twisted':
      return TWISTED_VARIANTS[idx % TWISTED_VARIANTS.length];
    case 'dead':
      return DEAD_TREE_VARIANTS[idx % DEAD_TREE_VARIANTS.length];
    case 'palm':
      return PALM_VARIANTS[idx % PALM_VARIANTS.length];
    case 'flower_group':
      return FLOWER_GROUP_VARIANTS[idx % FLOWER_GROUP_VARIANTS.length];
    case 'rock':
      return ROCK_VARIANTS[idx % ROCK_VARIANTS.length];
  }
}

const ADAPTIVE_GRASS_KEYS: ReadonlySet<NatureGlbKey> = new Set<NatureGlbKey>([
  'grass',
  'grass_wispy',
  'clover',
  'tall_grass',
]);

const NATURE_CELL_SIZE = 170;

type NatureVisibilityCategory = 'micro' | 'mid' | 'tree';

const MICRO_NATURE_KEYS: ReadonlySet<NatureGlbKey> = new Set<NatureGlbKey>([
  'grass',
  'grass_wispy',
  'clover',
  'tall_grass',
  'flower_group_1',
  'flower_group_2',
  'flower_single',
  'flower_petal',
  'mushroom',
  'mushroom_shelf',
  'pebble_round',
  'pebble_square',
  'rock_path_round_wide',
  'rock_path_round_small',
  'rock_path_square_wide',
]);

const MID_NATURE_KEYS: ReadonlySet<NatureGlbKey> = new Set<NatureGlbKey>([
  'bush',
  'bush_flowers',
  'plant',
  'plant_big',
  'fern',
  'rock_medium_1',
  'rock_medium_2',
]);

function classifyNatureVisibilityCategory(key: NatureGlbKey): NatureVisibilityCategory {
  if (MICRO_NATURE_KEYS.has(key)) return 'micro';
  if (MID_NATURE_KEYS.has(key)) return 'mid';
  return 'tree';
}

interface SpatialNatureCell {
  readonly mesh: THREE.InstancedMesh;
  readonly cx: number;
  readonly cz: number;
  readonly radius: number;
  readonly category: NatureVisibilityCategory;
  readonly wantShadow: boolean;
}

/** Deterministic Fisher-Yates shuffle so reducing InstancedMesh.count thins grass uniformly city-wide. */
function shuffleDeterministic<T>(items: readonly T[], seed: number): T[] {
  const out = items.slice();
  let s = seed >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Collects thousands of nature placements synchronously during `buildCity()`, then asynchronously
 * materializes batched `THREE.InstancedMesh` pools per GLB template part into a single city group.
 * Keeps draw calls minimal (~45 total for the entire city's GLB vegetation), supports runtime
 * FPS-adaptive density scaling for low grass carpets, and works safely in headless Node unit tests.
 */
export class NatureInstancedCollector {
  readonly group: THREE.Group;
  private readonly buckets = new Map<NatureGlbKey, NatureInstanceSpec[]>();
  private readonly adaptiveGrassMeshes: Array<{ mesh: THREE.InstancedMesh; maxCount: number }> = [];
  private readonly spatialCells: SpatialNatureCell[] = [];
  private readonly isSoftwareGl: boolean;
  private grassDensityRatio: number;
  private readonly minGrassRatio: number;
  private emaFrameDt = 1 / 60;
  private adaptCooldown = 0;
  private hasVisibilityFocus = false;
  private lastVisX = 0;
  private lastVisZ = 0;
  private lastVisDrawDist = 360;
  private lastVisCellCount = -1;
  private disposed = false;

  constructor(isSoftwareGl = false) {
    this.isSoftwareGl = isSoftwareGl;
    this.grassDensityRatio = isSoftwareGl ? 0.65 : 1.0;
    this.minGrassRatio = isSoftwareGl ? 0.32 : 0.45;
    this.group = new THREE.Group();
    this.group.name = 'catania-glb-nature-instanced';
  }

  add(spec: NatureInstanceSpec): void {
    let list = this.buckets.get(spec.key);
    if (!list) {
      list = [];
      this.buckets.set(spec.key, list);
    }
    list.push(spec);
  }

  /** Convenience helper: adds a tree scaled to a desired height in meters. */
  addTreeByHeight(
    family: 'broadleaf' | 'pine' | 'twisted' | 'dead' | 'palm',
    x: number,
    y: number,
    z: number,
    desiredHeightMeters: number,
    yaw: number,
    seed: number,
    tintHex?: number,
  ): void {
    const key = pickNatureVariant(family, seed);
    const baseH = NATURE_GLB_SPECS[key].targetHeight;
    const scale = Math.max(0.35, desiredHeightMeters / baseH);
    this.add({ key, x, y, z, yaw, scale, tintHex });
  }

  getTotalCount(): number {
    let n = 0;
    for (const list of this.buckets.values()) n += list.length;
    return n;
  }

  getKeyCount(key: NatureGlbKey): number {
    return this.buckets.get(key)?.length ?? 0;
  }

  getInstances(key: NatureGlbKey): readonly NatureInstanceSpec[] {
    return this.buckets.get(key) ?? [];
  }

  getGrassTotalCount(): number {
    let n = 0;
    for (const key of ADAPTIVE_GRASS_KEYS) {
      n += this.buckets.get(key)?.length ?? 0;
    }
    return n;
  }

  getActiveKeys(): NatureGlbKey[] {
    return Array.from(this.buckets.keys());
  }

  /** Sets the active density ratio [minGrassRatio..1.0] for wind-swaying low grass carpets. */
  setAdaptiveGrassScale(ratio: number): void {
    const clamped = Math.max(this.minGrassRatio, Math.min(1.0, ratio));
    this.grassDensityRatio = clamped;
    for (let i = 0; i < this.adaptiveGrassMeshes.length; i++) {
      const entry = this.adaptiveGrassMeshes[i];
      entry.mesh.count = Math.max(1, Math.round(entry.maxCount * clamped));
    }
  }

  /** Smoothly adapts instanced grass density in real time based on live frame time (zero allocations). */
  updateAdaptiveGrass(dt: number): void {
    if (this.adaptiveGrassMeshes.length === 0 || dt <= 0) return;
    const clampedDt = Math.min(0.1, Math.max(0.004, dt));
    this.emaFrameDt = this.emaFrameDt * 0.94 + clampedDt * 0.06;
    this.adaptCooldown += clampedDt;
    if (this.adaptCooldown < 0.45) return;
    this.adaptCooldown = 0;

    if (this.emaFrameDt > 0.0235 && this.grassDensityRatio > this.minGrassRatio) {
      this.setAdaptiveGrassScale(this.grassDensityRatio - 0.07);
    } else if (this.emaFrameDt < 0.0175 && this.grassDensityRatio < 1.0) {
      this.setAdaptiveGrassScale(this.grassDensityRatio + 0.05);
    }
  }

  /**
   * Distance-culls 280m spatial nature cells and restricts tree shadow casting to near CSM range.
   * Throttled by 12m movement or drawDistance change; zero per-frame allocations.
   */
  updateVisibility(focusX: number, focusZ: number, drawDistance: number): void {
    const cellCount = this.spatialCells.length;
    if (
      this.hasVisibilityFocus &&
      cellCount === this.lastVisCellCount &&
      Math.abs(drawDistance - this.lastVisDrawDist) < 1
    ) {
      const dx = focusX - this.lastVisX;
      const dz = focusZ - this.lastVisZ;
      if (dx * dx + dz * dz < 12 * 12) return;
    }

    this.hasVisibilityFocus = true;
    this.lastVisX = focusX;
    this.lastVisZ = focusZ;
    this.lastVisDrawDist = drawDistance;
    this.lastVisCellCount = cellCount;

    if (cellCount === 0) return;

    const microMax = Math.min(drawDistance * 0.42, 130);
    const midMax = Math.min(drawDistance * 0.68, 225);
    const treeMax = Math.min(Math.max(drawDistance + 90, 320), 460);
    const treeShadowMax = Math.min(drawDistance * 0.48, 150);

    for (let i = 0; i < cellCount; i++) {
      const cell = this.spatialCells[i];
      const dist = Math.hypot(cell.cx - focusX, cell.cz - focusZ);
      const maxDist =
        cell.category === 'micro' ? microMax : cell.category === 'mid' ? midMax : treeMax;
      const vis = dist <= maxDist + cell.radius;
      cell.mesh.visible = vis;
      if (cell.wantShadow) {
        cell.mesh.castShadow = vis && dist <= treeShadowMax + cell.radius;
      }
    }
  }

  /**
   * Loads only the GLB templates actually referenced in `buckets` and mounts spatially-partitioned
   * `THREE.InstancedMesh` pools into `this.group`.
   */
  flushAsync(): Promise<void> {
    if (!isBrowserRuntime() || this.disposed) return Promise.resolve();

    const entries = Array.from(this.buckets.entries()).filter(([, list]) => list.length > 0);
    const tasks = entries.map(([key, items]) =>
      loadNatureGlbTemplate(key).then((tpl) => {
        if (!tpl || this.disposed) return;
        this.mountTemplateInstances(tpl, items);
      }),
    );
    return Promise.all(tasks).then(() => {
      if (!this.disposed && this.hasVisibilityFocus) {
        this.updateVisibility(this.lastVisX, this.lastVisZ, this.lastVisDrawDist);
      }
    });
  }

  private mountTemplateInstances(
    tpl: PreparedNatureTemplate,
    rawItems: readonly NatureInstanceSpec[],
  ): void {
    if (rawItems.length === 0 || tpl.parts.length === 0) return;

    const isAdaptiveGrass = ADAPTIVE_GRASS_KEYS.has(tpl.key);
    const category = classifyNatureVisibilityCategory(tpl.key);
    const wantShadow = category === 'tree' && !this.isSoftwareGl && tpl.spec.castShadow;

    // Partition placements into 280m x 280m spatial cells so frustum & distance culling skip off-screen regions
    const cellMap = new Map<string, NatureInstanceSpec[]>();
    for (let i = 0; i < rawItems.length; i++) {
      const it = rawItems[i];
      const gx = Math.floor(it.x / NATURE_CELL_SIZE);
      const gz = Math.floor(it.z / NATURE_CELL_SIZE);
      const cellKey = `${gx}_${gz}`;
      let list = cellMap.get(cellKey);
      if (!list) {
        list = [];
        cellMap.set(cellKey, list);
      }
      list.push(it);
    }

    const mat4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const scl = new THREE.Vector3();
    const tint = new THREE.Color();

    for (const [cellKey, rawCellItems] of cellMap.entries()) {
      const items = isAdaptiveGrass
        ? shuffleDeterministic(rawCellItems, tpl.key.length * 7919 + rawCellItems.length)
        : rawCellItems;

      const count = items.length;
      if (count === 0) continue;

      for (let pIdx = 0; pIdx < tpl.parts.length; pIdx++) {
        const part = tpl.parts[pIdx];
        const inst = new THREE.InstancedMesh(part.geometry, part.material, count);
        inst.name = `nature_glb_${tpl.key}_${cellKey}_p${pIdx}`;
        inst.castShadow = wantShadow;
        inst.receiveShadow = true;

        let hasTint = false;
        for (let i = 0; i < count; i++) {
          const it = items[i];
          pos.set(it.x, it.y, it.z);
          euler.set(0, it.yaw, 0, 'YXZ');
          quat.setFromEuler(euler);
          scl.set(it.scale, it.scale * (it.scaleY ?? 1.0), it.scale);
          mat4.compose(pos, quat, scl);
          inst.setMatrixAt(i, mat4);

          if (part.isFoliage && it.tintHex !== undefined) {
            tint.setHex(it.tintHex);
            inst.setColorAt(i, tint);
            hasTint = true;
          } else if (hasTint) {
            tint.setHex(0xffffff);
            inst.setColorAt(i, tint);
          }
        }

        if (hasTint) {
          for (let i = 0; i < count; i++) {
            if (items[i].tintHex === undefined) {
              tint.setHex(0xffffff);
              inst.setColorAt(i, tint);
            }
          }
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        }

        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        inst.frustumCulled = true;
        inst.matrixAutoUpdate = false;
        inst.updateMatrix();

        const bs = inst.boundingSphere;
        const cx = bs ? bs.center.x : items[0].x;
        const cz = bs ? bs.center.z : items[0].z;
        const radius = bs ? bs.radius : NATURE_CELL_SIZE * 0.75;

        if (this.hasVisibilityFocus) {
          const dist = Math.hypot(cx - this.lastVisX, cz - this.lastVisZ);
          const maxDist =
            category === 'micro'
              ? Math.min(this.lastVisDrawDist * 0.42, 130)
              : category === 'mid'
                ? Math.min(this.lastVisDrawDist * 0.68, 225)
                : Math.min(Math.max(this.lastVisDrawDist + 90, 320), 460);
          const vis = dist <= maxDist + radius;
          inst.visible = vis;
          if (wantShadow) {
            inst.castShadow = vis && dist <= Math.min(this.lastVisDrawDist * 0.48, 150) + radius;
          }
        }

        if (isAdaptiveGrass) {
          inst.count = Math.max(1, Math.round(count * this.grassDensityRatio));
          this.adaptiveGrassMeshes.push({ mesh: inst, maxCount: count });
        }

        this.spatialCells.push({
          mesh: inst,
          cx,
          cz,
          radius,
          category,
          wantShadow,
        });
        this.group.add(inst);
      }
    }
  }

  dispose(): void {
    this.disposed = true;
    for (let i = 0; i < this.spatialCells.length; i++) {
      const mesh = this.spatialCells[i].mesh;
      mesh.parent?.remove(mesh);
      mesh.dispose();
    }
    this.spatialCells.length = 0;
    this.buckets.clear();
    this.adaptiveGrassMeshes.length = 0;
  }
}

export interface StreamedGrassSample {
  readonly key: 'grass' | 'grass_wispy' | 'clover';
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly scale: number;
  readonly scaleY: number;
  readonly tintHex: number;
}

/**
 * Asynchronously mounts wind-swaying low grass `InstancedMesh`es onto a streamed OSM chunk LOD0
 * group using the shared cached GLB templates (zero geometry/material duplication).
 * Safe against chunk unload: skips mounting if `targetGroup.userData.__disposed` is set.
 */
export function mountStreamedParkGrassCarpet(
  targetGroup: THREE.Group,
  samples: readonly StreamedGrassSample[],
): void {
  if (!isBrowserRuntime() || samples.length === 0) return;

  const grouped = new Map<'grass' | 'grass_wispy' | 'clover', StreamedGrassSample[]>();
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    let list = grouped.get(s.key);
    if (!list) {
      list = [];
      grouped.set(s.key, list);
    }
    list.push(s);
  }

  for (const [key, list] of grouped.entries()) {
    void loadNatureGlbTemplate(key).then((tpl) => {
      if (!tpl || targetGroup.userData.__disposed || list.length === 0) return;
      const mat4 = new THREE.Matrix4();
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const euler = new THREE.Euler();
      const scl = new THREE.Vector3();
      const tint = new THREE.Color();

      for (let pIdx = 0; pIdx < tpl.parts.length; pIdx++) {
        const part = tpl.parts[pIdx];
        const inst = new THREE.InstancedMesh(part.geometry, part.material, list.length);
        inst.name = `osm_park_grass_${key}_p${pIdx}`;
        inst.castShadow = false;
        inst.receiveShadow = true;
        inst.userData.sharedGeometry = true;
        inst.userData.sharedMaterial = true;

        for (let i = 0; i < list.length; i++) {
          const it = list[i];
          pos.set(it.x, it.y, it.z);
          euler.set(0, it.yaw, 0, 'YXZ');
          quat.setFromEuler(euler);
          scl.set(it.scale, it.scale * it.scaleY, it.scale);
          mat4.compose(pos, quat, scl);
          inst.setMatrixAt(i, mat4);
          if (part.isFoliage) {
            tint.setHex(it.tintHex);
            inst.setColorAt(i, tint);
          }
        }
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
        inst.matrixAutoUpdate = false;
        inst.updateMatrix();
        targetGroup.add(inst);
      }
    });
  }
}

/* ── Active City-Build Collector Context ─────────────────────────────────── */

let activeCityCollector: NatureInstancedCollector | null = null;

/** Begins a city-wide GLB nature collection session (called at start of `buildCity()`). */
export function beginCityNatureCollection(isSoftwareGl = false): NatureInstancedCollector {
  activeCityCollector = new NatureInstancedCollector(isSoftwareGl);
  return activeCityCollector;
}

/** Returns the active city-wide GLB nature collector during `buildCity()`, or `null` outside it. */
export function getActiveCityNatureCollector(): NatureInstancedCollector | null {
  return activeCityCollector;
}

/** Ends the city-wide collection session (returns the collector for mounting & flushing). */
export function endCityNatureCollection(): NatureInstancedCollector | null {
  const c = activeCityCollector;
  activeCityCollector = null;
  return c;
}
