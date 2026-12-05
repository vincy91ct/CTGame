import * as THREE from 'three';
import { mulberry32 } from '../../utils';
import type { OrientedAABB, Point2D } from '../orientedFrame';
import {
  GIARDINETTO_NORD_POLYGON,
  GIARDINETTO_NORD_Y,
  PIAZZA_MARTIRI_PERIMETER_PALAZZI,
  type MartiriPalazzoStyle,
  type MartiriPerimeterPalazzoSpec,
} from './piazzaMartiriLayout';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

/**
 * 1:1 Architectural Builder for the Historic Perimeter Palazzi of Piazza dei Martiri
 * (Via Vittorio Emanuele II north & south corners, B&B Oriental Palace at Via Gravina /
 * Via Rabbordone, Caffè Costa NE block, Via Dusmet 4-story yellow & pink corner palazzi)
 * plus the triangular landscaped Giardinetto Nord pocket park.
 *
 * All facades use high-resolution procedural PBR canvas textures (volcanic lava plaster,
 * Siracusa limestone frames, shuttered French doors, ground-floor arched storefronts,
 * Sicilian terracotta coppi roofs) and tight perimeter colliders with zero road intrusion.
 */

interface PerimeterMats {
  facades: Record<MartiriPalazzoStyle, THREE.MeshStandardMaterial>;
  terracottaRoof: THREE.MeshStandardMaterial;
  flatRoof: THREE.MeshStandardMaterial;
  limestone: THREE.MeshStandardMaterial;
  darkBasalt: THREE.MeshStandardMaterial;
  wroughtIron: THREE.MeshStandardMaterial;
  awningCream: THREE.MeshStandardMaterial;
  awningGreen: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  paving: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  foliage: THREE.MeshStandardMaterial;
  palmBark: THREE.MeshStandardMaterial;
  palmFrond: THREE.MeshStandardMaterial;
  lampPole: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshStandardMaterial;
  evCharger: THREE.MeshStandardMaterial;
  whiteLine: THREE.MeshStandardMaterial;
}

function makeCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repX = 1,
  repY = 1,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSignTexture(text: string, bg: string, fg: string, border: string): THREE.CanvasTexture {
  return makeCanvasTex(512, 96, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = fg;
    ctx.font = '700 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2);
  });
}

