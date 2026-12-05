import * as THREE from 'three';
import { mulberry32 } from '../../utils';
import { getActiveCityNatureCollector } from '../natureGlbLoader';
import {
  pointInPolygon2D,
  type OrientedAABB,
  type Point2D,
} from '../orientedFrame';
import {
  PIAZZA_MARTIRI_BASE_Y,
  PIAZZA_MARTIRI_CENTRAL_PLAZA_POLYGON,
  PIAZZA_MARTIRI_LAWN_Y,
  PIAZZA_MARTIRI_MONUMENT_TERRACE,
  PIAZZA_MARTIRI_NORTH_LAWN_POLYGON,
  PIAZZA_MARTIRI_PLAZA_Y,
  PIAZZA_MARTIRI_POLYGON,
  PIAZZA_MARTIRI_SOUTH_LAWN_POLYGON,
  PIAZZA_MARTIRI_STATUE_POS,
  PIAZZA_MARTIRI_TERRACE_Y,
} from './piazzaMartiriLayout';

/**
 * Real-aligned 1:1 3D Architectural & Park Ensemble for
 * Piazza dei Martiri della Libertà ("U Chianu 'a Statua"), Catania:
 *  - Exact teardrop/oval island inset cleanly inside the SS114 rotary ring
 *    with dark Etna volcanic basalt perimeter curb.
 *  - Light-grey square stone-tiled central pedestrian plaza & paved northern
 *    circular terrace (matching Google Street View & aerial satellite imagery).
 *  - Twin lush northern & southern green Mediterranean grass lawns.
 *  - Composite multi-part 1774 Monumento a Sant'Agata su colonna romana
 *    (stepped basalt/limestone stylobate, Baroque inscribed pedestal, fluted Roman
 *    granite column, Corinthian capital, Carrara marble statue of Sant'Agata crushing
 *    the 1743 plague hydra/serpent with gilded martyr's palm & halo).
 *  - Dark charcoal slatted metal benches, tall galvanized steel streetlamp/CCTV poles
 *    (integrated into Catania's dynamic night lighting pool), pedestrian crosswalks,
 *    and instanced Mediterranean plane trees & saplings.
 */

interface MartiriMats {
  basaltCurb: THREE.MeshStandardMaterial;
  pavingTile: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  limestone: THREE.MeshStandardMaterial;
  graniteColumn: THREE.MeshStandardMaterial;
  carraraMarble: THREE.MeshStandardMaterial;
  hydraBronze: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  benchMetal: THREE.MeshStandardMaterial;
  poleSteel: THREE.MeshStandardMaterial;
  lampHead: THREE.MeshStandardMaterial;
  crosswalkWhite: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  foliage: THREE.MeshStandardMaterial;
  foliageSapling: THREE.MeshStandardMaterial;
}

