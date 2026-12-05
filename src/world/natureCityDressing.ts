import type { AABB, CircleCollider } from './City';
import { getCircleGrid, getColliderGrid } from './colliderGrid';
import { CONFIG } from '../config';
import { mulberry32 } from '../utils';
import {
  localToWorld,
  pointInOBB,
  pointInPolygon2D,
  polygonCentroid2D,
  scalePolygonAboutCenter,
  type OrientedFrame,
  type Point2D,
} from './orientedFrame';
import {
  NatureInstancedCollector,
  pickNatureVariant,
  type NatureGlbKey,
} from './natureGlbLoader';
import { PAVE_Y } from './duomoEtneaLayout';
import {
  VILLA_BELLINI_POLYGON,
  VILLA_BELLINI_MONUMENTS,
  PIAZZA_ROMA_PARTERRES,
  isInViaSantEuplioRoadway,
  distanceToPolyline2D,
  villaBelliniGroundHeight,
} from './sectors/villaBelliniLayout';
import {
  AMENANO_CANAL_POINTS,
  GIARDINO_PACINI_BASE_Y,
  GIARDINO_PACINI_LAYOUT,
  GIARDINO_PACINI_POLYGON,
  PACINI_PIAZZETTA_CENTER,
  PONTICELLO_BRIDGE,
} from './sectors/giardinoPaciniLayout';
import {
  PIAZZA_CAVOUR_GARDEN_BEDS,
} from './sectors/piazzaCavourLayout';
import {
  PIAZZA_VERGA_GARDEN_BEDS,
  TRENTO_CENTER,
  TRENTO_CHIOSCO_LOCAL,
  TRENTO_FRAME,
  VERGA_CENTER,
  VERGA_FRAME,
} from './sectors/trentoVergaLayout';
import {
  GIARDINETTO_NORD_POLYGON,
  GIARDINETTO_NORD_Y,
  GIARDINO_PROSERPINA_FOUNTAIN_POLYGON,
  GIARDINO_PROSERPINA_SOUTH_POLYGON,
  GIARDINO_PROSERPINA_Y,
  PIAZZA_MARTIRI_LAWN_Y,
  PIAZZA_MARTIRI_MONUMENT_TERRACE,
  PIAZZA_MARTIRI_NORTH_LAWN_POLYGON,
  PIAZZA_MARTIRI_SOUTH_LAWN_POLYGON,
} from './sectors/piazzaMartiriLayout';
import {
  PIAZZA_GALATEA_ROUNDABOUT,
  PIAZZA_GIOVANNI_XXIII_CENTER,
  VIALE_AFRICA_MEDIAN_SEGMENTS,
} from './monuments/vialeAfricaLayout';
import { PIAZZA_EUROPA_PARCO_OVEST_POLYGON } from './lungomare/piazzaEuropaLayout';
import {
  LUNGOMARE_STATIONS,
  PIAZZA_NETTUNO_PARTERRES,
} from './lungomare/lungomareLayout';
import { TONDO_GIOENI_REAL_COORDS } from './borgoNord/borgoNordLayout';
import { PORTO_SUD_JUNCTIONS } from './portoSud/portoSudLayout';
import { coastXAtZ } from './cataniaCoastline';

/**
 * Rich, deterministic 1:1 Catania parks, plazas & coastal green-edge dressing using the
 * curated GLB nature pack (wind-swaying low grass carpets, flowers, bushes, ferns, plants,
 * tall grass, wispy grass, clover, rocks, round/square pebbles, stone stepping paths,
 * shaded mushrooms, and weathered dead trees along wild volcanic/dune fringes).
 *
 * Every placement is strictly validated against drivable roads (`!onRoad`), building AABBs,
 * circle colliders, paved footpaths, and landmark clear zones, and grounded cleanly on each
 * park's exact green surface elevation.
 */

interface DressingContext {
  readonly collector: NatureInstancedCollector;
  readonly colliders: readonly AABB[];
  readonly circles: readonly CircleCollider[];
  readonly onRoad: (x: number, z: number) => boolean;
  readonly getGroundHeight: (x: number, z: number) => number;
  readonly isSoftwareGl: boolean;
  readonly rng: () => number;
}

const FLOWER_TINTS = [0xffb2d4, 0xffd180, 0xfff5dc, 0xff9296, 0xcba6ff, 0xffe066] as const;
const LAVA_ROCK_TINTS = [0x888480, 0x767370, 0x9b968e, 0x6b6866] as const;
const COAST_GRASS_TINTS = [0xf2f4c8, 0xe8efbe, 0xf6f6d4, 0xdee8b4] as const;
/** Bright sunlit tint multipliers so the GLB green grass diffuse texture stays lush and vibrant. */
const LAWN_GRASS_TINTS = [0xffffff, 0xf2ffdc, 0xe8ffd0, 0xddf5c4, 0xf7ffe6] as const;

interface GrassCarpetOptions {
  readonly fixedY?: number;
  readonly sampleY?: (x: number, z: number) => number;
  readonly checkRoad?: boolean;
  readonly checkColliders?: boolean;
  readonly colliderMargin?: number;
  readonly scaleMin?: number;
  readonly scaleMax?: number;
  readonly tints?: readonly number[];
  readonly exclude?: (x: number, z: number) => boolean;
}

function addGrassTuft(
  ctx: DressingContext,
  x: number,
  y: number,
  z: number,
  scaleMin: number,
  scaleMax: number,
  tints: readonly number[],
): void {
  const r = ctx.rng();
  const key: NatureGlbKey = r < 0.60 ? 'grass' : r < 0.88 ? 'grass_wispy' : 'clover';
  const baseScale = scaleMin + ctx.rng() * (scaleMax - scaleMin);
  const scale = key === 'clover' ? baseScale * 0.94 : baseScale;
  const scaleY = key === 'grass_wispy' ? 0.80 + ctx.rng() * 0.34 : 0.84 + ctx.rng() * 0.36;
  const tintIdx = Math.floor(ctx.rng() * tints.length) % tints.length;
  ctx.collector.add({
    key,
    x,
    y,
    z,
    yaw: ctx.rng() * Math.PI * 2,
    scale,
    scaleY,
    tintHex: tints[tintIdx],
  });
}

/**
 * Carpets an arbitrary 2D green polygon with jittered wind-swaying low grass tufts (`grass`,
 * `grass_wispy`, `clover`). Automatically adapts spacing on software GL while runtime
 * `NatureInstancedCollector.updateAdaptiveGrass(dt)` further scales active instance counts for FPS.
 */
function fillPolygonWithGrassCarpet(
  ctx: DressingContext,
  poly: readonly Point2D[],
  baseSpacing: number,
  options: GrassCarpetOptions = {},
): void {
  const spacing = ctx.isSoftwareGl ? baseSpacing * 1.52 : baseSpacing;
  const pb = polygonBounds(poly);
  const checkRoad = options.checkRoad ?? true;
  const checkColliders = options.checkColliders ?? true;
  const colliderMargin = options.colliderMargin ?? 0.45;
  const scaleMin = options.scaleMin ?? 1.05;
  const scaleMax = options.scaleMax ?? 1.52;
  const tints = options.tints ?? LAWN_GRASS_TINTS;
  const jitter = spacing * 0.42;

  for (let gx = pb.minX + spacing * 0.3; gx <= pb.maxX - spacing * 0.15; gx += spacing) {
    for (let gz = pb.minZ + spacing * 0.3; gz <= pb.maxZ - spacing * 0.15; gz += spacing) {
      const x = gx + (ctx.rng() - 0.5) * 2 * jitter;
      const z = gz + (ctx.rng() - 0.5) * 2 * jitter;
      if (!pointInPolygon2D(x, z, poly)) continue;
      if (options.exclude && options.exclude(x, z)) continue;
      if (checkRoad && ctx.onRoad(x, z)) continue;
      if (checkColliders && isBlockedByColliders(x, z, colliderMargin, ctx.colliders, ctx.circles)) {
        continue;
      }
      const y =
        options.sampleY !== undefined
          ? options.sampleY(x, z)
          : options.fixedY !== undefined
            ? options.fixedY
            : ctx.getGroundHeight(x, z);
      addGrassTuft(ctx, x, y, z, scaleMin, scaleMax, tints);
    }
  }
}

