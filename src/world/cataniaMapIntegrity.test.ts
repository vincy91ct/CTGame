import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  CATANIA_COASTLINE_POINTS,
  coastXAtZ,
  getCataniaLandPolygon,
  getCataniaSeaPolygon,
  isPointInSea,
  signedCoastDistance,
} from './cataniaCoastline';
import {
  HERO_CORRIDOR_OBBS,
  LANDMARK_ZONES,
  STESICORO_WORLD_ANCHOR,
  clipPolylineOutsideMasks,
  isPointInMonumentalRoadMask,
  isPolygonExcludedFromOSM,
  verifyLandmarkAnchors,
  verifyNoPrecinctOverlaps,
} from './cataniaMasks';
import { CATANIA_GEO_ANCHORS, latLonToWorld } from './geoProjection';
import { CORSO_PLAZAS, corsoPoint } from './corsoItaliaLayout';
import { STESICORO_FRAME, STESICORO_LANDMARKS, STESICORO_Z, stesicoroLocalToWorld } from './stesicoroLayout';
import { frameGroupPosition } from './orientedFrame';
import { buildCataniaPlaceCatalog } from '../fps/cataniaMapStore';
import {
  VILLA_BELLINI_LAYOUT,
  VILLA_BELLINI_POLYGON,
  VILLA_BELLINI_WORLD_CENTER,
  isInViaSantEuplioRoadway,
  isPointInExpandedVillaBellini,
  villaBelliniGroundHeight,
  villaLocalToWorld,
} from './sectors/villaBelliniLayout';
import {
  GIARDINO_PACINI_LAYOUT,
  GIARDINO_PACINI_SPAWN,
  PACINI_ALCALA_ISLAND_OBB,
  PIAZZA_BORSELLINO_SPAWN,
  giardinoPaciniGroundHeight,
  giardinoPaciniLocationName,
  paciniLocalToWorld,
} from './sectors/giardinoPaciniLayout';
import { pointInOBB } from './orientedFrame';

interface RawOsmNetworkRoad {
  c: string;
  w: number;
  pts: [number, number][];
}

interface RawChunkBuilding {
  fp: [number, number][];
  h: number;
}

interface RawChunkRoad {
  pts: [number, number][];
}

interface RawChunkFile {
  b?: RawChunkBuilding[];
  r?: RawChunkRoad[];
}

const DATA_ROOT = path.resolve(process.cwd(), 'public/data/catania');

test('Catania coastline is continuous, monotonic in Z, and leaves ZERO network roads in the Ionian Sea', () => {
  assert.ok(CATANIA_COASTLINE_POINTS.length >= 30, 'coastline should have dense control points');
  for (let i = 1; i < CATANIA_COASTLINE_POINTS.length; i++) {
    assert.ok(
      CATANIA_COASTLINE_POINTS[i][1] < CATANIA_COASTLINE_POINTS[i - 1][1],
      `coastline Z must decrease monotonically from South to North at idx ${i}`,
    );
  }
  assert.ok(getCataniaSeaPolygon().length > CATANIA_COASTLINE_POINTS.length);
  assert.ok(getCataniaLandPolygon().length > CATANIA_COASTLINE_POINTS.length);

  // Spot-check key land vs sea points
  const duomo = latLonToWorld(CATANIA_GEO_ANCHORS.duomo.lat, CATANIA_GEO_ANCHORS.duomo.lon);
  assert.equal(isPointInSea(duomo.x, duomo.z), false, 'Piazza del Duomo must be on land');
  assert.equal(isPointInSea(2800, 0), true, 'Open Ionian Sea east of coast must be sea');
  const playaRoad = latLonToWorld(37.4865, 15.0842);
  assert.equal(isPointInSea(playaRoad.x, playaRoad.z), false, 'La Playa / Viale Kennedy must be on land');
  assert.ok(signedCoastDistance(playaRoad.x, playaRoad.z) < 0, 'La Playa should be west of shoreline');

  const roadsPath = path.join(DATA_ROOT, 'roads_network.json');
  const raw = JSON.parse(fs.readFileSync(roadsPath, 'utf8')) as { roads?: RawOsmNetworkRoad[] } | RawOsmNetworkRoad[];
  const roads: RawOsmNetworkRoad[] = Array.isArray(raw) ? raw : (raw.roads ?? []);
  assert.ok(roads.length > 1000, 'roads_network.json should contain Catania roads');

  let verticesInSea = 0;
  let worstExceedM = 0;
  let worstSample = '';
  for (const rd of roads) {
    for (const [x, z] of rd.pts) {
      const exceed = x - coastXAtZ(z);
      if (exceed > 0) {
        verticesInSea++;
        if (exceed > worstExceedM) {
          worstExceedM = exceed;
          worstSample = `(${x.toFixed(1)}, ${z.toFixed(1)}) exceed=${exceed.toFixed(1)}m`;
        }
      }
    }
  }
  assert.equal(
    verticesInSea,
    0,
    `Found ${verticesInSea} OSM network road vertices in the sea! Worst: ${worstSample}`,
  );
});

