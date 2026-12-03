import * as THREE from 'three';
import { createGroupDisposer, type AssetBuildOptions, type AssetBuildResult, type AssetDescriptor } from '../core/types';
import { addMesh, getSharedAssetMaterials } from '../core/sharedMaterials';

interface FruitSpec {
  /** Posizione lungo il bordo superiore del cladodio: -1 (sinistra) .. 0 (apice) .. +1 (destra) */
  rim: number;
  /** true = varietà "sanguigna" (rosso-arancio), false = "sulfarina" (giallo-arancio condiviso) */
  red?: boolean;
}

interface PadSpec {
  /** Posizione locale rispetto al cladodio padre (origine alla base del padre) */
  offset: [number, number, number];
  /** Rotazione locale [rx, ry, rz] in radianti */
  rot: [number, number, number];
  /** Scala uniforme del cladodio */
  scale: number;
  /** Base lignificata tipica degli esemplari maturi sulla scogliera lavica */
  woody?: boolean;
  /** Frutti innestati lungo la corona superiore */
  fruits?: FruitSpec[];
  /** Cladodi figli ramificati da questo elemento */
  children?: PadSpec[];
}

/** Deforma un punto della sfera unitaria in un cladodio obovato (stretto alla base, ampio in alto), con pivot a y = 0. */
function deformPadPoint(ux: number, uy: number, uz: number, out: THREE.Vector3): THREE.Vector3 {
  const t = (uy + 1) * 0.5; // 0 alla base, 1 all'apice
  const obovate = 0.48 + 0.64 * Math.pow(t, 0.65);
  const nx = ux * 0.30 * obovate;
  const ny = t * 0.68;
  const thickness = 0.088 * (1.22 - 0.34 * t);
  const wave = Math.sin(t * Math.PI) * 0.022 + Math.sin(ux * 3.0 + t * 4.2) * 0.006;
  const nz = uz * thickness + wave;
  return out.set(nx, ny, nz);
}

/** Geometria condivisa del cladodio (pala del fico d'India), pivot alla base (0, 0, 0). */
function createPadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 12, 9);
  const pos = geo.attributes.position;
  const tmp = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    deformPadPoint(pos.getX(i), pos.getY(i), pos.getZ(i), tmp);
    pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Geometria del frutto (ovoide allungato con leggera strozzatura basale e apice appiattito), pivot alla base. */
function createFruitGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 8, 6);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);
    const t = (uy + 1) * 0.5;
    const radial = 0.052 * (0.72 + 0.38 * Math.sin(Math.pow(t, 0.7) * Math.PI * 0.92));
    const ny = t > 0.94 ? 0.132 : t * 0.142;
    pos.setXYZ(i, ux * radial, ny, uz * radial);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Struttura gerarchica 3D della pianta: base lignificata + 3 livelli di ramificazione asimmetrica. */
const PLANT_TREE: PadSpec = {
  offset: [0, 0, 0],
  rot: [0.04, 0.1, -0.05],
  scale: 1.08,
  woody: true,
  children: [
    // Ramo principale destro
    {
      offset: [0.15, 0.58, 0.02],
      rot: [0.08, 0.32, -0.36],
      scale: 0.94,
      children: [
        {
          offset: [0.14, 0.58, 0.01],
          rot: [0.1, -0.22, -0.26],
          scale: 0.80,
          fruits: [{ rim: 0.45, red: true }],
          children: [
            {
              offset: [-0.04, 0.60, 0.0],
              rot: [-0.06, 0.18, 0.14],
              scale: 0.64,
              fruits: [
                { rim: -0.42, red: false },
                { rim: 0.08, red: true },
                { rim: 0.55, red: false },
              ],
            },
          ],
        },
        {
          offset: [-0.14, 0.55, -0.02],
          rot: [-0.16, 0.48, 0.24],
          scale: 0.72,
          fruits: [
            { rim: -0.25, red: true },
            { rim: 0.35, red: false },
          ],
        },
      ],
    },
    // Ramo principale sinistro
    {
      offset: [-0.17, 0.54, -0.01],
      rot: [-0.06, -0.38, 0.42],
      scale: 0.90,
      children: [
        {
          offset: [-0.12, 0.58, 0.02],
          rot: [0.12, 0.28, 0.22],
          scale: 0.76,
          fruits: [
            { rim: -0.5, red: false },
            { rim: 0.15, red: true },
          ],
        },
        {
          offset: [0.13, 0.56, -0.02],
          rot: [-0.1, -0.24, -0.20],
          scale: 0.74,
          children: [
            {
              offset: [0.02, 0.60, 0.01],
              rot: [0.08, -0.3, 0.12],
              scale: 0.62,
              fruits: [
                { rim: -0.32, red: true },
                { rim: 0.28, red: false },
              ],
            },
          ],
        },
      ],
    },
    // Getto posteriore per volume pieno a 360°
    {
      offset: [0.02, 0.44, -0.06],
      rot: [-0.34, 1.32, 0.20],
      scale: 0.80,
      children: [
        {
          offset: [0.08, 0.58, 0.01],
          rot: [0.14, -0.35, -0.18],
          scale: 0.70,
          fruits: [
            { rim: -0.2, red: false },
            { rim: 0.4, red: true },
          ],
        },
      ],
    },
  ],
};

