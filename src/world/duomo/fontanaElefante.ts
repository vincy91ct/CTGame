import * as THREE from 'three';
import { mulberry32 } from '../../utils';
import { DUOMO_PLACEMENTS, PAVE_Y, PLAZA } from '../duomoEtneaLayout';

/* ═══════════════════════════════════════════════════════════════════════════
 * Piazza del Duomo Hero Monuments & Architectural Furniture
 *  - Fontana dell'Elefante ("u Liotru") by Giovan Battista Vaccarini (1736)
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

/** Build a smooth tapered tube along any 3D CatmullRomCurve3 (used for elephant trunk & tusks). */
function makeTaperedTubeGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radialSegments: number,
  radiusAt: (t: number) => number,
  closeCapEnd = true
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
    const r = radiusAt(t);

    for (let j = 0; j <= radialSegments; j++) {
      const phi = (j / radialSegments) * Math.PI * 2;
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

/* ── Procedural Textures for Fontana dell'Elefante ──────────────────────── */

let _weatheredMarbleMat: THREE.MeshStandardMaterial | null = null;
function getWeatheredMarbleMat(): THREE.MeshStandardMaterial {
  if (_weatheredMarbleMat) return _weatheredMarbleMat;
  const rng = mulberry32(41736);
  const map = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#dfd5c1';
    ctx.fillRect(0, 0, w, h);
    // Warm Sicilian limestone / aged Carrara marble patina clouds
    for (let i = 0; i < 65; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const gr = 24 + rng() * 90;
      const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, gr);
      const warm = rng() > 0.45;
      grad.addColorStop(0, warm ? 'rgba(196,181,152,0.22)' : 'rgba(246,240,228,0.24)');
      grad.addColorStop(1, 'rgba(218,208,188,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    // Subtle natural veining & vertical rain weathering streaks
    ctx.strokeStyle = 'rgba(142,130,110,0.20)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 24; i++) {
      ctx.beginPath();
      let x = rng() * w;
      let y = rng() * h;
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rng() - 0.5) * 44;
        y += 14 + rng() * 34;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 1600; i++) {
      const v = 175 + rng() * 55;
      ctx.fillStyle = `rgba(${c8(v)},${c8(v - 6)},${c8(v - 18)},0.18)`;
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
  }, 2, 2);
  _weatheredMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee0,
    map,
    roughness: 0.58,
    metalness: 0.02,
  });
  return _weatheredMarbleMat;
}

let _carvedMarbleLightMat: THREE.MeshStandardMaterial | null = null;
function getCarvedMarbleLightMat(): THREE.MeshStandardMaterial {
  if (_carvedMarbleLightMat) return _carvedMarbleLightMat;
  _carvedMarbleLightMat = new THREE.MeshStandardMaterial({
    color: 0xf4efe3,
    map: getWeatheredMarbleMat().map,
    roughness: 0.48,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  return _carvedMarbleLightMat;
}

let _carvedMarbleShadowMat: THREE.MeshStandardMaterial | null = null;
function getCarvedMarbleShadowMat(): THREE.MeshStandardMaterial {
  if (_carvedMarbleShadowMat) return _carvedMarbleShadowMat;
  _carvedMarbleShadowMat = new THREE.MeshStandardMaterial({
    color: 0xcbc0aa,
    map: getWeatheredMarbleMat().map,
    roughness: 0.66,
    metalness: 0.02,
  });
  return _carvedMarbleShadowMat;
}

let _basaltStepMat: THREE.MeshStandardMaterial | null = null;
function getBasaltStepMat(): THREE.MeshStandardMaterial {
  if (_basaltStepMat) return _basaltStepMat;
  const rng = mulberry32(91736);
  const map = makeCanvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#474950';
    ctx.fillRect(0, 0, w, h);
    const cols = 8;
    const rows = 4;
    const cw = w / cols;
    const ch = h / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + offset;
        const y = r * ch;
        const base = 62 + rng() * 22;
        ctx.fillStyle = `rgb(${c8(base)},${c8(base + 1)},${c8(base + 6)})`;
        ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
        ctx.fillStyle = 'rgba(150,152,160,0.22)';
        ctx.fillRect(x + 2, y + 2, cw - 4, 4);
      }
    }
    for (let i = 0; i < 1800; i++) {
      const v = rng() > 0.45 ? 92 + rng() * 36 : 36 + rng() * 22;
      ctx.fillStyle = `rgba(${c8(v)},${c8(v)},${c8(v + 4)},0.25)`;
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
  }, 4, 1);
  _basaltStepMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    roughness: 0.78,
    metalness: 0.05,
  });
  return _basaltStepMat;
}

