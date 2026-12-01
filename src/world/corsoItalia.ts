import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AABB, CircleCollider } from './City';
import { PAVE_Y } from './duomoEtneaLayout';
import { mulberry32 } from '../utils';
import { applyFoliageWindShader } from '../graphics/FoliageWind';
import {
  makeAsphaltNormalMap,
  makeAsphaltRoughnessMap,
  makeAsphaltTexture,
  makeCrosswalkTexture,
  makeFacadeEmissiveMap,
  makeFacadeNormalMap,
  makeFacadeRoughnessMap,
  makeFacadeTexture,
  makeFoliageAlphaTexture,
  makeGrassTexture,
  makeLavaStoneNormalMap,
  makeLavaStoneRoughnessMap,
  makeLavaStoneTexture,
  makePalmBarkBumpMap,
  makePalmBarkTexture,
  makePalmFrondTexture,
  makePlazaNormalMap,
  makePlazaRoughnessMap,
  makePlazaTexture,
  makeRoofNormalMap,
  makeRoofRoughnessMap,
  makeRoofTexture,
  makeSidewalkNormalMap,
  makeSidewalkRoughnessMap,
  makeSidewalkTexture,
} from './Textures';
import {
  CORSO_ANGLE_RAD,
  CORSO_BUILDINGS,
  CORSO_CROSS_STREETS,
  CORSO_METRICS,
  CORSO_PLAZAS,
  CORSO_ROAD_SPANS,
  CORSO_TREES,
  TRENTO_GARDEN,
  corsoCrossSectionAt,
  corsoPoint,
  corsoRoadHalfWidthAt,
  hasControvialiAt,
  orientedBuildingSubAABBs,
  type CorsoBuildingPlacement,
} from './corsoItaliaLayout';

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();

/** Shared unit box geometry to avoid allocating hundreds of unique BoxGeometry buffers. */
const UNIT_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);

/** Yaw in Three.js so local +X points ESE along the boulevard and local +Z points SSW (+u). */
const BOULEVARD_YAW = -CORSO_ANGLE_RAD;

const PALAZZO_PALETTE_XX = ['#d9be94', '#cfa982', '#e4d3b0', '#c99b76', '#d6c6ae', '#dab68d', '#ccb89f', '#e1c99f'];
const PALAZZO_PALETTE_CI = ['#e4dccb', '#d9cbb6', '#e0c7a8', '#cfc8bc', '#eae2d2', '#d7bfa0', '#cfd3d6', '#dfd2bc'];
const AWNING_COLORS = [0x2b3642, 0x5c2c2c, 0x38423b, 0x45474d, 0x6b5842];

function addBoulevardBox(
  parent: THREE.Object3D,
  wS: number,
  h: number,
  dU: number,
  sCenter: number,
  yBottom: number,
  uCenter: number,
  mat: THREE.Material,
  castShadow = false,
  receiveShadow = true,
): THREE.Mesh {
  const pt = corsoPoint(sCenter, uCenter);
  const m = new THREE.Mesh(UNIT_BOX_GEO, mat);
  m.scale.set(wS, h, dU);
  m.position.set(pt.x, yBottom + h * 0.5, pt.z);
  m.rotation.y = BOULEVARD_YAW;
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

function withRepeat(tex: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture {
  if (rx === 1 && ry === 1) return tex;
  const cloned = tex.clone();
  cloned.colorSpace = tex.colorSpace;
  cloned.wrapS = THREE.RepeatWrapping;
  cloned.wrapT = THREE.RepeatWrapping;
  cloned.repeat.set(rx, ry);
  cloned.needsUpdate = true;
  return cloned;
}

function createBoulevardCrownClusterGeo(): THREE.BufferGeometry {
  const specs: { w: number; h: number; ry: number; rx: number; dy: number }[] = [
    { w: 2.95, h: 2.65, ry: 0, rx: 0.22, dy: 1.35 },
    { w: 2.95, h: 2.65, ry: Math.PI / 3, rx: -0.2, dy: 1.35 },
    { w: 2.95, h: 2.65, ry: -Math.PI / 3, rx: 0.18, dy: 1.35 },
    { w: 2.75, h: 2.75, ry: 0.4, rx: -1.12, dy: 1.78 },
  ];
  const parts: THREE.BufferGeometry[] = [];
  const rotM = new THREE.Matrix4();
  const rotE = new THREE.Euler();
  for (const s of specs) {
    const g = new THREE.PlaneGeometry(s.w, s.h);
    rotE.set(s.rx, s.ry, 0, 'YXZ');
    rotM.makeRotationFromEuler(rotE);
    g.applyMatrix4(rotM);
    g.translate(0, s.dy, 0);
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false);
  for (const g of parts) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

function createArchedPalmFrondGeo(): THREE.BufferGeometry {
  const segsL = 8;
  const segsW = 2;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let iy = 0; iy <= segsL; iy++) {
    const t = iy / segsL;
    const halfW = 0.78 * (0.28 + 0.72 * Math.sin(Math.pow(t, 0.65) * Math.PI * 0.92));
    const y = t * 2.85;
    const spineZ = Math.pow(t, 1.75) * 1.45;
    const v = 0.02 + t * 0.96;

    for (let ix = 0; ix <= segsW; ix++) {
      const u = ix / segsW;
      const xNorm = u * 2 - 1;
      const x = xNorm * halfW;
      const z = spineZ - Math.abs(xNorm) * 0.12 * (0.3 + t);
      pos.push(x, y, z);
      uv.push(u, v);
    }
  }

  const row = segsW + 1;
  for (let iy = 0; iy < segsL; iy++) {
    for (let ix = 0; ix < segsW; ix++) {
      const a = iy * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function addLocalBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = false,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(UNIT_BOX_GEO, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  if (mat.userData?.excludeFromGtao === true) {
    m.userData.excludeFromGtao = true;
  }
  parent.add(m);
  return m;
}

function isClearOfTrees(x: number, z: number, minDist: number): boolean {
  const minDistSq = minDist * minDist;
  for (const t of CORSO_TREES) {
    const dx = t.x - x;
    const dz = t.z - z;
    if (dx * dx + dz * dz < minDistSq) return false;
  }
  return true;
}

interface PalazzoSharedMats {
  trimMat: THREE.MeshStandardMaterial;
  historicPlinthMat: THREE.MeshStandardMaterial;
  modernPlinthMat: THREE.MeshStandardMaterial;
  shopGlassMat: THREE.MeshStandardMaterial;
  shopSignMat: THREE.MeshStandardMaterial;
  ironRailMat: THREE.MeshStandardMaterial;
  modernRailMat: THREE.MeshStandardMaterial;
  awningMats: THREE.MeshStandardMaterial[];
  travertineStoneMat: THREE.MeshStandardMaterial;
  bronzeMat: THREE.MeshStandardMaterial;
}

/**
 * Builds the monumental Palazzo di Giustizia (Tribunale di Catania, Francesco Fichera 1937-1953)
 * on the north side of Piazza Giovanni Verga: grand staircase, 15 full-height square travertine
 * pillars, upper dark bronze frieze, recessed glass portal, and the 8m bronze Statue of Justice.
 */
function buildPalazzoDiGiustizia(
  b: CorsoBuildingPlacement,
  baseY: number,
  facadeMatCache: Map<THREE.Texture, THREE.MeshStandardMaterial>,
  roofMatCache: Map<THREE.Texture, THREE.MeshStandardMaterial>,
  mats: PalazzoSharedMats,
  circles: CircleCollider[],
): THREE.Group {
  const g = new THREE.Group();
  const pt = corsoPoint(b.s, b.u);
  g.position.set(pt.x, baseY, pt.z);
  g.rotation.y = BOULEVARD_YAW;

  const frontZ = b.depU * 0.5; // faces south (+local Z) directly onto Piazza Verga
  const stairH = 1.9;
  const bodyH = b.height - stairH;

  const facadeTex = makeFacadeTexture('#e6dfd0', 14, 5, 0.24);
  let facadeMat = facadeMatCache.get(facadeTex);
  if (!facadeMat) {
    facadeMat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      roughnessMap: makeFacadeRoughnessMap('#e6dfd0', 14, 5, 0.24),
      normalMap: makeFacadeNormalMap('#e6dfd0', 14, 5, 0.24),
      normalScale: new THREE.Vector2(0.42, 0.42),
      emissiveMap: makeFacadeEmissiveMap('#e6dfd0', 14, 5, 0.24),
      emissive: new THREE.Color(0xffd28a),
      emissiveIntensity: 0,
      roughness: 1.0,
      metalness: 0,
    });
    facadeMatCache.set(facadeTex, facadeMat);
  }
  const roofTex = makeRoofTexture('#8c867d');
  let roofMat = roofMatCache.get(roofTex);
  if (!roofMat) {
    roofMat = new THREE.MeshStandardMaterial({
      map: roofTex,
      roughnessMap: makeRoofRoughnessMap('#8c867d'),
      normalMap: makeRoofNormalMap('#8c867d'),
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 1.0,
    });
    roofMatCache.set(roofTex, roofMat);
  }

  // 1. Monumental podium + full-width travertine grand staircase (scalinata)
  addLocalBox(g, b.lenS + 0.8, stairH, b.depU + 0.8, 0, stairH * 0.5, 0, mats.travertineStoneMat, true, true);
  const steps = 6;
  for (let st = 0; st < steps; st++) {
    const frac = (steps - st) / steps;
    const hStep = stairH * frac;
    addLocalBox(
      g,
      b.lenS - 2.0,
      hStep,
      0.72,
      0,
      hStep * 0.5,
      frontZ + 0.4 + st * 0.62,
      mats.travertineStoneMat,
      false,
      true,
    );
  }

  // 2. Recessed main courthouse volume (set back 2.2 m behind the colossal colonnade)
  const coreDep = b.depU - 2.2;
  addLocalBox(g, b.lenS - 0.8, bodyH, coreDep, 0, stairH + bodyH * 0.5, -1.1, facadeMat, true, true);

  // Deep central glass & bronze entrance bay (tall central portico opening)
  addLocalBox(g, 8.2, bodyH - 3.0, 0.3, 0, stairH + (bodyH - 3.0) * 0.5, frontZ - 2.1, mats.shopGlassMat, false, false);
  // Dark sculpted bronze frieze band running across the entire top of the recessed facade
  addLocalBox(g, b.lenS - 1.2, 2.35, 0.28, 0, b.height - 2.55, frontZ - 2.05, mats.bronzeMat, false, false);

  // 3. Colossal full-height square travertine colonnade (15 pillars spanning the whole facade)
  const pillarCount = 15;
  const colSpan = b.lenS - 2.4;
  const colH = bodyH - 1.25;
  for (let i = 0; i < pillarCount; i++) {
    // Widen the central opening slightly around the main portal (matches real facade rhythm)
    const t = i / (pillarCount - 1) - 0.5;
    let px = t * colSpan;
    if (Math.abs(px) < 4.5 && i !== 7) {
      px += Math.sign(px) * 0.65;
    }
    if (i === 7) continue; // open central bay framing the Statue of Justice
    addLocalBox(g, 1.15, colH, 1.35, px, stairH + colH * 0.5, frontZ - 0.45, mats.travertineStoneMat, true, true);
  }

  // Heavy rationalist architrave & flat roof cornice capping the colonnade
  addLocalBox(g, b.lenS + 1.1, 1.45, b.depU + 1.0, 0, b.height - 0.65, 0, mats.travertineStoneMat, true, true);
  addLocalBox(g, b.lenS + 0.3, 0.35, b.depU + 0.3, 0, b.height + 0.22, 0, roofMat, false, true);

  // 4. Bronze Statue of Justice ("La Dea Giustizia", Domenico Lazzaro 1953) centered in front of portal
  const pedZ = frontZ + 2.6;
  addLocalBox(g, 2.3, 2.45, 2.3, 0, 1.225, pedZ, mats.travertineStoneMat, true, true);
  addLocalBox(g, 1.85, 0.35, 1.85, 0, 2.62, pedZ, mats.trimMat, true, true);

  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.72, 4.4, 10), mats.bronzeMat);
  robe.position.set(0, 2.8 + 2.2, pedZ);
  robe.castShadow = true;
  g.add(robe);

  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.72, 0.62), mats.bronzeMat);
  shoulders.position.set(0, 7.15, pedZ);
  shoulders.castShadow = true;
  g.add(shoulders);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mats.bronzeMat);
  head.position.set(0, 7.95, pedZ);
  head.castShadow = true;
  g.add(head);

  // Raised bronze sword & scales silhouette
  const sword = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.3, 0.1), mats.bronzeMat);
  sword.position.set(-0.78, 7.85, pedZ + 0.2);
  g.add(sword);
  const scaleBar = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.08), mats.bronzeMat);
  scaleBar.position.set(0.85, 7.45, pedZ + 0.25);
  g.add(scaleBar);

  // Register collider for the statue pedestal in world coordinates
  const pedWorld = corsoPoint(b.s, b.u + pedZ);
  circles.push({ x: pedWorld.x, z: pedWorld.z, r: 1.55 });

  return g;
}

