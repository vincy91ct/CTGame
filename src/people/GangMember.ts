import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from '../config';
import { pick, clamp, damp, lerp, angleDiff } from '../utils';
import type { OrientedAABB } from '../world/orientedFrame';
import { circleIntersectsColliderList, getColliderGrid } from '../world/colliderGrid';

export type GangId = 0 | 1 | 2;

const SKIN = [0xf0c9a0, 0xd9a879, 0xa8704a, 0xf5d7b3];

// ============================================================================
// PROCEDURAL GANG TEXTURES (CACHED)
// ============================================================================

const gangTexCache = new Map<string, THREE.CanvasTexture>();

function getGangTex(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true
): THREE.CanvasTexture {
  const cached = gangTexCache.get(key);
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

  gangTexCache.set(key, tex);
  return tex;
}

function getFabricBumpTex(): THREE.CanvasTexture {
  return getGangTex(
    'gang_fabric_bump',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) {
        for (let x = 0; x < w; x += 4) {
          ctx.fillStyle = (x + y) % 8 === 0 ? '#9c9c9c' : '#666666';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    },
    false
  );
}

/** Trama neutra per felpa/giacca (tinta poi dal colore del materiale) */
function getHoodieTex(): THREE.CanvasTexture {
  return getGangTex('gang_hoodie_neutral', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e8eaee';
    ctx.fillRect(0, 0, w, h);

    // Intreccio diagonale del tessuto
    ctx.strokeStyle = 'rgba(0,0,0,0.06)';
    ctx.lineWidth = 1;
    for (let i = -h; i < w + h; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
    }

    // Sfumatura verticale morbida
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}

/** Pattern bandana stile paisley/street (neutro, tinto dal colore bandanaMat) */
function getBandanaTex(): THREE.CanvasTexture {
  return getGangTex('gang_bandana_pattern', 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#dcdedf';
    ctx.fillRect(0, 0, w, h);

    // Bordi con motivo geometrico bianco
    ctx.strokeStyle = 'rgba(255,255,255,0.62)';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 10, w, h - 20);

    // Motivo paisley/goccia stilizzato ripetuto
    for (let x = 16; x < w; x += 32) {
      for (let y = 26; y < h - 18; y += 36) {
        ctx.fillStyle = 'rgba(255,255,255,0.52)';
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(20,20,25,0.38)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(x + 16, y + 14, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

/** Pantaloni cargo / jeans scuri */
function getCargoPantsTex(): THREE.CanvasTexture {
  return getGangTex('gang_cargo_pants', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#24272e';
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(0, y, w, 2);
    }

    // Cucitura laterale
    ctx.strokeStyle = 'rgba(130,138,150,0.28)';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();
  });
}

/** Grana pelle neutra (tinta poi da headMat.color) */
function getNeutralSkinTex(): THREE.CanvasTexture {
  return getGangTex('gang_skin_neutral', 128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#e8e0da');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 650; i++) {
      const x = (i * 41) % w;
      const y = (i * 67) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.045)';
      ctx.fillRect(x, y, 2, 2);
    }
  });
}

// ============================================================================
// GANG MEMBER GEOMETRY CACHE
// ============================================================================

const gangGeoCache = new Map<string, THREE.BufferGeometry>();
function cachedGeo<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  let g = gangGeoCache.get(key) as T | undefined;
  if (!g) { g = create(); gangGeoCache.set(key, g); }
  return g;
}

// ============================================================================
const _gmMatCache = new Map<string, THREE.Material>();
function cachedGmMat<T extends THREE.Material>(key: string, create: () => T): T {
  let m = _gmMatCache.get(key) as T | undefined;
  if (!m) {
    m = create();
    _gmMatCache.set(key, m);
  }
  return m;
}

// GANG MEMBER CLASS
// ============================================================================

export interface NpcShotEvent {
  fromX: number;
  fromY: number;
  fromZ: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  damage: number;
  source: 'gang' | 'police';
}

export interface GangCombatContext {
  playerX: number;
  playerY: number;
  playerZ: number;
  playerAlive: boolean;
  hasLineOfSight: (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => boolean;
  colliders: OrientedAABB[];
  onShot: (shot: NpcShotEvent) => void;
  onAlertSquad?: (groupId: number, tx: number, tz: number) => void;
}

/** A gang member — spawns dynamically across Catania, engages with balanced gunfire when approached/provoked, and stays permanently on the ground when killed. */
export class GangMember {
  group = new THREE.Group();
  x = 0; z = 0; heading = 0;
  gang: GangId;
  groupId: number;
  hp: number = CONFIG.gangs.hpPerMember;
  dead = false;
  alive = true;
  combatState: 'patrol' | 'alert' | 'combat' | 'dead' = 'patrol';
  emsClaimed = false;
  emsAssessed = false;
  private poseSettled = false;
  private beingCarried = false;
  private loaded = false;

  private homeX: number; private homeZ: number;
  private rng: () => number;
  private target: { x: number; z: number };
  private speed = 1.7;
  private patrolT = 0;
  private flinchT = 0;
  private flinchVX = 0; private flinchVZ = 0;
  private bobT = 0;
  private time = 0;
  private deathT = 0;
  private deathTiltZ = 0;
  private blinkTimer = 3.0;
  private isMoving = false;
  private baseGroundY = 0;
  private _pos3 = new THREE.Vector3();

  // Balanced ranged combat state
  private alertT = 0;
  private fireCd = 0;
  private burstLeft = 0;
  private aimBlend = 0;
  private strafeDir = 1;
  private strafeT = 0;
  private loseSightT = 0;
  private lastKnownX = 0;
  private lastKnownZ = 0;
  private coverX = 0;
  private coverZ = 0;
  private hasCoverSpot = false;
  private coverSearchCd = 0;
  private bloodPool!: THREE.Mesh;

  // Materials (unici per istanza)
  private bodyMat: THREE.MeshStandardMaterial;
  private bandanaMat: THREE.MeshStandardMaterial;
  private headMat: THREE.MeshStandardMaterial;
  private fadeMats: THREE.Material[] = [];
  private baseBodyColor: THREE.Color;
  private baseBandanaColor: THREE.Color;
  private baseSkinColor: THREE.Color;