let _elephantBasaltMat: THREE.MeshStandardMaterial | null = null;
function getElephantBasaltMat(): THREE.MeshStandardMaterial {
  if (_elephantBasaltMat) return _elephantBasaltMat;
  const rng = mulberry32(55123);
  const map = makeCanvasTex(256, 256, (ctx, w, h) => {
    // Weathered warm volcanic grey basalt (keeps rich sculpted shading even in backlit shadow!)
    ctx.fillStyle = '#747076';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 48; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const gr = 12 + rng() * 38;
      const grad = ctx.createRadialGradient(gx, gy, 1, gx, gy, gr);
      grad.addColorStop(0, rng() > 0.5 ? 'rgba(142,138,144,0.26)' : 'rgba(78,75,82,0.24)');
      grad.addColorStop(1, 'rgba(116,112,118,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
    for (let i = 0; i < 1600; i++) {
      const v = 86 + rng() * 68;
      ctx.fillStyle = `rgba(${c8(v)},${c8(v - 2)},${c8(v + 2)},0.25)`;
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 1 + rng() * 2);
    }
  }, 2, 2);
  _elephantBasaltMat = new THREE.MeshStandardMaterial({
    color: 0xc2bec4,
    map,
    roughness: 0.60,
    metalness: 0.07,
    emissive: 0x262429,
    emissiveIntensity: 0.28,
  });
  return _elephantBasaltMat;
}

let _syeneObeliskMat: THREE.MeshStandardMaterial | null = null;
function getSyeneObeliskMat(): THREE.MeshStandardMaterial {
  if (_syeneObeliskMat) return _syeneObeliskMat;
  const rng = mulberry32(31339);
  const map = makeCanvasTex(512, 1024, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#c6a496');
    grad.addColorStop(0.5, '#b89485');
    grad.addColorStop(1, '#a98576');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 4200; i++) {
      const r = rng();
      ctx.fillStyle =
        r < 0.38
          ? 'rgba(72,48,40,0.22)'
          : r < 0.72
            ? 'rgba(228,200,186,0.24)'
            : 'rgba(138,104,92,0.20)';
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2.5, 1 + rng() * 2.5);
    }

    const cols = 8;
    const colW = w / cols;
    ctx.strokeStyle = 'rgba(78,52,44,0.44)';
    ctx.fillStyle = 'rgba(78,52,44,0.42)';
    ctx.lineWidth = 2;
    for (let col = 0; col < cols; col++) {
      const cx = col * colW + colW * 0.5;
      ctx.fillStyle = 'rgba(65,42,36,0.12)';
      ctx.fillRect(col * colW, 0, 2, h);
      ctx.fillStyle = 'rgba(78,52,44,0.42)';
      for (let row = 0; row < 20; row++) {
        const cy = 36 + row * 48;
        const kind = Math.floor(rng() * 6);
        if (kind === 0) {
          ctx.beginPath();
          ctx.ellipse(cx, cy, 13, 6, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(cx, cy, 3, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === 1) {
          ctx.beginPath();
          ctx.arc(cx, cy - 8, 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillRect(cx - 1.5, cy - 3, 3, 16);
          ctx.fillRect(cx - 8, cy + 1, 16, 2.5);
        } else if (kind === 2) {
          ctx.beginPath();
          ctx.moveTo(cx - 12, cy + 6);
          ctx.lineTo(cx, cy - 8);
          ctx.lineTo(cx + 12, cy + 6);
          ctx.stroke();
          ctx.fillRect(cx - 8, cy + 8, 16, 2.5);
        } else if (kind === 3) {
          for (let k = -1; k <= 1; k++) ctx.fillRect(cx + k * 7 - 1.5, cy - 10, 3, 20);
        } else if (kind === 4) {
          ctx.beginPath();
          ctx.moveTo(cx - 12, cy - 4);
          ctx.lineTo(cx - 6, cy - 9);
          ctx.lineTo(cx, cy - 4);
          ctx.lineTo(cx + 6, cy - 9);
          ctx.lineTo(cx + 12, cy - 4);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx - 12, cy + 6);
          ctx.lineTo(cx - 6, cy + 1);
          ctx.lineTo(cx, cy + 6);
          ctx.lineTo(cx + 6, cy + 1);
          ctx.lineTo(cx + 12, cy + 6);
          ctx.stroke();
        } else {
          ctx.strokeRect(cx - 9, cy - 11, 18, 22);
          ctx.fillRect(cx - 4, cy - 5, 8, 3);
          ctx.fillRect(cx - 4, cy + 2, 8, 3);
        }
      }
    }
  });
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  _syeneObeliskMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    roughness: 0.56,
    metalness: 0.04,
  });
  return _syeneObeliskMat;
}

