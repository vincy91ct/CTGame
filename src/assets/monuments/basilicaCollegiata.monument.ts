import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Basilica Maria Santissima dell'Elemosina (La Collegiata) — Via Etnea */
export const basilicaCollegiataMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_basilica_collegiata',
  registryStructureId: 'basilica_collegiata',
  displayNameIt: 'Basilica della Collegiata',
  sourceFile: 'src/assets/monuments/basilicaCollegiata.monument.ts',
  worldBuilderModule: 'src/world/duomoEtnea.ts',
  archetype: 'baroque_church',
  defaultDims: { width: 24, height: 26, depth: 38 },
});
