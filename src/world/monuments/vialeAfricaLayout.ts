import { pointInPolygon2D } from '../orientedFrame';

/**
 * Pure Three.js-free 1:1 OSM spatial layout for Catania's Eastern Coastal Transit &
 * Industrial-Archaeology Corridor:
 *  - Piazza Papa Giovanni XXIII roundabout & Fontana del Ratto di Proserpina
 *  - Metro Catania Giovanni XXIII landscaped entrance plaza
 *  - Stazione Catania Centrale (1:1 neoclassical Fabbricato Viaggiatori, curved canopies & 6-track rail fan)
 *  - Centro Culturale e Fieristico Le Ciminiere (true ~255 m × 175 m 1:1 footprint:
 *    Padiglione F1, Museo dello Sbarco 1943, historic sulfur-refinery halls, Mostra Carte Geografiche,
 *    Arena/Gradinata, curved dark Teatro/Auditorium dome, Zō Centro Culture Contemporanee, 7 chimneys)
 *  - Viale Africa (SS114) full dual-carriageway boulevard (~1.05 km) from Piazza Papa Giovanni XXIII
 *    through Piazza Galatea up to Piazza Europa & Deposito Locomotive FS.
 *
 * All world coordinates are derived directly from Catania's real 1:1 OSM database (`latLonToWorld`).
 */

export type Pt2D = readonly [number, number];

// =============================================================================
// 1. EXACT 1:1 WORLD POLYGONS (ZERO OVERLAPS, ZERO ROAD BLOCKAGE)
// =============================================================================

/**
 * Stazione Catania Centrale (1:1): Fabbricato Viaggiatori (`way 70971004`) +
 * curved platform canopies (`1018837406`, `1018824991`, `1018827803`) + coastal rail yard apron.
 * Strictly south of Le Ciminiere (`z >= -652`) and east of Piazza Giovanni XXIII roundabout.
 */
export const STAZIONE_CENTRALE_POLYGON: readonly Pt2D[] = [
  [1074.0, -455.0],
  [1168.0, -445.0],
  [1295.0, -525.0],
  [1432.0, -636.0],
  [1404.0, -650.0],
  [1318.0, -618.0],
  [1215.0, -558.0],
  [1146.0, -536.0],
  [1086.0, -486.0],
];

/**
 * Piazza Papa Giovanni XXIII open circular roundabout & station forecourt plaza
 * (ground surface only — `roadMaskMode: 'passable'` keeps Via Sei Aprile, Corso Martiri,
 * and Viale Africa carriageways 100% open and drivable).
 */
export const PIAZZA_GIOVANNI_XXIII_POLYGON: readonly Pt2D[] = [
  [1028.0, -552.0],
  [1044.0, -522.0],
  [1078.0, -514.0],
  [1112.0, -536.0],
  [1126.0, -570.0],
  [1104.0, -604.0],
  [1066.0, -614.0],
  [1034.0, -598.0],
];

/**
 * Metro Catania Giovanni XXIII landscaped triangular plaza immediately north of the roundabout
 * along the western edge of Viale Africa (`403380524`, `553657534`, `553856729`).
 */
export const METRO_GIOVANNI_XXIII_POLYGON: readonly Pt2D[] = [
  [1036.0, -636.0],
  [1092.0, -619.0],
  [1116.0, -630.0],
  [1102.0, -648.0],
  [1040.0, -648.0],
];

/**
 * Centro Culturale e Fieristico Le Ciminiere (TRUE 1:1 real OSM perimeter — ~255 m × 175 m):
 * Encloses Padiglione Fieristico F1 (`57708208`), Museo dello Sbarco 1943 (`57708205`, `1490523289`,
 * `1490533865`), historic sulfur-refinery pavilions (`57708217`, `57708216`, `57708210`, `57708212`,
 * `57708214`, `57708213`), Teatro/Auditorium dome (`57708206` + `1018520521`), and Zō Centro Culture
 * Contemporanee (`34314619` + chimney `1391110870`).
 * Strictly east of Viale Africa's northbound carriageway and north of Stazione Centrale (`z <= -672`).
 */
