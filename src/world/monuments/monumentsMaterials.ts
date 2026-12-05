import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

/**
 * Shared procedural PBR materials, architectural signage textures, and static-mesh
 * geometry batcher for the 4 high-detail Catania Monument Plazas.
 * Ensures low draw-call counts and high roughness contrast (>= 0.25) across
 * volcanic lava ashlar, white Syracuse limestone, red kiln brick, wrought iron, and glass.
 */

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = repeatX === 1 ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = repeatY === 1 ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export interface MonumentMaterialPalette {
  lavaAshlar: THREE.MeshStandardMaterial;
  darkBasalt: THREE.MeshStandardMaterial;
  lavaFlow1669: THREE.MeshStandardMaterial;
  syracuseLimestone: THREE.MeshStandardMaterial;
  warmMarble: THREE.MeshStandardMaterial;
  zebraBichromy: THREE.MeshStandardMaterial;
  stationOchre: THREE.MeshStandardMaterial;
  redKilnBrick: THREE.MeshStandardMaterial;
  terracottaRoof: THREE.MeshStandardMaterial;
  basolatoPaving: THREE.MeshStandardMaterial;
  twoToneSquare: THREE.MeshStandardMaterial;
  wroughtIron: THREE.MeshStandardMaterial;
  whiteSteel: THREE.MeshStandardMaterial;
  copperPatina: THREE.MeshStandardMaterial;
  bronzeSculpture: THREE.MeshStandardMaterial;
  architecturalGlass: THREE.MeshStandardMaterial;
  warmWindowGlow: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshStandardMaterial;
  foliageGreen: THREE.MeshStandardMaterial;
  palmBark: THREE.MeshStandardMaterial;
  awningCream: THREE.MeshStandardMaterial;
  fountainWater: THREE.MeshStandardMaterial;
  swabianEaglePlaque: THREE.MeshStandardMaterial;
  teatroFriezeSign: THREE.MeshStandardMaterial;
  portaGaribaldiClock: THREE.MeshStandardMaterial;
  portaGaribaldiMotto: THREE.MeshStandardMaterial;
  stazioneClockFascia: THREE.MeshStandardMaterial;
  metroCataniaSign: THREE.MeshStandardMaterial;
}

