import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Anfiteatro Romano di Catania — Piazza Stesicoro */
export const anfiteatroRomanoMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_anfiteatro_romano',
  registryStructureId: 'anfiteatro_romano',
  displayNameIt: 'Anfiteatro Romano',
  sourceFile: 'src/assets/monuments/anfiteatroRomano.monument.ts',
  worldBuilderModule: 'src/world/stesicoroBellini.ts',
  archetype: 'amphitheater',
  defaultDims: { width: 46, height: 10, depth: 36 },
});
