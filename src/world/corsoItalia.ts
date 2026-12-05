import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AABB, CircleCollider } from './City';
import { PAVE_Y } from './duomoEtneaLayout';
import { mulberry32 } from '../utils';
import { applyFoliageWindShader } from '../graphics/FoliageWind';
import { getActiveCityNatureCollector } from './natureGlbLoader';
import {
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
  CORSO_NORTH_MEDIAN_SPANS,
  CORSO_OSM_YAW_RAD,
  CORSO_SOUTH_MEDIAN_SPANS,
  CORSO_TREES,
  METRO_ITALIA_PLAZAS,
  XX_SETTEMBRE_SIDEWALK_SPANS,
  corsoOsmPoint,
} from './corsoItaliaLayout';
import {
  localToWorld,
  transformLocalCollider,
  worldToLocal,
  type OrientedFrame,
  type Point2D,
} from './orientedFrame';
import {
  FONTANA_MALAVOGLIA_CENTER,
  HOTEL_EXCELSIOR_FRAME,
  PALAZZO_GIUSTIZIA_FRAME,
  PIAZZA_TRENTO_NORTH_ISLAND_POLYGON,
  PIAZZA_TRENTO_SOUTH_ISLAND_POLYGON,
  PIAZZA_VERGA_FORECOURT_POLYGON,
  PIAZZA_VERGA_GARDEN_BEDS,
  PIAZZA_VERGA_SOUTH_POLYGON,
  STATUE_JUSTICE_WORLD,
  TRENTO_CHIOSCO_LOCAL,
  TRENTO_FRAME,
  VERGA_FRAME,
} from './sectors/trentoVergaLayout';

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();

/** Shared unit box geometry to avoid allocating hundreds of unique BoxGeometry buffers. */
const UNIT_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);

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

/**
 * Extrude an exact 2D world polygon into a local-frame flat slab from y=0..height
 * with world-meter tiled UVs so curbs match real OSM carriageway boundaries within centimeters.
 */
function buildFramePolyExtrude(
  worldPoly: readonly Point2D[],
  frame: OrientedFrame,
  height: number,
  uvScale = 0.08,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < worldPoly.length; i++) {
    const lp = worldToLocal(worldPoly[i][0], worldPoly[i][1], frame);
    // rotateX(-Math.PI/2) maps (sx, sy, sz) -> (sx, sz, -sy)
    if (i === 0) shape.moveTo(lp.lx, -lp.lz);
    else shape.lineTo(lp.lx, -lp.lz);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(-Math.PI * 0.5);
  const uvAttr = geo.attributes.uv;
  if (uvAttr) {
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(i, uvAttr.getX(i) * uvScale, uvAttr.getY(i) * uvScale);
    }
    uvAttr.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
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

interface ShadeTreeSpec {
  x: number;
  z: number;
  baseY: number;
  scale: number;
  tint: number;
  yaw: number;
  frameYaw: number;
}

/** Builds a traditional octagonal Cataniote "Chiosco" (Chiosco Tropicana in Piazza Trento). */
function buildChioscoPiazzaTrento(
  parent: THREE.Object3D,
  lx: number,
  baseY: number,
  lz: number,
  curbMat: THREE.Material,
  ironMat: THREE.Material,
  glassMat: THREE.Material,
  awningMat: THREE.Material,
  lampMat: THREE.Material,
): void {
  const g = new THREE.Group();
  g.position.set(lx, baseY, lz);

  const counter = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.12, 1.15, 8), curbMat);
  counter.position.y = 0.575;
  counter.castShadow = false;
  counter.receiveShadow = true;
  g.add(counter);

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

  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.65, 1.25, 8), awningMat);
  roof.position.y = 3.35;
  roof.castShadow = true;
  g.add(roof);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lampMat);
  finial.position.y = 4.08;
  g.add(finial);

  parent.add(g);
}

/** Builds a modern AMTS bus shelter (pensilina) on Piazza Trento island. */
function buildBusShelter(
  parent: THREE.Object3D,
  lx: number,
  baseY: number,
  lz: number,
  poleMat: THREE.Material,
  glassMat: THREE.Material,
  benchMat: THREE.Material,
): void {
  const g = new THREE.Group();
  g.position.set(lx, baseY, lz);
  addLocalBox(g, 0.09, 2.45, 0.09, -1.7, 1.225, -0.55, poleMat, true, true);
  addLocalBox(g, 0.09, 2.45, 0.09, +1.7, 1.225, -0.55, poleMat, true, true);
  addLocalBox(g, 3.35, 2.15, 0.06, 0, 1.22, -0.55, glassMat, false, false);
  addLocalBox(g, 3.85, 0.14, 1.55, 0, 2.5, 0.05, poleMat, true, true);
  addLocalBox(g, 2.6, 0.12, 0.44, 0, 0.48, -0.22, benchMat, true, true);
  parent.add(g);
}

