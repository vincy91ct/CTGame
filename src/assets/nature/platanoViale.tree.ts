import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Platano Ornamentale da Viale (Platanus × acerifolia) — alberatura di grandi viali urbani (GLB). */
export function buildPlatanoViale(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'platano_viale',
      groupName: 'tree_platano_viale',
      variants: ['tree_1', 'tree_2', 'tree_3'],
      defaultScale: 1.12,
      fallbackColor: 0x3b6e35,
      fallbackRadius: 2.1,
      fallbackHeight: 8.3,
    },
    options,
  );
}

export const PLATANO_VIALE_ASSET: AssetDescriptor = {
  id: 'platano_viale',
  category: 'nature',
  displayNameIt: 'Platano da Viale',
  sourceFile: 'src/assets/nature/platanoViale.tree.ts',
  build: buildPlatanoViale,
};
