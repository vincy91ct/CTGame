import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pick, damp, lerp } from '../utils';
import type { OrientedAABB } from '../world/orientedFrame';
import { circleIntersectsColliderList } from '../world/colliderGrid';

export interface PedestrianVehicleThreat {
  x: number;
  z: number;
  vx: number;
  vz: number;
  bodyRadius: number;
  exploded?: boolean;
}

export interface PedestrianCorpseRef {
  id: number;
  x: number;
  z: number;
  isDead: boolean;
}

export interface PedestrianEmsRef {
  x: number;
  z: number;
  radius: number;
}

export interface PedestrianStepContext {
  colliders?: readonly OrientedAABB[];
  vehicles?: ReadonlyArray<PedestrianVehicleThreat>;
  corpses?: ReadonlyArray<PedestrianCorpseRef>;
  emsResponders?: ReadonlyArray<PedestrianEmsRef>;
}

// ============================================================================
// TIPI PUBBLICI
// ============================================================================

/** Tipologia di pedone. 'stroller' = adulto che spinge un passeggino con un neonato. */
export type PedKind = 'adult' | 'child' | 'stroller' | 'elder';

export interface PedOptions {
  /** Se omesso, la tipologia viene estratta con pickPedKind(rng). */
  kind?: PedKind;
}

/** Distribuzione di default: ~62% adulti, 14% bambini, 8% passeggini, 16% anziani. */
export function pickPedKind(rng: () => number): PedKind {
  const r = rng();
  if (r < 0.62) return 'adult';
  if (r < 0.76) return 'child';
  if (r < 0.84) return 'stroller';
  return 'elder';
}

type ShirtPattern = 'plain' | 'striped' | 'plaid' | 'dots' | 'knit';
type Upper = 'tee' | 'long' | 'hoodie' | 'jacket' | 'tank' | 'dress';
type Lower = 'pants' | 'shorts' | 'skirt';
type HairStyle =
  | 'short' | 'buzz' | 'bob' | 'long' | 'ponytail' | 'pigtails' | 'bun'
  | 'curly' | 'afro' | 'bald' | 'cap' | 'beanie' | 'flatcap' | 'sunhat'
  | 'hijab' | 'turban';

// ============================================================================
// PALETTE
// ============================================================================

const SKIN_TONES = [0xf6dcc4, 0xefc7a0, 0xe3b58b, 0xcd9468, 0xa8704a, 0x8a5634, 0x6b4128, 0x4a2c1c];

const ADULT_TOPS = [0xf0c040, 0x5ab8b8, 0xe27494, 0x7dc262, 0xb48cd8, 0xf29f68, 0xded9cf, 0x4b749f,
  0x2f4f6f, 0xb23a48, 0x4f7a5a, 0x808c98, 0xd9a441, 0x6a4c93, 0x1f2328, 0xff7043];
const KID_TOPS = [0xff6b6b, 0xffd93d, 0x6bcB77, 0x4d96ff, 0xff9f45, 0xc77dff, 0xff7eb6, 0x2ec4b6];
const ELDER_TOPS = [0xb9a99a, 0x7d8a8f, 0x8a6f6a, 0xcbbfa5, 0x5b6770, 0x9a8c7a, 0x6f7f6a];
const JACKET_COLORS = [0x2f3948, 0x6b5b49, 0x3b5c49, 0x7a3b3b, 0x8f8f94, 0x1f2328, 0xb08a4a, 0x35557a];
const PANTS_COLORS = [0x2f3c4f, 0x262930, 0x6b5b49, 0x434d59, 0x8f7c64, 0x3f5f8a, 0x2e4468, 0xc9b99a];
const SKIRT_COLORS = [0x2f3c4f, 0x7a3b4a, 0x3b6e62, 0xc9a96a, 0x1f2328, 0x8f5fa8, 0xd9a0a8];
const SHOE_COLORS = [0x282c34, 0xdcdad2, 0x5c3c28, 0x3b4d63, 0x7a2f2f];
const KID_SHOE_COLORS = [0xe74c3c, 0x3498db, 0xf1c40f, 0x2ecc71, 0xffffff, 0xff8fb1];
const SCARF_COLORS = [0xf2f0ea, 0x2f3948, 0x7a3b4a, 0x3b6e62, 0xc9a96a, 0x1f2328, 0x8f5fa8];
const HAT_COLORS = [0x2f547a, 0x3b6e52, 0xd49638, 0x343840, 0x9e4b4b, 0xe8e2d4];
const BALLOON_COLORS = [0xff4d4d, 0xffd93d, 0x4d96ff, 0x6bcb77, 0xc77dff, 0xff8fb1];

// ============================================================================
// TEXTURE PROCEDURALI (CACHE)
// ============================================================================

const pedTexCache = new Map<string, THREE.CanvasTexture>();

function getPedTex(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true
): THREE.CanvasTexture {
  const cached = pedTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  pedTexCache.set(key, tex);
  return tex;
}

function getPedFabricBump(): THREE.CanvasTexture {
  return getPedTex(
    'ped_fabric_bump',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) {
        for (let x = 0; x < w; x += 4) {
          ctx.fillStyle = (x + y) % 8 === 0 ? '#9a9a9a' : '#686868';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    },
    false
  );
}

