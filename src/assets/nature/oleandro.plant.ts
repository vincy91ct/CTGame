import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Oleandro Fiorito Siciliano (Nerium oleander — Bush with Flowers GLB). */
export function buildOleandro(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'oleandro',
      groupName: 'plant_oleandro',
      variants: ['bush_flowers', 'bush'],
      defaultScale: 1.15,
      fallbackColor: 0x3b6e35,
      fallbackRadius: 0.9,
      fallbackHeight: 1.6,
    },
    options,
  );
}

export const OLEANDRO_ASSET: AssetDescriptor = {
  id: 'oleandro',
  category: 'nature',
  displayNameIt: 'Oleandro Fiorito',
  sourceFile: 'src/assets/nature/oleandro.plant.ts',
  build: buildOleandro,
};