function makeCanvasTex(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repX: number,
  repY: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makePlaqueTexture(title: string, line1: string, line2: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ece5d6';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#8b7b62';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 484, 228);
  ctx.strokeStyle = '#b9aa90';
  ctx.lineWidth = 3;
  ctx.strokeRect(26, 26, 460, 204);
  ctx.fillStyle = '#2c251d';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 42px Georgia, serif';
  ctx.fillText(title, 256, 84);
  ctx.font = '700 24px Georgia, serif';
  ctx.fillStyle = '#4e4234';
  ctx.fillText(line1, 256, 142);
  ctx.font = '600 20px Georgia, serif';
  ctx.fillStyle = '#625444';
  ctx.fillText(line2, 256, 184);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createMartiriMaterials(): MartiriMats {
  // Light-grey 50x50cm square pedestrian paving tiles (matching Street View)
  const pavingTex = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#9aa0a6';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(9181);
      const cells = 4;
      const step = s / cells;
      for (let r = 0; r < cells; r++) {
        for (let c = 0; c < cells; c++) {
          const base = 186 + Math.floor(rng() * 18);
          ctx.fillStyle = `rgb(${base},${base - 2},${base - 5})`;
          ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
          // Subtle speckled granite grain inside each tile
          for (let k = 0; k < 28; k++) {
            const gx = c * step + 3 + rng() * (step - 6);
            const gy = r * step + 3 + rng() * (step - 6);
            const d = base - 16 + Math.floor(rng() * 24);
            ctx.fillStyle = `rgb(${d},${d - 2},${d - 4})`;
            ctx.fillRect(gx, gy, 1.8, 1.8);
          }
        }
      }
    },
    0.45,
    0.45,
  );

  // Dark Etna volcanic basalt curb blocks
  const basaltTex = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#2d3138';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(9193);
      const rows = 6;
      const cols = 4;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const v = 50 + Math.floor(rng() * 22);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
          ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
        }
      }
    },
    0.25,
    0.25,
  );

  // Mediterranean sunlit park lawn with organic blade texture
  const grassTex = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#4e7c39';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(9209);
      for (let i = 0; i < 3600; i++) {
        const x = rng() * s;
        const y = rng() * s;
        const g = 104 + Math.floor(rng() * 48);
        const r = Math.floor(g * (0.62 + rng() * 0.14));
        const b = Math.floor(g * 0.42);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 2.2, 2.6);
      }
    },
    0.16,
    0.16,
  );

  // Roman granite speckled shaft texture for Sant'Agata column
  const graniteTex = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#b4a597';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(9221);
      for (let i = 0; i < 4200; i++) {
        const x = rng() * s;
        const y = rng() * s;
        const v = 132 + Math.floor(rng() * 68);
        ctx.fillStyle = `rgb(${v + 8},${v},${v - 8})`;
        ctx.fillRect(x, y, 2, 2);
      }
    },
    2,
    5,
  );

  return {
    basaltCurb: new THREE.MeshStandardMaterial({
      map: basaltTex,
      roughness: 0.86,
      metalness: 0.08,
    }),
    pavingTile: new THREE.MeshStandardMaterial({
      map: pavingTex,
      roughness: 0.78,
      metalness: 0.04,
    }),
    grass: new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.94,
      metalness: 0.02,
    }),
    limestone: new THREE.MeshStandardMaterial({
      color: 0xe8decb,
      roughness: 0.68,
      metalness: 0.04,
    }),
    graniteColumn: new THREE.MeshStandardMaterial({
      map: graniteTex,
      roughness: 0.46,
      metalness: 0.08,
    }),
    carraraMarble: new THREE.MeshStandardMaterial({
      color: 0xf4f0e8,
      roughness: 0.34,
      metalness: 0.06,
    }),
    hydraBronze: new THREE.MeshStandardMaterial({
      color: 0x5d625a,
      roughness: 0.48,
      metalness: 0.45,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xe3b852,
      roughness: 0.28,
      metalness: 0.82,
    }),
    benchMetal: new THREE.MeshStandardMaterial({
      color: 0x32393d,
      roughness: 0.44,
      metalness: 0.68,
    }),
    poleSteel: new THREE.MeshStandardMaterial({
      color: 0x7c838a,
      roughness: 0.38,
      metalness: 0.72,
    }),
    // Warm-white LED luminaire automatically discovered by City.collectStreetlampPoolPositions
    lampHead: new THREE.MeshStandardMaterial({
      color: 0xfff6e2,
      emissive: new THREE.Color(0xffe4b2),
      emissiveIntensity: 1.45,
      roughness: 0.22,
    }),
    crosswalkWhite: new THREE.MeshStandardMaterial({
      color: 0xeaece8,
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    trunk: new THREE.MeshStandardMaterial({
      color: 0x624d3b,
      roughness: 0.92,
      metalness: 0.02,
    }),
    foliage: new THREE.MeshStandardMaterial({
      color: 0xffffff, // Tinted per-instance via setColorAt for organic Mediterranean variation
      roughness: 0.84,
      metalness: 0.02,
    }),
    foliageSapling: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.02,
    }),
  };
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  cast = true,
  receive = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

