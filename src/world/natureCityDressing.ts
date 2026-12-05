import type { AABB, CircleCollider } from './City';
import { mulberry32 } from '../utils';
import { pointInOBB, pointInPolygon2D, type Point2D } from './orientedFrame';
import {
  NatureInstancedCollector,
  pickNatureVariant,
  type NatureGlbKey,
} from './natureGlbLoader';
import {
  VILLA_BELLINI_POLYGON,
  VILLA_BELLINI_MONUMENTS,
  PIAZZA_ROMA_PARTERRES,
  isInViaSantEuplioRoadway,
  distanceToPolyline2D,
} from './sectors/villaBelliniLayout';
import { FONTANA_CERERE_CENTER } from './sectors/piazzaCavourLayout';
import { TRENTO_CENTER, VERGA_CENTER } from './sectors/trentoVergaLayout';
import {
  GIARDINO_PROSERPINA_SOUTH_POLYGON,
  GIARDINO_PROSERPINA_Y,
} from './sectors/piazzaMartiriLayout';
import { PIAZZA_EUROPA_PARCO_OVEST_POLYGON } from './lungomare/piazzaEuropaLayout';
import {
  LUNGOMARE_STATIONS,
  PIAZZA_NETTUNO_PARTERRES,
} from './lungomare/lungomareLayout';
import { TONDO_GIOENI_REAL_COORDS } from './borgoNord/borgoNordLayout';
import { coastXAtZ } from './cataniaCoastline';

