import type { StreetPolyline } from '../streetPolylines';
import type { RoadJunctionSpec } from '../roadRibbonBuilder';
import type { MedianPostSpec } from '../circonvallazioneShared';
import { legacyWorldToGeoWorld } from '../geoProjection';
import { CATANIA_Z, etneaLocalToWorld } from '../duomoEtneaLayout';
import { CORSO_METRICS, corsoPoint } from '../corsoItaliaLayout';
import { coastXAtZ } from '../cataniaCoastline';
import {
  LUNGOMARE_STATIONS,
  sampleRoadXAtZ,
} from '../lungomare/lungomareLayout';
import { MONUMENT_ORIGINS } from '../monuments/monumentsLayout';

/**
 * Pure Three.js-free 1:1 Pure Geographic North geospatial layout for Eastern Catania,
 * Stazione Centrale, San Berillo, Teatro Massimo, Picanello, Guardia, & Ognina/Rotolo.
 */

function r1(v: number): number {
  return Math.round(v * 10) / 10;
}

function cp(s: number, u = 0): [number, number] {
  const pt = corsoPoint(s, u);
  return [r1(pt.x), r1(pt.z)];
}

function etneaPt(lx: number, lz: number): [number, number] {
  const pt = etneaLocalToWorld(lx, lz);
  return [r1(pt.x), r1(pt.z)];
}

/** Convert legacy OSM waypoint to 1:1 Pure North and guarantee it stays inland of the Ionian coast. */
function l2g(oldX: number, oldZ: number): [number, number] {
  const [wx, wz] = legacyWorldToGeoWorld(oldX, oldZ);
  const maxAllowedX = Math.min(sampleRoadXAtZ(wz), coastXAtZ(wz)) - 6.0;
  if (wx > maxAllowedX) {
    return [r1(maxAllowedX), wz];
  }
  return [wx, wz];
}

// Monument-anchored 1:1 plaza & corridor coordinates
const STAZ_X = MONUMENT_ORIGINS.stazioneCentrale.x;
const STAZ_Z = MONUMENT_ORIGINS.stazioneCentrale.z;
const PT_GIOVANNI_XXIII: [number, number] = [r1(STAZ_X - 13.9), r1(STAZ_Z - 31.3)];

const TEATRO_X = MONUMENT_ORIGINS.teatroMassimo.x;
const TEATRO_Z = MONUMENT_ORIGINS.teatroMassimo.z;
const PT_PIAZZA_BELLINI: [number, number] = [r1(TEATRO_X), r1(TEATRO_Z + 34.0)];
const PT_TEATRO_E: [number, number] = [r1(TEATRO_X + 36.0), r1(TEATRO_Z + 34.0)];
const PT_TEATRO_E_N: [number, number] = [r1(TEATRO_X + 36.0), r1(TEATRO_Z - 38.0)];
const PT_TEATRO_W: [number, number] = [r1(TEATRO_X - 36.0), r1(TEATRO_Z + 34.0)];
const PT_TEATRO_W_N: [number, number] = [r1(TEATRO_X - 36.0), r1(TEATRO_Z - 34.0)];

const CIM_X = MONUMENT_ORIGINS.leCiminiere.x;
const CIM_Z = MONUMENT_ORIGINS.leCiminiere.z;
const PT_CIMINIERE_W_S: [number, number] = [r1(CIM_X - 68.0), r1(CIM_Z + 44.0)];
const PT_CIMINIERE_W_N: [number, number] = [r1(CIM_X - 68.0), r1(CIM_Z - 48.0)];

const PT_REPUBBLICA = l2g(282.0, -372.0);
const PT_JOLANDA = l2g(514.0, -506.0);
const PT_GALATEA = l2g(744.4, -485.7);
const PT_CORSICA = l2g(639.2, -722.8);
const PT_GUARDIA = l2g(848.6, -756.6);
const PT_PICANELLO = l2g(660.0, -1064.0);

// 1:1 Lungomare coastal junctions along real curved OSM coastal coordinates
const PT_EUROPA_VIALE_AFRICA = cp(CORSO_METRICS.europaS - 36, 16);
const PT_EUROPA_DE_GASPERI: [number, number] = [1731.4, -1854.2];
const PT_NETTUNO_INLAND: [number, number] = [2328.1, -2456.2];
const PT_OGNINA_ULISSE: [number, number] = [2209.1, -3086.1];
const PT_OGNINA_MANCINI: [number, number] = [
  LUNGOMARE_STATIONS.porticcioloOgnina.manciniX,
  LUNGOMARE_STATIONS.porticcioloOgnina.manciniZ,
];
const PT_SCOGLIERA_NORD: [number, number] = [2406.6, -3415.5];

