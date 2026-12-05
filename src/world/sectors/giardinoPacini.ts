import * as THREE from 'three';
import { mulberry32 } from '../../utils';
import { getActiveCityNatureCollector, pickNatureVariant } from '../natureGlbLoader';
import {
  makeOBB,
  obbToCollider,
  pointInPolygon2D,
  polygonCentroid2D,
  scalePolygonAboutCenter,
  type OrientedAABB,
  type Point2D,
} from '../orientedFrame';
import {
  AMENANO_CANAL_POINTS,
  ARCHI_MARINA_SPLINE_POINTS,
  ARCHI_TRANSITION_RAMP_POINTS,
  BORSELLINO_FOUNTAIN_CENTER,
  CHIOSCO_DUSMET_POS,
  COASTAL_RAILWAY_SPLINE_POINTS,
  GIARDINO_PACINI_BASE_Y,
  GIARDINO_PACINI_LAYOUT,
  GIARDINO_PACINI_POLYGON,
  PACINI_PIAZZETTA_CENTER,
  PIAZZA_BORSELLINO_POLYGON,
  PONTICELLO_BRIDGE,
} from './giardinoPaciniLayout';

/**
 * Real-aligned 1:1 Catania 3D Ensemble for:
 *   1. Giardino Pacini ("Villa 'ê varagghi") — exact 39-vertex WAY 5029615 polygon bounded
 *      flush by Via Dusmet (N), Via Pardo / Via Lavandaie (W/S), and Via Ionica (E),
 *      with open-air Fiume Amenano canal, Ponticello sull'Amenano, Busto di Giovanni Pacini,
 *      Chiosco Pacini, Fontanella, perimeter wrought-iron fence with 4 wide open gates,
 *      and Mediterranean ficus, Canary palm & cypress groves.
 *   2. Curved 19th-century Archi della Marina viaduct sweeping WSW -> ENE along
 *      ARCHI_MARINA_SPLINE_POINTS (only stone piers have colliders so every street & path
 *      remains 100% passable underneath).
 *   3. Piazza Paolo Borsellino (Piazza Alcalà) — exact trapezoidal transit hub east of
 *      Via Ionica and west of Rotatoria Porto (SS114), with Fontana di Piazza Alcalà,
 *      AMTS transit canopies, civic stele, palm planters & 5-globe streetlamps.
 */

interface PaciniMats {
  lava: THREE.MeshStandardMaterial;
  basaltTex: THREE.MeshStandardMaterial;
  lime: THREE.MeshStandardMaterial;
  limeTex: THREE.MeshStandardMaterial;
  marble: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  iron: THREE.MeshStandardMaterial;
  gravel: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  lampBulb: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  awningA: THREE.MeshStandardMaterial;
  awningB: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  foliageDeep: THREE.MeshStandardMaterial;
  foliageBright: THREE.MeshStandardMaterial;
  foliagePalm: THREE.MeshStandardMaterial;
  flowerRed: THREE.MeshStandardMaterial;
  flowerPink: THREE.MeshStandardMaterial;
  flowerGold: THREE.MeshStandardMaterial;
  ballast: THREE.MeshStandardMaterial;
  railSteel: THREE.MeshStandardMaterial;
  sleeper: THREE.MeshStandardMaterial;
  galvSteel: THREE.MeshStandardMaterial;
  acousticGlass: THREE.MeshStandardMaterial;
  wireDark: THREE.MeshStandardMaterial;
}

function makeProceduralTex(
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

function createPaciniMaterials(): PaciniMats {
  const basaltMap = makeProceduralTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#3d4147';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(4117);
      const rows = 8;
      const cols = 4;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const v = 54 + Math.floor(rng() * 20);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
          ctx.fillRect(c * cw + off + 2, r * rh + 2, cw - 4, rh - 4);
        }
      }
    },
    0.16,
    0.16,
  );

  const limeMap = makeProceduralTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#dfd5c3';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(4129);
      const rows = 8;
      const cols = 4;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const v = 212 + Math.floor(rng() * 18);
          ctx.fillStyle = `rgb(${v},${v - 8},${v - 20})`;
          ctx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
        }
      }
    },
    10,
    10,
  );

  const brickMap = makeProceduralTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#735043';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(4153);
      const rows = 12;
      const cols = 6;
      const rh = s / rows;
      const cw = s / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const rr = 148 + Math.floor(rng() * 26);
          const gg = 76 + Math.floor(rng() * 18);
          const bb = 58 + Math.floor(rng() * 14);
          ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
          ctx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
        }
      }
    },
    0.24,
    0.24,
  );

  const gravelMap = makeProceduralTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#c8b89b';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(4177);
      for (let i = 0; i < 3200; i++) {
        const x = rng() * s;
        const y = rng() * s;
        const d = 175 + Math.floor(rng() * 44);
        ctx.fillStyle = `rgb(${d},${d - 14},${d - 32})`;
        ctx.fillRect(x, y, 2.2, 2.2);
      }
    },
    0.18,
    0.18,
  );

  const grassMap = makeProceduralTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#3f6e39';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(4199);
      for (let i = 0; i < 2800; i++) {
        const x = rng() * s;
        const y = rng() * s;
        const g = 92 + Math.floor(rng() * 42);
        ctx.fillStyle = `rgb(${Math.floor(g * 0.56)},${g},${Math.floor(g * 0.44)})`;
        ctx.fillRect(x, y, 2.4, 2.4);
      }
    },
    0.18,
    0.18,
  );

  return {
    lava: new THREE.MeshStandardMaterial({ color: 0x3b3e44, roughness: 0.88, metalness: 0.06 }),
    basaltTex: new THREE.MeshStandardMaterial({ map: basaltMap, roughness: 0.84, metalness: 0.06 }),
    lime: new THREE.MeshStandardMaterial({ color: 0xe6dcc9, roughness: 0.72, metalness: 0.04 }),
    limeTex: new THREE.MeshStandardMaterial({ map: limeMap, roughness: 0.74, metalness: 0.04 }),
    marble: new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.36, metalness: 0.05 }),
    brick: new THREE.MeshStandardMaterial({ map: brickMap, roughness: 0.85, metalness: 0.04 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.44, metalness: 0.72 }),
    gravel: new THREE.MeshStandardMaterial({ map: gravelMap, roughness: 0.94, metalness: 0.02 }),
    grass: new THREE.MeshStandardMaterial({ map: grassMap, roughness: 0.92, metalness: 0.02 }),
    soil: new THREE.MeshStandardMaterial({ color: 0x56402e, roughness: 0.96, metalness: 0.0 }),
    water: new THREE.MeshStandardMaterial({
      color: 0x2d89a8,
      roughness: 0.14,
      metalness: 0.18,
      emissive: 0x0b3242,
      emissiveIntensity: 0.28,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x99cadb,
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.58,
    }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd9ad4a, roughness: 0.34, metalness: 0.76 }),
    lampBulb: new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xffd27d,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0xc87450, roughness: 0.78, metalness: 0.04 }),
    awningA: new THREE.MeshStandardMaterial({ color: 0xb8382c, roughness: 0.82 }),
    awningB: new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.82 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x6f4b2f, roughness: 0.82, metalness: 0.04 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.92 }),
    foliageDeep: new THREE.MeshStandardMaterial({ color: 0x2f5e32, roughness: 0.86 }),
    foliageBright: new THREE.MeshStandardMaterial({ color: 0x457d3e, roughness: 0.84 }),
    foliagePalm: new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.82 }),
    flowerRed: new THREE.MeshStandardMaterial({ color: 0xc93545, roughness: 0.78 }),
    flowerPink: new THREE.MeshStandardMaterial({ color: 0xd95f8c, roughness: 0.78 }),
    flowerGold: new THREE.MeshStandardMaterial({ color: 0xe6a82e, roughness: 0.78 }),
    ballast: new THREE.MeshStandardMaterial({
      map: makeProceduralTex(
        256,
        (ctx, s) => {
          ctx.fillStyle = '#5a5855';
          ctx.fillRect(0, 0, s, s);
          const rng = mulberry32(4327);
          for (let i = 0; i < 4200; i++) {
            const x = rng() * s;
            const y = rng() * s;
            const v = 64 + Math.floor(rng() * 58);
            ctx.fillStyle = `rgb(${v + 4},${v + 2},${v})`;
            ctx.fillRect(x, y, 2.5, 2.5);
          }
        },
        0.35,
        0.35,
      ),
      roughness: 0.96,
      metalness: 0.02,
    }),
    railSteel: new THREE.MeshStandardMaterial({
      color: 0x454a52,
      roughness: 0.36,
      metalness: 0.82,
    }),
    sleeper: new THREE.MeshStandardMaterial({
      color: 0x7c7870,
      roughness: 0.9,
      metalness: 0.04,
    }),
    galvSteel: new THREE.MeshStandardMaterial({
      color: 0x8e969e,
      roughness: 0.38,
      metalness: 0.74,
    }),
    acousticGlass: new THREE.MeshStandardMaterial({
      color: 0xcde0ea,
      roughness: 0.22,
      metalness: 0.1,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    wireDark: new THREE.MeshStandardMaterial({
      color: 0x2a2d32,
      roughness: 0.45,
      metalness: 0.75,
    }),
  };
}