function extrudeWorldPolygon(poly: readonly Point2D[], depthY: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(poly[0][0], -poly[0][1]);
  for (let i = 1; i < poly.length; i++) {
    shape.lineTo(poly[i][0], -poly[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: depthY, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Adds a raised dark volcanic basalt curb ribbon tracing the perimeter of a world-space polygon.
 */
function addPolygonCurb(
  parent: THREE.Object3D,
  poly: readonly Point2D[],
  mat: THREE.Material,
  baseY: number,
  width: number,
  height: number,
): void {
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.2) continue;
    const m = new THREE.Mesh(new THREE.BoxGeometry(width, height, len + width * 0.45), mat);
    m.position.set((a[0] + b[0]) * 0.5, baseY + height * 0.5, (a[1] + b[1]) * 0.5);
    m.rotation.y = Math.atan2(dx, dz);
    m.castShadow = false;
    m.receiveShadow = true;
    parent.add(m);
  }
}

/**
 * Composite 1774 Monumento a Sant'Agata su colonna romana ("U Chianu 'a Statua"):
 * Stepped volcanic & limestone stylobate, Baroque pedestal with Latin plaques,
 * Roman granite column with Attic base & Corinthian capital, and Carrara marble
 * statue of Sant'Agata standing victorious atop the sculpted 1743 plague hydra.
 */
function buildStatuaSantAgataMonument(M: MartiriMats): THREE.Group {
  const g = new THREE.Group();
  g.name = 'MonumentoSantAgataMartiri';

  // 1. Stepped octagonal stylobate (3 steps: basalt base + two limestone risers)
  addMesh(g, new THREE.CylinderGeometry(3.25, 3.45, 0.22, 8), M.basaltCurb, 0, 0.11, 0);
  addMesh(g, new THREE.CylinderGeometry(2.55, 2.72, 0.22, 8), M.limestone, 0, 0.33, 0);
  addMesh(g, new THREE.CylinderGeometry(1.92, 2.06, 0.2, 8), M.limestone, 0, 0.54, 0);

  // 2. Sculpted Baroque pedestal plinth with molding & corner pilasters
  addMesh(g, new THREE.BoxGeometry(2.45, 0.32, 2.45), M.basaltCurb, 0, 0.8, 0);
  addMesh(g, new THREE.BoxGeometry(2.04, 2.1, 2.04), M.limestone, 0, 2.01, 0);
  addMesh(g, new THREE.BoxGeometry(2.48, 0.26, 2.48), M.limestone, 0, 3.18, 0);
  addMesh(g, new THREE.BoxGeometry(2.15, 0.18, 2.15), M.basaltCurb, 0, 3.38, 0);

  // Corner Baroque volute pilasters
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addMesh(g, new THREE.BoxGeometry(0.32, 2.08, 0.32), M.limestone, sx * 0.98, 2.01, sz * 0.98);
    }
  }

  // Commemorative marble plaques facing West (Via Vittorio Emanuele II) & South (central plaza)
  const plaqueTexW = makePlaqueTexture(
    "SANT'AGATA",
    'PATRONA ET LIBERATRIX CATINENSIS',
    'A.D. MDCCXLIII · MDCCLXXIV',
  );
  const plaqueMatW = new THREE.MeshStandardMaterial({ map: plaqueTexW, roughness: 0.42 });
  addMesh(g, new THREE.BoxGeometry(0.06, 0.92, 1.38), plaqueMatW, -1.03, 2.02, 0, false, false);
  addMesh(g, new THREE.BoxGeometry(1.38, 0.92, 0.06), plaqueMatW, 0, 2.02, 1.03, false, false);

  // 3. Classical Attic column base (LatheGeometry)
  const baseProfile = [
    new THREE.Vector2(0.86, 0),
    new THREE.Vector2(0.86, 0.16),
    new THREE.Vector2(0.74, 0.22),
    new THREE.Vector2(0.78, 0.34),
    new THREE.Vector2(0.64, 0.44),
    new THREE.Vector2(0.68, 0.54),
    new THREE.Vector2(0.56, 0.62),
  ];
  const atticBaseGeo = new THREE.LatheGeometry(baseProfile, 20);
  addMesh(g, atticBaseGeo, M.carraraMarble, 0, 3.47, 0);

  // 4. Tall Roman granite tapered column shaft (entasis profile via LatheGeometry)
  const shaftProfile = [
    new THREE.Vector2(0.56, 0),
    new THREE.Vector2(0.54, 1.6),
    new THREE.Vector2(0.51, 3.4),
    new THREE.Vector2(0.47, 5.1),
    new THREE.Vector2(0.5, 5.28),
  ];
  const shaftGeo = new THREE.LatheGeometry(shaftProfile, 20);
  addMesh(g, shaftGeo, M.graniteColumn, 0, 4.09, 0);

  // 5. Carved Corinthian capital & abacus slab
  const capProfile = [
    new THREE.Vector2(0.48, 0),
    new THREE.Vector2(0.56, 0.24),
    new THREE.Vector2(0.66, 0.56),
    new THREE.Vector2(0.82, 0.86),
    new THREE.Vector2(0.76, 0.96),
  ];
  addMesh(g, new THREE.LatheGeometry(capProfile, 16), M.carraraMarble, 0, 9.37, 0);
  addMesh(g, new THREE.BoxGeometry(1.62, 0.22, 1.62), M.carraraMarble, 0, 10.42, 0);

  // 6. Sculpted 1743 Plague Hydra / Serpent coiled beneath Sant'Agata's feet
  const hydraGroup = new THREE.Group();
  hydraGroup.position.set(0, 10.62, 0);
  const coilGeo = new THREE.TorusGeometry(0.44, 0.14, 10, 18);
  const coil = addMesh(hydraGroup, coilGeo, M.hydraBronze, 0, 0.08, 0);
  coil.rotation.x = Math.PI / 2;
  const neck = addMesh(hydraGroup, new THREE.CylinderGeometry(0.09, 0.13, 0.55, 8), M.hydraBronze, -0.34, 0.28, 0.26);
  neck.rotation.z = 0.52;
  neck.rotation.x = 0.35;
  addMesh(hydraGroup, new THREE.DodecahedronGeometry(0.15, 0), M.hydraBronze, -0.5, 0.5, 0.36);
  g.add(hydraGroup);

  // 7. Carrara marble Statue of Sant'Agata (sculpted multi-part figure facing WSW toward Via Vittorio Emanuele II)
  const statue = new THREE.Group();
  statue.position.set(0, 10.72, 0);
  statue.rotation.y = -Math.PI * 0.62;

  // Flowing Baroque marble robe (LatheGeometry)
  const robeProfile = [
    new THREE.Vector2(0.44, 0),
    new THREE.Vector2(0.4, 0.45),
    new THREE.Vector2(0.32, 0.98),
    new THREE.Vector2(0.24, 1.48),
    new THREE.Vector2(0.3, 1.88),
    new THREE.Vector2(0.26, 2.08),
  ];
  addMesh(statue, new THREE.LatheGeometry(robeProfile, 16), M.carraraMarble, 0, 0, 0);

  // Draped shoulder mantle & raised blessing/palm arms
  const cloak = addMesh(statue, new THREE.SphereGeometry(0.36, 12, 10), M.carraraMarble, 0, 1.76, -0.06);
  cloak.scale.set(1.12, 0.9, 0.78);
  const rightArm = addMesh(statue, new THREE.CylinderGeometry(0.085, 0.1, 0.78, 8), M.carraraMarble, 0.34, 1.88, 0.12);
  rightArm.rotation.z = -0.45;
  rightArm.rotation.x = 0.35;
  const leftArm = addMesh(statue, new THREE.CylinderGeometry(0.085, 0.1, 0.72, 8), M.carraraMarble, -0.32, 1.78, 0.16);
  leftArm.rotation.z = 0.32;
  leftArm.rotation.x = 0.55;

  // Head & veil
  addMesh(statue, new THREE.CylinderGeometry(0.095, 0.11, 0.2, 10), M.carraraMarble, 0, 2.14, 0.02);
  const head = addMesh(statue, new THREE.SphereGeometry(0.19, 14, 12), M.carraraMarble, 0, 2.36, 0.03);
  head.scale.set(0.92, 1.12, 0.98);

  // Gilded Saint's Halo & Martyr's Palm Frond
  const halo = addMesh(statue, new THREE.TorusGeometry(0.26, 0.024, 8, 20), M.gold, 0, 2.54, -0.06, false, false);
  halo.rotation.x = 0.22;
  const palmStem = addMesh(statue, new THREE.CylinderGeometry(0.022, 0.032, 1.25, 6), M.gold, 0.46, 2.42, 0.24, false, false);
  palmStem.rotation.z = -0.26;
  palmStem.rotation.x = 0.18;
  const palmLeaf = addMesh(statue, new THREE.ConeGeometry(0.14, 0.52, 6), M.gold, 0.58, 2.98, 0.3, false, false);
  palmLeaf.rotation.z = -0.32;
  palmLeaf.scale.set(0.55, 1.0, 1.2);

  g.add(statue);

  // 8. Low decorative wrought-iron bollards & chain ring around the outer stylobate edge
  const bollardGeo = new THREE.CylinderGeometry(0.065, 0.085, 0.82, 8);
  const bollardCapGeo = new THREE.SphereGeometry(0.085, 8, 6);
  const bollardCount = 8;
  const bollardR = 3.65;
  for (let i = 0; i < bollardCount; i++) {
    const a = (i / bollardCount) * Math.PI * 2 + Math.PI / 8;
    const bx = Math.cos(a) * bollardR;
    const bz = Math.sin(a) * bollardR;
    addMesh(g, bollardGeo, M.benchMetal, bx, 0.41, bz);
    addMesh(g, bollardCapGeo, M.gold, bx, 0.85, bz, false, false);
  }

  return g;
}

