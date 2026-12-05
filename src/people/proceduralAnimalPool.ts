import {
  createAnimal,
  addLoader,
  setWorkerFactory,
  clearBuildCache,
  type Animal as ProcAnimal,
  type CreateAnimalOptions,
} from 'procedural-animals';

export type UrbanAnimalSpecies = 'dog' | 'cat' | 'rat' | 'crow' | 'pigeon';

let initialized = false;
let workersEnabled = false;
let pigeonRegistered = false;

export function ensureProceduralAnimalSetup(): void {
  if (!pigeonRegistered) {
    pigeonRegistered = true;
    addLoader('pigeon', () => import('./pigeonSpecies'));
  }
  if (initialized) return;
  initialized = true;

  if (typeof Worker !== 'undefined') {
    try {
      setWorkerFactory(
        () => new Worker(new URL('./animalWorker.ts', import.meta.url), { type: 'module' })
      );
      workersEnabled = true;
    } catch {
      setWorkerFactory(null);
      workersEnabled = false;
    }
  } else {
    workersEnabled = false;
  }
}

interface BuildJob {
  species: UrbanAnimalSpecies;
  opts: CreateAnimalOptions;
  priorityX: number;
  priorityZ: number;
  cancelled: boolean;
  resolve: (animal: ProcAnimal | null) => void;
}

const MAX_CONCURRENT_BUILDS = 2;
const BROWSER_DEFER_DIST_SQ = 260 * 260;
const queue: BuildJob[] = [];
let activeBuilds = 0;
let disposed = false;
let pumpTimer: ReturnType<typeof setTimeout> | null = null;
let bootReady = typeof window === 'undefined';

// Reference focus point (defaults to Piazza del Duomo origin so Duomo fauna build first)
let focusX = 0;
let focusZ = 0;

export function setFaunaBuildFocus(x: number, z: number): void {
  const movedSq = (x - focusX) * (x - focusX) + (z - focusZ) * (z - focusZ);
  focusX = x;
  focusZ = z;
  if (bootReady && movedSq > 25 && queue.length > 0 && activeBuilds < MAX_CONCURRENT_BUILDS) {
    pumpQueue();
  }
}

function popNextJob(): BuildJob | undefined {
  // Drop cancelled jobs first
  while (queue.length > 0 && queue[0].cancelled) {
    queue.shift();
  }
  if (queue.length === 0) return undefined;

  let bestIdx = -1;
  let bestDistSq = Infinity;
  const isBrowser = typeof window !== 'undefined';
  for (let i = 0; i < queue.length; i++) {
    const job = queue[i];
    if (job.cancelled) continue;
    const dx = job.priorityX - focusX;
    const dz = job.priorityZ - focusZ;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIdx = i;
    }
  }
  if (bestIdx < 0) return undefined;
  // In live browser gameplay, avoid spawning workers for animals > 260m away until player approaches
  if (isBrowser && bestDistSq > BROWSER_DEFER_DIST_SQ) {
    return undefined;
  }
  const [picked] = queue.splice(bestIdx, 1);
  return picked?.cancelled ? popNextJob() : picked;
}

function schedulePump(): void {
  if (disposed) return;
  if (!bootReady && typeof window !== 'undefined') {
    if (pumpTimer === null) {
      pumpTimer = setTimeout(() => {
        pumpTimer = null;
        bootReady = true;
        pumpQueue();
      }, 900);
    }
    return;
  }
  pumpQueue();
}

function pumpQueue(): void {
  if (disposed) return;
  while (activeBuilds < MAX_CONCURRENT_BUILDS) {
    const job = popNextJob();
    if (!job) break;
    activeBuilds++;

    const buildOpts: CreateAnimalOptions = {
      ...job.opts,
      worker: job.opts.worker ?? workersEnabled,
    };

    createAnimal(job.species, buildOpts)
      .then((animal) => {
        if (job.cancelled || disposed) {
          try {
            animal.dispose();
          } catch {
            /* ignore disposal errors for cancelled builds */
          }
          job.resolve(null);
        } else {
          job.resolve(animal);
        }
      })
      .catch(async () => {
        // Retry once without Web Worker if worker execution failed in a restricted environment
        if (job.cancelled || disposed) {
          job.resolve(null);
          return;
        }
        if (buildOpts.worker) {
          try {
            const fallback = await createAnimal(job.species, { ...buildOpts, worker: false });
            if (job.cancelled || disposed) {
              fallback.dispose();
              job.resolve(null);
            } else {
              job.resolve(fallback);
            }
            return;
          } catch {
            /* ignore secondary failure and resolve null */
          }
        }
        job.resolve(null);
      })
      .finally(() => {
        activeBuilds = Math.max(0, activeBuilds - 1);
        pumpQueue();
      });
  }
}

export interface QueuedAnimalHandle {
  promise: Promise<ProcAnimal | null>;
  cancel: () => void;
}

export function enqueueProceduralAnimal(
  species: UrbanAnimalSpecies,
  opts: CreateAnimalOptions,
  worldX = 0,
  worldZ = 0
): QueuedAnimalHandle {
  ensureProceduralAnimalSetup();
  disposed = false;

  let cancelFn = () => {};
  const promise = new Promise<ProcAnimal | null>((resolve) => {
    const job: BuildJob = {
      species,
      opts,
      priorityX: worldX,
      priorityZ: worldZ,
      cancelled: false,
      resolve,
    };
    cancelFn = () => {
      if (!job.cancelled) {
        job.cancelled = true;
        resolve(null);
      }
    };
    queue.push(job);
    schedulePump();
  });

  return { promise, cancel: cancelFn };
}

export function disposeProceduralAnimalPool(): void {
  disposed = true;
  if (pumpTimer !== null) {
    clearTimeout(pumpTimer);
    pumpTimer = null;
  }
  bootReady = typeof window === 'undefined';
  while (queue.length > 0) {
    const job = queue.pop()!;
    job.cancelled = true;
    job.resolve(null);
  }
  try {
    setWorkerFactory(null);
  } catch {
    /* ignore */
  }
  try {
    clearBuildCache();
  } catch {
    /* ignore */
  }
  initialized = false;
  workersEnabled = false;
}
