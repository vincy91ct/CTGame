import * as THREE from 'three';
import { ArcadeCar } from '../vehicles/ArcadeCar';
import { mulberry32, pick, clamp, angleDiff } from '../utils';
import type { City, TrafficRoute } from '../world/City';
import type { CarType } from '../world/CarFactory';
import type { RoadClass } from '../world/streetPolylines';
import type { Sfx } from '../game/Audio';
import { CATANIA_Z, etneaWorldToLocal } from '../world/duomoEtneaLayout';
import { isForbiddenVehicleSpawnPoint } from '../world/vehicleSpawns';
import {
  createDriverPersonality,
  createRecoveryState,
  evaluateDriverSpeed,
  stepBotRecovery,
  type DriverPersonality,
  type RecoveryState,
} from './trafficAiLogic';

export interface TrafficPedestrianLike {
  x: number;
  z: number;
}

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
 * - Emergency services ('police', 'carabinieri', 'ambulance', 'firetruck'): permitted EVERYWHERE including pedestrian zones
 *   (Piazza del Duomo, lower Via Etnea, Via Dusmet).
 * - Heavy freight trucks ('truck'): STRICTLY Zona Porto ('port') and peripheral arteries ('peripheral').
 * - AMTS city buses ('bus'): major transit boulevards ('bus-corridor'), 'peripheral', and 'port'.
 * - Municipal waste trucks ('garbage') & regular civilian traffic: excluded from 'pedestrian' zones (Duomo & Via Etnea bassa).
 */
export function routeAllowedForVehicle(type: CarType, roadClass: RoadClass): boolean {
  if (type === 'police' || type === 'carabinieri' || type === 'ambulance' || type === 'firetruck') return true;
  if (roadClass === 'pedestrian') return false;
  if (type === 'truck') return roadClass === 'port' || roadClass === 'peripheral';
  if (type === 'bus') return roadClass === 'bus-corridor' || roadClass === 'peripheral' || roadClass === 'port';
  return true;
}

/** True when a 1:1 world point lies inside Catania's pedestrian-only historic core (Piazza del Duomo & Via Etnea bassa). */
export function isPedestrianOnlyPoint(x: number, z: number): boolean {
  const et = etneaWorldToLocal(x, z);
  // Piazza del Duomo & immediate Cathedral/Elefante apron
  if (et.x >= -50 && et.x <= 34 && et.z >= -64 && et.z <= 6) return true;
  // Via Etnea bassa: Duomo -> Piazza Università -> Collegiata -> Quattro Canti -> Piazza Stesicoro
  if (Math.abs(et.x) <= 13 && et.z >= CATANIA_Z.piazzaStesicoro - 28 && et.z <= 6) return true;
  // Piazza Università wings
  if (et.x >= -34 && et.x <= 34 && et.z >= CATANIA_Z.piazzaUniversita - 24 && et.z <= CATANIA_Z.piazzaUniversita + 24) return true;
  // Via Dusmet behind Piazza del Duomo
  if (et.x >= -85 && et.x <= 85 && et.z >= 10 && et.z <= 25) return true;
  return false;
}

const GRID_CELL = 22;

export class TrafficDirector {
  cars: ArcadeCar[] = [];
  private city: City;
  private playerCarGetter: () => ArcadeCar | null;
  private sfx: Sfx;
  private rng = mulberry32(7);
  private lastHonkGlobal = 0;
  private allBuf: ArcadeCar[] = [];
  private grid = new Map<number, ArcadeCar[]>();
  private cellPool: ArcadeCar[][] = [];
  private cellPoolUsed = 0;
  private nearbyBuf: ArcadeCar[] = [];
  private pairVisited = new Set<number>();
  private rushHourScale: number;
  private densityScale = 1.0;
  private wasteCollectionActive = false;
  private frameIdx = 0;
  private _aiInput = { throttle: 0, steer: 0, handbrake: false };

  private onExplode: (car: ArcadeCar) => void;

  constructor(
    city: City,
    playerCarGetter: () => ArcadeCar | null,
    sfx: Sfx,
    onExplode: (car: ArcadeCar) => void = () => {},
    rushHourScale = 1,
  ) {
    this.city = city;
    this.playerCarGetter = playerCarGetter;
    this.sfx = sfx;
    this.onExplode = onExplode;
    this.rushHourScale = clamp(rushHourScale, 0.45, 1.38);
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
    const seedIdx = this.cars.length + 1;
    (car as any)._route = route;
    (car as any)._personality = createDriverPersonality(seedIdx, type === 'bus' || type === 'truck' || type === 'garbage');
    (car as any)._recovery = createRecoveryState();
    (car as any)._steerSmooth = 0;
    (car as any).stuckFor = 0;
    (car as any).honkCooldown = 0;
    (car as any).pullOver = 0;
    (car as any)._dormant = false;
    (car as any)._nightOnly = false;
    (car as any)._densityRank = ((this.cars.length * 0.61803398875) % 1);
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

  private spawnOnRoute(type: CarType, initialRoute: Route) {
    const margin = 12;
    let activeRoute = initialRoute;
    const car = this.newCar(type, activeRoute);
    let placed = false;

    for (let routeAttempt = 0; routeAttempt < 8 && !placed; routeAttempt++) {
      if (routeAttempt > 0) {
        activeRoute = this.randomRoute(type);
        (car as any)._route = activeRoute;
      }

      if (activeRoute.kind === 'axial') {
        const lo = activeRoute.min + margin;
        const hi = Math.max(lo + 4, activeRoute.max - margin);
        for (let tries = 0; tries < 65; tries++) {
          const pos = lo + this.rng() * (hi - lo);
          this.placeAtCoord(car, activeRoute, pos);
          if (isPedestrianOnlyPoint(car.x, car.z) || isForbiddenVehicleSpawnPoint(car.x, car.z, 1.0)) {
            continue;
          }
          const pc = this.playerCarGetter();
          const farFromPlayer = !pc || Math.hypot(car.x - pc.x, car.z - pc.z) > 32;
          if (farFromPlayer && !this.overlapsExisting(car.x, car.z, 7.5)) {
            placed = true;
            break;
          }
        }
      } else {
        const maxSeg = activeRoute.points.length - 1;
        for (let tries = 0; tries < 55; tries++) {
          const segIdx = activeRoute.dir === 1
            ? Math.floor(this.rng() * maxSeg)
            : 1 + Math.floor(this.rng() * maxSeg);
          const t = 0.1 + this.rng() * 0.8;
          this.placeOnPolyline(car, activeRoute, segIdx, t);
          if (isPedestrianOnlyPoint(car.x, car.z) || isForbiddenVehicleSpawnPoint(car.x, car.z, 1.0)) {
            continue;
          }
          const pc = this.playerCarGetter();
          const farFromPlayer = !pc || Math.hypot(car.x - pc.x, car.z - pc.z) > 32;
          if (farFromPlayer && !this.overlapsExisting(car.x, car.z, 7.5)) {
            placed = true;
            break;
          }
        }
      }
    }

    if (placed) {
      this.cars.push(car);
    }
  }

  private overlapsExisting(x: number, z: number, minDist: number): boolean {
    const minSq = minDist * minDist;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      const dx = c.x - x, dz = c.z - z;
      if (dx * dx + dz * dz < minSq) return true;
    }
    return false;
  }

