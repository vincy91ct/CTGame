import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const CAR_DASHBOARD_GLB_URL = new URL('../assets/vehicles/car-dashboard.glb', import.meta.url).href;

/** Native dimensions & driver-side coordinates of car-dashboard.glb after rotation.y = Math.PI (+Z forward, +X driver left) */
export const DASHBOARD_BASE_WIDTH = 1.50;
export const DASHBOARD_WHEEL_LOCAL = {
  x: 0.370,
  y: 0.300,
  z: -0.3388,
  /** Positive X rotation tilts top of column forward (+Z toward windshield) */
  tiltX: 0.4509,
  /** Centerline radius & axial offset of the leveled wheel rim in Catania +Z-forward coordinates */
  rimR: 0.181,
  rimZ: -0.0334,
} as const;

interface PreparedDashboardTemplate {
  bodyGeo: THREE.BufferGeometry;
  bodyMat: THREE.MeshStandardMaterial;
  ambientGeo: THREE.BufferGeometry | null;
  wheelGeo: THREE.BufferGeometry | null;
  wheelMat: THREE.MeshStandardMaterial | null;
}

let cachedTemplate: PreparedDashboardTemplate | null = null;
let templatePromise: Promise<PreparedDashboardTemplate | null> | null = null;
let sharedLoader: GLTFLoader | null = null;

function canLoadDashboardInRuntime(): boolean {
  return typeof window !== 'undefined' && typeof fetch === 'function';
}

function getLoader(): GLTFLoader {
  if (!sharedLoader) {
    THREE.Cache.enabled = true;
    sharedLoader = new GLTFLoader();
  }
  return sharedLoader;
}

// ============================================================================
// SHARED LIVE TELEMETRY CANVAS TEXTURES & AMBIENT LED MATERIAL
// ============================================================================

interface LiveCanvasSlot {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  mat: THREE.MeshStandardMaterial;
}

let _clusterSlot: LiveCanvasSlot | null = null;
let _ambientLedMat: THREE.MeshStandardMaterial | null = null;
let _backingMat: THREE.MeshStandardMaterial | null = null;
let _clusterGeo: THREE.PlaneGeometry | null = null;
let _lastTelemetryKey = '';

function getDashBackingMat(): THREE.MeshStandardMaterial {
  if (!_backingMat) {
    _backingMat = new THREE.MeshStandardMaterial({
      color: 0x05080f,
      roughness: 0.25,
      metalness: 0.2,
    });
  }
  return _backingMat;
}

export function getLiveDashAmbientMat(): THREE.MeshStandardMaterial {
  if (!_ambientLedMat) {
    _ambientLedMat = new THREE.MeshStandardMaterial({
      color: 0x38e8ff,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.25,
      roughness: 0.22,
      metalness: 0.12,
    });
  }
  return _ambientLedMat;
}

function ensureClusterSlot(): LiveCanvasSlot {
  if (_clusterSlot) return _clusterSlot;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 1.15,
    roughness: 0.18,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  _clusterSlot = { canvas, ctx, tex, mat };
  drawClusterCanvas(_clusterSlot, 0, 0, 75, false, false, 0.15, false);
  return _clusterSlot;
}

