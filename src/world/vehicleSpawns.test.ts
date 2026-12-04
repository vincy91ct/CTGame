import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CATANIA_PARKED_VEHICLES,
  isForbiddenVehicleSpawnPoint,
} from './vehicleSpawns';
import { pointInPolygon2D, type Point2D } from './orientedFrame';
import { PIAZZA_CAVOUR_SOUTH_PARKING_POLYGON, FONTANA_CERERE_CENTER } from './sectors/piazzaCavourLayout';
import { PIAZZA_BORSELLINO_POLYGON, GIARDINO_PACINI_SPAWN } from './sectors/giardinoPaciniLayout';
import { PASSEGGIATA_MARINA_SPAWN, PIAZZA_MARTIRI_SPAWN } from './sectors/piazzaMartiriLayout';
import { STRUCTURE_BY_ID } from './cataniaRegistry';
import {
  PIAZZA_EUROPA_TELEPORTS,
} from './lungomare/piazzaEuropaLayout';
import { FONTANA_MALAVOGLIA_CENTER, TRENTO_CHIOSCO_WORLD } from './sectors/trentoVergaLayout';
import {
  CHIOSCO_STAZIONE_CENTER,
  PIAZZA_GIOVANNI_XXIII_CENTER,
  PROSERPINA_FOUNTAIN_CENTER,
  STAZIONE_NE_PARKING_POLYGON,
  STAZIONE_TRIANGULAR_ISLAND_POLYGON,
} from './monuments/vialeAfricaLayout';
import { etneaLocalToWorld, CATANIA_Z } from './duomoEtneaLayout';

interface OsmChunk {
  b?: Array<{ id: number; fp?: Point2D[] }>;
  p?: Array<{ k?: string; fp?: Point2D[] }>;
  r?: Array<{ c?: string; n?: string; w?: number; pts: Point2D[] }>;
}

const NON_DRIVABLE = new Set(['footway', 'pedestrian', 'steps', 'cycleway', 'path']);
const PARK_KINDS = new Set(['park', 'garden', 'grass', 'pitch']);

