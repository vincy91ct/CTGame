import type { AssetDescriptor } from '../core/types';
import { LAMPIONE_DUOMO_BAROCCO_ASSET } from './lampioneDuomoBarocco.lamp';
import { LAMPIONE_VIA_ETNEA_GHISA_ASSET } from './lampioneViaEtneaGhisa.lamp';
import { LAMPIONE_LIBERTY_BELLINI_ASSET } from './lampioneLibertyBellini.lamp';
import { LAMPIONE_STRADALE_LED_ASSET } from './lampioneStradaleLed.lamp';
import { LAMPIONE_LUNGOMARE_DOPPIO_ASSET } from './lampioneLungomareDoppio.lamp';
import { FARO_STADIO_TORRE_ASSET } from './faroStadioTorre.lamp';
import { LANTERNA_MURO_STORICO_ASSET } from './lanternaMuroStorico.lamp';

export * from './lampioneDuomoBarocco.lamp';
export * from './lampioneViaEtneaGhisa.lamp';
export * from './lampioneLibertyBellini.lamp';
export * from './lampioneStradaleLed.lamp';
export * from './lampioneLungomareDoppio.lamp';
export * from './faroStadioTorre.lamp';
export * from './lanternaMuroStorico.lamp';

export const LAMP_ASSETS: readonly AssetDescriptor[] = [
  LAMPIONE_DUOMO_BAROCCO_ASSET,
  LAMPIONE_VIA_ETNEA_GHISA_ASSET,
  LAMPIONE_LIBERTY_BELLINI_ASSET,
  LAMPIONE_STRADALE_LED_ASSET,
  LAMPIONE_LUNGOMARE_DOPPIO_ASSET,
  FARO_STADIO_TORRE_ASSET,
  LANTERNA_MURO_STORICO_ASSET,
];
