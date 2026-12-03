import {
  createOrientedFrame,
  localToWorld,
  pointInPolygon2D,
  worldToLocal,
  type OrientedFrame,
  type Point2D,
} from '../orientedFrame';

/**
 * Pure Three.js-free spatial geometry, 1:1 polygons, ground elevations, and
 * multi-level Borghetto Europa (-1) + Torre Saracena mound + Deposito Locomotive
 * definitions for Piazza Europa & Punta Europa quadrant (Catania).
 *
 * Coordinate convention: 1 unit = 1 real meter, Pure Geographic North (-Z = North, +X = East).
 */

export const PIAZZA_EUROPA_ESPLANADE_Y = 0.36;
export const BORGHETTO_PIT_Y = -2.84;
export const TORRE_SARACENA_TOP_Y = 2.65;
export const PIAZZA_SCIASCIA_BASE_Y = 0.42;

/** West teardrop landscaped park enclosed by Piazza Europa roundabout carriageways. */
export const PIAZZA_EUROPA_PARCO_OVEST_POLYGON: readonly Point2D[] = [
  [1627.5, -1583.5],
  [1635.0, -1587.5],
  [1645.0, -1604.5],
  [1662.5, -1646.0],
  [1660.5, -1655.0],
  [1650.0, -1662.5],
  [1635.0, -1661.5],
  [1619.5, -1656.5],
  [1613.0, -1652.5],
  [1611.0, -1644.0],
  [1612.5, -1629.0],
  [1617.0, -1603.0],
  [1622.5, -1587.5],
] as const;

/**
 * Main eastern Piazza Europa esplanade (Fontana della Vela, Torre Saracena volcanic mound,
 * sunken Borghetto Europa (-1), and Parcheggio Europa portal) aligned cleanly inside
 * Viale Alcide De Gasperi (W) and SS114 Orientale Sicula (S/E).
 */
export const PIAZZA_EUROPA_EAST_POLYGON: readonly Point2D[] = [
  [1716.2, -1752.5],
  [1734.5, -1754.5],
  [1750.5, -1753.5],
  [1756.5, -1738.0],
  [1762.5, -1710.0],
  [1770.0, -1675.0],
  [1772.5, -1662.0],
  [1771.0, -1653.5],
  [1765.0, -1646.0],
  [1753.0, -1641.5],
  [1723.5, -1635.0],
  [1690.5, -1636.5],
  [1683.0, -1648.5],
  [1683.5, -1665.0],
  [1689.5, -1685.0],
  [1702.5, -1720.0],
] as const;

/**
 * Seaside Piazza Leonardo Sciascia & Bagnomaria promenade east of SS114 / Viale Ruggero di Lauria
 * overlooking the black volcanic Ionian shore.
 */
export const PIAZZA_SCIASCIA_POLYGON: readonly Point2D[] = [
  [1789.0, -1676.0],
  [1834.0, -1684.0],
  [1846.0, -1715.0],
  [1838.0, -1755.0],
  [1834.0, -1792.0],
  [1767.0, -1792.0],
  [1774.0, -1743.0],
  [1781.0, -1710.0],
] as const;

/** Exact L-shaped railway workshop shed ("Officine") of Deposito Locomotive di Catania (OSM way 57726170). */
export const DEPOSITO_OFFICINE_POLYGON: readonly Point2D[] = [
  [1744.4, -1597.1],
  [1776.5, -1549.8],
  [1781.4, -1542.7],
  [1731.8, -1509.3],
  [1702.4, -1552.5],
  [1687.3, -1542.3],
  [1683.8, -1547.5],
  [1679.7, -1553.5],
] as const;

export const DEPOSITO_ROTONDA_CENTER = { x: 1861.5, z: -1577.5 } as const;
export const DEPOSITO_ROTONDA_INNER_R = 24.5;
export const DEPOSITO_ROTONDA_OUTER_R = 54.5;
/** Semicircular roundhouse arc spans clockwise/CCW around East facing WSW toward the Officine yard. */
export const DEPOSITO_ROTONDA_ARC_START = -2.28; // rad (~ -130.6 deg)
export const DEPOSITO_ROTONDA_ARC_END = 2.74;   // rad (~ +157.0 deg)

