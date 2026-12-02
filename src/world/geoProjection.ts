/**
 * Exact 1:1 Pure Geographic North WGS84 tangent-plane projection for Catania, Sicily.
 *
 * - Scale: 1.000 world unit = 1.000 real meter (TRUE 1:1 Google Maps / WGS84 scale)
 * - Orientation: Pure Geographic North (-Z = True North, +X = True East, northRotationRad = 0)
 * - Origin (0, 0): Piazza del Duomo (Fontana dell'Elefante · 37.502142° N, 15.087039° E)
 * - Real Via Etnea azimuth: ~13.3° West of True North (pointing NNW straight toward Mount Etna)
 *
 * Kept Three.js-free so it can be shared across runtime, build scripts, and unit tests.
 */

export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface WorldPoint {
  x: number;
  z: number;
}

export interface GeoControlPoint {
  id: string;
  name: string;
  lat: number;
  lon: number;
  worldX: number;
  worldZ: number;
}

export interface SimilarityCalibration {
  anchorAId: string;
  anchorBId: string;
  originLat: number;
  originLon: number;
  metersPerDegLat: number;
  metersPerDegLon: number;
  /** World units per real-world meter (exact 1.0 in 1:1 Catania world). */
  worldScale: number;
  /**
   * Clockwise rotation angle (radians) from true geographic North to game -Z.
   * Exact 0.0 in Pure Geographic North mode (-Z = True North, +X = True East).
   */
  northRotationRad: number;
  cosRot: number;
  sinRot: number;
  /** World coordinate corresponding to (originLat, originLon). */
  originX: number;
  originZ: number;
}

export interface ResidualReportItem {
  id: string;
  name: string;
  worldErrorUnits: number;
  realErrorMeters: number;
  dx: number;
  dz: number;
}

export interface CalibrationEvaluation {
  calibration: SimilarityCalibration;
  residuals: ResidualReportItem[];
  rmseUnits: number;
  rmseMeters: number;
  maxErrorMeters: number;
}

const DEG2RAD = Math.PI / 180;
const REF_LAT = 37.508; // Central Catania latitude for WGS84 local tangent plane

/** WGS84 meridional & parallel meters-per-degree at Catania's reference latitude. */
export const METERS_PER_DEG_LAT =
  111132.92 -
  559.82 * Math.cos(2 * REF_LAT * DEG2RAD) +
  1.175 * Math.cos(4 * REF_LAT * DEG2RAD);

export const METERS_PER_DEG_LON =
  111412.84 * Math.cos(REF_LAT * DEG2RAD) -
  93.5 * Math.cos(3 * REF_LAT * DEG2RAD);

/** Authoritative world origin (0, 0): Piazza del Duomo (Fontana dell'Elefante), Catania. */
export const DUOMO_ORIGIN_GEO: Readonly<GeoPoint> = {
  lat: 37.502142,
  lon: 15.087039,
} as const;

/** Exact 1:1 Pure Geographic North calibration (1 world unit = 1 meter, -Z = True North). */
export const PURE_NORTH_1TO1_CALIBRATION: SimilarityCalibration = {
  anchorAId: 'duomo',
  anchorBId: 'europa',
  originLat: DUOMO_ORIGIN_GEO.lat,
  originLon: DUOMO_ORIGIN_GEO.lon,
  metersPerDegLat: METERS_PER_DEG_LAT,
  metersPerDegLon: METERS_PER_DEG_LON,
  worldScale: 1.0,
  northRotationRad: 0.0,
  cosRot: 1.0,
  sinRot: 0.0,
  originX: 0.0,
  originZ: 0.0,
};

/**
 * Exact CCW yaw (radians, Three.js rotation.y) aligning a local -Z axis onto Catania's
 * real OpenStreetMap / Google Maps Via Etnea corridor (Piazza del Duomo -> Piazza Cavour / Il Borgo, ~10.4° W of North).
 */
export const VIA_ETNEA_YAW_RAD = Math.atan2(
  (DUOMO_ORIGIN_GEO.lon - 15.08352) * METERS_PER_DEG_LON,
  (37.51741 - DUOMO_ORIGIN_GEO.lat) * METERS_PER_DEG_LAT,
);

export const VIA_ETNEA_YAW_DEG = (VIA_ETNEA_YAW_RAD * 180) / Math.PI;

/** Verified OpenStreetMap / Google Maps WGS84 coordinates for key Catania squares & landmarks. */
export const CATANIA_GEO_ANCHORS = {
  duomo: { lat: 37.502142, lon: 15.087039 },
  universita: { lat: 37.503651, lon: 15.087162 },
  quattroCanti: { lat: 37.505230, lon: 15.086596 },
  stesicoro: { lat: 37.507425, lon: 15.085898 },
  villaBellini: { lat: 37.511011, lon: 15.083502 },
  roma: { lat: 37.513250, lon: 15.082890 },
  borgo: { lat: 37.517410, lon: 15.083522 },
  tondoGioeni: { lat: 37.526543, lon: 15.081560 },
  trento: { lat: 37.514055, lon: 15.089599 },
  verga: { lat: 37.514169, lon: 15.092868 },
  europa: { lat: 37.516953, lon: 15.106179 },
  castelloUrsino: { lat: 37.498925, lon: 15.084468 },
  benedettini: { lat: 37.504290, lon: 15.080450 },
  portaGaribaldi: { lat: 37.49968, lon: 15.07392 },
  teatroMassimo: { lat: 37.504160, lon: 15.089830 },
  stazioneCentrale: { lat: 37.506713, lon: 15.099929 },
  leCiminiere: { lat: 37.509094, lon: 15.102486 },
  portoCatania: { lat: 37.49650, lon: 15.09550 },
  ognina: { lat: 37.52680, lon: 15.11540 },
  stadioMassimino: { lat: 37.515280, lon: 15.072134 },
} as const;

