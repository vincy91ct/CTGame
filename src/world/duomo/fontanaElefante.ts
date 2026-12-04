import * as THREE from 'three';
import { mulberry32 } from '../../utils';
import { DUOMO_PLACEMENTS, PAVE_Y, PLAZA } from '../duomoEtneaLayout';

/* ═══════════════════════════════════════════════════════════════════════════
 * Piazza del Duomo Hero Monuments & Architectural Furniture
 *  - Fontana dell'Elefante ("u Liotru") by Giovan Battista Vaccarini (1736)
 *    High-detail historical reconstruction:
 *      • 4-lobed Sicilian limestone star apron & diagonal globe bollards
 *      • 4 concentric Etna volcanic basalt steps with cut stone joints
 *      • Vaccarini molded cream-marble circular basin + rippled turquoise water
 *      • Polychrome Baroque pedestal (white marble + Etna lava frieze + veined
 *        corner panels), 2 grand arched niches with reclining River Gods
 *        (Simeto & Amenano), fluted scallop shells, Latin dedicatory plaques,
 *        4 standing corner putti on grotesque mask-spout consoles & mini-basins
 *      • Porous Etna basalt elephant ("u Liotru") facing +X with inlaid white
 *        marble eyes, spiral-conch ears, open lower jaw, flared wrinkled trunk,
 *        ivory-white marble tusks, and high-relief carved marble gualdrappa
 *        (elephant-on-column + Sant'Agata/Athena motif & Latin borders) +
 *        scrolled "CATANA TUTRIX REGNI" upper saddle cartouche
 *      • Stacked octagonal Syene granite obelisk with bump-mapped hieroglyphs
 *        & wrought-iron / gilded Sant'Agata finial (globe, palm, lily,
 *        M·S·S·H·D·E·P·L tablet & floriated cross)
 *  - Ornate 5-Globe Cast-Iron Baroque Candelabra Streetlamps
 *  - Authentic Sicilian Limestone & Volcanic Basalt Geometric Paving Bands
 * ═══════════════════════════════════════════════════════════════════════════ */

function c8(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeMesh(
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

/**
 * Build a smooth tapered tube along any 3D CatmullRomCurve3 with optional
 * cross-sectional ovality and sculpted ring/wrinkle modulation (trunk, tusks, tail).
 */
function makeTaperedTubeGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radialSegments: number,
  radiusAt: (t: number, phi: number) => number,
  closeCapEnd = true,
  hollowTipDepth = 0
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, p);
    n.copy(frames.normals[i]);
    b.copy(frames.binormals[i]);

    for (let j = 0; j <= radialSegments; j++) {
      const phi = (j / radialSegments) * Math.PI * 2;
      const r = radiusAt(t, phi);
      const cos = Math.cos(phi);
      const sin = Math.sin(phi);
      v.copy(p)
        .addScaledVector(n, r * cos)
        .addScaledVector(b, r * sin);
      positions.push(v.x, v.y, v.z);
      uvs.push(j / radialSegments, t);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const bIdx = (i + 1) * stride + j;
      const cIdx = (i + 1) * stride + (j + 1);
      const dIdx = i * stride + (j + 1);
      indices.push(a, bIdx, dIdx);
      indices.push(bIdx, cIdx, dIdx);
    }
  }

  if (closeCapEnd) {
    const tipCenter = curve.getPointAt(1);
    if (hollowTipDepth > 0) {
      const tangent = curve.getTangentAt(1);
      tipCenter.addScaledVector(tangent, -hollowTipDepth);
    }
    const tipIndex = positions.length / 3;
    positions.push(tipCenter.x, tipCenter.y, tipCenter.z);
    uvs.push(0.5, 1);
    const lastRingStart = tubularSegments * stride;
    for (let j = 0; j < radialSegments; j++) {
      indices.push(lastRingStart + j, tipIndex, lastRingStart + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build an authentic deeply fluted Baroque half-scallop shell basin projecting
 * symmetrically along +Z (x = r * sin(phi), z = r * cos(phi), phi in [-PI/2, +PI/2]).
 */
function makeFlutedScallopShellGeometry(
  ribs = 11,
  radialSegs = 44
): THREE.BufferGeometry {
  // Cross-section from outer base -> fluted bowl wall -> thick lip -> inner water hollow
  const profile: [number, number, number][] = [
    // [radius, y, fluteWeight]
    [0.03, 0.00, 0.0],
    [0.24, 0.05, 0.35],
    [0.52, 0.14, 0.78],
    [0.74, 0.28, 1.0],
    [0.86, 0.40, 1.0],
    [0.91, 0.46, 0.92], // projecting molded upper rim
    [0.85, 0.50, 0.65],
    [0.76, 0.49, 0.25],
    [0.64, 0.34, 0.12],
    [0.36, 0.24, 0.05],
    [0.03, 0.21, 0.0],
  ];

  const pCount = profile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < pCount; i++) {
    const [baseR, baseY, fluteW] = profile[i];
    const vCoord = i / (pCount - 1);
    for (let j = 0; j <= radialSegs; j++) {
      const uCoord = j / radialSegs;
      const phi = -Math.PI / 2 + uCoord * Math.PI; // -PI/2 (-X) -> 0 (+Z) -> +PI/2 (+X)
      // Smooth envelope tapering flutes softly at the wall attachment edges
      const edgeFade = Math.sin(uCoord * Math.PI);
      const ribWave = Math.cos(uCoord * Math.PI * ribs * 2);
      const r = baseR * (1 + 0.072 * fluteW * edgeFade * ribWave);
      const y = baseY + 0.016 * fluteW * edgeFade * (ribWave * 0.5 + 0.5);
      // Slight elliptical widening along X like Vaccarini's real shell bowls
      const x = Math.sin(phi) * r * 1.12;
      const z = Math.cos(phi) * r * 0.94;
      positions.push(x, y, z);
      uvs.push(uCoord, vCoord);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < pCount - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  // Close the flat back plane (z = 0) so no gap shows at the edges
  const backCenterIdx = positions.length / 3;
  positions.push(0, 0.26, 0);
  uvs.push(0.5, 0.5);
  for (let i = 0; i < pCount - 1; i++) {
    const leftA = i * stride;
    const leftB = (i + 1) * stride;
    indices.push(backCenterIdx, leftA, leftB);
    const rightA = i * stride + radialSegs;
    const rightB = (i + 1) * stride + radialSegs;
    indices.push(backCenterIdx, rightB, rightA);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a chamfered octagonal horizontal cross-section Shape (equal or unequal sides)
 * for Vaccarini's authentic Sicilian Baroque pedestal shaft, cornice, and dark lava frieze.
 */
function makeChamferedOctagonShape(halfExtent: number, chamfer: number): THREE.Shape {
  const s = new THREE.Shape();
  const a = halfExtent;
  const c = halfExtent - chamfer;
  s.moveTo(c, a);
  s.lineTo(-c, a);
  s.lineTo(-a, c);
  s.lineTo(-a, -c);
  s.lineTo(-c, -a);
  s.lineTo(c, -a);
  s.lineTo(a, -c);
  s.lineTo(a, c);
  s.closePath();
  return s;
}

/** Extrude a chamfered octagon vertically along Y with optional bevel. */
function makeChamferedOctagonPrism(
  halfExtent: number,
  chamfer: number,
  height: number,
  bevelSize = 0.025
): THREE.BufferGeometry {
  const shape = makeChamferedOctagonShape(halfExtent, chamfer);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, height - bevelSize * 2),
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevelSize, 0);
  return geo;
}

/* ── Procedural PBR Textures & Materials for Fontana dell'Elefante ──────── */

let _weatheredMarbleMat: THREE.MeshStandardMaterial | null = null;
function getWeatheredMarbleMat(): THREE.MeshStandardMaterial {
  if (_weatheredMarbleMat) return _weatheredMarbleMat;
  const rng = mulberry32(41736);
  const map = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e2d9c8';
    ctx.fillRect(0, 0, w, h);
    // Warm Sicilian limestone & aged Carrara marble clouds
    for (let i = 0; i < 80; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const gr = 20 + rng() * 95;
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
      const warm = rng() > 0.42;
      grad.addColorStop(0, warm ? 'rgba(186,170,144,0.23)' : 'rgba(248,243,234,0.25)');
      grad.addColorStop(1, 'rgba(220,210,192,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    // Natural Carrara grey-ochre veining
    for (let i = 0; i < 28; i++) {
      ctx.strokeStyle = rng() > 0.35 ? 'rgba(130,120,106,0.22)' : 'rgba(162,142,116,0.18)';
      ctx.lineWidth = 0.8 + rng() * 1.8;
      ctx.beginPath();
      let x = rng() * w;
      let y = rng() * h;
      ctx.moveTo(x, y);
      for (let s = 0; s < 7; s++) {
        x += (rng() - 0.5) * 48;
        y += 12 + rng() * 34;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Vertical rain patina streaks & subtle mineral grain
    for (let i = 0; i < 42; i++) {
      const x = rng() * w;
      const y = rng() * h * 0.4;
      const len = 60 + rng() * 180;
      const g = ctx.createLinearGradient(x, y, x, y + len);
      g.addColorStop(0, 'rgba(116,108,96,0.12)');
      g.addColorStop(1, 'rgba(116,108,96,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 2 + rng() * 5, len);
    }
    for (let i = 0; i < 2200; i++) {
      const v = 175 + rng() * 58;
      ctx.fillStyle = `rgba(${c8(v)},${c8(v - 6)},${c8(v - 16)},0.16)`;
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
  }, 2, 2);

  const rngB = mulberry32(41737);
  const bumpMap = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      ctx.strokeStyle = 'rgba(92,92,92,0.35)';
      ctx.lineWidth = 1 + rngB() * 1.6;
      ctx.beginPath();
      let x = rngB() * w;
      let y = rngB() * h;
      ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (rngB() - 0.5) * 42;
        y += 14 + rngB() * 30;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 3000; i++) {
      const v = 112 + rngB() * 32;
      ctx.fillStyle = `rgba(${c8(v)},${c8(v)},${c8(v)},0.22)`;
      ctx.fillRect(rngB() * w, rngB() * h, 1 + rngB() * 2, 1 + rngB() * 2);
    }
  }, 2, 2, false);

  _weatheredMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee2,
    map,
    bumpMap,
    bumpScale: 0.015,
    roughness: 0.56,
    metalness: 0.02,
  });
  return _weatheredMarbleMat;
}

let _carvedMarbleLightMat: THREE.MeshStandardMaterial | null = null;
function getCarvedMarbleLightMat(): THREE.MeshStandardMaterial {
  if (_carvedMarbleLightMat) return _carvedMarbleLightMat;
  const base = getWeatheredMarbleMat();
  _carvedMarbleLightMat = new THREE.MeshStandardMaterial({
    color: 0xf6f2e8,
    map: base.map,
    bumpMap: base.bumpMap,
    bumpScale: 0.012,
    roughness: 0.46,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  return _carvedMarbleLightMat;
}

let _carvedMarbleShadowMat: THREE.MeshStandardMaterial | null = null;
function getCarvedMarbleShadowMat(): THREE.MeshStandardMaterial {
  if (_carvedMarbleShadowMat) return _carvedMarbleShadowMat;
  const base = getWeatheredMarbleMat();
  _carvedMarbleShadowMat = new THREE.MeshStandardMaterial({
    color: 0xc8bca8,
    map: base.map,
    bumpMap: base.bumpMap,
    bumpScale: 0.018,
    roughness: 0.65,
    metalness: 0.02,
  });
  return _carvedMarbleShadowMat;
}

/** Veined grey-rose Sicilian marble used behind the corner putti (authentic bichrome detail). */
let _veinedPanelMarbleMat: THREE.MeshStandardMaterial | null = null;
function getVeinedPanelMarbleMat(): THREE.MeshStandardMaterial {
  if (_veinedPanelMarbleMat) return _veinedPanelMarbleMat;
  const rng = mulberry32(62811);
  const map = makeCanvasTex(256, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#786e71');
    grad.addColorStop(0.5, '#8c8182');
    grad.addColorStop(1, '#685f63');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 42; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const gr = 14 + rng() * 52;
      const cg = ctx.createRadialGradient(gx, gy, 1, gx, gy, gr);
      cg.addColorStop(0, rng() > 0.5 ? 'rgba(176,158,150,0.28)' : 'rgba(64,58,64,0.28)');
      cg.addColorStop(1, 'rgba(120,110,114,0)');
      ctx.fillStyle = cg;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = rng() > 0.45 ? 'rgba(222,210,198,0.34)' : 'rgba(54,48,54,0.32)';
      ctx.lineWidth = 1 + rng() * 2.2;
      ctx.beginPath();
      let x = rng() * w;
      let y = rng() * h;
      ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (rng() - 0.5) * 44;
        y += 20 + rng() * 44;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }, 1, 1);
  _veinedPanelMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    roughness: 0.42,
    metalness: 0.04,
  });
  return _veinedPanelMarbleMat;
}

/** Dark volcanic lava stone frieze wrapping Vaccarini's upper pedestal beneath the elephant plinth. */
let _lavaFriezeMat: THREE.MeshStandardMaterial | null = null;
function getLavaFriezeMat(): THREE.MeshStandardMaterial {
  if (_lavaFriezeMat) return _lavaFriezeMat;
  const rng = mulberry32(77312);
  const map = makeCanvasTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#3d4147';
    ctx.fillRect(0, 0, w, h);
    const blocks = 10;
    const bw = w / blocks;
    for (let i = 0; i < blocks; i++) {
      const v = 54 + rng() * 18;
      ctx.fillStyle = `rgb(${c8(v)},${c8(v + 2)},${c8(v + 6)})`;
      ctx.fillRect(i * bw + 2, 2, bw - 4, h - 4);
      ctx.strokeStyle = 'rgba(26,28,32,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(i * bw + 1, 1, bw - 2, h - 2);
    }
    for (let i = 0; i < 1600; i++) {
      const v = rng() > 0.45 ? 84 + rng() * 34 : 28 + rng() * 22;
      ctx.fillStyle = `rgba(${c8(v)},${c8(v + 1)},${c8(v + 4)},0.28)`;
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
  }, 2, 1);
  _lavaFriezeMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce0,
    map,
    roughness: 0.74,
    metalness: 0.06,
  });
  return _lavaFriezeMat;
}

