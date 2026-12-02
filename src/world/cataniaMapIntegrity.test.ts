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
import {
  CATANIA_STANDALONE_STRUCTURES,
  STRUCTURE_BY_ID,
  getStructureWorldPolygon,
} from './cataniaRegistry';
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
  ARCHI_MARINA_SPLINE_POINTS,
  GIARDINO_PACINI_BASE_Y,
  GIARDINO_PACINI_POLYGON,
  GIARDINO_PACINI_SPAWN,
  PIAZZA_BORSELLINO_BASE_Y,
  PIAZZA_BORSELLINO_POLYGON,
  PIAZZA_BORSELLINO_SPAWN,
  PONTICELLO_BRIDGE,
  giardinoPaciniGroundHeight,
  giardinoPaciniLocationName,
} from './sectors/giardinoPaciniLayout';
import {
  PAVE_Y,
  duomoEtneaGroundHeight,
  duomoEtneaLocationName,
} from './duomoEtneaLayout';
import { pointInOBB, pointInPolygon2D } from './orientedFrame';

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

test('Standalone Hero Structures & Iconic Landmarks have ZERO overlaps and match real 1:1 WGS84 anchors', () => {
  assert.ok(HERO_CORRIDOR_OBBS.length >= 20, `should have >= 20 tight real-aligned standalone Hero OBBs, got ${HERO_CORRIDOR_OBBS.length}`);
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

  // Polyline clipping removes segments crossing solid Cattedrale di Sant'Agata while keeping outer segments
  const cathedralCrossLine: [number, number][] = [
    [20, -34],
    [45, -34],
    [104.5, -34],
    [165, -34],
    [195, -34],
  ];
  const clipped = clipPolylineOutsideMasks(cathedralCrossLine, isPointInMonumentalRoadMask);
  assert.equal(clipped.length, 2, 'clipPolylineOutsideMasks should keep both outer segments and drop the solid interior');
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

test('Real-aligned Giardino Pacini, Piazza Paolo Borsellino, Archi della Marina & Duomo-South preserve real streets and walkable heights', () => {
  assert.equal(GIARDINO_PACINI_POLYGON.length, 39, 'Giardino Pacini must match exact 39-vertex OSM WAY 5029615');
  assert.equal(PIAZZA_BORSELLINO_POLYGON.length, 8, 'Piazza Borsellino must use its 8-vertex trapezoid');
  assert.ok(ARCHI_MARINA_SPLINE_POINTS.length >= 6, 'Archi della Marina must follow a multi-point curved viaduct');

  // Spawn points sit strictly inside their real OSM polygons
  assert.equal(pointInPolygon2D(GIARDINO_PACINI_SPAWN.x, GIARDINO_PACINI_SPAWN.z, GIARDINO_PACINI_POLYGON), true);
  assert.equal(pointInPolygon2D(PIAZZA_BORSELLINO_SPAWN.x, PIAZZA_BORSELLINO_SPAWN.z, PIAZZA_BORSELLINO_POLYGON), true);

  // Zero OSM chunk buildings leak inside real Giardino Pacini or Piazza Paolo Borsellino polygons
  const c00Path = path.join(DATA_ROOT, 'chunks', 'c_0_0.json');
  const c00 = JSON.parse(fs.readFileSync(c00Path, 'utf8')) as RawChunkFile;
  let leaked = 0;
  for (const b of c00.b ?? []) {
    if (b.fp.length < 3) continue;
    const cx = b.fp.reduce((s, p) => s + p[0], 0) / b.fp.length;
    const cz = b.fp.reduce((s, p) => s + p[1], 0) / b.fp.length;
    const inPaciniOrPlaza =
      pointInPolygon2D(cx, cz, GIARDINO_PACINI_POLYGON) ||
      pointInPolygon2D(cx, cz, PIAZZA_BORSELLINO_POLYGON);
    if (inPaciniOrPlaza && !isPolygonExcludedFromOSM(b.fp, 4)) {
      leaked++;
    }
  }
  assert.equal(leaked, 0, 'Zero OSM buildings may leak inside Giardino Pacini or Piazza Paolo Borsellino');

  // Surrounding arterial streets & Porta Uzeda remain unmasked, while Giardino Pacini interior is masked
  assert.equal(isPointInMonumentalRoadMask(56, 61), false, 'Via Cardinale Dusmet must remain unmasked');
  assert.equal(isPointInMonumentalRoadMask(126, 95), false, 'Via Ionica must remain unmasked');
  assert.equal(isPointInMonumentalRoadMask(142, 168), false, 'Via Alcalà must remain unmasked');
  assert.equal(isPointInMonumentalRoadMask(185, 120), false, 'Rotatoria Porto (SS114) must remain unmasked');
  assert.equal(isPointInMonumentalRoadMask(52.4, 43.9), false, 'Porta Uzeda road passage must remain unmasked');
  assert.equal(isPointInMonumentalRoadMask(GIARDINO_PACINI_SPAWN.x, GIARDINO_PACINI_SPAWN.z), true, 'Giardino Pacini interior must mask cross-cutting OSM stubs');

  // Walkable elevation continuity across Giardino Pacini, Ponticello sull'Amenano, Piazza Borsellino, Pescheria & Chierici cortile
  const parkY = giardinoPaciniGroundHeight(GIARDINO_PACINI_SPAWN.x, GIARDINO_PACINI_SPAWN.z);
  const bridgeY = giardinoPaciniGroundHeight(PONTICELLO_BRIDGE.x, PONTICELLO_BRIDGE.z);
  const plazaY = giardinoPaciniGroundHeight(PIAZZA_BORSELLINO_SPAWN.x, PIAZZA_BORSELLINO_SPAWN.z);

  assert.ok(parkY !== null && Math.abs(parkY - GIARDINO_PACINI_BASE_Y) < 0.01);
  assert.ok(bridgeY !== null && bridgeY > parkY + 0.45, `Ponticello peak must rise above park level: ${bridgeY}`);
  assert.ok(plazaY !== null && Math.abs(plazaY - PIAZZA_BORSELLINO_BASE_Y) < 0.01);

  const chiericiY = duomoEtneaGroundHeight(STRUCTURE_BY_ID.palazzo_chierici.x, STRUCTURE_BY_ID.palazzo_chierici.z, 0.15);
  const pescheriaY = duomoEtneaGroundHeight(-8.5, 25.0, 0.15);
  const uzedaY = duomoEtneaGroundHeight(STRUCTURE_BY_ID.porta_uzeda.x, STRUCTURE_BY_ID.porta_uzeda.z, 0.15);
  assert.ok(chiericiY !== null && Math.abs(chiericiY - PAVE_Y) < 0.01, `Chierici courtyard should be walkable at PAVE_Y: ${chiericiY}`);
  assert.ok(pescheriaY !== null && Math.abs(pescheriaY - 0.08) < 0.01, `Pescheria basin should sit at 0.08m: ${pescheriaY}`);
  assert.ok(uzedaY !== null && Math.abs(uzedaY - 0.045) < 0.01, `Porta Uzeda street pass should sit at 0.045m: ${uzedaY}`);

  // Location names resolve accurately
  assert.equal(giardinoPaciniLocationName(GIARDINO_PACINI_SPAWN.x, GIARDINO_PACINI_SPAWN.z), 'Giardino Pacini');
  assert.equal(giardinoPaciniLocationName(PIAZZA_BORSELLINO_SPAWN.x, PIAZZA_BORSELLINO_SPAWN.z), 'Piazza Alcalà · Piazza Paolo Borsellino');
  assert.equal(duomoEtneaLocationName(52.4, 43.9), 'Porta Uzeda');
  assert.equal(duomoEtneaLocationName(-21.3, 8.3), 'Palazzo San Demetrio · Via Garibaldi');
  assert.equal(duomoEtneaLocationName(22.7, 15.9), 'Palazzo del Seminario dei Chierici');
  assert.equal(duomoEtneaLocationName(76.0, 22.0), 'Palazzo Arcivescovile · Museo Diocesano');
});

test('All standalone structures maintain 1:1 native proportions, keep real OSM Via Etnea 100% open, and match 2D map catalog parity', () => {
  // 1. No structure may be stretched/distorted beyond 1.35x aspect ratio
  for (const s of CATANIA_STANDALONE_STRUCTURES) {
    const ratio = Math.max(s.scaleX / s.scaleZ, s.scaleZ / s.scaleX);
    assert.ok(
      ratio <= 1.35,
      `Structure "${s.id}" has distorted aspect ratio ${ratio.toFixed(2)} (scaleX=${s.scaleX}, scaleZ=${s.scaleZ})`,
    );
  }

  // 2. Cruciform Cathedral silhouette has 12 real-aligned vertices
  const cathPoly = getStructureWorldPolygon(STRUCTURE_BY_ID.cattedrale_sant_agata);
  assert.equal(cathPoly.length, 12, 'Cattedrale di Sant\'Agata should expose its 12-vertex cruciform world polygon');

  // 3. Real OSM Via Etnea spine (u = 42.6 m across yaw = +0.1946 rad) stays 100% unmasked from Porta Uzeda to Quattro Canti
  const cosY = Math.cos(0.1946);
  const sinY = Math.sin(0.1946);
  const viaEtneaU = 42.6;
  for (let v = 45; v >= -315; v -= 15) {
    const wx = viaEtneaU * cosY + v * sinY;
    const wz = -viaEtneaU * sinY + v * cosY;
    assert.equal(
      isPointInMonumentalRoadMask(wx, wz),
      false,
      `Real OSM Via Etnea spine was unexpectedly masked at v=${v} (${wx.toFixed(1)}, ${wz.toFixed(1)})`,
    );
  }

  // 4. 2D map catalog Duomo & Università places sit directly inside their real standalone OBBs
  const places = buildCataniaPlaceCatalog([]);
  const duomoPlace = places.find((p) => p.id === 'piazza_duomo');
  const uniPlace = places.find((p) => p.id === 'piazza_universita');
  assert.ok(duomoPlace, 'Catalog must contain piazza_duomo');
  assert.ok(uniPlace, 'Catalog must contain piazza_universita');
  assert.equal(
    pointInOBB(duomoPlace.x, duomoPlace.z, STRUCTURE_BY_ID.piazza_duomo_plaza.obb, 0),
    true,
    'piazza_duomo teleport must lie inside real piazza_duomo_plaza OBB',
  );
  assert.equal(
    pointInOBB(uniPlace.x, uniPlace.z, STRUCTURE_BY_ID.piazza_universita_plaza.obb, 0),
    true,
    'piazza_universita teleport must lie inside real piazza_universita_plaza OBB',
  );
});

