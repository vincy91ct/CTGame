import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { mulberry32 } from '../../utils';
import { coastXAtZ } from '../cataniaCoastline';
import { polygonToCollider } from '../orientedFrame';
import {
  LIDO_COCOA_POLYGON,
  LIDO_COCOA_POOL,
  LUNGOMARE_METRICS,
  LUNGOMARE_PROMENADE_POINTS,
  LUNGOMARE_SOLARIUMS,
  LUNGOMARE_STATIONS,
  MONUMENTO_CADUTI_POLYGON,
  MONUMENTO_EXEDRA,
  MONUMENTO_RIBBON_SPINE,
  MONUMENTO_VELE_FOOTPRINT,
  PIAZZA_NETTUNO_CENTER,
  PIAZZA_NETTUNO_PARTERRES,
  PIAZZA_NETTUNO_POLYGON,
  PISTA_CICLABILE_LUNGOMARE_POINTS,
  polylineLength,
  samplePolylineAtArcLength,
} from './lungomareLayout';
import type { LungomareMaterials } from './materials';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

function extrudeWorldPoly(
  pts: readonly (readonly [number, number])[],
  yBottom: number,
  yTop: number,
  mat: THREE.Material,
  cast: boolean,
  receive: boolean,
  holePts?: readonly (readonly [number, number])[],
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], -pts[i][1]);
  }
  shape.closePath();

  if (holePts && holePts.length >= 3) {
    const hole = new THREE.Path();
    hole.moveTo(holePts[0][0], -holePts[0][1]);
    for (let i = 1; i < holePts.length; i++) {
      hole.lineTo(holePts[i][0], -holePts[i][1]);
    }
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.05, yTop - yBottom),
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, yBottom, 0);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

/**
 * Generates a continuous rectangular-cross-section 3D ribbon along a polyline at lateral offset `latOffset`
 * (+ = seaward / right-hand normal when moving north), optionally splitting around gaps where `skipFn` returns true.
 */
function buildCurvedRibbonPieces(
  pts: readonly (readonly [number, number])[],
  width: number,
  yBottom: number,
  yTop: number,
  latOffset: number,
  mat: THREE.Material,
  cast: boolean,
  receive: boolean,
  skipFn?: (wx: number, wz: number) => boolean,
): THREE.Mesh[] {
  const step = 6.0;
  const total = polylineLength(pts);
  const runs: { x: number; z: number; rx: number; rz: number }[][] = [];
  let cur: { x: number; z: number; rx: number; rz: number }[] = [];

  const nSamples = Math.max(2, Math.ceil(total / step));
  for (let i = 0; i <= nSamples; i++) {
    const s = (i / nSamples) * total;
    const sp = samplePolylineAtArcLength(pts, s);
    const cx = sp.x + sp.rightX * latOffset;
    const cz = sp.z + sp.rightZ * latOffset;
    if (skipFn && skipFn(cx, cz)) {
      if (cur.length >= 2) runs.push(cur);
      cur = [];
    } else {
      cur.push({ x: cx, z: cz, rx: sp.rightX, rz: sp.rightZ });
    }
  }
  if (cur.length >= 2) runs.push(cur);

  const hw = width * 0.5;
  const meshes: THREE.Mesh[] = [];

  for (const run of runs) {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];

    const pushTri = (
      ax: number, ay: number, az: number, au: number, av: number,
      bx: number, by: number, bz: number, bu: number, bv: number,
      cx: number, cy: number, cz: number, cu: number, cv: number,
      nx: number, ny: number, nz: number,
    ) => {
      positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      uvs.push(au, av, bu, bv, cu, cv);
    };

    const pushQuad = (
      ax: number, ay: number, az: number, au: number, av: number,
      bx: number, by: number, bz: number, bu: number, bv: number,
      cx: number, cy: number, cz: number, cu: number, cv: number,
      dx: number, dy: number, dz: number, du: number, dv: number,
      nx: number, ny: number, nz: number,
    ) => {
      pushTri(ax, ay, az, au, av, bx, by, bz, bu, bv, cx, cy, cz, cu, cv, nx, ny, nz);
      pushTri(ax, ay, az, au, av, cx, cy, cz, cu, cv, dx, dy, dz, du, dv, nx, ny, nz);
    };

    let distAccum = 0;
    for (let i = 0; i < run.length - 1; i++) {
      const p0 = run[i];
      const p1 = run[i + 1];
      const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      if (segLen < 0.05) continue;

      const l0x = p0.x - p0.rx * hw;
      const l0z = p0.z - p0.rz * hw;
      const r0x = p0.x + p0.rx * hw;
      const r0z = p0.z + p0.rz * hw;

      const l1x = p1.x - p1.rx * hw;
      const l1z = p1.z - p1.rz * hw;
      const r1x = p1.x + p1.rx * hw;
      const r1z = p1.z + p1.rz * hw;

      const u0 = distAccum * 0.25;
      const u1 = (distAccum + segLen) * 0.25;

      // Top face (normal +Y)
      pushQuad(
        l0x, yTop, l0z, 0, u0,
        r0x, yTop, r0z, 1, u0,
        r1x, yTop, r1z, 1, u1,
        l1x, yTop, l1z, 0, u1,
        0, 1, 0,
      );

      // Right / seaward side wall
      pushQuad(
        r0x, yTop, r0z, 0, u0,
        r0x, yBottom, r0z, 1, u0,
        r1x, yBottom, r1z, 1, u1,
        r1x, yTop, r1z, 0, u1,
        p0.rx, 0, p0.rz,
      );

      // Left / landward side wall
      pushQuad(
        l1x, yTop, l1z, 0, u1,
        l1x, yBottom, l1z, 1, u1,
        l0x, yBottom, l0z, 1, u0,
        l0x, yTop, l0z, 0, u0,
        -p0.rx, 0, -p0.rz,
      );

      distAccum += segLen;
    }

    if (positions.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      meshes.push(mesh);
    }
  }
  return meshes;
}

