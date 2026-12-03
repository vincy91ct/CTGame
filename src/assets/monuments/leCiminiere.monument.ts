import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Centro Culturale Le Ciminiere — Viale Africa */
export const leCiminiereMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_le_ciminiere',
  registryStructureId: 'le_ciminiere',
  displayNameIt: 'Centro Culturale Le Ciminiere',
  sourceFile: 'src/assets/monuments/leCiminiere.monument.ts',
  worldBuilderModule: 'src/world/cataniaLandmarks.ts',
  archetype: 'industrial_heritage',
  defaultDims: { width: 64, height: 28, depth: 42 },
});