/** Builds the iconic Fontana dei Malavoglia in Piazza Giovanni Verga Sud (travertine basin, iron fence, bronze Provvidenza). */
function buildFontanaMalavoglia(
  parent: THREE.Object3D,
  lx: number,
  baseY: number,
  lz: number,
  curbMat: THREE.Material,
  ironMat: THREE.Material,
  waterMat: THREE.Material,
  bronzeMat: THREE.Material,
  sprayMat: THREE.Material,
): void {
  const g = new THREE.Group();
  g.position.set(lx, baseY, lz);

  const stepOuter = new THREE.Mesh(new THREE.CylinderGeometry(8.55, 8.75, 0.24, 40), curbMat);
  stepOuter.position.y = 0.12;
  stepOuter.receiveShadow = true;
  g.add(stepOuter);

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
    wave.castShadow = false;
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
  prowTip.castShadow = false;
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

/**
 * Builds the 1:1 Palazzo di Giustizia di Catania (Francesco Fichera 1937-1953)
 * mounted in PALAZZO_GIUSTIZIA_FRAME matching exact OSM perimeter WAY 25494719 (~98 m x 104 m):
 * monumental full-width travertine scalinata, 15 colossal square colonnade pillars,
 * bronze relief frieze, three-courtyard courthouse wings (West, East, North, central spine).
 */
function buildPalazzoDiGiustiziaHero(
  staticGroup: THREE.Group,
  colliders: AABB[],
  baseY: number,
  travertineStoneMat: THREE.MeshStandardMaterial,
  trimMat: THREE.MeshStandardMaterial,
  shopGlassMat: THREE.MeshStandardMaterial,
  bronzeMat: THREE.MeshStandardMaterial,
  sidewalkMat: THREE.MeshStandardMaterial,
  facadeMats: THREE.MeshStandardMaterial[],
  roofMats: THREE.MeshStandardMaterial[],
): void {
  const frame = PALAZZO_GIUSTIZIA_FRAME;
  const g = new THREE.Group();
  g.position.set(frame.originX, baseY, frame.originZ);
  g.rotation.y = frame.yaw;

  const facadeTex = makeFacadeTexture('#e6dfd0', 18, 6, 0.22);
  const facadeMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughnessMap: makeFacadeRoughnessMap('#e6dfd0', 18, 6, 0.22),
    normalMap: makeFacadeNormalMap('#e6dfd0', 18, 6, 0.22),
    normalScale: new THREE.Vector2(0.42, 0.42),
    emissiveMap: makeFacadeEmissiveMap('#e6dfd0', 18, 6, 0.22),
    emissive: new THREE.Color(0xffd28a),
    emissiveIntensity: 0,
    roughness: 1.0,
    metalness: 0,
  });
  facadeMats.push(facadeMat);

  const roofTex = makeRoofTexture('#9c958a');
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex,
    roughnessMap: makeRoofRoughnessMap('#9c958a'),
    normalMap: makeRoofNormalMap('#9c958a'),
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 1.0,
  });
  roofMats.push(roofMat);

  // Full perimeter paved stone plinth around Palazzo di Giustizia
  addLocalBox(g, 99.5, 0.14, 104.0, 0.5, 0.07, -0.5, sidewalkMat, false, true);

  // 1. Monumental South Colonnaded Front Wing (lx: -47.5..+49.5, lz: +33..+50.5, H = 23.8 m)
  const frontW = 97.0;
  const frontCx = 1.0;
  const frontZ = 50.2; // south facade onto Piazzale del Tribunale
  const stairH = 2.1;
  const frontH = 23.8;
  const frontBodyH = frontH - stairH;

  // Raised travertine podium & full-width 7-step grand staircase descending to Piazzale Tribunale
  addLocalBox(g, frontW + 0.8, stairH, 19.0, frontCx, stairH * 0.5, 42.0, travertineStoneMat, true, true);
  const steps = 7;
  for (let st = 0; st < steps; st++) {
    const frac = (steps - st) / steps;
    const hStep = stairH * frac;
    addLocalBox(
      g,
      frontW - 2.4,
      hStep,
      0.72,
      frontCx,
      hStep * 0.5,
      frontZ + 0.9 + st * 0.64,
      travertineStoneMat,
      false,
      true,
    );
  }

  // Recessed front courthouse block behind colossal colonnade
  addLocalBox(g, frontW - 1.0, frontBodyH, 14.5, frontCx, stairH + frontBodyH * 0.5, 40.6, facadeMat, true, true);
  // Central bronze/glass monumental portal + upper sculpted bronze frieze
  addLocalBox(g, 11.5, frontBodyH - 3.6, 0.35, frontCx, stairH + (frontBodyH - 3.6) * 0.5, 47.95, shopGlassMat, false, false);
  addLocalBox(g, frontW - 1.6, 2.55, 0.32, frontCx, frontH - 2.75, 48.0, bronzeMat, false, false);

  // 15 colossal full-height travertine pillars spanning the South facade
  const pillarCount = 15;
  const colSpan = frontW - 3.2;
  const colH = frontBodyH - 1.35;
  for (let i = 0; i < pillarCount; i++) {
    if (i === 7) continue; // open central bay framing main portal & Justice vista
    const t = i / (pillarCount - 1) - 0.5;
    let px = frontCx + t * colSpan;
    if (Math.abs(px - frontCx) < 5.5) {
      px += Math.sign(px - frontCx) * 0.85;
    }
    addLocalBox(g, 1.35, colH, 1.65, px, stairH + colH * 0.5, 49.55, travertineStoneMat, true, true);
  }
  // Rationalist crowning architrave & flat roof slab
  addLocalBox(g, frontW + 1.2, 1.55, 19.6, frontCx, frontH - 0.65, 41.8, travertineStoneMat, true, true);
  addLocalBox(g, frontW + 0.4, 0.35, 18.8, frontCx, frontH + 0.25, 41.8, roofMat, false, true);

  // 2. Perimeter Courthouse Wings enclosing 3 real inner courtyards (match aerial photo & OSM WAY 25494719)
  const sideH = 20.6;
  // West Wing along Via Vincenzo Giuffrida (lx: -47.5..-32.5, lz: -51..+34)
  addLocalBox(g, 15.0, sideH, 85.0, -40.0, sideH * 0.5, -8.5, facadeMat, true, true);
  addLocalBox(g, 15.4, 0.5, 85.4, -40.0, sideH + 0.1, -8.5, roofMat, false, true);
  // East Wing along Via Vittorio Emanuele Orlando (lx: +34.5..+49.5, lz: -51..+34)
  addLocalBox(g, 15.0, sideH, 85.0, +42.0, sideH * 0.5, -8.5, facadeMat, true, true);
  addLocalBox(g, 15.4, 0.5, 85.4, +42.0, sideH + 0.1, -8.5, roofMat, false, true);
  // North Wing along Via Firenze (lx: -47.5..+49.5, lz: -51..-36.5) + North central entrance projection
  addLocalBox(g, 97.0, sideH, 14.5, frontCx, sideH * 0.5, -43.75, facadeMat, true, true);
  addLocalBox(g, 97.4, 0.5, 14.9, frontCx, sideH + 0.1, -43.75, roofMat, false, true);
  addLocalBox(g, 14.2, sideH - 1.5, 3.8, -12.5, (sideH - 1.5) * 0.5, -52.5, travertineStoneMat, true, true);

  // Central atrium spine & skylight hall bars separating the internal lightwells
  const spineH = 17.5;
  addLocalBox(g, 14.0, spineH, 71.0, 1.0, spineH * 0.5, -2.0, facadeMat, true, true);
  addLocalBox(g, 14.4, 0.45, 71.4, 1.0, spineH + 0.1, -2.0, roofMat, false, true);
  addLocalBox(g, 66.0, 14.5, 10.5, 1.0, 7.25, -3.5, facadeMat, true, true);
  addLocalBox(g, 66.0, 0.4, 10.5, 1.0, 14.6, -3.5, roofMat, false, true);
  // Travertine horizontal stringcourse around side & north wings
  addLocalBox(g, 97.8, 0.45, 102.0, frontCx, 4.2, -0.5, trimMat, false, true);

  staticGroup.add(g);

  // Register tight perimeter colliders in world space
  colliders.push(transformLocalCollider({ minX: -48.0, maxX: 50.0, minZ: 33.0, maxZ: 55.2 }, frame)); // Front + steps
  colliders.push(transformLocalCollider({ minX: -48.0, maxX: -32.2, minZ: -51.5, maxZ: 34.0 }, frame)); // West wing
  colliders.push(transformLocalCollider({ minX: 34.2, maxX: 50.0, minZ: -51.5, maxZ: 34.0 }, frame)); // East wing
  colliders.push(transformLocalCollider({ minX: -48.0, maxX: 50.0, minZ: -54.5, maxZ: -36.0 }, frame)); // North wing
}

