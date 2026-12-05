/**
 * Pure Three.js-free 1:1 Catania vehicle spawn validation and curated initial
 * parked-vehicle placement along busy roadways and authentic city parking lots:
 *   - Parcheggio del Borgo (Piazza Cavour Sud painted stalls)
 *   - Piazza Alcalà / Piazza Paolo Borsellino (transit hub & perimeter bays)
 *   - Piazza Trento (North & South service lanes, outside tree islands)
 *   - Parcheggio di Piazza Giovanni Verga (perimeter parking curbs)
 *   - Parcheggio di Piazza Europa (entry carriageway & Lungomare/ring bays)
 *   - Busy arterial curbs (Corso Sicilia, Viale XX Settembre, Corso Italia,
 *     Via Sant'Euplio, Via Etnea Alta, Via Umberto I, Via Vittorio Emanuele II Est,
 *     Lungomare, Zona Porto, Stadio Massimino).
 *
 * Strictly excludes ALL parks, pedestrian plazas, garden beds, raised islands,
 * fountains, and solid monuments/buildings.
 */

import type { CarType } from './CarFactory';
import { CATANIA_STANDALONE_STRUCTURES } from './cataniaRegistry';
import {
  CORSO_OSM_YAW_RAD,
  corsoOsmPoint,
} from './corsoItaliaLayout';
import { CATANIA_Z, etneaWorldToLocal } from './duomoEtneaLayout';
import {
  LUNGOMARE_ROAD_WORLD_POINTS,
  samplePolylineAtArcLength,
} from './lungomare/lungomareLayout';
import {
  PIAZZA_EUROPA_EAST_POLYGON,
  PIAZZA_EUROPA_PARCO_OVEST_POLYGON,
  PIAZZA_SCIASCIA_POLYGON,
} from './lungomare/piazzaEuropaLayout';
import {
  localToWorld,
  pointInOBB,
  pointInPolygon2D,
  type Point2D,
} from './orientedFrame';
import {
  BORSELLINO_FOUNTAIN_CENTER,
  GIARDINO_PACINI_POLYGON,
} from './sectors/giardinoPaciniLayout';
import {
  GIARDINETTO_NORD_POLYGON,
  GIARDINO_PROSERPINA_SOUTH_POLYGON,
  PASSEGGIATA_MARINA_POLYGON,
  PIAZZA_MARTIRI_POLYGON,
} from './sectors/piazzaMartiriLayout';
import { PIAZZA_CAVOUR_GARDEN_POLYGON } from './sectors/piazzaCavourLayout';
import {
  FONTANA_MALAVOGLIA_CENTER,
  PIAZZA_TRENTO_NORTH_ISLAND_POLYGON,
  PIAZZA_TRENTO_SOUTH_ISLAND_POLYGON,
  PIAZZA_VERGA_FORECOURT_POLYGON,
  PIAZZA_VERGA_GARDEN_BEDS,
  PIAZZA_VERGA_INNER_ROAD_MASK,
  TRENTO_FRAME,
} from './sectors/trentoVergaLayout';
import {
  CHIOSCO_STAZIONE_CENTER,
  PIAZZA_GIOVANNI_XXIII_CENTER,
  PROSERPINA_FOUNTAIN_CENTER,
  STAZIONE_AMTS_BUS_LANES,
  STAZIONE_TERMINAL_SPEC,
  STAZIONE_TRIANGULAR_ISLAND_POLYGON,
} from './monuments/vialeAfricaLayout';
import { STESICORO_LAYOUT, stesicoroWorldToLocal } from './stesicoroLayout';

export interface VehicleSpawnPoint {
  x: number;
  z: number;
  heading: number;
  type: CarType;
  zone: string;
}

/** True if point (x, z) is inside polygon or within `pad` meters of any edge. */
function pointInPolygonPadded(
  x: number,
  z: number,
  poly: readonly Point2D[],
  pad = 0,
): boolean {
  if (pointInPolygon2D(x, z, poly)) return true;
  if (pad <= 0) return false;
  const padSq = pad * pad;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[(i + 1) % n];
    const dx = bx - ax;
    const dz = bz - az;
    const l2 = dx * dx + dz * dz;
    const t = l2 > 1e-8 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    const ex = x - (ax + t * dx);
    const ez = z - (az + t * dz);
    if (ex * ex + ez * ez <= padSq) return true;
  }
  return false;
}