function makeSignTexture(title: string, subtitle: string, bg = '#efe7d6', fg = '#231e18'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#9c865b';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 38px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(title, 256, 66);
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#5c4b34';
  ctx.fillText(subtitle, 256, 114);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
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

function addFiveGlobeLamp(parent: THREE.Object3D, M: PaciniMats, x: number, baseY: number, z: number) {
  const lamp = new THREE.Group();
  lamp.position.set(x, baseY, z);
  addMesh(lamp, new THREE.CylinderGeometry(0.16, 0.24, 0.72, 8), M.iron, 0, 0.36, 0);
  addMesh(lamp, new THREE.CylinderGeometry(0.075, 0.12, 3.65, 8), M.iron, 0, 2.52, 0);
  const globeGeo = new THREE.SphereGeometry(0.16, 8, 6);
  addMesh(lamp, globeGeo, M.lampBulb, 0, 4.55, 0, false, false);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.045, 0.045), M.iron);
    arm.position.set(Math.cos(a) * 0.26, 4.05, Math.sin(a) * 0.26);
    arm.rotation.y = -a;
    lamp.add(arm);
    addMesh(lamp, globeGeo, M.lampBulb, Math.cos(a) * 0.5, 4.22, Math.sin(a) * 0.5, false, false);
  }
  parent.add(lamp);
}

function addParkBench(parent: THREE.Object3D, M: PaciniMats, x: number, baseY: number, z: number, rotY: number) {
  const bench = new THREE.Group();
  bench.position.set(x, baseY, z);
  bench.rotation.y = rotY;
  addMesh(bench, new THREE.BoxGeometry(1.9, 0.08, 0.52), M.wood, 0, 0.48, 0);
  addMesh(bench, new THREE.BoxGeometry(1.9, 0.38, 0.07), M.wood, 0, 0.78, -0.22);
  addMesh(bench, new THREE.BoxGeometry(0.09, 0.48, 0.46), M.iron, -0.78, 0.24, 0);
  addMesh(bench, new THREE.BoxGeometry(0.09, 0.48, 0.46), M.iron, 0.78, 0.24, 0);
  parent.add(bench);
}

function addOrientedSegment(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  yCenter: number,
  cast = true,
  receive = true,
): THREE.Mesh | null {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.05) return null;
  const m = new THREE.Mesh(geo, mat);
  m.position.set((x0 + x1) * 0.5, yCenter, (z0 + z1) * 0.5);
  m.rotation.y = Math.atan2(dx, dz);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

function addFenceSpan(
  parent: THREE.Object3D,
  M: PaciniMats,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  baseY: number,
  colliders: OrientedAABB[],
) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 1.2) return;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const ang = Math.atan2(dx, dz);

  const seg = new THREE.Group();
  seg.position.set(cx, baseY, cz);
  seg.rotation.y = ang;

  addMesh(seg, new THREE.BoxGeometry(0.42, 0.56, len), M.lava, 0, 0.28, 0);
  addMesh(seg, new THREE.BoxGeometry(0.5, 0.1, len + 0.04), M.lime, 0, 0.61, 0);
  addMesh(seg, new THREE.BoxGeometry(0.07, 0.06, len), M.iron, 0, 1.76, 0, false, false);
  addMesh(seg, new THREE.BoxGeometry(0.07, 0.05, len), M.iron, 0, 0.88, 0, false, false);

  const postCount = Math.max(2, Math.floor(len / 1.35));
  const picketGeo = new THREE.BoxGeometry(0.04, 1.12, 0.04);
  for (let i = 0; i <= postCount; i++) {
    const zp = -len * 0.5 + (i / postCount) * len;
    addMesh(seg, picketGeo, M.iron, 0, 1.24, zp, false, false);
  }
  const pillarSpan = Math.max(1, Math.round(len / 7.5));
  for (let i = 0; i <= pillarSpan; i++) {
    const zp = -len * 0.5 + (i / pillarSpan) * len;
    addMesh(seg, new THREE.BoxGeometry(0.54, 1.98, 0.54), M.lava, 0, 0.99, zp);
    addMesh(seg, new THREE.BoxGeometry(0.64, 0.14, 0.64), M.lime, 0, 2.04, zp);
  }

  parent.add(seg);
  colliders.push(obbToCollider(makeOBB(cx, cz, 0.28, len * 0.5, ang)));
}

function addFlowerAiuola(
  parent: THREE.Object3D,
  M: PaciniMats,
  cx: number,
  cz: number,
  w: number,
  d: number,
  yaw: number,
  baseY: number,
  rng: () => number,
) {
  const g = new THREE.Group();
  g.position.set(cx, baseY, cz);
  g.rotation.y = yaw;
  addMesh(g, new THREE.BoxGeometry(w, 0.22, d), M.lava, 0, 0.11, 0, false, true);
  addMesh(g, new THREE.BoxGeometry(w - 0.4, 0.26, d - 0.4), M.grass, 0, 0.14, 0, false, true);

  const natureCol = getActiveCityNatureCollector();
  const count = Math.max(3, Math.min(8, Math.floor((w * d) / 14)));
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);

  if (natureCol) {
    for (let i = 0; i < count; i++) {
      const sx = (rng() - 0.5) * Math.max(0.6, w - 1.4);
      const sz = (rng() - 0.5) * Math.max(0.6, d - 1.4);
      const wx = cx + sx * cosY + sz * sinY;
      const wz = cz - sx * sinY + sz * cosY;
      const sc = 0.72 + rng() * 0.42;
      const r = rng();
      if (r < 0.36) {
        natureCol.add({ key: 'bush_flowers', x: wx, y: baseY + 0.25, z: wz, yaw: rng() * Math.PI * 2, scale: sc * 0.85 });
      } else if (r < 0.62) {
        natureCol.add({ key: pickNatureVariant('flower_group', i + cx), x: wx, y: baseY + 0.25, z: wz, yaw: rng() * Math.PI * 2, scale: sc * 1.15 });
      } else if (r < 0.82) {
        natureCol.add({ key: 'fern', x: wx, y: baseY + 0.25, z: wz, yaw: rng() * Math.PI * 2, scale: sc * 0.9 });
      } else {
        natureCol.add({ key: 'bush', x: wx, y: baseY + 0.25, z: wz, yaw: rng() * Math.PI * 2, scale: sc * 0.8 });
      }
    }
  } else {
    const shrubGeo = new THREE.DodecahedronGeometry(0.52, 1);
    const flowerMats = [M.flowerRed, M.flowerPink, M.flowerGold];
    for (let i = 0; i < count; i++) {
      const sx = (rng() - 0.5) * Math.max(0.6, w - 1.5);
      const sz = (rng() - 0.5) * Math.max(0.6, d - 1.5);
      const sc = 0.7 + rng() * 0.45;
      const bush = addMesh(
        g,
        shrubGeo,
        rng() > 0.35 ? M.foliageBright : M.foliageDeep,
        sx,
        0.44 * sc,
        sz,
        true,
        true,
      );
      bush.scale.set(sc * 1.12, sc * 0.76, sc * 1.12);
      if (rng() > 0.4) {
        const bloom = addMesh(
          g,
          shrubGeo,
          flowerMats[Math.floor(rng() * flowerMats.length)],
          sx + (rng() - 0.5) * 0.3,
          0.66 * sc,
          sz + (rng() - 0.5) * 0.3,
          false,
          false,
        );
        bloom.scale.setScalar(0.3 * sc);
      }
    }
  }
  parent.add(g);
}

