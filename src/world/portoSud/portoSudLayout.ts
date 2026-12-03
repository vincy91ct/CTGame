import { latLonToWorld, legacyWorldToGeoWorld } from '../geoProjection';
import { etneaLocalToWorld } from '../duomoEtneaLayout';
import { MONUMENT_ORIGINS } from '../monuments/monumentsLayout';
import type { RoadJunctionSpec } from '../roadRibbonBuilder';
import type { StreetPolyline } from '../streetPolylines';

/**
 * Pure Three.js-free 1:1 Pure Geographic North geospatial road-network layout for Southern & Port Catania
 * (Porto Sud, Angeli Custodi, San Cristoforo Sud, Acquicella, Zia Lisa,
 * Faro Biscari, Lungomare della Plaia / Viale Kennedy, Via San Giuseppe La Rena,
 * Aeroporto Fontanarossa, Asse dei Servizi, and Quartiere Librino).
 */

function geoPt(lat: number, lon: number): [number, number] {
  const { x, z } = latLonToWorld(lat, lon);
  return [Math.round(x * 10) / 10, Math.round(z * 10) / 10];
}

function l2g(oldX: number, oldZ: number): [number, number] {
  return legacyWorldToGeoWorld(oldX, oldZ);
}

const ALCALA = etneaLocalToWorld(23.5, 57.5);
const PT_PIAZZA_BORSELLINO: [number, number] = [
  Math.round(ALCALA.x * 10) / 10,
  Math.round(ALCALA.z * 10) / 10,
];
const PT_PIAZZA_PALESTRO: [number, number] = [
  MONUMENT_ORIGINS.piazzaPalestro.x,
  MONUMENT_ORIGINS.piazzaPalestro.z,
];
const PT_COLOMBO_TEMPIO_GATE: [number, number] = l2g(73.0, 211.0);
const PT_FARO_BISCARI_NORTH: [number, number] = l2g(-158.4, 502.0);
export const PT_FARO_BISCARI_BEACON: [number, number] = geoPt(37.48889, 15.08500);
const PT_FARO_BISCARI_ROTO: [number, number] = [-255.9, 1576.5];
const PT_TONDICELLO_PLAIA: [number, number] = l2g(-245.1, 497.0);
const PT_NODO_ZIA_LISA_ACQUICELLA: [number, number] = l2g(-628.1, 300.6);
const PT_ZIA_LISA_SUD: [number, number] = l2g(-992.6, 664.9);
const PT_LA_RENA_FONTANAROSSA: [number, number] = geoPt(37.4705, 15.0742);
const PT_ROTO_FONTANAROSSA: [number, number] = geoPt(37.4715, 15.0672);
const PT_AEROPORTO_TERMINAL: [number, number] = geoPt(37.4668, 15.0664);
const PT_ASSE_AIRPORT: [number, number] = geoPt(37.4728, 15.065);
const PT_NODO_LIBRINO_NITTA: [number, number] = l2g(-1151.9, 570.2);
const PT_SAN_TEODORO_SE: [number, number] = l2g(-1472.9, 501.1);
const PT_BUMMACARO_NE: [number, number] = geoPt(37.482, 15.0515);
const PT_CASTAGNOLA_N: [number, number] = geoPt(37.4815, 15.055);
const PT_PLAIA_SUD: [number, number] = geoPt(37.456, 15.084);

