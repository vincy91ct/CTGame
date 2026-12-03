import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Palazzo del Seminario dei Chierici — Piazza Duomo Sud */
export const palazzoChiericiMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_palazzo_chierici',
  registryStructureId: 'palazzo_chierici',
  displayNameIt: 'Palazzo del Seminario dei Chierici',
  sourceFile: 'src/assets/monuments/palazzoChierici.monument.ts',
  worldBuilderModule: 'src/world/amenanoGaribaldi.ts',
  archetype: 'baroque_palace',
  defaultDims: { width: 34, height: 18, depth: 20 },
});
