import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { STRUCTURE_BY_ID } from '../cataniaRegistry';
import { mountStandaloneStructure } from '../standaloneMount';
import { createStadioMaterials, type StadioMaterials } from './stadioMaterials';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

/**
 * Modular architectural and sports blocks for the Stadio Angelo Massimino
 * surrounding precinct in Quartiere Cibali, Catania.
 *
 * Each registered complex is built in its own isolated function and mounted
 * 1:1 via `mountStandaloneStructure` so any individual module can be refined
 * independently later without shifting streets or neighbors.
 */

interface CibaliModuleMaterials {
  stadio: StadioMaterials;
  stuccoWarm: THREE.MeshStandardMaterial;
  stuccoLight: THREE.MeshStandardMaterial;
  stuccoOchre: THREE.MeshStandardMaterial;
  civicStone: THREE.MeshStandardMaterial;
  policeBlueBand: THREE.MeshStandardMaterial;
  terracottaRoof: THREE.MeshStandardMaterial;
  flatRoofGrey: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
  courtyardPaving: THREE.MeshStandardMaterial;
  paradeAsphalt: THREE.MeshStandardMaterial;
  basketCourtMat: THREE.MeshStandardMaterial;
  futsalTurfMat: THREE.MeshStandardMaterial;
  palaVaultMat: THREE.MeshStandardMaterial;
  fenceSteelMat: THREE.MeshStandardMaterial;
}

function makeBasketCourtTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d5c8a';
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = '#c45a3a';
  ctx.fillRect(20, 24, 216, 464);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 24, 216, 464);
  ctx.beginPath();
  ctx.moveTo(20, 256);
  ctx.lineTo(236, 256);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 256, 36, 0, Math.PI * 2);
  ctx.stroke();

  // Keys & three-point arcs
  ctx.fillStyle = '#245282';
  ctx.fillRect(92, 24, 72, 92);
  ctx.strokeRect(92, 24, 72, 92);
  ctx.fillRect(92, 396, 72, 92);
  ctx.strokeRect(92, 396, 72, 92);

  ctx.beginPath();
  ctx.arc(128, 56, 86, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 456, 86, 1.12 * Math.PI, 1.88 * Math.PI);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeModuleMaterials(stadio: StadioMaterials): CibaliModuleMaterials {
  return {
    stadio,
    stuccoWarm: new THREE.MeshStandardMaterial({ color: 0xddd2be, roughness: 0.86 }),
    stuccoLight: new THREE.MeshStandardMaterial({ color: 0xe6e0d6, roughness: 0.84 }),
    stuccoOchre: new THREE.MeshStandardMaterial({ color: 0xd7b382, roughness: 0.86 }),
    civicStone: new THREE.MeshStandardMaterial({ color: 0xc2c6cc, roughness: 0.82 }),
    policeBlueBand: new THREE.MeshStandardMaterial({ color: 0x1a4f8b, roughness: 0.56 }),
    terracottaRoof: new THREE.MeshStandardMaterial({ color: 0xa64d36, roughness: 0.88 }),
    flatRoofGrey: new THREE.MeshStandardMaterial({ color: 0x6f757e, roughness: 0.88 }),
    windowGlass: new THREE.MeshStandardMaterial({
      color: 0x263f59,
      roughness: 0.25,
      metalness: 0.45,
    }),
    courtyardPaving: new THREE.MeshStandardMaterial({ color: 0xa8a39a, roughness: 0.9 }),
    paradeAsphalt: new THREE.MeshStandardMaterial({ color: 0x5c6068, roughness: 0.92 }),
    basketCourtMat: new THREE.MeshStandardMaterial({
      map: makeBasketCourtTexture(),
      roughness: 0.82,
    }),
    futsalTurfMat: new THREE.MeshStandardMaterial({ color: 0x248244, roughness: 0.86 }),
    palaVaultMat: new THREE.MeshStandardMaterial({
      color: 0xd6dce4,
      roughness: 0.58,
      metalness: 0.22,
    }),
    fenceSteelMat: new THREE.MeshStandardMaterial({
      color: 0x3f4752,
      roughness: 0.55,
      metalness: 0.5,
    }),
  };
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

/** Clean stepped institutional / residential massing wing with base plinth, window band & roof. */
function addModularBuildingWing(
  parent: THREE.Object3D,
  localBoxes: AABB[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  height: number,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  mats: CibaliModuleMaterials,
  opts?: { pitchedRoof?: boolean; accentBandMat?: THREE.Material; floors?: number },
): void {
  // Base limestone plinth
  addBox(parent, w, 0.8, d, cx, 0.4, cz, mats.civicStone, true, true);
  // Main structural shell
  addBox(parent, w - 0.25, height - 0.8, d - 0.25, cx, 0.8 + (height - 0.8) * 0.5, cz, wallMat);

  // Subtle horizontal cornice & window rhythm bands (lightweight modular massing)
  const floors = opts?.floors ?? Math.max(2, Math.round(height / 3.4));
  for (let f = 1; f < floors; f++) {
    const wy = 0.8 + (f * (height - 1.2)) / floors;
    addBox(parent, w + 0.08, 0.72, d + 0.08, cx, wy, cz, mats.windowGlass, false, false);
  }
  if (opts?.accentBandMat) {
    addBox(parent, w + 0.14, 0.55, d + 0.14, cx, height - 0.5, cz, opts.accentBandMat, false, false);
  }

  // Roof cap
  if (opts?.pitchedRoof) {
    addBox(parent, w + 0.45, 0.45, d + 0.45, cx, height + 0.22, cz, mats.civicStone, true, true);
    const hipW = Math.max(2, w - 1.6);
    const hipD = Math.max(2, d - 1.6);
    addBox(parent, hipW, 1.35, hipD, cx, height + 1.05, cz, roofMat, true, true);
  } else {
    addBox(parent, w + 0.3, 0.4, d + 0.3, cx, height + 0.2, cz, roofMat, true, true);
  }

  localBoxes.push({
    minX: cx - w * 0.5,
    maxX: cx + w * 0.5,
    minZ: cz - d * 0.5,
    maxZ: cz + d * 0.5,
  });
}

function addPitchFenceAndGoals(
  parent: THREE.Object3D,
  w: number,
  d: number,
  mats: CibaliModuleMaterials,
  cx = 0,
  cz = 0,
  withGoals = true,
): void {
  const postH = 2.6;
  const hw = w * 0.5;
  const hd = d * 0.5;
  // Low perimeter concrete curb + top rail on 4 sides (visual boundary)
  addBox(parent, w + 0.4, 0.35, 0.22, cx, 0.18, cz - hd, mats.stadio.concreteDark, false, true);
  addBox(parent, w + 0.4, 0.35, 0.22, cx, 0.18, cz + hd, mats.stadio.concreteDark, false, true);
  addBox(parent, 0.22, 0.35, d, cx - hw, 0.18, cz, mats.stadio.concreteDark, false, true);
  addBox(parent, 0.22, 0.35, d, cx + hw, 0.18, cz, mats.stadio.concreteDark, false, true);

  addBox(parent, w, 0.1, 0.1, cx, postH, cz - hd, mats.fenceSteelMat, false, false);
  addBox(parent, w, 0.1, 0.1, cx, postH, cz + hd, mats.fenceSteelMat, false, false);
  addBox(parent, 0.1, 0.1, d, cx - hw, postH, cz, mats.fenceSteelMat, false, false);
  addBox(parent, 0.1, 0.1, d, cx + hw, postH, cz, mats.fenceSteelMat, false, false);

  const cornerPts: [number, number][] = [
    [cx - hw, cz - hd],
    [cx + hw, cz - hd],
    [cx - hw, cz + hd],
    [cx + hw, cz + hd],
    [cx, cz - hd],
    [cx, cz + hd],
    [cx - hw, cz],
    [cx + hw, cz],
  ];
  for (const [px, pz] of cornerPts) {
    addBox(parent, 0.18, postH, 0.18, px, postH * 0.5, pz, mats.fenceSteelMat, false, false);
  }

  if (withGoals) {
    const goalW = Math.min(6.4, w * 0.24);
    const goalH = 2.35;
    for (const side of [-1, 1]) {
      const gz = cz + side * (hd - 2.6);
      addBox(parent, 0.12, goalH, 0.12, cx - goalW * 0.5, goalH * 0.5, gz, mats.stadio.goalPostWhite);
      addBox(parent, 0.12, goalH, 0.12, cx + goalW * 0.5, goalH * 0.5, gz, mats.stadio.goalPostWhite);
      addBox(parent, goalW + 0.12, 0.12, 0.12, cx, goalH, gz, mats.stadio.goalPostWhite);
    }
  }
}

function addModularTree(
  parent: THREE.Object3D,
  x: number,
  z: number,
  scale: number,
  mats: CibaliModuleMaterials,
  spec?: { readonly x: number; readonly z: number; readonly yaw: number },
  family: 'pine' | 'broadleaf' = 'broadleaf',
): void {
  const collector = getActiveCityNatureCollector();
  if (collector && spec) {
    const cos = Math.cos(spec.yaw);
    const sin = Math.sin(spec.yaw);
    const wx = spec.x + x * cos + z * sin;
    const wz = spec.z - x * sin + z * cos;
    const desiredH = (family === 'pine' ? 9.2 : 7.4) * scale;
    collector.addTreeByHeight(family, wx, 0.1, wz, desiredH, (wx * 0.13 + wz * 0.17) % (Math.PI * 2), Math.round(wx + wz));
    return;
  }
  addBox(parent, 0.45 * scale, 2.8 * scale, 0.45 * scale, x, 1.4 * scale, z, mats.stadio.treeTrunk);
  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(2.3 * scale, 7, 6),
    mats.stadio.foliageGreen,
  );
  crown.position.set(x, 3.6 * scale, z);
  crown.castShadow = true;
  crown.receiveShadow = true;
  parent.add(crown);
}

/** 1. Piazza Vincenzo Spedini forecourt plaza (passable, road-safe ground slab + trees) */
function buildPiazzaSpediniModule(
  root: THREE.Group,
  mats: CibaliModuleMaterials,
): void {
  const spec = STRUCTURE_BY_ID.piazza_spedini_forecourt;
  const g = new THREE.Group();
  g.name = 'mod_piazza_spedini';

  // Build exact 2D polygon slab extruded cleanly at sidewalk grade (0.20 m)
  const poly = spec.worldPolygon ?? [];
  if (poly.length >= 3) {
    const shape = new THREE.Shape();
    shape.moveTo(poly[0][0] - spec.x, -(poly[0][1] - spec.z));
    for (let i = 1; i < poly.length; i++) {
      shape.lineTo(poly[i][0] - spec.x, -(poly[i][1] - spec.z));
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const slab = new THREE.Mesh(geo, mats.stadio.piazzaStone);
    slab.position.set(spec.x, 0.0, spec.z);
    slab.receiveShadow = true;
    g.add(slab);
  }

  // Ornamental Sicilian pines & bollards strictly inside plaza perimeter (never on carriageway)
  const specObj = spec;
  const inner = new THREE.Group();
  for (const lz of [-36, -12, 12, 36]) {
    addModularTree(inner, -15.0, lz, 1.05, mats, specObj, 'pine');
    addBox(inner, 0.5, 0.9, 0.5, 16.0, 0.65, lz, mats.stadio.concrete1937, false, true);
  }
  mountStandaloneStructure(g, inner, specObj, { yBase: 0 });
  root.add(g);
}

/** 2. PalaSpedini ("Prof. Luciano Abramo") arena + outdoor basketball court + Chiosco Catanese */
function buildPalaSpediniModule(
  root: THREE.Group,
  colliders: AABB[],
  mats: CibaliModuleMaterials,
): void {
  const spec = STRUCTURE_BY_ID.palaspedini_complesso;
  const g = new THREE.Group();
  g.name = 'mod_palaspedini';
  const inner = new THREE.Group();
  const localBoxes: AABB[] = [];

  // Complex pad
  addBox(inner, 44.5, 0.24, 84.5, 0, 0.12, 0, mats.courtyardPaving, false, true);

  // PalaSpedini Indoor Arena Hall (OSM way 600391936: local x ∈ [-21.2..22.0], z ∈ [-35.7..9.8])
  const hallCx = 0.4;
  const hallCz = -13.0;
  const hallW = 42.6;
  const hallD = 44.6;
  addBox(inner, hallW, 8.8, hallD, hallCx, 4.6, hallCz, mats.stuccoLight);
  addBox(inner, hallW + 0.8, 0.9, hallD + 0.8, hallCx, 9.4, hallCz, mats.stadio.steelDark);
  // Vaulted ribbed arena roof matching Google Maps shell
  const vaultGeo = new THREE.CylinderGeometry(hallW * 0.47, hallW * 0.47, hallD - 2.0, 14, 1, false, 0, Math.PI);
  vaultGeo.rotateZ(Math.PI / 2);
  vaultGeo.rotateY(Math.PI / 2);
  const vault = new THREE.Mesh(vaultGeo, mats.palaVaultMat);
  vault.scale.set(1, 0.28, 1);
  vault.position.set(hallCx, 9.6, hallCz);
  vault.castShadow = true;
  vault.receiveShadow = true;
  inner.add(vault);
  // Rossazzurri athletic stripe along Piazza Spedini west facade
  addBox(inner, 0.25, 1.4, hallD * 0.86, hallCx - hallW * 0.5 - 0.1, 7.6, hallCz, mats.stadio.rossazzurriRed, false, false);
  addBox(inner, 0.25, 1.4, hallD * 0.86, hallCx - hallW * 0.5 - 0.1, 6.2, hallCz, mats.stadio.rossazzurriBlue, false, false);
  localBoxes.push({
    minX: hallCx - hallW * 0.5,
    maxX: hallCx + hallW * 0.5,
    minZ: hallCz - hallD * 0.5,
    maxZ: hallCz + hallD * 0.5,
  });

  // Chiosco Catanese (OSM 696172101: local x=-17.3, z=15.0, w=3.0, d=4.2)
  addBox(inner, 3.2, 3.1, 4.2, -17.3, 1.75, 15.0, mats.stadio.concrete1937);
  addBox(inner, 3.8, 0.35, 4.8, -17.3, 3.45, 15.0, mats.policeBlueBand);
  localBoxes.push({ minX: -18.9, maxX: -15.7, minZ: 12.9, maxZ: 17.1 });

  // Outdoor Basketball Court (OSM 1451827170: local x ∈ [-6.2..13.5], z ∈ [12.0..41.8])
  const bcX = 3.6;
  const bcZ = 27.0;
  const bcW = 19.2;
  const bcD = 29.2;
  addBox(inner, bcW, 0.16, bcD, bcX, 0.28, bcZ, mats.basketCourtMat, false, true);
  // Backboards & hoops at both ends
  for (const side of [-1, 1]) {
    const hz = bcZ + side * (bcD * 0.5 - 1.4);
    addBox(inner, 0.18, 3.2, 0.18, bcX, 1.8, hz + side * 0.8, mats.fenceSteelMat);
    addBox(inner, 1.8, 1.1, 0.12, bcX, 3.2, hz, mats.stadio.roofWhite);
  }
  addPitchFenceAndGoals(inner, bcW + 0.6, bcD + 0.6, mats, bcX, bcZ, false);

  mountStandaloneStructure(g, inner, spec, {
    yBase: 0,
    localBoxes,
    worldColliders: colliders,
  });
  root.add(g);
}

/** 3. Campo Sportivo Cibalino + East/West stepped grandstands + locker pavilion */
function buildCampoCibalinoModule(
  root: THREE.Group,
  colliders: AABB[],
  mats: CibaliModuleMaterials,
): void {
  const spec = STRUCTURE_BY_ID.campo_cibalino;
  const g = new THREE.Group();
  g.name = 'mod_campo_cibalino';
  const inner = new THREE.Group();
  const localBoxes: AABB[] = [];

  // Complex concrete concourse apron
  addBox(inner, 80.5, 0.22, 86.5, 0, 0.11, 0, mats.courtyardPaving, false, true);

  // Main Campo Cibalino training turf pitch (OSM 1451827175: ~56m x 84m)
  const pitchMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(84.0, 56.0),
    mats.stadio.cibalinoPitchMat,
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.rotation.z = Math.PI / 2;
  pitchMesh.position.set(-0.4, 0.28, 0.0);
  pitchMesh.receiveShadow = true;
  inner.add(pitchMesh);
  addPitchFenceAndGoals(inner, 56.8, 84.6, mats, -0.4, 0.0, true);

  // West Grandstand (OSM 1451827173: x ∈ [-40..-31.5], z ∈ [-24..25.8])
  const buildStand = (sx: number, sw: number, sz: number, sd: number, faceDir: number) => {
    addBox(inner, sw, 1.2, sd, sx, 0.6, sz, mats.stadio.concreteDark);
    const steps = 6;
    for (let s = 0; s < steps; s++) {
      const stepW = sw * ((steps - s) / steps);
      const stepX = sx - faceDir * (sw - stepW) * 0.5;
      addBox(inner, stepW, 0.72, sd - 0.6, stepX, 1.2 + s * 0.72, sz, mats.stadio.concrete1937);
    }
    // Lightweight cantilevered grandstand canopy
    addBox(inner, sw + 1.2, 0.36, sd + 0.6, sx, 6.4, sz, mats.stadio.roofWhite);
    localBoxes.push({
      minX: sx - sw * 0.5,
      maxX: sx + sw * 0.5,
      minZ: sz - sd * 0.5,
      maxZ: sz + sd * 0.5,
    });
  };

  buildStand(-35.6, 8.6, 0.6, 48.0, 1);
  buildStand(34.2, 9.2, 1.2, 58.0, -1);

  // SW Locker Room Pavilion (OSM 1451827176: x=-35.8, z=35.0, 9.2m x 14.0m)
  addModularBuildingWing(inner, localBoxes, -35.8, 35.0, 9.0, 13.8, 4.2, mats.stuccoLight, mats.flatRoofGrey, mats, {
    floors: 1,
  });

  // 4 perimeter light masts
  for (const [lx, lz] of [
    [-30.0, -38.0],
    [29.0, -38.0],
    [-30.0, 38.0],
    [29.0, 38.0],
  ]) {
    addBox(inner, 0.45, 16.0, 0.45, lx, 8.0, lz, mats.stadio.steelDark);
    addBox(inner, 2.2, 0.9, 0.5, lx, 16.2, lz, mats.stadio.floodlightLed, false, false);
  }

  mountStandaloneStructure(g, inner, spec, {
    yBase: 0,
    localBoxes,
    worldColliders: colliders,
  });
  root.add(g);
}

/** 4. Cibalino South School Wing (OSM 1451827171: U-shaped courtyard wing on Via Ferrante Aporti) */
function buildCibalinoSouthWingModule(
  root: THREE.Group,
  colliders: AABB[],
  mats: CibaliModuleMaterials,
): void {
  const spec = STRUCTURE_BY_ID.cibalino_south_wing;
  const g = new THREE.Group();
  g.name = 'mod_cibalino_south_wing';
  const inner = new THREE.Group();
  const localBoxes: AABB[] = [];

  addBox(inner, 33.5, 0.22, 27.5, 0, 0.11, 0, mats.courtyardPaving, false, true);
  // Courtyard square building with terracotta roof (visible east of Campo Cibalino)
  addModularBuildingWing(inner, localBoxes, 0, -9.5, 32.0, 8.2, 11.2, mats.stuccoWarm, mats.terracottaRoof, mats, {
    pitchedRoof: true,
    floors: 3,
  });
  addModularBuildingWing(inner, localBoxes, 0, 9.5, 32.0, 8.2, 11.2, mats.stuccoWarm, mats.terracottaRoof, mats, {
    pitchedRoof: true,
    floors: 3,
  });
  addModularBuildingWing(inner, localBoxes, -12.0, 0, 8.0, 11.2, 11.2, mats.stuccoWarm, mats.terracottaRoof, mats, {
    pitchedRoof: true,
    floors: 3,
  });
  addModularBuildingWing(inner, localBoxes, 12.0, 0, 8.0, 11.2, 11.2, mats.stuccoWarm, mats.terracottaRoof, mats, {
    pitchedRoof: true,
    floors: 3,
  });

  mountStandaloneStructure(g, inner, spec, {
    yBase: 0,
    localBoxes,
    worldColliders: colliders,
  });
  root.add(g);
}

/** 5 & 6. Campi NW (Soccer & Futsal training fields off Via Cristaldi / Via Cantone) */
function buildCampiNWModules(
  root: THREE.Group,
  colliders: AABB[],
  mats: CibaliModuleMaterials,
): void {
  const g = new THREE.Group();
  g.name = 'mod_campi_nw';

  // Soccer field 26x51
  const soccerSpec = STRUCTURE_BY_ID.campi_nw_soccer;
  const sInner = new THREE.Group();
  const sBoxes: AABB[] = [];
  addBox(sInner, 25.8, 0.2, 50.8, 0, 0.1, 0, mats.courtyardPaving, false, true);
  const sPitch = new THREE.Mesh(
    new THREE.PlaneGeometry(48.0, 24.4),
    mats.stadio.cibalinoPitchMat,
  );
  sPitch.rotation.x = -Math.PI / 2;
  sPitch.rotation.z = Math.PI / 2;
  sPitch.position.set(0, 0.26, 0);
  sPitch.receiveShadow = true;
  sInner.add(sPitch);
  addPitchFenceAndGoals(sInner, 24.8, 49.0, mats, 0, 0, true);
  // Small north changing pavilion inside apron
  addModularBuildingWing(sInner, sBoxes, 0, -23.4, 14.0, 3.6, 3.2, mats.stuccoLight, mats.flatRoofGrey, mats, {
    floors: 1,
  });
  mountStandaloneStructure(g, sInner, soccerSpec, {
    yBase: 0,
    localBoxes: sBoxes,
    worldColliders: colliders,
  });

  // Futsal field 22x42
  const futsalSpec = STRUCTURE_BY_ID.campi_nw_futsal;
  const fInner = new THREE.Group();
  addBox(fInner, 21.8, 0.2, 41.8, 0, 0.1, 0, mats.courtyardPaving, false, true);
  addBox(fInner, 20.6, 0.14, 40.4, 0, 0.24, 0, mats.futsalTurfMat, false, true);
  addPitchFenceAndGoals(fInner, 21.0, 40.8, mats, 0, 0, true);
  mountStandaloneStructure(g, fInner, futsalSpec, {
    yBase: 0,
  });

  root.add(g);
}

/** 7-9. Comando Polizia Municipale + Scuole Corridoni & De Roberto (SW of Piazza Spedini) */
function buildPoliziaScuoleModules(
  root: THREE.Group,
  colliders: AABB[],
  mats: CibaliModuleMaterials,
): void {
  const g = new THREE.Group();
  g.name = 'mod_polizia_spedini';

  // Polizia Municipale (66 x 26.4)
  {
    const spec = STRUCTURE_BY_ID.polizia_municipale;
    const inner = new THREE.Group();
    const localBoxes: AABB[] = [];
    addBox(inner, 65.5, 0.22, 26.0, 0, 0.11, 0, mats.courtyardPaving, false, true);
    addModularBuildingWing(
      inner,
      localBoxes,
      0,
      -1.0,
      63.0,
      20.0,
      14.2,
      mats.civicStone,
      mats.flatRoofGrey,
      mats,
      { floors: 4, accentBandMat: mats.policeBlueBand },
    );
    mountStandaloneStructure(g, inner, spec, {
      yBase: 0,
      localBoxes,
      worldColliders: colliders,
    });
  }

  // Scuola Filippo Corridoni (33 x 16)
  {
    const spec = STRUCTURE_BY_ID.scuola_corridoni;
    const inner = new THREE.Group();
    const localBoxes: AABB[] = [];
    addModularBuildingWing(
      inner,
      localBoxes,
      0,
      0,
      32.0,
      15.0,
      12.4,
      mats.stuccoWarm,
      mats.terracottaRoof,
      mats,
      { pitchedRoof: true, floors: 3 },
    );
    mountStandaloneStructure(g, inner, spec, {
      yBase: 0,
      localBoxes,
      worldColliders: colliders,
    });
  }

  // Scuola Federico De Roberto (18.4 x 56)
  {
    const spec = STRUCTURE_BY_ID.scuola_de_roberto;
    const inner = new THREE.Group();
    const localBoxes: AABB[] = [];
    addModularBuildingWing(
      inner,
      localBoxes,
      0,
      0,
      17.4,
      54.5,
      13.6,
      mats.stuccoOchre,
      mats.terracottaRoof,
      mats,
      { pitchedRoof: true, floors: 3 },
    );
    mountStandaloneStructure(g, inner, spec, {
      yBase: 0,
      localBoxes,
      worldColliders: colliders,
    });
  }

  root.add(g);
}

/** 10. Isolato Via Maratona (66.4 x 95.6 hollow-courtyard Catania block south of Polizia) */
function buildIsolatoMaratonaModule(
  root: THREE.Group,
  colliders: AABB[],
  mats: CibaliModuleMaterials,
): void {
  const spec = STRUCTURE_BY_ID.isolato_maratona;
  const g = new THREE.Group();
  g.name = 'mod_isolato_maratona';
  const inner = new THREE.Group();
  const localBoxes: AABB[] = [];

  addBox(inner, 65.8, 0.22, 95.0, 0, 0.11, 0, mats.paradeAsphalt, false, true);
  // 4 perimeter wings framing the central parking courtyard (matching Google Maps aerial)
  addModularBuildingWing(inner, localBoxes, 0, -40.0, 64.8, 15.0, 18.5, mats.stuccoLight, mats.flatRoofGrey, mats, {
    floors: 5,
  });
  addModularBuildingWing(inner, localBoxes, 0, 40.0, 64.8, 15.0, 18.5, mats.stuccoWarm, mats.flatRoofGrey, mats, {
    floors: 5,
  });
  addModularBuildingWing(inner, localBoxes, -24.8, 0, 15.2, 65.0, 18.5, mats.stuccoLight, mats.flatRoofGrey, mats, {
    floors: 5,
  });
  addModularBuildingWing(inner, localBoxes, 24.8, 0, 15.2, 65.0, 18.5, mats.stuccoWarm, mats.flatRoofGrey, mats, {
    floors: 5,
  });

  mountStandaloneStructure(g, inner, spec, {
    yBase: 0,
    localBoxes,
    worldColliders: colliders,
  });
  root.add(g);
}

/** 11. Liceo Scientifico "Principe Umberto di Savoia" (54 x 80.4) */
function buildLiceoPrincipeUmbertoModule(
  root: THREE.Group,
  colliders: AABB[],
  mats: CibaliModuleMaterials,
): void {
  const spec = STRUCTURE_BY_ID.liceo_principe_umberto;
  const g = new THREE.Group();
  g.name = 'mod_liceo_umberto';
  const inner = new THREE.Group();
  const localBoxes: AABB[] = [];

  addBox(inner, 53.6, 0.22, 80.0, 0, 0.11, 0, mats.courtyardPaving, false, true);
  // Main L/C academic facade facing Via Pietro Verri / Via Chisari (local -X & -Z)
  addModularBuildingWing(inner, localBoxes, -16.5, -3.0, 19.0, 71.0, 16.4, mats.stuccoWarm, mats.terracottaRoof, mats, {
    pitchedRoof: true,
    floors: 4,
  });
  addModularBuildingWing(inner, localBoxes, 6.0, -29.5, 29.0, 19.0, 16.4, mats.stuccoWarm, mats.terracottaRoof, mats, {
    pitchedRoof: true,
    floors: 4,
  });
  addModularBuildingWing(inner, localBoxes, 3.5, 0.0, 21.0, 17.5, 14.2, mats.stuccoLight, mats.terracottaRoof, mats, {
    pitchedRoof: true,
    floors: 4,
  });

  // Rear school basketball/volleyball court (OSM 91392028: local x ∈ [13..26.5], z ∈ [15..39.5])
  addBox(inner, 13.4, 0.14, 24.2, 19.6, 0.24, 27.4, mats.basketCourtMat, false, true);

  mountStandaloneStructure(g, inner, spec, {
    yBase: 0,
    localBoxes,
    worldColliders: colliders,
  });
  root.add(g);
}

/** 12 & 13. Via Chisari Nord + Via Chisari Terrace (Largo Filippo Raciti) */
function buildViaChisariModules(
  root: THREE.Group,
  colliders: AABB[],
  mats: CibaliModuleMaterials,
): void {
  const g = new THREE.Group();
  g.name = 'mod_via_chisari';

  // Via Chisari Nord (79.6 x 55): stepped twin civic/medical wings (OSM 91391933 + 91391959)
  {
    const spec = STRUCTURE_BY_ID.via_chisari_nord;
    const inner = new THREE.Group();
    const localBoxes: AABB[] = [];
    addBox(inner, 78.5, 0.22, 54.0, 0, 0.11, 0, mats.courtyardPaving, false, true);
    addModularBuildingWing(inner, localBoxes, -8.0, -13.0, 56.0, 23.0, 17.2, mats.stuccoLight, mats.flatRoofGrey, mats, {
      floors: 5,
    });
    addModularBuildingWing(inner, localBoxes, 11.0, 11.5, 52.0, 24.0, 15.4, mats.civicStone, mats.flatRoofGrey, mats, {
      floors: 4,
    });
    mountStandaloneStructure(g, inner, spec, {
      yBase: 0,
      localBoxes,
      worldColliders: colliders,
    });
  }

  // Via Chisari Terrace facing Largo Raciti (80 x 27): 3 terraced apartment pavilions
  {
    const spec = STRUCTURE_BY_ID.via_chisari_terrace;
    const inner = new THREE.Group();
    const localBoxes: AABB[] = [];
    addBox(inner, 79.0, 0.22, 26.2, 0, 0.11, 0, mats.courtyardPaving, false, true);
    addModularBuildingWing(inner, localBoxes, -28.0, 0, 21.0, 22.0, 16.5, mats.stuccoWarm, mats.flatRoofGrey, mats, {
      floors: 5,
    });
    addModularBuildingWing(inner, localBoxes, -2.5, 0, 19.5, 22.0, 18.0, mats.stuccoLight, mats.flatRoofGrey, mats, {
      floors: 5,
    });
    addModularBuildingWing(inner, localBoxes, 22.5, 0, 23.0, 22.0, 16.5, mats.stuccoOchre, mats.flatRoofGrey, mats, {
      floors: 5,
    });
    mountStandaloneStructure(g, inner, spec, {
      yBase: 0,
      localBoxes,
      worldColliders: colliders,
    });
  }

  root.add(g);
}

/** 14. Scuola Superiore di Catania · Villa San Saverio (88 x 58.4 on Via Valdisavoia) */
function buildScuolaSuperioreModule(
  root: THREE.Group,
  colliders: AABB[],
  mats: CibaliModuleMaterials,
): void {
  const spec = STRUCTURE_BY_ID.scuola_superiore_catania;
  const g = new THREE.Group();
  g.name = 'mod_scuola_superiore';
  const inner = new THREE.Group();
  const localBoxes: AABB[] = [];

  addBox(inner, 87.2, 0.22, 57.6, 0, 0.11, 0, mats.courtyardPaving, false, true);
  // Central lush courtyard garden lawn
  addBox(inner, 46.0, 0.1, 28.0, 0, 0.26, 8.0, mats.stadio.infieldTurfMat, false, true);

  // U-shaped terracotta-roofed academic complex facing south garden
  addModularBuildingWing(inner, localBoxes, 0, -17.0, 74.0, 18.0, 13.8, mats.stuccoOchre, mats.terracottaRoof, mats, {
    pitchedRoof: true,
    floors: 3,
  });
  addModularBuildingWing(inner, localBoxes, -33.0, 4.0, 18.0, 42.0, 12.6, mats.stuccoOchre, mats.terracottaRoof, mats, {
    pitchedRoof: true,
    floors: 3,
  });
  addModularBuildingWing(inner, localBoxes, 33.0, 4.0, 18.0, 42.0, 12.6, mats.stuccoOchre, mats.terracottaRoof, mats, {
    pitchedRoof: true,
    floors: 3,
  });
  for (const [tx, tz] of [
    [-12, 6],
    [12, 6],
    [0, 16],
  ]) {
    addModularTree(inner, tx, tz, 1.0, mats, spec, 'broadleaf');
  }

  mountStandaloneStructure(g, inner, spec, {
    yBase: 0,
    localBoxes,
    worldColliders: colliders,
  });
  root.add(g);
}

/** 15. Caserma "Erminio Sommaruga" · 62° Reggimento Fanteria "Sicilia" (219 x 232.6) */
function buildCasermaReggimentoModule(
  root: THREE.Group,
  colliders: AABB[],
  mats: CibaliModuleMaterials,
): void {
  const spec = STRUCTURE_BY_ID.caserma_62_reggimento;
  const g = new THREE.Group();
  g.name = 'mod_caserma_62_reggimento';
  const inner = new THREE.Group();
  const localBoxes: AABB[] = [];

  // Vast compound ground slab + paved Piazza d'Armi parade ground
  addBox(inner, 217.5, 0.22, 231.0, 0, 0.11, 0, mats.courtyardPaving, false, true);
  addBox(inner, 82.0, 0.08, 66.0, -72.0, 0.24, -76.0, mats.paradeAsphalt, false, true);

  // 4 signature terracotta-roofed barracks wings matching Google Maps aerial (2 U-blocks SW + twin blocks SE)
  const addUBlock = (cx: number, cz: number, openSignZ: number) => {
    addModularBuildingWing(inner, localBoxes, cx, cz - openSignZ * 20.0, 62.0, 16.0, 13.5, mats.stuccoWarm, mats.terracottaRoof, mats, {
      pitchedRoof: true,
      floors: 3,
    });
    addModularBuildingWing(inner, localBoxes, cx - 23.0, cz + openSignZ * 6.0, 16.0, 42.0, 13.5, mats.stuccoWarm, mats.terracottaRoof, mats, {
      pitchedRoof: true,
      floors: 3,
    });
    addModularBuildingWing(inner, localBoxes, cx + 23.0, cz + openSignZ * 6.0, 16.0, 42.0, 13.5, mats.stuccoWarm, mats.terracottaRoof, mats, {
      pitchedRoof: true,
      floors: 3,
    });
  };
  addUBlock(-75.5, -36.5, 1); // 91435479
  addUBlock(-75.5, 42.0, -1); // 91435533

  // Twin SE barracks wings (91435514 & 91435539)
  addModularBuildingWing(inner, localBoxes, 75.5, -33.0, 62.0, 56.0, 13.8, mats.stuccoWarm, mats.terracottaRoof, mats, {
    pitchedRoof: true,
    floors: 3,
  });
  addModularBuildingWing(inner, localBoxes, 75.5, 41.5, 62.0, 56.0, 13.8, mats.stuccoWarm, mats.terracottaRoof, mats, {
    pitchedRoof: true,
    floors: 3,
  });

  // Central administrative pavilions (91240585, 91240561, 91240549, 91240553)
  addModularBuildingWing(inner, localBoxes, -23.0, -33.0, 12.5, 50.0, 9.8, mats.stuccoLight, mats.flatRoofGrey, mats, {
    floors: 3,
  });
  addModularBuildingWing(inner, localBoxes, 0.0, -38.5, 13.5, 40.0, 9.8, mats.stuccoLight, mats.flatRoofGrey, mats, {
    floors: 3,
  });
  addModularBuildingWing(inner, localBoxes, 23.5, -32.5, 13.0, 50.0, 9.8, mats.stuccoLight, mats.flatRoofGrey, mats, {
    floors: 3,
  });
  addModularBuildingWing(inner, localBoxes, 0.0, -10.5, 19.5, 14.0, 8.2, mats.civicStone, mats.flatRoofGrey, mats, {
    floors: 2,
  });

  // West headquarters wing (91240562) & East depot block (91240582)
  addModularBuildingWing(inner, localBoxes, 0.0, 108.0, 66.0, 15.0, 12.8, mats.stuccoOchre, mats.terracottaRoof, mats, {
    pitchedRoof: true,
    floors: 3,
  });
  addModularBuildingWing(inner, localBoxes, 2.0, -90.5, 50.0, 46.0, 10.6, mats.stuccoLight, mats.flatRoofGrey, mats, {
    floors: 3,
  });

  // Regimental athletics / soccer training pitch (OSM 290564307: [-90.8..-44.3, 87.7..110.8])
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(45.0, 22.0),
    mats.stadio.cibalinoPitchMat,
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.set(-67.5, 0.27, 99.0);
  pitch.receiveShadow = true;
  inner.add(pitch);

  // Perimeter security wall with open vehicle gate along South / Largo Taormina edge
  const wallH = 2.8;
  addBox(inner, 217.5, wallH, 0.6, 0, wallH * 0.5, -115.6, mats.stuccoWarm);
  localBoxes.push({ minX: -108.75, maxX: 108.75, minZ: -115.9, maxZ: -115.3 });
  addBox(inner, 0.6, wallH, 231.0, -108.8, wallH * 0.5, 0, mats.stuccoWarm);
  localBoxes.push({ minX: -109.1, maxX: -108.5, minZ: -115.5, maxZ: 115.5 });
  addBox(inner, 0.6, wallH, 231.0, 108.8, wallH * 0.5, 0, mats.stuccoWarm);
  localBoxes.push({ minX: 108.5, maxX: 109.1, minZ: -115.5, maxZ: 115.5 });
  // South wall split for wide main entrance gate at lx ∈ [-10..+10]
  addBox(inner, 98.0, wallH, 0.6, -59.5, wallH * 0.5, 115.6, mats.stuccoWarm);
  localBoxes.push({ minX: -108.5, maxX: -10.5, minZ: 115.3, maxZ: 115.9 });
  addBox(inner, 98.0, wallH, 0.6, 59.5, wallH * 0.5, 115.6, mats.stuccoWarm);
  localBoxes.push({ minX: 10.5, maxX: 108.5, minZ: 115.3, maxZ: 115.9 });

  mountStandaloneStructure(g, inner, spec, {
    yBase: 0,
    localBoxes,
    worldColliders: colliders,
  });
  root.add(g);
}

/**
 * Builds all 15 registered surrounding Stadio/Cibali modular complexes into
 * independently organized child groups.
 */
export function buildCibaliDistrictModules(
  colliders: AABB[],
  _circles: CircleCollider[],
  isSoftwareGl: boolean,
): THREE.Group {
  void isSoftwareGl;
  const root = new THREE.Group();
  root.name = 'cibali-district-modules';

  const stadioMats = createStadioMaterials();
  const mats = makeModuleMaterials(stadioMats);

  buildPiazzaSpediniModule(root, mats);
  buildPalaSpediniModule(root, colliders, mats);
  buildCampoCibalinoModule(root, colliders, mats);
  buildCibalinoSouthWingModule(root, colliders, mats);
  buildCampiNWModules(root, colliders, mats);
  buildPoliziaScuoleModules(root, colliders, mats);
  buildIsolatoMaratonaModule(root, colliders, mats);
  buildLiceoPrincipeUmbertoModule(root, colliders, mats);
  buildViaChisariModules(root, colliders, mats);
  buildScuolaSuperioreModule(root, colliders, mats);
  buildCasermaReggimentoModule(root, colliders, mats);

  return root;
}

export {
  cibaliDistrictGroundHeight,
  cibaliDistrictLocationName,
} from './stadioLayout';