export const PORTO_SUD_JUNCTIONS: readonly RoadJunctionSpec[] = [
  {
    id: 'piazza_borsellino',
    name: 'Piazza Paolo Borsellino (Piazza Alcalà)',
    x: PT_PIAZZA_BORSELLINO[0],
    z: PT_PIAZZA_BORSELLINO[1],
    radius: 18,
    kind: 'plaza',
  },
  {
    id: 'rotatoria_faro_biscari',
    name: 'Rotatoria Faro Biscari · Viale Kennedy',
    x: PT_FARO_BISCARI_ROTO[0],
    z: PT_FARO_BISCARI_ROTO[1],
    radius: 20,
    islandRadius: 8.0,
    kind: 'roundabout',
  },
  {
    id: 'tondicello_plaia',
    name: 'Tondicello della Plaia · Via Domenico Tempio',
    x: PT_TONDICELLO_PLAIA[0],
    z: PT_TONDICELLO_PLAIA[1],
    radius: 19,
    islandRadius: 7.5,
    kind: 'roundabout',
  },
  {
    id: 'nodo_zia_lisa_acquicella',
    name: 'Nodo Via Zia Lisa · Via Acquicella',
    x: PT_NODO_ZIA_LISA_ACQUICELLA[0],
    z: PT_NODO_ZIA_LISA_ACQUICELLA[1],
    radius: 17,
    islandRadius: 6.0,
    kind: 'roundabout',
  },
  {
    id: 'rotatoria_fontanarossa',
    name: 'Rotatoria Aeroporto Fontanarossa',
    x: PT_ROTO_FONTANAROSSA[0],
    z: PT_ROTO_FONTANAROSSA[1],
    radius: 22,
    islandRadius: 8.5,
    kind: 'roundabout',
  },
  {
    id: 'nodo_librino_nitta',
    name: 'Nodo Librino · Viale Nitta',
    x: PT_NODO_LIBRINO_NITTA[0],
    z: PT_NODO_LIBRINO_NITTA[1],
    radius: 18,
    islandRadius: 6.5,
    kind: 'roundabout',
  },
] as const;

