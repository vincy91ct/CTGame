import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AABB, CircleCollider } from '../City';
import { STADIO_ENTRANCES, STADIO_METRICS, STADIO_ORIGIN } from './stadioLayout';
import { createStadioMaterials } from './stadioMaterials';

/**
 * Modular 3D builder for Stadio Angelo Massimino (Quartiere Cibali, Catania).
 * Faithfully models real Google Maps & Street View landmarks (2023-2024 renovation):
 *  - Hybrid striped pitch + 3D goals with nets + corner flags + dugout benches
 *  - 8-lane terracotta Mondo athletics track + Rossazzurri LED perimeter boards
 *  - Tribuna A (North, Coperta) with glass Sky Box / Tribuna Élite & trussed roof canopy
 *  - Tribuna B (South, Via Cifali) with full "CATANIA" Rossazzurri seating mosaic
 *  - Curva Nord (West) & Curva Sud (East) curved Rossazzurri horseshoe terraces
 *  - New 2023-2024 LED Maxischermo on steel lattice gantry above Curva Nord
 *  - Historic 1937 Piazza Vincenzo Spedini rationalist entrance facade, arches & kiosks
 *  - Via Cifali exterior wall displaying the "50 Volti per il Cibali" mural
 *  - Adjacent Campo Cibalino training mini-pitch & 4 tall corner floodlight towers
 *
 * Batches static opaque meshes by material so the entire stadium renders in ~22 draw calls.
 */

