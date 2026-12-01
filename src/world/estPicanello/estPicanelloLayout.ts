import type { StreetPolyline } from '../streetPolylines';
import type { RoadJunctionSpec } from '../roadRibbonBuilder';
import { corsoPoint } from '../corsoItaliaLayout';
import { LUNGOMARE_METRICS, LUNGOMARE_STATIONS } from '../lungomare/lungomareLayout';

/**
 * Pure Three.js-free geospatial layout for the Eastern Catania, Stazione Centrale,
 * San Berillo, Picanello, Guardia, & Ognina/Rotolo inland road network.
 *
 * Calibrated to:
 * - Projected OpenStreetMap waypoints (`world_catania_streets.json` via `geoProjection.ts`)
 * - Existing Downtown / Via Etnea anchors (Corso Sicilia x=170 z=-425, Via Umberto I x=100 z=-581,
 *   Via Cardinale Dusmet Est / Porto SS114)
 * - `corsoItaliaLayout` cross-streets (`s = 245, 408, 530, 655, 775, 898`) without duplicating
 *   Corso Italia's carriageway or plazas
 * - `lungomare` coastline (`x = 944`, Piazza Europa z=-546, Piazza Nettuno z=-864,
 *   Ognina / Piazza Mancini Battaglia z=-1245, Scogliera Nord z=-1485) without duplicating
 *   Viale Ruggero di Lauria / Viale Artale Alagona or entering the Ionian Sea (`x >= 952`).
 */

function cp(s: number, u = 0): [number, number] {
  const pt = corsoPoint(s, u);
  return [Math.round(pt.x * 10) / 10, Math.round(pt.z * 10) / 10];
}

export const EST_PICANELLO_BOUNDS = {
  minX: 95,
  maxX: LUNGOMARE_METRICS.roadX, // 944
  minZ: LUNGOMARE_STATIONS.scoglieraNord.zMin - 5, // -1490
  maxZ: 28,
} as const;

export const EST_PICANELLO_JUNCTIONS: readonly RoadJunctionSpec[] = [
  {
    id: 'piazza_giovanni_xxiii',
    name: 'Piazza Giovanni XXIII · Stazione Centrale',
    x: 535.0,
    z: -250.0,
    radius: 18.0,
    kind: 'plaza',
  },
  {
    id: 'piazza_vincenzo_bellini',
    name: 'Piazza Vincenzo Bellini · Teatro Massimo',
    x: 259.8,
    z: -112.0,
    radius: 14.0,
    kind: 'plaza',
  },
  {
    id: 'piazza_repubblica',
    name: 'Piazza della Repubblica · San Berillo',
    x: 282.0,
    z: -372.0,
    radius: 15.0,
    kind: 'plaza',
  },
  {
    id: 'piazza_jolanda',
    name: 'Piazza Jolanda',
    x: 514.0,
    z: -506.0,
    radius: 15.0,
    kind: 'plaza',
  },
  {
    id: 'piazza_galatea',
    name: 'Piazza Galatea · Metro Galatea',
    x: 744.4,
    z: -485.7,
    radius: 14.0,
    kind: 'roundabout',
    islandRadius: 5.2,
  },
  {
    id: 'piazza_corsica',
    name: 'Piazza Corsica',
    x: 639.2,
    z: -722.8,
    radius: 15.0,
    kind: 'plaza',
  },
  {
    id: 'rotatoria_ognina_ulisse',
    name: 'Rotatoria Ognina · Viale Ulisse',
    x: 868.0,
    z: LUNGOMARE_STATIONS.porticcioloOgnina.manciniZ, // -1245
    radius: 14.0,
    kind: 'roundabout',
    islandRadius: 5.5,
  },
] as const;

