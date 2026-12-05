import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Agave / Pianta ornamentale a foglie grandi (scogliera ionica, parchi e aiuole rocciose — GLB). */
export function buildAgaveSiciliana(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'agave_siciliana',
      groupName: 'plant_agave_siciliana',
      variants: ['plant_big', 'fern', 'plant'],
      defaultScale: 0.85,
      tint: 0xd0ecd8,
      fallbackColor: 0x3b6f58,
      fallbackRadius: 0.65,
      fallbackHeight: 1.1,
    },
    options,
  );
}

export const AGAVE_SICILIANA_ASSET: AssetDescriptor = {
  id: 'agave_siciliana',
  category: 'nature',
  displayNameIt: 'Agave Siciliana',
  sourceFile: 'src/assets/nature/agaveSiciliana.plant.ts',
  build: buildAgaveSiciliana,
};
