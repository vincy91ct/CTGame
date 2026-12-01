import type { CityBlock } from '../City';
import type { StreetEW, StreetNS } from './villaBellini';
import { CATANIA_Z } from '../duomoEtneaLayout';

export const BENEDETTINI_NS_STREETS: StreetNS[] = [
  { x: -130, w: 4.5, name: 'Via Osservatorio', spans: [[-281.5, -30]] },
];

export const BENEDETTINI_EW_STREETS: StreetEW[] = [
  { z: CATANIA_Z.viaVittorioEmanuele, w: 7.0, name: 'Via Teatro Greco', xs: [[-160, -100]] },
  { z: CATANIA_Z.viaRoccaforte, w: 6.0, name: 'Via Antonino di Sangiuliano Ovest', xs: [[-160, -100]] },
  { z: CATANIA_Z.viaCollegiata, w: 6.0, name: 'Via Crociferi Alta', xs: [[-160, -100]] },
  { z: CATANIA_Z.viaManzoni, w: 6.0, name: 'Via Manzoni Ovest / Antico Corso', xs: [[-160, -100]] },
  { z: CATANIA_Z.viaSantaBarbara, w: 6.0, name: 'Via Santa Maddalena Sud', xs: [[-160, -100]] },
];

export const BENEDETTINI_BLOCKS: CityBlock[] = [
  // Fascia Piazza Dante / Teatro Greco (z: -59.5 .. -30.0)
  { x: -113.875, z: -44.75, w: 27.75, d: 29.5, type: 'plaza', name: 'Piazza Dante' },
  { x: -146.125, z: -44.75, w: 27.75, d: 29.5, type: 'historic-buildings', style: 'lots', name: 'Via Teatro Greco' },

  // Fascia Monastero / Antico Corso (z: -97.5 .. -66.5)
  { x: -113.875, z: -82.0, w: 27.75, d: 31.0, type: 'historic-buildings', style: 'courtyard', name: 'Chiostro dei Benedettini' },
  { x: -146.125, z: -82.0, w: 27.75, d: 31.0, type: 'buildings', name: 'Antico Corso' },

  // Fascia Via Crociferi / San Nicolò (z: -155.5 .. -103.5)
  { x: -113.875, z: -129.5, w: 27.75, d: 52.0, type: 'historic-buildings', style: 'lots', name: 'Via Crociferi Alta' },
  { x: -146.125, z: -129.5, w: 27.75, d: 52.0, type: 'buildings', name: 'Ospedale Vecchio / Cappuccini' },

  // Fascia San Nicolò Nord (z: -199.5 .. -161.5)
  { x: -113.875, z: -180.5, w: 27.75, d: 38.0, type: 'historic-buildings', style: 'lots', name: 'Via Cappuccini Est' },
  { x: -146.125, z: -180.5, w: 27.75, d: 38.0, type: 'buildings', name: 'Via Cappuccini Ovest' },

  // Fascia Intermedia Antico Corso Nord 1 (z: -241.5 .. -205.5)
  { x: -113.875, z: -223.5, w: 27.75, d: 36.0, type: 'historic-buildings', style: 'lots', name: 'Antico Corso Nord Est' },
  { x: -146.125, z: -223.5, w: 27.75, d: 36.0, type: 'buildings', name: 'Antico Corso Nord Ovest' },

  // Fascia Intermedia Antico Corso Nord 2 — approccio Salita Sangiuliano (z: -281.5 .. -247.5)
  { x: -113.875, z: -264.5, w: 27.75, d: 34.0, type: 'historic-buildings', style: 'lots', name: 'Via Santa Maddalena Est' },
  { x: -146.125, z: -264.5, w: 27.75, d: 34.0, type: 'buildings', name: 'Via Santa Maddalena Ovest' },
];

export const BENEDETTINI_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Piazza Dante', x: -113.875, z: -44.75 },
  { name: 'Chiostro dei Benedettini', x: -113.875, z: -82.0 },
];
