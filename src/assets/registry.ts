import type {
  AssetBuildOptions,
  AssetBuildResult,
  AssetCategory,
  AssetDescriptor,
} from './core/types';
import { VEHICLE_ASSETS } from './vehicles';
import { PEOPLE_ASSETS } from './people';
import { MONUMENT_ASSETS } from './monuments';
import { STREET_ASSETS } from './streets';
import { BUILDING_ASSETS } from './buildings';
import { TREE_ASSETS } from './trees';
import { PLANT_ASSETS } from './plants';
import { LAMP_ASSETS } from './lamps';

export type { AssetBuildOptions, AssetBuildResult, AssetCategory, AssetDescriptor };
export { VEHICLE_ASSETS } from './vehicles';
export { PEOPLE_ASSETS } from './people';
export { MONUMENT_ASSETS } from './monuments';
export { STREET_ASSETS } from './streets';
export { BUILDING_ASSETS } from './buildings';
export { TREE_ASSETS } from './trees';
export { PLANT_ASSETS } from './plants';
export { LAMP_ASSETS } from './lamps';

export const ASSET_CATEGORIES: readonly AssetCategory[] = [
  'vehicles',
  'people',
  'monuments',
  'streets',
  'buildings',
  'trees',
  'plants',
  'lamps',
] as const;

export const ASSETS_BY_CATEGORY: Readonly<Record<AssetCategory, readonly AssetDescriptor[]>> = {
  vehicles: VEHICLE_ASSETS,
  people: PEOPLE_ASSETS,
  monuments: MONUMENT_ASSETS,
  streets: STREET_ASSETS,
  buildings: BUILDING_ASSETS,
  trees: TREE_ASSETS,
  plants: PLANT_ASSETS,
  lamps: LAMP_ASSETS,
};

export const ALL_CATANIA_ASSETS: readonly AssetDescriptor[] = [
  ...VEHICLE_ASSETS,
  ...PEOPLE_ASSETS,
  ...MONUMENT_ASSETS,
  ...STREET_ASSETS,
  ...BUILDING_ASSETS,
  ...TREE_ASSETS,
  ...PLANT_ASSETS,
  ...LAMP_ASSETS,
];

export const ASSET_BY_ID: Readonly<Record<string, AssetDescriptor>> = Object.fromEntries(
  ALL_CATANIA_ASSETS.map((a) => [a.id, a]),
);

export function listAssetsByCategory(category: AssetCategory): readonly AssetDescriptor[] {
  return ASSETS_BY_CATEGORY[category];
}

export function getAssetDescriptor(id: string): AssetDescriptor | undefined {
  return ASSET_BY_ID[id];
}

export function buildAssetById(
  id: string,
  options?: AssetBuildOptions,
): AssetBuildResult {
  const desc = ASSET_BY_ID[id];
  if (!desc) {
    throw new Error(`Asset Catania non trovato nel registro: "${id}"`);
  }
  return desc.build(options);
}

export function getAssetCatalogSummary(): Record<AssetCategory, number> {
  return {
    vehicles: VEHICLE_ASSETS.length,
    people: PEOPLE_ASSETS.length,
    monuments: MONUMENT_ASSETS.length,
    streets: STREET_ASSETS.length,
    buildings: BUILDING_ASSETS.length,
    trees: TREE_ASSETS.length,
    plants: PLANT_ASSETS.length,
    lamps: LAMP_ASSETS.length,
  };
}
