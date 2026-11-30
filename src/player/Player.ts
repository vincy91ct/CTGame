import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from '../config';
import { clamp, damp, lerp } from '../utils';

export interface PlayerCollisionInfo {
  colliders: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }>;
  circles: Array<{ x: number; z: number; r: number }>;
  bounds: { xMin: number; xMax: number; zMin: number; zMax: number };
  onRoad: (x: number, z: number) => boolean;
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

/** Trama tessuto per giacca urbana */
function getJacketFabricTex(): THREE.CanvasTexture {
  return getPlayerTex('player_jacket', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2b5fb8';
    ctx.fillRect(0, 0, w, h);

    // Intreccio diagonale del tessuto
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let i = -h; i < w + h; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(10,20,40,0.12)';
    for (let i = -h; i < w + h; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, h);
      ctx.lineTo(i + h, 0);
      ctx.stroke();
    }

    // Leggera sfumatura verticale
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(255,255,255,0.08)');
    grad.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}

/** Bump map generica per tessuti */
function getFabricBumpTex(): THREE.CanvasTexture {
  return getPlayerTex(
    'player_fabric_bump',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) {
        for (let x = 0; x < w; x += 4) {
          ctx.fillStyle = (x + y) % 8 === 0 ? '#9c9c9c' : '#686868';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    },
    false
  );
}

/** Denim per i pantaloni */
function getDenimTex(): THREE.CanvasTexture {
  return getPlayerTex('player_denim', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2c3d55';
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(200,220,245,0.07)' : 'rgba(12,18,28,0.12)';
      ctx.fillRect(0, y, w, 1.5);
    }
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = 'rgba(180,205,235,0.04)';
      ctx.fillRect(x, 0, 1, h);
    }
    // Cucitura laterale chiara
    ctx.strokeStyle = 'rgba(218,176,104,0.45)';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();
  });
}

/** Texture pelle calda con leggere variazioni naturali */
function getSkinTex(): THREE.CanvasTexture {
  return getPlayerTex('player_skin', 256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#f0c29a');
    grad.addColorStop(0.55, '#e8b488');
    grad.addColorStop(1, '#dba174');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 1800; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,235,215,0.06)' : 'rgba(165,98,66,0.06)';
      ctx.fillRect(x, y, 2, 2);
    }
  });
}

