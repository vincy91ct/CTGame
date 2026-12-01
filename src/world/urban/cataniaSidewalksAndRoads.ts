import * as THREE from 'three';
import { segmentWidthAt, isPointOnPolylineRoad } from '../streetPolylines';
import { isPointInHeroZone, isPointInLandmarkZone } from '../cataniaMasks';
import { getTargetUrbanCorridors, isPointInlandOfSea } from './cataniaCorridors';
import {
  getBasolatoLavicoMaterial,
  getCrosswalkOverlayMaterial,
  getDrainGrateMaterial,
  getLavaCurbMaterial,
  getLimestoneSidewalkMaterial,
  getLavaSidewalkMaterial,
} from './cataniaMaterials';

/**
 * Modular Catania `roads` & `sidewalks` builder:
 * - Authentic Basolato Lavico PBR paving (#222426 - #2d3033, roughness 0.75-0.85,
 *   staggered basalt blocks + Sobel normal map) on all historic-center arteries.
 * - Raised pedestrian sidewalks in light Syracuse limestone / dark lava stone.
 * - Beveled dark volcanic lava curbs (THREE.InstancedMesh) flanking every target street.
 * - Crisp polygon-offset pedestrian crosswalks at major junctions (THREE.InstancedMesh).
 * - Cast-iron stormwater drain grates / caditoie along curb gutters (THREE.InstancedMesh).
 *
 * Strictly skips Hero Corridor OBBs & Landmark Precinct OBBs so existing plazas
 * (Duomo, Università, Stesicoro, Villa Bellini, Corso Italia, monuments) remain untouched.
 */

interface TransformItem {
  x: number;
  y: number;
  z: number;
  yaw: number;
  sx: number;
  sy: number;
  sz: number;
}

interface RibbonBuf {
  pos: number[];
  norm: number[];
  uv: number[];
}

function makeRibbonBuf(): RibbonBuf {
  return { pos: [], norm: [], uv: [] };
}

function pushQuad(
  buf: RibbonBuf,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
  dx: number,
  dy: number,
  dz: number,
  u0: number,
  v0: number,
  u1: number,
  v1: number,
) {
  // Two upward-facing CCW triangles (a -> b -> c) and (a -> c -> d)
  buf.pos.push(
    ax, ay, az,
    bx, by, bz,
    cx, cy, cz,
    ax, ay, az,
    cx, cy, cz,
    dx, dy, dz,
  );
  for (let i = 0; i < 6; i++) buf.norm.push(0, 1, 0);
  buf.uv.push(
    u0, v0,
    u0, v1,
    u1, v1,
    u0, v0,
    u1, v1,
    u1, v0,
  );
}

function buildRibbonMesh(
  buf: RibbonBuf,
  mat: THREE.Material,
  name: string,
): THREE.Mesh | null {
  if (buf.pos.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

function buildInstanced(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  items: TransformItem[],
  name: string,
  receiveShadow = true,
  castShadow = false,
): THREE.InstancedMesh | null {
  if (items.length === 0) return null;
  const inst = new THREE.InstancedMesh(geo, mat, items.length);
  inst.name = name;
  inst.receiveShadow = receiveShadow;
  inst.castShadow = castShadow;
  const mat4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    pos.set(it.x, it.y, it.z);
    quat.setFromAxisAngle(up, it.yaw);
    scl.set(it.sx, it.sy, it.sz);
    mat4.compose(pos, quat, scl);
    inst.setMatrixAt(i, mat4);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  return inst;
}

/** Create a subtle beveled volcanic lava curb profile (chamfered top edge along Z). */
function createBeveledCurbGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hw = 0.15;
  const h = 0.19;
  const bevel = 0.045;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, h - bevel);
  shape.lineTo(hw - bevel, h);
  shape.lineTo(-hw + bevel, h);
  shape.lineTo(-hw, h - bevel);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.0,
    bevelEnabled: false,
    steps: 1,
  });
  geo.translate(0, 0, -0.5);
  geo.computeVertexNormals();
  return geo;
}

export interface CataniaRoadsAndSidewalksHandle {
  group: THREE.Group;
  stats: {
    basolatoSegments: number;
    curbInstances: number;
    crosswalkInstances: number;
    drainGrateInstances: number;
  };
}

