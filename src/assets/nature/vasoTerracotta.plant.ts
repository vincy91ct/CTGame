import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Pianta Ornamentale da Piazza e Dehors (Via Etnea, piazze — Plant / Flower Group GLB). */
export function buildVasoTerracotta(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'vaso_terracotta',
      groupName: 'plant_vaso_terracotta',
      variants: ['plant', 'flower_group_1', 'bush_flowers'],
      defaultScale: 1.05,
      fallbackColor: 0x457d3e,
      fallbackRadius: 0.45,
      fallbackHeight: 0.85,
    },
    options,
  );
}

export const VASO_TERRACOTTA_ASSET: AssetDescriptor = {
  id: 'vaso_terracotta',
  category: 'nature',
  displayNameIt: 'Pianta Ornamentale da Piazza',
  sourceFile: 'src/assets/nature/vasoTerracotta.plant.ts',
  build: buildVasoTerracotta,
};
