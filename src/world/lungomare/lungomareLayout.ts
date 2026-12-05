import { worldToLatLon } from '../geoProjection';
import { coastXAtZ } from '../cataniaCoastline';
import {
  createOrientedFrame,
  localRectToOBB,
  localToWorld,
  pointInPolygon2D,
  worldToLocal,
  type OBBData,
  type OrientedFrame,
  type Point2D,
} from '../orientedFrame';
import {
  piazzaEuropaGroundHeight,
  piazzaEuropaLocationName,
} from './piazzaEuropaLayout';

/**
 * Pure Three.js-free 1:1 Pure Geographic North layout for the entire Lungomare di Catania:
 *  - Piazza Leonardo Sciascia -> Spiaggia & Borgo San Giovanni Li Cuti
 *  - Viale Ruggero di Lauria, Pista Ciclabile Staffetta Partigiana & Etna lava promenade
 *  - Monumento ai Caduti (3-ring sunken exedra, twin split concrete vele, wavy western ribbon)
 *  - Lido Bikini / Cocoa Beach terrace & pool
 *  - Piazza Nettuno (garden parterres, Trident fountain, semicircular sea belvedere, Chioschi)
 *  - Viale Artale Alagona, Solarium Lauria & Solarium Nautico
 *  - Porticciolo di Ognina (Santuario, Torre di Lognina, Garitta, Piazza Mancini Battaglia, breakwaters & marina)
 *  - Scogliera Lavica Nord (Via Messina / Via Villini a Mare cliff lookouts)
 *
 * Coordinate convention: 1 world unit = 1 real meter, -Z = True North, +X = True East.
 */

export interface LungomareBox {
  id: string;
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  obb?: OBBData;
}

export interface SolariumSpec {
  id: string;
  name: string;
  wx: number;
  wz: number;
  /** Y-rotation aligning +X seaward & -Z along coast road tangent. */
  yaw: number;
  lengthAlong: number;
  depthSea: number;
  deckY: number;
  umbrellaCount: number;
}

export interface CoastalPresetCoord {
  id: string;
  name: string;
  category: string;
  pos: [number, number, number];
  target: [number, number, number];
  teleportPos: [number, number];
}

export interface PolylineProjection {
  s: number;
  totalLen: number;
  /** Signed lateral distance in meters (+ = right / seaward when traveling north along road). */
  lateral: number;
  dist: number;
  closestX: number;
  closestZ: number;
  dirX: number;
  dirZ: number;
  rightX: number;
  rightZ: number;
}

// ── 1. Exact 1:1 Real OSM Road, Cycleway & Street Polylines ─────────────────

/** Real 1:1 OSM centerline of Viale Ruggero di Lauria (Piazza Europa -> Piazza Nettuno). */
export const VIALE_RUGGERO_LAURIA_POINTS: readonly [number, number][] = [
  [1772.1, -1708.8],
  [1765.0, -1740.7],
  [1758.1, -1771.6],
  [1755.3, -1801.2],
  [1757.4, -1827.6],
  [1761.4, -1845.1],
  [1769.7, -1866.7],
  [1779.6, -1885.9],
  [1789.9, -1901.0],
  [1802.2, -1915.8],
  [1812.3, -1926.4],
  [1829.3, -1942.7],
  [1849.6, -1959.3],
  [1878.9, -1981.4],
  [1899.8, -1994.5],
  [1920.1, -2004.9],
  [1943.7, -2014.9],
  [1971.6, -2024.1],
  [2015.5, -2036.8],
  [2105.8, -2061.0],
  [2173.6, -2079.7],
  [2255.9, -2102.3],
  [2308.8, -2117.4],
  [2337.3, -2128.3],
  [2372.8, -2144.9],
  [2405.6, -2164.0],
  [2443.7, -2192.2],
  [2475.6, -2216.0],
  [2528.8, -2256.5],
  [2550.2, -2274.6],
  [2567.3, -2295.0],
  [2578.4, -2314.8],
  [2586.1, -2333.3],
  [2589.6, -2347.6],
] as const;

/** Real 1:1 OSM centerline of Viale Artale Alagona (Piazza Nettuno -> Piazza Mancini Battaglia). */
export const VIALE_ARTALE_ALAGONA_POINTS: readonly [number, number][] = [
  [2589.6, -2347.6],
  [2591.9, -2360.7],
  [2597.4, -2410.7],
  [2603.5, -2473.9],
  [2606.1, -2515.6],
  [2603.7, -2550.4],
  [2597.4, -2584.9],
  [2585.9, -2636.5],
  [2566.5, -2732.4],
  [2559.1, -2757.8],
  [2554.8, -2781.3],
  [2548.4, -2829.3],
  [2542.7, -2863.6],
  [2536.0, -2880.8],
  [2526.8, -2896.0],
  [2513.3, -2920.0],
  [2498.5, -2930.3],
  [2484.2, -2935.0],
  [2376.7, -2985.3],
  [2338.0, -3003.0],
  [2297.9, -3021.5],
  [2279.5, -3035.0],
  [2263.8, -3046.0],
  [2231.6, -3089.6],
] as const;

/** Real 1:1 OSM northern Lungomare curve through Ognina bay & Scogliera Nord. */
export const SCOGLIERA_NORD_POINTS: readonly [number, number][] = [
  [2231.6, -3089.6],
  [2218.4, -3094.5],
  [2207.3, -3149.6],
  [2199.9, -3187.8],
  [2193.2, -3244.6],
  [2191.6, -3267.7],
  [2195.9, -3287.5],
  [2207.2, -3307.1],
  [2226.1, -3327.1],
  [2256.2, -3344.6],
  [2309.7, -3374.1],
  [2362.3, -3400.5],
  [2406.6, -3415.5],
] as const;

