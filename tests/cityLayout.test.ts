import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CATANIA_Z,
  CATHEDRAL_SCALE,
  CUSTOM_PAVED_DUOMO_BLOCKS,
  DUOMO_ETNEA_BLOCKS,
  DUOMO_PLACEMENTS,
  PAVE_Y,
  PIAZZA_UNIVERSITA,
  PLAZA,
  VE_STREET,
  VIA_ETNEA_HALF_W,
  blockToAABB,
  boxesOverlap,
  duomoEtneaGroundHeight,
  duomoEtneaLocationName,
  etneaLocalToWorld,
  pointInAABB,
} from '../src/world/duomoEtneaLayout.ts';
import {
  STREET_POLYLINES,
  isPointOnPolylineRoad,
  polylineLocationName,
  rectIntersectsAnyPolyline,
} from '../src/world/streetPolylines.ts';
import {
  STESICORO_LAYOUT,
  STESICORO_Z,
  stesicoroGroundHeight,
  stesicoroLocationName,
} from '../src/world/stesicoroLayout.ts';
import { SANGIULIANO_Z } from '../src/world/sangiulianoSlope.ts';
import { VILLA_BELLINI_LAYOUT, villaLocalToWorld } from '../src/world/sectors/villaBelliniLayout.ts';
import {
  GIARDINO_PACINI_SPAWN,
  PIAZZA_BORSELLINO_SPAWN,
} from '../src/world/sectors/giardinoPaciniLayout.ts';
import { CATANIA_GEO_ANCHORS, latLonToWorld } from '../src/world/geoProjection.ts';
import { STRUCTURE_BY_ID, specLocalToWorld } from '../src/world/cataniaRegistry.ts';
import {
  CORSO_ANGLE_DEG,
  CORSO_BUILDINGS,
  CORSO_METRICS,
  CORSO_ORIGIN,
  CORSO_PLAZAS,
  CORSO_TREES,
  corsoItaliaGroundHeight,
  corsoPoint,
  corsoRoadHalfWidthAt,
  corsoSidewalkOuterAt,
  isPointOnCorsoItaliaRoad,
  orientedBuildingSubAABBs,
  worldToCorso,
} from '../src/world/corsoItaliaLayout.ts';
import { routeAllowedForVehicle } from '../src/traffic/TrafficDirector.ts';
import { BLOCKS, getGroundHeight, getLocationName } from '../src/world/City.ts';

