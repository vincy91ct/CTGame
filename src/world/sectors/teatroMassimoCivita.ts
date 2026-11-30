import * as THREE from 'three';
import type { CircleCollider, CityBlock } from '../City';
import type { StreetEW, StreetNS } from './villaBellini';

export const TEATRO_MASSIMO_NS_STREETS: StreetNS[] = [
  { x: 130, w: 4.5, name: 'Via Cutelli / Via Teatro Massimo Est', spans: [[-125, 45]] },
];

export const TEATRO_MASSIMO_EW_STREETS: StreetEW[] = [
  { z: -54, w: 4.5, name: 'Via Roccaforte Est', xs: [[100, 160]] },
  { z: -36, w: 5.5, name: 'Via Vittorio Emanuele II Est', xs: [[100, 160]] },
];

export const TEATRO_MASSIMO_BLOCKS: CityBlock[] = [
  // Fascia Teatro Massimo (z: -125.5 .. -56.25)
  { x: 113.875, z: -90.875, w: 27.75, d: 69.25, type: 'plaza', style: 'bare', name: 'Piazza Teatro Massimo' },
  { x: 146.125, z: -90.875, w: 27.75, d: 69.25, type: 'historic-buildings', style: 'lots', name: 'Civita Nord' },

  // Fascia Via Vittorio Emanuele (z: -51.75 .. -38.75)
  { x: 113.875, z: -45.25, w: 27.75, d: 13, type: 'historic-buildings', style: 'courtyard', name: 'Palazzo Cutelli' },
  { x: 146.125, z: -45.25, w: 27.75, d: 13, type: 'historic-buildings', style: 'lots', name: 'Via Vittorio Emanuele Est' },

  // Fascia Civita / Piazza Cutelli (z: -33.25 .. -2.75)
  { x: 113.875, z: -18, w: 27.75, d: 30.5, type: 'historic-buildings', style: 'lots', name: 'Civita Centro' },
  { x: 146.125, z: -18, w: 27.75, d: 30.5, type: 'plaza', style: 'bare', name: 'Piazza Cutelli' },

  // Fascia Civita Sud (z: 2.75 .. 14.25)
  { x: 113.875, z: 8.5, w: 27.75, d: 11.5, type: 'buildings', name: 'Civita Sud Ovest' },
  { x: 146.125, z: 8.5, w: 27.75, d: 11.5, type: 'buildings', name: 'Civita Sud Est' },

  // Fascia Porto Vecchio (z: 19.75 .. 42.75)
  { x: 113.875, z: 31.25, w: 27.75, d: 23, type: 'buildings', name: 'Porto Vecchio / Dogana' },
  { x: 146.125, z: 31.25, w: 27.75, d: 23, type: 'buildings', name: 'Molo Levante' },
];

export const TEATRO_MASSIMO_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Piazza Teatro Massimo', x: 113.875, z: -90.875 },
  { name: 'Piazza Cutelli', x: 146.125, z: -18 },
];

export function buildTeatroMassimoLandmarks(
  group: THREE.Group,
  circles: CircleCollider[],
  getGroundHeight: (x: number, z: number) => number,
): void {
  // Fontana / monumento centrale in Piazza Teatro Massimo
  const tx = 113.875;
  const tz = -90.875;
  const ty = getGroundHeight(tx, tz);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2d8c8, roughness: 0.7 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 0.7, 16), stoneMat);
  base.position.set(tx, ty + 0.35, tz);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.8, 3.6, 8), stoneMat);
  obelisk.position.set(tx, ty + 2.5, tz);
  obelisk.castShadow = true;
  group.add(obelisk);
  circles.push({ x: tx, z: tz, r: 3.0 });

  // Monumento centrale in Piazza Cutelli
  const cx = 146.125;
  const cz = -18;
  const cy = getGroundHeight(cx, cz);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, 0.8, 12), stoneMat);
  plinth.position.set(cx, cy + 0.4, cz);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);
  circles.push({ x: cx, z: cz, r: 2.2 });
}
