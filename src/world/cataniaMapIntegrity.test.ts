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
  isPointInProtectedPlazaPaving,
  isPointInViaEtneaBasolatoCorridor,
  splitRoadPolylineForBasolato,
} from './urban/viaEtneaBasolato';
import {
  abbreviateStreetForRadar,
  formatOsmStreetName,
  isRealOsmStreetName,
  pickMinimapRoadLabels,
  resolveNearestOsmStreet,
} from './osmStreetResolver';
import { getLocationName } from './City';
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
  PIAZZA_ROMA_CENTER,
  PIAZZA_ROMA_POLYGON,
  VILLA_BELLINI_LAYOUT,
  VILLA_BELLINI_MONUMENTS,
  VILLA_BELLINI_POLYGON,
  VILLA_BELLINI_WORLD_CENTER,
  VILLA_SANT_EUPLIO_TUNNEL,
  isInViaSantEuplioRoadway,
  isPointInExpandedVillaBellini,
  villaBelliniGroundHeight,
  villaBelliniLocationName,
} from './sectors/villaBelliniLayout';
import {
  ARCHI_MARINA_SPLINE_POINTS,
  ARCHI_TRANSITION_RAMP_POINTS,
  COASTAL_RAILWAY_SPLINE_POINTS,
  GIARDINO_PACINI_BASE_Y,
  GIARDINO_PACINI_POLYGON,
  GIARDINO_PACINI_SPAWN,
  PIAZZA_BORSELLINO_BASE_Y,
  PIAZZA_BORSELLINO_POLYGON,
  PIAZZA_BORSELLINO_SPAWN,
  PONTICELLO_BRIDGE,
  getGiardinoPaciniMapGeometry,
  giardinoPaciniGroundHeight,
  giardinoPaciniLocationName,
} from './sectors/giardinoPaciniLayout';
import {
  GIARDINETTO_NORD_Y,
  GIARDINO_PROSERPINA_SOUTH_POLYGON,
  GIARDINO_PROSERPINA_Y,
  PASSEGGIATA_MARINA_SPAWN,
  PASSEGGIATA_MARINA_SPLINE,
  PASSEGGIATA_MARINA_Y,
  PIAZZA_MARTIRI_PERIMETER_PALAZZI,
  PIAZZA_MARTIRI_PLAZA_Y,
  PIAZZA_MARTIRI_POLYGON,
  PIAZZA_MARTIRI_SPAWN,
  PIAZZA_MARTIRI_STATUE_POS,
  PIAZZA_MARTIRI_TERRACE_Y,
  getPiazzaMartiriMapGeometry,
  piazzaMartiriGroundHeight,
  piazzaMartiriLocationName,
} from './sectors/piazzaMartiriLayout';
import {
  PAVE_Y,
  duomoEtneaGroundHeight,
  duomoEtneaLocationName,
} from './duomoEtneaLayout';
import {
  STADIO_PITCH_TELEPORT_POS,
  STADIO_TELEPORT_POS,
  cibaliDistrictGroundHeight,
  cibaliDistrictLocationName,
  stadioGroundHeight,
  stadioLocationName,
} from './stadio/stadioLayout';
import { CIBALI_POLYLINES } from './cibali/cibaliLayout';
import {
  BENEDETTINI_METRICS,
  BENEDETTINI_TELEPORTS,
  CHIOSTRO_LEVANTE_RECT,
  CHIOSTRO_PONENTE_RECT,
  ESEDRA_PIAZZA_DANTE_POLYGON,
  MONASTERO_BENEDETTINI_POLYGON,
  PALAZZO_INGRASSIA_POLYGON,
  SAN_NICOLO_ARENA_POLYGON,
  benedettiniGroundHeight,
  benedettiniLocationName,
} from './benedettini/benedettiniLayout';
import { specLocalToWorld } from './cataniaRegistry';
import { pointInOBB, pointInPolygon2D } from './orientedFrame';
import {
  BORGHETTO_PIT_CUTOUT_WORLD,
  DEPOSITO_OFFICINE_POLYGON,
  DEPOSITO_ROTONDA_CENTER,
  DEPOSITO_ROTONDA_POLYGON,
  FONTANA_VELA_CENTER,
  PIAZZA_EUROPA_EAST_POLYGON,
  PIAZZA_EUROPA_PARCO_OVEST_POLYGON,
  PIAZZA_EUROPA_TELEPORTS,
  PIAZZA_SCIASCIA_POLYGON,
  TORRE_SARACENA_CENTER,
  piazzaEuropaGroundHeight,
} from './lungomare/piazzaEuropaLayout';
import {
  LI_CUTI_BEACH_CENTER,
  LI_CUTI_WOOD_DECK,
  MONUMENTO_CADUTI_POLYGON,
  MONUMENTO_EXEDRA,
  OGNINA_SPECS,
  PIAZZA_NETTUNO_CENTER,
  VIALE_ARTALE_ALAGONA_POINTS,
  VIALE_RUGGERO_LAURIA_POINTS,
  lungomareGroundHeight,
  lungomareLocationName,
} from './lungomare/lungomareLayout';
import {
  FONTANA_MALAVOGLIA_CENTER,
  HOTEL_EXCELSIOR_CENTER,
  PALAZZO_GIUSTIZIA_CENTER,
  PIAZZA_TRENTO_NORTH_ISLAND_POLYGON,
  PIAZZA_TRENTO_SOUTH_ISLAND_POLYGON,
  PIAZZA_VERGA_GARDEN_BEDS,
  PIAZZA_VERGA_INNER_ROAD_MASK,
  TRENTO_CENTER,
  TRENTO_VERGA_TELEPORTS,
  trentoVergaGroundHeight,
} from './sectors/trentoVergaLayout';
import {
  CHIESA_SANT_AGATA_BORGO_CENTER,
  CHIESA_SS_SACRAMENTO_BORGO_CENTER,
  CHIOSCO_BORGO_CENTER,
  FONTANA_CERERE_CENTER,
  PIAZZA_CAVOUR_GARDEN_BEDS,
  PIAZZA_CAVOUR_PARKING_INNER_ROAD_MASK,
  PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER,
  piazzaCavourGroundHeight,
} from './sectors/piazzaCavourLayout';
import {
  CIMINIERE_CHIMNEYS,
  CIMINIERE_HALLS,
  COASTAL_RAIL_MASTER_SPINE,
  LE_CIMINIERE_POLYGON,
  METRO_GIOVANNI_XXIII_CENTER,
  METRO_GIOVANNI_XXIII_POLYGON,
  MUSEO_SBARCO_CENTER,
  PIAZZA_GALATEA_ROUNDABOUT,
  PIAZZA_GIOVANNI_XXIII_CENTER,
  PIAZZA_GIOVANNI_XXIII_POLYGON,
  PROSERPINA_FOUNTAIN_CENTER,
  STAZIONE_CENTRALE_POLYGON,
  STAZIONE_NE_PARKING_POLYGON,
  STAZIONE_TERMINAL_SPEC,
  STAZIONE_TRIANGULAR_ISLAND_POLYGON,
  TEATRO_CIMINIERE_DOME,
  VIALE_AFRICA_CROSSWALKS,
  VIALE_AFRICA_EAST_PINES,
  VIALE_AFRICA_TELEPORTS,
  ZO_CULTURE_CENTER,
  vialeAfricaGroundHeight,
  vialeAfricaLocationName,
} from './monuments/vialeAfricaLayout';
import type { AABB, CircleCollider } from './City';
import { polygonToCollider, resolveCircleAgainstCollider } from './orientedFrame';
import {
  CENTRO_STORICO_TELEPORTS,
  buildCentroStoricoModule,
  centroStoricoGroundHeight,
  centroStoricoLocationName,
} from './centroStorico/index';
import {
  CORSO_NORTH_MEDIAN_SPANS,
  CORSO_SOUTH_MEDIAN_SPANS,
  METRO_ITALIA_PLAZAS,
  corsoItaliaGroundHeight,
  corsoItaliaLocationName,
  corsoOsmPoint,
} from './corsoItaliaLayout';
import {
  CITTADELLA_REAL_SPECS,
  DORIA_MEDIAN_POSTS,
  POLICLINICO_REAL_SPECS,
  PORDENONE_MEDIAN_POSTS,
  TONDO_GIOENI_REAL_COORDS,
  borgoNordGroundHeight,
  borgoNordLocationName,
  buildBorgoNordModule,
} from './borgoNord/index';
import {
  ULISSE_MEDIAN_POSTS,
  buildEstPicanelloModule,
  estPicanelloLocationName,
} from './estPicanello/index';
import {
  BOLANO_MEDIAN_POSTS,
  USODIMARE_MEDIAN_POSTS,
  buildOvestNesimaModule,
  ovestNesimaLocationName,
} from './ovestNesima/index';
import {
  LA_PLAYA_LIDI,
  PT_FARO_BISCARI_BEACON,
  laPlayaGroundHeight,
  laPlayaLocationName,
  portoCataniaGroundHeight,
  portoCataniaLocationName,
} from './portoSud/index';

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

