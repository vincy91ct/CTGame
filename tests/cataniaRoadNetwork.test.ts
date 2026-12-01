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

    // Crescent geometry spans South (Castello Ursino) -> West (Fortino) -> North (Antico Corso) at 1:1 scale
    const xs = pleb.points.map((p) => p[0]);
    const zs = pleb.points.map((p) => p[1]);
    assert.ok(Math.min(...xs) < -900, 'Via Plebiscito must curve far west past Fortino (~1:1 scale)');
    assert.ok(Math.max(...zs) > 450 && Math.min(...zs) < -550, 'Via Plebiscito must span South Ursino to North Antico Corso (~1:1 scale)');

    // Ground height & toponymy along sampled Via Plebiscito waypoints (South, West Fortino, North Antico Corso)
    const sampleIndices = [2, Math.floor(pleb.points.length * 0.5), pleb.points.length - 3];
    for (const idx of sampleIndices) {
      const [px, pz] = pleb.points[idx];
      assert.equal(isPointInPlebiscitoRoad(px, pz), true);
      assert.equal(isPointOnPolylineRoad(px, pz), true);
      assert.ok(Math.abs((plebiscitoGroundHeight(px, pz, 0.55) ?? 0) - 0.066) < 1e-6);
      assert.ok(plebiscitoLocationName(px, pz));
    }

    // Off-road Piazza del Duomo must return null so Hero Zones are never overwritten
    assert.equal(plebiscitoGroundHeight(0, 0, 0.55), null);
    assert.equal(plebiscitoLocationName(0, 0), null);
  });

  it('gives Corso Italia authentic twin controviali, twin spartitraffico medians, and 35.2 m total width', () => {
    const sXX = 220; // Viale XX Settembre (before Piazza Trento at s=670)
    const sTrentoVerga = 860; // Corso Italia between Piazza Trento (670) and Piazza Verga (1075)
    const sVergaEuropa = 1520; // Corso Italia between Piazza Verga (1075) and Piazza Europa (2084)

    assert.equal(hasControvialiAt(sXX), false);
    assert.equal(hasControvialiAt(sTrentoVerga), true);
    assert.equal(hasControvialiAt(sVergaEuropa), true);

    const cs = corsoCrossSectionAt(sVergaEuropa);
    assert.equal(cs.hasControviali, true);
    assert.equal(cs.halfMain * 2, CORSO_METRICS.corsoItaliaRoadW);
    assert.equal(cs.medianOuter - cs.medianInner, CORSO_METRICS.corsoItaliaMedianW);
    assert.equal(cs.controvialeOuter - cs.controvialeInner, CORSO_METRICS.corsoItaliaControvialeW);
    assert.equal(cs.sidewalkOuter * 2, 35.2);

    const pMain = corsoPoint(sVergaEuropa, 0);
    const pMed = corsoPoint(sVergaEuropa, 7.4);
    const pControN = corsoPoint(sVergaEuropa, -11.5);
    const pControS = corsoPoint(sVergaEuropa, 11.5);
    const pWalk = corsoPoint(sVergaEuropa, 15.8);

    assert.equal(isPointOnCorsoItaliaRoad(pMain.x, pMain.z), true);
    assert.equal(isPointOnCorsoItaliaRoad(pMed.x, pMed.z), false);
    assert.equal(isPointOnCorsoItaliaRoad(pControN.x, pControN.z), true);
    assert.equal(isPointOnCorsoItaliaRoad(pControS.x, pControS.z), true);
    assert.equal(isPointOnCorsoItaliaRoad(pWalk.x, pWalk.z), false);
  });

  it('resolves ground height, road membership, and toponymy across all 5 districts in City.ts', () => {
    // Porto Sud (Via Dusmet Est / Porto & Faro Biscari)
    const portoPoly = PORTO_SUD_POLYLINES.find((p) => p.name.includes('Porto'));
    assert.ok(portoPoly, 'Missing Porto polyline');
    const [pX, pZ] = portoPoly.points[Math.floor(portoPoly.points.length / 2)];
    assert.equal(isPointInPortoSudRoad(pX, pZ), true);
    assert.ok(portoSudGroundHeight(pX, pZ, 0.55) !== null);
    assert.ok((portoSudLocationName(pX, pZ) ?? '').includes('Porto'));

    const faroJunc = PORTO_SUD_JUNCTIONS.find((j) => j.name.includes('Faro Biscari'));
    assert.ok(faroJunc, 'Missing Faro Biscari junction');
    assert.ok(getLocationName(faroJunc.x, faroJunc.z).includes('Faro Biscari'));

    // Ovest / Nesima (Piazza Eroi d'Ungheria)
    const eroiJunc = OVEST_NESIMA_JUNCTIONS.find((j) => j.name.includes('Eroi'));
    assert.ok(eroiJunc, 'Missing Piazza Eroi junction');
    const eroiRingX = eroiJunc.x + (eroiJunc.kind === 'roundabout' ? (eroiJunc.radius ?? 8) * 0.85 : 0);
    assert.equal(isPointInOvestNesimaRoad(eroiRingX, eroiJunc.z), true);
    assert.ok(ovestNesimaGroundHeight(eroiRingX, eroiJunc.z, 0.55) !== null);
    assert.ok((ovestNesimaLocationName(eroiRingX, eroiJunc.z) ?? '').includes('Eroi'));

    // Borgo Nord (Via Caronda & Tondo Gioeni)
    const carondaPoly = BORGO_NORD_POLYLINES.find((p) => p.name === 'Via Caronda');
    assert.ok(carondaPoly, 'Missing Via Caronda polyline');
    const [cX, cZ] = carondaPoly.points[Math.floor(carondaPoly.points.length / 2)];
    assert.equal(isPointInBorgoNordRoad(cX, cZ), true);
    assert.ok(borgoNordGroundHeight(cX, cZ, 0.55) !== null);
    assert.equal(borgoNordLocationName(cX, cZ), 'Via Caronda');

    const tondoJunc = BORGO_NORD_JUNCTIONS.find((j) => j.name.includes('Tondo Gioeni'));
    assert.ok(tondoJunc, 'Missing Tondo Gioeni junction');
    assert.ok(
      getLocationName(tondoJunc.x, tondoJunc.z).includes('Tondo Gioeni') ||
        getLocationName(tondoJunc.x, tondoJunc.z).includes('Circonvallazione'),
    );

    // Est / Picanello (Piazza Galatea roundabout ring + island)
    const galateaJunc = EST_PICANELLO_JUNCTIONS.find((j) => j.name.includes('Galatea'));
    assert.ok(galateaJunc, 'Missing Piazza Galatea junction');
    assert.equal(isPointInEstPicanelloRoad(galateaJunc.x, galateaJunc.z), false); // central roundabout island
    assert.ok(Math.abs((estPicanelloGroundHeight(galateaJunc.x, galateaJunc.z, 0.55) ?? 0) - 0.26) < 1e-6);
    assert.equal(isPointInEstPicanelloRoad(galateaJunc.x + 8.0, galateaJunc.z), true); // drivable roundabout ring
    assert.ok(estPicanelloGroundHeight(galateaJunc.x + 8.0, galateaJunc.z, 0.55) !== null);
    assert.ok((estPicanelloLocationName(galateaJunc.x + 8.0, galateaJunc.z) ?? '').includes('Galatea'));
    assert.ok(Math.abs(getGroundHeight(galateaJunc.x + 8.0, galateaJunc.z) - 0.0665) < 0.05);

    // Off-road Piazza del Duomo open paving returns null from all 5 district & polyline resolvers
    assert.equal(portoSudGroundHeight(-25, -25, 0.55), null);
    assert.equal(ovestNesimaGroundHeight(-25, -25, 0.55), null);
    assert.equal(borgoNordGroundHeight(-25, -25, 0.55), null);
    assert.equal(estPicanelloGroundHeight(-25, -25, 0.55), null);
    assert.equal(polylineLocationName(-25, -25), null);
  });
});
