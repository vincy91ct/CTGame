import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Porta Uzeda — Arco monumentale tra Piazza Duomo e la Marina */
export const portaUzedaMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_porta_uzeda',
  registryStructureId: 'porta_uzeda',
  displayNameIt: 'Porta Uzeda',
  sourceFile: 'src/assets/monuments/portaUzeda.monument.ts',
  worldBuilderModule: 'src/world/amenanoGaribaldi.ts',
  archetype: 'triumphal_arch',
  defaultDims: { width: 16, height: 14, depth: 6.5 },
});