test('Real 1:1 OSM Villa Bellini (28-vertex) & Piazza Roma align to Catania streets, keep Via Sant\'Euplio tunnel open, and restore eastern palazzi', () => {
  // Real 28-vertex OSM perimeter & Piazza Roma trapezoid
  assert.equal(VILLA_BELLINI_POLYGON.length, 28, 'Villa Bellini must use its exact 28-vertex OSM perimeter');
  assert.equal(PIAZZA_ROMA_POLYGON.length, 8, 'Piazza Roma must use its 8-vertex OSM trapezoid');
  assert.ok(VILLA_BELLINI_LAYOUT.w >= 210 && VILLA_BELLINI_LAYOUT.w <= 270);
  assert.ok(VILLA_BELLINI_LAYOUT.d >= 380 && VILLA_BELLINI_LAYOUT.d <= 460);

  // Real Villa Bellini & Piazza Roma geographic anchors fall squarely inside their polygons
  const vbGeo = latLonToWorld(CATANIA_GEO_ANCHORS.villaBellini.lat, CATANIA_GEO_ANCHORS.villaBellini.lon);
  assert.equal(isPointInExpandedVillaBellini(vbGeo.x, vbGeo.z), true, 'Real Villa Bellini anchor must be inside real park polygon');
  assert.ok(
    Math.hypot(VILLA_BELLINI_WORLD_CENTER.x - vbGeo.x, VILLA_BELLINI_WORLD_CENTER.z - vbGeo.z) < 90,
    'Villa Bellini center should align closely with real Catania anchor',
  );

  const romaGeo = latLonToWorld(CATANIA_GEO_ANCHORS.roma.lat, CATANIA_GEO_ANCHORS.roma.lon);
  assert.ok(
    Math.hypot(romaGeo.x - PIAZZA_ROMA_CENTER.x, romaGeo.z - PIAZZA_ROMA_CENTER.z) < 1.5,
    'CATANIA_GEO_ANCHORS.roma must project directly onto Piazza Roma octagonal fountain center',
  );
  assert.equal(
    pointInPolygon2D(PIAZZA_ROMA_CENTER.x, PIAZZA_ROMA_CENTER.z, PIAZZA_ROMA_POLYGON),
    true,
    'Piazza Roma center must lie inside PIAZZA_ROMA_POLYGON',
  );

  // Restored palazzi & streets east of Via Sant'Euplio and around Largo Paisiello remain outside Villa Bellini!
  assert.equal(isPointInExpandedVillaBellini(-180.0, -1060.0), false, 'Palazzi east of Via Sant\'Euplio (P. Roma / V. Caronda block) must NOT be inside Villa Bellini');
  assert.equal(isPointInExpandedVillaBellini(-200.0, -885.0), false, 'Bingo Bellini / Via Sant\'Euplio South palazzi must NOT be inside Villa Bellini');
  assert.equal(isPointInExpandedVillaBellini(-295.0, -805.0), false, 'Largo Paisiello / Via Cimarosa arc must NOT be inside Villa Bellini');

  // Every OSM chunk building whose centroid is inside Villa Bellini must be excluded, while liberated eastern palazzi exist
  const chunksDir = path.join(DATA_ROOT, 'chunks');
  const files = fs.readdirSync(chunksDir).filter((f) => f.endsWith('.json'));
  let leakedBuildings = 0;
  let eastSantEuplioBuildings = 0;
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
      if (cx >= -240 && cx <= -140 && cz >= -1180 && cz <= -990) {
        eastSantEuplioBuildings++;
      }
    }
  }
  assert.equal(leakedBuildings, 0, 'Zero OSM buildings may leak inside real-perimeter Villa Bellini');
  assert.ok(
    eastSantEuplioBuildings >= 10,
    `Expected restored palazzi east of Via Sant'Euplio between Piazza Roma & Via Umberto, got ${eastSantEuplioBuildings}`,
  );

  // Walkable terrain continuity & two-level Via Sant'Euplio separation
  const entrance = VILLA_BELLINI_MONUMENTS.scaloneBottom;
  const bridge = { x: VILLA_SANT_EUPLIO_TUNNEL.centerX, z: VILLA_SANT_EUPLIO_TUNNEL.centerZ };
  const vasca = VILLA_BELLINI_MONUMENTS.vascaCigni;
  const collinaSud = VILLA_BELLINI_MONUMENTS.collinaSud;
  const collinaNord = VILLA_BELLINI_MONUMENTS.collinaNord;

  const yEntrance = villaBelliniGroundHeight(entrance.x, entrance.z, 0.2, 0.2);
  const yBridgeTop = villaBelliniGroundHeight(bridge.x, bridge.z, 0.2, 4.5);
  const yUnderpass = villaBelliniGroundHeight(bridge.x, bridge.z, 0.2, 0.4);
  const yVasca = villaBelliniGroundHeight(vasca.x, vasca.z, 0.2, 3.8);
  const ySud = villaBelliniGroundHeight(collinaSud.x, collinaSud.z, 0.2, 7.8);
  const yNord = villaBelliniGroundHeight(collinaNord.x, collinaNord.z, 0.2, 8.6);

  assert.ok(yEntrance !== null && yEntrance >= 0.2 && yEntrance <= 1.2, `entrance height invalid: ${yEntrance}`);
  assert.ok(yBridgeTop !== null && yBridgeTop >= 4.2 && yBridgeTop <= 4.8, `Cavalcavia top height invalid: ${yBridgeTop}`);
  assert.ok(yUnderpass !== null && yUnderpass <= 0.15, `Via Sant'Euplio underpass height invalid: ${yUnderpass}`);
  assert.ok(yVasca !== null && yVasca >= 3.6 && yVasca <= 4.2, `Vasca dei Cigni terrace height invalid: ${yVasca}`);
  assert.ok(ySud !== null && ySud >= 7.5 && ySud <= 8.2, `Collina Sud height invalid: ${ySud}`);
  assert.ok(yNord !== null && yNord >= 8.5 && yNord <= 9.2, `Collina Nord height invalid: ${yNord}`);

  // Road mask excludes Villa Bellini interior gardens while keeping Via Sant'Euplio roadway open
  assert.equal(isInViaSantEuplioRoadway(bridge.x, bridge.z), true, 'Bridge axis should sit over Via Sant\'Euplio');
  assert.equal(isPointInMonumentalRoadMask(bridge.x, bridge.z), false, 'Via Sant\'Euplio underpass must NOT be masked');
  assert.equal(isPointInMonumentalRoadMask(collinaSud.x, collinaSud.z), true, 'Villa Bellini interior gardens MUST be masked');
  assert.equal(
    villaBelliniLocationName(bridge.x, bridge.z, 4.5),
    "Cavalcavia Monumentale · Villa Bellini (su Via Sant'Euplio)",
  );
  assert.equal(
    villaBelliniLocationName(bridge.x, bridge.z, 0.4),
    "Via Sant'Euplio · Sottopasso Villa Bellini",
  );
  assert.equal(
    villaBelliniLocationName(PIAZZA_ROMA_CENTER.x, PIAZZA_ROMA_CENTER.z, 0.2),
    'Piazza Roma (Ingresso Nord Villa Bellini)',
  );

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

test('Stadio Angelo Massimino 1:1 scale, orientation, 15 Cibali modules, retired grid & OSM street integrity', () => {
  const stadio = STRUCTURE_BY_ID.stadio_massimino;
  assert.ok(Math.abs(stadio.yaw - 2.2895) < 1e-4, `stadio_massimino yaw must be 2.2895, got ${stadio.yaw}`);
  assert.equal(stadio.targetW, 244, 'stadio_massimino native/target width must match 1:1 244m');
  assert.equal(stadio.targetD, 176, 'stadio_massimino native/target depth must match 1:1 176m');
  const stPoly = getStructureWorldPolygon(stadio);
  assert.equal(stPoly.length, 20, 'stadio_massimino must expose its 20-vertex oval+facade polygon');

  // Legacy fake Cibali street grid must be retired
  assert.equal(CIBALI_POLYLINES.length, 0, 'CIBALI_POLYLINES synthetic street grid must be retired');

  // Orientation sanity: local -Z faces SW Piazza Spedini, local +Z faces NE Via Cifali Mural, local +X faces NW Curva Nord
  const spediniSide = specLocalToWorld(20, -80, stadio);
  const cifaliMural = specLocalToWorld(20, 78, stadio);
  const trackCurve = specLocalToWorld(90, 0, stadio);
  const curvaNord = specLocalToWorld(105, 0, stadio);
  const curvaSud = specLocalToWorld(-105, 0, stadio);
  assert.equal(stadioLocationName(STADIO_TELEPORT_POS[0], STADIO_TELEPORT_POS[1]), 'Tunnel Ingresso Campo · Stadio Angelo Massimino');
  assert.equal(stadioLocationName(STADIO_PITCH_TELEPORT_POS[0], STADIO_PITCH_TELEPORT_POS[1]), 'Stadio Angelo Massimino · Campo di Gioco');
  assert.equal(stadioLocationName(spediniSide.x, spediniSide.z), 'Piazza Vincenzo Spedini · Stadio Angelo Massimino');
  assert.equal(stadioLocationName(cifaliMural.x, cifaliMural.z), 'Via Cifali · Murales "50 Volti per il Cibali"');
  assert.equal(stadioLocationName(trackCurve.x, trackCurve.z), 'Stadio Angelo Massimino · Pista di Atletica');
  assert.equal(stadioLocationName(curvaNord.x, curvaNord.z), 'Stadio Angelo Massimino · Curva Nord');
  assert.equal(stadioLocationName(curvaSud.x, curvaSud.z), 'Stadio Angelo Massimino · Curva Sud');

  // All 15 Cibali surrounding modular complexes resolve walkable elevation and exact location name
  const districtIds = [
    'piazza_spedini_forecourt',
    'palaspedini_complesso',
    'campo_cibalino',
    'cibalino_south_wing',
    'campi_nw_soccer',
    'campi_nw_futsal',
    'polizia_municipale',
    'scuola_corridoni',
    'scuola_de_roberto',
    'isolato_maratona',
    'liceo_principe_umberto',
    'via_chisari_nord',
    'via_chisari_terrace',
    'scuola_superiore_catania',
    'caserma_62_reggimento',
  ] as const;

  for (const id of districtIds) {
    const spec = STRUCTURE_BY_ID[id];
    const h = cibaliDistrictGroundHeight(spec.x, spec.z, 0.24);
    assert.ok(h !== null && h >= 0.2 && h <= 0.3, `Expected valid ground height inside ${id}, got ${h}`);
    assert.equal(cibaliDistrictLocationName(spec.x, spec.z), spec.name, `Location name mismatch for ${id}`);
  }
  assert.ok(stadioGroundHeight(STADIO_PITCH_TELEPORT_POS[0], STADIO_PITCH_TELEPORT_POS[1], 0.24) === 0.36);

  // Real public OSM roads around Stadio & Cibali remain 100% unmasked
  const publicStreets: [string, number, number][] = [
    ['Via Cifali', -1437.5, -1657.8],
    ['Via Cristaldi', -1525.2, -1632.0],
    ["Via Gaetano D'Emanuele", -1467.9, -1610.7],
    ['Via Maratona', -1522.6, -1330.0],
    ['Via Valdisavoia', -1279.3, -1750.9],
  ];
  for (const [label, rx, rz] of publicStreets) {
    assert.equal(
      isPointInMonumentalRoadMask(rx, rz),
      false,
      `Public street "${label}" (${rx}, ${rz}) must stay unmasked`,
    );
  }
  const networkPath = path.join(DATA_ROOT, 'roads_network.json');
  const rawNet = JSON.parse(fs.readFileSync(networkPath, 'utf8')) as
    | { roads?: RawOsmNetworkRoad[] }
    | RawOsmNetworkRoad[];
  const roads = Array.isArray(rawNet) ? rawNet : (rawNet.roads ?? []);
  let nearbyRoads = 0;
  for (const road of roads) {
    if (road.pts.length < 2) continue;
    const mid = road.pts[Math.floor(road.pts.length / 2)];
    if (Math.hypot(mid[0] - stadio.x, mid[1] - stadio.z) <= 320) {
      nearbyRoads++;
    }
  }
  assert.ok(nearbyRoads >= 20, `Expected at least 20 real OSM road segments around Stadio in roads_network.json, got ${nearbyRoads}`);

  // Zero OSM chunk buildings leak inside Stadio or key adjacent sports/school/caserma footprints
  const chunksDir = path.join(DATA_ROOT, 'chunks');
  const checkPolys = [
    getStructureWorldPolygon(STRUCTURE_BY_ID.stadio_massimino),
    getStructureWorldPolygon(STRUCTURE_BY_ID.campo_cibalino),
    getStructureWorldPolygon(STRUCTURE_BY_ID.palaspedini_complesso),
    getStructureWorldPolygon(STRUCTURE_BY_ID.liceo_principe_umberto),
    getStructureWorldPolygon(STRUCTURE_BY_ID.caserma_62_reggimento),
  ];
  let leakedBuildings = 0;
  for (const fname of fs.readdirSync(chunksDir)) {
    if (!fname.endsWith('.json')) continue;
    const chunk = JSON.parse(fs.readFileSync(path.join(chunksDir, fname), 'utf8')) as RawChunkFile;
    for (const b of chunk.b ?? []) {
      if (b.fp.length < 3) continue;
      const cx = b.fp.reduce((s, p) => s + p[0], 0) / b.fp.length;
      const cz = b.fp.reduce((s, p) => s + p[1], 0) / b.fp.length;
      if (Math.hypot(cx - stadio.x, cz - stadio.z) > 650) continue;
      if (checkPolys.some((poly) => pointInPolygon2D(cx, cz, poly)) && !isPolygonExcludedFromOSM(b.fp, 4)) {
        leakedBuildings++;
      }
    }
  }
  assert.equal(leakedBuildings, 0, 'Zero OSM chunk buildings may leak inside rebuilt Stadio/Cibali modular precincts');
});