/** Sculpted volcanic basalt "u Liotru" elephant with upward-curling trunk, white tusks & draped marble saddlecloth. */
function makeSculptedLiotruElephant(): THREE.Group {
  const g = new THREE.Group();
  const basalt = getElephantBasaltMat();
  const basaltDark = new THREE.MeshStandardMaterial({
    color: 0x524f56,
    roughness: 0.72,
    metalness: 0.06,
  });
  const marble = getCarvedMarbleLightMat();
  const marbleTrim = getWeatheredMarbleMat();
  const gold = new THREE.MeshStandardMaterial({
    color: 0xd8b14c,
    roughness: 0.34,
    metalness: 0.72,
    emissive: 0x3b2d0a,
    emissiveIntensity: 0.16,
  });

  // 1. Compact, sturdy Roman Baroque body (dignified & organic like real u Liotru)
  const torso = makeMesh(new THREE.SphereGeometry(0.98, 24, 18), basalt, -0.06, 1.84, 0);
  torso.scale.set(1.44, 1.02, 0.90);
  g.add(torso);

  const rump = makeMesh(new THREE.SphereGeometry(0.88, 20, 16), basalt, -0.96, 1.78, 0);
  rump.scale.set(0.92, 0.94, 0.86);
  g.add(rump);

  const shoulder = makeMesh(new THREE.SphereGeometry(0.88, 20, 16), basalt, 0.82, 1.90, 0);
  shoulder.scale.set(0.90, 0.98, 0.84);
  g.add(shoulder);

  // 2. Four stout sculpted Roman-carved legs tucked harmoniously under the body
  const legProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.34, 0.0),
    new THREE.Vector2(0.35, 0.12),
    new THREE.Vector2(0.30, 0.32),
    new THREE.Vector2(0.31, 0.78),
    new THREE.Vector2(0.36, 1.24),
    new THREE.Vector2(0.34, 1.48),
    new THREE.Vector2(0.0, 1.48),
  ];
  const legGeo = new THREE.LatheGeometry(legProfile, 16);
  const legCoords: [number, number][] = [
    [0.74, 0.44],
    [0.74, -0.44],
    [-0.84, 0.43],
    [-0.84, -0.43],
  ];
  for (const [lx, lz] of legCoords) {
    const leg = makeMesh(legGeo, basalt, lx, 0, lz);
    g.add(leg);
    for (const tz of [-0.12, 0, 0.12]) {
      const toe = makeMesh(new THREE.SphereGeometry(0.082, 8, 6), basalt, lx + 0.29, 0.075, lz + tz);
      toe.scale.set(0.85, 0.72, 0.9);
      g.add(toe);
    }
  }

  // 3. Sculpted Roman elephant head (smooth domed forehead, subtle monolithic basalt eyes, tucked flat ears!)
  const head = makeMesh(new THREE.SphereGeometry(0.72, 22, 18), basalt, 1.54, 1.98, 0);
  head.scale.set(0.98, 1.06, 0.84);
  g.add(head);

  const brow = makeMesh(new THREE.SphereGeometry(0.46, 16, 12), basalt, 1.72, 2.36, 0);
  brow.scale.set(0.95, 0.76, 1.0);
  g.add(brow);

  // Compact tucked ears flush along neck/shoulders (exact silhouette of real u Liotru)
  const earShape = new THREE.Shape();
  earShape.moveTo(0, 0.52);
  earShape.bezierCurveTo(0.36, 0.48, 0.44, 0.10, 0.34, -0.32);
  earShape.bezierCurveTo(0.24, -0.56, -0.05, -0.58, -0.16, -0.32);
  earShape.bezierCurveTo(-0.22, -0.04, -0.16, 0.42, 0, 0.52);
  const earGeo = new THREE.ExtrudeGeometry(earShape, {
    depth: 0.10,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  earGeo.center();
  for (const sz of [-1, 1]) {
    const ear = makeMesh(earGeo, basalt, 1.18, 2.02, sz * 0.62);
    ear.rotation.y = sz * 0.22;
    ear.rotation.z = -0.14;
    ear.rotation.x = sz * 0.10;
    g.add(ear);
  }

  // Authentic carved basalt eyes (monolithic sculpted brow & almond lid — NO cartoon white eyeballs!)
  for (const sz of [-1, 1]) {
    const browRidge = makeMesh(new THREE.SphereGeometry(0.11, 10, 8), basalt, 1.92, 2.22, sz * 0.46, false, true);
    browRidge.scale.set(1.1, 0.52, 0.72);
    g.add(browRidge);
    const carvedEye = makeMesh(new THREE.SphereGeometry(0.068, 10, 8), basaltDark, 1.98, 2.16, sz * 0.46, false, true);
    carvedEye.scale.set(1.0, 0.62, 0.68);
    g.add(carvedEye);
  }

  // 4. ICONIC UPWARD-CURLING TRUMPET TRUNK (exact graceful salute from Piazza del Duomo photo!)
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.04, 1.90, 0),
    new THREE.Vector3(2.48, 1.64, 0),
    new THREE.Vector3(2.98, 1.46, 0),
    new THREE.Vector3(3.46, 1.56, 0),
    new THREE.Vector3(3.74, 1.88, 0),
    new THREE.Vector3(3.64, 2.12, 0),
  ]);
  const trunkGeo = makeTaperedTubeGeometry(
    trunkCurve,
    28,
    14,
    (t) => 0.30 * (1 - 0.60 * t) + 0.022 * Math.sin(t * Math.PI * 10) * (1 - t * 0.4),
    true
  );
  g.add(makeMesh(trunkGeo, basalt, 0, 0, 0));

  // 5. Two Slender Curved White-Marble Tusks flanking the trunk
  for (const sz of [-1, 1]) {
    const tuskCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(2.02, 1.68, sz * 0.28),
      new THREE.Vector3(2.44, 1.64, sz * 0.36),
      new THREE.Vector3(2.88, 1.74, sz * 0.40),
      new THREE.Vector3(3.22, 1.96, sz * 0.37),
    ]);
    const tuskGeo = makeTaperedTubeGeometry(tuskCurve, 16, 10, (t) => 0.085 * (1 - 0.82 * t), true);
    g.add(makeMesh(tuskGeo, marble, 0, 0, 0));
  }

  // 6. Sculpted Tail tucked cleanly against hindquarters
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.74, 1.78, 0),
    new THREE.Vector3(-1.90, 1.42, 0),
    new THREE.Vector3(-1.86, 0.94, 0),
  ]);
  const tailGeo = makeTaperedTubeGeometry(tailCurve, 12, 8, (t) => 0.072 * (1 - 0.45 * t), true);
  g.add(makeMesh(tailGeo, basalt, 0, 0, 0));

  // 7. Draped Carved White-Marble Saddlecloth ("Gualdrappa") — exact pointed Baroque shield mantle from photo!
  const saddleTop = makeMesh(
    new THREE.CylinderGeometry(0.98, 0.98, 1.54, 24, 1, false, -Math.PI * 0.45, Math.PI * 0.90),
    marble,
    -0.10,
    1.84,
    0
  );
  saddleTop.rotation.z = Math.PI / 2;
  saddleTop.scale.set(1.0, 1.0, 0.94);
  g.add(saddleTop);

  // Sculpted tapered Baroque drapery shield hugging both flanks cleanly (single pointed central hem like photo!)
  const apronShape = new THREE.Shape();
  apronShape.moveTo(-0.74, 0.58);
  apronShape.lineTo(0.74, 0.58);
  apronShape.quadraticCurveTo(0.72, 0.02, 0.54, -0.46);
  apronShape.quadraticCurveTo(0.24, -0.66, 0.0, -0.82);
  apronShape.quadraticCurveTo(-0.24, -0.66, -0.54, -0.46);
  apronShape.quadraticCurveTo(-0.72, 0.02, -0.74, 0.58);
  const apronGeo = new THREE.ExtrudeGeometry(apronShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.028,
    bevelSegments: 2,
  });
  apronGeo.center();

  // Inner carved border relief frame on the marble gualdrappa
  const innerShieldShape = new THREE.Shape();
  innerShieldShape.moveTo(-0.56, 0.44);
  innerShieldShape.lineTo(0.56, 0.44);
  innerShieldShape.quadraticCurveTo(0.54, 0.0, 0.38, -0.34);
  innerShieldShape.quadraticCurveTo(0.18, -0.48, 0.0, -0.60);
  innerShieldShape.quadraticCurveTo(-0.18, -0.48, -0.38, -0.34);
  innerShieldShape.quadraticCurveTo(-0.54, 0.0, -0.56, 0.44);
  const innerShieldGeo = new THREE.ExtrudeGeometry(innerShieldShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  innerShieldGeo.center();

  for (const sz of [-1, 1]) {
    const apron = makeMesh(apronGeo, marble, -0.10, 1.92, sz * 0.89);
    apron.rotation.x = -sz * 0.08;
    g.add(apron);

    const innerPanel = makeMesh(innerShieldGeo, marbleTrim, -0.10, 1.93, sz * 0.94);
    innerPanel.rotation.x = -sz * 0.08;
    g.add(innerPanel);

    // Subtle carved Sant'Agata heraldic crest embossed at center of saddlecloth
    const crest = makeMesh(new THREE.CylinderGeometry(0.18, 0.16, 0.05, 14), gold, -0.10, 1.95, sz * 0.97);
    crest.rotation.x = Math.PI / 2;
    g.add(crest);
  }

  return g;
}

