import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/**
 * Arancio Amaro Siciliano — viali storici di Catania (modello 3D GLB compatto).
 */
export function buildArancioAmaro(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'arancio_amaro',
      groupName: 'tree_arancio_amaro',
      variants: ['tree_3', 'tree_2'],
      defaultScale: 0.72,
      tint: 0xdcf5c8,
      fallbackColor: 0x356b2e,
      fallbackRadius: 1.0,
      fallbackHeight: 4.3,
    },
    options,
  );
}

export const ARANCIO_AMARO_ASSET: AssetDescriptor = {
  id: 'arancio_amaro',
  category: 'nature',
  displayNameIt: 'Arancio Amaro Siciliano',
  sourceFile: 'src/assets/nature/arancioAmaro.tree.ts',
  build: buildArancioAmaro,
};
