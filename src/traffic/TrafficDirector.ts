import * as THREE from 'three';
import { ArcadeCar } from '../vehicles/ArcadeCar';
import { mulberry32, pick, clamp, angleDiff } from '../utils';
import type { City } from '../world/City';
import type { CarType } from '../world/CarFactory';
import type { Sfx } from '../game/Audio';

export interface Route {
  axis: 'x' | 'z';
  center: number;      // road center (x or z)
  dir: 1 | -1;         // movement direction along the axis
  laneOffset: number;  // lateral lane offset for this direction (right-hand)
  angle: number;       // desired heading (radians)
}

export class TrafficDirector {
  cars: ArcadeCar[] = [];
  private city: City;
  private playerCarGetter: () => ArcadeCar | null;
  private sfx: Sfx;
  private rng = mulberry32(7);
  private lastHonk = 0;

  private onExplode: (car: ArcadeCar) => void;

  constructor(city: City, playerCarGetter: () => ArcadeCar | null, sfx: Sfx, onExplode: (car: ArcadeCar) => void = () => {}) {
    this.city = city;
    this.playerCarGetter = playerCarGetter;
    this.sfx = sfx;
    this.onExplode = onExplode;
    this.spawnInitial();
  }

  private randomRoute(): Route {
    const axis: 'x' | 'z' = this.rng() < 0.5 ? 'x' : 'z';
    const centers = axis === 'x' ? this.city.roadCentersEW : this.city.roadCentersNS;
    const center = pick(this.rng, centers);
    const dir: 1 | -1 = this.rng() < 0.5 ? 1 : -1;
    // right-hand driving: for horizontal roads (along x), +x traffic sits at lane center +3 (south side)
    const laneOffset = axis === 'x' ? 3 * dir : -3 * dir;
    const angle = axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : (dir === 1 ? 0 : Math.PI);
    return { axis, center, dir, laneOffset, angle };
  }

  private newCar(type: CarType, route: Route): ArcadeCar {
    const car = new ArcadeCar(type, 0, 0, route.angle);
    (car as any)._route = route;
    (car as any).stuckFor = 0;
    (car as any).honkCooldown = 0;
    return car;
  }

  placeAlong(car: ArcadeCar, route: Route, along: number) {
    const c = route.center;
    if (route.axis === 'x') {
      car.x = route.dir === 1 ? -along : along;
      car.z = c + route.laneOffset;
    } else {
      car.x = c + route.laneOffset;
      car.z = route.dir === 1 ? -along : along;
    }
    car.heading = route.angle;
    car.vx = 0; car.vz = 0; car.speed = 0; car.lat = 0;
    car.mesh.group.position.set(car.x, 0, car.z);
    car.mesh.group.rotation.y = car.heading;
  }

  private spawnInitial() {
    const types: CarType[] = ['taxi', 'sedan', 'sports', 'sedan', 'taxi', 'motorcycle', 'sedan', 'taxi', 'van', 'sports'];
    for (let i = 0; i < types.length; i++) {
      const route = this.randomRoute();
      const car = this.newCar(types[i], route);
      for (let tries = 0; tries < 50; tries++) {
        this.placeAlong(car, route, 20 + this.rng() * 88);
        const pc = this.playerCarGetter();
        const farFromPlayer = !pc || Math.hypot(car.x - pc.x, car.z - pc.z) > 36;
        if (farFromPlayer) break;
      }
      this.cars.push(car);
    }
  }

  setScene(scene: THREE.Scene) {
    for (const car of this.cars) scene.add(car.group);
  }