describe('Catania initial vehicle spawn placement & exclusion rules', () => {
  it('strictly rejects pedestrian zones, parks, islands, and fountains', () => {
    const duomo = etneaLocalToWorld(0, CATANIA_Z.duomoCenter);
    const viaEtneaBassa = etneaLocalToWorld(0, CATANIA_Z.piazzaUniversita);

    assert.equal(isForbiddenVehicleSpawnPoint(duomo.x, duomo.z), true, 'Piazza del Duomo must be forbidden');
    assert.equal(isForbiddenVehicleSpawnPoint(viaEtneaBassa.x, viaEtneaBassa.z), true, 'Via Etnea bassa must be forbidden');
    assert.equal(isForbiddenVehicleSpawnPoint(GIARDINO_PACINI_SPAWN.x, GIARDINO_PACINI_SPAWN.z), true, 'Giardino Pacini must be forbidden');
    assert.equal(isForbiddenVehicleSpawnPoint(STRUCTURE_BY_ID.villa_bellini.x, STRUCTURE_BY_ID.villa_bellini.z), true, 'Villa Bellini must be forbidden');
    assert.equal(isForbiddenVehicleSpawnPoint(FONTANA_CERERE_CENTER.x, FONTANA_CERERE_CENTER.z), true, 'Piazza Cavour garden must be forbidden');
    assert.equal(isForbiddenVehicleSpawnPoint(TRENTO_CHIOSCO_WORLD.x, TRENTO_CHIOSCO_WORLD.z), true, 'Piazza Trento tree island must be forbidden');
    assert.equal(isForbiddenVehicleSpawnPoint(FONTANA_MALAVOGLIA_CENTER.x, FONTANA_MALAVOGLIA_CENTER.z), true, 'Fontana dei Malavoglia must be forbidden');
    assert.equal(isForbiddenVehicleSpawnPoint(PIAZZA_EUROPA_TELEPORTS.parcoOvest.x, PIAZZA_EUROPA_TELEPORTS.parcoOvest.z), true, 'Piazza Europa Parco Ovest must be forbidden');
    assert.equal(isForbiddenVehicleSpawnPoint(PIAZZA_EUROPA_TELEPORTS.borghettoFloor.x, PIAZZA_EUROPA_TELEPORTS.borghettoFloor.z), true, 'Borghetto Europa pit must be forbidden');
    assert.equal(isForbiddenVehicleSpawnPoint(PIAZZA_MARTIRI_SPAWN.x, PIAZZA_MARTIRI_SPAWN.z), true, 'Piazza dei Martiri pedestrian park island must be forbidden');
    assert.equal(isForbiddenVehicleSpawnPoint(PASSEGGIATA_MARINA_SPAWN.x, PASSEGGIATA_MARINA_SPAWN.z), true, 'Passeggiata alla Marina pedestrian promenade must be forbidden');
    assert.equal(isForbiddenVehicleSpawnPoint(PROSERPINA_FOUNTAIN_CENTER.x, PROSERPINA_FOUNTAIN_CENTER.z), true, 'Fontana di Proserpina must be forbidden');
    assert.equal(isForbiddenVehicleSpawnPoint(CHIOSCO_STAZIONE_CENTER.x, CHIOSCO_STAZIONE_CENTER.z), true, 'Chiosco International must be forbidden');
    const triCx = (STAZIONE_TRIANGULAR_ISLAND_POLYGON[0][0] + STAZIONE_TRIANGULAR_ISLAND_POLYGON[1][0] + STAZIONE_TRIANGULAR_ISLAND_POLYGON[2][0]) / 3;
    const triCz = (STAZIONE_TRIANGULAR_ISLAND_POLYGON[0][1] + STAZIONE_TRIANGULAR_ISLAND_POLYGON[1][1] + STAZIONE_TRIANGULAR_ISLAND_POLYGON[2][1]) / 3;
    assert.equal(isForbiddenVehicleSpawnPoint(triCx, triCz), true, 'Stazione triangular traffic island must be forbidden');
  });

  it('covers all iconic Catania parking areas and busy road curbs with zero overlap', () => {
    const requiredZones = [
      'Parcheggio del Borgo',
      'Piazza Alcalà',
      'Piazza dei Martiri',
      'Via VI Aprile',
      'Stazione Centrale',
      'Piazza Trento',
      'Parcheggio di Piazza Verga',
      'Parcheggio di Piazza Europa',
    ];
    for (const z of requiredZones) {
      const count = CATANIA_PARKED_VEHICLES.filter((c) => c.zone.includes(z)).length;
      assert.ok(count >= 4, `Expected at least 4 parked vehicles in ${z}, got ${count}`);
    }

    const amtsStationBuses = CATANIA_PARKED_VEHICLES.filter(
      (c) => c.zone === 'Stazione Centrale · Terminal Bus AMTS' && c.type === 'bus',
    );
    assert.ok(amtsStationBuses.length >= 5, `Expected at least 5 usable AMTS buses on station-front lanes, got ${amtsStationBuses.length}`);
    const roundaboutBuses = CATANIA_PARKED_VEHICLES.filter(
      (c) =>
        c.type === 'bus' &&
        Math.hypot(c.x - PIAZZA_GIOVANNI_XXIII_CENTER.x, c.z - PIAZZA_GIOVANNI_XXIII_CENTER.z) < 30,
    );
    assert.equal(roundaboutBuses.length, 0, 'No buses should be parked inside Piazza Papa Giovanni XXIII roundabout');

    const carabinieriSpawns = CATANIA_PARKED_VEHICLES.filter((c) => c.type === 'carabinieri');
    assert.ok(carabinieriSpawns.length >= 2, `Expected at least 2 parked Carabinieri vehicles, got ${carabinieriSpawns.length}`);
    const firetruckSpawns = CATANIA_PARKED_VEHICLES.filter((c) => c.type === 'firetruck');
    assert.ok(firetruckSpawns.length >= 2, `Expected at least 2 parked Vigili del Fuoco 115 vehicles, got ${firetruckSpawns.length}`);

    for (let i = 0; i < CATANIA_PARKED_VEHICLES.length; i++) {
      const a = CATANIA_PARKED_VEHICLES[i];
      assert.equal(
        isForbiddenVehicleSpawnPoint(a.x, a.z, 0.8),
        false,
        `Parked car #${i} (${a.zone} ${a.type} at ${a.x},${a.z}) must not be in a forbidden zone`,
      );
      for (let j = i + 1; j < CATANIA_PARKED_VEHICLES.length; j++) {
        const b = CATANIA_PARKED_VEHICLES[j];
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        assert.ok(
          d >= 4.5,
          `Parked cars #${i} and #${j} (${a.zone} / ${b.zone}) are too close: ${d.toFixed(2)}m`,
        );
      }
    }
  });

  it('keeps every parked vehicle outside OSM buildings/parks and inside parking lots or drivable road curbs', () => {
    const manifest = JSON.parse(fs.readFileSync('public/data/catania/manifest.json', 'utf8')) as {
      chunkSize: number;
    };
    const cs = manifest.chunkSize;
    const chunkCache = new Map<string, OsmChunk | null>();
    const getChunk = (cx: number, cz: number): OsmChunk | null => {
      const k = `${cx}_${cz}`;
      if (!chunkCache.has(k)) {
        const file = `public/data/catania/chunks/c_${k}.json`;
        chunkCache.set(k, fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as OsmChunk) : null);
      }
      return chunkCache.get(k) ?? null;
    };

    for (let i = 0; i < CATANIA_PARKED_VEHICLES.length; i++) {
      const c = CATANIA_PARKED_VEHICLES[i];
      const cx = Math.floor(c.x / cs);
      const cz = Math.floor(c.z / cs);
      let minRoadClearance = Infinity;

      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const ch = getChunk(cx + dx, cz + dz);
          if (!ch) continue;
          for (const b of ch.b ?? []) {
            if (b.fp) {
              assert.equal(
                pointInPolygon2D(c.x, c.z, b.fp),
                false,
                `Car #${i} (${c.zone}) intersects OSM building ${b.id}`,
              );
            }
          }
          for (const p of ch.p ?? []) {
            if (p.fp && p.k && PARK_KINDS.has(p.k)) {
              assert.equal(
                pointInPolygon2D(c.x, c.z, p.fp),
                false,
                `Car #${i} (${c.zone}) intersects OSM ${p.k}`,
              );
            }
          }
          for (const r of ch.r ?? []) {
            if (r.c && NON_DRIVABLE.has(r.c)) continue;
            for (let k = 0; k < r.pts.length - 1; k++) {
              const [ax, az] = r.pts[k];
              const [bx, bz] = r.pts[k + 1];
              const ddx = bx - ax;
              const ddz = bz - az;
              const l2 = ddx * ddx + ddz * ddz;
              const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((c.x - ax) * ddx + (c.z - az) * ddz) / l2)) : 0;
              const clearance = Math.hypot(c.x - (ax + t * ddx), c.z - (az + t * ddz)) - (r.w ?? 6) * 0.5;
              if (clearance < minRoadClearance) minRoadClearance = clearance;
            }
          }
        }
      }

      const inDesignatedParkingLot =
        pointInPolygon2D(c.x, c.z, PIAZZA_CAVOUR_SOUTH_PARKING_POLYGON) ||
        pointInPolygon2D(c.x, c.z, PIAZZA_BORSELLINO_POLYGON) ||
        pointInPolygon2D(c.x, c.z, STAZIONE_NE_PARKING_POLYGON);

      assert.ok(
        inDesignatedParkingLot || minRoadClearance <= 2.5,
        `Car #${i} (${c.zone} at ${c.x},${c.z}) must be in a parking lot or on a drivable road curb (clearance=${minRoadClearance.toFixed(1)}m)`,
      );
    }
  });
});