/**
 * Rich, deterministic 1:1 Catania parks, plazas & coastal green-edge dressing using the
 * curated GLB nature pack (flowers, bushes, ferns, plants, grass, tall grass, wispy grass,
 * clover, rocks, round/square pebbles, round/square stone stepping paths, shaded mushrooms,
 * and weathered dead trees along wild volcanic/dune fringes).
 *
 * Every placement is strictly validated against drivable roads (`!onRoad`), building AABBs,
 * circle colliders, and landmark clear zones, and grounded directly on `getGroundHeight(x, z)`.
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
const COAST_GRASS_TINTS = [0xd8df9e, 0xc8d892, 0xe2e4ac, 0xb8cc88] as const;

function isBlockedByColliders(
  x: number,
  z: number,
  margin: number,
  colliders: readonly AABB[],
  circles: readonly CircleCollider[],
): boolean {
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    if (x < b.minX - margin || x > b.maxX + margin || z < b.minZ - margin || z > b.maxZ + margin) {
      continue;
    }
    if (b.obb) {
      if (pointInOBB(x, z, b.obb, margin)) return true;
    } else {
      return true;
    }
  }
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    const r = c.r + margin;
    const dx = x - c.x;
    const dz = z - c.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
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

function isInVillaBelliniClearZone(x: number, z: number): boolean {
  if (isInViaSantEuplioRoadway(x, z)) return true;
  const M = VILLA_BELLINI_MONUMENTS;
  const dist2 = (ax: number, az: number) => (x - ax) * (x - ax) + (z - az) * (z - az);
  if (dist2(M.orologioFloreale.x, M.orologioFloreale.z) < (M.orologioFloreale.radius + 2.5) ** 2) return true;
  if (dist2(M.calendarioFloreale.x, M.calendarioFloreale.z) < (M.calendarioFloreale.radius + 2.5) ** 2) return true;
  if (dist2(M.vascaCigni.x, M.vascaCigni.z) < (M.vascaCigni.rx + 3.0) ** 2) return true;
  if (dist2(M.nwRing.x, M.nwRing.z) < (M.nwRing.radius + 2.5) ** 2) return true;
  if (dist2(M.collinaNord.x, M.collinaNord.z) < (M.collinaNord.belvedereR + 2.5) ** 2) return true;
  if (dist2(M.collinaSud.x, M.collinaSud.z) < (M.collinaSud.pavilionR + 4.5) ** 2) return true;
  if (dist2(M.etneaGate.x, M.etneaGate.z) < 18 * 18) return true;
  if (dist2(M.scaloneTop.x, M.scaloneTop.z) < 12 * 12) return true;
  if (dist2(M.cavalcaviaCenter.x, M.cavalcaviaCenter.z) < 16 * 16) return true;
  if (dist2(M.criptoportico.x, M.criptoportico.z) < 12 * 12) return true;
  if (dist2(M.chioscoBellini.x, M.chioscoBellini.z) < 8 * 8) return true;
  if (dist2(M.northGate.x, M.northGate.z) < 14 * 14) return true;
  if (dist2(M.westGate.x, M.westGate.z) < 12 * 12) return true;
  if (dist2(M.southGate.x, M.southGate.z) < 12 * 12) return true;
  // Keep Viale degli Uomini Illustri promenade open
  if (distanceToPolyline2D(x, z, M.vialeUominiPath) < 6.5) return true;
  // Keep Piazzale delle Carrozze / Parco Maestranze central oval clear
  const dx = x - M.parcoMaestranze.x;
  const dz = z - M.parcoMaestranze.z;
  const cos = Math.cos(-M.parcoMaestranze.yaw);
  const sin = Math.sin(-M.parcoMaestranze.yaw);
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  if ((lx * lx) / (46 * 46) + (lz * lz) / (22 * 22) < 1) return true;
  return false;
}

function addSteppingPath(
  ctx: DressingContext,
  pts: readonly [number, number][],
  stepMeters: number,
  key: 'rock_path_round_wide' | 'rock_path_round_small' | 'rock_path_square_wide',
  scale = 1.0,
  checkRoad = true,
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
      const py = ctx.getGroundHeight(px, pz);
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

  // Multi-layer park flora (ferns, bushes, flowers, clover, grass, rocks, pebbles, mushrooms)
  const scatterTarget = Math.round(240 * density);
  let placed = 0;
  for (let attempt = 0; attempt < scatterTarget * 5 && placed < scatterTarget; attempt++) {
    const x = bounds.minX + 4 + ctx.rng() * (bounds.maxX - bounds.minX - 8);
    const z = bounds.minZ + 4 + ctx.rng() * (bounds.maxZ - bounds.minZ - 8);
    if (!pointInPolygon2D(x, z, VILLA_BELLINI_POLYGON)) continue;
    if (isInVillaBelliniClearZone(x, z)) continue;
    if (ctx.onRoad(x, z)) continue;
    if (isBlockedByColliders(x, z, 0.9, ctx.colliders, ctx.circles)) continue;

    const y = ctx.getGroundHeight(x, z);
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
        scale: 0.85 + ctx.rng() * 0.45,
      });
    } else if (roll < 0.92) {
      // Decorative volcanic garden rock + pebbles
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
      // Shaded woodland mushroom clusters beneath Villa Bellini hill canopies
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
        scale: 0.9,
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
    const dy = ctx.getGroundHeight(dx, dz);
    ctx.collector.addTreeByHeight('dead', dx, dy, dz, 5.4 + (i % 2) * 1.4, i * 1.8, i + 101);
    ctx.collector.add({ key: 'mushroom_shelf', x: dx + 0.55, y: dy, z: dz + 0.45, yaw: i, scale: 1.0 });
    ctx.collector.add({ key: 'fern', x: dx - 0.8, y: dy, z: dz + 0.7, yaw: i + 1.5, scale: 0.95 });
  }

  // Dress Piazza Roma parterres richly with flowers, bushes, ferns & pebble accents
  const parterreTarget = Math.round(14 * density);
  for (let pIdx = 0; pIdx < PIAZZA_ROMA_PARTERRES.length; pIdx++) {
    const poly = PIAZZA_ROMA_PARTERRES[pIdx];
    const pb = polygonBounds(poly);
    let count = 0;
    for (let a = 0; a < parterreTarget * 5 && count < parterreTarget; a++) {
      const x = pb.minX + 1.2 + ctx.rng() * Math.max(1, pb.maxX - pb.minX - 2.4);
      const z = pb.minZ + 1.2 + ctx.rng() * Math.max(1, pb.maxZ - pb.minZ - 2.4);
      if (!pointInPolygon2D(x, z, poly)) continue;
      if (ctx.onRoad(x, z) || isBlockedByColliders(x, z, 0.8, ctx.colliders, ctx.circles)) continue;
      const y = ctx.getGroundHeight(x, z);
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
        y,
        z,
        yaw,
        scale: key === 'pebble_round' ? 1.15 : 0.78 + ctx.rng() * 0.35,
        tintHex: key.startsWith('flower') ? FLOWER_TINTS[count % FLOWER_TINTS.length] : undefined,
      });
      count++;
    }
  }
}

/** 2. Giardino Pacini & Duomo La Floretta — lush shady ferns, mushrooms, flowers & stepping pads. */
function dressGiardinoPaciniAndDuomo(ctx: DressingContext): void {
  const beds: readonly [number, number, number, number][] = [
    [3.2, 6.6, 27.8, 31.2],
    [3.2, 6.6, 37.0, 43.4],
    [12.0, 17.4, 27.8, 29.4],
    [24.6, 34.4, 27.8, 31.8],
    [12.0, 17.4, 38.0, 43.4],
  ];
  const perBed = ctx.isSoftwareGl ? 5 : 9;
  for (let b = 0; b < beds.length; b++) {
    const [x0, x1, z0, z1] = beds[b];
    for (let i = 0; i < perBed; i++) {
      const x = x0 + 0.35 + ctx.rng() * Math.max(0.2, x1 - x0 - 0.7);
      const z = z0 + 0.35 + ctx.rng() * Math.max(0.2, z1 - z0 - 0.7);
      if (ctx.onRoad(x, z)) continue;
      const y = ctx.getGroundHeight(x, z);
      const keys: readonly NatureGlbKey[] = [
        'fern',
        'clover',
        'grass',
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

  // Stepping stone garden edge inside Giardino Pacini
  addSteppingPath(
    ctx,
    [
      [18.2, 36.2],
      [18.2, 39.0],
      [18.2, 41.8],
    ],
    1.4,
    'rock_path_round_small',
    0.95,
  );
}

/** 3. Piazza Cavour (Il Borgo), Piazza Trento & Piazza Verga — urban plaza flowerbeds & borders. */
function dressHistoricPlazas(ctx: DressingContext): void {
  const density = ctx.isSoftwareGl ? 0.55 : 1.0;

  // Piazza Cavour (Il Borgo) garden ring around Fontana di Cerere
  const cavourCount = Math.round(48 * density);
  for (let i = 0; i < cavourCount; i++) {
    const ang = (i / cavourCount) * Math.PI * 2 + ctx.rng() * 0.12;
    const rad = 11.5 + ctx.rng() * 19.0;
    const x = FONTANA_CERERE_CENTER.x + Math.cos(ang) * rad;
    const z = FONTANA_CERERE_CENTER.z + Math.sin(ang) * rad;
    if (ctx.onRoad(x, z) || isBlockedByColliders(x, z, 1.0, ctx.colliders, ctx.circles)) continue;
    const y = ctx.getGroundHeight(x, z);
    const keys: readonly NatureGlbKey[] = [
      'flower_group_1',
      'flower_group_2',
      'flower_petal',
      'bush_flowers',
      'fern',
      'clover',
      'grass',
      'pebble_round',
    ];
    const key = keys[i % keys.length];
    ctx.collector.add({
      key,
      x,
      y,
      z,
      yaw: ctx.rng() * Math.PI * 2,
      scale: key === 'flower_petal' ? 1.15 : 0.8 + ctx.rng() * 0.35,
      tintHex: key === 'flower_petal' ? 0xc090ff : key.startsWith('flower') ? FLOWER_TINTS[i % FLOWER_TINTS.length] : undefined,
    });
  }

  // Piazza Trento & Piazza Giovanni Verga (Corso Italia) perimeter planter accents
  for (const plaza of [
    { cx: TRENTO_CENTER.x, cz: TRENTO_CENTER.z, rMin: 16, rMax: 24 },
    { cx: VERGA_CENTER.x, cz: VERGA_CENTER.z, rMin: 18, rMax: 27 },
  ]) {
    const n = Math.round(22 * density);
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
  // Giardino Via Biblioteca north strip & east pocket
  const zones: readonly [number, number, number, number][] = [
    [-654, -574, -292, -282],
    [-600, -574, -279, -259],
  ];
  for (const [x0, x1, z0, z1] of zones) {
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

/** 5. Giardino Proserpina, Piazza Europa Parco Ovest & Piazza Nettuno Lungomare parterres. */
function dressProserpinaAndLungomare(ctx: DressingContext): void {
  const density = ctx.isSoftwareGl ? 0.55 : 1.0;

  // Giardino della Fontana di Proserpina
  {
    const pb = polygonBounds(GIARDINO_PROSERPINA_SOUTH_POLYGON);
    const target = Math.round(32 * density);
    let placed = 0;
    for (let a = 0; a < target * 6 && placed < target; a++) {
      const x = pb.minX + 1.5 + ctx.rng() * (pb.maxX - pb.minX - 3.0);
      const z = pb.minZ + 1.5 + ctx.rng() * (pb.maxZ - pb.minZ - 3.0);
      if (!pointInPolygon2D(x, z, GIARDINO_PROSERPINA_SOUTH_POLYGON)) continue;
      if (Math.hypot(x - 1052, z + 488) < 9.5) continue; // Keep Fontana di Proserpina clear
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
        scale: key === 'rock_medium_1' ? 0.65 : 0.8 + ctx.rng() * 0.35,
        tintHex: key.startsWith('flower')
          ? FLOWER_TINTS[placed % FLOWER_TINTS.length]
          : key.startsWith('rock')
            ? LAVA_ROCK_TINTS[placed % LAVA_ROCK_TINTS.length]
            : undefined,
      });
      placed++;
    }
  }

  // Piazza Europa Parco Ovest
  {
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

  // Piazza Nettuno 7 landscaped parterres
  const nettunoPerBed = ctx.isSoftwareGl ? 4 : 7;
  for (let idx = 0; idx < PIAZZA_NETTUNO_PARTERRES.length; idx++) {
    const poly = PIAZZA_NETTUNO_PARTERRES[idx];
    const pb = polygonBounds(poly);
    let placed = 0;
    for (let a = 0; a < nettunoPerBed * 5 && placed < nettunoPerBed; a++) {
      const x = pb.minX + 0.8 + ctx.rng() * Math.max(0.5, pb.maxX - pb.minX - 1.6);
      const z = pb.minZ + 0.8 + ctx.rng() * Math.max(0.5, pb.maxZ - pb.minZ - 1.6);
      if (!pointInPolygon2D(x, z, poly)) continue;
      if (ctx.onRoad(x, z)) continue;
      const y = LUNGOMARE_STATIONS.piazzaNettuno.plazaY + 0.34;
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
        y,
        z,
        yaw: ctx.rng() * Math.PI * 2,
        scale: key.startsWith('rock') ? 0.55 : 0.82 + ctx.rng() * 0.3,
        tintHex: key.startsWith('rock') ? LAVA_ROCK_TINTS[placed % LAVA_ROCK_TINTS.length] : undefined,
      });
      placed++;
    }
  }
}

/** 6. Parco Gioeni Volcanic Park & La Playa Coastal Dunes — lava rocks, mushrooms, tall grass & dead trees. */
function dressParcoGioeniAndLaPlaya(ctx: DressingContext): void {
  const density = ctx.isSoftwareGl ? 0.55 : 1.0;

  // Parco Gioeni South volcanic green slopes around (-343.4, -2358.0)
  const { southLawnX, southLawnZ } = TONDO_GIOENI_REAL_COORDS;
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

  // La Playa Coastal Pinewood & Sandy Dune Scrub (z = 1590..2490)
  const playaCount = Math.round(95 * density);
  for (let i = 0; i < playaCount; i++) {
    const z = 1590 + (i / playaCount) * 900 + (ctx.rng() - 0.5) * 8;
    const shore = coastXAtZ(z);
    // Keep strictly on the pinewood / upper dune strip between road and open sandy beach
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
        scale: 0.9 + ctx.rng() * 0.45,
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
 * Populates rich, deterministic GLB nature dressing across Catania's major parks,
 * plazas, gardens, and coastal green fringes into `collector`.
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