export const LE_CIMINIERE_POLYGON: readonly Pt2D[] = [
  [1216.0, -724.0],
  [1246.0, -686.0],
  [1318.0, -672.0],
  [1366.0, -692.0],
  [1438.0, -756.0],
  [1462.0, -824.0],
  [1442.0, -876.0],
  [1370.0, -900.0],
  [1342.0, -866.0],
  [1304.0, -810.0],
  [1258.0, -764.0],
];

// =============================================================================
// 2. EXACT 1:1 LANDMARK ANCHORS & SUB-STRUCTURES
// =============================================================================

export const PIAZZA_GIOVANNI_XXIII_CENTER = { x: 1068.0, z: -574.0, radius: 33.0 } as const;

/**
 * Fontana del Ratto di Proserpina (Giulio Moschetti, 1904) in its true 1:1 real-world location:
 * nestled inside the wide NE heart of the triangular Giardino di Proserpina park between
 * Via VI Aprile (SS114), the Stazione approach link, and Passeggiata alla Marina.
 */
export const PROSERPINA_FOUNTAIN_CENTER = { x: 1052.0, z: -488.0, outerRadius: 7.4 } as const;

/** Iconic blooming pink Chorisia speciosa (silk-floss tree) immediately NE of Fontana di Proserpina. */
export const PROSERPINA_CHORISIA_POS: Pt2D = [1062.0, -495.5];

/** Chiosco International (OSM way 57708193) at the NW edge of the Stazione Centrale NE car park. */
export const CHIOSCO_STAZIONE_CENTER = { x: 1128.5, z: -568.0 } as const;

/**
 * Compact lava-curbed triangular traffic island with yucca/palm bushes & white chevron markings
 * at the Via VI Aprile / Stazione Centrale / Piazza Papa Giovanni XXIII junction (Street View 1:1).
 */
export const STAZIONE_TRIANGULAR_ISLAND_POLYGON: readonly Pt2D[] = [
  [1046.5, -510.8],
  [1061.5, -514.8],
  [1056.0, -520.5],
];

/**
 * Exact 1:1 AMTS station-front bus terminal lanes (directly over the 3 real OSM parallel service lanes
 * fronting Catania Centrale) and the 2 narrow raised basalt passenger boarding islands between them.
 */
export const STAZIONE_AMTS_BUS_LANES: readonly {
  id: string;
  start: Pt2D;
  end: Pt2D;
}[] = [
  { id: 'amts_lane_1_se', start: [1090.5, -505.7], end: [1129.1, -530.1] },
  { id: 'amts_lane_2_mid', start: [1086.4, -512.5], end: [1124.8, -536.7] },
  { id: 'amts_lane_3_nw', start: [1082.5, -518.9], end: [1120.7, -543.0] },
];

export const STAZIONE_AMTS_BOARDING_ISLANDS: readonly {
  id: string;
  start: Pt2D;
  end: Pt2D;
  width: number;
}[] = [
  { id: 'amts_island_1', start: [1091.5, -511.0], end: [1124.0, -531.6], width: 2.15 },
  { id: 'amts_island_2', start: [1087.5, -517.6], end: [1120.0, -538.1], width: 2.15 },
];

/**
 * Large angled car parking lot on the NE forecourt of Stazione Catania Centrale
 * (between Chiosco International, the NE station wing, and the historic railway office buildings).
 */
export const STAZIONE_NE_PARKING_POLYGON: readonly Pt2D[] = [
  [1133.5, -552.0],
  [1143.5, -538.0],
  [1169.5, -553.0],
  [1157.5, -568.5],
];

/** Metro Catania Giovanni XXIII entrance & wave canopy on the north landscaped plaza. */
export const METRO_GIOVANNI_XXIII_CENTER = { x: 1084.5, z: -632.0, yaw: 0.42 } as const;

/** Exact OSM Fabbricato Viaggiatori (way 70971004) core rectangle in world space. */
export const STAZIONE_TERMINAL_SPEC = {
  cx: 1141.5,
  cz: -506.0,
  /** Along-facade length (SW -> NE, parallel to tracks) */
  length: 116.0,
  /** Depth (NW plaza -> SE platform 1) */
  depth: 17.5,
  /** Azimuth matching way 70971004 ([1089.3,-479.4] -> [1194.7,-532.1], ~0.565 rad) */
  yaw: 0.565,
} as const;

