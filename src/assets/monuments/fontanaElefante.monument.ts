import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Fontana dell'Elefante (u Liotru) — Piazza Duomo */
export const fontanaElefanteMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_fontana_elefante',
  registryStructureId: 'fontana_elefante',
  displayNameIt: "Fontana dell'Elefante (u Liotru)",
  sourceFile: 'src/assets/monuments/fontanaElefante.monument.ts',
  worldBuilderModule: 'src/world/duomoEtnea.ts',
  archetype: 'fountain',
  defaultDims: { width: 10, height: 11.5, depth: 10 },
});