test('Via Etnea Basolato Lavico covers Duomo-to-Villa Bellini + immediate side approaches and leaves plazas untouched', () => {
  // 1. Existing plaza pavings remain strictly untouched
  const protectedPlazas: [string, number, number][] = [
    ['Piazza del Duomo', 17.1, -37.5],
    ['Piazza Università', 10.9, -165.2],
    ['Monumento Bellini · Piazza Stesicoro', -48.0, -594.0],
    ['Anfiteatro Romano · Piazza Stesicoro', -142.2, -582.5],
    ['Villa Bellini interior (Vasca dei Cigni)', -224.6, -937.7],
    ['Villa Bellini interior (Busto Bellini)', -280.0, -950.5],
    ['Piazza Roma', -374.6, -1238.4],
  ];
  for (const [label, px, pz] of protectedPlazas) {
    assert.equal(
      isPointInProtectedPlazaPaving(px, pz),
      true,
      `Plaza "${label}" (${px}, ${pz}) must be protected from basolato overwrite`,
    );
    assert.equal(
      isPointInViaEtneaBasolatoCorridor(px, pz, 'Via Etnea'),
      false,
      `Plaza "${label}" (${px}, ${pz}) must never be overwritten by basolato road mesh`,
    );
  }

  // 2. Via Etnea segments from Duomo to Villa Bellini match basolato cleanly
  const etneaCorridorPts: [string, number, number][] = [
    ['Via Etnea (Duomo -> Università)', 22.6, -105.0],
    ['Via Etnea (Collegiata -> Quattro Canti)', -9.0, -266.0],
    ['Via Etnea (Quattro Canti -> Stesicoro)', -47.1, -459.8],
    ['Via Etnea (Stesicoro center road)', -73.0, -592.0],
    ['Via Etnea (Stesicoro -> Villa Bellini)', -111.7, -789.0],
    ['Via Etnea (fronte Ingresso Villa Bellini)', -146.2, -964.1],
    ['Via Etnea (fianco est Villa Bellini -> Regina Margherita)', -176.1, -1116.5],
  ];
  for (const [label, x, z] of etneaCorridorPts) {
    assert.equal(
      isPointInViaEtneaBasolatoCorridor(x, z, 'Via Etnea'),
      true,
      `Corridor point "${label}" (${x}, ${z}) must receive Basolato Lavico`,
    );
  }

  // 3. Long lateral cross-street (Via Sangiuliano / Via Umberto) splits into basolato near Via Etnea and asphalt beyond ~56m
  const sideStreet = splitRoadPolylineForBasolato(
    [
      [-18.8, -315.6],
      [139.5, -320.5],
    ],
    'Via Antonino di Sangiuliano',
    'secondary',
  );
  assert.ok(sideStreet.basolatoPieces.length >= 1, 'Immediate cross-street approach near Via Etnea must receive basolato');
  assert.ok(sideStreet.asphaltPieces.length >= 1, 'Cross-street farther than ~56 m from Via Etnea must transition to asphalt');

  // 4. Via Etnea traversing Piazza Università splits around the protected plaza without hiding/overlapping plaza paving
  const uniCross = splitRoadPolylineForBasolato(
    [
      [25.0, -90.0],
      [10.9, -165.2],
      [-5.0, -245.0],
    ],
    'Via Etnea',
    'pedestrian',
  );
  assert.ok(uniCross.basolatoPieces.length >= 2, 'Via Etnea should render basolato south and north of Piazza Università');
  for (const piece of uniCross.basolatoPieces) {
    for (const [px, pz] of piece) {
      assert.equal(
        isPointInProtectedPlazaPaving(px, pz),
        false,
        `Basolato endpoint (${px}, ${pz}) must never intrude into protected plaza interior`,
      );
    }
  }

  // 5. Distant roads (Corso Italia / Cibali / Lungomare) stay pure asphalt
  const distantRoad = splitRoadPolylineForBasolato(
    [
      [-1437.5, -1657.8],
      [-1525.2, -1632.0],
    ],
    'Via Cifali',
    'residential',
  );
  assert.equal(distantRoad.basolatoPieces.length, 0);
  assert.equal(distantRoad.asphaltPieces.length, 1);
});

test('Minimap street & place resolver matches real 1:1 OSM roads without synthetic grid drift or polygon leaks', () => {
  // 1. Generic OSM highway class strings are rejected; real street names are cleanly formatted
  assert.equal(isRealOsmStreetName('secondary'), false);
  assert.equal(isRealOsmStreetName('residential'), false);
  assert.equal(isRealOsmStreetName('pedestrian'), false);
  assert.equal(isRealOsmStreetName('Via Etnea'), true);
  assert.equal(formatOsmStreetName('piazza Galatea'), 'Piazza Galatea');
  assert.equal(formatOsmStreetName('Via cappuccini'), 'Via Cappuccini');
  assert.equal(formatOsmStreetName('Via Antonino di Sangiuliano'), 'Via Antonino di Sangiuliano');
  assert.equal(
    abbreviateStreetForRadar('Via Beato Cardinale Giuseppe Benedetto Dusmet'),
    'Via C. Dusmet',
  );

  // 2. Real 1:1 OSM roads_network.json resolves exact street names across central & coastal Catania
  const networkPath = path.join(DATA_ROOT, 'roads_network.json');
  const rawNet = JSON.parse(fs.readFileSync(networkPath, 'utf8')) as
    | { roads?: Array<{ name?: string; c: string; w: number; pts: [number, number][] }> }
    | Array<{ name?: string; c: string; w: number; pts: [number, number][] }>;
  const netRoads = Array.isArray(rawNet) ? rawNet : (rawNet.roads ?? []);

  const expectedOsmStreets: [string, number, number, string][] = [
    ['Via Etnea (Duomo -> Università)', 22.6, -105.0, 'Via Etnea'],
    ['Via Etnea (Collegiata)', -5.0, -245.0, 'Via Etnea'],
    ['Via Etnea (fronte Villa Bellini)', -142.0, -945.0, 'Via Etnea'],
    ['Via Antonino di Sangiuliano (Salita)', -105.0, -314.0, 'Via Antonino di Sangiuliano'],
    ["Via Sant'Euplio", -198.0, -895.0, "Via Sant'Euplio"],
    ['Via Cardinale Dusmet', 56.0, 58.0, 'Via Beato Cardinale Giuseppe Benedetto Dusmet'],
    ['Via Crociferi', -216.0, -151.0, 'Via Crociferi'],
    ['Corso Italia', 1013.0, -1471.0, 'Corso Italia'],
    ['Lungomare Viale Ruggero di Lauria', 2320.0, -2121.5, 'Viale Ruggero di Lauria'],
  ];

  for (const [desc, x, z, expected] of expectedOsmStreets) {
    const hit = resolveNearestOsmStreet(x, z, netRoads, 22);
    assert.ok(hit, `Expected real OSM street match for ${desc} (${x}, ${z})`);
    assert.equal(
      hit.name,
      expected,
      `${desc} (${x}, ${z}) resolved "${hit.name}" instead of "${expected}"`,
    );
  }

  // 3. getLocationName never leaks retired synthetic grids or loose polygon OBBs onto real streets
  assert.notEqual(
    getLocationName(22.6, -105.0),
    "Via della Loggetta / Via Sant'Agata",
    'Via Etnea between Duomo and Università must never return retired synthetic street label',
  );
  assert.notEqual(
    getLocationName(56.0, 58.0),
    'Giardino Pacini (Villa Pacini)',
    'Via Dusmet must never be hijacked by Giardino Pacini bounding OBB',
  );
  assert.notEqual(
    getLocationName(-198.0, -895.0),
    'Giardino Bellini (Villa Bellini)',
    "Via Sant'Euplio outside Villa Bellini must never be hijacked by Villa Bellini bounding OBB",
  );
  assert.notEqual(
    getLocationName(-870.0, -217.0),
    'Anfiteatro Romano (Catania Vecchia)',
    'Distant streets must never fall back to a landmark 800m away',
  );

  // 4. Real 1:1 Catania iconic squares resolve accurately
  assert.equal(getLocationName(-18.8, -315.6), 'Quattro Canti · Via Etnea');
  assert.equal(getLocationName(STESICORO_WORLD_ANCHOR.x, STESICORO_WORLD_ANCHOR.z), 'Piazza Stesicoro');
  const pTrento = latLonToWorld(CATANIA_GEO_ANCHORS.trento.lat, CATANIA_GEO_ANCHORS.trento.lon);
  const pVerga = latLonToWorld(CATANIA_GEO_ANCHORS.verga.lat, CATANIA_GEO_ANCHORS.verga.lon);
  const pEuropa = latLonToWorld(37.51660, 15.10455);
  assert.equal(getLocationName(pTrento.x, pTrento.z), 'Piazza Trento');
  assert.equal(getLocationName(pVerga.x, pVerga.z), 'Piazza Giovanni Verga · Fontana dei Malavoglia');
  assert.equal(getLocationName(pEuropa.x, pEuropa.z), 'Piazza Europa');

  // 5. Dynamic minimap radar street labels pick real unique named streets near Via Etnea
  const radarLabels = pickMinimapRoadLabels(-18.8, -315.6, 125, netRoads, 5);
  assert.ok(radarLabels.length >= 2, 'Expected visible named OSM road labels around Quattro Canti');
  assert.ok(
    radarLabels.some((l) => l.fullName === 'Via Etnea'),
    'Minimap around Quattro Canti should include Via Etnea label',
  );
  assert.ok(
    radarLabels.some((l) => l.fullName === 'Via Antonino di Sangiuliano'),
    'Minimap around Quattro Canti should include Via Antonino di Sangiuliano label',
  );
});

test('1:1 Piazza Europa, Borghetto Europa (-1), Torre Saracena, Piazza Sciascia, Deposito Locomotive & Punta Europa buildings', () => {
  // 1. All Piazza Europa & Deposito polygons sit strictly on land (west of Punta Europa headland)
  const polys = [
    PIAZZA_EUROPA_PARCO_OVEST_POLYGON,
    PIAZZA_EUROPA_EAST_POLYGON,
    PIAZZA_SCIASCIA_POLYGON,
    DEPOSITO_OFFICINE_POLYGON,
    DEPOSITO_ROTONDA_POLYGON,
  ];
  for (const poly of polys) {
    for (const [wx, wz] of poly) {
      assert.equal(isPointInSea(wx, wz), false, `Polygon vertex (${wx}, ${wz}) must remain inland of Punta Europa shoreline`);
    }
  }

  // 2. Multi-level elevations match Fontana, Torre Saracena mound (2.65m), Borghetto (-1 = -2.84m), ramp, Sciascia, & Turntable
  assert.equal(piazzaEuropaGroundHeight(PIAZZA_EUROPA_TELEPORTS.parcoOvest.x, PIAZZA_EUROPA_TELEPORTS.parcoOvest.z, 0.24), 0.34);
  assert.equal(piazzaEuropaGroundHeight(FONTANA_VELA_CENTER.x + 10, FONTANA_VELA_CENTER.z, 0.24), 0.36);
  assert.equal(piazzaEuropaGroundHeight(TORRE_SARACENA_CENTER.x, TORRE_SARACENA_CENTER.z, 0.24), 2.65);
  assert.equal(piazzaEuropaGroundHeight(PIAZZA_EUROPA_TELEPORTS.borghettoFloor.x, PIAZZA_EUROPA_TELEPORTS.borghettoFloor.z, 0.24, -2.8), -2.84);
  assert.equal(piazzaEuropaGroundHeight(PIAZZA_EUROPA_TELEPORTS.sciascia.x, PIAZZA_EUROPA_TELEPORTS.sciascia.z, 0.24), 0.42);
  assert.equal(piazzaEuropaGroundHeight(DEPOSITO_ROTONDA_CENTER.x, DEPOSITO_ROTONDA_CENTER.z, 0.24), -0.22);

  // 3. Location toponymy resolves sub-landmarks accurately without hijacking Corso Italia anchor
  assert.equal(getLocationName(PIAZZA_EUROPA_TELEPORTS.parcoOvest.x, PIAZZA_EUROPA_TELEPORTS.parcoOvest.z), 'Piazza Europa · Parco');
  assert.equal(getLocationName(FONTANA_VELA_CENTER.x, FONTANA_VELA_CENTER.z), 'Piazza Europa · Fontana della Vela');
  assert.equal(getLocationName(TORRE_SARACENA_CENTER.x, TORRE_SARACENA_CENTER.z), 'Torre Saracena · Piazza Europa');
  assert.equal(getLocationName(PIAZZA_EUROPA_TELEPORTS.borghettoFloor.x, PIAZZA_EUROPA_TELEPORTS.borghettoFloor.z), 'Borghetto Europa · Piazza Europa');
  assert.equal(getLocationName(PIAZZA_EUROPA_TELEPORTS.sciascia.x, PIAZZA_EUROPA_TELEPORTS.sciascia.z), 'Piazza Leonardo Sciascia · Lungomare');
  assert.equal(getLocationName(DEPOSITO_ROTONDA_CENTER.x, DEPOSITO_ROTONDA_CENTER.z), 'Deposito Locomotive di Catania');

  // 4. Coastal chunk c_5_-5 (Punta Europa / Deposito coast) is populated & quadrant buildings have realistic multi-story heights
  const c55 = JSON.parse(fs.readFileSync(path.join(DATA_ROOT, 'chunks', 'c_5_-5.json'), 'utf8')) as RawChunkFile;
  assert.ok((c55.b?.length ?? 0) >= 15, `Expected >= 15 coastal buildings in c_5_-5.json, got ${c55.b?.length ?? 0}`);

  let minH = Infinity;
  let maxH = 0;
  let leaked = 0;
  for (const fname of ['c_4_-5.json', 'c_4_-6.json', 'c_5_-5.json', 'c_5_-6.json']) {
    const chunk = JSON.parse(fs.readFileSync(path.join(DATA_ROOT, 'chunks', fname), 'utf8')) as RawChunkFile;
    for (const b of chunk.b ?? []) {
      minH = Math.min(minH, b.h);
      maxH = Math.max(maxH, b.h);
      const cx = b.fp.reduce((s, p) => s + p[0], 0) / b.fp.length;
      const cz = b.fp.reduce((s, p) => s + p[1], 0) / b.fp.length;
      const insideExcluded =
        pointInPolygon2D(cx, cz, PIAZZA_EUROPA_PARCO_OVEST_POLYGON) ||
        pointInPolygon2D(cx, cz, BORGHETTO_PIT_CUTOUT_WORLD);
      if (insideExcluded && !isPolygonExcludedFromOSM(b.fp, 2)) {
        leaked++;
      }
    }
  }
  assert.ok(minH < 6.0 && maxH >= 20.0, `Expected authentic multi-story Sicilian height spread (min < 6m, max >= 20m), got [${minH}, ${maxH}]`);
  assert.equal(leaked, 0, 'Zero OSM chunk buildings may leak inside Parco Ovest or Borghetto (-1) well');
});

