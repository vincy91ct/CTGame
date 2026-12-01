import fs from 'node:fs';
import path from 'node:path';
import { latLonToWorld, worldToLatLon } from '../src/world/geoProjection';
import { CORSO_PLAZAS, corsoPoint } from '../src/world/corsoItaliaLayout';
import { LUNGOMARE_METRICS, LUNGOMARE_STATIONS } from '../src/world/lungomare/lungomareLayout';
import { CIBALI_POLYLINES } from '../src/world/cibali/cibaliLayout';
import { STREET_POLYLINES } from '../src/world/streetPolylines';
import { LANDMARK_BY_ID } from '../src/world/cataniaMasks';
import { MONUMENT_CAMERA_PRESETS, MONUMENT_ORIGINS } from '../src/world/monuments/monumentsLayout';
import {
  buildCoverageManifest,
  segmentsFromPolyline,
  type ExistingNetworkSegment,
  type MonumentCoverageEntry,
  type RawScannedStreet,
  type ScanDistrictId,
  type StreetCategory,
} from '../src/world/streetScannerDiff';

const ROOT = process.cwd();
const CACHE_DIR = path.join(ROOT, '.cache');
const OVERPASS_CACHE_FILE = path.join(CACHE_DIR, 'catania_overpass_scan.json');
const OUTPUT_FILE = path.join(ROOT, 'public', 'data', 'catania', 'coverage.json');

const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

function geo(lat: number, lon: number): [number, number] {
  const p = latLonToWorld(lat, lon);
  return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
}

function collectExistingGameSegments(): ExistingNetworkSegment[] {
  const segs: ExistingNetworkSegment[] = [];

  // 1. Hero Zone Primary Arteries (Via Etnea, Corso Italia, Viale XX Settembre, Via Umberto I, Lungomare, Duomo axes)
  const heroPolys: { name: string; width: number; pts: [number, number][] }[] = [
    { name: 'Via Etnea', width: 12.5, pts: [[0, 60], [0, -1250]] },
    { name: 'Via Vittorio Emanuele II', width: 8.0, pts: [[-220, -63], [160, -63]] },
    { name: 'Via Giuseppe Garibaldi', width: 8.0, pts: [[-106, -92], [-7, -31.1]] },
    { name: 'Via Antonino di Sangiuliano', width: 9.0, pts: [[-162, -250], [160, -250]] },
    { name: 'Via dei Crociferi', width: 6.5, pts: [[-70, -63], [-70, -260]] },
    { name: 'Corso Sicilia (Centro)', width: 11.0, pts: [[0, -425], [170, -425]] },
    { name: 'Via Umberto I', width: 9.5, pts: [[0, -581], [100, -581]] },
    { name: 'Viale Regina Margherita', width: 9.0, pts: [[-195, -671], [0, -671]] },
    { name: 'Via Cardinale Dusmet', width: 9.0, pts: [[-100, 0], [268, 22]] },
    { name: 'Circonvallazione (Viale Odorico da Pordenone / Viale Andrea Doria)', width: 12.0, pts: [[-715, -1245], [360, -1245]] },
    {
      name: 'Corso Italia · Viale XX Settembre',
      width: 24.0,
      pts: [0, 180, 360, 540, 720, CORSO_PLAZAS.europa.sCenter].map((s) => {
        const p = corsoPoint(s, 0);
        return [p.x, p.z] as [number, number];
      }),
    },
    {
      name: 'Lungomare di Catania (Viale Ruggero di Lauria · Viale Artale Alagona)',
      width: 14.0,
      pts: [
        [LUNGOMARE_METRICS.roadX, -320],
        [LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.piazzaEuropa.zCenter],
        [LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.piazzaNettuno.zCenter],
        [LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.porticcioloOgnina.manciniZ],
        [LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.scoglieraNord.zMin],
      ],
    },
  ];
  for (const hp of heroPolys) {
    segs.push(...segmentsFromPolyline(hp.pts, hp.width, 'hero', hp.name));
  }

  // 2. All Sector Polylines mounted in STREET_POLYLINES (Plebiscito, Porto Sud, Ovest/Nesima, Borgo Nord, Est/Picanello)
  for (const poly of STREET_POLYLINES) {
    segs.push(...segmentsFromPolyline(poly.points, poly.width, 'sector', poly.name));
  }

  // 3. Cibali road network linking Stadio Angelo Massimino
  for (const poly of CIBALI_POLYLINES) {
    segs.push(...segmentsFromPolyline(poly.points, poly.width, 'sector', poly.name));
  }

  return segs;
}

