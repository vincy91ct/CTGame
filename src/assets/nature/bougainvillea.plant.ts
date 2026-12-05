import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Bougainvillea / Arbusto Fiorito siciliano (muretti, pergolati e giardini — GLB). */
export function buildBougainvillea(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'bougainvillea',
      groupName: 'plant_bougainvillea',
      variants: ['bush_flowers', 'flower_group_2'],
      defaultScale: 1.1,
      tint: 0xffd2ee,
      fallbackColor: 0xb53c88,
      fallbackRadius: 0.85,
      fallbackHeight: 1.5,
    },
    options,
  );
}

export const BOUGAINVILLEA_ASSET: AssetDescriptor = {
  id: 'bougainvillea',
  category: 'nature',
  displayNameIt: 'Bougainvillea Siciliana',
  sourceFile: 'src/assets/nature/bougainvillea.plant.ts',
  build: buildBougainvillea,
};