/**
 * True when (x, z) lies in a Catania pedestrian-only street/square, park,
 * landscaped garden island, or solid monument/building footprint where
 * vehicles must NEVER be spawned.
 */
export function isForbiddenVehicleSpawnPoint(
  x: number,
  z: number,
  margin = 0.8,
): boolean {
  // 1. Historic pedestrian core (Piazza del Duomo, Via Etnea bassa, Piazza Università, Via Dusmet behind Duomo)
  const et = etneaWorldToLocal(x, z);
  if (et.x >= -54 - margin && et.x <= 42 + margin && et.z >= -68 - margin && et.z <= 12 + margin) {
    return true;
  }
  if (
    Math.abs(et.x) <= 13.5 + margin &&
    et.z >= CATANIA_Z.piazzaStesicoro - 28 - margin &&
    et.z <= 12 + margin
  ) {
    return true;
  }
  if (
    et.x >= -35 - margin &&
    et.x <= 35 + margin &&
    et.z >= CATANIA_Z.piazzaUniversita - 25 - margin &&
    et.z <= CATANIA_Z.piazzaUniversita + 25 + margin
  ) {
    return true;
  }
  if (et.x >= -85 - margin && et.x <= 85 + margin && et.z >= 8 - margin && et.z <= 28 + margin) {
    return true;
  }

  // 2. Piazza Stesicoro pedestrian plaza (Anfiteatro Romano + Monumento a Vincenzo Bellini)
  const st = stesicoroWorldToLocal(x, z);
  const pl = STESICORO_LAYOUT.plaza;
  if (
    st.x >= pl.minX - margin &&
    st.x <= pl.maxX + margin &&
    st.z >= pl.minZ - margin &&
    st.z <= pl.maxZ + margin
  ) {
    return true;
  }

  // 3. All registered Catania parks & solid monuments/buildings
  for (let i = 0; i < CATANIA_STANDALONE_STRUCTURES.length; i++) {
    const s = CATANIA_STANDALONE_STRUCTURES[i];
    const isPark = s.roadMaskMode === 'park';
    const isSolid = s.roadMaskMode === 'solid' && !s.isGroundSurface;
    const isPedForecourt =
      s.id === 'piazza_duomo_plaza' ||
      s.id === 'monumento_bellini_stesicoro' ||
      s.id === 'piazza_spedini_forecourt';
    if (!isPark && !isSolid && !isPedForecourt) continue;
    if (s.worldPolygon) {
      if (pointInPolygonPadded(x, z, s.worldPolygon, margin)) return true;
    } else if (pointInOBB(x, z, s.obb, margin)) {
      return true;
    }
  }

  // 4. Dedicated landscaped parks, pedestrian islands, fountains & Borghetto Europa pit
  if (pointInPolygonPadded(x, z, GIARDINO_PACINI_POLYGON, margin)) return true;
  if (pointInPolygonPadded(x, z, PIAZZA_MARTIRI_POLYGON, margin)) return true;
  if (pointInPolygonPadded(x, z, GIARDINETTO_NORD_POLYGON, margin)) return true;
  if (pointInPolygonPadded(x, z, PASSEGGIATA_MARINA_POLYGON, margin)) return true;
  if (pointInPolygonPadded(x, z, GIARDINO_PROSERPINA_SOUTH_POLYGON, margin)) return true;
  if (pointInPolygonPadded(x, z, PIAZZA_CAVOUR_GARDEN_POLYGON, margin)) return true;
  if (pointInPolygonPadded(x, z, PIAZZA_EUROPA_PARCO_OVEST_POLYGON, margin)) return true;
  if (pointInPolygonPadded(x, z, PIAZZA_EUROPA_EAST_POLYGON, margin)) return true;
  if (pointInPolygonPadded(x, z, PIAZZA_SCIASCIA_POLYGON, margin)) return true;
  if (pointInPolygonPadded(x, z, PIAZZA_TRENTO_NORTH_ISLAND_POLYGON, margin)) return true;
  if (pointInPolygonPadded(x, z, PIAZZA_TRENTO_SOUTH_ISLAND_POLYGON, margin)) return true;
  if (pointInPolygonPadded(x, z, PIAZZA_VERGA_FORECOURT_POLYGON, margin)) return true;
  if (pointInPolygonPadded(x, z, PIAZZA_VERGA_INNER_ROAD_MASK, margin)) return true;
  for (let i = 0; i < PIAZZA_VERGA_GARDEN_BEDS.length; i++) {
    if (pointInPolygonPadded(x, z, PIAZZA_VERGA_GARDEN_BEDS[i], margin)) return true;
  }

  // 5. Monumental fountains, station kiosks & Piazza Papa Giovanni XXIII landscaped islands
  if (
    Math.hypot(x - BORSELLINO_FOUNTAIN_CENTER[0], z - BORSELLINO_FOUNTAIN_CENTER[1]) <=
    8.5 + margin
  ) {
    return true;
  }
  if (
    Math.hypot(x - FONTANA_MALAVOGLIA_CENTER.x, z - FONTANA_MALAVOGLIA_CENTER.z) <=
    14.0 + margin
  ) {
    return true;
  }
  if (
    Math.hypot(x - PROSERPINA_FOUNTAIN_CENTER.x, z - PROSERPINA_FOUNTAIN_CENTER.z) <=
    PROSERPINA_FOUNTAIN_CENTER.outerRadius + 0.6 + margin
  ) {
    return true;
  }
  if (pointInPolygonPadded(x, z, STAZIONE_TRIANGULAR_ISLAND_POLYGON, margin)) {
    return true;
  }
  if (Math.hypot(x - CHIOSCO_STAZIONE_CENTER.x, z - CHIOSCO_STAZIONE_CENTER.z) <= 3.5 + margin) {
    return true;
  }
  if (
    Math.hypot(x - PIAZZA_GIOVANNI_XXIII_CENTER.x, z - PIAZZA_GIOVANNI_XXIII_CENTER.z) <=
    30.2 + margin
  ) {
    if (z < -582.5 || z > -562.5 || Math.abs(z - -573.0) <= 2.2 + margin) {
      return true;
    }
  }

  return false;
}