/** Real 1:1 OSM Pista Ciclabile Staffetta Partigiana from Piazza Europa north to Scogliera Nord. */
export const PISTA_CICLABILE_LUNGOMARE_POINTS: readonly [number, number][] = [
  [1777.0, -1714.4],
  [1769.6, -1747.9],
  [1764.0, -1779.2],
  [1762.6, -1794.8],
  [1763.5, -1819.2],
  [1768.9, -1845.0],
  [1778.7, -1867.6],
  [1790.2, -1888.2],
  [1801.6, -1902.4],
  [1821.8, -1924.6],
  [1845.2, -1946.0],
  [1867.1, -1964.5],
  [1902.9, -1988.4],
  [1923.5, -1999.2],
  [1953.8, -2010.8],
  [2041.7, -2035.6],
  [2151.8, -2066.5],
  [2257.8, -2096.3],
  [2321.7, -2115.1],
  [2354.0, -2128.5],
  [2394.8, -2149.7],
  [2428.2, -2171.8],
  [2464.6, -2199.7],
  [2528.3, -2248.1],
  [2555.3, -2271.0],
  [2575.2, -2295.4],
  [2587.9, -2320.1],
  [2595.9, -2346.6],
  [2601.9, -2398.0],
  [2609.7, -2473.6],
  [2612.5, -2514.6],
  [2610.6, -2545.9],
  [2606.0, -2574.7],
  [2577.9, -2707.2],
  [2567.5, -2768.1],
  [2554.6, -2850.8],
  [2544.7, -2883.3],
  [2527.5, -2909.0],
  [2515.0, -2922.3],
  [2491.3, -2937.6],
  [2377.1, -2988.9],
  [2338.6, -3005.9],
  [2296.4, -3025.9],
  [2267.2, -3053.1],
  [2234.2, -3092.6],
  [2231.4, -3109.0],
  [2219.5, -3193.8],
  [2204.7, -3217.0],
  [2196.4, -3265.2],
  [2207.3, -3299.1],
  [2230.1, -3322.0],
  [2320.3, -3373.5],
  [2383.0, -3402.6],
  [2544.4, -3458.8],
  [2607.7, -3480.2],
  [2815.9, -3527.6],
  [2965.5, -3562.2],
  [2980.0, -3577.6],
  [3127.6, -3601.6],
  [3224.8, -3616.7],
] as const;

/** Real 1:1 OSM pedestrian coastal promenade & sidewalk curving along the Ionian cliff edge. */
export const LUNGOMARE_PROMENADE_POINTS: readonly [number, number][] = [
  [1784.0, -1716.0],
  [1776.5, -1749.0],
  [1770.8, -1780.0],
  [1769.6, -1808.5],
  [1773.2, -1836.0],
  [1782.0, -1862.5],
  [1794.2, -1884.0],
  [1808.0, -1901.0],
  [1826.5, -1920.5],
  [1848.5, -1939.5],
  [1876.0, -1924.0],
  [1896.5, -1921.5],
  [1922.5, -1944.0],
  [1944.0, -1959.0],
  [1985.5, -1971.5],
  [2035.0, -1982.5],
  [2083.5, -2002.0],
  [2161.5, -2020.0],
  [2205.0, -2035.5],
  [2248.0, -2056.5],
  [2282.0, -2082.0],
  [2328.0, -2109.5],
  [2374.0, -2131.0],
  [2419.0, -2158.0],
  [2454.0, -2185.0],
  [2544.9, -2254.5],
  [2567.6, -2276.7],
  [2585.0, -2303.0],
  [2598.7, -2336.6],
  [2608.2, -2403.9],
  [2615.0, -2473.4],
  [2617.9, -2518.1],
  [2612.8, -2569.6],
  [2582.9, -2709.5],
  [2573.0, -2769.0],
  [2561.5, -2844.3],
  [2552.7, -2882.7],
  [2531.9, -2915.6],
  [2517.1, -2929.1],
  [2518.9, -2968.8],
] as const;

/** Real 1:1 OSM Via San Giovanni Li Cuti waterfront street curving through Spiaggia Nera & Borgo Li Cuti. */
export const VIA_SAN_GIOVANNI_LI_CUTI_POINTS: readonly [number, number][] = [
  [1841.6, -1952.9],
  [1849.8, -1945.2],
  [1858.3, -1937.8],
  [1884.7, -1925.1],
  [1895.4, -1922.3],
  [1899.5, -1922.9],
  [1912.8, -1934.7],
  [1921.7, -1945.3],
  [1932.1, -1953.5],
  [1943.4, -1959.7],
  [1975.6, -1968.4],
  [1995.3, -1978.4],
  [2013.0, -1982.1],
  [2039.8, -1984.2],
  [2066.0, -1997.8],
  [2083.5, -2002.7],
  [2145.5, -2016.9],
  [2170.1, -2022.9],
  [2183.9, -2027.4],
  [2204.9, -2036.4],
  [2235.8, -2049.0],
  [2249.5, -2058.6],
] as const;