/**
 * Architectural Sicilian Baroque corner volute pilaster & carved marble cherub console
 * (reproduces the rich sculpted corner reliefs of Vaccarini's pedestal without stick-figure look).
 */
function makeBaroqueCornerConsole(
  marbleLight: THREE.Material,
  marbleShadow: THREE.Material
): THREE.Group {
  const g = new THREE.Group();

  // S-curved Baroque stone volute scroll console (ExtrudeGeometry along Y)
  const scrollShape = new THREE.Shape();
  scrollShape.moveTo(-0.22, 0.0);
  scrollShape.lineTo(0.22, 0.0);
  scrollShape.bezierCurveTo(0.28, 0.35, 0.16, 0.80, 0.24, 1.25);
  scrollShape.bezierCurveTo(0.30, 1.52, 0.26, 1.76, 0.14, 1.88);
  scrollShape.lineTo(-0.14, 1.88);
  scrollShape.bezierCurveTo(-0.26, 1.76, -0.30, 1.52, -0.24, 1.25);
  scrollShape.bezierCurveTo(-0.16, 0.80, -0.28, 0.35, -0.22, 0.0);
  const scrollGeo = new THREE.ExtrudeGeometry(scrollShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  scrollGeo.translate(0, 0, -0.17);
  g.add(makeMesh(scrollGeo, marbleLight, 0, 0, 0));

  // Upper & lower coiled Baroque acanthus volute rolls
  const upperVolute = makeMesh(new THREE.CylinderGeometry(0.18, 0.18, 0.44, 14), marbleShadow, 0, 1.66, 0.12);
  upperVolute.rotation.z = Math.PI / 2;
  g.add(upperVolute);
  const lowerVolute = makeMesh(new THREE.CylinderGeometry(0.22, 0.22, 0.48, 14), marbleShadow, 0, 0.22, 0.14);
  lowerVolute.rotation.z = Math.PI / 2;
  g.add(lowerVolute);

  // Carved marble drapery relief & sculpted Baroque cherub/river-god bust nestled into the volute
  const drapery = makeMesh(new THREE.SphereGeometry(0.26, 12, 10), marbleLight, 0, 0.88, 0.16);
  drapery.scale.set(0.92, 1.55, 0.62);
  g.add(drapery);
  // Subtle sculpted cherub head & wings nestled under the upper cornice scroll
  const bustHead = makeMesh(new THREE.SphereGeometry(0.135, 12, 10), marbleLight, 0, 1.32, 0.22);
  bustHead.scale.set(0.95, 1.05, 0.85);
  g.add(bustHead);
  for (const sx of [-1, 1]) {
    const wing = makeMesh(new THREE.SphereGeometry(0.14, 10, 8), marbleShadow, sx * 0.18, 1.24, 0.14);
    wing.scale.set(1.15, 0.62, 0.35);
    wing.rotation.z = sx * 0.42;
    g.add(wing);
  }

  return g;
}

/**
 * Complete hero rebuild of Fontana dell'Elefante ("u Liotru") matching the real
 * Piazza del Duomo monument:
 *  - 4 concentric dark Etna volcanic basalt circular steps (r = 5.45 -> 4.14)
 *  - Vaccarini molded cream-marble Baroque circular basin (LatheGeometry) + turquoise water & 4 spouting jets
 *  - Tall richly sculpted marble pedestal with Baroque corner volute consoles, arched reliefs & carved scallop bowls
 *  - Lit volcanic basalt elephant facing +X (Cattedrale) with upward-curling trunk, white tusks & marble gualdrappa
 *  - Octagonal rosy-grey Syene granite Egyptian obelisk topped by golden globe, palm/lily spray, tablet & cross
 */
export function makeFontanaElefanteHero(): THREE.Group {
  const g = new THREE.Group();
  const marble = getWeatheredMarbleMat();
  const marbleLight = getCarvedMarbleLightMat();
  const marbleShadow = getCarvedMarbleShadowMat();
  const basaltStep = getBasaltStepMat();
  const obeliskMat = getSyeneObeliskMat();

  const gold = new THREE.MeshStandardMaterial({
    color: 0xdcb44e,
    roughness: 0.30,
    metalness: 0.78,
    emissive: 0x45340b,
    emissiveIntensity: 0.22,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x56b9cc,
    roughness: 0.12,
    metalness: 0.14,
    transparent: true,
    opacity: 0.86,
    emissive: 0x164452,
    emissiveIntensity: 0.32,
  });
  const jetMat = new THREE.MeshStandardMaterial({
    color: 0xdff6fa,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.64,
    emissive: 0x72b6c4,
    emissiveIntensity: 0.32,
  });
  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xeef8fa,
    roughness: 0.4,
    transparent: true,
    opacity: 0.48,
  });
  const wetBasaltFloor = new THREE.MeshStandardMaterial({
    color: 0x263238,
    roughness: 0.35,
    metalness: 0.1,
  });

  /* ── 0. Iconic 4-Lobed White Sicilian Limestone Star Apron & Diagonal Globe Bollards ── */
  {
    const apronLimestone = new THREE.MeshStandardMaterial({
      color: 0xe6dfd0,
      roughness: 0.78,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const apronRimLava = new THREE.MeshStandardMaterial({
      color: 0x3b3f46,
      roughness: 0.84,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const apronIron = new THREE.MeshStandardMaterial({ color: 0x2a2f34, roughness: 0.45, metalness: 0.62 });
    const apronGlobe = new THREE.MeshStandardMaterial({
      color: 0xfff4d8,
      roughness: 0.28,
      emissive: 0xffd782,
      emissiveIntensity: 0.9,
    });

    // Build crisp 4-lobed star silhouette in XY -> rotate -PI/2 into XZ
    const makeStarApronShape = (baseR: number, lobeBoost: number) => {
      const sh = new THREE.Shape();
      const segs = 96;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        // Peak radial lobes at the 4 diagonal 45-deg corners (PI/4, 3PI/4, 5PI/4, 7PI/4)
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

    // Inner inlaid lava compass collar around the first basalt step
    const collarGeo = new THREE.RingGeometry(5.52, 6.08, 48);
    collarGeo.rotateX(-Math.PI / 2);
    g.add(makeMesh(collarGeo, apronRimLava, 0, 0.026, 0, false, true));

    // 4 diagonal carved stone & cast-iron globe pedestals at each star lobe tip
    for (let k = 0; k < 4; k++) {
      const ang = (k + 0.5) * (Math.PI / 2);
      const rBoll = 10.45;
      const bx = Math.cos(ang) * rBoll;
      const bz = Math.sin(ang) * rBoll;
      g.add(makeMesh(new THREE.CylinderGeometry(0.62, 0.72, 0.24, 16), apronRimLava, bx, 0.12, bz));
      g.add(makeMesh(new THREE.CylinderGeometry(0.16, 0.24, 1.45, 10), apronIron, bx, 0.96, bz));
      g.add(makeMesh(new THREE.SphereGeometry(0.24, 12, 10), apronGlobe, bx, 1.82, bz, false, false));
    }
  }

  /* ── 1. Four Concentric Circular Dark Volcanic Basalt Steps (y = 0 .. 0.88) ── */
  const stepSpecs: [number, number, number][] = [
    [5.45, 0.00, 0.22],
    [5.02, 0.22, 0.22],
    [4.58, 0.44, 0.22],
    [4.14, 0.66, 0.22],
  ];
  const stepLipMat = new THREE.MeshStandardMaterial({ color: 0x5c6068, roughness: 0.72 });
  for (const [r, y0, h] of stepSpecs) {
    g.add(makeMesh(new THREE.CylinderGeometry(r - 0.03, r, h, 48), basaltStep, 0, y0 + h / 2, 0));
    const lip = makeMesh(new THREE.TorusGeometry(r - 0.02, 0.025, 6, 48), stepLipMat, 0, y0 + h - 0.02, 0, false, true);
    lip.rotation.x = Math.PI / 2;
    g.add(lip);
  }

  /* ── 2. Molded Vaccarini Cream-Marble Circular Baroque Basin (y = 0.88 .. 1.94) ── */
  const basinY = 0.88;
  const basinProfile = [
    new THREE.Vector2(3.38, 0.00),
    new THREE.Vector2(3.92, 0.00),
    new THREE.Vector2(3.96, 0.10),
    new THREE.Vector2(3.84, 0.18),
    new THREE.Vector2(3.72, 0.36),
    new THREE.Vector2(3.88, 0.66),
    new THREE.Vector2(3.82, 0.84),
    new THREE.Vector2(4.02, 0.95),
    new THREE.Vector2(3.98, 1.06),
    new THREE.Vector2(3.52, 1.06),
    new THREE.Vector2(3.46, 0.96),
    new THREE.Vector2(3.44, 0.16),
    new THREE.Vector2(3.38, 0.16),
  ];
  g.add(makeMesh(new THREE.LatheGeometry(basinProfile, 56), marble, 0, basinY, 0));

  g.add(makeMesh(new THREE.CylinderGeometry(3.45, 3.45, 0.08, 40), wetBasaltFloor, 0, basinY + 0.16, 0, false, true));
  g.add(makeMesh(new THREE.CylinderGeometry(3.46, 3.46, 0.06, 48), waterMat, 0, basinY + 0.86, 0, false, true));

  /* ── 3. Richly Sculpted Baroque Pedestal (y = 1.65 .. 4.72) ── */
  const plinthProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(2.45, 0.0),
    new THREE.Vector2(2.45, 0.24),
    new THREE.Vector2(2.26, 0.36),
    new THREE.Vector2(2.14, 0.56),
    new THREE.Vector2(1.96, 0.70),
    new THREE.Vector2(0.0, 0.70),
  ];
  const plinth = makeMesh(new THREE.LatheGeometry(plinthProfile, 8), marble, 0, 1.65, 0);
  plinth.rotation.y = Math.PI / 8;
  g.add(plinth);

  // Main central Baroque marble shaft
  g.add(makeMesh(new THREE.BoxGeometry(2.68, 2.02, 2.68), marble, 0, 3.30, 0));

  // Four diagonal corner Baroque volute consoles with carved cherub/scrollwork reliefs
  for (const [cx, cz] of [
    [1.24, 1.24],
    [1.24, -1.24],
    [-1.24, 1.24],
    [-1.24, -1.24],
  ]) {
    const pil = makeMesh(new THREE.BoxGeometry(0.62, 2.04, 0.62), marbleLight, cx, 3.32, cz);
    pil.rotation.y = Math.PI / 4;
    g.add(pil);

    const ang = Math.atan2(cx, cz);
    const consoleGrp = makeBaroqueCornerConsole(marbleLight, marbleShadow);
    consoleGrp.position.set(cx * 1.16, 2.34, cz * 1.16);
    consoleGrp.rotation.y = ang;
    g.add(consoleGrp);
  }

  // Front-facing arched Baroque relief tablet geometry (properly aligned in XY plane -> extrudes cleanly along +Z!)
  const archPanelShape = new THREE.Shape();
  archPanelShape.moveTo(-0.74, 0);
  archPanelShape.lineTo(0.74, 0);
  archPanelShape.lineTo(0.74, 1.04);
  archPanelShape.absarc(0, 1.04, 0.74, 0, Math.PI, false);
  archPanelShape.closePath();
  const archPanelGeo = new THREE.ExtrudeGeometry(archPanelShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 2,
  });

  // Properly oriented outward-projecting carved scallop shell basin (half-bowl facing +Z with thick molded lip!)
  const shellProfile = [
    new THREE.Vector2(0.02, 0.00),
    new THREE.Vector2(0.24, 0.05),
    new THREE.Vector2(0.56, 0.16),
    new THREE.Vector2(0.78, 0.34),
    new THREE.Vector2(0.86, 0.44),
    new THREE.Vector2(0.76, 0.46),
    new THREE.Vector2(0.54, 0.28),
    new THREE.Vector2(0.02, 0.20),
  ];
  // Lathe phi=0 is +X, phi=PI/2 is +Z, phi=PI is -X -> phiStart=0, phiLength=PI projects symmetrically toward +Z!
  const shellGeo = new THREE.LatheGeometry(shellProfile, 18, 0, Math.PI);

  for (const rotY of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
    const faceGrp = new THREE.Group();
    faceGrp.rotation.y = rotY;

    // Symmetrical front-facing arched Baroque relief panel & carved pediment eyebrow
    faceGrp.add(makeMesh(archPanelGeo, marbleLight, 0, 2.84, 1.32));

    // Recessed inner relief plaque & sculpted classical river-god medallion inside the arch
    const innerMedallion = makeMesh(new THREE.SphereGeometry(0.46, 16, 12), marbleShadow, 0, 3.62, 1.46);
    innerMedallion.scale.set(1.12, 0.92, 0.34);
    faceGrp.add(innerMedallion);
    const reliefBust = makeMesh(new THREE.SphereGeometry(0.28, 12, 10), marbleLight, 0, 3.64, 1.54);
    reliefBust.scale.set(1.0, 1.15, 0.46);
    faceGrp.add(reliefBust);

    // Molded Baroque semicircular eyebrow arch crowning the relief
    const browArc = makeMesh(new THREE.TorusGeometry(0.78, 0.105, 8, 20, Math.PI), marble, 0, 3.88, 1.44);
    faceGrp.add(browArc);

    // Outward-projecting carved scallop shell bowl (+Z!) + sculpted stone support bracket beneath
    const shell = makeMesh(shellGeo, marbleLight, 0, 2.74, 1.36);
    // Flip lathe +Z orientation explicitly: LatheGenerator uses x = r*sin(phi), z = r*cos(phi) -> rotateY(-PI/2) aligns arc to +Z!
    shell.rotation.y = -Math.PI / 2;
    faceGrp.add(shell);

    // Molded shell support corbel underneath the bowl
    const corbel = makeMesh(new THREE.SphereGeometry(0.38, 12, 10), marbleShadow, 0, 2.66, 1.54);
    corbel.scale.set(1.1, 0.85, 0.95);
    faceGrp.add(corbel);

    // Water surface inside the projecting shell bowl + graceful parabolic water jet into the main basin
    const shellWaterGeo = new THREE.CircleGeometry(0.72, 16, 0, Math.PI);
    shellWaterGeo.rotateX(-Math.PI / 2);
    // CircleGeometry 0..PI in XY after rotateX(-PI/2) points to -Z, so rotateY(Math.PI) aligns half-disc to +Z!
    const shellWater = makeMesh(shellWaterGeo, waterMat, 0, 3.12, 1.38, false, false);
    shellWater.rotation.y = Math.PI;
    faceGrp.add(shellWater);

    const jetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 3.10, 2.16),
      new THREE.Vector3(0, 2.88, 2.54),
      new THREE.Vector3(0, 2.40, 2.82),
      new THREE.Vector3(0, basinY + 0.86, 2.96),
    ]);
    faceGrp.add(makeMesh(new THREE.TubeGeometry(jetCurve, 14, 0.042, 7, false), jetMat, 0, 0, 0, false, false));

    const splash = makeMesh(new THREE.RingGeometry(0.10, 0.32, 16), foamMat, 0, basinY + 0.90, 2.96, false, false);
    splash.rotation.x = -Math.PI / 2;
    faceGrp.add(splash);

    // Delicate flanking secondary water jets
    for (const sx of [-0.46, 0.46]) {
      const sideJetCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, 2.88, 1.92),
        new THREE.Vector3(sx * 1.15, 2.42, 2.38),
        new THREE.Vector3(sx * 1.22, basinY + 0.86, 2.60),
      ]);
      faceGrp.add(makeMesh(new THREE.TubeGeometry(sideJetCurve, 10, 0.025, 6, false), jetMat, 0, 0, 0, false, false));
    }

    g.add(faceGrp);
  }

  // Bold overhanging Vaccarini double-molded Baroque cornice cap supporting u Liotru (y = 4.26 .. 4.72)
  const capProfile = [
    new THREE.Vector2(0.0, 0.00),
    new THREE.Vector2(1.98, 0.00),
    new THREE.Vector2(2.26, 0.14),
    new THREE.Vector2(2.44, 0.28),
    new THREE.Vector2(2.40, 0.40),
    new THREE.Vector2(2.12, 0.46),
    new THREE.Vector2(0.0, 0.46),
  ];
  const cornice = makeMesh(new THREE.LatheGeometry(capProfile, 8), marbleLight, 0, 4.26, 0);
  cornice.rotation.y = Math.PI / 8;
  g.add(cornice);

  /* ── 4. Volcanic Basalt Elephant ("u Liotru") facing +X (Cattedrale di Sant'Agata) ── */
  const ele = makeSculptedLiotruElephant();
  ele.scale.setScalar(1.06);
  ele.position.set(-0.20, 4.70, 0);
  g.add(ele);

  /* ── 5. Rosy Syene Granite Egyptian Obelisk & Gilded Sant'Agata Crown (y = 7.36 .. 13.70) ── */
  const obX = -0.31;
  const obBaseY = 7.36;

  g.add(makeMesh(new THREE.BoxGeometry(1.16, 0.24, 1.16), marbleLight, obX, obBaseY + 0.12, 0));
  g.add(makeMesh(new THREE.BoxGeometry(0.94, 0.28, 0.94), marble, obX, obBaseY + 0.38, 0));
  g.add(makeMesh(new THREE.BoxGeometry(0.82, 0.12, 0.82), marbleLight, obX, obBaseY + 0.58, 0));

  const shaftStartY = obBaseY + 0.64;
  const shaftH = 4.45;
  const obeliskShaft = makeMesh(
    new THREE.CylinderGeometry(0.27, 0.43, shaftH, 8),
    obeliskMat,
    obX,
    shaftStartY + shaftH / 2,
    0
  );
  obeliskShaft.rotation.y = Math.PI / 8;
  g.add(obeliskShaft);

  const tipH = 0.46;
  const tipY = shaftStartY + shaftH;
  const obeliskTip = makeMesh(
    new THREE.ConeGeometry(0.27, tipH, 8),
    new THREE.MeshStandardMaterial({ color: 0xb69082, roughness: 0.56 }),
    obX,
    tipY + tipH / 2,
    0
  );
  obeliskTip.rotation.y = Math.PI / 8;
  g.add(obeliskTip);

  const finialY = tipY + tipH;
  g.add(makeMesh(new THREE.CylinderGeometry(0.14, 0.19, 0.16, 12), gold, obX, finialY + 0.08, 0));
  g.add(makeMesh(new THREE.SphereGeometry(0.32, 16, 12), gold, obX, finialY + 0.44, 0));

  for (const side of [-1, 1]) {
    const frondCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(obX, finialY + 0.44, 0),
      new THREE.Vector3(obX + side * 0.28, finialY + 0.82, 0),
      new THREE.Vector3(obX + side * 0.46, finialY + 1.24, 0),
      new THREE.Vector3(obX + side * 0.52, finialY + 1.56, 0),
    ]);
    g.add(makeMesh(new THREE.TubeGeometry(frondCurve, 12, 0.032, 6, false), gold, 0, 0, 0));
    for (let k = 0; k < 4; k++) {
      const f = 0.35 + k * 0.18;
      const pt = frondCurve.getPoint(f);
      const blade = makeMesh(new THREE.ConeGeometry(0.055, 0.34, 5), gold, pt.x + side * 0.07, pt.y + 0.05, 0, false, false);
      blade.rotation.z = -side * (0.45 + k * 0.14);
      g.add(blade);
    }
  }

  g.add(makeMesh(new THREE.BoxGeometry(0.46, 0.36, 0.06), gold, obX, finialY + 0.94, 0));
  g.add(makeMesh(new THREE.BoxGeometry(0.075, 0.96, 0.075), gold, obX, finialY + 1.54, 0));
  g.add(makeMesh(new THREE.BoxGeometry(0.48, 0.075, 0.075), gold, obX, finialY + 1.72, 0));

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
  g.add(makeMesh(new THREE.LatheGeometry(baseProfile, 12), iron, 0, 0, 0));

  g.add(makeMesh(new THREE.CylinderGeometry(0.064, 0.118, 5.4, 12), iron, 0, 1.94 + 2.7, 0));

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
  const ringGeo = new THREE.RingGeometry(5.46, 5.92, 48);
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

  // Diagonal architectural lava-stone ribs connecting the fountain collar to the 4 square corners (exact foreground diagonal bands in photo!)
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