  update(dt: number, info: { colliders: any[]; circles: any[]; bounds: any; onRoad: (x: number, z: number) => boolean }) {
    const playerCar = this.playerCarGetter();
    const all: ArcadeCar[] = [...this.cars];
    if (playerCar) all.push(playerCar);

    const now = performance.now();

    for (const car of this.cars) {
      if (car.exploded) continue;
      (car as any).honkCooldown = Math.max(0, ((car as any).honkCooldown ?? 0) - dt);

      const route = (car as any)._route as Route;
      const laneX = route.axis === 'x' ? car.x : route.center + route.laneOffset;
      const laneZ = route.axis === 'z' ? car.z : route.center + route.laneOffset;

      // gap to the next car ahead on the same road
      let gap = Infinity;
      for (const other of all) {
        if (other === car) continue;
        const otherRoute = (other as any)._route as Route | undefined;
        // wrecks block traffic
        if (other.exploded) {
          // still an obstacle, counted in the gap scan (same road, same lane region)
          const along = route.axis === 'x' ? other.x : other.z;
          const perp = route.axis === 'x' ? Math.abs(other.z - (route.center + route.laneOffset)) : Math.abs(other.x - (route.center + route.laneOffset));
          const alongDir = route.axis === 'x' ? (route.dir === 1 ? along - car.x : car.x - along) : (route.dir === 1 ? along - car.z : car.z - along);
          if (alongDir > -2 && alongDir < gap && perp < 4) gap = alongDir;
          continue;
        }
        if (otherRoute && otherRoute.axis !== route.axis) continue; // other roads are irrelevant
        if (otherRoute && otherRoute.dir !== route.dir) continue;   // opposite lanes
        const along = route.axis === 'x' ? other.x : other.z;
        const perp = route.axis === 'x' ? Math.abs(other.z - car.z) : Math.abs(other.x - car.x);
        const alongDir = route.axis === 'x' ? (route.dir === 1 ? along - car.x : car.x - along) : (route.dir === 1 ? along - car.z : car.z - along);
        if (alongDir > -2 && alongDir < gap && perp < 4.2) gap = alongDir;
      }

      // approaching intersection in this direction
      const intDist = this.nextIntersectionDist(car, route);
      const intBusy = intDist < 12 && this.intersectionBusy(car, route, all);

      // target speed / throttle — per-type cruise speed
      const base = car.type === 'bus' ? 8.6 : car.type === 'motorcycle' ? 13.5 : car.type === 'van' ? 9.2 : 10.5;
      let targetSpeed = base + ((car.x + car.z) % 1.5) * 2.5;
      let throttle = 0;
      let blocked = false;
      if (gap < 6.5) { blocked = true; targetSpeed = 0; }
      else if (intBusy && intDist < 9) { blocked = true; targetSpeed = 0; }
      else if (gap < 12 || intDist < 9) targetSpeed = 4.6;

      if (targetSpeed <= 0.1) {
        throttle = car.speed > 0.4 ? -1 : 0;
      } else {
        throttle = car.speed < targetSpeed - 0.6 ? 1 : car.speed > targetSpeed + 2 ? -1 : 0;
      }

      // honk when blocked
      const stuck = (gap < 6.5 || (intBusy && intDist < 9));
      (car as any).stuckFor = stuck ? ((car as any).stuckFor ?? 0) + dt : 0;
      if ((car as any).stuckFor > 1.3 && (car as any).honkCooldown <= 0 && now - (this as any).lastHonkGlobal > 1500) {
        this.sfx.honk(0.8);
        (car as any).honkCooldown = 2.2;
        (this as any).lastHonkGlobal = now;
        (car as any).stuckFor = 0;
      }

      // steering toward the lane center line
      const err = route.axis === 'x' ? laneZ - car.z : laneX - car.x;
      const steer = clamp(angleDiff(route.angle, car.heading) * 3.4 + err * 0.25, -1, 1);

      car.update(dt, { throttle, steer, handbrake: false }, info);

      // wrap at city edge (asymmetric bounds — the city runs further north toward Ognina/Picanello)
      const B = this.city.bounds;
      const margin = 12;
      const jitter = () => Math.floor(this.rng() * 12);
      if (route.axis === 'x') {
        if (route.dir === 1 && car.x > B.xMax - margin) this.placeAlong(car, route, -(B.xMin + margin + jitter()));
        else if (route.dir === -1 && car.x < B.xMin + margin) this.placeAlong(car, route, B.xMax - margin - jitter());
      } else {
        if (route.dir === 1 && car.z > B.zMax - margin) this.placeAlong(car, route, -(B.zMin + margin + jitter()));
        else if (route.dir === -1 && car.z < B.zMin + margin) this.placeAlong(car, route, B.zMax - margin - jitter());
      }
    }

    // ---- car-vs-car collision (damage) ----
    const player = playerCar;
    for (let i = 0; i < this.cars.length; i++) {
      const a = this.cars[i];
      if (a.exploded) continue;
      for (let j = 0; j < this.cars.length; j++) {
        if (j <= i) continue;
        const b = this.cars[j];
        if (b.exploded) continue;
        this.resolvePair(a, b, 1);
      }
      if (player && !player.exploded) {
        if (this.resolvePair(a, player, 1.15)) {
          // impact already felt by the player car (its impactImpulse also applies)
        }
      }
    }
  }