export function createMonumentMaterials(): MonumentMaterialPalette {
  const lavaTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#4e525d';
      ctx.fillRect(0, 0, w, h);
      const rows = 8;
      const rowH = h / rows;
      for (let r = 0; r < rows; r++) {
        const cols = 4;
        const offset = (r % 2) * (w / cols) * 0.5;
        for (let c = -1; c <= cols; c++) {
          const bx = c * (w / cols) + offset;
          const by = r * rowH;
          const v = 96 + Math.floor(hash2d(c + 13, r + 7) * 32);
          ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 7})`;
          ctx.fillRect(bx + 2, by + 2, w / cols - 4, rowH - 4);
        }
      }
      // Volcanic grain speckles
      for (let i = 0; i < 650; i++) {
        const px = hash2d(i, 1) * w;
        const py = hash2d(i, 2) * h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(26,28,34,0.34)' : 'rgba(162,166,176,0.24)';
        ctx.fillRect(px, py, 2, 2);
      }
    },
    3,
    3,
  );

  const limestoneTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#d8cfb8';
      ctx.fillRect(0, 0, w, h);
      const rows = 8;
      const rowH = h / rows;
      for (let r = 0; r < rows; r++) {
        const cols = 4;
        const offset = (r % 2) * (w / cols) * 0.5;
        for (let c = -1; c <= cols; c++) {
          const bx = c * (w / cols) + offset;
          const by = r * rowH;
          const v = 224 + Math.floor(hash2d(c + 3, r + 19) * 18);
          ctx.fillStyle = `rgb(${v}, ${v - 7}, ${v - 20})`;
          ctx.fillRect(bx + 1.5, by + 1.5, w / cols - 3, rowH - 3);
        }
      }
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = 'rgba(155,140,115,0.14)';
        ctx.fillRect(hash2d(i, 4) * w, hash2d(i, 5) * h, 2, 2);
      }
    },
    2,
    2,
  );

  // Iconic Catania Porta Garibaldi alternating dark lava stone & white Syracuse limestone bands
  const zebraTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const bands = 10;
      const bh = h / bands;
      for (let i = 0; i < bands; i++) {
        const dark = i % 2 === 0;
        ctx.fillStyle = dark ? '#34363c' : '#ebe2cf';
        ctx.fillRect(0, i * bh, w, bh);
        // Ashlar vertical joints
        ctx.strokeStyle = dark ? 'rgba(18,19,24,0.55)' : 'rgba(165,152,130,0.45)';
        ctx.lineWidth = 2;
        const cols = 5;
        const off = (i % 2) * (w / cols) * 0.5;
        for (let c = 0; c <= cols; c++) {
          const x = c * (w / cols) + off;
          ctx.beginPath();
          ctx.moveTo(x, i * bh);
          ctx.lineTo(x, (i + 1) * bh);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(0, i * bh);
        ctx.lineTo(w, i * bh);
        ctx.stroke();
      }
    },
    2,
    2,
  );

  const brickTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#75665c';
      ctx.fillRect(0, 0, w, h);
      const rows = 14;
      const rowH = h / rows;
      for (let r = 0; r < rows; r++) {
        const cols = 6;
        const off = (r % 2) * (w / cols) * 0.5;
        for (let c = -1; c <= cols; c++) {
          const bx = c * (w / cols) + off;
          const by = r * rowH;
          const jitter = Math.floor(hash2d(c + 5, r + 11) * 28);
          ctx.fillStyle = `rgb(${152 + jitter}, ${66 + Math.floor(jitter * 0.55)}, ${46 + Math.floor(jitter * 0.35)})`;
          ctx.fillRect(bx + 1.5, by + 1.5, w / cols - 3, rowH - 3);
        }
      }
    },
    2,
    4,
  );

  const ochreTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#dfb872';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 600; i++) {
        const a = 0.05 + hash2d(i, 9) * 0.08;
        ctx.fillStyle = i % 2 === 0 ? `rgba(182,132,62,${a})` : `rgba(248,232,192,${a})`;
        ctx.fillRect(hash2d(i, 10) * w, hash2d(i, 11) * h, 6, 4);
      }
      // Subtle neoclassical horizontal cornice rustication lines
      ctx.strokeStyle = 'rgba(148,108,52,0.24)';
      ctx.lineWidth = 2;
      for (let y = 32; y < h; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    },
    2,
    2,
  );

  const basolatoTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#474b54';
      ctx.fillRect(0, 0, w, h);
      const rows = 8;
      const cols = 6;
      const rh = h / rows;
      const cw = w / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * cw * 0.5;
        for (let c = -1; c <= cols; c++) {
          const v = 84 + Math.floor(hash2d(c + 2, r + 3) * 24);
          ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 7})`;
          ctx.fillRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3);
        }
      }
    },
    6,
    6,
  );

  const twoToneSquareTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#6c7078';
      ctx.fillRect(0, 0, w, h);
      // Lava slabs framed by pale Syracuse limestone geometric bands (Piazza Vincenzo Bellini style)
      ctx.fillStyle = '#d9d1c2';
      ctx.fillRect(0, 0, w, 16);
      ctx.fillRect(0, h - 16, w, 16);
      ctx.fillRect(0, 0, 16, h);
      ctx.fillRect(w - 16, 0, 16, h);
      ctx.strokeStyle = '#c8beac';
      ctx.lineWidth = 5;
      ctx.strokeRect(36, 36, w - 72, h - 72);
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 6; c++) {
          const v = 98 + Math.floor(hash2d(c, r) * 20);
          ctx.fillStyle = `rgb(${v}, ${v + 1}, ${v + 4})`;
          ctx.fillRect(20 + c * 36, 20 + r * 36, 33, 33);
        }
      }
    },
    5,
    5,
  );

  const waterTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 12, w * 0.5, h * 0.5, w * 0.52);
      grad.addColorStop(0, '#59c7d8');
      grad.addColorStop(0.55, '#2b93b0');
      grad.addColorStop(1, '#1b6480');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(225, 248, 255, 0.34)';
      ctx.lineWidth = 2;
      for (let r = 18; r < 120; r += 16) {
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    1,
    1,
  );

  // Bespoke Swabian Eagle relief plaque above Castello Ursino north gate
  const eagleTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ddd3be';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#8b7f6c';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    // Arch recess
    ctx.fillStyle = '#bfb39b';
    ctx.beginPath();
    ctx.arc(w / 2, 108, 76, Math.PI, 0);
    ctx.lineTo(w / 2 + 76, 224);
    ctx.lineTo(w / 2 - 76, 224);
    ctx.closePath();
    ctx.fill();
    // Heraldic Swabian eagle silhouette with spread wings & clutched hare
    ctx.fillStyle = '#47433c';
    ctx.beginPath();
    ctx.moveTo(w / 2, 62);
    ctx.lineTo(w / 2 + 22, 92);
    ctx.lineTo(w / 2 + 64, 84);
    ctx.lineTo(w / 2 + 52, 146);
    ctx.lineTo(w / 2 + 18, 134);
    ctx.lineTo(w / 2 + 24, 194);
    ctx.lineTo(w / 2, 174);
    ctx.lineTo(w / 2 - 24, 194);
    ctx.lineTo(w / 2 - 18, 134);
    ctx.lineTo(w / 2 - 52, 146);
    ctx.lineTo(w / 2 - 64, 84);
    ctx.lineTo(w / 2 - 22, 92);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2e8d4';
    ctx.font = '700 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('CASTELLO URSINO · 1239', w / 2, 240);
  });

  // Teatro Massimo Bellini facade frieze
  const teatroSignTex = makeCanvasTex(512, 96, (ctx, w, h) => {
    ctx.fillStyle = '#ece3d0';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#b4a58b';
    ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#3b3328';
    ctx.font = '700 32px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TEATRO MASSIMO BELLINI', w / 2, h / 2 + 2);
  });

  // Porta Garibaldi ornate Roman-numeral clock dial
  const portaClockTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#33363d';
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 110, 0, Math.PI * 2);
    ctx.fillStyle = '#f7f2e4';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#c59c44';
    ctx.stroke();
    ctx.fillStyle = '#1f232a';
    ctx.font = '700 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(numerals[i], w / 2 + Math.cos(a) * 82, h / 2 + Math.sin(a) * 82);
    }
    ctx.strokeStyle = '#1f232a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2);
    ctx.lineTo(w / 2 - 44, h / 2 - 26);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2);
    ctx.lineTo(w / 2 + 52, h / 2 - 44);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#c59c44';
    ctx.fill();
  });

  // Porta Garibaldi Latin motto scroll
  const mottoTex = makeCanvasTex(512, 96, (ctx, w, h) => {
    ctx.fillStyle = '#ebe1cc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3a3c42';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = '#24262b';
    ctx.font = '700 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MELIOR DE CINERE SURGO', w / 2, h / 2 + 1);
  });

  // Stazione Centrale fascia
  const stazioneSignTex = makeCanvasTex(512, 96, (ctx, w, h) => {
    ctx.fillStyle = '#efe5cf';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#b48a46';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#252b34';
    ctx.font = '700 36px "Space Grotesk", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CATANIA CENTRALE', w / 2, h / 2 + 2);
  });

  // Metro Catania FCE Totem Sign
  const metroSignTex = makeCanvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#1b222c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#cf2e2e';
    ctx.fillRect(14, 22, 68, 84);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 54px "Space Grotesk", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M', 48, 66);
    ctx.textAlign = 'left';
    ctx.font = '700 22px "Space Grotesk", Arial, sans-serif';
    ctx.fillText('STAZIONE', 96, 52);
    ctx.fillStyle = '#ffd166';
    ctx.font = '600 18px "Space Grotesk", Arial, sans-serif';
    ctx.fillText('CENTRALE · FCE', 96, 82);
  });

  return {
    lavaAshlar: new THREE.MeshStandardMaterial({
      color: 0x868a96,
      map: lavaTex,
      roughness: 0.89,
      metalness: 0.04,
    }),
    darkBasalt: new THREE.MeshStandardMaterial({
      color: 0x4b4f5a,
      map: lavaTex,
      roughness: 0.93,
      metalness: 0.05,
    }),
    lavaFlow1669: new THREE.MeshStandardMaterial({
      color: 0x454954,
      roughness: 0.94,
      metalness: 0.06,
    }),
    syracuseLimestone: new THREE.MeshStandardMaterial({
      color: 0xede5d4,
      map: limestoneTex,
      roughness: 0.68,
      metalness: 0.04,
    }),
    warmMarble: new THREE.MeshStandardMaterial({
      color: 0xf4eee0,
      roughness: 0.44,
      metalness: 0.06,
    }),
    zebraBichromy: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: zebraTex,
      roughness: 0.78,
      metalness: 0.04,
    }),
    stationOchre: new THREE.MeshStandardMaterial({
      color: 0xe6c382,
      map: ochreTex,
      roughness: 0.76,
      metalness: 0.03,
    }),
    redKilnBrick: new THREE.MeshStandardMaterial({
      color: 0xc2654c,
      map: brickTex,
      roughness: 0.87,
      metalness: 0.03,
    }),
    terracottaRoof: new THREE.MeshStandardMaterial({
      color: 0xb65c3e,
      roughness: 0.84,
      metalness: 0.02,
    }),
    basolatoPaving: new THREE.MeshStandardMaterial({
      color: 0xb5b7bc,
      map: basolatoTex,
      roughness: 0.89,
      metalness: 0.03,
    }),
    twoToneSquare: new THREE.MeshStandardMaterial({
      color: 0xddd8cd,
      map: twoToneSquareTex,
      roughness: 0.84,
      metalness: 0.03,
    }),
    wroughtIron: new THREE.MeshStandardMaterial({
      color: 0x22272f,
      roughness: 0.42,
      metalness: 0.78,
    }),
    whiteSteel: new THREE.MeshStandardMaterial({
      color: 0xf0f4f8,
      roughness: 0.34,
      metalness: 0.62,
    }),
    copperPatina: new THREE.MeshStandardMaterial({
      color: 0x4f8476,
      roughness: 0.46,
      metalness: 0.52,
    }),
    bronzeSculpture: new THREE.MeshStandardMaterial({
      color: 0x7b6b4a,
      roughness: 0.42,
      metalness: 0.68,
    }),
    architecturalGlass: new THREE.MeshStandardMaterial({
      color: 0x5c8fb0,
      roughness: 0.14,
      metalness: 0.72,
    }),
    warmWindowGlow: new THREE.MeshStandardMaterial({
      color: 0x354354,
      emissive: 0xffd28b,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.45,
    }),
    lampGlow: new THREE.MeshStandardMaterial({
      color: 0xfff4d4,
      emissive: 0xffda8c,
      emissiveIntensity: 1.85,
      roughness: 0.2,
    }),
    foliageGreen: new THREE.MeshStandardMaterial({
      color: 0x3b6e3c,
      roughness: 0.86,
      metalness: 0.02,
    }),
    palmBark: new THREE.MeshStandardMaterial({
      color: 0x6f553c,
      roughness: 0.92,
      metalness: 0.02,
    }),
    awningCream: new THREE.MeshStandardMaterial({
      color: 0xefe6d1,
      roughness: 0.84,
      metalness: 0.02,
    }),
    fountainWater: new THREE.MeshStandardMaterial({
      color: 0x5fd8ea,
      emissive: 0x16647a,
      emissiveIntensity: 0.48,
      map: waterTex,
      roughness: 0.14,
      metalness: 0.24,
      transparent: true,
      opacity: 0.92,
    }),
    swabianEaglePlaque: new THREE.MeshStandardMaterial({
      map: eagleTex,
      roughness: 0.68,
      metalness: 0.04,
    }),
    teatroFriezeSign: new THREE.MeshStandardMaterial({
      map: teatroSignTex,
      roughness: 0.62,
      metalness: 0.04,
    }),
    portaGaribaldiClock: new THREE.MeshStandardMaterial({
      map: portaClockTex,
      roughness: 0.45,
      metalness: 0.12,
    }),
    portaGaribaldiMotto: new THREE.MeshStandardMaterial({
      map: mottoTex,
      roughness: 0.64,
      metalness: 0.04,
    }),
    stazioneClockFascia: new THREE.MeshStandardMaterial({
      map: stazioneSignTex,
      roughness: 0.58,
      metalness: 0.06,
    }),
    metroCataniaSign: new THREE.MeshStandardMaterial({
      map: metroSignTex,
      roughness: 0.4,
      metalness: 0.2,
    }),
  };
}

