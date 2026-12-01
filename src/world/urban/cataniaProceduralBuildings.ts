import * as THREE from 'three';
import { mulberry32 } from '../../utils';
import type { AABB } from '../City';
import { rectIntersectsAnyPolyline, segmentWidthAt } from '../streetPolylines';
import {
  makeOBB,
  obbIntersectsOBB,
  obbToAABB,
  type OBBData,
} from '../orientedFrame';
import {
  getTargetUrbanCorridors,
  isOrientedFootprintOutsideProtectedZones,
} from './cataniaCorridors';
import {
  getBaroquePlasterMaterials,
  getLimestoneTrimMaterial,
  getSicilianShutterMaterials,
  getWroughtIronMaterial,
  getLavaCurbMaterial,
} from './cataniaMaterials';

/**
 * Modular Catania `procedural_buildings` builder:
 * Generates continuous 3-5 story Sicilian Baroque / 19th-century palazzo street curtains
 * (`cortina edilizia continua`, zero gaps between adjacent lots) flanking all historic center
 * arteries and Viale Africa (west/inland side).
 *
 * Architectural grammar (inspired by `threejs-procedural-buildings-and-cities`):
 * - Warm Sicilian plaster palette (#d8c39e, #e6d5b8, #d9b8a9, #cfd2d4) in 4 InstancedMesh pools
 * - Dark volcanic basalt plinth & arched commercial portals at ground level
 * - White Syracuse limestone (#f0ede6, roughness 0.70) projecting cornices, pilasters & brackets
 * - Protruding piano-nobile & upper-floor balconies with dark wrought-iron railings
 *   (#1f2226, metalness 0.80, roughness 0.40) via InstancedMesh
 * - Paired Sicilian shutters (`persiane alla siciliana`, #243b2c & #5a3d28) via InstancedMesh
 *
 * Strictly enforces ZERO overlaps against Hero OBBs, Monument Precincts, Road Polylines,
 * Ionian Sea coastline, and every other generated curtain building via exact OBB SAT tests.
 */

export interface CurtainLotSpec {
  cx: number;
  cz: number;
  /** Width parallel to the street frontage (local X) */
  lotW: number;
  /** Depth perpendicular to the street frontage (local Z) */
  lotD: number;
  /** Total height (3-5 stories: 11.2 - 17.6 m) */
  height: number;
  floors: number;
  /** World yaw aligning local +Z toward the street */
  yaw: number;
  /** 0..3 index into CATANIA_PBR_SPEC.plasterPalette */
  paletteIdx: number;
  /** 0 = Sicilian dark green shutters, 1 = wood brown shutters */
  shutterIdx: 0 | 1;
  corridorId: string;
}

interface InstanceTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
  sx: number;
  sy: number;
  sz: number;
}

/**
 * Pure Three.js-free deterministic lot planner for Catania continuous street curtains.
 * Exported separately so unit tests can audit zero overlaps & architectural floor counts in Node.
 */
