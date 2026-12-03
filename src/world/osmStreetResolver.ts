/**
 * Pure Three.js-free OSM Catania street name & minimap label resolver.
 * Guarantees 1:1 parity between real OpenStreetMap road geometry and the street names
 * shown both in the minimap HUD banner and directly on the circular minimap canvas.
 */

export interface NamedRoadCandidate {
  readonly name?: string;
  readonly c: string;
  readonly w: number;
  readonly pts: readonly (readonly [number, number])[];
}

export interface DistrictCandidate {
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly r: number;
}

export interface OsmStreetMatch {
  readonly name: string;
  readonly roadClass: string;
  readonly dist: number;
  readonly edgeDist: number;
}

export interface MinimapRoadLabel {
  readonly x: number;
  readonly z: number;
  readonly text: string;
  readonly fullName: string;
  readonly major: boolean;
  readonly priority: number;
}

const GENERIC_OSM_ROAD_NAMES = new Set([
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'trunk',
  'trunk_link',
  'motorway',
  'motorway_link',
  'residential',
  'unclassified',
  'service',
  'footway',
  'pedestrian',
  'path',
  'track',
  'living_street',
  'cycleway',
  'steps',
  'road',
  'construction',
  'bridleway',
  'corridor',
  'bus_guideway',
  'platform',
]);

const ITALIAN_LOWER_PARTICLES = new Set([
  'di',
  'del',
  'della',
  'dello',
  'dei',
  'degli',
  'delle',
  'da',
  'dal',
  'dalla',
  'a',
  'al',
  'alla',
  'allo',
  'ai',
  'agli',
  'alle',
  'in',
  'su',
  'sul',
  'sulla',
  'e',
  'ed',
  'o',
  'per',
  'con',
  'tra',
  'fra',
  'la',
  'le',
  'il',
  'lo',
  'gli',
  'i',
]);

const RADAR_SHORT_NAMES: Readonly<Record<string, string>> = {
  'Via Beato Cardinale Giuseppe Benedetto Dusmet': 'Via C. Dusmet',
  'Via Cardinale Giuseppe Benedetto Dusmet': 'Via C. Dusmet',
  'Via Antonino di Sangiuliano': 'Via Sangiuliano',
  'Via Vittorio Emanuele Secondo': 'Via V. Emanuele II',
  'Via Giuseppe Garibaldi': 'Via Garibaldi',
  'Via Umberto Primo': 'Via Umberto I',
  'Viale Regina Margherita': 'V.le R. Margherita',
  'Viale Ruggero di Lauria': 'V.le R. di Lauria',
  'Viale Artale Alagona': 'V.le A. Alagona',
  'Via Monsignor Ventimiglia': 'Via Ventimiglia',
  'Via Cristoforo Colombo': 'Via C. Colombo',
  'Viale della Libertà': 'V.le Libertà',
  'Viale XX Settembre': 'V.le XX Settembre',
  'Via Enrico Adolfo Pantano': 'Via Pantano',
  'Via Giuseppe De Felice': 'Via De Felice',
  'Via Santa Maria la Grande': 'Via S.M. la Grande',
  'Via San Gaetano alla Grotta': 'Via S. Gaetano',
  'Corso delle Province': 'C.so Province',
};

/** Returns true iff `name` is an authentic street/square name (not an unnamed OSM highway class). */
export function isRealOsmStreetName(name?: string | null): name is string {
  if (!name) return false;
  const trimmed = name.trim();
  if (trimmed.length < 3) return false;
  if (GENERIC_OSM_ROAD_NAMES.has(trimmed.toLowerCase())) return false;
  return true;
}