/**
 * Modern Catania dark charcoal slatted metal park bench (matching Google Street View `image_e0b710a0.png`).
 */
function addSlattedMetalBench(
  parent: THREE.Object3D,
  M: MartiriMats,
  x: number,
  baseY: number,
  z: number,
  rotY: number,
): void {
  const b = new THREE.Group();
  b.position.set(x, baseY, z);
  b.rotation.y = rotY;

  // Tubular dark steel support legs
  for (const sx of [-0.82, 0.82]) {
    addMesh(b, new THREE.CylinderGeometry(0.032, 0.036, 0.46, 6), M.benchMetal, sx, 0.23, 0.18);
    addMesh(b, new THREE.CylinderGeometry(0.032, 0.036, 0.46, 6), M.benchMetal, sx, 0.23, -0.18);
    addMesh(b, new THREE.BoxGeometry(0.05, 0.045, 0.46), M.benchMetal, sx, 0.45, 0);
    // Angled backrest strut
    const strut = addMesh(b, new THREE.BoxGeometry(0.045, 0.54, 0.045), M.benchMetal, sx, 0.72, -0.24);
    strut.rotation.x = -0.18;
  }

  // Horizontal metal seat slats (4 crisp slats)
  for (let i = 0; i < 4; i++) {
    const sz = -0.16 + i * 0.11;
    addMesh(b, new THREE.BoxGeometry(2.05, 0.03, 0.075), M.benchMetal, 0, 0.48, sz);
  }

  // Horizontal metal backrest slats (4 crisp slats)
  for (let i = 0; i < 4; i++) {
    const sy = 0.62 + i * 0.105;
    const sz = -0.22 - i * 0.02;
    const slat = addMesh(b, new THREE.BoxGeometry(2.05, 0.068, 0.026), M.benchMetal, 0, sy, sz);
    slat.rotation.x = -0.16;
  }

  parent.add(b);
}