/** Iconic curved dark-metallic Teatro / Auditorium Le Ciminiere dome (OSM way 1018520521). */
export const TEATRO_CIMINIERE_DOME = {
  cx: 1431.5,
  cz: -825.0,
  rx: 22.8,
  rz: 21.8,
  baseY: 5.5,
  domeHeight: 14.5,
  yaw: 0.22,
} as const;

/** Zō Centro Culture Contemporanee (OSM way 34314619) at the north end of Le Ciminiere. */
export const ZO_CULTURE_CENTER = {
  cx: 1393.5,
  cz: -878.0,
  length: 51.0,
  depth: 21.0,
  height: 9.8,
  yaw: 0.285,
  jacarandaPos: [1361.5, -879.5] as Pt2D,
} as const;

/** Museo dello Sbarco in Sicilia 1943 (OSM ways 57708205, 1490523289, 1490533865). */
export const MUSEO_SBARCO_CENTER = {
  cx: 1388.0,
  cz: -746.0,
} as const;

/** Piazza Galatea / Viale Jonio roundabout along Viale Africa (OSM way 402302329). */
export const PIAZZA_GALATEA_ROUNDABOUT = {
  cx: 1455.4,
  cz: -1293.7,
  rx: 24.0,
  rz: 20.0,
} as const;

export interface CiminiereHallSpec {
  id: string;
  label: string;
  polygon: readonly Pt2D[];
  wallHeight: number;
  roofStyle: 'terracotta_gable' | 'flat_modern' | 'foyer_flat' | 'zo_solar_gable';
  wallMaterial: 'lava' | 'brick' | 'modern_cream' | 'sbarco_dark' | 'foyer_dark';
  ridgeAngle?: number;
}

/**
 * Every real 1:1 building footprint inside Le Ciminiere extracted directly from Catania OSM,
 * simplified cleanly for crisp architectural masonry, pitched Sicilian terracotta roofs,
 * industrial arched windows, and colliders.
 */