/** Texture cappellino con cuciture a spicchi */
function getCapTex(): THREE.CanvasTexture {
  return getPlayerTex('player_cap', 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#cf3e3e';
    ctx.fillRect(0, 0, w, h);

    // Cuciture verticali dei pannelli
    ctx.strokeStyle = 'rgba(70,12,12,0.35)';
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += w / 6) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Fascia interna inferiore leggermente più scura
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, h - 14, w, 14);
  });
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

  private bodyMat: THREE.MeshStandardMaterial;
  private headMesh: THREE.Mesh;

  /** pistol — a view-model; points along +z of the gun group */
  private gunGroup = new THREE.Group();
  private gunMuzzle = new THREE.Object3D();
  private gunAttachedToBody = true;

  /** body parts — hidden in first-person so the player renders as the camera */
  private bodyMeshes: THREE.Object3D[] = [];

  /** articulated human rig pivots */
  private pelvisPivot = new THREE.Group();
  private torsoPivot = new THREE.Group();
  private headPivot = new THREE.Group();
  private leftShoulder = new THREE.Group();
  private leftElbow = new THREE.Group();
  private rightShoulder = new THREE.Group();
  private rightElbow = new THREE.Group();
  private rightHand = new THREE.Group();
  private leftHip = new THREE.Group();
  private leftKnee = new THREE.Group();
  private rightHip = new THREE.Group();
  private rightKnee = new THREE.Group();
  private eyelids: THREE.Mesh[] = [];

  /** animation state */
  private walkPhase = 0;
  private aimBlend = 0;
  private blinkTimer = 3.2;

  /** when set, movement runs relative to the camera yaw (shooter modes) */
  private cameraRelativeYaw: number | null = null;
  /** when set, the facing heading follows this direction (shooter modes) */
  private headingOverride: number | null = null;

  constructor() {
    this.group = new THREE.Group();

    const fabricBump = getFabricBumpTex();
    this.bodyMat = new THREE.MeshStandardMaterial({
      map: getJacketFabricTex(),
      bumpMap: fabricBump,
      bumpScale: 0.012,
      roughness: 0.68,
    });
    const shirtMat = new THREE.MeshStandardMaterial({
      color: 0xe6e9ef,
      bumpMap: fabricBump,
      bumpScale: 0.008,
      roughness: 0.78,
    });
    const denimMat = new THREE.MeshStandardMaterial({
      map: getDenimTex(),
      bumpMap: fabricBump,
      bumpScale: 0.015,
      roughness: 0.82,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      map: getSkinTex(),
      roughness: 0.52,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x261d18,
      roughness: 0.82,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x231d1a,
      roughness: 0.48,
      metalness: 0.12,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xd0d6de,
      roughness: 0.25,
      metalness: 0.85,
    });
    const shoeUpperMat = new THREE.MeshStandardMaterial({
      color: 0x2a2f3a,
      roughness: 0.65,
    });
    const shoeSoleMat = new THREE.MeshStandardMaterial({
      color: 0xeae8e1,
      roughness: 0.72,
    });
    const capMat = new THREE.MeshStandardMaterial({
      map: getCapTex(),
      bumpMap: fabricBump,
      bumpScale: 0.01,
      roughness: 0.62,
    });
    const brimMat = new THREE.MeshStandardMaterial({
      color: 0x1f2835,
      roughness: 0.65,
    });

    // ---- ROOT RIG (pelvis at y = 1.02) ----
    const bodyRoot = new THREE.Group();
    this.group.add(bodyRoot);
    this.bodyMeshes.push(bodyRoot);

    this.pelvisPivot.position.set(0, 1.02, 0);
    bodyRoot.add(this.pelvisPivot);

    // Bacino / fianchi
    const pelvisMesh = new THREE.Mesh(new RoundedBoxGeometry(0.54, 0.22, 0.34, 3, 0.09), denimMat);
    pelvisMesh.position.y = -0.02;
    this.pelvisPivot.add(pelvisMesh);

    // Cintura + fibbia metallica
    const belt = new THREE.Mesh(new RoundedBoxGeometry(0.57, 0.075, 0.37, 2, 0.03), leatherMat);
    belt.position.y = 0.08;
    this.pelvisPivot.add(belt);

    const buckle = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.085, 0.04, 1, 0.015), metalMat);
    buckle.position.set(0, 0.08, 0.185);
    this.pelvisPivot.add(buckle);

    // ---- TORSO (attached to pelvis) ----
    this.torsoPivot.position.set(0, 0.11, 0);
    this.pelvisPivot.add(this.torsoPivot);

    // Maglietta interna visibile al centro
    const innerShirt = new THREE.Mesh(new RoundedBoxGeometry(0.54, 0.56, 0.33, 3, 0.1), shirtMat);
    innerShirt.position.set(0, 0.28, 0.01);
    this.torsoPivot.add(innerShirt);

    // Giacca aperta (dorso + due pannelli frontali con risvolti)
    const jacketBack = new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.58, 0.24, 3, 0.1), this.bodyMat);
    jacketBack.position.set(0, 0.28, -0.06);
    this.torsoPivot.add(jacketBack);

    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.58, 0.22, 3, 0.07), this.bodyMat);
      lapel.position.set(side * 0.2, 0.28, 0.07);
      this.torsoPivot.add(lapel);

      // Tasca laterale giacca
      const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.12, 0.04, 1, 0.015), this.bodyMat);
      pocket.position.set(side * 0.21, 0.13, 0.175);
      this.torsoPivot.add(pocket);
    }

    // Colletto della giacca
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.11, 14, 1, true), this.bodyMat);
    collar.position.set(0, 0.58, -0.01);
    this.torsoPivot.add(collar);

    // ---- COLLO E TESTA ----
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.16, 12), skinMat);
    neck.position.set(0, 0.64, 0.01);
    this.torsoPivot.add(neck);

    this.headPivot.position.set(0, 0.72, 0.02);
    this.torsoPivot.add(this.headPivot);

    // Cranio leggermente ovale + mascella
    this.headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.25, 22, 18), skinMat);
    this.headMesh.scale.set(0.94, 1.08, 1.0);
    this.headMesh.position.set(0, 0.2, 0);
    this.headPivot.add(this.headMesh);

    const jaw = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.15, 0.24, 3, 0.07), skinMat);
    jaw.position.set(0, 0.07, 0.05);
    this.headPivot.add(jaw);

    // Orecchie
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), skinMat);
      ear.scale.set(0.45, 1.05, 0.75);
      ear.position.set(side * 0.235, 0.19, -0.01);
      this.headPivot.add(ear);
    }

    // Naso
    const nose = new THREE.Mesh(new RoundedBoxGeometry(0.052, 0.095, 0.075, 2, 0.024), skinMat);
    nose.position.set(0, 0.175, 0.245);
    nose.rotation.x = -0.18;
    this.headPivot.add(nose);

    // Occhi (sclera + iride + pupilla + punto luce + palpebra)
    const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf7f8fa, roughness: 0.2 });
    const irisMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.25 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.15 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    for (const side of [-1, 1]) {
      const ex = side * 0.09;
      const ey = 0.22;
      const ez = 0.215;

      const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), scleraMat);
      eyeWhite.scale.set(1.15, 0.85, 0.55);
      eyeWhite.position.set(ex, ey, ez);
      this.headPivot.add(eyeWhite);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), irisMat);
      iris.scale.set(1, 1, 0.45);
      iris.position.set(ex, ey, ez + 0.015);
      this.headPivot.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), pupilMat);
      pupil.scale.set(1, 1, 0.4);
      pupil.position.set(ex, ey, ez + 0.021);
      this.headPivot.add(pupil);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 6), glintMat);
      glint.position.set(ex + 0.008, ey + 0.008, ez + 0.024);
      this.headPivot.add(glint);

      // Palpebra (usata per il battito di ciglia)
      const lid = new THREE.Mesh(new RoundedBoxGeometry(0.085, 0.065, 0.03, 1, 0.01), skinMat);
      lid.position.set(ex, ey + 0.018, ez + 0.014);
      lid.scale.y = 0.15;
      this.headPivot.add(lid);
      this.eyelids.push(lid);

      // Sopracciglio
      const brow = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.024, 0.03, 1, 0.01), hairMat);
      brow.position.set(ex, ey + 0.056, ez + 0.012);
      brow.rotation.z = -side * 0.08;
      this.headPivot.add(brow);
    }

    // Bocca (espressione decisa ma naturale)
    const mouthMat = new THREE.MeshStandardMaterial({ color: 0xa66356, roughness: 0.65 });
    const mouth = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.022, 0.025, 1, 0.01), mouthMat);
    mouth.position.set(0, 0.09, 0.228);
    this.headPivot.add(mouth);

    // Capelli visibili ai lati e dietro la nuca
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.258, 16, 12, 0, Math.PI * 2, 0.25, 1.8), hairMat);
    hairBack.scale.set(0.96, 1.02, 1.02);
    hairBack.position.set(0, 0.22, -0.025);
    this.headPivot.add(hairBack);

    for (const side of [-1, 1]) {
      const sideburn = new THREE.Mesh(new RoundedBoxGeometry(0.045, 0.11, 0.075, 1, 0.015), hairMat);
      sideburn.position.set(side * 0.222, 0.22, 0.055);
      this.headPivot.add(sideburn);
    }

    // Cappellino da baseball rosso (identità del protagonista)
    const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.268, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), capMat);
    capDome.scale.set(0.98, 0.92, 1.04);
    capDome.position.set(0, 0.255, -0.005);
    capDome.rotation.x = -0.08;
    this.headPivot.add(capDome);

    const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), brimMat);
    capButton.position.set(0, 0.5, -0.02);
    this.headPivot.add(capButton);

    const brim = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.036, 0.28, 2, 0.016), brimMat);
    brim.position.set(0, 0.295, 0.255);
    brim.rotation.x = 0.08;
    this.headPivot.add(brim);

    // ---- BRACCIA ARTICOLATE (sinistra = +X, destra = -X) ----
    const buildArm = (
      shoulderPivot: THREE.Group,
      elbowPivot: THREE.Group,
      side: 1 | -1,
      handPivot?: THREE.Group
    ) => {
      shoulderPivot.position.set(side * 0.365, 0.51, 0);
      this.torsoPivot.add(shoulderPivot);

      // Spalla arrotondata (deltoide)
      const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), this.bodyMat);
      shoulderPivot.add(shoulderCap);

      // Braccio superiore (manica giacca)
      const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.22, 6, 12), this.bodyMat);
      upperArm.position.y = -0.17;
      shoulderPivot.add(upperArm);

      // Gomito
      elbowPivot.position.set(0, -0.32, 0);
      shoulderPivot.add(elbowPivot);

      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), this.bodyMat);
      elbowPivot.add(elbowCap);

      // Avambraccio (manica arrotolata + polso scoperto)
      const sleeveFore = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.074, 0.14, 12), this.bodyMat);
      sleeveFore.position.y = -0.07;
      elbowPivot.add(sleeveFore);

      const forearmSkin = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.14, 6, 10), skinMat);
      forearmSkin.position.y = -0.2;
      elbowPivot.add(forearmSkin);

      // Orologio sul polso sinistro (+X)
      if (side === 1) {
        const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.036, 12), leatherMat);
        watchBand.position.y = -0.26;
        elbowPivot.add(watchBand);

        const watchFace = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 12), metalMat);
        watchFace.rotation.z = Math.PI / 2;
        watchFace.position.set(0.062, -0.26, 0.01);
        elbowPivot.add(watchFace);
      }

      // Mano scolpita (palmo + dita + pollice)
      const hand = handPivot ?? new THREE.Group();
      hand.position.set(0, -0.32, 0);
      elbowPivot.add(hand);

      const palm = new THREE.Mesh(new RoundedBoxGeometry(0.072, 0.11, 0.095, 2, 0.024), skinMat);
      palm.position.y = -0.03;
      hand.add(palm);

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.045, 4, 6), skinMat);
      thumb.position.set(-side * 0.038, -0.015, 0.042);
      thumb.rotation.x = 0.55;
      thumb.rotation.z = side * 0.35;
      hand.add(thumb);
    };

    buildArm(this.leftShoulder, this.leftElbow, 1);
    buildArm(this.rightShoulder, this.rightElbow, -1, this.rightHand);

    // ---- GAMBE ARTICOLATE (sinistra = +X, destra = -X) ----
    const buildLeg = (hipPivot: THREE.Group, kneePivot: THREE.Group, side: 1 | -1) => {
      hipPivot.position.set(side * 0.155, -0.06, 0);
      this.pelvisPivot.add(hipPivot);

      // Coscia
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.32, 6, 12), denimMat);
      thigh.position.y = -0.22;
      hipPivot.add(thigh);

      // Ginocchio
      kneePivot.position.set(0, -0.46, 0);
      hipPivot.add(kneePivot);

      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.102, 10, 8), denimMat);
      kneePivot.add(kneeCap);

      // Polpaccio
      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.078, 0.38, 12), denimMat);
      calf.position.y = -0.21;
      kneePivot.add(calf);

      // Scarpa da ginnastica (tomaia + suola bianca + punta)
      const shoeGroup = new THREE.Group();
      shoeGroup.position.set(0, -0.44, 0.045);
      kneePivot.add(shoeGroup);

      const sole = new THREE.Mesh(new RoundedBoxGeometry(0.155, 0.048, 0.31, 2, 0.02), shoeSoleMat);
      sole.position.y = -0.035;
      shoeGroup.add(sole);

      const upper = new THREE.Mesh(new RoundedBoxGeometry(0.142, 0.09, 0.27, 2, 0.035), shoeUpperMat);
      upper.position.set(0, 0.022, -0.01);
      shoeGroup.add(upper);

      const toeCap = new THREE.Mesh(new RoundedBoxGeometry(0.132, 0.055, 0.09, 2, 0.025), shoeSoleMat);
      toeCap.position.set(0, 0.005, 0.115);
      shoeGroup.add(toeCap);
    };

    buildLeg(this.leftHip, this.leftKnee, 1);
    buildLeg(this.rightHip, this.rightKnee, -1);

    // Ombre su tutte le mesh del personaggio
    bodyRoot.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    // ---- pistol: built around the gun group origin (+z forward) ----
    this.buildGun();
    this.attachGunToBody();

    this.group.position.set(0, 0, 0);
    this.group.scale.setScalar(1.22);
  }

  private buildGun() {
    const slideMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.32, metalness: 0.65 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.58, metalness: 0.25 });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x8f96a2, roughness: 0.26, metalness: 0.85 });

    // Impugnatura sagomata
    const grip = new THREE.Mesh(new RoundedBoxGeometry(0.135, 0.29, 0.19, 2, 0.03), frameMat);
    grip.position.set(0, -0.09, -0.05);
    grip.rotation.x = 0.28;
    this.gunGroup.add(grip);

    // Fusto inferiore
    const lowerFrame = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.09, 0.64, 2, 0.02), frameMat);
    lowerFrame.position.set(0, 0.01, 0.29);
    this.gunGroup.add(lowerFrame);

    // Carrello superiore metallico
    const slide = new THREE.Mesh(new RoundedBoxGeometry(0.145, 0.13, 0.72, 2, 0.025), slideMat);
    slide.position.set(0, 0.085, 0.34);
    this.gunGroup.add(slide);

    // Canna interna sporgente
    const barrelTip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 10), barrelMat);
    barrelTip.rotation.x = Math.PI / 2;
    barrelTip.position.set(0, 0.075, 0.72);
    this.gunGroup.add(barrelTip);

    // Ponticello grilletto
    const guard = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.09, 0.18, 1, 0.015), frameMat);
    guard.position.set(0, -0.06, 0.16);
    this.gunGroup.add(guard);

    // Mirino luminoso anteriore e tacca posteriore
    const sightMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      roughness: 0.35,
      emissive: 0xffaa22,
      emissiveIntensity: 0.5,
    });
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.055, 0.07), sightMat);
    frontSight.position.set(0, 0.165, 0.64);
    this.gunGroup.add(frontSight);

    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.045, 0.05), slideMat);
    rearSight.position.set(0, 0.16, 0.05);
    this.gunGroup.add(rearSight);

    this.gunMuzzle.position.set(0, 0.075, 0.78);
    this.gunGroup.add(this.gunMuzzle);
  }

  /** gun as part of the body (top-down / third-person) — parented to right hand */
  attachGunToBody() {
    this.gunAttachedToBody = true;
    this.rightHand.add(this.gunGroup);
    // Quando il braccio destro mira in avanti (shoulder.rotation.x = -PI/2),
    // l'asse -Y della mano punta verso +Z e +Z della mano punta verso +Y.
    this.gunGroup.scale.setScalar(0.72);
    this.gunGroup.position.set(0, -0.07, 0.03);
    this.gunGroup.rotation.set(Math.PI / 2, 0, 0);
  }

  /** gun as a first-person view-model, parented to the camera */
  attachGunToCamera(camera: THREE.Camera) {
    this.gunAttachedToBody = false;
    camera.add(this.gunGroup);
    this.gunGroup.scale.setScalar(0.3);
    this.gunGroup.position.set(0.34, -0.28, -0.86);
    this.gunGroup.rotation.set(0.05, Math.PI, 0);
  }

  /** world position of the muzzle tip */
  muzzleWorld(target: THREE.Vector3): THREE.Vector3 {
    return this.gunMuzzle.getWorldPosition(target);
  }

  setGunVisible(v: boolean) {
    this.gunGroup.visible = v;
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
  get cameraRelative(): boolean { return this.cameraRelativeYaw !== null; }

  place(x: number, z: number, heading = 0) {
    this.x = x; this.z = z;
    this.heading = heading;
    this.group.position.set(x, 0, z);
    this.group.rotation.y = heading;
  }

  get pos3() {
    return new THREE.Vector3(this.x, 0, this.z);
  }

  update(dt: number, input: { up: boolean; down: boolean; left: boolean; right: boolean; sprint: boolean }, info: PlayerCollisionInfo, aimX: number, aimZ: number) {
    this.time += dt;
    this.aimX = aimX; this.aimZ = aimZ;

    // desired velocity from input (screen-aligned: up = -z, right = +x)
    let ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let iz = (input.down ? 1 : 0) - (input.up ? 1 : 0);

    // shooter modes: movement runs relative to the camera — W = toward the
    // crosshair, A/D = screen-left/right (same axes as the aim pointer)
    if (this.cameraRelativeYaw !== null) {
      const yw = this.cameraRelativeYaw;
      // camera forward = (-sin yw, -cos yw); right = rotate -90° (to the right)
      const fwX = -Math.sin(yw), fwZ = -Math.cos(yw);
      const rtX = -fwZ, rtZ = fwX;
      const wx = rtX * ix + fwX * (-iz);
      const wz = rtZ * ix + fwZ * (-iz);
      const wl = Math.hypot(wx, wz);
      if (wl > 0) { ix = wx / wl; iz = wz / wl; } else { ix = 0; iz = 0; }
    } else {
      const len = Math.hypot(ix, iz);
      if (len > 0) { ix /= len; iz /= len; }
    }
    this.moving = ix !== 0 || iz !== 0;
    this.sprinting = this.moving && input.sprint;

    const maxSpeed = CONFIG.player.speed * (this.sprinting ? CONFIG.player.sprintMultiplier : 1);
    // grass slows the player
    const grass = !info.onRoad(this.x, this.z);
    const effMax = grass ? maxSpeed * 0.78 : maxSpeed;

    const k = damp(10, dt);
    this.vX = lerp(this.vX, ix * effMax, k);
    this.vZ = lerp(this.vZ, iz * effMax, k);

    this.x += this.vX * dt;
    this.z += this.vZ * dt;
    this.speed = Math.hypot(this.vX, this.vZ);

    // clamp to bounds (asymmetric: the city runs further north toward Ognina/Picanello)
    this.x = clamp(this.x, info.bounds.xMin, info.bounds.xMax);
    this.z = clamp(this.z, info.bounds.zMin, info.bounds.zMax);

    // collide with buildings (AABB)
    const r = CONFIG.player.radius;
    for (const b of info.colliders) {
      const nx = clamp(this.x, b.minX, b.maxX);
      const nz = clamp(this.z, b.minZ, b.maxZ);
      let dx = this.x - nx, dz = this.z - nz;
      const dist = Math.hypot(dx, dz);
      if (dist < r) {
        if (dist < 1e-4) {
          // center inside: push out along smallest axis
          const penL = this.x - b.minX, penR = b.maxX - this.x;
          const penB = this.z - b.minZ, penF = b.maxZ - this.z;
          const mX = Math.min(penL, penR), mZ = Math.min(penB, penF);
          if (mX < mZ) this.x += (penL < penR ? -1 : 1) * (mX + r);
          else this.z += (penB < penF ? -1 : 1) * (mZ + r);
        } else {
          const pen = r - dist;
          dx /= dist; dz /= dist;
          this.x += dx * pen; this.z += dz * pen;
        }
      }
    }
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

    const active = clamp(moveFactor, 0, 1);
    const s = Math.sin(this.walkPhase);
    const c = Math.cos(this.walkPhase);
    const animK = damp(14, dt);

    // 1. Posizione verticale del bacino (doppio rimbalzo del passo + respirazione da fermo)
    const breathe = Math.sin(this.time * 2.2) * 0.012;
    const strideBounce = Math.abs(s) * (0.045 + sprintFactor * 0.035) * active;
    this.pelvisPivot.position.y = lerp(this.pelvisPivot.position.y, 1.02 + strideBounce + breathe * (1 - active), animK);
    this.pelvisPivot.rotation.y = lerp(this.pelvisPivot.rotation.y, -s * 0.14 * active, animK);

    // 2. Gambe (flessione anca + piegamento naturale ginocchio in fase di slancio)
    const hipAmp = (0.58 + sprintFactor * 0.34) * active;
    const leftHipTarget = -s * hipAmp;
    const rightHipTarget = s * hipAmp;
    const leftKneeTarget = (Math.max(0, c) * (0.78 + sprintFactor * 0.45) + 0.06) * active;
    const rightKneeTarget = (Math.max(0, -c) * (0.78 + sprintFactor * 0.45) + 0.06) * active;

    this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, leftHipTarget, animK);
    this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, rightHipTarget, animK);
    this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, leftKneeTarget, animK);
    this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, rightKneeTarget, animK);

    // 3. Busto (inclinazione in avanti nella corsa + contro-torsione delle spalle)
    const fwdLean = clamp(localFwd * 0.022, -0.1, 0.22);
    const torsoTwist = s * 0.18 * active;
    this.torsoPivot.rotation.x = lerp(this.torsoPivot.rotation.x, fwdLean + breathe * 0.8, animK);
    this.torsoPivot.rotation.y = lerp(this.torsoPivot.rotation.y, torsoTwist, animK);

    // 4. Braccia (contro-oscillazione naturale; il braccio destro mira quando la pistola è visibile)
    const holdingGun = this.gunAttachedToBody && this.gunGroup.visible;
    this.aimBlend = lerp(this.aimBlend, holdingGun ? 1 : 0, damp(12, dt));

    const armAmp = (0.48 + sprintFactor * 0.36) * active;
    const idleArmBreath = Math.sin(this.time * 2.2 - 0.5) * 0.03;

    // Braccio sinistro (+X)
    const leftShX = s * armAmp + idleArmBreath * (1 - active);
    const leftElX = -0.14 - Math.max(0, -s) * (0.45 + sprintFactor * 0.45) * active;
    this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, leftShX, animK);
    this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, 0.07 + active * 0.05, animK);
    this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, leftElX, animK);

    // Braccio destro (-X): mix tra camminata naturale e mira con pistola
    const walkRightShX = -s * armAmp + idleArmBreath * (1 - active);
    const walkRightElX = -0.14 - Math.max(0, s) * (0.45 + sprintFactor * 0.45) * active;
    const aimSway = Math.sin(this.time * 2.4) * 0.02 + s * 0.04 * active;
    const aimRightShX = -Math.PI / 2 + 0.16 + aimSway;
    const aimRightElX = -0.22;

    this.rightShoulder.rotation.x = lerp(
      this.rightShoulder.rotation.x,
      lerp(walkRightShX, aimRightShX, this.aimBlend),
      animK
    );
    this.rightShoulder.rotation.z = lerp(
      this.rightShoulder.rotation.z,
      lerp(-0.07 - active * 0.05, -0.04, this.aimBlend),
      animK
    );
    this.rightElbow.rotation.x = lerp(
      this.rightElbow.rotation.x,
      lerp(walkRightElX, aimRightElX, this.aimBlend),
      animK
    );

    // 5. Testa (micro-movimento naturale da fermo + stabilizzazione in corsa)
    const idleLookY = Math.sin(this.time * 0.75) * 0.09 * (1 - active);
    this.headPivot.rotation.y = lerp(this.headPivot.rotation.y, idleLookY - torsoTwist * 0.65, damp(8, dt));
    this.headPivot.rotation.x = lerp(this.headPivot.rotation.x, -fwdLean * 0.55 + Math.sin(this.time * 1.4) * 0.02, damp(8, dt));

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

    // 7. Trasformazione radice (posizione + rotazione + banking laterale coerente con l'orientamento)
    this.group.position.set(this.x, 0, this.z);
    this.group.rotation.y = this.heading;
    this.group.rotation.z = lerp(
      this.group.rotation.z,
      clamp(-localLeft * 0.014, -0.14, 0.14),
      damp(8, dt)
    );
  }

  setSpeedFromImpulse(vx: number, vz: number, duration = 0.6) {
    // small nudge after exiting a car
    this.vX = vx; this.vZ = vz;
    this.speed = Math.hypot(vx, vz);
    // dt-handled natural friction decays it
  }
}