  private spawnInitial() {
    // Doubled Rush-Hour Catania Traffic (~280 baseline vehicles, ~365 max at GPU rush-hour scale,
    // ~200 on software GL), distributed across all major boulevards + Eastern Coastal Corridor
    // while strictly preserving pedestrian-only Piazza del Duomo, lower Via Etnea & Passeggiata!
    const scaleCount = (n: number) => Math.max(4, Math.round(n * this.rushHourScale));
    const pickMixed = (types: CarType[]): CarType => types[Math.floor(this.rng() * types.length)];

    // 1. Viale XX Settembre & Corso Italia (Catania's flagship rush-hour artery — heavy 2-lane flow & queues)
    const isCorsoItalia = (n: string) =>
      n.includes('Corso Italia') || n.includes('XX Settembre') || n.includes('Regina Margherita');
    const corsoPool: CarType[] = ['sedan', 'sedan', 'taxi', 'sports', 'van', 'scooter', 'scooter', 'motorcycle', 'bus'];
    const corsoCount = scaleCount(52);
    for (let i = 0; i < corsoCount; i++) {
      const type = i < 6 ? 'bus' : pickMixed(corsoPool);
      this.spawnOnRoute(type, this.pickMatchingRoute(type, isCorsoItalia));
    }

    // 2. Lungomare di Catania (Viale Ruggero di Lauria / Artale Alagona / Piazza Europa)
    const isLungomare = (n: string) => n.includes('Lungomare') || n.includes('Lauria') || n.includes('Europa');
    const coastPool: CarType[] = ['sedan', 'sports', 'taxi', 'scooter', 'scooter', 'motorcycle', 'van', 'bus'];
    const coastCount = scaleCount(36);
    for (let i = 0; i < coastCount; i++) {
      const type = i < 4 ? 'bus' : pickMixed(coastPool);
      this.spawnOnRoute(type, this.pickMatchingRoute(type, isLungomare));
    }

    // 3. Major central boulevards: Corso Sicilia, Via Umberto, Via Sangiuliano, Via Garibaldi, Upper Via Etnea
    const isMainBoulevard = (n: string) =>
      n.includes('Corso Sicilia') ||
      n.includes('Via Umberto') ||
      n.includes('Sangiuliano') ||
      n.includes('Garibaldi') ||
      n.includes('Via Etnea') ||
      n.includes('Plebiscito') ||
      n.includes('Vittorio Emanuele');
    const mainPool: CarType[] = ['sedan', 'sedan', 'taxi', 'taxi', 'van', 'scooter', 'scooter', 'motorcycle', 'sports', 'bus'];
    const mainCount = scaleCount(64);
    for (let i = 0; i < mainCount; i++) {
      const type = i < 8 ? 'bus' : pickMixed(mainPool);
      this.spawnOnRoute(type, this.pickMatchingRoute(type, isMainBoulevard));
    }

    // 4. Eastern Coastal Corridor: Piazza dei Martiri, Via VI Aprile, Via Dusmet, Stazione Centrale & Viale Africa
    const isEasternCorridor = (n: string) =>
      n.includes('Martiri') ||
      n.includes('Aprile') ||
      n.includes('Dusmet') ||
      n.includes('Africa') ||
      n.includes('Giovanni') ||
      n.includes('Stazione') ||
      n.includes('Libert');
    const eastPool: CarType[] = ['sedan', 'sedan', 'taxi', 'taxi', 'van', 'scooter', 'scooter', 'motorcycle', 'sports', 'bus'];
    const eastCount = scaleCount(36);
    for (let i = 0; i < eastCount; i++) {
      const type = i < 5 ? 'bus' : pickMixed(eastPool);
      this.spawnOnRoute(type, this.pickMatchingRoute(type, isEasternCorridor));
    }

    // 5. Quartiere Cibali, Stadio Massimino, Via Cifali & Viale Mario Rapisardi
    const isCibali = (n: string) =>
      n.includes('Cifali') || n.includes('Spedini') || n.includes('Cibele') ||
      n.includes('Rapisardi') || n.includes('Cibali') || n.includes('Castaldi') ||
      n.includes('Susanna') || n.includes('Bolano') || n.includes('Negrelli');
    const cibaliPool: CarType[] = ['sedan', 'sedan', 'taxi', 'scooter', 'scooter', 'motorcycle', 'van', 'sports', 'bus'];
    const cibaliCount = scaleCount(44);
    for (let i = 0; i < cibaliCount; i++) {
      const type = i < 5 ? 'bus' : pickMixed(cibaliPool);
      this.spawnOnRoute(type, this.pickMatchingRoute(type, isCibali));
    }

    // 6. Circonvallazione, Porto & remaining city arteries (includes heavy freight trucks strictly on port/peripheral)
    const outerCount = scaleCount(48);
    const outerPool: CarType[] = ['sedan', 'sedan', 'van', 'taxi', 'scooter', 'motorcycle', 'sports'];
    for (let i = 0; i < outerCount; i++) {
      const type: CarType = i < 10 ? 'truck' : i < 16 ? 'bus' : pickMixed(outerPool);
      this.spawnOnRoute(type, this.randomRoute(type));
    }

    // 7. Ambient Arma dei Carabinieri urban patrol cruisers (quiet routine patrol, drivable if entered)
    const patrolFilters = [isCorsoItalia, isMainBoulevard, isEasternCorridor, isCibali];
    for (let i = 0; i < patrolFilters.length; i++) {
      const before = this.cars.length;
      this.spawnOnRoute('carabinieri', this.pickMatchingRoute('carabinieri', patrolFilters[i]));
      if (this.cars.length > before) {
        const patrolCar = this.cars[this.cars.length - 1];
        patrolCar.forceSiren = false;
      }
    }

    // 8. Nocturnal Catania Ambiente waste collection fleet (7 compactor trucks — active ONLY 22:00–05:30)
    const wasteFilters = [
      isCorsoItalia,
      isMainBoulevard,
      isMainBoulevard,
      isEasternCorridor,
      isLungomare,
      isCibali,
      () => true,
    ];
    for (let i = 0; i < wasteFilters.length; i++) {
      const before = this.cars.length;
      this.spawnOnRoute('garbage', this.pickMatchingRoute('garbage', wasteFilters[i]));
      if (this.cars.length > before) {
        const truck = this.cars[this.cars.length - 1];
        (truck as any)._nightOnly = true;
        (truck as any)._dormant = true;
        (truck as any)._collectTimer = 10 + this.rng() * 18;
        (truck as any)._collectStopT = 0;
        truck.forceSiren = false;
        truck.group.visible = false;
        truck.setShadowsEnabled(false);
      }
    }
  }