function makePalazzoFacadeTexture(style: MartiriPalazzoStyle): THREE.CanvasTexture {
  const palette: Record<
    MartiriPalazzoStyle,
    {
      wall: string;
      base: string;
      trim: string;
      shutter: string;
      glass: string;
      warmGlow: string;
      cornice: string;
      rows: number;
      cols: number;
      seed: number;
    }
  > = {
    // Dark lava-stone Baroque plaster with crisp Siracusa white limestone window frames (Suites&Rooms NW)
    dark_lava_baroque: {
      wall: '#6e6560',
      base: '#4a4644',
      trim: '#ebe3d5',
      shutter: '#383d3e',
      glass: '#26313a',
      warmGlow: '#e8c488',
      cornice: '#dfd6c5',
      rows: 4,
      cols: 5,
      seed: 411,
    },
    // Warm cream/ochre historic corner palazzo (Gelateria Pellegrino SW)
    cream_ochre_corner: {
      wall: '#dfd0b4',
      base: '#9b8d79',
      trim: '#f3eadb',
      shutter: '#53624d',
      glass: '#25323c',
      warmGlow: '#f2cc8c',
      cornice: '#ebe1cf',
      rows: 4,
      cols: 4,
      seed: 419,
    },
    // Grand 4-story cream & volcanic stone neoclassical palazzo (B&B Oriental Palace)
    oriental_neoclassical: {
      wall: '#d8cbb3',
      base: '#5a5652',
      trim: '#f1e9dc',
      shutter: '#3f4b44',
      glass: '#232f3a',
      warmGlow: '#f0cc90',
      cornice: '#e8dfd0',
      rows: 5,
      cols: 5,
      seed: 431,
    },
    // Contemporary / neoclassical cream corner block with café ground floor (Caffè Costa)
    cafe_corner_modern: {
      wall: '#dcd4c6',
      base: '#3c3a39',
      trim: '#ede6d8',
      shutter: '#455159',
      glass: '#20303b',
      warmGlow: '#f4d396',
      cornice: '#e6dfd1',
      rows: 5,
      cols: 5,
      seed: 443,
    },
    // Iconic 4-story pale yellow/ochre neoclassical Via Dusmet corner palazzo (Street View image_eb33d458.png)
    dusmet_yellow: {
      wall: '#dfd1a4',
      base: '#b4a585',
      trim: '#f2ebd7',
      shutter: '#32483c',
      glass: '#223039',
      warmGlow: '#efd091',
      cornice: '#c7b88d',
      rows: 5,
      cols: 4,
      seed: 457,
    },
    // Adjacent 4-story pink/peach historic Via Dusmet palazzo (Street View image_eb33d458.png)
    dusmet_pink: {
      wall: '#d9b5ae',
      base: '#9f8782',
      trim: '#f0e6de',
      shutter: '#3d464a',
      glass: '#24313b',
      warmGlow: '#f2c88e',
      cornice: '#e8dad2',
      rows: 5,
      cols: 4,
      seed: 467,
    },
  };

  const p = palette[style];
  const rng = mulberry32(p.seed);

  return makeCanvasTex(512, 512, (ctx, w, h) => {
    // Upper plaster wall
    ctx.fillStyle = p.wall;
    ctx.fillRect(0, 0, w, h);

    // Subtle weathered Mediterranean plaster mottling
    for (let i = 0; i < 950; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const a = 0.03 + rng() * 0.045;
      ctx.fillStyle = rng() > 0.5 ? `rgba(255,250,240,${a})` : `rgba(40,34,30,${a})`;
      ctx.fillRect(gx, gy, 5 + rng() * 14, 4 + rng() * 10);
    }

    const rowH = h / p.rows;
    // Ground-floor volcanic stone / rusticated ashlar plinth
    ctx.fillStyle = p.base;
    ctx.fillRect(0, h - rowH, w, rowH);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    for (let y = h - rowH + 14; y < h; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Stringcourse limestone moldings between floors & top cornice
    ctx.fillStyle = p.cornice;
    ctx.fillRect(0, 0, w, 16);
    ctx.fillStyle = 'rgba(25,22,18,0.22)';
    ctx.fillRect(0, 16, w, 5);
    for (let r = 1; r < p.rows; r++) {
      const y = r * rowH;
      ctx.fillStyle = p.trim;
      ctx.fillRect(0, y - 4, w, 7);
      ctx.fillStyle = 'rgba(25,22,18,0.16)';
      ctx.fillRect(0, y + 3, w, 3);
    }

    // Vertical Baroque / neoclassical pilasters
    const colW = w / p.cols;
    for (let c = 0; c <= p.cols; c++) {
      const px = c * colW;
      ctx.fillStyle = p.trim;
      ctx.fillRect(px - 6, 16, 12, h - rowH - 16);
      ctx.fillStyle = 'rgba(30,26,22,0.14)';
      ctx.fillRect(px + 6, 16, 3, h - rowH - 16);
    }

    // Upper-floor shuttered French doors with Siracusa limestone pediments & wrought-iron balconies
    for (let r = 0; r < p.rows - 1; r++) {
      const ry = r * rowH;
      for (let c = 0; c < p.cols; c++) {
        const cx = (c + 0.5) * colW;
        const winW = colW * 0.44;
        const winH = rowH * 0.64;
        const wx = cx - winW * 0.5;
        const wy = ry + rowH * 0.2;

        // Crisp Siracusa limestone surround & pediment
        ctx.fillStyle = p.trim;
        ctx.fillRect(wx - 7, wy - 8, winW + 14, winH + 12);
        ctx.fillRect(wx - 11, wy - 13, winW + 22, 6);

        // Dark recessed French door glass (some subtly warm-lit)
        const lit = rng() > 0.72;
        ctx.fillStyle = lit ? p.warmGlow : p.glass;
        ctx.fillRect(wx, wy, winW, winH);

        // Louvered Sicilian shutters on both flanks
        ctx.fillStyle = p.shutter;
        ctx.fillRect(wx - 4, wy, winW * 0.2, winH);
        ctx.fillRect(wx + winW * 0.8 + 4, wy, winW * 0.2, winH);

        // Mullion crossbars
        ctx.strokeStyle = p.trim;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, wy);
        ctx.lineTo(cx, wy + winH);
        ctx.moveTo(wx, wy + winH * 0.42);
        ctx.lineTo(wx + winW, wy + winH * 0.42);
        ctx.stroke();

        // Balcony slab & black wrought-iron railing bar
        ctx.fillStyle = p.trim;
        ctx.fillRect(wx - 12, wy + winH + 2, winW + 24, 6);
        ctx.strokeStyle = '#1e2226';
        ctx.lineWidth = 2;
        ctx.strokeRect(wx - 10, wy + winH - 18, winW + 20, 20);
      }
    }

    // Ground-floor arched portals & commercial shopfronts
    const gy = h - rowH;
    for (let c = 0; c < p.cols; c++) {
      const cx = (c + 0.5) * colW;
      const archW = colW * 0.56;
      const archH = rowH * 0.78;
      const ax = cx - archW * 0.5;
      const ay = gy + rowH - archH;

      // Limestone arch surround
      ctx.fillStyle = p.trim;
      ctx.beginPath();
      ctx.arc(cx, ay + archW * 0.42, archW * 0.56, Math.PI, 0);
      ctx.lineTo(ax + archW + 5, h);
      ctx.lineTo(ax - 5, h);
      ctx.closePath();
      ctx.fill();

      // Shopfront interior / warm storefront glow
      ctx.fillStyle = c % 2 === 0 ? '#2b2c30' : '#4a3d2b';
      ctx.beginPath();
      ctx.arc(cx, ay + archW * 0.42, archW * 0.47, Math.PI, 0);
      ctx.lineTo(ax + archW - 2, h);
      ctx.lineTo(ax + 2, h);
      ctx.closePath();
      ctx.fill();

      // Warm lit display window glass
      ctx.fillStyle = 'rgba(246, 208, 134, 0.36)';
      ctx.fillRect(ax + 6, ay + archW * 0.42, archW - 12, h - (ay + archW * 0.42) - 8);
    }
  });
}

