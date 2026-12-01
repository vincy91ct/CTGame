import * as THREE from 'three';
import { LANDMARK_BY_ID } from './cataniaMasks';
import { CORSO_METRICS } from './corsoItaliaLayout';
import {
  makeAsphaltTexture,
  makeCathedralMarbleTexture,
  makeFacadeTexture,
  makeGrassTexture,
  makeLavaStoneTexture,
  makePlazaTexture,
  makeTerracottaRoofTexture,
} from './Textures';
import type { AABB, CircleCollider } from './City';

export interface CataniaLandmarksResult {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

/**
 * Builds the 7 iconic georeferenced 3D landmark complexes of Catania
 * (Castello Ursino, Porto di Catania, Teatro Massimo Bellini, Monastero dei Benedettini
 * & San Nicolò l'Arena, Stazione Centrale & Le Ciminiere, Lungomare North + Porticciolo
 * di Ognina, and Stadio Angelo Massimino).
 *
 * All positions are sourced from LANDMARK_BY_ID (calibrated via geoProjection.ts)
 * and paired with collision primitives and matching OSM exclusion footprints.
 */
export function buildCataniaLandmarks(
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): CataniaLandmarksResult {
  const root = new THREE.Group();
  root.name = 'catania-landmarks';

  // Shared procedural textures & PBR materials (minimizes draw-call state changes)
  const lavaTex = makeLavaStoneTexture();
  const marbleTex = makeCathedralMarbleTexture();
  const roofTex = makeTerracottaRoofTexture();
  const plazaTex = makePlazaTexture();
  const grassTex = makeGrassTexture();
  const asphaltTex = makeAsphaltTexture();

  const lavaMat = new THREE.MeshStandardMaterial({
    color: 0x52525a,
    map: lavaTex,
    roughness: 0.92,
    metalness: 0.04,
  });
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
  const baroqueWarmMat = new THREE.MeshStandardMaterial({
    color: 0xdccaa8,
    map: makeFacadeTexture('#d9c7a6', 4, 4, 0.25),
    roughness: 0.78,
    metalness: 0.03,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xb6593a,
    map: roofTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  const redBrickMat = new THREE.MeshStandardMaterial({
    color: 0x9f4531,
    roughness: 0.88,
    metalness: 0.03,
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
  const copperDomeMat = new THREE.MeshStandardMaterial({
    color: 0x567f73,
    roughness: 0.52,
    metalness: 0.42,
  });
  const plazaMat = new THREE.MeshStandardMaterial({
    color: 0xcbc6bc,
    map: plazaTex,
    roughness: 0.86,
    metalness: 0.02,
  });
  const pitchMat = new THREE.MeshStandardMaterial({
    color: 0x388844,
    map: grassTex,
    roughness: 0.9,
    metalness: 0.0,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x3c3f46,
    map: asphaltTex,
    roughness: 0.9,
  });
  const bikeLaneMat = new THREE.MeshStandardMaterial({
    color: 0xa64638,
    roughness: 0.86,
    metalness: 0.02,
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
  const floodlightMat = new THREE.MeshStandardMaterial({
    color: 0xf7fbff,
    emissive: 0xdcecff,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });
  const whiteTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf0ece2,
    roughness: 0.65,
  });
  const rossazzurriRedMat = new THREE.MeshStandardMaterial({
    color: 0xc82b31,
    roughness: 0.72,
  });
  const rossazzurriBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1e6bb8,
    roughness: 0.72,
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

  // Animated handles
  let lighthouseBeam: THREE.Mesh | null = null;
  let ogninaBoats: THREE.InstancedMesh | null = null;
  const boatBases: { x: number; y: number; z: number; yaw: number; phase: number; scale: number }[] = [];

  // =========================================================================
  // 1. CASTELLO URSINO (Piazza Federico di Svevia — Swabian volcanic fortress)
  // =========================================================================
  {
    const lm = LANDMARK_BY_ID.castello_ursino;
    const g = new THREE.Group();
    g.name = 'landmark-castello-ursino';
    g.position.set(lm.x, 0, lm.z);

    // Surrounding Piazza Federico di Svevia stone apron
    addBox(g, 56, 0.24, 56, 0, 0.04, 0, plazaMat);
    // Sunken medieval moat ring (lava stone pit)
    addBox(g, 38, 0.35, 38, 0, -0.02, 0, darkBasaltMat);
    // Inner keep raised basalt plinth + courtyard floor
    addBox(g, 28, 0.6, 28, 0, 0.22, 0, lavaMat);

    // 4 massive Swabian lava-stone curtain walls (open North portal into inner courtyard)
    const wallH = 13.8;
    const wallT = 3.2;
    const span = 24.0;
    // South, West, East full walls
    addBox(g, span, wallH, wallT, 0, wallH * 0.5 + 0.3, 11.4, lavaMat, true);
    addBox(g, wallT, wallH, span, -11.4, wallH * 0.5 + 0.3, 0, lavaMat, true);
    addBox(g, wallT, wallH, span, 11.4, wallH * 0.5 + 0.3, 0, lavaMat, true);
    // North wall split around central Gothic portal + stone bridge
    addBox(g, 9.2, wallH, wallT, -7.4, wallH * 0.5 + 0.3, -11.4, lavaMat, true);
    addBox(g, 9.2, wallH, wallT, 7.4, wallH * 0.5 + 0.3, -11.4, lavaMat, true);
    addBox(g, 6.2, 7.4, wallT, 0, wallH - 3.4, -11.4, lavaMat, true);
    // Limestone Gothic portal arch frame & drawbridge ramp across moat
    addBox(g, 5.4, 0.9, 3.6, 0, 6.2, -11.4, limestoneMat);
    addBox(g, 5.8, 0.45, 7.2, 0, 0.28, -15.8, plazaMat);
    addBox(g, 0.55, 1.1, 7.0, -2.7, 0.95, -15.8, lavaMat);
    addBox(g, 0.55, 1.1, 7.0, 2.7, 0.95, -15.8, lavaMat);

    // Crenellations / merlons along curtain wall tops
    for (let i = -9; i <= 9; i += 3.0) {
      addBox(g, 1.4, 1.1, 0.7, i, wallH + 0.85, 12.6, darkBasaltMat);
      addBox(g, 1.4, 1.1, 0.7, i, wallH + 0.85, -12.6, darkBasaltMat);
      addBox(g, 0.7, 1.1, 1.4, -12.6, wallH + 0.85, i, darkBasaltMat);
      addBox(g, 0.7, 1.1, 1.4, 12.6, wallH + 0.85, i, darkBasaltMat);
    }

    // 4 cylindrical Swabian corner towers + 2 semicircular mid-wall bastions
    const towerGeo = new THREE.CylinderGeometry(3.5, 3.85, 18.6, 16);
    const crownGeo = new THREE.CylinderGeometry(3.95, 3.6, 1.4, 16);
    const corners: [number, number][] = [
      [-12.2, -12.2],
      [12.2, -12.2],
      [-12.2, 12.2],
      [12.2, 12.2],
    ];
    for (const [tx, tz] of corners) {
      const t = new THREE.Mesh(towerGeo, lavaMat);
      t.position.set(tx, 9.5, tz);
      t.castShadow = !isSoftwareGl;
      t.receiveShadow = true;
      g.add(t);
      const crown = new THREE.Mesh(crownGeo, darkBasaltMat);
      crown.position.set(tx, 18.8, tz);
      g.add(crown);
      circles.push({ x: lm.x + tx, z: lm.z + tz, r: 4.1 });
    }
    const midTowerGeo = new THREE.CylinderGeometry(2.3, 2.5, 15.2, 12);
    for (const [mx, mz] of [[-13.0, 0], [13.0, 0], [0, 13.0]] as [number, number][]) {
      const mt = new THREE.Mesh(midTowerGeo, lavaMat);
      mt.position.set(mx, 7.8, mz);
      g.add(mt);
    }

    // Wall colliders (leaving north portal open!)
    pushAABB(lm.x, lm.z + 11.4, span, wallT + 0.6);
    pushAABB(lm.x - 11.4, lm.z, wallT + 0.6, span);
    pushAABB(lm.x + 11.4, lm.z, wallT + 0.6, span);
    pushAABB(lm.x - 7.4, lm.z - 11.4, 9.2, wallT + 0.6);
    pushAABB(lm.x + 7.4, lm.z - 11.4, 9.2, wallT + 0.6);

    root.add(g);
  }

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
  // =========================================================================
  {
    const lm = LANDMARK_BY_ID.teatro_massimo;
    const g = new THREE.Group();
    g.name = 'landmark-teatro-massimo';
    g.position.set(lm.x, 0, lm.z);

    // Paved Piazza Vincenzo Bellini forecourt & raised marble steps
    addBox(g, 62, 0.24, 54, 0, 0.05, 0, plazaMat);
    addBox(g, 38, 0.6, 42, 0, 0.35, -2, limestoneMat);

    // Main Neo-Baroque auditorium body & fly tower
    addBox(g, 32, 16.5, 34, 0, 8.8, -3, baroqueWarmMat, true);
    addBox(g, 24, 21.5, 16, 0, 11.2, -10, limestoneMat, true);

    // Grand south entrance portico (5 rusticated piers + upper Corinthian loggia)
    addBox(g, 30, 16.0, 6.2, 0, 8.5, 14.8, limestoneMat, true);
    // Dark recessed arcade arches on ground & upper loggia
    for (let i = -2; i <= 2; i++) {
      addBox(g, 3.4, 5.2, 0.8, i * 5.2, 3.4, 17.8, darkBasaltMat);
      addBox(g, 3.0, 5.6, 0.8, i * 5.2, 11.0, 17.8, darkBasaltMat);
    }
    // 6 fluted Corinthian columns framing the upper loggia
    const colGeo = new THREE.CylinderGeometry(0.45, 0.52, 6.4, 10);
    for (let i = -2.5; i <= 2.5; i += 1.0) {
      const col = new THREE.Mesh(colGeo, whiteTrimMat);
      col.position.set(i * 5.2, 11.2, 18.2);
      g.add(col);
    }
    // Grand cornice + classical sculptural pediment + golden lyre crest
    addBox(g, 32.5, 1.3, 7.6, 0, 16.6, 15.0, whiteTrimMat);
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-12.5, 0);
    pedShape.lineTo(12.5, 0);
    pedShape.lineTo(0, 4.4);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 3.4, bevelEnabled: false });
    const ped = new THREE.Mesh(pedGeo, limestoneMat);
    ped.position.set(0, 17.1, 15.2);
    g.add(ped);

    // Copper-patina ribbed opera dome & lantern cupola
    const domeDrum = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.8, 3.2, 16), limestoneMat);
    domeDrum.position.set(0, 18.6, 2.5);
    g.add(domeDrum);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(8.1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      copperDomeMat,
    );
    dome.position.set(0, 20.0, 2.5);
    g.add(dome);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 2.6, 10), whiteTrimMat);
    lantern.position.set(0, 28.4, 2.5);
    g.add(lantern);

    pushAABB(lm.x, lm.z - 1, 34, 38);
    root.add(g);
  }

  // =========================================================================
  // 4. MONASTERO DEI BENEDETTINI & SAN NICOLÒ L'ARENA (Piazza Dante)
  // =========================================================================
  {
    const lm = LANDMARK_BY_ID.benedettini;
    const g = new THREE.Group();
    g.name = 'landmark-benedettini';
    g.position.set(lm.x, 0, lm.z);

    // Piazza Dante limestone plaza & sweeping monumental staircase
    addBox(g, 126, 0.25, 96, 0, 0.06, 0, plazaMat);
    for (let s = 0; s < 4; s++) {
      addBox(g, 38, 0.35, 12 - s * 2.2, 28, 0.25 + s * 0.32, 34 - s * 1.2, limestoneMat);
    }

    // EAST WING: Chiesa di San Nicolò l'Arena (iconic UNFINISHED monumental facade!)
    const chX = 28;
    const chZ = -4;
    addBox(g, 34, 22.0, 52, chX, 11.4, chZ, baroqueWarmMat, true);
    // High vaulted transept & monumental Baroque dome
    addBox(g, 46, 20.0, 18, chX, 10.4, chZ - 10, baroqueWarmMat, true);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.0, 7.2, 16), limestoneMat);
    drum.position.set(chX, 24.5, chZ - 10);
    g.add(drum);
    const cupola = new THREE.Mesh(
      new THREE.SphereGeometry(8.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      terracottaMat,
    );
    cupola.position.set(chX, 28.0, chZ - 10);
    g.add(cupola);
    const cupolaLantern = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 3.8, 12), limestoneMat);
    cupolaLantern.position.set(chX, 37.2, chZ - 10);
    g.add(cupolaLantern);

    // 8 Iconic Truncated Cylindrical Columns standing on massive plinths (the signature silhouette!)
    const truncColGeo = new THREE.CylinderGeometry(1.15, 1.25, 7.6, 14);
    const colOffsets = [-12.5, -8.5, -4.5, -1.8, 1.8, 4.5, 8.5, 12.5];
    for (let i = 0; i < colOffsets.length; i++) {
      const cx = chX + colOffsets[i];
      const cz = chZ + 27.6;
      addBox(g, 2.8, 4.2, 3.0, cx, 2.6, cz, limestoneMat);
      const col = new THREE.Mesh(truncColGeo, limestoneMat);
      // Slightly uneven authentic unfinished heights
      const hScale = i === 0 || i === 7 ? 0.92 : i === 3 || i === 4 ? 1.1 : 1.0;
      col.scale.set(1, hScale, 1);
      col.position.set(cx, 4.7 + 3.8 * hScale, cz);
      col.castShadow = !isSoftwareGl;
      g.add(col);
    }

    // WEST WING: Monastero dei Benedettini (4-wing baroque cloister complex)
    const moX = -26;
    const moZ = -4;
    const wingH = 14.8;
    // South, North, West, East cloister wings around Chiostro dei Marmi
    addBox(g, 56, wingH, 11.5, moX, wingH * 0.5 + 0.3, moZ + 24, baroqueWarmMat, true);
    addBox(g, 56, wingH, 11.5, moX, wingH * 0.5 + 0.3, moZ - 24, baroqueWarmMat, true);
    addBox(g, 11.5, wingH, 42, moX - 22.5, wingH * 0.5 + 0.3, moZ, baroqueWarmMat, true);
    addBox(g, 11.5, wingH, 42, moX + 22.5, wingH * 0.5 + 0.3, moZ, baroqueWarmMat, true);
    // Terracotta pitched roof ribbons
    addBox(g, 57, 1.4, 12.2, moX, wingH + 0.9, moZ + 24, terracottaMat);
    addBox(g, 57, 1.4, 12.2, moX, wingH + 0.9, moZ - 24, terracottaMat);
    addBox(g, 12.2, 1.4, 42, moX - 22.5, wingH + 0.9, moZ, terracottaMat);
    addBox(g, 12.2, 1.4, 42, moX + 22.5, wingH + 0.9, moZ, terracottaMat);
    // Inner cloister lawn parterres + central baroque marble fountain
    addBox(g, 30, 0.3, 30, moX, 0.24, moZ, pitchMat);
    const fountain = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 1.6, 14), whiteTrimMat);
    fountain.position.set(moX, 1.0, moZ);
    g.add(fountain);

    pushAABB(lm.x + chX, lm.z + chZ, 36, 56);
    pushAABB(lm.x + moX, lm.z + moZ + 24, 56, 12);
    pushAABB(lm.x + moX, lm.z + moZ - 24, 56, 12);
    pushAABB(lm.x + moX - 22.5, lm.z + moZ, 12, 42);
    pushAABB(lm.x + moX + 22.5, lm.z + moZ, 12, 42);

    root.add(g);
  }

  // =========================================================================
  // 5A. STAZIONE CENTRALE DI CATANIA (Piazza Giovanni XXIII)
  // =========================================================================
  {
    const lm = LANDMARK_BY_ID.stazione_centrale;
    const g = new THREE.Group();
    g.name = 'landmark-stazione-centrale';
    g.position.set(lm.x, 0, lm.z);

    // Station forecourt (Piazza Giovanni XXIII) + rail yard ballast apron
    addBox(g, 102, 0.24, 62, 0, 0.06, 0, plazaMat);
    addBox(g, 96, 0.2, 24, 0, 0.08, 16, darkBasaltMat);

    // Historic Neo-Classical Terminal Building
    addBox(g, 74, 10.2, 15.0, 0, 5.2, -10, baroqueWarmMat, true);
    addBox(g, 22, 14.0, 16.5, 0, 7.1, -10, limestoneMat, true); // Central clock pavilion
    addBox(g, 24, 1.1, 17.5, 0, 14.3, -10, whiteTrimMat);
    // Entrance colonnade facing west/north plaza
    for (let i = -3; i <= 3; i++) {
      addBox(g, 1.1, 5.6, 1.1, i * 3.0, 3.0, -18.5, whiteTrimMat);
    }
    addBox(g, 21.5, 0.8, 3.8, 0, 6.0, -18.0, darkIronMat);

    // Wide Iron & Glass Platform Canopy + 3 parallel railway tracks
    addBox(g, 82, 0.7, 18.0, 0, 7.4, 9.5, darkIronMat);
    addBox(g, 78, 0.35, 12.0, 0, 7.85, 9.5, glassMat);
    for (let x = -34; x <= 34; x += 13.6) {
      addBox(g, 0.55, 7.2, 0.55, x, 3.7, 4.0, darkIronMat);
      addBox(g, 0.55, 7.2, 0.55, x, 3.7, 15.0, darkIronMat);
    }
    for (const tz of [8.0, 15.0, 22.0]) {
      addBox(g, 96, 0.14, 0.22, 0, 0.24, tz - 0.7, darkIronMat);
      addBox(g, 96, 0.14, 0.22, 0, 0.24, tz + 0.7, darkIronMat);
    }

    pushAABB(lm.x, lm.z - 10, 75, 16);
    root.add(g);
  }

  // =========================================================================
  // 5B. LE CIMINIERE (Viale Africa — Exhibition Center & Red-Brick Chimneys)
  // =========================================================================
  {
    const lm = LANDMARK_BY_ID.le_ciminiere;
    const g = new THREE.Group();
    g.name = 'landmark-le-ciminiere';
    g.position.set(lm.x, 0, lm.z);

    addBox(g, 86, 0.24, 62, 0, 0.06, 0, plazaMat);
    // Lava-stone & brick historic sulfur-refinery halls
    addBox(g, 42, 10.5, 22, -14, 5.4, -10, lavaMat, true);
    addBox(g, 43, 1.2, 23, -14, 11.0, -10, terracottaMat);
    addBox(g, 34, 9.2, 20, 18, 4.8, 12, redBrickMat, true);
    // Modern curved glass-and-steel exhibition auditorium
    const aud = new THREE.Mesh(
      new THREE.CylinderGeometry(11.5, 12.2, 11.0, 18),
      glassMat,
    );
    aud.position.set(20, 5.7, -12);
    g.add(aud);
    const audRoof = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.6, 1.1, 18), darkIronMat);
    audRoof.position.set(20, 11.4, -12);
    g.add(audRoof);

    // 5 Iconic Tall Tapered Red-Brick Chimneys ("Le Ciminiere")
    const chimneys: [number, number, number][] = [
      [-30, 10, 32.0],
      [-18, 16, 28.5],
      [-4, 14, 34.5],
      [6, -2, 26.0],
      [-28, -20, 29.5],
    ];
    for (const [cx, cz, ch] of chimneys) {
      addBox(g, 4.4, 4.2, 4.4, cx, 2.2, cz, lavaMat);
      const stack = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.85, ch, 12),
        redBrickMat,
      );
      stack.position.set(cx, 4.0 + ch * 0.5, cz);
      stack.castShadow = !isSoftwareGl;
      g.add(stack);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.1, 1.1, 12), whiteTrimMat);
      collar.position.set(cx, 4.0 + ch, cz);
      g.add(collar);
      circles.push({ x: lm.x + cx, z: lm.z + cz, r: 2.6 });
    }

    pushAABB(lm.x - 14, lm.z - 10, 43, 23);
    pushAABB(lm.x + 18, lm.z + 12, 35, 21);
    circles.push({ x: lm.x + 20, z: lm.z - 12, r: 12.5 });
    root.add(g);
  }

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
