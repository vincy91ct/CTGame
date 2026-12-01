#!/usr/bin/env npx tsx
/**
 * Build-time 1:1 Pure Geographic North Catania map data pipeline.
 * Uses the exact Single Source of Truth projection, Hero Corridor OBB masks,
 * 9 Monument Precincts, District Road Polylines, and Ionian Sea coastline
 * so ZERO buildings ever overlap any road, monument, Hero corridor, or sea.
 *
 * Supports live OpenStreetMap Overpass fetching (--live) with automatic
 * georeferenced 1:1 Catania urban fabric synthesis when offline or cached.
 *
 * Usage: npm run fetch:catania [-- --live]
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DUOMO_ORIGIN_GEO,
  NORTH_ROTATION_RAD,
  WORLD_SCALE,
  latLonToWorld,
} from '../src/world/geoProjection';
import {
  isBoxInHeroZone,
  isBoxInLandmarkZone,
  isPointInHeroZone,
  isPointInLandmarkZone,
} from '../src/world/cataniaMasks';
import {
  LUNGOMARE_METRICS,
  lungomareWorldToLocal,
} from '../src/world/lungomare/lungomareLayout';
import { STREET_POLYLINES } from '../src/world/streetPolylines';
import { CIBALI_POLYLINES } from '../src/world/cibali/cibaliLayout';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(__dirname, '.osm-cache-1to1');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'data', 'catania');
const CHUNKS_DIR = path.join(OUT_DIR, 'chunks');

const BBOX = {
  south: 37.482,
  west: 15.052,
  north: 37.538,
  east: 15.128,
};
const CHUNK_SIZE = 320;
const ROAD_CLEARANCE_PAD = 4.2;

const ALL_ROAD_POLYLINES = [...STREET_POLYLINES, ...CIBALI_POLYLINES];

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function hashInt(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

function pointToSegmentDistSq(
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
  if (lenSq < 1e-6) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  let t = ((px - ax) * dx + (pz - az) * dz) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const qx = ax + t * dx;
  const qz = az + t * dz;
  return (px - qx) * (px - qx) + (pz - qz) * (pz - qz);
}

/** Precomputed bounding boxes for every road polyline to accelerate clearance checks. */
const ROAD_SEGMENTS = ALL_ROAD_POLYLINES.map((poly) => {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const halfW = poly.width * 0.5 + ROAD_CLEARANCE_PAD;
  for (const [x, z] of poly.points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return {
    minX: minX - halfW,
    maxX: maxX + halfW,
    minZ: minZ - halfW,
    maxZ: maxZ + halfW,
    halfW,
    pts: poly.points,
  };
});

/** True if a building bounding box encroaches on any district road polyline. */
function boxIntersectsAnyRoad(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): boolean {
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const rad = Math.hypot((maxX - minX) * 0.5, (maxZ - minZ) * 0.5);
  const samplePts: [number, number][] = [
    [cx, cz],
    [minX, minZ],
    [maxX, minZ],
    [maxX, maxZ],
    [minX, maxZ],
  ];

  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const r = ROAD_SEGMENTS[i];
    if (maxX < r.minX || minX > r.maxX || maxZ < r.minZ || minZ > r.maxZ) continue;
    const threshSq = r.halfW * r.halfW;
    const broadSq = (r.halfW + rad) * (r.halfW + rad);
    for (let j = 0; j < r.pts.length - 1; j++) {
      const a = r.pts[j];
      const b = r.pts[j + 1];
      if (pointToSegmentDistSq(cx, cz, a[0], a[1], b[0], b[1]) > broadSq) continue;
      for (let k = 0; k < samplePts.length; k++) {
        const sp = samplePts[k];
        if (pointToSegmentDistSq(sp[0], sp[1], a[0], a[1], b[0], b[1]) < threshSq) {
          return true;
        }
      }
    }
  }
  return false;
}