export function projectWithCalibration(
  cal: SimilarityCalibration,
  lat: number,
  lon: number,
): WorldPoint {
  const e = (lon - cal.originLon) * cal.metersPerDegLon;
  const n = (lat - cal.originLat) * cal.metersPerDegLat;
  const rotE = e * cal.cosRot + n * cal.sinRot;
  const rotN = -e * cal.sinRot + n * cal.cosRot;
  return {
    x: cal.originX + rotE * cal.worldScale,
    z: cal.originZ - rotN * cal.worldScale,
  };
}

export function unprojectWithCalibration(
  cal: SimilarityCalibration,
  x: number,
  z: number,
): GeoPoint {
  const rotE = (x - cal.originX) / cal.worldScale;
  const rotN = (cal.originZ - z) / cal.worldScale;
  const e = rotE * cal.cosRot - rotN * cal.sinRot;
  const n = rotE * cal.sinRot + rotN * cal.cosRot;
  return {
    lat: cal.originLat + n / cal.metersPerDegLat,
    lon: cal.originLon + e / cal.metersPerDegLon,
  };
}

/** Exact 2-anchor conformal similarity calibration from anchor A and anchor B. */
export function calibrateFromTwoAnchors(
  anchorA: GeoControlPoint,
  anchorB: GeoControlPoint,
): SimilarityCalibration {
  const de = (anchorB.lon - anchorA.lon) * METERS_PER_DEG_LON;
  const dn = (anchorB.lat - anchorA.lat) * METERS_PER_DEG_LAT;
  const realDist = Math.hypot(de, dn);

  const dx = anchorB.worldX - anchorA.worldX;
  const dNorthGame = anchorA.worldZ - anchorB.worldZ; // North = -Z
  const worldDist = Math.hypot(dx, dNorthGame);

  const worldScale = worldDist / realDist;
  // Clockwise angle rotating real (east, north) onto game (x, -z)
  const northRotationRad = Math.atan2(dn, de) - Math.atan2(dNorthGame, dx);

  return {
    anchorAId: anchorA.id,
    anchorBId: anchorB.id,
    originLat: anchorA.lat,
    originLon: anchorA.lon,
    metersPerDegLat: METERS_PER_DEG_LAT,
    metersPerDegLon: METERS_PER_DEG_LON,
    worldScale,
    northRotationRad,
    cosRot: Math.cos(northRotationRad),
    sinRot: Math.sin(northRotationRad),
    originX: anchorA.worldX,
    originZ: anchorA.worldZ,
  };
}

function makeControlPoint(id: string, name: string, lat: number, lon: number): GeoControlPoint {
  const pt = projectWithCalibration(PURE_NORTH_1TO1_CALIBRATION, lat, lon);
  return {
    id,
    name,
    lat,
    lon,
    worldX: Math.round(pt.x * 100) / 100,
    worldZ: Math.round(pt.z * 100) / 100,
  };
}

/** Authoritative Google Maps WGS84 control points paired with their exact 1:1 True North world coordinates. */
export const GEO_CONTROL_POINTS: readonly GeoControlPoint[] = [
  makeControlPoint('duomo', 'Piazza del Duomo', CATANIA_GEO_ANCHORS.duomo.lat, CATANIA_GEO_ANCHORS.duomo.lon),
  makeControlPoint('roma', 'Piazza Roma (Corso Origin)', CATANIA_GEO_ANCHORS.roma.lat, CATANIA_GEO_ANCHORS.roma.lon),
  makeControlPoint('trento', 'Piazza Trento', CATANIA_GEO_ANCHORS.trento.lat, CATANIA_GEO_ANCHORS.trento.lon),
  makeControlPoint('verga', 'Piazza Giovanni Verga', CATANIA_GEO_ANCHORS.verga.lat, CATANIA_GEO_ANCHORS.verga.lon),
  makeControlPoint('europa', 'Piazza Europa', CATANIA_GEO_ANCHORS.europa.lat, CATANIA_GEO_ANCHORS.europa.lon),
] as const;

