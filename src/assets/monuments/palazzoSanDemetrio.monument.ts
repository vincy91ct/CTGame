import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Palazzo San Demetrio — Via Garibaldi / Piazza Duomo */
export const palazzoSanDemetrioMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_palazzo_san_demetrio',
  registryStructureId: 'palazzo_san_demetrio',
  displayNameIt: 'Palazzo San Demetrio',
  sourceFile: 'src/assets/monuments/palazzoSanDemetrio.monument.ts',
  worldBuilderModule: 'src/world/amenanoGaribaldi.ts',
  archetype: 'baroque_palace',
  defaultDims: { width: 26, height: 18, depth: 18 },
});