/** Carpets an axis-aligned rectangular lawn/bed `[x0, x1, z0, z1]` with wind-swaying low grass. */
function fillRectWithGrassCarpet(
  ctx: DressingContext,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  baseSpacing: number,
  options: GrassCarpetOptions = {},
): void {
  fillPolygonWithGrassCarpet(
    ctx,
    [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ],
    baseSpacing,
    options,
  );
}

/** Carpets an oriented rectangular lawn bed inside a local `OrientedFrame`. */
function fillOrientedRectWithGrassCarpet(
  ctx: DressingContext,
  frame: OrientedFrame,
  cx: number,
  cz: number,
  w: number,
  d: number,
  baseSpacing: number,
  options: GrassCarpetOptions = {},
): void {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const corners: readonly [number, number][] = [
    [cx - hw, cz - hd],
    [cx + hw, cz - hd],
    [cx + hw, cz + hd],
    [cx - hw, cz + hd],
  ];
  const worldPoly: Point2D[] = corners.map(([lx, lz]) => {
    const wp = localToWorld(lx, lz, frame);
    return [wp.x, wp.z] as const;
  });
  fillPolygonWithGrassCarpet(ctx, worldPoly, baseSpacing, options);
}

/** Carpets an elliptical lawn/roundabout island with wind-swaying low grass. */
function fillEllipseWithGrassCarpet(
  ctx: DressingContext,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  baseSpacing: number,
  options: GrassCarpetOptions = {},
): void {
  const spacing = ctx.isSoftwareGl ? baseSpacing * 1.52 : baseSpacing;
  const checkRoad = options.checkRoad ?? false;
  const checkColliders = options.checkColliders ?? false;
  const colliderMargin = options.colliderMargin ?? 0.45;
  const scaleMin = options.scaleMin ?? 1.02;
  const scaleMax = options.scaleMax ?? 1.48;
  const tints = options.tints ?? LAWN_GRASS_TINTS;
  const jitter = spacing * 0.42;

  for (let gx = cx - rx + spacing * 0.25; gx <= cx + rx - spacing * 0.25; gx += spacing) {
    for (let gz = cz - rz + spacing * 0.25; gz <= cz + rz - spacing * 0.25; gz += spacing) {
      const x = gx + (ctx.rng() - 0.5) * 2 * jitter;
      const z = gz + (ctx.rng() - 0.5) * 2 * jitter;
      const nx = (x - cx) / rx;
      const nz = (z - cz) / rz;
      if (nx * nx + nz * nz > 0.94) continue;
      if (options.exclude && options.exclude(x, z)) continue;
      if (checkRoad && ctx.onRoad(x, z)) continue;
      if (checkColliders && isBlockedByColliders(x, z, colliderMargin, ctx.colliders, ctx.circles)) {
        continue;
      }
      const y =
        options.sampleY !== undefined
          ? options.sampleY(x, z)
          : options.fixedY !== undefined
            ? options.fixedY
            : ctx.getGroundHeight(x, z);
      addGrassTuft(ctx, x, y, z, scaleMin, scaleMax, tints);
    }
  }
}

function isBlockedByColliders(
  x: number,
  z: number,
  margin: number,
  colliders: readonly AABB[],
  circles: readonly CircleCollider[],
): boolean {
  let blocked = false;
  const colGrid = getColliderGrid(colliders);
  colGrid.forEachInAABB(x - margin, x + margin, z - margin, z + margin, (b) => {
    if (x < b.minX - margin || x > b.maxX + margin || z < b.minZ - margin || z > b.maxZ + margin) {
      return;
    }
    if (b.obb) {
      if (pointInOBB(x, z, b.obb, margin)) {
        blocked = true;
        return true;
      }
    } else {
      blocked = true;
      return true;
    }
  });
  if (blocked) return true;

  const circGrid = getCircleGrid(circles);
  const pad = margin + 4.0;
  circGrid.forEachInAABB(x - pad, x + pad, z - pad, z + pad, (c) => {
    const r = c.r + margin;
    const dx = x - c.x;
    const dz = z - c.z;
    if (dx * dx + dz * dz < r * r) {
      blocked = true;
      return true;
    }
  });
  return blocked;
}

function polygonBounds(poly: readonly Point2D[]): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [x, z] = poly[i];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minZ, maxZ };
}

// Exact Villa Bellini internal walkways & stair axis matching `villaBellini.ts` vertex colors
const VB_MON = VILLA_BELLINI_MONUMENTS;
const VB_STAIR_AX = VB_MON.scaloneBottom.x;
const VB_STAIR_AZ = VB_MON.scaloneBottom.z;
const VB_STAIR_DX = VB_MON.vascaCigni.x - VB_STAIR_AX;
const VB_STAIR_DZ = VB_MON.vascaCigni.z - VB_STAIR_AZ;
const VB_STAIR_LEN = Math.hypot(VB_STAIR_DX, VB_STAIR_DZ);
const VB_STAIR_UX = VB_STAIR_DX / VB_STAIR_LEN;
const VB_STAIR_UZ = VB_STAIR_DZ / VB_STAIR_LEN;

const VB_SPINE_PATH: readonly [number, number][] = [
  [VB_MON.southGate.x, VB_MON.southGate.z],
  [VB_MON.collinaSud.x, VB_MON.collinaSud.z],
  [VB_MON.criptoportico.x, VB_MON.criptoportico.z],
  [VB_MON.parcoMaestranze.x, VB_MON.parcoMaestranze.z],
  [VB_MON.collinaNord.x, VB_MON.collinaNord.z],
  [VB_MON.nwRing.x, VB_MON.nwRing.z],
  [VB_MON.northGate.x, VB_MON.northGate.z],
];
const VB_EAST_BRANCH_PATH: readonly [number, number][] = [
  [VB_MON.vascaCigni.x, VB_MON.vascaCigni.z],
  [VB_MON.chioscoBellini.x, VB_MON.chioscoBellini.z],
  [-248.0, -1012.0],
  [VB_MON.parcoMaestranze.x, VB_MON.parcoMaestranze.z],
];
const VB_VASCA_CRIPTO_PATH: readonly [number, number][] = [
  [VB_MON.vascaCigni.x, VB_MON.vascaCigni.z],
  [-250.0, -952.0],
  [VB_MON.criptoportico.x, VB_MON.criptoportico.z],
];

/**
 * Matches the exact non-green surfaces inside Villa Bellini (gravel promenades, limestone plazas,
 * hilltop rings, Parco Maestranze sand arena, floral clock/calendar beds, Vasca dei Cigni, gates,
 * and Via Sant'Euplio tunnel) so 100% of the green slopes get blanketed while paths stay crisp.
 */