/**
 * Helper: place a vehicle neatly along the right-hand curb of a real 1:1 road segment A -> B.
 * `lateralOffset` > 0 shifts toward the right-hand curb; < 0 shifts toward the left-hand curb.
 */
function curbSpawn(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  t: number,
  lateralOffset: number,
  reverseHeading: boolean,
  type: CarType,
  zone: string,
): VehicleSpawnPoint {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const fx = dx / len;
  const fz = dz / len;
  // Right-hand lateral normal in Three.js XZ (+X East, -Z North)
  const rx = -fz;
  const rz = fx;
  const yaw = Math.atan2(dx, dz);
  return {
    x: Math.round((ax + dx * t + rx * lateralOffset) * 10) / 10,
    z: Math.round((az + dz * t + rz * lateralOffset) * 10) / 10,
    heading: yaw + (reverseHeading ? Math.PI : 0),
    type,
    zone,
  };
}

/** Helper: place a vehicle cleanly inside a painted parking stall in Parcheggio del Borgo (Piazza Cavour Sud). */
function borgoStallSpawn(
  stallSlot: number,
  rowZ: number,
  faceSouth: boolean,
  type: CarType,
): VehicleSpawnPoint {
  // Matches stallGroup in src/world/sectors/piazzaCavour.ts: position (-334.0, -1635.5), rotation.y = 0.19
  const rotY = 0.19;
  const sx = stallSlot * 2.55;
  const sz = rowZ;
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return {
    x: Math.round((-334.0 + sx * c + sz * s) * 10) / 10,
    z: Math.round((-1635.5 - sx * s + sz * c) * 10) / 10,
    heading: rotY + (faceSouth ? 0 : Math.PI),
    type,
    zone: 'Parcheggio del Borgo (Piazza Cavour)',
  };
}

/** Helper: place a vehicle along the real 1:1 Lungomare coastal boulevard right-hand curb. */
function coastCurbSpawn(
  arcS: number,
  lateral: number,
  reverseHeading: boolean,
  type: CarType,
  zone: string,
): VehicleSpawnPoint {
  const p = samplePolylineAtArcLength(LUNGOMARE_ROAD_WORLD_POINTS, arcS);
  return {
    x: Math.round((p.x + p.rightX * lateral) * 10) / 10,
    z: Math.round((p.z + p.rightZ * lateral) * 10) / 10,
    heading: p.yaw + (reverseHeading ? Math.PI : 0),
    type,
    zone,
  };
}