export const CIMINIERE_HALLS: readonly CiminiereHallSpec[] = [
  {
    id: 'padiglione_f1',
    label: 'Padiglione Fieristico F1',
    polygon: [
      [1222.5, -726.0],
      [1239.0, -714.0],
      [1311.5, -678.5],
      [1342.5, -692.0],
      [1344.5, -706.5],
      [1336.5, -730.0],
      [1282.5, -746.0],
      [1240.5, -755.5],
    ],
    wallHeight: 13.8,
    roofStyle: 'flat_modern',
    wallMaterial: 'modern_cream',
  },
  {
    id: 'museo_sbarco_main',
    label: 'Museo dello Sbarco in Sicilia 1943',
    polygon: [
      [1361.9, -699.9],
      [1405.2, -734.8],
      [1411.5, -742.5],
      [1393.5, -764.9],
      [1342.5, -723.8],
    ],
    wallHeight: 10.8,
    roofStyle: 'terracotta_gable',
    wallMaterial: 'sbarco_dark',
    ridgeAngle: 0.68,
  },
  {
    id: 'museo_sbarco_east',
    label: 'Museo dello Sbarco · Ala Nord-Est',
    polygon: [
      [1411.0, -742.7],
      [1424.0, -752.8],
      [1430.8, -766.7],
      [1416.9, -783.9],
      [1393.5, -764.9],
    ],
    wallHeight: 9.6,
    roofStyle: 'terracotta_gable',
    wallMaterial: 'sbarco_dark',
    ridgeAngle: 0.68,
  },
  {
    id: 'etna_comics_hall',
    label: 'Padiglione Storico Raffineria Sud (Etna Comics)',
    polygon: [
      [1301.5, -748.5],
      [1327.8, -742.2],
      [1335.0, -753.3],
      [1363.8, -775.1],
      [1356.5, -784.6],
      [1334.2, -787.0],
      [1311.2, -782.0],
      [1308.3, -776.1],
    ],
    wallHeight: 10.2,
    roofStyle: 'terracotta_gable',
    wallMaterial: 'lava',
    ridgeAngle: 0.52,
  },
  {
    id: 'raffineria_ingresso_ovest',
    label: 'Padiglione Ingresso Viale Africa',
    polygon: [
      [1285.9, -752.3],
      [1301.5, -748.5],
      [1308.3, -776.1],
      [1292.5, -777.0],
    ],
    wallHeight: 9.2,
    roofStyle: 'terracotta_gable',
    wallMaterial: 'brick',
    ridgeAngle: 1.38,
  },
  {
    id: 'raffineria_corte_est',
    label: 'Padiglione Corte Interna',
    polygon: [
      [1356.8, -742.6],
      [1378.4, -759.7],
      [1368.8, -771.8],
      [1347.1, -754.7],
    ],
    wallHeight: 9.4,
    roofStyle: 'terracotta_gable',
    wallMaterial: 'brick',
    ridgeAngle: 0.66,
  },
  {
    id: 'mostra_carte_geografiche',
    label: 'Mostra Carte Geografiche Antiche della Sicilia (Collezione La Gumina)',
    polygon: [
      [1341.6, -791.2],
      [1357.1, -789.5],
      [1379.3, -761.1],
      [1387.5, -767.4],
      [1360.9, -801.6],
      [1342.9, -803.6],
    ],
    wallHeight: 9.8,
    roofStyle: 'terracotta_gable',
    wallMaterial: 'lava',
    ridgeAngle: -0.92,
  },
  {
    id: 'raffineria_centrale_1',
    label: 'Padiglione Raffineria Ovest I',
    polygon: [
      [1310.4, -793.4],
      [1334.9, -790.6],
      [1336.7, -806.0],
      [1312.2, -808.8],
    ],
    wallHeight: 9.6,
    roofStyle: 'terracotta_gable',
    wallMaterial: 'lava',
    ridgeAngle: 0.11,
  },
  {
    id: 'raffineria_centrale_2',
    label: 'Padiglione Raffineria Ovest II',
    polygon: [
      [1322.4, -814.9],
      [1348.0, -811.0],
      [1353.1, -843.2],
      [1336.3, -846.1],
      [1328.7, -824.6],
      [1324.2, -825.4],
    ],
    wallHeight: 10.6,
    roofStyle: 'terracotta_gable',
    wallMaterial: 'lava',
    ridgeAngle: 1.42,
  },
  {
    id: 'raffineria_centrale_3',
    label: 'Padiglione Raffineria Nord-Ovest',
    polygon: [
      [1348.5, -850.0],
      [1379.0, -843.7],
      [1383.6, -865.8],
      [1355.1, -870.4],
    ],
    wallHeight: 10.2,
    roofStyle: 'terracotta_gable',
    wallMaterial: 'brick',
    ridgeAngle: 0.2,
  },
  {
    id: 'auditorium_foyer',
    label: 'Foyer Auditorium & Teatro Le Ciminiere',
    polygon: [
      [1359.2, -812.4],
      [1422.8, -793.2],
      [1426.8, -846.9],
      [1421.6, -850.8],
      [1396.9, -855.8],
      [1392.8, -835.8],
      [1370.8, -840.0],
    ],
    wallHeight: 10.5,
    roofStyle: 'foyer_flat',
    wallMaterial: 'foyer_dark',
  },
  {
    id: 'zo_centro_culture',
    label: 'Zō Centro Culture Contemporanee',
    polygon: [
      [1366.1, -874.7],
      [1412.4, -861.3],
      [1419.9, -880.6],
      [1372.0, -894.5],
    ],
    wallHeight: 9.8,
    roofStyle: 'zo_solar_gable',
    wallMaterial: 'sbarco_dark',
    ridgeAngle: 0.285,
  },
];

export interface SmokestackSpec {
  id: string;
  x: number;
  z: number;
  height: number;
  baseWidth: number;
  baseHeight: number;
  flueYaw: number;
}

/**
 * 7 authentic tall tapered red kiln-brick & lava-stone historic smokestacks ("Le Ciminiere"),
 * including the exact OSM mapped chimney (`way 1391110870` at `[1428.8, -864.3]`) and all
 * historic sulfur-refinery chimneys rising from the roofs & courtyards visible in aerial imagery.
 */