export function isInVillaBelliniClearZone(x: number, z: number): boolean {
  if (isInViaSantEuplioRoadway(x, z)) return true;
  const M = VILLA_BELLINI_MONUMENTS;
  const dist2 = (ax: number, az: number) => (x - ax) * (x - ax) + (z - az) * (z - az);

  // Floral clock & calendar parterres, fountains, kiosks & gateways
  if (dist2(M.orologioFloreale.x, M.orologioFloreale.z) < (M.orologioFloreale.radius + 1.6) ** 2) return true;
  if (dist2(M.calendarioFloreale.x, M.calendarioFloreale.z) < (M.calendarioFloreale.radius + 1.6) ** 2) return true;
  if (dist2(M.vascaCigni.x, M.vascaCigni.z) < 16.0 * 16.0) return true;
  if (dist2(M.nwRing.x, M.nwRing.z) < 12.6 * 12.6) return true;
  if (dist2(M.criptoportico.x, M.criptoportico.z) < 12.6 * 12.6) return true;
  if (dist2(M.etneaGate.x, M.etneaGate.z) < 15.0 * 15.0) return true;
  if (dist2(M.scaloneTop.x, M.scaloneTop.z) < 11.5 * 11.5) return true;
  if (dist2(M.cavalcaviaCenter.x, M.cavalcaviaCenter.z) < 14.5 * 14.5) return true;
  if (dist2(M.chioscoBellini.x, M.chioscoBellini.z) < 7.2 * 7.2) return true;
  if (dist2(M.northGate.x, M.northGate.z) < 12.0 * 12.0) return true;
  if (dist2(M.westGate.x, M.westGate.z) < 10.5 * 10.5) return true;
  if (dist2(M.southGate.x, M.southGate.z) < 10.5 * 10.5) return true;

  // Collina Nord Belvedere & Collina Sud pavilion plazas + hilltop ring gravel walks
  const dNord = Math.hypot(x - M.collinaNord.x, z - M.collinaNord.z);
  const dSud = Math.hypot(x - M.collinaSud.x, z - M.collinaSud.z);
  if (dNord <= M.collinaNord.belvedereR + 2.0 || dSud <= 14.5) return true;
  if (Math.abs(dNord - 31.0) <= 3.9 || Math.abs(dSud - 24.0) <= 3.5) return true;

  // Staircase / Cavalcavia axial promenade
  const sAlong = (x - VB_STAIR_AX) * VB_STAIR_UX + (z - VB_STAIR_AZ) * VB_STAIR_UZ;
  const sPerp = Math.abs((x - VB_STAIR_AX) * -VB_STAIR_UZ + (z - VB_STAIR_AZ) * VB_STAIR_UX);
  if (sAlong >= -2 && sAlong <= VB_STAIR_LEN + 8 && sPerp <= 11.4) return true;

  // Gravel walkways (exact widths matching `villaBellini.ts`)
  if (
    distanceToPolyline2D(x, z, M.vialeUominiPath) <= 6.5 ||
    distanceToPolyline2D(x, z, VB_SPINE_PATH) <= 5.7 ||
    distanceToPolyline2D(x, z, VB_EAST_BRANCH_PATH) <= 5.1 ||
    distanceToPolyline2D(x, z, VB_VASCA_CRIPTO_PATH) <= 4.9
  ) {
    return true;
  }

  // Parco Maestranze / Piazzale delle Carrozze sand oval
  const dx = x - M.parcoMaestranze.x;
  const dz = z - M.parcoMaestranze.z;
  const cos = Math.cos(-M.parcoMaestranze.yaw);
  const sin = Math.sin(-M.parcoMaestranze.yaw);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  if (Math.hypot(lx / (M.parcoMaestranze.rx + 0.8), lz / (M.parcoMaestranze.rz + 0.8)) <= 1.0) {
    return true;
  }
  return false;
}

function addSteppingPath(
  ctx: DressingContext,
  pts: readonly [number, number][],
  stepMeters: number,
  key: 'rock_path_round_wide' | 'rock_path_round_small' | 'rock_path_square_wide',
  scale = 1.0,
  checkRoad = true,
  sampleY?: (x: number, z: number) => number,
): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(1, Math.floor(dist / stepMeters));
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = x0 + (x1 - x0) * t + (ctx.rng() - 0.5) * 0.14;
      const pz = z0 + (z1 - z0) * t + (ctx.rng() - 0.5) * 0.14;
      if (checkRoad && ctx.onRoad(px, pz)) continue;
      if (isBlockedByColliders(px, pz, 0.5, ctx.colliders, ctx.circles)) continue;
      const py = sampleY ? sampleY(px, pz) : ctx.getGroundHeight(px, pz);
      ctx.collector.add({
        key,
        x: px,
        y: py + 0.015,
        z: pz,
        yaw: yaw + (ctx.rng() - 0.5) * 0.35,
        scale: scale * (0.9 + ctx.rng() * 0.22),
      });
    }
  }
}

