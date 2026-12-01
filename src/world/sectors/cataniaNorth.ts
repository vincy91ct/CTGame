import * as THREE from 'three';
import type { CircleCollider, CityBlock } from '../City';
import type { StreetEW, StreetNS } from './villaBellini';
import { CATANIA_Z } from '../duomoEtneaLayout';

import { CORSO_METRICS } from '../corsoItaliaLayout';

/**
 * Complete Catania northern road grid extending from Viale Regina Margherita / Piazza Roma (z = -671)
 * through Il Borgo (Piazza Cavour, z = -1000 — ~969 m from Piazza del Duomo, calibrated ~1:2 scale),
 * Cibali, Vulcania, Picanello/Ognina up to Circonvallazione / Tondo Gioeni (z = -1245).
 *
 * Non-linear arteries (Via Caronda, Via Plebiscito, Via Passo Gravina, Via Vincenzo Giuffrida,
 * Via Rocca Romana / Lago di Nicito, Viale XX Settembre, Corso Italia) are defined as true
 * curved/angled polylines in `streetPolylines.ts` and `corsoItaliaLayout.ts`.
 */
export const CATANIA_NORTH_NS_STREETS: StreetNS[] = [
  { x: -195, w: 7.0, name: 'Viale Mario Rapisardi / Via Cibele', spans: [[-1250, -30]] },
  { x: -130, w: 5.5, name: 'Via Lago di Nicito / Via Ingegnere', spans: [[-1250, -285]] },
  { x: 36, w: 5.0, name: 'Via Giacomo Leopardi / Via Filocamo', spans: [[-1250, -666]] },
  { x: 170, w: 6.0, name: 'Via Monsignor Ventimiglia / Via Leucatia', spans: [[-1250, -674]] },
  { x: 242.6, w: 6.5, name: 'Via Vittorio Emanuele Orlando / Via Crispi Nord', spans: [[-1250, -674]] },
  { x: 290, w: 7.0, name: 'Viale Ulisse Ovest', spans: [[-1250, -674]] },
  { x: 360, w: 7.0, name: 'Via Nuovalucello / Picanello Ovest', spans: [[-1250, -674]] },
];

export const CATANIA_NORTH_EW_STREETS: StreetEW[] = [
  // West infill cross-streets between Salita Sangiuliano (-285) and Viale Regina Margherita (-671)
  { z: CATANIA_Z.quattroCanti, w: 6.0, name: 'Via Antonino di Sangiuliano Ovest', xs: [[-198, -158]] },
  { z: CATANIA_Z.viaMinoriti, w: 6.0, name: 'Via Santa Maddalena / Via Rocca Romana', xs: [[-198, -100]] },
  { z: CATANIA_Z.viaNeve, w: 6.0, name: 'Via Lago di Nicito / Via Plebiscito Nord', xs: [[-198, -100]] },
  { z: CATANIA_Z.viaPaciniUmberto, w: 6.0, name: 'Via Salvatore Tomaselli / Cibali Sud', xs: [[-198, -100]] },
  { z: CATANIA_Z.vialeReginaMargherita, w: 6.5, name: 'Viale Regina Margherita Ovest / Cibali', xs: [[-198, -100]] },

  // Calibrated Northern Grid: Piazza Roma -> Borgo (Piazza Cavour at z = -1000) -> Circonvallazione (z = -1245)
  { z: CATANIA_Z.viaUghetti, w: 6.0, name: "Via Ughetti / Via Gabriele D'Annunzio", xs: [[-198, CORSO_METRICS.lungomareX]] },
  { z: CATANIA_Z.viaAlbertoMario, w: 6.0, name: 'Via Alberto Mario / Via Tomaselli Nord', xs: [[-198, CORSO_METRICS.lungomareX]] },
  { z: CATANIA_Z.viaImbriani, w: 6.0, name: 'Via Matteo Renato Imbriani / Via Duca degli Abruzzi', xs: [[-198, CORSO_METRICS.lungomareX]] },
  { z: CATANIA_Z.viaMonserrato, w: 6.0, name: 'Via Monserrato / Via Canfora / Picanello', xs: [[-198, CORSO_METRICS.lungomareX]] },
  { z: CATANIA_Z.viaIngegnere, w: 6.0, name: 'Via Ingegnere / Via Musumeci', xs: [[-198, CORSO_METRICS.lungomareX]] },
  { z: CATANIA_Z.piazzaCavourBorgo, w: 8.0, name: 'Piazza Cavour (Il Borgo) / Via Messina', xs: [[-198, CORSO_METRICS.lungomareX]] },
  { z: CATANIA_Z.viaCibele, w: 6.5, name: 'Via Cibele / Via Caronda Alta / Via Pola', xs: [[-198, CORSO_METRICS.lungomareX]] },
  { z: CATANIA_Z.viaSantaSofia, w: 6.5, name: 'Via Santa Sofia / Via Passo Gravina Alta', xs: [[-198, CORSO_METRICS.lungomareX]] },
  { z: CATANIA_Z.viaFlemingSud, w: 6.5, name: 'Via Fleming Sud / Via Leucatia', xs: [[-198, CORSO_METRICS.lungomareX]] },
  { z: CATANIA_Z.circonvallazione, w: 11.0, name: 'Circonvallazione (Viale Fleming / Viale Andrea Doria / Tondo Gioeni / Viale Ulisse)', xs: [[-205, CORSO_METRICS.lungomareX]] },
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
  { cx: -162.25, w: 58.5, label: 'Cibali' },
  { cx: -91.25, w: 72.5, label: 'Via Caronda / Passo Gravina' },
  { cx: -28.75, w: 46.5, label: 'Via Etnea Ovest / Borgo' },
  { cx: 19.25, w: 27.5, label: 'Via Etnea Est / Borgo' },
  { cx: 67.5, w: 58.0, label: 'Via Monserrato / Leopardi' },
  { cx: 133.0, w: 68.0, label: 'Via Vincenzo Giuffrida / Vulcania' },
  { cx: 206.3, w: 64.0, label: 'Piazza Corsica / Via Leucatia' },
  { cx: 266.3, w: 40.0, label: 'Via Crispi Nord / Viale Ulisse Ovest' },
  { cx: 325.0, w: 62.0, label: 'Via Nuovalucello / Vulcania Est' },
  { cx: 382.0, w: 36.0, label: 'Viale Vittorio Veneto Nord' },
  { cx: 464.4, w: 112.0, label: 'Corso delle Province / Picanello Ovest' },
  { cx: 586.7, w: 116.0, label: 'Via Duca degli Abruzzi / Picanello' },
  { cx: 708.0, w: 110.0, label: 'Picanello Est / Viale Ulisse' },
  { cx: 853.0, w: 162.0, label: 'Ognina / Lungomare' },
];

