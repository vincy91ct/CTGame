import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { coastXAtZ } from '../cataniaCoastline';
import { STRUCTURE_BY_ID } from '../cataniaRegistry';
import { makeOBB, obbToCollider } from '../orientedFrame';
import {
  makeCathedralMarbleTexture,
  makeLavaStoneTexture,
  makeTerracottaRoofTexture,
} from '../Textures';

/**
 * Authoritative 1:1 Porto di Catania Complex (`1 world unit = 1 real meter`).
 *
 * Connects flush from the real Catania waterfront (`Via Cardinale Dusmet`, `Via Vecchia Dogana`,
 * `Via Cristoforo Colombo`, `Via Domenico Tempio`) out across the ~1,100 m harbor basins:
 *   - Vecchia Dogana & Capitaneria di Porto promenade & buildings
 *   - Banchina Cristoforo Colombo landside wharf connecting directly to `coastXAtZ(z)`
 *   - Molo Crispi (Passenger Quay & Stazione Marittima terminal)
 *   - Sporgente Centrale (Container Pier, 6 Gantry Cranes, Warehouses & Container Stacks)
 *   - Molo di Mezzogiorno (South Freight & Tug Quay)
 *   - Diga Foranea (~1,120 m East Breakwater + basalt tetrapods + Faro del Porto lighthouse)
 *   - Moored Ro-Pax Ferries & Feeder Cargo Vessels inside harbor basins
 */

export interface PortoDeckZone {
  readonly id: string;
  readonly name: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly y: number;
}

export const PORTO_DECK_ZONES: readonly PortoDeckZone[] = [
  {
    id: 'vecchia_dogana_apron',
    name: 'Porto di Catania · Vecchia Dogana',
    minX: 344,
    maxX: 615,
    minZ: 102,
    maxZ: 270,
    y: 0.88,
  },
  {
    id: 'banchina_colombo',
    name: 'Porto di Catania · Banchina Cristoforo Colombo',
    minX: 292,
    maxX: 405,
    minZ: 255,
    maxZ: 1085,
    y: 0.88,
  },
  {
    id: 'molo_crispi',
    name: 'Porto di Catania · Molo Crispi & Stazione Marittima',
    minX: 405,
    maxX: 895,
    minZ: 240,
    maxZ: 455,
    y: 0.88,
  },
  {
    id: 'sporgente_centrale',
    name: 'Porto di Catania · Sporgente Centrale',
    minX: 350,
    maxX: 830,
    minZ: 515,
    maxZ: 745,
    y: 0.88,
  },
  {
    id: 'molo_mezzogiorno',
    name: 'Porto di Catania · Molo di Mezzogiorno',
    minX: 292,
    maxX: 685,
    minZ: 845,
    maxZ: 1085,
    y: 0.88,
  },
  {
    id: 'diga_foranea',
    name: 'Porto di Catania · Diga Foranea',
    minX: 880,
    maxX: 1155,
    minZ: 190,
    maxZ: 1245,
    y: 1.45,
  },
];

const DIGA_SEGMENTS: readonly [number, number, number, number, number][] = [
  // [x0, z0, x1, z1, width]
  [975, 200, 1130, 540, 22],
  [1130, 540, 1055, 970, 24],
  [1055, 970, 895, 1230, 22],
  // North sheltered arm joining near Viale Africa / Via Dusmet rail wall
  [790, 145, 975, 200, 18],
];

function distSqToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-6) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  const cx = ax + t * dx;
  const cz = az + t * dz;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

/** Exact walkable quay & breakwater deck elevation for 1:1 Porto di Catania. */
export function portoCataniaGroundHeight(x: number, z: number): number | null {
  if (x < 285 || x > 1170 || z < 95 || z > 1255) return null;

  for (let i = 0; i < DIGA_SEGMENTS.length; i++) {
    const [x0, z0, x1, z1, w] = DIGA_SEGMENTS[i];
    const hw = w * 0.5;
    if (distSqToSeg(x, z, x0, z0, x1, z1) <= hw * hw) {
      return 1.45;
    }
  }

  for (let i = 0; i < PORTO_DECK_ZONES.length - 1; i++) {
    const q = PORTO_DECK_ZONES[i];
    if (x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ) {
      // Smooth ~12m access ramp down to shore road elevation on west/north edge
      if (q.id === 'vecchia_dogana_apron' && z < 118) {
        const t = Math.max(0, Math.min(1, (z - 102) / 16));
        return 0.08 + t * (q.y - 0.08);
      }
      if (q.id === 'banchina_colombo' && x < coastXAtZ(z) + 10) {
        const t = Math.max(0, Math.min(1, (x - (coastXAtZ(z) - 4)) / 14));
        return 0.08 + t * (q.y - 0.08);
      }
      return q.y;
    }
  }

  return null;
}