export const PORTO_SUD_POLYLINES: readonly StreetPolyline[] = [
  // 1. Via Cristoforo Colombo (Piazza Borsellino -> Porto / Angeli Custodi -> Via Domenico Tempio)
  {
    id: 'porto_sud_via_cristoforo_colombo',
    name: 'Via Cristoforo Colombo · Porto Sud',
    width: 9.5,
    roadClass: 'port',
    major: true,
    customRender: true,
    points: [
      PT_PIAZZA_BORSELLINO,
      l2g(50.2, 56.0),
      l2g(71.2, 90.3),
      l2g(83.9, 174.2),
      PT_COLOMBO_TEMPIO_GATE,
    ],
  },
  // 2. Via Cardinale Dusmet Est / SS114 Porto (Piazza Borsellino east along port viaduct -> Via VI Aprile)
  {
    id: 'porto_sud_via_dusmet_est',
    name: 'Via Cardinale Dusmet Est / SS114 Porto',
    width: 9.0,
    roadClass: 'port',
    major: true,
    customRender: true,
    points: [
      PT_PIAZZA_BORSELLINO,
      l2g(36.0, 68.0),
      l2g(105.0, 64.0),
      l2g(185.0, 52.0),
      l2g(268.0, 22.0),
      l2g(335.0, -35.0),
      l2g(360.0, -115.0),
    ],
  },
  // 3. Via Domenico Tempio (Via Colombo south gate -> Faro Biscari -> Tondicello della Plaia)
  {
    id: 'porto_sud_via_domenico_tempio',
    name: 'Via Domenico Tempio',
    width: 10.5,
    roadClass: 'port',
    major: true,
    customRender: true,
    points: [
      PT_COLOMBO_TEMPIO_GATE,
      l2g(-8.0, 413.0),
      l2g(-24.3, 436.2),
      l2g(-38.4, 450.4),
      l2g(-56.1, 456.6),
      l2g(-152.0, 479.4),
      PT_FARO_BISCARI_NORTH,
      l2g(-172.2, 489.0),
      l2g(-197.3, 510.9),
      l2g(-207.0, 511.3),
      PT_TONDICELLO_PLAIA,
    ],
  },
  // 4. Via Acquicella (Piazza Palestro / San Cristoforo south to Nodo Zia Lisa / Acquicella)
  {
    id: 'porto_sud_via_acquicella',
    name: 'Via Acquicella',
    width: 8.5,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      PT_PIAZZA_PALESTRO,
      l2g(-562.0, -69.2),
      l2g(-593.3, 177.8),
      l2g(-598.6, 219.4),
      PT_NODO_ZIA_LISA_ACQUICELLA,
    ],
  },
  // 5. Via Acquicella Porto (Via Acquicella east-southeast to Tondicello della Plaia & Asse dei Servizi)
  {
    id: 'porto_sud_via_acquicella_porto',
    name: 'Via Acquicella Porto',
    width: 8.8,
    roadClass: 'port',
    major: true,
    customRender: true,
    points: [
      l2g(-598.6, 219.4),
      l2g(-496.6, 336.6),
      geoPt(37.4905, 15.079),
      PT_TONDICELLO_PLAIA,
    ],
  },
  // 6. Via Transito (San Cristoforo / Castello Ursino north link)
  {
    id: 'porto_sud_via_transito',
    name: 'Via Transito',
    width: 7.5,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      l2g(-160.2, -38.4),
      l2g(-152.5, -40.5),
      l2g(-76.2, -66.2),
    ],
  },
  // 7. Via Zurria / San Cristoforo Sud (Via Cristoforo Colombo -> Angeli Custodi -> Via Plebiscito Sud)
  {
    id: 'porto_sud_via_zurria',
    name: 'Via Zurria · San Cristoforo Sud',
    width: 7.8,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      l2g(71.2, 90.3),
      l2g(28.0, 98.0),
      geoPt(37.4962, 15.0865),
      l2g(-145.0, 96.0),
      l2g(-232.2, 40.0),
      l2g(-304.4, 1.0),
    ],
  },
  // 8. Via Belfiore (San Cristoforo Sud -> Via Acquicella Porto)
  {
    id: 'porto_sud_via_belfiore',
    name: 'Via Belfiore',
    width: 7.5,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      l2g(-304.4, 1.0),
      l2g(-496.6, 336.6),
    ],
  },
  // 9. Viale Presidente Kennedy / Lungomare della Plaia (Faro Biscari -> La Playa Sud along real OSM points)
  {
    id: 'porto_sud_viale_kennedy_plaia',
    name: 'Viale Presidente Kennedy (Lungomare della Plaia)',
    width: 12.0,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      PT_FARO_BISCARI_BEACON,
      [-176.7, 1567.1],
      [-208.8, 1566.4],
      PT_FARO_BISCARI_ROTO,
      [-260.5, 1759.5],
      [-270.6, 1805.0],
      [-284.4, 1935.7],
      [-299.8, 2121.2],
      [-315.9, 2338.9],
      [-320.1, 2395.4],
      [-328.0, 2600.0],
    ],
  },
  // 10. Via Zia Lisa (Nodo Zia Lisa / Acquicella southwest through Zia Lisa toward Librino / Asse dei Servizi)
  {
    id: 'porto_sud_via_zia_lisa',
    name: 'Via Zia Lisa',
    width: 9.0,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      PT_NODO_ZIA_LISA_ACQUICELLA,
      l2g(-681.3, 405.4),
      l2g(-744.5, 536.6),
      l2g(-777.1, 561.8),
      l2g(-839.2, 599.1),
      l2g(-905.6, 622.3),
      PT_ZIA_LISA_SUD,
      l2g(-1075.0, 720.0),
      geoPt(37.4762, 15.0638),
      PT_ASSE_AIRPORT,
    ],
  },
  // 11. Via San Giuseppe La Rena (Tondicello / Faro Biscari inland parallel to Plaia -> Zona Industriale)
  {
    id: 'porto_sud_via_san_giuseppe_la_rena',
    name: 'Via San Giuseppe La Rena',
    width: 9.5,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      PT_TONDICELLO_PLAIA,
      geoPt(37.4848, 15.0815),
      geoPt(37.4805, 15.0785),
      geoPt(37.4755, 15.0755),
      PT_LA_RENA_FONTANAROSSA,
      geoPt(37.4645, 15.0732),
      geoPt(37.4585, 15.0725),
      PT_PLAIA_SUD,
    ],
  },
  // 12. Viale Fontanarossa (Via S.G. La Rena -> Rotatoria Fontanarossa -> Terminal Aeroporto 37.4668,15.0664)
  {
    id: 'porto_sud_viale_fontanarossa',
    name: 'Viale Fontanarossa (Aeroporto di Catania)',
    width: 10.5,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      PT_LA_RENA_FONTANAROSSA,
      PT_ROTO_FONTANAROSSA,
      PT_AEROPORTO_TERMINAL,
    ],
  },
  // 13. Asse dei Servizi (Faro Biscari -> Airport -> Librino -> Tangenziale di Catania)
  {
    id: 'porto_sud_asse_dei_servizi',
    name: 'Asse dei Servizi (SP70I · Tangenziale)',
    width: 12.0,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      PT_FARO_BISCARI_ROTO,
      geoPt(37.486, 15.084),
      geoPt(37.4848, 15.0815),
      geoPt(37.4795, 15.072),
      PT_ASSE_AIRPORT,
      geoPt(37.475, 15.055),
      geoPt(37.4765, 15.045),
      geoPt(37.4785, 15.037),
    ],
  },
  // 13b. Raccordo Asse dei Servizi -> Rotatoria Aeroporto Fontanarossa
  {
    id: 'porto_sud_raccordo_aeroporto',
    name: 'Raccordo Asse dei Servizi · Aeroporto Fontanarossa',
    width: 10.0,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      PT_ASSE_AIRPORT,
      PT_ROTO_FONTANAROSSA,
    ],
  },
  // 14. Librino Ring — Viale San Teodoro
  {
    id: 'porto_sud_librino_viale_san_teodoro',
    name: 'Viale San Teodoro (Librino)',
    width: 9.0,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      l2g(-1919.2, 36.4),
      l2g(-1897.9, 43.7),
      l2g(-1868.1, 48.8),
      l2g(-1856.0, 46.7),
      l2g(-1822.1, 29.9),
      l2g(-1805.4, 29.0),
      l2g(-1748.5, 39.4),
      l2g(-1738.1, 49.6),
      l2g(-1726.0, 55.7),
      l2g(-1529.4, 93.9),
      l2g(-1520.5, 101.9),
      l2g(-1460.7, 190.5),
      l2g(-1458.4, 205.4),
      l2g(-1462.9, 235.1),
      l2g(-1457.5, 253.2),
      l2g(-1399.5, 338.1),
      l2g(-1384.5, 347.3),
      l2g(-1349.1, 356.5),
      l2g(-1336.4, 369.5),
      l2g(-1336.3, 378.9),
      l2g(-1360.1, 416.5),
      l2g(-1400.1, 457.3),
      l2g(-1436.1, 484.8),
      PT_SAN_TEODORO_SE,
      l2g(-1483.1, 492.4),
      l2g(-1539.8, 410.5),
      l2g(-1559.5, 392.3),
      l2g(-1662.7, 372.3),
      l2g(-1677.3, 366.8),
      l2g(-1687.8, 356.6),
      l2g(-1727.0, 299.4),
      l2g(-1748.6, 282.3),
      l2g(-1910.9, 249.4),
      l2g(-1920.5, 242.0),
      l2g(-1961.3, 184.0),
      l2g(-1919.2, 36.4),
    ],
  },
  // 15. Librino Ring — Viale Nitta
  {
    id: 'porto_sud_librino_viale_nitta',
    name: 'Viale Nitta (Librino)',
    width: 8.8,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      l2g(-1206.5, 241.4),
      l2g(-1198.3, 251.8),
      l2g(-1194.1, 267.3),
      l2g(-1201.4, 316.8),
      l2g(-1200.8, 335.9),
      l2g(-1175.0, 387.1),
      l2g(-1138.4, 415.5),
      l2g(-1104.7, 450.2),
      l2g(-1088.0, 456.3),
      l2g(-1038.0, 464.5),
      l2g(-985.5, 508.0),
      l2g(-987.4, 522.4),
      l2g(-1054.4, 592.2),
      l2g(-1068.0, 592.5),
      l2g(-1134.3, 579.3),
      PT_NODO_LIBRINO_NITTA,
      l2g(-1186.1, 525.8),
      l2g(-1196.2, 519.4),
      l2g(-1228.3, 511.6),
      l2g(-1236.1, 505.7),
      l2g(-1306.4, 403.3),
      l2g(-1306.7, 394.3),
      l2g(-1275.1, 336.6),
      l2g(-1220.9, 252.1),
      l2g(-1213.1, 242.4),
      l2g(-1206.5, 241.4),
    ],
  },
  // 16. Librino Ring — Viale Bummacaro
  {
    id: 'porto_sud_librino_viale_bummacaro',
    name: 'Viale Bummacaro (Librino)',
    width: 9.0,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      PT_SAN_TEODORO_SE,
      geoPt(37.4825, 15.047),
      geoPt(37.4785, 15.0445),
      geoPt(37.4765, 15.045),
      geoPt(37.4775, 15.051),
      PT_BUMMACARO_NE,
      PT_SAN_TEODORO_SE,
    ],
  },
  // 17. Librino Ring — Viale Castagnola
  {
    id: 'porto_sud_librino_viale_castagnola',
    name: 'Viale Castagnola (Librino)',
    width: 8.8,
    roadClass: 'peripheral',
    major: true,
    customRender: true,
    points: [
      PT_CASTAGNOLA_N,
      geoPt(37.4785, 15.0575),
      geoPt(37.475, 15.055),
      geoPt(37.4745, 15.054),
      geoPt(37.4768, 15.051),
      PT_BUMMACARO_NE,
      PT_CASTAGNOLA_N,
    ],
  },
  // 18. Librino East-West Connector
  {
    id: 'porto_sud_librino_raccordo_nitta',
    name: 'Stradale Cravone · Raccordo Librino',
    width: 8.5,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      PT_ZIA_LISA_SUD,
      l2g(-1054.4, 592.2),
      PT_NODO_LIBRINO_NITTA,
      l2g(-1306.4, 403.3),
      PT_CASTAGNOLA_N,
    ],
  },
] as const;

