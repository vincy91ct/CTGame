import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { makeOBB, obbToCollider, type Point2D } from '../orientedFrame';
import type { LungomareMaterials } from './materials';
import {
  DEPOSITO_OFFICINE_POLYGON,
  DEPOSITO_ROTONDA_ARC_END,
  DEPOSITO_ROTONDA_ARC_START,
  DEPOSITO_ROTONDA_CENTER,
  DEPOSITO_ROTONDA_INNER_R,
  DEPOSITO_ROTONDA_OUTER_R,
  STAZIONE_EUROPA_STATION,
} from './piazzaEuropaLayout';

function extrudeWorldPoly(
  poly: readonly Point2D[],
  height: number,
  yBottom: number,
  mat: THREE.Material,
  castShadow: boolean,
  receiveShadow: boolean,
): THREE.Mesh {
  const pts2 = poly.map(([wx, wz]) => new THREE.Vector2(wx, -wz));
  if (THREE.ShapeUtils.isClockWise(pts2)) {
    pts2.reverse();
  }
  const shape = new THREE.Shape(pts2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = yBottom;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

/**
 * Builds Stazione Catania Europa (FS) and Deposito Locomotive di Catania:
 * - Raised passenger platform & cantilevered modernist steel/corrugated shelter (`Stazione Europa`)
 * - Multi-track railway ballast yard with InstancedMesh sleepers & twin steel rails
 * - L-shaped Officine locomotive repair shed with 5 diagonal sawtooth clerestory roofs
 * - Semicircular 14-bay terracotta-roofed Rotonda roundhouse + recessed steel turntable pit & radial spurs
 */
export function buildDepositoLocomotiveModule(
  mats: LungomareMaterials,
  colliders: AABB[],
  _circles: CircleCollider[],
  isSoftwareGl: boolean,
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'catania-deposito-locomotive';
  const cast = !isSoftwareGl;

  // ── 1. STAZIONE CATANIA EUROPA & CORRIDOR RAIL TRACKS ─────────────────────
  {
    // Gravel rail ballast bed extending from Piazza Giovanni XXIII corridor up past Stazione Europa toward Deposito switchyard
    const ballastCorridor = new THREE.Mesh(new THREE.BoxGeometry(28.0, 0.14, 240.0), mats.ballast);
    ballastCorridor.position.set(1668.0, 0.04, -1470.0);
    ballastCorridor.rotation.y = -STAZIONE_EUROPA_STATION.railYaw * 0.68;
    ballastCorridor.receiveShadow = true;
    group.add(ballastCorridor);

    // Raised passenger platform (1644..1664, z -1465..-1395)
    const plat = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.56, 66.0), mats.travertine);
    plat.position.set(STAZIONE_EUROPA_STATION.x, 0.28, STAZIONE_EUROPA_STATION.z - 6.0);
    plat.rotation.y = -0.19;
    plat.castShadow = cast;
    plat.receiveShadow = true;
    group.add(plat);

    // Yellow/white tactile platform coping edge
    const platEdge = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.58, 65.8), mats.limestone);
    platEdge.position.set(STAZIONE_EUROPA_STATION.x + 4.1, 0.29, STAZIONE_EUROPA_STATION.z - 6.0);
    platEdge.rotation.y = -0.19;
    group.add(platEdge);

    // Cantilevered Stazione Europa corrugated shelter (composite 4-part transit canopy)
    const canopyGroup = new THREE.Group();
    canopyGroup.position.set(STAZIONE_EUROPA_STATION.x, 0.56, STAZIONE_EUROPA_STATION.z - 6.0);
    canopyGroup.rotation.y = -0.19;
    for (const pz of [-21, -7, 7, 21]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.6, 0.32), mats.ironRail);
      col.position.set(-0.6, 1.8, pz);
      col.castShadow = cast;
      canopyGroup.add(col);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.22, 0.24), mats.ironRail);
      beam.position.set(0.4, 3.62, pz);
      canopyGroup.add(beam);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.16, 48.0), mats.corrugatedRoof);
    roof.position.set(0.5, 3.82, 0);
    roof.castShadow = cast;
    roof.receiveShadow = true;
    canopyGroup.add(roof);

    // Waiting shelter bench + illuminated station fascia
    const signBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.58, 12.0), mats.chioscoAwning);
    signBox.position.set(3.4, 3.35, 0);
    canopyGroup.add(signBox);
    group.add(canopyGroup);

    // Continuous twin railway tracks (Eastbound & Westbound coastal mainline)
    const sleeperGeo = new THREE.BoxGeometry(2.45, 0.10, 0.24);
    const sleeperCount = 340;
    const sleepers = new THREE.InstancedMesh(sleeperGeo, mats.woodDark, sleeperCount);
    sleepers.frustumCulled = false;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.19);
    const s1 = new THREE.Vector3(1, 1, 1);
    let si = 0;
    for (const trackOffset of [5.8, 10.6]) {
      const railYaw = -0.19;
      const cosR = Math.cos(railYaw);
      const sinR = Math.sin(railYaw);
      const len = 210;
      for (let d = -len * 0.5; d <= len * 0.5 && si < sleeperCount; d += 1.25) {
        const sx = STAZIONE_EUROPA_STATION.x + trackOffset * cosR + d * sinR;
        const sz = STAZIONE_EUROPA_STATION.z - 8 + trackOffset * -sinR + d * cosR;
        m4.compose(new THREE.Vector3(sx, 0.11, sz), q, s1);
        sleepers.setMatrixAt(si++, m4);
      }
      for (const railSide of [-0.72, 0.72]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, len), mats.railSteel);
        rail.position.set(
          STAZIONE_EUROPA_STATION.x + (trackOffset + railSide) * cosR,
          0.18,
          STAZIONE_EUROPA_STATION.z - 8 - (trackOffset + railSide) * sinR,
        );
        rail.rotation.y = railYaw;
        group.add(rail);
      }
    }
    sleepers.count = si;
    sleepers.instanceMatrix.needsUpdate = true;
    group.add(sleepers);
  }

  // ── 2. OFFICINE WORKSHOP HALL (DEPOSITO_OFFICINE_POLYGON) ──────────────────
  {
    const wallH = 7.4;
    const hall = extrudeWorldPoly(DEPOSITO_OFFICINE_POLYGON, wallH, 0.12, mats.brickIndustrial, cast, true);
    group.add(hall);

    // Sawtooth industrial roof bays across the main ~60 m × 66 m hall (aligned to real Officine orientation)
    const officineYaw = Math.atan2(49.6, -33.4); // matches edge p3 -> p2
    const sawtoothGroup = new THREE.Group();
    sawtoothGroup.position.set(1743.0, wallH + 0.12, -1550.5);
    sawtoothGroup.rotation.y = -officineYaw + Math.PI * 0.5;

    for (let i = -2; i <= 2; i++) {
      const bayZ = i * 12.2;
      const slope = new THREE.Mesh(new THREE.BoxGeometry(58.0, 0.24, 11.4), mats.corrugatedRoof);
      slope.position.set(0, 1.35, bayZ - 0.6);
      slope.rotation.x = 0.24;
      slope.castShadow = cast;
      slope.receiveShadow = true;
      sawtoothGroup.add(slope);

      const clerestory = new THREE.Mesh(new THREE.BoxGeometry(57.4, 2.1, 0.22), mats.glassShop);
      clerestory.position.set(0, 1.35, bayZ + 4.9);
      sawtoothGroup.add(clerestory);
    }
    group.add(sawtoothGroup);

    // Solid OBB-backed colliders for main hall & SW annex
    colliders.push(obbToCollider(makeOBB(1743.5, -1550.5, 32.0, 29.0, -0.59)));
    colliders.push(obbToCollider(makeOBB(1693.0, -1553.0, 14.0, 10.0, -0.59)));
  }

  // ── 3. DEPOSITO LOCOMOTIVE ROTONDA (14-BAY ROUNDHOUSE + STEEL TURNTABLE) ───
  {
    const cx = DEPOSITO_ROTONDA_CENTER.x;
    const cz = DEPOSITO_ROTONDA_CENTER.z;

    // Gravel yard apron connecting Officine & Rotonda
    const yardPad = new THREE.Mesh(new THREE.CylinderGeometry(58.5, 59.5, 0.12, 36), mats.ballast);
    yardPad.position.set(cx, 0.08, cz);
    yardPad.receiveShadow = true;
    group.add(yardPad);

    // Recessed circular turntable pit (r = 12.5 m, floor at -0.24 m) + coping rim
    const pitFloor = new THREE.Mesh(new THREE.CylinderGeometry(12.4, 12.4, 0.14, 32), mats.concreteWall);
    pitFloor.position.set(cx, -0.29, cz);
    pitFloor.receiveShadow = true;
    group.add(pitFloor);

    const pitRim = new THREE.Mesh(new THREE.TorusGeometry(12.6, 0.36, 8, 36), mats.lavaBasalt);
    pitRim.rotation.x = Math.PI / 2;
    pitRim.position.set(cx, 0.14, cz);
    group.add(pitRim);

    // Central steel turntable truss bridge + bronze pivot + yellow/red control cabin
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(cx, 0.04, cz);
    bridgeGroup.rotation.y = 0.42;

    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.2, 0.55, 16), mats.bronze);
    pivot.position.set(0, -0.04, 0);
    bridgeGroup.add(pivot);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(23.8, 0.28, 3.2), mats.woodDeck);
    deck.position.set(0, 0.08, 0);
    deck.receiveShadow = true;
    bridgeGroup.add(deck);

    for (const tz of [-1.45, 1.45]) {
      const girder = new THREE.Mesh(new THREE.BoxGeometry(23.6, 1.05, 0.22), mats.railSteel);
      girder.position.set(0, 0.48, tz);
      girder.castShadow = cast;
      bridgeGroup.add(girder);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(23.8, 0.12, 0.11), mats.railSteel);
      rail.position.set(0, 0.25, tz * 0.5);
      bridgeGroup.add(rail);
    }
    const opCab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 1.6), mats.chioscoAwning);
    opCab.position.set(-4.5, 1.35, 1.9);
    opCab.castShadow = cast;
    bridgeGroup.add(opCab);
    group.add(bridgeGroup);

    // 14 Radial Roundhouse Bays spanning [DEPOSITO_ROTONDA_ARC_START .. DEPOSITO_ROTONDA_ARC_END]
    const bayCount = 14;
    const totalArc = DEPOSITO_ROTONDA_ARC_END - DEPOSITO_ROTONDA_ARC_START;
    const baySpan = totalArc / bayCount;
    const midR = (DEPOSITO_ROTONDA_INNER_R + DEPOSITO_ROTONDA_OUTER_R) * 0.5;
    const bayDepth = DEPOSITO_ROTONDA_OUTER_R - DEPOSITO_ROTONDA_INNER_R;
    const wallH = 6.9;

    // Instanced radial rail spurs & wooden sleepers from turntable pit into each roundhouse bay
    const railSpurGeo = new THREE.BoxGeometry(12.2, 0.11, 0.11);
    const spurRails = new THREE.InstancedMesh(railSpurGeo, mats.railSteel, bayCount * 2);
    spurRails.frustumCulled = false;
    const spurSleepGeo = new THREE.BoxGeometry(0.24, 0.08, 2.35);
    const spurSleepers = new THREE.InstancedMesh(spurSleepGeo, mats.woodDark, bayCount * 10);
    spurSleepers.frustumCulled = false;

    let srIdx = 0;
    let ssIdx = 0;
    const mat4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const vec3 = new THREE.Vector3();
    const unitScale = new THREE.Vector3(1, 1, 1);

    for (let i = 0; i < bayCount; i++) {
      const a0 = DEPOSITO_ROTONDA_ARC_START + i * baySpan;
      const a1 = a0 + baySpan;
      const aMid = (a0 + a1) * 0.5;
      const cosA = Math.cos(aMid);
      const sinA = Math.sin(aMid);

      // Build curved outer/roof bay wedge aligned radially along angle aMid
      const bayGroup = new THREE.Group();
      bayGroup.position.set(cx + cosA * midR, 0.14, cz + sinA * midR);
      bayGroup.rotation.y = -aMid;

      const bayArcOuterW = 2 * DEPOSITO_ROTONDA_OUTER_R * Math.sin(baySpan * 0.5) - 0.18;
      const bayArcInnerW = 2 * DEPOSITO_ROTONDA_INNER_R * Math.sin(baySpan * 0.5);

      // Outer rear brick facade + window band
      const rearWall = new THREE.Mesh(new THREE.BoxGeometry(0.65, wallH, bayArcOuterW), mats.brickIndustrial);
      rearWall.position.set(bayDepth * 0.5 - 0.32, wallH * 0.5, 0);
      rearWall.castShadow = cast;
      rearWall.receiveShadow = true;
      bayGroup.add(rearWall);

      const rearWin = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.4, bayArcOuterW * 0.56), mats.glassShop);
      rearWin.position.set(bayDepth * 0.5 - 0.30, wallH * 0.58, 0);
      bayGroup.add(rearWin);

      // Inner entrance brick portal piers + closed iron locomotive bay doors
      const doorW = bayArcInnerW * 0.72;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.32, 5.1, doorW), mats.ironRail);
      door.position.set(-bayDepth * 0.5 + 0.16, 2.55, 0);
      bayGroup.add(door);

      const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.8, bayArcInnerW + 0.25), mats.brickIndustrial);
      lintel.position.set(-bayDepth * 0.5 + 0.31, wallH - 0.9, 0);
      lintel.castShadow = cast;
      bayGroup.add(lintel);

      // Radial terracotta tiled roof wedge + central clerestory ridge lantern (matches aerial photo!)
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(bayDepth + 1.2, 0.42, (bayArcOuterW + bayArcInnerW) * 0.52),
        mats.terracottaRoof,
      );
      roof.position.set(0, wallH + 0.28, 0);
      roof.rotation.z = -0.05;
      roof.castShadow = cast;
      roof.receiveShadow = true;
      bayGroup.add(roof);

      const clerestoryRoof = new THREE.Mesh(
        new THREE.BoxGeometry(bayDepth * 0.34, 1.05, (bayArcOuterW + bayArcInnerW) * 0.42),
        mats.limestone,
      );
      clerestoryRoof.position.set(-1.5, wallH + 0.85, 0);
      clerestoryRoof.castShadow = cast;
      bayGroup.add(clerestoryRoof);

      group.add(bayGroup);

      // Solid collider along each roundhouse bay footprint
      colliders.push(
        obbToCollider(makeOBB(cx + cosA * midR, cz + sinA * midR, bayDepth * 0.48, bayArcInnerW * 0.52, -aMid)),
      );

      // Radial track spur leading from pit edge (r = 12.8) into bay portal (r = 24.8)
      quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -aMid);
      const perpX = -sinA;
      const perpZ = cosA;
      for (const offset of [-0.72, 0.72]) {
        vec3.set(cx + cosA * 18.8 + perpX * offset, 0.17, cz + sinA * 18.8 + perpZ * offset);
        mat4.compose(vec3, quat, unitScale);
        spurRails.setMatrixAt(srIdx++, mat4);
      }
      for (let r = 13.4; r <= 24.4; r += 1.15) {
        vec3.set(cx + cosA * r, 0.13, cz + sinA * r);
        mat4.compose(vec3, quat, unitScale);
        spurSleepers.setMatrixAt(ssIdx++, mat4);
      }
    }

    // Add closing masonry side walls at the SW & NW open mouths of the C-shaped Rotonda
    for (const endAngle of [DEPOSITO_ROTONDA_ARC_START, DEPOSITO_ROTONDA_ARC_END]) {
      const endWall = new THREE.Mesh(new THREE.BoxGeometry(bayDepth, wallH, 0.8), mats.brickIndustrial);
      endWall.position.set(cx + Math.cos(endAngle) * midR, 0.14 + wallH * 0.5, cz + Math.sin(endAngle) * midR);
      endWall.rotation.y = -endAngle;
      endWall.castShadow = cast;
      group.add(endWall);
    }

    spurRails.count = srIdx;
    spurRails.instanceMatrix.needsUpdate = true;
    spurSleepers.count = ssIdx;
    spurSleepers.instanceMatrix.needsUpdate = true;
    group.add(spurRails, spurSleepers);
  }

  return group;
}
