import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { mulberry32 } from '../../utils';
import { pointInPolygon2D } from '../orientedFrame';
import { getActiveCityNatureCollector } from '../natureGlbLoader';
import {
  VILLA_BELLINI_FRAME,
  VILLA_BELLINI_LAYOUT,
  VILLA_BELLINI_BLOCKS,
  VILLA_BELLINI_NS_STREETS,
  VILLA_BELLINI_EW_STREETS,
  VILLA_BELLINI_LANDMARKS,
  VILLA_BELLINI_POLYGON,
  PIAZZA_ROMA_POLYGON,
  PIAZZA_ROMA_CENTER,
  PIAZZA_ROMA_PARTERRES,
  PIAZZA_ROMA_KIOSKS,
  VILLA_SANT_EUPLIO_POLYLINE,
  VILLA_SANT_EUPLIO_TUNNEL,
  VILLA_SANT_EUPLIO_BRIDGE_POLYGON,
  VILLA_BELLINI_WORLD_CENTER,
  VILLA_BELLINI_MONUMENTS,
  villaLocalToWorld,
  villaWorldToLocal,
  isPointInExpandedVillaBellini,
  isInViaSantEuplioRoadway,
  isInViaSantEuplioRoadwayLocal,
  villaBelliniGroundHeight,
  villaBelliniGroundHeightLocal,
  villaBelliniLocationName,
  distanceToPolygonEdge2D,
  distanceToPolyline2D,
} from './villaBelliniLayout';

export {
  VILLA_BELLINI_FRAME,
  VILLA_BELLINI_LAYOUT,
  VILLA_BELLINI_BLOCKS,
  VILLA_BELLINI_NS_STREETS,
  VILLA_BELLINI_EW_STREETS,
  VILLA_BELLINI_LANDMARKS,
  VILLA_BELLINI_POLYGON,
  PIAZZA_ROMA_POLYGON,
  PIAZZA_ROMA_CENTER,
  VILLA_SANT_EUPLIO_BRIDGE_POLYGON,
  VILLA_BELLINI_WORLD_CENTER,
  VILLA_BELLINI_MONUMENTS,
  villaLocalToWorld,
  villaWorldToLocal,
  isPointInExpandedVillaBellini,
  isInViaSantEuplioRoadway,
  isInViaSantEuplioRoadwayLocal,
  villaBelliniGroundHeight,
  villaBelliniGroundHeightLocal,
  villaBelliniLocationName,
};

export interface StreetNS {
  x: number;
  w: number;
  name: string;
  spans?: [number, number][];
}

export interface StreetEW {
  z: number;
  w: number;
  name: string;
  xs?: [number, number][];
}

/** Procedural canvas texture for the iconic Orologio Floreale & "CATANIA · GIARDINO BELLINI" dial. */
function makeFloralClockTexture(isCalendar = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  ctx.fillStyle = '#336b32';
  ctx.fillRect(0, 0, 512, 512);

  ctx.beginPath();
  ctx.arc(cx, cy, 242, 0, Math.PI * 2);
  ctx.fillStyle = isCalendar ? '#b94429' : '#c94c2c';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 218, 0, Math.PI * 2);
  ctx.fillStyle = isCalendar ? '#e0b84b' : '#e8c456';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 196, 0, Math.PI * 2);
  ctx.fillStyle = '#3f7c3c';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 158, 0, Math.PI * 2);
  ctx.fillStyle = '#eae3cf';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#2d5a2b';
  ctx.stroke();

  if (isCalendar) {
    ctx.fillStyle = '#8b2f1c';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CATANIA', cx, cy - 64);
    ctx.fillStyle = '#253924';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.fillText('VILLA BELLINI', cx, cy);
    ctx.fillStyle = '#2c5b2d';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('1883', cx, cy + 56);
  } else {
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    ctx.fillStyle = '#253924';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(numerals[i], cx + Math.cos(a) * 128, cy + Math.sin(a) * 128);
    }

    ctx.fillStyle = '#8b2f1c';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('CATANIA', cx, cy - 50);
    ctx.fillStyle = '#2c5b2d';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText('GIARDINO BELLINI', cx, cy + 54);

    ctx.strokeStyle = '#1f2326';
    ctx.lineCap = 'round';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - 56, cy - 42);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 82, cy - 52);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#a33622';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Procedural limestone sign texture for the 1932 Via Etnea monumental portal. */
function makePortalSignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5dcc7';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#6f6452';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#2b2620';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 48);
  ctx.fillStyle = '#5a5042';
  ctx.font = '600 20px Georgia, serif';
  ctx.fillText(subtitle, 256, 90);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Build a flat ground polygon mesh (lying cleanly on XZ at height `y`). */
function makeGroundShapeMesh(
  poly: readonly (readonly [number, number])[],
  y: number,
  mat: THREE.Material,
  extrudeDepth = 0,
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(poly[0][0], -poly[0][1]);
  for (let i = 1; i < poly.length; i++) {
    shape.lineTo(poly[i][0], -poly[i][1]);
  }
  shape.closePath();

  const geo =
    extrudeDepth > 0
      ? new THREE.ExtrudeGeometry(shape, { depth: extrudeDepth, bevelEnabled: false })
      : new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  if (extrudeDepth > 0) mesh.castShadow = true;
  return mesh;
}

/**
 * Build the sculpted 1:1 terrain mesh strictly clipped inside `VILLA_BELLINI_POLYGON`
 * with a clean roadway cutout along `VILLA_SANT_EUPLIO_POLYLINE` so zero triangles
 * leak onto surrounding city streets or block the Via Sant'Euplio underpass.
 */
