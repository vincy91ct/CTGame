import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { pick, damp, lerp } from '../utils';

// ============================================================================
// PROCEDURAL PEDESTRIAN TEXTURES (CACHED)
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

/** Tessuto neutro per maglie/camicie (tinto dal colore del materiale) */
function getShirtTex(striped: boolean): THREE.CanvasTexture {
  return getPedTex(striped ? 'ped_shirt_striped' : 'ped_shirt_plain', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#eceef2';
    ctx.fillRect(0, 0, w, h);

    if (striped) {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      for (let y = 0; y < h; y += 28) {
        ctx.fillRect(0, y, w, 10);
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
// PEDESTRIAN CLASS
// ============================================================================

/** Sidewalk-ring walker with articulated human rig & fall/knockdown behavior */
export class Pedestrian {
  group = new THREE.Group();
  x = 0; z = 0; heading = 0;
  private homeX: number; private homeZ: number;
  private ring: number;
  private waypoints: Array<{ x: number; z: number }> = [];
  private targetIdx = 0;
  private speed = 1.8;
  private rng: () => number;

  state: 'walk' | 'fall' | 'rest' = 'walk';
  private fallTimer = 0;
  private restTimer = 0;
  private fallVel = { x: 0, z: 0 };
  private fallTilt = 0;
  private fallRoll = 0;
  private fallDur = 2.6;
  private bobT = 0;
  private time = 0;
  private blinkTimer = 3.0;
  private fallCooldown = 0;
  private bodyMat: THREE.MeshStandardMaterial;
  private headMat: THREE.MeshStandardMaterial;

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

  constructor(homeX: number, homeZ: number, rng: () => number, ring = 17.6) {
    this.x = homeX; this.z = homeZ;
    this.homeX = homeX; this.homeZ = homeZ; this.rng = rng; this.ring = ring;
    this.speed = 1.55 + rng() * 0.9;
    this.blinkTimer = 1.4 + rng() * 3.8;
    this.waypoints = [
      { x: homeX, z: homeZ - ring },
      { x: homeX + ring, z: homeZ },
      { x: homeX, z: homeZ + ring },
      { x: homeX - ring, z: homeZ },
    ];
    this.targetIdx = Math.floor(rng() * 4);

    // Palette abbigliamento civile (distinta dal blu/rosso del player)
    const bodyColors = [0xf0c040, 0x5ab8b8, 0xe27494, 0x7dc262, 0xb48cd8, 0xf29f68, 0xded9cf, 0x4b749f];
    const pantsColors = [0x2f3c4f, 0x262930, 0x6b5b49, 0x434d59, 0x8f7c64];
    const skinColors = [0xf0c9a0, 0xd9a879, 0xa8704a, 0xf5d7b3];
    const hairColors = [0x221a15, 0x4a3222, 0x7c5434, 0xc8a468, 0x6f737a, 0x16161a];
    const shoeColors = [0x282c34, 0xdcdad2, 0x5c3c28, 0x3b4d63];

    const fabricBump = getPedFabricBump();
    const striped = rng() < 0.35;
    const shortSleeves = rng() < 0.55;
    const hasGlasses = rng() < 0.25;
    const accessory = pick(rng, ['none', 'none', 'backpack', 'tote'] as const);
    const hairStyle = pick(rng, ['short', 'bob', 'bun', 'cap', 'sunhat'] as const);

    this.bodyMat = new THREE.MeshStandardMaterial({
      color: pick(rng, bodyColors),
      map: getShirtTex(striped),
      bumpMap: fabricBump,
      bumpScale: 0.01,
      roughness: 0.72,
    });
    this.headMat = new THREE.MeshStandardMaterial({
      color: pick(rng, skinColors),
      map: getNeutralSkinTex(),
      roughness: 0.54,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: pick(rng, pantsColors),
      map: getTrousersTex(),
      bumpMap: fabricBump,
      bumpScale: 0.012,
      roughness: 0.82,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: pick(rng, hairColors),
      roughness: 0.84,
    });
    const shoeMat = new THREE.MeshStandardMaterial({ color: pick(rng, shoeColors), roughness: 0.7 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.76 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x2b221c, roughness: 0.55 });

    // Leggera varietà di statura e corporatura
    const scaleY = 1.08 + rng() * 0.1;
    const scaleXZ = 1.04 + rng() * 0.1;
    const rigRoot = new THREE.Group();
    rigRoot.scale.set(scaleXZ, scaleY, scaleXZ);
    this.group.add(rigRoot);

    // ---- PELVIS ----
    this.pelvisPivot.position.set(0, 0.98, 0);
    rigRoot.add(this.pelvisPivot);

    const pelvis = new THREE.Mesh(new RoundedBoxGeometry(0.48, 0.2, 0.3, 2, 0.08), pantsMat);
    pelvis.position.y = -0.02;
    this.pelvisPivot.add(pelvis);

    const belt = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.06, 0.32, 2, 0.02), beltMat);
    belt.position.y = 0.075;
    this.pelvisPivot.add(belt);

    // ---- TORSO ----
    this.torsoPivot.position.set(0, 0.09, 0);
    this.pelvisPivot.add(this.torsoPivot);

    const torso = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.54, 0.31, 2, 0.1), this.bodyMat);
    torso.position.set(0, 0.27, 0);
    this.torsoPivot.add(torso);

    // Zainetto o borsa a tracolla
    if (accessory === 'backpack') {
      const bagMat = new THREE.MeshStandardMaterial({
        color: pick(rng, [0x2f3948, 0x7c4632, 0x3b5c49, 0x4a4652]),
        roughness: 0.76,
      });
      const pack = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.42, 0.16, 2, 0.06), bagMat);
      pack.position.set(0, 0.29, -0.21);
      this.torsoPivot.add(pack);

      const frontPocket = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.18, 0.06, 2, 0.025), bagMat);
      frontPocket.position.set(0, 0.2, -0.29);
      this.torsoPivot.add(frontPocket);
    } else if (accessory === 'tote') {
      const toteMat = new THREE.MeshStandardMaterial({
        color: pick(rng, [0xd8c8a8, 0x9e4b4b, 0x3e5266, 0x6b7c54]),
        roughness: 0.8,
      });
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.016, 6, 16), toteMat);
      strap.position.set(0.05, 0.28, 0);
      strap.rotation.y = Math.PI / 2;
      strap.rotation.x = 0.38;
      this.torsoPivot.add(strap);

      const bag = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.28, 0.28, 2, 0.03), toteMat);
      bag.position.set(0.32, 0.04, -0.02);
      this.torsoPivot.add(bag);
    }

    // ---- COLLO E TESTA ----
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.15, 10), this.headMat);
    neck.position.set(0, 0.59, 0.01);
    this.torsoPivot.add(neck);

    this.headPivot.position.set(0, 0.67, 0.015);
    this.torsoPivot.add(this.headPivot);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 14), this.headMat);
    skull.scale.set(0.94, 1.06, 1.0);
    skull.position.set(0, 0.18, 0);
    this.headPivot.add(skull);

    const jaw = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.13, 0.22, 2, 0.06), this.headMat);
    jaw.position.set(0, 0.06, 0.045);
    this.headPivot.add(jaw);

    // Orecchie e naso
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), this.headMat);
      ear.scale.set(0.45, 1.05, 0.7);
      ear.position.set(side * 0.215, 0.175, -0.01);
      this.headPivot.add(ear);
    }

    const nose = new THREE.Mesh(new RoundedBoxGeometry(0.046, 0.08, 0.065, 2, 0.02), this.headMat);
    nose.position.set(0, 0.16, 0.225);
    nose.rotation.x = -0.16;
    this.headPivot.add(nose);

    // Occhi + battito di ciglia + sopracciglia
    const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.22 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x121418, roughness: 0.15 });
    for (const side of [-1, 1]) {
      const ex = side * 0.082;
      const ey = 0.2;
      const ez = 0.198;

      const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.031, 8, 8), scleraMat);
      eyeWhite.scale.set(1.1, 0.84, 0.5);
      eyeWhite.position.set(ex, ey, ez);
      this.headPivot.add(eyeWhite);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), pupilMat);
      pupil.scale.set(1, 1, 0.4);
      pupil.position.set(ex, ey, ez + 0.016);
      this.headPivot.add(pupil);

      const lid = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.056, 0.028, 1, 0.01), this.headMat);
      lid.position.set(ex, ey + 0.015, ez + 0.012);
      lid.scale.y = 0.14;
      this.headPivot.add(lid);
      this.eyelids.push(lid);

      const brow = new THREE.Mesh(new RoundedBoxGeometry(0.082, 0.02, 0.026, 1, 0.008), hairMat);
      brow.position.set(ex, ey + 0.05, ez + 0.01);
      this.headPivot.add(brow);
    }

    // Occhiali opzionali
    if (hasGlasses) {
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.25, metalness: 0.65 });
      for (const side of [-1, 1]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.009, 6, 12), glassMat);
        rim.position.set(side * 0.082, 0.2, 0.228);
        this.headPivot.add(rim);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.014), glassMat);
      bridge.position.set(0, 0.205, 0.228);
      this.headPivot.add(bridge);
    }

    // Bocca
    const mouthMat = new THREE.MeshStandardMaterial({ color: 0xa8645a, roughness: 0.65 });
    const mouth = new THREE.Mesh(new RoundedBoxGeometry(0.095, 0.02, 0.022, 1, 0.008), mouthMat);
    mouth.position.set(0, 0.08, 0.21);
    this.headPivot.add(mouth);

    // Capelli / copricapo
    const baseHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.242, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      hairMat
    );
    baseHair.scale.set(0.96, 1.02, 1.02);
    baseHair.position.set(0, 0.2, -0.015);
    this.headPivot.add(baseHair);

    if (hairStyle === 'bob') {
      const backHair = new THREE.Mesh(new RoundedBoxGeometry(0.45, 0.28, 0.34, 2, 0.1), hairMat);
      backHair.position.set(0, 0.14, -0.08);
      this.headPivot.add(backHair);
    } else if (hairStyle === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), hairMat);
      bun.position.set(0, 0.34, -0.18);
      this.headPivot.add(bun);
    } else if (hairStyle === 'cap') {
      const capMat = new THREE.MeshStandardMaterial({
        color: pick(rng, [0x2f547a, 0x3b6e52, 0xd49638, 0x343840]),
        roughness: 0.65,
      });
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.252, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
        capMat
      );
      dome.position.set(0, 0.225, -0.005);
      this.headPivot.add(dome);

      const brim = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.03, 0.24, 2, 0.012), capMat);
      brim.position.set(0, 0.26, 0.23);
      brim.rotation.x = 0.08;
      this.headPivot.add(brim);
    } else if (hairStyle === 'sunhat') {
      const hatMat = new THREE.MeshStandardMaterial({ color: 0xdec492, roughness: 0.82 });
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.14, 14), hatMat);
      crown.position.set(0, 0.34, -0.01);
      this.headPivot.add(crown);

      const wideBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.4, 0.025, 16), hatMat);
      wideBrim.position.set(0, 0.275, -0.01);
      this.headPivot.add(wideBrim);
    }

    // ---- BRACCIA ARTICOLATE (sinistra = +X, destra = -X) ----
    const buildArm = (shoulder: THREE.Group, elbow: THREE.Group, side: 1 | -1) => {
      shoulder.position.set(side * 0.32, 0.47, 0);
      this.torsoPivot.add(shoulder);

      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.098, 10, 8), this.bodyMat);
      shoulder.add(deltoid);

      if (shortSleeves) {
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.078, 0.18, 10), this.bodyMat);
        sleeve.position.y = -0.1;
        shoulder.add(sleeve);

        const upperSkin = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.14, 4, 8), this.headMat);
        upperSkin.position.y = -0.22;
        shoulder.add(upperSkin);
      } else {
        const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.21, 4, 10), this.bodyMat);
        upper.position.y = -0.16;
        shoulder.add(upper);
      }

      elbow.position.set(0, -0.3, 0);
      shoulder.add(elbow);

      const foreMat = shortSleeves ? this.headMat : this.bodyMat;
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.23, 8), foreMat);
      forearm.position.y = -0.12;
      elbow.add(forearm);

      const hand = new THREE.Mesh(new RoundedBoxGeometry(0.068, 0.095, 0.082, 2, 0.022), this.headMat);
      hand.position.y = -0.275;
      elbow.add(hand);
    };

    buildArm(this.leftShoulder, this.leftElbow, 1);
    buildArm(this.rightShoulder, this.rightElbow, -1);

    // ---- GAMBE ARTICOLATE ----
    const buildLeg = (hip: THREE.Group, knee: THREE.Group, side: 1 | -1) => {
      hip.position.set(side * 0.135, -0.06, 0);
      this.pelvisPivot.add(hip);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.102, 0.29, 4, 10), pantsMat);
      thigh.position.y = -0.2;
      hip.add(thigh);

      knee.position.set(0, -0.42, 0);
      hip.add(knee);

      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 8), pantsMat);
      knee.add(kneeCap);

      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.068, 0.35, 8), pantsMat);
      calf.position.y = -0.19;
      knee.add(calf);

      const shoe = new THREE.Mesh(new RoundedBoxGeometry(0.132, 0.082, 0.25, 2, 0.03), shoeMat);
      shoe.position.set(0, -0.4, 0.035);
      knee.add(shoe);

      const sole = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.035, 0.27, 2, 0.014), soleMat);
      sole.position.set(0, -0.445, 0.04);
      knee.add(sole);
    };

    buildLeg(this.leftHip, this.leftKnee, 1);
    buildLeg(this.rightHip, this.rightKnee, -1);

    rigRoot.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    this.group.rotation.order = 'YXZ';
    this.group.position.set(homeX, 0, homeZ);
  }

  get inFall() { return this.state === 'fall'; }

  knock(vx: number, vz: number) {
    if (this.state === 'fall' || this.fallCooldown > 0) return;
    this.state = 'fall';
    this.fallCooldown = 4;
    this.fallTimer = this.fallDur;
    this.fallVel.x = vx * (0.42 + Math.random() * 0.25);
    this.fallVel.z = vz * (0.42 + Math.random() * 0.25);
    this.fallRoll = (this.rng() - 0.5) * 0.65;
    const ang = Math.atan2(this.fallVel.x, this.fallVel.z);
    this.heading = ang;
    this.group.rotation.y = ang;
  }

  update(dt: number) {
    this.time += dt;
    this.fallCooldown = Math.max(0, this.fallCooldown - dt);

    if (this.state === 'fall') {
      this.fallTimer -= dt;
      this.x += this.fallVel.x * dt;
      this.z += this.fallVel.z * dt;
      this.fallVel.x *= Math.exp(-3.2 * dt);
      this.fallVel.z *= Math.exp(-3.2 * dt);
      this.fallTilt = Math.min(1.42, this.fallTilt + dt * 4.5);
      if (this.fallTimer <= 0) {
        this.state = 'rest';
        this.restTimer = 1.6 + this.rng() * 1.4;
        this.fallTilt = 1.42;
      }
      this.applyPose(dt);
      return;
    }

    if (this.state === 'rest') {
      this.restTimer -= dt;
      this.fallTilt = Math.max(0, this.fallTilt - dt * 2.2);
      if (this.restTimer <= 0) this.state = 'walk';
      this.applyPose(dt);
      return;
    }

    // walking
    const wp = this.waypoints[this.targetIdx];
    const dx = wp.x - this.x, dz = wp.z - this.z;
    const d = Math.hypot(dx, dz);
    if (d < 1.4) {
      this.targetIdx = (this.targetIdx + 1) % this.waypoints.length;
      this.applyPose(dt);
      return;
    }
    const targetHeading = Math.atan2(dx, dz);
    let dh = targetHeading - this.heading;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    this.heading += dh * damp(6, dt);

    const v = this.speed;
    this.x += Math.sin(this.heading) * v * dt;
    this.z += Math.cos(this.heading) * v * dt;

    // bob / stride phase
    this.bobT += dt * (4.5 + v * 1.35);
    this.applyPose(dt);
  }

  private applyPose(dt: number) {
    const k = damp(11, dt);
    const tiltFrac = this.fallTilt / 1.42;

    if (this.state === 'walk') {
      const s = Math.sin(this.bobT);
      const c = Math.cos(this.bobT);

      // Bacino: rimbalzo leggero del passo + rotazione fianchi
      const bounce = Math.abs(s) * 0.036;
      this.pelvisPivot.position.y = lerp(this.pelvisPivot.position.y, 0.98 + bounce, k);
      this.pelvisPivot.rotation.y = lerp(this.pelvisPivot.rotation.y, -s * 0.12, k);

      // Gambe: passo naturale con ginocchia piegate
      const hipAmp = 0.46;
      this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, -s * hipAmp, k);
      this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, s * hipAmp, k);
      this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, Math.max(0, c) * 0.62 + 0.05, k);
      this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, Math.max(0, -c) * 0.62 + 0.05, k);

      // Busto: leggera contro-torsione
      const torsoTwist = s * 0.13;
      this.torsoPivot.rotation.x = lerp(this.torsoPivot.rotation.x, 0.03, k);
      this.torsoPivot.rotation.y = lerp(this.torsoPivot.rotation.y, torsoTwist, k);

      // Braccia: contro-oscillazione rilassata
      const armAmp = 0.36;
      this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, s * armAmp, k);
      this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, -s * armAmp, k);
      this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, 0.06, k);
      this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, -0.06, k);
      this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, -0.15 - Math.max(0, -s) * 0.28, k);
      this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, -0.15 - Math.max(0, s) * 0.28, k);

      // Testa: guarda leggermente intorno mentre passeggia
      const lookY = Math.sin(this.time * 0.65) * 0.14;
      this.headPivot.rotation.y = lerp(this.headPivot.rotation.y, lookY - torsoTwist * 0.5, damp(6, dt));
      this.headPivot.rotation.x = lerp(this.headPivot.rotation.x, Math.sin(this.time * 1.1) * 0.03, damp(6, dt));
    } else {
      // Fall / Rest: posa scomposta a terra che rientra gradualmente al rialzarsi
      this.pelvisPivot.position.y = lerp(this.pelvisPivot.position.y, 0.98, k);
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
    const groundY = lerp(0, 0.16, tiltFrac);
    this.group.position.set(this.x, groundY, this.z);
    this.group.rotation.y = this.heading;
    this.group.rotation.x = this.fallTilt;
    this.group.rotation.z = this.fallRoll * tiltFrac;
  }

  get pos3() { return new THREE.Vector3(this.x, 0, this.z); }
}