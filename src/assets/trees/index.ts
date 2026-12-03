import type { AssetDescriptor } from '../core/types';
import { PINO_MARITTIMO_ASSET } from './pinoMarittimo.tree';
import { PALMA_WASHINGTONIA_ASSET } from './palmaWashingtonia.tree';
import { PALMA_PHOENIX_ASSET } from './palmaPhoenix.tree';
import { ARANCIO_AMARO_ASSET } from './arancioAmaro.tree';
import { LECCIO_MEDITERRANEO_ASSET } from './leccioMediterraneo.tree';
import { FICUS_MAGNOLIOIDES_ASSET } from './ficusMagnolioides.tree';
import { CIPRESSO_SICILIANO_ASSET } from './cipressoSiciliano.tree';
import { ULIVO_SECOLARE_ASSET } from './ulivoSecolare.tree';
import { PLATANO_VIALE_ASSET } from './platanoViale.tree';

export * from './pinoMarittimo.tree';
export * from './palmaWashingtonia.tree';
export * from './palmaPhoenix.tree';
export * from './arancioAmaro.tree';
export * from './leccioMediterraneo.tree';
export * from './ficusMagnolioides.tree';
export * from './cipressoSiciliano.tree';
export * from './ulivoSecolare.tree';
export * from './platanoViale.tree';

export const TREE_ASSETS: readonly AssetDescriptor[] = [
  PINO_MARITTIMO_ASSET,
  PALMA_WASHINGTONIA_ASSET,
  PALMA_PHOENIX_ASSET,
  ARANCIO_AMARO_ASSET,
  LECCIO_MEDITERRANEO_ASSET,
  FICUS_MAGNOLIOIDES_ASSET,
  CIPRESSO_SICILIANO_ASSET,
  ULIVO_SECOLARE_ASSET,
  PLATANO_VIALE_ASSET,
];
