import type { AssetBuildOptions, AssetDescriptor } from '../core/types';
import { buildHumanRig } from './_shared/humanRig';

/** Agente di Polizia di Stato (modificabile individualmente in questo file) */
export const policeOfficerPersonAsset: AssetDescriptor = {
  id: 'person_police_officer',
  category: 'people',
  displayNameIt: 'Agente di Polizia',
  sourceFile: 'src/assets/people/policeOfficer.person.ts',
  build(options: AssetBuildOptions = {}) {
    const rig = buildHumanRig(
      'person_police_officer',
      {
        skinColor: 0xe2b690,
        hairColor: 0x1e1a18,
        torsoColor: 0x1a3358,
        pantsColor: 0x142642,
        shoesColor: 0x121417,
        accentColor: 0x162b4c,
        headgear: 'police_cap',
        heightScale: 1.03,
      },
      options,
    );
    return { id: this.id, category: this.category, group: rig.group, dispose: rig.dispose };
  },
};
