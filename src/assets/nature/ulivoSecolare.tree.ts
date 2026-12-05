import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Ulivo Secolare Siciliano (Olea europaea) — tronco nodoso (Twisted Tree GLB). */
export function buildUlivoSecolare(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'ulivo_secolare',
      groupName: 'tree_ulivo_secolare',
      variants: ['twisted_tree_1', 'twisted_tree_2'],
      defaultScale: 0.56,
      tint: 0xdce6d5,
      fallbackColor: 0x5c7552,
      fallbackRadius: 1.6,
      fallbackHeight: 5.5,
    },
    options,
  );
}

export const ULIVO_SECOLARE_ASSET: AssetDescriptor = {
  id: 'ulivo_secolare',
  category: 'nature',
  displayNameIt: 'Ulivo Secolare',
  sourceFile: 'src/assets/nature/ulivoSecolare.tree.ts',
  build: buildUlivoSecolare,
};
