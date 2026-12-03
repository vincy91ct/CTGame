import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Stazione di Catania Centrale — Piazza Papa Giovanni XXIII (1:1) */
export const stazioneCentraleMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_stazione_centrale',
  registryStructureId: 'stazione_centrale',
  displayNameIt: 'Stazione Catania Centrale',
  sourceFile: 'src/assets/monuments/stazioneCentrale.monument.ts',
  worldBuilderModule: 'src/world/monuments/stazioneCiminiereModule.ts',
  archetype: 'station',
  defaultDims: { width: 280, height: 22, depth: 110 },
});
