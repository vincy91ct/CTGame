import * as THREE from 'three';
import { getSharedGltfLoader } from './sharedGltfLoader';
import type { AABB, CircleCollider } from './City';
import { PORTO_SUD_LANDMARKS } from './portoSud/portoSudLayout';

/**
 * Catania Aerial Patrol (Helicopter.glb) & Aeroporto di Catania-Fontanarossa
 * Experimental Spaceship Apron (3 parked Spaceship*.glb craft).
 *
 * - Helicopter flies periodic scenic patrols across Catania's sky with spinning
 *   main & tail rotors, forward cruise pitch, turn banking, and blinking aviation strobes.
 * - Three 1:1 scale spaceships sit parked on illuminated circular concrete pads
 *   at the real 1:1 Fontanarossa Airport zone (`PORTO_SUD_LANDMARKS.aeroportoFontanarossa`).
 */

export const AERIAL_VEHICLE_GLB_FILES = {
  helicopter: 'Helicopter.glb',
  spaceship_reddington: 'Spaceship by Liz Reddington - 5nWeu4IQXVX.glb',
  spaceship_flamingo: 'Spaceship by Quaternius - Jqfed124pQ.glb',
  spaceship_red_panda: 'Spaceship by Quaternius - uCeLfsdmNP.glb',
} as const;

export type AerialGlbKey = keyof typeof AERIAL_VEHICLE_GLB_FILES;

const AERIAL_GLB_URLS: Record<AerialGlbKey, string> = {
  helicopter: new URL('../assets/vehicles/Helicopter.glb', import.meta.url).href,
  spaceship_reddington: new URL(
    '../assets/vehicles/Spaceship by Liz Reddington - 5nWeu4IQXVX.glb',
    import.meta.url,
  ).href,
  spaceship_flamingo: new URL(
    '../assets/vehicles/Spaceship by Quaternius - Jqfed124pQ.glb',
    import.meta.url,
  ).href,
  spaceship_red_panda: new URL(
    '../assets/vehicles/Spaceship by Quaternius - uCeLfsdmNP.glb',
    import.meta.url,
  ).href,
};

/**
 * Exact 1:1 concrete apron immediately south of the Viale Fontanarossa airport terminus,
 * clear of all roadways and ready for future full terminal expansion.
 */
export const FONTANAROSSA_APRON_CENTER = {
  x: PORTO_SUD_LANDMARKS.aeroportoFontanarossa.x,
  z: PORTO_SUD_LANDMARKS.aeroportoFontanarossa.z + 52,
} as const;

export interface ParkedSpaceshipPlacement {
  readonly key: Exclude<AerialGlbKey, 'helicopter'>;
  readonly name: string;
  readonly padOffsetX: number;
  readonly padOffsetZ: number;
  readonly yaw: number;
  readonly targetLength: number;
  readonly colliderRadius: number;
}

export const FONTANAROSSA_SPACESHIPS: readonly ParkedSpaceshipPlacement[] = [
  {
    key: 'spaceship_flamingo',
    name: 'Astronave Flamingo · Piazzola 1',
    padOffsetX: -28,
    padOffsetZ: 2,
    yaw: 0.24,
    targetLength: 12.6,
    colliderRadius: 5.5,
  },
  {
    key: 'spaceship_reddington',
    name: 'Astronave Prototipo · Piazzola 2',
    padOffsetX: 0,
    padOffsetZ: -2,
    yaw: Math.PI,
    targetLength: 14.8,
    colliderRadius: 6.4,
  },
  {
    key: 'spaceship_red_panda',
    name: 'Astronave Red Panda · Piazzola 3',
    padOffsetX: 28,
    padOffsetZ: 2,
    yaw: -0.28,
    targetLength: 12.6,
    colliderRadius: 5.5,
  },
] as const;

export interface CataniaAerialAndAirportHandle {
  readonly group: THREE.Group;
  update(dt: number, elapsed: number, dayFactor: number): void;
  dispose?: () => void;
}

interface PatrolRoute {
  readonly name: string;
  readonly points: readonly [number, number, number][]; // [x, y, z]
  readonly cruiseSpeed: number;
  readonly pauseAfterSec: number;
}

