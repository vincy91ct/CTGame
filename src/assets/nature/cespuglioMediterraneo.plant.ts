import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Cespuglio di Macchia Mediterranea (Bush GLB). */
export function buildCespuglioMediterraneo(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'cespuglio_mediterraneo',
      groupName: 'plant_cespuglio_mediterraneo',
      variants: ['bush', 'plant', 'fern'],
      defaultScale: 0.95,
      fallbackColor: 0x3b6e35,
      fallbackRadius: 0.72,
      fallbackHeight: 1.2,
    },
    options,
  );
}

export const CESPUGLIO_MEDITERRANEO_ASSET: AssetDescriptor = {
  id: 'cespuglio_mediterraneo',
  category: 'nature',
  displayNameIt: 'Cespuglio Mediterraneo',
  sourceFile: 'src/assets/nature/cespuglioMediterraneo.plant.ts',
  build: buildCespuglioMediterraneo,
};
