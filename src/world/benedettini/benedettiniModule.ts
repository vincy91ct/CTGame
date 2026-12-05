import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import {
  BENEDETTINI_METRICS,
  FICUS_GROVES,
  PALAZZO_INGRASSIA_ORIGIN,
  SCAVI_ROMANI_SUD_RECT,
} from './benedettiniLayout';
import { getBenedettiniMats, type BenedettiniMats } from './benedettiniMaterials';
import { buildSanNicoloChurch } from './sanNicoloChurchBuilder';
import {
  addBaroqueWindow,
  addCitrusTree,
  addDatePalm,
  addJacarandaTree,
  addStoneBench,
  buildBenedettiniMonastery,
} from './benedettiniInteriorsBuilder';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

/* ═══════════════════════════════════════════════════════════════════════════
 * PIAZZA DANTE ALIGHIERI, CHIESA DI SAN NICOLÒ L'ARENA, MONASTERO DEI
 * BENEDETTINI (1:1 WALKABLE INTERIORS) & PALAZZO INGRASSIA
 *
 * Mounted directly in 1:1 Pure Geographic North Catania world coordinates
 * (root at origin 0,0,0, yaw = 0) so every façade, curved Esedra wing,
 * cloister, dome, garden, and street lines up to the meter with OSM Catania.
 * ═══════════════════════════════════════════════════════════════════════════ */

let geoCache: Map<string, THREE.BufferGeometry> | null = null;

function cachedGeo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  if (!geoCache) return make();
  let geo = geoCache.get(key) as T | undefined;
  if (!geo) {
    geo = make();
    geoCache.set(key, geo);
  }
  return geo;
}