export const EST_PICANELLO_POLYLINES: readonly StreetPolyline[] = [
  // 1. Corso Sicilia (east of stesicoroLayout x=170 -> Piazza della Repubblica)
  {
    id: 'est_corso_sicilia',
    name: 'Corso Sicilia',
    width: 10.2,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [170.0, -425.0],
      [225.3, -400.0],
      [282.0, -372.0],
    ],
  },
  // 2. Corso Martiri della Libertà (Piazza della Repubblica -> Stazione Centrale / Piazza Giovanni XXIII)
  {
    id: 'est_corso_martiri_liberta',
    name: 'Corso Martiri della Libertà',
    width: 10.0,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [282.0, -372.0],
      [316.0, -334.0],
      [351.1, -285.6],
      [422.0, -274.0],
      [486.5, -260.4],
      [535.0, -250.0],
    ],
  },
  // 3. Via VI Aprile (Porto / Vecchia Dogana SS114 -> Stazione Centrale)
  {
    id: 'est_via_vi_aprile',
    name: 'Via VI Aprile',
    width: 8.5,
    roadClass: 'port',
    major: true,
    customRender: true,
    points: [
      [360.0, -115.0],
      [392.0, -148.0],
      [452.0, -194.0],
      [508.0, -238.0],
      [535.0, -250.0],
    ],
  },
  // 4. Viale Africa (Stazione Centrale -> Le Ciminiere -> Piazza Galatea -> Piazza Europa)
  {
    id: 'est_viale_africa',
    name: 'Viale Africa',
    width: 10.4,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [535.0, -250.0],
      [576.0, -288.0],
      [598.0, -348.0],
      [604.0, -384.0],
      [664.0, -432.0],
      [744.4, -485.7],
      [815.0, -518.0],
      [854.0, -542.0],
      [866.0, -546.0],
    ],
  },
  // 5. Viale della Libertà (Corso Martiri -> Piazza Jolanda -> Corso Italia s=530)
  {
    id: 'est_viale_della_liberta',
    name: 'Viale della Libertà',
    width: 9.0,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [486.5, -260.4],
      [496.0, -340.0],
      [506.0, -425.0],
      [514.0, -506.0],
      cp(530.0, 17.6),
    ],
  },
  // 6. Via Francesco Crispi (Porto -> Corso Martiri -> Piazza Giovanni Verga s=408)
  {
    id: 'est_via_francesco_crispi',
    name: 'Via Francesco Crispi',
    width: 7.6,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      [335.0, -35.0],
      [343.0, -175.2],
      [351.1, -285.6],
      [360.5, -423.0],
      [370.7, -532.0],
      cp(408.0, 44.0),
    ],
  },
  // 7. Via Monsignor Ventimiglia (Porto / Dusmet -> East flank of Teatro Massimo -> Piazza della Repubblica -> Piazza Trento s=245)
  {
    id: 'est_via_monsignor_ventimiglia',
    name: 'Via Monsignor Ventimiglia',
    width: 7.0,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      [268.0, 22.0],
      [296.5, -96.0],
      [296.5, -188.0],
      [282.0, -372.0],
      [298.0, -475.0],
      [308.0, -542.0],
      [275.0, -575.0],
      cp(245.0, 34.0),
    ],
  },
  // 8. Via Umberto I / Viale Ionio (Via Etnea / Villa Bellini x=100 -> Piazza Jolanda -> Piazza Galatea)
  {
    id: 'est_via_umberto_viale_ionio',
    name: 'Via Umberto I / Viale Ionio',
    width: 8.2,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [100.0, -581.0],
      [170.0, -568.0],
      [248.0, -553.0],
      [308.0, -542.0],
      [370.7, -532.0],
      [514.0, -506.0],
      [645.0, -496.0],
      [744.4, -485.7],
    ],
  },
  // 9. Viale Vittorio Veneto Sud (Viale Ionio -> Corso Italia / Metro Italia s=655 south edge)
  {
    id: 'est_viale_vittorio_veneto_sud',
    name: 'Viale Vittorio Veneto',
    width: 8.4,
    roadClass: 'bus-corridor',
    major: false,
    customRender: true,
    points: [
      [645.0, -496.0],
      cp(655.0, 17.6),
    ],
  },
  // 10. Viale Vittorio Veneto (Corso Italia / Metro Italia s=655 north -> Piazza Corsica -> Viale Ulisse)
  {
    id: 'est_viale_vittorio_veneto',
    name: 'Viale Vittorio Veneto',
    width: 8.8,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      cp(655.0, -17.6),
      [639.2, -722.8],
      [628.0, -762.0],
      [612.0, -805.0],
      [604.0, -925.0],
      [582.0, -1080.0],
      [564.0, -1245.0],
    ],
  },
  // 11. Corso delle Province / Via Gabriele D'Annunzio (Piazza Verga s=408 north -> Piazza Corsica -> Guardia)
  {
    id: 'est_corso_province_dannunzio',
    name: "Corso delle Province / Via Gabriele D'Annunzio",
    width: 7.8,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      cp(408.0, -44.0),
      [525.0, -695.0],
      [639.2, -722.8],
      [765.0, -745.0],
      [848.6, -756.6],
    ],
  },
  // 12. Viale della Libertà Nord link (Corso Italia s=530 north -> Corso delle Province)
  {
    id: 'est_viale_liberta_nord',
    name: 'Viale della Libertà · Corso delle Province',
    width: 8.0,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      cp(530.0, -17.6),
      [525.0, -695.0],
    ],
  },
  // 13. Via Messina Sud (Piazza Galatea -> Corso Italia s=775 south edge)
  {
    id: 'est_via_messina_sud',
    name: 'Via Messina Sud · Piazza Galatea',
    width: 8.0,
    roadClass: 'bus-corridor',
    major: false,
    customRender: true,
    points: [
      [744.4, -485.7],
      [758.0, -518.0],
      cp(775.0, 17.6),
    ],
  },
  // 14. Via Messina (Corso Italia s=775 north -> Guardia -> Picanello -> Ognina -> Scogliera Nord / Cannizzaro)
  {
    id: 'est_via_messina',
    name: 'Via Messina',
    width: 8.6,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      cp(775.0, -17.6),
      [808.0, -668.0],
      [848.6, -756.6],
      [864.0, -812.0],
      [880.0, -864.0],
      [890.0, -955.0],
      [894.0, -1045.0],
      [882.0, -1140.0],
      [868.0, -1245.0],
      [888.0, -1355.0],
      [916.0, -1445.0],
      [939.4, -1485.0],
    ],
  },
  // 15. Viale Alcide De Gasperi (Piazza Europa -> Piazza Nettuno -> Rotolo / Viale Ulisse)
  {
    id: 'est_viale_alcide_de_gasperi',
    name: 'Viale Alcide De Gasperi',
    width: 9.0,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [939.4, -598.0],
      [894.0, -648.0],
      [900.0, -708.0],
      [916.0, -756.0],
      [912.0, -810.0],
      [890.0, -864.0],
      [912.0, -922.0],
      [920.0, -1008.0],
      [910.0, -1065.0],
      [886.0, -1120.0],
      [868.0, -1245.0],
    ],
  },
  // 16. Viale Ulisse (Circonvallazione Est: Borgo Nord -> Picanello -> Rotatoria Ognina -> Piazza Mancini Battaglia)
  {
    id: 'est_viale_ulisse',
    name: 'Viale Ulisse (Circonvallazione Est)',
    width: 11.0,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      [360.0, -1245.0],
      [404.0, -1245.0],
      [564.0, -1245.0],
      [660.0, -1272.0],
      [745.0, -1318.0],
      [815.0, -1342.0],
      [868.0, -1295.0],
      [868.0, -1245.0],
      [894.0, -1245.0],
    ],
  },
  // 17. Via Duca degli Abruzzi (Guardia / Via Messina -> Picanello -> Viale Ulisse)
  {
    id: 'est_via_duca_degli_abruzzi',
    name: 'Via Duca degli Abruzzi',
    width: 7.6,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [848.6, -756.6],
      [782.9, -869.8],
      [735.1, -945.5],
      [660.0, -1064.0],
      [582.6, -1187.4],
      [564.0, -1245.0],
    ],
  },
  // 18. Via Giacomo Leopardi (Viale Vittorio Veneto -> Guardia -> Viale Alcide De Gasperi)
  {
    id: 'est_via_giacomo_leopardi',
    name: 'Via Giacomo Leopardi',
    width: 7.4,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      [628.0, -762.0],
      [684.7, -759.9],
      [747.2, -758.8],
      [848.6, -756.6],
      [916.0, -756.0],
    ],
  },
  // 19. Via Cavaliere (Viale Vittorio Veneto -> Via Duca degli Abruzzi -> Via Timoleone -> Via Messina)
  {
    id: 'est_via_cavaliere',
    name: 'Via Cavaliere',
    width: 6.6,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      [612.0, -805.0],
      [686.9, -917.9],
      [735.1, -945.5],
      [836.0, -953.5],
      [890.0, -955.0],
    ],
  },
  // 20. Via Principe Nicola (Via Giacomo Leopardi -> Via Messina -> Piazza Nettuno)
  {
    id: 'est_via_principe_nicola',
    name: 'Via Principe Nicola',
    width: 6.8,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      [747.2, -758.8],
      [763.8, -764.0],
      [822.4, -801.3],
      [880.0, -864.0],
      [896.0, -864.0],
    ],
  },
  // 21. Via Re Martino (Via Duca degli Abruzzi -> Via Timoleone -> Via Messina -> Viale De Gasperi)
  {
    id: 'est_via_re_martino',
    name: 'Via Re Martino',
    width: 6.6,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      [782.9, -869.8],
      [836.0, -953.5],
      [894.0, -1045.0],
      [910.0, -1065.0],
    ],
  },
  // 22. Via Timoleone (Piazza Nettuno / Via Messina -> Picanello -> Viale Ulisse)
  {
    id: 'est_via_timoleone',
    name: 'Via Timoleone',
    width: 6.8,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      [745.0, -1318.0],
      [776.8, -1152.8],
      [836.0, -1060.0],
      [836.0, -953.5],
      [880.0, -864.0],
    ],
  },
  // 23. Via Teatro Massimo (Civita -> Piazza Vincenzo Bellini -> Via Monsignor Ventimiglia)
  {
    id: 'est_via_teatro_massimo',
    name: 'Via Teatro Massimo · Piazza Vincenzo Bellini',
    width: 6.8,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      [158.0, -129.5],
      [216.0, -116.0],
      [259.8, -112.0],
      [296.5, -110.0],
    ],
  },
  // 24. Via Landolina / Via Michele Rapisardi (San Berillo -> West flank of Teatro Massimo -> Piazza Bellini)
  {
    id: 'est_via_landolina_rapisardi',
    name: 'Via Landolina · Via Michele Rapisardi',
    width: 6.2,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      [160.0, -214.0],
      [220.0, -196.0],
      [221.0, -144.5],
      [216.0, -116.0],
    ],
  },
  // 25. Via Perrotta / Civita Sud (Piazza Vincenzo Bellini -> Piazza Cutelli -> Via Dusmet / Porto)
  {
    id: 'est_via_perrotta_civita',
    name: 'Via Perrotta · Civita',
    width: 6.0,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      [216.0, -116.0],
      [216.0, -52.0],
      [268.0, 22.0],
    ],
  },
  // 26. Via Archimede (Via Francesco Crispi -> Viale della Libertà -> Viale Ionio / San Berillo Est)
  {
    id: 'est_via_archimede',
    name: 'Via Archimede',
    width: 7.4,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      [351.1, -285.6],
      [428.0, -356.0],
      [506.0, -425.0],
      [576.0, -460.0],
      [645.0, -496.0],
    ],
  },
  // 27. Via Conte di Torino / Via Don Luigi Sturzo (Viale della Libertà -> Le Ciminiere / Viale Africa)
  {
    id: 'est_via_conte_di_torino',
    name: 'Via Conte di Torino · Le Ciminiere',
    width: 6.8,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      [496.0, -340.0],
      [548.0, -344.0],
      [598.0, -348.0],
    ],
  },
  // 28. Via Fiume / Via Luigi Sturzo (Via Francesco Crispi -> Stazione Centrale)
  {
    id: 'est_via_fiume_stazione',
    name: 'Via Fiume · Stazione Centrale',
    width: 6.8,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      [343.0, -175.2],
      [432.0, -186.0],
      [508.0, -238.0],
    ],
  },
  // 29. Via Picanello / Via Messina Nord-Ovest (Viale Vittorio Veneto -> Via Duca degli Abruzzi -> Via Timoleone -> Via Messina)
  {
    id: 'est_via_picanello_trasversa',
    name: 'Via Picanello · Via del Rotolo',
    width: 6.6,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      [582.0, -1080.0],
      [660.0, -1064.0],
      [748.0, -1062.0],
      [836.0, -1060.0],
      [894.0, -1045.0],
    ],
  },
] as const;

