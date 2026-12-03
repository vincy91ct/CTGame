import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Fontana dell'Amenano — Lato Sud Piazza Duomo */
export const fontanaAmenanoMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_fontana_amenano',
  registryStructureId: 'fontana_amenano',
  displayNameIt: "Fontana dell'Amenano",
  sourceFile: 'src/assets/monuments/fontanaAmenano.monument.ts',
  worldBuilderModule: 'src/world/amenanoGaribaldi.ts',
  archetype: 'fountain',
  defaultDims: { width: 11, height: 7.2, depth: 7 },
});