function createPerimeterMaterials(): PerimeterMats {
  const styles: MartiriPalazzoStyle[] = [
    'dark_lava_baroque',
    'cream_ochre_corner',
    'oriental_neoclassical',
    'cafe_corner_modern',
    'dusmet_yellow',
    'dusmet_pink',
  ];
  const facades = {} as Record<MartiriPalazzoStyle, THREE.MeshStandardMaterial>;
  for (const s of styles) {
    facades[s] = new THREE.MeshStandardMaterial({
      map: makePalazzoFacadeTexture(s),
      roughness: 0.78,
      metalness: 0.04,
    });
  }

  // Sicilian terracotta coppi roof tile texture
  const roofTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#a85a3a';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(7717);
      const cols = 14;
      const rows = 10;
      const cw = w / cols;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const rCol = 152 + Math.floor(rng() * 48);
          const gCol = 78 + Math.floor(rng() * 34);
          const bCol = 48 + Math.floor(rng() * 24);
          ctx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
          ctx.fillRect(c * cw + 1, r * rh + 1, cw - 2, rh - 2);
          ctx.fillStyle = 'rgba(30,15,10,0.25)';
          ctx.fillRect(c * cw, r * rh, 2, rh);
        }
      }
    },
    0.22,
    0.22,
  );

  // Mediterranean sunlit park lawn
  const grassTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#4c7938';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(9441);
      for (let i = 0; i < 3200; i++) {
        const g = 102 + Math.floor(rng() * 48);
        ctx.fillStyle = `rgb(${Math.floor(g * 0.64)},${g},${Math.floor(g * 0.42)})`;
        ctx.fillRect(rng() * w, rng() * h, 2.2, 2.4);
      }
    },
    0.16,
    0.16,
  );

  // Dark volcanic basalt sidewalk
  const pavingTex = makeCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#5a6066';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(9463);
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 6; c++) {
          const v = 86 + Math.floor(rng() * 22);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
          ctx.fillRect(c * (w / 6) + 2, r * (h / 6) + 2, w / 6 - 4, h / 6 - 4);
        }
      }
    },
    0.25,
    0.25,
  );

  return {
    facades,
    terracottaRoof: new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.86, metalness: 0.03 }),
    flatRoof: new THREE.MeshStandardMaterial({ color: 0xbcb3a6, roughness: 0.88, metalness: 0.04 }),
    limestone: new THREE.MeshStandardMaterial({ color: 0xebe2d2, roughness: 0.68, metalness: 0.04 }),
    darkBasalt: new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.86, metalness: 0.08 }),
    wroughtIron: new THREE.MeshStandardMaterial({ color: 0x20252a, roughness: 0.42, metalness: 0.78 }),
    awningCream: new THREE.MeshStandardMaterial({ color: 0xf1e8d6, roughness: 0.84, metalness: 0.02 }),
    awningGreen: new THREE.MeshStandardMaterial({ color: 0x274c37, roughness: 0.84, metalness: 0.02 }),
    grass: new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0.02 }),
    paving: new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.82, metalness: 0.05 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x5c4736, roughness: 0.92, metalness: 0.02 }),
    foliage: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.02 }),
    palmBark: new THREE.MeshStandardMaterial({ color: 0x705944, roughness: 0.94, metalness: 0.02 }),
    palmFrond: new THREE.MeshStandardMaterial({ color: 0x457435, roughness: 0.8, metalness: 0.03, side: THREE.DoubleSide }),
    lampPole: new THREE.MeshStandardMaterial({ color: 0x353c42, roughness: 0.42, metalness: 0.72 }),
    lampGlow: new THREE.MeshStandardMaterial({
      color: 0xfff3d8,
      emissive: new THREE.Color(0xffdfa6),
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
    evCharger: new THREE.MeshStandardMaterial({ color: 0x2ca260, roughness: 0.35, metalness: 0.35 }),
    whiteLine: new THREE.MeshStandardMaterial({
      color: 0xebede8,
      roughness: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  };
}

function extrudeWorldPolygon(poly: readonly Point2D[], depthY: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(poly[0][0], -poly[0][1]);
  for (let i = 1; i < poly.length; i++) {
    shape.lineTo(poly[i][0], -poly[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: depthY, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Builds a bespoke 1:1 Catanese palazzo along its exact world polygon with
 * true UV-mapped facade panels, volcanic stone base plinth, projecting Siracusa
 * limestone cornice, 3D wrought-iron balconies along every street-facing wall,
 * ground-floor awnings & storefront signs, and either a pitched terracotta roof
 * or neoclassic balustraded rooftop terrace.
 */
function buildHistoricPalazzo(
  parent: THREE.Object3D,
  spec: MartiriPerimeterPalazzoSpec,
  M: PerimeterMats,
  colliders: OrientedAABB[],
): void {
  const g = new THREE.Group();
  g.name = `Palazzo_${spec.id}`;
  const poly = spec.polygon;

  // Bounding box & centroid for roof & tight OBB collider
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [px, pz] of poly) {
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (pz < minZ) minZ = pz;
    if (pz > maxZ) maxZ = pz;
  }
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;

  // 1. Solid inner structural masonry core (inset 0.12 m so textured perimeter panels render zero z-fighting)
  const coreGeo = extrudeWorldPolygon(poly, spec.height);
  const coreMesh = new THREE.Mesh(coreGeo, M.flatRoof);
  coreMesh.castShadow = true;
  coreMesh.receiveShadow = true;
  g.add(coreMesh);

  // 2. Crisp UV-mapped architectural facade walls along each polygon edge + 3D balconies & cornice
  const facadeMat = M.facades[spec.style];
  const basePlinthH = 0.72;
  const corniceY = spec.height;
  const storyH = (spec.height - 3.9) / Math.max(1, spec.upperFloors);

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const edgeLen = Math.hypot(dx, dz);
    if (edgeLen < 1.2) continue;

    // Outward normal (ensure pointing away from polygon centroid)
    let nx = dz / edgeLen;
    let nz = -dx / edgeLen;
    const mx = (a[0] + b[0]) * 0.5;
    const mz = (a[1] + b[1]) * 0.5;
    if (nx * (mx - cx) + nz * (mz - cz) < 0) {
      nx = -nx;
      nz = -nz;
    }
    const wallYaw = Math.atan2(nx, nz);

    // Clone material repeat slightly so windows maintain real ~3.4 m bay spacing
    const bays = Math.max(1, Math.round(edgeLen / 13.5));
    const wallGeo = new THREE.PlaneGeometry(edgeLen + 0.08, spec.height);
    const uvAttr = wallGeo.attributes.uv;
    for (let k = 0; k < uvAttr.count; k++) {
      uvAttr.setX(k, uvAttr.getX(k) * bays);
    }
    const wall = new THREE.Mesh(wallGeo, facadeMat);
    wall.position.set(mx + nx * 0.08, spec.height * 0.5, mz + nz * 0.08);
    wall.rotation.y = wallYaw;
    wall.castShadow = true;
    wall.receiveShadow = true;
    g.add(wall);

    // Volcanic basalt sidewalk plinth strip along bottom of wall
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(edgeLen + 0.2, basePlinthH, 0.28), M.darkBasalt);
    plinth.position.set(mx + nx * 0.14, basePlinthH * 0.5, mz + nz * 0.14);
    plinth.rotation.y = wallYaw;
    plinth.receiveShadow = true;
    g.add(plinth);

    // Projecting Siracusa limestone upper entablature cornice
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(edgeLen + 0.55, 0.48, 0.65), M.limestone);
    cornice.position.set(mx + nx * 0.28, corniceY - 0.12, mz + nz * 0.28);
    cornice.rotation.y = wallYaw;
    cornice.castShadow = true;
    g.add(cornice);

    // Rooftop parapet wall for flat-roofed neoclassical palazzi
    if (!spec.pitchedRoof) {
      const parapet = new THREE.Mesh(new THREE.BoxGeometry(edgeLen + 0.25, 0.92, 0.32), M.limestone);
      parapet.position.set(mx + nx * 0.06, corniceY + 0.54, mz + nz * 0.06);
      parapet.rotation.y = wallYaw;
      g.add(parapet);
    }

    // Check if this wall faces the main piazza / street front for 3D projecting balconies & awnings
    const isMainFront =
      (spec.primaryFacing === 'east' && nx > 0.55) ||
      (spec.primaryFacing === 'south' && nz > 0.55) ||
      (spec.primaryFacing === 'southeast' && nx + nz > 0.55) ||
      (spec.primaryFacing === 'northeast' && nx - nz > 0.55);

    if (isMainFront || (nx > 0.35 || nz > 0.35)) {
      const balCount = Math.max(2, Math.floor(edgeLen / 5.4));
      for (let f = 0; f < Math.min(spec.upperFloors, 3); f++) {
        const by = 4.15 + f * storyH;
        for (let j = 0; j < balCount; j++) {
          const t = (j + 0.5) / balCount;
          const bx = a[0] + dx * t + nx * 0.46;
          const bz = a[1] + dz * t + nz * 0.46;
          // Limestone balcony slab + brackets
          const slab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 0.78), M.limestone);
          slab.position.set(bx, by, bz);
          slab.rotation.y = wallYaw;
          slab.castShadow = true;
          g.add(slab);
          // Wrought-iron balustrade front & side rails
          const rail = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.88, 0.06), M.wroughtIron);
          rail.position.set(bx + nx * 0.35, by + 0.52, bz + nz * 0.35);
          rail.rotation.y = wallYaw;
          g.add(rail);
        }
      }
    }

    // Ground-floor café/gelateria awnings & crisp facade signage on primary piazza front
    if (isMainFront && edgeLen >= 10) {
      const awningMat = spec.style === 'cream_ochre_corner' ? M.awningGreen : M.awningCream;
      const awningCount = Math.max(2, Math.floor(edgeLen / 7.5));
      for (let j = 0; j < awningCount; j++) {
        const t = (j + 0.5) / awningCount;
        const ax = a[0] + dx * t + nx * 0.85;
        const az = a[1] + dz * t + nz * 0.85;
        const awning = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 1.55), awningMat);
        awning.position.set(ax, 3.25, az);
        awning.rotation.y = wallYaw;
        awning.rotation.x = 0.24;
        awning.castShadow = true;
        g.add(awning);
      }

      if (spec.signText) {
        const signTex = makeSignTexture(
          spec.signText,
          spec.style === 'dark_lava_baroque' ? '#242220' : '#f4ecdc',
          spec.style === 'dark_lava_baroque' ? '#f0dfb4' : '#2f2419',
          '#b69658',
        );
        const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42 });
        const sign = new THREE.Mesh(new THREE.BoxGeometry(Math.min(7.8, edgeLen * 0.52), 0.92, 0.14), signMat);
        sign.position.set(mx + nx * 0.26, 3.85, mz + nz * 0.26);
        sign.rotation.y = wallYaw;
        g.add(sign);
      }
    }
  }

  // 3. Pitched Sicilian terracotta hipped roof (or recessed neoclassical rooftop penthouse/skylight)
  if (spec.pitchedRoof) {
    const roofH = 2.85;
    const roofGeo = new THREE.ConeGeometry(Math.hypot(spanX, spanZ) * 0.53, roofH, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, M.terracottaRoof);
    roof.position.set(cx, corniceY + roofH * 0.5, cz);
    roof.scale.set(spanX / Math.max(spanX, spanZ), 1, spanZ / Math.max(spanX, spanZ));
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);
  } else {
    // Recessed rooftop attic/elevator penthouse matching Google Maps 3D (B&B Oriental Palace & Via Dusmet palazzi)
    const attic = new THREE.Mesh(
      new THREE.BoxGeometry(spanX * 0.46, 2.2, spanZ * 0.42),
      M.limestone,
    );
    attic.position.set(cx, corniceY + 1.1, cz);
    attic.castShadow = true;
    g.add(attic);
  }

  parent.add(g);

  // Tight physical collider strictly matching the exact polygon masonry walls (zero invisible corner overhang)
  colliders.push({
    minX: minX + 0.1,
    maxX: maxX - 0.1,
    minZ: minZ + 0.1,
    maxZ: maxZ - 0.1,
    poly: spec.polygon,
  });
}

