import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { buildAnimalData, loadSpecies, listSpecies } from 'procedural-animals';
import { Animal, getAnimalScaleOverride, type AnimalSpecies } from '../src/people/Animal';
import { BirdFlock } from '../src/people/Birds';
import {
  disposeProceduralAnimalPool,
  ensureProceduralAnimalSetup,
  setFaunaBuildFocus,
} from '../src/people/proceduralAnimalPool';
import { VEHICLE_VISUAL_SCALE } from '../src/vehicles/ArcadeCar';
import { mulberry32 } from '../src/utils';

describe('Procedural Catania urban fauna', () => {
  afterEach(() => {
    disposeProceduralAnimalPool();
  });

  it('registers custom urban pigeon and resolves all required Catania species', async () => {
    ensureProceduralAnimalSetup();
    const available = listSpecies();
    const required: AnimalSpecies[] = ['dog', 'cat', 'rat', 'crow', 'pigeon'];

    for (const id of required) {
      assert.ok(available.includes(id), `Expected species "${id}" to be registered`);
      const mod = await loadSpecies(id);
      assert.equal(mod.id, id);
      assert.ok(mod.motion, `Species "${id}" must provide motion schema`);
    }
  });

  it('builds valid crowd-tier procedural pigeon geometry and morph plumage', async () => {
    ensureProceduralAnimalSetup();

    for (const variant of ['rock', 'white', 'checkered'] as const) {
      const data = await buildAnimalData('pigeon', {
        quality: 'crowd',
        seed: 801,
        variant,
        worker: false,
      });
      assert.ok(data.nV > 200, `Pigeon "${variant}" should produce skinned vertices`);
      assert.ok(data.bones.length > 10, `Pigeon "${variant}" should retain full bird skeleton`);
      assert.equal(data.params.morph, variant);
      assert.ok(data.tint instanceof Float32Array && data.tint.length === data.nV * 4);
      assert.ok(data.surf instanceof Float32Array && data.surf.length === data.nV * 4);
    }
  });

  it('enforces calibrated 1:1 metric proportions for all urban fauna and vehicle classes', async () => {
    ensureProceduralAnimalSetup();

    // Verify built mesh heights (meters) relative to the 1.76 m player
    const checks: ReadonlyArray<{
      species: AnimalSpecies;
      variant: string;
      seed: number;
      minH: number;
      maxH: number;
      minL: number;
    }> = [
      { species: 'dog', variant: 'shepherd', seed: 101, minH: 0.85, maxH: 1.08, minL: 1.45 },
      { species: 'dog', variant: 'retriever', seed: 204, minH: 0.76, maxH: 0.98, minL: 1.35 },
      { species: 'dog', variant: 'terrier', seed: 309, minH: 0.52, maxH: 0.72, minL: 0.72 },
      { species: 'cat', variant: 'mackerel', seed: 501, minH: 0.39, maxH: 0.52, minL: 0.85 },
      { species: 'rat', variant: 'wild', seed: 601, minH: 0.16, maxH: 0.26, minL: 0.50 },
      { species: 'crow', variant: 'carrion', seed: 701, minH: 0.38, maxH: 0.52, minL: 0.50 },
      { species: 'pigeon', variant: 'rock', seed: 801, minH: 0.33, maxH: 0.46, minL: 0.45 },
    ];

    for (const c of checks) {
      const size = getAnimalScaleOverride(c.species, c.variant);
      const data = await buildAnimalData(c.species, {
        quality: 'crowd',
        seed: c.seed,
        variant: c.variant,
        worker: false,
        overrides: { size },
      });
      let minY = Infinity;
      let maxY = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (let i = 0; i < data.pos.length; i += 3) {
        const y = data.pos[i + 1];
        const z = data.pos[i + 2];
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      const h = maxY - minY;
      const l = maxZ - minZ;
      assert.ok(
        h >= c.minH && h <= c.maxH,
        `${c.species}/${c.variant} height ${h.toFixed(2)}m out of 1:1 bounds [${c.minH}, ${c.maxH}]`,
      );
      assert.ok(
        l >= c.minL,
        `${c.species}/${c.variant} length ${l.toFixed(2)}m below minimum ${c.minL}m`,
      );
    }

    // Vehicle visual scales must be normalized from legacy 1.2x down to true 1:1 proportions
    assert.equal(VEHICLE_VISUAL_SCALE.sedan, 1.0);
    assert.ok(VEHICLE_VISUAL_SCALE.motorcycle <= 0.86, 'Motorcycle visual scale must be <= 0.86 for 1:1 rider height');
    assert.ok(VEHICLE_VISUAL_SCALE.scooter <= 0.88, 'Scooter visual scale must be <= 0.88 for 1:1 rider height');
    assert.ok(VEHICLE_VISUAL_SCALE.firetruck <= 1.0, 'Firetruck visual scale must be <= 1.0 for 1:1 road width');
  });

  it('updates, startles, preserves root identity transform, and disposes Animal & BirdFlock safely', async () => {
    const speciesList: AnimalSpecies[] = ['dog', 'cat', 'rat', 'crow', 'pigeon'];
    const instances: Animal[] = [];

    setFaunaBuildFocus(0, 0);

    for (let i = 0; i < speciesList.length; i++) {
      const ani = new Animal(speciesList[i], i * 4, -i * 3, mulberry32(100 + i), 1.5);
      instances.push(ani);

      // Root group must preserve identity transform per procedural-animals contract
      assert.equal(ani.group.position.x, 0);
      assert.equal(ani.group.position.y, 0);
      assert.equal(ani.group.position.z, 0);
      assert.equal(ani.group.scale.x, 1);

      ani.update(0.016, 10, 10, 1.5, true);
      ani.startle(1, -1);
      ani.update(0.016, 0.2, 0.2, 1.5, true);

      assert.ok(Number.isFinite(ani.x) && Number.isFinite(ani.z));
      assert.equal(ani.pos3.y, 1.5);
    }

    const pigeonFlock = new BirdFlock(0, 0, mulberry32(77), { species: 'pigeon', count: 3 });
    const crowFlock = new BirdFlock(30, -20, mulberry32(88), { species: 'crow', count: 3 });

    pigeonFlock.update(0.016, 1.0, 0, 0);
    crowFlock.update(0.016, 1.0, 0, 0);
    assert.equal(pigeonFlock.group.visible, true);

    // Distant culling check beyond 260 m
    crowFlock.update(0.016, 1.1, 1000, 1000);
    assert.equal(crowFlock.group.visible, false);

    // Give background async queue a tick before idempotent disposal
    await new Promise((r) => setTimeout(r, 25));

    for (const ani of instances) {
      assert.doesNotThrow(() => {
        ani.dispose();
        ani.dispose();
      });
    }
    assert.doesNotThrow(() => {
      pigeonFlock.dispose();
      pigeonFlock.dispose();
      crowFlock.dispose();
      crowFlock.dispose();
      disposeProceduralAnimalPool();
      disposeProceduralAnimalPool();
    });
  });

  it('supports firearm and vehicle impacts on Animal while preserving root identity transform', () => {
    setFaunaBuildFocus(0, 0);

    // 1. Dog survives a light bullet (1 dmg out of 2 HP) then dies on second shot
    const dog = new Animal('dog', 10, 12, mulberry32(301), 0.5);
    assert.equal(dog.alive, true);
    assert.equal(dog.isDead, false);

    const shot1 = dog.hitByBullet(2.0, 0, 1);
    assert.equal(shot1, 'hurt');
    assert.equal(dog.alive, true);

    const shot2 = dog.hitByBullet(2.5, 0, 1);
    assert.equal(shot2, 'dead');
    assert.equal(dog.alive, false);
    assert.equal(dog.isDead, true);

    const xBeforeSlide = dog.x;
    for (let i = 0; i < 15; i++) {
      dog.update(0.05, 0, 0, 0.5, true);
    }
    assert.ok(dog.x > xBeforeSlide, 'Knockback impulse should slide struck animal along impact vector');
    assert.equal(dog.group.position.x, 0);
    assert.equal(dog.group.position.y, 0);
    assert.equal(dog.group.position.z, 0);
    assert.equal(dog.group.scale.x, 1);

    // 2. High-speed vehicle impact kills a cat reliably
    const cat = new Animal('cat', -6, 8, mulberry32(402), 0.5);
    const carHit = cat.hitByVehicle(0, 5.0, 9.0);
    assert.equal(carHit, 'dead');
    assert.equal(cat.alive, false);
    assert.equal(cat.isDead, true);
    cat.update(0.1, 0, 0, 0.5, true);
    assert.equal(cat.group.position.x, 0);
    assert.equal(cat.group.position.z, 0);

    assert.doesNotThrow(() => {
      dog.dispose();
      cat.dispose();
    });
  });
});