const boxGeo = (w: number, h: number, d: number) =>
  cachedGeo(`m:box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
const cylGeo = (rt: number, rb: number, h: number, seg: number) =>
  cachedGeo(`m:cyl:${rt}:${rb}:${h}:${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
const sphereGeo = (r: number, ws: number, hs: number) =>
  cachedGeo(`m:sph:${r}:${ws}:${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
const dodecaGeo = (r: number, detail = 1) =>
  cachedGeo(`m:dod:${r}:${detail}`, () => new THREE.DodecahedronGeometry(r, detail));
const torusGeo = (r: number, tube: number, rs: number, ts: number, arc: number) =>
  cachedGeo(`m:tor:${r}:${tube}:${rs}:${ts}:${arc}`, () => new THREE.TorusGeometry(r, tube, rs, ts, arc));

function mk(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  cs = true,
  rs = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cs;
  m.receiveShadow = rs;
  return m;
}

function addBox(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  cs = true,
): THREE.Mesh {
  const m = mk(boxGeo(w, h, d), mat, x, y + h * 0.5, z, cs, true);
  parent.add(m);
  return m;
}

function addCyl(
  parent: THREE.Object3D,
  mat: THREE.Material,
  rt: number,
  rb: number,
  h: number,
  x: number,
  y: number,
  z: number,
  seg = 12,
  cs = true,
): THREE.Mesh {
  const m = mk(cylGeo(rt, rb, h, seg), mat, x, y + h * 0.5, z, cs, true);
  parent.add(m);
  return m;
}

function pushWorldAABB(colliders: AABB[], cx: number, cz: number, w: number, d: number): void {
  colliders.push({
    minX: cx - w * 0.5,
    maxX: cx + w * 0.5,
    minZ: cz - d * 0.5,
    maxZ: cz + d * 0.5,
  });
}

function addCataniaLamp(parent: THREE.Object3D, M: BenedettiniMats, x: number, y: number, z: number, height = 4.4): void {
  addCyl(parent, M.basaltStone, 0.22, 0.28, 0.26, x, y, z, 8, false);
  addCyl(parent, M.wroughtIron, 0.10, 0.17, 0.72, x, y + 0.26, z, 8, false);
  addCyl(parent, M.wroughtIron, 0.05, 0.08, height - 0.98, x, y + 0.98, z, 8, false);
  // Decorative wrought-iron lantern collar & warm opal globe
  addCyl(parent, M.wroughtIron, 0.22, 0.10, 0.14, x, y + height - 0.04, z, 8, false);
  parent.add(mk(sphereGeo(0.24, 10, 8), M.lampGlobe, x, y + height + 0.24, z, false, false));
  addCyl(parent, M.wroughtIron, 0.03, 0.18, 0.16, x, y + height + 0.44, z, 8, false);
}

/** Composite monumental Ficus macrophylla grove (buttressed multi-trunk + wide layered canopies!). */
function addGiantFicusGrove(
  parent: THREE.Object3D,
  M: BenedettiniMats,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  baseY: number,
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): void {
  const w = maxX - minX;
  const d = maxZ - minZ;
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  // Non-overlapping stone retaining curb + raised shade lawn bed
  addBox(parent, M.limestoneTrim, w, 0.34, d, cx, baseY, cz, false);
  addBox(parent, M.lawnGrass, w - 0.9, 0.12, d - 0.9, cx, baseY + 0.34, cz, false);

  const countZ = Math.max(2, Math.round(d / 10.5));
  const collector = getActiveCityNatureCollector();
  if (collector) {
    for (let i = 0; i < countZ; i++) {
      const tz = minZ + 5.2 + (i / Math.max(1, countZ - 1)) * Math.max(1, d - 10.4);
      const tx = cx + (i % 2 === 0 ? -1.4 : 1.4);
      collector.addTreeByHeight('twisted', tx, baseY + 0.44, tz, 11.4 + (i % 2) * 1.2, i * 1.45, i + tx * 0.1, 0xcfe8c4);
      collector.add({ key: 'fern', x: tx + 1.5, y: baseY + 0.44, z: tz + 1.1, yaw: i * 1.1, scale: 1.05 });
      collector.add({ key: i % 2 === 0 ? 'bush_flowers' : 'bush', x: tx - 1.4, y: baseY + 0.44, z: tz - 1.2, yaw: i * 1.9, scale: 0.95 });
      circles.push({ x: tx, z: tz, r: 1.25 });
    }
    return;
  }

  const puffGeo = dodecaGeo(1.0, 1);
  for (let i = 0; i < countZ; i++) {
    const tz = minZ + 5.2 + (i / Math.max(1, countZ - 1)) * Math.max(1, d - 10.4);
    const tx = cx + (i % 2 === 0 ? -1.4 : 1.4);
    // Buttressed tropical Ficus macrophylla trunk + 4 flared aerial root buttresses
    addCyl(parent, M.bark, 0.55, 1.05, 4.4, tx, baseY + 0.44, tz, 9, !isSoftwareGl);
    for (let b = 0; b < 4; b++) {
      const ba = (b / 4) * Math.PI * 2 + i * 0.45;
      const rootFin = mk(boxGeo(0.28, 1.85, 1.25), M.bark, tx + Math.cos(ba) * 0.85, baseY + 1.28, tz + Math.sin(ba) * 0.85, false, true);
      rootFin.rotation.y = -ba + Math.PI / 2;
      parent.add(rootFin);
    }
    for (const [ox, oy, oz, sx, sy, sz, mat] of [
      [0, 7.2, 0, 6.2, 3.2, 6.0, M.foliageDeep],
      [3.2, 7.8, 2.2, 4.4, 2.6, 4.2, M.foliageMid],
      [-3.1, 7.6, -2.1, 4.6, 2.7, 4.4, M.foliageDeep],
      [0.6, 9.2, -1.8, 4.0, 2.2, 3.8, M.foliageMid],
    ] as [number, number, number, number, number, number, THREE.Material][]) {
      const puff = mk(puffGeo, mat, tx + ox, baseY + oy, tz + oz, !isSoftwareGl, true);
      puff.scale.set(sx, sy, sz);
      parent.add(puff);
    }
    circles.push({ x: tx, z: tz, r: 1.25 });
  }
}

export function buildBenedettiniModule(
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): THREE.Group {
  const M = getBenedettiniMats();
  const BM = BENEDETTINI_METRICS;
  const root = new THREE.Group();
  root.name = 'benedettini-piazza-dante-1to1-module';

  geoCache = new Map();
  try {
    /* ─────────────────────────────────────────────────────────────────────────
     * 1. PIAZZA DANTE ALIGHIERI — SEMICIRCULAR ESPLANADE, TWIN FICUS GROVES &
     *    STEFANO ITTAR'S BAROQUE ESEDRA (CLEAN ROADS, ZERO ORNAMENTAL CARS!)
     * ───────────────────────────────────────────────────────────────────────── */
    {
      const pY = BM.piazzaY;
      // Limestone & Etna basalt patterned pedestrian esplanade strictly East of San Nicolò facade (x >= -560.4)
      addBox(root, M.piazzaPaving, 18.4, pY, 84.0, -551.2, 0, -236.0, false);

      // Semicircular ornamental plaza paving disc extending cleanly up to curved Piazza Dante road
      const plazaDisc = mk(
        new THREE.CircleGeometry(33.5, 36, -Math.PI * 0.52, Math.PI * 1.04),
        M.cloisterPaving,
        -545.0,
        pY + 0.035,
        -231.5,
        false,
        true,
      );
      plazaDisc.rotation.x = -Math.PI / 2;
      root.add(plazaDisc);

      // 3D raised Etna basalt perimeter curb around the semicircular esplanade (eliminates ring z-fighting!)
      const curbArc = mk(
        torusGeo(33.3, 0.24, 6, 36, Math.PI * 1.04),
        M.basaltStone,
        -545.0,
        pY + 0.06,
        -231.5,
        false,
        true,
      );
      curbArc.rotation.x = Math.PI / 2;
      curbArc.rotation.z = -Math.PI * 0.52;
      root.add(curbArc);

      // Subtle radial Etna basalt paving bands fanning across Piazza Dante
      for (let r = -2; r <= 2; r++) {
        const ang = (r / 2.6) * (Math.PI * 0.36);
        const ray = mk(
          boxGeo(31.5, 0.03, 0.42),
          M.basaltStone,
          -545.0 + Math.cos(ang) * 16.5,
          pY + 0.055,
          -231.5 + Math.sin(ang) * 16.5,
          false,
          true,
        );
        ray.rotation.y = -ang;
        root.add(ray);
      }

      // Twin Monumental Ficus Groves flanking Piazza Dante (North & South, matching Google Maps!)
      for (const fg of FICUS_GROVES) {
        addGiantFicusGrove(root, M, fg.minX, fg.maxX, fg.minZ, fg.maxZ, pY, circles, isSoftwareGl);
        addStoneBench(root, M, fg.maxX + 1.15, pY, fg.cz - 4.5, -Math.PI / 2);
        addStoneBench(root, M, fg.maxX + 1.15, pY, fg.cz + 4.5, -Math.PI / 2);
      }

      // Ornate Catania streetlamps curving along the pedestrian edge of Piazza Dante
      for (let i = -3; i <= 3; i++) {
        const ang = (i / 3.3) * (Math.PI * 0.42);
        const lx = -545.0 + Math.cos(ang) * 31.2;
        const lz = -231.5 + Math.sin(ang) * 31.2;
        addCataniaLamp(root, M, lx, pY, lz, 4.5);
        circles.push({ x: lx, z: lz, r: 0.35 });
      }

      // STEFANO ITTAR'S SEMICIRCULAR BAROQUE ESEDRA (3 symmetrical crescent wings along East arc!)
      // Leaves Via Gesuiti (ang ≈ -14°) and Via Comitini (ang ≈ +22°) 100% open & drivable!
      const esedraSectors: Array<{ startDeg: number; endDeg: number; segs: number; height: number; isCenter: boolean }> = [
        { startDeg: -74, endDeg: -22, segs: 4, height: 13.8, isCenter: false }, // North Crescent (OSM 97824496)
        { startDeg: -10, endDeg: 14, segs: 2, height: 15.2, isCenter: true },   // Central Esedra Pavilion (OSM 97824510)
        { startDeg: 26, endDeg: 74, segs: 4, height: 13.8, isCenter: false },   // South Crescent (OSM 97824507)
      ];

      const midR = (BM.esedraInnerR + BM.esedraOuterR) * 0.5;
      const depth = BM.esedraOuterR - BM.esedraInnerR; // 8.6m
      for (const sector of esedraSectors) {
        const stepDeg = (sector.endDeg - sector.startDeg) / sector.segs;
        for (let s = 0; s < sector.segs; s++) {
          const a0 = ((sector.startDeg + s * stepDeg) * Math.PI) / 180;
          const a1 = ((sector.startDeg + (s + 1) * stepDeg) * Math.PI) / 180;
          const aMid = (a0 + a1) * 0.5;
          const chordW = 2 * midR * Math.sin((a1 - a0) * 0.5) + 0.55;
          const cx = BM.esedraCenterX + Math.cos(aMid) * midR;
          const cz = BM.esedraCenterZ + Math.sin(aMid) * midR;

          const bay = new THREE.Group();
          bay.position.set(cx, pY, cz);
          const ry = Math.atan2(BM.esedraCenterX - cx, BM.esedraCenterZ - cz);
          bay.rotation.y = ry;

          // Tiny alternating micro-offset prevents coplanar z-fighting where curved bays meet!
          const eps = (s % 2) * 0.018;
          const H = sector.height + eps;
          const bayD = depth - eps;
          addBox(bay, sector.isCenter ? M.warmOchreStucco : M.volcanicStucco, chordW, H, bayD, 0, 0, 0, !isSoftwareGl);
          addBox(bay, M.basaltStone, chordW + 0.14, 0.75 + eps, bayD + 0.14, 0, 0, 0, false);
          addBox(bay, M.limestoneTrim, chordW + 0.34, 0.34, bayD + 0.34, 0, 4.5 + eps, 0, false);
          addBox(bay, M.limestoneTrim, chordW + 0.62, 0.58, bayD + 0.62, 0, H - 0.55, 0, false);
          addBox(bay, M.terracottaRoof, chordW - 0.08, 1.45, bayD - 0.24, 0, H, 0, false);

          // Concave Baroque facade facing West into Piazza Dante (+Z local)
          const wall = new THREE.Group();
          wall.position.set(0, 0, bayD * 0.5);
          bay.add(wall);
          // Full-height limestone pilasters cleanly framing bay joints
          for (const px of [-chordW * 0.45, chordW * 0.45]) {
            addBox(wall, M.siracusaLimestone, 0.68, H - 0.55, 0.28, px, 0, 0.10, false);
          }
          // Ground-floor arched shop/palazzo portal with bronze doors & limestone surround
          addBox(wall, M.limestoneTrim, 2.75, 3.35, 0.16, 0, 0, 0.06, false);
          addBox(wall, M.bronzeDoor, 2.15, 3.05, 0.14, 0, 0.10, 0.12, false);
          wall.add(mk(torusGeo(1.18, 0.16, 6, 14, Math.PI), M.limestoneTrim, 0, 3.20, 0.14, false, true));
          addBox(wall, M.carraraMarble, 0.34, 0.42, 0.22, 0, 4.25, 0.16, false); // Keystone
          // Piano Nobile balcony + upper floor window
          addBaroqueWindow(wall, M, 0, 5.4, 1.5, 2.95, sector.isCenter ? 'omega' : 'seg', true);
          addBaroqueWindow(wall, M, 0, 10.1, 1.38, 2.45, 'tri', false);

          // Decorative attic balustrade crowning the Central Esedra Pavilion
          if (sector.isCenter) {
            addBox(wall, M.limestoneTrim, chordW - 0.4, 0.85, 0.26, 0, H, -0.05, false);
            for (const ux of [-chordW * 0.34, 0, chordW * 0.34]) {
              addCyl(wall, M.carraraMarble, 0.14, 0.22, 0.65, ux, H + 0.85, -0.05, 8, false);
            }
          }

          root.add(bay);
          const colW = Math.abs(Math.cos(ry)) * chordW + Math.abs(Math.sin(ry)) * depth;
          const colD = Math.abs(Math.sin(ry)) * chordW + Math.abs(Math.cos(ry)) * depth;
          pushWorldAABB(colliders, cx, cz, colW * 0.84, colD * 0.84);
        }
      }

      // SCAVI ARCHEOLOGICI ROMANI & PIAZZETTA SUD (x: -571..-550, z: -165..-112)
      const sr = SCAVI_ROMANI_SUD_RECT;
      const srCx = (sr.minX + sr.maxX) * 0.5; // -560.5
      const pitMinX = sr.minX + 1.8; // -569.2
      const pitMaxX = sr.maxX - 1.8; // -551.8
      const pitMinZ = sr.minZ + 1.8; // -163.2
      const pitMaxZ = -131.0;        // Leaves southern piazzetta (-131..-108) for the Jacarandas!
      const pitW = pitMaxX - pitMinX; // 17.4m
      const pitD = pitMaxZ - pitMinZ; // 32.2m
      const pitCx = (pitMinX + pitMaxX) * 0.5;
      const pitCz = (pitMinZ + pitMaxZ) * 0.5;

      // 4 non-overlapping stone promenade slabs framing the OPEN sunken archaeological pit!
      const rimOuterMinX = sr.minX - 2.0; // -573.0
      const rimOuterMaxX = sr.maxX + 2.0; // -548.0
      const rimOuterMinZ = sr.minZ - 4.0; // -169.0
      const rimOuterMaxZ = sr.maxZ + 4.0; // -108.0
      const totalOuterW = rimOuterMaxX - rimOuterMinX; // 25.0m
      // North rim slab (z: -169.0 .. -163.2)
      addBox(root, M.piazzaPaving, totalOuterW, pY, pitMinZ - rimOuterMinZ, srCx, 0, (rimOuterMinZ + pitMinZ) * 0.5, false);
      // South Piazzetta Sud slab (z: -131.0 .. -108.0)
      addBox(root, M.piazzaPaving, totalOuterW, pY, rimOuterMaxZ - pitMaxZ, srCx, 0, (pitMaxZ + rimOuterMaxZ) * 0.5, false);
      // West & East walkway slabs flanking the open pit (z: -163.2 .. -131.0)
      addBox(root, M.piazzaPaving, pitMinX - rimOuterMinX, pY, pitD, (rimOuterMinX + pitMinX) * 0.5, 0, pitCz, false);
      addBox(root, M.piazzaPaving, rimOuterMaxX - pitMaxX, pY, pitD, (pitMaxX + rimOuterMaxX) * 0.5, 0, pitCz, false);

      // Sunken Roman excavation pit floor & 4 basalt retaining walls (genuinely open down to ruinsPitY = -0.95!)
      const pitWallH = pY - BM.ruinsPitY;
      addBox(root, M.gravelPath, pitW, 0.16, pitD, pitCx, BM.ruinsPitY - 0.16, pitCz, false);
      addBox(root, M.basaltStone, pitW + 0.6, pitWallH, 0.45, pitCx, BM.ruinsPitY, pitMinZ, false);
      addBox(root, M.basaltStone, pitW + 0.6, pitWallH, 0.45, pitCx, BM.ruinsPitY, pitMaxZ, false);
      addBox(root, M.basaltStone, 0.45, pitWallH, pitD, pitMinX, BM.ruinsPitY, pitCz, false);
      addBox(root, M.basaltStone, 0.45, pitWallH, pitD, pitMaxX, BM.ruinsPitY, pitCz, false);

      // Ancient Roman basalt & brick excavation walls, mosaic floor patch & fallen column drums inside the pit!
      addBox(root, M.unfinishedMasonry, 11.5, 1.35, 0.85, pitCx, BM.ruinsPitY, pitCz - 7.5, false);
      addBox(root, M.unfinishedMasonry, 11.5, 1.15, 0.85, pitCx, BM.ruinsPitY, pitCz + 3.5, false);
      addBox(root, M.unfinishedMasonry, 0.85, 1.25, 15.0, pitCx - 4.4, BM.ruinsPitY, pitCz - 2.0, false);
      addBox(root, M.unfinishedMasonry, 0.85, 1.25, 15.0, pitCx + 4.4, BM.ruinsPitY, pitCz - 2.0, false);
      const pitMosaic = mk(new THREE.PlaneGeometry(6.8, 7.6), M.romanMosaic, pitCx, BM.ruinsPitY + 0.03, pitCz - 2.0, false, true);
      pitMosaic.rotation.x = -Math.PI / 2;
      root.add(pitMosaic);
      addCyl(root, M.limestoneTrim, 0.36, 0.40, 1.45, pitCx - 2.2, BM.ruinsPitY, pitCz + 9.5, 10, false);
      addCyl(root, M.limestoneTrim, 0.36, 0.40, 1.10, pitCx + 2.4, BM.ruinsPitY, pitCz + 10.2, 10, false);

      // Full 4-sided stone curb + glass archaeological safety parapet around the sunken excavation pit
      const railSides: Array<[number, number, number, number, boolean]> = [
        [pitW + 0.4, 0.45, pitCx, pitMinZ - 0.1, false],
        [pitW + 0.4, 0.45, pitCx, pitMaxZ + 0.1, false],
        [0.45, pitD + 0.4, pitMinX - 0.1, pitCz, true],
        [0.45, pitD + 0.4, pitMaxX + 0.1, pitCz, true],
      ];
      for (const [rw, rd, rx, rz, alongZ] of railSides) {
        addBox(root, M.limestoneTrim, rw, 0.48, rd, rx, pY, rz, false);
        addBox(root, M.glassPavilion, alongZ ? 0.10 : rw - 0.4, 0.88, alongZ ? rd - 0.4 : 0.10, rx, pY + 0.48, rz, false);
        addBox(root, M.wroughtIron, alongZ ? 0.14 : rw, 0.06, alongZ ? rd : 0.14, rx, pY + 1.36, rz, false);
        pushWorldAABB(colliders, rx, rz, rw + 0.15, rd + 0.15);
      }

      // Blooming purple Jacaranda trees, benches & lamp on Piazzetta Sud
      addJacarandaTree(root, M, srCx - 4.2, pY, -120.5, 1.25);
      addJacarandaTree(root, M, srCx + 4.5, pY, -114.5, 1.15);
      addStoneBench(root, M, srCx, pY, -127.8, 0);
      addCataniaLamp(root, M, srCx + 7.2, pY, -124.0, 4.3);
      circles.push({ x: srCx + 7.2, z: -124.0, r: 0.35 });
    }

    /* ─────────────────────────────────────────────────────────────────────────
     * 2. GIARDINO VIA BIBLIOTECA & PALAZZO INGRASSIA (MUSEO DI ARCHEOLOGIA, 18m)
     * ───────────────────────────────────────────────────────────────────────── */
    {
      const gY = BM.piazzaY + 0.22;
      // Exact L-shaped wooded garden matching GIARDINO_BIBLIOTECA_POLYGON (ZERO clipping into San Nicolò!)
      // North strip: x: -657..-571 (w=86), z: -296..-280 (d=16)
      addBox(root, M.limestoneTrim, 86.4, gY, 16.4, -614.0, 0, -288.0, false);
      addBox(root, M.lawnGrass, 85.0, 0.08, 15.0, -614.0, gY, -288.0, false);
      // East pocket north of Church nave: x: -603..-571 (w=32), z: -280..-256 (d=24)
      addBox(root, M.limestoneTrim, 32.4, gY, 24.0, -587.0, 0, -268.0, false);
      addBox(root, M.lawnGrass, 31.0, 0.08, 22.8, -587.0, gY, -268.0, false);

      // Gravel stroll path & benches along Via Biblioteca
      addBox(root, M.gravelPath, 82.0, 0.06, 2.4, -614.0, gY + 0.05, -293.2, false);
      addStoneBench(root, M, -634.0, gY + 0.08, -293.0, 0);
      addStoneBench(root, M, -598.0, gY + 0.08, -293.0, 0);
      addCataniaLamp(root, M, -616.0, gY + 0.08, -294.2, 4.2);

      for (const [tx, tz] of [
        [-645, -288],
        [-628, -287],
        [-606, -288],
        [-588, -286],
        [-582, -269],
        [-596, -268],
      ] as [number, number][]) {
        addDatePalm(root, M, tx, gY + 0.08, tz, 8.8, Math.abs(tx + tz));
        circles.push({ x: tx, z: tz, r: 0.55 });
      }
      addJacarandaTree(root, M, -616.0, gY + 0.08, -287.0, 1.4);
      addJacarandaTree(root, M, -577.0, gY + 0.08, -278.0, 1.25);

      // PALAZZO INGRASSIA — 1:1 University Courtyard Palace (OSM 29423458: 70.2m × 36.0m × 18m!)
      const px = PALAZZO_INGRASSIA_ORIGIN.x; // -609.5
      const pz = PALAZZO_INGRASSIA_ORIGIN.z; // -322.3
      const pW = 70.2;
      const pD = 36.0;
      const pH = 18.0;
      const baseY = BM.piazzaY + 0.18;
      const sWingD = 9.2;
      const nWingD = 8.8;
      const sideWingW = 9.4;
      // Exact flush depth between North & South wings (ZERO corner wall/roof overlap!)
      const sideWingD = pD - sWingD - nWingD; // 18.0m
      const sideWingCz = pz + (nWingD - sWingD) * 0.5; // pz - 0.2

      // Ground paving + 4 flush courtyard wings
      addBox(root, M.cloisterPaving, pW, baseY, pD, px, 0, pz, false);
      // South wing facing Via Biblioteca
      const sWingZ = pz + pD * 0.5 - sWingD * 0.5;
      addBox(root, M.warmOchreStucco, pW, pH, sWingD, px, baseY, sWingZ, !isSoftwareGl);
      pushWorldAABB(colliders, px, sWingZ, pW, sWingD + 0.2);
      // North wing facing Piazza Annibale Riccò
      const nWingZ = pz - pD * 0.5 + nWingD * 0.5;
      addBox(root, M.warmOchreStucco, pW, pH, nWingD, px, baseY, nWingZ, !isSoftwareGl);
      pushWorldAABB(colliders, px, nWingZ, pW, nWingD + 0.2);
      // West & East courtyard wings (flush between N & S!)
      const wWingX = px - pW * 0.5 + sideWingW * 0.5;
      const eWingX = px + pW * 0.5 - sideWingW * 0.5;
      addBox(root, M.warmOchreStucco, sideWingW, pH, sideWingD, wWingX, baseY, sideWingCz, false);
      pushWorldAABB(colliders, wWingX, sideWingCz, sideWingW + 0.2, sideWingD);
      addBox(root, M.warmOchreStucco, sideWingW, pH, sideWingD, eWingX, baseY, sideWingCz, false);
      pushWorldAABB(colliders, eWingX, sideWingCz, sideWingW + 0.2, sideWingD);

      // Wrap-around basalt rusticated plinth, upper limestone cornices & non-overlapping terracotta roofs
      addBox(root, M.basaltStone, pW + 0.4, 3.6, 0.36, px, baseY, pz + pD * 0.5 + 0.14, false);
      addBox(root, M.basaltStone, pW + 0.4, 3.6, 0.36, px, baseY, pz - pD * 0.5 - 0.14, false);
      addBox(root, M.basaltStone, 0.36, 3.6, pD + 0.4, px - pW * 0.5 - 0.14, baseY, pz, false);
      addBox(root, M.basaltStone, 0.36, 3.6, pD + 0.4, px + pW * 0.5 + 0.14, baseY, pz, false);

      addBox(root, M.limestoneTrim, pW + 0.8, 0.55, sWingD + 0.6, px, baseY + pH - 0.45, sWingZ, false);
      addBox(root, M.limestoneTrim, pW + 0.8, 0.55, nWingD + 0.6, px, baseY + pH - 0.45, nWingZ, false);
      addBox(root, M.limestoneTrim, sideWingW + 0.6, 0.55, sideWingD, wWingX, baseY + pH - 0.45, sideWingCz, false);
      addBox(root, M.limestoneTrim, sideWingW + 0.6, 0.55, sideWingD, eWingX, baseY + pH - 0.45, sideWingCz, false);

      addBox(root, M.terracottaRoof, pW + 0.6, 1.9, sWingD + 0.4, px, baseY + pH + 0.10, sWingZ, false);
      addBox(root, M.terracottaRoof, pW + 0.6, 1.9, nWingD + 0.4, px, baseY + pH + 0.10, nWingZ, false);
      addBox(root, M.terracottaRoof, sideWingW + 0.4, 1.82, sideWingD - 0.4, wWingX, baseY + pH + 0.10, sideWingCz, false);
      addBox(root, M.terracottaRoof, sideWingW + 0.4, 1.82, sideWingD - 0.4, eWingX, baseY + pH + 0.10, sideWingCz, false);

      // South facade facing Via Biblioteca: grand arched entrance portal + rhythmic Baroque windows
      const ingSouth = new THREE.Group();
      ingSouth.position.set(px, baseY, pz + pD * 0.5 + 0.12);
      root.add(ingSouth);
      // Monumental central basalt & limestone portal
      addBox(ingSouth, M.limestoneTrim, 4.4, 4.6, 0.36, 0, 0, 0.16, false);
      addBox(ingSouth, M.bronzeDoor, 3.2, 4.1, 0.22, 0, 0.08, 0.28, false);
      ingSouth.add(mk(torusGeo(1.75, 0.22, 6, 16, Math.PI), M.limestoneTrim, 0, 4.15, 0.32, false, true));
      for (let wx = -28; wx <= 28; wx += 7.0) {
        if (wx !== 0) {
          addBaroqueWindow(ingSouth, M, wx, 1.0, 1.45, 2.2, 'seg', false);
        }
        addBaroqueWindow(ingSouth, M, wx, 5.4, 1.65, 3.1, 'omega', true);
        addBaroqueWindow(ingSouth, M, wx, 11.4, 1.5, 2.55, 'tri', false);
      }

      // North facade facing Piazza Annibale Riccò
      const ingNorth = new THREE.Group();
      ingNorth.position.set(px, baseY, pz - pD * 0.5 - 0.12);
      ingNorth.rotation.y = Math.PI;
      root.add(ingNorth);
      for (let wx = -28; wx <= 28; wx += 7.0) {
        addBaroqueWindow(ingNorth, M, wx, 5.4, 1.6, 3.0, 'seg', true);
        addBaroqueWindow(ingNorth, M, wx, 11.4, 1.45, 2.5, 'tri', false);
      }

      // East & West flank facades
      for (const side of [-1, 1]) {
        const flank = new THREE.Group();
        flank.position.set(px + side * (pW * 0.5 + 0.12), baseY, pz);
        flank.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        root.add(flank);
        for (const wz of [-11.5, -3.8, 3.8, 11.5]) {
          addBaroqueWindow(flank, M, wz, 5.4, 1.55, 3.0, 'seg', false);
          addBaroqueWindow(flank, M, wz, 11.4, 1.45, 2.45, 'tri', false);
        }
      }

      // Inner courtyard detail (stone fountain planter & twin citrus trees visible from aerial view)
      addBox(root, M.limestoneTrim, 12.0, 0.35, 8.0, px, baseY, sideWingCz, false);
      addBox(root, M.lawnGrass, 11.0, 0.12, 7.0, px, baseY + 0.35, sideWingCz, false);
      addCyl(root, M.carraraMarble, 1.4, 1.55, 0.72, px, baseY + 0.45, sideWingCz, 14, false);
      addCitrusTree(root, M, px - 3.6, baseY + 0.45, sideWingCz);
      addCitrusTree(root, M, px + 3.6, baseY + 0.45, sideWingCz);
    }

    /* ─────────────────────────────────────────────────────────────────────────
     * 3. WALKABLE CHIESA DI SAN NICOLÒ L'ARENA (NE) & MONASTERO DEI BENEDETTINI (S/SW/NW)
     * ───────────────────────────────────────────────────────────────────────── */
    buildSanNicoloChurch(root, M, colliders, circles, isSoftwareGl);
    buildBenedettiniMonastery(root, M, colliders, circles, isSoftwareGl);
  } finally {
    geoCache = null;
  }

  return root;
}