/** 1. Villa Bellini & Piazza Roma — Catania's historic botanical gardens. */
function dressVillaBelliniAndPiazzaRoma(ctx: DressingContext): void {
  const bounds = polygonBounds(VILLA_BELLINI_POLYGON);
  const density = ctx.isSoftwareGl ? 0.55 : 1.0;
  const sidewalkY = CONFIG.city.sidewalkThickness;
  const sampleVillaY = (x: number, z: number) =>
    villaBelliniGroundHeight(x, z, sidewalkY, 5.0) ?? ctx.getGroundHeight(x, z);

  // Dense wind-swaying low-grass carpet across 100% of Villa Bellini's green hills & lawns
  fillPolygonWithGrassCarpet(ctx, VILLA_BELLINI_POLYGON, 1.75, {
    sampleY: sampleVillaY,
    checkRoad: true,
    colliderMargin: 0.45,
    scaleMin: 1.15,
    scaleMax: 1.68,
    exclude: isInVillaBelliniClearZone,
  });

  // Multi-layer park flora (ferns, bushes, flowers, clover, tall grass, rocks, pebbles, mushrooms)
  const scatterTarget = Math.round(280 * density);
  let placed = 0;
  for (let attempt = 0; attempt < scatterTarget * 6 && placed < scatterTarget; attempt++) {
    const x = bounds.minX + 4 + ctx.rng() * (bounds.maxX - bounds.minX - 8);
    const z = bounds.minZ + 4 + ctx.rng() * (bounds.maxZ - bounds.minZ - 8);
    if (!pointInPolygon2D(x, z, VILLA_BELLINI_POLYGON)) continue;
    if (isInVillaBelliniClearZone(x, z)) continue;
    if (ctx.onRoad(x, z)) continue;
    if (isBlockedByColliders(x, z, 0.85, ctx.colliders, ctx.circles)) continue;

    const y = sampleVillaY(x, z);
    const yaw = ctx.rng() * Math.PI * 2;
    const roll = ctx.rng();
    placed++;

    if (roll < 0.16) {
      ctx.collector.add({ key: 'fern', x, y, z, yaw, scale: 0.8 + ctx.rng() * 0.55 });
    } else if (roll < 0.30) {
      ctx.collector.add({
        key: ctx.rng() < 0.55 ? 'bush_flowers' : 'bush',
        x,
        y,
        z,
        yaw,
        scale: 0.72 + ctx.rng() * 0.45,
      });
    } else if (roll < 0.44) {
      ctx.collector.add({
        key: pickNatureVariant('flower_group', attempt),
        x,
        y,
        z,
        yaw,
        scale: 0.85 + ctx.rng() * 0.4,
        tintHex: FLOWER_TINTS[attempt % FLOWER_TINTS.length],
      });
    } else if (roll < 0.54) {
      ctx.collector.add({
        key: ctx.rng() < 0.65 ? 'flower_single' : 'flower_petal',
        x,
        y,
        z,
        yaw,
        scale: 0.9 + ctx.rng() * 0.35,
        tintHex: FLOWER_TINTS[(attempt + 2) % FLOWER_TINTS.length],
      });
    } else if (roll < 0.66) {
      ctx.collector.add({
        key: ctx.rng() < 0.5 ? 'plant' : 'plant_big',
        x,
        y,
        z,
        yaw,
        scale: 0.78 + ctx.rng() * 0.42,
      });
    } else if (roll < 0.82) {
      const grassKeys: readonly NatureGlbKey[] = ['grass', 'grass_wispy', 'tall_grass', 'clover'];
      ctx.collector.add({
        key: grassKeys[attempt % grassKeys.length],
        x,
        y,
        z,
        yaw,
        scale: 1.05 + ctx.rng() * 0.48,
      });
    } else if (roll < 0.92) {
      const isRock = ctx.rng() < 0.45;
      ctx.collector.add({
        key: isRock
          ? pickNatureVariant('rock', attempt)
          : ctx.rng() < 0.5
            ? 'pebble_round'
            : 'pebble_square',
        x,
        y,
        z,
        yaw,
        scale: isRock ? 0.55 + ctx.rng() * 0.5 : 0.9 + ctx.rng() * 0.6,
        tintHex: LAVA_ROCK_TINTS[attempt % LAVA_ROCK_TINTS.length],
      });
    } else {
      ctx.collector.add({
        key: ctx.rng() < 0.65 ? 'mushroom' : 'mushroom_shelf',
        x,
        y,
        z,
        yaw,
        scale: 0.85 + ctx.rng() * 0.5,
      });
      ctx.collector.add({
        key: 'clover',
        x: x + (ctx.rng() - 0.5) * 0.8,
        y,
        z: z + (ctx.rng() - 0.5) * 0.8,
        yaw: yaw + 1.2,
        scale: 1.05,
      });
    }
  }

  // Garden stepping-stone side footpaths winding along Villa Bellini lawns
  addSteppingPath(
    ctx,
    [
      [-262, -970],
      [-268, -985],
      [-272, -1005],
      [-278, -1028],
    ],
    2.2,
    'rock_path_round_wide',
    1.1,
    true,
    sampleVillaY,
  );
  addSteppingPath(
    ctx,
    [
      [-342, -975],
      [-352, -996],
      [-358, -1020],
      [-362, -1045],
    ],
    2.1,
    'rock_path_round_small',
    1.15,
    true,
    sampleVillaY,
  );
  addSteppingPath(
    ctx,
    [
      [-282, -886],
      [-296, -875],
      [-318, -868],
      [-342, -860],
    ],
    2.3,
    'rock_path_square_wide',
    1.05,
    true,
    sampleVillaY,
  );

  // Sculptural weathered dead trees on wild outer slope fringes of Villa Bellini
  const deadTreeSpots: readonly [number, number][] = [
    [-392, -1148],
    [-405, -1042],
    [-382, -822],
    [-255, -856],
  ];
  for (let i = 0; i < deadTreeSpots.length; i++) {
    const [dx, dz] = deadTreeSpots[i];
    if (!pointInPolygon2D(dx, dz, VILLA_BELLINI_POLYGON)) continue;
    if (isInVillaBelliniClearZone(dx, dz) || ctx.onRoad(dx, dz)) continue;
    if (isBlockedByColliders(dx, dz, 1.2, ctx.colliders, ctx.circles)) continue;
    const dy = sampleVillaY(dx, dz);
    ctx.collector.addTreeByHeight('dead', dx, dy, dz, 5.4 + (i % 2) * 1.4, i * 1.8, i + 101);
    ctx.collector.add({ key: 'mushroom_shelf', x: dx + 0.55, y: dy, z: dz + 0.45, yaw: i, scale: 1.0 });
    ctx.collector.add({ key: 'fern', x: dx - 0.8, y: dy, z: dz + 0.7, yaw: i + 1.5, scale: 0.95 });
  }

  // Dress Piazza Roma 4 raised parterres (top surface = sidewalkY + 0.06 + 0.32)
  const romaParterreTopY = sidewalkY + 0.38;
  const parterreTarget = Math.round(14 * density);
  for (let pIdx = 0; pIdx < PIAZZA_ROMA_PARTERRES.length; pIdx++) {
    const poly = PIAZZA_ROMA_PARTERRES[pIdx];
    fillPolygonWithGrassCarpet(ctx, poly, 1.15, {
      fixedY: romaParterreTopY,
      checkRoad: false,
      colliderMargin: 0.45,
      scaleMin: 1.05,
      scaleMax: 1.48,
    });
    const pb = polygonBounds(poly);
    let count = 0;
    for (let a = 0; a < parterreTarget * 5 && count < parterreTarget; a++) {
      const x = pb.minX + 1.0 + ctx.rng() * Math.max(1, pb.maxX - pb.minX - 2.0);
      const z = pb.minZ + 1.0 + ctx.rng() * Math.max(1, pb.maxZ - pb.minZ - 2.0);
      if (!pointInPolygon2D(x, z, poly)) continue;
      if (isBlockedByColliders(x, z, 0.75, ctx.colliders, ctx.circles)) continue;
      const yaw = ctx.rng() * Math.PI * 2;
      const keys: readonly NatureGlbKey[] = [
        'bush_flowers',
        'flower_group_1',
        'flower_group_2',
        'fern',
        'plant',
        'clover',
        'pebble_round',
      ];
      const key = keys[(pIdx * 5 + count) % keys.length];
      ctx.collector.add({
        key,
        x,
        y: romaParterreTopY,
        z,
        yaw,
        scale: key === 'pebble_round' ? 1.15 : 0.78 + ctx.rng() * 0.35,
        tintHex: key.startsWith('flower') ? FLOWER_TINTS[count % FLOWER_TINTS.length] : undefined,
      });
      count++;
    }
  }
}