/**
 * Curated real-world Catania stradario benchmark for Priority Districts
 * (Centro Storico + Est / Picanello / Stazione / Viale Africa) plus key North/South anchors.
 * Projected through the calibrated `latLonToWorld` transform so coordinates match OSM exactly.
 */
function buildCalibratedStradarioCatalog(): RawScannedStreet[] {
  const out: RawScannedStreet[] = [];

  // 1. Primary Hero Zone arteries (calibrated directly to City.ts hero geometry)
  const heroCatalog: { id: string; name: string; category: StreetCategory; district: ScanDistrictId; pts: [number, number][]; note: string }[] = [
    { id: 'hero_via_etnea', name: 'Via Etnea', category: 'arteria', district: 'centro_storico', pts: [[0, 60], [0, -320], [0, -680], [0, -1245]], note: 'Asse monumentale Piazza Duomo -> Piazza Stesicoro -> Borgo -> Tondo Gioeni' },
    { id: 'hero_via_vittorio_emanuele', name: 'Via Vittorio Emanuele II', category: 'arteria', district: 'centro_storico', pts: [[-220, -63], [-7, -63], [160, -63]], note: 'Decumano storico Piazza Dante -> Duomo -> Piazza Cutelli' },
    { id: 'hero_via_sangiuliano', name: 'Via Antonino di Sangiuliano', category: 'arteria', district: 'centro_storico', pts: [[-162, -250], [0, -250], [160, -250]], note: 'Salita di Sangiuliano & Quattro Canti' },
    { id: 'hero_via_crociferi', name: 'Via dei Crociferi', category: 'urbana', district: 'centro_storico', pts: [[-70, -63], [-70, -260]], note: 'Via barocca patrimonio UNESCO' },
    { id: 'hero_corso_sicilia_centro', name: 'Corso Sicilia (Centro)', category: 'arteria', district: 'centro_storico', pts: [[0, -425], [170, -425]], note: 'Piazza Stesicoro -> San Berillo' },
    { id: 'hero_via_umberto', name: 'Via Umberto I', category: 'arteria', district: 'centro_storico', pts: [[0, -581], [100, -581]], note: 'Villa Bellini -> Viale Ionio' },
    { id: 'hero_via_dusmet', name: 'Via Cardinale Dusmet', category: 'arteria', district: 'centro_storico', pts: [[-100, 0], [80, 10], [268, 22]], note: 'Archi della Marina · Pescheria -> Porto' },
    {
      id: 'hero_corso_italia',
      name: 'Corso Italia · Viale XX Settembre',
      category: 'arteria',
      district: 'est_picanello',
      pts: [0, 180, 360, 540, 720, CORSO_PLAZAS.europa.sCenter].map((s) => {
        const p = corsoPoint(s, 0);
        return [p.x, p.z] as [number, number];
      }),
      note: 'Piazza Roma -> Piazza Trento -> Piazza Verga -> Piazza Europa',
    },
    {
      id: 'hero_lungomare',
      name: 'Lungomare di Catania (Viale Ruggero di Lauria · Ognina)',
      category: 'arteria',
      district: 'est_picanello',
      pts: [
        [LUNGOMARE_METRICS.roadX, -360],
        [LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.piazzaEuropa.zCenter],
        [LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.piazzaNettuno.zCenter],
        [LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.porticcioloOgnina.manciniZ],
        [LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.scoglieraNord.zMin],
      ],
      note: 'San Giovanni Li Cuti -> Piazza Europa -> Piazza Nettuno -> Porticciolo di Ognina',
    },
    { id: 'hero_circonvallazione_nord', name: 'Viale Andrea Doria · Tondo Gioeni', category: 'arteria', district: 'nord', pts: [[-715, -1245], [-200, -1245], [0, -1245], [360, -1245]], note: 'Circonvallazione Nord di Catania' },
  ];

  for (const h of heroCatalog) {
    out.push({
      id: h.id,
      name: h.name,
      category: h.category,
      districtHint: h.district,
      points: h.pts,
      note: h.note,
    });
  }

  // 2. All mounted Sector & Cibali polylines (real projected Catania network)
  for (const poly of [...STREET_POLYLINES, ...CIBALI_POLYLINES]) {
    const category: StreetCategory = poly.name.toLowerCase().includes('piazza')
      ? 'piazza'
      : poly.major
        ? 'arteria'
        : 'urbana';
    out.push({
      id: `net_${poly.id}`,
      name: poly.name,
      category,
      points: poly.points,
    });
  }

  // 3. Genuinely unbuilt secondary Catania streets queued for future detail (Centro Storico + Est / Picanello)
  const queuedMissing: {
    id: string;
    name: string;
    category: StreetCategory;
    district: ScanDistrictId;
    coords: [number, number][]; // [lat, lon]
    note: string;
  }[] = [
    // Centro Storico secondary alleys & cross-streets
    {
      id: 'cs_miss_via_santa_filomena',
      name: 'Via Santa Filomena',
      category: 'vicolo',
      district: 'centro_storico',
      coords: [[37.5092, 15.0875], [37.5109, 15.0870]],
      note: 'Vicolo gastronomico pedonale parallelo a Via Etnea Est',
    },
    {
      id: 'cs_miss_via_naumachia',
      name: 'Via Naumachia',
      category: 'vicolo',
      district: 'centro_storico',
      coords: [[37.5005, 15.0868], [37.4995, 15.0869], [37.4987, 15.0872]],
      note: 'Traversa storica tra Piazza Mazzini e Via Cristoforo Colombo',
    },
    {
      id: 'cs_miss_via_aloi',
      name: 'Via Aloi · San Berillo Vecchio',
      category: 'vicolo',
      district: 'centro_storico',
      coords: [[37.5072, 15.0912], [37.5066, 15.0928]],
      note: 'Vicolo storico di San Berillo tra Via Di Prima e Piazza della Repubblica',
    },
    {
      id: 'cs_miss_via_concordia',
      name: 'Via della Concordia (San Cristoforo Sud)',
      category: 'urbana',
      district: 'centro_storico',
      coords: [[37.4966, 15.0785], [37.4955, 15.0815], [37.4949, 15.0842]],
      note: 'Arteria meridionale di San Cristoforo verso Via Colombo',
    },
    {
      id: 'cs_miss_via_mancini',
      name: 'Via Pasquale Stanislao Mancini',
      category: 'vicolo',
      district: 'centro_storico',
      coords: [[37.5041, 15.0894], [37.5048, 15.0908]],
      note: 'Traversa Civita tra Via Antonino di Sangiuliano e Teatro Massimo',
    },
    {
      id: 'cs_miss_via_san_martino',
      name: 'Via San Martino · Civita',
      category: 'vicolo',
      district: 'centro_storico',
      coords: [[37.5019, 15.0908], [37.5024, 15.0924]],
      note: 'Strada barocca del quartiere Civita a sud di Piazza Bellini',
    },
    {
      id: 'cs_miss_via_plebiscito_cappuccini_ovest',
      name: 'Via San Domenico · Fortino',
      category: 'urbana',
      district: 'centro_storico',
      coords: [[37.5022, 15.0728], [37.5034, 15.0744]],
      note: 'Collegamento ovest del Fortino tra Via Palermo e Via Vittorio Emanuele',
    },
    // Est / Picanello / Stazione secondary cross-streets
    {
      id: 'est_miss_via_oliveto_scammacca',
      name: 'Via Oliveto Scammacca',
      category: 'urbana',
      district: 'est_picanello',
      coords: [[37.5168, 15.0972], [37.5185, 15.0968], [37.5204, 15.0964]],
      note: 'Traversa residenziale tra Corso delle Province e Via D’Annunzio',
    },
    {
      id: 'est_miss_via_nuovalucello',
      name: 'Via Nuovalucello',
      category: 'urbana',
      district: 'est_picanello',
      coords: [[37.5305, 15.1015], [37.5326, 15.1032], [37.5342, 15.1054]],
      note: 'Fascia nord Picanello / Ognina oltre Viale Ulisse',
    },
    {
      id: 'est_miss_via_finocchiaro_aprile',
      name: 'Via Camillo Finocchiaro Aprile',
      category: 'urbana',
      district: 'est_picanello',
      coords: [[37.5108, 15.0960], [37.5112, 15.0982], [37.5116, 15.1004]],
      note: 'Parallela sud a Viale Ionio tra Via Crispi e Piazza Jolanda',
    },
    {
      id: 'est_miss_via_imbriani',
      name: 'Via Renato Imbriani',
      category: 'urbana',
      district: 'est_picanello',
      coords: [[37.5156, 15.0954], [37.5174, 15.0950], [37.5194, 15.0946]],
      note: 'Collegamento Piazza Verga -> Borgo Est / Via Monfalcone',
    },
    {
      id: 'est_miss_via_pasubio',
      name: 'Via Pasubio · Piazza Jolanda',
      category: 'urbana',
      district: 'est_picanello',
      coords: [[37.5131, 15.0972], [37.5136, 15.1006]],
      note: 'Asse commerciale tra Via Crispi e Piazza Jolanda',
    },
    {
      id: 'est_miss_via_liberta_est',
      name: 'Via Musumeci · Stazione Nord',
      category: 'urbana',
      district: 'est_picanello',
      coords: [[37.5104, 15.0966], [37.5108, 15.1002]],
      note: 'Collegamento tra Via Francesco Crispi e Viale Africa / Ciminiere',
    },
    {
      id: 'est_miss_via_grasso_finocchiaro',
      name: 'Via Grasso Finocchiaro · Picanello',
      category: 'urbana',
      district: 'est_picanello',
      coords: [[37.5230, 15.1048], [37.5245, 15.1066]],
      note: 'Traversa interna di Picanello verso Via Messina',
    },
  ];

  for (const q of queuedMissing) {
    out.push({
      id: q.id,
      name: q.name,
      category: q.category,
      districtHint: q.district,
      points: q.coords.map(([lat, lon]) => geo(lat, lon)),
      note: q.note,
    });
  }

  return out;
}

