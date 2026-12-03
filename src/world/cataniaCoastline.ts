/**
 * Authoritative 1:1 Catania Ionian Sea Coastline Profile (Pure Geographic North, meters).
 *
 * Single source of truth shared across:
 *  - 3D Ionian Sea mesh & coastal wave/foam GLSL shader (`IonianSea.ts`)
 *  - 3D Catania volcanic ground apron (`City.ts`)
 *  - Runtime OSM chunk & road validation (`osmCataniaStreamer.ts`)
 *  - Circular HUD minimap (`HUD.ts`)
 *  - Full-screen interactive Catania map (`CataniaFullMapModal.tsx`)
 *  - Automated map integrity tests (`cataniaMapIntegrity.test.ts`)
 *
 * Coordinate convention:
 *  - +X = East (toward the Ionian Sea)
 *  - -Z = North (toward Ognina / Scogliera / Cannizzaro)
 *  - +Z = South (toward Porto Sud / La Playa / Viale Presidente Kennedy)
 *
 * Control points are ordered strictly from South (+Z) to North (-Z).
 * For any world Z, `x <= coastXAtZ(z)` is dry land (Catania), and `x > coastXAtZ(z)` is the Ionian Sea.
 */

export type CoastPoint = readonly [number, number];

/**
 * Continuous real Catania shoreline control points [worldX, worldZ], ordered from South (+Z) to North (-Z).
 * Derived directly from the 1:1 OSM Catania coastal envelope (La Playa -> Porto Sud -> Porto di Catania ->
 * Via Dusmet -> Viale Africa -> San Giovanni Li Cuti -> Piazza Europa -> Piazza Nettuno -> Ognina ->
 * Scogliera Nord / Cannizzaro) with a natural ~20–30 m volcanic basalt / beach shoreline apron so ZERO
 * real roads or buildings fall into the sea.
 */
export const CATANIA_COASTLINE_POINTS: readonly CoastPoint[] = [
  // Far South extension beyond Playa
  [-240, 3600],
  [-190, 2600],
  // La Playa (Viale Presidente Kennedy ~100-130m golden sandy beach & pinewood, east of Viale Kennedy)
  [-185, 2400],
  [-165, 2150],
  [-145, 1900],
  [-115, 1650],
  // Transition from Playa to Porto Sud / Faro Biscari
  [-50, 1520],
  [20, 1410],
  [185, 1320],
  // Porto Sud / Via Domenico Tempio / Via Cristoforo Colombo quay
  [265, 1210],
  [295, 1020],
  [318, 820],
  [355, 620],
  [355, 450],
  [350, 260],
  // Porto di Catania waterfront (Via Graziella -> Archi della Marina -> Via Cardinale Dusmet)
  [555, 140],
  [735, 35],
  [808, -75],
  [892, -230],
  // Stazione Centrale / Via Sei Aprile -> Coastal Railway Fan -> Le Ciminiere -> Viale Africa
  [1245, -365],
  [1430, -475],
  [1525, -580],
  [1585, -680],
  [1618, -780],
  [1642, -880],
  [1678, -1020],
  [1712, -1140],
  [1742, -1240],
  [1758, -1320],
  [1848, -1420],
  // Punta Europa headland wrapping Deposito Locomotive di Catania roundhouse & coastal bunker
  [1956, -1525],
  [1964, -1580],
  [1918, -1650],
  // Piazza Leonardo Sciascia, Bagnomaria & San Giovanni Li Cuti black-sand crescent cove
  [1858, -1720],
  [1850, -1790],
  [1868, -1845],
  [1892, -1885],
  [1935, -1924],
  // Borgo San Giovanni Li Cuti promontory & Via S.G. Li Cuti -> Lido Bikini / Cocoa terrace
  [2085, -1942],
  [2246, -1958],
  [2265, -1992],
  [2304, -2030],
  [2342, -2065],
  // Lungomare (Viale Ruggero di Lauria -> Piazza Nettuno belvedere -> Viale Artale Alagona)
  [2492, -2165],
  [2615, -2280],
  [2665, -2370],
  [2665, -2465],
  [2645, -2565],
  [2610, -2745],
  [2575, -2915],
  // Porticciolo di Ognina east quay/pier & sheltered harbor inlet bay -> Punta Scogliera Nord
  [2556, -3060],
  [2492, -3144],
  [2315, -3198],
  [2265, -3236],
  [2532, -3254],
  [2910, -3264],
  [2945, -3280],
  [3042, -3415],
  [3192, -3555],
  [3440, -3620],
  [3600, -3670],
  // Cannizzaro / Via Angelo Musco
  [3835, -3775],
  [3920, -3960],
  [3985, -4160],
  [4150, -4270],
  [4220, -4500],
  [4300, -5200],
] as const;

