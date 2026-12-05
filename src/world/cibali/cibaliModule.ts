import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AABB, CircleCollider } from '../City';
import {
  CIBALI_BOUNDS,
  CIBALI_BUILDINGS,
  CIBALI_LANDMARKS,
  CIBALI_POLYLINES,
} from './cibaliLayout';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

/**
 * Modular 3D builder for Quartiere Cibali (Catania), surrounding Stadio Angelo Massimino
 * and connecting it cleanly to Piazza Santa Maria di Gesù, Il Borgo (Piazza Cavour),
 * Viale Mario Rapisardi, Metro Cibali (FCE), Piazza Bonadies, and Circonvallazione Ovest.
 *
 * Batches all static geometry by material (~18 draw calls total) for smooth 60 FPS.
 */

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

function createCibaliRoadTexture(): THREE.CanvasTexture {
  return makeCanvasTex(256, 512, (ctx, w, h) => {
    // Etna basalt-aggregate asphalt
    ctx.fillStyle = '#333840';
    ctx.fillRect(0, 0, w, h);

    // Subtle aggregate grain
    for (let i = 0; i < 1600; i++) {
      const gx = (i * 53) % w;
      const gy = (i * 113 + Math.floor(i / 6) * 19) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(20,24,30,0.22)' : 'rgba(130,138,150,0.12)';
      ctx.fillRect(gx, gy, 2, 3);
    }

    // Subtle tire wear tracks
    ctx.fillStyle = 'rgba(22, 25, 30, 0.24)';
    ctx.fillRect(w * 0.22, 0, w * 0.14, h);
    ctx.fillRect(w * 0.64, 0, w * 0.14, h);

    // Solid white shoulder edge lines
    ctx.fillStyle = 'rgba(235, 238, 242, 0.72)';
    ctx.fillRect(8, 0, 5, h);
    ctx.fillRect(w - 13, 0, 5, h);

    // Crisp dashed white center divider line
    ctx.fillStyle = 'rgba(244, 246, 250, 0.85)';
    for (let y = 16; y < h; y += 64) {
      ctx.fillRect(w / 2 - 4, y, 8, 34);
    }
  });
}

function createFacadeTexture(baseHex: string, shutterHex: string): THREE.CanvasTexture {
  return makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);

      // Horizontal floor stringcourses
      ctx.fillStyle = 'rgba(255, 250, 240, 0.26)';
      const floors = 4;
      const fh = h / floors;
      for (let f = 0; f < floors; f++) {
        ctx.fillRect(0, f * fh, w, 4);
      }

      // Sicilian apartment windows with shutters & dark glass
      const cols = 4;
      const cw = w / cols;
      for (let f = 0; f < floors; f++) {
        for (let c = 0; c < cols; c++) {
          const wx = c * cw + 14;
          const wy = f * fh + 12;
          const ww = cw - 28;
          const wh = fh - 22;

          // Warm stone frame
          ctx.fillStyle = 'rgba(240, 234, 222, 0.65)';
          ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
          // Glass pane (some softly lit)
          const lit = ((f * 7 + c * 3) % 5) === 0;
          ctx.fillStyle = lit ? '#e9d39a' : '#253244';
          ctx.fillRect(wx, wy, ww, wh);
          // Flanking louvered shutters
          ctx.fillStyle = shutterHex;
          ctx.fillRect(wx - 7, wy, 6, wh);
          ctx.fillRect(wx + ww + 1, wy, 6, wh);
        }
      }
    },
    1,
    1,
  );
}

function createMetroCibaliSignTexture(): THREE.CanvasTexture {
  return makeCanvasTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#132036';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#cf272e';
    ctx.fillRect(14, 14, 100, 100);
    ctx.font = '900 72px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M', 64, 66);

    ctx.textAlign = 'left';
    ctx.font = '900 42px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#f8fbff';
    ctx.fillText('METRO CIBALI', 132, 52);
    ctx.font = '700 20px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('FCE · STADIO MASSIMINO', 134, 94);
  });
}

function createBusStopSignTexture(): THREE.CanvasTexture {
  return makeCanvasTex(256, 96, (ctx, w, h) => {
    ctx.fillStyle = '#144c8c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e5383b';
    ctx.fillRect(0, 0, w, 16);
    ctx.font = '900 28px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AMTS · CIBALI', w / 2, 46);
    ctx.font = '700 18px ui-monospace, monospace';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('442 · 733 · STADIO', w / 2, 76);
  });
}

