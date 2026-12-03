import {
  createOrientedFrame,
  pointInPolygon2D,
  type OrientedFrame,
  type Point2D,
} from '../orientedFrame';

const PLAZA_PAVE_Y = 0.42;

/**
 * Pure Three.js-free 1:1 OpenStreetMap spatial layout for Piazza Cavour ("Il Borgo"), Catania:
 *   - Trapezoidal historic garden strictly bounded by Via Etnea (E), Piazza Cavour Ovest (W),
 *     Piazza Cavour Nord (N), and the south transverse carriageway (S)
 *   - Exact 8 real OSM garden beds (WAYs 58898580, 58898584, 58898590, 815495679,
 *     58898594, 58898596, 419025265, 956957354)
 *   - Three curvilinear focal nodes: Fontana di Cerere (central), sculpted South Fountain,
 *     and North ornamental urn piazzetta
 *   - Historic Chiosco Bar del Borgo (WAY 696182240), Chiosco Nord (WAY 815495662),
 *     and Aitina AMT Kiosk (WAY 719042676)
 *   - Dedicated 1:1 footprints for Chiesa di Sant'Agata al Borgo (WAY 122664308) and
 *     Chiesa del Santissimo Sacramento al Borgo (WAY 89448759)
 *   - Ordered, walkable/drivable South Parking Apron + inner mask clipping raw OSM parking stubs
 *   - Via Etnea East diagonal parking promenade strip
 *
 * Coordinate convention: 1 world unit = 1 real meter, Pure Geographic North (-Z = North, +X = East).
 */

/** True OSM azimuth of Via Etnea along Piazza Cavour (+10.75 deg CCW from True North). */
export const CAVOUR_ETNEA_YAW_RAD = 0.1877;

/** Central Piazza Cavour / Fontana di Cerere exact 1:1 world anchor. */
export const FONTANA_CERERE_CENTER = { x: -323.1, z: -1705.2 } as const;

export const PIAZZA_CAVOUR_CENTER = { x: -323.1, z: -1705.2 } as const;

export const PIAZZA_CAVOUR_FRAME: OrientedFrame = createOrientedFrame(
  PIAZZA_CAVOUR_CENTER.x,
  PIAZZA_CAVOUR_CENTER.z,
  0,
  0,
  0,
);

/** South circular piazzetta center (WAY 419025265 / footway ring 403398638). */
export const PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER = { x: -320.6, z: -1680.0 } as const;

/** North circular piazzetta center (WAY 956957354 / footway ring 403398637). */
export const PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER = { x: -325.0, z: -1731.1 } as const;

/**
 * Exact 1:1 trapezoidal footprint of Piazza Cavour historic garden island,
 * inset cleanly inside the 4 perimeter roads:
 *   - North road (WAY 25429637 at z ≈ -1757.3)
 *   - West road (WAYs 591034494 / 1456276433 at x ≈ -352.2..-358.6)
 *   - East Via Etnea (WAY 23650657 at x ≈ -300.5..-284.7)
 *   - South garden road (WAY 23484860 at z ≈ -1648..-1663.9)
 */
export const PIAZZA_CAVOUR_GARDEN_POLYGON: readonly Point2D[] = [
  [-348.0, -1751.2],
  [-305.5, -1751.4],
  [-299.2, -1718.5],
  [-291.2, -1675.2],
  [-290.6, -1666.8],
  [-318.8, -1659.4],
  [-349.8, -1651.8],
  [-350.2, -1700.0],
] as const;

/**
 * Exact 8 real OpenStreetMap garden beds inside Piazza Cavour:
 *   0: SW quadrant lawn (WAY 58898580)
 *   1: SE quadrant lawn with Chiosco del Borgo corner notch (WAY 58898584)
 *   2: Central ring south crescent around Fontana di Cerere (WAY 58898590)
 *   3: Central ring north crescent around Fontana di Cerere (WAY 815495679)
 *   4: NE quadrant lawn (WAY 58898594)
 *   5: NW quadrant lawn (WAY 58898596)
 *   6: South circular piazzetta central bed (WAY 419025265)
 *   7: North circular piazzetta central bed (WAY 956957354)
 */