function buildRoundhousePolygon(): readonly Point2D[] {
  const pts: Point2D[] = [];
  const stepsOuter = 18;
  const stepsInner = 14;
  for (let i = 0; i <= stepsOuter; i++) {
    const a = DEPOSITO_ROTONDA_ARC_START + (i / stepsOuter) * (DEPOSITO_ROTONDA_ARC_END - DEPOSITO_ROTONDA_ARC_START);
    pts.push([
      Math.round((DEPOSITO_ROTONDA_CENTER.x + Math.cos(a) * DEPOSITO_ROTONDA_OUTER_R) * 10) / 10,
      Math.round((DEPOSITO_ROTONDA_CENTER.z + Math.sin(a) * DEPOSITO_ROTONDA_OUTER_R) * 10) / 10,
    ]);
  }
  for (let i = stepsInner; i >= 0; i--) {
    const a = DEPOSITO_ROTONDA_ARC_START + (i / stepsInner) * (DEPOSITO_ROTONDA_ARC_END - DEPOSITO_ROTONDA_ARC_START);
    pts.push([
      Math.round((DEPOSITO_ROTONDA_CENTER.x + Math.cos(a) * DEPOSITO_ROTONDA_INNER_R) * 10) / 10,
      Math.round((DEPOSITO_ROTONDA_CENTER.z + Math.sin(a) * DEPOSITO_ROTONDA_INNER_R) * 10) / 10,
    ]);
  }
  return pts;
}

/** Exact semicircular C-shaped roundhouse ("Rotonda", OSM way 57726186) of Deposito Locomotive di Catania. */
export const DEPOSITO_ROTONDA_POLYGON: readonly Point2D[] = buildRoundhousePolygon();

/** Exact world center & radius of Fontana della Vela in Piazza Europa NW esplanade. */
export const FONTANA_VELA_CENTER = { x: 1719.0, z: -1728.0, radius: 6.4 } as const;

/** Exact OSM way 354417761 Garitta militare spagnola (Torre Saracena) & landscaped volcanic pine mound. */
export const TORRE_SARACENA_CENTER = {
  x: 1721.9,
  z: -1697.4,
  rx: 15.8,
  rz: 12.8,
  yaw: 0.18,
} as const;

/** Stazione Catania Europa passenger platform & rail track axis. */
export const STAZIONE_EUROPA_STATION = {
  x: 1652.8,
  z: -1423.2,
  railYaw: 0.28, // rail corridor runs NNE parallel to Stazione Europa & Officine
} as const;

/**
 * Oriented 2D frame centered on Borghetto Europa (-1) stepped courtyards (`yaw = +0.21 rad`
 * aligned directly to the real SS114 curve & subterranean shop pavilion way 410678018).
 */
export const BORGHETTO_FRAME: OrientedFrame = createOrientedFrame(1734.0, -1665.0, 0.21, 0, 0);

/**
 * Full open-air sunken pit cutout in `BORGHETTO_FRAME` local space (single concave polygon):
 *  - North-East amphitheater stairs (lx +4..+10, lz -23..-16)
 *  - Central-North courtyard (lx -12..+16, lz -16..-2)
 *  - South-East stepped courtyard (lx -4..+16, lz -2..+14)
 *  - West pedestrian access ramp (lx -26..-12, lz -10..-4)
 */
export const BORGHETTO_PIT_CUTOUT_LOCAL: readonly Point2D[] = [
  [-26.0, -10.0],
  [-12.0, -10.0],
  [-12.0, -16.0],
  [4.0, -16.0],
  [4.0, -23.0],
  [10.0, -23.0],
  [10.0, -16.0],
  [16.0, -16.0],
  [16.0, 14.0],
  [-4.0, 14.0],
  [-4.0, -2.0],
  [-12.0, -2.0],
  [-12.0, -4.0],
  [-26.0, -4.0],
] as const;