  private resolvePair(a: ArcadeCar, b: ArcadeCar, damageMul: number): boolean {
    const dx = b.x - a.x, dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    const min = (a.bodyRadius + b.bodyRadius) * 1.05;
    if (d >= min || d < 1e-3) return false;
    const nx = dx / d, nz = dz / d;
    const overlap = min - d;
    a.x -= nx * overlap * 0.45; a.z -= nz * overlap * 0.45;
    b.x += nx * overlap * 0.45; b.z += nz * overlap * 0.45;
    const relVx = b.vx - a.vx, relVz = b.vz - a.vz;
    const relN = relVx * nx + relVz * nz;
    if (relN < 0) {
      const other = -relN;
      const push = other * 0.5;
      a.vx -= nx * push; a.vz -= nz * push;
      b.vx += nx * push; b.vz += nz * push;
      if (other > 2.2) {
        const dmg = Math.min(24, (other - 2.2) * 1.25 * damageMul);
        if (a.addDamage(dmg)) this.onExplode(a);
        if (b.addDamage(dmg)) this.onExplode(b);
        return true;
      }
    }
    return false;
  }

  private nextIntersectionDist(car: ArcadeCar, route: Route): number {
    const along = route.axis === 'x' ? car.x : car.z;
    const centers = route.axis === 'x' ? this.city.roadCentersNS : this.city.roadCentersEW;
    if (route.dir === 1) {
      const next = centers.filter(r => r > along + 3).sort((p, q) => p - q)[0];
      if (next === undefined) return Infinity;
      return next - along;
    } else {
      const next = centers.filter(r => r < along - 3).sort((p, q) => q - p)[0];
      if (next === undefined) return Infinity;
      return along - next;
    }
  }

  private intersectionBusy(car: ArcadeCar, route: Route, all: ArcadeCar[]): boolean {
    const ahead = this.nextIntersectionDist(car, route);
    if (!isFinite(ahead) || ahead > 13) return false;
    const along = route.axis === 'x' ? car.x : car.z;
    const cross = route.axis === 'x' ? car.z : car.x;
    const centers = route.axis === 'x' ? this.city.roadCentersNS : this.city.roadCentersEW;
    const target = route.dir === 1
      ? centers.filter(r => r > along + 3).sort((p, q) => p - q)[0]
      : centers.filter(r => r < along - 3).sort((p, q) => q - p)[0];
    if (target === undefined) return false;
    // intersection center
    const ix = route.axis === 'x' ? target : cross;
    const iz = route.axis === 'x' ? car.z : target;
    for (const other of all) {
      if (other === car || other.exploded) continue;
      const r = (other as any)._route as Route | undefined;
      if (r && r.axis === route.axis && r.dir === route.dir) continue; // same lane handled by gap check
      const d = Math.hypot(other.x - ix, other.z - iz);
      if (d < 10.5) return true;
    }
    return false;
  }

  cleanupWrecks() {
    this.cars = this.cars.filter(c => !c.exploded);
  }
}
