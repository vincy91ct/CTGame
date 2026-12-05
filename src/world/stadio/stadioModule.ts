import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AABB, CircleCollider } from '../City';
import { STADIO_ENTRANCES, STADIO_METRICS } from './stadioLayout';
import { STRUCTURE_BY_ID } from '../cataniaRegistry';
import {
  applySpecTransform,
  pushSpecLocalAABB,
  pushSpecLocalCircle,
  specLocalToWorld,
} from '../standaloneMount';
import { createStadioMaterials } from './stadioMaterials';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

/**
 * Modular 3D builder for Stadio Angelo Massimino (Quartiere Cibali, Catania) — True 1:1 Scale.
 * Faithfully models real Google Maps, Street View & 2023-2024 renovation landmarks:
 *  - True 1:1 stadion (capsule) 8-lane sky-blue Mondo track (45m straights, 36.5-48.5m curves) + FIFA 104x61m pitch
 *  - Complete 3D FIFA goals (7.32x2.44m frame + 4-sided mesh nets) + aligned corner flags + modern dugouts
 *  - Seamless continuous 3D stepped concrete bowl (10 tiers, ~244x176m envelope) across Tribuna A, B, Curva Nord & Sud
 *  - Tribuna A (SW Piazza Spedini, Coperta) with 9 steel space-frame trusses, LED soffit, TV gantry & Sky Box
 *  - Tribuna B (NE Via Cifali) with stepped inward-facing "CATANIA" Rossazzurri mosaic
 *  - Curva Nord (NW) + braced steel lattice gantry LED Maxischermo & Curva Sud (SE) + Settore Ospiti screen
 *  - Historic 1937 Piazza Vincenzo Spedini rationalist facade with twin stair towers, colonnade & kiosks
 *  - Continuous split-UV Via Cifali "50 Volti per il Cibali" mural wall
 *  - 4 tapered 4-chord lattice corner floodlight towers aimed at pitch center
 *
 * Batches static opaque meshes by material so the entire stadium renders in ~26 draw calls.
 */

function batchStaticGroup(root: THREE.Group, isSoftwareGl: boolean, groundMats: Set<THREE.Material>): void {
  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const toRemove: THREE.Mesh[] = [];

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData.noBatch) return;
    if (Array.isArray(obj.material)) return;
    if (!obj.geometry) return;

    const geom = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    if (!geom.attributes.normal) geom.computeVertexNormals();
    if (!geom.attributes.uv) {
      const count = geom.attributes.position.count;
      geom.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const key of Object.keys(geom.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        geom.deleteAttribute(key);
      }
    }

    const relMat = invRoot.clone().multiply(obj.matrixWorld);
    geom.applyMatrix4(relMat);

    const list = buckets.get(obj.material) ?? [];
    list.push(geom);
    buckets.set(obj.material, list);
    toRemove.push(obj);
  });

  for (const m of toRemove) {
    m.parent?.remove(m);
    m.geometry.dispose();
  }

  for (const [mat, geos] of buckets.entries()) {
    if (geos.length === 0) continue;
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = !isSoftwareGl && !groundMats.has(mat);
    root.add(mesh);
  }
}

/** Builds a flat horizontal stadion (capsule) geometry on XZ plane with normalized planar UVs. */
function createStadionSurfaceGeo(
  straightHalf: number,
  radius: number,
  y: number,
  arcSegs: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-straightHalf, -radius);
  shape.lineTo(straightHalf, -radius);
  shape.absarc(straightHalf, 0, radius, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(-straightHalf, radius);
  shape.absarc(-straightHalf, 0, radius, Math.PI / 2, Math.PI * 1.5, false);

  const geo = new THREE.ShapeGeometry(shape, arcSegs);
  geo.rotateX(Math.PI / 2);

  const pos = geo.attributes.position;
  const halfW = straightHalf + radius;
  const halfH = radius;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, y);
    uvs[i * 2] = (x + halfW) / (2 * halfW);
    uvs[i * 2 + 1] = 1 - (z + halfH) / (2 * halfH);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  const idx = geo.index;
  if (idx) {
    const arr = idx.array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    idx.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

interface QuadCollector {
  positions: number[];
  uvs: number[];
  addQuad: (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    ua: [number, number],
    ub: [number, number],
    uc: [number, number],
    ud: [number, number],
  ) => void;
  toGeometry: () => THREE.BufferGeometry;
}

function createQuadCollector(): QuadCollector {
  const positions: number[] = [];
  const uvs: number[] = [];

  const pushTri = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    t0: [number, number],
    t1: [number, number],
    t2: [number, number],
  ) => {
    positions.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
    uvs.push(t0[0], t0[1], t1[0], t1[1], t2[0], t2[1]);
  };

  return {
    positions,
    uvs,
    addQuad(a, b, c, d, ua, ub, uc, ud) {
      pushTri(a, b, c, ua, ub, uc);
      pushTri(a, c, d, ua, uc, ud);
    },
    toGeometry() {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.computeVertexNormals();
      return geo;
    },
  };
}