const NORTH_ROWS: GridRow[] = [
  { cz: -693.625, d: 38.75, label: 'Piazza Roma / Corso delle Province Nord' },
  { cz: -744.0, d: 50.0, label: "Via D'Annunzio / Via Caronda Sud" },
  { cz: -801.0, d: 52.0, label: 'Via Alberto Mario / Via Etnea Nord' },
  { cz: -861.0, d: 56.0, label: 'Via Imbriani / Via Monserrato' },
  { cz: -923.0, d: 56.0, label: 'Via Canfora / Approccio Borgo' },
  { cz: -976.5, d: 39.0, label: 'Piazza Cavour Sud (Il Borgo)' },
  { cz: -1029.375, d: 50.75, label: 'Il Borgo Nord / Passo Gravina' },
  { cz: -1091.0, d: 59.5, label: 'Via Cibele / Vulcania' },
  { cz: -1156.0, d: 57.5, label: 'Via Santa Sofia / Cittadella Universitaria' },
  { cz: -1215.375, d: 48.25, label: 'Circonvallazione / Tondo Gioeni' },
];

function buildNorthGridBlocks(): CityBlock[] {
  const list: CityBlock[] = [
    // Far-west Viale Mario Rapisardi / Antico Corso strip (z: -281.5 .. -30.0)
    { x: -177.25, z: -44.75, w: 28.5, d: 29.5, type: 'buildings', name: 'Via Aurora / Rapisardi' },
    { x: -177.25, z: -82.0, w: 28.5, d: 31.0, type: 'buildings', name: 'Viale Mario Rapisardi Sud' },
    { x: -177.25, z: -129.5, w: 28.5, d: 52.0, type: 'buildings', name: 'Antico Corso Ovest' },
    { x: -177.25, z: -180.5, w: 28.5, d: 38.0, type: 'buildings', name: 'Cappuccini / Rapisardi' },
    { x: -177.25, z: -223.5, w: 28.5, d: 36.0, type: 'buildings', name: 'Rapisardi / Antico Corso Nord' },
    { x: -177.25, z: -264.5, w: 28.5, d: 34.0, type: 'buildings', name: 'Rapisardi / Sangiuliano Ovest' },

    // West infill north of Salita Sangiuliano (-288.5) up to Viale Regina Margherita (-667.75)
    // Band W1: z ∈ [-375.0, -288.5] -> cz = -331.75, d = 86.5
    { x: -162.25, z: -331.75, w: 58.5, d: 86.5, type: 'buildings', name: 'Viale Mario Rapisardi Centro' },
    { x: -115.0, z: -331.75, w: 24.0, d: 86.5, type: 'buildings', name: 'Via Santa Maddalena Nord' },

    // Band W2: z ∈ [-471.0, -381.0] -> cz = -426.0, d = 90.0
    { x: -162.25, z: -426.0, w: 58.5, d: 90.0, type: 'buildings', name: 'Via Plebiscito / Rocca Romana' },
    { x: -115.0, z: -426.0, w: 24.0, d: 90.0, type: 'buildings', name: 'Via Lago di Nicito Sud' },

    // Band W3: z ∈ [-578.0, -477.0] -> cz = -527.5, d = 101.0
    { x: -162.25, z: -527.5, w: 58.5, d: 101.0, type: 'buildings', name: 'Cibali Sud / Plebiscito Nord' },
    { x: -115.0, z: -527.5, w: 24.0, d: 101.0, type: 'buildings', name: 'Via Tomaselli / Lago di Nicito' },

    // Band W4: z ∈ [-667.75, -584.0] -> cz = -625.875, d = 83.75
    { x: -162.25, z: -625.875, w: 58.5, d: 83.75, type: 'buildings', name: 'Via Cibele Sud / Rapisardi Nord' },
    { x: -115.0, z: -625.875, w: 24.0, d: 83.75, type: 'buildings', name: 'Viale Regina Margherita Ovest' },
  ];

  NORTH_ROWS.forEach((row, rIdx) => {
    NORTH_COLS.forEach((col, cIdx) => {
      let type: CityBlock['type'] = 'buildings';
      let style: CityBlock['style'] | undefined = undefined;
      let name = `${col.label} · ${row.label}`;

      // Curated hero plazas & parks along the calibrated northern map
      if (rIdx === 0 && cIdx === 2) {
        type = 'plaza';
        style = 'bare';
        name = 'Piazza Roma (Ingresso Nord Villa Bellini)';
      } else if ((rIdx === 5 || rIdx === 6) && (cIdx === 2 || cIdx === 3)) {
        type = 'plaza';
        name = cIdx === 2 ? 'Piazza Cavour (Il Borgo)' : 'Piazza Cavour Est (Borgo)';
      } else if (rIdx === 5 && cIdx === 0) {
        type = 'plaza';
        name = 'Stadio Angelo Massimino · Piazza Spedini (Cibali)';
      } else if (rIdx === 7 && cIdx === 5) {
        type = 'park';
        name = 'Parco Vulcania (Piazza Aldo Moro)';
      } else if (rIdx === 9 && cIdx === 2) {
        type = 'park';
        name = 'Parco Gioeni · Circonvallazione';
      } else if (rIdx === 9 && cIdx === 3) {
        type = 'plaza';
        name = 'Tondo Gioeni · Circonvallazione';
      } else if (rIdx === 8 && (cIdx === 0 || cIdx === 1)) {
        type = 'buildings';
        name = cIdx === 0 ? 'Policlinico · Via Santa Sofia' : 'Cittadella Universitaria / Passo Gravina';
      } else if (rIdx === 9 && cIdx === 13) {
        type = 'plaza';
        name = 'Porticciolo di Ognina · Lungomare';
      } else if (cIdx === 2 || cIdx === 3) {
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

export const CATANIA_NORTH_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Piazza Roma', x: -31.5, z: CATANIA_Z.piazzaRomaCenter },
  { name: 'Piazza Cavour (Il Borgo)', x: 0, z: CATANIA_Z.piazzaCavourBorgo },
  { name: 'Via Caronda', x: -68.0, z: -860.0 },
  { name: 'Via Passo Gravina', x: -125.0, z: -1105.0 },
  { name: 'Stadio Angelo Massimino (Cibali)', x: -162.25, z: -976.5 },
  { name: 'Parco Vulcania', x: 133.0, z: -1091.0 },
  { name: 'Tondo Gioeni · Circonvallazione', x: 0, z: CATANIA_Z.circonvallazione },
  { name: 'Parco Gioeni', x: -28.75, z: -1215.375 },
  { name: 'Ognina · Lungomare', x: 853.0, z: -1215.375 },
];

/** Subtle focal monuments on Piazza Cavour (Borgo) and Tondo Gioeni (Circonvallazione). */
export function buildCataniaNorthLandmarks(
  group: THREE.Group,
  circles: CircleCollider[],
  getGroundHeight: (x: number, z: number) => number,
): void {
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xddd3be, roughness: 0.78 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x3b8ca0, roughness: 0.2, metalness: 0.15 });
  const lavaMat = new THREE.MeshStandardMaterial({ color: 0x3b3a3f, roughness: 0.9 });

  // 1. Fontana di Cerere / Borgo central basin at Piazza Cavour west plaza (z = -1025)
  const bx = -22.0;
  const bz = -1025.0;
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

  // 2. Tondo Gioeni roundabout volcanic basalt island / obelisk marker at Circonvallazione (z = -1218)
  const tx = 16.0;
  const tz = -1218.0;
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