/** Helper: place a vehicle cleanly along real 1:1 OSM Viale XX Settembre / Corso Italia curbs or controviali. */
function corsoCurbSpawn(
  s: number,
  u: number,
  headingEast: boolean,
  type: CarType,
  zone: string,
): VehicleSpawnPoint {
  const pt = corsoOsmPoint(s, u);
  // CORSO_OSM_YAW_RAD = -atan2(OSM_DZ, OSM_DX) (~+0.205 rad), so East along Corso Italia is Math.PI/2 + CORSO_OSM_YAW_RAD
  const eastHeading = Math.PI * 0.5 + CORSO_OSM_YAW_RAD;
  return {
    x: Math.round(pt.x * 10) / 10,
    z: Math.round(pt.z * 10) / 10,
    heading: headingEast ? eastHeading : eastHeading + Math.PI,
    type,
    zone,
  };
}

/** Helper: place a vehicle cleanly in Piazza Trento North or South service/parking lanes. */
function trentoLaneSpawn(
  lx: number,
  lz: number,
  headingEast: boolean,
  type: CarType,
): VehicleSpawnPoint {
  const pt = localToWorld(lx, lz, TRENTO_FRAME);
  const eastHeading = Math.PI * 0.5 + TRENTO_FRAME.yaw;
  return {
    x: Math.round(pt.x * 10) / 10,
    z: Math.round(pt.z * 10) / 10,
    heading: headingEast ? eastHeading : eastHeading + Math.PI,
    type,
    zone: 'Piazza Trento',
  };
}

/** Helper: place a usable vehicle cleanly inside a painted parking bay in Stazione Centrale NE Parking Lot. */
function stazioneNeStallSpawn(
  u: number,
  v: number,
  faceSe: boolean,
  type: CarType,
): VehicleSpawnPoint {
  const pYaw = STAZIONE_TERMINAL_SPEC.yaw;
  const c = Math.cos(pYaw);
  const s = Math.sin(pYaw);
  return {
    x: Math.round((1151.0 + c * u + s * v) * 10) / 10,
    z: Math.round((-553.0 - s * u + c * v) * 10) / 10,
    heading: pYaw + (faceSe ? 0 : Math.PI),
    type,
    zone: 'Stazione Centrale · Parcheggio Nord-Est',
  };
}

/**
 * Curated initial parked vehicles across Catania:
 * Strictly inside authentic parking lots or neatly along busy arterial curbs —
 * ZERO vehicles in Piazza del Duomo, Via Etnea bassa, Villa Bellini, Giardino Pacini,
 * Piazza Cavour garden, Piazza Trento tree islands, Piazza Verga gardens, or Borghetto Europa!
 */
