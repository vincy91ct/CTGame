import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Borgo Marinaro e Torre di Ognina — Lungomare Nord */
export const torreSaracenaOgninaMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_torre_saracena_ognina',
  registryStructureId: 'ognina',
  displayNameIt: 'Borgo e Torre di Ognina',
  sourceFile: 'src/assets/monuments/torreSaracenaOgnina.monument.ts',
  worldBuilderModule: 'src/world/cataniaLandmarks.ts',
  archetype: 'coastal_tower',
  defaultDims: { width: 12, height: 16, depth: 12 },
});