/** Tessuto neutro per maglie/camicie/vestiti (tinto dal colore del materiale) */
function getShirtTex(pattern: ShirtPattern): THREE.CanvasTexture {
  return getPedTex(`ped_shirt_${pattern}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#eceef2';
    ctx.fillRect(0, 0, w, h);

    if (pattern === 'striped') {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      for (let y = 0; y < h; y += 28) ctx.fillRect(0, y, w, 10);
    } else if (pattern === 'plaid') {
      ctx.fillStyle = 'rgba(0,0,0,0.13)';
      for (let x = 0; x < w; x += 64) ctx.fillRect(x, 0, 22, h);
      for (let y = 0; y < h; y += 64) ctx.fillRect(0, y, w, 22);
      ctx.fillStyle = 'rgba(0,0,0,0.05)';
      for (let x = 32; x < w; x += 64) ctx.fillRect(x, 0, 4, h);
      for (let y = 32; y < h; y += 64) ctx.fillRect(0, y, w, 4);
    } else if (pattern === 'dots') {
      ctx.fillStyle = 'rgba(0,0,0,0.17)';
      for (let y = 12, row = 0; y < h; y += 26, row++) {
        for (let x = (row % 2) * 13 + 6; x < w; x += 26) {
          ctx.beginPath();
          ctx.arc(x, y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (pattern === 'knit') {
      for (let x = 0; x < w; x += 8) {
        ctx.fillStyle = (x / 8) % 2 === 0 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.10)';
        ctx.fillRect(x, 0, 4, h);
      }
    } else {
      ctx.strokeStyle = 'rgba(0,0,0,0.045)';
      ctx.lineWidth = 1;
      for (let i = -h; i < w + h; i += 6) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();
      }
    }

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(0,0,0,0.14)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}

/** Tessuto neutro per pantaloni/jeans (tinto dal colore del materiale) */
function getTrousersTex(): THREE.CanvasTexture {
  return getPedTex('ped_trousers_neutral', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#dcdfe4';
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, y, w, 2);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();
  });
}

/** Grana pelle neutra (tinta da headMat.color) */
function getNeutralSkinTex(): THREE.CanvasTexture {
  return getPedTex('ped_skin_neutral', 128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#eae2dc');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 600; i++) {
      const x = (i * 37) % w;
      const y = (i * 61) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(x, y, 2, 2);
    }
  });
}

// ============================================================================
// CACHE GEOMETRIE E MATERIALI
// ============================================================================

const pedGeoCache = new Map<string, THREE.BufferGeometry>();
function cachedGeo<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  let g = pedGeoCache.get(key) as T | undefined;
  if (!g) { g = create(); pedGeoCache.set(key, g); }
  return g;
}

const pedMatCache = new Map<string, THREE.MeshStandardMaterial>();
function cachedMat(key: string, create: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = pedMatCache.get(key);
  if (!m) { m = create(); pedMatCache.set(key, m); }
  return m;
}

const getScleraMat = () => cachedMat('ped_sclera', () => new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.22 }));
const getPupilMat = () => cachedMat('ped_pupil', () => new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.15 }));

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0, y = 0, z = 0,
  shadow = false
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  parent.add(m);
  return m;
}

/** Quota z della superficie del cranio in (x, y) — usata per appoggiare i tratti del viso. */
function faceZ(x: number, y: number): number {
  const nx = x / 0.2162;
  const ny = (y - 0.18) / 0.2438;
  return 0.23 * Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
}

/** Punti distribuiti (spirale di Fibonacci) sulla semisfera superiore, y in [yMin, 1]. */
function fibHemisphere(n: number, yMin: number): Array<[number, number, number]> {
  const pts: Array<[number, number, number]> = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (1 - yMin) * ((i + 0.5) / n);
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * 2.39996323;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

/** Ciuffi ricci: tante piccole sfere unite in un'unica geometria. */
function curlyHairGeo() {
  return cachedGeo('ped_curly_hair', () => {
    const parts: THREE.BufferGeometry[] = [];
    for (const [x, y, z] of fibHemisphere(18, 0.05)) {
      if (z > 0.45 && y < 0.62) continue; // lascia libera la fronte
      const g = new THREE.SphereGeometry(0.078, 6, 5);
      g.translate(x * 0.215, 0.2 + y * 0.22, -0.01 + z * 0.215);
      parts.push(g);
    }
    return mergeGeometries(parts, false)!;
  });
}

/** Capelli afro / voluminosi. */
function afroHairGeo() {
  return cachedGeo('ped_afro_hair', () => {
    const parts: THREE.BufferGeometry[] = [];
    const core = new THREE.SphereGeometry(0.26, 12, 10);
    core.scale(1.02, 0.96, 1.0);
    core.translate(0, 0.31, -0.07);
    parts.push(core);
    for (const [x, y, z] of fibHemisphere(16, -0.1)) {
      if (z > 0.35 && y < 0.7) continue;
      const g = new THREE.SphereGeometry(0.085, 6, 5);
      g.translate(x * 0.265, 0.31 + y * 0.25, -0.07 + z * 0.265);
      parts.push(g);
    }
    return mergeGeometries(parts, false)!;
  });
}

/** Turbante: calotta + tre anelli sovrapposti. */
function turbanGeo() {
  return cachedGeo('ped_turban', () => {
    const parts: THREE.BufferGeometry[] = [];
    const dome = new THREE.SphereGeometry(0.235, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
    dome.translate(0, 0.3, -0.01);
    parts.push(dome);
    const rings: Array<[number, number, number]> = [[0.2, 0.06, 0.33], [0.17, 0.06, 0.385], [0.12, 0.055, 0.43]];
    for (const [r, tube, y] of rings) {
      const t = new THREE.TorusGeometry(r, tube, 8, 14);
      t.rotateX(Math.PI / 2);
      t.translate(0, y, -0.01);
      parts.push(t);
    }
    return mergeGeometries(parts, false)!;
  });
}

// ============================================================================
// CLASSE PEDESTRIAN
// ============================================================================

/**
 * Pedone che cammina lungo un anello di marciapiede, con rig umano articolato
 * e comportamento di caduta/knockdown.
 *
 * Tipologie: adulto, bambino, adulto con passeggino (con neonato), anziano
 * (bastone, andatura curva). Carnagione, capelli (lisci/ricci/afro), copricapi
 * (cappellino, cappello di paglia, coppola, berretto, hijab, turbante),
 * abbigliamento e corporatura sono tutti variabili.
 *
 * Struttura: `group` = radice (posizione + imbardata); dentro c'è `body`,
 * il perno che si inclina quando il pedone cade. Il passeggino è figlio di
 * `group`, quindi resta in piedi anche se il genitore cade.
 */
export class Pedestrian {
  group = new THREE.Group();
  x = 0; z = 0; heading = 0;
  readonly kind: PedKind;

  private baseGroundY = 0;
  private _pos3 = new THREE.Vector3();
  private waypoints: Array<{ x: number; z: number }> = [];
  private targetIdx = 0;
  private speed = 1.8;
  private rng: () => number;

  state: 'walk' | 'flee' | 'curious' | 'fall' | 'rest' | 'injured' | 'dead' | 'loaded' = 'walk';
  hp = 2;
  emsClaimed = false;
  emsAssessed = false;
  /** Deterministic ~50/50 split: half of citizens flee in panic, half stop curiously to watch. */
  readonly curiousDisposition: boolean;
  private poseSettled = false;
  private beingCarried = false;
  private fleeTimer = 0;
  private fleeDirX = 0;
  private fleeDirZ = 1;
  private curiousTargetX = 0;
  private curiousTargetZ = 0;
  private curiousStandX = 0;
  private curiousStandZ = 0;
  private curiousTimer = 0;
  private curiousCorpseId = -1;
  private curiousArrived = false;
  private curiousStandAngle = 0;
  private curiousStandRadius = 4.2;
  private seenCorpseCooldown = 0;
  private lastSeenCorpseId = -1;
  private fallTimer = 0;
  private restTimer = 0;
  private fallVel = { x: 0, z: 0 };
  private fallTilt = 0;
  private fallRoll = 0;
  private fallSign = 1;
  private bobT = 0;
  private time = 0;
  private blinkTimer = 3.0;
  private fallCooldown = 0;
  private bodyMat!: THREE.MeshStandardMaterial;
  private headMat!: THREE.MeshStandardMaterial;
  private bloodPool!: THREE.Mesh;
  private shadowCasters: THREE.Mesh[] = [];
  private shadowsEnabled = true;

  // Parametri di andatura (variano per tipologia)
  private stepRate = 1;
  private stepBounce = 0.036;
  private hipAmp = 0.46;
  private armAmp = 0.36;
  private stoop = 0;
  private pelvisBaseY = 0.995;
  private pushPose = false;
  private calmRightArm = false;

  // Perno di inclinazione (caduta) + rig
  private body = new THREE.Group();
  private pelvisPivot = new THREE.Group();
  private torsoPivot = new THREE.Group();
  private headPivot = new THREE.Group();
  private leftShoulder = new THREE.Group();
  private leftElbow = new THREE.Group();
  private rightShoulder = new THREE.Group();
  private rightElbow = new THREE.Group();
  private leftHip = new THREE.Group();
  private leftKnee = new THREE.Group();
  private rightHip = new THREE.Group();
  private rightKnee = new THREE.Group();
  private eyelids: THREE.Mesh[] = [];

  // Extra
  private handItem: THREE.Group | null = null;   // bastone o palloncino (mano destra)
  private isBalloon = false;
  private wheels: THREE.Group[] = [];
  private wheelR: number[] = [];

  constructor(
    homeX: number,
    homeZ: number,
    rng: () => number,
    ring = 14,
    initialGroundY = 0,
    customWaypoints?: Array<{ x: number; z: number }>,
    opts?: PedOptions
  ) {
    this.x = homeX; this.z = homeZ;
    this.baseGroundY = initialGroundY;
    this.rng = rng;
    this.curiousDisposition = rng() < 0.5;

    const kind = opts?.kind ?? pickPedKind(rng);
    this.kind = kind;

    // Velocità e ritmo del passo per tipologia
    if (kind === 'child') { this.speed = 1.6 + rng() * 0.9; this.stepRate = 1.25; this.stepBounce = 0.06; this.hipAmp = 0.52; this.armAmp = 0.5; }
    else if (kind === 'elder') { this.speed = 0.85 + rng() * 0.5; this.stepRate = 0.8; this.stepBounce = 0.02; this.hipAmp = 0.34; this.armAmp = 0.22; this.stoop = 0.16; }
    else if (kind === 'stroller') { this.speed = 1.1 + rng() * 0.5; this.stepBounce = 0.03; this.hipAmp = 0.4; this.pushPose = true; }
    else { this.speed = 1.45 + rng() * 0.9; }
    this.blinkTimer = 1.4 + rng() * 3.8;

    this.waypoints = customWaypoints && customWaypoints.length >= 2
      ? customWaypoints
      : [
          { x: homeX, z: homeZ - ring },
          { x: homeX + ring, z: homeZ },
          { x: homeX, z: homeZ + ring },
          { x: homeX - ring, z: homeZ },
        ];
    this.targetIdx = Math.floor(rng() * this.waypoints.length);
    if (customWaypoints && customWaypoints.length >= 2) {
      const startWp = this.waypoints[this.targetIdx];
      this.x = startWp.x;
      this.z = startWp.z;
      this.targetIdx = (this.targetIdx + 1) % this.waypoints.length;
      const nextWp = this.waypoints[this.targetIdx];
      this.heading = Math.atan2(nextWp.x - this.x, nextWp.z - this.z);
    }

    this.body.rotation.order = 'XZY';
    this.group.add(this.body);
    if (kind === 'stroller') this.fallSign = -1; // il genitore cade all'indietro, lontano dal passeggino

    this.build(rng, kind);

    // Subtle ground decal shown only when injured/killed
    const bloodMat = cachedMat('ped_blood_pool', () => new THREE.MeshStandardMaterial({
      color: 0x5c0e13,
      roughness: 0.78,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
    }));
    const bloodGeo = cachedGeo('ped_blood_geo', () => new THREE.CircleGeometry(0.62, 14).rotateX(-Math.PI / 2));
    this.bloodPool = new THREE.Mesh(bloodGeo, bloodMat);
    this.bloodPool.position.set(0, 0.035, 0.35);
    this.bloodPool.visible = false;
    this.group.add(this.bloodPool);

    this.group.position.set(this.x, initialGroundY, this.z);
    this.group.rotation.y = this.heading;
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.castShadow) {
        this.shadowCasters.push(obj);
      }
    });
  }

  /** Dynamically toggle shadow casting by distance so distant pedestrians skip CSM shadow passes. */
  setShadowsEnabled(enabled: boolean) {
    if (this.shadowsEnabled === enabled) return;
    this.shadowsEnabled = enabled;
    for (let i = 0; i < this.shadowCasters.length; i++) {
      this.shadowCasters[i].castShadow = enabled;
    }
  }

  // --------------------------------------------------------------------------
  // COSTRUZIONE DEL RIG
  // --------------------------------------------------------------------------

  private build(rng: () => number, kind: PedKind) {
    const isChild = kind === 'child';
    const isElder = kind === 'elder';
    const isStroller = kind === 'stroller';
    const fem = rng() < 0.5;

    // ---- Carnagione, capelli, occhi ----
    const skinIdx = Math.floor(rng() * SKIN_TONES.length);
    const skinCol = SKIN_TONES[skinIdx];

    let hairCol: number;
    if (isElder) hairCol = pick(rng, [0xd8d8dc, 0xb9bcc2, 0x8d9096, 0x6f737a, 0xe6e2da]);
    else if (skinIdx >= 3) hairCol = pick(rng, [0x16161a, 0x16161a, 0x221a15, 0x2b1d14, 0x3a2618]);
    else hairCol = pick(rng, [0x16161a, 0x221a15, 0x4a3222, 0x7c5434, 0xc8a468, 0xe0c58a, 0x8a3b22, 0x2b1d14]);

    const irisCol = skinIdx >= 3
      ? pick(rng, [0x3b2417, 0x2a1a10, 0x4a3020])
      : pick(rng, [0x3b2417, 0x4a3020, 0x5b7aa3, 0x5f8f6a, 0x7b8a96, 0x6b4a2b]);

    // ---- Stile capelli ----
    let hairStyle: HairStyle;
    if (isChild) {
      hairStyle = fem
        ? pick(rng, ['pigtails', 'ponytail', 'bun', 'short', 'curly', 'beanie', 'cap'] as const)
        : pick(rng, ['short', 'short', 'buzz', 'curly', 'cap', 'beanie'] as const);
    } else if (isElder) {
      hairStyle = fem
        ? pick(rng, ['bun', 'short', 'short', 'hijab', 'sunhat'] as const)
        : pick(rng, ['bald', 'short', 'flatcap', 'flatcap', 'buzz'] as const);
    } else if (fem) {
      hairStyle = pick(rng, ['bob', 'long', 'long', 'ponytail', 'bun', 'short', 'hijab', 'cap', 'sunhat', 'curly', 'afro'] as const);
    } else {
      hairStyle = pick(rng, ['short', 'short', 'buzz', 'curly', 'afro', 'bald', 'cap', 'beanie', 'flatcap', 'turban', 'sunhat'] as const);
    }
    // capelli ricci/crespi più frequenti con carnagioni scure
    const straightStyles: HairStyle[] = ['short', 'bob', 'long', 'ponytail', 'pigtails', 'buzz'];
    if (skinIdx >= 5 && rng() < 0.5 && straightStyles.includes(hairStyle)) {
      hairStyle = isChild || rng() < 0.5 ? 'curly' : 'afro';
    }
    if (isChild && hairStyle === 'afro') hairStyle = 'curly';

    // ---- Vestiti ----
    let upper: Upper;
    if (isChild) upper = fem ? pick(rng, ['tee', 'hoodie', 'dress', 'long', 'dress'] as const) : pick(rng, ['tee', 'tee', 'hoodie', 'long'] as const);
    else if (isElder) upper = fem && rng() < 0.35 ? 'dress' : pick(rng, ['long', 'jacket', 'jacket', 'tee'] as const);
    else if (fem) upper = pick(rng, ['tee', 'long', 'hoodie', 'jacket', 'tank', 'dress', 'dress'] as const);
    else upper = pick(rng, ['tee', 'tee', 'long', 'hoodie', 'jacket', 'tank'] as const);

    const sleeve: 'short' | 'long' | 'none' =
      upper === 'tank' ? 'none' : upper === 'tee' || upper === 'dress' ? 'short' : 'long';

    let lower: Lower;
    if (upper === 'dress') lower = 'skirt';
    else if (fem && rng() < 0.14) lower = 'skirt';
    else if (!isElder && rng() < 0.2) lower = 'shorts';
    else lower = 'pants';

    const pattern: ShirtPattern =
      upper === 'tee' ? pick(rng, ['plain', 'plain', 'striped', 'plaid', 'dots'] as const)
      : upper === 'long' ? pick(rng, ['plain', 'plain', 'striped', 'plaid', 'knit'] as const)
      : upper === 'jacket' ? pick(rng, ['plain', 'striped'] as const)
      : upper === 'dress' ? pick(rng, ['plain', 'dots', 'plaid'] as const)
      : 'plain';

    const topPalette = isChild ? KID_TOPS : isElder ? ELDER_TOPS : ADULT_TOPS;
    const bodyCol = pick(rng, topPalette);
    const pantsCol = pick(rng, PANTS_COLORS);
    const shoeCol = isChild ? pick(rng, KID_SHOE_COLORS) : pick(rng, SHOE_COLORS);

    const fabricBump = getPedFabricBump();

    this.bodyMat = cachedMat(`ped_body|${bodyCol}|${pattern}`, () => new THREE.MeshStandardMaterial({
      color: bodyCol,
      map: getShirtTex(pattern),
      bumpMap: fabricBump,
      bumpScale: 0.01,
      roughness: 0.72,
    }));
    let jacketMat: THREE.MeshStandardMaterial | null = null;
    if (upper === 'jacket') {
      const jc = pick(rng, JACKET_COLORS);
      jacketMat = cachedMat(`ped_jacket|${jc}`, () => new THREE.MeshStandardMaterial({
        color: jc, map: getShirtTex('plain'), bumpMap: fabricBump, bumpScale: 0.014, roughness: 0.68,
      }));
    }
    const topMat = jacketMat ?? this.bodyMat;

    this.headMat = cachedMat(`ped_skin|${skinCol}`, () => new THREE.MeshStandardMaterial({
      color: skinCol,
      map: getNeutralSkinTex(),
      roughness: 0.54,
    }));
    const headMat = this.headMat;

    const pantsMat = cachedMat(`ped_pants|${pantsCol}`, () => new THREE.MeshStandardMaterial({
      color: pantsCol,
      map: getTrousersTex(),
      bumpMap: fabricBump,
      bumpScale: 0.012,
      roughness: 0.82,
    }));
    const hairMat = cachedMat(`ped_hair|${hairCol}`, () => new THREE.MeshStandardMaterial({ color: hairCol, roughness: 0.84 }));
    const shoeMat = cachedMat(`ped_shoe|${shoeCol}`, () => new THREE.MeshStandardMaterial({ color: shoeCol, roughness: 0.7 }));
    const soleMat = cachedMat('ped_sole', () => new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.76 }));
    const beltMat = cachedMat('ped_belt', () => new THREE.MeshStandardMaterial({ color: 0x2b221c, roughness: 0.55 }));

    let skirtMat = topMat;
    if (lower === 'skirt' && upper !== 'dress') {
      const sc = pick(rng, SKIRT_COLORS);
      skirtMat = cachedMat(`ped_skirt|${sc}`, () => new THREE.MeshStandardMaterial({
        color: sc, map: getShirtTex('plain'), bumpMap: fabricBump, bumpScale: 0.01, roughness: 0.78,
      }));
    }
    // gambe scoperte (shorts / gonna senza calze) oppure collant
    const bareLegs = lower === 'shorts' || (lower === 'skirt' && rng() < 0.55);
    const legMat = lower === 'pants' ? pantsMat : bareLegs ? headMat : pantsMat;

    // ---- Proporzioni ----
    let scaleY: number, scaleXZ: number;
    if (isChild) { scaleY = 0.42 + rng() * 0.1; scaleXZ = 0.45 + rng() * 0.07; }
    else if (isElder) { scaleY = 0.63 + rng() * 0.07; scaleXZ = 0.64 + rng() * 0.09; }
    else { scaleY = 0.66 + rng() * 0.1; scaleXZ = 0.62 + rng() * 0.14; }

    const heft = 0.94 + rng() * 0.18;
    const torsoSX = (isChild ? 0.95 : fem ? 0.92 : 1.04) * heft;
    const pelvisSX = (isChild ? 0.95 : fem ? 1.08 : 0.98) * heft;

    const rigRoot = new THREE.Group();
    rigRoot.scale.set(scaleXZ, scaleY, scaleXZ);
    this.body.add(rigRoot);

    // I bambini hanno le gambe più corte (rispetto al busto)
    const legScale = isChild ? 0.85 : 1;
    if (isChild) this.pelvisBaseY = 0.86;

    // ---- BACINO ----
    this.pelvisPivot.position.set(0, this.pelvisBaseY, 0);
    rigRoot.add(this.pelvisPivot);

    const pelvis = addMesh(this.pelvisPivot, cachedGeo('ped_pelvis', () => new RoundedBoxGeometry(0.48, 0.2, 0.3, 2, 0.08)), lower === 'pants' || lower === 'shorts' ? pantsMat : legMat, 0, -0.02, 0, true);
    pelvis.scale.x = pelvisSX;

    if (lower !== 'skirt') {
      const belt = addMesh(this.pelvisPivot, cachedGeo('ped_belt', () => new RoundedBoxGeometry(0.5, 0.06, 0.32, 1, 0.02)), beltMat, 0, 0.075, 0);
      belt.scale.x = pelvisSX;
    } else {
      // gonna / parte bassa del vestito
      const skirtH = isChild ? 0.8 : 1;
      const skirt = addMesh(this.pelvisPivot, cachedGeo('ped_skirt', () => new THREE.CylinderGeometry(0.2, 0.31, 0.34, 16)), skirtMat, 0, -0.2 * skirtH, 0, true);
      skirt.scale.set(pelvisSX, skirtH, pelvisSX);
    }

    // ---- BUSTO ----
    this.torsoPivot.position.set(0, 0.09, 0);
    this.pelvisPivot.add(this.torsoPivot);

    const torso = addMesh(this.torsoPivot, cachedGeo('ped_torso', () => new RoundedBoxGeometry(0.52, 0.54, 0.31, 2, 0.1)), topMat, 0, 0.27, 0, true);
    torso.scale.x = torsoSX;

    if (upper === 'jacket') {
      // giacca aperta: maglia visibile al centro + colletto
      addMesh(this.torsoPivot, cachedGeo('ped_inner_tee', () => new RoundedBoxGeometry(0.2, 0.46, 0.02, 1, 0.008)), this.bodyMat, 0, 0.27, 0.158);
      addMesh(this.torsoPivot, cachedGeo('ped_collar_big', () => new THREE.TorusGeometry(0.125, 0.04, 6, 12).rotateX(Math.PI / 2)), jacketMat!, 0, 0.55, -0.005);
    } else if (upper === 'hoodie') {
      const hood = addMesh(this.torsoPivot, cachedGeo('ped_hood', () => new THREE.SphereGeometry(0.17, 10, 8)), topMat, 0, 0.56, -0.13);
      hood.scale.set(1.2, 0.8, 0.9);
      addMesh(this.torsoPivot, cachedGeo('ped_hoodie_pocket', () => new RoundedBoxGeometry(0.3, 0.12, 0.04, 1, 0.02)), topMat, 0, 0.1, 0.158);
    } else if (upper !== 'tank') {
      addMesh(this.torsoPivot, cachedGeo('ped_collar', () => new THREE.TorusGeometry(0.108, 0.022, 6, 12).rotateX(Math.PI / 2)), topMat, 0, 0.545, 0.0);
    }

    // ---- ACCESSORI SUL BUSTO ----
    let accessory: 'none' | 'backpack' | 'tote' | 'schoolbag' = 'none';
    if (isChild) accessory = rng() < 0.55 ? 'schoolbag' : 'none';
    else if (isElder) accessory = rng() < 0.25 ? 'tote' : 'none';
    else if (!isStroller) accessory = pick(rng, ['none', 'none', 'backpack', 'tote'] as const);

    if (accessory === 'backpack' || accessory === 'schoolbag') {
      const bagCol = accessory === 'schoolbag' ? pick(rng, KID_TOPS) : pick(rng, [0x2f3948, 0x7c4632, 0x3b5c49, 0x4a4652]);
      const bagMat = cachedMat(`ped_bag|${bagCol}`, () => new THREE.MeshStandardMaterial({ color: bagCol, roughness: 0.76 }));
      const big = accessory === 'schoolbag' ? 1.12 : 1;
      const pack = addMesh(this.torsoPivot, cachedGeo('ped_pack', () => new RoundedBoxGeometry(0.36, 0.42, 0.16, 2, 0.06)), bagMat, 0, 0.29, -0.21);
      pack.scale.setScalar(big);
      pack.castShadow = true;
      addMesh(this.torsoPivot, cachedGeo('ped_pocket', () => new RoundedBoxGeometry(0.26, 0.18, 0.06, 1, 0.025)), bagMat, 0, 0.2, -0.29 * big);
    } else if (accessory === 'tote') {
      const toteCol = pick(rng, [0xd8c8a8, 0x9e4b4b, 0x3e5266, 0x6b7c54]);
      const toteMat = cachedMat(`ped_tote|${toteCol}`, () => new THREE.MeshStandardMaterial({ color: toteCol, roughness: 0.8 }));
      const strap = addMesh(this.torsoPivot, cachedGeo('ped_strap', () => new THREE.TorusGeometry(0.28, 0.016, 6, 14)), toteMat, 0.05, 0.28, 0);
      strap.rotation.y = Math.PI / 2;
      strap.rotation.x = 0.38;
      addMesh(this.torsoPivot, cachedGeo('ped_tote_bag', () => new RoundedBoxGeometry(0.11, 0.28, 0.28, 1, 0.03)), toteMat, 0.32, 0.04, -0.02);
    }

    // ---- COLLO ----
    addMesh(this.torsoPivot, cachedGeo('ped_neck', () => new THREE.CylinderGeometry(0.095, 0.11, 0.15, 10)), headMat, 0, 0.59, 0.01);

    // ---- TESTA ----
    this.headPivot.position.set(0, 0.67, 0.015);
    if (isChild) this.headPivot.scale.setScalar(1.28);
    this.torsoPivot.add(this.headPivot);
    const head = this.headPivot;

    addMesh(head, cachedGeo('ped_skull', () => new THREE.SphereGeometry(0.23, 14, 12)), headMat, 0, 0.18, 0, true).scale.set(0.94, 1.06, 1.0);
    addMesh(head, cachedGeo('ped_jaw', () => new RoundedBoxGeometry(0.24, 0.13, 0.22, 1, 0.06)), headMat, 0, 0.06, 0.045);

    // Orecchie
    const earGeo = cachedGeo('ped_ear', () => new THREE.SphereGeometry(0.046, 8, 8));
    for (const side of [-1, 1]) {
      addMesh(head, earGeo, headMat, side * 0.215, 0.175, -0.01).scale.set(0.45, 1.05, 0.7);
    }

    // Naso (dimensioni variabili; più piccolo nei bambini)
    const noseK = isChild ? 0.78 : 1;
    const nose = addMesh(head, cachedGeo('ped_nose', () => new RoundedBoxGeometry(0.046, 0.08, 0.065, 1, 0.02)), headMat, 0, 0.16, faceZ(0, 0.16) + 0.012);
    nose.scale.set((0.85 + rng() * 0.4) * noseK, (0.9 + rng() * 0.25) * noseK, (0.9 + rng() * 0.3) * noseK);
    nose.rotation.x = -0.16;

    // Occhi: sclera + iride colorata + pupilla + palpebre
    const irisMat = cachedMat(`ped_iris|${irisCol}`, () => new THREE.MeshStandardMaterial({ color: irisCol, roughness: 0.25 }));
    const eyeWhiteGeo = cachedGeo('ped_ew', () => new THREE.SphereGeometry(0.031, 8, 6));
    const irisGeo = cachedGeo('ped_iris', () => new THREE.SphereGeometry(0.021, 8, 6));
    const pupilGeo = cachedGeo('ped_pup', () => new THREE.SphereGeometry(0.011, 6, 6));
    const lidGeo = cachedGeo('ped_lid', () => new RoundedBoxGeometry(0.075, 0.056, 0.028, 1, 0.01));
    const browGeo = cachedGeo('ped_brow', () => new RoundedBoxGeometry(0.082, 0.02, 0.026, 1, 0.008));
    const browThick = isChild ? 0.8 : isElder ? 1.2 : 0.9 + rng() * 0.5;

    for (const side of [-1, 1]) {
      const ex = side * 0.082;
      const ey = 0.2;
      const ez = faceZ(ex, ey) - 0.003;

      addMesh(head, eyeWhiteGeo, getScleraMat(), ex, ey, ez).scale.set(1.1, 0.84, 0.5);
      addMesh(head, irisGeo, irisMat, ex, ey, ez + 0.012).scale.set(1, 1, 0.4);
      addMesh(head, pupilGeo, getPupilMat(), ex, ey, ez + 0.0145).scale.set(1, 1, 0.4);

      const lid = addMesh(head, lidGeo, headMat, ex, ey + 0.015, ez + 0.012);
      lid.scale.y = 0.14;
      this.eyelids.push(lid);

      const brow = addMesh(head, browGeo, hairMat, ex, ey + 0.05, faceZ(ex, ey + 0.05) + 0.004);
      brow.scale.y = browThick;
      brow.rotation.z = side * -0.06;
    }

    // Guance rosee nei bambini
    if (isChild) {
      const blushMat = cachedMat('ped_blush', () => new THREE.MeshStandardMaterial({ color: 0xe58a8a, roughness: 0.9, transparent: true, opacity: 0.35 }));
      const blushGeo = cachedGeo('ped_blush_geo', () => new THREE.SphereGeometry(0.04, 8, 6));
      for (const side of [-1, 1]) {
        addMesh(head, blushGeo, blushMat, side * 0.13, 0.12, faceZ(side * 0.13, 0.12) - 0.004).scale.set(1, 0.7, 0.3);
      }
    }

    // Bocca (colore derivato dalla carnagione)
    const mouthMat = cachedMat(`ped_mouth|${skinCol}`, () => new THREE.MeshStandardMaterial({
      color: new THREE.Color(skinCol).lerp(new THREE.Color(0x9a4a48), 0.45),
      roughness: 0.65,
    }));
    const mouth = addMesh(head, cachedGeo('ped_mouth_geo', () => new RoundedBoxGeometry(0.095, 0.02, 0.022, 1, 0.008)), mouthMat, 0, 0.08, faceZ(0, 0.08) - 0.004);
    mouth.scale.set(0.9 + rng() * 0.3, 0.9 + rng() * 0.5, 1);

    // Occhiali
    const hasGlasses = rng() < (isElder ? 0.55 : isChild ? 0.06 : 0.22);
    if (hasGlasses) {
      const glassMat = cachedMat('ped_glasses', () => new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.25, metalness: 0.65 }));
      const rimGeo = cachedGeo('ped_glass_rim', () => new THREE.TorusGeometry(0.048, 0.009, 6, 12));
      for (const side of [-1, 1]) addMesh(head, rimGeo, glassMat, side * 0.082, 0.2, 0.232);
      addMesh(head, cachedGeo('ped_glass_bridge', () => new THREE.BoxGeometry(0.055, 0.014, 0.014)), glassMat, 0, 0.205, 0.232);
    }

    // Barba / baffi (solo adulti e anziani non femminili)
    if (!fem && !isChild) {
      if (rng() < (isElder ? 0.3 : 0.18)) {
        addMesh(head, cachedGeo('ped_beard', () => new RoundedBoxGeometry(0.22, 0.14, 0.2, 2, 0.06)), hairMat, 0, 0.0, 0.115);
      } else if (rng() < (isElder ? 0.18 : 0.12)) {
        addMesh(head, cachedGeo('ped_mustache', () => new RoundedBoxGeometry(0.11, 0.03, 0.04, 1, 0.012)), hairMat, 0, 0.108, faceZ(0, 0.108) + 0.006);
      }
    }

    // ---- CAPELLI E COPRICAPO ----
    const addShell = (long: boolean) => {
      const cap = addMesh(head, cachedGeo('ped_hair_cap', () => new THREE.SphereGeometry(0.247, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.33)), hairMat, 0, 0.18, -0.005);
      cap.scale.set(0.94, 1.06, 1.0);
      const sideGeo = long
        ? cachedGeo('ped_hair_side_long', () => new THREE.SphereGeometry(0.247, 14, 10, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, Math.PI * 0.33, Math.PI * 0.37))
        : cachedGeo('ped_hair_side_short', () => new THREE.SphereGeometry(0.247, 14, 10, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, Math.PI * 0.33, Math.PI * 0.25));
      const side = addMesh(head, sideGeo, hairMat, 0, 0.18, -0.005);
      side.scale.set(0.94, 1.06, 1.0);
    };

    switch (hairStyle) {
      case 'short':
        addShell(false);
        break;
      case 'buzz': {
        const m1 = addMesh(head, cachedGeo('ped_buzz_cap', () => new THREE.SphereGeometry(0.236, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.36)), hairMat, 0, 0.18, -0.003);
        m1.scale.set(0.94, 1.06, 1.0);
        const m2 = addMesh(head, cachedGeo('ped_buzz_side', () => new THREE.SphereGeometry(0.236, 14, 10, Math.PI / 2 + 1.05, Math.PI * 2 - 2.1, Math.PI * 0.36, Math.PI * 0.22)), hairMat, 0, 0.18, -0.003);
        m2.scale.set(0.94, 1.06, 1.0);
        break;
      }
      case 'bob':
        addShell(true);
        addMesh(head, cachedGeo('ped_bob_hair', () => new RoundedBoxGeometry(0.45, 0.28, 0.34, 1, 0.1)), hairMat, 0, 0.12, -0.085);
        break;
      case 'long':
        addShell(true);
        addMesh(head, cachedGeo('ped_long_back', () => new RoundedBoxGeometry(0.4, 0.46, 0.12, 1, 0.05)), hairMat, 0, -0.02, -0.17);
        for (const side of [-1, 1]) {
          addMesh(head, cachedGeo('ped_long_lock', () => new RoundedBoxGeometry(0.06, 0.3, 0.14, 1, 0.025)), hairMat, side * 0.205, 0.04, -0.03);
        }
        break;
      case 'ponytail': {
        addShell(false);
        addMesh(head, cachedGeo('ped_tie', () => new THREE.SphereGeometry(0.035, 6, 6)), hairMat, 0, 0.2, -0.235);
        const tail = addMesh(head, cachedGeo('ped_tail', () => new THREE.CapsuleGeometry(0.045, 0.2, 4, 8)), hairMat, 0, 0.1, -0.27);
        tail.rotation.x = 0.5;
        break;
      }
      case 'pigtails':
        addShell(false);
        for (const side of [-1, 1]) {
          addMesh(head, cachedGeo('ped_pig_ball', () => new THREE.SphereGeometry(0.085, 8, 8)), hairMat, side * 0.27, 0.17, -0.04);
          addMesh(head, cachedGeo('ped_pig_tail', () => new THREE.CapsuleGeometry(0.04, 0.14, 4, 8)), hairMat, side * 0.29, 0.03, -0.05);
        }
        break;
      case 'bun':
        addShell(false);
        addMesh(head, cachedGeo('ped_bun_hair', () => new THREE.SphereGeometry(0.11, 10, 8)), hairMat, 0, 0.34, -0.18);
        break;
      case 'curly':
        addShell(false);
        addMesh(head, curlyHairGeo(), hairMat, 0, 0, 0);
        break;
      case 'afro':
        addMesh(head, afroHairGeo(), hairMat, 0, 0, 0, true);
        break;
      case 'bald':
        break;
      case 'cap':
      case 'beanie':
      case 'flatcap':
      case 'sunhat': {
        addShell(false);
        const hatCol = pick(rng, HAT_COLORS);
        const hatMat = cachedMat(`ped_hat|${hatCol}`, () => new THREE.MeshStandardMaterial({ color: hatCol, map: getShirtTex(hairStyle === 'beanie' ? 'knit' : 'plain'), roughness: 0.7 }));
        if (hairStyle === 'cap') {
          const dome = addMesh(head, cachedGeo('ped_cap_dome2', () => new THREE.SphereGeometry(0.25, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), hatMat, 0, 0.29, -0.01);
          dome.rotation.x = -0.1;
          const brim = addMesh(head, cachedGeo('ped_cap_brim2', () => new RoundedBoxGeometry(0.3, 0.025, 0.2, 1, 0.01)), hatMat, 0, 0.295, 0.265);
          brim.rotation.x = 0.1;
        } else if (hairStyle === 'beanie') {
          addMesh(head, cachedGeo('ped_beanie', () => new THREE.SphereGeometry(0.25, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), hatMat, 0, 0.285, -0.01);
          addMesh(head, cachedGeo('ped_beanie_cuff', () => new THREE.TorusGeometry(0.248, 0.032, 6, 14).rotateX(Math.PI / 2)), hatMat, 0, 0.285, -0.01);
          addMesh(head, cachedGeo('ped_pompom', () => new THREE.SphereGeometry(0.05, 8, 6)), hatMat, 0, 0.54, -0.01);
        } else if (hairStyle === 'flatcap') {
          const body = addMesh(head, cachedGeo('ped_flatcap', () => new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)), hatMat, 0, 0.3, 0.005);
          body.scale.set(1.0, 0.45, 1.05);
          addMesh(head, cachedGeo('ped_flatcap_brim', () => new RoundedBoxGeometry(0.26, 0.02, 0.13, 1, 0.008)), hatMat, 0, 0.3, 0.255);
        } else {
          const hatMatS = cachedMat('ped_sunhat', () => new THREE.MeshStandardMaterial({ color: 0xdec492, roughness: 0.82 }));
          addMesh(head, cachedGeo('ped_sunhat_crown', () => new THREE.CylinderGeometry(0.2, 0.24, 0.14, 12)), hatMatS, 0, 0.38, -0.01);
          addMesh(head, cachedGeo('ped_sunhat_brim', () => new THREE.CylinderGeometry(0.39, 0.4, 0.025, 14)), hatMatS, 0, 0.31, -0.01);
        }
        break;
      }
      case 'hijab': {
        const sc = pick(rng, SCARF_COLORS);
        const scarfMat = cachedMat(`ped_scarf|${sc}`, () => new THREE.MeshStandardMaterial({
          color: sc, map: getShirtTex('knit'), roughness: 0.8, side: THREE.DoubleSide,
        }));
        const capG = addMesh(head, cachedGeo('ped_hijab_cap', () => new THREE.SphereGeometry(0.262, 14, 10, 0, Math.PI * 2, 0, 0.9)), scarfMat, 0, 0.18, -0.01, true);
        capG.scale.set(0.94, 1.06, 1.0);
        const sideG = addMesh(head, cachedGeo('ped_hijab_side', () => new THREE.SphereGeometry(0.262, 16, 12, Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, 0.9, 1.45)), scarfMat, 0, 0.18, -0.01, true);
        sideG.scale.set(0.94, 1.06, 1.0);
        addMesh(head, cachedGeo('ped_hijab_drape', () => new THREE.CylinderGeometry(0.185, 0.33, 0.32, 14, 1, true)), scarfMat, 0, -0.17, -0.01, true);
        break;
      }
      case 'turban': {
        const tc = pick(rng, [0xf2f0ea, 0x1f3a5f, 0x7a1f2b, 0xd9a441, 0x2f3948]);
        const turbanMat = cachedMat(`ped_turban|${tc}`, () => new THREE.MeshStandardMaterial({ color: tc, map: getShirtTex('knit'), roughness: 0.82 }));
        addMesh(head, turbanGeo(), turbanMat, 0, 0, 0, true);
        break;
      }
    }

    // ---- BRACCIA ARTICOLATE (sinistra = +X, destra = -X) ----
    const armX = 0.26 * torsoSX + 0.06;
    const deltoidGeo = cachedGeo('ped_deltoid', () => new THREE.SphereGeometry(0.098, 8, 8));
    const sleeveGeo = cachedGeo('ped_sleeve', () => new THREE.CylinderGeometry(0.086, 0.078, 0.18, 10));
    const upperSkinGeo = cachedGeo('ped_up_skin', () => new THREE.CapsuleGeometry(0.065, 0.14, 4, 8));
    const upperSkinLongGeo = cachedGeo('ped_up_skin_long', () => new THREE.CapsuleGeometry(0.065, 0.21, 4, 8));
    const upperLongGeo = cachedGeo('ped_up_long', () => new THREE.CapsuleGeometry(0.078, 0.21, 4, 8));
    const forearmGeo = cachedGeo('ped_forearm', () => new THREE.CylinderGeometry(0.068, 0.058, 0.23, 8));
    const handGeo = cachedGeo('ped_hand', () => new RoundedBoxGeometry(0.068, 0.095, 0.082, 1, 0.022));

    const buildArm = (shoulder: THREE.Group, elbow: THREE.Group, side: 1 | -1) => {
      shoulder.position.set(side * armX, 0.47, 0);
      this.torsoPivot.add(shoulder);

      addMesh(shoulder, deltoidGeo, sleeve === 'none' ? headMat : topMat);

      if (sleeve === 'short') {
        addMesh(shoulder, sleeveGeo, topMat, 0, -0.1, 0);
        addMesh(shoulder, upperSkinGeo, headMat, 0, -0.22, 0);
      } else if (sleeve === 'long') {
        addMesh(shoulder, upperLongGeo, topMat, 0, -0.16, 0);
      } else {
        addMesh(shoulder, upperSkinLongGeo, headMat, 0, -0.16, 0);
      }

      elbow.position.set(0, -0.3, 0);
      shoulder.add(elbow);

      addMesh(elbow, forearmGeo, sleeve === 'long' ? topMat : headMat, 0, -0.12, 0);
      addMesh(elbow, handGeo, headMat, 0, -0.275, 0);
    };

    buildArm(this.leftShoulder, this.leftElbow, 1);
    buildArm(this.rightShoulder, this.rightElbow, -1);

    // ---- OGGETTI IN MANO: bastone (anziani) / palloncino (bambini) ----
    const hasCane = isElder && rng() < 0.55;
    const hasBalloon = isChild && rng() < 0.22;
    if (hasCane || hasBalloon) {
      const pivot = new THREE.Group();
      pivot.position.set(0, -0.275, 0.02);
      this.rightElbow.add(pivot);
      this.handItem = pivot;
      this.calmRightArm = true;
      if (hasCane) {
        const caneMat = cachedMat('ped_cane', () => new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.6 }));
        addMesh(pivot, cachedGeo('ped_cane_shaft', () => new THREE.CylinderGeometry(0.016, 0.013, 0.93, 6)), caneMat, 0, -0.46, 0);
        addMesh(pivot, cachedGeo('ped_cane_grip', () => new RoundedBoxGeometry(0.035, 0.035, 0.15, 1, 0.014)), caneMat, 0, 0.01, 0.02);
      } else {
        this.isBalloon = true;
        const bc = pick(rng, BALLOON_COLORS);
        const balloonMat = cachedMat(`ped_balloon|${bc}`, () => new THREE.MeshStandardMaterial({ color: bc, roughness: 0.22, metalness: 0.1 }));
        const stringMat = cachedMat('ped_balloon_string', () => new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.9 }));
        addMesh(pivot, cachedGeo('ped_balloon_string_geo', () => new THREE.CylinderGeometry(0.004, 0.004, 1.6, 4)), stringMat, 0, 0.8, 0);
        addMesh(pivot, cachedGeo('ped_balloon_geo', () => new THREE.SphereGeometry(0.28, 12, 10)), balloonMat, 0, 1.85, 0).scale.set(1, 1.18, 1);
      }
    }

    // ---- GAMBE ARTICOLATE ----
    const hipX = 0.135 * pelvisSX;
    const thighGeo = cachedGeo('ped_thigh', () => new THREE.CapsuleGeometry(0.102, 0.29, 4, 8));
    const thighSkinGeo = cachedGeo('ped_thigh_skin', () => new THREE.CapsuleGeometry(0.092, 0.2, 4, 8));
    const kneeGeo = cachedGeo('ped_knee', () => new THREE.SphereGeometry(0.088, 8, 6));
    const calfGeo = cachedGeo('ped_calf', () => new THREE.CylinderGeometry(0.086, 0.068, 0.35, 8));
    const shoeGeo = cachedGeo('ped_shoe', () => new RoundedBoxGeometry(0.132, 0.082, 0.25, 1, 0.03));
    const soleGeo = cachedGeo('ped_sole', () => new RoundedBoxGeometry(0.14, 0.035, 0.27, 1, 0.014));

    const buildLeg = (hip: THREE.Group, knee: THREE.Group, side: 1 | -1) => {
      hip.position.set(side * hipX, -0.06, 0);
      hip.scale.y = legScale;
      this.pelvisPivot.add(hip);

      if (lower === 'shorts') {
        addMesh(hip, thighSkinGeo, headMat, 0, -0.3, 0, false);
        addMesh(hip, thighGeo, pantsMat, 0, -0.16, 0, false).scale.set(1.05, 0.62, 1.05);
      } else {
        addMesh(hip, thighGeo, legMat, 0, -0.2, 0, false);
      }

      knee.position.set(0, -0.42, 0);
      hip.add(knee);

      addMesh(knee, kneeGeo, legMat);
      addMesh(knee, calfGeo, legMat, 0, -0.19, 0, false);
      addMesh(knee, shoeGeo, shoeMat, 0, -0.4, 0.035);
      addMesh(knee, soleGeo, soleMat, 0, -0.445, 0.04);
    };

    buildLeg(this.leftHip, this.leftKnee, 1);
    buildLeg(this.rightHip, this.rightKnee, -1);

    // ---- PASSEGGINO ----
    if (isStroller) this.buildStroller(rng, hairMat);

    this.batchRigidPivots();
  }

  /** Merge static sub-meshes within each rigid articulated pivot to cut per-pedestrian draw calls ~65-75% */
  private batchRigidPivots() {
    this.group.updateMatrixWorld(true);

    const pivots: THREE.Object3D[] = [
      this.pelvisPivot,
      this.torsoPivot,
      this.headPivot,
      this.leftShoulder,
      this.leftElbow,
      this.rightShoulder,
      this.rightElbow,
      this.leftHip,
      this.leftKnee,
      this.rightHip,
      this.rightKnee,
    ];
    if (this.handItem) pivots.push(this.handItem);
    for (const w of this.wheels) pivots.push(w);

    const stopSet = new Set<THREE.Object3D>(pivots);
    const excludeSet = new Set<THREE.Object3D>(this.eyelids);

    const vcMatte = cachedMat('ped_vc_matte', () => new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.04,
    }));
    const vcMetal = cachedMat('ped_vc_metal', () => new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.38,
      metalness: 0.62,
    }));

    const invPivot = new THREE.Matrix4();
    const relMat = new THREE.Matrix4();

    const mergeOnePivot = (pivot: THREE.Object3D) => {
      invPivot.copy(pivot.matrixWorld).invert();
      type Bucket = {
        mat: THREE.Material;
        castShadow: boolean;
        receiveShadow: boolean;
        vertexColor: boolean;
        meshes: THREE.Mesh[];
      };
      const buckets = new Map<string, Bucket>();

      const collect = (node: THREE.Object3D) => {
        for (let i = 0; i < node.children.length; i++) {
          const ch = node.children[i];
          if (stopSet.has(ch) || excludeSet.has(ch)) continue;
          if (ch instanceof THREE.Mesh && !(ch instanceof THREE.InstancedMesh) && !Array.isArray(ch.material)) {
            const mat = ch.material;
            const geo = ch.geometry;
            if (geo && geo.attributes.position && geo.attributes.normal) {
              const isPlainStd =
                mat instanceof THREE.MeshStandardMaterial &&
                !mat.map &&
                !mat.bumpMap &&
                !mat.normalMap &&
                !mat.roughnessMap &&
                !mat.metalnessMap &&
                !mat.emissiveMap &&
                !mat.transparent &&
                mat.emissiveIntensity === 0 &&
                mat.side === THREE.FrontSide;
              const cast = ch.castShadow ? 1 : 0;
              const recv = ch.receiveShadow ? 1 : 0;
              if (isPlainStd) {
                const isMetal = mat.metalness > 0.35 ? 1 : 0;
                const key = `vc|${cast}|${recv}|${isMetal}`;
                let b = buckets.get(key);
                if (!b) {
                  b = { mat: isMetal ? vcMetal : vcMatte, castShadow: ch.castShadow, receiveShadow: ch.receiveShadow, vertexColor: true, meshes: [] };
                  buckets.set(key, b);
                }
                b.meshes.push(ch);
              } else {
                const hasUv = geo.attributes.uv ? 1 : 0;
                const key = `m|${mat.uuid}|${cast}|${recv}|${hasUv}`;
                let b = buckets.get(key);
                if (!b) {
                  b = { mat, castShadow: ch.castShadow, receiveShadow: ch.receiveShadow, vertexColor: false, meshes: [] };
                  buckets.set(key, b);
                }
                b.meshes.push(ch);
              }
            }
          }
          if (ch.children.length > 0) collect(ch);
        }
      };
      collect(pivot);

      for (const b of buckets.values()) {
        if (b.meshes.length < 2) continue;
        const geos: THREE.BufferGeometry[] = [];
        for (let i = 0; i < b.meshes.length; i++) {
          const m = b.meshes[i];
          const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          for (const attr of Object.keys(g.attributes)) {
            if (b.vertexColor) {
              if (attr !== 'position' && attr !== 'normal') g.deleteAttribute(attr);
            } else {
              if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') g.deleteAttribute(attr);
            }
          }
          relMat.multiplyMatrices(invPivot, m.matrixWorld);
          g.applyMatrix4(relMat);
          if (b.vertexColor) {
            const col = (m.material as THREE.MeshStandardMaterial).color;
            const vCount = g.attributes.position.count;
            const colors = new Float32Array(vCount * 3);
            for (let v = 0; v < vCount; v++) {
              colors[v * 3] = col.r;
              colors[v * 3 + 1] = col.g;
              colors[v * 3 + 2] = col.b;
            }
            g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
          }
          geos.push(g);
        }
        const merged = mergeGeometries(geos, false);
        for (const g of geos) g.dispose();
        if (!merged) continue;
        merged.computeBoundingSphere();

        for (let i = 0; i < b.meshes.length; i++) {
          b.meshes[i].parent?.remove(b.meshes[i]);
        }
        const combined = new THREE.Mesh(merged, b.mat);
        combined.castShadow = b.castShadow;
        combined.receiveShadow = b.receiveShadow;
        pivot.add(combined);
      }
    };

    for (const p of pivots) mergeOnePivot(p);
  }

  /** Passeggino con neonato; origine = punto delle impugnature, il corpo si estende verso +Z. */
  private buildStroller(rng: () => number, hairMat: THREE.MeshStandardMaterial) {
    const root = new THREE.Group();
    root.position.set(0, 0, 0.38);

    const fabricCol = pick(rng, [0x2f4a6b, 0x4a4f57, 0xa23b3b, 0x2f7a74, 0xd8c8a8, 0x6b4c93, 0xe0a030]);
    const trimCol = pick(rng, [0xf2efe6, 0x1f2328, 0xe0a030, 0x9fb7c9]);

    const fabric = cachedMat(`ped_str_fabric|${fabricCol}`, () => new THREE.MeshStandardMaterial({
      color: fabricCol, map: getShirtTex('plain'), bumpMap: getPedFabricBump(), bumpScale: 0.01, roughness: 0.85,
    }));
    const hoodMat = cachedMat(`ped_str_hood|${fabricCol}`, () => new THREE.MeshStandardMaterial({
      color: fabricCol, map: getShirtTex('plain'), roughness: 0.85, side: THREE.DoubleSide,
    }));
    const trim = cachedMat(`ped_str_trim|${trimCol}`, () => new THREE.MeshStandardMaterial({ color: trimCol, roughness: 0.7 }));
    const frame = cachedMat('ped_str_frame', () => new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.4, metalness: 0.65 }));
    const rubber = cachedMat('ped_str_rubber', () => new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.9 }));
    const hubMat = cachedMat('ped_str_hub', () => new THREE.MeshStandardMaterial({ color: 0xbfc4cc, roughness: 0.35, metalness: 0.7 }));

    // Maniglione, supporti e rotaie
    addMesh(root, cachedGeo('ped_str_barx', () => new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8).rotateZ(Math.PI / 2)), frame, 0, 0.86, 0);
    const gripGeo = cachedGeo('ped_str_grip', () => new THREE.CylinderGeometry(0.024, 0.024, 0.12, 8).rotateZ(Math.PI / 2));
    for (const s of [-1, 1]) {
      addMesh(root, gripGeo, rubber, s * 0.17, 0.86, 0);
      const strut = addMesh(root, cachedGeo('ped_str_strut', () => new THREE.CylinderGeometry(0.014, 0.014, 0.57, 6)), frame, s * 0.2, 0.59, 0.09);
      strut.rotation.x = -0.322;
      addMesh(root, cachedGeo('ped_str_rail', () => new THREE.CylinderGeometry(0.014, 0.014, 0.84, 6).rotateX(Math.PI / 2)), frame, s * 0.2, 0.32, 0.45);
    }
    addMesh(root, cachedGeo('ped_str_cross', () => new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6).rotateZ(Math.PI / 2)), frame, 0, 0.32, 0.18);

    // Ruote (con razze, così la rotazione si vede)
    const makeWheel = (r: number, x: number, y: number, z: number) => {
      const wg = new THREE.Group();
      wg.position.set(x, y, z);
      const tire = addMesh(wg, cachedGeo(`ped_str_tire|${r}`, () => new THREE.CylinderGeometry(r, r, 0.045, 14).rotateZ(Math.PI / 2)), rubber);
      tire.castShadow = true;
      addMesh(wg, cachedGeo(`ped_str_hubgeo|${r}`, () => new THREE.CylinderGeometry(r * 0.42, r * 0.42, 0.058, 10).rotateZ(Math.PI / 2)), hubMat);
      addMesh(wg, cachedGeo(`ped_str_spoke|${r}`, () => new THREE.BoxGeometry(0.05, r * 1.7, 0.012)), hubMat);
      root.add(wg);
      this.wheels.push(wg);
      this.wheelR.push(r);
    };
    const supportGeo = cachedGeo('ped_str_support', () => new THREE.CylinderGeometry(0.012, 0.012, 0.2, 6));
    for (const s of [-1, 1]) {
      makeWheel(0.14, s * 0.27, 0.14, 0.14);
      makeWheel(0.1, s * 0.23, 0.1, 0.77);
      addMesh(root, supportGeo, frame, s * 0.22, 0.23, 0.16);
      addMesh(root, supportGeo, frame, s * 0.21, 0.2, 0.77);
    }

    // Seduta, schienale, capottina
    const tub = addMesh(root, cachedGeo('ped_str_tub', () => new RoundedBoxGeometry(0.46, 0.14, 0.64, 2, 0.05)), fabric, 0, 0.45, 0.46);
    tub.castShadow = true; tub.receiveShadow = true;
    addMesh(root, cachedGeo('ped_str_rim', () => new RoundedBoxGeometry(0.48, 0.03, 0.66, 1, 0.012)), trim, 0, 0.525, 0.46);
    const back = addMesh(root, cachedGeo('ped_str_back', () => new RoundedBoxGeometry(0.46, 0.34, 0.07, 2, 0.03)), fabric, 0, 0.62, 0.17);
    back.rotation.x = -0.25;
    const hood = addMesh(
      root,
      cachedGeo('ped_str_hood', () => new THREE.SphereGeometry(0.27, 14, 10, Math.PI, Math.PI, 0, Math.PI * 0.5)),
      hoodMat, 0, 0.66, 0.36, true
    );
    hood.scale.set(0.98, 1.0, 1.15);

    // Neonato (stessa carnagione del genitore), con cappellino e coperta
    const hatCol = pick(rng, [0xf2efe6, 0xffd93d, 0xff8fb1, 0x9fb7c9, 0x6bcb77]);
    const babyHat = cachedMat(`ped_baby_hat|${hatCol}`, () => new THREE.MeshStandardMaterial({ color: hatCol, map: getShirtTex('knit'), roughness: 0.8 }));
    const babyBody = cachedMat(`ped_baby_body|${hatCol}`, () => new THREE.MeshStandardMaterial({ color: hatCol, map: getShirtTex('plain'), roughness: 0.8 }));
    addMesh(root, cachedGeo('ped_baby_body', () => new THREE.CapsuleGeometry(0.075, 0.1, 4, 8)), babyBody, 0, 0.58, 0.4);
    addMesh(root, cachedGeo('ped_baby_head', () => new THREE.SphereGeometry(0.088, 10, 8)), this.headMat, 0, 0.72, 0.41).castShadow = true;
    addMesh(root, cachedGeo('ped_baby_hat', () => new THREE.SphereGeometry(0.093, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)), babyHat, 0, 0.725, 0.405);
    const eyeGeo = cachedGeo('ped_baby_eye', () => new THREE.SphereGeometry(0.009, 6, 6));
    for (const s of [-1, 1]) addMesh(root, eyeGeo, getPupilMat(), s * 0.032, 0.715, 0.41 + 0.081);
    addMesh(root, cachedGeo('ped_str_blanket', () => new RoundedBoxGeometry(0.42, 0.04, 0.28, 1, 0.015)), trim, 0, 0.535, 0.58).rotation.x = 0.05;
    void hairMat;

    // stroller attached to group root
    this.group.add(root);
  }

  // --------------------------------------------------------------------------
  // COMPORTAMENTO
  // --------------------------------------------------------------------------

  get inFall() { return this.state === 'fall' || this.state === 'injured' || this.state === 'dead' || this.state === 'loaded'; }
  get isDead() { return this.state === 'dead' || this.state === 'loaded'; }
  get isInjured() { return this.state === 'injured'; }
  get isLoaded() { return this.state === 'loaded'; }
  get isCurious() { return this.state === 'curious'; }
  get isDown() { return this.state === 'fall' || this.state === 'injured' || this.state === 'dead' || this.state === 'loaded'; }
  get needsMedicalAttention() {
    return (this.state === 'injured' || this.state === 'dead') && !this.emsAssessed && !this.beingCarried;
  }

  /** Non-fatal knock (legacy/low-speed bump): falls briefly then gets up and flees */
  knock(vx: number, vz: number) {
    if (this.state === 'dead' || this.state === 'loaded' || this.state === 'injured' || this.state === 'fall' || this.fallCooldown > 0) return;
    this.state = 'fall';
    this.poseSettled = false;
    this.fallCooldown = 3.2;
    this.fallTimer = 1.4;
    this.fallVel.x = vx * (0.42 + Math.random() * 0.25);
    this.fallVel.z = vz * (0.42 + Math.random() * 0.25);
    this.fallRoll = (this.rng() - 0.5) * 0.65;
    const ang = Math.atan2(this.fallVel.x, this.fallVel.z);
    this.heading = ang;
    this.group.rotation.y = ang;
  }

  /** Bullet hit — fatal shots leave permanent bodies on the pavement; grazing hits injure and trigger 118 */
  hitByBullet(dirX: number, dirZ: number, damage = 2): 'injured' | 'dead' {
    if (this.state === 'dead' || this.state === 'loaded') return 'dead';
    this.hp = Math.max(0, this.hp - damage);
    const imp = damage >= 2 ? 3.8 : 2.6;
    if (this.hp <= 0) {
      this.kill(dirX * imp, dirZ * imp);
      return 'dead';
    }
    this.injure(dirX * imp, dirZ * imp);
    return 'injured';
  }

  /** Vehicle impact severity triage: high-speed kills permanently, mid-speed injures for 118, low-speed knocks down */
  hitByVehicle(vx: number, vz: number, speed: number): 'fall' | 'injured' | 'dead' {
    if (this.state === 'dead' || this.state === 'loaded') return 'dead';
    if (speed >= 11.5) {
      this.kill(vx, vz);
      return 'dead';
    }
    if (speed >= 5.5) {
      this.injure(vx, vz);
      return 'injured';
    }
    this.knock(vx, vz);
    return 'fall';
  }

  /** Transition into critical injured state on the ground awaiting 118 paramedics */
  injure(vx: number, vz: number) {
    if (this.state === 'dead' || this.state === 'loaded') return;
    this.state = 'injured';
    this.hp = Math.min(this.hp, 1);
    this.poseSettled = false;
    this.emsAssessed = false;
    this.fallTimer = 0.85;
    this.fallVel.x = vx * (0.42 + Math.random() * 0.2);
    this.fallVel.z = vz * (0.42 + Math.random() * 0.2);
    this.fallRoll = (this.rng() - 0.5) * 0.55;
    const ang = Math.atan2(this.fallVel.x || Math.sin(this.heading), this.fallVel.z || Math.cos(this.heading));
    this.heading = ang;
    this.group.rotation.y = ang;
    this.bloodPool.scale.setScalar(0.65);
    this.bloodPool.visible = true;
  }

  /** Permanently kill pedestrian — body remains on the ground indefinitely */
  kill(vx: number, vz: number) {
    if (this.state === 'dead' || this.state === 'loaded') return;
    this.state = 'dead';
    this.hp = 0;
    this.poseSettled = false;
    this.emsAssessed = false;
    this.fallTimer = 0.95;
    this.fallVel.x = vx * (0.48 + Math.random() * 0.25);
    this.fallVel.z = vz * (0.48 + Math.random() * 0.25);
    this.fallRoll = (this.rng() - 0.5) * 0.72;
    const ang = Math.atan2(this.fallVel.x || Math.sin(this.heading), this.fallVel.z || Math.cos(this.heading));
    this.heading = ang;
    this.group.rotation.y = ang;
    this.bloodPool.scale.setScalar(1.0);
    this.bloodPool.visible = true;
  }

  /** Panic and sprint away from gunshots, explosions, or burning vehicles */
  fleeFrom(srcX: number, srcZ: number, duration = 6.5) {
    if (this.state === 'dead' || this.state === 'loaded' || this.state === 'injured' || this.state === 'fall') return;
    const dx = this.x - srcX;
    const dz = this.z - srcZ;
    const d = Math.hypot(dx, dz) || 1;
    const jitter = (this.rng() - 0.5) * 0.55;
    const baseAng = Math.atan2(dx / d, dz / d) + jitter;
    this.fleeDirX = Math.sin(baseAng);
    this.fleeDirZ = Math.cos(baseAng);
    this.fleeTimer = Math.max(this.fleeTimer, duration * (0.8 + this.rng() * 0.4));
    this.curiousTimer = 0;
    this.curiousArrived = false;
    this.state = 'flee';
  }

  /**
   * Witness reaction to a killing, corpse discovery, or immediate danger.
   * ~50% of citizens flee in panic right away, while ~50% stop curiously around the body.
   * Repeated gunfire/explosions ('threat') always scatter even curious onlookers.
   */
  reactToIncident(
    incidentX: number,
    incidentZ: number,
    kind: 'killing' | 'corpse' | 'threat',
    threatX?: number,
    threatZ?: number,
    incidentId = -1,
  ) {
    if (this.state === 'dead' || this.state === 'loaded' || this.state === 'injured' || this.state === 'fall') return;
    if (kind === 'threat') {
      this.fleeFrom(threatX ?? incidentX, threatZ ?? incidentZ, 7.5);
      return;
    }
    if (!this.curiousDisposition) {
      this.fleeFrom(threatX ?? incidentX, threatZ ?? incidentZ, kind === 'killing' ? 9.0 : 6.5);
      return;
    }
    this.observeIncident(incidentX, incidentZ, incidentId);
  }

  /** Move to a safe viewing ring (3.2m..5.6m) around a corpse or incident and watch curiously. */
  observeIncident(tx: number, tz: number, incidentId = -1) {
    if (this.state === 'dead' || this.state === 'loaded' || this.state === 'injured' || this.state === 'fall') return;
    const dx = this.x - tx;
    const dz = this.z - tz;
    const approachAng = Math.hypot(dx, dz) > 0.25 ? Math.atan2(dx, dz) : this.rng() * Math.PI * 2;
    this.curiousStandAngle = approachAng + (this.rng() - 0.5) * 0.72;
    this.curiousStandRadius = 3.2 + this.rng() * 2.4;
    this.curiousTargetX = tx;
    this.curiousTargetZ = tz;
    this.curiousStandX = tx + Math.sin(this.curiousStandAngle) * this.curiousStandRadius;
    this.curiousStandZ = tz + Math.cos(this.curiousStandAngle) * this.curiousStandRadius;
    this.curiousCorpseId = incidentId;
    if (incidentId >= 0) this.lastSeenCorpseId = incidentId;
    this.curiousTimer = 16 + this.rng() * 8;
    this.curiousArrived = false;
    this.fleeTimer = 0;
    this.state = 'curious';
  }

  /** Stabilized and revived on-scene by 118 paramedics */
  reviveByParamedic() {
    if (this.state !== 'injured') return;
    this.hp = 2;
    this.state = 'rest';
    this.restTimer = 0.9;
    this.poseSettled = false;
    this.beingCarried = false;
    this.emsClaimed = false;
    this.emsAssessed = true;
    this.bloodPool.visible = false;
  }

  /** Positioned horizontally between two 118 paramedics while being carried to the ambulance. */
  setCarryPosition(x: number, y: number, z: number, heading: number) {
    if (this.state !== 'dead') return;
    this.beingCarried = true;
    this.poseSettled = true;
    this.bloodPool.visible = false;
    this.x = x;
    this.z = z;
    this.baseGroundY = y;
    this.heading = heading;
    this.fallTilt = 1.54;
    this.fallRoll = 0;
    this.group.position.set(x, y + 0.58, z);
    this.group.rotation.y = heading;
    this.body.position.y = 0.22;
    this.body.rotation.x = 1.54 * this.fallSign;
    this.body.rotation.z = 0;
  }

  /** Drop body cleanly back to street ground if ambulance is hijacked or explodes during carry. */
  dropFromCarry(groundY: number) {
    if (!this.beingCarried) return;
    this.beingCarried = false;
    this.emsClaimed = false;
    this.baseGroundY = groundY;
    this.group.position.set(this.x, groundY, this.z);
    this.bloodPool.visible = true;
  }

  /** Finalize body transfer into the rear of the 118 ambulance and hide cleanly from the street. */
  finishLoadedByParamedic() {
    this.state = 'loaded';
    this.beingCarried = false;
    this.emsClaimed = false;
    this.emsAssessed = true;
    this.poseSettled = true;
    this.bloodPool.visible = false;
    this.group.visible = false;
  }

  update(dt: number, groundY = this.baseGroundY, animate = true, ctx?: PedestrianStepContext) {
    if (this.state === 'loaded' || this.beingCarried) return;
    this.baseGroundY = groundY;
    this.time += dt;
    this.fallCooldown = Math.max(0, this.fallCooldown - dt);
    if (this.seenCorpseCooldown > 0) this.seenCorpseCooldown = Math.max(0, this.seenCorpseCooldown - dt);

    // Permanent dead body: settle once and sleep (0 per-frame bone math!)
    if (this.state === 'dead') {
      if (this.poseSettled) return;
      this.fallTimer = Math.max(0, this.fallTimer - dt);
      this.x += this.fallVel.x * dt;
      this.z += this.fallVel.z * dt;
      this.fallVel.x *= Math.exp(-3.6 * dt);
      this.fallVel.z *= Math.exp(-3.6 * dt);
      this.fallTilt = Math.min(1.46, this.fallTilt + dt * 4.8);
      if (animate) this.applyPose(dt);
      else this.syncTransform();
      if (this.fallTimer <= 0 && this.fallTilt >= 1.45 && Math.hypot(this.fallVel.x, this.fallVel.z) < 0.08) {
        this.fallTilt = 1.46;
        this.fallVel.x = 0;
        this.fallVel.z = 0;
        this.applyPose(0.05);
        this.poseSettled = true;
      }
      return;
    }

    // Critical injured casualty awaiting 118 paramedics (stays down, subtle breathing motion)
    if (this.state === 'injured') {
      if (this.fallTimer > 0) {
        this.fallTimer = Math.max(0, this.fallTimer - dt);
        this.x += this.fallVel.x * dt;
        this.z += this.fallVel.z * dt;
        this.fallVel.x *= Math.exp(-3.4 * dt);
        this.fallVel.z *= Math.exp(-3.4 * dt);
      }
      this.fallTilt = Math.min(1.40, this.fallTilt + dt * 4.4);
      if (animate) this.applyPose(dt);
      else this.syncTransform();
      return;
    }

    if (this.state === 'fall') {
      this.fallTimer -= dt;
      this.x += this.fallVel.x * dt;
      this.z += this.fallVel.z * dt;
      this.fallVel.x *= Math.exp(-3.2 * dt);
      this.fallVel.z *= Math.exp(-3.2 * dt);
      this.fallTilt = Math.min(1.42, this.fallTilt + dt * 4.5);
      if (this.fallTimer <= 0) {
        this.state = 'rest';
        this.restTimer = 1.1 + this.rng() * 0.9;
        this.fallTilt = 1.42;
      }
      if (animate) this.applyPose(dt);
      else this.syncTransform();
      return;
    }

    if (this.state === 'rest') {
      this.restTimer -= dt;
      this.fallTilt = Math.max(0, this.fallTilt - dt * 2.5);
      if (this.restTimer <= 0) {
        this.fallTilt = 0;
        this.state = this.fleeTimer > 0 ? 'flee' : 'walk';
      }
      if (animate) this.applyPose(dt);
      else this.syncTransform();
      return;
    }

    // Fast-approaching vehicle curb look-ahead reflex (only for nearby animated pedestrians)
    let dodgeX = 0;
    let dodgeZ = 0;
    if (animate && ctx?.vehicles && ctx.vehicles.length > 0) {
      let bestThreatD = Infinity;
      const vehs = ctx.vehicles;
      for (let i = 0; i < vehs.length; i++) {
        const v = vehs[i];
        if (v.exploded) continue;
        const vSq = v.vx * v.vx + v.vz * v.vz;
        if (vSq < 20) continue; // > ~4.5 m/s
        const relX = this.x - v.x;
        const relZ = this.z - v.z;
        const distSq = relX * relX + relZ * relZ;
        if (distSq > 20 * 20) continue;
        const tClosest = (relX * v.vx + relZ * v.vz) / vSq;
        if (tClosest < -0.05 || tClosest > 1.25) continue;
        const cx = v.x + v.vx * Math.max(0, tClosest);
        const cz = v.z + v.vz * Math.max(0, tClosest);
        const px = this.x - cx;
        const pz = this.z - cz;
        const sep = Math.hypot(px, pz);
        const safeR = v.bodyRadius + 1.9;
        if (sep < safeR && distSq < bestThreatD) {
          bestThreatD = distSq;
          const invV = 1 / Math.sqrt(vSq);
          const sideX = -v.vz * invV;
          const sideZ = v.vx * invV;
          const sign = px * sideX + pz * sideZ >= 0 ? 1 : -1;
          dodgeX = sideX * sign;
          dodgeZ = sideZ * sign;
        }
      }
    }

    if (this.state === 'flee') {
      this.fleeTimer -= dt;
      const rawDirX = dodgeX !== 0 || dodgeZ !== 0 ? this.fleeDirX * 0.55 + dodgeX * 0.9 : this.fleeDirX;
      const rawDirZ = dodgeX !== 0 || dodgeZ !== 0 ? this.fleeDirZ * 0.55 + dodgeZ * 0.9 : this.fleeDirZ;
      const targetHeading = Math.atan2(rawDirX, rawDirZ);
      let dh = targetHeading - this.heading;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      this.heading += dh * damp(8.5, dt);
      const fleeSpeed = this.speed * (this.pushPose ? 1.45 : 2.15);
      const nx = this.x + Math.sin(this.heading) * fleeSpeed * dt;
      const nz = this.z + Math.cos(this.heading) * fleeSpeed * dt;
      const cols = ctx?.colliders;
      if (!cols || !circleIntersectsColliderList(nx, nz, 0.42, cols)) {
        this.x = nx;
        this.z = nz;
      } else if (!circleIntersectsColliderList(nx, this.z, 0.42, cols)) {
        this.x = nx;
        this.fleeDirZ = -this.fleeDirZ * 0.4;
      } else if (!circleIntersectsColliderList(this.x, nz, 0.42, cols)) {
        this.z = nz;
        this.fleeDirX = -this.fleeDirX * 0.4;
      } else {
        this.fleeDirX = -this.fleeDirX;
        this.fleeDirZ = -this.fleeDirZ;
      }
      this.bobT += dt * (5.2 + fleeSpeed * 1.45) * this.stepRate;
      if (this.fleeTimer <= 0) {
        this.state = 'walk';
      }
      if (animate) this.applyPose(dt);
      else this.syncTransform();
      return;
    }

    if (this.state === 'curious') {
      this.curiousTimer -= dt;
      // Scatter immediately if a fast car comes close
      if (dodgeX !== 0 || dodgeZ !== 0) {
        this.fleeFrom(this.x - dodgeX * 6, this.z - dodgeZ * 6, 6.5);
        if (animate) this.applyPose(dt);
        else this.syncTransform();
        return;
      }

      // If the corpse was loaded/revived by 118, disperse naturally shortly after
      if (this.curiousCorpseId >= 0 && ctx?.corpses) {
        let stillPresent = false;
        for (let i = 0; i < ctx.corpses.length; i++) {
          if (ctx.corpses[i].id === this.curiousCorpseId) {
            stillPresent = true;
            break;
          }
        }
        if (!stillPresent && this.curiousTimer > 1.2) {
          this.curiousTimer = 1.2;
        }
      }

      // Politely step back when a 118 ambulance or paramedic approaches the body
      if (ctx?.emsResponders && ctx.emsResponders.length > 0) {
        for (let i = 0; i < ctx.emsResponders.length; i++) {
          const r = ctx.emsResponders[i];
          const edx = this.x - r.x;
          const edz = this.z - r.z;
          const ed = Math.hypot(edx, edz);
          if (ed < r.radius + 2.3) {
            this.curiousStandRadius = Math.min(7.8, this.curiousStandRadius + dt * 3.5);
            this.curiousStandX = this.curiousTargetX + Math.sin(this.curiousStandAngle) * this.curiousStandRadius;
            this.curiousStandZ = this.curiousTargetZ + Math.cos(this.curiousStandAngle) * this.curiousStandRadius;
            this.curiousArrived = false;
            break;
          }
        }
      }

      const sdx = this.curiousStandX - this.x;
      const sdz = this.curiousStandZ - this.z;
      const sd = Math.hypot(sdx, sdz);
      if (sd > 0.85) {
        this.curiousArrived = false;
        const targetHeading = Math.atan2(sdx, sdz);
        let dh = targetHeading - this.heading;
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        this.heading += dh * damp(7.5, dt);
        const v = this.speed * (this.pushPose ? 1.05 : 1.25);
        const nx = this.x + Math.sin(this.heading) * v * dt;
        const nz = this.z + Math.cos(this.heading) * v * dt;
        const cols = ctx?.colliders;
        if (!cols || !circleIntersectsColliderList(nx, nz, 0.42, cols)) {
          this.x = nx;
          this.z = nz;
        } else if (!circleIntersectsColliderList(nx, this.z, 0.42, cols)) {
          this.x = nx;
        } else if (!circleIntersectsColliderList(this.x, nz, 0.42, cols)) {
          this.z = nz;
        } else {
          // Blocked by a wall: stop right here and watch from current spot
          this.curiousStandX = this.x;
          this.curiousStandZ = this.z;
          this.curiousArrived = true;
        }
        this.bobT += dt * (4.6 + v * 1.35) * this.stepRate;
      } else {
        this.curiousArrived = true;
        const lookHeading = Math.atan2(this.curiousTargetX - this.x, this.curiousTargetZ - this.z);
        let dh = lookHeading - this.heading;
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        this.heading += dh * damp(6.5, dt);
      }

      if (this.curiousTimer <= 0) {
        this.state = 'walk';
        this.curiousArrived = false;
      }
      if (animate) this.applyPose(dt);
      else this.syncTransform();
      return;
    }

    // Passive corpse discovery while walking calmly down the street
    if (animate && this.seenCorpseCooldown <= 0 && ctx?.corpses && ctx.corpses.length > 0) {
      const corpses = ctx.corpses;
      let nearestIdx = -1;
      let nearestD2 = 14.5 * 14.5;
      for (let i = 0; i < corpses.length; i++) {
        const c = corpses[i];
        if (c.id === this.lastSeenCorpseId) continue;
        const cdx = c.x - this.x;
        const cdz = c.z - this.z;
        const d2 = cdx * cdx + cdz * cdz;
        if (d2 < nearestD2) {
          nearestD2 = d2;
          nearestIdx = i;
        }
      }
      if (nearestIdx >= 0) {
        const c = corpses[nearestIdx];
        this.seenCorpseCooldown = 4.5;
        this.reactToIncident(c.x, c.z, 'corpse', c.x, c.z, c.id);
        if (animate) this.applyPose(dt);
        else this.syncTransform();
        return;
      }
    }

    // camminata
    const wp = this.waypoints[this.targetIdx];
    const dx = wp.x - this.x, dz = wp.z - this.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.4) {
      this.targetIdx = (this.targetIdx + 1) % this.waypoints.length;
      if (animate) this.applyPose(dt);
      else this.syncTransform();
      return;
    }

    let stepDirX = dx / d;
    let stepDirZ = dz / d;
    let v = this.speed;
    if (dodgeX !== 0 || dodgeZ !== 0) {
      stepDirX = stepDirX * 0.25 + dodgeX * 1.25;
      stepDirZ = stepDirZ * 0.25 + dodgeZ * 1.25;
      const len = Math.hypot(stepDirX, stepDirZ) || 1;
      stepDirX /= len;
      stepDirZ /= len;
      v = this.speed * 1.65;
    }

    const targetHeading = Math.atan2(stepDirX, stepDirZ);
    let dh = targetHeading - this.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    // con il passeggino si sterza più lentamente
    this.heading += dh * damp(this.pushPose ? 3.5 : 6, dt);

    const nx = this.x + Math.sin(this.heading) * v * dt;
    const nz = this.z + Math.cos(this.heading) * v * dt;
    const cols = animate ? ctx?.colliders : undefined;
    if (!cols || !circleIntersectsColliderList(nx, nz, 0.42, cols)) {
      this.x = nx;
      this.z = nz;
    } else if (!circleIntersectsColliderList(nx, this.z, 0.42, cols)) {
      this.x = nx;
    } else if (!circleIntersectsColliderList(this.x, nz, 0.42, cols)) {
      this.z = nz;
    }

    // fase del passo
    this.bobT += dt * (4.5 + v * 1.35) * this.stepRate;
    if (animate) this.applyPose(dt);
    else this.syncTransform();
  }

  private syncTransform() {
    const tiltFrac = Math.min(1, this.fallTilt / 1.42);
    this.group.position.set(this.x, this.baseGroundY, this.z);
    this.group.rotation.y = this.heading;
    this.body.position.y = lerp(0, 0.24, tiltFrac);
    this.body.rotation.x = this.fallTilt * this.fallSign;
    this.body.rotation.z = this.fallRoll * tiltFrac;
  }

  setPos(x: number, z: number, groundY = this.baseGroundY) {
    this.x = x;
    this.z = z;
    this.baseGroundY = groundY;
    this.syncTransform();
  }

  advanceWaypoint() {
    this.targetIdx = (this.targetIdx + 1) % this.waypoints.length;
  }

  private applyPose(dt: number) {
    const k = damp(11, dt);
    const tiltFrac = this.fallTilt / 1.42;

    if (this.state === 'curious' && this.curiousArrived) {
      // Curious onlooker stopped at safe ring: leaning forward, looking down at the body with shocked hand-to-mouth/chin gesture
      const breathe = Math.sin(this.time * 2.1) * 0.012;
      const headShake = Math.sin(this.time * 1.45) * 0.16;
      const gesture = Math.sin(this.time * 2.4) * 0.08;
      this.pelvisPivot.position.y = lerp(this.pelvisPivot.position.y, this.pelvisBaseY + breathe, k);
      this.pelvisPivot.rotation.y = lerp(this.pelvisPivot.rotation.y, 0.06, k);

      this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, -0.05, k);
      this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, 0.06, k);
      this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, 0.08, k);
      this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, 0.08, k);

      this.torsoPivot.rotation.x = lerp(this.torsoPivot.rotation.x, this.stoop + 0.16, k);
      this.torsoPivot.rotation.y = lerp(this.torsoPivot.rotation.y, headShake * 0.22, k);

      if (this.pushPose) {
        this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, -0.78, k);
        this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, -0.78, k);
        this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, 0.04, k);
        this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, -0.04, k);
        this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, -0.38, k);
        this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, -0.38, k);
      } else {
        this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, -0.22 + gesture, k);
        this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, 0.14, k);
        this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, -0.45, k);
        this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, this.calmRightArm ? -0.18 : -0.82 + gesture, k);
        this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, this.calmRightArm ? -0.06 : 0.16, k);
        this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, this.calmRightArm ? -0.25 : -1.18, k);
      }

      this.headPivot.rotation.y = lerp(this.headPivot.rotation.y, headShake, damp(5, dt));
      this.headPivot.rotation.x = lerp(this.headPivot.rotation.x, 0.24, damp(6, dt));
    } else if (this.state === 'walk' || this.state === 'flee' || this.state === 'curious') {
      const isFlee = this.state === 'flee';
      const s = Math.sin(this.bobT);
      const c = Math.cos(this.bobT);

      // Bacino: rimbalzo del passo + rotazione fianchi
      const bounce = Math.abs(s) * this.stepBounce * (isFlee ? 1.45 : 1);
      this.pelvisPivot.position.y = lerp(this.pelvisPivot.position.y, this.pelvisBaseY + bounce, k);
      this.pelvisPivot.rotation.y = lerp(this.pelvisPivot.rotation.y, -s * (isFlee ? 0.19 : 0.12), k);

      // Gambe
      const legAmp = this.hipAmp * (isFlee ? 1.38 : 1);
      this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, -s * legAmp, k);
      this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, s * legAmp, k);
      this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, Math.max(0, c) * (isFlee ? 0.88 : 0.62) + 0.05, k);
      this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, Math.max(0, -c) * (isFlee ? 0.88 : 0.62) + 0.05, k);

      // Busto: contro-torsione + curvatura (anziani) / inclinazione (passeggino / fuga)
      const torsoTwist = s * (this.pushPose ? 0.05 : isFlee ? 0.2 : 0.13);
      const lean = this.stoop + (this.pushPose ? 0.1 : isFlee ? 0.16 : 0.03);
      this.torsoPivot.rotation.x = lerp(this.torsoPivot.rotation.x, lean, k);
      this.torsoPivot.rotation.y = lerp(this.torsoPivot.rotation.y, torsoTwist, k);

      // Braccia
      if (this.pushPose) {
        // mani sul maniglione del passeggino
        this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, -0.78, k);
        this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, -0.78, k);
        this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, 0.04, k);
        this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, -0.04, k);
        this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, -0.38, k);
        this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, -0.38, k);
      } else if (isFlee) {
        // Braccia alte e pompate in fuga di panico
        const aL = -0.55 + s * this.armAmp * 1.65;
        const aR = this.calmRightArm ? -0.35 - s * this.armAmp * 0.4 : -0.55 - s * this.armAmp * 1.65;
        this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, aL, k);
        this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, aR, k);
        this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, 0.22, k);
        this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, -0.22, k);
        this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, -1.05 - Math.max(0, -s) * 0.28, k);
        this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, this.calmRightArm ? -0.45 : -1.05 - Math.max(0, s) * 0.28, k);
      } else {
        const aL = s * this.armAmp;
        const aR = this.calmRightArm ? -s * this.armAmp * 0.2 - 0.1 : -s * this.armAmp;
        this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, aL, k);
        this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, aR, k);
        this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, 0.06, k);
        this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, -0.06, k);
        this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, -0.15 - Math.max(0, -s) * 0.28, k);
        this.rightElbow.rotation.x = lerp(
          this.rightElbow.rotation.x,
          this.calmRightArm ? -0.25 : -0.15 - Math.max(0, s) * 0.28,
          k
        );
      }

      // Testa: si guarda intorno (o si guarda indietro spaventata in fuga)
      const lookAmp = this.pushPose ? 0.06 : isFlee ? 0.34 : 0.14;
      const lookY = Math.sin(this.time * (isFlee ? 2.6 : 0.65)) * lookAmp;
      this.headPivot.rotation.y = lerp(this.headPivot.rotation.y, lookY - torsoTwist * 0.5, damp(6, dt));
      this.headPivot.rotation.x = lerp(this.headPivot.rotation.x, Math.sin(this.time * 1.1) * 0.03 - lean * 0.85, damp(6, dt));

      // Ruote del passeggino
      for (let i = 0; i < this.wheels.length; i++) {
        this.wheels[i].rotation.x += (this.speed * dt) / this.wheelR[i];
      }
    } else {
      // Caduta / riposo: posa scomposta a terra che rientra gradualmente al rialzarsi
      this.pelvisPivot.position.y = lerp(this.pelvisPivot.position.y, this.pelvisBaseY, k);
      this.pelvisPivot.rotation.y = lerp(this.pelvisPivot.rotation.y, 0, k);

      this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, 0.24 * tiltFrac, k);
      this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, -0.18 * tiltFrac, k);
      this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, 0.42 * tiltFrac, k);
      this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, 0.28 * tiltFrac, k);

      this.torsoPivot.rotation.x = lerp(this.torsoPivot.rotation.x, -0.12 * tiltFrac, k);
      this.torsoPivot.rotation.y = lerp(this.torsoPivot.rotation.y, 0, k);

      this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, -0.85 * tiltFrac, k);
      this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, -0.65 * tiltFrac, k);
      this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, 0.06 + 0.62 * tiltFrac, k);
      this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, -0.06 - 0.58 * tiltFrac, k);
      this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, -0.35 * tiltFrac, k);
      this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, -0.45 * tiltFrac, k);

      this.headPivot.rotation.x = lerp(this.headPivot.rotation.x, -0.22 * tiltFrac, k);
      this.headPivot.rotation.y = lerp(this.headPivot.rotation.y, 0.25 * tiltFrac, k);
    }

    // Bastone / palloncino: resta verticale qualunque sia la posa del braccio
    if (this.handItem) {
      const sway = this.isBalloon ? Math.sin(this.time * 1.3) * 0.08 : 0;
      this.handItem.rotation.x = -(this.rightShoulder.rotation.x + this.rightElbow.rotation.x) + sway;
      this.handItem.rotation.z = -this.rightShoulder.rotation.z + (this.isBalloon ? Math.cos(this.time * 1.1) * 0.06 : 0);
    }

    // Battito di ciglia (occhi chiusi a terra)
    let lidScale = 0.14;
    if (tiltFrac > 0.6) {
      lidScale = 0.96;
    } else {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        if (this.blinkTimer > -0.14) {
          const p = 1 - Math.abs((this.blinkTimer + 0.07) / 0.07);
          lidScale = 0.14 + p * 0.88;
        } else {
          this.blinkTimer = 2.4 + this.rng() * 3.8;
        }
      }
    }
    for (const lid of this.eyelids) lid.scale.y = lidScale;

    // Trasformazione radice (solleva leggermente il corpo da terra quando è steso)
    this.syncTransform();
  }

  get pos3() {
    this._pos3.set(this.x, this.baseGroundY, this.z);
    return this._pos3;
  }
}