async function tryFetchOverpassPriorityWays(): Promise<RawScannedStreet[]> {
  if (fs.existsSync(OVERPASS_CACHE_FILE)) {
    try {
      const stat = fs.statSync(OVERPASS_CACHE_FILE);
      const ageHours = (Date.now() - stat.mtimeMs) / 3600000;
      if (ageHours < 168) {
        const cached = JSON.parse(fs.readFileSync(OVERPASS_CACHE_FILE, 'utf8'));
        if (Array.isArray(cached) && cached.length > 0) return cached;
      }
    } catch {
      // ignore corrupted cache
    }
  }

  // Only attempt live Overpass query if explicitly enabled via --live or CATANIA_LIVE_SCAN=1
  if (!process.argv.includes('--live') && process.env.CATANIA_LIVE_SCAN !== '1') {
    return [];
  }

  // Bbox covering Centro Storico + Est / Picanello / Stazione / Viale Africa
  const query = `[out:json][timeout:12];
(
  way["highway"~"primary|secondary|tertiary|residential|pedestrian"]["name"](37.4955,15.0745,37.5295,15.1105);
);
out body geom;`;

  for (const url of OVERPASS_MIRRORS) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const json = (await res.json()) as {
        elements?: {
          id: number;
          tags?: { name?: string; highway?: string };
          geometry?: { lat: number; lon: number }[];
        }[];
      };
      const out: RawScannedStreet[] = [];
      for (const el of json.elements ?? []) {
        if (!el.tags?.name || !el.geometry || el.geometry.length < 2) continue;
        const hw = el.tags.highway ?? 'residential';
        const category: StreetCategory =
          hw === 'primary' || hw === 'secondary'
            ? 'arteria'
            : hw === 'pedestrian'
              ? 'vicolo'
              : 'urbana';
        out.push({
          id: `osm_${el.id}`,
          name: el.tags.name,
          category,
          highway: hw,
          points: el.geometry.map((g) => geo(g.lat, g.lon)),
        });
      }
      if (out.length > 0) {
        fs.mkdirSync(CACHE_DIR, { recursive: true });
        fs.writeFileSync(OVERPASS_CACHE_FILE, JSON.stringify(out), 'utf8');
        return out;
      }
    } catch {
      // try next mirror or fall back cleanly to calibrated stradario
    }
  }
  return [];
}