test('ZERO OSM chunk buildings and ZERO OSM chunk roads lie on the sea side of the Catania coastline', () => {
  const chunksDir = path.join(DATA_ROOT, 'chunks');
  const files = fs.readdirSync(chunksDir).filter((f) => f.endsWith('.json'));
  assert.ok(files.length > 50, 'should have Catania OSM chunk files');

  let buildingVertsInSea = 0;
  let roadVertsInSea = 0;
  let worst = '';

  for (const f of files) {
    const chunk = JSON.parse(fs.readFileSync(path.join(chunksDir, f), 'utf8')) as RawChunkFile;
    if (chunk.b) {
      for (const b of chunk.b) {
        for (const [x, z] of b.fp) {
          if (isPointInSea(x, z)) {
            buildingVertsInSea++;
            if (!worst) worst = `${f} building (${x.toFixed(1)}, ${z.toFixed(1)}) coastX=${coastXAtZ(z).toFixed(1)}`;
          }
        }
      }
    }
    if (chunk.r) {
      for (const r of chunk.r) {
        for (const [x, z] of r.pts) {
          if (isPointInSea(x, z)) {
            roadVertsInSea++;
            if (!worst) worst = `${f} road (${x.toFixed(1)}, ${z.toFixed(1)}) coastX=${coastXAtZ(z).toFixed(1)}`;
          }
        }
      }
    }
  }

  assert.equal(buildingVertsInSea, 0, `OSM chunk buildings in sea: ${buildingVertsInSea} (${worst})`);
  assert.equal(roadVertsInSea, 0, `OSM chunk roads in sea: ${roadVertsInSea} (${worst})`);
});

test('Monumental Islands & Iconic Landmarks have ZERO overlaps and match real 1:1 WGS84 anchors', () => {
  assert.equal(HERO_CORRIDOR_OBBS.length, 8, 'should have 8 compact real-aligned Monumental Islands');
  assert.equal(LANDMARK_ZONES.length, 10, 'should preserve all 10 Iconic Catania Landmarks');

  const overlaps = verifyNoPrecinctOverlaps();
  assert.deepEqual(overlaps, [], `Precinct overlaps found: ${JSON.stringify(overlaps)}`);

  const anchorResiduals = verifyLandmarkAnchors();
  for (const r of anchorResiduals) {
    assert.ok(r.errorMeters < 1.0, `Landmark ${r.id} anchor residual too high: ${r.errorMeters} m`);
  }

  // Verify Piazza Stesicoro, Piazza Trento, Piazza Giovanni Verga, Piazza Europa anchor alignment (< 5 m)
  const stesicoroCenter = stesicoroLocalToWorld(0, STESICORO_Z);
  const stesicoroGeo = latLonToWorld(CATANIA_GEO_ANCHORS.stesicoro.lat, CATANIA_GEO_ANCHORS.stesicoro.lon);
  assert.ok(
    Math.hypot(stesicoroCenter.x - stesicoroGeo.x, stesicoroCenter.z - stesicoroGeo.z) < 1.0,
    'Piazza Stesicoro center must align within 1m of real WGS84 anchor',
  );
  assert.ok(
    Math.hypot(STESICORO_LANDMARKS[0].x - STESICORO_WORLD_ANCHOR.x, STESICORO_LANDMARKS[0].z - STESICORO_WORLD_ANCHOR.z) < 1.0,
    'STESICORO_LANDMARKS[0] must align with STESICORO_WORLD_ANCHOR',
  );

  const trentoCenter = corsoPoint(CORSO_PLAZAS.trento.sCenter, CORSO_PLAZAS.trento.uCenter);
  const trentoGeo = latLonToWorld(CATANIA_GEO_ANCHORS.trento.lat, CATANIA_GEO_ANCHORS.trento.lon);
  assert.ok(
    Math.hypot(trentoCenter.x - trentoGeo.x, trentoCenter.z - trentoGeo.z) < 1.0,
    'Piazza Trento center must align within 1m of real WGS84 anchor',
  );

  const vergaCenter = corsoPoint(CORSO_PLAZAS.verga.sCenter, CORSO_PLAZAS.verga.uCenter);
  const vergaGeo = latLonToWorld(CATANIA_GEO_ANCHORS.verga.lat, CATANIA_GEO_ANCHORS.verga.lon);
  assert.ok(
    Math.hypot(vergaCenter.x - vergaGeo.x, vergaCenter.z - vergaGeo.z) < 1.0,
    'Piazza Giovanni Verga center must align within 1m of real WGS84 anchor',
  );

  const europaCenter = corsoPoint(CORSO_PLAZAS.europa.sCenter, CORSO_PLAZAS.europa.uCenter);
  const europaGeo = latLonToWorld(CATANIA_GEO_ANCHORS.europa.lat, CATANIA_GEO_ANCHORS.europa.lon);
  assert.ok(
    Math.hypot(europaCenter.x - europaGeo.x, europaCenter.z - europaGeo.z) < 2.0,
    'Piazza Europa center must align within 2m of real WGS84 anchor',
  );
});

