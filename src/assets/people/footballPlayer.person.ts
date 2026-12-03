import type { AssetBuildOptions, AssetDescriptor } from '../core/types';
import { buildHumanRig } from './_shared/humanRig';

/** Calciatore dello Stadio Massimino — maglia Rossoazzurra o trasferta (modificabile individualmente in questo file) */
export const footballPlayerPersonAsset: AssetDescriptor = {
  id: 'person_football_player',
  category: 'people',
  displayNameIt: 'Calciatore Stadio Massimino',
  sourceFile: 'src/assets/people/footballPlayer.person.ts',
  build(options: AssetBuildOptions = {}) {
    const isAway = (options.variant ?? 0) % 2 === 1;
    const rig = buildHumanRig(
      'person_football_player',
      {
        skinColor: 0xe3b892,
        hairColor: 0x241d17,
        torsoColor: isAway ? 0xf2f4f8 : 0x1a75c8,
        jerseyStripeColor: isAway ? 0x1f2b3a : 0xd6242a,
        pantsColor: isAway ? 0x242a33 : 0x173c73,
        shoesColor: 0x14161a,
      },
      options,
    );
    return { id: this.id, category: this.category, group: rig.group, dispose: rig.dispose };
  },
};
