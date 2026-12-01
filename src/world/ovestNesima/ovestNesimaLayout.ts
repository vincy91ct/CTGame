import type { StreetPolyline } from '../streetPolylines';
import type { RoadJunctionSpec } from '../roadRibbonBuilder';

/**
 * Pure Three.js-free geospatial layout for Western Catania & Nesima / Rapisardi / Monte Po / San Nullo,
 * calibrated from georeferenced OSM waypoints (`world_catania_streets.json`) and stitched cleanly
 * onto Quartiere Cibali (`cibaliLayout.ts`) and Western Catania (`City.ts` Via Garibaldi Ovest / Plebiscito)
 * without duplicating any polyline in `CIBALI_POLYLINES`.
 *
 * Kept Three.js-free so it can be imported in Node unit tests and shared across
 * `ovestNesimaModule.ts`, `streetPolylines.ts`, `TrafficDirector.ts`, and `City.ts`.
 */

export interface OvestNesimaLandmark {
  id: string;
  name: string;
  x: number;
  z: number;
}

export const OVEST_NESIMA_BOUNDS = {
  minX: -1680,
  maxX: -190,
  minZ: -2320,
  maxZ: 20,
} as const;

/**
 * Major roundabouts and plazas in Western Catania & Nesima.
 * Used both for batched asphalt/island rendering in `roadRibbonBuilder.ts`
 * and for high-precision ground-height & toponymy queries.
 */
export const OVEST_NESIMA_JUNCTIONS: readonly RoadJunctionSpec[] = [
  {
    id: 'piazza_eroi_ungheria',
    name: "Piazza Eroi d'Ungheria · Nesima",
    x: -1295,
    z: -652,
    radius: 26,
    kind: 'roundabout',
    islandRadius: 11,
  },
  {
    id: 'piazza_risorgimento',
    name: 'Piazza Risorgimento · Corso Indipendenza',
    x: -635,
    z: -216,
    radius: 20,
    kind: 'roundabout',
    islandRadius: 8,
  },
  {
    id: 'rotatoria_metro_nesima',
    name: 'Rotatoria Metro Nesima (FCE) · Viale Lorenzo Bolano',
    x: -1152,
    z: -1066,
    radius: 22,
    kind: 'roundabout',
    islandRadius: 9,
  },
  {
    id: 'rotatoria_san_nullo',
    name: 'Rotatoria San Nullo · Via Sebastiano Catania',
    x: -856,
    z: -1109,
    radius: 19,
    kind: 'roundabout',
    islandRadius: 7.5,
  },
  {
    id: 'rotatoria_monte_po',
    name: 'Rotatoria Monte Po · Via Palermo',
    x: -1606.5,
    z: -916.2,
    radius: 22,
    kind: 'roundabout',
    islandRadius: 9,
  },
  {
    id: 'incrocio_palermo_rapisardi',
    name: 'Incrocio Via Palermo · Viale Mario Rapisardi',
    x: -1442.5,
    z: -652,
    radius: 14,
    kind: 'intersection',
  },
] as const;

/** Key navigation & minimap landmarks across Western Catania, Nesima, San Nullo, Trappeto, and Monte Po. */
export const OVEST_NESIMA_LANDMARKS: readonly OvestNesimaLandmark[] = [
  {
    id: 'piazza_eroi_ungheria',
    name: "Piazza Eroi d'Ungheria · Nesima",
    x: -1295,
    z: -652,
  },
  {
    id: 'piazza_risorgimento',
    name: 'Piazza Risorgimento · Corso Indipendenza',
    x: -635,
    z: -216,
  },
  {
    id: 'metro_nesima',
    name: 'Stazione Metro Nesima (FCE) · Viale Lorenzo Bolano',
    x: -1152,
    z: -1066,
  },
  {
    id: 'rotatoria_san_nullo',
    name: 'Rotatoria San Nullo · Via Sebastiano Catania',
    x: -856,
    z: -1109,
  },
  {
    id: 'monte_po',
    name: 'Monte Po · Via Palermo',
    x: -1606.5,
    z: -916.2,
  },
  {
    id: 'piazza_palestro',
    name: 'Piazza Palestro (Il Fortino) · Via Palermo',
    x: -435,
    z: -74,
  },
  {
    id: 'viale_tirreno',
    name: 'Viale Tirreno · Trappeto Nord',
    x: -545,
    z: -1700,
  },
  {
    id: 'san_giovanni_galermo',
    name: 'San Giovanni Galermo · Via Galermo',
    x: -773.7,
    z: -2154.3,
  },
] as const;

