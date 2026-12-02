import { corsoPoint, CORSO_PLAZAS } from '../world/corsoItaliaLayout';
import { CATANIA_Z, etneaLocalToWorld, PIAZZA_UNIVERSITA } from '../world/duomoEtneaLayout';
import { LANDMARK_BY_ID } from '../world/cataniaMasks';
import {
  LUNGOMARE_METRICS,
  LUNGOMARE_STATIONS,
  lungomareLocalToWorld,
} from '../world/lungomare/lungomareLayout';
import { STADIO_CAMERA_PRESETS } from '../world/stadio/stadioLayout';
import { BENEDETTINI_CAMERA_PRESETS } from '../world/benedettini/benedettiniLayout';
import { CIBALI_CAMERA_PRESETS } from '../world/cibali/cibaliLayout';
import { MONUMENT_CAMERA_PRESETS } from '../world/monuments/monumentsLayout';
import type { CataniaDistrictEntry } from '../world/osmCataniaStreamer';
import type { MinimapCityData } from '../ui/HUD';
import type { MapPlace, MapPlaceItemCategory } from './cataniaMapLogic';

export interface CataniaMapPlayerState {
  x: number;
  z: number;
  heading: number;
  camYaw: number;
  inVehicle: boolean;
  streetName: string;
  wantedLevel: number;
}

export interface CataniaMapCallbacks {
  onClose: () => void;
  onTeleport: (x: number, z: number, label?: string) => void;
  getLocationName: (x: number, z: number) => string;
}

export interface CataniaMapSnapshot {
  open: boolean;
  player: CataniaMapPlayerState;
  police: ReadonlyArray<{ x: number; z: number }>;
  officers: ReadonlyArray<{ x: number; z: number }>;
  ambulances: ReadonlyArray<{ x: number; z: number }>;
  enemies: ReadonlyArray<{ x: number; z: number; combat: boolean }>;
  places: readonly MapPlace[];
  cityData: MinimapCityData | null;
  callbacks: CataniaMapCallbacks | null;
}

/** Shared mutable gamepad axis bridge polled by CataniaFullMapModal while open. */
export const cataniaMapGamepadBridge = {
  panX: 0,
  panY: 0,
  zoomDelta: 0,
  confirmSeq: 0,
};

const INITIAL_MAP_SNAPSHOT: CataniaMapSnapshot = {
  open: false,
  player: {
    x: -17.5,
    z: -19.5,
    heading: 0,
    camYaw: 0,
    inVehicle: false,
    streetName: 'Piazza del Duomo',
    wantedLevel: 0,
  },
  police: [],
  officers: [],
  ambulances: [],
  enemies: [],
  places: [],
  cityData: null,
  callbacks: null,
};

let currentMapSnapshot: CataniaMapSnapshot = INITIAL_MAP_SNAPSHOT;
const mapListeners = new Set<() => void>();

export function subscribeCataniaMap(listener: () => void): () => void {
  mapListeners.add(listener);
  return () => {
    mapListeners.delete(listener);
  };
}

export function getCataniaMapSnapshot(): CataniaMapSnapshot {
  return currentMapSnapshot;
}

export function updateCataniaMapSnapshot(patch: Partial<CataniaMapSnapshot>): void {
  currentMapSnapshot = { ...currentMapSnapshot, ...patch };
  mapListeners.forEach((fn) => fn());
}

export function resetCataniaMapStore(): void {
  currentMapSnapshot = INITIAL_MAP_SNAPSHOT;
  cataniaMapGamepadBridge.panX = 0;
  cataniaMapGamepadBridge.panY = 0;
  cataniaMapGamepadBridge.zoomDelta = 0;
  mapListeners.forEach((fn) => fn());
}

function mapLegacyCategory(raw: string, id: string): MapPlaceItemCategory {
  if (
    id.includes('castello') ||
    id.includes('teatro') ||
    id.includes('benedettini') ||
    id.includes('porta_garibaldi') ||
    id.includes('ciminiere') ||
    id.includes('anfiteatro')
  ) {
    return 'Monumenti';
  }
  if (raw === 'Lungomare') return 'Lungomare';
  if (raw === 'Stadio & Nord') return 'Nord';
  if (raw === 'Porto & Sud') return 'Porto & Sud';
  return 'Centro';
}

/**
 * Build the searchable Catania place catalog strictly from existing read-only
 * layout constants and OSM district metadata (zero world file mutations).
 */