test('1:1 Curved Lungomare: Spiaggia Li Cuti, Monumento ai Caduti, Piazza Nettuno, Ognina, Viale Artale Alagona & real coastal building heights', () => {
  // 1. Curved Viale Ruggero di Lauria & Viale Artale Alagona follow real OSM geometry (not straight lines)
  const lauriaStart = VIALE_RUGGERO_LAURIA_POINTS[0];
  const lauriaEnd = VIALE_RUGGERO_LAURIA_POINTS[VIALE_RUGGERO_LAURIA_POINTS.length - 1];
  const lauriaMid = VIALE_RUGGERO_LAURIA_POINTS[Math.floor(VIALE_RUGGERO_LAURIA_POINTS.length / 2)];
  const lauriaChordDist = Math.abs(
    (lauriaEnd[1] - lauriaStart[1]) * lauriaMid[0] -
      (lauriaEnd[0] - lauriaStart[0]) * lauriaMid[1] +
      lauriaEnd[0] * lauriaStart[1] -
      lauriaEnd[1] * lauriaStart[0],
  ) / Math.hypot(lauriaEnd[0] - lauriaStart[0], lauriaEnd[1] - lauriaStart[1]);
  assert.ok(lauriaChordDist > 80, `Expected genuinely curved Viale Ruggero di Lauria (> 80m chord sagitta), got ${lauriaChordDist.toFixed(1)}m`);
  assert.ok(VIALE_ARTALE_ALAGONA_POINTS.length >= 10, 'Expected real curved Viale Artale Alagona polyline');

  // 2. Landmark anchors, walkable elevations, and location names resolve accurately across the entire Lungomare
  assert.equal(verifyNoPrecinctOverlaps().length, 0);
  const badAnchors = verifyLandmarkAnchors().filter((a) => a.errorMeters >= 1.0);
  assert.equal(badAnchors.length, 0, `Expected 0 landmark anchor errors >= 1m, got ${JSON.stringify(badAnchors)}`);

  assert.equal(lungomareGroundHeight(LI_CUTI_WOOD_DECK.cx, LI_CUTI_WOOD_DECK.cz, 0.24), LI_CUTI_WOOD_DECK.y + 0.14);
  assert.equal(lungomareGroundHeight(MONUMENTO_EXEDRA.x, MONUMENTO_EXEDRA.z, 0.24), MONUMENTO_EXEDRA.pitY);
  assert.equal(lungomareGroundHeight(PIAZZA_NETTUNO_CENTER.x, PIAZZA_NETTUNO_CENTER.z, 0.24), 0.36);
  assert.equal(lungomareLocationName(LI_CUTI_BEACH_CENTER.x, LI_CUTI_BEACH_CENTER.z), 'Spiaggia Nera e Molo di San Giovanni Li Cuti');
  assert.equal(lungomareLocationName(MONUMENTO_EXEDRA.x, MONUMENTO_EXEDRA.z), 'Monumento ai Caduti · Lungomare');
  assert.equal(lungomareLocationName(PIAZZA_NETTUNO_CENTER.x, PIAZZA_NETTUNO_CENTER.z), 'Piazza Nettuno · Lungomare');
  assert.equal(lungomareLocationName(OGNINA_SPECS.santuario.x, OGNINA_SPECS.santuario.z), 'Santuario di Santa Maria di Ognina');
  assert.equal(lungomareLocationName(OGNINA_SPECS.piazzaMancini.x, OGNINA_SPECS.piazzaMancini.z), 'Piazza Mancini Battaglia · Ognina');

  // 3. Regenerated chunks preserve low Borgo Li Cuti houses vs tall coastal hotels, zero Monumento leaks, and continuous Viale Artale Alagona roads
  const c67 = JSON.parse(fs.readFileSync(path.join(DATA_ROOT, 'chunks', 'c_6_-7.json'), 'utf8')) as RawChunkFile & {
    b?: Array<{ id?: number; fp: [number, number][]; h: number }>;
  };
  const c77 = JSON.parse(fs.readFileSync(path.join(DATA_ROOT, 'chunks', 'c_7_-7.json'), 'utf8')) as RawChunkFile & {
    b?: Array<{ id?: number; fp: [number, number][]; h: number }>;
  };
  const c78 = JSON.parse(fs.readFileSync(path.join(DATA_ROOT, 'chunks', 'c_7_-8.json'), 'utf8')) as RawChunkFile & {
    b?: Array<{ id?: number; fp: [number, number][]; h: number }>;
  };
  const c88 = JSON.parse(fs.readFileSync(path.join(DATA_ROOT, 'chunks', 'c_8_-8.json'), 'utf8')) as RawChunkFile;

  const borgoCottages = (c67.b ?? []).filter((b) => {
    const cx = b.fp.reduce((s, p) => s + p[0], 0) / b.fp.length;
    const cz = b.fp.reduce((s, p) => s + p[1], 0) / b.fp.length;
    return cx >= 1880 && cx <= 2310 && cz <= -1920 && cz >= -2045;
  });
  assert.ok(borgoCottages.length >= 25, `Expected >= 25 Borgo Li Cuti cottages in c_6_-7.json, got ${borgoCottages.length}`);
  assert.ok(
    borgoCottages.every((b) => b.h <= 10.5),
    'All Borgo Li Cuti fishermen cottages should stay authentic 1-2 story height (<= 10.5m)',
  );

  const plazaHotel = (c77.b ?? []).find((b) => b.id === 417425073);
  const hotelNettuno = (c78.b ?? []).find((b) => b.id === 354415744);
  const barMagri = (c67.b ?? []).find((b) => b.id === 354414879);
  assert.ok(plazaHotel && plazaHotel.h >= 20, `Expected Plaza Hotel Catania (~20.5m), got ${plazaHotel?.h}`);
  assert.ok(hotelNettuno && hotelNettuno.h >= 18, `Expected Hotel Nettuno (~18.5m), got ${hotelNettuno?.h}`);
  assert.ok(barMagri && barMagri.h >= 18, `Expected Bar Magri block (~19.0m), got ${barMagri?.h}`);

  const monumentLeaks = [...(c67.b ?? []), ...(c77.b ?? [])].filter((b) => {
    const cx = b.fp.reduce((s, p) => s + p[0], 0) / b.fp.length;
    const cz = b.fp.reduce((s, p) => s + p[1], 0) / b.fp.length;
    return pointInPolygon2D(cx, cz, MONUMENTO_CADUTI_POLYGON);
  });
  assert.equal(monumentLeaks.length, 0, 'Zero OSM chunk buildings (including OSM monument ways) may leak inside Monumento ai Caduti');

  // Viale Artale Alagona continuous roads are present in coastal chunks
  const hasAlagona = [...(c78.r ?? []), ...(c88.r ?? [])].some((r) => (r.n ?? '').includes('Artale Alagona'));
  assert.equal(hasAlagona, true, 'Expected continuous Viale Artale Alagona OSM road segments in coastal chunks');
});

test('1:1 Piazza Trento, Piazza Giovanni Verga (Malavoglia & Tribunale), Palazzo di Giustizia, Hotel Excelsior & calibrated Oberdan-Metro Italia heights', () => {
  // 1. Sub-landmark toponymy and multi-zone elevations match real 1:1 OSM footprints
  assert.equal(getLocationName(TRENTO_CENTER.x, TRENTO_CENTER.z), 'Piazza Trento');
  assert.equal(
    getLocationName(FONTANA_MALAVOGLIA_CENTER.x, FONTANA_MALAVOGLIA_CENTER.z),
    'Piazza Giovanni Verga · Fontana dei Malavoglia',
  );
  assert.equal(
    getLocationName(TRENTO_VERGA_TELEPORTS.vergaTribunale.x, TRENTO_VERGA_TELEPORTS.vergaTribunale.z),
    'Piazza Giovanni Verga · Piazzale Tribunale',
  );
  assert.equal(
    getLocationName(PALAZZO_GIUSTIZIA_CENTER.x, PALAZZO_GIUSTIZIA_CENTER.z),
    'Palazzo di Giustizia · Piazza Giovanni Verga',
  );
  assert.equal(
    getLocationName(HOTEL_EXCELSIOR_CENTER.x, HOTEL_EXCELSIOR_CENTER.z),
    'Hotel Excelsior · Piazza Giovanni Verga',
  );

  // Twin Trento islands keep central Viale XX Settembre carriageway clear while raising islands +0.08m
  assert.equal(trentoVergaGroundHeight(TRENTO_CENTER.x, TRENTO_CENTER.z, 0.24), null);
  assert.equal(trentoVergaGroundHeight(218.7, -1308.1, 0.24), PAVE_Y + 0.08);
  assert.equal(trentoVergaGroundHeight(FONTANA_MALAVOGLIA_CENTER.x, FONTANA_MALAVOGLIA_CENTER.z, 0.24), PAVE_Y + 0.04);
  assert.equal(
    trentoVergaGroundHeight(TRENTO_VERGA_TELEPORTS.vergaTribunale.x, TRENTO_VERGA_TELEPORTS.vergaTribunale.z, 0.24),
    PAVE_Y + 0.02,
  );
  assert.equal(PIAZZA_TRENTO_NORTH_ISLAND_POLYGON.length, 4);
  assert.equal(PIAZZA_TRENTO_SOUTH_ISLAND_POLYGON.length, 4);
  assert.equal(PIAZZA_VERGA_GARDEN_BEDS.length, 4);

  // 2. Interior Piazza Verga parking grid lanes are masked out while all 4 perimeter streets remain open
  assert.equal(isPointInMonumentalRoadMask(FONTANA_MALAVOGLIA_CENTER.x, FONTANA_MALAVOGLIA_CENTER.z), true);
  assert.equal(isPointInMonumentalRoadMask(450.5, -1330.0), false, 'West Piazza Verga perimeter street must remain open');
  assert.equal(isPointInMonumentalRoadMask(579.0, -1345.0), false, 'East Piazza Verga perimeter street must remain open');
  assert.equal(isPointInMonumentalRoadMask(515.0, -1366.0), false, 'North Piazza Verga perimeter street must remain open');
  assert.equal(isPointInMonumentalRoadMask(515.0, -1294.0), false, 'South Piazza Verga perimeter street must remain open');

  const rawNet = JSON.parse(fs.readFileSync(path.join(DATA_ROOT, 'roads_network.json'), 'utf8')) as {
    roads?: RawOsmNetworkRoad[];
  };
  let vergaInnerNetSegments = 0;
  for (const r of rawNet.roads ?? []) {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const mx = (r.pts[i][0] + r.pts[i + 1][0]) * 0.5;
      const mz = (r.pts[i][1] + r.pts[i + 1][1]) * 0.5;
      if (pointInPolygon2D(mx, mz, PIAZZA_VERGA_INNER_ROAD_MASK)) vergaInnerNetSegments++;
    }
  }
  assert.equal(vergaInnerNetSegments, 0, 'roads_network.json must contain zero interior Piazza Verga parking segments');

  // 3. Corridor OSM buildings preserve real 1:1 heights and exclude bespoke Hero lots
  const corridorChunks = ['c_0_-4.json', 'c_0_-5.json', 'c_1_-4.json', 'c_1_-5.json', 'c_2_-5.json'];
  const byId = new Map<number, { id?: number; h: number }>();
  for (const fname of corridorChunks) {
    const chunk = JSON.parse(fs.readFileSync(path.join(DATA_ROOT, 'chunks', fname), 'utf8')) as {
      b?: Array<{ id?: number; h: number }>;
    };
    for (const b of chunk.b ?? []) {
      if (b.id != null) byId.set(b.id, b);
    }
  }
  assert.ok((byId.get(34595870)?.h ?? 0) >= 30.0, 'NH Hotel Catania Centro should be >= 30m');
  assert.ok((byId.get(59031826)?.h ?? 0) >= 27.0, 'Bar Trento / Piazza Trento North palazzo should be >= 27m');
  assert.ok((byId.get(59031765)?.h ?? 0) >= 22.0, 'Dipartimento di Economia should be >= 22m');
  assert.ok((byId.get(61433654)?.h ?? 0) >= 33.5, 'Metro Italia 10-story corner tower should be >= 33.5m');
  assert.equal(byId.get(176356443)?.h, 14.5, 'Palazzo Musumeci should match calibrated 14.5m height');
  assert.equal(byId.has(25494719), false, 'Palazzo di Giustizia OSM way must be excluded for 3D Hero building');
  assert.equal(byId.has(34595871), false, 'Hotel Excelsior OSM way must be excluded for 3D Hero building');
  assert.equal(byId.has(410132487), false, 'Chiosco Tropicana OSM way must be excluded for 3D Chiosco');

  // 4. Full-map search catalog resolves aligned Piazza Trento, Piazza Verga & Palazzo di Giustizia coordinates
  const catalog = buildCataniaPlaceCatalog([]);
  const trentoCat = catalog.find((p) => p.id === 'piazza_trento');
  const vergaCat = catalog.find((p) => p.id === 'piazza_verga');
  const tribCat = catalog.find((p) => p.id === 'palazzo_giustizia');
  assert.ok(trentoCat && Math.hypot(trentoCat.x - TRENTO_CENTER.x, trentoCat.z - TRENTO_CENTER.z) < 1.0);
  assert.ok(vergaCat && Math.hypot(vergaCat.x - FONTANA_MALAVOGLIA_CENTER.x, vergaCat.z - FONTANA_MALAVOGLIA_CENTER.z) < 20.0);
  assert.ok(tribCat && tribCat.z < -1395, 'Palazzo di Giustizia catalog teleport must be north of Corso Italia');
});

