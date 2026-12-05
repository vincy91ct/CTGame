import {
  PIAZZA_ROMA_CENTER,
  PIAZZA_ROMA_PARTERRES,
  VILLA_BELLINI_POLYGON,
  VILLA_BELLINI_WORLD_CENTER,
  VILLA_SANT_EUPLIO_BRIDGE_POLYGON,
} from '../world/sectors/villaBelliniLayout';
import { getGiardinoPaciniMapGeometry } from '../world/sectors/giardinoPaciniLayout';
import {
  GIARDINO_PROSERPINA_SOUTH_POLYGON,
  PIAZZA_MARTIRI_CENTER,
  getPiazzaMartiriMapGeometry,
} from '../world/sectors/piazzaMartiriLayout';
import { LANDMARK_BY_ID, STESICORO_WORLD_ANCHOR } from '../world/cataniaMasks';
import {
  CATANIA_STANDALONE_STRUCTURES,
  STRUCTURE_BY_ID,
  getStructureWorldPolygon,
  type StandaloneStructureSpec,
} from '../world/cataniaRegistry';
import { CATANIA_COASTLINE_POINTS, getCataniaSeaPolygon } from '../world/cataniaCoastline';
import {
  BORGHETTO_PIT_CUTOUT_WORLD,
  FONTANA_VELA_CENTER,
  TORRE_SARACENA_CENTER,
} from '../world/lungomare/piazzaEuropaLayout';
import {
  FONTANA_MALAVOGLIA_CENTER,
  PIAZZA_TRENTO_NORTH_ISLAND_POLYGON,
  PIAZZA_TRENTO_SOUTH_ISLAND_POLYGON,
  PIAZZA_VERGA_GARDEN_BEDS,
  TRENTO_CENTER,
  VERGA_CENTER,
} from '../world/sectors/trentoVergaLayout';
import {
  FONTANA_CERERE_CENTER,
  PIAZZA_CAVOUR_GARDEN_BEDS,
  PIAZZA_CAVOUR_GARDEN_POLYGON,
  PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER,
} from '../world/sectors/piazzaCavourLayout';
import {
  BENEDETTINI_METRICS,
  CHIOSTRO_LEVANTE_RECT,
  CHIOSTRO_PONENTE_RECT,
  FICUS_GROVES,
  GIARDINO_BIBLIOTECA_POLYGON,
  ORTO_NOVIZI_POLYGON,
  SCAVI_ROMANI_SUD_RECT,
  SOUTHERN_PINES_RECT,
} from '../world/benedettini/benedettiniLayout';
import {
  CIMINIERE_CHIMNEYS,
  COASTAL_RAIL_MASTER_SPINE,
  PIAZZA_GALATEA_ROUNDABOUT,
  PIAZZA_GIOVANNI_XXIII_CENTER,
  PROSERPINA_FOUNTAIN_CENTER,
  STAZIONE_AMTS_BOARDING_ISLANDS,
  STAZIONE_NE_PARKING_POLYGON,
  STAZIONE_TRIANGULAR_ISLAND_POLYGON,
  TEATRO_CIMINIERE_DOME,
  VIALE_AFRICA_MEDIAN_SEGMENTS,
} from '../world/monuments/vialeAfricaLayout';
import { CATANIA_GEO_ANCHORS, latLonToWorld } from '../world/geoProjection';
import {
  isRealOsmStreetName,
  pickMinimapRoadLabels,
  type NamedRoadCandidate,
} from '../world/osmStreetResolver';

export interface MinimapStreetNS {
  x: number;
  w: number;
  name: string;
  spans?: [number, number][];
}

export interface MinimapStreetEW {
  z: number;
  w: number;
  name: string;
  xs?: [number, number][];
}

export interface MinimapStreetPolyline {
  name: string;
  width: number;
  points: [number, number][];
  major?: boolean;
}

export interface MinimapBlock {
  x: number;
  z: number;
  w: number;
  d: number;
  type: string;
  name: string;
}

export interface MinimapCityData {
  bounds: { xMin: number; xMax: number; zMin: number; zMax: number };
  blocks: MinimapBlock[];
  streetsNS: MinimapStreetNS[];
  streetsEW: MinimapStreetEW[];
  streetPolylines?: MinimapStreetPolyline[];
  landmarks: { name: string; x: number; z: number }[];
  forEachOsmRoadInAABB?: (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    visitor: (road: { name?: string; c: string; w: number; pts: [number, number][] }) => void,
  ) => void;
}

export interface MinimapState {
  x: number;
  z: number;
  heading: number;
  camYaw: number;
  streetName: string;
  wantedLevel: number;
  police: { x: number; z: number }[];
  carabinieri?: { x: number; z: number }[];
  officers?: { x: number; z: number }[];
  ambulances?: { x: number; z: number }[];
  firetrucks?: { x: number; z: number }[];
  enemies?: { x: number; z: number; combat: boolean }[];
  objective: { x: number; z: number } | null;
}

interface RadarStructureShape {
  readonly spec: StandaloneStructureSpec;
  readonly poly: readonly (readonly [number, number])[];
  readonly radius: number;
  readonly kind: 'plaza' | 'park' | 'water' | 'church' | 'monument' | 'building';
}

function classifyRadarStructure(spec: StandaloneStructureSpec): RadarStructureShape['kind'] {
  if (
    spec.id === 'giardino_floretta' ||
    spec.id === 'campo_cibalino' ||
    spec.id === 'campi_nw_soccer' ||
    spec.id === 'campi_nw_futsal' ||
    spec.roadMaskMode === 'park'
  ) {
    return 'park';
  }
  if (
    spec.isGroundSurface ||
    spec.id.startsWith('piazza_') ||
    spec.id === 'monumento_bellini_stesicoro' ||
    spec.id === 'san_giovanni_li_cuti' ||
    spec.id === 'lido_cocoa_bikini'
  ) {
    return 'plaza';
  }
  if (spec.id === 'fontana_elefante' || spec.id === 'fontana_amenano') {
    return 'water';
  }
  if (
    spec.id === 'cattedrale_sant_agata' ||
    spec.id === 'badia_sant_agata' ||
    spec.id === 'basilica_collegiata' ||
    spec.id === 'benedettini' ||
    spec.id === 'san_nicolo_arena' ||
    spec.id === 'chiesa_sant_agata_borgo' ||
    spec.id === 'chiesa_ss_sacramento_borgo'
  ) {
    return 'church';
  }
  if (
    spec.id === 'anfiteatro_romano' ||
    spec.id === 'teatro_romano' ||
    spec.id === 'castello_ursino' ||
    spec.id === 'teatro_massimo' ||
    spec.id === 'porta_uzeda' ||
    spec.id === 'porta_garibaldi' ||
    spec.id === 'stadio_massimino' ||
    spec.id === 'monumento_caduti' ||
    spec.id === 'ognina' ||
    spec.id === 'esedra_piazza_dante' ||
    spec.id === 'palazzo_ingrassia' ||
    spec.id.startsWith('deposito_')
  ) {
    return 'monument';
  }
  return 'building';
}

const MINIMAP_STRUCTURE_SHAPES: readonly RadarStructureShape[] = CATANIA_STANDALONE_STRUCTURES
  .filter(
    (s) =>
      s.id !== 'villa_bellini' &&
      s.id !== 'giardino_pacini' &&
      s.id !== 'piazza_borsellino' &&
      s.id !== 'piazza_martiri',
  )
  .map((spec) => ({
    spec,
    poly: getStructureWorldPolygon(spec),
    radius: Math.hypot(spec.halfW, spec.halfD) + 12,
    kind: classifyRadarStructure(spec),
  }));

const MINIMAP_GROUND_SHAPES = MINIMAP_STRUCTURE_SHAPES.filter((s) => s.kind === 'plaza');
const MINIMAP_SOLID_SHAPES = MINIMAP_STRUCTURE_SHAPES.filter((s) => s.kind !== 'plaza');

const MINIMAP_LANDMARK_IDS = [
  'castello_ursino',
  'teatro_massimo',
  'benedettini',
  'porta_garibaldi',
  'stazione_centrale',
  'le_ciminiere',
  'stadio_massimino',
  'ognina',
  'porto_catania',
] as const;