/**
 * Tall galvanized steel modern plaza streetlamp / CCTV pole (matching Street View `image_e0b710a0.png`).
 * Emissive luminaire head is picked up automatically by City.collectStreetlampPoolPositions.
 */
function addPlazaLampPole(
  parent: THREE.Object3D,
  M: MartiriMats,
  x: number,
  baseY: number,
  z: number,
  yaw: number,
  withCamera = false,
): void {
  const p = new THREE.Group();
  p.position.set(x, baseY, z);
  p.rotation.y = yaw;

  addMesh(p, new THREE.CylinderGeometry(0.13, 0.17, 0.55, 8), M.basaltCurb, 0, 0.275, 0);
  addMesh(p, new THREE.CylinderGeometry(0.068, 0.115, 5.8, 8), M.poleSteel, 0, 3.15, 0);
  // Sleek cantilevered luminaire arm + housing
  const arm = addMesh(p, new THREE.BoxGeometry(0.065, 0.065, 0.95), M.poleSteel, 0, 5.98, 0.42);
  arm.rotation.x = -0.12;
  addMesh(p, new THREE.BoxGeometry(0.28, 0.09, 0.52), M.poleSteel, 0, 6.04, 0.85);
  // Warm-white LED diffuser head (automatically detected by isWarmLampMat!)
  addMesh(p, new THREE.BoxGeometry(0.24, 0.055, 0.42), M.lampHead, 0, 5.97, 0.85, false, false);

  if (withCamera) {
    // Civic CCTV dome bracket visible in Street View `image_e0b710a0.png`
    addMesh(p, new THREE.BoxGeometry(0.04, 0.04, 0.28), M.poleSteel, 0, 4.75, -0.16, false, false);
    addMesh(p, new THREE.SphereGeometry(0.09, 8, 6), M.limestone, 0, 4.68, -0.28, false, false);
  }

  parent.add(p);
}

/**
 * Adds crisp painted white pedestrian crosswalk stripes on the surrounding SS114 asphalt.
 */
function addCrosswalk(
  parent: THREE.Object3D,
  M: MartiriMats,
  cx: number,
  cz: number,
  yaw: number,
  roadWidth: number,
  stripeLength = 3.2,
): void {
  const g = new THREE.Group();
  g.position.set(cx, 0.088, cz);
  g.rotation.y = yaw;
  const count = Math.max(4, Math.floor(roadWidth / 1.1));
  const stripeGeo = new THREE.PlaneGeometry(0.52, stripeLength);
  stripeGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < count; i++) {
    const offset = -((count - 1) * 0.5) * 1.05 + i * 1.05;
    addMesh(g, stripeGeo, M.crosswalkWhite, offset, 0, 0, false, true);
  }
  parent.add(g);
}

/**
 * Instanced Mediterranean plane trees (mature shade trees) and young lawn saplings
 * with per-instance color tinting, grounded trunks, computeBoundingSphere(), and tight trunk colliders.
 */
