import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DUOMO_ETNEA_BLOCKS,
  blockToAABB,
  boxesOverlap,
} from '../src/world/duomoEtneaLayout';
import { VILLA_BELLINI_BLOCKS } from '../src/world/sectors/villaBelliniLayout';
import { CATANIA_NORTH_BLOCKS } from '../src/world/sectors/cataniaNorth';
import { CATANIA_PBR_SPEC } from '../src/world/urban/cataniaMaterials';
import { planCataniaCurtainLots } from '../src/world/urban/cataniaProceduralBuildings';
import {
  STREET_PROPS_KIT,
  generateCataniaStreetPlacements,
  type StreetPropKind,
} from '../src/world/urban/streetPropsKit';
import {
  getTargetUrbanCorridors,
  isPointInlandOfSea,
} from '../src/world/urban/cataniaCorridors';
import {
  isPointInLandmarkZone,
  isBoxInHeroZone,
  isBoxInLandmarkZone,
} from '../src/world/cataniaMasks';
import {
  isPointOnPolylineRoad,
  rectIntersectsAnyPolyline,
} from '../src/world/streetPolylines';
import { makeOBB, obbIntersectsOBB, obbToAABB } from '../src/world/orientedFrame';

describe('Catania Urban Expansion — Zero Overlaps, Sicilian Baroque Curtains, Props & PBR Specs', () => {
  it('enforces pairwise zero-overlap across realigned Duomo-Etnea, Villa Bellini, and Catania North blocks', () => {
    const allBlocks = [
      ...DUOMO_ETNEA_BLOCKS.map((b, i) => ({ tag: `DUOMO[${i}]:${b.name}`, b })),
      ...VILLA_BELLINI_BLOCKS.map((b, i) => ({ tag: `BELLINI[${i}]:${b.name}`, b })),
      ...CATANIA_NORTH_BLOCKS.map((b, i) => ({ tag: `NORTH[${i}]:${b.name}`, b })),
    ];

    const overlaps: string[] = [];
    for (let i = 0; i < allBlocks.length; i++) {
      const a = blockToAABB(allBlocks[i].b);
      for (let j = i + 1; j < allBlocks.length; j++) {
        const b = blockToAABB(allBlocks[j].b);
        if (boxesOverlap(a, b, 0.05)) {
          overlaps.push(`${allBlocks[i].tag} <-> ${allBlocks[j].tag}`);
        }
      }
    }

    assert.deepEqual(
      overlaps,
      [],
      `Found ${overlaps.length} overlapping corridor blocks:\n${overlaps.slice(0, 10).join('\n')}`,
    );
  });

  it('enforces mandatory Catania PBR visual material specifications', () => {
    // Basolato Lavico: volcanic charcoal-grey (#222426 - #2d3033), roughness 0.75-0.85
    assert.ok(CATANIA_PBR_SPEC.basolato.roughness >= 0.75 && CATANIA_PBR_SPEC.basolato.roughness <= 0.85);
    assert.equal(CATANIA_PBR_SPEC.basolato.roughnessMin, 0.75);
    assert.equal(CATANIA_PBR_SPEC.basolato.roughnessMax, 0.85);
    assert.ok(CATANIA_PBR_SPEC.basolato.baseColors.includes('#222426'));
    assert.ok(CATANIA_PBR_SPEC.basolato.baseColors.includes('#2d3033'));

    // Sicilian Baroque warm plaster palette
    for (const hex of ['#d8c39e', '#e6d5b8', '#d9b8a9', '#cfd2d4'] as const) {
      assert.ok(
        (CATANIA_PBR_SPEC.plasterPalette as readonly string[]).includes(hex),
        `Missing required Sicilian plaster color ${hex}`,
      );
    }

    // Syracuse white limestone trim (#f0ede6, roughness 0.70)
    assert.equal(CATANIA_PBR_SPEC.limestoneTrim.color, '#f0ede6');
    assert.equal(CATANIA_PBR_SPEC.limestoneTrim.roughness, 0.7);

    // Dark wrought iron railings (metalness 0.80, roughness 0.40)
    assert.equal(CATANIA_PBR_SPEC.wroughtIron.metalness, 0.8);
    assert.equal(CATANIA_PBR_SPEC.wroughtIron.roughness, 0.4);

    // Sicilian dark green shutters
    assert.equal(CATANIA_PBR_SPEC.shutters.sicilianGreen, '#243b2c');
  });

  it('plans continuous 3-5 story Sicilian Baroque curtains with zero overlaps against roads, heroes, monuments, sea, and each other', () => {
    const lots = planCataniaCurtainLots();
    assert.ok(lots.length >= 40, `Expected >= 40 procedural curtain lots, got ${lots.length}`);

    const obbs = lots.map((lot) => makeOBB(lot.cx, lot.cz, lot.lotW * 0.5, lot.lotD * 0.5, lot.yaw));

    for (let i = 0; i < lots.length; i++) {
      const lot = lots[i];
      const obb = obbs[i];
      const aabb = obbToAABB(obb);

      assert.ok(lot.floors >= 3 && lot.floors <= 5, `Lot #${i} floors (${lot.floors}) must be 3..5`);
      assert.ok(lot.height >= 10 && lot.height <= 20, `Lot #${i} height (${lot.height}) out of 3-5 story range`);
      assert.ok(lot.paletteIdx >= 0 && lot.paletteIdx < CATANIA_PBR_SPEC.plasterPalette.length);
      assert.equal(isPointInlandOfSea(lot.cx, lot.cz, 4.0), true, `Lot #${i} intrudes into the Ionian Sea`);

      assert.equal(
        isBoxInHeroZone(aabb.minX, aabb.maxX, aabb.minZ, aabb.maxZ, 0),
        false,
        `Lot #${i} (${lot.corridorId}) intrudes into Hero OBB`,
      );
      assert.equal(
        isBoxInLandmarkZone(aabb.minX, aabb.maxX, aabb.minZ, aabb.maxZ, 0),
        false,
        `Lot #${i} (${lot.corridorId}) intrudes into Monument Precinct`,
      );
      assert.equal(
        rectIntersectsAnyPolyline(lot.cx, lot.cz, aabb.maxX - aabb.minX, aabb.maxZ - aabb.minZ, 0),
        false,
        `Lot #${i} (${lot.corridorId}) intrudes into a road polyline`,
      );

      for (let j = i + 1; j < lots.length; j++) {
        assert.equal(
          obbIntersectsOBB(obb, obbs[j], 0),
          false,
          `Curtain lots #${i} (${lot.corridorId}) and #${j} (${lots[j].corridorId}) overlap`,
        );
      }
    }
  });

  it('generates deterministic street furniture, lighting, and Mediterranean trees across historic center, Viale Africa & Lungomare with zero road/monument intrusions', () => {
    const corridors = getTargetUrbanCorridors();
    assert.ok(corridors.some((c) => c.style === 'historic'), 'Expected historic corridors');
    assert.ok(corridors.some((c) => c.id.includes('viale_africa')), 'Expected Viale Africa corridor');
    assert.ok(corridors.some((c) => c.id.includes('lungomare')), 'Expected Lungomare corridor');

    const placements = generateCataniaStreetPlacements();
    const secondRun = generateCataniaStreetPlacements();
    assert.equal(placements.length, secondRun.length, 'Street prop placements must be deterministic');
    assert.ok(placements.length >= 200, `Expected >= 200 urban street props, got ${placements.length}`);

    const counts = new Map<StreetPropKind, number>();
    for (const p of placements) {
      counts.set(p.kind, (counts.get(p.kind) ?? 0) + 1);
      assert.ok(STREET_PROPS_KIT[p.kind], `Unknown prop kind ${p.kind}`);

      // Strictly outside all carriageways and landmark precincts
      assert.equal(
        isPointOnPolylineRoad(p.x, p.z, 0.1),
        false,
        `Prop ${p.kind} at (${p.x}, ${p.z}) on ${p.corridorId} sits inside a road carriageway`,
      );
      assert.equal(
        isPointInLandmarkZone(p.x, p.z, 1.5),
        false,
        `Prop ${p.kind} at (${p.x}, ${p.z}) on ${p.corridorId} sits inside a monument precinct`,
      );
      assert.equal(
        isPointInlandOfSea(p.x, p.z, 2.0),
        true,
        `Prop ${p.kind} at (${p.x}, ${p.z}) on ${p.corridorId} sits in the sea`,
      );
    }

    const requiredKinds: StreetPropKind[] = [
      'lamp_classic',
      'lamp_modern',
      'traffic_light',
      'bench',
      'bollard',
      'bike_rack',
      'street_sign',
      'shop_sign',
      'tree_bitter_orange',
      'tree_holm_oak',
      'tree_plane',
      'tree_palm',
    ];
    for (const k of requiredKinds) {
      assert.ok((counts.get(k) ?? 0) > 0, `Expected at least one placed instance of ${k}`);
    }
  });
});