const MINIMAP_SEA_POLY = getCataniaSeaPolygon(5200);
const MINIMAP_ROMA_PT = latLonToWorld(CATANIA_GEO_ANCHORS.roma.lat, CATANIA_GEO_ANCHORS.roma.lon);
const MINIMAP_BORGO_PT = latLonToWorld(CATANIA_GEO_ANCHORS.borgo.lat, CATANIA_GEO_ANCHORS.borgo.lon);
const MINIMAP_GIOENI_PT = latLonToWorld(CATANIA_GEO_ANCHORS.tondoGioeni.lat, CATANIA_GEO_ANCHORS.tondoGioeni.lon);
const MINIMAP_PACINI_GEO = getGiardinoPaciniMapGeometry();
const MINIMAP_MARTIRI_GEO = getPiazzaMartiriMapGeometry();
// Exact 1:1 WGS84 coordinates for Corso Italia & Lungomare squares/waterfront
const MINIMAP_CORSO_LABEL_PTS = [
  { pt: TRENTO_CENTER, text: 'P. Trento', color: '#ffe3a8' },
  { pt: VERGA_CENTER, text: 'P. Giovanni Verga', color: '#ffe3a8' },
  { pt: latLonToWorld(37.51660, 15.10455), text: 'Piazza Europa', color: '#ffe3a8' },
  { pt: { x: 1922.0, z: -1924.0 }, text: 'Spiaggia Li Cuti', color: '#9cd4f5' },
  { pt: { x: 2198.4, z: -2054.5 }, text: 'M. ai Caduti', color: '#ffe3a8' },
  { pt: { x: 2568.5, z: -2414.5 }, text: 'P. Nettuno', color: '#ffe3a8' },
  { pt: { x: 2360.0, z: -2140.0 }, text: 'Lungomare', color: '#9cd4f5' },
] as const;

/** Flat / vector HUD (GTA2-inspired, modernized) */
export class HUD {
  private root: HTMLDivElement;
  private wantedPanelEl: HTMLDivElement;
  private wantedIcons: HTMLDivElement[] = [];
  private cashEl: HTMLDivElement;
  private cashMultEl: HTMLDivElement;
  private heartsEl: HTMLDivElement;
  private weaponAmmoEl: HTMLDivElement;
  private armorEl: HTMLDivElement;
  private promptEl: HTMLDivElement;
  private vehiclePromptEl: HTMLDivElement;
  private speedoEl: HTMLDivElement;
  private crosshairEl: HTMLDivElement;
  private carHealthEl: HTMLDivElement;
  private carHealthFill: HTMLDivElement;
  private minimapCanvas: HTMLCanvasElement;
  private minimapCtx: CanvasRenderingContext2D;
  private minimapNorthEl: HTMLElement;
  private minimapStreetEl: HTMLDivElement;
  private minimapRingEl: HTMLElement;
  private minimapData: MinimapCityData | null = null;
  private lastMinimapStreet = '';
  private minimapFrame = 0;
  private minimapRingRadius = 88;
  private lastNorthTransform = '';
  private lastRadarX = Number.NaN;
  private lastRadarZ = Number.NaN;
  private lastRadarYaw = Number.NaN;
  private lastRadarHeading = Number.NaN;
  private ammoReserveEl: HTMLSpanElement | null = null;
  private reloadPill: HTMLDivElement;
  private reloadFill: HTMLDivElement;
  private toastStackEl: HTMLDivElement;
  private damageFlashEl: HTMLDivElement;
  private gameOverEl: HTMLDivElement;
  private gameOverCashEl: HTMLSpanElement;
  private lockHintEl: HTMLDivElement;
  private speedEl: HTMLSpanElement;
  private armorPctEl: HTMLSpanElement;
  private vignetteEl: HTMLDivElement | null = null;
  private cashPopTimer: ReturnType<typeof setTimeout> | null = null;
  private multPopTimer: ReturnType<typeof setTimeout> | null = null;
  private lastHp = -1;
  private lastCash: number | null = null;
  private lastCashMult: number | null = null;
  private lastWantedLevel = -1;
  private lastSpeedVignette = -1;
  private lastWantedGlow = -1;
  private lastAmmo = -1;
  private lastReserve: number | undefined = -999;
  private lastReloadPct: number | null = -1;
  private lastLockHint: boolean | null = null;
  private lastRecoil = -1;
  private lastArmor = -1;
  private lastPrompt: string | null | undefined = undefined;
  private lastVehiclePrompt: string | null | undefined = undefined;
  private lastSpeed = -1;
  private lastSpeedShow: boolean | null = null;
  private lastCarHealth = -1;
  private lastCarHealthVis: boolean | null = null;
  private lastCrossX = -1;
  private lastCrossY = -1;
  private lastCrossVis: boolean | null = null;
  private lastCrossAim: boolean | null = null;
  private lastCrossTarget: boolean | null = null;
  private restartHandler: (() => void) | null = null;
  private minimapClickHandler: (() => void) | null = null;
  private minimapResizeObserver: ResizeObserver | null = null;
  private lastMinimapOpenAt = 0;
  private readonly onResize = () => this.syncMinimapRingRadius();

  constructor(container: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'hud';

    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-top-left">
          <div class="wanted-panel" id="wantedPanel" aria-label="Livello ricercato">
            <div class="wanted-stars" id="wantedStars"></div>
          </div>
        </div>
        <div class="hud-top-right">
          <div class="stats-panel">
            <div class="stat-cash">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 17l-2 4M10 7l4-4 2 4M12 20A7 7 0 1 1 12 6a7 7 0 0 1 0 14z"/></svg>
              <span id="cash">€0</span>
              <span class="cash-mult" id="cashMult">x1</span>
            </div>
            <div class="stat-line">
              <span class="hearts" id="hearts"></span>
              <span class="weapon">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M20.7 3.1a2 2 0 0 0-2.5 0L11 8.9l-2.6-.5a1 1 0 0 0-.9.4l-2.6 5.5 2 .02c.5 0 .9-.2 1.1-.64l1.6-4h6.4l3.4-2.4a2 2 0 0 0 0-.8zm-9.9 9.6c-.3.9-.4 1.7-.3 2.5a3 3 0 0 0 5.8-1c-.05-.7-.1-1.4-.2-2.1h-5.3z"/></svg>
                <span id="ammo">12</span><span class="ammo-reserve" id="ammoReserve">/ 36</span>
              </span>
              <span class="armor" id="armor">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3z"/></svg>
                <span id="armorPct">0%</span>
              </span>
            </div>
          </div>
          <div id="vehiclePrompt" class="prompt vehicle-prompt"></div>
        </div>
      </div>

      <div class="hud-bottom-left" id="hudBottomLeft">
        <div id="toastStack" class="toast-stack" aria-live="polite"></div>
        <div id="prompt" class="prompt"></div>
        <div id="lockHint" class="lock-hint">CLICCA PER AGGANCIARE IL MOUSE · ESC — PAUSA</div>
      </div>

      <div id="speedo" class="speedo"><span id="speed">0</span><span class="speedo-unit">km/h</span></div>
      <div id="carHealth" class="car-health"><div class="car-health-track"><div id="carHealthFill" class="car-health-fill"></div></div></div>
      <div id="minimapWrap" class="minimap-wrap">
        <div class="minimap-legend">
          <div id="minimapStreet" class="minimap-street">Piazza del Duomo</div>
        </div>
        <button
          type="button"
          id="minimapRing"
          class="minimap-ring"
          data-hud-interactive="true"
          title="Apri mappa di Catania (M)"
          aria-label="Apri mappa di Catania (M)"
        >
          <canvas id="minimapCanvas" width="352" height="352"></canvas>
          <span id="minimapNorth" class="minimap-north" aria-hidden="true">N</span>
          <span class="minimap-map-hint" aria-hidden="true">M</span>
        </button>
      </div>
      <div id="crosshair" class="crosshair"></div>
      <div id="reload" class="reload-pill"><span>RICARICA</span><div class="reload-bar"><div id="reloadFill"></div></div></div>
      <div id="damageFlash" class="damage-flash"></div>
      <div id="gameOver" class="game-over">
        <div class="game-over-card">
          <div class="game-over-title">SEI STATO ELIMINATO</div>
          <div class="game-over-sub">La polizia ti ha fermato.</div>
          <div class="game-over-cash">DENARO FINALE&nbsp;&nbsp;<span id="gameOverCash">€0</span></div>
          <div class="game-over-hint"><span class="key">R</span> / <span class="key">A</span>&nbsp;&nbsp;RICOMINCIA</div>
          <button type="button" id="gameOverRestartBtn" class="game-over-btn">Ricomincia partita</button>
        </div>
      </div>
    `;

    container.appendChild(this.root);

    // wanted stars (frameless, top-left, visible only when wanted >= 1)
    const starsWrap = this.root.querySelector<HTMLDivElement>('#wantedStars')!;
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('div');
      s.className = 'star';
      s.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 2l2.6 5.7 6.2.7-4.6 4.2 1.2 6.1L12 16.3 6.6 18.7l1.2-6.1-4.6-4.2 6.2-.7L12 2z"/></svg>`;
      starsWrap.appendChild(s);
      this.wantedIcons.push(s);
    }

