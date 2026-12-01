import { WORLD_SCALE } from './geoProjection';

/**
 * Pure Three.js-free spatial diff & street coverage engine for Catania.
 * Compares real-world projected OpenStreetMap / curated street polylines
 * against the existing in-game road network (Hero grid, Sector polylines,
 * Corso Italia, Lungomare, and streamed OSM chunks) to detect missing streets
 * without name-spelling false positives or duplicate roadways.
 */

export type StreetCoverageStatus = 'hero' | 'sector' | 'osm_streamed' | 'missing';

export type ScanDistrictId = 'centro_storico' | 'est_picanello' | 'nord' | 'ovest_sud';

export type StreetCategory = 'arteria' | 'urbana' | 'vicolo' | 'piazza';

export type MonumentCoverageStatus = 'dettagliato' | 'in_coda';

export interface RawScannedStreet {
  id: string;
  name: string;
  category: StreetCategory;
  highway?: string;
  points: readonly (readonly [number, number])[];
  districtHint?: ScanDistrictId;
  /** Optional real-world OSM way count or note for inspector UI. */
  note?: string;
}

export interface ExistingNetworkSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfW: number;
  source: Exclude<StreetCoverageStatus, 'missing'>;
  name: string;
}

export interface StreetScanEntry {
  id: string;
  name: string;
  normalizedName: string;
  category: StreetCategory;
  district: ScanDistrictId;
  status: StreetCoverageStatus;
  lengthMeters: number;
  matchedRatio: number;
  priorityScore: number;
  inspectPoint: [number, number];
  points: [number, number][];
  note?: string;
}

export interface MonumentCoverageEntry {
  id: string;
  name: string;
  shortName: string;
  district: ScanDistrictId;
  status: MonumentCoverageStatus;
  x: number;
  z: number;
  teleportPos: [number, number];
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  lat: number;
  lon: number;
  summary: string;
}

export interface DistrictCoverageSummary {
  id: ScanDistrictId;
  label: string;
  totalStreets: number;
  heroCount: number;
  sectorCount: number;
  osmCount: number;
  missingCount: number;
  totalMeters: number;
  coveredMeters: number;
  coveragePercent: number;
}

export interface CoverageManifest {
  version: number;
  generatedAt: string;
  source: string;
  priorityDistricts: ScanDistrictId[];
  summary: {
    totalStreets: number;
    coveredStreets: number;
    missingStreets: number;
    coveragePercent: number;
    detailedMonuments: number;
    totalMonuments: number;
  };
  districts: DistrictCoverageSummary[];
  streets: StreetScanEntry[];
  monuments: MonumentCoverageEntry[];
}

export const DISTRICT_LABELS: Record<ScanDistrictId, string> = {
  centro_storico: 'Centro Storico',
  est_picanello: 'Est · Picanello & Stazione',
  nord: 'Nord · Cibali & Borgo',
  ovest_sud: 'Ovest & Porto Sud',
};

const STOP_WORDS = new Set([
  'via',
  'viale',
  'corso',
  'piazza',
  'largo',
  'vicolo',
  'salita',
  'discesa',
  'cortile',
  'strada',
  'di',
  'del',
  'della',
  'delle',
  'degli',
  'dei',
  'da',
  'd',
  'a',
  'al',
  'alla',
  'e',
  'ed',
  'il',
  'la',
  'le',
  'san',
  'santa',
  'santo',
  'sant',
]);

/**
 * Normalizes Italian Catania street names so OSM variants like
 * "Via Giuseppe Garibaldi" vs "Via Garibaldi" or "P.zza Palestro" match reliably.
 */
export function normalizeStreetName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\bp\.?\s*zza\b/g, 'piazza')
    .replace(/\bc\.?\s*so\b/g, 'corso')
    .replace(/\bv\.?\s*le\b/g, 'viale')
    .replace(/\bs\.?\s*m\.?\b/g, 'santa maria')
    .replace(/\bs\.\s*/g, 'san ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractNameTokens(name: string): string[] {
  const norm = normalizeStreetName(name);
  if (!norm) return [];
  return norm.split(' ').filter((tok) => tok.length >= 3 && !STOP_WORDS.has(tok));
}