/** 2. Giardino Pacini (exact 39-vertex OSM park!) & Duomo La Floretta — lush shady grass carpet, ferns & flowers. */
function dressGiardinoPaciniAndDuomo(ctx: DressingContext): void {
  const parkCentroid = polygonCentroid2D(GIARDINO_PACINI_POLYGON);
  const innerGrassPoly = scalePolygonAboutCenter(GIARDINO_PACINI_POLYGON, 0.84, parkCentroid);
  const paciniGrassY = GIARDINO_PACINI_BASE_Y + 0.032;
  const paciniWalkLines: readonly [Point2D, Point2D, number][] = [
    [[86.0, 56.0], PACINI_PIAZZETTA_CENTER, 4.6],
    [[34.0, 114.0], PACINI_PIAZZETTA_CENTER, 3.8],
    [PACINI_PIAZZETTA_CENTER, [PONTICELLO_BRIDGE.x - 1.5, PONTICELLO_BRIDGE.z - 0.5], 4.2],
    [[PONTICELLO_BRIDGE.x + 1.5, PONTICELLO_BRIDGE.z + 0.5], [98.0, 126.0], 3.8],
    [PACINI_PIAZZETTA_CENTER, [104.0, 110.0], 4.0],
  ];

  const isInPaciniHardscape = (x: number, z: number): boolean => {
    const [px, pz] = PACINI_PIAZZETTA_CENTER;
    if (Math.hypot(x - px, z - pz) <= GIARDINO_PACINI_LAYOUT.park.piazzettaR + 0.6) return true;
    if (distanceToPolyline2D(x, z, AMENANO_CANAL_POINTS) <= 3.2) return true;
    if (Math.hypot(x - PONTICELLO_BRIDGE.x, z - PONTICELLO_BRIDGE.z) <= 5.5) return true;
    for (let i = 0; i < paciniWalkLines.length; i++) {
      const [a, b, w] = paciniWalkLines[i];
      if (distanceToPolyline2D(x, z, [a, b]) <= w * 0.5 + 0.45) return true;
    }
    return false;
  };

  // Dense wind-swaying low-grass carpet across the entire green lawn of Giardino Pacini
  fillPolygonWithGrassCarpet(ctx, innerGrassPoly, 1.35, {
    fixedY: paciniGrassY,
    checkRoad: false,
    colliderMargin: 0.5,
    scaleMin: 1.05,
    scaleMax: 1.52,
    exclude: isInPaciniHardscape,
  });

  // Shaded fern/flower/mushroom accents inside Giardino Pacini
  const paciniPb = polygonBounds(innerGrassPoly);
  const paciniAccentTarget = ctx.isSoftwareGl ? 22 : 42;
  let paciniPlaced = 0;
  for (let a = 0; a < paciniAccentTarget * 6 && paciniPlaced < paciniAccentTarget; a++) {
    const x = paciniPb.minX + 1.0 + ctx.rng() * (paciniPb.maxX - paciniPb.minX - 2.0);
    const z = paciniPb.minZ + 1.0 + ctx.rng() * (paciniPb.maxZ - paciniPb.minZ - 2.0);
    if (!pointInPolygon2D(x, z, innerGrassPoly) || isInPaciniHardscape(x, z)) continue;
    if (isBlockedByColliders(x, z, 0.85, ctx.colliders, ctx.circles)) continue;
    const keys: readonly NatureGlbKey[] = [
      'fern',
      'flower_group_1',
      'flower_group_2',
      'flower_single',
      'bush_flowers',
      'mushroom',
      'pebble_round',
    ];
    const key = keys[paciniPlaced % keys.length];
    ctx.collector.add({
      key,
      x,
      y: paciniGrassY,
      z,
      yaw: ctx.rng() * Math.PI * 2,
      scale: key === 'mushroom' ? 0.92 : 0.8 + ctx.rng() * 0.35,
      tintHex: key.startsWith('flower') ? FLOWER_TINTS[paciniPlaced % FLOWER_TINTS.length] : undefined,
    });
    paciniPlaced++;
  }

  // Historic Duomo / Via Dusmet pocket beds
  const beds: readonly [number, number, number, number][] = [
    [3.2, 6.6, 27.8, 31.2],
    [3.2, 6.6, 37.0, 43.4],
    [12.0, 17.4, 27.8, 29.4],
    [24.6, 34.4, 27.8, 31.8],
    [12.0, 17.4, 38.0, 43.4],
  ];
  const perBed = ctx.isSoftwareGl ? 4 : 8;
  for (let b = 0; b < beds.length; b++) {
    const [x0, x1, z0, z1] = beds[b];
    fillRectWithGrassCarpet(ctx, x0 + 0.15, x1 - 0.15, z0 + 0.15, z1 - 0.15, 1.05, {
      checkColliders: false,
      scaleMin: 0.95,
      scaleMax: 1.38,
    });
    for (let i = 0; i < perBed; i++) {
      const x = x0 + 0.35 + ctx.rng() * Math.max(0.2, x1 - x0 - 0.7);
      const z = z0 + 0.35 + ctx.rng() * Math.max(0.2, z1 - z0 - 0.7);
      if (ctx.onRoad(x, z)) continue;
      const y = ctx.getGroundHeight(x, z);
      const keys: readonly NatureGlbKey[] = [
        'fern',
        'clover',
        'flower_single',
        'flower_group_2',
        'pebble_round',
        'mushroom',
      ];
      const key = keys[(b * 3 + i) % keys.length];
      ctx.collector.add({
        key,
        x,
        y,
        z,
        yaw: ctx.rng() * Math.PI * 2,
        scale: key === 'mushroom' ? 0.9 : 0.8 + ctx.rng() * 0.3,
        tintHex: key.startsWith('flower') ? FLOWER_TINTS[i % FLOWER_TINTS.length] : undefined,
      });
    }
  }
}

