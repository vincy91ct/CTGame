import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AABB, CircleCollider } from '../City';
import { STADIO_ENTRANCES, STADIO_METRICS, STADIO_ORIGIN } from './stadioLayout';
import { createStadioMaterials } from './stadioMaterials';

/**
 * Modular 3D builder for Stadio Angelo Massimino (Quartiere Cibali, Catania).
 * Faithfully models real Google Maps, Street View & 2023-2024 renovation landmarks:
 *  - True stadion (capsule) 8-lane terracotta Mondo track + infield turf + FIFA pitch
 *  - Complete 3D goals (cylindrical frame + 4-sided mesh nets) + aligned corner flags + modern dugouts
 *  - Seamless continuous 3D stepped concrete bowl (8 tiers) across Tribuna A, Tribuna B, Curva Nord & Curva Sud
 *  - Tribuna A (North, Coperta) with 3D triangular steel trusses, LED soffit, TV gantry & Sky Box / Tribuna Élite
 *  - Tribuna B (South, Via Cifali) with stepped inward-facing "CATANIA" Rossazzurri mosaic
 *  - Curva Nord (West) + braced steel lattice gantry LED Maxischermo & Curva Sud (East) + Settore Ospiti screen
 *  - Historic 1937 Piazza Vincenzo Spedini rationalist facade with twin stair towers, colonnade & kiosks
 *  - Continuous split-UV Via Cifali "50 Volti per il Cibali" mural wall
 *  - Adjacent fenced Campo Cibalino training pitch & 4 tapered 4-chord lattice corner floodlight towers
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
  // Rotate from XY to XZ so +Y_shape becomes +Z_world (or -Z_world) facing UP (+Y)
  geo.rotateX(Math.PI / 2);

  // Normalize UVs cleanly to [0, 1] x [0, 1] matching track texture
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
  // Ensure normals face +Y (rotateX(+PI/2) flips winding to downward, so flip triangle order)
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
  const mats = createStadioMaterials();
  const root = new THREE.Group();
  root.name = 'stadio-angelo-massimino-module';
  root.position.set(STADIO_ORIGIN.x, 0, STADIO_ORIGIN.z);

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
    colliders.push({
      minX: STADIO_ORIGIN.x + lx - w * 0.5,
      maxX: STADIO_ORIGIN.x + lx + w * 0.5,
      minZ: STADIO_ORIGIN.z + lz - d * 0.5,
      maxZ: STADIO_ORIGIN.z + lz + d * 0.5,
    });
  };

  const S = STADIO_METRICS.straightHalf;       // 21.5
  const rTrackIn = STADIO_METRICS.trackInnerR; // 20.4
  const rTrackOut = STADIO_METRICS.trackOuterR;// 25.8
  const rBowlIn = STADIO_METRICS.bowlInnerR;   // 26.6
  const rBowlOut = STADIO_METRICS.bowlOuterR;  // 39.8
  const rWallOut = STADIO_METRICS.bowlWallOuterR; // 41.6

  const numTiers = 8;
  const baseSeatY = 1.55;
  const topSeatY = 10.55;
  const stepH = (topSeatY - baseSeatY) / numTiers; // 1.125 m per visible macro-gradone
  const stepD = (rBowlOut - rBowlIn) / numTiers;   // 1.65 m per tier
  const wallTopY = topSeatY + 1.15;                // 11.7 m outer rim height

  // =========================================================================
  // 1. PIAZZA VINCENZO SPEDINI, VIA CIFALI PROMENADE & STADIUM APRON
  // =========================================================================
  addBox(staticGroup, 136, 0.24, 110, 0, 0.08, 0, mats.apronAsphalt);
  // Piazza Vincenzo Spedini paved Sicilian basolato forecourt (North -Z)
  addBox(staticGroup, 128, 0.26, 15.5, 0, 0.11, -47.8, mats.piazzaStone);
  // Via Cifali sidewalk promenade (South +Z)
  addBox(staticGroup, 132, 0.26, 12.2, 0, 0.11, 48.6, mats.sidewalkCurb);

  // =========================================================================
  // 2. TRUE STADION 8-LANE ATHLETICS TRACK, INFIELD TURF & HYBRID PITCH
  // =========================================================================
  const arcSegs = isSoftwareGl ? 18 : 28;
  const trackMesh = new THREE.Mesh(
    createStadionSurfaceGeo(S, rTrackOut, 0.28, arcSegs),
    mats.trackMat,
  );
  staticGroup.add(trackMesh);

  // Emerald infield turf capsule inside track (prevents terracotta bleed around pitch corners)
  const infieldMesh = new THREE.Mesh(
    createStadionSurfaceGeo(S, rTrackIn, 0.31, arcSegs),
    mats.infieldTurfMat,
  );
  staticGroup.add(infieldMesh);

  // Hybrid mowed FIFA pitch plane
  const pitchMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(STADIO_METRICS.pitchW, STADIO_METRICS.pitchD),
    mats.pitchMat,
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.set(0, 0.34, 0);
  staticGroup.add(pitchMesh);

  // Exact FIFA goal-line & touchline coordinates matching createPitchTexture padding
  const goalLineX = STADIO_METRICS.pitchW * 0.5 * (1 - 2 * STADIO_METRICS.pitchPadXRatio);
  const touchLineZ = STADIO_METRICS.pitchD * 0.5 * (1 - 2 * STADIO_METRICS.pitchPadZRatio);

  // Complete 3D Football Goals (cylindrical posts, crossbar, stanchions & 4-sided mesh nets)
  const postGeoV = new THREE.CylinderGeometry(0.075, 0.075, 2.52, 8);
  const crossbarGeo = new THREE.CylinderGeometry(0.075, 0.075, 7.45, 8);
  crossbarGeo.rotateX(Math.PI / 2);

  for (const dir of [-1, 1] as const) {
    const gx = dir * goalLineX;
    const goalW = 7.32;
    const goalH = 2.48;
    const goalD = 2.15;
    const baseY = 0.34;

    // Front posts & crossbar
    const leftPost = new THREE.Mesh(postGeoV, mats.goalPostWhite);
    leftPost.position.set(gx, baseY + goalH * 0.5, -goalW * 0.5);
    staticGroup.add(leftPost);

    const rightPost = new THREE.Mesh(postGeoV, mats.goalPostWhite);
    rightPost.position.set(gx, baseY + goalH * 0.5, goalW * 0.5);
    staticGroup.add(rightPost);

    const crossbar = new THREE.Mesh(crossbarGeo, mats.goalPostWhite);
    crossbar.position.set(gx, baseY + goalH, 0);
    staticGroup.add(crossbar);

    // Rear angled stanchion supports & bottom ground frame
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

    // 4-sided procedural diamond-mesh nets (back, top, left side, right side)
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
        0.52,
        0.34,
        0.04,
        cx + (cx < 0 ? 0.26 : -0.26),
        1.72,
        cz,
        cx < 0 ? mats.rossazzurriRed : mats.rossazzurriBlue,
      );
    }
  }

  // 2 Modern Team Dugout Benches cleanly inside infield grass (between touchline -15.59 and track -20.4)
  for (const bx of [-10.8, 10.8]) {
    // Structural steel base & side ribs
    addBox(staticGroup, 6.6, 0.14, 1.75, bx, 0.39, -18.55, mats.concreteDark);
    for (const ribX of [-3.2, -1.05, 1.05, 3.2]) {
      addBox(staticGroup, 0.08, 1.78, 0.12, bx + ribX, 1.28, -19.35, mats.steelDark);
      addBox(staticGroup, 0.08, 0.1, 1.65, bx + ribX, 2.15, -18.58, mats.steelDark, 0, -0.14);
    }
    // Rossazzurri padded stadium dugout seats
    addBox(staticGroup, 6.0, 0.48, 0.55, bx, 0.72, -18.78, bx < 0 ? mats.rossazzurriBlue : mats.rossazzurriRed);
    addBox(staticGroup, 6.0, 0.58, 0.14, bx, 1.12, -19.04, bx < 0 ? mats.rossazzurriRed : mats.rossazzurriBlue);
    // Transparent curved/angled polycarbonate shell
    const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 1.75), mats.safetyGlass);
    backGlass.position.set(bx, 1.28, -19.38);
    backGlass.userData.noBatch = true;
    root.add(backGlass);
    const roofGlass = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 1.68), mats.safetyGlass);
    roofGlass.position.set(bx, 2.14, -18.58);
    roofGlass.rotation.x = -Math.PI / 2 - 0.14;
    roofGlass.userData.noBatch = true;
    root.add(roofGlass);
  }

  // Perimeter LED Advertising Boards along infield border (clear of North Tunnel & South Gate!)
  const nGap = STADIO_ENTRANCES.northTunnel.halfW; // 4.2
  const sGap = STADIO_ENTRANCES.southGate.halfW;   // 3.6
  const northLedHalfW = 24.5 - nGap;
  const southLedHalfW = 24.5 - sGap;
  addBox(staticGroup, northLedHalfW, 0.98, 0.24, -(nGap + northLedHalfW * 0.5), 0.82, -20.05, mats.ledBoardMat);
  addBox(staticGroup, northLedHalfW, 0.98, 0.24, nGap + northLedHalfW * 0.5, 0.82, -20.05, mats.ledBoardMat);
  addBox(staticGroup, southLedHalfW, 0.98, 0.24, -(sGap + southLedHalfW * 0.5), 0.82, 20.05, mats.ledBoardMat);
  addBox(staticGroup, southLedHalfW, 0.98, 0.24, sGap + southLedHalfW * 0.5, 0.82, 20.05, mats.ledBoardMat);
  addBox(staticGroup, 0.24, 0.98, 30.5, -31.8, 0.82, 0, mats.ledBoardMat);
  addBox(staticGroup, 0.24, 0.98, 30.5, 31.8, 0.82, 0, mats.ledBoardMat);

  // =========================================================================
  // 3. CONTINUOUS 3D STEPPED BOWL BUILDER (STRAIGHT TRIBUNAS + CURVED CURVAS)
  // =========================================================================
  const buildStraightTribuna = (
    side: -1 | 1, // -1 = Tribuna A (North -Z), +1 = Tribuna B (South +Z)
    gapHalfW: number,
    isMosaic: boolean,
  ) => {
    const concreteQ = createQuadCollector();
    const seatsQ = createQuadCollector();
    const upperStartTier = 3; // y = 1.55 + 3*1.125 = 4.925 m -> cleanly above 4.5 m tunnel ceiling!

    const addStraightTierSpan = (t: number, x0: number, x1: number) => {
      const r0 = rBowlIn + t * stepD;
      const r1 = rBowlIn + (t + 1) * stepD;
      const y0 = baseSeatY + t * stepH;
      const y1 = baseSeatY + (t + 1) * stepH;
      const z0 = side * r0;
      const z1 = side * r1;

      // Riser concrete wall facing pitch + flat concrete tread
      const uLen = (x1 - x0) / 8;
      if (side === -1) {
        // Tribuna A (-Z): faces +Z (pitch)
        concreteQ.addQuad(
          [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
          [0, 0], [uLen, 0], [uLen, 1], [0, 1],
        );
        concreteQ.addQuad(
          [x0, y1, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1],
          [0, 0], [0, 1], [uLen, 1], [uLen, 0],
        );
        // Sloped Rossazzurri seating fascia nested on each 3D step (faces +Z and +Y)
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
        // Tribuna B (+Z): faces -Z (pitch). Viewer looking South sees +X on LEFT (u=0) and -X on RIGHT (u=1)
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
        // Exact left-to-right UV mapping for "CATANIA" mosaic when viewed from pitch/Tribuna A!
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

    // Front concrete parapet + Rossazzurri coping + tempered safety glass screen along track
    const wingW = S - gapHalfW;
    const wingCX = gapHalfW + wingW * 0.5;
    for (const sgn of [-1, 1] as const) {
      addBox(staticGroup, wingW, 1.55, 0.55, sgn * wingCX, 0.92, side * (rBowlIn - 0.25), mats.concreteDark);
      addBox(
        staticGroup,
        wingW,
        0.26,
        0.64,
        sgn * wingCX,
        1.78,
        side * (rBowlIn - 0.25),
        side === -1 ? mats.rossazzurriBlue : mats.rossazzurriRed,
      );
      const barrierGlass = new THREE.Mesh(new THREE.PlaneGeometry(wingW - 0.2, 0.95), mats.safetyGlass);
      barrierGlass.position.set(sgn * wingCX, 2.38, side * (rBowlIn - 0.25));
      barrierGlass.userData.noBatch = true;
      root.add(barrierGlass);

      // Solid structural under-deck concrete mass behind wings
      addBox(
        staticGroup,
        wingW,
        wallTopY,
        rWallOut - rBowlOut + 4.4,
        sgn * wingCX,
        wallTopY * 0.5,
        side * (rBowlOut - 1.2),
        mats.concrete1937,
      );
    }

    // Upper bridge structural concrete mass spanning cleanly OVER the walk-in tunnel/gate
    const tunnelW = gapHalfW * 2;
    const bridgeBottomY = side === -1 ? 4.65 : 4.35;
    const bridgeH = wallTopY - bridgeBottomY;
    addBox(
      staticGroup,
      tunnelW + 0.5,
      bridgeH,
      rWallOut - rBowlOut + 4.4,
      0,
      bridgeBottomY + bridgeH * 0.5,
      side * (rBowlOut - 1.2),
      mats.concrete1937,
    );

    // Top rear concourse parapet rim
    addBox(staticGroup, S * 2, 1.15, 1.8, 0, topSeatY + 0.58, side * (rBowlOut + 0.9), mats.concrete1937);
    addBox(staticGroup, S * 2, 0.26, 2.0, 0, wallTopY + 0.1, side * (rBowlOut + 0.9), mats.concreteDark);

    // Recessed vomitoria spectator portals flanking center
    for (const vx of [-12.5, 12.5]) {
      addBox(staticGroup, 3.0, 2.5, 1.1, vx, 3.6, side * (rBowlIn + 3.0), mats.steelDark);
      addBox(staticGroup, 3.4, 0.28, 1.25, vx, 4.95, side * (rBowlIn + 3.0), mats.concrete1937);
    }
  };

  buildStraightTribuna(-1, nGap, false); // Tribuna A (North)
  buildStraightTribuna(1, sGap, true);   // Tribuna B (South, "CATANIA" mosaic)

  // Seamless Curved 3D Stepped Bowl for Curva Nord (West -X) & Curva Sud (East +X)
  const buildCurva = (side: -1 | 1) => {
    const cx = side * S;
    const startA = side === 1 ? -Math.PI * 0.5 : Math.PI * 0.5;
    const endA = side === 1 ? Math.PI * 0.5 : Math.PI * 1.5;
    const segs = isSoftwareGl ? 16 : 24;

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
      const u0 = (i / segs) * 4;
      const u1 = ((i + 1) / segs) * 4;

      // 1) Front inner trackside parapet (faces inward toward pitch + top cap)
      const rParIn = rBowlIn - 0.45;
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

      // 2) 8 seamless curved 3D stepped gradoni + sloped Rossazzurri seating strips
      for (let t = 0; t < numTiers; t++) {
        const r0 = rBowlIn + t * stepD;
        const r1 = rBowlIn + (t + 1) * stepD;
        const y0 = baseSeatY + t * stepH;
        const y1 = baseSeatY + (t + 1) * stepH;
        const v0 = t / numTiers;
        const v1 = (t + 1) / numTiers;

        // Concrete vertical riser facing inward
        concreteDarkQ.addQuad(
          pt(r0, a0, y0), pt(r0, a1, y0), pt(r0, a1, y1), pt(r0, a0, y1),
          [u0, 0], [u1, 0], [u1, 1], [u0, 1],
        );
        // Concrete horizontal tread facing up
        concreteDarkQ.addQuad(
          pt(r0, a0, y1), pt(r0, a1, y1), pt(r1, a1, y1), pt(r1, a0, y1),
          [u0, 0], [u1, 0], [u1, 1], [u0, 1],
        );
        // Sloped Rossazzurri bucket-seat fascia facing up & inward
        seatsQ.addQuad(
          pt(r0 - 0.03, a0, y0 + 0.14),
          pt(r0 - 0.03, a1, y0 + 0.14),
          pt(r1 - 0.03, a1, y1 + 0.06),
          pt(r1 - 0.03, a0, y1 + 0.06),
          [u0, v0], [u1, v0], [u1, v1], [u0, v1],
        );
      }

      // 3) Seamless top rim walkway + exterior curved 1937 rationalist shell wall
      concrete1937Q.addQuad(
        pt(rBowlOut, a0, topSeatY),
        pt(rBowlOut, a1, topSeatY),
        pt(rBowlOut, a1, wallTopY),
        pt(rBowlOut, a0, wallTopY),
        [u0, 0], [u1, 0], [u1, 1], [u0, 1],
      );
      // Top cornice cap facing UP
      concreteDarkQ.addQuad(
        pt(rBowlOut, a0, wallTopY),
        pt(rBowlOut, a1, wallTopY),
        pt(rWallOut, a1, wallTopY),
        pt(rWallOut, a0, wallTopY),
        [u0, 0], [u1, 0], [u1, 1], [u0, 1],
      );
      // Outer shell vertical wall facing OUTWARD
      concrete1937Q.addQuad(
        pt(rWallOut, a0, 0.2),
        pt(rWallOut, a1, wallTopY),
        pt(rWallOut, a1, 0.2),
        pt(rWallOut, a0, 0.2),
        [u0, 0], [u1, 1], [u1, 0], [u0, 0],
      );
      // Fix proper outer quad (reversed winding from inner wall)
      concrete1937Q.addQuad(
        pt(rWallOut, a1, 0.2),
        pt(rWallOut, a0, 0.2),
        pt(rWallOut, a0, wallTopY),
        pt(rWallOut, a1, wallTopY),
        [u1, 0], [u0, 0], [u0, 1], [u1, 1],
      );

      // Rhythmic exterior Rationalist vertical buttress fins every 2 segments
      if (i % 2 === 1) {
        const fx = cx + (rWallOut + 0.35) * Math.cos(aMid);
        const fz = (rWallOut + 0.35) * Math.sin(aMid);
        const yaw = Math.atan2(-Math.cos(aMid), -Math.sin(aMid));
        addBox(staticGroup, 0.68, wallTopY + 0.4, 0.95, fx, (wallTopY + 0.4) * 0.5, fz, mats.concreteDark, yaw);
      }

      // Recessed inner vomitoria portals on curved tiers
      if (i === Math.floor(segs * 0.28) || i === Math.floor(segs * 0.72)) {
        const vr = rBowlIn + 3.4;
        const vx = cx + vr * Math.cos(aMid);
        const vz = vr * Math.sin(aMid);
        const yaw = Math.atan2(-Math.cos(aMid), -Math.sin(aMid));
        addBox(staticGroup, 3.2, 2.5, 1.2, vx, 3.8, vz, mats.steelDark, yaw);
        addBox(staticGroup, 3.6, 0.28, 1.35, vx, 5.15, vz, mats.concrete1937, yaw);
      }
    }

    staticGroup.add(new THREE.Mesh(concreteDarkQ.toGeometry(), mats.concreteDark));
    staticGroup.add(new THREE.Mesh(concrete1937Q.toGeometry(), mats.concrete1937));
    staticGroup.add(new THREE.Mesh(seatsQ.toGeometry(), mats.seatsRossazzurri));
    staticGroup.add(
      new THREE.Mesh(copingQ.toGeometry(), side === -1 ? mats.rossazzurriRed : mats.rossazzurriBlue),
    );
  };

  buildCurva(-1); // Curva Nord (West -X)
  buildCurva(1);  // Curva Sud (East +X)

  // Settore Ospiti transparent security divider screen in SE corner (Curva Sud / Tribuna B transition)
  {
    const ang = Math.PI * 0.38;
    const rMid = (rBowlIn + rBowlOut) * 0.5;
    const gx = S + rMid * Math.cos(ang);
    const gz = rMid * Math.sin(ang);
    const yaw = Math.atan2(Math.sin(ang), -Math.cos(ang));
    const ospGlass = new THREE.Mesh(new THREE.PlaneGeometry(rBowlOut - rBowlIn, 2.6), mats.safetyGlass);
    ospGlass.position.set(gx, 6.8, gz);
    ospGlass.rotation.order = 'YXZ';
    ospGlass.rotation.y = yaw;
    ospGlass.userData.noBatch = true;
    root.add(ospGlass);
    // Steel divider stanchions
    for (const frac of [0.1, 0.5, 0.9]) {
      const rP = rBowlIn + (rBowlOut - rBowlIn) * frac;
      const yP = baseSeatY + (topSeatY - baseSeatY) * frac + 1.25;
      addBox(staticGroup, 0.14, 2.6, 0.14, S + rP * Math.cos(ang), yP, rP * Math.sin(ang), mats.steelDark);
    }
  }

  // =========================================================================
  // 4. ILLUMINATED ROSSAZZURRI WALK-IN TUNNEL (NORTH) & SOUTH GATE PASSAGE
  // =========================================================================
  const northTunnelW = nGap * 2;
  // Green turf runner carpet floor leading from Piazza Spedini onto the pitch
  addBox(staticGroup, northTunnelW - 0.5, 0.08, 22.8, 0, 0.27, -32.2, mats.infieldTurfMat);
  // Tunnel ceiling slab + 5 warm LED light strips
  addBox(staticGroup, northTunnelW + 0.6, 0.34, 18.2, 0, 4.65, -34.8, mats.concreteDark);
  for (const lz of [-41.8, -38.2, -34.6, -31.0, -27.4]) {
    addBox(staticGroup, northTunnelW - 1.2, 0.12, 0.55, 0, 4.44, lz, mats.floodlightLed);
  }
  // Left & Right Rossazzurri striped interior walls
  for (const side of [-1, 1] as const) {
    const wx = side * (nGap + 0.16);
    addBox(staticGroup, 0.32, 4.45, 18.0, wx, 2.38, -34.8, mats.concrete1937);
    addBox(staticGroup, 0.38, 0.52, 17.6, wx, 2.7, -34.8, mats.rossazzurriRed);
    addBox(staticGroup, 0.38, 0.52, 17.6, wx, 2.12, -34.8, mats.rossazzurriBlue);
  }
  // Pitch-side Players' Tunnel portal frame
  addBox(staticGroup, northTunnelW + 0.9, 0.68, 0.72, 0, 4.84, -26.3, mats.rossazzurriBlue);
  addBox(staticGroup, northTunnelW + 0.9, 0.34, 0.76, 0, 4.38, -26.3, mats.rossazzurriRed);

  // South Via Cifali open service gate interior passage
  const southGateW = sGap * 2;
  addBox(staticGroup, southGateW - 0.4, 0.08, 21.0, 0, 0.27, 33.4, mats.apronAsphalt);
  addBox(staticGroup, southGateW + 0.5, 0.32, 17.8, 0, 4.32, 34.8, mats.concreteDark);
  for (const lz of [28.2, 33.8, 39.4]) {
    addBox(staticGroup, southGateW - 1.2, 0.12, 0.5, 0, 4.12, lz, mats.floodlightLed);
  }
  for (const side of [-1, 1] as const) {
    const wx = side * (sGap + 0.16);
    addBox(staticGroup, 0.32, 4.15, 17.6, wx, 2.22, 34.8, mats.concrete1937);
    addBox(staticGroup, 0.36, 0.38, 17.2, wx, 2.3, 34.8, mats.rossazzurriBlue);
  }

  // =========================================================================
  // 5. TRIBUNA A COPERTA: SKY BOX / TRIBUNA ÉLITE + 3D TRUSSED ROOF CANOPY
  // =========================================================================
  // 2023-2024 Panoramic Glass Sky Box / Tribuna Élite Press Pavilion perched atop Tribuna A
  const skyBoxW = 32;
  addBox(staticGroup, skyBoxW, 3.6, 4.4, 0, topSeatY + 1.8, -39.9, mats.concreteDark);
  addBox(staticGroup, skyBoxW - 1.4, 2.55, 0.32, 0, topSeatY + 1.95, -37.65, mats.skyBoxGlass);
  // Warm illuminated interior soffit strip visible through Sky Box glazing
  addBox(staticGroup, skyBoxW - 2.6, 0.16, 0.45, 0, topSeatY + 3.0, -37.95, mats.floodlightLed);
  // Aluminum glass mullions & VIP balcony handrail
  for (let mx = -14; mx <= 14; mx += 3.5) {
    addBox(staticGroup, 0.2, 2.7, 0.42, mx, topSeatY + 1.95, -37.6, mats.steelDark);
  }
  addBox(staticGroup, skyBoxW + 0.6, 0.28, 0.45, 0, topSeatY + 3.62, -37.55, mats.rossazzurriBlue);

  // Iconic Cantilevered Roof Canopy over Tribuna A ("Tribuna Coperta")
  const canopyW = 54;
  const canopyD = 15.6;
  const canopyY = 16.5;
  const canopyZ = -34.8;
  const canopySlopeX = 0.075; // slight upward pitch toward the field

  // Main white weather deck + corrugated metallic underside soffit
  addBox(staticGroup, canopyW, 0.48, canopyD, 0, canopyY, canopyZ, mats.roofWhite, 0, canopySlopeX);
  addBox(staticGroup, canopyW - 0.6, 0.16, canopyD - 0.6, 0, canopyY - 0.32, canopyZ, mats.canopyUnderside, 0, canopySlopeX);

  // Bold Rossazzurri double fascia stripe along canopy leading edge
  const leadZ = canopyZ + canopyD * 0.5;
  const leadY = canopyY - Math.sin(canopySlopeX) * (canopyD * 0.5);
  addBox(staticGroup, canopyW + 0.4, 0.54, 0.42, 0, leadY - 0.15, leadZ + 0.1, mats.rossazzurriBlue);
  addBox(staticGroup, canopyW + 0.4, 0.40, 0.42, 0, leadY - 0.60, leadZ + 0.1, mats.rossazzurriRed);

  // Under-canopy linear stadium wash LED bars + central suspended TV camera gantry
  for (const lx of [-18, -6, 6, 18]) {
    addBox(staticGroup, 7.2, 0.14, 0.32, lx, leadY - 0.55, leadZ - 1.1, mats.floodlightLed);
  }
  addBox(staticGroup, 11.5, 0.85, 1.3, 0, leadY - 1.15, leadZ - 1.4, mats.steelDark);
  addBox(staticGroup, 10.6, 0.45, 0.2, 0, leadY - 1.05, leadZ - 0.72, mats.skyBoxGlass);

  // 7 Exposed 3D Triangular Steel Space-Frame Cantilever Trusses + Rear Structural Masts
  const trussXs = [-24, -16, -8, 0, 8, 16, 24];
  for (const rx of trussXs) {
    // Rear concrete/steel structural support column (skip rx = 0 so central tunnel remains open!)
    if (Math.abs(rx) > 4.5) {
      addBox(staticGroup, 0.72, 18.8, 1.15, rx, 9.4, -42.2, mats.concrete1937);
    }
    // Upper steel king-post mast above rear edge
    const rearZ = canopyZ - canopyD * 0.5 + 0.4;
    const rearY = canopyY + Math.sin(canopySlopeX) * (canopyD * 0.5);
    const mastTop = new THREE.Vector3(rx, rearY + 3.2, rearZ);
    const mastBase = new THREE.Vector3(rx, rearY - 0.2, rearZ);
    const midChord = new THREE.Vector3(rx, canopyY + 0.4, canopyZ + 1.2);
    const frontTip = new THREE.Vector3(rx, leadY + 0.15, leadZ - 0.2);

    addStrut(staticGroup, mastBase, mastTop, 0.36, mats.steelDark);
    // Top tension tie-rod from mast apex to front canopy tip
    addStrut(staticGroup, mastTop, frontTip, 0.26, mats.steelDark);
    // Bottom chord beam resting on roof deck
    addStrut(staticGroup, mastBase, frontTip, 0.30, mats.steelDark);
    // Internal diagonal web struts forming authentic triangular space-frame
    addStrut(staticGroup, new THREE.Vector3(rx, rearY + 1.6, rearZ), midChord, 0.18, mats.steelDark);
    addStrut(staticGroup, new THREE.Vector3(rx, rearY + 0.3, rearZ + 4.4), new THREE.Vector3(rx, rearY + 2.1, rearZ + 4.4), 0.18, mats.steelDark);
  }

  // =========================================================================
  // 6. HISTORIC 1937 PIAZZA VINCENZO SPEDINI RATIONALIST ENTRANCE FACADE
  // =========================================================================
  const facadeZ = -43.4;
  const facadeHalfW = 28.5;
  const facadeWingW = facadeHalfW - nGap; // 24.3 m per wing
  const facadeWingCX = nGap + facadeWingW * 0.5;

  // Main 1937 travertine facade wings connecting cleanly to Tribuna A rear wall
  for (const side of [-1, 1] as const) {
    addBox(staticGroup, facadeWingW, 8.2, 1.6, side * facadeWingCX, 4.1, facadeZ, mats.concrete1937);
    // Upper stepped rationalist cornice & recessed attic band
    addBox(staticGroup, facadeWingW + 0.4, 0.55, 2.0, side * facadeWingCX, 8.35, facadeZ, mats.concreteDark);

    // Iconic 1937 Rationalist flanking stair tower (Torre Scalare) at x = +/-27.2
    const towerX = side * 27.2;
    addBox(staticGroup, 4.6, 11.8, 3.8, towerX, 5.9, facadeZ + 0.4, mats.concrete1937);
    addBox(staticGroup, 5.0, 0.55, 4.2, towerX, 11.95, facadeZ + 0.4, mats.concreteDark);
    // Tall vertical rationalist glazed stairwell slit
    addBox(staticGroup, 1.35, 8.2, 0.35, towerX, 6.2, facadeZ - 1.42, mats.skyBoxGlass);
    // Horizontal stone transom louvers across stair slit
    for (const ly of [3.4, 5.2, 7.0, 8.8]) {
      addBox(staticGroup, 1.55, 0.18, 0.45, towerX, ly, facadeZ - 1.46, mats.concrete1937);
    }
  }

  // Monumental Central Stepped Attic Portal spanning above the 4.5 m tall walk-in Players' Tunnel
  addBox(staticGroup, northTunnelW + 2.6, 5.1, 2.1, 0, 7.25, facadeZ - 0.15, mats.concrete1937);
  addBox(staticGroup, northTunnelW + 3.2, 0.55, 2.4, 0, 9.95, facadeZ - 0.15, mats.concreteDark);
  addBox(staticGroup, northTunnelW + 1.0, 0.28, 2.25, 0, 4.74, facadeZ - 0.15, mats.rossazzurriRed);
  addBox(staticGroup, northTunnelW + 1.0, 0.24, 2.25, 0, 5.00, facadeZ - 0.15, mats.rossazzurriBlue);

  // Unobstructed travertine frieze sign: "STADIO ANGELO MASSIMINO · 1937 · CIBALI"
  const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(34, 2.75), mats.spediniSignMat);
  signPlane.position.set(0, 6.75, facadeZ - 1.28);
  signPlane.rotation.y = Math.PI; // faces North (-Z) toward Piazza Vincenzo Spedini
  staticGroup.add(signPlane);

  // Rhythmic Rationalist colonnade pilasters & dark iron turnstile gates ("Tornelli")
  const pilasterXs = [-22.6, -16.6, -10.6, -4.85, 4.85, 10.6, 16.6, 22.6];
  for (const gx of pilasterXs) {
    addBox(staticGroup, 1.45, 5.2, 2.35, gx, 2.6, facadeZ - 0.35, mats.concrete1937);
    addBox(staticGroup, 1.65, 0.36, 2.55, gx, 0.28, facadeZ - 0.35, mats.concreteDark);
  }
  for (const bx of [-19.6, -13.6, -7.72, 7.72, 13.6, 19.6]) {
    addBox(staticGroup, 4.5, 3.65, 0.35, bx, 1.9, facadeZ - 0.72, mats.steelDark);
    // Horizontal steel gate bar accent
    addBox(staticGroup, 4.5, 0.16, 0.44, bx, 2.6, facadeZ - 0.78, mats.aisleYellow);
  }

  // Vertical Rossazzurri gonfalon banners mounted cleanly ON pilasters (zero gate overlap!)
  for (const [bx, mat] of [
    [-16.6, mats.rossazzurriRed],
    [-10.6, mats.rossazzurriBlue],
    [10.6, mats.rossazzurriBlue],
    [16.6, mats.rossazzurriRed],
  ] as const) {
    addBox(staticGroup, 0.92, 4.1, 0.14, bx, 3.05, facadeZ - 1.58, mat);
  }

  // 2 Upgraded Ticket Booth Kiosks ("Biglietteria") on Piazza Spedini forecourt
  for (const kx of [-24, 24]) {
    addBox(staticGroup, 5.4, 3.1, 3.2, kx, 1.75, -48.5, mats.concrete1937);
    addBox(staticGroup, 5.9, 0.32, 4.0, kx, 3.42, -48.65, mats.rossazzurriBlue);
    addBox(staticGroup, 5.9, 0.18, 4.05, kx, 3.66, -48.65, mats.rossazzurriRed);
    addBox(staticGroup, 3.6, 1.35, 0.18, kx, 1.95, -50.14, mats.skyBoxGlass);
    addBox(staticGroup, 3.8, 0.14, 0.55, kx, 1.24, -50.32, mats.concreteDark);
  }

  // Granite pedestrian bollards framing the Piazza Spedini entrance promenade
  for (const bx of [-6.2, -4.8, 4.8, 6.2]) {
    for (const bz of [-46.2, -50.2]) {
      addBox(staticGroup, 0.32, 0.95, 0.32, bx, 0.68, bz, mats.concreteDark);
    }
  }

  // =========================================================================
  // 7. NEW 2023-2024 ELECTRONIC LED MAXISCHERMO ON BRACED STEEL LATTICE GANTRY
  // =========================================================================
  {
    const maxiTheta = Math.PI + 0.22; // W-NW rim above Curva Nord
    const maxiR = rWallOut + 1.5;
    const maxiX = -S + maxiR * Math.cos(maxiTheta);
    const maxiZ = maxiR * Math.sin(maxiTheta);
    // Point local +Z directly toward stadium center (0, 0)
    const maxiYaw = Math.atan2(-maxiX, -maxiZ);

    const maxiGroup = new THREE.Group();
    maxiGroup.position.set(maxiX, 0, maxiZ);
    maxiGroup.rotation.y = maxiYaw;

    // Concrete plinth pads
    addBox(maxiGroup, 1.8, 1.6, 1.8, -5.2, 0.8, 0, mats.concreteDark);
    addBox(maxiGroup, 1.8, 1.6, 1.8, 5.2, 0.8, 0, mats.concreteDark);

    // Twin steel gantry masts + horizontal tie beams + diagonal X-bracing
    addBox(maxiGroup, 0.72, 18.8, 0.72, -5.2, 9.6, 0, mats.steelDark);
    addBox(maxiGroup, 0.72, 18.8, 0.72, 5.2, 9.6, 0, mats.steelDark);
    for (const ty of [6.5, 11.2, 14.8]) {
      addBox(maxiGroup, 10.8, 0.45, 0.45, 0, ty, 0, mats.steelDark);
    }
    addStrut(maxiGroup, new THREE.Vector3(-5.2, 6.5, 0), new THREE.Vector3(5.2, 11.2, 0), 0.22, mats.steelDark);
    addStrut(maxiGroup, new THREE.Vector3(5.2, 6.5, 0), new THREE.Vector3(-5.2, 11.2, 0), 0.22, mats.steelDark);
    addStrut(maxiGroup, new THREE.Vector3(-5.2, 11.2, 0), new THREE.Vector3(5.2, 14.8, 0), 0.22, mats.steelDark);
    addStrut(maxiGroup, new THREE.Vector3(5.2, 11.2, 0), new THREE.Vector3(-5.2, 14.8, 0), 0.22, mats.steelDark);

    // Rear maintenance catwalk platform + LED display cabinet + illuminated face
    addBox(maxiGroup, 13.8, 0.24, 1.4, 0, 14.5, -0.95, mats.steelDark);
    addBox(maxiGroup, 14.8, 7.6, 1.25, 0, 18.4, 0.22, mats.steelDark);
    addBox(maxiGroup, 14.9, 0.34, 1.32, 0, 22.35, 0.22, mats.rossazzurriBlue);
    addBox(maxiGroup, 14.9, 0.26, 1.32, 0, 14.48, 0.22, mats.rossazzurriRed);
    const maxiFace = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 6.6), mats.maxischermoMat);
    maxiFace.position.set(0, 18.4, 0.88);
    maxiGroup.add(maxiFace);

    staticGroup.add(maxiGroup);
    circles.push({ x: STADIO_ORIGIN.x + maxiX, z: STADIO_ORIGIN.z + maxiZ, r: 2.8 });
  }

  // =========================================================================
  // 8. VIA CIFALI EXTERIOR WALL — CONTINUOUS SPLIT-UV "50 VOLTI PER IL CIBALI" MURAL
  // =========================================================================
  const muralZ = 43.4;
  const muralHalfW = 42;
  const muralWingW = muralHalfW - sGap; // 38.4 m per wing
  const muralWingCX = sGap + muralWingW * 0.5;

  for (const side of [-1, 1] as const) {
    addBox(staticGroup, muralWingW, 5.3, 1.05, side * muralWingCX, 2.78, muralZ, mats.concrete1937);

    // Continuous split-UV mural plane: West wing gets u=[0..0.46], East wing gets u=[0.54..1.0]
    const muralGeo = new THREE.PlaneGeometry(muralWingW - 1.2, 4.65);
    const uvAttr = muralGeo.attributes.uv;
    const uMin = side === -1 ? 0.0 : 0.54;
    const uMax = side === -1 ? 0.46 : 1.0;
    for (let k = 0; k < uvAttr.count; k++) {
      const origU = uvAttr.getX(k);
      uvAttr.setX(k, uMin + origU * (uMax - uMin));
    }
    uvAttr.needsUpdate = true;

    const muralPlane = new THREE.Mesh(muralGeo, mats.muralCifaliMat);
    muralPlane.position.set(side * muralWingCX, 2.82, muralZ + 0.56);
    staticGroup.add(muralPlane);
  }

  // Overhead lintel spanning South Via Cifali open gate + framing travertine pilasters
  addBox(staticGroup, southGateW + 1.4, 1.45, 1.45, 0, 4.98, muralZ, mats.concrete1937);
  addBox(staticGroup, southGateW + 1.0, 0.28, 1.52, 0, 4.34, muralZ, mats.rossazzurriBlue);
  addBox(staticGroup, 84.8, 0.42, 1.45, 0, 5.64, muralZ, mats.concreteDark);
  for (const px of [-41.6, -22.5, -(sGap + 0.48), sGap + 0.48, 22.5, 41.6]) {
    addBox(staticGroup, 0.95, 5.8, 1.42, px, 2.9, muralZ + 0.06, mats.concrete1937);
  }

  // Multi-layered Mediterranean trees bordering Piazza Spedini & Via Cifali (clear of spawn & portals)
  const treePositions: [number, number][] = [
    [-34, -51.2], [-14.5, -52.2], [14.5, -52.2], [34, -51.2], [46, -47.2],
    [-46, 51.0], [-22, 51.8], [22, 51.8], [46, 51.0],
  ];
  for (const [tx, tz] of treePositions) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.34, 3.4, 6), mats.treeTrunk);
    trunk.position.set(tx, 1.85, tz);
    staticGroup.add(trunk);

    const crownMain = new THREE.Mesh(new THREE.DodecahedronGeometry(2.05, 0), mats.foliageGreen);
    crownMain.position.set(tx, 4.35, tz);
    crownMain.scale.set(1.18, 0.85, 1.15);
    staticGroup.add(crownMain);

    const crownSub = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), mats.foliageDark);
    crownSub.position.set(tx + 0.85, 3.85, tz - 0.55);
    crownSub.scale.set(1.0, 0.82, 1.0);
    staticGroup.add(crownSub);

    circles.push({ x: STADIO_ORIGIN.x + tx, z: STADIO_ORIGIN.z + tz, r: 0.7 });
  }

  // =========================================================================
  // 9. ADJACENT CAMPO CIBALINO (TRAINING MINI-PITCH ON NW APRON)
  // =========================================================================
  const cbX = STADIO_METRICS.cibalinoCenterX;
  const cbZ = STADIO_METRICS.cibalinoCenterZ;
  const cbW = STADIO_METRICS.cibalinoHalfW * 2;
  const cbD = STADIO_METRICS.cibalinoHalfD * 2;

  const cbPitch = new THREE.Mesh(new THREE.PlaneGeometry(cbW, cbD), mats.cibalinoPitchMat);
  cbPitch.rotation.x = -Math.PI / 2;
  cbPitch.position.set(cbX, 0.28, cbZ);
  staticGroup.add(cbPitch);

  // Perimeter fence rails & posts on all 4 sides (with pedestrian opening on East side)
  addBox(staticGroup, cbW + 0.4, 0.14, 0.14, cbX, 2.35, cbZ - cbD * 0.5, mats.steelDark);
  addBox(staticGroup, cbW + 0.4, 0.14, 0.14, cbX, 2.35, cbZ + cbD * 0.5, mats.steelDark);
  addBox(staticGroup, 0.14, 0.14, cbD + 0.4, cbX - cbW * 0.5, 2.35, cbZ, mats.steelDark);
  for (let fx = -cbW * 0.5; fx <= cbW * 0.5; fx += 5.0) {
    addBox(staticGroup, 0.12, 2.35, 0.12, cbX + fx, 1.25, cbZ - cbD * 0.5, mats.steelDark);
    addBox(staticGroup, 0.12, 2.35, 0.12, cbX + fx, 1.25, cbZ + cbD * 0.5, mats.steelDark);
  }
  for (let fz = -cbD * 0.5; fz <= cbD * 0.5; fz += 3.6) {
    addBox(staticGroup, 0.12, 2.35, 0.12, cbX - cbW * 0.5, 1.25, cbZ + fz, mats.steelDark);
  }
  // 2 Compact Cibalino training light poles
  for (const lz of [-cbD * 0.5 - 0.3, cbD * 0.5 + 0.3]) {
    addBox(staticGroup, 0.24, 9.2, 0.24, cbX, 4.7, cbZ + lz, mats.steelDark);
    addBox(staticGroup, 1.8, 0.55, 0.35, cbX, 9.2, cbZ + lz, mats.floodlightLed);
  }
  // 2 Mini 3D Goals with nets
  for (const dir of [-1, 1] as const) {
    const mgx = cbX + dir * (cbW * 0.45);
    const mw = 3.4;
    const mh = 1.65;
    const md = 1.05;
    addBox(staticGroup, 0.08, mh, 0.08, mgx, 0.28 + mh * 0.5, cbZ - mw * 0.5, mats.goalPostWhite);
    addBox(staticGroup, 0.08, mh, 0.08, mgx, 0.28 + mh * 0.5, cbZ + mw * 0.5, mats.goalPostWhite);
    addBox(staticGroup, 0.08, 0.08, mw, mgx, 0.28 + mh, cbZ, mats.goalPostWhite);
    const mNet = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mats.goalNetMat);
    mNet.position.set(mgx + dir * md, 0.28 + mh * 0.5, cbZ);
    mNet.rotation.y = Math.PI / 2;
    mNet.userData.noBatch = true;
    root.add(mNet);
  }

  // =========================================================================
  // 10. 4 ICONIC CORNER FLOODLIGHT TOWERS (4-CHORD LATTICE + EXACT PITCH AIM!)
  // =========================================================================
  for (const [tx, tz] of STADIO_METRICS.floodlightOffsets) {
    const towerH = 38.5;
    const basePlinthH = 3.2;

    // Reinforced concrete plinth base
    addBox(staticGroup, 3.6, basePlinthH, 3.6, tx, basePlinthH * 0.5, tz, mats.concreteDark);

    // 4-chord tapered steel lattice mast (4 angled corner columns + 6 horizontal bracing rings + X-diagonals)
    const botR = 1.32;
    const topR = 0.52;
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
        0.26,
        mats.steelDark,
      );
    }

    // Horizontal structural rings & diagonal lattice braces along mast height
    const levels = 6;
    for (let lv = 1; lv <= levels; lv++) {
      const f = lv / levels;
      const fPrev = (lv - 1) / levels;
      const yCur = yBot + towerH * f;
      const yPrev = yBot + towerH * fPrev;
      const rCur = botR + (topR - botR) * f;
      const rPrev = botR + (topR - botR) * fPrev;

      // 4 perimeter ring bars
      for (let c = 0; c < 4; c++) {
        const [ax, az] = corners[c];
        const [bx, bz] = corners[(c + 1) % 4];
        addStrut(
          staticGroup,
          new THREE.Vector3(tx + ax * rCur, yCur, tz + az * rCur),
          new THREE.Vector3(tx + bx * rCur, yCur, tz + bz * rCur),
          0.16,
          mats.steelDark,
        );
        // Diagonal truss brace on alternating bays for authentic silhouette without excessive tris
        if (lv % 2 === 1) {
          addStrut(
            staticGroup,
            new THREE.Vector3(tx + ax * rPrev, yPrev, tz + az * rPrev),
            new THREE.Vector3(tx + bx * rCur, yCur, tz + bz * rCur),
            0.12,
            mats.steelDark,
          );
        }
      }
    }

    // Upper maintenance service catwalk platform
    addBox(staticGroup, 3.2, 0.24, 3.2, tx, yTop - 1.2, tz, mats.steelDark);

    // Exact local aiming toward pitch center (0, 1.5, 0) — fixes world-space lookAt bug!
    const headY = yTop + 0.6;
    const dist = Math.hypot(tx, tz);
    const yaw = Math.atan2(-tx, -tz);
    const pitch = Math.atan2(headY - 1.5, dist);

    const headPivot = new THREE.Group();
    headPivot.position.set(tx, headY, tz);
    headPivot.rotation.order = 'YXZ';
    headPivot.rotation.y = yaw;
    headPivot.rotation.x = pitch;

    // Dark steel floodlight cabinet housing + top glare visor
    addBox(headPivot, 8.6, 5.4, 0.9, 0, 0, -0.35, mats.steelDark);
    addBox(headPivot, 8.8, 0.16, 1.45, 0, 2.75, 0.35, mats.steelDark);

    // 3x3 high-intensity LED stadium floodlight banks
    for (const rowY of [-1.55, 0, 1.55]) {
      for (const colX of [-2.6, 0, 2.6]) {
        addBox(headPivot, 2.15, 1.18, 0.24, colX, rowY, 0.22, mats.floodlightLed);
      }
    }
    // Rossazzurri crown bar + glowing red aviation warning beacon atop each tower
    addBox(headPivot, 8.6, 0.34, 0.45, 0, 2.98, -0.1, mats.rossazzurriBlue);
    addBox(headPivot, 0.36, 0.72, 0.36, 0, 3.55, -0.25, mats.aviationRed);
    staticGroup.add(headPivot);

    circles.push({ x: STADIO_ORIGIN.x + tx, z: STADIO_ORIGIN.z + tz, r: 2.35 });
  }

  // =========================================================================
  // 11. PRECISION COLLIDERS (ZERO CORNER LEAKS — NORTH TUNNEL & SOUTH GATE 100% OPEN!)
  // =========================================================================
  // Tribuna A (North) West & East wings — clear walkable tunnel lx ∈ [-4.2, +4.2]
  const northCollW = S + 7.5 - nGap; // spans up to stair towers at +/-29
  const northCollCX = nGap + northCollW * 0.5;
  pushAABB(-northCollCX, -35.8, northCollW, 17.5);
  pushAABB(northCollCX, -35.8, northCollW, 17.5);

  // Tribuna B (South) West & East wings & mural wall — clear walkable gate lx ∈ [-3.6, +3.6]
  const southCollW = 42 - sGap;
  const southCollCX = sGap + southCollW * 0.5;
  pushAABB(-southCollCX, 35.6, southCollW, 17.4);
  pushAABB(southCollCX, 35.6, southCollW, 17.4);

  // Segmented circular collider ring tracing Curva Nord & Curva Sud shells (closes all 4 corners cleanly!)
  const curvaCollR = (rBowlIn + rWallOut) * 0.5; // 34.1 m
  const curvaCollRadius = (rWallOut - rBowlIn) * 0.5; // 7.5 m -> covers [26.6 .. 41.6]
  for (const side of [-1, 1] as const) {
    const cx = side * S;
    const startA = side === 1 ? -Math.PI * 0.46 : Math.PI * 0.54;
    const endA = side === 1 ? Math.PI * 0.46 : Math.PI * 1.46;
    const count = 11;
    for (let i = 0; i < count; i++) {
      const a = startA + ((endA - startA) * i) / (count - 1);
      circles.push({
        x: STADIO_ORIGIN.x + cx + curvaCollR * Math.cos(a),
        z: STADIO_ORIGIN.z + curvaCollR * Math.sin(a),
        r: curvaCollRadius,
      });
    }
  }

  // Ticket kiosks
  pushAABB(-24, -48.5, 5.6, 3.6);
  pushAABB(24, -48.5, 5.6, 3.6);

  // Batch all static opaque meshes by material for ~26 draw calls total
  const groundMats = new Set<THREE.Material>([
    mats.apronAsphalt,
    mats.piazzaStone,
    mats.sidewalkCurb,
    mats.pitchMat,
    mats.infieldTurfMat,
    mats.cibalinoPitchMat,
    mats.trackMat,
  ]);
  batchStaticGroup(staticGroup, isSoftwareGl, groundMats);

  return root;
}