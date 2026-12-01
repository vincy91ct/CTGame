import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildCoverageManifest,
  classifyDistrict,
  computePolylineLengthMeters,
  matchPolylineAgainstNetwork,
  midpointOfPolyline,
  namesShareKeyToken,
  normalizeStreetName,
  segmentsFromPolyline,
  type CoverageManifest,
  type MonumentCoverageEntry,
  type RawScannedStreet,
} from '../src/world/streetScannerDiff';

describe('streetScannerDiff — Italian street normalization & spatial diff', () => {
  it('normalizes Italian abbreviations, accents, and punctuation consistently', () => {
    assert.equal(normalizeStreetName('P.zza Università'), 'piazza universita');
    assert.equal(normalizeStreetName('C.so Sicilia'), 'corso sicilia');
    assert.equal(normalizeStreetName('V.le Africa'), 'viale africa');
    assert.equal(normalizeStreetName("Via S. Nicolò l'Arena"), 'via san nicolo l arena');
    assert.equal(normalizeStreetName('Via Giuseppe Garibaldi'), 'via giuseppe garibaldi');
  });

  it('matches key street tokens across short vs full OSM variants', () => {
    assert.equal(namesShareKeyToken('Via Giuseppe Garibaldi', 'Via Garibaldi'), true);
    assert.equal(namesShareKeyToken('Piazza Federico di Svevia', 'P.zza Svevia'), true);
    assert.equal(namesShareKeyToken('Via Etnea', 'Via Plebiscito'), false);
    assert.equal(namesShareKeyToken('Via del', 'Via della'), false);
  });

  it('classifies Catania world coordinates into the 4 scanning districts', () => {
    assert.equal(classifyDistrict(0, -100), 'centro_storico'); // Piazza Duomo / Via Etnea
    assert.equal(classifyDistrict(-393, -74), 'centro_storico'); // Porta Garibaldi
    assert.equal(classifyDistrict(548, -218), 'est_picanello'); // Stazione Centrale
    assert.equal(classifyDistrict(649, -358), 'est_picanello'); // Le Ciminiere
    assert.equal(classifyDistrict(-420, -760), 'nord'); // Cibali / Stadio
    assert.equal(classifyDistrict(-600, 300), 'ovest_sud'); // Ovest / Porto Sud
  });

  it('detects hero, sector, name-assisted, and missing polylines accurately', () => {
    const existing = [
      ...segmentsFromPolyline(
        [
          [0, 0],
          [0, -200],
        ],
        14,
        'hero',
        'Via Etnea',
      ),
      ...segmentsFromPolyline(
        [
          [320, -120],
          [520, -120],
        ],
        10,
        'sector',
        'Via Archimede',
      ),
    ];

    // Exact match on Hero artery
    const heroMatch = matchPolylineAgainstNetwork(
      [
        [1.5, -10],
        [1.5, -190],
      ],
      'Via Etnea',
      existing,
    );
    assert.equal(heroMatch.status, 'hero');
    assert.ok(heroMatch.matchedRatio >= 0.95);

    // Name-assisted slightly offset match on Sector street (halfW=5, buffer=9 => 14m spatial, 18.05m name-assisted)
    const sectorMatch = matchPolylineAgainstNetwork(
      [
        [330, -104],
        [510, -104],
      ],
      'Via Archimede Est',
      existing,
      9.0,
    );
    assert.equal(sectorMatch.status, 'sector');
    assert.ok(sectorMatch.matchedRatio >= 0.8);

    // Truly unbuilt street far from existing network
    const missingMatch = matchPolylineAgainstNetwork(
      [
        [-220, 120],
        [-140, 120],
      ],
      'Via della Concordia',
      existing,
    );
    assert.equal(missingMatch.status, 'missing');
    assert.equal(missingMatch.matchedRatio, 0);
  });

  it('builds a deduplicated CoverageManifest with accurate district rollups and priority ordering', () => {
    const existing = segmentsFromPolyline(
      [
        [0, 0],
        [0, -180],
      ],
      14,
      'hero',
      'Via Etnea',
    );

    const rawStreets: RawScannedStreet[] = [
      {
        id: 'etnea_1',
        name: 'Via Etnea',
        category: 'arteria',
        points: [
          [0, -10],
          [0, -170],
        ],
      },
      // Shorter duplicate in same district should be deduplicated
      {
        id: 'etnea_short',
        name: 'Via Etnea',
        category: 'arteria',
        points: [
          [0, -20],
          [0, -60],
        ],
      },
      {
        id: 'missing_centro',
        name: 'Via San Giuliano Nuova',
        category: 'urbana',
        points: [
          [120, -220],
          [210, -220],
        ],
      },
      {
        id: 'missing_est',
        name: 'Via Messina Marina Trasversa',
        category: 'urbana',
        points: [
          [420, -320],
          [560, -320],
        ],
      },
    ];

    const monuments: MonumentCoverageEntry[] = [
      {
        id: 'castello_ursino',
        name: 'Castello Ursino',
        shortName: 'C. Ursino',
        district: 'centro_storico',
        status: 'dettagliato',
        x: -118,
        z: 32.7,
        teleportPos: [-118, 8],
        cameraPos: [-142, 18, -9],
        cameraTarget: [-118, 8, 32.7],
        lat: 37.4989,
        lon: 15.0846,
        summary: 'Castello svevo',
      },
    ];

    const manifest = buildCoverageManifest(rawStreets, existing, monuments, {
      generatedAt: '2026-12-01T00:00:00.000Z',
    });

    assert.equal(manifest.summary.totalStreets, 3);
    assert.equal(manifest.summary.coveredStreets, 1);
    assert.equal(manifest.summary.missingStreets, 2);
    assert.equal(manifest.summary.detailedMonuments, 1);
    // Missing priority streets must sort ahead of already-covered streets
    assert.equal(manifest.streets[0].status, 'missing');
    assert.equal(manifest.streets[1].status, 'missing');
    assert.equal(manifest.streets[2].id, 'etnea_1');
    assert.ok(computePolylineLengthMeters(rawStreets[0].points) > 100);
    assert.deepEqual(midpointOfPolyline([[0, 0], [100, 0]]), [50, 0]);
  });

  it('validates the generated public/data/catania/coverage.json manifest on disk', () => {
    const manifestPath = path.resolve(process.cwd(), 'public/data/catania/coverage.json');
    assert.ok(fs.existsSync(manifestPath), 'coverage.json must exist in public/data/catania/');
    const data = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as CoverageManifest;
    assert.equal(data.version, 1);
    assert.ok(data.summary.totalStreets >= 100);
    assert.ok(data.summary.coveredStreets >= 100);
    assert.ok(data.summary.missingStreets >= 1);
    assert.equal(data.summary.detailedMonuments, data.monuments.length);
    assert.ok(data.monuments.some((m) => m.id === 'castello_ursino'));
    assert.ok(data.monuments.some((m) => m.id === 'teatro_massimo'));
    assert.ok(data.monuments.some((m) => m.id === 'porta_garibaldi'));
    assert.ok(data.monuments.some((m) => m.id === 'stazione_centrale'));
    assert.ok(data.monuments.some((m) => m.id === 'le_ciminiere'));
  });
});
