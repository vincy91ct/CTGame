import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { mulberry32 } from '../../utils';
import { LUNGOMARE_METRICS, LUNGOMARE_STATIONS } from './lungomareLayout';
import type { LungomareMaterials } from './materials';

interface MooredBoat {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  scale: number;
}

/**
 * Builds the iconic Borgo Marinaro di San Giovanni Li Cuti just south of Piazza Europa:
 * - Black volcanic-sand beach ("spiaggia nera") sloping smoothly into the Ionian Sea
 * - Protective basalt stone jetty / molo with Poseidone maritime mural wall
 * - Stone steps descending from Viale Ruggero di Lauria to the cove
 * - Low pastel Sicilian fishermen houses with shuttered windows, balconies & seaside trattoria pergola
 * - Moored wooden Sicilian fishing "gozzi" gently pitching in the cove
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

  // 1. Sloping volcanic black-sand beach ("spiaggia nera") inside the sheltered cove
  {
    const beachW = lc.beachX1 - lc.beachX0 + 4.0;
    const beachL = lc.moloZ - 5.5 - (lc.zMin + 8);
    const beachZ = (lc.moloZ - 5.5 + (lc.zMin + 8)) * 0.5;
    const beachGeo = new THREE.BoxGeometry(beachW, 1.4, beachL);
    const beachMesh = new THREE.Mesh(beachGeo, mats.volcanicSand);
    beachMesh.position.set(lc.beachX0 + beachW * 0.5 - 1.5, -1.25, beachZ);
    // Gentle ~2.4° seaward slope so the black sand meets the Ionian water naturally
    beachMesh.rotation.z = -0.042;
    beachMesh.receiveShadow = true;
    group.add(beachMesh);

    // Sculpted lava reef headlands ("i cuti") framing the north end of the cove
    const cutiGeo = new THREE.DodecahedronGeometry(3.2, 1);
    const cutiCount = 26;
    const cutiInst = new THREE.InstancedMesh(cutiGeo, mats.lavaDark, cutiCount);
    cutiInst.frustumCulled = false;
    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const eul = new THREE.Euler();
    for (let i = 0; i < cutiCount; i++) {
      const northHeadland = i < 14;
      const rx = northHeadland ? lc.beachX0 + 2 + rng() * 24 : lc.moloX0 + 8 + rng() * 38;
      const rz = northHeadland ? lc.zMin + 2 + rng() * 14 : lc.moloZ + 6.5 + rng() * 11;
      pos.set(rx, -1.1 + rng() * 0.75, rz);
      eul.set(rng() * 0.6, rng() * Math.PI * 2, rng() * 0.6);
      quat.setFromEuler(eul);
      scl.set(0.75 + rng() * 1.4, 0.35 + rng() * 0.5, 0.8 + rng() * 1.3);
      m4.compose(pos, quat, scl);
      cutiInst.setMatrixAt(i, m4);
    }
    cutiInst.instanceMatrix.needsUpdate = true;
    cutiInst.computeBoundingSphere();
    group.add(cutiInst);
  }

  // 2. Protective basalt stone jetty / Molo di San Giovanni Li Cuti + Poseidone Mural Wall
  {
    const moloLen = lc.moloX1 - lc.moloX0;
    const moloCx = (lc.moloX0 + lc.moloX1) * 0.5;
    const moloBase = new THREE.Mesh(new THREE.BoxGeometry(moloLen, 2.8, 10.6), mats.lavaDark);
    moloBase.position.set(moloCx, lc.moloY - 1.4, lc.moloZ);
    moloBase.receiveShadow = true;
    moloBase.castShadow = cast;
    group.add(moloBase);

    // Top lava-stone paving on the molo
    const moloDeck = new THREE.Mesh(new THREE.BoxGeometry(moloLen - 0.6, 0.14, 9.8), mats.lavaBasalt);
    moloDeck.position.set(moloCx, lc.moloY + 0.05, lc.moloZ);
    moloDeck.receiveShadow = true;
    group.add(moloDeck);

    // Curved northern breakwater arm shielding the little fishing harbor
    const arm = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.9, 26.0), mats.lavaDark);
    arm.position.set(lc.moloX1 - 3.5, lc.moloY - 1.35, lc.moloZ - 16.0);
    arm.castShadow = cast;
    arm.receiveShadow = true;
    group.add(arm);

    // Small harbor beacon at the tip of the San Giovanni Li Cuti breakwater
    const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 3.8, 10), mats.beaconWhite);
    beaconBase.position.set(lc.moloX1 - 3.5, lc.moloY + 2.0, lc.moloZ - 27.5);
    group.add(beaconBase);
    const beaconTop = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), mats.beaconRed);
    beaconTop.position.set(lc.moloX1 - 3.5, lc.moloY + 4.15, lc.moloZ - 27.5);
    group.add(beaconTop);

    // Famous Poseidone sea-god mural wall ("Muretto di San Giovanni Li Cuti") visible from both sides
    const wall = new THREE.Mesh(new THREE.BoxGeometry(16.0, 2.1, 0.55), mats.limestone);
    wall.position.set(lc.moloX0 + 12.0, lc.moloY + 1.05, lc.moloZ + 4.6);
    wall.castShadow = cast;
    group.add(wall);
    const muralPanelNorth = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 1.8), mats.poseidoneMural);
    muralPanelNorth.position.set(lc.moloX0 + 12.0, lc.moloY + 1.08, lc.moloZ + 4.28);
    muralPanelNorth.rotation.y = Math.PI;
    group.add(muralPanelNorth);
    const muralPanelSouth = new THREE.Mesh(new THREE.PlaneGeometry(14.8, 1.8), mats.poseidoneMural);
    muralPanelSouth.position.set(lc.moloX0 + 12.0, lc.moloY + 1.08, lc.moloZ + 4.92);
    group.add(muralPanelSouth);

    // Cast-iron bollards along the molo edge
    for (let bx = lc.moloX0 + 6; bx <= lc.moloX1 - 4; bx += 7.5) {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.65, 8), mats.ironRail);
      bol.position.set(bx, lc.moloY + 0.35, lc.moloZ - 4.3);
      group.add(bol);
    }

    // Wide stone stairway descending from Viale Ruggero di Lauria promenade to the black sand beach
    for (let st = 0; st < 6; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 8.6), mats.travertine);
      step.position.set(lc.beachX0 + st * 0.72, LUNGOMARE_METRICS.promenadeY - st * 0.16, lc.zCenter - 10);
      step.receiveShadow = true;
      group.add(step);
    }
  }

  // 3. Borgo Marinaro fishermen's piazzetta & pastel Sicilian cottages (west of road)
  {
    const pW = lc.villageMaxX - lc.villageMinX;
    const pD = lc.zMax - lc.zMin;
    const pCx = (lc.villageMinX + lc.villageMaxX) * 0.5;
    const piazzetta = new THREE.Mesh(new THREE.BoxGeometry(pW, 0.32, pD), mats.lavaBasalt);
    piazzetta.position.set(pCx, 0.16, lc.zCenter);
    piazzetta.receiveShadow = true;
    group.add(piazzetta);

    // 6 low authentic fishermen's houses (2–3 stories, terracotta roofs, balconies, warm shopfronts)
    const houseSpecs = [
      { z: lc.zCenter - 36, w: 12.5, d: 13.5, h: 6.4, matIdx: 0 },
      { z: lc.zCenter - 21, w: 11.2, d: 12.0, h: 8.2, matIdx: 2 },
      { z: lc.zCenter - 6, w: 13.0, d: 13.0, h: 6.8, matIdx: 1 },
      { z: lc.zCenter + 9, w: 11.8, d: 12.2, h: 7.6, matIdx: 3 },
      { z: lc.zCenter + 23, w: 12.4, d: 12.8, h: 6.2, matIdx: 4 },
      { z: lc.zCenter + 37, w: 11.4, d: 11.2, h: 7.4, matIdx: 0 },
    ];
    for (const hs of houseSpecs) {
      const hx = lc.villageMinX + 9.2;
      const stucco = mats.stuccoPastels[hs.matIdx % mats.stuccoPastels.length];
      // Main volume
      const body = new THREE.Mesh(new THREE.BoxGeometry(hs.w, hs.h, hs.d), stucco);
      body.position.set(hx, 0.32 + hs.h * 0.5, hs.z);
      body.castShadow = cast;
      body.receiveShadow = true;
      group.add(body);
      // Lava-stone plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(hs.w + 0.25, 1.1, hs.d + 0.25), mats.lavaBasalt);
      plinth.position.set(hx, 0.87, hs.z);
      group.add(plinth);
      // Pitched terracotta roof cap
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(hs.w, hs.d) * 0.74, 2.3, 4), mats.terracottaRoof);
      roof.position.set(hx, 0.32 + hs.h + 1.12, hs.z);
      roof.rotation.y = Math.PI * 0.25;
      roof.castShadow = cast;
      group.add(roof);
      // Sea-facing Sicilian balcony + wrought-iron railing
      const balc = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, hs.d * 0.62), mats.travertine);
      balc.position.set(hx + hs.w * 0.5 + 0.65, 0.32 + hs.h * 0.56, hs.z);
      group.add(balc);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.92, hs.d * 0.62), mats.ironRail);
      rail.position.set(hx + hs.w * 0.5 + 1.3, 0.32 + hs.h * 0.56 + 0.52, hs.z);
      group.add(rail);
      // Warm ground-floor trattoria/bottega window facing the sea
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, hs.d * 0.45), mats.glassShop);
      win.position.set(hx + hs.w * 0.5 + 0.08, 1.75, hs.z);
      group.add(win);

      colliders.push({
        minX: hx - hs.w * 0.5,
        maxX: hx + hs.w * 0.5,
        minZ: hs.z - hs.d * 0.5,
        maxZ: hs.z + hs.d * 0.5,
      });
    }

    // Iconic seaside trattoria timber pergola ("Cutilisci" terrace) overlooking the cove
    const pergX = lc.villageMaxX - 5.2;
    const pergDeck = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.16, 26.0), mats.woodDeck);
    pergDeck.position.set(pergX, 0.4, lc.zCenter);
    pergDeck.receiveShadow = true;
    group.add(pergDeck);
    const pergRoof = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.24, 26.4), mats.woodDark);
    pergRoof.position.set(pergX, 3.45, lc.zCenter);
    pergRoof.castShadow = cast;
    group.add(pergRoof);
    for (let pz = lc.zCenter - 11.5; pz <= lc.zCenter + 11.5; pz += 5.75) {
      for (const sx of [-3.9, 3.9]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.05, 0.22), mats.woodDark);
        post.position.set(pergX + sx, 1.92, pz);
        group.add(post);
      }
      // Hanging warm string-lantern glow nodes
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), mats.lampGlow);
      lantern.position.set(pergX, 3.18, pz);
      group.add(lantern);
    }
    circles.push({ x: pergX, z: lc.zCenter, r: 1.5 });
  }

  // 4. Moored traditional Sicilian wooden fishing "gozzi" cleanly spaced inside the San Giovanni Li Cuti cove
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
    const bx = lc.beachX0 + 21.0 + col * 6.8 + (rng() - 0.5) * 1.0;
    const bz = lc.moloZ - 11.5 - row * 14.5 + (rng() - 0.5) * 1.8;
    const yaw = (row === 0 ? 0.12 : -0.18) + (rng() - 0.5) * 0.25;
    const sc = 0.85 + rng() * 0.2;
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