export function buildStadioMassiminoModule(
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): THREE.Group {
  const spec = STRUCTURE_BY_ID.stadio_massimino;
  const mats = createStadioMaterials();
  const root = new THREE.Group();
  root.name = 'stadio-angelo-massimino-module';
  applySpecTransform(root, spec);

  const staticGroup = new THREE.Group();
  staticGroup.name = 'stadio-static-geometry';
  root.add(staticGroup);

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rotY = 0,
    rotX = 0,
    rotZ = 0,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rotY || rotX || rotZ) {
      m.rotation.order = 'YXZ';
      m.rotation.set(rotX, rotY, rotZ);
    }
    parent.add(m);
    return m;
  };

  const addStrut = (
    parent: THREE.Object3D,
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    thickness: number,
    mat: THREE.Material,
  ) => {
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 0.01) return;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, len, thickness), mat);
    mesh.position.copy(p0).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    parent.add(mesh);
  };

  const pushAABB = (lx: number, lz: number, w: number, d: number) => {
    pushSpecLocalAABB(colliders, spec, lx, lz, w, d);
  };

  const S = STADIO_METRICS.straightHalf;          // 45.0 m
  const rTrackIn = STADIO_METRICS.trackInnerR;    // 36.5 m
  const rTrackOut = STADIO_METRICS.trackOuterR;   // 48.5 m
  const rBowlIn = STADIO_METRICS.bowlInnerR;      // 50.5 m
  const rBowlOut = STADIO_METRICS.bowlOuterR;     // 73.5 m
  const rWallOut = STADIO_METRICS.bowlWallOuterR; // 76.0 m

  const numTiers = 10;
  const baseSeatY = 1.65;
  const topSeatY = 14.45;
  const stepH = (topSeatY - baseSeatY) / numTiers; // 1.28 m per visible macro-gradone
  const stepD = (rBowlOut - rBowlIn) / numTiers;   // 2.30 m per tier
  const wallTopY = topSeatY + 1.35;                // 15.8 m outer rim height

  // =========================================================================
  // 1. OVAL STADIUM APRON, SW PIAZZA SPEDINI FORECOURT & NE VIA CIFALI PROMENADE
  // =========================================================================
  const arcSegs = isSoftwareGl ? 20 : 32;
  const ovalApron = new THREE.Mesh(
    createStadionSurfaceGeo(S, rWallOut + 1.4, 0.14, arcSegs),
    mats.apronAsphalt,
  );
  staticGroup.add(ovalApron);

  // SW Piazza Vincenzo Spedini paved Sicilian basolato forecourt (-Z)
  addBox(staticGroup, 86, 0.24, 11.5, 0, 0.10, -81.0, mats.piazzaStone);
  // NE Via Cifali sidewalk promenade (+Z)
  addBox(staticGroup, 102, 0.24, 5.2, 0, 0.10, 78.6, mats.sidewalkCurb);

  // =========================================================================
  // 2. TRUE 1:1 400M SKY-BLUE ATHLETICS TRACK, INFIELD TURF & HYBRID FIFA PITCH
  // =========================================================================
  const trackMesh = new THREE.Mesh(
    createStadionSurfaceGeo(S, rTrackOut, 0.27, arcSegs),
    mats.trackMat,
  );
  staticGroup.add(trackMesh);

  // Emerald infield turf capsule inside track
  const infieldMesh = new THREE.Mesh(
    createStadionSurfaceGeo(S, rTrackIn, 0.30, arcSegs),
    mats.infieldTurfMat,
  );
  staticGroup.add(infieldMesh);

  // Hybrid mowed FIFA pitch plane (104m x 61m)
  const pitchMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(STADIO_METRICS.pitchW, STADIO_METRICS.pitchD),
    mats.pitchMat,
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.set(0, 0.33, 0);
  staticGroup.add(pitchMesh);

  const goalLineX = STADIO_METRICS.pitchW * 0.5 * (1 - 2 * STADIO_METRICS.pitchPadXRatio);
  const touchLineZ = STADIO_METRICS.pitchD * 0.5 * (1 - 2 * STADIO_METRICS.pitchPadZRatio);

  // Complete 3D Regulation Football Goals (7.32 m wide x 2.44 m high)
  const postGeoV = new THREE.CylinderGeometry(0.08, 0.08, 2.52, 8);
  const crossbarGeo = new THREE.CylinderGeometry(0.08, 0.08, 7.46, 8);
  crossbarGeo.rotateX(Math.PI / 2);

  for (const dir of [-1, 1] as const) {
    const gx = dir * goalLineX;
    const goalW = 7.32;
    const goalH = 2.48;
    const goalD = 2.25;
    const baseY = 0.33;

    const leftPost = new THREE.Mesh(postGeoV, mats.goalPostWhite);
    leftPost.position.set(gx, baseY + goalH * 0.5, -goalW * 0.5);
    staticGroup.add(leftPost);

    const rightPost = new THREE.Mesh(postGeoV, mats.goalPostWhite);
    rightPost.position.set(gx, baseY + goalH * 0.5, goalW * 0.5);
    staticGroup.add(rightPost);

    const crossbar = new THREE.Mesh(crossbarGeo, mats.goalPostWhite);
    crossbar.position.set(gx, baseY + goalH, 0);
    staticGroup.add(crossbar);

    for (const sz of [-goalW * 0.5, goalW * 0.5]) {
      addStrut(
        staticGroup,
        new THREE.Vector3(gx, baseY + goalH, sz),
        new THREE.Vector3(gx + dir * goalD, baseY + goalH * 0.9, sz),
        0.07,
        mats.goalPostWhite,
      );
      addStrut(
        staticGroup,
        new THREE.Vector3(gx + dir * goalD, baseY + goalH * 0.9, sz),
        new THREE.Vector3(gx + dir * (goalD + 0.35), baseY + 0.05, sz),
        0.07,
        mats.goalPostWhite,
      );
      addBox(staticGroup, goalD + 0.35, 0.07, 0.07, gx + dir * ((goalD + 0.35) * 0.5), baseY + 0.05, sz, mats.goalPostWhite);
    }
    addBox(staticGroup, 0.07, 0.07, goalW, gx + dir * (goalD + 0.35), baseY + 0.05, 0, mats.goalPostWhite);
    addBox(staticGroup, 0.07, 0.07, goalW, gx + dir * goalD, baseY + goalH * 0.9, 0, mats.goalPostWhite);

    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(goalW, goalH * 0.96), mats.goalNetMat);
    backNet.position.set(gx + dir * (goalD + 0.16), baseY + goalH * 0.46, 0);
    backNet.rotation.order = 'YXZ';
    backNet.rotation.y = Math.PI / 2;
    backNet.rotation.x = dir * 0.12;
    backNet.userData.noBatch = true;
    root.add(backNet);

    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(goalD, goalW), mats.goalNetMat);
    topNet.position.set(gx + dir * (goalD * 0.5), baseY + goalH * 0.96, 0);
    topNet.rotation.x = -Math.PI / 2;
    topNet.userData.noBatch = true;
    root.add(topNet);

    for (const sz of [-goalW * 0.5, goalW * 0.5]) {
      const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(goalD + 0.2, goalH * 0.96), mats.goalNetMat);
      sideNet.position.set(gx + dir * (goalD * 0.52), baseY + goalH * 0.48, sz);
      sideNet.userData.noBatch = true;
      root.add(sideNet);
    }
  }
  postGeoV.dispose();
  crossbarGeo.dispose();

  // 4 Corner Flags aligned precisely to painted FIFA corner arcs
  for (const cx of [-goalLineX, goalLineX]) {
    for (const cz of [-touchLineZ, touchLineZ]) {
      addBox(staticGroup, 0.06, 1.55, 0.06, cx, 1.12, cz, mats.goalPostWhite);
      addBox(
        staticGroup,
        0.56,
        0.36,
        0.04,
        cx + (cx < 0 ? 0.28 : -0.28),
        1.72,
        cz,
        cx < 0 ? mats.rossazzurriRed : mats.rossazzurriBlue,
      );
    }
  }

  // 2 Modern Team Dugout Benches along Tribuna A touchline (-Z, between -27.2m touchline and -36.5m track)
  for (const bx of [-16.5, 16.5]) {
    addBox(staticGroup, 9.6, 0.14, 1.95, bx, 0.38, -33.2, mats.concreteDark);
    for (const ribX of [-4.6, -1.55, 1.55, 4.6]) {
      addBox(staticGroup, 0.08, 1.88, 0.12, bx + ribX, 1.32, -34.1, mats.steelDark);
      addBox(staticGroup, 0.08, 0.1, 1.85, bx + ribX, 2.24, -33.22, mats.steelDark, 0, -0.14);
    }
    addBox(staticGroup, 9.0, 0.5, 0.58, bx, 0.72, -33.48, bx < 0 ? mats.rossazzurriBlue : mats.rossazzurriRed);
    addBox(staticGroup, 9.0, 0.6, 0.14, bx, 1.14, -33.76, bx < 0 ? mats.rossazzurriRed : mats.rossazzurriBlue);
    const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 1.85), mats.safetyGlass);
    backGlass.position.set(bx, 1.32, -34.12);
    backGlass.userData.noBatch = true;
    root.add(backGlass);
    const roofGlass = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 1.88), mats.safetyGlass);
    roofGlass.position.set(bx, 2.22, -33.22);
    roofGlass.rotation.x = -Math.PI / 2 - 0.14;
    roofGlass.userData.noBatch = true;
    root.add(roofGlass);
  }

  // Perimeter LED Advertising Boards along infield border (clear of North Tunnel & South Gate!)
  const nGap = STADIO_ENTRANCES.northTunnel.halfW; // 5.5
  const sGap = STADIO_ENTRANCES.southGate.halfW;   // 4.5
  const northLedHalfW = 45.0 - nGap;
  const southLedHalfW = 45.0 - sGap;
  addBox(staticGroup, northLedHalfW, 1.04, 0.26, -(nGap + northLedHalfW * 0.5), 0.82, -35.8, mats.ledBoardMat);
  addBox(staticGroup, northLedHalfW, 1.04, 0.26, nGap + northLedHalfW * 0.5, 0.82, -35.8, mats.ledBoardMat);
  addBox(staticGroup, southLedHalfW, 1.04, 0.26, -(sGap + southLedHalfW * 0.5), 0.82, 35.8, mats.ledBoardMat);
  addBox(staticGroup, southLedHalfW, 1.04, 0.26, sGap + southLedHalfW * 0.5, 0.82, 35.8, mats.ledBoardMat);
  addBox(staticGroup, 0.26, 1.04, 52.0, -56.5, 0.82, 0, mats.ledBoardMat);
  addBox(staticGroup, 0.26, 1.04, 52.0, 56.5, 0.82, 0, mats.ledBoardMat);

  // =========================================================================
  // 3. CONTINUOUS 3D STEPPED BOWL BUILDER (STRAIGHT TRIBUNAS + CURVED CURVAS)
  // =========================================================================
  const buildStraightTribuna = (
    side: -1 | 1, // -1 = Tribuna A (SW -Z), +1 = Tribuna B (NE +Z)
    gapHalfW: number,
    isMosaic: boolean,
  ) => {
    const concreteQ = createQuadCollector();
    const seatsQ = createQuadCollector();
    const upperStartTier = 3; // y = 1.65 + 3*1.28 = 5.49 m -> cleanly above 4.8 m tunnel ceiling!

    const addStraightTierSpan = (t: number, x0: number, x1: number) => {
      const r0 = rBowlIn + t * stepD;
      const r1 = rBowlIn + (t + 1) * stepD;
      const y0 = baseSeatY + t * stepH;
      const y1 = baseSeatY + (t + 1) * stepH;
      const z0 = side * r0;
      const z1 = side * r1;

      const uLen = (x1 - x0) / 10;
      if (side === -1) {
        concreteQ.addQuad(
          [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
          [0, 0], [uLen, 0], [uLen, 1], [0, 1],
        );
        concreteQ.addQuad(
          [x0, y1, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1],
          [0, 0], [0, 1], [uLen, 1], [uLen, 0],
        );
        const v0 = t / numTiers;
        const v1 = (t + 1) / numTiers;
        const u0 = (x0 + S) / (2 * S);
        const u1 = (x1 + S) / (2 * S);
        seatsQ.addQuad(
          [x0, y0 + 0.14, z0 + 0.04],
          [x1, y0 + 0.14, z0 + 0.04],
          [x1, y1 + 0.06, z1 + 0.04],
          [x0, y1 + 0.06, z1 + 0.04],
          [u0, v0], [u1, v0], [u1, v1], [u0, v1],
        );
      } else {
        concreteQ.addQuad(
          [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0],
          [0, 0], [uLen, 0], [uLen, 1], [0, 1],
        );
        concreteQ.addQuad(
          [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0],
          [0, 0], [0, 1], [uLen, 1], [uLen, 0],
        );
        const v0 = t / numTiers;
        const v1 = (t + 1) / numTiers;
        const uLeft = (S - x1) / (2 * S);
        const uRight = (S - x0) / (2 * S);
        seatsQ.addQuad(
          [x1, y0 + 0.14, z0 - 0.04],
          [x0, y0 + 0.14, z0 - 0.04],
          [x0, y1 + 0.06, z1 - 0.04],
          [x1, y1 + 0.06, z1 - 0.04],
          [uLeft, v0], [uRight, v0], [uRight, v1], [uLeft, v1],
        );
      }
    };

    for (let t = 0; t < numTiers; t++) {
      if (t < upperStartTier) {
        addStraightTierSpan(t, -S, -gapHalfW);
        addStraightTierSpan(t, gapHalfW, S);
      } else {
        addStraightTierSpan(t, -S, S);
      }
    }

    staticGroup.add(new THREE.Mesh(concreteQ.toGeometry(), mats.concreteDark));
    staticGroup.add(
      new THREE.Mesh(
        seatsQ.toGeometry(),
        isMosaic ? mats.seatsTribunaBMosaic : mats.seatsRossazzurri,
      ),
    );

    // Front concrete parapet + Rossazzurri coping + safety glass along track
    const wingW = S - gapHalfW;
    const wingCX = gapHalfW + wingW * 0.5;
    for (const sgn of [-1, 1] as const) {
      addBox(staticGroup, wingW, 1.65, 0.65, sgn * wingCX, 0.96, side * (rBowlIn - 0.3), mats.concreteDark);
      addBox(
        staticGroup,
        wingW,
        0.28,
        0.74,
        sgn * wingCX,
        1.88,
        side * (rBowlIn - 0.3),
        side === -1 ? mats.rossazzurriBlue : mats.rossazzurriRed,
      );
      const barrierGlass = new THREE.Mesh(new THREE.PlaneGeometry(wingW - 0.3, 1.05), mats.safetyGlass);
      barrierGlass.position.set(sgn * wingCX, 2.52, side * (rBowlIn - 0.3));
      barrierGlass.userData.noBatch = true;
      root.add(barrierGlass);

      // Solid structural under-deck concrete mass behind wings
      addBox(
        staticGroup,
        wingW,
        wallTopY,
        rWallOut - rBowlOut + 4.8,
        sgn * wingCX,
        wallTopY * 0.5,
        side * (rBowlOut - 0.2),
        mats.concrete1937,
      );
    }

    // Upper bridge structural concrete mass spanning cleanly OVER the walk-in tunnel/gate
    const tunnelW = gapHalfW * 2;
    const bridgeBottomY = side === -1 ? 4.95 : 4.65;
    const bridgeH = wallTopY - bridgeBottomY;
    addBox(
      staticGroup,
      tunnelW + 0.6,
      bridgeH,
      rWallOut - rBowlOut + 4.8,
      0,
      bridgeBottomY + bridgeH * 0.5,
      side * (rBowlOut - 0.2),
      mats.concrete1937,
    );

    // Top rear concourse parapet rim
    addBox(staticGroup, S * 2, 1.35, 2.2, 0, topSeatY + 0.68, side * (rBowlOut + 1.1), mats.concrete1937);
    addBox(staticGroup, S * 2, 0.3, 2.5, 0, wallTopY + 0.1, side * (rBowlOut + 1.1), mats.concreteDark);

    // Recessed vomitoria spectator portals
    for (const vx of [-26.0, 26.0]) {
      addBox(staticGroup, 4.0, 2.8, 1.3, vx, 4.2, side * (rBowlIn + 4.8), mats.steelDark);
      addBox(staticGroup, 4.5, 0.32, 1.45, vx, 5.75, side * (rBowlIn + 4.8), mats.concrete1937);
    }
  };

  buildStraightTribuna(-1, nGap, false); // Tribuna A (SW Piazza Spedini)
  buildStraightTribuna(1, sGap, true);   // Tribuna B (NE Via Cifali, "CATANIA" mosaic)

  // Seamless Curved 3D Stepped Bowl for Curva Nord (NW +X) & Curva Sud (SE -X)
  const buildCurva = (side: -1 | 1) => {
    const cx = side * S;
    const startA = side === 1 ? -Math.PI * 0.5 : Math.PI * 0.5;
    const endA = side === 1 ? Math.PI * 0.5 : Math.PI * 1.5;
    const segs = isSoftwareGl ? 18 : 26;

    const concreteDarkQ = createQuadCollector();
    const concrete1937Q = createQuadCollector();
    const seatsQ = createQuadCollector();
    const copingQ = createQuadCollector();

    const pt = (r: number, a: number, y: number): [number, number, number] => [
      cx + r * Math.cos(a),
      y,
      r * Math.sin(a),
    ];

    for (let i = 0; i < segs; i++) {
      const a0 = startA + ((endA - startA) * i) / segs;
      const a1 = startA + ((endA - startA) * (i + 1)) / segs;
      const aMid = (a0 + a1) * 0.5;
      const u0 = (i / segs) * 5;
      const u1 = ((i + 1) / segs) * 5;

      const rParIn = rBowlIn - 0.5;
      concreteDarkQ.addQuad(
        pt(rParIn, a0, 0.2), pt(rParIn, a1, 0.2), pt(rParIn, a1, baseSeatY), pt(rParIn, a0, baseSeatY),
        [u0, 0], [u1, 0], [u1, 1], [u0, 1],
      );
      copingQ.addQuad(
        pt(rParIn, a0, baseSeatY + 0.08),
        pt(rParIn, a1, baseSeatY + 0.08),
        pt(rBowlIn, a1, baseSeatY + 0.08),
        pt(rBowlIn, a0, baseSeatY + 0.08),
        [u0, 0], [u1, 0], [u1, 1], [u0, 1],
      );

      for (let t = 0; t < numTiers; t++) {
        const r0 = rBowlIn + t * stepD;
        const r1 = rBowlIn + (t + 1) * stepD;
        const y0 = baseSeatY + t * stepH;
        const y1 = baseSeatY + (t + 1) * stepH;
        const v0 = t / numTiers;
        const v1 = (t + 1) / numTiers;

        concreteDarkQ.addQuad(
          pt(r0, a0, y0), pt(r0, a1, y0), pt(r0, a1, y1), pt(r0, a0, y1),
          [u0, 0], [u1, 0], [u1, 1], [u0, 1],
        );
        concreteDarkQ.addQuad(
          pt(r0, a0, y1), pt(r0, a1, y1), pt(r1, a1, y1), pt(r1, a0, y1),
          [u0, 0], [u1, 0], [u1, 1], [u0, 1],
        );
        seatsQ.addQuad(
          pt(r0 - 0.04, a0, y0 + 0.14),
          pt(r0 - 0.04, a1, y0 + 0.14),
          pt(r1 - 0.04, a1, y1 + 0.06),
          pt(r1 - 0.04, a0, y1 + 0.06),
          [u0, v0], [u1, v0], [u1, v1], [u0, v1],
        );
      }

      // Top rim walkway + exterior curved 1937 rationalist shell wall
      concrete1937Q.addQuad(
        pt(rBowlOut, a0, topSeatY),
        pt(rBowlOut, a1, topSeatY),
        pt(rBowlOut, a1, wallTopY),
        pt(rBowlOut, a0, wallTopY),
        [u0, 0], [u1, 0], [u1, 1], [u0, 1],
      );
      concreteDarkQ.addQuad(
        pt(rBowlOut, a0, wallTopY),
        pt(rBowlOut, a1, wallTopY),
        pt(rWallOut, a1, wallTopY),
        pt(rWallOut, a0, wallTopY),
        [u0, 0], [u1, 0], [u1, 1], [u0, 1],
      );
      concrete1937Q.addQuad(
        pt(rWallOut, a1, 0.2),
        pt(rWallOut, a0, 0.2),
        pt(rWallOut, a0, wallTopY),
        pt(rWallOut, a1, wallTopY),
        [u1, 0], [u0, 0], [u0, 1], [u1, 1],
      );

      if (i % 2 === 1) {
        const fx = cx + (rWallOut + 0.45) * Math.cos(aMid);
        const fz = (rWallOut + 0.45) * Math.sin(aMid);
        const yaw = Math.atan2(-Math.cos(aMid), -Math.sin(aMid));
        addBox(staticGroup, 0.9, wallTopY + 0.5, 1.25, fx, (wallTopY + 0.5) * 0.5, fz, mats.concreteDark, yaw);
      }

      if (i === Math.floor(segs * 0.28) || i === Math.floor(segs * 0.72)) {
        const vr = rBowlIn + 5.2;
        const vx = cx + vr * Math.cos(aMid);
        const vz = vr * Math.sin(aMid);
        const yaw = Math.atan2(-Math.cos(aMid), -Math.sin(aMid));
        addBox(staticGroup, 4.0, 2.8, 1.3, vx, 4.4, vz, mats.steelDark, yaw);
        addBox(staticGroup, 4.5, 0.32, 1.45, vx, 5.95, vz, mats.concrete1937, yaw);
      }
    }

    staticGroup.add(new THREE.Mesh(concreteDarkQ.toGeometry(), mats.concreteDark));
    staticGroup.add(new THREE.Mesh(concrete1937Q.toGeometry(), mats.concrete1937));
    staticGroup.add(new THREE.Mesh(seatsQ.toGeometry(), mats.seatsRossazzurri));
    staticGroup.add(
      new THREE.Mesh(copingQ.toGeometry(), side === 1 ? mats.rossazzurriRed : mats.rossazzurriBlue),
    );
  };

  buildCurva(1);  // Curva Nord (NW +X)
  buildCurva(-1); // Curva Sud (SE -X)

  // Settore Ospiti transparent security divider screen in Curva Sud / Tribuna B transition (-X, +Z)
  {
    const ang = Math.PI * 0.62;
    const rMid = (rBowlIn + rBowlOut) * 0.5;
    const gx = -S + rMid * Math.cos(ang);
    const gz = rMid * Math.sin(ang);
    const yaw = Math.atan2(Math.sin(ang), -Math.cos(ang));
    const ospGlass = new THREE.Mesh(new THREE.PlaneGeometry(rBowlOut - rBowlIn, 3.0), mats.safetyGlass);
    ospGlass.position.set(gx, 9.2, gz);
    ospGlass.rotation.order = 'YXZ';
    ospGlass.rotation.y = yaw;
    ospGlass.userData.noBatch = true;
    root.add(ospGlass);
    for (const frac of [0.1, 0.5, 0.9]) {
      const rP = rBowlIn + (rBowlOut - rBowlIn) * frac;
      const yP = baseSeatY + (topSeatY - baseSeatY) * frac + 1.5;
      addBox(staticGroup, 0.16, 3.0, 0.16, -S + rP * Math.cos(ang), yP, rP * Math.sin(ang), mats.steelDark);
    }
  }

  // =========================================================================
  // 4. ILLUMINATED ROSSAZZURRI WALK-IN TUNNEL (SW PIAZZA SPEDINI) & NE SERVICE GATE
  // =========================================================================
  const northTunnelW = nGap * 2;
  addBox(staticGroup, northTunnelW - 0.6, 0.08, 40.0, 0, 0.26, -59.5, mats.infieldTurfMat);
  addBox(staticGroup, northTunnelW + 0.8, 0.38, 30.0, 0, 4.95, -63.0, mats.concreteDark);
  for (const lz of [-73.5, -68.0, -62.5, -57.0, -51.5]) {
    addBox(staticGroup, northTunnelW - 1.5, 0.14, 0.65, 0, 4.72, lz, mats.floodlightLed);
  }
  for (const side of [-1, 1] as const) {
    const wx = side * (nGap + 0.18);
    addBox(staticGroup, 0.36, 4.75, 29.8, wx, 2.52, -63.0, mats.concrete1937);
    addBox(staticGroup, 0.42, 0.58, 29.2, wx, 2.9, -63.0, mats.rossazzurriRed);
    addBox(staticGroup, 0.42, 0.58, 29.2, wx, 2.24, -63.0, mats.rossazzurriBlue);
  }
  addBox(staticGroup, northTunnelW + 1.1, 0.78, 0.82, 0, 5.14, -48.2, mats.rossazzurriBlue);
  addBox(staticGroup, northTunnelW + 1.1, 0.38, 0.86, 0, 4.62, -48.2, mats.rossazzurriRed);

  const southGateW = sGap * 2;
  addBox(staticGroup, southGateW - 0.5, 0.08, 32.0, 0, 0.26, 62.0, mats.apronAsphalt);
  addBox(staticGroup, southGateW + 0.6, 0.34, 29.0, 0, 4.62, 63.0, mats.concreteDark);
  for (const lz of [53.5, 62.5, 71.5]) {
    addBox(staticGroup, southGateW - 1.4, 0.12, 0.55, 0, 4.4, lz, mats.floodlightLed);
  }
  for (const side of [-1, 1] as const) {
    const wx = side * (sGap + 0.18);
    addBox(staticGroup, 0.34, 4.45, 28.8, wx, 2.38, 63.0, mats.concrete1937);
    addBox(staticGroup, 0.40, 0.42, 28.2, wx, 2.45, 63.0, mats.rossazzurriBlue);
  }

  // =========================================================================
  // 5. TRIBUNA A COPERTA: SKY BOX / TRIBUNA ÉLITE + CANTILEVERED ROOF CANOPY
  // =========================================================================
  const skyBoxW = 54;
  addBox(staticGroup, skyBoxW, 4.2, 5.2, 0, topSeatY + 2.1, -73.0, mats.concreteDark);
  addBox(staticGroup, skyBoxW - 1.8, 3.0, 0.36, 0, topSeatY + 2.25, -70.35, mats.skyBoxGlass);
  addBox(staticGroup, skyBoxW - 3.2, 0.18, 0.5, 0, topSeatY + 3.5, -70.7, mats.floodlightLed);
  for (let mx = -24; mx <= 24; mx += 4.8) {
    addBox(staticGroup, 0.24, 3.15, 0.48, mx, topSeatY + 2.25, -70.3, mats.steelDark);
  }
  addBox(staticGroup, skyBoxW + 0.8, 0.32, 0.5, 0, topSeatY + 4.22, -70.25, mats.rossazzurriBlue);

  // Iconic massive cantilevered Tribuna A roof canopy (matches real ~96m x 26m aerial profile!)
  const canopyW = 96;
  const canopyD = 26.5;
  const canopyY = 23.4;
  const canopyZ = -64.5;
  const canopySlopeX = 0.075;

  addBox(staticGroup, canopyW, 0.56, canopyD, 0, canopyY, canopyZ, mats.roofWhite, 0, canopySlopeX);
  addBox(staticGroup, canopyW - 0.8, 0.18, canopyD - 0.8, 0, canopyY - 0.36, canopyZ, mats.canopyUnderside, 0, canopySlopeX);

  const leadZ = canopyZ + canopyD * 0.5;
  const leadY = canopyY - Math.sin(canopySlopeX) * (canopyD * 0.5);
  addBox(staticGroup, canopyW + 0.5, 0.64, 0.48, 0, leadY - 0.16, leadZ + 0.12, mats.rossazzurriBlue);
  addBox(staticGroup, canopyW + 0.5, 0.46, 0.48, 0, leadY - 0.68, leadZ + 0.12, mats.rossazzurriRed);

  for (const lx of [-34, -18, -6, 6, 18, 34]) {
    addBox(staticGroup, 8.6, 0.16, 0.36, lx, leadY - 0.62, leadZ - 1.2, mats.floodlightLed);
  }
  addBox(staticGroup, 14.5, 0.96, 1.5, 0, leadY - 1.3, leadZ - 1.6, mats.steelDark);
  addBox(staticGroup, 13.4, 0.52, 0.24, 0, leadY - 1.2, leadZ - 0.8, mats.skyBoxGlass);

  // 9 Exposed 3D Triangular Steel Space-Frame Cantilever Trusses + Rear Structural Masts
  const trussXs = [-44, -33, -22, -11, 0, 11, 22, 33, 44];
  for (const rx of trussXs) {
    if (Math.abs(rx) > 6.5) {
      addBox(staticGroup, 0.9, 25.8, 1.35, rx, 12.9, -76.5, mats.concrete1937);
    }
    const rearZ = canopyZ - canopyD * 0.5 + 0.5;
    const rearY = canopyY + Math.sin(canopySlopeX) * (canopyD * 0.5);
    const mastTop = new THREE.Vector3(rx, rearY + 4.4, rearZ);
    const mastBase = new THREE.Vector3(rx, rearY - 0.25, rearZ);
    const midChord = new THREE.Vector3(rx, canopyY + 0.55, canopyZ + 2.0);
    const frontTip = new THREE.Vector3(rx, leadY + 0.2, leadZ - 0.25);

    addStrut(staticGroup, mastBase, mastTop, 0.42, mats.steelDark);
    addStrut(staticGroup, mastTop, frontTip, 0.30, mats.steelDark);
    addStrut(staticGroup, mastBase, frontTip, 0.34, mats.steelDark);
    addStrut(staticGroup, new THREE.Vector3(rx, rearY + 2.2, rearZ), midChord, 0.20, mats.steelDark);
    addStrut(staticGroup, new THREE.Vector3(rx, rearY + 0.4, rearZ + 7.4), new THREE.Vector3(rx, rearY + 3.0, rearZ + 7.4), 0.20, mats.steelDark);
  }

  // =========================================================================
  // 6. HISTORIC 1937 PIAZZA VINCENZO SPEDINI RATIONALIST ENTRANCE FACADE
  // =========================================================================
  const facadeZ = -78.4;
  const facadeHalfW = 42.0;
  const facadeWingW = facadeHalfW - nGap; // 36.5 m per wing
  const facadeWingCX = nGap + facadeWingW * 0.5;

  for (const side of [-1, 1] as const) {
    addBox(staticGroup, facadeWingW, 9.6, 1.8, side * facadeWingCX, 4.8, facadeZ, mats.concrete1937);
    addBox(staticGroup, facadeWingW + 0.5, 0.65, 2.2, side * facadeWingCX, 9.8, facadeZ, mats.concreteDark);

    // Iconic 1937 Rationalist flanking stair tower (Torre Scalare)
    const towerX = side * 40.5;
    addBox(staticGroup, 5.6, 14.2, 4.6, towerX, 7.1, facadeZ + 0.4, mats.concrete1937);
    addBox(staticGroup, 6.1, 0.65, 5.0, towerX, 14.4, facadeZ + 0.4, mats.concreteDark);
    addBox(staticGroup, 1.65, 9.8, 0.4, towerX, 7.4, facadeZ - 1.8, mats.skyBoxGlass);
    for (const ly of [3.8, 5.9, 8.0, 10.1]) {
      addBox(staticGroup, 1.9, 0.22, 0.5, towerX, ly, facadeZ - 1.85, mats.concrete1937);
    }
  }

  // Monumental Central Stepped Attic Portal spanning above Piazza Spedini Players' Tunnel
  addBox(staticGroup, northTunnelW + 3.4, 5.8, 2.4, 0, 8.1, facadeZ - 0.15, mats.concrete1937);
  addBox(staticGroup, northTunnelW + 4.0, 0.65, 2.7, 0, 11.2, facadeZ - 0.15, mats.concreteDark);
  addBox(staticGroup, northTunnelW + 1.4, 0.34, 2.55, 0, 5.2, facadeZ - 0.15, mats.rossazzurriRed);
  addBox(staticGroup, northTunnelW + 1.4, 0.28, 2.55, 0, 5.5, facadeZ - 0.15, mats.rossazzurriBlue);

  const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(42, 3.3), mats.spediniSignMat);
  signPlane.position.set(0, 7.9, facadeZ - 1.42);
  signPlane.rotation.y = Math.PI; // faces SW (-Z) toward Piazza Vincenzo Spedini
  staticGroup.add(signPlane);

  // Rhythmic Rationalist colonnade pilasters & turnstile gates
  const pilasterXs = [-34.5, -26.5, -18.5, -10.5, -6.2, 6.2, 10.5, 18.5, 26.5, 34.5];
  for (const gx of pilasterXs) {
    addBox(staticGroup, 1.7, 5.8, 2.5, gx, 2.9, facadeZ - 0.4, mats.concrete1937);
    addBox(staticGroup, 1.9, 0.4, 2.7, gx, 0.3, facadeZ - 0.4, mats.concreteDark);
  }
  for (const bx of [-30.5, -22.5, -14.5, 14.5, 22.5, 30.5]) {
    addBox(staticGroup, 6.2, 4.1, 0.38, bx, 2.1, facadeZ - 0.8, mats.steelDark);
    addBox(staticGroup, 6.2, 0.18, 0.48, bx, 2.9, facadeZ - 0.86, mats.aisleYellow);
  }

  for (const [bx, mat] of [
    [-26.5, mats.rossazzurriRed],
    [-18.5, mats.rossazzurriBlue],
    [18.5, mats.rossazzurriBlue],
    [26.5, mats.rossazzurriRed],
  ] as const) {
    addBox(staticGroup, 1.1, 4.8, 0.16, bx, 3.5, facadeZ - 1.72, mat);
  }

  // 2 Ticket Booth Kiosks ("Biglietteria") on Piazza Spedini forecourt
  for (const kx of [-30, 30]) {
    addBox(staticGroup, 6.0, 3.2, 3.4, kx, 1.8, -83.2, mats.concrete1937);
    addBox(staticGroup, 6.5, 0.34, 4.2, kx, 3.52, -83.35, mats.rossazzurriBlue);
    addBox(staticGroup, 6.5, 0.20, 4.25, kx, 3.78, -83.35, mats.rossazzurriRed);
    addBox(staticGroup, 4.0, 1.4, 0.2, kx, 2.0, -84.94, mats.skyBoxGlass);
    addBox(staticGroup, 4.2, 0.16, 0.6, kx, 1.28, -85.14, mats.concreteDark);
  }

  // =========================================================================
  // 7. 2023-2024 ELECTRONIC LED MAXISCHERMO ON BRACED STEEL LATTICE GANTRY (CURVA NORD +X)
  // =========================================================================
  {
    const maxiTheta = -0.22; // Rim above Curva Nord (+X)
    const maxiR = rWallOut + 1.8;
    const maxiX = S + maxiR * Math.cos(maxiTheta);
    const maxiZ = maxiR * Math.sin(maxiTheta);
    const maxiYaw = Math.atan2(-maxiX, -maxiZ);

    const maxiGroup = new THREE.Group();
    maxiGroup.position.set(maxiX, 0, maxiZ);
    maxiGroup.rotation.y = maxiYaw;

    addBox(maxiGroup, 2.0, 1.8, 2.0, -6.2, 0.9, 0, mats.concreteDark);
    addBox(maxiGroup, 2.0, 1.8, 2.0, 6.2, 0.9, 0, mats.concreteDark);

    addBox(maxiGroup, 0.8, 22.8, 0.8, -6.2, 11.6, 0, mats.steelDark);
    addBox(maxiGroup, 0.8, 22.8, 0.8, 6.2, 11.6, 0, mats.steelDark);
    for (const ty of [8.5, 13.8, 18.2]) {
      addBox(maxiGroup, 12.8, 0.5, 0.5, 0, ty, 0, mats.steelDark);
    }
    addStrut(maxiGroup, new THREE.Vector3(-6.2, 8.5, 0), new THREE.Vector3(6.2, 13.8, 0), 0.24, mats.steelDark);
    addStrut(maxiGroup, new THREE.Vector3(6.2, 8.5, 0), new THREE.Vector3(-6.2, 13.8, 0), 0.24, mats.steelDark);
    addStrut(maxiGroup, new THREE.Vector3(-6.2, 13.8, 0), new THREE.Vector3(6.2, 18.2, 0), 0.24, mats.steelDark);
    addStrut(maxiGroup, new THREE.Vector3(6.2, 13.8, 0), new THREE.Vector3(-6.2, 18.2, 0), 0.24, mats.steelDark);

    addBox(maxiGroup, 16.5, 0.28, 1.5, 0, 18.0, -1.0, mats.steelDark);
    addBox(maxiGroup, 17.6, 9.0, 1.4, 0, 22.6, 0.24, mats.steelDark);
    addBox(maxiGroup, 17.8, 0.38, 1.48, 0, 27.3, 0.24, mats.rossazzurriBlue);
    addBox(maxiGroup, 17.8, 0.30, 1.48, 0, 17.95, 0.24, mats.rossazzurriRed);
    const maxiFace = new THREE.Mesh(new THREE.PlaneGeometry(16.6, 8.0), mats.maxischermoMat);
    maxiFace.position.set(0, 22.6, 0.96);
    maxiGroup.add(maxiFace);

    staticGroup.add(maxiGroup);
    pushSpecLocalCircle(circles, spec, maxiX, maxiZ, 3.0);
  }

  // =========================================================================
  // 8. VIA CIFALI EXTERIOR WALL — CONTINUOUS SPLIT-UV "50 VOLTI PER IL CIBALI" MURAL
  // =========================================================================
  const muralZ = 76.6;
  const muralHalfW = 48.0;
  const muralWingW = muralHalfW - sGap; // 43.5 m per wing
  const muralWingCX = sGap + muralWingW * 0.5;

  for (const side of [-1, 1] as const) {
    addBox(staticGroup, muralWingW, 5.6, 1.1, side * muralWingCX, 2.9, muralZ, mats.concrete1937);

    const muralGeo = new THREE.PlaneGeometry(muralWingW - 1.4, 4.9);
    const uvAttr = muralGeo.attributes.uv;
    const uMin = side === -1 ? 0.0 : 0.54;
    const uMax = side === -1 ? 0.46 : 1.0;
    for (let k = 0; k < uvAttr.count; k++) {
      const origU = uvAttr.getX(k);
      uvAttr.setX(k, uMin + origU * (uMax - uMin));
    }
    uvAttr.needsUpdate = true;

    const muralPlane = new THREE.Mesh(muralGeo, mats.muralCifaliMat);
    muralPlane.position.set(side * muralWingCX, 2.95, muralZ + 0.58);
    staticGroup.add(muralPlane);
  }

  addBox(staticGroup, southGateW + 1.6, 1.55, 1.55, 0, 5.2, muralZ, mats.concrete1937);
  addBox(staticGroup, southGateW + 1.2, 0.3, 1.62, 0, 4.5, muralZ, mats.rossazzurriBlue);
  addBox(staticGroup, 96.8, 0.45, 1.55, 0, 5.9, muralZ, mats.concreteDark);
  for (const px of [-47.6, -25.0, -(sGap + 0.55), sGap + 0.55, 25.0, 47.6]) {
    addBox(staticGroup, 1.05, 6.1, 1.5, px, 3.05, muralZ + 0.08, mats.concrete1937);
  }

  // Mediterranean trees bordering Piazza Spedini & Via Cifali promenade
  const treePositions: [number, number][] = [
    [-38, -84.2], [-18, -85.0], [18, -85.0], [38, -84.2],
    [-44, 79.8], [-22, 80.2], [22, 80.2], [44, 79.8],
  ];
  const stadioNatureCollector = getActiveCityNatureCollector();
  for (let ti = 0; ti < treePositions.length; ti++) {
    const [tx, tz] = treePositions[ti];
    if (stadioNatureCollector) {
      const w = specLocalToWorld(tx, tz, spec);
      stadioNatureCollector.addTreeByHeight('broadleaf', w.x, 0.12, w.z, 7.6 + (ti % 3) * 0.7, ti * 1.4, ti + 17);
    } else {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 3.6, 6), mats.treeTrunk);
      trunk.position.set(tx, 1.9, tz);
      staticGroup.add(trunk);

      const crownMain = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2, 0), mats.foliageGreen);
      crownMain.position.set(tx, 4.55, tz);
      crownMain.scale.set(1.18, 0.85, 1.15);
      staticGroup.add(crownMain);

      const crownSub = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), mats.foliageDark);
      crownSub.position.set(tx + 0.9, 4.0, tz - 0.6);
      crownSub.scale.set(1.0, 0.82, 1.0);
      staticGroup.add(crownSub);
    }

    pushSpecLocalCircle(circles, spec, tx, tz, 0.75);
  }

  // =========================================================================
  // 9. 4 ICONIC CORNER FLOODLIGHT TOWERS (4-CHORD LATTICE + EXACT PITCH AIM)
  // =========================================================================
  for (const [tx, tz] of STADIO_METRICS.floodlightOffsets) {
    const towerH = 42.0;
    const basePlinthH = 3.6;

    addBox(staticGroup, 4.0, basePlinthH, 4.0, tx, basePlinthH * 0.5, tz, mats.concreteDark);

    const botR = 1.45;
    const topR = 0.58;
    const yBot = basePlinthH;
    const yTop = basePlinthH + towerH;
    const corners: [number, number][] = [
      [-1, -1], [1, -1], [1, 1], [-1, 1],
    ];
    for (const [cxSgn, czSgn] of corners) {
      addStrut(
        staticGroup,
        new THREE.Vector3(tx + cxSgn * botR, yBot, tz + czSgn * botR),
        new THREE.Vector3(tx + cxSgn * topR, yTop, tz + czSgn * topR),
        0.28,
        mats.steelDark,
      );
    }

    const levels = 7;
    for (let lv = 1; lv <= levels; lv++) {
      const f = lv / levels;
      const fPrev = (lv - 1) / levels;
      const yCur = yBot + towerH * f;
      const yPrev = yBot + towerH * fPrev;
      const rCur = botR + (topR - botR) * f;
      const rPrev = botR + (topR - botR) * fPrev;

      for (let c = 0; c < 4; c++) {
        const [ax, az] = corners[c];
        const [bx, bz] = corners[(c + 1) % 4];
        addStrut(
          staticGroup,
          new THREE.Vector3(tx + ax * rCur, yCur, tz + az * rCur),
          new THREE.Vector3(tx + bx * rCur, yCur, tz + bz * rCur),
          0.18,
          mats.steelDark,
        );
        if (lv % 2 === 1) {
          addStrut(
            staticGroup,
            new THREE.Vector3(tx + ax * rPrev, yPrev, tz + az * rPrev),
            new THREE.Vector3(tx + bx * rCur, yCur, tz + bz * rCur),
            0.13,
            mats.steelDark,
          );
        }
      }
    }

    addBox(staticGroup, 3.6, 0.26, 3.6, tx, yTop - 1.3, tz, mats.steelDark);

    const headY = yTop + 0.7;
    const dist = Math.hypot(tx, tz);
    const yaw = Math.atan2(-tx, -tz);
    const pitch = Math.atan2(headY - 1.5, dist);

    const headPivot = new THREE.Group();
    headPivot.position.set(tx, headY, tz);
    headPivot.rotation.order = 'YXZ';
    headPivot.rotation.y = yaw;
    headPivot.rotation.x = pitch;

    addBox(headPivot, 9.6, 5.8, 0.95, 0, 0, -0.35, mats.steelDark);
    addBox(headPivot, 9.8, 0.18, 1.55, 0, 2.95, 0.35, mats.steelDark);

    for (const rowY of [-1.7, 0, 1.7]) {
      for (const colX of [-2.9, 0, 2.9]) {
        addBox(headPivot, 2.35, 1.28, 0.26, colX, rowY, 0.24, mats.floodlightLed);
      }
    }
    addBox(headPivot, 9.6, 0.36, 0.48, 0, 3.2, -0.1, mats.rossazzurriBlue);
    addBox(headPivot, 0.38, 0.76, 0.38, 0, 3.8, -0.25, mats.aviationRed);
    staticGroup.add(headPivot);

    pushSpecLocalCircle(circles, spec, tx, tz, 2.5);
  }

  // =========================================================================
  // 10. PRECISION 1:1 COLLIDERS (NORTH TUNNEL & SOUTH GATE 100% WALKABLE!)
  // =========================================================================
  // Tribuna A (SW -Z) West & East wings — clear walkable tunnel lx ∈ [-5.5, +5.5]
  const northCollW = S + 4.0 - nGap;
  const northCollCX = nGap + northCollW * 0.5;
  pushAABB(-northCollCX, -64.5, northCollW, 28.0);
  pushAABB(northCollCX, -64.5, northCollW, 28.0);

  // Tribuna B (NE +Z) West & East wings & mural wall — clear walkable gate lx ∈ [-4.5, +4.5]
  const southCollW = S + 4.0 - sGap;
  const southCollCX = sGap + southCollW * 0.5;
  pushAABB(-southCollCX, 63.8, southCollW, 26.8);
  pushAABB(southCollCX, 63.8, southCollW, 26.8);

  // Segmented circular collider ring tracing Curva Nord (+X) & Curva Sud (-X) shells
  const curvaCollR = (rBowlIn + rWallOut) * 0.5; // 63.25 m
  const curvaCollRadius = (rWallOut - rBowlIn) * 0.5; // 12.75 m -> covers [50.5 .. 76.0]
  for (const side of [-1, 1] as const) {
    const cx = side * S;
    const startA = side === 1 ? -Math.PI * 0.46 : Math.PI * 0.54;
    const endA = side === 1 ? Math.PI * 0.46 : Math.PI * 1.46;
    const count = 11;
    for (let i = 0; i < count; i++) {
      const a = startA + ((endA - startA) * i) / (count - 1);
      pushSpecLocalCircle(
        circles,
        spec,
        cx + curvaCollR * Math.cos(a),
        curvaCollR * Math.sin(a),
        curvaCollRadius,
      );
    }
  }

  // Ticket kiosks
  pushAABB(-30, -83.2, 6.2, 3.8);
  pushAABB(30, -83.2, 6.2, 3.8);

  const groundMats = new Set<THREE.Material>([
    mats.apronAsphalt,
    mats.piazzaStone,
    mats.sidewalkCurb,
    mats.pitchMat,
    mats.infieldTurfMat,
    mats.trackMat,
  ]);
  batchStaticGroup(staticGroup, isSoftwareGl, groundMats);

  return root;
}