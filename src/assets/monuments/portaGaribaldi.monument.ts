import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Porta Garibaldi (Fortino) — Piazza Palestro */
export const portaGaribaldiMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_porta_garibaldi',
  registryStructureId: 'porta_garibaldi',
  displayNameIt: 'Porta Garibaldi (Fortino)',
  sourceFile: 'src/assets/monuments/portaGaribaldi.monument.ts',
  worldBuilderModule: 'src/world/amenanoGaribaldi.ts',
  archetype: 'triumphal_arch',
  defaultDims: { width: 22, height: 18, depth: 6 },
});