export const CIMINIERE_CHIMNEYS: readonly SmokestackSpec[] = [
  { id: 'ciminiera_zo_east', x: 1428.8, z: -864.3, height: 35.0, baseWidth: 4.4, baseHeight: 4.8, flueYaw: 0.3 },
  { id: 'ciminiera_zo_roof', x: 1404.5, z: -883.5, height: 31.5, baseWidth: 3.8, baseHeight: 4.5, flueYaw: 0.28 },
  { id: 'ciminiera_nord_ovest', x: 1368.0, z: -855.5, height: 37.0, baseWidth: 4.4, baseHeight: 5.0, flueYaw: 0.2 },
  { id: 'ciminiera_centrale', x: 1344.0, z: -826.5, height: 39.5, baseWidth: 4.8, baseHeight: 5.2, flueYaw: 0.58 },
  { id: 'ciminiera_foyer', x: 1396.5, z: -838.5, height: 34.0, baseWidth: 4.2, baseHeight: 4.8, flueYaw: 0.22 },
  { id: 'ciminiera_arena', x: 1375.5, z: -772.5, height: 36.0, baseWidth: 4.5, baseHeight: 5.0, flueYaw: 0.65 },
  { id: 'ciminiera_sbarco_sud', x: 1344.5, z: -749.0, height: 31.0, baseWidth: 4.1, baseHeight: 4.6, flueYaw: 0.55 },
];

/** Open-air stepped amphitheater / grandstand inside Le Ciminiere courtyard (OSM way 1490523290). */
export const CIMINIERE_ARENA_CENTER = { x: 1394.0, z: -777.0, yaw: 0.65 } as const;

// =============================================================================
// 3. COASTAL RAILWAY CORRIDOR (STAZIONE CENTRALE -> LE CIMINIERE -> DEPOSITO FS)
// =============================================================================

/**
 * 3 sweeping curved Stazione Centrale platform canopies derived from OSM ways
 * `1018837406`, `1018824991`, `1018827803` (~240–280 m long).
 */
export const STAZIONE_CANOPY_SPINES: readonly {
  id: string;
  width: number;
  height: number;
  points: readonly Pt2D[];
}[] = [
  {
    id: 'canopy_binario_1',
    width: 6.4,
    height: 6.6,
    points: [
      [1082.0, -457.0],
      [1138.0, -493.0],
      [1202.0, -534.0],
      [1262.0, -571.0],
      [1318.0, -608.0],
    ],
  },
  {
    id: 'canopy_binario_2_3',
    width: 6.8,
    height: 6.8,
    points: [
      [1166.0, -475.5],
      [1224.0, -512.0],
      [1284.0, -551.0],
      [1336.0, -586.0],
      [1381.0, -628.0],
    ],
  },
  {
    id: 'canopy_binario_4_5',
    width: 6.8,
    height: 6.8,
    points: [
      [1188.0, -472.0],
      [1246.0, -509.0],
      [1306.0, -549.0],
      [1358.0, -587.0],
      [1399.0, -634.0],
    ],
  },
];

/**
 * Master coastal railway centerline running continuously from south of Stazione Centrale (`z = -410`)
 * curving smoothly east behind Le Ciminiere (`x ~ 1495..1545`) and north all the way to
 * Deposito Locomotive FS (`z = -1530`). Parallel tracks are offset laterally from this centerline.
 */
export const COASTAL_RAIL_MASTER_SPINE: readonly Pt2D[] = [
  [1128.0, -412.0],
  [1212.0, -468.0],
  [1298.0, -526.0],
  [1376.0, -584.0],
  [1440.0, -648.0],
  [1478.0, -720.0],
  [1498.0, -805.0],
  [1514.0, -895.0],
  [1545.0, -1010.0],
  [1582.0, -1135.0],
  [1626.0, -1260.0],
  [1668.0, -1385.0],
  [1705.0, -1495.0],
  [1724.0, -1532.0],
];

/** Lateral offsets (meters perpendicular to master spine) for the 6 parallel coastal railway tracks. */
export const COASTAL_RAIL_TRACK_OFFSETS: readonly number[] = [-17.5, -10.5, -3.5, 3.5, 10.5, 17.5];

// =============================================================================
// 4. VIALE AFRICA (SS114) BOULEVARD MEDIAN, CROSSWALKS, PINES & STREETLAMPS
// =============================================================================