export function namesShareKeyToken(a: string, b: string): boolean {
  const ta = extractNameTokens(a);
  const tb = extractNameTokens(b);
  if (ta.length === 0 || tb.length === 0) return false;
  const setB = new Set(tb);
  for (const tok of ta) {
    if (setB.has(tok)) return true;
  }
  return false;
}

/**
 * Classifies a world coordinate (x, z) into one of Catania's 4 scanning districts.
 */
export function classifyDistrict(x: number, z: number): ScanDistrictId {
  if (x >= -480 && x <= 290 && z >= -470 && z <= 185) {
    return 'centro_storico';
  }
  if (x > 290 && x <= 1080 && z >= -1540 && z <= 140) {
    return 'est_picanello';
  }
  if (z < -470 && x <= 290 && x >= -820) {
    return 'nord';
  }
  return 'ovest_sud';
}

export function computePolylineLengthUnits(pts: readonly (readonly [number, number])[]): number {
  let len = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    len += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  }
  return len;
}

export function computePolylineLengthMeters(
  pts: readonly (readonly [number, number])[],
  worldScale = WORLD_SCALE,
): number {
  return Math.round(computePolylineLengthUnits(pts) / Math.max(0.05, worldScale));
}

export function midpointOfPolyline(pts: readonly (readonly [number, number])[]): [number, number] {
  if (pts.length === 0) return [0, 0];
  if (pts.length === 1) return [round1(pts[0][0]), round1(pts[0][1])];
  const total = computePolylineLengthUnits(pts);
  if (total < 1e-4) return [round1(pts[0][0]), round1(pts[0][1])];
  const target = total * 0.5;
  let accum = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const segLen = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    if (accum + segLen >= target) {
      const t = segLen > 1e-6 ? (target - accum) / segLen : 0;
      return [
        round1(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t),
        round1(pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t),
      ];
    }
    accum += segLen;
  }
  const last = pts[pts.length - 1];
  return [round1(last[0]), round1(last[1])];
}

export function samplePolylinePoints(
  pts: readonly (readonly [number, number])[],
  stepUnits = 10,
): [number, number][] {
  if (pts.length === 0) return [];
  if (pts.length === 1) return [[pts[0][0], pts[0][1]]];
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const segLen = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(segLen / Math.max(2, stepUnits)));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push([ax + (bx - ax) * t, az + (bz - az) * t]);
    }
  }
  const last = pts[pts.length - 1];
  out.push([last[0], last[1]]);
  return out;
}

function pointToSegmentDistance(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-8) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

export interface PolylineMatchResult {
  matchedRatio: number;
  status: StreetCoverageStatus;
  matchedSource: Exclude<StreetCoverageStatus, 'missing'> | null;
}

const SOURCE_RANK: Record<Exclude<StreetCoverageStatus, 'missing'>, number> = {
  hero: 3,
  sector: 2,
  osm_streamed: 1,
};

/**
 * Evaluates what fraction of a real-world street polyline is already covered by
 * the in-game road network using spatial buffer matching + normalized name assistance.
 */
