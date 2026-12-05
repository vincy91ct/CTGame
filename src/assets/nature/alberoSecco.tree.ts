import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Albero Secco / Tronco Vulcanico (bordi parchi, rovine e scarpate naturali — Dead Tree GLB). */
export function buildAlberoSecco(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'albero_secco',
      groupName: 'tree_albero_secco',
      variants: ['dead_tree_1', 'dead_tree_2'],
      defaultScale: 1.0,
      fallbackColor: 0x6b5c4d,
      fallbackRadius: 1.1,
      fallbackHeight: 7.0,
    },
    options,
  );
}

export const ALBERO_SECCO_ASSET: AssetDescriptor = {
  id: 'albero_secco',
  category: 'nature',
  displayNameIt: 'Albero Secco Naturale',
  sourceFile: 'src/assets/nature/alberoSecco.tree.ts',
  build: buildAlberoSecco,
};
