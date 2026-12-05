import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { PAVE_Y } from '../duomoEtneaLayout';
import { mulberry32 } from '../../utils';
import { applyFoliageWindShader } from '../../graphics/FoliageWind';
import { getActiveCityNatureCollector, pickNatureVariant } from '../natureGlbLoader';
import {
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
} from '../Textures';
import { pointInPolygon2D, type Point2D } from '../orientedFrame';
import {
  CAVOUR_ETNEA_YAW_RAD,
  CHIESA_SANT_AGATA_BORGO_CENTER,
  CHIESA_SS_SACRAMENTO_BORGO_CENTER,
  CHIESA_SS_SACRAMENTO_BORGO_YAW,
  CHIOSCO_AITINA_CENTER,
  CHIOSCO_BORGO_CENTER,
  CHIOSCO_NORD_CENTER,
  FONTANA_CERERE_CENTER,
  PIAZZA_CAVOUR_ETNEA_EAST_STRIP_POLYGON,
  PIAZZA_CAVOUR_GARDEN_BEDS,
  PIAZZA_CAVOUR_GARDEN_POLYGON,
  PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER,
  PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER,
  PIAZZA_CAVOUR_SOUTH_PARKING_POLYGON,
} from './piazzaCavourLayout';

export interface PiazzaCavourResult {
  group: THREE.Group;
  colliders: AABB[];
  circleColliders: CircleCollider[];
  lampLights: { x: number; y: number; z: number; color: number; intensity: number; distance: number }[];
}

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

function withRepeat(tex: THREE.CanvasTexture, rx: number, ry: number): THREE.CanvasTexture {
  const cloned = tex.clone();
  cloned.colorSpace = tex.colorSpace;
  cloned.wrapS = THREE.RepeatWrapping;
  cloned.wrapT = THREE.RepeatWrapping;
  cloned.repeat.set(rx, ry);
  cloned.needsUpdate = true;
  return cloned;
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
  castShadow = false,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(UNIT_BOX, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

/**
 * Extrude an exact 2D world polygon into a flat slab from y=0..height with world-meter UVs.
 */
function buildWorldPolyExtrude(
  worldPoly: readonly Point2D[],
  height: number,
  uvScale = 0.08,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < worldPoly.length; i++) {
    const [wx, wz] = worldPoly[i];
    if (i === 0) shape.moveTo(wx, -wz);
    else shape.lineTo(wx, -wz);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(-Math.PI * 0.5);
  const uv = geo.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * uvScale, uv.getY(i) * uvScale);
    }
    uv.needsUpdate = true;
  }
  return geo;
}

/**
 * Build a raised perimeter stone curb following a closed 2D world polygon.
 */
function buildPolyCurb(
  worldPoly: readonly Point2D[],
  baseY: number,
  curbH: number,
  curbW: number,
  mat: THREE.Material,
  parent: THREE.Object3D,
): void {
  const n = worldPoly.length;
  for (let i = 0; i < n; i++) {
    const [ax, az] = worldPoly[i];
    const [bx, bz] = worldPoly[(i + 1) % n];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.25) continue;
    const m = new THREE.Mesh(UNIT_BOX, mat);
    m.scale.set(len + curbW * 0.45, curbH, curbW);
    m.position.set((ax + bx) * 0.5, baseY + curbH * 0.5, (az + bz) * 0.5);
    m.rotation.y = -Math.atan2(dz, dx);
    m.castShadow = false;
    m.receiveShadow = true;
    parent.add(m);
  }
}

/**
 * Build curved translucent water arc tube between two local 3D points.
 */
