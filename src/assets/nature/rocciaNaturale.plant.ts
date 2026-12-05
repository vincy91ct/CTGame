import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Roccia & Ciottoli Naturali (parchi, aiuole rocciose e lungomare — Rock Medium / Pebble GLB). */
export function buildRocciaNaturale(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'roccia_naturale',
      groupName: 'nature_roccia_naturale',
      variants: ['rock_medium_1', 'rock_medium_2', 'pebble_round', 'pebble_square'],
      defaultScale: 1.0,
      fallbackColor: 0x6f6e6b,
      fallbackRadius: 0.9,
      fallbackHeight: 1.2,
    },
    options,
  );
}

export const ROCCIA_NATURALE_ASSET: AssetDescriptor = {
  id: 'roccia_naturale',
  category: 'nature',
  displayNameIt: 'Roccia e Ciottoli Naturali',
  sourceFile: 'src/assets/nature/rocciaNaturale.plant.ts',
  build: buildRocciaNaturale,
};
