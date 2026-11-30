import * as THREE from 'three';
import { ArcadeCar } from '../vehicles/ArcadeCar';
import type { City } from '../world/City';
import { mulberry32, clamp, angleDiff } from '../utils';
import { CONFIG } from '../config';

export interface PoliceTarget { x: number; z: number }

/**
 * Police squad — a small pool of cruiser cars that activate when the
 * wanted level is up. They spot the player, speed up, and ram.
 */
export class PoliceAI {
  active: ArcadeCar[] = [];
  private pool: ArcadeCar[] = [];
  private scene: THREE.Scene | null = null;
  private city: City;
  private rng = mulberry32(47);
  private onRam: (speed: number, car: ArcadeCar) => void;
  private stuckTimers = new Map<ArcadeCar, number>();
  private ramCooldowns = new Map<ArcadeCar, number>();
  private sirenLights = new Map<ArcadeCar, THREE.PointLight>();

  constructor(city: City, onRam: (speed: number, car: ArcadeCar) => void) {
    this.city = city;
    this.onRam = onRam;
  }

  attach(scene: THREE.Scene) { this.scene = scene; }

  setActiveCount(n: number) {
    if (!this.scene) return;
    // remove dead / hidden
    this.active = this.active.filter((c) => !c.exploded);
    const cur = this.active.length;
    if (n > cur) {
      const want = Math.min(CONFIG.police.maxCars, n);
      for (let i = cur; i < want; i++) {
        const car = this.spawn(this.city, this.scene);
        if (car) this.active.push(car);
      }
    } else if (n < cur) {
      // deactivate
      for (const car of this.active.splice(n)) {
        car.forceSiren = false;
        car.group.visible = false;
        const light = this.sirenLights.get(car);
        if (light) light.intensity = 0;
      }
    }
  }

  /** called when a police car explodes */
  removeExploded(car: ArcadeCar) {
    this.active = this.active.filter((c) => c !== car);
    this.stuckTimers.delete(car);
    this.ramCooldowns.delete(car);
    const light = this.sirenLights.get(car);
    if (light) { light.intensity = 0; this.sirenLights.delete(car); }
  }

  private spawn(city: City, scene: THREE.Scene): ArcadeCar | null {
    if (this.active.length >= CONFIG.police.maxCars) return null;
    const axis = this.rng() < 0.5 ? 'x' : 'z';
    const centers = axis === 'x' ? city.roadCentersEW : city.roadCentersNS;
    const road = centers[Math.floor(this.rng() * centers.length)];
    const edge = axis === 'x'
      ? (this.rng() < 0.5 ? -1 : 1) * (city.bounds.xMax - 14)
      : (this.rng() < 0.5 ? -(Math.abs(city.bounds.zMin) - 14) : city.bounds.zMax - 14);
    const lane = axis === 'x' ? road + 3 * (this.rng() < 0.5 ? 1 : -1) : road + 3 * (this.rng() < 0.5 ? 1 : -1);
    const car = new ArcadeCar('police', axis === 'x' ? edge : lane, axis === 'x' ? lane : edge, 0);
    // face toward the city center
    car.heading = Math.atan2(-car.x, -car.z);
    car.group.rotation.y = car.heading;
    car.group.position.set(car.x, 0, car.z);
    car.group.visible = true;
    car.forceSiren = true;
    car.justExitedAt = -10;

    // alternating red/blue siren light
    const light = new THREE.PointLight(0x3a7bd5, 0, 18, 1.8);
    light.position.set(0, 2.4, -0.2);
    car.group.add(light);
    this.sirenLights.set(car, light);

    scene.add(car.group);
    this.pool.push(car);
    return car;
  }

  update(dt: number, target: PoliceTarget, info: { onRoad: (x: number, z: number) => boolean; colliders: any[]; bounds: any }) {
    if (!this.scene) return;
    for (const car of this.active) {
      if (car.exploded) continue;

      const dx = target.x - car.x, dz = target.z - car.z;
      const dist = Math.hypot(dx, dz);
      const angTo = Math.atan2(dx, dz);
      const err = angleDiff(angTo, car.heading);

      // siren flash phase + light
      const phase = Math.sin(car.time * 14);
      const light = this.sirenLights.get(car);
      if (light) {
        light.intensity = 6 + Math.abs(phase) * 5;
        light.color.setHex(phase > 0 ? 0x3a7bd5 : 0xff3b30);
      }

      // ram cooldown
      const ramCd = this.ramCooldowns.get(car) ?? 0;
      this.ramCooldowns.set(car, Math.max(0, ramCd - dt));

      // stuck rescue
      const stuckT = (this.stuckTimers.get(car) ?? 0) + (car.speedAbs < 1.1 ? dt : 0);
      this.stuckTimers.set(car, stuckT);
      if (stuckT > CONFIG.police.stuckRescueDelay) {
        // rescue: pull the stuck cop to 30 units behind the player
        const spot = this.spawnPointNear(target, car);
        car.x = spot.x; car.z = spot.z;
        car.heading = Math.atan2(target.x - spot.x, target.z - spot.z);
        car.vx = 0; car.vz = 0; car.speed = 0; car.lat = 0;
        car.group.position.set(car.x, 0, car.z);
        car.group.rotation.y = car.heading;
        this.stuckTimers.set(car, 0);
      }

      // steering: full throttle toward the player, tighter once close
      const steer = clamp(err * 2.6, -1, 1);
      car.update(dt, { throttle: 1, steer, handbrake: false }, info);

      // ramming the player
      const relSp = Math.hypot(car.vx - 0, car.vz - 0);
      if (dist < 3.4 && ramCd <= 0 && relSp > 4.5) {
        this.onRam(relSp, car);
        this.ramCooldowns.set(car, CONFIG.police.ramCooldown);
        // bounce back
        const push = 6 + relSp * 0.4;
        car.vx = -car.forwardX * push * 0.35;
        car.vz = -car.forwardZ * push * 0.35;
      }
    }
  }

  /** world position of the hood for smoke fx */
  hoodOf(car: ArcadeCar) { return car.getHoodWorld(); }

  private spawnPointNear(target: PoliceTarget, car: ArcadeCar): { x: number; z: number } {
    const dirX = car.x - target.x, dirZ = car.z - target.z;
    const d = Math.hypot(dirX, dirZ) || 1;
    const dist = 30;
    const x = clamp(target.x + (dirX / d) * dist, this.city.bounds.xMin + 8, this.city.bounds.xMax - 8);
    const z = clamp(target.z + (dirZ / d) * dist, this.city.bounds.zMin + 8, this.city.bounds.zMax - 8);
    return { x, z };
  }

  /** live police cars (used by HUD / smoke) */
  get live(): ArcadeCar[] { return this.active; }
}
