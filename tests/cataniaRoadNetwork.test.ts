import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { STREET_POLYLINES, isPointOnPolylineRoad, polylineLocationName } from '../src/world/streetPolylines';
import {
  CORSO_METRICS,
  corsoCrossSectionAt,
  corsoPoint,
  hasControvialiAt,
  isPointOnCorsoItaliaRoad,
} from '../src/world/corsoItaliaLayout';
import {
  PLEBISCITO_BOUNDS,
  PLEBISCITO_JUNCTIONS,
  PLEBISCITO_POLYLINES,
  isPointInPlebiscitoRoad,
  plebiscitoGroundHeight,
  plebiscitoLocationName,
} from '../src/world/plebiscito/plebiscitoLayout';
import {
  PORTO_SUD_BOUNDS,
  PORTO_SUD_JUNCTIONS,
  PORTO_SUD_POLYLINES,
  isPointInPortoSudRoad,
  portoSudGroundHeight,
  portoSudLocationName,
} from '../src/world/portoSud/portoSudLayout';
import {
  OVEST_NESIMA_BOUNDS,
  OVEST_NESIMA_JUNCTIONS,
  OVEST_NESIMA_POLYLINES,
  isPointInOvestNesimaRoad,
  ovestNesimaGroundHeight,
  ovestNesimaLocationName,
} from '../src/world/ovestNesima/ovestNesimaLayout';
import {
  BORGO_NORD_BOUNDS,
  BORGO_NORD_JUNCTIONS,
  BORGO_NORD_POLYLINES,
  isPointInBorgoNordRoad,
  borgoNordGroundHeight,
  borgoNordLocationName,
} from '../src/world/borgoNord/borgoNordLayout';
import {
  EST_PICANELLO_BOUNDS,
  EST_PICANELLO_JUNCTIONS,
  EST_PICANELLO_POLYLINES,
  isPointInEstPicanelloRoad,
  estPicanelloGroundHeight,
  estPicanelloLocationName,
} from '../src/world/estPicanello/estPicanelloLayout';
import { getGroundHeight, getLocationName } from '../src/world/City';