/**
 * Lightweight static geometry batcher that merges all geometries sharing the same
 * material into a single draw call (normalizing non-indexed & attribute sets cleanly).
 */
export class StaticMeshBatcher {
  private buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private castShadowMats = new Set<THREE.Material>();

  add(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
    rotX = 0,
    rotY = 0,
    rotZ = 0,
    castShadow = false,
  ): void {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('uv')) {
      const count = g.getAttribute('position').count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ));
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(m);

    let arr = this.buckets.get(mat);
    if (!arr) {
      arr = [];
      this.buckets.set(mat, arr);
    }
    arr.push(g);
    if (castShadow) this.castShadowMats.add(mat);
  }

  addBox(
    mat: THREE.Material,
    w: number,
    h: number,
    d: number,
    x: number,
    yBottom: number,
    z: number,
    castShadow = false,
    rotY = 0,
  ): void {
    this.add(new THREE.BoxGeometry(w, h, d), mat, x, yBottom + h * 0.5, z, 0, rotY, 0, castShadow);
  }

  addCyl(
    mat: THREE.Material,
    rTop: number,
    rBot: number,
    h: number,
    x: number,
    yBottom: number,
    z: number,
    seg = 12,
    castShadow = false,
  ): void {
    this.add(
      new THREE.CylinderGeometry(rTop, rBot, h, seg),
      mat,
      x,
      yBottom + h * 0.5,
      z,
      0,
      0,
      0,
      castShadow,
    );
  }

  flush(parent: THREE.Object3D, isSoftwareGl: boolean, namePrefix: string): void {
    let idx = 0;
    for (const [mat, geos] of this.buckets.entries()) {
      if (geos.length === 0) continue;
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = `${namePrefix}-batch-${idx++}`;
      mesh.castShadow = !isSoftwareGl && this.castShadowMats.has(mat);
      mesh.receiveShadow = true;
      parent.add(mesh);
    }
    this.buckets.clear();
  }
}