export const PIAZZA_CAVOUR_GARDEN_BEDS: readonly (readonly Point2D[])[] = [
  // 0: SW bed (WAY 58898580)
  [
    [-323.9, -1691.2],
    [-323.9, -1686.3],
    [-325.9, -1685.1],
    [-327.3, -1682.8],
    [-328.0, -1680.1],
    [-327.8, -1678.1],
    [-326.7, -1675.5],
    [-325.1, -1673.9],
    [-322.3, -1672.7],
    [-322.8, -1665.7],
    [-346.8, -1659.1],
    [-344.4, -1700.9],
    [-336.4, -1701.6],
    [-334.9, -1697.8],
    [-332.6, -1695.0],
    [-329.4, -1692.7],
    [-326.0, -1691.5],
  ],
  // 1: SE bed (WAY 58898584)
  [
    [-297.0, -1676.7],
    [-302.5, -1704.5],
    [-309.4, -1704.0],
    [-310.2, -1699.9],
    [-311.8, -1696.9],
    [-314.2, -1694.3],
    [-316.6, -1692.8],
    [-318.8, -1691.8],
    [-318.6, -1686.7],
    [-316.1, -1685.3],
    [-314.6, -1683.7],
    [-313.9, -1682.1],
    [-313.4, -1679.3],
    [-314.1, -1676.8],
    [-315.4, -1674.8],
    [-317.7, -1673.1],
    [-316.9, -1666.8],
    [-305.4, -1669.6],
    [-302.3, -1670.3],
    [-300.3, -1671.8],
    [-299.9, -1675.3],
  ],
  // 2: Central ring south crescent (WAY 58898590)
  [
    [-326.5, -1704.3],
    [-326.1, -1703.1],
    [-325.7, -1702.6],
    [-325.6, -1701.7],
    [-324.7, -1701.7],
    [-324.2, -1701.4],
    [-323.0, -1701.1],
    [-321.7, -1701.2],
    [-320.5, -1702.0],
    [-319.3, -1702.0],
    [-319.3, -1703.0],
    [-318.9, -1703.7],
    [-318.7, -1705.0],
    [-314.7, -1705.3],
    [-315.0, -1702.8],
    [-316.1, -1700.5],
    [-317.8, -1698.6],
    [-320.0, -1697.3],
    [-322.5, -1696.7],
    [-325.0, -1696.9],
    [-327.4, -1697.8],
    [-329.4, -1699.4],
    [-330.8, -1701.5],
    [-331.5, -1703.9],
  ],
  // 3: Central ring north crescent (WAY 815495679)
  [
    [-318.9, -1706.3],
    [-314.8, -1706.6],
    [-315.8, -1709.2],
    [-317.5, -1711.3],
    [-319.8, -1712.8],
    [-322.4, -1713.5],
    [-325.2, -1713.3],
    [-327.7, -1712.2],
    [-329.7, -1710.4],
    [-331.1, -1708.0],
    [-331.6, -1705.3],
    [-326.6, -1705.7],
    [-326.2, -1706.8],
    [-325.9, -1707.2],
    [-326.0, -1708.1],
    [-325.0, -1708.2],
    [-324.4, -1708.6],
    [-323.2, -1709.0],
    [-321.8, -1708.9],
    [-320.6, -1708.4],
    [-319.6, -1708.5],
    [-319.6, -1707.5],
  ],
  // 4: NE bed (WAY 58898594)
  [
    [-303.5, -1709.5],
    [-309.8, -1709.0],
    [-310.9, -1711.5],
    [-312.3, -1713.6],
    [-314.5, -1715.8],
    [-316.7, -1717.1],
    [-318.6, -1717.9],
    [-321.2, -1718.5],
    [-322.1, -1724.3],
    [-319.8, -1725.7],
    [-318.4, -1727.4],
    [-317.3, -1731.3],
    [-318.5, -1735.5],
    [-320.7, -1737.7],
    [-323.4, -1738.9],
    [-324.0, -1744.4],
    [-309.8, -1744.4],
  ],
  // 5: NW bed (WAY 58898596)
  [
    [-328.6, -1744.6],
    [-328.0, -1738.5],
    [-330.3, -1737.0],
    [-332.3, -1733.9],
    [-332.8, -1731.2],
    [-332.0, -1728.1],
    [-330.0, -1725.4],
    [-326.8, -1723.9],
    [-326.6, -1718.2],
    [-330.8, -1716.3],
    [-333.2, -1714.1],
    [-335.4, -1711.0],
    [-336.7, -1706.8],
    [-343.9, -1706.1],
    [-342.1, -1742.4],
    [-340.3, -1744.7],
  ],
  // 6: South circular piazzetta center (WAY 419025265)
  [
    [-321.0, -1682.1],
    [-322.3, -1681.3],
    [-322.7, -1679.8],
    [-322.0, -1678.5],
    [-320.5, -1678.0],
    [-319.2, -1678.6],
    [-318.6, -1679.9],
    [-319.0, -1681.3],
    [-320.3, -1682.1],
  ],
  // 7: North circular piazzetta center (WAY 956957354)
  [
    [-323.8, -1729.5],
    [-325.1, -1729.2],
    [-326.3, -1729.7],
    [-326.8, -1730.8],
    [-326.6, -1731.9],
    [-325.8, -1732.8],
    [-324.7, -1732.9],
    [-323.6, -1732.4],
    [-323.1, -1731.3],
    [-323.4, -1730.0],
  ],
] as const;