export const CATANIA_PARKED_VEHICLES: readonly VehicleSpawnPoint[] = [
  // ── 1. Piazza Alcalà / Piazza Paolo Borsellino (historic Duomo/Port transit hub & parking bays) ──
  // AMTS bus boarding lane west of eastern shelters (shelters at x=159; fountain at [148,128])
  { x: 152.6, z: 92.0, heading: Math.PI, type: 'bus', zone: 'Piazza Alcalà (Piazza Borsellino)' },
  { x: 152.8, z: 110.5, heading: Math.PI, type: 'bus', zone: 'Piazza Alcalà (Piazza Borsellino)' },
  // Taxi & civilian bays along SW & South edge of Piazza Alcalà (clear of stele [128.5,118.5] & fountain)
  { x: 129.0, z: 132.5, heading: 0.72, type: 'taxi', zone: 'Piazza Alcalà (Piazza Borsellino)' },
  { x: 138.5, z: 156.5, heading: -1.35, type: 'lambo', zone: 'Piazza Alcalà (Piazza Borsellino)' },
  { x: 157.5, z: 164.0, heading: -1.35, type: 'gtr', zone: 'Piazza Alcalà (Piazza Borsellino)' },
  { x: 147.0, z: 161.0, heading: -1.35, type: 'scooter', zone: 'Piazza Alcalà (Piazza Borsellino)' },
  // Polizia & coastal curb right along Rotatoria Porto / Via Dusmet Est (east of Piazza Alcalà)
  curbSpawn(195.2, 173.9, 209.1, 152.6, 0.5, 2.8, false, 'police', 'Piazza Alcalà · Rotatoria Porto'),
  curbSpawn(209.1, 152.6, 221.0, 130.2, 0.5, 2.8, false, 'sports', 'Piazza Alcalà · Rotatoria Porto'),

  // ── 1B. Piazza dei Martiri della Libertà, Passeggiata alla Marina & Via VI Aprile bays (100% drivable!) ──
  // Parallel roadside parking bays along SS114 East curb flanking Passeggiata alla Marina
  curbSpawn(782.7, -125.4, 801.8, -161.9, 0.30, 3.6, false, 'gtr', 'Piazza dei Martiri · Passeggiata alla Marina'),
  curbSpawn(782.7, -125.4, 801.8, -161.9, 0.68, 3.6, false, 'taxi', 'Piazza dei Martiri · Passeggiata alla Marina'),
  curbSpawn(801.8, -161.9, 820.9, -198.9, 0.14, 3.6, false, 'lambo', 'Piazza dei Martiri · Passeggiata alla Marina'),
  curbSpawn(801.8, -161.9, 820.9, -198.9, 0.42, 3.6, false, 'sports', 'Piazza dei Martiri · Passeggiata alla Marina'),
  curbSpawn(801.8, -161.9, 820.9, -198.9, 0.78, 3.6, false, 'scooter', 'Piazza dei Martiri · Passeggiata alla Marina'),
  // Piazza dei Martiri North & Palazzo Nord-Ovest / Giardinetto Nord service curbs
  curbSpawn(772.5, -234.7, 728.4, -231.7, 0.32, 2.8, false, 'sedan', 'Piazza dei Martiri Nord'),
  curbSpawn(772.5, -234.7, 728.4, -231.7, 0.72, 2.8, false, 'motorcycle', 'Piazza dei Martiri Nord'),
  curbSpawn(728.4, -231.7, 729.3, -198.4, 0.68, 2.2, false, 'taxi', 'Piazza dei Martiri · Via Vittorio Emanuele II'),
  // Via VI Aprile (SS114) roadside parking bays along Passeggiata alla Marina toward Stazione Centrale
  curbSpawn(845.9, -249.0, 880.6, -301.0, 0.38, 3.0, false, 'sedan', 'Via VI Aprile · Passeggiata alla Marina'),
  curbSpawn(845.9, -249.0, 880.6, -301.0, 0.78, 3.0, false, 'van', 'Via VI Aprile · Passeggiata alla Marina'),
  curbSpawn(880.6, -301.0, 918.6, -352.5, 0.34, 3.0, false, 'sports', 'Via VI Aprile · Passeggiata alla Marina'),
  curbSpawn(918.6, -352.5, 949.3, -390.9, 0.50, 3.0, false, 'taxi', 'Via VI Aprile · Passeggiata alla Marina'),
  curbSpawn(918.6, -352.5, 949.3, -390.9, 0.84, 3.0, false, 'ambulance', 'Via VI Aprile · Pronto Soccorso 118'),
  curbSpawn(949.3, -390.9, 976.9, -428.9, 0.48, 3.0, false, 'bus', 'Via VI Aprile · Stazione Centrale'),

  // ── 1C. Stazione Catania Centrale — Terminal Bus AMTS (solo corsie stazione) & Parcheggi Auto Utilizzabili ──
  // 5 usable AMTS city buses positioned strictly on the 3 parallel AMTS station-front lanes facing Catania Centrale
  curbSpawn(
    STAZIONE_AMTS_BUS_LANES[0].start[0],
    STAZIONE_AMTS_BUS_LANES[0].start[1],
    STAZIONE_AMTS_BUS_LANES[0].end[0],
    STAZIONE_AMTS_BUS_LANES[0].end[1],
    0.22,
    0,
    false,
    'bus',
    'Stazione Centrale · Terminal Bus AMTS',
  ),
  curbSpawn(
    STAZIONE_AMTS_BUS_LANES[0].start[0],
    STAZIONE_AMTS_BUS_LANES[0].start[1],
    STAZIONE_AMTS_BUS_LANES[0].end[0],
    STAZIONE_AMTS_BUS_LANES[0].end[1],
    0.74,
    0,
    false,
    'bus',
    'Stazione Centrale · Terminal Bus AMTS',
  ),
  curbSpawn(
    STAZIONE_AMTS_BUS_LANES[1].start[0],
    STAZIONE_AMTS_BUS_LANES[1].start[1],
    STAZIONE_AMTS_BUS_LANES[1].end[0],
    STAZIONE_AMTS_BUS_LANES[1].end[1],
    0.22,
    0,
    false,
    'bus',
    'Stazione Centrale · Terminal Bus AMTS',
  ),
  curbSpawn(
    STAZIONE_AMTS_BUS_LANES[1].start[0],
    STAZIONE_AMTS_BUS_LANES[1].start[1],
    STAZIONE_AMTS_BUS_LANES[1].end[0],
    STAZIONE_AMTS_BUS_LANES[1].end[1],
    0.74,
    0,
    false,
    'bus',
    'Stazione Centrale · Terminal Bus AMTS',
  ),
  curbSpawn(
    STAZIONE_AMTS_BUS_LANES[2].start[0],
    STAZIONE_AMTS_BUS_LANES[2].start[1],
    STAZIONE_AMTS_BUS_LANES[2].end[0],
    STAZIONE_AMTS_BUS_LANES[2].end[1],
    0.48,
    0,
    false,
    'bus',
    'Stazione Centrale · Terminal Bus AMTS',
  ),
  // 7 usable parked vehicles inside the Stazione Centrale NE Car Parking Lot (between Chiosco International & NE wing)
  stazioneNeStallSpawn(-9.45, -3.6, true, 'sedan'),
  stazioneNeStallSpawn(-3.25, -3.6, true, 'taxi'),
  stazioneNeStallSpawn(2.95, -3.6, true, 'sports'),
  stazioneNeStallSpawn(9.15, -3.6, true, 'van'),
  stazioneNeStallSpawn(-6.35, 3.1, false, 'scooter'),
  stazioneNeStallSpawn(-0.15, 3.1, false, 'gtr'),
  stazioneNeStallSpawn(6.05, 3.1, false, 'police'),
  // 4 usable parked cars/taxis/vans along the SW Wing ("Bar della Stazione") & forecourt parking strip
  curbSpawn(1070.0, -510.0, 1085.0, -501.0, 0.30, 0.0, false, 'van', 'Stazione Centrale · Parcheggio Sud-Ovest'),
  curbSpawn(1070.0, -510.0, 1085.0, -501.0, 0.72, 0.0, false, 'sedan', 'Stazione Centrale · Parcheggio Sud-Ovest'),
  curbSpawn(1091.5, -499.0, 1112.5, -512.8, 0.24, 0.0, false, 'taxi', 'Stazione Centrale · Parcheggio Sud-Ovest'),
  curbSpawn(1091.5, -499.0, 1112.5, -512.8, 0.76, 0.0, false, 'sedan', 'Stazione Centrale · Parcheggio Sud-Ovest'),

  // ── 2. Parcheggio del Borgo (Piazza Cavour Sud painted diagonal stalls) ──
  // North row stalls (local z = -7.2, clear of divider island at z = -4.0)
  borgoStallSpawn(-3.5, -7.2, true, 'gtr'),
  borgoStallSpawn(-1.5, -7.2, true, 'taxi'),
  borgoStallSpawn(1.5, -7.2, true, 'scooter'),
  borgoStallSpawn(3.8, -7.2, true, 'lambo'),
  // Middle row stalls (local z = +1.5, between the two divider islands)
  borgoStallSpawn(-2.5, 1.5, false, 'sports'),
  borgoStallSpawn(0.5, 1.5, false, 'van'),
  borgoStallSpawn(3.5, 1.5, false, 'motorcycle'),

  // ── 3. Piazza Trento (North & South service/parking lanes, strictly outside tree islands) ──
  trentoLaneSpawn(-18.0, -19.2, false, 'sedan'),
  trentoLaneSpawn(14.0, -19.2, false, 'taxi'),
  trentoLaneSpawn(-16.0, 19.2, true, 'scooter'),
  trentoLaneSpawn(16.0, 19.2, true, 'sports'),

  // ── 4. Parcheggio di Piazza Giovanni Verga (South, West & East perimeter parking curbs) ──
  // South parking lane along Piazza Giovanni Verga (north of Hotel Excelsior)
  curbSpawn(455.2, -1282.1, 490.2, -1289.1, 0.28, 1.2, false, 'lambo', 'Parcheggio di Piazza Verga'),
  curbSpawn(455.2, -1282.1, 490.2, -1289.1, 0.72, 1.2, false, 'gtr', 'Parcheggio di Piazza Verga'),
  curbSpawn(505.5, -1292.2, 535.7, -1298.2, 0.50, 1.2, false, 'taxi', 'Parcheggio di Piazza Verga'),
  curbSpawn(552.0, -1301.5, 585.3, -1308.1, 0.35, 1.2, false, 'scooter', 'Parcheggio di Piazza Verga'),
  // West parking curb (Via Giuffrida / Piazza Verga Ovest)
  curbSpawn(449.0, -1351.8, 453.9, -1296.0, 0.35, 2.2, false, 'sports', 'Parcheggio di Piazza Verga'),
  curbSpawn(449.0, -1351.8, 453.9, -1296.0, 0.65, 2.2, false, 'motorcycle', 'Parcheggio di Piazza Verga'),
  // East parking curb (Via Orlando / Piazza Verga Est)
  curbSpawn(585.3, -1308.1, 574.9, -1377.0, 0.45, 2.2, false, 'van', 'Parcheggio di Piazza Verga'),
  curbSpawn(585.3, -1308.1, 574.9, -1377.0, 0.72, 2.2, false, 'carabinieri', 'Parcheggio di Piazza Verga · Carabinieri'),

  // ── 5. Parcheggio di Piazza Europa (entry carriageway, ring bays & Viale Ruggero di Lauria) ──
  // Wide Parcheggio Europa south carriageway approach (strictly south of Borghetto pit & east of Parco Ovest)
  curbSpawn(1724.8, -1626.8, 1756.0, -1633.6, 0.15, -2.6, false, 'lambo', 'Parcheggio di Piazza Europa'),
  curbSpawn(1724.8, -1626.8, 1756.0, -1633.6, 0.45, -2.6, false, 'gtr', 'Parcheggio di Piazza Europa'),
  curbSpawn(1724.8, -1626.8, 1756.0, -1633.6, 0.85, -2.6, false, 'sports', 'Parcheggio di Piazza Europa'),
  curbSpawn(1669.3, -1613.0, 1697.7, -1618.0, 0.55, 1.6, false, 'taxi', 'Parcheggio di Piazza Europa'),
  curbSpawn(1697.7, -1618.0, 1724.8, -1626.8, 0.50, 1.6, false, 'scooter', 'Parcheggio di Piazza Europa'),
  // Viale Ruggero di Lauria wide coastal bay flanking Piazza Europa
  curbSpawn(1772.1, -1708.8, 1765.0, -1740.7, 0.28, 3.6, false, 'bus', 'Parcheggio di Piazza Europa'),
  curbSpawn(1772.1, -1708.8, 1765.0, -1740.7, 0.72, 3.6, false, 'motorcycle', 'Parcheggio di Piazza Europa'),

  // ── 6. Busy Arterial Curbs (Bordi delle strade trafficate di Catania) ──
  // Corso Sicilia (primary boulevard east of Piazza Stesicoro, strictly outside Bellini pedestrian plaza)
  curbSpawn(-0.8, -589.5, 50.0, -593.4, 0.35, 3.0, false, 'bus', 'Corso Sicilia'),
  curbSpawn(-0.8, -589.5, 50.0, -593.4, 0.78, -3.0, true, 'taxi', 'Corso Sicilia'),
  curbSpawn(58.3, -594.1, 141.3, -600.7, 0.30, 3.0, false, 'van', 'Corso Sicilia'),
  curbSpawn(58.3, -594.1, 141.3, -600.7, 0.58, 3.0, false, 'ambulance', 'Corso Sicilia · Pronto Soccorso 118'),
  curbSpawn(58.3, -594.1, 141.3, -600.7, 0.65, -3.0, true, 'scooter', 'Corso Sicilia'),
  curbSpawn(58.3, -594.1, 141.3, -600.7, 0.88, 3.0, false, 'carabinieri', 'Corso Sicilia · Carabinieri'),

  // Via Vittorio Emanuele II Est (busy curb east of Piazza del Duomo, outside pedestrian zone)
  curbSpawn(85.3, -78.0, 137.2, -85.1, 0.40, 1.5, false, 'taxi', 'Via Vittorio Emanuele II'),
  curbSpawn(85.3, -78.0, 137.2, -85.1, 0.78, -1.5, true, 'scooter', 'Via Vittorio Emanuele II'),

  // Via Sant'Euplio (primary artery flanking east side of Villa Bellini, strictly outside park)
  curbSpawn(-194.0, -834.2, -196.1, -862.7, 0.50, 2.8, false, 'sedan', "Via Sant'Euplio"),
  curbSpawn(-196.1, -862.7, -200.1, -916.7, 0.65, -2.8, true, 'taxi', "Via Sant'Euplio"),

  // Via Umberto Primo (busy central primary boulevard)
  curbSpawn(307.2, -1066.1, 264.4, -1057.6, 0.45, 2.8, false, 'police', 'Via Umberto I · Polizia'),
  curbSpawn(264.4, -1057.6, 223.4, -1049.4, 0.55, -2.8, true, 'van', 'Via Umberto I'),

  // Viale XX Settembre & Corso Italia (real 1:1 OSM roadway curbs & controviali)
  corsoCurbSpawn(140, 3.0, true, 'taxi', 'Viale XX Settembre'),
  corsoCurbSpawn(330, -3.0, false, 'sedan', 'Viale XX Settembre'),
  corsoCurbSpawn(1040, 11.2, true, 'bus', 'Corso Italia'),
  corsoCurbSpawn(1165, -11.2, false, 'sports', 'Corso Italia'),
  corsoCurbSpawn(1285, 11.2, true, 'lambo', 'Corso Italia'),
  corsoCurbSpawn(1365, 11.2, true, 'sedan', 'Corso Italia'),
  corsoCurbSpawn(1440, 11.2, true, 'gtr', 'Corso Italia'),
  corsoCurbSpawn(1475, 11.2, true, 'firetruck', 'Corso Italia · Vigili del Fuoco 115'),
  corsoCurbSpawn(1560, -11.2, false, 'motorcycle', 'Corso Italia'),

  // Via Etnea Alta (north of Piazza Cavour / Il Borgo, primary roadway curb)
  curbSpawn(-335.2, -1935.1, -341.1, -1964.6, 0.50, 2.6, false, 'sedan', 'Via Etnea Alta'),

  // Lungomare di Catania (Viale Ruggero di Lauria & Viale Artale Alagona outer coastal curb)
  coastCurbSpawn(352, 3.6, false, 'scooter', 'Lungomare · Viale Ruggero di Lauria'),
  coastCurbSpawn(364, 3.6, false, 'motorcycle', 'Lungomare · Viale Ruggero di Lauria'),
  coastCurbSpawn(1210, 3.6, true, 'bus', 'Lungomare · Viale Artale Alagona'),
  coastCurbSpawn(1235, 3.6, false, 'gtr', 'Lungomare · Viale Artale Alagona'),
  coastCurbSpawn(1255, 3.6, false, 'lambo', 'Lungomare · Viale Artale Alagona'),

  // Zona Porto (heavy freight trucks, Vigili del Fuoco 115 & port bus strictly on real Via Cristoforo Colombo & Via Domenico Tempio)
  curbSpawn(71.7, 195.0, 100.4, 231.2, 0.50, 2.4, false, 'bus', 'Zona Porto · Via Cristoforo Colombo'),
  curbSpawn(71.7, 195.0, 100.4, 231.2, 0.82, -2.4, true, 'firetruck', 'Zona Porto · Vigili del Fuoco 115'),
  curbSpawn(309.2, 621.9, 301.4, 668.6, 0.40, 1.8, false, 'truck', 'Zona Porto · Via Cristoforo Colombo'),
  curbSpawn(309.2, 621.9, 301.4, 668.6, 0.80, -1.8, true, 'truck', 'Zona Porto · Via Cristoforo Colombo'),

  // Quartiere Cibali / Stadio Angelo Massimino (Via Maratona roadway curbs, strictly outside Piazza Spedini pedestrian forecourt)
  curbSpawn(-1459.6, -1343.6, -1434.3, -1348.6, 0.50, 1.8, false, 'bus', 'Stadio Massimino · Via Maratona'),
  curbSpawn(-1516.0, -1331.4, -1476.1, -1340.2, 0.35, 1.8, false, 'taxi', 'Stadio Massimino · Via Maratona'),
  curbSpawn(-1516.0, -1331.4, -1476.1, -1340.2, 0.72, -1.8, true, 'scooter', 'Stadio Massimino · Via Maratona'),
];
