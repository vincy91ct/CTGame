import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { pick, clamp, damp, lerp } from '../utils';

export type AnimalSpecies = 'dog' | 'cat';

// ============================================================================
// PROCEDURAL FUR TEXTURES (CACHED)
// ============================================================================

const animalTexCache = new Map<string, THREE.CanvasTexture>();

function getAnimalTex(
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true
): THREE.CanvasTexture {
  const cached = animalTexCache.get(key);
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

  animalTexCache.set(key, tex);
  return tex;
}

function getFurBumpTex(): THREE.CanvasTexture {
  return getAnimalTex(
    'animal_fur_bump',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1600; i++) {
        const x = (i * 37) % w;
        const y = (i * 73) % h;
        ctx.fillStyle = i % 2 === 0 ? '#a8a8a8' : '#585858';
        ctx.fillRect(x, y, 1.5, 5);
      }
    },
    false
  );
}

type FurPattern = 'solid' | 'spotted' | 'tabby' | 'tuxedo';

function getFurTex(baseHex: string, pattern: FurPattern, accentHex: string): THREE.CanvasTexture {
  return getAnimalTex(`fur_${baseHex}_${pattern}_${accentHex}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    if (pattern === 'spotted') {
      ctx.fillStyle = accentHex;
      const spots = [
        [45, 55, 34], [160, 42, 26], [210, 140, 38],
        [85, 175, 42], [175, 210, 28], [22, 220, 24],
      ];
      for (const [sx, sy, sr] of spots) {
        ctx.beginPath();
        ctx.ellipse(sx, sy, sr, sr * 0.78, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (pattern === 'tabby') {
      ctx.fillStyle = accentHex;
      for (let y = 10; y < h; y += 30) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= w; x += 32) {
          ctx.lineTo(x, y + Math.sin(x * 0.06 + y) * 7);
        }
        for (let x = w; x >= 0; x -= 32) {
          ctx.lineTo(x, y + 11 + Math.sin(x * 0.06 + y) * 7);
        }
        ctx.closePath();
        ctx.fill();
      }
    } else if (pattern === 'tuxedo') {
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, h * 0.62, w, h * 0.38);
    }

    // Fine directional hair strokes
    for (let i = 0; i < 3800; i++) {
      const x = (i * 53 + (i % 7) * 19) % w;
      const y = (i * 97 + (i % 11) * 13) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 1.4, 6);
    }
  });
}

// ============================================================================
// ANIMAL GEOMETRY & MATERIAL CACHES
// ============================================================================

const animalGeoCache = new Map<string, THREE.BufferGeometry>();
function cachedGeo<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  let g = animalGeoCache.get(key) as T | undefined;
  if (!g) { g = create(); animalGeoCache.set(key, g); }
  return g;
}

const animalMatCache = new Map<string, THREE.MeshStandardMaterial>();
function cachedMat(key: string, create: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = animalMatCache.get(key);
  if (!m) { m = create(); animalMatCache.set(key, m); }
  return m;
}

// ============================================================================
// ANIMAL CLASS
// ============================================================================

/** Articulated quadruped (dog or cat) that roams a block, naps, and flees from the player */
export class Animal {
  group = new THREE.Group();
  species: AnimalSpecies;
  x = 0; z = 0; heading = 0;
  private baseGroundY = 0;
  private _pos3 = new THREE.Vector3();
  private rng: () => number;
  private homeX: number; private homeZ: number;
  private radius = 9;
  private target: { x: number; z: number };
  private state: 'wander' | 'flee' | 'sleep' = 'wander';
  private restTimer = 0;
  private checkTimer = 0;

  // Articulated rig
  private bodyPivot = new THREE.Group();
  private headPivot = new THREE.Group();
  private legPivots: THREE.Group[] = [];
  private tailBasePivot = new THREE.Group();
  private tailTipPivot = new THREE.Group();
  private earPivots: THREE.Group[] = [];
  private eyelids: THREE.Mesh[] = [];
  private tongue: THREE.Mesh | null = null;

  // Animation state
  private speed = 2.6;
  private gaitPhase = 0;
  private time = 0;
  private sleepBlend = 0;
  private blinkTimer = 2.5;
  private floppyEars = false;
  private baseBodyY = 0.44;
  private baseHeadY = 0.2;

  constructor(species: AnimalSpecies, homeX: number, homeZ: number, rng: () => number, initialGroundY = 0) {
    this.species = species; this.rng = rng;
    this.baseGroundY = initialGroundY;
    this.homeX = homeX; this.homeZ = homeZ;
    this.x = homeX; this.z = homeZ;
    this.radius = 8.5;
    this.target = { x: homeX + (rng() - 0.5) * 12, z: homeZ + (rng() - 0.5) * 12 };
    this.speed = species === 'dog' ? 3.1 : 2.3;
    this.blinkTimer = 1.8 + rng() * 3.5;
    this.build();
    this.group.position.set(homeX, initialGroundY, homeZ);
  }

  private build() {
    const rng = this.rng;
    this.group.add(this.bodyPivot);

    if (this.species === 'dog') {
      this.buildDog(rng);
    } else {
      this.buildCat(rng);
    }

    // group faces +z (heading 0)
    this.group.rotation.order = 'YXZ';
  }

  private buildDog(rng: () => number) {
    const coats: Array<{
      base: string; accent: string; pattern: FurPattern;
      snout: number; ear: number; paw: number; floppy: boolean;
    }> = [
      { base: '#c48d56', accent: '#8c5a30', pattern: 'solid', snout: 0xe8d8c0, ear: 0x5c3c24, paw: 0xe6d4bc, floppy: true },
      { base: '#4a3a2e', accent: '#b88652', pattern: 'tuxedo', snout: 0x9c7248, ear: 0x2b211a, paw: 0xc89a68, floppy: false },
      { base: '#ece3d3', accent: '#7c5838', pattern: 'spotted', snout: 0xf4ede0, ear: 0x6b4a2e, paw: 0xf0e7d8, floppy: true },
      { base: '#785e46', accent: '#443326', pattern: 'solid', snout: 0x3b2e26, ear: 0x382a20, paw: 0xc2a88a, floppy: false },
    ];
    const coat = pick(rng, coats);
    this.floppyEars = coat.floppy;
    this.group.scale.setScalar(0.66);
    this.baseBodyY = 0.468;
    this.baseHeadY = 0.19;
    this.bodyPivot.position.y = this.baseBodyY;

    const furBump = getFurBumpTex();
    const bodyMat = cachedMat(`dog_body|${coat.base}|${coat.pattern}|${coat.accent}`, () => new THREE.MeshStandardMaterial({
      map: getFurTex(coat.base, coat.pattern, coat.accent),
      bumpMap: furBump,
      bumpScale: 0.018,
      roughness: 0.82,
    }));
    const snoutMat = cachedMat(`dog_snout|${coat.snout}`, () => new THREE.MeshStandardMaterial({ color: coat.snout, bumpMap: furBump, bumpScale: 0.01, roughness: 0.78 }));
    const earMat = cachedMat(`dog_ear|${coat.ear}`, () => new THREE.MeshStandardMaterial({ color: coat.ear, bumpMap: furBump, bumpScale: 0.014, roughness: 0.85 }));
    const pawMat = cachedMat(`dog_paw|${coat.paw}`, () => new THREE.MeshStandardMaterial({ color: coat.paw, roughness: 0.82 }));
    const noseMat = cachedMat('dog_nose', () => new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.18, metalness: 0.15 }));
    const collarCol = pick(rng, [0xd13838, 0x2f6ec4, 0x2c9460, 0xd48a28]);
    const collarMat = cachedMat(`dog_collar|${collarCol}`, () => new THREE.MeshStandardMaterial({ color: collarCol, roughness: 0.5 }));
    const tagMat = cachedMat('dog_tag', () => new THREE.MeshStandardMaterial({ color: 0xe8c45a, roughness: 0.25, metalness: 0.85 }));

    // Torso (torace più profondo + addome affusolato)
    const chest = new THREE.Mesh(cachedGeo('dog_chest', () => new THREE.SphereGeometry(0.24, 14, 12)), bodyMat);
    chest.scale.set(0.92, 1.05, 1.18);
    chest.position.set(0, 0.01, 0.16);
    chest.castShadow = true; chest.receiveShadow = true;
    this.bodyPivot.add(chest);

    const torso = new THREE.Mesh(cachedGeo('dog_torso', () => new THREE.CapsuleGeometry(0.21, 0.44, 4, 12)), bodyMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.02, -0.04);
    torso.castShadow = true; torso.receiveShadow = true;
    this.bodyPivot.add(torso);

    const chestFluff = new THREE.Mesh(cachedGeo('dog_fluff', () => new THREE.SphereGeometry(0.16, 10, 8)), snoutMat);
    chestFluff.scale.set(0.85, 0.95, 0.75);
    chestFluff.position.set(0, -0.05, 0.34);
    this.bodyPivot.add(chestFluff);

    // Collo + collare con medaglietta
    const neck = new THREE.Mesh(cachedGeo('dog_neck', () => new THREE.CylinderGeometry(0.13, 0.16, 0.22, 10)), bodyMat);
    neck.position.set(0, 0.14, 0.34);
    neck.rotation.x = 0.38;
    neck.castShadow = true;
    this.bodyPivot.add(neck);

    const collar = new THREE.Mesh(cachedGeo('dog_collar', () => new THREE.TorusGeometry(0.155, 0.026, 6, 14)), collarMat);
    collar.position.set(0, 0.13, 0.345);
    collar.rotation.x = Math.PI / 2 + 0.38;
    this.bodyPivot.add(collar);

    const tag = new THREE.Mesh(cachedGeo('dog_tag', () => new THREE.CylinderGeometry(0.032, 0.032, 0.012, 8)), tagMat);
    tag.rotation.x = Math.PI / 2;
    tag.position.set(0, 0.04, 0.48);
    this.bodyPivot.add(tag);

    // Testa articolata
    this.headPivot.position.set(0, this.baseHeadY, 0.42);
    this.bodyPivot.add(this.headPivot);

    const skull = new THREE.Mesh(cachedGeo('dog_skull', () => new THREE.SphereGeometry(0.2, 14, 12)), bodyMat);
    skull.scale.set(0.94, 0.96, 1.06);
    skull.position.set(0, 0.06, 0.04);
    skull.castShadow = true;
    this.headPivot.add(skull);

    // Muso superiore + mascella inferiore
    const snout = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.12, 0.23, 3, 0.05), snoutMat);
    snout.position.set(0, 0.015, 0.23);
    this.headPivot.add(snout);

    const jaw = new THREE.Mesh(new RoundedBoxGeometry(0.125, 0.055, 0.18, 2, 0.025), snoutMat);
    jaw.position.set(0, -0.05, 0.2);
    this.headPivot.add(jaw);

    // Tartufo lucido
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), noseMat);
    nose.scale.set(1.25, 0.85, 0.85);
    nose.position.set(0, 0.045, 0.345);
    this.headPivot.add(nose);

    // Lingua rosa (visibile quando corre/ansima)
    const tongueMat = new THREE.MeshStandardMaterial({ color: 0xe67382, roughness: 0.4 });
    const tongue = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.022, 0.11, 2, 0.01), tongueMat);
    tongue.position.set(0, -0.048, 0.27);
    tongue.rotation.x = 0.45;
    this.tongue = tongue;
    this.headPivot.add(tongue);

    // Occhi espressivi + palpebre
    this.addEyes(this.headPivot, 0.088, 0.095, 0.205, 0.032, 0x3b2212, bodyMat);

    // Orecchie (pendenti o erette)
    for (const side of [-1, 1]) {
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.145, 0.19, 0.02);
      this.headPivot.add(earPivot);
      this.earPivots.push(earPivot);

      if (this.floppyEars) {
        const ear = new THREE.Mesh(new RoundedBoxGeometry(0.065, 0.2, 0.11, 2, 0.03), earMat);
        ear.position.set(side * 0.035, -0.09, 0.01);
        ear.rotation.z = side * 0.28;
        earPivot.add(ear);
      } else {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.18, 6), earMat);
        ear.scale.set(0.85, 1, 0.65);
        ear.position.set(0, 0.08, 0);
        ear.rotation.z = -side * 0.18;
        earPivot.add(ear);
      }
    }

    // 4 zampe con pivot in alto (spalla/anca) + zampine
    const legSpecs: Array<[number, number, boolean]> = [
      [-0.155, 0.26, true],
      [0.155, 0.26, true],
      [-0.155, -0.26, false],
      [0.155, -0.26, false],
    ];
    for (const [lx, lz, isFront] of legSpecs) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, -0.05, lz);
      this.bodyPivot.add(pivot);
      this.legPivots.push(pivot);

      const upper = new THREE.Mesh(
        new THREE.CapsuleGeometry(isFront ? 0.058 : 0.068, 0.14, 4, 8),
        bodyMat
      );
      upper.position.y = -0.1;
      pivot.add(upper);

      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.2, 8), bodyMat);
      lower.position.y = -0.26;
      pivot.add(lower);

      const paw = new THREE.Mesh(new RoundedBoxGeometry(0.095, 0.055, 0.125, 2, 0.025), pawMat);
      paw.position.set(0, -0.365, 0.028);
      pivot.add(paw);
    }

    // Coda a 2 segmenti (base + punta leggermente curva)
    this.tailBasePivot.position.set(0, 0.1, -0.38);
    this.bodyPivot.add(this.tailBasePivot);

    const tailBase = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.052, 0.22, 8), bodyMat);
    tailBase.position.set(0, 0.1, -0.03);
    tailBase.rotation.x = -0.32;
    this.tailBasePivot.add(tailBase);

    this.tailTipPivot.position.set(0, 0.2, -0.07);
    this.tailBasePivot.add(this.tailTipPivot);

    const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.22, 8), snoutMat);
    tailTip.position.set(0, 0.1, -0.02);
    tailTip.rotation.x = -0.22;
    this.tailTipPivot.add(tailTip);
  }

  private buildCat(rng: () => number) {
    const coats: Array<{
      base: string; accent: string; pattern: FurPattern;
      paw: number; eye: number; nose: number;
    }> = [
      { base: '#96989e', accent: '#5a5d66', pattern: 'tabby', paw: 0xe8e8ea, eye: 0x6ab04c, nose: 0xd98892 },
      { base: '#25262b', accent: '#f0f0f2', pattern: 'tuxedo', paw: 0xf0f0f2, eye: 0xe6b43a, nose: 0x383236 },
      { base: '#f0ece4', accent: '#c9a684', pattern: 'solid', paw: 0xf7f5f0, eye: 0x4ca6d8, nose: 0xe89ca6 },
      { base: '#d9843b', accent: '#994e16', pattern: 'tabby', paw: 0xf4e4cf, eye: 0x76b843, nose: 0xe08d86 },
    ];
    const coat = pick(rng, coats);
    this.group.scale.setScalar(0.62);
    this.baseBodyY = 0.358;
    this.baseHeadY = 0.14;
    this.bodyPivot.position.y = this.baseBodyY;

    const furBump = getFurBumpTex();
    const bodyMat = cachedMat(`cat_body|${coat.base}|${coat.pattern}|${coat.accent}`, () => new THREE.MeshStandardMaterial({
      map: getFurTex(coat.base, coat.pattern, coat.accent),
      bumpMap: furBump,
      bumpScale: 0.014,
      roughness: 0.78,
    }));
    const pawMat = cachedMat(`cat_paw|${coat.paw}`, () => new THREE.MeshStandardMaterial({ color: coat.paw, roughness: 0.8 }));
    const innerEarMat = cachedMat('cat_inner_ear', () => new THREE.MeshStandardMaterial({ color: 0xe6a1a8, roughness: 0.7 }));
    const noseMat = cachedMat(`cat_nose|${coat.nose}`, () => new THREE.MeshStandardMaterial({ color: coat.nose, roughness: 0.35 }));
    const whiskerMat = cachedMat('cat_whisker', () => new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 }));

    // Corpo felino più snello e sinuoso
    const torso = new THREE.Mesh(cachedGeo('cat_torso', () => new THREE.CapsuleGeometry(0.165, 0.4, 4, 12)), bodyMat);
    torso.rotation.x = Math.PI / 2;
    torso.scale.set(0.92, 1.0, 1.0);
    torso.position.set(0, 0.01, -0.02);
    torso.castShadow = true; torso.receiveShadow = true;
    this.bodyPivot.add(torso);

    const rump = new THREE.Mesh(cachedGeo('cat_rump', () => new THREE.SphereGeometry(0.165, 12, 10)), bodyMat);
    rump.scale.set(0.95, 1.02, 1.1);
    rump.position.set(0, 0.02, -0.2);
    rump.castShadow = true;
    this.bodyPivot.add(rump);

    // Collo snello + collarino sottile con campanellino
    const neck = new THREE.Mesh(cachedGeo('cat_neck', () => new THREE.CylinderGeometry(0.095, 0.125, 0.17, 10)), bodyMat);
    neck.position.set(0, 0.1, 0.25);
    neck.rotation.x = 0.32;
    this.bodyPivot.add(neck);

    if (rng() < 0.55) {
      const collarCol = pick(rng, [0xc93848, 0x3b78b8, 0x9c4cb8]);
      const collarMat = cachedMat(`cat_collar|${collarCol}`, () => new THREE.MeshStandardMaterial({ color: collarCol, roughness: 0.45 }));
      const collar = new THREE.Mesh(cachedGeo('cat_collar_geo', () => new THREE.TorusGeometry(0.115, 0.018, 6, 14)), collarMat);
      collar.position.set(0, 0.095, 0.255);
      collar.rotation.x = Math.PI / 2 + 0.32;
      this.bodyPivot.add(collar);

      const bell = new THREE.Mesh(
        cachedGeo('cat_bell_geo', () => new THREE.SphereGeometry(0.024, 6, 6)),
        cachedMat('cat_bell_mat', () => new THREE.MeshStandardMaterial({ color: 0xf0c954, roughness: 0.2, metalness: 0.9 }))
      );
      bell.position.set(0, 0.025, 0.36);
      this.bodyPivot.add(bell);
    }

    // Testa felina articolata
    this.headPivot.position.set(0, this.baseHeadY, 0.32);
    this.bodyPivot.add(this.headPivot);

    const skull = new THREE.Mesh(cachedGeo('cat_skull', () => new THREE.SphereGeometry(0.175, 14, 12)), bodyMat);
    skull.scale.set(1.04, 0.92, 0.98);
    skull.position.set(0, 0.04, 0.02);
    skull.castShadow = true;
    this.headPivot.add(skull);

    // Guance / musetto soffice
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), pawMat);
      cheek.position.set(side * 0.042, -0.005, 0.16);
      this.headPivot.add(cheek);
    }

    // Nasino triangolare
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.026, 3), noseMat);
    nose.rotation.x = -Math.PI / 2;
    nose.rotation.z = Math.PI;
    nose.position.set(0, 0.018, 0.198);
    this.headPivot.add(nose);

    // Baffi sottili (3 per lato)
    for (const side of [-1, 1]) {
      for (const idx of [-1, 0, 1]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.002, 0.16, 4), whiskerMat);
        w.rotation.z = Math.PI / 2 + side * (idx * 0.12);
        w.rotation.y = -side * 0.18;
        w.position.set(side * 0.11, -0.005 + idx * 0.014, 0.165);
        this.headPivot.add(w);
      }
    }

    // Occhi grandi e luminosi + palpebre
    this.addEyes(this.headPivot, 0.072, 0.062, 0.158, 0.036, coat.eye, bodyMat);

    // Orecchie appuntite con interno rosato
    for (const side of [-1, 1]) {
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.105, 0.165, 0.01);
      this.headPivot.add(earPivot);
      this.earPivots.push(earPivot);

      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.145, 4), bodyMat);
      ear.scale.set(0.9, 1, 0.55);
      ear.position.set(0, 0.06, 0);
      ear.rotation.z = -side * 0.22;
      ear.rotation.y = side * 0.25;
      earPivot.add(ear);

      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.095, 4), innerEarMat);
      inner.scale.set(0.85, 1, 0.45);
      inner.position.set(0, 0.05, 0.018);
      inner.rotation.z = -side * 0.22;
      inner.rotation.y = side * 0.25;
      earPivot.add(inner);
    }

    // 4 zampe snelle con pivot in alto + calzini/zampine
    const legSpecs: Array<[number, number]> = [
      [-0.105, 0.21],
      [0.105, 0.21],
      [-0.105, -0.22],
      [0.105, -0.22],
    ];
    for (const [lx, lz] of legSpecs) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, -0.04, lz);
      this.bodyPivot.add(pivot);
      this.legPivots.push(pivot);

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.11, 4, 8), bodyMat);
      upper.position.y = -0.08;
      pivot.add(upper);

      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 0.15, 8), bodyMat);
      lower.position.y = -0.2;
      pivot.add(lower);

      const paw = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.04, 0.088, 2, 0.018), pawMat);
      paw.position.set(0, -0.275, 0.02);
      pivot.add(paw);
    }

    // Coda lunga e sinuosa a 2 segmenti
    this.tailBasePivot.position.set(0, 0.09, -0.32);
    this.bodyPivot.add(this.tailBasePivot);

    const tailBase = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.24, 8), bodyMat);
    tailBase.position.set(0, 0.11, -0.02);
    tailBase.rotation.x = -0.18;
    this.tailBasePivot.add(tailBase);

    this.tailTipPivot.position.set(0, 0.22, -0.04);
    this.tailBasePivot.add(this.tailTipPivot);

    const tailTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.19, 4, 8), bodyMat);
    tailTip.position.set(0, 0.1, 0.03);
    tailTip.rotation.x = 0.42;
    this.tailTipPivot.add(tailTip);
  }

  private addEyes(
    parent: THREE.Group,
    offsetX: number,
    y: number,
    z: number,
    radius: number,
    irisColor: number,
    lidMat: THREE.Material
  ) {
    const scleraMat = cachedMat('an_sclera', () => new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.2 }));
    const irisMat = cachedMat(`an_iris|${irisColor}`, () => new THREE.MeshStandardMaterial({ color: irisColor, roughness: 0.2 }));
    const pupilMat = cachedMat('an_pupil', () => new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.12 }));
    let glintMat = animalMatCache.get('__glint_basic') as unknown as THREE.MeshBasicMaterial | undefined;
    if (!glintMat) {
      glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      animalMatCache.set('__glint_basic', glintMat as unknown as THREE.MeshStandardMaterial);
    }
    const scleraGeo = cachedGeo(`an_ew|${radius}`, () => new THREE.SphereGeometry(radius, 8, 6));
    const irisGeo = cachedGeo(`an_iris|${radius}`, () => new THREE.SphereGeometry(radius * 0.72, 8, 6));
    const pupilGeo = cachedGeo(`an_pup|${radius}`, () => new THREE.SphereGeometry(radius * 0.42, 6, 6));
    const glintGeo = cachedGeo(`an_gl|${radius}`, () => new THREE.SphereGeometry(radius * 0.18, 6, 6));
    const lidGeo = cachedGeo(`an_lid|${radius}`, () => new RoundedBoxGeometry(radius * 2.3, radius * 2.0, radius * 0.8, 1, 0.008));

    for (const side of [-1, 1]) {
      const ex = side * offsetX;

      const sclera = new THREE.Mesh(scleraGeo, scleraMat);
      sclera.scale.set(1.08, 0.96, 0.55);
      sclera.position.set(ex, y, z);
      parent.add(sclera);

      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.scale.set(1, 1, 0.45);
      iris.position.set(ex, y, z + radius * 0.42);
      parent.add(iris);

      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.scale.set(this.species === 'cat' ? 0.55 : 1, 1.05, 0.4);
      pupil.position.set(ex, y, z + radius * 0.56);
      parent.add(pupil);

      const glint = new THREE.Mesh(glintGeo, glintMat);
      glint.position.set(ex + radius * 0.24, y + radius * 0.24, z + radius * 0.64);
      parent.add(glint);

      const lid = new THREE.Mesh(lidGeo, lidMat);
      lid.position.set(ex, y + radius * 0.52, z + radius * 0.42);
      lid.scale.y = 0.12;
      parent.add(lid);
      this.eyelids.push(lid);
    }
  }

  private pickTarget() {
    const ang = this.rng() * Math.PI * 2;
    const d = Math.sqrt(this.rng()) * this.radius;
    this.target = { x: this.homeX + Math.cos(ang) * d, z: this.homeZ + Math.sin(ang) * d };
  }

  startle(awayX: number, awayZ: number) {
    this.state = 'flee';
    this.restTimer = 0;
    const len = Math.hypot(awayX, awayZ) || 1;
    const nx = awayX / len, nz = awayZ / len;
    this.target = {
      x: clamp(this.x + nx * 7, this.homeX - this.radius - 1.5, this.homeX + this.radius + 1.5),
      z: clamp(this.z + nz * 7, this.homeZ - this.radius - 1.5, this.homeZ + this.radius + 1.5),
    };
    this.heading = Math.atan2(nx, nz);
  }

  setPos(x: number, z: number, groundY = this.baseGroundY) {
    this.x = x;
    this.z = z;
    this.baseGroundY = groundY;
    this.group.position.set(this.x, this.baseGroundY, this.z);
  }

  update(dt: number, playerX: number, playerZ: number, groundY = this.baseGroundY, animate = true) {
    this.baseGroundY = groundY;
    this.time += dt;
    this.checkTimer -= dt;
    const dx = playerX - this.x, dz = playerZ - this.z;
    const distToPlayer = Math.hypot(dx, dz);

    if (distToPlayer < 5.5) {
      // flee
      this.state = 'flee';
      const ang = Math.atan2(-dx, -dz);
      this.target = { x: this.x + Math.sin(ang) * 7, z: this.z + Math.cos(ang) * 7 };
    } else if (this.state === 'flee') {
      // reached the far point — calm back down
      this.state = 'wander';
      this.pickTarget();
    } else if (this.state === 'sleep') {
      this.restTimer -= dt;
      if (this.restTimer <= 0) { this.state = 'wander'; this.pickTarget(); }
    } else {
      if (this.checkTimer <= 0) {
        this.checkTimer = 2.5 + this.rng() * 3.5;
        if (this.rng() < 0.22) { this.state = 'sleep'; this.restTimer = 3 + this.rng() * 4; }
        else this.pickTarget();
      }
    }

    let speed = 0;
    if (this.state === 'wander' || this.state === 'flee') {
      const ddx = this.target.x - this.x, ddz = this.target.z - this.z;
      const d = Math.hypot(ddx, ddz);
      if (d < 0.8) { this.pickTarget(); }
      else {
        const desired = Math.atan2(ddx, ddz);
        let dh = desired - this.heading;
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        this.heading += dh * damp(7, dt);
        speed = this.state === 'flee' ? this.speed + 1.6 : this.speed * 0.55;
        this.x += Math.sin(this.heading) * speed * dt;
        this.z += Math.cos(this.heading) * speed * dt;
      }
    }

    // keep inside the home bounds
    const bx = clamp(this.x, this.homeX - this.radius - 1.5, this.homeX + this.radius + 1.5);
    const bz = clamp(this.z, this.homeZ - this.radius - 1.5, this.homeZ + this.radius + 1.5);
    if (bx !== this.x) this.x = bx;
    if (bz !== this.z) this.z = bz;

    // ---- PROCEDURAL QUADRUPED ANIMATION ----
    if (animate) {
      this.updateAnimation(dt, speed);
    } else {
      this.group.position.set(this.x, this.baseGroundY, this.z);
      this.group.rotation.y = this.heading;
    }
  }

  private updateAnimation(dt: number, speed: number) {
    const isFlee = this.state === 'flee';
    const isSleep = this.state === 'sleep';
    const animK = damp(10, dt);

    this.sleepBlend = lerp(this.sleepBlend, isSleep ? 1 : 0, damp(5, dt));

    const moving = speed > 0.08;
    if (moving) {
      this.gaitPhase += dt * (isFlee ? 13.5 : 8.2);
    }

    // 1. Zampe: passo diagonale al trotto, galoppo in fuga, ripiegate nel sonno
    const legAmp = moving ? (isFlee ? 0.72 : 0.46) : 0;
    const offsets = isFlee
      ? [0, 0.35, Math.PI, Math.PI + 0.35] // galoppo (anteriori insieme, posteriori insieme)
      : [0, Math.PI, Math.PI, 0];          // trotto diagonale naturale

    this.legPivots.forEach((leg, i) => {
      const walkRot = Math.sin(this.gaitPhase + offsets[i]) * legAmp;
      const sleepRot = i < 2 ? -1.35 : 1.25; // anteriori in avanti, posteriori raccolte
      leg.rotation.x = lerp(leg.rotation.x, lerp(walkRot, sleepRot, this.sleepBlend), animK);
    });

    // 2. Corpo: rimbalzo/beccheggio nella corsa, respiro e abbassamento nel sonno
    const rawBreathe = Math.sin(this.time * (isSleep ? 1.8 : 2.6)) * 0.012;
    const breathe = isSleep ? Math.max(-0.004, rawBreathe) : rawBreathe;
    const bounce = moving ? Math.abs(Math.sin(this.gaitPhase)) * (isFlee ? 0.075 : 0.032) : 0;
    const sleepDrop = this.species === 'dog' ? 0.165 : 0.125;
    const targetY = lerp(this.baseBodyY + bounce, this.baseBodyY - sleepDrop, this.sleepBlend) + breathe;
    this.bodyPivot.position.y = lerp(this.bodyPivot.position.y, targetY, animK);

    const gallopPitch = moving && isFlee ? Math.cos(this.gaitPhase) * 0.12 : 0;
    this.bodyPivot.rotation.x = lerp(this.bodyPivot.rotation.x, gallopPitch, animK);
    this.bodyPivot.rotation.z = lerp(
      this.bodyPivot.rotation.z,
      moving ? Math.sin(this.gaitPhase) * 0.045 : 0,
      animK
    );

    // 3. Testa: guarda leggermente intorno, si abbassa e si appoggia di lato nel sonno
    const lookY = isSleep ? 0.38 : Math.sin(this.time * 0.9) * (moving ? 0.08 : 0.22);
    const lookX = isSleep ? 0.14 : (isFlee ? -0.14 : Math.sin(this.time * 1.3) * 0.05);
    this.headPivot.rotation.y = lerp(this.headPivot.rotation.y, lookY, damp(6, dt));
    this.headPivot.rotation.x = lerp(this.headPivot.rotation.x, lookX, damp(6, dt));
    this.headPivot.position.y = lerp(
      this.headPivot.position.y,
      lerp(this.baseHeadY, this.baseHeadY - 0.05, this.sleepBlend),
      animK
    );

    // 4. Orecchie: indietro in fuga, piccoli scatti da fermo
    const earBack = isFlee ? -0.55 : isSleep ? -0.15 : Math.sin(this.gaitPhase) * (moving ? 0.08 : 0);
    for (const ear of this.earPivots) {
      ear.rotation.x = lerp(ear.rotation.x, earBack, animK);
    }

    // 5. Lingua del cane (visibile in movimento/fuga, ritirata nel sonno)
    if (this.tongue) {
      const pant = (moving || isFlee) && !isSleep ? 1 : 0;
      const pantScale = pant * (0.85 + Math.sin(this.time * 12) * 0.18);
      this.tongue.scale.set(1, 1, Math.max(0.01, pantScale));
      this.tongue.visible = pantScale > 0.05;
    }

    // 6. Coda articolata a 2 segmenti
    const wagSpeed = this.species === 'dog' ? (isFlee ? 6.5 : 8.5) : 3.2;
    const wagAmp = isSleep ? 0.05 : isFlee ? 0.16 : (this.species === 'dog' ? 0.58 : 0.34);
    const wag = Math.sin(this.time * wagSpeed) * wagAmp;

    if (this.species === 'dog') {
      const basePitch = isSleep ? -1.45 : isFlee ? -1.55 : -0.65;
      this.tailBasePivot.rotation.x = lerp(this.tailBasePivot.rotation.x, basePitch, animK);
      this.tailBasePivot.rotation.z = lerp(this.tailBasePivot.rotation.z, wag, animK);
      this.tailTipPivot.rotation.z = lerp(this.tailTipPivot.rotation.z, wag * 0.85, animK);
    } else {
      const basePitch = isSleep ? -1.3 : isFlee ? -0.45 : 0.15;
      this.tailBasePivot.rotation.x = lerp(this.tailBasePivot.rotation.x, basePitch, animK);
      this.tailBasePivot.rotation.z = lerp(this.tailBasePivot.rotation.z, wag, animK);
      this.tailTipPivot.rotation.z = lerp(this.tailTipPivot.rotation.z, -wag * 1.15, animK);
    }

    // 7. Occhi: chiusi nel sonno, battito di ciglia naturale da sveglio
    let lidScale = 0.12;
    if (this.sleepBlend > 0.45) {
      lidScale = 0.96;
    } else {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        if (this.blinkTimer > -0.14) {
          const p = 1 - Math.abs((this.blinkTimer + 0.07) / 0.07);
          lidScale = 0.12 + p * 0.88;
        } else {
          this.blinkTimer = 2.4 + this.rng() * 3.8;
        }
      }
    }
    for (const lid of this.eyelids) {
      lid.scale.y = lidScale;
    }

    // 8. Trasformazione radice
    this.group.position.set(this.x, this.baseGroundY, this.z);
    this.group.rotation.y = this.heading;
  }

  get pos3() {
    this._pos3.set(this.x, this.baseGroundY, this.z);
    return this._pos3;
  }
}