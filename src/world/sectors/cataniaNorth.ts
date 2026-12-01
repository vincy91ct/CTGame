import * as THREE from 'three';
import type { CircleCollider, CityBlock } from '../City';
import type { StreetEW, StreetNS } from './villaBellini';
import { CATANIA_Z, etneaLocalToWorld } from '../duomoEtneaLayout';

/**
 * Trimmed 1:1 Via Etnea northern corridor strip (x ∈ [-98, +98] in ETNEA_CORRIDOR_FRAME),
 * extending from Viale Regina Margherita / Piazza Roma (z = -1345) through Il Borgo
 * (Piazza Cavour, z = -2005 — ~1,974 m real Google Maps distance from Piazza del Duomo)
 * up to Circonvallazione / Tondo Gioeni (z = -2695 — ~2,664 m from Piazza del Duomo).
 *
 * All legacy duplicate blocks outside the Via Etnea strip (fake Stadio Massimino, fake
 * Porticciolo di Ognina, and legacy far-east/far-west grids) have been removed so there
 * is ZERO overlap with Cibali/Stadio, Corso Italia, Lungomare, Borgo Nord, and Est Picanello.
 */
export const CATANIA_NORTH_NS_STREETS: StreetNS[] = [
  { x: -53.0, w: 5.5, name: 'Via Caronda (parallela Via Etnea)', spans: [[CATANIA_Z.circonvallazione - 5.5, CATANIA_Z.vialeReginaMargherita]] },
  { x: 35.5, w: 5.0, name: 'Via Giacomo Leopardi / Via Filocamo', spans: [[CATANIA_Z.circonvallazione - 5.5, CATANIA_Z.vialeReginaMargherita]] },
];

export const CATANIA_NORTH_EW_STREETS: StreetEW[] = [
  { z: CATANIA_Z.viaUghetti, w: 6.0, name: "Via Ughetti / Via Gabriele D'Annunzio", xs: [[-98, 98]] },
  { z: CATANIA_Z.viaAlbertoMario, w: 6.0, name: 'Via Alberto Mario / Via Tomaselli Nord', xs: [[-98, 98]] },
  { z: CATANIA_Z.viaImbriani, w: 6.0, name: 'Via Matteo Renato Imbriani / Via Duca degli Abruzzi', xs: [[-98, 98]] },
  { z: CATANIA_Z.viaMonserrato, w: 6.0, name: 'Via Monserrato / Via Canfora', xs: [[-98, 98]] },
  { z: CATANIA_Z.viaIngegnere, w: 6.0, name: 'Via Ingegnere / Via Musumeci', xs: [[-98, 98]] },
  { z: CATANIA_Z.piazzaCavourBorgo, w: 8.0, name: 'Piazza Cavour (Il Borgo) / Via Messina', xs: [[-98, 98]] },
  { z: CATANIA_Z.viaCibele, w: 6.5, name: 'Via Cibele / Via Caronda Alta / Via Pola', xs: [[-98, 98]] },
  { z: CATANIA_Z.viaSantaSofia, w: 6.5, name: 'Via Santa Sofia / Via Passo Gravina Alta', xs: [[-98, 98]] },
  { z: CATANIA_Z.viaFlemingSud, w: 6.5, name: 'Via Fleming Sud / Via Leucatia', xs: [[-98, 98]] },
  { z: CATANIA_Z.circonvallazione, w: 11.0, name: 'Circonvallazione (Viale Fleming / Viale Andrea Doria / Tondo Gioeni)', xs: [[-102, 102]] },
];

interface GridCol {
  cx: number;
  w: number;
  label: string;
}

interface GridRow {
  cz: number;
  d: number;
  label: string;
}

const NORTH_COLS: GridCol[] = [
  { cx: -75.875, w: 40.25, label: 'Via Caronda / Passo Gravina' }, // [-96.0, -55.75]
  { cx: -27.875, w: 44.75, label: 'Via Etnea Ovest / Borgo' },     // [-50.25, -5.5]
  { cx: 19.25, w: 27.5, label: 'Via Etnea Est / Borgo' },          // [+5.5, +33.0]
  { cx: 66.0, w: 56.0, label: 'Via Monserrato / Leopardi' },       // [+38.0, +94.0]
];

const NORTH_ROWS: GridRow[] = [
  { cz: -1282.625, d: 34.75, label: 'Piazza Roma / Ingresso Nord Villa Bellini' }, // [-1300.0, -1265.25]
  { cz: -1345.5, d: 79.0, label: "Via D'Annunzio / Via Caronda Sud" },             // [-1385.0, -1306.0]
  { cz: -1429.0, d: 76.0, label: 'Via Alberto Mario / Via Etnea Nord' },           // [-1467.0, -1391.0]
  { cz: -1511.0, d: 76.0, label: 'Via Imbriani / Via Monserrato' },                // [-1549.0, -1473.0]
  { cz: -1593.0, d: 76.0, label: 'Via Canfora / Approccio Borgo' },                // [-1631.0, -1555.0]
  { cz: -1675.0, d: 76.0, label: 'Piazza Cavour Sud (Il Borgo)' },                 // [-1713.0, -1637.0]
  { cz: -1768.875, d: 95.75, label: 'Il Borgo Nord / Passo Gravina' },             // [-1816.75, -1721.0]
  { cz: -1972.5, d: 298.5, label: 'Via Cibele / Vulcania Ovest' },                 // [-2121.75, -1823.25]
  { cz: -2280.0, d: 303.5, label: 'Via Santa Sofia / Via Etnea Alta' },            // [-2431.75, -2128.25]
  { cz: -2588.875, d: 301.25, label: 'Circonvallazione / Tondo Gioeni' },          // [-2739.5, -2438.25]
];

