import * as THREE from 'three';
import type { CircleCollider } from '../City';
import {
  STREET_PROPS_KIT,
  generateCataniaStreetPlacements,
  type StreetPropPlacement,
} from './streetPropsKit';
import {
  getLavaCurbMaterial,
  getModernPoleMaterial,
  getWroughtIronMaterial,
} from './cataniaMaterials';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

/**
 * Pure procedural Three.js street props & Catania urban vegetation renderer
 * (zero external `.glb`/`.png`, inspired by `StarKnightt/night-street` and `hec-ovi/urbe-streets`).
 *
 * Every prop type is composed of multi-part procedural geometries batched into shared
 * `THREE.InstancedMesh` pools with `computeBoundingSphere()` for 60 fps and full Software WebGL parity.
 *
 * Includes:
 * - Historic dark cast-iron streetlamps with warm night-emissive lanterns (historic center)
 * - Modern curved-arm LED streetlamps (Viale Africa, Lungomare, wide boulevards)
 * - 3-aspect procedural traffic lights at major junctions
 * - Lava-stone & timber urban benches, bollards, U-loop bike racks, vertical street signs,
 *   and wrought-iron hanging shop signs
 * - Catania street trees: aranci amari (bitter oranges with fruit accents), lecci (holm oaks),
 *   platani (plane trees), and coastal/boulevard palme (palms) with ±15% organic scale & color tinting.
 */

interface InstItem {
  x: number;
  y: number;
  z: number;
  yaw: number;
  rx?: number;
  rz?: number;
  sx: number;
  sy: number;
  sz: number;
  color?: THREE.Color;
}