function computePortoSudBounds() {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const poly of PORTO_SUD_POLYLINES) {
    const pad = poly.width * 0.5 + 8;
    for (const [x, z] of poly.points) {
      if (x - pad < minX) minX = x - pad;
      if (x + pad > maxX) maxX = x + pad;
      if (z - pad < minZ) minZ = z - pad;
      if (z + pad > maxZ) maxZ = z + pad;
    }
  }
  for (const j of PORTO_SUD_JUNCTIONS) {
    const pad = j.radius + 8;
    if (j.x - pad < minX) minX = j.x - pad;
    if (j.x + pad > maxX) maxX = j.x + pad;
    if (j.z - pad < minZ) minZ = j.z - pad;
    if (j.z + pad > maxZ) maxZ = j.z + pad;
  }
  return {
    minX: Math.floor(minX),
    maxX: Math.ceil(maxX),
    minZ: Math.floor(minZ),
    maxZ: Math.ceil(maxZ),
  } as const;
}

export const PORTO_SUD_BOUNDS = computePortoSudBounds();

export const PORTO_SUD_LANDMARKS = {
  piazzaBorsellino: {
    name: 'Piazza Paolo Borsellino (Alcalà) · Porta del Porto',
    x: PT_PIAZZA_BORSELLINO[0],
    z: PT_PIAZZA_BORSELLINO[1],
  },
  faroBiscari: {
    name: 'Faro Sciara Biscari · La Playa',
    x: PT_FARO_BISCARI_BEACON[0],
    z: PT_FARO_BISCARI_BEACON[1],
  },
  tondicelloPlaia: {
    name: 'Tondicello della Plaia · Via Domenico Tempio',
    x: PT_TONDICELLO_PLAIA[0],
    z: PT_TONDICELLO_PLAIA[1],
  },
  nodoZiaLisaAcquicella: {
    name: 'Nodo Via Zia Lisa · Via Acquicella',
    x: PT_NODO_ZIA_LISA_ACQUICELLA[0],
    z: PT_NODO_ZIA_LISA_ACQUICELLA[1],
  },
  rotatoriaFontanarossa: {
    name: 'Rotatoria Aeroporto Fontanarossa',
    x: PT_ROTO_FONTANAROSSA[0],
    z: PT_ROTO_FONTANAROSSA[1],
  },
  aeroportoFontanarossa: {
    name: 'Aeroporto di Catania-Fontanarossa (CTA)',
    x: PT_AEROPORTO_TERMINAL[0],
    z: PT_AEROPORTO_TERMINAL[1],
  },
  librinoNitta: {
    name: 'Quartiere Librino · Viale Nitta',
    x: PT_NODO_LIBRINO_NITTA[0],
    z: PT_NODO_LIBRINO_NITTA[1],
  },
  plaiaSud: {
    name: 'Lungomare della Plaia · Viale Kennedy Sud',
    x: PT_PLAIA_SUD[0],
    z: PT_PLAIA_SUD[1],
  },
} as const;

