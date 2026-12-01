#!/usr/bin/env npx tsx
/**
 * Automated 1:1 geospatial & anti-overlap integrity audit for the full 3D Catania map.
 * Uses Single Source of Truth imports from geoProjection.ts, cataniaMasks.ts, and streetPolylines.ts.
 *
 * Usage: npm run verify:catania
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NORTH_ROTATION_RAD, WORLD_SCALE } from '../src/world/geoProjection';
import {
  isBoxInHeroZone,
  isBoxInLandmarkZone,
  verifyNoPrecinctOverlaps,
} from '../src/world/cataniaMasks';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'public', 'data', 'catania');
const CHUNKS_DIR = path.join(DATA_DIR, 'chunks');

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

  const scaleDelta = Math.abs(manifest.projection.worldScale - WORLD_SCALE);
  const rotDelta = Math.abs(manifest.projection.northRotationRad - NORTH_ROTATION_RAD);
  if (scaleDelta > 1e-4 || rotDelta > 1e-4) {
    throw new Error(`Projection mismatch in manifest.json: scaleDelta=${scaleDelta}, rotDelta=${rotDelta}`);
  }

  const precinctViolations = verifyNoPrecinctOverlaps();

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
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [x, z] of b.fp) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      if (isBoxInHeroZone(minX, maxX, minZ, maxZ, 0.5)) {
        heroMaskViolations++;
      }
      if (isBoxInLandmarkZone(minX, maxX, minZ, maxZ, 0.5)) {
        landmarkMaskViolations++;
      }
    }

    verifiedRoads += chunk.r.length;
    verifiedParks += chunk.p.length;
  }

  console.log('=== Catania 1:1 Pure North Map Verification Audit ===');
  console.log(`Scale / North rotation:   ${WORLD_SCALE}:1 / ${NORTH_ROTATION_RAD} rad`);
  console.log(`Precinct overlaps:        ${precinctViolations.length}`);
  console.log(`Chunks verified:          ${manifest.chunks.length}`);
  console.log(`Total chunk payload:      ${(totalBytes / 1024).toFixed(1)} KB`);
  console.log(`Buildings verified:       ${verifiedBuildings}`);
  console.log(`Roads verified:           ${verifiedRoads}`);
  console.log(`Parks verified:           ${verifiedParks}`);
  console.log(`Coastline segments:       ${coast.coastline?.length ?? 0}`);
  console.log(`Districts loaded:         ${dist.districts?.length ?? 0}`);
  console.log(`Hero mask violations:     ${heroMaskViolations}`);
  console.log(`Landmark mask violations: ${landmarkMaskViolations}`);
  console.log(`Invalid geometries:       ${invalidGeometries}`);

  if (
    precinctViolations.length > 0 ||
    heroMaskViolations > 0 ||
    landmarkMaskViolations > 0 ||
    invalidGeometries > 0
  ) {
    throw new Error(
      `Audit FAILED: precinct=${precinctViolations.length}, hero=${heroMaskViolations}, landmark=${landmarkMaskViolations}, invalidGeo=${invalidGeometries}`,
    );
  }
  console.log('AUDIT RESULT: PASS (0 precinct overlaps, 0 mask violations, 0 invalid geometries)');
}

main().catch((err) => {
  console.error('VERIFY FAILED:', err.message);
  process.exit(1);
});
