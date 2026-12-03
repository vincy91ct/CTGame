import type { AssetBuildOptions, AssetDescriptor } from '../core/types';
import { buildHumanRig } from './_shared/humanRig';

/** Protagonista giocabile di Catania (modificabile individualmente in questo file) */
export const playerPersonAsset: AssetDescriptor = {
  id: 'person_player',
  category: 'people',
  displayNameIt: 'Protagonista (Giocatore)',
  sourceFile: 'src/assets/people/player.person.ts',
  build(options: AssetBuildOptions = {}) {
    const rig = buildHumanRig(
      'person_player',
      {
        skinColor: 0xe6bc98,
        hairColor: 0x261d18,
        torsoColor: 0x243447,
        pantsColor: 0x202730,
        shoesColor: 0x16191e,
        heightScale: 1.02,
      },
      options,
    );
    return { id: this.id, category: this.category, group: rig.group, dispose: rig.dispose };
  },
};