    this.wantedPanelEl = this.root.querySelector('#wantedPanel')!;
    this.cashEl = this.root.querySelector('#cash')!;
    this.cashMultEl = this.root.querySelector('#cashMult')!;
    this.heartsEl = this.root.querySelector('#hearts')!;
    this.weaponAmmoEl = this.root.querySelector('#ammo')!;
    this.armorEl = this.root.querySelector('#armor')!;
    this.promptEl = this.root.querySelector('#prompt')!;
    this.vehiclePromptEl = this.root.querySelector('#vehiclePrompt')!;
    this.speedoEl = this.root.querySelector('#speedo')!;
    this.carHealthEl = this.root.querySelector('#carHealth')!;
    this.carHealthFill = this.root.querySelector('#carHealthFill')!;
    this.minimapCanvas = this.root.querySelector('#minimapCanvas')!;
    this.minimapCtx = this.minimapCanvas.getContext('2d')!;
    this.minimapNorthEl = this.root.querySelector('#minimapNorth')!;
    this.minimapStreetEl = this.root.querySelector('#minimapStreet')!;
    this.minimapRingEl = this.root.querySelector('#minimapRing')!;
    this.syncMinimapRingRadius();
    window.addEventListener('resize', this.onResize, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      this.minimapResizeObserver = new ResizeObserver(() => this.syncMinimapRingRadius());
      this.minimapResizeObserver.observe(this.minimapRingEl);
    }
    this.crosshairEl = this.root.querySelector('#crosshair')!;
    this.ammoReserveEl = this.root.querySelector('#ammoReserve');
    this.reloadPill = this.root.querySelector('#reload')!;
    this.reloadFill = this.root.querySelector('#reloadFill')!;
    this.toastStackEl = this.root.querySelector('#toastStack')!;
    this.damageFlashEl = this.root.querySelector('#damageFlash')!;
    this.gameOverEl = this.root.querySelector('#gameOver')!;
    this.gameOverCashEl = this.root.querySelector('#gameOverCash')!;
    this.lockHintEl = this.root.querySelector('#lockHint')!;
    this.speedEl = this.speedoEl.querySelector('#speed')!;
    this.armorPctEl = this.armorEl.querySelector('#armorPct')!;
    this.vignetteEl =
      container.querySelector<HTMLDivElement>('.hud-vignette') ??
      document.querySelector<HTMLDivElement>('.hud-vignette');
    if (this.vignetteEl) {
      this.vignetteEl.style.setProperty('--speed-vignette', '0');
      this.vignetteEl.style.setProperty('--wanted-glow', '0');
      this.lastSpeedVignette = 0;
      this.lastWantedGlow = 0;
    }