function buildNorthGridBlocks(): CityBlock[] {
  const list: CityBlock[] = [];

  NORTH_ROWS.forEach((row, rIdx) => {
    NORTH_COLS.forEach((col, cIdx) => {
      let type: CityBlock['type'] = 'buildings';
      let style: CityBlock['style'] | undefined = undefined;
      let name = `${col.label} · ${row.label}`;

      if (rIdx === 0 && cIdx === 1) {
        type = 'plaza';
        style = 'bare';
        name = 'Piazza Roma (Ingresso Nord Villa Bellini)';
      } else if ((rIdx === 5 || rIdx === 6) && (cIdx === 1 || cIdx === 2)) {
        type = 'plaza';
        name = cIdx === 1 ? 'Piazza Cavour (Il Borgo)' : 'Piazza Cavour Est (Borgo)';
      } else if (rIdx === 9 && cIdx === 1) {
        type = 'park';
        name = 'Parco Gioeni · Circonvallazione';
      } else if (rIdx === 9 && cIdx === 2) {
        type = 'plaza';
        name = 'Tondo Gioeni · Circonvallazione';
      } else if (cIdx === 1 || cIdx === 2) {
        type = 'historic-buildings';
        style = 'lots';
      }

      list.push({
        x: col.cx,
        z: row.cz,
        w: col.w,
        d: row.d,
        type,
        ...(style ? { style } : {}),
        name,
      });
    });
  });

  return list;
}

export const CATANIA_NORTH_BLOCKS: CityBlock[] = buildNorthGridBlocks();

const CATANIA_NORTH_LANDMARKS_LOCAL: { name: string; x: number; z: number }[] = [
  { name: 'Piazza Roma', x: -31.5, z: CATANIA_Z.piazzaRomaCenter },
  { name: 'Piazza Cavour (Il Borgo)', x: 0, z: CATANIA_Z.piazzaCavourBorgo },
  { name: 'Via Caronda', x: -53.0, z: -1500.0 },
  { name: 'Tondo Gioeni · Circonvallazione', x: 0, z: CATANIA_Z.circonvallazione },
  { name: 'Parco Gioeni', x: -27.875, z: -2588.875 },
];

/** World-space (1:1 Pure North) landmarks for the northern Via Etnea corridor. */
export const CATANIA_NORTH_LANDMARKS: { name: string; x: number; z: number }[] =
  CATANIA_NORTH_LANDMARKS_LOCAL.map((lm) => {
    const w = etneaLocalToWorld(lm.x, lm.z);
    return { name: lm.name, x: Math.round(w.x * 10) / 10, z: Math.round(w.z * 10) / 10 };
  });

/** Subtle focal monuments on Piazza Cavour (Borgo) and Tondo Gioeni (Circonvallazione) in local Etnea frame. */
export function buildCataniaNorthLandmarks(
  group: THREE.Group,
  circles: CircleCollider[],
  getGroundHeight: (x: number, z: number) => number,
): void {
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xddd3be, roughness: 0.78 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x3b8ca0, roughness: 0.2, metalness: 0.15 });
  const lavaMat = new THREE.MeshStandardMaterial({ color: 0x3b3a3f, roughness: 0.9 });

  // 1. Fontana di Cerere / Borgo central basin at Piazza Cavour west plaza
  const bx = -22.0;
  const bz = CATANIA_Z.piazzaCavourBorgo - 25.0;
  const by = getGroundHeight(bx, bz);
  const borgoBasin = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 0.55, 18), stoneMat);
  borgoBasin.position.set(bx, by + 0.27, bz);
  borgoBasin.castShadow = true;
  borgoBasin.receiveShadow = true;
  group.add(borgoBasin);
  const borgoWater = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.0, 0.12, 18), waterMat);
  borgoWater.position.set(bx, by + 0.5, bz);
  group.add(borgoWater);
  const borgoObelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.78, 2.8, 12), stoneMat);
  borgoObelisk.position.set(bx, by + 1.6, bz);
  borgoObelisk.castShadow = true;
  group.add(borgoObelisk);
  circles.push({ x: bx, z: bz, r: 3.9 });

  // 2. Tondo Gioeni roundabout volcanic basalt island / obelisk marker at Circonvallazione
  const tx = 16.0;
  const tz = CATANIA_Z.circonvallazione + 27.0;
  const ty = getGroundHeight(tx, tz);
  const tondoPlinth = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.4, 0.65, 20), lavaMat);
  tondoPlinth.position.set(tx, ty + 0.32, tz);
  tondoPlinth.receiveShadow = true;
  group.add(tondoPlinth);
  const tondoPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.0, 4.2, 10), stoneMat);
  tondoPillar.position.set(tx, ty + 2.4, tz);
  tondoPillar.castShadow = true;
  group.add(tondoPillar);
  circles.push({ x: tx, z: tz, r: 4.5 });
}