function buildClippedVillaTerrain(sidewalkY: number, isSoftwareGl: boolean): THREE.Mesh {
  const m = VILLA_BELLINI_MONUMENTS;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [px, pz] of VILLA_BELLINI_POLYGON) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  }
  minX -= 2;
  maxX += 2;
  minZ -= 2;
  maxZ += 2;

  const segX = isSoftwareGl ? 68 : 108;
  const segZ = isSoftwareGl ? 108 : 172;
  const rows = segZ + 1;
  const cols = segX + 1;

  const positions = new Float32Array(rows * cols * 3);
  const colors = new Float32Array(rows * cols * 3);

  const grassLow = new THREE.Color(0x3a6e34);
  const grassHill = new THREE.Color(0x4a823c);
  const gravelPath = new THREE.Color(0xd5c9ad);
  const sandArena = new THREE.Color(0xd8c39b);
  const limestone = new THREE.Color(0xded5be);
  const tmpColor = new THREE.Color();

  const pm = m.parcoMaestranze;
  const cosPm = Math.cos(-pm.yaw);
  const sinPm = Math.sin(-pm.yaw);

  // Staircase / Cavalcavia corridor axis
  const stairAx = m.scaloneBottom.x;
  const stairAz = m.scaloneBottom.z;
  const stairDx = m.vascaCigni.x - stairAx;
  const stairDz = m.vascaCigni.z - stairAz;
  const stairLen = Math.hypot(stairDx, stairDz);
  const stairUx = stairDx / stairLen;
  const stairUz = stairDz / stairLen;

  // Main N-S central spine connecting Collina Sud -> Criptoportico -> Maestranze -> Collina Nord -> North Gate
  const spinePath: readonly [number, number][] = [
    [m.southGate.x, m.southGate.z],
    [m.collinaSud.x, m.collinaSud.z],
    [m.criptoportico.x, m.criptoportico.z],
    [pm.x, pm.z],
    [m.collinaNord.x, m.collinaNord.z],
    [m.nwRing.x, m.nwRing.z],
    [m.northGate.x, m.northGate.z],
  ];

  // Radial walkway from Vasca dei Cigni -> Chiosco Bellini -> Maestranze -> Criptoportico
  const eastBranchPath: readonly [number, number][] = [
    [m.vascaCigni.x, m.vascaCigni.z],
    [m.chioscoBellini.x, m.chioscoBellini.z],
    [-248.0, -1012.0],
    [pm.x, pm.z],
  ];
  const vascaCriptoPath: readonly [number, number][] = [
    [m.vascaCigni.x, m.vascaCigni.z],
    [-250.0, -952.0],
    [m.criptoportico.x, m.criptoportico.z],
  ];

  let vi = 0;
  for (let rz = 0; rz < rows; rz++) {
    const wz = minZ + ((maxZ - minZ) * rz) / segZ;
    for (let cx = 0; cx < cols; cx++) {
      const wx = minX + ((maxX - minX) * cx) / segX;
      const dEuplio = distanceToPolyline2D(wx, wz, VILLA_SANT_EUPLIO_POLYLINE);
      let y = villaBelliniGroundHeight(wx, wz, sidewalkY, 5.0);
      if (y === null || dEuplio < VILLA_SANT_EUPLIO_TUNNEL.roadHalfW + 0.35) {
        y = sidewalkY - 0.1;
      }

      positions[vi * 3] = wx;
      positions[vi * 3 + 1] = y;
      positions[vi * 3 + 2] = wz;

      // Surface vertex coloring
      let isPlaza = false;
      let isArena = false;
      let isPath = false;

      // Parco Maestranze / Piazzale delle Carrozze sand oval
      const dxPm = wx - pm.x;
      const dzPm = wz - pm.z;
      const lxPm = dxPm * cosPm - dzPm * sinPm;
      const lzPm = dxPm * sinPm + dzPm * cosPm;
      if (Math.hypot(lxPm / pm.rx, lzPm / pm.rz) <= 1.0) {
        isArena = true;
      }

      // Collina Nord 23.5 m Belvedere ring & Collina Sud pavilion crown & Vasca dei Cigni & NW Ring
      const dNord = Math.hypot(wx - m.collinaNord.x, wz - m.collinaNord.z);
      const dSud = Math.hypot(wx - m.collinaSud.x, wz - m.collinaSud.z);
      const dVasca = Math.hypot(wx - m.vascaCigni.x, wz - m.vascaCigni.z);
      const dNw = Math.hypot(wx - m.nwRing.x, wz - m.nwRing.z);
      const dCripto = Math.hypot(wx - m.criptoportico.x, wz - m.criptoportico.z);

      if (dNord <= m.collinaNord.belvedereR + 1.5 || dSud <= 14.0 || dVasca <= 15.5 || dNw <= 12.0 || dCripto <= 12.0) {
        isPlaza = true;
      }

      // Promenades & stair axis
      const sAlong = (wx - stairAx) * stairUx + (wz - stairAz) * stairUz;
      const sPerp = Math.abs((wx - stairAx) * -stairUz + (wz - stairAz) * stairUx);
      if (sAlong >= -2 && sAlong <= stairLen + 8 && sPerp <= 11.0) {
        isPath = true;
      }
      if (
        distanceToPolyline2D(wx, wz, m.vialeUominiPath) <= 6.2 ||
        distanceToPolyline2D(wx, wz, spinePath) <= 5.4 ||
        distanceToPolyline2D(wx, wz, eastBranchPath) <= 4.8 ||
        distanceToPolyline2D(wx, wz, vascaCriptoPath) <= 4.6
      ) {
        isPath = true;
      }
      // Hilltop ring paths
      if (Math.abs(dNord - 31.0) <= 3.6 || Math.abs(dSud - 24.0) <= 3.2) {
        isPath = true;
      }

      if (isPlaza) {
        tmpColor.copy(limestone);
      } else if (isArena) {
        tmpColor.copy(sandArena);
      } else if (isPath) {
        tmpColor.copy(gravelPath);
      } else {
        const elevT = Math.max(0, Math.min(1, (y - 2.0) / 7.0));
        const patchNoise = Math.sin(wx * 0.08) * Math.cos(wz * 0.07) * 0.06;
        tmpColor.copy(grassLow).lerp(grassHill, elevT);
        tmpColor.offsetHSL(0, 0, patchNoise);
      }

      colors[vi * 3] = tmpColor.r;
      colors[vi * 3 + 1] = tmpColor.g;
      colors[vi * 3 + 2] = tmpColor.b;
      vi++;
    }
  }

  // Emit ONLY triangles strictly inside VILLA_BELLINI_POLYGON and OUTSIDE the open Via Sant'Euplio roadway
  const indicesList: number[] = [];
  const keepTri = (i0: number, i1: number, i2: number): boolean => {
    const cx = (positions[i0 * 3] + positions[i1 * 3] + positions[i2 * 3]) / 3;
    const cz = (positions[i0 * 3 + 2] + positions[i1 * 3 + 2] + positions[i2 * 3 + 2]) / 3;
    if (!pointInPolygon2D(cx, cz, VILLA_BELLINI_POLYGON)) return false;
    if (distanceToPolyline2D(cx, cz, VILLA_SANT_EUPLIO_POLYLINE) < VILLA_SANT_EUPLIO_TUNNEL.roadHalfW + 0.15) {
      return false;
    }
    return true;
  };

  for (let rz = 0; rz < segZ; rz++) {
    for (let cx = 0; cx < segX; cx++) {
      const a = rz * cols + cx;
      const b = a + 1;
      const c = (rz + 1) * cols + cx;
      const d = c + 1;
      if (keepTri(a, c, b)) {
        indicesList.push(a, c, b);
      }
      if (keepTri(b, c, d)) {
        indicesList.push(b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indicesList);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  mesh.receiveShadow = true;
  return mesh;
}

/** Helper to build a traditional Catania octagonal Liberty kiosk (Chiosco Euplio, Chiosco Bellini, etc.). */
function buildSicilianKiosk(
  wx: number,
  wz: number,
  baseY: number,
  radius: number,
  warmStoneMat: THREE.Material,
  ironMat: THREE.Material,
  copperMat: THREE.Material,
  glassMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(wx, baseY, wz);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.08, 1.05, 8), warmStoneMat);
  plinth.position.y = 0.52;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, 2.25, 8), glassMat);
  body.position.y = 2.15;
  g.add(body);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.35, 6), ironMat);
    col.position.set(Math.cos(a) * radius * 0.92, 2.2, Math.sin(a) * radius * 0.92);
    g.add(col);
  }

  const eave = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.15, radius * 1.02, 0.42, 8), ironMat);
  eave.position.y = 3.45;
  eave.castShadow = true;
  g.add(eave);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.88, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), copperMat);
  dome.position.y = 3.6;
  dome.castShadow = true;
  g.add(dome);

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 6), ironMat);
  finial.position.y = 3.6 + radius * 0.88 + 0.4;
  g.add(finial);

  return g;
}