/** Outer sea horizon boundary (+X east) used for sea/land polygon construction. */
export const CATANIA_SEA_FAR_EAST_X = 7600;
/** Outer inland western boundary (-X west) used for land apron polygon construction. */
export const CATANIA_LAND_FAR_WEST_X = -6200;

/**
 * Evaluate the eastern coastline X coordinate (in world meters) for any world Z coordinate.
 * Uses binary search over `CATANIA_COASTLINE_POINTS` (strictly descending in Z).
 * Values west of `coastXAtZ(z)` are dry land; values east of `coastXAtZ(z)` are Ionian Sea.
 */
export function coastXAtZ(z: number): number {
  const pts = CATANIA_COASTLINE_POINTS;
  const n = pts.length;
  if (z >= pts[0][1]) return pts[0][0];
  if (z <= pts[n - 1][1]) return pts[n - 1][0];

  // Binary search for index i such that pts[i][1] >= z >= pts[i + 1][1]
  let lo = 0;
  let hi = n - 2;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const z0 = pts[mid][1];
    const z1 = pts[mid + 1][1];
    if (z <= z0 && z >= z1) {
      const span = z0 - z1;
      const t = span > 1e-6 ? (z0 - z) / span : 0;
      return pts[mid][0] + (pts[mid + 1][0] - pts[mid][0]) * t;
    }
    if (z > z0) {
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return pts[n - 1][0];
}

/**
 * Signed horizontal distance from the Catania coastline:
 *  - Negative (< 0): inland (dry city ground)
 *  - Zero (0): right on the shoreline edge
 *  - Positive (> 0): out in the Ionian Sea
 */
export function signedCoastDistance(x: number, z: number): number {
  return x - coastXAtZ(z);
}

/**
 * Returns true if world point (x, z) lies in the Ionian Sea (east of the coastline).
 * Optional `margin` (> 0 shrinks dry land / expands sea test by `margin` meters;
 * < 0 requires being at least `|margin|` meters past the shoreline into water).
 */
export function isPointInSea(x: number, z: number, margin = 0): boolean {
  return x > coastXAtZ(z) - margin;
}

/**
 * Returns true if world point (x, z) lies strictly on dry land (at least `inlandBuffer` meters
 * west of the Ionian Sea coastline).
 */
export function isPointOnCataniaLand(x: number, z: number, inlandBuffer = 0): boolean {
  return x <= coastXAtZ(z) - inlandBuffer;
}

/**
 * Closed polygon tracing the Ionian Sea water surface east of the real Catania coastline.
 * Suitable for both 2D Canvas fill (minimap / full-screen map) and 3D shape generation.
 */
export function getCataniaSeaPolygon(farEastX = CATANIA_SEA_FAR_EAST_X): [number, number][] {
  const poly: [number, number][] = CATANIA_COASTLINE_POINTS.map(([x, z]) => [x, z]);
  const northZ = CATANIA_COASTLINE_POINTS[CATANIA_COASTLINE_POINTS.length - 1][1];
  const southZ = CATANIA_COASTLINE_POINTS[0][1];
  poly.push([farEastX, northZ]);
  poly.push([farEastX, southZ]);
  return poly;
}

/**
 * Closed polygon tracing the dry Catania landmass west of the real Ionian Sea coastline.
 * Used by `City.ts` to shape the volcanic terrain apron so land meets sea seamlessly with zero gaps.
 */
export function getCataniaLandPolygon(
  farWestX = CATANIA_LAND_FAR_WEST_X,
  coastOverlapM = 4,
): [number, number][] {
  const poly: [number, number][] = CATANIA_COASTLINE_POINTS.map(([x, z]) => [x + coastOverlapM, z]);
  const northZ = CATANIA_COASTLINE_POINTS[CATANIA_COASTLINE_POINTS.length - 1][1];
  const southZ = CATANIA_COASTLINE_POINTS[0][1];
  poly.push([farWestX, northZ]);
  poly.push([farWestX, southZ]);
  return poly;
}