function addInstancedMartiriTrees(
  parent: THREE.Object3D,
  M: MartiriMats,
  matureTrees: readonly [number, number, number][],
  saplings: readonly [number, number, number][],
  baseY: number,
  circles: { x: number; z: number; r: number }[],
): void {
  const natureCol = getActiveCityNatureCollector();
  if (natureCol) {
    matureTrees.forEach(([x, z, s], i) => {
      natureCol.addTreeByHeight('broadleaf', x, baseY, z, 7.6 * s, i * 1.37, i * 2.1 + x);
      circles.push({ x, z, r: 0.44 * s });
    });
    saplings.forEach(([x, z, s], i) => {
      natureCol.addTreeByHeight('broadleaf', x, baseY, z, 4.4 * s, i * 1.9, i * 3.3 + z, 0xe8f8d8);
      circles.push({ x, z, r: 0.25 * s });
    });
    return;
  }

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  if (matureTrees.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.2, 0.34, 3.4, 8);
    const crownGeo = new THREE.DodecahedronGeometry(2.5, 1);
    const subCrownGeo = new THREE.DodecahedronGeometry(1.75, 1);

    const trunkInst = new THREE.InstancedMesh(trunkGeo, M.trunk, matureTrees.length);
    const crownInst = new THREE.InstancedMesh(crownGeo, M.foliage, matureTrees.length);
    const subCrownInst = new THREE.InstancedMesh(subCrownGeo, M.foliage, matureTrees.length);
    trunkInst.castShadow = crownInst.castShadow = subCrownInst.castShadow = true;
    crownInst.receiveShadow = subCrownInst.receiveShadow = true;

    const palette = [0x3c6f34, 0x487d39, 0x35642f, 0x528840];
    matureTrees.forEach(([x, z, s], i) => {
      dummy.position.set(x, baseY + 1.65 * s, z);
      dummy.rotation.set(0, i * 1.37, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, baseY + 4.25 * s, z);
      dummy.scale.set(1.24 * s, 0.78 * s, 1.24 * s);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);
      color.setHex(palette[i % palette.length]);
      crownInst.setColorAt(i, color);

      dummy.position.set(x + 0.8 * s, baseY + 4.95 * s, z - 0.55 * s);
      dummy.scale.set(1.04 * s, 0.68 * s, 1.04 * s);
      dummy.updateMatrix();
      subCrownInst.setMatrixAt(i, dummy.matrix);
      color.setHex(palette[(i + 1) % palette.length]);
      subCrownInst.setColorAt(i, color);

      circles.push({ x, z, r: 0.44 * s });
    });

    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    subCrownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    if (subCrownInst.instanceColor) subCrownInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    subCrownInst.computeBoundingSphere();
    parent.add(trunkInst, crownInst, subCrownInst);
  }

  if (saplings.length > 0) {
    const sTrunkGeo = new THREE.CylinderGeometry(0.085, 0.13, 2.3, 7);
    const sCrownGeo = new THREE.DodecahedronGeometry(1.18, 1);

    const sTrunkInst = new THREE.InstancedMesh(sTrunkGeo, M.trunk, saplings.length);
    const sCrownInst = new THREE.InstancedMesh(sCrownGeo, M.foliageSapling, saplings.length);
    sTrunkInst.castShadow = sCrownInst.castShadow = true;
    sCrownInst.receiveShadow = true;

    const palette = [0x4f8a3f, 0x5c9646, 0x467c39];
    saplings.forEach(([x, z, s], i) => {
      dummy.position.set(x, baseY + 1.15 * s, z);
      dummy.rotation.set(0, i * 1.9, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      sTrunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, baseY + 2.8 * s, z);
      dummy.scale.set(1.08 * s, 0.85 * s, 1.08 * s);
      dummy.updateMatrix();
      sCrownInst.setMatrixAt(i, dummy.matrix);
      color.setHex(palette[i % palette.length]);
      sCrownInst.setColorAt(i, color);

      circles.push({ x, z, r: 0.25 * s });
    });

    sTrunkInst.instanceMatrix.needsUpdate = true;
    sCrownInst.instanceMatrix.needsUpdate = true;
    if (sCrownInst.instanceColor) sCrownInst.instanceColor.needsUpdate = true;
    sTrunkInst.computeBoundingSphere();
    sCrownInst.computeBoundingSphere();
    parent.add(sTrunkInst, sCrownInst);
  }
}

/**
 * Mounts the complete 1:1 world-space Piazza dei Martiri della Libertà park, stone plazas,
 * Statua di Sant'Agata su colonna romana, benches, streetlamps, crosswalks & trees.
 */
