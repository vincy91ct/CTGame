import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Stadio Angelo Massimino (Cibali) — Piazza Spedini */
export const stadioMassiminoMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_stadio_massimino',
  registryStructureId: 'stadio_massimino',
  displayNameIt: 'Stadio Angelo Massimino (Cibali)',
  sourceFile: 'src/assets/monuments/stadioMassimino.monument.ts',
  worldBuilderModule: 'src/world/stadioMassimino.ts',
  archetype: 'stadium',
  defaultDims: { width: 145, height: 24, depth: 180 },
});
