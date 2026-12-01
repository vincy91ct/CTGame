import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { AABB, CircleCollider } from '../City';
import { mulberry32 } from '../../utils';
import { PAVE_Y } from '../duomoEtneaLayout';
import {
  VILLA_BELLINI_LAYOUT,
  VILLA_BELLINI_CENTER,
  VILLA_BELLINI_NS_STREETS,
  VILLA_BELLINI_EW_STREETS,
  VILLA_BELLINI_BLOCKS,
  VILLA_BELLINI_LANDMARKS,
  isInViaSantEuplioRoadway,
  villaBelliniGroundHeight,
  villaBelliniGroundHeightLocal,
  villaBelliniLocationName,
  type Span,
  type StreetEW,
  type StreetNS,
} from './villaBelliniLayout';

export {
  VILLA_BELLINI_LAYOUT,
  VILLA_BELLINI_CENTER,
  VILLA_BELLINI_NS_STREETS,
  VILLA_BELLINI_EW_STREETS,
  VILLA_BELLINI_BLOCKS,
  VILLA_BELLINI_LANDMARKS,
  isInViaSantEuplioRoadway,
  villaBelliniGroundHeight,
  villaBelliniGroundHeightLocal,
  villaBelliniLocationName,
  type Span,
  type StreetEW,
  type StreetNS,
};

function makeSignTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeEngravedSignMat(
  title: string,
  subtitle?: string,
  bg = '#e7ddc6',
  border = '#5c4e38',
  ink = '#2c251c',
  canvasW = 1024,
  canvasH = 128,
): THREE.MeshStandardMaterial {
  const tex = makeSignTexture(canvasW, canvasH, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (subtitle) {
      ctx.font = '700 44px Georgia, serif';
      ctx.fillText(title, w / 2, h * 0.40);
      ctx.font = '600 22px "Avenir Next", sans-serif';
      ctx.fillStyle = border;
      ctx.fillText(subtitle, w / 2, h * 0.74);
    } else {
      ctx.font = '700 48px Georgia, serif';
      ctx.fillText(title, w / 2, h * 0.52);
    }
  });
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.05 });
}

function makeFloralCalendarMat(): THREE.MeshStandardMaterial {
  const tex = makeSignTexture(512, 160, (ctx, w, h) => {
    ctx.fillStyle = '#335c31';
    ctx.fillRect(0, 0, w, h);
    // Decorative clipped boxwood & flower border
    ctx.strokeStyle = '#d9b54a';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = '#cf5249';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, w - 40, h - 40);

    // Floral dots around border
    const petals = ['#f5e6a8', '#e65a4f', '#f4f7f2', '#d778b4'];
    for (let i = 0; i < 42; i++) {
      const x = 28 + (i / 41) * (w - 56);
      ctx.fillStyle = petals[i % petals.length];
      ctx.beginPath();
      ctx.arc(x, 28, 3.5, 0, Math.PI * 2);
      ctx.arc(x, h - 28, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#f6f2e2';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 54px Georgia, serif';
    ctx.fillText('CATANIA', w / 2, h * 0.44);
    ctx.fillStyle = '#f2d372';
    ctx.font = '700 22px "Avenir Next", sans-serif';
    ctx.fillText('GIARDINO BELLINI · 1883', w / 2, h * 0.76);
  });
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 });
}

function makePiazzaRomaPavingMat(): THREE.MeshStandardMaterial {
  const tex = makeSignTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#5d5a56';
    ctx.fillRect(0, 0, w, h);
    const cells = 8;
    const step = w / cells;
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const isBand = i === 0 || j === 0;
        const shade = isBand ? 214 : 74 + ((i * 19 + j * 31) % 16);
        ctx.fillStyle = isBand
          ? `rgb(${shade}, ${shade - 8}, ${shade - 22})`
          : `rgb(${shade}, ${shade + 1}, ${shade + 5})`;
        ctx.fillRect(i * step + 2, j * step + 2, step - 4, step - 4);
      }
    }
    ctx.strokeStyle = 'rgba(22, 22, 26, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= cells; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * step);
      ctx.lineTo(w, i * step);
      ctx.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 5);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88, metalness: 0.02 });
}

function makeBusSignMat(): THREE.MeshStandardMaterial {
  const tex = makeSignTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#1b4b8a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f2c138';
    ctx.fillRect(0, 0, w, 92);
    ctx.fillStyle = '#142642';
    ctx.font = '800 44px "Avenir Next", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AMTS', w / 2, 48);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 28px "Avenir Next", sans-serif';
    ctx.fillText('PIAZZA ROMA', w / 2, 145);
    ctx.font = '600 22px "Avenir Next", sans-serif';
    ctx.fillStyle = '#cfe2ff';
    ctx.fillText('VILLA BELLINI NORD', w / 2, 188);

    // Bus route badges
    const routes = ['BRT1', '429', '431N', '702'];
    routes.forEach((r, idx) => {
      const y = 248 + idx * 54;
      ctx.fillStyle = idx === 0 ? '#d9483b' : '#f2c138';
      ctx.fillRect(36, y - 18, 184, 36);
      ctx.fillStyle = idx === 0 ? '#ffffff' : '#142642';
      ctx.font = '800 22px "Avenir Next", sans-serif';
      ctx.fillText(r, w / 2, y + 1);
    });
  });
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.1 });
}

/** Builds a smooth vertex-colored terrain mesh strictly following villaBelliniGroundHeight(). */
function buildSculptedGridMesh(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  segX: number,
  segZ: number,
  sidewalk: number,
  colorAt: (x: number, z: number, y: number) => THREE.Color,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;

  const L = VILLA_BELLINI_LAYOUT;
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + cx;
    const wz = pos.getZ(i) + cz;
    const inNorthGate = wx >= L.piazzaRomaGate.minX && wx <= L.piazzaRomaGate.maxX && wz <= L.piazzaRomaGate.maxZ;
    const inWestGate = wx <= L.tomaselliGate.maxX && wz >= L.tomaselliGate.minZ && wz <= L.tomaselliGate.maxZ;
    // Keep plateau flush with retaining walls everywhere except the open entrance staircases
    let sampleX = Math.min(x1 - 0.1, Math.max(x0 + 0.1, wx));
    let sampleZ = Math.min(z1 - 0.1, Math.max(z0 + 0.1, wz));
    if (x0 < L.santEuplio.minX) {
      if (!inWestGate) sampleX = Math.max(L.minX + 1.65, sampleX);
      if (!inNorthGate) sampleZ = Math.max(L.minZ + 1.65, sampleZ);
      sampleZ = Math.min(L.maxZ - 1.65, sampleZ);
    }
    const y = villaBelliniGroundHeightLocal(sampleX, sampleZ, sidewalk, 6.0) ?? 5.35;
    pos.setY(i, y);

    const c = colorAt(wx, wz, y);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(cx, 0, cz);
  m.receiveShadow = true;
  m.castShadow = false;
  return m;
}

/** Builds an authentic Liberty cast-iron garden lamp (bottom at y=0). */
function makeLibertyLamp(
  ironMat: THREE.Material,
  globeMat: THREE.Material,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.55, 8), ironMat);
  plinth.position.y = 0.275;
  g.add(plinth);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 2.85, 8), ironMat);
  shaft.position.y = 1.97;
  g.add(shaft);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.16, 8), ironMat);
  collar.position.y = 3.42;
  g.add(collar);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), globeMat);
  globe.position.y = 3.68;
  g.add(globe);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.18, 8), ironMat);
  cap.position.y = 3.92;
  g.add(cap);
  g.scale.setScalar(scale);
  return g;
}

/** Builds a classic Catania wrought-iron & wooden-slat park bench (bottom at y=0). */
function makeParkBench(woodMat: THREE.Material, ironMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.11, 0.55, 2, 0.03), woodMat);
  seat.position.set(0, 0.48, 0.04);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);
  const back = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.44, 0.09, 2, 0.03), woodMat);
  back.position.set(0, 0.84, -0.22);
  back.rotation.x = -0.14;
  back.castShadow = true;
  g.add(back);
  for (const sx of [-0.78, 0.78]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.48, 0.52), ironMat);
    leg.position.set(sx, 0.24, 0);
    g.add(leg);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.48), ironMat);
    arm.position.set(sx, 0.62, 0.02);
    g.add(arm);
  }
  return g;
}

/** Builds a classical limestone balustrade run between two points at height y0. */
function addLimestoneBalustrade(
  parent: THREE.Object3D,
  stoneMat: THREE.Material,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  y0: number,
  h = 1.05,
  postSpacing = 0.55,
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const ang = -Math.atan2(dz, dx);
  const cx = (x1 + x2) * 0.5;
  const cz = (z1 + z2) * 0.5;

  const base = new THREE.Mesh(new THREE.BoxGeometry(len + 0.16, 0.16, 0.34), stoneMat);
  base.position.set(cx, y0 + 0.08, cz);
  base.rotation.y = ang;
  base.castShadow = true;
  base.receiveShadow = true;
  parent.add(base);

  const rail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.2, 0.15, 0.36), stoneMat);
  rail.position.set(cx, y0 + h - 0.075, cz);
  rail.rotation.y = ang;
  rail.castShadow = true;
  rail.receiveShadow = true;
  parent.add(rail);

  const n = Math.max(2, Math.round(len / postSpacing));
  const balGeo = new THREE.CylinderGeometry(0.06, 0.085, h - 0.26, 7);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const bx = x1 + dx * t;
    const bz = z1 + dz * t;
    const post = new THREE.Mesh(balGeo, stoneMat);
    post.position.set(bx, y0 + 0.16 + (h - 0.26) * 0.5, bz);
    post.castShadow = false;
    post.receiveShadow = true;
    parent.add(post);
  }
}