function buildPaciniBustMonument(M: PaciniMats): THREE.Group {
  const g = new THREE.Group();
  addMesh(g, new THREE.CylinderGeometry(2.15, 2.35, 0.24, 8), M.lava, 0, 0.12, 0);
  addMesh(g, new THREE.CylinderGeometry(1.68, 1.82, 0.22, 8), M.lime, 0, 0.35, 0);
  addMesh(g, new THREE.BoxGeometry(1.36, 0.22, 1.36), M.lime, 0, 0.56, 0);
  addMesh(g, new THREE.BoxGeometry(1.06, 1.72, 1.06), M.limeTex, 0, 1.52, 0);
  addMesh(g, new THREE.BoxGeometry(1.26, 0.18, 1.26), M.lime, 0, 2.46, 0);
  const plaqueTex = makeSignTexture('GIOVANNI PACINI', '1796 – 1867 · COMPOSITORE');
  addMesh(
    g,
    new THREE.BoxGeometry(0.84, 0.34, 0.05),
    new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.45 }),
    0,
    1.56,
    0.54,
    false,
    false,
  );
  addMesh(g, new THREE.CylinderGeometry(0.32, 0.42, 0.24, 12), M.marble, 0, 2.66, 0);
  const torso = addMesh(g, new THREE.SphereGeometry(0.46, 14, 10), M.marble, 0, 3.06, 0);
  torso.scale.set(1.22, 0.92, 0.74);
  addMesh(g, new THREE.CylinderGeometry(0.14, 0.17, 0.24, 10), M.marble, 0, 3.44, 0);
  const head = addMesh(g, new THREE.SphereGeometry(0.24, 14, 12), M.marble, 0, 3.74, 0.02);
  head.scale.set(0.92, 1.14, 0.98);
  return g;
}

function buildChioscoPacini(M: PaciniMats): THREE.Group {
  const g = new THREE.Group();
  addMesh(g, new THREE.CylinderGeometry(2.55, 2.7, 0.2, 8), M.lava, 0, 0.1, 0);
  addMesh(g, new THREE.CylinderGeometry(2.22, 2.28, 1.12, 8), M.terracotta, 0, 0.76, 0);
  addMesh(g, new THREE.CylinderGeometry(2.48, 2.48, 0.1, 8), M.marble, 0, 1.36, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    addMesh(g, new THREE.CylinderGeometry(0.06, 0.07, 1.85, 6), M.iron, Math.cos(a) * 2.12, 2.32, Math.sin(a) * 2.12);
  }
  addMesh(g, new THREE.ConeGeometry(2.98, 1.18, 8), M.awningA, 0, 3.78, 0);
  addMesh(g, new THREE.CylinderGeometry(2.96, 3.04, 0.22, 8), M.awningB, 0, 3.16, 0);
  addMesh(g, new THREE.SphereGeometry(0.18, 10, 8), M.gold, 0, 4.42, 0);
  const signTex = makeSignTexture('CHIOSCO PACINI', 'SELTZ · MANDARINO · TAMARINDO', '#1b2733', '#ffd88a');
  addMesh(
    g,
    new THREE.BoxGeometry(2.45, 0.56, 0.08),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 }),
    0,
    2.94,
    -2.24,
    false,
    false,
  );
  return g;
}

function buildAlcalaFountain(M: PaciniMats): THREE.Group {
  const g = new THREE.Group();
  const r = GIARDINO_PACINI_LAYOUT.piazzaAlcala.fountainR;
  addMesh(g, new THREE.CylinderGeometry(r + 0.55, r + 0.75, 0.26, 28), M.lava, 0, 0.13, 0);
  addMesh(g, new THREE.CylinderGeometry(r, r + 0.18, 0.76, 28), M.limeTex, 0, 0.54, 0);
  addMesh(g, new THREE.CylinderGeometry(r - 0.34, r - 0.34, 0.14, 28), M.water, 0, 0.84, 0, false, true);
  addMesh(g, new THREE.CylinderGeometry(1.55, 1.85, 0.75, 16), M.lime, 0, 1.18, 0);
  addMesh(g, new THREE.CylinderGeometry(2.25, 0.85, 0.42, 20), M.marble, 0, 1.72, 0);
  addMesh(g, new THREE.CylinderGeometry(2.05, 2.05, 0.08, 20), M.water, 0, 1.94, 0, false, false);
  addMesh(g, new THREE.CylinderGeometry(0.56, 0.72, 1.25, 14), M.marble, 0, 2.55, 0);
  addMesh(g, new THREE.CylinderGeometry(1.18, 0.45, 0.32, 16), M.marble, 0, 3.22, 0);
  addMesh(g, new THREE.ConeGeometry(0.42, 1.55, 12), M.glass, 0, 4.12, 0, false, false);
  addMesh(g, new THREE.SphereGeometry(0.54, 12, 8), M.glass, 0, 4.78, 0, false, false);
  return g;
}

function buildTransitShelter(M: PaciniMats): THREE.Group {
  const g = new THREE.Group();
  addMesh(g, new THREE.BoxGeometry(2.1, 0.14, 7.6), M.lava, 0, 0.07, 0, false, true);
  for (const zp of [-3.3, 0, 3.3]) {
    addMesh(g, new THREE.CylinderGeometry(0.075, 0.09, 2.95, 8), M.iron, -0.78, 1.54, zp);
    addMesh(g, new THREE.CylinderGeometry(0.06, 0.07, 2.8, 8), M.iron, 0.68, 1.46, zp);
  }
  addMesh(g, new THREE.BoxGeometry(0.07, 2.15, 6.4), M.glass, -0.76, 1.55, 0, false, false);
  addMesh(g, new THREE.BoxGeometry(2.35, 0.12, 7.85), M.iron, 0.04, 3.02, 0);
  addMesh(g, new THREE.BoxGeometry(2.05, 0.06, 7.35), M.glass, 0.04, 3.09, 0, false, false);
  addMesh(g, new THREE.BoxGeometry(0.48, 0.08, 4.8), M.wood, -0.28, 0.56, 0);
  addMesh(g, new THREE.BoxGeometry(0.08, 0.44, 0.36), M.iron, -0.28, 0.32, -1.9);
  addMesh(g, new THREE.BoxGeometry(0.08, 0.44, 0.36), M.iron, -0.28, 0.32, 1.9);
  const signTex = makeSignTexture('AMTS · BORSELLINO', 'ALIBUS · LIBRINO · LUNGOMARE', '#142436', '#ffd166');
  addMesh(
    g,
    new THREE.BoxGeometry(0.12, 0.54, 1.95),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }),
    0.82,
    2.62,
    0,
    false,
    false,
  );
  return g;
}

/**
 * Curved 19th-Century Archi della Marina viaduct along ARCHI_MARINA_SPLINE_POINTS.
 * Only volcanic lava-stone piers receive colliders so Via Pardo, Giardino Pacini paths,
 * Fiume Amenano, Via Ionica, and Piazza Paolo Borsellino stay 100% passable underneath.
 */