function batchStaticGroup(root: THREE.Group): void {
  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const toRemove: THREE.Mesh[] = [];

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData.noBatch) return;
    if (Array.isArray(obj.material)) return;
    if (!obj.geometry) return;

    const geom = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    if (!geom.attributes.normal) geom.computeVertexNormals();
    if (!geom.attributes.uv) {
      const count = geom.attributes.position.count;
      geom.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const key of Object.keys(geom.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        geom.deleteAttribute(key);
      }
    }
    const relMat = invRoot.clone().multiply(obj.matrixWorld);
    geom.applyMatrix4(relMat);

    const list = buckets.get(obj.material) ?? [];
    list.push(geom);
    buckets.set(obj.material, list);
    toRemove.push(obj);
  });

  for (const m of toRemove) {
    m.parent?.remove(m);
    m.geometry.dispose();
  }

  for (const [mat, geos] of buckets.entries()) {
    if (geos.length === 0) continue;
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.receiveShadow = true;
    root.add(mesh);
  }
}

export function buildCibaliModule(
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'quartiere-cibali-module';

  const staticGroup = new THREE.Group();
  staticGroup.name = 'cibali-static-geometry';
  root.add(staticGroup);

  // Shared PBR Materials
  const roadTex = createCibaliRoadTexture();
  roadTex.wrapS = THREE.RepeatWrapping;
  roadTex.wrapT = THREE.RepeatWrapping;

  const baseTerrainMat = new THREE.MeshStandardMaterial({ color: 0x74726c, roughness: 0.94 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x9b978e, roughness: 0.88 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xb6b0a6, roughness: 0.84 });
  const junctionMat = new THREE.MeshStandardMaterial({ color: 0x333840, roughness: 0.92 });
  const crosswalkMat = new THREE.MeshStandardMaterial({ color: 0xe8edf3, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x9c5a44, roughness: 0.88 });
  const shopfrontMat = new THREE.MeshStandardMaterial({
    color: 0x263242,
    emissive: 0x3b2c1a,
    emissiveIntensity: 0.32,
    roughness: 0.45,
  });
  const balconyMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.82 });
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x2a313a, roughness: 0.55, metalness: 0.6 });
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffefc8,
    emissive: 0xffd27a,
    emissiveIntensity: 1.55,
    roughness: 0.25,
  });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.92 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2f6838, roughness: 0.88 });
  const plazaStoneMat = new THREE.MeshStandardMaterial({ color: 0xb4aea2, roughness: 0.84 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x264869,
    emissive: 0x1a3854,
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.5,
  });

  const metroSignTex = createMetroCibaliSignTexture();
  const metroSignMat = new THREE.MeshStandardMaterial({
    map: metroSignTex,
    emissive: 0xffffff,
    emissiveMap: metroSignTex,
    emissiveIntensity: 0.65,
    roughness: 0.35,
  });
  const busStopTex = createBusStopSignTexture();
  const busStopMat = new THREE.MeshStandardMaterial({
    map: busStopTex,
    emissive: 0xffffff,
    emissiveMap: busStopTex,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });

  // 5 authentic Sicilian Cibali plaster facade materials
  const facadeMats = [
    new THREE.MeshStandardMaterial({ map: createFacadeTexture('#d8b48a', '#355c44'), roughness: 0.84 }), // warm Sicilian ochre
    new THREE.MeshStandardMaterial({ map: createFacadeTexture('#cf8e6b', '#2c485e'), roughness: 0.84 }), // terracotta plaster
    new THREE.MeshStandardMaterial({ map: createFacadeTexture('#ded5c4', '#4a5d48'), roughness: 0.84 }), // travertine cream
    new THREE.MeshStandardMaterial({ map: createFacadeTexture('#c99d7a', '#593d32'), roughness: 0.84 }), // sand / umber
    new THREE.MeshStandardMaterial({ map: createFacadeTexture('#d4c2a8', '#2f4e45'), roughness: 0.84 }), // pale sandstone
  ];

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    rotY = 0,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rotY) m.rotation.y = rotY;
    staticGroup.add(m);
    return m;
  };

  // =========================================================================
  // 1. BASE URBAN GROUND APRON ACROSS QUARTIERE CIBALI
  // =========================================================================
  const groundW = CIBALI_BOUNDS.maxX - CIBALI_BOUNDS.minX + 16;
  const groundD = CIBALI_BOUNDS.maxZ - CIBALI_BOUNDS.minZ + 16;
  const groundCX = (CIBALI_BOUNDS.minX + CIBALI_BOUNDS.maxX) * 0.5;
  const groundCZ = (CIBALI_BOUNDS.minZ + CIBALI_BOUNDS.maxZ) * 0.5;
  addBox(groundW, 0.14, groundD, groundCX, 0.01, groundCZ, baseTerrainMat);

  // =========================================================================
  // 2. COMPLETE GOOGLE MAPS CIBALI ROAD NETWORK (ASPHALT + SIDEWALKS + CROSSWALKS)
  // =========================================================================
  const roadGeos: THREE.BufferGeometry[] = [];
  const junctionSeen = new Set<string>();

  for (const poly of CIBALI_POLYLINES) {
    const pts = poly.points;
    const roadW = poly.width;
    const swW = 2.6;

    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 1) continue;

      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      const yaw = Math.atan2(dx, dz); // local +Z along road segment

      // Textured asphalt road ribbon with proper UVs scaled by segment length
      const segGeo = new THREE.PlaneGeometry(roadW, len);
      segGeo.rotateX(-Math.PI / 2);
      const uv = segGeo.attributes.uv;
      const repV = Math.max(1, len / 18);
      for (let k = 0; k < uv.count; k++) {
        uv.setY(k, uv.getY(k) * repV);
      }
      segGeo.rotateY(yaw);
      segGeo.translate(mx, 0.068, mz);
      roadGeos.push(segGeo);

      // Left & Right raised lava-curb sidewalks flanking each segment
      const nx = Math.cos(yaw);
      const nz = -Math.sin(yaw);
      const swOffset = roadW * 0.5 + swW * 0.5;
      const swLen = Math.max(4, len - roadW * 0.55);
      for (const side of [-1, 1] as const) {
        addBox(
          swW,
          0.22,
          swLen,
          mx + nx * side * swOffset,
          0.11,
          mz + nz * side * swOffset,
          sidewalkMat,
          yaw,
        );
      }

      // Streetlamps spaced neatly along alternating sidewalks
      const lampStep = isSoftwareGl ? 38 : 28;
      const lampCount = Math.max(1, Math.floor(len / lampStep));
      for (let l = 1; l <= lampCount; l++) {
        const t = l / (lampCount + 1);
        const side = l % 2 === 0 ? 1 : -1;
        const lx = ax + dx * t + nx * side * (roadW * 0.5 + 1.5);
        const lz = az + dz * t + nz * side * (roadW * 0.5 + 1.5);
        addBox(0.18, 5.4, 0.18, lx, 2.8, lz, lampPoleMat);
        addBox(0.9, 0.14, 0.22, lx - nx * side * 0.45, 5.45, lz - nz * side * 0.45, lampPoleMat, yaw);
        addBox(0.45, 0.16, 0.24, lx - nx * side * 0.85, 5.36, lz - nz * side * 0.85, lampGlowMat, yaw);
      }

      // Zebra crosswalk stripes near major intersections (offset 6 m from ends)
      if (len > 36) {
        for (const endT of [7.5 / len, 1 - 7.5 / len]) {
          const cx = ax + dx * endT;
          const cz = az + dz * endT;
          for (let s = -2; s <= 2; s++) {
            const sx = cx + nx * s * (roadW * 0.16);
            const sz = cz + nz * s * (roadW * 0.16);
            addBox(0.65, 0.02, 2.4, sx, 0.082, sz, crosswalkMat, yaw);
          }
        }
      }
    }

    // Smooth circular asphalt intersection pads at every vertex so junctions never have triangular gaps!
    for (const [vx, vz] of pts) {
      const key = `${Math.round(vx)}_${Math.round(vz)}`;
      if (junctionSeen.has(key)) continue;
      junctionSeen.add(key);
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(roadW * 0.62, roadW * 0.62, 0.08, 16),
        junctionMat,
      );
      disc.position.set(vx, 0.029, vz);
      staticGroup.add(disc);
    }
  }

  // Merge all textured road ribbons into a single batched draw call
  if (roadGeos.length > 0) {
    const mergedRoads = mergeGeometries(roadGeos, false);
    for (const g of roadGeos) g.dispose();
    if (mergedRoads) {
      const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.90 });
      const roadMesh = new THREE.Mesh(mergedRoads, roadMat);
      roadMesh.receiveShadow = true;
      roadMesh.userData.noBatch = true;
      root.add(roadMesh);
    }
  }

  // =========================================================================
  // 3. STAZIONE METRO CIBALI (FCE) — VIA CIBELE ENTRANCE PAVILION
  // =========================================================================
  const mc = CIBALI_LANDMARKS.metroCibali;
  addBox(mc.w + 4, 0.24, mc.d + 4, mc.x, 0.12, mc.z, plazaStoneMat);
  // Modern cantilevered glass & steel Metro FCE pavilion
  addBox(mc.w - 2, 4.2, mc.d - 2, mc.x, 2.3, mc.z, glassMat);
  addBox(mc.w + 1.2, 0.55, mc.d + 1.2, mc.x, 4.65, mc.z, curbMat);
  // Dark stairwell entrance cutout facing Via Cibele (-X)
  addBox(0.5, 3.2, 6.2, mc.x - (mc.w - 2) * 0.5 - 0.1, 1.8, mc.z, lampPoleMat);
  // Glowing "M · METRO CIBALI · FCE" canopy fascia signs facing West (Via Cibele) & South
  const metroSignWest = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 2.8), metroSignMat);
  metroSignWest.position.set(mc.x - (mc.w + 1.3) * 0.5, 5.15, mc.z);
  metroSignWest.rotation.y = -Math.PI / 2;
  staticGroup.add(metroSignWest);

  const metroSignSouth = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 2.8), metroSignMat);
  metroSignSouth.position.set(mc.x, 5.15, mc.z + (mc.d + 1.3) * 0.5);
  staticGroup.add(metroSignSouth);

  colliders.push({
    minX: mc.x - (mc.w - 1) * 0.5,
    maxX: mc.x + (mc.w - 1) * 0.5,
    minZ: mc.z - (mc.d - 1) * 0.5,
    maxZ: mc.z + (mc.d - 1) * 0.5,
  });

  // =========================================================================
  // 4. PIAZZA BONADIES (NEIGHBORHOOD SQUARE, PLANTERS & CHURCH FACADE)
  // =========================================================================
  const pb = CIBALI_LANDMARKS.piazzaBonadies;
  addBox(pb.w, 0.24, pb.d, pb.x, 0.12, pb.z, plazaStoneMat);
  // Central lava stone planter fountain + Mediterranean palms/trees
  addBox(6.4, 0.75, 6.4, pb.x, 0.58, pb.z, curbMat);
  addBox(4.8, 0.35, 4.8, pb.x, 0.88, pb.z, glassMat);
  circles.push({ x: pb.x, z: pb.z, r: 3.6 });

  // Historic Cibali neighborhood parish facade on east side of Piazza Bonadies
  const chX = pb.x + pb.w * 0.5 - 3.8;
  addBox(7.2, 11.5, 14.5, chX, 5.9, pb.z, facadeMats[2]);
  addBox(7.6, 1.4, 15.0, chX, 12.1, pb.z, curbMat);
  addBox(2.8, 4.8, 2.8, chX, 14.8, pb.z - 4.5, facadeMats[2]); // bell tower belfry
  colliders.push({
    minX: chX - 3.8,
    maxX: chX + 3.8,
    minZ: pb.z - 7.5,
    maxZ: pb.z + 7.5,
  });

  // =========================================================================
  // 5. AMTS BUS STOP SHELTERS (PIAZZA SPEDINI, VIA CIFALI, METRO CIBALI, RAPISARDI)
  // =========================================================================
  const sx = CIBALI_LANDMARKS.piazzaSpediniHub.x;
  const spedZ = CIBALI_LANDMARKS.piazzaSpediniHub.z;
  const cifZ = CIBALI_LANDMARKS.viaCifaliStadio.z;
  const busStops: [number, number, number][] = [
    [sx - 22, spedZ - 6.2, 0],            // Piazza Vincenzo Spedini North
    [sx - 22, cifZ + 6.2, Math.PI],       // Via Cifali Stadio South
    [mc.x - 10, mc.z - 12, -Math.PI / 2], // Metro Cibali FCE sidewalk
    [sx + 2, cifZ + 178, 0.55],           // Viale Mario Rapisardi
  ];
  for (const [bx, bz, rotY] of busStops) {
    const g = new THREE.Group();
    g.position.set(bx, 0.22, bz);
    g.rotation.y = rotY;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 1.9), lampPoleMat);
    roof.position.set(0, 2.75, 0);
    g.add(roof);
    const backGlass = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.4, 0.12), glassMat);
    backGlass.position.set(0, 1.45, -0.78);
    g.add(backGlass);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.1), busStopMat);
    sign.position.set(0, 2.76, 0.98);
    g.add(sign);
    staticGroup.add(g);
  }

  // =========================================================================
  // 6. AUTHENTIC SICILIAN CIBALI RESIDENTIAL PALAZZI & GROUND-FLOOR SHOPS
  // =========================================================================
  for (let i = 0; i < CIBALI_BUILDINGS.length; i++) {
    const b = CIBALI_BUILDINGS[i];
    const h = b.floors * 3.15 + 1.2;
    const mat = facadeMats[b.paletteIndex % facadeMats.length];

    // Raised block plinth sidewalk
    addBox(b.w + 2.4, 0.22, b.d + 2.4, b.x, 0.11, b.z, sidewalkMat);
    // Main apartment tower volume
    addBox(b.w, h, b.d, b.x, h * 0.5 + 0.18, b.z, mat);
    // Rooftop cornice + pitched/terracotta penthouse cap
    addBox(b.w + 0.65, 0.55, b.d + 0.65, b.x, h + 0.42, b.z, curbMat);
    addBox(b.w - 2.2, 0.48, b.d - 2.2, b.x, h + 0.85, b.z, roofMat);

    // Characteristic Sicilian balconies wrapping two opposite sides on mid floors
    for (let fl = 2; fl <= Math.min(b.floors, 4); fl++) {
      const by = fl * 3.15 + 0.35;
      addBox(b.w * 0.72, 0.24, 1.05, b.x, by, b.z + b.d * 0.5 + 0.45, balconyMat);
      addBox(b.w * 0.72, 0.24, 1.05, b.x, by, b.z - b.d * 0.5 - 0.45, balconyMat);
    }

    // Ground-floor shops / bars / bakeries facing the street
    if (b.hasShops) {
      addBox(b.w + 0.28, 3.1, b.d + 0.28, b.x, 1.72, b.z, shopfrontMat);
      addBox(b.w + 0.7, 0.32, b.d + 0.7, b.x, 3.38, b.z, curbMat);
    }

    colliders.push({
      minX: b.x - b.w * 0.5,
      maxX: b.x + b.w * 0.5,
      minZ: b.z - b.d * 0.5,
      maxZ: b.z + b.d * 0.5,
    });
  }

  // =========================================================================
  // 7. MEDITERRANEAN STREET TREES AT PLAZAS & AVENUES
  // =========================================================================
  const treeCoords: [number, number][] = [
    [pb.x - 9, pb.z + 9], [pb.x - 9, pb.z - 9], [pb.x + 10, pb.z + 9], [pb.x + 10, pb.z - 9], // Piazza Bonadies
    [mc.x - 10, mc.z + 15], [mc.x - 10, mc.z - 15], [mc.x + 10, mc.z + 15], [mc.x + 10, mc.z - 15], // Metro Cibali
    [sx + 92, cifZ - 20], [sx + 92, spedZ + 20], // Via Susanna
    [sx - 45, cifZ + 170], [sx + 55, cifZ + 170], // Viale Mario Rapisardi
  ];
  const cibaliNatureCollector = getActiveCityNatureCollector();
  for (let ti = 0; ti < treeCoords.length; ti++) {
    const [tx, tz] = treeCoords[ti];
    if (cibaliNatureCollector) {
      cibaliNatureCollector.addTreeByHeight('broadleaf', tx, 0.2, tz, 7.2 + (ti % 3) * 0.65, ti * 1.5, ti + 29);
    } else {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3.3, 6), trunkMat);
      trunk.position.set(tx, 1.85, tz);
      staticGroup.add(trunk);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.15, 0), foliageMat);
      crown.position.set(tx, 4.35, tz);
      crown.scale.set(1.12, 0.92, 1.12);
      staticGroup.add(crown);
    }
    circles.push({ x: tx, z: tz, r: 0.72 });
  }

  batchStaticGroup(staticGroup);

  return root;
}
