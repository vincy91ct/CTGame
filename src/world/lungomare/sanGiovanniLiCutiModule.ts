import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { mulberry32 } from '../../utils';
import {
  CUTILISCI_PERGOLA,
  LI_CUTI_BEACH_POLYGON,
  LI_CUTI_MOLO_POINTS,
  LI_CUTI_WOOD_DECK,
  LUNGOMARE_STATIONS,
} from './lungomareLayout';
import type { LungomareMaterials } from './materials';

interface MooredBoat {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  scale: number;
}

function extrudeWorldPoly(
  pts: readonly (readonly [number, number])[],
  yBottom: number,
  yTop: number,
  mat: THREE.Material,
  cast: boolean,
  receive: boolean,
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], -pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], -pts[i][1]);
  }
  shape.closePath();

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
 * Builds the real 1:1 Borgo Marinaro di San Giovanni Li Cuti waterfront directly in world coordinates:
 * - Crescent volcanic black-sand beach ("spiaggia nera") framed by sculpted lava reef "cuti" boulders
 * - Diagonal timber beach solarium deck with orange safety fencing matching street photography
 * - Stepped travertine stairway descending from Via San Giovanni Li Cuti to the cove
 * - Real 1:1 L-shaped basalt jetty / Molo di San Giovanni Li Cuti + beacon + double-sided Poseidone mural
 * - Cutilisci seaside timber pergola & 8 animated Sicilian "gozzi" moored inside the harbor pocket
 *
 * (The historic fishermen's houses of Borgo Li Cuti themselves render directly from 1:1 OSM chunks.)
 */
export function buildSanGiovanniLiCutiModule(
  mats: LungomareMaterials,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): { group: THREE.Group; update(dt: number, elapsed: number): void } {
  const group = new THREE.Group();
  group.name = 'lungomare-san-giovanni-li-cuti';
  const cast = !isSoftwareGl;
  const rng = mulberry32(375021);
  const lc = LUNGOMARE_STATIONS.sanGiovanniLiCuti;

  // 1. Crescent volcanic black-sand beach ("spiaggia nera") + sculpted basalt reef ("i cuti")
  {
    const sandBase = extrudeWorldPoly(
      LI_CUTI_BEACH_POLYGON,
      -1.38,
      -0.38,
      mats.volcanicSand,
      false,
      true,
    );
    group.add(sandBase);

    // Upper dry inland volcanic sand apron along Via S.G. Li Cuti promenade curb
    const inlandSandApron = extrudeWorldPoly(
      [
        [1854.0, -1937.0],
        [1894.5, -1921.5],
        [1912.5, -1934.0],
        [1923.5, -1945.5],
        [1942.5, -1957.0],
        [1972.0, -1963.5],
        [1967.0, -1951.0],
        [1928.0, -1934.0],
        [1895.0, -1908.0],
        [1868.0, -1924.0],
      ],
      -0.42,
      -0.18,
      mats.volcanicSand,
      false,
      true,
    );
    group.add(inlandSandApron);

    // Sculpted lava reef headlands ("i cuti") along cove flanks & outer surf beside molo
    const cutiGeo = new THREE.DodecahedronGeometry(2.6, 1);
    const cutiCount = 34;
    const cutiInst = new THREE.InstancedMesh(cutiGeo, mats.lavaDark, cutiCount);
    cutiInst.frustumCulled = false;
    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const eul = new THREE.Euler();

    for (let i = 0; i < cutiCount; i++) {
      let rx: number;
      let rz: number;
      if (i < 16) {
        // South/west basalt headland curving toward Piazza Europa promenade
        const t = i / 15;
        rx = 1860 + t * 52 + (rng() - 0.5) * 9;
        rz = -1912 + t * 24 + (rng() - 0.5) * 9;
      } else if (i < 26) {
        // Center reef rocks along shoreline edge in front of diagonal deck
        const t = (i - 16) / 9;
        rx = 1945 + t * 48 + (rng() - 0.5) * 7;
        rz = -1942 - t * 6 + (rng() - 0.5) * 7;
      } else {
        // Protective rip-rap boulders outside L-shaped molo
        const t = (i - 26) / 7;
        rx = 2038 + t * 18 + (rng() - 0.5) * 6;
        rz = -1894 - t * 48 + (rng() - 0.5) * 6;
      }
      pos.set(rx, -1.05 + rng() * 0.75, rz);
      eul.set(rng() * 0.55, rng() * Math.PI * 2, rng() * 0.55);
      quat.setFromEuler(eul);
      scl.set(0.65 + rng() * 1.1, 0.35 + rng() * 0.45, 0.7 + rng() * 1.15);
      m4.compose(pos, quat, scl);
      cutiInst.setMatrixAt(i, m4);
    }
    cutiInst.instanceMatrix.needsUpdate = true;
    cutiInst.computeBoundingSphere();
    group.add(cutiInst);
  }

  // 2. Diagonal wooden beach solarium deck + safety orange railing mesh (matching Li Cuti photo)
  {
    const deckGroup = new THREE.Group();
    deckGroup.position.set(LI_CUTI_WOOD_DECK.cx, 0, LI_CUTI_WOOD_DECK.cz);
    deckGroup.rotation.y = LI_CUTI_WOOD_DECK.yaw;

    const abut = new THREE.Mesh(
      new THREE.BoxGeometry(LI_CUTI_WOOD_DECK.length + 0.8, 1.5, LI_CUTI_WOOD_DECK.width + 0.6),
      mats.concreteWall,
    );
    abut.position.set(0, -0.68, 0);
    abut.receiveShadow = true;
    deckGroup.add(abut);

    const timberDeck = new THREE.Mesh(
      new THREE.BoxGeometry(LI_CUTI_WOOD_DECK.length, 0.24, LI_CUTI_WOOD_DECK.width),
      mats.woodDeck,
    );
    timberDeck.position.set(0, LI_CUTI_WOOD_DECK.y + 0.04, 0);
    timberDeck.castShadow = cast;
    timberDeck.receiveShadow = true;
    deckGroup.add(timberDeck);

    // Timber posts & bright orange safety netting flanking the deck sea/beach sides
    const orangeNet = new THREE.Mesh(
      new THREE.BoxGeometry(LI_CUTI_WOOD_DECK.length - 0.6, 0.72, 0.08),
      mats.safetyOrange,
    );
    orangeNet.position.set(0, LI_CUTI_WOOD_DECK.y + 0.52, -LI_CUTI_WOOD_DECK.width * 0.5 + 0.14);
    deckGroup.add(orangeNet);

    const sideRail = new THREE.Mesh(
      new THREE.BoxGeometry(LI_CUTI_WOOD_DECK.length, 0.12, 0.14),
      mats.woodDark,
    );
    sideRail.position.set(0, LI_CUTI_WOOD_DECK.y + 0.96, -LI_CUTI_WOOD_DECK.width * 0.5 + 0.14);
    deckGroup.add(sideRail);

    for (let px = -LI_CUTI_WOOD_DECK.length * 0.5 + 1; px <= LI_CUTI_WOOD_DECK.length * 0.5 - 1; px += 3.2) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 0.14), mats.woodDark);
      post.position.set(px, LI_CUTI_WOOD_DECK.y + 0.52, -LI_CUTI_WOOD_DECK.width * 0.5 + 0.14);
      deckGroup.add(post);
    }

    // Access ramp linking Via S.G. Li Cuti inland sidewalk onto the wood deck
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 3.2), mats.woodDeck);
    ramp.position.set(-LI_CUTI_WOOD_DECK.length * 0.5 - 1.8, LI_CUTI_WOOD_DECK.y + 0.02, 0.4);
    ramp.rotation.z = -0.05;
    deckGroup.add(ramp);

    group.add(deckGroup);
  }

  // 3. Stepped travertine beach stairs descending from Via San Giovanni Li Cuti onto the cove sand
  {
    const stairs = new THREE.Group();
    stairs.position.set(1896.5, 0.18, -1922.5);
    stairs.rotation.y = 0.65;
    for (let st = 0; st < 6; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.2, 6.2), mats.travertine);
      step.position.set(st * 0.68, -st * 0.15, 0);
      step.receiveShadow = true;
      stairs.add(step);
    }
    group.add(stairs);
  }

  // 4. Real 1:1 L-shaped basalt jetty / Molo di San Giovanni Li Cuti + Beacon + Poseidone Mural
  {
    const moloBase = extrudeWorldPoly(
      LI_CUTI_MOLO_POINTS,
      -1.65,
      lc.moloY,
      mats.lavaDark,
      cast,
      true,
    );
    group.add(moloBase);

    const moloCap = extrudeWorldPoly(
      LI_CUTI_MOLO_POINTS,
      lc.moloY,
      lc.moloY + 0.12,
      mats.lavaBasalt,
      false,
      true,
    );
    group.add(moloCap);

    // Harbor beacon at jetty elbow-tip (2036.5, -1893.0)
    const beaconX = 2036.5;
    const beaconZ = -1893.2;
    const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 3.6, 10), mats.beaconWhite);
    beaconBase.position.set(beaconX, lc.moloY + 1.9, beaconZ);
    beaconBase.castShadow = cast;
    group.add(beaconBase);
    const beaconTop = new THREE.Mesh(new THREE.SphereGeometry(0.54, 8, 8), mats.beaconRed);
    beaconTop.position.set(beaconX, lc.moloY + 3.95, beaconZ);
    group.add(beaconTop);

    // Famous Poseidone sea-god mural wall ("Muretto di San Giovanni Li Cuti") along the main jetty spine
    const muralGrp = new THREE.Group();
    muralGrp.position.set(2066.5, lc.moloY + 0.12, -1953.5);
    muralGrp.rotation.y = -0.22;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(15.2, 2.05, 0.55), mats.limestone);
    wall.position.y = 1.02;
    wall.castShadow = cast;
    muralGrp.add(wall);
    const panelN = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 1.75), mats.poseidoneMural);
    panelN.position.set(0, 1.05, -0.3);
    panelN.rotation.y = Math.PI;
    muralGrp.add(panelN);
    const panelS = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 1.75), mats.poseidoneMural);
    panelS.position.set(0, 1.05, 0.3);
    muralGrp.add(panelS);
    group.add(muralGrp);

    // Cast-iron mooring bollards along the inner jetty edge
    const bollardPts: [number, number][] = [
      [2092.0, -1972.0],
      [2080.0, -1957.0],
      [2064.0, -1952.0],
      [2049.0, -1944.0],
      [2044.0, -1926.0],
      [2039.5, -1908.0],
    ];
    for (const [bx, bz] of bollardPts) {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.65, 8), mats.ironRail);
      bol.position.set(bx, lc.moloY + 0.42, bz);
      group.add(bol);
    }
  }

  // 5. Iconic seaside trattoria timber pergola ("Cutilisci" terrace overlooking harbor)
  {
    const perg = new THREE.Group();
    perg.position.set(CUTILISCI_PERGOLA.x, 0, CUTILISCI_PERGOLA.z);
    perg.rotation.y = CUTILISCI_PERGOLA.yaw;

    const pergDeck = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.2, 7.6), mats.woodDeck);
    pergDeck.position.y = 0.26;
    pergDeck.receiveShadow = true;
    perg.add(pergDeck);

    const pergRoof = new THREE.Mesh(new THREE.BoxGeometry(20.4, 0.22, 8.0), mats.woodDark);
    pergRoof.position.y = 3.35;
    pergRoof.castShadow = cast;
    perg.add(pergRoof);

    for (let px = -8.5; px <= 8.5; px += 4.25) {
      for (const sz of [-3.4, 3.4]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.05, 0.22), mats.woodDark);
        post.position.set(px, 1.82, sz);
        perg.add(post);
      }
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), mats.lampGlow);
      lantern.position.set(px, 3.08, 0);
      perg.add(lantern);
    }
    group.add(perg);
    circles.push({ x: CUTILISCI_PERGOLA.x, z: CUTILISCI_PERGOLA.z, r: 1.8 });
    colliders.push({
      minX: CUTILISCI_PERGOLA.x - 10,
      maxX: CUTILISCI_PERGOLA.x + 10,
      minZ: CUTILISCI_PERGOLA.z - 4.5,
      maxZ: CUTILISCI_PERGOLA.z + 4.5,
    });
  }

  // 6. Moored traditional Sicilian wooden fishing "gozzi" inside the sheltered Li Cuti cove pocket
  const boatCount = 8;
  const hullGeo = new THREE.BoxGeometry(1.55, 0.72, 4.1);
  const deckGeo = new THREE.BoxGeometry(1.15, 0.45, 1.35);
  const boatMat = new THREE.MeshStandardMaterial({ roughness: 0.48, metalness: 0.08 });
  const boatsInst = new THREE.InstancedMesh(hullGeo, boatMat, boatCount);
  const decksInst = new THREE.InstancedMesh(deckGeo, mats.beaconWhite, boatCount);
  boatsInst.frustumCulled = decksInst.frustumCulled = false;

  const boatColors = [
    new THREE.Color(0xf3f5f8),
    new THREE.Color(0x1f6ba3),
    new THREE.Color(0xc94235),
    new THREE.Color(0x2d8a68),
    new THREE.Color(0xe6b43c),
  ];
  const moored: MooredBoat[] = [];
  const bM4 = new THREE.Matrix4();
  const bPos = new THREE.Vector3();
  const bQuat = new THREE.Quaternion();
  const bScl = new THREE.Vector3();
  const bEul = new THREE.Euler();

  for (let i = 0; i < boatCount; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const bx = 2006.0 + col * 8.5 + (rng() - 0.5) * 1.2;
    const bz = -1912.0 - row * 12.5 + (rng() - 0.5) * 1.6;
    const yaw = (row === 0 ? 0.35 : -0.25) + (rng() - 0.5) * 0.25;
    const sc = 0.85 + rng() * 0.22;
    moored.push({ x: bx, y: -0.96, z: bz, yaw, phase: i * 0.9, scale: sc });
    bPos.set(bx, -0.96, bz);
    bEul.set(0, yaw, 0);
    bQuat.setFromEuler(bEul);
    bScl.set(sc, sc, sc);
    bM4.compose(bPos, bQuat, bScl);
    boatsInst.setMatrixAt(i, bM4);
    bPos.set(bx, -0.96 + 0.5 * sc, bz);
    bM4.compose(bPos, bQuat, bScl);
    decksInst.setMatrixAt(i, bM4);
    boatsInst.setColorAt(i, boatColors[i % boatColors.length]);
  }
  boatsInst.instanceMatrix.needsUpdate = true;
  decksInst.instanceMatrix.needsUpdate = true;
  if (boatsInst.instanceColor) boatsInst.instanceColor.needsUpdate = true;
  boatsInst.computeBoundingSphere();
  decksInst.computeBoundingSphere();
  group.add(boatsInst, decksInst);

  return {
    group,
    update(_dt: number, elapsed: number) {
      for (let i = 0; i < moored.length; i++) {
        const b = moored[i];
        const bob = Math.sin(elapsed * 1.75 + b.phase) * 0.1;
        const roll = Math.sin(elapsed * 1.35 + b.phase * 1.4) * 0.065;
        bPos.set(b.x, b.y + bob, b.z);
        bEul.set(roll * 0.6, b.yaw, roll);
        bQuat.setFromEuler(bEul);
        bScl.set(b.scale, b.scale, b.scale);
        bM4.compose(bPos, bQuat, bScl);
        boatsInst.setMatrixAt(i, bM4);
        bPos.set(b.x, b.y + bob + 0.5 * b.scale, b.z);
        bM4.compose(bPos, bQuat, bScl);
        decksInst.setMatrixAt(i, bM4);
      }
      boatsInst.instanceMatrix.needsUpdate = true;
      decksInst.instanceMatrix.needsUpdate = true;
    },
  };
}