/**
 * Ordered, walkable/drivable Piazza Cavour South Parking Apron strictly bounded by:
 *   - North: south edge of carriageway WAY 23484860 (z ≈ -1646.5..-1656.5)
 *   - West: east curb of Piazza Cavour Ovest (WAY 177034761, x ≈ -355.5)
 *   - South: historic Via S. Nicolò al Borgo facade line (z ≈ -1622.0)
 *   - East: Confraternita / Chiesa del SS. Sacramento al Borgo west flank (x ≈ -311.0)
 */
export const PIAZZA_CAVOUR_SOUTH_PARKING_POLYGON: readonly Point2D[] = [
  [-354.5, -1643.5],
  [-310.5, -1652.8],
  [-309.5, -1636.5],
  [-312.0, -1623.5],
  [-355.5, -1622.5],
] as const;

/**
 * Surgical inner road mask clipping ONLY the raw OSM internal parking grid stubs
 * (WAYs 25924386, 815495672, 815495673, 815495674) inside the south parking apron
 * while keeping WAY 23484860 (south transverse street), WAY 177034761 (west street),
 * and Via Etnea 100% open and continuous!
 */
export const PIAZZA_CAVOUR_PARKING_INNER_ROAD_MASK: readonly Point2D[] = [
  [-353.5, -1644.8],
  [-314.0, -1651.5],
  [-312.5, -1625.2],
  [-354.0, -1624.5],
] as const;

/**
 * Via Etnea East diagonal parking & Jacaranda promenade island between Via Etnea
 * (WAY 23650657) and east service lane WAY 403398640 (containing Aitina AMT kiosk).
 */
export const PIAZZA_CAVOUR_ETNEA_EAST_STRIP_POLYGON: readonly Point2D[] = [
  [-294.5, -1750.5],
  [-272.2, -1750.5],
  [-265.2, -1686.0],
  [-279.6, -1678.5],
] as const;

// ═══════════════════════════════════════════════════════════════════════════
// HISTORIC KIOSKS (EXACT 1:1 OSM FOOTPRINTS)
// ═══════════════════════════════════════════════════════════════════════════

/** Chiosco Bar del Borgo di Consolo Luca (WAY 696182240, SE garden corner). */
export const CHIOSCO_BORGO_CENTER = { x: -297.6, z: -1673.6 } as const;
export const CHIOSCO_BORGO_POLYGON: readonly Point2D[] = [
  [-299.6, -1675.2],
  [-299.8, -1672.2],
  [-297.6, -1671.0],
  [-295.4, -1672.2],
  [-295.4, -1675.0],
  [-297.5, -1676.2],
] as const;

/** Compact north pavilion kiosk near Piazza Cavour Nord (WAY 815495662). */
export const CHIOSCO_NORD_CENTER = { x: -306.6, z: -1746.4 } as const;

/** Aitina AMT information kiosk on Via Etnea east parking strip (WAY 719042676). */
export const CHIOSCO_AITINA_CENTER = { x: -278.4, z: -1694.5 } as const;

// ═══════════════════════════════════════════════════════════════════════════
// TWO DEDICATED HISTORIC CHURCHES OF IL BORGO (EXACT 1:1 OSM FOOTPRINTS)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Chiesa di Sant'Agata al Borgo (1669/1709) — exact real OSM footprint WAY 122664308.
 * Faces South onto Piazza Cavour Nord (z = -1763.8), bell tower with octagonal spire on East flank.
 */