/**
 * Adds historic Catania cast-iron multi-globe streetlamps via InstancedMesh.
 */
export function addInstancedPlazaLamps(
  parent: THREE.Object3D,
  positions: readonly [number, number, number][],
  ironMat: THREE.Material,
  glowMat: THREE.Material,
  namePrefix: string,
): void {
  if (positions.length === 0) return;
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.14, 4.4, 8);
  const crossGeo = new THREE.BoxGeometry(1.15, 0.1, 0.1);
  const globeGeo = new THREE.SphereGeometry(0.24, 8, 8);

  const poles = new THREE.InstancedMesh(poleGeo, ironMat, positions.length);
  poles.name = `${namePrefix}-lamp-poles`;
  const arms = new THREE.InstancedMesh(crossGeo, ironMat, positions.length);
  const globes = new THREE.InstancedMesh(globeGeo, glowMat, positions.length * 2);
  globes.name = `${namePrefix}-lamp-globes`;

  const m4 = new THREE.Matrix4();
  for (let i = 0; i < positions.length; i++) {
    const [x, y, z] = positions[i];
    m4.makeTranslation(x, y + 2.2, z);
    poles.setMatrixAt(i, m4);
    m4.makeTranslation(x, y + 4.35, z);
    arms.setMatrixAt(i, m4);
    m4.makeTranslation(x - 0.5, y + 4.6, z);
    globes.setMatrixAt(i * 2, m4);
    m4.makeTranslation(x + 0.5, y + 4.6, z);
    globes.setMatrixAt(i * 2 + 1, m4);
  }
  poles.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  globes.instanceMatrix.needsUpdate = true;
  parent.add(poles, arms, globes);
}