/** Continuous 1:1 curved Lungomare coastal road centerline (Piazza Europa -> Nettuno -> Ognina -> Scogliera Nord). */
export const LUNGOMARE_ROAD_WORLD_POINTS: [number, number][] = [
  ...VIALE_RUGGERO_LAURIA_POINTS.map(([x, z]): [number, number] => [x, z]),
  ...VIALE_ARTALE_ALAGONA_POINTS.slice(1).map(([x, z]): [number, number] => [x, z]),
  ...SCOGLIERA_NORD_POINTS.slice(1).map(([x, z]): [number, number] => [x, z]),
];

// ── 2. Exact 1:1 Landmark Polygons & Structural Way Coordinates ──────────────

/** Exact 1:1 L-shaped basalt jetty / Molo di San Giovanni Li Cuti (OSM WAY 29725188). */
export const LI_CUTI_MOLO_POINTS: readonly Point2D[] = [
  [2084.4, -1980.9],
  [2094.8, -1981.6],
  [2108.8, -1968.3],
  [2112.7, -1959.0],
  [2113.3, -1956.1],
  [2110.7, -1954.1],
  [2083.8, -1949.9],
  [2059.4, -1944.6],
  [2055.1, -1940.8],
  [2052.3, -1935.6],
  [2040.5, -1891.4],
  [2032.2, -1893.2],
  [2043.6, -1938.8],
  [2050.8, -1951.2],
  [2074.5, -1958.2],
  [2097.2, -1961.8],
  [2089.5, -1972.2],
] as const;

/** Exact crescent volcanic black-sand beach & timber boardwalk deck polygon at Spiaggia San Giovanni Li Cuti. */
export const LI_CUTI_BEACH_POLYGON: readonly Point2D[] = [
  [1850.0, -1942.0],
  [1858.0, -1936.0],
  [1894.5, -1920.5],
  [1912.5, -1933.5],
  [1923.5, -1945.0],
  [1942.5, -1957.0],
  [1974.0, -1963.5],
  [1978.0, -1948.0],
  [1940.0, -1926.0],
  [1906.0, -1892.0],
  [1878.0, -1894.0],
  [1856.0, -1922.0],
] as const;

/**
 * Combined mask polygon covering Spiaggia San Giovanni Li Cuti cove beach, boardwalk, and L-shaped basalt jetty
 * WITHOUT overlapping Borgo Li Cuti houses south/east of Via San Giovanni Li Cuti.
 */
export const LI_CUTI_WATERFRONT_MASK_POLYGON: readonly Point2D[] = [
  [1848.0, -1942.0],
  [1858.0, -1935.0],
  [1895.0, -1920.0],
  [1913.0, -1934.0],
  [1924.0, -1945.5],
  [1944.0, -1958.0],
  [1980.0, -1965.5],
  [2034.0, -1978.0],
  [2086.0, -1983.5],
  [2115.5, -1957.0],
  [2109.0, -1950.5],
  [2059.0, -1941.0],
  [2043.0, -1889.0],
  [2029.0, -1892.0],
  [2040.0, -1934.0],
  [1945.0, -1922.0],
  [1904.0, -1886.0],
  [1870.0, -1890.0],
] as const;

export const LI_CUTI_BEACH_CENTER = { x: 1922.0, z: -1924.0 } as const;

/** Diagonal wooden beach solarium deck photographed along Spiaggia San Giovanni Li Cuti. */
export const LI_CUTI_WOOD_DECK = {
  cx: 1954.0,
  cz: -1950.0,
  length: 28.0,
  width: 6.4,
  yaw: -0.34,
  y: 0.12,
} as const;

/** Cutilisci seaside trattoria pergola overlooking the cove beside Via San Giovanni Li Cuti. */
export const CUTILISCI_PERGOLA = {
  x: 1998.0,
  z: -1975.0,
  yaw: -0.32,
} as const;

/**
 * Real 1:1 Monumento ai Caduti triangular-trapezoid landscaped memorial precinct
 * enclosing OSM gardens WAY 411222801 + WAY 411222805, the 3-ring sunken exedra,
 * twin split soaring concrete vele (WAY 29731840), and the serpentine wavy ribbon (WAY 61433132).
 * Strictly bounded by Viale Ruggero di Lauria (N), Via S. Giovanni Li Cuti (S), and Lido parking (E).
 */
export const MONUMENTO_CADUTI_POLYGON: readonly Point2D[] = [
  [2146.5, -2062.0],
  [2227.5, -2083.0],
  [2237.0, -2054.5],
  [2201.0, -2036.5],
  [2173.0, -2026.5],
  [2152.0, -2022.5],
  [2142.0, -2046.0],
] as const;

/** Exact center & radii of the 3-ring sunken travertine Exedra of Monumento ai Caduti. */
export const MONUMENTO_EXEDRA = {
  x: 2198.4,
  z: -2054.5,
  rOuter: 15.2,
  rMid: 11.4,
  rInner: 7.4,
  pitY: -1.12,
  rimY: 0.56,
} as const;

/** Real OSM outline of the split concrete Vele prow on the southern arc of Monumento ai Caduti (WAY 29731840). */
export const MONUMENTO_VELE_FOOTPRINT: readonly Point2D[] = [
  [2188.1, -2047.3],
  [2189.2, -2045.4],
  [2190.6, -2043.8],
  [2192.3, -2042.4],
  [2194.2, -2041.3],
  [2196.2, -2040.6],
  [2198.3, -2040.2],
  [2200.5, -2040.1],
  [2202.6, -2040.4],
  [2204.6, -2041.1],
  [2206.6, -2042.1],
  [2208.3, -2043.4],
  [2209.7, -2045.0],
  [2210.9, -2046.8],
  [2211.7, -2048.8],
  [2212.2, -2050.9],
  [2208.0, -2053.0],
  [2202.7, -2046.7],
  [2198.2, -2047.6],
  [2195.3, -2050.9],
  [2190.7, -2048.9],
] as const;