/** Four periodic Catania sky corridors crossing the historic center, seafront, port & airport. */
const HELICOPTER_PATROL_ROUTES: readonly PatrolRoute[] = [
  {
    name: 'Fontanarossa -> Duomo -> Villa Bellini -> Tondo Gioeni',
    cruiseSpeed: 36,
    pauseAfterSec: 36,
    points: [
      [FONTANAROSSA_APRON_CENTER.x, 76, FONTANAROSSA_APRON_CENTER.z - 60],
      [-550, 84, 950],
      [40, 80, 120],
      [-280, 86, -980],
      [-360, 96, -2450],
      [-1450, 102, -3100],
    ],
  },
  {
    name: 'Lungomare Ognina -> Piazza Europa -> Corso Italia -> Stadio',
    cruiseSpeed: 34,
    pauseAfterSec: 42,
    points: [
      [1880, 78, -2250],
      [1480, 74, -1420],
      [980, 78, -1120],
      [420, 82, -1320],
      [-320, 86, -1160],
      [-1460, 90, -1440],
      [-2450, 98, -1600],
    ],
  },
  {
    name: 'Policlinico -> Piazza Cavour -> Stesicoro -> Stazione -> Porto',
    cruiseSpeed: 35,
    pauseAfterSec: 38,
    points: [
      [-1480, 92, -2950],
      [-450, 86, -1820],
      [-120, 78, -620],
      [780, 74, -360],
      [980, 72, 180],
      [250, 76, 1380],
      [-920, 82, 2450],
    ],
  },
  {
    name: 'La Playa -> Castello Ursino -> Benedettini -> Cibali',
    cruiseSpeed: 36,
    pauseAfterSec: 44,
    points: [
      [-260, 74, 2480],
      [-280, 76, 1180],
      [-190, 78, 220],
      [-560, 82, -280],
      [-1080, 86, -1120],
      [-1720, 92, -2220],
    ],
  },
];

let _aerialMaterialHook: ((mat: THREE.Material) => void) | null = null;
const _aerialMaterials = new Set<THREE.Material>();

/** Register a material hook (e.g. CSM setup) for all loaded & future aerial/spaceship materials. */
export function setAerialMaterialHook(cb: ((mat: THREE.Material) => void) | null): void {
  _aerialMaterialHook = cb;
  if (cb) {
    for (const mat of _aerialMaterials) {
      cb(mat);
    }
  }
}

function registerAerialMat(mat: THREE.Material): void {
  _aerialMaterials.add(mat);
  _aerialMaterialHook?.(mat);
}

function isBrowserRuntime(): boolean {
  return typeof window !== 'undefined' && typeof fetch === 'function';
}

function disposeNonSharedObject(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (
      mesh.geometry &&
      !mesh.geometry.userData?.sharedGeometry &&
      !node.userData?.sharedGeometry &&
      !disposedGeos.has(mesh.geometry)
    ) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i];
      if (!mat || mat.userData?.sharedMaterial || node.userData?.sharedMaterial || disposedMats.has(mat)) {
        continue;
      }
      disposedMats.add(mat);
      _aerialMaterials.delete(mat);
      const std = mat as THREE.MeshStandardMaterial;
      std.map?.dispose();
      std.normalMap?.dispose();
      std.roughnessMap?.dispose();
      std.metalnessMap?.dispose();
      std.emissiveMap?.dispose();
      std.aoMap?.dispose();
      mat.dispose();
    }
  });
}