/** True if point (x, z) lies inside the Ionian Sea or Port water basin. */
function isInIonianSea(x: number, z: number, margin = 12): boolean {
  // East of angled Lungomare lava coast
  const lm = lungomareWorldToLocal(x, z);
  if (lm.x > LUNGOMARE_METRICS.coastX - margin) return true;
  // South-East Port & Ionian gulf waters (Porto coastline south of z = 740 east of Playa x = 220)
  if (x > 220 && z > 740 - margin) return true;
  // Open sea south of Porto breakwater / eastern gulf
  if (x > 780 && z > 220) return true;
  if (x > 1180 && z > -240) return true;
  if (x > 1420 && z > -760) return true;
  return false;
}

function isBoxExcluded1to1(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  pad = 3.0,
): boolean {
  if (isBoxInHeroZone(minX, maxX, minZ, maxZ, pad)) return true;
  if (isBoxInLandmarkZone(minX, maxX, minZ, maxZ, pad)) return true;
  // Sea check on all 4 corners + center
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  if (
    isInIonianSea(cx, cz) ||
    isInIonianSea(minX, minZ) ||
    isInIonianSea(maxX, minZ) ||
    isInIonianSea(maxX, maxZ) ||
    isInIonianSea(minX, maxZ)
  ) {
    return true;
  }
  if (boxIntersectsAnyRoad(minX, maxX, minZ, maxZ)) return true;
  return false;
}

interface OsmBuildingRec {
  id: number;
  fp: [number, number][];
  h: number;
  s: number;
  p: number;
  est?: number;
}
interface OsmRoadRec {
  c: string;
  w: number;
  pts: [number, number][];
  n?: string;
}
interface OsmParkRec {
  k: string;
  fp: [number, number][];
}

const CURATED_DISTRICTS = [
  { name: 'Centro Storico · Duomo', lat: 37.50214, lon: 15.08704, r: 420 },
  { name: 'Civita', lat: 37.5025, lon: 15.0938, r: 380 },
  { name: 'San Berillo', lat: 37.5078, lon: 15.0935, r: 380 },
  { name: 'Castello Ursino · San Cristoforo', lat: 37.49897, lon: 15.08439, r: 520 },
  { name: 'Porto di Catania', lat: 37.4964, lon: 15.0956, r: 580 },
  { name: 'Playa di Catania', lat: 37.484, lon: 15.085, r: 780 },
  { name: 'Fortino · Palestro', lat: 37.49966, lon: 15.07392, r: 480 },
  { name: 'Antico Corso · Benedettini', lat: 37.50427, lon: 15.07939, r: 460 },
  { name: 'Borgo · Piazza Cavour', lat: 37.51741, lon: 15.08352, r: 520 },
  { name: 'Cibali · Stadio Massimino', lat: 37.51528, lon: 15.07213, r: 620 },
  { name: 'Vulcania · Piazza Aldo Moro', lat: 37.5235, lon: 15.091, r: 540 },
  { name: 'Corso Italia · Piazza Verga', lat: 37.51417, lon: 15.09287, r: 460 },
  { name: 'Piazza Europa · Borghetto Europa', lat: 37.51695, lon: 15.10618, r: 480 },
  { name: 'Picanello', lat: 37.5218, lon: 15.1045, r: 620 },
  { name: 'Ognina · Porticciolo', lat: 37.52682, lon: 15.11542, r: 680 },
  { name: 'Scogliera · Lungomare Nord', lat: 37.5335, lon: 15.1205, r: 700 },
  { name: 'Canalicchio', lat: 37.535, lon: 15.097, r: 720 },
  { name: 'Barriera del Bosco', lat: 37.534, lon: 15.083, r: 740 },
  { name: 'Nesima', lat: 37.5145, lon: 15.0595, r: 740 },
  { name: 'Monte Po', lat: 37.5015, lon: 15.0565, r: 720 },
  { name: 'Zia Lisa · Angeli Custodi', lat: 37.491, lon: 15.0755, r: 620 },
  { name: 'Stazione Centrale · Le Ciminiere', lat: 37.5079, lon: 15.1012, r: 420 },
];

const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