export function planCataniaCurtainLots(): CurtainLotSpec[] {
  const corridors = getTargetUrbanCorridors();
  const rng = mulberry32(20260418);
  const lots: CurtainLotSpec[] = [];

  // Spatial hash of already-placed curtain OBBs (cell = 32 m) for O(1) pairwise overlap rejection
  const CELL = 32;
  const grid = new Map<string, OBBData[]>();
  const addObbToGrid = (obb: OBBData) => {
    const aabb = obbToAABB(obb);
    const gx0 = Math.floor(aabb.minX / CELL);
    const gx1 = Math.floor(aabb.maxX / CELL);
    const gz0 = Math.floor(aabb.minZ / CELL);
    const gz1 = Math.floor(aabb.maxZ / CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const key = `${gx},${gz}`;
        let list = grid.get(key);
        if (!list) {
          list = [];
          grid.set(key, list);
        }
        list.push(obb);
      }
    }
  };
  const collidesPlacedCurtain = (obb: OBBData): boolean => {
    const aabb = obbToAABB(obb);
    const gx0 = Math.floor((aabb.minX - 1) / CELL);
    const gx1 = Math.floor((aabb.maxX + 1) / CELL);
    const gz0 = Math.floor((aabb.minZ - 1) / CELL);
    const gz1 = Math.floor((aabb.maxZ + 1) / CELL);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const list = grid.get(`${gx},${gz}`);
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          if (obbIntersectsOBB(obb, list[i], 0.15)) return true;
        }
      }
    }
    return false;
  };

  for (const cor of corridors) {
    if (!cor.buildCurtains) continue;
    const pts = cor.poly.points;
    const isHistoric = cor.style === 'historic';
    const sidewalkW = isHistoric ? 2.3 : 2.8;

    for (let s = 0; s < pts.length - 1; s++) {
      const [x1, z1] = pts[s];
      const [x2, z2] = pts[s + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 18.0) continue;

      const ux = dx / segLen;
      const uz = dz / segLen;
      const rx = -uz;
      const rz = ux;
      const roadW = segmentWidthAt(cor.poly, s);
      const hw = roadW * 0.5;

      const sides: (-1 | 1)[] =
        cor.curtainSide === 'west' ? [-1] : cor.curtainSide === 'east' ? [1] : [-1, 1];

      for (const side of sides) {
        // Continuous curtain along segment leaving junction setbacks (9.5 m) at both ends
        const usableStart = 9.5;
        const usableEnd = segLen - 9.5;
        let cursor = usableStart;

        // Facade faces toward the street: outward street normal = (-side * rx, -side * rz)
        const faceNx = -side * rx;
        const faceNz = -side * rz;
        // Three.js rotation.y where local +Z points along (faceNx, faceNz)
        const yaw = Math.atan2(faceNx, faceNz);

        while (cursor + 10.0 <= usableEnd) {
          const remaining = usableEnd - cursor;
          const lotW = remaining < 18.5 ? remaining : 11.5 + rng() * 5.0;
          const lotD = isHistoric ? 9.5 + rng() * 2.8 : 11.0 + rng() * 3.2;
          const floors = isHistoric
            ? (3 + Math.floor(rng() * 3)) // 3..5 stories
            : (4 + Math.floor(rng() * 2)); // 4..5 stories
          const height = 3.8 + (floors - 1) * 3.35; // Tall ground floor + noble floors

          const dMid = cursor + lotW * 0.5;
          const centerLat = hw + sidewalkW + lotD * 0.5;
          const cx = x1 + ux * dMid + rx * (side * centerLat);
          const cz = z1 + uz * dMid + rz * (side * centerLat);

          // Advance cursor seamlessly (0 m gap = cortina edilizia continua!)
          cursor += lotW;

          // Validate zero overlap with Hero zones, Monuments, Sea, and ALL Roads
          if (!isOrientedFootprintOutsideProtectedZones(cx, cz, lotW, lotD, yaw, 2.2)) {
            continue;
          }
          const obb = makeOBB(cx, cz, lotW * 0.5, lotD * 0.5, yaw);
          const aabb = obbToAABB(obb);
          const aabbW = aabb.maxX - aabb.minX;
          const aabbD = aabb.maxZ - aabb.minZ;
          if (rectIntersectsAnyPolyline(cx, cz, aabbW, aabbD, 1.8)) {
            continue;
          }
          if (collidesPlacedCurtain(obb)) {
            continue;
          }

          addObbToGrid(obb);
          lots.push({
            cx,
            cz,
            lotW,
            lotD,
            height,
            floors,
            yaw,
            paletteIdx: Math.floor(rng() * 4),
            shutterIdx: rng() < 0.65 ? 0 : 1,
            corridorId: cor.id,
          });
        }
      }
    }
  }

  return lots;
}

function createInstancedBoxes(
  items: InstanceTransform[],
  mat: THREE.Material,
  name: string,
  castShadow: boolean,
  receiveShadow: boolean,
): THREE.InstancedMesh | null {
  if (items.length === 0) return null;
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const inst = new THREE.InstancedMesh(geo, mat, items.length);
  inst.name = name;
  inst.castShadow = castShadow;
  inst.receiveShadow = receiveShadow;

  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    pos.set(it.x, it.y, it.z);
    quat.setFromAxisAngle(up, it.yaw);
    scl.set(it.sx, it.sy, it.sz);
    m4.compose(pos, quat, scl);
    inst.setMatrixAt(i, m4);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  return inst;
}

export interface CataniaProceduralBuildingsHandle {
  group: THREE.Group;
  facadeMats: THREE.MeshStandardMaterial[];
  lotCount: number;
  balconyCount: number;
  shutterCount: number;
}

/**
 * Builds all continuous Sicilian Baroque / 19th-century palazzo street curtains using
 * batched THREE.InstancedMesh pools and registers exact oriented colliders into `colliders`.
 */
