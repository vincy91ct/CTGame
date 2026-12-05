/**
 * Pure cartographic projection, pan/zoom, search, distance & hit-testing utilities
 * for the full-screen Catania Map modal (zero DOM or WebGL dependencies).
 */

export type MapPlaceCategory =
  | 'Tutti'
  | 'Centro'
  | 'Monumenti'
  | 'Lungomare'
  | 'Nord'
  | 'Porto & Sud';

export type MapPlaceItemCategory = Exclude<MapPlaceCategory, 'Tutti'>;

export interface MapBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface MapViewport {
  /** World X coordinate at the center of the canvas */
  centerX: number;
  /** World Z coordinate at the center of the canvas */
  centerZ: number;
  /** Zoom scale in CSS pixels per world meter */
  pxPerMeter: number;
}

export interface MapPlace {
  id: string;
  name: string;
  shortName: string;
  category: MapPlaceItemCategory;
  subtitle?: string;
  x: number;
  z: number;
  keywords?: string[];
}

export const CATANIA_MAP_BOUNDS: Readonly<MapBounds> = {
  minX: -3200,
  maxX: 2950,
  minZ: -3600,
  maxZ: 2700,
};

export const MAP_MIN_PX_PER_METER = 0.085;
export const MAP_MAX_PX_PER_METER = 2.8;

/** Compute a viewport that fits the entire Catania bounds nicely inside width x height with padding. */
export function fitBoundsViewport(
  width: number,
  height: number,
  bounds: MapBounds = CATANIA_MAP_BOUNDS,
  paddingPx = 36,
): MapViewport {
  const usableW = Math.max(80, width - paddingPx * 2);
  const usableH = Math.max(80, height - paddingPx * 2);
  const spanX = Math.max(100, bounds.maxX - bounds.minX);
  const spanZ = Math.max(100, bounds.maxZ - bounds.minZ);
  const pxPerMeter = clampZoom(Math.min(usableW / spanX, usableH / spanZ));
  return {
    centerX: (bounds.minX + bounds.maxX) * 0.5,
    centerZ: (bounds.minZ + bounds.maxZ) * 0.5,
    pxPerMeter,
  };
}

export function clampZoom(pxPerMeter: number): number {
  if (!Number.isFinite(pxPerMeter)) return 0.35;
  return Math.max(MAP_MIN_PX_PER_METER, Math.min(MAP_MAX_PX_PER_METER, pxPerMeter));
}

export function clampViewport(
  vp: MapViewport,
  bounds: MapBounds = CATANIA_MAP_BOUNDS,
  marginM = 350,
): MapViewport {
  const pxPerMeter = clampZoom(vp.pxPerMeter);
  const centerX = Math.max(bounds.minX - marginM, Math.min(bounds.maxX + marginM, vp.centerX));
  const centerZ = Math.max(bounds.minZ - marginM, Math.min(bounds.maxZ + marginM, vp.centerZ));
  return { centerX, centerZ, pxPerMeter };
}

/** Convert world (x, z) to canvas CSS coordinates (sx, sy) with North up (-Z = up). */
export function worldToScreen(
  wx: number,
  wz: number,
  vp: MapViewport,
  width: number,
  height: number,
): { x: number; y: number } {
  return {
    x: width * 0.5 + (wx - vp.centerX) * vp.pxPerMeter,
    y: height * 0.5 + (wz - vp.centerZ) * vp.pxPerMeter,
  };
}

/** Convert canvas CSS coordinates (sx, sy) to world (x, z). */
export function screenToWorld(
  sx: number,
  sy: number,
  vp: MapViewport,
  width: number,
  height: number,
): { x: number; z: number } {
  const scale = Math.max(1e-5, vp.pxPerMeter);
  return {
    x: vp.centerX + (sx - width * 0.5) / scale,
    z: vp.centerZ + (sy - height * 0.5) / scale,
  };
}