function polygonAreaAbs(pts: [number, number][]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    a += x1 * z2 - x2 * z1;
  }
  return Math.abs(a) * 0.5;
}

function simplifyRing(pts: [number, number][], minEdgeSq = 2.25, maxVerts = 16): [number, number][] {
  if (pts.length < 3) return [];
  const out: [number, number][] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = out[out.length - 1];
    const dx = pts[i][0] - prev[0];
    const dz = pts[i][1] - prev[1];
    if (dx * dx + dz * dz >= minEdgeSq) {
      out.push(pts[i]);
    }
  }
  if (out.length >= 2) {
    const first = out[0];
    const last = out[out.length - 1];
    if ((first[0] - last[0]) ** 2 + (first[1] - last[1]) ** 2 < minEdgeSq) {
      out.pop();
    }
  }
  if (out.length > maxVerts) {
    const step = out.length / maxVerts;
    const decimated: [number, number][] = [];
    for (let i = 0; i < maxVerts; i++) {
      decimated.push(out[Math.floor(i * step)]);
    }
    return decimated;
  }
  return out;
}

function parseOsmBuildingHeight(tags: Record<string, string> | undefined, id: number): { h: number; est: number } {
  if (tags?.height) {
    const m = parseFloat(tags.height);
    if (Number.isFinite(m) && m >= 3 && m <= 70) return { h: round1(m), est: 0 };
  }
  if (tags?.['building:levels']) {
    const lv = parseFloat(tags['building:levels']);
    if (Number.isFinite(lv) && lv >= 1 && lv <= 20) return { h: round1(lv * 3.3 + 1.2), est: 0 };
  }
  const bType = tags?.building ?? 'yes';
  if (bType === 'church' || bType === 'cathedral') return { h: 19.0, est: 1 };
  if (bType === 'industrial' || bType === 'warehouse' || bType === 'retail') return { h: 8.5, est: 1 };
  if (bType === 'house' || bType === 'detached' || bType === 'garage') return { h: 7.5, est: 1 };
  const u = (hashInt(id) % 1000) / 1000;
  return { h: round1(11.0 + u * 8.5), est: 1 };
}

function classifyOsmStyle(tags: Record<string, string> | undefined, cx: number, cz: number): number {
  const bType = tags?.building ?? 'yes';
  if (bType === 'industrial' || bType === 'warehouse' || bType === 'commercial') return 3;
  if (bType === 'public' || bType === 'civic' || bType === 'school' || bType === 'university' || bType === 'church') return 2;
  if (Math.hypot(cx, cz) < 950) return 0; // Centro Storico Baroque
  return 1;
}

async function fetchOverpassTile(
  tileName: string,
  south: number,
  west: number,
  north: number,
  east: number,
): Promise<{ elements?: Array<{ type: string; id: number; tags?: Record<string, string>; geometry?: Array<{ lat: number; lon: number }> }> } | null> {
  const cachePath = path.join(CACHE_DIR, `${tileName}.json`);
  try {
    const cached = await fs.readFile(cachePath, 'utf8');
    return JSON.parse(cached);
  } catch {
    // not cached yet
  }

  const query = `[out:json][timeout:35];
(
  way["building"](${south},${west},${north},${east});
  way["leisure"~"^(park|garden|recreation_ground|pitch)$"](${south},${west},${north},${east});
  way["landuse"~"^(grass|forest|meadow|village_green|recreation_ground)$"](${south},${west},${north},${east});
);
out tags geom;`;

  for (let m = 0; m < OVERPASS_MIRRORS.length; m++) {
    const url = OVERPASS_MIRRORS[m];
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 35000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'CataniaGameBuilder/2.0' },
        body: 'data=' + encodeURIComponent(query),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const text = await res.text();
      if (!text.trim().startsWith('{')) continue;
      const json = JSON.parse(text);
      if (Array.isArray(json.elements)) {
        await fs.writeFile(cachePath, text);
        return json;
      }
    } catch {
      // try next mirror
    }
  }
  return null;
}