function buildCurvedArchiDellaMarina(
  parent: THREE.Object3D,
  M: PaciniMats,
  colliders: OrientedAABB[],
): void {
  const baseY = GIARDINO_PACINI_BASE_Y;
  const springH = GIARDINO_PACINI_LAYOUT.archiMarina.springH;
  const depth = GIARDINO_PACINI_LAYOUT.archiMarina.depth;

  const curvePts = ARCHI_MARINA_SPLINE_POINTS.map(([x, z]) => new THREE.Vector3(x, baseY, z));
  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal', 0.4);
  const totalLen = curve.getLength();
  const refBayW = 14.8;
  const bayCount = Math.max(18, Math.round(totalLen / refBayW));
  const pierCount = bayCount + 1;
  const pierW = 2.4;

  const pierPositions: THREE.Vector3[] = [];

  const plinthGeo = new THREE.BoxGeometry(pierW + 0.36, 0.92, depth + 0.36);
  const pierGeo = new THREE.BoxGeometry(pierW, springH + 0.25, depth);
  const impostGeo = new THREE.BoxGeometry(pierW + 0.32, 0.3, depth + 0.32);

  for (let i = 0; i < pierCount; i++) {
    const u = i / bayCount;
    const pt = curve.getPointAt(u);
    const tan = curve.getTangentAt(u);
    const yaw = Math.atan2(-tan.z, tan.x);
    pierPositions.push(pt);

    const pGroup = new THREE.Group();
    pGroup.position.set(pt.x, baseY, pt.z);
    pGroup.rotation.y = yaw;
    addMesh(pGroup, plinthGeo, M.lava, 0, 0.46, 0);
    addMesh(pGroup, pierGeo, M.lava, 0, springH * 0.5, 0);
    addMesh(pGroup, impostGeo, M.lime, 0, springH + 0.08, 0);
    parent.add(pGroup);

    colliders.push(obbToCollider(makeOBB(pt.x, pt.z, pierW * 0.5 + 0.14, depth * 0.5 + 0.14, yaw)));
  }

  // Elliptical red-brick vaulted arch bays & upper dual-track railway deck connecting adjacent piers
  const refHalfW = refBayW * 0.5;
  const refArchRx = refHalfW - pierW * 0.5;
  const archRise = 4.25;
  const spandrelTopY = springH + archRise + 0.95; // ~10.0 m
  const spandrelH = spandrelTopY - springH;
  const keystoneGeo = new THREE.BoxGeometry(0.48, 0.78, depth + 0.24);

  const spandrelShape = new THREE.Shape();
  spandrelShape.moveTo(-refHalfW, 0);
  spandrelShape.lineTo(-refArchRx, 0);
  spandrelShape.absellipse(0, 0, refArchRx, archRise, Math.PI, 0, true, 0);
  spandrelShape.lineTo(refHalfW, 0);
  spandrelShape.lineTo(refHalfW, spandrelH);
  spandrelShape.lineTo(-refHalfW, spandrelH);
  spandrelShape.closePath();
  const canonicalSpandrelGeo = new THREE.ExtrudeGeometry(spandrelShape, {
    depth: depth - 0.08,
    bevelEnabled: false,
    curveSegments: 16,
  });
  canonicalSpandrelGeo.translate(0, 0, -(depth - 0.08) * 0.5);

  for (let i = 0; i < bayCount; i++) {
    const a = pierPositions[i];
    const b = pierPositions[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const chord = Math.hypot(dx, dz);
    const yaw = Math.atan2(-dz, dx);
    const mx = (a.x + b.x) * 0.5;
    const mz = (a.z + b.z) * 0.5;

    const bay = new THREE.Group();
    bay.position.set(mx, baseY, mz);
    bay.rotation.y = yaw;

    const sp = new THREE.Mesh(canonicalSpandrelGeo, M.brick);
    sp.position.set(0, springH, 0);
    sp.scale.set(chord / refBayW, 1, 1);
    sp.castShadow = true;
    sp.receiveShadow = true;
    bay.add(sp);

    addMesh(bay, keystoneGeo, M.lime, 0, springH + archRise + 0.24, 0);

    // Cornice, parapets, ballast & steel railway rails
    const deckLen = chord + 0.28;
    addMesh(bay, new THREE.BoxGeometry(deckLen, 0.36, depth + 0.52), M.lime, 0, spandrelTopY + 0.18, 0);
    addMesh(bay, new THREE.BoxGeometry(deckLen, 0.85, 0.32), M.lava, 0, spandrelTopY + 0.78, -depth * 0.5 - 0.08);
    addMesh(bay, new THREE.BoxGeometry(deckLen, 0.85, 0.32), M.lava, 0, spandrelTopY + 0.78, depth * 0.5 + 0.08);
    addMesh(bay, new THREE.BoxGeometry(deckLen, 0.18, depth), M.gravel, 0, spandrelTopY + 0.42, 0, false, true);
    addMesh(bay, new THREE.BoxGeometry(deckLen, 0.12, 0.1), M.iron, 0, spandrelTopY + 0.56, -0.72, false, false);
    addMesh(bay, new THREE.BoxGeometry(deckLen, 0.12, 0.1), M.iron, 0, spandrelTopY + 0.56, 0.72, false, false);

    parent.add(bay);
  }

  // Terminal masonry abutment & descending volcanic-stone ramp at Piazza San Francesco di Paola
  // bringing the elevated Archi della Marina rail deck smoothly down to ground-level coastal tracks.
  const rampCurve = new THREE.CatmullRomCurve3(
    ARCHI_TRANSITION_RAMP_POINTS.map(([x, z]) => new THREE.Vector3(x, baseY, z)),
    false,
    'centripetal',
    0.4,
  );
  const rampSteps = 10;
  const startDeckY = baseY + spandrelTopY + 0.36;
  const endDeckY = 0.28;
  for (let i = 0; i < rampSteps; i++) {
    const u0 = i / rampSteps;
    const u1 = (i + 1) / rampSteps;
    const p0 = rampCurve.getPointAt(u0);
    const p1 = rampCurve.getPointAt(u1);
    const dx = p1.x - p0.x;
    const dz = p1.z - p0.z;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.2) continue;
    const yaw = Math.atan2(-dz, dx);
    const mx = (p0.x + p1.x) * 0.5;
    const mz = (p0.z + p1.z) * 0.5;
    const topY = THREE.MathUtils.lerp(startDeckY, endDeckY, (u0 + u1) * 0.5);
    const wallH = Math.max(0.45, topY - 0.02);
    const rampW = THREE.MathUtils.lerp(depth + 0.5, 5.4, (u0 + u1) * 0.5);

    const seg = new THREE.Group();
    seg.position.set(mx, 0, mz);
    seg.rotation.y = yaw;

    addMesh(seg, new THREE.BoxGeometry(segLen + 0.25, wallH, rampW), M.lava, 0, wallH * 0.5, 0);
    addMesh(seg, new THREE.BoxGeometry(segLen + 0.28, 0.22, rampW + 0.32), M.lime, 0, topY + 0.04, 0);
    addMesh(seg, new THREE.BoxGeometry(segLen + 0.25, 0.14, rampW - 0.3), M.ballast, 0, topY + 0.18, 0, false, true);
    // Descending steel rail pair
    const pitch = Math.atan2(
      THREE.MathUtils.lerp(startDeckY, endDeckY, u1) - THREE.MathUtils.lerp(startDeckY, endDeckY, u0),
      segLen,
    );
    for (const rz of [-0.72, 0.72]) {
      const rail = addMesh(seg, new THREE.BoxGeometry(segLen + 0.28, 0.11, 0.09), M.railSteel, 0, topY + 0.28, rz, false, false);
      rail.rotation.z = pitch;
    }
    if (i < 6) {
      // Parapet shoulders tapering down on upper half of the abutment ramp
      const paraH = THREE.MathUtils.lerp(0.82, 0.35, i / 5);
      addMesh(seg, new THREE.BoxGeometry(segLen + 0.25, paraH, 0.3), M.lava, 0, topY + 0.14 + paraH * 0.5, -rampW * 0.5 + 0.12);
      addMesh(seg, new THREE.BoxGeometry(segLen + 0.25, paraH, 0.3), M.lava, 0, topY + 0.14 + paraH * 0.5, rampW * 0.5 - 0.12);
    }
    parent.add(seg);

    // Tight collider only on the elevated solid abutment body (clear of Via Dusmet & Piazza S. Francesco di Paola)
    if (wallH > 1.0) {
      colliders.push(obbToCollider(makeOBB(mx, mz, segLen * 0.5, rampW * 0.48, yaw)));
    }
  }
}

/**
 * Ground-level 3-track FS coastal railway corridor continuing from the Archi della Marina
 * terminal ramp behind Piazza dei Martiri della Libertà and Via VI Aprile into Stazione Centrale.
 * Includes crushed volcanic ballast, 3 parallel steel tracks with instanced concrete sleepers,
 * western lava-stone retaining wall + translucent frosted-glass acoustic barrier panels, and
 * galvanized steel FS catenary portals with overhead contact & messenger wires.
 */
