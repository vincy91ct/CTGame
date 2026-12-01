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
import { VILLA_BELLINI_LAYOUT } from '../src/world/sectors/villaBelliniLayout.ts';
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

  it('computes exact ground elevations across Piazza del Duomo, Amenano steps, La Pescheria, Via Garibaldi & Via Etnea', () => {
    const sw = 0.55;
    const dh = (lx: number, lz: number) => {
      const w = etneaLocalToWorld(lx, lz);
      return duomoEtneaGroundHeight(w.x, w.z, sw) ?? 0;
    };
    const gh = (lx: number, lz: number, refY?: number) => {
      const w = etneaLocalToWorld(lx, lz);
      return getGroundHeight(w.x, w.z, refY);
    };

    // Piazza del Duomo paving (including western wing)
    assert.ok(Math.abs(dh(0, -25) - PAVE_Y) < 1e-6);
    assert.ok(Math.abs(dh(-35, -25) - PAVE_Y) < 1e-6);
    // Amenano lava-stone steps descend smoothly from PAVE_Y (0.42) down to 0.08
    const stepMidY = dh(-16, 0);
    assert.ok(Math.abs(stepMidY - (PAVE_Y + 0.08) / 2) < 1e-6);
    // Sunken La Pescheria cobblestone market basin
    assert.ok(Math.abs(dh(-10.6, 8.5) - 0.08) < 1e-6);
    // Via Giuseppe Garibaldi historic entrance corridor
    assert.ok(Math.abs(dh(-30.0, 0) - 0.045) < 1e-6);
    // Cathedral sagrato steps/forecourt
    const cat = DUOMO_PLACEMENTS.cathedral;
    assert.ok(Math.abs(dh(cat.x - 2.5, cat.z) - (PAVE_Y + 0.72 * CATHEDRAL_SCALE)) < 1e-6);
    // La Floretta garden soil/lawn
    const fl = DUOMO_PLACEMENTS.floretta;
    assert.ok(Math.abs(dh(55.0, (fl.minZ + fl.maxZ) * 0.5) - (PAVE_Y + 0.16)) < 1e-6);
    // Via Vittorio Emanuele II carriageway
    assert.ok(Math.abs(dh(0, VE_STREET.z) - 0.045) < 1e-6);
    // Via Etnea basalt south of Piazza Università
    assert.ok(Math.abs(dh(0, -120) - 0.045) < 1e-6);
    // Piazza Università continuous limestone/basalt paving across Via Etnea axis
    assert.ok(CUSTOM_PAVED_DUOMO_BLOCKS.has('Piazza Università'));
    assert.ok(CUSTOM_PAVED_DUOMO_BLOCKS.has('Piazza Università (lato est)'));
    assert.ok(Math.abs(dh(0, PIAZZA_UNIVERSITA.cz) - PAVE_Y) < 1e-6);
    assert.ok(Math.abs(dh(-14, PIAZZA_UNIVERSITA.cz) - PAVE_Y) < 1e-6);
    assert.ok(Math.abs(dh(14, PIAZZA_UNIVERSITA.cz) - PAVE_Y) < 1e-6);
    // Via Etnea north of Piazza Università
    assert.ok(Math.abs(dh(0, PIAZZA_UNIVERSITA.z0 - 30) - 0.045) < 1e-6);
    // Via Garibaldi pedestrian promenade & Piazza del Duomo west extension
    assert.ok(Math.abs(dh(-56, -5.1) - PAVE_Y) < 1e-6);
    // Discesa di Porta Uzeda, Via Cardinale Dusmet, Giardino Pacini, Amenano bridge & Piazza Alcalà
    const rampMidY = dh(22.7, 2.625);
    assert.ok(Math.abs(rampMidY - (PAVE_Y + 0.045) / 2) < 1e-6);
    assert.ok(Math.abs(dh(22.7, 18.0) - 0.045) < 1e-6);
    assert.ok(Math.abs(dh(20.6, 30.0) - 0.1) < 1e-6);
    assert.ok(Math.abs(dh(9.1, 34.0) - 0.48) < 1e-6);
    assert.ok(Math.abs(dh(7.0, 34.0) - 0.1) < 1e-6);
    assert.ok(Math.abs(dh(18.0, 56.0) - 0.06) < 1e-6);
    // Courtyards of Palazzo degli Elefanti, Palazzo Università & Palazzo San Giuliano
    assert.ok(Math.abs(dh(DUOMO_PLACEMENTS.palazzoElefanti.x, DUOMO_PLACEMENTS.palazzoElefanti.z) - PAVE_Y) < 1e-6);
    assert.ok(Math.abs(dh(DUOMO_PLACEMENTS.palazzoUniversita.x, DUOMO_PLACEMENTS.palazzoUniversita.z) - PAVE_Y) < 1e-6);
    assert.ok(Math.abs(dh(DUOMO_PLACEMENTS.palazzoSanGiuliano.x, DUOMO_PLACEMENTS.palazzoSanGiuliano.z) - PAVE_Y) < 1e-6);

    // Piazza Stesicoro (1:1 local z = STESICORO_Z): sunken Catania Vecchia arena, stairs, Bellini Monument & Corso Sicilia
    const anf = STESICORO_LAYOUT.anfiteatro;
    const anfW = etneaLocalToWorld(-22.0, STESICORO_Z);
    assert.ok(Math.abs((stesicoroGroundHeight(anfW.x, anfW.z, sw) ?? 0) - anf.floorY) < 1e-6);
    assert.ok(Math.abs(gh(-22.0, STESICORO_Z) - anf.floorY) < 1e-6);
    const stairMidX = (anf.stair.minX + anf.stair.maxX) / 2;
    const stairMidZ = (anf.stair.minZ + anf.stair.maxZ) / 2;
    const stairW = etneaLocalToWorld(stairMidX, stairMidZ);
    const expectedStairMidY = (PAVE_Y + anf.floorY) / 2;
    assert.ok(Math.abs((stesicoroGroundHeight(stairW.x, stairW.z, sw) ?? 0) - expectedStairMidY) < 1e-6);
    assert.ok(gh(21.5 + 4.8, STESICORO_Z) > PAVE_Y);
    assert.ok(Math.abs(gh(21.5, STESICORO_Z) - (PAVE_Y + 7 * 0.16)) < 1e-6);
    assert.ok(Math.abs(gh(0, STESICORO_Z) - 0.18) < 1e-6);
    assert.ok(Math.abs(gh(60.0, STESICORO_Z) - 0.045) < 1e-6);
    assert.ok(Math.abs(gh(52.0, STESICORO_Z - 7.5) - sw) < 1e-6);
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
    const dl = (lx: number, lz: number) => {
      const w = etneaLocalToWorld(lx, lz);
      return duomoEtneaLocationName(w.x, w.z);
    };
    const gl = (lx: number, lz: number, refY?: number) => {
      const w = etneaLocalToWorld(lx, lz);
      return getLocationName(w.x, w.z, refY);
    };
    const gh = (lx: number, lz: number, refY?: number) => {
      const w = etneaLocalToWorld(lx, lz);
      return getGroundHeight(w.x, w.z, refY);
    };

    assert.equal(dl(-17.5, -19.5), 'Piazza del Duomo');
    assert.equal(dl(-10.8, 8.5), 'La Pescheria di Catania');
    assert.equal(dl(22.7, -3.6), 'Porta Uzeda');
    assert.equal(dl(22.7, 18.0), 'Via Cardinale Giuseppe Benedetto Dusmet');
    assert.equal(dl(20.6, 25.2), 'Archi della Marina · Giardino Pacini');
    assert.equal(dl(20.6, 36.0), 'Giardino Pacini');
    assert.equal(dl(18.0, 56.0), 'Piazza Alcalà (Piazza Paolo Borsellino)');
    assert.equal(dl(-55.0, -4.5), 'Via Giuseppe Garibaldi');
    assert.equal(dl(55.0, -52.0), 'Giardino della Cattedrale (La Floretta)');
    assert.equal(dl(0, VE_STREET.z), 'Via Vittorio Emanuele II');
    assert.equal(dl(0, -120.0), 'Via Etnea');
    assert.equal(dl(0, PIAZZA_UNIVERSITA.cz), 'Piazza Università');

    assert.equal(gl(25.0, SANGIULIANO_Z), 'Via Sangiuliano (Quattro Canti)');
    assert.equal(gl(-50.0, SANGIULIANO_Z), 'Salita di Via Antonino di Sangiuliano');

    // Salita di Via Sangiuliano 3D climb (within 1:1 Hero Corridor summit x = -96 m)
    const qCantiY = gh(-5.0, SANGIULIANO_Z);
    const midClimbY = gh(-50.0, SANGIULIANO_Z);
    const topClimbY = gh(-92.0, SANGIULIANO_Z);
    assert.ok(midClimbY > qCantiY + 1.5);
    assert.ok(topClimbY > midClimbY + 2.0);

    // Piazza Stesicoro & Corso Sicilia
    const anfW = etneaLocalToWorld(-22.0, STESICORO_Z);
    assert.equal(stesicoroLocationName(anfW.x, anfW.z), 'Anfiteatro Romano (Catania Vecchia)');
    assert.equal(gl(21.5, STESICORO_Z - 4.0), 'Monumento a Vincenzo Bellini · Piazza Stesicoro');
    assert.equal(gl(18.0, STESICORO_Z + 33.4), "McDonald's · Piazza Stesicoro");
    assert.equal(gl(32.8, STESICORO_Z + 12.0), 'Metro Stesicoro (FCE)');
    assert.equal(gl(50.0, STESICORO_Z - 19.25), "Fera 'o Luni · Piazza Carlo Alberto");
    assert.equal(gl(60.0, STESICORO_Z), 'Corso Sicilia');
    assert.equal(gl(0, STESICORO_Z), 'Piazza Stesicoro');

    // Villa Bellini two-level Via Sant'Euplio underpass + twin hills + Piazza Roma
    const vbZ = VILLA_BELLINI_LAYOUT.cz;
    const prZ = CATANIA_Z.piazzaRomaCenter;
    assert.ok(Math.abs(gh(-18.5, vbZ) - 0.045) < 1e-6);
    assert.ok(Math.abs(gh(-18.5, vbZ, 0.045) - 0.045) < 1e-6);
    assert.ok(Math.abs(gh(-18.5, vbZ, 5.2) - 5.35) < 1e-6);
    assert.equal(gl(-18.5, vbZ, 0.045), "Sottopasso Via Sant'Euplio · Villa Bellini");
    assert.equal(gl(-18.5, vbZ, 5.35), 'Cavalcavia Monumentale · Giardino Bellini');
    assert.equal(gl(-29.5, vbZ), 'Vasca dei Cigni · Giardino Bellini');

    const stairBotY = gh(-6.2, vbZ);
    const stairMidY = gh(-10.35, vbZ);
    const stairTopY = gh(-14.5, vbZ, 5.0);
    assert.ok(stairMidY > stairBotY + 1.5 && stairTopY > stairMidY + 1.5);

    const collinaSudY = gh(-48.5, vbZ + 22.5, 6.0);
    const collinaNordY = gh(-48.5, vbZ - 22.5, 6.0);
    assert.ok(collinaSudY > 7.5);
    assert.ok(collinaNordY > 6.8);
    assert.equal(gl(-48.5, vbZ + 22.5, 6.0), 'Chiosco della Musica · Collina Sud (Villa Bellini)');
    assert.equal(gl(-48.5, vbZ - 22.5, 6.0), 'Collina del Salvatore · Belvedere Nord (Villa Bellini)');
    assert.equal(gl(-38.8, vbZ, 6.0), 'Orologio Floreale · Giardino Bellini');
    assert.equal(gl(-63.5, vbZ, 6.0), 'Viale degli Uomini Illustri · Giardino Bellini');

    const northGateTopY = gh(-37.5, vbZ - 26.0, 5.35);
    const northGateMidY = gh(-37.5, vbZ - 33.5, 3.0);
    const northGateBotY = gh(-37.5, vbZ - 41.8, 0.55);
    assert.ok(northGateTopY > northGateMidY + 1.5 && northGateMidY > northGateBotY + 1.5);
    assert.equal(gl(-37.5, vbZ - 34.0, 3.0), 'Ingresso Piazza Roma · Giardino Bellini');
    assert.equal(gl(-31.5, prZ), 'Piazza Roma · Ingresso Nord Villa Bellini');
    assert.ok(Math.abs(gh(-20.0, prZ) - PAVE_Y) < 1e-6);

    // Northern Catania (Via Etnea -> Borgo -> Circonvallazione)
    assert.ok(gl(0, -1600.0).includes('Via Etnea'));
    assert.ok(gl(0, CATANIA_Z.piazzaCavourBorgo).includes('Via Etnea') || gl(0, CATANIA_Z.piazzaCavourBorgo).includes('Piazza Cavour'));
    assert.ok(gl(0, CATANIA_Z.circonvallazione).includes('Circonvallazione') || gl(0, CATANIA_Z.circonvallazione).includes('Via Etnea'));
  });

  it('implements true 1:1 Viale XX Settembre -> Piazza Trento -> Corso Italia -> Piazza Verga -> Piazza Europa corridor', () => {
    const romaW = etneaLocalToWorld(0, CATANIA_Z.vialeReginaMargherita);
    assert.ok(Math.hypot(CORSO_ORIGIN.x - romaW.x, CORSO_ORIGIN.z - romaW.z) < 0.05);
    // True Google Maps ENE angle in Pure Geographic North (~ -4.65°, gently North of East)
    assert.ok(CORSO_ANGLE_DEG >= -10 && CORSO_ANGLE_DEG <= 0, `True 1:1 ENE angle (${CORSO_ANGLE_DEG}°) must be gently north of east`);
    assert.ok(CORSO_METRICS.europaS >= 1980 && CORSO_METRICS.europaS <= 2200, `Piazza Roma -> Piazza Europa length (${CORSO_METRICS.europaS} m) must match 1:1 scale`);

    const pStart = corsoPoint(0, 0);
    const pTrento = corsoPoint(CORSO_PLAZAS.trento.sCenter, 0);
    const pVerga = corsoPoint(CORSO_PLAZAS.verga.sCenter, 0);
    const pEuropa = corsoPoint(CORSO_PLAZAS.europa.sCenter, 0);

    // Strictly monotonic east (+x) and gently north (-z) progression in Pure Geographic North
    assert.ok(pStart.x < pTrento.x && pTrento.x < pVerga.x && pVerga.x < pEuropa.x);
    assert.ok(pStart.z > pTrento.z && pTrento.z > pVerga.z && pVerga.z > pEuropa.z);

    // Exact roundtrip projection between (s, u) and world (x, z)
    for (const [s, u] of [[120, -7.2], [670, 0], [1075, -24], [1520, 8.5], [2084, 12]]) {
      const w = corsoPoint(s, u);
      const back = worldToCorso(w.x, w.z);
      assert.ok(Math.abs(back.s - s) < 1e-6 && Math.abs(back.u - u) < 1e-6);
    }

    // Continuous boulevard tree rows & generic palazzi clearance
    assert.ok(CORSO_TREES.length >= 100, `Expected >= 100 corridor & plaza trees, got ${CORSO_TREES.length}`);
    const boulevardTrees = CORSO_TREES.filter((t) => t.kind === 'boulevard');
    assert.ok(boulevardTrees.length >= 70, `Expected >= 70 roadside boulevard trees, got ${boulevardTrees.length}`);
    for (const t of boulevardTrees) {
      const halfR = corsoRoadHalfWidthAt(t.s);
      const outerSW = corsoSidewalkOuterAt(t.s);
      assert.ok(Math.abs(t.u) >= halfR + 1.5, `Boulevard tree at s=${t.s} too close to carriageway (|u|=${Math.abs(t.u)})`);
      assert.ok(Math.abs(t.u) <= outerSW - 1.0, `Boulevard tree at s=${t.s} extends past sidewalk (|u|=${Math.abs(t.u)})`);
      assert.equal(isPointOnCorsoItaliaRoad(t.x, t.z), false, `Tree at s=${t.s} must never sit on drivable road`);
    }

    // Corso Italia twin controviali proportions & drivable service lanes (between Trento 670 and Europa 2084)
    for (const sampleS of [820, 940, 1400, 1750]) {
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

    assert.ok(CORSO_BUILDINGS.length >= 60, `Expected >= 60 generic boulevard palazzi, got ${CORSO_BUILDINGS.length}`);
    for (const b of CORSO_BUILDINGS) {
      const outerSW = corsoSidewalkOuterAt(b.s);
      const innerEdge = Math.abs(b.u) - b.depU * 0.5;
      assert.ok(innerEdge > outerSW, `Building at s=${b.s} intrudes onto sidewalk (innerEdge=${innerEdge}, outerSW=${outerSW})`);
      const subs = orientedBuildingSubAABBs(b);
      assert.ok(subs.length >= 1 && subs[0].obb, 'Corso Italia building must export exact OBB collider');
    }

    // Elevations across carriageways, raised sidewalks, three plazas, and Lungomare
    const sw = 0.55;
    const xxRoad = corsoPoint(240, 0);
    const xxWalk = corsoPoint(240, 7.0);
    const trentoRoadN = corsoPoint(CORSO_PLAZAS.trento.sCenter, 0);
    const trentoGarden = corsoPoint(CORSO_PLAZAS.trento.sCenter, 17.0);
    const trentoRing = corsoPoint(CORSO_PLAZAS.trento.sCenter, 27.5);
    const ciRoad = corsoPoint(1500, 0);
    const ciMedian = corsoPoint(1500, -7.4);
    const ciControviale = corsoPoint(1500, -11.5);
    const ciWalk = corsoPoint(1500, -15.8);
    const vergaSquare = corsoPoint(CORSO_PLAZAS.verga.sCenter, -24.0);
    const europaTerrace = corsoPoint(CORSO_PLAZAS.europa.sCenter, -24.0);
    const europaCoast = corsoPoint(CORSO_PLAZAS.europa.sCenter + 46.0, 0);

    assert.ok(Math.abs((corsoItaliaGroundHeight(xxRoad.x, xxRoad.z, sw) ?? 0) - 0.066) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(xxRoad.x, xxRoad.z) - 0.066) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(xxWalk.x, xxWalk.z) - sw) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(trentoRoadN.x, trentoRoadN.z) - 0.066) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(trentoGarden.x, trentoGarden.z) - (PAVE_Y + 0.14)) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(trentoRing.x, trentoRing.z) - 0.066) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(ciRoad.x, ciRoad.z) - 0.066) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(ciMedian.x, ciMedian.z) - sw) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(ciControviale.x, ciControviale.z) - 0.066) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(ciWalk.x, ciWalk.z) - sw) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(vergaSquare.x, vergaSquare.z) - PAVE_Y) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(europaTerrace.x, europaTerrace.z) - PAVE_Y) < 1e-6);
    assert.ok(Math.abs(getGroundHeight(europaCoast.x, europaCoast.z) - 0.058) < 1e-6);

    // Dynamic Italian toponymy
    assert.equal(getLocationName(xxRoad.x, xxRoad.z), 'Viale XX Settembre');
    assert.equal(getLocationName(trentoRing.x, trentoRing.z), 'Piazza Trento');
    assert.equal(getLocationName(ciRoad.x, ciRoad.z), 'Corso Italia');
    assert.equal(getLocationName(vergaSquare.x, vergaSquare.z), 'Piazza Giovanni Verga');
    assert.ok(getLocationName(europaTerrace.x, europaTerrace.z).includes('Piazza Europa'));
    assert.ok(getLocationName(europaCoast.x, europaCoast.z).includes('Piazza Europa'));

    // Heavy-vehicle zoning: AMTS buses & cars allowed, freight trucks forbidden
    const byName = new Map(STREET_POLYLINES.map((p) => [p.name, p]));
    assert.equal(byName.get('Viale XX Settembre')?.roadClass, 'bus-corridor');
    assert.equal(byName.get('Corso Italia')?.roadClass, 'bus-corridor');
    assert.equal(routeAllowedForVehicle('bus', 'bus-corridor'), true);
    assert.equal(routeAllowedForVehicle('truck', 'bus-corridor'), false);
  });
});
