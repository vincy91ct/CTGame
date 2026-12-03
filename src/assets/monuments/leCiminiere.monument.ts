import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Centro Culturale e Fieristico Le Ciminiere — Viale Africa (1:1) */
export const leCiminiereMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_le_ciminiere',
  registryStructureId: 'le_ciminiere',
  displayNameIt: 'Centro Culturale Le Ciminiere',
  sourceFile: 'src/assets/monuments/leCiminiere.monument.ts',
  worldBuilderModule: 'src/world/monuments/stazioneCiminiereModule.ts',
  archetype: 'industrial_heritage',
  defaultDims: { width: 255, height: 42, depth: 175 },
});
