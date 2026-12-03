import type { AssetBuildOptions, AssetDescriptor } from '../core/types';
import { buildHumanRig } from './_shared/humanRig';

/** Soccorritore Paramedico 118 con bande riflettenti (modificabile individualmente in questo file) */
export const paramedic118PersonAsset: AssetDescriptor = {
  id: 'person_paramedic_118',
  category: 'people',
  displayNameIt: 'Paramedico 118',
  sourceFile: 'src/assets/people/paramedic118.person.ts',
  build(options: AssetBuildOptions = {}) {
    const rig = buildHumanRig(
      'person_paramedic_118',
      {
        skinColor: 0xe6bc96,
        hairColor: 0x35271d,
        torsoColor: 0xeb641c,
        pantsColor: 0x1f3654,
        shoesColor: 0x191c22,
        highVisStripes: true,
      },
      options,
    );
    return { id: this.id, category: this.category, group: rig.group, dispose: rig.dispose };
  },
};