export function matchPolylineAgainstNetwork(
  pts: readonly (readonly [number, number])[],
  streetName: string,
  existingSegments: readonly ExistingNetworkSegment[],
  bufferUnits = 9.0,
  coverageThreshold = 0.62,
): PolylineMatchResult {
  const samples = samplePolylinePoints(pts, 9.0);
  if (samples.length === 0 || existingSegments.length === 0) {
    return { matchedRatio: 0, status: 'missing', matchedSource: null };
  }

  let matchedCount = 0;
  const sourceHits: Record<Exclude<StreetCoverageStatus, 'missing'>, number> = {
    hero: 0,
    sector: 0,
    osm_streamed: 0,
  };

  for (let i = 0; i < samples.length; i++) {
    const [sx, sz] = samples[i];
    let bestHit: Exclude<StreetCoverageStatus, 'missing'> | null = null;

    for (let j = 0; j < existingSegments.length; j++) {
      const seg = existingSegments[j];
      const maxReach = seg.halfW + bufferUnits * 1.5;
      // Cheap bounding-box reject
      const minX = Math.min(seg.ax, seg.bx) - maxReach;
      const maxX = Math.max(seg.ax, seg.bx) + maxReach;
      if (sx < minX || sx > maxX) continue;
      const minZ = Math.min(seg.az, seg.bz) - maxReach;
      const maxZ = Math.max(seg.az, seg.bz) + maxReach;
      if (sz < minZ || sz > maxZ) continue;

      const d = pointToSegmentDistance(sx, sz, seg.ax, seg.az, seg.bx, seg.bz);
      const spatialHit = d <= seg.halfW + bufferUnits;
      const nameAssistedHit =
        !spatialHit && d <= seg.halfW + bufferUnits * 1.45 && namesShareKeyToken(streetName, seg.name);

      if (spatialHit || nameAssistedHit) {
        if (!bestHit || SOURCE_RANK[seg.source] > SOURCE_RANK[bestHit]) {
          bestHit = seg.source;
          if (bestHit === 'hero') break;
        }
      }
    }

    if (bestHit) {
      matchedCount++;
      sourceHits[bestHit]++;
    }
  }

  const matchedRatio = matchedCount / samples.length;
  if (matchedRatio < coverageThreshold) {
    return {
      matchedRatio: Math.round(matchedRatio * 100) / 100,
      status: 'missing',
      matchedSource: null,
    };
  }

  // Choose highest-rank source that accounts for at least 35% of matched points, else dominant source
  let dominant: Exclude<StreetCoverageStatus, 'missing'> = 'osm_streamed';
  if (sourceHits.hero >= matchedCount * 0.35) {
    dominant = 'hero';
  } else if (sourceHits.sector >= matchedCount * 0.35) {
    dominant = 'sector';
  } else if (sourceHits.hero >= sourceHits.sector && sourceHits.hero >= sourceHits.osm_streamed) {
    dominant = 'hero';
  } else if (sourceHits.sector >= sourceHits.osm_streamed) {
    dominant = 'sector';
  }

  return {
    matchedRatio: Math.round(matchedRatio * 100) / 100,
    status: dominant,
    matchedSource: dominant,
  };
}

/**
 * Helper to convert a polyline array into ExistingNetworkSegment[] for spatial matching.
 */
