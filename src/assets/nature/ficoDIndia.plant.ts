import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Pianta Mediterranea Costiera (Ognina, Li Cuti e parchi rocciosi — Plant Big GLB). */
export function buildFicoDIndia(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'fico_d_india',
      groupName: 'plant_fico_d_india',
      variants: ['plant_big', 'bush_flowers', 'fern'],
      defaultScale: 1.0,
      fallbackColor: 0x4b7c44,
      fallbackRadius: 0.78,
      fallbackHeight: 1.48,
    },
    options,
  );
}

export const FICO_D_INDIA_ASSET: AssetDescriptor = {
  id: 'fico_d_india',
  category: 'nature',
  displayNameIt: "Fico d'India / Pianta Costiera",
  sourceFile: 'src/assets/nature/ficoDIndia.plant.ts',
  build: buildFicoDIndia,
};
