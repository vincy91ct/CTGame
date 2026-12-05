import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/**
 * Palma Phoenix canariensis (chioma monumentale — Villa Bellini, Piazza Roma, Lungomare).
 * Utilizza i modelli 3D estratti da `Palm Trees.glb`.
 */
export function buildPalmaPhoenix(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'palma_phoenix',
      groupName: 'tree_palma_phoenix',
      variants: ['palm_5', 'palm_4', 'palm_3'],
      fallbackRadius: 0.42,
      fallbackHeight: 6.8,
      fallbackColor: 0x346a31,
    },
    options,
  );
}

export const PALMA_PHOENIX_ASSET: AssetDescriptor = {
  id: 'palma_phoenix',
  category: 'nature',
  displayNameIt: 'Palma Phoenix Monumentale',
  sourceFile: 'src/assets/nature/palmaPhoenix.tree.ts',
  build: buildPalmaPhoenix,
};
