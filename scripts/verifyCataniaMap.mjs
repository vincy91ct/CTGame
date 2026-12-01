#!/usr/bin/env node
/**
 * Automated dataset & geospatial integrity audit for the full 3D Catania OSM map.
 * Verifies:
 *  1. manifest.json, coastline.json, districts.json exist and parse cleanly
 *  2. Every chunk file listed in manifest.json exists, is valid JSON, and has valid geometries
 *  3. Projection calibration matches calibrated anchor parameters
 *  4. ZERO OSM buildings overlap any Hero Zone or Phase 3 Landmark exclusion mask
 *  5. Prints full dataset metrics summary
 *
 * Usage: npm run verify:catania
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'public', 'data', 'catania');
const CHUNKS_DIR = path.join(DATA_DIR, 'chunks');

// Mirror the exact Hero & Landmark exclusion boxes from src/world/cataniaMasks.ts
const DEG2RAD = Math.PI / 180;
const REF_LAT = 37.508;
const M_LAT = 111132.92 - 559.82 * Math.cos(2 * REF_LAT * DEG2RAD) + 1.175 * Math.cos(4 * REF_LAT * DEG2RAD);
const M_LON = 111412.84 * Math.cos(REF_LAT * DEG2RAD) - 93.5 * Math.cos(3 * REF_LAT * DEG2RAD);

const CORSO_ORIGIN = { x: 0, z: -671.0 };
const CORSO_RAD = (8.0 * Math.PI) / 180;
const CTX = Math.cos(CORSO_RAD);
const CTZ = Math.sin(CORSO_RAD);
const CNX = -CTZ;
const CNZ = CTX;
const corsoPoint = (s, u = 0) => ({
  x: CORSO_ORIGIN.x + CTX * s + CNX * u,
  z: CORSO_ORIGIN.z + CTZ * s + CNZ * u,
});
const worldToCorso = (x, z) => ({
  s: (x - CORSO_ORIGIN.x) * CTX + (z - CORSO_ORIGIN.z) * CTZ,
  u: (x - CORSO_ORIGIN.x) * CNX + (z - CORSO_ORIGIN.z) * CNZ,
});

const ANCHOR_A = { lat: 37.5138, lon: 15.0837, worldX: CORSO_ORIGIN.x, worldZ: CORSO_ORIGIN.z };
const EUROPA_W = corsoPoint(898.0, 0);
const ANCHOR_B = { lat: 37.5152, lon: 15.1072, worldX: EUROPA_W.x, worldZ: EUROPA_W.z };
const _de = (ANCHOR_B.lon - ANCHOR_A.lon) * M_LON;
const _dn = (ANCHOR_B.lat - ANCHOR_A.lat) * M_LAT;
const _dx = ANCHOR_B.worldX - ANCHOR_A.worldX;
const _dng = ANCHOR_A.worldZ - ANCHOR_B.worldZ;
const WORLD_SCALE = Math.hypot(_dx, _dng) / Math.hypot(_de, _dn);
const NORTH_ROT = Math.atan2(_dn, _de) - Math.atan2(_dng, _dx);
const COS_R = Math.cos(NORTH_ROT);
const SIN_R = Math.sin(NORTH_ROT);

const latLonToWorld = (lat, lon) => {
  const e = (lon - ANCHOR_A.lon) * M_LON;
  const n = (lat - ANCHOR_A.lat) * M_LAT;
  return {
    x: ANCHOR_A.worldX + (e * COS_R + n * SIN_R) * WORLD_SCALE,
    z: ANCHOR_A.worldZ - (-e * SIN_R + n * COS_R) * WORLD_SCALE,
  };
};

const round1 = (v) => Math.round(v * 10) / 10;
const makeLmBox = (id, lat, lon, hw, hd) => {
  const p = latLonToWorld(lat, lon);
  const x = round1(p.x);
  const z = round1(p.z);
  return { id, minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd };
};

const HERO_BOXES = [
  { id: 'hero:city_core', minX: -235, maxX: 958, minZ: -1286, maxZ: 132 },
  { id: 'hero:duomo_apron', minX: -108, maxX: 112, minZ: -102, maxZ: 132 },
  { id: 'hero:lungomare_north_ribbon', minX: 930, maxX: 966, minZ: -1290, maxZ: -175 },
];

const LANDMARK_BOXES = [
  makeLmBox('castello_ursino', 37.4989, 15.0846, 30, 30),
  makeLmBox('porto_catania', 37.4965, 15.0955, 165, 118),
  makeLmBox('teatro_massimo', 37.5042, 15.0933, 34, 30),
  makeLmBox('benedettini', 37.5037, 15.0801, 66, 52),
  makeLmBox('stazione_centrale', 37.507, 15.1003, 54, 34),
  makeLmBox('le_ciminiere', 37.5103, 15.1021, 46, 34),
  makeLmBox('ognina', 37.5268, 15.1154, 92, 86),
  makeLmBox('stadio_massimino', 37.5159, 15.0717, 70, 56),
];

function intersectsCorso(cx, cz, w, d) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  if (cx + hw < 5.5 || cx - hw > 952) return false;
  if (cz + hd < -750 || cz - hd > -460) return false;
  for (const x of [cx - hw, cx, cx + hw]) {
    for (const z of [cz - hd, cz, cz + hd]) {
      const { s, u } = worldToCorso(x, z);
      if (s < 5.5 || s > 945) continue;
      if (Math.abs(u) <= (s < 245 ? 27 : 30)) return true;
    }
  }
  return false;
}

async function main() {
  const manifestRaw = await fs.readFile(path.join(DATA_DIR, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(manifestRaw);

  const coastRaw = await fs.readFile(path.join(DATA_DIR, 'coastline.json'), 'utf8');
  const coast = JSON.parse(coastRaw);

  const distRaw = await fs.readFile(path.join(DATA_DIR, 'districts.json'), 'utf8');
  const dist = JSON.parse(distRaw);

  if (!Array.isArray(manifest.chunks) || manifest.chunks.length === 0) {
    throw new Error('manifest.json has zero chunks');
  }

  // Check projection calibration consistency
  const scaleDelta = Math.abs(manifest.projection.worldScale - WORLD_SCALE);
  const rotDelta = Math.abs(manifest.projection.northRotationRad - NORTH_ROT);
  if (scaleDelta > 1e-4 || rotDelta > 1e-4) {
    throw new Error(`Projection mismatch in manifest.json: scaleDelta=${scaleDelta}, rotDelta=${rotDelta}`);
  }

  let verifiedBuildings = 0;
  let verifiedRoads = 0;
  let verifiedParks = 0;
  let heroMaskViolations = 0;
  let landmarkMaskViolations = 0;
  let invalidGeometries = 0;
  let totalBytes = 0;

  for (const entry of manifest.chunks) {
    const fp = path.join(CHUNKS_DIR, entry.file);
    const raw = await fs.readFile(fp, 'utf8');
    totalBytes += Buffer.byteLength(raw, 'utf8');
    const chunk = JSON.parse(raw);

    if (!Array.isArray(chunk.b) || !Array.isArray(chunk.r) || !Array.isArray(chunk.p)) {
      throw new Error(`Chunk ${entry.file} missing b/r/p arrays`);
    }

    for (const b of chunk.b) {
      verifiedBuildings++;
      if (!Array.isArray(b.fp) || b.fp.length < 3 || !Number.isFinite(b.h) || b.h <= 0) {
        invalidGeometries++;
        continue;
      }
      let minX = Infinity,
        maxX = -Infinity,
        minZ = Infinity,
        maxZ = -Infinity;
      for (const [x, z] of b.fp) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      for (const hb of HERO_BOXES) {
        if (minX <= hb.maxX && maxX >= hb.minX && minZ <= hb.maxZ && maxZ >= hb.minZ) {
          heroMaskViolations++;
          break;
        }
      }
      if (intersectsCorso((minX + maxX) * 0.5, (minZ + maxZ) * 0.5, maxX - minX, maxZ - minZ)) {
        heroMaskViolations++;
      }
      for (const lb of LANDMARK_BOXES) {
        if (minX <= lb.maxX && maxX >= lb.minX && minZ <= lb.maxZ && maxZ >= lb.minZ) {
          landmarkMaskViolations++;
          break;
        }
      }
    }

    verifiedRoads += chunk.r.length;
    verifiedParks += chunk.p.length;
  }

  console.log('=== Catania 3D Map Verification Audit ===');
  console.log(`Chunks verified:          ${manifest.chunks.length}`);
  console.log(`Total chunk payload:      ${(totalBytes / 1024).toFixed(1)} KB`);
  console.log(`Buildings verified:       ${verifiedBuildings}`);
  console.log(`Roads verified:           ${verifiedRoads}`);
  console.log(`Parks verified:           ${verifiedParks}`);
  console.log(`Coastline segments:       ${coast.coastline?.length ?? 0} (piers: ${coast.piers?.length ?? 0})`);
  console.log(`Districts loaded:         ${dist.districts?.length ?? 0}`);
  console.log(`Hero mask violations:     ${heroMaskViolations}`);
  console.log(`Landmark mask violations: ${landmarkMaskViolations}`);
  console.log(`Invalid geometries:       ${invalidGeometries}`);

  if (heroMaskViolations > 0 || landmarkMaskViolations > 0 || invalidGeometries > 0) {
    throw new Error(
      `Audit FAILED: heroViolations=${heroMaskViolations}, landmarkViolations=${landmarkMaskViolations}, invalidGeo=${invalidGeometries}`,
    );
  }
  console.log('AUDIT RESULT: PASS (0 mask violations, 0 invalid geometries)');
}

main().catch((err) => {
  console.error('VERIFY FAILED:', err.message);
  process.exit(1);
});
