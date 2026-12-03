import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Chiesa della Badia di Sant'Agata — Via Vittorio Emanuele II */
export const badiaSantAgataMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_badia_sant_agata',
  registryStructureId: 'badia_sant_agata',
  displayNameIt: "Badia di Sant'Agata",
  sourceFile: 'src/assets/monuments/badiaSantAgata.monument.ts',
  worldBuilderModule: 'src/world/duomoEtnea.ts',
  archetype: 'baroque_church',
  defaultDims: { width: 28, height: 32, depth: 32 },
});