/**
 * Adds Mediterranean palms (ringed trunk + layered crown) via InstancedMesh.
 */
export function addInstancedPalms(
  parent: THREE.Object3D,
  positions: readonly [number, number, number, number][], // [x, y, z, scale]
  barkMat: THREE.Material,
  foliageMat: THREE.Material,
  namePrefix: string,
): void {
  if (positions.length === 0) return;

  const collector = getActiveCityNatureCollector();
  if (collector) {
    parent.updateWorldMatrix(true, false);
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    const worldScale = new THREE.Vector3();
    const worldEuler = new THREE.Euler();
    parent.matrixWorld.decompose(worldPos, worldQuat, worldScale);
    worldEuler.setFromQuaternion(worldQuat, 'YXZ');
    const parentYaw = worldEuler.y;
    const parentScaleY = worldScale.y || 1;
    for (let i = 0; i < positions.length; i++) {
      const [x, y, z, sc] = positions[i];
      worldPos.set(x, y, z).applyMatrix4(parent.matrixWorld);
      collector.addTreeByHeight(
        'palm',
        worldPos.x,
        worldPos.y,
        worldPos.z,
        8.4 * sc * parentScaleY,
        parentYaw + i * 1.37 + worldPos.x * 0.05,
        i * 3.1 + Math.abs(worldPos.x + worldPos.z),
      );
    }
    return;
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 5.4, 8);
  const crownGeo = new THREE.DodecahedronGeometry(1.85, 1);
  crownGeo.scale(1.15, 0.62, 1.15);

  const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, positions.length);
  trunks.name = `${namePrefix}-palm-trunks`;
  const crowns = new THREE.InstancedMesh(crownGeo, foliageMat, positions.length);
  crowns.name = `${namePrefix}-palm-crowns`;

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  for (let i = 0; i < positions.length; i++) {
    const [x, y, z, sc] = positions[i];
    v.set(x, y + 2.7 * sc, z);
    q.identity();
    s.set(sc, sc, sc);
    m4.compose(v, q, s);
    trunks.setMatrixAt(i, m4);

    v.set(x, y + 5.6 * sc, z);
    q.setFromEuler(new THREE.Euler(0, i * 1.1, 0));
    s.set(sc, sc, sc);
    m4.compose(v, q, s);
    crowns.setMatrixAt(i, m4);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  parent.add(trunks, crowns);
}
