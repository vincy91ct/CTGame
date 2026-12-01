import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { mulberry32 } from '../../utils';
import { LUNGOMARE_METRICS, LUNGOMARE_STATIONS } from './lungomareLayout';
import type { LungomareMaterials } from './materials';

interface OgninaBoat {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  scale: number;
}

/**
 * Builds the northern Catania waterfront ensemble:
 * - Piazza Mancini Battaglia (Circonvallazione / Viale Ulisse roundabout & palm square)
 * - Santuario di Santa Maria di Ognina (Sicilian limestone baroque facade, arched portal, rose window & belltower)
 * - Porticciolo di Ognina (curved black-basalt breakwater pier, harbor beacon lighthouse, stone quay,
 *   waterfront seafood trattorie, 2 wooden floating jetties & 28 animated bobbing Sicilian boats)
 * - Scogliera Lavica Nord (dramatic volcanic cliff shelves & sea-view lookouts extending north toward Cannizzaro)
 */
export function buildOgninaScoglieraModule(
  mats: LungomareMaterials,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): { group: THREE.Group; update(dt: number, elapsed: number): void } {
  const group = new THREE.Group();
  group.name = 'lungomare-ognina-scogliera';
  const cast = !isSoftwareGl;
  const rng = mulberry32(1178952);
  const og = LUNGOMARE_STATIONS.porticcioloOgnina;

  // 1. PIAZZA MANCINI BATTAGLIA & SANTUARIO DI SANTA MARIA DI OGNINA WATERFRONT
  {
    const pW = og.plazaMaxX - og.plazaMinX;
    const pD = og.zMax - og.zMin;
    const pCx = (og.plazaMinX + og.plazaMaxX) * 0.5;
    const apron = new THREE.Mesh(new THREE.BoxGeometry(pW, 0.34, pD), mats.lavaBasalt);
    apron.position.set(pCx, 0.17, og.zCenter);
    apron.receiveShadow = true;
    group.add(apron);

    // Piazza Mancini Battaglia roundabout island at Circonvallazione junction (z = -1245)
    const rX = LUNGOMARE_METRICS.roadX - 9.0;
    const rBase = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.0, 0.42, 24), mats.travertine);
    rBase.position.set(rX, 0.21, og.manciniZ);
    rBase.receiveShadow = true;
    group.add(rBase);
    const rLawn = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 0.14, 24), mats.grass);
    rLawn.position.set(rX, 0.43, og.manciniZ);
    group.add(rLawn);
    // Decorative coastal palms in Piazza Mancini Battaglia
    for (let pi = 0; pi < 5; pi++) {
      const ang = (pi / 5) * Math.PI * 2;
      const px = rX + Math.cos(ang) * 4.2;
      const pz = og.manciniZ + Math.sin(ang) * 4.2;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 6.2, 7), mats.woodDark);
      trunk.position.set(px, 3.5, pz);
      trunk.castShadow = cast;
      group.add(trunk);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 0), mats.hedge);
      crown.scale.set(1.25, 0.62, 1.25);
      crown.position.set(px, 6.8, pz);
      group.add(crown);
    }
    circles.push({ x: rX, z: og.manciniZ, r: 8.8 });

    // SANTUARIO DI SANTA MARIA DI OGNINA (historic seaside church with belltower)
    const chX = og.plazaMinX + 16.5;
    const chZ = og.zCenter - 14.0;
    // Nave body
    const nave = new THREE.Mesh(new THREE.BoxGeometry(22.0, 12.6, 17.5), mats.limestone);
    nave.position.set(chX, 0.34 + 6.3, chZ);
    nave.castShadow = cast;
    nave.receiveShadow = true;
    group.add(nave);
    // Gabled Sicilian baroque front facade facing the sea (+X)
    const pediment = new THREE.Mesh(new THREE.ConeGeometry(12.2, 4.4, 4), mats.limestone);
    pediment.position.set(chX + 9.2, 0.34 + 14.2, chZ);
    pediment.rotation.y = Math.PI * 0.25;
    pediment.scale.set(0.28, 1.0, 1.0);
    group.add(pediment);
    // Terracotta pitched roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(22.6, 1.15, 18.2), mats.terracottaRoof);
    roof.position.set(chX, 0.34 + 13.15, chZ);
    roof.castShadow = cast;
    group.add(roof);
    // Recessed arched stone portal & circular rose window on sea-facing facade
    const portalFrame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 4.4), mats.travertine);
    portalFrame.position.set(chX + 11.1, 0.34 + 2.6, chZ);
    group.add(portalFrame);
    const portalDoor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.3, 3.0), mats.woodDark);
    portalDoor.position.set(chX + 11.45, 0.34 + 2.15, chZ);
    group.add(portalDoor);
    const rose = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 0.4, 16), mats.glassShop);
    rose.rotation.z = Math.PI * 0.5;
    rose.position.set(chX + 11.15, 0.34 + 9.2, chZ);
    group.add(rose);

    // Tall square belltower (campanile) flanking the Sanctuary
    const campX = chX + 6.5;
    const campZ = chZ + 11.8;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(5.4, 21.5, 5.4), mats.limestone);
    tower.position.set(campX, 0.34 + 10.75, campZ);
    tower.castShadow = cast;
    tower.receiveShadow = true;
    group.add(tower);
    const belfryCap = new THREE.Mesh(new THREE.ConeGeometry(4.2, 3.4, 4), mats.terracottaRoof);
    belfryCap.position.set(campX, 0.34 + 23.2, campZ);
    belfryCap.rotation.y = Math.PI * 0.25;
    group.add(belfryCap);
    // Belfry arches (dark recess accents)
    const archH = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.8, 2.1), mats.lavaDark);
    archH.position.set(campX, 0.34 + 18.2, campZ);
    group.add(archH);
    const archV = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.8, 5.6), mats.lavaDark);
    archV.position.set(campX, 0.34 + 18.2, campZ);
    group.add(archV);

    colliders.push({ minX: chX - 11.5, maxX: chX + 11.8, minZ: chZ - 9.2, maxZ: chZ + 14.6 });

    // Waterfront fish restaurants & fishermen boathouses south of the Sanctuary
    for (let i = 0; i < 3; i++) {
      const bz = og.zCenter + 22 + i * 19;
      const bx = og.plazaMinX + 14.5;
      const stucco = mats.stuccoPastels[(i + 1) % mats.stuccoPastels.length];
      const h = 7.4 + (i % 2) * 1.8;
      const house = new THREE.Mesh(new THREE.BoxGeometry(15.0, h, 14.8), stucco);
      house.position.set(bx, 0.34 + h * 0.5, bz);
      house.castShadow = cast;
      house.receiveShadow = true;
      group.add(house);
      const rCap = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.7, 15.2), mats.terracottaRoof);
      rCap.position.set(bx, 0.34 + h + 0.35, bz);
      group.add(rCap);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 12.6), mats.chioscoAwning);
      awning.position.set(bx + 9.2, 0.34 + 3.1, bz);
      awning.rotation.z = -0.18;
      group.add(awning);
      const shopWin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 11.0), mats.glassShop);
      shopWin.position.set(bx + 7.55, 0.34 + 1.5, bz);
      group.add(shopWin);
      colliders.push({ minX: bx - 7.6, maxX: bx + 7.6, minZ: bz - 7.5, maxZ: bz + 7.5 });
    }
  }

  // 2. PORTICCIOLO DI OGNINA — Stone quay, curved basalt breakwater, harbor beacon & floating wooden jetties
  {
    // Main waterfront stone quay
    const quayLen = og.harborSouthZ - og.harborNorthZ + 28;
    const quayW = og.quayX1 - og.quayX0;
    const quay = new THREE.Mesh(new THREE.BoxGeometry(quayW, 3.0, quayLen), mats.lavaBasalt);
    quay.position.set((og.quayX0 + og.quayX1) * 0.5, og.quayY - 1.5, og.zCenter);
    quay.receiveShadow = true;
    group.add(quay);

    // North protective basalt breakwater arm projecting out into the Ionian Sea
    const northArmLen = og.harborOuterX - og.quayX1;
    const northArm = new THREE.Mesh(new THREE.BoxGeometry(northArmLen, 3.2, 11.6), mats.lavaDark);
    northArm.position.set(og.quayX1 + northArmLen * 0.5, og.breakwaterY - 1.6, og.harborNorthZ);
    northArm.castShadow = cast;
    northArm.receiveShadow = true;
    group.add(northArm);
    const northWalk = new THREE.Mesh(new THREE.BoxGeometry(northArmLen - 1.0, 0.16, 9.6), mats.lavaBasalt);
    northWalk.position.set(og.quayX1 + northArmLen * 0.5, og.breakwaterY + 0.04, og.harborNorthZ);
    northWalk.receiveShadow = true;
    group.add(northWalk);

    // Outer eastern seawall arm embracing the sheltered basin
    const eastArmLen = og.harborSouthZ - og.harborNorthZ + 11.6;
    const eastArm = new THREE.Mesh(new THREE.BoxGeometry(12.2, 3.4, eastArmLen), mats.lavaDark);
    eastArm.position.set(og.harborOuterX - 5.5, og.breakwaterY - 1.65, og.zCenter);
    eastArm.castShadow = cast;
    eastArm.receiveShadow = true;
    group.add(eastArm);

    // South breakwater return arm (leaving a wide navigable marina mouth on the SW corner)
    const southArmLen = og.harborOuterX - (og.quayX1 + 26);
    const southArm = new THREE.Mesh(new THREE.BoxGeometry(southArmLen, 3.2, 11.2), mats.lavaDark);
    southArm.position.set(og.quayX1 + 26 + southArmLen * 0.5, og.breakwaterY - 1.6, og.harborSouthZ);
    southArm.castShadow = cast;
    southArm.receiveShadow = true;
    group.add(southArm);

    // Striped red-and-white Ognina harbor lighthouse beacon at the pier entrance
    const bX = og.quayX1 + 28.5;
    const bZ = og.harborSouthZ;
    const towerLower = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 3.6, 12), mats.beaconWhite);
    towerLower.position.set(bX, og.breakwaterY + 1.8, bZ);
    towerLower.castShadow = cast;
    group.add(towerLower);
    const towerBand = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.15, 1.9, 12), mats.beaconRed);
    towerBand.position.set(bX, og.breakwaterY + 4.5, bZ);
    group.add(towerBand);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 10), mats.lampGlow);
    lantern.position.set(bX, og.breakwaterY + 6.0, bZ);
    group.add(lantern);

    // Two wooden floating marina jetties inside the sheltered basin
    for (const jz of [og.zCenter - 16, og.zCenter + 16]) {
      const jetty = new THREE.Mesh(new THREE.BoxGeometry(36.0, 0.36, 3.4), mats.woodDeck);
      jetty.position.set(og.quayX1 + 18.0, og.jettyY, jz);
      jetty.receiveShadow = true;
      group.add(jetty);
      // Mooring cleats & timber posts along each jetty
      for (let px = og.quayX1 + 4; px <= og.quayX1 + 34; px += 7.5) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.65, 6), mats.woodDark);
        post.position.set(px, og.jettyY + 0.45, jz);
        group.add(post);
      }
    }
  }

  // 3. ANIMATED INSTANCED FLEET OF 28 SICILIAN FISHING BOATS & PLEASURE CRAFT IN OGNINA HARBOR
  const boatCount = 28;
  const hullGeo = new THREE.BoxGeometry(2.15, 0.92, 5.8);
  const cabinGeo = new THREE.BoxGeometry(1.35, 0.85, 1.95);
  const boatMat = new THREE.MeshStandardMaterial({ roughness: 0.44, metalness: 0.1 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.55 });
  const hullsInst = new THREE.InstancedMesh(hullGeo, boatMat, boatCount);
  const cabinsInst = new THREE.InstancedMesh(cabinGeo, cabinMat, boatCount);
  hullsInst.frustumCulled = cabinsInst.frustumCulled = false;

  const boatPalette = [
    new THREE.Color(0xf4f6f8),
    new THREE.Color(0x2268a8),
    new THREE.Color(0xc74234),
    new THREE.Color(0x2b856b),
    new THREE.Color(0xe8eff5),
    new THREE.Color(0xdba23b),
  ];

  const boats: OgninaBoat[] = [];
  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const eul = new THREE.Euler();

  for (let i = 0; i < boatCount; i++) {
    const jettyIdx = i < 14 ? 0 : 1;
    const side = i % 2 === 0 ? -1 : 1;
    const slot = Math.floor((i % 14) / 2);
    const bx = og.quayX1 + 5.5 + slot * 4.9 + (rng() - 0.5) * 0.6;
    const bz = (jettyIdx === 0 ? og.zCenter - 16 : og.zCenter + 16) + side * 5.2;
    const yaw = (side > 0 ? 0 : Math.PI) + (rng() - 0.5) * 0.14;
    const sc = 0.82 + rng() * 0.28;
    boats.push({ x: bx, y: -0.94, z: bz, yaw, phase: i * 0.72, scale: sc });
    hullsInst.setColorAt(i, boatPalette[i % boatPalette.length]);
  }
  if (hullsInst.instanceColor) hullsInst.instanceColor.needsUpdate = true;
  group.add(hullsInst, cabinsInst);

  // 4. SCOGLIERA LAVICA NORD — Dramatic volcanic sea cliffs & panoramic lookout balconies (z = -1264..-1485)
  {
    const sc = LUNGOMARE_STATIONS.scoglieraNord;
    // Two cantilevered basalt panoramic lookout balconies overlooking the Ionian reef
    for (const lz of [-1328, -1425]) {
      const balcony = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 2.8, 16, 1, false, 0, Math.PI), mats.lavaDark);
      balcony.position.set(LUNGOMARE_METRICS.coastX + 1.8, LUNGOMARE_METRICS.promenadeY - 1.35, lz);
      balcony.receiveShadow = true;
      group.add(balcony);
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 7.8, 0.14, 16, 1, false, 0, Math.PI), mats.travertine);
      deck.position.set(LUNGOMARE_METRICS.coastX + 1.8, LUNGOMARE_METRICS.promenadeY + 0.06, lz);
      deck.receiveShadow = true;
      group.add(deck);
    }

    // Dramatic stepped volcanic basalt lava shelves jutting into the surf along Scogliera Nord
    const cliffCount = 34;
    const cliffGeo = new THREE.DodecahedronGeometry(4.6, 1);
    const cliffInst = new THREE.InstancedMesh(cliffGeo, mats.lavaDark, cliffCount);
    cliffInst.frustumCulled = false;
    for (let i = 0; i < cliffCount; i++) {
      const cz = sc.zMax - 8 - (i / cliffCount) * (sc.zMax - sc.zMin - 16) + (rng() - 0.5) * 6;
      const cx = LUNGOMARE_METRICS.coastX + 5.5 + rng() * 24.0;
      pos.set(cx, -1.0 + rng() * 1.15, cz);
      eul.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
      quat.setFromEuler(eul);
      scl.set(1.0 + rng() * 1.6, 0.4 + rng() * 0.65, 1.0 + rng() * 1.6);
      m4.compose(pos, quat, scl);
      cliffInst.setMatrixAt(i, m4);
    }
    cliffInst.instanceMatrix.needsUpdate = true;
    cliffInst.computeBoundingSphere();
    group.add(cliffInst);
  }

  const updateBoats = (elapsed: number) => {
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i];
      const bob = Math.sin(elapsed * 1.55 + b.phase) * 0.11;
      const roll = Math.sin(elapsed * 1.2 + b.phase * 1.3) * 0.055;
      pos.set(b.x, b.y + bob, b.z);
      eul.set(roll * 0.55, b.yaw, roll);
      quat.setFromEuler(eul);
      scl.set(b.scale, b.scale, b.scale);
      m4.compose(pos, quat, scl);
      hullsInst.setMatrixAt(i, m4);

      // Matching small white wheelhouse/cabin seated on each hull
      pos.set(b.x, b.y + bob + 0.68 * b.scale, b.z);
      m4.compose(pos, quat, scl);
      cabinsInst.setMatrixAt(i, m4);
    }
    hullsInst.instanceMatrix.needsUpdate = true;
    cabinsInst.instanceMatrix.needsUpdate = true;
  };
  updateBoats(0);

  return {
    group,
    update(_dt: number, elapsed: number) {
      updateBoats(elapsed);
    },
  };
}
