import * as THREE from 'three';
import { mulberry32 } from '../../utils';
import {
  DUOMO_PLACEMENTS,
  PAVE_Y,
  PLAZA,
  type LayoutAABB,
  type LayoutCircle,
} from '../duomoEtneaLayout';

/* ═══════════════════════════════════════════════════════════════════════════
 * Piazza del Duomo South-West Hero Ensemble:
 *  - Fontana dell'Amenano (Tito Angelini, 1867 — "acqua a linzolu", open
 *    Carrara marble fountain over sunken dark lava-stone underground river)
 *  - Palazzo del Seminario dei Chierici (monumental bugnato pilasters & Baroque
 *    volcanic stucco facade)
 *  - Palazzo San Demetrio / Angolo Via Giuseppe Garibaldi (signature rusticated
 *    stone corner quoins, verdigris-green Baroque balcony corbels & globe lamps)
 *  - Via Giuseppe Garibaldi Entrance (basole laviche paving, drainage grates,
 *    sunlit ivory café parasols, planter barriers & docked shared e-scooters)
 * ═══════════════════════════════════════════════════════════════════════════ */

function c8(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function mkMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  return m;
}

function pBox(
  g: THREE.Object3D,
  mat: THREE.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  castShadow = true
): THREE.Mesh {
  const m = mkMesh(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z, castShadow, true);
  g.add(m);
  return m;
}

function pCyl(
  g: THREE.Object3D,
  mat: THREE.Material,
  rTop: number,
  rBot: number,
  h: number,
  x: number,
  y: number,
  z: number,
  seg = 14,
  castShadow = true
): THREE.Mesh {
  const m = mkMesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat, x, y + h / 2, z, castShadow, true);
  g.add(m);
  return m;
}

function onWall(parent: THREE.Object3D, x: number, y: number, z: number, ry: number): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = ry;
  parent.add(grp);
  return grp;
}

/* ── Shared Procedural Materials ────────────────────────────────────────── */

interface AmenanoMats {
  carraraMarble: THREE.MeshStandardMaterial;
  carraraMarbleDS: THREE.MeshStandardMaterial;
  carraraSculpt: THREE.MeshStandardMaterial;
  basaltAshlar: THREE.MeshStandardMaterial;
  basaltPaving: THREE.MeshStandardMaterial;
  basaltDark: THREE.MeshStandardMaterial;
  limestoneBugnato: THREE.MeshStandardMaterial;
  limestoneTrim: THREE.MeshStandardMaterial;
  agedVolcanicWall: THREE.MeshStandardMaterial;
  chiericiWall: THREE.MeshStandardMaterial;
  verdigrisCorbel: THREE.MeshStandardMaterial;
  wroughtIron: THREE.MeshStandardMaterial;
  railingAlpha: THREE.MeshStandardMaterial;
  whiteRailingAlpha: THREE.MeshStandardMaterial;
  waterPool: THREE.MeshStandardMaterial;
  waterVeil: THREE.MeshStandardMaterial;
  waterFoam: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
  darkPortal: THREE.MeshStandardMaterial;
  terracottaRoof: THREE.MeshStandardMaterial;
  ivoryCanopy: THREE.MeshStandardMaterial;
  whiteCanopy: THREE.MeshStandardMaterial;
  warmWood: THREE.MeshStandardMaterial;
  lampGlobe: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  shrubDark: THREE.MeshStandardMaterial;
  shrubLight: THREE.MeshStandardMaterial;
}