export function buildCataniaProceduralBuildings(
  colliders: AABB[],
  isSoftwareGl = false,
): CataniaProceduralBuildingsHandle {
  const group = new THREE.Group();
  group.name = 'catania-procedural-baroque-curtains';

  const lots = planCataniaCurtainLots();
  const plasterMats = getBaroquePlasterMaterials();
  const limestoneMat = getLimestoneTrimMaterial();
  const ironMat = getWroughtIronMaterial();
  const shutterMats = getSicilianShutterMaterials();
  const lavaPlinthMat = getLavaCurbMaterial();
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x8f664b, // Warm Sicilian terracotta roof tiles
    roughness: 0.86,
    metalness: 0.02,
  });

  const bodyBuckets: InstanceTransform[][] = [[], [], [], []];
  const plinths: InstanceTransform[] = [];
  const limestoneTrims: InstanceTransform[] = []; // Cornices, stringcourses, balcony slabs & brackets
  const roofs: InstanceTransform[] = [];
  const ironRailings: InstanceTransform[] = [];
  const shutterBuckets: [InstanceTransform[], InstanceTransform[]] = [[], []];

  let balconyCount = 0;
  let shutterCount = 0;

  for (const lot of lots) {
    const cosY = Math.cos(lot.yaw);
    const sinY = Math.sin(lot.yaw);
    // Transform building-local (lx, ly, lz) -> world (x, y, z)
    // With Three.js rotation.y = yaw:
    //   worldX = cx + lx * cosY + lz * sinY
    //   worldZ = cz - lx * sinY + lz * cosY
    const toWorld = (lx: number, ly: number, lz: number): [number, number, number] => [
      lot.cx + lx * cosY + lz * sinY,
      ly,
      lot.cz - lx * sinY + lz * cosY,
    ];

    const baseY = 0.20;
    const h = lot.height;
    const hw = lot.lotW * 0.5;
    const hd = lot.lotD * 0.5;

    // 1. Main Palazzo Mass
    bodyBuckets[lot.paletteIdx].push({
      x: lot.cx,
      y: baseY + h * 0.5,
      z: lot.cz,
      yaw: lot.yaw,
      sx: lot.lotW,
      sy: h,
      sz: lot.lotD,
    });

    // 2. Dark Volcanic Lava Ground-Floor Base Plinth (zoccolatura lavica)
    plinths.push({
      x: lot.cx,
      y: baseY + 0.52,
      z: lot.cz,
      yaw: lot.yaw,
      sx: lot.lotW + 0.14,
      sy: 1.04,
      sz: lot.lotD + 0.14,
    });

    // 3. Syracuse White Limestone Projecting Roof Cornice (cornicione) + Terracotta Roof Cap
    limestoneTrims.push({
      x: lot.cx,
      y: baseY + h + 0.24,
      z: lot.cz,
      yaw: lot.yaw,
      sx: lot.lotW + 0.65,
      sy: 0.48,
      sz: lot.lotD + 0.65,
    });
    roofs.push({
      x: lot.cx,
      y: baseY + h + 0.56,
      z: lot.cz,
      yaw: lot.yaw,
      sx: Math.max(2, lot.lotW - 0.6),
      sy: 0.24,
      sz: Math.max(2, lot.lotD - 0.6),
    });

    // 4. Limestone Horizontal Stringcourse (marcapiano) above ground floor + corner pilasters (lesene)
    const [sxM, syM, szM] = toWorld(0, baseY + 3.85, hd + 0.08);
    limestoneTrims.push({
      x: sxM,
      y: syM,
      z: szM,
      yaw: lot.yaw,
      sx: lot.lotW + 0.18,
      sy: 0.26,
      sz: 0.22,
    });
    for (const side of [-1, 1]) {
      const [px, py, pz] = toWorld(side * (hw - 0.28), baseY + h * 0.5, hd + 0.06);
      limestoneTrims.push({
        x: px,
        y: py,
        z: pz,
        yaw: lot.yaw,
        sx: 0.54,
        sy: h,
        sz: 0.16,
      });
    }

    // 5. Protruding Sicilian Balconies (slab + twin limestone brackets + dark wrought-iron railing)
    //    and Paired Sicilian Shutters (`persiane alla siciliana`) on every upper floor bay
    const bays = Math.max(2, Math.min(4, Math.round(lot.lotW / 3.9)));
    const baySpan = (lot.lotW - 1.6) / bays;
    const balcW = Math.min(2.35, baySpan * 0.64);
    const balcD = 0.88;

    for (let fl = 1; fl < lot.floors; fl++) {
      const floorY = baseY + 3.8 + (fl - 1) * 3.35;
      const winH = 2.15;
      const winW = Math.min(1.18, balcW * 0.54);

      for (let b = 0; b < bays; b++) {
        const lx = -hw + 0.8 + (b + 0.5) * baySpan;

        // Balcony limestone slab protruding onto street (+Z)
        const [bx, by, bz] = toWorld(lx, floorY + 0.09, hd + balcD * 0.5);
        limestoneTrims.push({
          x: bx,
          y: by,
          z: bz,
          yaw: lot.yaw,
          sx: balcW,
          sy: 0.18,
          sz: balcD,
        });

        // Twin carved limestone scroll brackets (mensole) under balcony slab
        for (const side of [-1, 1]) {
          const [kx, ky, kz] = toWorld(lx + side * (balcW * 0.34), floorY - 0.22, hd + balcD * 0.36);
          limestoneTrims.push({
            x: kx,
            y: ky,
            z: kz,
            yaw: lot.yaw,
            sx: 0.18,
            sy: 0.44,
            sz: balcD * 0.68,
          });
        }

        // Dark wrought-iron railing (front rail + top handrail + side returns + central balusters)
        const railH = 0.96;
        const [rxF, ryF, rzF] = toWorld(lx, floorY + 0.18 + railH * 0.5, hd + balcD - 0.05);
        ironRailings.push({
          x: rxF,
          y: ryF,
          z: rzF,
          yaw: lot.yaw,
          sx: balcW - 0.06,
          sy: 0.06,
          sz: 0.06,
        });
        const [rxTop, ryTop, rzTop] = toWorld(lx, floorY + 0.18 + railH, hd + balcD - 0.05);
        ironRailings.push({
          x: rxTop,
          y: ryTop,
          z: rzTop,
          yaw: lot.yaw,
          sx: balcW,
          sy: 0.07,
          sz: 0.07,
        });
        // Vertical wrought-iron pickets (3 posts per balcony for clean silhouette & low instance count)
        for (const pOff of [-0.46, 0, 0.46]) {
          const [vx, vy, vz] = toWorld(lx + pOff * balcW, floorY + 0.18 + railH * 0.5, hd + balcD - 0.05);
          ironRailings.push({
            x: vx,
            y: vy,
            z: vz,
            yaw: lot.yaw,
            sx: 0.055,
            sy: railH,
            sz: 0.055,
          });
        }
        // Left & right side return rails
        for (const side of [-1, 1]) {
          const [srx, sry, srz] = toWorld(lx + side * (balcW * 0.48), floorY + 0.18 + railH * 0.5, hd + balcD * 0.5);
          ironRailings.push({
            x: srx,
            y: sry,
            z: srz,
            yaw: lot.yaw,
            sx: 0.05,
            sy: railH,
            sz: balcD - 0.06,
          });
        }
        balconyCount++;

        // Paired Sicilian Shutters (`persiane alla siciliana`) flanking the balcony door
        const shutterW = winW * 0.42;
        for (const side of [-1, 1]) {
          const [shx, shy, shz] = toWorld(
            lx + side * (winW * 0.5 + shutterW * 0.48),
            floorY + 0.22 + winH * 0.5,
            hd + 0.06,
          );
          shutterBuckets[lot.shutterIdx].push({
            x: shx,
            y: shy,
            z: shz,
            yaw: lot.yaw,
            sx: shutterW,
            sy: winH,
            sz: 0.08,
          });
          shutterCount++;
        }
      }
    }

    // 6. Register exact oriented OBB collider into City.ts
    const obb = makeOBB(lot.cx, lot.cz, hw, hd, lot.yaw);
    const aabb = obbToAABB(obb);
    colliders.push({
      minX: aabb.minX,
      maxX: aabb.maxX,
      minZ: aabb.minZ,
      maxZ: aabb.maxZ,
      obb,
    });
  }

  const castBodyShadows = !isSoftwareGl;
  for (let p = 0; p < 4; p++) {
    const inst = createInstancedBoxes(
      bodyBuckets[p],
      plasterMats[p],
      `catania-baroque-curtain-plaster-${p}`,
      castBodyShadows,
      true,
    );
    if (inst) group.add(inst);
  }

  const plinthInst = createInstancedBoxes(plinths, lavaPlinthMat, 'catania-baroque-lava-plinths', false, true);
  if (plinthInst) group.add(plinthInst);

  const trimInst = createInstancedBoxes(limestoneTrims, limestoneMat, 'catania-baroque-limestone-trim', false, true);
  if (trimInst) group.add(trimInst);

  const roofInst = createInstancedBoxes(roofs, roofMat, 'catania-baroque-terracotta-roofs', false, true);
  if (roofInst) group.add(roofInst);

  const railInst = createInstancedBoxes(ironRailings, ironMat, 'catania-baroque-wrought-iron-railings', false, false);
  if (railInst) group.add(railInst);

  for (let s = 0; s < 2; s++) {
    const shInst = createInstancedBoxes(
      shutterBuckets[s],
      shutterMats[s],
      `catania-sicilian-shutters-${s === 0 ? 'green' : 'wood'}`,
      false,
      true,
    );
    if (shInst) group.add(shInst);
  }

  return {
    group,
    facadeMats: plasterMats,
    lotCount: lots.length,
    balconyCount,
    shutterCount,
  };
}