/** Exact Italian toponymy inside the 1:1 Porto di Catania quays & piers. */
export function portoCataniaLocationName(x: number, z: number): string | null {
  if (x < 285 || x > 1170 || z < 95 || z > 1255) return null;

  for (let i = 0; i < DIGA_SEGMENTS.length; i++) {
    const [x0, z0, x1, z1, w] = DIGA_SEGMENTS[i];
    const hw = w * 0.55;
    if (distSqToSeg(x, z, x0, z0, x1, z1) <= hw * hw) {
      return 'Porto di Catania · Diga Foranea';
    }
  }

  for (let i = 0; i < PORTO_DECK_ZONES.length - 1; i++) {
    const q = PORTO_DECK_ZONES[i];
    if (x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ) {
      return q.name;
    }
  }

  return null;
}

export interface PortoCataniaResult {
  group: THREE.Group;
  lighthouseBeam: THREE.Mesh;
}

export function buildPortoCataniaModule(
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): PortoCataniaResult {
  const root = new THREE.Group();
  root.name = 'landmark-porto-catania';
  const cast = !isSoftwareGl;

  // Keep reference to registry spec to confirm 1:1 identity mount (yaw = 0)
  const spec = STRUCTURE_BY_ID.porto_catania;
  void spec;

  const lavaTex = makeLavaStoneTexture();
  const marbleTex = makeCathedralMarbleTexture();
  const roofTex = makeTerracottaRoofTexture();

  const darkBasaltMat = new THREE.MeshStandardMaterial({
    color: 0x35373e,
    map: lavaTex,
    roughness: 0.94,
    metalness: 0.06,
  });
  const limestoneMat = new THREE.MeshStandardMaterial({
    color: 0xe6dcc8,
    map: marbleTex,
    roughness: 0.72,
    metalness: 0.04,
  });
  const ochreStuccoMat = new THREE.MeshStandardMaterial({
    color: 0xdab882,
    roughness: 0.78,
    metalness: 0.03,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xb6593a,
    map: roofTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x94989e,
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
    color: 0xf2eee4,
    roughness: 0.6,
  });
  const hullNavyMat = new THREE.MeshStandardMaterial({
    color: 0x1e3550,
    roughness: 0.55,
    metalness: 0.25,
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
    mesh.castShadow = castShadow && cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const pushRectOBB = (cx: number, cz: number, w: number, d: number, yaw = 0) => {
    colliders.push(obbToCollider(makeOBB(cx, cz, w * 0.5, d * 0.5, yaw)));
  };

  // ── 1. SOLID GROUNDED HARBOR QUAYS & LANDSIDE SEAWALL LINK ──────────────────
  // 1a. Vecchia Dogana & Northern Apron (flush with Via Dusmet / Via Vecchia Dogana [384..560, 102])
  addBox(root, 270, 3.3, 168, 480, -0.78, 186, concreteMat);
  addBox(root, 270, 0.36, 1.5, 480, 0.96, 269.5, darkBasaltMat);

  // 1b. Banchina Cristoforo Colombo (landside wharf hugging coastXAtZ from z=255 to z=1085)
  addBox(root, 108, 3.3, 830, 350, -0.78, 670, concreteMat);
  addBox(root, 1.5, 0.36, 830, 403.5, 0.96, 670, darkBasaltMat);

  // 1c. Molo Crispi (Passenger Cruise & Ro-Pax Pier: x = 405..895, z = 240..455)
  addBox(root, 490, 3.3, 215, 650, -0.78, 347.5, concreteMat);
  addBox(root, 490, 0.36, 1.5, 650, 0.96, 454.5, darkBasaltMat);
  addBox(root, 1.5, 0.36, 215, 894.5, 0.96, 347.5, darkBasaltMat);

  // 1d. Sporgente Centrale (Main Container & Freight Pier: x = 350..830, z = 515..745)
  addBox(root, 480, 3.3, 230, 590, -0.78, 630, concreteMat);
  addBox(root, 480, 0.36, 1.5, 590, 0.96, 515.5, darkBasaltMat);
  addBox(root, 480, 0.36, 1.5, 590, 0.96, 744.5, darkBasaltMat);
  addBox(root, 1.5, 0.36, 230, 829.5, 0.96, 630, darkBasaltMat);

  // 1e. Molo di Mezzogiorno (South Pier & Tug Berth: x = 292..685, z = 845..1085)
  addBox(root, 392, 3.3, 240, 488, -0.78, 965, concreteMat);
  addBox(root, 392, 0.36, 1.5, 488, 0.96, 845.5, darkBasaltMat);
  addBox(root, 1.5, 0.36, 240, 683.5, 0.96, 965, darkBasaltMat);

  // ── 2. DIGA FORANEA (~1,120 m Outer Breakwater + Armor Boulders) ───────────
  for (const [x0, z0, x1, z1, w] of DIGA_SEGMENTS) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const segGrp = new THREE.Group();
    segGrp.position.set((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5);
    segGrp.rotation.y = yaw;
    addBox(segGrp, w, 4.1, len + 12, 0, -0.6, 0, darkBasaltMat);
    addBox(segGrp, w - 5.5, 0.42, len + 8, -1.2, 1.5, 0, concreteMat);
    // Seaward concrete wave-deflector crown wall (parapetto frangiflutti)
    addBox(segGrp, 2.2, 1.85, len + 8, w * 0.5 - 2.4, 2.4, 0, concreteMat, true);
    root.add(segGrp);
    pushRectOBB(
      (x0 + x1) * 0.5 + Math.cos(yaw) * (w * 0.5 - 2.4),
      (z0 + z1) * 0.5 - Math.sin(yaw) * (w * 0.5 - 2.4),
      2.4,
      len + 6,
      -yaw,
    );
  }

  // Armored basalt boulders along seaward eastern face of Diga Foranea
  const boulderGeo = new THREE.DodecahedronGeometry(3.2, 0);
  const boulderCount = 96;
  const boulders = new THREE.InstancedMesh(boulderGeo, darkBasaltMat, boulderCount);
  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  let bi = 0;
  for (const [x0, z0, x1, z1, w] of DIGA_SEGMENTS.slice(0, 3)) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.min(32, Math.floor(len / 13));
    const nx = (z1 - z0) / len; // outward normal (+X east)
    const nz = -(x1 - x0) / len;
    for (let s = 0; s < steps && bi < boulderCount; s++) {
      const t = (s + 0.5) / steps;
      const bx = x0 + (x1 - x0) * t + nx * (w * 0.5 + 3.2 + (s % 3) * 1.4);
      const bz = z0 + (z1 - z0) * t + nz * (w * 0.5 + 3.2 + (s % 3) * 1.4);
      pos.set(bx, -0.45 + ((s * 7) % 5) * 0.16, bz);
      quat.setFromEuler(new THREE.Euler(s * 0.4, s * 0.85, s * 0.25));
      scl.set(1.1 + (s % 3) * 0.35, 0.72 + (s % 2) * 0.25, 1.2 + (s % 4) * 0.25);
      m4.compose(pos, quat, scl);
      boulders.setMatrixAt(bi++, m4);
    }
  }
  boulders.count = bi;
  boulders.instanceMatrix.needsUpdate = true;
  root.add(boulders);

  // ── 3. FARO DEL PORTO (Red & White Striped Breakwater Lighthouse + Rotating Beam)
  const lhX = 895;
  const lhZ = 1230;
  const lhBase = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.2, 5.2, 12), concreteMat);
  lhBase.position.set(lhX, 4.0, lhZ);
  root.add(lhBase);
  const lhShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.4, 19.0, 14), whiteTrimMat);
  lhShaft.position.set(lhX, 15.6, lhZ);
  root.add(lhShaft);
  for (const bandY of [11.6, 17.6, 22.8]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.82, 2.3, 14), craneRedMat);
    band.position.set(lhX, bandY, lhZ);
    root.add(band);
  }
  const lhGallery = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 2.6, 1.2, 14), darkIronMat);
  lhGallery.position.set(lhX, 25.4, lhZ);
  root.add(lhGallery);
  const lhLantern = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 2.9, 12), beaconMat);
  lhLantern.position.set(lhX, 27.3, lhZ);
  root.add(lhLantern);
  const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 2.5, 12), craneRedMat);
  lhRoof.position.set(lhX, 29.8, lhZ);
  root.add(lhRoof);

  const beamGeo = new THREE.ConeGeometry(5.0, 48, 12, 1, true);
  beamGeo.rotateZ(-Math.PI / 2);
  beamGeo.translate(24, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe49e,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const lighthouseBeam = new THREE.Mesh(beamGeo, beamMat);
  lighthouseBeam.position.set(lhX, 27.3, lhZ);
  root.add(lighthouseBeam);
  circles.push({ x: lhX, z: lhZ, r: 5.5 });

  // ── 4. HISTORIC & TERMINAL BUILDINGS (Vecchia Dogana, Capitaneria, Stazione Marittima, Magazzini)
  // 4a. Vecchia Dogana (at Via Vecchia Dogana gate: x = 428, z = 158)
  addBox(root, 68, 12.2, 34, 428, 6.9, 158, ochreStuccoMat, true);
  addBox(root, 70, 1.1, 35.5, 428, 13.4, 158, terracottaMat);
  // Arched limestone gallery portico along north face (passable colonnade visual)
  for (let gx = -26; gx <= 26; gx += 6.5) {
    addBox(root, 1.1, 5.2, 1.2, 428 + gx, 3.4, 139.2, limestoneMat, true);
  }
  addBox(root, 68, 1.1, 3.0, 428, 6.4, 139.8, limestoneMat);
  pushRectOBB(428, 158, 68, 34);

  // 4b. Capitaneria di Porto & Guardia Costiera (along Banchina Colombo x = 368, z = 340)
  addBox(root, 24, 11.5, 44, 368, 6.6, 340, limestoneMat, true);
  addBox(root, 18, 5.0, 26, 368, 6.6, 340, glassMat);
  addBox(root, 25.5, 0.9, 45.5, 368, 12.7, 340, darkIronMat);
  pushRectOBB(368, 340, 24.5, 44.5);

  // 4c. Stazione Marittima (Passenger Cruise Terminal on Molo Crispi: x = 610, z = 335)
  addBox(root, 96, 10.5, 32, 610, 6.1, 335, limestoneMat, true);
  addBox(root, 84, 5.8, 32.8, 610, 6.1, 335, glassMat);
  addBox(root, 102, 1.4, 36, 610, 11.8, 335, darkIronMat);
  pushRectOBB(610, 335, 97, 33);

  // 4d. Magazzini Portuali & Doganali (Sporgente Centrale & Molo di Mezzogiorno)
  addBox(root, 74, 8.6, 26, 465, 5.2, 625, concreteMat, true);
  addBox(root, 76, 1.0, 27.5, 465, 9.9, 625, terracottaMat);
  pushRectOBB(465, 625, 75, 27);

  addBox(root, 62, 8.2, 24, 435, 5.0, 960, concreteMat, true);
  addBox(root, 64, 0.9, 25.5, 435, 9.4, 960, darkIronMat);
  pushRectOBB(435, 960, 63, 25);

  // ── 5. 6 MARITIME GANTRY CRANES (Molo Crispi & Sporgente Centrale) ──────────
  const craneSpecs: [number, number, number, THREE.Material][] = [
    [680, 425, Math.PI * 0.5, craneYellowMat],
    [760, 425, Math.PI * 0.5, craneRedMat],
    [620, 542, -Math.PI * 0.5, craneYellowMat],
    [710, 542, -Math.PI * 0.5, craneRedMat],
    [640, 718, Math.PI * 0.5, craneYellowMat],
    [735, 718, Math.PI * 0.5, craneRedMat],
  ];
  for (const [cx, cz, yaw, cMat] of craneSpecs) {
    const crane = new THREE.Group();
    crane.position.set(cx, 0.88, cz);
    crane.rotation.y = yaw;
    addBox(crane, 1.2, 17, 1.2, -4.4, 8.5, -4.6, cMat, true);
    addBox(crane, 1.2, 17, 1.2, 4.4, 8.5, -4.6, cMat, true);
    addBox(crane, 1.2, 17, 1.2, -4.4, 8.5, 4.6, cMat, true);
    addBox(crane, 1.2, 17, 1.2, 4.4, 8.5, 4.6, cMat, true);
    addBox(crane, 11.0, 1.4, 11.0, 0, 17.0, 0, cMat);
    addBox(crane, 6.4, 3.8, 5.6, -1.0, 19.6, 0, whiteTrimMat);
    addBox(crane, 1.1, 13.5, 1.1, -2.6, 23.5, -3.2, cMat);
    addBox(crane, 1.1, 13.5, 1.1, -2.6, 23.5, 3.2, cMat);
    addBox(crane, 36.0, 1.5, 2.2, 9.0, 18.4, 0, cMat);
    const stay = addBox(crane, 23.0, 0.38, 0.38, 7.5, 24.4, 0, darkIronMat);
    stay.rotation.z = -0.46;
    root.add(crane);
    pushRectOBB(cx, cz, 10.2, 10.2);
  }

  // ── 6. INSTANCED SHIPPING CONTAINERS (Sporgente Centrale & Molo Mezzogiorno)
  const contGeo = new THREE.BoxGeometry(6.2, 2.6, 2.5);
  const contMat = new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.32 });
  const palette = [
    new THREE.Color(0xc43b2f),
    new THREE.Color(0x205d96),
    new THREE.Color(0xd99b26),
    new THREE.Color(0x2d7a58),
    new THREE.Color(0xdcdde0),
  ];
  const contCount = 120;
  const contMesh = new THREE.InstancedMesh(contGeo, contMat, contCount);
  let ci = 0;
  const placeBlockContainers = (baseX: number, baseZ: number, rows: number, cols: number) => {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const layers = 1 + ((r + c) % 3);
        for (let lv = 0; lv < layers && ci < contCount; lv++) {
          pos.set(baseX + c * 9.5, 2.18 + lv * 2.62, baseZ + r * 6.5);
          quat.identity();
          scl.set(1, 1, 1);
          m4.compose(pos, quat, scl);
          contMesh.setMatrixAt(ci, m4);
          contMesh.setColorAt(ci, palette[(r * 5 + c * 3 + lv) % palette.length]);
          ci++;
        }
      }
    }
    pushRectOBB(
      baseX + (cols - 1) * 4.75,
      baseZ + (rows - 1) * 3.25,
      cols * 9.5,
      rows * 6.5,
    );
  };
  placeBlockContainers(555, 608, 4, 8);
  placeBlockContainers(525, 920, 3, 6);
  contMesh.count = ci;
  contMesh.instanceMatrix.needsUpdate = true;
  if (contMesh.instanceColor) contMesh.instanceColor.needsUpdate = true;
  root.add(contMesh);

  // ── 7. MOORED RO-PAX FERRIES & FEEDER CARGO SHIPS IN HARBOR BASINS ─────────
  const buildMooredShip = (sx: number, sz: number, yaw: number, length: number, beam: number, isFerry: boolean) => {
    const ship = new THREE.Group();
    ship.position.set(sx, -1.62, sz);
    ship.rotation.y = yaw;
    addBox(ship, length * 0.86, 6.2, beam, 0, 3.1, 0, hullNavyMat, true);
    // Tapered bow
    const bow = new THREE.Mesh(new THREE.ConeGeometry(beam * 0.56, length * 0.18, 4), hullNavyMat);
    bow.rotation.z = -Math.PI * 0.5;
    bow.rotation.x = Math.PI * 0.25;
    bow.scale.set(1, 1, 6.2 / Math.max(1, beam));
    bow.position.set(length * 0.49, 3.1, 0);
    ship.add(bow);
    if (isFerry) {
      addBox(ship, length * 0.68, 7.5, beam - 1.8, -length * 0.04, 9.8, 0, whiteTrimMat, true);
      addBox(ship, length * 0.58, 2.2, beam - 1.2, -length * 0.04, 9.5, 0, glassMat);
      addBox(ship, 7.0, 5.2, 5.4, -length * 0.28, 15.8, 0, craneRedMat);
    } else {
      addBox(ship, 16.0, 9.2, beam - 2.2, -length * 0.34, 10.6, 0, whiteTrimMat, true);
      addBox(ship, 4.5, 3.5, 4.0, -length * 0.38, 16.5, 0, craneYellowMat);
      // Deck cargo containers
      addBox(ship, length * 0.45, 5.2, beam - 3.6, length * 0.08, 8.6, 0, terracottaMat, true);
    }
    root.add(ship);
  };

  buildMooredShip(680, 486, 0.02, 138, 22, true);   // Molo Crispi South Ro-Pax Ferry
  buildMooredShip(685, 780, -0.02, 126, 20, false); // Sporgente Centrale South Cargo Vessel
  buildMooredShip(550, 816, 0.0, 104, 17, false);   // Molo Mezzogiorno North Feeder Ship

  return { group: root, lighthouseBeam };
}