function drawClusterCanvas(
  slot: LiveCanvasSlot,
  kmh: number,
  gear: number,
  nos: number,
  nosActive: boolean,
  drifting: boolean,
  rpmNorm: number,
  sirenActive: boolean,
): void {
  const { ctx, canvas, tex } = slot;
  const w = canvas.width;
  const h = canvas.height;
  const kInt = Math.max(0, Math.round(kmh));
  const rpmClamped = Math.max(0, Math.min(1.04, rpmNorm));
  const redline = rpmClamped >= 0.84;

  // Deep high-contrast automotive OLED cluster backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, nosActive ? '#051526' : '#070b12');
  bg.addColorStop(1, '#0b121e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Outer sleek frame hairline
  ctx.strokeStyle = nosActive ? '#38f8ff' : drifting ? '#ff8b38' : 'rgba(90, 190, 240, 0.38)';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  // ---- LEFT ZONE: RPM Bar + Progressive Shift LEDs ----
  ctx.fillStyle = 'rgba(180, 212, 240, 0.72)';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('RPM x1000', 18, 22);

  const rpmDisplay = (rpmClamped * 8.0).toFixed(1);
  ctx.fillStyle = redline ? '#ff4a4a' : '#e6f3ff';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(rpmDisplay, 168, 22);

  // Segmented RPM tachometer ladder (12 segments)
  const segCount = 12;
  const segX0 = 18;
  const segW = 10;
  const segGap = 3;
  for (let i = 0; i < segCount; i++) {
    const frac = (i + 1) / segCount;
    const active = rpmClamped >= frac - 0.04;
    const x = segX0 + i * (segW + segGap);
    const barH = 26 + i * 3.8;
    const y = 112 - barH;
    let color = '#162233';
    if (active) {
      if (frac >= 0.82) color = '#ff3b3b';
      else if (frac >= 0.65) color = '#ffb020';
      else color = nosActive ? '#48f8ff' : '#2ee5b5';
    }
    ctx.fillStyle = color;
    ctx.fillRect(x, y, segW, barH);
  }

  // Shift warning / ABS micro badge
  ctx.fillStyle = redline ? '#ff3b3b' : '#1b2b40';
  ctx.fillRect(18, 124, 150, 22);
  ctx.fillStyle = redline ? '#ffffff' : '#6ea8cf';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(redline ? 'SHIFT UP!' : 'ABS · TCS ON', 93, 135);

  // ---- CENTER ZONE: Digital Speedometer + Gear Badge ----
  ctx.fillStyle = '#f5f9ff';
  ctx.font = '900 72px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kInt), 256, 62);

  ctx.fillStyle = 'rgba(170, 206, 238, 0.78)';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('KM/H', 256, 114);

  // ---- RIGHT ZONE: Gear Badge + NOS Gauge ----
  const gearStr = gear < 0 ? 'R' : gear === 0 ? 'N' : String(gear);
  ctx.fillStyle = gear < 0 ? '#3a1218' : nosActive ? '#0a2d40' : '#131f30';
  ctx.fillRect(352, 16, 140, 68);
  ctx.strokeStyle = gear < 0 ? '#ff5c5c' : nosActive ? '#38f8ff' : drifting ? '#ff9336' : '#3a668a';
  ctx.lineWidth = 2;
  ctx.strokeRect(352, 16, 140, 68);

  ctx.fillStyle = 'rgba(165, 200, 230, 0.75)';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('GEAR', 364, 34);
  if (sirenActive) {
    ctx.fillStyle = '#48b8ff';
    ctx.fillText('112', 364, 66);
  } else if (drifting) {
    ctx.fillStyle = '#ff9436';
    ctx.fillText('DRIFT', 364, 66);
  }

  ctx.fillStyle = gear < 0 ? '#ff6464' : nosActive ? '#56faff' : '#ffd166';
  ctx.font = '900 54px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(gearStr, 478, 52);

  // NOS bar
  ctx.fillStyle = 'rgba(175, 210, 240, 0.75)';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('NITRO BOOST', 352, 102);

  ctx.fillStyle = '#122033';
  ctx.fillRect(352, 116, 140, 24);
  const fillW = Math.max(0, Math.min(1, nos / 100)) * 140;
  ctx.fillStyle = nosActive ? '#44fbff' : nos >= 14 ? '#20c4ff' : '#465870';
  ctx.fillRect(352, 116, fillW, 24);
  ctx.strokeStyle = 'rgba(110, 200, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(352, 116, 140, 24);

  tex.needsUpdate = true;
}

/** Updates GLB dashboard live instrument cluster LCD & ambient dash LED glow for the active 1st-person car. */
export function updateDashboardLiveDisplays(opts: {
  kmh: number;
  gear: number;
  nos: number;
  nosActive: boolean;
  drifting: boolean;
  rpmNorm: number;
  sirenActive?: boolean;
}): void {
  const kInt = Math.max(0, Math.round(opts.kmh));
  const rpmBucket = Math.round(Math.max(0, Math.min(1.04, opts.rpmNorm)) * 28);
  const nosBucket = Math.round(opts.nos / 3);
  const siren = !!opts.sirenActive;
  const key = `${kInt}|${opts.gear}|${rpmBucket}|${nosBucket}|${opts.nosActive ? 1 : 0}|${opts.drifting ? 1 : 0}|${siren ? 1 : 0}`;
  if (key === _lastTelemetryKey) return;
  _lastTelemetryKey = key;

  if (_clusterSlot) {
    drawClusterCanvas(_clusterSlot, opts.kmh, opts.gear, opts.nos, opts.nosActive, opts.drifting, opts.rpmNorm, siren);
  }
  if (_ambientLedMat) {
    if (opts.nosActive) {
      _ambientLedMat.color.setHex(0x68fbff);
      _ambientLedMat.emissive.setHex(0x38f8ff);
      _ambientLedMat.emissiveIntensity = 1.95;
    } else if (opts.drifting) {
      _ambientLedMat.color.setHex(0xffab5e);
      _ambientLedMat.emissive.setHex(0xff7b24);
      _ambientLedMat.emissiveIntensity = 1.65;
    } else {
      _ambientLedMat.color.setHex(0x38e8ff);
      _ambientLedMat.emissive.setHex(0x22d3ee);
      _ambientLedMat.emissiveIntensity = 1.20;
    }
  }
}

// ============================================================================
// GLB DASHBOARD TEMPLATE EXTRACTION & CACHE
// ============================================================================

const _flipYMat = new THREE.Matrix4().makeRotationY(Math.PI);
const _levelWheelXMat = new THREE.Matrix4().makeRotationX(-DASHBOARD_WHEEL_LOCAL.tiltX);

function clonePartBakedGeometry(mesh: THREE.Mesh, extraPreTransform?: THREE.Matrix4): THREE.BufferGeometry {
  const g = mesh.geometry.clone();
  g.applyMatrix4(mesh.matrixWorld);
  g.applyMatrix4(_flipYMat);
  if (extraPreTransform) {
    g.applyMatrix4(extraPreTransform);
  }
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/**
 * Strips the standalone protruding center infotainment tablet housing & mounting stalk
 * from car-dashboard_body so forward windshield visibility remains completely unobstructed.
 */
export function stripCenterScreenPodGeometry(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  if (!pos) return geo;
  const index = geo.getIndex();
  const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
  if (triCount === 0) return geo;

  const getVert = (t: number, corner: number) =>
    index ? index.getX(t * 3 + corner) : t * 3 + corner;
  const vertKey = (vi: number) =>
    `${Math.round(pos.getX(vi) * 1e4)},${Math.round(pos.getY(vi) * 1e4)},${Math.round(pos.getZ(vi) * 1e4)}`;

  const adj = new Map<string, number[]>();
  const triKeys: [string, string, string][] = new Array(triCount);
  const removed = new Uint8Array(triCount);
  const queue: number[] = [];

  for (let t = 0; t < triCount; t++) {
    const v0 = getVert(t, 0);
    const v1 = getVert(t, 1);
    const v2 = getVert(t, 2);
    const keys: [string, string, string] = [vertKey(v0), vertKey(v1), vertKey(v2)];
    triKeys[t] = keys;
    for (let c = 0; c < 3; c++) {
      let list = adj.get(keys[c]);
      if (!list) {
        list = [];
        adj.set(keys[c], list);
      }
      list.push(t);
    }
    // Both the raised tablet pod (y in 0.508..0.696) and its center stalk (y in 0.475..0.535)
    // protrude above the continuous curved cowl top (max y = 0.4961).
    const maxY = Math.max(pos.getY(v0), pos.getY(v1), pos.getY(v2));
    if (maxY > 0.50) {
      removed[t] = 1;
      queue.push(t);
    }
  }

  while (queue.length > 0) {
    const cur = queue.pop()!;
    const keys = triKeys[cur];
    for (let c = 0; c < 3; c++) {
      const neighbors = adj.get(keys[c]);
      if (!neighbors) continue;
      for (let i = 0; i < neighbors.length; i++) {
        const nxt = neighbors[i];
        if (!removed[nxt]) {
          removed[nxt] = 1;
          queue.push(nxt);
        }
      }
    }
  }

  let keptCount = 0;
  for (let t = 0; t < triCount; t++) {
    if (!removed[t]) keptCount++;
  }
  if (keptCount === triCount) return geo;

  if (index) {
    const useUint32 = index.array instanceof Uint32Array || pos.count > 65535;
    const filtered = useUint32 ? new Uint32Array(keptCount * 3) : new Uint16Array(keptCount * 3);
    let ptr = 0;
    for (let t = 0; t < triCount; t++) {
      if (removed[t]) continue;
      filtered[ptr++] = index.getX(t * 3);
      filtered[ptr++] = index.getX(t * 3 + 1);
      filtered[ptr++] = index.getX(t * 3 + 2);
    }
    geo.setIndex(new THREE.BufferAttribute(filtered, 1));
  } else {
    for (const attrName of Object.keys(geo.attributes)) {
      const attr = geo.getAttribute(attrName) as THREE.BufferAttribute;
      const itemSize = attr.itemSize;
      const src = attr.array as Float32Array;
      const dst = new Float32Array(keptCount * 3 * itemSize);
      let dstOff = 0;
      for (let t = 0; t < triCount; t++) {
        if (removed[t]) continue;
        const srcOff = t * 3 * itemSize;
        dst.set(src.subarray(srcOff, srcOff + 3 * itemSize), dstOff);
        dstOff += 3 * itemSize;
      }
      geo.setAttribute(attrName, new THREE.BufferAttribute(dst, itemSize, attr.normalized));
    }
  }

  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

function tuneDashboardPbrMaterial(origMat: THREE.Material, fallbackColor: number): THREE.MeshStandardMaterial {
  const std = origMat as THREE.MeshStandardMaterial;
  const map = std?.map ?? null;
  if (map) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = Math.max(map.anisotropy ?? 1, 4);
    map.needsUpdate = true;
  }
  return new THREE.MeshStandardMaterial({
    color: map ? 0xffffff : std?.color ? std.color.clone() : new THREE.Color(fallbackColor),
    map,
    normalMap: std?.normalMap ?? null,
    roughnessMap: std?.roughnessMap ?? null,
    metalnessMap: std?.metalnessMap ?? null,
    roughness: std?.roughness !== undefined ? Math.max(0.45, std.roughness) : 0.62,
    metalness: std?.metalness !== undefined ? Math.min(0.32, std.metalness) : 0.18,
    envMapIntensity: 0.9,
  });
}

function prepareDashboardTemplate(scene: THREE.Object3D): PreparedDashboardTemplate {
  scene.updateMatrixWorld(true);

  let bodyGeo: THREE.BufferGeometry | null = null;
  let bodyMat: THREE.MeshStandardMaterial | null = null;
  let ambientGeo: THREE.BufferGeometry | null = null;
  let wheelGeo: THREE.BufferGeometry | null = null;
  let wheelMat: THREE.MeshStandardMaterial | null = null;

  scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const name = obj.name.toLowerCase();
    const rawMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;

    if (name.includes('steering_wheel')) {
      // Extract wheel in its own local coordinates, rotate Y by PI (+Z forward), then cancel tiltX
      // so spinning on local Z inside colMount rotates 100% concentrically around the column shaft!
      const g = obj.geometry.clone();
      g.applyMatrix4(_flipYMat);
      g.applyMatrix4(_levelWheelXMat);
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      g.computeBoundingBox();
      g.computeBoundingSphere();
      wheelGeo = g;
      wheelMat = tuneDashboardPbrMaterial(rawMat, 0x1a1e26);
    } else if (name.includes('ambient_glow')) {
      ambientGeo = clonePartBakedGeometry(obj);
    } else if (name.includes('body')) {
      bodyGeo = stripCenterScreenPodGeometry(clonePartBakedGeometry(obj));
      bodyMat = tuneDashboardPbrMaterial(rawMat, 0x1e242e);
    }
    // Note: static decorative cluster_glow / screen_glow meshes are omitted (cluster uses live CanvasTexture; center pod is removed).
  });

  if (!bodyGeo || !bodyMat) {
    throw new Error('car-dashboard.glb missing car-dashboard_body mesh');
  }

  return {
    bodyGeo,
    bodyMat,
    ambientGeo,
    wheelGeo,
    wheelMat,
  };
}

