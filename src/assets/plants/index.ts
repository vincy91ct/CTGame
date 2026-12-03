import type { AssetDescriptor } from '../core/types';
import { OLEANDRO_ASSET } from './oleandro.plant';
import { SIEPE_BOSSO_ASSET } from './siepeBosso.plant';
import { FICO_D_INDIA_ASSET } from './ficoDIndia.plant';
import { AGAVE_SICILIANA_ASSET } from './agaveSiciliana.plant';
import { AIUOLA_FIORITA_ASSET } from './aiuolaFiorita.plant';
import { BOUGAINVILLEA_ASSET } from './bougainvillea.plant';
import { VASO_TERRACOTTA_ASSET } from './vasoTerracotta.plant';
import { CESPUGLIO_MEDITERRANEO_ASSET } from './cespuglioMediterraneo.plant';

export * from './oleandro.plant';
export * from './siepeBosso.plant';
export * from './ficoDIndia.plant';
export * from './agaveSiciliana.plant';
export * from './aiuolaFiorita.plant';
export * from './bougainvillea.plant';
export * from './vasoTerracotta.plant';
export * from './cespuglioMediterraneo.plant';

export const PLANT_ASSETS: readonly AssetDescriptor[] = [
  OLEANDRO_ASSET,
  SIEPE_BOSSO_ASSET,
  FICO_D_INDIA_ASSET,
  AGAVE_SICILIANA_ASSET,
  AIUOLA_FIORITA_ASSET,
  BOUGAINVILLEA_ASSET,
  VASO_TERRACOTTA_ASSET,
  CESPUGLIO_MEDITERRANEO_ASSET,
];