export const BORGHETTO_PIT_CUTOUT_WORLD: readonly Point2D[] = BORGHETTO_PIT_CUTOUT_LOCAL.map(([lx, lz]) => {
  const w = localToWorld(lx, lz, BORGHETTO_FRAME);
  return [Math.round(w.x * 100) / 100, Math.round(w.z * 100) / 100] as const;
});

/** World spawn / teleport coordinates for Piazza Europa key points. */
export const PIAZZA_EUROPA_TELEPORTS = {
  esplanade: { x: 1719.0, z: -1716.0 },
  borghettoFloor: localToWorld(3.0, -9.0, BORGHETTO_FRAME),
  parcoOvest: { x: 1632.0, z: -1626.0 },
  sciascia: { x: 1802.0, z: -1725.0 },
  deposito: { x: 1825.0, z: -1568.0 },
} as const;

/** Normalized elliptical distance from Torre Saracena summit (<= 1.0 is on the mound). */
export function torreSaracenaMoundFactor(x: number, z: number): number {
  const dx = x - TORRE_SARACENA_CENTER.x;
  const dz = z - TORRE_SARACENA_CENTER.z;
  const c = Math.cos(TORRE_SARACENA_CENTER.yaw);
  const s = Math.sin(TORRE_SARACENA_CENTER.yaw);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.hypot(lx / TORRE_SARACENA_CENTER.rx, lz / TORRE_SARACENA_CENTER.rz);
}

/** Exact walkable/drivable ground elevation across the Piazza Europa -> Punta Europa quadrant. */
export function piazzaEuropaGroundHeight(
  x: number,
  z: number,
  sidewalkY = 0.24,
  currentY?: number,
): number | null {
  // 1. Piazza Europa West Teardrop Park
  if (pointInPolygon2D(x, z, PIAZZA_EUROPA_PARCO_OVEST_POLYGON)) {
    return Math.max(sidewalkY + 0.10, 0.34);
  }

  // 2. East Piazza Europa (Fontana della Vela, Torre Saracena mound, Borghetto Europa -1)
  if (pointInPolygon2D(x, z, PIAZZA_EUROPA_EAST_POLYGON)) {
    // Torre Saracena terraced volcanic mound
    const moundR = torreSaracenaMoundFactor(x, z);
    if (moundR < 1.0) {
      if (moundR <= 0.42) return TORRE_SARACENA_TOP_Y;
      const t = 1 - (moundR - 0.42) / 0.58;
      const smooth = t * t * (3 - 2 * t);
      return PIAZZA_EUROPA_ESPLANADE_Y + (TORRE_SARACENA_TOP_Y - PIAZZA_EUROPA_ESPLANADE_Y) * smooth;
    }

    // Borghetto Europa (-1) open-air ramp, grand stairs & sunken courtyards
    const { lx, lz } = worldToLocal(x, z, BORGHETTO_FRAME);

    // West pedestrian ramp: lx -26 (top 0.36) -> lx -12 (bottom -2.84), lz -10..-4
    if (lx >= -26.2 && lx <= -11.8 && lz >= -10.0 && lz <= -4.0) {
      const t = Math.max(0, Math.min(1, (lx - -26.0) / 14.0));
      return PIAZZA_EUROPA_ESPLANADE_Y + (BORGHETTO_PIT_Y - PIAZZA_EUROPA_ESPLANADE_Y) * t;
    }

    // North-East grand stepped staircase: lz -23 (top 0.36) -> lz -16 (bottom -2.84), lx +4..+10
    if (lx >= 4.0 && lx <= 10.0 && lz >= -23.2 && lz <= -15.8) {
      const t = Math.max(0, Math.min(1, (lz - -23.0) / 7.0));
      return PIAZZA_EUROPA_ESPLANADE_Y + (BORGHETTO_PIT_Y - PIAZZA_EUROPA_ESPLANADE_Y) * t;
    }

    // Sunken -1 courtyard floor inside central-north & south-east open wells
    const inCentralWell = lx >= -12.2 && lx <= 16.2 && lz >= -16.2 && lz <= -1.8;
    const inSouthWell = lx >= -4.2 && lx <= 16.2 && lz >= -2.0 && lz <= 14.2;
    if (inCentralWell || inSouthWell) {
      // Allow standing on ground floor (-2.84) unless high above upper parapet deck
      if (currentY === undefined || currentY < 0.0) {
        return BORGHETTO_PIT_Y;
      }
      return BORGHETTO_PIT_Y;
    }

    return PIAZZA_EUROPA_ESPLANADE_Y;
  }

  // 3. Piazza Leonardo Sciascia & Bagnomaria coastal belvedere
  if (pointInPolygon2D(x, z, PIAZZA_SCIASCIA_POLYGON)) {
    // Slight raised Bagnomaria deck in northern half
    if (z <= -1738 && x >= 1776 && x <= 1814) {
      return PIAZZA_SCIASCIA_BASE_Y + 0.18;
    }
    return PIAZZA_SCIASCIA_BASE_Y;
  }

  // 4. Deposito Locomotive rail yard / roundhouse courtyard
  if (pointInPolygon2D(x, z, DEPOSITO_OFFICINE_POLYGON)) {
    return 0.16;
  }
  const distRotonda = Math.hypot(x - DEPOSITO_ROTONDA_CENTER.x, z - DEPOSITO_ROTONDA_CENTER.z);
  if (distRotonda <= DEPOSITO_ROTONDA_OUTER_R + 2.0) {
    // Turntable pit center at lower rail bed height (-0.28 m inside r <= 12.5 m)
    if (distRotonda <= 12.5) return -0.22;
    return 0.14;
  }

  // 5. Stazione Catania Europa passenger platform
  if (x >= 1644 && x <= 1664 && z >= -1465 && z <= -1395) {
    return 0.56;
  }

  return null;
}