/**
 * Builds the landscaped triangular Giardinetto Nord Piazza dei Martiri pocket park
 * (visible in aerial photo `image_6ca7fa4a.png` between the dark NW palazzo, SS114 rotary,
 * and B&B Oriental Palace) with stone pines, palms, benches, EV charging totem, and
 * diagonal parking forecourt bays in front of the NW palazzo.
 */
function buildGiardinettoNord(
  parent: THREE.Object3D,
  M: PerimeterMats,
  circles: { x: number; z: number; r: number }[],
): void {
  const g = new THREE.Group();
  g.name = 'GiardinettoNordPiazzaMartiri';

  // 1. Raised triangular lawn & basalt perimeter curb
  const slabGeo = extrudeWorldPolygon(GIARDINETTO_NORD_POLYGON, GIARDINETTO_NORD_Y);
  const slab = new THREE.Mesh(slabGeo, M.grass);
  slab.receiveShadow = true;
  g.add(slab);

  for (let i = 0; i < GIARDINETTO_NORD_POLYGON.length; i++) {
    const a = GIARDINETTO_NORD_POLYGON[i];
    const b = GIARDINETTO_NORD_POLYGON[(i + 1) % GIARDINETTO_NORD_POLYGON.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.2) continue;
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, len + 0.2), M.darkBasalt);
    curb.position.set((a[0] + b[0]) * 0.5, GIARDINETTO_NORD_Y + 0.04, (a[1] + b[1]) * 0.5);
    curb.rotation.y = Math.atan2(dx, dz);
    curb.receiveShadow = true;
    g.add(curb);
  }

  const natureCol = getActiveCityNatureCollector();

  // 2. Mature Mediterranean stone pines (Pinus pinea) inside the triangular pocket
  const pineCoords: readonly [number, number, number][] = [
    [744.5, -216.0, 1.12],
    [752.5, -220.5, 1.16],
    [761.0, -222.5, 1.08],
    [740.0, -206.0, 1.0],
  ];
  if (natureCol) {
    pineCoords.forEach(([x, z, s], i) => {
      natureCol.addTreeByHeight('pine', x, GIARDINETTO_NORD_Y, z, 9.4 * s, i * 1.4, x + z);
      circles.push({ x, z, r: 0.42 * s });
    });
  } else {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const pineTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.34, 5.2, 8), M.trunk, pineCoords.length);
    const pineCrowns = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(2.8, 1), M.foliage, pineCoords.length);
    pineTrunks.castShadow = pineCrowns.castShadow = true;
    pineCrowns.receiveShadow = true;
    const pinePalette = [0x356430, 0x3e7135, 0x2f5a2b, 0x45783a];
    pineCoords.forEach(([x, z, s], i) => {
      dummy.position.set(x, GIARDINETTO_NORD_Y + 2.5 * s, z);
      dummy.rotation.set(0, i * 1.4, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      pineTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, GIARDINETTO_NORD_Y + 5.7 * s, z);
      dummy.scale.set(1.38 * s, 0.56 * s, 1.38 * s);
      dummy.updateMatrix();
      pineCrowns.setMatrixAt(i, dummy.matrix);
      color.setHex(pinePalette[i % pinePalette.length]);
      pineCrowns.setColorAt(i, color);
      circles.push({ x, z, r: 0.42 * s });
    });
    pineTrunks.instanceMatrix.needsUpdate = true;
    pineCrowns.instanceMatrix.needsUpdate = true;
    if (pineCrowns.instanceColor) pineCrowns.instanceColor.needsUpdate = true;
    pineTrunks.computeBoundingSphere();
    pineCrowns.computeBoundingSphere();
    g.add(pineTrunks, pineCrowns);
  }

  // 3. Mediterranean palms accenting the western tip of Giardinetto Nord
  const palmCoords: readonly [number, number, number][] = [
    [747.5, -207.5, 0.95],
    [757.5, -216.5, 1.02],
  ];
  if (natureCol) {
    palmCoords.forEach(([px, pz, ps], i) => {
      natureCol.addTreeByHeight('palm', px, GIARDINETTO_NORD_Y, pz, 7.6 * ps, i * 1.9 + 0.4, px + pz);
      circles.push({ x: px, z: pz, r: 0.34 * ps });
    });
  } else {
    for (const [px, pz, ps] of palmCoords) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * ps, 0.28 * ps, 4.8 * ps, 8), M.palmBark);
      trunk.position.set(px, GIARDINETTO_NORD_Y + 2.4 * ps, pz);
      trunk.castShadow = true;
      g.add(trunk);
      for (let f = 0; f < 7; f++) {
        const a = (f / 7) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.42 * ps, 2.5 * ps, 5), M.palmFrond);
        frond.position.set(px + Math.cos(a) * 1.05 * ps, GIARDINETTO_NORD_Y + 4.75 * ps, pz + Math.sin(a) * 1.05 * ps);
        frond.rotation.z = -Math.cos(a) * 1.05;
        frond.rotation.x = Math.sin(a) * 1.05;
        g.add(frond);
      }
      circles.push({ x: px, z: pz, r: 0.34 * ps });
    }
  }

  // 4. Streetlamp + Duferco Mobility green EV charging totem (seen in `image_6ca7fa4a.png`)
  const lampPos: readonly [number, number][] = [
    [739.0, -223.5],
    [762.5, -217.5],
  ];
  for (const [lx, lz] of lampPos) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 5.4, 8), M.lampPole);
    pole.position.set(lx, GIARDINETTO_NORD_Y + 2.7, lz);
    pole.castShadow = true;
    g.add(pole);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), M.lampGlow);
    head.position.set(lx, GIARDINETTO_NORD_Y + 5.5, lz);
    g.add(head);
  }
  const evBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.65, 0.32), M.evCharger);
  evBox.position.set(764.8, GIARDINETTO_NORD_Y + 0.82, -220.6);
  evBox.rotation.y = 0.65;
  evBox.castShadow = true;
  g.add(evBox);

  // 5. Paved volcanic-stone forecourt & diagonal white parking bays fronting the NW dark lava palazzo
  const forecourt = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.06, 26.0), M.paving);
  forecourt.position.set(724.8, 0.04, -191.5);
  forecourt.receiveShadow = true;
  g.add(forecourt);
  for (let i = 0; i < 6; i++) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.14), M.whiteLine);
    stripe.rotation.x = -Math.PI / 2;
    stripe.rotation.z = -0.35;
    stripe.position.set(725.4, 0.082, -201.5 + i * 3.8);
    g.add(stripe);
  }

  parent.add(g);
}

/**
 * Mounts all 6 bespoke 1:1 historic palazzi around Piazza dei Martiri (Via Vittorio Emanuele II,
 * Via Gravina/Rabbordone, Via Signore Ritrovato & Via Dusmet) plus Giardinetto Nord.
 */
export function buildPiazzaMartiriPerimeterEnsemble(
  parent: THREE.Object3D,
  colliders: OrientedAABB[],
  circles: { x: number; z: number; r: number }[],
): void {
  const M = createPerimeterMaterials();
  const root = new THREE.Group();
  root.name = 'PiazzaMartiriPerimeterEnsemble';

  for (const spec of PIAZZA_MARTIRI_PERIMETER_PALAZZI) {
    buildHistoricPalazzo(root, spec, M, colliders);
  }

  buildGiardinettoNord(root, M, circles);
  parent.add(root);
}