// Corso Italia 1:1 cross-street station positions
const S_TRENTO = CORSO_METRICS.trentoS; // 670
const S_VERGA = CORSO_METRICS.vergaS;   // 1075
const S_LIBERTA = 1320.0;
const S_VENETO = 1560.0;
const S_MESSINA = 1810.0;

export const EST_PICANELLO_JUNCTIONS: readonly RoadJunctionSpec[] = [
  {
    id: 'piazza_giovanni_xxiii',
    name: 'Piazza Giovanni XXIII · Stazione Centrale',
    x: PT_GIOVANNI_XXIII[0],
    z: PT_GIOVANNI_XXIII[1],
    radius: 19.0,
    kind: 'plaza',
  },
  {
    id: 'piazza_vincenzo_bellini',
    name: 'Piazza Vincenzo Bellini · Teatro Massimo',
    x: PT_PIAZZA_BELLINI[0],
    z: PT_PIAZZA_BELLINI[1],
    radius: 15.0,
    kind: 'plaza',
  },
  {
    id: 'piazza_repubblica',
    name: 'Piazza della Repubblica · San Berillo',
    x: PT_REPUBBLICA[0],
    z: PT_REPUBBLICA[1],
    radius: 16.0,
    kind: 'plaza',
  },
  {
    id: 'piazza_jolanda',
    name: 'Piazza Jolanda',
    x: PT_JOLANDA[0],
    z: PT_JOLANDA[1],
    radius: 15.0,
    kind: 'plaza',
  },
  {
    id: 'piazza_galatea',
    name: 'Piazza Galatea · Metro Galatea',
    x: PT_GALATEA[0],
    z: PT_GALATEA[1],
    radius: 15.0,
    kind: 'roundabout',
    islandRadius: 5.5,
  },
  {
    id: 'piazza_corsica',
    name: 'Piazza Corsica',
    x: PT_CORSICA[0],
    z: PT_CORSICA[1],
    radius: 15.0,
    kind: 'plaza',
  },
  {
    id: 'rotatoria_ognina_ulisse',
    name: 'Rotatoria Ognina · Viale Ulisse',
    x: PT_OGNINA_ULISSE[0],
    z: PT_OGNINA_ULISSE[1],
    radius: 15.0,
    kind: 'roundabout',
    islandRadius: 5.8,
  },
] as const;