/**
 * Builds an oriented palazzo differentiating Viale XX Settembre Liberty architecture
 * from Corso Italia 1950s-70s modernist ribbon-balcony architecture (plus Hotel Excelsior styling).
 */
function buildGenericPalazzo(
  b: CorsoBuildingPlacement,
  sidewalkY: number,
  facadeMatCache: Map<THREE.Texture, THREE.MeshStandardMaterial>,
  roofMatCache: Map<THREE.Texture, THREE.MeshStandardMaterial>,
  mats: PalazzoSharedMats,
): THREE.Group {
  const g = new THREE.Group();
  const pt = corsoPoint(b.s, b.u);
  g.position.set(pt.x, sidewalkY, pt.z);
  g.rotation.y = BOULEVARD_YAW;

  const isHistoric = b.historic;
  const isExcelsior = b.landmark === 'excelsior';
  const palette = isHistoric ? PALAZZO_PALETTE_XX : PALAZZO_PALETTE_CI;
  const baseCss = isExcelsior ? '#e8dfd0' : b.kind === 'civic' ? '#e5dfd2' : palette[b.paletteIdx % palette.length];
  const floors = Math.max(4, Math.round(b.height / (isHistoric ? 3.5 : 3.15)));
  const cols = Math.max(3, Math.round(b.lenS / (isHistoric ? 3.5 : 3.2)));

  const litRatio = isHistoric ? 0.22 : 0.34;
  const facadeTex = makeFacadeTexture(baseCss, cols, floors, litRatio);
  let facadeMat = facadeMatCache.get(facadeTex);
  if (!facadeMat) {
    facadeMat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      roughnessMap: makeFacadeRoughnessMap(baseCss, cols, floors, litRatio),
      normalMap: makeFacadeNormalMap(baseCss, cols, floors, litRatio),
      normalScale: new THREE.Vector2(0.45, 0.45),
      emissiveMap: makeFacadeEmissiveMap(baseCss, cols, floors, litRatio),
      emissive: new THREE.Color(0xffd28a),
      emissiveIntensity: 0,
      roughness: 1.0,
      metalness: 0,
    });
    facadeMatCache.set(facadeTex, facadeMat);
  }

  const roofBase = isHistoric ? '#8d6e4c' : '#858078';
  const roofTex = makeRoofTexture(roofBase);
  let roofMat = roofMatCache.get(roofTex);
  if (!roofMat) {
    roofMat = new THREE.MeshStandardMaterial({
      map: roofTex,
      roughnessMap: makeRoofRoughnessMap(roofBase),
      normalMap: makeRoofNormalMap(roofBase),
      normalScale: new THREE.Vector2(0.48, 0.48),
      roughness: 1.0,
    });
    roofMatCache.set(roofTex, roofMat);
  }

  const faceDirZ = -b.side;
  const faceZ = faceDirZ * (b.depU * 0.5 + 0.11);

  // 1. Ground-floor stone plinth
  const plinthH = Math.min(isHistoric ? 4.0 : 4.2, b.height * 0.24);
  const plinthMat = isHistoric ? mats.historicPlinthMat : mats.modernPlinthMat;
  addLocalBox(g, b.lenS + 0.18, plinthH, b.depU + 0.18, 0, plinthH * 0.5, 0, plinthMat, true, true);

  // Street-level display windows + Corso Italia boutique awnings / Hotel Excelsior entrance canopy
  const shopCount = Math.max(2, Math.floor(b.lenS / (isHistoric ? 5.2 : 4.6)));
  const shopSpan = (b.lenS - 1.8) / shopCount;
  const awningMat = mats.awningMats[b.paletteIdx % mats.awningMats.length];

  for (let i = 0; i < shopCount; i++) {
    const sx = -(b.lenS - 1.8) * 0.5 + (i + 0.5) * shopSpan;
    const sw = Math.min(3.6, shopSpan - (isHistoric ? 1.15 : 0.75));
    const glassH = plinthH - (isHistoric ? 1.0 : 0.85);
    addLocalBox(g, sw, glassH, 0.14, sx, glassH * 0.5 + 0.18, faceZ, mats.shopGlassMat, false, false);

    if (!isHistoric && !isExcelsior) {
      addLocalBox(g, sw + 0.1, 0.34, 0.16, sx, plinthH - 0.32, faceZ + faceDirZ * 0.04, mats.shopSignMat, false, false);
      const awning = new THREE.Mesh(UNIT_BOX_GEO, awningMat);
      awning.scale.set(sw + 0.12, 0.08, 1.25);
      awning.position.set(sx, plinthH - 0.65, faceZ + faceDirZ * 0.62);
      awning.rotation.x = faceDirZ * 0.34;
      awning.castShadow = true;
      g.add(awning);
    }
  }

  if (isExcelsior) {
    // Grand Hotel Excelsior central stone porte-cochere canopy facing Fontana dei Malavoglia
    addLocalBox(g, 11.5, 0.42, 3.2, 0, plinthH - 0.25, faceDirZ * (b.depU * 0.5 + 1.55), mats.travertineStoneMat, true, true);
    addLocalBox(g, 0.45, plinthH - 0.4, 0.45, -4.8, (plinthH - 0.4) * 0.5, faceDirZ * (b.depU * 0.5 + 2.8), mats.travertineStoneMat, true, true);
    addLocalBox(g, 0.45, plinthH - 0.4, 0.45, +4.8, (plinthH - 0.4) * 0.5, faceDirZ * (b.depU * 0.5 + 2.8), mats.travertineStoneMat, true, true);
  }

  // 2. Main upper body + setback penthouse on tall modernist palazzi
  const hasPenthouse = !isHistoric && b.height >= 17.5;
  const penthouseH = hasPenthouse ? 3.1 : 0;
  const mainTopY = b.height - penthouseH;
  const upperH = mainTopY - plinthH;

  const body = new THREE.Mesh(
    new RoundedBoxGeometry(b.lenS, upperH, b.depU, 2, isHistoric ? 0.32 : 0.18),
    facadeMat,
  );
  body.position.y = plinthH + upperH * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // 3. Cornices & penthouse setback
  addLocalBox(
    g,
    b.lenS + (isHistoric ? 0.48 : 0.34),
    isHistoric ? 0.28 : 0.22,
    b.depU + (isHistoric ? 0.48 : 0.34),
    0,
    plinthH + 0.1,
    0,
    mats.trimMat,
    false,
    true,
  );
  addLocalBox(
    g,
    b.lenS + (isHistoric ? 0.82 : 0.55),
    isHistoric ? 0.46 : 0.34,
    b.depU + (isHistoric ? 0.82 : 0.55),
    0,
    mainTopY - 0.14,
    0,
    mats.trimMat,
    true,
    true,
  );

  if (hasPenthouse) {
    const setS = Math.max(4.0, b.lenS - 3.6);
    const setU = Math.max(4.0, b.depU - 3.2);
    addLocalBox(g, b.lenS + 0.12, 0.92, 0.16, 0, mainTopY + 0.46, faceDirZ * (b.depU * 0.5), mats.trimMat, false, true);
    addLocalBox(g, setS, penthouseH, setU, 0, mainTopY + penthouseH * 0.5, -faceDirZ * 0.65, facadeMat, true, true);
    addLocalBox(g, setS + 0.45, 0.26, setU + 0.45, 0, b.height + 0.08, -faceDirZ * 0.65, roofMat, false, true);
  } else {
    addLocalBox(g, b.lenS + 0.3, 0.34, b.depU + 0.3, 0, b.height + 0.18, 0, roofMat, false, true);
  }

  // 4. Balconies: Liberty bracketed balconies vs Corso Italia continuous ribbon balconies
  const nUpperFloors = Math.max(2, Math.floor(upperH / (isHistoric ? 3.5 : 3.15)));
  const floorStep = upperH / nUpperFloors;

  if (isHistoric) {
    const balcCols = Math.max(2, Math.min(5, Math.floor(b.lenS / 5.2)));
    const balcSpan = (b.lenS - 2.4) / balcCols;
    for (let fl = 0; fl < nUpperFloors; fl++) {
      const by = plinthH + 0.65 + fl * floorStep;
      if (by > mainTopY - 1.5) continue;
      for (let c = 0; c < balcCols; c++) {
        const bx = -(b.lenS - 2.4) * 0.5 + (c + 0.5) * balcSpan;
        const bw = Math.min(2.6, balcSpan - 1.25);
        addLocalBox(g, bw, 0.16, 0.78, bx, by, faceDirZ * (b.depU * 0.5 + 0.36), mats.trimMat, true, true);
        addLocalBox(g, 0.18, 0.34, 0.52, bx - bw * 0.36, by - 0.24, faceDirZ * (b.depU * 0.5 + 0.24), mats.trimMat, false, true);
        addLocalBox(g, 0.18, 0.34, 0.52, bx + bw * 0.36, by - 0.24, faceDirZ * (b.depU * 0.5 + 0.24), mats.trimMat, false, true);
        addLocalBox(g, bw - 0.08, 0.82, 0.07, bx, by + 0.48, faceDirZ * (b.depU * 0.5 + 0.72), mats.ironRailMat, false, false);
      }
    }
  } else {
    const ribbonW = Math.max(3.0, b.lenS - 1.1);
    const slabZ = faceDirZ * (b.depU * 0.5 + 0.52);
    const railZ = faceDirZ * (b.depU * 0.5 + 1.0);
    for (let fl = 0; fl < nUpperFloors; fl++) {
      const by = plinthH + 0.55 + fl * floorStep;
      if (by > mainTopY - 1.3) continue;
      addLocalBox(g, ribbonW, 0.2, 1.08, 0, by, slabZ, mats.trimMat, true, true);
      addLocalBox(g, ribbonW - 0.06, 0.08, 0.06, 0, by + 0.94, railZ, mats.modernRailMat, false, false);
      addLocalBox(g, ribbonW - 0.06, 0.58, 0.05, 0, by + 0.42, railZ, mats.modernRailMat, false, false);
      addLocalBox(g, 0.06, 0.88, 1.0, -ribbonW * 0.5 + 0.04, by + 0.52, slabZ, mats.modernRailMat, false, false);
      addLocalBox(g, 0.06, 0.88, 1.0, ribbonW * 0.5 - 0.04, by + 0.52, slabZ, mats.modernRailMat, false, false);
    }
  }

  return g;
}