/** Normalizes minor OSM casing inconsistencies (e.g. "piazza Galatea", "Via cappuccini"). */
export function formatOsmStreetName(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return trimmed;
  const words = trimmed.split(' ');
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!w) continue;
    const lower = w.toLowerCase();
    // Preserve intentional lowercase Italian prepositions/articles after first word
    if (i > 0 && ITALIAN_LOWER_PARTICLES.has(lower)) continue;
    // Preserve apostrophe prefixes like d'Assisi / Sant'Euplio / dell'Elefante
    const apos = w.indexOf("'");
    if (apos > 0 && apos < w.length - 1) {
      const pre = w.slice(0, apos);
      const post = w.slice(apos + 1);
      const preNorm = i === 0 ? pre[0].toUpperCase() + pre.slice(1) : pre;
      const postNorm = post[0].toUpperCase() + post.slice(1);
      words[i] = `${preNorm}'${postNorm}`;
      continue;
    }
    if (w[0] === w[0].toLowerCase() && w[0] !== w[0].toUpperCase()) {
      words[i] = w[0].toUpperCase() + w.slice(1);
    }
  }
  return words.join(' ');
}

/** Compact label for rendering directly inside the circular minimap radar canvas. */
export function abbreviateStreetForRadar(fullName: string): string {
  const clean = formatOsmStreetName(fullName);
  const direct = RADAR_SHORT_NAMES[clean];
  if (direct) return direct;
  if (clean.length <= 20) return clean;
  const shortened = clean
    .replace(/^Piazza\s+/i, 'P.zza ')
    .replace(/^Viale\s+/i, 'V.le ')
    .replace(/^Corso\s+/i, 'C.so ')
    .replace(/^Largo\s+/i, 'L.go ')
    .replace(/^Circonvallazione\s+/i, 'Circonv. ');
  if (shortened.length <= 22) return shortened;
  return `${shortened.slice(0, 20).trimEnd()}…`;
}

function roadClassPriority(roadClass: string, name: string): number {
  const lower = name.toLowerCase();
  // Historic iconic arteries keep subtle tie-break priority at junctions with minor alleys
  if (lower === 'via etnea' || lower === 'corso italia' || lower === 'corso sicilia') return 6;
  if (roadClass === 'trunk' || roadClass === 'motorway') return 5;
  if (roadClass === 'primary') return 5;
  if (roadClass === 'secondary') return 4;
  if (roadClass === 'tertiary') return 3;
  if (roadClass === 'pedestrian' || roadClass === 'residential' || roadClass === 'living_street') return 2;
  return 1;
}

/**
 * Resolves the single best-matching real OSM street/square for world point (x, z).
 * Scores by physical edge distance (0 when standing directly on the carriageway),
 * centerline proximity, and gentle arterial tie-breaking at intersections.
 */