test('Expanded Villa Bellini matches real ~8.5 ha Catania perimeter, masks OSM buildings, and preserves Via Sant\'Euplio underpass', () => {
  // Perimeter area sanity check (~218 m × 390 m ≈ 85,020 m²)
  assert.ok(VILLA_BELLINI_LAYOUT.w >= 210 && VILLA_BELLINI_LAYOUT.w <= 230);
  assert.ok(VILLA_BELLINI_LAYOUT.d >= 380 && VILLA_BELLINI_LAYOUT.d <= 405);
  assert.equal(VILLA_BELLINI_POLYGON.length, 4);

  // Real Villa Bellini geographic anchor falls squarely inside the expanded park
  const vbGeo = latLonToWorld(CATANIA_GEO_ANCHORS.villaBellini.lat, CATANIA_GEO_ANCHORS.villaBellini.lon);
  assert.equal(isPointInExpandedVillaBellini(vbGeo.x, vbGeo.z), true, 'Real Villa Bellini anchor must be inside expanded park');
  assert.ok(
    Math.hypot(VILLA_BELLINI_WORLD_CENTER.x - vbGeo.x, VILLA_BELLINI_WORLD_CENTER.z - vbGeo.z) < 90,
    'Expanded Villa Bellini center should encompass real Catania anchor',
  );

  // Every OSM chunk building whose centroid is inside Villa Bellini must be excluded
  const chunksDir = path.join(DATA_ROOT, 'chunks');
  const files = fs.readdirSync(chunksDir).filter((f) => f.endsWith('.json'));
  let leakedBuildings = 0;
  for (const f of files) {
    const chunk = JSON.parse(fs.readFileSync(path.join(chunksDir, f), 'utf8')) as RawChunkFile;
    if (!chunk.b) continue;
    for (const b of chunk.b) {
      if (b.fp.length < 3) continue;
      let cx = 0;
      let cz = 0;
      for (const [x, z] of b.fp) {
        cx += x;
        cz += z;
      }
      cx /= b.fp.length;
      cz /= b.fp.length;
      if (isPointInExpandedVillaBellini(cx, cz) && !isPolygonExcludedFromOSM(b.fp, 3)) {
        leakedBuildings++;
      }
    }
  }
  assert.equal(leakedBuildings, 0, 'Zero OSM buildings may leak inside expanded Villa Bellini');

  // Walkable terrain continuity & two-level Via Sant'Euplio separation
  const entrance = villaLocalToWorld(VILLA_BELLINI_LAYOUT.etneaEntrance.stairStartX, VILLA_BELLINI_LAYOUT.etneaEntrance.cz);
  const bridge = villaLocalToWorld(VILLA_BELLINI_LAYOUT.santEuplio.x, VILLA_BELLINI_LAYOUT.etneaEntrance.cz);
  const vasca = villaLocalToWorld(VILLA_BELLINI_LAYOUT.vascaCigni.x, VILLA_BELLINI_LAYOUT.vascaCigni.z);
  const collinaSud = villaLocalToWorld(VILLA_BELLINI_LAYOUT.collinaSud.x, VILLA_BELLINI_LAYOUT.collinaSud.z);
  const collinaNord = villaLocalToWorld(VILLA_BELLINI_LAYOUT.collinaNord.x, VILLA_BELLINI_LAYOUT.collinaNord.z);

  const yEntrance = villaBelliniGroundHeight(entrance.x, entrance.z, 0.2, 0.2);
  const yBridgeTop = villaBelliniGroundHeight(bridge.x, bridge.z, 0.2, 4.5);
  const yUnderpass = villaBelliniGroundHeight(bridge.x, bridge.z, 0.2, 0.4);
  const yVasca = villaBelliniGroundHeight(vasca.x, vasca.z, 0.2, 1.8);
  const ySud = villaBelliniGroundHeight(collinaSud.x, collinaSud.z, 0.2, 7.4);
  const yNord = villaBelliniGroundHeight(collinaNord.x, collinaNord.z, 0.2, 8.2);

  assert.ok(yEntrance !== null && yEntrance >= 0.2 && yEntrance <= 1.5, `entrance height invalid: ${yEntrance}`);
  assert.ok(yBridgeTop !== null && yBridgeTop >= 4.2 && yBridgeTop <= 4.8, `Cavalcavia top height invalid: ${yBridgeTop}`);
  assert.ok(yUnderpass !== null && yUnderpass <= 0.15, `Via Sant'Euplio underpass height invalid: ${yUnderpass}`);
  assert.ok(yVasca !== null && yVasca >= 1.2 && yVasca <= 2.2, `Vasca dei Cigni terrace height invalid: ${yVasca}`);
  assert.ok(ySud !== null && ySud >= 6.8 && ySud <= 7.8, `Collina Sud height invalid: ${ySud}`);
  assert.ok(yNord !== null && yNord >= 7.6 && yNord <= 8.6, `Collina Nord height invalid: ${yNord}`);

  // Road mask excludes Villa Bellini interior gardens while keeping Via Sant'Euplio roadway open
  assert.equal(isInViaSantEuplioRoadway(bridge.x, bridge.z), true, 'Bridge axis should sit over Via Sant\'Euplio');
  assert.equal(isPointInMonumentalRoadMask(bridge.x, bridge.z), false, 'Via Sant\'Euplio underpass must NOT be masked');
  assert.equal(isPointInMonumentalRoadMask(collinaSud.x, collinaSud.z), true, 'Villa Bellini interior gardens MUST be masked');

  // Polyline clipping removes segments crossing Piazza del Duomo while keeping outer segments
  const duomoCrossLine: [number, number][] = [
    [-180, -18],
    [-110, -18],
    [-10, -18],
    [110, -18],
    [180, -18],
  ];
  const clipped = clipPolylineOutsideMasks(duomoCrossLine, isPointInMonumentalRoadMask);
  assert.equal(clipped.length, 2, 'clipPolylineOutsideMasks should keep both outer segments and drop the interior');
  for (const seg of clipped) {
    for (const [x, z] of seg) {
      assert.equal(isPointInMonumentalRoadMask(x, z), false, 'Clipped output must not keep masked interior points');
    }
  }
});