let _basaltStepMat: THREE.MeshStandardMaterial | null = null;
function getBasaltStepMat(): THREE.MeshStandardMaterial {
  if (_basaltStepMat) return _basaltStepMat;
  const rng = mulberry32(91736);
  const map = makeCanvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#43464d';
    ctx.fillRect(0, 0, w, h);
    const cols = 10;
    const rows = 4;
    const cw = w / cols;
    const ch = h / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + offset;
        const y = r * ch;
        const base = 58 + rng() * 24;
        ctx.fillStyle = `rgb(${c8(base)},${c8(base + 1)},${c8(base + 6)})`;
        ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
        ctx.fillStyle = 'rgba(155,158,166,0.22)';
        ctx.fillRect(x + 2, y + 2, cw - 4, 4);
        ctx.fillStyle = 'rgba(22,24,28,0.28)';
        ctx.fillRect(x + 2, y + ch - 5, cw - 4, 3);
      }
    }
    for (let i = 0; i < 2400; i++) {
      const v = rng() > 0.45 ? 92 + rng() * 40 : 32 + rng() * 24;
      ctx.fillStyle = `rgba(${c8(v)},${c8(v)},${c8(v + 4)},0.26)`;
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
  }, 4, 1);
  const rngB = mulberry32(91737);
  const bumpMap = makeCanvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#868686';
    ctx.fillRect(0, 0, w, h);
    const cols = 10;
    const rows = 4;
    const cw = w / cols;
    const ch = h / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        ctx.strokeStyle = '#222222';
        ctx.lineWidth = 3;
        ctx.strokeRect(c * cw + offset + 1, r * ch + 1, cw - 2, ch - 2);
      }
    }
    for (let i = 0; i < 3200; i++) {
      const v = rngB() > 0.5 ? 168 : 74;
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(rngB() * w, rngB() * h, 1 + rngB() * 2.2, 1 + rngB() * 2.2);
    }
  }, 4, 1, false);
  _basaltStepMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    bumpMap,
    bumpScale: 0.032,
    roughness: 0.80,
    metalness: 0.05,
  });
  return _basaltStepMat;
}

/** Porous vesicular Etna volcanic basalt for "u Liotru" (diffuse + deep volcanic pore bump map). */
let _elephantBasaltMat: THREE.MeshStandardMaterial | null = null;
function getElephantBasaltMat(): THREE.MeshStandardMaterial {
  if (_elephantBasaltMat) return _elephantBasaltMat;
  const rng = mulberry32(55123);
  const map = makeCanvasTex(512, 512, (ctx, w, h) => {
    // Rich dark Etna volcanic basalt with subtle weathered mineral patina
    ctx.fillStyle = '#57565a';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 75; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const gr = 14 + rng() * 54;
      const grad = ctx.createRadialGradient(gx, gy, 1, gx, gy, gr);
      grad.addColorStop(0, rng() > 0.48 ? 'rgba(116,115,120,0.24)' : 'rgba(46,45,49,0.26)');
      grad.addColorStop(1, 'rgba(87,86,90,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    // Authentic vesicular volcanic lava pores (dark micro-pits with pale mineral rims)
    for (let i = 0; i < 4200; i++) {
      const px = rng() * w;
      const py = rng() * h;
      const pr = 0.7 + rng() * 2.1;
      ctx.fillStyle = 'rgba(24,23,26,0.48)';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      if (rng() > 0.55) {
        ctx.fillStyle = 'rgba(138,136,140,0.22)';
        ctx.fillRect(px - pr * 0.7, py - pr * 0.9, pr * 1.1, 0.9);
      }
    }
    for (let i = 0; i < 2400; i++) {
      const v = 74 + rng() * 58;
      ctx.fillStyle = `rgba(${c8(v)},${c8(v - 1)},${c8(v + 2)},0.22)`;
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
  }, 3, 3);

  const rngB = mulberry32(55124);
  const bumpMap = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#a0a0a0';
    ctx.fillRect(0, 0, w, h);
    // Deep pitted volcanic vesicles
    for (let i = 0; i < 5200; i++) {
      const px = rngB() * w;
      const py = rngB() * h;
      const pr = 0.8 + rngB() * 2.5;
      const shade = Math.floor(20 + rngB() * 48);
      ctx.fillStyle = `rgba(${shade},${shade},${shade},0.72)`;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine chiselled stone roughness
    for (let i = 0; i < 2800; i++) {
      const v = 138 + rngB() * 75;
      ctx.fillStyle = `rgba(${c8(v)},${c8(v)},${c8(v)},0.28)`;
      ctx.fillRect(rngB() * w, rngB() * h, 1 + rngB() * 2, 1 + rngB() * 2);
    }
  }, 3, 3, false);

  _elephantBasaltMat = new THREE.MeshStandardMaterial({
    color: 0xb6b4ba,
    map,
    bumpMap,
    bumpScale: 0.048,
    roughness: 0.76,
    metalness: 0.06,
    emissive: 0x1d1c20,
    emissiveIntensity: 0.24,
  });
  return _elephantBasaltMat;
}

/**
 * Carved marble relief material for the elephant's Gualdrappa (saddlecloth),
 * depicting the authentic Catania emblem: cylindrical plinth -> relief elephant
 * facing the elephant's head -> standing Athena/Sant'Agata figure, plus Latin
 * border mottos ("CASTIGO REBELLES" / "INVICTAS SUPERBO").
 */
const _gualdrappaMats: Record<string, THREE.MeshStandardMaterial> = {};
function getGualdrappaReliefMat(flipHoriz: boolean): THREE.MeshStandardMaterial {
  const key = flipHoriz ? 'L' : 'R';
  if (_gualdrappaMats[key]) return _gualdrappaMats[key];

  const drawRelief = (ctx: CanvasRenderingContext2D, w: number, h: number, isBump: boolean) => {
    ctx.fillStyle = isBump ? '#828282' : '#ece5d6';
    ctx.fillRect(0, 0, w, h);

    const rng = mulberry32(81911);
    if (!isBump) {
      for (let i = 0; i < 45; i++) {
        const gx = rng() * w;
        const gy = rng() * h;
        const gr = 20 + rng() * 75;
        const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
        grad.addColorStop(0, rng() > 0.45 ? 'rgba(198,184,158,0.22)' : 'rgba(252,248,238,0.25)');
        grad.addColorStop(1, 'rgba(235,228,214,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
      }
    }

    // Outer raised frame border & recessed inscription margins
    ctx.strokeStyle = isBump ? '#d4d4d4' : '#d2c7b2';
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 16, w - 36, h - 32);
    ctx.strokeStyle = isBump ? '#525252' : '#a89a82';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(58, 30, w - 116, h - 60);

    // Vertical carved Latin border mottos
    ctx.save();
    ctx.fillStyle = isBump ? '#424242' : '#857760';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(38, h * 0.48);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('CASTIGO   REBELLES', 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(w - 38, h * 0.48);
    ctx.rotate(Math.PI / 2);
    ctx.fillText('INVICTAS   SUPERBO', 0, 0);
    ctx.restore();
    ctx.restore();

    // Central carved relief emblem (mirrored if needed so the mini-elephant always faces the head!)
    ctx.save();
    if (flipHoriz) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }

    const hi = isBump ? '#e6e6e6' : '#f7f2e6';
    const mid = isBump ? '#b6b6b6' : '#dfd5c2';
    const sh = isBump ? '#505050' : '#9c8e78';

    // 1. Classical molded round column / pedestal at lower half
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(w * 0.5 + 4, h * 0.785, 84, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mid;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.778, 82, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = sh;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Pedestal drum
    ctx.fillStyle = mid;
    ctx.fillRect(w * 0.5 - 52, h * 0.54, 104, h * 0.23);
    ctx.strokeStyle = sh;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(w * 0.5 - 52, h * 0.54, 104, h * 0.23);
    // Pedestal capital & moldings
    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.54, 62, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 2. Miniature relief elephant standing on the pedestal, facing right (+X)
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(w * 0.48 + 4, h * 0.44 + 4, 66, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hi;
    // Legs
    ctx.fillRect(w * 0.38, h * 0.46, 20, 56);
    ctx.fillRect(w * 0.44, h * 0.46, 18, 52);
    ctx.fillRect(w * 0.54, h * 0.46, 20, 56);
    ctx.fillRect(w * 0.60, h * 0.46, 16, 52);
    // Body & head
    ctx.beginPath();
    ctx.ellipse(w * 0.49, h * 0.435, 64, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w * 0.64, h * 0.415, 28, 0, Math.PI * 2);
    ctx.fill();
    // Upward-curling mini trunk
    ctx.strokeStyle = hi;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.69, h * 0.43);
    ctx.quadraticCurveTo(w * 0.77, h * 0.47, w * 0.81, h * 0.41);
    ctx.stroke();
    ctx.strokeStyle = sh;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 3. Standing Athena / Sant'Agata figure surmounting the mini-elephant (with spear & shield)
    // Small cushion / plinth
    ctx.fillStyle = mid;
    ctx.fillRect(w * 0.43, h * 0.34, 64, 18);
    // Draped figure torso & skirt
    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.moveTo(w * 0.46, h * 0.34);
    ctx.lineTo(w * 0.55, h * 0.34);
    ctx.lineTo(w * 0.54, h * 0.19);
    ctx.lineTo(w * 0.47, h * 0.19);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = sh;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Head & helmet crest
    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.arc(w * 0.505, h * 0.155, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Spear / standard held upright
    ctx.strokeStyle = hi;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w * 0.435, h * 0.33);
    ctx.lineTo(w * 0.445, h * 0.11);
    ctx.stroke();
    // Round shield on right arm
    ctx.fillStyle = mid;
    ctx.beginPath();
    ctx.ellipse(w * 0.58, h * 0.245, 17, 23, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = sh;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Bottom circular medallion boss
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.905, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.905, 25, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  const map = makeCanvasTex(512, 768, (ctx, w, h) => drawRelief(ctx, w, h, false), 1, 1, true);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const bumpMap = makeCanvasTex(512, 768, (ctx, w, h) => drawRelief(ctx, w, h, true), 1, 1, false);
  bumpMap.wrapS = bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  _gualdrappaMats[key] = new THREE.MeshStandardMaterial({
    color: 0xf6f1e6,
    map,
    bumpMap,
    bumpScale: 0.045,
    roughness: 0.48,
    metalness: 0.02,
  });
  return _gualdrappaMats[key];
}

/** Carved Latin inscription panel material for Vaccarini's pedestal walls & upper saddle crown. */
let _pedestalInscriptionMat: THREE.MeshStandardMaterial | null = null;
function getPedestalInscriptionMat(): THREE.MeshStandardMaterial {
  if (_pedestalInscriptionMat) return _pedestalInscriptionMat;
  const drawPlaque = (ctx: CanvasRenderingContext2D, w: number, h: number, isBump: boolean) => {
    ctx.fillStyle = isBump ? '#888888' : '#e6decb';
    ctx.fillRect(0, 0, w, h);
    if (!isBump) {
      const rng = mulberry32(29417);
      for (let i = 0; i < 35; i++) {
        const gx = rng() * w;
        const gy = rng() * h;
        const gr = 18 + rng() * 65;
        const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, gr);
        g.addColorStop(0, rng() > 0.5 ? 'rgba(182,166,142,0.22)' : 'rgba(248,243,234,0.20)');
        g.addColorStop(1, 'rgba(230,222,203,0)');
        ctx.fillStyle = g;
        ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
      }
    }
    ctx.strokeStyle = isBump ? '#505050' : '#a89c86';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    const lines = [
      'D · O · M',
      'CATANENSIS · CIVITATIS',
      'OBELISCUM · ANTIQUISSIMUM',
      'ET · ELEPHANTEM · EX · LAVA',
      'IOANNES · BAPTISTA · VACCARINI',
      'ARCHITECTUS · RESTITUIT',
      'A · D · MDCCXXXVI',
    ];
    ctx.fillStyle = isBump ? '#363636' : '#7a6e5b';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((line, idx) => {
      ctx.fillText(line, w * 0.5, 68 + idx * 44);
    });
  };
  const map = makeCanvasTex(512, 384, (ctx, w, h) => drawPlaque(ctx, w, h, false), 1, 1, true);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const bumpMap = makeCanvasTex(512, 384, (ctx, w, h) => drawPlaque(ctx, w, h, true), 1, 1, false);
  bumpMap.wrapS = bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  _pedestalInscriptionMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee2,
    map,
    bumpMap,
    bumpScale: 0.025,
    roughness: 0.56,
    metalness: 0.02,
  });
  return _pedestalInscriptionMat;
}

/** Upper saddle crown cartouche reading "CATANA · TUTRIX · REGNI". */
let _catanaCrownMat: THREE.MeshStandardMaterial | null = null;
function getCatanaCrownMat(): THREE.MeshStandardMaterial {
  if (_catanaCrownMat) return _catanaCrownMat;
  const drawCrown = (ctx: CanvasRenderingContext2D, w: number, h: number, isBump: boolean) => {
    ctx.fillStyle = isBump ? '#868686' : '#eee6d6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = isBump ? '#323232' : '#6d604e';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CATANA  ·  TUTRIX  ·  REGNI', w * 0.5, h * 0.44);
    ctx.strokeStyle = isBump ? '#5a5a5a' : '#b2a48d';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, w - 24, h - 24);
  };
  const map = makeCanvasTex(512, 128, (ctx, w, h) => drawCrown(ctx, w, h, false), 1, 1, true);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const bumpMap = makeCanvasTex(512, 128, (ctx, w, h) => drawCrown(ctx, w, h, true), 1, 1, false);
  bumpMap.wrapS = bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  _catanaCrownMat = new THREE.MeshStandardMaterial({
    color: 0xf6f0e4,
    map,
    bumpMap,
    bumpScale: 0.028,
    roughness: 0.48,
    metalness: 0.02,
  });
  return _catanaCrownMat;
}