export const CHIESA_SANT_AGATA_BORGO_CENTER = { x: -331.3, z: -1785.5 } as const;
export const CHIESA_SANT_AGATA_BORGO_YAW = 0.0;
export const CHIESA_SANT_AGATA_BORGO_POLYGON: readonly Point2D[] = [
  [-335.0, -1797.4],
  [-335.3, -1769.7],
  [-341.4, -1769.5],
  [-341.5, -1763.7],
  [-321.6, -1763.8],
  [-321.3, -1781.9],
  [-321.1, -1801.7],
  [-322.8, -1804.8],
  [-325.5, -1806.7],
  [-328.2, -1807.2],
  [-331.4, -1806.2],
  [-334.0, -1803.6],
  [-335.1, -1800.5],
] as const;

/**
 * Chiesa del Santissimo Sacramento al Borgo — exact real OSM footprint WAY 89448759.
 * Stands at the SE corner along Via Etnea; slender campanile with polychrome pinnacle at NE corner.
 */
export const CHIESA_SS_SACRAMENTO_BORGO_CENTER = { x: -295.8, z: -1623.0 } as const;
/** Facade normal faces NNW toward Piazza Cavour (+0.258 rad CCW matching WAY 89448759). */
export const CHIESA_SS_SACRAMENTO_BORGO_YAW = 0.258;
export const CHIESA_SS_SACRAMENTO_BORGO_POLYGON: readonly Point2D[] = [
  [-288.1, -1617.9],
  [-292.5, -1634.1],
  [-289.2, -1635.1],
  [-290.6, -1639.8],
  [-305.3, -1635.9],
  [-301.3, -1621.6],
  [-298.9, -1613.6],
  [-297.2, -1613.8],
  [-294.9, -1606.3],
  [-286.3, -1607.3],
] as const;

// ═══════════════════════════════════════════════════════════════════════════
// SPATIAL QUERIES (GROUND ELEVATION, TOPONYMY & TELEPORTS)
// ═══════════════════════════════════════════════════════════════════════════

export function piazzaCavourGroundHeight(
  x: number,
  z: number,
  _sidewalkY: number,
): number | null {
  if (pointInPolygon2D(x, z, PIAZZA_CAVOUR_GARDEN_POLYGON)) {
    return PLAZA_PAVE_Y + 0.06;
  }
  if (pointInPolygon2D(x, z, PIAZZA_CAVOUR_ETNEA_EAST_STRIP_POLYGON)) {
    return PLAZA_PAVE_Y + 0.04;
  }
  if (pointInPolygon2D(x, z, PIAZZA_CAVOUR_SOUTH_PARKING_POLYGON)) {
    return PLAZA_PAVE_Y - 0.02;
  }
  return null;
}

export function piazzaCavourLocationName(x: number, z: number): string | null {
  if (pointInPolygon2D(x, z, CHIESA_SANT_AGATA_BORGO_POLYGON)) {
    return "Chiesa di Sant'Agata al Borgo · Piazza Cavour";
  }
  if (pointInPolygon2D(x, z, CHIESA_SS_SACRAMENTO_BORGO_POLYGON)) {
    return 'Chiesa del SS. Sacramento al Borgo · Via Etnea';
  }
  if (pointInPolygon2D(x, z, CHIOSCO_BORGO_POLYGON)) {
    return 'Chiosco Bar del Borgo · Piazza Cavour';
  }
  if (pointInPolygon2D(x, z, PIAZZA_CAVOUR_GARDEN_POLYGON)) {
    const dCerere = Math.hypot(x - FONTANA_CERERE_CENTER.x, z - FONTANA_CERERE_CENTER.z);
    if (dCerere < 15) return 'Piazza Cavour · Fontana di Cerere (Il Borgo)';
    return 'Piazza Cavour (Il Borgo)';
  }
  if (pointInPolygon2D(x, z, PIAZZA_CAVOUR_SOUTH_PARKING_POLYGON)) {
    return 'Piazza Cavour Sud · Piazzale Borgo';
  }
  if (pointInPolygon2D(x, z, PIAZZA_CAVOUR_ETNEA_EAST_STRIP_POLYGON)) {
    return 'Via Etnea · Piazza Cavour';
  }
  return null;
}

export const PIAZZA_CAVOUR_TELEPORTS = {
  cerere: { x: -323.1, z: -1693.5 },
  chioscoBorgo: { x: -292.8, z: -1668.5 },
  santAgataBorgo: { x: -331.3, z: -1756.5 },
  ssSacramentoBorgo: { x: -298.5, z: -1646.5 },
} as const;