function buildWaterArc(
  start: THREE.Vector3,
  end: THREE.Vector3,
  peakBoost: number,
  radius: number,
  mat: THREE.Material,
): THREE.Mesh {
  const mid = start.clone().lerp(end, 0.5);
  mid.y = Math.max(start.y, end.y) + peakBoost;
  const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
  const geo = new THREE.TubeGeometry(curve, 12, radius, 6, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

/**
 * Create a painted fascia sign canvas texture for the historic Chiosco del Borgo.
 */
function makeChioscoSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#183b2c';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = '#d9b566';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 84);
  ctx.strokeStyle = '#efe2c0';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(12, 12, 488, 72);
  ctx.fillStyle = '#f5e4b3';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHIOSCO DEL BORGO', 256, 38);
  ctx.fillStyle = '#d5c69a';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('SELTZ · LIMONE E SALE · SCIROPPI ARTIGIANALI', 256, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create a clock-face canvas texture for the bell tower of Chiesa di Sant'Agata al Borgo.
 */
function makeClockDialTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2ece0';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#33302c';
  ctx.lineWidth = 8;
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#252320';
    ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    ctx.stroke();
  }
  ctx.strokeStyle = '#1b1917';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + 44, 128 - 46);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 - 18, 128 - 76);
  ctx.stroke();
  ctx.fillStyle = '#c8a24a';
  ctx.beginPath();
  ctx.arc(128, 128, 7, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Create a striped green-and-cream Liberty awning texture for the kiosk.
 */
function makeAwningTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const stripes = 8;
  const sw = c.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1d5139' : '#f2ead7';
    ctx.fillRect(i * sw, 0, sw, c.height);
  }
  ctx.fillStyle = '#d4b263';
  ctx.fillRect(0, c.height - 10, c.width, 10);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-detail procedural 1:1 builder for Piazza Cavour (Il Borgo), Catania:
 *   - Trapezoidal travertine garden + 8 real OSM lawn beds + basalt curbs & iron garden rails
 *   - Sculpted Fontana di Cerere ('a Tapallara, 1757) with 4 masks, 4 shell bowls, 4 dolphins & statue of Ceres
 *   - Sculpted South Circular Piazzetta Fountain + North Ornamental Baroque Urn
 *   - Historic Cataniote Liberty Chiosco Bar del Borgo (marble seltz counter, bottle shelves, pagoda roof, terrace)
 *   - Blooming purple Jacaranda trees, monumental gnarled Ficus/Pepper trees, Washingtonia palms, oleanders & agaves
 *   - Dedicated 3D Hero Churches: Chiesa di Sant'Agata al Borgo (N) & Chiesa del SS. Sacramento al Borgo (SE)
 *   - Ordered walkable/drivable South Parking Apron & Via Etnea East Diagonal Parking Strip with parked cars
 */
export function buildPiazzaCavour(): PiazzaCavourResult {
  const group = new THREE.Group();
  group.name = 'PiazzaCavourBorgo1to1';

  const colliders: AABB[] = [];
  const circleColliders: CircleCollider[] = [];
  const lampLights: { x: number; y: number; z: number; color: number; intensity: number; distance: number }[] = [];
  const rng = mulberry32(17570518); // Year Fontana di Cerere was sculpted (1757)

  const gardenY = PAVE_Y + 0.06;
  const eastStripY = PAVE_Y + 0.04;
  const southParkY = PAVE_Y - 0.02;

  // ── Shared PBR Materials ──
  const plazaTex = makePlazaTexture();
  const plazaNorm = makePlazaNormalMap();
  const plazaRough = makePlazaRoughnessMap();

  const lavaTex = makeLavaStoneTexture();
  const lavaNorm = makeLavaStoneNormalMap();
  const lavaRough = makeLavaStoneRoughnessMap();

  const sidewalkTex = makeSidewalkTexture();
  const sidewalkNorm = makeSidewalkNormalMap();
  const sidewalkRough = makeSidewalkRoughnessMap();

  const grassTex = makeGrassTexture();
  const roofTex = makeRoofTexture('#b96846');
  const roofNorm = makeRoofNormalMap();
  const roofRough = makeRoofRoughnessMap();

  const travertinePaveMat = new THREE.MeshStandardMaterial({
    color: 0xe2dacb,
    map: plazaTex,
    normalMap: plazaNorm,
    roughnessMap: plazaRough,
    roughness: 0.84,
    metalness: 0.02,
  });

  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xd0c9bc,
    map: sidewalkTex,
    normalMap: sidewalkNorm,
    roughnessMap: sidewalkRough,
    roughness: 0.88,
    metalness: 0.03,
  });

  const lavaMat = new THREE.MeshStandardMaterial({
    color: 0x4b4a4d,
    map: withRepeat(lavaTex, 2, 2),
    normalMap: withRepeat(lavaNorm, 2, 2),
    roughnessMap: withRepeat(lavaRough, 2, 2),
    roughness: 0.88,
    metalness: 0.06,
  });

  const darkLavaMat = new THREE.MeshStandardMaterial({
    color: 0x353438,
    roughness: 0.86,
    metalness: 0.08,
  });

  const lawnMat = new THREE.MeshStandardMaterial({
    color: 0x4f7d3a,
    map: withRepeat(grassTex, 3, 3),
    roughness: 0.94,
    metalness: 0.0,
  });

  const lawnInnerMat = new THREE.MeshStandardMaterial({
    color: 0x5c8b42,
    map: withRepeat(grassTex, 2, 2),
    roughness: 0.92,
    metalness: 0.0,
  });

  const carraraMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xf4f0e8,
    roughness: 0.36,
    metalness: 0.04,
  });

  const agedMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xe5dfd2,
    roughness: 0.52,
    metalness: 0.04,
  });

  const comisoStoneMat = new THREE.MeshStandardMaterial({
    color: 0xebe3d3,
    roughness: 0.68,
    metalness: 0.03,
  });

  const warmPlasterMat = new THREE.MeshStandardMaterial({
    color: 0xe7d9c2,
    roughness: 0.82,
    metalness: 0.02,
  });

  const palePlasterMat = new THREE.MeshStandardMaterial({
    color: 0xefe9dc,
    roughness: 0.78,
    metalness: 0.02,
  });

  const roofTileMat = new THREE.MeshStandardMaterial({
    color: 0xb96846,
    map: withRepeat(roofTex, 3, 3),
    normalMap: withRepeat(roofNorm, 3, 3),
    roughnessMap: withRepeat(roofRough, 3, 3),
    roughness: 0.84,
    metalness: 0.04,
  });

  const wroughtIronMat = new THREE.MeshStandardMaterial({
    color: 0x202527,
    roughness: 0.42,
    metalness: 0.78,
  });

  const heritageGreenMat = new THREE.MeshStandardMaterial({
    color: 0x1c4a35,
    roughness: 0.46,
    metalness: 0.28,
  });

  const kioskCreamMat = new THREE.MeshStandardMaterial({
    color: 0xf1e8d4,
    roughness: 0.55,
    metalness: 0.06,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd5af53,
    roughness: 0.25,
    metalness: 0.88,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x5c4b34,
    roughness: 0.42,
    metalness: 0.72,
  });

  const timberBenchMat = new THREE.MeshStandardMaterial({
    color: 0x6f4729,
    roughness: 0.72,
    metalness: 0.05,
  });

  const darkOakMat = new THREE.MeshStandardMaterial({
    color: 0x3b2618,
    roughness: 0.74,
    metalness: 0.06,
  });

  const kioskGlassMat = new THREE.MeshStandardMaterial({
    color: 0x9ec4d4,
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.44,
  });

  const waterSurfaceMat = new THREE.MeshStandardMaterial({
    color: 0x3aa7b8,
    emissive: 0x103844,
    emissiveIntensity: 0.28,
    roughness: 0.12,
    metalness: 0.18,
    transparent: true,
    opacity: 0.84,
  });

  const waterJetMat = new THREE.MeshStandardMaterial({
    color: 0xdcf4f8,
    emissive: 0x6cb8c8,
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.72,
  });

  const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xfff5dc,
    emissive: 0xffd58a,
    emissiveIntensity: 0.95,
    roughness: 0.22,
    metalness: 0.0,
  });

  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x34363a,
    roughness: 0.92,
    metalness: 0.03,
  });

  const stripeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe6e4de,
    roughness: 0.85,
    metalness: 0.02,
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. TRAPEZOIDAL GARDEN PAVING, 3 CIRCULAR PIAZZETTE & 8 EXACT OSM LAWN BEDS
  // ═══════════════════════════════════════════════════════════════════════════
  const gardenSlabGeo = buildWorldPolyExtrude(PIAZZA_CAVOUR_GARDEN_POLYGON, gardenY, 0.09);
  const gardenSlab = new THREE.Mesh(gardenSlabGeo, travertinePaveMat);
  gardenSlab.receiveShadow = true;
  group.add(gardenSlab);
  buildPolyCurb(PIAZZA_CAVOUR_GARDEN_POLYGON, gardenY - 0.05, 0.12, 0.34, lavaMat, group);

  // Decorative circular paving rings at the 3 curvilinear nodes
  const addCircularPiazzettaAccent = (cx: number, cz: number, outerR: number, innerR: number) => {
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(innerR, outerR, 40),
      sidewalkMat,
    );
    outerRing.rotation.x = -Math.PI * 0.5;
    outerRing.position.set(cx, gardenY + 0.015, cz);
    outerRing.receiveShadow = true;
    group.add(outerRing);

    const lavaTrim = new THREE.Mesh(
      new THREE.RingGeometry(outerR - 0.32, outerR + 0.04, 40),
      lavaMat,
    );
    lavaTrim.rotation.x = -Math.PI * 0.5;
    lavaTrim.position.set(cx, gardenY + 0.022, cz);
    lavaTrim.receiveShadow = true;
    group.add(lavaTrim);
  };

  addCircularPiazzettaAccent(FONTANA_CERERE_CENTER.x, FONTANA_CERERE_CENTER.z, 13.5, 8.2);
  addCircularPiazzettaAccent(PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.x, PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.z, 6.4, 2.3);
  addCircularPiazzettaAccent(PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER.x, PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER.z, 6.8, 2.1);

  // 8 Exact OSM Garden Beds + lava curbs + delicate perimeter iron posts
  const railPostPositions: { x: number; z: number }[] = [];
  PIAZZA_CAVOUR_GARDEN_BEDS.forEach((bedPoly, idx) => {
    const isSmallCenter = idx >= 6;
    const isRingBed = idx === 2 || idx === 3;
    const bedH = isSmallCenter ? 0.18 : 0.14;
    const bedGeo = buildWorldPolyExtrude(bedPoly, bedH, 0.14);
    const bedMesh = new THREE.Mesh(bedGeo, isRingBed ? lawnInnerMat : lawnMat);
    bedMesh.position.y = gardenY + 0.01;
    bedMesh.receiveShadow = true;
    group.add(bedMesh);

    buildPolyCurb(bedPoly, gardenY, bedH + 0.06, isSmallCenter ? 0.22 : 0.28, lavaMat, group);

    // Collect wrought-iron garden fence stanchions along the 4 large quadrant beds & central ring
    if (idx < 6) {
      for (let i = 0; i < bedPoly.length; i++) {
        const [ax, az] = bedPoly[i];
        const [bx, bz] = bedPoly[(i + 1) % bedPoly.length];
        const segLen = Math.hypot(bx - ax, bz - az);
        const steps = Math.max(1, Math.floor(segLen / 3.2));
        for (let s = 0; s < steps; s++) {
          const t = s / steps;
          railPostPositions.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t });
        }
        // Horizontal iron rail bar between vertices
        if (segLen >= 0.6) {
          const rail = new THREE.Mesh(UNIT_BOX, wroughtIronMat);
          rail.scale.set(segLen, 0.032, 0.032);
          rail.position.set((ax + bx) * 0.5, gardenY + bedH + 0.36, (az + bz) * 0.5);
          rail.rotation.y = -Math.atan2(bz - az, bx - ax);
          group.add(rail);
        }
      }
    }
  });

  // Instanced low wrought-iron garden fence posts around the beds
  if (railPostPositions.length > 0) {
    const postGeo = new THREE.CylinderGeometry(0.028, 0.034, 0.44, 6);
    const postIM = new THREE.InstancedMesh(postGeo, wroughtIronMat, railPostPositions.length);
    const dm = new THREE.Object3D();
    railPostPositions.forEach((p, i) => {
      dm.position.set(p.x, gardenY + 0.34, p.z);
      dm.rotation.set(0, 0, 0);
      dm.scale.set(1, 1, 1);
      dm.updateMatrix();
      postIM.setMatrixAt(i, dm.matrix);
    });
    postIM.instanceMatrix.needsUpdate = true;
    group.add(postIM);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. SCULPTED FONTANA DI CERERE ('a Tapallara, 1757) — CENTRAL HERO FOUNTAIN
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const cerere = new THREE.Group();
    cerere.position.set(FONTANA_CERERE_CENTER.x, gardenY, FONTANA_CERERE_CENTER.z);
    group.add(cerere);

    // 3-step octagonal lava-stone & marble plinth
    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(4.55, 4.7, 0.22, 8), lavaMat);
    step1.position.y = 0.11;
    step1.receiveShadow = true;
    cerere.add(step1);

    const step2 = new THREE.Mesh(new THREE.CylinderGeometry(4.15, 4.28, 0.22, 8), comisoStoneMat);
    step2.position.y = 0.33;
    step2.receiveShadow = true;
    cerere.add(step2);

    // Scalloped octagonal Carrara marble ground basin (Lathe profile)
    const basinProfile = [
      new THREE.Vector2(3.18, 0.44),
      new THREE.Vector2(3.62, 0.44),
      new THREE.Vector2(3.75, 0.56),
      new THREE.Vector2(3.68, 1.12),
      new THREE.Vector2(3.84, 1.24),
      new THREE.Vector2(3.76, 1.34),
      new THREE.Vector2(3.46, 1.34),
      new THREE.Vector2(3.42, 0.62),
      new THREE.Vector2(0.0, 0.62),
    ];
    const basinGeo = new THREE.LatheGeometry(basinProfile, 16);
    const basinMesh = new THREE.Mesh(basinGeo, agedMarbleMat);
    basinMesh.castShadow = true;
    basinMesh.receiveShadow = true;
    cerere.add(basinMesh);

    // 8 carved corner pilasters on the basin wall
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const pil = new THREE.Mesh(UNIT_BOX, carraraMarbleMat);
      pil.scale.set(0.32, 0.86, 0.36);
      pil.position.set(Math.cos(a) * 3.68, 0.90, Math.sin(a) * 3.68);
      pil.rotation.y = -a;
      pil.castShadow = true;
      cerere.add(pil);
    }

    // Sparkling turquoise basin water + concentric ripple rings
    const waterDisc = new THREE.Mesh(new THREE.CylinderGeometry(3.44, 3.44, 0.08, 24), waterSurfaceMat);
    waterDisc.position.y = 1.14;
    cerere.add(waterDisc);
    for (const rr of [1.65, 2.55, 3.15]) {
      const rip = new THREE.Mesh(new THREE.RingGeometry(rr - 0.04, rr + 0.04, 28), waterJetMat);
      rip.rotation.x = -Math.PI * 0.5;
      rip.position.y = 1.19;
      cerere.add(rip);
    }

    // Wrought-iron perimeter protective railing (24 posts + octagonal top/bottom rings)
    const fencePosts = 24;
    const fenceR = 4.35;
    const fPostGeo = new THREE.CylinderGeometry(0.025, 0.03, 0.92, 6);
    const fPostIM = new THREE.InstancedMesh(fPostGeo, wroughtIronMat, fencePosts);
    const fDummy = new THREE.Object3D();
    for (let i = 0; i < fencePosts; i++) {
      const a = (i / fencePosts) * Math.PI * 2;
      fDummy.position.set(Math.cos(a) * fenceR, 0.68, Math.sin(a) * fenceR);
      fDummy.rotation.set(0, 0, 0);
      fDummy.scale.set(1, 1, 1);
      fDummy.updateMatrix();
      fPostIM.setMatrixAt(i, fDummy.matrix);
    }
    fPostIM.instanceMatrix.needsUpdate = true;
    cerere.add(fPostIM);
    for (const railY of [0.55, 1.08]) {
      const torus = new THREE.Mesh(new THREE.TorusGeometry(fenceR, 0.024, 6, 32), wroughtIronMat);
      torus.rotation.x = Math.PI * 0.5;
      torus.position.y = railY;
      cerere.add(torus);
    }

    // Central Baroque sculpted pedestal (LatheGeometry + volute buttresses)
    const pedProfile = [
      new THREE.Vector2(1.52, 0.60),
      new THREE.Vector2(1.42, 1.25),
      new THREE.Vector2(1.22, 1.48),
      new THREE.Vector2(1.10, 2.20),
      new THREE.Vector2(1.28, 2.45),
      new THREE.Vector2(0.96, 2.70),
      new THREE.Vector2(0.76, 3.65),
      new THREE.Vector2(1.04, 3.92),
      new THREE.Vector2(0.88, 4.18),
      new THREE.Vector2(0.68, 4.38),
      new THREE.Vector2(0.74, 4.54),
      new THREE.Vector2(0.0, 4.54),
    ];
    const pedMesh = new THREE.Mesh(new THREE.LatheGeometry(pedProfile, 16), carraraMarbleMat);
    pedMesh.castShadow = true;
    pedMesh.receiveShadow = true;
    cerere.add(pedMesh);

    // 4 Cardinal Grotesque Spouting Masks + 4 Suspended Scalloped Shell Basins + Water Arcs
    const shellProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.55, 0.06),
      new THREE.Vector2(0.76, 0.20),
      new THREE.Vector2(0.82, 0.30),
      new THREE.Vector2(0.72, 0.32),
      new THREE.Vector2(0.52, 0.14),
      new THREE.Vector2(0.0, 0.10),
    ];
    const shellGeo = new THREE.LatheGeometry(shellProfile, 14);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);

      // Grotesque mask relief medallion
      const mask = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), carraraMarbleMat);
      mask.scale.set(0.75, 1.15, 0.95);
      mask.position.set(cos * 1.12, 2.95, sin * 1.12);
      mask.rotation.y = -a;
      mask.castShadow = true;
      cerere.add(mask);

      // Suspended scalloped shell basin catching mask jet
      const shell = new THREE.Mesh(shellGeo, carraraMarbleMat);
      shell.position.set(cos * 1.72, 1.88, sin * 1.72);
      shell.castShadow = true;
      cerere.add(shell);

      // Scrolled corbel bracket supporting shell
      const corbel = new THREE.Mesh(UNIT_BOX, agedMarbleMat);
      corbel.scale.set(0.72, 0.42, 0.28);
      corbel.position.set(cos * 1.38, 1.72, sin * 1.38);
      corbel.rotation.y = -a;
      cerere.add(corbel);

      // Turquoise water inside shell
      const sWater = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.56, 0.04, 12), waterSurfaceMat);
      sWater.position.set(cos * 1.72, 2.13, sin * 1.72);
      cerere.add(sWater);

      // Jet from mask to shell + overflow stream from shell lip to ground basin
      cerere.add(
        buildWaterArc(
          new THREE.Vector3(cos * 1.24, 2.92, sin * 1.24),
          new THREE.Vector3(cos * 1.78, 2.15, sin * 1.78),
          0.22,
          0.032,
          waterJetMat,
        ),
      );
      cerere.add(
        buildWaterArc(
          new THREE.Vector3(cos * 2.42, 2.14, sin * 2.42),
          new THREE.Vector3(cos * 2.86, 1.16, sin * 2.86),
          0.14,
          0.028,
          waterJetMat,
        ),
      );
    }

    // 4 Diagonal Baroque Corner Dolphins spouting upward arcs
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const dolphGroup = new THREE.Group();
      dolphGroup.position.set(cos * 1.34, 1.72, sin * 1.34);
      dolphGroup.rotation.y = -a;

      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.68, 6, 10), carraraMarbleMat);
      body.rotation.z = -0.58;
      body.position.set(0.12, 0.32, 0);
      body.castShadow = true;
      dolphGroup.add(body);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.44, 6), carraraMarbleMat);
      tail.position.set(-0.18, 0.72, 0);
      tail.rotation.z = 0.45;
      dolphGroup.add(tail);

      cerere.add(dolphGroup);

      // Upward spouting dolphin water arc into main basin
      cerere.add(
        buildWaterArc(
          new THREE.Vector3(cos * 1.62, 1.98, sin * 1.62),
          new THREE.Vector3(cos * 2.75, 1.16, sin * 2.75),
          0.62,
          0.026,
          waterJetMat,
        ),
      );
    }

    // Crowning Statue of Ceres (Dea Cerere holding sickle & wheat sheaf, y = 4.54..6.95)
    const statue = new THREE.Group();
    statue.position.y = 4.54;
    // Lower draped contrapposto marble robe
    const robeGeo = new THREE.CylinderGeometry(0.28, 0.44, 1.18, 12);
    const robe = new THREE.Mesh(robeGeo, carraraMarbleMat);
    robe.position.y = 0.59;
    robe.castShadow = true;
    statue.add(robe);
    // Flowing marble cloak fold
    const cloak = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.05, 10), agedMarbleMat);
    cloak.position.set(-0.10, 0.68, 0.08);
    cloak.rotation.z = 0.14;
    statue.add(cloak);
    // Upper torso & draped shoulders
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.64, 10), carraraMarbleMat);
    torso.position.y = 1.46;
    torso.castShadow = true;
    statue.add(torso);
    // Head + wheat-crown diadem
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), carraraMarbleMat);
    head.position.set(0, 1.96, 0.02);
    head.castShadow = true;
    statue.add(head);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 12), agedMarbleMat);
    crown.rotation.x = Math.PI * 0.46;
    crown.position.set(0, 2.08, 0.02);
    statue.add(crown);
    // Right arm holding curved bronze/marble sickle (falce)
    const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.52, 4, 8), carraraMarbleMat);
    armR.position.set(0.28, 1.62, 0.14);
    armR.rotation.set(0.45, 0, -0.58);
    statue.add(armR);
    const sickle = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.024, 6, 14, Math.PI * 1.15),
      brassMat,
    );
    sickle.position.set(0.46, 1.88, 0.28);
    sickle.rotation.set(0.2, 0.4, -0.5);
    statue.add(sickle);
    // Left arm cradling wheat sheaf
    const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.48, 4, 8), carraraMarbleMat);
    armL.position.set(-0.26, 1.52, 0.12);
    armL.rotation.set(0.35, 0, 0.48);
    statue.add(armL);
    const wheatSheaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 8), brassMat);
    wheatSheaf.position.set(-0.34, 1.68, 0.20);
    wheatSheaf.rotation.z = 0.25;
    statue.add(wheatSheaf);
    // Face South-East toward Via Etnea & Piazza Cavour main promenade
    statue.rotation.y = 0.35;
    cerere.add(statue);

    // Subtle fountain uplights at night
    lampLights.push(
      { x: FONTANA_CERERE_CENTER.x + 2.4, y: gardenY + 2.4, z: FONTANA_CERERE_CENTER.z + 2.4, color: 0xbceeff, intensity: 2.0, distance: 18 },
      { x: FONTANA_CERERE_CENTER.x - 2.4, y: gardenY + 2.4, z: FONTANA_CERERE_CENTER.z - 2.4, color: 0xffe4b2, intensity: 1.8, distance: 18 },
    );
    circleColliders.push({ x: FONTANA_CERERE_CENTER.x, z: FONTANA_CERERE_CENTER.z, r: 4.65 });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. SOUTH CIRCULAR PIAZZETTA SCULPTED FOUNTAIN & NORTH MONUMENTAL URN
  // ═══════════════════════════════════════════════════════════════════════════
  {
    // South Sculpted Limestone Tazza Fountain (WAY 419025265)
    const sf = new THREE.Group();
    sf.position.set(PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.x, gardenY, PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.z);
    group.add(sf);

    const sBase = new THREE.Mesh(new THREE.CylinderGeometry(2.18, 2.32, 0.22, 20), lavaMat);
    sBase.position.y = 0.11;
    sBase.receiveShadow = true;
    sf.add(sBase);

    const sBasinProfile = [
      new THREE.Vector2(1.75, 0.22),
      new THREE.Vector2(2.05, 0.22),
      new THREE.Vector2(2.12, 0.72),
      new THREE.Vector2(2.22, 0.82),
      new THREE.Vector2(1.92, 0.82),
      new THREE.Vector2(1.88, 0.36),
      new THREE.Vector2(0.0, 0.36),
    ];
    const sBasin = new THREE.Mesh(new THREE.LatheGeometry(sBasinProfile, 24), comisoStoneMat);
    sBasin.castShadow = true;
    sBasin.receiveShadow = true;
    sf.add(sBasin);

    const sWater = new THREE.Mesh(new THREE.CylinderGeometry(1.90, 1.90, 0.06, 20), waterSurfaceMat);
    sWater.position.y = 0.72;
    sf.add(sWater);

    // Double-tier classical tazza baluster
    const tazzaProfile = [
      new THREE.Vector2(0.55, 0.36),
      new THREE.Vector2(0.42, 0.85),
      new THREE.Vector2(0.28, 1.45),
      new THREE.Vector2(1.12, 1.72),
      new THREE.Vector2(1.18, 1.84),
      new THREE.Vector2(0.98, 1.84),
      new THREE.Vector2(0.32, 1.66),
      new THREE.Vector2(0.22, 2.35),
      new THREE.Vector2(0.62, 2.52),
      new THREE.Vector2(0.66, 2.60),
      new THREE.Vector2(0.16, 2.52),
      new THREE.Vector2(0.10, 2.86),
      new THREE.Vector2(0.0, 2.94),
    ];
    const tazza = new THREE.Mesh(new THREE.LatheGeometry(tazzaProfile, 20), carraraMarbleMat);
    tazza.castShadow = true;
    sf.add(tazza);

    // 6 graceful overflow water arcs from upper tazza to lower bowl & ground basin
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      sf.add(
        buildWaterArc(
          new THREE.Vector3(c * 0.08, 2.92, s * 0.08),
          new THREE.Vector3(c * 0.56, 2.56, s * 0.56),
          0.34,
          0.022,
          waterJetMat,
        ),
      );
      sf.add(
        buildWaterArc(
          new THREE.Vector3(c * 1.10, 1.80, s * 1.10),
          new THREE.Vector3(c * 1.54, 0.75, s * 1.54),
          0.14,
          0.022,
          waterJetMat,
        ),
      );
    }
    circleColliders.push({ x: PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.x, z: PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.z, r: 2.35 });

    // North Circular Piazzetta — Carved Baroque Medici Urn & Floral Planter (WAY 956957354)
    const nf = new THREE.Group();
    nf.position.set(PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER.x, gardenY, PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER.z);
    group.add(nf);

    const nPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.05, 0.65, 12), comisoStoneMat);
    nPlinth.position.y = 0.50;
    nPlinth.castShadow = true;
    nf.add(nPlinth);

    const urnProfile = [
      new THREE.Vector2(0.45, 0.82),
      new THREE.Vector2(0.28, 1.05),
      new THREE.Vector2(0.68, 1.48),
      new THREE.Vector2(0.84, 1.88),
      new THREE.Vector2(0.92, 2.02),
      new THREE.Vector2(0.78, 2.02),
      new THREE.Vector2(0.62, 1.72),
    ];
    const urn = new THREE.Mesh(new THREE.LatheGeometry(urnProfile, 16), agedMarbleMat);
    urn.castShadow = true;
    nf.add(urn);

    // Sculptural agave & scarlet geranium blooms crowning the urn
    const urnFoliageMat = new THREE.MeshStandardMaterial({ color: 0x3b6e4c, roughness: 0.8 });
    const bloomRedMat = new THREE.MeshStandardMaterial({ color: 0xd14b5b, roughness: 0.72 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.88, 5), urnFoliageMat);
      leaf.position.set(Math.cos(a) * 0.42, 2.22, Math.sin(a) * 0.42);
      leaf.rotation.set(Math.sin(a) * 0.65, 0, -Math.cos(a) * 0.65);
      nf.add(leaf);
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), bloomRedMat);
      fl.position.set(Math.cos(a) * 0.56, 2.06, Math.sin(a) * 0.56);
      nf.add(fl);
    }
    circleColliders.push({ x: PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER.x, z: PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER.z, r: 2.15 });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. HISTORIC CHIOSCO BAR DEL BORGO (CATANIOTE LIBERTY OCTAGONAL PAVILION)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const kiosk = new THREE.Group();
    kiosk.position.set(CHIOSCO_BORGO_CENTER.x, gardenY, CHIOSCO_BORGO_CENTER.z);
    kiosk.rotation.y = CAVOUR_ETNEA_YAW_RAD;
    group.add(kiosk);

    const kR = 2.08;
    // Octagonal lava-stone stepped base plinth
    const kBase = new THREE.Mesh(new THREE.CylinderGeometry(kR + 0.34, kR + 0.44, 0.24, 8), lavaMat);
    kBase.position.y = 0.12;
    kBase.receiveShadow = true;
    kiosk.add(kBase);

    // Lower heritage-green paneled wainscoting
    const wainscot = new THREE.Mesh(new THREE.CylinderGeometry(kR, kR + 0.04, 1.02, 8), heritageGreenMat);
    wainscot.position.y = 0.75;
    wainscot.castShadow = true;
    wainscot.receiveShadow = true;
    kiosk.add(wainscot);

    // Brass kickplate & cream decorative panel molding rings
    const kick = new THREE.Mesh(new THREE.CylinderGeometry(kR + 0.06, kR + 0.06, 0.10, 8), brassMat);
    kick.position.y = 0.29;
    kiosk.add(kick);

    // Wrap-around Carrara marble seltz counter slab
    const counter = new THREE.Mesh(new THREE.CylinderGeometry(kR + 0.34, kR + 0.28, 0.11, 8), carraraMarbleMat);
    counter.position.y = 1.29;
    counter.castShadow = true;
    counter.receiveShadow = true;
    kiosk.add(counter);

    // 8 Turned Liberty corner columns + glazed windows
    const glzWall = new THREE.Mesh(new THREE.CylinderGeometry(kR - 0.05, kR - 0.05, 1.72, 8, 1, true), kioskGlassMat);
    glzWall.position.y = 2.20;
    kiosk.add(glzWall);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const cx = Math.cos(a) * (kR - 0.02);
      const cz = Math.sin(a) * (kR - 0.02);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 1.82, 8), heritageGreenMat);
      col.position.set(cx, 2.24, cz);
      col.castShadow = true;
      kiosk.add(col);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.12, 8), kioskCreamMat);
      cap.position.set(cx, 3.12, cz);
      kiosk.add(cap);
    }

    // Rich Interior Detail: backlit central wooden back-bar, colorful Sicilian syrup bottles, brass seltz taps
    const backBar = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.80, 1.95, 8), darkOakMat);
    backBar.position.y = 1.85;
    kiosk.add(backBar);

    const bottlePalette = [0xf29f24, 0xebdb34, 0x2ca852, 0xd93b3b, 0xf7efe0, 0x6b2c1a];
    const bottleGeo = new THREE.CylinderGeometry(0.04, 0.045, 0.24, 6);
    for (let tier = 0; tier < 3; tier++) {
      const shelfY = 1.62 + tier * 0.36;
      const shelf = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.04, 8), kioskCreamMat);
      shelf.position.y = shelfY - 0.12;
      kiosk.add(shelf);
      for (let b = 0; b < 12; b++) {
        const ba = (b / 12) * Math.PI * 2 + tier * 0.25;
        const bMat = new THREE.MeshStandardMaterial({
          color: bottlePalette[(b + tier * 2) % bottlePalette.length],
          roughness: 0.22,
          metalness: 0.05,
        });
        const bottle = new THREE.Mesh(bottleGeo, bMat);
        bottle.position.set(Math.cos(ba) * 0.85, shelfY + 0.02, Math.sin(ba) * 0.85);
        kiosk.add(bottle);
      }
    }

    // Twin gleaming brass seltz fountain taps on the front marble counter
    for (const tapAngle of [0.35, -0.35, Math.PI * 0.5]) {
      const tx = Math.cos(tapAngle) * (kR - 0.12);
      const tz = Math.sin(tapAngle) * (kR - 0.12);
      const tapStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.44, 8), brassMat);
      tapStem.position.set(tx, 1.56, tz);
      kiosk.add(tapStem);
      const tapTop = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), brassMat);
      tapTop.position.set(tx, 1.80, tz);
      kiosk.add(tapTop);
    }

    // Warm glowing interior pendant light
    const innerGlow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lampGlobeMat);
    innerGlow.position.y = 2.92;
    kiosk.add(innerGlow);

    // Ornate Liberty frieze cornice + painted "CHIOSCO DEL BORGO" fascia signs on 4 main sides
    const frieze = new THREE.Mesh(new THREE.CylinderGeometry(kR + 0.26, kR + 0.14, 0.52, 8), heritageGreenMat);
    frieze.position.y = 3.42;
    frieze.castShadow = true;
    kiosk.add(frieze);

    const creamTrim = new THREE.Mesh(new THREE.CylinderGeometry(kR + 0.34, kR + 0.28, 0.10, 8), kioskCreamMat);
    creamTrim.position.y = 3.68;
    kiosk.add(creamTrim);

    const signMat = new THREE.MeshStandardMaterial({
      map: makeChioscoSignTexture(),
      roughness: 0.45,
      metalness: 0.08,
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 0.34), signMat);
      signBoard.position.set(Math.cos(a) * (kR + 0.22), 3.42, Math.sin(a) * (kR + 0.22));
      signBoard.rotation.y = -a + Math.PI * 0.5;
      kiosk.add(signBoard);
    }

    // Tiered flared Cataniote pagoda roof + lantern cupola + bronze finial spire
    const pagodaProfile = [
      new THREE.Vector2(kR + 0.62, 3.68),
      new THREE.Vector2(kR + 0.20, 3.92),
      new THREE.Vector2(kR - 0.55, 4.35),
      new THREE.Vector2(0.88, 4.78),
      new THREE.Vector2(0.76, 4.92),
    ];
    const roofPatinaMat = new THREE.MeshStandardMaterial({
      color: 0x2f5f52,
      roughness: 0.52,
      metalness: 0.44,
    });
    const pagodaRoof = new THREE.Mesh(new THREE.LatheGeometry(pagodaProfile, 8), roofPatinaMat);
    pagodaRoof.rotation.y = Math.PI / 8;
    pagodaRoof.castShadow = true;
    kiosk.add(pagodaRoof);

    // Clerestory cupola + finial
    const cupola = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.44, 8), kioskCreamMat);
    cupola.position.y = 5.05;
    kiosk.add(cupola);
    const cupolaCap = new THREE.Mesh(new THREE.ConeGeometry(0.74, 0.58, 8), roofPatinaMat);
    cupolaCap.position.y = 5.54;
    cupolaCap.rotation.y = Math.PI / 8;
    kiosk.add(cupolaCap);
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.55, 6), brassMat);
    finial.position.y = 6.08;
    kiosk.add(finial);

    // Striped Liberty awnings projecting on 4 main serving sides
    const awningMat = new THREE.MeshStandardMaterial({
      map: makeAwningTexture(),
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.05), awningMat);
      aw.position.set(Math.cos(a) * (kR + 0.58), 2.94, Math.sin(a) * (kR + 0.58));
      aw.rotation.order = 'YXZ';
      aw.rotation.y = -a + Math.PI * 0.5;
      aw.rotation.x = -0.95;
      aw.castShadow = true;
      kiosk.add(aw);
    }

    // Outdoor Bistrot Tables, Chairs & Canvas Parasols on the SE apron
    const parasolMat = new THREE.MeshStandardMaterial({ color: 0xf4ecda, roughness: 0.82, side: THREE.DoubleSide });
    const tableOffsets: [number, number, boolean][] = [
      [-3.3, 2.3, true],
      [-1.0, 3.6, false],
      [1.4, 3.4, true],
      [-3.7, -0.4, false],
    ];
    for (const [tx, tz, hasParasol] of tableOffsets) {
      const tbl = new THREE.Group();
      tbl.position.set(tx, 0, tz);
      const tStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.74, 6), wroughtIronMat);
      tStem.position.y = 0.37;
      tbl.add(tStem);
      const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 8), wroughtIronMat);
      tBase.position.y = 0.025;
      tbl.add(tBase);
      const tTop = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 14), carraraMarbleMat);
      tTop.position.y = 0.76;
      tTop.castShadow = true;
      tbl.add(tTop);

      // 3 bistrot chairs around each table
      for (let c = 0; c < 3; c++) {
        const ca = (c / 3) * Math.PI * 2 + 0.4;
        const ch = new THREE.Group();
        ch.position.set(Math.cos(ca) * 0.64, 0, Math.sin(ca) * 0.64);
        ch.rotation.y = -ca + Math.PI;
        const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.03, 10), heritageGreenMat);
        seat.position.y = 0.44;
        ch.add(seat);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.14, 0.43, 6), wroughtIronMat);
        leg.position.y = 0.21;
        ch.add(leg);
        const back = new THREE.Mesh(UNIT_BOX, heritageGreenMat);
        back.scale.set(0.32, 0.34, 0.03);
        back.position.set(-0.18, 0.64, 0);
        back.rotation.y = Math.PI * 0.5;
        ch.add(back);
        tbl.add(ch);
      }

      if (hasParasol) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 2.42, 6), timberBenchMat);
        pole.position.y = 1.21;
        tbl.add(pole);
        const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.38, 0.36, 8, 1, true), parasolMat);
        canopy.position.y = 2.34;
        canopy.castShadow = true;
        tbl.add(canopy);
      }
      kiosk.add(tbl);
    }

    lampLights.push({
      x: CHIOSCO_BORGO_CENTER.x,
      y: gardenY + 3.2,
      z: CHIOSCO_BORGO_CENTER.z,
      color: 0xffd280,
      intensity: 2.6,
      distance: 22,
    });
    circleColliders.push({ x: CHIOSCO_BORGO_CENTER.x, z: CHIOSCO_BORGO_CENTER.z, r: 2.45 });

    // Compact North Kiosk (WAY 815495662)
    const nKiosk = new THREE.Group();
    nKiosk.position.set(CHIOSCO_NORD_CENTER.x, gardenY, CHIOSCO_NORD_CENTER.z);
    nKiosk.rotation.y = CAVOUR_ETNEA_YAW_RAD;
    addBox(nKiosk, 2.3, 1.05, 2.6, 0, 0.525, 0, heritageGreenMat, true, true);
    addBox(nKiosk, 2.2, 1.35, 2.5, 0, 1.72, 0, kioskGlassMat, false, false);
    addBox(nKiosk, 2.65, 0.28, 2.95, 0, 2.54, 0, heritageGreenMat, true, true);
    const nRoof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 0.72, 4), roofPatinaMat);
    nRoof.position.y = 3.04;
    nRoof.rotation.y = Math.PI * 0.25;
    nRoof.castShadow = true;
    nKiosk.add(nRoof);
    group.add(nKiosk);
    circleColliders.push({ x: CHIOSCO_NORD_CENTER.x, z: CHIOSCO_NORD_CENTER.z, r: 1.55 });

    // Aitina AMT Info Kiosk on Via Etnea East Strip (WAY 719042676)
    const aKiosk = new THREE.Group();
    aKiosk.position.set(CHIOSCO_AITINA_CENTER.x, eastStripY, CHIOSCO_AITINA_CENTER.z);
    aKiosk.rotation.y = CAVOUR_ETNEA_YAW_RAD;
    addBox(aKiosk, 1.8, 0.95, 1.6, 0, 0.475, 0, darkLavaMat, true, true);
    addBox(aKiosk, 1.7, 1.3, 1.5, 0, 1.6, 0, kioskGlassMat, false, false);
    addBox(aKiosk, 2.25, 0.16, 2.05, 0, 2.34, 0, wroughtIronMat, true, true);
    group.add(aKiosk);
    circleColliders.push({ x: CHIOSCO_AITINA_CENTER.x, z: CHIOSCO_AITINA_CENTER.z, r: 1.15 });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. HIGH-DETAIL BOTANICAL ARCHITECTURE (JACARANDA, FICUS/PEPPER, PALMS, SHRUBS)
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x4c3c30, roughness: 0.94 });
    const ficusBarkMat = new THREE.MeshStandardMaterial({ color: 0x62574b, roughness: 0.92 });
    const palmBarkMat = new THREE.MeshStandardMaterial({
      color: 0x7c6751,
      map: withRepeat(makePalmBarkTexture(), 1, 4),
      bumpMap: withRepeat(makePalmBarkBumpMap(), 1, 4),
      bumpScale: 0.15,
      roughness: 0.92,
    });

    const palmFrondMat = new THREE.MeshStandardMaterial({
      color: 0x4b7d3b,
      map: makePalmFrondTexture(),
      alphaTest: 0.32,
      roughness: 0.72,
      side: THREE.DoubleSide,
    });
    applyFoliageWindShader(palmFrondMat, 0.18, 1.5);

    // Layered Jacaranda blooming lilac-violet materials (wind-animated!)
    const jacarandaMats = [0x8c6bd6, 0xa282e8, 0x7a59c4, 0xb89af2].map((hex) => {
      const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.84, metalness: 0.0 });
      applyFoliageWindShader(m, 0.14, 1.6);
      return m;
    });
    const jacarandaGreenMat = new THREE.MeshStandardMaterial({ color: 0x4e7c3e, roughness: 0.86 });
    applyFoliageWindShader(jacarandaGreenMat, 0.12, 1.6);

    // Monumental Ficus & Schinus molle (weeping pepper) canopy greens
    const ficusMats = [0x2d5a27, 0x3b6e32, 0x4b823c, 0x648b3b].map((hex) => {
      const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.86, metalness: 0.0 });
      applyFoliageWindShader(m, 0.12, 1.3);
      return m;
    });

    const natureCol = getActiveCityNatureCollector();

    // Helper: Blooming Purple Jacaranda Tree (GLB broadleaf with violet canopy tint + fallen flower petals)
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0x9b7ce0,
      roughness: 0.9,
      transparent: true,
      opacity: 0.65,
    });
    let jacIdx = 0;
    const addJacarandaTree = (x: number, y: number, z: number, scale = 1.0) => {
      if (natureCol) {
        const violetTints = [0xc9a8ff, 0xd8b8ff, 0xb896f5, 0xdec8ff];
        natureCol.addTreeByHeight(
          'broadleaf',
          x,
          y,
          z,
          6.8 * scale,
          rng() * Math.PI * 2,
          jacIdx * 2.1 + x,
          violetTints[jacIdx % violetTints.length],
        );
        // Scattered fallen lilac flower petals around trunk base
        for (let p = 0; p < 3; p++) {
          const a = rng() * Math.PI * 2;
          const r = 0.8 + rng() * 1.4;
          natureCol.add({
            key: 'flower_petal',
            x: x + Math.cos(a) * r,
            y: y + 0.01,
            z: z + Math.sin(a) * r,
            yaw: rng() * Math.PI * 2,
            scale: 1.0 + rng() * 0.5,
            tintHex: 0xc8a4ff,
          });
        }
        jacIdx++;
        circleColliders.push({ x, z, r: 0.38 * scale });
        return;
      }

      const t = new THREE.Group();
      t.position.set(x, y, z);

      const h = (3.4 + rng() * 0.9) * scale;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.30 * scale, h, 7), barkMat);
      trunk.position.y = h * 0.5;
      trunk.rotation.set((rng() - 0.5) * 0.12, 0, (rng() - 0.5) * 0.12);
      trunk.castShadow = true;
      t.add(trunk);

      const boughCount = 4;
      for (let b = 0; b < boughCount; b++) {
        const a = (b / boughCount) * Math.PI * 2 + rng() * 0.5;
        const bLen = (2.1 + rng() * 0.7) * scale;
        const bough = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.15 * scale, bLen, 6), barkMat);
        bough.position.set(Math.cos(a) * bLen * 0.38, h * 0.86 + bLen * 0.34, Math.sin(a) * bLen * 0.38);
        bough.rotation.set(Math.sin(a) * 0.68, 0, -Math.cos(a) * 0.68);
        bough.castShadow = true;
        t.add(bough);

        const tipX = Math.cos(a) * bLen * 0.78;
        const tipY = h + bLen * 0.62;
        const tipZ = Math.sin(a) * bLen * 0.78;
        const puff = new THREE.Mesh(
          new THREE.DodecahedronGeometry((1.45 + rng() * 0.45) * scale, 1),
          jacarandaMats[(b + Math.floor(rng() * 4)) % jacarandaMats.length],
        );
        puff.scale.set(1.22, 0.72, 1.18);
        puff.position.set(tipX, tipY, tipZ);
        puff.castShadow = true;
        t.add(puff);

        const under = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.88 * scale, 0),
          jacarandaGreenMat,
        );
        under.scale.set(1.15, 0.62, 1.15);
        under.position.set(tipX * 0.85, tipY - 0.55 * scale, tipZ * 0.85);
        t.add(under);
      }

      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.78 * scale, 1),
        jacarandaMats[Math.floor(rng() * jacarandaMats.length)],
      );
      crown.scale.set(1.25, 0.68, 1.25);
      crown.position.set(0, h + 1.95 * scale, 0);
      crown.castShadow = true;
      t.add(crown);

      const petals = new THREE.Mesh(new THREE.CircleGeometry(2.1 * scale, 12), petalMat);
      petals.rotation.x = -Math.PI * 0.5;
      petals.position.y = 0.03;
      t.add(petals);

      group.add(t);
      circleColliders.push({ x, z, r: 0.38 * scale });
    };

    // Helper: Monumental Gnarled Ficus Tree (Twisted Tree GLB)
    let ficIdx = 0;
    const addFicusTree = (x: number, y: number, z: number, scale = 1.0) => {
      if (natureCol) {
        natureCol.addTreeByHeight('twisted', x, y, z, 9.8 * scale, rng() * Math.PI * 2, ficIdx * 3.7 + z);
        ficIdx++;
        circleColliders.push({ x, z, r: 0.56 * scale });
        return;
      }

      const t = new THREE.Group();
      t.position.set(x, y, z);

      const h = (3.6 + rng() * 1.1) * scale;
      const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.54 * scale, h, 8), ficusBarkMat);
      mainTrunk.position.y = h * 0.5;
      mainTrunk.castShadow = true;
      t.add(mainTrunk);

      for (let r = 0; r < 3; r++) {
        const ra = (r / 3) * Math.PI * 2 + rng() * 0.6;
        const root = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * scale, 0.22 * scale, h * 0.75, 6), ficusBarkMat);
        root.position.set(Math.cos(ra) * 0.34 * scale, h * 0.35, Math.sin(ra) * 0.34 * scale);
        root.rotation.set(Math.sin(ra) * 0.22, 0, -Math.cos(ra) * 0.22);
        t.add(root);
      }

      for (let b = 0; b < 5; b++) {
        const a = (b / 5) * Math.PI * 2 + rng() * 0.45;
        const bLen = (2.6 + rng() * 0.8) * scale;
        const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.22 * scale, bLen, 6), ficusBarkMat);
        limb.position.set(Math.cos(a) * bLen * 0.35, h * 0.88 + bLen * 0.28, Math.sin(a) * bLen * 0.35);
        limb.rotation.set(Math.sin(a) * 0.78, 0, -Math.cos(a) * 0.78);
        limb.castShadow = true;
        t.add(limb);

        const lobe = new THREE.Mesh(
          new THREE.DodecahedronGeometry((1.95 + rng() * 0.5) * scale, 1),
          ficusMats[(b + Math.floor(rng() * 4)) % ficusMats.length],
        );
        lobe.scale.set(1.25, 0.86, 1.25);
        lobe.position.set(Math.cos(a) * bLen * 0.82, h + 1.55 * scale + rng() * 0.6, Math.sin(a) * bLen * 0.82);
        lobe.castShadow = true;
        t.add(lobe);
      }

      const topDome = new THREE.Mesh(
        new THREE.DodecahedronGeometry(2.45 * scale, 1),
        ficusMats[Math.floor(rng() * 3)],
      );
      topDome.scale.set(1.28, 0.82, 1.28);
      topDome.position.set(0, h + 2.65 * scale, 0);
      topDome.castShadow = true;
      t.add(topDome);

      group.add(t);
      circleColliders.push({ x, z, r: 0.56 * scale });
    };

    // Helper: Tall Washingtonia / Canary Palm (Palm Trees.glb)
    let palmIdx = 0;
    const addPalmTree = (x: number, y: number, z: number, height = 9.2) => {
      if (natureCol) {
        natureCol.addTreeByHeight('palm', x, y, z, height + 1.5, rng() * Math.PI * 2, palmIdx * 2.9 + x);
        palmIdx++;
        circleColliders.push({ x, z, r: 0.42 });
        return;
      }

      const p = new THREE.Group();
      p.position.set(x, y, z);

      const segs = 5;
      const leanX = (rng() - 0.5) * 0.55;
      const leanZ = (rng() - 0.5) * 0.55;
      let curX = 0;
      let curZ = 0;
      for (let s = 0; s < segs; s++) {
        const sh = height / segs;
        const rBot = 0.34 - s * 0.036;
        const rTop = 0.30 - s * 0.036;
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, sh + 0.06, 8), palmBarkMat);
        const nx = leanX * ((s + 0.5) / segs);
        const nz = leanZ * ((s + 0.5) / segs);
        seg.position.set(nx, s * sh + sh * 0.5, nz);
        seg.castShadow = true;
        p.add(seg);
        curX = leanX * ((s + 1) / segs);
        curZ = leanZ * ((s + 1) / segs);
      }

      // Shaggy petticoat crown collar
      const crownCollar = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), palmBarkMat);
      crownCollar.scale.set(1, 1.35, 1);
      crownCollar.position.set(curX, height - 0.1, curZ);
      p.add(crownCollar);

      // 14 arched fronds in two tiers
      const frondGeo = new THREE.PlaneGeometry(0.95, 3.35, 1, 4);
      const posAttr = frondGeo.attributes.position;
      for (let vi = 0; vi < posAttr.count; vi++) {
        const vy = posAttr.getY(vi);
        const t = (vy + 1.675) / 3.35; // 0 at stem, 1 at tip
        posAttr.setZ(vi, -t * t * 1.12); // natural droop curve
      }
      frondGeo.translate(0, 1.675, 0);
      frondGeo.computeVertexNormals();

      for (let f = 0; f < 14; f++) {
        const tier = f < 7 ? 0 : 1;
        const fa = ((f % 7) / 7) * Math.PI * 2 + tier * 0.45;
        const frond = new THREE.Mesh(frondGeo, palmFrondMat);
        frond.position.set(curX, height + (tier === 0 ? 0.15 : -0.1), curZ);
        frond.rotation.order = 'YXZ';
        frond.rotation.y = fa;
        frond.rotation.x = tier === 0 ? 0.62 : 1.08;
        frond.castShadow = true;
        p.add(frond);
      }

      group.add(p);
      circleColliders.push({ x, z, r: 0.42 });
    };

    // Place Blooming Purple Jacaranda Trees matching satellite photos (Via Etnea flanks, North & South borders!)
    const jacarandaCoords: [number, number, number, number][] = [
      // North garden fringe facing Chiesa di Sant'Agata al Borgo
      [-339.5, gardenY + 0.14, -1742.5, 1.05],
      [-331.2, gardenY + 0.14, -1741.8, 0.96],
      [-318.2, gardenY + 0.14, -1741.6, 1.08],
      [-311.5, gardenY + 0.14, -1740.8, 0.98],
      // South garden fringe facing south parking & Chiosco del Borgo
      [-342.8, gardenY + 0.14, -1664.2, 1.02],
      [-331.5, gardenY + 0.14, -1666.0, 1.12],
      [-313.5, gardenY + 0.14, -1670.5, 1.06],
      [-304.8, gardenY + 0.14, -1672.5, 0.94],
      // Via Etnea garden east rim
      [-306.8, gardenY + 0.14, -1725.5, 0.96],
      [-301.2, gardenY + 0.14, -1690.5, 1.02],
      // Via Etnea East Strip Jacaranda avenue (visible as lush purple ribbon in satellite photo!)
      [-284.5, eastStripY, -1740.0, 1.10],
      [-281.5, eastStripY, -1726.0, 1.04],
      [-278.5, eastStripY, -1712.0, 1.12],
      [-274.8, eastStripY, -1698.0, 1.02],
      [-272.0, eastStripY, -1685.5, 1.08],
    ];
    for (const [jx, jy, jz, js] of jacarandaCoords) {
      addJacarandaTree(jx, jy, jz, js);
    }

    // Place Monumental Gnarled Ficus & Weeping Pepper Trees across the 4 big quadrant beds
    const ficusCoords: [number, number, number, number][] = [
      // SW bed (58898580)
      [-338.2, gardenY + 0.14, -1682.5, 1.18],
      [-334.5, gardenY + 0.14, -1672.2, 1.06],
      [-339.2, gardenY + 0.14, -1695.0, 1.12],
      // SE bed (58898584)
      [-307.2, gardenY + 0.14, -1684.5, 1.10],
      [-306.4, gardenY + 0.14, -1697.8, 1.02],
      // NE bed (58898594)
      [-312.6, gardenY + 0.14, -1720.2, 1.16],
      [-314.8, gardenY + 0.14, -1734.5, 1.04],
      // NW bed (58898596)
      [-337.6, gardenY + 0.14, -1716.8, 1.20],
      [-336.4, gardenY + 0.14, -1731.5, 1.08],
    ];
    for (const [fx, fy, fz, fs] of ficusCoords) {
      addFicusTree(fx, fy, fz, fs);
    }

    // Place Tall Washingtonia & Canary Palms around Fontana di Cerere & walkways (matching Street View!)
    const palmCoords: [number, number, number, number][] = [
      [-311.5, gardenY + 0.14, -1701.2, 9.6], // Iconic palm right beside Fontana di Cerere in Street View!
      [-334.2, gardenY + 0.14, -1709.5, 10.2],
      [-311.2, gardenY + 0.14, -1713.2, 8.8],
      [-333.5, gardenY + 0.14, -1696.2, 9.1],
      [-328.8, gardenY + 0.14, -1668.8, 8.6],
      [-314.0, gardenY + 0.14, -1742.5, 9.4],
      [-302.5, gardenY + 0.14, -1680.5, 8.2],
    ];
    for (const [px, py, pz, ph] of palmCoords) {
      addPalmTree(px, py, pz, ph);
    }

    // Flowering Oleander Shrubs, Boxwood Bushes & Agaves inside the 6 main garden beds
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2f5e2c, roughness: 0.88 });
    const oleanderPinkMat = new THREE.MeshStandardMaterial({ color: 0xe37da5, roughness: 0.78 });
    const oleanderWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.78 });
    const agaveMat = new THREE.MeshStandardMaterial({ color: 0x4f8068, roughness: 0.82 });

    const shrubTransforms: { x: number; y: number; z: number; sx: number; sy: number; sz: number; isFlower: boolean; isPink: boolean }[] = [];
    for (let bIdx = 0; bIdx < 6; bIdx++) {
      const poly = PIAZZA_CAVOUR_GARDEN_BEDS[bIdx];
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const [vx, vz] of poly) {
        if (vx < minX) minX = vx;
        if (vx > maxX) maxX = vx;
        if (vz < minZ) minZ = vz;
        if (vz > maxZ) maxZ = vz;
      }
      const targetCount = bIdx === 2 || bIdx === 3 ? 9 : 14;
      let placed = 0;
      for (let tries = 0; tries < 90 && placed < targetCount; tries++) {
        const sx = minX + rng() * (maxX - minX);
        const sz = minZ + rng() * (maxZ - minZ);
        if (!pointInPolygon2D(sx, sz, poly)) continue;
        shrubTransforms.push({
          x: sx,
          y: gardenY + 0.42,
          z: sz,
          sx: 0.55 + rng() * 0.55,
          sy: 0.42 + rng() * 0.44,
          sz: 0.55 + rng() * 0.55,
          isFlower: rng() < 0.45,
          isPink: rng() < 0.65,
        });
        placed++;
      }
    }

    if (natureCol) {
      shrubTransforms.forEach((s, i) => {
        const baseY = gardenY + 0.14;
        if (s.isFlower) {
          natureCol.add({
            key: i % 3 === 0 ? pickNatureVariant('flower_group', i) : 'bush_flowers',
            x: s.x,
            y: baseY,
            z: s.z,
            yaw: rng() * Math.PI * 2,
            scale: 0.85 + rng() * 0.38,
          });
        } else {
          natureCol.add({
            key: i % 4 === 0 ? 'fern' : 'bush',
            x: s.x,
            y: baseY,
            z: s.z,
            yaw: rng() * Math.PI * 2,
            scale: 0.78 + rng() * 0.36,
          });
        }
      });

      // Ornamental foliage flanking central ring beds around Fontana di Cerere
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.22;
        const ax = FONTANA_CERERE_CENTER.x + Math.cos(a) * 6.4;
        const az = FONTANA_CERERE_CENTER.z + Math.sin(a) * 6.4;
        natureCol.add({
          key: i % 2 === 0 ? 'plant_big' : 'fern',
          x: ax,
          y: gardenY + 0.16,
          z: az,
          yaw: a,
          scale: 0.82,
        });
      }
    } else {
      const bushGeo = new THREE.DodecahedronGeometry(0.65, 1);
      const bushIM = new THREE.InstancedMesh(bushGeo, hedgeMat, shrubTransforms.length);
      const dummy = new THREE.Object3D();
      shrubTransforms.forEach((s, i) => {
        dummy.position.set(s.x, s.y, s.z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(s.sx, s.sy, s.sz);
        dummy.updateMatrix();
        bushIM.setMatrixAt(i, dummy.matrix);
        if (s.isFlower) {
          const fl = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.24, 0),
            s.isPink ? oleanderPinkMat : oleanderWhiteMat,
          );
          fl.position.set(s.x, s.y + s.sy * 0.42, s.z);
          group.add(fl);
        }
      });
      bushIM.instanceMatrix.needsUpdate = true;
      bushIM.castShadow = true;
      group.add(bushIM);

      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.22;
        const ax = FONTANA_CERERE_CENTER.x + Math.cos(a) * 6.4;
        const az = FONTANA_CERERE_CENTER.z + Math.sin(a) * 6.4;
        const ag = new THREE.Group();
        ag.position.set(ax, gardenY + 0.16, az);
        for (let k = 0; k < 7; k++) {
          const ka = (k / 7) * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.72, 4), agaveMat);
          sp.position.set(Math.cos(ka) * 0.24, 0.26, Math.sin(ka) * 0.24);
          sp.rotation.set(Math.sin(ka) * 0.78, 0, -Math.cos(ka) * 0.78);
          ag.add(sp);
        }
        group.add(ag);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. HISTORIC LIBERTY PARK BENCHES & CAST-IRON LAMPPOSTS
  // ═══════════════════════════════════════════════════════════════════════════
  {
    const addLibertyBench = (x: number, z: number, rotY: number) => {
      const b = new THREE.Group();
      b.position.set(x, gardenY, z);
      b.rotation.y = rotY;
      addBox(b, 1.85, 0.06, 0.44, 0, 0.46, 0, timberBenchMat, true, true);
      addBox(b, 1.85, 0.34, 0.05, 0, 0.72, -0.20, timberBenchMat, true, true);
      for (const lx of [-0.78, 0.78]) {
        addBox(b, 0.07, 0.48, 0.46, lx, 0.24, 0, wroughtIronMat, false, true);
        addBox(b, 0.06, 0.24, 0.44, lx, 0.56, 0, wroughtIronMat, false, true);
      }
      group.add(b);
    };

    // 8 benches radially encircling Fontana di Cerere
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      addLibertyBench(
        FONTANA_CERERE_CENTER.x + Math.cos(a) * 11.4,
        FONTANA_CERERE_CENTER.z + Math.sin(a) * 11.4,
        -a - Math.PI * 0.5,
      );
    }
    // 4 benches around South Fountain & 4 around North Piazzetta
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      addLibertyBench(
        PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.x + Math.cos(a) * 5.2,
        PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.z + Math.sin(a) * 5.2,
        -a - Math.PI * 0.5,
      );
      addLibertyBench(
        PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER.x + Math.cos(a) * 5.6,
        PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER.z + Math.sin(a) * 5.6,
        -a - Math.PI * 0.5,
      );
    }

    // Cast-iron Cataniote park lampposts around the 3 circles & Via Etnea curb
    const lampCoords: [number, number, number][] = [
      [FONTANA_CERERE_CENTER.x + 9.6, gardenY, FONTANA_CERERE_CENTER.z + 4.8],
      [FONTANA_CERERE_CENTER.x - 9.6, gardenY, FONTANA_CERERE_CENTER.z + 4.8],
      [FONTANA_CERERE_CENTER.x + 9.6, gardenY, FONTANA_CERERE_CENTER.z - 4.8],
      [FONTANA_CERERE_CENTER.x - 9.6, gardenY, FONTANA_CERERE_CENTER.z - 4.8],
      [PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.x + 4.4, gardenY, PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.z + 3.2],
      [PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.x - 4.4, gardenY, PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.z - 3.2],
      [PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER.x + 4.6, gardenY, PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER.z + 3.0],
      [PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER.x - 4.6, gardenY, PIAZZA_CAVOUR_NORTH_CIRCLE_CENTER.z - 3.0],
      [-295.5, gardenY, -1730.0],
      [-292.0, gardenY, -1705.0],
      [-290.5, gardenY, -1684.0],
      [-347.0, gardenY, -1725.0],
      [-348.0, gardenY, -1680.0],
    ];
    for (let i = 0; i < lampCoords.length; i++) {
      const [lx, ly, lz] = lampCoords[i];
      const lp = new THREE.Group();
      lp.position.set(lx, ly, lz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.72, 8), wroughtIronMat);
      base.position.y = 0.36;
      lp.add(base);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 3.65, 8), wroughtIronMat);
      pole.position.y = 2.45;
      lp.add(pole);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lampGlobeMat);
      globe.position.y = 4.42;
      lp.add(globe);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.16, 8), wroughtIronMat);
      cap.position.y = 4.68;
      lp.add(cap);
      group.add(lp);

      if (i % 2 === 0) {
        lampLights.push({
          x: lx,
          y: ly + 4.4,
          z: lz,
          color: 0xffd592,
          intensity: 2.0,
          distance: 24,
        });
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 7. DEDICATED 3D HERO CHURCHES (SANT'AGATA AL BORGO & SS. SACRAMENTO AL BORGO)
  // ═══════════════════════════════════════════════════════════════════════════
  // 7A. CHIESA DI SANT'AGATA AL BORGO (1669/1709 — North side, WAY 122664308)
  {
    const ch = new THREE.Group();
    // Exact center of main nave aligned to WAY 122664308 (front facade at z = -1763.8 facing South!)
    ch.position.set(CHIESA_SANT_AGATA_BORGO_CENTER.x, PAVE_Y, CHIESA_SANT_AGATA_BORGO_CENTER.z);
    group.add(ch);

    // Front facade lies at local z = +21.7 (world z = -1763.8); apse at local z = -21.7 (world z = -1807.2)
    // Main nave body (shifted slightly east matching WAY 122664308 x ∈ [-335.3..-321.1])
    const naveCx = 3.1; // world x = -328.2
    const naveW = 14.0;
    const naveD = 36.0;
    const naveH = 14.6;

    // Battered Etna lava-stone plinth
    addBox(ch, 20.2, 2.2, 8.2, 0, 1.1, 17.6, lavaMat, true, true);
    addBox(ch, naveW + 0.6, 2.0, naveD, naveCx, 1.0, 2.0, lavaMat, true, true);

    // Main nave stucco walls + terracotta pitched roof
    addBox(ch, naveW, naveH, naveD, naveCx, 2.0 + naveH * 0.5, 2.0, warmPlasterMat, true, true);

    // Pitched nave roof (two sloped slabs)
    const roofW = naveW * 0.54;
    for (const side of [-1, 1]) {
      const slope = new THREE.Mesh(UNIT_BOX, roofTileMat);
      slope.scale.set(roofW, 0.35, naveD + 0.6);
      slope.position.set(naveCx + side * (naveW * 0.25), 2.0 + naveH + 1.35, 2.0);
      slope.rotation.z = -side * 0.36;
      slope.castShadow = true;
      ch.add(slope);
    }

    // Semicircular northern apse (local z = -16..-21.5)
    const apse = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.8, 12.8, 16, 1, false, Math.PI, Math.PI), warmPlasterMat);
    apse.position.set(naveCx, 8.4, -15.8);
    apse.castShadow = true;
    ch.add(apse);
    const apseRoof = new THREE.Mesh(new THREE.ConeGeometry(7.0, 3.2, 16, 1, false, Math.PI, Math.PI), roofTileMat);
    apseRoof.position.set(naveCx, 16.4, -15.8);
    ch.add(apseRoof);

    // Projecting Baroque Southern Facade Wall (local z = +21.5, full width 20m across WAY 122664308!)
    addBox(ch, 19.8, 13.8, 1.8, 0, 2.2 + 6.9, 20.8, palePlasterMat, true, true);
    // Upper central attic + Baroque scrolled pediment gable
    addBox(ch, 11.4, 4.2, 1.6, 0, 17.6, 20.8, palePlasterMat, true, true);
    const pedGable = new THREE.Mesh(new THREE.ConeGeometry(6.4, 2.8, 3), comisoStoneMat);
    pedGable.position.set(0, 20.9, 20.9);
    pedGable.rotation.y = Math.PI * 0.5;
    pedGable.scale.set(0.28, 1, 1.15);
    ch.add(pedGable);
    // Wrought-iron gable cross
    addBox(ch, 0.14, 1.8, 0.14, 0, 23.0, 20.9, wroughtIronMat);
    addBox(ch, 0.95, 0.14, 0.14, 0, 23.4, 20.9, wroughtIronMat);

    // Entrance steps (Sagrato facing Piazza Cavour Nord)
    for (let s = 0; s < 5; s++) {
      addBox(ch, 8.8 + s * 0.6, 0.24, 0.55, 0, 0.12 + (4 - s) * 0.22, 22.0 + s * 0.42, lavaMat, false, true);
    }

    // Paired Baroque Comiso-stone pilasters & cornices across the facade
    for (const px of [-8.8, -5.6, -2.8, 2.8, 5.6, 8.8]) {
      addBox(ch, 0.72, 13.4, 0.45, px, 8.9, 21.82, comisoStoneMat, true, true);
    }
    addBox(ch, 20.4, 0.75, 0.85, 0, 9.6, 21.9, comisoStoneMat, true, true);
    addBox(ch, 20.6, 0.85, 0.95, 0, 15.8, 21.9, comisoStoneMat, true, true);

    // Central Baroque Portal + Broken Tympanum + Niche with Bust of Sant'Agata
    addBox(ch, 3.4, 5.2, 0.55, 0, 4.8, 21.8, comisoStoneMat, true, true);
    addBox(ch, 2.35, 4.3, 0.35, 0, 4.35, 21.95, darkOakMat);
    // Tympanum cornice + Sant'Agata bust in niche
    addBox(ch, 4.1, 0.48, 0.72, 0, 7.6, 22.0, comisoStoneMat);
    addBox(ch, 1.25, 1.55, 0.38, 0, 8.65, 21.85, darkLavaMat);
    const bust = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), carraraMarbleMat);
    bust.position.set(0, 8.85, 22.05);
    ch.add(bust);

    // Flanking recessed niches with dark lava-stone statues of Saints Peter & Paul
    for (const sx of [-4.2, 4.2]) {
      addBox(ch, 1.45, 3.2, 0.35, sx, 5.4, 21.82, darkLavaMat);
      const st = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.45, 5, 8), lavaMat);
      st.position.set(sx, 5.15, 21.98);
      ch.add(st);
    }

    // Upper central choir window with Baroque stone balustrade
    addBox(ch, 2.4, 3.6, 0.42, 0, 12.6, 21.85, darkOakMat);
    addBox(ch, 2.9, 0.42, 0.65, 0, 14.55, 21.95, comisoStoneMat);
    addBox(ch, 2.9, 0.85, 0.55, 0, 10.6, 21.95, comisoStoneMat);

    // Right-hand (East) Bell Tower with Clock Dial, 4 Bell Arches & Octagonal Spire!
    const towerX = 7.4;
    const towerZ = 18.8;
    addBox(ch, 4.8, 20.5, 4.8, towerX, 10.25, towerZ, palePlasterMat, true, true);
    // White stone quoins & cornices on bell tower
    addBox(ch, 5.2, 0.55, 5.2, towerX, 16.2, towerZ, comisoStoneMat);
    addBox(ch, 5.3, 0.55, 5.3, towerX, 20.6, towerZ, comisoStoneMat);
    // Clock dial facing Piazza Cavour!
    const clockMat = new THREE.MeshStandardMaterial({ map: makeClockDialTexture(), roughness: 0.35 });
    const clockFace = new THREE.Mesh(new THREE.CircleGeometry(1.18, 24), clockMat);
    clockFace.position.set(towerX, 14.2, towerZ + 2.46);
    ch.add(clockFace);
    // Belfry arched openings + suspended bronze bells
    for (let f = 0; f < 4; f++) {
      const fa = (f / 4) * Math.PI * 2;
      const openBox = new THREE.Mesh(UNIT_BOX, darkLavaMat);
      openBox.scale.set(1.65, 2.6, 0.4);
      openBox.position.set(towerX + Math.sin(fa) * 2.28, 18.4, towerZ + Math.cos(fa) * 2.28);
      openBox.rotation.y = fa;
      ch.add(openBox);
    }
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.85, 10), bronzeMat);
    bell.position.set(towerX, 18.3, towerZ);
    ch.add(bell);
    // Octagonal spire + cross
    const spireBase = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.15, 1.4, 8), comisoStoneMat);
    spireBase.position.set(towerX, 21.5, towerZ);
    ch.add(spireBase);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.85, 5.6, 8), comisoStoneMat);
    spire.position.set(towerX, 25.0, towerZ);
    spire.castShadow = true;
    ch.add(spire);
    addBox(ch, 0.12, 1.7, 0.12, towerX, 28.4, towerZ, wroughtIronMat);
    addBox(ch, 0.88, 0.12, 0.12, towerX, 28.8, towerZ, wroughtIronMat);

    // West twin body (matching WAY 122664308 projecting west wing x ∈ [-341.5..-335.3])
    addBox(ch, 6.2, 11.2, 6.2, -7.0, 5.6, 18.8, warmPlasterMat, true, true);
    addBox(ch, 6.6, 0.45, 6.6, -7.0, 11.4, 18.8, comisoStoneMat);

    colliders.push({
      minX: -341.8,
      maxX: -320.8,
      minZ: -1807.5,
      maxZ: -1763.5,
    });
  }

  // 7B. CHIESA DEL SANTISSIMO SACRAMENTO AL BORGO (SE Corner along Via Etnea, WAY 89448759)
  {
    const ss = new THREE.Group();
    ss.position.set(CHIESA_SS_SACRAMENTO_BORGO_CENTER.x, PAVE_Y, CHIESA_SS_SACRAMENTO_BORGO_CENTER.z);
    ss.rotation.y = CHIESA_SS_SACRAMENTO_BORGO_YAW;
    group.add(ss);

    // Local -Z faces NNW onto Piazza Cavour Sud; Local +X faces East onto Via Etnea
    const naveW = 14.2;
    const naveD = 29.0;
    const naveH = 13.8;

    // Base plinth + main cream-stucco church hall
    addBox(ss, naveW + 0.4, 1.5, naveD + 0.4, -0.4, 0.75, 0.5, lavaMat, true, true);
    addBox(ss, naveW, naveH, naveD, -0.4, 1.5 + naveH * 0.5, 0.5, palePlasterMat, true, true);

    // Pitched terracotta roof along longitudinal nave
    for (const side of [-1, 1]) {
      const slope = new THREE.Mesh(UNIT_BOX, roofTileMat);
      slope.scale.set(naveW * 0.55, 0.34, naveD + 0.6);
      slope.position.set(-0.4 + side * (naveW * 0.25), 1.5 + naveH + 1.3, 0.5);
      slope.rotation.z = -side * 0.36;
      slope.castShadow = true;
      ss.add(slope);
    }

    // Northern Front Facade (local z = -14.2) facing Piazza Cavour & Via Etnea
    const facZ = -14.2;
    addBox(ss, 14.8, 14.6, 1.2, -0.4, 8.3, facZ, palePlasterMat, true, true);
    // Triangular crowning pediment
    const ssPed = new THREE.Mesh(new THREE.ConeGeometry(7.6, 2.7, 3), comisoStoneMat);
    ssPed.position.set(-0.4, 16.9, facZ - 0.1);
    ssPed.rotation.y = Math.PI * 0.5;
    ssPed.scale.set(0.24, 1, 1.0);
    ss.add(ssPed);

    // Comiso white-stone pilasters & entablatures
    for (const px of [-6.8, -3.6, 2.8, 6.0]) {
      addBox(ss, 0.72, 13.8, 0.42, px, 8.2, facZ - 0.65, comisoStoneMat, true, true);
    }
    addBox(ss, 15.2, 0.68, 0.8, -0.4, 8.6, facZ - 0.7, comisoStoneMat);
    addBox(ss, 15.4, 0.75, 0.88, -0.4, 15.3, facZ - 0.7, comisoStoneMat);

    // Entrance steps + Comiso portal + arched upper choir window
    for (let s = 0; s < 4; s++) {
      addBox(ss, 6.2 + s * 0.5, 0.24, 0.5, -0.4, 0.12 + (3 - s) * 0.22, facZ - 0.9 - s * 0.4, lavaMat);
    }
    addBox(ss, 3.2, 4.9, 0.48, -0.4, 3.85, facZ - 0.68, comisoStoneMat);
    addBox(ss, 2.2, 4.0, 0.32, -0.4, 3.4, facZ - 0.82, darkOakMat);
    addBox(ss, 3.8, 0.45, 0.65, -0.4, 6.45, facZ - 0.78, comisoStoneMat);

    // Large upper framed rectangular window
    addBox(ss, 2.35, 3.4, 0.42, -0.4, 11.6, facZ - 0.68, darkOakMat);
    addBox(ss, 2.95, 0.38, 0.62, -0.4, 13.45, facZ - 0.76, comisoStoneMat);

    // Iconic Slender Campanile at NE corner along Via Etnea (matching Street View image_9ac326d6.png!)
    const campX = 5.6;
    const campZ = -11.6;
    addBox(ss, 4.1, 18.8, 4.1, campX, 9.4, campZ, palePlasterMat, true, true);
    // Horizontal white stone cornices & arched belfry openings on upper campanile
    addBox(ss, 4.5, 0.48, 4.5, campX, 13.6, campZ, comisoStoneMat);
    addBox(ss, 4.6, 0.52, 4.6, campX, 18.8, campZ, comisoStoneMat);

    for (let f = 0; f < 4; f++) {
      const fa = (f / 4) * Math.PI * 2;
      const archOpen = new THREE.Mesh(UNIT_BOX, darkLavaMat);
      archOpen.scale.set(1.5, 2.8, 0.36);
      archOpen.position.set(campX + Math.sin(fa) * 1.94, 16.3, campZ + Math.cos(fa) * 1.94);
      archOpen.rotation.y = fa;
      ss.add(archOpen);
      // Lower arched window on Via Etnea & Piazza side
      const lowOpen = new THREE.Mesh(UNIT_BOX, darkLavaMat);
      lowOpen.scale.set(1.15, 2.2, 0.32);
      lowOpen.position.set(campX + Math.sin(fa) * 1.94, 10.9, campZ + Math.cos(fa) * 1.94);
      lowOpen.rotation.y = fa;
      ss.add(lowOpen);
    }
    const ssBell = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.74, 10), bronzeMat);
    ssBell.position.set(campX, 16.2, campZ);
    ss.add(ssBell);

    // Distinctive curved scrolled pedestal + polychrome pointed pinnacle (cuspide)
    const cuspBase = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.95, 1.35, 8), comisoStoneMat);
    cuspBase.position.set(campX, 19.7, campZ);
    ss.add(cuspBase);
    const cuspSpire = new THREE.Mesh(new THREE.ConeGeometry(1.58, 4.4, 8), warmPlasterMat);
    cuspSpire.position.set(campX, 22.5, campZ);
    cuspSpire.castShadow = true;
    ss.add(cuspSpire);
    // Decorative dark-stone banding rings on pinnacle
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 6, 8), darkLavaMat);
    band.rotation.x = Math.PI * 0.5;
    band.position.set(campX, 21.5, campZ);
    ss.add(band);
    // Slender wrought-iron spire cross
    addBox(ss, 0.1, 1.65, 0.1, campX, 25.4, campZ, wroughtIronMat);
    addBox(ss, 0.78, 0.1, 0.1, campX, 25.8, campZ, wroughtIronMat);

    // Side facade pilasters facing Via Etnea (+X)
    for (let iz = -9; iz <= 11; iz += 5) {
      addBox(ss, 0.42, 12.6, 0.65, 6.75, 7.8, iz, comisoStoneMat);
    }

    colliders.push({
      minX: -305.5,
      maxX: -286.2,
      minZ: -1640.0,
      maxZ: -1606.2,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 8. ORDERED SOUTH PARKING APRON & VIA ETNEA DIAGONAL PARKING PROMENADE
  // ═══════════════════════════════════════════════════════════════════════════
  {
    // Ordered walkable/drivable South Parking Apron
    const spGeo = buildWorldPolyExtrude(PIAZZA_CAVOUR_SOUTH_PARKING_POLYGON, southParkY, 0.08);
    const spMesh = new THREE.Mesh(spGeo, asphaltMat);
    spMesh.receiveShadow = true;
    group.add(spMesh);
    buildPolyCurb(PIAZZA_CAVOUR_SOUTH_PARKING_POLYGON, southParkY - 0.04, 0.10, 0.24, lavaMat, group);

    // Two clean raised basalt-curb traffic/divider islands inside South Parking Apron
    const addParkingIsland = (cx: number, cz: number, len: number, w: number, rotY: number) => {
      const isl = new THREE.Group();
      isl.position.set(cx, southParkY, cz);
      isl.rotation.y = rotY;
      addBox(isl, len, 0.14, w, 0, 0.07, 0, sidewalkMat, false, true);
      addBox(isl, len + 0.18, 0.15, 0.14, 0, 0.075, w * 0.5, lavaMat);
      addBox(isl, len + 0.18, 0.15, 0.14, 0, 0.075, -w * 0.5, lavaMat);
      group.add(isl);
    };
    addParkingIsland(-334.0, -1639.5, 24.0, 1.35, 0.19);
    addParkingIsland(-332.5, -1629.0, 22.0, 1.35, 0.19);

    // Painted white diagonal parking stall markings in South Parking Apron
    const stallGroup = new THREE.Group();
    stallGroup.position.set(-334.0, southParkY + 0.02, -1635.5);
    stallGroup.rotation.y = 0.19;
    for (let s = -4; s <= 4; s++) {
      // North row stalls
      addBox(stallGroup, 0.11, 0.015, 4.3, s * 2.55, 0, -6.5, stripeWhiteMat);
      // Middle row stalls
      addBox(stallGroup, 0.11, 0.015, 4.3, s * 2.55, 0, 1.5, stripeWhiteMat);
    }
    group.add(stallGroup);

    // Pedestrian crosswalk stripes connecting Piazza Cavour garden & south parking
    const addCrosswalk = (cx: number, cz: number, rotY: number, count = 6) => {
      const cw = new THREE.Group();
      cw.position.set(cx, PAVE_Y + 0.015, cz);
      cw.rotation.y = rotY;
      for (let i = 0; i < count; i++) {
        addBox(cw, 0.45, 0.015, 2.8, (i - (count - 1) * 0.5) * 0.92, 0, 0, stripeWhiteMat);
      }
      group.add(cw);
    };
    addCrosswalk(-320.0, -1653.2, 0.22, 6);
    addCrosswalk(-292.0, -1660.5, 0.22, 5);
    addCrosswalk(-355.0, -1655.0, Math.PI * 0.5, 5);

    // Via Etnea East Diagonal Parking & Promenade Island
    const esGeo = buildWorldPolyExtrude(PIAZZA_CAVOUR_ETNEA_EAST_STRIP_POLYGON, eastStripY, 0.08);
    const esMesh = new THREE.Mesh(esGeo, sidewalkMat);
    esMesh.receiveShadow = true;
    group.add(esMesh);
    buildPolyCurb(PIAZZA_CAVOUR_ETNEA_EAST_STRIP_POLYGON, eastStripY - 0.04, 0.11, 0.28, lavaMat, group);
  }

  return { group, colliders, circleColliders, lampLights };
}