test('STESICORO_FRAME group mount maps local STESICORO_Z exactly to STESICORO_WORLD_ANCHOR and ZERO map places lie in the sea', () => {
  // Verify THREE.Group position + rotation.y maps local (0, STESICORO_Z) to exact STESICORO_WORLD_ANCHOR
  const grpPos = frameGroupPosition(STESICORO_FRAME);
  const wx = grpPos.x + 0 * STESICORO_FRAME.cos + STESICORO_Z * STESICORO_FRAME.sin;
  const wz = grpPos.z - 0 * STESICORO_FRAME.sin + STESICORO_Z * STESICORO_FRAME.cos;
  assert.ok(
    Math.hypot(wx - STESICORO_WORLD_ANCHOR.x, wz - STESICORO_WORLD_ANCHOR.z) < 0.01,
    `stesicoroGroup mount residual too high: (${wx.toFixed(2)}, ${wz.toFixed(2)}) vs (${STESICORO_WORLD_ANCHOR.x.toFixed(2)}, ${STESICORO_WORLD_ANCHOR.z.toFixed(2)})`,
  );

  // Verify every curated & OSM-district map place is strictly on land
  const manifestPath = path.join(DATA_ROOT, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    districts?: Array<{ name: string; x: number; z: number }>;
  };
  const places = buildCataniaPlaceCatalog(manifest.districts ?? []);
  assert.ok(places.length >= 25, 'place catalog should include curated and district entries');
  for (const p of places) {
    assert.equal(
      isPointInSea(p.x, p.z),
      false,
      `Map place "${p.name}" (${p.id}) sits in the Ionian Sea at (${p.x.toFixed(1)}, ${p.z.toFixed(1)}), coastX=${coastXAtZ(p.z).toFixed(1)}`,
    );
  }
  assert.ok(places.some((p) => p.id === 'giardino_pacini'), 'Catalog must include Giardino Pacini');
  assert.ok(places.some((p) => p.id === 'piazza_borsellino'), 'Catalog must include Piazza Paolo Borsellino (Alcalà)');
});

