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
import { ALBERO_SECCO_ASSET } from './alberoSecco.tree';
import { OLEANDRO_ASSET } from './oleandro.plant';
import { SIEPE_BOSSO_ASSET } from './siepeBosso.plant';
import { FICO_D_INDIA_ASSET } from './ficoDIndia.plant';
import { AGAVE_SICILIANA_ASSET } from './agaveSiciliana.plant';
import { AIUOLA_FIORITA_ASSET } from './aiuolaFiorita.plant';
import { BOUGAINVILLEA_ASSET } from './bougainvillea.plant';
import { VASO_TERRACOTTA_ASSET } from './vasoTerracotta.plant';
import { CESPUGLIO_MEDITERRANEO_ASSET } from './cespuglioMediterraneo.plant';
import { FELCE_ASSET } from './felce.plant';
import { ERBA_NATURALE_ASSET } from './erbaNaturale.plant';
import { FUNGHI_BOSCO_ASSET } from './funghiBosco.plant';
import { ROCCIA_NATURALE_ASSET } from './rocciaNaturale.plant';
import { SENTIERO_PIETRA_ASSET } from './sentieroPietra.plant';

export * from './pinoMarittimo.tree';
export * from './palmaWashingtonia.tree';
export * from './palmaPhoenix.tree';
export * from './arancioAmaro.tree';
export * from './leccioMediterraneo.tree';
export * from './ficusMagnolioides.tree';
export * from './cipressoSiciliano.tree';
export * from './ulivoSecolare.tree';
export * from './platanoViale.tree';
export * from './alberoSecco.tree';
export * from './oleandro.plant';
export * from './siepeBosso.plant';
export * from './ficoDIndia.plant';
export * from './agaveSiciliana.plant';
export * from './aiuolaFiorita.plant';
export * from './bougainvillea.plant';
export * from './vasoTerracotta.plant';
export * from './cespuglioMediterraneo.plant';
export * from './felce.plant';
export * from './erbaNaturale.plant';
export * from './funghiBosco.plant';
export * from './rocciaNaturale.plant';
export * from './sentieroPietra.plant';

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
  ALBERO_SECCO_ASSET,
];

export const PLANT_ASSETS: readonly AssetDescriptor[] = [
  OLEANDRO_ASSET,
  SIEPE_BOSSO_ASSET,
  FICO_D_INDIA_ASSET,
  AGAVE_SICILIANA_ASSET,
  AIUOLA_FIORITA_ASSET,
  BOUGAINVILLEA_ASSET,
  VASO_TERRACOTTA_ASSET,
  CESPUGLIO_MEDITERRANEO_ASSET,
  FELCE_ASSET,
  ERBA_NATURALE_ASSET,
  FUNGHI_BOSCO_ASSET,
  ROCCIA_NATURALE_ASSET,
  SENTIERO_PIETRA_ASSET,
];

export const NATURE_ASSETS: readonly AssetDescriptor[] = [
  ...TREE_ASSETS,
  ...PLANT_ASSETS,
];