/**
 * Build the complete 1:1 Giardino / Villa Bellini, Via Sant'Euplio Underpass & Piazza Roma
 * directly in Pure Geographic North world space.
 */
export function buildVillaBelliniLandmark(
  worldStaticGroup: THREE.Group,
  boxes: AABB[],
  circles: CircleCollider[],
  lampMats: THREE.MeshStandardMaterial[],
  sidewalkY: number,
  isSoftwareGl: boolean,
): void {
  const m = VILLA_BELLINI_MONUMENTS;
  const tun = VILLA_SANT_EUPLIO_TUNNEL;
  const rng = mulberry32(18830106);

  const root = new THREE.Group();
  root.name = 'VillaBelliniExpanded';
  worldStaticGroup.add(root);

  const addWorldBox = (wx: number, wz: number, halfW: number, halfD: number) => {
    boxes.push({ minX: wx - halfW, maxX: wx + halfW, minZ: wz - halfD, maxZ: wz + halfD });
  };

  // Shared PBR Materials
  const limestoneMat = new THREE.MeshStandardMaterial({ color: 0xe3dac6, roughness: 0.78 });
  const warmStoneMat = new THREE.MeshStandardMaterial({ color: 0xd6cab1, roughness: 0.82 });
  const basaltMat = new THREE.MeshStandardMaterial({ color: 0x2c2e33, roughness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.45, metalness: 0.75 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x4b8773, roughness: 0.42, metalness: 0.55 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.52 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0x9e5942, roughness: 0.78 });
  const glassKioskMat = new THREE.MeshStandardMaterial({ color: 0x3b4d54, roughness: 0.35, metalness: 0.25 });
  const turfMat = new THREE.MeshStandardMaterial({ color: 0x396c34, roughness: 0.92 });
  const piazzaStoneMat = new THREE.MeshStandardMaterial({ color: 0x625d55, roughness: 0.86 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x2a889e,
    roughness: 0.16,
    metalness: 0.18,
  });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.92 });
  const palmCanopyMat = new THREE.MeshStandardMaterial({ color: 0x2e6c32, roughness: 0.82 });
  const pineCanopyMat = new THREE.MeshStandardMaterial({ color: 0x27592c, roughness: 0.86 });
  const cypressMat = new THREE.MeshStandardMaterial({ color: 0x1f4924, roughness: 0.88 });
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x6f4c30, roughness: 0.78 });

  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff2cc,
    emissive: 0xffd27a,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });
  lampMats.push(lampGlowMat);

  // ── 1. Exact Clipped Multi-Level Terrain Mesh ──
  const terrain = buildClippedVillaTerrain(sidewalkY, isSoftwareGl);
  root.add(terrain);

  // ── 2. True-Azimuth Via Sant'Euplio Underpass & Cavalcavia Monumentale Bridge ──
  const tunnelGroup = new THREE.Group();
  tunnelGroup.position.set(tun.centerX, 0, tun.centerZ);
  tunnelGroup.rotation.y = tun.roadYaw;
  root.add(tunnelGroup);

  const bridgeDeckW = 24.5; // spans across Via Sant'Euplio from East stair landing to West Vasca terrace
  const bridgeDeckD = 22.0; // pedestrian width over the 35m tunnel segment
  const bridgeDeck = new THREE.Mesh(
    new THREE.BoxGeometry(bridgeDeckW, 0.42, bridgeDeckD),
    limestoneMat,
  );
  bridgeDeck.position.set(0, tun.deckY - 0.21, 0);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  tunnelGroup.add(bridgeDeck);

  // Basalt & travertine retaining walls lining the Via Sant'Euplio tunnel portals
  for (const xSide of [-1, 1]) {
    const wallX = xSide * (tun.roadHalfW + 0.75);
    const retWall = new THREE.Mesh(new THREE.BoxGeometry(1.5, tun.deckY + 0.3, tun.length + 14.0), warmStoneMat);
    retWall.position.set(wallX, (tun.deckY + 0.3) * 0.5, 0);
    retWall.castShadow = true;
    retWall.receiveShadow = true;
    tunnelGroup.add(retWall);

    // Compact abutment colliders along retaining walls (keeping 13.6 m roadway completely clear!)
    for (const zOff of [-15, -5, 5, 15]) {
      const wp = new THREE.Vector3(wallX, 0, zOff).applyAxisAngle(new THREE.Vector3(0, 1, 0), tun.roadYaw);
      circles.push({ x: tun.centerX + wp.x, z: tun.centerZ + wp.z, r: 1.25 });
    }
  }

  // Decorative arched stone bridge parapets on North & South faces of the Cavalcavia
  for (const zSide of [-1, 1]) {
    const pz = zSide * (bridgeDeckD * 0.5 - 0.45);
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(bridgeDeckW, 1.12, 0.82), limestoneMat);
    parapet.position.set(0, tun.deckY + 0.56, pz);
    parapet.castShadow = true;
    tunnelGroup.add(parapet);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(tun.roadHalfW * 2 + 1.8, 0.55, 0.35), basaltMat);
    fascia.position.set(0, tun.deckY - 0.18, pz + zSide * 0.35);
    tunnelGroup.add(fascia);

    // Abutment piers flanking Via Sant'Euplio road
    for (const xSide of [-1, 1]) {
      const ax = xSide * (tun.roadHalfW + 0.85);
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.1, tun.deckY + 1.35, 2.1), warmStoneMat);
      pier.position.set(ax, (tun.deckY + 1.35) * 0.5, pz);
      pier.castShadow = true;
      tunnelGroup.add(pier);
    }
  }

  // Warm recessed ceiling strip under Cavalcavia for underpass visibility
  const ceilingStripMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: 0xffc66e,
    emissiveIntensity: 0.75,
    roughness: 0.4,
  });
  const ceilingStrip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, bridgeDeckD - 2.0), ceilingStripMat);
  ceilingStrip.position.set(0, tun.deckY - 0.46, 0);
  tunnelGroup.add(ceilingStrip);

  // ── 3. Via Etnea 1932 Monumental Entrance Portal & Grand Ceremonial Staircase ──
  const stairAx = m.scaloneBottom.x;
  const stairAz = m.scaloneBottom.z;
  const stairDx = m.scaloneTop.x - stairAx;
  const stairDz = m.scaloneTop.z - stairAz;
  const stairLen = Math.hypot(stairDx, stairDz);
  const stairYaw = Math.atan2(stairDz, -stairDx); // aligns local -X onto stair climbing direction

  const stairGroup = new THREE.Group();
  stairGroup.position.set(stairAx, 0, stairAz);
  stairGroup.rotation.y = stairYaw;
  root.add(stairGroup);

  const stairHalfW = 10.5;
  const stairSteps = 18;
  const stepDx = stairLen / stairSteps;
  for (let i = 0; i < stairSteps; i++) {
    const t = (i + 0.5) / stairSteps;
    const sx = -t * stairLen;
    const sy = sidewalkY + t * (tun.deckY - sidewalkY);
    const stepH = Math.max(0.45, sy - sidewalkY + 0.35);
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(stepDx + 0.28, stepH, stairHalfW * 2 - 0.4),
      i % 4 === 0 ? basaltMat : limestoneMat,
    );
    step.position.set(sx, sy - stepH * 0.5, 0);
    step.castShadow = true;
    step.receiveShadow = true;
    stairGroup.add(step);
  }

  // Balustrades climbing UP westward along local -X
  const slope = Math.atan2(tun.deckY - sidewalkY, stairLen);
  const balLen = Math.hypot(stairLen, tun.deckY - sidewalkY) + 1.2;
  for (const side of [-1, 1]) {
    const bz = side * (stairHalfW + 0.45);
    const bal = new THREE.Mesh(new THREE.BoxGeometry(balLen, 1.1, 0.9), limestoneMat);
    bal.position.set(-stairLen * 0.5, (sidewalkY + tun.deckY) * 0.5 + 0.45, bz);
    bal.rotation.z = -slope;
    bal.castShadow = true;
    bal.receiveShadow = true;
    stairGroup.add(bal);

    for (let k = 0; k < 6; k++) {
      const kt = (k + 0.5) / 6;
      const kx = -kt * stairLen;
      const ky = sidewalkY + kt * (tun.deckY - sidewalkY);
      const cheekH = Math.max(0.5, ky - sidewalkY + 0.3);
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(stairLen / 6 + 0.25, cheekH, 0.88), warmStoneMat);
      cheek.position.set(kx, ky - cheekH * 0.5, bz);
      cheek.receiveShadow = true;
      stairGroup.add(cheek);
    }
  }

  // 1932 Monumental Entrance Pylons & Sign Lintel facing Via Etnea
  const portalW = 10.5;
  const portalH = 5.6;
  const portalGroup = new THREE.Group();
  portalGroup.position.set(m.etneaGate.x, 0, m.etneaGate.z);
  portalGroup.rotation.y = stairYaw;
  root.add(portalGroup);

  for (const side of [-1, 1]) {
    const pz = side * (portalW * 0.5 + 1.4);
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.4, portalH, 2.4), limestoneMat);
    pylon.position.set(0, sidewalkY + portalH * 0.5, pz);
    pylon.castShadow = true;
    pylon.receiveShadow = true;
    portalGroup.add(pylon);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.6, 3.0), warmStoneMat);
    cap.position.set(0, sidewalkY + portalH + 0.3, pz);
    portalGroup.add(cap);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), marbleMat);
    finial.position.set(0, sidewalkY + portalH + 1.0, pz);
    portalGroup.add(finial);

    const wp = new THREE.Vector3(0, 0, pz).applyAxisAngle(new THREE.Vector3(0, 1, 0), stairYaw);
    circles.push({ x: m.etneaGate.x + wp.x, z: m.etneaGate.z + wp.z, r: 1.5 });
  }

  const signTex = makePortalSignTexture('GIARDINO BELLINI', 'CATANIA · 1932');
  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 1.45, portalW + 2.4),
    [
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 }),
      limestoneMat,
      limestoneMat,
      limestoneMat,
      limestoneMat,
    ],
  );
  signMesh.position.set(0, sidewalkY + portalH - 0.5, 0);
  signMesh.castShadow = true;
  portalGroup.add(signMesh);

  // ── 4. Orologio Floreale (North Bank) & Calendario Botanico (South Bank) flanking Scalone ──
  const buildFloralDial = (cx: number, cz: number, radius: number, isCalendar: boolean) => {
    const y = villaBelliniGroundHeight(cx, cz, sidewalkY, 5.0) ?? 2.2;
    const g = new THREE.Group();
    g.position.set(cx, y + 0.3, cz);
    g.rotation.z = -0.22; // tilt gently east toward Via Etnea
    root.add(g);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.75, radius + 1.2, 0.85, 28), warmStoneMat);
    rim.receiveShadow = true;
    g.add(rim);

    const face = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 28),
      new THREE.MeshStandardMaterial({ map: makeFloralClockTexture(isCalendar), roughness: 0.85 }),
    );
    face.rotation.x = -Math.PI / 2;
    face.rotation.z = Math.PI / 2;
    face.position.y = 0.45;
    g.add(face);
  };
  buildFloralDial(m.orologioFloreale.x, m.orologioFloreale.z, m.orologioFloreale.radius, false);
  buildFloralDial(m.calendarioFloreale.x, m.calendarioFloreale.z, m.calendarioFloreale.radius, true);

  // Historic Kiosks in the eastern terrace wing (Boutique del Gelato & Chiosco Bellini)
  const bgY = villaBelliniGroundHeight(m.boutiqueGelato.x, m.boutiqueGelato.z, sidewalkY, 5.0) ?? sidewalkY;
  root.add(buildSicilianKiosk(m.boutiqueGelato.x, m.boutiqueGelato.z, bgY, 2.2, warmStoneMat, ironMat, copperMat, glassKioskMat));
  circles.push({ x: m.boutiqueGelato.x, z: m.boutiqueGelato.z, r: 2.3 });

  const cbY = villaBelliniGroundHeight(m.chioscoBellini.x, m.chioscoBellini.z, sidewalkY, 5.0) ?? 2.8;
  root.add(buildSicilianKiosk(m.chioscoBellini.x, m.chioscoBellini.z, cbY, 2.1, warmStoneMat, ironMat, copperMat, glassKioskMat));
  circles.push({ x: m.chioscoBellini.x, z: m.chioscoBellini.z, r: 2.2 });

  // ── 5. Vasca dei Cigni, Criptoportico Colonade & Busto di Vincenzo Bellini ──
  const vc = m.vascaCigni;
  const vcY = villaBelliniGroundHeight(vc.x, vc.z, sidewalkY, 5.0) ?? 4.0;
  const pondGroup = new THREE.Group();
  pondGroup.position.set(vc.x, vcY, vc.z);
  root.add(pondGroup);

  const pondRim = new THREE.Mesh(new THREE.CylinderGeometry(vc.rx, vc.rx + 0.65, 0.72, 28), limestoneMat);
  pondRim.position.y = 0.36;
  pondRim.receiveShadow = true;
  pondGroup.add(pondRim);

  const pondWater = new THREE.Mesh(new THREE.CylinderGeometry(vc.rx * 0.92, vc.rx * 0.92, 0.14, 28), waterMat);
  pondWater.position.y = 0.58;
  pondGroup.add(pondWater);

  const grotto = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 1), basaltMat);
  grotto.scale.set(1.2, 0.85, 1.2);
  grotto.position.y = 1.55;
  grotto.castShadow = true;
  pondGroup.add(grotto);

  const jet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.65, 2.6, 10),
    new THREE.MeshStandardMaterial({ color: 0xbceaf5, transparent: true, opacity: 0.72, roughness: 0.15 }),
  );
  jet.position.y = 2.75;
  pondGroup.add(jet);

  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * Math.PI * 2 + 0.5;
    const swan = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 6), marbleMat);
    swan.scale.set(1.45, 0.85, 0.9);
    swan.position.set(Math.cos(a) * vc.rx * 0.54, 0.8, Math.sin(a) * vc.rz * 0.54);
    swan.rotation.y = a;
    pondGroup.add(swan);
  }
  circles.push({ x: vc.x, z: vc.z, r: vc.rx * 0.95 });

  // Criptoportico Semi-Circular Classical Colonnade
  const cr = m.criptoportico;
  const crY = villaBelliniGroundHeight(cr.x, cr.z, sidewalkY, 5.0) ?? 3.0;
  const crGroup = new THREE.Group();
  crGroup.position.set(cr.x, crY, cr.z);
  root.add(crGroup);

  const crFloor = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.0, 0.4, 18), limestoneMat);
  crFloor.position.y = 0.2;
  crFloor.receiveShadow = true;
  crGroup.add(crFloor);

  for (let i = 0; i < 9; i++) {
    const a = Math.PI * 0.65 + (i / 8) * Math.PI * 0.7;
    const cx = Math.cos(a) * 7.6;
    const cz = Math.sin(a) * 7.6;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 4.2, 10), warmStoneMat);
    col.position.set(cx, 2.3, cz);
    col.castShadow = true;
    crGroup.add(col);
    circles.push({ x: cr.x + cx, z: cr.z + cz, r: 0.5 });
  }
  const crCornice = new THREE.Mesh(
    new THREE.TorusGeometry(7.6, 0.45, 8, 18, Math.PI * 0.75),
    warmStoneMat,
  );
  crCornice.rotation.x = Math.PI / 2;
  crCornice.rotation.z = Math.PI * 0.62;
  crCornice.position.y = 4.45;
  crCornice.castShadow = true;
  crGroup.add(crCornice);

  // Busto di Vincenzo Bellini on carved Sicilian pedestal
  const bb = m.bustoBellini;
  const bbY = villaBelliniGroundHeight(bb.x, bb.z, sidewalkY, 5.0) ?? 3.0;
  const belliniPed = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.3, 1.7), limestoneMat);
  belliniPed.position.set(bb.x, bbY + 1.15, bb.z);
  belliniPed.castShadow = true;
  root.add(belliniPed);
  const belliniBust = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), marbleMat);
  belliniBust.scale.set(0.95, 1.25, 0.85);
  belliniBust.position.set(bb.x, bbY + 2.85, bb.z);
  belliniBust.castShadow = true;
  root.add(belliniBust);
  circles.push({ x: bb.x, z: bb.z, r: 1.3 });

  // ── 6. Collina Sud — 1879 Liberty-Moorish Chiosco della Musica (OSM 79939152) ──
  const cs = m.collinaSud;
  const chioscoGroup = new THREE.Group();
  chioscoGroup.position.set(cs.x, cs.topY, cs.z);
  root.add(chioscoGroup);

  const podium = new THREE.Mesh(new THREE.CylinderGeometry(cs.pavilionR, cs.pavilionR + 0.85, 1.25, 8), limestoneMat);
  podium.position.y = 0.62;
  podium.castShadow = true;
  podium.receiveShadow = true;
  chioscoGroup.add(podium);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 4.8, 8), ironMat);
    col.position.set(Math.cos(a) * (cs.pavilionR - 0.85), 1.25 + 2.4, Math.sin(a) * (cs.pavilionR - 0.85));
    col.castShadow = true;
    chioscoGroup.add(col);
  }

  const frieze = new THREE.Mesh(new THREE.CylinderGeometry(cs.pavilionR + 0.25, cs.pavilionR, 0.95, 8), warmStoneMat);
  frieze.position.y = 6.3;
  frieze.castShadow = true;
  chioscoGroup.add(frieze);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(cs.pavilionR * 0.92, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    copperMat,
  );
  dome.position.y = 6.75;
  dome.castShadow = true;
  chioscoGroup.add(dome);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.2, 8), ironMat);
  spire.position.y = 6.75 + cs.pavilionR * 0.92 + 0.85;
  chioscoGroup.add(spire);
  circles.push({ x: cs.x, z: cs.z, r: cs.pavilionR * 0.72 });

  // ── 7. Collina Nord — Collina del Salvatore Belvedere Ring (OSM 466755520) ──
  const cn = m.collinaNord;
  const belvGroup = new THREE.Group();
  belvGroup.position.set(cn.x, cn.topY, cn.z);
  root.add(belvGroup);

  const belvFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(cn.belvedereR, cn.belvedereR + 0.9, 0.55, 32),
    limestoneMat,
  );
  belvFloor.position.y = 0.25;
  belvFloor.receiveShadow = true;
  belvGroup.add(belvFloor);

  // Outer balustrade ring matching the giant circular summit ring visible in Google Maps
  const balSegs = 28;
  for (let i = 0; i < balSegs; i++) {
    const a = (i / balSegs) * Math.PI * 2;
    if (Math.abs(Math.cos(a)) < 0.28 || Math.abs(Math.sin(a)) < 0.22) continue; // N/S/E/W promenade gaps
    const seg = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.0, 0.52), warmStoneMat);
    seg.position.set(Math.cos(a) * (cn.belvedereR - 0.5), 0.9, Math.sin(a) * (cn.belvedereR - 0.5));
    seg.rotation.y = -a + Math.PI / 2;
    seg.castShadow = true;
    belvGroup.add(seg);
  }

  // Central summit fountain / marble compass rose at Belvedere del Salvatore
  const belvBasin = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.0, 0.7, 20), warmStoneMat);
  belvBasin.position.y = 0.65;
  belvGroup.add(belvBasin);
  const belvWater = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 4.9, 0.14, 20), waterMat);
  belvWater.position.y = 0.95;
  belvGroup.add(belvWater);
  const obBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 2.2), limestoneMat);
  obBase.position.y = 1.4;
  belvGroup.add(obBase);
  const obShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.65, 4.2, 4), warmStoneMat);
  obShaft.position.y = 4.1;
  obShaft.castShadow = true;
  belvGroup.add(obShaft);
  circles.push({ x: cn.x, z: cn.z, r: 5.8 });

  // ── 8. Exact Perimeter Walls, Iron Railings & Historic Gates along VILLA_BELLINI_POLYGON ──
  const gateOpenings = [
    { x: m.etneaGate.x, z: m.etneaGate.z, r: 12.0 },
    { x: m.northGate.x, z: m.northGate.z, r: m.northGate.halfW + 1.5 },
    { x: m.westGate.x, z: m.westGate.z, r: m.westGate.halfW + 1.5 },
    { x: m.southGate.x, z: m.southGate.z, r: m.southGate.halfW + 1.5 },
  ];

  const isWallGap = (wx: number, wz: number): boolean => {
    if (distanceToPolyline2D(wx, wz, VILLA_SANT_EUPLIO_POLYLINE) < tun.roadHalfW + 3.0) return true;
    for (const g of gateOpenings) {
      if (Math.hypot(wx - g.x, wz - g.z) < g.r) return true;
    }
    return false;
  };

  for (let i = 0; i < VILLA_BELLINI_POLYGON.length; i++) {
    const p0 = VILLA_BELLINI_POLYGON[i];
    const p1 = VILLA_BELLINI_POLYGON[(i + 1) % VILLA_BELLINI_POLYGON.length];
    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const segLen = Math.hypot(dx, dz);
    if (segLen < 1.5) continue;

    const steps = Math.max(1, Math.ceil(segLen / 10));
    const subLen = segLen / steps;
    const yaw = Math.atan2(dx, dz);

    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const mx = p0[0] + dx * t;
      const mz = p0[1] + dz * t;
      if (isWallGap(mx, mz)) continue;

      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.4, subLen + 0.1), warmStoneMat);
      wall.position.set(mx, sidewalkY + 0.7, mz);
      wall.rotation.y = yaw;
      wall.receiveShadow = true;
      root.add(wall);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, subLen + 0.1), ironMat);
      rail.position.set(mx, sidewalkY + 1.9, mz);
      rail.rotation.y = yaw;
      root.add(rail);

      const radius = Math.min(2.2, subLen * 0.4);
      addWorldBox(mx, mz, Math.max(0.65, Math.abs(dx / steps) * 0.45), Math.max(0.65, Math.abs(dz / steps) * 0.45));
      void radius;
    }
  }

  // North Gate Pillars & Twin Stone Gatehouses (OSM 559509912 & 559509913) facing Piazza Roma
  for (const gh of [m.northGatehouseWest, m.northGatehouseEast]) {
    const house = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.6, 3.6), warmStoneMat);
    house.position.set(gh.x, sidewalkY + 1.8, gh.z);
    house.rotation.y = 0.2;
    house.castShadow = true;
    house.receiveShadow = true;
    root.add(house);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.2, 4), terracottaMat);
    roof.position.set(gh.x, sidewalkY + 4.2, gh.z);
    roof.rotation.y = Math.PI / 4 + 0.2;
    root.add(roof);
    circles.push({ x: gh.x, z: gh.z, r: 2.2 });
  }

  // West Gate (Via Tomaselli) & South Gate (Largo Paisiello) Stone Pillars
  for (const [gx, gz, rx, rz] of [
    [m.westGate.x + 0.8, m.westGate.z - 6.0, 1.9, 1.9],
    [m.westGate.x - 0.8, m.westGate.z + 6.0, 1.9, 1.9],
    [m.southGate.x - 7.5, m.southGate.z + 1.5, 1.9, 1.9],
    [m.southGate.x + 7.5, m.southGate.z - 1.5, 1.9, 1.9],
  ] as const) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(rx, 4.0, rz), limestoneMat);
    p.position.set(gx, sidewalkY + 2.0, gz);
    p.castShadow = true;
    root.add(p);
    circles.push({ x: gx, z: gz, r: 1.25 });
  }

  // ── 9. Piazza Roma Complete Reconstruction (Trapezoid Apron, Octagonal Fountain, 4 Ficus Parterres & Kiosks) ──
  const romaPlazaMesh = makeGroundShapeMesh(PIAZZA_ROMA_POLYGON, sidewalkY + 0.04, piazzaStoneMat);
  root.add(romaPlazaMesh);

  // Central Octagonal Plaza Fountain & Island (OSM 527205140 / 52434467 at (-374.6, -1238.4))
  const prc = PIAZZA_ROMA_CENTER;
  const prRing = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 11.2, 0.35, 8), limestoneMat);
  prRing.position.set(prc.x, sidewalkY + 0.18, prc.z);
  prRing.rotation.y = Math.PI / 8 + 0.2;
  prRing.receiveShadow = true;
  root.add(prRing);

  const prBasin = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.4, 0.78, 16), warmStoneMat);
  prBasin.position.set(prc.x, sidewalkY + 0.52, prc.z);
  prBasin.castShadow = true;
  root.add(prBasin);

  const prWater = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.14, 16), waterMat);
  prWater.position.set(prc.x, sidewalkY + 0.86, prc.z);
  root.add(prWater);

  const prObelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.98, 3.2, 8), limestoneMat);
  prObelisk.position.set(prc.x, sidewalkY + 2.2, prc.z);
  prObelisk.castShadow = true;
  root.add(prObelisk);
  circles.push({ x: prc.x, z: prc.z, r: 5.2 });

  // 4 Symmetric Raised Geometric Turf & Ficus Parterres (OSM 52434465/66/68/69)
  const ficusCanopyPositions: { x: number; z: number; r: number }[] = [];
  for (const parterrePoly of PIAZZA_ROMA_PARTERRES) {
    root.add(makeGroundShapeMesh(parterrePoly, sidewalkY + 0.06, turfMat, 0.32));
    // Place 2-3 iconic Ficus macrophylla shade trees inside each parterre centroid & inner arms
    let sx = 0;
    let sz = 0;
    for (const [px, pz] of parterrePoly) {
      sx += px;
      sz += pz;
    }
    const cx = sx / parterrePoly.length;
    const cz = sz / parterrePoly.length;
    ficusCanopyPositions.push({ x: cx, z: cz, r: 6.2 });
  }

  // Chiosco Euplio (SE corner) & Chiosco Lino's (SW corner)
  root.add(buildSicilianKiosk(PIAZZA_ROMA_KIOSKS.euplio.x, PIAZZA_ROMA_KIOSKS.euplio.z, sidewalkY, 2.3, warmStoneMat, ironMat, copperMat, glassKioskMat));
  circles.push({ x: PIAZZA_ROMA_KIOSKS.euplio.x, z: PIAZZA_ROMA_KIOSKS.euplio.z, r: 2.5 });

  root.add(buildSicilianKiosk(PIAZZA_ROMA_KIOSKS.linos.x, PIAZZA_ROMA_KIOSKS.linos.z, sidewalkY, 2.3, warmStoneMat, ironMat, copperMat, glassKioskMat));
  circles.push({ x: PIAZZA_ROMA_KIOSKS.linos.x, z: PIAZZA_ROMA_KIOSKS.linos.z, r: 2.5 });

  // Piazza Roma Ficus macrophylla trees (monumental Twisted Tree GLB)
  const natureCol = getActiveCityNatureCollector();
  for (let fi = 0; fi < ficusCanopyPositions.length; fi++) {
    const f = ficusCanopyPositions[fi];
    if (natureCol) {
      natureCol.addTreeByHeight('twisted', f.x, sidewalkY + 0.34, f.z, 11.2 + (fi % 2) * 1.4, fi * 1.57 + 0.4, fi + 11);
    } else {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 4.6, 8), trunkMat);
      tr.position.set(f.x, sidewalkY + 2.3, f.z);
      tr.castShadow = true;
      root.add(tr);

      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(f.r, 1), pineCanopyMat);
      canopy.scale.set(1.15, 0.56, 1.15);
      canopy.position.set(f.x, sidewalkY + 5.8, f.z);
      canopy.castShadow = true;
      root.add(canopy);
    }
    circles.push({ x: f.x, z: f.z, r: 1.0 });
  }

  // ── 10. Viale degli Uomini Illustri (Instanced Marble Busts along Real Curved Avenue) ──
  const bustPositions: { x: number; y: number; z: number }[] = [];
  const vp = m.vialeUominiPath;
  for (let seg = 0; seg < vp.length - 1; seg++) {
    const p0 = vp[seg];
    const p1 = vp[seg + 1];
    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz);
    const nx = -dz / len;
    const nz = dx / len;
    const count = Math.max(2, Math.round(len / 20));
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      const mx = p0[0] + dx * t;
      const mz = p0[1] + dz * t;
      for (const side of [-1, 1]) {
        const bx = mx + nx * side * 6.8;
        const bz = mz + nz * side * 6.8;
        if (!isPointInExpandedVillaBellini(bx, bz, -2.5)) continue;
        const by = villaBelliniGroundHeight(bx, bz, sidewalkY, 5.0) ?? 2.6;
        bustPositions.push({ x: bx, y: by, z: bz });
      }
    }
  }

  const dummy = new THREE.Object3D();
  if (bustPositions.length > 0) {
    const pedInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.92, 1.85, 0.92), limestoneMat, bustPositions.length);
    const bustInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.4, 8, 6), marbleMat, bustPositions.length);
    for (let i = 0; i < bustPositions.length; i++) {
      const b = bustPositions[i];
      dummy.position.set(b.x, b.y + 0.92, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pedInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(b.x, b.y + 2.2, b.z);
      dummy.scale.set(0.9, 1.25, 0.85);
      dummy.updateMatrix();
      bustInst.setMatrixAt(i, dummy.matrix);
    }
    pedInst.instanceMatrix.needsUpdate = true;
    pedInst.computeBoundingSphere();
    bustInst.instanceMatrix.needsUpdate = true;
    bustInst.computeBoundingSphere();
    root.add(pedInst, bustInst);
  }

  // ── 11. Instanced Mediterranean Flora Strictly Inside Real Perimeter Polygon ──
  const isClearForTree = (wx: number, wz: number): boolean => {
    if (!pointInPolygon2D(wx, wz, VILLA_BELLINI_POLYGON)) return false;
    if (distanceToPolygonEdge2D(wx, wz, VILLA_BELLINI_POLYGON) < 5.5) return false;
    if (distanceToPolyline2D(wx, wz, VILLA_SANT_EUPLIO_POLYLINE) < tun.roadHalfW + 5.0) return false;
    if (distanceToPolyline2D(wx, wz, vp) < 8.5) return false;

    // Keep staircases, Orologio/Calendario floral beds, Vasca, Criptoportico, Parco Maestranze & Hilltop rings clear
    if (Math.hypot(wx - m.orologioFloreale.x, wz - m.orologioFloreale.z) < m.orologioFloreale.radius + 4) return false;
    if (Math.hypot(wx - m.calendarioFloreale.x, wz - m.calendarioFloreale.z) < m.calendarioFloreale.radius + 4) return false;
    if (Math.hypot(wx - vc.x, wz - vc.z) < vc.rx + 5.5) return false;
    if (Math.hypot(wx - cr.x, wz - cr.z) < 12.0) return false;
    if (Math.hypot(wx - cs.x, wz - cs.z) < cs.pavilionR + 6.0) return false;
    if (Math.hypot(wx - cn.x, wz - cn.z) < cn.belvedereR + 3.5) return false;
    if (Math.hypot(wx - m.nwRing.x, wz - m.nwRing.z) < m.nwRing.radius + 3.5) return false;
    if (Math.hypot(wx - m.scaloneBottom.x, wz - m.scaloneBottom.z) < 16) return false;
    if (Math.hypot(wx - m.scaloneTop.x, wz - m.scaloneTop.z) < 15) return false;

    const dxPm = wx - m.parcoMaestranze.x;
    const dzPm = wz - m.parcoMaestranze.z;
    const cosPm = Math.cos(-m.parcoMaestranze.yaw);
    const sinPm = Math.sin(-m.parcoMaestranze.yaw);
    const lxPm = dxPm * cosPm - dzPm * sinPm;
    const lzPm = dxPm * sinPm + dzPm * cosPm;
    if (Math.hypot(lxPm / m.parcoMaestranze.rx, lzPm / m.parcoMaestranze.rz) < 0.98) return false;

    return true;
  };

  const palms: { x: number; y: number; z: number; h: number }[] = [];
  const pines: { x: number; y: number; z: number; h: number }[] = [];
  const cypresses: { x: number; y: number; z: number; h: number }[] = [];

  // Formal Canary palms ringing Parco Maestranze
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const lx = Math.cos(a) * (m.parcoMaestranze.rx + 3.2);
    const lz = Math.sin(a) * (m.parcoMaestranze.rz + 3.2);
    const wx = m.parcoMaestranze.x + lx * Math.cos(m.parcoMaestranze.yaw) + lz * Math.sin(m.parcoMaestranze.yaw);
    const wz = m.parcoMaestranze.z - lx * Math.sin(m.parcoMaestranze.yaw) + lz * Math.cos(m.parcoMaestranze.yaw);
    if (isPointInExpandedVillaBellini(wx, wz, -4.0) && !isInViaSantEuplioRoadway(wx, wz)) {
      const py = villaBelliniGroundHeight(wx, wz, sidewalkY, 5.0) ?? 3.0;
      palms.push({ x: wx, y: py, z: wz, h: 9.0 + rng() * 3.0 });
    }
  }

  // Lush Mediterranean groves sampled inside polygon bounding box
  const targetTrees = isSoftwareGl ? 135 : 235;
  let attempts = 0;
  while (palms.length + pines.length + cypresses.length < targetTrees && attempts < 2200) {
    attempts++;
    const wx = -420.0 + rng() * 270.0;
    const wz = -1200.0 + rng() * 440.0;
    if (!isClearForTree(wx, wz)) continue;
    const wy = villaBelliniGroundHeight(wx, wz, sidewalkY, 5.0);
    if (wy === null || wy < 1.0) continue;
    const r = rng();
    if (r < 0.34) {
      palms.push({ x: wx, y: wy, z: wz, h: 7.5 + rng() * 4.2 });
    } else if (r < 0.74) {
      pines.push({ x: wx, y: wy, z: wz, h: 8.5 + rng() * 4.8 });
    } else {
      cypresses.push({ x: wx, y: wy, z: wz, h: 8.0 + rng() * 4.4 });
    }
  }

  if (palms.length > 0) {
    if (natureCol) {
      for (let i = 0; i < palms.length; i++) {
        const p = palms[i];
        natureCol.addTreeByHeight('palm', p.x, p.y, p.z, p.h + 1.6, rng() * Math.PI * 2, i * 2.13 + p.z);
      }
    } else {
      const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.44, 1, 7), trunkMat, palms.length);
      const crownInst = new THREE.InstancedMesh(new THREE.ConeGeometry(3.4, 2.2, 7), palmCanopyMat, palms.length);
      for (let i = 0; i < palms.length; i++) {
        const p = palms[i];
        dummy.position.set(p.x, p.y + p.h * 0.5, p.z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(1, p.h, 1);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, p.y + p.h + 0.3, p.z);
        dummy.scale.set(1.0 + (p.h - 8) * 0.05, 1.0, 1.0 + (p.h - 8) * 0.05);
        dummy.updateMatrix();
        crownInst.setMatrixAt(i, dummy.matrix);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      crownInst.instanceMatrix.needsUpdate = true;
      crownInst.computeBoundingSphere();
      root.add(trunkInst, crownInst);
    }
  }

  if (pines.length > 0) {
    if (natureCol) {
      for (let i = 0; i < pines.length; i++) {
        const p = pines[i];
        const fam = i % 5 === 0 ? 'twisted' : i % 3 === 0 ? 'broadleaf' : 'pine';
        natureCol.addTreeByHeight(fam, p.x, p.y, p.z, p.h * 0.92, rng() * Math.PI * 2, i * 1.73 + p.x);
      }
    } else {
      const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.48, 1, 7), trunkMat, pines.length);
      const crownInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(3.8, 1), pineCanopyMat, pines.length);
      for (let i = 0; i < pines.length; i++) {
        const p = pines[i];
        dummy.position.set(p.x, p.y + p.h * 0.45, p.z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(1, p.h * 0.9, 1);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, p.y + p.h * 0.95, p.z);
        dummy.scale.set(1.15, 0.52, 1.15);
        dummy.updateMatrix();
        crownInst.setMatrixAt(i, dummy.matrix);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      crownInst.instanceMatrix.needsUpdate = true;
      crownInst.computeBoundingSphere();
      root.add(trunkInst, crownInst);
    }
  }

  if (cypresses.length > 0) {
    if (natureCol) {
      for (let i = 0; i < cypresses.length; i++) {
        const c = cypresses[i];
        natureCol.add({
          key: 'pine_2',
          x: c.x,
          y: c.y,
          z: c.z,
          yaw: rng() * Math.PI * 2,
          scale: Math.max(0.65, (c.h * 0.95) / 7.6),
          tintHex: 0xd0e8cc,
        });
      }
    } else {
      const cInst = new THREE.InstancedMesh(new THREE.ConeGeometry(1.35, 1, 7), cypressMat, cypresses.length);
      for (let i = 0; i < cypresses.length; i++) {
        const c = cypresses[i];
        dummy.position.set(c.x, c.y + c.h * 0.52, c.z);
        dummy.rotation.set(0, rng() * Math.PI, 0);
        dummy.scale.set(1, c.h, 1);
        dummy.updateMatrix();
        cInst.setMatrixAt(i, dummy.matrix);
      }
      cInst.instanceMatrix.needsUpdate = true;
      cInst.computeBoundingSphere();
      root.add(cInst);
    }
  }

  // ── 12. Liberty Lamp Posts & Benches along Real Park Avenues & Piazza Roma ──
  const lamps: { x: number; y: number; z: number }[] = [];
  const benches: { x: number; y: number; z: number; ry: number }[] = [];

  for (let seg = 0; seg < vp.length - 1; seg++) {
    const p0 = vp[seg];
    const p1 = vp[seg + 1];
    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const len = Math.hypot(dx, dz);
    const nx = -dz / len;
    const nz = dx / len;
    const steps = Math.max(1, Math.round(len / 28));
    for (let k = 0; k < steps; k++) {
      const t = (k + 0.5) / steps;
      const bx = p0[0] + dx * t - nx * 5.2;
      const bz = p0[1] + dz * t - nz * 5.2;
      const by = villaBelliniGroundHeight(bx, bz, sidewalkY, 5.0) ?? 2.6;
      lamps.push({ x: bx, y: by, z: bz });
      benches.push({ x: bx + nx * 1.1, y: by, z: bz + nz * 1.1, ry: Math.atan2(dx, dz) });
    }
  }

  // Ring of lamps & benches around Collina Nord Belvedere & Piazza Roma Fountain
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bx = cn.x + Math.cos(a) * (cn.belvedereR - 2.2);
    const bz = cn.z + Math.sin(a) * (cn.belvedereR - 2.2);
    lamps.push({ x: bx, y: cn.topY + 0.3, z: bz });
    benches.push({ x: bx, y: cn.topY + 0.3, z: bz, ry: -a + Math.PI / 2 });

    const rx = prc.x + Math.cos(a) * 12.0;
    const rz = prc.z + Math.sin(a) * 12.0;
    if (i % 2 === 0) lamps.push({ x: rx, y: sidewalkY, z: rz });
    benches.push({ x: rx, y: sidewalkY, z: rz, ry: -a + Math.PI / 2 });
  }

  if (lamps.length > 0) {
    const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.14, 4.0, 6), ironMat, lamps.length);
    const globeInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 8, 6), lampGlowMat, lamps.length);
    for (let i = 0; i < lamps.length; i++) {
      const lp = lamps[i];
      dummy.position.set(lp.x, lp.y + 2.0, lp.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lp.x, lp.y + 4.15, lp.z);
      dummy.updateMatrix();
      globeInst.setMatrixAt(i, dummy.matrix);
    }
    poleInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    globeInst.instanceMatrix.needsUpdate = true;
    globeInst.computeBoundingSphere();
    root.add(poleInst, globeInst);
  }

  if (benches.length > 0) {
    const seatInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.0, 0.45, 0.65), benchWoodMat, benches.length);
    for (let i = 0; i < benches.length; i++) {
      const b = benches[i];
      dummy.position.set(b.x, b.y + 0.35, b.z);
      dummy.rotation.set(0, b.ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      seatInst.setMatrixAt(i, dummy.matrix);
    }
    seatInst.instanceMatrix.needsUpdate = true;
    seatInst.computeBoundingSphere();
    root.add(seatInst);
  }
}