/** Builds the iconic Fontana dei Malavoglia in Piazza Giovanni Verga Sud (travertine basin, iron fence, bronze Provvidenza). */
function buildFontanaMalavoglia(
  parent: THREE.Object3D,
  center: { x: number; z: number },
  baseY: number,
  curbMat: THREE.Material,
  ironMat: THREE.Material,
  waterMat: THREE.Material,
  bronzeMat: THREE.Material,
  sprayMat: THREE.Material,
): void {
  const g = new THREE.Group();
  g.position.set(center.x, baseY, center.z);
  g.rotation.y = BOULEVARD_YAW;

  const stepOuter = new THREE.Mesh(new THREE.CylinderGeometry(8.55, 8.75, 0.24, 40), curbMat);
  stepOuter.position.y = 0.12;
  stepOuter.receiveShadow = true;
  g.add(stepOuter);

  // Dark iron perimeter fence around the basin
  const fenceR = 8.15;
  for (const ry of [0.36, 0.82]) {
    const railRing = new THREE.Mesh(new THREE.TorusGeometry(fenceR, 0.035, 6, 48), ironMat);
    railRing.rotation.x = Math.PI * 0.5;
    railRing.position.y = ry;
    g.add(railRing);
  }
  const postCount = 32;
  const postGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.64, 6);
  const postInst = new THREE.InstancedMesh(postGeo, ironMat, postCount);
  _quat.identity();
  _scale.set(1, 1, 1);
  for (let i = 0; i < postCount; i++) {
    const ang = (i / postCount) * Math.PI * 2;
    _pos.set(Math.cos(ang) * fenceR, 0.54, Math.sin(ang) * fenceR);
    _mat4.compose(_pos, _quat, _scale);
    postInst.setMatrixAt(i, _mat4);
  }
  postInst.instanceMatrix.needsUpdate = true;
  g.add(postInst);

  const basinWall = new THREE.Mesh(new THREE.CylinderGeometry(7.35, 7.65, 0.78, 36), curbMat);
  basinWall.position.y = 0.63;
  basinWall.castShadow = true;
  basinWall.receiveShadow = true;
  g.add(basinWall);

  const basinWater = new THREE.Mesh(new THREE.CylinderGeometry(6.75, 6.75, 0.16, 36), waterMat);
  basinWater.position.y = 0.92;
  basinWater.userData.excludeFromGtao = true;
  g.add(basinWater);

  // Bronze capsizing fishing boat "Provvidenza" & wave crests
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.52, 20), bronzeMat);
  plinth.position.y = 1.05;
  plinth.castShadow = true;
  g.add(plinth);

  for (let w = 0; w < 5; w++) {
    const ang = (w / 5) * Math.PI * 2 + 0.3;
    const wave = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.1, 6), bronzeMat);
    wave.position.set(Math.cos(ang) * 1.9, 1.55, Math.sin(ang) * 1.5);
    wave.rotation.set(0.55 * Math.sin(ang), ang, -0.55 * Math.cos(ang));
    wave.scale.set(1.2, 0.9, 0.55);
    wave.castShadow = true;
    g.add(wave);
  }

  const boatGroup = new THREE.Group();
  boatGroup.position.set(0, 1.85, 0);
  boatGroup.rotation.set(0.24, 0.4, 0.42);

  const hullMain = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.45, 4.8, 7), bronzeMat);
  hullMain.rotation.z = Math.PI * 0.5;
  hullMain.scale.set(0.65, 1.0, 0.95);
  hullMain.castShadow = true;
  boatGroup.add(hullMain);

  const prowTip = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 6), bronzeMat);
  prowTip.position.set(2.55, 0.32, 0);
  prowTip.rotation.z = -Math.PI * 0.42;
  prowTip.castShadow = true;
  boatGroup.add(prowTip);

  const figureTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.85, 4, 8), bronzeMat);
  figureTorso.position.set(0.35, 1.25, 0.1);
  figureTorso.rotation.z = -0.32;
  figureTorso.castShadow = true;
  boatGroup.add(figureTorso);

  const figureHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), bronzeMat);
  figureHead.position.set(0.58, 1.88, 0.1);
  boatGroup.add(figureHead);

  g.add(boatGroup);

  for (let j = 0; j < 8; j++) {
    const ang = (j / 8) * Math.PI * 2;
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.6, 8, 1, true), sprayMat);
    jet.position.set(Math.cos(ang) * 1.45, 2.15, Math.sin(ang) * 1.45);
    jet.rotation.set(Math.sin(ang) * 0.25, 0, -Math.cos(ang) * 0.25);
    jet.userData.excludeFromGtao = true;
    g.add(jet);
  }

  parent.add(g);
}

/** Builds a traditional octagonal Cataniote "Chiosco" (Chiosco di Piazza Trento) with marble counter & green roof. */
function buildChioscoPiazzaTrento(
  parent: THREE.Object3D,
  center: { x: number; z: number },
  baseY: number,
  curbMat: THREE.Material,
  ironMat: THREE.Material,
  glassMat: THREE.Material,
  awningMat: THREE.Material,
  lampMat: THREE.Material,
): void {
  const g = new THREE.Group();
  g.position.set(center.x, baseY, center.z);
  g.rotation.y = BOULEVARD_YAW;

  // Octagonal marble counter base
  const counter = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.12, 1.15, 8), curbMat);
  counter.position.y = 0.575;
  counter.castShadow = true;
  counter.receiveShadow = true;
  g.add(counter);

  // Serving glass enclosure + iron mullions
  const glassBody = new THREE.Mesh(new THREE.CylinderGeometry(1.88, 1.88, 1.55, 8), glassMat);
  glassBody.position.y = 1.92;
  glassBody.userData.excludeFromGtao = true;
  g.add(glassBody);

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.7, 6), ironMat);
    post.position.set(Math.cos(ang) * 1.92, 1.98, Math.sin(ang) * 1.92);
    g.add(post);
  }

  // Pagoda-like overhanging green awning roof + finial lantern
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.65, 1.25, 8), awningMat);
  roof.position.y = 3.35;
  roof.castShadow = true;
  g.add(roof);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lampMat);
  finial.position.y = 4.08;
  g.add(finial);

  parent.add(g);
}

export interface CorsoItaliaHandle {
  facadeMats: THREE.MeshStandardMaterial[];
  lampMats: THREE.MeshStandardMaterial[];
}

/**
 * Builds the ~900 m Viale XX Settembre -> Piazza Trento -> Corso Italia ->
 * Piazza Giovanni Verga -> Piazza Europa coastal boulevard with authentic Cataniote
 * landmarks, Italian road markings, bus lane, Metro FCE "Italia", and Ionian seafront.
 */