test('1:1 Piazza Cavour (Il Borgo): Fontana di Cerere, 8 OSM beds, Chiosco del Borgo, 2 Hero churches & calibrated Borgo heights', () => {
  // 1. Toponymy and ground elevations match exact 1:1 OSM footprints
  assert.equal(
    getLocationName(FONTANA_CERERE_CENTER.x, FONTANA_CERERE_CENTER.z),
    'Piazza Cavour · Fontana di Cerere (Il Borgo)',
  );
  assert.equal(
    getLocationName(CHIOSCO_BORGO_CENTER.x, CHIOSCO_BORGO_CENTER.z),
    'Chiosco Bar del Borgo · Piazza Cavour',
  );
  assert.equal(
    getLocationName(CHIESA_SANT_AGATA_BORGO_CENTER.x, CHIESA_SANT_AGATA_BORGO_CENTER.z),
    "Chiesa di Sant'Agata al Borgo · Piazza Cavour",
  );
  assert.equal(
    getLocationName(CHIESA_SS_SACRAMENTO_BORGO_CENTER.x, CHIESA_SS_SACRAMENTO_BORGO_CENTER.z),
    'Chiesa del SS. Sacramento al Borgo · Via Etnea',
  );
  assert.equal(PIAZZA_CAVOUR_GARDEN_BEDS.length, 8);
  assert.equal(piazzaCavourGroundHeight(FONTANA_CERERE_CENTER.x, FONTANA_CERERE_CENTER.z, 0.24), PAVE_Y + 0.06);
  assert.equal(piazzaCavourGroundHeight(PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.x, PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.z, 0.24), PAVE_Y + 0.06);
  assert.equal(piazzaCavourGroundHeight(-332.5, -1636.5, 0.24), PAVE_Y - 0.02);

  // 2. Interior garden & raw south parking stubs are masked while perimeter roads & Via Etnea stay 100% open
  assert.equal(isPointInMonumentalRoadMask(FONTANA_CERERE_CENTER.x, FONTANA_CERERE_CENTER.z), true);
  assert.equal(isPointInMonumentalRoadMask(-334.0, -1636.0), true);
  assert.equal(isPointInMonumentalRoadMask(-285.3, -1677.7), false, 'Via Etnea east of Piazza Cavour must remain open');
  assert.equal(isPointInMonumentalRoadMask(-356.0, -1699.7), false, 'Piazza Cavour Ovest main street must remain open');
  assert.equal(isPointInMonumentalRoadMask(-320.0, -1653.1), false, 'Piazza Cavour south transverse street must remain open');
  assert.equal(isPointInMonumentalRoadMask(-327.6, -1757.3), false, 'Piazza Cavour Nord street must remain open');

  const rawNet = JSON.parse(fs.readFileSync(path.join(DATA_ROOT, 'roads_network.json'), 'utf8')) as {
    roads?: RawOsmNetworkRoad[];
  };
  let cavourInnerParkingSegments = 0;
  for (const r of rawNet.roads ?? []) {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const mx = (r.pts[i][0] + r.pts[i + 1][0]) * 0.5;
      const mz = (r.pts[i][1] + r.pts[i + 1][1]) * 0.5;
      if (pointInPolygon2D(mx, mz, PIAZZA_CAVOUR_PARKING_INNER_ROAD_MASK)) cavourInnerParkingSegments++;
    }
  }
  assert.equal(cavourInnerParkingSegments, 0, 'roads_network.json must contain zero raw interior Piazza Cavour parking stubs');

  // 3. Borgo OSM chunks exclude both Hero churches & Chiosco del Borgo while calibrating 1:1 surrounding building heights
  const borgoChunks = ['c_-2_-7.json', 'c_-2_-6.json', 'c_-1_-7.json', 'c_-1_-6.json'];
  const byId = new Map<number, { id?: number; h: number }>();
  for (const fname of borgoChunks) {
    const chunkPath = path.join(DATA_ROOT, 'chunks', fname);
    if (!fs.existsSync(chunkPath)) continue;
    const chunk = JSON.parse(fs.readFileSync(chunkPath, 'utf8')) as {
      b?: Array<{ id?: number; h: number }>;
    };
    for (const b of chunk.b ?? []) {
      if (b.id != null) byId.set(b.id, b);
    }
  }
  assert.equal(byId.has(122664308), false, "Chiesa di Sant'Agata al Borgo OSM way must be excluded for 3D Hero church");
  assert.equal(byId.has(89448759), false, 'Chiesa del SS. Sacramento al Borgo OSM way must be excluded for 3D Hero church');
  assert.equal(byId.has(696182240), false, 'Chiosco del Borgo OSM way must be excluded for 3D Hero kiosk');
  assert.equal(byId.get(88291604)?.h, 27.5, 'Supermercato Decò-Motta 8-story block must be calibrated to 27.5m');
  assert.equal(byId.get(207521594)?.h, 23.5, 'Via Borgo 7-story modernist building must be calibrated to 23.5m');
  assert.equal(byId.get(89809866)?.h, 11.8, 'Clinica Casa Vagliasindi historic villa must be calibrated to 11.8m');
  assert.equal(byId.get(207521445)?.h, 12.8, 'Palazzo Scandurra must be calibrated to 12.8m');

  // 4. Full-map search catalog resolves Piazza Cavour, Chiosco del Borgo & both churches
  const catalog = buildCataniaPlaceCatalog([]);
  assert.ok(catalog.some((p) => p.id === 'piazza_cavour_borgo'));
  assert.ok(catalog.some((p) => p.id === 'chiosco_del_borgo'));
  assert.ok(catalog.some((p) => p.id === 'chiesa_sant_agata_borgo'));
  assert.ok(catalog.some((p) => p.id === 'chiesa_ss_sacramento_borgo'));
});