  // Articulated human rig pivots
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

  constructor(gang: GangId, homeX: number, homeZ: number, rng: () => number, initialGroundY = 0, groupId = 0) {
    this.baseGroundY = initialGroundY;
    this.gang = gang;
    this.groupId = groupId;
    this.homeX = homeX; this.homeZ = homeZ;
    this.rng = rng;
    this.x = homeX + (rng() - 0.5) * 6;
    this.z = homeZ + (rng() - 0.5) * 6;
    this.target = { x: this.x, z: this.z };
    this.speed = 1.55 + rng() * 0.65;
    this.blinkTimer = 1.5 + rng() * 3.5;
    this.strafeDir = rng() < 0.5 ? 1 : -1;
    this.fireCd = 0.6 + rng() * 0.6;

    this.baseBodyColor = new THREE.Color(CONFIG.gangs.colors[gang]);
    this.baseBandanaColor = this.baseBodyColor.clone().multiplyScalar(0.72);
    this.baseSkinColor = new THREE.Color(pick(rng, SKIN));

    const fabricBump = getFabricBumpTex();
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.fadeMats.push(m);
      return m;
    };

    this.bodyMat = trackMat(new THREE.MeshStandardMaterial({
      color: this.baseBodyColor.clone(),
      map: getHoodieTex(),
      bumpMap: fabricBump,
      bumpScale: 0.014,
      roughness: 0.68,
    }));
    this.bandanaMat = trackMat(new THREE.MeshStandardMaterial({
      color: this.baseBandanaColor.clone(),
      map: getBandanaTex(),
      bumpMap: fabricBump,
      bumpScale: 0.01,
      roughness: 0.58,
    }));
    this.headMat = trackMat(new THREE.MeshStandardMaterial({
      color: this.baseSkinColor.clone(),
      map: getNeutralSkinTex(),
      roughness: 0.54,
    }));

