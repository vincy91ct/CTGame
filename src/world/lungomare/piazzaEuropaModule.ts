import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { mulberry32 } from '../../utils';
import type { LungomareMaterials } from './materials';
import {
  frameGroupPosition,
  makeOBB,
  obbToCollider,
  transformLocalCollider,
  type Point2D,
} from '../orientedFrame';
import {
  BORGHETTO_FRAME,
  BORGHETTO_PIT_CUTOUT_WORLD,
  FONTANA_VELA_CENTER,
  PIAZZA_EUROPA_EAST_POLYGON,
  PIAZZA_EUROPA_ESPLANADE_Y,
  PIAZZA_EUROPA_PARCO_OVEST_POLYGON,
  PIAZZA_SCIASCIA_BASE_Y,
  PIAZZA_SCIASCIA_POLYGON,
  TORRE_SARACENA_CENTER,
  TORRE_SARACENA_TOP_Y,
  BORGHETTO_PIT_Y,
} from './piazzaEuropaLayout';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

function makeOrientedExtrusion(
  outerPoly: readonly Point2D[],
  height: number,
  yBottom: number,
  mat: THREE.Material,
  castShadow: boolean,
  receiveShadow: boolean,
  holePolys?: readonly (readonly Point2D[])[],
): THREE.Mesh {
  const outer2D = outerPoly.map(([wx, wz]) => new THREE.Vector2(wx, -wz));
  if (THREE.ShapeUtils.isClockWise(outer2D)) {
    outer2D.reverse();
  }
  const shape = new THREE.Shape(outer2D);
  if (holePolys) {
    for (const hole of holePolys) {
      const hole2D = hole.map(([wx, wz]) => new THREE.Vector2(wx, -wz));
      if (!THREE.ShapeUtils.isClockWise(hole2D)) {
        hole2D.reverse();
      }
      shape.holes.push(new THREE.Path(hole2D));
    }
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = yBottom;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

/**
 * Rebuilt 1:1 Geographic North Piazza Europa & Punta Europa waterfront module:
 *  1. Piazza Europa West Teardrop Park (umbrella stone pines, roundabout newsstand kiosk, lava curbs)
 *  2. Piazza Europa Main Esplanade with exact Borghetto Europa (-1) open-air pit cutout
 *  3. Fontana della Vela (sculpted Corten multi-sail monument & animated water jets)
 *  4. Torre Saracena volcanic pine mound & 7-part 16th-century Spanish watchtower ("Garitta")
 *  5. Walkable multi-level Borghetto Europa (-1) courtyards, west ramp, NE amphitheater stairs,
 *     Winenot? illuminated bistros, verde pensile sloped garden ribs & Parcheggio Europa portal
 *  6. Seaside Piazza Leonardo Sciascia & Bagnomaria coastal promenade overlooking the Ionian shore
 */
export function buildPiazzaEuropaModule(
  mats: LungomareMaterials,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): { group: THREE.Group; update(dt: number, elapsed: number): void } {
  const group = new THREE.Group();
  group.name = 'lungomare-piazza-europa';
  const cast = !isSoftwareGl;
  const rng = mulberry32(375166);

  // ── 1. PIAZZA EUROPA WEST TEARDROP PARK (PARCO OVEST) ─────────────────────
  {
    const curb = makeOrientedExtrusion(PIAZZA_EUROPA_PARCO_OVEST_POLYGON, 0.34, 0, mats.lavaBasalt, false, true);
    group.add(curb);

    // Slightly inset green lawn cap atop the teardrop island
    const lawn = makeOrientedExtrusion(PIAZZA_EUROPA_PARCO_OVEST_POLYGON, 0.05, 0.32, mats.grass, false, true);
    lawn.scale.set(1, 1, 1);
    group.add(lawn);

    // Pedestrian path stripe bisecting Parco Ovest (Corso Italia -> Viale De Gasperi)
    const walkPath = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 62.0), mats.travertine);
    walkPath.position.set(1633.0, 0.365, -1626.0);
    walkPath.rotation.y = 0.24;
    walkPath.receiveShadow = true;
    group.add(walkPath);

    // Roundabout historic newsstand / kiosk (OSM way 468587000 at 1612.7, -1632.8)
    const kiosk = new THREE.Group();
    kiosk.position.set(1613.8, 0.34, -1632.8);
    kiosk.rotation.y = 0.24;
    const kBase = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.28, 5.2), mats.lavaBasalt);
    kBase.position.y = 0.14;
    const kBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.55, 4.8), mats.stuccoPastels[0]);
    kBody.position.y = 1.55;
    kBody.castShadow = cast;
    const kWindow = new THREE.Mesh(new THREE.BoxGeometry(3.52, 1.15, 3.6), mats.glassShop);
    kWindow.position.y = 1.75;
    const kAwning = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 5.6), mats.chioscoAwning);
    kAwning.position.y = 2.88;
    kAwning.castShadow = cast;
    const kCap = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.32, 5.0), mats.terracottaRoof);
    kCap.position.y = 3.12;
    kiosk.add(kBase, kBody, kWindow, kAwning, kCap);
    group.add(kiosk);
    colliders.push(obbToCollider(makeOBB(1613.8, -1632.8, 2.2, 2.9, 0.24)));

    // Canopy-shaded umbrella stone pines (Pinus pinea) across Parco Ovest + Torre Saracena hillside
    const pineCoords: Array<[number, number, number]> = [
      [1626, -1596, 1.08],
      [1636, -1607, 0.96],
      [1623, -1616, 1.14],
      [1642, -1621, 1.02],
      [1628, -1634, 0.92],
      [1648, -1638, 1.10],
      [1624, -1648, 0.98],
      [1639, -1652, 1.05],
      [1652, -1650, 0.90],
      // Pines flanking Fontana della Vela & Torre Saracena mound
      [1705, -1736, 1.05],
      [1734, -1738, 0.98],
      [1707, -1703, 1.12],
      [1735, -1701, 1.06],
      [1724, -1683, 0.94],
      [1711, -1686, 1.02],
      [1749, -1725, 0.96],
      [1753, -1716, 1.08],
    ];
    const natureCollector = getActiveCityNatureCollector();
    if (natureCollector) {
      for (let i = 0; i < pineCoords.length; i++) {
        const [px, pz, scaleBase] = pineCoords[i];
        const groundY = i >= 11 && i <= 14 ? 1.45 : PIAZZA_EUROPA_ESPLANADE_Y;
        const sc = scaleBase * (0.92 + rng() * 0.16);
        natureCollector.addTreeByHeight('pine', px, groundY, pz, 10.2 * sc, rng() * Math.PI * 2, i + 21);
      }
    } else {
      const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 6.2, 7);
      const crownLowGeo = new THREE.CylinderGeometry(3.4, 1.6, 1.45, 9);
      const crownHighGeo = new THREE.CylinderGeometry(2.6, 3.8, 1.35, 9);

      const trunks = new THREE.InstancedMesh(trunkGeo, mats.pineTrunk, pineCoords.length);
      const crownLows = new THREE.InstancedMesh(crownLowGeo, mats.pineCrown, pineCoords.length);
      const crownHighs = new THREE.InstancedMesh(crownHighGeo, mats.hedge, pineCoords.length);
      trunks.castShadow = cast;
      crownLows.castShadow = cast;
      trunks.frustumCulled = crownLows.frustumCulled = crownHighs.frustumCulled = false;

      const m4 = new THREE.Matrix4();
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const scl = new THREE.Vector3();
      const tint = new THREE.Color();

      for (let i = 0; i < pineCoords.length; i++) {
        const [px, pz, scaleBase] = pineCoords[i];
        const groundY = i >= 11 && i <= 14 ? 1.45 : PIAZZA_EUROPA_ESPLANADE_Y;
        const sc = scaleBase * (0.92 + rng() * 0.16);
        quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);

        pos.set(px, groundY + 3.1 * sc, pz);
        scl.set(sc, sc, sc);
        m4.compose(pos, quat, scl);
        trunks.setMatrixAt(i, m4);

        pos.set(px, groundY + 6.4 * sc, pz);
        m4.compose(pos, quat, scl);
        crownLows.setMatrixAt(i, m4);

        pos.set(px, groundY + 7.5 * sc, pz);
        m4.compose(pos, quat, scl);
        crownHighs.setMatrixAt(i, m4);

        tint.setHSL(0.32 + (rng() - 0.5) * 0.03, 0.36, 0.34 + rng() * 0.12);
        crownLows.setColorAt(i, tint);
        crownHighs.setColorAt(i, tint);
      }
      trunks.instanceMatrix.needsUpdate = true;
      crownLows.instanceMatrix.needsUpdate = true;
      crownHighs.instanceMatrix.needsUpdate = true;
      if (crownLows.instanceColor) crownLows.instanceColor.needsUpdate = true;
      if (crownHighs.instanceColor) crownHighs.instanceColor.needsUpdate = true;
      group.add(trunks, crownLows, crownHighs);
    }
  }

  // ── 2. PIAZZA EUROPA EAST ESPLANADE (WITH SINKING BORGHETTO PIT HOLE) ─────
  {
    // Subterranean structural base collar beneath upper slab perimeter
    const baseSub = makeOrientedExtrusion(
      PIAZZA_EUROPA_EAST_POLYGON,
      0.30,
      0.0,
      mats.lavaBasalt,
      false,
      true,
      [BORGHETTO_PIT_CUTOUT_WORLD],
    );
    group.add(baseSub);

    // Upper travertine plaza deck (y = 0.30 .. 0.36) with real Borghetto (-1) courtyard cutout
    const upperDeck = makeOrientedExtrusion(
      PIAZZA_EUROPA_EAST_POLYGON,
      0.06,
      0.30,
      mats.travertine,
      false,
      true,
      [BORGHETTO_PIT_CUTOUT_WORLD],
    );
    group.add(upperDeck);

    // Landscaped SS114 corner green triangle (OSM way 50037144 east of Fontana della Vela)
    const eastTriangle: readonly Point2D[] = [
      [1745.0, -1736.5],
      [1756.5, -1735.5],
      [1761.0, -1709.5],
      [1748.5, -1711.5],
    ];
    const triLawn = makeOrientedExtrusion(eastTriangle, 0.22, PIAZZA_EUROPA_ESPLANADE_Y, mats.grass, false, true);
    group.add(triLawn);
  }

  // ── 3. FONTANA DELLA VELA (1719.0, -1728.0) ──────────────────────────────
  let velaJetMesh: THREE.Mesh;
  {
    const fx = FONTANA_VELA_CENTER.x;
    const fz = FONTANA_VELA_CENTER.z;
    const r = FONTANA_VELA_CENTER.radius;
    const fGroup = new THREE.Group();
    fGroup.position.set(fx, PIAZZA_EUROPA_ESPLANADE_Y, fz);

    // Outer stepped travertine bench & coping basin
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.55, r + 0.9, 0.32, 32), mats.lavaBasalt);
    plinth.position.y = 0.16;
    plinth.receiveShadow = true;
    fGroup.add(plinth);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(r - 0.15, 0.36, 10, 36), mats.travertine);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.44;
    rim.castShadow = cast;
    fGroup.add(rim);

    const poolFloor = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.35, r - 0.35, 0.12, 32), mats.lavaDark);
    poolFloor.position.y = 0.28;
    fGroup.add(poolFloor);

    const water = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.42, r - 0.42, 0.14, 32), mats.fountainWater);
    water.position.y = 0.44;
    fGroup.add(water);

    // Central volcanic rock plinth + 3 soaring sculpted Corten steel ship-sail ribs
    const prow = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.35, 0.95, 16), mats.lavaBasalt);
    prow.position.y = 0.72;
    prow.castShadow = cast;
    fGroup.add(prow);

    const sailDefs: Array<{ x: number; z: number; rotY: number; h: number; w: number; lean: number }> = [
      { x: 0.0, z: 0.0, rotY: 0.28, h: 6.2, w: 2.35, lean: 0.12 },
      { x: -1.1, z: 0.65, rotY: 0.75, h: 4.8, w: 1.85, lean: -0.10 },
      { x: 1.05, z: -0.55, rotY: -0.34, h: 3.9, w: 1.55, lean: 0.14 },
    ];
    for (const s of sailDefs) {
      const sailShape = new THREE.Shape();
      sailShape.moveTo(-s.w * 0.5, 0);
      sailShape.quadraticCurveTo(-s.w * 0.68, s.h * 0.55, -0.06, s.h);
      sailShape.lineTo(0.14, s.h * 0.96);
      sailShape.quadraticCurveTo(s.w * 0.28, s.h * 0.48, s.w * 0.36, 0);
      sailShape.closePath();

      const sailGeo = new THREE.ExtrudeGeometry(sailShape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
      sailGeo.translate(0, 0, -0.11);
      const sailMesh = new THREE.Mesh(sailGeo, mats.cortenVela);
      sailMesh.position.set(s.x, 1.05, s.z);
      sailMesh.rotation.y = s.rotY;
      sailMesh.rotation.z = s.lean;
      sailMesh.castShadow = cast;
      fGroup.add(sailMesh);
    }

    // Dynamic foaming water jet core
    velaJetMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 2.9, 14),
      new THREE.MeshStandardMaterial({
        color: 0xe6f8ff,
        emissive: 0x69c7eb,
        emissiveIntensity: 0.38,
        transparent: true,
        opacity: 0.72,
        roughness: 0.16,
      }),
    );
    velaJetMesh.position.set(0, 1.85, 0);
    velaJetMesh.userData.dynamic = true;
    fGroup.add(velaJetMesh);

    group.add(fGroup);
    circles.push({ x: fx, z: fz, r: r + 0.3 });
  }

  // ── 4. TORRE SARACENA VOLCANIC MOUND & GARITTA MILITARE SPAGNOLA ───────────
  {
    const mGroup = new THREE.Group();
    mGroup.position.set(TORRE_SARACENA_CENTER.x, 0, TORRE_SARACENA_CENTER.z);
    mGroup.rotation.y = TORRE_SARACENA_CENTER.yaw;

    // 4 stepped elliptical lava-and-grass hill tiers matching torreSaracenaMoundFactor
    const tiers: Array<{ factor: number; yTop: number; mat: THREE.Material }> = [
      { factor: 0.96, yTop: 0.92, mat: mats.grass },
      { factor: 0.78, yTop: 1.54, mat: mats.lavaDark },
      { factor: 0.62, yTop: 2.15, mat: mats.grass },
      { factor: 0.44, yTop: TORRE_SARACENA_TOP_Y, mat: mats.travertine },
    ];
    for (let i = 0; i < tiers.length; i++) {
      const t = tiers[i];
      const tierMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.0, t.yTop, 24), t.mat);
      tierMesh.scale.set(TORRE_SARACENA_CENTER.rx * t.factor, 1, TORRE_SARACENA_CENTER.rz * t.factor);
      tierMesh.position.y = t.yTop * 0.5;
      tierMesh.castShadow = cast;
      tierMesh.receiveShadow = true;
      mGroup.add(tierMesh);
    }

    // 7-Part Garitta Militare Spagnola (16th-century coastal stone watchtower) atop summit y = 2.65m
    const tower = new THREE.Group();
    tower.position.set(0, TORRE_SARACENA_TOP_Y, 0);

    // Part 1: Battered basalt masonry plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.95, 4.8), mats.lavaDark);
    plinth.position.y = 0.475;
    plinth.castShadow = cast;
    plinth.receiveShadow = true;
    tower.add(plinth);

    // Part 2: Main Etna basalt stone shaft
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(4.1, 3.65, 4.1), mats.lavaBasalt);
    shaft.position.y = 0.95 + 1.825;
    shaft.castShadow = cast;
    shaft.receiveShadow = true;
    tower.add(shaft);

    // Part 3: White Syracuse limestone corner quoins
    for (const qx of [-1.92, 1.92]) {
      for (const qz of [-1.92, 1.92]) {
        const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 3.65, 0.46), mats.limestone);
        quoin.position.set(qx, 0.95 + 1.825, qz);
        quoin.castShadow = cast;
        tower.add(quoin);
      }
    }

    // Part 4: Arched limestone doorway portal facing East / Borghetto
    const archFrame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.35, 1.55), mats.limestone);
    archFrame.position.set(2.05, 2.15, 0);
    const doorVoid = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.05, 1.05), mats.woodDark);
    doorVoid.position.set(2.14, 2.0, 0);
    tower.add(archFrame, doorVoid);

    // Part 5: Protruding corbelled upper limestone stringcourse cornice
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.42, 4.55), mats.limestone);
    cornice.position.y = 4.68;
    cornice.castShadow = cast;
    tower.add(cornice);

    // Part 6: Corner crenellated sentry merlons
    for (const mx of [-1.85, 1.85]) {
      for (const mz of [-1.85, 1.85]) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 0.75), mats.limestone);
        merlon.position.set(mx, 5.2, mz);
        tower.add(merlon);
      }
    }

    // Part 7: Sloped terracotta pyramidal hip roof cap
    const roofCap = new THREE.Mesh(new THREE.ConeGeometry(3.25, 1.55, 4), mats.terracottaRoof);
    roofCap.rotation.y = Math.PI / 4;
    roofCap.position.y = 5.65;
    roofCap.castShadow = cast;
    tower.add(roofCap);

    mGroup.add(tower);
    group.add(mGroup);

    colliders.push(obbToCollider(makeOBB(TORRE_SARACENA_CENTER.x, TORRE_SARACENA_CENTER.z, 2.55, 2.55, TORRE_SARACENA_CENTER.yaw)));
  }

  // ── 5. BORGHETTO EUROPA (-1) WALKABLE SUNKEN URBAN VILLAGE & RAMP/STAIRS ───
  {
    const bGroup = new THREE.Group();
    const fPos = frameGroupPosition(BORGHETTO_FRAME);
    bGroup.position.set(fPos.x, 0, fPos.z);
    bGroup.rotation.y = BORGHETTO_FRAME.yaw;

    const addBox = (
      lx: number,
      yBottom: number,
      lz: number,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      castShadow = cast,
      receiveShadow = true,
    ) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(lx, yBottom + h * 0.5, lz);
      m.castShadow = castShadow;
      m.receiveShadow = receiveShadow;
      bGroup.add(m);
      return m;
    };

    const addLocalCollider = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      colliders.push(transformLocalCollider({ minX, maxX, minZ, maxZ }, BORGHETTO_FRAME));
    };

    // A. Sunken (-1) travertine courtyard floors matching BORGHETTO_PIT_CUTOUT_LOCAL
    // Central-North sunken courtyard (lx -12..+16, lz -16..-2)
    addBox(2.0, BORGHETTO_PIT_Y - 0.25, -9.0, 28.4, 0.25, 14.4, mats.travertine, false, true);
    // South-East sunken courtyard (lx -4..+16, lz -2..+14)
    addBox(6.0, BORGHETTO_PIT_Y - 0.25, 6.0, 20.4, 0.25, 16.4, mats.travertine, false, true);
    // Basalt geometric paving ribs across (-1) courtyard floor
    for (let zLine = -13; zLine <= 12; zLine += 4.2) {
      const cx = zLine < -2 ? 2.0 : 6.0;
      const cw = zLine < -2 ? 27.6 : 19.6;
      addBox(cx, BORGHETTO_PIT_Y - 0.02, zLine, cw, 0.03, 0.35, mats.lavaBasalt, false, true);
    }

    // B. Walkable West Access Ramp (lx -26 -> -12 descends 0.36 -> -2.84, lz -10..-4)
    {
      const rampLen = 14.0;
      const drop = PIAZZA_EUROPA_ESPLANADE_Y - BORGHETTO_PIT_Y; // 3.20 m
      const slopeAngle = Math.atan2(drop, rampLen);
      const hypLen = Math.hypot(rampLen, drop);
      const rampSlab = new THREE.Mesh(new THREE.BoxGeometry(hypLen + 0.4, 0.36, 5.8), mats.travertine);
      rampSlab.position.set(-19.0, (PIAZZA_EUROPA_ESPLANADE_Y + BORGHETTO_PIT_Y) * 0.5 - 0.18, -7.0);
      rampSlab.rotation.z = -slopeAngle;
      rampSlab.castShadow = cast;
      rampSlab.receiveShadow = true;
      bGroup.add(rampSlab);

      // Sloped concrete handrails flanking west ramp (lz = -10.15, -3.85)
      for (const rz of [-10.2, -3.8]) {
        const railWall = new THREE.Mesh(new THREE.BoxGeometry(14.4, 1.0, 0.42), mats.concreteWall);
        railWall.position.set(-19.0, (PIAZZA_EUROPA_ESPLANADE_Y + BORGHETTO_PIT_Y) * 0.5 + 0.5, rz);
        railWall.rotation.z = -slopeAngle;
        bGroup.add(railWall);
      }
      addLocalCollider(-26.2, -12.0, -10.4, -9.9);
      addLocalCollider(-26.2, -12.0, -4.1, -3.6);
    }

    // C. Walkable North-East Stepped Grand Amphitheater Stairs (lz -23 -> -16 descends 0.36 -> -2.84, lx 4..10)
    {
      const steps = 14;
      const totalRun = 7.0;
      const runStep = totalRun / steps;
      const riseStep = (PIAZZA_EUROPA_ESPLANADE_Y - BORGHETTO_PIT_Y) / steps;
      for (let s = 0; s < steps; s++) {
        const topY = PIAZZA_EUROPA_ESPLANADE_Y - s * riseStep;
        const stepZ = -23.0 + (s + 0.5) * runStep;
        addBox(7.0, BORGHETTO_PIT_Y - 0.25, stepZ, 5.8, topY - (BORGHETTO_PIT_Y - 0.25), runStep + 0.08, mats.travertine, false, true);
      }
      // Side concrete cheek planters flanking grand stairs
      addBox(3.75, BORGHETTO_PIT_Y, -19.5, 0.55, 3.6, 7.2, mats.concreteWall);
      addBox(10.25, BORGHETTO_PIT_Y, -19.5, 0.55, 3.6, 7.2, mats.concreteWall);
      addLocalCollider(3.5, 4.1, -23.2, -16.0);
      addLocalCollider(9.9, 10.5, -23.2, -16.0);
    }

    // D. Sunken Perimeter Retaining Walls + Upper Glass/Steel Parapet + Solid Colliders
    const wallH = PIAZZA_EUROPA_ESPLANADE_Y - BORGHETTO_PIT_Y + 0.55; // rises cleanly 0.55 m parapet above upper esplanade
    const addPerimeterWall = (cx: number, cz: number, w: number, d: number) => {
      addBox(cx, BORGHETTO_PIT_Y, cz, w, wallH, d, mats.concreteWall);
      // Stainless steel handrail bar above parapet
      addBox(cx, PIAZZA_EUROPA_ESPLANADE_Y + 0.92, cz, Math.max(0.08, w - 0.1), 0.08, Math.max(0.08, d - 0.1), mats.steelLadder, false, false);
      addLocalCollider(cx - w * 0.5, cx + w * 0.5, cz - d * 0.5, cz + d * 0.5);
    };
    // North walls (split cleanly around grand stair mouth lx 4..10)
    addPerimeterWall(-4.0, -16.35, 16.0, 0.7);
    addPerimeterWall(13.2, -16.35, 5.8, 0.7);
    // West walls of central pit (split cleanly around west ramp mouth lz -10..-4)
    addPerimeterWall(-12.35, -13.1, 0.7, 6.2);
    addPerimeterWall(-12.35, -2.9, 0.7, 2.2);
    // Corner connector (lz = -2, lx -12..-4) & West wall of SE pit (lx = -4, lz -2..14)
    addPerimeterWall(-8.0, -2.15, 8.2, 0.7);
    addPerimeterWall(-4.35, 6.0, 0.7, 16.2);
    // South wall (lz = 14.35, lx -4..16)
    addPerimeterWall(6.0, 14.35, 20.4, 0.7);
    // East retaining back wall (lx = 16.4, lz -16..14)
    addBox(16.45, BORGHETTO_PIT_Y, -1.0, 0.9, wallH + 0.25, 30.8, mats.concreteWall);
    addLocalCollider(15.9, 17.0, -16.2, 14.4);

    // E. Lower-Level "-1" Commercial Arcades (Winenot? Bistros, glass bays, timber pergolas, outdoor tables)
    for (const [bz, bw] of [
      [-10.5, 9.2],
      [0.2, 9.8],
      [9.4, 7.6],
    ] as const) {
      // Recessed warm commercial storefront along East wall (lx 13.0..15.9)
      addBox(14.5, BORGHETTO_PIT_Y, bz, 2.8, 3.05, bw, mats.limestone);
      addBox(13.05, BORGHETTO_PIT_Y + 0.15, bz, 0.18, 2.65, bw * 0.86, mats.glassShop, false, false);
      // Timber & dark steel brise-soleil overhang canopy projecting onto (-1) terrace
      addBox(12.2, BORGHETTO_PIT_Y + 3.05, bz, 4.2, 0.24, bw + 0.6, mats.woodDark);
      addLocalCollider(13.0, 16.0, bz - bw * 0.5, bz + bw * 0.5);

      // Outdoor wooden deck + café table/umbrella in courtyard in front of each bistro
      addBox(10.0, BORGHETTO_PIT_Y, bz, 3.8, 0.08, bw * 0.85, mats.woodDeck, false, true);
      const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.08, 12), mats.woodDeck);
      tbl.position.set(10.0, BORGHETTO_PIT_Y + 0.82, bz);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.78, 8), mats.ironRail);
      leg.position.set(10.0, BORGHETTO_PIT_Y + 0.41, bz);
      const umb = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.68, 10), mats.umbrellaStripes[Math.abs(Math.round(bz)) % mats.umbrellaStripes.length]);
      umb.position.set(10.0, BORGHETTO_PIT_Y + 2.45, bz);
      umb.castShadow = cast;
      bGroup.add(tbl, leg, umb);
    }

    // Modernist concrete bridge/archway spanning over central (-1) court waist (lz ~ -2.5)
    addBox(6.0, PIAZZA_EUROPA_ESPLANADE_Y - 0.12, -2.4, 20.6, 0.42, 2.4, mats.travertine);
    addBox(6.0, PIAZZA_EUROPA_ESPLANADE_Y + 0.30, -3.5, 20.2, 0.75, 0.14, mats.steelLadder, false, false);
    addBox(6.0, PIAZZA_EUROPA_ESPLANADE_Y + 0.30, -1.3, 20.2, 0.75, 0.14, mats.steelLadder, false, false);

    // F. Signature Sloped Verde Pensile (Green Roof Garden Ribbed Slope) along East SS114 embankment
    for (let zRib = -13.0; zRib <= 12.0; zRib += 2.8) {
      const grassStrip = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 2.1), mats.grass);
      grassStrip.position.set(20.4, 0.72, zRib);
      grassStrip.rotation.z = -0.18;
      grassStrip.receiveShadow = true;
      bGroup.add(grassStrip);

      const concreteRib = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.45, 0.38), mats.concreteWall);
      concreteRib.position.set(20.4, 0.74, zRib + 1.28);
      concreteRib.rotation.z = -0.18;
      bGroup.add(concreteRib);
    }

    // G. Parcheggio Europa Architectural Entry Portal (South-East terrace lz +17..+22)
    addBox(6.0, PIAZZA_EUROPA_ESPLANADE_Y, 19.2, 13.5, 0.12, 5.2, mats.asphalt, false, true);
    addBox(6.0, PIAZZA_EUROPA_ESPLANADE_Y + 3.4, 19.2, 14.5, 0.42, 5.8, mats.limestone);
    addBox(6.0, PIAZZA_EUROPA_ESPLANADE_Y + 3.55, 16.3, 9.2, 0.55, 0.25, mats.chioscoAwning, false, false);
    for (const px of [-0.6, 12.6]) {
      addBox(px, PIAZZA_EUROPA_ESPLANADE_Y, 16.8, 0.65, 3.4, 0.65, mats.travertine);
      addBox(px, PIAZZA_EUROPA_ESPLANADE_Y, 21.6, 0.65, 3.4, 0.65, mats.travertine);
    }
    addLocalCollider(-0.9, -0.2, 16.4, 22.0);
    addLocalCollider(12.2, 13.0, 16.4, 22.0);

    group.add(bGroup);
  }

  // ── 6. PIAZZA LEONARDO SCIASCIA & BAGNOMARIA SEASIDE PROMENADE ────────────
  {
    // Basalt seawall plinth + travertine coastal belvedere matching PIAZZA_SCIASCIA_POLYGON
    const sciaWall = makeOrientedExtrusion(PIAZZA_SCIASCIA_POLYGON, PIAZZA_SCIASCIA_BASE_Y + 0.85, -0.85, mats.lavaBasalt, false, true);
    group.add(sciaWall);

    const sciaDeck = makeOrientedExtrusion(PIAZZA_SCIASCIA_POLYGON, 0.08, PIAZZA_SCIASCIA_BASE_Y - 0.06, mats.travertine, false, true);
    group.add(sciaDeck);

    // Signature diagonal Bagnomaria green lawn ribbons & red multi-sport court (image_50256abf.png!)
    const lawnStrip1 = new THREE.Mesh(new THREE.BoxGeometry(24.0, 0.12, 12.0), mats.grass);
    lawnStrip1.position.set(1796.0, PIAZZA_SCIASCIA_BASE_Y + 0.06, -1738.0);
    lawnStrip1.rotation.y = 0.56;
    lawnStrip1.receiveShadow = true;
    group.add(lawnStrip1);

    const lawnStrip2 = new THREE.Mesh(new THREE.BoxGeometry(22.0, 0.12, 10.5), mats.grass);
    lawnStrip2.position.set(1816.0, PIAZZA_SCIASCIA_BASE_Y + 0.06, -1768.0);
    lawnStrip2.rotation.y = 0.56;
    lawnStrip2.receiveShadow = true;
    group.add(lawnStrip2);

    const sportCourt = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.10, 10.5), mats.sportCourtRed);
    sportCourt.position.set(1802.0, PIAZZA_SCIASCIA_BASE_Y + 0.07, -1775.0);
    sportCourt.rotation.y = 0.18;
    sportCourt.receiveShadow = true;
    group.add(sportCourt);

    // Bagnomaria timber seaside café pavilion + outdoor pergola
    const bagnomaria = new THREE.Group();
    bagnomaria.position.set(1808.0, PIAZZA_SCIASCIA_BASE_Y, -1712.0);
    bagnomaria.rotation.y = -0.18;
    const bmDeck = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.16, 12.0), mats.woodDeck);
    bmDeck.position.y = 0.08;
    const bmKiosk = new THREE.Mesh(new THREE.BoxGeometry(8.2, 3.2, 5.2), mats.limestone);
    bmKiosk.position.set(-2.5, 1.76, 0);
    bmKiosk.castShadow = cast;
    const bmGlass = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.2, 5.32), mats.glassShop);
    bmGlass.position.set(-2.5, 1.55, 0);
    const bmRoof = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.28, 11.4), mats.woodDark);
    bmRoof.position.set(0, 3.45, 0);
    bmRoof.castShadow = cast;
    bagnomaria.add(bmDeck, bmKiosk, bmGlass, bmRoof);
    group.add(bagnomaria);
    colliders.push(obbToCollider(makeOBB(1805.6, -1712.0, 4.4, 2.9, -0.18)));

    // Coastal seaside balustrade along the eastern edge of Piazza Sciascia + coastal lamp posts
    const seaEdgePts: Point2D[] = [
      [1834.0, -1684.0],
      [1845.2, -1715.0],
      [1837.5, -1755.0],
      [1833.5, -1790.0],
    ];
    for (let i = 0; i < seaEdgePts.length - 1; i++) {
      const [x0, z0] = seaEdgePts[i];
      const [x1, z1] = seaEdgePts[i + 1];
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, segLen), mats.lavaBasalt);
      parapet.position.set((x0 + x1) * 0.5, PIAZZA_SCIASCIA_BASE_Y + 0.42, (z0 + z1) * 0.5);
      parapet.rotation.y = yaw;
      group.add(parapet);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, segLen), mats.steelLadder);
      rail.position.set((x0 + x1) * 0.5, PIAZZA_SCIASCIA_BASE_Y + 1.08, (z0 + z1) * 0.5);
      rail.rotation.y = yaw;
      group.add(rail);

      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 3.4, 8), mats.ironRail);
      lamp.position.set(x0 - 1.2, PIAZZA_SCIASCIA_BASE_Y + 1.7, z0);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.45), mats.lampGlow);
      bulb.position.set(x0 - 1.2, PIAZZA_SCIASCIA_BASE_Y + 3.45, z0);
      group.add(lamp, bulb);
    }
  }

  return {
    group,
    update(_dt: number, elapsed: number) {
      const pulse = 1.0 + Math.sin(elapsed * 3.8) * 0.09;
      velaJetMesh.scale.set(
        1.0 + Math.sin(elapsed * 5.1) * 0.06,
        pulse,
        1.0 + Math.cos(elapsed * 4.4) * 0.06,
      );
    },
  };
}
