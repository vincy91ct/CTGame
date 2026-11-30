import type { CityBlock } from '../City';
import type { StreetEW, StreetNS } from './villaBellini';

export const BENEDETTINI_NS_STREETS: StreetNS[] = [
  { x: -130, w: 4.5, name: 'Via Osservatorio', spans: [[-125.5, -30]] },
];

export const BENEDETTINI_EW_STREETS: StreetEW[] = [
  { z: -54, w: 4.5, name: 'Via Teatro Greco', xs: [[-160, -100]] },
  { z: -90, w: 4.5, name: 'Via Antonino di Sangiuliano Ovest', xs: [[-160, -100]] },
];

export const BENEDETTINI_BLOCKS: CityBlock[] = [
  // Fascia Piazza Dante / Teatro Greco (z: -51.75 .. -30)
  { x: -113.875, z: -40.875, w: 27.75, d: 21.75, type: 'plaza', name: 'Piazza Dante' },
  { x: -146.125, z: -40.875, w: 27.75, d: 21.75, type: 'historic-buildings', style: 'lots', name: 'Via Teatro Greco' },

  // Fascia Monastero / Antico Corso (z: -87.75 .. -56.25)
  { x: -113.875, z: -72, w: 27.75, d: 31.5, type: 'historic-buildings', style: 'courtyard', name: 'Chiostro dei Benedettini' },
  { x: -146.125, z: -72, w: 27.75, d: 31.5, type: 'buildings', name: 'Antico Corso' },

  // Fascia Via Crociferi / San Nicolò (z: -125.5 .. -92.25)
  { x: -113.875, z: -108.875, w: 27.75, d: 33.25, type: 'historic-buildings', style: 'lots', name: 'Via Crociferi Alta' },
  { x: -146.125, z: -108.875, w: 27.75, d: 33.25, type: 'buildings', name: 'Ospedale Vecchio / Cappuccini' },
];

export const BENEDETTINI_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Piazza Dante', x: -113.875, z: -40.875 },
  { name: 'Chiostro dei Benedettini', x: -113.875, z: -72 },
];