/** Builds a marble bust on a classical limestone pedestal (bottom at y=0). */
function makeMarbleBust(
  pedestalMat: THREE.Material,
  marbleMat: THREE.Material,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.95), pedestalMat);
  plinth.position.y = 0.12;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.38, 0.68), pedestalMat);
  shaft.position.y = 0.93;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 0.84), pedestalMat);
  cap.position.y = 1.7;
  cap.castShadow = true;
  g.add(cap);
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.2, 10), marbleMat);
  socle.position.y = 1.88;
  g.add(socle);
  const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 0.36, 10), marbleMat);
  shoulders.position.y = 2.15;
  shoulders.scale.set(1.15, 1, 0.72);
  shoulders.castShadow = true;
  g.add(shoulders);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), marbleMat);
  head.position.y = 2.52;
  head.scale.set(0.92, 1.12, 0.98);
  head.castShadow = true;
  g.add(head);
  g.scale.setScalar(scale);
  return g;
}

/** Builds a stylized multi-part white swan floating on Vasca dei Cigni (bottom at y=0). */
function makeSwan(whiteMat: THREE.Material, beakMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8), whiteMat);
  body.scale.set(1.45, 0.72, 0.95);
  body.position.set(0, 0.22, 0);
  g.add(body);
  for (const sz of [-0.22, 0.22]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 7), whiteMat);
    wing.scale.set(1.3, 0.75, 0.45);
    wing.position.set(-0.08, 0.34, sz);
    wing.rotation.z = 0.22;
    g.add(wing);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.56, 8), whiteMat);
  neck.position.set(0.42, 0.52, 0);
  neck.rotation.z = -0.25;
  g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), whiteMat);
  head.position.set(0.5, 0.79, 0);
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6), beakMat);
  beak.rotation.z = -Math.PI / 2 - 0.15;
  beak.position.set(0.62, 0.77, 0);
  g.add(beak);
  return g;
}

/**
 * Full high-craft 3D reconstruction of Giardino Bellini (Villa Bellini),
 * Via Sant'Euplio two-level underpass & Cavalcavia Monumentale,
 * Twin Hills (Chiosco della Musica & Collina del Salvatore),
 * Seconda Entrata Nord & Piazza Roma.
 */
