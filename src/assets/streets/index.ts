import { viaEtneaBasolatoStreetAsset } from './viaEtneaBasolato.street';
import { asfaltoUrbanoStreetAsset } from './asfaltoUrbano.street';
import { marciapiedeLavicoStreetAsset } from './marciapiedeLavico.street';
import { vialeAlberatoStreetAsset } from './vialeAlberato.street';
import { piazzaBasolatoStreetAsset } from './piazzaBasolato.street';
import { lungomareCarreggiataStreetAsset } from './lungomareCarreggiata.street';
import { rotondaIncrocioStreetAsset } from './rotondaIncrocio.street';
import { segnaleticaStradaleStreetAsset } from './segnaleticaStradale.street';

export {
  viaEtneaBasolatoStreetAsset,
  asfaltoUrbanoStreetAsset,
  marciapiedeLavicoStreetAsset,
  vialeAlberatoStreetAsset,
  piazzaBasolatoStreetAsset,
  lungomareCarreggiataStreetAsset,
  rotondaIncrocioStreetAsset,
  segnaleticaStradaleStreetAsset,
};

export const STREET_ASSETS = [
  viaEtneaBasolatoStreetAsset,
  asfaltoUrbanoStreetAsset,
  marciapiedeLavicoStreetAsset,
  vialeAlberatoStreetAsset,
  piazzaBasolatoStreetAsset,
  lungomareCarreggiataStreetAsset,
  rotondaIncrocioStreetAsset,
  segnaleticaStradaleStreetAsset,
] as const;