/**
 * Exact 1:1 centerline segments between Viale Africa's real OSM northbound & southbound
 * carriageways, cleanly interrupted at every intersection, crosswalk, and Piazza Galatea
 * roundabout so every drivable lane stays 100% open.
 */
export const VIALE_AFRICA_MEDIAN_SEGMENTS: readonly (readonly Pt2D[])[] = [
  // Segment 1: North of Metro Giovanni XXIII -> Padiglione F1 South
  [
    [1124.0, -634.0],
    [1143.0, -660.0],
    [1160.0, -682.0],
  ],
  // Segment 2: Padiglione F1 -> Le Ciminiere Main Entrance
  [
    [1172.0, -698.0],
    [1198.0, -733.0],
    [1214.0, -754.0],
  ],
  // Segment 3: Le Ciminiere Main Entrance -> Via Scuto Costarelli
  [
    [1227.0, -771.0],
    [1255.0, -809.0],
    [1274.0, -834.0],
  ],
  // Segment 4: Via Scuto Costarelli -> Via Raffineria / Zō
  [
    [1287.0, -851.0],
    [1311.0, -883.0],
    [1326.0, -906.0],
  ],
  // Segment 5: Zō -> Via Pietro Mascagni
  [
    [1336.0, -924.0],
    [1351.0, -956.0],
    [1370.0, -999.0],
    [1392.0, -1050.0],
  ],
  // Segment 6: Via Pietro Mascagni -> Piazza Galatea South Approach
  [
    [1404.0, -1077.0],
    [1435.0, -1146.0],
    [1464.0, -1211.0],
    [1475.0, -1236.0],
  ],
  // Segment 7: North of Piazza Galatea Roundabout -> Corso Italia / Viale Jonio
  [
    [1510.0, -1316.0],
    [1536.0, -1374.0],
    [1553.0, -1412.0],
  ],
  // Segment 8: North Viale Africa -> Piazza Europa & Deposito FS Approach
  [
    [1565.0, -1439.0],
    [1588.0, -1491.0],
    [1614.0, -1546.0],
  ],
];

export interface CrosswalkSpec {
  x: number;
  z: number;
  /** Azimuth perpendicular to roadway (radians) */
  yaw: number;
  /** Total span across both carriageways (meters) */
  span: number;
  width: number;
}

/** Crisp white zebra pedestrian crosswalks along Viale Africa & Stazione Centrale. */
export const VIALE_AFRICA_CROSSWALKS: readonly CrosswalkSpec[] = [
  // Stazione Centrale forecourt crosswalk
  { x: 1106.0, z: -556.0, yaw: 0.56, span: 15.0, width: 3.6 },
  // Metro Giovanni XXIII / Viale Africa south entry
  { x: 1117.0, z: -624.5, yaw: 0.64, span: 18.0, width: 3.6 },
  // Via D'Amico / Padiglione F1
  { x: 1166.0, z: -690.0, yaw: 0.66, span: 20.5, width: 3.6 },
  // Via Simeto / Le Ciminiere Main Gate
  { x: 1220.5, z: -762.5, yaw: 0.66, span: 20.5, width: 3.6 },
  // Via Scuto Costarelli / Ciminiere Central Halls
  { x: 1280.5, z: -842.5, yaw: 0.65, span: 20.5, width: 3.6 },
  // Via Raffineria / Zō Centro Culture Contemporanee
  { x: 1331.0, z: -915.0, yaw: 0.52, span: 20.5, width: 3.6 },
  // Via Pietro Mascagni / North Industrial Stretch
  { x: 1398.0, z: -1063.5, yaw: 0.42, span: 19.5, width: 3.6 },
  // Piazza Galatea South Entry
  { x: 1479.5, z: -1244.5, yaw: 0.42, span: 19.5, width: 3.6 },
  // Corso Italia / Viale Jonio North
  { x: 1559.0, z: -1425.5, yaw: 0.42, span: 19.5, width: 3.6 },
  // Piazza Europa & Deposito FS South Approach
  { x: 1618.5, z: -1556.5, yaw: 0.42, span: 19.5, width: 3.6 },
];

/**
 * Umbrella pines (`Pinus pinea`) lining the east sidewalk of Viale Africa (between the
 * northbound carriageway and Le Ciminiere / northern industrial blocks, matching aerial photos).
 */