function polishMeshMaterials(root: THREE.Object3D, isSoftwareGl: boolean): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.receiveShadow = true;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    let hasTransparentOrEmissive = false;
    for (let i = 0; i < mats.length; i++) {
      const mat = mats[i] as THREE.MeshStandardMaterial;
      if (!mat) continue;
      if (
        mat.transparent === true ||
        (typeof mat.opacity === 'number' && mat.opacity < 0.99) ||
        (typeof mat.emissiveIntensity === 'number' && mat.emissiveIntensity > 0.25)
      ) {
        hasTransparentOrEmissive = true;
      }
      if (mat.map) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.map.anisotropy = Math.min(4, Math.max(mat.map.anisotropy ?? 1, isSoftwareGl ? 1 : 2));
        mat.map.needsUpdate = true;
      }
      if (typeof mat.roughness === 'number') {
        mat.roughness = Math.min(0.68, Math.max(0.24, mat.roughness));
      }
      if (typeof mat.metalness === 'number') {
        mat.metalness = Math.max(mat.metalness, 0.22);
      }
      mat.envMapIntensity = 1.12;
      registerAerialMat(mat);
      mat.needsUpdate = true;
    }
    obj.castShadow = !isSoftwareGl && !hasTransparentOrEmissive;
  });
}

/** Normalizes a static spaceship GLB: centered X/Z, grounded at Y=0, scaled to `targetLength`. */
function normalizeStaticCraft(
  sceneRoot: THREE.Object3D,
  targetLength: number,
  isSoftwareGl: boolean,
): THREE.Group {
  const wrapper = new THREE.Group();
  sceneRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(sceneRoot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const longest = Math.max(size.x, size.z, 0.1);
  const scale = targetLength / longest;
  sceneRoot.scale.multiplyScalar(scale);
  sceneRoot.position.set(
    -center.x * scale,
    -box.min.y * scale,
    -center.z * scale,
  );

  polishMeshMaterials(sceneRoot, isSoftwareGl);
  wrapper.add(sceneRoot);
  return wrapper;
}

const MAIN_ROTOR_NODE_NAMES = new Set(['Box04_Box014', 'Box20183', 'Cylinder005']);
const TAIL_ROTOR_NODE_NAMES = new Set(['Cylinder007']);

interface PreparedHelicopterRig {
  readonly root: THREE.Group;
  readonly mainRotorPivot: THREE.Group;
  readonly tailRotorPivot: THREE.Group;
  readonly strobeMat: THREE.MeshStandardMaterial;
  readonly navLightMats: THREE.MeshStandardMaterial[];
}

/**
 * Normalizes `Helicopter.glb` facing +Z (~11.8 m fuselage), detaches & re-pivots main and tail
 * rotor sub-meshes onto clean local spin hubs, and attaches aviation navigation & strobe beacons.
 */
function prepareHelicopterRig(
  sceneRoot: THREE.Object3D,
  isSoftwareGl: boolean,
): PreparedHelicopterRig {
  const root = new THREE.Group();
  root.name = 'catania_patrol_helicopter';

  // Raw Helicopter.glb nose faces -Z -> rotate 180° around Y so nose faces +Z
  sceneRoot.rotation.y = Math.PI;
  sceneRoot.updateMatrixWorld(true);

  const fullBox = new THREE.Box3().setFromObject(sceneRoot);
  const fullSize = new THREE.Vector3();
  const fullCenter = new THREE.Vector3();
  fullBox.getSize(fullSize);
  fullBox.getCenter(fullCenter);

  // Target fuselage/overall length ~12.4 m (1:1 utility/rescue helicopter)
  const scale = 12.4 / Math.max(fullSize.z, 0.1);
  const offsetX = -fullCenter.x;
  const offsetY = -fullCenter.y;
  const offsetZ = -fullCenter.z;

  const toNorm = (v: THREE.Vector3) =>
    v.set((v.x + offsetX) * scale, (v.y + offsetY) * scale, (v.z + offsetZ) * scale);

  // Measure mast & tail rotor hub centers in world space before extracting meshes
  const mastNode = sceneRoot.getObjectByName('Cylinder006');
  const mastCenter = new THREE.Vector3(fullCenter.x, fullBox.max.y, fullCenter.z);
  if (mastNode) {
    new THREE.Box3().setFromObject(mastNode).getCenter(mastCenter);
  }
  toNorm(mastCenter);

  const tailNode = sceneRoot.getObjectByName('Cylinder007');
  const tailCenter = new THREE.Vector3(fullCenter.x, fullCenter.y, fullBox.min.z);
  if (tailNode) {
    new THREE.Box3().setFromObject(tailNode).getCenter(tailCenter);
  }
  toNorm(tailCenter);

  const mainRotorPivot = new THREE.Group();
  mainRotorPivot.name = 'helicopter_main_rotor';
  mainRotorPivot.position.copy(mastCenter);

  const tailRotorPivot = new THREE.Group();
  tailRotorPivot.name = 'helicopter_tail_rotor';
  tailRotorPivot.position.copy(tailCenter);

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'helicopter_fuselage';

  const bakeMatrix = new THREE.Matrix4()
    .makeScale(scale, scale, scale)
    .multiply(new THREE.Matrix4().makeTranslation(offsetX, offsetY, offsetZ));

  const mainPivotInv = new THREE.Matrix4().makeTranslation(
    -mastCenter.x,
    -mastCenter.y,
    -mastCenter.z,
  );
  const tailPivotInv = new THREE.Matrix4().makeTranslation(
    -tailCenter.x,
    -tailCenter.y,
    -tailCenter.z,
  );

  const sourceMeshes: THREE.Mesh[] = [];
  sceneRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) sourceMeshes.push(obj);
  });

  const isUnderNamedNode = (obj: THREE.Object3D, names: ReadonlySet<string>): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (names.has(cur.name)) return true;
      cur = cur.parent;
    }
    return false;
  };

  for (let i = 0; i < sourceMeshes.length; i++) {
    const src = sourceMeshes[i];
    const geo = src.geometry.clone();
    geo.applyMatrix4(src.matrixWorld);
    geo.applyMatrix4(bakeMatrix);

    const rawMat = Array.isArray(src.material) ? src.material[0] : src.material;
    const mat = (rawMat as THREE.MeshStandardMaterial).clone();
    mat.roughness = Math.min(0.62, Math.max(0.24, mat.roughness ?? 0.42));
    mat.metalness = Math.max(mat.metalness ?? 0.25, 0.25);
    mat.envMapIntensity = 1.15;
    registerAerialMat(mat);

    const isMain = isUnderNamedNode(src, MAIN_ROTOR_NODE_NAMES);
    const isTail = !isMain && isUnderNamedNode(src, TAIL_ROTOR_NODE_NAMES);

    if (isMain) {
      geo.applyMatrix4(mainPivotInv);
    } else if (isTail) {
      geo.applyMatrix4(tailPivotInv);
    }
    geo.computeBoundingSphere();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = !isSoftwareGl && !isMain && !isTail;
    mesh.receiveShadow = true;

    if (isMain) mainRotorPivot.add(mesh);
    else if (isTail) tailRotorPivot.add(mesh);
    else bodyGroup.add(mesh);
  }

  // Aviation navigation lights (port red, starboard green) + blinking anti-collision strobe
  const lightGeo = new THREE.SphereGeometry(0.16, 8, 8);
  const redNavMat = new THREE.MeshStandardMaterial({
    color: 0xff2b20,
    emissive: 0xff2014,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });
  const greenNavMat = new THREE.MeshStandardMaterial({
    color: 0x22ff5a,
    emissive: 0x18e84c,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });
  const strobeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff6e5,
    emissiveIntensity: 3.2,
    roughness: 0.15,
  });

  const portLight = new THREE.Mesh(lightGeo, redNavMat);
  portLight.position.set(1.35, -0.25, 0.8);
  const stbdLight = new THREE.Mesh(lightGeo, greenNavMat);
  stbdLight.position.set(-1.35, -0.25, 0.8);
  const tailStrobe = new THREE.Mesh(lightGeo, strobeMat);
  tailStrobe.position.set(0, 0.95, -5.8);
  const bellyStrobe = new THREE.Mesh(lightGeo, strobeMat);
  bellyStrobe.position.set(0, -1.2, 0.2);

  bodyGroup.add(portLight, stbdLight, tailStrobe, bellyStrobe);
  root.add(bodyGroup, mainRotorPivot, tailRotorPivot);

  return {
    root,
    mainRotorPivot,
    tailRotorPivot,
    strobeMat,
    navLightMats: [redNavMat, greenNavMat],
  };
}