/** 3. Piazza Cavour (Il Borgo), Piazza Trento & Piazza Verga — urban plaza lawns, flowerbeds & borders. */
function dressHistoricPlazas(ctx: DressingContext): void {
  const density = ctx.isSoftwareGl ? 0.55 : 1.0;

  // Dense wind-swaying grass carpet across all 8 authentic raised OSM garden beds of Piazza Cavour
  const cavourGardenY = PAVE_Y + 0.06;
  for (let i = 0; i < PIAZZA_CAVOUR_GARDEN_BEDS.length; i++) {
    const bedH = i >= 6 ? 0.18 : 0.14;
    const bedTopY = cavourGardenY + 0.01 + bedH;
    fillPolygonWithGrassCarpet(ctx, PIAZZA_CAVOUR_GARDEN_BEDS[i], 1.15, {
      fixedY: bedTopY,
      checkRoad: false,
      colliderMargin: 0.42,
      scaleMin: 1.02,
      scaleMax: 1.46,
    });
  }

  // Piazza Cavour (Il Borgo) garden accents strictly inside the 8 raised lawn beds
  const cavourCount = Math.round(48 * density);
  for (let i = 0; i < cavourCount; i++) {
    const bedIdx = i % PIAZZA_CAVOUR_GARDEN_BEDS.length;
    const bedPoly = PIAZZA_CAVOUR_GARDEN_BEDS[bedIdx];
    const pb = polygonBounds(bedPoly);
    const x = pb.minX + 0.6 + ctx.rng() * Math.max(0.4, pb.maxX - pb.minX - 1.2);
    const z = pb.minZ + 0.6 + ctx.rng() * Math.max(0.4, pb.maxZ - pb.minZ - 1.2);
    if (!pointInPolygon2D(x, z, bedPoly)) continue;
    if (isBlockedByColliders(x, z, 0.75, ctx.colliders, ctx.circles)) continue;
    const bedTopY = cavourGardenY + 0.01 + (bedIdx >= 6 ? 0.18 : 0.14);
    const keys: readonly NatureGlbKey[] = [
      'flower_group_1',
      'flower_group_2',
      'flower_petal',
      'bush_flowers',
      'fern',
      'clover',
      'pebble_round',
    ];
    const key = keys[i % keys.length];
    ctx.collector.add({
      key,
      x,
      y: bedTopY,
      z,
      yaw: ctx.rng() * Math.PI * 2,
      scale: key === 'flower_petal' ? 1.15 : 0.8 + ctx.rng() * 0.35,
      tintHex: key === 'flower_petal' ? 0xc090ff : key.startsWith('flower') ? FLOWER_TINTS[i % FLOWER_TINTS.length] : undefined,
    });
  }

  // Piazza Trento — carpet the exact 5 raised landscaped grass beds on the North & South tree islands
  const trentoGrassTopY = PAVE_Y + 0.08 + 0.14;
  for (const isNorth of [true, false]) {
    const midLz = isNorth ? -10.7 : 10.5;
    const bedSign = isNorth ? -1 : 1;
    for (const bx of [-22.5, -0.5, +21.5]) {
      if (!isNorth && Math.abs(bx - TRENTO_CHIOSCO_LOCAL.lx) < 11.0) continue;
      fillOrientedRectWithGrassCarpet(
        ctx,
        TRENTO_FRAME,
        bx,
        midLz + bedSign * 2.2,
        13.4,
        2.5,
        1.0,
        {
          fixedY: trentoGrassTopY,
          checkRoad: false,
          checkColliders: false,
          scaleMin: 0.96,
          scaleMax: 1.38,
        },
      );
    }
  }

  // Piazza Giovanni Verga — all 4 Esedra Sud garden bosques + 2 Esedra Nord Tribunale beds
  const vergaSouthGrassTopY = PAVE_Y + 0.04 + 0.26;
  for (let i = 0; i < PIAZZA_VERGA_GARDEN_BEDS.length; i++) {
    fillPolygonWithGrassCarpet(ctx, PIAZZA_VERGA_GARDEN_BEDS[i], 1.18, {
      fixedY: vergaSouthGrassTopY,
      checkRoad: false,
      colliderMargin: 0.45,
      scaleMin: 1.04,
      scaleMax: 1.48,
    });
  }
  const vergaNorthGrassTopY = PAVE_Y + 0.02 + 0.24;
  for (const lx of [-28.5, +43.5]) {
    fillOrientedRectWithGrassCarpet(ctx, VERGA_FRAME, lx, -83.0, 12.6, 9.4, 1.15, {
      fixedY: vergaNorthGrassTopY,
      checkRoad: false,
      colliderMargin: 0.45,
      scaleMin: 1.02,
      scaleMax: 1.44,
    });
  }

  // Piazza Trento & Piazza Giovanni Verga perimeter planter accents
  for (const plaza of [
    { cx: TRENTO_CENTER.x, cz: TRENTO_CENTER.z, rMin: 16, rMax: 24 },
    { cx: VERGA_CENTER.x, cz: VERGA_CENTER.z, rMin: 18, rMax: 27 },
  ]) {
    const n = Math.round(18 * density);
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      const rad = plaza.rMin + ctx.rng() * (plaza.rMax - plaza.rMin);
      const x = plaza.cx + Math.cos(ang) * rad;
      const z = plaza.cz + Math.sin(ang) * rad;
      if (ctx.onRoad(x, z) || isBlockedByColliders(x, z, 1.1, ctx.colliders, ctx.circles)) continue;
      const y = ctx.getGroundHeight(x, z);
      const keys: readonly NatureGlbKey[] = ['bush_flowers', 'flower_group_1', 'plant', 'fern', 'pebble_square'];
      const key = keys[i % keys.length];
      ctx.collector.add({
        key,
        x,
        y,
        z,
        yaw: ctx.rng() * Math.PI * 2,
        scale: 0.78 + ctx.rng() * 0.32,
        tintHex: key.startsWith('flower') ? FLOWER_TINTS[i % FLOWER_TINTS.length] : undefined,
      });
    }
  }
}

/** 4. Monastero dei Benedettini & Giardino Via Biblioteca — cloister & shaded monastery gardens. */
function dressBenedettiniGardens(ctx: DressingContext): void {
  const density = ctx.isSoftwareGl ? 0.55 : 1.0;
  const zones: readonly [number, number, number, number][] = [
    [-654, -574, -292, -282],
    [-600, -574, -279, -259],
  ];
  for (const [x0, x1, z0, z1] of zones) {
    fillRectWithGrassCarpet(ctx, x0 + 0.8, x1 - 0.8, z0 + 0.8, z1 - 0.8, 1.35, {
      colliderMargin: 0.5,
      scaleMin: 1.02,
      scaleMax: 1.48,
    });
    const count = Math.round(24 * density);
    for (let i = 0; i < count; i++) {
      const x = x0 + 1.2 + ctx.rng() * (x1 - x0 - 2.4);
      const z = z0 + 1.2 + ctx.rng() * (z1 - z0 - 2.4);
      if (ctx.onRoad(x, z) || isBlockedByColliders(x, z, 0.9, ctx.colliders, ctx.circles)) continue;
      const y = ctx.getGroundHeight(x, z);
      const keys: readonly NatureGlbKey[] = [
        'fern',
        'bush_flowers',
        'flower_group_2',
        'flower_single',
        'clover',
        'grass',
        'plant_big',
        'mushroom',
      ];
      const key = keys[i % keys.length];
      ctx.collector.add({
        key,
        x,
        y,
        z,
        yaw: ctx.rng() * Math.PI * 2,
        scale: 0.82 + ctx.rng() * 0.36,
        tintHex: key.startsWith('flower') ? FLOWER_TINTS[i % FLOWER_TINTS.length] : undefined,
      });
    }
  }
  addSteppingPath(
    ctx,
    [
      [-642, -287],
      [-622, -287],
      [-602, -285],
      [-588, -273],
    ],
    2.4,
    'rock_path_square_wide',
    1.0,
  );
}

