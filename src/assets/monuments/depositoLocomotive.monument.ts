import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Deposito Locomotive e Rotonda Ferroviaria — Zona Lungomare/Europa */
export const depositoLocomotiveMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_deposito_locomotive',
  registryStructureId: 'deposito_rotonda',
  displayNameIt: 'Deposito Locomotive e Rotonda',
  sourceFile: 'src/assets/monuments/depositoLocomotive.monument.ts',
  worldBuilderModule: 'src/world/lungomare/depositoLocomotiveModule.ts',
  archetype: 'industrial_heritage',
  defaultDims: { width: 48, height: 14, depth: 48 },
});
