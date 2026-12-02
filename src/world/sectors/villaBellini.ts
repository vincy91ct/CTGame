import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { mulberry32 } from '../../utils';
import {
  VILLA_BELLINI_FRAME,
  VILLA_BELLINI_LAYOUT,
  VILLA_BELLINI_BLOCKS,
  VILLA_BELLINI_NS_STREETS,
  VILLA_BELLINI_EW_STREETS,
  VILLA_BELLINI_LANDMARKS,
  VILLA_BELLINI_POLYGON,
  VILLA_SANT_EUPLIO_BRIDGE_POLYGON,
  VILLA_BELLINI_WORLD_CENTER,
  villaLocalToWorld,
  villaWorldToLocal,
  isPointInExpandedVillaBellini,
  isInViaSantEuplioRoadway,
  isInViaSantEuplioRoadwayLocal,
  villaBelliniGroundHeight,
  villaBelliniGroundHeightLocal,
  villaBelliniLocationName,
} from './villaBelliniLayout';

export {
  VILLA_BELLINI_FRAME,
  VILLA_BELLINI_LAYOUT,
  VILLA_BELLINI_BLOCKS,
  VILLA_BELLINI_NS_STREETS,
  VILLA_BELLINI_EW_STREETS,
  VILLA_BELLINI_LANDMARKS,
  VILLA_BELLINI_POLYGON,
  VILLA_SANT_EUPLIO_BRIDGE_POLYGON,
  VILLA_BELLINI_WORLD_CENTER,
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

/**
 * Procedural canvas texture for the iconic Orologio Floreale & "CATANIA · GIARDINO BELLINI" floral dial.
 */
function makeFloralClockTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  // Lush botanical lawn ring
  ctx.fillStyle = '#336b32';
  ctx.fillRect(0, 0, 512, 512);

  // Outer flowerbed border (terracotta marigold & Sicilian red geraniums)
  ctx.beginPath();
  ctx.arc(cx, cy, 242, 0, Math.PI * 2);
  ctx.fillStyle = '#c94c2c';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 220, 0, Math.PI * 2);
  ctx.fillStyle = '#e8c456';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, 200, 0, Math.PI * 2);
  ctx.fillStyle = '#3f7c3c';
  ctx.fill();

  // Inner cream floral clock dial
  ctx.beginPath();
  ctx.arc(cx, cy, 162, 0, Math.PI * 2);
  ctx.fillStyle = '#eae3cf';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#2d5a2b';
  ctx.stroke();

  // Roman numerals
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#253924';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const rx = cx + Math.cos(a) * 130;
    const ry = cy + Math.sin(a) * 130;
    ctx.fillText(numerals[i], rx, ry);
  }

  // Botanical lettering
  ctx.fillStyle = '#8b2f1c';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('CATANIA', cx, cy - 52);
  ctx.fillStyle = '#2c5b2d';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('GIARDINO BELLINI', cx, cy + 58);

  // Clock hands (10:10)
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

/**
 * Build a sculpted terrain patch in Villa Bellini local coordinates using the exact
 * `villaBelliniGroundHeightLocal` function so 3D terrain and player ground physics match 1:1.
 */