function loadDashboardTemplate(): Promise<PreparedDashboardTemplate | null> {
  if (cachedTemplate) return Promise.resolve(cachedTemplate);
  if (templatePromise) return templatePromise;
  if (!canLoadDashboardInRuntime()) return Promise.resolve(null);

  templatePromise = new Promise<PreparedDashboardTemplate | null>((resolve) => {
    getLoader().load(
      CAR_DASHBOARD_GLB_URL,
      (gltf) => {
        try {
          const tpl = prepareDashboardTemplate(gltf.scene);
          cachedTemplate = tpl;
          resolve(tpl);
        } catch (err) {
          console.warn('[DashboardGlbLoader] Failed to prepare car-dashboard.glb:', err);
          resolve(null);
        }
      },
      undefined,
      (err) => {
        console.warn('[DashboardGlbLoader] Failed to load car-dashboard.glb:', err);
        resolve(null);
      },
    );
  });

  return templatePromise;
}

/** Kick off background download & geometry caching of car-dashboard.glb alongside vehicle models. */
export function preloadDashboardGlb(): void {
  loadDashboardTemplate();
}

// ============================================================================
// MOUNT SHARED GLB DASHBOARD + LIVE SCREENS + COAXIAL WHEEL INTO BUILT CAR
// ============================================================================

