import type { AssetBuildOptions, AssetDescriptor } from '../core/types';
import { buildHumanRig } from './_shared/humanRig';

/** Membro banda urbana ostile (modificabile individualmente in questo file) */
export const gangMemberPersonAsset: AssetDescriptor = {
  id: 'person_gang_member',
  category: 'people',
  displayNameIt: 'Membro Gang Urbana',
  sourceFile: 'src/assets/people/gangMember.person.ts',
  build(options: AssetBuildOptions = {}) {
    const rig = buildHumanRig(
      'person_gang_member',
      {
        skinColor: 0xdca982,
        hairColor: 0x1a1716,
        torsoColor: 0x26262a,
        pantsColor: 0x1f2228,
        shoesColor: 0x141518,
        accentColor: 0xb8222a,
        headgear: 'bandana',
      },
      options,
    );
    return { id: this.id, category: this.category, group: rig.group, dispose: rig.dispose };
  },
};
