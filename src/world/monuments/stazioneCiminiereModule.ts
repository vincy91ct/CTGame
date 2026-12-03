import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import {
  addInstancedPalms,
  addInstancedPlazaLamps,
  StaticMeshBatcher,
  type MonumentMaterialPalette,
} from './monumentsMaterials';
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
  STAZIONE_CANOPY_SPINES,
  STAZIONE_TERMINAL_SPEC,
  TEATRO_CIMINIERE_DOME,
  ZO_CULTURE_CENTER,
  type Pt2D,
} from './vialeAfricaLayout';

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

  let proserpinaWater: THREE.Mesh | null = null;
  const jetMeshes: THREE.Mesh[] = [];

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

    // Ground stone forecourt apron directly fronting the neoclassical facade (NW side, -Z local)
    tBatch.addBox(mats.twoToneSquare, L + 16.0, 0.22, 16.0, 0, -0.02, -D * 0.5 - 6.8);

    // Rusticated volcanic lava-ashlar plinth + grand limestone entrance steps
    tBatch.addBox(mats.lavaAshlar, L + 1.2, 2.0, D + 1.0, 0, baseY, 0);
    tBatch.addBox(mats.warmMarble, 34.0, 0.34, 4.2, 0, baseY, -D * 0.5 - 2.3);

    // Main neoclassical ochre-yellow lateral wings (2 floors + roof cornice)
    tBatch.addBox(mats.stationOchre, L, 10.6, D, 0, baseY + 2.0, 0, true);
    tBatch.addBox(mats.syracuseLimestone, L + 0.8, 0.55, D + 0.8, 0, baseY + 7.1, 0);
    tBatch.addBox(mats.syracuseLimestone, L + 1.2, 0.85, D + 1.2, 0, baseY + 12.5, 0);

    // End corner pavilions (SW & NE slightly projecting neoclassical towers)
    for (const sx of [-L * 0.5 + 9.5, L * 0.5 - 9.5]) {
      tBatch.addBox(mats.stationOchre, 18.5, 12.0, D + 1.4, sx, baseY + 2.0, 0, true);
      tBatch.addBox(mats.syracuseLimestone, 19.4, 0.8, D + 2.1, sx, baseY + 13.9, 0);
      tBatch.addBox(mats.terracottaRoof, 18.6, 1.8, D + 1.2, sx, baseY + 14.7, 0);
    }

    // Terracotta hipped roof along the wings
    tBatch.addBox(mats.terracottaRoof, L - 34.0, 1.9, D - 0.6, 0, baseY + 13.3, 0);

    // Monumental Central Pavilion with triangular classical pediment & station clock
    tBatch.addBox(mats.stationOchre, 29.0, 14.4, D + 2.4, 0, baseY + 2.0, 0, true);
    tBatch.addBox(mats.syracuseLimestone, 30.4, 1.0, D + 3.2, 0, baseY + 16.3, 0);

    const pedShape = new THREE.Shape();
    pedShape.moveTo(-13.2, 0);
    pedShape.lineTo(13.2, 0);
    pedShape.lineTo(0, 4.2);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 2.6, bevelEnabled: false });
    tBatch.add(pedGeo, mats.syracuseLimestone, 0, baseY + 17.2, -D * 0.5 - 1.5);

    // Readable "CATANIA CENTRALE" fascia + station clock on NW facade
    tBatch.addBox(mats.stazioneClockFascia, 21.0, 1.85, 0.34, 0, baseY + 13.5, -D * 0.5 - 1.35);
    const clkGeo = new THREE.CylinderGeometry(1.38, 1.38, 0.28, 20);
    tBatch.add(clkGeo, mats.portaGaribaldiClock, 0, baseY + 19.1, -D * 0.5 - 1.62, Math.PI / 2, 0, 0);

    // 21 bays of neoclassical arched ground portals + upper pedimented windows on BOTH facades
    for (let bx = -50; bx <= 50; bx += 5.0) {
      for (const side of [-1, 1]) {
        const fz = side * (D * 0.5 + (Math.abs(bx) <= 13 ? 1.25 : 0.12));
        // Ground-floor tall portal
        tBatch.addBox(mats.warmWindowGlow, 2.35, 4.4, 0.34, bx, baseY + 2.0, fz);
        tBatch.addBox(mats.syracuseLimestone, 2.95, 0.42, 0.48, bx, baseY + 6.45, fz);
        // Upper-floor pedimented window
        tBatch.addBox(mats.warmWindowGlow, 2.05, 3.3, 0.34, bx, baseY + 8.1, fz);
        tBatch.addBox(mats.syracuseLimestone, 2.75, 0.38, 0.48, bx, baseY + 11.45, fz);
      }
    }

    // Colonnaded wrought-iron & glass entrance portico awning facing Piazza Papa Giovanni XXIII
    tBatch.addBox(mats.wroughtIron, 30.0, 0.46, 5.4, 0, baseY + 6.7, -D * 0.5 - 3.9);
    tBatch.addBox(mats.architecturalGlass, 28.8, 0.16, 4.6, 0, baseY + 7.12, -D * 0.5 - 3.9);
    for (let cx = -13.0; cx <= 13.1; cx += 5.2) {
      tBatch.addCyl(mats.wroughtIron, 0.2, 0.24, 6.7, cx, baseY, -D * 0.5 - 6.1, 10);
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
  // PART B: PIAZZA PAPA GIOVANNI XXIII, PROSERPINA FOUNTAIN, METRO & CHIOSCO
  // =========================================================================
  {
    const pGroup = new THREE.Group();
    pGroup.name = 'piazza-giovanni-xxiii-1to1';
    root.add(pGroup);

    const pBatch = new StaticMeshBatcher();
    const rcX = PIAZZA_GIOVANNI_XXIII_CENTER.x;
    const rcZ = PIAZZA_GIOVANNI_XXIII_CENTER.z;

    // Central Roundabout Island (leaves outer circular ring 100% open & drivable!)
    pBatch.addCyl(mats.lavaAshlar, 22.8, 23.2, 0.24, rcX, 0.0, rcZ, 32);
    pBatch.addCyl(mats.twoToneSquare, 22.1, 22.1, 0.06, rcX, 0.2, rcZ, 32);
    // North & South green crescent gardens inside the roundabout (matching OSM 48772674 & 48772677)
    pBatch.addBox(grassMat, 30.0, 0.22, 8.2, rcX, 0.16, rcZ - 14.5);
    pBatch.addBox(grassMat, 30.0, 0.22, 8.2, rcX, 0.16, rcZ + 14.5);
    pBatch.addBox(mats.syracuseLimestone, 30.8, 0.3, 0.45, rcX, 0.16, rcZ - 10.3);
    pBatch.addBox(mats.syracuseLimestone, 30.8, 0.3, 0.45, rcX, 0.16, rcZ + 10.3);
    // AMTS modern glass bus transit shelter inside the central bus island (zero clutter cars!)
    pBatch.addBox(mats.wroughtIron, 16.0, 0.24, 3.2, rcX, 3.45, rcZ);
    pBatch.addBox(mats.architecturalGlass, 15.4, 0.12, 2.8, rcX, 3.64, rcZ);
    for (const bx of [-6.8, 0, 6.8]) {
      pBatch.addCyl(mats.wroughtIron, 0.12, 0.14, 3.4, rcX + bx, 0.18, rcZ + 1.1, 8);
    }

    // --- Fontana del Ratto di Proserpina (Giulio Moschetti, 1904) on station forecourt axis ---
    const proX = PROSERPINA_FOUNTAIN_CENTER.x;
    const proZ = PROSERPINA_FOUNTAIN_CENTER.z;
    const fY = 0.16;
    pBatch.addCyl(mats.lavaAshlar, 8.0, 8.4, 0.36, proX, fY, proZ, 28);
    pBatch.addCyl(mats.syracuseLimestone, 7.2, 7.5, 0.72, proX, fY + 0.34, proZ, 28);
    const rimGeo = new THREE.TorusGeometry(7.02, 0.3, 12, 32);
    rimGeo.rotateX(Math.PI / 2);
    pBatch.add(rimGeo, mats.warmMarble, proX, fY + 1.18, proZ);
    // Dramatic volcanic basalt rockwork cliff pinnacle
    const rockBase = new THREE.DodecahedronGeometry(2.85, 1);
    rockBase.scale(1.12, 0.94, 1.12);
    pBatch.add(rockBase, mats.lavaFlow1669, proX, fY + 2.0, proZ);
    const rockMid = new THREE.DodecahedronGeometry(1.82, 1);
    rockMid.scale(1.0, 1.18, 1.0);
    pBatch.add(rockMid, mats.lavaFlow1669, proX, fY + 3.65, proZ);
    // 4 Rearing Cavalli Marini (Sea Horses) bursting radially from the lava cliff
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const hx = proX + Math.cos(a) * 3.15;
      const hz = proZ + Math.sin(a) * 3.15;
      pBatch.addBox(mats.warmMarble, 0.76, 1.75, 1.65, hx, fY + 1.2, hz, false, -a);
      pBatch.addCyl(
        mats.warmMarble,
        0.3,
        0.4,
        1.35,
        hx + Math.cos(a) * 0.48,
        fY + 2.48,
        hz + Math.sin(a) * 0.48,
        10,
      );
    }
    // Crowning Sculptural Group of Pluto & Proserpina
    pBatch.addCyl(mats.warmMarble, 0.58, 0.76, 2.45, proX - 0.28, fY + 4.55, proZ, 12);
    pBatch.addCyl(mats.warmMarble, 0.44, 0.55, 2.15, proX + 0.36, fY + 5.1, proZ + 0.14, 12);
    circles.push({ x: proX, z: proZ, r: 7.8 });

    // --- Chiosco della Stazione (OSM way 57708193) ---
    const chX = CHIOSCO_STAZIONE_CENTER.x;
    const chZ = CHIOSCO_STAZIONE_CENTER.z;
    pBatch.addCyl(mats.lavaAshlar, 2.45, 2.65, 0.95, chX, 0.16, chZ, 8);
    pBatch.addCyl(mats.architecturalGlass, 2.25, 2.25, 1.85, chX, 1.1, chZ, 8);
    pBatch.addCyl(mats.wroughtIron, 2.85, 2.45, 0.42, chX, 2.95, chZ, 8);
    pBatch.add(new THREE.ConeGeometry(2.75, 1.45, 8), mats.copperPatina, chX, 4.08, chZ);
    circles.push({ x: chX, z: chZ, r: 2.7 });

    // --- Metro Catania Giovanni XXIII (North Landscaped Plaza + Undulating Wave Canopy) ---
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

    // Animated shimmering turquoise water disc & radial spray arcs in Fontana del Ratto di Proserpina
    const wGeo = new THREE.CylinderGeometry(6.78, 6.78, 0.12, 28);
    proserpinaWater = new THREE.Mesh(wGeo, mats.fountainWater);
    proserpinaWater.position.set(proX, fY + 1.12, proZ);
    proserpinaWater.name = 'proserpina-fountain-water';
    pGroup.add(proserpinaWater);

    const jetGeo = new THREE.ConeGeometry(0.32, 2.2, 8);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const jet = new THREE.Mesh(jetGeo, mats.fountainWater);
      jet.position.set(proX + Math.cos(a) * 3.8, fY + 2.0, proZ + Math.sin(a) * 3.8);
      jet.rotation.z = -Math.cos(a) * 0.32;
      jet.rotation.x = Math.sin(a) * 0.32;
      pGroup.add(jet);
      jetMeshes.push(jet);
    }

    // Palms & historic lamps around Piazza Papa Giovanni XXIII & Metro Giovanni XXIII
    addInstancedPalms(
      pGroup,
      [
        [rcX - 14, 0.28, rcZ - 14.5, 1.15],
        [rcX, 0.28, rcZ - 15.0, 1.2],
        [rcX + 14, 0.28, rcZ - 14.5, 1.12],
        [rcX - 13, 0.28, rcZ + 14.5, 1.1],
        [rcX + 13, 0.28, rcZ + 14.5, 1.16],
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
        [proX - 12, 0.16, proZ - 6],
        [proX + 12, 0.16, proZ - 6],
        [proX - 10, 0.16, proZ + 10],
        [proX + 12, 0.16, proZ + 10],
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
    if (proserpinaWater) {
      proserpinaWater.rotation.y = elapsed * 0.14;
      const mat = proserpinaWater.material as THREE.MeshStandardMaterial;
      mat.opacity = 0.84 + Math.sin(elapsed * 2.1) * 0.05;
    }
    for (let i = 0; i < jetMeshes.length; i++) {
      const s = 0.92 + Math.sin(elapsed * 4.2 + i * 1.57) * 0.1;
      jetMeshes[i].scale.set(1, s, 1);
    }
  };

  return { group: root, update };
}