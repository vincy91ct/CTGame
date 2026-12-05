import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Ciuffo d'Erba & Trifoglio (prati, bordi aiuole, dune di La Playa — Grass / Tall Grass / Clover GLB). */
export function buildErbaNaturale(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'erba_naturale',
      groupName: 'plant_erba_naturale',
      variants: ['grass', 'tall_grass', 'grass_wispy', 'clover'],
      defaultScale: 1.0,
      fallbackColor: 0x4b7d3c,
      fallbackRadius: 0.35,
      fallbackHeight: 0.55,
    },
    options,
  );
}

export const ERBA_NATURALE_ASSET: AssetDescriptor = {
  id: 'erba_naturale',
  category: 'nature',
  displayNameIt: 'Erba Naturale e Trifoglio',
  sourceFile: 'src/assets/nature/erbaNaturale.plant.ts',
  build: buildErbaNaturale,
};