/**
 * Complete georeferenced road network for Western Catania & Nesima / Rapisardi / Monte Po / San Nullo.
 * All polylines carry `customRender: true` so `ovestNesimaModule.ts` renders them via
 * `buildRoadNetworkGroup(...)` while remaining compatible with `STREET_POLYLINES` traffic & minimap pipelines.
 * Zero overlap with `CIBALI_POLYLINES`.
 */
export const OVEST_NESIMA_POLYLINES: readonly StreetPolyline[] = [
  {
    id: 'ovest_viale_rapisardi_ovest',
    name: 'Viale Mario Rapisardi Ovest · Nesima',
    width: 9.6,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [-640, -762],
      [-660, -685],
      [-725, -650],
      [-910, -650.5],
      [-1100, -651.5],
      [-1266.6, -652.3],
      [-1295, -652],
      [-1322.6, -651.5],
      [-1429, -652.1],
      [-1442.5, -652],
    ],
  },
  {
    id: 'ovest_via_palermo',
    name: 'Via Palermo · San Leone · Monte Po',
    width: 9.0,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [-210, 0],
      [-260, -16],
      [-345, -45],
      [-435, -74],
      [-577.1, -88.7],
      [-639.7, -86.7],
      [-891.1, -80.7],
      [-938.9, -81.9],
      [-1146, -289],
      [-1353.8, -497.2],
      [-1415.6, -554.5],
      [-1438.6, -600],
      [-1441.9, -640.7],
      [-1442.5, -652],
      [-1446, -753.9],
      [-1511.5, -796.8],
      [-1606.5, -916.2],
      [-1624.9, -927.7],
      [-1657.8, -935.3],
    ],
  },
  {
    id: 'ovest_corso_indipendenza',
    name: "Corso Indipendenza · Piazza Risorgimento · Piazza Eroi d'Ungheria",
    width: 10.5,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [-635, -216],
      [-649.3, -216.9],
      [-730.6, -224.5],
      [-803.4, -241.5],
      [-827.6, -249.1],
      [-927.5, -284.2],
      [-975.3, -310],
      [-1025.5, -345.9],
      [-1200.5, -526.1],
      [-1273, -618.2],
      [-1295, -652],
    ],
  },
  {
    id: 'ovest_corso_indipendenza_nord',
    name: 'Corso Indipendenza Nord · Via Michele Scammacca (Nesima)',
    width: 9.6,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [-1295, -652],
      [-1250, -790],
      [-1202, -932],
      [-1152, -1066],
    ],
  },
  {
    id: 'ovest_viale_bolano',
    name: 'Viale Lorenzo Bolano · Circonvallazione Ovest · Nesima',
    width: 10.5,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      [-715, -1245],
      [-788, -1178],
      [-856, -1109],
      [-1000, -1088],
      [-1131, -1068.8],
      [-1152, -1066],
      [-1168.2, -1068.6],
      [-1364.4, -1038.8],
      [-1495, -1004],
      [-1606.5, -916.2],
    ],
  },
  {
    id: 'ovest_via_sebastiano_catania',
    name: 'Via Sebastiano Catania · San Nullo · Galermo',
    width: 8.0,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [-705, -956],
      [-725.5, -932.4],
      [-753.7, -951.2],
      [-779.4, -999.1],
      [-784.2, -1017.8],
      [-806.8, -1039.4],
      [-813.8, -1063.1],
      [-847.5, -1103.6],
      [-856, -1109],
      [-869.7, -1127.4],
      [-883.3, -1179.6],
      [-917.8, -1209.5],
      [-939.3, -1259.8],
      [-956, -1312.4],
      [-957.3, -1342.2],
      [-958.6, -1370.1],
      [-978, -1414.9],
      [-1006.2, -1436.7],
      [-1017, -1458.7],
      [-972.7, -1499.3],
      [-954, -1536.2],
      [-920.4, -1579.8],
      [-889, -1665],
      [-868.1, -1773.1],
      [-838.6, -1814.1],
      [-796.2, -1844.2],
    ],
  },
  {
    id: 'ovest_via_san_nullo',
    name: 'Via San Nullo · Trappeto',
    width: 7.6,
    roadClass: 'center',
    customRender: true,
    points: [
      [-715, -1245],
      [-749.8, -1276.8],
      [-765.6, -1286.3],
      [-797.1, -1296.9],
      [-843.1, -1298.8],
      [-894.2, -1316.8],
      [-925.4, -1335.2],
      [-957.3, -1342.2],
    ],
  },
  {
    id: 'ovest_via_galermo',
    name: 'Via Galermo · San Giovanni Galermo',
    width: 8.0,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [-564, -1245],
      [-546.1, -1320.6],
      [-531.8, -1359.8],
      [-530.3, -1386.2],
      [-516.9, -1410.6],
      [-536.8, -1431.8],
      [-583.6, -1448.2],
      [-599.2, -1480.9],
      [-609.2, -1513.3],
      [-625, -1527],
      [-634.4, -1529.5],
      [-660.3, -1593.5],
      [-701.5, -1638.5],
      [-717.2, -1690.2],
      [-725, -1725],
      [-744.9, -1747.7],
      [-796.2, -1844.2],
      [-808.8, -1943.5],
      [-767.1, -2053.5],
      [-766.5, -2107.9],
      [-773.7, -2154.3],
      [-770.2, -2242.6],
      [-804.9, -2296.1],
    ],
  },
  {
    id: 'ovest_viale_tirreno',
    name: 'Viale Tirreno · Trappeto Nord',
    width: 8.5,
    roadClass: 'bus-corridor',
    customRender: true,
    points: [
      [-625, -1527],
      [-597.4, -1526.5],
      [-574.6, -1530.4],
      [-549.5, -1546.3],
      [-539, -1576.5],
      [-552.5, -1608.8],
      [-584.2, -1647.9],
      [-575.3, -1673.9],
      [-546.9, -1699.2],
      [-496.8, -1805.8],
      [-473, -1835],
      [-497.4, -1873.4],
      [-524.4, -1890.4],
      [-549.7, -1890],
      [-666.1, -1855.8],
      [-691.7, -1833.2],
      [-697.3, -1802.2],
      [-690.5, -1772.5],
      [-694.1, -1752.4],
      [-710.2, -1733.4],
      [-725, -1725],
    ],
  },
  {
    id: 'ovest_via_curia',
    name: 'Via Curia · Rapisardi · Corso Indipendenza',
    width: 6.5,
    roadClass: 'center',
    customRender: true,
    points: [
      [-577.1, -88.7],
      [-554.7, -172.4],
      [-584.1, -238.1],
      [-606.5, -253.3],
      [-632, -269],
      [-642.6, -278.9],
      [-648.3, -304.1],
      [-673.2, -304.7],
      [-703.9, -312.3],
      [-725.9, -326.3],
      [-741.3, -338.2],
      [-729.4, -350.8],
      [-746.6, -411.5],
      [-739.4, -471.7],
      [-741, -505.3],
      [-710.4, -647],
      [-725, -650],
    ],
  },
  {
    id: 'ovest_via_aurora',
    name: 'Via Aurora · Piazza Risorgimento',
    width: 7.2,
    roadClass: 'center',
    customRender: true,
    points: [
      [-639.7, -86.7],
      [-634.5, -173.4],
      [-635, -216],
      [-632, -269],
    ],
  },
  {
    id: 'ovest_via_giuseppe_fava_sud',
    name: 'Via Giuseppe Fava Sud · Piazza Palestro',
    width: 7.2,
    roadClass: 'center',
    customRender: true,
    points: [
      [-435, -74],
      [-432, -180],
      [-424, -320],
      [-420, -445],
      [-418, -500],
      [-425, -626],
    ],
  },
  {
    id: 'ovest_via_ammiraglio_toscano',
    name: 'Via Ammiraglio Toscano · San Leone',
    width: 7.0,
    roadClass: 'center',
    customRender: true,
    points: [
      [-1025.5, -345.9],
      [-885, -385],
      [-746.6, -411.5],
      [-580, -430],
      [-420, -445],
      [-280, -455],
      [-195, -474],
    ],
  },
] as const;

