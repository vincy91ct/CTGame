import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Palazzo Centrale dell'Università — Piazza Università */
export const palazzoUniversitaMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_palazzo_universita',
  registryStructureId: 'palazzo_universita',
  displayNameIt: "Palazzo dell'Università",
  sourceFile: 'src/assets/monuments/palazzoUniversita.monument.ts',
  worldBuilderModule: 'src/world/duomoEtnea.ts',
  archetype: 'baroque_palace',
  defaultDims: { width: 48, height: 19, depth: 36 },
});