/** 5. Piazza dei Martiri, Giardino Proserpina, Stazione Centrale, Viale Africa, Piazza Europa & Piazza Nettuno. */
function dressProserpinaAndLungomare(ctx: DressingContext): void {
  const density = ctx.isSoftwareGl ? 0.55 : 1.0;

  // Piazza dei Martiri North & South green lawns + Giardinetto Nord pocket park
  fillPolygonWithGrassCarpet(ctx, PIAZZA_MARTIRI_NORTH_LAWN_POLYGON, 1.35, {
    fixedY: PIAZZA_MARTIRI_LAWN_Y,
    checkRoad: false,
    colliderMargin: 0.45,
    scaleMin: 1.05,
    scaleMax: 1.5,
    exclude: (x, z) =>
      Math.hypot(x - PIAZZA_MARTIRI_MONUMENT_TERRACE.x, z - PIAZZA_MARTIRI_MONUMENT_TERRACE.z) <
      PIAZZA_MARTIRI_MONUMENT_TERRACE.radius + 0.8,
  });
  fillPolygonWithGrassCarpet(ctx, PIAZZA_MARTIRI_SOUTH_LAWN_POLYGON, 1.35, {
    fixedY: PIAZZA_MARTIRI_LAWN_Y,
    checkRoad: false,
    colliderMargin: 0.45,
    scaleMin: 1.05,
    scaleMax: 1.5,
  });
  fillPolygonWithGrassCarpet(ctx, GIARDINETTO_NORD_POLYGON, 1.35, {
    fixedY: GIARDINETTO_NORD_Y,
    checkRoad: false,
    colliderMargin: 0.45,
    scaleMin: 1.02,
    scaleMax: 1.46,
  });

  // Stazione Centrale — Piazza Papa Giovanni XXIII North & South landscaped crescent lawns
  {
    const rcX = PIAZZA_GIOVANNI_XXIII_CENTER.x;
    const rcZ = PIAZZA_GIOVANNI_XXIII_CENTER.z;
    const r = 29.0;
    for (const isNorth of [true, false]) {
      const zCut = isNorth ? -583.5 : -562.5;
      const dzCut = zCut - rcZ;
      const halfSpanX = Math.sqrt(Math.max(16, r * r - dzCut * dzCut));
      const pts: Point2D[] = [];
      const steps = 16;
      const a0 = Math.atan2(dzCut, -halfSpanX);
      const a1 = Math.atan2(dzCut, halfSpanX);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = isNorth ? a0 + (a1 - a0) * t : a1 + (a0 - a1) * t;
        pts.push([rcX + Math.cos(a) * r, rcZ + Math.sin(a) * r]);
      }
      fillPolygonWithGrassCarpet(ctx, pts, 1.45, {
        fixedY: 0.30,
        checkRoad: false,
        colliderMargin: 0.5,
        scaleMin: 1.02,
        scaleMax: 1.46,
      });
    }
  }

  // Viale Africa central green median grass tufts & Piazza Galatea roundabout lawn
  const medianStep = ctx.isSoftwareGl ? 2.4 : 1.35;
  for (const seg of VIALE_AFRICA_MEDIAN_SEGMENTS) {
    for (let i = 0; i < seg.length - 1; i++) {
      const [x0, z0] = seg[i];
      const [x1, z1] = seg[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 2.0) continue;
      const nx = -dz / len;
      const nz = dx / len;
      const count = Math.max(1, Math.floor((len - 0.6) / medianStep));
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        const sideOff = (ctx.rng() - 0.5) * 0.65;
        const gx = x0 + dx * t + nx * sideOff;
        const gz = z0 + dz * t + nz * sideOff;
        addGrassTuft(ctx, gx, 0.26, gz, 0.92, 1.32, LAWN_GRASS_TINTS);
      }
    }
  }
  fillEllipseWithGrassCarpet(
    ctx,
    PIAZZA_GALATEA_ROUNDABOUT.cx,
    PIAZZA_GALATEA_ROUNDABOUT.cz,
    PIAZZA_GALATEA_ROUNDABOUT.rx * 0.66,
    PIAZZA_GALATEA_ROUNDABOUT.rz * 0.66,
    1.35,
    { fixedY: 0.34, checkRoad: false, checkColliders: false, scaleMin: 1.02, scaleMax: 1.46 },
  );

  // Giardino della Fontana di Proserpina — grass carpet + rich botanical accents
  {
    fillPolygonWithGrassCarpet(ctx, GIARDINO_PROSERPINA_SOUTH_POLYGON, 1.35, {
      fixedY: GIARDINO_PROSERPINA_Y,
      checkRoad: false,
      colliderMargin: 0.45,
      scaleMin: 1.05,
      scaleMax: 1.5,
      exclude: (x, z) =>
        pointInPolygon2D(x, z, GIARDINO_PROSERPINA_FOUNTAIN_POLYGON) ||
        Math.hypot(x - 1052, z + 488) < 9.8,
    });

    const pb = polygonBounds(GIARDINO_PROSERPINA_SOUTH_POLYGON);
    const target = Math.round(32 * density);
    let placed = 0;
    for (let a = 0; a < target * 6 && placed < target; a++) {
      const x = pb.minX + 1.5 + ctx.rng() * (pb.maxX - pb.minX - 3.0);
      const z = pb.minZ + 1.5 + ctx.rng() * (pb.maxZ - pb.minZ - 3.0);
      if (!pointInPolygon2D(x, z, GIARDINO_PROSERPINA_SOUTH_POLYGON)) continue;
      if (Math.hypot(x - 1052, z + 488) < 9.5) continue;
      if (ctx.onRoad(x, z) || isBlockedByColliders(x, z, 0.9, ctx.colliders, ctx.circles)) continue;
      const keys: readonly NatureGlbKey[] = [
        'bush_flowers',
        'flower_group_1',
        'flower_group_2',
        'fern',
        'plant_big',
        'grass',
        'rock_medium_1',
        'pebble_round',
      ];
      const key = keys[placed % keys.length];
      ctx.collector.add({
        key,
        x,
        y: GIARDINO_PROSERPINA_Y,
        z,
        yaw: ctx.rng() * Math.PI * 2,
        scale: key === 'rock_medium_1' ? 0.65 : 0.85 + ctx.rng() * 0.35,
        tintHex: key.startsWith('flower')
          ? FLOWER_TINTS[placed % FLOWER_TINTS.length]
          : key.startsWith('rock')
            ? LAVA_ROCK_TINTS[placed % LAVA_ROCK_TINTS.length]
            : undefined,
      });
      placed++;
    }
  }

  // Piazza Europa Parco Ovest — dense grass carpet + shrubs & volcanic accents
  {
    fillPolygonWithGrassCarpet(ctx, PIAZZA_EUROPA_PARCO_OVEST_POLYGON, 1.55, {
      colliderMargin: 0.5,
      scaleMin: 1.06,
      scaleMax: 1.52,
    });
    const pb = polygonBounds(PIAZZA_EUROPA_PARCO_OVEST_POLYGON);
    const target = Math.round(42 * density);
    let placed = 0;
    for (let a = 0; a < target * 6 && placed < target; a++) {
      const x = pb.minX + 1.5 + ctx.rng() * (pb.maxX - pb.minX - 3.0);
      const z = pb.minZ + 1.5 + ctx.rng() * (pb.maxZ - pb.minZ - 3.0);
      if (!pointInPolygon2D(x, z, PIAZZA_EUROPA_PARCO_OVEST_POLYGON)) continue;
      if (ctx.onRoad(x, z) || isBlockedByColliders(x, z, 1.0, ctx.colliders, ctx.circles)) continue;
      const y = ctx.getGroundHeight(x, z);
      const keys: readonly NatureGlbKey[] = [
        'bush',
        'bush_flowers',
        'tall_grass',
        'grass_wispy',
        'flower_group_1',
        'fern',
        'rock_medium_2',
        'pebble_round',
      ];
      const key = keys[placed % keys.length];
      ctx.collector.add({
        key,
        x,
        y,
        z,
        yaw: ctx.rng() * Math.PI * 2,
        scale: key.startsWith('rock') ? 0.72 : 0.85 + ctx.rng() * 0.38,
        tintHex: key.startsWith('rock') ? LAVA_ROCK_TINTS[placed % LAVA_ROCK_TINTS.length] : undefined,
      });
      placed++;
    }
  }

  // Piazza Nettuno 7 landscaped parterres — dense wind-swaying low grass + flowers & rocks
  const nettunoPerBed = ctx.isSoftwareGl ? 4 : 7;
  for (let idx = 0; idx < PIAZZA_NETTUNO_PARTERRES.length; idx++) {
    const poly = PIAZZA_NETTUNO_PARTERRES[idx];
    const nettunoY = LUNGOMARE_STATIONS.piazzaNettuno.plazaY + 0.34;
    fillPolygonWithGrassCarpet(ctx, poly, 1.15, {
      fixedY: nettunoY,
      checkRoad: false,
      checkColliders: false,
      scaleMin: 1.02,
      scaleMax: 1.44,
    });
    const pb = polygonBounds(poly);
    let placed = 0;
    for (let a = 0; a < nettunoPerBed * 5 && placed < nettunoPerBed; a++) {
      const x = pb.minX + 0.8 + ctx.rng() * Math.max(0.5, pb.maxX - pb.minX - 1.6);
      const z = pb.minZ + 0.8 + ctx.rng() * Math.max(0.5, pb.maxZ - pb.minZ - 1.6);
      if (!pointInPolygon2D(x, z, poly)) continue;
      if (ctx.onRoad(x, z)) continue;
      const keys: readonly NatureGlbKey[] = [
        'flower_group_1',
        'flower_group_2',
        'grass_wispy',
        'plant_big',
        'pebble_square',
        'rock_medium_1',
      ];
      const key = keys[(idx + placed) % keys.length];
      ctx.collector.add({
        key,
        x,
        y: nettunoY,
        z,
        yaw: ctx.rng() * Math.PI * 2,
        scale: key.startsWith('rock') ? 0.55 : 0.82 + ctx.rng() * 0.3,
        tintHex: key.startsWith('rock') ? LAVA_ROCK_TINTS[placed % LAVA_ROCK_TINTS.length] : undefined,
      });
      placed++;
    }
  }
}

