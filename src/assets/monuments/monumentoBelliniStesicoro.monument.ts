import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Monumento a Vincenzo Bellini — Piazza Stesicoro */
export const monumentoBelliniStesicoroMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_bellini_stesicoro',
  registryStructureId: 'monumento_bellini_stesicoro',
  displayNameIt: 'Monumento a Vincenzo Bellini',
  sourceFile: 'src/assets/monuments/monumentoBelliniStesicoro.monument.ts',
  worldBuilderModule: 'src/world/stesicoroBellini.ts',
  archetype: 'fountain',
  defaultDims: { width: 12, height: 14, depth: 12 },
});
