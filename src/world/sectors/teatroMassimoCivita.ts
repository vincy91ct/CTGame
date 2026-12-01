import * as THREE from 'three';
import type { CircleCollider, CityBlock } from '../City';
import type { StreetEW, StreetNS } from './villaBellini';
import { CATANIA_Z } from '../duomoEtneaLayout';

export const TEATRO_MASSIMO_NS_STREETS: StreetNS[] = [
  { x: 130, w: 4.5, name: 'Via Cutelli / Via Teatro Massimo Est', spans: [[-281.5, 45]] },
];

export const TEATRO_MASSIMO_EW_STREETS: StreetEW[] = [
  { z: CATANIA_Z.viaVittorioEmanuele, w: 7.0, name: 'Via Vittorio Emanuele II Est', xs: [[100, 160]] },
  { z: CATANIA_Z.viaRoccaforte, w: 6.0, name: 'Via Roccaforte Est', xs: [[100, 160]] },
  { z: CATANIA_Z.viaCollegiata, w: 6.0, name: 'Via Euplio Reina Est', xs: [[100, 160]] },
  { z: CATANIA_Z.viaManzoni, w: 6.0, name: 'Via Landolina / San Berillo Sud', xs: [[100, 160]] },
  { z: CATANIA_Z.viaSantaBarbara, w: 6.0, name: 'Via Ventimiglia Centro', xs: [[100, 160]] },
];

export const TEATRO_MASSIMO_BLOCKS: CityBlock[] = [
  // Fascia Approccio Quattro Canti Est (z: -281.5 .. -247.5)
  { x: 113.875, z: -264.5, w: 27.75, d: 34.0, type: 'historic-buildings', style: 'lots', name: 'San Berillo Ovest' },
  { x: 146.125, z: -264.5, w: 27.75, d: 34.0, type: 'buildings', name: 'San Berillo Est' },

  // Fascia Via Landolina Nord (z: -241.5 .. -205.5)
  { x: 113.875, z: -223.5, w: 27.75, d: 36.0, type: 'historic-buildings', style: 'lots', name: 'Via Landolina Nord' },
  { x: 146.125, z: -223.5, w: 27.75, d: 36.0, type: 'buildings', name: 'San Berillo Sud-Est' },

  // Fascia Civita Alta (z: -199.5 .. -161.5)
  { x: 113.875, z: -180.5, w: 27.75, d: 38.0, type: 'historic-buildings', style: 'lots', name: 'Teatro Massimo Nord' },
  { x: 146.125, z: -180.5, w: 27.75, d: 38.0, type: 'buildings', name: 'San Berillo Sud' },

  // Fascia Teatro Massimo (z: -155.5 .. -103.5)
  { x: 113.875, z: -129.5, w: 27.75, d: 52.0, type: 'plaza', name: 'Piazza Teatro Massimo' },
  { x: 146.125, z: -129.5, w: 27.75, d: 52.0, type: 'historic-buildings', style: 'lots', name: 'Civita Nord' },

  // Fascia Via Vittorio Emanuele (z: -97.5 .. -66.5)
  { x: 113.875, z: -82.0, w: 27.75, d: 31.0, type: 'historic-buildings', style: 'courtyard', name: 'Palazzo Cutelli' },
  { x: 146.125, z: -82.0, w: 27.75, d: 31.0, type: 'historic-buildings', style: 'lots', name: 'Via Vittorio Emanuele Est' },

  // Fascia Civita / Piazza Cutelli (z: -59.5 .. -2.75)
  { x: 113.875, z: -31.125, w: 27.75, d: 56.75, type: 'historic-buildings', style: 'lots', name: 'Civita Centro' },
  { x: 146.125, z: -31.125, w: 27.75, d: 56.75, type: 'plaza', name: 'Piazza Cutelli' },

  // Fascia Civita Sud (z: 2.75 .. 14.25)
  { x: 113.875, z: 8.5, w: 27.75, d: 11.5, type: 'buildings', name: 'Civita Sud Ovest' },
  { x: 146.125, z: 8.5, w: 27.75, d: 11.5, type: 'buildings', name: 'Civita Sud Est' },

  // Fascia Porto Vecchio (z: 19.75 .. 42.75)
  { x: 113.875, z: 31.25, w: 27.75, d: 23, type: 'buildings', name: 'Porto Vecchio / Dogana' },
  { x: 146.125, z: 31.25, w: 27.75, d: 23, type: 'buildings', name: 'Molo Levante' },
];

export const TEATRO_MASSIMO_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Piazza Teatro Massimo', x: 113.875, z: -129.5 },
  { name: 'Piazza Cutelli', x: 146.125, z: -31.125 },
];

export function buildTeatroMassimoLandmarks(
  _group: THREE.Group,
  _circles: CircleCollider[],
  _getGroundHeight: (x: number, z: number) => number,
): void {
  // Furnished automatically via plaza block decor (lamps, planters, benches).
}