    const stripeMat = cachedGmMat('gm_stripe', () => new THREE.MeshStandardMaterial({
      color: 0x1e2127,
      bumpMap: fabricBump,
      bumpScale: 0.01,
      roughness: 0.62,
    }));
    const pantsMat = cachedGmMat('gm_pants', () => new THREE.MeshStandardMaterial({
      map: getCargoPantsTex(),
      bumpMap: fabricBump,
      bumpScale: 0.015,
      roughness: 0.82,
    }));
    const hairCol = pick(rng, [0x1c1816, 0x2b2019, 0x131316]);
    const hairMat = cachedGmMat(`gm_hair_${hairCol}`, () => new THREE.MeshStandardMaterial({
      color: hairCol,
      roughness: 0.85,
    }));
    const bootMat = cachedGmMat('gm_boot', () => new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.72 }));
    const soleMat = cachedGmMat('gm_sole', () => new THREE.MeshStandardMaterial({ color: 0x353942, roughness: 0.78 }));
    const chainCol = rng() < 0.55 ? 0xe5be52 : 0xd4dae2;
    const chainMat = cachedGmMat(`gm_chain_${chainCol}`, () => new THREE.MeshStandardMaterial({
      color: chainCol,
      roughness: 0.22,
      metalness: 0.88,
    }));
    const leatherMat = cachedGmMat('gm_leather', () => new THREE.MeshStandardMaterial({ color: 0x1c1918, roughness: 0.5 }));

    const hasShades = rng() < 0.45;
    const hasBeard = rng() < 0.5;
    const hasChain = rng() < 0.65;
    const headgear = pick(rng, ['bandana', 'beanie', 'mask'] as const);

    // ---- ROOT RIG (slightly bulkier & taller than ordinary peds) ----
    const rigRoot = new THREE.Group();
    rigRoot.scale.set(0.76, 0.75, 0.76);
    this.group.add(rigRoot);

    this.pelvisPivot.position.set(0, 1.02, 0);
    rigRoot.add(this.pelvisPivot);

    // Bacino + cintura
    const pelvis = new THREE.Mesh(cachedGeo('gm_pelvis', () => new RoundedBoxGeometry(0.56, 0.22, 0.35, 2, 0.09)), pantsMat);
    pelvis.position.y = -0.02;
    pelvis.castShadow = true; pelvis.receiveShadow = true;
    this.pelvisPivot.add(pelvis);

    const belt = new THREE.Mesh(cachedGeo('gm_belt', () => new RoundedBoxGeometry(0.59, 0.075, 0.38, 1, 0.03)), leatherMat);
    belt.position.y = 0.08;
    this.pelvisPivot.add(belt);

    const buckle = new THREE.Mesh(cachedGeo('gm_buckle', () => new RoundedBoxGeometry(0.11, 0.08, 0.04, 1, 0.015)), chainMat);
    buckle.position.set(0, 0.08, 0.19);
    this.pelvisPivot.add(buckle);

    // ---- TORSO (felpa/bomber robusto della gang) ----
    this.torsoPivot.position.set(0, 0.1, 0);
    this.pelvisPivot.add(this.torsoPivot);

    const torso = new THREE.Mesh(cachedGeo('gm_torso', () => new RoundedBoxGeometry(0.64, 0.6, 0.38, 2, 0.12)), this.bodyMat);
    torso.position.set(0, 0.3, 0);
    torso.castShadow = true; torso.receiveShadow = true;
    this.torsoPivot.add(torso);

    // Fascia scura sul petto + zip centrale
    const chestStripe = new THREE.Mesh(cachedGeo('gm_stripe', () => new RoundedBoxGeometry(0.66, 0.15, 0.4, 1, 0.04)), stripeMat);
    chestStripe.position.set(0, 0.31, 0);
    this.torsoPivot.add(chestStripe);

    const zip = new THREE.Mesh(cachedGeo('gm_zip', () => new RoundedBoxGeometry(0.035, 0.56, 0.03, 1, 0.01)), stripeMat);
    zip.position.set(0, 0.3, 0.195);
    this.torsoPivot.add(zip);

    // Cappuccio abbassato dietro le spalle
    const hoodBack = new THREE.Mesh(cachedGeo('gm_hood_back', () => new RoundedBoxGeometry(0.4, 0.2, 0.18, 2, 0.08)), this.bodyMat);
    hoodBack.position.set(0, 0.56, -0.15);
    hoodBack.rotation.x = 0.25;
    this.torsoPivot.add(hoodBack);

    // Catena al collo
    if (hasChain) {
      const chain = new THREE.Mesh(cachedGeo('gm_chain', () => new THREE.TorusGeometry(0.165, 0.018, 6, 16)), chainMat);
      chain.position.set(0, 0.55, 0.08);
      chain.rotation.x = Math.PI / 2 + 0.65;
      this.torsoPivot.add(chain);
    }

    // ---- COLLO E TESTA ----
    const neck = new THREE.Mesh(cachedGeo('gm_neck', () => new THREE.CylinderGeometry(0.115, 0.135, 0.16, 10)), this.headMat);
    neck.position.set(0, 0.65, 0.01);
    this.torsoPivot.add(neck);

    this.headPivot.position.set(0, 0.73, 0.02);
    this.torsoPivot.add(this.headPivot);

    const skull = new THREE.Mesh(cachedGeo('gm_skull', () => new THREE.SphereGeometry(0.245, 16, 14)), this.headMat);
    skull.scale.set(0.95, 1.07, 1.0);
    skull.position.set(0, 0.19, 0);
    skull.castShadow = true; skull.receiveShadow = true;
    this.headPivot.add(skull);

    const jaw = new THREE.Mesh(cachedGeo('gm_jaw', () => new RoundedBoxGeometry(0.27, 0.15, 0.24, 2, 0.07)), this.headMat);
    jaw.position.set(0, 0.065, 0.05);
    this.headPivot.add(jaw);

    // Orecchie e naso
    const earGeo = cachedGeo('gm_ear', () => new THREE.SphereGeometry(0.052, 8, 8));
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, this.headMat);
      ear.scale.set(0.45, 1.05, 0.72);
      ear.position.set(side * 0.232, 0.185, -0.01);
      this.headPivot.add(ear);
    }

    const nose = new THREE.Mesh(cachedGeo('gm_nose', () => new RoundedBoxGeometry(0.055, 0.092, 0.075, 1, 0.024)), this.headMat);
    nose.position.set(0, 0.17, 0.24);
    nose.rotation.x = -0.18;
    this.headPivot.add(nose);

    // Occhi o occhiali da sole
    if (hasShades) {
      const shadesMat = cachedGmMat('gm_shades', () => new THREE.MeshStandardMaterial({ color: 0x0e1014, roughness: 0.12, metalness: 0.75 }));
      const frame = new THREE.Mesh(cachedGeo('gm_shades_frame', () => new RoundedBoxGeometry(0.35, 0.088, 0.045, 1, 0.02)), shadesMat);
      frame.position.set(0, 0.215, 0.23);
      this.headPivot.add(frame);

      const bridge = new THREE.Mesh(cachedGeo('gm_shades_bridge', () => new RoundedBoxGeometry(0.46, 0.024, 0.22, 1, 0.008)), shadesMat);
      bridge.position.set(0, 0.22, 0.12);
      this.headPivot.add(bridge);
    } else {
      const scleraMat = cachedGmMat('gm_sclera', () => new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.25 }));
      const pupilMat = cachedGmMat('gm_pupil', () => new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.15 }));
      const ewGeo = cachedGeo('gm_ew', () => new THREE.SphereGeometry(0.033, 8, 6));
      const pupGeo = cachedGeo('gm_pup', () => new THREE.SphereGeometry(0.017, 6, 6));
      const lidGeo = cachedGeo('gm_lid', () => new RoundedBoxGeometry(0.082, 0.06, 0.03, 1, 0.01));
      for (const side of [-1, 1]) {
        const ex = side * 0.088;
        const ey = 0.215;
        const ez = 0.212;

        const eyeWhite = new THREE.Mesh(ewGeo, scleraMat);
        eyeWhite.scale.set(1.12, 0.78, 0.5);
        eyeWhite.position.set(ex, ey, ez);
        this.headPivot.add(eyeWhite);

        const pupil = new THREE.Mesh(pupGeo, pupilMat);
        pupil.scale.set(1, 1, 0.4);
        pupil.position.set(ex, ey, ez + 0.017);
        this.headPivot.add(pupil);

        const lid = new THREE.Mesh(lidGeo, this.headMat);
        lid.position.set(ex, ey + 0.016, ez + 0.013);
        lid.scale.y = 0.16;
        this.headPivot.add(lid);
        this.eyelids.push(lid);
      }
    }

    // Sopracciglia leggermente aggrottate
    const browGeo = cachedGeo('gm_brow', () => new RoundedBoxGeometry(0.095, 0.026, 0.032, 1, 0.01));
    for (const side of [-1, 1]) {
      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.position.set(side * 0.088, 0.272, 0.225);
      brow.rotation.z = side * 0.14; // sguardo duro
      this.headPivot.add(brow);
    }

    // Bocca / pizzetto
    if (headgear !== 'mask') {
      const mouthMat = cachedGmMat('gm_mouth', () => new THREE.MeshStandardMaterial({ color: 0x8f5348, roughness: 0.65 }));
      const mouth = new THREE.Mesh(cachedGeo('gm_mouth', () => new RoundedBoxGeometry(0.105, 0.022, 0.025, 1, 0.01)), mouthMat);
      mouth.position.set(0, 0.085, 0.224);
      this.headPivot.add(mouth);

      if (hasBeard) {
        const goatee = new THREE.Mesh(cachedGeo('gm_goatee', () => new RoundedBoxGeometry(0.16, 0.11, 0.08, 1, 0.03)), hairMat);
        goatee.position.set(0, 0.048, 0.185);
        this.headPivot.add(goatee);
      }
    }

    // Capelli corti + copricapo gang (bandana, beanie o bandana sul volto)
    const hairCap = new THREE.Mesh(cachedGeo('gm_hair_cap', () => new THREE.SphereGeometry(0.252, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)), hairMat);
    hairCap.scale.set(0.96, 1.02, 1.02);
    hairCap.position.set(0, 0.215, -0.015);
    this.headPivot.add(hairCap);

    if (headgear === 'bandana') {
      // Bandana avvolta sulla fronte + nodo posteriore
      const band = new THREE.Mesh(cachedGeo('gm_bandana', () => new THREE.CylinderGeometry(0.254, 0.254, 0.11, 14)), this.bandanaMat);
      band.position.set(0, 0.305, 0.0);
      band.rotation.x = -0.1;
      this.headPivot.add(band);

      const knot = new THREE.Mesh(cachedGeo('gm_knot', () => new THREE.SphereGeometry(0.055, 8, 6)), this.bandanaMat);
      knot.position.set(0, 0.29, -0.26);
      this.headPivot.add(knot);

      const tailGeo = cachedGeo('gm_tail', () => new RoundedBoxGeometry(0.05, 0.17, 0.025, 1, 0.01));
      for (const side of [-1, 1]) {
        const tail = new THREE.Mesh(tailGeo, this.bandanaMat);
        tail.position.set(side * 0.04, 0.21, -0.28);
        tail.rotation.z = side * 0.25;
        tail.rotation.x = 0.22;
        this.headPivot.add(tail);
      }
    } else if (headgear === 'beanie') {
      // Berretto beanie nel colore della gang
      const beanie = new THREE.Mesh(cachedGeo('gm_beanie', () => new THREE.SphereGeometry(0.265, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)), this.bandanaMat);
      beanie.scale.set(0.98, 1.15, 1.04);
      beanie.position.set(0, 0.25, -0.015);
      beanie.rotation.x = -0.16;
      beanie.castShadow = true;
      this.headPivot.add(beanie);

      const cuff = new THREE.Mesh(cachedGeo('gm_beanie_cuff', () => new THREE.TorusGeometry(0.248, 0.036, 6, 16)), this.bandanaMat);
      cuff.position.set(0, 0.285, -0.01);
      cuff.rotation.x = Math.PI / 2 - 0.16;
      this.headPivot.add(cuff);
    } else {
      // Bandana sul viso (bocca/naso) + fascia fronte
      const faceMask = new THREE.Mesh(cachedGeo('gm_facemask', () => new RoundedBoxGeometry(0.29, 0.16, 0.16, 2, 0.06)), this.bandanaMat);
      faceMask.position.set(0, 0.085, 0.155);
      this.headPivot.add(faceMask);

      const frontBand = new THREE.Mesh(cachedGeo('gm_frontband', () => new THREE.CylinderGeometry(0.253, 0.253, 0.08, 14)), this.bandanaMat);
      frontBand.position.set(0, 0.31, 0);
      frontBand.rotation.x = -0.08;
      this.headPivot.add(frontBand);
    }

    // ---- BRACCIA ARTICOLATE (sinistra = +X, destra = -X) ----
    const deltoidGeo = cachedGeo('gm_deltoid', () => new THREE.SphereGeometry(0.125, 10, 8));
    const upperArmGeo = cachedGeo('gm_up_arm', () => new THREE.CapsuleGeometry(0.098, 0.22, 4, 10));
    const elbowGeo = cachedGeo('gm_elbow', () => new THREE.SphereGeometry(0.088, 8, 6));
    const sleeveGeo = cachedGeo('gm_sleeve', () => new THREE.CylinderGeometry(0.086, 0.076, 0.22, 10));
    const cuffGeo = cachedGeo('gm_cuff', () => new THREE.CylinderGeometry(0.076, 0.072, 0.055, 10));
    const fistGeo = cachedGeo('gm_fist', () => new RoundedBoxGeometry(0.09, 0.105, 0.095, 1, 0.03));

    const buildArm = (shoulder: THREE.Group, elbow: THREE.Group, side: 1 | -1) => {
      shoulder.position.set(side * 0.39, 0.51, 0);
      this.torsoPivot.add(shoulder);

      const deltoid = new THREE.Mesh(deltoidGeo, this.bodyMat);
      shoulder.add(deltoid);

      const upper = new THREE.Mesh(upperArmGeo, this.bodyMat);
      upper.position.y = -0.17;
      upper.castShadow = true;
      shoulder.add(upper);

      elbow.position.set(0, -0.32, 0);
      shoulder.add(elbow);

      const elbowCap = new THREE.Mesh(elbowGeo, this.bodyMat);
      elbow.add(elbowCap);

      const sleeve = new THREE.Mesh(sleeveGeo, this.bodyMat);
      sleeve.position.y = -0.11;
      sleeve.castShadow = true;
      elbow.add(sleeve);

      const cuff = new THREE.Mesh(cuffGeo, stripeMat);
      cuff.position.y = -0.23;
      elbow.add(cuff);

      const fist = new THREE.Mesh(fistGeo, this.headMat);
      fist.position.y = -0.305;
      elbow.add(fist);
    };

    buildArm(this.leftShoulder, this.leftElbow, 1);
    buildArm(this.rightShoulder, this.rightElbow, -1);

    // ---- GAMBE ARTICOLATE ----
    const thighGeo = cachedGeo('gm_thigh', () => new THREE.CapsuleGeometry(0.124, 0.3, 4, 10));
    const cargoGeo = cachedGeo('gm_cargo', () => new RoundedBoxGeometry(0.045, 0.15, 0.13, 1, 0.015));
    const kneeGeo = cachedGeo('gm_knee', () => new THREE.SphereGeometry(0.106, 8, 6));
    const calfGeo = cachedGeo('gm_calf', () => new THREE.CylinderGeometry(0.104, 0.084, 0.36, 10));
    const bootGeo = cachedGeo('gm_boot', () => new RoundedBoxGeometry(0.155, 0.105, 0.29, 1, 0.035));
    const soleGeo = cachedGeo('gm_sole', () => new RoundedBoxGeometry(0.165, 0.042, 0.31, 1, 0.016));

    const buildLeg = (hip: THREE.Group, knee: THREE.Group, side: 1 | -1) => {
      hip.position.set(side * 0.165, -0.06, 0);
      this.pelvisPivot.add(hip);

      const thigh = new THREE.Mesh(thighGeo, pantsMat);
      thigh.position.y = -0.21;
      thigh.castShadow = true; thigh.receiveShadow = true;
      hip.add(thigh);

      // Tasca cargo laterale
      const cargoPocket = new THREE.Mesh(cargoGeo, pantsMat);
      cargoPocket.position.set(side * 0.115, -0.24, 0.01);
      hip.add(cargoPocket);

      knee.position.set(0, -0.44, 0);
      hip.add(knee);

      const kneeCap = new THREE.Mesh(kneeGeo, pantsMat);
      knee.add(kneeCap);

      const calf = new THREE.Mesh(calfGeo, pantsMat);
      calf.position.y = -0.2;
      calf.castShadow = true; calf.receiveShadow = true;
      knee.add(calf);

      // Stivaletto / sneaker alta
      const boot = new THREE.Mesh(bootGeo, bootMat);
      boot.position.set(0, -0.415, 0.035);
      boot.castShadow = true;
      knee.add(boot);

      const sole = new THREE.Mesh(soleGeo, soleMat);
      sole.position.set(0, -0.468, 0.04);
      knee.add(sole);
    };

    buildLeg(this.leftHip, this.leftKnee, 1);
    buildLeg(this.rightHip, this.rightKnee, -1);

    // Compact street handgun held in right hand
    const gunMat = cachedGmMat('gm_gun', () => new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.35, metalness: 0.75 }));
    const pistol = new THREE.Group();
    pistol.position.set(0, -0.34, 0.08);
    const slide = new THREE.Mesh(cachedGeo('gm_gun_slide', () => new RoundedBoxGeometry(0.06, 0.085, 0.30, 1, 0.015)), gunMat);
    slide.position.set(0, 0.03, 0.08);
    const grip = new THREE.Mesh(cachedGeo('gm_gun_grip', () => new RoundedBoxGeometry(0.052, 0.14, 0.075, 1, 0.012)), leatherMat);
    grip.position.set(0, -0.04, -0.02);
    grip.rotation.x = 0.25;
    pistol.add(slide, grip);
    this.rightElbow.add(pistol);

    // Subtle dark crimson decal revealed upon death
    const bloodMat = cachedGmMat('gm_blood_mat', () => new THREE.MeshBasicMaterial({
      color: 0x6f1116,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }));
    this.bloodPool = new THREE.Mesh(
      cachedGeo('gm_blood_geo', () => new THREE.CircleGeometry(0.68, 14).rotateX(-Math.PI / 2)),
      bloodMat
    );
    this.bloodPool.position.set(0, 0.035, 0.42);
    this.bloodPool.visible = false;
    this.group.add(this.bloodPool);

    this.group.rotation.order = 'YXZ';
    this.group.position.set(this.x, initialGroundY, this.z);
  }

  get pos3() {
    this._pos3.set(this.x, this.baseGroundY, this.z);
    return this._pos3;
  }

  setPos(x: number, z: number, groundY = this.baseGroundY) {
    this.x = x;
    this.z = z;
    this.baseGroundY = groundY;
    this.group.position.x = x;
    this.group.position.z = z;
    if (this.alive) this.group.position.y = groundY;
  }

  /** hit test position (slightly above ground) */
  get hitY() { return this.baseGroundY + 0.9; }

  get isDead(): boolean { return !this.alive; }
  get isInjured(): boolean { return false; }
  get isLoaded(): boolean { return this.loaded; }

  get needsMedicalAttention(): boolean {
    return !this.alive && !this.emsAssessed && !this.beingCarried && !this.loaded;
  }

  /** Positioned horizontally between two 118 paramedics while being carried to the ambulance. */
  setCarryPosition(x: number, y: number, z: number, heading: number) {
    if (this.alive || this.loaded) return;
    this.beingCarried = true;
    this.poseSettled = true;
    this.bloodPool.visible = false;
    this.x = x;
    this.z = z;
    this.baseGroundY = y;
    this.heading = heading;
    this.group.rotation.y = heading;
    this.group.rotation.x = 1.54;
    this.group.rotation.z = 0;
    this.group.position.set(x, y + 0.72, z);
  }

  /** Drop corpse back onto pavement if ambulance is hijacked or destroyed while carrying. */
  dropFromCarry(groundY: number) {
    if (!this.beingCarried) return;
    this.beingCarried = false;
    this.emsClaimed = false;
    this.baseGroundY = groundY;
    this.group.position.set(this.x, groundY + 0.14, this.z);
    this.bloodPool.visible = true;
  }

  /** Hide gang corpse once loaded into the rear of a 118 ambulance. */
  finishLoadedByParamedic() {
    this.loaded = true;
    this.beingCarried = false;
    this.emsClaimed = false;
    this.emsAssessed = true;
    this.poseSettled = true;
    this.bloodPool.visible = false;
    this.group.visible = false;
  }

  /** Alert this gang member to engage a threat (e.g., nearby gunshot or squadmate hit) */
  alertTo(tx: number, tz: number) {
    if (!this.alive) return;
    this.lastKnownX = tx;
    this.lastKnownZ = tz;
    this.loseSightT = 0;
    if (this.combatState === 'patrol') {
      this.combatState = 'alert';
      this.alertT = 0.48 + this.rng() * 0.25;
    }
  }

  /** Immediate lethal impact (high-speed vehicle or explosion) */
  killByImpact(vx: number, vz: number): boolean {
    if (!this.alive) return false;
    this.hp = 0;
    return this.hit(vx, vz) === 'dead';
  }

  hit(vx: number, vz: number, onAlertSquad?: (groupId: number, tx: number, tz: number) => void, attackerX?: number, attackerZ?: number): 'flinch' | 'dead' {
    if (!this.alive) return 'dead';
    this.hp -= 1;
    this.flinchT = 0.32;
    this.flinchVX = vx * 0.55; this.flinchVZ = vz * 0.55;
    if (onAlertSquad && attackerX !== undefined && attackerZ !== undefined) {
      onAlertSquad(this.groupId, attackerX, attackerZ);
    }
    if (this.hp <= 0) {
      this.alive = false;
      this.dead = true;
      this.combatState = 'dead';
      this.poseSettled = false;
      this.emsAssessed = false;
      this.deathT = 0;
      this.deathTiltZ = (this.rng() - 0.5) * 0.55;
      this.bodyMat.emissiveIntensity = 0;
      this.bodyMat.color.setHex(0x3a3f46);
      this.bandanaMat.color.setHex(0x2a2e36);
      this.headMat.color.copy(this.baseSkinColor).multiplyScalar(0.7);
      this.bloodPool.visible = true;
      return 'dead';
    }
    // Surviving a hit immediately provokes combat and re-evaluates cover!
    this.combatState = 'combat';
    this.loseSightT = 0;
    this.hasCoverSpot = false;
    this.coverSearchCd = 0;
    if (attackerX !== undefined && attackerZ !== undefined) {
      this.lastKnownX = attackerX;
      this.lastKnownZ = attackerZ;
    }
    this.bodyMat.emissive.setHex(0xffffff);
    this.bodyMat.emissiveIntensity = 0.85;
    return 'flinch';
  }

  update(dt: number, groundY = this.baseGroundY, ctx?: GangCombatContext) {
    if (this.loaded || this.beingCarried) return;
    this.baseGroundY = groundY;
    this.time += dt;

    if (!this.alive) {
      // Permanent grounded body: animate collapse once, then sleep at 0 CPU cost
      if (this.poseSettled) return;
      this.deathT = Math.min(1, this.deathT + dt * 3.4);
      const ease = 1 - Math.pow(1 - this.deathT, 3);
      this.x += this.flinchVX * dt;
      this.z += this.flinchVZ * dt;
      this.flinchVX *= Math.exp(-4.5 * dt);
      this.flinchVZ *= Math.exp(-4.5 * dt);

      this.group.rotation.x = lerp(0, 1.46, ease);
      this.group.rotation.z = lerp(0, this.deathTiltZ, ease);
      this.group.position.set(this.x, this.baseGroundY + lerp(0, 0.25, ease), this.z);
      this.bloodPool.rotation.x = -this.group.rotation.x;

      const limpK = damp(10, dt);
      this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, 0.18, limpK);
      this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, -0.14, limpK);
      this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, 0.35, limpK);
      this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, 0.25, limpK);
      this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, -0.5, limpK);
      this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, 0.65, limpK);
      this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, -0.35, limpK);
      this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, -0.58, limpK);
      this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, -0.25, limpK);
      for (const lid of this.eyelids) lid.scale.y = 0.96;

      if (this.deathT >= 1 && Math.hypot(this.flinchVX, this.flinchVZ) < 0.08) {
        this.poseSettled = true;
      }
      return;
    }

    // flinch recovery
    if (this.flinchT > 0) {
      this.flinchT = Math.max(0, this.flinchT - dt);
      this.x += this.flinchVX * dt;
      this.z += this.flinchVZ * dt;
      this.flinchVX *= Math.exp(-5 * dt);
      this.flinchVZ *= Math.exp(-5 * dt);
    }

    // flash decay
    if (this.bodyMat.emissiveIntensity > 0) {
      this.bodyMat.emissiveIntensity = Math.max(0, this.bodyMat.emissiveIntensity - dt * 3.2);
    }

    this.fireCd = Math.max(0, this.fireCd - dt);
    this.coverSearchCd = Math.max(0, this.coverSearchCd - dt);

    // ---- Balanced Proximity & Ranged Combat AI ----
    if (ctx && ctx.playerAlive) {
      const pdx = ctx.playerX - this.x;
      const pdz = ctx.playerZ - this.z;
      const pDist = Math.hypot(pdx, pdz);

      if (this.combatState === 'patrol') {
        if (pDist < CONFIG.gangs.aggroRange && ctx.hasLineOfSight(this.x, groundY + 1.35, this.z, ctx.playerX, ctx.playerY + 1.2, ctx.playerZ)) {
          this.combatState = 'alert';
          this.alertT = 0.55 + this.rng() * 0.25;
          this.lastKnownX = ctx.playerX;
          this.lastKnownZ = ctx.playerZ;
          ctx.onAlertSquad?.(this.groupId, ctx.playerX, ctx.playerZ);
        }
      } else if (this.combatState === 'alert') {
        // Brief readable telegraph: turn to face player and raise weapon before firing
        const targetHeading = Math.atan2(pdx, pdz);
        this.heading += angleDiff(targetHeading, this.heading) * damp(9, dt);
        this.isMoving = false;
        this.aimBlend = lerp(this.aimBlend, 1, damp(9, dt));
        this.alertT -= dt;
        if (this.alertT <= 0) {
          this.combatState = 'combat';
          this.fireCd = 0.35 + this.rng() * 0.45;
          this.burstLeft = 2;
        }
        this.applyPose(dt);
        return;
      } else if (this.combatState === 'combat') {
        const hasLos = pDist < CONFIG.gangs.fireRange + 14 && ctx.hasLineOfSight(this.x, groundY + 1.35, this.z, ctx.playerX, ctx.playerY + 1.15, ctx.playerZ);
        if (hasLos) {
          this.loseSightT = 0;
          this.lastKnownX = ctx.playerX;
          this.lastKnownZ = ctx.playerZ;
        } else {
          this.loseSightT += dt;
        }

        if (pDist > 52 || this.loseSightT > 7.5) {
          this.combatState = 'patrol';
          this.loseSightT = 0;
          this.hasCoverSpot = false;
        } else {
          const toX = hasLos ? ctx.playerX - this.x : this.lastKnownX - this.x;
          const toZ = hasLos ? ctx.playerZ - this.z : this.lastKnownZ - this.z;
          const toD = Math.hypot(toX, toZ) || 1;
          const aimHeading = Math.atan2(toX, toZ);
          this.heading += angleDiff(aimHeading, this.heading) * damp(8.5, dt);
          this.aimBlend = lerp(this.aimBlend, 1, damp(10, dt));

          // Lateral strafing + squad flank dispersion
          this.strafeT -= dt;
          if (this.strafeT <= 0) {
            this.strafeT = 1.6 + this.rng() * 1.8;
            this.strafeDir = -this.strafeDir;
          }

          // Seek cover behind nearby building corner when wounded or reloading at mid-range
          const wantsCover = (this.hp < CONFIG.gangs.hpPerMember || this.fireCd > 0.7) && pDist > 9 && pDist < 30;
          if (wantsCover && !this.hasCoverSpot && this.coverSearchCd <= 0) {
            this.findNearbyCover(ctx.playerX, ctx.playerZ, ctx.colliders);
            this.coverSearchCd = 3.0;
          }

          let moveX = 0, moveZ = 0;
          let holdingCover = false;
          if (wantsCover && this.hasCoverSpot) {
            const cdx = this.coverX - this.x;
            const cdz = this.coverZ - this.z;
            const cd = Math.hypot(cdx, cdz);
            if (cd > 1.0) {
              moveX = cdx / cd;
              moveZ = cdz / cd;
            } else {
              holdingCover = true;
            }
          }

          if (!holdingCover && moveX === 0 && moveZ === 0) {
            const flankBias = (this.groupId % 2 === 0 ? 1 : -1) * 0.25;
            if (!hasLos || toD > 19) {
              moveX = toX / toD + (-toZ / toD) * flankBias;
              moveZ = toZ / toD + (toX / toD) * flankBias;
            } else if (toD < 8.5) {
              moveX = -toX / toD * 0.75 + (-toZ / toD) * this.strafeDir * 0.55;
              moveZ = -toZ / toD * 0.75 + (toX / toD) * this.strafeDir * 0.55;
            } else {
              moveX = (-toZ / toD) * this.strafeDir * 0.68;
              moveZ = (toX / toD) * this.strafeDir * 0.68;
            }
          }

          const mLen = Math.hypot(moveX, moveZ);
          if (mLen > 0.1) {
            const combatSpeed = this.speed * (hasLos && toD <= 19 ? 1.25 : 1.85);
            const nx = this.x + (moveX / mLen) * combatSpeed * dt;
            const nz = this.z + (moveZ / mLen) * combatSpeed * dt;
            let moved = false;
            if (!this.collidesWall(nx, nz, ctx.colliders)) {
              this.x = nx;
              this.z = nz;
              moved = true;
            } else if (!this.collidesWall(nx, this.z, ctx.colliders)) {
              this.x = nx;
              moved = true;
            } else if (!this.collidesWall(this.x, nz, ctx.colliders)) {
              this.z = nz;
              moved = true;
            } else {
              this.strafeDir = -this.strafeDir;
              this.hasCoverSpot = false;
            }
            this.isMoving = moved;
            if (moved) this.bobT += dt * (4.8 + combatSpeed * 1.35);
          } else {
            this.isMoving = false;
          }

          // Fire balanced burst shots when in range & clear line of sight
          if (hasLos && pDist <= CONFIG.gangs.fireRange && this.fireCd <= 0 && Math.abs(angleDiff(aimHeading, this.heading)) < 0.35) {
            if (this.burstLeft <= 0) this.burstLeft = 2;
            this.burstLeft--;
            this.fireCd = this.burstLeft > 0 ? 0.22 : CONFIG.gangs.fireCd * (0.9 + this.rng() * 0.45);
            const fx = Math.sin(this.heading), fz = Math.cos(this.heading);
            const fromX = this.x + fx * 0.55;
            const fromY = groundY + 1.32;
            const fromZ = this.z + fz * 0.55;
            // Balanced human inaccuracy spread (gives player fair reaction/dodge window)
            const spread = 0.065 + (pDist / CONFIG.gangs.fireRange) * 0.06;
            const dy = (ctx.playerY + 1.05) - fromY;
            const baseLen = Math.hypot(pdx, dy, pdz) || 1;
            const dirX = pdx / baseLen + (this.rng() - 0.5) * spread;
            const dirY = dy / baseLen + (this.rng() - 0.5) * spread * 0.4;
            const dirZ = pdz / baseLen + (this.rng() - 0.5) * spread;
            const dLen = Math.hypot(dirX, dirY, dirZ) || 1;
            ctx.onShot({
              fromX, fromY, fromZ,
              dirX: dirX / dLen, dirY: dirY / dLen, dirZ: dirZ / dLen,
              damage: CONFIG.gangs.bulletDamage,
              source: 'gang',
            });
          }

          this.applyPose(dt);
          return;
        }
      }
    }

    this.aimBlend = lerp(this.aimBlend, 0, damp(7, dt));

    // Calm patrol around current random spawn anchor
    const maxR = CONFIG.gangs.patrolRadius + 2.5;
    const ddx = this.x - this.homeX, ddz = this.z - this.homeZ;
    const dd = Math.hypot(ddx, ddz);
    if (dd > maxR) {
      this.target = { x: this.homeX, z: this.homeZ };
    }

    this.patrolT -= dt;
    if (this.patrolT <= 0) {
      this.patrolT = 2.4 + this.rng() * 3.4;
      if (this.rng() < 0.45) {
        this.target = { x: this.x, z: this.z };
      } else {
        const ang = this.rng() * Math.PI * 2;
        const rad = 1.5 + this.rng() * (CONFIG.gangs.patrolRadius - 1.5);
        this.target = { x: this.homeX + Math.cos(ang) * rad, z: this.homeZ + Math.sin(ang) * rad };
      }
    }

    const dx = this.target.x - this.x, dz = this.target.z - this.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.8) {
      this.isMoving = false;
      this.applyPose(dt);
      return;
    }

    this.isMoving = true;
    const targetHeading = Math.atan2(dx, dz);
    const dh = angleDiff(targetHeading, this.heading);
    this.heading += dh * damp(6, dt);

    const v = this.speed;
    const nx = this.x + Math.sin(this.heading) * v * dt;
    const nz = this.z + Math.cos(this.heading) * v * dt;
    if (!ctx || !this.collidesWall(nx, nz, ctx.colliders)) {
      this.x = nx;
      this.z = nz;
    } else if (!this.collidesWall(nx, this.z, ctx.colliders)) {
      this.x = nx;
    } else if (!this.collidesWall(this.x, nz, ctx.colliders)) {
      this.z = nz;
    } else {
      this.patrolT = 0;
    }

    this.bobT += dt * (4.4 + v * 1.4);
    this.applyPose(dt);
  }

  private findNearbyCover(targetX: number, targetZ: number, colliders: OrientedAABB[]): boolean {
    let bestScore = Infinity;
    let bx = 0;
    let bz = 0;
    const maxSearchDist = 18;
    const grid = getColliderGrid(colliders);
    grid.forEachInAABB(
      this.x - maxSearchDist,
      this.x + maxSearchDist,
      this.z - maxSearchDist,
      this.z + maxSearchDist,
      (c) => {
        const cx = (c.minX + c.maxX) * 0.5;
        const cz = (c.minZ + c.maxZ) * 0.5;
        const dx = cx - targetX;
        const dz = cz - targetZ;
        const dl = Math.hypot(dx, dz) || 1;
        const hw = (c.maxX - c.minX) * 0.5;
        const hd = (c.maxZ - c.minZ) * 0.5;
        if (hw > 28 || hd > 28) return;
        const perpX = -dz / dl;
        const perpZ = dx / dl;
        const sx = cx + (dx / dl) * (Math.min(hw, hd) + 1.1) + perpX * this.strafeDir * 1.05;
        const sz = cz + (dz / dl) * (Math.min(hw, hd) + 1.1) + perpZ * this.strafeDir * 1.05;
        const distPlayer = Math.hypot(sx - targetX, sz - targetZ);
        if (distPlayer < 8 || distPlayer > 30) return;
        const distMe = Math.hypot(sx - this.x, sz - this.z);
        if (distMe > maxSearchDist) return;
        if (this.collidesWall(sx, sz, colliders)) return;
        const score = distMe + Math.abs(distPlayer - 16) * 0.55;
        if (score < bestScore) {
          bestScore = score;
          bx = sx;
          bz = sz;
        }
      },
    );
    if (bestScore < Infinity) {
      this.coverX = bx;
      this.coverZ = bz;
      this.hasCoverSpot = true;
      return true;
    }
    this.hasCoverSpot = false;
    return false;
  }

  private collidesWall(x: number, z: number, colliders: OrientedAABB[]): boolean {
    return circleIntersectsColliderList(x, z, 0.52, colliders);
  }

  private applyPose(dt: number) {
    const k = damp(11, dt);
    const active = this.isMoving ? 1 : 0;
    const s = Math.sin(this.bobT);
    const c = Math.cos(this.bobT);
    const flinchFrac = clamp(this.flinchT / 0.35, 0, 1);

    // 1. Bacino
    const breathe = Math.sin(this.time * 2.0) * 0.012;
    const bounce = Math.abs(s) * 0.04 * active;
    this.pelvisPivot.position.y = lerp(this.pelvisPivot.position.y, 1.02 + bounce + Math.max(-0.004, breathe) * (1 - active), k);
    this.pelvisPivot.rotation.y = lerp(this.pelvisPivot.rotation.y, -s * 0.14 * active * (1 - this.aimBlend * 0.6), k);

    // 2. Gambe
    const hipAmp = 0.48 * active;
    this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, -s * hipAmp, k);
    this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, s * hipAmp, k);
    this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, (Math.max(0, c) * 0.65 + 0.06) * active, k);
    this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, (Math.max(0, -c) * 0.65 + 0.06) * active, k);

    // 3. Busto
    const flinchLean = -flinchFrac * 0.42;
    const swaggerRoll = s * 0.065 * active * (1 - this.aimBlend * 0.7);
    const torsoTwist = lerp(s * 0.16 * active, -0.18, this.aimBlend);
    this.torsoPivot.rotation.x = lerp(this.torsoPivot.rotation.x, 0.04 * active + flinchLean + breathe * 0.7, k);
    this.torsoPivot.rotation.y = lerp(this.torsoPivot.rotation.y, torsoTwist, k);
    this.torsoPivot.rotation.z = lerp(this.torsoPivot.rotation.z, swaggerRoll, k);

    // 4. Braccia (normal swagger vs two-handed/single pistol aim pose)
    const armAmp = 0.42 * active;
    const flinchArms = -flinchFrac * 1.15;
    const walkLArmX = s * armAmp + flinchArms;
    const walkRArmX = -s * armAmp + flinchArms;
    const aimRArmX = -1.48 + flinchArms * 0.5;
    const aimLArmX = -1.25 + flinchArms * 0.5;

    this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, lerp(walkLArmX, aimLArmX, this.aimBlend), k);
    this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, lerp(walkRArmX, aimRArmX, this.aimBlend), k);
    this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, lerp(0.13 + flinchFrac * 0.38, -0.22, this.aimBlend), k);
    this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, lerp(-0.13 - flinchFrac * 0.38, 0.06, this.aimBlend), k);
    this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, lerp(-0.22 - Math.max(0, -s) * 0.32 * active - flinchFrac * 0.6, -0.45, this.aimBlend), k);
    this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, lerp(-0.22 - Math.max(0, s) * 0.32 * active - flinchFrac * 0.6, -0.08, this.aimBlend), k);

    // 5. Testa
    const scanY = Math.sin(this.time * 0.85) * 0.32 * (1 - active) * (1 - this.aimBlend);
    this.headPivot.rotation.y = lerp(this.headPivot.rotation.y, scanY - torsoTwist * 0.5, damp(6, dt));
    this.headPivot.rotation.x = lerp(this.headPivot.rotation.x, -flinchFrac * 0.35 + Math.sin(this.time * 1.2) * 0.03, damp(8, dt));

    // 6. Battito di ciglia
    if (this.eyelids.length > 0) {
      this.blinkTimer -= dt;
      let lidScale = 0.16;
      if (this.blinkTimer <= 0) {
        if (this.blinkTimer > -0.14) {
          const p = 1 - Math.abs((this.blinkTimer + 0.07) / 0.07);
          lidScale = 0.16 + p * 0.88;
        } else {
          this.blinkTimer = 2.5 + this.rng() * 3.5;
        }
      }
      for (const lid of this.eyelids) lid.scale.y = lidScale;
    }

    // 7. Trasformazione radice
    this.group.position.set(this.x, this.baseGroundY, this.z);
    this.group.rotation.y = this.heading;
  }
}