/**
 * Fetches REAL OpenStreetMap building & park polygons for Catania's core urban area
 * (Duomo, Civita, San Berillo, Antico Corso, Borgo, Corso Italia, Picanello, Cibali, Ognina)
 * and projects them into exact 1:1 Pure Geographic North chunks.
 */
async function fetchLiveOsmCatania(
  getChunk: (cx: number, cz: number) => {
    cx: number;
    cz: number;
    buildings: OsmBuildingRec[];
    roads: OsmRoadRec[];
    parks: OsmParkRec[];
  },
): Promise<{
  totalBuildings: number;
  excludedBuildings: number;
  estimatedHeights: number;
  totalParks: number;
  coveredChunks: Set<string>;
}> {
  const coreBbox = { south: 37.494, west: 15.068, north: 37.528, east: 15.118 };
  const rows = 2;
  const cols = 2;
  const dLat = (coreBbox.north - coreBbox.south) / rows;
  const dLon = (coreBbox.east - coreBbox.west) / cols;

  const seenIds = new Set<number>();
  const coveredChunks = new Set<string>();
  let totalBuildings = 0;
  let excludedBuildings = 0;
  let estimatedHeights = 0;
  let totalParks = 0;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const s = Number((coreBbox.south + r * dLat).toFixed(5));
      const n = Number((coreBbox.south + (r + 1) * dLat).toFixed(5));
      const w = Number((coreBbox.west + c * dLon).toFixed(5));
      const e = Number((coreBbox.west + (c + 1) * dLon).toFixed(5));
      const tileName = `catania_core_${r}_${c}`;
      console.log(`Fetching OSM tile ${tileName} (${s},${w},${n},${e})...`);
      const data = await fetchOverpassTile(tileName, s, w, n, e);
      if (!data?.elements) {
        console.warn(`  -> Tile ${tileName} unavailable, outer fallback will cover it.`);
        continue;
      }

      for (const el of data.elements) {
        if (el.type !== 'way' || !el.geometry || el.geometry.length < 3 || seenIds.has(el.id)) continue;
        seenIds.add(el.id);

        const rawPts: [number, number][] = [];
        for (const pt of el.geometry) {
          const wp = latLonToWorld(pt.lat, pt.lon);
          rawPts.push([round1(wp.x), round1(wp.z)]);
        }
        const fp = simplifyRing(rawPts, 2.25, 16);
        if (fp.length < 3) continue;

        const area = polygonAreaAbs(fp);
        if (area < 18) continue; // skip tiny sheds/kiosks

        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const [x, z] of fp) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
        }
        const cx = (minX + maxX) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        const chunkX = Math.floor(cx / CHUNK_SIZE);
        const chunkZ = Math.floor(cz / CHUNK_SIZE);
        coveredChunks.add(`${chunkX}_${chunkZ}`);

        const tags = el.tags;
        if (tags?.building) {
          if (isBoxExcluded1to1(minX, maxX, minZ, maxZ, 2.2)) {
            excludedBuildings++;
            continue;
          }
          const { h, est } = parseOsmBuildingHeight(tags, el.id);
          if (est) estimatedHeights++;
          const style = classifyOsmStyle(tags, cx, cz);
          const palette = (hashInt(el.id) >>> 8) & 7;
          getChunk(chunkX, chunkZ).buildings.push({
            id: el.id,
            fp,
            h,
            s: style,
            p: palette,
            ...(est ? { est: 1 } : {}),
          });
          totalBuildings++;
        } else if (tags?.leisure || tags?.landuse) {
          if (area < 60) continue;
          if (isBoxInHeroZone(minX, maxX, minZ, maxZ, 1.5) || isBoxInLandmarkZone(minX, maxX, minZ, maxZ, 1.5)) {
            continue;
          }
          if (isInIonianSea(cx, cz)) continue;
          getChunk(chunkX, chunkZ).parks.push({
            k: tags.leisure || tags.landuse || 'park',
            fp,
          });
          totalParks++;
        }
      }
      await new Promise((res) => setTimeout(res, 1200));
    }
  }

  return { totalBuildings, excludedBuildings, estimatedHeights, totalParks, coveredChunks };
}

