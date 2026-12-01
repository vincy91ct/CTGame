import { PLAZA, CATANIA_Z } from './duomoEtneaLayout';
import { CORSO_ORIGIN, CORSO_PLAZAS, corsoPoint } from './corsoItaliaLayout';

/**
 * Calibrated 2D conformal similarity projection between WGS84 (lat, lon)
 * and the Catania 3D game world coordinate system (North = -Z, East = +X).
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
  /** World units per real-world meter (~0.45-0.49 in the ~1:2 Catania world). */
  worldScale: number;
  /**
   * Clockwise rotation angle (radians) from true geographic North to game -Z (Via Etnea axis).
   * Positive because real Via Etnea runs ~13 deg W of North and is aligned to -Z in game.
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

const DUOMO_WORLD_X = (PLAZA.x0 + PLAZA.x1) * 0.5; // -7.0
const DUOMO_WORLD_Z = CATANIA_Z.duomoCenter; // -31.125
const TRENTO_WORLD = corsoPoint(CORSO_PLAZAS.trento.sCenter, 0);
const VERGA_WORLD = corsoPoint(CORSO_PLAZAS.verga.sCenter, 0);
const EUROPA_WORLD = corsoPoint(CORSO_PLAZAS.europa.sCenter, 0);

/** Real Catania control points paired with their authoritative in-game Hero Zone coordinates. */
export const GEO_CONTROL_POINTS: readonly GeoControlPoint[] = [
  {
    id: 'duomo',
    name: 'Piazza del Duomo',
    lat: 37.5024,
    lon: 15.087,
    worldX: DUOMO_WORLD_X,
    worldZ: DUOMO_WORLD_Z,
  },
  {
    id: 'roma',
    name: 'Piazza Roma (Corso Origin)',
    lat: 37.5138,
    lon: 15.0837,
    worldX: CORSO_ORIGIN.x,
    worldZ: CORSO_ORIGIN.z,
  },
  {
    id: 'trento',
    name: 'Piazza Trento',
    lat: 37.5136,
    lon: 15.0912,
    worldX: TRENTO_WORLD.x,
    worldZ: TRENTO_WORLD.z,
  },
  {
    id: 'verga',
    name: 'Piazza Giovanni Verga',
    lat: 37.5142,
    lon: 15.0958,
    worldX: VERGA_WORLD.x,
    worldZ: VERGA_WORLD.z,
  },
  {
    id: 'europa',
    name: 'Piazza Europa',
    lat: 37.5152,
    lon: 15.1072,
    worldX: EUROPA_WORLD.x,
    worldZ: EUROPA_WORLD.z,
  },
] as const;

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

// Compare Candidate 1 (Piazza Duomo + Piazza Europa) vs Candidate 2 (Piazza Roma + Piazza Europa)
const PT_DUOMO = GEO_CONTROL_POINTS[0];
const PT_ROMA = GEO_CONTROL_POINTS[1];
const PT_EUROPA = GEO_CONTROL_POINTS[4];

export const CALIBRATION_DUOMO_EUROPA = evaluateCalibration(
  calibrateFromTwoAnchors(PT_DUOMO, PT_EUROPA),
);

export const CALIBRATION_ROMA_EUROPA = evaluateCalibration(
  calibrateFromTwoAnchors(PT_ROMA, PT_EUROPA),
);

/** Automatically select the anchor pair with lower overall RMSE across all 5 Catania Hero control points. */
export const ACTIVE_CALIBRATION_EVAL: CalibrationEvaluation =
  CALIBRATION_ROMA_EUROPA.rmseMeters < CALIBRATION_DUOMO_EUROPA.rmseMeters
    ? CALIBRATION_ROMA_EUROPA
    : CALIBRATION_DUOMO_EUROPA;

export const ACTIVE_CALIBRATION: SimilarityCalibration = ACTIVE_CALIBRATION_EVAL.calibration;

/** World units per real-world meter (~0.453). */
export const WORLD_SCALE: number = ACTIVE_CALIBRATION.worldScale;

/** Clockwise rotation angle (radians) aligning true North to game -Z. */
export const NORTH_ROTATION_RAD: number = ACTIVE_CALIBRATION.northRotationRad;

/** Convert real-world WGS84 (lat, lon) into Catania 3D game world (x, z). */
export function latLonToWorld(lat: number, lon: number): WorldPoint {
  return projectWithCalibration(ACTIVE_CALIBRATION, lat, lon);
}

/** Convert Catania 3D game world (x, z) back into WGS84 (lat, lon). */
export function worldToLatLon(x: number, z: number): GeoPoint {
  return unprojectWithCalibration(ACTIVE_CALIBRATION, x, z);
}

/** Scale a real-world metric length (meters) into in-game world units. */
export function metersToWorld(meters: number): number {
  return meters * WORLD_SCALE;
}

/** Scale an in-game world distance back into real-world meters. */
export function worldToMeters(units: number): number {
  return units / WORLD_SCALE;
}
