import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Basilica Cattedrale di Sant'Agata — Piazza Duomo */
export const cattedraleSantAgataMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_cattedrale_sant_agata',
  registryStructureId: 'cattedrale_sant_agata',
  displayNameIt: "Basilica Cattedrale di Sant'Agata",
  sourceFile: 'src/assets/monuments/cattedraleSantAgata.monument.ts',
  worldBuilderModule: 'src/world/duomoEtnea.ts',
  archetype: 'baroque_church',
  defaultDims: { width: 32, height: 28, depth: 78 },
});
