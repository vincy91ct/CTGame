import * as THREE from 'three';
import { ArcadeCar } from '../vehicles/ArcadeCar';
import { mulberry32, pick, clamp, angleDiff } from '../utils';
import type { City, TrafficRoute } from '../world/City';
import type { CarType } from '../world/CarFactory';
import type { RoadClass } from '../world/streetPolylines';
import type { Sfx } from '../game/Audio';

export interface AxialRoute {
  kind: 'axial';
  axis: 'x' | 'z';
  center: number;      // road center (x or z)
  min: number;         // valid street span start along travel axis
  max: number;         // valid street span end along travel axis
  dir: 1 | -1;         // movement direction along the axis
  laneOffset: number;  // lateral lane offset for this direction (right-hand)
  angle: number;       // desired heading (radians)
  roadClass: RoadClass;
  name: string;
}

export interface PolylineRoute {
  kind: 'polyline';
  points: [number, number][];
  segIdx: number;      // index of segment start vertex (between segIdx and segIdx + dir)
  dir: 1 | -1;         // 1 = forward through points, -1 = reverse
  laneOffset: number;  // positive right-hand lateral offset from centerline
  roadClass: RoadClass;
  name: string;
}

export type Route = AxialRoute | PolylineRoute;

/**
 * Pure vehicle-class zoning policy for Catania:
 * - Heavy freight trucks ('truck'): STRICTLY Zona Porto ('port') and peripheral arteries ('peripheral').
 *   NEVER permitted in historic center streets ('center') or pedestrian zones ('pedestrian').
 * - AMTS city buses ('bus'): major transit boulevards ('bus-corridor'), 'peripheral', and 'port'.
 * - Light vehicles (taxi, sedan, sports, van, motorcycle): any drivable non-pedestrian street.
 */
export function routeAllowedForVehicle(type: CarType, roadClass: RoadClass): boolean {
  if (roadClass === 'pedestrian') return false;
  if (type === 'truck') return roadClass === 'port' || roadClass === 'peripheral';
  if (type === 'bus') return roadClass === 'bus-corridor' || roadClass === 'peripheral' || roadClass === 'port';
  return true;
}

export class TrafficDirector {
  cars: ArcadeCar[] = [];
  private city: City;
  private playerCarGetter: () => ArcadeCar | null;
  private sfx: Sfx;
  private rng = mulberry32(7);
  private lastHonkGlobal = 0;
  private allBuf: ArcadeCar[] = [];

  private onExplode: (car: ArcadeCar) => void;

  constructor(city: City, playerCarGetter: () => ArcadeCar | null, sfx: Sfx, onExplode: (car: ArcadeCar) => void = () => {}) {
    this.city = city;
    this.playerCarGetter = playerCarGetter;
    this.sfx = sfx;
    this.onExplode = onExplode;
    this.spawnInitial();
  }

  private toActiveRoute(spec: TrafficRoute): Route {
    const dir: 1 | -1 = this.rng() < 0.5 ? 1 : -1;
    const effW = spec.width < 7 ? spec.width + 1.8 : spec.width + 1.5;
    const offset = clamp(effW * 0.25, 1.55, 2.35);

    if (spec.kind === 'polyline') {
      const segIdx = dir === 1 ? 0 : spec.points.length - 1;
      return {
        kind: 'polyline',
        points: spec.points,
        segIdx,
        dir,
        laneOffset: offset,
        roadClass: spec.roadClass,
        name: spec.name,
      };
    }

    const laneOffset = spec.axis === 'x' ? offset * dir : -offset * dir;
    const angle = spec.axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : (dir === 1 ? 0 : Math.PI);
    return {
      kind: 'axial',
      axis: spec.axis,
      center: spec.center,
      min: spec.min,
      max: spec.max,
      dir,
      laneOffset,
      angle,
      roadClass: spec.roadClass,
      name: spec.name,
    };
  }

