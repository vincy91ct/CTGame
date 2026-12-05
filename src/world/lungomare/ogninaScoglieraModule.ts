import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { mulberry32 } from '../../utils';
import { coastXAtZ } from '../cataniaCoastline';
import { createOrientedFrame, transformLocalCollider } from '../orientedFrame';
import {
  LUNGOMARE_METRICS,
  LUNGOMARE_STATIONS,
  OGNINA_SPECS,
  polylineLength,
  samplePolylineAtArcLength,
} from './lungomareLayout';
import type { LungomareMaterials } from './materials';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

interface OgninaBoat {
  x: number;
  y: number;
  z: number;
  yaw: number;
  phase: number;
  scale: number;
}

function addPolyRibbonSegment(
  parent: THREE.Group,
  pts: readonly (readonly [number, number])[],
  width: number,
  yBottom: number,
  yTop: number,
  mat: THREE.Material,
  cast: boolean,
  receive: boolean,
): void {
  const step = 7.5;
  const len = polylineLength(pts);
  const count = Math.max(2, Math.ceil(len / step));
  for (let i = 0; i < count; i++) {
    const s0 = (i / count) * len;
    const s1 = ((i + 1) / count) * len;
    const a = samplePolylineAtArcLength(pts, s0);
    const b = samplePolylineAtArcLength(pts, s1);
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (segLen < 0.2) continue;
    const cx = (a.x + b.x) * 0.5;
    const cz = (a.z + b.z) * 0.5;
    const yaw = -Math.atan2(b.x - a.x, -(b.z - a.z));
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, yTop - yBottom, segLen + 1.2),
      mat,
    );
    mesh.position.set(cx, (yBottom + yTop) * 0.5, cz);
    mesh.rotation.y = yaw;
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    parent.add(mesh);
  }
}

