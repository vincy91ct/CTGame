import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Teatro Massimo Vincenzo Bellini — Piazza Vincenzo Bellini */
export const teatroMassimoBelliniMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_teatro_massimo_bellini',
  registryStructureId: 'teatro_massimo',
  displayNameIt: 'Teatro Massimo Vincenzo Bellini',
  sourceFile: 'src/assets/monuments/teatroMassimoBellini.monument.ts',
  worldBuilderModule: 'src/world/cataniaLandmarks.ts',
  archetype: 'theater',
  defaultDims: { width: 46, height: 24, depth: 58 },
});
