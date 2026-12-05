import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Leccio Mediterraneo (Quercus ilex) — chioma scura compatta per viali e parchi storici (GLB). */
export function buildLeccioMediterraneo(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'leccio_mediterraneo',
      groupName: 'tree_leccio_mediterraneo',
      variants: ['tree_2', 'tree_1', 'tree_3'],
      defaultScale: 0.96,
      tint: 0xd4ebd0,
      fallbackColor: 0x2c5630,
      fallbackRadius: 1.6,
      fallbackHeight: 6.2,
    },
    options,
  );
}

export const LECCIO_MEDITERRANEO_ASSET: AssetDescriptor = {
  id: 'leccio_mediterraneo',
  category: 'nature',
  displayNameIt: 'Leccio Mediterraneo',
  sourceFile: 'src/assets/nature/leccioMediterraneo.tree.ts',
  build: buildLeccioMediterraneo,
};