let _amMats: AmenanoMats | null = null;
function getAmenanoMats(): AmenanoMats {
  if (_amMats) return _amMats;

  // 1. Authentic veined white-cream Carrara marble with subtle vertical slab joints (matches Fontana dell'Amenano!)
  const carraraTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e7e1d5';
    ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(1867);
    // Soft grey-beige Carrara mineral clouds
    for (let i = 0; i < 55; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const gr = 24 + rng() * 88;
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
      grad.addColorStop(0, rng() > 0.5 ? 'rgba(175,168,158,0.22)' : 'rgba(250,247,240,0.28)');
      grad.addColorStop(1, 'rgba(225,220,210,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    // Classic Carrara diagonal grey veins
    ctx.strokeStyle = 'rgba(130,126,122,0.24)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 28; i++) {
      ctx.beginPath();
      let x = rng() * w;
      let y = rng() * h;
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rng() - 0.35) * 48;
        y += 16 + rng() * 34;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Subtle vertical marble slab joints
    ctx.strokeStyle = 'rgba(110,105,98,0.26)';
    ctx.lineWidth = 2;
    for (let x = 64; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  }, 2, 1);

  // 2. Dark Etna volcanic basalt ashlar blocks (for Amenano arch cavern & bollards)
  const basaltAshlarTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#383b41';
    ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(1669);
    const rows = 6;
    const cols = 6;
    const rw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (rw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * rw + off;
        const y = r * rh;
        const v = 50 + rng() * 24;
        ctx.fillStyle = `rgb(${c8(v)},${c8(v + 2)},${c8(v + 6)})`;
        ctx.fillRect(x + 2, y + 2, rw - 4, rh - 4);
        ctx.fillStyle = 'rgba(135,140,148,0.16)';
        ctx.fillRect(x + 2, y + 2, rw - 4, 4);
      }
    }
    for (let i = 0; i < 1600; i++) {
      const v = 42 + rng() * 58;
      ctx.fillStyle = `rgba(${c8(v)},${c8(v)},${c8(v + 4)},0.24)`;
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
  }, 2, 2);

  // 3. Large Etna lava-stone street flagstones ("basole laviche" for Via Giuseppe Garibaldi)
  const basaltPavingTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#53555b';
    ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(4420);
    const rows = 8;
    const cols = 5;
    const rw = w / cols;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (rw * 0.45);
      for (let c = -1; c <= cols; c++) {
        const x = c * rw + off;
        const y = r * rh;
        const v = 78 + rng() * 24;
        ctx.fillStyle = `rgb(${c8(v)},${c8(v + 1)},${c8(v + 5)})`;
        ctx.fillRect(x + 2.5, y + 2.5, rw - 5, rh - 5);
        // Polished sunlit mineral sheen across worn lava flagstones
        ctx.fillStyle = 'rgba(165,168,176,0.12)';
        ctx.fillRect(x + 4, y + 4, rw - 8, rh * 0.35);
      }
    }
    for (let i = 0; i < 1800; i++) {
      const v = 64 + rng() * 68;
      ctx.fillStyle = `rgba(${c8(v)},${c8(v)},${c8(v + 4)},0.22)`;
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
  }, 6, 2);

  // 4. Rusticated sandy-cream Sicilian limestone ashlar bugnato blocks (signature of Palazzo Chierici & Garibaldi corner!)
  const bugnatoTex = makeCanvasTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#9f917a';
    ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(7201);
    const rows = 10;
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const base = 192 + rng() * 18;
      // Outer rusticated cushion block
      ctx.fillStyle = `rgb(${c8(base + 8)},${c8(base)},${c8(base - 18)})`;
      ctx.fillRect(4, y + 4, w - 8, rh - 8);
      // Carved raised inner diamond/bevel boss typical of Sicilian Baroque bugnato
      ctx.strokeStyle = 'rgba(115,102,84,0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(10, y + 10, w - 20, rh - 20);
      ctx.fillStyle = 'rgba(245,238,220,0.22)';
      ctx.fillRect(12, y + 12, w - 24, 6);
      for (let k = 0; k < 45; k++) {
        const g = 148 + rng() * 58;
        ctx.fillStyle = `rgba(${c8(g + 5)},${c8(g)},${c8(g - 12)},0.22)`;
        ctx.fillRect(8 + rng() * (w - 16), y + 8 + rng() * (rh - 16), 2, 2);
      }
    }
  }, 1, 2);

  // 5. Aged warm volcanic ash-brown Catania Baroque facade stucco (Palazzo San Demetrio / Garibaldi corner)
  const agedVolcanicTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#5c554e';
    ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(8831);
    for (let i = 0; i < 65; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const gr = 18 + rng() * 68;
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
      const warm = rng() > 0.45;
      grad.addColorStop(0, warm ? 'rgba(128,116,102,0.26)' : 'rgba(64,58,53,0.26)');
      grad.addColorStop(1, 'rgba(92,85,78,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    // Weathered limestone under-plaster patches & aged volcanic patina
    for (let i = 0; i < 2400; i++) {
      const v = 68 + rng() * 54;
      ctx.fillStyle = `rgba(${c8(v + 6)},${c8(v + 1)},${c8(v - 6)},0.24)`;
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2.5, 1 + rng() * 2.5);
    }
  }, 3, 2);

  // 6. Palazzo dei Chierici refined weathered Etna grey-taupe volcanic stucco
  const chiericiWallTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#5b5956';
    ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(6129);
    for (let i = 0; i < 55; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const gr = 18 + rng() * 60;
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
      grad.addColorStop(0, rng() > 0.5 ? 'rgba(116,112,106,0.22)' : 'rgba(66,64,62,0.22)');
      grad.addColorStop(1, 'rgba(91,89,86,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    for (let i = 0; i < 1800; i++) {
      const v = 74 + rng() * 46;
      ctx.fillStyle = `rgba(${c8(v + 3)},${c8(v + 1)},${c8(v - 2)},0.22)`;
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
  }, 3, 2);

  // 7. Window glass with warm wooden interior shutters & stone mullions
  const winTex = makeCanvasTex(64, 128, (ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#36322d');
    gr.addColorStop(0.5, '#252629');
    gr.addColorStop(1, '#43382e');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(215,230,242,0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.72, 0);
    ctx.lineTo(0, h * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6c533c';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
    for (const f of [0.34, 0.67]) {
      ctx.beginPath();
      ctx.moveTo(0, h * f);
      ctx.lineTo(w, h * f);
      ctx.stroke();
    }
  });
  winTex.wrapS = winTex.wrapT = THREE.ClampToEdgeWrapping;

  // 8. Ornate black wrought-iron scrolled railing (transparent alpha cutout)
  const makeIronFenceTex = (strokeHex: string) => {
    const t = makeCanvasTex(128, 96, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = strokeHex;
      ctx.strokeStyle = strokeHex;
      ctx.fillRect(0, 8, w, 5);
      ctx.fillRect(0, h - 8, w, 5);
      ctx.fillRect(0, 26, w, 3.5);
      for (let x = 6; x < w; x += 13) {
        ctx.fillRect(x, 8, 3, h - 14);
        // Decorative spear finial / hoop top
        ctx.beginPath();
        ctx.arc(x + 1.5, 6, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.lineWidth = 3;
      for (let x = 12; x < w; x += 26) {
        ctx.beginPath();
        ctx.arc(x + 6, 17, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + 6, h * 0.62, 11, 0, Math.PI * 2);
        ctx.stroke();
      }
    }, 2, 1);
    t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  };

  // 9. Gossamer translucent falling water veil ("acqua a linzolu") — thin sparkling vertical filaments & droplets with clear gaps so the marble tazza, pedestal & dark lava arch show cleanly through!
  const waterVeilTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const rng = mulberry32(9911);
    // Ultra-sheer mist wash (mostly transparent so carved marble & basalt arch read through!)
    const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0, 'rgba(232,248,255,0.28)');
    baseGrad.addColorStop(0.22, 'rgba(218,242,252,0.10)');
    baseGrad.addColorStop(0.78, 'rgba(218,242,252,0.12)');
    baseGrad.addColorStop(1, 'rgba(245,252,255,0.38)');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);
    // Crisp narrow vertical sparkling water threads ("fili d'acqua")
    for (let i = 0; i < 64; i++) {
      const x = rng() * w;
      const sw = 0.8 + rng() * 2.2;
      const alpha = 0.35 + rng() * 0.52;
      const gStr = ctx.createLinearGradient(0, 0, 0, h);
      gStr.addColorStop(0, `rgba(255,255,255,${(alpha * 0.95).toFixed(2)})`);
      gStr.addColorStop(0.5, `rgba(235,248,255,${(alpha * 0.55).toFixed(2)})`);
      gStr.addColorStop(1, `rgba(255,255,255,${(alpha * 0.90).toFixed(2)})`);
      ctx.fillStyle = gStr;
      ctx.fillRect(x, 0, sw, h);
    }
    // Delicate falling droplet sparkles
    for (let i = 0; i < 180; i++) {
      const dx = rng() * w;
      const dy = rng() * h;
      ctx.fillStyle = `rgba(255,255,255,${(0.45 + rng() * 0.48).toFixed(2)})`;
      ctx.fillRect(dx, dy, 1.2 + rng() * 1.4, 3 + rng() * 6);
    }
    // Fine frothy white lip at top overflow & bottom impact
    for (let i = 0; i < 55; i++) {
      ctx.fillStyle = `rgba(255,255,255,${(0.32 + rng() * 0.42).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(rng() * w, h - 4 - rng() * 12, 1.5 + rng() * 4.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 3, 1);

  // 10. Glazed historic Catania ground-floor shopfront / café portal (warm interior hint + iron muntins, avoids flat pitch-black voids!)
  const portalGlassTex = makeCanvasTex(128, 192, (ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2a2d33');
    gr.addColorStop(0.42, '#3d362d');
    gr.addColorStop(0.78, '#4e4132');
    gr.addColorStop(1, '#2a2520');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, w, h);
    // Subtle sunlit sky reflection diagonal across glass panes
    ctx.fillStyle = 'rgba(206,225,242,0.18)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.78, 0);
    ctx.lineTo(0, h * 0.45);
    ctx.closePath();
    ctx.fill();
    // Subtle warm interior café pendant glow inside shopfront
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.46, 4, w * 0.5, h * 0.46, w * 0.46);
    glow.addColorStop(0, 'rgba(232,196,136,0.34)');
    glow.addColorStop(1, 'rgba(232,196,136,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    // Dark wrought-iron historic doorway frame & mullion grid
    ctx.strokeStyle = '#1b1e23';
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h * 0.28);
    ctx.lineTo(w, h * 0.28);
    ctx.moveTo(0, h * 0.66);
    ctx.lineTo(w, h * 0.66);
    ctx.stroke();
    // Solid paneled wooden lower kickplate
    ctx.fillStyle = '#25211e';
    ctx.fillRect(5, h * 0.74, w - 10, h * 0.24);
  });
  portalGlassTex.wrapS = portalGlassTex.wrapT = THREE.ClampToEdgeWrapping;

  const roofTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9c5c42';
    ctx.fillRect(0, 0, w, h);
    const rng = mulberry32(503);
    for (let y = 0; y < h; y += 16) {
      for (let x = 0; x < w; x += 24) {
        const v = rng() * 24;
        ctx.fillStyle = `rgb(${c8(152 + v)},${c8(90 + v * 0.6)},${c8(62 + v * 0.4)})`;
        ctx.fillRect(x + 1, y + 1, 22, 14);
      }
    }
  }, 4, 3);

  _amMats = {
    carraraMarble: new THREE.MeshStandardMaterial({ color: 0xf7f4ec, map: carraraTex, roughness: 0.46, metalness: 0.02 }),
    carraraMarbleDS: new THREE.MeshStandardMaterial({ color: 0xf7f4ec, map: carraraTex, roughness: 0.46, metalness: 0.02, side: THREE.DoubleSide }),
    carraraSculpt: new THREE.MeshStandardMaterial({ color: 0xf2ede1, map: carraraTex, roughness: 0.42, metalness: 0.02 }),
    // Shadow-legible dark Etna volcanic basalt ashlar (reads cleanly on north-facing Amenano arch!)
    basaltAshlar: new THREE.MeshStandardMaterial({
      color: 0xd8dce4,
      map: basaltAshlarTex,
      roughness: 0.78,
      metalness: 0.05,
      emissive: 0x1c2026,
      emissiveIntensity: 0.30,
    }),
    basaltPaving: new THREE.MeshStandardMaterial({ color: 0xffffff, map: basaltPavingTex, roughness: 0.76, metalness: 0.05 }),
    basaltDark: new THREE.MeshStandardMaterial({ color: 0x0b0e13, roughness: 0.94, metalness: 0.04 }),
    limestoneBugnato: new THREE.MeshStandardMaterial({ color: 0xf4ecd9, map: bugnatoTex, roughness: 0.76 }),
    limestoneTrim: new THREE.MeshStandardMaterial({ color: 0xdccfb4, roughness: 0.74 }),
    agedVolcanicWall: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: agedVolcanicTex,
      roughness: 0.88,
      emissive: 0x26211c,
      emissiveIntensity: 0.24,
    }),
    chiericiWall: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: chiericiWallTex,
      roughness: 0.88,
      emissive: 0x232220,
      emissiveIntensity: 0.24,
    }),
    // Iconic weathered verdigris sea-green balcony corbel netting / patina from Google Street View photo!
    verdigrisCorbel: new THREE.MeshStandardMaterial({ color: 0x3b7660, roughness: 0.78, metalness: 0.08 }),
    wroughtIron: new THREE.MeshStandardMaterial({ color: 0x24282d, roughness: 0.46, metalness: 0.58 }),
    railingAlpha: new THREE.MeshStandardMaterial({
      map: makeIronFenceTex('#1c2025'),
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.48,
      metalness: 0.45,
    }),
    whiteRailingAlpha: new THREE.MeshStandardMaterial({
      map: makeIronFenceTex('#dedbd2'),
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.55,
      metalness: 0.25,
    }),
    waterPool: new THREE.MeshStandardMaterial({
      color: 0x3f8b9c,
      roughness: 0.14,
      metalness: 0.14,
      transparent: true,
      opacity: 0.86,
      emissive: 0x0d2b34,
      emissiveIntensity: 0.26,
    }),
    waterVeil: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: waterVeilTex,
      roughness: 0.08,
      metalness: 0.04,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    waterFoam: new THREE.MeshStandardMaterial({
      color: 0xf4fbff,
      roughness: 0.30,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
    windowGlass: new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.26, metalness: 0.25 }),
    darkPortal: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: portalGlassTex,
      roughness: 0.30,
      metalness: 0.18,
      emissive: 0x262018,
      emissiveIntensity: 0.26,
    }),
    terracottaRoof: new THREE.MeshStandardMaterial({ color: 0xffffff, map: roofTex, roughness: 0.84 }),
    ivoryCanopy: new THREE.MeshStandardMaterial({ color: 0xe8dec8, roughness: 0.84, side: THREE.DoubleSide }),
    whiteCanopy: new THREE.MeshStandardMaterial({ color: 0xf3f2ee, roughness: 0.82, side: THREE.DoubleSide }),
    warmWood: new THREE.MeshStandardMaterial({ color: 0x5c3e29, roughness: 0.82 }),
    lampGlobe: new THREE.MeshStandardMaterial({
      color: 0xfff8e8,
      roughness: 0.28,
      emissive: 0xffe4a8,
      emissiveIntensity: 0.85,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xdab44e,
      roughness: 0.32,
      metalness: 0.74,
      emissive: 0x3b2d0a,
      emissiveIntensity: 0.18,
    }),
    shrubDark: new THREE.MeshStandardMaterial({ color: 0x386631, roughness: 0.88 }),
    shrubLight: new THREE.MeshStandardMaterial({ color: 0x548244, roughness: 0.85 }),
  };

  return _amMats;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 1. FONTANA DELL'AMENANO (Tito Angelini, 1867 — "Acqua a Linzolu")
 * Local frame: +Z faces Piazza del Duomo (after rotation.y = Math.PI),
 *              -Z faces La Pescheria (open view through behind the fountain!)
 * ═══════════════════════════════════════════════════════════════════════════ */

/** Sculpted classical marble Triton rising from lower basin with arms arched overhead (matches real photo!). */
function makeSculptedTriton(mat: THREE.Material, side: -1 | 1): THREE.Group {
  const g = new THREE.Group();
  // Coiled merman tail emerging from water
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-side * 0.34, 0.04, -0.08),
    new THREE.Vector3(-side * 0.16, 0.22, 0.06),
    new THREE.Vector3(0.0, 0.42, 0.0),
  ]);
  g.add(mkMesh(new THREE.TubeGeometry(tailCurve, 12, 0.18, 10, false), mat, 0, 0, 0));
  // Tail fluke fin
  const fluke = mkMesh(new THREE.ConeGeometry(0.18, 0.32, 6), mat, -side * 0.44, 0.16, -0.10);
  fluke.rotation.z = side * 0.85;
  fluke.scale.set(1.0, 1.0, 0.35);
  g.add(fluke);

  // Muscular classical torso leaning slightly inward toward the fountain center
  const torso = mkMesh(new THREE.CapsuleGeometry(0.19, 0.46, 6, 12), mat, 0, 0.72, 0);
  torso.rotation.z = side * 0.12;
  g.add(torso);
  const chest = mkMesh(new THREE.SphereGeometry(0.22, 12, 10), mat, -side * 0.03, 0.94, 0.03);
  chest.scale.set(1.12, 0.92, 0.84);
  g.add(chest);

  // Sculpted classical head tilted gracefully with curly sea-god hair
  g.add(mkMesh(new THREE.SphereGeometry(0.155, 14, 12), mat, -side * 0.06, 1.24, 0.04));
  const hair = mkMesh(new THREE.SphereGeometry(0.17, 12, 10), mat, -side * 0.08, 1.27, -0.02);
  hair.scale.set(1.05, 0.92, 1.0);
  g.add(hair);

  // Raised arms arched gracefully overhead holding conch/water vessel (slender classical silhouette!)
  for (const armSide of [-1, 1]) {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(armSide * 0.18, 0.96, 0.02),
      new THREE.Vector3(armSide * 0.31, 1.21, 0.07),
      new THREE.Vector3(armSide * 0.12, 1.37, 0.04),
    ]);
    g.add(mkMesh(new THREE.TubeGeometry(armCurve, 10, 0.048, 8, false), mat, 0, 0, 0));
  }
  // Carved conch / water urn cradled over head
  const conch = mkMesh(new THREE.SphereGeometry(0.125, 10, 8), mat, -side * 0.03, 1.40, 0.05);
  conch.scale.set(1.22, 0.75, 0.85);
  g.add(conch);

  return g;
}

/** Sculpted Carrara marble Youth of the Amenano River God holding the cornucopia over his shoulder. */
function makeAmenanoRiverGodStatue(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();

  // Rocky marble plinth & classical contrapposto base
  const rock = mkMesh(new THREE.DodecahedronGeometry(0.32, 1), mat, 0, 0.16, 0);
  rock.scale.set(1.12, 0.62, 1.02);
  g.add(rock);

  // Supporting drapery/reed stump beside left leg (classical marble statuary support)
  pCyl(g, mat, 0.095, 0.14, 0.74, -0.17, 0.16, -0.07, 10);

  // Sleek contrapposto legs
  const legL = mkMesh(new THREE.CapsuleGeometry(0.076, 0.72, 6, 10), mat, -0.10, 0.66, 0.02);
  legL.rotation.z = 0.05;
  g.add(legL);
  const legR = mkMesh(new THREE.CapsuleGeometry(0.076, 0.72, 6, 10), mat, 0.11, 0.64, 0.06);
  legR.rotation.z = -0.08;
  legR.rotation.x = 0.11;
  g.add(legR);

  // Sculpted athletic classical torso & hips
  const pelvis = mkMesh(new THREE.SphereGeometry(0.16, 12, 10), mat, 0.01, 1.06, 0.02);
  pelvis.scale.set(1.04, 0.86, 0.80);
  g.add(pelvis);
  const torso = mkMesh(new THREE.CapsuleGeometry(0.15, 0.46, 6, 12), mat, 0.0, 1.38, 0.02);
  torso.rotation.z = -0.03;
  g.add(torso);
  const shoulders = mkMesh(new THREE.SphereGeometry(0.195, 14, 10), mat, 0.0, 1.62, 0.02);
  shoulders.scale.set(1.18, 0.64, 0.74);
  g.add(shoulders);

  // Neck & classical curly-haired head looking gently out over Piazza del Duomo
  pCyl(g, mat, 0.058, 0.068, 0.14, 0.0, 1.70, 0.02, 10);
  const head = mkMesh(new THREE.SphereGeometry(0.135, 14, 12), mat, 0.02, 1.92, 0.04);
  head.scale.set(0.92, 1.08, 0.96);
  g.add(head);
  const curls = mkMesh(new THREE.SphereGeometry(0.148, 12, 10), mat, 0.01, 1.96, 0.0);
  curls.scale.set(1.02, 0.92, 1.0);
  g.add(curls);

  // Arms cradling the overflowing cornucopia
  const rArm = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.20, 1.62, 0.02),
    new THREE.Vector3(-0.26, 1.44, 0.13),
    new THREE.Vector3(-0.13, 1.56, 0.20),
  ]);
  g.add(mkMesh(new THREE.TubeGeometry(rArm, 10, 0.046, 8, false), mat, 0, 0, 0));

  const lArm = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.20, 1.62, 0.02),
    new THREE.Vector3(0.24, 1.36, 0.11),
    new THREE.Vector3(0.08, 1.26, 0.18),
  ]);
  g.add(mkMesh(new THREE.TubeGeometry(lArm, 10, 0.046, 8, false), mat, 0, 0, 0));

  // Carved Carrara marble Cornucopia horn resting against his shoulder & pouring water
  const hornCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 1.16, 0.18),
    new THREE.Vector3(-0.26, 1.34, 0.16),
    new THREE.Vector3(-0.34, 1.64, 0.06),
    new THREE.Vector3(-0.24, 1.80, -0.02),
  ]);
  g.add(mkMesh(new THREE.TubeGeometry(hornCurve, 12, 0.09, 9, false), mat, 0, 0, 0));
  const hornMouth = mkMesh(new THREE.CylinderGeometry(0.14, 0.09, 0.18, 12), mat, -0.22, 1.84, -0.02);
  hornMouth.rotation.z = -0.35;
  g.add(hornMouth);

  return g;
}

export function makeAmenanoFountainHero(): THREE.Group {
  const g = new THREE.Group();
  const M = getAmenanoMats();

  /* ── 1. Underground Amenano River Basin & Dark Lava-Stone Arch Cavern ──
   * Placed at PAVE_Y (0.42), so local y = 0.02 sits cleanly flush atop Piazza paving
   * with the dark basalt arch rising boldly to y = 1.48 and revealing the foaming river pool! */
  const baseW = 6.2;
  const archBaseY = 0.02;
  const archWallH = 1.46; // top of basalt arch bridge sits at y = 1.48

  const segArchShape = new THREE.Shape();
  segArchShape.moveTo(-baseW / 2, 0);
  segArchShape.lineTo(-2.25, 0);
  segArchShape.quadraticCurveTo(0, 1.58, 2.25, 0);
  segArchShape.lineTo(baseW / 2, 0);
  segArchShape.lineTo(baseW / 2, archWallH);
  segArchShape.lineTo(-baseW / 2, archWallH);
  segArchShape.closePath();

  const archWallGeo = new THREE.ExtrudeGeometry(segArchShape, { depth: 2.35, bevelEnabled: false });
  archWallGeo.translate(0, archBaseY, -1.18);
  g.add(mkMesh(archWallGeo, M.basaltAshlar, 0, 0, 0));

  // Carved radial basalt arch voussoir stones outlining the iconic segmental Amenano river bridge curve!
  const voussoirMat = new THREE.MeshStandardMaterial({
    color: 0x626770,
    roughness: 0.72,
    metalness: 0.06,
    emissive: 0x262a31,
    emissiveIntensity: 0.34,
  });
  const archCurve = new THREE.QuadraticBezierCurve(
    new THREE.Vector2(-2.25, 0),
    new THREE.Vector2(0, 1.58),
    new THREE.Vector2(2.25, 0)
  );
  const nVous = 15;
  for (let i = 0; i < nVous; i++) {
    const t = (i + 0.5) / nVous;
    const pt = archCurve.getPoint(t);
    const tan = archCurve.getTangent(t);
    const vBlock = mkMesh(
      new THREE.BoxGeometry(0.32, 0.22, 0.26),
      voussoirMat,
      pt.x,
      archBaseY + pt.y + 0.06,
      1.12,
      false,
      true
    );
    vBlock.rotation.z = Math.atan2(tan.y, tan.x);
    g.add(vBlock);
  }

  // Deep dark shadowed subterranean river cavern interior inside the arch (strong dark contrast behind falling water!)
  pBox(g, M.basaltDark, 4.75, 1.25, 0.35, 0, archBaseY, -0.35, false);

  // Dark basalt river canal basin extending forward (+Z) with rushing foaming Amenano water!
  const canalLen = 2.65;
  pBox(g, M.basaltDark, 5.2, 0.05, canalLen, 0, archBaseY, 1.55, false);
  for (const sx of [-1, 1]) {
    pBox(g, M.basaltAshlar, 0.52, 0.44, canalLen + 0.4, sx * 2.86, archBaseY, 1.45);
    // Chunky cylindrical dark lava-stone bollards linked by sleek iron guardrails (exact foreground of image_9fb9d185.png!)
    for (const bz of [0.85, 1.85, 2.78]) {
      pCyl(g, M.basaltAshlar, 0.22, 0.24, 0.96, sx * 2.86, archBaseY, bz, 10);
      pCyl(g, M.limestoneTrim, 0.19, 0.22, 0.06, sx * 2.86, archBaseY + 0.96, bz, 10, false);
    }
    const rail = mkMesh(new THREE.CylinderGeometry(0.032, 0.032, 2.15, 8), M.wroughtIron, sx * 2.86, archBaseY + 0.72, 1.82, false, false);
    rail.rotation.x = Math.PI / 2;
    g.add(rail);
  }
  // Low front basalt coping curb bordering the Amenano river channel
  pBox(g, M.basaltAshlar, 6.24, 0.36, 0.46, 0, archBaseY, 2.85);
  pBox(g, M.limestoneTrim, 6.28, 0.08, 0.52, 0, archBaseY + 0.36, 2.85, false);

  // Shimmering Amenano river water surface & delicate flat frothy white splash line where water hits the canal!
  pBox(g, M.waterPool, 4.92, 0.10, canalLen, 0, archBaseY + 0.05, 1.45, false);
  const foamStrip = mkMesh(new THREE.PlaneGeometry(4.35, 0.52), M.waterFoam, 0, archBaseY + 0.165, 1.32, false, false);
  foamStrip.rotation.x = -Math.PI / 2;
  g.add(foamStrip);
  for (let k = -4; k <= 4; k++) {
    const ripple = mkMesh(
      new THREE.RingGeometry(0.14, 0.28 + (Math.abs(k) % 2) * 0.08, 12),
      M.waterFoam,
      k * 0.46,
      archBaseY + 0.172,
      1.36 + ((k * 13) % 3) * 0.08,
      false,
      false
    );
    ripple.rotation.x = -Math.PI / 2;
    ripple.scale.set(1.25, 0.65, 1);
    g.add(ripple);
  }

  /* ── 2. Wide Open Molded Carrara Marble Lower Basin (y = 1.48 .. 2.58) ── */
  const ledgeY = archBaseY + archWallH; // 1.48 m above plaza paving
  // Molded Carrara marble overhang ledge crowning the basalt arch bridge
  pBox(g, M.carraraMarble, baseW + 0.35, 0.14, 2.65, 0, ledgeY, 0);
  pBox(g, M.carraraMarble, baseW + 0.18, 0.10, 2.48, 0, ledgeY + 0.14, 0);

  // Open rectangular-with-rounded-ends Carrara marble lower tank (NO back wall — completely open to sky & Pescheria!)
  const tankY = ledgeY + 0.24; // ~1.31
  const tankH = 0.86;
  const tankOuterShape = new THREE.Shape();
  const tw = 2.15;
  const tr = 0.92;
  tankOuterShape.moveTo(-tw, -tr);
  tankOuterShape.lineTo(tw, -tr);
  tankOuterShape.absarc(tw, 0, tr, -Math.PI / 2, Math.PI / 2, false);
  tankOuterShape.lineTo(-tw, tr);
  tankOuterShape.absarc(-tw, 0, tr, Math.PI / 2, (3 * Math.PI) / 2, false);

  const tankHole = new THREE.Path();
  const ir = tr - 0.18;
  tankHole.moveTo(-tw, -ir);
  tankHole.lineTo(tw, -ir);
  tankHole.absarc(tw, 0, ir, -Math.PI / 2, Math.PI / 2, false);
  tankHole.lineTo(-tw, ir);
  tankHole.absarc(-tw, 0, ir, Math.PI / 2, (3 * Math.PI) / 2, false);
  tankOuterShape.holes.push(tankHole);

  const tankWallGeo = new THREE.ExtrudeGeometry(tankOuterShape, {
    depth: tankH,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 20,
  });
  tankWallGeo.rotateX(-Math.PI / 2);
  g.add(mkMesh(tankWallGeo, M.carraraMarble, 0, tankY, 0));

  // Projecting upper Carrara marble coping rim around the lower tank
  const rimGeo = new THREE.ExtrudeGeometry(tankOuterShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 20,
  });
  rimGeo.rotateX(-Math.PI / 2);
  g.add(mkMesh(rimGeo, M.carraraSculpt, 0, tankY + tankH, 0));

  // Shimmering pool water inside the lower Carrara marble basin
  const poolShape = new THREE.Shape();
  poolShape.moveTo(-tw, -ir);
  poolShape.lineTo(tw, -ir);
  poolShape.absarc(tw, 0, ir, -Math.PI / 2, Math.PI / 2, false);
  poolShape.lineTo(-tw, ir);
  poolShape.absarc(-tw, 0, ir, Math.PI / 2, (3 * Math.PI) / 2, false);
  const poolGeo = new THREE.ShapeGeometry(poolShape, 18);
  poolGeo.rotateX(-Math.PI / 2);
  g.add(mkMesh(poolGeo, M.waterPool, 0, tankY + tankH - 0.06, 0, false, true));

  /* ── 3. Richly Carved Baroque Scroll Pedestal + Two Flanking Marble Tritons ── */
  const pedY = tankY + 0.65;
  // Stepped classical marble plinth base
  pBox(g, M.carraraMarble, 2.25, 0.24, 1.38, 0, pedY, 0);
  pBox(g, M.carraraSculpt, 1.98, 0.22, 1.18, 0, pedY + 0.24, 0);

  // Ornate scrolled Baroque volute central support (carved side scrolls + acanthus cartouche matching photo!)
  const scrollPedShape = new THREE.Shape();
  scrollPedShape.moveTo(-0.92, 0);
  scrollPedShape.lineTo(0.92, 0);
  scrollPedShape.bezierCurveTo(1.08, 0.28, 0.72, 0.56, 0.66, 0.96);
  scrollPedShape.bezierCurveTo(0.62, 1.18, 0.76, 1.30, 0.82, 1.38);
  scrollPedShape.lineTo(-0.82, 1.38);
  scrollPedShape.bezierCurveTo(-0.76, 1.30, -0.62, 1.18, -0.66, 0.96);
  scrollPedShape.bezierCurveTo(-0.72, 0.56, -1.08, 0.28, -0.92, 0);
  const scrollPedGeo = new THREE.ExtrudeGeometry(scrollPedShape, {
    depth: 0.92,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  scrollPedGeo.translate(0, 0, -0.46);
  g.add(mkMesh(scrollPedGeo, M.carraraSculpt, 0, pedY + 0.44, 0));

  // Coiled Baroque volute cylinders & central carved crest medallion on front & back of pedestal
  for (const sx of [-0.78, 0.78]) {
    const vol = mkMesh(new THREE.CylinderGeometry(0.24, 0.24, 1.08, 14), M.carraraMarble, sx, pedY + 0.72, 0);
    vol.rotation.x = Math.PI / 2;
    g.add(vol);
  }
  for (const sz of [-1, 1]) {
    const crest = mkMesh(new THREE.SphereGeometry(0.32, 14, 12), M.carraraMarble, 0, pedY + 0.98, sz * 0.52);
    crest.scale.set(1.15, 1.25, 0.36);
    g.add(crest);
  }

  // TWO SCULPTED CARRARA MARBLE TRITONS flanking left & right of the lower basin (exact photo pose!)
  for (const side of [-1, 1] as (-1 | 1)[]) {
    const triton = makeSculptedTriton(M.carraraSculpt, side);
    triton.position.set(side * 1.98, tankY + 0.78, 0.06);
    triton.rotation.y = -side * 0.22;
    g.add(triton);
  }

  /* ── 4. Wide Fluted Convex Upper Marble Bowl (Tazza) + "Acqua a Linzolu" Waterfall Veils ── */
  const tazzaY = pedY + 1.80; // ~3.76 m
  const tazzaProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.56, 0.0),
    new THREE.Vector2(0.68, 0.14),
    new THREE.Vector2(1.06, 0.32),
    new THREE.Vector2(1.42, 0.52),
    new THREE.Vector2(1.56, 0.66),
    new THREE.Vector2(1.48, 0.76),
    new THREE.Vector2(1.30, 0.72),
    new THREE.Vector2(1.18, 0.42),
    new THREE.Vector2(0.0, 0.38),
  ];
  g.add(mkMesh(new THREE.LatheGeometry(tazzaProfile, 40), M.carraraMarble, 0, tazzaY, 0));
  // Water pool filling the upper tazza
  const upperWater = mkMesh(new THREE.CylinderGeometry(1.38, 1.38, 0.06, 32), M.waterPool, 0, tazzaY + 0.68, 0, false, false);
  g.add(upperWater);

  // ICONIC "ACQUA A LINZOLU" (Gossamer Linen-Sheet Waterfall Veil 1: spilling cleanly off the upper tazza rim lip down into the lower pool so the fluted marble bowl & scrolled pedestal show right through!)
  const upperTopY = tazzaY + 0.64;
  const upperBotY = tankY + tankH - 0.04;
  const upperVeilH = upperTopY - upperBotY;
  const upperVeil = mkMesh(
    new THREE.CylinderGeometry(1.55, 1.72, upperVeilH, 36, 1, true),
    M.waterVeil,
    0,
    upperBotY + upperVeilH / 2,
    0,
    false,
    false
  );
  g.add(upperVeil);

  // ICONIC "ACQUA A LINZOLU" (Gossamer Waterfall Veil 2: cascading off front edge of lower marble tank over the dark lava arch into the underground Amenano river!)
  const lowerFallW = 4.35;
  const lowerFallH = ledgeY + 0.24 - (archBaseY + 0.16);
  const lowerVeil = mkMesh(
    new THREE.PlaneGeometry(lowerFallW, lowerFallH),
    M.waterVeil,
    0,
    archBaseY + 0.16 + lowerFallH / 2,
    1.24,
    false,
    false
  );
  lowerVeil.rotation.x = -0.14; // graceful parabolic forward cascade over the arch!
  g.add(lowerVeil);

  /* ── 5. Standing Classical Carrara Marble Youth of the Amenano River God ── */
  const youth = makeAmenanoRiverGodStatue(M.carraraSculpt);
  youth.position.set(0, tazzaY + 0.56, 0);
  youth.scale.setScalar(1.16);
  g.add(youth);

  /* ── 6. Open Ornate Black Wrought-Iron Railing Flanking Both Sides of the Fountain ──
   * (Replaces old solid white balustrades — matches the airy scrolled wrought-iron railing in image_9fb9d185.png!) */
  for (const sx of [-1, 1]) {
    const fPanel = mkMesh(new THREE.PlaneGeometry(2.05, 1.25), M.railingAlpha, sx * 4.18, 0.62, -0.35, false, true);
    g.add(fPanel);
    pCyl(g, M.wroughtIron, 0.04, 0.045, 1.32, sx * 3.16, 0, -0.35, 8, false);
    pCyl(g, M.wroughtIron, 0.04, 0.045, 1.32, sx * 5.20, 0, -0.35, 8, false);
  }

  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Shared Architectural Façade Helpers (Baroque Windows, Rusticated Bugnato,
 * Verdigris Corbel Balconies & Café Parasols)
 * ═══════════════════════════════════════════════════════════════════════════ */

function addBaroqueWindow(
  parent: THREE.Object3D,
  x: number,
  y: number,
  w: number,
  h: number,
  ped: 'none' | 'tri' | 'seg' | 'omega',
  withSill = true
) {
  const M = getAmenanoMats();
  pBox(parent, M.limestoneTrim, w + 0.44, h + 0.40, 0.16, x, y - 0.18, 0.04, false);
  pBox(parent, M.windowGlass, w, h, 0.10, x, y, 0.09, false);
  for (const sx of [-1, 1]) {
    pBox(parent, M.limestoneTrim, 0.18, h + 0.26, 0.22, x + sx * (w / 2 + 0.16), y - 0.10, 0.06, false);
  }
  if (withSill) {
    pBox(parent, M.limestoneTrim, w + 0.66, 0.20, 0.30, x, y - 0.28, 0.08, false);
    for (const sx of [-1, 1]) {
      pBox(parent, M.limestoneTrim, 0.18, 0.28, 0.24, x + sx * (w * 0.38), y - 0.56, 0.07, false);
    }
  }
  const topY = y + h + 0.20;
  pBox(parent, M.limestoneTrim, w + 0.72, 0.22, 0.32, x, topY, 0.08, false);

  if (ped === 'tri') {
    const s = new THREE.Shape();
    s.moveTo(-(w + 0.76) / 2, 0);
    s.lineTo((w + 0.76) / 2, 0);
    s.lineTo(0, 0.64);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: false });
    parent.add(mkMesh(g, M.limestoneTrim, x, topY + 0.22, 0.04, false, true));
  } else if (ped === 'seg' || ped === 'omega') {
    const arch = mkMesh(
      new THREE.TorusGeometry(w * 0.46, 0.11, 6, 16, Math.PI),
      M.limestoneTrim,
      x,
      topY + 0.18,
      0.16,
      false,
      true
    );
    arch.scale.set(1.08, ped === 'omega' ? 0.74 : 0.56, 1.0);
    parent.add(arch);
    if (ped === 'omega') {
      // Conchiglia barocca centrale + riccioli laterali catanesi
      const shell = mkMesh(new THREE.SphereGeometry(0.18, 10, 8), M.carraraSculpt, x, topY + 0.56, 0.20, false, true);
      shell.scale.set(1.1, 1.25, 0.55);
      parent.add(shell);
      for (const sx of [-1, 1]) {
        parent.add(mkMesh(new THREE.SphereGeometry(0.11, 8, 6), M.limestoneTrim, x + sx * (w * 0.48), topY + 0.28, 0.18, false, true));
      }
    }
  }
}

function addBaroqueBalcony(
  parent: THREE.Object3D,
  x: number,
  y: number,
  w: number,
  d: number,
  corbelMat: THREE.Material,
  whiteRail = false
) {
  const M = getAmenanoMats();
  pBox(parent, corbelMat, w, 0.24, d, x, y, d / 2, false);
  pBox(parent, M.limestoneTrim, w + 0.10, 0.06, d + 0.06, x, y + 0.20, d / 2, false);
  const nC = Math.max(2, Math.round(w / 0.80));
  for (let i = 0; i < nC; i++) {
    const f = nC === 1 ? 0 : i / (nC - 1) - 0.5;
    const cx = x + f * (w - 0.42);
    pBox(parent, corbelMat, 0.22, 0.62, d * 0.84, cx, y - 0.62, d * 0.42, false);
    const vol = mkMesh(new THREE.SphereGeometry(0.16, 8, 6), corbelMat, cx, y - 0.24, d * 0.76, false, true);
    vol.scale.set(0.85, 1.3, 0.85);
    parent.add(vol);
  }
  const railMat = whiteRail ? M.whiteRailingAlpha : M.railingAlpha;
  const hR = 0.96;
  const frontR = mkMesh(new THREE.PlaneGeometry(w, hR), railMat, x, y + 0.24 + hR / 2, d, false, true);
  parent.add(frontR);
  for (const sx of [-1, 1]) {
    const sideR = mkMesh(new THREE.PlaneGeometry(d, hR), railMat, x + sx * (w / 2), y + 0.24 + hR / 2, d / 2, false, true);
    sideR.rotation.y = Math.PI / 2;
    parent.add(sideR);
    pCyl(parent, M.wroughtIron, 0.028, 0.032, hR + 0.06, x + sx * (w / 2), y + 0.24, d, 6, false);
    parent.add(mkMesh(new THREE.SphereGeometry(0.055, 8, 6), M.wroughtIron, x + sx * (w / 2), y + 0.24 + hR + 0.08, d, false, false));
  }
}

function addArchedPortalBay(
  parent: THREE.Object3D,
  x: number,
  w: number,
  hSpring: number,
  glassMat: THREE.Material
) {
  const M = getAmenanoMats();
  const r = w / 2;
  // Rusticated ashlar surround piers
  for (const sx of [-1, 1]) {
    pBox(parent, M.limestoneBugnato, 0.42, hSpring, 0.24, x + sx * (r + 0.20), 0, 0.08, false);
  }
  pBox(parent, glassMat, w, hSpring, 0.12, x, 0.08, 0.06, false);
  const fanlight = mkMesh(new THREE.CircleGeometry(r, 18, 0, Math.PI), glassMat, x, hSpring, 0.13, false, false);
  parent.add(fanlight);
  const archRing = mkMesh(new THREE.TorusGeometry(r + 0.14, 0.16, 6, 20, Math.PI), M.limestoneTrim, x, hSpring, 0.12, false, true);
  parent.add(archRing);
  // Keystone
  pBox(parent, M.limestoneTrim, 0.28, 0.44, 0.24, x, hSpring + r + 0.02, 0.14, false);
}

function addBugnatoPilaster(parent: THREE.Object3D, x: number, h: number, w = 0.96) {
  const M = getAmenanoMats();
  pBox(parent, M.limestoneBugnato, w, h, 0.26, x, 0, 0.08, false);
  // Base plinth & upper Corinthian capital cap
  pBox(parent, M.limestoneTrim, w + 0.16, 0.56, 0.32, x, 0, 0.10, false);
  pBox(parent, M.limestoneTrim, w + 0.18, 0.36, 0.34, x, h - 0.36, 0.10, false);
}

function addPlazaParasol(
  parent: THREE.Object3D,
  x: number,
  z: number,
  size: number,
  canopyMat: THREE.Material,
  withTables = true,
  turquoiseChairs = false
) {
  const M = getAmenanoMats();
  const hPole = 2.65;
  pCyl(parent, M.wroughtIron, 0.05, 0.07, hPole, x, 0, z, 8);
  const halfDiag = (size * Math.SQRT2) / 2;
  const roof = mkMesh(new THREE.ConeGeometry(halfDiag, 0.68, 4), canopyMat, x, hPole + 0.34, z, true, true);
  roof.rotation.y = Math.PI / 4;
  parent.add(roof);
  for (const [vx, vz, vw, vd] of [
    [x, z + size / 2, size, 0.04],
    [x, z - size / 2, size, 0.04],
    [x + size / 2, z, 0.04, size],
    [x - size / 2, z, 0.04, size],
  ] as [number, number, number, number][]) {
    pBox(parent, canopyMat, vw, 0.18, vd, vx, hPole - 0.14, vz, false);
  }
  if (withTables) {
    const chairMat = turquoiseChairs
      ? new THREE.MeshStandardMaterial({ color: 0x2c8a8a, roughness: 0.62 })
      : M.warmWood;
    for (const [tx, tz] of [
      [-0.95, -0.85],
      [0.95, -0.85],
      [-0.95, 0.85],
      [0.95, 0.85],
    ] as [number, number][]) {
      pCyl(parent, M.wroughtIron, 0.038, 0.038, 0.72, x + tx, 0, z + tz, 6, false);
      pCyl(parent, M.carraraMarble, 0.40, 0.40, 0.045, x + tx, 0.72, z + tz, 10, false);
      for (const sx of [-0.52, 0.52]) {
        pBox(parent, chairMat, 0.32, 0.44, 0.32, x + tx + sx, 0, z + tz, false);
        pBox(parent, chairMat, 0.045, 0.40, 0.32, x + tx + sx + (sx > 0 ? 0.13 : -0.13), 0.44, z + tz, false);
      }
    }
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 2. PALAZZO DEL SEMINARIO DEI CHIERICI (Hero Upgrade)
 * Local +Z faces Piazza del Duomo after rotation.y = Math.PI
 * Local +X faces West toward Fontana dell'Amenano & Via Garibaldi!
 * ═══════════════════════════════════════════════════════════════════════════ */

export function makePalazzoChiericiHero(): THREE.Group {
  const g = new THREE.Group();
  const M = getAmenanoMats();
  const W = DUOMO_PLACEMENTS.palazzoChierici.w; // 19.6
  const D = DUOMO_PLACEMENTS.palazzoChierici.d; // 9.2
  const H1 = 5.1;
  const H2 = 5.2;
  const H3 = 4.9;
  const top = H1 + H2 + H3; // 15.2 m

  // Core weathered Etna volcanic stucco volume + bold limestone plinth, stringcourses & modillion cornice
  pBox(g, M.chiericiWall, W, top, D, 0, 0, 0);
  pBox(g, M.limestoneTrim, W + 0.24, 0.65, D + 0.24, 0, 0, 0);
  pBox(g, M.limestoneTrim, W + 0.52, 0.36, D + 0.52, 0, H1 - 0.18, 0);
  pBox(g, M.limestoneTrim, W + 0.46, 0.32, D + 0.46, 0, H1 + H2 - 0.16, 0);
  pBox(g, M.limestoneTrim, W + 1.15, 0.64, D + 1.15, 0, top - 0.60, 0);

  // Subtle carved modillion brackets under the main projecting cornice
  for (let mx = -W / 2; mx <= W / 2; mx += 1.2) {
    pBox(g, M.limestoneTrim, 0.22, 0.34, 0.34, mx, top - 0.92, D / 2 + 0.34, false);
    pBox(g, M.limestoneTrim, 0.22, 0.34, 0.34, mx, top - 0.92, -D / 2 - 0.34, false);
  }

  // Hipped Sicilian terracotta roof
  pBox(g, M.terracottaRoof, W - 0.5, 0.42, D - 0.5, 0, top + 0.04, 0);
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-(D - 0.8) / 2, 0);
  roofShape.lineTo((D - 0.8) / 2, 0);
  roofShape.lineTo(0, 2.0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: W - 2.2, bevelEnabled: false });
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(-(W - 2.2) / 2, top + 0.42, 0);
  g.add(mkMesh(roofGeo, M.terracottaRoof, 0, 0, 0));

  // ——— North Piazza Facade (local +Z, faces Piazza del Duomo after rotation.y = Math.PI) ———
  const nf = onWall(g, 0, 0, D / 2, 0);
  const pilasters = [-9.25, -5.45, -1.85, 1.85, 5.45, 9.25];
  for (const px of pilasters) {
    addBugnatoPilaster(nf, px, top - 0.60, 0.96);
  }

  for (const x of [-7.35, -3.65, 3.65, 7.35]) {
    addArchedPortalBay(nf, x, 1.95, 2.65, M.darkPortal);
    addBaroqueWindow(nf, x, H1 + 0.92, 1.42, 2.95, 'omega', false);
    addBaroqueBalcony(nf, x, H1 + 0.58, 2.38, 0.82, M.limestoneTrim);
    addBaroqueWindow(nf, x, H1 + H2 + 0.95, 1.38, 2.85, 'tri', true);
  }

  // Grand Ceremonial Central Portal, Baroque Balcony, Coat of Arms & Flags
  addArchedPortalBay(nf, 0, 2.45, 2.85, M.warmWood);
  for (const sx of [-1, 1]) {
    pBox(nf, M.limestoneBugnato, 0.52, 4.5, 0.36, sx * 1.68, 0, 0.14);
  }
  pBox(nf, M.limestoneTrim, 4.3, 0.42, 0.52, 0, 4.35, 0.16);
  addBaroqueBalcony(nf, 0, H1 + 0.58, 4.25, 1.28, M.limestoneTrim);
  addBaroqueWindow(nf, 0, H1 + 0.98, 1.65, 3.15, 'omega', false);
  // Sculpted stone Papal/Civic coat of arms cartouche
  const coat = mkMesh(new THREE.CylinderGeometry(0.54, 0.46, 0.16, 16), M.limestoneTrim, 0, H1 + 4.48, 0.18, false, true);
  coat.rotation.x = Math.PI / 2;
  nf.add(coat);
  const coatGold = mkMesh(new THREE.CylinderGeometry(0.32, 0.28, 0.18, 12), M.gold, 0, H1 + 4.48, 0.20, false, false);
  coatGold.rotation.x = Math.PI / 2;
  nf.add(coatGold);

  // Italian & EU flags flanking ceremonial balcony
  const addFlag = (fx: number, kind: 'it' | 'eu') => {
    const pole = mkMesh(new THREE.CylinderGeometry(0.03, 0.035, 2.4, 6), M.wroughtIron, fx, H1 + 1.85, 0.92, false, false);
    pole.rotation.x = 0.42;
    nf.add(pole);
    const clothGrp = new THREE.Group();
    clothGrp.position.set(fx, H1 + 2.55, 1.48);
    clothGrp.rotation.y = 0.28;
    if (kind === 'it') {
      pBox(clothGrp, new THREE.MeshStandardMaterial({ color: 0x1f8a4c, roughness: 0.8 }), 0.36, 0.72, 0.03, -0.36, -0.36, 0, false);
      pBox(clothGrp, new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.8 }), 0.36, 0.72, 0.03, 0, -0.36, 0, false);
      pBox(clothGrp, new THREE.MeshStandardMaterial({ color: 0xc8302b, roughness: 0.8 }), 0.36, 0.72, 0.03, 0.36, -0.36, 0, false);
    } else {
      pBox(clothGrp, new THREE.MeshStandardMaterial({ color: 0x1b3fa0, roughness: 0.8 }), 1.08, 0.72, 0.03, 0, -0.36, 0, false);
      pBox(clothGrp, M.gold, 0.30, 0.30, 0.04, 0, -0.15, 0, false);
    }
    nf.add(clothGrp);
  };
  addFlag(-1.6, 'it');
  addFlag(1.6, 'eu');
  addBaroqueWindow(nf, 0, H1 + H2 + 0.95, 1.42, 2.85, 'seg', true);

  // 3 Wide Sunlit Cream Café Umbrellas on east half of Palazzo dei Chierici (local -x -> world +x)
  for (const ux of [-7.6, -4.6, -1.6]) {
    addPlazaParasol(g, ux, D / 2 + 1.85, 2.95, M.ivoryCanopy, true, false);
  }

  // ——— West Side Elevation (local +X -> faces Fontana dell'Amenano & left side of image_863b212f.png!) ———
  const wf = onWall(g, W / 2, 0, 0, Math.PI / 2);
  for (const px of [-4.15, 0, 4.15]) addBugnatoPilaster(wf, px, top - 0.60, 1.02);
  for (const x of [-2.1, 2.1]) {
    addArchedPortalBay(wf, x, 1.85, 2.55, M.darkPortal);
    addBaroqueWindow(wf, x, H1 + 0.90, 1.38, 2.90, 'omega', false);
    addBaroqueBalcony(wf, x, H1 + 0.58, 2.15, 0.78, M.limestoneTrim);
    addBaroqueWindow(wf, x, H1 + H2 + 0.95, 1.32, 2.75, 'tri', true);
  }

  // Iconic wide sunlit cream café umbrella + turquoise bistro tables right beside Fontana dell'Amenano (left of image_9fb9d185.png!)
  addPlazaParasol(g, W / 2 + 1.85, -1.8, 3.3, M.ivoryCanopy, true, true);

  // ——— East Side Elevation (facing Porta Uzeda) ———
  const ef = onWall(g, -W / 2, 0, 0, -Math.PI / 2);
  for (const px of [-4.15, 0, 4.15]) addBugnatoPilaster(ef, px, top - 0.60, 0.88);
  for (const x of [-2.1, 2.1]) {
    addBaroqueWindow(ef, x, 1.2, 1.25, 2.5, 'none', true);
    addBaroqueWindow(ef, x, H1 + 0.90, 1.35, 2.85, 'seg', false);
    addBaroqueBalcony(ef, x, H1 + 0.58, 2.05, 0.68, M.limestoneTrim);
    addBaroqueWindow(ef, x, H1 + H2 + 0.95, 1.30, 2.70, 'tri', true);
  }

  // ——— South Rear Elevation (facing La Pescheria) ———
  const sf = onWall(g, 0, 0, -D / 2, Math.PI);
  for (const px of pilasters) addBugnatoPilaster(sf, px, top - 0.60, 0.84);
  for (const x of [-7.35, -3.65, 0, 3.65, 7.35]) {
    addArchedPortalBay(sf, x, 2.15, 2.65, M.darkPortal);
    addBaroqueWindow(sf, x, H1 + 0.92, 1.35, 2.85, 'none', false);
    addBaroqueBalcony(sf, x, H1 + 0.60, 2.1, 0.68, M.limestoneTrim);
    addBaroqueWindow(sf, x, H1 + H2 + 0.95, 1.35, 2.7, 'none', true);
  }

  return g;
}

/**
 * Monumental 4-Wing Open-Courtyard (Cortile) Palazzo del Seminario dei Chierici (34.4 m × 50.0 m).
 * Built directly in frame coordinates:
 *   - Local -Z: Ceremonial North Facade facing Piazza del Duomo
 *   - Local +Z: South Wing along Via Cardinale Dusmet / Porta Uzeda
 *   - Local -X: West Wing overlooking Fontana dell'Amenano & La Pescheria staircase
 *   - Local +X: East Wing along Via Etnea toward Cattedrale & Porta Uzeda
 */
export function makePalazzoChiericiCourtyardHero(W = 34.4, D = 50.0): THREE.Group {
  const g = new THREE.Group();
  const M = getAmenanoMats();
  const wingT = 7.5;
  const H1 = 5.1;
  const H2 = 5.2;
  const H3 = 4.9;
  const top = H1 + H2 + H3; // 15.2 m

  const innerW = W - 2 * wingT; // 19.4 m open cortile width
  const innerD = D - 2 * wingT; // 35.0 m open cortile length

  // Courtyard stone paving & central historic limestone wellhead
  pBox(g, M.limestoneTrim, innerW + 0.4, 0.08, innerD + 0.4, 0, -0.02, 0);
  pCyl(g, M.limestoneBugnato, 1.45, 1.65, 0.24, 0, 0.04, 0, 8);
  pCyl(g, M.limestoneTrim, 0.85, 0.92, 0.95, 0, 0.28, 0, 8);
  pCyl(g, M.waterPool, 0.68, 0.68, 0.06, 0, 1.18, 0, 12, false);

  // Build the 4 courtyard wings: North (-Z), South (+Z), West (-X), East (+X)
  const wings: { x: number; z: number; w: number; d: number; axis: 'x' | 'z' }[] = [
    { x: 0, z: -(D * 0.5 - wingT * 0.5), w: W, d: wingT, axis: 'x' },
    { x: 0, z: D * 0.5 - wingT * 0.5, w: W, d: wingT, axis: 'x' },
    { x: -(W * 0.5 - wingT * 0.5), z: 0, w: wingT, d: innerD + 0.2, axis: 'z' },
    { x: W * 0.5 - wingT * 0.5, z: 0, w: wingT, d: innerD + 0.2, axis: 'z' },
  ];

  for (const wSpec of wings) {
    pBox(g, M.chiericiWall, wSpec.w, top, wSpec.d, wSpec.x, 0, wSpec.z);
    pBox(g, M.limestoneTrim, wSpec.w + 0.24, 0.65, wSpec.d + 0.24, wSpec.x, 0, wSpec.z);
    pBox(g, M.limestoneTrim, wSpec.w + 0.48, 0.34, wSpec.d + 0.48, wSpec.x, H1 - 0.17, wSpec.z);
    pBox(g, M.limestoneTrim, wSpec.w + 0.44, 0.30, wSpec.d + 0.44, wSpec.x, H1 + H2 - 0.15, wSpec.z);
    pBox(g, M.limestoneTrim, wSpec.w + 0.96, 0.58, wSpec.d + 0.96, wSpec.x, top - 0.56, wSpec.z);
    pBox(g, M.terracottaRoof, wSpec.w - 0.3, 0.36, wSpec.d - 0.3, wSpec.x, top + 0.04, wSpec.z);

    // Pitched Sicilian terracotta wing roof
    const span = wSpec.axis === 'x' ? wSpec.d - 0.6 : wSpec.w - 0.6;
    const len = wSpec.axis === 'x' ? wSpec.w - 0.8 : wSpec.d - 0.8;
    const rShape = new THREE.Shape();
    rShape.moveTo(-span * 0.5, 0);
    rShape.lineTo(span * 0.5, 0);
    rShape.lineTo(0, 1.75);
    rShape.closePath();
    const rGeo = new THREE.ExtrudeGeometry(rShape, { depth: len, bevelEnabled: false });
    if (wSpec.axis === 'x') {
      rGeo.rotateY(Math.PI / 2);
      rGeo.translate(-len * 0.5, top + 0.38, 0);
    } else {
      rGeo.translate(0, top + 0.38, -len * 0.5);
    }
    g.add(mkMesh(rGeo, M.terracottaRoof, wSpec.x, 0, wSpec.z));
  }

  // Helper to detail regular exterior/interior bays along any horizontal wall face
  const detailFacade = (
    face: THREE.Group,
    spanLen: number,
    numBays: number,
    withGroundArch: boolean,
    withBalcony: boolean,
    ped: 'omega' | 'tri' | 'seg' | 'none',
  ) => {
    const step = (spanLen - 2.6) / numBays;
    const startX = -(spanLen - 2.6) * 0.5;
    for (let i = 0; i <= numBays; i++) {
      addBugnatoPilaster(face, startX + i * step, top - 0.56, 0.78);
    }
    for (let i = 0; i < numBays; i++) {
      const bx = startX + (i + 0.5) * step;
      if (withGroundArch) {
        addArchedPortalBay(face, bx, 2.0, 2.6, M.darkPortal);
      } else {
        addBaroqueWindow(face, bx, 1.2, 1.25, 2.5, 'none', true);
      }
      addBaroqueWindow(face, bx, H1 + 0.9, 1.38, 2.9, ped, false);
      if (withBalcony) {
        addBaroqueBalcony(face, bx, H1 + 0.58, 2.15, 0.76, M.limestoneTrim);
      }
      addBaroqueWindow(face, bx, H1 + H2 + 0.92, 1.32, 2.75, 'tri', true);
    }
  };

  // ——— 1. North Ceremonial Piazza del Duomo Facade (local -Z, facing -Z -> rotation.y = Math.PI) ———
  const nf = onWall(g, 0, 0, -D / 2, Math.PI);
  const northBayXs = [-13.6, -9.8, -5.9, -2.0, 2.0, 5.9, 9.8, 13.6];
  for (const px of [-16.2, -11.7, -7.85, -3.95, 3.95, 7.85, 11.7, 16.2]) {
    addBugnatoPilaster(nf, px, top - 0.56, 0.9);
  }
  for (const x of northBayXs.filter((v) => Math.abs(v) > 3.0)) {
    addArchedPortalBay(nf, x, 2.05, 2.65, M.darkPortal);
    addBaroqueWindow(nf, x, H1 + 0.92, 1.4, 2.95, 'omega', false);
    addBaroqueBalcony(nf, x, H1 + 0.58, 2.3, 0.82, M.limestoneTrim);
    addBaroqueWindow(nf, x, H1 + H2 + 0.95, 1.35, 2.8, 'tri', true);
  }
  // Central Portal, Coat of Arms, & Flags on Piazza del Duomo axis
  addArchedPortalBay(nf, 0, 2.65, 2.9, M.warmWood);
  for (const sx of [-1, 1]) {
    pBox(nf, M.limestoneBugnato, 0.54, 4.6, 0.36, sx * 1.8, 0, 0.14);
  }
  pBox(nf, M.limestoneTrim, 4.5, 0.42, 0.52, 0, 4.45, 0.16);
  addBaroqueBalcony(nf, 0, H1 + 0.58, 4.4, 1.28, M.limestoneTrim);
  addBaroqueWindow(nf, 0, H1 + 0.98, 1.65, 3.15, 'omega', false);
  const coat = mkMesh(new THREE.CylinderGeometry(0.56, 0.48, 0.16, 16), M.limestoneTrim, 0, H1 + 4.5, 0.18, false, true);
  coat.rotation.x = Math.PI / 2;
  nf.add(coat);
  const coatGold = mkMesh(new THREE.CylinderGeometry(0.32, 0.28, 0.18, 12), M.gold, 0, H1 + 4.5, 0.2, false, false);
  coatGold.rotation.x = Math.PI / 2;
  nf.add(coatGold);
  addBaroqueWindow(nf, 0, H1 + H2 + 0.95, 1.42, 2.85, 'seg', true);

  // Café umbrellas along NW Piazza edge facing Fontana dell'Amenano & Chierici steps
  for (const ux of [-13.5, -10.0, -6.5]) {
    addPlazaParasol(g, ux, -D / 2 - 1.9, 2.9, M.ivoryCanopy, true, false);
  }
  addPlazaParasol(g, -W / 2 - 1.85, -D / 2 + 4.5, 3.1, M.ivoryCanopy, true, true);

  // ——— 2. South Facade along Via Dusmet / Porta Uzeda (local +Z, rot 0) ———
  const sf = onWall(g, 0, 0, D / 2, 0);
  detailFacade(sf, W, 8, true, true, 'seg');

  // ——— 3. West Elevation overlooking Amenano & La Pescheria (local -X, rot -PI/2) ———
  const wf = onWall(g, -W / 2, 0, 0, -Math.PI / 2);
  detailFacade(wf, D, 11, true, true, 'omega');

  // ——— 4. East Elevation along Via Etnea -> Porta Uzeda (local +X, rot +PI/2) ———
  const ef = onWall(g, W / 2, 0, 0, Math.PI / 2);
  detailFacade(ef, D, 11, true, true, 'seg');

  // ——— 5. Four Inner Courtyard Cloister Elevations ———
  detailFacade(onWall(g, 0, 0, -innerD / 2, 0), innerW, 4, true, false, 'none');
  detailFacade(onWall(g, 0, 0, innerD / 2, Math.PI), innerW, 4, true, false, 'none');
  detailFacade(onWall(g, -innerW / 2, 0, 0, Math.PI / 2), innerD, 7, true, false, 'none');
  detailFacade(onWall(g, innerW / 2, 0, 0, -Math.PI / 2), innerD, 7, true, false, 'none');

  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 3. PALAZZO SAN DEMETRIO / ANGOLO VIA GIUSEPPE GARIBALDI (Hero Upgrade)
 * Directly matches Google Street View image_863b212f.png & right edge of
 * image_9fb9d185.png:
 *  - Aged dark volcanic ash-brown stone walls + wide rusticated sandy-cream
 *    limestone corner quoins (bugnato)
 *  - Signature VERDIGRIS-GREEN Baroque balcony corbels wrapping the NE corner
 *    and lining Via Giuseppe Garibaldi + white milk-glass globe lamps on corner posts!
 *  - Mezzanine curved white-railing balcony with green underside
 * ═══════════════════════════════════════════════════════════════════════════ */

export function makePalazzoAngoloGaribaldiHero(customW?: number, customD?: number): THREE.Group {
  const g = new THREE.Group();
  const M = getAmenanoMats();
  const W = customW ?? DUOMO_PLACEMENTS.palazzoAngoloGaribaldi.w;
  const D = customD ?? DUOMO_PLACEMENTS.palazzoAngoloGaribaldi.d;
  const H1 = 4.6;
  const H2 = 4.1;
  const H3 = 4.2;
  const H4 = 3.6;
  const top = H1 + H2 + H3 + H4; // 16.5 m

  // Crisp architectural corner footprint matching real Google Street View silhouette (sharp monumental bugnato corner!)
  pBox(g, M.agedVolcanicWall, W, top, D, 0, 0, 0);

  // Monumental rusticated sandy-cream limestone corner quoins (bugnato) running full height at all 4 corners
  for (const [cx, cz] of [
    [W / 2, -D / 2],
    [-W / 2, -D / 2],
    [W / 2, D / 2],
    [-W / 2, D / 2],
  ] as [number, number][]) {
    pBox(g, M.limestoneBugnato, 1.55, top - 0.65, 1.55, cx - Math.sign(cx) * 0.68, 0, cz - Math.sign(cz) * 0.68);
  }

  // Horizontal weathered limestone stringcourses & heavy bracketed Sicilian modillion roof cornice
  pBox(g, M.limestoneTrim, W + 0.24, 0.55, D + 0.24, 0, 0, 0);
  pBox(g, M.limestoneTrim, W + 0.44, 0.30, D + 0.44, 0, H1 - 0.14, 0);
  pBox(g, M.limestoneTrim, W + 0.42, 0.28, D + 0.42, 0, H1 + H2 - 0.14, 0);
  pBox(g, M.limestoneTrim, W + 0.42, 0.28, D + 0.42, 0, H1 + H2 + H3 - 0.14, 0);
  pBox(g, M.limestoneTrim, W + 1.18, 0.68, D + 1.18, 0, top - 0.64, 0);
  // Dense Sicilian roof modillion brackets along North (Via Garibaldi) & East (Amenano) cornices
  for (let mx = -W / 2; mx <= W / 2; mx += 0.95) {
    pBox(g, M.limestoneTrim, 0.20, 0.36, 0.38, mx, top - 0.98, -D / 2 - 0.34, false);
    pBox(g, M.limestoneTrim, 0.20, 0.36, 0.38, mx, top - 0.98, D / 2 + 0.34, false);
  }
  for (let mz = -D / 2; mz <= D / 2; mz += 0.95) {
    pBox(g, M.limestoneTrim, 0.38, 0.36, 0.20, W / 2 + 0.34, top - 0.98, mz, false);
    pBox(g, M.limestoneTrim, 0.38, 0.36, 0.20, -W / 2 - 0.34, top - 0.98, mz, false);
  }

  // Hipped Sicilian terracotta roof
  pBox(g, M.terracottaRoof, W - 0.8, 1.2, D - 0.8, 0, top, 0);

  const wBays = [-W * 0.28, 0, W * 0.28];
  const dBays = [-D * 0.28, 0, D * 0.28];

  // ——— North Elevation (facing Via Giuseppe Garibaldi & Piazza del Duomo, local -Z) ———
  const nf = onWall(g, 0, 0, -D / 2, Math.PI);
  for (const bx of wBays) {
    addArchedPortalBay(nf, -bx, 2.15, 2.75, M.darkPortal);
    addBaroqueWindow(nf, -bx, H1 + 0.68, 1.28, 2.65, 'seg', false);
    addBaroqueBalcony(nf, -bx, H1 + 0.42, 2.10, 0.72, M.verdigrisCorbel, true);
    addBaroqueWindow(nf, -bx, H1 + H2 + 0.75, 1.38, 2.85, 'omega', false);
    addBaroqueBalcony(nf, -bx, H1 + H2 + 0.44, 2.45, 0.88, M.verdigrisCorbel, false);
    addBaroqueWindow(nf, -bx, H1 + H2 + H3 + 0.72, 1.18, 2.25, 'none', true);
  }

  // ——— South Elevation (facing Piazza Alonzo di Benedetto & La Pescheria, local +Z) ———
  const sf = onWall(g, 0, 0, D / 2, 0);
  for (const bx of wBays) {
    addArchedPortalBay(sf, bx, 2.05, 2.7, M.darkPortal);
    addBaroqueWindow(sf, bx, H1 + 0.72, 1.24, 2.6, 'none', false);
    addBaroqueBalcony(sf, bx, H1 + 0.44, 1.95, 0.66, M.verdigrisCorbel);
    addBaroqueWindow(sf, bx, H1 + H2 + 0.75, 1.3, 2.7, 'seg', true);
    addBaroqueWindow(sf, bx, H1 + H2 + H3 + 0.72, 1.12, 2.1, 'none', true);
  }

  // ——— East Elevation (facing Fontana dell'Amenano & Piazza Alonzo di Benedetto, local +X) ———
  const ef = onWall(g, W / 2, 0, 0, Math.PI / 2);
  for (const bz of dBays) {
    addArchedPortalBay(ef, -bz, 2.05, 2.70, M.darkPortal);
    addBaroqueWindow(ef, -bz, H1 + 0.68, 1.26, 2.65, 'seg', false);
    addBaroqueBalcony(ef, -bz, H1 + 0.42, 2.05, 0.72, M.verdigrisCorbel, true);
    addBaroqueWindow(ef, -bz, H1 + H2 + 0.75, 1.36, 2.85, 'omega', false);
    addBaroqueBalcony(ef, -bz, H1 + H2 + 0.44, 2.38, 0.88, M.verdigrisCorbel, false);
    addBaroqueWindow(ef, -bz, H1 + H2 + H3 + 0.72, 1.15, 2.25, 'none', true);
  }

  // ——— SIGNATURE WRAPAROUND NE CORNER BALCONY WITH VERDIGRIS-GREEN BAROQUE CORBELS & WHITE GLOBE LAMPS ———
  const cornerY = H1 + H2 + 0.44;
  const cornerX = W / 2;
  const cornerZ = -D / 2;
  pBox(g, M.verdigrisCorbel, 3.8, 0.28, 1.05, cornerX - 1.35, cornerY, cornerZ - 0.52);
  pBox(g, M.verdigrisCorbel, 1.05, 0.28, 3.8, cornerX + 0.52, cornerY, cornerZ + 1.35);
  for (const cx of [cornerX - 2.8, cornerX - 1.8, cornerX - 0.8, cornerX + 0.25]) {
    pBox(g, M.verdigrisCorbel, 0.26, 0.78, 0.86, cx, cornerY - 0.78, cornerZ - 0.42, false);
  }
  for (const cz of [cornerZ - 0.25, cornerZ + 0.8, cornerZ + 1.8, cornerZ + 2.8]) {
    pBox(g, M.verdigrisCorbel, 0.86, 0.78, 0.26, cornerX + 0.42, cornerY - 0.78, cz, false);
  }
  const cRailN = mkMesh(new THREE.PlaneGeometry(3.8, 1.02), M.railingAlpha, cornerX - 1.35, cornerY + 0.79, cornerZ - 1.02, false, true);
  g.add(cRailN);
  const cRailE = mkMesh(new THREE.PlaneGeometry(3.8, 1.02), M.railingAlpha, cornerX + 1.02, cornerY + 0.79, cornerZ + 1.35, false, true);
  cRailE.rotation.y = Math.PI / 2;
  g.add(cRailE);
  for (const [lx, lz] of [
    [cornerX + 0.98, cornerZ - 0.98],
    [cornerX - 2.6, cornerZ - 0.98],
    [cornerX + 0.98, cornerZ + 2.6],
  ] as [number, number][]) {
    pCyl(g, M.wroughtIron, 0.032, 0.036, 1.38, lx, cornerY + 0.26, lz, 8, false);
    g.add(mkMesh(new THREE.SphereGeometry(0.14, 10, 8), M.lampGlobe, lx, cornerY + 1.72, lz, false, false));
  }

  // White café parasol tucked beside the east archway café facing Fontana dell'Amenano
  addPlazaParasol(g, W / 2 + 1.65, -2.5, 2.75, M.whiteCanopy, false, false);

  // Historic white Carrara marble Sicilian street plaque mounted on the NE corner ("VIA GIUSEPPE GARIBALDI")
  const plaqueTex = makeCanvasTex(256, 96, (ctx, w, h) => {
    ctx.fillStyle = '#f2ede0';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3a3836';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#232220';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VIA GIUSEPPE', w / 2, h * 0.36);
    ctx.fillText('GARIBALDI', w / 2, h * 0.68);
  });
  plaqueTex.wrapS = plaqueTex.wrapT = THREE.ClampToEdgeWrapping;
  const plaqueMat = new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.6 });
  pBox(g, plaqueMat, 1.35, 0.48, 0.06, cornerX - 1.2, 3.95, cornerZ - 0.05, false);

  // ——— West Elevation (continuing down Via Garibaldi) ———
  const wf = onWall(g, -W / 2, 0, 0, -Math.PI / 2);
  for (const bz of dBays) {
    addBaroqueWindow(wf, bz, 1.2, 1.25, 2.4, 'none', true);
    addBaroqueWindow(wf, bz, H1 + 0.72, 1.24, 2.6, 'none', false);
    addBaroqueBalcony(wf, bz, H1 + 0.44, 1.9, 0.64, M.verdigrisCorbel);
    addBaroqueWindow(wf, bz, H1 + H2 + 0.75, 1.24, 2.6, 'none', true);
    addBaroqueWindow(wf, bz, H1 + H2 + H3 + 0.72, 1.1, 2.0, 'none', true);
  }

  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 4. VIA GIUSEPPE GARIBALDI CORNER ENSEMBLE
 *  - Authentic textured basole laviche paving + flush stone transition apron
 *  - Cast-iron longitudinal stormwater drainage grates across street mouth
 *  - Sunlit ivory café parasols + dark-wood planter barrier overflowing with greenery
 *  - Neat row of 5 docked green-and-white shared electric scooters (monopattini!)
 * ═══════════════════════════════════════════════════════════════════════════ */

function makeElectricScooter(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xedeff0, roughness: 0.38, metalness: 0.25 });
  const limeGreen = new THREE.MeshStandardMaterial({ color: 0x35c73a, roughness: 0.36, metalness: 0.15 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1c1e21, roughness: 0.85 });

  // Deck
  pBox(g, bodyMat, 0.16, 0.045, 0.62, 0, 0.10, 0, false);
  pBox(g, limeGreen, 0.14, 0.012, 0.56, 0, 0.146, 0, false);
  // Front & rear wheels
  for (const wz of [-0.30, 0.30]) {
    const wheel = mkMesh(new THREE.CylinderGeometry(0.10, 0.10, 0.05, 12), rubber, 0, 0.10, wz, false, false);
    wheel.rotation.z = Math.PI / 2;
    g.add(wheel);
  }
  // Angled steering stem + bright green handlebar column
  const stem = mkMesh(new THREE.CylinderGeometry(0.022, 0.026, 0.96, 8), limeGreen, 0, 0.58, 0.24, false, false);
  stem.rotation.x = -0.16;
  g.add(stem);
  const bar = mkMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), rubber, 0, 1.04, 0.17, false, false);
  bar.rotation.z = Math.PI / 2;
  g.add(bar);

  return g;
}

export function buildViaGaribaldiCornerEnsemble(
  staticGroup: THREE.Group,
  colliders: LayoutAABB[],
  circles: LayoutCircle[]
): void {
  const M = getAmenanoMats();

  // 1. Textured dark volcanic basalt flagstones ("basole laviche") for Via Giuseppe Garibaldi entrance (x: -73.5 .. -20.5, z: -2.75 .. +2.75)
  const garibaldiRoad = mkMesh(new THREE.PlaneGeometry(53.0, 5.5), M.basaltPaving, -47.0, 0.046, 0, false, true);
  garibaldiRoad.rotation.x = -Math.PI / 2;
  staticGroup.add(garibaldiRoad);

  // Smooth sloped basalt transition apron connecting Piazza del Duomo paving (PAVE_Y = 0.42 at z = -2.75) smoothly down to Via Garibaldi (0.046)!
  const apronLen = 1.65;
  const apronW = 14.5;
  const apronGeo = new THREE.BoxGeometry(apronW, 0.12, apronLen);
  const apron = mkMesh(apronGeo, M.basaltPaving, -27.5, (PAVE_Y + 0.046) * 0.5 - 0.03, -2.1, false, true);
  apron.rotation.x = Math.atan2(PAVE_Y - 0.046, apronLen);
  staticGroup.add(apron);

  // 2. Longitudinal cast-iron stormwater drainage grates across the Via Garibaldi mouth & Piazza SW foreground (exact foreground of image_863b212f.png!)
  const grateMat = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    roughness: 0.55,
    metalness: 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  for (const [gz, startX, count] of [
    [-3.55, -21.6, 6],
    [-5.05, -18.8, 5],
  ] as [number, number, number][]) {
    for (let i = 0; i < count; i++) {
      const gx = startX - i * 1.45;
      const grate = mkMesh(new THREE.PlaneGeometry(1.18, 0.44), grateMat, gx, PAVE_Y + 0.014, gz, false, true);
      grate.rotation.x = -Math.PI / 2;
      staticGroup.add(grate);
      // Cast-iron slot rib bars
      for (let s = -4; s <= 4; s++) {
        const bar = mkMesh(new THREE.BoxGeometry(0.05, 0.012, 0.38), M.basaltAshlar, gx + s * 0.12, PAVE_Y + 0.016, gz, false, false);
        staticGroup.add(bar);
      }
    }
  }

  // 3. Sunlit Ivory Café Dehors along the Via Giuseppe Garibaldi north promenade (x: -44.0 .. -30.5, z: -7.5 .. -3.4, on PAVE_Y!)
  // Directly matches the wide ivory parasols, dark wooden planter railing & lush greenery on the right of image_863b212f.png!
  const terraceY = PAVE_Y;
  for (const ux of [-32.8, -37.2, -41.6]) {
    addPlazaParasol(staticGroup, ux, -5.45, 4.15, M.ivoryCanopy, true, false);
  }
  // Dark wooden café planter box barrier along Via Garibaldi curb (z = -3.35) & east corner (x = -30.6)
  pBox(staticGroup, M.warmWood, 13.6, 0.72, 0.46, -37.3, terraceY, -3.38);
  pBox(staticGroup, M.warmWood, 0.46, 0.72, 4.15, -30.65, terraceY, -5.45);
  // Lush green Mediterranean foliage spilling over the wooden planter barrier
  for (let i = 0; i < 16; i++) {
    const px = -43.5 + i * 0.84;
    const b1 = mkMesh(
      new THREE.IcosahedronGeometry(0.32 + (i % 3) * 0.05, 1),
      i % 2 === 0 ? M.shrubDark : M.shrubLight,
      px,
      terraceY + 0.86,
      -3.38 + ((i % 2) ? 0.06 : -0.06),
      false,
      true
    );
    b1.scale.set(1.15, 0.95, 0.95);
    staticGroup.add(b1);
  }
  for (let j = 0; j < 5; j++) {
    const pz = -7.1 + j * 0.86;
    const b2 = mkMesh(
      new THREE.IcosahedronGeometry(0.30, 1),
      j % 2 === 0 ? M.shrubLight : M.shrubDark,
      -30.65,
      terraceY + 0.86,
      pz,
      false,
      true
    );
    staticGroup.add(b2);
  }
  colliders.push({ minX: -44.1, maxX: -30.4, minZ: -7.5, maxZ: -3.1 });

  // 4. Neat row of 5 docked green-and-white shared electric scooters (monopattini Lime) right beside the Via Garibaldi café terrace!
  for (let k = 0; k < 5; k++) {
    const sc = makeElectricScooter();
    sc.position.set(-29.75 - k * 0.56, terraceY, -3.05 - (k < 2 ? 0.52 * (1 - k) : 0));
    sc.rotation.y = 0.25 + (k % 2) * 0.14;
    staticGroup.add(sc);
  }

  // 5. Historic cylindrical lava-stone pedestrian bollards along the south-west Piazza corner protecting the promenade
  for (const [bx, bz] of [
    [-21.2, -3.1],
    [-23.8, -3.1],
    [-26.4, -3.1],
    [-29.0, -3.1],
  ] as [number, number][]) {
    pCyl(staticGroup, M.basaltAshlar, 0.17, 0.19, 0.78, bx, terraceY, bz, 10);
    pCyl(staticGroup, M.limestoneTrim, 0.15, 0.17, 0.05, bx, terraceY + 0.78, bz, 10, false);
    circles.push({ x: bx, z: bz, r: 0.24 });
  }
  // Keep unused PLAZA import clean
  void PLAZA;
}