  private randomRoute(type: CarType): Route {
    const allRoutes = this.city.trafficRoutes ?? [];
    const allowed = allRoutes.filter((r) => routeAllowedForVehicle(type, r.roadClass));

    if (allowed.length > 0) {
      let pool = allowed;
      if (type === 'truck') {
        const portPool = allowed.filter((r) => r.roadClass === 'port');
        const periphPool = allowed.filter((r) => r.roadClass === 'peripheral');
        if (portPool.length > 0 && (periphPool.length === 0 || this.rng() < 0.65)) {
          pool = portPool;
        } else if (periphPool.length > 0) {
          pool = periphPool;
        }
      } else if (type === 'bus') {
        const busPool = allowed.filter((r) => r.roadClass === 'bus-corridor');
        if (busPool.length > 0 && this.rng() < 0.78) pool = busPool;
      } else {
        const polyPool = allowed.filter((r) => r.kind === 'polyline');
        if (polyPool.length > 0 && this.rng() < 0.36) pool = polyPool;
      }
      return this.toActiveRoute(pick(this.rng, pool));
    }

    // Fallback axial route if city provided none
    const dir: 1 | -1 = this.rng() < 0.5 ? 1 : -1;
    const axis: 'x' | 'z' = this.rng() < 0.5 ? 'x' : 'z';
    const centers = axis === 'x' ? this.city.roadCentersEW : this.city.roadCentersNS;
    const center = pick(this.rng, centers);
    const min = axis === 'x' ? this.city.bounds.xMin : this.city.bounds.zMin;
    const max = axis === 'x' ? this.city.bounds.xMax : this.city.bounds.zMax;
    const offset = 1.9;
    const laneOffset = axis === 'x' ? offset * dir : -offset * dir;
    const angle = axis === 'x' ? (dir === 1 ? Math.PI / 2 : -Math.PI / 2) : (dir === 1 ? 0 : Math.PI);
    return { kind: 'axial', axis, center, min, max, dir, laneOffset, angle, roadClass: 'center', name: 'Catania' };
  }

