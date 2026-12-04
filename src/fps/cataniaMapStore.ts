import { TRENTO_CENTER, TRENTO_VERGA_TELEPORTS } from '../world/sectors/trentoVergaLayout';
import { PIAZZA_CAVOUR_TELEPORTS } from '../world/sectors/piazzaCavourLayout';
import { STRUCTURE_BY_ID, specLocalToWorld } from '../world/cataniaRegistry';
import { LANDMARK_BY_ID, STESICORO_WORLD_ANCHOR } from '../world/cataniaMasks';
import { coastXAtZ, isPointInSea } from '../world/cataniaCoastline';
import { latLonToWorld } from '../world/geoProjection';
import { PIAZZA_ROMA_CENTER, VILLA_BELLINI_MONUMENTS } from '../world/sectors/villaBelliniLayout';
import {
  GIARDINO_PACINI_SPAWN,
  PIAZZA_BORSELLINO_SPAWN,
} from '../world/sectors/giardinoPaciniLayout';
import {
  PASSEGGIATA_MARINA_SPAWN,
  PIAZZA_MARTIRI_SPAWN,
} from '../world/sectors/piazzaMartiriLayout';
import {
  LUNGOMARE_CAMERA_PRESETS,
  LUNGOMARE_STATIONS,
} from '../world/lungomare/lungomareLayout';
import { PIAZZA_EUROPA_TELEPORTS } from '../world/lungomare/piazzaEuropaLayout';
import { STADIO_CAMERA_PRESETS } from '../world/stadio/stadioLayout';
import { BENEDETTINI_CAMERA_PRESETS } from '../world/benedettini/benedettiniLayout';
import { VIALE_AFRICA_TELEPORTS } from '../world/monuments/vialeAfricaLayout';
import { CIBALI_CAMERA_PRESETS } from '../world/cibali/cibaliLayout';
import { MONUMENT_CAMERA_PRESETS } from '../world/monuments/monumentsLayout';
import { CENTRO_STORICO_TELEPORTS } from '../world/centroStorico/index';
import {
  CITTADELLA_REAL_SPECS,
  POLICLINICO_REAL_SPECS,
  TONDO_GIOENI_REAL_COORDS,
} from '../world/borgoNord/borgoNordLayout';
import { LA_PLAYA_LIDI, PT_FARO_BISCARI_BEACON } from '../world/portoSud/index';
import type { CataniaDistrictEntry } from '../world/osmCataniaStreamer';
import type { MinimapCityData } from '../ui/HUD';
import type { MapPlace, MapPlaceItemCategory } from './cataniaMapLogic';
import type { ControllerFamily } from '../game/GamepadManager';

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

/** Shared mutable gamepad axis & button bridge polled by CataniaFullMapModal while open. */
export const cataniaMapGamepadBridge = {
  connected: false,
  family: 'generic' as ControllerFamily,
  panX: 0,
  panY: 0,
  zoomDelta: 0,
  navXSeq: 0,
  navXDir: 0 as -1 | 0 | 1,
  navYSeq: 0,
  navYDir: 0 as -1 | 0 | 1,
  lbSeq: 0,
  rbSeq: 0,
  confirmSeq: 0,
  switchFocusSeq: 0,
  centerPlayerSeq: 0,
  fitCitySeq: 0,
};

const DUOMO_DEFAULT_SPAWN = specLocalToWorld(-12, 10, STRUCTURE_BY_ID.piazza_duomo_plaza);