export function buildCataniaPlaceCatalog(
  districts: readonly CataniaDistrictEntry[] = [],
): MapPlace[] {
  const places: MapPlace[] = [];
  const seenIds = new Set<string>();
  const add = (place: MapPlace) => {
    if (seenIds.has(place.id)) return;
    seenIds.add(place.id);
    places.push(place);
  };

  const duomoTp = etneaLocalToWorld(-17.5, -19.5);
  const uniTp = etneaLocalToWorld(0, PIAZZA_UNIVERSITA.cz);
  const stesicoroTp = etneaLocalToWorld(0, CATANIA_Z.piazzaStesicoro);
  const vbTp = etneaLocalToWorld(0, CATANIA_Z.villaBelliniCenter + 20);
  const romaTp = etneaLocalToWorld(-24, CATANIA_Z.piazzaRomaCenter);
  const borgoTp = etneaLocalToWorld(0, CATANIA_Z.piazzaCavourBorgo);
  const gioeniTp = etneaLocalToWorld(0, CATANIA_Z.circonvallazione);
  const trentoTp = corsoPoint(CORSO_PLAZAS.trento.sCenter, -4.5);
  const vergaTp = corsoPoint(CORSO_PLAZAS.verga.sCenter, 12);
  const metroItaliaTp = corsoPoint(1500, 4);
  const europaTp = corsoPoint(CORSO_PLAZAS.europa.sCenter, 8);
  const liCutiTp = lungomareLocalToWorld(LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter);
  const nettunoTp = lungomareLocalToWorld(LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.piazzaNettuno.zCenter);
  const ogninaTp = lungomareLocalToWorld(LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.porticcioloOgnina.zCenter + 18);
  const porto = LANDMARK_BY_ID.porto_catania;

  // Core historic center & Via Etnea
  add({
    id: 'piazza_duomo',
    name: 'Piazza del Duomo',
    shortName: 'P. Duomo',
    category: 'Centro',
    subtitle: 'Fontana dell\'Elefante · Via Etnea',
    x: duomoTp.x,
    z: duomoTp.z,
    keywords: ['cattedrale', 'sant agata', 'liotru', 'elefante', 'centro storico', 'via etnea'],
  });
  add({
    id: 'piazza_universita',
    name: 'Piazza Università',
    shortName: 'P. Università',
    category: 'Centro',
    subtitle: 'Via Etnea · Palazzo Centrale',
    x: uniTp.x,
    z: uniTp.z,
    keywords: ['via etnea', 'centro', 'ateneo'],
  });
  add({
    id: 'piazza_stesicoro',
    name: 'Piazza Stesicoro',
    shortName: 'P. Stesicoro',
    category: 'Monumenti',
    subtitle: 'Anfiteatro Romano · Corso Sicilia',
    x: stesicoroTp.x,
    z: stesicoroTp.z,
    keywords: ['anfiteatro', 'bellini', 'fera o luni', 'corso sicilia'],
  });
  add({
    id: 'villa_bellini',
    name: 'Villa Bellini',
    shortName: 'Villa Bellini',
    category: 'Centro',
    subtitle: 'Giardino Bellini · Via Etnea',
    x: vbTp.x,
    z: vbTp.z,
    keywords: ['parco', 'giardino', 'sant euplio', 'cavalcavia'],
  });
  add({
    id: 'piazza_roma',
    name: 'Piazza Roma',
    shortName: 'Piazza Roma',
    category: 'Centro',
    subtitle: 'Viale Regina Margherita',
    x: romaTp.x,
    z: romaTp.z,
    keywords: ['regina margherita', 'villa bellini'],
  });
  add({
    id: 'piazza_trento',
    name: 'Piazza Trento',
    shortName: 'P. Trento',
    category: 'Centro',
    subtitle: 'Viale XX Settembre · Corso Italia',
    x: trentoTp.x,
    z: trentoTp.z,
    keywords: ['xx settembre', 'corso italia'],
  });
  add({
    id: 'piazza_verga',
    name: 'Piazza Giovanni Verga',
    shortName: 'P. Verga',
    category: 'Centro',
    subtitle: 'Palazzo di Giustizia · Corso Italia',
    x: vergaTp.x,
    z: vergaTp.z,
    keywords: ['tribunale', 'corso italia', 'malavoglia'],
  });
  add({
    id: 'corso_italia',
    name: 'Corso Italia & Metro Italia',
    shortName: 'Corso Italia',
    category: 'Centro',
    subtitle: 'Asse commerciale est',
    x: metroItaliaTp.x,
    z: metroItaliaTp.z,
    keywords: ['metro', 'negozi', 'viale liberta'],
  });

  // Monuments & historic landmarks from curated layout presets
  for (const p of MONUMENT_CAMERA_PRESETS) {
    add({
      id: p.id,
      name: p.name,
      shortName: p.shortName ?? p.name,
      category: mapLegacyCategory(p.category, p.id),
      subtitle: 'Monumento di Catania',
      x: p.teleportPos[0],
      z: p.teleportPos[1],
      keywords: ['monumento', 'storico', 'piazza'],
    });
  }
  for (const p of BENEDETTINI_CAMERA_PRESETS) {
    add({
      id: p.id,
      name: p.name,
      shortName: p.shortName ?? p.name,
      category: 'Monumenti',
      subtitle: 'Piazza Dante · San Nicolò',
      x: p.teleportPos[0],
      z: p.teleportPos[1],
      keywords: ['monastero', 'dante', 'benedettini', 'san nicolo'],
    });
  }

  // Lungomare & Ionian waterfront
  add({
    id: 'piazza_europa',
    name: 'Piazza Europa',
    shortName: 'P. Europa',
    category: 'Lungomare',
    subtitle: 'Corso Italia · Lungomare',
    x: europaTp.x,
    z: europaTp.z,
    keywords: ['mare', 'scogliera', 'corso italia'],
  });
  add({
    id: 'san_giovanni_li_cuti',
    name: 'San Giovanni Li Cuti',
    shortName: 'Li Cuti',
    category: 'Lungomare',
    subtitle: 'Spiaggia lavica · Borgo marinaro',
    x: liCutiTp.x,
    z: liCutiTp.z,
    keywords: ['spiaggia', 'mare', 'lava', 'lungomare'],
  });
  add({
    id: 'piazza_nettuno',
    name: 'Piazza Nettuno & Lungomare',
    shortName: 'P. Nettuno',
    category: 'Lungomare',
    subtitle: 'Viale Ruggero di Lauria',
    x: nettunoTp.x,
    z: nettunoTp.z,
    keywords: ['solarium', 'mare', 'ruggerro di lauria', 'viale artale alagona'],
  });
  add({
    id: 'ognina',
    name: 'Porticciolo di Ognina',
    shortName: 'Ognina',
    category: 'Lungomare',
    subtitle: 'Lungomare Nord · Porto Ulisse',
    x: ogninaTp.x,
    z: ogninaTp.z,
    keywords: ['porto ulisse', 'mare', 'nord', 'lungomare'],
  });

  // Nord, Borgo, Stadio & Cibali
  add({
    id: 'piazza_cavour_borgo',
    name: 'Piazza Cavour · Borgo',
    shortName: 'Borgo',
    category: 'Nord',
    subtitle: 'Via Etnea Alta · Tondo Gioeni',
    x: borgoTp.x,
    z: borgoTp.z,
    keywords: ['borgo', 'cavour', 'via etnea'],
  });
  add({
    id: 'tondo_gioeni',
    name: 'Tondo Gioeni · Circonvallazione',
    shortName: 'Tondo Gioeni',
    category: 'Nord',
    subtitle: 'Viale Andrea Doria',
    x: gioeniTp.x,
    z: gioeniTp.z,
    keywords: ['circonvallazione', 'parco gioeni', 'etna'],
  });
  for (const p of STADIO_CAMERA_PRESETS) {
    if (p.id !== 'stadio_massimino') continue;
    add({
      id: p.id,
      name: p.name,
      shortName: 'Stadio Massimino',
      category: 'Nord',
      subtitle: 'Quartiere Cibali',
      x: p.teleportPos[0],
      z: p.teleportPos[1],
      keywords: ['stadio', 'calcio', 'cibali', 'massimino'],
    });
  }
  for (const p of CIBALI_CAMERA_PRESETS) {
    add({
      id: p.id,
      name: p.name,
      shortName: p.shortName ?? p.name,
      category: 'Nord',
      subtitle: 'Quartiere Cibali',
      x: p.teleportPos[0],
      z: p.teleportPos[1],
      keywords: ['cibali', 'stadio', 'nord'],
    });
  }

  // Porto & Sud
  if (porto) {
    add({
      id: 'porto_catania',
      name: 'Porto di Catania',
      shortName: 'Porto',
      category: 'Porto & Sud',
      subtitle: 'Via Cardinale Dusmet · Moli',
      x: porto.x - 150,
      z: porto.z - 60,
      keywords: ['mare', 'nave', 'dusmet', 'sud', 'stazione marittima'],
    });
  }

  // Append unique OSM districts for comprehensive neighborhood search
  for (const d of districts) {
    const id = `district_${d.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    const alreadyNear = places.some((p) => Math.hypot(p.x - d.x, p.z - d.z) < 160);
    if (alreadyNear) continue;
    let cat: MapPlaceItemCategory = 'Centro';
    if (d.x > 1100 && d.z < 100) cat = 'Lungomare';
    else if (d.z < -1150) cat = 'Nord';
    else if (d.z > 280) cat = 'Porto & Sud';
    add({
      id,
      name: d.name,
      shortName: d.name,
      category: cat,
      subtitle: 'Quartiere · Catania',
      x: d.x,
      z: d.z,
      keywords: ['quartiere', 'zona', 'rione'],
    });
  }

  return places;
}