/**
 * Builds the Aeroporto di Catania-Fontanarossa concrete spaceship apron + 3 parked Spaceship GLBs
 * and the periodic flying Helicopter.glb patrol controller.
 */
export function buildCataniaAerialAndAirport(
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): CataniaAerialAndAirportHandle {
  const group = new THREE.Group();
  group.name = 'catania-aerial-and-fontanarossa-apron';
  let disposed = false;

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. AEROPORTO FONTANAROSSA — CONCRETE APRON & 3 PARKED SPACESHIP PADS
  // ═══════════════════════════════════════════════════════════════════════════
  const apronGroup = new THREE.Group();
  apronGroup.name = 'fontanarossa-spaceship-apron';
  apronGroup.position.set(FONTANAROSSA_APRON_CENTER.x, 0, FONTANAROSSA_APRON_CENTER.z);
  group.add(apronGroup);

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x6c7178,
    roughness: 0.92,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const padDarkMat = new THREE.MeshStandardMaterial({
    color: 0x3b4048,
    roughness: 0.88,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const taxiYellowMat = new THREE.MeshStandardMaterial({
    color: 0xe6b422,
    roughness: 0.62,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const padBeaconMat = new THREE.MeshStandardMaterial({
    color: 0x38d8ff,
    emissive: 0x1cb8f0,
    emissiveIntensity: 1.45,
    roughness: 0.2,
    metalness: 0.1,
  });
  const bollardMat = new THREE.MeshStandardMaterial({
    color: 0xd94b26,
    roughness: 0.48,
    metalness: 0.24,
  });

  // Main concrete aviation tarmac (96 m × 52 m)
  const apronSlab = new THREE.Mesh(new THREE.BoxGeometry(96, 0.12, 52), concreteMat);
  apronSlab.position.set(0, 0.01, 0);
  apronSlab.receiveShadow = true;
  apronGroup.add(apronSlab);

  // Connecting north taxi apron apron-neck meeting Viale Fontanarossa terminus
  const approachNeck = new THREE.Mesh(new THREE.BoxGeometry(24, 0.10, 28), concreteMat);
  approachNeck.position.set(0, 0.0, -38);
  approachNeck.receiveShadow = true;
  apronGroup.add(approachNeck);

  // Yellow perimeter apron striping
  const stripeHGeo = new THREE.PlaneGeometry(92, 0.45);
  stripeHGeo.rotateX(-Math.PI / 2);
  const northStripe = new THREE.Mesh(stripeHGeo, taxiYellowMat);
  northStripe.position.set(0, 0.085, -24.5);
  const southStripe = new THREE.Mesh(stripeHGeo, taxiYellowMat);
  southStripe.position.set(0, 0.085, 24.5);
  const stripeVGeo = new THREE.PlaneGeometry(0.45, 49.4);
  stripeVGeo.rotateX(-Math.PI / 2);
  const westStripe = new THREE.Mesh(stripeVGeo, taxiYellowMat);
  westStripe.position.set(-46, 0.085, 0);
  const eastStripe = new THREE.Mesh(stripeVGeo, taxiYellowMat);
  eastStripe.position.set(46, 0.085, 0);
  apronGroup.add(northStripe, southStripe, westStripe, eastStripe);

  // 3 circular landing pads + perimeter cyan edge lights + safety bollards
  const padDiscGeo = new THREE.CylinderGeometry(10.6, 10.8, 0.06, 32);
  const ringGeo = new THREE.RingGeometry(9.5, 10.1, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const beaconGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.24, 8);
  const bollardGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.95, 8);

  const shipAnchors: Array<{ placement: ParkedSpaceshipPlacement; anchor: THREE.Group }> = [];

  for (let i = 0; i < FONTANAROSSA_SPACESHIPS.length; i++) {
    const spec = FONTANAROSSA_SPACESHIPS[i];
    const padDisc = new THREE.Mesh(padDiscGeo, padDarkMat);
    padDisc.position.set(spec.padOffsetX, 0.075, spec.padOffsetZ);
    padDisc.receiveShadow = true;
    apronGroup.add(padDisc);

    const padRing = new THREE.Mesh(ringGeo, taxiYellowMat);
    padRing.position.set(spec.padOffsetX, 0.115, spec.padOffsetZ);
    apronGroup.add(padRing);

    // 8 landing pad edge beacons around each spacecraft stand
    for (let b = 0; b < 8; b++) {
      const ang = (b / 8) * Math.PI * 2;
      const beacon = new THREE.Mesh(beaconGeo, padBeaconMat);
      beacon.position.set(
        spec.padOffsetX + Math.cos(ang) * 10.45,
        0.18,
        spec.padOffsetZ + Math.sin(ang) * 10.45,
      );
      apronGroup.add(beacon);
    }

    // Mount anchor for async Spaceship GLB
    const anchor = new THREE.Group();
    anchor.name = `fontanarossa_${spec.key}`;
    anchor.position.set(spec.padOffsetX, 0.105, spec.padOffsetZ);
    anchor.rotation.y = spec.yaw;
    apronGroup.add(anchor);
    shipAnchors.push({ placement: spec, anchor });

    // Synchronous physics collider so cars/player cannot clip into the parked spaceships
    circles.push({
      x: FONTANAROSSA_APRON_CENTER.x + spec.padOffsetX,
      z: FONTANAROSSA_APRON_CENTER.z + spec.padOffsetZ,
      r: spec.colliderRadius,
    });
  }

  // Safety rim bollards along south edge of the apron
  for (let bx = -44; bx <= 44; bx += 8) {
    const bollard = new THREE.Mesh(bollardGeo, bollardMat);
    bollard.position.set(bx, 0.52, 25.0);
    bollard.castShadow = false;
    apronGroup.add(bollard);
  }
  // Low concrete safety barrier collider along far south edge
  colliders.push({
    minX: FONTANAROSSA_APRON_CENTER.x - 46,
    maxX: FONTANAROSSA_APRON_CENTER.x + 46,
    minZ: FONTANAROSSA_APRON_CENTER.z + 24.6,
    maxZ: FONTANAROSSA_APRON_CENTER.z + 25.8,
  });

  // Defer distant Fontanarossa Spaceships & Helicopter GLB downloads slightly so Duomo boot chunks win bandwidth
  let deferredAerialTimer: ReturnType<typeof setTimeout> | null = null;
  if (isBrowserRuntime()) {
    deferredAerialTimer = setTimeout(() => {
      deferredAerialTimer = null;
      if (disposed) return;
      const loader = getSharedGltfLoader();
      for (let i = 0; i < shipAnchors.length; i++) {
        const { placement, anchor } = shipAnchors[i];
        const url = AERIAL_GLB_URLS[placement.key];
        loader.load(
          url,
          (gltf) => {
            if (disposed) {
              disposeNonSharedObject(gltf.scene);
              return;
            }
            const normalized = normalizeStaticCraft(gltf.scene, placement.targetLength, isSoftwareGl);
            anchor.add(normalized);
          },
          undefined,
          (err) => {
            console.warn(`[aerialAndAirport] Failed to load ${placement.key} GLB:`, err);
          },
        );
      }
      loader.load(
        AERIAL_GLB_URLS.helicopter,
        (gltf) => {
          if (disposed) {
            disposeNonSharedObject(gltf.scene);
            return;
          }
          helicopterRig = prepareHelicopterRig(gltf.scene, isSoftwareGl);
          // Dispose raw cloned source geometries/materials without touching shared textures
          gltf.scene.traverse((node) => {
            const m = node as THREE.Mesh;
            if (!m.isMesh) return;
            m.geometry?.dispose();
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            for (const mat of mats) mat?.dispose();
          });
          helicopterRig.root.visible = patrolState === 'flying';
          group.add(helicopterRig.root);
        },
        undefined,
        (err) => {
          console.warn('[aerialAndAirport] Failed to load Helicopter.glb:', err);
        },
      );
    }, 2200);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. PERIODIC FLYING HELICOPTER PATROL OVER CATANIA
  // ═══════════════════════════════════════════════════════════════════════════
  let helicopterRig: PreparedHelicopterRig | null = null;
  const patrolCurves = HELICOPTER_PATROL_ROUTES.map((route) => {
    const pts = route.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.35);
    const length = curve.getLength();
    return {
      route,
      curve,
      durationSec: Math.max(20, length / route.cruiseSpeed),
    };
  });

  // First flyover begins ~10s after load so the player sees it soon, then periodically every ~36-44s
  let patrolState: 'waiting' | 'flying' = 'waiting';
  let stateTimer = 10.0;
  let routeIndex = 0;
  let prevHeading = 0;
  let smoothedRoll = 0;
  const curPos = new THREE.Vector3();
  const nextPos = new THREE.Vector3();

  const update = (dt: number, elapsed: number, dayFactor: number): void => {
    if (disposed) return;
    const clampedDt = Math.min(0.1, Math.max(0, dt));

    // Brighten Fontanarossa landing pad edge beacons at dusk/night
    const nightBoost = 1.0 + (1.0 - Math.max(0, Math.min(1, dayFactor))) * 1.4;
    padBeaconMat.emissiveIntensity = (1.15 + 0.3 * Math.sin(elapsed * 2.2)) * nightBoost;

    if (patrolState === 'waiting') {
      stateTimer -= clampedDt;
      if (helicopterRig) helicopterRig.root.visible = false;
      if (stateTimer <= 0) {
        patrolState = 'flying';
        stateTimer = 0;
        const active = patrolCurves[routeIndex];
        active.curve.getPointAt(0, curPos);
        active.curve.getPointAt(0.01, nextPos);
        prevHeading = Math.atan2(nextPos.x - curPos.x, nextPos.z - curPos.z);
        smoothedRoll = 0;
      }
      return;
    }

    const active = patrolCurves[routeIndex];
    stateTimer += clampedDt;
    const t = stateTimer / active.durationSec;
    if (t >= 1.0) {
      patrolState = 'waiting';
      stateTimer = active.route.pauseAfterSec;
      routeIndex = (routeIndex + 1) % patrolCurves.length;
      if (helicopterRig) helicopterRig.root.visible = false;
      return;
    }

    if (!helicopterRig) return;
    helicopterRig.root.visible = true;

    active.curve.getPointAt(t, curPos);
    active.curve.getPointAt(Math.min(1, t + 0.008), nextPos);

    // Subtle organic hover/wind undulation along flight corridor
    const altBob = Math.sin(elapsed * 0.9) * 1.4;
    helicopterRig.root.position.set(curPos.x, curPos.y + altBob, curPos.z);

    const heading = Math.atan2(nextPos.x - curPos.x, nextPos.z - curPos.z);
    let dYaw = heading - prevHeading;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    prevHeading = heading;

    const yawRate = clampedDt > 1e-4 ? dYaw / clampedDt : 0;
    const targetRoll = Math.max(-0.34, Math.min(0.34, -yawRate * 1.65));
    smoothedRoll += (targetRoll - smoothedRoll) * Math.min(1, clampedDt * 4.5);

    helicopterRig.root.rotation.order = 'YXZ';
    helicopterRig.root.rotation.set(0.095, heading, smoothedRoll);

    // High-RPM main rotor (+Y) & tail rotor (+X)
    helicopterRig.mainRotorPivot.rotation.y = (elapsed * 24.0) % (Math.PI * 2);
    helicopterRig.tailRotorPivot.rotation.x = (elapsed * 46.0) % (Math.PI * 2);

    // Double-pulse aviation anti-collision strobe beacon
    const strobeCycle = elapsed % 1.35;
    const strobeOn =
      (strobeCycle > 0.0 && strobeCycle < 0.08) ||
      (strobeCycle > 0.16 && strobeCycle < 0.24);
    helicopterRig.strobeMat.emissiveIntensity = strobeOn ? 4.2 * nightBoost : 0.15;
    for (let i = 0; i < helicopterRig.navLightMats.length; i++) {
      helicopterRig.navLightMats[i].emissiveIntensity = 1.8 * nightBoost;
    }
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    if (deferredAerialTimer !== null) {
      clearTimeout(deferredAerialTimer);
      deferredAerialTimer = null;
    }
    disposeNonSharedObject(group);
    group.clear();
    helicopterRig = null;
  };

  return { group, update, dispose };
}