/** Coordinate parametriche (t verticale, u laterale) delle areole sulle due facce di ciascun cladodio. */
const AREOLE_COORDS: [number, number][] = [
  [0.24, 0.0],
  [0.36, -0.48],
  [0.36, 0.48],
  [0.52, -0.24],
  [0.52, 0.24],
  [0.68, -0.55],
  [0.68, 0.0],
  [0.68, 0.55],
  [0.82, -0.28],
  [0.82, 0.28],
];

/** Fico d'India Siciliano (Opuntia ficus-indica) — tipico della scogliera lavica di Ognina e Li Cuti. */
export function buildFicoDIndia(options: AssetBuildOptions = {}): AssetBuildResult {
  const M = getSharedAssetMaterials();
  const castShadow = options.castShadow ?? true;
  const group = new THREE.Group();
  group.name = 'plant_fico_d_india';

  const padGeo = createPadGeometry();
  const fruitGeo = createFruitGeometry();
  const spineGeo = new THREE.ConeGeometry(0.0085, 0.032, 3);
  spineGeo.translate(0, 0.014, 0);

  const woodyMat = new THREE.MeshStandardMaterial({
    color: 0x6f6853,
    roughness: 0.92,
    metalness: 0.0,
  });
  const redFruitMat = new THREE.MeshStandardMaterial({
    color: 0xc94a38,
    roughness: 0.52,
    metalness: 0.0,
  });
  const spineMat = new THREE.MeshStandardMaterial({
    color: 0xd9cfa8,
    roughness: 0.85,
    metalness: 0.0,
  });

  const greenPadMeshes: THREE.Mesh[] = [];
  const rimPos = new THREE.Vector3();

  const buildBranch = (spec: PadSpec, parent: THREE.Group): void => {
    const node = new THREE.Group();
    node.position.set(spec.offset[0], spec.offset[1], spec.offset[2]);
    node.rotation.set(spec.rot[0], spec.rot[1], spec.rot[2]);
    node.scale.setScalar(spec.scale);
    parent.add(node);

    const mat = spec.woody ? woodyMat : M.foliageCactus;
    const padMesh = addMesh(node, padGeo, mat, 0, 0, 0, castShadow, true);
    if (!spec.woody) {
      greenPadMeshes.push(padMesh);
    }

    if (spec.fruits) {
      for (const f of spec.fruits) {
        const theta = f.rim * 0.95; // angolo lungo la corona superiore
        const ux = Math.sin(theta);
        const uy = Math.cos(theta);
        deformPadPoint(ux, uy, 0, rimPos);
        const fruit = addMesh(
          node,
          fruitGeo,
          f.red ? redFruitMat : M.citrusFruit,
          rimPos.x,
          rimPos.y - 0.015,
          rimPos.z,
          false,
          true,
        );
        fruit.rotation.set(0.08 * Math.sign(f.rim || 1), 0, -theta * 0.75);
      }
    }

    if (spec.children) {
      for (const child of spec.children) {
        buildBranch(child, node);
      }
    }
  };

  buildBranch(PLANT_TREE, group);

  // Aggiunge le spine/areole in un'unica draw call (InstancedMesh) aderenti alla superficie di ogni pala
  group.updateMatrixWorld(true);
  const totalSpines = greenPadMeshes.length * AREOLE_COORDS.length * 2;
  const spines = new THREE.InstancedMesh(spineGeo, spineMat, totalSpines);
  spines.castShadow = false;
  spines.receiveShadow = false;

  const localPos = new THREE.Vector3();
  const localMat = new THREE.Matrix4();
  const worldMat = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const normal = new THREE.Vector3();
  const unitScale = new THREE.Vector3(1, 1, 1);

  let idx = 0;
  for (const padMesh of greenPadMeshes) {
    for (const [t, u] of AREOLE_COORDS) {
      const uy = t * 2 - 1;
      const ring = Math.sqrt(Math.max(0, 1 - uy * uy));
      const ux = u * ring;
      const uzAbs = Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy));

      for (const side of [1, -1] as const) {
        deformPadPoint(ux, uy, side * uzAbs, localPos);
        normal.set(ux * 0.25, 0.22, side).normalize();
        quat.setFromUnitVectors(up, normal);
        localMat.compose(localPos, quat, unitScale);
        worldMat.multiplyMatrices(padMesh.matrixWorld, localMat);
        spines.setMatrixAt(idx++, worldMat);
      }
    }
  }
  spines.instanceMatrix.needsUpdate = true;
  group.add(spines);

  group.scale.setScalar(options.scale ?? 1.0);
  return { id: 'fico_d_india', category: 'plants', group, dispose: createGroupDisposer(group) };
}

export const FICO_D_INDIA_ASSET: AssetDescriptor = {
  id: 'fico_d_india',
  category: 'plants',
  displayNameIt: "Fico d'India",
  sourceFile: 'src/assets/plants/ficoDIndia.plant.ts',
  build: buildFicoDIndia,
};