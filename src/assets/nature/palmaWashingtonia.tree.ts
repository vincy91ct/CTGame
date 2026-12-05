import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/**
 * Palma Washingtonia (Lungomare, Corso Italia, Viale Africa).
 * Utilizza i modelli 3D slanciati estratti da `Palm Trees.glb`.
 */
export function buildPalmaWashingtonia(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'palma_washingtonia',
      groupName: 'tree_palma_washingtonia',
      variants: ['palm_1', 'palm_2', 'palm_3'],
      fallbackRadius: 0.28,
      fallbackHeight: 9.8,
      fallbackColor: 0x3b6e35,
    },
    options,
  );
}

export const PALMA_WASHINGTONIA_ASSET: AssetDescriptor = {
  id: 'palma_washingtonia',
  category: 'nature',
  displayNameIt: 'Palma Washingtonia',
  sourceFile: 'src/assets/nature/palmaWashingtonia.tree.ts',
  build: buildPalmaWashingtonia,
};
