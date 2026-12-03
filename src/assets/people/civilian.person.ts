import type { AssetBuildOptions, AssetDescriptor } from '../core/types';
import { buildHumanRig } from './_shared/humanRig';

const CIVILIAN_PALETTE = [
  { torso: 0x3b6e8c, pants: 0x2a313a },
  { torso: 0xa64b3c, pants: 0x303036 },
  { torso: 0x4e7a52, pants: 0x3a3228 },
  { torso: 0xd1b88a, pants: 0x2c3948 },
];

/** Pedone civile catanese con varianti abbigliamento (modificabile individualmente in questo file) */
export const civilianPersonAsset: AssetDescriptor = {
  id: 'person_civilian',
  category: 'people',
  displayNameIt: 'Cittadino / Pedone Civile',
  sourceFile: 'src/assets/people/civilian.person.ts',
  build(options: AssetBuildOptions = {}) {
    const idx = Math.abs(options.variant ?? 0) % CIVILIAN_PALETTE.length;
    const p = CIVILIAN_PALETTE[idx];
    const rig = buildHumanRig(
      'person_civilian',
      {
        skinColor: 0xe3b893,
        hairColor: idx % 2 === 0 ? 0x2d2119 : 0x5c422c,
        torsoColor: p.torso,
        pantsColor: p.pants,
        shoesColor: 0x24262b,
      },
      options,
    );
    return { id: this.id, category: this.category, group: rig.group, dispose: rig.dispose };
  },
};