test('1:1 Piazza Dante, Chiesa di San Nicolò l’Arena, walkable multi-level Monastero dei Benedettini & Palazzo Ingrassia', () => {
  // 1. Real Geographic N/S orientation: Chiesa di San Nicolò is strictly NORTH (-Z) of the double cloisters (+Z)
  const sanNicolo = STRUCTURE_BY_ID.san_nicolo_arena;
  const benedettini = STRUCTURE_BY_ID.benedettini;
  const ingrassia = STRUCTURE_BY_ID.palazzo_ingrassia;
  const esedra = STRUCTURE_BY_ID.esedra_piazza_dante;
  assert.ok(sanNicolo && benedettini && ingrassia && esedra, 'All 4 Benedettini/Piazza Dante solid structures must be registered');
  assert.ok(sanNicolo.z < CHIOSTRO_LEVANTE_RECT.cz, 'Chiesa di San Nicolò must lie NORTH (-Z) of Chiostro di Levante');
  assert.ok(ingrassia.z < sanNicolo.z, 'Palazzo Ingrassia must lie NORTH (-Z) of Chiesa di San Nicolò');
  assert.ok(CHIOSTRO_PONENTE_RECT.cx < CHIOSTRO_LEVANTE_RECT.cx, 'Chiostro dei Marmi (Ponente) must lie WEST (-X) of Chiostro di Levante');
  assert.equal(verifyNoPrecinctOverlaps().length, 0, 'Zero pairwise overlaps across Benedettini, San Nicolò, Esedra, and Palazzo Ingrassia');

  // 2. Multi-level walkable floor elevation resolver (Piazza -> Church -> Cloisters -> Cafféhaus -> Scalone -> Piano Nobile -> Hypogeum -> Novizi)
  const BM = BENEDETTINI_METRICS;
  assert.equal(benedettiniGroundHeight(BENEDETTINI_TELEPORTS.piazzaDante.x, BENEDETTINI_TELEPORTS.piazzaDante.z, 0.24), BM.piazzaY);
  assert.equal(benedettiniGroundHeight(BM.church.meridianaX, BM.church.centerZ, 0.24), BM.groundFloorY);
  assert.equal(benedettiniGroundHeight(BM.church.altarX, BM.church.centerZ, 0.24), BM.presbyteryY);
  assert.equal(benedettiniGroundHeight(CHIOSTRO_LEVANTE_RECT.caffehausX, CHIOSTRO_LEVANTE_RECT.caffehausZ, 0.24), BM.caffehausY);
  assert.equal(benedettiniGroundHeight(CHIOSTRO_PONENTE_RECT.cx + 12, CHIOSTRO_PONENTE_RECT.cz, 0.24), BM.groundFloorY);
  assert.equal(benedettiniGroundHeight(-676.0, -138.0, 0.24), BM.scaloneMidY);
  assert.equal(benedettiniGroundHeight(-676.0, -164.0, 0.24, 6.5), BM.pianoNobileY);
  assert.equal(benedettiniGroundHeight(-724.0, -208.0, 0.24, -1.2), BM.hypogeumY);
  assert.equal(benedettiniGroundHeight(-724.0, -184.0, 0.24, -1.2), BM.hypogeumY);
  assert.equal(benedettiniGroundHeight(-714.0, -242.0, 0.24), BM.noviziY);

  // 3. Room-aware Italian toponymy across all walkable chambers
  assert.equal(benedettiniLocationName(BM.church.meridianaX, BM.church.centerZ), "Chiesa di San Nicolò l'Arena · Meridiana Solare (1841)");
  assert.equal(benedettiniLocationName(CHIOSTRO_LEVANTE_RECT.caffehausX, CHIOSTRO_LEVANTE_RECT.caffehausZ), 'Cafféhaus Neogotico · Chiostro di Levante');
  assert.equal(benedettiniLocationName(-676.0, -138.0), 'Scalone Monumentale · Monastero dei Benedettini');
  assert.equal(benedettiniLocationName(-676.0, -164.0, 6.85), "Corridoio dell'Orologio · Piano Nobile dei Benedettini");
  assert.equal(benedettiniLocationName(-724.0, -208.0, -1.55), 'Cucine Monumentali del Vaccarini · Monastero dei Benedettini');
  assert.equal(benedettiniLocationName(-724.0, -184.0, -1.55), 'Domus Romana Sotterranea · Monastero dei Benedettini');
  assert.equal(benedettiniLocationName(-675.5, -269.5, 1.65), 'Coro di Notte · Monastero dei Benedettini');
  assert.equal(benedettiniLocationName(-672.5, -312.0, 1.65), 'Biblioteche Riunite Civica e A. Ursino Recupero');
  assert.equal(benedettiniLocationName(-714.0, -242.0, 2.40), 'Orto dei Novizi · Ponte De Carlo (Monastero dei Benedettini)');
  assert.equal(benedettiniLocationName(-609.5, -322.3), 'Palazzo Ingrassia · Museo di Archeologia (UNICT)');

  // 4. Public perimeter streets stay 100% open & unmasked
  assert.equal(isPointInMonumentalRoadMask(-510.0, -230.0), false, 'Piazza Dante semicircular avenue must remain open');
  assert.equal(isPointInMonumentalRoadMask(-590.0, -299.0), false, 'Via Biblioteca north of Church must remain open');
  assert.equal(isPointInMonumentalRoadMask(-620.0, -100.0), false, 'Via Teatro Greco south of Monastery must remain open');
  assert.equal(isPointInMonumentalRoadMask(-504.0, -237.5), false, 'Via Gesuiti entering Piazza Dante Esedra must remain open');

  // 5. Regenerated OSM chunks contain ZERO leaked OSM buildings inside our 1:1 Benedettini/Church/Ingrassia/Esedra polygons
  const danteChunks = ['c_-3_-1.json', 'c_-3_-2.json', 'c_-2_-1.json', 'c_-2_-2.json'];
  const leaks: Array<{ id?: number; poly: string }> = [];
  const byId = new Map<number, { id?: number; h: number }>();
  for (const fname of danteChunks) {
    const chunkPath = path.join(DATA_ROOT, 'chunks', fname);
    if (!fs.existsSync(chunkPath)) continue;
    const chunk = JSON.parse(fs.readFileSync(chunkPath, 'utf8')) as {
      b?: Array<{ id?: number; fp: [number, number][]; h: number }>;
    };
    for (const b of chunk.b ?? []) {
      if (b.id != null) byId.set(b.id, b);
      const cx = b.fp.reduce((s, p) => s + p[0], 0) / b.fp.length;
      const cz = b.fp.reduce((s, p) => s + p[1], 0) / b.fp.length;
      if (pointInPolygon2D(cx, cz, SAN_NICOLO_ARENA_POLYGON)) leaks.push({ id: b.id, poly: 'san_nicolo' });
      if (pointInPolygon2D(cx, cz, MONASTERO_BENEDETTINI_POLYGON)) leaks.push({ id: b.id, poly: 'monastero' });
      if (pointInPolygon2D(cx, cz, PALAZZO_INGRASSIA_POLYGON)) leaks.push({ id: b.id, poly: 'ingrassia' });
      if (pointInPolygon2D(cx, cz, ESEDRA_PIAZZA_DANTE_POLYGON)) leaks.push({ id: b.id, poly: 'esedra' });
    }
  }
  assert.equal(leaks.length, 0, `Zero OSM buildings may leak inside Benedettini/San Nicolò/Ingrassia/Esedra, found: ${JSON.stringify(leaks)}`);
  assert.equal(byId.get(97824502)?.h, 16.8, 'Ex Conservatorio delle Verginelle must be calibrated to 16.8m');

  // 6. Full-map catalog includes Piazza Dante, San Nicolò Meridiana, Cloisters, Scalone, Cucine/Domus, Biblioteche
  const catalog = buildCataniaPlaceCatalog([]);
  assert.ok(catalog.some((p) => p.id === 'benedettini_piazza_dante'));
  assert.ok(catalog.some((p) => p.id === 'benedettini_chiesa_meridiana'));
  assert.ok(catalog.some((p) => p.id === 'benedettini_chiostro_levante'));
  assert.ok(catalog.some((p) => p.id === 'benedettini_chiostro_marmi'));
  assert.ok(catalog.some((p) => p.id === 'benedettini_cucine_domus'));
});

test('1:1 Viale Africa, Stazione Catania Centrale, Piazza Papa Giovanni XXIII, Metro & Le Ciminiere (coastline, proportions, roads & chunks)', () => {
  // 1. Every polygon, railway spine point, Teatro dome edge, Zō & all chimneys lie strictly INLAND of the Ionian Sea
  const polys = [
    STAZIONE_CENTRALE_POLYGON,
    PIAZZA_GIOVANNI_XXIII_POLYGON,
    METRO_GIOVANNI_XXIII_POLYGON,
    LE_CIMINIERE_POLYGON,
  ];
  for (const poly of polys) {
    for (const [wx, wz] of poly) {
      assert.equal(isPointInSea(wx, wz), false, `Viale Africa corridor vertex (${wx}, ${wz}) must remain inland`);
    }
  }
  for (const [rx, rz] of COASTAL_RAIL_MASTER_SPINE) {
    assert.equal(isPointInSea(rx + 20, rz), false, `Coastal railway fan east edge (${rx + 20}, ${rz}) must remain inland`);
  }
  assert.equal(
    isPointInSea(TEATRO_CIMINIERE_DOME.cx + TEATRO_CIMINIERE_DOME.rx, TEATRO_CIMINIERE_DOME.cz),
    false,
    'Teatro Le Ciminiere curved dome easternmost edge must remain on dry land',
  );
  assert.equal(isPointInSea(ZO_CULTURE_CENTER.cx, ZO_CULTURE_CENTER.cz), false, 'Zō must remain inland');
  assert.ok(CIMINIERE_HALLS.length >= 10, `Expected >= 10 real 1:1 Le Ciminiere halls, got ${CIMINIERE_HALLS.length}`);
  assert.ok(CIMINIERE_CHIMNEYS.length >= 6, `Expected >= 6 monumental chimneys at Le Ciminiere, got ${CIMINIERE_CHIMNEYS.length}`);
  for (const ch of CIMINIERE_CHIMNEYS) {
    assert.equal(isPointInSea(ch.x, ch.z), false, `Chimney "${ch.id}" must remain inland`);
  }

  // 2. True 1:1 proportions: Le Ciminiere spans >= 200 m and Stazione Fabbricato Viaggiatori spans ~116 m
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [px, pz] of LE_CIMINIERE_POLYGON) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  }
  assert.ok(maxX - minX >= 220, `Le Ciminiere X span must match 1:1 scale (>= 220m), got ${(maxX - minX).toFixed(1)}m`);
  assert.ok(maxZ - minZ >= 200, `Le Ciminiere Z span must match 1:1 scale (>= 200m), got ${(maxZ - minZ).toFixed(1)}m`);
  assert.ok(STAZIONE_TERMINAL_SPEC.length >= 110, 'Stazione Fabbricato Viaggiatori must be 1:1 (~116m)');
  assert.ok(VIALE_AFRICA_CROSSWALKS.length >= 8, 'Viale Africa must include pedestrian crosswalks along the boulevard');
  assert.ok(VIALE_AFRICA_EAST_PINES.length >= 18, 'Viale Africa east sidewalk must include umbrella pine line');

  // 3. Drivable Viale Africa carriageways remain 100% open (groundHeight === null & unmasked), while plazas/platforms elevate properly
  assert.equal(vialeAfricaGroundHeight(VIALE_AFRICA_TELEPORTS.vialeAfrica.x, VIALE_AFRICA_TELEPORTS.vialeAfrica.z), null);
  assert.equal(isPointInMonumentalRoadMask(VIALE_AFRICA_TELEPORTS.vialeAfrica.x, VIALE_AFRICA_TELEPORTS.vialeAfrica.z), false);
  assert.equal(isPointInMonumentalRoadMask(1166.0, -690.0), false, 'Viale Africa fronting Padiglione F1 must stay unmasked');
  assert.equal(isPointInMonumentalRoadMask(1398.0, -1063.5), false, 'Viale Africa north of Zō must stay unmasked');
  assert.equal(isPointInMonumentalRoadMask(1559.0, -1425.5), false, 'Viale Africa north of Piazza Galatea must stay unmasked');
  assert.equal(vialeAfricaGroundHeight(PROSERPINA_FOUNTAIN_CENTER.x, PROSERPINA_FOUNTAIN_CENTER.z), 0.48);
  assert.equal(
    pointInPolygon2D(PROSERPINA_FOUNTAIN_CENTER.x, PROSERPINA_FOUNTAIN_CENTER.z, GIARDINO_PROSERPINA_SOUTH_POLYGON),
    true,
    'Fontana di Proserpina must sit inside the SW triangular Giardino di Proserpina park',
  );
  assert.equal(
    pointInPolygon2D(PROSERPINA_FOUNTAIN_CENTER.x, PROSERPINA_FOUNTAIN_CENTER.z, STAZIONE_CENTRALE_POLYGON),
    false,
    'Fontana di Proserpina must stay outside Stazione Centrale polygon',
  );
  for (const [px, pz] of [...STAZIONE_NE_PARKING_POLYGON, ...STAZIONE_TRIANGULAR_ISLAND_POLYGON]) {
    assert.equal(isPointInSea(px, pz), false, `Station feature vertex (${px}, ${pz}) must remain inland`);
    assert.equal(
      pointInPolygon2D(px, pz, STAZIONE_CENTRALE_POLYGON),
      false,
      `Station feature vertex (${px}, ${pz}) must stay outside STAZIONE_CENTRALE_POLYGON`,
    );
  }
  assert.equal(vialeAfricaGroundHeight(PIAZZA_GIOVANNI_XXIII_CENTER.x, PIAZZA_GIOVANNI_XXIII_CENTER.z), 0.16);
  assert.equal(vialeAfricaGroundHeight(METRO_GIOVANNI_XXIII_CENTER.x, METRO_GIOVANNI_XXIII_CENTER.z), 0.16);
  assert.equal(vialeAfricaGroundHeight(STAZIONE_TERMINAL_SPEC.cx, STAZIONE_TERMINAL_SPEC.cz), 0.18);
  assert.equal(vialeAfricaGroundHeight(TEATRO_CIMINIERE_DOME.cx, TEATRO_CIMINIERE_DOME.cz), 0.16);
  assert.equal(vialeAfricaGroundHeight(PIAZZA_GALATEA_ROUNDABOUT.cx, PIAZZA_GALATEA_ROUNDABOUT.cz), 0.18);

  // 4. Italian toponymy resolves accurately across the whole corridor
  assert.equal(
    vialeAfricaLocationName(PROSERPINA_FOUNTAIN_CENTER.x, PROSERPINA_FOUNTAIN_CENTER.z),
    'Fontana del Ratto di Proserpina · Piazza Papa Giovanni XXIII',
  );
  assert.equal(
    vialeAfricaLocationName(METRO_GIOVANNI_XXIII_CENTER.x, METRO_GIOVANNI_XXIII_CENTER.z),
    'Metro Catania · Giovanni XXIII',
  );
  assert.equal(
    vialeAfricaLocationName(STAZIONE_TERMINAL_SPEC.cx, STAZIONE_TERMINAL_SPEC.cz),
    'Stazione di Catania Centrale',
  );
  assert.equal(
    vialeAfricaLocationName(TEATRO_CIMINIERE_DOME.cx, TEATRO_CIMINIERE_DOME.cz),
    'Teatro & Auditorium Le Ciminiere',
  );
  assert.equal(
    vialeAfricaLocationName(MUSEO_SBARCO_CENTER.cx, MUSEO_SBARCO_CENTER.cz),
    'Museo dello Sbarco in Sicilia 1943 · Le Ciminiere',
  );
  assert.equal(
    vialeAfricaLocationName(ZO_CULTURE_CENTER.cx, ZO_CULTURE_CENTER.cz),
    'Zō Centro Culture Contemporanee · Le Ciminiere',
  );
  assert.equal(
    vialeAfricaLocationName(PIAZZA_GALATEA_ROUNDABOUT.cx, PIAZZA_GALATEA_ROUNDABOUT.cz),
    'Piazza Galatea · Viale Africa',
  );
  assert.equal(vialeAfricaLocationName(1398.0, -1063.5), 'Viale Africa (SS114)');

  // 5. Regenerated OSM chunks exclude redundant station/canopy/chimney ways & leak zero buildings inside Le Ciminiere
  const corridorChunks = ['c_3_-2.json', 'c_4_-2.json', 'c_4_-3.json', 'c_4_-4.json', 'c_5_-3.json', 'c_5_-4.json'];
  const excludedStationWays = new Set([70971004, 1018837406, 1018827803, 1018824991, 57708193, 1391110870]);
  let leakedCiminiere = 0;
  let leakedStationWay = 0;
  for (const fname of corridorChunks) {
    const chunkPath = path.join(DATA_ROOT, 'chunks', fname);
    if (!fs.existsSync(chunkPath)) continue;
    const chunk = JSON.parse(fs.readFileSync(chunkPath, 'utf8')) as {
      b?: Array<{ id?: number; fp: [number, number][]; h: number }>;
    };
    for (const b of chunk.b ?? []) {
      if (b.id != null && excludedStationWays.has(b.id)) leakedStationWay++;
      const cx = b.fp.reduce((s, p) => s + p[0], 0) / b.fp.length;
      const cz = b.fp.reduce((s, p) => s + p[1], 0) / b.fp.length;
      if (pointInPolygon2D(cx, cz, LE_CIMINIERE_POLYGON) && !isPolygonExcludedFromOSM(b.fp, 2)) {
        leakedCiminiere++;
      }
    }
  }
  assert.equal(leakedStationWay, 0, 'Redundant OSM station/canopy/chiosco/chimney ways must be excluded');
  assert.equal(leakedCiminiere, 0, 'Zero OSM chunk buildings may leak inside 1:1 Le Ciminiere');

  // 6. Searchable map catalog exposes all new Viale Africa & Le Ciminiere sub-landmarks
  const catalog = buildCataniaPlaceCatalog([]);
  assert.ok(catalog.some((p) => p.id === 'stazione_centrale'));
  assert.ok(catalog.some((p) => p.id === 'fontana_proserpina'));
  assert.ok(catalog.some((p) => p.id === 'metro_giovanni_xxiii'));
  assert.ok(catalog.some((p) => p.id === 'le_ciminiere'));
  assert.ok(catalog.some((p) => p.id === 'museo_sbarco_1943'));
  assert.ok(catalog.some((p) => p.id === 'teatro_le_ciminiere'));
  assert.ok(catalog.some((p) => p.id === 'zo_centro_culture'));
  assert.ok(catalog.some((p) => p.id === 'viale_africa_galatea'));
});