/** Serpentine wavy concrete arcade ribbon snaking westward from Monumento ai Caduti exedra (WAY 61433132). */
export const MONUMENTO_RIBBON_SPINE: readonly [number, number][] = [
  [2186.2, -2052.2],
  [2183.4, -2051.2],
  [2181.2, -2049.6],
  [2178.4, -2049.0],
  [2175.8, -2049.2],
  [2173.0, -2048.2],
  [2170.5, -2047.4],
  [2168.0, -2048.2],
  [2165.4, -2049.2],
  [2162.6, -2048.0],
  [2160.2, -2044.8],
  [2159.4, -2039.8],
  [2162.8, -2035.6],
  [2170.6, -2033.2],
  [2178.6, -2034.2],
] as const;

/** Adjacent coastal Lido Bikini / Lido Cocoa Beach terraced promenade & turquoise pool east of Monumento. */
export const LIDO_COCOA_POLYGON: readonly Point2D[] = [
  [2268.0, -2078.0],
  [2304.0, -2094.0],
  [2336.0, -2062.0],
  [2314.0, -2038.0],
  [2292.0, -2046.0],
] as const;

export const LIDO_COCOA_POOL = {
  x: 2303.5,
  z: -2064.0,
  w: 16.0,
  d: 8.5,
  yaw: 0.42,
} as const;

/** Exact 1:1 Piazza Nettuno landscaped coastal park perimeter (OSM garden ways 411222819..838). */
export const PIAZZA_NETTUNO_POLYGON: readonly Point2D[] = [
  [2543.5, -2358.5],
  [2584.5, -2355.5],
  [2595.0, -2466.5],
  [2552.5, -2471.0],
  [2545.5, -2420.0],
] as const;

/** Real 1:1 OSM garden parterre polygons inside Piazza Nettuno. */
export const PIAZZA_NETTUNO_PARTERRES: readonly (readonly Point2D[])[] = [
  [[2575.0, -2402.7], [2586.3, -2401.4], [2584.4, -2382.5], [2566.6, -2387.7]],
  [[2568.0, -2435.0], [2555.1, -2444.9], [2553.0, -2425.4], [2566.9, -2424.0]],
  [[2582.4, -2439.4], [2578.9, -2445.6], [2590.4, -2442.7], [2588.3, -2421.8], [2573.5, -2423.3], [2571.2, -2434.6]],
  [[2567.4, -2372.3], [2566.2, -2360.6], [2582.0, -2359.0], [2584.0, -2378.7], [2571.6, -2379.7], [2574.4, -2374.5]],
  [[2564.4, -2373.4], [2560.1, -2361.2], [2546.7, -2362.6], [2549.4, -2386.5], [2559.8, -2382.6], [2558.9, -2375.4]],
  [[2579.4, -2448.8], [2591.1, -2449.6], [2592.5, -2464.3], [2581.7, -2465.5]],
  [[2557.5, -2468.0], [2555.5, -2449.2], [2566.2, -2442.1], [2567.7, -2454.2], [2576.1, -2449.2], [2575.9, -2466.1]],
] as const;

export const PIAZZA_NETTUNO_CENTER = {
  x: 2568.5,
  z: -2414.5,
  fountainX: 2568.5,
  fountainZ: -2414.5,
  belvedereX: 2617.0,
  belvedereZ: -2414.0,
  belvedereRadius: 21.5,
  chioscoBelvedereX: 2628.0,
  chioscoBelvedereZ: -2366.3,
} as const;

/** Exact 1:1 Porticciolo & Santuario di Ognina polygon wrapping Santuario, Torre, Garitta, Chiosco & marina basin. */
export const OGNINA_WATERFRONT_POLYGON: readonly Point2D[] = [
  [2323.0, -2907.0],
  [2362.0, -2907.0],
  [2375.0, -2945.0],
  [2538.0, -2931.0],
  [2548.0, -3060.0],
  [2482.0, -3152.0],
  [2365.0, -3142.0],
  [2350.0, -3012.0],
  [2324.0, -2952.0],
] as const;

export const OGNINA_SPECS = {
  santuario: { x: 2336.4, z: -2929.3, yaw: -0.145 },
  torreLognina: { x: 2352.2, z: -2928.6, r: 4.3 },
  garittaSpagnola: { x: 2530.0, z: -2941.5, yaw: 0.03 },
  chioscoSantaMaria: { x: 2347.2, z: -2986.7 },
  piazzaMancini: { x: 2231.6, z: -3089.6, r: 9.2 },
  quayCenter: { x: 2502.0, z: -3042.0 },
  northPierTips: [
    [2518.5, -2992.0],
    [2525.8, -3050.0],
    [2470.3, -3141.7],
  ] as const,
  breakwaterArm: [
    [2525.8, -3050.0],
    [2498.0, -3104.0],
    [2470.3, -3141.7],
    [2435.0, -3138.0],
  ] as const,
  innerQuayLine: [
    [2376.0, -3009.0],
    [2440.0, -3007.0],
    [2514.0, -3000.0],
    [2519.0, -3054.0],
    [2468.0, -3134.0],
  ] as const,
  harborCenter: { x: 2436.0, z: -3072.0 },
} as const;

