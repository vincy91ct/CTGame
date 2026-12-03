import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Palazzo San Giuliano — Piazza Università Est */
export const palazzoSanGiulianoMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_palazzo_san_giuliano',
  registryStructureId: 'palazzo_san_giuliano',
  displayNameIt: 'Palazzo San Giuliano',
  sourceFile: 'src/assets/monuments/palazzoSanGiuliano.monument.ts',
  worldBuilderModule: 'src/world/duomoEtnea.ts',
  archetype: 'baroque_palace',
  defaultDims: { width: 44, height: 18.5, depth: 30 },
});