export const VIALE_AFRICA_EAST_PINES: readonly [number, number, number][] = [
  // East sidewalk fronting Padiglione F1 & Le Ciminiere
  [1182.0, -680.0, 1.08],
  [1199.0, -703.0, 1.12],
  [1216.0, -726.0, 1.05],
  [1242.0, -759.0, 1.14],
  [1260.0, -783.0, 1.06],
  [1279.0, -808.0, 1.10],
  [1298.0, -833.0, 1.15],
  [1317.0, -858.0, 1.04],
  [1336.0, -884.0, 1.08],
  // North of Zō up to Piazza Galatea
  [1370.0, -942.0, 1.10],
  [1385.0, -977.0, 1.06],
  [1401.0, -1013.0, 1.12],
  [1418.0, -1051.0, 1.04],
  [1435.0, -1090.0, 1.08],
  [1452.0, -1129.0, 1.14],
  [1469.0, -1168.0, 1.05],
  [1486.0, -1207.0, 1.10],
  // North of Piazza Galatea up to Piazza Europa & Deposito FS
  [1528.0, -1312.0, 1.06],
  [1545.0, -1351.0, 1.12],
  [1562.0, -1390.0, 1.08],
  [1579.0, -1429.0, 1.05],
  [1596.0, -1468.0, 1.10],
  [1614.0, -1507.0, 1.08],
  [1632.0, -1546.0, 1.04],
];

// =============================================================================
// 5. GROUND HEIGHT, TOPONYMY & SAFE TELEPORTS
// =============================================================================

export const VIALE_AFRICA_TELEPORTS = {
  stazioneCentrale: { x: 1134.5, z: -523.5 },
  proserpina: { x: 1039.5, z: -483.5 },
  metroGiovanniXXIII: { x: 1094.0, z: -626.0 },
  leCiminiere: { x: 1308.0, z: -788.0 },
  teatroCiminiere: { x: 1396.0, z: -802.0 },
  museoSbarco: { x: 1364.0, z: -740.0 },
  zoCulture: { x: 1356.0, z: -882.0 },
  vialeAfrica: { x: 1264.0, z: -815.0 },
  piazzaGalatea: { x: 1478.0, z: -1278.0 },
} as const;

/**
 * Pure Three.js-free ground elevation resolver for the 1:1 Viale Africa,
 * Stazione Catania Centrale, Piazza Papa Giovanni XXIII, Metro Giovanni XXIII & Le Ciminiere corridor.
 * Returns `null` on all drivable road carriageways so real OSM roads remain flush and smooth.
 */
export function vialeAfricaGroundHeight(x: number, z: number): number | null {
  // 1. Fontana del Ratto di Proserpina stepped basin (inside SW Giardino di Proserpina)
  const dPro = Math.hypot(x - PROSERPINA_FOUNTAIN_CENTER.x, z - PROSERPINA_FOUNTAIN_CENTER.z);
  if (dPro <= PROSERPINA_FOUNTAIN_CENTER.outerRadius) {
    return 0.48;
  }

  // 1b. Triangular traffic island at Via VI Aprile / Stazione approach junction
  if (pointInPolygon2D(x, z, STAZIONE_TRIANGULAR_ISLAND_POLYGON)) {
    return 0.18;
  }

  // 2. Piazza Papa Giovanni XXIII central roundabout garden islands (NOT the circular roadway)
  const dRound = Math.hypot(x - PIAZZA_GIOVANNI_XXIII_CENTER.x, z - PIAZZA_GIOVANNI_XXIII_CENTER.z);
  if (dRound <= 30.0) {
    // Keep the central E-W through-corridor flush except for the narrow median platform
    if (z < -582.5 || z > -562.5 || Math.abs(z - -573.0) <= 1.8) {
      return 0.16;
    }
    return null;
  }

  // 3. Metro Catania Giovanni XXIII landscaped entrance plaza
  if (pointInPolygon2D(x, z, METRO_GIOVANNI_XXIII_POLYGON)) {
    return 0.16;
  }

  // 4. Stazione Catania Centrale building & raised railway platforms
  if (pointInPolygon2D(x, z, STAZIONE_CENTRALE_POLYGON)) {
    // Check if inside passenger platform zone (southeast of main terminal building)
    const dx = x - STAZIONE_TERMINAL_SPEC.cx;
    const dz = z - STAZIONE_TERMINAL_SPEC.cz;
    const c = Math.cos(STAZIONE_TERMINAL_SPEC.yaw);
    const s = Math.sin(STAZIONE_TERMINAL_SPEC.yaw);
    const lz = -dx * s + dz * c;
    if (lz >= 7.0) {
      return 0.42;
    }
    return 0.18;
  }

  // 5. Le Ciminiere pedestrian courtyards & historic complex
  if (pointInPolygon2D(x, z, LE_CIMINIERE_POLYGON)) {
    return 0.16;
  }

  // 6. Piazza Galatea roundabout center island
  const dxG = (x - PIAZZA_GALATEA_ROUNDABOUT.cx) / (PIAZZA_GALATEA_ROUNDABOUT.rx * 0.72);
  const dzG = (z - PIAZZA_GALATEA_ROUNDABOUT.cz) / (PIAZZA_GALATEA_ROUNDABOUT.rz * 0.72);
  if (dxG * dxG + dzG * dzG <= 1.0) {
    return 0.18;
  }

  return null;
}