/** Real-aligned wooden coastal Solarium sunbathing decks anchored flush onto the lava seawalls. */
export const LUNGOMARE_SOLARIUMS: readonly SolariumSpec[] = [
  {
    id: 'solarium_lauria',
    name: 'Solarium Lungomare (Viale Ruggero di Lauria)',
    wx: 2501.0,
    wz: -2206.0,
    yaw: -0.89,
    lengthAlong: 40.0,
    depthSea: 17.5,
    deckY: 0.52,
    umbrellaCount: 8,
  },
  {
    id: 'solarium_nautico',
    name: 'Solarium Nautico (Viale Artale Alagona)',
    wx: 2588.0,
    wz: -2718.0,
    yaw: 0.21,
    lengthAlong: 44.0,
    depthSea: 18.5,
    deckY: 0.52,
    umbrellaCount: 10,
  },
] as const;

/** Station metadata exported for labels, lighting, teleports, and diagnostics. */
export const LUNGOMARE_STATIONS = {
  sanGiovanniLiCuti: {
    name: 'Borgo Marinaro di San Giovanni Li Cuti',
    x: 1922.0,
    z: -1924.0,
    zCenter: -1924.0,
    beachY: -0.68,
    moloY: 0.68,
  },
  piazzaEuropa: {
    name: 'Piazza Europa · Borghetto Europa',
    x: 1730.0,
    z: -1692.0,
    centerX: 1730.0,
    centerZ: -1692.0,
    belvedereX: 1785.0,
    belvedereZ: -1692.0,
  },
  monumentoCaduti: {
    name: 'Monumento ai Caduti · Lungomare',
    x: MONUMENTO_EXEDRA.x,
    z: MONUMENTO_EXEDRA.z,
    zCenter: MONUMENTO_EXEDRA.z,
    plazaY: 0.42,
  },
  piazzaNettuno: {
    name: 'Piazza Nettuno · Lungomare',
    x: PIAZZA_NETTUNO_CENTER.x,
    z: PIAZZA_NETTUNO_CENTER.z,
    zCenter: PIAZZA_NETTUNO_CENTER.z,
    plazaY: 0.36,
  },
  vialeArtaleAlagona: {
    name: 'Viale Artale Alagona (Lungomare Ognina)',
    zMin: -3089.6,
    zMax: -2410.0,
  },
  porticcioloOgnina: {
    name: 'Porticciolo di Ognina · Piazza Mancini Battaglia',
    x: OGNINA_SPECS.harborCenter.x,
    z: OGNINA_SPECS.harborCenter.z,
    zCenter: OGNINA_SPECS.harborCenter.z,
    manciniX: OGNINA_SPECS.piazzaMancini.x,
    manciniZ: OGNINA_SPECS.piazzaMancini.z,
    quayY: 0.56,
    breakwaterY: 0.96,
    jettyY: -0.58,
  },
  scoglieraNord: {
    name: 'Scogliera Lavica di Catania · Via Messina',
    zMin: -3415.5,
    zMax: -3095.0,
  },
} as const;

export const LUNGOMARE_METRICS = {
  roadWidth: 9.6,
  cycleLaneWidth: 2.4,
  promenadeWidth: 4.0,
  seaMeanY: -1.18,
  zSouthEnd: -1708.8,
  zNorthEnd: -3415.5,
  roadY: 0.058,
  cycleY: 0.25,
  promenadeY: 0.28,
} as const;

// ── 3. Polyline Sampling & Curved Coordinate Math ────────────────────────────

/** Project world point (wx, wz) onto an arbitrary open polyline with smooth tangent & lateral offset. */
export function projectPointToPolyline(
  wx: number,
  wz: number,
  pts: readonly (readonly [number, number])[],
): PolylineProjection {
  let bestDistSq = Infinity;
  let bestS = 0;
  let bestX = pts[0][0];
  let bestZ = pts[0][1];
  let bestDirX = 0;
  let bestDirZ = -1;
  let accumS = 0;

  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0];
    const az = pts[i][1];
    const bx = pts[i + 1][0];
    const bz = pts[i + 1][1];
    const dx = bx - ax;
    const dz = bz - az;
    const segLenSq = dx * dx + dz * dz;
    const segLen = Math.sqrt(segLenSq);
    if (segLen < 1e-6) continue;

    let t = ((wx - ax) * dx + (wz - az) * dz) / segLenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const cx = ax + dx * t;
    const cz = az + dz * t;
    const dSq = (wx - cx) * (wx - cx) + (wz - cz) * (wz - cz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestS = accumS + t * segLen;
      bestX = cx;
      bestZ = cz;
      bestDirX = dx / segLen;
      bestDirZ = dz / segLen;
    }
    accumS += segLen;
  }

  // Right-hand (seaward when traveling north along Catania coast) normal = (-dirZ, dirX)
  const rightX = -bestDirZ;
  const rightZ = bestDirX;
  const lateral = (wx - bestX) * rightX + (wz - bestZ) * rightZ;

  return {
    s: bestS,
    totalLen: accumS,
    lateral,
    dist: Math.sqrt(bestDistSq),
    closestX: bestX,
    closestZ: bestZ,
    dirX: bestDirX,
    dirZ: bestDirZ,
    rightX,
    rightZ,
  };
}