    // Tapping or clicking the circular minimap opens the full-screen Catania map immediately without firing or rotating camera
    let mapTouchDownX = 0;
    let mapTouchDownY = 0;
    let mapTouchPid: number | null = null;
    const triggerMinimapOpen = () => {
      const now = performance.now();
      if (now - this.lastMinimapOpenAt < 320) return;
      this.lastMinimapOpenAt = now;
      this.minimapRingEl.blur();
      this.minimapClickHandler?.();
    };
    this.minimapRingEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.pointerType === 'touch') {
        e.preventDefault();
        mapTouchPid = e.pointerId;
        mapTouchDownX = e.clientX;
        mapTouchDownY = e.clientY;
        this.minimapRingEl.classList.add('pressed');
      }
    });
    this.minimapRingEl.addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'touch' || e.pointerId !== mapTouchPid) return;
      e.stopPropagation();
      e.preventDefault();
      mapTouchPid = null;
      this.minimapRingEl.classList.remove('pressed');
      if (Math.hypot(e.clientX - mapTouchDownX, e.clientY - mapTouchDownY) < 22) {
        triggerMinimapOpen();
      }
    });
    this.minimapRingEl.addEventListener('pointercancel', () => {
      mapTouchPid = null;
      this.minimapRingEl.classList.remove('pressed');
    });
    this.minimapRingEl.addEventListener('mousedown', (e) => {
      e.stopPropagation();
    });
    this.minimapRingEl.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      triggerMinimapOpen();
    });

    const restartBtn = this.root.querySelector<HTMLButtonElement>('#gameOverRestartBtn');
    restartBtn?.addEventListener('click', () => this.restartHandler?.());

    this.updateHearts(3);
  }

  private triggerPop(el: HTMLElement, timerKey: 'cashPopTimer' | 'multPopTimer') {
    const prevTimer = this[timerKey];
    if (prevTimer) clearTimeout(prevTimer);
    el.classList.add('pop');
    this[timerKey] = setTimeout(() => {
      el.classList.remove('pop');
      this[timerKey] = null;
    }, 180);
  }

  setGameOverRestartHandler(fn: () => void) {
    this.restartHandler = fn;
  }

  setMinimapClickHandler(fn: () => void) {
    this.minimapClickHandler = fn;
  }

  dispose() {
    window.removeEventListener('resize', this.onResize);
    this.minimapResizeObserver?.disconnect();
    this.minimapResizeObserver = null;
    if (this.cashPopTimer) {
      clearTimeout(this.cashPopTimer);
      this.cashPopTimer = null;
    }
    if (this.multPopTimer) {
      clearTimeout(this.multPopTimer);
      this.multPopTimer = null;
    }
    for (const id of this.toastTimers) clearTimeout(id);
    this.toastTimers.clear();
    this.restartHandler = null;
    this.minimapClickHandler = null;
    this.root.remove();
  }

  setMatchHidden(hidden: boolean) {
    this.root.style.display = hidden ? 'none' : '';
  }

  updateHearts(hp: number) {
    if (hp === this.lastHp) return;
    this.lastHp = hp;
    this.heartsEl.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const full = i < hp;
      const h = document.createElement('span');
      h.className = 'heart' + (full ? ' full' : '');
      h.innerHTML = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M12 21s-7.2-4.6-9.8-9.2C.4 8.6 2.2 4.6 6 4.3c2-.1 3.7.9 4.6 2.4.9-1.5 2.6-2.5 4.6-2.4 3.8.3 5.6 4.3 3.8 7.5C17.2 16.4 12 21 12 21z"/></svg>`;
      this.heartsEl.appendChild(h);
    }
  }

  setCash(n: number, mult = 1) {
    const safeCash = n ?? 0;
    const cashChanged = safeCash !== this.lastCash;
    const multChanged = mult !== this.lastCashMult;
    if (!cashChanged && !multChanged) return;

    if (cashChanged) {
      const prevCash = this.lastCash;
      this.lastCash = safeCash;
      this.cashEl.textContent = '€' + safeCash.toLocaleString('it-IT');
      if (prevCash !== null) {
        this.triggerPop(this.cashEl, 'cashPopTimer');
      }
    }

    if (multChanged) {
      const prevMult = this.lastCashMult;
      this.lastCashMult = mult;
      this.cashMultEl.textContent = 'x' + mult;
      this.cashMultEl.classList.toggle('boosted', mult > 1);
      if (prevMult !== null && mult > prevMult) {
        this.triggerPop(this.cashMultEl, 'multPopTimer');
      }
    }
  }

  setWanted(level: number) {
    const clamped = Math.max(0, Math.min(this.wantedIcons.length, Math.round(level)));
    if (clamped === this.lastWantedLevel) return;
    this.lastWantedLevel = clamped;
    this.wantedPanelEl.classList.toggle('active', clamped > 0);
    this.wantedIcons.forEach((s, i) => {
      const on = i < clamped;
      s.classList.toggle('on', on);
      s.style.animationDelay = on ? `${i * 0.14}s` : '0s';
    });
    if (this.vignetteEl) {
      const glow = clamped === 0 ? 0 : Math.min(1, Math.round((0.25 + (clamped - 1) * 0.15) * 100) / 100);
      if (glow !== this.lastWantedGlow) {
        this.lastWantedGlow = glow;
        this.vignetteEl.style.setProperty('--wanted-glow', String(glow));
      }
    }
  }

  setAmmo(n: number, reserve?: number) {
    if (n === this.lastAmmo && reserve === this.lastReserve) return;
    this.lastAmmo = n;
    this.lastReserve = reserve;
    this.weaponAmmoEl.textContent = String(n);
    if (this.ammoReserveEl) {
      this.ammoReserveEl.textContent = reserve === undefined ? '' : '/ ' + reserve;
    }
  }

  setReload(pct: number | null) {
    const rounded = pct === null ? null : Math.round(pct * 100);
    if (rounded === this.lastReloadPct) return;
    this.lastReloadPct = rounded;
    if (rounded === null) { this.reloadPill.classList.remove('show'); return; }
    this.reloadPill.classList.add('show');
    this.reloadFill.style.width = rounded + '%';
  }

  private readonly toastTimers = new Set<ReturnType<typeof setTimeout>>();

  showToast(text: string) {
    const upper = text.toUpperCase();
    const item = document.createElement('div');
    let variant = '';
    if (upper.includes('118')) variant = ' toast-ems';
    else if (upper.includes('POLIZIA') || upper.includes('AGENTE') || upper.includes('STELLE')) variant = ' toast-police';
    else if (upper.includes('FIAMME')) variant = ' toast-alert';
    item.className = 'toast-item' + variant;
    item.textContent = text;
    this.toastStackEl.appendChild(item);

    // Keep at most 3 simultaneous notifications in the bottom-left stack
    while (this.toastStackEl.children.length > 3) {
      this.toastStackEl.firstElementChild?.remove();
    }

    requestAnimationFrame(() => item.classList.add('show'));
    const t1 = setTimeout(() => {
      this.toastTimers.delete(t1);
      item.classList.remove('show');
      const t2 = setTimeout(() => {
        this.toastTimers.delete(t2);
        item.remove();
      }, 220);
      this.toastTimers.add(t2);
    }, 2600);
    this.toastTimers.add(t1);
  }

  flashDamage() {
    // Use Web Animations API instead of offsetWidth read to avoid synchronous layout reflow mid-frame
    if (typeof this.damageFlashEl.animate === 'function') {
      this.damageFlashEl.animate(
        [{ opacity: 0.72 }, { opacity: 0 }],
        { duration: 360, easing: 'ease-out', fill: 'forwards' },
      );
      return;
    }
    this.damageFlashEl.classList.remove('on');
    requestAnimationFrame(() => this.damageFlashEl.classList.add('on'));
  }

  showGameOver(cash: string) {
    this.gameOverCashEl.textContent = cash;
    this.gameOverEl.classList.add('show');
  }

  hideGameOver() {
    this.gameOverEl.classList.remove('show');
  }

  /** "click to capture the mouse" hint — shown in shooter modes when the capture is down */
  setLockHint(v: boolean) {
    const b = !!v;
    if (b === this.lastLockHint) return;
    this.lastLockHint = b;
    this.lockHintEl.classList.toggle('show', b);
  }

  setCrosshairRecoil(pct: number) {
    const clamped = Math.round(Math.max(0, Math.min(1, pct)) * 100) / 100;
    if (clamped === this.lastRecoil) return;
    this.lastRecoil = clamped;
    this.crosshairEl.style.setProperty('--recoil', String(clamped));
  }

  setCrosshairState(aiming: boolean, onTarget: boolean) {
    if (aiming !== this.lastCrossAim) {
      this.lastCrossAim = aiming;
      this.crosshairEl.classList.toggle('aim', aiming);
    }
    if (onTarget !== this.lastCrossTarget) {
      this.lastCrossTarget = onTarget;
      this.crosshairEl.classList.toggle('target', onTarget);
    }
  }

  setArmor(pct: number) {
    if (pct === this.lastArmor) return;
    this.lastArmor = pct;
    this.armorPctEl.textContent = pct + '%';
    this.armorEl.style.opacity = pct > 0 ? '1' : '0.72';
  }

  setPrompt(html: string | null) {
    if (html === this.lastPrompt) return;
    this.lastPrompt = html;
    if (html) { this.promptEl.innerHTML = html; this.promptEl.classList.add('show'); }
    else this.promptEl.classList.remove('show');
  }

  setVehiclePrompt(html: string | null) {
    if (html === this.lastVehiclePrompt) return;
    this.lastVehiclePrompt = html;
    if (html) { this.vehiclePromptEl.innerHTML = html; this.vehiclePromptEl.classList.add('show'); }
    else this.vehiclePromptEl.classList.remove('show');
  }

  setHint(_text: string) {
    // Persistent bottom-left controls bar intentionally removed
  }

  /** master switch kept as no-op for settings compatibility */
  setHintsVisible(_v: boolean) {
    // Persistent bottom-left controls bar intentionally removed
  }

  setSpeed(kmh: number, show: boolean) {
    const rounded = Math.round(kmh);
    if (show !== this.lastSpeedShow) {
      this.lastSpeedShow = show;
      this.speedoEl.classList.toggle('show', show);
    }
    if (rounded !== this.lastSpeed) {
      this.lastSpeed = rounded;
      this.speedEl.textContent = String(rounded);
    }
    if (this.vignetteEl) {
      const vig = show ? Math.round(Math.max(0, Math.min(1, (kmh - 25) / 95)) * 50) / 50 : 0;
      if (vig !== this.lastSpeedVignette) {
        this.lastSpeedVignette = vig;
        this.vignetteEl.style.setProperty('--speed-vignette', String(vig));
      }
    }
  }

  setCarHealth(ratio: number, visible: boolean) {
    const pct = Math.round(Math.max(0, Math.min(1, ratio)) * 1000);
    if (visible !== this.lastCarHealthVis) {
      this.lastCarHealthVis = visible;
      this.carHealthEl.style.opacity = visible ? '1' : '0';
      this.carHealthEl.style.transform = visible ? 'none' : 'translateY(8px)';
    }
    if (pct !== this.lastCarHealth) {
      this.lastCarHealth = pct;
      this.carHealthFill.style.width = `${pct * 0.1}%`;
      this.carHealthFill.classList.toggle('critical', pct <= 330);
    }
  }

  setCrosshair(x: number, y: number, visible: boolean) {
    const rx = Math.round(x * 2) * 0.5;
    const ry = Math.round(y * 2) * 0.5;
    if (visible !== this.lastCrossVis) {
      this.lastCrossVis = visible;
      this.crosshairEl.style.opacity = visible ? '1' : '0';
    }
    if (visible && (rx !== this.lastCrossX || ry !== this.lastCrossY)) {
      this.lastCrossX = rx;
      this.lastCrossY = ry;
      this.crosshairEl.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
    }
  }

  private syncMinimapRingRadius() {
    this.minimapRingRadius = (this.minimapRingEl.clientWidth || 176) * 0.5;
  }

  initMinimap(data: MinimapCityData) {
    this.minimapData = data;
    this.syncMinimapRingRadius();
  }

  updateMinimap(state: MinimapState) {
    if (!this.minimapData) return;

    if (state.streetName !== this.lastMinimapStreet) {
      this.lastMinimapStreet = state.streetName;
      this.minimapStreetEl.textContent = state.streetName;
    }

    // Orbit North 'N' badge smoothly around the circular radar border (cached radius avoids per-frame layout reflow)
    const ringRadius = this.minimapRingRadius;
    const nx = Math.sin(state.camYaw) * ringRadius;
    const ny = ringRadius - Math.cos(state.camYaw) * ringRadius;
    const nextTransform = `translate(${nx.toFixed(1)}px, ${ny.toFixed(1)}px)`;
    if (nextTransform !== this.lastNorthTransform) {
      this.lastNorthTransform = nextTransform;
      this.minimapNorthEl.style.transform = nextTransform;
    }

    // Render radar at ~20Hz on 60fps screens, but always redraw immediately on teleports / large jumps
    this.minimapFrame++;
    const jumped =
      Number.isNaN(this.lastRadarX) ||
      Math.hypot(state.x - this.lastRadarX, state.z - this.lastRadarZ) > 15;
    if (!jumped && this.minimapFrame > 2 && this.minimapFrame % 3 !== 0) return;
    const hasPulsing =
      state.wantedLevel > 0 ||
      (state.ambulances !== undefined && state.ambulances.length > 0) ||
      (state.firetrucks !== undefined && state.firetrucks.length > 0) ||
      (state.enemies !== undefined && state.enemies.length > 0) ||
      state.objective != null;
    if (
      !jumped &&
      !hasPulsing &&
      this.minimapFrame > 4 &&
      Math.abs(state.x - this.lastRadarX) < 0.25 &&
      Math.abs(state.z - this.lastRadarZ) < 0.25 &&
      Math.abs(state.camYaw - this.lastRadarYaw) < 0.015 &&
      Math.abs(state.heading - this.lastRadarHeading) < 0.02
    ) {
      return;
    }
    this.lastRadarX = state.x;
    this.lastRadarZ = state.z;
    this.lastRadarYaw = state.camYaw;
    this.lastRadarHeading = state.heading;

    const ctx = this.minimapCtx;
    const W = this.minimapCanvas.width;
    const H = this.minimapCanvas.height;
    const cx = W * 0.5;
    const cy = H * 0.5;
    const pxPerMeter = 1.38; // ~255m diameter across the circular radar for 1:1 readability
    const visRadiusM = (cx / pxPerMeter) + 95;
    const data = this.minimapData;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#151a22';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.translate(cx, cy);
    ctx.rotate(state.camYaw);
    ctx.scale(pxPerMeter, pxPerMeter);
    ctx.translate(-state.x, -state.z);

    // Ionian Sea & Porto di Catania water polygon (real continuous Catania coastline — zero roads in sea)
    ctx.fillStyle = '#1b3e57';
    ctx.beginPath();
    ctx.moveTo(MINIMAP_SEA_POLY[0][0], MINIMAP_SEA_POLY[0][1]);
    for (let i = 1; i < MINIMAP_SEA_POLY.length; i++) {
      ctx.lineTo(MINIMAP_SEA_POLY[i][0], MINIMAP_SEA_POLY[i][1]);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle Ionian coastline highlight
    ctx.strokeStyle = 'rgba(116, 198, 240, 0.42)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(CATANIA_COASTLINE_POINTS[0][0], CATANIA_COASTLINE_POINTS[0][1]);
    for (let i = 1; i < CATANIA_COASTLINE_POINTS.length; i++) {
      ctx.lineTo(CATANIA_COASTLINE_POINTS[i][0], CATANIA_COASTLINE_POINTS[i][1]);
    }
    ctx.stroke();

    const drawRadarPoly = (poly: readonly (readonly [number, number])[]) => {
      if (poly.length < 3) return;
      ctx.beginPath();
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i][0], poly[i][1]);
      }
      ctx.closePath();
    };

    // Real-aligned open plaza paving pads (drawn beneath OSM roads so real Via Etnea & Corso Italia stay continuous)
    for (let i = 0; i < MINIMAP_GROUND_SHAPES.length; i++) {
      const item = MINIMAP_GROUND_SHAPES[i];
      if (Math.hypot(item.spec.x - state.x, item.spec.z - state.z) > visRadiusM + item.radius) continue;
      drawRadarPoly(item.poly);
      ctx.fillStyle = '#534f47';
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 206, 178, 0.36)';
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }

    // Piazza Europa key sub-landmarks: Borghetto Europa (-1) sunken well, Torre Saracena mound & Fontana della Vela
    if (Math.hypot(FONTANA_VELA_CENTER.x - state.x, FONTANA_VELA_CENTER.z - state.z) < visRadiusM + 110) {
      drawRadarPoly(BORGHETTO_PIT_CUTOUT_WORLD);
      ctx.fillStyle = '#252b34';
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 204, 174, 0.55)';
      ctx.lineWidth = 1.0;
      ctx.stroke();

      ctx.save();
      ctx.translate(TORRE_SARACENA_CENTER.x, TORRE_SARACENA_CENTER.z);
      ctx.rotate(-TORRE_SARACENA_CENTER.yaw);
      ctx.fillStyle = '#2b6140';
      ctx.beginPath();
      ctx.ellipse(0, 0, TORRE_SARACENA_CENTER.rx * 0.9, TORRE_SARACENA_CENTER.rz * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6f6556';
      ctx.fillRect(-3.5, -3.5, 7, 7);
      ctx.restore();

      ctx.fillStyle = '#3aa0c4';
      ctx.beginPath();
      ctx.arc(FONTANA_VELA_CENTER.x, FONTANA_VELA_CENTER.z, FONTANA_VELA_CENTER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220, 240, 250, 0.72)';
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }

    // Expanded Real-Perimeter Giardino / Villa Bellini polygon in world space (~218 m x 390 m)
    if (Math.hypot(VILLA_BELLINI_WORLD_CENTER.x - state.x, VILLA_BELLINI_WORLD_CENTER.z - state.z) < visRadiusM + 260) {
      ctx.fillStyle = '#2b6140';
      ctx.beginPath();
      ctx.moveTo(VILLA_BELLINI_POLYGON[0][0], VILLA_BELLINI_POLYGON[0][1]);
      for (let i = 1; i < VILLA_BELLINI_POLYGON.length; i++) {
        ctx.lineTo(VILLA_BELLINI_POLYGON[i][0], VILLA_BELLINI_POLYGON[i][1]);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(132, 206, 152, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Piazza Roma 4 lush green garden parterres & iconic octagonal fountain
      for (let pi = 0; pi < PIAZZA_ROMA_PARTERRES.length; pi++) {
        drawRadarPoly(PIAZZA_ROMA_PARTERRES[pi]);
        ctx.fillStyle = '#2b6140';
        ctx.fill();
        ctx.strokeStyle = 'rgba(132, 206, 152, 0.45)';
        ctx.lineWidth = 1.0;
        ctx.stroke();
      }
      ctx.fillStyle = '#3aa0c4';
      ctx.beginPath();
      ctx.arc(PIAZZA_ROMA_CENTER.x, PIAZZA_ROMA_CENTER.z, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220, 240, 250, 0.72)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Real 1:1 Piazza Trento twin tree islands, Piazza Verga 4 garden bosques & Fontana dei Malavoglia
    if (Math.hypot(TRENTO_CENTER.x - state.x, TRENTO_CENTER.z - state.z) < visRadiusM + 120) {
      for (const islandPoly of [PIAZZA_TRENTO_NORTH_ISLAND_POLYGON, PIAZZA_TRENTO_SOUTH_ISLAND_POLYGON]) {
        drawRadarPoly(islandPoly);
        ctx.fillStyle = '#2b6140';
        ctx.fill();
        ctx.strokeStyle = 'rgba(132, 206, 152, 0.5)';
        ctx.lineWidth = 1.0;
        ctx.stroke();
      }
    }
    if (Math.hypot(VERGA_CENTER.x - state.x, VERGA_CENTER.z - state.z) < visRadiusM + 160) {
      for (let bi = 0; bi < PIAZZA_VERGA_GARDEN_BEDS.length; bi++) {
        drawRadarPoly(PIAZZA_VERGA_GARDEN_BEDS[bi]);
        ctx.fillStyle = '#2b6140';
        ctx.fill();
        ctx.strokeStyle = 'rgba(132, 206, 152, 0.5)';
        ctx.lineWidth = 1.0;
        ctx.stroke();
      }
      ctx.fillStyle = '#3aa0c4';
      ctx.beginPath();
      ctx.arc(FONTANA_MALAVOGLIA_CENTER.x, FONTANA_MALAVOGLIA_CENTER.z, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220, 240, 250, 0.72)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Real 1:1 Piazza Cavour (Il Borgo): travertine garden, 8 OSM beds, Fontana di Cerere & south fountain
    if (Math.hypot(FONTANA_CERERE_CENTER.x - state.x, FONTANA_CERERE_CENTER.z - state.z) < visRadiusM + 140) {
      drawRadarPoly(PIAZZA_CAVOUR_GARDEN_POLYGON);
      ctx.fillStyle = '#4e4c45';
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 206, 180, 0.42)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      for (let bi = 0; bi < PIAZZA_CAVOUR_GARDEN_BEDS.length; bi++) {
        drawRadarPoly(PIAZZA_CAVOUR_GARDEN_BEDS[bi]);
        ctx.fillStyle = '#2b6140';
        ctx.fill();
        ctx.strokeStyle = 'rgba(132, 206, 152, 0.52)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      ctx.fillStyle = '#3aa0c4';
      ctx.beginPath();
      ctx.arc(FONTANA_CERERE_CENTER.x, FONTANA_CERERE_CENTER.z, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220, 240, 250, 0.78)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.fillStyle = '#3aa0c4';
      ctx.beginPath();
      ctx.arc(PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.x, PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.z, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Real 1:1 Viale Africa, Stazione Centrale coastal rail fan, Proserpina fountain & Le Ciminiere Teatro dome + chimneys
    if (state.x > 820 && state.z < -260 && state.z > -1760) {
      ctx.save();
      ctx.strokeStyle = 'rgba(128, 138, 150, 0.55)';
      ctx.lineWidth = 18.0;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(COASTAL_RAIL_MASTER_SPINE[0][0], COASTAL_RAIL_MASTER_SPINE[0][1]);
      for (let i = 1; i < COASTAL_RAIL_MASTER_SPINE.length; i++) {
        ctx.lineTo(COASTAL_RAIL_MASTER_SPINE[i][0], COASTAL_RAIL_MASTER_SPINE[i][1]);
      }
      ctx.stroke();

      ctx.strokeStyle = '#2d6e43';
      ctx.lineWidth = 2.4;
      for (const seg of VIALE_AFRICA_MEDIAN_SEGMENTS) {
        ctx.beginPath();
        ctx.moveTo(seg[0][0], seg[0][1]);
        for (let i = 1; i < seg.length; i++) ctx.lineTo(seg[i][0], seg[i][1]);
        ctx.stroke();
      }
      ctx.restore();

      // Giardino di Proserpina triangular park + Fontana di Proserpina inside it
      ctx.fillStyle = '#2b6140';
      ctx.beginPath();
      ctx.moveTo(GIARDINO_PROSERPINA_SOUTH_POLYGON[0][0], GIARDINO_PROSERPINA_SOUTH_POLYGON[0][1]);
      for (let i = 1; i < GIARDINO_PROSERPINA_SOUTH_POLYGON.length; i++) {
        ctx.lineTo(GIARDINO_PROSERPINA_SOUTH_POLYGON[i][0], GIARDINO_PROSERPINA_SOUTH_POLYGON[i][1]);
      }
      ctx.closePath();
      ctx.fill();

      // Triangular traffic island at Via VI Aprile / Stazione junction
      ctx.beginPath();
      ctx.moveTo(STAZIONE_TRIANGULAR_ISLAND_POLYGON[0][0], STAZIONE_TRIANGULAR_ISLAND_POLYGON[0][1]);
      for (let i = 1; i < STAZIONE_TRIANGULAR_ISLAND_POLYGON.length; i++) {
        ctx.lineTo(STAZIONE_TRIANGULAR_ISLAND_POLYGON[i][0], STAZIONE_TRIANGULAR_ISLAND_POLYGON[i][1]);
      }
      ctx.closePath();
      ctx.fill();

      // Stazione Centrale NE Car Parking Lot & AMTS boarding islands
      ctx.fillStyle = 'rgba(66, 74, 86, 0.78)';
      ctx.beginPath();
      ctx.moveTo(STAZIONE_NE_PARKING_POLYGON[0][0], STAZIONE_NE_PARKING_POLYGON[0][1]);
      for (let i = 1; i < STAZIONE_NE_PARKING_POLYGON.length; i++) {
        ctx.lineTo(STAZIONE_NE_PARKING_POLYGON[i][0], STAZIONE_NE_PARKING_POLYGON[i][1]);
      }
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.strokeStyle = '#9aa4b0';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      for (const isl of STAZIONE_AMTS_BOARDING_ISLANDS) {
        ctx.beginPath();
        ctx.moveTo(isl.start[0], isl.start[1]);
        ctx.lineTo(isl.end[0], isl.end[1]);
        ctx.stroke();
      }
      ctx.restore();

      // Piazza Papa Giovanni XXIII North & South crescent gardens (with open E-W transit corridor)
      const rcX = PIAZZA_GIOVANNI_XXIII_CENTER.x;
      const rcZ = PIAZZA_GIOVANNI_XXIII_CENTER.z;
      ctx.fillStyle = '#2b6140';
      for (const isNorth of [true, false]) {
        const r = 28.0;
        const zCut = isNorth ? -583.0 : -563.0;
        const dzCut = zCut - rcZ;
        const halfX = Math.sqrt(Math.max(12, r * r - dzCut * dzCut));
        const a0 = Math.atan2(dzCut, -halfX);
        const a1 = Math.atan2(dzCut, halfX);
        ctx.beginPath();
        ctx.arc(rcX, rcZ, r, a0, a1, !isNorth);
        ctx.closePath();
        ctx.fill();
      }

      ctx.beginPath();
      ctx.ellipse(
        PIAZZA_GALATEA_ROUNDABOUT.cx,
        PIAZZA_GALATEA_ROUNDABOUT.cz,
        PIAZZA_GALATEA_ROUNDABOUT.rx * 0.72,
        PIAZZA_GALATEA_ROUNDABOUT.rz * 0.72,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      ctx.fillStyle = '#3aa0c4';
      ctx.beginPath();
      ctx.arc(PROSERPINA_FOUNTAIN_CENTER.x, PROSERPINA_FOUNTAIN_CENTER.z, PROSERPINA_FOUNTAIN_CENTER.outerRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#232b38';
      ctx.beginPath();
      ctx.ellipse(TEATRO_CIMINIERE_DOME.cx, TEATRO_CIMINIERE_DOME.cz, TEATRO_CIMINIERE_DOME.rx, TEATRO_CIMINIERE_DOME.rz, -TEATRO_CIMINIERE_DOME.yaw, 0, Math.PI * 2);
      ctx.fill();

      for (const ch of CIMINIERE_CHIMNEYS) {
        ctx.fillStyle = '#c8583c';
        ctx.beginPath();
        ctx.arc(ch.x, ch.z, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Real-Aligned Giardino Pacini & Piazza Alcalà / Piazza Paolo Borsellino (south of Via Dusmet)
    if (Math.hypot(MINIMAP_PACINI_GEO.piazzettaCenter[0] - state.x, MINIMAP_PACINI_GEO.piazzettaCenter[1] - state.z) < visRadiusM + 130) {
      // Piazza Alcalà / Paolo Borsellino paved square
      const pl = MINIMAP_PACINI_GEO.plazaCorners;
      ctx.fillStyle = '#5a564c';
      ctx.beginPath();
      ctx.moveTo(pl[0][0], pl[0][1]);
      for (let i = 1; i < pl.length; i++) ctx.lineTo(pl[i][0], pl[i][1]);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 206, 180, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Fontana di Piazza Alcalà turquoise ring
      ctx.fillStyle = '#3aa0c4';
      ctx.beginPath();
      ctx.arc(MINIMAP_PACINI_GEO.fountainCenter[0], MINIMAP_PACINI_GEO.fountainCenter[1], 5.6, 0, Math.PI * 2);
      ctx.fill();

      // Lush green Giardino Pacini directly bordering Piazza Alcalà to the north
      const pk = MINIMAP_PACINI_GEO.parkCorners;
      ctx.fillStyle = '#2b6140';
      ctx.beginPath();
      ctx.moveTo(pk[0][0], pk[0][1]);
      for (let i = 1; i < pk.length; i++) ctx.lineTo(pk[i][0], pk[i][1]);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(132, 206, 152, 0.6)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Open-air Fiume Amenano canal polyline
      const canalPts = MINIMAP_PACINI_GEO.canalPoints;
      ctx.strokeStyle = '#4cb6db';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(canalPts[0][0], canalPts[0][1]);
      for (let i = 1; i < canalPts.length; i++) {
        ctx.lineTo(canalPts[i][0], canalPts[i][1]);
      }
      ctx.stroke();
    }

    // Single authoritative full-city 1:1 OSM road network in visible radar AABB
    const visibleNamedRoads: NamedRoadCandidate[] = [];
    if (data.forEachOsmRoadInAABB) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const minVisX = state.x - visRadiusM;
      const maxVisX = state.x + visRadiusM;
      const minVisZ = state.z - visRadiusM;
      const maxVisZ = state.z + visRadiusM;
      data.forEachOsmRoadInAABB(minVisX, maxVisX, minVisZ, maxVisZ, (rd) => {
        const pts = rd.pts;
        if (pts.length < 2) return;
        const major = rd.c === 'primary' || rd.c === 'secondary' || rd.c === 'trunk' || rd.c === 'motorway';
        ctx.strokeStyle = major ? '#c9a85c' : '#566070';
        ctx.lineWidth = Math.max(2.4, rd.w * 0.78);
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let p = 1; p < pts.length; p++) {
          ctx.lineTo(pts[p][0], pts[p][1]);
        }
        ctx.stroke();
        if (isRealOsmStreetName(rd.name)) {
          visibleNamedRoads.push(rd);
        }
      });
      ctx.restore();
    }

    // Real-aligned standalone monuments, churches (including cruciform Cathedral), palazzi & parks from single registry
    for (let i = 0; i < MINIMAP_SOLID_SHAPES.length; i++) {
      const item = MINIMAP_SOLID_SHAPES[i];
      if (Math.hypot(item.spec.x - state.x, item.spec.z - state.z) > visRadiusM + item.radius) continue;
      drawRadarPoly(item.poly);
      if (item.kind === 'park') {
        ctx.fillStyle = '#2b6140';
        ctx.strokeStyle = 'rgba(132, 206, 152, 0.58)';
      } else if (item.kind === 'water') {
        ctx.fillStyle = '#3aa0c4';
        ctx.strokeStyle = 'rgba(220, 240, 250, 0.72)';
      } else if (item.kind === 'church') {
        ctx.fillStyle = '#5a4e3f';
        ctx.strokeStyle = 'rgba(235, 208, 146, 0.78)';
      } else if (item.kind === 'monument') {
        ctx.fillStyle = '#4e473e';
        ctx.strokeStyle = 'rgba(224, 194, 134, 0.70)';
      } else {
        ctx.fillStyle = '#313a49';
        ctx.strokeStyle = 'rgba(202, 192, 168, 0.52)';
      }
      ctx.fill();
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Monastero dei Benedettini & Piazza Dante 1:1 interior cutouts (Cloisters, Cafféhaus, Fountain, Meridiana, Gardens)
    if (Math.hypot(-635 - state.x, -220 - state.z) < visRadiusM + 190) {
      for (const gardenPoly of [GIARDINO_BIBLIOTECA_POLYGON, ORTO_NOVIZI_POLYGON]) {
        drawRadarPoly(gardenPoly);
        ctx.fillStyle = '#2b6140';
        ctx.fill();
        ctx.strokeStyle = 'rgba(132, 206, 152, 0.52)';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      ctx.fillStyle = '#245838';
      for (const fg of FICUS_GROVES) {
        ctx.fillRect(fg.minX, fg.minZ, fg.maxX - fg.minX, fg.maxZ - fg.minZ);
      }
      ctx.fillRect(
        SOUTHERN_PINES_RECT.minX,
        SOUTHERN_PINES_RECT.minZ,
        SOUTHERN_PINES_RECT.maxX - SOUTHERN_PINES_RECT.minX,
        SOUTHERN_PINES_RECT.maxZ - SOUTHERN_PINES_RECT.minZ,
      );
      ctx.fillStyle = '#2a2622';
      ctx.fillRect(
        SCAVI_ROMANI_SUD_RECT.minX,
        SCAVI_ROMANI_SUD_RECT.minZ,
        SCAVI_ROMANI_SUD_RECT.maxX - SCAVI_ROMANI_SUD_RECT.minX,
        SCAVI_ROMANI_SUD_RECT.maxZ - SCAVI_ROMANI_SUD_RECT.minZ,
      );
      // Chiostro di Levante + Cafféhaus
      ctx.fillStyle = '#2b6140';
      ctx.fillRect(
        CHIOSTRO_LEVANTE_RECT.minX,
        CHIOSTRO_LEVANTE_RECT.minZ,
        CHIOSTRO_LEVANTE_RECT.maxX - CHIOSTRO_LEVANTE_RECT.minX,
        CHIOSTRO_LEVANTE_RECT.maxZ - CHIOSTRO_LEVANTE_RECT.minZ,
      );
      ctx.strokeStyle = 'rgba(232, 212, 166, 0.65)';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(
        CHIOSTRO_LEVANTE_RECT.minX,
        CHIOSTRO_LEVANTE_RECT.minZ,
        CHIOSTRO_LEVANTE_RECT.maxX - CHIOSTRO_LEVANTE_RECT.minX,
        CHIOSTRO_LEVANTE_RECT.maxZ - CHIOSTRO_LEVANTE_RECT.minZ,
      );
      ctx.fillStyle = '#d9a44a';
      ctx.fillRect(
        CHIOSTRO_LEVANTE_RECT.caffehausX - 4.2,
        CHIOSTRO_LEVANTE_RECT.caffehausZ - 4.2,
        8.4,
        8.4,
      );
      // Chiostro di Ponente (dei Marmi) + Fontana
      ctx.fillStyle = '#5c584e';
      ctx.fillRect(
        CHIOSTRO_PONENTE_RECT.minX,
        CHIOSTRO_PONENTE_RECT.minZ,
        CHIOSTRO_PONENTE_RECT.maxX - CHIOSTRO_PONENTE_RECT.minX,
        CHIOSTRO_PONENTE_RECT.maxZ - CHIOSTRO_PONENTE_RECT.minZ,
      );
      ctx.strokeStyle = 'rgba(232, 212, 166, 0.65)';
      ctx.strokeRect(
        CHIOSTRO_PONENTE_RECT.minX,
        CHIOSTRO_PONENTE_RECT.minZ,
        CHIOSTRO_PONENTE_RECT.maxX - CHIOSTRO_PONENTE_RECT.minX,
        CHIOSTRO_PONENTE_RECT.maxZ - CHIOSTRO_PONENTE_RECT.minZ,
      );
      ctx.fillStyle = '#3aa0c4';
      ctx.beginPath();
      ctx.arc(CHIOSTRO_PONENTE_RECT.fountainX, CHIOSTRO_PONENTE_RECT.fountainZ, 4.6, 0, Math.PI * 2);
      ctx.fill();
      // Meridiana Solare & Crossing Dome
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(BENEDETTINI_METRICS.church.meridianaX, BENEDETTINI_METRICS.church.meridianaMinZ);
      ctx.lineTo(BENEDETTINI_METRICS.church.meridianaX, BENEDETTINI_METRICS.church.meridianaMaxZ);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(BENEDETTINI_METRICS.church.domeX, BENEDETTINI_METRICS.church.domeZ, 9.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(246, 224, 168, 0.85)';
      ctx.stroke();
    }

    // Villa Bellini Cavalcavia Monumentale drawn ABOVE real OSM Via Sant'Euplio
    if (Math.hypot(VILLA_BELLINI_WORLD_CENTER.x - state.x, VILLA_BELLINI_WORLD_CENTER.z - state.z) < visRadiusM + 160) {
      ctx.fillStyle = 'rgba(56, 122, 78, 0.9)';
      drawRadarPoly(VILLA_SANT_EUPLIO_BRIDGE_POLYGON);
      ctx.fill();
      ctx.strokeStyle = 'rgba(225, 200, 128, 0.9)';
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }

    // Real 1:1 Piazza dei Martiri della Libertà (oval park, twin lawns, central stone plaza & Statua di Sant'Agata)
    if (Math.hypot(PIAZZA_MARTIRI_CENTER.x - state.x, PIAZZA_MARTIRI_CENTER.z - state.z) < visRadiusM + 140) {
      drawRadarPoly(MINIMAP_MARTIRI_GEO.outerPolygon);
      ctx.fillStyle = '#4e4c45';
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 206, 180, 0.48)';
      ctx.lineWidth = 1.0;
      ctx.stroke();

      for (const lawn of [MINIMAP_MARTIRI_GEO.northLawn, MINIMAP_MARTIRI_GEO.southLawn]) {
        drawRadarPoly(lawn);
        ctx.fillStyle = '#2b6140';
        ctx.fill();
        ctx.strokeStyle = 'rgba(132, 206, 152, 0.48)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }

      drawRadarPoly(MINIMAP_MARTIRI_GEO.centralPlaza);
      ctx.fillStyle = '#737067';
      ctx.fill();

      ctx.fillStyle = '#7d7a70';
      ctx.beginPath();
      ctx.arc(
        MINIMAP_MARTIRI_GEO.terraceCenter[0],
        MINIMAP_MARTIRI_GEO.terraceCenter[1],
        MINIMAP_MARTIRI_GEO.terraceRadius,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(MINIMAP_MARTIRI_GEO.statuePos[0], MINIMAP_MARTIRI_GEO.statuePos[1], 3.0, 0, Math.PI * 2);
      ctx.fill();

      drawRadarPoly(MINIMAP_MARTIRI_GEO.giardinettoNord);
      ctx.fillStyle = '#2b6140';
      ctx.fill();
    }

    // Passeggiata alla Marina continuous pedestrian promenade & Giardino di Proserpina
    if (Math.hypot(920 - state.x, -280 - state.z) < visRadiusM + 360) {
      drawRadarPoly(MINIMAP_MARTIRI_GEO.passeggiataPolygon);
      ctx.fillStyle = '#62666b';
      ctx.fill();
      ctx.strokeStyle = 'rgba(232, 224, 204, 0.58)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      for (const proPark of [
        MINIMAP_MARTIRI_GEO.giardinoProserpinaSouth,
        MINIMAP_MARTIRI_GEO.giardinoProserpinaFountain,
      ]) {
        drawRadarPoly(proPark);
        ctx.fillStyle = '#2b6140';
        ctx.fill();
      }
    }

    // Ground-level FS Coastal Railway behind Piazza dei Martiri & Via VI Aprile -> Stazione Centrale
    if (Math.hypot(910 - state.x, -210 - state.z) < visRadiusM + 480) {
      const coastalRailPts = MINIMAP_PACINI_GEO.coastalRailwayPoints;
      if (coastalRailPts.length >= 2) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(120, 132, 146, 0.72)';
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(coastalRailPts[0][0], coastalRailPts[0][1]);
        for (let i = 1; i < coastalRailPts.length; i++) {
          ctx.lineTo(coastalRailPts[i][0], coastalRailPts[i][1]);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(218, 228, 240, 0.82)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // Curved Archi della Marina Viaduct drawn ABOVE Via Pardo, Giardino Pacini & Via Dusmet (ends at Piazza S. Francesco di Paola)
    if (Math.hypot(365 - state.x, 72 - state.z) < visRadiusM + 460) {
      const archiPts = MINIMAP_PACINI_GEO.archiPoints;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#c87c5d';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(archiPts[0][0], archiPts[0][1]);
      for (let i = 1; i < archiPts.length; i++) {
        ctx.lineTo(archiPts[i][0], archiPts[i][1]);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Upright micro landmark & real 1:1 OSM street labels inside radar (collision-avoided in screen space)
    const cosYaw = Math.cos(state.camYaw);
    const sinYaw = Math.sin(state.camYaw);
    const placedLabels: Array<{ sx: number; sy: number; hw: number; hh: number }> = [];
    const maxLabelRimPx = cx - 26;

    const tryDrawUprightLabel = (
      lx: number,
      lz: number,
      text: string,
      color = 'rgba(244,246,248,0.84)',
      fontPx = 16,
      avoidPlayerCenter = false,
    ): boolean => {
      const dx = lx - state.x;
      const dz = lz - state.z;
      const sx = (dx * cosYaw - dz * sinYaw) * pxPerMeter;
      const sy = (dx * sinYaw + dz * cosYaw) * pxPerMeter;
      const distPx = Math.hypot(sx, sy);
      if (distPx > maxLabelRimPx) return false;
      if (avoidPlayerCenter && distPx < 18) return false;

      const font = `700 ${fontPx}px "Avenir Next", "Segoe UI", sans-serif`;
      const estW = Math.max(36, text.length * fontPx * 0.56) + 10;
      const hw = estW * 0.5;
      const hh = fontPx * 0.68;

      for (let i = 0; i < placedLabels.length; i++) {
        const b = placedLabels[i];
        if (Math.abs(b.sx - sx) < b.hw + hw && Math.abs(b.sy - sy) < b.hh + hh) {
          return false;
        }
      }
      placedLabels.push({ sx, sy, hw, hh });

      ctx.save();
      ctx.translate(lx, lz);
      ctx.rotate(-state.camYaw);
      ctx.scale(1 / pxPerMeter, 1 / pxPerMeter);
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10, 14, 20, 0.92)';
      ctx.strokeText(text, 0, 0);
      ctx.fillStyle = color;
      ctx.fillText(text, 0, 0);
      ctx.restore();
      return true;
    };

    const duomoSpec = STRUCTURE_BY_ID.piazza_duomo_plaza;
    const uniSpec = STRUCTURE_BY_ID.piazza_universita_plaza;
    tryDrawUprightLabel(duomoSpec.x, duomoSpec.z, 'P. Duomo', '#ffe3a8');
    tryDrawUprightLabel(STRUCTURE_BY_ID.cattedrale_sant_agata.x, STRUCTURE_BY_ID.cattedrale_sant_agata.z, 'Cattedrale', '#ffe3a8');
    tryDrawUprightLabel(uniSpec.x, uniSpec.z, 'P. Università', '#ffe3a8');
    tryDrawUprightLabel(-18.8, -315.6, 'Q. Canti', '#ffe3a8');
    tryDrawUprightLabel(STESICORO_WORLD_ANCHOR.x, STESICORO_WORLD_ANCHOR.z, 'P. Stesicoro', '#ffe3a8');
    tryDrawUprightLabel(VILLA_BELLINI_WORLD_CENTER.x, VILLA_BELLINI_WORLD_CENTER.z, 'Villa Bellini', '#9be3b4');
    tryDrawUprightLabel(MINIMAP_ROMA_PT.x, MINIMAP_ROMA_PT.z, 'Piazza Roma', '#ffe3a8');
    tryDrawUprightLabel(MINIMAP_BORGO_PT.x, MINIMAP_BORGO_PT.z, 'P. Cavour · Borgo', '#ffe3a8');
    tryDrawUprightLabel(MINIMAP_GIOENI_PT.x, MINIMAP_GIOENI_PT.z, 'Tondo Gioeni', '#ffe3a8');
    tryDrawUprightLabel(MINIMAP_PACINI_GEO.piazzettaCenter[0], MINIMAP_PACINI_GEO.piazzettaCenter[1], 'Giardino Pacini', '#9be3b4');
    tryDrawUprightLabel(MINIMAP_PACINI_GEO.fountainCenter[0], MINIMAP_PACINI_GEO.fountainCenter[1], 'P. Borsellino', '#ffe3a8');
    tryDrawUprightLabel(PIAZZA_MARTIRI_CENTER.x, PIAZZA_MARTIRI_CENTER.z, 'P. Martiri', '#ffe3a8');

    // Major 1:1 Iconic Landmarks
    for (let li = 0; li < MINIMAP_LANDMARK_IDS.length; li++) {
      const lm = LANDMARK_BY_ID[MINIMAP_LANDMARK_IDS[li]];
      if (lm) tryDrawUprightLabel(lm.x, lm.z, lm.name.split('·')[0].trim(), '#ffe3a8');
    }

    // Real 1:1 Piazza Trento, Piazza Giovanni Verga, Piazza Europa & Lungomare
    for (let ci = 0; ci < MINIMAP_CORSO_LABEL_PTS.length; ci++) {
      const item = MINIMAP_CORSO_LABEL_PTS[ci];
      tryDrawUprightLabel(item.pt.x, item.pt.z, item.text, item.color);
    }

    // Dynamic real 1:1 OSM street names anchored directly onto visible road geometry
    if (visibleNamedRoads.length > 0) {
      const roadLabels = pickMinimapRoadLabels(
        state.x,
        state.z,
        (maxLabelRimPx / pxPerMeter) * 0.96,
        visibleNamedRoads,
        5,
      );
      let drawnStreets = 0;
      for (let ri = 0; ri < roadLabels.length && drawnStreets < 5; ri++) {
        const rl = roadLabels[ri];
        const col = rl.major ? '#f2d98b' : 'rgba(224, 232, 244, 0.84)';
        if (tryDrawUprightLabel(rl.x, rl.z, rl.text, col, rl.major ? 15 : 14, true)) {
          drawnStreets++;
        }
      }
    }

    // Nearby hostile / alerted gang members (subtle crimson indicators)
    if (state.enemies && state.enemies.length > 0) {
      for (let i = 0; i < state.enemies.length; i++) {
        const e = state.enemies[i];
        if (Math.hypot(e.x - state.x, e.z - state.z) > visRadiusM) continue;
        ctx.fillStyle = e.combat ? '#ff3b47' : 'rgba(255, 118, 92, 0.78)';
        ctx.beginPath();
        ctx.arc(e.x, e.z, e.combat ? 2.7 : 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = '#181c24';
        ctx.stroke();
      }
    }

    // Emergency 118 ambulances (crisp pulsing white/red medical cross icons)
    if (state.ambulances && state.ambulances.length > 0) {
      const emsPulse = Math.floor(performance.now() / 420) % 2 === 0;
      for (let i = 0; i < state.ambulances.length; i++) {
        const a = state.ambulances[i];
        ctx.save();
        ctx.translate(a.x, a.z);
        ctx.rotate(-state.camYaw);
        ctx.fillStyle = emsPulse ? '#ffffff' : '#ffecec';
        ctx.beginPath();
        ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = emsPulse ? '#e62e3d' : '#ff6b73';
        ctx.stroke();
        // Red medical cross inside badge
        ctx.fillStyle = '#e62e3d';
        ctx.fillRect(-2.5, -0.85, 5.0, 1.7);
        ctx.fillRect(-0.85, -2.5, 1.7, 5.0);
        ctx.restore();
      }
    }

    // Emergency 115 Vigili del Fuoco fire engines (pulsing crimson/amber fire badge)
    if (state.firetrucks && state.firetrucks.length > 0) {
      const firePulse = Math.floor(performance.now() / 380) % 2 === 0;
      for (let i = 0; i < state.firetrucks.length; i++) {
        const f = state.firetrucks[i];
        ctx.save();
        ctx.translate(f.x, f.z);
        ctx.rotate(-state.camYaw);
        ctx.fillStyle = firePulse ? '#e6241f' : '#ff6a1a';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = firePulse ? '#ffd84d' : '#ffffff';
        ctx.stroke();
        // Crisp flame diamond inside 115 badge
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath();
        ctx.moveTo(0, -2.6);
        ctx.lineTo(2.0, 0.3);
        ctx.lineTo(0, 2.5);
        ctx.lineTo(-2.0, 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Polizia, Carabinieri (112) & dismounted foot officers (pulsing dots <= 2 Hz when wanted)
    if (state.wantedLevel > 0) {
      const pulse = Math.floor(performance.now() / 360) % 2 === 0;
      for (let i = 0; i < state.police.length; i++) {
        const p = state.police[i];
        ctx.fillStyle = pulse ? '#ff4f5a' : '#4da6ff';
        ctx.beginPath();
        ctx.arc(p.x, p.z, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
      if (state.carabinieri && state.carabinieri.length > 0) {
        for (let i = 0; i < state.carabinieri.length; i++) {
          const cb = state.carabinieri[i];
          ctx.fillStyle = pulse ? '#0f2447' : '#d61c34';
          ctx.beginPath();
          ctx.arc(cb.x, cb.z, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 1.35;
          ctx.strokeStyle = pulse ? '#4da6ff' : '#ffffff';
          ctx.stroke();
        }
      }
      if (state.officers && state.officers.length > 0) {
        for (let i = 0; i < state.officers.length; i++) {
          const o = state.officers[i];
          ctx.fillStyle = pulse ? '#4da6ff' : '#ff4f5a';
          ctx.beginPath();
          ctx.arc(o.x, o.z, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 0.9;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        }
      }
    }

    // Player chevron arrow at current position
    ctx.save();
    ctx.translate(state.x, state.z);
    ctx.rotate(Math.PI - state.heading);
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#12161d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -6.2);
    ctx.lineTo(4.4, 4.6);
    ctx.lineTo(0, 2.3);
    ctx.lineTo(-4.4, 4.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Objective target indicator (clamped neatly inside circular rim if far away)
    if (state.objective) {
      const dx = state.objective.x - state.x;
      const dz = state.objective.z - state.z;
      const rx = (dx * Math.cos(state.camYaw) - dz * Math.sin(state.camYaw)) * pxPerMeter;
      const ry = (dx * Math.sin(state.camYaw) + dz * Math.cos(state.camYaw)) * pxPerMeter;
      const distPx = Math.hypot(rx, ry);
      const maxRim = cx - 14;
      const k = distPx > maxRim ? maxRim / distPx : 1;
      const bx = cx + rx * k;
      const by = cy + ry * k;

      ctx.save();
      ctx.beginPath();
      ctx.translate(bx, by);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = state.wantedLevel > 0 ? '#ff5b64' : '#ffe07a';
      ctx.strokeStyle = '#12161d';
      ctx.lineWidth = 2.4;
      ctx.rect(-6, -6, 12, 12);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}