export function evaluateCalibration(
  cal: SimilarityCalibration,
  points: readonly GeoControlPoint[] = GEO_CONTROL_POINTS,
): CalibrationEvaluation {
  const residuals: ResidualReportItem[] = [];
  let sumSqUnits = 0;
  let sumSqMeters = 0;
  let maxErrorMeters = 0;

  for (const pt of points) {
    const p = projectWithCalibration(cal, pt.lat, pt.lon);
    const dx = p.x - pt.worldX;
    const dz = p.z - pt.worldZ;
    const worldErrorUnits = Math.hypot(dx, dz);
    const realErrorMeters = worldErrorUnits / cal.worldScale;
    sumSqUnits += worldErrorUnits * worldErrorUnits;
    sumSqMeters += realErrorMeters * realErrorMeters;
    if (realErrorMeters > maxErrorMeters) maxErrorMeters = realErrorMeters;
    residuals.push({
      id: pt.id,
      name: pt.name,
      worldErrorUnits,
      realErrorMeters,
      dx,
      dz,
    });
  }

  return {
    calibration: cal,
    residuals,
    rmseUnits: Math.sqrt(sumSqUnits / points.length),
    rmseMeters: Math.sqrt(sumSqMeters / points.length),
    maxErrorMeters,
  };
}

const PT_DUOMO = GEO_CONTROL_POINTS[0];
const PT_ROMA = GEO_CONTROL_POINTS[1];
const PT_EUROPA = GEO_CONTROL_POINTS[4];

export const CALIBRATION_DUOMO_EUROPA = evaluateCalibration(
  calibrateFromTwoAnchors(PT_DUOMO, PT_EUROPA),
);

export const CALIBRATION_ROMA_EUROPA = evaluateCalibration(
  calibrateFromTwoAnchors(PT_ROMA, PT_EUROPA),
);

/** Active 1:1 Pure Geographic North calibration (RMSE ~0 m across all Catania control points). */
export const ACTIVE_CALIBRATION_EVAL: CalibrationEvaluation = evaluateCalibration(
  PURE_NORTH_1TO1_CALIBRATION,
);

export const ACTIVE_CALIBRATION: SimilarityCalibration = PURE_NORTH_1TO1_CALIBRATION;

/** World units per real-world meter (exact 1.0 in 1:1 Catania world). */
export const WORLD_SCALE: number = ACTIVE_CALIBRATION.worldScale;

/** Clockwise rotation angle (radians) from True North to -Z (exact 0.0 = Pure Geographic North). */
export const NORTH_ROTATION_RAD: number = ACTIVE_CALIBRATION.northRotationRad;

/** Convert real-world WGS84 (lat, lon) into 1:1 Pure Geographic North Catania 3D world (x, z). */
export function latLonToWorld(lat: number, lon: number): WorldPoint {
  return projectWithCalibration(ACTIVE_CALIBRATION, lat, lon);
}

/** Convert 1:1 Pure Geographic North Catania 3D world (x, z) back into WGS84 (lat, lon). */
export function worldToLatLon(x: number, z: number): GeoPoint {
  return unprojectWithCalibration(ACTIVE_CALIBRATION, x, z);
}

/** Scale a real-world metric length (meters) into in-game world units (1:1 identity). */
export function metersToWorld(meters: number): number {
  return meters * WORLD_SCALE;
}

/** Scale an in-game world distance back into real-world meters (1:1 identity). */
export function worldToMeters(units: number): number {
  return units / WORLD_SCALE;
}

/**
 * Legacy ~1:2 rotated calibration (Piazza Roma -> Piazza Europa in the old Via-Etnea-aligned frame).
 * Used ONLY to faithfully unproject legacy OSM-derived polyline waypoints back to their true
 * WGS84 (lat, lon) and re-project them into 1:1 Pure Geographic North.
 */
const LEGACY_CORSO_ANGLE = (8.0 * Math.PI) / 180;
const LEGACY_EUROPA_X = Math.cos(LEGACY_CORSO_ANGLE) * 898.0;
const LEGACY_EUROPA_Z = -671.0 + Math.sin(LEGACY_CORSO_ANGLE) * 898.0;

export const LEGACY_CALIBRATION: SimilarityCalibration = calibrateFromTwoAnchors(
  {
    id: 'legacy_roma',
    name: 'Legacy Piazza Roma',
    lat: 37.5138,
    lon: 15.0837,
    worldX: 0.0,
    worldZ: -671.0,
  },
  {
    id: 'legacy_europa',
    name: 'Legacy Piazza Europa',
    lat: 37.5152,
    lon: 15.1072,
    worldX: LEGACY_EUROPA_X,
    worldZ: LEGACY_EUROPA_Z,
  },
);

/** Recover original WGS84 (lat, lon) from a legacy ~1:2 rotated world coordinate. */
export function legacyWorldToLatLon(oldX: number, oldZ: number): GeoPoint {
  return unprojectWithCalibration(LEGACY_CALIBRATION, oldX, oldZ);
}

/**
 * Convert a legacy ~1:2 rotated OSM waypoint [oldX, oldZ] into exact 1:1 Pure Geographic North [x, z]
 * by inverting the old similarity transform back to WGS84 and re-projecting at 1:1 True North.
 */
export function legacyWorldToGeoWorld(oldX: number, oldZ: number): [number, number] {
  const { lat, lon } = unprojectWithCalibration(LEGACY_CALIBRATION, oldX, oldZ);
  const p = projectWithCalibration(ACTIVE_CALIBRATION, lat, lon);
  return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
}