function buildCoastalGroundRailway(
  parent: THREE.Object3D,
  M: PaciniMats,
  colliders: OrientedAABB[],
): void {
  const railCurve = new THREE.CatmullRomCurve3(
    COASTAL_RAILWAY_SPLINE_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    'centripetal',
    0.4,
  );
  const totalLen = railCurve.getLength();
  const segCount = Math.max(40, Math.round(totalLen / 10));
  const trackOffsets = [-3.5, 0.0, 3.5]; // 3 parallel FS tracks
  const corridorW = 11.8;
  const wallOffsetW = -corridorW * 0.5 - 0.25; // Strictly on western (Via VI Aprile) edge of tracks

  // Pre-sample centerline points & frames (tangent = forward, left = west toward Via VI Aprile)
  const pts: THREE.Vector3[] = [];
  const tans: THREE.Vector3[] = [];
  const lefts: THREE.Vector3[] = [];
  for (let i = 0; i <= segCount; i++) {
    const u = i / segCount;
    const pt = railCurve.getPointAt(u);
    const tan = railCurve.getTangentAt(u).setY(0).normalize();
    // Moving NE (+x, -z): left (west/inland toward Piazza dei Martiri & Via VI Aprile) = (tan.z, 0, -tan.x)
    const left = new THREE.Vector3(tan.z, 0, -tan.x).normalize();
    pts.push(pt);
    tans.push(tan);
    lefts.push(left);
  }

  // 1. Continuous crushed volcanic ballast bed, 6 steel rails, and western lava-stone retaining wall
  for (let i = 0; i < segCount; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.2) continue;
    const mx = (a.x + b.x) * 0.5;
    const mz = (a.z + b.z) * 0.5;
    const yaw = Math.atan2(-dz, dx);

    const seg = new THREE.Group();
    seg.position.set(mx, 0, mz);
    seg.rotation.y = yaw;

    // Sloped volcanic ballast bed
    addMesh(seg, new THREE.BoxGeometry(segLen + 0.35, 0.26, corridorW), M.ballast, 0, 0.13, 0, false, true);
    // Low eastern coastal shoulder curb
    addMesh(seg, new THREE.BoxGeometry(segLen + 0.35, 0.38, 0.42), M.lava, 0, 0.19, corridorW * 0.5 + 0.1, false, true);

    // 3 parallel tracks (6 crisp steel rail ribbons)
    for (const tz of trackOffsets) {
      addMesh(seg, new THREE.BoxGeometry(segLen + 0.32, 0.1, 0.085), M.railSteel, 0, 0.34, tz - 0.72, false, false);
      addMesh(seg, new THREE.BoxGeometry(segLen + 0.32, 0.1, 0.085), M.railSteel, 0, 0.34, tz + 0.72, false, false);
    }

    // Western road-facing lava-stone retaining wall + concrete coping (matching Street View `image_e0b710a0.png`)
    addMesh(seg, new THREE.BoxGeometry(segLen + 0.32, 0.96, 0.42), M.lava, 0, 0.48, wallOffsetW, true, true);
    addMesh(seg, new THREE.BoxGeometry(segLen + 0.34, 0.12, 0.5), M.lime, 0, 1.0, wallOffsetW, false, true);
    // Top galvanized rail along acoustic glass wall
    addMesh(seg, new THREE.BoxGeometry(segLen + 0.32, 0.08, 0.09), M.galvSteel, 0, 3.02, wallOffsetW, false, false);

    parent.add(seg);

    // Tight OBB collider strictly along the western retaining wall (keeps Via VI Aprile 100% wide open!)
    const leftDir = lefts[i].clone().add(lefts[i + 1]).normalize();
    const wx = mx + leftDir.x * (-wallOffsetW);
    const wz = mz + leftDir.z * (-wallOffsetW);
    colliders.push(obbToCollider(makeOBB(wx, wz, segLen * 0.5, 0.28, yaw)));
  }

  // 2. Instanced concrete sleepers across all 3 tracks
  const sleeperSpacing = 1.25;
  const sleeperSteps = Math.floor(totalLen / sleeperSpacing);
  const sleeperGeo = new THREE.BoxGeometry(0.24, 0.08, 2.28);
  const sleeperInst = new THREE.InstancedMesh(sleeperGeo, M.sleeper, sleeperSteps * trackOffsets.length);
  sleeperInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let si = 0;
  for (let i = 0; i < sleeperSteps; i++) {
    const u = (i + 0.5) / sleeperSteps;
    const pt = railCurve.getPointAt(u);
    const tan = railCurve.getTangentAt(u).setY(0).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const yaw = Math.atan2(-tan.z, tan.x);
    for (const tz of trackOffsets) {
      dummy.position.set(pt.x + right.x * tz, 0.27, pt.z + right.z * tz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sleeperInst.setMatrixAt(si++, dummy.matrix);
    }
  }
  sleeperInst.instanceMatrix.needsUpdate = true;
  sleeperInst.computeBoundingSphere();
  parent.add(sleeperInst);

  // 3. Instanced galvanized steel H-posts & translucent frosted-glass acoustic barrier panels
  const panelSpan = 4.2;
  const panelCount = Math.max(12, Math.floor(totalLen / panelSpan));
  const postGeo = new THREE.BoxGeometry(0.12, 2.1, 0.14);
  const glassGeo = new THREE.BoxGeometry(panelSpan - 0.16, 1.92, 0.045);
  const postInst = new THREE.InstancedMesh(postGeo, M.galvSteel, panelCount + 1);
  const glassInst = new THREE.InstancedMesh(glassGeo, M.acousticGlass, panelCount);
  postInst.castShadow = true;

  for (let i = 0; i <= panelCount; i++) {
    const u = i / panelCount;
    const pt = railCurve.getPointAt(u);
    const tan = railCurve.getTangentAt(u).setY(0).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const yaw = Math.atan2(-tan.z, tan.x);
    dummy.position.set(pt.x + right.x * wallOffsetW, 2.02, pt.z + right.z * wallOffsetW);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < panelCount; i++) {
    const u0 = i / panelCount;
    const u1 = (i + 1) / panelCount;
    const p0 = railCurve.getPointAt(u0);
    const p1 = railCurve.getPointAt(u1);
    const dx = p1.x - p0.x;
    const dz = p1.z - p0.z;
    const segLen = Math.hypot(dx, dz);
    const tan = new THREE.Vector3(dx, 0, dz).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const yaw = Math.atan2(-dz, dx);
    dummy.position.set(
      (p0.x + p1.x) * 0.5 + right.x * wallOffsetW,
      2.02,
      (p0.z + p1.z) * 0.5 + right.z * wallOffsetW,
    );
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(Math.max(0.2, (segLen - 0.14) / (panelSpan - 0.16)), 1, 1);
    dummy.updateMatrix();
    glassInst.setMatrixAt(i, dummy.matrix);
  }
  postInst.instanceMatrix.needsUpdate = true;
  glassInst.instanceMatrix.needsUpdate = true;
  postInst.computeBoundingSphere();
  glassInst.computeBoundingSphere();
  parent.add(postInst, glassInst);

  // 4. Galvanized FS Catenary Portals (masts + cross-beams + overhead contact & messenger wires)
  const portalSpacing = 34.0;
  const portalCount = Math.max(8, Math.floor(totalLen / portalSpacing));
  const mastH = 7.45;
  const portalHalfSpan = corridorW * 0.5 + 0.35;
  const mastGeo = new THREE.BoxGeometry(0.22, mastH, 0.22);
  const crossBeamGeo = new THREE.BoxGeometry(0.18, 0.22, portalHalfSpan * 2 + 0.4);
  const mastInst = new THREE.InstancedMesh(mastGeo, M.galvSteel, (portalCount + 1) * 2);
  const beamInst = new THREE.InstancedMesh(crossBeamGeo, M.galvSteel, portalCount + 1);
  mastInst.castShadow = true;

  const portalCenters: { pt: THREE.Vector3; right: THREE.Vector3 }[] = [];
  let mi = 0;
  for (let i = 0; i <= portalCount; i++) {
    const u = i / portalCount;
    const pt = railCurve.getPointAt(u);
    const tan = railCurve.getTangentAt(u).setY(0).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const yaw = Math.atan2(-tan.z, tan.x);
    portalCenters.push({ pt, right });

    for (const side of [-portalHalfSpan, portalHalfSpan]) {
      dummy.position.set(pt.x + right.x * side, mastH * 0.5, pt.z + right.z * side);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mastInst.setMatrixAt(mi++, dummy.matrix);
    }

    dummy.position.set(pt.x, mastH - 0.32, pt.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    beamInst.setMatrixAt(i, dummy.matrix);
  }
  mastInst.instanceMatrix.needsUpdate = true;
  beamInst.instanceMatrix.needsUpdate = true;
  mastInst.computeBoundingSphere();
  beamInst.computeBoundingSphere();
  parent.add(mastInst, beamInst);

  // Continuous overhead contact wires (y = 5.75m) & messenger wires (y = 6.75m) over all 3 tracks
  for (let i = 0; i < portalCenters.length - 1; i++) {
    const p0 = portalCenters[i];
    const p1 = portalCenters[i + 1];
    for (const tz of trackOffsets) {
      const ax = p0.pt.x + p0.right.x * tz;
      const az = p0.pt.z + p0.right.z * tz;
      const bx = p1.pt.x + p1.right.x * tz;
      const bz = p1.pt.z + p1.right.z * tz;
      const span = Math.hypot(bx - ax, bz - az);
      if (span < 0.5) continue;
      addOrientedSegment(parent, new THREE.BoxGeometry(0.045, 0.045, span), M.wireDark, ax, az, bx, bz, 5.75, false, false);
      addOrientedSegment(parent, new THREE.BoxGeometry(0.035, 0.035, span), M.wireDark, ax, az, bx, bz, 6.72, false, false);
    }
  }
}

function addInstancedGroves(
  parent: THREE.Object3D,
  M: PaciniMats,
  ficusSpots: readonly [number, number, number][],
  palmSpots: readonly [number, number, number][],
  cypressSpots: readonly [number, number, number][],
  baseY: number,
  circles: { x: number; z: number; r: number }[],
) {
  const dummy = new THREE.Object3D();

  const natureCol = getActiveCityNatureCollector();

  if (ficusSpots.length > 0) {
    if (natureCol) {
      ficusSpots.forEach(([x, z, s], i) => {
        const fam = i % 3 === 0 ? 'twisted' : 'broadleaf';
        natureCol.addTreeByHeight(fam, x, baseY, z, (fam === 'twisted' ? 9.4 : 7.6) * s, i * 1.1, i * 3.1 + x);
        circles.push({ x, z, r: 0.55 * s });
      });
    } else {
      const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.38, 3.6, 8), M.trunk, ficusSpots.length);
      const crownInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.65, 1), M.foliageDeep, ficusSpots.length);
      const subCrownInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.95, 1), M.foliageBright, ficusSpots.length);
      trunkInst.castShadow = crownInst.castShadow = subCrownInst.castShadow = true;
      crownInst.receiveShadow = subCrownInst.receiveShadow = true;
      ficusSpots.forEach(([x, z, s], i) => {
        dummy.position.set(x, baseY + 1.8 * s, z);
        dummy.rotation.set(0, i * 1.1, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, baseY + 4.4 * s, z);
        dummy.scale.set(1.25 * s, 0.74 * s, 1.25 * s);
        dummy.updateMatrix();
        crownInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x + 0.7 * s, baseY + 5.1 * s, z - 0.5 * s);
        dummy.scale.set(1.05 * s, 0.68 * s, 1.05 * s);
        dummy.updateMatrix();
        subCrownInst.setMatrixAt(i, dummy.matrix);

        circles.push({ x, z, r: 0.55 * s });
      });
      trunkInst.instanceMatrix.needsUpdate = true;
      crownInst.instanceMatrix.needsUpdate = true;
      subCrownInst.instanceMatrix.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      crownInst.computeBoundingSphere();
      subCrownInst.computeBoundingSphere();
      parent.add(trunkInst, crownInst, subCrownInst);
    }
  }

  if (palmSpots.length > 0) {
    if (natureCol) {
      palmSpots.forEach(([x, z, s], i) => {
        natureCol.addTreeByHeight('palm', x, baseY, z, 8.6 * s, i * 1.35 + 0.4, i * 2.71 + x);
        circles.push({ x, z, r: 0.48 * s });
      });
    } else {
      const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.34, 6.2, 8), M.trunk, palmSpots.length);
      const heartInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.46, 1), M.trunk, palmSpots.length);
      const frondGeo = new THREE.BoxGeometry(0.34, 0.05, 2.75);
      frondGeo.translate(0, 0, 1.32);
      const frondInst = new THREE.InstancedMesh(frondGeo, M.foliagePalm, palmSpots.length * 14);
      trunkInst.castShadow = frondInst.castShadow = true;
      let fi = 0;
      palmSpots.forEach(([x, z, s], i) => {
        dummy.position.set(x, baseY + 3.1 * s, z);
        dummy.rotation.set(0, i * 0.7, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, baseY + 6.2 * s, z);
        dummy.scale.set(s, 0.85 * s, s);
        dummy.updateMatrix();
        heartInst.setMatrixAt(i, dummy.matrix);

        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + i * 0.35;
          dummy.position.set(x, baseY + 6.18 * s, z);
          dummy.rotation.set(0.32, a, 0);
          dummy.scale.set(s, s, s * 1.05);
          dummy.updateMatrix();
          frondInst.setMatrixAt(fi++, dummy.matrix);
        }
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + i * 0.35 + 0.3;
          dummy.position.set(x, baseY + 6.38 * s, z);
          dummy.rotation.set(-0.28, a, 0);
          dummy.scale.set(s * 0.88, s, s * 0.84);
          dummy.updateMatrix();
          frondInst.setMatrixAt(fi++, dummy.matrix);
        }

        circles.push({ x, z, r: 0.48 * s });
      });
      trunkInst.instanceMatrix.needsUpdate = true;
      heartInst.instanceMatrix.needsUpdate = true;
      frondInst.instanceMatrix.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      heartInst.computeBoundingSphere();
      frondInst.computeBoundingSphere();
      parent.add(trunkInst, heartInst, frondInst);
    }
  }

  if (cypressSpots.length > 0) {
    if (natureCol) {
      cypressSpots.forEach(([x, z, s], i) => {
        natureCol.addTreeByHeight('pine', x, baseY, z, 8.2 * s, i * 1.4, i * 2.3 + z, 0xd4ebd0);
        circles.push({ x, z, r: 0.36 * s });
      });
    } else {
      const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.22, 2.2, 6), M.trunk, cypressSpots.length);
      const coneInst = new THREE.InstancedMesh(new THREE.ConeGeometry(1.05, 6.8, 8), M.foliageDeep, cypressSpots.length);
      coneInst.castShadow = true;
      cypressSpots.forEach(([x, z, s], i) => {
        dummy.position.set(x, baseY + 1.1 * s, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, baseY + 4.9 * s, z);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        coneInst.setMatrixAt(i, dummy.matrix);

        circles.push({ x, z, r: 0.36 * s });
      });
      trunkInst.instanceMatrix.needsUpdate = true;
      coneInst.instanceMatrix.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      coneInst.computeBoundingSphere();
      parent.add(trunkInst, coneInst);
    }
  }
}

