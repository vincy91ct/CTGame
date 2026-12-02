import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from '../config';
import { clamp, damp, lerp } from '../utils';
import { resolveCircleAgainstCollider, type OrientedAABB } from '../world/orientedFrame';
import { getColliderGrid } from '../world/colliderGrid';

export interface PlayerCollisionInfo {
  colliders: OrientedAABB[];
  circles: Array<{ x: number; z: number; r: number }>;
  bounds: { xMin: number; xMax: number; zMin: number; zMax: number };
  onRoad: (x: number, z: number) => boolean;
}

// ============================================================================
// HELPERS
// ============================================================================

type V3 = [number, number, number];

/** PRNG deterministico: le texture sono identiche a ogni avvio */
function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rbox = (w: number, h: number, d: number, seg = 2, r = 0.02) =>
  new RoundedBoxGeometry(w, h, d, seg, r);

/** Crea una mesh, la aggancia al parent e ne configura posizione/rotazione/scala/ombre */
function mesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: V3 = [0, 0, 0],
  rot?: V3,
  scale?: V3,
  shadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) m.scale.set(scale[0], scale[1], scale[2]);
  m.userData.noShadow = !shadow;
  parent.add(m);
  return m;
}

// ============================================================================
// PROCEDURAL CHARACTER TEXTURES (CACHED)
// ============================================================================

const playerTexCache = new Map<string, THREE.CanvasTexture>();

function getPlayerTex(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true
): THREE.CanvasTexture {
  const cached = playerTexCache.get(key);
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

  playerTexCache.set(key, tex);
  return tex;
}

/** Giacca urbana: twill diagonale, fibre, leggera usura in basso */
function getJacketFabricTex(): THREE.CanvasTexture {
  return getPlayerTex('player_jacket_v2', 256, 256, (ctx, w, h) => {
    const rnd = makeRng(11);
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#3a72cf');
    base.addColorStop(1, '#234f9e');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    for (let i = -h; i < w + h; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(8,18,40,0.14)';
    for (let i = -h; i < w + h; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i + 2, h);
      ctx.lineTo(i + 2 + h, 0);
      ctx.stroke();
    }

    // fibre sparse
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,20,0.07)';
      ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1);
    }

    // usura leggera in basso
    const wear = ctx.createLinearGradient(0, h * 0.6, 0, h);
    wear.addColorStop(0, 'rgba(0,0,0,0)');
    wear.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = wear;
    ctx.fillRect(0, h * 0.6, w, h * 0.4);
  });
}

/** Bump twill (diagonale) per la giacca */
function getTwillBumpTex(): THREE.CanvasTexture {
  const tex = getPlayerTex(
    'player_twill_bump',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#b4b4b4';
      ctx.lineWidth = 2;
      for (let i = -h; i < w + h; i += 4) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + h, h);
        ctx.stroke();
      }
    },
    false
  );
  tex.repeat.set(5, 5);
  return tex;
}

/** Bump generica per tessuti a maglia (maglietta, zaino) */
function getFabricBumpTex(): THREE.CanvasTexture {
  const tex = getPlayerTex(
    'player_fabric_bump_v2',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) {
        for (let x = 0; x < w; x += 4) {
          ctx.fillStyle = (x + y) % 8 === 0 ? '#a4a4a4' : '#666666';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    },
    false
  );
  tex.repeat.set(8, 8);
  return tex;
}

/** Maglietta di cotone con trama fine */
function getShirtTex(): THREE.CanvasTexture {
  return getPlayerTex('player_shirt', 128, 128, (ctx, w, h) => {
    const rnd = makeRng(23);
    ctx.fillStyle = '#e9ecf2';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? 'rgba(120,130,150,0.07)' : 'rgba(255,255,255,0.35)';
      ctx.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = 'rgba(100,110,130,0.05)';
      ctx.fillRect(rnd() * w, rnd() * h, 1, 2);
    }
  });
}

/** Denim: trama, sbiadimenti, cucitura laterale */
function getDenimTex(): THREE.CanvasTexture {
  return getPlayerTex('player_denim_v2', 256, 256, (ctx, w, h) => {
    const rnd = makeRng(37);
    ctx.fillStyle = '#2f4468';
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(200,220,245,0.08)' : 'rgba(12,18,28,0.14)';
      ctx.fillRect(0, y, w, 1.5);
    }
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = 'rgba(180,205,235,0.05)';
      ctx.fillRect(x, 0, 1, h);
    }

    // sbiadimenti (ginocchia / cosce)
    for (let i = 0; i < 9; i++) {
      const cx = rnd() * w;
      const cy = rnd() * h;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 30 + rnd() * 30);
      g.addColorStop(0, 'rgba(170,200,235,0.16)');
      g.addColorStop(1, 'rgba(170,200,235,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    // cucitura laterale
    ctx.strokeStyle = 'rgba(218,176,104,0.55)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();
    ctx.setLineDash([]);
  });
}

function getDenimBumpTex(): THREE.CanvasTexture {
  const tex = getPlayerTex(
    'player_denim_bump',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) {
        ctx.fillStyle = '#9a9a9a';
        ctx.fillRect(0, y, w, 2);
      }
      for (let x = 0; x < w; x += 4) {
        ctx.fillStyle = '#707070';
        ctx.fillRect(x, 0, 2, h);
      }
    },
    false
  );
  tex.repeat.set(6, 6);
  return tex;
}

