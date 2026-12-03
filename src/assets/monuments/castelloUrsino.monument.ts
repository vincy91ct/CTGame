import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Castello Ursino (Federico II di Svevia) — Piazza Federico di Svevia */
export const castelloUrsinoMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_castello_ursino',
  registryStructureId: 'castello_ursino',
  displayNameIt: 'Castello Ursino',
  sourceFile: 'src/assets/monuments/castelloUrsino.monument.ts',
  worldBuilderModule: 'src/world/cataniaLandmarks.ts',
  archetype: 'castle',
  defaultDims: { width: 52, height: 22, depth: 52 },
});