export const EST_PICANELLO_POLYLINES: readonly StreetPolyline[] = [
  // 1. Corso Sicilia (east of stesicoroLayout lx=100 -> Piazza della Repubblica)
  {
    id: 'est_corso_sicilia',
    name: 'Corso Sicilia',
    width: 10.2,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      etneaPt(100.0, CATANIA_Z.piazzaStesicoro),
      l2g(225.3, -400.0),
      PT_REPUBBLICA,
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
      PT_REPUBBLICA,
      l2g(316.0, -334.0),
      l2g(351.1, -285.6),
      l2g(422.0, -274.0),
      l2g(486.5, -260.4),
      PT_GIOVANNI_XXIII,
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
      l2g(360.0, -115.0),
      l2g(392.0, -148.0),
      l2g(452.0, -194.0),
      l2g(508.0, -238.0),
      PT_GIOVANNI_XXIII,
    ],
  },
  // 4. Viale Africa (Stazione Centrale -> west flank of Le Ciminiere -> Piazza Galatea -> Piazza Europa)
  {
    id: 'est_viale_africa',
    name: 'Viale Africa',
    width: 10.4,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      PT_GIOVANNI_XXIII,
      PT_CIMINIERE_W_S,
      PT_CIMINIERE_W_N,
      PT_GALATEA,
      l2g(815.0, -518.0),
      PT_EUROPA_VIALE_AFRICA,
    ],
  },
  // 5. Viale della Libertà (Corso Martiri -> Piazza Jolanda -> Corso Italia)
  {
    id: 'est_viale_della_liberta',
    name: 'Viale della Libertà',
    width: 9.0,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      l2g(486.5, -260.4),
      l2g(496.0, -340.0),
      l2g(506.0, -425.0),
      PT_JOLANDA,
      cp(S_LIBERTA, 17.6),
    ],
  },
  // 6. Via Francesco Crispi (Porto -> Corso Martiri -> Piazza Giovanni Verga)
  {
    id: 'est_via_francesco_crispi',
    name: 'Via Francesco Crispi',
    width: 7.6,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      l2g(335.0, -35.0),
      l2g(343.0, -175.2),
      l2g(351.1, -285.6),
      l2g(360.5, -423.0),
      l2g(370.7, -532.0),
      cp(S_VERGA, 44.0),
    ],
  },
  // 7. Via Monsignor Ventimiglia (Porto -> East flank of Teatro Massimo -> Piazza della Repubblica -> Piazza Trento)
  {
    id: 'est_via_monsignor_ventimiglia',
    name: 'Via Monsignor Ventimiglia',
    width: 7.0,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      l2g(268.0, 22.0),
      PT_TEATRO_E,
      PT_TEATRO_E_N,
      PT_REPUBBLICA,
      l2g(298.0, -475.0),
      l2g(308.0, -542.0),
      l2g(275.0, -575.0),
      cp(S_TRENTO, 34.0),
    ],
  },
  // 8. Via Umberto I / Viale Ionio (Via Etnea / Villa Bellini -> Piazza Jolanda -> Piazza Galatea)
  {
    id: 'est_via_umberto_viale_ionio',
    name: 'Via Umberto I / Viale Ionio',
    width: 8.2,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      etneaPt(100.0, CATANIA_Z.viaPaciniUmberto),
      l2g(170.0, -568.0),
      l2g(248.0, -553.0),
      l2g(308.0, -542.0),
      l2g(370.7, -532.0),
      PT_JOLANDA,
      l2g(645.0, -496.0),
      PT_GALATEA,
    ],
  },
  // 9. Viale Vittorio Veneto Sud (Viale Ionio -> Corso Italia / Metro Italia south edge)
  {
    id: 'est_viale_vittorio_veneto_sud',
    name: 'Viale Vittorio Veneto',
    width: 8.4,
    roadClass: 'bus-corridor',
    major: false,
    customRender: true,
    points: [
      l2g(645.0, -496.0),
      cp(S_VENETO, 17.6),
    ],
  },
  // 10. Viale Vittorio Veneto (Corso Italia north -> Piazza Corsica -> Viale Ulisse)
  {
    id: 'est_viale_vittorio_veneto',
    name: 'Viale Vittorio Veneto',
    width: 8.8,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      cp(S_VENETO, -17.6),
      PT_CORSICA,
      l2g(628.0, -762.0),
      l2g(612.0, -805.0),
      l2g(604.0, -925.0),
      l2g(582.0, -1080.0),
      l2g(564.0, -1245.0),
    ],
  },
  // 11. Corso delle Province / Via Gabriele D'Annunzio (Piazza Verga north -> Piazza Corsica -> Guardia)
  {
    id: 'est_corso_province_dannunzio',
    name: "Corso delle Province / Via Gabriele D'Annunzio",
    width: 7.8,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      cp(S_VERGA, -44.0),
      l2g(525.0, -695.0),
      PT_CORSICA,
      l2g(765.0, -745.0),
      PT_GUARDIA,
    ],
  },
  // 12. Viale della Libertà Nord link
  {
    id: 'est_viale_liberta_nord',
    name: 'Viale della Libertà · Corso delle Province',
    width: 8.0,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      cp(S_LIBERTA, -17.6),
      l2g(525.0, -695.0),
    ],
  },
  // 13. Via Messina Sud (Piazza Galatea -> Corso Italia south edge)
  {
    id: 'est_via_messina_sud',
    name: 'Via Messina Sud · Piazza Galatea',
    width: 8.0,
    roadClass: 'bus-corridor',
    major: false,
    customRender: true,
    points: [
      PT_GALATEA,
      l2g(758.0, -518.0),
      cp(S_MESSINA, 17.6),
    ],
  },
  // 14. Via Messina (Corso Italia north -> Guardia -> Picanello -> Ognina -> Scogliera Nord)
  {
    id: 'est_via_messina',
    name: 'Via Messina',
    width: 8.6,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      cp(S_MESSINA, -17.6),
      l2g(808.0, -668.0),
      PT_GUARDIA,
      [1619.6, -1928.9],
      [1748.4, -2084.1],
      [1855.7, -2235.5],
      [1953.5, -2329.3],
      [2085.9, -2468.1],
      [2139.8, -2685.9],
      [2190.3, -2980.0],
      PT_OGNINA_ULISSE,
      [2196.8, -3227.8],
      [2226.1, -3327.1],
      PT_SCOGLIERA_NORD,
    ],
  },
  // 15. Viale Alcide De Gasperi (Piazza Europa -> Li Cuti -> Piazza Nettuno -> Rotolo)
  {
    id: 'est_viale_alcide_de_gasperi',
    name: 'Viale Alcide De Gasperi',
    width: 9.0,
    roadClass: 'bus-corridor',
    major: true,
    customRender: true,
    points: [
      [1680.9, -1684.6],
      [1707.6, -1752.6],
      PT_EUROPA_DE_GASPERI,
      [1807.8, -1954.7],
      [1992.0, -2071.2],
      [2092.2, -2107.6],
      [2154.2, -2141.5],
      [2212.5, -2189.5],
      [2263.0, -2232.3],
      [2298.0, -2307.3],
      [2310.3, -2376.3],
      PT_NETTUNO_INLAND,
      [2318.0, -2586.4],
      [2265.3, -2710.7],
      [2230.9, -2744.3],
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
      l2g(365.7, -1287.3),
      l2g(404.0, -1245.0),
      l2g(564.0, -1245.0),
      l2g(660.0, -1272.0),
      l2g(745.0, -1318.0),
      l2g(815.0, -1342.0),
      [1873.1, -3249.1],
      [2014.6, -3242.8],
      [2183.5, -3320.7],
      PT_OGNINA_ULISSE,
      PT_OGNINA_MANCINI,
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
      PT_GUARDIA,
      l2g(782.9, -869.8),
      l2g(735.1, -945.5),
      PT_PICANELLO,
      l2g(582.6, -1187.4),
      l2g(564.0, -1245.0),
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
      l2g(628.0, -762.0),
      l2g(684.7, -759.9),
      l2g(747.2, -758.8),
      PT_GUARDIA,
    ],
  },
  // 19. Via Cavaliere
  {
    id: 'est_via_cavaliere',
    name: 'Via Cavaliere',
    width: 6.6,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      l2g(612.0, -805.0),
      l2g(686.9, -917.9),
      l2g(735.1, -945.5),
      l2g(836.0, -953.5),
      [1953.5, -2329.3],
    ],
  },
  // 20. Via Principe Nicola (Via Giacomo Leopardi -> Piazza Guardia -> Via Messina)
  {
    id: 'est_via_principe_nicola',
    name: 'Via Principe Nicola',
    width: 6.8,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      l2g(747.2, -758.8),
      l2g(763.8, -764.0),
      l2g(822.4, -801.3),
      [1922.7, -2429.9],
      [1991.2, -2497.3],
    ],
  },
  // 21. Via Re Martino
  {
    id: 'est_via_re_martino',
    name: 'Via Re Martino',
    width: 6.6,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      l2g(782.9, -869.8),
      l2g(836.0, -953.5),
      [2139.8, -2685.9],
    ],
  },
  // 22. Via Timoleone
  {
    id: 'est_via_timoleone',
    name: 'Via Timoleone',
    width: 6.8,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      l2g(745.0, -1318.0),
      l2g(776.8, -1152.8),
      l2g(836.0, -1060.0),
      l2g(836.0, -953.5),
      [2165.6, -2843.1],
    ],
  },
  // 23. Via Teatro Massimo (Via Vittorio Emanuele Est -> Piazza Vincenzo Bellini -> Via Monsignor Ventimiglia)
  {
    id: 'est_via_teatro_massimo',
    name: 'Via Teatro Massimo · Piazza Vincenzo Bellini',
    width: 6.8,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      etneaPt(100.0, -63.0),
      PT_TEATRO_W,
      PT_PIAZZA_BELLINI,
      PT_TEATRO_E,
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
      etneaPt(100.0, CATANIA_Z.quattroCanti),
      PT_TEATRO_W_N,
      PT_TEATRO_W,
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
      PT_TEATRO_W,
      [r1(TEATRO_X - 36.0), r1(TEATRO_Z + 120.0)],
      l2g(268.0, 22.0),
    ],
  },
  // 26. Via Archimede
  {
    id: 'est_via_archimede',
    name: 'Via Archimede',
    width: 7.4,
    roadClass: 'center',
    major: true,
    customRender: true,
    points: [
      l2g(351.1, -285.6),
      l2g(428.0, -356.0),
      l2g(506.0, -425.0),
      l2g(576.0, -460.0),
      l2g(645.0, -496.0),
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
      l2g(496.0, -340.0),
      PT_CIMINIERE_W_S,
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
      l2g(343.0, -175.2),
      l2g(432.0, -186.0),
      l2g(508.0, -238.0),
    ],
  },
  // 29. Via Picanello / Via del Rotolo
  {
    id: 'est_via_picanello_trasversa',
    name: 'Via Picanello · Via del Rotolo',
    width: 6.6,
    roadClass: 'center',
    major: false,
    customRender: true,
    points: [
      l2g(582.0, -1080.0),
      PT_PICANELLO,
      l2g(748.0, -1062.0),
      l2g(836.0, -1060.0),
      [2165.6, -2843.1],
    ],
  },
] as const;