function distSqPointToSegment(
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

/** True if point (x, z) lies on any Southern/Port Catania road ribbon or junction (+ optional margin). */
export function isPointInPortoSudRoad(x: number, z: number, extraMargin = 0): boolean {
  if (
    x < PORTO_SUD_BOUNDS.minX - extraMargin ||
    x > PORTO_SUD_BOUNDS.maxX + extraMargin ||
    z < PORTO_SUD_BOUNDS.minZ - extraMargin ||
    z > PORTO_SUD_BOUNDS.maxZ + extraMargin
  ) {
    return false;
  }

  for (let i = 0; i < PORTO_SUD_JUNCTIONS.length; i++) {
    const j = PORTO_SUD_JUNCTIONS[i];
    const r = j.radius + extraMargin;
    const dx = x - j.x;
    const dz = z - j.z;
    if (dx * dx + dz * dz <= r * r) {
      return true;
    }
  }

  for (let i = 0; i < PORTO_SUD_POLYLINES.length; i++) {
    const poly = PORTO_SUD_POLYLINES[i];
    const halfW = poly.width * 0.5 + extraMargin;
    const halfW2 = halfW * halfW;
    const pts = poly.points;
    for (let s = 0; s < pts.length - 1; s++) {
      if (distSqPointToSegment(x, z, pts[s][0], pts[s][1], pts[s + 1][0], pts[s + 1][1]) <= halfW2) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Exact surface elevation (Y) on Southern & Port Catania roads, roundabouts, and plazas.
 * Returns `null` outside roads/junctions so existing city blocks and coastal terrain remain untouched.
 */
export function portoSudGroundHeight(x: number, z: number, _sidewalk = 0.24): number | null {
  if (
    x < PORTO_SUD_BOUNDS.minX ||
    x > PORTO_SUD_BOUNDS.maxX ||
    z < PORTO_SUD_BOUNDS.minZ ||
    z > PORTO_SUD_BOUNDS.maxZ
  ) {
    return null;
  }

  for (let i = 0; i < PORTO_SUD_JUNCTIONS.length; i++) {
    const j = PORTO_SUD_JUNCTIONS[i];
    const dx = x - j.x;
    const dz = z - j.z;
    const d2 = dx * dx + dz * dz;
    if (j.islandRadius && d2 <= j.islandRadius * j.islandRadius) {
      return 0.26;
    }
    if (d2 <= j.radius * j.radius) {
      return j.kind === 'plaza' ? 0.08 : 0.066;
    }
  }

  if (isPointInPortoSudRoad(x, z, 0.25)) {
    return 0.066;
  }
  if (isPointInPortoSudRoad(x, z, 0.65)) {
    return Math.min(_sidewalk, 0.22);
  }
  return null;
}

/**
 * Toponymy for Southern & Port Catania road corridors and junctions.
 * Strictly returns `null` outside roads and junctions.
 */
export function portoSudLocationName(x: number, z: number): string | null {
  if (
    x < PORTO_SUD_BOUNDS.minX ||
    x > PORTO_SUD_BOUNDS.maxX ||
    z < PORTO_SUD_BOUNDS.minZ ||
    z > PORTO_SUD_BOUNDS.maxZ
  ) {
    return null;
  }

  let bestJunctionName: string | null = null;
  let bestJunctionDist = Infinity;
  for (let i = 0; i < PORTO_SUD_JUNCTIONS.length; i++) {
    const j = PORTO_SUD_JUNCTIONS[i];
    const d = Math.hypot(x - j.x, z - j.z);
    if (d <= j.radius + 4.0 && d < bestJunctionDist) {
      bestJunctionDist = d;
      bestJunctionName = j.name;
    }
  }
  if (bestJunctionName) return bestJunctionName;

  let bestRoadName: string | null = null;
  let bestClearance = Infinity;
  for (let i = 0; i < PORTO_SUD_POLYLINES.length; i++) {
    const poly = PORTO_SUD_POLYLINES[i];
    const halfW = poly.width * 0.5;
    const pts = poly.points;
    for (let s = 0; s < pts.length - 1; s++) {
      const d = Math.sqrt(
        distSqPointToSegment(x, z, pts[s][0], pts[s][1], pts[s + 1][0], pts[s + 1][1]),
      );
      const clearance = d - halfW;
      if (clearance <= 3.0 && clearance < bestClearance) {
        bestClearance = clearance;
        bestRoadName = poly.name;
      }
    }
  }
  return bestRoadName;
}