/**
 * Builds the real 1:1 northern Catania waterfront ensemble directly in Pure North world coordinates:
 * - Piazza Mancini Battaglia roundabout & coastal palms (2231.6, -3089.6)
 * - Santuario di Santa Maria in Ognina (2336.4, -2929.3), Torre di Lognina, Garitta Spagnola & Chiosco Santa Maria
 * - Porticciolo di Ognina (curved basalt quay, breakwater arm, lighthouse beacon, floating jetties & 28 boats)
 * - Scogliera Lavica Nord (dramatic volcanic sea cliffs & 2 lookouts north to z = -3415)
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

  // 1. PIAZZA MANCINI BATTAGLIA ROUNDABOUT
  {
    const pm = OGNINA_SPECS.piazzaMancini;
    const rBase = new THREE.Mesh(new THREE.CylinderGeometry(pm.r, pm.r + 0.5, 0.42, 24), mats.travertine);
    rBase.position.set(pm.x, 0.21, pm.z);
    rBase.receiveShadow = true;
    group.add(rBase);

    const rLawn = new THREE.Mesh(new THREE.CylinderGeometry(pm.r - 1.1, pm.r - 1.1, 0.14, 24), mats.grass);
    rLawn.position.set(pm.x, 0.43, pm.z);
    group.add(rLawn);

    const natureCollector = getActiveCityNatureCollector();
    for (let pi = 0; pi < 5; pi++) {
      const ang = (pi / 5) * Math.PI * 2;
      const px = pm.x + Math.cos(ang) * 4.4;
      const pz = pm.z + Math.sin(ang) * 4.4;
      if (natureCollector) {
        natureCollector.addTreeByHeight('pine', px, 0.48, pz, 9.2 + (pi % 2) * 0.9, ang, pi + 3);
        natureCollector.add({
          key: pi % 2 === 0 ? 'bush_flowers' : 'flower_group_1',
          x: pm.x + Math.cos(ang + 0.35) * 2.6,
          y: 0.48,
          z: pm.z + Math.sin(ang + 0.35) * 2.6,
          yaw: ang,
          scale: 0.9,
        });
      } else {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, 6.2, 7), mats.pineTrunk);
        trunk.position.set(px, 3.5, pz);
        trunk.castShadow = cast;
        group.add(trunk);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 0), mats.pineCrown);
        crown.scale.set(1.25, 0.62, 1.25);
        crown.position.set(px, 6.8, pz);
        group.add(crown);
      }
    }
    circles.push({ x: pm.x, z: pm.z, r: pm.r + 0.4 });
  }

  // 2. SANTUARIO DI SANTA MARIA IN OGNINA, TORRE DI LOGNINA, GARITTA & CHIOSCO SANTA MARIA
  {
    const san = OGNINA_SPECS.santuario;
    const chGrp = new THREE.Group();
    chGrp.position.set(san.x, 0, san.z);
    chGrp.rotation.y = san.yaw;

    const sagrato = new THREE.Mesh(new THREE.BoxGeometry(28.0, 0.36, 28.0), mats.travertine);
    sagrato.position.y = 0.18;
    sagrato.receiveShadow = true;
    chGrp.add(sagrato);

    // Main church nave
    const nave = new THREE.Mesh(new THREE.BoxGeometry(21.5, 12.6, 17.0), mats.limestone);
    nave.position.set(0, 0.36 + 6.3, 0);
    nave.castShadow = cast;
    nave.receiveShadow = true;
    chGrp.add(nave);

    // Gabled baroque pediment facing south-east toward the harbor
    const pediment = new THREE.Mesh(new THREE.ConeGeometry(11.8, 4.4, 4), mats.limestone);
    pediment.position.set(9.0, 0.36 + 14.2, 0);
    pediment.rotation.y = Math.PI * 0.25;
    pediment.scale.set(0.28, 1.0, 1.0);
    chGrp.add(pediment);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(22.2, 1.15, 17.6), mats.terracottaRoof);
    roof.position.set(0, 0.36 + 13.15, 0);
    roof.castShadow = cast;
    chGrp.add(roof);

    // Arched portal & rose window
    const portalFrame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 4.4), mats.travertine);
    portalFrame.position.set(10.85, 0.36 + 2.6, 0);
    chGrp.add(portalFrame);
    const portalDoor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.3, 3.0), mats.woodDark);
    portalDoor.position.set(11.2, 0.36 + 2.15, 0);
    chGrp.add(portalDoor);
    const rose = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 0.4, 16), mats.glassShop);
    rose.rotation.z = Math.PI * 0.5;
    rose.position.set(10.9, 0.36 + 9.2, 0);
    chGrp.add(rose);

    // Tall square belltower (campanile)
    const campX = 6.5;
    const campZ = 11.4;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(5.2, 21.5, 5.2), mats.limestone);
    tower.position.set(campX, 0.36 + 10.75, campZ);
    tower.castShadow = cast;
    tower.receiveShadow = true;
    chGrp.add(tower);
    const belfryCap = new THREE.Mesh(new THREE.ConeGeometry(4.1, 3.4, 4), mats.terracottaRoof);
    belfryCap.position.set(campX, 0.36 + 23.2, campZ);
    belfryCap.rotation.y = Math.PI * 0.25;
    chGrp.add(belfryCap);
    const archH = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.8, 2.0), mats.lavaDark);
    archH.position.set(campX, 0.36 + 18.2, campZ);
    chGrp.add(archH);
    const archV = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.8, 5.4), mats.lavaDark);
    archV.position.set(campX, 0.36 + 18.2, campZ);
    chGrp.add(archV);

    group.add(chGrp);
    const sanFrame = createOrientedFrame(san.x, san.z, san.yaw);
    colliders.push(transformLocalCollider({ minX: -10.8, maxX: 10.8, minZ: -8.6, maxZ: 8.6 }, sanFrame));
    colliders.push(transformLocalCollider({ minX: 3.8, maxX: 9.2, minZ: 8.7, maxZ: 14.1 }, sanFrame));

    // Torre di Lognina (medieval cylindrical volcanic-stone watchtower right east of Santuario)
    const tl = OGNINA_SPECS.torreLognina;
    const tlWall = new THREE.Mesh(new THREE.CylinderGeometry(tl.r - 0.3, tl.r + 0.25, 12.2, 16), mats.lavaBasalt);
    tlWall.position.set(tl.x, 6.1, tl.z);
    tlWall.castShadow = cast;
    tlWall.receiveShadow = true;
    group.add(tlWall);
    const tlRim = new THREE.Mesh(new THREE.CylinderGeometry(tl.r, tl.r - 0.2, 1.1, 16), mats.limestone);
    tlRim.position.set(tl.x, 12.5, tl.z);
    group.add(tlRim);
    circles.push({ x: tl.x, z: tl.z, r: tl.r + 0.5 });

    // Historic Spanish coastal watchbox ("Garitta Militare Spagnola") perched on NE cape
    const ga = OGNINA_SPECS.garittaSpagnola;
    const gaPlinth = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.4, 5.8), mats.lavaDark);
    gaPlinth.position.set(ga.x, 0.4, ga.z);
    gaPlinth.rotation.y = ga.yaw;
    group.add(gaPlinth);
    const gaBody = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, 4.2, 12), mats.limestone);
    gaBody.position.set(ga.x, 3.1, ga.z);
    gaBody.castShadow = cast;
    group.add(gaBody);
    const gaDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.82, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      mats.travertine,
    );
    gaDome.position.set(ga.x, 5.2, ga.z);
    group.add(gaDome);
    circles.push({ x: ga.x, z: ga.z, r: 2.6 });

    // Chiosco Santa Maria in Ognina along the seaside boulevard
    const cs = OGNINA_SPECS.chioscoSantaMaria;
    const csGroup = new THREE.Group();
    csGroup.position.set(cs.x, 0.24, cs.z);
    const cCounter = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.5, 1.1, 8), mats.travertine);
    cCounter.position.y = 0.55;
    csGroup.add(cCounter);
    const cCore = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 2.6, 8), mats.glassShop);
    cCore.position.y = 1.9;
    csGroup.add(cCore);
    const cCanopy = new THREE.Mesh(new THREE.ConeGeometry(3.25, 1.4, 8), mats.chioscoAwning);
    cCanopy.position.y = 3.7;
    cCanopy.castShadow = cast;
    csGroup.add(cCanopy);
    group.add(csGroup);
    circles.push({ x: cs.x, z: cs.z, r: 2.55 });
  }

  // 3. PORTICCIOLO DI OGNINA — Curved stone quay, basalt breakwater, lighthouse beacon & floating jetties
  {
    addPolyRibbonSegment(
      group,
      OGNINA_SPECS.innerQuayLine,
      11.5,
      -1.75,
      og.quayY,
      mats.lavaBasalt,
      false,
      true,
    );

    addPolyRibbonSegment(
      group,
      OGNINA_SPECS.breakwaterArm,
      11.2,
      -1.85,
      og.breakwaterY,
      mats.lavaDark,
      cast,
      true,
    );

    addPolyRibbonSegment(
      group,
      OGNINA_SPECS.breakwaterArm,
      9.4,
      og.breakwaterY,
      og.breakwaterY + 0.14,
      mats.lavaBasalt,
      false,
      true,
    );

    // Striped red-and-white Ognina harbor lighthouse beacon at outer tip
    const bX = 2440.0;
    const bZ = -3138.0;
    const towerLower = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 3.6, 12), mats.beaconWhite);
    towerLower.position.set(bX, og.breakwaterY + 1.9, bZ);
    towerLower.castShadow = cast;
    group.add(towerLower);
    const towerBand = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.15, 1.9, 12), mats.beaconRed);
    towerBand.position.set(bX, og.breakwaterY + 4.6, bZ);
    group.add(towerBand);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 10), mats.lampGlow);
    lantern.position.set(bX, og.breakwaterY + 6.1, bZ);
    group.add(lantern);

    // Two floating wooden marina jetties inside the sheltered Ognina basin
    for (const jz of [-3042, -3084]) {
      const jx = 2450.0;
      const jettyGrp = new THREE.Group();
      jettyGrp.position.set(jx, og.jettyY, jz);
      jettyGrp.rotation.y = 0.08;

      const jetty = new THREE.Mesh(new THREE.BoxGeometry(36.0, 0.36, 3.4), mats.woodDeck);
      jetty.receiveShadow = true;
      jettyGrp.add(jetty);
      for (let px = -15; px <= 15; px += 7.5) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.65, 6), mats.woodDark);
        post.position.set(px, 0.45, 0);
        jettyGrp.add(post);
      }
      group.add(jettyGrp);
    }
  }

  // 4. ANIMATED INSTANCED FLEET OF 28 SICILIAN FISHING BOATS & PLEASURE CRAFT IN OGNINA HARBOR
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
    const bx = 2426.0 + slot * 5.2 + (rng() - 0.5) * 0.7;
    const bz = (jettyIdx === 0 ? -3042 : -3084) + side * 5.4;
    const yaw = (side > 0 ? 0.08 : Math.PI + 0.08) + (rng() - 0.5) * 0.14;
    const sc = 0.82 + rng() * 0.28;
    boats.push({ x: bx, y: -0.94, z: bz, yaw, phase: i * 0.72, scale: sc });
    hullsInst.setColorAt(i, boatPalette[i % boatPalette.length]);
  }
  if (hullsInst.instanceColor) hullsInst.instanceColor.needsUpdate = true;
  group.add(hullsInst, cabinsInst);

  // 5. SCOGLIERA LAVICA NORD — Continuous volcanic sea cliffs, wooden solariums & lookouts (z = -3135..-4420)
  {
    const lookoutPts: [number, number][] = [
      [coastXAtZ(-3220) - 1.5, -3220],
      [coastXAtZ(-3355) - 1.5, -3355],
      [coastXAtZ(-3620) - 1.5, -3620],
      [coastXAtZ(-3950) - 1.5, -3950],
      [coastXAtZ(-4280) - 1.5, -4280],
    ];
    for (const [lx, lz] of lookoutPts) {
      const balcony = new THREE.Mesh(
        new THREE.CylinderGeometry(8.5, 9.2, 2.8, 16, 1, false, 0, Math.PI),
        mats.lavaDark,
      );
      balcony.position.set(lx, LUNGOMARE_METRICS.promenadeY - 1.35, lz);
      balcony.receiveShadow = true;
      group.add(balcony);
      const deck = new THREE.Mesh(
        new THREE.CylinderGeometry(7.8, 7.8, 0.14, 16, 1, false, 0, Math.PI),
        mats.travertine,
      );
      deck.position.set(lx, LUNGOMARE_METRICS.promenadeY + 0.06, lz);
      deck.receiveShadow = true;
      group.add(deck);
    }

    // Summer wooden solarium piers cantilevered along Scogliera Nord basalt coves
    for (const sz of [-3280, -3520, -3780, -4080, -4340]) {
      const sx = coastXAtZ(sz) - 3.0;
      const solGrp = new THREE.Group();
      solGrp.position.set(sx, 0.95, sz);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.24, 24.0), mats.woodDeck);
      deck.receiveShadow = true;
      solGrp.add(deck);
      for (const px of [-6.0, 6.0]) {
        for (const pz of [-9.5, 0, 9.5]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 2.8, 6), mats.woodDark);
          post.position.set(px, -1.4, pz);
          solGrp.add(post);
        }
      }
      group.add(solGrp);
    }

    const cliffCount = 128;
    const cliffGeo = new THREE.DodecahedronGeometry(4.6, 1);
    const cliffInst = new THREE.InstancedMesh(cliffGeo, mats.lavaDark, cliffCount);
    cliffInst.frustumCulled = false;
    for (let i = 0; i < cliffCount; i++) {
      const cz = -3145 - (i / cliffCount) * 1290 + (rng() - 0.5) * 8;
      const cx = coastXAtZ(cz) + 3.0 + rng() * 26.0;
      pos.set(cx, -1.05 + rng() * 1.25, cz);
      eul.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
      quat.setFromEuler(eul);
      scl.set(1.0 + rng() * 1.65, 0.42 + rng() * 0.72, 1.0 + rng() * 1.65);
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

      pos.set(b.x, b.y + bob + 0.68 * b.scale, b.z);
      m4.compose(pos, quat, scl);
      cabinsInst.setMatrixAt(i, m4);
    }
    hullsInst.instanceMatrix.needsUpdate = true;
    cabinsInst.instanceMatrix.needsUpdate = true;
  };
  updateBoats(0);
  hullsInst.computeBoundingSphere();
  cabinsInst.computeBoundingSphere();

  return {
    group,
    update(_dt: number, elapsed: number) {
      updateBoats(elapsed);
    },
  };
}