/** Point-to-segment squared distance helper (pure math). */
function distToSegSq(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-6) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

/**
 * Returns true if world coordinate (x, z) sits on any Western Catania / Nesima
 * road carriageway or junction disk (+ optional extraMargin).
 */
export function isPointInOvestNesimaRoad(x: number, z: number, extraMargin = 0): boolean {
  const pad = extraMargin + 32;
  if (
    x < OVEST_NESIMA_BOUNDS.minX - pad ||
    x > OVEST_NESIMA_BOUNDS.maxX + pad ||
    z < OVEST_NESIMA_BOUNDS.minZ - pad ||
    z > OVEST_NESIMA_BOUNDS.maxZ + pad
  ) {
    return false;
  }

  for (let i = 0; i < OVEST_NESIMA_JUNCTIONS.length; i++) {
    const j = OVEST_NESIMA_JUNCTIONS[i];
    const r = j.radius + extraMargin;
    const dx = x - j.x;
    const dz = z - j.z;
    if (dx * dx + dz * dz <= r * r) return true;
  }

  for (let i = 0; i < OVEST_NESIMA_POLYLINES.length; i++) {
    const poly = OVEST_NESIMA_POLYLINES[i];
    const halfW = poly.width * 0.5 + extraMargin;
    const halfW2 = halfW * halfW;
    const pts = poly.points;
    for (let j = 0; j < pts.length - 1; j++) {
      if (distToSegSq(x, z, pts[j][0], pts[j][1], pts[j + 1][0], pts[j + 1][1]) <= halfW2) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Ground elevation (Y) along Western Catania & Nesima roads and roundabouts.
 * Strictly returns `null` outside roads and junctions so Cibali, Hero Zones, and
 * OSM-streamed neighborhoods retain their own elevation.
 */
export function ovestNesimaGroundHeight(x: number, z: number, _sidewalk = 0.24): number | null {
  if (
    x < OVEST_NESIMA_BOUNDS.minX - 32 ||
    x > OVEST_NESIMA_BOUNDS.maxX + 32 ||
    z < OVEST_NESIMA_BOUNDS.minZ - 32 ||
    z > OVEST_NESIMA_BOUNDS.maxZ + 32
  ) {
    return null;
  }

  for (let i = 0; i < OVEST_NESIMA_JUNCTIONS.length; i++) {
    const j = OVEST_NESIMA_JUNCTIONS[i];
    if (j.islandRadius && j.islandRadius > 0.5) {
      const ir = j.islandRadius + 0.35;
      const dx = x - j.x;
      const dz = z - j.z;
      if (dx * dx + dz * dz <= ir * ir) {
        return 0.26;
      }
    }
  }

  if (isPointInOvestNesimaRoad(x, z, 0.25)) {
    return 0.066;
  }

  if (isPointInOvestNesimaRoad(x, z, 0.7)) {
    return 0.22;
  }

  return null;
}

/**
 * Toponymy resolver for Western Catania & Nesima roads and junctions.
 * Strictly returns `null` outside roads and junctions so surrounding districts keep their names.
 */
export function ovestNesimaLocationName(x: number, z: number): string | null {
  if (
    x < OVEST_NESIMA_BOUNDS.minX - 36 ||
    x > OVEST_NESIMA_BOUNDS.maxX + 36 ||
    z < OVEST_NESIMA_BOUNDS.minZ - 36 ||
    z > OVEST_NESIMA_BOUNDS.maxZ + 36
  ) {
    return null;
  }

  for (let i = 0; i < OVEST_NESIMA_JUNCTIONS.length; i++) {
    const j = OVEST_NESIMA_JUNCTIONS[i];
    const r = j.radius + 3.2;
    const dx = x - j.x;
    const dz = z - j.z;
    if (dx * dx + dz * dz <= r * r) {
      return j.name;
    }
  }

  let bestName: string | null = null;
  let bestClearance = Infinity;
  for (let i = 0; i < OVEST_NESIMA_POLYLINES.length; i++) {
    const poly = OVEST_NESIMA_POLYLINES[i];
    const halfW = poly.width * 0.5;
    const pts = poly.points;
    let minD2 = Infinity;
    for (let j = 0; j < pts.length - 1; j++) {
      const d2 = distToSegSq(x, z, pts[j][0], pts[j][1], pts[j + 1][0], pts[j + 1][1]);
      if (d2 < minD2) minD2 = d2;
    }
    const clearance = Math.sqrt(minD2) - halfW;
    if (clearance <= 3.2 && clearance < bestClearance) {
      bestClearance = clearance;
      bestName = poly.name;
    }
  }

  return bestName;
}