/** Sample [x, z] & right-hand seaward normal along a polyline at arc length s (meters). */
export function samplePolylineAtArcLength(
  pts: readonly (readonly [number, number])[],
  sTarget: number,
): { x: number; z: number; dirX: number; dirZ: number; rightX: number; rightZ: number; yaw: number } {
  let accum = 0;
  const clampedS = Math.max(0, sTarget);
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0];
    const az = pts[i][1];
    const bx = pts[i + 1][0];
    const bz = pts[i + 1][1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) continue;
    if (accum + len >= clampedS || i === pts.length - 2) {
      const t = Math.max(0, Math.min(1, (clampedS - accum) / len));
      const dirX = dx / len;
      const dirZ = dz / len;
      const rightX = -dirZ;
      const rightZ = dirX;
      return {
        x: ax + dx * t,
        z: az + dz * t,
        dirX,
        dirZ,
        rightX,
        rightZ,
        yaw: -Math.atan2(dirX, -dirZ),
      };
    }
    accum += len;
  }
  return { x: pts[0][0], z: pts[0][1], dirX: 0, dirZ: -1, rightX: 1, rightZ: 0, yaw: 0 };
}

/** Total arc length (meters) of a polyline. */
export function polylineLength(pts: readonly (readonly [number, number])[]): number {
  let len = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    len += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  }
  return len;
}

/**
 * Sample X coordinate on a mostly N-S polyline at a given Z (for quick Z-indexed road lookups).
 */
export function sampleRoadXAtZ(z: number): number {
  const pts = LUNGOMARE_ROAD_WORLD_POINTS;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    if ((z <= z0 && z >= z1) || (z >= z0 && z <= z1)) {
      const span = z1 - z0;
      const t = Math.abs(span) > 1e-4 ? (z - z0) / span : 0;
      return x0 + (x1 - x0) * t;
    }
  }
  return pts[pts.length - 1][0];
}

// ── 4. Identity / Compatibility Exported Frame & Exclusion Boxes ────────────

/** Identity world frame (all coastal builders now build directly in exact 1:1 world space). */
export const LUNGOMARE_FRAME: OrientedFrame = createOrientedFrame(0, 0, 0, 0, 0);

export function lungomareLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  return localToWorld(lx, lz, LUNGOMARE_FRAME);
}

export function lungomareWorldToLocal(wx: number, wz: number): { x: number; z: number } {
  const loc = worldToLocal(wx, wz, LUNGOMARE_FRAME);
  return { x: loc.lx, z: loc.lz };
}

function makeWorldAABBExclusion(id: string, name: string, poly: readonly Point2D[]): LungomareBox {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const obb = localRectToOBB(minX, maxX, minZ, maxZ, LUNGOMARE_FRAME);
  return { id, name, minX, maxX, minZ, maxZ, obb };
}

export const LUNGOMARE_EXCLUSION_BOXES: readonly LungomareBox[] = [
  makeWorldAABBExclusion('san_giovanni_li_cuti', LUNGOMARE_STATIONS.sanGiovanniLiCuti.name, LI_CUTI_WATERFRONT_MASK_POLYGON),
  makeWorldAABBExclusion('monumento_caduti', LUNGOMARE_STATIONS.monumentoCaduti.name, MONUMENTO_CADUTI_POLYGON),
  makeWorldAABBExclusion('piazza_nettuno', LUNGOMARE_STATIONS.piazzaNettuno.name, PIAZZA_NETTUNO_POLYGON),
  makeWorldAABBExclusion('ognina', LUNGOMARE_STATIONS.porticcioloOgnina.name, OGNINA_WATERFRONT_POLYGON),
] as const;

// ── 5. Exact 1:1 Camera Presets & Teleports ─────────────────────────────────

export const LUNGOMARE_CAMERA_PRESETS: readonly CoastalPresetCoord[] = [
  {
    id: 'piazza_europa',
    name: 'Piazza Europa & Borghetto Europa',
    category: 'Lungomare',
    pos: [1814, 34, -1596],
    target: [1736, 2, -1686],
    teleportPos: [1718, -1716],
  },
  {
    id: 'san_giovanni_li_cuti',
    name: 'San Giovanni Li Cuti (Spiaggia Nera)',
    category: 'Lungomare',
    pos: [2045, 30, -1870],
    target: [1942, 1, -1940],
    teleportPos: [1895, -1924],
  },
  {
    id: 'monumento_caduti',
    name: 'Monumento ai Caduti · Viale R. di Lauria',
    category: 'Lungomare',
    pos: [2236, 36, -2112],
    target: [2194, 4, -2050],
    teleportPos: [2182, -2062],
  },
  {
    id: 'piazza_nettuno_solarium',
    name: 'Piazza Nettuno, Caduti & Solarium',
    category: 'Lungomare',
    pos: [2648, 36, -2348],
    target: [2574, 3, -2414],
    teleportPos: [2560, -2415],
  },
  {
    id: 'ognina',
    name: 'Porticciolo di Ognina & Scogliera',
    category: 'Lungomare',
    pos: [2540, 44, -2950],
    target: [2412, 3, -3040],
    teleportPos: [2368, -2992],
  },
] as const;

// ── 6. Exact 1:1 Ground Height & Toponymy Resolvers ──────────────────────────

function inSolariumRect(wx: number, wz: number, sol: SolariumSpec): boolean {
  const dx = wx - sol.wx;
  const dz = wz - sol.wz;
  const c = Math.cos(sol.yaw);
  const s = Math.sin(sol.yaw);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.abs(lx) <= sol.depthSea * 0.5 + 1.5 && Math.abs(lz) <= sol.lengthAlong * 0.5 + 1.5;
}