/** Pelle calda con pori, leggere variazioni e lentiggini */
function getSkinTex(): THREE.CanvasTexture {
  return getPlayerTex('player_skin_v2', 256, 256, (ctx, w, h) => {
    const rnd = makeRng(53);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#f1c59f');
    grad.addColorStop(0.55, '#e9b68a');
    grad.addColorStop(1, '#dba174');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // zone leggermente arrossate
    for (let i = 0; i < 5; i++) {
      const cx = rnd() * w;
      const cy = rnd() * h;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 40);
      g.addColorStop(0, 'rgba(210,120,100,0.09)');
      g.addColorStop(1, 'rgba(210,120,100,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,235,215,0.07)' : 'rgba(165,98,66,0.07)';
      ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
    // lentiggini
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = 'rgba(150,85,55,0.16)';
      ctx.beginPath();
      ctx.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** Barba corta: puntini scuri su fondo trasparente (overlay sulla mascella) */
function getStubbleTex(): THREE.CanvasTexture {
  return getPlayerTex('player_stubble', 128, 128, (ctx, w, h) => {
    const rnd = makeRng(71);
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = `rgba(32,22,18,${0.18 + rnd() * 0.3})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1.2, 1.2);
    }
  });
}

/** Capelli castano scuro con ciocche */
function getHairTex(): THREE.CanvasTexture {
  return getPlayerTex('player_hair', 256, 256, (ctx, w, h) => {
    const rnd = makeRng(91);
    ctx.fillStyle = '#2a1f19';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 380; i++) {
      const x = rnd() * w;
      const len = 30 + rnd() * 90;
      const y = rnd() * h;
      ctx.strokeStyle = rnd() < 0.5 ? 'rgba(78,58,44,0.5)' : 'rgba(12,8,6,0.5)';
      ctx.lineWidth = 1 + rnd() * 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rnd() - 0.5) * 6, y + len);
      ctx.stroke();
    }
  });
}

/** Cappellino rosso: pannelli cuciti + stemma ricamato (vulcano / Etna) sul pannello frontale */
function getCapTex(): THREE.CanvasTexture {
  return getPlayerTex('player_cap_v2', 512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h * 0.56);
    g.addColorStop(0, '#dc4a4a');
    g.addColorStop(1, '#bd3333');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // trama a maglia fine
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = 'rgba(0,0,0,0.04)';
      ctx.fillRect(0, y, w, 1);
    }

    // pannelli cuciti
    ctx.strokeStyle = 'rgba(60,10,10,0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    for (let i = 0; i < 6; i++) {
      const x = (i * w) / 6;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h * 0.58);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // stemma frontale: u = 0.25 -> x = w/4
    const cx = w * 0.25;
    const cy = h * 0.3;
    ctx.fillStyle = '#f6f1e6';
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7d1f1f';
    ctx.lineWidth = 2;
    ctx.stroke();
    // vulcano
    ctx.fillStyle = '#7d1f1f';
    ctx.beginPath();
    ctx.moveTo(cx - 17, cy + 13);
    ctx.lineTo(cx - 4, cy - 10);
    ctx.lineTo(cx + 4, cy - 10);
    ctx.lineTo(cx + 17, cy + 13);
    ctx.closePath();
    ctx.fill();
    // pennacchio
    ctx.fillStyle = '#f08a2e';
    ctx.beginPath();
    ctx.arc(cx, cy - 13, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // fascia interna scura in basso
    const shade = ctx.createLinearGradient(0, h * 0.46, 0, h * 0.58);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, h * 0.46, w, h * 0.12);
  });
}

/** Zigrinatura dell'impugnatura della pistola */
function getGripBumpTex(): THREE.CanvasTexture {
  const tex = getPlayerTex(
    'player_grip_bump',
    64,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#7a7a7a';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) {
        for (let x = 0; x < w; x += 4) {
          ctx.fillStyle = (x / 4 + y / 4) % 2 === 0 ? '#c0c0c0' : '#505050';
          ctx.fillRect(x, y, 4, 4);
        }
      }
    },
    false
  );
  tex.repeat.set(3, 3);
  return tex;
}

// ============================================================================
// MATERIALS
// ============================================================================

interface PlayerMaterials {
  jacket: THREE.MeshStandardMaterial;
  jacketDouble: THREE.MeshStandardMaterial;
  rib: THREE.MeshStandardMaterial;
  shirt: THREE.MeshStandardMaterial;
  denim: THREE.MeshStandardMaterial;
  denimCuff: THREE.MeshStandardMaterial;
  denimPocket: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  lip: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  shoeUpper: THREE.MeshStandardMaterial;
  shoeSole: THREE.MeshStandardMaterial;
  shoeTread: THREE.MeshStandardMaterial;
  cap: THREE.MeshStandardMaterial;
  brim: THREE.MeshStandardMaterial;
  pack: THREE.MeshStandardMaterial;
  packAccent: THREE.MeshStandardMaterial;
  strap: THREE.MeshStandardMaterial;
  redBand: THREE.MeshStandardMaterial;
  stubble: THREE.MeshStandardMaterial;
  sclera: THREE.MeshStandardMaterial;
  irisOuter: THREE.MeshStandardMaterial;
  iris: THREE.MeshStandardMaterial;
  pupil: THREE.MeshStandardMaterial;
  glint: THREE.MeshBasicMaterial;
  cornea: THREE.MeshPhysicalMaterial;
  watchFace: THREE.MeshStandardMaterial;
  dark: THREE.MeshStandardMaterial;
}

// ============================================================================
// PLAYER CLASS
// ============================================================================

export class Player {
  group: THREE.Group;
  x = 0;
  z = 0;
  heading = 0;       // facing direction (sin/cos)
  speed = 0;
  vX = 0;
  vZ = 0;
  moving = false;
  sprinting = false;
  aimX = 0;
  aimZ = 0;
  time = 0;

  private bodyMat!: THREE.MeshStandardMaterial;
  private headMesh!: THREE.Mesh;
  private bodyRoot!: THREE.Group;
  private blobShadow!: THREE.Mesh;

  /** weapon root (third-person / top-down) — switches between Assault Rifle & Magnum */
  private gunGroup = new THREE.Group();
  private pistolSubGroup = new THREE.Group();
  private rifleSubGroup = new THREE.Group();
  private gunSlide: THREE.Mesh | null = null;
  private gunMuzzle = new THREE.Object3D();
  private gunAttachedToBody = true;
  private activeWeaponId: 'assault_rifle' | 'magnum' = 'assault_rifle';
  /** When true, React Three Fiber renders the first-person weapon viewmodel */
  useExternalFpViewmodel = false;

  /** first-person articulated two-handed viewmodel rig (parented to camera in 1st-person) */
  private fpRig = new THREE.Group();
  private fpWeaponMount = new THREE.Group();
  private fpHandsGroup = new THREE.Group();
  private fpAdsBlend = 0;
  private fpSwayX = 0;
  private fpSwayY = 0;
  private fpWalkBobT = 0;
  private fpRecoilKick = 0;
  private fpSprintBlend = 0;
  private fpReloadBlend = 0;

  /** body parts — hidden in first-person so the player renders as the camera */
  private bodyMeshes: THREE.Object3D[] = [];

  /** articulated human rig pivots */
  private pelvisPivot = new THREE.Group();
  private torsoPivot = new THREE.Group();
  private headPivot = new THREE.Group();
  private backpackPivot = new THREE.Group();
  private leftShoulder = new THREE.Group();
  private leftElbow = new THREE.Group();
  private rightShoulder = new THREE.Group();
  private rightElbow = new THREE.Group();
  private rightHand = new THREE.Group();
  private leftHip = new THREE.Group();
  private leftKnee = new THREE.Group();
  private leftAnkle = new THREE.Group();
  private rightHip = new THREE.Group();
  private rightKnee = new THREE.Group();
  private rightAnkle = new THREE.Group();
  private eyelids: THREE.Mesh[] = [];

  /** animation state */
  private walkPhase = 0;
  private aimBlend = 0;
  private blinkTimer = 3.2;

  /** when set, movement runs relative to the camera yaw (shooter modes) */
  private cameraRelativeYaw: number | null = null;
  /** when set, the facing heading follows this direction (shooter modes) */
  private headingOverride: number | null = null;
  private aimPitch = 0;
  groundY = 0;
  /** Vertical jump height above groundY (>= 0) */
  jumpY = 0;
  /** Smooth 0..1 crouch alpha */
  crouchAlpha = 0;
  /** True while player is airborne */
  airborne = false;
  private _pos3 = new THREE.Vector3();

  constructor() {
    this.group = new THREE.Group();
    const m = this.createMaterials();
    this.bodyMat = m.jacket;

    this.buildBlobShadow();

    // ---- ROOT RIG (pelvis at y = 1.04) ----
    this.bodyRoot = new THREE.Group();
    this.group.add(this.bodyRoot);
    this.bodyMeshes.push(this.bodyRoot);

    this.pelvisPivot.position.set(0, 1.04, 0);
    this.bodyRoot.add(this.pelvisPivot);

    this.buildLowerBody(m);
    this.buildTorso(m);
    this.buildHead(m);
    this.buildArms(m);
    this.buildBackpack(m);

    // Ombre sulle parti principali (micro-dettagli esclusi tramite userData.noShadow)
    this.bodyRoot.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const on = !o.userData.noShadow;
        o.castShadow = on;
        o.receiveShadow = on;
      }
    });

    // ---- pistol & articulated first-person viewmodel hands ----
    this.buildGun();
    this.buildFirstPersonHands(m.skin, m.leather, m.metal);
    this.attachGunToBody();

    this.group.position.set(0, 0, 0);
    this.group.scale.setScalar(0.72);
  }

  // --------------------------------------------------------------------------
  // MATERIALS
  // --------------------------------------------------------------------------
  private createMaterials(): PlayerMaterials {
    const fabricBump = getFabricBumpTex();
    const twill = getTwillBumpTex();
    const denimBump = getDenimBumpTex();

    const jacket = new THREE.MeshStandardMaterial({
      map: getJacketFabricTex(),
      bumpMap: twill,
      bumpScale: 0.03,
      roughness: 0.7,
    });
    const jacketDouble = jacket.clone();
    jacketDouble.side = THREE.DoubleSide;

    const skin = new THREE.MeshStandardMaterial({
      map: getSkinTex(),
      roughness: 0.5,
      // leggero bagliore caldo: simula lo scattering sottocutaneo
      emissive: 0x3a1208,
      emissiveIntensity: 0.1,
    });

    const stubble = new THREE.MeshStandardMaterial({
      map: getStubbleTex(),
      transparent: true,
      roughness: 1,
      depthWrite: false,
    });

    const cornea = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.02,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });

    return {
      jacket,
      jacketDouble,
      rib: new THREE.MeshStandardMaterial({ color: 0x1d4285, bumpMap: fabricBump, bumpScale: 0.03, roughness: 0.85 }),
      shirt: new THREE.MeshStandardMaterial({
        map: getShirtTex(),
        bumpMap: fabricBump,
        bumpScale: 0.015,
        roughness: 0.8,
      }),
      denim: new THREE.MeshStandardMaterial({
        map: getDenimTex(),
        bumpMap: denimBump,
        bumpScale: 0.03,
        roughness: 0.82,
      }),
      denimCuff: new THREE.MeshStandardMaterial({ color: 0x4d6b94, bumpMap: denimBump, bumpScale: 0.03, roughness: 0.85 }),
      denimPocket: new THREE.MeshStandardMaterial({ color: 0x3a5a86, bumpMap: denimBump, bumpScale: 0.03, roughness: 0.85 }),
      skin,
      lip: new THREE.MeshStandardMaterial({ color: 0xb86f62, roughness: 0.45 }),
      hair: new THREE.MeshStandardMaterial({
        map: getHairTex(),
        color: 0xffffff,
        roughness: 0.78,
      }),
      leather: new THREE.MeshStandardMaterial({ color: 0x231d1a, roughness: 0.48, metalness: 0.12 }),
      metal: new THREE.MeshStandardMaterial({ color: 0xd0d6de, roughness: 0.25, metalness: 0.85 }),
      shoeUpper: new THREE.MeshStandardMaterial({ color: 0x2a2f3a, bumpMap: fabricBump, bumpScale: 0.02, roughness: 0.65 }),
      shoeSole: new THREE.MeshStandardMaterial({ color: 0xeae8e1, roughness: 0.72 }),
      shoeTread: new THREE.MeshStandardMaterial({ color: 0x2c2c30, roughness: 0.95 }),
      cap: new THREE.MeshStandardMaterial({ map: getCapTex(), bumpMap: fabricBump, bumpScale: 0.012, roughness: 0.62 }),
      brim: new THREE.MeshStandardMaterial({ color: 0x1f2835, roughness: 0.6, side: THREE.DoubleSide }),
      pack: new THREE.MeshStandardMaterial({ color: 0x303743, bumpMap: fabricBump, bumpScale: 0.02, roughness: 0.78 }),
      packAccent: new THREE.MeshStandardMaterial({ color: 0xd9822b, bumpMap: fabricBump, bumpScale: 0.02, roughness: 0.72 }),
      strap: new THREE.MeshStandardMaterial({ color: 0x1f242d, roughness: 0.85 }),
      redBand: new THREE.MeshStandardMaterial({ color: 0xcf3e3e, roughness: 0.8 }),
      stubble,
      sclera: new THREE.MeshStandardMaterial({ color: 0xf4f1ee, roughness: 0.2 }),
      irisOuter: new THREE.MeshStandardMaterial({ color: 0x24160e, roughness: 0.3 }),
      iris: new THREE.MeshStandardMaterial({ color: 0x6b4528, roughness: 0.25 }),
      pupil: new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.15 }),
      glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      cornea,
      watchFace: new THREE.MeshStandardMaterial({
        color: 0x1b2a36,
        emissive: 0x66e0ff,
        emissiveIntensity: 0.55,
        roughness: 0.3,
      }),
      dark: new THREE.MeshStandardMaterial({ color: 0x6b3a30, roughness: 0.8 }),
    };
  }

  // --------------------------------------------------------------------------
  // CONTACT SHADOW (morbida ombra a terra, indipendente dalla shadow map)
  // --------------------------------------------------------------------------
  private buildBlobShadow() {
    const tex = getPlayerTex(
      'player_blob_shadow',
      128,
      128,
      (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        g.addColorStop(0, 'rgba(0,0,0,0.5)');
        g.addColorStop(0.5, 'rgba(0,0,0,0.24)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      },
      false
    );
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.blobShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), mat);
    this.blobShadow.rotation.x = -Math.PI / 2;
    this.blobShadow.position.y = 0.02;
    this.blobShadow.renderOrder = 1;
    this.group.add(this.blobShadow);
  }

  // --------------------------------------------------------------------------
  // BACINO + GAMBE
  // --------------------------------------------------------------------------
  private buildLowerBody(m: PlayerMaterials) {
    const pel = this.pelvisPivot;

    // Bacino / fianchi
    mesh(pel, rbox(0.54, 0.22, 0.34, 3, 0.09), m.denim, [0, -0.02, 0]);

    // Tasche posteriori dei jeans
    for (const sx of [-1, 1]) {
      mesh(pel, rbox(0.15, 0.15, 0.03, 1, 0.012), m.denimPocket, [sx * 0.13, -0.035, -0.172], undefined, undefined, false);
    }

    // Cintura + fibbia metallica
    mesh(pel, rbox(0.57, 0.075, 0.37, 2, 0.03), m.leather, [0, 0.08, 0]);
    mesh(pel, rbox(0.11, 0.085, 0.04, 1, 0.015), m.metal, [0, 0.08, 0.185], undefined, undefined, false);
    mesh(pel, rbox(0.06, 0.045, 0.045, 1, 0.012), m.leather, [0, 0.08, 0.19], undefined, undefined, false);

    // Passanti della cintura
    const loops: Array<[number, number, number]> = [
      [0.14, 0.19, 0], [-0.14, 0.19, 0], [0.23, 0.185, 0], [-0.23, 0.185, 0],
      [0.14, -0.19, 0], [-0.14, -0.19, 0], [0.23, -0.185, 0], [-0.23, -0.185, 0],
      [0.289, 0, Math.PI / 2], [-0.289, 0, Math.PI / 2],
    ];
    for (const [lx, lz, ry] of loops) {
      mesh(pel, rbox(0.03, 0.095, 0.018, 1, 0.008), m.leather, [lx, 0.08, lz], [0, ry, 0], undefined, false);
    }

    // Moschettone con chiavi sul fianco sinistro
    const keyRing = mesh(pel, new THREE.TorusGeometry(0.026, 0.005, 6, 14), m.metal, [0.295, 0.0, 0.07], [0, Math.PI / 2, 0], undefined, false);
    keyRing.userData.noShadow = true;
    mesh(pel, rbox(0.012, 0.075, 0.03, 1, 0.005), m.metal, [0.298, -0.06, 0.06], [0.12, 0, 0], undefined, false);
    mesh(pel, rbox(0.012, 0.06, 0.028, 1, 0.005), m.jacket, [0.298, -0.05, 0.085], [-0.18, 0, 0], undefined, false);

    // ---- GAMBE ARTICOLATE (sinistra = +X, destra = -X) ----
    const buildLeg = (hip: THREE.Group, knee: THREE.Group, ankle: THREE.Group, side: 1 | -1) => {
      hip.position.set(side * 0.155, -0.06, 0);
      pel.add(hip);

      // Coscia
      mesh(hip, new THREE.CapsuleGeometry(0.115, 0.32, 6, 14), m.denim, [0, -0.22, 0]);

      // Ginocchio
      knee.position.set(0, -0.46, 0);
      hip.add(knee);
      mesh(knee, new THREE.SphereGeometry(0.102, 12, 10), m.denim);

      // Polpaccio + risvolto del jeans + calzino
      mesh(knee, new THREE.CylinderGeometry(0.098, 0.078, 0.38, 14), m.denim, [0, -0.21, 0]);
      mesh(knee, new THREE.CylinderGeometry(0.087, 0.087, 0.045, 14), m.denimCuff, [0, -0.385, 0], undefined, undefined, false);
      mesh(knee, new THREE.CylinderGeometry(0.058, 0.058, 0.055, 10), m.shirt, [0, -0.427, 0], undefined, undefined, false);

      // Caviglia (pivot dedicato: il piede resta piatto durante il passo)
      ankle.position.set(0, -0.44, 0);
      knee.add(ankle);

      const shoe = new THREE.Group();
      shoe.position.set(0, 0, 0.045);
      ankle.add(shoe);

      // Suola con battistrada e intersuola
      mesh(shoe, rbox(0.15, 0.012, 0.3, 1, 0.005), m.shoeTread, [0, -0.066, 0], undefined, undefined, false);
      mesh(shoe, rbox(0.155, 0.048, 0.31, 2, 0.02), m.shoeSole, [0, -0.035, 0]);
      // Tomaia, punta, linguetta, lacci, tallone
      mesh(shoe, rbox(0.142, 0.09, 0.27, 2, 0.035), m.shoeUpper, [0, 0.022, -0.01]);
      mesh(shoe, rbox(0.132, 0.055, 0.09, 2, 0.025), m.shoeSole, [0, 0.005, 0.115]);
      mesh(shoe, rbox(0.07, 0.07, 0.04, 1, 0.015), m.shoeUpper, [0, 0.082, 0.045], [-0.5, 0, 0], undefined, false);
      for (let i = 0; i < 3; i++) {
        mesh(shoe, rbox(0.09, 0.01, 0.014, 1, 0.004), m.shoeSole, [0, 0.07 - i * 0.004, 0.015 + i * 0.03], [-0.25, 0, 0], undefined, false);
      }
      mesh(shoe, rbox(0.05, 0.05, 0.03, 1, 0.012), m.shoeUpper, [0, 0.06, -0.13], undefined, undefined, false);
    };

    buildLeg(this.leftHip, this.leftKnee, this.leftAnkle, 1);
    buildLeg(this.rightHip, this.rightKnee, this.rightAnkle, -1);
  }

  // --------------------------------------------------------------------------
  // BUSTO: maglietta, giacca con cappuccio, cerniera, tasche
  // --------------------------------------------------------------------------
  private buildTorso(m: PlayerMaterials) {
    const t = this.torsoPivot;
    t.position.set(0, 0.11, 0);
    this.pelvisPivot.add(t);

    // Maglietta interna visibile al centro
    mesh(t, rbox(0.54, 0.56, 0.33, 3, 0.1), m.shirt, [0, 0.28, 0.01]);

    // Giacca aperta: dorso + due pannelli frontali
    mesh(t, rbox(0.6, 0.58, 0.24, 3, 0.1), m.jacket, [0, 0.28, -0.06]);
    // Coste elastiche sull'orlo (dietro + ai lati)
    mesh(t, rbox(0.6, 0.06, 0.25, 2, 0.02), m.rib, [0, 0.0, -0.06], undefined, undefined, false);

    for (const side of [-1, 1]) {
      mesh(t, rbox(0.22, 0.58, 0.22, 3, 0.07), m.jacket, [side * 0.2, 0.28, 0.07]);
      mesh(t, rbox(0.23, 0.06, 0.23, 2, 0.02), m.rib, [side * 0.2, 0.0, 0.07], undefined, undefined, false);

      // Cerniera: binario metallico lungo il bordo interno
      mesh(t, rbox(0.012, 0.54, 0.02, 1, 0.005), m.metal, [side * 0.093, 0.285, 0.178], undefined, undefined, false);

      // Tasca laterale con patta + tiretto cerniera
      mesh(t, rbox(0.14, 0.12, 0.04, 1, 0.015), m.jacket, [side * 0.21, 0.13, 0.175], undefined, undefined, false);
      mesh(t, rbox(0.15, 0.028, 0.048, 1, 0.01), m.rib, [side * 0.21, 0.185, 0.178], undefined, undefined, false);
      mesh(t, rbox(0.012, 0.03, 0.01, 1, 0.004), m.metal, [side * 0.21, 0.165, 0.2], undefined, undefined, false);
    }

    // Colletto della giacca (doppia faccia: visibile anche dall'interno)
    mesh(t, new THREE.CylinderGeometry(0.17, 0.2, 0.11, 18, 1, true), m.jacketDouble, [0, 0.58, -0.01]);

    // Cappuccio ripiegato dietro il collo
    mesh(t, new THREE.SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), m.jacketDouble,
      [0, 0.53, -0.16], [0.35, 0, 0], [1.05, 0.8, 0.7]);

    // Cordini del cappuccio con puntali metallici
    for (const side of [-1, 1]) {
      mesh(t, new THREE.CapsuleGeometry(0.0085, 0.12, 4, 6), m.shirt, [side * 0.075, 0.5, 0.192], [0, 0, side * 0.04], undefined, false);
      mesh(t, new THREE.CylinderGeometry(0.0085, 0.0085, 0.022, 6), m.metal, [side * 0.077, 0.425, 0.192], undefined, undefined, false);
    }

    // ---- COLLO ----
    mesh(t, new THREE.CylinderGeometry(0.105, 0.12, 0.16, 14), m.skin, [0, 0.64, 0.01]);
    // girocollo della maglietta
    mesh(t, new THREE.TorusGeometry(0.113, 0.022, 8, 18), m.shirt, [0, 0.585, 0.01], [Math.PI / 2, 0, 0], undefined, false);
  }

  // --------------------------------------------------------------------------
  // TESTA
  // --------------------------------------------------------------------------
  private buildHead(m: PlayerMaterials) {
    const hp = this.headPivot;
    hp.position.set(0, 0.72, 0.02);
    this.torsoPivot.add(hp);

    // Cranio leggermente ovale + mascella
    this.headMesh = mesh(hp, new THREE.SphereGeometry(0.25, 28, 22), m.skin, [0, 0.2, 0], undefined, [0.94, 1.08, 1.0]);
    mesh(hp, rbox(0.26, 0.15, 0.24, 3, 0.07), m.skin, [0, 0.07, 0.05]);
    // Barba corta (overlay trasparente sulla mascella)
    mesh(hp, rbox(0.268, 0.156, 0.248, 3, 0.072), m.stubble, [0, 0.07, 0.05], undefined, undefined, false);

    // Zigomi e mento
    for (const side of [-1, 1]) {
      mesh(hp, new THREE.SphereGeometry(0.05, 10, 8), m.skin, [side * 0.1, 0.13, 0.19], undefined, [1, 0.7, 0.6], false);
    }
    mesh(hp, new THREE.SphereGeometry(0.045, 10, 8), m.skin, [0, 0.015, 0.2], undefined, [1.15, 0.8, 0.9], false);

    // Orecchie (+ orecchino sul sinistro)
    for (const side of [-1, 1]) {
      mesh(hp, new THREE.SphereGeometry(0.055, 12, 10), m.skin, [side * 0.235, 0.19, -0.01], undefined, [0.45, 1.05, 0.75], false);
      mesh(hp, new THREE.SphereGeometry(0.03, 8, 8), m.dark, [side * 0.232, 0.19, 0.0], undefined, [0.4, 0.8, 0.6], false);
    }
    mesh(hp, new THREE.SphereGeometry(0.011, 8, 8), m.metal, [0.241, 0.145, -0.005], undefined, undefined, false);

    // Naso: dorso + punta + narici
    mesh(hp, rbox(0.052, 0.095, 0.075, 2, 0.024), m.skin, [0, 0.175, 0.245], [-0.18, 0, 0], undefined, false);
    mesh(hp, new THREE.SphereGeometry(0.03, 10, 8), m.skin, [0, 0.147, 0.27], undefined, undefined, false);
    for (const side of [-1, 1]) {
      mesh(hp, new THREE.SphereGeometry(0.009, 6, 6), m.dark, [side * 0.017, 0.14, 0.268], undefined, [1, 0.7, 0.8], false);
    }

    // Occhi: sclera + iride a due strati + pupilla + riflessi + cornea lucida + palpebra + ciglia + sopracciglio
    for (const side of [-1, 1]) {
      const ex = side * 0.09;
      const ey = 0.22;
      const ez = 0.215;

      mesh(hp, new THREE.SphereGeometry(0.036, 14, 12), m.sclera, [ex, ey, ez], undefined, [1.15, 0.85, 0.55], false);
      mesh(hp, new THREE.SphereGeometry(0.0235, 12, 12), m.irisOuter, [ex, ey, ez + 0.014], undefined, [1, 1, 0.45], false);
      mesh(hp, new THREE.SphereGeometry(0.019, 12, 12), m.iris, [ex, ey, ez + 0.017], undefined, [1, 1, 0.45], false);
      mesh(hp, new THREE.SphereGeometry(0.011, 10, 10), m.pupil, [ex, ey, ez + 0.022], undefined, [1, 1, 0.4], false);
      mesh(hp, new THREE.SphereGeometry(0.0045, 6, 6), m.glint, [ex + 0.008, ey + 0.008, ez + 0.025], undefined, undefined, false);
      mesh(hp, new THREE.SphereGeometry(0.0025, 6, 6), m.glint, [ex - 0.006, ey - 0.006, ez + 0.024], undefined, undefined, false);
      mesh(hp, new THREE.SphereGeometry(0.038, 14, 12), m.cornea, [ex, ey, ez + 0.002], undefined, [1.15, 0.85, 0.6], false);

      // Palpebra (usata per il battito di ciglia)
      const lid = mesh(hp, rbox(0.085, 0.065, 0.03, 1, 0.01), m.skin, [ex, ey + 0.018, ez + 0.014], undefined, undefined, false);
      lid.scale.y = 0.15;
      this.eyelids.push(lid);

      // Ciglia (fisse sopra l'occhio)
      mesh(hp, rbox(0.088, 0.008, 0.02, 1, 0.003), m.hair, [ex, ey + 0.036, ez + 0.026], [0.25, 0, 0], undefined, false);

      // Sopracciglio
      mesh(hp, rbox(0.095, 0.026, 0.03, 1, 0.011), m.hair, [ex, ey + 0.058, ez + 0.012], [0, 0, -side * 0.1], undefined, false);
    }

    // Bocca: labbro superiore + inferiore + fessura
    mesh(hp, rbox(0.1, 0.006, 0.02, 1, 0.002), m.dark, [0, 0.091, 0.231], undefined, undefined, false);
    mesh(hp, rbox(0.105, 0.015, 0.026, 1, 0.006), m.lip, [0, 0.099, 0.229], undefined, undefined, false);
    mesh(hp, rbox(0.088, 0.017, 0.026, 1, 0.007), m.lip, [0, 0.082, 0.228], undefined, undefined, false);

    // Capelli: calotta posteriore, basette, ciuffi sulla nuca
    mesh(hp, new THREE.SphereGeometry(0.258, 18, 14, 0, Math.PI * 2, 0.25, 1.8), m.hair, [0, 0.22, -0.025], undefined, [0.96, 1.02, 1.02]);
    for (const side of [-1, 1]) {
      mesh(hp, rbox(0.045, 0.11, 0.075, 1, 0.015), m.hair, [side * 0.222, 0.22, 0.055], undefined, undefined, false);
    }
    for (let i = -2; i <= 2; i++) {
      mesh(hp, new THREE.CapsuleGeometry(0.028, 0.05, 4, 6), m.hair, [i * 0.055, 0.075 - Math.abs(i) * 0.01, -0.212], [0.3, 0, i * 0.12], undefined, false);
    }

    // Cappellino da baseball rosso con stemma
    const capDome = mesh(hp, new THREE.SphereGeometry(0.268, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), m.cap,
      [0, 0.255, -0.005], [-0.08, 0, 0], [0.98, 0.92, 1.04]);
    capDome.userData.noShadow = false;
    mesh(hp, new THREE.SphereGeometry(0.028, 10, 10), m.brim, [0, 0.5, -0.02], undefined, undefined, false);

    // Visiera curvata (semidisco piegato ai lati)
    const brimGeo = new THREE.CircleGeometry(1, 32, 0, Math.PI);
    const pos = brimGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const bx = pos.getX(i);
      const by = pos.getY(i);
      pos.setXYZ(i, bx * 0.2, -0.05 * bx * bx - 0.02 * by * by, by * 0.3);
    }
    brimGeo.computeVertexNormals();
    mesh(hp, brimGeo, m.brim, [0, 0.285, 0.14], [0.1, 0, 0]);

    // Fascetta regolabile dietro il cappello
    mesh(hp, rbox(0.13, 0.032, 0.025, 1, 0.01), m.brim, [0, 0.228, -0.271], [-0.05, 0, 0], undefined, false);
    mesh(hp, rbox(0.045, 0.028, 0.012, 1, 0.004), m.metal, [0, 0.228, -0.285], undefined, undefined, false);
  }

  // --------------------------------------------------------------------------
  // BRACCIA (sinistra = +X, destra = -X)
  // --------------------------------------------------------------------------
  private buildArms(m: PlayerMaterials) {
    const buildArm = (
      shoulderPivot: THREE.Group,
      elbowPivot: THREE.Group,
      side: 1 | -1,
      handPivot?: THREE.Group
    ) => {
      shoulderPivot.position.set(side * 0.365, 0.51, 0);
      this.torsoPivot.add(shoulderPivot);

      // Spalla (deltoide) + braccio superiore (manica)
      mesh(shoulderPivot, new THREE.SphereGeometry(0.115, 16, 12), m.jacket);
      mesh(shoulderPivot, new THREE.CapsuleGeometry(0.09, 0.22, 6, 14), m.jacket, [0, -0.17, 0]);

      // Gomito + manica dell'avambraccio con polsino a costine
      elbowPivot.position.set(0, -0.32, 0);
      shoulderPivot.add(elbowPivot);
      mesh(elbowPivot, new THREE.SphereGeometry(0.082, 12, 10), m.jacket);
      mesh(elbowPivot, new THREE.CylinderGeometry(0.082, 0.074, 0.14, 14), m.jacket, [0, -0.07, 0]);
      mesh(elbowPivot, new THREE.CylinderGeometry(0.078, 0.078, 0.04, 14), m.rib, [0, -0.145, 0], undefined, undefined, false);

      // Avambraccio scoperto
      mesh(elbowPivot, new THREE.CapsuleGeometry(0.062, 0.14, 6, 10), m.skin, [0, -0.2, 0]);

      if (side === 1) {
        // Orologio sul polso sinistro: cinturino, cassa, quadrante luminoso
        mesh(elbowPivot, new THREE.CylinderGeometry(0.068, 0.068, 0.036, 14), m.leather, [0, -0.26, 0], undefined, undefined, false);
        mesh(elbowPivot, new THREE.CylinderGeometry(0.04, 0.04, 0.022, 14), m.metal, [0.064, -0.26, 0.01], [0, 0, Math.PI / 2], undefined, false);
        mesh(elbowPivot, new THREE.CylinderGeometry(0.031, 0.031, 0.004, 14), m.watchFace, [0.0765, -0.26, 0.01], [0, 0, Math.PI / 2], undefined, false);
      } else {
        // Braccialetto di stoffa rosso sul polso destro
        mesh(elbowPivot, new THREE.CylinderGeometry(0.066, 0.066, 0.03, 14), m.redBand, [0, -0.255, 0], undefined, undefined, false);
      }

      // Mano scolpita: palmo + quattro dita articolate + pollice
      const hand = handPivot ?? new THREE.Group();
      hand.position.set(0, -0.32, 0);
      elbowPivot.add(hand);

      mesh(hand, rbox(0.072, 0.11, 0.095, 2, 0.024), m.skin, [0, -0.03, 0], undefined, undefined, false);
      for (let i = 0; i < 4; i++) {
        const fx = (i - 1.5) * 0.0185;
        const len = i === 3 ? 0.026 : 0.032;
        mesh(hand, new THREE.CapsuleGeometry(0.0105, len, 3, 6), m.skin, [fx, -0.108, 0.01], [0.25, 0, 0], undefined, false);
        mesh(hand, new THREE.CapsuleGeometry(0.0098, len - 0.004, 3, 6), m.skin, [fx, -0.13, 0.03], [1.2, 0, 0], undefined, false);
      }
      const thumb = mesh(hand, new THREE.CapsuleGeometry(0.018, 0.045, 4, 6), m.skin, [-side * 0.038, -0.015, 0.042], undefined, undefined, false);
      thumb.rotation.x = 0.55;
      thumb.rotation.z = side * 0.35;
    };

    buildArm(this.leftShoulder, this.leftElbow, 1);
    buildArm(this.rightShoulder, this.rightElbow, -1, this.rightHand);
  }

  // --------------------------------------------------------------------------
  // ZAINO con spallacci, pannello arancione, tasca frontale, borraccia
  // --------------------------------------------------------------------------
  private buildBackpack(m: PlayerMaterials) {
    const bp = this.backpackPivot;
    bp.position.set(0, 0.27, -0.268);
    this.torsoPivot.add(bp);

    mesh(bp, rbox(0.42, 0.5, 0.17, 3, 0.07), m.pack);
    mesh(bp, rbox(0.43, 0.14, 0.19, 2, 0.05), m.packAccent, [0, 0.19, 0.0]);
    mesh(bp, rbox(0.32, 0.24, 0.07, 2, 0.03), m.pack, [0, -0.07, -0.1]);
    mesh(bp, rbox(0.28, 0.01, 0.012, 1, 0.004), m.metal, [0, 0.03, -0.138], undefined, undefined, false);
    mesh(bp, rbox(0.3, 0.01, 0.012, 1, 0.004), m.metal, [0, 0.12, -0.103], undefined, undefined, false);

    // Tasca laterale con borraccia
    mesh(bp, new THREE.CylinderGeometry(0.048, 0.048, 0.2, 12), m.pack, [0.235, -0.12, 0], undefined, undefined, false);
    mesh(bp, new THREE.CylinderGeometry(0.036, 0.036, 0.1, 12), m.metal, [0.235, 0.02, 0], undefined, undefined, false);
    mesh(bp, new THREE.CylinderGeometry(0.03, 0.03, 0.025, 12), m.packAccent, [0.235, 0.085, 0], undefined, undefined, false);

    // Maniglia
    mesh(bp, new THREE.TorusGeometry(0.04, 0.008, 6, 12, Math.PI), m.strap, [0, 0.27, 0], undefined, undefined, false);

    // Spallacci: nastri che passano sopra la spalla e tornano sotto l'ascella
    const pts: Array<[number, number, number]> = [
      [0.17, 0.44, -0.17],
      [0.21, 0.575, -0.11],
      [0.24, 0.592, 0.0],
      [0.235, 0.54, 0.12],
      [0.23, 0.4, 0.19],
      [0.27, 0.25, 0.2],
      [0.305, 0.17, 0.12],
      [0.31, 0.12, -0.02],
      [0.24, 0.06, -0.15],
      [0.17, 0.03, -0.17],
    ];
    for (const s of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3(
        pts.map(([x, y, z]) => new THREE.Vector3(s * x, y, z)),
        false,
        'catmullrom',
        0.4
      );
      mesh(this.torsoPivot, new THREE.TubeGeometry(curve, 56, 0.02, 8, false), m.strap, [0, 0, 0], undefined, undefined, false);
    }
    // Cinghia pettorale con fibbia
    mesh(this.torsoPivot, rbox(0.46, 0.022, 0.012, 1, 0.005), m.strap, [0, 0.4, 0.2], undefined, undefined, false);
    mesh(this.torsoPivot, rbox(0.04, 0.03, 0.016, 1, 0.006), m.metal, [0, 0.4, 0.205], undefined, undefined, false);
  }

  // --------------------------------------------------------------------------
  // PISTOLA
  // --------------------------------------------------------------------------
  private buildGun() {
    const slideMat = new THREE.MeshStandardMaterial({ color: 0x2c323c, roughness: 0.28, metalness: 0.72 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.56, metalness: 0.28 });
    const gripPanelMat = new THREE.MeshStandardMaterial({
      color: 0x24262b,
      roughness: 0.85,
      metalness: 0.08,
      bumpMap: getGripBumpTex(),
      bumpScale: 0.6,
    });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x9aa2b0, roughness: 0.22, metalness: 0.88 });
    const serrMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.4, metalness: 0.6 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7fb,
      emissive: 0xdff1ff,
      emissiveIntensity: 0.9,
      roughness: 0.15,
    });

    this.gunGroup.add(this.pistolSubGroup);
    this.gunGroup.add(this.rifleSubGroup);

    // Impugnatura sagomata con guancette zigrinate (Magnum / Pistola)
    const grip = new THREE.Mesh(new RoundedBoxGeometry(0.135, 0.30, 0.19, 2, 0.03), frameMat);
    grip.position.set(0, -0.095, -0.05);
    grip.rotation.x = 0.28;
    this.pistolSubGroup.add(grip);

    const gripPanel = new THREE.Mesh(new RoundedBoxGeometry(0.148, 0.22, 0.145, 2, 0.022), gripPanelMat);
    gripPanel.position.set(0, -0.105, -0.055);
    gripPanel.rotation.x = 0.28;
    this.pistolSubGroup.add(gripPanel);

    // Base caricatore
    const magPlate = new THREE.Mesh(new RoundedBoxGeometry(0.125, 0.035, 0.17, 1, 0.01), slideMat);
    magPlate.position.set(0, -0.255, -0.095);
    magPlate.rotation.x = 0.28;
    this.pistolSubGroup.add(magPlate);

    // Fusto inferiore con guida picatinny (tacche)
    const lowerFrame = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.09, 0.65, 2, 0.02), frameMat);
    lowerFrame.position.set(0, 0.01, 0.295);
    this.pistolSubGroup.add(lowerFrame);
    for (let i = 0; i < 4; i++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.134, 0.012, 0.018), serrMat);
      slot.position.set(0, -0.03, 0.34 + i * 0.045);
      this.pistolSubGroup.add(slot);
    }

    // Torcia tattica sotto la canna
    const light = new THREE.Mesh(new RoundedBoxGeometry(0.07, 0.06, 0.11, 2, 0.015), frameMat);
    light.position.set(0, -0.058, 0.55);
    this.pistolSubGroup.add(light);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 12), lensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, -0.058, 0.607);
    this.pistolSubGroup.add(lens);

    // Carrello superiore metallico (animato in scarrellamento allo sparo)
    const slide = new THREE.Mesh(new RoundedBoxGeometry(0.146, 0.132, 0.72, 2, 0.025), slideMat);
    slide.position.set(0, 0.086, 0.34);
    this.pistolSubGroup.add(slide);
    this.gunSlide = slide;

    // Zigrinature posteriori del carrello
    for (let i = 0; i < 6; i++) {
      const serr = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.008), serrMat);
      serr.position.set(0, 0.0, -0.33 + i * 0.026);
      slide.add(serr);
    }

    // Finestra espulsione bossoli + cane posteriore
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.048, 0.16), barrelMat);
    port.position.set(-0.048, 0.046, -0.02);
    slide.add(port);

    const hammer = new THREE.Mesh(new RoundedBoxGeometry(0.042, 0.06, 0.06, 1, 0.015), barrelMat);
    hammer.position.set(0, 0.078, -0.035);
    hammer.rotation.x = -0.45;
    this.pistolSubGroup.add(hammer);

    // Canna interna sporgente
    const barrelTip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.11, 12), barrelMat);
    barrelTip.rotation.x = Math.PI / 2;
    barrelTip.position.set(0, 0.075, 0.725);
    this.pistolSubGroup.add(barrelTip);

    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.02, 10), serrMat);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0.075, 0.778);
    this.pistolSubGroup.add(bore);

    // Ponticello grilletto + grilletto ricurvo
    const guard = new THREE.Mesh(new RoundedBoxGeometry(0.052, 0.095, 0.185, 1, 0.015), frameMat);
    guard.position.set(0, -0.06, 0.16);
    this.pistolSubGroup.add(guard);

    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.07, 0.026), barrelMat);
    trigger.position.set(0, -0.048, 0.13);
    trigger.rotation.x = -0.35;
    this.pistolSubGroup.add(trigger);

    // Mirino luminoso anteriore e tacca di mira posteriore (due pilastri con punti bianchi)
    const sightMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      roughness: 0.3,
      emissive: 0xffaa22,
      emissiveIntensity: 0.85,
    });
    const rearDotMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7fb,
      emissive: 0xdbe9ff,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.048, 0.055), sightMat);
    frontSight.position.set(0, 0.088, 0.30);
    slide.add(frontSight);

    for (const sx of [-0.044, 0.044]) {
      const rearPost = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.044, 0.046), slideMat);
      rearPost.position.set(sx, 0.086, -0.29);
      slide.add(rearPost);

      const dot = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.01), rearDotMat);
      dot.position.set(sx, 0.092, -0.314);
      slide.add(dot);
    }

    // ---- Halo MA5-inspired Third-Person Assault Rifle ----
    const rifleBodyMat = new THREE.MeshStandardMaterial({ color: 0x222832, roughness: 0.42, metalness: 0.55 });
    const rifleCowlingMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.34, metalness: 0.65 });
    const rifleAmmoGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    const rBody = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.22, 1.05, 2, 0.03), rifleBodyMat);
    rBody.position.set(0, 0.05, 0.36);
    this.rifleSubGroup.add(rBody);

    const rCowling = new THREE.Mesh(new RoundedBoxGeometry(0.125, 0.14, 0.58, 2, 0.03), rifleCowlingMat);
    rCowling.position.set(0, 0.18, 0.46);
    rCowling.rotation.x = 0.08;
    this.rifleSubGroup.add(rCowling);

    const rCounter = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.048, 0.03), rifleAmmoGlowMat);
    rCounter.position.set(0, 0.20, 0.16);
    rCounter.rotation.x = -0.35;
    this.rifleSubGroup.add(rCounter);

    const rStock = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.21, 0.36, 2, 0.025), frameMat);
    rStock.position.set(0, 0.02, -0.24);
    this.rifleSubGroup.add(rStock);

    const rGrip = new THREE.Mesh(new RoundedBoxGeometry(0.095, 0.26, 0.12, 2, 0.02), gripPanelMat);
    rGrip.position.set(0, -0.11, 0.02);
    rGrip.rotation.x = 0.28;
    this.rifleSubGroup.add(rGrip);

    const rMag = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.25, 0.14, 1, 0.015), frameMat);
    rMag.position.set(0, -0.12, -0.14);
    this.rifleSubGroup.add(rMag);

    const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.38, 12), barrelMat);
    rBarrel.rotation.x = Math.PI / 2;
    rBarrel.position.set(0, 0.075, 0.98);
    this.rifleSubGroup.add(rBarrel);

    this.gunMuzzle.position.set(0, 0.075, 1.15);
    this.gunGroup.add(this.gunMuzzle);
    this.setActiveWeapon('assault_rifle');
  }

  /** Switch third-person / world weapon mesh between Assault Rifle and Magnum */
  setActiveWeapon(id: 'assault_rifle' | 'magnum') {
    this.activeWeaponId = id;
    const isRifle = id === 'assault_rifle';
    this.rifleSubGroup.visible = isRifle;
    this.pistolSubGroup.visible = !isRifle;
    this.gunMuzzle.position.set(0, 0.075, isRifle ? 1.16 : 0.78);
  }

  /**
   * Articulated first-person two-handed pistol grip (right shooting hand + left support hand,
   * forearms, wristwatch & blue jacket sleeves) locked into fpWeaponMount so the weapon never floats.
   * Inside fpWeaponMount: +Z = muzzle forward, +Y = up, -X = viewer's right, +X = viewer's left.
   */
  private buildFirstPersonHands(
    skinMat: THREE.MeshStandardMaterial,
    leatherMat: THREE.MeshStandardMaterial,
    metalMat: THREE.MeshStandardMaterial,
  ) {
    this.fpRig.add(this.fpWeaponMount);
    this.fpWeaponMount.scale.setScalar(0.36);
    this.fpWeaponMount.rotation.set(0, Math.PI, 0);
    this.fpWeaponMount.add(this.fpHandsGroup);

    const cuffMat = new THREE.MeshStandardMaterial({ color: 0x1f4991, roughness: 0.75 });
    const sleeveMat = this.bodyMat;

    // Helper to link any two 3D points cleanly with a tapered cylinder/capsule segment
    const addLimbSegment = (
      parent: THREE.Object3D,
      a: THREE.Vector3,
      b: THREE.Vector3,
      rA: number,
      rB: number,
      mat: THREE.Material,
    ) => {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rB, rA, len, 14), mat);
      seg.position.copy(a).add(b).multiplyScalar(0.5);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      parent.add(seg);
      return seg;
    };

    // ---- RIGHT HAND (shooting hand, viewer's right = -X) ----
    const rPalm = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.21, 0.21, 3, 0.042), skinMat);
    rPalm.position.set(-0.088, -0.095, -0.095);
    rPalm.rotation.set(0.26, -0.14, 0.08);
    this.fpHandsGroup.add(rPalm);

    // Right curled fingers wrapping front of grip (middle, ring, pinky)
    for (let i = 0; i < 3; i++) {
      const fy = -0.095 - i * 0.056;
      const fz = 0.042 - i * 0.015;
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), skinMat);
      knuckle.position.set(-0.072, fy, fz - 0.01);
      this.fpHandsGroup.add(knuckle);

      const finger = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.046, 0.052, 2, 0.02), skinMat);
      finger.position.set(0.0, fy, fz + 0.014);
      this.fpHandsGroup.add(finger);
    }

    // Right index finger extending along frame toward trigger
    const indexBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.11, 4, 8), skinMat);
    indexBase.position.set(-0.082, -0.042, 0.045);
    indexBase.rotation.set(Math.PI / 2 + 0.12, 0, 0.08);
    this.fpHandsGroup.add(indexBase);

    const indexTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.065, 4, 8), skinMat);
    indexTip.position.set(-0.044, -0.052, 0.128);
    indexTip.rotation.set(Math.PI / 2, 0, -0.75);
    this.fpHandsGroup.add(indexTip);

    // Right thumb wrapping behind & onto left side of grip
    const rThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.11, 4, 8), skinMat);
    rThumb.position.set(0.068, -0.008, -0.032);
    rThumb.rotation.set(Math.PI / 2 - 0.25, 0, 0.35);
    this.fpHandsGroup.add(rThumb);

    // Right wrist -> tanned forearm -> rolled cuff -> blue jacket sleeve
    const rWrist = new THREE.Vector3(-0.105, -0.145, -0.22);
    const rForeEnd = new THREE.Vector3(-0.275, -0.27, -0.62);
    const rShoulder = new THREE.Vector3(-0.68, -0.66, -1.62);
    addLimbSegment(this.fpHandsGroup, rWrist, rForeEnd, 0.082, 0.108, skinMat);
    const rWristCap = new THREE.Mesh(new THREE.SphereGeometry(0.084, 12, 10), skinMat);
    rWristCap.position.copy(rWrist);
    this.fpHandsGroup.add(rWristCap);
    // Red cloth wristband (matches the third-person character)
    const rBandPos = rWrist.clone().lerp(rForeEnd, 0.16);
    const rBandDir = new THREE.Vector3().subVectors(rForeEnd, rWrist).normalize();
    const rBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.06, 14),
      new THREE.MeshStandardMaterial({ color: 0xcf3e3e, roughness: 0.8 }),
    );
    rBand.position.copy(rBandPos);
    rBand.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rBandDir);
    this.fpHandsGroup.add(rBand);
    // Rolled-up blue jacket cuff
    const rCuffStart = rForeEnd.clone().lerp(rWrist, 0.12);
    const rCuffEnd = rForeEnd.clone().lerp(rShoulder, 0.12);
    addLimbSegment(this.fpHandsGroup, rCuffStart, rCuffEnd, 0.126, 0.138, cuffMat);
    addLimbSegment(this.fpHandsGroup, rCuffEnd, rShoulder, 0.134, 0.19, sleeveMat);

    // ---- LEFT SUPPORT HAND (viewer's left = +X) ----
    const lPalm = new THREE.Mesh(new RoundedBoxGeometry(0.105, 0.20, 0.21, 3, 0.04), skinMat);
    lPalm.position.set(0.095, -0.118, -0.02);
    lPalm.rotation.set(0.24, 0.22, -0.14);
    this.fpHandsGroup.add(lPalm);

    // Left fingers cupping securely around right fingers & under trigger guard
    for (let i = 0; i < 4; i++) {
      const fy = -0.092 - i * 0.048;
      const fz = 0.082 - i * 0.014;
      const lFinger = new THREE.Mesh(new RoundedBoxGeometry(0.175, 0.042, 0.048, 2, 0.018), skinMat);
      lFinger.position.set(0.015, fy, fz);
      lFinger.rotation.y = 0.12;
      this.fpHandsGroup.add(lFinger);
    }

    // Left thumb pointing forward along the left frame rail
    const lThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.027, 0.135, 4, 8), skinMat);
    lThumb.position.set(0.088, -0.008, 0.125);
    lThumb.rotation.set(Math.PI / 2 - 0.08, 0, -0.12);
    this.fpHandsGroup.add(lThumb);

    // Left wrist + protagonist's leather & steel wristwatch + forearm + blue jacket sleeve
    const lWrist = new THREE.Vector3(0.145, -0.185, -0.16);
    const lForeEnd = new THREE.Vector3(0.37, -0.32, -0.58);
    const lShoulder = new THREE.Vector3(0.84, -0.68, -1.55);
    const lWristCap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), skinMat);
    lWristCap.position.copy(lWrist);
    this.fpHandsGroup.add(lWristCap);
    addLimbSegment(this.fpHandsGroup, lWrist, lForeEnd, 0.08, 0.106, skinMat);

    // Wristwatch band + metallic dial with glowing face on left wrist (matching 3rd-person character)
    const watchPos = lWrist.clone().lerp(lForeEnd, 0.18);
    const watchDir = new THREE.Vector3().subVectors(lForeEnd, lWrist).normalize();
    const watchGroup = new THREE.Group();
    watchGroup.position.copy(watchPos);
    watchGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), watchDir);
    const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.048, 14), leatherMat);
    watchGroup.add(watchBand);
    const watchDial = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.024, 14), metalMat);
    watchDial.rotation.z = Math.PI / 2;
    watchDial.position.set(0.086, 0, 0.015);
    watchGroup.add(watchDial);
    const watchGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.037, 0.037, 0.004, 14),
      new THREE.MeshStandardMaterial({ color: 0x1b2a36, emissive: 0x66e0ff, emissiveIntensity: 0.55, roughness: 0.3 }),
    );
    watchGlow.rotation.z = Math.PI / 2;
    watchGlow.position.set(0.099, 0, 0.015);
    watchGroup.add(watchGlow);
    this.fpHandsGroup.add(watchGroup);

    const lCuffStart = lForeEnd.clone().lerp(lWrist, 0.12);
    const lCuffEnd = lForeEnd.clone().lerp(lShoulder, 0.12);
    addLimbSegment(this.fpHandsGroup, lCuffStart, lCuffEnd, 0.124, 0.136, cuffMat);
    addLimbSegment(this.fpHandsGroup, lCuffEnd, lShoulder, 0.132, 0.188, sleeveMat);

    // Prevent shadow acne on close-up first-person viewmodel while retaining full PBR lighting
    this.fpHandsGroup.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    this.fpRig.visible = false;
  }

  /** gun as part of the body (top-down / third-person) — parented to right hand */
  attachGunToBody() {
    this.gunAttachedToBody = true;
    this.fpRig.visible = false;
    if (this.fpRig.parent) this.fpRig.parent.remove(this.fpRig);
    this.rightHand.add(this.gunGroup);
    if (this.gunSlide) this.gunSlide.position.z = 0.34;
    // Quando il braccio destro mira in avanti (shoulder.rotation.x = -PI/2),
    // l'asse -Y della mano punta verso +Z e +Z della mano punta verso +Y.
    this.gunGroup.scale.setScalar(0.86);
    this.gunGroup.position.set(0, -0.07, 0.03);
    this.gunGroup.rotation.set(Math.PI / 2, 0, 0);
  }

  /** gun + articulated two-handed arms as a first-person view-model, parented to the camera */
  attachGunToCamera(camera: THREE.Camera) {
    this.gunAttachedToBody = false;
    camera.add(this.fpRig);
    this.fpWeaponMount.add(this.gunGroup);
    this.gunGroup.scale.setScalar(1);
    this.gunGroup.position.set(0, 0, 0);
    this.gunGroup.rotation.set(0, 0, 0);
    this.fpRig.position.set(0.20, -0.19, -0.46);
    this.fpRig.rotation.set(0.02, 0.04, -0.02);
    this.fpRig.visible = !this.useExternalFpViewmodel && this.gunGroup.visible;
  }

  /**
   * Smooth procedural first-person weapon & hands kinematics:
   * breathing idle sway, step-synced walk/sprint bob, look inertia, ADS iron-sight alignment,
   * recoil kick + slide blowback, and reload tilt.
   */
  updateFirstPersonViewmodel(
    dt: number,
    opts: {
      aiming: boolean;
      recoil: number;
      reloading: boolean;
      reloadPct: number;
      speed: number;
      sprinting: boolean;
      lookDX: number;
      lookDY: number;
    },
  ) {
    if (this.gunAttachedToBody) return;
    if (this.useExternalFpViewmodel) {
      this.fpRig.visible = false;
      return;
    }
    this.fpRig.visible = this.gunGroup.visible;
    if (!this.fpRig.visible) return;

    const k = damp(14, dt);
    this.fpAdsBlend = lerp(this.fpAdsBlend, opts.aiming && !opts.reloading ? 1 : 0, damp(15, dt));
    this.fpSprintBlend = lerp(
      this.fpSprintBlend,
      opts.sprinting && !opts.aiming && !opts.reloading ? 1 : 0,
      damp(10, dt),
    );
    this.fpReloadBlend = lerp(this.fpReloadBlend, opts.reloading ? 1 : 0, damp(11, dt));
    this.fpRecoilKick = lerp(this.fpRecoilKick, opts.recoil, damp(24, dt));

    // Look lag inertia (weapon trails mouse/stick turns with physical weight)
    const lagScale = lerp(1.0, 0.35, this.fpAdsBlend);
    const targetLagX = clamp(-opts.lookDX * 0.00042 * lagScale, -0.036, 0.036);
    const targetLagY = clamp(opts.lookDY * 0.00038 * lagScale, -0.032, 0.032);
    this.fpSwayX = lerp(this.fpSwayX, targetLagX, k);
    this.fpSwayY = lerp(this.fpSwayY, targetLagY, k);

    // Step-synced walk/sprint bob + calm breathing sway
    const speedNorm = clamp(opts.speed / Math.max(CONFIG.player.speed, 1), 0, 1.4);
    this.fpWalkBobT += dt * (4.8 + opts.speed * 0.72);
    const bobAmp = lerp(1.0, 0.16, this.fpAdsBlend) * clamp(speedNorm, 0, 1.25);
    const bobX = Math.cos(this.fpWalkBobT) * 0.011 * bobAmp;
    const bobY = Math.abs(Math.sin(this.fpWalkBobT)) * -0.013 * bobAmp;
    const breathX = Math.sin(this.time * 1.45) * 0.0022 * (1 - this.fpAdsBlend * 0.65);
    const breathY = Math.cos(this.time * 2.2) * 0.0028 * (1 - this.fpAdsBlend * 0.65);

    // Hip-fire -> ADS iron-sight alignment (aligns glowing yellow front sight in center U-notch!)
    const baseX = lerp(0.195, 0.0, this.fpAdsBlend) - this.fpSprintBlend * 0.055;
    const baseY = lerp(-0.185, -0.062, this.fpAdsBlend) - this.fpSprintBlend * 0.055;
    const baseZ = lerp(-0.455, -0.375, this.fpAdsBlend) + this.fpSprintBlend * 0.03;

    // Reload dip & roll curve
    const reloadWave = Math.sin(opts.reloadPct * Math.PI);
    const reloadX = -0.05 * this.fpReloadBlend * reloadWave;
    const reloadY = -0.095 * this.fpReloadBlend * reloadWave;
    const reloadRoll = 0.52 * this.fpReloadBlend * reloadWave;
    const reloadPitch = -0.34 * this.fpReloadBlend * reloadWave;

    // Recoil kick back + muzzle flip + slide blowback
    const rec = this.fpRecoilKick;
    const recZ = rec * 0.068;
    const recY = rec * 0.016;
    const recPitch = rec * 0.24;
    if (this.gunSlide) {
      this.gunSlide.position.z = 0.34 - clamp(rec * 0.22, 0, 0.18);
    }

    this.fpRig.position.set(
      baseX + bobX + breathX + this.fpSwayX + reloadX,
      baseY + bobY + breathY + this.fpSwayY + recY + reloadY,
      baseZ + recZ,
    );
    this.fpRig.rotation.set(
      lerp(0.018, 0.0, this.fpAdsBlend) - this.fpSprintBlend * 0.16 + recPitch + reloadPitch + this.fpSwayY * 1.6,
      lerp(0.036, 0.0, this.fpAdsBlend) + this.fpSprintBlend * 0.28 - this.fpSwayX * 2.1,
      lerp(-0.02, 0.0, this.fpAdsBlend) + this.fpSprintBlend * 0.18 + reloadRoll - this.fpSwayX * 1.4,
    );
  }

  /** world position of the muzzle tip */
  muzzleWorld(target: THREE.Vector3): THREE.Vector3 {
    return this.gunMuzzle.getWorldPosition(target);
  }

  setGunVisible(v: boolean) {
    this.gunGroup.visible = v;
    if (!this.gunAttachedToBody) {
      this.fpRig.visible = !this.useExternalFpViewmodel && v;
    }
  }

  /** hide/show the body (first-person — the camera lives in the head) */
  setBodyVisible(v: boolean) {
    for (const m of this.bodyMeshes) m.visible = v;
  }

  /** when set, movement runs relative to the camera yaw (shooter modes) */
  setCameraRelative(yaw: number | null) {
    this.cameraRelativeYaw = yaw;
  }

  /** when set, the facing heading follows this direction (shooter modes) */
  setHeadingOverride(yaw: number | null) {
    this.headingOverride = yaw;
  }
  setAimPitch(pitch: number) {
    this.aimPitch = pitch;
  }
  get cameraRelative(): boolean { return this.cameraRelativeYaw !== null; }

  place(x: number, z: number, heading = 0, groundY = 0) {
    this.x = x; this.z = z;
    this.heading = heading;
    this.groundY = groundY;
    this.group.position.set(x, groundY, z);
    this.group.rotation.y = heading;
  }

  setPos(x: number, z: number, groundY = this.groundY) {
    this.x = x;
    this.z = z;
    this.groundY = groundY;
    this.group.position.set(x, groundY, z);
  }

  /** Remove inward velocity component along (nx, nz) pointing toward player so collisions slide cleanly */
  slideAlongNormal(nx: number, nz: number, retain = 0.15) {
    const vn = this.vX * nx + this.vZ * nz;
    if (vn < 0) {
      this.vX -= nx * vn * (1 - retain);
      this.vZ -= nz * vn * (1 - retain);
      this.speed = Math.hypot(this.vX, this.vZ);
    }
  }

  get pos3() {
    this._pos3.set(this.x, this.groundY, this.z);
    return this._pos3;
  }

  update(
    dt: number,
    input: {
      up: boolean;
      down: boolean;
      left: boolean;
      right: boolean;
      sprint: boolean;
      axisX?: number;
      axisY?: number;
      speedMultiplier?: number;
      airborne?: boolean;
      jumpY?: number;
      crouchAlpha?: number;
    },
    info: PlayerCollisionInfo,
    aimX: number,
    aimZ: number,
    groundY = 0
  ) {
    this.time += dt;
    this.groundY = groundY;
    this.jumpY = input.jumpY ?? this.jumpY;
    this.crouchAlpha = input.crouchAlpha ?? this.crouchAlpha;
    this.airborne = input.airborne ?? false;
    this.aimX = aimX; this.aimZ = aimZ;

    // desired velocity from input (screen-aligned: up = -z, right = +x), merging digital keys + analog stick
    const digX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const digZ = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    let ix = clamp(digX + (input.axisX ?? 0), -1, 1);
    let iz = clamp(digZ + (input.axisY ?? 0), -1, 1);
    const rawLen = Math.hypot(ix, iz);
    if (rawLen > 1) {
      ix /= rawLen;
      iz /= rawLen;
    }

    // shooter modes: movement runs relative to the camera — W = toward the
    // crosshair, A/D = screen-left/right (same axes as the aim pointer)
    if (this.cameraRelativeYaw !== null) {
      const yw = this.cameraRelativeYaw;
      // camera forward = (-sin yw, -cos yw); right = rotate -90° (to the right)
      const fwX = -Math.sin(yw), fwZ = -Math.cos(yw);
      const rtX = -fwZ, rtZ = fwX;
      const wx = rtX * ix + fwX * (-iz);
      const wz = rtZ * ix + fwZ * (-iz);
      ix = wx;
      iz = wz;
    }
    this.moving = Math.hypot(ix, iz) > 0.02;
    this.sprinting = this.moving && input.sprint && this.crouchAlpha < 0.35;

    const stanceMul = input.speedMultiplier ?? 1;
    const maxSpeed = CONFIG.player.speed * (this.sprinting ? CONFIG.player.sprintMultiplier : 1) * stanceMul;
    // grass slows the player when grounded
    const grass = !this.airborne && !info.onRoad(this.x, this.z);
    const effMax = grass ? maxSpeed * 0.78 : maxSpeed;

    const k = damp(this.airborne ? 3.8 : 11.2, dt);
    this.vX = lerp(this.vX, ix * effMax, k);
    this.vZ = lerp(this.vZ, iz * effMax, k);

    this.x += this.vX * dt;
    this.z += this.vZ * dt;
    this.speed = Math.hypot(this.vX, this.vZ);

    // clamp to bounds (asymmetric: the city runs further north toward Ognina/Picanello)
    this.x = clamp(this.x, info.bounds.xMin, info.bounds.xMax);
    this.z = clamp(this.z, info.bounds.zMin, info.bounds.zMax);

    // collide with buildings (exact OBB narrow-phase via spatial hash grid)
    const r = CONFIG.player.radius;
    getColliderGrid(info.colliders).forEachInAABB(this.x - r, this.x + r, this.z - r, this.z + r, (b) => {
      const hit = resolveCircleAgainstCollider(this.x, this.z, r, b);
      if (hit) {
        this.x += hit.pushX;
        this.z += hit.pushZ;
      }
    });
    // collide with circles (trees, planters, cars)
    for (const c of info.circles) {
      const dx = this.x - c.x, dz = this.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = r + c.r;
      if (d < min && d > 1e-4) {
        const pen = min - d;
        this.x += (dx / d) * pen;
        this.z += (dz / d) * pen;
      }
    }

    // facing: explicit override (shooter modes), else cursor aim (twin-stick),
    // falling back to movement direction
    const vx = this.vX, vz = this.vZ;
    let targetHeading: number;
    if (this.headingOverride !== null) {
      targetHeading = this.headingOverride;
    } else {
      const aimDx = aimX - this.x, aimDz = aimZ - this.z;
      const aimLen = Math.hypot(aimDx, aimDz);
      if (aimLen > 0.75) {
        targetHeading = Math.atan2(aimDx, aimDz);
      } else if (Math.hypot(vx, vz) > 0.5) {
        targetHeading = Math.atan2(vx, vz);
      } else {
        targetHeading = this.heading;
      }
    }
    // smooth turn
    let d = targetHeading - this.heading;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.heading += d * damp(14, dt);

    // ---- HUMAN PROCEDURAL ANIMATION ----
    this.updateAnimation(dt);
  }

  private updateAnimation(dt: number) {
    const moveFactor = clamp(this.speed / Math.max(CONFIG.player.speed, 1), 0, 1.5);
    const sprintFactor = this.sprinting ? clamp((moveFactor - 0.8) / 0.6, 0, 1) : 0;

    // Velocità nello spazio locale del personaggio (+Z avanti, +X sinistra)
    const sinH = Math.sin(this.heading);
    const cosH = Math.cos(this.heading);
    const localFwd = this.vX * sinH + this.vZ * cosH;
    const localLeft = this.vX * cosH - this.vZ * sinH;

    // Fase del passo sincronizzata con la velocità reale (evita foot-sliding)
    const strideDir = localFwd < -0.5 ? -1 : 1;
    if (this.speed > 0.25) {
      this.walkPhase += dt * (4.8 + this.speed * 0.72) * strideDir;
    }

    const active = this.airborne ? 0 : clamp(moveFactor, 0, 1);
    const crouchA = clamp(this.crouchAlpha, 0, 1);
    const airFactor = this.airborne ? 1 : 0;
    const s = Math.sin(this.walkPhase);
    const c = Math.cos(this.walkPhase);
    const animK = damp(14, dt);

    // 1. Posizione verticale del bacino (passo + accovacciamento + salto)
    const breathe = Math.sin(this.time * 2.2) * 0.012;
    const strideBounce = Math.abs(s) * (0.045 + sprintFactor * 0.035) * active * (1 - crouchA * 0.5);
    const crouchPelvisDrop = crouchA * 0.34;
    this.pelvisPivot.position.y = lerp(
      this.pelvisPivot.position.y,
      1.04 - crouchPelvisDrop + strideBounce + Math.max(-0.004, breathe) * (1 - active),
      animK
    );
    this.pelvisPivot.rotation.y = lerp(this.pelvisPivot.rotation.y, -s * 0.14 * active, animK);

    // 2. Gambe (flessione anca + ginocchio per camminata, accovacciamento e crouch-jump Halo)
    const hipAmp = (0.58 + sprintFactor * 0.34) * active * (1 - crouchA * 0.35);
    const crouchHipBend = -0.68 * crouchA;
    const crouchKneeBend = 1.24 * crouchA;
    const airHipBend = (-0.28 - 0.55 * crouchA) * airFactor;
    const airKneeBend = (0.45 + 0.85 * crouchA) * airFactor;

    const leftHipTarget = -s * hipAmp + crouchHipBend * (1 - airFactor) + airHipBend;
    const rightHipTarget = s * hipAmp + crouchHipBend * (1 - airFactor) + airHipBend * 0.82;
    const leftKneeTarget = (Math.max(0, c) * (0.78 + sprintFactor * 0.45) + 0.06) * active + crouchKneeBend * (1 - airFactor) + airKneeBend;
    const rightKneeTarget = (Math.max(0, -c) * (0.78 + sprintFactor * 0.45) + 0.06) * active + crouchKneeBend * (1 - airFactor) + airKneeBend * 0.9;

    this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, leftHipTarget, animK);
    this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, rightHipTarget, animK);
    this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, leftKneeTarget, animK);
    this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, rightKneeTarget, animK);

    const ankleFor = (th: number) => -th * (th < 0 ? 0.6 : 0.25);
    this.leftAnkle.rotation.x = lerp(this.leftAnkle.rotation.x, ankleFor(leftHipTarget + leftKneeTarget), animK);
    this.rightAnkle.rotation.x = lerp(this.rightAnkle.rotation.x, ankleFor(rightHipTarget + rightKneeTarget), animK);

    // 3. Busto (inclinazione in avanti nella corsa + postura tattica accovacciata)
    const fwdLean = clamp(localFwd * 0.022, -0.1, 0.22) + crouchA * 0.22;
    const torsoTwist = s * 0.18 * active;
    this.torsoPivot.rotation.x = lerp(this.torsoPivot.rotation.x, fwdLean + breathe * 0.8, animK);
    this.torsoPivot.rotation.y = lerp(this.torsoPivot.rotation.y, torsoTwist, animK);
    const chest = Math.sin(this.time * 2.2) * 0.008 * (1 - active * 0.6);
    this.torsoPivot.scale.set(1 + chest * 0.6, 1 + chest * 0.4, 1 + chest);

    // Zaino: rimbalzo sfasato rispetto al passo + inerzia nella torsione del busto
    const packBounce = Math.sin(this.walkPhase * 2 - 0.6) * 0.035 * active;
    this.backpackPivot.rotation.x = lerp(this.backpackPivot.rotation.x, -fwdLean * 0.4 + packBounce, animK * 0.8);
    this.backpackPivot.rotation.y = lerp(this.backpackPivot.rotation.y, -torsoTwist * 0.45, animK * 0.8);

    // 4. Braccia (il braccio sinistro supporta il fucile d'assalto in terza persona!)
    const holdingGun = this.gunAttachedToBody && this.gunGroup.visible;
    const isRifle = this.activeWeaponId === 'assault_rifle';
    this.aimBlend = lerp(this.aimBlend, holdingGun ? 1 : 0, damp(12, dt));

    const armAmp = (0.48 + sprintFactor * 0.36) * active;
    const idleArmBreath = Math.sin(this.time * 2.2 - 0.5) * 0.03;

    const pitchArm = this.cameraRelativeYaw !== null ? -this.aimPitch * 0.78 : 0;
    // Braccio sinistro (+X): se impugna il fucile d'assalto, sorregge il paramano
    const walkLeftShX = s * armAmp + idleArmBreath * (1 - active);
    const walkLeftElX = -0.14 - Math.max(0, -s) * (0.45 + sprintFactor * 0.45) * active;
    const rifleLeftShX = -Math.PI / 2 + 0.32 + pitchArm * 0.85;
    const rifleLeftElX = -0.58;
    const leftAimWeight = isRifle ? this.aimBlend : this.aimBlend * 0.25;
    this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, lerp(walkLeftShX, rifleLeftShX, leftAimWeight), animK);
    this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, lerp(0.07 + active * 0.05, -0.34, isRifle ? this.aimBlend : 0), animK);
    this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, lerp(walkLeftElX, rifleLeftElX, leftAimWeight), animK);

    // Braccio destro (-X): mix tra camminata naturale e mira
    const walkRightShX = -s * armAmp + idleArmBreath * (1 - active);
    const walkRightElX = -0.14 - Math.max(0, s) * (0.45 + sprintFactor * 0.45) * active;
    const aimSway = Math.sin(this.time * 2.4) * 0.02 + s * 0.04 * active;
    const aimRightShX = -Math.PI / 2 + (isRifle ? 0.22 : 0.16) + aimSway + pitchArm;
    const aimRightElX = isRifle ? -0.32 : -0.22;

    this.rightShoulder.rotation.x = lerp(
      this.rightShoulder.rotation.x,
      lerp(walkRightShX, aimRightShX, this.aimBlend),
      animK
    );
    this.rightShoulder.rotation.z = lerp(
      this.rightShoulder.rotation.z,
      lerp(-0.07 - active * 0.05, isRifle ? 0.08 : -0.04, this.aimBlend),
      animK
    );
    this.rightElbow.rotation.x = lerp(
      this.rightElbow.rotation.x,
      lerp(walkRightElX, aimRightElX, this.aimBlend),
      animK
    );

    // 5. Testa (micro-movimento naturale da fermo + stabilizzazione in corsa)
    const idleLookY = Math.sin(this.time * 0.75) * 0.09 * (1 - active);
    const headPitch = this.cameraRelativeYaw !== null ? -this.aimPitch * 0.45 : 0;
    this.headPivot.rotation.y = lerp(this.headPivot.rotation.y, idleLookY - torsoTwist * 0.65, damp(8, dt));
    this.headPivot.rotation.x = lerp(this.headPivot.rotation.x, -fwdLean * 0.55 + headPitch + Math.sin(this.time * 1.4) * 0.02, damp(8, dt));

    // 6. Battito di ciglia spontaneo
    this.blinkTimer -= dt;
    let lidScale = 0.14;
    if (this.blinkTimer <= 0) {
      if (this.blinkTimer > -0.14) {
        const p = 1 - Math.abs((this.blinkTimer + 0.07) / 0.07);
        lidScale = 0.14 + p * 0.92;
      } else {
        this.blinkTimer = 2.8 + Math.random() * 3.2;
      }
    }
    for (const lid of this.eyelids) {
      lid.scale.y = lidScale;
    }

    // 7. Trasformazione radice (posizione include salto Halo jumpY + banking laterale)
    this.group.position.set(this.x, this.groundY + this.jumpY, this.z);
    this.group.rotation.y = this.heading;
    this.group.rotation.z = lerp(
      this.group.rotation.z,
      clamp(-localLeft * 0.014, -0.14, 0.14),
      damp(8, dt)
    );

    // 8. L'ombra a terra resta ancorata al terreno e si riduce durante il salto
    const shadowS = clamp((1 - strideBounce * 1.2) * (1 - this.jumpY * 0.24), 0.35, 1.0);
    this.blobShadow.position.y = 0.02 - this.jumpY / Math.max(0.1, this.group.scale.y);
    this.blobShadow.scale.set(shadowS, shadowS, 1);
  }

  setSpeedFromImpulse(vx: number, vz: number, duration = 0.6) {
    // small nudge after exiting a car
    this.vX = vx; this.vZ = vz;
    this.speed = Math.hypot(vx, vz);
    // dt-handled natural friction decays it
  }
}