const INITIAL_MAP_SNAPSHOT: CataniaMapSnapshot = {
  open: false,
  player: {
    x: DUOMO_DEFAULT_SPAWN.x,
    z: DUOMO_DEFAULT_SPAWN.z,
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
  cataniaMapGamepadBridge.connected = false;
  cataniaMapGamepadBridge.family = 'generic';
  cataniaMapGamepadBridge.panX = 0;
  cataniaMapGamepadBridge.panY = 0;
  cataniaMapGamepadBridge.zoomDelta = 0;
  cataniaMapGamepadBridge.navXDir = 0;
  cataniaMapGamepadBridge.navYDir = 0;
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

  const duomoTp = DUOMO_DEFAULT_SPAWN;
  const uniTp = {
    x: STRUCTURE_BY_ID.piazza_universita_plaza.x,
    z: STRUCTURE_BY_ID.piazza_universita_plaza.z,
  };
  const stesicoroTp = { x: STESICORO_WORLD_ANCHOR.x + 12, z: STESICORO_WORLD_ANCHOR.z + 6 };
  const vbTp = VILLA_BELLINI_MONUMENTS.scaloneBottom; // Piazzale Scalone Monumentale Via Etnea
  const romaTp = { x: -370.0, z: PIAZZA_ROMA_CENTER.z + 16.4 }; // Viale centrale Piazza Roma (a sud della fontana)
  const borgoTp = PIAZZA_CAVOUR_TELEPORTS.cerere;
  const trentoTp = TRENTO_CENTER;
  const vergaTp = TRENTO_VERGA_TELEPORTS.vergaMalavoglia;
  const tribunaleTp = TRENTO_VERGA_TELEPORTS.vergaTribunale;
  const metroItaliaTp = { x: 1244.5, z: -1556.6 };
  const europaTp = latLonToWorld(37.51660, 15.10455);
  const liCutiTp = { x: LUNGOMARE_STATIONS.sanGiovanniLiCuti.x, z: LUNGOMARE_STATIONS.sanGiovanniLiCuti.z };
  const cadutiTp = LUNGOMARE_CAMERA_PRESETS.find((p) => p.id === 'monumento_caduti')?.teleportPos ?? [2182, -2062];
  const nettunoTp = LUNGOMARE_CAMERA_PRESETS.find((p) => p.id === 'piazza_nettuno_solarium')?.teleportPos ?? [2560, -2415];
  const ogninaTp = LUNGOMARE_CAMERA_PRESETS.find((p) => p.id === 'ognina')?.teleportPos ?? [2368, -2992];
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
    id: 'giardino_pacini',
    name: 'Giardino Pacini',
    shortName: 'Giardino Pacini',
    category: 'Centro',
    subtitle: 'Villa Pacini · Archi della Marina · Fiume Amenano',
    x: GIARDINO_PACINI_SPAWN.x,
    z: GIARDINO_PACINI_SPAWN.z,
    keywords: ['villa pacini', 'varagghi', 'archi marina', 'amenano', 'dusmet', 'parco', 'giardino'],
  });
  add({
    id: 'piazza_borsellino',
    name: 'Piazza Paolo Borsellino (Alcalà)',
    shortName: 'P. Borsellino',
    category: 'Centro',
    subtitle: 'Piazza Alcalà · Fontana · Terminal Bus',
    x: PIAZZA_BORSELLINO_SPAWN.x,
    z: PIAZZA_BORSELLINO_SPAWN.z,
    keywords: ['piazza alcala', 'alcalà', 'borsellino', 'bus', 'amts', 'fontana', 'colombo', 'giardino pacini'],
  });
  add({
    id: 'piazza_martiri',
    name: 'Piazza dei Martiri della Libertà',
    shortName: 'P. Martiri',
    category: 'Centro',
    subtitle: "Statua di Sant'Agata · Via Vittorio Emanuele II · Via Dusmet",
    x: PIAZZA_MARTIRI_SPAWN.x,
    z: PIAZZA_MARTIRI_SPAWN.z,
    keywords: ['martiri', 'liberta', 'libertà', 'sant agata', 'statua', 'chianu', 'vi aprile', '6 aprile', 'vittorio emanuele', 'dusmet', 'stazione'],
  });
  add({
    id: 'passeggiata_marina',
    name: 'Passeggiata alla Marina',
    shortName: 'Passeggiata',
    category: 'Lungomare',
    subtitle: 'Area pedonale costiera · Piazza dei Martiri · Via VI Aprile · Stazione',
    x: PASSEGGIATA_MARINA_SPAWN.x,
    z: PASSEGGIATA_MARINA_SPAWN.z,
    keywords: ['passeggiata', 'marina', 'passiatore', 'pedonale', 'via vi aprile', 'via sei aprile', 'martiri', 'stazione', 'proserpina'],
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
    subtitle: 'Giardino Bellini · Scalone Via Etnea · Cavalcavia',
    x: vbTp.x,
    z: vbTp.z,
    keywords: ['parco', 'giardino', 'sant euplio', 'cavalcavia', 'orologio floreale', 'parco maestranze', 'largo paisiello'],
  });
  add({
    id: 'piazza_roma',
    name: 'Piazza Roma',
    shortName: 'Piazza Roma',
    category: 'Centro',
    subtitle: 'Fontana Ottagonale · Viale Regina Margherita',
    x: romaTp.x,
    z: romaTp.z,
    keywords: ['regina margherita', 'villa bellini', 'fontana', 'tomaselli'],
  });
  add({
    id: 'piazza_trento',
    name: 'Piazza Trento',
    shortName: 'P. Trento',
    category: 'Centro',
    subtitle: 'Viale XX Settembre · Corso Italia · Chiosco',
    x: trentoTp.x,
    z: trentoTp.z,
    keywords: ['xx settembre', 'corso italia', 'oberdan', 'musumeci', 'chiosco'],
  });
  add({
    id: 'piazza_verga',
    name: 'Piazza Giovanni Verga · Malavoglia',
    shortName: 'P. Verga',
    category: 'Centro',
    subtitle: 'Fontana dei Malavoglia · Hotel Excelsior',
    x: vergaTp.x,
    z: vergaTp.z,
    keywords: ['corso italia', 'malavoglia', 'excelsior', 'piazza verga'],
  });
  add({
    id: 'palazzo_giustizia',
    name: 'Palazzo di Giustizia · Piazzale Tribunale',
    shortName: 'Tribunale',
    category: 'Monumenti',
    subtitle: 'Piazza Giovanni Verga Nord · Corso Italia',
    x: tribunaleTp.x,
    z: tribunaleTp.z,
    keywords: ['tribunale', 'palazzo di giustizia', 'piazza verga', 'statua giustizia'],
  });
  add({
    id: 'corso_italia',
    name: 'Corso Italia & Metro Italia',
    shortName: 'Corso Italia',
    category: 'Centro',
    subtitle: 'Viale alberato · Metro FCE Italia · Viale Vittorio Veneto',
    x: metroItaliaTp.x,
    z: metroItaliaTp.z,
    keywords: ['metro', 'negozi', 'viale liberta', 'vittorio veneto', 'spartitraffico'],
  });

  // Centro Storico Monumentale 1:1 (Via Crociferi, Via Vittorio Emanuele II, Via Garibaldi & Mazzini, Piazza Bellini)
  add({
    id: 'via_crociferi',
    name: 'Via Crociferi (Patrimonio UNESCO)',
    shortName: 'Via Crociferi',
    category: 'Monumenti',
    subtitle: 'San Benedetto · San Giuliano · San Camillo · S.F. Borgia',
    x: CENTRO_STORICO_TELEPORTS.viaCrociferi.x,
    z: CENTRO_STORICO_TELEPORTS.viaCrociferi.z,
    keywords: ['crociferi', 'barocco', 'unesco', 'san benedetto', 'san giuliano', 'gesuiti'],
  });
  add({
    id: 'arco_san_benedetto',
    name: 'Arco di San Benedetto · Via Crociferi',
    shortName: 'Arco S. Benedetto',
    category: 'Monumenti',
    subtitle: 'Arco barocco · Badia di San Benedetto',
    x: CENTRO_STORICO_TELEPORTS.arcoSanBenedetto.x,
    z: CENTRO_STORICO_TELEPORTS.arcoSanBenedetto.z,
    keywords: ['arco', 'san benedetto', 'crociferi', 'barocco'],
  });
  add({
    id: 'villa_cerami',
    name: 'Villa Cerami · Università di Giurisprudenza',
    shortName: 'Villa Cerami',
    category: 'Monumenti',
    subtitle: 'Portale Settecentesco · Parco Storico · Via Crociferi Nord',
    x: CENTRO_STORICO_TELEPORTS.villaCerami.x,
    z: CENTRO_STORICO_TELEPORTS.villaCerami.z,
    keywords: ['villa cerami', 'giurisprudenza', 'universita', 'crociferi'],
  });
  add({
    id: 'piazza_san_francesco_assisi',
    name: "Piazza San Francesco d'Assisi",
    shortName: 'S. Francesco',
    category: 'Monumenti',
    subtitle: "Via Vittorio Emanuele II · Chiesa dell'Immacolata · Statua Dusmet",
    x: CENTRO_STORICO_TELEPORTS.piazzaSanFrancescoAssisi.x,
    z: CENTRO_STORICO_TELEPORTS.piazzaSanFrancescoAssisi.z,
    keywords: ['vittorio emanuele', 'san francesco', 'dusmet', 'casa bellini'],
  });
  add({
    id: 'piazza_san_placido',
    name: 'Piazza San Placido & Palazzo Platamone',
    shortName: 'P. San Placido',
    category: 'Monumenti',
    subtitle: 'Via Vittorio Emanuele II · Palazzo della Cultura',
    x: CENTRO_STORICO_TELEPORTS.piazzaSanPlacido.x,
    z: CENTRO_STORICO_TELEPORTS.piazzaSanPlacido.z,
    keywords: ['san placido', 'platamone', 'palazzo cultura', 'vittorio emanuele'],
  });
  add({
    id: 'palazzo_biscari',
    name: 'Palazzo Biscari · Mura di Carlo V',
    shortName: 'Palazzo Biscari',
    category: 'Monumenti',
    subtitle: 'Salone delle Feste · Via Museo Biscari · Via Dusmet',
    x: CENTRO_STORICO_TELEPORTS.palazzoBiscari.x,
    z: CENTRO_STORICO_TELEPORTS.palazzoBiscari.z,
    keywords: ['biscari', 'palazzo', 'carlo v', 'dusmet', 'barocco'],
  });
  add({
    id: 'convitto_cutelli',
    name: 'Convitto Nazionale Mario Cutelli',
    shortName: 'Cutelli',
    category: 'Monumenti',
    subtitle: 'Via Vittorio Emanuele II Est · Cortile Neoclassico',
    x: CENTRO_STORICO_TELEPORTS.convittoCutelli.x,
    z: CENTRO_STORICO_TELEPORTS.convittoCutelli.z,
    keywords: ['cutelli', 'convitto', 'vittorio emanuele', 'liceo'],
  });
  add({
    id: 'piazza_mazzini',
    name: 'Piazza Mazzini · Via Giuseppe Garibaldi',
    shortName: 'P. Mazzini',
    category: 'Centro',
    subtitle: 'Quattro Portici Dorici · Asse Piazza Duomo - Fortino',
    x: CENTRO_STORICO_TELEPORTS.piazzaMazzini.x,
    z: CENTRO_STORICO_TELEPORTS.piazzaMazzini.z,
    keywords: ['mazzini', 'garibaldi', 'colonne', 'portici', 'centro'],
  });
  add({
    id: 'piazza_bellini_esplanade',
    name: 'Piazza Vincenzo Bellini · Esplanade Teatro Massimo',
    shortName: 'P. Teatro Massimo',
    category: 'Centro',
    subtitle: 'Caffè storici · Palazzi Umbertini · Centro',
    x: CENTRO_STORICO_TELEPORTS.piazzaBelliniEast.x,
    z: CENTRO_STORICO_TELEPORTS.piazzaBelliniEast.z,
    keywords: ['teatro massimo', 'piazza bellini', 'movida', 'centro'],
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
      subtitle: 'Piazza Dante · San Nicolò · Monastero Visitabile',
      x: p.teleportPos[0],
      z: p.teleportPos[1],
      keywords: [
        'monastero',
        'dante',
        'piazza dante',
        'esedra',
        'benedettini',
        'san nicolo',
        'meridiana',
        'chiostro',
        'caffehaus',
        'scalone',
        'corridoio orologio',
        'cucine',
        'domus romana',
        'coro di notte',
        'biblioteca',
        'orto novizi',
        'ingrassia',
      ],
    });
  }

  // Viale Africa, Stazione Centrale & Le Ciminiere 1:1 sub-landmarks
  add({
    id: 'fontana_proserpina',
    name: 'Fontana del Ratto di Proserpina',
    shortName: 'Proserpina',
    category: 'Monumenti',
    subtitle: 'Piazza Papa Giovanni XXIII · Stazione Centrale',
    x: VIALE_AFRICA_TELEPORTS.proserpina.x,
    z: VIALE_AFRICA_TELEPORTS.proserpina.z,
    keywords: ['proserpina', 'fontana', 'giovanni xxiii', 'stazione', 'moschetti'],
  });
  add({
    id: 'metro_giovanni_xxiii',
    name: 'Metro Catania · Giovanni XXIII',
    shortName: 'Metro Stazione',
    category: 'Lungomare',
    subtitle: 'Viale Africa Sud · Rotonda Giovanni XXIII',
    x: VIALE_AFRICA_TELEPORTS.metroGiovanniXXIII.x,
    z: VIALE_AFRICA_TELEPORTS.metroGiovanniXXIII.z,
    keywords: ['metro', 'giovanni xxiii', 'stazione centrale', 'fce', 'viale africa'],
  });
  add({
    id: 'museo_sbarco_1943',
    name: 'Museo dello Sbarco in Sicilia 1943',
    shortName: 'Museo Sbarco',
    category: 'Monumenti',
    subtitle: 'Le Ciminiere · Viale Africa',
    x: VIALE_AFRICA_TELEPORTS.museoSbarco.x,
    z: VIALE_AFRICA_TELEPORTS.museoSbarco.z,
    keywords: ['museo', 'sbarco', '1943', 'ciminiere', 'viale africa', 'guerra'],
  });
  add({
    id: 'teatro_le_ciminiere',
    name: 'Teatro & Auditorium Le Ciminiere',
    shortName: 'Teatro Ciminiere',
    category: 'Monumenti',
    subtitle: 'Cupola C1 · Viale Africa · Ferrovia Costiera',
    x: VIALE_AFRICA_TELEPORTS.teatroCiminiere.x,
    z: VIALE_AFRICA_TELEPORTS.teatroCiminiere.z,
    keywords: ['teatro', 'auditorium', 'cupola', 'ciminiere', 'viale africa'],
  });
  add({
    id: 'zo_centro_culture',
    name: 'Zō Centro Culture Contemporanee',
    shortName: 'Zō Culture',
    category: 'Monumenti',
    subtitle: 'Le Ciminiere Nord · Piazzale Asia · Viale Africa',
    x: VIALE_AFRICA_TELEPORTS.zoCulture.x,
    z: VIALE_AFRICA_TELEPORTS.zoCulture.z,
    keywords: ['zo', 'centro culture', 'ciminiere', 'viale africa', 'jacaranda'],
  });
  add({
    id: 'viale_africa_galatea',
    name: 'Viale Africa & Piazza Galatea',
    shortName: 'Viale Africa',
    category: 'Lungomare',
    subtitle: 'Asse SS114 · Da Stazione Centrale a Piazza Europa',
    x: VIALE_AFRICA_TELEPORTS.piazzaGalatea.x,
    z: VIALE_AFRICA_TELEPORTS.piazzaGalatea.z,
    keywords: ['viale africa', 'galatea', 'ss114', 'viale jonio', 'corso italia'],
  });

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
    id: 'borghetto_europa',
    name: 'Borghetto Europa · Torre Saracena',
    shortName: 'Borghetto',
    category: 'Lungomare',
    subtitle: 'Fontana della Vela · Terrazza -1 · Parcheggio Europa',
    x: PIAZZA_EUROPA_TELEPORTS.esplanade.x,
    z: PIAZZA_EUROPA_TELEPORTS.esplanade.z,
    keywords: ['borghetto europa', 'fontana della vela', 'torre saracena', 'garitta', 'piazza europa'],
  });
  add({
    id: 'piazza_sciascia',
    name: 'Piazza Leonardo Sciascia · Bagnomaria',
    shortName: 'P. Sciascia',
    category: 'Lungomare',
    subtitle: 'Lungomare · Promenade Lavica',
    x: PIAZZA_EUROPA_TELEPORTS.sciascia.x,
    z: PIAZZA_EUROPA_TELEPORTS.sciascia.z,
    keywords: ['sciascia', 'bagnomaria', 'lungomare', 'mare'],
  });
  add({
    id: 'deposito_locomotive',
    name: 'Deposito Locomotive di Catania',
    shortName: 'Deposito FS',
    category: 'Lungomare',
    subtitle: 'Rotonda · Officine · Stazione Catania Europa',
    x: PIAZZA_EUROPA_TELEPORTS.deposito.x,
    z: PIAZZA_EUROPA_TELEPORTS.deposito.z,
    keywords: ['deposito', 'locomotive', 'rotonda', 'stazione europa', 'ferrovia'],
  });
  add({
    id: 'san_giovanni_li_cuti',
    name: 'San Giovanni Li Cuti',
    shortName: 'Li Cuti',
    category: 'Lungomare',
    subtitle: 'Spiaggia lavica · Molo · Borgo marinaro',
    x: liCutiTp.x,
    z: liCutiTp.z,
    keywords: ['spiaggia', 'mare', 'lava', 'lungomare', 'cutilisci', 'molo'],
  });
  add({
    id: 'monumento_caduti',
    name: 'Monumento ai Caduti · Lungomare',
    shortName: 'M. ai Caduti',
    category: 'Lungomare',
    subtitle: 'Esedra · Vele · Viale Ruggero di Lauria',
    x: cadutiTp[0],
    z: cadutiTp[1],
    keywords: ['monumento caduti', 'ruggerro di lauria', 'esedra', 'vele', 'lido bikini'],
  });
  add({
    id: 'piazza_nettuno',
    name: 'Piazza Nettuno & Lungomare',
    shortName: 'P. Nettuno',
    category: 'Lungomare',
    subtitle: 'Fontana del Nettuno · Viale Ruggero di Lauria',
    x: nettunoTp[0],
    z: nettunoTp[1],
    keywords: ['solarium', 'mare', 'ruggero di lauria', 'viale artale alagona'],
  });
  add({
    id: 'ognina',
    name: 'Porticciolo di Ognina',
    shortName: 'Ognina',
    category: 'Lungomare',
    subtitle: 'Santuario · Torre · Piazza Mancini Battaglia',
    x: ogninaTp[0],
    z: ogninaTp[1],
    keywords: ['porto ulisse', 'mare', 'nord', 'lungomare', 'scogliera', 'santuario'],
  });

  // Nord, Borgo, Stadio & Cibali
  add({
    id: 'piazza_cavour_borgo',
    name: 'Piazza Cavour · Fontana di Cerere (Il Borgo)',
    shortName: 'P. Cavour',
    category: 'Nord',
    subtitle: 'Fontana di Cerere · Giardino Jacaranda · Via Etnea',
    x: borgoTp.x,
    z: borgoTp.z,
    keywords: ['borgo', 'cavour', 'cerere', 'tapallara', 'fontana', 'jacaranda', 'via etnea'],
  });
  add({
    id: 'chiosco_del_borgo',
    name: 'Chiosco Bar del Borgo · Piazza Cavour',
    shortName: 'Chiosco Borgo',
    category: 'Nord',
    subtitle: 'Chiosco Storico Liberty · Seltz Limone e Sale',
    x: PIAZZA_CAVOUR_TELEPORTS.chioscoBorgo.x,
    z: PIAZZA_CAVOUR_TELEPORTS.chioscoBorgo.z,
    keywords: ['chiosco', 'borgo', 'seltz', 'consolo', 'cavour', 'via etnea'],
  });
  add({
    id: 'chiesa_sant_agata_borgo',
    name: "Chiesa di Sant'Agata al Borgo",
    shortName: "S. Agata Borgo",
    category: 'Monumenti',
    subtitle: 'Piazza Cavour Nord · Campanile e Orologio',
    x: PIAZZA_CAVOUR_TELEPORTS.santAgataBorgo.x,
    z: PIAZZA_CAVOUR_TELEPORTS.santAgataBorgo.z,
    keywords: ['chiesa', 'sant agata', 'borgo', 'cavour', 'campanile'],
  });
  add({
    id: 'chiesa_ss_sacramento_borgo',
    name: 'Chiesa del SS. Sacramento al Borgo',
    shortName: 'SS. Sacramento',
    category: 'Monumenti',
    subtitle: 'Via Etnea · Piazza Cavour Sud',
    x: PIAZZA_CAVOUR_TELEPORTS.ssSacramentoBorgo.x,
    z: PIAZZA_CAVOUR_TELEPORTS.ssSacramentoBorgo.z,
    keywords: ['chiesa', 'sacramento', 'borgo', 'cavour', 'via etnea'],
  });
  add({
    id: 'tondo_gioeni',
    name: 'Tondo Gioeni · Parco Gioeni Belvedere',
    shortName: 'Tondo Gioeni',
    category: 'Nord',
    subtitle: 'Viale Andrea Doria · Viale Odorico da Pordenone',
    x: TONDO_GIOENI_REAL_COORDS.belvedereX,
    z: TONDO_GIOENI_REAL_COORDS.belvedereZ,
    keywords: ['circonvallazione', 'parco gioeni', 'etna', 'tondo gioeni', 'pordenone', 'doria'],
  });
  add({
    id: 'cittadella_universitaria',
    name: 'Cittadella Universitaria · CUS Catania',
    shortName: 'Cittadella CUS',
    category: 'Nord',
    subtitle: 'Viale Andrea Doria · Via Santa Sofia · Impianti Sportivi',
    x: CITTADELLA_REAL_SPECS.gate[0],
    z: CITTADELLA_REAL_SPECS.gate[1] + 10,
    keywords: ['cittadella', 'cus', 'universita', 'stadio atletica', 'circonvallazione'],
  });
  add({
    id: 'policlinico_universitario',
    name: 'Policlinico Universitario · Elisoccorso',
    shortName: 'Policlinico',
    category: 'Nord',
    subtitle: 'Via Santa Sofia · Piastra Elisoccorso · Circonvallazione',
    x: POLICLINICO_REAL_SPECS.helipad[0],
    z: POLICLINICO_REAL_SPECS.helipad[1],
    keywords: ['policlinico', 'ospedale', 'santa sofia', 'elisoccorso', 'nord'],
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

  // Porto & Sud (strictly on land along Via Cardinale Dusmet / Piazza Alcalà / La Playa)
  if (porto) {
    const portoLand = latLonToWorld(37.4988, 15.0912);
    add({
      id: 'porto_catania',
      name: 'Porto di Catania',
      shortName: 'Porto',
      category: 'Porto & Sud',
      subtitle: 'Via Cardinale Dusmet · Moli · Stazione Marittima',
      x: Math.min(portoLand.x, coastXAtZ(portoLand.z) - 24),
      z: portoLand.z,
      keywords: ['mare', 'nave', 'dusmet', 'sud', 'stazione marittima'],
    });
  }
  add({
    id: 'faro_sciara_biscari',
    name: 'Faro Sciara Biscari · La Playa',
    shortName: 'Faro Biscari',
    category: 'Porto & Sud',
    subtitle: 'Ingresso Litorale La Playa · Viale Kennedy',
    x: PT_FARO_BISCARI_BEACON[0] - 18,
    z: PT_FARO_BISCARI_BEACON[1],
    keywords: ['faro', 'sciara biscari', 'playa', 'kennedy', 'sud'],
  });
  const playaTp = latLonToWorld(37.4865, 15.0842);
  add({
    id: 'la_playa_catania',
    name: 'La Playa · Viale Kennedy',
    shortName: 'La Playa',
    category: 'Porto & Sud',
    subtitle: 'Litorale sabbioso · Pineta & Lidi Balneari',
    x: Math.min(playaTp.x, coastXAtZ(playaTp.z) - 28),
    z: playaTp.z,
    keywords: ['playa', 'spiaggia', 'kennedy', 'mare', 'sud', 'faro biscari'],
  });
  for (const lido of LA_PLAYA_LIDI) {
    if (lido.id !== 'lido_azzurro' && lido.id !== 'lido_capannine') continue;
    add({
      id: lido.id,
      name: lido.name,
      shortName: lido.id === 'lido_azzurro' ? 'Lido Azzurro' : 'Le Capannine',
      category: 'Porto & Sud',
      subtitle: 'Viale Presidente Kennedy · Litorale La Playa',
      x: Math.min(-120, coastXAtZ(lido.zCenter) - 36),
      z: lido.zCenter,
      keywords: ['playa', 'lido', 'spiaggia', 'kennedy', 'mare'],
    });
  }

  // Append unique OSM districts for comprehensive neighborhood search (clamped strictly inland of shoreline)
  for (const d of districts) {
    if (isPointInSea(d.x, d.z, 220)) continue;
    const safeX = Math.min(d.x, coastXAtZ(d.z) - 30);
    const safeZ = d.z;
    const id = `district_${d.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
    const alreadyNear = places.some((p) => Math.hypot(p.x - safeX, p.z - safeZ) < 160);
    if (alreadyNear) continue;
    let cat: MapPlaceItemCategory = 'Centro';
    if (safeX > 1100 && safeZ < 100) cat = 'Lungomare';
    else if (safeZ < -1150) cat = 'Nord';
    else if (safeZ > 280) cat = 'Porto & Sud';
    add({
      id,
      name: d.name,
      shortName: d.name,
      category: cat,
      subtitle: 'Quartiere · Catania',
      x: safeX,
      z: safeZ,
      keywords: ['quartiere', 'zona', 'rione'],
    });
  }

  return places;
}