  /** Activate/deactivate Catania's nocturnal municipal waste collection shift (22:00–05:30) */
  setWasteCollectionActive(active: boolean, focusX = 0, focusZ = 0) {
    const changed = active !== this.wasteCollectionActive;
    this.wasteCollectionActive = active;
    if (!changed) return;

    const margin = 14;
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      if (!(car as any)._nightOnly) continue;
      if (car.controlled || car.exploded || car.onFire) continue;

      if (!active) {
        (car as any)._dormant = true;
        (car as any)._collectStopT = 0;
        car.forceSiren = false;
        car.group.visible = false;
        car.setShadowsEnabled(false);
        car.vx = 0;
        car.vz = 0;
        car.speed = 0;
      } else {
        (car as any)._dormant = false;
        (car as any)._collectTimer = 8 + this.rng() * 16;
        (car as any)._collectStopT = 0;
        car.forceSiren = true;

        // If the truck is too close to the player or way across the city, reposition cleanly along its route
        const dFocus = Math.hypot(car.x - focusX, car.z - focusZ);
        const route = (car as any)._route as Route | undefined;
        if (route && (dFocus < 42 || dFocus > 230)) {
          for (let tries = 0; tries < 20; tries++) {
            if (route.kind === 'axial') {
              const lo = route.min + margin;
              const hi = Math.max(lo + 4, route.max - margin);
              const pos = lo + this.rng() * (hi - lo);
              this.placeAtCoord(car, route, pos);
            } else {
              const maxSeg = Math.max(1, route.points.length - 1);
              const segIdx = route.dir === 1
                ? Math.floor(this.rng() * maxSeg)
                : 1 + Math.floor(this.rng() * maxSeg);
              this.placeOnPolyline(car, route, segIdx, 0.15 + this.rng() * 0.7);
            }
            const dNew = Math.hypot(car.x - focusX, car.z - focusZ);
            if (
              dNew >= 50 &&
              dNew <= 195 &&
              !isPedestrianOnlyPoint(car.x, car.z) &&
              !isForbiddenVehicleSpawnPoint(car.x, car.z, 1.0)
            ) {
              break;
            }
          }
        }
        car.group.visible = Math.hypot(car.x - focusX, car.z - focusZ) < 265;
      }
    }
  }

  /** Dynamically tune active traffic density [0.45..1.35] off-screen with zero GC */
  setDensityScale(scale: number, focusX = 0, focusZ = 0) {
    const clamped = clamp(scale, 0.45, 1.35);
    this.densityScale = clamped;
    const activeFrac = clamp(clamped / 1.35, 0.38, 1.0);
    const hideDistSq = 165 * 165;
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      if ((car as any)._nightOnly) continue;
      if (car.exploded || car.onFire || car.controlled) {
        (car as any)._dormant = false;
        continue;
      }
      const rank: number = (car as any)._densityRank ?? 0;
      const wantDormant = rank > activeFrac;
      if (wantDormant === !!(car as any)._dormant) continue;
      const fdx = car.x - focusX;
      const fdz = car.z - focusZ;
      if (fdx * fdx + fdz * fdz < hideDistSq) continue;
      (car as any)._dormant = wantDormant;
      if (wantDormant) {
        car.group.visible = false;
        car.setShadowsEnabled(false);
        car.vx = 0;
        car.vz = 0;
        car.speed = 0;
      }
    }
  }

  get activeCarCount(): number {
    let n = 0;
    for (let i = 0; i < this.cars.length; i++) {
      if (!this.cars[i].exploded && !(this.cars[i] as any)._dormant) n++;
    }
    return n;
  }

  /** Remove a traffic vehicle (e.g., when commandeered by the player) */
  removeCar(car: ArcadeCar): boolean {
    const idx = this.cars.indexOf(car);
    if (idx === -1) return false;
    this.cars.splice(idx, 1);
    car.setAiDriven(false);
    delete (car as any)._route;
    delete (car as any)._dormant;
    delete (car as any)._trafficIdx;
    return true;
  }

  setScene(scene: THREE.Scene) {
    for (const car of this.cars) scene.add(car.group);
  }

  private cellKey(cx: number, cz: number): number {
    return ((cx + 512) << 12) | ((cz + 512) & 0xfff);
  }

  private rebuildGrid(all: ArcadeCar[]) {
    this.grid.clear();
    this.cellPoolUsed = 0;
    for (let i = 0; i < all.length; i++) {
      const c = all[i];
      const cx = Math.floor(c.x / GRID_CELL);
      const cz = Math.floor(c.z / GRID_CELL);
      const key = this.cellKey(cx, cz);
      let bucket = this.grid.get(key);
      if (!bucket) {
        if (this.cellPoolUsed < this.cellPool.length) {
          bucket = this.cellPool[this.cellPoolUsed++];
          bucket.length = 0;
        } else {
          bucket = [];
          this.cellPool.push(bucket);
          this.cellPoolUsed++;
        }
        this.grid.set(key, bucket);
      }
      bucket.push(c);
    }
  }

  private queryNearby(x: number, z: number, out: ArcadeCar[]): ArcadeCar[] {
    out.length = 0;
    const cx0 = Math.floor(x / GRID_CELL);
    const cz0 = Math.floor(z / GRID_CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const bucket = this.grid.get(this.cellKey(cx0 + dx, cz0 + dz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) out.push(bucket[i]);
      }
    }
    return out;
  }

  /** Computes distance to nearest pedestrian / player on foot inside forward safety cone. */
  private findPedestrianAhead(
    carX: number,
    carZ: number,
    fx: number,
    fz: number,
    rx: number,
    rz: number,
    pedestrians: ReadonlyArray<TrafficPedestrianLike> | undefined,
  ): number {
    if (!pedestrians || pedestrians.length === 0) return Infinity;
    let best = Infinity;
    for (let i = 0; i < pedestrians.length; i++) {
      const p = pedestrians[i];
      const dx = p.x - carX;
      if (dx > 22 || dx < -22) continue;
      const dz = p.z - carZ;
      if (dz > 22 || dz < -22) continue;
      const fwd = dx * fx + dz * fz;
      if (fwd <= 0.6 || fwd >= best || fwd > 21.5) continue;
      const lat = Math.abs(dx * rx + dz * rz);
      // Narrow enough to ignore safe sidewalk pedestrians, wide enough to catch roadway crossings
      if (lat < 2.25) best = fwd;
    }
    return best;
  }

  /** Computes upcoming polyline bend angle (rad) and look-ahead target seamlessly blended across corners. */
  private computePolylineAim(
    route: PolylineRoute,
    activeSeg: ReturnType<TrafficDirector['segEndpoints']>,
    along: number,
    lookAheadDist: number,
    laneOffset: number,
  ): { aimX: number; aimZ: number; upcomingTurnRad: number; distToTurn: number } {
    const pts = route.points;
    const nextStartIdx = route.segIdx + route.dir;
    const nextEndIdx = nextStartIdx + route.dir;
    const hasNextSeg = nextEndIdx >= 0 && nextEndIdx < pts.length;
    const distToTurn = Math.max(0, activeSeg.len - along);

    let upcomingTurnRad = 0;
    if (hasNextSeg) {
      const [nax, naz] = pts[nextStartIdx];
      const [nbx, nbz] = pts[nextEndIdx];
      const ndx = nbx - nax;
      const ndz = nbz - naz;
      const nLen = Math.hypot(ndx, ndz) || 1;
      const nfx = ndx / nLen;
      const nfz = ndz / nLen;
      const nrx = -nfz;
      const nrz = nfx;
      const nextYaw = Math.atan2(ndx, ndz);
      upcomingTurnRad = Math.abs(angleDiff(nextYaw, activeSeg.yaw));

      // Seamlessly project Pure Pursuit look-ahead onto the next segment past the bend vertex
      const overshoot = along + lookAheadDist - activeSeg.len;
      if (overshoot > 0) {
        const nextT = Math.min(overshoot, nLen);
        return {
          aimX: nax + nfx * nextT + nrx * laneOffset,
          aimZ: naz + nfz * nextT + nrz * laneOffset,
          upcomingTurnRad,
          distToTurn,
        };
      }
    }

    const clampedAhead = clamp(along + lookAheadDist, 0, activeSeg.len);
    return {
      aimX: activeSeg.ax + activeSeg.fx * clampedAhead + activeSeg.rx * laneOffset,
      aimZ: activeSeg.az + activeSeg.fz * clampedAhead + activeSeg.rz * laneOffset,
      upcomingTurnRad,
      distToTurn,
    };
  }

  update(
    dt: number,
    info: { colliders: any[]; circles: any[]; bounds: any; onRoad: (x: number, z: number) => boolean },
    getGroundY?: (x: number, z: number) => number,
    focusX = 0,
    focusZ = 0,
    emergencyCars?: ArcadeCar[],
    parkedCars?: ArcadeCar[],
    pedestrians?: ReadonlyArray<TrafficPedestrianLike>,
  ) {
    // Refresh off-screen density state cleanly & tag O(1) traffic indices
    const activeFrac = clamp(this.densityScale / 1.35, 0.38, 1.0);
    const toggleDistSq = 165 * 165;
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      (car as any)._trafficIdx = i;
      if ((car as any)._nightOnly) continue;
      if (car.exploded || car.onFire || car.controlled) {
        (car as any)._dormant = false;
        continue;
      }
      const rank: number = (car as any)._densityRank ?? 0;
      const wantDormant = rank > activeFrac;
      if (wantDormant !== !!(car as any)._dormant) {
        const fdx = car.x - focusX;
        const fdz = car.z - focusZ;
        if (fdx * fdx + fdz * fdz >= toggleDistSq) {
          (car as any)._dormant = wantDormant;
          if (wantDormant) {
            car.group.visible = false;
            car.setShadowsEnabled(false);
            car.vx = 0;
            car.vz = 0;
            car.speed = 0;
          }
        }
      }
    }

    const playerCar = this.playerCarGetter();
    const all = this.allBuf;
    all.length = 0;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (!(c as any)._dormant) all.push(c);
    }
    if (playerCar) {
      (playerCar as any)._trafficIdx = -1;
      all.push(playerCar);
    }
    if (emergencyCars) {
      for (let i = 0; i < emergencyCars.length; i++) {
        const ec = emergencyCars[i];
        if (!ec.exploded && ec !== playerCar) {
          (ec as any)._trafficIdx = -1;
          all.push(ec);
        }
      }
    }
    if (parkedCars) {
      for (let i = 0; i < parkedCars.length; i++) {
        const pk = parkedCars[i];
        if (!pk.exploded && pk !== playerCar && !pk.aiDriven) {
          (pk as any)._trafficIdx = -1;
          all.push(pk);
        }
      }
    }

    this.rebuildGrid(all);

    const now = performance.now();
    const margin = 12;
    const visDistSq = 265 * 265;
    const ultraFarDistSq = 520 * 520;
    const shadowDistSq = 66 * 66;
    const slopeDistSq = 125 * 125;
    const pedCheckDistSq = 125 * 125;
    this.frameIdx++;

    for (let ci = 0; ci < this.cars.length; ci++) {
      const car = this.cars[ci];
      if (car.exploded || (car as any)._dormant) continue;

      const fdx = car.x - focusX;
      const fdz = car.z - focusZ;
      const focusDistSq = fdx * fdx + fdz * fdz;
      const visible = focusDistSq < visDistSq || car.onFire;
      car.group.visible = visible;
      car.setShadowsEnabled(visible && focusDistSq < shadowDistSq);

      // 3-tier distance throttling so 2× traffic (~280–365 vehicles) stays silky 60 FPS:
      //  < 265 m: every frame | 265..520 m: 1/4 per frame | > 520 m: 1/8 per frame
      let stepDt = dt;
      if (!visible) {
        if (focusDistSq > ultraFarDistSq) {
          if (((ci + this.frameIdx) & 7) !== 0) continue;
          stepDt = Math.min(dt * 8, 0.16);
        } else {
          if (((ci + this.frameIdx) & 3) !== 0) continue;
          stepDt = Math.min(dt * 4, 0.12);
        }
      }

      // Burning civilian car: AI slams the brakes and abandons the vehicle
      if (car.onFire) {
        const gy = getGroundY ? getGroundY(car.x, car.z) : 0;
        const slopeCb = focusDistSq < slopeDistSq ? getGroundY : undefined;
        this._aiInput.throttle = car.speed > 0.8 ? -1 : 0;
        this._aiInput.steer = 0;
        this._aiInput.handbrake = true;
        car.update(stepDt, this._aiInput, info, gy, slopeCb);
        continue;
      }

      (car as any).honkCooldown = Math.max(0, ((car as any).honkCooldown ?? 0) - stepDt);

      const route = (car as any)._route as Route;
      const personality = ((car as any)._personality ?? createDriverPersonality(ci + 1, car.mass > 2.5)) as DriverPersonality;
      const rec = ((car as any)._recovery ?? ((car as any)._recovery = createRecoveryState())) as RecoveryState;

      const base =
        car.type === 'garbage' ? 7.8 :
        car.type === 'truck' ? 8.6 :
        car.type === 'bus' ? 9.2 :
        car.type === 'carabinieri' ? 12.2 :
        car.type === 'motorcycle' ? 14.2 :
        car.type === 'scooter' ? 11.8 :
        car.type === 'van' ? 9.8 :
        car.type === 'sports' ? 12.6 : 11.0;

      // Nocturnal municipal waste collection periodic curbside stops (4.5–7.5 s every 22–38 s)
      let isCollectingWaste = false;
      if (car.type === 'garbage') {
        car.forceSiren = true; // amber roof beacons continuously flashing during night shift
        let stopT = ((car as any)._collectStopT ?? 0) as number;
        if (stopT > 0) {
          stopT = Math.max(0, stopT - stepDt);
          (car as any)._collectStopT = stopT;
          isCollectingWaste = true;
        } else if (car.speedAbs > 1.2) {
          let nextT = ((car as any)._collectTimer ?? 24) - stepDt;
          if (nextT <= 0) {
            (car as any)._collectStopT = 4.5 + this.rng() * 3.0;
            nextT = 22 + this.rng() * 16;
            isCollectingWaste = true;
          }
          (car as any)._collectTimer = nextT;
        }
      }

      // Query spatial-grid neighbors within ~44 m (O(1) per vehicle even with 350+ rush-hour cars)
      const nearby = this.queryNearby(car.x, car.z, this.nearbyBuf);

      // Predictive forward + radial siren cone yielding: pull smoothly to right curb & slow/stop
      let yieldForSiren = false;
      let emergencyClose = false;
      if (emergencyCars && emergencyCars.length > 0 && focusDistSq < 185 * 185) {
        for (let ei = 0; ei < emergencyCars.length; ei++) {
          const ec = emergencyCars[ei];
          if (ec.exploded || !ec.forceSiren) continue;
          const relX = car.x - ec.x;
          const relZ = car.z - ec.z;
          const ed2 = relX * relX + relZ * relZ;
          if (ed2 < 17 * 17) {
            yieldForSiren = true;
            emergencyClose = true;
            break;
          }
          if (ed2 < 44 * 44) {
            const ahead = relX * ec.forwardX + relZ * ec.forwardZ;
            const lat = Math.abs(relX * ec.sideX + relZ * ec.sideZ);
            if (ahead > -7 && ahead < 42 && lat < 8.0) {
              yieldForSiren = true;
              if (ed2 < 24 * 24) emergencyClose = true;
              break;
            }
          }
        }
      }
      let pullOver = ((car as any).pullOver ?? 0) as number;
      const pullTarget = yieldForSiren ? 1.0 : isCollectingWaste ? 0.55 : 0;
      pullOver = pullOver < pullTarget
        ? Math.min(pullTarget, pullOver + stepDt * (yieldForSiren ? 3.2 : 1.8))
        : Math.max(pullTarget, pullOver - stepDt * 1.45);
      (car as any).pullOver = pullOver;

      const slopeCb = focusDistSq < slopeDistSq ? getGroundY : undefined;
      const steerLerp = 1 - Math.exp(-stepDt * 11.5);

      if (route.kind === 'polyline') {
        const seg = this.segEndpoints(route);
        const curbOffset = route.laneOffset + pullOver * 2.15 + rec.laneBias * 2.35;
        const tgtX = seg.bx + seg.rx * curbOffset;
        const tgtZ = seg.bz + seg.rz * curbOffset;
        const toTgtX = tgtX - car.x;
        const toTgtZ = tgtZ - car.z;
        const distToEnd = Math.hypot(toTgtX, toTgtZ);
        const passed = (car.x - seg.ax) * seg.fx + (car.z - seg.az) * seg.fz >= seg.len - 5.2;

        if (distToEnd < 7.5 || passed) {
          const nextIdx = route.segIdx + route.dir;
          if (route.dir === 1 && nextIdx >= route.points.length - 1) {
            this.placeOnPolyline(car, route, 0, 0.08);
            rec.stallTimer = 0;
            rec.laneBias = 0;
            continue;
          } else if (route.dir === -1 && nextIdx <= 0) {
            this.placeOnPolyline(car, route, route.points.length - 1, 0.08);
            rec.stallTimer = 0;
            rec.laneBias = 0;
            continue;
          } else {
            route.segIdx = nextIdx;
          }
        }

        const activeSeg = this.segEndpoints(route);
        const along = (car.x - activeSeg.ax) * activeSeg.fx + (car.z - activeSeg.az) * activeSeg.fz;
        const lookAheadDist = clamp(7.8 + Math.max(0, car.speed) * 0.72, 7.8, 18.0);
        const { aimX, aimZ, upcomingTurnRad, distToTurn } = this.computePolylineAim(
          route,
          activeSeg,
          along,
          lookAheadDist,
          curbOffset,
        );
        const desiredHeading = Math.atan2(aimX - car.x, aimZ - car.z);

        // Scan same-lane lead vehicle (with closing speed) & left adjacent passing lane clearance
        let leadGap = Infinity;
        let leadSpeed = base;
        let blockedByStationary = false;
        let adjacentClear = true;
        for (let oi = 0; oi < nearby.length; oi++) {
          const other = nearby[oi];
          if (other === car) continue;
          const dx = other.x - car.x;
          const dz = other.z - car.z;
          const fwd = dx * activeSeg.fx + dz * activeSeg.fz;
          const latSigned = dx * activeSeg.rx + dz * activeSeg.rz;
          const latAbs = Math.abs(latSigned);

          // Check left passing lane clearance (-5.2..-1.65 m on left of travel direction)
          if (fwd > -6.5 && fwd < 18.0 && latSigned < -1.55 && latSigned > -5.4) {
            adjacentClear = false;
          }
          if (fwd <= -1.2 || fwd >= leadGap) continue;
          if (latAbs < 3.45) {
            const bumperGap = Math.max(0.1, fwd - (car.bodyRadius + other.bodyRadius));
            if (bumperGap < leadGap) {
              leadGap = bumperGap;
              const otherFwdSpeed = other.vx * activeSeg.fx + other.vz * activeSeg.fz;
              leadSpeed = Math.max(0, otherFwdSpeed);
              const otherSpeedMag = Math.hypot(other.vx, other.vz);
              blockedByStationary =
                bumperGap < 11.5 && (other.exploded || other.onFire || otherSpeedMag < 0.75);
            }
          }
        }

        const pedDist = focusDistSq < pedCheckDistSq
          ? this.findPedestrianAhead(car.x, car.z, activeSeg.fx, activeSeg.fz, activeSeg.rx, activeSeg.rz, pedestrians)
          : Infinity;

        const overtaking = rec.laneBias < -0.35;
        const decision = evaluateDriverSpeed({
          currentSpeed: car.speed,
          freeSpeed: base,
          leadGap,
          leadSpeed,
          pedDist,
          upcomingTurnRad,
          distToTurn,
          yieldForSiren,
          emergencyClose: emergencyClose || pullOver > 0.75,
          intersectionBlocked: false,
          intersectionDist: Infinity,
          overtaking,
          personality,
        });

        const yieldingIntentional = yieldForSiren || isCollectingWaste || decision.yieldingToPed;
        const recovery = stepBotRecovery(
          rec,
          stepDt,
          car.speed,
          decision.targetSpeed > 0.6,
          blockedByStationary,
          adjacentClear,
          yieldingIntentional,
          (ci & 1) === 0 ? 1 : -1,
        );

        if (recovery.requestOffscreenRespawn && !visible) {
          const respawnSeg = route.dir === 1
            ? Math.min(route.points.length - 2, route.segIdx + 1)
            : Math.max(1, route.segIdx - 1);
          this.placeOnPolyline(car, route, respawnSeg, 0.2);
          rec.laneBias = 0;
          continue;
        }

        const stuckHonk = !yieldForSiren && !isCollectingWaste && (leadGap < personality.minGap + 2.2 || decision.yieldingToPed);
        (car as any).stuckFor = stuckHonk ? ((car as any).stuckFor ?? 0) + stepDt : 0;
        if (focusDistSq < 72 * 72 && (car as any).stuckFor > 2.0 && (car as any).honkCooldown <= 0 && now - this.lastHonkGlobal > 2100) {
          this.sfx.honk(0.62);
          (car as any).honkCooldown = 3.4;
          this.lastHonkGlobal = now;
          (car as any).stuckFor = 0;
        }

        let throttle = isCollectingWaste ? (car.speed > 0.6 ? -0.65 : 0) : decision.throttle;
        let rawSteer = clamp(angleDiff(desiredHeading, car.heading) * 2.95, -1, 1);
        if (!isCollectingWaste && recovery.reversing) {
          throttle = recovery.reverseThrottle;
          rawSteer = recovery.reverseSteer;
        }
        const smoothSteer = ((car as any)._steerSmooth ?? 0) + (rawSteer - ((car as any)._steerSmooth ?? 0)) * steerLerp;
        (car as any)._steerSmooth = smoothSteer;

        const gy = visible && getGroundY ? getGroundY(car.x, car.z) : car.y;
        this._aiInput.throttle = throttle;
        this._aiInput.steer = isCollectingWaste && car.speedAbs < 0.8 ? 0 : smoothSteer;
        this._aiInput.handbrake = isCollectingWaste && car.speedAbs <= 0.8;
        car.update(stepDt, this._aiInput, info, gy, slopeCb);
        continue;
      }

      // ── Axial street smart IDM driving, overtaking & deadlock-free intersections ──
      const fx = route.axis === 'x' ? route.dir : 0;
      const fz = route.axis === 'z' ? route.dir : 0;
      const rx = -fz;
      const rz = fx;
      const curbSign = route.axis === 'x' ? route.dir : -route.dir;

      let leadGap = Infinity;
      let leadSpeed = base;
      let blockedByStationary = false;
      let adjacentClear = true;

      for (let oi = 0; oi < nearby.length; oi++) {
        const other = nearby[oi];
        if (other === car) continue;
        const dx = other.x - car.x;
        const dz = other.z - car.z;
        const fwd = dx * fx + dz * fz;
        const latSigned = dx * rx + dz * rz;
        const latAbs = Math.abs(latSigned);

        // Passing lane clearance on our left (including oncoming traffic so we never head-on swerve!)
        if (fwd > -6.5 && fwd < 20.0 && latSigned < -1.55 && latSigned > -5.5) {
          adjacentClear = false;
        }

        const otherRoute = (other as any)._route as Route | undefined;
        const isStaticOrHazard = other.exploded || other.onFire || Math.hypot(other.vx, other.vz) < 0.75;
        if (!isStaticOrHazard && otherRoute && otherRoute.kind === 'axial') {
          if (otherRoute.axis !== route.axis || otherRoute.dir !== route.dir) {
            // Only treat cross/oncoming moving car as forward lane obstacle if it intrudes tightly into our lane
            if (latAbs > 2.35) continue;
          }
        }

        if (fwd <= -1.2 || latAbs >= 3.45) continue;
        const bumperGap = Math.max(0.1, fwd - (car.bodyRadius + other.bodyRadius));
        if (bumperGap < leadGap) {
          leadGap = bumperGap;
          leadSpeed = Math.max(0, other.vx * fx + other.vz * fz);
          blockedByStationary = bumperGap < 11.5 && isStaticOrHazard;
        }
      }

      const pedDist = focusDistSq < pedCheckDistSq
        ? this.findPedestrianAhead(car.x, car.z, fx, fz, rx, rz, pedestrians)
        : Infinity;

      const intCoord = this.nextIntersectionCoord(car, route);
      const intDist = intCoord !== null
        ? Math.abs(intCoord - (route.axis === 'x' ? car.x : car.z))
        : Infinity;
      const intBusy = intDist < 14.5 && intCoord !== null && this.intersectionBusy(car, ci, route, intCoord, nearby);

      const overtaking = rec.laneBias < -0.35;
      const decision = evaluateDriverSpeed({
        currentSpeed: car.speed,
        freeSpeed: base,
        leadGap,
        leadSpeed,
        pedDist,
        upcomingTurnRad: 0,
        distToTurn: Infinity,
        yieldForSiren,
        emergencyClose: emergencyClose || pullOver > 0.75,
        intersectionBlocked: intBusy,
        intersectionDist: intDist,
        overtaking,
        personality,
      });

      const yieldingIntentional = yieldForSiren || isCollectingWaste || decision.yieldingToPed || (intBusy && intDist < 11.5);
      const recovery = stepBotRecovery(
        rec,
        stepDt,
        car.speed,
        decision.targetSpeed > 0.6,
        blockedByStationary,
        adjacentClear,
        yieldingIntentional,
        (ci & 1) === 0 ? 1 : -1,
      );

      if (recovery.requestOffscreenRespawn && !visible) {
        const curPos = route.axis === 'x' ? car.x : car.z;
        const nextPos = clamp(curPos + route.dir * 26, route.min + margin, route.max - margin);
        this.placeAtCoord(car, route, nextPos);
        rec.laneBias = 0;
        continue;
      }

      const effLaneOffset = route.laneOffset + curbSign * (pullOver * 2.15 + rec.laneBias * 2.35);
      const laneX = route.axis === 'x' ? car.x : route.center + effLaneOffset;
      const laneZ = route.axis === 'z' ? car.z : route.center + effLaneOffset;

      const stuckHonk = !yieldForSiren && !isCollectingWaste && (leadGap < personality.minGap + 2.2 || decision.yieldingToPed);
      (car as any).stuckFor = stuckHonk ? ((car as any).stuckFor ?? 0) + stepDt : 0;
      if (focusDistSq < 72 * 72 && (car as any).stuckFor > 2.0 && (car as any).honkCooldown <= 0 && now - this.lastHonkGlobal > 2100) {
        this.sfx.honk(0.62);
        (car as any).honkCooldown = 3.4;
        this.lastHonkGlobal = now;
        (car as any).stuckFor = 0;
      }

      const err = route.axis === 'x' ? laneZ - car.z : laneX - car.x;
      const steerSign = route.axis === 'x' ? route.dir : -route.dir;
      let throttle = isCollectingWaste ? (car.speed > 0.6 ? -0.65 : 0) : decision.throttle;
      let rawSteer = clamp(angleDiff(route.angle, car.heading) * 3.15 + err * 0.24 * steerSign, -1, 1);
      if (!isCollectingWaste && recovery.reversing) {
        throttle = recovery.reverseThrottle;
        rawSteer = recovery.reverseSteer;
      }
      const smoothSteer = ((car as any)._steerSmooth ?? 0) + (rawSteer - ((car as any)._steerSmooth ?? 0)) * steerLerp;
      (car as any)._steerSmooth = smoothSteer;

      const gy = visible && getGroundY ? getGroundY(car.x, car.z) : car.y;
      this._aiInput.throttle = throttle;
      this._aiInput.steer = isCollectingWaste && car.speedAbs < 0.8 ? 0 : smoothSteer;
      this._aiInput.handbrake = isCollectingWaste && car.speedAbs <= 0.8;
      car.update(stepDt, this._aiInput, info, gy, slopeCb);

      const jitter = Math.floor(this.rng() * 14);
      if (route.axis === 'x') {
        if (route.dir === 1 && car.x > route.max - margin) this.placeAtCoord(car, route, route.min + margin + jitter);
        else if (route.dir === -1 && car.x < route.min + margin) this.placeAtCoord(car, route, route.max - margin - jitter);
      } else {
        if (route.dir === 1 && car.z > route.max - margin) this.placeAtCoord(car, route, route.min + margin + jitter);
        else if (route.dir === -1 && car.z < route.min + margin) this.placeAtCoord(car, route, route.max - margin - jitter);
      }
    }

    // ---- Spatial-hashed car-vs-car collision (O(1) index lookup, skip invisible off-screen cars > 265m) ----
    this.pairVisited.clear();
    for (let i = 0; i < this.cars.length; i++) {
      const a = this.cars[i];
      if (a.exploded || (a as any)._dormant || !a.group.visible) continue;
      const nearby = this.queryNearby(a.x, a.z, this.nearbyBuf);
      for (let j = 0; j < nearby.length; j++) {
        const b = nearby[j];
        if (b === a || b.exploded || (b as any)._dormant) continue;
        if (b === playerCar) {
          this.resolvePair(a, playerCar, 1.15);
          continue;
        }
        const bi = (b as any)._trafficIdx as number | undefined;
        if (bi === undefined || bi < 0) {
          // Emergency or parked drivable vehicle collision with civilian traffic
          this.resolvePair(a, b, 0.8);
          continue;
        }
        const lo = i < bi ? i : bi;
        const hi = i < bi ? bi : i;
        const pairKey = lo * 2048 + hi;
        if (this.pairVisited.has(pairKey)) continue;
        this.pairVisited.add(pairKey);
        this.resolvePair(a, b, 1.0);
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
      a.applyCollisionImpulse(-nx * other * shareA, -nz * other * shareA);
      b.applyCollisionImpulse(nx * other * shareB, nz * other * shareB);
      if (other > 2.6) {
        const baseDmg = (other - 2.6) * 1.05 * damageMul;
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

  private intersectionBusy(
    car: ArcadeCar,
    carIdx: number,
    route: AxialRoute,
    target: number,
    nearby: ArcadeCar[],
  ): boolean {
    const ix = route.axis === 'x' ? target : car.x;
    const iz = route.axis === 'x' ? car.z : target;
    for (let i = 0; i < nearby.length; i++) {
      const other = nearby[i];
      if (other === car || other.exploded) continue;
      const r = (other as any)._route as Route | undefined;
      if (r && r.kind === 'axial' && r.axis === route.axis && r.dir === route.dir) continue;
      const d = Math.hypot(other.x - ix, other.z - iz);
      if (d >= 10.5) continue;
      const otherSpeed = Math.hypot(other.vx, other.vz);
      // Ignore parked cars outside the core intersection box
      if (otherSpeed < 0.65 && d > 5.8) continue;
      // If both vehicles stopped near the stop-line, break symmetry deterministically by index so no 4-way freeze occurs
      const otherIdx = (other as any)._trafficIdx as number | undefined;
      if (otherSpeed < 0.65 && Math.abs(car.speed) < 0.65 && otherIdx !== undefined && otherIdx > carIdx) {
        continue;
      }
      return true;
    }
    return false;
  }

  cleanupWrecks() {
    this.cars = this.cars.filter(c => !c.exploded);
  }
}