describe('Catania 1:1 Pure Geographic North Layout, Curved Streets, Duomo & Traffic Zoning', () => {
  it('maintains true 1:1 OpenStreetMap distances along Via Etnea from Duomo to Il Borgo (~1686 m) and Circonvallazione (~2714 m)', () => {
    const duomoToUniv = Math.abs(CATANIA_Z.piazzaUniversita - CATANIA_Z.duomoCenter);
    assert.ok(duomoToUniv >= 125 && duomoToUniv <= 145, `Duomo -> Università (${duomoToUniv}) must be ~134 m (OSM 1:1)`);
    const duomoToQC = Math.abs(CATANIA_Z.quattroCanti - CATANIA_Z.duomoCenter);
    assert.ok(duomoToQC >= 295 && duomoToQC <= 320, `Duomo -> Quattro Canti (${duomoToQC}) must be ~307 m (OSM 1:1)`);
    const duomoToStesicoro = Math.abs(CATANIA_Z.piazzaStesicoro - CATANIA_Z.duomoCenter);
    assert.ok(duomoToStesicoro >= 545 && duomoToStesicoro <= 575, `Duomo -> Stesicoro (${duomoToStesicoro}) must be ~558 m (OSM 1:1)`);
    const duomoToRoma = Math.abs(CATANIA_Z.piazzaRomaCenter - CATANIA_Z.duomoCenter);
    assert.ok(duomoToRoma >= 1230 && duomoToRoma <= 1275, `Duomo -> Piazza Roma (${duomoToRoma}) must be ~1251 m (OSM 1:1)`);
    const duomoToBorgo = Math.abs(CATANIA_Z.piazzaCavourBorgo - CATANIA_Z.duomoCenter);
    assert.ok(duomoToBorgo >= 1660 && duomoToBorgo <= 1715, `Duomo -> Borgo distance (${duomoToBorgo}) must be ~1686 m (OSM 1:1)`);
    const duomoToCirc = Math.abs(CATANIA_Z.circonvallazione - CATANIA_Z.duomoCenter);
    assert.ok(duomoToCirc >= 2650 && duomoToCirc <= 2780, `Duomo -> Circonvallazione distance (${duomoToCirc}) must be ~2714 m (OSM 1:1)`);

    // Strictly monotonic north progression along Via Etnea (-z is north)
    const anchors = [
      CATANIA_Z.duomoCenter,
      CATANIA_Z.viaVittorioEmanuele,
      CATANIA_Z.piazzaUniversita,
      CATANIA_Z.quattroCanti,
      CATANIA_Z.piazzaStesicoro,
      CATANIA_Z.villaBelliniCenter,
      CATANIA_Z.vialeReginaMargherita,
      CATANIA_Z.piazzaRomaCenter,
      CATANIA_Z.piazzaCavourBorgo,
      CATANIA_Z.circonvallazione,
    ];
    for (let i = 1; i < anchors.length; i++) {
      assert.ok(anchors[i] < anchors[i - 1], `Anchor ${i} (${anchors[i]}) must be strictly north of anchor ${i - 1} (${anchors[i - 1]})`);
    }
  });

  it('computes exact ground elevations across standalone Piazza del Duomo, Amenano steps, La Pescheria, Piazza Università & Piazza Stesicoro', () => {
    const sw = 0.55;
    const sp = (id: string, lx = 0, lz = 0) => specLocalToWorld(lx, lz, STRUCTURE_BY_ID[id]);

    // Piazza del Duomo standalone paving slab
    const duomoPt = sp('piazza_duomo_plaza', 0, 0);
    assert.ok(Math.abs((duomoEtneaGroundHeight(duomoPt.x, duomoPt.z, sw) ?? 0) - PAVE_Y) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(duomoPt.x, duomoPt.z) - PAVE_Y) < 1e-6);

    // La Pescheria sunken basin + Amenano lava-stone steps
    const peschSpec = STRUCTURE_BY_ID.la_pescheria;
    const stepMidPt = sp('la_pescheria', 0, -peschSpec.nativeD * 0.5 + 2.75);
    assert.ok(Math.abs((duomoEtneaGroundHeight(stepMidPt.x, stepMidPt.z, sw) ?? 0) - (PAVE_Y + 0.08) / 2) < 1e-6);
    const peschFloorPt = sp('la_pescheria', 0, 2.5);
    assert.ok(Math.abs((duomoEtneaGroundHeight(peschFloorPt.x, peschFloorPt.z, sw) ?? 0) - 0.08) < 1e-6);

    // Cathedral sagrato steps/forecourt
    const catSpec = STRUCTURE_BY_ID.cattedrale_sant_agata;
    const sagratoPt = sp('cattedrale_sant_agata', -catSpec.nativeW * 0.5 + 1.5, 0);
    assert.ok(Math.abs((duomoEtneaGroundHeight(sagratoPt.x, sagratoPt.z, sw) ?? 0) - (PAVE_Y + 0.72)) < 1e-6);

    // La Floretta garden soil/lawn
    const florettaPt = sp('giardino_floretta', 0, 0);
    assert.ok(Math.abs((duomoEtneaGroundHeight(florettaPt.x, florettaPt.z, sw) ?? 0) - (PAVE_Y + 0.16)) < 1e-6);

    // Porta Uzeda passable road arch
    const uzedaPt = sp('porta_uzeda', 0, 0);
    assert.ok(Math.abs((duomoEtneaGroundHeight(uzedaPt.x, uzedaPt.z, sw) ?? 0) - 0.045) < 1e-6);

    // Piazza Università continuous paving
    assert.ok(CUSTOM_PAVED_DUOMO_BLOCKS.has('Piazza Università'));
    assert.ok(CUSTOM_PAVED_DUOMO_BLOCKS.has('Piazza Università (lato est)'));
    const uniPt = sp('piazza_universita_plaza', 0, 0);
    assert.ok(Math.abs((duomoEtneaGroundHeight(uniPt.x, uniPt.z, sw) ?? 0) - PAVE_Y) < 1e-6);

    // Inner courtyards of Palazzo degli Elefanti, Palazzo Università & Palazzo San Giuliano
    for (const id of ['palazzo_elefanti', 'palazzo_universita', 'palazzo_san_giuliano'] as const) {
      const pt = sp(id, 0, 0);
      assert.ok(Math.abs((duomoEtneaGroundHeight(pt.x, pt.z, sw) ?? 0) - PAVE_Y) < 1e-6);
    }

    // Standalone Piazza Stesicoro: sunken Anfiteatro Romano arena, stairs, Bellini Monument
    const anf = STESICORO_LAYOUT.anfiteatro;
    const anfCenter = sp('anfiteatro_romano', 0, 0);
    assert.ok(Math.abs((stesicoroGroundHeight(anfCenter.x, anfCenter.z, sw) ?? 0) - anf.floorY) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(anfCenter.x, anfCenter.z) - anf.floorY) < 1e-6);

    const stairMidLx = (anf.stair.minX + anf.stair.maxX) * 0.5 - anf.cx;
    const stairMidLz = (anf.stair.minZ + anf.stair.maxZ) * 0.5 - anf.cz;
    const stairW = sp('anfiteatro_romano', stairMidLx, stairMidLz);
    const expectedStairMidY = (PAVE_Y + anf.floorY) / 2;
    assert.ok(Math.abs((stesicoroGroundHeight(stairW.x, stairW.z, sw) ?? 0) - expectedStairMidY) < 1e-6);

    const belliniSteps = sp('monumento_bellini_stesicoro', 4.8, 0);
    assert.ok(getGroundHeight(belliniSteps.x, belliniSteps.z) > PAVE_Y);
    const belliniTop = sp('monumento_bellini_stesicoro', 0, 0);
    assert.ok(Math.abs(getGroundHeight(belliniTop.x, belliniTop.z) - (PAVE_Y + 7 * 0.16)) < 1e-6);
  });

  it('has zero overlapping blocks across the entire Catania city layout', () => {
    for (let i = 0; i < BLOCKS.length; i++) {
      const a = blockToAABB(BLOCKS[i]);
      for (let j = i + 1; j < BLOCKS.length; j++) {
        const b = blockToAABB(BLOCKS[j]);
        assert.equal(
          boxesOverlap(a, b, 0.05),
          false,
          `Block "${BLOCKS[i].name}" (${JSON.stringify(a)}) overlaps "${BLOCKS[j].name}" (${JSON.stringify(b)})`
        );
      }
    }
    const plazaBox = { minX: PLAZA.x0, maxX: PLAZA.x1, minZ: PLAZA.z0, maxZ: PLAZA.z1 };
    for (const blk of DUOMO_ETNEA_BLOCKS) {
      assert.equal(
        boxesOverlap(blockToAABB(blk), plazaBox, 0.05),
        false,
        `Block "${blk.name}" overlaps Piazza del Duomo`
      );
    }
  });

  it('keeps 1:1 Piazza del Duomo & Cattedrale proportions and Palazzo degli Elefanti 100% unclipped by Palazzo del Duomo Ovest', () => {
    assert.ok(CATHEDRAL_SCALE >= 1.0 && CATHEDRAL_SCALE <= 1.25, `CATHEDRAL_SCALE (${CATHEDRAL_SCALE}) must match authentic 1:1 proportions`);
    assert.ok(PLAZA.x1 - PLAZA.x0 >= 70, `Piazza del Duomo width (${PLAZA.x1 - PLAZA.x0}) must be >= 70 m`);
    assert.ok(PLAZA.z1 - PLAZA.z0 >= 55, `Piazza del Duomo depth (${PLAZA.z1 - PLAZA.z0}) must be >= 55 m`);

    const pe = DUOMO_PLACEMENTS.palazzoElefanti;
    const peMinX = pe.x - pe.w / 2;
    const peMaxX = pe.x + pe.w / 2;
    const pdo = DUOMO_PLACEMENTS.palazzoDuomoOvest;
    const pdoMaxX = pdo.x + pdo.w / 2;
    const pdoMinZ = pdo.z - pdo.d / 2;
    const pdoMaxZ = pdo.z + pdo.d / 2;

    assert.equal(peMinX, PLAZA.x0);
    assert.equal(pdoMaxX, PLAZA.x0);
    assert.ok(pdoMaxX <= peMinX, `Palazzo del Duomo Ovest east edge (${pdoMaxX}) must NEVER overlap Palazzo degli Elefanti west edge (${peMinX})`);
    assert.ok(pdoMinZ >= PLAZA.z0, `Palazzo del Duomo Ovest north edge (${pdoMinZ}) must not extend north of Via Vittorio Emanuele (${PLAZA.z0})`);
    assert.ok(PLAZA.z1 - pdoMaxZ >= 4.5, 'Via Garibaldi south promenade must be >= 4.5 m wide');
    assert.ok(peMaxX <= -VIA_ETNEA_HALF_W);

    const psMinX = DUOMO_PLACEMENTS.palazzoSammartino.x - (DUOMO_PLACEMENTS.palazzoSammartino.w - 3.0) / 2;
    assert.ok(psMinX >= VIA_ETNEA_HALF_W);

    const pu = DUOMO_PLACEMENTS.portaUzeda;
    const ch = DUOMO_PLACEMENTS.palazzoChierici;
    assert.ok(pu.archHalfW * 2 >= 5.0);
    assert.ok(pu.x - pu.archHalfW - pu.pierW <= ch.x + ch.w / 2 + 0.25);
    assert.ok(pu.x + pu.archHalfW + pu.pierW >= 28.8);
    assert.equal(VIA_ETNEA_HALF_W * 2, 11.0);

    const vd = DUOMO_PLACEMENTS.viaDusmet;
    const gp = DUOMO_PLACEMENTS.giardinoPacini;
    const am = DUOMO_PLACEMENTS.archiMarina;
    const pa = DUOMO_PLACEMENTS.piazzaAlcala;
    assert.ok(pu.z < vd.minZ);
    assert.ok(vd.maxZ <= gp.minZ + 0.01);
    assert.ok(am.z > gp.minZ && am.z < gp.bustZ);
    assert.ok(gp.maxZ <= pa.minZ + 0.01);

    const pierXs = Array.from({ length: am.pierCount }, (_, k) => am.firstPierX + k * am.pitch);
    for (const axisX of [-10.6, 0, 9.1, 20.6, 31.0]) {
      const minPierDist = Math.min(...pierXs.map((px) => Math.abs(axisX - px)));
      assert.ok(minPierDist > am.pierW / 2 + 1.5);
    }

    const cat = DUOMO_PLACEMENTS.cathedral;
    const chBox = { minX: ch.x - ch.w / 2, maxX: ch.x + ch.w / 2, minZ: ch.z - ch.d / 2 - 0.2, maxZ: ch.z + ch.d / 2 };
    const sagratoBox = { minX: cat.x - 4.2 * CATHEDRAL_SCALE, maxX: cat.x + 44.5 * CATHEDRAL_SCALE, minZ: cat.z - 11.4 * CATHEDRAL_SCALE, maxZ: cat.z + 11.4 * CATHEDRAL_SCALE };
    const cafeBox = { minX: pdoMaxX, maxX: pdoMaxX + 4.9, minZ: -38.4, maxZ: -11.9 };
    const chiericiCafeBox = { minX: 6.6, maxX: 15.8, minZ: -15.6, maxZ: -12.3 };
    const pag = DUOMO_PLACEMENTS.palazzoAngoloGaribaldi;
    const pagBox = { minX: pag.x - pag.w / 2, maxX: pag.x + pag.w / 2, minZ: pag.z - pag.d / 2, maxZ: pag.z + pag.d / 2 };
    const ef = DUOMO_PLACEMENTS.elephantFountain;

    const spots = [
      { label: 'playerSpawn', x: -17.5, z: -19.5 },
      { label: 'pickupArmor1', x: -22.0, z: -14.0 },
      { label: 'pickupArmor2', x: 15.0, z: -42.0 },
      { label: 'pickupHealth', x: -24.0, z: -46.0 },
      { label: 'pescheriaCenter', x: -10.8, z: 8.5 },
      { label: 'viaDusmetBoulevard', x: 22.7, z: 18.0 },
      { label: 'giardinoNorthGate', x: 20.6, z: 22.0 },
      { label: 'giardinoUnderArchi', x: 20.6, z: 25.2 },
      { label: 'giardinoBridge', x: 9.1, z: 34.0 },
      { label: 'piazzaAlcala', x: 18.0, z: 54.0 },
    ];
    for (const s of spots) {
      assert.equal(pointInAABB(s.x, s.z, chBox, 0.4), false, `${s.label} hits Palazzo Chierici`);
      assert.equal(pointInAABB(s.x, s.z, chiericiCafeBox, 0.4), false, `${s.label} hits Chierici café terrace`);
      assert.equal(pointInAABB(s.x, s.z, sagratoBox, 0.4), false, `${s.label} hits Cathedral`);
      assert.equal(pointInAABB(s.x, s.z, cafeBox, 0.4), false, `${s.label} hits West café terrace`);
      assert.equal(pointInAABB(s.x, s.z, pagBox, 0.4), false, `${s.label} hits Palazzo San Demetrio`);
      assert.ok(Math.hypot(s.x - ef.x, s.z - ef.z) > ef.r + 0.6, `${s.label} hits Fontana dell'Elefante`);
    }
  });

  it('models genuine non-linear curved & oblique streets (Via Caronda, Via Plebiscito, Via Passo Gravina, Porto SS114)', () => {
    const byName = new Map(STREET_POLYLINES.map((p) => [p.name, p]));
    for (const name of [
      'Via Caronda',
      'Via Plebiscito',
      'Via Passo Gravina',
      'Via Vincenzo Giuffrida',
      'Via Cardinale Dusmet Est / SS114 Porto',
    ]) {
      const poly = byName.get(name);
      assert.ok(poly, `Missing polyline "${name}"`);
      const xs = poly.points.map((pt) => pt[0]);
      const spanX = Math.max(...xs) - Math.min(...xs);
      assert.ok(spanX >= 25, `Polyline "${name}" must curve/angle across X (spanX=${spanX})`);
    }

    const caronda = byName.get('Via Caronda')!;
    const [cx, cz] = caronda.points[Math.floor(caronda.points.length / 2)];
    assert.equal(isPointOnPolylineRoad(cx, cz), true);
    assert.equal(polylineLocationName(cx, cz), 'Via Caronda');
    assert.equal(getLocationName(cx, cz), 'Via Caronda');
    assert.equal(rectIntersectsAnyPolyline(cx, cz, 12, 12, 1.5), true);

    const pleb = byName.get('Via Plebiscito')!;
    const [px, pz] = pleb.points[Math.floor(pleb.points.length * 0.45)];
    assert.equal(isPointOnPolylineRoad(px, pz), true);
    assert.equal(getLocationName(px, pz), 'Via Plebiscito');

    const gravina = byName.get('Via Passo Gravina')!;
    const [gx, gz] = gravina.points[Math.floor(gravina.points.length / 2)];
    assert.equal(isPointOnPolylineRoad(gx, gz), true);
    assert.equal(getLocationName(gx, gz), 'Via Passo Gravina');

    const porto = byName.get('Via Cardinale Dusmet Est / SS114 Porto')!;
    const [pox, poz] = porto.points[Math.floor(porto.points.length / 2)];
    assert.equal(isPointOnPolylineRoad(pox, poz), true);
    assert.ok(getLocationName(pox, poz).includes('Porto'));
  });

  it('enforces heavy-vehicle zoning: freight trucks strictly in Zona Porto & peripheries, never in historic center', () => {
    assert.equal(routeAllowedForVehicle('truck', 'port'), true);
    assert.equal(routeAllowedForVehicle('truck', 'peripheral'), true);
    assert.equal(routeAllowedForVehicle('truck', 'center'), false);
    assert.equal(routeAllowedForVehicle('truck', 'bus-corridor'), false);
    assert.equal(routeAllowedForVehicle('truck', 'pedestrian'), false);

    assert.equal(routeAllowedForVehicle('bus', 'bus-corridor'), true);
    assert.equal(routeAllowedForVehicle('bus', 'peripheral'), true);
    assert.equal(routeAllowedForVehicle('bus', 'port'), true);
    assert.equal(routeAllowedForVehicle('bus', 'center'), false);
    assert.equal(routeAllowedForVehicle('bus', 'pedestrian'), false);

    assert.equal(routeAllowedForVehicle('taxi', 'center'), true);
    assert.equal(routeAllowedForVehicle('taxi', 'pedestrian'), false);

    const byName = new Map(STREET_POLYLINES.map((p) => [p.name, p]));
    assert.equal(byName.get('Via Cardinale Dusmet Est / SS114 Porto')?.roadClass, 'port');
    assert.equal(byName.get('Via Cristoforo Colombo · Porto Sud')?.roadClass, 'port');
    assert.equal(byName.get('Via Passo Gravina')?.roadClass, 'peripheral');
    assert.equal(byName.get('Via Caronda')?.roadClass, 'bus-corridor');
    assert.equal(byName.get('Via Plebiscito')?.roadClass, 'center');
  });

  it('resolves dynamic Italian square, street, slope & Villa Bellini two-level names across 1:1 Catania', () => {
    const sp = (id: string, lx = 0, lz = 0) => specLocalToWorld(lx, lz, STRUCTURE_BY_ID[id]);

    // Standalone Piazza del Duomo & Piazza Università toponymy
    const duomoOpen = sp('piazza_duomo_plaza', -14, -10);
    assert.equal(duomoEtneaLocationName(duomoOpen.x, duomoOpen.z), 'Piazza del Duomo');
    const pesch = sp('la_pescheria', 0, 0);
    assert.equal(duomoEtneaLocationName(pesch.x, pesch.z), 'La Pescheria di Catania');
    const uzeda = sp('porta_uzeda', 0, 0);
    assert.equal(duomoEtneaLocationName(uzeda.x, uzeda.z), 'Porta Uzeda');
    const floretta = sp('giardino_floretta', 0, 0);
    assert.equal(duomoEtneaLocationName(floretta.x, floretta.z), 'Giardino della Cattedrale (La Floretta)');
    const uni = sp('piazza_universita_plaza', 0, 0);
    assert.equal(duomoEtneaLocationName(uni.x, uni.z), 'Piazza Università');

    // Giardino Pacini & Piazza Paolo Borsellino (Alcalà)
    assert.equal(getLocationName(GIARDINO_PACINI_SPAWN.x, GIARDINO_PACINI_SPAWN.z), 'Giardino Pacini');
    assert.ok(getLocationName(PIAZZA_BORSELLINO_SPAWN.x, PIAZZA_BORSELLINO_SPAWN.z).includes('Alcalà'));

    // Standalone Piazza Stesicoro monuments
    const anf = sp('anfiteatro_romano', 0, 0);
    assert.equal(stesicoroLocationName(anf.x, anf.z), 'Anfiteatro Romano (Catania Vecchia)');
    const bellini = sp('monumento_bellini_stesicoro', 0, 0);
    assert.equal(getLocationName(bellini.x, bellini.z), 'Monumento a Vincenzo Bellini · Piazza Stesicoro');
    const metro = sp('metro_stesicoro', 0, 0);
    assert.equal(getLocationName(metro.x, metro.z), 'Metro Stesicoro (FCE)');
    const fera = sp('fera_o_luni', 0, 0);
    assert.equal(getLocationName(fera.x, fera.z), "Fera 'o Luni · Piazza Carlo Alberto");

    // Villa Bellini two-level Via Sant'Euplio underpass + twin hills + Piazza Roma
    const bridge = villaLocalToWorld(VILLA_BELLINI_LAYOUT.santEuplio.x, VILLA_BELLINI_LAYOUT.etneaEntrance.cz);
    const vasca = villaLocalToWorld(VILLA_BELLINI_LAYOUT.vascaCigni.x, VILLA_BELLINI_LAYOUT.vascaCigni.z);
    const collinaSud = villaLocalToWorld(VILLA_BELLINI_LAYOUT.collinaSud.x, VILLA_BELLINI_LAYOUT.collinaSud.z);
    const collinaNord = villaLocalToWorld(VILLA_BELLINI_LAYOUT.collinaNord.x, VILLA_BELLINI_LAYOUT.collinaNord.z);

    assert.ok(getGroundHeight(bridge.x, bridge.z, 0.2) <= 0.2);
    assert.ok(getGroundHeight(bridge.x, bridge.z, 4.5) >= 4.2);
    assert.ok(getLocationName(bridge.x, bridge.z, 0.2).includes("Sant'Euplio"));
    assert.ok(getLocationName(bridge.x, bridge.z, 4.5).includes('Cavalcavia'));
    assert.ok(getLocationName(vasca.x, vasca.z).includes('Vasca dei Cigni'));
    assert.ok(getGroundHeight(collinaSud.x, collinaSud.z, 7.2) > 6.5);
    assert.ok(getGroundHeight(collinaNord.x, collinaNord.z, 8.0) > 7.2);
  });

  it('implements true 1:1 Viale XX Settembre -> Piazza Trento -> Corso Italia -> Piazza Verga -> Piazza Europa corridor', () => {
    const romaGeo = latLonToWorld(CATANIA_GEO_ANCHORS.roma.lat, CATANIA_GEO_ANCHORS.roma.lon);
    assert.ok(Math.hypot(CORSO_ORIGIN.x - romaGeo.x, CORSO_ORIGIN.z - romaGeo.z) < 0.05);
    // True Google Maps ENE angle in Pure Geographic North (gently North of East)
    assert.ok(CORSO_ANGLE_DEG >= -15 && CORSO_ANGLE_DEG <= 0, `True 1:1 ENE angle (${CORSO_ANGLE_DEG}°) must be gently north of east`);
    assert.ok(CORSO_METRICS.europaS >= 1980 && CORSO_METRICS.europaS <= 2250, `Piazza Roma -> Piazza Europa length (${CORSO_METRICS.europaS} m) must match 1:1 scale`);

    const pStart = corsoPoint(0, 0);
    const pTrento = corsoPoint(CORSO_PLAZAS.trento.sCenter, CORSO_PLAZAS.trento.uCenter);
    const pVerga = corsoPoint(CORSO_PLAZAS.verga.sCenter, CORSO_PLAZAS.verga.uCenter);
    const pEuropa = corsoPoint(CORSO_PLAZAS.europa.sCenter, CORSO_PLAZAS.europa.uCenter);

    // Strictly monotonic east (+x) progression in Pure Geographic North
    assert.ok(pStart.x < pTrento.x && pTrento.x < pVerga.x && pVerga.x < pEuropa.x);
    assert.ok(pStart.z > pEuropa.z);

    // Exact roundtrip projection between (s, u) and world (x, z)
    for (const [s, u] of [[120, -7.2], [599, 0], [885, -24], [1520, 8.5], [2084, 12]]) {
      const w = corsoPoint(s, u);
      const back = worldToCorso(w.x, w.z);
      assert.ok(Math.abs(back.s - s) < 1e-6 && Math.abs(back.u - u) < 1e-6);
    }

    // Corso Italia twin controviali proportions & drivable service lanes (between Trento 599 and Europa)
    for (const sampleS of [740, 1400, 1750]) {
      const mainPt = corsoPoint(sampleS, 0);
      const medPt = corsoPoint(sampleS, 7.4);
      const controNorth = corsoPoint(sampleS, -11.5);
      const controSouth = corsoPoint(sampleS, 11.5);
      const outerWalk = corsoPoint(sampleS, 15.8);
      assert.equal(isPointOnCorsoItaliaRoad(mainPt.x, mainPt.z), true);
      assert.equal(isPointOnCorsoItaliaRoad(medPt.x, medPt.z), false, 'Spartitraffico median must not be drivable road');
      assert.equal(isPointOnCorsoItaliaRoad(controNorth.x, controNorth.z), true, 'North controviale must be drivable');
      assert.equal(isPointOnCorsoItaliaRoad(controSouth.x, controSouth.z), true, 'South controviale must be drivable');
      assert.equal(isPointOnCorsoItaliaRoad(outerWalk.x, outerWalk.z), false, 'Outer sidewalk must not be drivable road');
    }

    assert.ok(CORSO_BUILDINGS.length >= 2, `Expected signature Piazza Verga landmarks, got ${CORSO_BUILDINGS.length}`);
    for (const b of CORSO_BUILDINGS) {
      const subs = orientedBuildingSubAABBs(b);
      assert.ok(subs.length >= 1 && subs[0].obb, 'Corso Italia building must export exact OBB collider');
    }

    // Elevations across the three focal plazas
    const sw = 0.55;
    const trentoRoadN = corsoPoint(CORSO_PLAZAS.trento.sCenter, CORSO_PLAZAS.trento.uCenter);
    const trentoGarden = corsoPoint(CORSO_PLAZAS.trento.sCenter, CORSO_PLAZAS.trento.uCenter + 17.0);
    const trentoRing = corsoPoint(CORSO_PLAZAS.trento.sCenter, CORSO_PLAZAS.trento.uCenter + 27.5);
    const vergaSquare = corsoPoint(CORSO_PLAZAS.verga.sCenter, CORSO_PLAZAS.verga.uCenter - 24.0);
    const europaTerrace = corsoPoint(CORSO_PLAZAS.europa.sCenter, CORSO_PLAZAS.europa.uCenter - 24.0);

    assert.ok(Math.abs((corsoItaliaGroundHeight(trentoRoadN.x, trentoRoadN.z, sw) ?? 0) - 0.066) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(trentoGarden.x, trentoGarden.z) - (PAVE_Y + 0.14)) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(trentoRing.x, trentoRing.z) - 0.066) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(vergaSquare.x, vergaSquare.z) - PAVE_Y) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(europaTerrace.x, europaTerrace.z) - PAVE_Y) < 1e-6);

    // Dynamic Italian toponymy
    assert.equal(getLocationName(trentoRing.x, trentoRing.z), 'Piazza Trento');
    assert.equal(getLocationName(vergaSquare.x, vergaSquare.z), 'Piazza Giovanni Verga');
    assert.ok(getLocationName(europaTerrace.x, europaTerrace.z).includes('Piazza Europa'));

    // Heavy-vehicle zoning: AMTS buses & cars allowed, freight trucks forbidden
    const byName = new Map(STREET_POLYLINES.map((p) => [p.name, p]));
    assert.equal(byName.get('Viale XX Settembre')?.roadClass, 'bus-corridor');
    assert.equal(byName.get('Corso Italia')?.roadClass, 'bus-corridor');
    assert.equal(routeAllowedForVehicle('bus', 'bus-corridor'), true);
    assert.equal(routeAllowedForVehicle('truck', 'bus-corridor'), false);
  });
});
