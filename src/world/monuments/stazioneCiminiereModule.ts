import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import {
  addInstancedPalms,
  addInstancedPlazaLamps,
  StaticMeshBatcher,
  type MonumentMaterialPalette,
} from './monumentsMaterials';
import { getActiveCityNatureCollector } from '../natureGlbLoader';
import {
  CHIOSCO_STAZIONE_CENTER,
  CIMINIERE_ARENA_CENTER,
  CIMINIERE_CHIMNEYS,
  CIMINIERE_HALLS,
  COASTAL_RAIL_MASTER_SPINE,
  COASTAL_RAIL_TRACK_OFFSETS,
  LE_CIMINIERE_POLYGON,
  METRO_GIOVANNI_XXIII_CENTER,
  METRO_GIOVANNI_XXIII_POLYGON,
  PIAZZA_GIOVANNI_XXIII_CENTER,
  PROSERPINA_FOUNTAIN_CENTER,
  STAZIONE_AMTS_BOARDING_ISLANDS,
  STAZIONE_AMTS_BUS_LANES,
  STAZIONE_CANOPY_SPINES,
  STAZIONE_NE_PARKING_POLYGON,
  STAZIONE_TERMINAL_SPEC,
  STAZIONE_TRIANGULAR_ISLAND_POLYGON,
  TEATRO_CIMINIERE_DOME,
  ZO_CULTURE_CENTER,
  type Pt2D,
} from './vialeAfricaLayout';
import {
  buildFontanaAndGiardinoProserpina,
  type ProserpinaFountainHandle,
} from './fontanaProserpina';

export interface StazioneCiminiereHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

