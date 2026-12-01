import type { CityBlock } from '../City';
import type { StreetEW, StreetNS } from './villaBellini';

export const CASTELLO_URSINO_NS_STREETS: StreetNS[] = [
  { x: -130, w: 4.5, name: 'Via Castello Ursino / Via San Calogero Ovest', spans: [[-30, 120]] },
  { x: -115, w: 4.5, name: 'Via San Calogero', spans: [[2.75, 42.75]] },
];

export const CASTELLO_URSINO_EW_STREETS: StreetEW[] = [
  { z: 30, w: 4.5, name: 'Via Auteri', xs: [[-160, -100]] },
  { z: 65, w: 4.5, name: 'Via Transito', xs: [[-160, -100]] },
  { z: 95, w: 5.5, name: 'Via Cristoforo Colombo', xs: [[-160, -100]] },
];

export const CASTELLO_URSINO_BLOCKS: CityBlock[] = [
  // Fascia tra Via Vittorio Emanuele (z=-30) e Via Dusmet (z=-2.75)
  { x: -113.875, z: -16.375, w: 27.75, d: 27.25, type: 'historic-buildings', style: 'lots', name: 'San Cristoforo Nord' },
  { x: -146.125, z: -16.375, w: 27.75, d: 27.25, type: 'buildings', name: 'Antico Corso Sud' },

  // Fascia tra Via Dusmet (z=2.75) e Via Roma (z=14.25)
  { x: -106.375, z: 8.5, w: 12.75, d: 11.5, type: 'plaza', name: 'Piazza Mazzini' },
  { x: -122.5, z: 8.5, w: 10.5, d: 11.5, type: 'plaza', name: 'Piazza Federico di Svevia' },
  { x: -146.125, z: 8.5, w: 27.75, d: 11.5, type: 'buildings', name: 'San Cristoforo Centro' },

  // Fascia tra Via Roma (z=19.75) e Via Auteri (z=27.75)
  { x: -106.375, z: 23.75, w: 12.75, d: 8, type: 'historic-buildings', style: 'lots', name: 'Via Garibaldi Ovest' },
  { x: -122.5, z: 23.75, w: 10.5, d: 8, type: 'historic-buildings', style: 'lots', name: 'Via Auteri Nord' },
  { x: -146.125, z: 23.75, w: 27.75, d: 8, type: 'buildings', name: 'San Cristoforo Ovest' },

  // Fascia tra Via Auteri (z=32.25) e Via Garibaldi (z=42.75)
  { x: -106.375, z: 37.5, w: 12.75, d: 10.5, type: 'historic-buildings', style: 'lots', name: 'Via Plebiscito Sud' },
  { x: -122.5, z: 37.5, w: 10.5, d: 10.5, type: 'historic-buildings', style: 'lots', name: 'Via San Calogero Sud' },
  { x: -146.125, z: 37.5, w: 27.75, d: 10.5, type: 'buildings', name: 'San Cristoforo Sud' },

  // Fascia tra Via Garibaldi (z=47.25) e Via Transito (z=62.75)
  { x: -113.875, z: 55, w: 27.75, d: 15.5, type: 'buildings', name: 'Angeli Custodi Nord' },
  { x: -146.125, z: 55, w: 27.75, d: 15.5, type: 'buildings', name: 'Via Transito Nord' },

  // Fascia tra Via Transito (z=67.25) e Via Cristoforo Colombo (z=92.25)
  { x: -113.875, z: 79.75, w: 27.75, d: 25, type: 'buildings', name: 'Angeli Custodi Sud' },
  { x: -146.125, z: 79.75, w: 27.75, d: 25, type: 'buildings', name: 'Tondicello della Plaia Nord' },

  // Fascia sud (z=97.75 .. 120)
  { x: -113.875, z: 108.875, w: 27.75, d: 22.25, type: 'buildings', name: 'Tondicello della Plaia Est' },
  { x: -146.125, z: 108.875, w: 27.75, d: 22.25, type: 'buildings', name: 'Tondicello della Plaia Ovest' },
];

export const CASTELLO_URSINO_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Piazza Mazzini', x: -106.375, z: 8.5 },
  { name: 'Piazza Federico di Svevia', x: -122.5, z: 8.5 },
  { name: 'Via Auteri', x: -122.5, z: 30 },
];
