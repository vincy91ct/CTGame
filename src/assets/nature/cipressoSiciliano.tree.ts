import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Cipresso / Conifera slanciata (giardini storici e viali monumentali — modello 3D GLB). */
export function buildCipressoSiciliano(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'cipresso_siciliano',
      groupName: 'tree_cipresso_siciliano',
      variants: ['pine_2', 'pine_1'],
      defaultScale: 1.02,
      tint: 0xcbe8c8,
      fallbackColor: 0x244f28,
      fallbackRadius: 0.9,
      fallbackHeight: 7.8,
    },
    options,
  );
}

export const CIPRESSO_SICILIANO_ASSET: AssetDescriptor = {
  id: 'cipresso_siciliano',
  category: 'nature',
  displayNameIt: 'Cipresso Siciliano',
  sourceFile: 'src/assets/nature/cipressoSiciliano.tree.ts',
  build: buildCipressoSiciliano,
};