/**
 * Builds the 1:1 Hotel Mercure Catania Excelsior on the south flank of Piazza Giovanni Verga
 * mounted in HOTEL_EXCELSIOR_FRAME matching exact OSM footprint WAY 34595871 (~82 m x 31 m, H = 19.5 m).
 */
function buildHotelExcelsiorHero(
  staticGroup: THREE.Group,
  colliders: AABB[],
  baseY: number,
  travertineStoneMat: THREE.MeshStandardMaterial,
  trimMat: THREE.MeshStandardMaterial,
  shopGlassMat: THREE.MeshStandardMaterial,
  modernPlinthMat: THREE.MeshStandardMaterial,
  modernRailMat: THREE.MeshStandardMaterial,
  facadeMats: THREE.MeshStandardMaterial[],
  roofMats: THREE.MeshStandardMaterial[],
): void {
  const frame = HOTEL_EXCELSIOR_FRAME;
  const g = new THREE.Group();
  g.position.set(frame.originX, baseY, frame.originZ);
  g.rotation.y = frame.yaw;

  const w = 81.5;
  const d = 30.8;
  const h = 19.6;
  const plinthH = 4.2;
  const mainTopY = h - 2.9;
  const upperH = mainTopY - plinthH;

  const facadeTex = makeFacadeTexture('#e8dfd0', 22, 5, 0.34);
  const facadeMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughnessMap: makeFacadeRoughnessMap('#e8dfd0', 22, 5, 0.34),
    normalMap: makeFacadeNormalMap('#e8dfd0', 22, 5, 0.34),
    normalScale: new THREE.Vector2(0.45, 0.45),
    emissiveMap: makeFacadeEmissiveMap('#e8dfd0', 22, 5, 0.34),
    emissive: new THREE.Color(0xffd28a),
    emissiveIntensity: 0,
    roughness: 1.0,
    metalness: 0,
  });
  facadeMats.push(facadeMat);

  const roofTex = makeRoofTexture('#8c867c');
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex,
    roughnessMap: makeRoofRoughnessMap('#8c867c'),
    normalMap: makeRoofNormalMap('#8c867c'),
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 1.0,
  });
  roofMats.push(roofMat);

  // Ground-floor stone plinth & North facade windows overlooking Fontana dei Malavoglia (-Z in HOTEL_EXCELSIOR_FRAME)
  addLocalBox(g, w + 0.3, plinthH, d + 0.3, 0, plinthH * 0.5, 0, modernPlinthMat, true, true);
  const faceZ = -d * 0.5 - 0.1;
  for (let i = 0; i < 12; i++) {
    const sx = -w * 0.44 + i * ((w * 0.88) / 11);
    addLocalBox(g, 3.8, plinthH - 0.9, 0.14, sx, (plinthH - 0.9) * 0.5 + 0.2, faceZ, shopGlassMat, false, false);
  }
  // Travertine porte-cochere canopy facing North toward Piazza Giovanni Verga
  addLocalBox(g, 12.5, 0.44, 3.4, 0, plinthH - 0.25, -d * 0.5 - 1.65, travertineStoneMat, true, true);
  addLocalBox(g, 0.46, plinthH - 0.4, 0.46, -5.2, (plinthH - 0.4) * 0.5, -d * 0.5 - 3.0, travertineStoneMat, true, true);
  addLocalBox(g, 0.46, plinthH - 0.4, 0.46, +5.2, (plinthH - 0.4) * 0.5, -d * 0.5 - 3.0, travertineStoneMat, true, true);

  // Main upper U-plan volumes (front facade wing + E/W rear wings framing South service court)
  const frontWing = new THREE.Mesh(new RoundedBoxGeometry(w, upperH, 16.5, 2, 0.2), facadeMat);
  frontWing.position.set(0, plinthH + upperH * 0.5, -d * 0.5 + 8.25);
  frontWing.castShadow = true;
  frontWing.receiveShadow = true;
  g.add(frontWing);

  addLocalBox(g, 22.0, upperH, 14.3, -w * 0.5 + 11.0, plinthH + upperH * 0.5, d * 0.5 - 7.15, facadeMat, true, true);
  addLocalBox(g, 22.0, upperH, 14.3, +w * 0.5 - 11.0, plinthH + upperH * 0.5, d * 0.5 - 7.15, facadeMat, true, true);
  addLocalBox(g, w + 0.5, 0.32, d + 0.5, 0, plinthH + 0.12, 0, trimMat, false, true);
  addLocalBox(g, w + 0.7, 0.36, 17.1, 0, mainTopY - 0.14, -d * 0.5 + 8.25, trimMat, true, true);

  // Setback penthouse terrace floor
  addLocalBox(g, w - 5.0, 2.9, 12.2, 0, mainTopY + 1.45, -d * 0.5 + 8.2, facadeMat, true, true);
  addLocalBox(g, w - 4.4, 0.3, 12.8, 0, h + 0.1, -d * 0.5 + 8.2, roofMat, false, true);
  addLocalBox(g, 22.4, 0.32, 14.7, -w * 0.5 + 11.0, mainTopY + 0.12, d * 0.5 - 7.15, roofMat, false, true);
  addLocalBox(g, 22.4, 0.32, 14.7, +w * 0.5 - 11.0, mainTopY + 0.12, d * 0.5 - 7.15, roofMat, false, true);

  // Continuous horizontal balcony ribbons facing Piazza Verga
  const ribbonW = w - 2.0;
  for (let fl = 0; fl < 3; fl++) {
    const by = plinthH + 0.75 + fl * 3.45;
    addLocalBox(g, ribbonW, 0.2, 1.05, 0, by, -d * 0.5 - 0.5, trimMat, true, true);
    addLocalBox(g, ribbonW - 0.1, 0.08, 0.06, 0, by + 0.92, -d * 0.5 - 0.96, modernRailMat, false, false);
  }

  staticGroup.add(g);

  colliders.push(
    transformLocalCollider({ minX: -w * 0.5, maxX: w * 0.5, minZ: -d * 0.5, maxZ: d * 0.5 }, frame),
  );
}

export interface CorsoItaliaHandle {
  facadeMats: THREE.MeshStandardMaterial[];
  lampMats: THREE.MeshStandardMaterial[];
}

/**
 * Builds the 1:1 OSM-aligned monumental Piazza Trento (twin tree islands & Chiosco Tropicana),
 * Piazza Giovanni Verga Esedra Sud (Fontana dei Malavoglia, 4 garden bosques, twin terracotta promenades),
 * Esedra Nord (Piazzale Tribunale & Statue of Justice), Palazzo di Giustizia, Hotel Excelsior,
 * and Piazza Europa coastal date palms.
 */