test('Real-aligned Giardino Pacini & Piazza Alcalà / Paolo Borsellino border directly, mask inner OSM stubs, keep outer roads open, and preserve walkable bridge height', () => {
  const pk = GIARDINO_PACINI_LAYOUT.park;
  const pa = GIARDINO_PACINI_LAYOUT.piazzaAlcala;

  // Giardino Pacini South Gate opens directly onto Piazza Alcalà / Paolo Borsellino (continuous border at lz = +4.0)
  assert.equal(pk.maxZ, pa.minZ, 'Giardino Pacini south border must directly adjoin Piazza Alcalà north border');

  // Spawn points & real OSM garden polygons sit inside PACINI_ALCALA_ISLAND_OBB
  assert.equal(pointInOBB(GIARDINO_PACINI_SPAWN.x, GIARDINO_PACINI_SPAWN.z, PACINI_ALCALA_ISLAND_OBB, 0), true);
  assert.equal(pointInOBB(PIAZZA_BORSELLINO_SPAWN.x, PIAZZA_BORSELLINO_SPAWN.z, PACINI_ALCALA_ISLAND_OBB, 0), true);

  // Zero OSM chunk buildings leak inside PACINI_ALCALA_ISLAND_OBB
  const c00Path = path.join(DATA_ROOT, 'chunks', 'c_0_0.json');
  const c00 = JSON.parse(fs.readFileSync(c00Path, 'utf8')) as RawChunkFile;
  let leaked = 0;
  for (const b of c00.b ?? []) {
    if (b.fp.length < 3) continue;
    const cx = b.fp.reduce((s, p) => s + p[0], 0) / b.fp.length;
    const cz = b.fp.reduce((s, p) => s + p[1], 0) / b.fp.length;
    if (pointInOBB(cx, cz, PACINI_ALCALA_ISLAND_OBB, 0) && !isPolygonExcludedFromOSM(b.fp, 4)) {
      leaked++;
    }
  }
  assert.equal(leaked, 0, 'Zero OSM buildings may leak inside Giardino Pacini or Piazza Paolo Borsellino');

  // Surrounding arterial streets (Via Dusmet, Via Colombo, Via Alcalà) remain unmasked, while park interior is masked
  assert.equal(isPointInMonumentalRoadMask(56, 61), false, 'Via Cardinale Dusmet must remain unmasked');
  assert.equal(isPointInMonumentalRoadMask(100, 231), false, 'Via Cristoforo Colombo / Via Alcalà corner must remain unmasked');
  assert.equal(isPointInMonumentalRoadMask(142, 203), false, 'Via Alcalà south carriageway must remain unmasked');
  assert.equal(isPointInMonumentalRoadMask(GIARDINO_PACINI_SPAWN.x, GIARDINO_PACINI_SPAWN.z), true, 'Giardino Pacini interior must mask cross-cutting OSM roads');

  // Walkable elevation continuity across lawns, arched Ponticello sull'Amenano, South Gate, and Piazza Alcalà
  const bridgeMid = paciniLocalToWorld((pk.bridgeMinX + pk.bridgeMaxX) * 0.5, (pk.bridgeMinZ + pk.bridgeMaxZ) * 0.5);
  const parkY = giardinoPaciniGroundHeight(GIARDINO_PACINI_SPAWN.x, GIARDINO_PACINI_SPAWN.z);
  const bridgeY = giardinoPaciniGroundHeight(bridgeMid.x, bridgeMid.z);
  const southGate = paciniLocalToWorld(0, pk.maxZ);
  const gateY = giardinoPaciniGroundHeight(southGate.x, southGate.z);
  const plazaY = giardinoPaciniGroundHeight(PIAZZA_BORSELLINO_SPAWN.x, PIAZZA_BORSELLINO_SPAWN.z);

  assert.ok(parkY !== null && Math.abs(parkY - pk.baseY) < 0.01);
  assert.ok(bridgeY !== null && bridgeY > parkY + 0.45, `Ponticello peak must rise above park level: ${bridgeY}`);
  assert.ok(gateY !== null && Math.abs(gateY - pa.baseY) < 0.02, `South Gate must meet Piazza Alcalà smoothly: ${gateY}`);
  assert.ok(plazaY !== null && Math.abs(plazaY - pa.baseY) < 0.01);

  // Location names resolve accurately for both halves
  assert.equal(giardinoPaciniLocationName(GIARDINO_PACINI_SPAWN.x, GIARDINO_PACINI_SPAWN.z), 'Giardino Pacini');
  assert.equal(giardinoPaciniLocationName(PIAZZA_BORSELLINO_SPAWN.x, PIAZZA_BORSELLINO_SPAWN.z), 'Piazza Alcalà · Piazza Paolo Borsellino');
});
