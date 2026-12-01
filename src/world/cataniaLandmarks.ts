import * as THREE from 'three';
import { LANDMARK_BY_ID } from './cataniaMasks';
import {
  makeCathedralMarbleTexture,
  makeLavaStoneTexture,
  makeTerracottaRoofTexture,
} from './Textures';
import type { AABB, CircleCollider } from './City';

export interface CataniaLandmarksResult {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

/**
 * Builds the georeferenced 3D Porto di Catania complex (quays, breakwater, lighthouse,
 * maritime terminal, 4 gantry cranes, and container stacks).
 * Other Catania landmark plazas (Castello Ursino, Teatro Massimo, Porta Garibaldi,
 * Stazione Centrale, Le Ciminiere, Benedettini, Ognina, Stadio Massimino) are authored
 * in dedicated modular packages mounted directly from City.ts.
 */
export function buildCataniaLandmarks(
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): CataniaLandmarksResult {
  const root = new THREE.Group();
  root.name = 'catania-landmarks';

  const lavaTex = makeLavaStoneTexture();
  const marbleTex = makeCathedralMarbleTexture();
  const roofTex = makeTerracottaRoofTexture();

  const darkBasaltMat = new THREE.MeshStandardMaterial({
    color: 0x35373e,
    map: lavaTex,
    roughness: 0.95,
    metalness: 0.05,
  });
  const limestoneMat = new THREE.MeshStandardMaterial({
    color: 0xe6dcc8,
    map: marbleTex,
    roughness: 0.72,
    metalness: 0.04,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xb6593a,
    map: roofTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x96999e,
    roughness: 0.88,
    metalness: 0.05,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x262b33,
    roughness: 0.48,
    metalness: 0.72,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x4b7496,
    roughness: 0.16,
    metalness: 0.65,
  });
  const craneYellowMat = new THREE.MeshStandardMaterial({
    color: 0xe2a825,
    roughness: 0.46,
    metalness: 0.58,
  });
  const craneRedMat = new THREE.MeshStandardMaterial({
    color: 0xc53c2e,
    roughness: 0.48,
    metalness: 0.52,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xfff2c6,
    emissive: 0xffd27a,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const whiteTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf0ece2,
    roughness: 0.65,
  });

  const addBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    castShadow = false,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow && !isSoftwareGl;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const pushAABB = (cx: number, cz: number, w: number, d: number) => {
    colliders.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
    });
  };

  let lighthouseBeam: THREE.Mesh | null = null;

  // =========================================================================
  // 1. CASTELLO URSINO (Piazza Federico di Svevia — Swabian volcanic fortress)
  // Authored in dedicated modular `src/world/monuments/castelloUrsinoModule.ts`
  // =========================================================================

  // =========================================================================
  // 2. PORTO DI CATANIA (Quays, Breakwater, Lighthouse, Maritime Station, 4 Cranes, Containers)
  // =========================================================================
  {
    const lm = LANDMARK_BY_ID.porto_catania;
    const g = new THREE.Group();
    g.name = 'landmark-porto-catania';
    g.position.set(lm.x, 0, lm.z);

    // Main commercial quays (Molo Crispi + Sporgente Centrale) grounded down into Ionian Sea
    addBox(g, 240, 3.2, 62, -20, -0.75, -62, concreteMat); // North harbor apron connecting to Porto seawall
    addBox(g, 92, 3.2, 118, -56, -0.75, 18, concreteMat);  // West cargo pier (Sporgente Centrale)
    addBox(g, 68, 3.2, 102, 58, -0.75, 12, concreteMat);   // East passenger pier (Molo Crispi)
    // Heavy basalt quay edge copings
    addBox(g, 240, 0.35, 1.4, -20, 0.92, -31.5, darkBasaltMat);
    addBox(g, 92, 0.35, 1.4, -56, 0.92, 76.5, darkBasaltMat);

    // Long Eastern Breakwater (Diga Foranea) shielding the harbor basin
    addBox(g, 18, 3.8, 225, 142, -0.5, 10, darkBasaltMat);
    addBox(g, 12, 0.4, 218, 140, 1.45, 10, concreteMat);

    // Armored volcanic breakwater boulders along eastern seaward face (InstancedMesh)
    const boulderGeo = new THREE.DodecahedronGeometry(2.8, 0);
    const boulderCount = 34;
    const boulders = new THREE.InstancedMesh(boulderGeo, darkBasaltMat, boulderCount);
    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    for (let i = 0; i < boulderCount; i++) {
      const bz = -96 + i * 6.4;
      const bx = 152 + ((i * 19) % 7) * 0.7;
      pos.set(bx, -0.45 + ((i * 7) % 5) * 0.14, bz);
      quat.setFromEuler(new THREE.Euler(i * 0.3, i * 0.9, i * 0.2));
      scl.set(1.1 + (i % 3) * 0.35, 0.65 + (i % 2) * 0.3, 1.2 + (i % 4) * 0.25);
      m4.compose(pos, quat, scl);
      boulders.setMatrixAt(i, m4);
    }
    boulders.instanceMatrix.needsUpdate = true;
    g.add(boulders);

    // Faro del Porto (striped lighthouse at southern tip of Diga Foranea)
    const lhX = 142;
    const lhZ = 114;
    const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.0, 5.0, 12), concreteMat);
    lhBase.position.set(lhX, 3.6, lhZ);
    g.add(lhBase);
    const lhShaftW = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 3.2, 18.0, 14), whiteTrimMat);
    lhShaftW.position.set(lhX, 14.8, lhZ);
    g.add(lhShaftW);
    for (const bandY of [11.0, 17.0, 21.8]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(2.58, 2.75, 2.2, 14), craneRedMat);
      band.position.set(lhX, bandY, lhZ);
      g.add(band);
    }
    const lhGallery = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.6, 1.2, 14), darkIronMat);
    lhGallery.position.set(lhX, 24.2, lhZ);
    g.add(lhGallery);
    const lhLantern = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 2.8, 12), beaconMat);
    lhLantern.position.set(lhX, 26.0, lhZ);
    g.add(lhLantern);
    const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.4, 12), craneRedMat);
    lhRoof.position.set(lhX, 28.5, lhZ);
    g.add(lhRoof);
    // Rotating subtle light cone
    const beamGeo = new THREE.ConeGeometry(4.5, 42, 12, 1, true);
    beamGeo.rotateZ(-Math.PI / 2);
    beamGeo.translate(21, 0, 0);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffe49e,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    lighthouseBeam = new THREE.Mesh(beamGeo, beamMat);
    lighthouseBeam.position.set(lhX, 26.0, lhZ);
    g.add(lighthouseBeam);
    circles.push({ x: lm.x + lhX, z: lm.z + lhZ, r: 5.5 });

    // Stazione Marittima (passenger terminal) + 2 port warehouses
    addBox(g, 52, 9.5, 22, 58, 5.6, -24, limestoneMat, true);
    addBox(g, 44, 5.2, 22.6, 58, 5.6, -24, glassMat);
    addBox(g, 56, 1.2, 25, 58, 10.6, -24, darkIronMat);
    pushAABB(lm.x + 58, lm.z - 24, 53, 23);

    addBox(g, 48, 8.2, 20, -64, 4.9, -66, concreteMat, true);
    addBox(g, 50, 1.0, 21.5, -64, 9.4, -66, terracottaMat);
    pushAABB(lm.x - 64, lm.z - 66, 49, 21);

    addBox(g, 38, 7.6, 18, 4, 4.6, -68, concreteMat, true);
    addBox(g, 40, 0.9, 19.5, 4, 8.8, -68, darkIronMat);
    pushAABB(lm.x + 4, lm.z - 68, 39, 19);

    // 4 Maritime Gantry Cranes (yellow & red portals + tall angled jibs)
    const craneSpecs: [number, number, number, THREE.Material][] = [
      [-16, -8, 0.0, craneYellowMat],
      [-16, 36, 0.0, craneRedMat],
      [26, 20, Math.PI, craneYellowMat],
      [26, 52, Math.PI, craneRedMat],
    ];
    for (const [cx, cz, yaw, cMat] of craneSpecs) {
      const crane = new THREE.Group();
      crane.position.set(cx, 0.85, cz);
      crane.rotation.y = yaw;
      // Portal legs
      addBox(crane, 1.2, 16, 1.2, -4.2, 8, -4.5, cMat, true);
      addBox(crane, 1.2, 16, 1.2, 4.2, 8, -4.5, cMat, true);
      addBox(crane, 1.2, 16, 1.2, -4.2, 8, 4.5, cMat, true);
      addBox(crane, 1.2, 16, 1.2, 4.2, 8, 4.5, cMat, true);
      // Cross portal beam & machinery cabin
      addBox(crane, 10.5, 1.4, 10.5, 0, 16.0, 0, cMat);
      addBox(crane, 6.2, 3.6, 5.4, -1.0, 18.4, 0, whiteTrimMat);
      // Tall A-frame mast + horizontal loading boom reaching over the ship berth
      addBox(crane, 1.1, 13.0, 1.1, -2.5, 22.5, -3.0, cMat);
      addBox(crane, 1.1, 13.0, 1.1, -2.5, 22.5, 3.0, cMat);
      addBox(crane, 32.0, 1.5, 2.2, 7.5, 17.5, 0, cMat);
      // Diagonal tie stays
      const stay = addBox(crane, 21.0, 0.38, 0.38, 6.5, 23.2, 0, darkIronMat);
      stay.rotation.z = -0.46;
      g.add(crane);
      pushAABB(lm.x + cx, lm.z + cz, 9.5, 10.0);
    }

    // Instanced Shipping Containers on Sporgente Centrale
    const contGeo = new THREE.BoxGeometry(6.2, 2.6, 2.5);
    const contMat = new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.32 });
    const palette = [
      new THREE.Color(0xc43b2f),
      new THREE.Color(0x205d96),
      new THREE.Color(0xd99b26),
      new THREE.Color(0x2d7a58),
      new THREE.Color(0xdcdde0),
    ];
    const contCount = 48;
    const contMesh = new THREE.InstancedMesh(contGeo, contMat, contCount);
    let ci = 0;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 6; col++) {
        const layers = 1 + ((row + col) % 2);
        for (let lv = 0; lv < layers && ci < contCount; lv++) {
          pos.set(-76 + row * 10.5, 2.15 + lv * 2.62, -16 + col * 12.2);
          quat.identity();
          scl.set(1, 1, 1);
          m4.compose(pos, quat, scl);
          contMesh.setMatrixAt(ci, m4);
          contMesh.setColorAt(ci, palette[(row * 5 + col * 3 + lv) % palette.length]);
          ci++;
        }
      }
    }
    contMesh.count = ci;
    contMesh.instanceMatrix.needsUpdate = true;
    if (contMesh.instanceColor) contMesh.instanceColor.needsUpdate = true;
    g.add(contMesh);
    pushAABB(lm.x - 60, lm.z + 15, 42, 74);

    root.add(g);
  }

  // =========================================================================
  // 3. TEATRO MASSIMO BELLINI (Piazza Vincenzo Bellini — Neo-Baroque Opera House)
  // Authored in dedicated modular `src/world/monuments/teatroMassimoModule.ts`
  // =========================================================================

  // =========================================================================
  // 4. MONASTERO DEI BENEDETTINI & SAN NICOLÒ L'ARENA (Piazza Dante)
  // Authored in dedicated modular `src/world/benedettini/benedettiniModule.ts`
  // (mounted directly in `City.ts` with Piazza Dante Esedra, walkable Cloisters & Gardens).
  // =========================================================================

  // =========================================================================
  // 5A. STAZIONE CENTRALE DI CATANIA & PIAZZA PAPA GIOVANNI XXIII (Proserpina + Metro)
  // 5B. LE CIMINIERE (Viale Africa)
  // Authored in dedicated modular `src/world/monuments/stazioneCiminiereModule.ts`
  // =========================================================================

  // =========================================================================
  // 6. LUNGOMARE NORTH & PORTICCIOLO DI OGNINA
  // Authored in dedicated modular `src/world/lungomare/ogninaScoglieraModule.ts`
  // =========================================================================

  // =========================================================================
  // 7. STADIO ANGELO MASSIMINO (Cibali — Rossazzurri Football Stadium)
  // Authored in dedicated modular `src/world/stadio/stadioModule.ts`
  // =========================================================================

  // Per-frame lightweight animation (Porto lighthouse beam rotation)
  const update = (dt: number, _elapsed: number) => {
    if (lighthouseBeam) {
      lighthouseBeam.rotation.y += dt * 0.55;
    }
  };

  return { group: root, update };
}
