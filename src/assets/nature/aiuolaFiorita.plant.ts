import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Aiuola Fiorita ornamentale (Villa Bellini, Piazza Europa, piazze — Flower Group GLB). */
export function buildAiuolaFiorita(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'aiuola_fiorita',
      groupName: 'plant_aiuola_fiorita',
      variants: ['flower_group_1', 'flower_group_2', 'flower_single'],
      defaultScale: 1.05,
      fallbackColor: 0x457d3e,
      fallbackRadius: 0.6,
      fallbackHeight: 0.68,
    },
    options,
  );
}

export const AIUOLA_FIORITA_ASSET: AssetDescriptor = {
  id: 'aiuola_fiorita',
  category: 'nature',
  displayNameIt: 'Aiuola Fiorita',
  sourceFile: 'src/assets/nature/aiuolaFiorita.plant.ts',
  build: buildAiuolaFiorita,
};