/** Sant'Agata gilded metal cartouche reading M·S·S·H·D·E·P·L. */
let _santAgataTabletMat: THREE.MeshStandardMaterial | null = null;
function getSantAgataTabletMat(): THREE.MeshStandardMaterial {
  if (_santAgataTabletMat) return _santAgataTabletMat;
  const map = makeCanvasTex(256, 192, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#c8a34c');
    grad.addColorStop(0.5, '#e2bf66');
    grad.addColorStop(1, '#9b7b32');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#5c4616';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#3d2c0b';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M · S · S · H', w * 0.5, h * 0.36);
    ctx.fillText('D · E · P · L', w * 0.5, h * 0.68);
  }, 1, 1, true);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  _santAgataTabletMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    roughness: 0.32,
    metalness: 0.76,
    emissive: 0x3b2c0a,
    emissiveIntensity: 0.18,
  });
  return _santAgataTabletMat;
}

/** Stacked octagonal Syene (Aswan) rosy granite with bump-mapped Isiac hieroglyphs & stone joints. */
let _syeneObeliskMat: THREE.MeshStandardMaterial | null = null;
function getSyeneObeliskMat(): THREE.MeshStandardMaterial {
  if (_syeneObeliskMat) return _syeneObeliskMat;

  const drawObelisk = (ctx: CanvasRenderingContext2D, w: number, h: number, isBump: boolean) => {
    const rng = mulberry32(31339);
    if (!isBump) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#c8aba0');
      grad.addColorStop(0.45, '#bca095');
      grad.addColorStop(1, '#ad9187');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // Granite quartz/feldspar/mica crystal speckle
      for (let i = 0; i < 9500; i++) {
        const r = rng();
        ctx.fillStyle =
          r < 0.36
            ? 'rgba(62,44,38,0.26)'
            : r < 0.70
              ? 'rgba(234,212,202,0.26)'
              : 'rgba(144,114,104,0.22)';
        ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2.6, 1 + rng() * 2.6);
      }
    } else {
      ctx.fillStyle = '#929292';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 6500; i++) {
        const v = 124 + rng() * 44;
        ctx.fillStyle = `rgba(${c8(v)},${c8(v)},${c8(v)},0.25)`;
        ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
      }
    }

    // Authentic horizontal stacked-drum seams visible on the real Syene granite shaft
    const jointYs = [0.16, 0.33, 0.50, 0.67, 0.84];
    for (const jy of jointYs) {
      const y = jy * h;
      ctx.fillStyle = isBump ? '#2e2e2e' : 'rgba(68,52,46,0.42)';
      ctx.fillRect(0, y - 2, w, 4);
      if (!isBump) {
        ctx.fillStyle = 'rgba(232,216,204,0.22)';
        ctx.fillRect(0, y + 2, w, 3);
      }
    }

    // 8 vertical octagonal columns of deeply carved Egyptian / Isiac hieroglyphs
    const cols = 8;
    const colW = w / cols;
    const ink = isBump ? '#383838' : 'rgba(72,48,40,0.48)';
    const rim = isBump ? '#c6c6c6' : 'rgba(236,214,200,0.22)';

    for (let col = 0; col < cols; col++) {
      const cx = col * colW + colW * 0.5;
      // Facet edge highlight/shadow
      ctx.fillStyle = isBump ? '#646464' : 'rgba(58,40,34,0.16)';
      ctx.fillRect(col * colW, 0, 3, h);

      for (let row = 0; row < 24; row++) {
        const cy = 44 + row * 60;
        const kind = Math.floor(rng() * 8);

        for (let pass = 0; pass < 2; pass++) {
          const ox = pass === 0 ? 1.5 : 0;
          const oy = pass === 0 ? 1.5 : 0;
          ctx.strokeStyle = pass === 0 ? rim : ink;
          ctx.fillStyle = pass === 0 ? rim : ink;
          ctx.lineWidth = pass === 0 ? 3.2 : 2.6;

          if (kind === 0) {
            // Eye of Horus / Solar eye
            ctx.beginPath();
            ctx.ellipse(cx + ox, cy + oy, 18, 8, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(cx + ox, cy + oy, 4.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (kind === 1) {
            // Ankh
            ctx.beginPath();
            ctx.ellipse(cx + ox, cy - 11 + oy, 6.5, 8.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillRect(cx - 2 + ox, cy - 3 + oy, 4, 22);
            ctx.fillRect(cx - 12 + ox, cy + 2 + oy, 24, 3.5);
          } else if (kind === 2) {
            // Scarab / winged sun disk
            ctx.beginPath();
            ctx.arc(cx + ox, cy + oy, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(cx - 22 + ox, cy - 2 + oy);
            ctx.quadraticCurveTo(cx + ox, cy - 12 + oy, cx + 22 + ox, cy - 2 + oy);
            ctx.stroke();
          } else if (kind === 3) {
            // Djed pillar
            ctx.fillRect(cx - 5 + ox, cy - 12 + oy, 10, 26);
            for (let k = -1; k <= 1; k++) {
              ctx.fillRect(cx - 13 + ox, cy - 12 + k * 5 + oy, 26, 2.8);
            }
          } else if (kind === 4) {
            // Nile water waves
            for (const dy of [-6, 6]) {
              ctx.beginPath();
              ctx.moveTo(cx - 18 + ox, cy + dy + oy);
              ctx.lineTo(cx - 9 + ox, cy + dy - 6 + oy);
              ctx.lineTo(cx + ox, cy + dy + oy);
              ctx.lineTo(cx + 9 + ox, cy + dy - 6 + oy);
              ctx.lineTo(cx + 18 + ox, cy + dy + oy);
              ctx.stroke();
            }
          } else if (kind === 5) {
            // Royal cartouche oval (universal Canvas2D path)
            ctx.beginPath();
            ctx.arc(cx + ox, cy - 5 + oy, 11, Math.PI, 0, false);
            ctx.lineTo(cx + 11 + ox, cy + 5 + oy);
            ctx.arc(cx + ox, cy + 5 + oy, 11, 0, Math.PI, false);
            ctx.closePath();
            ctx.stroke();
            ctx.fillRect(cx - 5 + ox, cy - 7 + oy, 10, 3.5);
            ctx.fillRect(cx - 5 + ox, cy + 2 + oy, 10, 3.5);
          } else if (kind === 6) {
            // Stylized Ibis / Horus bird glyph
            ctx.beginPath();
            ctx.ellipse(cx - 2 + ox, cy + 4 + oy, 11, 6, -0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(cx + 9 + ox, cy - 7 + oy, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(cx + 13 + ox, cy - 7 + oy);
            ctx.lineTo(cx + 21 + ox, cy - 2 + oy);
            ctx.stroke();
          } else {
            // Reed & feathered standard
            ctx.fillRect(cx - 10 + ox, cy - 14 + oy, 4, 28);
            ctx.fillRect(cx + 6 + ox, cy - 14 + oy, 4, 28);
            ctx.fillRect(cx - 12 + ox, cy + 12 + oy, 24, 3.5);
          }
        }
      }
    }
  };

  const map = makeCanvasTex(1024, 1536, (ctx, w, h) => drawObelisk(ctx, w, h, false), 1, 1, true);
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const bumpMap = makeCanvasTex(1024, 1536, (ctx, w, h) => drawObelisk(ctx, w, h, true), 1, 1, false);
  bumpMap.wrapS = bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  _syeneObeliskMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    bumpMap,
    bumpScale: 0.032,
    roughness: 0.56,
    metalness: 0.04,
  });
  return _syeneObeliskMat;
}

/** Rippled turquoise fountain water texture with concentric caustic rings. */
let _fountainWaterMat: THREE.MeshStandardMaterial | null = null;
function getFountainWaterMat(): THREE.MeshStandardMaterial {
  if (_fountainWaterMat) return _fountainWaterMat;
  const rng = mulberry32(44819);
  const bumpMap = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5;
    const cy = h * 0.5;
    for (let r = 18; r < w * 0.49; r += 13) {
      ctx.strokeStyle = 'rgba(176,176,176,0.34)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Splash ripples around the 6 impact points (2 main shells + 4 corners)
    const impactPts: [number, number][] = [
      [cx, cy - h * 0.36],
      [cx, cy + h * 0.36],
      [cx - w * 0.28, cy - h * 0.28],
      [cx + w * 0.28, cy - h * 0.28],
      [cx - w * 0.28, cy + h * 0.28],
      [cx + w * 0.28, cy + h * 0.28],
    ];
    for (const [ix, iy] of impactPts) {
      for (let rr = 6; rr < 52; rr += 8) {
        ctx.strokeStyle = `rgba(210,210,210,${0.48 - rr / 120})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(ix, iy, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 650; i++) {
      const v = 110 + rng() * 44;
      ctx.fillStyle = `rgba(${c8(v)},${c8(v)},${c8(v)},0.20)`;
      ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 10, 1.5);
    }
  }, 1, 1, false);
  bumpMap.wrapS = bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  _fountainWaterMat = new THREE.MeshStandardMaterial({
    color: 0x4fb4c8,
    bumpMap,
    bumpScale: 0.028,
    roughness: 0.10,
    metalness: 0.16,
    transparent: true,
    opacity: 0.86,
    emissive: 0x123e4c,
    emissiveIntensity: 0.30,
  });
  return _fountainWaterMat;
}

/* ── Sculpted Volcanic Basalt Elephant ("u Liotru") ─────────────────────── */

/**
 * Highly detailed volcanic basalt "u Liotru" elephant faithfully modeled from
 * Piazza del Duomo:
 *  - Porous vesicular Etna basalt with realistic Roman-carved proportions
 *  - Inlaid white-marble eyes inside carved basalt eyelids
 *  - Spiral-conch sculpted ears laid flush against the neck
 *  - Prominent open lower jaw & curved basalt tusk sheaths
 *  - Gracefully sweeping upward-curling wrinkled trunk with flared trumpet tip
 *  - Ivory-white marble tusks
 *  - High-relief carved marble Gualdrappa (tri-lobed hem, mini-elephant on
 *    pedestal + Athena/Sant'Agata relief, Latin borders) & scrolled
 *    "CATANA TUTRIX REGNI" upper saddle cartouche
 */
function makeSculptedLiotruElephant(): THREE.Group {
  const g = new THREE.Group();
  const basalt = getElephantBasaltMat();
  const basaltRecess = new THREE.MeshStandardMaterial({
    color: 0x3b3a3f,
    bumpMap: basalt.bumpMap,
    bumpScale: 0.04,
    roughness: 0.82,
    metalness: 0.05,
  });
  const marble = getCarvedMarbleLightMat();
  const marbleTrim = getWeatheredMarbleMat();
  const eyeMarble = new THREE.MeshStandardMaterial({
    color: 0xf0ebe0,
    roughness: 0.32,
    metalness: 0.02,
    emissive: 0x242018,
    emissiveIntensity: 0.12,
  });
  const tuskMarble = new THREE.MeshStandardMaterial({
    color: 0xf4efe2,
    map: marbleTrim.map,
    roughness: 0.36,
    metalness: 0.02,
  });

  // 1. Sturdy antique Roman carved torso with flat-domed back, brisket & cleft hindquarters
  const torso = makeMesh(new THREE.SphereGeometry(0.98, 28, 22), basalt, -0.06, 1.84, 0);
  torso.scale.set(1.36, 1.00, 0.88);
  g.add(torso);

  // Subtle dorsal spine ridge blending shoulder to rump
  const spine = makeMesh(new THREE.CylinderGeometry(0.68, 0.72, 1.68, 18), basalt, -0.08, 2.12, 0);
  spine.rotation.z = Math.PI / 2;
  spine.scale.set(0.84, 1.0, 1.05);
  g.add(spine);

  // Sculpted paired haunches / rump with subtle central vertical cleft (visible from rear!)
  for (const sz of [-1, 1]) {
    const haunch = makeMesh(new THREE.SphereGeometry(0.76, 18, 14), basalt, -0.96, 1.80, sz * 0.24);
    haunch.scale.set(0.94, 1.02, 0.78);
    g.add(haunch);
  }

  // Broad shoulders & deep chest brisket
  const shoulder = makeMesh(new THREE.SphereGeometry(0.88, 22, 16), basalt, 0.78, 1.92, 0);
  shoulder.scale.set(0.88, 0.98, 0.86);
  g.add(shoulder);

  const brisket = makeMesh(new THREE.SphereGeometry(0.64, 16, 12), basalt, 0.96, 1.38, 0);
  brisket.scale.set(0.96, 0.74, 0.88);
  g.add(brisket);

  // Thick carved neck uniting shoulders and skull seamlessly
  const neck = makeMesh(new THREE.CylinderGeometry(0.64, 0.76, 0.86, 18), basalt, 1.18, 2.02, 0);
  neck.rotation.z = -Math.PI / 2.2;
  neck.scale.set(1.0, 1.0, 0.88);
  g.add(neck);

  // 2. Four stout Roman-carved columnar legs with swollen sculpted stone ankle cuffs & toes
  const legProfile = [
    new THREE.Vector2(0.0, 0.00),
    new THREE.Vector2(0.39, 0.00), // wide flat carved foot resting solidly on plinth
    new THREE.Vector2(0.41, 0.09), // swollen rounded elephant foot cuff
    new THREE.Vector2(0.38, 0.20),
    new THREE.Vector2(0.32, 0.30), // ankle crease
    new THREE.Vector2(0.33, 0.76),
    new THREE.Vector2(0.36, 1.08), // slight knee bulge
    new THREE.Vector2(0.39, 1.36),
    new THREE.Vector2(0.36, 1.54),
    new THREE.Vector2(0.0, 1.54),
  ];
  const legGeo = new THREE.LatheGeometry(legProfile, 20);
  const legCoords: [number, number, number][] = [
    [0.74, 0.43, 1.02],
    [0.74, -0.43, 1.02],
    [-0.84, 0.42, 0.98],
    [-0.84, -0.42, 0.98],
  ];
  for (const [lx, lz, sc] of legCoords) {
    const leg = makeMesh(legGeo, basalt, lx, 0, lz);
    leg.scale.set(sc, 1.0, sc);
    g.add(leg);
    // Subtle carved stone toenails along the front rim of each foot
    for (const ang of [-0.45, -0.15, 0.15, 0.45]) {
      const tx = lx + Math.cos(ang) * 0.36 * sc;
      const tz = lz + Math.sin(ang) * 0.36 * sc;
      const toe = makeMesh(new THREE.SphereGeometry(0.072, 8, 6), basalt, tx, 0.07, tz);
      toe.scale.set(0.85, 0.78, 0.85);
      g.add(toe);
    }
  }

  // 3. Sculpted Roman Elephant Head (domed forehead, carved sockets, inlaid white-marble eyes, open jaw)
  const head = makeMesh(new THREE.SphereGeometry(0.73, 24, 20), basalt, 1.54, 2.02, 0);
  head.scale.set(0.98, 1.04, 0.84);
  g.add(head);

  const cranium = makeMesh(new THREE.SphereGeometry(0.54, 18, 14), basalt, 1.62, 2.40, 0);
  cranium.scale.set(1.02, 0.72, 0.96);
  g.add(cranium);

  // Sculpted nasal bridge sloping smoothly into the trunk
  const noseBridge = makeMesh(new THREE.SphereGeometry(0.46, 16, 12), basalt, 1.96, 2.08, 0);
  noseBridge.scale.set(0.92, 0.86, 0.76);
  g.add(noseBridge);

  // Prominent sculpted open lower jaw / chin flap underneath the tusks (exact silhouette from photos!)
  const jawCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.52, 1.44, 0),
    new THREE.Vector3(1.86, 1.30, 0),
    new THREE.Vector3(2.12, 1.18, 0),
    new THREE.Vector3(2.24, 1.24, 0),
  ]);
  const jawGeo = makeTaperedTubeGeometry(
    jawCurve,
    14,
    12,
    (t, phi) => {
      const base = 0.25 * (1 - 0.56 * t);
      return base * (1 + 0.16 * Math.cos(2 * phi));
    },
    true
  );
  g.add(makeMesh(jawGeo, basalt, 0, 0, 0));

  // Dark recessed mouth cavity between upper trunk base and lower jaw
  const mouthCavity = makeMesh(new THREE.SphereGeometry(0.24, 12, 10), basaltRecess, 1.94, 1.48, 0);
  mouthCavity.scale.set(1.15, 0.85, 0.85);
  g.add(mouthCavity);

  // Sculpted maxillary tusk-sheath lips curving around each tusk socket
  for (const sz of [-1, 1]) {
    const sheath = makeMesh(new THREE.TorusGeometry(0.16, 0.075, 10, 16, Math.PI * 1.45), basalt, 1.88, 1.72, sz * 0.34);
    sheath.rotation.y = sz * 0.42;
    sheath.rotation.z = -0.35;
    g.add(sheath);
  }

  // Authentic inlaid white-marble eyes inside carved basalt brow ridge & eyelids!
  for (const sz of [-1, 1]) {
    const browRidge = makeMesh(new THREE.SphereGeometry(0.135, 12, 10), basalt, 1.94, 2.34, sz * 0.45);
    browRidge.scale.set(1.18, 0.46, 0.70);
    browRidge.rotation.y = -sz * 0.35;
    g.add(browRidge);

    const lowerLid = makeMesh(new THREE.SphereGeometry(0.115, 10, 8), basalt, 1.95, 2.18, sz * 0.45);
    lowerLid.scale.set(1.12, 0.38, 0.66);
    lowerLid.rotation.y = -sz * 0.35;
    g.add(lowerLid);

    // Recessed dark socket rim
    const socket = makeMesh(new THREE.SphereGeometry(0.088, 10, 8), basaltRecess, 1.96, 2.26, sz * 0.46);
    socket.scale.set(1.05, 0.78, 0.62);
    g.add(socket);

    // Authentic white-marble inlaid almond eye (signature detail of u Liotru!)
    const whiteEye = makeMesh(new THREE.SphereGeometry(0.068, 12, 10), eyeMarble, 1.99, 2.26, sz * 0.48, false, true);
    whiteEye.scale.set(1.02, 0.82, 0.56);
    whiteEye.rotation.y = -sz * 0.32;
    g.add(whiteEye);
  }

  // 4. Distinctive Rounded Kidney-Shaped Ears with Carved Spiral Inner-Ear Conch Ridge
  const earShape = new THREE.Shape();
  earShape.moveTo(0.02, 0.50);
  earShape.bezierCurveTo(0.36, 0.52, 0.52, 0.24, 0.46, -0.14);
  earShape.bezierCurveTo(0.40, -0.44, 0.14, -0.54, -0.12, -0.44);
  earShape.bezierCurveTo(-0.34, -0.34, -0.38, 0.04, -0.26, 0.34);
  earShape.bezierCurveTo(-0.18, 0.48, -0.06, 0.50, 0.02, 0.50);
  const earGeo = new THREE.ExtrudeGeometry(earShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  earGeo.center();

  // Carved inner spiral ridge mimicking the authentic spiral conch fold visible in close-up photos
  const spiralPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    const ang = -0.6 + u * Math.PI * 1.95;
    const rad = 0.30 * (1 - u * 0.68);
    spiralPts.push(new THREE.Vector3(Math.cos(ang) * rad + 0.03, Math.sin(ang) * rad + 0.02, 0.085));
  }
  const earSpiralGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiralPts), 20, 0.042, 8, false);

  for (const sz of [-1, 1]) {
    const earGrp = new THREE.Group();
    earGrp.position.set(1.16, 2.06, sz * 0.64);
    earGrp.rotation.y = sz * 0.24;
    earGrp.rotation.z = -0.08;
    earGrp.rotation.x = sz * 0.09;

    earGrp.add(makeMesh(earGeo, basalt, 0, 0, 0));

    // Recessed auditory hollow + raised carved spiral ridge on the outward face
    const earHollow = makeMesh(new THREE.SphereGeometry(0.16, 12, 10), basaltRecess, 0.05, 0.02, sz * 0.06);
    earHollow.scale.set(0.95, 1.05, 0.45);
    earGrp.add(earHollow);

    const spiral = makeMesh(earSpiralGeo, basalt, 0, 0, 0);
    if (sz < 0) spiral.scale.z = -1;
    earGrp.add(spiral);

    g.add(earGrp);
  }

  // 5. Iconic Gracefully Sweeping Upward-Curling Trunk with Horizontal Wrinkles & Flared Trumpet Tip
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.94, 1.92, 0),
    new THREE.Vector3(2.36, 1.56, 0),
    new THREE.Vector3(2.86, 1.38, 0),
    new THREE.Vector3(3.38, 1.42, 0),
    new THREE.Vector3(3.76, 1.72, 0),
    new THREE.Vector3(3.90, 2.06, 0),
  ]);
  const trunkGeo = makeTaperedTubeGeometry(
    trunkCurve,
    40,
    18,
    (t, phi) => {
      const baseTaper = 0.34 * (1 - 0.56 * Math.pow(t, 0.85));
      // Authentic carved basalt ring-wrinkles along the trunk length
      const wrinkles = 0.018 * Math.sin(t * Math.PI * 24) * (1 - t * 0.35) * (t > 0.12 && t < 0.90 ? 1 : 0);
      // Distinct flared cup/trumpet rim at the very tip (clearly seen in all photos!)
      const flare = t > 0.86 ? 0.115 * Math.pow((t - 0.86) / 0.14, 1.65) : 0;
      const oval = 1 + 0.06 * Math.cos(2 * phi);
      return (baseTaper + wrinkles + flare) * oval;
    },
    true,
    0.09
  );
  g.add(makeMesh(trunkGeo, basalt, 0, 0, 0));

  // Twin recessed dark nostril cavities inside the flared trumpet tip
  for (const sz of [-1, 1]) {
    const nostril = makeMesh(new THREE.SphereGeometry(0.044, 8, 6), basaltRecess, 3.88, 2.04, sz * 0.055, false, false);
    nostril.scale.set(0.9, 1.2, 0.8);
    g.add(nostril);
  }

  // 6. Slender Curved Ivory-White Marble Tusks flanking the trunk
  for (const sz of [-1, 1]) {
    const tuskCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.94, 1.72, sz * 0.28),
      new THREE.Vector3(2.42, 1.70, sz * 0.37),
      new THREE.Vector3(2.88, 1.82, sz * 0.40),
      new THREE.Vector3(3.26, 2.06, sz * 0.36),
    ]);
    const tuskGeo = makeTaperedTubeGeometry(
      tuskCurve,
      20,
      12,
      (t) => 0.092 * (1 - 0.84 * Math.pow(t, 0.95)),
      true
    );
    g.add(makeMesh(tuskGeo, tuskMarble, 0, 0, 0));
  }

  // 7. Short Sculpted Basalt Tail tucked right into the rear cleft (matching Photo 5)
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.66, 1.86, 0),
    new THREE.Vector3(-1.78, 1.48, 0),
    new THREE.Vector3(-1.74, 1.04, 0),
    new THREE.Vector3(-1.68, 0.82, 0),
  ]);
  const tailGeo = makeTaperedTubeGeometry(tailCurve, 14, 10, (t) => 0.082 * (1 - 0.48 * t), true);
  g.add(makeMesh(tailGeo, basalt, 0, 0, 0));

  // 8. Carved White-Marble Gualdrappa (Saddlecloth) — Coaxially aligned at x = -0.104 (obX = -0.31)
  const gX = -0.104;
  // Curved marble top saddle draping cleanly across the elephant's spine
  const saddleTop = makeMesh(
    new THREE.CylinderGeometry(0.98, 0.98, 1.30, 28, 1, false, -Math.PI * 0.46, Math.PI * 0.92),
    marble,
    gX,
    1.85,
    0
  );
  saddleTop.rotation.z = Math.PI / 2;
  saddleTop.scale.set(1.0, 1.0, 0.94);
  g.add(saddleTop);

  // Authentic tri-lobed scalloped Baroque saddlecloth slab shape (exact silhouette from Photos 1, 3, 4, 5!)
  const gualdrappaShape = new THREE.Shape();
  gualdrappaShape.moveTo(-0.63, 0.84);
  gualdrappaShape.lineTo(0.63, 0.84);
  gualdrappaShape.lineTo(0.63, -0.58);
  // Right cusp -> central circular medallion drop -> left cusp
  gualdrappaShape.quadraticCurveTo(0.46, -0.60, 0.34, -0.74);
  gualdrappaShape.quadraticCurveTo(0.24, -0.70, 0.19, -0.78);
  gualdrappaShape.absarc(0, -0.80, 0.20, 0.12, Math.PI - 0.12, true);
  gualdrappaShape.quadraticCurveTo(-0.24, -0.70, -0.34, -0.74);
  gualdrappaShape.quadraticCurveTo(-0.46, -0.60, -0.63, -0.58);
  gualdrappaShape.closePath();

  const gualdrappaGeo = new THREE.ExtrudeGeometry(gualdrappaShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.024,
    bevelSegments: 3,
  });
  gualdrappaGeo.center();

  for (const sz of [-1, 1]) {
    const flankGrp = new THREE.Group();
    flankGrp.position.set(gX, 1.76, sz * 0.89);
    flankGrp.rotation.x = -sz * 0.04;

    // Main sculpted tri-lobed marble drapery slab
    flankGrp.add(makeMesh(gualdrappaGeo, marble, 0, 0, 0));

    // High-resolution bump-mapped carved relief face (mini-elephant + pedestal + Athena/Sant'Agata + Latin borders)
    const reliefMat = getGualdrappaReliefMat(sz < 0);
    const facePlane = makeMesh(new THREE.PlaneGeometry(1.18, 1.36), reliefMat, 0, 0.22, sz * 0.068, false, true);
    if (sz < 0) facePlane.rotation.y = Math.PI;
    flankGrp.add(facePlane);

    // Subtle 3D sculpted low-relief meshes over the panel so raking sunlight casts authentic micro-shadows!
    const reliefGrp = new THREE.Group();
    reliefGrp.position.set(0, 0.16, sz * 0.072);
    if (sz < 0) reliefGrp.scale.z = -1;

    // Molded miniature cylindrical pedestal
    const miniPed = makeMesh(new THREE.CylinderGeometry(0.15, 0.17, 0.36, 12), marbleTrim, 0, -0.22, 0.015, false, true);
    miniPed.scale.set(1.0, 1.0, 0.28);
    reliefGrp.add(miniPed);
    const miniBase = makeMesh(new THREE.CylinderGeometry(0.22, 0.24, 0.07, 14), marble, 0, -0.40, 0.02, false, true);
    miniBase.scale.set(1.0, 1.0, 0.32);
    reliefGrp.add(miniBase);
    const miniCap = makeMesh(new THREE.CylinderGeometry(0.19, 0.16, 0.06, 14), marble, 0, -0.03, 0.02, false, true);
    miniCap.scale.set(1.0, 1.0, 0.32);
    reliefGrp.add(miniCap);

    // Sculpted 3D relief mini-elephant facing +X (same direction as u Liotru!)
    const miniBody = makeMesh(new THREE.SphereGeometry(0.15, 12, 10), marble, -0.02, 0.15, 0.032, false, true);
    miniBody.scale.set(1.38, 0.88, 0.36);
    reliefGrp.add(miniBody);
    const miniHead = makeMesh(new THREE.SphereGeometry(0.085, 10, 8), marble, 0.16, 0.18, 0.032, false, true);
    miniHead.scale.set(0.95, 1.0, 0.42);
    reliefGrp.add(miniHead);
    // Mini standing figure (Athena / Sant'Agata) above mini-elephant
    const miniStatue = makeMesh(new THREE.CylinderGeometry(0.045, 0.065, 0.28, 10), marble, 0.0, 0.45, 0.032, false, true);
    miniStatue.scale.set(1.0, 1.0, 0.46);
    reliefGrp.add(miniStatue);
    const miniStatueHead = makeMesh(new THREE.SphereGeometry(0.042, 8, 8), marble, 0.0, 0.62, 0.034, false, true);
    miniStatueHead.scale.set(0.9, 1.0, 0.55);
    reliefGrp.add(miniStatueHead);

    // Bottom circular cabochon medallion inside the central scalloped drop
    const dropBoss = makeMesh(new THREE.TorusGeometry(0.105, 0.022, 8, 16), marble, 0, -0.88, 0.012, false, true);
    reliefGrp.add(dropBoss);

    flankGrp.add(reliefGrp);
    g.add(flankGrp);
  }

  // 9. Upper Baroque Scrolled Saddle-Cartouche ("CATANA TUTRIX REGNI") crowning the saddlecloth
  const crownShape = new THREE.Shape();
  crownShape.moveTo(-0.62, 0.00);
  crownShape.lineTo(0.62, 0.00);
  crownShape.lineTo(0.66, 0.38);
  // Wavy scrolled Baroque parapet top (corner peaks + raised central crest, matching Photos 1, 3, 4)
  crownShape.quadraticCurveTo(0.52, 0.44, 0.40, 0.34);
  crownShape.quadraticCurveTo(0.24, 0.28, 0.14, 0.40);
  crownShape.quadraticCurveTo(0.0, 0.50, -0.14, 0.40);
  crownShape.quadraticCurveTo(-0.24, 0.28, -0.40, 0.34);
  crownShape.quadraticCurveTo(-0.52, 0.44, -0.66, 0.38);
  crownShape.closePath();

  const crownSlabGeo = new THREE.ExtrudeGeometry(crownShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  crownSlabGeo.center();

  // Solid marble saddle block supporting the obelisk collar
  g.add(makeMesh(new THREE.BoxGeometry(1.18, 0.34, 1.18), marble, gX, 2.74, 0));

  const crownTextMat = getCatanaCrownMat();
  for (const sz of [-1, 1]) {
    const crownSlab = makeMesh(crownSlabGeo, marble, gX, 2.86, sz * 0.62);
    g.add(crownSlab);
    const crownRibbon = makeMesh(new THREE.PlaneGeometry(1.16, 0.26), crownTextMat, gX, 2.84, sz * 0.684, false, true);
    if (sz < 0) crownRibbon.rotation.y = Math.PI;
    g.add(crownRibbon);
  }
  for (const sx of [-1, 1]) {
    const sideCrown = makeMesh(crownSlabGeo, marble, gX + sx * 0.62, 2.86, 0);
    sideCrown.rotation.y = Math.PI / 2;
    g.add(sideCrown);
  }

  return g;
}

/* ── Sculpted Baroque Marble Statuary for Vaccarini's Pedestal ──────────── */

/**
 * Reclining classical River God relief sculpture (Simeto on +Z, Amenano on -Z)
 * reclining inside Vaccarini's arched pediment niche and pouring water from a
 * tilted marble amphora into the fluted scallop shell directly below.
 */
function makeRiverGodSculpture(
  marbleLight: THREE.Material,
  marbleShadow: THREE.Material,
  waterJetMat: THREE.Material,
  variant: 0 | 1
): THREE.Group {
  const g = new THREE.Group();
  const dir = variant === 0 ? 1 : -1; // subtle compositional mirror between Simeto & Amenano

  // Sculpted rocky river-bank cushion base
  const rock = makeMesh(new THREE.SphereGeometry(0.46, 14, 10), marbleShadow, 0, 0.08, 0.04);
  rock.scale.set(1.55, 0.32, 0.65);
  g.add(rock);

  // Draped reclining hips & bent classical legs
  const hips = makeMesh(new THREE.SphereGeometry(0.18, 12, 10), marbleLight, dir * 0.14, 0.24, 0.08);
  hips.scale.set(1.25, 0.92, 0.88);
  g.add(hips);

  const thigh = makeMesh(new THREE.CapsuleGeometry(0.082, 0.22, 6, 10), marbleLight, dir * 0.32, 0.26, 0.12);
  thigh.rotation.z = dir * 1.15;
  thigh.rotation.x = 0.24;
  g.add(thigh);

  const shin = makeMesh(new THREE.CapsuleGeometry(0.068, 0.22, 6, 10), marbleLight, dir * 0.44, 0.15, 0.14);
  shin.rotation.z = dir * 1.48;
  g.add(shin);

  // Sculpted Baroque drapery folds across waist & lap
  const drape = makeMesh(new THREE.TorusGeometry(0.15, 0.048, 8, 14, Math.PI * 1.2), marbleShadow, dir * 0.18, 0.25, 0.12);
  drape.rotation.z = -dir * 0.4;
  g.add(drape);

  // Propped classical muscular torso leaning gracefully toward the amphora
  const torso = makeMesh(new THREE.CapsuleGeometry(0.135, 0.22, 8, 12), marbleLight, -dir * 0.04, 0.42, 0.09);
  torso.rotation.z = dir * 0.32;
  g.add(torso);

  // Bearded classical river-god head & wavy crown of hair
  const head = makeMesh(new THREE.SphereGeometry(0.105, 12, 10), marbleLight, -dir * 0.10, 0.65, 0.11);
  head.scale.set(0.92, 1.06, 0.94);
  g.add(head);
  const beard = makeMesh(new THREE.SphereGeometry(0.065, 8, 6), marbleShadow, -dir * 0.10, 0.57, 0.17);
  beard.scale.set(0.95, 1.15, 0.72);
  g.add(beard);

  // Arms embracing the tilted marble amphora
  const armOuter = makeMesh(new THREE.CapsuleGeometry(0.052, 0.22, 6, 8), marbleLight, -dir * 0.20, 0.42, 0.14);
  armOuter.rotation.z = -dir * 0.45;
  armOuter.rotation.x = 0.35;
  g.add(armOuter);

  const armInner = makeMesh(new THREE.CapsuleGeometry(0.050, 0.20, 6, 8), marbleLight, dir * 0.08, 0.42, 0.17);
  armInner.rotation.z = dir * 0.65;
  armInner.rotation.x = 0.40;
  g.add(armInner);

  // Tilted classical marble water-urn / amphora pouring directly over the fluted shell
  const urnProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.08, 0.02),
    new THREE.Vector2(0.15, 0.14),
    new THREE.Vector2(0.13, 0.26),
    new THREE.Vector2(0.07, 0.34),
    new THREE.Vector2(0.10, 0.40),
    new THREE.Vector2(0.075, 0.40),
    new THREE.Vector2(0.05, 0.33),
  ];
  const urn = makeMesh(new THREE.LatheGeometry(urnProfile, 14), marbleLight, -dir * 0.24, 0.32, 0.16);
  urn.rotation.x = 1.24;
  urn.rotation.z = dir * 0.42;
  g.add(urn);

  // Companion sculptural attribute (reclining Sicilian lion on variant 0, cornucopia & oar on variant 1)
  if (variant === 0) {
    const lionBody = makeMesh(new THREE.SphereGeometry(0.14, 10, 8), marbleShadow, -dir * 0.44, 0.26, 0.09);
    lionBody.scale.set(1.15, 0.85, 0.85);
    g.add(lionBody);
    const lionMane = makeMesh(new THREE.SphereGeometry(0.11, 10, 8), marbleLight, -dir * 0.36, 0.34, 0.16);
    g.add(lionMane);
    // River paddle/oar tucked behind shoulder (visible in Photo 5!)
    const oar = makeMesh(new THREE.CylinderGeometry(0.022, 0.026, 0.72, 8), marbleShadow, dir * 0.28, 0.46, 0.04);
    oar.rotation.z = -dir * 0.26;
    g.add(oar);
  } else {
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dir * 0.22, 0.24, 0.14),
      new THREE.Vector3(dir * 0.36, 0.38, 0.12),
      new THREE.Vector3(dir * 0.42, 0.56, 0.08),
    ]);
    const hornGeo = makeTaperedTubeGeometry(hornCurve, 12, 8, (t) => 0.03 + 0.085 * t, true);
    g.add(makeMesh(hornGeo, marbleShadow, 0, 0, 0));
  }

  // Glistening stream pouring out of the tilted amphora mouth into the fluted shell basin
  const urnStreamCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-dir * 0.12, 0.32, 0.44),
    new THREE.Vector3(-dir * 0.06, 0.18, 0.52),
    new THREE.Vector3(-dir * 0.02, -0.06, 0.56),
  ]);
  g.add(makeMesh(new THREE.TubeGeometry(urnStreamCurve, 10, 0.024, 7, false), waterJetMat, 0, 0, 0, false, false));

  return g;
}

/**
 * Standing Baroque marble Putto / Cherub statue perched on a molded corner
 * console with a grotesque lion-mask water spout below (exact detail of Photos 2 & 5).
 */
function makeBaroqueCornerPuttoConsole(
  marbleLight: THREE.Material,
  marbleShadow: THREE.Material,
  waterMat: THREE.Material,
  jetMat: THREE.Material,
  foamMat: THREE.Material,
  basinWaterLocalY: number,
  poseSeed: number
): THREE.Group {
  const g = new THREE.Group();
  const s = poseSeed % 2 === 0 ? 1 : -1;

  // 1. Projecting lower octagonal corner mini-basin catching water from the mask spout
  const miniCupProfile = [
    new THREE.Vector2(0.02, 0.00),
    new THREE.Vector2(0.20, 0.06),
    new THREE.Vector2(0.38, 0.16),
    new THREE.Vector2(0.45, 0.24),
    new THREE.Vector2(0.39, 0.25),
    new THREE.Vector2(0.26, 0.16),
    new THREE.Vector2(0.02, 0.14),
  ];
  const miniCup = makeMesh(new THREE.LatheGeometry(miniCupProfile, 12, -Math.PI / 2, Math.PI), marbleLight, 0, -0.26, 0.04);
  g.add(miniCup);

  const miniWaterGeo = new THREE.CircleGeometry(0.37, 12, 0, Math.PI);
  miniWaterGeo.rotateX(-Math.PI / 2);
  const miniWater = makeMesh(miniWaterGeo, waterMat, 0, -0.04, 0.05, false, false);
  miniWater.rotation.y = Math.PI;
  g.add(miniWater);

  // 2. Sculpted Baroque taper-bracket console & grotesque lion-mask spout (y = 0.08 .. 0.64)
  const bracketProfile = [
    new THREE.Vector2(0.0, 0.00),
    new THREE.Vector2(0.10, 0.04),
    new THREE.Vector2(0.16, 0.24),
    new THREE.Vector2(0.24, 0.44),
    new THREE.Vector2(0.28, 0.52),
    new THREE.Vector2(0.24, 0.56),
    new THREE.Vector2(0.0, 0.56),
  ];
  const bracket = makeMesh(new THREE.LatheGeometry(bracketProfile, 10, -Math.PI / 2, Math.PI), marbleShadow, 0, 0.08, 0.02);
  g.add(bracket);

  // Sculpted grotesque lion/mascherone face spout
  const maskHead = makeMesh(new THREE.SphereGeometry(0.115, 10, 8), marbleLight, 0, 0.36, 0.20);
  maskHead.scale.set(0.95, 1.08, 0.72);
  g.add(maskHead);
  const spoutPipe = makeMesh(new THREE.CylinderGeometry(0.022, 0.028, 0.10, 8), marbleShadow, 0, 0.32, 0.27);
  spoutPipe.rotation.x = Math.PI / 2.2;
  g.add(spoutPipe);

  // Parabolic water jet from mask spout -> mini-basin -> cascading overflow into main pool
  const spoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.31, 0.31),
    new THREE.Vector3(0, 0.22, 0.40),
    new THREE.Vector3(0, -0.04, 0.34),
  ]);
  g.add(makeMesh(new THREE.TubeGeometry(spoutCurve, 10, 0.017, 6, false), jetMat, 0, 0, 0, false, false));

  const overflowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.04, 0.44),
    new THREE.Vector3(0, -0.22, 0.58),
    new THREE.Vector3(0, basinWaterLocalY, 0.66),
  ]);
  g.add(makeMesh(new THREE.TubeGeometry(overflowCurve, 10, 0.020, 6, false), jetMat, 0, 0, 0, false, false));

  const cornerFoam = makeMesh(new THREE.RingGeometry(0.05, 0.18, 12), foamMat, 0, basinWaterLocalY + 0.02, 0.66, false, false);
  cornerFoam.rotation.x = -Math.PI / 2;
  g.add(cornerFoam);

  // 3. Standing White-Marble Baroque Putto / Cherub Statue (y = 0.64 .. 1.54)
  const putto = new THREE.Group();
  putto.position.set(0, 0.64, 0.13);

  // Small molded statuette base plinth
  putto.add(makeMesh(new THREE.CylinderGeometry(0.16, 0.18, 0.06, 12), marbleLight, 0, 0.03, 0));

  // Contrapposto sculpted legs
  const legL = makeMesh(new THREE.CapsuleGeometry(0.052, 0.24, 6, 8), marbleLight, -0.055 * s, 0.22, 0.01);
  legL.rotation.z = 0.08 * s;
  putto.add(legL);

  const legR = makeMesh(new THREE.CapsuleGeometry(0.050, 0.24, 6, 8), marbleLight, 0.065 * s, 0.21, 0.04);
  legR.rotation.z = -0.14 * s;
  legR.rotation.x = -0.18;
  putto.add(legR);

  // Chubby Baroque infant torso & draped marble loin-sash
  const hips = makeMesh(new THREE.SphereGeometry(0.115, 12, 10), marbleLight, 0, 0.39, 0.01);
  hips.scale.set(1.06, 0.92, 0.92);
  putto.add(hips);

  const sash = makeMesh(new THREE.TorusGeometry(0.11, 0.032, 6, 12), marbleShadow, 0, 0.41, 0.02);
  sash.rotation.x = Math.PI / 2 + 0.22;
  sash.rotation.y = 0.18 * s;
  putto.add(sash);

  const chest = makeMesh(new THREE.SphereGeometry(0.112, 12, 10), marbleLight, -0.01 * s, 0.55, 0.02);
  chest.scale.set(1.05, 1.12, 0.90);
  putto.add(chest);

  // Gently curved arms cradling an upright small marble urn / dolphin / garland
  const armL = makeMesh(new THREE.CapsuleGeometry(0.038, 0.18, 5, 8), marbleLight, -0.11 * s, 0.56, 0.07);
  armL.rotation.z = -0.45 * s;
  armL.rotation.x = 0.48;
  putto.add(armL);

  const armR = makeMesh(new THREE.CapsuleGeometry(0.038, 0.18, 5, 8), marbleLight, 0.11 * s, 0.54, 0.08);
  armR.rotation.z = 0.52 * s;
  armR.rotation.x = 0.55;
  putto.add(armR);

  const attributeUrn = makeMesh(new THREE.SphereGeometry(0.082, 10, 8), marbleShadow, 0.03 * s, 0.54, 0.14);
  attributeUrn.scale.set(0.82, 1.32, 0.82);
  putto.add(attributeUrn);

  // Tilted classical cherub head with curly Baroque hair crown
  const head = makeMesh(new THREE.SphereGeometry(0.095, 12, 10), marbleLight, 0.01 * s, 0.74, 0.03);
  head.scale.set(0.95, 1.04, 0.95);
  putto.add(head);

  for (let c = 0; c < 5; c++) {
    const ca = -1.1 + (c / 4) * 2.2;
    const curl = makeMesh(
      new THREE.SphereGeometry(0.036, 7, 6),
      marbleShadow,
      0.01 * s + Math.sin(ca) * 0.075,
      0.79 + Math.cos(ca) * 0.025,
      0.02 - Math.cos(ca) * 0.045,
      false,
      true
    );
    putto.add(curl);
  }

  g.add(putto);
  return g;
}

/* ── Complete Hero Monument: Fontana dell'Elefante ("u Liotru") ─────────── */

export function makeFontanaElefanteHero(): THREE.Group {
  const g = new THREE.Group();
  const marble = getWeatheredMarbleMat();
  const marbleLight = getCarvedMarbleLightMat();
  const marbleShadow = getCarvedMarbleShadowMat();
  const veinedPanel = getVeinedPanelMarbleMat();
  const lavaFrieze = getLavaFriezeMat();
  const basaltStep = getBasaltStepMat();
  const obeliskMat = getSyeneObeliskMat();
  const waterMat = getFountainWaterMat();

  const gold = new THREE.MeshStandardMaterial({
    color: 0xdab24e,
    roughness: 0.30,
    metalness: 0.78,
    emissive: 0x42310a,
    emissiveIntensity: 0.20,
  });
  const agedBronze = new THREE.MeshStandardMaterial({
    color: 0x5c5342,
    roughness: 0.44,
    metalness: 0.72,
    emissive: 0x1a150b,
    emissiveIntensity: 0.14,
  });
  const jetMat = new THREE.MeshStandardMaterial({
    color: 0xe2f7fb,
    roughness: 0.08,
    metalness: 0.06,
    transparent: true,
    opacity: 0.66,
    emissive: 0x74b8c6,
    emissiveIntensity: 0.30,
  });
  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xf0fafc,
    roughness: 0.38,
    transparent: true,
    opacity: 0.50,
  });
  const wetBasaltFloor = new THREE.MeshStandardMaterial({
    color: 0x223036,
    roughness: 0.30,
    metalness: 0.12,
  });

  /* ── 0. Iconic 4-Lobed White Sicilian Limestone Star Apron & Diagonal Globe Bollards ── */
  {
    const apronLimestone = new THREE.MeshStandardMaterial({
      color: 0xe6dfd0,
      map: marble.map,
      roughness: 0.78,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const apronRimLava = new THREE.MeshStandardMaterial({
      color: 0x3b3f46,
      map: basaltStep.map,
      roughness: 0.84,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const apronIron = new THREE.MeshStandardMaterial({ color: 0x2a2f34, roughness: 0.44, metalness: 0.64 });
    const apronGlobe = new THREE.MeshStandardMaterial({
      color: 0xfff4d8,
      roughness: 0.26,
      emissive: 0xffd782,
      emissiveIntensity: 0.92,
    });

    const makeStarApronShape = (baseR: number, lobeBoost: number) => {
      const sh = new THREE.Shape();
      const segs = 96;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const lobe = Math.pow(Math.max(0, -Math.cos(4 * a)), 2.4) * lobeBoost;
        const r = baseR + lobe;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) sh.moveTo(px, py);
        else sh.lineTo(px, py);
      }
      return sh;
    };

    const rimGeo = new THREE.ShapeGeometry(makeStarApronShape(9.15, 2.75));
    rimGeo.rotateX(-Math.PI / 2);
    g.add(makeMesh(rimGeo, apronRimLava, 0, 0.014, 0, false, true));

    const apronGeo = new THREE.ShapeGeometry(makeStarApronShape(8.72, 2.68));
    apronGeo.rotateX(-Math.PI / 2);
    g.add(makeMesh(apronGeo, apronLimestone, 0, 0.022, 0, false, true));

    const collarGeo = new THREE.RingGeometry(5.52, 6.08, 56);
    collarGeo.rotateX(-Math.PI / 2);
    g.add(makeMesh(collarGeo, apronRimLava, 0, 0.026, 0, false, true));

    // 4 diagonal sculpted cast-iron & lava-stone globe pedestals at each star lobe tip
    const bollardPostProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.28, 0.0),
      new THREE.Vector2(0.26, 0.14),
      new THREE.Vector2(0.18, 0.28),
      new THREE.Vector2(0.20, 0.42),
      new THREE.Vector2(0.13, 0.60),
      new THREE.Vector2(0.11, 1.32),
      new THREE.Vector2(0.17, 1.42),
      new THREE.Vector2(0.14, 1.48),
    ];
    const bollardPostGeo = new THREE.LatheGeometry(bollardPostProfile, 14);
    for (let k = 0; k < 4; k++) {
      const ang = (k + 0.5) * (Math.PI / 2);
      const rBoll = 10.45;
      const bx = Math.cos(ang) * rBoll;
      const bz = Math.sin(ang) * rBoll;
      g.add(makeMesh(new THREE.CylinderGeometry(0.62, 0.72, 0.24, 18), apronRimLava, bx, 0.12, bz));
      g.add(makeMesh(bollardPostGeo, apronIron, bx, 0.24, bz));
      g.add(makeMesh(new THREE.SphereGeometry(0.24, 14, 12), apronGlobe, bx, 1.88, bz, false, false));
    }
  }

  /* ── 1. Four Concentric Circular Dark Volcanic Basalt Steps (y = 0 .. 0.88) ── */
  const stepSpecs: [number, number, number][] = [
    [5.45, 0.00, 0.22],
    [5.02, 0.22, 0.22],
    [4.58, 0.44, 0.22],
    [4.14, 0.66, 0.22],
  ];
  const stepLipMat = new THREE.MeshStandardMaterial({ color: 0x5c6068, roughness: 0.70, bumpMap: basaltStep.bumpMap, bumpScale: 0.02 });
  for (const [r, y0, h] of stepSpecs) {
    g.add(makeMesh(new THREE.CylinderGeometry(r - 0.025, r, h, 56), basaltStep, 0, y0 + h / 2, 0));
    const lip = makeMesh(new THREE.TorusGeometry(r - 0.02, 0.026, 8, 56), stepLipMat, 0, y0 + h - 0.02, 0, false, true);
    lip.rotation.x = Math.PI / 2;
    g.add(lip);
  }

  /* ── 2. Molded Vaccarini Cream-Marble Circular Baroque Basin (y = 0.88 .. 1.96) ── */
  const basinY = 0.88;
  const waterWorldY = basinY + 0.88;
  const basinProfile = [
    new THREE.Vector2(3.38, 0.00),
    new THREE.Vector2(3.96, 0.00), // wide molded marble foot
    new THREE.Vector2(4.00, 0.08),
    new THREE.Vector2(3.88, 0.16), // lower torus
    new THREE.Vector2(3.80, 0.24), // scotia recess
    new THREE.Vector2(3.74, 0.34),
    new THREE.Vector2(3.76, 0.68), // smooth curved drum
    new THREE.Vector2(3.84, 0.80),
    new THREE.Vector2(3.92, 0.88), // projecting ogee under-lip
    new THREE.Vector2(4.06, 0.96), // bold overhanging Vaccarini rim
    new THREE.Vector2(4.08, 1.03),
    new THREE.Vector2(4.00, 1.08),
    new THREE.Vector2(3.52, 1.08), // broad top coping
    new THREE.Vector2(3.46, 0.98),
    new THREE.Vector2(3.44, 0.18),
    new THREE.Vector2(3.38, 0.18),
  ];
  g.add(makeMesh(new THREE.LatheGeometry(basinProfile, 64), marble, 0, basinY, 0));

  // Wet dark stone floor & rippled turquoise water surface
  g.add(makeMesh(new THREE.CylinderGeometry(3.45, 3.45, 0.08, 48), wetBasaltFloor, 0, basinY + 0.16, 0, false, true));
  g.add(makeMesh(new THREE.CylinderGeometry(3.46, 3.46, 0.06, 56), waterMat, 0, waterWorldY, 0, false, true));

  /* ── 3. Polychrome Vaccarini Baroque Pedestal (y = 1.66 .. 4.72) ── */
  // Stepped chamfered-octagonal marble base rising out of the water (y = 1.66 .. 2.34)
  g.add(makeMesh(makeChamferedOctagonPrism(2.14, 0.68, 0.24, 0.03), marble, 0, 1.66, 0));
  g.add(makeMesh(makeChamferedOctagonPrism(1.94, 0.62, 0.22, 0.03), marbleLight, 0, 1.90, 0));
  g.add(makeMesh(makeChamferedOctagonPrism(1.76, 0.56, 0.22, 0.025), marble, 0, 2.12, 0));

  // Main chamfered-octagonal marble shaft (y = 2.32 .. 4.08)
  // Flat cardinal walls sit at ±1.50; chamfered corner walls sit at diagonal distance ~1.72
  g.add(makeMesh(makeChamferedOctagonPrism(1.50, 0.56, 1.76, 0.02), marble, 0, 2.32, 0));

  // Molded horizontal string-course trim band at base & top of pedestal shaft
  g.add(makeMesh(makeChamferedOctagonPrism(1.58, 0.58, 0.12, 0.02), marbleLight, 0, 2.30, 0));
  g.add(makeMesh(makeChamferedOctagonPrism(1.62, 0.59, 0.12, 0.02), marbleShadow, 0, 3.96, 0));

  // Bold overhanging Vaccarini multi-stepped white-marble Baroque cornice (y = 4.06 .. 4.30)
  g.add(makeMesh(makeChamferedOctagonPrism(1.78, 0.63, 0.10, 0.02), marbleLight, 0, 4.06, 0));
  g.add(makeMesh(makeChamferedOctagonPrism(1.94, 0.68, 0.14, 0.025), marbleLight, 0, 4.16, 0));

  // Iconic bichrome Sicilian Baroque DARK VOLCANIC LAVA FRIEZE BAND (y = 4.30 .. 4.52) — Photos 2, 3, 4, 5!
  g.add(makeMesh(makeChamferedOctagonPrism(1.74, 0.62, 0.22, 0.015), lavaFrieze, 0, 4.30, 0));

  // Upper stepped white-marble Attic cap supporting u Liotru's four basalt feet (y = 4.52 .. 4.72)
  g.add(makeMesh(makeChamferedOctagonPrism(1.86, 0.65, 0.11, 0.02), marbleLight, 0, 4.52, 0));
  g.add(makeMesh(makeChamferedOctagonPrism(1.72, 0.60, 0.09, 0.02), marble, 0, 4.63, 0));

  // 3A. Four Chamfered Corner Faces (45°, 135°, 225°, 315°): Veined Marble Panels + Putti + Mask Spouts + Mini-Basins
  // Distance from origin to midpoint of chamfered diagonal wall of halfExtent=1.50, chamfer=0.56 is (2*1.50 - 0.56)/sqrt(2) = 1.725
  const cornerDist = (2 * 1.50 - 0.56) / Math.SQRT2;
  for (let k = 0; k < 4; k++) {
    const ang = (k + 0.5) * (Math.PI / 2);
    const cornerGrp = new THREE.Group();
    cornerGrp.rotation.y = ang;
    cornerGrp.position.set(Math.sin(ang) * cornerDist, 2.34, Math.cos(ang) * cornerDist);

    // Authentic veined pinkish-grey Sicilian marble backing panel framed by crisp white-marble pilasters
    cornerGrp.add(makeMesh(new THREE.BoxGeometry(0.68, 1.56, 0.05), veinedPanel, 0, 0.86, 0.01, false, true));
    for (const sx of [-0.36, 0.36]) {
      cornerGrp.add(makeMesh(new THREE.BoxGeometry(0.08, 1.64, 0.08), marbleLight, sx, 0.86, 0.02));
    }

    // Standing Baroque marble putto + grotesque mask-spout console + projecting lower corner basin
    const puttoConsole = makeBaroqueCornerPuttoConsole(
      marbleLight,
      marbleShadow,
      waterMat,
      jetMat,
      foamMat,
      waterWorldY - 2.34,
      k
    );
    cornerGrp.add(puttoConsole);

    g.add(cornerGrp);
  }

  // 3B. Two Grand Flank Faces (+Z and -Z, parallel to u Liotru's sides):
  //     Semicircular Baroque Arched Pediments breaking into the lava frieze,
  //     Reclining River Gods (Simeto & Amenano), Deeply Fluted Scallop Shells,
  //     Carved Scroll Corbels, Cascading Water Ribbons & Dedicatory Inscriptions!
  const shellGeo = makeFlutedScallopShellGeometry(11, 44);
  const inscriptionMat = getPedestalInscriptionMat();

  // Molded arched niche recess backdrop shape
  const lunetteShape = new THREE.Shape();
  lunetteShape.absarc(0, 0, 0.72, 0, Math.PI, false);
  lunetteShape.closePath();
  const lunetteGeo = new THREE.ExtrudeGeometry(lunetteShape, { depth: 0.08, bevelEnabled: false });

  // Bold semicircular arched Baroque pediment cornice sweeping upward over each River God
  const archCorniceShape = new THREE.Shape();
  archCorniceShape.absarc(0, 0, 1.02, -0.05, Math.PI + 0.05, false);
  archCorniceShape.absarc(0, 0, 0.78, Math.PI + 0.05, -0.05, true);
  archCorniceShape.closePath();
  const archCorniceGeo = new THREE.ExtrudeGeometry(archCorniceShape, {
    depth: 0.48,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 3,
  });

  const innerArchTrimGeo = new THREE.TorusGeometry(0.76, 0.065, 10, 28, Math.PI);

  // Carved Baroque scroll corbel supporting each fluted scallop shell
  const corbelShape = new THREE.Shape();
  corbelShape.moveTo(-0.22, 0.0);
  corbelShape.lineTo(0.22, 0.0);
  corbelShape.bezierCurveTo(0.28, 0.16, 0.18, 0.36, 0.26, 0.50);
  corbelShape.lineTo(-0.26, 0.50);
  corbelShape.bezierCurveTo(-0.18, 0.36, -0.28, 0.16, -0.22, 0.0);
  const corbelGeo = new THREE.ExtrudeGeometry(corbelShape, {
    depth: 0.32,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.03,
    bevelSegments: 2,
  });

  const flankRotations: [number, 0 | 1][] = [
    [0, 0],        // +Z flank (Simeto)
    [Math.PI, 1],  // -Z flank (Amenano)
  ];

  for (const [rotY, variant] of flankRotations) {
    const faceGrp = new THREE.Group();
    faceGrp.rotation.y = rotY;

    // Grand breaking semicircular Baroque arched pediment rising through the lava frieze (y = 3.82 .. 4.84!)
    faceGrp.add(makeMesh(archCorniceGeo, marbleLight, 0, 3.82, 1.44));
    faceGrp.add(makeMesh(innerArchTrimGeo, marbleShadow, 0, 3.82, 1.82));
    // Sculpted keystone crowning the arch apex
    faceGrp.add(makeMesh(new THREE.BoxGeometry(0.22, 0.28, 0.54), marbleLight, 0, 4.76, 1.72));

    // Recessed semicircular niche backplate inside the arch
    faceGrp.add(makeMesh(lunetteGeo, marbleShadow, 0, 3.52, 1.48));

    // Reclining classical River God (Simeto / Amenano) pouring water from tilted amphora
    const riverGod = makeRiverGodSculpture(marbleLight, marbleShadow, jetMat, variant);
    riverGod.position.set(0, 3.50, 1.56);
    faceGrp.add(riverGod);

    // Deeply fluted Baroque scallop shell basin projecting cleanly toward +Z
    faceGrp.add(makeMesh(shellGeo, marbleLight, 0, 3.04, 1.50));

    // Carved Baroque scroll corbel & acanthus volute supporting the shell from below
    faceGrp.add(makeMesh(corbelGeo, marbleShadow, 0, 2.58, 1.44));
    const corbelRoll = makeMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.46, 12), marbleLight, 0, 2.98, 1.76);
    corbelRoll.rotation.z = Math.PI / 2;
    faceGrp.add(corbelRoll);

    // Engraved Latin dedicatory plaque on the smooth lower marble wall beneath the shell
    faceGrp.add(makeMesh(new THREE.PlaneGeometry(1.42, 0.72), inscriptionMat, 0, 2.66, 1.525, false, true));

    // Rippled turquoise water pool nestled inside the fluted scallop shell
    const shellWaterGeo = new THREE.CircleGeometry(0.76, 20, 0, Math.PI);
    shellWaterGeo.rotateX(-Math.PI / 2);
    const shellWater = makeMesh(shellWaterGeo, waterMat, 0, 3.46, 1.52, false, false);
    shellWater.rotation.y = Math.PI;
    shellWater.scale.set(1.06, 1.0, 0.88);
    faceGrp.add(shellWater);

    // Graceful central & flanking cascading water jets spilling over the fluted shell lip into the main pool
    const mainJetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 3.44, 2.34),
      new THREE.Vector3(0, 3.16, 2.68),
      new THREE.Vector3(0, 2.58, 2.92),
      new THREE.Vector3(0, waterWorldY, 3.04),
    ]);
    faceGrp.add(makeMesh(new THREE.TubeGeometry(mainJetCurve, 16, 0.044, 8, false), jetMat, 0, 0, 0, false, false));

    const splashMain = makeMesh(new THREE.RingGeometry(0.11, 0.36, 18), foamMat, 0, waterWorldY + 0.04, 3.04, false, false);
    splashMain.rotation.x = -Math.PI / 2;
    faceGrp.add(splashMain);

    for (const sx of [-0.48, 0.48]) {
      const sideJetCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, 3.42, 2.14),
        new THREE.Vector3(sx * 1.16, 2.86, 2.52),
        new THREE.Vector3(sx * 1.24, waterWorldY, 2.74),
      ]);
      faceGrp.add(makeMesh(new THREE.TubeGeometry(sideJetCurve, 12, 0.026, 7, false), jetMat, 0, 0, 0, false, false));

      const sideSplash = makeMesh(
        new THREE.RingGeometry(0.06, 0.22, 14),
        foamMat,
        sx * 1.24,
        waterWorldY + 0.035,
        2.74,
        false,
        false
      );
      sideSplash.rotation.x = -Math.PI / 2;
      faceGrp.add(sideSplash);
    }

    g.add(faceGrp);
  }

  // 3C. Front & Rear Faces (+X under elephant head, -X under elephant rump):
  //     Clean flat Baroque entablature with molded carved inscription cartouches,
  //     framed architectural pilasters, and subtle heraldic garland medallions (Photo 5!)
  for (const rotY of [Math.PI / 2, -Math.PI / 2]) {
    const endGrp = new THREE.Group();
    endGrp.rotation.y = rotY;

    // Molded raised Baroque rectangular frame border
    endGrp.add(makeMesh(new THREE.BoxGeometry(1.56, 1.38, 0.06), marbleLight, 0, 3.16, 1.50));
    endGrp.add(makeMesh(new THREE.BoxGeometry(1.38, 1.20, 0.08), marbleShadow, 0, 3.16, 1.50));
    // Carved Latin dedicatory inscription tablet
    endGrp.add(makeMesh(new THREE.PlaneGeometry(1.30, 1.06), inscriptionMat, 0, 3.16, 1.545, false, true));

    // Subtle upper carved Baroque scroll festoon / console under the flat cornice
    const festoon = makeMesh(new THREE.TorusGeometry(0.36, 0.048, 8, 16, Math.PI), marbleLight, 0, 3.92, 1.54);
    festoon.rotation.z = Math.PI;
    endGrp.add(festoon);

    // Small decorative lower bronze lion-head overflow spout feeding the cardinal pool edge
    const cardMask = makeMesh(new THREE.SphereGeometry(0.11, 10, 8), marbleLight, 0, 2.38, 1.56);
    cardMask.scale.set(1.0, 1.0, 0.65);
    endGrp.add(cardMask);
    const cardJet = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 2.34, 1.62),
      new THREE.Vector3(0, 2.14, 2.02),
      new THREE.Vector3(0, waterWorldY, 2.26),
    ]);
    endGrp.add(makeMesh(new THREE.TubeGeometry(cardJet, 10, 0.022, 6, false), jetMat, 0, 0, 0, false, false));

    g.add(endGrp);
  }

  /* ── 4. Volcanic Basalt Elephant ("u Liotru") facing +X (Cattedrale di Sant'Agata) ── */
  const ele = makeSculptedLiotruElephant();
  ele.scale.setScalar(1.06);
  ele.position.set(-0.20, 4.70, 0);
  g.add(ele);

  /* ── 5. Stacked Octagonal Syene Granite Obelisk & Sant'Agata Finial (y = 7.72 .. 14.32) ── */
  // Coaxially aligned with the saddlecloth & upper cartouche: -0.20 + (-0.104) * 1.06 = -0.31024
  const obX = -0.31;

  // Molded octagonal white-marble transition collar rising from the "CATANA TUTRIX REGNI" cartouche
  const collarProfile = [
    new THREE.Vector2(0.0, 0.00),
    new THREE.Vector2(0.56, 0.00),
    new THREE.Vector2(0.56, 0.14),
    new THREE.Vector2(0.50, 0.22),
    new THREE.Vector2(0.47, 0.44),
    new THREE.Vector2(0.44, 0.50),
    new THREE.Vector2(0.0, 0.50),
  ];
  const obeliskCollar = makeMesh(new THREE.LatheGeometry(collarProfile, 8), marbleLight, obX, 7.66, 0);
  obeliskCollar.rotation.y = Math.PI / 8;
  g.add(obeliskCollar);

  // Tapered octagonal rosy-grey Syene granite shaft with bump-mapped hieroglyphs & stacked block seams
  const shaftStartY = 8.14;
  const shaftH = 4.35;
  const obeliskShaft = makeMesh(
    new THREE.CylinderGeometry(0.26, 0.43, shaftH, 8, 6),
    obeliskMat,
    obX,
    shaftStartY + shaftH / 2,
    0
  );
  obeliskShaft.rotation.y = Math.PI / 8;
  g.add(obeliskShaft);

  // Subtle recessed bronze/stone collar rings emphasizing the ancient stacked granite drums
  for (let s = 1; s <= 4; s++) {
    const frac = s / 5;
    const ry = shaftStartY + shaftH * frac;
    const rr = 0.43 * (1 - frac) + 0.26 * frac + 0.004;
    const seam = makeMesh(new THREE.CylinderGeometry(rr, rr, 0.025, 8), marbleShadow, obX, ry, 0, false, true);
    seam.rotation.y = Math.PI / 8;
    g.add(seam);
  }

  // Softly weathered octagonal ancient pyramidion tip (matching Photo 2's gently rounded granite summit)
  const tipY = shaftStartY + shaftH;
  const tipProfile = [
    new THREE.Vector2(0.26, 0.00),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.19, 0.30),
    new THREE.Vector2(0.12, 0.44),
    new THREE.Vector2(0.05, 0.52),
    new THREE.Vector2(0.0, 0.54),
  ];
  const tipMat = new THREE.MeshStandardMaterial({
    color: 0xba9b8f,
    bumpMap: obeliskMat.bumpMap,
    bumpScale: 0.022,
    roughness: 0.58,
    metalness: 0.04,
  });
  const obeliskTip = makeMesh(new THREE.LatheGeometry(tipProfile, 8), tipMat, obX, tipY, 0);
  obeliskTip.rotation.y = Math.PI / 8;
  g.add(obeliskTip);

  // 5B. Ornate Wrought-Iron & Patinated Gold Sant'Agata Finial (y = 13.02 .. 14.55)
  const finialY = tipY + 0.52;
  // Molded bronze-iron mounting pedestal + radiating Baroque neck-spikes beneath the globe
  g.add(makeMesh(new THREE.CylinderGeometry(0.12, 0.17, 0.14, 12), agedBronze, obX, finialY + 0.06, 0));
  for (let r = 0; r < 8; r++) {
    const ra = (r / 8) * Math.PI * 2;
    const ray = makeMesh(new THREE.ConeGeometry(0.024, 0.20, 5), agedBronze, obX + Math.cos(ra) * 0.16, finialY + 0.14, Math.sin(ra) * 0.16, false, false);
    ray.rotation.z = -Math.cos(ra) * 0.85;
    ray.rotation.x = Math.sin(ra) * 0.85;
    g.add(ray);
  }

  // World Globe (Globo) with equatorial & meridian gilded bands
  const globeY = finialY + 0.38;
  g.add(makeMesh(new THREE.SphereGeometry(0.28, 20, 16), agedBronze, obX, globeY, 0));
  const eqBand = makeMesh(new THREE.TorusGeometry(0.285, 0.018, 8, 24), gold, obX, globeY, 0, false, false);
  eqBand.rotation.x = Math.PI / 2;
  g.add(eqBand);
  g.add(makeMesh(new THREE.TorusGeometry(0.285, 0.016, 8, 24), gold, obX, globeY, 0, false, false));

  // Martyrdom Palm Branch (curving toward +X) with individual angled palm blades
  const palmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(obX, globeY + 0.16, 0),
    new THREE.Vector3(obX + 0.22, globeY + 0.46, 0.04),
    new THREE.Vector3(obX + 0.44, globeY + 0.78, 0.06),
    new THREE.Vector3(obX + 0.58, globeY + 1.04, 0.04),
  ]);
  g.add(makeMesh(new THREE.TubeGeometry(palmCurve, 14, 0.024, 6, false), gold, 0, 0, 0, false, false));
  for (let k = 0; k < 6; k++) {
    const f = 0.24 + k * 0.14;
    const pt = palmCurve.getPoint(f);
    for (const sSide of [-1, 1]) {
      const blade = makeMesh(
        new THREE.ConeGeometry(0.036, 0.28 - k * 0.018, 5),
        gold,
        pt.x + sSide * 0.04,
        pt.y + 0.04,
        pt.z + sSide * 0.06,
        false,
        false
      );
      blade.rotation.z = -(0.52 + k * 0.12);
      blade.rotation.x = sSide * 0.42;
      g.add(blade);
    }
  }

  // Lily Stalk of Purity (curving toward -X) with 3 sculpted gilded lily blossoms
  const lilyCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(obX, globeY + 0.16, 0),
    new THREE.Vector3(obX - 0.22, globeY + 0.44, -0.04),
    new THREE.Vector3(obX - 0.42, globeY + 0.74, -0.06),
    new THREE.Vector3(obX - 0.54, globeY + 0.98, -0.04),
  ]);
  g.add(makeMesh(new THREE.TubeGeometry(lilyCurve, 14, 0.024, 6, false), gold, 0, 0, 0, false, false));
  for (const lf of [0.46, 0.74, 0.98]) {
    const pt = lilyCurve.getPoint(lf);
    const calyx = makeMesh(new THREE.ConeGeometry(0.09, 0.18, 6, 1, true), gold, pt.x, pt.y + 0.04, pt.z, false, false);
    calyx.rotation.z = Math.PI + 0.42;
    g.add(calyx);
    g.add(makeMesh(new THREE.SphereGeometry(0.036, 8, 6), gold, pt.x - 0.03, pt.y + 0.07, pt.z, false, false));
  }

  // Wrought-iron Baroque scrollwork brackets framing the central Sant'Agata tablet
  for (const sx of [-1, 1]) {
    const scroll = makeMesh(new THREE.TorusGeometry(0.11, 0.018, 6, 12), agedBronze, obX + sx * 0.28, globeY + 0.48, 0, false, false);
    g.add(scroll);
  }

  // Inscribed Sant'Agata Cartouche Tablet ("M·S·S·H·D·E·P·L") visible from both sides
  const tabletY = globeY + 0.56;
  const tabletMat = getSantAgataTabletMat();
  g.add(makeMesh(new THREE.BoxGeometry(0.46, 0.34, 0.05), gold, obX, tabletY, 0, false, false));
  for (const sz of [-1, 1]) {
    const tabFace = makeMesh(new THREE.PlaneGeometry(0.44, 0.32), tabletMat, obX, tabletY, sz * 0.028, false, false);
    if (sz < 0) tabFace.rotation.y = Math.PI;
    g.add(tabFace);
  }

  // Crowning Floriated Cross of Sant'Agata with trefoil budded arm tips
  const crossY = globeY + 1.12;
  g.add(makeMesh(new THREE.BoxGeometry(0.068, 0.94, 0.068), gold, obX, crossY, 0, false, false));
  g.add(makeMesh(new THREE.BoxGeometry(0.50, 0.068, 0.068), gold, obX, crossY + 0.16, 0, false, false));
  for (const [bx, by] of [
    [0, 0.48],
    [-0.26, 0.16],
    [0.26, 0.16],
  ] as [number, number][]) {
    g.add(makeMesh(new THREE.SphereGeometry(0.056, 8, 6), gold, obX + bx, crossY + by, 0, false, false));
  }

  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Ornate Historic Piazza del Duomo 5-Globe Cast-Iron Baroque Candelabra Lamp
 * ═══════════════════════════════════════════════════════════════════════════ */

let _candelabraIronMat: THREE.MeshStandardMaterial | null = null;
let _candelabraGlobeMat: THREE.MeshStandardMaterial | null = null;

export function makeDuomoCandelabraLamp(): THREE.Group {
  const g = new THREE.Group();
  if (!_candelabraIronMat) {
    _candelabraIronMat = new THREE.MeshStandardMaterial({
      color: 0x454c52,
      roughness: 0.42,
      metalness: 0.56,
      emissive: 0x111417,
      emissiveIntensity: 0.22,
    });
  }
  if (!_candelabraGlobeMat) {
    _candelabraGlobeMat = new THREE.MeshStandardMaterial({
      color: 0xfff6e2,
      roughness: 0.28,
      metalness: 0.0,
      emissive: 0xffdf9a,
      emissiveIntensity: 0.95,
    });
  }
  const iron = _candelabraIronMat;
  const glass = _candelabraGlobeMat;

  const baseProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.42, 0.18),
    new THREE.Vector2(0.34, 0.28),
    new THREE.Vector2(0.32, 0.62),
    new THREE.Vector2(0.36, 0.70),
    new THREE.Vector2(0.24, 0.90),
    new THREE.Vector2(0.30, 1.22),
    new THREE.Vector2(0.20, 1.54),
    new THREE.Vector2(0.15, 1.86),
    new THREE.Vector2(0.12, 1.94),
  ];
  g.add(makeMesh(new THREE.LatheGeometry(baseProfile, 14), iron, 0, 0, 0));

  g.add(makeMesh(new THREE.CylinderGeometry(0.064, 0.118, 5.4, 14), iron, 0, 1.94 + 2.7, 0));

  for (const [ry, rr] of [
    [3.65, 0.13],
    [5.45, 0.11],
    [6.75, 0.12],
    [7.28, 0.15],
  ] as [number, number][]) {
    const ring = makeMesh(new THREE.TorusGeometry(rr, 0.03, 6, 14), iron, 0, ry, 0, false, true);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }

  const armAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  for (const ang of armAngles) {
    const armGrp = new THREE.Group();
    armGrp.rotation.y = ang;

    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08, 6.72, 0),
      new THREE.Vector3(0.46, 7.05, 0),
      new THREE.Vector3(0.88, 7.32, 0),
      new THREE.Vector3(1.14, 7.18, 0),
    ]);
    armGrp.add(makeMesh(new THREE.TubeGeometry(armCurve, 14, 0.025, 6, false), iron, 0, 0, 0, false, false));

    const braceCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.06, 7.62, 0),
      new THREE.Vector3(0.38, 7.54, 0),
      new THREE.Vector3(0.66, 7.22, 0),
    ]);
    armGrp.add(makeMesh(new THREE.TubeGeometry(braceCurve, 10, 0.018, 5, false), iron, 0, 0, 0, false, false));

    armGrp.add(makeMesh(new THREE.TorusGeometry(0.15, 0.018, 6, 12), iron, 0.42, 7.24, 0, false, false));
    armGrp.add(makeMesh(new THREE.TorusGeometry(0.11, 0.016, 6, 10), iron, 0.84, 7.12, 0, false, false));

    armGrp.add(makeMesh(new THREE.CylinderGeometry(0.09, 0.05, 0.14, 10), iron, 1.14, 7.08, 0, false, false));
    armGrp.add(makeMesh(new THREE.SphereGeometry(0.205, 14, 10), glass, 1.14, 6.90, 0, false, false));
    armGrp.add(makeMesh(new THREE.ConeGeometry(0.03, 0.22, 6), iron, 0.88, 7.46, 0, false, false));

    g.add(armGrp);
  }

  g.add(makeMesh(new THREE.CylinderGeometry(0.045, 0.088, 0.62, 10), iron, 0, 7.64, 0, false, false));
  g.add(makeMesh(new THREE.CylinderGeometry(0.13, 0.06, 0.14, 12), iron, 0, 7.98, 0, false, false));
  g.add(makeMesh(new THREE.SphereGeometry(0.235, 14, 12), glass, 0, 8.20, 0, false, false));
  g.add(makeMesh(new THREE.ConeGeometry(0.032, 0.34, 6), iron, 0, 8.58, 0, false, false));

  return g;
}

/* ═══════════════════════════════════════════════════════════════════════════
 * Authentic Geometric Volcanic Basalt Paving Bands Across Piazza del Duomo
 * Reproduces the sunlit pale Sicilian flagstones crossed by crisp straight &
 * diagonal dark basalt stone bands (no artificial wagon-wheel disc!)
 * ═══════════════════════════════════════════════════════════════════════════ */

export function buildDuomoPavingBands(staticGroup: THREE.Group): void {
  const ef = DUOMO_PLACEMENTS.elephantFountain;
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0x5c5f66,
    map: getBasaltStepMat().map,
    roughness: 0.78,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const y = PAVE_Y + 0.011;

  // 1. Subtle dark basalt collar framing the lowest lava step of Fontana dell'Elefante
  const ringGeo = new THREE.RingGeometry(5.46, 5.92, 56);
  ringGeo.rotateX(-Math.PI / 2);
  staticGroup.add(makeMesh(ringGeo, bandMat, ef.x, y, ef.z, false, true));

  // 2. Crisp architectural Piazza del Duomo orthogonal & diagonal basalt bands (matches real square paving!)
  const addBand = (x1: number, z1: number, x2: number, z2: number, width = 0.56) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const strip = makeMesh(
      new THREE.PlaneGeometry(len, width),
      bandMat,
      (x1 + x2) / 2,
      y,
      (z1 + z2) / 2,
      false,
      true
    );
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = -Math.atan2(dz, dx);
    staticGroup.add(strip);
  };

  // Large rectangular geometric stone courtyard frame around the fountain
  const fx0 = -28.0;
  const fx1 = 15.0;
  const fz0 = -50.5;
  const fz1 = -16.5;
  addBand(fx0, fz0, fx1, fz0, 0.52);
  addBand(fx0, fz1, fx1, fz1, 0.52);
  addBand(fx0, fz0, fx0, fz1, 0.52);
  addBand(fx1, fz0, fx1, fz1, 0.52);

  // Diagonal architectural lava-stone ribs connecting the fountain collar to the 4 square corners
  const cornerTargets: [number, number][] = [
    [fx0, fz0],
    [fx1, fz0],
    [fx0, fz1],
    [fx1, fz1],
  ];
  for (const [cx, cz] of cornerTargets) {
    const ang = Math.atan2(cz - ef.z, cx - ef.x);
    addBand(ef.x + Math.cos(ang) * 5.88, ef.z + Math.sin(ang) * 5.88, cx, cz, 0.56);
  }

  // Cardinal axis basalt bands (East -> Cathedral, West -> Caffè del Duomo, South -> Chierici, North -> Via Etnea)
  addBand(ef.x + 5.88, ef.z, 24.5, ef.z, 0.54);
  addBand(ef.x - 5.88, ef.z, PLAZA.x0 + 5.4, ef.z, 0.54);
  addBand(ef.x, ef.z + 5.88, ef.x, -12.5, 0.54);
  addBand(ef.x, ef.z - 5.88, ef.x, -58.5, 0.54);

  // Long dark volcanic basalt border curb framing the café terrace sidewalk along Palazzo del Duomo Ovest
  addBand(PLAZA.x0 + 5.3, -57.5, PLAZA.x0 + 5.3, -9.5, 0.85);
}
