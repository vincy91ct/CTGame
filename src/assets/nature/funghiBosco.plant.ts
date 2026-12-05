import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Funghi da Sottobosco (base tronchi ombreggiati nei parchi storici — Mushroom GLB). */
export function buildFunghiBosco(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'funghi_bosco',
      groupName: 'plant_funghi_bosco',
      variants: ['mushroom', 'mushroom_shelf'],
      defaultScale: 1.0,
      fallbackColor: 0xb88b5a,
      fallbackRadius: 0.25,
      fallbackHeight: 0.32,
    },
    options,
  );
}

export const FUNGHI_BOSCO_ASSET: AssetDescriptor = {
  id: 'funghi_bosco',
  category: 'nature',
  displayNameIt: 'Funghi da Sottobosco',
  sourceFile: 'src/assets/nature/funghiBosco.plant.ts',
  build: buildFunghiBosco,
};