export const EST_PICANELLO_LANDMARKS: readonly { name: string; x: number; z: number }[] = [
  { name: 'Piazza Giovanni XXIII · Stazione Centrale', x: 535.0, z: -250.0 },
  { name: 'Piazza Vincenzo Bellini · Teatro Massimo', x: 259.8, z: -112.0 },
  { name: 'Piazza della Repubblica · San Berillo', x: 282.0, z: -372.0 },
  { name: 'Piazza Jolanda', x: 514.0, z: -506.0 },
  { name: 'Piazza Galatea · Metro Galatea', x: 744.4, z: -485.7 },
  { name: 'Piazza Corsica', x: 639.2, z: -722.8 },
  { name: 'Guardia · Via Giacomo Leopardi / Via Messina', x: 848.6, z: -756.6 },
  { name: 'Picanello · Via Duca degli Abruzzi', x: 660.0, z: -1064.0 },
  { name: 'Rotatoria Ognina · Viale Ulisse', x: 868.0, z: -1245.0 },
] as const;

function distSqToSeg(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-8) {
    const ex = px - ax;
    const ez = pz - az;
    return ex * ex + ez * ez;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  const ex = px - cx;
  const ez = pz - cz;
  return ex * ex + ez * ez;
}

function minClearanceToPolyline(px: number, pz: number, poly: StreetPolyline): number {
  let best = Infinity;
  const pts = poly.points;
  const sw = poly.segmentWidths;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.sqrt(distSqToSeg(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
    const halfW = (sw && i < sw.length ? sw[i] : poly.width) * 0.5;
    const clearance = d - halfW;
    if (clearance < best) best = clearance;
  }
  return best;
}

/** True if `(x, z)` sits inside any drivable roadway or junction in Eastern Catania / Picanello. */
export function isPointInEstPicanelloRoad(x: number, z: number, extraMargin = 0): boolean {
  if (
    x < EST_PICANELLO_BOUNDS.minX - extraMargin - 20 ||
    x > EST_PICANELLO_BOUNDS.maxX + extraMargin + 20 ||
    z < EST_PICANELLO_BOUNDS.minZ - extraMargin - 20 ||
    z > EST_PICANELLO_BOUNDS.maxZ + extraMargin + 20
  ) {
    return false;
  }

  for (let i = 0; i < EST_PICANELLO_JUNCTIONS.length; i++) {
    const j = EST_PICANELLO_JUNCTIONS[i];
    const d = Math.hypot(x - j.x, z - j.z);
    if (d <= j.radius + extraMargin) {
      if (j.islandRadius && d < j.islandRadius - extraMargin) {
        return false;
      }
      return true;
    }
  }

  for (let i = 0; i < EST_PICANELLO_POLYLINES.length; i++) {
    if (minClearanceToPolyline(x, z, EST_PICANELLO_POLYLINES[i]) <= extraMargin) {
      return true;
    }
  }

  return false;
}

/**
 * Exact ground height (Y) matching `buildRoadNetworkGroup` surfaces across Eastern Catania & Picanello.
 * Returns `null` outside the roads, curbs, and junctions so surrounding Hero Zones & City blocks stay untouched.
 */
export function estPicanelloGroundHeight(x: number, z: number, _sidewalk = 0.24): number | null {
  if (
    x < EST_PICANELLO_BOUNDS.minX - 20 ||
    x > EST_PICANELLO_BOUNDS.maxX + 20 ||
    z < EST_PICANELLO_BOUNDS.minZ - 20 ||
    z > EST_PICANELLO_BOUNDS.maxZ + 20
  ) {
    return null;
  }

  for (let i = 0; i < EST_PICANELLO_JUNCTIONS.length; i++) {
    const j = EST_PICANELLO_JUNCTIONS[i];
    const d = Math.hypot(x - j.x, z - j.z);
    if (d <= j.radius) {
      if (j.islandRadius) {
        if (d <= j.islandRadius) return 0.26;
        if (d <= j.islandRadius + 0.35) return 0.22;
      }
      return j.kind === 'plaza' ? 0.08 : 0.0665;
    }
  }

  let bestClearance = Infinity;
  for (let i = 0; i < EST_PICANELLO_POLYLINES.length; i++) {
    const c = minClearanceToPolyline(x, z, EST_PICANELLO_POLYLINES[i]);
    if (c < bestClearance) bestClearance = c;
  }

  if (bestClearance <= 0) return 0.066;
  if (bestClearance <= 0.44) return 0.22;
  return null;
}

/**
 * High-precision Italian street & square toponymy for Eastern Catania, San Berillo,
 * Stazione Centrale, Picanello, Guardia, and Ognina inland arteries.
 * Returns `null` outside roads and junctions.
 */
export function estPicanelloLocationName(x: number, z: number): string | null {
  if (
    x < EST_PICANELLO_BOUNDS.minX - 22 ||
    x > EST_PICANELLO_BOUNDS.maxX + 22 ||
    z < EST_PICANELLO_BOUNDS.minZ - 22 ||
    z > EST_PICANELLO_BOUNDS.maxZ + 22
  ) {
    return null;
  }

  for (let i = 0; i < EST_PICANELLO_JUNCTIONS.length; i++) {
    const j = EST_PICANELLO_JUNCTIONS[i];
    if (Math.hypot(x - j.x, z - j.z) <= j.radius + 3.0) {
      return j.name;
    }
  }

  let bestName: string | null = null;
  let bestClearance = Infinity;
  for (let i = 0; i < EST_PICANELLO_POLYLINES.length; i++) {
    const poly = EST_PICANELLO_POLYLINES[i];
    const c = minClearanceToPolyline(x, z, poly);
    if (c <= 3.0 && c < bestClearance) {
      bestClearance = c;
      bestName = poly.name;
    }
  }

  return bestName;
}
