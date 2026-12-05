import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Felce da Sottobosco (Villa Bellini, Giardino Pacini, chiostri e parchi — Fern GLB). */
export function buildFelce(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'felce_sottobosco',
      groupName: 'plant_felce_sottobosco',
      variants: ['fern', 'plant'],
      defaultScale: 1.0,
      fallbackColor: 0x3b6e35,
      fallbackRadius: 0.7,
      fallbackHeight: 0.82,
    },
    options,
  );
}

export const FELCE_ASSET: AssetDescriptor = {
  id: 'felce_sottobosco',
  category: 'nature',
  displayNameIt: 'Felce da Sottobosco',
  sourceFile: 'src/assets/nature/felce.plant.ts',
  build: buildFelce,
};
