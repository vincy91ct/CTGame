/**
 * Dedicated Web Worker for off-main-thread Catania OSM chunk fetching, JSON parsing,
 * and LOD1 extruded buffer generation (zero-copy Transferable Float32Arrays).
 *
 * Keeps fast driving across chunk boundaries free of main-thread JSON/extrusion stalls.
 */

export interface WorkerChunkRequest {
  id: number;
  url: string;
}

export interface WorkerLod1Buffers {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
}

export interface WorkerChunkResponse {
  id: number;
  ok: boolean;
  data?: unknown;
  lod1?: WorkerLod1Buffers | null;
  error?: string;
}

interface BuildingRec {
  fp: [number, number][];
  h: number;
  s: number;
  p: number;
}

interface ChunkPayload {
  b?: BuildingRec[];
}

const STYLE_RGB: readonly [number, number, number][] = [
  [0xd8 / 255, 0xc3 / 255, 0x9e / 255],
  [0xd9 / 255, 0xb8 / 255, 0xa9 / 255],
  [0xe6 / 255, 0xd5 / 255, 0xb8 / 255],
  [0x8e / 255, 0x93 / 255, 0x9a / 255],
];
const ROOF_RGB: readonly [number, number, number] = [0x98 / 255, 0x8b / 255, 0x7e / 255];

function normalizeWinding(fp: [number, number][]): [number, number][] {
  let area2 = 0;
  for (let i = 0; i < fp.length; i++) {
    const a = fp[i];
    const b = fp[(i + 1) % fp.length];
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  return area2 < 0 ? fp.slice().reverse() : fp;
}

function buildWorkerLod1Buffers(data: ChunkPayload): WorkerLod1Buffers | null {
  const buildings = data.b;
  if (!Array.isArray(buildings) || buildings.length === 0) return null;

  const pos: number[] = [];
  const norm: number[] = [];
  const col: number[] = [];

  for (let bi = 0; bi < buildings.length; bi++) {
    const b = buildings[bi];
    if (!b.fp || b.fp.length < 3) continue;
    const fp = normalizeWinding(b.fp);
    const n = fp.length;
    const y0 = 0;
    const y1 = b.h;
    const baseRgb = STYLE_RGB[Math.min(3, Math.max(0, b.s | 0))];
    const shade = 0.88 + ((b.p & 7) / 7) * 0.22;
    const r = Math.min(1, baseRgb[0] * shade);
    const g = Math.min(1, baseRgb[1] * shade);
    const bl = Math.min(1, baseRgb[2] * shade);

    // Walls
    for (let i = 0; i < n; i++) {
      const p0 = fp[i];
      const p1 = fp[(i + 1) % n];
      const dx = p1[0] - p0[0];
      const dz = p1[1] - p0[1];
      const len = Math.hypot(dx, dz);
      if (len < 1e-4) continue;
      const nx = dz / len;
      const nz = -dx / len;

      // Tri 1
      pos.push(p0[0], y0, p0[1], p0[0], y1, p0[1], p1[0], y1, p1[1]);
      norm.push(nx, 0, nz, nx, 0, nz, nx, 0, nz);
      col.push(r, g, bl, r, g, bl, r, g, bl);

      // Tri 2
      pos.push(p0[0], y0, p0[1], p1[0], y1, p1[1], p1[0], y0, p1[1]);
      norm.push(nx, 0, nz, nx, 0, nz, nx, 0, nz);
      col.push(r, g, bl, r, g, bl, r, g, bl);
    }

    // Simple fan roof (fast horizon LOD1)
    const p0 = fp[0];
    for (let i = 1; i < n - 1; i++) {
      const pa = fp[i];
      const pb = fp[i + 1];
      pos.push(p0[0], y1, p0[1], pb[0], y1, pb[1], pa[0], y1, pa[1]);
      norm.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      col.push(ROOF_RGB[0], ROOF_RGB[1], ROOF_RGB[2], ROOF_RGB[0], ROOF_RGB[1], ROOF_RGB[2], ROOF_RGB[0], ROOF_RGB[1], ROOF_RGB[2]);
    }
  }

  if (pos.length === 0) return null;
  return {
    positions: new Float32Array(pos),
    normals: new Float32Array(norm),
    colors: new Float32Array(col),
  };
}

// Worker message listener (runs only in Web Worker global scope)
const workerSelf = globalThis as unknown as {
  onmessage: ((ev: MessageEvent<WorkerChunkRequest>) => void) | null;
  postMessage: (msg: WorkerChunkResponse, transfer?: Transferable[]) => void;
};

workerSelf.onmessage = async (ev: MessageEvent<WorkerChunkRequest>) => {
  const { id, url } = ev.data;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      workerSelf.postMessage({ id, ok: false, error: `HTTP ${res.status}` });
      return;
    }
    const data = (await res.json()) as ChunkPayload;
    const lod1 = buildWorkerLod1Buffers(data);
    const transfers: Transferable[] = lod1
      ? [lod1.positions.buffer, lod1.normals.buffer, lod1.colors.buffer]
      : [];
    workerSelf.postMessage({ id, ok: true, data, lod1 }, transfers);
  } catch (err) {
    workerSelf.postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