test('1:1 Zero invisible walls (polygon/OBB narrow-phase collision), Centro Storico Monumentale, Archi della Marina, Porto & La Playa', () => {
  // 1. L-shaped courtyard polygon allows walking deep into concave pocket (zero AABB phantom blocking)
  const lPoly: readonly [number, number][] = [
    [0, 0],
    [20, 0],
    [20, 4],
    [4, 4],
    [4, 20],
    [0, 20],
  ];
  const lCol = polygonToCollider(lPoly, 0.5);
  assert.ok(lCol?.poly, 'Concave L-shaped polygon collider must preserve exact concave vertex polygon');
  assert.equal(
    resolveCircleAgainstCollider(12, 12, 0.4, lCol),
    null,
    'Open courtyard pocket of concave L-shaped building must be 100% walkable with zero invisible wall',
  );

  // 2. Centro Storico 1:1 module mounts cleanly with zero colliders blocking roads, arches, or squares
  const centroColliders: AABB[] = [];
  const centroCircles: CircleCollider[] = [];
  const prevDoc = (globalThis as { document?: unknown }).document;
  const noopGrad = { addColorStop: () => {} };
  const dummyCtx = new Proxy(
    {
      createRadialGradient: () => noopGrad,
      createLinearGradient: () => noopGrad,
      createImageData: (w = 1, h = 1) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w) * Math.max(1, h) * 4) }),
      getImageData: (_x = 0, _y = 0, w = 1, h = 1) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w) * Math.max(1, h) * 4) }),
      measureText: () => ({ width: 10 }),
    } as Record<string, unknown>,
    {
      get(target, prop: string) {
        if (prop in target) return target[prop];
        return () => {};
      },
    },
  );
  (globalThis as { document?: unknown }).document = {
    createElement: () => ({
      width: 64,
      height: 64,
      style: {},
      getContext: () => dummyCtx,
    }),
  };
  try {
    buildCentroStoricoModule(centroColliders, centroCircles, true);
  } finally {
    if (prevDoc === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  }

  const openHistoricWalkways: [string, number, number][] = [
    ['Arco San Benedetto carriageway', CENTRO_STORICO_TELEPORTS.arcoSanBenedetto.x, CENTRO_STORICO_TELEPORTS.arcoSanBenedetto.z],
    ['Via Crociferi San Giuliano roadway', CENTRO_STORICO_TELEPORTS.viaCrociferi.x, CENTRO_STORICO_TELEPORTS.viaCrociferi.z],
    ['Villa Cerami gate', CENTRO_STORICO_TELEPORTS.villaCerami.x, CENTRO_STORICO_TELEPORTS.villaCerami.z],
    ["Piazza San Francesco d'Assisi", CENTRO_STORICO_TELEPORTS.piazzaSanFrancescoAssisi.x, CENTRO_STORICO_TELEPORTS.piazzaSanFrancescoAssisi.z],
    ['Piazza San Placido', CENTRO_STORICO_TELEPORTS.piazzaSanPlacido.x, CENTRO_STORICO_TELEPORTS.piazzaSanPlacido.z],
    ['Piazza Mazzini central axis', CENTRO_STORICO_TELEPORTS.piazzaMazzini.x, CENTRO_STORICO_TELEPORTS.piazzaMazzini.z],
    ['Piazza Vincenzo Bellini East esplanade', CENTRO_STORICO_TELEPORTS.piazzaBelliniEast.x, CENTRO_STORICO_TELEPORTS.piazzaBelliniEast.z],
  ];
  for (const [label, px, pz] of openHistoricWalkways) {
    for (const c of centroColliders) {
      assert.equal(
        resolveCircleAgainstCollider(px, pz, 0.45, c),
        null,
        `Zero invisible wall allowed at ${label} (${px}, ${pz})`,
      );
    }
    for (const ci of centroCircles) {
      assert.ok(
        Math.hypot(px - ci.x, pz - ci.z) > ci.r + 0.45,
        `Circle collider must stay clear of ${label} (${px}, ${pz})`,
      );
    }
  }

  // 3. All Centro Storico 1:1 standalone structures keep natural proportions (aspect <= 1.35) & zero precinct overlaps
  for (const spec of CATANIA_STANDALONE_STRUCTURES) {
    const ar = Math.max(spec.scaleX / spec.scaleZ, spec.scaleZ / spec.scaleX);
    assert.ok(ar <= 1.35, `Standalone structure ${spec.id} aspect ratio ${ar.toFixed(2)} exceeds 1.35`);
  }
  assert.equal(LANDMARK_ZONES.length, 10);
  assert.equal(verifyNoPrecinctOverlaps().length, 0);

  // 4. Historic toponymy, walkable ground height & expanded Archi della Marina viaduct
  assert.equal(centroStoricoLocationName(CENTRO_STORICO_TELEPORTS.arcoSanBenedetto.x, CENTRO_STORICO_TELEPORTS.arcoSanBenedetto.z), 'Arco di San Benedetto · Via Crociferi');
  assert.equal(centroStoricoLocationName(CENTRO_STORICO_TELEPORTS.piazzaMazzini.x, CENTRO_STORICO_TELEPORTS.piazzaMazzini.z), 'Piazza Mazzini · Via Giuseppe Garibaldi');
  assert.equal(centroStoricoGroundHeight(CENTRO_STORICO_TELEPORTS.arcoSanBenedetto.x, CENTRO_STORICO_TELEPORTS.arcoSanBenedetto.z), 0.068);
  assert.ok(ARCHI_MARINA_SPLINE_POINTS.length >= 16, 'Expanded Archi della Marina spline must span full Via Dusmet corridor');
  for (const [ax, az] of ARCHI_MARINA_SPLINE_POINTS) {
    assert.equal(isPointInSea(ax, az), false, `Archi della Marina point (${ax}, ${az}) must stay inland of harbor`);
  }

  // 5. Realigned Porto di Catania quays & full La Playa shoreline + Faro Sciara Biscari stay inland with accurate elevation
  assert.equal(portoCataniaGroundHeight(480, 320), 0.88);
  assert.equal(portoCataniaLocationName(480, 320), 'Porto di Catania · Molo Crispi & Stazione Marittima');
  assert.equal(isPointInSea(PT_FARO_BISCARI_BEACON[0], PT_FARO_BISCARI_BEACON[1]), false, 'Faro Sciara Biscari must stay on dry land');
  assert.equal(laPlayaGroundHeight(PT_FARO_BISCARI_BEACON[0], PT_FARO_BISCARI_BEACON[1]), 0.72);
  assert.equal(laPlayaLocationName(PT_FARO_BISCARI_BEACON[0], PT_FARO_BISCARI_BEACON[1]), 'Faro Sciara Biscari · La Playa');
  for (const lido of LA_PLAYA_LIDI) {
    const lx = Math.min(-120, coastXAtZ(lido.zCenter) - 36);
    assert.equal(isPointInSea(lx, lido.zCenter), false, `${lido.name} must remain inland of waterline`);
  }
});