export function buildVillaBelliniLandmark(
  group: THREE.Group,
  colliders: AABB[],
  circles: CircleCollider[],
  getGroundHeight: (x: number, z: number, currentY?: number) => number,
): void {
  const L = VILLA_BELLINI_LAYOUT;
  const se = L.santEuplio;
  const pr = L.piazzaRoma;
  const sidewalk = 0.55;
  const rng = mulberry32(188306);

  // Shared curated PBR materials (varied roughness/metalness, Sicilian Baroque/Liberty palette)
  const limestoneMat = new THREE.MeshStandardMaterial({ color: 0xe3d7bc, roughness: 0.78, metalness: 0.02 });
  const warmStoneMat = new THREE.MeshStandardMaterial({ color: 0xd3c2a1, roughness: 0.82, metalness: 0.02 });
  const travertineMat = new THREE.MeshStandardMaterial({ color: 0xddd1b8, roughness: 0.74, metalness: 0.03 });
  const lavaMat = new THREE.MeshStandardMaterial({ color: 0x3a393f, roughness: 0.94, metalness: 0.02 });
  const basaltRoadMat = new THREE.MeshStandardMaterial({ color: 0x2a2d34, roughness: 0.94, metalness: 0.03 });
  const laneWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.85 });
  const curbYellowMat = new THREE.MeshStandardMaterial({ color: 0xd1a947, roughness: 0.85 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.38, metalness: 0.02 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x202824, roughness: 0.48, metalness: 0.52 });
  const greenIronMat = new THREE.MeshStandardMaterial({ color: 0x2b4a3c, roughness: 0.46, metalness: 0.42 });
  const copperDomeMat = new THREE.MeshStandardMaterial({ color: 0x569682, roughness: 0.36, metalness: 0.48 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xdfb84c, roughness: 0.32, metalness: 0.72 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d5b37, roughness: 0.78, metalness: 0.02 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xae5b3c, roughness: 0.86, metalness: 0.02 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x4ca9bf,
    roughness: 0.14,
    metalness: 0.15,
    transparent: true,
    opacity: 0.88,
    emissive: 0x16414f,
    emissiveIntensity: 0.38,
  });
  const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    roughness: 0.3,
    emissive: 0xffcf7a,
    emissiveIntensity: 1.45,
  });
  const tunnelLightMat = new THREE.MeshStandardMaterial({
    color: 0xffe9bd,
    roughness: 0.25,
    emissive: 0xffc66e,
    emissiveIntensity: 1.85,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x8ec2d6,
    roughness: 0.16,
    metalness: 0.25,
    transparent: true,
    opacity: 0.52,
  });
  const shrubGreenMat = new THREE.MeshStandardMaterial({ color: 0x3b7639, roughness: 0.92 });
  const oleanderPinkMat = new THREE.MeshStandardMaterial({ color: 0xd96684, roughness: 0.85 });
  const oleanderWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf6efe6, roughness: 0.85 });
  const swanWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf9f7f2, roughness: 0.42 });
  const beakOrangeMat = new THREE.MeshStandardMaterial({ color: 0xdc7224, roughness: 0.55 });
  const gravelWalkMat = new THREE.MeshStandardMaterial({ color: 0xcab897, roughness: 0.93 });

  const cGrassA = new THREE.Color(0x4c8846);
  const cGrassB = new THREE.Color(0x3a6f39);
  const cGravel = new THREE.Color(0xd2c09d);
  const cPave = new THREE.Color(0xc2b69d);
  const cFlower = new THREE.Color(0x6e4a35);

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. SCULPTED DUAL-HILL PARK TERRAIN (West of Via Sant'Euplio + East Bastions)
  // ═══════════════════════════════════════════════════════════════════════════
  const mainTerrain = buildSculptedGridMesh(
    L.minX + 1.1,
    se.minX - 0.1,
    L.minZ + 1.1,
    L.maxZ - 1.1,
    46,
    58,
    sidewalk,
    (x, z) => {
      // Gravel walkways: central east-west axis, Piazzale Centrale, Viale Uomini Illustri, North & West gates, twin-hill rings
      const onCentralSpine = Math.abs(z - L.cz) < 4.4 && x > -67 && x < -22.5;
      const onVialeIllustri = Math.abs(x - L.vialeUominiIllustriX) < 3.4 && z > L.minZ + 6 && z < L.maxZ - 6;
      const onNorthGate = x >= L.piazzaRomaGate.minX + 0.5 && x <= L.piazzaRomaGate.maxX - 0.5 && z <= L.piazzaRomaGate.maxZ + 2.0;
      const onWestGate = x <= L.tomaselliGate.maxX + 1.0 && z >= L.tomaselliGate.minZ && z <= L.tomaselliGate.maxZ;
      const dPiazzale = Math.hypot(x - L.piazzaleCentrale.x, z - L.piazzaleCentrale.z);
      const dSud = Math.hypot(x - L.collinaSud.x, z - L.collinaSud.z);
      const dNord = Math.hypot(x - L.collinaNord.x, z - L.collinaNord.z);
      const dClock = Math.hypot(x - L.orologioFloreale.x, z - L.orologioFloreale.z);
      const onSudRing = Math.abs(dSud - 9.2) < 1.85;
      const onNordRing = Math.abs(dNord - 9.2) < 1.85;
      const onPromenadeConnect = Math.abs(x - (-34.0)) < 2.2 && z > L.minZ + 7 && z < L.maxZ - 10;

      if (onNorthGate || onWestGate || dPiazzale < 7.2) return cPave;
      if (onCentralSpine || onVialeIllustri || onSudRing || onNordRing || onPromenadeConnect || dNord < 6.4) {
        return cGravel;
      }
      if (dClock < 4.8) return cFlower;
      const blend = 0.5 + 0.5 * Math.sin(x * 0.22 + z * 0.17);
      return cGrassA.clone().lerp(cGrassB, blend * 0.55);
    },
  );
  group.add(mainTerrain);

  // Landscaped east bastion slopes flanking the Via Etnea monumental staircase
  for (const [z0, z1] of [
    [se.tunnelMinZ, L.etneaStair.minZ],
    [L.etneaStair.maxZ, se.tunnelMaxZ],
  ] as [number, number][]) {
    const slopeMesh = buildSculptedGridMesh(
      se.maxX + 0.1,
      L.maxX - 0.6,
      z0 + 0.15,
      z1 - 0.15,
      10,
      12,
      sidewalk,
      (x, z) => {
        const blend = 0.5 + 0.5 * Math.cos(x * 0.4 + z * 0.35);
        return cGrassA.clone().lerp(cGrassB, blend * 0.45);
      },
    );
    group.add(slopeMesh);
  }

  // Street-level corner sidewalks east of Via Sant'Euplio (north & south of bastion slopes)
  for (const [z0, z1] of [
    [L.minZ, se.tunnelMinZ],
    [se.tunnelMaxZ, L.maxZ],
  ] as [number, number][]) {
    const w = L.maxX - se.maxX;
    const d = z1 - z0;
    const cornerWalk = new THREE.Mesh(new THREE.BoxGeometry(w, sidewalk, d), warmStoneMat);
    cornerWalk.position.set((se.maxX + L.maxX) * 0.5, sidewalk * 0.5, (z0 + z1) * 0.5);
    cornerWalk.receiveShadow = true;
    group.add(cornerWalk);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. VIA SANT'EUPLIO TWO-LEVEL UNDERPASS & CAVALCAVIA MONUMENTALE (1932)
  // ═══════════════════════════════════════════════════════════════════════════
  const tunnelLen = se.tunnelMaxZ - se.tunnelMinZ; // 52m
  const tunnelCenterZ = (se.tunnelMinZ + se.tunnelMaxZ) * 0.5; // -390

  // Continuous Via Sant'Euplio asphalt & center dashed lane lines passing smoothly under Villa Bellini
  const euplioSpanLen = se.spanMaxZ - se.spanMinZ;
  const euplioRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(se.w, euplioSpanLen),
    basaltRoadMat,
  );
  euplioRoad.rotation.x = -Math.PI / 2;
  euplioRoad.position.set(se.x, se.roadY, (se.spanMinZ + se.spanMaxZ) * 0.5);
  euplioRoad.receiveShadow = true;
  group.add(euplioRoad);

  for (let z = se.spanMinZ + 4; z <= se.spanMaxZ - 4; z += 5.2) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 2.3), laneWhiteMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(se.x, se.roadY + 0.008, z);
    group.add(dash);
  }

  // Tunnel safety curbs & narrow interior pedestrian walkways along tunnel walls
  for (const sx of [-1, 1]) {
    const curbX = se.x + sx * (se.w * 0.5 - 0.42);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, tunnelLen + 2.0), travertineMat);
    curb.position.set(curbX, 0.12, tunnelCenterZ);
    curb.receiveShadow = true;
    group.add(curb);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, tunnelLen + 2.0), curbYellowMat);
    strip.position.set(curbX - sx * 0.36, 0.13, tunnelCenterZ);
    group.add(strip);

    // Massive travertine retaining walls framing the underpass (flush with x=-22.5 and x=-14.5)
    const wallX = se.x + sx * (se.w * 0.5 + 0.45);
    const wallH = se.bridgeDeckY;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.9, wallH, tunnelLen), travertineMat);
    wall.position.set(wallX, wallH * 0.5, tunnelCenterZ);
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    // Lava-stone dado plinth along bottom of tunnel walls
    const dado = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.15, tunnelLen + 0.2), lavaMat);
    dado.position.set(wallX, 0.575, tunnelCenterZ);
    dado.receiveShadow = true;
    group.add(dado);

    // Rhythmic stone pilasters inside the underpass
    for (let pz = se.tunnelMinZ + 3; pz <= se.tunnelMaxZ - 3; pz += 6.5) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(1.12, se.ceilingY - 0.1, 0.65), warmStoneMat);
      pilaster.position.set(wallX, (se.ceilingY - 0.1) * 0.5, pz);
      pilaster.receiveShadow = true;
      group.add(pilaster);
    }
  }

  // Coffered tunnel ceiling slab (y = 4.95..5.35) + transverse beams + warm overhead luminaire strips
  const deckThickness = se.bridgeDeckY - se.ceilingY; // 0.40m
  const bridgeDeck = new THREE.Mesh(
    new THREE.BoxGeometry(se.w + 1.8, deckThickness, tunnelLen),
    gravelWalkMat,
  );
  bridgeDeck.position.set(se.x, se.ceilingY + deckThickness * 0.5, tunnelCenterZ);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  group.add(bridgeDeck);

  // Ornamental Sicilian cobblestone mosaic runner across the Cavalcavia promenade
  const bridgeRunner = new THREE.Mesh(
    new THREE.PlaneGeometry(se.w + 1.2, 22.0),
    makePiazzaRomaPavingMat(),
  );
  bridgeRunner.rotation.x = -Math.PI / 2;
  bridgeRunner.position.set(se.x, se.bridgeDeckY + 0.014, L.cz);
  bridgeRunner.receiveShadow = true;
  group.add(bridgeRunner);

  // Transverse soffit ribs + warm glowing ceiling lights inside the Via Sant'Euplio tunnel
  for (let pz = se.tunnelMinZ + 4; pz <= se.tunnelMaxZ - 4; pz += 6.5) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(se.w + 0.2, 0.22, 0.48), warmStoneMat);
    rib.position.set(se.x, se.ceilingY - 0.11, pz);
    group.add(rib);

    const lampHousing = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.55), ironMat);
    lampHousing.position.set(se.x, se.ceilingY - 0.04, pz + 3.25);
    group.add(lampHousing);

    const lampGlow = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 0.36), tunnelLightMat);
    lampGlow.position.set(se.x, se.ceilingY - 0.08, pz + 3.25);
    group.add(lampGlow);
  }

  // Monumental North & South Arched Portals of the Via Sant'Euplio Underpass (1932 Samonà design)
  const euplioSignMat = makeEngravedSignMat("VIA SANT'EUPLIO", 'SOTTOPASSO GIARDINO BELLINI', '#e7ddc6', '#5c4e38', '#2c251c', 768, 128);
  for (const [portalZ, dir] of [
    [se.tunnelMaxZ, 1],  // South portal (facing Via Pacini / Stesicoro)
    [se.tunnelMinZ, -1], // North portal (facing Piazza Roma / Viale Regina Margherita)
  ] as [number, number][]) {
    // Flanking portal piers (strictly outside x ∈ [-22.5, -14.5] so roadway stays 100% open!)
    for (const sx of [-1, 1]) {
      const px = se.x + sx * (se.w * 0.5 + 1.15);
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.1, se.bridgeDeckY + 1.05, 1.8), limestoneMat);
      pier.position.set(px, (se.bridgeDeckY + 1.05) * 0.5, portalZ);
      pier.castShadow = true;
      pier.receiveShadow = true;
      group.add(pier);

      const lavaBase = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.1, 1.96), lavaMat);
      lavaBase.position.set(px, 0.55, portalZ);
      group.add(lavaBase);

      // Decorative limestone urn crowning each portal pier
      const urnBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.25, 10), limestoneMat);
      urnBase.position.set(px, se.bridgeDeckY + 1.18, portalZ);
      group.add(urnBase);
      const urnBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.24, 0.55, 10), warmStoneMat);
      urnBowl.position.set(px, se.bridgeDeckY + 1.56, portalZ);
      group.add(urnBowl);

      // Safe collider ONLY on the portal piers outside the 8m roadway
      colliders.push({
        minX: px - 1.0,
        maxX: px + 1.0,
        minZ: portalZ - 0.9,
        maxZ: portalZ + 0.9,
      });
    }

    // Overhead travertine architrave & keystone fascia spanning above the 4.95m tunnel opening
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(se.w + 4.4, 1.05, 1.6), limestoneMat);
    lintel.position.set(se.x, se.ceilingY + 0.52, portalZ);
    lintel.castShadow = true;
    lintel.receiveShadow = true;
    group.add(lintel);

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(se.w + 4.8, 0.24, 1.9), travertineMat);
    cornice.position.set(se.x, se.ceilingY + 1.1, portalZ);
    group.add(cornice);

    // Subtle arched haunches on left and right upper corners of tunnel mouth
    for (const sx of [-1, 1]) {
      const haunch = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 1.5), travertineMat);
      haunch.position.set(se.x + sx * (se.w * 0.5 - 0.35), se.ceilingY - 0.15, portalZ);
      haunch.rotation.z = sx * 0.48;
      group.add(haunch);
    }

    // Engraved stone fascia plaque facing approaching traffic
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.85), euplioSignMat);
    sign.position.set(se.x, se.ceilingY + 0.55, portalZ + dir * 0.83);
    if (dir < 0) sign.rotation.y = Math.PI;
    group.add(sign);

    // Classical white limestone balustrade crowning the Cavalcavia bridge edge above the portal
    addLimestoneBalustrade(
      group,
      limestoneMat,
      se.minX - 0.2,
      portalZ - dir * 0.35,
      se.maxX + 0.2,
      portalZ - dir * 0.35,
      se.bridgeDeckY,
      1.05,
    );

    // Twin Liberty bridge lamps on the Cavalcavia parapet
    for (const lx of [se.minX + 1.2, se.maxX - 1.2]) {
      const lamp = makeLibertyLamp(ironMat, lampGlobeMat, 0.95);
      lamp.position.set(lx, se.bridgeDeckY, portalZ - dir * 0.5);
      group.add(lamp);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. INGRESSO PRINCIPALE DA VIA ETNEA (1932) & SCALINATA MONUMENTALE
  // ═══════════════════════════════════════════════════════════════════════════
  const st = L.etneaStair;
  const stepCount = 26;
  const stairW = st.maxZ - st.minZ; // 24m grand sweeping staircase
  const stairSpanX = st.maxX - st.minX; // 8.3m run
  const stepRun = stairSpanX / stepCount;

  // Solid sloped staircase under-structure + crisp uniform linear stepped limestone treads
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 0.5) / stepCount;
    const sx = st.maxX - t * stairSpanX;
    const sy = sidewalk + (se.bridgeDeckY - sidewalk) * t;
    const stepH = Math.max(0.24, sy);
    const stepMesh = new THREE.Mesh(
      new THREE.BoxGeometry(stepRun + 0.14, stepH, stairW),
      i % 2 === 0 ? limestoneMat : warmStoneMat,
    );
    stepMesh.position.set(sx, stepH * 0.5, L.cz);
    stepMesh.castShadow = true;
    stepMesh.receiveShadow = true;
    group.add(stepMesh);
  }

  // Central decorative stepped lava-stone cheek walls flanking the main stair bay (flush with linear slope)
  for (const dz of [-4.2, 4.2]) {
    const runnerLen = Math.hypot(stairSpanX, se.bridgeDeckY - sidewalk);
    const runner = new THREE.Mesh(new THREE.BoxGeometry(runnerLen, 0.28, 0.52), lavaMat);
    runner.position.set((st.minX + st.maxX) * 0.5, (sidewalk + se.bridgeDeckY) * 0.5 + 0.12, L.cz + dz);
    runner.rotation.z = -Math.atan2(se.bridgeDeckY - sidewalk, stairSpanX);
    runner.castShadow = true;
    group.add(runner);
  }

  // Stepped flanking limestone parapet walls + lamps along the grand staircase
  for (const sz of [st.minZ - 0.55, st.maxZ + 0.55]) {
    const paraLen = Math.hypot(stairSpanX + 0.4, se.bridgeDeckY - sidewalk);
    const rampWall = new THREE.Mesh(new THREE.BoxGeometry(paraLen, 1.35, 0.9), limestoneMat);
    rampWall.position.set((st.minX + st.maxX) * 0.5, (sidewalk + se.bridgeDeckY) * 0.5 + 0.45, sz);
    rampWall.rotation.z = -Math.atan2(se.bridgeDeckY - sidewalk, stairSpanX);
    rampWall.castShadow = true;
    rampWall.receiveShadow = true;
    group.add(rampWall);

    const botLamp = makeLibertyLamp(ironMat, lampGlobeMat, 1.05);
    botLamp.position.set(st.maxX + 0.3, sidewalk + 0.65, sz);
    group.add(botLamp);

    const topLamp = makeLibertyLamp(ironMat, lampGlobeMat, 1.05);
    topLamp.position.set(st.minX - 0.2, se.bridgeDeckY + 0.55, sz);
    group.add(topLamp);
  }

  // Iconic 1932 Via Etnea Monumental Portal ("GIARDINO BELLINI")
  const portalX = L.maxX - 0.45;
  const belliniHeaderMat = makeEngravedSignMat('GIARDINO BELLINI', 'INGRESSO MONUMENTALE · VIA ETNEA', '#e7ddc6', '#5c4e38', '#2c251c', 1280, 128);
  for (const pz of [L.cz - 6.6, L.cz + 6.6]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.5, 6.2, 1.6), limestoneMat);
    pier.position.set(portalX, sidewalk + 3.1, pz);
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.0, 1.85), lavaMat);
    plinth.position.set(portalX, sidewalk + 0.5, pz);
    group.add(plinth);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), warmStoneMat);
    finial.position.set(portalX, sidewalk + 6.55, pz);
    group.add(finial);

    colliders.push({ minX: portalX - 0.85, maxX: portalX + 0.85, minZ: pz - 0.9, maxZ: pz + 0.9 });
  }
  const portalBeam = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.25, 15.2), limestoneMat);
  portalBeam.position.set(portalX, sidewalk + 5.7, L.cz);
  portalBeam.castShadow = true;
  group.add(portalBeam);

  const portalPediment = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.32, 15.8), travertineMat);
  portalPediment.position.set(portalX, sidewalk + 6.42, L.cz);
  group.add(portalPediment);

  const headerEast = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 1.02), belliniHeaderMat);
  headerEast.position.set(portalX + 0.72, sidewalk + 5.7, L.cz);
  headerEast.rotation.y = Math.PI / 2;
  group.add(headerEast);

  const headerWest = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 1.02), belliniHeaderMat);
  headerWest.position.set(portalX - 0.72, sidewalk + 5.7, L.cz);
  headerWest.rotation.y = -Math.PI / 2;
  group.add(headerWest);

  // Ornamental wrought-iron fence flanking the Via Etnea frontage (north & south of portal)
  for (const [zA, zB] of [
    [L.minZ + 1.5, L.cz - 7.5],
    [L.cz + 7.5, L.maxZ - 1.5],
  ] as [number, number][]) {
    const fLen = zB - zA;
    const fz = (zA + zB) * 0.5;
    const lowWall = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.2, fLen), lavaMat);
    lowWall.position.set(portalX, sidewalk + 0.6, fz);
    lowWall.castShadow = true;
    lowWall.receiveShadow = true;
    group.add(lowWall);

    const coping = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, fLen), limestoneMat);
    coping.position.set(portalX, sidewalk + 1.29, fz);
    group.add(coping);

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, fLen), ironMat);
    topBar.position.set(portalX, sidewalk + 2.75, fz);
    group.add(topBar);

    for (let z = zA + 0.6; z < zB - 0.3; z += 0.9) {
      const picket = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.45, 5), ironMat);
      picket.position.set(portalX, sidewalk + 2.05, z);
      group.add(picket);
    }

    // Periodic stone piers along Via Etnea fence
    for (let z = zA; z <= zB + 0.1; z += 11.0) {
      const fPier = new THREE.Mesh(new THREE.BoxGeometry(1.05, 3.0, 1.05), limestoneMat);
      fPier.position.set(portalX, sidewalk + 1.5, z);
      fPier.castShadow = true;
      group.add(fPier);
    }
    colliders.push({ minX: portalX - 0.55, maxX: portalX + 0.55, minZ: zA, maxZ: zB });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. VASCA DEI CIGNI (Swan Pond) & BUSTO DI VINCENZO BELLINI (1866)
  // ═══════════════════════════════════════════════════════════════════════════
  const vc = L.vascaCigni;
  const vcY = getGroundHeight(vc.x, vc.z, 6.0);
  const pondGroup = new THREE.Group();
  pondGroup.position.set(vc.x, vcY, vc.z);

  // Elliptical limestone basin wall, coping rim, dark floor & turquoise water
  const pondWall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 0.62, 32, 1, true), limestoneMat);
  pondWall.scale.set(4.5, 1, 6.2);
  pondWall.position.y = 0.31;
  pondWall.castShadow = true;
  pondWall.receiveShadow = true;
  pondGroup.add(pondWall);

  const pondRim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.065, 8, 32), travertineMat);
  pondRim.rotation.x = Math.PI / 2;
  pondRim.scale.set(4.5, 6.2, 1.4);
  pondRim.position.y = 0.62;
  pondGroup.add(pondRim);

  const pondWater = new THREE.Mesh(new THREE.CircleGeometry(1, 32), waterMat);
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.scale.set(4.35, 6.05, 1);
  pondWater.position.y = 0.52;
  pondGroup.add(pondWater);

  // Central sculpted stone fountain pedestal & 2-tier classical marble bowls
  const rockBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 0.65, 12), travertineMat);
  rockBase.position.set(0, 0.56, 0);
  rockBase.castShadow = true;
  pondGroup.add(rockBase);

  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2;
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), lavaMat);
    boulder.position.set(Math.cos(a) * 1.05, 0.52, Math.sin(a) * 1.05);
    boulder.scale.set(1.1, 0.72, 1.0);
    pondGroup.add(boulder);
  }

  const bowlStem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 1.45, 12), marbleMat);
  bowlStem.position.set(0, 1.48, 0);
  pondGroup.add(bowlStem);

  const lowerBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 0.48, 0.36, 16), marbleMat);
  lowerBowl.position.set(0, 1.92, 0);
  pondGroup.add(lowerBowl);

  const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.28, 0.28, 14), marbleMat);
  upperBowl.position.set(0, 2.58, 0);
  pondGroup.add(upperBowl);

  const jetTop = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.95, 8), waterMat);
  jetTop.position.set(0, 3.12, 0);
  pondGroup.add(jetTop);

  // 4 floating white sculpted swans around the pond
  const swanPos: [number, number, number][] = [
    [1.9, 2.4, 0.6],
    [-1.8, -2.2, -2.3],
    [1.6, -2.8, 2.2],
    [-2.0, 1.9, -0.5],
  ];
  for (const [sx, sz, rot] of swanPos) {
    const swan = makeSwan(swanWhiteMat, beakOrangeMat);
    swan.position.set(sx, 0.48, sz);
    swan.rotation.y = rot;
    pondGroup.add(swan);
  }
  group.add(pondGroup);
  circles.push({ x: vc.x, z: vc.z, r: 4.9 });

  // Busto di Vincenzo Bellini (1866) on an elevated marble pedestal south-west of Vasca dei Cigni
  const bb = L.bustoBellini;
  const bbY = getGroundHeight(bb.x, bb.z, 6.0);
  const belliniBust = makeMarbleBust(limestoneMat, marbleMat, 1.32);
  belliniBust.position.set(bb.x, bbY, bb.z);
  belliniBust.rotation.y = Math.PI * 0.25;
  group.add(belliniBust);
  circles.push({ x: bb.x, z: bb.z, r: 1.1 });

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. OROLOGIO FLOREALE & "CATANIA" BOTANICAL CALENDAR
  // ═══════════════════════════════════════════════════════════════════════════
  const oc = L.orologioFloreale;
  const ocY = getGroundHeight(oc.x, oc.z, 6.0);
  const clockGroup = new THREE.Group();
  clockGroup.position.set(oc.x, ocY + 0.12, oc.z);
  clockGroup.rotation.z = -0.34; // tilted cleanly toward Via Etnea (+x)

  const outerHedge = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.34, 8, 28), shrubGreenMat);
  outerHedge.rotation.x = Math.PI / 2;
  outerHedge.position.y = 0.22;
  clockGroup.add(outerHedge);

  const flowerDial = new THREE.Mesh(new THREE.CylinderGeometry(3.75, 4.1, 0.34, 28), new THREE.MeshStandardMaterial({ color: 0x3b843d, roughness: 0.92 }));
  flowerDial.position.y = 0.12;
  flowerDial.receiveShadow = true;
  clockGroup.add(flowerDial);

  const crimsonRing = new THREE.Mesh(new THREE.RingGeometry(2.65, 3.35, 28), new THREE.MeshStandardMaterial({ color: 0xc94d44, roughness: 0.9 }));
  crimsonRing.rotation.x = -Math.PI / 2;
  crimsonRing.position.y = 0.305;
  clockGroup.add(crimsonRing);

  const goldRing = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.1, 28), new THREE.MeshStandardMaterial({ color: 0xe3be4d, roughness: 0.88 }));
  goldRing.rotation.x = -Math.PI / 2;
  goldRing.position.y = 0.308;
  clockGroup.add(goldRing);

  // 12 floral hour markers
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    const isCardinal = h % 3 === 0;
    const marker = new THREE.Mesh(
      new THREE.BoxGeometry(isCardinal ? 0.56 : 0.32, 0.16, isCardinal ? 0.26 : 0.16),
      marbleMat,
    );
    marker.position.set(Math.cos(a) * 3.0, 0.36, Math.sin(a) * 3.0);
    marker.rotation.y = -a;
    clockGroup.add(marker);
  }

  // Sculpted boxwood clock hands & gilded center finial
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 0.24), shrubGreenMat);
  hourHand.position.set(0.65, 0.42, -0.45);
  hourHand.rotation.y = 0.62;
  clockGroup.add(hourHand);

  const minHand = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.16, 0.18), shrubGreenMat);
  minHand.position.set(-0.25, 0.46, 0.95);
  minHand.rotation.y = -1.3;
  clockGroup.add(minHand);

  const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.26, 12), goldMat);
  boss.position.y = 0.46;
  clockGroup.add(boss);

  // Botanical "CATANIA · GIARDINO BELLINI" floral calendar bed angled cleanly toward Via Etnea & Cavalcavia
  const calendarBed = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.26, 5.6), makeFloralCalendarMat());
  calendarBed.position.set(4.35, 0.52, 0);
  calendarBed.rotation.y = Math.PI / 2;
  calendarBed.rotation.x = -0.25;
  clockGroup.add(calendarBed);

  group.add(clockGroup);
  circles.push({ x: oc.x, z: oc.z, r: 4.1 });

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. COLLINA SUD — CHIOSCO DELLA MUSICA (1879 Neo-Moorish / Liberty Bandstand)
  // ═══════════════════════════════════════════════════════════════════════════
  const cs = L.collinaSud;
  const csBaseY = getGroundHeight(cs.x, cs.z, 6.0) - 0.55;
  const chiosco = new THREE.Group();
  chiosco.position.set(cs.x, csBaseY, cs.z);

  // Octagonal stone podium with lava plinth & stepped marble cornice
  const podiumLava = new THREE.Mesh(new THREE.CylinderGeometry(5.55, 5.85, 0.55, 8), lavaMat);
  podiumLava.position.y = 0.275;
  podiumLava.receiveShadow = true;
  chiosco.add(podiumLava);

  const podiumStone = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.45, 0.72, 8), limestoneMat);
  podiumStone.position.y = 0.85;
  podiumStone.castShadow = true;
  podiumStone.receiveShadow = true;
  chiosco.add(podiumStone);

  const podiumFloor = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.0, 0.14, 8), marbleMat);
  podiumFloor.position.y = 1.24;
  podiumFloor.receiveShadow = true;
  chiosco.add(podiumFloor);

  // Four-sided access stairs climbing onto the bandstand podium
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.28, 0.42), travertineMat);
      const dist = 5.35 + (2 - s) * 0.42;
      step.position.set(Math.sin(a) * dist, 0.2 + s * 0.34, Math.cos(a) * dist);
      step.rotation.y = a;
      chiosco.add(step);
    }
  }

  // 8 slender Liberty cast-iron columns, Moorish arch spandrels & filigree railings
  const colR = 4.55;
  const colH = 4.35;
  const floorY = 1.3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const cx = Math.cos(a) * colR;
    const cz = Math.sin(a) * colR;

    const colBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.48, 8), greenIronMat);
    colBase.position.set(cx, floorY + 0.24, cz);
    chiosco.add(colBase);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, colH - 0.8, 10), greenIronMat);
    shaft.position.set(cx, floorY + 0.48 + (colH - 0.8) * 0.5, cz);
    shaft.castShadow = true;
    chiosco.add(shaft);

    const capital = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.13, 0.38, 8), goldMat);
    capital.position.set(cx, floorY + colH - 0.19, cz);
    chiosco.add(capital);

    // Connect adjacent columns with Moorish arch fascia & wrought-iron parapet rail (skip 2 entry faces)
    const aNext = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    const nx = Math.cos(aNext) * colR;
    const nz = Math.sin(aNext) * colR;
    const mx = (cx + nx) * 0.5;
    const mz = (cz + nz) * 0.5;
    const span = Math.hypot(nx - cx, nz - cz);
    const faceRot = -Math.atan2(nz - cz, nx - cx);

    const friezeBeam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.1, 0.56, 0.24), limestoneMat);
    friezeBeam.position.set(mx, floorY + colH + 0.18, mz);
    friezeBeam.rotation.y = faceRot;
    friezeBeam.castShadow = true;
    chiosco.add(friezeBeam);

    // Decorative Moorish scalloped drop arch beneath frieze
    const archTrim = new THREE.Mesh(new THREE.BoxGeometry(span * 0.72, 0.34, 0.16), greenIronMat);
    archTrim.position.set(mx, floorY + colH - 0.18, mz);
    archTrim.rotation.y = faceRot;
    chiosco.add(archTrim);

    if (i % 2 === 1) {
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(span, 0.08, 0.12), greenIronMat);
      railTop.position.set(mx, floorY + 0.95, mz);
      railTop.rotation.y = faceRot;
      chiosco.add(railTop);
      for (let b = 1; b <= 5; b++) {
        const f = b / 6;
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.92, 5), greenIronMat);
        bar.position.set(cx + (nx - cx) * f, floorY + 0.48, cz + (nz - cz) * f);
        chiosco.add(bar);
      }
    }
  }

  // Molded cornice ring, ribbed verdigris copper dome, lantern cupola & gilded spire
  const roofCornice = new THREE.Mesh(new THREE.CylinderGeometry(5.15, 4.95, 0.32, 8), travertineMat);
  roofCornice.position.y = floorY + colH + 0.58;
  roofCornice.castShadow = true;
  chiosco.add(roofCornice);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(4.65, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    copperDomeMat,
  );
  dome.scale.set(1, 0.78, 1);
  dome.position.y = floorY + colH + 0.66;
  dome.castShadow = true;
  chiosco.add(dome);

  const cupolaDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.32, 0.92, 8), lampGlobeMat);
  cupolaDrum.position.y = floorY + colH + 4.32;
  chiosco.add(cupolaDrum);

  const cupolaCap = new THREE.Mesh(new THREE.ConeGeometry(1.38, 1.25, 8), copperDomeMat);
  cupolaCap.position.y = floorY + colH + 5.38;
  chiosco.add(cupolaCap);

  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.1, 1.2, 6), goldMat);
  finial.position.y = floorY + colH + 6.42;
  chiosco.add(finial);

  const pendant = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), lampGlobeMat);
  pendant.position.y = floorY + colH - 0.55;
  chiosco.add(pendant);

  group.add(chiosco);
  circles.push({ x: cs.x, z: cs.z, r: 5.1 });

  // ═══════════════════════════════════════════════════════════════════════════
  // 7. COLLINA NORD (COLLINA DEL SALVATORE) — BELVEDERE & PERGOLA GAZEBO
  // ═══════════════════════════════════════════════════════════════════════════
  const cn = L.collinaNord;
  const cnY = getGroundHeight(cn.x, cn.z, 6.0);
  const belvedere = new THREE.Group();
  belvedere.position.set(cn.x, cnY, cn.z);

  // Circular paved stone belvedere terrace overlooking Piazza Roma & Mount Etna
  const terraceDisc = new THREE.Mesh(new THREE.CylinderGeometry(6.3, 6.6, 0.32, 24), travertineMat);
  terraceDisc.position.y = 0.02;
  terraceDisc.receiveShadow = true;
  belvedere.add(terraceDisc);

  // Timber & wrought-iron pergola gazebo (homage to historic Chiosco del Salvatore)
  const pergR = 3.8;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = Math.cos(a) * pergR;
    const pz = Math.sin(a) * pergR;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.25, 8), woodMat);
    post.position.set(px, 1.75, pz);
    post.castShadow = true;
    belvedere.add(post);

    const rafter = new THREE.Mesh(new THREE.BoxGeometry(pergR * 2.15, 0.16, 0.16), woodMat);
    rafter.position.set(0, 3.45, 0);
    rafter.rotation.y = a;
    belvedere.add(rafter);
  }
  const pergRing = new THREE.Mesh(new THREE.TorusGeometry(pergR, 0.14, 8, 24), woodMat);
  pergRing.rotation.x = Math.PI / 2;
  pergRing.position.y = 3.38;
  belvedere.add(pergRing);

  const vineCrown = new THREE.Mesh(new THREE.TorusGeometry(pergR - 0.1, 0.28, 7, 20), shrubGreenMat);
  vineCrown.rotation.x = Math.PI / 2;
  vineCrown.position.y = 3.62;
  belvedere.add(vineCrown);

  const belvLamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lampGlobeMat);
  belvLamp.position.y = 3.15;
  belvedere.add(belvLamp);

  // Panoramic benches on the northern rim facing Piazza Roma & Etna
  for (const ang of [-Math.PI * 0.72, -Math.PI * 0.28, Math.PI * 0.28, Math.PI * 0.72]) {
    const bench = makeParkBench(woodMat, ironMat);
    bench.position.set(Math.cos(ang) * 5.2, 0.16, Math.sin(ang) * 5.2);
    bench.rotation.y = -ang + Math.PI * 0.5;
    belvedere.add(bench);
  }

  group.add(belvedere);
  circles.push({ x: cn.x, z: cn.z, r: 2.2 });

  // ═══════════════════════════════════════════════════════════════════════════
  // 8. VIALE DEGLI UOMINI ILLUSTRI (10 Marble Busts) + PROMENADE BENCHES & LAMPS
  // ═══════════════════════════════════════════════════════════════════════════
  const VZ = L.cz - (-390.0);
  const bustZs = [-421, -412, -403, -377, -368, -359].map((z) => z + VZ);
  for (const bz of bustZs) {
    for (const [bx, rotY] of [
      [L.vialeUominiIllustriX - 3.6, Math.PI / 2],
      [L.vialeUominiIllustriX + 3.6, -Math.PI / 2],
    ] as [number, number][]) {
      const by = getGroundHeight(bx, bz, 6.0);
      const bust = makeMarbleBust(limestoneMat, marbleMat, 0.96);
      bust.position.set(bx, by, bz);
      bust.rotation.y = rotY;
      group.add(bust);
      circles.push({ x: bx, z: bz, r: 0.72 });
    }
  }

  // Park benches & Liberty lamps along the central avenue, Piazzale Centrale & Viale Uomini Illustri
  const benchSpecs: [number, number, number][] = [
    [-26.0, -383.5 + VZ, 0],
    [-26.0, -396.5 + VZ, Math.PI],
    [-33.5, -383.5 + VZ, 0],
    [-33.5, -396.5 + VZ, Math.PI],
    [-46.0, -384.2 + VZ, 0],
    [-54.0, -384.2 + VZ, 0],
    [-46.0, -395.8 + VZ, Math.PI],
    [-54.0, -395.8 + VZ, Math.PI],
    [-60.2, -373.0 + VZ, -Math.PI / 2],
    [-60.2, -407.0 + VZ, -Math.PI / 2],
  ];
  for (const [bx, bz, rot] of benchSpecs) {
    const b = makeParkBench(woodMat, ironMat);
    b.position.set(bx, getGroundHeight(bx, bz, 6.0), bz);
    b.rotation.y = rot;
    group.add(b);
  }

  const lampSpots: [number, number][] = [
    [-25.2, -385.5 + VZ], [-25.2, -394.5 + VZ],
    [-34.8, -385.5 + VZ], [-34.8, -394.5 + VZ],
    [-44.5, -385.5 + VZ], [-44.5, -394.5 + VZ],
    [-55.5, -385.5 + VZ], [-55.5, -394.5 + VZ],
    [-60.5, -364.0 + VZ], [-60.5, -382.0 + VZ], [-60.5, -398.0 + VZ], [-60.5, -416.0 + VZ],
    [-34.0, -404.0 + VZ], [-34.0, -376.0 + VZ],
  ];
  for (const [lx, lz] of lampSpots) {
    const lamp = makeLibertyLamp(ironMat, lampGlobeMat, 1.0);
    lamp.position.set(lx, getGroundHeight(lx, lz, 6.0), lz);
    group.add(lamp);
    circles.push({ x: lx, z: lz, r: 0.32 });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 9. PERIMETER RETAINING WALLS (With 3 Clean Walkable Entrances)
  // ═══════════════════════════════════════════════════════════════════════════
  const addRetainingWall = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    height = 5.35,
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.5) return;
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const ang = -Math.atan2(dz, dx);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(len, height, 1.35), lavaMat);
    wall.position.set(cx, height * 0.5, cz);
    wall.rotation.y = ang;
    wall.castShadow = true;
    wall.receiveShadow = true;
    group.add(wall);

    const coping = new THREE.Mesh(new THREE.BoxGeometry(len + 0.16, 0.28, 1.55), limestoneMat);
    coping.position.set(cx, height + 0.14, cz);
    coping.rotation.y = ang;
    group.add(coping);

    addLimestoneBalustrade(group, limestoneMat, x1, z1, x2, z2, height + 0.28, 0.92, 0.9);

    const isHoriz = Math.abs(dz) < Math.abs(dx);
    colliders.push({
      minX: Math.min(x1, x2) - (isHoriz ? 0.1 : 0.72),
      maxX: Math.max(x1, x2) + (isHoriz ? 0.1 : 0.72),
      minZ: Math.min(z1, z2) - (isHoriz ? 0.72 : 0.1),
      maxZ: Math.max(z1, z2) + (isHoriz ? 0.72 : 0.1),
    });
  };

  // South retaining wall along Via Pacini (z = -348.5), stopping cleanly west of Via Sant'Euplio
  addRetainingWall(L.minX + 0.8, L.maxZ - 0.8, se.minX - 0.8, L.maxZ - 0.8);

  // North retaining wall along Viale Regina Margherita (z = -431.2), cleanly split for Seconda Entrata Nord (Piazza Roma)
  addRetainingWall(L.minX + 0.8, L.minZ + 0.8, L.piazzaRomaGate.minX - 0.8, L.minZ + 0.8);
  addRetainingWall(L.piazzaRomaGate.maxX + 0.8, L.minZ + 0.8, se.minX - 0.8, L.minZ + 0.8);

  // East retaining walls facing Via Sant'Euplio north & south approaches (closing the elevated plateau cleanly!)
  addRetainingWall(se.minX - 0.8, L.maxZ - 0.8, se.minX - 0.8, se.tunnelMaxZ + 0.6);
  addRetainingWall(se.minX - 0.8, se.tunnelMinZ - 0.6, se.minX - 0.8, L.minZ + 0.8);

  // West retaining wall along Via Salvatore Tomaselli (x = -72.2), cleanly split for Ingresso Ovest
  addRetainingWall(L.minX + 0.8, L.minZ + 0.8, L.minX + 0.8, L.tomaselliGate.minZ - 0.6);
  addRetainingWall(L.minX + 0.8, L.tomaselliGate.maxZ + 0.6, L.minX + 0.8, L.maxZ - 0.8);

  // West entrance (Via Salvatore Tomaselli) stone staircase & flanking gate piers
  const tg = L.tomaselliGate;
  for (let i = 0; i < 16; i++) {
    const t = (i + 0.5) / 16;
    const sx = tg.minX + t * (tg.maxX - tg.minX);
    const sy = sidewalk + (se.bridgeDeckY - sidewalk) * t;
    const stp = new THREE.Mesh(new THREE.BoxGeometry(0.75, Math.max(0.24, sy), tg.maxZ - tg.minZ - 1.2), limestoneMat);
    stp.position.set(sx, Math.max(0.24, sy) * 0.5, L.cz);
    stp.receiveShadow = true;
    group.add(stp);
  }
  for (const gz of [tg.minZ - 0.2, tg.maxZ + 0.2]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.2, 1.4), limestoneMat);
    pier.position.set(tg.minX + 0.7, sidewalk + 2.1, gz);
    pier.castShadow = true;
    group.add(pier);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 10. SECONDA ENTRATA NORD (INGRESSO PIAZZA ROMA) + PORTINERIA NORD
  // ═══════════════════════════════════════════════════════════════════════════
  const pg = L.piazzaRomaGate;
  const northGateSteps = 22;
  const northGateSpan = pg.maxZ - pg.minZ; // 17m gentle ceremonial climb
  const northStepRun = northGateSpan / northGateSteps;

  for (let i = 0; i < northGateSteps; i++) {
    const t = (i + 0.5) / northGateSteps;
    const sz = pg.minZ + t * northGateSpan;
    const sy = sidewalk + (se.bridgeDeckY - sidewalk) * t;
    const h = Math.max(0.26, sy);
    const tread = new THREE.Mesh(
      new THREE.BoxGeometry(pg.maxX - pg.minX - 1.2, h, northStepRun + 0.14),
      i % 2 === 0 ? travertineMat : limestoneMat,
    );
    tread.position.set(pg.cx, h * 0.5, sz);
    tread.castShadow = true;
    tread.receiveShadow = true;
    group.add(tread);
  }

  // Stepped side wing walls & Liberty lamps framing the Piazza Roma north staircase
  for (const sx of [pg.minX + 0.4, pg.maxX - 0.4]) {
    const wingLen = Math.hypot(northGateSpan, se.bridgeDeckY - sidewalk);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, wingLen), limestoneMat);
    wing.position.set(sx, (sidewalk + se.bridgeDeckY) * 0.5 + 0.38, (pg.minZ + pg.maxZ) * 0.5);
    wing.rotation.x = -Math.atan2(se.bridgeDeckY - sidewalk, northGateSpan);
    wing.castShadow = true;
    wing.receiveShadow = true;
    group.add(wing);

    const lampTop = makeLibertyLamp(ironMat, lampGlobeMat, 1.0);
    lampTop.position.set(sx, se.bridgeDeckY + 0.5, pg.maxZ);
    group.add(lampTop);
  }

  // Monumental North Gate Portal facing Piazza Roma ("VILLA BELLINI · PIAZZA ROMA")
  const northGateZ = pg.minZ + 0.55;
  const northSignMat = makeEngravedSignMat('VILLA BELLINI', 'SECONDA ENTRATA · PIAZZA ROMA', '#e7ddc6', '#5c4e38', '#2c251c', 1200, 128);
  for (const gx of [pg.cx - 5.4, pg.cx + 5.4]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.8, 1.6), limestoneMat);
    pier.position.set(gx, sidewalk + 2.9, northGateZ);
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.05, 1.85), lavaMat);
    base.position.set(gx, sidewalk + 0.525, northGateZ);
    group.add(base);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 1.9), travertineMat);
    cap.position.set(gx, sidewalk + 5.95, northGateZ);
    group.add(cap);

    const lamp = makeLibertyLamp(ironMat, lampGlobeMat, 0.78);
    lamp.position.set(gx, sidewalk + 6.1, northGateZ);
    group.add(lamp);

    colliders.push({ minX: gx - 0.9, maxX: gx + 0.9, minZ: northGateZ - 0.9, maxZ: northGateZ + 0.9 });
  }

  const northArchBeam = new THREE.Mesh(new THREE.BoxGeometry(12.6, 1.12, 1.25), limestoneMat);
  northArchBeam.position.set(pg.cx, sidewalk + 5.35, northGateZ);
  northArchBeam.castShadow = true;
  group.add(northArchBeam);

  // Decorative wrought-iron scroll crest over north portal
  const crestArch = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.08, 6, 20, Math.PI), ironMat);
  crestArch.position.set(pg.cx, sidewalk + 5.9, northGateZ);
  group.add(crestArch);

  const northSignFront = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 0.92), northSignMat);
  northSignFront.position.set(pg.cx, sidewalk + 5.35, northGateZ - 0.65);
  northSignFront.rotation.y = Math.PI;
  group.add(northSignFront);

  const northSignBack = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 0.92), northSignMat);
  northSignBack.position.set(pg.cx, sidewalk + 5.35, northGateZ + 0.65);
  group.add(northSignBack);

  // Portineria Nord (Sicilian custodian lodge beside the Piazza Roma gate)
  const lodgeX = pg.minX - 3.6;
  const lodgeZ = pg.minZ + 3.2;
  const lodgeGroup = new THREE.Group();
  lodgeGroup.position.set(lodgeX, sidewalk, lodgeZ);
  const lodgeBody = new THREE.Mesh(new RoundedBoxGeometry(5.0, 4.2, 4.6, 2, 0.14), warmStoneMat);
  lodgeBody.position.y = 2.1;
  lodgeBody.castShadow = true;
  lodgeBody.receiveShadow = true;
  lodgeGroup.add(lodgeBody);
  const lodgePlinth = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.85, 4.8), lavaMat);
  lodgePlinth.position.y = 0.425;
  lodgeGroup.add(lodgePlinth);
  const lodgeRoof = new THREE.Mesh(new THREE.ConeGeometry(4.05, 1.55, 4), terracottaMat);
  lodgeRoof.rotation.y = Math.PI / 4;
  lodgeRoof.position.y = 4.95;
  lodgeRoof.castShadow = true;
  lodgeGroup.add(lodgeRoof);
  const lodgeWin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 0.14), glassMat);
  lodgeWin.position.set(0, 2.25, -2.32);
  lodgeGroup.add(lodgeWin);
  group.add(lodgeGroup);
  colliders.push({ minX: lodgeX - 2.6, maxX: lodgeX + 2.6, minZ: lodgeZ - 2.4, maxZ: lodgeZ + 2.4 });

  // ═══════════════════════════════════════════════════════════════════════════
  // 11. PIAZZA ROMA (Urban Square Directly Facing Seconda Entrata Nord)
  // ═══════════════════════════════════════════════════════════════════════════
  const prW = pr.maxX - pr.minX; // 46.5m
  const prD = pr.maxZ - pr.minZ; // 39.0m
  const prSlab = new THREE.Mesh(new RoundedBoxGeometry(prW, PAVE_Y, prD, 2, 0.12), makePiazzaRomaPavingMat());
  prSlab.position.set(pr.cx, PAVE_Y * 0.5, pr.cz);
  prSlab.receiveShadow = true;
  group.add(prSlab);

  // Decorative travertine promenade band connecting Piazza Roma directly to Seconda Entrata Nord
  const walkBand = new THREE.Mesh(new THREE.PlaneGeometry(11.0, prD - 4.0), travertineMat);
  walkBand.rotation.x = -Math.PI / 2;
  walkBand.position.set(pg.cx, PAVE_Y + 0.012, pr.cz);
  walkBand.receiveShadow = true;
  group.add(walkBand);

  // Central Landscaped Garden Island & Fontana / Monumento di Piazza Roma
  const fX = pr.fountainX;
  const fZ = pr.fountainZ;
  const prIsland = new THREE.Group();
  prIsland.position.set(fX, PAVE_Y, fZ);

  const islandCurb = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 8.65, 0.24, 32), limestoneMat);
  islandCurb.position.y = 0.12;
  islandCurb.receiveShadow = true;
  prIsland.add(islandCurb);

  const islandLawn = new THREE.Mesh(
    new THREE.CylinderGeometry(8.05, 8.05, 0.28, 32),
    new THREE.MeshStandardMaterial({ color: 0x458042, roughness: 0.94 }),
  );
  islandLawn.position.y = 0.13;
  islandLawn.receiveShadow = true;
  prIsland.add(islandLawn);

  // Central marble basin & commemorative Piazza Roma fountain monument
  const prBasin = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.65, 0.68, 24), limestoneMat);
  prBasin.position.y = 0.52;
  prBasin.castShadow = true;
  prBasin.receiveShadow = true;
  prIsland.add(prBasin);

  const prWater = new THREE.Mesh(new THREE.CylinderGeometry(3.08, 3.08, 0.12, 24), waterMat);
  prWater.position.y = 0.82;
  prIsland.add(prWater);

  const prPedestal = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.25, 1.45), travertineMat);
  prPedestal.position.y = 1.65;
  prPedestal.castShadow = true;
  prIsland.add(prPedestal);

  const prBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 0.68, 0.42, 18), marbleMat);
  prBowl.position.y = 2.88;
  prBowl.castShadow = true;
  prIsland.add(prBowl);

  const prObelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 2.3, 8), marbleMat);
  prObelisk.position.y = 4.18;
  prObelisk.castShadow = true;
  prIsland.add(prObelisk);

  const prCap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), goldMat);
  prCap.position.y = 5.45;
  prIsland.add(prCap);

  const prJet = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.15, 8), waterMat);
  prJet.position.y = 3.5;
  prIsland.add(prJet);

  const prPlaqueMat = makeEngravedSignMat('PIAZZA ROMA', undefined, '#f0e6d0', '#6a5b42', '#2b241b', 512, 128);
  for (const dir of [-1, 1]) {
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.34), prPlaqueMat);
    plaque.position.set(0, 1.95, dir * 0.74);
    if (dir < 0) plaque.rotation.y = Math.PI;
    prIsland.add(plaque);
  }

  // Flowering oleander bushes & curved benches ringing the Piazza Roma garden island
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const ox = Math.cos(a) * 6.0;
    const oz = Math.sin(a) * 6.0;
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), shrubGreenMat);
    bush.position.set(ox, 0.72, oz);
    bush.scale.set(1.2, 0.82, 1.15);
    bush.castShadow = true;
    prIsland.add(bush);
    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 7, 6),
      i % 2 === 0 ? oleanderPinkMat : oleanderWhiteMat,
    );
    bloom.position.set(ox + 0.25, 1.25, oz - 0.15);
    prIsland.add(bloom);

    if (i % 2 === 0) {
      const bench = makeParkBench(woodMat, ironMat);
      bench.position.set(Math.cos(a + 0.4) * 9.6, 0, Math.sin(a + 0.4) * 9.6);
      bench.rotation.y = -(a + 0.4) + Math.PI * 0.5;
      prIsland.add(bench);
    }
  }
  group.add(prIsland);
  circles.push({ x: fX, z: fZ, r: 4.2 });

  // Sicilian Liberty Edicola / Chiosco di Piazza Roma (southeast corner near Via Etnea)
  const edX = -12.8;
  const edZ = pr.maxZ - 6.8;
  const edicola = new THREE.Group();
  edicola.position.set(edX, PAVE_Y, edZ);

  const edBase = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.5, 0.35, 8), lavaMat);
  edBase.position.y = 0.175;
  edicola.add(edBase);
  const edBody = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.2, 2.7, 8), greenIronMat);
  edBody.position.y = 1.7;
  edBody.castShadow = true;
  edBody.receiveShadow = true;
  edicola.add(edBody);
  const edCounter = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.38, 0.16, 8), travertineMat);
  edCounter.position.y = 1.28;
  edicola.add(edCounter);
  const edGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.2, 1.05, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffefc9,
      roughness: 0.22,
      metalness: 0.12,
      emissive: 0xffd58a,
      emissiveIntensity: 0.55,
    }),
  );
  edGlass.position.y = 2.02;
  edicola.add(edGlass);
  const edEave = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 2.55, 0.28, 8), terracottaMat);
  edEave.position.y = 3.16;
  edicola.add(edEave);
  const edRoof = new THREE.Mesh(new THREE.ConeGeometry(2.72, 1.55, 8), copperDomeMat);
  edRoof.position.y = 4.08;
  edRoof.castShadow = true;
  edicola.add(edRoof);
  const edSignMat = makeEngravedSignMat('CHIOSCO · PIAZZA ROMA', undefined, '#203b2e', '#dfb84c', '#f5e7bd', 768, 128);
  for (const rotY of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
    const edSign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.44), edSignMat);
    edSign.position.set(Math.sin(rotY) * 2.48, 3.16, Math.cos(rotY) * 2.48);
    edSign.rotation.y = rotY;
    edicola.add(edSign);
  }
  group.add(edicola);
  circles.push({ x: edX, z: edZ, r: 2.7 });

  // Fermata AMTS Piazza Roma (glass & steel Catania bus shelter + AMTS route totem facing Viale Regina Margherita)
  const busX = -21.5;
  const busZ = pr.maxZ - 1.8;
  const shelter = new THREE.Group();
  shelter.position.set(busX, PAVE_Y, busZ);
  for (const sx of [-2.4, 0, 2.4]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.65, 0.14), ironMat);
    post.position.set(sx, 1.325, -0.8);
    post.castShadow = true;
    shelter.add(post);
  }
  const backGlass = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.25, 0.08), glassMat);
  backGlass.position.set(0, 1.25, -0.8);
  shelter.add(backGlass);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.16, 2.1), ironMat);
  roof.position.set(0, 2.7, 0.05);
  roof.castShadow = true;
  shelter.add(roof);
  const waitBench = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 0.48), woodMat);
  waitBench.position.set(0, 0.52, -0.45);
  shelter.add(waitBench);

  // Illuminated AMTS Piazza Roma bus totem
  const totem = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.5, 0.24), makeBusSignMat());
  totem.position.set(3.25, 1.25, -0.2);
  totem.castShadow = true;
  shelter.add(totem);
  group.add(shelter);
  colliders.push({ minX: busX - 2.7, maxX: busX + 3.8, minZ: busZ - 1.1, maxZ: busZ + 0.5 });

  // Historic lamps & planters framing Piazza Roma perimeter
  const prLampCoords: [number, number][] = [
    [-9.5, pr.maxZ - 3.5], [-9.5, pr.cz], [-9.5, pr.minZ + 4.5],
    [-47.5, pr.maxZ - 3.5], [-47.5, pr.cz], [-47.5, pr.minZ + 4.5],
    [-31.5, pr.maxZ - 3.5], [-31.5, pr.minZ + 4.0],
  ];
  for (const [lx, lz] of prLampCoords) {
    const lamp = makeLibertyLamp(ironMat, lampGlobeMat, 1.08);
    lamp.position.set(lx, PAVE_Y, lz);
    group.add(lamp);
    circles.push({ x: lx, z: lz, r: 0.34 });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 12. INSTANCED MEDITERRANEAN GROVES (Ficus macrophylla, Cypresses & Canary Palms)
  // ═══════════════════════════════════════════════════════════════════════════
  const treeSpots: [number, number, number][] = [
    // Framing Collina Sud & Collina Nord
    [-38, -356 + VZ, 1.25], [-48, -354 + VZ, 1.35], [-56, -357 + VZ, 1.18], [-28, -358 + VZ, 1.22],
    [-38, -379 + VZ, 1.05], [-57, -374 + VZ, 1.28], [-69, -365 + VZ, 1.25], [-69, -378 + VZ, 1.15],
    [-27, -426 + VZ, 1.22], [-49, -426 + VZ, 1.32], [-57, -423 + VZ, 1.20], [-27, -420 + VZ, 1.18],
    [-38, -402 + VZ, 1.06], [-57, -406 + VZ, 1.26], [-69, -405 + VZ, 1.24], [-69, -420 + VZ, 1.20],
    // Central garden glades & bastion terraces
    [-26, -369 + VZ, 1.12], [-26, -411 + VZ, 1.16], [-43, -382 + VZ, 0.98], [-43, -398 + VZ, 1.02],
    [-55, -384 + VZ, 1.14], [-55, -396 + VZ, 1.10], [-68, -354 + VZ, 1.22], [-68, -427 + VZ, 1.22],
    [-10.2, -370.5 + VZ, 0.95], [-10.2, -409.5 + VZ, 0.95],
    // Piazza Roma lush perimeter trees
    [-46.5, pr.maxZ - 10.0, 1.08], [-46.5, pr.minZ + 10.0, 1.12], [-12.5, pr.minZ + 8.5, 1.05],
    [-22.0, pr.minZ + 5.0, 1.05], [-40.5, pr.minZ + 5.0, 1.05],
  ];

  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.52, 3.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f533c, roughness: 0.92 });
  const canopyGeo = new THREE.IcosahedronGeometry(2.35, 1);
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
  const canopyLowerInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeSpots.length);
  const canopyUpperInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeSpots.length);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;
  canopyLowerInst.castShadow = true;
  canopyLowerInst.receiveShadow = true;
  canopyUpperInst.castShadow = true;

  const m4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const ficusTints = [0x3d7d3f, 0x4b8f48, 0x336d39, 0x569a4c, 0x2f6835];

  treeSpots.forEach(([tx, tz, s], idx) => {
    const ty = getGroundHeight(tx, tz, 6.0);
    const jitter = 0.92 + rng() * 0.22;
    const sc = s * jitter;

    euler.set(0, rng() * Math.PI * 2, 0);
    quat.setFromEuler(euler);
    pos.set(tx, ty + 1.55 * sc, tz);
    scl.set(sc, sc, sc);
    m4.compose(pos, quat, scl);
    trunkInst.setMatrixAt(idx, m4);

    pos.set(tx, ty + 3.85 * sc, tz);
    scl.set(sc * 1.18, sc * 0.78, sc * 1.15);
    m4.compose(pos, quat, scl);
    canopyLowerInst.setMatrixAt(idx, m4);
    canopyLowerInst.setColorAt(idx, new THREE.Color(ficusTints[idx % ficusTints.length]));

    pos.set(tx + (rng() - 0.5) * 0.6, ty + 5.05 * sc, tz + (rng() - 0.5) * 0.6);
    scl.set(sc * 0.84, sc * 0.68, sc * 0.86);
    m4.compose(pos, quat, scl);
    canopyUpperInst.setMatrixAt(idx, m4);
    canopyUpperInst.setColorAt(idx, new THREE.Color(ficusTints[(idx + 2) % ficusTints.length]));

    circles.push({ x: tx, z: tz, r: 0.65 * sc });
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyLowerInst.instanceMatrix.needsUpdate = true;
  canopyUpperInst.instanceMatrix.needsUpdate = true;
  if (canopyLowerInst.instanceColor) canopyLowerInst.instanceColor.needsUpdate = true;
  if (canopyUpperInst.instanceColor) canopyUpperInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyLowerInst.computeBoundingSphere();
  canopyUpperInst.computeBoundingSphere();
  group.add(trunkInst, canopyLowerInst, canopyUpperInst);

  // Tall Italian Cypresses accenting Viale degli Uomini Illustri, staircases & twin hills
  const cypressCoords: [number, number][] = [
    [-67.6, -421 + VZ], [-67.6, -408 + VZ], [-67.6, -372 + VZ], [-67.6, -359 + VZ],
    [-59.2, -419 + VZ], [-59.2, -405 + VZ], [-59.2, -375 + VZ], [-59.2, -361 + VZ],
    [-42.0, -365 + VZ], [-55.0, -364 + VZ], [-42.0, -415 + VZ], [-55.0, -416 + VZ],
    [-25.5, -376 + VZ], [-25.5, -404 + VZ], [-10.2, -376 + VZ], [-10.2, -404 + VZ],
    [-47.5, -427.5 + VZ], [-27.5, -427.5 + VZ],
  ];
  const cypTrunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.6, 6);
  const cypConeGeo = new THREE.ConeGeometry(0.82, 6.8, 8);
  const cypFoliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
  const cypTrunkInst = new THREE.InstancedMesh(cypTrunkGeo, trunkMat, cypressCoords.length);
  const cypConeInst = new THREE.InstancedMesh(cypConeGeo, cypFoliageMat, cypressCoords.length);
  cypConeInst.castShadow = true;

  cypressCoords.forEach(([cx, cz], idx) => {
    const cy = getGroundHeight(cx, cz, 6.0);
    const sc = 0.88 + rng() * 0.28;
    quat.identity();
    pos.set(cx, cy + 0.8 * sc, cz);
    scl.set(sc, sc, sc);
    m4.compose(pos, quat, scl);
    cypTrunkInst.setMatrixAt(idx, m4);

    pos.set(cx, cy + 4.35 * sc, cz);
    scl.set(sc, sc * 1.05, sc);
    m4.compose(pos, quat, scl);
    cypConeInst.setMatrixAt(idx, m4);
    cypConeInst.setColorAt(idx, new THREE.Color(idx % 2 === 0 ? 0x264f2f : 0x2f5e37));
  });
  cypTrunkInst.instanceMatrix.needsUpdate = true;
  cypConeInst.instanceMatrix.needsUpdate = true;
  if (cypConeInst.instanceColor) cypConeInst.instanceColor.needsUpdate = true;
  cypTrunkInst.computeBoundingSphere();
  cypConeInst.computeBoundingSphere();
  group.add(cypTrunkInst, cypConeInst);

  // Iconic Canary Island Date Palms (Piazza Roma + Via Etnea Portal + Vasca dei Cigni)
  const palmCoords: [number, number][] = [
    // Ringing Piazza Roma central garden island
    [fX - 5.2, fZ - 4.4], [fX + 5.2, fZ - 4.4],
    [fX - 5.2, fZ + 4.4], [fX + 5.2, fZ + 4.4],
    [fX - 14.0, fZ - 11.5], [fX + 16.5, fZ - 11.5],
    // Framing Piazza Roma Seconda Entrata & Via Etnea entrance
    [-44.5, pr.maxZ - 2.5], [-30.5, pr.maxZ - 2.5],
    [-8.2, -374.0 + VZ], [-8.2, -406.0 + VZ],
    [-25.5, -384.0 + VZ], [-25.5, -396.0 + VZ],
  ];
  const palmFrondMat = new THREE.MeshStandardMaterial({ color: 0x45803c, roughness: 0.84, side: THREE.DoubleSide });
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x86694a, roughness: 0.94 });
  for (const [px, pz] of palmCoords) {
    const py = getGroundHeight(px, pz, 6.0);
    const palm = new THREE.Group();
    palm.position.set(px, py, pz);
    const h = 6.2 + rng() * 1.8;
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, h, 8), palmTrunkMat);
    tr.position.y = h * 0.5;
    tr.castShadow = true;
    palm.add(tr);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), palmTrunkMat);
    crown.position.y = h;
    palm.add(crown);
    for (let f = 0; f < 9; f++) {
      const a = (f / 9) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.8, 5), palmFrondMat);
      frond.position.set(Math.cos(a) * 1.35, h + 0.15, Math.sin(a) * 1.35);
      frond.rotation.z = -1.18;
      frond.rotation.y = -a;
      frond.castShadow = true;
      palm.add(frond);
    }
    group.add(palm);
    circles.push({ x: px, z: pz, r: 0.5 });
  }
}