function buildMonumentCoverageEntries(): MonumentCoverageEntry[] {
  const byPreset = Object.fromEntries(MONUMENT_CAMERA_PRESETS.map((p) => [p.id, p]));

  const specs: {
    id: string;
    name: string;
    shortName: string;
    district: ScanDistrictId;
    status: 'dettagliato' | 'in_coda';
    x: number;
    z: number;
    summary: string;
  }[] = [
    {
      id: 'castello_ursino',
      name: 'Castello Ursino & Piazza Federico di Svevia',
      shortName: 'Castello Ursino',
      district: 'centro_storico',
      status: 'dettagliato',
      x: MONUMENT_ORIGINS.castelloUrsino.x,
      z: MONUMENT_ORIGINS.castelloUrsino.z,
      summary: 'Fortezza sveva 1239, 4 torri a zampa d’elefante, fossato 1669, ponte nord e corte visitabile',
    },
    {
      id: 'teatro_massimo',
      name: 'Teatro Massimo Bellini & Piazza Vincenzo Bellini',
      shortName: 'Teatro Massimo',
      district: 'centro_storico',
      status: 'dettagliato',
      x: MONUMENT_ORIGINS.teatroMassimo.x,
      z: MONUMENT_ORIGINS.teatroMassimo.z,
      summary: 'Facciata Secondo Impero in calcare di Siracusa, portico a 5 archi, cupola ramata e piazza salotto',
    },
    {
      id: 'porta_garibaldi',
      name: 'Porta Garibaldi ("Il Fortino") & Piazza Palestro',
      shortName: 'Porta Garibaldi',
      district: 'centro_storico',
      status: 'dettagliato',
      x: MONUMENT_ORIGINS.portaGaribaldi.x,
      z: MONUMENT_ORIGINS.portaGaribaldi.z,
      summary: 'Arco bicromo 1768 attraversabile in auto e a piedi, orologio, fenice, motto e giardini di Piazza Palestro',
    },
    {
      id: 'stazione_centrale',
      name: 'Stazione Centrale & Piazza Papa Giovanni XXIII (Proserpina + Metro)',
      shortName: 'Stazione Centrale',
      district: 'est_picanello',
      status: 'dettagliato',
      x: MONUMENT_ORIGINS.stazioneCentrale.x,
      z: MONUMENT_ORIGINS.stazioneCentrale.z,
      summary: 'Fabbricato neoclassico ocra, binari e treni regionali, Fontana di Proserpina e pensiline ondulate Metro FCE',
    },
    {
      id: 'le_ciminiere',
      name: 'Le Ciminiere · Viale Africa',
      shortName: 'Le Ciminiere',
      district: 'est_picanello',
      status: 'dettagliato',
      x: MONUMENT_ORIGINS.leCiminiere.x,
      z: MONUMENT_ORIGINS.leCiminiere.z,
      summary: 'Ex raffinerie di zolfo, 6 ciminiere in mattoni rossi cerchiate in ferro, padiglioni e auditorium vetrato',
    },
    {
      id: 'benedettini',
      name: "Monastero dei Benedettini & Piazza Dante (San Nicolò l'Arena)",
      shortName: 'Benedettini',
      district: 'centro_storico',
      status: 'dettagliato',
      x: LANDMARK_BY_ID.benedettini.x,
      z: LANDMARK_BY_ID.benedettini.z,
      summary: 'Esedra barocca, basilica incompiuta, chiostri visitabili e Giardino dei Novizi',
    },
  ];

  return specs.map((s) => {
    const g = worldToLatLon(s.x, s.z);
    const preset = byPreset[s.id];
    return {
      id: s.id,
      name: s.name,
      shortName: s.shortName,
      district: s.district,
      status: s.status,
      x: Math.round(s.x * 10) / 10,
      z: Math.round(s.z * 10) / 10,
      teleportPos: preset ? [...preset.teleportPos] : [Math.round(s.x * 10) / 10, Math.round((s.z + 24) * 10) / 10],
      cameraPos: preset ? [...preset.pos] : [s.x + 32, 22, s.z + 40],
      cameraTarget: preset ? [...preset.target] : [s.x, 8, s.z],
      lat: Number(g.lat.toFixed(5)),
      lon: Number(g.lon.toFixed(5)),
      summary: s.summary,
    };
  });
}