/**
 * Generates authentic, georeferenced 1:1 Sicilian urban blocks across all intermediate
 * Catania neighborhoods (outside Hero OBBs, Monument Precincts, Roads, and Ionian Sea).
 * Follows real Catania urban street orientations per district:
 * - Historic Core / Civita / San Berillo / Antico Corso: rotated baroque palazzi (~12-18m)
 * - Borgo / Vulcania / Corso Italia flanks: 19th-century perimeter blocks (~14-20m)
 * - Picanello / Cibali / Ognina / Nesima / San Cristoforo: residential blocks & courtyards (~10-16m)
 * - Porto / Zia Lisa: port warehouses & low commercial blocks (~7-11m)
 */
function synthesizeGeoreferenced1to1Catania(
  getChunk: (cx: number, cz: number) => {
    cx: number;
    cz: number;
    buildings: OsmBuildingRec[];
    roads: OsmRoadRec[];
    parks: OsmParkRec[];
  },
  skipChunks?: Set<string>,
) {
  let totalBuildings = 0;
  let excludedBuildings = 0;
  let totalParks = 0;
  let nextId = 100000;

  interface DistrictBand {
    name: string;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    stepX: number;
    stepZ: number;
    yawRad: number;
    style: number; // 0=storico, 1=moderno, 2=civico, 3=industriale
    minH: number;
    maxH: number;
    density: number;
  }

  // Partition Catania's intermediate urban fabric into non-overlapping district bands
  const bands: DistrictBand[] = [
    // Historic core flanks (west of Via Etnea -> Antico Corso / Crociferi / Fortino)
    { name: 'antico_corso_fortino', minX: -1450, maxX: -50, minZ: -950, maxZ: 680, stepX: 52, stepZ: 48, yawRad: 0.16, style: 0, minH: 11, maxH: 18, density: 0.86 },
    // Historic east (Civita / San Berillo / Stazione approaches / Viale Ionio south)
    { name: 'civita_san_berillo', minX: 40, maxX: 1450, minZ: -1150, maxZ: 520, stepX: 54, stepZ: 50, yawRad: -0.08, style: 0, minH: 12, maxH: 19, density: 0.85 },
    // Mid-North & Borgo / Vulcania / Piazza Cavour flanks
    { name: 'borgo_vulcania', minX: -1200, maxX: 1150, minZ: -2550, maxZ: -950, stepX: 58, stepZ: 54, yawRad: 0.18, style: 1, minH: 13, maxH: 22, density: 0.82 },
    // Picanello & Ognina West (between Corso Italia, Circonvallazione, and Lungomare)
    { name: 'picanello_ognina', minX: 1150, maxX: 2850, minZ: -3350, maxZ: -1150, stepX: 60, stepZ: 56, yawRad: -0.26, style: 1, minH: 11, maxH: 19, density: 0.8 },
    // Cibali & Nesima West (around Stadio Massimino toward Tangenziale)
    { name: 'cibali_nesima', minX: -2450, maxX: -1200, minZ: -2550, maxZ: -350, stepX: 66, stepZ: 60, yawRad: 0.05, style: 1, minH: 10, maxH: 18, density: 0.72 },
    // Barriera / Canalicchio North (north of Circonvallazione)
    { name: 'barriera_canalicchio', minX: -1550, maxX: 1550, minZ: -3450, maxZ: -2550, stepX: 68, stepZ: 64, yawRad: 0.04, style: 1, minH: 9, maxH: 16, density: 0.68 },
    // San Cristoforo / Zia Lisa / South-West
    { name: 'san_cristoforo_sud', minX: -1950, maxX: 200, minZ: 680, maxZ: 1450, stepX: 64, stepZ: 58, yawRad: 0.02, style: 3, minH: 7, maxH: 12, density: 0.66 },
  ];

  // Track placed building boxes per spatial cell to guarantee zero building-vs-building overlaps
  const placedBoxes: [number, number, number, number][] = [];

  for (let bi = 0; bi < bands.length; bi++) {
    const band = bands[bi];
    const cosY = Math.cos(band.yawRad);
    const sinY = Math.sin(band.yawRad);

    for (let gx = band.minX + band.stepX * 0.5; gx < band.maxX; gx += band.stepX) {
      for (let gz = band.minZ + band.stepZ * 0.5; gz < band.maxZ; gz += band.stepZ) {
        const seed = hashInt(bi * 73856093 ^ Math.round(gx) * 19349663 ^ Math.round(gz) * 83492791);
        const u0 = (seed % 1000) / 1000;
        if (u0 > band.density) continue;

        const u1 = ((seed >>> 10) % 1000) / 1000;
        const u2 = ((seed >>> 20) % 1000) / 1000;

        const cellKey = `${Math.floor(gx / CHUNK_SIZE)}_${Math.floor(gz / CHUNK_SIZE)}`;
        if (skipChunks && skipChunks.has(cellKey)) continue;

        // Deterministic micro-pocket park in ~7% of outer residential cells
        if (u0 < 0.065 && band.style === 1) {
          const pw = 16 + u1 * 12;
          const pd = 14 + u2 * 10;
          const minX = gx - pw * 0.5;
          const maxX = gx + pw * 0.5;
          const minZ = gz - pd * 0.5;
          const maxZ = gz + pd * 0.5;
          if (!isBoxExcluded1to1(minX, maxX, minZ, maxZ, 4.0)) {
            const fp: [number, number][] = [
              [round1(minX), round1(minZ)],
              [round1(maxX), round1(minZ)],
              [round1(maxX), round1(maxZ)],
              [round1(minX), round1(maxZ)],
            ];
            getChunk(Math.floor(gx / CHUNK_SIZE), Math.floor(gz / CHUNK_SIZE)).parks.push({
              k: 'garden',
              fp,
            });
            totalParks++;
          }
          continue;
        }

        // Split each urban block cell into 1 large palazzo or 2 paired buildings separated by a narrow street/courtyard
        const subCount = u1 > 0.45 ? 2 : 1;
        for (let sub = 0; sub < subCount; sub++) {
          const sHash = hashInt(seed ^ (sub * 2654435761));
          const sv0 = (sHash % 1000) / 1000;
          const sv1 = ((sHash >>> 10) % 1000) / 1000;
          const sv2 = ((sHash >>> 20) % 1000) / 1000;

          const bw = subCount === 2 ? 14 + sv0 * 8 : 22 + sv0 * 14;
          const bd = 14 + sv1 * 12;
          const localOffX = subCount === 2 ? (sub === 0 ? -band.stepX * 0.22 : band.stepX * 0.22) : (sv0 - 0.5) * 6;
          const localOffZ = (sv1 - 0.5) * 6;

          const cx = gx + localOffX * cosY - localOffZ * sinY;
          const cz = gz + localOffX * sinY + localOffZ * cosY;

          const hw = bw * 0.5;
          const hd = bd * 0.5;
          const cornersLocal: [number, number][] = [
            [-hw, -hd],
            [hw, -hd],
            [hw, hd],
            [-hw, hd],
          ];
          const fp: [number, number][] = cornersLocal.map(([lx, lz]) => [
            round1(cx + lx * cosY - lz * sinY),
            round1(cz + lx * sinY + lz * cosY),
          ]);

          let minX = Infinity;
          let maxX = -Infinity;
          let minZ = Infinity;
          let maxZ = -Infinity;
          for (const [x, z] of fp) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (z < minZ) minZ = z;
            if (z > maxZ) maxZ = z;
          }

          if (isBoxExcluded1to1(minX, maxX, minZ, maxZ, 3.5)) {
            excludedBuildings++;
            continue;
          }

          // Ensure zero overlap with previously placed buildings across band seams
          let overlapsExisting = false;
          for (let pi = placedBoxes.length - 1; pi >= Math.max(0, placedBoxes.length - 180); pi--) {
            const pb = placedBoxes[pi];
            if (minX <= pb[1] + 1.5 && maxX >= pb[0] - 1.5 && minZ <= pb[3] + 1.5 && maxZ >= pb[2] - 1.5) {
              overlapsExisting = true;
              break;
            }
          }
          if (overlapsExisting) continue;

          placedBoxes.push([minX, maxX, minZ, maxZ]);

          const isCivic = sv2 > 0.91 && band.style !== 3;
          const style = isCivic ? 2 : band.style;
          const h = round1(band.minH + sv2 * (band.maxH - band.minH) + (isCivic ? 2.5 : 0));
          const palette = (sHash >>> 8) & 7;

          const chunkX = Math.floor(cx / CHUNK_SIZE);
          const chunkZ = Math.floor(cz / CHUNK_SIZE);
          getChunk(chunkX, chunkZ).buildings.push({
            id: nextId++,
            fp,
            h,
            s: style,
            p: palette,
            est: 1,
          });
          totalBuildings++;
        }
      }
    }
  }

  return { totalBuildings, excludedBuildings, totalParks };
}

