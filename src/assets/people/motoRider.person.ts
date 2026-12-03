import type { AssetBuildOptions, AssetDescriptor } from '../core/types';
import { buildHumanRig } from './_shared/humanRig';

/** Motociclista / scooterista con casco integrale (modificabile individualmente in questo file) */
export const motoRiderPersonAsset: AssetDescriptor = {
  id: 'person_moto_rider',
  category: 'people',
  displayNameIt: 'Motociclista con Casco',
  sourceFile: 'src/assets/people/motoRider.person.ts',
  build(options: AssetBuildOptions = {}) {
    const rig = buildHumanRig(
      'person_moto_rider',
      {
        skinColor: 0xe3b892,
        hairColor: 0x221b17,
        torsoColor: 0x232830,
        pantsColor: 0x1e2530,
        shoesColor: 0x121418,
        accentColor: 0xd03228,
        headgear: 'helmet',
      },
      options,
    );
    return { id: this.id, category: this.category, group: rig.group, dispose: rig.dispose };
  },
};