function batchStaticGroup(root: THREE.Group): void {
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
    // Ensure consistent attributes (position, normal, uv)
    if (!geom.attributes.normal) geom.computeVertexNormals();
    if (!geom.attributes.uv) {
      const count = geom.attributes.position.count;
      geom.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip extra attributes like tangent/color if present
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
    root.add(mesh);
  }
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
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rotY) m.rotation.y = rotY;
    if (rotX) m.rotation.x = rotX;
    parent.add(m);
    return m;
  };

  const pushAABB = (lx: number, lz: number, w: number, d: number) => {
    colliders.push({
      minX: STADIO_ORIGIN.x + lx - w * 0.5,
      maxX: STADIO_ORIGIN.x + lx + w * 0.5,
      minZ: STADIO_ORIGIN.z + lz - d * 0.5,
      maxZ: STADIO_ORIGIN.z + lz + d * 0.5,
    });
  };

  // =========================================================================
  // 1. PIAZZA VINCENZO SPEDINI, VIA CIFALI PROMENADE & STADIUM APRON
  // =========================================================================
  // Main perimeter urban base
  addBox(staticGroup, 138, 0.24, 112, 0, 0.08, 0, mats.apronAsphalt);
  // Piazza Vincenzo Spedini paved forecourt (North -Z)
  addBox(staticGroup, 128, 0.26, 16, 0, 0.11, -48, mats.piazzaStone);
  // Via Cifali sidewalk promenade (South +Z)
  addBox(staticGroup, 132, 0.26, 12, 0, 0.11, 48.5, mats.sidewalkCurb);

  // =========================================================================
  // 2. 8-LANE ATHLETICS TRACK & HYBRID FOOTBALL PITCH
  // =========================================================================
  const trackGeo = new THREE.CylinderGeometry(1, 1, 0.24, isSoftwareGl ? 32 : 48);
  const trackMesh = new THREE.Mesh(trackGeo, mats.trackMat);
  trackMesh.scale.set(STADIO_METRICS.trackRx, 1, STADIO_METRICS.trackRz);
  trackMesh.position.set(0, 0.18, 0);
  staticGroup.add(trackMesh);

  // Hybrid striped grass pitch (plane right atop track)
  const pitchMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(STADIO_METRICS.pitchW, STADIO_METRICS.pitchD),
    mats.pitchMat,
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.set(0, 0.34, 0);
  staticGroup.add(pitchMesh);

  // 3D Football Goals with posts, crossbar, back stanchions & semi-transparent nets
  for (const dir of [-1, 1]) {
    const gx = dir * (STADIO_METRICS.pitchW * 0.5 - 2.6);
    const goalW = 7.4;
    const goalH = 2.55;
    const goalD = 2.1;
    // Left & right goalposts + crossbar
    addBox(staticGroup, 0.16, goalH, 0.16, gx, 0.34 + goalH / 2, -goalW / 2, mats.goalPostWhite);
    addBox(staticGroup, 0.16, goalH, 0.16, gx, 0.34 + goalH / 2, goalW / 2, mats.goalPostWhite);
    addBox(staticGroup, 0.16, 0.16, goalW + 0.16, gx, 0.34 + goalH, 0, mats.goalPostWhite);
    // Back frame supports
    addBox(staticGroup, 0.1, goalH * 0.92, 0.1, gx + dir * goalD, 0.34 + goalH * 0.46, -goalW / 2, mats.goalPostWhite);
    addBox(staticGroup, 0.1, goalH * 0.92, 0.1, gx + dir * goalD, 0.34 + goalH * 0.46, goalW / 2, mats.goalPostWhite);
    addBox(staticGroup, 0.1, 0.1, goalW, gx + dir * goalD, 0.34 + goalH * 0.92, 0, mats.goalPostWhite);

    // Goal net (back, top, sides)
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(goalW, goalH), mats.goalNetMat);
    backNet.position.set(gx + dir * goalD, 0.34 + goalH / 2, 0);
    backNet.rotation.y = Math.PI / 2;
    backNet.userData.noBatch = true;
    root.add(backNet);

    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(goalD, goalW), mats.goalNetMat);
    topNet.position.set(gx + dir * (goalD / 2), 0.34 + goalH, 0);
    topNet.rotation.x = -Math.PI / 2;
    topNet.userData.noBatch = true;
    root.add(topNet);
  }

  // 4 Corner Flags (Rossazzurri pennants)
  for (const cx of [-30.4, 30.4]) {
    for (const cz of [-17.8, 17.8]) {
      addBox(staticGroup, 0.08, 1.6, 0.08, cx, 1.14, cz, mats.goalPostWhite);
      addBox(staticGroup, 0.55, 0.36, 0.05, cx + 0.28, 1.75, cz, cx < 0 ? mats.rossazzurriRed : mats.rossazzurriBlue);
    }
  }

  // 2 Team Dugout Benches (Tribuna A touchline)
  for (const bx of [-11.5, 11.5]) {
    addBox(staticGroup, 6.2, 1.65, 0.18, bx, 1.15, -22.2, mats.skyBoxGlass);
    addBox(staticGroup, 6.4, 0.14, 1.5, bx, 2.02, -21.6, mats.roofWhite);
    addBox(staticGroup, 5.6, 0.46, 0.55, bx, 0.62, -21.7, bx < 0 ? mats.rossazzurriBlue : mats.rossazzurriRed);
  }

  // Perimeter LED Advertising Boards around touchlines (split at North & South walk-in gates!)
  const nGap = STADIO_ENTRANCES.northTunnel.halfW; // 4.2
  const sGap = STADIO_ENTRANCES.southGate.halfW;   // 3.6
  const northLedHalfW = 32 - nGap;
  const southLedHalfW = 32 - sGap;
  addBox(staticGroup, northLedHalfW, 1.05, 0.25, -(nGap + northLedHalfW * 0.5), 0.85, -24.5, mats.ledBoardMat);
  addBox(staticGroup, northLedHalfW, 1.05, 0.25, nGap + northLedHalfW * 0.5, 0.85, -24.5, mats.ledBoardMat);
  addBox(staticGroup, southLedHalfW, 1.05, 0.25, -(sGap + southLedHalfW * 0.5), 0.85, 24.5, mats.ledBoardMat);
  addBox(staticGroup, southLedHalfW, 1.05, 0.25, sGap + southLedHalfW * 0.5, 0.85, 24.5, mats.ledBoardMat);
  addBox(staticGroup, 0.25, 1.05, 36, -36.5, 0.85, 0, mats.ledBoardMat);
  addBox(staticGroup, 0.25, 1.05, 36, 36.5, 0.85, 0, mats.ledBoardMat);

  // =========================================================================
  // 3. TRIBUNA A (NORTH -Z, COPERTA) + WALK-IN PLAYERS' TUNNEL + SKY BOX + CANOPY
  // =========================================================================
  const tribAWidth = 74;
  const tribAWingW = tribAWidth * 0.5 - nGap; // 32.8 m per side
  const tribAWingCX = nGap + tribAWingW * 0.5;

  // Left & Right full-height Tribuna A sloped seating decks (clear of central walk-in tunnel!)
  for (const side of [-1, 1] as const) {
    const wingSlope = new THREE.Mesh(
      new THREE.PlaneGeometry(tribAWingW, 16.5),
      mats.seatsRossazzurri,
    );
    wingSlope.position.set(side * tribAWingCX, 5.8, -33.6);
    wingSlope.rotation.x = -Math.PI * 0.26;
    staticGroup.add(wingSlope);

    // Concrete supporting mass under Tribuna A wings
    addBox(staticGroup, tribAWingW, 10.6, 8.6, side * tribAWingCX, 5.3, -38.8, mats.concrete1937);
    // Front parapet wall facing athletics track
    addBox(staticGroup, tribAWingW, 1.55, 0.65, side * tribAWingCX, 1.05, -27.2, mats.concreteDark);
    addBox(staticGroup, tribAWingW, 0.36, 0.72, side * tribAWingCX, 1.9, -27.2, mats.rossazzurriBlue);
  }

  // Upper Tribuna A bridge slab & elevated center seating spanning OVER the 4.5 m tall walk-in tunnel
  const centerTunnelW = nGap * 2;
  addBox(staticGroup, centerTunnelW + 0.4, 5.9, 8.6, 0, 7.65, -38.8, mats.concrete1937);
  const centerUpperSlope = new THREE.Mesh(
    new THREE.PlaneGeometry(centerTunnelW + 0.3, 9.4),
    mats.seatsRossazzurri,
  );
  centerUpperSlope.position.set(0, 8.05, -35.8);
  centerUpperSlope.rotation.x = -Math.PI * 0.26;
  staticGroup.add(centerUpperSlope);

  // Illuminated Rossazzurri Walk-In Players' Tunnel (Piazza Spedini -> Athletics Track -> Pitch)
  // Green turf runner carpet floor guiding visitors straight onto the pitch
  addBox(staticGroup, centerTunnelW - 0.5, 0.08, 19.6, 0, 0.26, -34.8, mats.foliageGreen);
  // Tunnel ceiling slab (y = 4.55) + 4 warm LED light strips
  addBox(staticGroup, centerTunnelW + 0.6, 0.34, 17.6, 0, 4.65, -35.4, mats.concreteDark);
  for (const lz of [-41.5, -37.2, -32.8, -28.6]) {
    addBox(staticGroup, centerTunnelW - 1.2, 0.12, 0.55, 0, 4.44, lz, mats.floodlightLed);
  }
  // Left & Right Rossazzurri striped tunnel interior walls
  for (const side of [-1, 1] as const) {
    const wx = side * (nGap + 0.16);
    addBox(staticGroup, 0.32, 4.4, 17.2, wx, 2.35, -35.4, mats.concrete1937);
    addBox(staticGroup, 0.38, 0.52, 16.8, wx, 2.65, -35.4, mats.rossazzurriRed);
    addBox(staticGroup, 0.38, 0.52, 16.8, wx, 2.08, -35.4, mats.rossazzurriBlue);
  }
  // Pitch-side tunnel portal lintel facing the field
  addBox(staticGroup, centerTunnelW + 0.8, 0.72, 0.72, 0, 4.82, -27.2, mats.rossazzurriBlue);
  addBox(staticGroup, centerTunnelW + 0.8, 0.36, 0.76, 0, 4.34, -27.2, mats.rossazzurriRed);

  // Central Sky Box / Tribuna Élite glass press pavilion perched at top of Tribuna A
  addBox(staticGroup, 28, 3.6, 4.4, 0, 12.2, -39.4, mats.concreteDark);
  addBox(staticGroup, 26.4, 2.5, 0.35, 0, 12.3, -37.1, mats.skyBoxGlass);
  // Glass mullions along Sky Box
  for (let mx = -12; mx <= 12; mx += 4) {
    addBox(staticGroup, 0.22, 2.7, 0.45, mx, 12.3, -37.05, mats.steelDark);
  }

  // Iconic Cantilevered Roof Canopy over Tribuna A
  const canopyY = 16.2;
  addBox(staticGroup, tribAWidth + 4, 0.75, 15.2, 0, canopyY, -35.8, mats.roofWhite, 0, 0.06);
  // Bold Rossazzurri double fascia stripe along canopy leading edge
  addBox(staticGroup, tribAWidth + 4.2, 0.55, 0.45, 0, canopyY - 0.55, -28.2, mats.rossazzurriBlue);
  addBox(staticGroup, tribAWidth + 4.2, 0.42, 0.45, 0, canopyY - 1.0, -28.2, mats.rossazzurriRed);
  // Structural steel cantilevered trusses & rear concrete buttresses (skip rx = 0 so tunnel entrance stays clear!)
  for (let rx = -34; rx <= 34; rx += 8.5) {
    if (Math.abs(rx) > 4.5) {
      addBox(staticGroup, 0.65, 16.4, 1.2, rx, 8.2, -42.4, mats.concrete1937);
    }
    addBox(staticGroup, 0.45, 1.05, 15.0, rx, canopyY + 0.55, -35.6, mats.steelDark, 0, 0.06);
  }

  // =========================================================================
  // 4. TRIBUNA B (SOUTH +Z, VIA CIFALI) WITH "CATANIA" MOSAIC + OPEN SOUTH GATE
  // =========================================================================
  const tribBWidth = 76;
  const tribBWingW = tribBWidth * 0.5 - sGap; // 34.4 m per side
  const tribBWingCX = sGap + tribBWingW * 0.5;

  // Full-width elevated "CATANIA" Rossazzurri mosaic tier perched above the 4.0 m South Via Cifali gate!
  const tribBUpperMosaic = new THREE.Mesh(
    new THREE.PlaneGeometry(tribBWidth, 10.6),
    mats.seatsTribunaBMosaic,
  );
  tribBUpperMosaic.position.set(0, 7.6, 35.6);
  tribBUpperMosaic.rotation.y = Math.PI;
  tribBUpperMosaic.rotation.x = -Math.PI * 0.26; // faces -Z (pitch)
  staticGroup.add(tribBUpperMosaic);

  // Lower left/right seating decks, concrete wedges & parapets flanking the open South Via Cifali passage
  for (const side of [-1, 1] as const) {
    const lowerSlope = new THREE.Mesh(
      new THREE.PlaneGeometry(tribBWingW, 6.2),
      mats.seatsRossazzurri,
    );
    lowerSlope.position.set(side * tribBWingCX, 2.75, 29.8);
    lowerSlope.rotation.y = Math.PI;
    lowerSlope.rotation.x = -Math.PI * 0.26;
    staticGroup.add(lowerSlope);

    addBox(staticGroup, tribBWingW, 10.2, 8.2, side * tribBWingCX, 5.1, 38.8, mats.concrete1937);
    addBox(staticGroup, tribBWingW, 1.55, 0.65, side * tribBWingCX, 1.05, 27.4, mats.concreteDark);
    addBox(staticGroup, tribBWingW, 0.36, 0.72, side * tribBWingCX, 1.9, 27.4, mats.rossazzurriRed);
  }
  // Upper bridge concrete slab over South Via Cifali walk-in gate (y = 4.2..10.2)
  const southGateW = sGap * 2;
  addBox(staticGroup, southGateW + 0.4, 6.0, 8.2, 0, 7.2, 38.8, mats.concrete1937);
  addBox(staticGroup, southGateW - 0.4, 0.08, 19.2, 0, 0.26, 35.2, mats.apronAsphalt);
  for (const lz of [29.5, 34.5, 39.5]) {
    addBox(staticGroup, southGateW - 1.2, 0.12, 0.5, 0, 4.12, lz, mats.floodlightLed);
  }

  // Rear concrete buttress ribs on Tribuna B exterior (clear of center gate)
  for (let rx = -34; rx <= 34; rx += 8.5) {
    if (Math.abs(rx) > 4.2) {
      addBox(staticGroup, 0.75, 10.8, 1.1, rx, 5.4, 42.9, mats.concreteDark);
    }
  }

  // =========================================================================
  // 5. CURVA NORD (WEST -X) & CURVA SUD (EAST +X) HORSESHOE TERRACES
  // =========================================================================
  const curveSegs = isSoftwareGl ? 12 : 16;
  const buildCurva = (side: -1 | 1) => {
    const startA = side === -1 ? Math.PI * 0.68 : -Math.PI * 0.32;
    const endA = side === -1 ? Math.PI * 1.32 : Math.PI * 0.32;
    const rxInner = 43.8;
    const rzInner = 28.4;
    const rxOuter = 56.8;
    const rzOuter = 40.4;

    for (let i = 0; i < curveSegs; i++) {
      const a0 = startA + ((endA - startA) * i) / curveSegs;
      const a1 = startA + ((endA - startA) * (i + 1)) / curveSegs;
      const aMid = (a0 + a1) * 0.5;
      const cosM = Math.cos(aMid);
      const sinM = Math.sin(aMid);

      const ix = cosM * rxInner;
      const iz = sinM * rzInner;
      const ox = cosM * rxOuter;
      const oz = sinM * rzOuter;
      const mx = (ix + ox) * 0.5;
      const mz = (iz + oz) * 0.5;

      const x0 = Math.cos(a0) * ((rxInner + rxOuter) * 0.5);
      const z0 = Math.sin(a0) * ((rzInner + rzOuter) * 0.5);
      const x1 = Math.cos(a1) * ((rxInner + rxOuter) * 0.5);
      const z1 = Math.sin(a1) * ((rzInner + rzOuter) * 0.5);
      const segW = Math.hypot(x1 - x0, z1 - z0) + 1.8;
      // Outward radial angle pointing from pitch center toward segment
      const inwardYaw = Math.atan2(-mx, -mz);

      // Sloped Rossazzurri seating deck cleanly tilted inward toward the pitch
      const seatDeck = new THREE.Mesh(
        new THREE.BoxGeometry(segW, 0.7, 13.6),
        mats.seatsRossazzurri,
      );
      seatDeck.position.set(mx, 5.1, mz);
      seatDeck.rotation.order = 'YXZ';
      seatDeck.rotation.y = inwardYaw;
      seatDeck.rotation.x = 0.56;
      staticGroup.add(seatDeck);

      // Exterior curved rationalist perimeter shell wall (seamless overlap)
      const wall = addBox(staticGroup, segW + 2.2, 10.4, 2.4, ox, 5.2, oz, mats.concrete1937);
      wall.rotation.y = inwardYaw;

      // Vertical architectural fin ribs on exterior facade
      const fin = addBox(
        staticGroup,
        0.65,
        10.9,
        1.15,
        ox * 1.018,
        5.45,
        oz * 1.018,
        mats.concreteDark,
      );
      fin.rotation.y = inwardYaw;

      // Inner vomitoria tunnel portals on alternate segments
      if (i === 3 || i === curveSegs - 4) {
        const vom = addBox(staticGroup, 3.2, 2.6, 1.6, ix * 1.04, 2.4, iz * 1.04, mats.steelDark);
        vom.rotation.y = inwardYaw;
      }
    }
  };
  buildCurva(-1); // Curva Nord (West)
  buildCurva(1);  // Curva Sud (East)

  // =========================================================================
  // 6. NEW 2023-2024 ELECTRONIC LED MAXISCHERMO (ABOVE CURVA NORD)
  // =========================================================================
  const maxiX = -56.2;
  const maxiZ = -14.5;
  const maxiYaw = Math.PI * 0.38;
  const maxiGroup = new THREE.Group();
  maxiGroup.position.set(maxiX, 0, maxiZ);
  maxiGroup.rotation.y = maxiYaw;
  // Twin steel gantry support masts
  addBox(maxiGroup, 0.75, 18.5, 0.75, -5.2, 9.25, 0, mats.steelDark);
  addBox(maxiGroup, 0.75, 18.5, 0.75, 5.2, 9.25, 0, mats.steelDark);
  addBox(maxiGroup, 11.4, 0.65, 0.65, 0, 12.6, 0, mats.steelDark);
  // Display housing frame + illuminated LED scoreboard face
  addBox(maxiGroup, 14.8, 7.6, 1.25, 0, 18.2, 0.2, mats.steelDark);
  const maxiFace = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 6.6), mats.maxischermoMat);
  maxiFace.position.set(0, 18.2, 0.88);
  maxiGroup.add(maxiFace);
  staticGroup.add(maxiGroup);

  // =========================================================================
  // 7. PIAZZA VINCENZO SPEDINI 1937 RATIONALIST ENTRANCE FACADE (OPEN CENTRAL PORTAL!)
  // =========================================================================
  // Left & Right wings of historic 1937 portal wall flanking the 8.4 m open walk-in Players' Tunnel
  const facadeWingW = 29 - nGap; // 24.8 m per wing
  const facadeWingCX = nGap + facadeWingW * 0.5;
  for (const side of [-1, 1] as const) {
    addBox(staticGroup, facadeWingW, 7.8, 1.4, side * facadeWingCX, 3.9, -43.5, mats.concrete1937);
  }
  // Monumental overhead portal lintel spanning above the 4.5 m tall walk-in opening
  addBox(staticGroup, centerTunnelW + 1.4, 3.1, 1.65, 0, 6.25, -43.5, mats.concrete1937);
  addBox(staticGroup, centerTunnelW + 0.8, 0.28, 1.75, 0, 4.72, -43.5, mats.rossazzurriRed);
  addBox(staticGroup, centerTunnelW + 0.8, 0.24, 1.75, 0, 4.98, -43.5, mats.rossazzurriBlue);

  // Monumental central entrance cornice & "STADIO ANGELO MASSIMINO · CIBALI" frieze above archway (unobstructed!)
  const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(34, 2.8), mats.spediniSignMat);
  signPlane.position.set(0, 6.42, -44.48);
  signPlane.rotation.y = Math.PI; // faces North toward Piazza Spedini
  staticGroup.add(signPlane);

  // Rationalist entrance pilasters supporting the frieze cornice cleanly without slicing the lettering
  for (const gx of [-22, -13.4, -4.9, 4.9, 13.4, 22]) {
    addBox(staticGroup, 1.5, 5.0, 2.2, gx, 2.5, -43.7, mats.concrete1937);
  }
  for (const bx of [-17.7, -9.15, 9.15, 17.7]) {
    addBox(staticGroup, 6.6, 3.5, 0.5, bx, 1.75, -44.0, mats.steelDark);
  }
  // Vertical Rossazzurri entrance banners flanking main portal
  addBox(staticGroup, 1.5, 5.6, 0.16, -18.5, 4.1, -44.35, mats.rossazzurriRed);
  addBox(staticGroup, 1.5, 5.6, 0.16, -16.7, 4.1, -44.35, mats.rossazzurriBlue);
  addBox(staticGroup, 1.5, 5.6, 0.16, 16.7, 4.1, -44.35, mats.rossazzurriBlue);
  addBox(staticGroup, 1.5, 5.6, 0.16, 18.5, 4.1, -44.35, mats.rossazzurriRed);

  // 2 Ticket Booth Kiosks ("Biglietteria") on Piazza Spedini apron
  for (const kx of [-24, 24]) {
    addBox(staticGroup, 5.2, 3.1, 3.2, kx, 1.75, -47.5, mats.concrete1937);
    addBox(staticGroup, 5.6, 0.35, 3.8, kx, 3.45, -47.5, mats.rossazzurriBlue);
    addBox(staticGroup, 3.4, 1.35, 0.18, kx, 1.95, -49.15, mats.skyBoxGlass);
  }

  // Mediterranean trees bordering Piazza Spedini (west/east edges — clear of spawn center & walk-in portal!)
  const treePositions: [number, number][] = [
    [-33, -51], [-14, -52.5], [14, -52.5], [33, -51], [46, -47],
    [-46, 51], [-22, 51.8], [22, 51.8], [46, 51],
  ];
  for (const [tx, tz] of treePositions) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 3.4, 6), mats.treeTrunk);
    trunk.position.set(tx, 1.9, tz);
    staticGroup.add(trunk);
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 0), mats.foliageGreen);
    crown.position.set(tx, 4.4, tz);
    crown.scale.set(1.1, 0.9, 1.1);
    staticGroup.add(crown);
    circles.push({ x: STADIO_ORIGIN.x + tx, z: STADIO_ORIGIN.z + tz, r: 0.7 });
  }

  // =========================================================================
  // 8. VIA CIFALI EXTERIOR WALL — "50 VOLTI PER IL CIBALI" MURAL + OPEN SOUTH GATE
  // =========================================================================
  // Left & Right wings of exterior wall along Via Cifali flanking the 7.2 m open walk-in gate
  const muralWingW = 42 - sGap; // 38.4 m per wing
  const muralWingCX = sGap + muralWingW * 0.5;
  for (const side of [-1, 1] as const) {
    addBox(staticGroup, muralWingW, 5.2, 0.95, side * muralWingCX, 2.75, 43.4, mats.concrete1937);
    const muralPlane = new THREE.Mesh(new THREE.PlaneGeometry(muralWingW - 1.2, 4.6), mats.muralCifaliMat);
    muralPlane.position.set(side * muralWingCX, 2.8, 43.94);
    staticGroup.add(muralPlane);
  }
  // Overhead beam spanning the South Via Cifali open gate (y = 4.25..5.65)
  addBox(staticGroup, southGateW + 1.2, 1.35, 1.35, 0, 4.95, 43.4, mats.concrete1937);
  addBox(staticGroup, southGateW + 0.8, 0.28, 1.42, 0, 4.35, 43.4, mats.rossazzurriBlue);
  addBox(staticGroup, 84.8, 0.42, 1.35, 0, 5.55, 43.4, mats.concreteDark);
  for (const px of [-41, -(sGap + 0.45), sGap + 0.45, 41]) {
    addBox(staticGroup, 0.95, 5.7, 1.35, px, 2.85, 43.45, mats.concrete1937);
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
  // Low perimeter fence posts around Campo Cibalino
  addBox(staticGroup, cbW + 0.4, 2.1, 0.16, cbX, 1.25, cbZ - cbD / 2, mats.steelDark);
  addBox(staticGroup, 0.16, 2.1, cbD + 0.4, cbX - cbW / 2, 1.25, cbZ, mats.steelDark);
  // Mini goals
  for (const dir of [-1, 1]) {
    addBox(staticGroup, 0.9, 1.6, 3.6, cbX + dir * (cbW * 0.44), 1.05, cbZ, mats.goalPostWhite);
  }

  // =========================================================================
  // 10. 4 ICONIC TALL CORNER FLOODLIGHT TOWERS (VISIBLE ACROSS CATANIA!)
  // =========================================================================
  for (const [tx, tz] of STADIO_METRICS.floodlightOffsets) {
    const towerH = 38.5;
    // Reinforced concrete plinth base
    addBox(staticGroup, 3.8, 3.4, 3.8, tx, 1.7, tz, mats.concreteDark);
    // Tapered steel lattice pylon
    const pylon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 1.45, towerH, 8),
      mats.steelDark,
    );
    pylon.position.set(tx, towerH * 0.5 + 1.5, tz);
    staticGroup.add(pylon);

    // Mid & upper structural maintenance rings
    for (const ry of [14, 24, 33]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.55, 8), mats.steelDark);
      ring.position.set(tx, ry, tz);
      staticGroup.add(ring);
    }

    // Tilted Floodlight Head Array aimed straight at center circle
    const headPivot = new THREE.Group();
    headPivot.position.set(tx, towerH + 1.2, tz);
    headPivot.lookAt(STADIO_ORIGIN.x, 2, STADIO_ORIGIN.z);

    // Dark steel frame housing
    addBox(headPivot, 8.2, 4.8, 0.9, 0, 0, -0.35, mats.steelDark);
    // Glowing multi-bank LED floodlight panels
    for (const rowY of [-1.15, 1.15]) {
      for (const colX of [-2.4, 0, 2.4]) {
        addBox(headPivot, 2.0, 1.65, 0.25, colX, rowY, 0.22, mats.floodlightLed);
      }
    }
    // Rossazzurri accent crown bar atop floodlight bank
    addBox(headPivot, 8.2, 0.38, 0.45, 0, 2.6, 0, mats.rossazzurriBlue);
    staticGroup.add(headPivot);

    circles.push({ x: STADIO_ORIGIN.x + tx, z: STADIO_ORIGIN.z + tz, r: 2.3 });
  }

  // =========================================================================
  // 11. COLLIDERS (Split around North Piazza Spedini tunnel & South Via Cifali gate — pitch 100% walkable!)
  // =========================================================================
  const northCollW = 38 - nGap; // 33.8 m per wing, clear gap lx ∈ [-4.2, +4.2]
  const northCollCX = nGap + northCollW * 0.5;
  pushAABB(-northCollCX, -39.2, northCollW, 10.5); // Tribuna A West wing
  pushAABB(northCollCX, -39.2, northCollW, 10.5);  // Tribuna A East wing

  const southCollW = 42 - sGap; // 38.4 m per wing, clear gap lx ∈ [-3.6, +3.6]
  const southCollCX = sGap + southCollW * 0.5;
  pushAABB(-southCollCX, 39.6, southCollW, 9.6);   // Tribuna B West wing & mural wall
  pushAABB(southCollCX, 39.6, southCollW, 9.6);    // Tribuna B East wing & mural wall

  pushAABB(-55.5, 0, 12.5, 58);   // Curva Nord shell
  pushAABB(55.5, 0, 12.5, 58);    // Curva Sud shell
  pushAABB(-24, -47.5, 5.4, 3.4); // West ticket kiosk
  pushAABB(24, -47.5, 5.4, 3.4);  // East ticket kiosk

  // Batch all static meshes by material for ~22 draw calls total
  batchStaticGroup(staticGroup);

  return root;
}