test('1:1 Complete Corso Italia medians, Metro Italia, Circonvallazione Nord/Est/Ovest, Tondo Gioeni, Cittadella CUS, Policlinico & full Map Catalog', () => {
  // 1. Corso Italia real OSM median ground & toponymy
  assert.ok(CORSO_NORTH_MEDIAN_SPANS.length >= 9 && CORSO_SOUTH_MEDIAN_SPANS.length >= 8);
  const midCorso = corsoOsmPoint(1050, 0);
  assert.equal(corsoItaliaLocationName(midCorso.x, midCorso.z), 'Corso Italia');
  const midNorthMed = corsoOsmPoint(1050, -7.5);
  assert.equal(corsoItaliaGroundHeight(midNorthMed.x, midNorthMed.z, 0.24), 0.24);
  assert.equal(corsoItaliaLocationName(midNorthMed.x, midNorthMed.z), 'Corso Italia · Spartitraffico Alberato');
  for (const pad of METRO_ITALIA_PLAZAS) {
    assert.equal(corsoItaliaLocationName(pad.x, pad.z), 'Metro Italia · Corso Italia');
    assert.equal(isPointInSea(pad.x, pad.z), false);
  }

  // 2. Circonvallazione medians, Tondo Gioeni, Cittadella CUS gate, and Policlinico Helipad have zero blocking colliders
  const borgoCols: AABB[] = [];
  const borgoCircs: CircleCollider[] = [];
  buildBorgoNordModule(borgoCols, borgoCircs, true);
  buildEstPicanelloModule(borgoCircs, true);
  buildOvestNesimaModule(borgoCircs, true);

  const openCirconvPoints: [string, number, number][] = [
    ['Cittadella CUS monumental gate center', CITTADELLA_REAL_SPECS.gate[0], CITTADELLA_REAL_SPECS.gate[1]],
    ['Policlinico Helipad center', POLICLINICO_REAL_SPECS.helipad[0], POLICLINICO_REAL_SPECS.helipad[1]],
    ['CUS Athletics Track center', CITTADELLA_REAL_SPECS.track[0], CITTADELLA_REAL_SPECS.track[1]],
  ];
  for (const [label, px, pz] of openCirconvPoints) {
    for (const c of borgoCols) {
      assert.equal(resolveCircleAgainstCollider(px, pz, 0.45, c), null, `Zero blocking collider at ${label}`);
    }
    for (const ci of borgoCircs) {
      assert.ok(Math.hypot(px - ci.x, pz - ci.z) > ci.r + 0.45, `Zero circle obstacle at ${label}`);
    }
  }

  assert.ok(PORDENONE_MEDIAN_POSTS.length >= 12);
  assert.ok(DORIA_MEDIAN_POSTS.length >= 20);
  assert.ok(ULISSE_MEDIAN_POSTS.length >= 24);
  assert.ok(USODIMARE_MEDIAN_POSTS.length >= 20);
  assert.ok(BOLANO_MEDIAN_POSTS.length >= 20);

  // 3. Toponymy & ground height for northern Circonvallazione & City getLocationName integration
  assert.equal(borgoNordGroundHeight(TONDO_GIOENI_REAL_COORDS.belvedereX, TONDO_GIOENI_REAL_COORDS.belvedereZ), 0.28);
  assert.equal(
    borgoNordLocationName(TONDO_GIOENI_REAL_COORDS.belvedereX, TONDO_GIOENI_REAL_COORDS.belvedereZ),
    'Tondo Gioeni · Parco Gioeni Belvedere',
  );
  assert.equal(
    borgoNordLocationName(CITTADELLA_REAL_SPECS.gate[0], CITTADELLA_REAL_SPECS.gate[1]),
    'Cittadella Universitaria · CUS Catania',
  );
  assert.equal(
    borgoNordLocationName(POLICLINICO_REAL_SPECS.helipad[0], POLICLINICO_REAL_SPECS.helipad[1]),
    'Policlinico Universitario · Elisoccorso',
  );
  assert.equal(
    estPicanelloLocationName(ULISSE_MEDIAN_POSTS[0][0], ULISSE_MEDIAN_POSTS[0][1]),
    'Viale Ulisse · Circonvallazione Est',
  );
  assert.equal(
    ovestNesimaLocationName(USODIMARE_MEDIAN_POSTS[0][0], USODIMARE_MEDIAN_POSTS[0][1]),
    'Viale Antoniotto Usodimare · Circonvallazione',
  );
  assert.equal(
    ovestNesimaLocationName(BOLANO_MEDIAN_POSTS[0][0], BOLANO_MEDIAN_POSTS[0][1]),
    'Viale Lorenzo Bolano · Circonvallazione',
  );
  assert.equal(getLocationName(CENTRO_STORICO_TELEPORTS.viaCrociferi.x, CENTRO_STORICO_TELEPORTS.viaCrociferi.z), 'Via Crociferi · Chiesa di San Giuliano');
  assert.equal(getLocationName(POLICLINICO_REAL_SPECS.helipad[0], POLICLINICO_REAL_SPECS.helipad[1]), 'Policlinico Universitario · Elisoccorso');

  // 4. Expanded Map Catalog contains all Centro Storico, Nord, Circonvallazione, Porto & La Playa places strictly on land
  const catalog = buildCataniaPlaceCatalog([]);
  for (const requiredId of [
    'piazza_martiri',
    'via_crociferi',
    'arco_san_benedetto',
    'villa_cerami',
    'piazza_san_francesco_assisi',
    'piazza_san_placido',
    'palazzo_biscari',
    'convitto_cutelli',
    'piazza_mazzini',
    'piazza_bellini_esplanade',
    'tondo_gioeni',
    'cittadella_universitaria',
    'policlinico_universitario',
    'faro_sciara_biscari',
    'lido_azzurro',
    'lido_capannine',
  ]) {
    const place = catalog.find((p) => p.id === requiredId);
    assert.ok(place, `Missing catalog entry ${requiredId}`);
    assert.equal(isPointInSea(place.x, place.z), false, `Catalog entry ${requiredId} must be strictly on land`);
  }
});

test('1:1 Piazza dei Martiri della Libertà & Corrected Archi della Marina + Ground-Level Coastal Railway', () => {
  // 1. Archi della Marina terminates at Piazza San Francesco di Paola (south of Piazza dei Martiri) & stays inland
  const archiEnd = ARCHI_MARINA_SPLINE_POINTS[ARCHI_MARINA_SPLINE_POINTS.length - 1];
  assert.ok(archiEnd[1] > 0, `Archi della Marina must terminate near Piazza San Francesco di Paola (z > 0), got z=${archiEnd[1]}`);
  for (const [ax, az] of ARCHI_MARINA_SPLINE_POINTS) {
    assert.equal(isPointInSea(ax, az), false, `Archi point (${ax}, ${az}) must remain inland`);
  }
  for (const [rx, rz] of ARCHI_TRANSITION_RAMP_POINTS) {
    assert.equal(isPointInSea(rx, rz), false, `Archi transition ramp point (${rx}, ${rz}) must remain inland`);
  }

  // 2. Ground-level coastal railway connects Archi ramp seamlessly to Stazione Centrale rail fan & stays 100% inland
  const railStart = COASTAL_RAILWAY_SPLINE_POINTS[0];
  const rampEnd = ARCHI_TRANSITION_RAMP_POINTS[ARCHI_TRANSITION_RAMP_POINTS.length - 1];
  assert.deepEqual(railStart, rampEnd, 'Coastal railway must connect directly to the Archi transition ramp end');
  const railEnd = COASTAL_RAILWAY_SPLINE_POINTS[COASTAL_RAILWAY_SPLINE_POINTS.length - 1];
  assert.deepEqual(railEnd, [1128, -412], 'Coastal railway must meet Stazione Centrale COASTAL_RAIL_MASTER_SPINE[0]');
  for (const [cx, cz] of COASTAL_RAILWAY_SPLINE_POINTS) {
    assert.equal(isPointInSea(cx, cz), false, `Coastal railway point (${cx}, ${cz}) must stay strictly inland of waterline`);
    assert.ok(coastXAtZ(cz) - cx >= 18, `Coastal railway point (${cx}, ${cz}) must maintain >= 18m inland margin`);
  }
  const mapPaciniGeo = getGiardinoPaciniMapGeometry();
  assert.ok(mapPaciniGeo.coastalRailwayPoints.length >= COASTAL_RAILWAY_SPLINE_POINTS.length);

  // 3. Piazza dei Martiri della Libertà: walkable elevation, statue toponymy, and ZERO SS114 rotary road intrusion
  assert.ok(STRUCTURE_BY_ID.piazza_martiri, 'piazza_martiri must be registered in STRUCTURE_BY_ID');
  assert.ok(PIAZZA_MARTIRI_POLYGON.length >= 20);
  assert.equal(piazzaMartiriGroundHeight(PIAZZA_MARTIRI_SPAWN.x, PIAZZA_MARTIRI_SPAWN.z), PIAZZA_MARTIRI_PLAZA_Y);
  assert.ok(
    (piazzaMartiriGroundHeight(PIAZZA_MARTIRI_STATUE_POS[0], PIAZZA_MARTIRI_STATUE_POS[1]) ?? 0) > PIAZZA_MARTIRI_TERRACE_Y,
    'Statua di Sant\'Agata stepped stylobate must rise above the northern terrace',
  );
  assert.equal(
    getLocationName(PIAZZA_MARTIRI_SPAWN.x, PIAZZA_MARTIRI_SPAWN.z),
    'Piazza dei Martiri della Libertà',
  );
  assert.equal(
    piazzaMartiriLocationName(PIAZZA_MARTIRI_STATUE_POS[0], PIAZZA_MARTIRI_STATUE_POS[1]),
    "Monumento a Sant'Agata · Piazza dei Martiri",
  );

  // Surrounding SS114 rotary carriageways must remain outside Piazza dei Martiri island polygon
  for (const [roadName, rx, rz] of [
    ['SS114 North Arc', 805.1, -234.4],
    ['SS114 West / Via Vittorio Emanuele II mouth', 743.1, -173.6],
    ['SS114 South Arc', 762.1, -113.9],
    ['Via VI Aprile East Carriageway', 801.8, -161.9],
  ] as const) {
    assert.equal(piazzaMartiriGroundHeight(rx, rz), null, `${roadName} (${rx}, ${rz}) must not be covered by Piazza dei Martiri island`);
  }

  const martiriMapGeo = getPiazzaMartiriMapGeometry();
  assert.ok(martiriMapGeo.northLawn.length >= 8 && martiriMapGeo.southLawn.length >= 8 && martiriMapGeo.centralPlaza.length >= 6);
  assert.ok(martiriMapGeo.giardinettoNord.length >= 5);
  assert.ok(martiriMapGeo.passeggiataPolygon.length >= 20 && martiriMapGeo.passeggiataSpline.length >= 10);
  assert.ok(martiriMapGeo.giardinoProserpinaSouth.length >= 6 && martiriMapGeo.giardinoProserpinaFountain.length >= 5);
  assert.equal(martiriMapGeo.perimeterPalazzi.length, 6);
});

test('1:1 Piazza dei Martiri Perimeter Palazzi, Giardinetto Nord, Passeggiata alla Marina, Via VI Aprile & Giardino di Proserpina', () => {
  // 1. All 6 historic perimeter palazzi are registered in STRUCTURE_BY_ID and never intrude on active OSM roads
  assert.equal(PIAZZA_MARTIRI_PERIMETER_PALAZZI.length, 6);
  const keyRoadSamples: readonly [string, number, number][] = [
    ['Via Vittorio Emanuele II mouth', 723.7, -164.3],
    ['Via Vittorio Emanuele II junction', 739.0, -170.6],
    ['Via Rabbordone west edge', 728.1, -241.2],
    ['Via Giuseppe Terranova', 782.3, -245.8],
    ['Piazza dei Martiri North secondary road', 772.5, -234.7],
    ['Via Dusmet curve', 750.6, -50.6],
    ['Via Dusmet south junction', 764.3, -70.9],
    ['Via Sei Aprile NB mid', 918.6, -352.5],
    ['Via Sei Aprile NB north', 996.4, -455.6],
    ['Via Sei Aprile SB mid', 966.9, -435.6],
    ['Stazione inner lane', 1047.3, -505.4],
  ];

  for (const pal of PIAZZA_MARTIRI_PERIMETER_PALAZZI) {
    assert.ok(STRUCTURE_BY_ID[pal.id], `Perimeter palazzo ${pal.id} must be registered in STRUCTURE_BY_ID`);
    for (const [rLabel, rx, rz] of keyRoadSamples) {
      assert.equal(
        pointInPolygon2D(rx, rz, pal.polygon),
        false,
        `Palazzo ${pal.id} must not overlap road ${rLabel} (${rx}, ${rz})`,
      );
    }
  }

  // 2. Giardinetto Nord, Passeggiata alla Marina & Giardino di Proserpina walkable heights, toponymy & land clearance
  assert.equal(piazzaMartiriGroundHeight(752.0, -218.0), GIARDINETTO_NORD_Y);
  assert.equal(piazzaMartiriLocationName(752.0, -218.0), 'Giardinetto · Piazza dei Martiri della Libertà');

  assert.equal(piazzaMartiriGroundHeight(PASSEGGIATA_MARINA_SPAWN.x, PASSEGGIATA_MARINA_SPAWN.z), PASSEGGIATA_MARINA_Y);
  assert.equal(getLocationName(PASSEGGIATA_MARINA_SPAWN.x, PASSEGGIATA_MARINA_SPAWN.z), 'Passeggiata alla Marina');
  for (const [px, pz] of PASSEGGIATA_MARINA_SPLINE) {
    assert.equal(isPointInSea(px, pz), false, `Passeggiata alla Marina point (${px}, ${pz}) must remain inland`);
  }

  assert.equal(piazzaMartiriGroundHeight(1038.0, -478.0), GIARDINO_PROSERPINA_Y);
  assert.equal(
    getLocationName(1038.0, -478.0),
    'Giardino della Fontana di Proserpina · Via VI Aprile',
  );

  // 3. Every active OSM road along Via Vittorio Emanuele II, Via Dusmet & Via VI Aprile stays flush (ground height === null)
  for (const [rLabel, rx, rz] of keyRoadSamples) {
    assert.equal(
      piazzaMartiriGroundHeight(rx, rz),
      null,
      `Road ${rLabel} (${rx}, ${rz}) must not be covered by promenade or garden polygons`,
    );
  }

  // 4. Passeggiata alla Marina fast-travel teleport is present in the Map Catalog strictly on land
  const catalog = buildCataniaPlaceCatalog([]);
  const passPlace = catalog.find((p) => p.id === 'passeggiata_marina');
  assert.ok(passPlace, 'Missing passeggiata_marina in buildCataniaPlaceCatalog');
  assert.equal(isPointInSea(passPlace.x, passPlace.z), false, 'passeggiata_marina teleport must be strictly on land');
});