export function buildPiazzaMartiriEnsemble(
  parent: THREE.Object3D,
  _colliders: OrientedAABB[],
  circles: { x: number; z: number; r: number }[],
): void {
  const M = createMartiriMaterials();
  const root = new THREE.Group();
  root.name = 'PiazzaDeiMartiriEnsemble';

  // 1. Main teardrop/oval island volcanic-basalt base & perimeter curb
  const baseSlabGeo = extrudeWorldPolygon(PIAZZA_MARTIRI_POLYGON, PIAZZA_MARTIRI_BASE_Y);
  addMesh(root, baseSlabGeo, M.pavingTile, 0, 0, 0, false, true);
  addPolygonCurb(root, PIAZZA_MARTIRI_POLYGON, M.basaltCurb, PIAZZA_MARTIRI_BASE_Y - 0.04, 0.42, 0.12);

  // 2. Central diagonal square-tiled pedestrian plaza (Via Vittorio Emanuele II -> Via VI Aprile)
  const centralGeo = extrudeWorldPolygon(PIAZZA_MARTIRI_CENTRAL_PLAZA_POLYGON, 0.025);
  addMesh(root, centralGeo, M.pavingTile, 0, PIAZZA_MARTIRI_PLAZA_Y - 0.025, 0, false, true);

  // 3. Twin northern & southern green Mediterranean grass lawns with dark basalt edging curbs
  const northLawnGeo = extrudeWorldPolygon(PIAZZA_MARTIRI_NORTH_LAWN_POLYGON, 0.055);
  addMesh(root, northLawnGeo, M.grass, 0, PIAZZA_MARTIRI_LAWN_Y - 0.055, 0, false, true);
  addPolygonCurb(root, PIAZZA_MARTIRI_NORTH_LAWN_POLYGON, M.basaltCurb, PIAZZA_MARTIRI_PLAZA_Y - 0.01, 0.28, 0.085);

  const southLawnGeo = extrudeWorldPolygon(PIAZZA_MARTIRI_SOUTH_LAWN_POLYGON, 0.055);
  addMesh(root, southLawnGeo, M.grass, 0, PIAZZA_MARTIRI_LAWN_Y - 0.055, 0, false, true);
  addPolygonCurb(root, PIAZZA_MARTIRI_SOUTH_LAWN_POLYGON, M.basaltCurb, PIAZZA_MARTIRI_PLAZA_Y - 0.01, 0.28, 0.085);

  // 4. Paved circular monument terrace inside the northern lawn + connecting walkway from central plaza
  const { x: tx, z: tz, radius: tr } = PIAZZA_MARTIRI_MONUMENT_TERRACE;
  addMesh(
    root,
    new THREE.CylinderGeometry(tr, tr + 0.22, 0.065, 36),
    M.pavingTile,
    tx,
    PIAZZA_MARTIRI_TERRACE_Y - 0.015,
    tz,
    false,
    true,
  );
  // Basalt stone curb ring around the monument terrace
  const curbRing = addMesh(
    root,
    new THREE.RingGeometry(tr - 0.36, tr + 0.05, 36),
    M.basaltCurb,
    tx,
    PIAZZA_MARTIRI_TERRACE_Y + 0.022,
    tz,
    false,
    true,
  );
  curbRing.rotation.x = -Math.PI / 2;

  // Wide paved stone walkway connecting central plaza straight up to the Sant'Agata monument terrace
  const walkX0 = 787.5;
  const walkZ0 = -182.5;
  const walkX1 = tx - 2.2;
  const walkZ1 = tz + 8.5;
  const walkDx = walkX1 - walkX0;
  const walkDz = walkZ1 - walkZ0;
  const walkLen = Math.hypot(walkDx, walkDz);
  const walkMesh = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.055, walkLen + 2.4), M.pavingTile);
  walkMesh.position.set((walkX0 + walkX1) * 0.5, PIAZZA_MARTIRI_TERRACE_Y - 0.012, (walkZ0 + walkZ1) * 0.5);
  walkMesh.rotation.y = Math.atan2(walkDx, walkDz);
  walkMesh.receiveShadow = true;
  root.add(walkMesh);

  // 5. Historic 1774 Monumento a Sant'Agata su colonna romana
  const [sx, sz] = PIAZZA_MARTIRI_STATUE_POS;
  const statueMonument = buildStatuaSantAgataMonument(M);
  statueMonument.position.set(sx, PIAZZA_MARTIRI_TERRACE_Y + 0.018, sz);
  root.add(statueMonument);
  // Tight central pedestal collider only (outer steps & terrace remain 100% walkable)
  circles.push({ x: sx, z: sz, r: 2.35 });

  // 6. Dark charcoal slatted metal benches arranged cleanly along central plaza & northern terrace
  const benchSpecs: readonly [number, number, number, number][] = [
    // South border of central plaza facing north (directly inspired by Street View `image_e0b710a0.png`)
    [762.5, PIAZZA_MARTIRI_PLAZA_Y, -166.5, 0.12],
    [773.5, PIAZZA_MARTIRI_PLAZA_Y, -164.8, 0.04],
    [784.5, PIAZZA_MARTIRI_PLAZA_Y, -165.4, -0.06],
    // North border of central plaza facing south
    [765.0, PIAZZA_MARTIRI_PLAZA_Y, -180.2, Math.PI + 0.28],
    [777.0, PIAZZA_MARTIRI_PLAZA_Y, -183.4, Math.PI + 0.12],
    // Framing the circular Sant'Agata monument terrace
    [tx - 8.2, PIAZZA_MARTIRI_TERRACE_Y + 0.015, tz - 1.5, Math.PI * 0.45],
    [tx - 4.5, PIAZZA_MARTIRI_TERRACE_Y + 0.015, tz - 7.6, Math.PI * 0.16],
    [tx + 6.8, PIAZZA_MARTIRI_TERRACE_Y + 0.015, tz + 5.2, -Math.PI * 0.72],
  ];
  for (const [bx, by, bz, brot] of benchSpecs) {
    addSlattedMetalBench(root, M, bx, by, bz, brot);
  }

  // 7. Tall galvanized steel plaza streetlamps & CCTV poles (wired into dynamic night lighting pool)
  const lampSpecs: readonly [number, number, number, number, boolean][] = [
    [754.5, PIAZZA_MARTIRI_PLAZA_Y, -173.5, -Math.PI * 0.5, false],
    [774.0, PIAZZA_MARTIRI_LAWN_Y, -160.2, 0.2, true], // Prominent CCTV pole in Street View
    [793.5, PIAZZA_MARTIRI_PLAZA_Y, -172.0, Math.PI * 0.55, false],
    [801.5, PIAZZA_MARTIRI_PLAZA_Y, -181.5, Math.PI * 0.62, false],
    [782.0, PIAZZA_MARTIRI_TERRACE_Y, -196.0, 0.55, false],
    [805.5, PIAZZA_MARTIRI_LAWN_Y, -206.5, -Math.PI * 0.65, false],
    [795.5, PIAZZA_MARTIRI_LAWN_Y, -221.5, Math.PI, false],
    [766.5, PIAZZA_MARTIRI_LAWN_Y, -194.5, -0.45, false],
    [758.5, PIAZZA_MARTIRI_LAWN_Y, -142.0, -Math.PI * 0.5, false],
    [770.5, PIAZZA_MARTIRI_LAWN_Y, -132.5, Math.PI * 0.55, false],
  ];
  for (const [lx, ly, lz, lyaw, hasCam] of lampSpecs) {
    addPlazaLampPole(root, M, lx, ly, lz, lyaw, hasCam);
  }

  // 8. Painted white pedestrian crosswalks linking Piazza dei Martiri to Via Vittorio Emanuele II & Via VI Aprile
  addCrosswalk(root, M, 744.2, -172.0, Math.PI * 0.48, 8.2, 3.4);
  addCrosswalk(root, M, 804.6, -171.2, -0.466, 9.5, 3.4);
  addCrosswalk(root, M, 818.8, -199.0, -0.466, 8.5, 3.2);

  // 9. Instanced Mediterranean plane trees & lawn saplings (strictly inside lawns, clear of paths & terrace)
  const matureTreeCandidates: readonly [number, number, number][] = [
    // Northern lawn grove framing Sant'Agata monument terrace
    [773.5, -203.0, 1.08],
    [781.5, -214.0, 1.14],
    [793.5, -220.5, 1.04],
    [806.5, -218.5, 1.1],
    [809.5, -201.5, 0.96],
    [763.5, -192.0, 1.02],
    // Southern teardrop lawn grove
    [756.5, -155.5, 1.12],
    [765.5, -148.0, 1.08],
    [778.5, -153.5, 1.05],
    [761.0, -135.5, 1.02],
    [768.5, -130.5, 0.94],
  ];
  const matureTrees = matureTreeCandidates.filter(
    ([tx0, tz0]) =>
      (pointInPolygon2D(tx0, tz0, PIAZZA_MARTIRI_NORTH_LAWN_POLYGON) ||
        pointInPolygon2D(tx0, tz0, PIAZZA_MARTIRI_SOUTH_LAWN_POLYGON)) &&
      Math.hypot(tx0 - tx, tz0 - tz) > tr + 1.8,
  );

  const saplingCandidates: readonly [number, number, number][] = [
    [769.0, -191.0, 0.92],
    [784.0, -210.0, 0.88],
    [802.0, -222.0, 0.9],
    [754.5, -144.5, 0.94],
    [774.0, -143.5, 0.9],
    [783.5, -157.5, 0.86],
    [758.0, -129.0, 0.88],
  ];
  const saplings = saplingCandidates.filter(
    ([tx0, tz0]) =>
      (pointInPolygon2D(tx0, tz0, PIAZZA_MARTIRI_NORTH_LAWN_POLYGON) ||
        pointInPolygon2D(tx0, tz0, PIAZZA_MARTIRI_SOUTH_LAWN_POLYGON)) &&
      Math.hypot(tx0 - tx, tz0 - tz) > tr + 1.4,
  );

  addInstancedMartiriTrees(root, M, matureTrees, saplings, PIAZZA_MARTIRI_LAWN_Y, circles);

  parent.add(root);
}
