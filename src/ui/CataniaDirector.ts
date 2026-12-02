import * as THREE from 'three';
import { corsoPoint, CORSO_PLAZAS } from '../world/corsoItaliaLayout';
import { CATANIA_Z, etneaLocalToWorld } from '../world/duomoEtneaLayout';
import { LANDMARK_BY_ID } from '../world/cataniaMasks';
import { STRUCTURE_BY_ID, specLocalToWorld } from '../world/cataniaRegistry';
import {
  LUNGOMARE_CAMERA_PRESETS,
  LUNGOMARE_METRICS,
  LUNGOMARE_STATIONS,
  lungomareLocalToWorld,
} from '../world/lungomare/lungomareLayout';
import { STADIO_CAMERA_PRESETS } from '../world/stadio/stadioLayout';
import { BENEDETTINI_CAMERA_PRESETS } from '../world/benedettini/benedettiniLayout';
import { CIBALI_CAMERA_PRESETS, CIBALI_POLYLINES } from '../world/cibali/cibaliLayout';
import { MONUMENT_CAMERA_PRESETS } from '../world/monuments/monumentsLayout';
import { STREET_POLYLINES } from '../world/streetPolylines';
import type {
  CoverageManifest,
  MonumentCoverageEntry,
  ScanDistrictId,
  StreetScanEntry,
} from '../world/streetScannerDiff';
import { latLonToWorld, worldToLatLon } from '../world/geoProjection';
import type { CataniaDistrictEntry, StreamerTelemetry } from '../world/osmCataniaStreamer';

export type DirectorMode = 'standard' | 'freefly' | 'tour';

export type MapViewMode = 'standard' | 'coverage';

export type CoverageDistrictFilter = 'all' | ScanDistrictId;

export type CoverageStatusFilter = 'all' | 'missing' | 'covered' | 'monuments';

export type PresetCategory = 'Tutti' | 'Centro' | 'Lungomare' | 'Stadio & Nord' | 'Porto & Sud';

export interface CameraPreset {
  id: string;
  name: string;
  shortName?: string;
  category: Exclude<PresetCategory, 'Tutti'> | 'Salvata' | 'GPS' | 'Quartiere';
  pos: [number, number, number];
  target: [number, number, number];
  /** Safe ground-level world coordinates [x, z] for instant player/vehicle fast travel. */
  teleportPos: [number, number];
  custom?: boolean;
}

export interface DirectorHooks {
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  onRenderFrame: () => void;
  getLocationName: (x: number, z: number) => string;
  getPlayerPosition?: () => { x: number; z: number };
  getTelemetry: () => StreamerTelemetry;
  getDistricts: () => readonly CataniaDistrictEntry[];
  onTeleportPlayer: (x: number, z: number, label?: string) => void;
}

const STORAGE_KEY = 'catania_director_custom_presets_v1';

const MAP_BOUNDS = {
  minX: -1850,
  maxX: 2950,
  minZ: -3100,
  maxZ: 1050,
};

function buildBuiltInPresets(): CameraPreset[] {
  const trento = corsoPoint(CORSO_PLAZAS.trento.sCenter, 0);
  const trentoTp = corsoPoint(CORSO_PLAZAS.trento.sCenter, -4.5);
  const verga = corsoPoint(CORSO_PLAZAS.verga.sCenter, 0);
  const vergaTp = corsoPoint(CORSO_PLAZAS.verga.sCenter, 12);
  const metroItalia = corsoPoint(1500, 0);
  const europa = corsoPoint(CORSO_PLAZAS.europa.sCenter, 0);
  const porto = LANDMARK_BY_ID.porto_catania;

  const duomoCam = specLocalToWorld(-26, 22, STRUCTURE_BY_ID.piazza_duomo_plaza);
  const duomoTgt = {
    x: STRUCTURE_BY_ID.fontana_elefante.x + 18,
    z: STRUCTURE_BY_ID.fontana_elefante.z - 8,
  };
  const duomoTp = specLocalToWorld(-12, 10, STRUCTURE_BY_ID.piazza_duomo_plaza);

  const vbCam = etneaLocalToWorld(28, CATANIA_Z.villaBelliniCenter + 75);
  const vbTgt = etneaLocalToWorld(-40, CATANIA_Z.villaBelliniCenter);
  const vbTp = etneaLocalToWorld(0, CATANIA_Z.villaBelliniCenter + 20);

  const etnaTp = etneaLocalToWorld(0, CATANIA_Z.piazzaCavourBorgo);

  const liCutiTp = lungomareLocalToWorld(LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.sanGiovanniLiCuti.zCenter);
  const nettunoTp = lungomareLocalToWorld(LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.piazzaNettuno.zCenter);
  const ogninaTp = lungomareLocalToWorld(LUNGOMARE_METRICS.roadX, LUNGOMARE_STATIONS.porticcioloOgnina.zCenter + 18);

  const lungomareTeleports: Record<string, [number, number]> = {
    piazza_europa: [europa.x - 16, europa.z + 12],
    san_giovanni_li_cuti: [liCutiTp.x, liCutiTp.z],
    piazza_nettuno_solarium: [nettunoTp.x, nettunoTp.z],
    ognina: [ogninaTp.x, ogninaTp.z],
  };

  const lungomareShort: Record<string, string> = {
    piazza_europa: 'P. Europa',
    san_giovanni_li_cuti: 'Li Cuti',
    piazza_nettuno_solarium: 'P. Nettuno',
    ognina: 'Ognina',
  };

  return [
    {
      id: 'duomo_etnea',
      name: 'Piazza Duomo & Via Etnea',
      shortName: 'Duomo',
      category: 'Centro',
      pos: [duomoCam.x, 18, duomoCam.z],
      target: [duomoTgt.x, 8, duomoTgt.z],
      teleportPos: [duomoTp.x, duomoTp.z],
    },
    {
      id: 'villa_bellini',
      name: 'Villa Bellini & Via Etnea',
      shortName: 'V. Bellini',
      category: 'Centro',
      pos: [vbCam.x, 34, vbCam.z],
      target: [vbTgt.x, 10, vbTgt.z],
      teleportPos: [vbTp.x, vbTp.z],
    },
    {
      id: 'piazza_trento',
      name: 'Piazza Trento',
      shortName: 'P. Trento',
      category: 'Centro',
      pos: [trento.x - 42, 24, trento.z + 38],
      target: [trento.x, 4, trento.z],
      teleportPos: [trentoTp.x, trentoTp.z],
    },
    {
      id: 'piazza_verga',
      name: 'Piazza Giovanni Verga',
      shortName: 'P. Verga',
      category: 'Centro',
      pos: [verga.x - 54, 28, verga.z + 46],
      target: [verga.x, 6, verga.z],
      teleportPos: [vergaTp.x, vergaTp.z],
    },
    {
      id: 'corso_italia_metro',
      name: 'Corso Italia & Metro Italia',
      shortName: 'Corso Italia',
      category: 'Centro',
      pos: [metroItalia.x - 62, 24, metroItalia.z - 22],
      target: [metroItalia.x + 85, 6, metroItalia.z + 12],
      teleportPos: [metroItalia.x, metroItalia.z + 4],
    },
    ...LUNGOMARE_CAMERA_PRESETS.map((p) => ({
      id: p.id,
      name: p.name,
      shortName: lungomareShort[p.id] ?? p.name,
      category: 'Lungomare' as const,
      pos: [...p.pos] as [number, number, number],
      target: [...p.target] as [number, number, number],
      teleportPos: lungomareTeleports[p.id] ?? [p.target[0], p.target[2]],
    })),
    ...STADIO_CAMERA_PRESETS.map((p) => ({
      id: p.id,
      name: p.name,
      shortName: p.id === 'stadio_massimino' ? 'Stadio' : p.id === 'stadio_campo' ? 'Campo' : '50 Volti',
      category: 'Stadio & Nord' as const,
      pos: [...p.pos] as [number, number, number],
      target: [...p.target] as [number, number, number],
      teleportPos: [...p.teleportPos] as [number, number],
    })),
    ...CIBALI_CAMERA_PRESETS.map((p) => ({
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      category: p.category,
      pos: [...p.pos] as [number, number, number],
      target: [...p.target] as [number, number, number],
      teleportPos: [...p.teleportPos] as [number, number],
    })),
    ...MONUMENT_CAMERA_PRESETS.map((p) => ({
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      category: p.category,
      pos: [...p.pos] as [number, number, number],
      target: [...p.target] as [number, number, number],
      teleportPos: [...p.teleportPos] as [number, number],
    })),
    ...BENEDETTINI_CAMERA_PRESETS.map((p) => ({
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      category: p.category,
      pos: [...p.pos] as [number, number, number],
      target: [...p.target] as [number, number, number],
      teleportPos: [...p.teleportPos] as [number, number],
    })),
    {
      id: 'porto_catania',
      name: 'Porto di Catania',
      shortName: 'Porto',
      category: 'Porto & Sud',
      pos: [porto.x + 210, 68, porto.z + 180],
      target: [porto.x - 10, 6, porto.z - 10],
      teleportPos: [porto.x - 150, porto.z - 60],
    },
    {
      id: 'panoramica_etna',
      name: 'Panoramica Catania + Etna',
      shortName: 'Etna Vista',
      category: 'Stadio & Nord',
      pos: [520, 340, 640],
      target: [-260, 120, -2800],
      teleportPos: [etnaTp.x, etnaTp.z],
    },
  ];
}

const CATEGORY_COLORS: Record<string, string> = {
  Centro: '#ffd166',
  Lungomare: '#4cc9f0',
  'Stadio & Nord': '#ef476f',
  'Porto & Sud': '#f79256',
  Salvata: '#a8e6cf',
};

/**
 * Intuitive Catania 3D Map, Fast-Travel & Camera Director Hub.
 * Hidden from main gameplay HUD — opened via Pause Menu ("Mappa & Regia") or M key.
 * Uses zero backdrop-filter over the WebGL canvas to preserve full GPU/SwiftShader speed.
 */