export function buildCataniaSidewalksAndRoads(_isSoftwareGl = false): CataniaRoadsAndSidewalksHandle {
  const group = new THREE.Group();
  group.name = 'catania-urban-roads-and-sidewalks';

  const corridors = getTargetUrbanCorridors();
  const basolatoBuf = makeRibbonBuf();
  const limestoneWalkBuf = makeRibbonBuf();
  const lavaWalkBuf = makeRibbonBuf();

  const curbs: TransformItem[] = [];
  const crosswalks: TransformItem[] = [];
  const drainGrates: TransformItem[] = [];
  const seenCrosswalkCells = new Set<string>();

  let basolatoSegments = 0;

  for (const cor of corridors) {
    const pts = cor.poly.points;
    const isHistoric = cor.style === 'historic';
    const isLungomare = cor.style === 'lungomare';
    const sidewalkW = isHistoric ? 2.1 : 2.6;
    let distAcc = 0;

    for (let s = 0; s < pts.length - 1; s++) {
      const [x1, z1] = pts[s];
      const [x2, z2] = pts[s + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 1.5) continue;

      const ux = dx / segLen;
      const uz = dz / segLen;
      // Right-hand perpendicular in XZ plane
      const rx = -uz;
      const rz = ux;
      const yaw = Math.atan2(ux, uz);
      const roadW = segmentWidthAt(cor.poly, s);
      const hw = roadW * 0.5;

      // 1. Basolato Lavico PBR overlay on historic arteries (subdivided every ~10 m to clip cleanly at Hero/Landmark edges)
      if (cor.basolatoPaving) {
        const subSteps = Math.max(1, Math.ceil(segLen / 10.0));
        const subLen = segLen / subSteps;
        for (let k = 0; k < subSteps; k++) {
          const t0 = k / subSteps;
          const t1 = (k + 1) / subSteps;
          const mx = x1 + dx * ((t0 + t1) * 0.5);
          const mz = z1 + dz * ((t0 + t1) * 0.5);
          if (isPointInHeroZone(mx, mz, 1.0) || isPointInLandmarkZone(mx, mz, 1.0)) continue;

          const ax = x1 + dx * t0;
          const az = z1 + dz * t0;
          const bx = x1 + dx * t1;
          const bz = z1 + dz * t1;

          const yBas = 0.078;
          const u0 = 0;
          const u1 = roadW / 2.8;
          const v0 = (distAcc + k * subLen) / 2.8;
          const v1 = (distAcc + (k + 1) * subLen) / 2.8;

          // CCW upward facing: left-start -> left-end -> right-end -> right-start
          pushQuad(
            basolatoBuf,
            ax - rx * hw, yBas, az - rz * hw,
            bx - rx * hw, yBas, bz - rz * hw,
            bx + rx * hw, yBas, bz + rz * hw,
            ax + rx * hw, yBas, az + rz * hw,
            u0, v0, u1, v1,
          );
          basolatoSegments++;
        }
      }

      // 2. Pedestrian Crosswalks near segment ends (junction approaches)
      if (segLen >= 18.0) {
        const endOffsets = [6.2, segLen - 6.2];
        for (const off of endOffsets) {
          const cx = x1 + ux * off;
          const cz = z1 + uz * off;
          if (!isLungomare && (isPointInHeroZone(cx, cz, 1.5) || isPointInLandmarkZone(cx, cz, 1.5))) {
            continue;
          }
          const cellKey = `${Math.round(cx / 14)},${Math.round(cz / 14)}`;
          if (seenCrosswalkCells.has(cellKey)) continue;
          seenCrosswalkCells.add(cellKey);

          crosswalks.push({
            x: cx,
            y: isLungomare ? 0.092 : 0.090,
            z: cz,
            yaw,
            sx: Math.max(3.2, roadW - 1.1),
            sy: 1,
            sz: 3.1,
          });
        }
      }

      // 3. Raised Sidewalk ribbons + Beveled Volcanic Lava Curbs + Cast-Iron Drain Grates (Caditoie)
      // Skip Lungomare sidewalks because Lungomare already has its bespoke volcanic basalt promenade
      if (!isLungomare) {
        const curbStep = 3.2;
        const steps = Math.max(1, Math.floor((segLen - 8.0) / curbStep));
        const startOff = 4.2;

        for (const side of [-1, 1] as const) {
          // On Viale Africa, skip east side curb/sidewalk where railway/Ciminiere apron sits close
          if (cor.id === 'est_viale_africa' && side === 1) continue;

          for (let k = 0; k < steps; k++) {
            const d0 = startOff + k * curbStep;
            const d1 = Math.min(segLen - 4.2, d0 + curbStep);
            const len = d1 - d0;
            if (len < 1.2) continue;

            const dMid = (d0 + d1) * 0.5;
            const curbLat = hw + 0.16;
            const walkCenterLat = hw + 0.30 + sidewalkW * 0.5;

            const cx = x1 + ux * dMid + rx * (side * curbLat);
            const cz = z1 + uz * dMid + rz * (side * curbLat);
            const wx = x1 + ux * dMid + rx * (side * walkCenterLat);
            const wz = z1 + uz * dMid + rz * (side * walkCenterLat);

            if (
              !isPointInlandOfSea(wx, wz, 6.0) ||
              isPointInHeroZone(cx, cz, 1.2) ||
              isPointInLandmarkZone(cx, cz, 1.2) ||
              isPointOnPolylineRoad(wx, wz, 0.25)
            ) {
              continue;
            }

            // Beveled dark volcanic lava curb segment
            curbs.push({
              x: cx,
              y: 0.02,
              z: cz,
              yaw,
              sx: 1.0,
              sy: 1.0,
              sz: len - 0.04,
            });

            // Raised pedestrian sidewalk slab (light limestone in modern/wide streets, alternating lava/limestone in historic center)
            const walkBuf = isHistoric && (k % 5 === 0) ? lavaWalkBuf : limestoneWalkBuf;
            const innerLat = hw + 0.30;
            const outerLat = hw + 0.30 + sidewalkW;
            const p0x = x1 + ux * d0;
            const p0z = z1 + uz * d0;
            const p1x = x1 + ux * d1;
            const p1z = z1 + uz * d1;
            const yWalk = 0.20;

            const in0x = p0x + rx * (side * innerLat);
            const in0z = p0z + rz * (side * innerLat);
            const out0x = p0x + rx * (side * outerLat);
            const out0z = p0z + rz * (side * outerLat);
            const in1x = p1x + rx * (side * innerLat);
            const in1z = p1z + rz * (side * innerLat);
            const out1x = p1x + rx * (side * outerLat);
            const out1z = p1z + rz * (side * outerLat);

            const v0 = (distAcc + d0) / 2.2;
            const v1 = (distAcc + d1) / 2.2;
            if (side === 1) {
              pushQuad(walkBuf, in0x, yWalk, in0z, in1x, yWalk, in1z, out1x, yWalk, out1z, out0x, yWalk, out0z, 0, v0, 1, v1);
            } else {
              pushQuad(walkBuf, out0x, yWalk, out0z, out1x, yWalk, out1z, in1x, yWalk, in1z, in0x, yWalk, in0z, 0, v0, 1, v1);
            }

            // Cast-iron drain grate (caditoia) every ~32 m flush with the curb gutter
            if (k % 10 === 4) {
              const gx = x1 + ux * dMid + rx * (side * (hw - 0.32));
              const gz = z1 + uz * dMid + rz * (side * (hw - 0.32));
              drainGrates.push({
                x: gx,
                y: 0.086,
                z: gz,
                yaw,
                sx: 0.44,
                sy: 0.025,
                sz: 0.62,
              });
            }
          }
        }
      }

      distAcc += segLen;
    }
  }

  const basolatoMesh = buildRibbonMesh(basolatoBuf, getBasolatoLavicoMaterial(true), 'catania-basolato-lavico-roads');
  if (basolatoMesh) group.add(basolatoMesh);

  const limestoneWalkMesh = buildRibbonMesh(limestoneWalkBuf, getLimestoneSidewalkMaterial(), 'catania-limestone-sidewalks');
  if (limestoneWalkMesh) group.add(limestoneWalkMesh);

  const lavaWalkMesh = buildRibbonMesh(lavaWalkBuf, getLavaSidewalkMaterial(), 'catania-lava-sidewalks');
  if (lavaWalkMesh) group.add(lavaWalkMesh);

  const curbInst = buildInstanced(
    createBeveledCurbGeometry(),
    getLavaCurbMaterial(),
    curbs,
    'catania-beveled-lava-curbs',
    true,
    false,
  );
  if (curbInst) group.add(curbInst);

  const crossGeo = new THREE.PlaneGeometry(1, 1);
  crossGeo.rotateX(-Math.PI / 2);
  const crossInst = buildInstanced(
    crossGeo,
    getCrosswalkOverlayMaterial(),
    crosswalks,
    'catania-urban-crosswalks',
    true,
    false,
  );
  if (crossInst) group.add(crossInst);

  const grateInst = buildInstanced(
    new THREE.BoxGeometry(1, 1, 1),
    getDrainGrateMaterial(),
    drainGrates,
    'catania-cast-iron-drain-grates',
    true,
    false,
  );
  if (grateInst) group.add(grateInst);

  return {
    group,
    stats: {
      basolatoSegments,
      curbInstances: curbs.length,
      crosswalkInstances: crosswalks.length,
      drainGrateInstances: drainGrates.length,
    },
  };
}