export interface MountDashboardGlbOptions {
  /** Target dashboard mount placed inside interiorGroup at vehicle's dash anchor */
  dashMount: THREE.Group;
  /** Width, vertical, and depth scale factors relative to 1.50m base GLB width */
  scaleX: number;
  scaleYZ: number;
  scaleZ: number;
  /** Tilted wheel mesh container inside steeringWheel pivot (receives rotation.x = -tiltX inverse) */
  wheelMeshMount: THREE.Group;
  /** Optional hook notified when dashboard materials attach (e.g. CSM shadow shader patcher) */
  onMaterialCreated?: (mat: THREE.Material) => void;
}

function applyTemplateToMount(tpl: PreparedDashboardTemplate, opts: MountDashboardGlbOptions): void {
  const { dashMount, scaleX, scaleYZ, scaleZ, wheelMeshMount, onMaterialCreated } = opts;

  let bodyWrapper = dashMount.getObjectByName('glb_dash_body_wrap') as THREE.Group | undefined;
  if (!bodyWrapper) {
    bodyWrapper = new THREE.Group();
    bodyWrapper.name = 'glb_dash_body_wrap';
    bodyWrapper.scale.set(scaleX, scaleYZ, scaleZ);
    dashMount.add(bodyWrapper);
  }

  // Avoid duplicate mounts if already attached
  if (!bodyWrapper.getObjectByName('glb_dash_body_mesh')) {
    const bodyMesh = new THREE.Mesh(tpl.bodyGeo, tpl.bodyMat);
    bodyMesh.name = 'glb_dash_body_mesh';
    bodyMesh.castShadow = false;
    bodyMesh.receiveShadow = true;
    onMaterialCreated?.(tpl.bodyMat);
    bodyWrapper.add(bodyMesh);

    if (tpl.ambientGeo) {
      const ambMat = getLiveDashAmbientMat();
      const ambMesh = new THREE.Mesh(tpl.ambientGeo, ambMat);
      ambMesh.name = 'glb_dash_ambient_mesh';
      onMaterialCreated?.(ambMat);
      bodyWrapper.add(ambMesh);
    }
  }

  // Mount steering wheel mesh concentrically inside wheelMeshMount
  if (tpl.wheelGeo && tpl.wheelMat && !wheelMeshMount.getObjectByName('glb_dash_wheel_mesh')) {
    const wheelMesh = new THREE.Mesh(tpl.wheelGeo, tpl.wheelMat);
    wheelMesh.name = 'glb_dash_wheel_mesh';
    wheelMesh.castShadow = false;
    wheelMesh.receiveShadow = true;
    onMaterialCreated?.(tpl.wheelMat);
    wheelMeshMount.add(wheelMesh);
  }
}