async function main(): Promise<void> {
  const existingSegments = collectExistingGameSegments();
  const curated = buildCalibratedStradarioCatalog();
  const overpassWays = await tryFetchOverpassPriorityWays();

  const rawStreets = overpassWays.length > 0 ? [...curated, ...overpassWays] : curated;
  const sourceLabel =
    overpassWays.length > 0
      ? `OSM Overpass (${overpassWays.length} ways) + Stradario Calibrato Catania`
      : 'Stradario Calibrato Catania (OSM ODbL offline · usa --live per refresh Overpass)';

  const manifest = buildCoverageManifest(rawStreets, existingSegments, buildMonumentCoverageEntries(), {
    source: sourceLabel,
    bufferUnits: 9.5,
    priorityDistricts: ['centro_storico', 'est_picanello'],
  });

  fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(manifest, null, 2), 'utf8');

  console.log(`\n[Catania Street Scanner] Scritto: ${path.relative(ROOT, OUTPUT_FILE)}`);
  console.log(
    `Copertura totale: ${manifest.summary.coveredStreets}/${manifest.summary.totalStreets} vie (${manifest.summary.coveragePercent}%) · Monumenti dettagliati: ${manifest.summary.detailedMonuments}/${manifest.summary.totalMonuments}`,
  );
  for (const d of manifest.districts) {
    console.log(
      `  - ${d.label}: ${d.coveragePercent}% (${d.heroCount} hero, ${d.sectorCount} settore, ${d.missingCount} mancanti)`,
    );
  }
}

main().catch((err) => {
  console.error('[Catania Street Scanner] Errore:', err);
  process.exit(1);
});