function makeSignTexture(
  bg: string,
  border: string,
  title: string,
  subtitle?: string,
  accentColor = '#f4ead2',
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, c.width - 10, c.height - 10);
  ctx.fillStyle = accentColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (subtitle) {
    ctx.font = '700 40px Georgia, serif';
    ctx.fillText(title, c.width / 2, 48);
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillStyle = border;
    ctx.fillText(subtitle, c.width / 2, 92);
  } else {
    ctx.font = '700 46px system-ui, sans-serif';
    ctx.fillText(title, c.width / 2, c.height / 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Build a flat extruded polygon lying in the XZ plane from y=yBase to y=yBase+height. */
function makeExtrudedFootprintGeo(poly: readonly Pt2D[], height: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(poly[0][0], -poly[0][1]);
  for (let i = 1; i < poly.length; i++) {
    shape.lineTo(poly[i][0], -poly[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function polyBounds(poly: readonly Pt2D[]): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cx: number;
  cz: number;
} {
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const [x, z] of poly) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minZ, maxZ, cx: (minX + maxX) * 0.5, cz: (minZ + maxZ) * 0.5 };
}

/** Sample a CatmullRomCurve3 in XZ with lateral normal offset. */
function buildOffsetCurvePoints(
  spine: readonly Pt2D[],
  lateralOffset: number,
  segments: number,
): { pts: THREE.Vector3[]; tangents: THREE.Vector3[] } {
  const curve = new THREE.CatmullRomCurve3(
    spine.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.35,
  );
  const pts: THREE.Vector3[] = [];
  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tg = curve.getTangentAt(t).normalize();
    // Right-hand normal in XZ (+X east when heading -Z north)
    const nx = -tg.z;
    const nz = tg.x;
    pts.push(new THREE.Vector3(p.x + nx * lateralOffset, 0, p.z + nz * lateralOffset));
    tangents.push(tg);
  }
  return { pts, tangents };
}

/** Build a continuous flat ribbon mesh along a polyline at height y with thickness and width. */
function makeRibbonGeo(
  pts: readonly THREE.Vector3[],
  width: number,
  yBottom: number,
  yTop: number,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const n = pts.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const leftPts: [number, number][] = [];
  const rightPts: [number, number][] = [];
  let accLen = 0;
  const lens: number[] = [0];

  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const d = Math.hypot(dx, dz) || 1;
    const nx = -dz / d;
    const nz = dx / d;
    leftPts.push([pts[i].x - nx * hw, pts[i].z - nz * hw]);
    rightPts.push([pts[i].x + nx * hw, pts[i].z + nz * hw]);
    if (i > 0) {
      accLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      lens.push(accLen);
    }
  }

  // Top surface (2 verts per sample)
  for (let i = 0; i < n; i++) {
    positions.push(leftPts[i][0], yTop, leftPts[i][1]);
    uvs.push(0, lens[i] * 0.25);
    positions.push(rightPts[i][0], yTop, rightPts[i][1]);
    uvs.push(1, lens[i] * 0.25);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  // Side skirts when height > 0.05
  if (yTop - yBottom > 0.04) {
    const baseL = positions.length / 3;
    for (let i = 0; i < n; i++) {
      positions.push(leftPts[i][0], yBottom, leftPts[i][1]);
      uvs.push(0, lens[i] * 0.25);
      positions.push(leftPts[i][0], yTop, leftPts[i][1]);
      uvs.push(0.2, lens[i] * 0.25);
    }
    for (let i = 0; i < n - 1; i++) {
      const a = baseL + i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const baseR = positions.length / 3;
    for (let i = 0; i < n; i++) {
      positions.push(rightPts[i][0], yBottom, rightPts[i][1]);
      uvs.push(0, lens[i] * 0.25);
      positions.push(rightPts[i][0], yTop, rightPts[i][1]);
      uvs.push(0.2, lens[i] * 0.25);
    }
    for (let i = 0; i < n - 1; i++) {
      const a = baseR + i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * High-detail 1:1 world-coordinate modular builder for Catania's Eastern Coastal Corridor:
 *  A. Stazione Catania Centrale (116 m neoclassical Fabbricato Viaggiatori, 3 curved 240-290 m
 *     platform canopies, 6-track coastal railway fan reaching Deposito FS, catenary & trains)
 *  B. Piazza Papa Giovanni XXIII (circular roundabout garden crescents, Fontana del Ratto di
 *     Proserpina, Metro Catania Giovanni XXIII wave canopy & Chiosco della Stazione)
 *  C. Le Ciminiere (TRUE 1:1 ~255 m × 175 m industrial-archaeology complex: Padiglione F1,
 *     Museo dello Sbarco 1943, 8 historic sulfur-refinery halls, Arena/Gradinata, 45 m curved
 *     dark Teatro/Auditorium dome, Zō Centro Culture Contemporanee with solar roof & blooming
 *     purple Jacaranda, and 7 monumental tapered brick/lava-stone smokestacks).
 */
export function buildStazioneCiminiereModule(
  mats: MonumentMaterialPalette,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): StazioneCiminiereHandle {
  const root = new THREE.Group();
  root.name = 'monument-stazione-ciminiere-1to1';

  // Local specialized materials (varied roughness/metalness per Three.js PBR studio rules)
  const domeObsidianMat = new THREE.MeshStandardMaterial({
    color: 0x1d222b,
    roughness: 0.32,
    metalness: 0.72,
  });
  const domeRibMat = new THREE.MeshStandardMaterial({
    color: 0x3b4350,
    roughness: 0.36,
    metalness: 0.82,
  });
  const sbarcoWallMat = new THREE.MeshStandardMaterial({
    color: 0x3e424b,
    map: mats.lavaAshlar.map,
    roughness: 0.92,
    metalness: 0.04,
  });
  const modernF1Mat = new THREE.MeshStandardMaterial({
    color: 0xe6dfd2,
    roughness: 0.76,
    metalness: 0.06,
  });
  const solarPanelMat = new THREE.MeshStandardMaterial({
    color: 0x172b4d,
    roughness: 0.18,
    metalness: 0.68,
  });
  const railSteelMat = new THREE.MeshStandardMaterial({
    color: 0x8b929d,
    roughness: 0.28,
    metalness: 0.88,
  });
  const sleeperWoodMat = new THREE.MeshStandardMaterial({
    color: 0x57493f,
    roughness: 0.94,
    metalness: 0.04,
  });
  const ballastMat = new THREE.MeshStandardMaterial({
    color: 0x43454b,
    map: mats.darkBasalt.map,
    roughness: 0.97,
    metalness: 0.02,
  });
  const yellowTactileMat = new THREE.MeshStandardMaterial({
    color: 0xe8b92b,
    roughness: 0.72,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const trainBlueStripeMat = new THREE.MeshStandardMaterial({
    color: 0x1a5f9e,
    roughness: 0.32,
    metalness: 0.55,
  });
  const trainRedStripeMat = new THREE.MeshStandardMaterial({
    color: 0xc22b2b,
    roughness: 0.32,
    metalness: 0.52,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x3a6f39,
    roughness: 0.94,
    metalness: 0.02,
  });
  const jacarandaBloomMat = new THREE.MeshStandardMaterial({
    color: 0x8c64d6,
    roughness: 0.85,
    metalness: 0.02,
  });
  const jacarandaLightMat = new THREE.MeshStandardMaterial({
    color: 0xad86ec,
    roughness: 0.82,
    metalness: 0.02,
  });
  const sbarcoSignMat = new THREE.MeshStandardMaterial({
    map: makeSignTexture('#252932', '#d7c49e', 'MUSEO DELLO SBARCO', 'IN SICILIA 1943'),
    roughness: 0.5,
  });
  const zoSignMat = new THREE.MeshStandardMaterial({
    map: makeSignTexture('#181a1f', '#e55436', 'ZŌ', 'CENTRO CULTURE CONTEMPORANEE', '#ffffff'),
    roughness: 0.45,
  });
  const ciminiereSignMat = new THREE.MeshStandardMaterial({
    map: makeSignTexture('#2b2421', '#d97852', 'LE CIMINIERE', 'CENTRO FIERISTICO E CULTURALE'),
    roughness: 0.5,
  });
  const metroGiovSignMat = new THREE.MeshStandardMaterial({
    map: makeSignTexture('#c82828', '#ffffff', 'M  GIOVANNI XXIII', 'METROPOLITANA DI CATANIA · FCE', '#ffffff'),
    roughness: 0.35,
  });
  const chioscoSignMat = new THREE.MeshStandardMaterial({
    map: makeSignTexture('#133a5e', '#f2c14e', 'CHIOSCO INTERNATIONAL', 'SELTZ · BIBITE · CATANIA', '#ffffff'),
    roughness: 0.42,
  });
  const barStazioneSignMat = new THREE.MeshStandardMaterial({
    map: makeSignTexture('#1e3046', '#e8b94f', 'BAR DELLA STAZIONE', 'CAFFÈ · PASTICCERIA · RISTORO', '#ffffff'),
    roughness: 0.44,
  });
  const amtsSignMat = new THREE.MeshStandardMaterial({
    map: makeSignTexture('#174b8c', '#ffffff', 'AMTS CATANIA', 'TERMINAL BUS · STAZIONE', '#ffffff'),
    roughness: 0.38,
  });
  const paintWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xeceee8,
    roughness: 0.86,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const parkAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0x3b3f47,
    roughness: 0.92,
    metalness: 0.04,
  });
  const dryGrassMat = new THREE.MeshStandardMaterial({
    color: 0x878b56,
    roughness: 0.94,
    metalness: 0.02,
  });
  const yuccaLeafMat = new THREE.MeshStandardMaterial({
    color: 0x2f5e2c,
    roughness: 0.78,
    metalness: 0.03,
  });
  const awningStripeMat = new THREE.MeshStandardMaterial({
    color: 0xb8382c,
    roughness: 0.78,
    metalness: 0.04,
  });

  let proserpinaHandle: ProserpinaFountainHandle | null = null;

  // =========================================================================
  // PART A: STAZIONE CATANIA CENTRALE (1:1 FABBRICATO VIAGGIATORI, CANOPIES & RAIL FAN)
  // =========================================================================
  {
    const stGroup = new THREE.Group();
    stGroup.name = 'stazione-centrale-1to1';
    root.add(stGroup);

    // 1. Neoclassical 116 m Fabbricato Viaggiatori positioned on exact OSM way 70971004
    const termGroup = new THREE.Group();
    termGroup.name = 'stazione-fabbricato-viaggiatori';
    termGroup.position.set(STAZIONE_TERMINAL_SPEC.cx, 0, STAZIONE_TERMINAL_SPEC.cz);
    termGroup.rotation.y = STAZIONE_TERMINAL_SPEC.yaw;
    stGroup.add(termGroup);

    const tBatch = new StaticMeshBatcher();
    const L = STAZIONE_TERMINAL_SPEC.length; // 116 m
    const D = STAZIONE_TERMINAL_SPEC.depth; // 17.5 m
    const baseY = 0.18;

    // Ground stone pedestrian apron directly fronting the neoclassical facade (keeps AMTS lanes flush!)
    tBatch.addBox(mats.twoToneSquare, L + 12.0, 0.2, 7.6, 0, -0.02, -D * 0.5 - 3.6);

    // Rusticated volcanic lava-ashlar plinth + grand limestone entrance steps
    tBatch.addBox(mats.lavaAshlar, L + 1.2, 1.85, D + 0.8, 0, baseY, 0);
    tBatch.addBox(mats.warmMarble, 32.0, 0.32, 3.6, 0, baseY, -D * 0.5 - 2.0);

    // Single-story neoclassical arched colonnade connecting wings (SW Bar della Stazione & NE Arcade)
    // Authentic stepped massing matching real Google aerial & Street View photos!
    for (const wx of [-28.5, 28.5]) {
      tBatch.addBox(mats.stationOchre, 26.5, 6.2, D - 1.2, wx, baseY + 1.85, 0.3, true);
      tBatch.addBox(mats.syracuseLimestone, 27.2, 0.65, D - 0.5, wx, baseY + 7.95, 0.3);
      tBatch.addBox(mats.terracottaRoof, 26.0, 1.45, D - 1.8, wx, baseY + 8.6, 0.3);
    }

    // "BAR DELLA STAZIONE" fascia sign & café awning on the SW arcade wing (matching aerial photo!)
    tBatch.addBox(barStazioneSignMat, 11.5, 1.15, 0.24, -27.5, baseY + 7.05, -D * 0.5 + 0.15);
    tBatch.addBox(awningStripeMat, 14.5, 0.22, 2.8, -27.5, baseY + 5.6, -D * 0.5 - 1.1);

    // End corner 2-story pavilions (SW pavilion matching Street View + NE matching pavilion)
    for (const sx of [-L * 0.5 + 9.2, L * 0.5 - 9.2]) {
      tBatch.addBox(mats.stationOchre, 18.8, 10.6, D + 1.0, sx, baseY + 1.85, 0, true);
      tBatch.addBox(mats.syracuseLimestone, 19.6, 0.46, D + 1.6, sx, baseY + 7.2, 0);
      tBatch.addBox(mats.syracuseLimestone, 19.8, 0.82, D + 1.8, sx, baseY + 12.35, 0);
      // Flat parapet roof crown matching real Street View SW pavilion
      tBatch.addBox(mats.darkBasalt, 17.6, 0.35, D - 0.6, sx, baseY + 13.15, 0);
    }

    // Monumental 2-story Central Pavilion with hipped terracotta roof, classical pediment & station clock
    tBatch.addBox(mats.stationOchre, 31.0, 13.8, D + 2.4, 0, baseY + 1.85, 0, true);
    tBatch.addBox(mats.syracuseLimestone, 32.0, 0.52, D + 3.0, 0, baseY + 7.6, 0);
    tBatch.addBox(mats.syracuseLimestone, 32.4, 0.95, D + 3.2, 0, baseY + 15.6, 0);
    tBatch.addBox(mats.terracottaRoof, 29.8, 2.1, D + 1.2, 0, baseY + 16.55, 0);

    const pedShape = new THREE.Shape();
    pedShape.moveTo(-13.2, 0);
    pedShape.lineTo(13.2, 0);
    pedShape.lineTo(0, 3.8);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 2.2, bevelEnabled: false });
    tBatch.add(pedGeo, mats.syracuseLimestone, 0, baseY + 16.5, -D * 0.5 - 1.45);

    // Readable "CATANIA CENTRALE" fascia + station clock on NW facade
    tBatch.addBox(mats.stazioneClockFascia, 21.5, 1.85, 0.34, 0, baseY + 13.2, -D * 0.5 - 1.35);
    const clkGeo = new THREE.CylinderGeometry(1.34, 1.34, 0.28, 20);
    tBatch.add(clkGeo, mats.portaGaribaldiClock, 0, baseY + 18.2, -D * 0.5 - 1.56, Math.PI / 2, 0, 0);

    // Arched ground-floor portals along all 3 sections + upper-floor windows on central & corner pavilions
    for (let bx = -53.5; bx <= 53.6; bx += 4.3) {
      const absX = Math.abs(bx);
      const isCentral = absX <= 12.5;
      const isCorner = absX >= 41.5;
      const isWing = !isCentral && !isCorner;
      for (const side of [-1, 1]) {
        const fz =
          side *
          (D * 0.5 + (isCentral ? 1.25 : isCorner ? 0.55 : -0.45));
        // Tall dark arched ground portal + semicircular arch transom + limestone lintel
        tBatch.addBox(mats.warmWindowGlow, 2.25, 4.15, 0.3, bx, baseY + 1.85, fz);
        const archGeo = new THREE.CylinderGeometry(1.12, 1.12, 0.3, 12, 1, false, 0, Math.PI);
        tBatch.add(archGeo, mats.darkBasalt, bx, baseY + 6.0, fz, Math.PI / 2, 0, Math.PI / 2);
        tBatch.addBox(mats.syracuseLimestone, 2.85, 0.34, 0.44, bx, baseY + 6.95, fz);

        // Upper-floor windows on 2-story Central Pavilion and SW/NE corner pavilions
        if (!isWing) {
          const winH = isCentral ? 3.2 : 2.35;
          const winW = isCentral ? 1.95 : 1.55;
          const winY = isCentral ? baseY + 8.6 : baseY + 8.4;
          tBatch.addBox(mats.warmWindowGlow, winW, winH, 0.3, bx, winY, fz);
          tBatch.addBox(mats.syracuseLimestone, winW + 0.65, 0.34, 0.44, bx, winY + winH + 0.05, fz);
        }
      }
    }

    // Colonnaded wrought-iron & glass entrance portico awning facing the AMTS bus bays
    tBatch.addBox(mats.wroughtIron, 30.0, 0.44, 4.8, 0, baseY + 6.65, -D * 0.5 - 3.6);
    tBatch.addBox(mats.architecturalGlass, 28.8, 0.16, 4.0, 0, baseY + 7.05, -D * 0.5 - 3.6);
    for (let cx = -13.0; cx <= 13.1; cx += 5.2) {
      tBatch.addCyl(mats.wroughtIron, 0.18, 0.22, 6.65, cx, baseY, -D * 0.5 - 5.6, 10);
    }

    tBatch.flush(termGroup, isSoftwareGl, 'stazione-terminal');

    // Push world-space oriented AABB strips along the 116 m terminal building so collision is tight
    const cosY = Math.cos(STAZIONE_TERMINAL_SPEC.yaw);
    const sinY = Math.sin(STAZIONE_TERMINAL_SPEC.yaw);
    for (let sx = -48; sx <= 48; sx += 16) {
      const wx = STAZIONE_TERMINAL_SPEC.cx + sx * cosY;
      const wz = STAZIONE_TERMINAL_SPEC.cz - sx * sinY;
      colliders.push({
        minX: wx - 9.2,
        maxX: wx + 9.2,
        minZ: wz - 9.2,
        maxZ: wz + 9.2,
      });
    }

    // 2. Curved Platform Canopies (3 long 240-290 m canopies from real OSM footprints)
    const railBatch = new StaticMeshBatcher();
    for (const canopy of STAZIONE_CANOPY_SPINES) {
      const { pts } = buildOffsetCurvePoints(canopy.points, 0, 28);
      // Raised basalt passenger platform
      railBatch.add(makeRibbonGeo(pts, canopy.width + 0.8, 0.0, 0.52), mats.basolatoPaving, 0, 0, 0);
      // Yellow tactile safety stripes along both platform edges
      const { pts: leftEdge } = buildOffsetCurvePoints(canopy.points, -(canopy.width * 0.5 + 0.12), 28);
      const { pts: rightEdge } = buildOffsetCurvePoints(canopy.points, canopy.width * 0.5 + 0.12, 28);
      railBatch.add(makeRibbonGeo(leftEdge, 0.24, 0.52, 0.55), yellowTactileMat, 0, 0, 0);
      railBatch.add(makeRibbonGeo(rightEdge, 0.24, 0.52, 0.55), yellowTactileMat, 0, 0, 0);
      // Steel canopy deck + glazed central skylight strip
      railBatch.add(makeRibbonGeo(pts, canopy.width, canopy.height - 0.35, canopy.height), mats.wroughtIron, 0, 0, 0);
      railBatch.add(
        makeRibbonGeo(pts, canopy.width * 0.46, canopy.height, canopy.height + 0.26),
        mats.architecturalGlass,
        0,
        0,
        0,
      );
      // Cast-iron platform support columns & cross-beams every ~14 m
      for (let i = 1; i < pts.length; i += 2) {
        const p = pts[i];
        railBatch.addCyl(mats.wroughtIron, 0.18, 0.24, canopy.height - 0.5, p.x, 0.5, p.z, 8);
        railBatch.addBox(mats.whiteSteel, 0.55, 0.26, 0.55, p.x, canopy.height - 0.6, p.z);
      }
    }

    // 3. Full Coastal Railway Fan (1.15 km from south of Stazione Centrale past Le Ciminiere to Deposito FS)
    const { pts: ballastSpine } = buildOffsetCurvePoints(COASTAL_RAIL_MASTER_SPINE, 0, 96);
    railBatch.add(makeRibbonGeo(ballastSpine, 44.0, -0.08, 0.14), ballastMat, 0, 0, 0);

    // 6 parallel curved steel tracks (12 continuous steel rails) + instanced sleepers & catenary portals
    const sleeperTransforms: { x: number; z: number; yaw: number }[] = [];
    const catenaryTransforms: { x: number; z: number; yaw: number }[] = [];

    for (let tIdx = 0; tIdx < COASTAL_RAIL_TRACK_OFFSETS.length; tIdx++) {
      const off = COASTAL_RAIL_TRACK_OFFSETS[tIdx];
      const { pts: leftRail } = buildOffsetCurvePoints(COASTAL_RAIL_MASTER_SPINE, off - 0.72, 92);
      const { pts: rightRail } = buildOffsetCurvePoints(COASTAL_RAIL_MASTER_SPINE, off + 0.72, 92);
      railBatch.add(makeRibbonGeo(leftRail, 0.14, 0.14, 0.28), railSteelMat, 0, 0, 0);
      railBatch.add(makeRibbonGeo(rightRail, 0.14, 0.14, 0.28), railSteelMat, 0, 0, 0);

      // Sample sleepers every ~4.5 m (dense enough to read clearly, fast InstancedMesh)
      const { pts: trackPts, tangents } = buildOffsetCurvePoints(COASTAL_RAIL_MASTER_SPINE, off, 210);
      for (let i = 0; i < trackPts.length; i++) {
        const yaw = Math.atan2(tangents[i].x, tangents[i].z);
        sleeperTransforms.push({ x: trackPts[i].x, z: trackPts[i].z, yaw });
      }
    }

    // Catenary steel electrification portals every ~38 m along the 1.15 km rail corridor
    const { pts: catPts, tangents: catTgs } = buildOffsetCurvePoints(COASTAL_RAIL_MASTER_SPINE, 0, 30);
    for (let i = 1; i < catPts.length; i++) {
      const yaw = Math.atan2(catTgs[i].x, catTgs[i].z);
      catenaryTransforms.push({ x: catPts[i].x, z: catPts[i].z, yaw });
    }

    // 3 Sleek Multi-Car Italian Regional / Intercity Trains parked along Stazione Centrale platforms
    const trainSpecs: { trackOffset: number; tStart: number; cars: number; isIntercity: boolean }[] = [
      { trackOffset: COASTAL_RAIL_TRACK_OFFSETS[0], tStart: 0.12, cars: 3, isIntercity: false },
      { trackOffset: COASTAL_RAIL_TRACK_OFFSETS[2], tStart: 0.19, cars: 4, isIntercity: true },
      { trackOffset: COASTAL_RAIL_TRACK_OFFSETS[4], tStart: 0.08, cars: 3, isIntercity: false },
    ];
    for (const tr of trainSpecs) {
      const { pts, tangents } = buildOffsetCurvePoints(COASTAL_RAIL_MASTER_SPINE, tr.trackOffset, 120);
      for (let c = 0; c < tr.cars; c++) {
        const idx = Math.min(pts.length - 1, Math.round((tr.tStart + c * 0.021) * (pts.length - 1)));
        const p = pts[idx];
        const yaw = Math.atan2(tangents[idx].x, tangents[idx].z);
        // Bogie underframe, sleek aluminum coach body, livery stripe, tinted windows & roof AC pods
        railBatch.addBox(mats.darkBasalt, 2.55, 0.52, 20.5, p.x, 0.28, p.z, false, yaw);
        railBatch.addBox(mats.whiteSteel, 2.86, 3.05, 21.4, p.x, 0.78, p.z, true, yaw);
        railBatch.addBox(
          tr.isIntercity ? trainRedStripeMat : trainBlueStripeMat,
          2.92,
          0.48,
          21.45,
          p.x,
          1.42,
          p.z,
          false,
          yaw,
        );
        railBatch.addBox(mats.architecturalGlass, 2.94, 1.05, 19.6, p.x, 2.1, p.z, false, yaw);
        railBatch.addBox(mats.wroughtIron, 1.9, 0.32, 16.5, p.x, 3.83, p.z, false, yaw);
      }
    }

    railBatch.flush(stGroup, isSoftwareGl, 'stazione-coastal-rail');

    // Instanced sleepers
    if (sleeperTransforms.length > 0) {
      const slpGeo = new THREE.BoxGeometry(2.35, 0.14, 0.28);
      const slpInst = new THREE.InstancedMesh(slpGeo, sleeperWoodMat, sleeperTransforms.length);
      slpInst.name = 'coastal-rail-sleepers';
      const dummy = new THREE.Object3D();
      for (let i = 0; i < sleeperTransforms.length; i++) {
        const s = sleeperTransforms[i];
        dummy.position.set(s.x, 0.16, s.z);
        dummy.rotation.set(0, s.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        slpInst.setMatrixAt(i, dummy.matrix);
      }
      slpInst.instanceMatrix.needsUpdate = true;
      slpInst.computeBoundingSphere();
      stGroup.add(slpInst);
    }

    // Instanced overhead catenary portals (2 masts + crossbeam per portal)
    if (catenaryTransforms.length > 0) {
      const mastGeo = new THREE.BoxGeometry(0.28, 7.6, 0.28);
      const beamGeo = new THREE.BoxGeometry(41.0, 0.34, 0.34);
      const mastInst = new THREE.InstancedMesh(mastGeo, mats.wroughtIron, catenaryTransforms.length * 2);
      const beamInst = new THREE.InstancedMesh(beamGeo, mats.wroughtIron, catenaryTransforms.length);
      mastInst.name = 'coastal-rail-catenary-masts';
      beamInst.name = 'coastal-rail-catenary-beams';
      const dummy = new THREE.Object3D();
      for (let i = 0; i < catenaryTransforms.length; i++) {
        const c = catenaryTransforms[i];
        const nx = Math.cos(c.yaw);
        const nz = -Math.sin(c.yaw);
        for (let side = 0; side < 2; side++) {
          const sign = side === 0 ? -1 : 1;
          dummy.position.set(c.x + nx * sign * 20.5, 3.85, c.z + nz * sign * 20.5);
          dummy.rotation.set(0, c.yaw, 0);
          dummy.updateMatrix();
          mastInst.setMatrixAt(i * 2 + side, dummy.matrix);
        }
        dummy.position.set(c.x, 7.55, c.z);
        dummy.rotation.set(0, c.yaw, 0);
        dummy.updateMatrix();
        beamInst.setMatrixAt(i, dummy.matrix);
      }
      mastInst.instanceMatrix.needsUpdate = true;
      beamInst.instanceMatrix.needsUpdate = true;
      mastInst.computeBoundingSphere();
      beamInst.computeBoundingSphere();
      stGroup.add(mastInst, beamInst);
    }
  }

  // =========================================================================
  // PART B: PIAZZA PAPA GIOVANNI XXIII, AMTS BUS HUB, PARKING LOTS,
  //         CHIOSCO INTERNATIONAL, TRIANGULAR ISLAND, PROSERPINA & METRO
  // =========================================================================
  {
    const pGroup = new THREE.Group();
    pGroup.name = 'piazza-giovanni-xxiii-1to1';
    root.add(pGroup);

    const pBatch = new StaticMeshBatcher();
    const rcX = PIAZZA_GIOVANNI_XXIII_CENTER.x;
    const rcZ = PIAZZA_GIOVANNI_XXIII_CENTER.z;

    // 1. Piazza Papa Giovanni XXIII Roundabout: North & South Landscaped Crescent Gardens
    //    separated by the real open E-W transit corridor (keeping the ring & corridor drivable!)
    const buildCrescentPolygon = (isNorth: boolean): Pt2D[] => {
      const r = 29.8;
      const zCut = isNorth ? -583.2 : -562.8;
      const dzCut = zCut - rcZ; // negative for north, positive for south
      const halfSpanX = Math.sqrt(Math.max(16, r * r - dzCut * dzCut));
      const pts: Pt2D[] = [];
      const steps = 16;
      const a0 = Math.atan2(dzCut, -halfSpanX);
      const a1 = Math.atan2(dzCut, halfSpanX);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = isNorth
          ? a0 + (a1 - a0) * t
          : a1 + (a0 - a1) * t;
        pts.push([rcX + Math.cos(a) * r, rcZ + Math.sin(a) * r]);
      }
      return pts;
    };
    for (const isNorth of [true, false]) {
      const crescent = buildCrescentPolygon(isNorth);
      pBatch.add(makeExtrudedFootprintGeo(crescent, 0.24), mats.lavaAshlar, 0, -0.02, 0);
      pBatch.add(makeExtrudedFootprintGeo(crescent, 0.08), grassMat, 0, 0.22, 0);
      // Crisp white Syracuse limestone retaining curb bordering the central transit lanes
      const zEdge = isNorth ? -583.1 : -562.9;
      pBatch.addBox(mats.syracuseLimestone, 54.0, 0.28, 0.46, rcX, 0.12, zEdge);
    }
    // Narrow central pedestrian median & twin glass-and-iron transit shelters inside the roundabout corridor
    pBatch.addBox(mats.lavaAshlar, 46.0, 0.2, 2.5, rcX, 0.0, rcZ + 1.0);
    pBatch.addBox(mats.twoToneSquare, 45.2, 0.06, 2.1, rcX, 0.18, rcZ + 1.0);
    for (const sx of [-11.5, 11.5]) {
      pBatch.addBox(mats.wroughtIron, 11.5, 0.2, 2.2, rcX + sx, 3.35, rcZ + 1.0);
      pBatch.addBox(mats.architecturalGlass, 10.9, 0.1, 1.85, rcX + sx, 3.52, rcZ + 1.0);
      for (const px of [-4.6, 0, 4.6]) {
        pBatch.addCyl(mats.wroughtIron, 0.1, 0.12, 3.3, rcX + sx + px, 0.2, rcZ + 1.0, 8);
      }
    }
    // Umbrella stone pines inside the North & South crescent islands (matching aerial photo!)
    const roundaboutPines: readonly [number, number, number][] = [
      [rcX - 18.0, rcZ - 19.5, 1.08],
      [rcX + 16.5, rcZ - 20.5, 1.12],
      [rcX - 17.0, rcZ + 19.5, 1.06],
      [rcX + 6.5, rcZ + 22.0, 1.02],
    ];
    const stNatureCol = getActiveCityNatureCollector();
    if (stNatureCol) {
      roundaboutPines.forEach(([px, pz, ps], i) => {
        stNatureCol.addTreeByHeight('pine', px, 0.26, pz, 9.6 * ps, i * 1.45, px + pz);
        circles.push({ x: px, z: pz, r: 0.42 * ps });
      });
    } else {
      for (const [px, pz, ps] of roundaboutPines) {
        pBatch.addCyl(mats.palmBark, 0.24 * ps, 0.36 * ps, 5.2 * ps, px, 0.26, pz, 8, true);
        const crGeo = new THREE.DodecahedronGeometry(3.1 * ps, 1);
        crGeo.scale(1.38, 0.56, 1.38);
        pBatch.add(crGeo, mats.foliageGreen, px, 0.26 + 5.7 * ps, pz, 0, px * 0.2, 0, true);
        circles.push({ x: px, z: pz, r: 0.42 * ps });
      }
    }

    // 2. Station-Front AMTS Bus Terminal (2 Raised Boarding Islands, 4 Shelters, Lane Stripes & Crosswalks)
    {
      for (const island of STAZIONE_AMTS_BOARDING_ISLANDS) {
        const dx = island.end[0] - island.start[0];
        const dz = island.end[1] - island.start[1];
        const len = Math.hypot(dx, dz);
        const mx = (island.start[0] + island.end[0]) * 0.5;
        const mz = (island.start[1] + island.end[1]) * 0.5;
        // BoxGeometry X axis runs along local +X, so yaw = atan2(-dz, dx) aligns X along (dx, dz)
        const yaw = Math.atan2(-dz, dx);
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);

        // Raised basalt passenger boarding platform + yellow tactile safety border stripes
        pBatch.addBox(mats.lavaAshlar, len, 0.18, island.width, mx, 0.0, mz, false, yaw);
        pBatch.addBox(mats.basolatoPaving, len - 0.5, 0.04, island.width - 0.36, mx, 0.18, mz, false, yaw);
        for (const side of [-1, 1]) {
          const off = side * (island.width * 0.5 - 0.12);
          const ox = mx + sinY * off;
          const oz = mz + cosY * off;
          pBatch.addBox(yellowTactileMat, len - 0.3, 0.025, 0.16, ox, 0.21, oz, false, yaw);
        }

        // Two sleek AMTS glass-and-steel bus shelters + blue route totem on each boarding island
        for (const frac of [-0.26, 0.26]) {
          const u = frac * len;
          const sx = mx + cosY * u;
          const sz = mz - sinY * u;
          pBatch.addBox(mats.wroughtIron, 6.2, 0.16, 1.65, sx, 2.72, sz, true, yaw);
          pBatch.addBox(mats.architecturalGlass, 5.8, 0.08, 1.35, sx, 2.86, sz, false, yaw);
          pBatch.addBox(mats.architecturalGlass, 5.4, 2.05, 0.08, sx, 0.55, sz, false, yaw);
          for (const px of [-2.6, 0, 2.6]) {
            pBatch.addCyl(
              mats.wroughtIron,
              0.075,
              0.085,
              2.65,
              sx + cosY * px,
              0.18,
              sz - sinY * px,
              8,
            );
          }
          // Passenger bench beneath each shelter
          pBatch.addBox(mats.warmMarble, 3.6, 0.42, 0.48, sx, 0.2, sz, false, yaw);
          // Blue AMTS bus-stop route sign totem
          const tx = sx + cosY * 3.7;
          const tz = sz - sinY * 3.7;
          pBatch.addCyl(mats.wroughtIron, 0.055, 0.065, 3.1, tx, 0.18, tz, 6);
          pBatch.addBox(amtsSignMat, 1.45, 0.68, 0.14, tx, 2.68, tz, false, yaw);
          circles.push({ x: sx, z: sz, r: 0.72 });
        }
      }

      // Crisp white painted lane-guide stripes along the 3 AMTS bus terminal lanes
      for (const lane of STAZIONE_AMTS_BUS_LANES) {
        const dx = lane.end[0] - lane.start[0];
        const dz = lane.end[1] - lane.start[1];
        const len = Math.hypot(dx, dz);
        const mx = (lane.start[0] + lane.end[0]) * 0.5;
        const mz = (lane.start[1] + lane.end[1]) * 0.5;
        const yaw = Math.atan2(-dz, dx);
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        for (const side of [-1, 1]) {
          const off = side * 2.15;
          pBatch.addBox(
            paintWhiteMat,
            len - 3.0,
            0.02,
            0.14,
            mx + sinY * off,
            0.078,
            mz + cosY * off,
            false,
            yaw,
          );
        }
      }

      // Two wide white zebra crosswalks linking the AMTS bus terminal to Catania Centrale entrance
      const stationCrosswalks: readonly { x: number; z: number; yaw: number; span: number; width: number }[] = [
        // SW forecourt zebra crossing across all 3 bus lanes (matching aerial photo!)
        { x: 1083.5, z: -511.5, yaw: 0.565, span: 18.5, width: 3.6 },
        // NE forecourt zebra crossing near Chiosco International / parking entrance
        { x: 1126.5, z: -539.0, yaw: 0.565, span: 18.5, width: 3.6 },
      ];
      for (const cw of stationCrosswalks) {
        const stripes = Math.max(6, Math.floor(cw.span / 1.05));
        const cosY = Math.cos(cw.yaw);
        const sinY = Math.sin(cw.yaw);
        for (let i = 0; i < stripes; i++) {
          const off = -((stripes - 1) * 0.5) * 1.02 + i * 1.02;
          pBatch.addBox(
            paintWhiteMat,
            cw.width,
            0.022,
            0.52,
            cw.x + sinY * off,
            0.082,
            cw.z + cosY * off,
            false,
            cw.yaw,
          );
        }
      }
    }

    // 4. NE Station Car Parking Lot & SW Wing Parking Strip (Painted Stalls — 100% Usable Vehicles!)
    {
      pBatch.add(makeExtrudedFootprintGeo(STAZIONE_NE_PARKING_POLYGON, 0.08), parkAsphaltMat, 0, 0.0, 0);
      // Angled white painted parking bay ticks across the NE parking lot (2 parallel rows facing each other)
      const pYaw = STAZIONE_TERMINAL_SPEC.yaw;
      const cosY = Math.cos(pYaw);
      const sinY = Math.sin(pYaw);
      const neOriginX = 1151.0;
      const neOriginZ = -553.0;
      for (const rowV of [-6.0, 5.5]) {
        // Long white spine curb stripe
        pBatch.addBox(
          paintWhiteMat,
          24.0,
          0.022,
          0.16,
          neOriginX + sinY * rowV,
          0.086,
          neOriginZ + cosY * rowV,
          false,
          pYaw,
        );
        for (let u = -11.0; u <= 11.1; u += 3.1) {
          const sx = neOriginX + cosY * u + sinY * (rowV + (rowV < 0 ? 2.4 : -2.4));
          const sz = neOriginZ - sinY * u + cosY * (rowV + (rowV < 0 ? 2.4 : -2.4));
          pBatch.addBox(paintWhiteMat, 0.14, 0.022, 4.8, sx, 0.086, sz, false, pYaw);
        }
      }

      // SW Wing ("Bar della Stazione") roadside parking bay ticks facing the SW arcade
      const swStart: Pt2D = [1089.5, -497.7];
      const swEnd: Pt2D = [1114.5, -514.1];
      const swDx = swEnd[0] - swStart[0];
      const swDz = swEnd[1] - swStart[1];
      const swYaw = Math.atan2(-swDz, swDx);
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        const bx = swStart[0] + swDx * t;
        const bz = swStart[1] + swDz * t;
        pBatch.addBox(paintWhiteMat, 0.14, 0.022, 3.6, bx, 0.084, bz, false, swYaw);
      }
    }

    // 5. Triangular Traffic Island with Lava Curb, Yucca/Dwarf Palm Cluster & White Chevrons (Street View 1:1!)
    {
      pBatch.add(makeExtrudedFootprintGeo(STAZIONE_TRIANGULAR_ISLAND_POLYGON, 0.2), mats.lavaAshlar, 0, -0.02, 0);
      pBatch.add(makeExtrudedFootprintGeo(STAZIONE_TRIANGULAR_ISLAND_POLYGON, 0.06), dryGrassMat, 0, 0.18, 0);
      const ix = 1054.8;
      const iz = -515.4;
      // Lush spiky Mediterranean yucca / dwarf fan palm rosette cluster (matching Street View foreground!)
      for (let b = 0; b < 14; b++) {
        const a = (b / 14) * Math.PI * 2;
        const tilt = 0.42 + (b % 3) * 0.22;
        const bladeGeo = new THREE.ConeGeometry(0.18, 1.75 + (b % 2) * 0.35, 5);
        pBatch.add(
          bladeGeo,
          yuccaLeafMat,
          ix + Math.cos(a) * 0.55,
          0.95,
          iz + Math.sin(a) * 0.55,
          Math.sin(a) * tilt,
          a,
          -Math.cos(a) * tilt,
        );
      }
      // Tall slim timber/steel pole beside the yucca clump (visible in Street View!)
      pBatch.addCyl(mats.wroughtIron, 0.06, 0.09, 6.2, ix + 1.2, 0.2, iz - 0.6, 8);
      circles.push({ x: ix, z: iz, r: 1.5 });

      // Crisp white painted chevron hatching ("zebrature di canalizzazione") on the SW approach tip
      for (let k = 0; k < 5; k++) {
        const cx = 1043.8 - k * 1.45;
        const cz = -509.2 - k * 1.15;
        pBatch.addBox(paintWhiteMat, 3.4 + k * 0.45, 0.022, 0.42, cx, 0.082, cz, false, 0.95);
      }
    }

    // 6. Fontana del Ratto di Proserpina (Giulio Moschetti, 1904) & Unified SW Giardino di Proserpina
    const proX = PROSERPINA_FOUNTAIN_CENTER.x;
    const proZ = PROSERPINA_FOUNTAIN_CENTER.z;
    proserpinaHandle = buildFontanaAndGiardinoProserpina(pGroup, circles);

    // 7. Chiosco International (NW Head of NE Car Park — matching aerial photo!)
    {
      const chX = CHIOSCO_STAZIONE_CENTER.x;
      const chZ = CHIOSCO_STAZIONE_CENTER.z;
      pBatch.addCyl(mats.twoToneSquare, 4.4, 4.6, 0.18, chX, 0.0, chZ, 12);
      pBatch.addCyl(mats.lavaAshlar, 2.55, 2.75, 1.0, chX, 0.18, chZ, 8);
      pBatch.addCyl(mats.architecturalGlass, 2.35, 2.35, 1.9, chX, 1.18, chZ, 8);
      pBatch.addCyl(mats.wroughtIron, 3.05, 2.55, 0.46, chX, 3.05, chZ, 8);
      pBatch.add(new THREE.ConeGeometry(2.95, 1.55, 8), mats.copperPatina, chX, 4.25, chZ);
      pBatch.addBox(chioscoSignMat, 4.4, 0.85, 0.2, chX, 3.45, chZ + 2.55, false, -0.35);
      // Companion kiosk shade tree & outdoor tables
      if (stNatureCol) {
        stNatureCol.addTreeByHeight('broadleaf', chX - 4.4, 0.12, chZ + 2.2, 7.2, 0.5, chX + chZ);
      } else {
        pBatch.addCyl(mats.palmBark, 0.2, 0.3, 3.8, chX - 4.4, 0.12, chZ + 2.2, 8, true);
        const tCrown = new THREE.DodecahedronGeometry(2.5, 1);
        tCrown.scale(1.2, 0.72, 1.2);
        pBatch.add(tCrown, mats.foliageGreen, chX - 4.4, 4.6, chZ + 2.2, 0, 0.5, 0, true);
      }
      for (const [ox, oz] of [[3.2, 2.4], [1.4, 3.6]]) {
        pBatch.addCyl(mats.wroughtIron, 0.05, 0.1, 0.76, chX + ox, 0.18, chZ + oz, 8);
        pBatch.addCyl(mats.warmMarble, 0.44, 0.44, 0.05, chX + ox, 0.94, chZ + oz, 10);
      }
      circles.push({ x: chX, z: chZ, r: 3.1 });
      circles.push({ x: chX - 4.4, z: chZ + 2.2, r: 0.45 });
    }

    // 8. Metro Catania Giovanni XXIII (North Landscaped Plaza + Undulating Wave Canopy)
    pBatch.add(makeExtrudedFootprintGeo(METRO_GIOVANNI_XXIII_POLYGON, 0.22), mats.twoToneSquare, 0, -0.04, 0);
    const metGroup = new THREE.Group();
    metGroup.name = 'metro-giovanni-xxiii';
    metGroup.position.set(METRO_GIOVANNI_XXIII_CENTER.x, 0.16, METRO_GIOVANNI_XXIII_CENTER.z);
    metGroup.rotation.y = METRO_GIOVANNI_XXIII_CENTER.yaw;
    pGroup.add(metGroup);

    const mBatch = new StaticMeshBatcher();
    // Recessed stairwell stone parapet & dark stairwell opening
    mBatch.addBox(mats.syracuseLimestone, 18.5, 0.92, 6.2, 0, 0, 0);
    mBatch.addBox(mats.darkBasalt, 16.5, 0.62, 4.6, 0, 0.36, 0);
    // Undulating sinusoidal white-steel & glass wave canopy (11 sculptural rib bays)
    const waveRibs = 11;
    for (let i = 0; i < waveRibs; i++) {
      const t = i / (waveRibs - 1);
      const rx = -10.0 + t * 20.0;
      const waveH = 4.6 + Math.sin(t * Math.PI * 2.0) * 1.25;
      if (i % 2 === 0) {
        mBatch.addCyl(mats.whiteSteel, 0.15, 0.2, waveH, rx, 0, -3.1, 8);
        mBatch.addCyl(mats.whiteSteel, 0.15, 0.2, waveH, rx, 0, 3.1, 8);
      }
      mBatch.addBox(mats.whiteSteel, 0.34, 0.38, 7.2, rx, waveH, 0, true);
      if (i < waveRibs - 1) {
        const nextT = (i + 1) / (waveRibs - 1);
        const nextH = 4.6 + Math.sin(nextT * Math.PI * 2.0) * 1.25;
        const midH = (waveH + nextH) * 0.5;
        const pitch = Math.atan2(nextH - waveH, 20.0 / (waveRibs - 1));
        const panel = new THREE.BoxGeometry(2.15, 0.14, 6.8);
        mBatch.add(panel, mats.architecturalGlass, rx + 1.0, midH + 0.14, 0, 0, 0, pitch);
      }
    }
    // Red & white "M GIOVANNI XXIII" Metro Totem Sign
    mBatch.addBox(mats.wroughtIron, 0.38, 5.2, 0.38, 11.4, 0, -2.5);
    mBatch.addBox(metroGiovSignMat, 3.4, 1.3, 0.32, 11.4, 3.85, -2.5);
    mBatch.flush(metGroup, isSoftwareGl, 'metro-giovanni-xxiii-canopy');
    circles.push({ x: METRO_GIOVANNI_XXIII_CENTER.x, z: METRO_GIOVANNI_XXIII_CENTER.z, r: 7.2 });

    pBatch.flush(pGroup, isSoftwareGl, 'piazza-giovanni-xxiii-static');

    // Palms & historic lamps around Piazza Papa Giovanni XXIII, Giardino di Proserpina & Metro
    addInstancedPalms(
      pGroup,
      [
        [rcX - 9, 0.28, rcZ - 21.5, 1.15],
        [rcX + 3, 0.28, rcZ - 23.0, 1.2],
        [rcX + 12, 0.28, rcZ - 16.5, 1.1],
        [rcX - 7, 0.28, rcZ + 22.0, 1.12],
        [rcX + 14, 0.28, rcZ + 14.0, 1.08],
        [1055.0, 0.16, -639.0, 1.08],
        [1108.0, 0.16, -636.0, 1.05],
      ],
      mats.palmBark,
      mats.foliageGreen,
      'piazza-giovanni-xxiii',
    );
    addInstancedPlazaLamps(
      pGroup,
      [
        [proX - 10.5, 0.22, proZ - 5.5],
        [proX + 10.5, 0.22, proZ - 6.0],
        [proX - 8.5, 0.22, proZ + 8.5],
        [proX + 9.5, 0.22, proZ + 7.5],
        [rcX - 20.0, 0.22, rcZ + 1.0],
        [rcX + 20.0, 0.22, rcZ + 1.0],
        [1070.0, 0.16, -622.0],
        [1102.0, 0.16, -624.0],
      ],
      mats.wroughtIron,
      mats.lampGlow,
      'piazza-giovanni-xxiii',
    );
  }

  // =========================================================================
  // PART C: LE CIMINIERE (TRUE 1:1 ~255 m × 175 m INDUSTRIAL ARCHAEOLOGY COMPLEX)
  // =========================================================================
  {
    const cGroup = new THREE.Group();
    cGroup.name = 'monument-le-ciminiere-1to1';
    root.add(cGroup);

    const cBatch = new StaticMeshBatcher();
    const cY = 0.16;

    // 1. Continuous Basolato Pedestrian Courtyard Apron matching true 1:1 LE_CIMINIERE_POLYGON
    cBatch.add(makeExtrudedFootprintGeo(LE_CIMINIERE_POLYGON, 0.22), mats.basolatoPaving, 0, -0.06, 0);

    // 2. Extrude all 12 real OSM buildings inside Le Ciminiere with authentic architecture
    for (const hall of CIMINIERE_HALLS) {
      const wallMat =
        hall.wallMaterial === 'brick'
          ? mats.redKilnBrick
          : hall.wallMaterial === 'modern_cream'
            ? modernF1Mat
            : hall.wallMaterial === 'sbarco_dark'
              ? sbarcoWallMat
              : hall.wallMaterial === 'foyer_dark'
                ? mats.darkBasalt
                : mats.lavaAshlar;

      // Ground volcanic plinth + main extruded masonry volume + Syracuse limestone cornice band
      cBatch.add(makeExtrudedFootprintGeo(hall.polygon, 0.85), mats.darkBasalt, 0, cY, 0);
      cBatch.add(makeExtrudedFootprintGeo(hall.polygon, hall.wallHeight), wallMat, 0, cY + 0.8, 0);
      cBatch.add(makeExtrudedFootprintGeo(hall.polygon, 0.45), mats.syracuseLimestone, 0, cY + hall.wallHeight + 0.5, 0);

      const b = polyBounds(hall.polygon);
      const spanX = b.maxX - b.minX;
      const spanZ = b.maxZ - b.minZ;

      // Roof treatment tailored to each building's real aerial architecture
      if (hall.roofStyle === 'terracotta_gable' || hall.roofStyle === 'zo_solar_gable') {
        const ang = hall.ridgeAngle ?? 0.5;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        // Estimate oriented length & width from polygon projection
        let minU = Infinity,
          maxU = -Infinity,
          minV = Infinity,
          maxV = -Infinity;
        for (const [px, pz] of hall.polygon) {
          const dx = px - b.cx;
          const dz = pz - b.cz;
          const u = dx * cosA - dz * sinA;
          const v = dx * sinA + dz * cosA;
          if (u < minU) minU = u;
          if (u > maxU) maxU = u;
          if (v < minV) minV = v;
          if (v > maxV) maxV = v;
        }
        const lenU = Math.max(10, (maxU - minU) * 0.94);
        const widV = Math.max(8, (maxV - minV) * 0.92);
        const ridgeH = Math.min(4.6, widV * 0.19);
        const roofBaseY = cY + hall.wallHeight + 0.92;

        // Crisp double-pitched Sicilian terracotta coppi roof prism
        const gableShape = new THREE.Shape();
        gableShape.moveTo(-widV * 0.5, 0);
        gableShape.lineTo(widV * 0.5, 0);
        gableShape.lineTo(0, ridgeH);
        gableShape.closePath();
        const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: lenU, bevelEnabled: false });
        gableGeo.translate(0, 0, -lenU * 0.5);
        gableGeo.rotateY(Math.PI / 2 - ang);
        cBatch.add(gableGeo, mats.terracottaRoof, b.cx, roofBaseY, b.cz);

        // Photovoltaic dark-blue solar arrays on Zō Centro Culture Contemporanee roof (matching aerial image!)
        if (hall.roofStyle === 'zo_solar_gable') {
          const slopeAngle = Math.atan2(ridgeH, widV * 0.5);
          for (const uOff of [-14.0, -4.5, 5.0, 14.5]) {
            const sx = b.cx + uOff * cosA + widV * 0.24 * sinA;
            const sz = b.cz - uOff * sinA + widV * 0.24 * cosA;
            const panelGeo = new THREE.BoxGeometry(7.8, 0.16, widV * 0.36);
            cBatch.add(panelGeo, solarPanelMat, sx, roofBaseY + ridgeH * 0.52, sz, slopeAngle, ang, 0);
          }
        }
      } else if (hall.roofStyle === 'flat_modern') {
        // Padiglione Fieristico F1: rooftop mechanical penthouse & horizontal facade louvers
        cBatch.add(makeExtrudedFootprintGeo(hall.polygon, 0.75), mats.whiteSteel, 0, cY + hall.wallHeight + 0.95, 0);
        cBatch.addBox(mats.wroughtIron, spanX * 0.42, 2.4, spanZ * 0.34, b.cx, cY + hall.wallHeight + 1.65, b.cz);
      } else if (hall.roofStyle === 'foyer_flat') {
        // Auditorium Foyer: glazed clerestory skylight band
        cBatch.addBox(mats.architecturalGlass, 22.0, 1.8, 16.0, b.cx - 8.0, cY + hall.wallHeight + 0.9, b.cz);
      }

      // Facade industrial arched/tall windows & white limestone trim bays along every major wall edge
      for (let e = 0; e < hall.polygon.length; e++) {
        const p0 = hall.polygon[e];
        const p1 = hall.polygon[(e + 1) % hall.polygon.length];
        const edx = p1[0] - p0[0];
        const edz = p1[1] - p0[1];
        const elen = Math.hypot(edx, edz);
        if (elen < 10.5) continue;
        const eyaw = Math.atan2(-edz, edx);
        const nx = edz / elen;
        const nz = -edx / elen;
        const bays = Math.max(2, Math.floor(elen / 6.2));
        for (let bi = 1; bi < bays; bi++) {
          const frac = bi / bays;
          const wx = p0[0] + edx * frac + nx * 0.18;
          const wz = p0[1] + edz * frac + nz * 0.18;
          if (hall.wallMaterial === 'modern_cream') {
            // Contemporary curtain-wall glass bands on Padiglione F1
            cBatch.addBox(mats.architecturalGlass, 4.2, 3.2, 0.28, wx, cY + 2.8, wz, false, eyaw);
            cBatch.addBox(mats.architecturalGlass, 4.2, 3.2, 0.28, wx, cY + 8.4, wz, false, eyaw);
            cBatch.addBox(mats.whiteSteel, 4.6, 0.32, 0.42, wx, cY + 6.4, wz, false, eyaw);
          } else {
            // Tall historic sulfur-refinery industrial windows with brick/limestone lintels & sills
            cBatch.addBox(mats.warmWindowGlow, 2.2, 4.6, 0.28, wx, cY + 3.0, wz, false, eyaw);
            cBatch.addBox(
              hall.wallMaterial === 'sbarco_dark' ? mats.syracuseLimestone : mats.redKilnBrick,
              2.8,
              0.46,
              0.38,
              wx,
              cY + 7.65,
              wz,
              false,
              eyaw,
            );
            cBatch.addBox(mats.syracuseLimestone, 2.75, 0.28, 0.42, wx, cY + 2.75, wz, false, eyaw);
          }
        }
      }

      // Conservative AABB collider for each Ciminiere building
      colliders.push({
        minX: b.minX + 2.0,
        maxX: b.maxX - 2.0,
        minZ: b.minZ + 2.0,
        maxZ: b.maxZ - 2.0,
      });
    }

    // 3. Iconic Curved Dark Obsidian / Anthracite Shell Dome — Teatro / Auditorium Le Ciminiere (45 m!)
    {
      const d = TEATRO_CIMINIERE_DOME;
      // Circular stone drum & panoramic glazed foyer band beneath the dark curved dome
      cBatch.addCyl(mats.darkBasalt, d.rx * 0.96, d.rx * 1.0, d.baseY, d.cx, cY, d.cz, 28, true);
      cBatch.addCyl(mats.architecturalGlass, d.rx * 0.97, d.rx * 0.97, 2.8, d.cx, cY + 1.8, d.cz, 28);
      cBatch.addCyl(mats.whiteSteel, d.rx * 1.01, d.rx * 1.01, 0.55, d.cx, cY + d.baseY, d.cz, 28);

      // Sculpted elliptical dark metallic shell hemisphere dome (matching aerial photos!)
      const domeGeo = new THREE.SphereGeometry(1.0, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
      domeGeo.scale(d.rx, d.domeHeight, d.rz);
      cBatch.add(domeGeo, domeObsidianMat, d.cx, cY + d.baseY + 0.1, d.cz, 0, d.yaw, 0, true);

      // Radial metallic standing-seam structural ribs arcing across the black dome
      for (let i = 0; i < 12; i++) {
        const a = d.yaw + (i / 12) * Math.PI;
        const ribGeo = new THREE.TorusGeometry(d.rx * 0.995, 0.24, 6, 28, Math.PI);
        ribGeo.scale(1.0, d.domeHeight / d.rx, 1.0);
        cBatch.add(ribGeo, domeRibMat, d.cx, cY + d.baseY + 0.15, d.cz, 0, a, 0);
      }

      // Crowning acoustic lantern ring on top of the Teatro dome
      cBatch.addCyl(domeRibMat, 3.8, 4.4, 0.9, d.cx, cY + d.baseY + d.domeHeight - 0.3, d.cz, 16);
      circles.push({ x: d.cx, z: d.cz, r: d.rx });
    }

    // 4. Stepped Open-Air Amphitheater / Arena Grandstand (OSM way 1490523290)
    {
      const ar = CIMINIERE_ARENA_CENTER;
      for (let tier = 0; tier < 5; tier++) {
        const rad = 5.2 + tier * 1.45;
        const stepGeo = new THREE.CylinderGeometry(rad, rad, 0.55, 16, 1, false, -Math.PI * 0.45, Math.PI * 0.9);
        cBatch.add(stepGeo, mats.syracuseLimestone, ar.x, cY + tier * 0.52, ar.z, 0, ar.yaw, 0);
      }
      cBatch.addCyl(mats.darkBasalt, 4.4, 4.6, 0.36, ar.x, cY, ar.z, 18);
    }

    // 5. Elevated Steel-and-Glass Skybridge Connecting Central Refinery Halls (OSM way 1469809452)
    cBatch.addBox(mats.wroughtIron, 16.5, 0.55, 4.2, 1359.6, cY + 5.2, -839.0, false, 0.38);
    cBatch.addBox(mats.architecturalGlass, 15.8, 2.8, 3.6, 1359.6, cY + 5.75, -839.0, false, 0.38);
    cBatch.addBox(mats.wroughtIron, 16.5, 0.36, 4.2, 1359.6, cY + 8.55, -839.0, false, 0.38);

    // 6. Architectural Entrance Portals & Readable Signage (Le Ciminiere, Museo dello Sbarco, Zō)
    // Main Viale Africa "LE CIMINIERE" contemporary steel-and-glass entrance canopy
    cBatch.addBox(mats.whiteSteel, 15.0, 0.48, 8.2, 1280.0, cY + 4.8, -782.0, true, 0.64);
    cBatch.addBox(mats.architecturalGlass, 13.8, 0.16, 7.0, 1280.0, cY + 5.28, -782.0, false, 0.64);
    cBatch.addBox(ciminiereSignMat, 9.6, 1.8, 0.34, 1277.0, cY + 5.65, -784.2, false, 0.64);
    cBatch.addCyl(mats.whiteSteel, 0.22, 0.26, 4.8, 1275.5, cY, -780.5, 8);
    cBatch.addCyl(mats.whiteSteel, 0.22, 0.26, 4.8, 1284.5, cY, -783.5, 8);

    // Museo dello Sbarco 1943 signage plaque facing central courtyard
    cBatch.addBox(mats.wroughtIron, 0.3, 4.8, 0.3, 1363.5, cY, -736.5);
    cBatch.addBox(sbarcoSignMat, 6.2, 1.55, 0.28, 1363.5, cY + 3.8, -736.5, false, 0.68);

    // Zō Centro Culture Contemporanee entrance canopy & sign facing Viale Africa
    cBatch.addBox(mats.darkBasalt, 10.5, 0.36, 5.2, 1364.5, cY + 4.2, -882.0, false, 0.285);
    cBatch.addBox(zoSignMat, 5.8, 1.45, 0.28, 1363.2, cY + 5.1, -882.4, false, 0.285);

    // 7. 7 Monumental Tapered Brick & Lava-Stone Historic Smokestacks ("Le Ciminiere")
    for (const ch of CIMINIERE_CHIMNEYS) {
      const bw = ch.baseWidth;
      const bh = ch.baseHeight;
      // Square volcanic lava-stone kiln base + limestone belt course
      cBatch.addBox(mats.lavaAshlar, bw, bh, bw, ch.x, cY, ch.z, true, ch.flueYaw);
      cBatch.addBox(mats.syracuseLimestone, bw + 0.45, 0.48, bw + 0.45, ch.x, cY + bh - 0.1, ch.z, false, ch.flueYaw);
      // Recessed dark arched furnace flue opening on base
      const fx = ch.x + Math.sin(ch.flueYaw) * (bw * 0.5 + 0.08);
      const fz = ch.z + Math.cos(ch.flueYaw) * (bw * 0.5 + 0.08);
      cBatch.addBox(mats.darkBasalt, 1.5, 2.6, 0.22, fx, cY, fz, false, ch.flueYaw);
      cBatch.addBox(mats.syracuseLimestone, 2.0, 0.32, 0.3, fx, cY + 2.6, fz, false, ch.flueYaw);

      // Tall slender tapered kiln-brick shaft (31 to 39.5 m!)
      const rBot = bw * 0.42;
      const rTop = 0.88;
      cBatch.addCyl(mats.redKilnBrick, rTop, rBot, ch.height, ch.x, cY + bh + 0.35, ch.z, 16, true);
      // Wrought-iron structural reinforcement bands along shaft
      for (const frac of [0.22, 0.44, 0.66, 0.84]) {
        const r = rBot + (rTop - rBot) * frac + 0.06;
        cBatch.addCyl(mats.wroughtIron, r, r, 0.34, ch.x, cY + bh + 0.35 + ch.height * frac, ch.z, 16);
      }
      // Flared corbeled brick collar + white limestone crown + dark basalt chimney lip
      const topY = cY + bh + 0.35 + ch.height;
      cBatch.addCyl(mats.redKilnBrick, 1.18, 0.94, 0.65, ch.x, topY - 0.55, ch.z, 16);
      cBatch.addCyl(mats.syracuseLimestone, 1.38, 1.08, 1.15, ch.x, topY, ch.z, 16);
      cBatch.addCyl(mats.darkBasalt, 1.2, 1.28, 0.58, ch.x, topY + 1.15, ch.z, 16);

      circles.push({ x: ch.x, z: ch.z, r: bw * 0.62 });
    }

    // 8. Blooming Purple Jacaranda Tree right in front of Zō Centro Culture Contemporanee (as in aerial image!)
    {
      const [jx, jz] = ZO_CULTURE_CENTER.jacarandaPos;
      const natureCollector = getActiveCityNatureCollector();
      if (natureCollector) {
        natureCollector.addTreeByHeight('broadleaf', jx, cY, jz, 8.6, 0.9, 91, 0xb88cf2);
        natureCollector.add({ key: 'flower_petal', x: jx + 1.2, y: cY + 0.02, z: jz - 0.9, yaw: 0.5, scale: 1.25, tintHex: 0xc292ff });
        natureCollector.add({ key: 'flower_petal', x: jx - 1.1, y: cY + 0.02, z: jz + 1.1, yaw: 2.3, scale: 1.15, tintHex: 0xb686f5 });
      } else {
        cBatch.addCyl(mats.palmBark, 0.28, 0.44, 4.2, jx, cY, jz, 10, true);
        const puffs: [number, number, number, number, boolean][] = [
          [0, 5.8, 0, 3.5, false],
          [-2.2, 5.1, 1.4, 2.5, true],
          [2.3, 5.3, -1.2, 2.6, false],
          [0.4, 6.9, 1.1, 2.3, true],
          [-1.4, 6.2, -1.8, 2.2, true],
        ];
        for (const [ox, oy, oz, rad, light] of puffs) {
          const bGeo = new THREE.IcosahedronGeometry(rad, 1);
          bGeo.scale(1.15, 0.72, 1.15);
          cBatch.add(bGeo, light ? jacarandaLightMat : jacarandaBloomMat, jx + ox, cY + oy, jz + oz, 0, ox, 0, true);
        }
      }
      circles.push({ x: jx, z: jz, r: 0.7 });
    }

    cBatch.flush(cGroup, isSoftwareGl, 'le-ciminiere-1to1');

    // Instanced Mediterranean palms & architectural courtyard lamps across the full 255 m Le Ciminiere complex
    addInstancedPalms(
      cGroup,
      [
        [1262.0, cY, -764.0, 1.1],
        [1288.0, cY, -792.0, 1.08],
        [1318.0, cY, -826.0, 1.12],
        [1342.0, cY, -860.0, 1.06],
        [1386.0, cY, -784.0, 1.14],
        [1346.0, cY, -714.0, 1.05],
        [1418.0, cY, -866.0, 1.08],
      ],
      mats.palmBark,
      mats.foliageGreen,
      'ciminiere-1to1',
    );
    addInstancedPlazaLamps(
      cGroup,
      [
        [1276.0, cY, -768.0],
        [1298.0, cY, -788.0],
        [1326.0, cY, -808.0],
        [1352.0, cY, -842.0],
        [1366.0, cY, -868.0],
        [1384.0, cY, -796.0],
        [1368.0, cY, -748.0],
        [1410.0, cY, -812.0],
      ],
      mats.wroughtIron,
      mats.lampGlow,
      'ciminiere-1to1',
    );
  }

  const update = (_dt: number, elapsed: number) => {
    if (proserpinaHandle) {
      proserpinaHandle.update(elapsed);
    }
  };

  return { group: root, update };
}