/**
 * Builds the continuous curved 1:1 Lungomare di Catania waterfront ensemble:
 * - Curved Pista Ciclabile Staffetta Partigiana + Etna lava promenade + basalt seawall + seaside railings
 * - Sculptural Deconstructivist Monumento ai Caduti (3-ring sunken exedra, twin split concrete vele, wavy western arcade)
 * - Lido Bikini / Cocoa Beach terrace & pool
 * - Piazza Nettuno (7 real OSM garden parterres, Trident fountain, semicircular sea belvedere, Chioschi)
 * - Solarium Lauria & Solarium Nautico wooden sunbathing decks
 * - Coastal LED streetlamps, benches & Etna volcanic cliff boulders
 */
export function buildVialeRuggeroLauriaModule(
  mats: LungomareMaterials,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): { group: THREE.Group; update(dt: number, elapsed: number): void } {
  const group = new THREE.Group();
  group.name = 'lungomare-viale-ruggero-lauria';
  const cast = !isSoftwareGl;
  const rng = mulberry32(944864);

  const inLiCutiCove = (wx: number, wz: number) =>
    wx >= 1845 && wx <= 2015 && wz >= -1968 && wz <= -1890;
  const inOgninaBasin = (wx: number, wz: number) =>
    wx >= 2350 && wz <= -2968 && wz >= -3148;
  const nearBelvedereOrSolarium = (wx: number, wz: number) => {
    if (inLiCutiCove(wx, wz) || inOgninaBasin(wx, wz)) return true;
    if (Math.hypot(wx - PIAZZA_NETTUNO_CENTER.belvedereX, wz - PIAZZA_NETTUNO_CENTER.belvedereZ) <= 23.0) {
      return true;
    }
    if (LUNGOMARE_SOLARIUMS.some((s) => Math.hypot(wx - s.wx, wz - s.wz) <= s.lengthAlong * 0.52 + 4.0)) {
      return true;
    }
    if (wx >= 2265 && wx <= 2340 && wz >= -2098 && wz <= -2032) {
      return true; // Lido Cocoa Beach
    }
    return false;
  };

  // 1. CURVED PISTA CICLABILE + ETNA LAVA PROMENADE + BASALT SEAWALL + PARAPETS
  {
    const cycleMeshes = buildCurvedRibbonPieces(
      PISTA_CICLABILE_LUNGOMARE_POINTS,
      LUNGOMARE_METRICS.cycleLaneWidth,
      0.03,
      LUNGOMARE_METRICS.cycleY,
      0,
      mats.cycleTerracotta,
      false,
      true,
    );
    group.add(...cycleMeshes);

    const promMeshes = buildCurvedRibbonPieces(
      LUNGOMARE_PROMENADE_POINTS,
      LUNGOMARE_METRICS.promenadeWidth,
      -0.06,
      LUNGOMARE_METRICS.promenadeY,
      0,
      mats.lavaBasalt,
      false,
      true,
    );
    group.add(...promMeshes);

    const seawallMeshes = buildCurvedRibbonPieces(
      LUNGOMARE_PROMENADE_POINTS,
      3.5,
      -2.85,
      LUNGOMARE_METRICS.promenadeY - 0.04,
      2.25,
      mats.lavaDark,
      false,
      true,
      (wx, wz) => inLiCutiCove(wx, wz) || inOgninaBasin(wx, wz),
    );
    group.add(...seawallMeshes);

    // Low seaside basalt curb & iron safety bar (cleanly opened at beaches, solariums, Nettuno belvedere, Ognina)
    const curbMeshes = buildCurvedRibbonPieces(
      LUNGOMARE_PROMENADE_POINTS,
      0.38,
      LUNGOMARE_METRICS.promenadeY,
      LUNGOMARE_METRICS.promenadeY + 0.44,
      1.8,
      mats.lavaBasalt,
      false,
      true,
      nearBelvedereOrSolarium,
    );
    const railTopMeshes = buildCurvedRibbonPieces(
      LUNGOMARE_PROMENADE_POINTS,
      0.08,
      LUNGOMARE_METRICS.promenadeY + 0.94,
      LUNGOMARE_METRICS.promenadeY + 1.02,
      1.8,
      mats.ironRail,
      false,
      false,
      nearBelvedereOrSolarium,
    );
    const railMidMeshes = buildCurvedRibbonPieces(
      LUNGOMARE_PROMENADE_POINTS,
      0.06,
      LUNGOMARE_METRICS.promenadeY + 0.68,
      LUNGOMARE_METRICS.promenadeY + 0.74,
      1.8,
      mats.ironRail,
      false,
      false,
      nearBelvedereOrSolarium,
    );
    group.add(...curbMeshes, ...railTopMeshes, ...railMidMeshes);
  }

  // 2. MONUMENTO AI CADUTI — 3-ring sunken exedra, soaring twin split concrete Vele, wavy western arcade
  {
    const ex = MONUMENTO_EXEDRA.x;
    const ez = MONUMENTO_EXEDRA.z;

    // Circular cutout hole matching the exedra outer radius
    const holePts: [number, number][] = [];
    const holeSegs = 28;
    for (let i = holeSegs - 1; i >= 0; i--) {
      const a = (i / holeSegs) * Math.PI * 2;
      holePts.push([ex + Math.cos(a) * MONUMENTO_EXEDRA.rOuter, ez + Math.sin(a) * MONUMENTO_EXEDRA.rOuter]);
    }

    // Green landscaped park base across exact OSM polygon
    const parkSlab = extrudeWorldPoly(
      MONUMENTO_CADUTI_POLYGON,
      -0.12,
      0.26,
      mats.travertine,
      false,
      true,
      holePts,
    );
    group.add(parkSlab);

    const lawnPad = extrudeWorldPoly(
      [
        [2148.5, -2060.0],
        [2225.5, -2080.5],
        [2234.0, -2054.5],
        [2200.5, -2038.0],
        [2173.0, -2028.5],
        [2153.5, -2025.0],
        [2144.5, -2046.5],
      ],
      0.26,
      0.38,
      mats.grass,
      false,
      true,
      holePts,
    );
    group.add(lawnPad);

    // 3-ring sunken travertine exedra amphitheater
    const ring1 = new THREE.Mesh(
      new THREE.RingGeometry(MONUMENTO_EXEDRA.rMid, MONUMENTO_EXEDRA.rOuter, 36),
      mats.travertine,
    );
    ring1.rotation.x = -Math.PI / 2;
    ring1.position.set(ex, 0.08, ez);
    ring1.receiveShadow = true;
    group.add(ring1);

    const riser1 = new THREE.Mesh(
      new THREE.CylinderGeometry(MONUMENTO_EXEDRA.rMid, MONUMENTO_EXEDRA.rMid, 0.65, 36, 1, true),
      mats.concreteWall,
    );
    riser1.position.set(ex, -0.24, ez);
    group.add(riser1);

    const ring2 = new THREE.Mesh(
      new THREE.RingGeometry(MONUMENTO_EXEDRA.rInner, MONUMENTO_EXEDRA.rMid, 36),
      mats.travertine,
    );
    ring2.rotation.x = -Math.PI / 2;
    ring2.position.set(ex, -0.56, ez);
    ring2.receiveShadow = true;
    group.add(ring2);

    const riser2 = new THREE.Mesh(
      new THREE.CylinderGeometry(MONUMENTO_EXEDRA.rInner, MONUMENTO_EXEDRA.rInner, 0.56, 36, 1, true),
      mats.concreteWall,
    );
    riser2.position.set(ex, -0.84, ez);
    group.add(riser2);

    const pitFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(MONUMENTO_EXEDRA.rInner, MONUMENTO_EXEDRA.rInner, 0.14, 36),
      mats.travertine,
    );
    pitFloor.position.set(ex, MONUMENTO_EXEDRA.pitY - 0.05, ez);
    pitFloor.receiveShadow = true;
    group.add(pitFloor);

    // Outer brutalist concrete amphitheater rim wrapping N/E/S arc (20 segments with clean portal gap facing NW ribbon)
    for (let i = 0; i < 20; i++) {
      const ang = -Math.PI * 0.72 + (i / 19) * Math.PI * 1.45;
      const rx = ex + Math.cos(ang) * (MONUMENTO_EXEDRA.rOuter + 0.55);
      const rz = ez + Math.sin(ang) * (MONUMENTO_EXEDRA.rOuter + 0.55);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.35, 1.45), mats.monumentoConcrete);
      seg.position.set(rx, 0.72, rz);
      seg.rotation.y = -ang + Math.PI * 0.5;
      seg.castShadow = cast;
      seg.receiveShadow = true;
      group.add(seg);
    }

    // Central dark basalt & bronze memorial flame brazier in exedra center
    const centerRing = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.34, 24), mats.lavaDark);
    centerRing.position.set(ex, MONUMENTO_EXEDRA.pitY + 0.17, ez);
    group.add(centerRing);
    const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.65, 0.78, 16), mats.bronze);
    brazier.position.set(ex, MONUMENTO_EXEDRA.pitY + 0.62, ez);
    group.add(brazier);

    // Towering Twin Split Concrete "Vele" Sculpture on southern exedra rim (MONUMENTO_VELE_FOOTPRINT)
    const veleBase = extrudeWorldPoly(
      MONUMENTO_VELE_FOOTPRINT,
      MONUMENTO_EXEDRA.pitY,
      1.15,
      mats.monumentoConcrete,
      cast,
      true,
    );
    group.add(veleBase);

    const veleGrp = new THREE.Group();
    veleGrp.position.set(2200.0, 0.85, -2045.8);
    veleGrp.rotation.y = -0.25;

    // West & East soaring concrete sail wings flanking a sharp central cleft
    for (const side of [-1, 1]) {
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.lineTo(5.8, 0);
      wingShape.lineTo(4.0, 11.4);
      wingShape.lineTo(0.85, 10.6);
      wingShape.closePath();

      const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
        depth: 1.55,
        bevelEnabled: false,
      });
      const wing = new THREE.Mesh(wingGeo, mats.monumentoConcrete);
      wing.position.set(side * 2.15 - 0.78, 0, -2.6);
      wing.rotation.y = Math.PI * 0.5 + side * 0.16;
      wing.rotation.z = side * -0.06;
      wing.castShadow = cast;
      wing.receiveShadow = true;
      veleGrp.add(wing);

      // Stepped architectural fin buttress
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 4.4), mats.monumentoConcrete);
      fin.position.set(side * 3.1, 2.5, 0.8);
      fin.rotation.y = side * 0.24;
      fin.castShadow = cast;
      veleGrp.add(fin);
    }
    // Bronze memorial tablet anchored between the twin concrete sails facing the exedra pit
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.8, 0.4), mats.bronze);
    plaque.position.set(0, 1.9, -2.5);
    veleGrp.add(plaque);
    group.add(veleGrp);

    // Serpentine Wavy Architectural Concrete Arcade Ribbon snaking WEST along MONUMENTO_RIBBON_SPINE
    const ribbonMeshes = buildCurvedRibbonPieces(
      MONUMENTO_RIBBON_SPINE,
      1.35,
      0.2,
      2.85,
      0,
      mats.monumentoConcrete,
      cast,
      true,
    );
    group.add(...ribbonMeshes);

    // Elliptical concrete alcove pockets along the serpentine spine
    const alcoveIndices = [3, 6, 9, 12];
    for (const idx of alcoveIndices) {
      const pt = MONUMENTO_RIBBON_SPINE[Math.min(idx, MONUMENTO_RIBBON_SPINE.length - 1)];
      const alcoveWall = new THREE.Mesh(
        new THREE.CylinderGeometry(2.55, 2.75, 2.55, 16, 1, true, 0, Math.PI * 1.15),
        mats.monumentoConcrete,
      );
      alcoveWall.position.set(pt[0], 1.5, pt[1] - 1.3);
      alcoveWall.rotation.y = Math.PI * 0.9;
      alcoveWall.castShadow = cast;
      alcoveWall.receiveShadow = true;
      group.add(alcoveWall);

      const alcoveFloor = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 0.28, 16), mats.travertine);
      alcoveFloor.position.set(pt[0], 0.36, pt[1] - 1.3);
      alcoveFloor.receiveShadow = true;
      group.add(alcoveFloor);
    }

    // Coastal stone pines framing the Viale Ruggero di Lauria border of Monumento ai Caduti
    const pineCoords: [number, number][] = [
      [2152, -2060],
      [2168, -2065],
      [2184, -2070],
      [2214, -2077],
      [2228, -2068],
      [2162, -2028],
    ];
    for (const [px, pz] of pineCoords) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.35, 5.0, 7), mats.pineTrunk);
      trunk.position.set(px, 2.7, pz);
      trunk.castShadow = cast;
      group.add(trunk);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.4, 1.65, 10), mats.pineCrown);
      crown.position.set(px, 5.7, pz);
      crown.castShadow = cast;
      group.add(crown);
    }

    circles.push({ x: 2200.0, z: -2045.8, r: 4.8 });
    const veleCol = polygonToCollider(MONUMENTO_VELE_FOOTPRINT, 0.8);
    if (veleCol) colliders.push(veleCol);
  }

  // 3. LIDO BIKINI / COCOA BEACH TERRACE & POOL
  {
    const lidoDeck = extrudeWorldPoly(
      LIDO_COCOA_POLYGON,
      -1.35,
      0.34,
      mats.concreteWall,
      cast,
      true,
    );
    group.add(lidoDeck);

    const poolGroup = new THREE.Group();
    poolGroup.position.set(LIDO_COCOA_POOL.x, 0.36, LIDO_COCOA_POOL.z);
    poolGroup.rotation.y = LIDO_COCOA_POOL.yaw;
    const coping = new THREE.Mesh(
      new THREE.BoxGeometry(LIDO_COCOA_POOL.w + 1.4, 0.14, LIDO_COCOA_POOL.d + 1.4),
      mats.travertine,
    );
    coping.receiveShadow = true;
    poolGroup.add(coping);
    const poolWater = new THREE.Mesh(
      new THREE.BoxGeometry(LIDO_COCOA_POOL.w, 0.16, LIDO_COCOA_POOL.d),
      mats.fountainWater,
    );
    poolWater.position.y = 0.04;
    poolGroup.add(poolWater);

    // Striped lido umbrellas along pool deck
    for (let i = 0; i < 6; i++) {
      const ux = -LIDO_COCOA_POOL.w * 0.42 + i * 3.1;
      const uz = LIDO_COCOA_POOL.d * 0.5 + 3.2;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.35, 6), mats.woodDark);
      pole.position.set(ux, 1.18, uz);
      poolGroup.add(pole);
      const umb = new THREE.Mesh(
        new THREE.ConeGeometry(1.55, 0.55, 8),
        mats.umbrellaStripes[i % mats.umbrellaStripes.length],
      );
      umb.position.set(ux, 2.4, uz);
      poolGroup.add(umb);
    }
    group.add(poolGroup);
  }

  // 4. PIAZZA NETTUNO — 7 real OSM parterres, Trident Fountain, semicircular sea belvedere & Chioschi
  let nettunoJet: THREE.Mesh;
  {
    const pn = LUNGOMARE_STATIONS.piazzaNettuno;
    const plazaFloor = extrudeWorldPoly(
      PIAZZA_NETTUNO_POLYGON,
      -0.08,
      pn.plazaY,
      mats.lavaBasalt,
      false,
      true,
    );
    group.add(plazaFloor);

    // All 7 real OSM landscaped garden parterres with travertine curbs & Mediterranean stone pines
    PIAZZA_NETTUNO_PARTERRES.forEach((parterre, idx) => {
      const curb = extrudeWorldPoly(parterre, pn.plazaY, pn.plazaY + 0.28, mats.travertine, false, true);
      const turf = extrudeWorldPoly(parterre, pn.plazaY + 0.28, pn.plazaY + 0.36, mats.grass, false, true);
      group.add(curb, turf);

      // Compute centroid for maritime pine trees inside each parterre
      let cx = 0;
      let cz = 0;
      for (const [x, z] of parterre) {
        cx += x;
        cz += z;
      }
      cx /= parterre.length;
      cz /= parterre.length;

      const natureCollector = getActiveCityNatureCollector();
      for (let t = 0; t < 2; t++) {
        const tx = cx + (t === 0 ? -3.0 : 3.2) * (idx % 2 === 0 ? 1 : -0.7);
        const tz = cz + (t === 0 ? -2.2 : 2.6);
        if (natureCollector) {
          natureCollector.addTreeByHeight('pine', tx, pn.plazaY + 0.34, tz, 9.4 + ((idx + t) % 3) * 0.85, idx * 1.3 + t * 2.1, idx * 7 + t);
          natureCollector.add({
            key: (idx + t) % 2 === 0 ? 'bush_flowers' : 'bush',
            x: tx + (t === 0 ? 1.8 : -1.8),
            y: pn.plazaY + 0.34,
            z: tz + 1.1,
            yaw: idx + t,
            scale: 0.88,
          });
        } else {
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 5.2, 7), mats.pineTrunk);
          trunk.position.set(tx, pn.plazaY + 2.8, tz);
          trunk.castShadow = cast;
          group.add(trunk);
          const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 2.5, 1.75, 10), mats.pineCrown);
          crown.position.set(tx, pn.plazaY + 5.85, tz);
          crown.castShadow = cast;
          group.add(crown);
        }
      }
    });

    // Fontana del Nettuno (exact 1:1 OSM center at 2568.5, -2414.5)
    const fx = PIAZZA_NETTUNO_CENTER.fountainX;
    const fz = PIAZZA_NETTUNO_CENTER.fountainZ;
    const carpet = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.5, 0.06, 28), mats.travertine);
    carpet.position.set(fx, pn.plazaY + 0.02, fz);
    carpet.receiveShadow = true;
    group.add(carpet);

    const fPool = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.9, 0.72, 28), mats.travertine);
    fPool.position.set(fx, pn.plazaY + 0.36, fz);
    fPool.castShadow = cast;
    fPool.receiveShadow = true;
    group.add(fPool);

    const fWater = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, 0.2, 28), mats.fountainWater);
    fWater.position.set(fx, pn.plazaY + 0.66, fz);
    group.add(fWater);

    const fRock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 1), mats.lavaDark);
    fRock.scale.set(1.1, 0.85, 1.1);
    fRock.position.set(fx, pn.plazaY + 1.4, fz);
    group.add(fRock);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 4.8, 8), mats.bronze);
    shaft.position.set(fx, pn.plazaY + 4.1, fz);
    group.add(shaft);
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 0.22), mats.bronze);
    crossbar.position.set(fx, pn.plazaY + 5.5, fz);
    group.add(crossbar);
    for (const tx of [-0.95, 0, 0.95]) {
      const prong = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.45, 6), mats.bronze);
      prong.position.set(fx + tx, pn.plazaY + 6.3, fz);
      group.add(prong);
    }

    nettunoJet = new THREE.Mesh(
      new THREE.ConeGeometry(0.56, 2.6, 12),
      new THREE.MeshStandardMaterial({
        color: 0xdff5ff,
        emissive: 0x6ec3e8,
        emissiveIntensity: 0.32,
        transparent: true,
        opacity: 0.7,
        roughness: 0.16,
      }),
    );
    nettunoJet.position.set(fx, pn.plazaY + 3.1, fz);
    nettunoJet.userData.dynamic = true;
    group.add(nettunoJet);
    circles.push({ x: fx, z: fz, r: 7.2 });

    // Semicircular Piazza Nettuno seaside panoramic belvedere projecting over the Ionian reef
    const bx = PIAZZA_NETTUNO_CENTER.belvedereX;
    const bz = PIAZZA_NETTUNO_CENTER.belvedereZ;
    const br = PIAZZA_NETTUNO_CENTER.belvedereRadius;
    const belv = new THREE.Mesh(
      new THREE.CylinderGeometry(br, br + 0.7, 2.5, 24, 1, false, 0, Math.PI),
      mats.lavaDark,
    );
    belv.position.set(bx, LUNGOMARE_METRICS.promenadeY - 1.15, bz);
    belv.receiveShadow = true;
    group.add(belv);
    const belvTop = new THREE.Mesh(
      new THREE.CylinderGeometry(br - 0.8, br - 0.8, 0.14, 24, 1, false, 0, Math.PI),
      mats.travertine,
    );
    belvTop.position.set(bx, LUNGOMARE_METRICS.promenadeY + 0.08, bz);
    belvTop.receiveShadow = true;
    group.add(belvTop);

    // Classic octagonal Cataniote "Chioschi" (Chiosco Belvedere & Chiosco Piazza Nettuno)
    addCataniaChiosco(
      group,
      PIAZZA_NETTUNO_CENTER.chioscoBelvedereX,
      LUNGOMARE_METRICS.promenadeY,
      PIAZZA_NETTUNO_CENTER.chioscoBelvedereZ,
      mats,
      cast,
      colliders,
    );
    addCataniaChiosco(group, 2562.5, pn.plazaY, -2443.5, mats, cast, colliders);
  }

  // 5. SOLARIUM LAURIA & SOLARIUM NAUTICO WOODEN SUNBATHING DECKS
  for (const sol of LUNGOMARE_SOLARIUMS) {
    const solGrp = new THREE.Group();
    solGrp.position.set(sol.wx, 0, sol.wz);
    solGrp.rotation.y = sol.yaw;

    const deckW = sol.depthSea;
    const lenZ = sol.lengthAlong;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.34, lenZ), mats.woodDeck);
    deck.position.set(0, sol.deckY - 0.17, 0);
    deck.castShadow = cast;
    deck.receiveShadow = true;
    solGrp.add(deck);

    // Entry ramp connecting curved promenade to solarium
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 6.4), mats.woodDeck);
    ramp.position.set(-deckW * 0.5 - 1.3, sol.deckY - 0.18, 0);
    ramp.rotation.z = 0.07;
    solGrp.add(ramp);

    // Timber pilings anchored into volcanic reef
    for (let px = -deckW * 0.5 + 1.4; px <= deckW * 0.5 - 1.0; px += 4.2) {
      for (let pz = -lenZ * 0.45; pz <= lenZ * 0.45; pz += 6.2) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.8, 6), mats.woodDark);
        piling.position.set(px, sol.deckY - 1.5, pz);
        solGrp.add(piling);
      }
    }

    // White wooden changing cabins
    for (let ci = 0; ci < 3; ci++) {
      const cx = -deckW * 0.5 + 2.8 + ci * 3.1;
      const cz = -lenZ * 0.5 + 2.2;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.35, 2.4), mats.beaconWhite);
      cabin.position.set(cx, sol.deckY + 1.18, cz);
      cabin.castShadow = cast;
      solGrp.add(cabin);
      const cRoof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, 2.6), mats.chioscoAwning);
      cRoof.position.set(cx, sol.deckY + 2.42, cz);
      solGrp.add(cRoof);
    }

    // Stainless-steel swimming ladders into the Ionian Sea
    for (const lz of [-lenZ * 0.28, lenZ * 0.24]) {
      for (const railOff of [-0.36, 0.36]) {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.9, 6), mats.steelLadder);
        rail.position.set(deckW * 0.5 + 0.12, sol.deckY - 0.55, lz + railOff);
        solGrp.add(rail);
      }
      for (let r = 0; r < 5; r++) {
        const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), mats.steelLadder);
        rung.rotation.x = Math.PI * 0.5;
        rung.position.set(deckW * 0.5 + 0.12, sol.deckY - 1.55 + r * 0.45, lz);
        solGrp.add(rung);
      }
    }

    // Striped beach umbrellas & sun-loungers
    for (let ui = 0; ui < sol.umbrellaCount; ui++) {
      const col = ui % 2;
      const row = Math.floor(ui / 2);
      const rows = Math.ceil(sol.umbrellaCount / 2);
      const ux = -deckW * 0.5 + 4.8 + col * (deckW - 8.6);
      const uz = -lenZ * 0.34 + (row / Math.max(1, rows - 1)) * (lenZ * 0.68);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.45, 6), mats.woodDark);
      pole.position.set(ux, sol.deckY + 1.22, uz);
      solGrp.add(pole);
      const umb = new THREE.Mesh(
        new THREE.ConeGeometry(1.75, 0.62, 8),
        mats.umbrellaStripes[ui % mats.umbrellaStripes.length],
      );
      umb.position.set(ux, sol.deckY + 2.52, uz);
      umb.castShadow = cast;
      solGrp.add(umb);
      const lounger = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.24, 0.75), mats.beaconWhite);
      lounger.position.set(ux, sol.deckY + 0.18, uz + 1.25);
      solGrp.add(lounger);
    }

    group.add(solGrp);
  }

  // 6. INSTANCED COASTAL LED STREETLAMPS, WOODEN BENCHES & ETNA VOLCANIC CLIFF BOULDERS
  {
    const promLen = polylineLength(LUNGOMARE_PROMENADE_POINTS);
    const lampSamples: ReturnType<typeof samplePolylineAtArcLength>[] = [];
    for (let s = 26; s < promLen - 16; s += 24) {
      const sp = samplePolylineAtArcLength(LUNGOMARE_PROMENADE_POINTS, s);
      lampSamples.push(sp);
    }
    const lampCount = lampSamples.length;
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.13, 5.4, 7);
    const armGeo = new THREE.BoxGeometry(1.35, 0.1, 0.1);
    const bulbGeo = new THREE.BoxGeometry(0.55, 0.22, 0.36);

    const poleInst = new THREE.InstancedMesh(poleGeo, mats.ironRail, lampCount);
    const armInst = new THREE.InstancedMesh(armGeo, mats.ironRail, lampCount);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, mats.lampGlow, lampCount);
    poleInst.frustumCulled = armInst.frustumCulled = bulbInst.frustumCulled = false;

    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const vPos = new THREE.Vector3();
    const vScl = new THREE.Vector3(1, 1, 1);

    lampSamples.forEach((sp, i) => {
      const lx = sp.x - sp.rightX * 1.45;
      const lz = sp.z - sp.rightZ * 1.45;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sp.yaw);

      vPos.set(lx, LUNGOMARE_METRICS.promenadeY + 2.7, lz);
      m4.compose(vPos, q, vScl);
      poleInst.setMatrixAt(i, m4);

      vPos.set(lx - sp.rightX * 0.55, LUNGOMARE_METRICS.promenadeY + 5.35, lz - sp.rightZ * 0.55);
      m4.compose(vPos, q, vScl);
      armInst.setMatrixAt(i, m4);

      vPos.set(lx - sp.rightX * 1.15, LUNGOMARE_METRICS.promenadeY + 5.22, lz - sp.rightZ * 1.15);
      m4.compose(vPos, q, vScl);
      bulbInst.setMatrixAt(i, m4);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    armInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    group.add(poleInst, armInst, bulbInst);

    // Coastal promenade timber benches oriented toward the Ionian Sea
    const benchSamples = lampSamples.filter((_, idx) => idx % 2 === 0);
    const benchGeo = new THREE.BoxGeometry(0.68, 0.45, 2.4);
    const benchInst = new THREE.InstancedMesh(benchGeo, mats.woodDeck, benchSamples.length);
    benchInst.frustumCulled = false;
    benchSamples.forEach((sp, i) => {
      const bx = sp.x + sp.rightX * 0.8 + sp.dirX * 5.0;
      const bz = sp.z + sp.rightZ * 0.8 + sp.dirZ * 5.0;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), sp.yaw);
      vPos.set(bx, LUNGOMARE_METRICS.promenadeY + 0.24, bz);
      m4.compose(vPos, q, vScl);
      benchInst.setMatrixAt(i, m4);
    });
    benchInst.instanceMatrix.needsUpdate = true;
    benchInst.computeBoundingSphere();
    group.add(benchInst);

    // Sculpted Etna volcanic cliff boulders lining the real Ionian coastline
    const rockCount = 155;
    const rockGeo = new THREE.DodecahedronGeometry(3.2, 1);
    const rockInst = new THREE.InstancedMesh(rockGeo, mats.lavaDark, rockCount);
    rockInst.frustumCulled = false;
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const eul = new THREE.Euler();
    let ri = 0;

    for (let i = 0; i < rockCount; i++) {
      const rz = -1755 - (i / rockCount) * 1245 + (rng() - 0.5) * 6;
      const shoreX = coastXAtZ(rz);
      // Keep Li Cuti sandy harbor pocket and Ognina harbor mouth navigable
      if (rz >= -1968 && rz <= -1890) continue;
      if (rz <= -2968 && rz >= -3148) continue;
      const nearNettuno = Math.abs(rz - PIAZZA_NETTUNO_CENTER.belvedereZ) <= 24;
      const nearSolarium = LUNGOMARE_SOLARIUMS.some((s) => Math.abs(rz - s.wz) <= s.lengthAlong * 0.52);
      const minSeaOffset = nearNettuno ? 22.0 : nearSolarium ? 21.0 : 3.4;
      const rx = shoreX + minSeaOffset + rng() * 14.0;
      pos.set(rx, -1.2 + rng() * 0.78, rz);
      eul.set(rng() * 0.6, rng() * Math.PI * 2, rng() * 0.6);
      quat.setFromEuler(eul);
      scl.set(0.75 + rng() * 1.45, 0.34 + rng() * 0.5, 0.8 + rng() * 1.5);
      m4.compose(pos, quat, scl);
      rockInst.setMatrixAt(ri++, m4);
    }
    rockInst.count = ri;
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    group.add(rockInst);
  }

  return {
    group,
    update(_dt: number, elapsed: number) {
      const p = 1.0 + Math.sin(elapsed * 4.1 + 1.2) * 0.09;
      nettunoJet.scale.set(1.0 + Math.cos(elapsed * 5.0) * 0.07, p, 1.0 + Math.sin(elapsed * 4.7) * 0.07);
    },
  };
}

/** Builds a traditional octagonal Cataniote street kiosk ("Chiosco" for seltz, limone e sale). */
function addCataniaChiosco(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  mats: LungomareMaterials,
  cast: boolean,
  colliders: AABB[],
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const counter = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.65, 1.15, 8), mats.travertine);
  counter.position.y = 0.58;
  counter.castShadow = cast;
  g.add(counter);

  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 2.75, 8), mats.glassShop);
  core.position.y = 1.95;
  g.add(core);

  const canopy = new THREE.Mesh(new THREE.ConeGeometry(3.45, 1.45, 8), mats.chioscoAwning);
  canopy.position.y = 3.85;
  canopy.castShadow = cast;
  g.add(canopy);

  const signBand = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, 0.36, 8), mats.lampGlow);
  signBand.position.y = 3.05;
  g.add(signBand);

  parent.add(g);
  colliders.push({ minX: x - 2.8, maxX: x + 2.8, minZ: z - 2.8, maxZ: z + 2.8 });
}