export function segmentsFromPolyline(
  pts: readonly (readonly [number, number])[],
  width: number,
  source: Exclude<StreetCoverageStatus, 'missing'>,
  name: string,
): ExistingNetworkSegment[] {
  const out: ExistingNetworkSegment[] = [];
  const halfW = Math.max(2.0, width * 0.5);
  for (let i = 0; i < pts.length - 1; i++) {
    out.push({
      ax: pts[i][0],
      az: pts[i][1],
      bx: pts[i + 1][0],
      bz: pts[i + 1][1],
      halfW,
      source,
      name,
    });
  }
  return out;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

const CATEGORY_WEIGHT: Record<StreetCategory, number> = {
  piazza: 28,
  arteria: 24,
  urbana: 16,
  vicolo: 10,
};

/**
 * Builds the full CoverageManifest from raw scanned streets, existing in-game road segments,
 * and monument entries. Deduplicates overlapping segments with the same normalized name in the
 * same district and sorts missing/priority streets cleanly for Mappa e Regia.
 */
export function buildCoverageManifest(
  rawStreets: readonly RawScannedStreet[],
  existingSegments: readonly ExistingNetworkSegment[],
  monuments: readonly MonumentCoverageEntry[],
  options: {
    source?: string;
    bufferUnits?: number;
    priorityDistricts?: ScanDistrictId[];
    generatedAt?: string;
  } = {},
): CoverageManifest {
  const bufferUnits = options.bufferUnits ?? 9.5;
  const priorityDistricts = options.priorityDistricts ?? ['centro_storico', 'est_picanello'];
  const prioritySet = new Set<ScanDistrictId>(priorityDistricts);

  const dedupMap = new Map<string, StreetScanEntry>();

  for (const raw of rawStreets) {
    if (!raw.points || raw.points.length < 2) continue;
    const normalizedName = normalizeStreetName(raw.name);
    const mid = midpointOfPolyline(raw.points);
    const district = raw.districtHint ?? classifyDistrict(mid[0], mid[1]);
    const lengthMeters = Math.max(15, computePolylineLengthMeters(raw.points));
    const match = matchPolylineAgainstNetwork(raw.points, raw.name, existingSegments, bufferUnits);

    const isPriority = prioritySet.has(district);
    const missingBonus = match.status === 'missing' ? 40 : 0;
    const priorityScore = Math.round(
      CATEGORY_WEIGHT[raw.category] +
        Math.min(35, lengthMeters / 18) +
        (isPriority ? 20 : 0) +
        missingBonus,
    );

    const entry: StreetScanEntry = {
      id: raw.id,
      name: raw.name,
      normalizedName,
      category: raw.category,
      district,
      status: match.status,
      lengthMeters,
      matchedRatio: match.matchedRatio,
      priorityScore,
      inspectPoint: mid,
      points: raw.points.map(([x, z]) => [round1(x), round1(z)]),
      note: raw.note,
    };

    const dedupKey = `${district}:${normalizedName || raw.id}`;
    const existing = dedupMap.get(dedupKey);
    if (!existing) {
      dedupMap.set(dedupKey, entry);
    } else if (entry.lengthMeters > existing.lengthMeters) {
      // Keep the longer representative geometry, preserving covered status if either is covered
      const bestStatus =
        existing.status !== 'missing' && entry.status === 'missing' ? existing.status : entry.status;
      dedupMap.set(dedupKey, {
        ...entry,
        status: bestStatus,
        matchedRatio: Math.max(existing.matchedRatio, entry.matchedRatio),
      });
    }
  }

  const streets = Array.from(dedupMap.values()).sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
    return a.name.localeCompare(b.name, 'it');
  });

  const districtOrder: ScanDistrictId[] = ['centro_storico', 'est_picanello', 'nord', 'ovest_sud'];
  const districts: DistrictCoverageSummary[] = districtOrder.map((id) => {
    const subset = streets.filter((s) => s.district === id);
    let heroCount = 0;
    let sectorCount = 0;
    let osmCount = 0;
    let missingCount = 0;
    let totalMeters = 0;
    let coveredMeters = 0;

    for (const s of subset) {
      totalMeters += s.lengthMeters;
      if (s.status === 'hero') {
        heroCount++;
        coveredMeters += s.lengthMeters;
      } else if (s.status === 'sector') {
        sectorCount++;
        coveredMeters += s.lengthMeters;
      } else if (s.status === 'osm_streamed') {
        osmCount++;
        coveredMeters += s.lengthMeters;
      } else {
        missingCount++;
      }
    }

    const coveredCount = heroCount + sectorCount + osmCount;
    const coveragePercent =
      subset.length > 0 ? Math.round((coveredCount / subset.length) * 1000) / 10 : 100;

    return {
      id,
      label: DISTRICT_LABELS[id],
      totalStreets: subset.length,
      heroCount,
      sectorCount,
      osmCount,
      missingCount,
      totalMeters,
      coveredMeters,
      coveragePercent,
    };
  });

  const totalStreets = streets.length;
  const missingStreets = streets.filter((s) => s.status === 'missing').length;
  const coveredStreets = totalStreets - missingStreets;
  const coveragePercent =
    totalStreets > 0 ? Math.round((coveredStreets / totalStreets) * 1000) / 10 : 100;

  return {
    version: 1,
    generatedAt: options.generatedAt ?? new Date().toISOString(),
    source: options.source ?? 'Hybrid OSM Overpass + Calibrated Catania Stradario',
    priorityDistricts,
    summary: {
      totalStreets,
      coveredStreets,
      missingStreets,
      coveragePercent,
      detailedMonuments: monuments.filter((m) => m.status === 'dettagliato').length,
      totalMonuments: monuments.length,
    },
    districts,
    streets,
    monuments: [...monuments],
  };
}