export function buildCorsoItaliaCorridor(
  staticGroup: THREE.Group,
  colliders: AABB[],
  circles: CircleCollider[],
  sidewalkY: number,
): CorsoItaliaHandle {
  const rng = mulberry32(20260920);

  // Shared materials (PBR color + roughnessMap + normalMap)
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: withRepeat(makeAsphaltTexture(), 12, 2),
    roughnessMap: withRepeat(makeAsphaltRoughnessMap(), 12, 2),
    normalMap: withRepeat(makeAsphaltNormalMap(), 12, 2),
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 1.0,
    metalness: 0,
  });
  const laneWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe6eaee, roughness: 0.84, metalness: 0 });
  const busLaneYellowMat = new THREE.MeshStandardMaterial({ color: 0xe5b82e, roughness: 0.82, metalness: 0 });
  const busCurbMat = new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.88, metalness: 0 });
  const cycleLaneMat = new THREE.MeshStandardMaterial({ color: 0xa6493d, roughness: 0.88, metalness: 0 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b2, roughness: 0.84, metalness: 0 });
  const travertineStoneMat = new THREE.MeshStandardMaterial({
    color: 0xdfd8c8,
    roughnessMap: makePlazaRoughnessMap(),
    normalMap: makePlazaNormalMap(),
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.95,
    metalness: 0,
  });

  const swTex = makeSidewalkTexture();
  swTex.repeat.set(4, 2);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: swTex,
    roughnessMap: withRepeat(makeSidewalkRoughnessMap(), 4, 2),
    normalMap: withRepeat(makeSidewalkNormalMap(), 4, 2),
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 1.0,
  });

  const lavaTex = makeLavaStoneTexture();
  lavaTex.repeat.set(6, 6);
  const lavaPlazaMat = new THREE.MeshStandardMaterial({
    map: lavaTex,
    roughnessMap: withRepeat(makeLavaStoneRoughnessMap(), 6, 6),
    normalMap: withRepeat(makeLavaStoneNormalMap(), 6, 6),
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 1.0,
  });

  const travertineTex = makePlazaTexture();
  travertineTex.repeat.set(5, 5);
  const travertineMat = new THREE.MeshStandardMaterial({
    map: travertineTex,
    roughnessMap: withRepeat(makePlazaRoughnessMap(), 5, 5),
    normalMap: withRepeat(makePlazaNormalMap(), 5, 5),
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 1.0,
  });

  const grassTex = makeGrassTexture();
  grassTex.repeat.set(3, 3);
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x35693c, roughness: 0.92 });
  const chioscoRoofMat = new THREE.MeshStandardMaterial({ color: 0x25563b, roughness: 0.82 });

  const crossMat = new THREE.MeshStandardMaterial({
    map: makeCrosswalkTexture(),
    transparent: true,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe4dccb, roughness: 0.8 });
  const historicPlinthMat = new THREE.MeshStandardMaterial({ color: 0x7b756d, roughness: 0.88 });
  const modernPlinthMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.82 });
  const shopGlassMat = new THREE.MeshStandardMaterial({ color: 0x203240, roughness: 0.22, metalness: 0.38 });
  shopGlassMat.userData.excludeFromGtao = true;
  const shopSignMat = new THREE.MeshStandardMaterial({ color: 0x272a30, roughness: 0.65, metalness: 0.2 });
  const ironRailMat = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.55, metalness: 0.45 });
  const modernRailMat = new THREE.MeshStandardMaterial({ color: 0x4b4f56, roughness: 0.42, metalness: 0.52 });
  const awningMats = AWNING_COLORS.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, metalness: 0 }),
  );

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c6742, roughness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.48, metalness: 0.45 });
  const modernPoleMat = new THREE.MeshStandardMaterial({ color: 0x5c636b, roughness: 0.45, metalness: 0.55 });
  const glassPanelMat = new THREE.MeshStandardMaterial({
    color: 0x9bc4d9,
    roughness: 0.15,
    metalness: 0.15,
    transparent: true,
    opacity: 0.48,
  });
  glassPanelMat.userData.excludeFromGtao = true;
  const metroRedMat = new THREE.MeshStandardMaterial({ color: 0xc92c2c, roughness: 0.55, metalness: 0.1 });
  const lampGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    roughness: 0.35,
    emissive: 0xffd584,
    emissiveIntensity: 1.35,
  });
  const ledLampMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8ff,
    roughness: 0.25,
    emissive: 0xffe9c2,
    emissiveIntensity: 1.45,
  });
  const fountainWaterMat = new THREE.MeshStandardMaterial({
    color: 0x3b9ab8,
    roughness: 0.16,
    metalness: 0.12,
    transparent: true,
    opacity: 0.88,
  });
  fountainWaterMat.userData.excludeFromGtao = true;
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x333c38, roughness: 0.42, metalness: 0.72 });
  const sprayMat = new THREE.MeshStandardMaterial({
    color: 0xeaf7ff,
    roughness: 0.2,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  sprayMat.userData.excludeFromGtao = true;

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. CONTINUOUS CARRIAGEWAY, ITALIAN WHITE MARKINGS & CORSO ITALIA BUS LANE
  // ═══════════════════════════════════════════════════════════════════════════
  const trentoWest = CORSO_PLAZAS.trento.sCenter - CORSO_PLAZAS.trento.halfS;
  const xxStart = CORSO_METRICS.startS - 1.5;
  addBoulevardBox(
    staticGroup,
    trentoWest - xxStart,
    0.066,
    CORSO_METRICS.xxSettembreRoadW,
    (xxStart + trentoWest) * 0.5,
    0,
    0,
    asphaltMat,
  );

  // Continuous Piazza Trento North -> Corso Italia carriageway up to Piazza Europa
  const ciEnd = CORSO_PLAZAS.europa.sCenter - CORSO_PLAZAS.europa.halfS;
  addBoulevardBox(
    staticGroup,
    ciEnd - trentoWest,
    0.066,
    CORSO_METRICS.corsoItaliaRoadW,
    (trentoWest + ciEnd) * 0.5,
    0,
    0,
    asphaltMat,
  );

  const startPt = corsoPoint(CORSO_METRICS.startS, 0);
  const startJoint = new THREE.Mesh(
    new THREE.CylinderGeometry(CORSO_METRICS.xxSettembreRoadW * 0.52, CORSO_METRICS.xxSettembreRoadW * 0.52, 0.064, 16),
    asphaltMat,
  );
  startJoint.position.set(startPt.x, 0.032, startPt.z);
  startJoint.receiveShadow = true;
  staticGroup.add(startJoint);

  // Italian-standard WHITE dashed center lane lines
  const dashCoords: { s: number; u: number }[] = [];
  for (let s = 14.0; s <= ciEnd - 2.0; s += 10.5) {
    let blocked = false;
    for (const cs of CORSO_CROSS_STREETS) {
      if (!cs.isPlaza && Math.abs(s - cs.s) < cs.halfGap + 2.6) {
        blocked = true;
        break;
      }
      if (cs.isPlaza && Math.abs(s - cs.s) < 6.0) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      const isCI = s >= CORSO_PLAZAS.trento.sCenter + CORSO_PLAZAS.trento.halfS;
      dashCoords.push({ s, u: isCI ? 1.4 : 0 });
    }
  }
  const dashGeo = new THREE.BoxGeometry(4.0, 0.014, 0.18);
  const dashInst = new THREE.InstancedMesh(dashGeo, laneWhiteMat, dashCoords.length);
  dashInst.frustumCulled = false;
  _euler.set(0, BOULEVARD_YAW, 0);
  _quat.setFromEuler(_euler);
  _scale.set(1, 1, 1);
  dashCoords.forEach((dc, i) => {
    const pt = corsoPoint(dc.s, dc.u);
    _pos.set(pt.x, 0.074, pt.z);
    _mat4.compose(_pos, _quat, _scale);
    dashInst.setMatrixAt(i, _mat4);
  });
  dashInst.instanceMatrix.needsUpdate = true;
  dashInst.computeBoundingSphere();
  staticGroup.add(dashInst);

  // Sidewalks, spartitraffico medians, controviali, curbs, edge lines, crosswalks & Corso Italia yellow bus-lane cordolo
  for (const [s0, s1] of CORSO_ROAD_SPANS) {
    const segLen = s1 - s0;
    const sMid = (s0 + s1) * 0.5;
    const isXX = s1 <= CORSO_METRICS.trentoS;
    const cs = corsoCrossSectionAt(sMid);
    const halfR = cs.halfMain;

    for (const side of [-1, 1] as const) {
      addBoulevardBox(staticGroup, segLen, 0.014, 0.16, sMid, 0.068, side * (halfR - 0.32), laneWhiteMat, false, false);

      if (cs.hasControviali) {
        const medW = cs.medianOuter - cs.medianInner;
        const medMid = (cs.medianInner + cs.medianOuter) * 0.5;
        const controW = cs.controvialeOuter - cs.controvialeInner;
        const controMid = (cs.controvialeInner + cs.controvialeOuter) * 0.5;
        const outerSwW = cs.sidewalkOuter - cs.controvialeOuter;
        const outerSwMid = (cs.controvialeOuter + cs.sidewalkOuter) * 0.5;

        // 1. Raised tree-lined spartitraffico median separating main carriageway from controviale
        addBoulevardBox(staticGroup, segLen, sidewalkY, medW, sMid, 0, side * medMid, sidewalkMat, false, true);
        addBoulevardBox(staticGroup, segLen + 0.1, sidewalkY + 0.04, 0.32, sMid, 0, side * (cs.medianInner + 0.16), curbMat, false, true);
        addBoulevardBox(staticGroup, segLen + 0.1, sidewalkY + 0.04, 0.32, sMid, 0, side * (cs.medianOuter - 0.16), curbMat, false, true);

        // 2. Parallel drivable controviale asphalt (service road + parking)
        addBoulevardBox(staticGroup, segLen + 4.0, 0.066, controW, sMid, 0, side * controMid, asphaltMat, false, true);
        addBoulevardBox(staticGroup, segLen, 0.012, 0.12, sMid, 0.068, side * (cs.controvialeInner + 0.24), laneWhiteMat, false, false);
        addBoulevardBox(staticGroup, segLen, 0.012, 0.12, sMid, 0.068, side * (cs.controvialeOuter - 0.24), laneWhiteMat, false, false);

        // 3. Outer pedestrian sidewalk + curb flanking the palazzo facades
        addBoulevardBox(staticGroup, segLen, sidewalkY, outerSwW, sMid, 0, side * outerSwMid, sidewalkMat, false, true);
        addBoulevardBox(staticGroup, segLen + 0.1, sidewalkY + 0.04, 0.34, sMid, 0, side * (cs.controvialeOuter + 0.17), curbMat, false, true);
      } else {
        const swW = cs.sidewalkOuter - halfR;
        addBoulevardBox(
          staticGroup,
          segLen,
          sidewalkY,
          swW,
          sMid,
          0,
          side * (halfR + swW * 0.5),
          sidewalkMat,
          false,
          true,
        );
        addBoulevardBox(
          staticGroup,
          segLen + 0.1,
          sidewalkY + 0.04,
          0.34,
          sMid,
          0,
          side * (halfR + 0.17),
          curbMat,
          false,
          true,
        );
      }
    }

    // Corso Italia north bus/taxi preferential lane (yellow line + raised white separator cordolo)
    if (!isXX && segLen > 24) {
      const busSepU = -(halfR - 3.25);
      addBoulevardBox(staticGroup, segLen - 4.0, 0.016, 0.24, sMid, 0.068, busSepU, busLaneYellowMat, false, false);
      addBoulevardBox(staticGroup, segLen - 8.0, 0.11, 0.28, sMid, 0.066, busSepU - 0.14, busCurbMat, true, true);
    }

    for (const cwS of [s0 - 1.8, s1 + 1.8]) {
      const cwPt = corsoPoint(cwS, 0);
      const cw = new THREE.Mesh(new THREE.PlaneGeometry(3.4, halfR * 1.88), crossMat);
      cw.rotation.order = 'YXZ';
      cw.rotation.y = BOULEVARD_YAW;
      cw.rotation.x = -Math.PI / 2;
      cw.position.set(cwPt.x, 0.078, cwPt.z);
      cw.receiveShadow = true;
      staticGroup.add(cw);

      if (hasControvialiAt(sMid)) {
        const controW = cs.controvialeOuter - cs.controvialeInner;
        const controMid = (cs.controvialeInner + cs.controvialeOuter) * 0.5;
        for (const side of [-1, 1] as const) {
          const cCwPt = corsoPoint(cwS, side * controMid);
          const cCw = new THREE.Mesh(new THREE.PlaneGeometry(2.8, controW * 0.86), crossMat);
          cCw.rotation.order = 'YXZ';
          cCw.rotation.y = BOULEVARD_YAW;
          cCw.rotation.x = -Math.PI / 2;
          cCw.position.set(cCwPt.x, 0.078, cCwPt.z);
          cCw.receiveShadow = true;
          staticGroup.add(cCw);
        }
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. PIAZZA TRENTO (RECTANGULAR GARDEN + CHIOSCO), PIAZZA VERGA & PIAZZA EUROPA
  // ═══════════════════════════════════════════════════════════════════════════

  // --- 2A. PIAZZA TRENTO (s = 245) — Authentic rectangular shaded park + perimeter road ---
  {
    const tr = CORSO_PLAZAS.trento;
    const roadHalf = CORSO_METRICS.corsoItaliaRoadW * 0.5;
    const gHalfS = TRENTO_GARDEN.halfS;
    const gNorth = TRENTO_GARDEN.uNorth;
    const gSouth = TRENTO_GARDEN.uSouth;
    const rOutS = TRENTO_GARDEN.ringOuterS;
    const rOutU = TRENTO_GARDEN.ringOuterU;
    const nArmHalf = TRENTO_GARDEN.northRoadHalfW;

    // North sidewalk aprons flanking Via Vincenzo Giuffrida entrance
    const northD = Math.abs(tr.uMin) - roadHalf;
    const northMidU = tr.uMin + northD * 0.5;
    const northWing = tr.halfS - nArmHalf;
    addBoulevardBox(staticGroup, northWing, PAVE_Y, northD, tr.sCenter - nArmHalf - northWing * 0.5, 0, northMidU, travertineMat, false, true);
    addBoulevardBox(staticGroup, northWing, PAVE_Y, northD, tr.sCenter + nArmHalf + northWing * 0.5, 0, northMidU, travertineMat, false, true);
    // Via Vincenzo Giuffrida north approach asphalt
    addBoulevardBox(staticGroup, nArmHalf * 2 + 0.4, 0.065, northD + 2.5, tr.sCenter, 0, northMidU - 0.5, asphaltMat, false, true);

    // Perimeter ring roadway asphalt wrapping around the rectangular southern garden
    const ringDepth = rOutU - roadHalf;
    addBoulevardBox(staticGroup, rOutS * 2, 0.064, ringDepth, tr.sCenter, 0, roadHalf + ringDepth * 0.5, asphaltMat, false, true);

    // Outer travertine sidewalks framing West, East, and South of Piazza Trento
    const sideSwW = tr.halfS - rOutS;
    const southFullD = tr.uMax - roadHalf;
    addBoulevardBox(staticGroup, sideSwW, PAVE_Y, southFullD, tr.sCenter - rOutS - sideSwW * 0.5, 0, roadHalf + southFullD * 0.5, travertineMat, false, true);
    addBoulevardBox(staticGroup, sideSwW, PAVE_Y, southFullD, tr.sCenter + rOutS + sideSwW * 0.5, 0, roadHalf + southFullD * 0.5, travertineMat, false, true);
    const southSwD = tr.uMax - rOutU;
    addBoulevardBox(staticGroup, rOutS * 2, PAVE_Y, southSwD, tr.sCenter, 0, rOutU + southSwD * 0.5, travertineMat, false, true);

    // Raised rectangular Giardino di Piazza Trento (stone curb + travertine apron + 4 grass parterres + crossed paths)
    const gLenS = gHalfS * 2;
    const gDepU = gSouth - gNorth;
    const gMidU = (gNorth + gSouth) * 0.5;
    addBoulevardBox(staticGroup, gLenS, PAVE_Y + 0.14, gDepU, tr.sCenter, 0, gMidU, curbMat, false, true);
    addBoulevardBox(staticGroup, gLenS - 0.8, 0.03, gDepU - 0.8, tr.sCenter, PAVE_Y + 0.14, gMidU, travertineMat, false, true);

    // Four symmetric green lawn beds inside the rectangular park (leaving wide crossed stone paths)
    const pathW = 3.2;
    const bedS = (gLenS - 3.0 - pathW) * 0.5;
    const bedU = (gDepU - 2.6 - pathW) * 0.5;
    for (const sSign of [-1, 1] as const) {
      for (const uSign of [-1, 1] as const) {
        const bs = tr.sCenter + sSign * (pathW * 0.5 + bedS * 0.5);
        const bu = gMidU + uSign * (pathW * 0.5 + bedU * 0.5);
        addBoulevardBox(staticGroup, bedS, 0.14, bedU, bs, PAVE_Y + 0.16, bu, grassMat, false, true);
        // Low clipped Mediterranean hedge edging along outer border
        addBoulevardBox(staticGroup, bedS - 0.4, 0.42, 0.38, bs, PAVE_Y + 0.24, bu + uSign * (bedU * 0.5 - 0.22), hedgeMat, true, true);
      }
    }

    // Central sculptural monument on stepped lava-stone & limestone plinth (Giardino di Piazza Trento)
    const monPt = corsoPoint(tr.sCenter, gMidU);
    const monGroup = new THREE.Group();
    monGroup.position.set(monPt.x, PAVE_Y + 0.17, monPt.z);
    monGroup.rotation.y = BOULEVARD_YAW;

    const monStep = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.8, 0.34, 8), lavaPlazaMat);
    monStep.position.y = 0.17;
    monStep.receiveShadow = true;
    monGroup.add(monStep);

    const monPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.35, 1.75), travertineStoneMat);
    monPlinth.position.y = 0.34 + 1.175;
    monPlinth.castShadow = true;
    monGroup.add(monPlinth);

    const monStatue = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.55, 5, 8), bronzeMat);
    monStatue.position.y = 2.69 + 1.05;
    monStatue.castShadow = true;
    monGroup.add(monStatue);

    const monHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), bronzeMat);
    monHead.position.y = 4.68;
    monGroup.add(monHead);
    staticGroup.add(monGroup);
    circles.push({ x: monPt.x, z: monPt.z, r: 2.65 });

    // Historic octagonal "Chiosco di Piazza Trento" on the NW corner of the garden facing the boulevard
    const chioscoPt = corsoPoint(tr.sCenter - 12.2, gNorth + 2.4);
    buildChioscoPiazzaTrento(
      staticGroup,
      chioscoPt,
      PAVE_Y + 0.17,
      travertineStoneMat,
      ironMat,
      glassPanelMat,
      chioscoRoofMat,
      lampGlassMat,
    );
    circles.push({ x: chioscoPt.x, z: chioscoPt.z, r: 2.35 });

    // 4 classic Cataniote Liberty 5-globe cast-iron candelabras at the corners of the Piazza Trento garden
    for (const cs of [-gHalfS + 1.2, +gHalfS - 1.2]) {
      for (const cu of [gNorth + 1.2, gSouth - 1.2]) {
        const cPt = corsoPoint(tr.sCenter + cs, cu);
        const cand = new THREE.Group();
        cand.position.set(cPt.x, PAVE_Y + 0.17, cPt.z);
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 4.6, 8), ironMat);
        p.position.y = 2.3;
        p.castShadow = true;
        cand.add(p);
        const topG = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lampGlassMat);
        topG.position.y = 4.78;
        cand.add(topG);
        for (let a = 0; a < 4; a++) {
          const ang = (a / 4) * Math.PI * 2;
          const sg = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), lampGlassMat);
          sg.position.set(Math.cos(ang) * 0.62, 4.35, Math.sin(ang) * 0.62);
          cand.add(sg);
        }
        staticGroup.add(cand);
      }
    }
  }

  // --- 2B. PIAZZA GIOVANNI VERGA (s = 408) — Symmetric: Tribunale (N) + Fontana dei Malavoglia & Excelsior (S) ---
  {
    const vg = CORSO_PLAZAS.verga;
    const roadHalf = CORSO_METRICS.corsoItaliaRoadW * 0.5;
    const borderW = 2.0;

    // Build BOTH symmetric North & South stone plaza halves cleanly split by Corso Italia
    for (const side of [-1, 1] as const) {
      const extent = side < 0 ? Math.abs(vg.uMin) : vg.uMax;
      const halfD = extent - roadHalf;
      const midU = side * (roadHalf + halfD * 0.5);
      addBoulevardBox(staticGroup, vg.halfS * 2, PAVE_Y, halfD, vg.sCenter, 0, midU, travertineMat, false, true);

      // Lava-stone geometric inlaid frame (non-overlapping strips)
      const nearU = side * (roadHalf + 3.0);
      const farU = side * (extent - 3.0);
      addBoulevardBox(staticGroup, vg.halfS * 2 - 4.0, 0.025, borderW, vg.sCenter, PAVE_Y, nearU, lavaPlazaMat, false, true);
      addBoulevardBox(staticGroup, vg.halfS * 2 - 4.0, 0.025, borderW, vg.sCenter, PAVE_Y, farU, lavaPlazaMat, false, true);
      addBoulevardBox(staticGroup, borderW, 0.025, halfD - 8.2, vg.sCenter - vg.halfS + 3.0, PAVE_Y, midU, lavaPlazaMat, false, true);
      addBoulevardBox(staticGroup, borderW, 0.025, halfD - 8.2, vg.sCenter + vg.halfS - 3.0, PAVE_Y, midU, lavaPlazaMat, false, true);
    }

    // North side (Palazzo di Giustizia forecourt): 2 lateral landscaped parterres keeping central ceremonial axis wide open
    for (const ds of [-23.0, +23.0]) {
      addBoulevardBox(staticGroup, 13.0, 0.24, 21.0, vg.sCenter + ds, PAVE_Y, -24.0, curbMat, false, true);
      addBoulevardBox(staticGroup, 12.0, 0.26, 20.0, vg.sCenter + ds, PAVE_Y + 0.02, -24.0, grassMat, false, true);
      addBoulevardBox(staticGroup, 0.42, 0.48, 19.2, vg.sCenter + ds - Math.sign(ds) * 5.6, PAVE_Y + 0.24, -24.0, hedgeMat, true, true);
    }

    // South side: 4 symmetric green parterres framing the Fontana dei Malavoglia in front of Hotel Excelsior
    for (const ds of [-22.0, +22.0]) {
      for (const du of [+16.0, +33.0]) {
        addBoulevardBox(staticGroup, 13.5, 0.24, 9.5, vg.sCenter + ds, PAVE_Y, du, curbMat, false, true);
        addBoulevardBox(staticGroup, 12.5, 0.26, 8.5, vg.sCenter + ds, PAVE_Y + 0.02, du, grassMat, false, true);
        addBoulevardBox(staticGroup, 11.8, 0.48, 0.42, vg.sCenter + ds, PAVE_Y + 0.24, du - 3.8, hedgeMat, true, true);
        addBoulevardBox(staticGroup, 11.8, 0.48, 0.42, vg.sCenter + ds, PAVE_Y + 0.24, du + 3.8, hedgeMat, true, true);
      }
    }

    // Fontana dei Malavoglia centered in the SOUTH half of Piazza Giovanni Verga (real Catania placement!)
    const fPt = corsoPoint(vg.sCenter, +24.8);
    buildFontanaMalavoglia(
      staticGroup,
      fPt,
      PAVE_Y,
      travertineStoneMat,
      ironMat,
      fountainWaterMat,
      bronzeMat,
      sprayMat,
    );
    circles.push({ x: fPt.x, z: fPt.z, r: 8.35 });
  }

  // --- 2C. PIAZZA EUROPA, BORGHETTO EUROPA & COMPLETE LUNGOMARE ---
  // Authored in dedicated modular coastal files under `src/world/lungomare/`
  // (`piazzaEuropaModule.ts`, `sanGiovanniLiCutiModule.ts`, `vialeRuggeroLauriaModule.ts`,
  //  `ogninaScoglieraModule.ts`) and assembled cleanly in `City.ts`.

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. COMPOSITE INSTANCED BOULEVARD TREES & PIAZZA EUROPA DATE PALMS
  // ═══════════════════════════════════════════════════════════════════════════
  const shadeTrees = CORSO_TREES.filter((t) => t.kind !== 'palm');
  const palmTrees = CORSO_TREES.filter((t) => t.kind === 'palm');

  if (shadeTrees.length > 0) {
    const n = shadeTrees.length;
    const pitRimGeo = new THREE.BoxGeometry(1.95, 0.14, 1.95);
    const pitSoilGeo = new THREE.BoxGeometry(1.55, 0.09, 1.55);
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 3.35, 7);
    const branchGeo = new THREE.CylinderGeometry(0.085, 0.14, 1.65, 6);
    const crownInnerGeo = new THREE.IcosahedronGeometry(1.18, 1);
    crownInnerGeo.translate(0, 1.2, 0);
    const crownClusterGeo = createBoulevardCrownClusterGeo();

    const pitRimMat = new THREE.MeshStandardMaterial({ color: 0x4b4c52, roughness: 0.92 });
    const pitSoilMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.98 });
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x735b46, roughness: 0.94 });
    const foliageInnerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
    applyFoliageWindShader(foliageInnerMat, 0.11, 1.5);
    const foliageMat = new THREE.MeshStandardMaterial({
      map: makeFoliageAlphaTexture(),
      color: 0xffffff,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.84,
      metalness: 0,
    });
    applyFoliageWindShader(foliageMat, 0.16, 1.5);

    const pitRimInst = new THREE.InstancedMesh(pitRimGeo, pitRimMat, n);
    const pitSoilInst = new THREE.InstancedMesh(pitSoilGeo, pitSoilMat, n);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, n);
    const branchAInst = new THREE.InstancedMesh(branchGeo, barkMat, n);
    const branchBInst = new THREE.InstancedMesh(branchGeo, barkMat, n);
    const crownInnerInst = new THREE.InstancedMesh(crownInnerGeo, foliageInnerMat, n);
    const crownMainInst = new THREE.InstancedMesh(crownClusterGeo, foliageMat, n);
    const crownLobeAInst = new THREE.InstancedMesh(crownClusterGeo, foliageMat, n);
    const crownLobeBInst = new THREE.InstancedMesh(crownClusterGeo, foliageMat, n);

    const allTreeInsts = [
      pitRimInst, pitSoilInst, trunkInst, branchAInst, branchBInst,
      crownInnerInst, crownMainInst, crownLobeAInst, crownLobeBInst,
    ];
    for (const im of allTreeInsts) {
      im.frustumCulled = false;
      im.receiveShadow = true;
    }
    trunkInst.castShadow = true;
    crownInnerInst.castShadow = true;
    crownMainInst.castShadow = true;
    crownLobeAInst.castShadow = true;
    crownLobeBInst.castShadow = true;

    const paletteGreens = [0x3c7d46, 0x4b8f50, 0x579e55, 0x35703e, 0x64a85a, 0x48884c];
    const leafTints = [0xebf8e0, 0xdcf2cc, 0xf4fce8, 0xd4ebb8, 0xe4f5d4, 0xcce4b4];

    shadeTrees.forEach((t, i) => {
      const inTrentoGarden =
        Math.abs(t.s - CORSO_PLAZAS.trento.sCenter) <= TRENTO_GARDEN.halfS &&
        t.u >= TRENTO_GARDEN.uNorth &&
        t.u <= TRENTO_GARDEN.uSouth;
      const baseY = t.kind === 'boulevard' ? sidewalkY : inTrentoGarden ? PAVE_Y + 0.16 : PAVE_Y;
      const sc = t.scale;

      _euler.set(0, BOULEVARD_YAW, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _pos.set(t.x, baseY + 0.06, t.z);
      _mat4.compose(_pos, _quat, _scale);
      pitRimInst.setMatrixAt(i, _mat4);

      _pos.set(t.x, baseY + 0.09, t.z);
      _mat4.compose(_pos, _quat, _scale);
      pitSoilInst.setMatrixAt(i, _mat4);

      _euler.set((t.tint - 0.5) * 0.06, t.yaw, (0.5 - t.tint) * 0.06);
      _quat.setFromEuler(_euler);
      _scale.set(sc, sc, sc);
      _pos.set(t.x, baseY + 1.65 * sc, t.z);
      _mat4.compose(_pos, _quat, _scale);
      trunkInst.setMatrixAt(i, _mat4);

      const cosY = Math.cos(t.yaw);
      const sinY = Math.sin(t.yaw);
      _euler.set(0.45, t.yaw, 0.25);
      _quat.setFromEuler(_euler);
      _scale.set(sc, sc, sc);
      _pos.set(t.x + cosY * 0.35 * sc, baseY + 3.25 * sc, t.z + sinY * 0.35 * sc);
      _mat4.compose(_pos, _quat, _scale);
      branchAInst.setMatrixAt(i, _mat4);

      _euler.set(-0.42, t.yaw + 1.8, -0.22);
      _quat.setFromEuler(_euler);
      _pos.set(t.x - cosY * 0.34 * sc, baseY + 3.32 * sc, t.z - sinY * 0.34 * sc);
      _mat4.compose(_pos, _quat, _scale);
      branchBInst.setMatrixAt(i, _mat4);

      const idx = Math.floor(t.tint * paletteGreens.length) % paletteGreens.length;
      _color.setHex(paletteGreens[idx]).multiplyScalar(0.54);
      _euler.set(0.08, t.yaw, -0.05);
      _quat.setFromEuler(_euler);
      _scale.set(1.18 * sc, 0.88 * sc, 1.15 * sc);
      _pos.set(t.x, baseY + (4.8 - 1.2 * 0.88) * sc, t.z);
      _mat4.compose(_pos, _quat, _scale);
      crownInnerInst.setMatrixAt(i, _mat4);
      crownInnerInst.setColorAt(i, _color);

      _color.setHex(leafTints[idx]);
      _euler.set(0.08, t.yaw, -0.06);
      _quat.setFromEuler(_euler);
      _scale.set(1.22 * sc, 0.92 * sc, 1.18 * sc);
      _pos.set(t.x, baseY + (4.8 - 1.35 * 0.92) * sc, t.z);
      _mat4.compose(_pos, _quat, _scale);
      crownMainInst.setMatrixAt(i, _mat4);
      crownMainInst.setColorAt(i, _color);

      _euler.set(-0.12, t.yaw + 1.2, 0.1);
      _quat.setFromEuler(_euler);
      _scale.set(0.95 * sc, 0.78 * sc, 0.92 * sc);
      _pos.set(t.x + cosY * 1.12 * sc, baseY + (4.4 - 1.35 * 0.78) * sc, t.z + sinY * 1.12 * sc);
      _mat4.compose(_pos, _quat, _scale);
      crownLobeAInst.setMatrixAt(i, _mat4);
      crownLobeAInst.setColorAt(i, _color.clone().offsetHSL(0.012, 0.04, 0.03));

      _euler.set(0.11, t.yaw + 2.7, -0.12);
      _quat.setFromEuler(_euler);
      _scale.set(0.9 * sc, 0.76 * sc, 0.94 * sc);
      _pos.set(t.x - cosY * 1.04 * sc, baseY + (5.05 - 1.35 * 0.76) * sc, t.z - sinY * 1.04 * sc);
      _mat4.compose(_pos, _quat, _scale);
      crownLobeBInst.setMatrixAt(i, _mat4);
      crownLobeBInst.setColorAt(i, _color.clone().offsetHSL(-0.01, -0.02, -0.03));

      circles.push({ x: t.x, z: t.z, r: 0.42 });
    });

    for (const im of allTreeInsts) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      staticGroup.add(im);
    }
  }

  if (palmTrees.length > 0) {
    const pBarkMat = new THREE.MeshStandardMaterial({
      map: makePalmBarkTexture(),
      bumpMap: makePalmBarkBumpMap(),
      bumpScale: 0.08,
      roughness: 0.92,
    });
    const pFrondMat = new THREE.MeshStandardMaterial({
      map: makePalmFrondTexture(),
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0,
    });
    applyFoliageWindShader(pFrondMat, 0.22, 1.8);
    const pPitMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b2, roughness: 0.88 });
    const frondGeo = createArchedPalmFrondGeo();

    const totalFronds = palmTrees.length * 12;
    const frondInst = new THREE.InstancedMesh(frondGeo, pFrondMat, totalFronds);
    frondInst.frustumCulled = false;
    frondInst.castShadow = true;
    frondInst.receiveShadow = true;

    const palmRootM4 = new THREE.Matrix4();
    const frondLocalM4 = new THREE.Matrix4();
    let frondIdx = 0;

    for (const t of palmTrees) {
      const sc = t.scale;
      const g = new THREE.Group();
      g.position.set(t.x, PAVE_Y, t.z);
      g.rotation.y = t.yaw;

      const pit = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.12, 0.24, 12), pPitMat);
      pit.position.y = 0.12;
      g.add(pit);

      const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * sc, 0.34 * sc, 2.5 * sc, 8), pBarkMat);
      seg1.position.set(0, 1.25 * sc, 0);
      seg1.castShadow = true;
      g.add(seg1);
      const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.19 * sc, 0.24 * sc, 2.5 * sc, 8), pBarkMat);
      seg2.position.set(0.12 * sc, 3.65 * sc, 0);
      seg2.rotation.z = -0.08;
      seg2.castShadow = true;
      g.add(seg2);
      const seg3 = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * sc, 0.19 * sc, 2.0 * sc, 8), pBarkMat);
      seg3.position.set(0.28 * sc, 5.75 * sc, 0);
      seg3.rotation.z = -0.05;
      seg3.castShadow = true;
      g.add(seg3);

      staticGroup.add(g);

      _euler.set(0, t.yaw, 0);
      _quat.setFromEuler(_euler);
      _pos.set(t.x, PAVE_Y, t.z);
      _scale.set(1, 1, 1);
      palmRootM4.compose(_pos, _quat, _scale);

      for (let tier = 0; tier < 2; tier++) {
        const count = tier === 0 ? 7 : 5;
        const tilt = tier === 0 ? 1.12 : 0.62;
        const fScale = sc * (tier === 0 ? 1.04 : 0.88);
        const yOff = (tier === 0 ? 6.62 : 6.82) * sc;
        for (let f = 0; f < count; f++) {
          const ang = (f / count) * Math.PI * 2 + tier * 0.45;
          _euler.set(tilt, -ang + Math.PI * 0.5, 0, 'YXZ');
          _quat.setFromEuler(_euler);
          _pos.set(0.28 * sc, yOff, 0);
          _scale.set(fScale, fScale, fScale);
          frondLocalM4.compose(_pos, _quat, _scale);
          _mat4.multiplyMatrices(palmRootM4, frondLocalM4);
          frondInst.setMatrixAt(frondIdx++, _mat4);
        }
      }

      circles.push({ x: t.x, z: t.z, r: 0.45 });
    }

    frondInst.instanceMatrix.needsUpdate = true;
    frondInst.computeBoundingSphere();
    staticGroup.add(frondInst);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. STREETLAMPS, TRAFFIC GANTRIES, AMTS BUS SHELTERS & METRO FCE "ITALIA"
  // ═══════════════════════════════════════════════════════════════════════════
  const historicLamps: { x: number; z: number; y: number }[] = [];
  const modernLamps: { x: number; z: number; y: number; side: -1 | 1 }[] = [];

  for (const [s0, s1] of CORSO_ROAD_SPANS) {
    const isXX = s1 <= CORSO_METRICS.trentoS;
    const halfR = corsoRoadHalfWidthAt((s0 + s1) * 0.5);
    for (let s = s0 + 7.5; s <= s1 - 5.5; s += 26.0) {
      for (const side of [-1, 1] as const) {
        const pt = corsoPoint(s, side * (halfR + 0.95));
        if (isXX) {
          historicLamps.push({ x: pt.x, z: pt.z, y: sidewalkY });
        } else {
          modernLamps.push({ x: pt.x, z: pt.z, y: sidewalkY, side });
        }
      }
    }
  }
  for (const ds of [-26, -12, +12, +26]) {
    historicLamps.push({ ...corsoPoint(CORSO_PLAZAS.verga.sCenter + ds, -11.5), y: PAVE_Y });
    historicLamps.push({ ...corsoPoint(CORSO_PLAZAS.verga.sCenter + ds, +11.5), y: PAVE_Y });
  }
  for (const ds of [-14, +14]) {
    historicLamps.push({ ...corsoPoint(CORSO_PLAZAS.verga.sCenter + ds, -39.5), y: PAVE_Y });
    historicLamps.push({ ...corsoPoint(CORSO_PLAZAS.verga.sCenter + ds, +39.5), y: PAVE_Y });
  }
  for (const du of [-24, -8, 8, 24]) {
    historicLamps.push({ ...corsoPoint(CORSO_PLAZAS.europa.sCenter + 34.0, du), y: PAVE_Y });
  }

  if (historicLamps.length > 0) {
    const nL = historicLamps.length;
    const postGeo = new THREE.CylinderGeometry(0.08, 0.14, 4.9, 7);
    const globeGeo = new THREE.SphereGeometry(0.24, 10, 8);
    const postInst = new THREE.InstancedMesh(postGeo, ironMat, nL);
    const globeInst = new THREE.InstancedMesh(globeGeo, lampGlassMat, nL);
    postInst.frustumCulled = false;
    globeInst.frustumCulled = false;
    _quat.identity();
    _scale.set(1, 1, 1);
    historicLamps.forEach((lp, i) => {
      _pos.set(lp.x, lp.y + 2.45, lp.z);
      _mat4.compose(_pos, _quat, _scale);
      postInst.setMatrixAt(i, _mat4);
      _pos.set(lp.x, lp.y + 5.05, lp.z);
      _mat4.compose(_pos, _quat, _scale);
      globeInst.setMatrixAt(i, _mat4);
    });
    postInst.instanceMatrix.needsUpdate = true;
    globeInst.instanceMatrix.needsUpdate = true;
    postInst.computeBoundingSphere();
    globeInst.computeBoundingSphere();
    staticGroup.add(postInst, globeInst);
  }

  if (modernLamps.length > 0) {
    const nM = modernLamps.length;
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.13, 6.4, 7);
    const armGeo = new THREE.BoxGeometry(0.1, 0.1, 1.9);
    const headGeo = new THREE.BoxGeometry(0.28, 0.12, 0.56);

    const poleInst = new THREE.InstancedMesh(poleGeo, modernPoleMat, nM);
    const armInst = new THREE.InstancedMesh(armGeo, modernPoleMat, nM);
    const headInst = new THREE.InstancedMesh(headGeo, ledLampMat, nM);
    poleInst.frustumCulled = false;
    armInst.frustumCulled = false;
    headInst.frustumCulled = false;

    const dirU = new THREE.Vector3(-Math.sin(BOULEVARD_YAW), 0, Math.cos(BOULEVARD_YAW));
    _euler.set(0, BOULEVARD_YAW, 0);
    _quat.setFromEuler(_euler);
    _scale.set(1, 1, 1);

    modernLamps.forEach((lp, i) => {
      const inward = -lp.side;
      _pos.set(lp.x, lp.y + 3.2, lp.z);
      _mat4.compose(_pos, _quat, _scale);
      poleInst.setMatrixAt(i, _mat4);

      _pos.set(lp.x + dirU.x * inward * 0.9, lp.y + 6.35, lp.z + dirU.z * inward * 0.9);
      _mat4.compose(_pos, _quat, _scale);
      armInst.setMatrixAt(i, _mat4);

      _pos.set(lp.x + dirU.x * inward * 1.78, lp.y + 6.26, lp.z + dirU.z * inward * 1.78);
      _mat4.compose(_pos, _quat, _scale);
      headInst.setMatrixAt(i, _mat4);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    armInst.computeBoundingSphere();
    headInst.computeBoundingSphere();
    staticGroup.add(poleInst, armInst, headInst);
  }

  // Overhead traffic light gantries at major Corso Italia intersections
  const redLightMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2b20, emissiveIntensity: 1.5 });
  const greenLightMat = new THREE.MeshStandardMaterial({ color: 0x34c759, emissive: 0x28b84c, emissiveIntensity: 1.5 });
  for (const cs of CORSO_CROSS_STREETS) {
    if (cs.isPlaza || cs.s < CORSO_METRICS.trentoS + 40) continue;
    const halfR = corsoRoadHalfWidthAt(cs.s);
    const poleS = cs.s - cs.halfGap - 1.2;
    const poleU = halfR + 0.75;
    const pt = corsoPoint(poleS, poleU);
    if (!isClearOfTrees(pt.x, pt.z, 1.4)) continue;

    const gantry = new THREE.Group();
    gantry.position.set(pt.x, sidewalkY, pt.z);
    gantry.rotation.y = BOULEVARD_YAW;

    addLocalBox(gantry, 0.16, 5.8, 0.16, 0, 2.9, 0, modernPoleMat, true, false);
    addLocalBox(gantry, 0.14, 0.14, 4.6, 0, 5.75, -2.25, modernPoleMat, true, false);
    addLocalBox(gantry, 0.32, 0.85, 0.3, 0, 5.35, -3.95, ironMat, false, false);
    addLocalBox(gantry, 0.36, 0.18, 0.18, 0, 5.56, -3.95, redLightMat, false, false);
    addLocalBox(gantry, 0.36, 0.18, 0.18, 0, 5.14, -3.95, greenLightMat, false, false);
    addLocalBox(gantry, 0.28, 0.68, 0.26, 0, 2.85, -0.18, ironMat, false, false);
    staticGroup.add(gantry);
  }

  // AMTS Bus Shelters along Corso Italia
  const shelterSpots: { s: number; side: -1 | 1 }[] = [
    { s: 320, side: -1 },
    { s: 482, side: -1 },
    { s: 604, side: 1 },
    { s: 718, side: -1 },
  ];
  for (const sh of shelterSpots) {
    const halfR = corsoRoadHalfWidthAt(sh.s);
    const pt = corsoPoint(sh.s, sh.side * (halfR + 1.55));
    if (!isClearOfTrees(pt.x, pt.z, 2.6)) continue;

    const shelter = new THREE.Group();
    shelter.position.set(pt.x, sidewalkY, pt.z);
    shelter.rotation.y = BOULEVARD_YAW + (sh.side > 0 ? Math.PI : 0);

    addLocalBox(shelter, 3.8, 0.1, 1.45, 0, 2.48, 0, ironMat, true, true);
    addLocalBox(shelter, 3.5, 2.15, 0.06, 0, 1.25, -0.62, glassPanelMat, false, false);
    addLocalBox(shelter, 0.1, 2.45, 0.1, -1.75, 1.22, -0.62, ironMat, true, false);
    addLocalBox(shelter, 0.1, 2.45, 0.1, 1.75, 1.22, -0.62, ironMat, true, false);
    addLocalBox(shelter, 0.16, 1.95, 1.2, 1.78, 1.2, 0.02, shopSignMat, true, true);
    addLocalBox(shelter, 2.2, 0.09, 0.42, -0.35, 0.5, -0.34, woodMat, false, true);
    staticGroup.add(shelter);
  }

  // FCE Metro "Italia" Station entrances right at Corso Italia / Viale Vittorio Veneto (s = 655)
  const metroSpots: { s: number; side: -1 | 1 }[] = [
    { s: 639.5, side: -1 },
    { s: 670.5, side: 1 },
  ];
  for (const ms of metroSpots) {
    const cs = corsoCrossSectionAt(ms.s);
    const pt = corsoPoint(ms.s, ms.side * (cs.controvialeOuter + 1.85));
    if (!isClearOfTrees(pt.x, pt.z, 2.5)) continue;

    const metro = new THREE.Group();
    metro.position.set(pt.x, sidewalkY, pt.z);
    metro.rotation.y = BOULEVARD_YAW;

    addLocalBox(metro, 5.2, 0.06, 2.1, 0, 0.03, 0, ironMat, false, true);
    addLocalBox(metro, 5.3, 1.05, 0.08, 0, 0.55, -1.05, glassPanelMat, false, false);
    addLocalBox(metro, 5.3, 1.05, 0.08, 0, 0.55, 1.05, glassPanelMat, false, false);
    addLocalBox(metro, 0.08, 1.05, 2.14, 2.65, 0.55, 0, glassPanelMat, false, false);
    addLocalBox(metro, 5.36, 0.08, 0.12, 0, 1.08, -1.05, modernPoleMat, false, false);
    addLocalBox(metro, 5.36, 0.08, 0.12, 0, 1.08, 1.05, modernPoleMat, false, false);
    addLocalBox(metro, 0.12, 3.4, 0.12, -2.55, 1.7, 0.95, modernPoleMat, true, false);
    addLocalBox(metro, 0.72, 0.72, 0.16, -2.55, 3.25, 0.95, metroRedMat, true, false);
    staticGroup.add(metro);
  }

  // Timber & iron benches across Piazza Trento garden, Piazza Giovanni Verga, and Piazza Europa
  const benchSpecs: { s: number; u: number; yawOffset: number; yBase: number }[] = [
    // Piazza Trento rectangular garden paths
    { s: CORSO_PLAZAS.trento.sCenter - 7.5, u: 15.2, yawOffset: 0, yBase: PAVE_Y + 0.17 },
    { s: CORSO_PLAZAS.trento.sCenter + 7.5, u: 15.2, yawOffset: 0, yBase: PAVE_Y + 0.17 },
    { s: CORSO_PLAZAS.trento.sCenter - 7.5, u: 18.8, yawOffset: Math.PI, yBase: PAVE_Y + 0.17 },
    { s: CORSO_PLAZAS.trento.sCenter + 7.5, u: 18.8, yawOffset: Math.PI, yBase: PAVE_Y + 0.17 },
    // Piazza Giovanni Verga (North Tribunale esplanade + South Fontana dei Malavoglia)
    { s: CORSO_PLAZAS.verga.sCenter - 15.0, u: -20.0, yawOffset: Math.PI * 0.5, yBase: PAVE_Y },
    { s: CORSO_PLAZAS.verga.sCenter + 15.0, u: -20.0, yawOffset: -Math.PI * 0.5, yBase: PAVE_Y },
    { s: CORSO_PLAZAS.verga.sCenter - 12.0, u: +19.5, yawOffset: Math.PI * 0.5, yBase: PAVE_Y },
    { s: CORSO_PLAZAS.verga.sCenter + 12.0, u: +19.5, yawOffset: -Math.PI * 0.5, yBase: PAVE_Y },
    { s: CORSO_PLAZAS.verga.sCenter - 12.0, u: +30.5, yawOffset: Math.PI * 0.5, yBase: PAVE_Y },
    { s: CORSO_PLAZAS.verga.sCenter + 12.0, u: +30.5, yawOffset: -Math.PI * 0.5, yBase: PAVE_Y },
    // Piazza Europa seaside belvedere
    { s: CORSO_PLAZAS.europa.sCenter + 31.5, u: -14, yawOffset: Math.PI * 0.5, yBase: PAVE_Y },
    { s: CORSO_PLAZAS.europa.sCenter + 31.5, u: 0, yawOffset: Math.PI * 0.5, yBase: PAVE_Y },
    { s: CORSO_PLAZAS.europa.sCenter + 31.5, u: 14, yawOffset: Math.PI * 0.5, yBase: PAVE_Y },
  ];
  for (const bs of benchSpecs) {
    const pt = corsoPoint(bs.s, bs.u);
    const bench = new THREE.Group();
    bench.position.set(pt.x, bs.yBase, pt.z);
    bench.rotation.y = BOULEVARD_YAW + bs.yawOffset;
    addLocalBox(bench, 2.1, 0.14, 0.58, 0, 0.52, 0, woodMat, true, true);
    addLocalBox(bench, 2.1, 0.44, 0.12, 0, 0.92, -0.24, woodMat, true, true);
    addLocalBox(bench, 0.12, 0.52, 0.5, -0.82, 0.26, 0, ironMat, false, true);
    addLocalBox(bench, 0.12, 0.52, 0.5, 0.82, 0.26, 0, ironMat, false, true);
    staticGroup.add(bench);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. PALAZZO DI GIUSTIZIA, GRAND HOTEL EXCELSIOR & BOULEVARD PALAZZI
  // ═══════════════════════════════════════════════════════════════════════════
  const facadeMatCache = new Map<THREE.Texture, THREE.MeshStandardMaterial>();
  const roofMatCache = new Map<THREE.Texture, THREE.MeshStandardMaterial>();
  const palazzoMats: PalazzoSharedMats = {
    trimMat,
    historicPlinthMat,
    modernPlinthMat,
    shopGlassMat,
    shopSignMat,
    ironRailMat,
    modernRailMat,
    awningMats,
    travertineStoneMat,
    bronzeMat,
  };

  for (const b of CORSO_BUILDINGS) {
    const basePadY = b.landmark === 'tribunale' || b.landmark === 'excelsior' ? PAVE_Y : sidewalkY;
    addBoulevardBox(staticGroup, b.lenS + 1.4, basePadY, b.depU + 1.4, b.s, 0, b.u, sidewalkMat, false, true);

    const meshGroup =
      b.landmark === 'tribunale'
        ? buildPalazzoDiGiustizia(b, basePadY, facadeMatCache, roofMatCache, palazzoMats, circles)
        : buildGenericPalazzo(b, basePadY, facadeMatCache, roofMatCache, palazzoMats);
    staticGroup.add(meshGroup);

    const subBoxes = orientedBuildingSubAABBs(b);
    for (const box of subBoxes) {
      colliders.push(box);
    }
  }

  return {
    facadeMats: Array.from(facadeMatCache.values()),
    lampMats: [lampGlassMat, ledLampMat],
  };
}