/** High-precision Italian toponymy for Piazza Europa, Borghetto Europa, Sciascia & Deposito Locomotive. */
export function piazzaEuropaLocationName(x: number, z: number): string | null {
  if (pointInPolygon2D(x, z, PIAZZA_EUROPA_PARCO_OVEST_POLYGON)) {
    return 'Piazza Europa · Parco';
  }
  if (pointInPolygon2D(x, z, PIAZZA_EUROPA_EAST_POLYGON)) {
    if (Math.hypot(x - FONTANA_VELA_CENTER.x, z - FONTANA_VELA_CENTER.z) <= 18.0) {
      return 'Piazza Europa · Fontana della Vela';
    }
    if (torreSaracenaMoundFactor(x, z) <= 1.05) {
      return 'Torre Saracena · Piazza Europa';
    }
    const { lx, lz } = worldToLocal(x, z, BORGHETTO_FRAME);
    if (lx >= -26 && lx <= 18 && lz >= -23 && lz <= 16) {
      return 'Borghetto Europa · Piazza Europa';
    }
    return 'Piazza Europa';
  }
  if (pointInPolygon2D(x, z, PIAZZA_SCIASCIA_POLYGON)) {
    return z <= -1732
      ? 'Bagnomaria · Piazza Leonardo Sciascia'
      : 'Piazza Leonardo Sciascia · Lungomare';
  }
  if (
    pointInPolygon2D(x, z, DEPOSITO_OFFICINE_POLYGON) ||
    Math.hypot(x - DEPOSITO_ROTONDA_CENTER.x, z - DEPOSITO_ROTONDA_CENTER.z) <= DEPOSITO_ROTONDA_OUTER_R + 6
  ) {
    return 'Deposito Locomotive di Catania';
  }
  if (x >= 1638 && x <= 1668 && z >= -1480 && z <= -1390) {
    return 'Stazione Catania Europa (FS)';
  }
  return null;
}
