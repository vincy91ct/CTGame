import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CONFIG } from '../config';
import { pick, clamp, damp, lerp, angleDiff } from '../utils';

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
// GANG MEMBER CLASS
// ============================================================================

/** A gang member — patrols inside a territory, flinches when hit, slumps when killed. */
export class GangMember {
  group = new THREE.Group();
  x = 0; z = 0; heading = 0;
  gang: GangId;
  hp = CONFIG.gangs.hpPerMember;
  dead = false;
  alive = true;

  private homeX: number; private homeZ: number;
  private rng: () => number;
  private target: { x: number; z: number };
  private speed = 1.7;
  private patrolT = 0;
  private flinchT = 0;
  private flinchVX = 0; private flinchVZ = 0;
  private corpseTimer = 0;
  private respawnT = 0;
  private bobT = 0;
  private time = 0;
  private deathT = 0;
  private deathTiltZ = 0;
  private blinkTimer = 3.0;
  private isMoving = false;

  // Materials (unici per istanza così la dissolvenza alla morte non impatta gli altri membri)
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

  constructor(gang: GangId, homeX: number, homeZ: number, rng: () => number) {
    this.gang = gang;
    this.homeX = homeX; this.homeZ = homeZ;
    this.rng = rng;
    this.x = homeX + (rng() - 0.5) * 10;
    this.z = homeZ + (rng() - 0.5) * 10;
    this.target = { x: this.x, z: this.z };
    this.speed = 1.45 + rng() * 0.7;
    this.blinkTimer = 1.5 + rng() * 3.5;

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

    const stripeMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x1e2127,
      bumpMap: fabricBump,
      bumpScale: 0.01,
      roughness: 0.62,
    }));
    const pantsMat = trackMat(new THREE.MeshStandardMaterial({
      map: getCargoPantsTex(),
      bumpMap: fabricBump,
      bumpScale: 0.015,
      roughness: 0.82,
    }));
    const hairMat = trackMat(new THREE.MeshStandardMaterial({
      color: pick(rng, [0x1c1816, 0x2b2019, 0x131316]),
      roughness: 0.85,
    }));
    const bootMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.72 }));
    const soleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x353942, roughness: 0.78 }));
    const chainMat = trackMat(new THREE.MeshStandardMaterial({
      color: rng() < 0.55 ? 0xe5be52 : 0xd4dae2,
      roughness: 0.22,
      metalness: 0.88,
    }));
    const leatherMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c1918, roughness: 0.5 }));

    const hasShades = rng() < 0.45;
    const hasBeard = rng() < 0.5;
    const hasChain = rng() < 0.65;
    const headgear = pick(rng, ['bandana', 'beanie', 'mask'] as const);

    // ---- ROOT RIG (slightly bulkier & taller than ordinary peds) ----
    const rigRoot = new THREE.Group();
    rigRoot.scale.set(1.26, 1.24, 1.26);
    this.group.add(rigRoot);

    this.pelvisPivot.position.set(0, 1.0, 0);
    rigRoot.add(this.pelvisPivot);

    // Bacino + cintura
    const pelvis = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.22, 0.35, 3, 0.09), pantsMat);
    pelvis.position.y = -0.02;
    this.pelvisPivot.add(pelvis);

    const belt = new THREE.Mesh(new RoundedBoxGeometry(0.59, 0.075, 0.38, 2, 0.03), leatherMat);
    belt.position.y = 0.08;
    this.pelvisPivot.add(belt);

    const buckle = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.08, 0.04, 1, 0.015), chainMat);
    buckle.position.set(0, 0.08, 0.19);
    this.pelvisPivot.add(buckle);

    // ---- TORSO (felpa/bomber robusto della gang) ----
    this.torsoPivot.position.set(0, 0.1, 0);
    this.pelvisPivot.add(this.torsoPivot);

    const torso = new THREE.Mesh(new RoundedBoxGeometry(0.64, 0.6, 0.38, 3, 0.12), this.bodyMat);
    torso.position.set(0, 0.3, 0);
    this.torsoPivot.add(torso);

    // Fascia scura sul petto + zip centrale
    const chestStripe = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.15, 0.4, 2, 0.04), stripeMat);
    chestStripe.position.set(0, 0.31, 0);
    this.torsoPivot.add(chestStripe);

    const zip = new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.56, 0.03, 1, 0.01), stripeMat);
    zip.position.set(0, 0.3, 0.195);
    this.torsoPivot.add(zip);

    // Cappuccio abbassato dietro le spalle
    const hoodBack = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.2, 0.18, 3, 0.08), this.bodyMat);
    hoodBack.position.set(0, 0.56, -0.15);
    hoodBack.rotation.x = 0.25;
    this.torsoPivot.add(hoodBack);

    // Catena al collo
    if (hasChain) {
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.018, 8, 18), chainMat);
      chain.position.set(0, 0.55, 0.08);
      chain.rotation.x = Math.PI / 2 + 0.65;
      this.torsoPivot.add(chain);
    }

    // ---- COLLO E TESTA ----
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.16, 12), this.headMat);
    neck.position.set(0, 0.65, 0.01);
    this.torsoPivot.add(neck);

    this.headPivot.position.set(0, 0.73, 0.02);
    this.torsoPivot.add(this.headPivot);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.245, 20, 16), this.headMat);
    skull.scale.set(0.95, 1.07, 1.0);
    skull.position.set(0, 0.19, 0);
    this.headPivot.add(skull);

    const jaw = new THREE.Mesh(new RoundedBoxGeometry(0.27, 0.15, 0.24, 3, 0.07), this.headMat);
    jaw.position.set(0, 0.065, 0.05);
    this.headPivot.add(jaw);

    // Orecchie e naso
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), this.headMat);
      ear.scale.set(0.45, 1.05, 0.72);
      ear.position.set(side * 0.232, 0.185, -0.01);
      this.headPivot.add(ear);
    }

    const nose = new THREE.Mesh(new RoundedBoxGeometry(0.055, 0.092, 0.075, 2, 0.024), this.headMat);
    nose.position.set(0, 0.17, 0.24);
    nose.rotation.x = -0.18;
    this.headPivot.add(nose);

    // Occhi o occhiali da sole
    if (hasShades) {
      const shadesMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0e1014, roughness: 0.12, metalness: 0.75 }));
      const frame = new THREE.Mesh(new RoundedBoxGeometry(0.35, 0.088, 0.045, 2, 0.02), shadesMat);
      frame.position.set(0, 0.215, 0.23);
      this.headPivot.add(frame);

      const bridge = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.024, 0.22, 1, 0.008), shadesMat);
      bridge.position.set(0, 0.22, 0.12);
      this.headPivot.add(bridge);
    } else {
      const scleraMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.25 }));
      const pupilMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.15 }));
      for (const side of [-1, 1]) {
        const ex = side * 0.088;
        const ey = 0.215;
        const ez = 0.212;

        const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.033, 10, 8), scleraMat);
        eyeWhite.scale.set(1.12, 0.78, 0.5);
        eyeWhite.position.set(ex, ey, ez);
        this.headPivot.add(eyeWhite);

        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), pupilMat);
        pupil.scale.set(1, 1, 0.4);
        pupil.position.set(ex, ey, ez + 0.017);
        this.headPivot.add(pupil);

        const lid = new THREE.Mesh(new RoundedBoxGeometry(0.082, 0.06, 0.03, 1, 0.01), this.headMat);
        lid.position.set(ex, ey + 0.016, ez + 0.013);
        lid.scale.y = 0.16;
        this.headPivot.add(lid);
        this.eyelids.push(lid);
      }
    }

    // Sopracciglia leggermente aggrottate
    for (const side of [-1, 1]) {
      const brow = new THREE.Mesh(new RoundedBoxGeometry(0.095, 0.026, 0.032, 1, 0.01), hairMat);
      brow.position.set(side * 0.088, 0.272, 0.225);
      brow.rotation.z = side * 0.14; // sguardo duro
      this.headPivot.add(brow);
    }

    // Bocca / pizzetto
    if (headgear !== 'mask') {
      const mouthMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8f5348, roughness: 0.65 }));
      const mouth = new THREE.Mesh(new RoundedBoxGeometry(0.105, 0.022, 0.025, 1, 0.01), mouthMat);
      mouth.position.set(0, 0.085, 0.224);
      this.headPivot.add(mouth);

      if (hasBeard) {
        const goatee = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.11, 0.08, 2, 0.03), hairMat);
        goatee.position.set(0, 0.048, 0.185);
        this.headPivot.add(goatee);
      }
    }

    // Capelli corti + copricapo gang (bandana, beanie o bandana sul volto)
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.252, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    hairCap.scale.set(0.96, 1.02, 1.02);
    hairCap.position.set(0, 0.215, -0.015);
    this.headPivot.add(hairCap);

    if (headgear === 'bandana') {
      // Bandana avvolta sulla fronte + nodo posteriore
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.254, 0.254, 0.11, 18), this.bandanaMat);
      band.position.set(0, 0.305, 0.0);
      band.rotation.x = -0.1;
      this.headPivot.add(band);

      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), this.bandanaMat);
      knot.position.set(0, 0.29, -0.26);
      this.headPivot.add(knot);

      for (const side of [-1, 1]) {
        const tail = new THREE.Mesh(new RoundedBoxGeometry(0.05, 0.17, 0.025, 1, 0.01), this.bandanaMat);
        tail.position.set(side * 0.04, 0.21, -0.28);
        tail.rotation.z = side * 0.25;
        tail.rotation.x = 0.22;
        this.headPivot.add(tail);
      }
    } else if (headgear === 'beanie') {
      // Berretto beanie nel colore della gang
      const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.265, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), this.bandanaMat);
      beanie.scale.set(0.98, 1.15, 1.04);
      beanie.position.set(0, 0.25, -0.015);
      beanie.rotation.x = -0.16;
      this.headPivot.add(beanie);

      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.248, 0.036, 8, 20), this.bandanaMat);
      cuff.position.set(0, 0.285, -0.01);
      cuff.rotation.x = Math.PI / 2 - 0.16;
      this.headPivot.add(cuff);
    } else {
      // Bandana sul viso (bocca/naso) + fascia fronte
      const faceMask = new THREE.Mesh(new RoundedBoxGeometry(0.29, 0.16, 0.16, 3, 0.06), this.bandanaMat);
      faceMask.position.set(0, 0.085, 0.155);
      this.headPivot.add(faceMask);

      const frontBand = new THREE.Mesh(new THREE.CylinderGeometry(0.253, 0.253, 0.08, 16), this.bandanaMat);
      frontBand.position.set(0, 0.31, 0);
      frontBand.rotation.x = -0.08;
      this.headPivot.add(frontBand);
    }

    // ---- BRACCIA ARTICOLATE (sinistra = +X, destra = -X) ----
    const buildArm = (shoulder: THREE.Group, elbow: THREE.Group, side: 1 | -1) => {
      shoulder.position.set(side * 0.39, 0.51, 0);
      this.torsoPivot.add(shoulder);

      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), this.bodyMat);
      shoulder.add(deltoid);

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.22, 6, 12), this.bodyMat);
      upper.position.y = -0.17;
      shoulder.add(upper);

      elbow.position.set(0, -0.32, 0);
      shoulder.add(elbow);

      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), this.bodyMat);
      elbow.add(elbowCap);

      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.076, 0.22, 10), this.bodyMat);
      sleeve.position.y = -0.11;
      elbow.add(sleeve);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.072, 0.055, 10), stripeMat);
      cuff.position.y = -0.23;
      elbow.add(cuff);

      const fist = new THREE.Mesh(new RoundedBoxGeometry(0.09, 0.105, 0.095, 2, 0.03), this.headMat);
      fist.position.y = -0.305;
      elbow.add(fist);
    };

    buildArm(this.leftShoulder, this.leftElbow, 1);
    buildArm(this.rightShoulder, this.rightElbow, -1);

    // ---- GAMBE ARTICOLATE ----
    const buildLeg = (hip: THREE.Group, knee: THREE.Group, side: 1 | -1) => {
      hip.position.set(side * 0.165, -0.06, 0);
      this.pelvisPivot.add(hip);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.124, 0.3, 6, 12), pantsMat);
      thigh.position.y = -0.21;
      hip.add(thigh);

      // Tasca cargo laterale
      const cargoPocket = new THREE.Mesh(new RoundedBoxGeometry(0.045, 0.15, 0.13, 1, 0.015), pantsMat);
      cargoPocket.position.set(side * 0.115, -0.24, 0.01);
      hip.add(cargoPocket);

      knee.position.set(0, -0.44, 0);
      hip.add(knee);

      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.106, 10, 8), pantsMat);
      knee.add(kneeCap);

      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.084, 0.36, 10), pantsMat);
      calf.position.y = -0.2;
      knee.add(calf);

      // Stivaletto / sneaker alta
      const boot = new THREE.Mesh(new RoundedBoxGeometry(0.155, 0.105, 0.29, 2, 0.035), bootMat);
      boot.position.set(0, -0.415, 0.035);
      knee.add(boot);

      const sole = new THREE.Mesh(new RoundedBoxGeometry(0.165, 0.042, 0.31, 2, 0.016), soleMat);
      sole.position.set(0, -0.468, 0.04);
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
    this.group.position.set(this.x, 0, this.z);
  }

  get pos3() { return new THREE.Vector3(this.x, 0, this.z); }

  /** hit test position (slightly above ground) */
  get hitY() { return 1.1; }

  hit(vx: number, vz: number): 'flinch' | 'dead' {
    if (!this.alive) return 'dead';
    this.hp -= 1;
    this.flinchT = 0.35;
    this.flinchVX = vx * 0.55; this.flinchVZ = vz * 0.55;
    if (this.hp <= 0) {
      this.alive = false;
      this.dead = true;
      this.deathT = 0;
      this.deathTiltZ = (this.rng() - 0.5) * 0.55;
      this.corpseTimer = CONFIG.gangs.corpseTime;
      this.respawnT = CONFIG.gangs.respawnDelay;
      this.bodyMat.emissiveIntensity = 0;
      this.bodyMat.color.setHex(0x3a3f46);
      this.bandanaMat.color.setHex(0x2a2e36);
      this.headMat.color.copy(this.baseSkinColor).multiplyScalar(0.7);
      return 'dead';
    }
    // flinch: flash the body hot
    this.bodyMat.emissive.setHex(0xffffff);
    this.bodyMat.emissiveIntensity = 0.85;
    return 'flinch';
  }

  update(dt: number) {
    this.time += dt;

    if (!this.alive) {
      // Crollo fluido a terra
      this.deathT = Math.min(1, this.deathT + dt * 3.4);
      const ease = 1 - Math.pow(1 - this.deathT, 3);
      this.group.rotation.x = lerp(0, 1.44, ease);
      this.group.rotation.z = lerp(0, this.deathTiltZ, ease);
      this.group.position.set(this.x, lerp(0, 0.18, ease), this.z);

      // Rilassamento arti durante la caduta
      const limpK = damp(10, dt);
      this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, 0.18, limpK);
      this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, -0.14, limpK);
      this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, 0.35, limpK);
      this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, 0.25, limpK);
      this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, -0.5, limpK);
      this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, 0.65, limpK);
      this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, -0.35, limpK);
      this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, -0.58, limpK);
      for (const lid of this.eyelids) lid.scale.y = 0.96;

      // corpse: fade out, then respawn
      this.respawnT -= dt;
      this.corpseTimer -= dt;
      const fadeAt = CONFIG.gangs.corpseTime - 1.1;
      if (this.corpseTimer < fadeAt) {
        const t = Math.max(0, this.corpseTimer / fadeAt);
        for (const m of this.fadeMats) {
          m.transparent = true;
          m.opacity = t;
        }
      }
      if (this.respawnT <= 0) this.respawn();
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

    // keep inside territory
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
        // idle: stand and look around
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
    this.x += Math.sin(this.heading) * v * dt;
    this.z += Math.cos(this.heading) * v * dt;

    this.bobT += dt * (4.4 + v * 1.4);
    this.applyPose(dt);
  }

  private applyPose(dt: number) {
    const k = damp(11, dt);
    const active = this.isMoving ? 1 : 0;
    const s = Math.sin(this.bobT);
    const c = Math.cos(this.bobT);
    const flinchFrac = clamp(this.flinchT / 0.35, 0, 1);

    // 1. Bacino (rimbalzo passo + respirazione)
    const breathe = Math.sin(this.time * 2.0) * 0.012;
    const bounce = Math.abs(s) * 0.04 * active;
    this.pelvisPivot.position.y = lerp(this.pelvisPivot.position.y, 1.0 + bounce + breathe * (1 - active), k);
    this.pelvisPivot.rotation.y = lerp(this.pelvisPivot.rotation.y, -s * 0.14 * active, k);

    // 2. Gambe (passo naturale con ginocchia piegate)
    const hipAmp = 0.48 * active;
    this.leftHip.rotation.x = lerp(this.leftHip.rotation.x, -s * hipAmp, k);
    this.rightHip.rotation.x = lerp(this.rightHip.rotation.x, s * hipAmp, k);
    this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, (Math.max(0, c) * 0.65 + 0.06) * active, k);
    this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, (Math.max(0, -c) * 0.65 + 0.06) * active, k);

    // 3. Busto (swagger laterale + rinculo quando viene colpito)
    const flinchLean = -flinchFrac * 0.42;
    const swaggerRoll = s * 0.065 * active;
    const torsoTwist = s * 0.16 * active;
    this.torsoPivot.rotation.x = lerp(this.torsoPivot.rotation.x, 0.04 * active + flinchLean + breathe * 0.7, k);
    this.torsoPivot.rotation.y = lerp(this.torsoPivot.rotation.y, torsoTwist, k);
    this.torsoPivot.rotation.z = lerp(this.torsoPivot.rotation.z, swaggerRoll, k);

    // 4. Braccia (oscillazione larga da strada + reazione difensiva al flinch)
    const armAmp = 0.42 * active;
    const flinchArms = -flinchFrac * 1.15;
    this.leftShoulder.rotation.x = lerp(this.leftShoulder.rotation.x, s * armAmp + flinchArms, k);
    this.rightShoulder.rotation.x = lerp(this.rightShoulder.rotation.x, -s * armAmp + flinchArms, k);
    this.leftShoulder.rotation.z = lerp(this.leftShoulder.rotation.z, 0.13 + flinchFrac * 0.38, k);
    this.rightShoulder.rotation.z = lerp(this.rightShoulder.rotation.z, -0.13 - flinchFrac * 0.38, k);
    this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, -0.22 - Math.max(0, -s) * 0.32 * active - flinchFrac * 0.6, k);
    this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, -0.22 - Math.max(0, s) * 0.32 * active - flinchFrac * 0.6, k);

    // 5. Testa (guarda intorno da fermo, scatta indietro al colpo)
    const scanY = Math.sin(this.time * 0.85) * 0.32 * (1 - active);
    this.headPivot.rotation.y = lerp(this.headPivot.rotation.y, scanY - torsoTwist * 0.5, damp(6, dt));
    this.headPivot.rotation.x = lerp(this.headPivot.rotation.x, -flinchFrac * 0.35 + Math.sin(this.time * 1.2) * 0.03, damp(8, dt));

    // 6. Battito di ciglia (se senza occhiali)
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
    this.group.position.set(this.x, 0, this.z);
    this.group.rotation.y = this.heading;
  }

  private respawn() {
    this.alive = true;
    this.dead = false;
    this.deathT = 0;
    this.flinchT = 0;
    this.hp = CONFIG.gangs.hpPerMember;
    this.x = this.homeX + (this.rng() - 0.5) * 8;
    this.z = this.homeZ + (this.rng() - 0.5) * 8;
    this.group.rotation.x = 0;
    this.group.rotation.z = 0;
    this.bodyMat.color.copy(this.baseBodyColor);
    this.bodyMat.emissiveIntensity = 0;
    this.bandanaMat.color.copy(this.baseBandanaColor);
    this.headMat.color.copy(this.baseSkinColor);

    // restore opacity
    for (const m of this.fadeMats) {
      m.transparent = false;
      m.opacity = 1;
    }

    this.patrolT = 1 + this.rng() * 2;
    this.applyPose(0.016);
  }
}