function addInstancedPool(
  parent: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  items: InstItem[],
  name: string,
  castShadow = false,
  receiveShadow = true,
): THREE.InstancedMesh | null {
  if (items.length === 0) return null;
  const inst = new THREE.InstancedMesh(geo, mat, items.length);
  inst.name = name;
  inst.castShadow = castShadow;
  inst.receiveShadow = receiveShadow;

  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const euler = new THREE.Euler();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  let hasColors = false;

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    pos.set(it.x, it.y, it.z);
    euler.set(it.rx ?? 0, it.yaw, it.rz ?? 0, 'YXZ');
    quat.setFromEuler(euler);
    scl.set(it.sx, it.sy, it.sz);
    m4.compose(pos, quat, scl);
    inst.setMatrixAt(i, m4);
    if (it.color) {
      inst.setColorAt(i, it.color);
      hasColors = true;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (hasColors && inst.instanceColor) {
    inst.instanceColor.needsUpdate = true;
  }
  inst.computeBoundingSphere();
  parent.add(inst);
  return inst;
}

function localOffset(
  p: StreetPropPlacement,
  lx: number,
  ly: number,
  lz: number,
): [number, number, number] {
  const c = Math.cos(p.yaw);
  const s = Math.sin(p.yaw);
  return [
    p.x + lx * c + lz * s,
    ly,
    p.z - lx * s + lz * c,
  ];
}

export interface CataniaStreetPropsHandle {
  group: THREE.Group;
  lampMats: THREE.MeshStandardMaterial[];
  propCount: number;
}

export function buildCataniaStreetProps(
  circles: CircleCollider[],
  getGroundHeight: (x: number, z: number) => number,
  isSoftwareGl = false,
): CataniaStreetPropsHandle {
  const group = new THREE.Group();
  group.name = 'catania-urban-street-props';

  const placements = generateCataniaStreetPlacements();

  // Shared materials
  const ironMat = getWroughtIronMaterial();
  const modernPoleMat = getModernPoleMaterial();
  const lavaMat = getLavaCurbMaterial();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4a2e, roughness: 0.78, metalness: 0.04 });
  const signBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4e89, roughness: 0.45, metalness: 0.25 });
  const signCreamMat = new THREE.MeshStandardMaterial({ color: 0xede6d6, roughness: 0.65, metalness: 0.08 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x564132, roughness: 0.92, metalness: 0.0 });
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x765d46, roughness: 0.92, metalness: 0.0 });
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, // Tinted per-instance via setColorAt
    roughness: 0.88,
    metalness: 0.0,
  });
  const fruitMat = new THREE.MeshStandardMaterial({ color: 0xe67e22, roughness: 0.52, metalness: 0.04 });

  // Warm night-emissive lantern materials (automatically matched by City.ts isWarmLampMat!)
  const classicLanternMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: new THREE.Color(0xffb858),
    emissiveIntensity: 1.85,
    roughness: 0.25,
    metalness: 0.05,
  });
  const modernLedMat = new THREE.MeshStandardMaterial({
    color: 0xf8f5eb,
    emissive: new THREE.Color(0xffe0a8),
    emissiveIntensity: 1.75,
    roughness: 0.22,
    metalness: 0.08,
  });

  // Traffic light signal lens materials
  const redLensMat = new THREE.MeshStandardMaterial({ color: 0xd93829, emissive: 0xd93829, emissiveIntensity: 0.9, roughness: 0.25 });
  const amberLensMat = new THREE.MeshStandardMaterial({ color: 0xe5a229, emissive: 0x7a4e08, emissiveIntensity: 0.25, roughness: 0.25 });
  const greenLensMat = new THREE.MeshStandardMaterial({ color: 0x26a65b, emissive: 0x26a65b, emissiveIntensity: 0.85, roughness: 0.25 });

  // Instanced part pools
  const ironCyls: InstItem[] = [];
  const ironBoxes: InstItem[] = [];
  const modernCyls: InstItem[] = [];
  const modernBoxes: InstItem[] = [];
  const lavaCyls: InstItem[] = [];
  const woodBoxes: InstItem[] = [];
  const signDiscs: InstItem[] = [];
  const shopBoards: InstItem[] = [];
  const classicGlobes: InstItem[] = [];
  const modernHeads: InstItem[] = [];
  const tlRed: InstItem[] = [];
  const tlAmber: InstItem[] = [];
  const tlGreen: InstItem[] = [];

  const treeTrunks: InstItem[] = [];
  const palmTrunks: InstItem[] = [];
  const canopySpheres: InstItem[] = [];
  const orangeFruits: InstItem[] = [];
  const palmFronds: InstItem[] = [];

  const colorTmp = new THREE.Color();

  for (const p of placements) {
    const gy = Math.max(0.16, getGroundHeight(p.x, p.z));
    const kit = STREET_PROPS_KIT[p.kind];
    if (kit.colliderRadius > 0) {
      circles.push({ x: p.x, z: p.z, r: kit.colliderRadius });
    }

    switch (p.kind) {
      case 'lamp_classic': {
        // Fluted cast-iron base + tapered column + decorative collar + scroll bracket + lantern globe + finial cap
        ironCyls.push({ x: p.x, y: gy + 0.55, z: p.z, yaw: p.yaw, sx: 0.22, sy: 1.1, sz: 0.22 });
        ironCyls.push({ x: p.x, y: gy + 2.65, z: p.z, yaw: p.yaw, sx: 0.085, sy: 3.3, sz: 0.085 });
        const [ax, ay, az] = localOffset(p, 0, gy + 4.35, 0.34);
        ironBoxes.push({ x: ax, y: ay, z: az, yaw: p.yaw, sx: 0.07, sy: 0.08, sz: 0.72 });
        const [gx, gyL, gz] = localOffset(p, 0, gy + 4.62, 0.56);
        classicGlobes.push({ x: gx, y: gyL, z: gz, yaw: p.yaw, sx: 0.24, sy: 0.34, sz: 0.24 });
        const [cx, cy, cz] = localOffset(p, 0, gy + 4.92, 0.56);
        ironCyls.push({ x: cx, y: cy, z: cz, yaw: p.yaw, sx: 0.28, sy: 0.14, sz: 0.28 });
        break;
      }

      case 'lamp_modern': {
        // Tall galvanized modern pole + angled cantilever arm + slim LED luminaire head
        modernCyls.push({ x: p.x, y: gy + 3.1, z: p.z, yaw: p.yaw, sx: 0.10, sy: 6.2, sz: 0.10 });
        const [ax, ay, az] = localOffset(p, 0, gy + 6.18, 0.72);
        modernBoxes.push({ x: ax, y: ay, z: az, yaw: p.yaw, rx: -0.14, sx: 0.09, sy: 0.09, sz: 1.48 });
        const [lx, ly, lz] = localOffset(p, 0, gy + 6.26, 1.38);
        modernBoxes.push({ x: lx, y: ly, z: lz, yaw: p.yaw, sx: 0.34, sy: 0.09, sz: 0.62 });
        modernHeads.push({ x: lx, y: ly - 0.06, z: lz, yaw: p.yaw, sx: 0.28, sy: 0.05, sz: 0.52 });
        break;
      }

      case 'traffic_light': {
        // Galvanized mast + overhanging boom + 3-aspect black housing + red/amber/green lenses
        modernCyls.push({ x: p.x, y: gy + 2.4, z: p.z, yaw: p.yaw, sx: 0.11, sy: 4.8, sz: 0.11 });
        const [bx, by, bz] = localOffset(p, 0, gy + 4.65, 0.85);
        modernBoxes.push({ x: bx, y: by, z: bz, yaw: p.yaw, sx: 0.09, sy: 0.09, sz: 1.75 });
        const [hx, hy, hz] = localOffset(p, 0, gy + 4.18, 1.55);
        ironBoxes.push({ x: hx, y: hy, z: hz, yaw: p.yaw, sx: 0.32, sy: 0.92, sz: 0.26 });
        const [lx, , lz] = localOffset(p, 0, 0, 1.69);
        tlRed.push({ x: lx, y: gy + 4.44, z: lz, yaw: p.yaw, sx: 0.11, sy: 0.11, sz: 0.06 });
        tlAmber.push({ x: lx, y: gy + 4.18, z: lz, yaw: p.yaw, sx: 0.11, sy: 0.11, sz: 0.06 });
        tlGreen.push({ x: lx, y: gy + 3.92, z: lz, yaw: p.yaw, sx: 0.11, sy: 0.11, sz: 0.06 });
        break;
      }

      case 'bench': {
        // Bench aligned parallel to the sidewalk facing the street
        const [sx, sy, sz] = localOffset(p, 0, gy + 0.45, 0);
        woodBoxes.push({ x: sx, y: sy, z: sz, yaw: p.yaw, sx: 1.75, sy: 0.09, sz: 0.48 });
        const [bx, by, bz] = localOffset(p, 0, gy + 0.78, -0.22);
        woodBoxes.push({ x: bx, y: by, z: bz, yaw: p.yaw, rx: -0.16, sx: 1.75, sy: 0.34, sz: 0.07 });
        for (const legX of [-0.68, 0.68]) {
          const [lx, ly, lz] = localOffset(p, legX, gy + 0.23, 0);
          ironBoxes.push({ x: lx, y: ly, z: lz, yaw: p.yaw, sx: 0.10, sy: 0.46, sz: 0.44 });
        }
        break;
      }

      case 'bollard': {
        // Tapered volcanic lava / cast-iron pedestrian bollard
        lavaCyls.push({ x: p.x, y: gy + 0.38, z: p.z, yaw: p.yaw, sx: 0.13, sy: 0.76, sz: 0.13 });
        ironCyls.push({ x: p.x, y: gy + 0.79, z: p.z, yaw: p.yaw, sx: 0.11, sy: 0.08, sz: 0.11 });
        break;
      }

      case 'bike_rack': {
        // 3 galvanized U-loop bike stands on a base bar
        modernBoxes.push({ x: p.x, y: gy + 0.04, z: p.z, yaw: p.yaw, sx: 1.85, sy: 0.06, sz: 0.55 });
        for (const uOff of [-0.65, 0, 0.65]) {
          const [ux, uy, uz] = localOffset(p, uOff, gy + 0.42, 0);
          modernBoxes.push({ x: ux, y: uy, z: uz, yaw: p.yaw, sx: 0.055, sy: 0.74, sz: 0.46 });
        }
        break;
      }

      case 'street_sign': {
        modernCyls.push({ x: p.x, y: gy + 1.35, z: p.z, yaw: p.yaw, sx: 0.045, sy: 2.7, sz: 0.045 });
        const [dx, dy, dz] = localOffset(p, 0, gy + 2.52, 0.05);
        signDiscs.push({ x: dx, y: dy, z: dz, yaw: p.yaw, rx: Math.PI * 0.5, sx: 0.32, sy: 0.04, sz: 0.32 });
        break;
      }

      case 'shop_sign': {
        // Wrought-iron projecting bracket + cream/timber Sicilian commercial signboard
        const [bx, by, bz] = localOffset(p, 0, gy + 3.42, 0.42);
        ironBoxes.push({ x: bx, y: by, z: bz, yaw: p.yaw, sx: 0.05, sy: 0.05, sz: 0.86 });
        const [px, py, pz] = localOffset(p, 0, gy + 3.04, 0.48);
        shopBoards.push({ x: px, y: py, z: pz, yaw: p.yaw, sx: 0.08, sy: 0.54, sz: 0.68 });
        break;
      }

      case 'tree_bitter_orange': {
        const s = p.scale;
        const natureCollector = getActiveCityNatureCollector();
        if (natureCollector) {
          natureCollector.addTreeByHeight('broadleaf', p.x, gy, p.z, 4.3 * s, p.yaw, p.colorSeed + p.x * 0.03, 0xd8f0c6);
          break;
        }
        treeTrunks.push({ x: p.x, y: gy + 1.15 * s, z: p.z, yaw: p.yaw, sx: 0.16 * s, sy: 2.3 * s, sz: 0.16 * s });
        const green = colorTmp.setHSL(0.33 + (p.colorSeed - 0.5) * 0.04, 0.48, 0.24 + p.colorSeed * 0.06).clone();
        canopySpheres.push({ x: p.x, y: gy + 2.75 * s, z: p.z, yaw: p.yaw, sx: 1.45 * s, sy: 1.35 * s, sz: 1.45 * s, color: green });
        // Compact upper crown lobe + vibrant Catania bitter-orange fruit clusters
        canopySpheres.push({ x: p.x + 0.32 * s, y: gy + 3.15 * s, z: p.z - 0.24 * s, yaw: p.yaw, sx: 0.95 * s, sy: 0.90 * s, sz: 0.95 * s, color: green });
        for (let f = 0; f < 4; f++) {
          const ang = f * 1.57 + p.colorSeed * 6.28;
          orangeFruits.push({
            x: p.x + Math.cos(ang) * 0.95 * s,
            y: gy + (2.45 + (f % 2) * 0.45) * s,
            z: p.z + Math.sin(ang) * 0.95 * s,
            yaw: 0,
            sx: 0.11 * s,
            sy: 0.11 * s,
            sz: 0.11 * s,
          });
        }
        break;
      }

      case 'tree_holm_oak': {
        const s = p.scale;
        const natureCollector = getActiveCityNatureCollector();
        if (natureCollector) {
          natureCollector.addTreeByHeight('broadleaf', p.x, gy, p.z, 6.2 * s, p.yaw, p.colorSeed + p.z * 0.03, 0xbcd8b4);
          break;
        }
        treeTrunks.push({ x: p.x, y: gy + 1.45 * s, z: p.z, yaw: p.yaw, sx: 0.23 * s, sy: 2.9 * s, sz: 0.23 * s });
        const oakCol = colorTmp.setHSL(0.30 + (p.colorSeed - 0.5) * 0.04, 0.36, 0.20 + p.colorSeed * 0.05).clone();
        canopySpheres.push({ x: p.x, y: gy + 3.55 * s, z: p.z, yaw: p.yaw, sx: 2.15 * s, sy: 1.65 * s, sz: 2.15 * s, color: oakCol });
        canopySpheres.push({ x: p.x - 0.65 * s, y: gy + 3.25 * s, z: p.z + 0.45 * s, yaw: p.yaw, sx: 1.45 * s, sy: 1.25 * s, sz: 1.45 * s, color: oakCol });
        canopySpheres.push({ x: p.x + 0.55 * s, y: gy + 3.95 * s, z: p.z - 0.35 * s, yaw: p.yaw, sx: 1.35 * s, sy: 1.15 * s, sz: 1.35 * s, color: oakCol });
        break;
      }

      case 'tree_plane': {
        const s = p.scale;
        const natureCollector = getActiveCityNatureCollector();
        if (natureCollector) {
          natureCollector.addTreeByHeight('broadleaf', p.x, gy, p.z, 7.6 * s, p.yaw, p.colorSeed + (p.x + p.z) * 0.02, 0xdff2ce);
          break;
        }
        treeTrunks.push({ x: p.x, y: gy + 1.85 * s, z: p.z, yaw: p.yaw, sx: 0.28 * s, sy: 3.7 * s, sz: 0.28 * s });
        const planeCol = colorTmp.setHSL(0.26 + (p.colorSeed - 0.5) * 0.05, 0.42, 0.28 + p.colorSeed * 0.07).clone();
        canopySpheres.push({ x: p.x, y: gy + 4.45 * s, z: p.z, yaw: p.yaw, sx: 2.55 * s, sy: 1.95 * s, sz: 2.55 * s, color: planeCol });
        canopySpheres.push({ x: p.x + 0.85 * s, y: gy + 4.15 * s, z: p.z + 0.55 * s, yaw: p.yaw, sx: 1.65 * s, sy: 1.45 * s, sz: 1.65 * s, color: planeCol });
        canopySpheres.push({ x: p.x - 0.75 * s, y: gy + 4.85 * s, z: p.z - 0.45 * s, yaw: p.yaw, sx: 1.55 * s, sy: 1.35 * s, sz: 1.55 * s, color: planeCol });
        break;
      }

      case 'tree_palm': {
        const s = p.scale;
        const natureCollector = getActiveCityNatureCollector();
        if (natureCollector) {
          natureCollector.addTreeByHeight('palm', p.x, gy, p.z, 8.2 * s, p.yaw, p.colorSeed + p.x * 0.03);
          break;
        }
        const h = 6.2 * s;
        palmTrunks.push({ x: p.x, y: gy + h * 0.5, z: p.z, yaw: p.yaw, sx: 0.26 * s, sy: h, sz: 0.26 * s });
        const palmCol = colorTmp.setHSL(0.29 + (p.colorSeed - 0.5) * 0.04, 0.44, 0.26 + p.colorSeed * 0.06).clone();
        const crownY = gy + h + 0.15 * s;
        const frondCount = 7;
        for (let f = 0; f < frondCount; f++) {
          const ang = (f / frondCount) * Math.PI * 2 + p.colorSeed * 1.4;
          palmFronds.push({
            x: p.x + Math.sin(ang) * 1.15 * s,
            y: crownY - 0.18 * s,
            z: p.z + Math.cos(ang) * 1.15 * s,
            yaw: ang,
            rx: 0.46,
            sx: 0.48 * s,
            sy: 0.10 * s,
            sz: 2.45 * s,
            color: palmCol,
          });
        }
        break;
      }
    }
  }

  const castPropShadows = !isSoftwareGl;

  // Shared primitive geometries (low-poly, high silhouette readability)
  const cylGeo = new THREE.CylinderGeometry(0.85, 1.0, 1, 8);
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const sphereGeo = new THREE.IcosahedronGeometry(1, 1);
  const discGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
  const palmTrunkGeo = new THREE.CylinderGeometry(0.62, 1.0, 1, 7);

  addInstancedPool(group, cylGeo, ironMat, ironCyls, 'catania-props-iron-cyls', castPropShadows, true);
  addInstancedPool(group, boxGeo, ironMat, ironBoxes, 'catania-props-iron-boxes', castPropShadows, true);
  addInstancedPool(group, cylGeo, modernPoleMat, modernCyls, 'catania-props-modern-cyls', castPropShadows, true);
  addInstancedPool(group, boxGeo, modernPoleMat, modernBoxes, 'catania-props-modern-boxes', castPropShadows, true);
  addInstancedPool(group, cylGeo, lavaMat, lavaCyls, 'catania-props-lava-bollards', false, true);
  addInstancedPool(group, boxGeo, woodMat, woodBoxes, 'catania-props-wood-benches', castPropShadows, true);
  addInstancedPool(group, discGeo, signBlueMat, signDiscs, 'catania-props-street-signs', false, false);
  addInstancedPool(group, boxGeo, signCreamMat, shopBoards, 'catania-props-shop-signs', false, true);

  addInstancedPool(group, sphereGeo, classicLanternMat, classicGlobes, 'catania-props-classic-lanterns', false, false);
  addInstancedPool(group, boxGeo, modernLedMat, modernHeads, 'catania-props-modern-led-heads', false, false);
  addInstancedPool(group, sphereGeo, redLensMat, tlRed, 'catania-props-tl-red', false, false);
  addInstancedPool(group, sphereGeo, amberLensMat, tlAmber, 'catania-props-tl-amber', false, false);
  addInstancedPool(group, sphereGeo, greenLensMat, tlGreen, 'catania-props-tl-green', false, false);

  addInstancedPool(group, cylGeo, trunkMat, treeTrunks, 'catania-trees-trunks', castPropShadows, true);
  addInstancedPool(group, palmTrunkGeo, palmTrunkMat, palmTrunks, 'catania-palms-trunks', castPropShadows, true);
  addInstancedPool(group, sphereGeo, foliageMat, canopySpheres, 'catania-trees-canopies', castPropShadows, true);
  addInstancedPool(group, sphereGeo, fruitMat, orangeFruits, 'catania-bitter-oranges', false, false);
  addInstancedPool(group, boxGeo, foliageMat, palmFronds, 'catania-palms-fronds', castPropShadows, true);

  return {
    group,
    lampMats: [classicLanternMat, modernLedMat],
    propCount: placements.length,
  };
}