/**
 * Mounts the 1:1 world-space Giardino Pacini, curved Archi della Marina viaduct,
 * and Piazza Paolo Borsellino (Piazza Alcalà) 3D architectural ensemble directly over
 * their real OSM polygons without invading surrounding arterial streets.
 */
export function buildGiardinoPaciniAndAlcalaEnsemble(
  parent: THREE.Object3D,
  colliders: OrientedAABB[],
  circles: { x: number; z: number; r: number }[],
): void {
  const M = createPaciniMaterials();
  const rng = mulberry32(202607);
  const pk = GIARDINO_PACINI_LAYOUT.park;
  const pa = GIARDINO_PACINI_LAYOUT.piazzaAlcala;

  const root = new THREE.Group();
  root.name = 'GiardinoPaciniPiazzaBorsellinoEnsemble';

  // ============================================================================
  // PART 1: GIARDINO PACINI (Exact 39-vertex WAY 5029615 in 1:1 World Space)
  // ============================================================================
  const parkSlabGeo = extrudeWorldPolygon(GIARDINO_PACINI_POLYGON, pk.baseY);
  addMesh(root, parkSlabGeo, M.gravel, 0, 0, 0, false, true);

  // Inner terraced Mediterranean grass polygon scaled gently inside perimeter path
  const parkCentroid = polygonCentroid2D(GIARDINO_PACINI_POLYGON);
  const innerGrassPoly = scalePolygonAboutCenter(GIARDINO_PACINI_POLYGON, 0.84, parkCentroid);
  addMesh(root, extrudeWorldPolygon(innerGrassPoly, 0.032), M.grass, 0, pk.baseY, 0, false, true);

  // Travertine diagonal promenades linking Via Dusmet gate, Piazzetta Pacini, Ponticello & Via Ionica
  const pathMat = M.limeTex;
  const walkLines: readonly [Point2D, Point2D, number][] = [
    [[86.0, 56.0], PACINI_PIAZZETTA_CENTER, 4.6],
    [[34.0, 114.0], PACINI_PIAZZETTA_CENTER, 3.8],
    [PACINI_PIAZZETTA_CENTER, [PONTICELLO_BRIDGE.x - 1.5, PONTICELLO_BRIDGE.z - 0.5], 4.2],
    [[PONTICELLO_BRIDGE.x + 1.5, PONTICELLO_BRIDGE.z + 0.5], [98.0, 126.0], 3.8],
    [PACINI_PIAZZETTA_CENTER, [104.0, 110.0], 4.0],
  ];
  for (const [p0, p1, w] of walkLines) {
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    addOrientedSegment(
      root,
      new THREE.BoxGeometry(w, 0.036, len),
      pathMat,
      p0[0],
      p0[1],
      p1[0],
      p1[1],
      pk.baseY + 0.018,
      false,
      true,
    );
  }

  // Iconic Circular Central Piazzetta & Busto di Giovanni Pacini
  const [px, pz] = PACINI_PIAZZETTA_CENTER;
  addMesh(root, new THREE.CylinderGeometry(pk.piazzettaR, pk.piazzettaR + 0.18, 0.048, 32), M.limeTex, px, pk.baseY + 0.024, pz, false, true);
  const ring = addMesh(
    root,
    new THREE.RingGeometry(pk.piazzettaR - 0.55, pk.piazzettaR - 0.12, 32),
    M.lava,
    px,
    pk.baseY + 0.052,
    pz,
    false,
    true,
  );
  ring.rotation.x = -Math.PI / 2;

  const bust = buildPaciniBustMonument(M);
  bust.position.set(px, pk.baseY + 0.045, pz);
  bust.rotation.y = 0.25;
  root.add(bust);
  circles.push({ x: px, z: pz, r: 2.35 });

  // Open-air Fiume Amenano stone-lined canal along AMENANO_CANAL_POINTS + Ponticello bridge
  const bridgePt: Point2D = [PONTICELLO_BRIDGE.x, PONTICELLO_BRIDGE.z];
  for (let i = 0; i < AMENANO_CANAL_POINTS.length - 1; i++) {
    const a = AMENANO_CANAL_POINTS[i];
    const b = AMENANO_CANAL_POINTS[i + 1];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    addOrientedSegment(root, new THREE.BoxGeometry(3.2, 0.06, segLen + 0.3), M.water, a[0], a[1], b[0], b[1], 0.04, false, true);

    // Split stone embankments & colliders cleanly across Ponticello bridge [74.0, 130.6]
    const midBridgeDist = Math.hypot((a[0] + b[0]) * 0.5 - bridgePt[0], (a[1] + b[1]) * 0.5 - bridgePt[1]);
    const dx = (b[0] - a[0]) / segLen;
    const dz = (b[1] - a[1]) / segLen;
    const nx = -dz;
    const nz = dx;
    const ang = Math.atan2(b[0] - a[0], b[1] - a[1]);

    if (midBridgeDist < 12.5) {
      // Sub-segment north of Ponticello (stop 2.6m before bridge center)
      const bridgeStartLen = Math.max(0, Math.hypot(bridgePt[0] - a[0], bridgePt[1] - a[1]) - 2.6);
      if (bridgeStartLen > 0.8) {
        const ax1 = a[0] + dx * bridgeStartLen;
        const az1 = a[1] + dz * bridgeStartLen;
        for (const sgn of [-1, 1]) {
          addOrientedSegment(
            root,
            new THREE.BoxGeometry(0.54, 0.58, bridgeStartLen),
            M.lava,
            a[0] + nx * 1.85 * sgn,
            a[1] + nz * 1.85 * sgn,
            ax1 + nx * 1.85 * sgn,
            az1 + nz * 1.85 * sgn,
            pk.baseY + 0.22,
          );
        }
        colliders.push(obbToCollider(makeOBB((a[0] + ax1) * 0.5, (a[1] + az1) * 0.5, 1.75, bridgeStartLen * 0.5, ang)));
      }
    } else {
      for (const sgn of [-1, 1]) {
        addOrientedSegment(
          root,
          new THREE.BoxGeometry(0.54, 0.58, segLen),
          M.lava,
          a[0] + nx * 1.85 * sgn,
          a[1] + nz * 1.85 * sgn,
          b[0] + nx * 1.85 * sgn,
          b[1] + nz * 1.85 * sgn,
          pk.baseY + 0.22,
        );
      }
      colliders.push(obbToCollider(makeOBB((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, 1.75, segLen * 0.5, ang)));
    }
  }

  // Arched volcanic-stone river portal vaults at north & south Amenano canal ends
  for (const idx of [0, AMENANO_CANAL_POINTS.length - 1]) {
    const pt = AMENANO_CANAL_POINTS[idx];
    const next = idx === 0 ? AMENANO_CANAL_POINTS[1] : AMENANO_CANAL_POINTS[idx - 1];
    const yaw = Math.atan2(next[0] - pt[0], next[1] - pt[1]);
    const portal = new THREE.Group();
    portal.position.set(pt[0], pk.baseY, pt[1]);
    portal.rotation.y = yaw;
    addMesh(portal, new THREE.BoxGeometry(4.8, 1.45, 1.4), M.lava, 0, 0.7, 0);
    addMesh(portal, new THREE.BoxGeometry(5.1, 0.18, 1.55), M.lime, 0, 1.48, 0);
    root.add(portal);
  }

  // Passable Arched Pedestrian Ponticello sull'Amenano (matches giardinoPaciniGroundHeight!)
  const brSpan = PONTICELLO_BRIDGE.span;
  const brWidth = PONTICELLO_BRIDGE.width;
  const brHalfS = brSpan * 0.5;
  const segs = 12;
  const deckShape = new THREE.Shape();
  deckShape.moveTo(-brHalfS, 0);
  for (let i = 0; i <= segs; i++) {
    const u = -1 + (2 * i) / segs;
    deckShape.lineTo(u * brHalfS, PONTICELLO_BRIDGE.peakDeltaY * (1 - u * u) + 0.04);
  }
  deckShape.lineTo(brHalfS, 0);
  deckShape.lineTo(1.75, 0);
  deckShape.absarc(0, -0.45, 1.82, 0.28, Math.PI - 0.28, false);
  deckShape.closePath();
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: brWidth, bevelEnabled: false });
  deckGeo.translate(0, 0, -brWidth * 0.5);

  const railShape = new THREE.Shape();
  railShape.moveTo(-brHalfS, 0.04);
  for (let i = 0; i <= segs; i++) {
    const u = -1 + (2 * i) / segs;
    railShape.lineTo(u * brHalfS, PONTICELLO_BRIDGE.peakDeltaY * (1 - u * u) + 0.88);
  }
  for (let i = segs; i >= 0; i--) {
    const u = -1 + (2 * i) / segs;
    railShape.lineTo(u * brHalfS, PONTICELLO_BRIDGE.peakDeltaY * (1 - u * u) + 0.04);
  }
  railShape.closePath();
  const railGeo = new THREE.ExtrudeGeometry(railShape, { depth: 0.24, bevelEnabled: false });
  railGeo.translate(0, 0, -0.12);

  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(PONTICELLO_BRIDGE.x, pk.baseY, PONTICELLO_BRIDGE.z);
  bridgeGroup.rotation.y = PONTICELLO_BRIDGE.yaw;
  addMesh(bridgeGroup, deckGeo, M.limeTex, 0, 0, 0);
  addMesh(bridgeGroup, railGeo, M.lime, 0, 0, -brWidth * 0.5 + 0.14);
  addMesh(bridgeGroup, railGeo, M.lime, 0, 0, brWidth * 0.5 - 0.14);
  root.add(bridgeGroup);

  // Chiosco Pacini near Via Dusmet edge & carved stone Fontanella
  const chiosco = buildChioscoPacini(M);
  chiosco.position.set(CHIOSCO_DUSMET_POS[0], pk.baseY, CHIOSCO_DUSMET_POS[1]);
  chiosco.rotation.y = -0.38;
  root.add(chiosco);
  circles.push({ x: CHIOSCO_DUSMET_POS[0], z: CHIOSCO_DUSMET_POS[1], r: 2.65 });

  const fontanella = new THREE.Group();
  fontanella.position.set(60.5, pk.baseY, 120.5);
  addMesh(fontanella, new THREE.CylinderGeometry(0.76, 0.92, 0.56, 12), M.lava, 0, 0.28, 0);
  addMesh(fontanella, new THREE.CylinderGeometry(0.62, 0.62, 0.08, 12), M.water, 0, 0.55, 0, false, false);
  addMesh(fontanella, new THREE.CylinderGeometry(0.2, 0.26, 1.35, 10), M.lime, 0, 1.05, 0);
  addMesh(fontanella, new THREE.SphereGeometry(0.24, 10, 8), M.lime, 0, 1.82, 0);
  root.add(fontanella);
  circles.push({ x: 60.5, z: 120.5, r: 0.95 });

  // Manicured raised flowerbeds inside Giardino Pacini polygon
  const aiuolaSpecs: readonly [number, number, number, number, number][] = [
    [43.5, 95.5, 6.8, 9.5, 0.35],
    [59.0, 91.5, 6.2, 7.8, -0.25],
    [85.5, 93.0, 9.0, 10.5, -0.35],
    [87.5, 118.5, 8.2, 9.2, 0.22],
    [118.0, 53.0, 9.5, 7.2, -0.45],
    [57.0, 128.0, 6.5, 7.5, 0.32],
  ];
  for (const [ax, az, aw, ad, ayaw] of aiuolaSpecs) {
    if (pointInPolygon2D(ax, az, GIARDINO_PACINI_POLYGON)) {
      addFlowerAiuola(root, M, ax, az, aw, ad, ayaw, pk.baseY, rng);
    }
  }

  // Historic perimeter wrought-iron fence along real WAY 5029615 edges with 4 open gates
  const gateAnchors: readonly [number, number, string][] = [
    [88.0, 54.0, 'Via Dusmet'],
    [33.5, 114.5, 'Via Pardo'],
    [104.5, 114.5, 'Via Ionica'],
    [84.5, 144.0, 'Via Lavandaie'],
  ];
  const insetFencePoly = scalePolygonAboutCenter(GIARDINO_PACINI_POLYGON, 0.985, parkCentroid);
  for (let i = 0; i < insetFencePoly.length; i++) {
    const a = insetFencePoly[i];
    const b = insetFencePoly[(i + 1) % insetFencePoly.length];
    const mx = (a[0] + b[0]) * 0.5;
    const mz = (a[1] + b[1]) * 0.5;
    const nearGate = gateAnchors.some(([gx, gz]) => Math.hypot(mx - gx, mz - gz) < 6.8);
    if (!nearGate) {
      addFenceSpan(root, M, a[0], a[1], b[0], b[1], pk.baseY, colliders);
    }
  }

  // Park benches & 5-globe Catanese streetlamps around Piazzetta Pacini & walkways
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const bx = px + Math.cos(a) * (pk.piazzettaR - 1.35);
    const bz = pz + Math.sin(a) * (pk.piazzettaR - 1.35);
    addParkBench(root, M, bx, pk.baseY + 0.04, bz, -a + Math.PI / 2);
  }
  for (const [lx, lz] of [
    [45.5, 102.5],
    [60.5, 102.5],
    [79.5, 68.5],
    [94.5, 62.5],
    [68.0, 125.0],
    [82.0, 128.0],
    [96.0, 112.0],
  ] as const) {
    if (pointInPolygon2D(lx, lz, GIARDINO_PACINI_POLYGON)) {
      addFiveGlobeLamp(root, M, lx, pk.baseY, lz);
    }
  }

  // ============================================================================
  // PART 2: CURVED ARCHI DELLA MARINA VIADUCT + GROUND-LEVEL COASTAL RAILWAY
  // ============================================================================
  buildCurvedArchiDellaMarina(root, M, colliders);
  buildCoastalGroundRailway(root, M, colliders);

  // ============================================================================
  // PART 3: PIAZZA PAOLO BORSELLINO / PIAZZA ALCALÀ (Exact Trapezoid East of Ionica)
  // ============================================================================
  const borsellinoGeo = extrudeWorldPolygon(PIAZZA_BORSELLINO_POLYGON, pa.baseY);
  addMesh(root, borsellinoGeo, M.basaltTex, 0, 0, 0, false, true);

  // Inner Sicilian limestone pedestrian apron inset inside Piazza Paolo Borsellino
  const borsellinoCenter = polygonCentroid2D(PIAZZA_BORSELLINO_POLYGON);
  const innerPlazaApron = scalePolygonAboutCenter(PIAZZA_BORSELLINO_POLYGON, 0.72, borsellinoCenter);
  addMesh(root, extrudeWorldPolygon(innerPlazaApron, 0.032), M.limeTex, 0, pa.baseY, 0, false, true);

  // Iconic Circular Fontana di Piazza Alcalà
  const [fx, fz] = BORSELLINO_FOUNTAIN_CENTER;
  const fRing = addMesh(
    root,
    new THREE.RingGeometry(pa.fountainR + 0.85, pa.fountainR + 3.4, 36),
    M.lava,
    fx,
    pa.baseY + 0.036,
    fz,
    false,
    true,
  );
  fRing.rotation.x = -Math.PI / 2;

  const alcalaFountain = buildAlcalaFountain(M);
  alcalaFountain.position.set(fx, pa.baseY + 0.02, fz);
  root.add(alcalaFountain);
  circles.push({ x: fx, z: fz, r: pa.fountainR + 0.65 });

  // AMTS Historic Transit Shelters tucked neatly along the eastern boarding bay
  for (const [sx, sz, sYaw] of [
    [159.0, 92.0, Math.PI],
    [159.0, 112.0, Math.PI],
    [158.0, 146.0, Math.PI],
  ] as const) {
    if (pointInPolygon2D(sx, sz, PIAZZA_BORSELLINO_POLYGON)) {
      const shelter = buildTransitShelter(M);
      shelter.position.set(sx, pa.baseY + 0.03, sz);
      shelter.rotation.y = sYaw;
      root.add(shelter);
      colliders.push(obbToCollider(makeOBB(sx + 0.75, sz, 0.42, 3.8, sYaw)));
    }
  }

  // Carved Limestone Civic Stele "PIAZZA ALCALÀ · PAOLO BORSELLINO"
  const steleX = 128.5;
  const steleZ = 118.5;
  const stele = new THREE.Group();
  stele.position.set(steleX, pa.baseY + 0.03, steleZ);
  stele.rotation.y = -0.35;
  addMesh(stele, new THREE.BoxGeometry(2.55, 0.34, 1.05), M.lava, 0, 0.17, 0);
  addMesh(stele, new THREE.BoxGeometry(2.25, 2.05, 0.62), M.limeTex, 0, 1.36, 0);
  addMesh(stele, new THREE.BoxGeometry(2.42, 0.2, 0.78), M.lime, 0, 2.48, 0);
  const alcalaSignTex = makeSignTexture('PIAZZA ALCALÀ', 'PIAZZA PAOLO BORSELLINO · CATANIA');
  addMesh(
    stele,
    new THREE.BoxGeometry(1.96, 0.72, 0.06),
    new THREE.MeshStandardMaterial({ map: alcalaSignTex, roughness: 0.44 }),
    0,
    1.56,
    0.32,
    false,
    false,
  );
  root.add(stele);
  colliders.push(obbToCollider(makeOBB(steleX, steleZ, 1.3, 0.6, -0.35)));

  // Raised Lava-Stone Palm Planters, Benches & 5-Globe Lamps inside Piazza Paolo Borsellino
  const borsellinoPlanters: readonly [number, number][] = [
    [144.0, 84.5],
    [140.0, 102.0],
    [138.0, 140.5],
    [152.5, 160.0],
  ];
  const planterOuterGeo = new THREE.BoxGeometry(2.5, 0.56, 2.5);
  const planterSoilGeo = new THREE.BoxGeometry(2.0, 0.52, 2.0);
  for (const [plx, plz] of borsellinoPlanters) {
    if (!pointInPolygon2D(plx, plz, PIAZZA_BORSELLINO_POLYGON)) continue;
    addMesh(root, planterOuterGeo, M.lava, plx, pa.baseY + 0.28, plz);
    addMesh(root, planterSoilGeo, M.soil, plx, pa.baseY + 0.32, plz, false, true);
    circles.push({ x: plx, z: plz, r: 1.4 });
  }

  for (const [bx, bz, rot] of [
    [146.5, 92.0, 0],
    [141.5, 118.0, Math.PI * 0.5],
    [154.0, 128.0, -Math.PI * 0.5],
  ] as const) {
    addParkBench(root, M, bx, pa.baseY + 0.03, bz, rot);
  }
  for (const [lx, lz] of [
    [148.0, 80.5],
    [134.5, 112.0],
    [158.0, 126.0],
    [146.0, 152.0],
  ] as const) {
    addFiveGlobeLamp(root, M, lx, pa.baseY + 0.02, lz);
  }

  // ============================================================================
  // PART 4: INSTANCED MEDITERRANEAN FLORA (Strictly Inside Real Park & Planters)
  // ============================================================================
  const ficusCandidates: readonly [number, number, number][] = [
    [34.5, 96.5, 1.08],
    [46.5, 122.0, 1.12],
    [60.0, 82.0, 1.05],
    [62.5, 134.0, 1.1],
    [82.0, 102.0, 1.14],
    [88.5, 136.0, 1.06],
    [98.0, 86.0, 1.12],
    [116.0, 56.0, 1.05],
    [132.0, 44.0, 1.08],
  ];
  const ficusSpots = ficusCandidates.filter(([tx, tz]) => pointInPolygon2D(tx, tz, GIARDINO_PACINI_POLYGON));

  const palmCandidates: readonly [number, number, number][] = [
    [40.0, 106.0, 1.04],
    [64.5, 106.0, 1.06],
    [94.0, 124.0, 1.02],
    [108.0, 62.0, 1.04],
    [144.0, 34.0, 1.02],
  ];
  const palmSpots: [number, number, number][] = [
    ...palmCandidates.filter(([tx, tz]) => pointInPolygon2D(tx, tz, GIARDINO_PACINI_POLYGON)),
    ...borsellinoPlanters
      .filter(([tx, tz]) => pointInPolygon2D(tx, tz, PIAZZA_BORSELLINO_POLYGON))
      .map(([tx, tz], idx): [number, number, number] => [tx, tz, 0.98 + (idx % 3) * 0.06]),
  ];

  const cypressCandidates: readonly [number, number, number][] = [
    [52.5, 76.0, 1.02],
    [76.0, 118.0, 0.98],
    [98.0, 134.0, 1.04],
    [126.0, 50.0, 1.0],
  ];
  const cypressSpots = cypressCandidates.filter(([tx, tz]) => pointInPolygon2D(tx, tz, GIARDINO_PACINI_POLYGON));

  addInstancedGroves(root, M, ficusSpots, palmSpots, cypressSpots, pk.baseY, circles);

  parent.add(root);
}