function buildTerrainPatch(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  segX: number,
  segZ: number,
  sidewalkY: number,
): THREE.Mesh {
  const L = VILLA_BELLINI_LAYOUT;
  const rows = segZ + 1;
  const cols = segX + 1;
  const positions = new Float32Array(rows * cols * 3);
  const colors = new Float32Array(rows * cols * 3);

  const grassLow = new THREE.Color(0x3a6e34);
  const grassHill = new THREE.Color(0x4a823c);
  const gravelPath = new THREE.Color(0xd5c9ad);
  const limestone = new THREE.Color(0xded5be);
  const tmpColor = new THREE.Color();

  let vi = 0;
  for (let rz = 0; rz < rows; rz++) {
    const tz = rz / segZ;
    const lz = z0 + (z1 - z0) * tz;
    for (let cx = 0; cx < cols; cx++) {
      const tx = cx / segX;
      const lx = x0 + (x1 - x0) * tx;
      const y = villaBelliniGroundHeightLocal(lx, lz, sidewalkY, 5.0) ?? sidewalkY;

      positions[vi * 3] = lx;
      positions[vi * 3 + 1] = y;
      positions[vi * 3 + 2] = lz;

      // Determine surface color: gravel promenades, Piazzale Centrale, staircases & hilltops vs Mediterranean turf
      let isPath = false;
      let isPlaza = false;

      // Main East-West ceremonial axis from Via Etnea staircase -> Cavalcavia -> Vasca -> Viale Uomini Illustri
      if (Math.abs(lz - L.etneaEntrance.cz) <= 13.5 && lx >= L.vialeUominiIllustri.x - 10) {
        isPath = true;
      }
      // Viale degli Uomini Illustri (long N-S shaded western boulevard)
      if (Math.abs(lx - L.vialeUominiIllustri.x) <= L.vialeUominiIllustri.halfW && lz >= L.vialeUominiIllustri.minZ && lz <= L.vialeUominiIllustri.maxZ) {
        isPath = true;
      }
      // Central N-S promenade linking Collina Sud -> Piazzale Centrale -> Collina Nord -> Piazza Roma North Gate
      if (Math.abs(lx - 8) <= 8.5 && lz >= L.minZ && lz <= L.collinaSud.z) {
        isPath = true;
      }
      // Piazzale Centrale elliptical limestone court
      const pcD = Math.hypot((lx - L.piazzaleCentrale.x) / L.piazzaleCentrale.rx, (lz - L.piazzaleCentrale.z) / L.piazzaleCentrale.rz);
      if (pcD <= 1.0) isPlaza = true;

      // Hilltop crowns (Chiosco della Musica & Belvedere del Salvatore)
      const csD = Math.hypot((lx - L.collinaSud.x) / 17.5, (lz - L.collinaSud.z) / 17.5);
      const cnD = Math.hypot((lx - L.collinaNord.x) / 18.5, (lz - L.collinaNord.z) / 18.5);
      if (csD <= 1.0 || cnD <= 1.0) isPlaza = true;

      // Winding hill ascent walkways
      const csPathD = Math.hypot((lx - L.collinaSud.x) / 42, (lz - L.collinaSud.z) / 34);
      if (Math.abs(csPathD - 0.72) < 0.09) isPath = true;
      const cnPathD = Math.hypot((lx - L.collinaNord.x) / 40, (lz - L.collinaNord.z) / 34);
      if (Math.abs(cnPathD - 0.72) < 0.09) isPath = true;

      if (isPlaza) {
        tmpColor.copy(limestone);
      } else if (isPath) {
        tmpColor.copy(gravelPath);
      } else {
        const elevT = Math.max(0, Math.min(1, (y - 1.5) / 6.5));
        const patchNoise = Math.sin(lx * 0.08) * Math.cos(lz * 0.07) * 0.06;
        tmpColor.copy(grassLow).lerp(grassHill, elevT);
        tmpColor.offsetHSL(0, 0, patchNoise);
      }

      colors[vi * 3] = tmpColor.r;
      colors[vi * 3 + 1] = tmpColor.g;
      colors[vi * 3 + 2] = tmpColor.b;
      vi++;
    }
  }

  const indices = new Uint32Array(segX * segZ * 6);
  let ii = 0;
  for (let rz = 0; rz < segZ; rz++) {
    for (let cx = 0; cx < segX; cx++) {
      const a = rz * cols + cx;
      const b = a + 1;
      const c = (rz + 1) * cols + cx;
      const d = c + 1;
      // Upward-facing (+Y) CCW winding (z increases with rz, x increases with cx -> (c-a) x (b-a) = (+Z)x(+X) = +Y)
      indices[ii++] = a;
      indices[ii++] = c;
      indices[ii++] = b;
      indices[ii++] = b;
      indices[ii++] = c;
      indices[ii++] = d;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Build the complete 1:1 Expanded Giardino / Villa Bellini mounted directly in world space.
 */
export function buildVillaBelliniLandmark(
  worldStaticGroup: THREE.Group,
  boxes: AABB[],
  circles: CircleCollider[],
  lampMats: THREE.MeshStandardMaterial[],
  sidewalkY: number,
  isSoftwareGl: boolean,
): void {
  const L = VILLA_BELLINI_LAYOUT;
  const se = L.santEuplio;
  const rng = mulberry32(18830106); // Inauguration of Giardino Bellini (6 Jan 1883)

  const root = new THREE.Group();
  root.name = 'VillaBelliniExpanded';
  root.position.set(VILLA_BELLINI_FRAME.originX, 0, VILLA_BELLINI_FRAME.originZ);
  root.rotation.y = VILLA_BELLINI_FRAME.yaw;
  worldStaticGroup.add(root);

  // Helper to push a world-space circle collider from Villa Bellini local coordinates
  const addLocalCircle = (lx: number, lz: number, r: number) => {
    const w = villaLocalToWorld(lx, lz);
    circles.push({ x: w.x, z: w.z, r });
  };

  // Helper to push an approximate world-space AABB for a small local obstacle
  const addLocalObstacleBox = (lx: number, lz: number, halfW: number, halfD: number, maxY = 5) => {
    const corners = [
      villaLocalToWorld(lx - halfW, lz - halfD),
      villaLocalToWorld(lx + halfW, lz - halfD),
      villaLocalToWorld(lx + halfW, lz + halfD),
      villaLocalToWorld(lx - halfW, lz + halfD),
    ];
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const c of corners) {
      if (c.x < minX) minX = c.x;
      if (c.x > maxX) maxX = c.x;
      if (c.z < minZ) minZ = c.z;
      if (c.z > maxZ) maxZ = c.z;
    }
    void maxY;
    boxes.push({ minX, maxX, minZ, maxZ });
  };

  // Shared PBR Materials
  const limestoneMat = new THREE.MeshStandardMaterial({ color: 0xe3dac6, roughness: 0.78 });
  const warmStoneMat = new THREE.MeshStandardMaterial({ color: 0xd6cab1, roughness: 0.82 });
  const basaltMat = new THREE.MeshStandardMaterial({ color: 0x2c2e33, roughness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.45, metalness: 0.75 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x4b8773, roughness: 0.42, metalness: 0.55 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.52 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x2a889e,
    roughness: 0.16,
    metalness: 0.18,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x2a2d32,
    roughness: 0.86,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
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

  // ── 1. Sculpted Continuous Terrain (West Main Park + East Via Etnea Terrace) ──
  const westTerrain = buildTerrainPatch(
    L.minX,
    se.minX,
    L.minZ,
    L.maxZ,
    isSoftwareGl ? 32 : 52,
    isSoftwareGl ? 56 : 92,
    sidewalkY,
  );
  root.add(westTerrain);

  const eastTerrain = buildTerrainPatch(
    se.maxX,
    L.maxX,
    L.minZ,
    L.maxZ,
    isSoftwareGl ? 10 : 18,
    isSoftwareGl ? 48 : 80,
    sidewalkY,
  );
  root.add(eastTerrain);

  // ── 2. Via Sant'Euplio Depressed Roadway & Cavalcavia Monumentale Bridge ──
  const euplioRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(se.w + 1.2, se.spanMaxZ - se.spanMinZ),
    asphaltMat,
  );
  euplioRoad.rotation.x = -Math.PI / 2;
  euplioRoad.position.set(se.x, 0.04, (se.spanMinZ + se.spanMaxZ) * 0.5);
  euplioRoad.receiveShadow = true;
  root.add(euplioRoad);

  // Retaining walls lining Via Sant'Euplio cut on both sides (west & east)
  const wallSpanZ = L.maxZ - L.minZ;
  const retWallGeo = new THREE.BoxGeometry(1.4, 3.6, wallSpanZ);
  const retWallW = new THREE.Mesh(retWallGeo, warmStoneMat);
  retWallW.position.set(se.minX - 0.65, 1.75, L.cz);
  retWallW.receiveShadow = true;
  root.add(retWallW);

  const retWallE = new THREE.Mesh(retWallGeo, warmStoneMat);
  retWallE.position.set(se.maxX + 0.65, 1.75, L.cz);
  retWallE.receiveShadow = true;
  root.add(retWallE);

  // Cavalcavia Monumentale Bridge spanning over Via Sant'Euplio (y = 4.5 m, 4.1 m clearance)
  const bridgeW = se.bridgeMaxX - se.bridgeMinX;
  const bridgeD = se.tunnelMaxZ - se.tunnelMinZ;
  const bridgeCx = (se.bridgeMinX + se.bridgeMaxX) * 0.5;
  const bridgeCz = (se.tunnelMinZ + se.tunnelMaxZ) * 0.5;

  const bridgeDeck = new THREE.Mesh(
    new THREE.BoxGeometry(bridgeW, 0.65, bridgeD),
    limestoneMat,
  );
  bridgeDeck.position.set(bridgeCx, se.deckY - 0.32, bridgeCz);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  root.add(bridgeDeck);

  // Decorative arched stone bridge parapets on North & South faces of the Cavalcavia
  for (const side of [-1, 1]) {
    const pz = bridgeCz + side * (bridgeD * 0.5 - 0.55);
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(bridgeW, 1.15, 0.85),
      limestoneMat,
    );
    parapet.position.set(bridgeCx, se.deckY + 0.58, pz);
    parapet.castShadow = true;
    root.add(parapet);

    // Bridge abutment pillars flanking Via Sant'Euplio road
    for (const ax of [se.minX - 0.8, se.maxX + 0.8]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, se.deckY + 1.4, 2.2), warmStoneMat);
      pier.position.set(ax, (se.deckY + 1.4) * 0.5, pz);
      pier.castShadow = true;
      root.add(pier);
      addLocalCircle(ax, pz, 1.35);
    }
  }

  // ── 3. Via Etnea 1932 Monumental Entrance Portal & Grand Ceremonial Staircase ──
  const ent = L.etneaEntrance;
  const stairSteps = 18;
  const stairLen = ent.stairStartX - ent.stairEndX;
  const stepDx = stairLen / stairSteps;
  for (let i = 0; i < stairSteps; i++) {
    const t = (i + 0.5) / stairSteps;
    const sx = ent.stairStartX - t * stairLen;
    const sy = sidewalkY + t * (ent.bridgeDeckY - sidewalkY);
    const stepH = Math.max(0.45, sy - sidewalkY + 0.35);
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(stepDx + 0.28, stepH, ent.halfW * 2 - 0.6),
      i % 4 === 0 ? basaltMat : limestoneMat,
    );
    step.position.set(sx, sy - stepH * 0.5, ent.cz);
    step.castShadow = true;
    step.receiveShadow = true;
    root.add(step);
  }

  // Staircase flanking stone balustrades (climbing UP westward from Via Etnea to Cavalcavia: -slope around +Z)
  const slope = Math.atan2(ent.bridgeDeckY - sidewalkY, stairLen);
  const balLen = Math.hypot(stairLen, ent.bridgeDeckY - sidewalkY) + 1.4;
  for (const side of [-1, 1]) {
    const bz = ent.cz + side * (ent.halfW + 0.4);
    const bal = new THREE.Mesh(new THREE.BoxGeometry(balLen, 1.15, 0.95), limestoneMat);
    bal.position.set((ent.stairStartX + ent.stairEndX) * 0.5, (sidewalkY + ent.bridgeDeckY) * 0.5 + 0.45, bz);
    bal.rotation.z = -slope;
    bal.castShadow = true;
    bal.receiveShadow = true;
    root.add(bal);

    // Solid stepped stone cheek wall supporting each balustrade cleanly down to sidewalk level
    for (let k = 0; k < 6; k++) {
      const kt = (k + 0.5) / 6;
      const kx = ent.stairStartX - kt * stairLen;
      const ky = sidewalkY + kt * (ent.bridgeDeckY - sidewalkY);
      const cheekH = Math.max(0.5, ky - sidewalkY + 0.3);
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(stairLen / 6 + 0.25, cheekH, 0.92), warmStoneMat);
      cheek.position.set(kx, ky - cheekH * 0.5, bz);
      cheek.receiveShadow = true;
      root.add(cheek);
    }
  }

  // 1932 Monumental Entrance Pylons & Archway facing real Via Etnea
  for (const side of [-1, 1]) {
    const pz = ent.cz + side * (ent.portalW * 0.5 + 1.4);
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(2.6, ent.portalH, 2.6), limestoneMat);
    pylon.position.set(ent.gateX, sidewalkY + ent.portalH * 0.5, pz);
    pylon.castShadow = true;
    pylon.receiveShadow = true;
    root.add(pylon);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 3.2), warmStoneMat);
    cap.position.set(ent.gateX, sidewalkY + ent.portalH + 0.3, pz);
    root.add(cap);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8), marbleMat);
    finial.position.set(ent.gateX, sidewalkY + ent.portalH + 1.05, pz);
    root.add(finial);

    addLocalCircle(ent.gateX, pz, 1.6);
  }

  // Overhead entablature sign plaque ("GIARDINO BELLINI · 1932")
  const signTex = makePortalSignTexture('GIARDINO BELLINI', 'CATANIA · 1932');
  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.55, ent.portalW + 2.6),
    [
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 }),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 }),
      limestoneMat,
      limestoneMat,
      limestoneMat,
      limestoneMat,
    ],
  );
  signMesh.position.set(ent.gateX, sidewalkY + ent.portalH - 0.55, ent.cz);
  signMesh.castShadow = true;
  root.add(signMesh);

  // ── 4. Orologio Floreale & Botanical Calendar (facing Via Etnea) ──
  const clock = L.orologioFloreale;
  const clockY = villaBelliniGroundHeightLocal(clock.x, clock.z, sidewalkY, 5.0) ?? clock.baseY;
  const clockGroup = new THREE.Group();
  clockGroup.position.set(clock.x, clockY + 0.35, clock.z);
  // Tilt slightly east toward Via Etnea so passersby clearly read the floral clock
  clockGroup.rotation.z = -0.24;
  root.add(clockGroup);

  const clockRim = new THREE.Mesh(
    new THREE.CylinderGeometry(clock.radius + 0.8, clock.radius + 1.3, 0.9, 32),
    warmStoneMat,
  );
  clockRim.receiveShadow = true;
  clockGroup.add(clockRim);

  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(clock.radius, 32),
    new THREE.MeshStandardMaterial({ map: makeFloralClockTexture(), roughness: 0.85 }),
  );
  clockFace.rotation.x = -Math.PI / 2;
  clockFace.rotation.z = Math.PI / 2; // Orient XII uphill toward park interior, readable from Via Etnea
  clockFace.position.y = 0.48;
  clockGroup.add(clockFace);

  // ── 5. Vasca dei Cigni (Swan Pond) & Busto di Vincenzo Bellini ──
  const vc = L.vascaCigni;
  const vcY = villaBelliniGroundHeightLocal(vc.x, vc.z, sidewalkY, 5.0) ?? vc.baseY;
  const pondGroup = new THREE.Group();
  pondGroup.position.set(vc.x, vcY, vc.z);
  root.add(pondGroup);

  // Elliptical stone rim scaled cleanly
  const pondRim = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1.06, vc.rimH, 28),
    limestoneMat,
  );
  pondRim.scale.set(vc.rx, 1, vc.rz);
  pondRim.position.y = vc.rimH * 0.5;
  pondRim.receiveShadow = true;
  pondGroup.add(pondRim);

  const pondWater = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.92, 0.15, 28),
    waterMat,
  );
  pondWater.scale.set(vc.rx, 1, vc.rz);
  pondWater.position.y = vc.rimH - 0.14;
  pondGroup.add(pondWater);

  // Central volcanic grotto & cascading water pillar
  const grotto = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 1), basaltMat);
  grotto.scale.set(1.2, 0.85, 1.3);
  grotto.position.y = vc.rimH + 0.9;
  grotto.castShadow = true;
  pondGroup.add(grotto);

  const jet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.72, 2.8, 10),
    new THREE.MeshStandardMaterial({ color: 0xbceaf5, transparent: true, opacity: 0.72, roughness: 0.15 }),
  );
  jet.position.y = vc.rimH + 2.2;
  pondGroup.add(jet);

  // 4 sculptural white swans gliding on the pond
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * Math.PI * 2 + 0.5;
    const swan = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), marbleMat);
    swan.scale.set(1.5, 0.85, 0.9);
    swan.position.set(Math.cos(a) * vc.rx * 0.52, vc.rimH + 0.12, Math.sin(a) * vc.rz * 0.52);
    swan.rotation.y = a;
    pondGroup.add(swan);
  }
  addLocalCircle(vc.x, vc.z, Math.min(vc.rx, vc.rz) * 0.92);

  // Busto di Vincenzo Bellini on carved Sicilian pedestal
  const bb = L.bustoBellini;
  const bbY = villaBelliniGroundHeightLocal(bb.x, bb.z, sidewalkY, 5.0) ?? bb.baseY;
  const belliniPed = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.3, 1.7), limestoneMat);
  belliniPed.position.set(bb.x, bbY + 1.15, bb.z);
  belliniPed.castShadow = true;
  root.add(belliniPed);
  const belliniBust = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 10), marbleMat);
  belliniBust.scale.set(0.95, 1.25, 0.85);
  belliniBust.position.set(bb.x, bbY + 2.85, bb.z);
  belliniBust.castShadow = true;
  root.add(belliniBust);
  addLocalCircle(bb.x, bb.z, 1.3);

  // ── 6. Collina Sud — 1879 Neo-Moorish / Liberty Chiosco della Musica ──
  const cs = L.collinaSud;
  const chioscoGroup = new THREE.Group();
  chioscoGroup.position.set(cs.x, cs.topY, cs.z);
  root.add(chioscoGroup);

  const podium = new THREE.Mesh(new THREE.CylinderGeometry(cs.pavilionR, cs.pavilionR + 0.9, 1.25, 8), limestoneMat);
  podium.position.y = 0.62;
  podium.castShadow = true;
  podium.receiveShadow = true;
  chioscoGroup.add(podium);

  // 8 slender Liberty wrought-iron columns around octagonal edge
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 5.2, 8), ironMat);
    col.position.set(Math.cos(a) * (cs.pavilionR - 0.95), 1.25 + 2.6, Math.sin(a) * (cs.pavilionR - 0.95));
    col.castShadow = true;
    chioscoGroup.add(col);
  }

  // Moorish cornice ring & oxidized copper-patina dome
  const frieze = new THREE.Mesh(new THREE.CylinderGeometry(cs.pavilionR + 0.3, cs.pavilionR, 1.1, 8), warmStoneMat);
  frieze.position.y = 6.75;
  frieze.castShadow = true;
  chioscoGroup.add(frieze);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(cs.pavilionR * 0.92, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    copperMat,
  );
  dome.position.y = 7.2;
  dome.castShadow = true;
  chioscoGroup.add(dome);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.4, 8), ironMat);
  spire.position.y = 7.2 + cs.pavilionR * 0.92 + 0.9;
  chioscoGroup.add(spire);
  addLocalCircle(cs.x, cs.z, cs.pavilionR * 0.65);

  // ── 7. Collina Nord — Collina del Salvatore Belvedere Terrace ──
  const cn = L.collinaNord;
  const belvGroup = new THREE.Group();
  belvGroup.position.set(cn.x, cn.topY, cn.z);
  root.add(belvGroup);

  const belvFloor = new THREE.Mesh(new THREE.CylinderGeometry(cn.belvedereR, cn.belvedereR + 0.8, 0.55, 24), limestoneMat);
  belvFloor.position.y = 0.25;
  belvFloor.receiveShadow = true;
  belvGroup.add(belvFloor);

  // Stone balustrade segments with open entrance gaps facing South & North
  const balSegs = 20;
  for (let i = 0; i < balSegs; i++) {
    const a = (i / balSegs) * Math.PI * 2;
    // Leave wide pedestrian openings at South (+Z, a ≈ PI/2) and North (-Z, a ≈ 3PI/2)
    if (Math.abs(Math.cos(a)) < 0.35) continue;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 0.55), warmStoneMat);
    seg.position.set(Math.cos(a) * (cn.belvedereR - 0.45), 0.95, Math.sin(a) * (cn.belvedereR - 0.45));
    seg.rotation.y = -a + Math.PI / 2;
    seg.castShadow = true;
    belvGroup.add(seg);
  }

  // Central decorative stone obelisk / compass rose at Belvedere del Salvatore
  const obBase = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 2.4), limestoneMat);
  obBase.position.y = 1.1;
  belvGroup.add(obBase);
  const obShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.68, 4.6, 4), warmStoneMat);
  obShaft.position.y = 4.0;
  obShaft.castShadow = true;
  belvGroup.add(obShaft);
  addLocalCircle(cn.x, cn.z, 1.7);

  // ── 8. Perimeter Retaining Walls, Railings & Secondary Gates (Tomaselli & Piazza Roma) ──
  const addFenceSpan = (x0: number, z0: number, x1: number, z1: number, collide = true) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 2) return;
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const yaw = Math.atan2(dx, dz);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.45, len), warmStoneMat);
    wall.position.set(mx, sidewalkY + 0.72, mz);
    wall.rotation.y = yaw;
    wall.receiveShadow = true;
    root.add(wall);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, len), ironMat);
    rail.position.set(mx, sidewalkY + 1.95, mz);
    rail.rotation.y = yaw;
    root.add(rail);

    if (collide) {
      // Split long perimeter walls into compact collision segments so world AABBs stay tight
      const segs = Math.max(1, Math.ceil(len / 28));
      for (let s = 0; s < segs; s++) {
        const t = (s + 0.5) / segs;
        const sx = x0 + dx * t;
        const sz = z0 + dz * t;
        const segLen = len / segs;
        if (Math.abs(dx) > Math.abs(dz)) {
          addLocalObstacleBox(sx, sz, segLen * 0.5, 0.65, 3.2);
        } else {
          addLocalObstacleBox(sx, sz, 0.65, segLen * 0.5, 3.2);
        }
      }
    }
  };

  // East Via Etnea frontage (leave wide gap at 1932 Entrance Portal)
  addFenceSpan(L.maxX, L.minZ, L.maxX, ent.cz - ent.halfW - 1.5);
  addFenceSpan(L.maxX, ent.cz + ent.halfW + 1.5, L.maxX, L.maxZ);

  // West Via Tomaselli frontage (leave gap at West Gate)
  addFenceSpan(L.minX, L.minZ, L.minX, L.tomaselliGate.z - L.tomaselliGate.halfW);
  addFenceSpan(L.minX, L.tomaselliGate.z + L.tomaselliGate.halfW, L.minX, L.maxZ);

  // North Viale Regina Margherita / Piazza Roma frontage (leave gaps at North Gate & Via Sant'Euplio)
  addFenceSpan(L.minX, L.minZ, L.northGate.x - L.northGate.halfW, L.minZ);
  addFenceSpan(L.northGate.x + L.northGate.halfW, L.minZ, se.minX - 1.2, L.minZ);
  addFenceSpan(se.maxX + 1.2, L.minZ, L.maxX, L.minZ);

  // South Via Pacini frontage (leave gap at Via Sant'Euplio)
  addFenceSpan(L.minX, L.maxZ, se.minX - 1.2, L.maxZ);
  addFenceSpan(se.maxX + 1.2, L.maxZ, L.maxX, L.maxZ);

  // North Gate (Piazza Roma) & West Gate (Via Tomaselli) stone pillars
  for (const gx of [L.northGate.x - L.northGate.halfW, L.northGate.x + L.northGate.halfW]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.1, 4.4, 2.1), limestoneMat);
    p.position.set(gx, sidewalkY + 2.2, L.minZ);
    p.castShadow = true;
    root.add(p);
    addLocalCircle(gx, L.minZ, 1.3);
  }
  for (const gz of [L.tomaselliGate.z - L.tomaselliGate.halfW, L.tomaselliGate.z + L.tomaselliGate.halfW]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.9, 4.0, 1.9), limestoneMat);
    p.position.set(L.minX, sidewalkY + 2.0, gz);
    p.castShadow = true;
    root.add(p);
    addLocalCircle(L.minX, gz, 1.2);
  }

  // Piazza Roma central fountain just north of the North Gate
  const pr = L.piazzaRoma;
  const prBasin = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 0.85, 22), limestoneMat);
  prBasin.position.set(pr.fountainX, sidewalkY + 0.42, pr.fountainZ);
  prBasin.castShadow = true;
  prBasin.receiveShadow = true;
  root.add(prBasin);
  const prWater = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.0, 0.14, 22), waterMat);
  prWater.position.set(pr.fountainX, sidewalkY + 0.78, pr.fountainZ);
  root.add(prWater);
  const prColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.25, 3.6, 12), warmStoneMat);
  prColumn.position.set(pr.fountainX, sidewalkY + 2.1, pr.fountainZ);
  prColumn.castShadow = true;
  root.add(prColumn);
  addLocalCircle(pr.fountainX, pr.fountainZ, 6.1);

  // ── 9. Viale degli Uomini Illustri (Instanced Marble Busts on Carved Pedestals) ──
  const vi = L.vialeUominiIllustri;
  const bustPositions: { x: number; y: number; z: number }[] = [];
  for (let side of [-1, 1]) {
    for (let i = 0; i < vi.bustCountPerSide; i++) {
      const t = (i + 0.5) / vi.bustCountPerSide;
      const bz = vi.minZ + 12 + t * (vi.maxZ - vi.minZ - 24);
      const bx = vi.x + side * (vi.halfW + 1.8);
      const by = villaBelliniGroundHeightLocal(bx, bz, sidewalkY, 5.0) ?? vi.baseY;
      bustPositions.push({ x: bx, y: by, z: bz });
    }
  }

  const dummy = new THREE.Object3D();
  const pedInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 1.85, 0.95), limestoneMat, bustPositions.length);
  const bustInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 8, 6), marbleMat, bustPositions.length);
  for (let i = 0; i < bustPositions.length; i++) {
    const b = bustPositions[i];
    dummy.position.set(b.x, b.y + 0.92, b.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pedInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(b.x, b.y + 2.22, b.z);
    dummy.scale.set(0.9, 1.25, 0.85);
    dummy.updateMatrix();
    bustInst.setMatrixAt(i, dummy.matrix);
  }
  pedInst.instanceMatrix.needsUpdate = true;
  pedInst.computeBoundingSphere();
  bustInst.instanceMatrix.needsUpdate = true;
  bustInst.computeBoundingSphere();
  root.add(pedInst, bustInst);

  // ── 10. Instanced Mediterranean Flora (Palms, Stone Pines, Tuscan Cypresses) ──
  const isClearForTree = (lx: number, lz: number): boolean => {
    if (lx < L.minX + 6 || lx > L.maxX - 6 || lz < L.minZ + 6 || lz > L.maxZ - 6) return false;
    // Keep Via Sant'Euplio & Cavalcavia staircase completely clear
    if (lx >= se.minX - 6 && lx <= se.maxX + 6) return false;
    if (Math.abs(lz - ent.cz) <= ent.halfW + 4 && lx >= 26) return false;
    // Keep Orologio Floreale, Vasca dei Cigni, Piazzale Centrale, Chiosco, Belvedere & main avenues clear
    if (Math.hypot(lx - clock.x, lz - clock.z) < clock.radius + 5) return false;
    if (Math.hypot((lx - vc.x) / (vc.rx + 5), (lz - vc.z) / (vc.rz + 5)) < 1) return false;
    if (Math.hypot((lx - L.piazzaleCentrale.x) / (L.piazzaleCentrale.rx - 2), (lz - L.piazzaleCentrale.z) / (L.piazzaleCentrale.rz - 2)) < 1) return false;
    if (Math.hypot(lx - cs.x, lz - cs.z) < cs.pavilionR + 7) return false;
    if (Math.hypot(lx - cn.x, lz - cn.z) < cn.belvedereR + 6) return false;
    if (Math.abs(lx - vi.x) < vi.halfW - 1) return false;
    if (Math.abs(lx - 8) < 9.5) return false;
    return true;
  };

  const palms: { x: number; y: number; z: number; h: number }[] = [];
  const pines: { x: number; y: number; z: number; h: number }[] = [];
  const cypresses: { x: number; y: number; z: number; h: number }[] = [];

  // Formal rows of Canary palms flanking Piazzale Centrale, Viale degli Uomini Illustri & Via Etnea terrace
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const px = L.piazzaleCentrale.x + Math.cos(a) * (L.piazzaleCentrale.rx + 3.5);
    const pz = L.piazzaleCentrale.z + Math.sin(a) * (L.piazzaleCentrale.rz + 3.5);
    if (px < se.minX - 4 && px > L.minX + 5) {
      const py = villaBelliniGroundHeightLocal(px, pz, sidewalkY, 5.0) ?? 2.0;
      palms.push({ x: px, y: py, z: pz, h: 9.0 + rng() * 3.5 });
    }
  }
  for (let z = L.minZ + 18; z <= L.maxZ - 18; z += 22) {
    // Palms along east Via Etnea lawn terrace
    if (Math.abs(z - ent.cz) > ent.halfW + 5 && Math.abs(z - clock.z) > clock.radius + 5) {
      const px = L.maxX - 11;
      const py = villaBelliniGroundHeightLocal(px, z, sidewalkY, 5.0) ?? 1.5;
      palms.push({ x: px, y: py, z, h: 8.5 + rng() * 3.0 });
    }
    // Cypresses lining outer side of Viale degli Uomini Illustri
    const cx = L.minX + 7;
    if (Math.abs(z - L.tomaselliGate.z) > 10) {
      const cy = villaBelliniGroundHeightLocal(cx, z, sidewalkY, 5.0) ?? 2.0;
      cypresses.push({ x: cx, y: cy, z, h: 9.5 + rng() * 3.5 });
    }
  }

  // Lush botanical groves distributed across Collina Sud, Collina Nord & garden slopes
  const targetRandomTrees = isSoftwareGl ? 130 : 230;
  let attempts = 0;
  while (palms.length + pines.length + cypresses.length < targetRandomTrees && attempts < 1400) {
    attempts++;
    const lx = L.minX + 8 + rng() * (L.w - 16);
    const lz = L.minZ + 8 + rng() * (L.d - 16);
    if (!isClearForTree(lx, lz)) continue;
    const ly = villaBelliniGroundHeightLocal(lx, lz, sidewalkY, 5.0);
    if (ly === null) continue;
    const r = rng();
    if (r < 0.34) {
      palms.push({ x: lx, y: ly, z: lz, h: 7.5 + rng() * 4.5 });
    } else if (r < 0.72) {
      pines.push({ x: lx, y: ly, z: lz, h: 8.5 + rng() * 5.0 });
    } else {
      cypresses.push({ x: lx, y: ly, z: lz, h: 8.0 + rng() * 4.5 });
    }
  }

  // Instanced Canary Palms (trunk + radial crown)
  if (palms.length > 0) {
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

  // Instanced Mediterranean Stone Pines (Pinus pinea umbrella canopy)
  if (pines.length > 0) {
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

  // Instanced Tuscan Cypresses
  if (cypresses.length > 0) {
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

  // ── 11. Instanced Liberty Lamp Posts & Park Benches along Promenades ──
  const lamps: { x: number; y: number; z: number }[] = [];
  const benches: { x: number; y: number; z: number; ry: number }[] = [];

  for (let z = L.minZ + 22; z <= L.maxZ - 22; z += 26) {
    // Along Viale degli Uomini Illustri
    const lxW = vi.x - vi.halfW + 0.8;
    const lyW = villaBelliniGroundHeightLocal(lxW, z, sidewalkY, 5.0) ?? 2.0;
    lamps.push({ x: lxW, y: lyW, z });
    benches.push({ x: vi.x + vi.halfW - 0.8, y: lyW, z, ry: -Math.PI / 2 });

    // Along central N-S promenade
    const lxC = 17.5;
    const lyC = villaBelliniGroundHeightLocal(lxC, z, sidewalkY, 5.0) ?? 1.8;
    if (Math.hypot((lxC - vc.x) / (vc.rx + 2), (z - vc.z) / (vc.rz + 2)) > 1) {
      lamps.push({ x: lxC, y: lyC, z });
    }
  }
  // Ring of lamps & benches around Piazzale Centrale
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const bx = L.piazzaleCentrale.x + Math.cos(a) * (L.piazzaleCentrale.rx - 2.2);
    const bz = L.piazzaleCentrale.z + Math.sin(a) * (L.piazzaleCentrale.rz - 2.2);
    const by = villaBelliniGroundHeightLocal(bx, bz, sidewalkY, 5.0) ?? L.piazzaleCentrale.baseY;
    benches.push({ x: bx, y: by, z: bz, ry: -a + Math.PI / 2 });
    if (i % 2 === 0) lamps.push({ x: bx, y: by, z: bz });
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