export function buildCorsoItaliaCorridor(
  staticGroup: THREE.Group,
  colliders: AABB[],
  circles: CircleCollider[],
  sidewalkY: number,
): CorsoItaliaHandle {
  void sidewalkY;
  const rng = mulberry32(20260920);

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

  const terracottaPromenadeMat = new THREE.MeshStandardMaterial({
    color: 0xb97c6d,
    roughnessMap: withRepeat(makePlazaRoughnessMap(), 4, 4),
    normalMap: withRepeat(makePlazaNormalMap(), 4, 4),
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughness: 0.92,
    metalness: 0,
  });

  const grassTex = makeGrassTexture();
  grassTex.repeat.set(3, 3);
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x35693c, roughness: 0.92 });
  const chioscoRoofMat = new THREE.MeshStandardMaterial({ color: 0x25563b, roughness: 0.82 });

  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe4dccb, roughness: 0.8 });
  const modernPlinthMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.82 });
  const shopGlassMat = new THREE.MeshStandardMaterial({ color: 0x203240, roughness: 0.22, metalness: 0.38 });
  shopGlassMat.userData.excludeFromGtao = true;
  const modernRailMat = new THREE.MeshStandardMaterial({ color: 0x4b4f56, roughness: 0.42, metalness: 0.52 });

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

  const shadeTrees: ShadeTreeSpec[] = [];
  const historicLamps: { x: number; z: number; y: number }[] = [];

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. PIAZZA TRENTO — Real 1:1 Twin Tree Islands + Chiosco Tropicana
  //    Flanking central Viale XX Settembre (WAY 23792614) & N/S service lanes
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const trGroup = new THREE.Group();
    trGroup.position.set(TRENTO_FRAME.originX, 0, TRENTO_FRAME.originZ);
    trGroup.rotation.y = TRENTO_FRAME.yaw;

    const islandTopY = PAVE_Y + 0.08; // Matches trentoVergaGroundHeight = PAVE_Y + 0.08

    // Both oblong pedestrian tree islands from exact OSM polygons
    for (const [idx, poly] of [
      PIAZZA_TRENTO_NORTH_ISLAND_POLYGON,
      PIAZZA_TRENTO_SOUTH_ISLAND_POLYGON,
    ].entries()) {
      const slabGeo = buildFramePolyExtrude(poly, TRENTO_FRAME, islandTopY, 0.1);
      const slab = new THREE.Mesh(slabGeo, travertineMat);
      slab.receiveShadow = true;
      trGroup.add(slab);

      const isNorth = idx === 0;
      const midLz = isNorth ? -10.7 : 10.5;
      const bedSign = isNorth ? -1 : 1;

      // Basalt lava-stone inner border strip along Viale XX Settembre curb
      addLocalBox(trGroup, 68.4, 0.02, 0.85, -0.4, islandTopY + 0.01, midLz - bedSign * 4.5, lavaPlazaMat, false, true);
      // Landscaped grass beds flanking central walkway
      for (const bx of [-22.5, -0.5, +21.5]) {
        if (!isNorth && Math.abs(bx - TRENTO_CHIOSCO_LOCAL.lx) < 11.0) continue;
        addLocalBox(trGroup, 14.5, 0.12, 3.4, bx, islandTopY + 0.06, midLz + bedSign * 2.2, curbMat, false, true);
        addLocalBox(trGroup, 13.8, 0.14, 2.8, bx, islandTopY + 0.07, midLz + bedSign * 2.2, grassMat, false, true);
        addLocalBox(trGroup, 13.0, 0.36, 0.38, bx, islandTopY + 0.24, midLz + bedSign * 3.5, hedgeMat, true, true);
      }

      // Shade tree rows along both Piazza Trento islands (preserving clear sightline around Chiosco Tropicana)
      for (const tx of [-30.0, -18.5, -7.0, 5.5, 17.5, 29.0]) {
        const tz = midLz - bedSign * 1.4;
        if (
          !isNorth &&
          Math.hypot(tx - TRENTO_CHIOSCO_LOCAL.lx, tz - TRENTO_CHIOSCO_LOCAL.lz) < 4.6
        ) {
          continue;
        }
        const wp = localToWorld(tx, tz, TRENTO_FRAME);
        shadeTrees.push({
          x: wp.x,
          z: wp.z,
          baseY: islandTopY,
          scale: 0.96 + rng() * 0.2,
          tint: rng(),
          yaw: rng() * Math.PI * 2,
          frameYaw: TRENTO_FRAME.yaw,
        });
      }

      // Benches on both tree islands
      for (const bx of [-24.0, 0.0, +22.0]) {
        if (!isNorth && Math.abs(bx - TRENTO_CHIOSCO_LOCAL.lx) < 6.0) continue;
        const bench = new THREE.Group();
        bench.position.set(bx, islandTopY, midLz + bedSign * 0.2);
        bench.rotation.y = isNorth ? Math.PI : 0;
        addLocalBox(bench, 2.1, 0.14, 0.58, 0, 0.52, 0, woodMat, true, true);
        addLocalBox(bench, 2.1, 0.44, 0.12, 0, 0.92, -0.24, woodMat, true, true);
        addLocalBox(bench, 0.12, 0.52, 0.5, -0.82, 0.26, 0, ironMat, false, true);
        addLocalBox(bench, 0.12, 0.52, 0.5, 0.82, 0.26, 0, ironMat, false, true);
        trGroup.add(bench);
      }
    }

    // Real 1:1 Chiosco Tropicana on South tree island (OSM WAY 410132487)
    buildChioscoPiazzaTrento(
      trGroup,
      TRENTO_CHIOSCO_LOCAL.lx,
      islandTopY,
      TRENTO_CHIOSCO_LOCAL.lz,
      travertineStoneMat,
      ironMat,
      glassPanelMat,
      chioscoRoofMat,
      lampGlassMat,
    );
    const chWorld = localToWorld(TRENTO_CHIOSCO_LOCAL.lx, TRENTO_CHIOSCO_LOCAL.lz, TRENTO_FRAME);
    circles.push({ x: chWorld.x, z: chWorld.z, r: 2.35 });

    // Modern AMTS glass bus shelter on South island
    buildBusShelter(trGroup, -26.5, islandTopY, 7.2, modernPoleMat, glassPanelMat, woodMat);

    // Classic 5-globe Liberty candelabras at the 4 ends of Piazza Trento islands
    for (const cx of [-32.5, +31.8]) {
      for (const cz of [-10.7, +10.5]) {
        const cPt = localToWorld(cx, cz, TRENTO_FRAME);
        const cand = new THREE.Group();
        cand.position.set(cx, islandTopY, cz);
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
        trGroup.add(cand);
        historicLamps.push({ x: cPt.x, z: cPt.z, y: islandTopY });
      }
    }

    staticGroup.add(trGroup);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. PIAZZA GIOVANNI VERGA — ESEDRA SUD (Malavoglia) & ESEDRA NORD (Tribunale)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const vgGroup = new THREE.Group();
    vgGroup.position.set(VERGA_FRAME.originX, 0, VERGA_FRAME.originZ);
    vgGroup.rotation.y = VERGA_FRAME.yaw;

    const southY = PAVE_Y + 0.04;
    const northY = PAVE_Y + 0.02;

    // 2A. Exact Esedra Sud travertine & lava-stone esplanade (inside the 4 real perimeter streets)
    const southGeo = buildFramePolyExtrude(PIAZZA_VERGA_SOUTH_POLYGON, VERGA_FRAME, southY, 0.08);
    const southMesh = new THREE.Mesh(southGeo, travertineMat);
    southMesh.receiveShadow = true;
    vgGroup.add(southMesh);

    // Basalt geometric ring border framing the central fountain court
    addLocalBox(vgGroup, 76.0, 0.02, 1.8, -0.5, southY + 0.01, -24.5, lavaPlazaMat, false, true);
    addLocalBox(vgGroup, 76.0, 0.02, 1.8, -0.5, southY + 0.01, +24.5, lavaPlazaMat, false, true);
    addLocalBox(vgGroup, 1.8, 0.02, 47.2, -37.6, southY + 0.01, 0, lavaPlazaMat, false, true);
    addLocalBox(vgGroup, 1.8, 0.02, 47.2, +36.6, southY + 0.01, 0, lavaPlazaMat, false, true);

    // Twin parallel terracotta-rose promenade strips N & S of Fontana dei Malavoglia
    addLocalBox(vgGroup, 68.0, 0.022, 4.4, -0.5, southY + 0.012, -16.2, terracottaPromenadeMat, false, true);
    addLocalBox(vgGroup, 68.0, 0.022, 4.4, -0.5, southY + 0.012, +16.2, terracottaPromenadeMat, false, true);

    // Four authentic OSM green tree bosques (WAYs 52434719/20/21/25) + dense shade groves
    for (const bedPoly of PIAZZA_VERGA_GARDEN_BEDS) {
      const curbGeo = buildFramePolyExtrude(bedPoly, VERGA_FRAME, southY + 0.22, 0.1);
      const curbMesh = new THREE.Mesh(curbGeo, curbMat);
      curbMesh.receiveShadow = true;
      vgGroup.add(curbMesh);

      // Compute centroid & local bounds for inset grass pad + two-column dense Ficus grove
      let minLx = Infinity, maxLx = -Infinity, minLz = Infinity, maxLz = -Infinity;
      for (const [wx, wz] of bedPoly) {
        const lp = worldToLocal(wx, wz, VERGA_FRAME);
        if (lp.lx < minLx) minLx = lp.lx;
        if (lp.lx > maxLx) maxLx = lp.lx;
        if (lp.lz < minLz) minLz = lp.lz;
        if (lp.lz > maxLz) maxLz = lp.lz;
      }
      const bedW = Math.max(4, maxLx - minLx - 1.2);
      const bedD = Math.max(4, maxLz - minLz - 1.2);
      const bedCx = (minLx + maxLx) * 0.5;
      const bedCz = (minLz + maxLz) * 0.5;
      addLocalBox(vgGroup, bedW, 0.06, bedD, bedCx, southY + 0.23, bedCz, grassMat, false, true);

      const nCols = 2;
      const nRows = 3;
      for (let ic = 0; ic < nCols; ic++) {
        for (let ir = 0; ir < nRows; ir++) {
          const lx = minLx + 2.6 + ((ic + 0.3) / nCols) * (maxLx - minLx - 4.4);
          const lz = minLz + 2.6 + ((ir + 0.25) / nRows) * (maxLz - minLz - 4.2);
          const wp = localToWorld(lx, lz, VERGA_FRAME);
          shadeTrees.push({
            x: wp.x,
            z: wp.z,
            baseY: southY + 0.24,
            scale: 1.05 + rng() * 0.22,
            tint: rng(),
            yaw: rng() * Math.PI * 2,
            frameYaw: VERGA_FRAME.yaw,
          });
        }
      }
    }

    // Fontana dei Malavoglia centered cleanly at VERGA_FRAME origin (0, 0) = FONTANA_MALAVOGLIA_CENTER
    buildFontanaMalavoglia(
      vgGroup,
      0,
      southY,
      0,
      travertineStoneMat,
      ironMat,
      fountainWaterMat,
      bronzeMat,
      sprayMat,
    );
    circles.push({ x: FONTANA_MALAVOGLIA_CENTER.x, z: FONTANA_MALAVOGLIA_CENTER.z, r: 8.35 });

    // 2B. Esedra Nord — Piazzale del Tribunale forecourt strictly north of Corso Italia
    const northGeo = buildFramePolyExtrude(PIAZZA_VERGA_FORECOURT_POLYGON, VERGA_FRAME, northY, 0.08);
    const northMesh = new THREE.Mesh(northGeo, travertineMat);
    northMesh.receiveShadow = true;
    vgGroup.add(northMesh);

    // Subtle basalt cross-ribs + twin lateral parterres framing the central steps of Palazzo di Giustizia
    addLocalBox(vgGroup, 94.0, 0.02, 1.5, 9.0, northY + 0.01, -73.0, lavaPlazaMat, false, true);
    addLocalBox(vgGroup, 94.0, 0.02, 1.5, 9.0, northY + 0.01, -93.0, lavaPlazaMat, false, true);
    for (const lx of [-28.5, +43.5]) {
      addLocalBox(vgGroup, 14.0, 0.22, 11.0, lx, northY + 0.11, -83.0, curbMat, false, true);
      addLocalBox(vgGroup, 13.0, 0.24, 10.0, lx, northY + 0.12, -83.0, grassMat, false, true);
      addLocalBox(vgGroup, 12.2, 0.42, 0.4, lx, northY + 0.32, -78.2, hedgeMat, true, true);
      for (const dlx of [-3.5, +3.5]) {
        const wp = localToWorld(lx + dlx, -83.0, VERGA_FRAME);
        shadeTrees.push({
          x: wp.x,
          z: wp.z,
          baseY: northY + 0.24,
          scale: 1.0 + rng() * 0.18,
          tint: rng(),
          yaw: rng() * Math.PI * 2,
          frameYaw: VERGA_FRAME.yaw,
        });
      }
    }

    // Bronze Statue of Justice ("La Dea Giustizia") centered on the Tribunale forecourt axis
    const stLocal = worldToLocal(STATUE_JUSTICE_WORLD.x, STATUE_JUSTICE_WORLD.z, VERGA_FRAME);
    const stGroup = new THREE.Group();
    stGroup.position.set(stLocal.lx, northY, stLocal.lz);
    addLocalBox(stGroup, 2.6, 0.34, 2.6, 0, 0.17, 0, lavaPlazaMat, false, true);
    addLocalBox(stGroup, 2.1, 2.45, 2.1, 0, 0.34 + 1.225, 0, travertineStoneMat, true, true);
    addLocalBox(stGroup, 1.75, 0.35, 1.75, 0, 2.96, 0, trimMat, true, true);
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.72, 4.4, 10), bronzeMat);
    robe.position.y = 3.15 + 2.2;
    robe.castShadow = true;
    stGroup.add(robe);
    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.72, 0.62), bronzeMat);
    shoulders.position.y = 7.5;
    shoulders.castShadow = false;
    stGroup.add(shoulders);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), bronzeMat);
    head.position.y = 8.3;
    head.castShadow = false;
    stGroup.add(head);
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.3, 0.1), bronzeMat);
    sword.position.set(-0.78, 8.2, 0.2);
    stGroup.add(sword);
    const scaleBar = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.08), bronzeMat);
    scaleBar.position.set(0.85, 7.8, 0.25);
    stGroup.add(scaleBar);
    vgGroup.add(stGroup);
    circles.push({ x: STATUE_JUSTICE_WORLD.x, z: STATUE_JUSTICE_WORLD.z, r: 1.65 });

    // Historic Verga streetlamps & benches around Fontana dei Malavoglia and Piazzale Tribunale
    for (const [lx, lz] of [
      [-26, -15],
      [+25, -15],
      [-26, +15],
      [+25, +15],
      [-14, -75],
      [+28, -75],
      [-14, -92],
      [+28, -92],
    ] as const) {
      const lp = localToWorld(lx, lz, VERGA_FRAME);
      historicLamps.push({ x: lp.x, z: lp.z, y: lz < -40 ? northY : southY });
    }

    for (const [lx, lz, yawOff] of [
      [-15.5, -13.5, Math.PI * 0.5],
      [+15.5, -13.5, -Math.PI * 0.5],
      [-15.5, +13.5, Math.PI * 0.5],
      [+15.5, +13.5, -Math.PI * 0.5],
      [-16.0, -83.0, Math.PI * 0.5],
      [+31.0, -83.0, -Math.PI * 0.5],
    ] as const) {
      const bench = new THREE.Group();
      bench.position.set(lx, lz < -40 ? northY : southY, lz);
      bench.rotation.y = yawOff;
      addLocalBox(bench, 2.1, 0.14, 0.58, 0, 0.52, 0, woodMat, true, true);
      addLocalBox(bench, 2.1, 0.44, 0.12, 0, 0.92, -0.24, woodMat, true, true);
      addLocalBox(bench, 0.12, 0.52, 0.5, -0.82, 0.26, 0, ironMat, false, true);
      addLocalBox(bench, 0.12, 0.52, 0.5, 0.82, 0.26, 0, ironMat, false, true);
      vgGroup.add(bench);
    }

    staticGroup.add(vgGroup);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2C. COMPLETE CORSO ITALIA SPARTITRAFFICO MEDIANS, VIALE XX SETTEMBRE & METRO ITALIA
  // ═══════════════════════════════════════════════════════════════════════════
  const extraCorsoPalms: { x: number; z: number; baseY: number; scale: number; yaw: number }[] = [];
  {
    const boulevardGroup = new THREE.Group();
    boulevardGroup.name = 'corso-italia-complete-boulevard';

    const buildMedianSide = (spans: readonly [number, number][], uCenter: number, width: number, seedOffset: number) => {
      const mRng = mulberry32(20260401 + seedOffset);
      for (const [sStart, sEnd] of spans) {
        const len = sEnd - sStart;
        if (len < 6.0) continue;
        const midS = (sStart + sEnd) * 0.5;
        const center = corsoOsmPoint(midS, uCenter);

        const island = new THREE.Group();
        island.position.set(center.x, 0, center.z);
        island.rotation.y = CORSO_OSM_YAW_RAD;

        // Raised basalt-curbed planted median (ground height = 0.24 m; no box collider)
        addLocalBox(island, len, 0.24, width, 0, 0.12, 0, curbMat, false, true);
        addLocalBox(island, Math.max(2.0, len - 1.0), 0.26, Math.max(1.2, width - 0.55), 0, 0.13, 0, grassMat, false, true);
        addLocalBox(island, Math.max(1.6, len - 2.2), 0.44, 0.52, 0, 0.44, 0, hedgeMat, true, true);
        boulevardGroup.add(island);

        // Twin-arm LED streetlamps along spartitraffico (~30 m spacing)
        const lampStep = 30.0;
        for (let s = sStart + 8.0; s <= sEnd - 8.0; s += lampStep) {
          const lp = corsoOsmPoint(s, uCenter);
          const lamp = new THREE.Group();
          lamp.position.set(lp.x, 0.24, lp.z);
          lamp.rotation.y = CORSO_OSM_YAW_RAD;
          addLocalBox(lamp, 0.18, 6.2, 0.18, 0, 3.1, 0, modernPoleMat, true, true);
          addLocalBox(lamp, 0.14, 0.12, 2.5, 0, 6.18, 0, modernPoleMat, false, true);
          addLocalBox(lamp, 0.44, 0.11, 0.28, 0, 6.12, -1.12, ledLampMat, false, false);
          addLocalBox(lamp, 0.44, 0.11, 0.28, 0, 6.12, +1.12, ledLampMat, false, false);
          boulevardGroup.add(lamp);
          circles.push({ x: lp.x, z: lp.z, r: 0.22 });
        }

        // Alternating Ficus trees & Washingtonia palms + boulevard benches
        const treeStep = 17.5;
        let idx = 0;
        for (let s = sStart + 5.5; s <= sEnd - 5.5; s += treeStep, idx++) {
          const tp = corsoOsmPoint(s, uCenter);
          if ((idx + seedOffset) % 3 === 1) {
            extraCorsoPalms.push({
              x: tp.x,
              z: tp.z,
              baseY: 0.24,
              scale: 0.94 + mRng() * 0.2,
              yaw: mRng() * Math.PI * 2,
            });
          } else {
            shadeTrees.push({
              x: tp.x,
              z: tp.z,
              baseY: 0.24,
              scale: 0.96 + mRng() * 0.2,
              tint: mRng(),
              yaw: mRng() * Math.PI * 2,
              frameYaw: CORSO_OSM_YAW_RAD,
            });
          }

          if (idx % 2 === 0 && s + 6.5 <= sEnd - 4.0) {
            const bp = corsoOsmPoint(s + 5.5, uCenter);
            const bench = new THREE.Group();
            bench.position.set(bp.x, 0.24, bp.z);
            bench.rotation.y = CORSO_OSM_YAW_RAD;
            addLocalBox(bench, 2.0, 0.12, 0.56, 0, 0.48, 0, woodMat, true, true);
            addLocalBox(bench, 2.0, 0.42, 0.1, 0, 0.82, -0.22, woodMat, true, true);
            addLocalBox(bench, 0.12, 0.48, 0.48, -0.78, 0.24, 0, ironMat, false, true);
            addLocalBox(bench, 0.12, 0.48, 0.48, +0.78, 0.24, 0, ironMat, false, true);
            boulevardGroup.add(bench);
          }
        }
      }
    };

    buildMedianSide(CORSO_NORTH_MEDIAN_SPANS, -7.5, 2.75, 11);
    buildMedianSide(CORSO_SOUTH_MEDIAN_SPANS, +7.2, 2.25, 29);

    // Outer Corso Italia sidewalk modern lamps (u = ±16.8 m along non-cross-street spans)
    for (const [sStart, sEnd] of CORSO_NORTH_MEDIAN_SPANS) {
      for (let s = sStart + 10.0; s <= sEnd - 6.0; s += 32.0) {
        for (const uSide of [-16.8, +16.8]) {
          const lp = corsoOsmPoint(s, uSide);
          const lamp = new THREE.Group();
          lamp.position.set(lp.x, 0.22, lp.z);
          lamp.rotation.y = CORSO_OSM_YAW_RAD;
          addLocalBox(lamp, 0.15, 5.4, 0.15, 0, 2.7, 0, modernPoleMat, true, true);
          addLocalBox(lamp, 0.12, 0.1, 1.3, 0, 5.36, uSide < 0 ? 0.55 : -0.55, modernPoleMat, false, true);
          addLocalBox(lamp, 0.38, 0.1, 0.24, 0, 5.29, uSide < 0 ? 1.1 : -1.1, ledLampMat, false, false);
          boulevardGroup.add(lamp);
        }
      }
    }

    // Viale XX Settembre historic sidewalk Ficus trees & Liberty globes
    const xxRng = mulberry32(19040920);
    for (const [sStart, sEnd] of XX_SETTEMBRE_SIDEWALK_SPANS) {
      for (let s = sStart + 4.0; s <= sEnd - 4.0; s += 16.0) {
        for (const uSide of [-7.2, +7.2]) {
          const tp = corsoOsmPoint(s, uSide);
          shadeTrees.push({
            x: tp.x,
            z: tp.z,
            baseY: 0.22,
            scale: 0.92 + xxRng() * 0.18,
            tint: xxRng(),
            yaw: xxRng() * Math.PI * 2,
            frameYaw: CORSO_OSM_YAW_RAD,
          });
        }
      }
      for (let s = sStart + 10.0; s <= sEnd - 6.0; s += 26.0) {
        for (const uSide of [-6.8, +6.8]) {
          const lp = corsoOsmPoint(s, uSide);
          historicLamps.push({ x: lp.x, z: lp.z, y: 0.22 });
        }
      }
    }

    // Metro Italia (FCE) twin glass & anthracite-steel canopies + glowing red 'M' totems
    const metroRedMat = new THREE.MeshStandardMaterial({
      color: 0xd92626,
      roughness: 0.32,
      emissive: 0xc91e1e,
      emissiveIntensity: 1.35,
    });
    const metroLetterMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      emissive: 0xfff6e5,
      emissiveIntensity: 0.9,
    });
    for (const pad of METRO_ITALIA_PLAZAS) {
      const metro = new THREE.Group();
      metro.position.set(pad.x, 0.22, pad.z);
      metro.rotation.y = pad.yaw;

      // Travertine entrance apron + balustrade rails (open front & sides for smooth walking)
      addLocalBox(metro, 5.2, 0.08, 3.0, 0, 0.04, 0, travertineStoneMat, false, true);
      addLocalBox(metro, 4.4, 0.95, 0.1, 0, 0.52, -1.3, modernRailMat, true, true);
      addLocalBox(metro, 0.1, 0.95, 2.5, -2.15, 0.52, -0.05, modernRailMat, true, true);
      addLocalBox(metro, 0.1, 0.95, 2.5, +2.15, 0.52, -0.05, modernRailMat, true, true);

      // 4 steel support columns + cantilevered glass roof
      for (const [px, pz] of [[-2.05, -1.2], [2.05, -1.2], [-2.05, 1.0], [2.05, 1.0]] as const) {
        addLocalBox(metro, 0.16, 3.15, 0.16, px, 1.6, pz, modernPoleMat, true, true);
        const worldPostX = pad.x + px * Math.cos(pad.yaw) + pz * Math.sin(pad.yaw);
        const worldPostZ = pad.z - px * Math.sin(pad.yaw) + pz * Math.cos(pad.yaw);
        circles.push({ x: worldPostX, z: worldPostZ, r: 0.22 });
      }
      addLocalBox(metro, 5.0, 0.14, 2.9, 0, 3.22, -0.1, modernPoleMat, true, true);
      addLocalBox(metro, 4.7, 0.06, 2.6, 0, 3.28, -0.1, glassPanelMat, false, false);

      // Illuminated FCE Metro 'M' totem pylon
      const totemX = -2.85;
      addLocalBox(metro, 0.24, 3.8, 0.24, totemX, 1.9, 0.9, modernPoleMat, true, true);
      addLocalBox(metro, 0.86, 0.86, 0.26, totemX, 3.65, 0.9, metroRedMat, false, false);
      addLocalBox(metro, 0.12, 0.52, 0.28, totemX - 0.2, 3.65, 0.9, metroLetterMat, false, false);
      addLocalBox(metro, 0.12, 0.52, 0.28, totemX + 0.2, 3.65, 0.9, metroLetterMat, false, false);
      addLocalBox(metro, 0.28, 0.26, 0.28, totemX, 3.74, 0.9, metroLetterMat, false, false);
      const totemWX = pad.x + totemX * Math.cos(pad.yaw) + 0.9 * Math.sin(pad.yaw);
      const totemWZ = pad.z - totemX * Math.sin(pad.yaw) + 0.9 * Math.cos(pad.yaw);
      circles.push({ x: totemWX, z: totemWZ, r: 0.32 });

      boulevardGroup.add(metro);
    }

    staticGroup.add(boulevardGroup);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. COMPOSITE INSTANCED SHADE TREES (TRENTO & VERGA) + PIAZZA EUROPA & CORSO PALMS
  // ═══════════════════════════════════════════════════════════════════════════
  if (shadeTrees.length > 0) {
    const n = shadeTrees.length;
    const pitRimGeo = new THREE.BoxGeometry(1.95, 0.14, 1.95);
    const pitSoilGeo = new THREE.BoxGeometry(1.55, 0.09, 1.55);
    const pitRimMat = new THREE.MeshStandardMaterial({ color: 0x4b4c52, roughness: 0.92 });
    const pitSoilMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.98 });
    const pitRimInst = new THREE.InstancedMesh(pitRimGeo, pitRimMat, n);
    const pitSoilInst = new THREE.InstancedMesh(pitSoilGeo, pitSoilMat, n);

    const natureCollector = getActiveCityNatureCollector();
    if (natureCollector) {
      const glbTints = [0xe8f6dc, 0xdcf0cc, 0xf2fae4, 0xd2e8b8, 0xe2f2d2, 0xcce2b4];
      shadeTrees.forEach((t, i) => {
        const baseY = t.baseY;
        const sc = t.scale;

        _euler.set(0, t.frameYaw, 0);
        _quat.setFromEuler(_euler);
        _scale.set(1, 1, 1);
        _pos.set(t.x, baseY + 0.06, t.z);
        _mat4.compose(_pos, _quat, _scale);
        pitRimInst.setMatrixAt(i, _mat4);

        _pos.set(t.x, baseY + 0.09, t.z);
        _mat4.compose(_pos, _quat, _scale);
        pitSoilInst.setMatrixAt(i, _mat4);

        const idx = Math.floor(t.tint * glbTints.length) % glbTints.length;
        natureCollector.addTreeByHeight(
          'broadleaf',
          t.x,
          baseY + 0.12,
          t.z,
          7.6 * sc,
          t.yaw,
          t.tint + i * 0.13,
          glbTints[idx],
        );
        circles.push({ x: t.x, z: t.z, r: 0.42 });
      });

      for (const im of [pitRimInst, pitSoilInst]) {
        im.frustumCulled = false;
        im.receiveShadow = true;
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere();
        staticGroup.add(im);
      }
    } else {
      const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 3.35, 7);
      const branchGeo = new THREE.CylinderGeometry(0.085, 0.14, 1.65, 6);
      const crownInnerGeo = new THREE.IcosahedronGeometry(1.18, 1);
      crownInnerGeo.translate(0, 1.2, 0);
      const crownClusterGeo = createBoulevardCrownClusterGeo();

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

      const trunkInst = new THREE.InstancedMesh(trunkGeo, barkMat, n);
      const branchAInst = new THREE.InstancedMesh(branchGeo, barkMat, n);
      const branchBInst = new THREE.InstancedMesh(branchGeo, barkMat, n);
      const crownInnerInst = new THREE.InstancedMesh(crownInnerGeo, foliageInnerMat, n);
      const crownMainInst = new THREE.InstancedMesh(crownClusterGeo, foliageMat, n);
      const crownLobeAInst = new THREE.InstancedMesh(crownClusterGeo, foliageMat, n);
      const crownLobeBInst = new THREE.InstancedMesh(crownClusterGeo, foliageMat, n);

      const allTreeInsts = [
        pitRimInst,
        pitSoilInst,
        trunkInst,
        branchAInst,
        branchBInst,
        crownInnerInst,
        crownMainInst,
        crownLobeAInst,
        crownLobeBInst,
      ];
      for (const im of allTreeInsts) {
        im.frustumCulled = false;
        im.receiveShadow = true;
      }
      trunkInst.castShadow = true;
      crownInnerInst.castShadow = false;
      crownMainInst.castShadow = true;
      crownLobeAInst.castShadow = false;
      crownLobeBInst.castShadow = false;

      const paletteGreens = [0x3c7d46, 0x4b8f50, 0x579e55, 0x35703e, 0x64a85a, 0x48884c];
      const leafTints = [0xebf8e0, 0xdcf2cc, 0xf4fce8, 0xd4ebb8, 0xe4f5d4, 0xcce4b4];

      shadeTrees.forEach((t, i) => {
        const baseY = t.baseY;
        const sc = t.scale;

        _euler.set(0, t.frameYaw, 0);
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
  }

  const palmTrees: { x: number; z: number; baseY: number; scale: number; yaw: number }[] = [
    ...CORSO_TREES.filter((t) => t.kind === 'palm').map((t) => ({
      x: t.x,
      z: t.z,
      baseY: PAVE_Y,
      scale: t.scale,
      yaw: t.yaw,
    })),
    ...extraCorsoPalms,
  ];
  if (palmTrees.length > 0) {
    const pPitMat = new THREE.MeshStandardMaterial({ color: 0xc9c2b2, roughness: 0.88 });
    const palmNatureCol = getActiveCityNatureCollector();
    if (palmNatureCol) {
      const pitInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.05, 1.12, 0.24, 12), pPitMat, palmTrees.length);
      pitInst.receiveShadow = true;
      _quat.identity();
      _scale.set(1, 1, 1);
      for (let i = 0; i < palmTrees.length; i++) {
        const t = palmTrees[i];
        _pos.set(t.x, t.baseY + 0.12, t.z);
        _mat4.compose(_pos, _quat, _scale);
        pitInst.setMatrixAt(i, _mat4);
        palmNatureCol.addTreeByHeight('palm', t.x, t.baseY + 0.16, t.z, 8.6 * t.scale, t.yaw, i * 2.17 + t.x);
        circles.push({ x: t.x, z: t.z, r: 0.45 });
      }
      pitInst.instanceMatrix.needsUpdate = true;
      pitInst.computeBoundingSphere();
      staticGroup.add(pitInst);
    } else {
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
      const frondGeo = createArchedPalmFrondGeo();

      const totalFronds = palmTrees.length * 12;
      const frondInst = new THREE.InstancedMesh(frondGeo, pFrondMat, totalFronds);
      frondInst.frustumCulled = true;
      frondInst.castShadow = false;
      frondInst.receiveShadow = true;

      const palmRootM4 = new THREE.Matrix4();
      const frondLocalM4 = new THREE.Matrix4();
      let frondIdx = 0;

      for (const t of palmTrees) {
        const sc = t.scale;
        const g = new THREE.Group();
        g.position.set(t.x, t.baseY, t.z);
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
        _pos.set(t.x, t.baseY, t.z);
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
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. HISTORIC PLAZA STREETLAMPS
  // ═══════════════════════════════════════════════════════════════════════════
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

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. HERO 1:1 PALAZZO DI GIUSTIZIA (TRIBUNA + 3 COURTYARDS) & HOTEL EXCELSIOR
  // ═══════════════════════════════════════════════════════════════════════════
  const facadeMats: THREE.MeshStandardMaterial[] = [];
  const roofMats: THREE.MeshStandardMaterial[] = [];

  buildPalazzoDiGiustiziaHero(
    staticGroup,
    colliders,
    PAVE_Y,
    travertineStoneMat,
    trimMat,
    shopGlassMat,
    bronzeMat,
    sidewalkMat,
    facadeMats,
    roofMats,
  );

  buildHotelExcelsiorHero(
    staticGroup,
    colliders,
    PAVE_Y,
    travertineStoneMat,
    trimMat,
    shopGlassMat,
    modernPlinthMat,
    modernRailMat,
    facadeMats,
    roofMats,
  );

  void roofMats;

  return {
    facadeMats,
    lampMats: [lampGlassMat, ledLampMat],
  };
}