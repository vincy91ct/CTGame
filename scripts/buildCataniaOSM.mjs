#!/usr/bin/env node
/**
 * Build-time OpenStreetMap data pipeline for the full 3D Catania map.
 * Downloads real ODbL OSM data across a 4x4 grid with disk caching, mirror rotation,
 * exponential backoff, Hero/Landmark exclusion masks, geometry simplification, and
 * 240x240 spatial chunking into public/data/catania/.
 *
 * Usage: npm run fetch:catania
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CACHE_DIR = path.join(__dirname, '.osm-cache');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'data', 'catania');
const CHUNKS_DIR = path.join(OUT_DIR, 'chunks');

// --- 1. Geographic Bounding Box & Grid Configuration ---
const BBOX = {
  south: 37.474,
  west: 15.046,
  north: 37.542,
  east: 15.130,
};
const GRID_ROWS = 4;
const GRID_COLS = 4;
const TILE_OVERLAP = 0.0005;
const CHUNK_SIZE = 240;

const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const REQUEST_PAUSE_MS = 2500;
const REQUEST_TIMEOUT_MS = 45000;
const RETRY_BACKOFF_MS = [5000, 12000, 25000, 45000];

// --- 2. Exact Calibrated Geographic Projection (identical math to src/world/geoProjection.ts) ---
const DEG2RAD = Math.PI / 180;
const REF_LAT = 37.508;
const METERS_PER_DEG_LAT =
  111132.92 -
  559.82 * Math.cos(2 * REF_LAT * DEG2RAD) +
  1.175 * Math.cos(4 * REF_LAT * DEG2RAD);
const METERS_PER_DEG_LON =
  111412.84 * Math.cos(REF_LAT * DEG2RAD) -
  93.5 * Math.cos(3 * REF_LAT * DEG2RAD);

// Corso Italia constants matching src/world/corsoItaliaLayout.ts
const CORSO_ORIGIN = { x: 0, z: -671.0 };
const CORSO_ANGLE_RAD = (8.0 * Math.PI) / 180;
const CORSO_TX = Math.cos(CORSO_ANGLE_RAD);
const CORSO_TZ = Math.sin(CORSO_ANGLE_RAD);
const CORSO_NX = -CORSO_TZ;
const CORSO_NZ = CORSO_TX;
function corsoPoint(s, u = 0) {
  return {
    x: CORSO_ORIGIN.x + CORSO_TX * s + CORSO_NX * u,
    z: CORSO_ORIGIN.z + CORSO_TZ * s + CORSO_NZ * u,
  };
}
function worldToCorso(x, z) {
  const dx = x - CORSO_ORIGIN.x;
  const dz = z - CORSO_ORIGIN.z;
  return {
    s: dx * CORSO_TX + dz * CORSO_TZ,
    u: dx * CORSO_NX + dz * CORSO_NZ,
  };
}

// Anchors selected by lowest RMSE across the 5 Catania Hero control points (Roma + Europa)
const ANCHOR_A = { lat: 37.5138, lon: 15.0837, worldX: CORSO_ORIGIN.x, worldZ: CORSO_ORIGIN.z };
const EUROPA_W = corsoPoint(898.0, 0);
const ANCHOR_B = { lat: 37.5152, lon: 15.1072, worldX: EUROPA_W.x, worldZ: EUROPA_W.z };

const _de = (ANCHOR_B.lon - ANCHOR_A.lon) * METERS_PER_DEG_LON;
const _dn = (ANCHOR_B.lat - ANCHOR_A.lat) * METERS_PER_DEG_LAT;
const _dx = ANCHOR_B.worldX - ANCHOR_A.worldX;
const _dng = ANCHOR_A.worldZ - ANCHOR_B.worldZ;
const WORLD_SCALE = Math.hypot(_dx, _dng) / Math.hypot(_de, _dn);
const NORTH_ROTATION_RAD = Math.atan2(_dn, _de) - Math.atan2(_dng, _dx);
const COS_ROT = Math.cos(NORTH_ROTATION_RAD);
const SIN_ROT = Math.sin(NORTH_ROTATION_RAD);

function latLonToWorld(lat, lon) {
  const e = (lon - ANCHOR_A.lon) * METERS_PER_DEG_LON;
  const n = (lat - ANCHOR_A.lat) * METERS_PER_DEG_LAT;
  const rotE = e * COS_ROT + n * SIN_ROT;
  const rotN = -e * SIN_ROT + n * COS_ROT;
  return {
    x: ANCHOR_A.worldX + rotE * WORLD_SCALE,
    z: ANCHOR_A.worldZ - rotN * WORLD_SCALE,
  };
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

// --- 3. Exclusion Masks (identical to src/world/cataniaMasks.ts) ---
function makeLandmarkBox(id, lat, lon, halfW, halfD) {
  const pt = latLonToWorld(lat, lon);
  const x = round1(pt.x);
  const z = round1(pt.z);
  return { id, minX: x - halfW, maxX: x + halfW, minZ: z - halfD, maxZ: z + halfD };
}

const LANDMARK_BOXES = [
  makeLandmarkBox('castello_ursino', 37.4989, 15.0846, 30, 30),
  makeLandmarkBox('porto_catania', 37.4965, 15.0955, 165, 118),
  makeLandmarkBox('teatro_massimo', 37.5042, 15.0933, 34, 30),
  makeLandmarkBox('benedettini', 37.5037, 15.0801, 66, 52),
  makeLandmarkBox('stazione_centrale', 37.507, 15.1003, 54, 34),
  makeLandmarkBox('le_ciminiere', 37.5103, 15.1021, 46, 34),
  makeLandmarkBox('ognina', 37.5268, 15.1154, 92, 86),
  makeLandmarkBox('stadio_massimino', 37.5159, 15.0717, 70, 56),
];

const HERO_BOXES = [
  { id: 'hero:city_core', minX: -235, maxX: 958, minZ: -1286, maxZ: 132 },
  { id: 'hero:duomo_apron', minX: -108, maxX: 112, minZ: -102, maxZ: 132 },
  { id: 'hero:lungomare_north_ribbon', minX: 930, maxX: 966, minZ: -1290, maxZ: -175 },
];

function rectIntersectsCorso(cx, cz, w, d, pad = 1.0) {
  const hw = w * 0.5 + pad;
  const hd = d * 0.5 + pad;
  if (cx + hw < 3.5 || cx - hw > 962) return false;
  if (cz + hd < -755 || cz - hd > -455) return false;
  const xs = [cx - hw, cx, cx + hw];
  const zs = [cz - hd, cz, cz + hd];
  for (const x of xs) {
    for (const z of zs) {
      const { s, u } = worldToCorso(x, z);
      if (s < 4 || s > 953) continue;
      const envHalfU = s < 245 ? 28.5 : 31.5;
      if (Math.abs(u) <= envHalfU) return true;
      if (Math.abs(s - 245) <= 31 && u >= -38 && u <= 53) return true;
      if (Math.abs(s - 408) <= 40 && u >= -66 && u <= 65) return true;
      if (Math.abs(s - 898) <= 47 && u >= -57 && u <= 56) return true;
    }
  }
  return false;
}

function isBoxExcluded(minX, maxX, minZ, maxZ, pad = 2.5) {
  for (const b of HERO_BOXES) {
    if (minX <= b.maxX + pad && maxX >= b.minX - pad && minZ <= b.maxZ + pad && maxZ >= b.minZ - pad) {
      return true;
    }
  }
  for (const b of LANDMARK_BOXES) {
    if (minX <= b.maxX + pad && maxX >= b.minX - pad && minZ <= b.maxZ + pad && maxZ >= b.minZ - pad) {
      return true;
    }
  }
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  return rectIntersectsCorso(cx, cz, maxX - minX, maxZ - minZ, pad);
}

function isPointInHeroOrLandmark(x, z, pad = 1.5) {
  for (const b of HERO_BOXES) {
    if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) return true;
  }
  for (const b of LANDMARK_BOXES) {
    if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) return true;
  }
  return rectIntersectsCorso(x, z, pad * 2, pad * 2, 0.5);
}

// --- 4. Geometry Helpers (Douglas-Peucker, Signed Area, Deterministic Hash) ---
function hashInt(n) {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

function perpDistSq(p, a, b) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-9) {
    const px = p[0] - a[0];
    const pz = p[1] - a[1];
    return px * px + pz * pz;
  }
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const px = p[0] - (a[0] + t * dx);
  const pz = p[1] - (a[1] + t * dz);
  return px * px + pz * pz;
}

function simplifyPolyline(pts, tol) {
  if (pts.length <= 2) return pts;
  const tolSq = tol * tol;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop();
    let maxDistSq = 0;
    let idx = -1;
    for (let i = start + 1; i < end; i++) {
      const d = perpDistSq(pts[i], pts[start], pts[end]);
      if (d > maxDistSq) {
        maxDistSq = d;
        idx = i;
      }
    }
    if (maxDistSq > tolSq && idx !== -1) {
      keep[idx] = 1;
      stack.push([start, idx], [idx, end]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (keep[i]) out.push(pts[i]);
  }
  return out;
}

function simplifyPolygon(rawPts, tol = 0.4) {
  if (!rawPts || rawPts.length < 3) return null;
  // Remove closing duplicate vertex
  let pts = rawPts.slice();
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.05) {
    pts.pop();
  }
  if (pts.length < 3) return null;

  // Simplify open ring by anchoring on farthest pair
  if (pts.length > 4) {
    const closed = [...pts, pts[0]];
    const simp = simplifyPolyline(closed, tol);
    if (simp.length >= 4) {
      simp.pop();
      pts = simp;
    }
  }

  // Deduplicate adjacent near-identical vertices
  const clean = [];
  for (let i = 0; i < pts.length; i++) {
    const p = [round1(pts[i][0]), round1(pts[i][1])];
    const prev = clean[clean.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) >= 0.25) {
      clean.push(p);
    }
  }
  if (clean.length >= 2) {
    const f = clean[0];
    const l = clean[clean.length - 1];
    if (Math.hypot(f[0] - l[0], f[1] - l[1]) < 0.25) clean.pop();
  }
  if (clean.length < 3) return null;

  // Signed shoelace area in XZ plane
  let area2 = 0;
  for (let i = 0; i < clean.length; i++) {
    const a = clean[i];
    const b = clean[(i + 1) % clean.length];
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  const area = Math.abs(area2) * 0.5;
  if (area < 6.0) return null;

  // Enforce consistent winding (positive shoelace area in XZ)
  if (area2 < 0) clean.reverse();
  return { pts: clean, area };
}

function parseMeters(val) {
  if (!val || typeof val !== 'string') return null;
  const cleaned = val.trim().toLowerCase().replace(',', '.');
  const m = cleaned.match(/^([0-9]+(?:\.[0-9]+)?)\s*(m|meters|metres|ft|')?$/);
  if (!m) return null;
  const num = parseFloat(m[1]);
  if (!Number.isFinite(num) || num <= 0 || num > 140) return null;
  if (m[2] === 'ft' || m[2] === "'") return num * 0.3048;
  return num;
}

function classifyBuilding(tags, cx, cz, areaWorld, osmId) {
  const bType = (tags.building || '').toLowerCase();
  const amenity = (tags.amenity || '').toLowerCase();
  const historic = Boolean(tags.historic || bType === 'church' || bType === 'cathedral' || bType === 'chapel' || bType === 'palace');
  const distFromCenter = Math.hypot(cx - 10, cz + 250);
  const inHistoricCenter = distFromCenter < 750 && cz > -850 && cz < 220;
  const inPortOrIndustrial =
    cz > 120 ||
    bType === 'industrial' ||
    bType === 'warehouse' ||
    bType === 'hangar' ||
    bType === 'manufacture' ||
    bType === 'shed' ||
    bType === 'garage' ||
    bType === 'garages';

  const isCivic =
    bType === 'civic' ||
    bType === 'public' ||
    bType === 'university' ||
    bType === 'school' ||
    bType === 'hospital' ||
    bType === 'train_station' ||
    bType === 'church' ||
    bType === 'cathedral' ||
    amenity === 'school' ||
    amenity === 'university' ||
    amenity === 'hospital' ||
    amenity === 'townhall' ||
    amenity === 'theatre';

  // Style s: 0=storico/centro, 1=moderno/residenziale, 2=civico/monumentale, 3=industriale/porto
  let style = 1;
  if (isCivic) style = 2;
  else if (inPortOrIndustrial) style = 3;
  else if (historic || inHistoricCenter) style = 0;

  const hHash = hashInt(osmId);
  const u01 = (hHash % 1000) / 1000;
  const palette = (hHash >>> 10) % 8;

  // Height priority: 1. height tag, 2. building:levels * 3.2, 3. zone/area deterministic fallback
  let realH = parseMeters(tags.height || tags['building:height']);
  let est = 0;
  if (realH == null && tags['building:levels']) {
    const lv = parseFloat(String(tags['building:levels']).replace(',', '.'));
    if (Number.isFinite(lv) && lv > 0 && lv <= 30) {
      realH = lv * 3.2;
    }
  }
  if (realH == null) {
    est = 1;
    if (style === 3) {
      realH = 6.0 + u01 * 4.2; // 6-10.2m industrial/port
    } else if (style === 2) {
      realH = 13.0 + u01 * 7.5; // 13-20.5m civic/monumental
    } else if (style === 0) {
      // Historic center: 11-18m (taller for larger palazzi)
      const areaBoost = Math.min(3.0, areaWorld / 300);
      realH = 11.0 + u01 * 5.0 + areaBoost * 0.7;
    } else {
      // Modern residential neighborhoods: 9-16m (tower blocks for larger footprints)
      const areaBoost = Math.min(4.0, areaWorld / 260);
      realH = 9.0 + u01 * 5.5 + areaBoost * 0.6;
    }
    // Small outbuildings/kiosks
    if (areaWorld < 22) realH = Math.min(realH, 5.2 + u01 * 2.5);
  }

  // Scale height with WORLD_SCALE (keeping visually rich architectural silhouette in ~1:2 world)
  // Note: existing Hero buildings are 11-22 game units (~25-45% taller than strict 0.43x so 4-5 story facades look natural next to 1.75m player)
  const worldH = round1(Math.max(2.8, Math.min(42.0, realH * Math.max(WORLD_SCALE, 0.56))));
  return { h: worldH, s: style, p: palette, est };
}

const ROAD_CLASS_MAP = {
  motorway: { c: 'motorway', wReal: 14.0 },
  motorway_link: { c: 'motorway', wReal: 9.0 },
  trunk: { c: 'trunk', wReal: 12.5 },
  trunk_link: { c: 'trunk', wReal: 8.5 },
  primary: { c: 'primary', wReal: 11.0 },
  primary_link: { c: 'primary', wReal: 8.0 },
  secondary: { c: 'secondary', wReal: 9.2 },
  secondary_link: { c: 'secondary', wReal: 7.2 },
  tertiary: { c: 'tertiary', wReal: 7.6 },
  tertiary_link: { c: 'tertiary', wReal: 6.2 },
  unclassified: { c: 'residential', wReal: 6.2 },
  residential: { c: 'residential', wReal: 5.8 },
  living_street: { c: 'residential', wReal: 5.0 },
  pedestrian: { c: 'pedestrian', wReal: 4.8 },
  cycleway: { c: 'cycleway', wReal: 2.8 },
};

// --- 5. Resilient Overpass Fetcher with 4x4 Grid, Disk Cache & Mirror Rotation ---
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function buildOverpassQuery(s, w, n, e) {
  const bb = `${s.toFixed(5)},${w.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)}`;
  return `[out:json][timeout:42];
(
  way["building"](${bb});
  relation["building"]["type"="multipolygon"](${bb});
  way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street|pedestrian|cycleway)$"](${bb});
  way["leisure"~"^(park|garden|pitch)$"](${bb});
  way["landuse"~"^(grass|recreation_ground|meadow|village_green)$"](${bb});
  way["natural"="coastline"](${bb});
  way["man_made"~"^(pier|breakwater|quay)$"](${bb});
  node["place"~"^(suburb|quarter|neighbourhood|hamlet)$"]["name"](${bb});
  way["place"~"^(suburb|quarter|neighbourhood)$"]["name"](${bb});
);
out geom qt;`;
}

let mirrorCursor = 0;

async function fetchTileWithRetry(r, c, s, w, n, e) {
  const cachePath = path.join(CACHE_DIR, `tile_${r}_${c}.json`);
  try {
    const raw = await fs.readFile(cachePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.elements)) {
      return { data: parsed, fromCache: true };
    }
  } catch {
    // Cache miss or invalid JSON -> download fresh
  }

  const query = buildOverpassQuery(s, w, n, e);
  let lastErr = null;

  for (let attempt = 0; attempt < RETRY_BACKOFF_MS.length; attempt++) {
    const mIdx = (mirrorCursor + attempt) % OVERPASS_MIRRORS.length;
    const mirrorUrl = OVERPASS_MIRRORS[mIdx];
    try {
      const res = await fetch(mirrorUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          Accept: 'application/json',
          'User-Agent': 'Catania3DMapBuilder/1.0 (ODbL Offline Pipeline)',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} from ${mirrorUrl}`);
      }
      const text = await res.text();
      if (!text.trim().startsWith('{')) {
        throw new Error(`Non-JSON Overpass response from ${mirrorUrl}: ${text.slice(0, 100)}`);
      }
      const json = JSON.parse(text);
      if (!Array.isArray(json.elements)) {
        throw new Error(`Malformed Overpass JSON from ${mirrorUrl}`);
      }

      // Stick to the mirror that just succeeded so subsequent tiles stay fast
      mirrorCursor = mIdx;
      await fs.writeFile(cachePath, JSON.stringify(json));
      return { data: json, fromCache: false };
    } catch (err) {
      lastErr = err;
      const waitMs = RETRY_BACKOFF_MS[attempt];
      console.warn(
        `  [tile ${r},${c}] attempt ${attempt + 1}/${RETRY_BACKOFF_MS.length} failed (${err.message}); retrying in ${(waitMs / 1000).toFixed(1)}s...`,
      );
      if (attempt < RETRY_BACKOFF_MS.length - 1) {
        await sleep(waitMs);
      }
    }
  }

  throw new Error(`Failed tile (${r},${c}) after all retries: ${lastErr?.message || 'unknown error'}`);
}

// --- 6. Curated Authoritative Catania Districts (supplementing OSM place nodes) ---
const CURATED_DISTRICTS = [
  { name: 'Centro Storico · Duomo', lat: 37.5024, lon: 15.087, r: 420 },
  { name: 'Civita', lat: 37.5025, lon: 15.0938, r: 380 },
  { name: 'San Berillo', lat: 37.5078, lon: 15.0935, r: 380 },
  { name: 'Castello Ursino · San Cristoforo', lat: 37.4972, lon: 15.0835, r: 520 },
  { name: 'Porto di Catania', lat: 37.496, lon: 15.096, r: 580 },
  { name: 'Playa di Catania', lat: 37.482, lon: 15.085, r: 820 },
  { name: 'Fortino · Palestro', lat: 37.5008, lon: 15.0748, r: 480 },
  { name: 'Antico Corso · Benedettini', lat: 37.5055, lon: 15.0785, r: 460 },
  { name: 'Borgo · Piazza Cavour', lat: 37.5198, lon: 15.0822, r: 520 },
  { name: 'Cibali · Stadio Massimino', lat: 37.5162, lon: 15.0715, r: 620 },
  { name: 'Vulcania · Piazza Aldo Moro', lat: 37.5235, lon: 15.091, r: 540 },
  { name: 'Corso Italia · Piazza Verga', lat: 37.5142, lon: 15.0958, r: 460 },
  { name: 'Piazza Europa · Borghetto Europa', lat: 37.5152, lon: 15.1072, r: 480 },
  { name: 'Picanello', lat: 37.5218, lon: 15.1045, r: 620 },
  { name: 'Ognina · Porticciolo', lat: 37.5272, lon: 15.1145, r: 680 },
  { name: 'Scogliera · Lungomare Nord', lat: 37.5345, lon: 15.121, r: 720 },
  { name: 'Canalicchio', lat: 37.535, lon: 15.097, r: 720 },
  { name: 'Barriera del Bosco', lat: 37.534, lon: 15.083, r: 740 },
  { name: 'San Giovanni Galermo', lat: 37.5365, lon: 15.063, r: 760 },
  { name: 'Nesima', lat: 37.5145, lon: 15.0565, r: 740 },
  { name: 'Monte Po', lat: 37.5015, lon: 15.0525, r: 720 },
  { name: 'San Giorgio · Librino Nord', lat: 37.4845, lon: 15.062, r: 850 },
  { name: 'Zia Lisa · Angeli Custodi', lat: 37.4905, lon: 15.0755, r: 620 },
  { name: 'Stazione Centrale · Le Ciminiere', lat: 37.5086, lon: 15.1012, r: 420 },
];

// --- 7. Main Pipeline Execution ---
async function main() {
  const t0 = Date.now();
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.mkdir(CHUNKS_DIR, { recursive: true });

  console.log('=== Catania Full 3D OSM Pipeline ===');
  console.log(
    `Projection: WORLD_SCALE=${WORLD_SCALE.toFixed(5)}, NORTH_ROTATION=${((NORTH_ROTATION_RAD * 180) / Math.PI).toFixed(3)} deg`,
  );

  const dLat = (BBOX.north - BBOX.south) / GRID_ROWS;
  const dLon = (BBOX.east - BBOX.west) / GRID_COLS;

  const seenElements = new Map();
  let downloadedTiles = 0;
  let cachedTiles = 0;
  let failedTiles = 0;

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const s = Math.max(BBOX.south, BBOX.south + r * dLat - TILE_OVERLAP);
      const n = Math.min(BBOX.north, BBOX.south + (r + 1) * dLat + TILE_OVERLAP);
      const w = Math.max(BBOX.west, BBOX.west + c * dLon - TILE_OVERLAP);
      const e = Math.min(BBOX.east, BBOX.west + (c + 1) * dLon + TILE_OVERLAP);

      try {
        const { data, fromCache } = await fetchTileWithRetry(r, c, s, w, n, e);
        if (fromCache) {
          cachedTiles++;
          console.log(`  [tile ${r},${c}] cached (${data.elements.length} elements)`);
        } else {
          downloadedTiles++;
          console.log(`  [tile ${r},${c}] downloaded (${data.elements.length} elements)`);
          await sleep(REQUEST_PAUSE_MS);
        }
        for (const el of data.elements) {
          const key = `${el.type[0]}${el.id}`;
          if (!seenElements.has(key)) seenElements.set(key, el);
        }
      } catch (err) {
        failedTiles++;
        console.error(`  [tile ${r},${c}] ERROR: ${err.message}`);
      }
    }
  }

  console.log(
    `Tiles done: ${cachedTiles} cached, ${downloadedTiles} downloaded, ${failedTiles} failed. Unique OSM elements: ${seenElements.size}`,
  );
  if (seenElements.size === 0) {
    throw new Error('Zero OSM elements retrieved; aborting pipeline.');
  }

  // Extract & convert features
  const chunks = new Map();
  const getChunk = (cx, cz) => {
    const key = `${cx}_${cz}`;
    let ch = chunks.get(key);
    if (!ch) {
      ch = { cx, cz, buildings: [], roads: [], parks: [] };
      chunks.set(key, ch);
    }
    return ch;
  };

  const coastlineLines = [];
  const piers = [];
  const osmDistricts = [];
  const seenDistrictNames = new Set();

  let totalBuildings = 0;
  let excludedBuildings = 0;
  let degenerateBuildings = 0;
  let estimatedHeights = 0;
  let totalRoads = 0;
  let totalParks = 0;

  let worldMinX = Infinity;
  let worldMaxX = -Infinity;
  let worldMinZ = Infinity;
  let worldMaxZ = -Infinity;

  const trackBounds = (x, z) => {
    if (x < worldMinX) worldMinX = x;
    if (x > worldMaxX) worldMaxX = x;
    if (z < worldMinZ) worldMinZ = z;
    if (z > worldMaxZ) worldMaxZ = z;
  };

  const processBuildingRing = (rawLatLon, tags, osmId) => {
    if (!rawLatLon || rawLatLon.length < 3) return;
    const worldPts = rawLatLon.map((g) => {
      const p = latLonToWorld(g.lat, g.lon);
      return [p.x, p.z];
    });
    const simplified = simplifyPolygon(worldPts, 0.4);
    if (!simplified) {
      degenerateBuildings++;
      return;
    }
    const { pts, area } = simplified;
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (const [x, z] of pts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }

    if (isBoxExcluded(minX, maxX, minZ, maxZ, 2.5)) {
      excludedBuildings++;
      return;
    }

    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    trackBounds(minX, minZ);
    trackBounds(maxX, maxZ);

    const meta = classifyBuilding(tags, cx, cz, area, osmId);
    if (meta.est) estimatedHeights++;

    const chunkX = Math.floor(cx / CHUNK_SIZE);
    const chunkZ = Math.floor(cz / CHUNK_SIZE);
    const rec = {
      id: osmId,
      fp: pts,
      h: meta.h,
      s: meta.s,
      p: meta.p,
    };
    if (meta.est) rec.est = 1;
    getChunk(chunkX, chunkZ).buildings.push(rec);
    totalBuildings++;
  };

  for (const el of seenElements.values()) {
    const tags = el.tags || {};

    // 1. Places / Districts
    if (tags.place && tags.name && /^(suburb|quarter|neighbourhood|hamlet)$/.test(tags.place)) {
      let lat = el.lat;
      let lon = el.lon;
      if ((lat == null || lon == null) && Array.isArray(el.geometry) && el.geometry.length > 0) {
        lat = el.geometry.reduce((a, g) => a + g.lat, 0) / el.geometry.length;
        lon = el.geometry.reduce((a, g) => a + g.lon, 0) / el.geometry.length;
      }
      if (lat != null && lon != null) {
        const cleanName = String(tags.name).trim();
        const key = cleanName.toLowerCase();
        if (!seenDistrictNames.has(key)) {
          seenDistrictNames.add(key);
          const wp = latLonToWorld(lat, lon);
          osmDistricts.push({
            name: cleanName,
            place: tags.place,
            lat: Number(lat.toFixed(5)),
            lon: Number(lon.toFixed(5)),
            x: round1(wp.x),
            z: round1(wp.z),
            r: tags.place === 'suburb' ? 420 : tags.place === 'quarter' ? 280 : 210,
          });
        }
      }
      continue;
    }

    // 2. Buildings (ways + multipolygon outer rings)
    if (tags.building) {
      if (el.type === 'way' && Array.isArray(el.geometry)) {
        processBuildingRing(el.geometry, tags, el.id);
      } else if (el.type === 'relation' && Array.isArray(el.members)) {
        let subIdx = 0;
        for (const m of el.members) {
          if (m.type === 'way' && (m.role === 'outer' || m.role === '') && Array.isArray(m.geometry)) {
            processBuildingRing(m.geometry, tags, el.id * 100 + subIdx++);
          }
        }
      }
      continue;
    }

    // 3. Roads (highways)
    if (el.type === 'way' && tags.highway && Array.isArray(el.geometry) && el.geometry.length >= 2) {
      const roadSpec = ROAD_CLASS_MAP[tags.highway];
      if (!roadSpec) continue;

      const worldPts = el.geometry.map((g) => {
        const p = latLonToWorld(g.lat, g.lon);
        return [p.x, p.z];
      });
      const simp = simplifyPolyline(worldPts, 0.55).map(([x, z]) => [round1(x), round1(z)]);
      if (simp.length < 2) continue;

      // Split road into sub-polylines outside Hero Zones / Landmarks so OSM roads never Z-fight Hero streets
      let currentSeg = [];
      const flushSeg = () => {
        if (currentSeg.length < 2) {
          currentSeg = [];
          return;
        }
        // Assign road sub-polyline to its midpoint chunk
        const mid = currentSeg[Math.floor(currentSeg.length * 0.5)];
        const chunkX = Math.floor(mid[0] / CHUNK_SIZE);
        const chunkZ = Math.floor(mid[1] / CHUNK_SIZE);
        const wWorld = round1(Math.max(1.8, roadSpec.wReal * Math.max(WORLD_SCALE, 0.58)));
        const rec = {
          c: roadSpec.c,
          w: wWorld,
          pts: currentSeg,
        };
        if (tags.name) rec.n = String(tags.name).slice(0, 48);
        getChunk(chunkX, chunkZ).roads.push(rec);
        for (const [rx, rz] of currentSeg) trackBounds(rx, rz);
        totalRoads++;
        currentSeg = [];
      };

      for (let i = 0; i < simp.length; i++) {
        const p = simp[i];
        const inside = isPointInHeroOrLandmark(p[0], p[1], 1.5);
        if (!inside) {
          currentSeg.push(p);
        } else {
          flushSeg();
        }
      }
      flushSeg();
      continue;
    }

    // 4. Coastline, piers, breakwaters, quays
    if (el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 2) {
      if (tags.natural === 'coastline') {
        const worldPts = el.geometry.map((g) => {
          const p = latLonToWorld(g.lat, g.lon);
          return [p.x, p.z];
        });
        const simp = simplifyPolyline(worldPts, 1.0).map(([x, z]) => [round1(x), round1(z)]);
        if (simp.length >= 2) coastlineLines.push(simp);
        continue;
      }
      if (tags.man_made && /^(pier|breakwater|quay)$/.test(tags.man_made)) {
        const worldPts = el.geometry.map((g) => {
          const p = latLonToWorld(g.lat, g.lon);
          return [p.x, p.z];
        });
        const simp = simplifyPolyline(worldPts, 0.8).map(([x, z]) => [round1(x), round1(z)]);
        if (simp.length >= 2) {
          piers.push({ kind: tags.man_made, pts: simp });
        }
        continue;
      }
    }

    // 5. Parks & green areas
    if (
      el.type === 'way' &&
      Array.isArray(el.geometry) &&
      el.geometry.length >= 3 &&
      ((tags.leisure && /^(park|garden|pitch)$/.test(tags.leisure)) ||
        (tags.landuse && /^(grass|recreation_ground|meadow|village_green)$/.test(tags.landuse)))
    ) {
      const worldPts = el.geometry.map((g) => {
        const p = latLonToWorld(g.lat, g.lon);
        return [p.x, p.z];
      });
      const simplified = simplifyPolygon(worldPts, 0.8);
      if (!simplified || simplified.area < 35) continue;
      let minX = Infinity,
        maxX = -Infinity,
        minZ = Infinity,
        maxZ = -Infinity;
      for (const [x, z] of simplified.pts) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      if (isBoxExcluded(minX, maxX, minZ, maxZ, 1.0)) continue;
      const cx = (minX + maxX) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const chunkX = Math.floor(cx / CHUNK_SIZE);
      const chunkZ = Math.floor(cz / CHUNK_SIZE);
      getChunk(chunkX, chunkZ).parks.push({
        k: tags.leisure || tags.landuse,
        fp: simplified.pts,
      });
      totalParks++;
    }
  }

  // Merge curated Catania districts with OSM districts
  const finalDistricts = [...osmDistricts];
  for (const cd of CURATED_DISTRICTS) {
    const key = cd.name.toLowerCase();
    if (!seenDistrictNames.has(key)) {
      const wp = latLonToWorld(cd.lat, cd.lon);
      finalDistricts.push({
        name: cd.name,
        place: 'quarter',
        lat: cd.lat,
        lon: cd.lon,
        x: round1(wp.x),
        z: round1(wp.z),
        r: round1(cd.r * WORLD_SCALE),
      });
    }
  }

  // Clean old chunk files before writing fresh ones
  try {
    const existing = await fs.readdir(CHUNKS_DIR);
    await Promise.all(
      existing
        .filter((f) => f.endsWith('.json'))
        .map((f) => fs.unlink(path.join(CHUNKS_DIR, f))),
    );
  } catch {
    // ignore
  }

  // Write chunks & build manifest
  const chunkIndex = [];
  let totalChunkBytes = 0;

  for (const ch of chunks.values()) {
    if (ch.buildings.length === 0 && ch.roads.length === 0 && ch.parks.length === 0) continue;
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

  chunkIndex.sort((a, b) => (a.cx - b.cx) || (a.cz - b.cz));

  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    attribution: 'Map data © OpenStreetMap contributors (ODbL)',
    bbox: BBOX,
    projection: {
      worldScale: Number(WORLD_SCALE.toFixed(6)),
      northRotationRad: Number(NORTH_ROTATION_RAD.toFixed(6)),
      anchorA: ANCHOR_A,
      anchorB: ANCHOR_B,
    },
    chunkSize: CHUNK_SIZE,
    worldBounds: {
      minX: round1(Math.min(-235, worldMinX)),
      maxX: round1(Math.max(958, worldMaxX)),
      minZ: round1(Math.min(-1286, worldMinZ)),
      maxZ: round1(Math.max(132, worldMaxZ)),
    },
    stats: {
      chunks: chunkIndex.length,
      buildings: totalBuildings,
      buildingsExcluded: excludedBuildings,
      buildingsDegenerate: degenerateBuildings,
      buildingsEstimatedHeight: estimatedHeights,
      roads: totalRoads,
      parks: totalParks,
      coastlineSegments: coastlineLines.length,
      piers: piers.length,
      districts: finalDistricts.length,
      totalChunkKB: Number((totalChunkBytes / 1024).toFixed(1)),
    },
    chunks: chunkIndex,
  };

  await fs.writeFile(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
  await fs.writeFile(
    path.join(OUT_DIR, 'coastline.json'),
    JSON.stringify({ coastline: coastlineLines, piers }),
  );
  await fs.writeFile(
    path.join(OUT_DIR, 'districts.json'),
    JSON.stringify({ districts: finalDistricts }, null, 2),
  );

  const elapsedS = ((Date.now() - t0) / 1000).toFixed(1);
  console.log('\n=== Pipeline Complete ===');
  console.log(`Elapsed: ${elapsedS}s`);
  console.log(`Chunks: ${chunkIndex.length} (${manifest.stats.totalChunkKB} KB total)`);
  console.log(
    `Buildings: ${totalBuildings} kept (${excludedBuildings} excluded by Hero/Landmark masks, ${degenerateBuildings} degenerate, ${estimatedHeights} estimated heights)`,
  );
  console.log(`Roads: ${totalRoads} | Parks: ${totalParks} | Coastline ways: ${coastlineLines.length} | Piers: ${piers.length}`);
  console.log(`Districts: ${finalDistricts.length}`);
  console.log(`World bounds: x=[${manifest.worldBounds.minX}, ${manifest.worldBounds.maxX}], z=[${manifest.worldBounds.minZ}, ${manifest.worldBounds.maxZ}]`);
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