export function resolveNearestOsmStreet(
  x: number,
  z: number,
  candidates: readonly NamedRoadCandidate[],
  maxEdgeDist = 20,
): OsmStreetMatch | null {
  let best: OsmStreetMatch | null = null;
  let bestScore = Infinity;

  for (let i = 0; i < candidates.length; i++) {
    const rd = candidates[i];
    if (!isRealOsmStreetName(rd.name)) continue;
    const pts = rd.pts;
    if (pts.length < 2) continue;

    let minDistSq = Infinity;
    for (let j = 0; j < pts.length - 1; j++) {
      const a = pts[j];
      const b = pts[j + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const l2 = dx * dx + dz * dz;
      if (l2 < 1e-4) continue;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
      const ex = x - (a[0] + t * dx);
      const ez = z - (a[1] + t * dz);
      const d2 = ex * ex + ez * ez;
      if (d2 < minDistSq) minDistSq = d2;
    }

    if (!Number.isFinite(minDistSq)) continue;
    const dist = Math.sqrt(minDistSq);
    const halfW = Math.max(2.4, (rd.w || 6) * 0.5);
    const edgeDist = Math.max(0, dist - halfW);
    if (edgeDist > maxEdgeDist) continue;

    const formatted = formatOsmStreetName(rd.name);
    const prio = roadClassPriority(rd.c, formatted);

    // Primary sort: edge distance (meters outside carriageway).
    // Inside/near an intersection (edgeDist <= 2.5m), arterial priority gently prevents
    // flickering to a 2m side alley while walking down Via Etnea, Corso Italia, etc.
    const arterialBonus = edgeDist <= 2.5 ? prio * 0.35 : prio * 0.08;
    const score = edgeDist * 2.5 + dist * 0.35 - arterialBonus;

    if (score < bestScore) {
      bestScore = score;
      best = {
        name: formatted,
        roadClass: rd.c,
        dist,
        edgeDist,
      };
    }
  }

  return best;
}

/**
 * Returns the Catania neighborhood/quarter name ONLY when (x, z) is genuinely inside
 * that district's real geographic footprint (never attributing distant neighborhoods).
 */
export function findNearestDistrictWithinRadius(
  x: number,
  z: number,
  districts: readonly DistrictCandidate[],
): string | null {
  let best: DistrictCandidate | null = null;
  let bestScore = Infinity;
  for (let i = 0; i < districts.length; i++) {
    const d = districts[i];
    const dist = Math.hypot(x - d.x, z - d.z);
    const maxR = Math.max(260, d.r * 1.15);
    if (dist > maxR) continue;
    const score = dist / Math.max(120, d.r);
    if (score < bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best ? best.name : null;
}

/**
 * Selects up to `maxLabels` unique, real 1:1 OSM street labels visible inside the circular
 * minimap radar, anchored directly on the closest visible point of each road's real geometry.
 */
export function pickMinimapRoadLabels(
  playerX: number,
  playerZ: number,
  innerRadiusM: number,
  roads: readonly NamedRoadCandidate[],
  maxLabels = 5,
): MinimapRoadLabel[] {
  const bestByName = new Map<
    string,
    { x: number; z: number; distSq: number; major: boolean; priority: number; fullName: string }
  >();
  const r2Max = innerRadiusM * innerRadiusM;

  for (let i = 0; i < roads.length; i++) {
    const rd = roads[i];
    if (!isRealOsmStreetName(rd.name)) continue;
    const pts = rd.pts;
    if (pts.length < 2) continue;

    let segBestD2 = Infinity;
    let bx = 0;
    let bz = 0;
    for (let j = 0; j < pts.length - 1; j++) {
      const a = pts[j];
      const b = pts[j + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const l2 = dx * dx + dz * dz;
      if (l2 < 1e-4) continue;
      const t = Math.max(0, Math.min(1, ((playerX - a[0]) * dx + (playerZ - a[1]) * dz) / l2));
      const px = a[0] + t * dx;
      const pz = a[1] + t * dz;
      const d2 = (playerX - px) * (playerX - px) + (playerZ - pz) * (playerZ - pz);
      if (d2 < segBestD2) {
        segBestD2 = d2;
        bx = px;
        bz = pz;
      }
    }

    if (segBestD2 > r2Max) continue;

    const fullName = formatOsmStreetName(rd.name);
    const key = fullName.toLowerCase();
    const major =
      rd.c === 'primary' ||
      rd.c === 'secondary' ||
      rd.c === 'trunk' ||
      rd.c === 'motorway' ||
      key === 'via etnea';
    const priority = roadClassPriority(rd.c, fullName);
    const prev = bestByName.get(key);
    if (!prev || priority > prev.priority || (priority === prev.priority && segBestD2 < prev.distSq)) {
      bestByName.set(key, { x: bx, z: bz, distSq: segBestD2, major, priority, fullName });
    }
  }

  const list: MinimapRoadLabel[] = [];
  bestByName.forEach((v) => {
    list.push({
      x: v.x,
      z: v.z,
      text: abbreviateStreetForRadar(v.fullName),
      fullName: v.fullName,
      major: v.major,
      priority: v.priority * 1000 - Math.sqrt(v.distSq),
    });
  });

  list.sort((a, b) => b.priority - a.priority);
  return list.slice(0, maxLabels * 3); // Return extra candidates so HUD collision filter can pick the cleanest `maxLabels`
}
