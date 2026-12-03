import { createMonumentAssetDescriptor } from './_shared/monumentAdapter';

/** Monastero dei Benedettini di San Nicolò l'Arena — Piazza Dante */
export const monasteroBenedettiniMonumentAsset = createMonumentAssetDescriptor({
  id: 'monument_monastero_benedettini',
  registryStructureId: 'benedettini',
  displayNameIt: 'Monastero dei Benedettini',
  sourceFile: 'src/assets/monuments/monasteroBenedettini.monument.ts',
  worldBuilderModule: 'src/world/cataniaLandmarks.ts',
  archetype: 'baroque_palace',
  defaultDims: { width: 96, height: 22, depth: 82 },
});