export class CataniaDirector {
  private hooks: DirectorHooks;
  private mode: DirectorMode = 'standard';
  private isOpen = false;
  private builtInPresets: CameraPreset[] = buildBuiltInPresets();
  private customPresets: CameraPreset[] = [];
  private activeCategory: PresetCategory = 'Tutti';

  // Interactive 2D map & Street Scanner Coverage state
  private mapCanvas: HTMLCanvasElement;
  private mapCtx: CanvasRenderingContext2D;
  private mapSelection: { name: string; x: number; z: number; preset?: CameraPreset } | null = null;
  private hoveredPinId: string | null = null;
  private mapActionBarEl: HTMLDivElement;
  private mapViewMode: MapViewMode = 'standard';
  private coverageData: CoverageManifest | null = null;
  private coverageLoading = false;
  private coverageError: string | null = null;
  private covDistrictFilter: CoverageDistrictFilter = 'all';
  private covStatusFilter: CoverageStatusFilter = 'all';
  private selectedCoverageStreetId: string | null = null;
  private selectedCoverageMonumentId: string | null = null;

  // Free-fly camera state
  private flyPos = new THREE.Vector3();
  private flyYaw = 0;
  private flyPitch = -0.18;
  private flySpeed = 75;
  private flyKeys = new Set<string>();
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Smooth damped transition / cinematic tour state
  private transitionActive = false;
  private transGoalPos = new THREE.Vector3();
  private transGoalTarget = new THREE.Vector3();
  private transCurTarget = new THREE.Vector3();
  private tourIndex = 0;
  private tourTimer = 0;

  // Video recording state
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private isRecording = false;

  // FPS smoothing
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private telemetryTimer = 0;

  // DOM Elements
  private rootEl: HTMLDivElement;
  private toggleBtn: HTMLButtonElement;
  private panelEl: HTMLElement;
  private zoneSubtitleEl: HTMLDivElement;
  private modeBtns: Record<DirectorMode, HTMLButtonElement>;
  private viewModeBtns: Record<MapViewMode, HTMLButtonElement>;
  private catRowEl: HTMLDivElement;
  private catBtns = new Map<PresetCategory, HTMLButtonElement>();
  private covControlsEl: HTMLDivElement;
  private covMetricsEl: HTMLDivElement;
  private covLegendEl: HTMLDivElement;
  private covDistBtns = new Map<CoverageDistrictFilter, HTMLButtonElement>();
  private covStatBtns = new Map<CoverageStatusFilter, HTMLButtonElement>();
  private presetListEl: HTMLDivElement;
  private searchInput: HTMLInputElement;
  private latLonInput: HTMLInputElement;
  private speedSlider: HTMLInputElement;
  private speedValueEl: HTMLSpanElement;
  private telemetryEl: HTMLDivElement;
  private recordBtn: HTMLButtonElement;
  private statusNoteEl: HTMLDivElement;

  constructor(hooks: DirectorHooks) {
    this.hooks = hooks;
    this.customPresets = this.loadCustomPresets();
    this.injectStyles();

    this.rootEl = document.createElement('div');
    this.rootEl.className = 'ct-director-root';
    document.body.appendChild(this.rootEl);

    // Discreet OpenStreetMap ODbL attribution
    const attrib = document.createElement('div');
    attrib.className = 'ct-osm-attrib';
    attrib.textContent = 'Map data © OpenStreetMap contributors (ODbL)';
    this.rootEl.appendChild(attrib);

    // Hidden from main gameplay HUD — opened from Pause Menu or M key
    this.toggleBtn = document.createElement('button');
    this.toggleBtn.type = 'button';
    this.toggleBtn.className = 'ct-director-toggle';
    this.toggleBtn.textContent = 'Mappa & Regia [M]';
    this.toggleBtn.style.display = 'none';
    this.toggleBtn.setAttribute('aria-hidden', 'true');
    this.toggleBtn.addEventListener('click', () => this.togglePanel());
    this.rootEl.appendChild(this.toggleBtn);

    // Main Mappa & Regia Drawer
    this.panelEl = document.createElement('aside');
    this.panelEl.className = 'ct-director-panel';
    this.panelEl.style.display = 'none';
    this.panelEl.setAttribute('aria-label', 'Mappa di Catania e Regia 3D');
    this.rootEl.appendChild(this.panelEl);

    // 1. Header with live zone subtitle
    const header = document.createElement('div');
    header.className = 'ct-director-head';
    const titleBox = document.createElement('div');
    titleBox.className = 'ct-head-titles';
    const titleEl = document.createElement('div');
    titleEl.className = 'ct-director-title';
    titleEl.textContent = 'MAPPA & SPOSTAMENTO RAPIDO';
    this.zoneSubtitleEl = document.createElement('div');
    this.zoneSubtitleEl.className = 'ct-director-sub';
    this.zoneSubtitleEl.textContent = 'Catania · Clicca una meta per andare subito lì';
    titleBox.append(titleEl, this.zoneSubtitleEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ct-btn-icon';
    closeBtn.textContent = '✕';
    closeBtn.title = 'Chiudi [M]';
    closeBtn.addEventListener('click', () => this.togglePanel(false));
    header.append(titleBox, closeBtn);
    this.panelEl.appendChild(header);

    // 2. Mode Switcher (Gioco / Volo 3D / Tour)
    const modeRow = document.createElement('div');
    modeRow.className = 'ct-mode-row';
    const makeModeBtn = (m: DirectorMode, label: string, hint: string) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ct-mode-btn';
      b.innerHTML = `<span class="ct-mode-main">${label}</span><span class="ct-mode-hint">${hint}</span>`;
      b.addEventListener('click', () => this.setMode(m));
      modeRow.appendChild(b);
      return b;
    };
    this.modeBtns = {
      standard: makeModeBtn('standard', 'Gioco', 'Personaggio'),
      freefly: makeModeBtn('freefly', 'Volo 3D', 'WASD + Mouse'),
      tour: makeModeBtn('tour', 'Tour', 'Automatico'),
    };
    this.panelEl.appendChild(modeRow);

    // 3. Interactive 2D Catania Map with Segmented Mappa / Copertura Vie Layer Toggle
    const mapWrap = document.createElement('div');
    mapWrap.className = 'ct-map-wrap';

    const mapLayerBar = document.createElement('div');
    mapLayerBar.className = 'ct-view-seg';
    const makeViewBtn = (vm: MapViewMode, label: string) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ct-seg-btn' + (vm === this.mapViewMode ? ' active' : '');
      b.textContent = label;
      b.dataset.mapView = vm;
      b.addEventListener('click', () => this.setMapViewMode(vm));
      mapLayerBar.appendChild(b);
      return b;
    };
    this.viewModeBtns = {
      standard: makeViewBtn('standard', 'Mappa Mete'),
      coverage: makeViewBtn('coverage', 'Copertura Vie'),
    };
    mapWrap.appendChild(mapLayerBar);

    this.mapCanvas = document.createElement('canvas');
    this.mapCanvas.width = 344;
    this.mapCanvas.height = 164;
    this.mapCanvas.className = 'ct-map-canvas';
    this.mapCanvas.title = 'Clicca un punto o un segnaposto per spostarti subito lì';
    this.mapCtx = this.mapCanvas.getContext('2d')!;
    mapWrap.appendChild(this.mapCanvas);

    // Compact coverage legend (shown only in Copertura Vie mode — zero pills, plain text + line swatch)
    this.covLegendEl = document.createElement('div');
    this.covLegendEl.className = 'ct-cov-legend';
    this.covLegendEl.style.display = 'none';
    this.covLegendEl.innerHTML =
      `<span class="ct-leg-item"><i class="ct-leg-line ct-leg-hero"></i>Hero</span>` +
      `<span class="ct-leg-sep">·</span>` +
      `<span class="ct-leg-item"><i class="ct-leg-line ct-leg-sec"></i>Settore</span>` +
      `<span class="ct-leg-sep">·</span>` +
      `<span class="ct-leg-item"><i class="ct-leg-line ct-leg-miss"></i>Mancanti</span>` +
      `<span class="ct-leg-sep">·</span>` +
      `<span class="ct-leg-item"><i class="ct-leg-dia">◆</i>Monumenti</span>`;
    mapWrap.appendChild(this.covLegendEl);

    this.mapActionBarEl = document.createElement('div');
    this.mapActionBarEl.className = 'ct-map-bar';
    this.mapActionBarEl.innerHTML = `<span class="ct-map-bar-hint">Clicca un punto sulla mappa o scegli una meta qui sotto</span>`;
    mapWrap.appendChild(this.mapActionBarEl);
    this.panelEl.appendChild(mapWrap);

    this.bindMapInteractions();

