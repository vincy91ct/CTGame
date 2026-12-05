import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Ficus Magnolioides monumentale (Villa Bellini, Piazza Verga, Corso Italia — Twisted Tree GLB). */
export function buildFicusMagnolioides(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'ficus_magnolioides',
      groupName: 'tree_ficus_magnolioides',
      variants: ['twisted_tree_1', 'twisted_tree_2'],
      defaultScale: 1.08,
      fallbackColor: 0x2a542d,
      fallbackRadius: 2.8,
      fallbackHeight: 10.6,
    },
    options,
  );
}

export const FICUS_MAGNOLIOIDES_ASSET: AssetDescriptor = {
  id: 'ficus_magnolioides',
  category: 'nature',
  displayNameIt: 'Ficus Magnolioides Monumentale',
  sourceFile: 'src/assets/nature/ficusMagnolioides.tree.ts',
  build: buildFicusMagnolioides,
};
