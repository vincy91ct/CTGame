import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/** Sentiero in Pietra Naturale (lastre tonde e quadrate per vialetti di parchi e giardini — Rock Path GLB). */
export function buildSentieroPietra(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'sentiero_pietra',
      groupName: 'nature_sentiero_pietra',
      variants: ['rock_path_round_wide', 'rock_path_square_wide', 'rock_path_round_small'],
      defaultScale: 1.0,
      fallbackColor: 0x8a8780,
      fallbackRadius: 0.9,
      fallbackHeight: 0.14,
    },
    options,
  );
}

export const SENTIERO_PIETRA_ASSET: AssetDescriptor = {
  id: 'sentiero_pietra',
  category: 'nature',
  displayNameIt: 'Sentiero in Pietra',
  sourceFile: 'src/assets/nature/sentieroPietra.plant.ts',
  build: buildSentieroPietra,
};