    // 4A. Standard Category Filters (shown in Mappa Mete mode)
    this.catRowEl = document.createElement('div');
    this.catRowEl.className = 'ct-cat-row';
    const cats: PresetCategory[] = ['Tutti', 'Centro', 'Lungomare', 'Stadio & Nord', 'Porto & Sud'];
    for (const c of cats) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ct-cat-btn' + (c === this.activeCategory ? ' active' : '');
      btn.textContent = c === 'Stadio & Nord' ? 'Stadio' : c === 'Porto & Sud' ? 'Porto' : c;
      btn.addEventListener('click', () => {
        this.activeCategory = c;
        this.catBtns.forEach((el, key) => el.classList.toggle('active', key === c));
        this.renderPresetList();
        this.drawInteractiveMap();
      });
      this.catBtns.set(c, btn);
      this.catRowEl.appendChild(btn);
    }
    this.panelEl.appendChild(this.catRowEl);

    // 4B. Coverage Scanner Filters & Tabular Summary Strip (shown only in Copertura Vie mode)
    this.covControlsEl = document.createElement('div');
    this.covControlsEl.className = 'ct-cov-controls';
    this.covControlsEl.style.display = 'none';

    this.covMetricsEl = document.createElement('div');
    this.covMetricsEl.className = 'ct-cov-metrics';
    this.covMetricsEl.textContent = 'Caricamento indice copertura vie...';
    this.covControlsEl.appendChild(this.covMetricsEl);

    const distRow = document.createElement('div');
    distRow.className = 'ct-cov-row';
    const distOptions: [CoverageDistrictFilter, string][] = [
      ['all', 'Tutti'],
      ['centro_storico', 'Centro Storico'],
      ['est_picanello', 'Est · Picanello'],
      ['nord', 'Nord'],
    ];
    for (const [id, label] of distOptions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ct-cat-btn' + (id === this.covDistrictFilter ? ' active' : '');
      btn.textContent = label;
      btn.addEventListener('click', () => {
        this.covDistrictFilter = id;
        this.covDistBtns.forEach((el, k) => el.classList.toggle('active', k === id));
        this.renderCoverageSummary();
        this.renderPresetList();
        this.drawInteractiveMap();
      });
      this.covDistBtns.set(id, btn);
      distRow.appendChild(btn);
    }
    this.covControlsEl.appendChild(distRow);

    const statRow = document.createElement('div');
    statRow.className = 'ct-cov-row';
    const statOptions: [CoverageStatusFilter, string][] = [
      ['all', 'Tutte'],
      ['missing', 'Mancanti'],
      ['covered', 'Coperte'],
      ['monuments', 'Monumenti'],
    ];
    for (const [id, label] of statOptions) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ct-cat-btn' + (id === this.covStatusFilter ? ' active' : '');
      btn.textContent = label;
      btn.addEventListener('click', () => {
        this.covStatusFilter = id;
        this.covStatBtns.forEach((el, k) => el.classList.toggle('active', k === id));
        this.renderPresetList();
        this.drawInteractiveMap();
      });
      this.covStatBtns.set(id, btn);
      statRow.appendChild(btn);
    }
    this.covControlsEl.appendChild(statRow);
    this.panelEl.appendChild(this.covControlsEl);

    this.searchInput = document.createElement('input');
    this.searchInput.type = 'text';
    this.searchInput.className = 'ct-input';
    this.searchInput.placeholder = 'Cerca piazza, via, monumento o quartiere...';
    this.searchInput.addEventListener('input', () => this.renderPresetList());
    this.panelEl.appendChild(this.searchInput);

    // 5. Destination / Scanned Street Cards with One-Click Fast Travel ("Vai") & Scenic Camera ("Vola")
    this.presetListEl = document.createElement('div');
    this.presetListEl.className = 'ct-preset-list';
    this.panelEl.appendChild(this.presetListEl);

    // 6. Collapsible Advanced Regia Tools (uncluttered by default!)
    const advDetails = document.createElement('details');
    advDetails.className = 'ct-adv';
    const advSummary = document.createElement('summary');
    advSummary.className = 'ct-adv-summary';
    advSummary.textContent = 'Strumenti Regia Avanzati (GPS · Volo · Foto · Video)';
    advDetails.appendChild(advSummary);

    const advBody = document.createElement('div');
    advBody.className = 'ct-adv-body';

    // Free-Fly Speed
    const speedRow = document.createElement('div');
    speedRow.className = 'ct-row-between';
    speedRow.innerHTML = `<label class="ct-label" for="ct-fly-speed">Velocità Volo 3D</label>`;
    this.speedValueEl = document.createElement('span');
    this.speedValueEl.className = 'ct-mono';
    this.speedValueEl.textContent = `${this.flySpeed} u/s`;
    speedRow.appendChild(this.speedValueEl);
    advBody.appendChild(speedRow);

    this.speedSlider = document.createElement('input');
    this.speedSlider.id = 'ct-fly-speed';
    this.speedSlider.type = 'range';
    this.speedSlider.min = '12';
    this.speedSlider.max = '260';
    this.speedSlider.value = String(this.flySpeed);
    this.speedSlider.className = 'ct-slider';
    this.speedSlider.addEventListener('input', () => {
      this.flySpeed = Number(this.speedSlider.value);
      this.speedValueEl.textContent = `${this.flySpeed} u/s`;
    });
    advBody.appendChild(this.speedSlider);

    // Teleport player to current camera position
    const tpHereBtn = document.createElement('button');
    tpHereBtn.type = 'button';
    tpHereBtn.className = 'ct-btn ct-btn-wide';
    tpHereBtn.textContent = 'Teletrasporta giocatore alla posizione camera';
    tpHereBtn.addEventListener('click', () => {
      const p = this.hooks.camera.position;
      this.fastTravelTo(p.x, p.z, this.hooks.getLocationName(p.x, p.z));
    });
    advBody.appendChild(tpHereBtn);

    // Direct Lat/Lon GPS input
    const latLonRow = document.createElement('div');
    latLonRow.className = 'ct-latlon-row';
    this.latLonInput = document.createElement('input');
    this.latLonInput.type = 'text';
    this.latLonInput.className = 'ct-input';
    this.latLonInput.placeholder = 'GPS lat, lon (es. 37.5159, 15.0717)';
    const tpLatLonBtn = document.createElement('button');
    tpLatLonBtn.type = 'button';
    tpLatLonBtn.className = 'ct-btn ct-btn-go';
    tpLatLonBtn.textContent = 'Vai';
    tpLatLonBtn.addEventListener('click', () => this.goToLatLonInput(true));
    const flyLatLonBtn = document.createElement('button');
    flyLatLonBtn.type = 'button';
    flyLatLonBtn.className = 'ct-btn';
    flyLatLonBtn.textContent = 'Vola';
    flyLatLonBtn.addEventListener('click', () => this.goToLatLonInput(false));
    this.latLonInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.goToLatLonInput(true);
    });
    latLonRow.append(this.latLonInput, tpLatLonBtn, flyLatLonBtn);
    advBody.appendChild(latLonRow);

    // Save / Export / Import custom presets
    const presetTools = document.createElement('div');
    presetTools.className = 'ct-btn-group-3';
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'ct-btn';
    saveBtn.textContent = '+ Salva vista';
    saveBtn.addEventListener('click', () => this.saveCurrentView());
    const expBtn = document.createElement('button');
    expBtn.type = 'button';
    expBtn.className = 'ct-btn';
    expBtn.textContent = 'Export JSON';
    expBtn.addEventListener('click', () => this.exportCustomPresets());
    const impBtn = document.createElement('button');
    impBtn.type = 'button';
    impBtn.className = 'ct-btn';
    impBtn.textContent = 'Import JSON';
    const impFile = document.createElement('input');
    impFile.type = 'file';
    impFile.accept = 'application/json';
    impFile.style.display = 'none';
    impFile.addEventListener('change', () => this.importCustomPresets(impFile));
    impBtn.addEventListener('click', () => impFile.click());
    presetTools.append(saveBtn, expBtn, impBtn, impFile);
    advBody.appendChild(presetTools);

    // Media Capture Row (PNG Screenshot + WebM Video)
    const capRow = document.createElement('div');
    capRow.className = 'ct-cap-row';
    const shotBtn = document.createElement('button');
    shotBtn.type = 'button';
    shotBtn.className = 'ct-btn';
    shotBtn.textContent = 'Screenshot PNG';
    shotBtn.addEventListener('click', () => this.captureScreenshot());
    this.recordBtn = document.createElement('button');
    this.recordBtn.type = 'button';
    this.recordBtn.className = 'ct-btn';
    this.recordBtn.textContent = 'Registra WebM';
    this.recordBtn.addEventListener('click', () => this.toggleRecording());
    capRow.append(shotBtn, this.recordBtn);
    advBody.appendChild(capRow);

    // Compact Telemetry Footer inside Advanced tools
    this.telemetryEl = document.createElement('div');
    this.telemetryEl.className = 'ct-telemetry';
    advBody.appendChild(this.telemetryEl);

    advDetails.appendChild(advBody);
    this.panelEl.appendChild(advDetails);

    this.statusNoteEl = document.createElement('div');
    this.statusNoteEl.className = 'ct-status-note';
    this.panelEl.appendChild(this.statusNoteEl);

    this.bindInputListeners();
    this.updateModeButtons();
    this.renderPresetList();
    this.drawInteractiveMap();
  }

  private injectStyles(): void {
    const existing = document.getElementById('ct-director-style');
    if (existing) existing.remove();
    const style = document.createElement('style');
    style.id = 'ct-director-style';
    style.textContent = `
      .ct-director-root { position: fixed; inset: 0; pointer-events: none; z-index: 45; font-family: "Space Grotesk", system-ui, sans-serif; color: #eef2f7; }
      .ct-director-toggle { display: none; }
      .ct-osm-attrib {
        pointer-events: none; position: fixed; right: 12px; bottom: 8px;
        background: rgba(10, 14, 21, 0.72); color: rgba(226, 234, 245, 0.82);
        font-size: 10px; padding: 3px 7px; border-radius: 4px; letter-spacing: 0.02em;
      }
      .ct-director-panel {
        pointer-events: auto; position: fixed; top: 16px; left: 16px; width: min(374px, calc(100vw - 24px));
        max-height: calc(100vh - 76px);
        display: flex; flex-direction: column; gap: 9px; padding: 13px;
        background: #0d131d; border: 1px solid rgba(255, 255, 255, 0.16);
        border-radius: 12px; box-shadow: 0 20px 52px rgba(0, 0, 0, 0.68); overflow-y: auto;
        scrollbar-width: thin; scrollbar-color: rgba(255,255,255,0.2) transparent;
      }
      .ct-director-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; border-bottom: 1px solid rgba(255,255,255,0.09); padding-bottom: 8px; }
      .ct-head-titles { min-width: 0; }
      .ct-director-title { font-size: 12px; font-weight: 800; letter-spacing: 0.09em; color: #ffd166; }
      .ct-director-sub { font-size: 11px; color: #9db0c9; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .ct-btn-icon {
        background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.14); border-radius: 6px;
        color: #c8d3e3; cursor: pointer; font-size: 13px; width: 28px; height: 28px; flex: 0 0 auto;
      }
      .ct-btn-icon:hover { background: rgba(255,255,255,0.14); color: #fff; }

      .ct-mode-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
      .ct-mode-btn {
        display: flex; flex-direction: column; align-items: center; gap: 1px;
        background: rgba(255,255,255,0.05); color: #dce4f0; border: 1px solid rgba(255,255,255,0.12);
        border-radius: 8px; padding: 6px 4px; cursor: pointer; transition: background 0.14s, border-color 0.14s;
      }
      .ct-mode-btn:hover { background: rgba(255,255,255,0.1); }
      .ct-mode-main { font-size: 11.5px; font-weight: 700; }
      .ct-mode-hint { font-size: 9.5px; opacity: 0.68; }
      .ct-mode-btn.active { background: #ffd166; color: #171206; border-color: #ffd166; }
      .ct-mode-btn.active .ct-mode-hint { opacity: 0.8; }

      .ct-map-wrap {
        display: flex; flex-direction: column; gap: 6px;
        background: #080d15; border: 1px solid rgba(255,255,255,0.12); border-radius: 9px; padding: 6px;
      }
      .ct-map-canvas {
        width: 100%; height: 186px; display: block; border-radius: 6px; cursor: crosshair;
      }
      .ct-map-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        min-height: 28px; padding: 2px 3px; font-size: 11px; color: #b7c8df;
      }
      .ct-map-bar-hint { color: #8da2be; font-size: 10.5px; }
      .ct-map-bar-name { font-weight: 700; color: #f3f7fc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .ct-map-bar-actions { display: flex; gap: 5px; flex-shrink: 0; }

      .ct-cat-row { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; }
      .ct-cat-btn {
        background: rgba(255,255,255,0.05); color: #b9c7db; border: 1px solid rgba(255,255,255,0.1);
        border-radius: 6px; padding: 5px 2px; font-size: 10.5px; font-weight: 700; cursor: pointer;
      }
      .ct-cat-btn:hover { color: #fff; background: rgba(255,255,255,0.1); }
      .ct-cat-btn.active { background: rgba(255, 209, 102, 0.18); border-color: rgba(255, 209, 102, 0.55); color: #ffd87a; }

      .ct-input {
        width: 100%; box-sizing: border-box; background: rgba(255,255,255,0.06); color: #f2f5fa;
        border: 1px solid rgba(255,255,255,0.14); border-radius: 7px; padding: 7px 9px; font-size: 12px; outline: none;
      }
      .ct-input:focus { border-color: #ffd166; }

      .ct-preset-list { display: flex; flex-direction: column; gap: 5px; min-height: 118px; max-height: 224px; overflow-y: auto; padding-right: 2px; flex: 1 1 130px; }
      .ct-preset-item {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.09);
        border-radius: 8px; padding: 7px 9px; color: #edf2f8; transition: border-color 0.14s, background 0.14s;
      }
      .ct-preset-item:hover { background: rgba(255,255,255,0.08); border-color: rgba(255, 209, 102, 0.42); }
      .ct-preset-info { min-width: 0; flex: 1 1 auto; }
      .ct-preset-name { font-size: 12px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .ct-preset-cat { display: flex; align-items: center; gap: 5px; font-size: 10px; color: #8da2bd; margin-top: 1px; }
      .ct-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; flex: 0 0 auto; }
      .ct-preset-actions { display: flex; align-items: center; gap: 4px; flex: 0 0 auto; }

      .ct-btn, .ct-btn-xs {
        background: rgba(255,255,255,0.08); color: #eef3fa; border: 1px solid rgba(255,255,255,0.16);
        border-radius: 6px; cursor: pointer; font-weight: 700; transition: background 0.12s, border-color 0.12s;
      }
      .ct-btn { padding: 6px 9px; font-size: 11px; }
      .ct-btn-xs { padding: 4px 8px; font-size: 10.5px; }
      .ct-btn-go {
        background: #ffd166; color: #191306; border-color: #ffd166;
      }
      .ct-btn-go:hover { background: #ffdf8c; border-color: #ffdf8c; }
      .ct-btn:not(.ct-btn-go):hover, .ct-btn-xs:not(.ct-btn-go):hover {
        background: rgba(255, 255, 255, 0.16); border-color: rgba(255, 255, 255, 0.35);
      }
      .ct-btn-wide { width: 100%; }
      .ct-btn.recording { background: #c53c2e; border-color: #e65848; color: #fff; }

      .ct-adv {
        background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1);
        border-radius: 8px; padding: 7px 9px;
      }
      .ct-adv-summary { cursor: pointer; font-size: 11px; font-weight: 700; color: #b5c6dc; user-select: none; }
      .ct-adv-body { display: flex; flex-direction: column; gap: 7px; margin-top: 9px; }
      .ct-row-between { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .ct-label { font-size: 10px; font-weight: 700; letter-spacing: 0.06em; color: #9eb0c8; text-transform: uppercase; }
      .ct-mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; color: #d9e5f5; }
      .ct-slider { width: 100%; accent-color: #ffd166; cursor: pointer; }
      .ct-latlon-row { display: grid; grid-template-columns: 1fr auto auto; gap: 5px; }
      .ct-btn-group-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; }
      .ct-cap-row { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
      .ct-telemetry {
        background: rgba(5, 9, 15, 0.9); border: 1px solid rgba(255,255,255,0.09); border-radius: 6px;
        padding: 7px 8px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px;
        line-height: 1.48; color: #b7c8df;
      }
      .ct-view-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
      .ct-seg-btn {
        background: rgba(255,255,255,0.05); color: #9eb3cc; border: 1px solid rgba(255,255,255,0.1);
        border-radius: 6px; padding: 5px 6px; font-size: 11px; font-weight: 700; cursor: pointer;
        transition: background 0.12s, color 0.12s, border-color 0.12s;
      }
      .ct-seg-btn:hover { color: #fff; background: rgba(255,255,255,0.1); }
      .ct-seg-btn.active { background: rgba(255, 209, 102, 0.2); border-color: rgba(255, 209, 102, 0.6); color: #ffd87a; }
      .ct-cov-legend {
        display: flex; align-items: center; flex-wrap: wrap; gap: 5px;
        font-size: 10px; color: #a9bdd6; padding: 1px 2px;
        font-variant-numeric: tabular-nums;
      }
      .ct-leg-item { display: inline-flex; align-items: center; gap: 4px; }
      .ct-leg-sep { color: rgba(255,255,255,0.28); }
      .ct-leg-line { display: inline-block; width: 12px; height: 2px; }
      .ct-leg-hero { background: #ffd166; }
      .ct-leg-sec { background: #4cc9f0; }
      .ct-leg-miss { border-top: 2px dashed #ff7b54; height: 0; }
      .ct-leg-dia { font-style: normal; color: #ffd166; font-size: 10px; line-height: 1; }
      .ct-cov-controls { display: flex; flex-direction: column; gap: 5px; }
      .ct-cov-metrics {
        font-size: 11px; color: #d5e2f2; font-variant-numeric: tabular-nums;
        padding: 2px 1px; line-height: 1.4;
      }
      .ct-cov-metrics strong { color: #ffd166; font-weight: 700; }
      .ct-cov-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; }
      .ct-cov-status-miss { color: #ff8c69; font-weight: 700; }
      .ct-cov-status-hero { color: #ffd166; font-weight: 700; }
      .ct-cov-status-sec { color: #67d6f7; font-weight: 700; }
      .ct-cov-status-mon { color: #f6e09a; font-weight: 700; }
      .ct-preset-item.selected { border-color: #ffd166; background: rgba(255, 209, 102, 0.12); }
      .ct-status-note { font-size: 11px; color: #ffd166; min-height: 14px; font-weight: 600; }
    `;
    document.head.appendChild(style);
  }

  // ————— Interactive 2D Fast-Travel Map —————

  private worldToMap(wx: number, wz: number): { px: number; py: number } {
    const w = this.mapCanvas.width;
    const h = this.mapCanvas.height;
    const pad = 14;
    const tx = (wx - MAP_BOUNDS.minX) / (MAP_BOUNDS.maxX - MAP_BOUNDS.minX);
    const tz = (wz - MAP_BOUNDS.minZ) / (MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ);
    return {
      px: pad + tx * (w - pad * 2),
      py: pad + tz * (h - pad * 2),
    };
  }

  private mapToWorld(px: number, py: number): { x: number; z: number } {
    const w = this.mapCanvas.width;
    const h = this.mapCanvas.height;
    const pad = 14;
    const tx = Math.max(0, Math.min(1, (px - pad) / (w - pad * 2)));
    const tz = Math.max(0, Math.min(1, (py - pad) / (h - pad * 2)));
    return {
      x: MAP_BOUNDS.minX + tx * (MAP_BOUNDS.maxX - MAP_BOUNDS.minX),
      z: MAP_BOUNDS.minZ + tz * (MAP_BOUNDS.maxZ - MAP_BOUNDS.minZ),
    };
  }

  private findPinAt(px: number, py: number): CameraPreset | null {
    let best: CameraPreset | null = null;
    let bestDist = 14;
    for (const p of this.builtInPresets) {
      if (p.id === 'stadio_murales_cifali' || p.id === 'stadio_campo' || p.id === 'panoramica_etna') continue;
      const pt = this.worldToMap(p.teleportPos[0], p.teleportPos[1]);
      const d = Math.hypot(px - pt.px, py - pt.py);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private bindMapInteractions(): void {
    const getCanvasXY = (ev: MouseEvent) => {
      const rect = this.mapCanvas.getBoundingClientRect();
      return {
        px: ((ev.clientX - rect.left) / rect.width) * this.mapCanvas.width,
        py: ((ev.clientY - rect.top) / rect.height) * this.mapCanvas.height,
      };
    };

    this.mapCanvas.addEventListener('mousemove', (ev) => {
      const { px, py } = getCanvasXY(ev);
      const pin = this.findPinAt(px, py);
      const nextId = pin ? pin.id : null;
      this.mapCanvas.style.cursor = pin ? 'pointer' : 'crosshair';
      if (nextId !== this.hoveredPinId) {
        this.hoveredPinId = nextId;
        this.drawInteractiveMap();
      }
    });

    this.mapCanvas.addEventListener('mouseleave', () => {
      if (this.hoveredPinId !== null) {
        this.hoveredPinId = null;
        this.drawInteractiveMap();
      }
    });

    this.mapCanvas.addEventListener('click', (ev) => {
      const { px, py } = getCanvasXY(ev);
      const pin = this.findPinAt(px, py);
      if (pin) {
        this.mapSelection = {
          name: pin.name,
          x: pin.teleportPos[0],
          z: pin.teleportPos[1],
          preset: pin,
        };
      } else {
        const w = this.mapToWorld(px, py);
        const loc = this.hooks.getLocationName(w.x, w.z);
        this.mapSelection = { name: loc, x: w.x, z: w.z };
      }
      this.renderMapActionBar();
      this.drawInteractiveMap();
    });

    this.mapCanvas.addEventListener('dblclick', (ev) => {
      const { px, py } = getCanvasXY(ev);
      const pin = this.findPinAt(px, py);
      if (pin) {
        this.fastTravelTo(pin.teleportPos[0], pin.teleportPos[1], pin.name);
      } else {
        const w = this.mapToWorld(px, py);
        this.fastTravelTo(w.x, w.z, this.hooks.getLocationName(w.x, w.z));
      }
    });
  }

  private renderMapActionBar(): void {
    const sel = this.mapSelection;
    if (!sel) {
      this.mapActionBarEl.innerHTML = `<span class="ct-map-bar-hint">Clicca un punto o segnaposto sulla mappa per spostarti subito</span>`;
      return;
    }
    this.mapActionBarEl.innerHTML = '';
    const nameEl = document.createElement('span');
    nameEl.className = 'ct-map-bar-name';
    nameEl.textContent = sel.name;

    const actions = document.createElement('div');
    actions.className = 'ct-map-bar-actions';

    const goBtn = document.createElement('button');
    goBtn.type = 'button';
    goBtn.className = 'ct-btn-xs ct-btn-go';
    goBtn.textContent = 'Vai lì';
    goBtn.addEventListener('click', () => this.fastTravelTo(sel.x, sel.z, sel.name));

    const flyBtn = document.createElement('button');
    flyBtn.type = 'button';
    flyBtn.className = 'ct-btn-xs';
    flyBtn.textContent = 'Vista 3D';
    flyBtn.addEventListener('click', () => {
      if (sel.preset) {
        this.startTransitionToPreset(sel.preset);
      } else {
        this.startTransitionToPreset({
          id: 'map_click_view',
          name: sel.name,
          category: 'Centro',
          pos: [sel.x + 42, 46, sel.z + 52],
          target: [sel.x, 4, sel.z],
          teleportPos: [sel.x, sel.z],
        });
      }
    });

    actions.append(goBtn, flyBtn);
    this.mapActionBarEl.append(nameEl, actions);
  }

  private drawInteractiveMap(): void {
    const ctx = this.mapCtx;
    const w = this.mapCanvas.width;
    const h = this.mapCanvas.height;

    // 1. Land & Ionian Sea background
    ctx.fillStyle = '#141c28';
    ctx.fillRect(0, 0, w, h);

    // Ionian Sea polygon on East/South-East coast (exact 1:1 Pure North Lungomare + Porto)
    const cN = lungomareLocalToWorld(LUNGOMARE_METRICS.coastX, LUNGOMARE_METRICS.zNorthEnd);
    const cOgn = lungomareLocalToWorld(LUNGOMARE_METRICS.coastX, LUNGOMARE_STATIONS.porticcioloOgnina.zCenter);
    const cEur = lungomareLocalToWorld(LUNGOMARE_METRICS.coastX, LUNGOMARE_STATIONS.piazzaEuropa.belvedereZ);
    const cS = lungomareLocalToWorld(LUNGOMARE_METRICS.coastX, LUNGOMARE_METRICS.zSouthEnd);
    const seaPts: [number, number][] = [
      [cN.x, MAP_BOUNDS.minZ],
      [cN.x, cN.z],
      [cOgn.x, cOgn.z],
      [cEur.x, cEur.z],
      [cS.x, cS.z],
      [1120, 120],
      [740, 740],
      [280, 760],
      [260, MAP_BOUNDS.maxZ],
      [MAP_BOUNDS.maxX, MAP_BOUNDS.maxZ],
      [MAP_BOUNDS.maxX, MAP_BOUNDS.minZ],
    ];
    ctx.beginPath();
    seaPts.forEach(([wx, wz], idx) => {
      const p = this.worldToMap(wx, wz);
      if (idx === 0) ctx.moveTo(p.px, p.py);
      else ctx.lineTo(p.px, p.py);
    });
    ctx.closePath();
    ctx.fillStyle = '#0c2c4a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(76, 201, 240, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Subtle sea label
    ctx.font = '700 9px "Space Grotesk", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(130, 210, 245, 0.55)';
    ctx.textAlign = 'right';
    ctx.fillText('MAR IONIO', w - 10, h - 10);

    // 2. Primary Catania Road Arteries (exact 1:1 Pure Geographic North)
    const drawArtery = (pts: [number, number][], color: string, width: number) => {
      ctx.beginPath();
      pts.forEach(([wx, wz], idx) => {
        const p = this.worldToMap(wx, wz);
        if (idx === 0) ctx.moveTo(p.px, p.py);
        else ctx.lineTo(p.px, p.py);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };

    // All mounted 1:1 Catania district polylines (Circonvallazione, Plebiscito, Borgo, Picanello, Ovest, Porto)
    for (const poly of STREET_POLYLINES) {
      drawArtery(
        poly.points as [number, number][],
        poly.major ? 'rgba(255, 255, 255, 0.24)' : 'rgba(160, 178, 204, 0.16)',
        poly.major ? 1.4 : 0.9,
      );
    }
    // Via Etnea (real 1:1 OSM spine from Porta Uzeda through Università & Stesicoro to Tondo Gioeni)
    const portaUzedaSpec = STRUCTURE_BY_ID.porta_uzeda;
    const uniSpec = STRUCTURE_BY_ID.piazza_universita_plaza;
    const gioeniPt = latLonToWorld(37.52364, 15.08095);
    drawArtery(
      [
        [portaUzedaSpec.x, portaUzedaSpec.z],
        [uniSpec.x, uniSpec.z],
        [gioeniPt.x, gioeniPt.z],
      ],
      'rgba(255, 209, 102, 0.62)',
      2.2,
    );
    // Corso Italia (oblique Piazza Roma -> Piazza Europa)
    const pRoma = corsoPoint(0, 0);
    const pEur = corsoPoint(CORSO_PLAZAS.europa.sCenter, 0);
    drawArtery([[pRoma.x, pRoma.z], [pEur.x, pEur.z]], 'rgba(255, 209, 102, 0.56)', 2.0);
    // Lungomare coastal boulevard (angled Li Cuti -> Europa -> Nettuno -> Ognina -> Scogliera)
    const lmS = lungomareLocalToWorld(LUNGOMARE_METRICS.roadX, LUNGOMARE_METRICS.zSouthEnd);
    const lmN = lungomareLocalToWorld(LUNGOMARE_METRICS.roadX, LUNGOMARE_METRICS.zNorthEnd);
    drawArtery([[lmS.x, lmS.z], [lmN.x, lmN.z]], 'rgba(76, 201, 240, 0.62)', 2.0);
    // Real Google Maps Quartiere Cibali road network linking Stadio Angelo Massimino to Catania
    for (const poly of CIBALI_POLYLINES) {
      drawArtery(poly.points as [number, number][], 'rgba(239, 71, 111, 0.52)', 1.5);
    }

    // 2B. Street Scanner Coverage Layer (rendered when "Copertura Vie" mode is active)
    if (this.mapViewMode === 'coverage' && this.coverageData) {
      const streets = this.getFilteredCoverageStreets();
      for (const st of streets) {
        if (st.points.length < 2) continue;
        const isSel = st.id === this.selectedCoverageStreetId;
        ctx.save();
        ctx.beginPath();
        st.points.forEach(([wx, wz], idx) => {
          const p = this.worldToMap(wx, wz);
          if (idx === 0) ctx.moveTo(p.px, p.py);
          else ctx.lineTo(p.px, p.py);
        });
        if (st.status === 'missing') {
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = isSel ? '#ffffff' : '#ff7b54';
          ctx.lineWidth = isSel ? 3.0 : 2.0;
        } else if (st.status === 'hero') {
          ctx.strokeStyle = isSel ? '#ffffff' : 'rgba(255, 209, 102, 0.88)';
          ctx.lineWidth = isSel ? 3.2 : 2.1;
        } else {
          ctx.strokeStyle = isSel ? '#ffffff' : 'rgba(76, 201, 240, 0.72)';
          ctx.lineWidth = isSel ? 2.8 : 1.5;
        }
        ctx.stroke();
        ctx.restore();
      }

      // Draw diamond pins for all scanned monumental complexes
      const mons = this.getFilteredCoverageMonuments();
      for (const mon of mons) {
        const pt = this.worldToMap(mon.x, mon.z);
        const isSel = mon.id === this.selectedCoverageMonumentId;
        const r = isSel ? 6.2 : 4.8;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pt.px, pt.py - r);
        ctx.lineTo(pt.px + r, pt.py);
        ctx.lineTo(pt.px, pt.py + r);
        ctx.lineTo(pt.px - r, pt.py);
        ctx.closePath();
        ctx.fillStyle = isSel ? '#ffffff' : '#ffd166';
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = '#080d15';
        ctx.stroke();

        ctx.font = `${isSel ? '800' : '600'} 9px "Space Grotesk", system-ui, sans-serif`;
        const lx =
          mon.id === 'porta_garibaldi'
            ? pt.px + 7
            : pt.px > w - 78
              ? pt.px - 7
              : pt.px + 7;
        ctx.textAlign = mon.id !== 'porta_garibaldi' && pt.px > w - 78 ? 'right' : 'left';
        const lyOff =
          mon.id === 'castello_ursino'
            ? 10
            : mon.id === 'benedettini'
              ? -7
              : mon.id === 'porta_garibaldi'
                ? -6
                : mon.id === 'teatro_massimo'
                  ? 9
                  : mon.id === 'le_ciminiere'
                    ? -6
                    : 4;
        ctx.fillStyle = '#080d15';
        ctx.fillText(mon.shortName, lx + 1, pt.py + lyOff + 1);
        ctx.fillStyle = isSel ? '#ffffff' : '#ffe394';
        ctx.fillText(mon.shortName, lx, pt.py + lyOff);
        ctx.restore();
      }
    } else {
      // 3. Standard Landmark Pins
      ctx.textAlign = 'left';
      for (const p of this.builtInPresets) {
        if (p.id === 'stadio_murales_cifali' || p.id === 'stadio_campo' || p.id === 'panoramica_etna') continue;
        const pt = this.worldToMap(p.teleportPos[0], p.teleportPos[1]);
        const col = CATEGORY_COLORS[p.category] ?? '#ffd166';
        const isHovered = this.hoveredPinId === p.id;
        const isSelected = this.mapSelection?.preset?.id === p.id;
        const dimmed = this.activeCategory !== 'Tutti' && p.category !== this.activeCategory;

        ctx.save();
        ctx.globalAlpha = dimmed ? 0.32 : 1;

        if (isHovered || isSelected) {
          ctx.beginPath();
          ctx.arc(pt.px, pt.py, 8.5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 209, 102, 0.28)';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(pt.px, pt.py, isHovered || isSelected ? 4.8 : 3.6, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = '#080d15';
        ctx.stroke();

        const keyIds = new Set([
          'duomo_etnea',
          'piazza_europa',
          'ognina',
          'stadio_massimino',
          'porta_garibaldi',
          'stazione_centrale',
        ]);
        if (isHovered || isSelected || keyIds.has(p.id)) {
          const label = p.shortName ?? p.name;
          ctx.font = `${isHovered || isSelected ? '800' : '600'} 9.5px "Space Grotesk", system-ui, sans-serif`;
          const lx = pt.px > w - 74 ? pt.px - 7 : pt.px + 7;
          const lyOff = p.id === 'piazza_europa' ? -5 : p.id === 'san_giovanni_li_cuti' ? 7 : 3;
          ctx.textAlign = pt.px > w - 74 ? 'right' : 'left';
          ctx.fillStyle = '#080d15';
          ctx.fillText(label, lx + 1, pt.py + lyOff + 1);
          ctx.fillStyle = isHovered || isSelected ? '#ffffff' : '#d6e3f3';
          ctx.fillText(label, lx, pt.py + lyOff);
        }
        ctx.restore();
      }
    }

    // 4. Custom clicked point crosshair (if not a preset pin)
    if (this.mapSelection && !this.mapSelection.preset) {
      const selPt = this.worldToMap(this.mapSelection.x, this.mapSelection.z);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(selPt.px, selPt.py, 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Live Player Position Marker
    const playerPos = this.hooks.getPlayerPosition
      ? this.hooks.getPlayerPosition()
      : { x: this.hooks.camera.position.x, z: this.hooks.camera.position.z };
    const plPt = this.worldToMap(playerPos.x, playerPos.z);
    ctx.beginPath();
    ctx.arc(plPt.px, plPt.py, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(84, 232, 148, 0.28)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(plPt.px, plPt.py, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = '#4be38a';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#091119';
    ctx.stroke();
  }

  // ————— Street Scanner Coverage Layer Controls —————

  setMapViewMode(mode: MapViewMode): void {
    this.mapViewMode = mode;
    this.viewModeBtns.standard.classList.toggle('active', mode === 'standard');
    this.viewModeBtns.coverage.classList.toggle('active', mode === 'coverage');
    const isCov = mode === 'coverage';
    this.catRowEl.style.display = isCov ? 'none' : 'grid';
    this.covControlsEl.style.display = isCov ? 'flex' : 'none';
    this.covLegendEl.style.display = isCov ? 'flex' : 'none';
    if (isCov && !this.coverageData && !this.coverageLoading) {
      void this.loadCoverageManifest();
    }
    this.renderCoverageSummary();
    this.renderPresetList();
    this.drawInteractiveMap();
  }

  private async loadCoverageManifest(): Promise<void> {
    this.coverageLoading = true;
    this.coverageError = null;
    this.renderCoverageSummary();
    try {
      const res = await fetch('/data/catania/coverage.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      this.coverageData = (await res.json()) as CoverageManifest;
    } catch {
      this.coverageError = 'Indice copertura non trovato (esegui npm run scan:catania).';
    } finally {
      this.coverageLoading = false;
      this.renderCoverageSummary();
      this.renderPresetList();
      this.drawInteractiveMap();
    }
  }

  private getFilteredCoverageStreets(): StreetScanEntry[] {
    if (!this.coverageData) return [];
    const q = this.searchInput.value.trim().toLowerCase();
    return this.coverageData.streets.filter((s) => {
      if (this.covDistrictFilter !== 'all' && s.district !== this.covDistrictFilter) return false;
      if (this.covStatusFilter === 'monuments') return false;
      if (this.covStatusFilter === 'missing' && s.status !== 'missing') return false;
      if (this.covStatusFilter === 'covered' && s.status === 'missing') return false;
      if (q && !s.name.toLowerCase().includes(q) && !(s.note ?? '').toLowerCase().includes(q)) return false;
      return true;
    });
  }

  private getFilteredCoverageMonuments(): MonumentCoverageEntry[] {
    if (!this.coverageData) return [];
    const q = this.searchInput.value.trim().toLowerCase();
    return this.coverageData.monuments.filter((m) => {
      if (this.covDistrictFilter !== 'all' && m.district !== this.covDistrictFilter) return false;
      if (q && !m.name.toLowerCase().includes(q) && !m.summary.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  private renderCoverageSummary(): void {
    if (this.coverageLoading) {
      this.covMetricsEl.textContent = 'Caricamento copertura stradale di Catania...';
      return;
    }
    if (this.coverageError || !this.coverageData) {
      this.covMetricsEl.textContent = this.coverageError ?? 'Indice copertura non ancora caricato.';
      return;
    }
    if (this.covDistrictFilter === 'all') {
      const s = this.coverageData.summary;
      this.covMetricsEl.innerHTML =
        `<strong>${s.coveragePercent}%</strong> coperte · ${s.coveredStreets}/${s.totalStreets} vie · ` +
        `<span class="ct-cov-status-miss">${s.missingStreets} mancanti</span> · ${s.detailedMonuments}/${s.totalMonuments} monumenti`;
    } else {
      const d = this.coverageData.districts.find((x) => x.id === this.covDistrictFilter);
      if (d) {
        this.covMetricsEl.innerHTML =
          `<strong>${d.coveragePercent}%</strong> ${d.label} · ${d.heroCount} hero · ${d.sectorCount} settore · ` +
          `<span class="ct-cov-status-miss">${d.missingCount} mancanti</span>`;
      }
    }
  }

  // ————— Fast Travel & Camera Control —————

  /** Instantly fast-travel the player (or vehicle) to world (x, z), return to gameplay, and close panel. */
  fastTravelTo(x: number, z: number, label?: string): void {
    const loc = label || this.hooks.getLocationName(x, z);
    this.setMode('standard');
    this.hooks.onTeleportPlayer(x, z, loc);
    this.togglePanel(false);
    this.showNote(`Arrivo a: ${loc}`);
  }

  /** Fast-travel directly to a built-in/custom preset id (returns true if found). */
  fastTravelById(id: string): boolean {
    const all = [...this.builtInPresets, ...this.customPresets];
    const found = all.find((p) => p.id === id);
    if (!found) return false;
    this.fastTravelTo(found.teleportPos[0], found.teleportPos[1], found.name);
    return true;
  }

  private bindInputListeners(): void {
    window.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

      if (!inInput && e.code === 'KeyM') {
        e.preventDefault();
        this.togglePanel();
        return;
      }

      if (this.mode === 'freefly' && !inInput) {
        this.flyKeys.add(e.code);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.flyKeys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.flyKeys.clear();
      this.draggingLook = false;
    });

    const canvas = this.hooks.renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      if (this.mode !== 'freefly' || e.button !== 0) return;
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.transitionActive = false;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.draggingLook || this.mode !== 'freefly') return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.flyYaw -= dx * 0.0042;
      this.flyPitch = Math.max(-1.42, Math.min(1.42, this.flyPitch - dy * 0.0042));
    });
    window.addEventListener('pointerup', () => {
      this.draggingLook = false;
    });
  }

  getMode(): DirectorMode {
    return this.mode;
  }

  isPanelOpen(): boolean {
    return this.isOpen;
  }

  isControllingCamera(): boolean {
    return this.mode !== 'standard';
  }

  togglePanel(force?: boolean): void {
    this.isOpen = force ?? !this.isOpen;
    this.panelEl.style.display = this.isOpen ? 'flex' : 'none';
    if (this.isOpen) {
      if (document.pointerLockElement) document.exitPointerLock();
      this.renderPresetList();
      this.drawInteractiveMap();
      const pos = this.hooks.getPlayerPosition
        ? this.hooks.getPlayerPosition()
        : { x: this.hooks.camera.position.x, z: this.hooks.camera.position.z };
      this.zoneSubtitleEl.textContent = `Zona: ${this.hooks.getLocationName(pos.x, pos.z)}`;
    }
  }

  setMode(next: DirectorMode): void {
    if (this.mode === next) return;
    this.mode = next;
    this.flyKeys.clear();
    this.draggingLook = false;

    if (next === 'freefly') {
      if (document.pointerLockElement) document.exitPointerLock();
      this.syncFlyFromCamera();
    } else if (next === 'tour') {
      if (document.pointerLockElement) document.exitPointerLock();
      this.tourTimer = 0;
      this.startTransitionToPreset(this.builtInPresets[this.tourIndex % this.builtInPresets.length]);
    } else {
      this.transitionActive = false;
    }
    this.updateModeButtons();
  }

  /** Programmatically jump camera to a named preset id (used by automated QA & presets). */
  goToPresetById(id: string, instant = false): boolean {
    const all = [...this.builtInPresets, ...this.customPresets];
    const found = all.find((p) => p.id === id);
    if (!found) return false;
    if (this.mode === 'standard') this.setMode('freefly');
    if (instant) {
      this.flyPos.set(found.pos[0], found.pos[1], found.pos[2]);
      this.hooks.camera.position.copy(this.flyPos);
      this.hooks.camera.lookAt(found.target[0], found.target[1], found.target[2]);
      this.syncFlyFromCamera();
      this.transitionActive = false;
      this.hooks.onRenderFrame();
    } else {
      this.startTransitionToPreset(found);
    }
    return true;
  }

  private syncFlyFromCamera(): void {
    const cam = this.hooks.camera;
    this.flyPos.copy(cam.position);
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    this.flyYaw = Math.atan2(-dir.x, -dir.z);
    this.flyPitch = Math.asin(Math.max(-0.99, Math.min(0.99, dir.y)));
    this.transCurTarget.copy(cam.position).addScaledVector(dir, 80);
  }

  private startTransitionToPreset(preset: CameraPreset): void {
    if (this.mode === 'standard') this.setMode('freefly');
    this.syncFlyFromCamera();
    this.transGoalPos.set(preset.pos[0], preset.pos[1], preset.pos[2]);
    this.transGoalTarget.set(preset.target[0], preset.target[1], preset.target[2]);
    this.transitionActive = true;
    this.showNote(`Volo verso: ${preset.name}`);
  }

  private goToLatLonInput(teleportPlayer: boolean): void {
    const raw = this.latLonInput.value.trim();
    const parts = raw.split(/[\s,;]+/).map(Number);
    if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) {
      this.showNote('Inserisci lat, lon validi (es. 37.5159, 15.0717).');
      return;
    }
    const wp = latLonToWorld(parts[0], parts[1]);
    const label = `${parts[0].toFixed(4)}, ${parts[1].toFixed(4)}`;
    if (teleportPlayer) {
      this.fastTravelTo(wp.x, wp.z, label);
    } else {
      this.startTransitionToPreset({
        id: 'latlon_temp',
        name: label,
        category: 'GPS',
        pos: [wp.x + 28, 42, wp.z + 44],
        target: [wp.x, 4, wp.z],
        teleportPos: [wp.x, wp.z],
      });
    }
  }

  private updateModeButtons(): void {
    (Object.keys(this.modeBtns) as DirectorMode[]).forEach((m) => {
      this.modeBtns[m].classList.toggle('active', m === this.mode);
    });
  }

  private renderCoverageList(): void {
    if (this.coverageLoading) {
      this.presetListEl.innerHTML = `<div class="ct-map-bar-hint" style="padding:8px 4px">Scansione indice copertura in corso...</div>`;
      return;
    }
    if (!this.coverageData) {
      this.presetListEl.innerHTML = `<div class="ct-map-bar-hint" style="padding:8px 4px">${this.coverageError ?? 'Nessun dato copertura disponibile.'}</div>`;
      return;
    }

    const districtShort: Record<ScanDistrictId, string> = {
      centro_storico: 'Centro Storico',
      est_picanello: 'Est · Picanello',
      nord: 'Nord',
      ovest_sud: 'Ovest · Sud',
    };

    const showMonuments = this.covStatusFilter === 'monuments' || this.covStatusFilter === 'all';
    if (showMonuments) {
      const mons = this.getFilteredCoverageMonuments();
      for (const mon of mons) {
        const row = document.createElement('div');
        row.className = 'ct-preset-item' + (this.selectedCoverageMonumentId === mon.id ? ' selected' : '');
        row.dataset.coverageMonument = mon.id;

        const info = document.createElement('div');
        info.className = 'ct-preset-info';
        info.innerHTML =
          `<div class="ct-preset-name">◆ ${mon.name}</div>` +
          `<div class="ct-preset-cat"><span class="ct-cov-status-mon">Dettagliato</span> · ${districtShort[mon.district]}</div>`;

        const actions = document.createElement('div');
        actions.className = 'ct-preset-actions';

        const goBtn = document.createElement('button');
        goBtn.type = 'button';
        goBtn.className = 'ct-btn-xs ct-btn-go';
        goBtn.textContent = 'Vai';
        goBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.fastTravelTo(mon.teleportPos[0], mon.teleportPos[1], mon.name);
        });

        const flyBtn = document.createElement('button');
        flyBtn.type = 'button';
        flyBtn.className = 'ct-btn-xs';
        flyBtn.textContent = 'Vola';
        flyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.startTransitionToPreset({
            id: `cov_mon_${mon.id}`,
            name: mon.name,
            category: 'Centro',
            pos: mon.cameraPos,
            target: mon.cameraTarget,
            teleportPos: mon.teleportPos,
          });
        });

        row.addEventListener('click', () => {
          this.selectedCoverageMonumentId = mon.id;
          this.selectedCoverageStreetId = null;
          this.mapSelection = { name: mon.name, x: mon.teleportPos[0], z: mon.teleportPos[1] };
          this.renderMapActionBar();
          this.renderCoverageList();
          this.drawInteractiveMap();
        });

        actions.append(goBtn, flyBtn);
        row.append(info, actions);
        this.presetListEl.appendChild(row);
      }
    }

    if (this.covStatusFilter !== 'monuments') {
      const streets = this.getFilteredCoverageStreets().slice(0, 60);
      for (const st of streets) {
        const row = document.createElement('div');
        row.className = 'ct-preset-item' + (this.selectedCoverageStreetId === st.id ? ' selected' : '');
        row.dataset.coverageStreet = st.id;

        const statusClass =
          st.status === 'missing'
            ? 'ct-cov-status-miss'
            : st.status === 'hero'
              ? 'ct-cov-status-hero'
              : 'ct-cov-status-sec';
        const statusLabel =
          st.status === 'missing'
            ? 'Mancante'
            : st.status === 'hero'
              ? 'Hero'
              : st.status === 'sector'
                ? 'Settore'
                : 'OSM';

        const info = document.createElement('div');
        info.className = 'ct-preset-info';
        info.innerHTML =
          `<div class="ct-preset-name">${st.name}</div>` +
          `<div class="ct-preset-cat"><span class="${statusClass}">${statusLabel}</span> · ${districtShort[st.district]} · ${st.lengthMeters} m</div>`;

        const actions = document.createElement('div');
        actions.className = 'ct-preset-actions';

        const goBtn = document.createElement('button');
        goBtn.type = 'button';
        goBtn.className = 'ct-btn-xs ct-btn-go';
        goBtn.textContent = 'Vai';
        goBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.fastTravelTo(st.inspectPoint[0], st.inspectPoint[1], st.name);
        });

        const flyBtn = document.createElement('button');
        flyBtn.type = 'button';
        flyBtn.className = 'ct-btn-xs';
        flyBtn.textContent = 'Vola';
        flyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.startTransitionToPreset({
            id: `cov_st_${st.id}`,
            name: st.name,
            category: 'Centro',
            pos: [st.inspectPoint[0] + 34, 34, st.inspectPoint[1] + 42],
            target: [st.inspectPoint[0], 4, st.inspectPoint[1]],
            teleportPos: st.inspectPoint,
          });
        });

        row.addEventListener('click', () => {
          this.selectedCoverageStreetId = st.id;
          this.selectedCoverageMonumentId = null;
          this.mapSelection = { name: st.name, x: st.inspectPoint[0], z: st.inspectPoint[1] };
          this.renderMapActionBar();
          this.renderCoverageList();
          this.drawInteractiveMap();
        });

        actions.append(goBtn, flyBtn);
        row.append(info, actions);
        this.presetListEl.appendChild(row);
      }
    }

    if (this.presetListEl.children.length === 0) {
      this.presetListEl.innerHTML = `<div class="ct-map-bar-hint" style="padding:8px 4px">Nessuna via trovata con questo filtro.</div>`;
    }
  }

  private renderPresetList(): void {
    const q = this.searchInput.value.trim().toLowerCase();
    this.presetListEl.innerHTML = '';

    if (this.mapViewMode === 'coverage') {
      this.renderCoverageList();
      return;
    }

    const allPresets = [...this.customPresets, ...this.builtInPresets];
    for (const preset of allPresets) {
      if (!q && this.activeCategory !== 'Tutti' && preset.category !== this.activeCategory) {
        continue;
      }
      if (q && !preset.name.toLowerCase().includes(q) && !preset.category.toLowerCase().includes(q)) {
        continue;
      }
      const row = document.createElement('div');
      row.className = 'ct-preset-item';
      row.dataset.presetId = preset.id;

      const dotColor = CATEGORY_COLORS[preset.category] ?? '#ffd166';
      const info = document.createElement('div');
      info.className = 'ct-preset-info';
      info.innerHTML = `<div class="ct-preset-name">${preset.name}</div><div class="ct-preset-cat"><span class="ct-dot" style="background:${dotColor}"></span>${preset.category}</div>`;

      const actions = document.createElement('div');
      actions.className = 'ct-preset-actions';

      const goBtn = document.createElement('button');
      goBtn.type = 'button';
      goBtn.className = 'ct-btn-xs ct-btn-go';
      goBtn.textContent = 'Vai';
      goBtn.title = `Spostamento rapido a ${preset.name}`;
      goBtn.dataset.fastTravel = preset.id;
      goBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.fastTravelTo(preset.teleportPos[0], preset.teleportPos[1], preset.name);
      });

      const flyBtn = document.createElement('button');
      flyBtn.type = 'button';
      flyBtn.className = 'ct-btn-xs';
      flyBtn.textContent = 'Vola';
      flyBtn.title = `Vista aerea 3D su ${preset.name}`;
      flyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.startTransitionToPreset(preset);
      });

      actions.append(goBtn, flyBtn);

      if (preset.custom) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'ct-btn-xs';
        del.textContent = '×';
        del.title = 'Elimina vista salvata';
        del.addEventListener('click', (e) => {
          e.stopPropagation();
          this.customPresets = this.customPresets.filter((p) => p.id !== preset.id);
          this.persistCustomPresets();
          this.renderPresetList();
        });
        actions.appendChild(del);
      }

      row.append(info, actions);
      this.presetListEl.appendChild(row);
    }

    // Matching OSM districts when searching
    if (q.length >= 2) {
      const districts = this.hooks.getDistricts();
      let shown = 0;
      for (const d of districts) {
        if (!d.name.toLowerCase().includes(q)) continue;
        if (shown++ >= 8) break;
        const row = document.createElement('div');
        row.className = 'ct-preset-item';
        const info = document.createElement('div');
        info.className = 'ct-preset-info';
        info.innerHTML = `<div class="ct-preset-name">${d.name}</div><div class="ct-preset-cat">Quartiere OSM (${d.lat.toFixed(3)}, ${d.lon.toFixed(3)})</div>`;

        const actions = document.createElement('div');
        actions.className = 'ct-preset-actions';

        const goBtn = document.createElement('button');
        goBtn.type = 'button';
        goBtn.className = 'ct-btn-xs ct-btn-go';
        goBtn.textContent = 'Vai';
        goBtn.addEventListener('click', () => this.fastTravelTo(d.x, d.z, d.name));

        const flyBtn = document.createElement('button');
        flyBtn.type = 'button';
        flyBtn.className = 'ct-btn-xs';
        flyBtn.textContent = 'Vola';
        flyBtn.addEventListener('click', () => {
          this.startTransitionToPreset({
            id: `dist_${d.name}`,
            name: d.name,
            category: 'Quartiere',
            pos: [d.x + 55, 68, d.z + 75],
            target: [d.x, 4, d.z],
            teleportPos: [d.x, d.z],
          });
        });

        actions.append(goBtn, flyBtn);
        row.append(info, actions);
        this.presetListEl.appendChild(row);
      }
    }
  }

  private saveCurrentView(): void {
    const cam = this.hooks.camera;
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    const tgt = cam.position.clone().addScaledVector(dir, 90);
    const loc = this.hooks.getLocationName(cam.position.x, cam.position.z);
    const id = `custom_${Date.now()}`;
    const preset: CameraPreset = {
      id,
      name: `${loc.slice(0, 26)} #${this.customPresets.length + 1}`,
      category: 'Salvata',
      pos: [Number(cam.position.x.toFixed(1)), Number(cam.position.y.toFixed(1)), Number(cam.position.z.toFixed(1))],
      target: [Number(tgt.x.toFixed(1)), Number(tgt.y.toFixed(1)), Number(tgt.z.toFixed(1))],
      teleportPos: [Number(cam.position.x.toFixed(1)), Number(cam.position.z.toFixed(1))],
      custom: true,
    };
    this.customPresets.unshift(preset);
    this.persistCustomPresets();
    this.renderPresetList();
    this.showNote('Vista salvata nei preset.');
  }

  private loadCustomPresets(): CameraPreset[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map((p) => ({
        ...p,
        teleportPos: Array.isArray(p.teleportPos) ? p.teleportPos : [p.target?.[0] ?? 0, p.target?.[2] ?? 0],
      }));
    } catch {
      return [];
    }
  }

  private persistCustomPresets(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.customPresets));
    } catch {
      // ignore quota errors
    }
  }

  private exportCustomPresets(): void {
    const payload = JSON.stringify(this.customPresets, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catania-camera-presets.json';
    a.click();
    URL.revokeObjectURL(url);
    this.showNote(`Esportati ${this.customPresets.length} preset.`);
  }

  private importCustomPresets(input: HTMLInputElement): void {
    const file = input.files?.[0];
    if (!file) return;
    file.text().then((txt) => {
      try {
        const arr = JSON.parse(txt);
        if (!Array.isArray(arr)) throw new Error('JSON non valido');
        const valid = arr.filter(
          (p) => p && typeof p.name === 'string' && Array.isArray(p.pos) && Array.isArray(p.target),
        );
        this.customPresets = [
          ...valid.map((p) => ({
            ...p,
            teleportPos: Array.isArray(p.teleportPos) ? p.teleportPos : [p.target[0], p.target[2]],
            custom: true,
          })),
          ...this.customPresets,
        ];
        this.persistCustomPresets();
        this.renderPresetList();
        this.showNote(`Importati ${valid.length} preset.`);
      } catch {
        this.showNote('Errore import JSON preset.');
      }
      input.value = '';
    });
  }

  private captureScreenshot(): void {
    this.hooks.onRenderFrame();
    const dataUrl = this.hooks.renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `catania-3d-${Date.now()}.png`;
    a.click();
    this.showNote('Screenshot PNG salvato.');
  }

  private toggleRecording(): void {
    if (this.isRecording && this.mediaRecorder) {
      this.mediaRecorder.stop();
      return;
    }
    const canvas = this.hooks.renderer.domElement;
    if (typeof MediaRecorder === 'undefined' || typeof canvas.captureStream !== 'function') {
      this.showNote('Registrazione WebM non supportata dal browser.');
      return;
    }
    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      this.recordedChunks = [];
      this.mediaRecorder = new MediaRecorder(stream, { mimeType });
      this.mediaRecorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) this.recordedChunks.push(ev.data);
      };
      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `catania-3d-${Date.now()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        this.isRecording = false;
        this.recordBtn.classList.remove('recording');
        this.recordBtn.textContent = 'Registra WebM';
        this.showNote('Video WebM esportato.');
      };
      this.mediaRecorder.start(250);
      this.isRecording = true;
      this.recordBtn.classList.add('recording');
      this.recordBtn.textContent = 'Stop WebM';
      this.showNote('Registrazione video in corso...');
    } catch {
      this.showNote('Impossibile avviare MediaRecorder.');
    }
  }

  private showNote(msg: string): void {
    this.statusNoteEl.textContent = msg;
  }

  /** Per-frame update: drives Free-Fly / Tour camera motion and updates live map & telemetry. */
  update(dt: number): void {
    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.4) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    const cam = this.hooks.camera;

    if (this.mode === 'tour') {
      this.tourTimer += dt;
      if (this.tourTimer > 9.5) {
        this.tourTimer = 0;
        this.tourIndex = (this.tourIndex + 1) % this.builtInPresets.length;
        this.startTransitionToPreset(this.builtInPresets[this.tourIndex]);
      }
      const k = 1 - Math.exp(-1.5 * dt);
      this.flyPos.lerp(this.transGoalPos, k);
      this.transCurTarget.lerp(this.transGoalTarget, k);
      const driftAngle = this.tourTimer * 0.08;
      cam.position.set(
        this.flyPos.x + Math.sin(driftAngle) * 6,
        this.flyPos.y + Math.sin(driftAngle * 0.7) * 2,
        this.flyPos.z + Math.cos(driftAngle) * 6,
      );
      cam.lookAt(this.transCurTarget);
    } else if (this.mode === 'freefly') {
      if (this.transitionActive) {
        const k = 1 - Math.exp(-4.2 * dt);
        this.flyPos.lerp(this.transGoalPos, k);
        this.transCurTarget.lerp(this.transGoalTarget, k);
        cam.position.copy(this.flyPos);
        cam.lookAt(this.transCurTarget);
        if (this.flyPos.distanceTo(this.transGoalPos) < 0.8) {
          this.transitionActive = false;
          this.syncFlyFromCamera();
        }
      } else {
        const boost = this.flyKeys.has('ShiftLeft') || this.flyKeys.has('ShiftRight') ? 2.4 : 1.0;
        const spd = this.flySpeed * boost * dt;
        const forward = new THREE.Vector3(
          -Math.sin(this.flyYaw) * Math.cos(this.flyPitch),
          Math.sin(this.flyPitch),
          -Math.cos(this.flyYaw) * Math.cos(this.flyPitch),
        ).normalize();
        const right = new THREE.Vector3(Math.cos(this.flyYaw), 0, -Math.sin(this.flyYaw));

        if (this.flyKeys.has('KeyW') || this.flyKeys.has('ArrowUp')) this.flyPos.addScaledVector(forward, spd);
        if (this.flyKeys.has('KeyS') || this.flyKeys.has('ArrowDown')) this.flyPos.addScaledVector(forward, -spd);
        if (this.flyKeys.has('KeyD') || this.flyKeys.has('ArrowRight')) this.flyPos.addScaledVector(right, spd);
        if (this.flyKeys.has('KeyA') || this.flyKeys.has('ArrowLeft')) this.flyPos.addScaledVector(right, -spd);
        if (this.flyKeys.has('KeyE') || this.flyKeys.has('Space')) this.flyPos.y += spd;
        if (this.flyKeys.has('KeyQ') || this.flyKeys.has('ControlLeft')) this.flyPos.y -= spd;

        this.flyPos.y = Math.max(2.5, Math.min(950, this.flyPos.y));
        cam.position.copy(this.flyPos);
        const lookAtPt = this.flyPos.clone().addScaledVector(forward, 60);
        cam.lookAt(lookAtPt);
      }
    }

    // Update map marker & telemetry at ~4 Hz only when panel is open
    this.telemetryTimer += dt;
    if (this.isOpen && this.telemetryTimer >= 0.25) {
      this.telemetryTimer = 0;
      const t = this.hooks.getTelemetry();
      const info = this.hooks.renderer.info.render;
      const geo = worldToLatLon(cam.position.x, cam.position.z);
      const loc = this.hooks.getLocationName(cam.position.x, cam.position.z);
      this.zoneSubtitleEl.textContent = `Zona: ${loc}`;
      this.telemetryEl.innerHTML =
        `<div>FPS: <b>${this.currentFps}</b> · Draw: <b>${info.calls}</b> · Tri: <b>${(info.triangles / 1000).toFixed(1)}k</b></div>` +
        `<div>OSM LOD0: <b>${t.lod0Chunks}</b> · LOD1: <b>${t.lod1Chunks}</b> · Coll: <b>${t.activeOsmColliders}</b></div>` +
        `<div>GPS: ${geo.lat.toFixed(4)}, ${geo.lon.toFixed(4)} · Alt: ${cam.position.y.toFixed(0)}u</div>`;
      this.drawInteractiveMap();
    }
  }
}