/**
 * Mounts the shared GLB dashboard shell, concentric steering wheel, and live digital cluster
 * onto a vehicle's interior cockpit. Safe no-op for the binary download in headless Node test runs.
 */
export function mountDashboardGlb(opts: MountDashboardGlbOptions): void {
  const { dashMount, scaleX, scaleYZ, scaleZ, onMaterialCreated } = opts;

  const bodyWrapper = new THREE.Group();
  bodyWrapper.name = 'glb_dash_body_wrap';
  bodyWrapper.scale.set(scaleX, scaleYZ, scaleZ);
  dashMount.add(bodyWrapper);

  // Live digital instrument cluster panel behind the steering wheel (crisp CanvasTexture telemetry)
  if (typeof document !== 'undefined') {
    if (!_clusterGeo) _clusterGeo = new THREE.PlaneGeometry(0.270, 0.076);

    const backingMat = getDashBackingMat();
    onMaterialCreated?.(backingMat);

    const clusterSlot = ensureClusterSlot();
    onMaterialCreated?.(clusterSlot.mat);
    const clusterBack = new THREE.Mesh(_clusterGeo, backingMat);
    clusterBack.position.set(DASHBOARD_WHEEL_LOCAL.x, 0.3545, -0.0845);
    clusterBack.rotation.set(0.1396, Math.PI, 0);
    bodyWrapper.add(clusterBack);

    const clusterMesh = new THREE.Mesh(_clusterGeo, clusterSlot.mat);
    clusterMesh.name = 'glb_dash_cluster_lcd';
    clusterMesh.position.set(DASHBOARD_WHEEL_LOCAL.x, 0.3545, -0.0870);
    clusterMesh.rotation.set(0.1396, Math.PI, 0);
    bodyWrapper.add(clusterMesh);
  }

  if (cachedTemplate) {
    applyTemplateToMount(cachedTemplate, opts);
    return;
  }

  if (!canLoadDashboardInRuntime()) return;

  loadDashboardTemplate().then((tpl) => {
    if (!tpl) return;
    applyTemplateToMount(tpl, opts);
    dashMount.updateMatrixWorld(true);
    opts.wheelMeshMount.updateMatrixWorld(true);
  });
}