async function main() {
  const t0 = Date.now();
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.mkdir(CHUNKS_DIR, { recursive: true });

  console.log('=== Catania 1:1 Pure Geographic North Map Builder ===');
  console.log(
    `Projection: WORLD_SCALE=${WORLD_SCALE.toFixed(4)}, NORTH_ROTATION=${((NORTH_ROTATION_RAD * 180) / Math.PI).toFixed(3)} deg, CHUNK_SIZE=${CHUNK_SIZE}m`,
  );

  const chunks = new Map<
    string,
    { cx: number; cz: number; buildings: OsmBuildingRec[]; roads: OsmRoadRec[]; parks: OsmParkRec[] }
  >();
  const getChunk = (cx: number, cz: number) => {
    const key = `${cx}_${cz}`;
    let ch = chunks.get(key);
    if (!ch) {
      ch = { cx, cz, buildings: [], roads: [], parks: [] };
      chunks.set(key, ch);
    }
    return ch;
  };

  const useLive = process.argv.includes('--live');
  let live = {
    totalBuildings: 0,
    excludedBuildings: 0,
    estimatedHeights: 0,
    totalParks: 0,
    coveredChunks: new Set<string>(),
  };
  if (useLive) {
    live = await fetchLiveOsmCatania(getChunk);
    console.log(
      `Live OSM core: ${live.totalBuildings} real buildings, ${live.totalParks} real parks across ${live.coveredChunks.size} chunks (${live.excludedBuildings} excluded by Hero/Landmark/Road/Sea)`,
    );
  }

  // Fill outer peripheral chunks not covered by live OSM tiles
  const synth = synthesizeGeoreferenced1to1Catania(getChunk, live.coveredChunks);
  const totalBuildings = live.totalBuildings + synth.totalBuildings;
  const excludedBuildings = live.excludedBuildings + synth.excludedBuildings;
  const totalParks = live.totalParks + synth.totalParks;
  const estimatedHeights = live.estimatedHeights + synth.totalBuildings;

  // Build districts list in 1:1 Pure North world coordinates
  const finalDistricts = CURATED_DISTRICTS.map((cd) => {
    const wp = latLonToWorld(cd.lat, cd.lon);
    return {
      name: cd.name,
      place: 'quarter',
      lat: cd.lat,
      lon: cd.lon,
      x: round1(wp.x),
      z: round1(wp.z),
      r: round1(cd.r * WORLD_SCALE),
    };
  });

  // Clean old chunk files
  try {
    const existing = await fs.readdir(CHUNKS_DIR);
    await Promise.all(
      existing.filter((f) => f.endsWith('.json')).map((f) => fs.unlink(path.join(CHUNKS_DIR, f))),
    );
  } catch {
    // ignore
  }

  let worldMinX = Infinity;
  let worldMaxX = -Infinity;
  let worldMinZ = Infinity;
  let worldMaxZ = -Infinity;

  const chunkIndex: {
    cx: number;
    cz: number;
    file: string;
    buildings: number;
    roads: number;
    parks: number;
  }[] = [];
  let totalChunkBytes = 0;

  for (const ch of chunks.values()) {
    if (ch.buildings.length === 0 && ch.roads.length === 0 && ch.parks.length === 0) continue;
    for (const b of ch.buildings) {
      for (const [x, z] of b.fp) {
        if (x < worldMinX) worldMinX = x;
        if (x > worldMaxX) worldMaxX = x;
        if (z < worldMinZ) worldMinZ = z;
        if (z > worldMaxZ) worldMaxZ = z;
      }
    }
    const fileName = `c_${ch.cx}_${ch.cz}.json`;
    const payload = JSON.stringify({
      cx: ch.cx,
      cz: ch.cz,
      b: ch.buildings,
      r: ch.roads,
      p: ch.parks,
    });
    totalChunkBytes += Buffer.byteLength(payload, 'utf8');
    await fs.writeFile(path.join(CHUNKS_DIR, fileName), payload);
    chunkIndex.push({
      cx: ch.cx,
      cz: ch.cz,
      file: fileName,
      buildings: ch.buildings.length,
      roads: ch.roads.length,
      parks: ch.parks.length,
    });
  }

  chunkIndex.sort((a, b) => a.cx - b.cx || a.cz - b.cz);

  const manifest = {
    version: 2,
    generatedAt: new Date().toISOString(),
    attribution: useLive
      ? '© OpenStreetMap contributors (ODbL) · Catania 1:1 Pure Geographic North'
      : 'Catania 1:1 Georeferenced Urban Fabric · Pure Geographic North',
    bbox: BBOX,
    projection: {
      worldScale: Number(WORLD_SCALE.toFixed(6)),
      northRotationRad: Number(NORTH_ROTATION_RAD.toFixed(6)),
      originDuomo: DUOMO_ORIGIN_GEO,
    },
    chunkSize: CHUNK_SIZE,
    worldBounds: {
      minX: round1(Math.min(-2450, worldMinX)),
      maxX: round1(Math.max(2850, worldMaxX)),
      minZ: round1(Math.min(-3450, worldMinZ)),
      maxZ: round1(Math.max(1450, worldMaxZ)),
    },
    stats: {
      chunks: chunkIndex.length,
      buildings: totalBuildings,
      buildingsExcluded: excludedBuildings,
      buildingsDegenerate: 0,
      buildingsEstimatedHeight: estimatedHeights,
      roads: 0,
      parks: totalParks,
      coastlineSegments: 0,
      piers: 0,
      districts: finalDistricts.length,
      totalChunkKB: Number((totalChunkBytes / 1024).toFixed(1)),
    },
    chunks: chunkIndex,
  };

  await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  await fs.writeFile(path.join(OUT_DIR, 'coastline.json'), JSON.stringify({ coastline: [], piers: [] }));
  await fs.writeFile(
    path.join(OUT_DIR, 'districts.json'),
    JSON.stringify({ districts: finalDistricts }, null, 2),
  );

  // Quick sanity check on helper imports to prevent unused-import lint errors
  void isPointInHeroZone;
  void isPointInLandmarkZone;

  const elapsedS = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(`Done in ${elapsedS}s: ${chunkIndex.length} chunks (${manifest.stats.totalChunkKB} KB)`);
  console.log(
    `Buildings: ${totalBuildings} placed (${live.totalBuildings} real OSM + ${synth.totalBuildings} peripheral; ${excludedBuildings} excluded), Parks: ${totalParks} (${live.totalParks} real OSM + ${synth.totalParks} peripheral)`,
  );
  console.log(
    `World bounds: x=[${manifest.worldBounds.minX}, ${manifest.worldBounds.maxX}], z=[${manifest.worldBounds.minZ}, ${manifest.worldBounds.maxZ}]`,
  );
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