/** 6. Parco Gioeni Volcanic Park, Porto Sud Roundabouts & La Playa Coastal Dunes. */
function dressParcoGioeniAndLaPlaya(ctx: DressingContext): void {
  const density = ctx.isSoftwareGl ? 0.55 : 1.0;

  // Parco Gioeni South panoramic lawn & surrounding green slopes around (-343.4, -2358.0)
  const { southLawnX, southLawnZ } = TONDO_GIOENI_REAL_COORDS;
  fillEllipseWithGrassCarpet(ctx, southLawnX, southLawnZ, 22.0, 22.0, 1.6, {
    fixedY: 0.18,
    checkRoad: true,
    checkColliders: true,
    colliderMargin: 0.55,
    scaleMin: 1.08,
    scaleMax: 1.56,
  });

  const gioeniCount = Math.round(34 * density);
  for (let i = 0; i < gioeniCount; i++) {
    const ang = (i / gioeniCount) * Math.PI * 2 + ctx.rng() * 0.2;
    const rad = 5.5 + ctx.rng() * 14.0;
    const x = southLawnX + Math.cos(ang) * rad;
    const z = southLawnZ + Math.sin(ang) * rad;
    if (ctx.onRoad(x, z) || isBlockedByColliders(x, z, 1.0, ctx.colliders, ctx.circles)) continue;
    const y = ctx.getGroundHeight(x, z);
    const keys: readonly NatureGlbKey[] = [
      'rock_medium_1',
      'rock_medium_2',
      'tall_grass',
      'grass_wispy',
      'bush_flowers',
      'fern',
      'mushroom',
      'mushroom_shelf',
      'pebble_square',
    ];
    const key = keys[i % keys.length];
    ctx.collector.add({
      key,
      x,
      y,
      z,
      yaw: ctx.rng() * Math.PI * 2,
      scale: key.startsWith('rock') ? 0.78 + ctx.rng() * 0.45 : 0.85 + ctx.rng() * 0.35,
      tintHex: key.startsWith('rock') ? LAVA_ROCK_TINTS[i % LAVA_ROCK_TINTS.length] : undefined,
    });
  }
  // Weathered dead tree accent on volcanic fringe of Parco Gioeni
  const deadGx = southLawnX + 12.5;
  const deadGz = southLawnZ - 9.5;
  if (!ctx.onRoad(deadGx, deadGz) && !isBlockedByColliders(deadGx, deadGz, 1.2, ctx.colliders, ctx.circles)) {
    const gy = ctx.getGroundHeight(deadGx, deadGz);
    ctx.collector.addTreeByHeight('dead', deadGx, gy, deadGz, 6.2, 1.3, 211);
  }

  // Carpet every Southern Catania / Airport roundabout center green island with wind-swaying grass
  for (const j of PORTO_SUD_JUNCTIONS) {
    if (j.kind !== 'roundabout' || !j.islandRadius || j.islandRadius < 4.0) continue;
    fillEllipseWithGrassCarpet(ctx, j.x, j.z, j.islandRadius - 0.7, j.islandRadius - 0.7, 1.45, {
      checkRoad: false,
      checkColliders: false,
      scaleMin: 1.02,
      scaleMax: 1.46,
    });
  }

  // La Playa Coastal Pinewood & Sandy Dune Scrub (z = 1590..2490) — dense coastal grass carpet + flora
  const playaGrassCount = Math.round(360 * density);
  for (let i = 0; i < playaGrassCount; i++) {
    const z = 1590 + (i / playaGrassCount) * 900 + (ctx.rng() - 0.5) * 6;
    const shore = coastXAtZ(z);
    const x = shore - 50 - ctx.rng() * 38;
    if (ctx.onRoad(x, z) || isBlockedByColliders(x, z, 0.85, ctx.colliders, ctx.circles)) continue;
    const y = ctx.getGroundHeight(x, z);
    addGrassTuft(ctx, x, y, z, 1.12, 1.62, COAST_GRASS_TINTS);
  }

  const playaCount = Math.round(95 * density);
  for (let i = 0; i < playaCount; i++) {
    const z = 1590 + (i / playaCount) * 900 + (ctx.rng() - 0.5) * 8;
    const shore = coastXAtZ(z);
    const x = shore - 52 - ctx.rng() * 34;
    if (ctx.onRoad(x, z) || isBlockedByColliders(x, z, 1.2, ctx.colliders, ctx.circles)) continue;
    const y = ctx.getGroundHeight(x, z);
    const yaw = ctx.rng() * Math.PI * 2;
    const roll = ctx.rng();
    if (roll < 0.34) {
      ctx.collector.add({
        key: ctx.rng() < 0.55 ? 'tall_grass' : 'grass_wispy',
        x,
        y,
        z,
        yaw,
        scale: 0.95 + ctx.rng() * 0.45,
        tintHex: COAST_GRASS_TINTS[i % COAST_GRASS_TINTS.length],
      });
    } else if (roll < 0.56) {
      ctx.collector.add({
        key: ctx.rng() < 0.6 ? 'bush' : 'bush_flowers',
        x,
        y,
        z,
        yaw,
        scale: 0.8 + ctx.rng() * 0.45,
      });
    } else if (roll < 0.74) {
      ctx.collector.add({
        key: ctx.rng() < 0.5 ? 'rock_medium_1' : 'pebble_round',
        x,
        y,
        z,
        yaw,
        scale: 0.75 + ctx.rng() * 0.5,
      });
    } else if (roll < 0.88) {
      ctx.collector.add({
        key: ctx.rng() < 0.6 ? 'mushroom' : 'mushroom_shelf',
        x,
        y,
        z,
        yaw,
        scale: 0.9 + ctx.rng() * 0.35,
      });
    } else if (i % 14 === 0) {
      ctx.collector.addTreeByHeight('dead', x, y, z, 4.8 + ctx.rng() * 1.8, yaw, i + 307);
    } else {
      ctx.collector.add({
        key: 'fern',
        x,
        y,
        z,
        yaw,
        scale: 0.85 + ctx.rng() * 0.35,
      });
    }
  }
}

/**
 * Populates rich, deterministic GLB nature dressing and dense wind-swaying low-grass carpets
 * across Catania's major parks, plazas, gardens, roundabouts, and coastal green fringes.
 */
export function populateCataniaNatureDressing(
  collector: NatureInstancedCollector,
  colliders: readonly AABB[],
  circles: readonly CircleCollider[],
  onRoad: (x: number, z: number) => boolean,
  getGroundHeight: (x: number, z: number) => number,
  isSoftwareGl = false,
): void {
  const ctx: DressingContext = {
    collector,
    colliders,
    circles,
    onRoad,
    getGroundHeight,
    isSoftwareGl,
    rng: mulberry32(2026095),
  };

  dressVillaBelliniAndPiazzaRoma(ctx);
  dressGiardinoPaciniAndDuomo(ctx);
  dressHistoricPlazas(ctx);
  dressBenedettiniGardens(ctx);
  dressProserpinaAndLungomare(ctx);
  dressParcoGioeniAndLaPlaya(ctx);
}
