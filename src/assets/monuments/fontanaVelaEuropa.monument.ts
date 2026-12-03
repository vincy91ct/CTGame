import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Piazza Europa e Fontana della Vela — Lungomare Catania */
export const fontanaVelaEuropaMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_fontana_vela_europa',
  registryStructureId: 'piazza_europa',
  displayNameIt: 'Piazza Europa e Fontana della Vela',
  sourceFile: 'src/assets/monuments/fontanaVelaEuropa.monument.ts',
  worldBuilderModule: 'src/world/lungomare/piazzaEuropaLayout.ts',
  archetype: 'fountain',
  defaultDims: { width: 22, height: 12, depth: 22 },
});