/** Exact 1:1 world-space ground height resolver across Piazza Europa, Li Cuti, Caduti, Nettuno & Ognina. */
export function lungomareGroundHeight(
  wx: number,
  wz: number,
  sidewalkY = 0.24,
  currentY?: number,
): number | null {
  if (wx < 1580 || wz > -1360 || wz < -4500) return null;

  const euY = piazzaEuropaGroundHeight(wx, wz, sidewalkY, currentY);
  if (euY !== null) return euY;

  // 1. Solarium Lauria, Solarium Nautico & Scogliera Nord wooden cliff decks
  for (const sol of LUNGOMARE_SOLARIUMS) {
    if (inSolariumRect(wx, wz, sol)) {
      return sol.deckY;
    }
  }
  for (const sz of [-3280, -3520, -3780, -4080, -4340]) {
    if (Math.abs(wz - sz) <= 12.2 && Math.abs(wx - (coastXAtZ(sz) - 3.0)) <= 8.2) {
      return 1.08;
    }
  }

  // 2. Spiaggia Nera, timber deck & L-shaped Molo at San Giovanni Li Cuti
  if (pointInPolygon2D(wx, wz, LI_CUTI_MOLO_POINTS)) {
    return LUNGOMARE_STATIONS.sanGiovanniLiCuti.moloY;
  }
  {
    const dx = wx - LI_CUTI_WOOD_DECK.cx;
    const dz = wz - LI_CUTI_WOOD_DECK.cz;
    const c = Math.cos(LI_CUTI_WOOD_DECK.yaw);
    const s = Math.sin(LI_CUTI_WOOD_DECK.yaw);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (Math.abs(lx) <= LI_CUTI_WOOD_DECK.length * 0.5 && Math.abs(lz) <= LI_CUTI_WOOD_DECK.width * 0.5) {
      return LI_CUTI_WOOD_DECK.y + 0.14;
    }
  }
  if (pointInPolygon2D(wx, wz, LI_CUTI_BEACH_POLYGON)) {
    // Gently slope from -0.22 inland toward -0.88 at waterline
    const dSea = Math.max(0, Math.min(1, (wx - 1875) / 85));
    return -0.24 - dSea * 0.62;
  }

  // 3. Monumento ai Caduti (sunken 3-ring exedra + terraced green lawn)
  if (pointInPolygon2D(wx, wz, MONUMENTO_CADUTI_POLYGON)) {
    const dEx = Math.hypot(wx - MONUMENTO_EXEDRA.x, wz - MONUMENTO_EXEDRA.z);
    if (dEx <= MONUMENTO_EXEDRA.rInner) {
      return MONUMENTO_EXEDRA.pitY;
    }
    if (dEx <= MONUMENTO_EXEDRA.rMid) {
      return MONUMENTO_EXEDRA.pitY + 0.52;
    }
    if (dEx <= MONUMENTO_EXEDRA.rOuter) {
      return 0.08;
    }
    return LUNGOMARE_STATIONS.monumentoCaduti.plazaY;
  }

  // 4. Lido Bikini / Cocoa Beach terrace
  if (pointInPolygon2D(wx, wz, LIDO_COCOA_POLYGON)) {
    return 0.34;
  }

  // 5. Piazza Nettuno plaza & semicircular belvedere
  if (pointInPolygon2D(wx, wz, PIAZZA_NETTUNO_POLYGON)) {
    return LUNGOMARE_STATIONS.piazzaNettuno.plazaY;
  }
  if (
    wx >= PIAZZA_NETTUNO_CENTER.belvedereX - 10 &&
    Math.hypot(wx - PIAZZA_NETTUNO_CENTER.belvedereX, wz - PIAZZA_NETTUNO_CENTER.belvedereZ) <=
      PIAZZA_NETTUNO_CENTER.belvedereRadius
  ) {
    return LUNGOMARE_METRICS.promenadeY + 0.08;
  }

  // 6. Porticciolo di Ognina stone quay, breakwaters & floating jetties
  if (pointInPolygon2D(wx, wz, OGNINA_WATERFRONT_POLYGON)) {
    const og = LUNGOMARE_STATIONS.porticcioloOgnina;
    // Check stone pier walk along east side [2518,-2970]->[2525,-3050]->[2470,-3141]
    const pierProj = projectPointToPolyline(wx, wz, OGNINA_SPECS.breakwaterArm);
    if (pierProj.dist <= 6.5) {
      return og.breakwaterY;
    }
    if (wz > -3012 && wx > 2350) {
      return og.quayY;
    }
    if (wx < 2365 && wz > -2965) {
      return 0.38;
    }
  }

  // 7. Curved Pista Ciclabile & Etna lava promenade / Via San Giovanni Li Cuti
  const roadProj = projectPointToPolyline(wx, wz, LUNGOMARE_ROAD_WORLD_POINTS);
  if (roadProj.dist <= LUNGOMARE_METRICS.roadWidth * 0.52) {
    return LUNGOMARE_METRICS.roadY;
  }
  const cycProj = projectPointToPolyline(wx, wz, PISTA_CICLABILE_LUNGOMARE_POINTS);
  if (cycProj.dist <= 1.55) {
    return LUNGOMARE_METRICS.cycleY;
  }
  const promProj = projectPointToPolyline(wx, wz, LUNGOMARE_PROMENADE_POINTS);
  if (promProj.dist <= LUNGOMARE_METRICS.promenadeWidth * 0.55) {
    return LUNGOMARE_METRICS.promenadeY;
  }
  const lcRoadProj = projectPointToPolyline(wx, wz, VIA_SAN_GIOVANNI_LI_CUTI_POINTS);
  if (lcRoadProj.dist <= 3.8) {
    return LUNGOMARE_METRICS.roadY;
  }

  return null;
}

