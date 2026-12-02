import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CATANIA_GEO_ANCHORS,
  NORTH_ROTATION_RAD,
  WORLD_SCALE,
  latLonToWorld,
} from '../src/world/geoProjection';
import {
  CATANIA_Z,
  ETNEA_CORRIDOR_FRAME,
  etneaLocalToWorld,
} from '../src/world/duomoEtneaLayout';
import { CORSO_PLAZAS, corsoPoint } from '../src/world/corsoItaliaLayout';
import {
  LUNGOMARE_METRICS,
  lungomareLocalToWorld,
  lungomareWorldToLocal,
} from '../src/world/lungomare/lungomareLayout';
import {
  LANDMARK_BY_ID,
  isBoxInHeroZone,
  isBoxInLandmarkZone,
  verifyNoPrecinctOverlaps,
} from '../src/world/cataniaMasks';
import {
  circleIntersectsCollider,
  localRectToOBB,
  obbToAABB,
  rayIntersectColliderXZ,
  resolveCircleAgainstCollider,
  type OrientedAABB,
} from '../src/world/orientedFrame';
import { VEHICLE_PROFILES } from '../src/config';

describe('Catania 1:1 Pure Geographic North & Zero-Overlap Audit', () => {
  it('locks WORLD_SCALE to 1.0, Pure Geographic North to 0 rad, and tilts Via Etnea ~13.3° W of North', () => {
    assert.equal(WORLD_SCALE, 1.0);
    assert.equal(NORTH_ROTATION_RAD, 0.0);

    const duomo = latLonToWorld(CATANIA_GEO_ANCHORS.duomo.lat, CATANIA_GEO_ANCHORS.duomo.lon);
    assert.ok(Math.hypot(duomo.x, duomo.z) < 1e-6);

    const etneaDeg = (ETNEA_CORRIDOR_FRAME.yaw * 180) / Math.PI;
    assert.ok(etneaDeg > 9.5 && etneaDeg < 13.5, `Expected Via Etnea real OSM tilt ~10.4° W of North, got ${etneaDeg.toFixed(2)}°`);

    // Walking north along Via Etnea moves NW (-X, -Z) in Pure Geographic North
    const borgo = etneaLocalToWorld(0, CATANIA_Z.piazzaCavourBorgo);
    assert.ok(borgo.x < -280 && borgo.z < -1600, `Unexpected 1:1 Piazza Cavour world position (${borgo.x}, ${borgo.z})`);
  });

  it('matches real Google Maps 1:1 metric distances between all Catania landmarks and plazas', () => {
    const duomo = { x: 0, z: 0 };
    const dist = (a: { x: number; z: number }, b: { x: number; z: number }) =>
      Math.hypot(a.x - b.x, a.z - b.z);

    const uni = etneaLocalToWorld(0, CATANIA_Z.piazzaUniversita);
    const quattroCanti = etneaLocalToWorld(0, CATANIA_Z.quattroCanti);
    const stesicoro = etneaLocalToWorld(0, CATANIA_Z.piazzaStesicoro);
    const bellini = etneaLocalToWorld(0, CATANIA_Z.villaBelliniCenter);
    const roma = etneaLocalToWorld(0, CATANIA_Z.piazzaRomaCenter);
    const borgo = etneaLocalToWorld(0, CATANIA_Z.piazzaCavourBorgo);
    const tondo = etneaLocalToWorld(0, CATANIA_Z.circonvallazione);
    const europa = corsoPoint(CORSO_PLAZAS.europa.sCenter, 0);
    const ognina = latLonToWorld(CATANIA_GEO_ANCHORS.ognina.lat, CATANIA_GEO_ANCHORS.ognina.lon);
    const portaGaribaldi = latLonToWorld(
      CATANIA_GEO_ANCHORS.portaGaribaldi.lat,
      CATANIA_GEO_ANCHORS.portaGaribaldi.lon,
    );

    const checks: [string, number, number, number][] = [
      ['Duomo -> Piazza Università', dist(duomo, uni), 125, 150],
      ['Duomo -> Quattro Canti', dist(duomo, quattroCanti), 295, 325],
      ['Duomo -> Piazza Stesicoro', dist(duomo, stesicoro), 545, 580],
      ['Duomo -> Villa Bellini', dist(duomo, bellini), 895, 950],
      ['Duomo -> Piazza Roma', dist(duomo, roma), 1230, 1280],
      ['Duomo -> Piazza Cavour (Borgo)', dist(duomo, borgo), 1660, 1720],
      ['Duomo -> Tondo Gioeni / Circonvallazione', dist(duomo, tondo), 2680, 2760],
      ['Duomo -> Porta Garibaldi', dist(duomo, portaGaribaldi), 1120, 1220],
      ['Piazza Roma -> Piazza Europa', dist(roma, europa), 1920, 2200],
      ['Piazza Europa -> Ognina', dist(europa, ognina), 1280, 1620],
      ['Duomo -> Castello Ursino', dist(duomo, LANDMARK_BY_ID.castello_ursino), 360, 480],
      ['Duomo -> Monastero Benedettini', dist(duomo, LANDMARK_BY_ID.benedettini), 560, 720],
      ['Duomo -> Teatro Massimo Bellini', dist(duomo, LANDMARK_BY_ID.teatro_massimo), 300, 680],
      ['Duomo -> Stazione Centrale', dist(duomo, LANDMARK_BY_ID.stazione_centrale), 1080, 1320],
      ['Duomo -> Stadio Angelo Massimino', dist(duomo, LANDMARK_BY_ID.stadio_massimino), 1900, 2200],
    ];

    for (const [label, actual, minM, maxM] of checks) {
      assert.ok(
        actual >= minM && actual <= maxM,
        `${label}: expected ${minM}..${maxM} m at 1:1 scale, got ${actual.toFixed(1)} m`,
      );
    }
  });

  it('has strictly ZERO pairwise overlaps among all monument precincts and Hero Corridors', () => {
    const overlaps = verifyNoPrecinctOverlaps();
    assert.deepEqual(overlaps, [], `Detected overlapping precincts/corridors: ${overlaps.join('; ')}`);
  });

  it('guarantees ZERO OSM chunk buildings intrude into Hero OBBs, Monument Precincts, or the Ionian Sea', () => {
    const chunksDir = path.resolve(process.cwd(), 'public/data/catania/chunks');
    const files = fs.readdirSync(chunksDir).filter((f) => f.endsWith('.json'));
    assert.ok(files.length >= 100, `Expected >= 100 1:1 chunks, found ${files.length}`);

    let totalBuildings = 0;
    const violations: string[] = [];

    for (const file of files) {
      const chunk = JSON.parse(fs.readFileSync(path.join(chunksDir, file), 'utf8'));
      for (const b of chunk.b ?? []) {
        const fp = b.fp as [number, number][];
        if (!Array.isArray(fp) || fp.length < 3) continue;
        totalBuildings++;
        let minX = Infinity;
        let maxX = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;
        for (const [vx, vz] of fp) {
          if (vx < minX) minX = vx;
          if (vx > maxX) maxX = vx;
          if (vz < minZ) minZ = vz;
          if (vz > maxZ) maxZ = vz;
        }
        const bx = (minX + maxX) * 0.5;
        const bz = (minZ + maxZ) * 0.5;

        if (isBoxInHeroZone(minX, maxX, minZ, maxZ, 0)) {
          violations.push(`${file} building #${b.id} (${bx.toFixed(1)},${bz.toFixed(1)}) intrudes into Hero OBB`);
        }
        if (isBoxInLandmarkZone(minX, maxX, minZ, maxZ, 0)) {
          violations.push(`${file} building #${b.id} (${bx.toFixed(1)},${bz.toFixed(1)}) intrudes into Monument Precinct`);
        }
        // Check seaward coastline clearance in the Lungomare latitude band
        const loc = lungomareWorldToLocal(bx, bz);
        if (
          loc.z <= LUNGOMARE_METRICS.zSouthEnd &&
          loc.z >= LUNGOMARE_METRICS.zNorthEnd &&
          loc.x > LUNGOMARE_METRICS.coastX - 2
        ) {
          violations.push(`${file} building #${b.id} (${bx.toFixed(1)},${bz.toFixed(1)}) intrudes into Ionian Sea (localX=${loc.x.toFixed(1)})`);
        }
      }
    }

    assert.ok(totalBuildings >= 3000, `Expected >= 3000 real 1:1 intermediate buildings, got ${totalBuildings}`);
    assert.equal(violations.length, 0, `Found ${violations.length} chunk violations:\n${violations.slice(0, 10).join('\n')}`);
  });

  it('performs exact OBB narrow-phase circle collision and raycast on tilted Via Etnea & Lungomare colliders', () => {
    // Construct a realistic tilted palazzo along Via Etnea (yaw = ~13.3°)
    const obb = localRectToOBB(10, 26, -320, -280, ETNEA_CORRIDOR_FRAME);
    const aabb = obbToAABB(obb);
    const collider: OrientedAABB = {
      minX: aabb.minX,
      maxX: aabb.maxX,
      minZ: aabb.minZ,
      maxZ: aabb.maxZ,
      obb,
    };

    // Point clearly inside AABB corner pocket OUTSIDE the tilted OBB must NOT collide!
    const outsidePocket = etneaLocalToWorld(7.0, -278.5);
    assert.equal(circleIntersectsCollider(outsidePocket.x, outsidePocket.z, 0.4, collider), false);

    // Point penetrating the tilted front facade MUST collide and resolve cleanly outward
    const penetrating = etneaLocalToWorld(10.3, -300.0);
    assert.equal(circleIntersectsCollider(penetrating.x, penetrating.z, 0.8, collider), true);
    const hit = resolveCircleAgainstCollider(penetrating.x, penetrating.z, 0.8, collider);
    assert.ok(hit && Math.hypot(hit.pushX, hit.pushZ) > 0.2);

    // Raycast from Via Etnea centerline eastward into the tilted facade hits accurately at 10.0 m
    const rayOrigin = etneaLocalToWorld(0, -300);
    const rayTarget = etneaLocalToWorld(20, -300);
    const rdx = rayTarget.x - rayOrigin.x;
    const rdz = rayTarget.z - rayOrigin.z;
    const len = Math.hypot(rdx, rdz);
    const tHit = rayIntersectColliderXZ(rayOrigin.x, rayOrigin.z, rdx / len, rdz / len, collider, 0, len);
    assert.ok(tHit !== null && Math.abs(tHit - 10.0) < 0.05, `Expected OBB ray hit at ~10.0 m, got ${tHit}`);

    // Verify Lungomare local->world->local roundtrip
    const lPt = lungomareLocalToWorld(LUNGOMARE_METRICS.roadX, -1100);
    const back = lungomareWorldToLocal(lPt.x, lPt.z);
    assert.ok(Math.abs(back.x - LUNGOMARE_METRICS.roadX) < 1e-6 && Math.abs(back.z - -1100) < 1e-6);
  });

  it('calibrates arcade-fast vehicle speeds for smooth 1:1 Catania traversal', () => {
    assert.ok(VEHICLE_PROFILES.sedan.maxSpeed >= 46, 'Sedan maxSpeed should support fast 1:1 traversal');
    assert.ok(VEHICLE_PROFILES.sports.maxSpeed >= 62, 'Sports maxSpeed should support rapid 1:1 traversal');
    assert.ok(VEHICLE_PROFILES.police.maxSpeed >= 54, 'Police cruiser maxSpeed should pursue smoothly at 1:1');
    assert.ok(VEHICLE_PROFILES.motorcycle.maxSpeed >= 58, 'Motorcycle maxSpeed should match 1:1 arcade scale');
  });
});