/** Pure Three.js-free toponymy resolver for the 1:1 Eastern Coastal Corridor. */
export function vialeAfricaLocationName(x: number, z: number): string | null {
  if (Math.hypot(x - PROSERPINA_FOUNTAIN_CENTER.x, z - PROSERPINA_FOUNTAIN_CENTER.z) <= 12.0) {
    return 'Fontana del Ratto di Proserpina · Piazza Papa Giovanni XXIII';
  }
  if (Math.hypot(x - METRO_GIOVANNI_XXIII_CENTER.x, z - METRO_GIOVANNI_XXIII_CENTER.z) <= 22.0) {
    return 'Metro Catania · Giovanni XXIII';
  }
  if (pointInPolygon2D(x, z, STAZIONE_NE_PARKING_POLYGON)) {
    return 'Parcheggio Stazione Catania Centrale · Piazza Papa Giovanni XXIII';
  }
  if (pointInPolygon2D(x, z, PIAZZA_GIOVANNI_XXIII_POLYGON)) {
    return 'Piazza Papa Giovanni XXIII · Stazione Centrale';
  }
  if (pointInPolygon2D(x, z, STAZIONE_CENTRALE_POLYGON)) {
    return 'Stazione di Catania Centrale';
  }
  if (Math.hypot(x - TEATRO_CIMINIERE_DOME.cx, z - TEATRO_CIMINIERE_DOME.cz) <= 28.0) {
    return 'Teatro & Auditorium Le Ciminiere';
  }
  if (Math.hypot(x - ZO_CULTURE_CENTER.cx, z - ZO_CULTURE_CENTER.cz) <= 32.0) {
    return 'Zō Centro Culture Contemporanee · Le Ciminiere';
  }
  if (Math.hypot(x - MUSEO_SBARCO_CENTER.cx, z - MUSEO_SBARCO_CENTER.cz) <= 36.0) {
    return 'Museo dello Sbarco in Sicilia 1943 · Le Ciminiere';
  }
  if (pointInPolygon2D(x, z, LE_CIMINIERE_POLYGON)) {
    return 'Centro Culturale Le Ciminiere · Viale Africa';
  }
  if (Math.hypot(x - PIAZZA_GALATEA_ROUNDABOUT.cx, z - PIAZZA_GALATEA_ROUNDABOUT.cz) <= 46.0) {
    return 'Piazza Galatea · Viale Africa';
  }

  // Viale Africa (SS114) boulevard band from z = -610 to z = -1575 (bends at Zō: [1331, -915])
  if (z <= -610 && z >= -1575) {
    let centerX: number;
    if (z >= -915) {
      const t = (-610 - z) / (915 - 610);
      centerX = 1112 + t * (1331 - 1112);
    } else {
      const t = (-915 - z) / (1575 - 915);
      centerX = 1331 + t * (1622 - 1331);
    }
    if (Math.abs(x - centerX) <= 32.0) {
      return 'Viale Africa (SS114)';
    }
  }

  return null;
}