/** Exact 1:1 world-space Italian toponymy resolver across the entire Lungomare di Catania. */
export function lungomareLocationName(wx: number, wz: number): string | null {
  if (wx < 1580 || wz > -1360 || wz < -4500) return null;

  const euName = piazzaEuropaLocationName(wx, wz);
  if (euName) return euName;

  for (const sol of LUNGOMARE_SOLARIUMS) {
    if (inSolariumRect(wx, wz, sol)) {
      return sol.name;
    }
  }

  if (
    pointInPolygon2D(wx, wz, LI_CUTI_MOLO_POINTS) ||
    pointInPolygon2D(wx, wz, LI_CUTI_BEACH_POLYGON) ||
    pointInPolygon2D(wx, wz, LI_CUTI_WATERFRONT_MASK_POLYGON)
  ) {
    return 'Spiaggia Nera e Molo di San Giovanni Li Cuti';
  }
  if (Math.hypot(wx - CUTILISCI_PERGOLA.x, wz - CUTILISCI_PERGOLA.z) <= 22) {
    return LUNGOMARE_STATIONS.sanGiovanniLiCuti.name;
  }

  if (pointInPolygon2D(wx, wz, MONUMENTO_CADUTI_POLYGON)) {
    return LUNGOMARE_STATIONS.monumentoCaduti.name;
  }
  if (pointInPolygon2D(wx, wz, LIDO_COCOA_POLYGON)) {
    return 'Lido Bikini · Cocoa Beach Catania';
  }

  if (
    pointInPolygon2D(wx, wz, PIAZZA_NETTUNO_POLYGON) ||
    Math.hypot(wx - PIAZZA_NETTUNO_CENTER.belvedereX, wz - PIAZZA_NETTUNO_CENTER.belvedereZ) <=
      PIAZZA_NETTUNO_CENTER.belvedereRadius + 4
  ) {
    return LUNGOMARE_STATIONS.piazzaNettuno.name;
  }

  if (Math.hypot(wx - OGNINA_SPECS.piazzaMancini.x, wz - OGNINA_SPECS.piazzaMancini.z) <= 24) {
    return 'Piazza Mancini Battaglia · Ognina';
  }
  if (pointInPolygon2D(wx, wz, OGNINA_WATERFRONT_POLYGON)) {
    if (wx < 2365 && wz > -2960) {
      return 'Santuario di Santa Maria di Ognina';
    }
    return 'Porticciolo di Ognina';
  }

  if (wz < -3095 && wx >= coastXAtZ(wz) - 32) {
    return LUNGOMARE_STATIONS.scoglieraNord.name;
  }

  const roadProj = projectPointToPolyline(wx, wz, LUNGOMARE_ROAD_WORLD_POINTS);
  const promProj = projectPointToPolyline(wx, wz, LUNGOMARE_PROMENADE_POINTS);
  const cycProj = projectPointToPolyline(wx, wz, PISTA_CICLABILE_LUNGOMARE_POINTS);
  if (roadProj.dist <= 9.0 || promProj.dist <= 6.5 || cycProj.dist <= 5.0) {
    if (wz < -2390) return LUNGOMARE_STATIONS.vialeArtaleAlagona.name;
    return 'Viale Ruggero di Lauria (Lungomare di Catania)';
  }

  const lcRoadProj = projectPointToPolyline(wx, wz, VIA_SAN_GIOVANNI_LI_CUTI_POINTS);
  if (lcRoadProj.dist <= 8.0) {
    return 'Via San Giovanni Li Cuti';
  }

  return null;
}

/** True if world point (wx, wz) lies on the drivable curved Lungomare coastal carriageways. */
export function isPointOnLungomareRoad(wx: number, wz: number, extraMargin = 0): boolean {
  if (wx < 1740 || wz > -1700 || wz < -3430) return false;
  const roadProj = projectPointToPolyline(wx, wz, LUNGOMARE_ROAD_WORLD_POINTS);
  if (roadProj.dist <= LUNGOMARE_METRICS.roadWidth * 0.5 + extraMargin) return true;
  const lcProj = projectPointToPolyline(wx, wz, VIA_SAN_GIOVANNI_LI_CUTI_POINTS);
  return lcProj.dist <= 3.2 + extraMargin;
}

export function lungomareLandmarkWorldPoint(id: 'liCuti' | 'monumentoCaduti' | 'piazzaNettuno' | 'ognina'): { x: number; z: number } {
  const geo = {
    liCuti: LUNGOMARE_STATIONS.sanGiovanniLiCuti,
    monumentoCaduti: LUNGOMARE_STATIONS.monumentoCaduti,
    piazzaNettuno: LUNGOMARE_STATIONS.piazzaNettuno,
    ognina: LUNGOMARE_STATIONS.porticcioloOgnina,
  }[id];
  const ll = worldToLatLon(geo.x, geo.z);
  void ll;
  return { x: geo.x, z: geo.z };
}
