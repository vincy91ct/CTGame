import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Siepe di Bosso (Villa Bellini, Piazza Roma, aiuole storiche — Bush GLB). */
export function buildSiepeBosso(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'siepe_bosso',
      groupName: 'plant_siepe_bosso',
      variants: ['bush', 'bush_flowers'],
      defaultScale: 0.85,
      fallbackColor: 0x2d5e32,
      fallbackRadius: 0.75,
      fallbackHeight: 1.05,
    },
    options,
  );
}

export const SIEPE_BOSSO_ASSET: AssetDescriptor = {
  id: 'siepe_bosso',
  category: 'nature',
  displayNameIt: 'Siepe di Bosso',
  sourceFile: 'src/assets/nature/siepeBosso.plant.ts',
  build: buildSiepeBosso,
};
