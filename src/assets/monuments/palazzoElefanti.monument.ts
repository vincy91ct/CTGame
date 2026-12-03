import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Palazzo degli Elefanti (Municipio di Catania) — Piazza Duomo */
export const palazzoElefantiMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_palazzo_elefanti',
  registryStructureId: 'palazzo_elefanti',
  displayNameIt: 'Palazzo degli Elefanti (Municipio)',
  sourceFile: 'src/assets/monuments/palazzoElefanti.monument.ts',
  worldBuilderModule: 'src/world/duomoEtnea.ts',
  archetype: 'baroque_palace',
  defaultDims: { width: 52, height: 19, depth: 34 },
});