describe('Full Catania Stradario & Modular Road Network', () => {
  it('mounts all 5 georeferenced district modules into STREET_POLYLINES with valid coordinates', () => {
    const modules = [
      { name: 'plebiscito', polys: PLEBISCITO_POLYLINES, junctions: PLEBISCITO_JUNCTIONS, bounds: PLEBISCITO_BOUNDS },
      { name: 'portoSud', polys: PORTO_SUD_POLYLINES, junctions: PORTO_SUD_JUNCTIONS, bounds: PORTO_SUD_BOUNDS },
      { name: 'ovestNesima', polys: OVEST_NESIMA_POLYLINES, junctions: OVEST_NESIMA_JUNCTIONS, bounds: OVEST_NESIMA_BOUNDS },
      { name: 'borgoNord', polys: BORGO_NORD_POLYLINES, junctions: BORGO_NORD_JUNCTIONS, bounds: BORGO_NORD_BOUNDS },
      { name: 'estPicanello', polys: EST_PICANELLO_POLYLINES, junctions: EST_PICANELLO_JUNCTIONS, bounds: EST_PICANELLO_BOUNDS },
    ];

    let totalPolys = 0;
    for (const m of modules) {
      assert.ok(m.polys.length >= 10, `${m.name} must export >= 10 polylines`);
      assert.ok(m.junctions.length >= 5, `${m.name} must export >= 5 junctions`);
      totalPolys += m.polys.length;

      for (const poly of m.polys) {
        assert.ok(poly.points.length >= 2, `${poly.name} must have >= 2 waypoints`);
        assert.ok(poly.width > 3.5 && poly.width <= 15, `${poly.name} width out of range: ${poly.width}`);
        assert.equal(poly.customRender, true, `${poly.name} must be customRender: true`);
        for (const [x, z] of poly.points) {
          assert.ok(Number.isFinite(x) && Number.isFinite(z), `${poly.name} has non-finite point`);
          assert.ok(
            x >= m.bounds.minX - 10 && x <= m.bounds.maxX + 10 && z >= m.bounds.minZ - 10 && z <= m.bounds.maxZ + 10,
            `${poly.name} point [${x}, ${z}] outside ${m.name} bounds`,
          );
        }
      }
    }

    assert.ok(totalPolys >= 85, `Expected >= 85 modular polylines, got ${totalPolys}`);
    assert.ok(STREET_POLYLINES.length >= totalPolys, 'STREET_POLYLINES must include all module polylines');
  });

  it('models Via Plebiscito with >= 35 irregular curved waypoints, variable segmentWidths, and historic basalt network', () => {
    const pleb = PLEBISCITO_POLYLINES.find((p) => p.id === 'plebiscito_via_plebiscito');
    assert.ok(pleb, 'Missing plebiscito_via_plebiscito');
    assert.ok(pleb.points.length >= 40, `Expected >= 40 Via Plebiscito waypoints, got ${pleb.points.length}`);
    assert.ok(pleb.segmentWidths, 'Via Plebiscito must define per-segment segmentWidths');
    assert.equal(pleb.segmentWidths.length, pleb.points.length - 1);

    const minW = Math.min(...pleb.segmentWidths);
    const maxW = Math.max(...pleb.segmentWidths);
    assert.ok(minW <= 6.0 && maxW >= 8.2, `Expected variable historic widths (min=${minW}, max=${maxW})`);

    // Crescent geometry spans South (Castello Ursino) -> West (Fortino) -> North (Antico Corso)
    const xs = pleb.points.map((p) => p[0]);
    const zs = pleb.points.map((p) => p[1]);
    assert.ok(Math.min(...xs) < -420, 'Via Plebiscito must curve far west past Fortino');
    assert.ok(Math.max(...zs) > 80 && Math.min(...zs) < -390, 'Via Plebiscito must span South Ursino to North Antico Corso');

    // Ground height & toponymy at Castello Ursino bend, Palestro, and Antico Corso
    for (const [px, pz] of [[-126.4, 93.8], [-409.6, -73.1], [-228.4, -400.6]]) {
      assert.equal(isPointInPlebiscitoRoad(px, pz), true);
      assert.equal(isPointOnPolylineRoad(px, pz), true);
      assert.ok(Math.abs((plebiscitoGroundHeight(px, pz, 0.55) ?? 0) - 0.066) < 1e-6);
      assert.ok(plebiscitoLocationName(px, pz));
    }

    // Off-road Piazza del Duomo must return null so Hero Zones are never overwritten
    assert.equal(plebiscitoGroundHeight(-7, -31.125, 0.55), null);
    assert.equal(plebiscitoLocationName(-7, -31.125), null);
  });

  it('gives Corso Italia authentic twin controviali, twin spartitraffico medians, and 35.2 m total width', () => {
    assert.equal(hasControvialiAt(120), false); // Viale XX Settembre
    assert.equal(hasControvialiAt(320), true);  // Corso Italia Trento -> Verga
    assert.equal(hasControvialiAt(600), true);  // Corso Italia Verga -> Europa

    const cs = corsoCrossSectionAt(600);
    assert.equal(cs.hasControviali, true);
    assert.equal(cs.halfMain * 2, CORSO_METRICS.corsoItaliaRoadW);
    assert.equal(cs.medianOuter - cs.medianInner, CORSO_METRICS.corsoItaliaMedianW);
    assert.equal(cs.controvialeOuter - cs.controvialeInner, CORSO_METRICS.corsoItaliaControvialeW);
    assert.equal(cs.sidewalkOuter * 2, 35.2);

    const pMain = corsoPoint(600, 0);
    const pMed = corsoPoint(600, 7.4);
    const pControN = corsoPoint(600, -11.5);
    const pControS = corsoPoint(600, 11.5);
    const pWalk = corsoPoint(600, 15.8);

    assert.equal(isPointOnCorsoItaliaRoad(pMain.x, pMain.z), true);
    assert.equal(isPointOnCorsoItaliaRoad(pMed.x, pMed.z), false);
    assert.equal(isPointOnCorsoItaliaRoad(pControN.x, pControN.z), true);
    assert.equal(isPointOnCorsoItaliaRoad(pControS.x, pControS.z), true);
    assert.equal(isPointOnCorsoItaliaRoad(pWalk.x, pWalk.z), false);
  });

  it('resolves ground height, road membership, and toponymy across all 5 districts in City.ts', () => {
    // Porto Sud (Faro Biscari roundabout & Viale Kennedy)
    assert.equal(isPointInPortoSudRoad(185, 52), true);
    assert.ok(portoSudGroundHeight(185, 52, 0.55) !== null);
    assert.ok((portoSudLocationName(185, 52) ?? '').includes('Porto'));
    assert.ok(getLocationName(-159.9, 655.1).includes('Faro Biscari'));

    // Ovest / Nesima (Piazza Eroi d'Ungheria & Corso Indipendenza)
    assert.equal(isPointInOvestNesimaRoad(-1295, -652), true);
    assert.ok(ovestNesimaGroundHeight(-1295, -652, 0.55) !== null);
    assert.ok((ovestNesimaLocationName(-1295, -652) ?? '').includes('Eroi'));

    // Borgo Nord (Tondo Gioeni & Via Caronda)
    assert.equal(isPointInBorgoNordRoad(50.5, -820), true);
    assert.ok(borgoNordGroundHeight(50.5, -820, 0.55) !== null);
    assert.equal(borgoNordLocationName(50.5, -820), 'Via Caronda');
    assert.ok(getLocationName(0, -1245).includes('Tondo Gioeni') || getLocationName(0, -1245).includes('Circonvallazione'));

    // Est / Picanello (Piazza Giovanni XXIII Stazione & Piazza Galatea roundabout ring + island)
    assert.equal(isPointInEstPicanelloRoad(744.4, -485.7), false); // central roundabout island
    assert.ok(Math.abs((estPicanelloGroundHeight(744.4, -485.7, 0.55) ?? 0) - 0.26) < 1e-6);
    assert.equal(isPointInEstPicanelloRoad(744.4 + 8.0, -485.7), true); // drivable roundabout ring
    assert.ok(estPicanelloGroundHeight(744.4 + 8.0, -485.7, 0.55) !== null);
    assert.ok((estPicanelloLocationName(744.4 + 8.0, -485.7) ?? '').includes('Galatea'));
    assert.ok(Math.abs(getGroundHeight(744.4 + 8.0, -485.7) - 0.0665) < 0.05);

    // Off-road far field returns null from all 5 district resolvers
    assert.equal(portoSudGroundHeight(0, -31.125, 0.55), null);
    assert.equal(ovestNesimaGroundHeight(0, -31.125, 0.55), null);
    assert.equal(borgoNordGroundHeight(0, -31.125, 0.55), null);
    assert.equal(estPicanelloGroundHeight(0, -31.125, 0.55), null);
    assert.equal(polylineLocationName(0, -31.125), null);
  });
});