  private segEndpoints(route: PolylineRoute): { ax: number; az: number; bx: number; bz: number; fx: number; fz: number; rx: number; rz: number; len: number; yaw: number } {
    const pts = route.points;
    const i0 = clamp(route.segIdx, 0, pts.length - 1);
    const i1 = clamp(route.segIdx + route.dir, 0, pts.length - 1);
    const [ax, az] = pts[i0];
    const [bx, bz] = pts[i1];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz) || 1;
    const fx = dx / len;
    const fz = dz / len;
    // Right-hand driving lateral normal in Three.js XZ (forward +z -> right -x; forward +x -> right +z)
    const rx = -fz;
    const rz = fx;
    const yaw = Math.atan2(dx, dz);
    return { ax, az, bx, bz, fx, fz, rx, rz, len, yaw };
  }

  private newCar(type: CarType, route: Route): ArcadeCar {
    const initAngle = route.kind === 'axial' ? route.angle : this.segEndpoints(route).yaw;
    const car = new ArcadeCar(type, 0, 0, initAngle);
    car.setAiDriven(true);
    (car as any)._route = route;
    (car as any).stuckFor = 0;
    (car as any).honkCooldown = 0;
    return car;
  }

  /** Place a car at a world coordinate `pos` along an axial route's travel axis */
  placeAtCoord(car: ArcadeCar, route: AxialRoute, pos: number) {
    const c = route.center;
    if (route.axis === 'x') {
      car.x = pos;
      car.z = c + route.laneOffset;
    } else {
      car.x = c + route.laneOffset;
      car.z = pos;
    }
    const gy = this.city.getGroundHeight(car.x, car.z);
    car.heading = route.angle;
    car.vx = 0; car.vz = 0; car.speed = 0; car.lat = 0;
    car.setGroundY(gy);
    car.mesh.group.position.set(car.x, gy, car.z);
    car.mesh.group.rotation.y = car.heading;
  }

  /** Place a car along a polyline route at segment index `segIdx` and fraction `t ∈ [0, 1]` */
  placeOnPolyline(car: ArcadeCar, route: PolylineRoute, segIdx: number, t: number) {
    route.segIdx = segIdx;
    const seg = this.segEndpoints(route);
    car.x = seg.ax + (seg.bx - seg.ax) * t + seg.rx * route.laneOffset;
    car.z = seg.az + (seg.bz - seg.az) * t + seg.rz * route.laneOffset;
    const gy = this.city.getGroundHeight(car.x, car.z);
    car.heading = seg.yaw;
    car.vx = 0; car.vz = 0; car.speed = 0; car.lat = 0;
    car.setGroundY(gy);
    car.mesh.group.position.set(car.x, gy, car.z);
    car.mesh.group.rotation.y = car.heading;
  }

  private pickMatchingRoute(type: CarType, nameFilter: (name: string) => boolean): Route {
    const allRoutes = this.city.trafficRoutes ?? [];
    const allowed = allRoutes.filter((r) => routeAllowedForVehicle(type, r.roadClass));
    const filtered = allowed.filter((r) => nameFilter(r.name ?? ''));
    const pool = filtered.length > 0 ? filtered : allowed;
    if (pool.length === 0) return this.randomRoute(type);
    const picked = pool[Math.floor(this.rng() * pool.length)];
    return this.toActiveRoute(picked);
  }

  private spawnOnRoute(type: CarType, route: Route) {
    const margin = 12;
    const car = this.newCar(type, route);
    if (route.kind === 'axial') {
      const lo = route.min + margin;
      const hi = Math.max(lo + 4, route.max - margin);
      for (let tries = 0; tries < 50; tries++) {
        const pos = lo + this.rng() * (hi - lo);
        this.placeAtCoord(car, route, pos);
        const pc = this.playerCarGetter();
        const farFromPlayer = !pc || Math.hypot(car.x - pc.x, car.z - pc.z) > 36;
        if (farFromPlayer) break;
      }
    } else {
      const maxSeg = route.points.length - 1;
      for (let tries = 0; tries < 40; tries++) {
        const segIdx = route.dir === 1
          ? Math.floor(this.rng() * maxSeg)
          : 1 + Math.floor(this.rng() * maxSeg);
        const t = 0.15 + this.rng() * 0.7;
        this.placeOnPolyline(car, route, segIdx, t);
        const pc = this.playerCarGetter();
        const farFromPlayer = !pc || Math.hypot(car.x - pc.x, car.z - pc.z) > 36;
        if (farFromPlayer) break;
      }
    }
    this.cars.push(car);
  }

  private spawnInitial() {
    // 44 live AI vehicles covering ALL Catania districts:
    // Auto (sedan, taxi, sports, van), Moto (motorcycle), Scooter (Vespa-style urban scooter),
    // AMTS Bus (bus), and Porto/Circonvallazione freight trucks (truck).

    // 1. Dedicated Quartiere Cibali & Stadio Angelo Massimino fleet (14 live vehicles on Via Cifali, Piazza Spedini, Via Cibele, Metro Cibali, Rapisardi, Castaldi!)
    const isCibali = (n: string) =>
      n.includes('Cifali') ||
      n.includes('Spedini') ||
      n.includes('Cibele') ||
      n.includes('Susanna') ||
      n.includes('Bolano') ||
      n.includes('Rapisardi') ||
      n.includes('Negrelli') ||
      n.includes('Castaldi') ||
      n.includes('Cibali');
    const cibaliFleet: CarType[] = [
      'bus', 'bus',
      'scooter', 'scooter', 'scooter',
      'motorcycle', 'motorcycle',
      'taxi', 'sedan', 'sedan', 'sports', 'van', 'taxi', 'sedan',
    ];
    for (const type of cibaliFleet) {
      this.spawnOnRoute(type, this.pickMatchingRoute(type, isCibali));
    }

    // 2. Dedicated Lungomare di Catania & Corso Italia fleet (8 live vehicles)
    const isEastCoast = (n: string) =>
      n.includes('Lungomare') || n.includes('Corso Italia') || n.includes('XX Settembre');
    const coastFleet: CarType[] = [
      'bus', 'scooter', 'scooter', 'motorcycle', 'sports', 'taxi', 'sedan', 'van',
    ];
    for (const type of coastFleet) {
      this.spawnOnRoute(type, this.pickMatchingRoute(type, isEastCoast));
    }

    // 3. Centro Storico, Via Etnea, Corso Sicilia, Circonvallazione & Porto (22 live vehicles)
    const cityWideTypes: CarType[] = [
      'truck', 'truck', 'truck', 'truck',
      'bus', 'bus', 'bus',
      'scooter', 'scooter', 'scooter', 'scooter',
      'motorcycle', 'motorcycle', 'motorcycle',
      'taxi', 'sedan', 'sports', 'sedan', 'taxi', 'van', 'sports', 'sedan',
    ];
    for (const type of cityWideTypes) {
      this.spawnOnRoute(type, this.randomRoute(type));
    }
  }

  /** Remove a traffic vehicle (e.g., when commandeered by the player) */
  removeCar(car: ArcadeCar): boolean {
    const idx = this.cars.indexOf(car);
    if (idx === -1) return false;
    this.cars.splice(idx, 1);
    car.setAiDriven(false);
    delete (car as any)._route;
    return true;
  }

  setScene(scene: THREE.Scene) {
    for (const car of this.cars) scene.add(car.group);
  }

  update(
    dt: number,
    info: { colliders: any[]; circles: any[]; bounds: any; onRoad: (x: number, z: number) => boolean },
    getGroundY?: (x: number, z: number) => number
  ) {
    const playerCar = this.playerCarGetter();
    const all = this.allBuf;
    all.length = 0;
    for (let i = 0; i < this.cars.length; i++) all.push(this.cars[i]);
    if (playerCar) all.push(playerCar);

    const now = performance.now();
    const margin = 12;

    for (let ci = 0; ci < this.cars.length; ci++) {
      const car = this.cars[ci];
      if (car.exploded) continue;
      (car as any).honkCooldown = Math.max(0, ((car as any).honkCooldown ?? 0) - dt);

      const route = (car as any)._route as Route;
      const base =
        car.type === 'truck' ? 8.2 :
        car.type === 'bus' ? 8.8 :
        car.type === 'motorcycle' ? 13.5 :
        car.type === 'scooter' ? 11.2 :
        car.type === 'van' ? 9.4 : 10.6;
      const stopGap = car.mass > 2.5 ? 8.4 : 6.5;
      const slowGap = car.mass > 2.5 ? 14.5 : 12.0;

      if (route.kind === 'polyline') {
        const seg = this.segEndpoints(route);
        const tgtX = seg.bx + seg.rx * route.laneOffset;
        const tgtZ = seg.bz + seg.rz * route.laneOffset;
        const toTgtX = tgtX - car.x;
        const toTgtZ = tgtZ - car.z;
        const distToEnd = Math.hypot(toTgtX, toTgtZ);
        const passed = (car.x - seg.ax) * seg.fx + (car.z - seg.az) * seg.fz >= seg.len - 5.5;

        if (distToEnd < 7.5 || passed) {
          const nextIdx = route.segIdx + route.dir;
          if (route.dir === 1 && nextIdx >= route.points.length - 1) {
            // Smooth wrap to the opposite end of this curved street
            this.placeOnPolyline(car, route, 0, 0.08);
            continue;
          } else if (route.dir === -1 && nextIdx <= 0) {
            this.placeOnPolyline(car, route, route.points.length - 1, 0.08);
            continue;
          } else {
            route.segIdx = nextIdx;
          }
        }

        const activeSeg = this.segEndpoints(route);
        // Project slightly ahead along the lane centerline for natural curve-hugging steering
        const along = (car.x - activeSeg.ax) * activeSeg.fx + (car.z - activeSeg.az) * activeSeg.fz;
        const lookAhead = clamp(along + 11.0, 0, activeSeg.len);
        const aimX = activeSeg.ax + activeSeg.fx * lookAhead + activeSeg.rx * route.laneOffset;
        const aimZ = activeSeg.az + activeSeg.fz * lookAhead + activeSeg.rz * route.laneOffset;
        const desiredHeading = Math.atan2(aimX - car.x, aimZ - car.z);

        // Gap to the nearest vehicle ahead along our travel vector
        let gap = Infinity;
        for (let oi = 0; oi < all.length; oi++) {
          const other = all[oi];
          if (other === car) continue;
          const dx = other.x - car.x;
          const dz = other.z - car.z;
          const fwd = dx * activeSeg.fx + dz * activeSeg.fz;
          if (fwd <= -2 || fwd >= gap) continue;
          const lat = Math.abs(dx * activeSeg.rx + dz * activeSeg.rz);
          if (lat < 4.2) gap = fwd;
        }

        const turnFactor = Math.abs(angleDiff(desiredHeading, car.heading));
        let targetSpeed = base * (turnFactor > 0.35 ? 0.62 : 1.0);
        if (gap < stopGap) targetSpeed = 0;
        else if (gap < slowGap) targetSpeed = 4.6;

        const throttle = targetSpeed <= 0.1
          ? (car.speed > 0.4 ? -1 : 0)
          : (car.speed < targetSpeed - 0.6 ? 1 : car.speed > targetSpeed + 2 ? -1 : 0);

        const stuck = gap < stopGap;
        (car as any).stuckFor = stuck ? ((car as any).stuckFor ?? 0) + dt : 0;
        if ((car as any).stuckFor > 1.3 && (car as any).honkCooldown <= 0 && now - this.lastHonkGlobal > 1500) {
          this.sfx.honk(0.8);
          (car as any).honkCooldown = 2.2;
          this.lastHonkGlobal = now;
          (car as any).stuckFor = 0;
        }

        const steer = clamp(angleDiff(desiredHeading, car.heading) * 3.1, -1, 1);
        const gy = getGroundY ? getGroundY(car.x, car.z) : 0;
        car.update(dt, { throttle, steer, handbrake: false }, info, gy);
        continue;
      }

      // ── Axial street steering & intersection logic ──
      const laneX = route.axis === 'x' ? car.x : route.center + route.laneOffset;
      const laneZ = route.axis === 'z' ? car.z : route.center + route.laneOffset;

      let gap = Infinity;
      for (let oi = 0; oi < all.length; oi++) {
        const other = all[oi];
        if (other === car) continue;
        const otherRoute = (other as any)._route as Route | undefined;
        if (other.exploded) {
          const along = route.axis === 'x' ? other.x : other.z;
          const perp = route.axis === 'x'
            ? Math.abs(other.z - (route.center + route.laneOffset))
            : Math.abs(other.x - (route.center + route.laneOffset));
          const alongDir = route.axis === 'x'
            ? (route.dir === 1 ? along - car.x : car.x - along)
            : (route.dir === 1 ? along - car.z : car.z - along);
          if (alongDir > -2 && alongDir < gap && perp < 4) gap = alongDir;
          continue;
        }
        if (otherRoute && otherRoute.kind === 'axial') {
          if (otherRoute.axis !== route.axis) continue;
          if (otherRoute.dir !== route.dir) continue;
        }
        const along = route.axis === 'x' ? other.x : other.z;
        const perp = route.axis === 'x' ? Math.abs(other.z - car.z) : Math.abs(other.x - car.x);
        const alongDir = route.axis === 'x'
          ? (route.dir === 1 ? along - car.x : car.x - along)
          : (route.dir === 1 ? along - car.z : car.z - along);
        if (alongDir > -2 && alongDir < gap && perp < 4.2) gap = alongDir;
      }

      const intCoord = this.nextIntersectionCoord(car, route);
      const intDist = intCoord !== null
        ? Math.abs(intCoord - (route.axis === 'x' ? car.x : car.z))
        : Infinity;
      const intBusy = intDist < 12 && intCoord !== null && this.intersectionBusy(car, route, intCoord, all);

      let targetSpeed = base + ((car.x + car.z) % 1.5) * 2.5;
      let throttle = 0;
      if (gap < stopGap) targetSpeed = 0;
      else if (intBusy && intDist < 9) targetSpeed = 0;
      else if (gap < slowGap || intDist < 9) targetSpeed = 4.6;

      if (targetSpeed <= 0.1) {
        throttle = car.speed > 0.4 ? -1 : 0;
      } else {
        throttle = car.speed < targetSpeed - 0.6 ? 1 : car.speed > targetSpeed + 2 ? -1 : 0;
      }

      const stuck = (gap < stopGap || (intBusy && intDist < 9));
      (car as any).stuckFor = stuck ? ((car as any).stuckFor ?? 0) + dt : 0;
      if ((car as any).stuckFor > 1.3 && (car as any).honkCooldown <= 0 && now - this.lastHonkGlobal > 1500) {
        this.sfx.honk(0.8);
        (car as any).honkCooldown = 2.2;
        this.lastHonkGlobal = now;
        (car as any).stuckFor = 0;
      }

      const err = route.axis === 'x' ? laneZ - car.z : laneX - car.x;
      const steer = clamp(angleDiff(route.angle, car.heading) * 3.4 + err * 0.25, -1, 1);

      const gy = getGroundY ? getGroundY(car.x, car.z) : 0;
      car.update(dt, { throttle, steer, handbrake: false }, info, gy);

      const jitter = Math.floor(this.rng() * 12);
      if (route.axis === 'x') {
        if (route.dir === 1 && car.x > route.max - margin) this.placeAtCoord(car, route, route.min + margin + jitter);
        else if (route.dir === -1 && car.x < route.min + margin) this.placeAtCoord(car, route, route.max - margin - jitter);
      } else {
        if (route.dir === 1 && car.z > route.max - margin) this.placeAtCoord(car, route, route.min + margin + jitter);
        else if (route.dir === -1 && car.z < route.min + margin) this.placeAtCoord(car, route, route.max - margin - jitter);
      }
    }

    // ---- car-vs-car collision (damage) ----
    for (let i = 0; i < this.cars.length; i++) {
      const a = this.cars[i];
      if (a.exploded) continue;
      for (let j = i + 1; j < this.cars.length; j++) {
        const b = this.cars[j];
        if (b.exploded) continue;
        this.resolvePair(a, b, 1);
      }
      if (playerCar && !playerCar.exploded) {
        this.resolvePair(a, playerCar, 1.15);
      }
    }
  }

  resolvePair(a: ArcadeCar, b: ArcadeCar, damageMul: number): boolean {
    const dx = b.x - a.x, dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    const min = (a.bodyRadius + b.bodyRadius) * 1.05;
    if (d >= min || d < 1e-3) return false;
    const nx = dx / d, nz = dz / d;
    const overlap = min - d;
    const totalM = a.mass + b.mass;
    const shareA = b.mass / totalM;
    const shareB = a.mass / totalM;
    a.x -= nx * overlap * 0.9 * shareA; a.z -= nz * overlap * 0.9 * shareA;
    b.x += nx * overlap * 0.9 * shareB; b.z += nz * overlap * 0.9 * shareB;
    const relVx = b.vx - a.vx, relVz = b.vz - a.vz;
    const relN = relVx * nx + relVz * nz;
    if (relN < 0) {
      const other = -relN;
      a.vx -= nx * other * shareA; a.vz -= nz * other * shareA;
      b.vx += nx * other * shareB; b.vz += nz * other * shareB;
      if (other > 2.2) {
        const baseDmg = (other - 2.2) * 1.25 * damageMul;
        const dmgA = Math.min(28, baseDmg * Math.min(1.8, (b.mass / a.mass) * 0.85));
        const dmgB = Math.min(28, baseDmg * Math.min(1.8, (a.mass / b.mass) * 0.85));
        if (a.addDamage(dmgA)) this.onExplode(a);
        if (b.addDamage(dmgB)) this.onExplode(b);
        return true;
      }
    }
    return false;
  }

  private nextIntersectionCoord(car: ArcadeCar, route: AxialRoute): number | null {
    const along = route.axis === 'x' ? car.x : car.z;
    const centers = route.axis === 'x' ? this.city.roadCentersNS : this.city.roadCentersEW;
    let best: number | null = null;
    if (route.dir === 1) {
      const threshold = along + 3;
      for (let i = 0; i < centers.length; i++) {
        const r = centers[i];
        if (r > threshold && (best === null || r < best)) best = r;
      }
    } else {
      const threshold = along - 3;
      for (let i = 0; i < centers.length; i++) {
        const r = centers[i];
        if (r < threshold && (best === null || r > best)) best = r;
      }
    }
    return best;
  }

  private intersectionBusy(car: ArcadeCar, route: AxialRoute, target: number, all: ArcadeCar[]): boolean {
    const ix = route.axis === 'x' ? target : car.x;
    const iz = route.axis === 'x' ? car.z : target;
    for (let i = 0; i < all.length; i++) {
      const other = all[i];
      if (other === car || other.exploded) continue;
      const r = (other as any)._route as Route | undefined;
      if (r && r.kind === 'axial' && r.axis === route.axis && r.dir === route.dir) continue;
      const d = Math.hypot(other.x - ix, other.z - iz);
      if (d < 10.5) return true;
    }
    return false;
  }

  cleanupWrecks() {
    this.cars = this.cars.filter(c => !c.exploded);
  }
}