function computeEstPicanelloBounds() {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const poly of EST_PICANELLO_POLYLINES) {
    const pad = poly.width * 0.5 + 12;
    for (const [x, z] of poly.points) {
      if (x - pad < minX) minX = x - pad;
      if (x + pad > maxX) maxX = x + pad;
      if (z - pad < minZ) minZ = z - pad;
      if (z + pad > maxZ) maxZ = z + pad;
    }
  }
  for (const j of EST_PICANELLO_JUNCTIONS) {
    const pad = j.radius + 12;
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

export const EST_PICANELLO_BOUNDS = computeEstPicanelloBounds();

export const EST_PICANELLO_LANDMARKS: readonly { name: string; x: number; z: number }[] = [
  { name: 'Piazza Giovanni XXIII · Stazione Centrale', x: PT_GIOVANNI_XXIII[0], z: PT_GIOVANNI_XXIII[1] },
  { name: 'Piazza Vincenzo Bellini · Teatro Massimo', x: PT_PIAZZA_BELLINI[0], z: PT_PIAZZA_BELLINI[1] },
  { name: 'Piazza della Repubblica · San Berillo', x: PT_REPUBBLICA[0], z: PT_REPUBBLICA[1] },
  { name: 'Piazza Jolanda', x: PT_JOLANDA[0], z: PT_JOLANDA[1] },
  { name: 'Piazza Galatea · Metro Galatea', x: PT_GALATEA[0], z: PT_GALATEA[1] },
  { name: 'Piazza Corsica', x: PT_CORSICA[0], z: PT_CORSICA[1] },
  { name: 'Guardia · Via Giacomo Leopardi / Via Messina', x: PT_GUARDIA[0], z: PT_GUARDIA[1] },
  { name: 'Picanello · Via Duca degli Abruzzi', x: PT_PICANELLO[0], z: PT_PICANELLO[1] },
  { name: 'Rotatoria Ognina · Viale Ulisse', x: PT_OGNINA_ULISSE[0], z: PT_OGNINA_ULISSE[1] },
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

export function estPicanelloLocationName(x: number, z: number): string | null {
  for (const [px, pz] of ULISSE_MEDIAN_POSTS) {
    if (Math.hypot(x - px, z - pz) <= 24.0) {
      return 'Viale Ulisse · Circonvallazione Est';
    }
  }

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

export const ULISSE_MEDIAN_POSTS: readonly MedianPostSpec[] = [
  [1113.0, -3201.6, 2.81],
  [1133.5, -3225.1, 2.31],
  [1162.0, -3247.4, 2.2],
  [1183.8, -3262.8, 2.14],
  [1223.8, -3284.6, 2.0],
  [1507.4, -3308.5, -1.7],
  [1475.8, -3312.6, -1.7],
  [1444.1, -3316.7, -1.7],
  [1412.5, -3320.8, -1.7],
  [1383.0, -3322.5, -1.59],
  [1360.9, -3321.4, -1.52],
  [1532.2, -3305.3, 1.44],
  [1561.6, -3301.5, 1.44],
  [1591.1, -3297.7, 1.44],
  [1631.4, -3292.5, 1.44],
  [1670.5, -3287.4, 1.44],
  [1697.8, -3283.8, 1.44],
  [1733.0, -3279.1, 1.37],
  [1755.4, -3276.0, 1.45],
  [1788.0, -3272.6, 1.45],
  [1258.5, -3297.5, -1.2],
  [1819.7, -3269.6, 1.45],
  [1850.3, -3266.1, 1.38],
  [2000.0, -3246.9, 1.76],
  [2093.6, -3263.8, -1.13],
  [2070.0, -3259.0, -1.27],
] as const;