/** Pan viewport by screen delta (dx, dy) pixels (drag right => map moves right => centerX decreases). */
export function panViewportByPixels(
  vp: MapViewport,
  dxPx: number,
  dyPx: number,
  bounds: MapBounds = CATANIA_MAP_BOUNDS,
): MapViewport {
  const scale = Math.max(1e-5, vp.pxPerMeter);
  return clampViewport(
    {
      centerX: vp.centerX - dxPx / scale,
      centerZ: vp.centerZ - dyPx / scale,
      pxPerMeter: vp.pxPerMeter,
    },
    bounds,
  );
}

/**
 * Zoom around a specific canvas anchor point (anchorX, anchorY) so the world point
 * directly underneath the cursor stays pinned to the exact same screen pixel.
 */
export function zoomViewportAt(
  vp: MapViewport,
  factor: number,
  anchorX: number,
  anchorY: number,
  width: number,
  height: number,
  bounds: MapBounds = CATANIA_MAP_BOUNDS,
): MapViewport {
  const nextScale = clampZoom(vp.pxPerMeter * factor);
  if (Math.abs(nextScale - vp.pxPerMeter) < 1e-6) return vp;
  const worldBefore = screenToWorld(anchorX, anchorY, vp, width, height);
  const nextCenterX = worldBefore.x - (anchorX - width * 0.5) / nextScale;
  const nextCenterZ = worldBefore.z - (anchorY - height * 0.5) / nextScale;
  return clampViewport(
    {
      centerX: nextCenterX,
      centerZ: nextCenterZ,
      pxPerMeter: nextScale,
    },
    bounds,
  );
}

/** Euclidean horizontal distance in meters between two world points. */
export function computeDistanceMeters(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

/** Format distance cleanly in Italian metric units (`85 m`, `1,4 km`). */
export function formatDistanceMeters(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  const tenthsKm = Math.round(meters / 100) / 10;
  return `${tenthsKm.toFixed(1).replace('.', ',')} km`;
}

function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export interface MapPlaceWithDistance extends MapPlace {
  distanceM: number;
}

/**
 * Filter places by category and diacritic-insensitive query string,
 * sorted by relevance (prefix match > substring match) then proximity to the player.
 */
export function filterMapPlaces(
  places: readonly MapPlace[],
  query: string,
  category: MapPlaceCategory,
  playerX: number,
  playerZ: number,
): MapPlaceWithDistance[] {
  const q = normalizeSearchText(query);
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  const results: Array<{ item: MapPlaceWithDistance; score: number }> = [];

  for (let i = 0; i < places.length; i++) {
    const p = places[i];
    if (category !== 'Tutti' && p.category !== category) continue;

    const normName = normalizeSearchText(p.name);
    const normShort = normalizeSearchText(p.shortName);
    const normSub = p.subtitle ? normalizeSearchText(p.subtitle) : '';
    const normCat = normalizeSearchText(p.category);
    const normKeys = p.keywords ? normalizeSearchText(p.keywords.join(' ')) : '';
    const haystack = `${normName} ${normShort} ${normSub} ${normCat} ${normKeys}`;

    let score = 0;
    if (tokens.length > 0) {
      let matchedAll = true;
      for (let t = 0; t < tokens.length; t++) {
        if (!haystack.includes(tokens[t])) {
          matchedAll = false;
          break;
        }
      }
      if (!matchedAll) continue;
      if (normName.startsWith(q) || normShort.startsWith(q)) score = 3;
      else if (normName.includes(q) || normShort.includes(q)) score = 2;
      else score = 1;
    }

    const distanceM = computeDistanceMeters(playerX, playerZ, p.x, p.z);
    results.push({
      item: { ...p, distanceM },
      score,
    });
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.distanceM - b.item.distanceM;
  });

  return results.map((r) => r.item);
}

/** Find the closest place marker within `hitRadiusPx` of canvas screen coordinates `(sx, sy)`. */
export function findNearestPlaceOnScreen(
  places: readonly MapPlace[],
  sx: number,
  sy: number,
  vp: MapViewport,
  width: number,
  height: number,
  hitRadiusPx = 18,
): MapPlace | null {
  let best: MapPlace | null = null;
  let bestDist = hitRadiusPx;
  for (let i = 0; i < places.length; i++) {
    const p = places[i];
    const pt = worldToScreen(p.x, p.z, vp, width, height);
    const d = Math.hypot(pt.x - sx, pt.y - sy);
    if (d <= bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}
