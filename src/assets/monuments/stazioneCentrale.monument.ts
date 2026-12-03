import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Stazione di Catania Centrale — Piazza Giovanni XXIII */
export const stazioneCentraleMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_stazione_centrale',
  registryStructureId: 'stazione_centrale',
  displayNameIt: 'Stazione Catania Centrale',
  sourceFile: 'src/assets/monuments/stazioneCentrale.monument.ts',
  worldBuilderModule: 'src/world/cataniaLandmarks.ts',
  archetype: 'station',
  defaultDims: { width: 88, height: 18, depth: 28 },
});
