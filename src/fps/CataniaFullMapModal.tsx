import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import {
  PIAZZA_ROMA_CENTER,
  PIAZZA_ROMA_PARTERRES,
  VILLA_BELLINI_POLYGON,
  VILLA_SANT_EUPLIO_BRIDGE_POLYGON,
} from '../world/sectors/villaBelliniLayout';
import { getGiardinoPaciniMapGeometry } from '../world/sectors/giardinoPaciniLayout';
import { getPiazzaMartiriMapGeometry } from '../world/sectors/piazzaMartiriLayout';
import {
  CATANIA_STANDALONE_STRUCTURES,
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
} from '../world/sectors/trentoVergaLayout';
import {
  FONTANA_CERERE_CENTER,
  PIAZZA_CAVOUR_GARDEN_BEDS,
  PIAZZA_CAVOUR_GARDEN_POLYGON,
  PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER,
  PIAZZA_CAVOUR_SOUTH_PARKING_POLYGON,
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
  CHIOSCO_STAZIONE_CENTER,
  CIMINIERE_CHIMNEYS,
  CIMINIERE_HALLS,
  COASTAL_RAIL_MASTER_SPINE,
  PIAZZA_GALATEA_ROUNDABOUT,
  PIAZZA_GIOVANNI_XXIII_CENTER,
  PROSERPINA_CHORISIA_POS,
  PROSERPINA_FOUNTAIN_CENTER,
  STAZIONE_AMTS_BOARDING_ISLANDS,
  STAZIONE_NE_PARKING_POLYGON,
  STAZIONE_TRIANGULAR_ISLAND_POLYGON,
  TEATRO_CIMINIERE_DOME,
  VIALE_AFRICA_MEDIAN_SEGMENTS,
  ZO_CULTURE_CENTER,
} from '../world/monuments/vialeAfricaLayout';
import {
  LIDO_COCOA_POOL,
  LI_CUTI_BEACH_POLYGON,
  LI_CUTI_MOLO_POINTS,
  LUNGOMARE_SOLARIUMS,
  MONUMENTO_EXEDRA,
  MONUMENTO_RIBBON_SPINE,
  MONUMENTO_VELE_FOOTPRINT,
  OGNINA_SPECS,
  PIAZZA_NETTUNO_CENTER,
  PIAZZA_NETTUNO_PARTERRES,
} from '../world/lungomare/lungomareLayout';
import {
  CATANIA_MAP_BOUNDS,
  computeDistanceMeters,
  filterMapPlaces,
  findNearestPlaceOnScreen,
  fitBoundsViewport,
  formatDistanceMeters,
  panViewportByPixels,
  screenToWorld,
  worldToScreen,
  zoomViewportAt,
  type MapPlace,
  type MapPlaceCategory,
  type MapPlaceItemCategory,
  type MapViewport,
} from './cataniaMapLogic';
import {
  cataniaMapGamepadBridge,
  getCataniaMapSnapshot,
  subscribeCataniaMap,
} from './cataniaMapStore';
import type { ControllerFamily } from '../game/GamepadManager';
import { cycleIndex, getGamepadGlyphs, stepFocusIndex } from '../ui/gamepadMenuNav';

const FULLMAP_PACINI_GEO = getGiardinoPaciniMapGeometry();
const FULLMAP_MARTIRI_GEO = getPiazzaMartiriMapGeometry();

const MAP_CATEGORIES: readonly MapPlaceCategory[] = [
  'Tutti',
  'Centro',
  'Monumenti',
  'Lungomare',
  'Nord',
  'Porto & Sud',
];

const CATEGORY_COLORS: Record<MapPlaceItemCategory, string> = {
  Centro: '#ffd166',
  Monumenti: '#f4a261',
  Lungomare: '#5ce1ff',
  Nord: '#f28482',
  'Porto & Sud': '#95d5b2',
};

const FULLMAP_SEA_POLY = getCataniaSeaPolygon(5800);

interface MapStructureShape {
  readonly spec: StandaloneStructureSpec;
  readonly poly: readonly (readonly [number, number])[];
  readonly radius: number;
  readonly kind: 'plaza' | 'park' | 'water' | 'church' | 'monument' | 'building';
}

function classifyStructureKind(spec: StandaloneStructureSpec): MapStructureShape['kind'] {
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

const FULLMAP_STRUCTURE_SHAPES: readonly MapStructureShape[] = CATANIA_STANDALONE_STRUCTURES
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
    kind: classifyStructureKind(spec),
  }));

const FULLMAP_GROUND_SHAPES = FULLMAP_STRUCTURE_SHAPES.filter((s) => s.kind === 'plaza');
const FULLMAP_SOLID_SHAPES = FULLMAP_STRUCTURE_SHAPES.filter((s) => s.kind !== 'plaza');

interface SelectedPoint {
  id: string | null;
  name: string;
  subtitle: string;
  category: string;
  x: number;
  z: number;
}

/**
 * Full-screen interactive Catania tactical map popup.
 * Replaces "Mappa & Regia" with pan, zoom, live place search, and instant teleport.
 * Zero backdrop-filter over WebGL; pure 2D HiDPI vector canvas + semantic accessible sidebar.
 */
export function CataniaFullMapModal() {
  const snap = useSyncExternalStore(subscribeCataniaMap, getCataniaMapSnapshot);

  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const [canvasSize, setCanvasSize] = useState({ w: 920, h: 720 });
  const [viewport, setViewport] = useState<MapViewport>(() =>
    fitBoundsViewport(920, 720, CATANIA_MAP_BOUNDS),
  );
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<MapPlaceCategory>('Tutti');
  const [selected, setSelected] = useState<SelectedPoint | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // Gamepad navigation state: map crosshair cursor vs place list sidebar
  const [gpConnected, setGpConnected] = useState(cataniaMapGamepadBridge.connected);
  const [gpFamily, setGpFamily] = useState<ControllerFamily>(cataniaMapGamepadBridge.family);
  const [gpFocusMode, setGpFocusMode] = useState<'map' | 'list'>('map');
  const [gpListIdx, setGpListIdx] = useState(0);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    movedPx: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    movedPx: 0,
  });

  const activeTouchesRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchDistRef = useRef<number | null>(null);
  const pinchedRef = useRef(false);

  const gpSeqRef = useRef({
    confirm: cataniaMapGamepadBridge.confirmSeq,
    lb: cataniaMapGamepadBridge.lbSeq,
    rb: cataniaMapGamepadBridge.rbSeq,
    navX: cataniaMapGamepadBridge.navXSeq,
    navY: cataniaMapGamepadBridge.navYSeq,
    switchFocus: cataniaMapGamepadBridge.switchFocusSeq,
    centerPlayer: cataniaMapGamepadBridge.centerPlayerSeq,
    fitCity: cataniaMapGamepadBridge.fitCitySeq,
  });
  const wasOpenRef = useRef(false);

  const filteredPlaces = useMemo(
    () => filterMapPlaces(snap.places, query, category, snap.player.x, snap.player.z),
    [snap.places, query, category, snap.player.x, snap.player.z],
  );

  // Latest state refs so the gamepad polling interval never drops button edges
  const latestRef = useRef({
    viewport,
    canvasSize,
    filteredPlaces,
    selected,
    category,
    gpFocusMode,
    gpListIdx,
    callbacks: snap.callbacks,
  });
  latestRef.current = {
    viewport,
    canvasSize,
    filteredPlaces,
    selected,
    category,
    gpFocusMode,
    gpListIdx,
    callbacks: snap.callbacks,
  };

  // Reset view centered nicely on player (at readable urban zoom) whenever modal opens
  useEffect(() => {
    if (snap.open && !wasOpenRef.current) {
      wasOpenRef.current = true;
      gpSeqRef.current = {
        confirm: cataniaMapGamepadBridge.confirmSeq,
        lb: cataniaMapGamepadBridge.lbSeq,
        rb: cataniaMapGamepadBridge.rbSeq,
        navX: cataniaMapGamepadBridge.navXSeq,
        navY: cataniaMapGamepadBridge.navYSeq,
        switchFocus: cataniaMapGamepadBridge.switchFocusSeq,
        centerPlayer: cataniaMapGamepadBridge.centerPlayerSeq,
        fitCity: cataniaMapGamepadBridge.fitCitySeq,
      };
      setGpConnected(cataniaMapGamepadBridge.connected);
      setGpFamily(cataniaMapGamepadBridge.family);
      setGpFocusMode('map');
      setGpListIdx(0);
      setQuery('');
      setCategory('Tutti');
      setSelected(null);
      setHoveredId(null);
      setViewport({
        centerX: snap.player.x,
        centerZ: snap.player.z,
        pxPerMeter: 0.42,
      });
    } else if (!snap.open && wasOpenRef.current) {
      wasOpenRef.current = false;
    }
  }, [snap.open, snap.player.x, snap.player.z]);

  // Measure canvas pane dynamically via ResizeObserver
  useEffect(() => {
    if (!snap.open) return;
    const el = canvasWrapRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width));
      const h = Math.max(240, Math.round(rect.height));
      setCanvasSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [snap.open]);

  const handleClose = useCallback(() => {
    snap.callbacks?.onClose();
  }, [snap.callbacks]);

  const handleTeleport = useCallback(
    (x: number, z: number, label?: string) => {
      snap.callbacks?.onTeleport(x, z, label);
    },
    [snap.callbacks],
  );

  const handleSelectPlace = useCallback((place: MapPlace) => {
    setSelected({
      id: place.id,
      name: place.name,
      subtitle: place.subtitle ?? place.category,
      category: place.category,
      x: place.x,
      z: place.z,
    });
    setViewport((prev) => ({
      centerX: place.x,
      centerZ: place.z,
      pxPerMeter: Math.max(prev.pxPerMeter, 0.56),
    }));
  }, []);

  const handleCenterOnPlayer = useCallback(() => {
    setViewport((prev) => ({
      centerX: snap.player.x,
      centerZ: snap.player.z,
      pxPerMeter: Math.max(prev.pxPerMeter, 0.55),
    }));
  }, [snap.player.x, snap.player.z]);

  const handleFitCity = useCallback(() => {
    setViewport(fitBoundsViewport(canvasSize.w, canvasSize.h, CATANIA_MAP_BOUNDS, 32));
  }, [canvasSize.w, canvasSize.h]);

  const handleZoomBy = useCallback(
    (factor: number) => {
      setViewport((prev) =>
        zoomViewportAt(
          prev,
          factor,
          canvasSize.w * 0.5,
          canvasSize.h * 0.5,
          canvasSize.w,
          canvasSize.h,
          CATANIA_MAP_BOUNDS,
        ),
      );
    },
    [canvasSize.w, canvasSize.h],
  );

  // Keyboard shortcuts while map is open (Esc closes; M closes when not typing in search; +/- zoom)
  useEffect(() => {
    if (!snap.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;

      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
        return;
      }
      if (!inInput && e.code === 'KeyM') {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
        return;
      }
      if (!inInput && (e.key === '+' || e.key === '=')) {
        e.preventDefault();
        handleZoomBy(1.28);
      } else if (!inInput && (e.key === '-' || e.key === '_')) {
        e.preventDefault();
        handleZoomBy(1 / 1.28);
      } else if (!inInput && e.code === 'Enter' && selected) {
        e.preventDefault();
        handleTeleport(selected.x, selected.z, selected.name);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [snap.open, handleClose, handleZoomBy, handleTeleport, selected]);

  // Smooth gamepad navigation: Left Stick pan, RT/LT zoom, LB/RB categories, X list/map toggle, Y center, R3 fit, A teleport
  useEffect(() => {
    if (!snap.open) return;
    let lastT = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.016, (now - lastT) / 1000));
      lastT = now;

      const bridge = cataniaMapGamepadBridge;
      const cur = latestRef.current;
      const seq = gpSeqRef.current;

      setGpConnected((prev) => (prev === bridge.connected ? prev : bridge.connected));
      setGpFamily((prev) => (prev === bridge.family ? prev : bridge.family));

      // LB / RB cycles category tabs in both map and list modes
      if (bridge.lbSeq !== seq.lb || bridge.rbSeq !== seq.rb) {
        const delta: -1 | 1 = bridge.rbSeq !== seq.rb ? 1 : -1;
        seq.lb = bridge.lbSeq;
        seq.rb = bridge.rbSeq;
        const curCatIdx = MAP_CATEGORIES.indexOf(cur.category);
        const nextCatIdx = cycleIndex(curCatIdx < 0 ? 0 : curCatIdx, delta, MAP_CATEGORIES.length);
        setCategory(MAP_CATEGORIES[nextCatIdx]);
        setGpListIdx(0);
      }

      // X / Square toggles focus between map cursor and place list sidebar
      if (bridge.switchFocusSeq !== seq.switchFocus) {
        seq.switchFocus = bridge.switchFocusSeq;
        if (cur.gpFocusMode === 'map') {
          setGpFocusMode('list');
          if (cur.filteredPlaces.length > 0) {
            const matchIdx = cur.selected?.id
              ? cur.filteredPlaces.findIndex((p) => p.id === cur.selected?.id)
              : 0;
            const nextIdx = matchIdx >= 0 ? matchIdx : 0;
            setGpListIdx(nextIdx);
            handleSelectPlace(cur.filteredPlaces[nextIdx]);
          }
        } else {
          setGpFocusMode('map');
        }
      }

      // Y / Triangle centers on player; R3 fits entire city
      if (bridge.centerPlayerSeq !== seq.centerPlayer) {
        seq.centerPlayer = bridge.centerPlayerSeq;
        handleCenterOnPlayer();
      }
      if (bridge.fitCitySeq !== seq.fitCity) {
        seq.fitCity = bridge.fitCitySeq;
        handleFitCity();
      }

      // List mode: D-Pad / Stick Up-Down browses places, Left returns to map, A teleports
      if (cur.gpFocusMode === 'list') {
        if (bridge.navYSeq !== seq.navY) {
          seq.navY = bridge.navYSeq;
          if (cur.filteredPlaces.length > 0 && bridge.navYDir !== 0) {
            const nextIdx = stepFocusIndex(cur.gpListIdx, bridge.navYDir, cur.filteredPlaces.length, true);
            setGpListIdx(nextIdx);
            handleSelectPlace(cur.filteredPlaces[nextIdx]);
          }
        }
        if (bridge.navXSeq !== seq.navX) {
          seq.navX = bridge.navXSeq;
          if (bridge.navXDir === -1) {
            setGpFocusMode('map');
          }
        }
        if (bridge.confirmSeq !== seq.confirm) {
          seq.confirm = bridge.confirmSeq;
          const place = cur.filteredPlaces[cur.gpListIdx];
          if (place) {
            handleTeleport(place.x, place.z, place.name);
          } else if (cur.selected) {
            handleTeleport(cur.selected.x, cur.selected.z, cur.selected.name);
          }
        }
        return;
      }

      // Sync unused list nav seqs while in map mode so switching later doesn't replay old pulses
      seq.navX = bridge.navXSeq;
      seq.navY = bridge.navYSeq;

      // Map mode: Left Stick pans crosshair, RT/LT zooms, A teleports to snapped place or crosshair
      const gx = bridge.panX;
      const gy = bridge.panY;
      const gz = bridge.zoomDelta;
      if (Math.abs(gx) > 0.05 || Math.abs(gy) > 0.05 || Math.abs(gz) > 0.05) {
        setViewport((prev) => {
          let next = prev;
          if (Math.abs(gx) > 0.05 || Math.abs(gy) > 0.05) {
            next = panViewportByPixels(next, -gx * dt * 480, -gy * dt * 480, CATANIA_MAP_BOUNDS);
          }
          if (Math.abs(gz) > 0.05) {
            next = zoomViewportAt(
              next,
              Math.pow(2.1, gz * dt),
              cur.canvasSize.w * 0.5,
              cur.canvasSize.h * 0.5,
              cur.canvasSize.w,
              cur.canvasSize.h,
              CATANIA_MAP_BOUNDS,
            );
          }
          return next;
        });
      }

      if (bridge.confirmSeq !== seq.confirm) {
        seq.confirm = bridge.confirmSeq;
        const snapped = findNearestPlaceOnScreen(
          cur.filteredPlaces,
          cur.canvasSize.w * 0.5,
          cur.canvasSize.h * 0.5,
          cur.viewport,
          cur.canvasSize.w,
          cur.canvasSize.h,
          28,
        );
        if (snapped) {
          handleTeleport(snapped.x, snapped.z, snapped.name);
        } else if (cur.selected && !bridge.connected) {
          handleTeleport(cur.selected.x, cur.selected.z, cur.selected.name);
        } else {
          const targetName =
            cur.callbacks?.getLocationName(cur.viewport.centerX, cur.viewport.centerZ) ?? 'Catania';
          handleTeleport(cur.viewport.centerX, cur.viewport.centerZ, targetName);
        }
      }
    }, 32);
    return () => window.clearInterval(id);
  }, [snap.open, handleTeleport, handleSelectPlace, handleCenterOnPlayer, handleFitCity]);

  // Keep focused place row scrolled into view when navigating list via gamepad
  useEffect(() => {
    if (!snap.open || gpFocusMode !== 'list') return;
    const container = listRef.current;
    if (!container) return;
    const rows = container.querySelectorAll<HTMLButtonElement>('.catania-map-row');
    const activeRow = rows[gpListIdx];
    activeRow?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  }, [snap.open, gpFocusMode, gpListIdx, filteredPlaces.length]);

  // Draw crisp HiDPI Catania vector map whenever viewport, selection, hover, or live entities change
  useEffect(() => {
    if (!snap.open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = canvasSize.w;
    const H = canvasSize.h;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Urban ground slate background
    ctx.fillStyle = '#131923';
    ctx.fillRect(0, 0, W, H);

    // Subtle tactical cartographic coordinate grid in screen space
    const gridSpacingWorld = viewport.pxPerMeter > 0.8 ? 100 : viewport.pxPerMeter > 0.35 ? 250 : 500;
    const topLeftWorld = screenToWorld(0, 0, viewport, W, H);
    const botRightWorld = screenToWorld(W, H, viewport, W, H);
    ctx.strokeStyle = 'rgba(180, 205, 232, 0.055)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const startGx = Math.floor(topLeftWorld.x / gridSpacingWorld) * gridSpacingWorld;
    for (let gx = startGx; gx <= botRightWorld.x; gx += gridSpacingWorld) {
      const sx = worldToScreen(gx, 0, viewport, W, H).x;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, H);
    }
    const startGz = Math.floor(topLeftWorld.z / gridSpacingWorld) * gridSpacingWorld;
    for (let gz = startGz; gz <= botRightWorld.z; gz += gridSpacingWorld) {
      const sy = worldToScreen(0, gz, viewport, W, H).y;
      ctx.moveTo(0, sy);
      ctx.lineTo(W, sy);
    }
    ctx.stroke();

    // Enter world coordinate space (North up: -Z = up, +X = right)
    ctx.save();
    ctx.translate(W * 0.5, H * 0.5);
    ctx.scale(viewport.pxPerMeter, viewport.pxPerMeter);
    ctx.translate(-viewport.centerX, -viewport.centerZ);

    // 2. Ionian Sea & Porto di Catania water polygon (real continuous Catania coastline — zero roads in sea)
    ctx.fillStyle = '#14334b';
    ctx.beginPath();
    ctx.moveTo(FULLMAP_SEA_POLY[0][0], FULLMAP_SEA_POLY[0][1]);
    for (let i = 1; i < FULLMAP_SEA_POLY.length; i++) {
      ctx.lineTo(FULLMAP_SEA_POLY[i][0], FULLMAP_SEA_POLY[i][1]);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle Ionian coastline highlight
    ctx.strokeStyle = 'rgba(116, 198, 240, 0.42)';
    ctx.lineWidth = Math.max(1.5, 2.2 / viewport.pxPerMeter);
    ctx.beginPath();
    ctx.moveTo(CATANIA_COASTLINE_POINTS[0][0], CATANIA_COASTLINE_POINTS[0][1]);
    for (let i = 1; i < CATANIA_COASTLINE_POINTS.length; i++) {
      ctx.lineTo(CATANIA_COASTLINE_POINTS[i][0], CATANIA_COASTLINE_POINTS[i][1]);
    }
    ctx.stroke();

    // 2B. Expanded Real-Perimeter Giardino / Villa Bellini (~218 m x 390 m) in lush green
    ctx.fillStyle = '#255b3c';
    ctx.beginPath();
    ctx.moveTo(VILLA_BELLINI_POLYGON[0][0], VILLA_BELLINI_POLYGON[0][1]);
    for (let i = 1; i < VILLA_BELLINI_POLYGON.length; i++) {
      ctx.lineTo(VILLA_BELLINI_POLYGON[i][0], VILLA_BELLINI_POLYGON[i][1]);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(128, 206, 152, 0.5)';
    ctx.lineWidth = Math.max(1.2, 1.8 / viewport.pxPerMeter);
    ctx.stroke();

    // 2C. Real-Aligned Giardino Pacini & Piazza Alcalà / Piazza Paolo Borsellino
    const plCorners = FULLMAP_PACINI_GEO.plazaCorners;
    ctx.fillStyle = '#4e4b44';
    ctx.beginPath();
    ctx.moveTo(plCorners[0][0], plCorners[0][1]);
    for (let i = 1; i < plCorners.length; i++) ctx.lineTo(plCorners[i][0], plCorners[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 208, 178, 0.45)';
    ctx.lineWidth = Math.max(1.0, 1.4 / viewport.pxPerMeter);
    ctx.stroke();

    // Circular Fontana di Piazza Alcalà
    ctx.fillStyle = '#38a2c8';
    ctx.beginPath();
    ctx.arc(FULLMAP_PACINI_GEO.fountainCenter[0], FULLMAP_PACINI_GEO.fountainCenter[1], 5.6, 0, Math.PI * 2);
    ctx.fill();

    // Lush green Giardino Pacini directly bordering Piazza Alcalà to the north
    const pkCorners = FULLMAP_PACINI_GEO.parkCorners;
    ctx.fillStyle = '#255b3c';
    ctx.beginPath();
    ctx.moveTo(pkCorners[0][0], pkCorners[0][1]);
    for (let i = 1; i < pkCorners.length; i++) ctx.lineTo(pkCorners[i][0], pkCorners[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(128, 206, 152, 0.56)';
    ctx.lineWidth = Math.max(1.1, 1.6 / viewport.pxPerMeter);
    ctx.stroke();

    // Open-air Fiume Amenano canal polyline
    const canalPts = FULLMAP_PACINI_GEO.canalPoints;
    ctx.strokeStyle = '#4cb6db';
    ctx.lineWidth = Math.max(2.6, 1.8 / viewport.pxPerMeter);
    ctx.beginPath();
    ctx.moveTo(canalPts[0][0], canalPts[0][1]);
    for (let i = 1; i < canalPts.length; i++) {
      ctx.lineTo(canalPts[i][0], canalPts[i][1]);
    }
    ctx.stroke();

    const cityData = snap.cityData;
    const minVisX = topLeftWorld.x - 160;
    const maxVisX = botRightWorld.x + 160;
    const minVisZ = topLeftWorld.z - 160;
    const maxVisZ = botRightWorld.z + 160;

    const drawPoly = (poly: readonly (readonly [number, number])[]) => {
      if (poly.length < 3) return;
      ctx.beginPath();
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i][0], poly[i][1]);
      }
      ctx.closePath();
    };

    // 2D. Real-aligned open plaza paving pads (drawn beneath OSM streets so real Via Etnea & Corso Italia stay continuous)
    for (let i = 0; i < FULLMAP_GROUND_SHAPES.length; i++) {
      const item = FULLMAP_GROUND_SHAPES[i];
      const { x, z } = item.spec;
      if (
        x + item.radius < minVisX ||
        x - item.radius > maxVisX ||
        z + item.radius < minVisZ ||
        z - item.radius > maxVisZ
      ) {
        continue;
      }
      drawPoly(item.poly);
      ctx.fillStyle = '#4e4b43';
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 204, 174, 0.36)';
      ctx.lineWidth = Math.max(0.9, 1.2 / viewport.pxPerMeter);
      ctx.stroke();
    }

    // 2D-bis. Piazza Europa sub-landmarks: Borghetto Europa (-1) sunken courtyard, Torre Saracena mound & Fontana della Vela
    if (
      FONTANA_VELA_CENTER.x + 110 >= minVisX &&
      FONTANA_VELA_CENTER.x - 110 <= maxVisX &&
      FONTANA_VELA_CENTER.z + 110 >= minVisZ &&
      FONTANA_VELA_CENTER.z - 110 <= maxVisZ
    ) {
      drawPoly(BORGHETTO_PIT_CUTOUT_WORLD);
      ctx.fillStyle = '#252b34';
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 204, 174, 0.55)';
      ctx.lineWidth = Math.max(0.9, 1.2 / viewport.pxPerMeter);
      ctx.stroke();

      ctx.save();
      ctx.translate(TORRE_SARACENA_CENTER.x, TORRE_SARACENA_CENTER.z);
      ctx.rotate(-TORRE_SARACENA_CENTER.yaw);
      ctx.fillStyle = '#255b3c';
      ctx.beginPath();
      ctx.ellipse(0, 0, TORRE_SARACENA_CENTER.rx * 0.9, TORRE_SARACENA_CENTER.rz * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6f6556';
      ctx.fillRect(-3.5, -3.5, 7, 7);
      ctx.restore();

      ctx.fillStyle = '#38a2c8';
      ctx.beginPath();
      ctx.arc(FONTANA_VELA_CENTER.x, FONTANA_VELA_CENTER.z, FONTANA_VELA_CENTER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(220, 240, 250, 0.72)';
      ctx.lineWidth = Math.max(0.9, 1.2 / viewport.pxPerMeter);
      ctx.stroke();
    }

    // 2D-quater. Viale Africa 1:1 Corridor: Coastal Railway Fan, Green Median, Proserpina, Galatea, Le Ciminiere Halls, Teatro Dome & 7 Chimneys
    if (maxVisX >= 1000 && minVisX <= 1780 && minVisZ <= -400 && maxVisZ >= -1600) {
      // Coastal railway ballast & twin track rails from Stazione Centrale past Le Ciminiere to Deposito FS
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(92, 98, 108, 0.58)';
      ctx.lineWidth = Math.max(4.0, 22.0);
      ctx.beginPath();
      ctx.moveTo(COASTAL_RAIL_MASTER_SPINE[0][0], COASTAL_RAIL_MASTER_SPINE[0][1]);
      for (let i = 1; i < COASTAL_RAIL_MASTER_SPINE.length; i++) {
        ctx.lineTo(COASTAL_RAIL_MASTER_SPINE[i][0], COASTAL_RAIL_MASTER_SPINE[i][1]);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(182, 194, 208, 0.65)';
      ctx.lineWidth = Math.max(1.0, 2.0 / viewport.pxPerMeter);
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Viale Africa segmented central green hedge median (SS114)
      ctx.strokeStyle = '#2d6e43';
      ctx.lineWidth = Math.max(2.0, 2.6);
      for (const seg of VIALE_AFRICA_MEDIAN_SEGMENTS) {
        ctx.beginPath();
        ctx.moveTo(seg[0][0], seg[0][1]);
        for (let i = 1; i < seg.length; i++) ctx.lineTo(seg[i][0], seg[i][1]);
        ctx.stroke();
      }
      ctx.restore();

      // Piazza Galatea green roundabout island
      ctx.fillStyle = '#255b3c';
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

      // Giardino della Fontana di Proserpina (triangular park + stone viewing terrace + fountain + Chorisia)
      drawPoly(FULLMAP_MARTIRI_GEO.giardinoProserpinaSouth);
      ctx.fillStyle = '#255b3c';
      ctx.fill();
      ctx.strokeStyle = 'rgba(128, 206, 152, 0.45)';
      ctx.lineWidth = Math.max(0.7, 1.0 / viewport.pxPerMeter);
      ctx.stroke();

      drawPoly(FULLMAP_MARTIRI_GEO.giardinoProserpinaFountain);
      ctx.fillStyle = '#5c5850';
      ctx.fill();
      ctx.strokeStyle = 'rgba(210, 200, 182, 0.48)';
      ctx.lineWidth = Math.max(0.6, 0.9 / viewport.pxPerMeter);
      ctx.stroke();

      ctx.fillStyle = '#287a96';
      ctx.beginPath();
      ctx.arc(PROSERPINA_FOUNTAIN_CENTER.x, PROSERPINA_FOUNTAIN_CENTER.z, PROSERPINA_FOUNTAIN_CENTER.outerRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 244, 252, 0.85)';
      ctx.lineWidth = Math.max(1.0, 1.4 / viewport.pxPerMeter);
      ctx.stroke();

      ctx.fillStyle = '#e284ac';
      ctx.beginPath();
      ctx.arc(PROSERPINA_CHORISIA_POS[0], PROSERPINA_CHORISIA_POS[1], 3.4, 0, Math.PI * 2);
      ctx.fill();

      // Stazione Centrale NE Car Parking Lot
      drawPoly(STAZIONE_NE_PARKING_POLYGON);
      ctx.fillStyle = 'rgba(58, 66, 78, 0.82)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(196, 210, 226, 0.42)';
      ctx.lineWidth = Math.max(0.7, 1.0 / viewport.pxPerMeter);
      ctx.stroke();

      // Station-Front AMTS Bus Terminal Boarding Islands
      ctx.save();
      ctx.strokeStyle = '#9aa4b0';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (const isl of STAZIONE_AMTS_BOARDING_ISLANDS) {
        ctx.beginPath();
        ctx.moveTo(isl.start[0], isl.start[1]);
        ctx.lineTo(isl.end[0], isl.end[1]);
        ctx.stroke();
      }
      ctx.restore();

      // Compact triangular traffic island at Via VI Aprile / Stazione junction
      drawPoly(STAZIONE_TRIANGULAR_ISLAND_POLYGON);
      ctx.fillStyle = '#3a6b44';
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 224, 232, 0.6)';
      ctx.lineWidth = Math.max(0.6, 0.9 / viewport.pxPerMeter);
      ctx.stroke();

      // Piazza Papa Giovanni XXIII North & South crescent gardens (leaving open E-W transit corridor)
      const rcX = PIAZZA_GIOVANNI_XXIII_CENTER.x;
      const rcZ = PIAZZA_GIOVANNI_XXIII_CENTER.z;
      const drawRoundaboutCrescent = (isNorth: boolean) => {
        const r = 28.5;
        const zCut = isNorth ? -583.0 : -563.0;
        const dzCut = zCut - rcZ;
        const halfX = Math.sqrt(Math.max(12, r * r - dzCut * dzCut));
        const a0 = Math.atan2(dzCut, -halfX);
        const a1 = Math.atan2(dzCut, halfX);
        ctx.beginPath();
        ctx.arc(rcX, rcZ, r, a0, a1, !isNorth);
        ctx.closePath();
        ctx.fillStyle = '#255b3c';
        ctx.fill();
        ctx.strokeStyle = 'rgba(134, 210, 158, 0.42)';
        ctx.lineWidth = Math.max(0.7, 1.0 / viewport.pxPerMeter);
        ctx.stroke();
      };
      drawRoundaboutCrescent(true);
      drawRoundaboutCrescent(false);

      // Chiosco International landmark dot
      ctx.fillStyle = '#d49a52';
      ctx.beginPath();
      ctx.arc(CHIOSCO_STAZIONE_CENTER.x, CHIOSCO_STAZIONE_CENTER.z, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8e6cc';
      ctx.lineWidth = Math.max(0.6, 0.9 / viewport.pxPerMeter);
      ctx.stroke();

      // Le Ciminiere 1:1 historic refinery halls, Teatro dark curved dome, Zō Jacaranda & 7 red-brick chimneys
      for (const hall of CIMINIERE_HALLS) {
        drawPoly(hall.polygon);
        ctx.fillStyle =
          hall.wallMaterial === 'modern_cream'
            ? '#7d786e'
            : hall.wallMaterial === 'sbarco_dark'
              ? '#5b4b43'
              : '#7c4c3c';
        ctx.fill();
        ctx.strokeStyle = 'rgba(226, 200, 174, 0.45)';
        ctx.lineWidth = Math.max(0.7, 1.0 / viewport.pxPerMeter);
        ctx.stroke();
      }
      // Iconic curved dark Teatro / Auditorium dome
      ctx.fillStyle = '#1f2633';
      ctx.beginPath();
      ctx.ellipse(TEATRO_CIMINIERE_DOME.cx, TEATRO_CIMINIERE_DOME.cz, TEATRO_CIMINIERE_DOME.rx, TEATRO_CIMINIERE_DOME.rz, -TEATRO_CIMINIERE_DOME.yaw, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(184, 198, 220, 0.65)';
      ctx.lineWidth = Math.max(1.0, 1.4 / viewport.pxPerMeter);
      ctx.stroke();

      // Blooming purple Jacaranda at Zō Centro Culture Contemporanee
      ctx.fillStyle = '#976ee0';
      ctx.beginPath();
      ctx.arc(ZO_CULTURE_CENTER.jacarandaPos[0], ZO_CULTURE_CENTER.jacarandaPos[1], 4.2, 0, Math.PI * 2);
      ctx.fill();

      // 7 Historic Red-Brick Smokestacks (Ciminiere)
      for (const ch of CIMINIERE_CHIMNEYS) {
        ctx.fillStyle = '#c8583c';
        ctx.beginPath();
        ctx.arc(ch.x, ch.z, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f2d9c2';
        ctx.lineWidth = Math.max(0.7, 0.9 / viewport.pxPerMeter);
        ctx.stroke();
      }
    }

    // 2D-ter. Lungomare 1:1 waterfront sub-landmarks: Li Cuti cove & jetty, Monumento ai Caduti, Cocoa Pool, Piazza Nettuno, Solariums & Ognina
    if (maxVisX >= 1840 && minVisZ <= -1860 && maxVisZ >= -3440) {
      // Spiaggia nera & Molo L-shape di San Giovanni Li Cuti
      drawPoly(LI_CUTI_BEACH_POLYGON);
      ctx.fillStyle = '#23272e';
      ctx.fill();
      ctx.strokeStyle = 'rgba(138, 152, 168, 0.52)';
      ctx.lineWidth = Math.max(0.8, 1.0 / viewport.pxPerMeter);
      ctx.stroke();

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#5a606c';
      ctx.lineWidth = Math.max(2.0, 4.6);
      ctx.beginPath();
      ctx.moveTo(LI_CUTI_MOLO_POINTS[0][0], LI_CUTI_MOLO_POINTS[0][1]);
      for (let i = 1; i < LI_CUTI_MOLO_POINTS.length; i++) {
        ctx.lineTo(LI_CUTI_MOLO_POINTS[i][0], LI_CUTI_MOLO_POINTS[i][1]);
      }
      ctx.stroke();
      ctx.restore();

      // Monumento ai Caduti: 3-ring sunken exedra, concrete Vele & wavy arcade ribbon
      ctx.fillStyle = '#333b44';
      ctx.beginPath();
      ctx.arc(MONUMENTO_EXEDRA.x, MONUMENTO_EXEDRA.z, MONUMENTO_EXEDRA.rOuter, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d6cfc2';
      ctx.lineWidth = Math.max(0.9, 1.4 / viewport.pxPerMeter);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(MONUMENTO_EXEDRA.x, MONUMENTO_EXEDRA.z, MONUMENTO_EXEDRA.rMid, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(214, 207, 194, 0.72)';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(MONUMENTO_EXEDRA.x, MONUMENTO_EXEDRA.z, MONUMENTO_EXEDRA.rInner, 0, Math.PI * 2);
      ctx.stroke();

      drawPoly(MONUMENTO_VELE_FOOTPRINT);
      ctx.fillStyle = '#dad4c8';
      ctx.fill();
      ctx.strokeStyle = '#f2ede4';
      ctx.stroke();

      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#dad4c8';
      ctx.lineWidth = Math.max(1.8, 3.0);
      ctx.beginPath();
      ctx.moveTo(MONUMENTO_RIBBON_SPINE[0][0], MONUMENTO_RIBBON_SPINE[0][1]);
      for (let i = 1; i < MONUMENTO_RIBBON_SPINE.length; i++) {
        ctx.lineTo(MONUMENTO_RIBBON_SPINE[i][0], MONUMENTO_RIBBON_SPINE[i][1]);
      }
      ctx.stroke();
      ctx.restore();

      // Lido Cocoa Beach pool
      ctx.save();
      ctx.translate(LIDO_COCOA_POOL.x, LIDO_COCOA_POOL.z);
      ctx.rotate(-LIDO_COCOA_POOL.yaw);
      ctx.fillStyle = '#38a2c8';
      ctx.fillRect(-LIDO_COCOA_POOL.w * 0.5, -LIDO_COCOA_POOL.d * 0.5, LIDO_COCOA_POOL.w, LIDO_COCOA_POOL.d);
      ctx.restore();

      // Piazza Nettuno: 7 green parterres, Fontana del Nettuno & semicircular sea belvedere
      for (let pi = 0; pi < PIAZZA_NETTUNO_PARTERRES.length; pi++) {
        drawPoly(PIAZZA_NETTUNO_PARTERRES[pi]);
        ctx.fillStyle = '#255b3c';
        ctx.fill();
        ctx.strokeStyle = 'rgba(128, 206, 152, 0.45)';
        ctx.lineWidth = Math.max(0.8, 1.1 / viewport.pxPerMeter);
        ctx.stroke();
      }
      ctx.fillStyle = '#4e4b43';
      ctx.beginPath();
      ctx.arc(PIAZZA_NETTUNO_CENTER.belvedereX, PIAZZA_NETTUNO_CENTER.belvedereZ, PIAZZA_NETTUNO_CENTER.belvedereRadius, -Math.PI * 0.55, Math.PI * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#38a2c8';
      ctx.beginPath();
      ctx.arc(PIAZZA_NETTUNO_CENTER.fountainX, PIAZZA_NETTUNO_CENTER.fountainZ, 6.0, 0, Math.PI * 2);
      ctx.fill();

      // Solariums (Lauria & Nautico)
      for (const sol of LUNGOMARE_SOLARIUMS) {
        ctx.save();
        ctx.translate(sol.wx, sol.wz);
        ctx.rotate(-sol.yaw);
        ctx.fillStyle = '#8b6340';
        ctx.fillRect(-sol.depthSea * 0.5, -sol.lengthAlong * 0.5, sol.depthSea, sol.lengthAlong);
        ctx.restore();
      }

      // Porticciolo di Ognina: curved basalt breakwater arm, Santuario & Torre di Lognina
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#5a606c';
      ctx.lineWidth = Math.max(2.4, 7.0);
      ctx.beginPath();
      ctx.moveTo(OGNINA_SPECS.northPierTips[0][0], OGNINA_SPECS.northPierTips[0][1]);
      for (let i = 1; i < OGNINA_SPECS.northPierTips.length; i++) {
        ctx.lineTo(OGNINA_SPECS.northPierTips[i][0], OGNINA_SPECS.northPierTips[i][1]);
      }
      for (let i = 0; i < OGNINA_SPECS.breakwaterArm.length; i++) {
        ctx.lineTo(OGNINA_SPECS.breakwaterArm[i][0], OGNINA_SPECS.breakwaterArm[i][1]);
      }
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(OGNINA_SPECS.santuario.x, OGNINA_SPECS.santuario.z);
      ctx.rotate(-OGNINA_SPECS.santuario.yaw);
      ctx.fillStyle = '#5a4e3f';
      ctx.fillRect(-10, -14, 20, 28);
      ctx.restore();

      ctx.fillStyle = '#6f6556';
      ctx.beginPath();
      ctx.arc(OGNINA_SPECS.torreLognina.x, OGNINA_SPECS.torreLognina.z, OGNINA_SPECS.torreLognina.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2E. Piazza Roma 4 garden parterres & central octagonal fountain
    for (let pi = 0; pi < PIAZZA_ROMA_PARTERRES.length; pi++) {
      drawPoly(PIAZZA_ROMA_PARTERRES[pi]);
      ctx.fillStyle = '#255b3c';
      ctx.fill();
      ctx.strokeStyle = 'rgba(128, 206, 152, 0.45)';
      ctx.lineWidth = Math.max(0.8, 1.1 / viewport.pxPerMeter);
      ctx.stroke();
    }
    ctx.fillStyle = '#38a2c8';
    ctx.beginPath();
    ctx.arc(PIAZZA_ROMA_CENTER.x, PIAZZA_ROMA_CENTER.z, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 240, 250, 0.72)';
    ctx.lineWidth = Math.max(0.9, 1.2 / viewport.pxPerMeter);
    ctx.stroke();

    // 2F. Piazza Trento twin tree islands, Piazza Verga 4 garden bosques & Fontana dei Malavoglia
    for (const islandPoly of [PIAZZA_TRENTO_NORTH_ISLAND_POLYGON, PIAZZA_TRENTO_SOUTH_ISLAND_POLYGON]) {
      drawPoly(islandPoly);
      ctx.fillStyle = '#255b3c';
      ctx.fill();
      ctx.strokeStyle = 'rgba(128, 206, 152, 0.45)';
      ctx.lineWidth = Math.max(0.8, 1.1 / viewport.pxPerMeter);
      ctx.stroke();
    }
    for (let bi = 0; bi < PIAZZA_VERGA_GARDEN_BEDS.length; bi++) {
      drawPoly(PIAZZA_VERGA_GARDEN_BEDS[bi]);
      ctx.fillStyle = '#255b3c';
      ctx.fill();
      ctx.strokeStyle = 'rgba(128, 206, 152, 0.45)';
      ctx.lineWidth = Math.max(0.8, 1.1 / viewport.pxPerMeter);
      ctx.stroke();
    }
    ctx.fillStyle = '#38a2c8';
    ctx.beginPath();
    ctx.arc(FONTANA_MALAVOGLIA_CENTER.x, FONTANA_MALAVOGLIA_CENTER.z, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 240, 250, 0.72)';
    ctx.lineWidth = Math.max(0.9, 1.2 / viewport.pxPerMeter);
    ctx.stroke();

    // 2G. Piazza Cavour (Il Borgo): travertine garden, 8 OSM beds, Fontana di Cerere, south fountain & ordered parking apron
    drawPoly(PIAZZA_CAVOUR_SOUTH_PARKING_POLYGON);
    ctx.fillStyle = '#2d323a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(170, 180, 196, 0.35)';
    ctx.lineWidth = Math.max(0.7, 0.9 / viewport.pxPerMeter);
    ctx.stroke();

    drawPoly(PIAZZA_CAVOUR_GARDEN_POLYGON);
    ctx.fillStyle = '#474640';
    ctx.fill();
    ctx.strokeStyle = 'rgba(218, 206, 180, 0.45)';
    ctx.lineWidth = Math.max(0.8, 1.1 / viewport.pxPerMeter);
    ctx.stroke();

    for (let bi = 0; bi < PIAZZA_CAVOUR_GARDEN_BEDS.length; bi++) {
      drawPoly(PIAZZA_CAVOUR_GARDEN_BEDS[bi]);
      ctx.fillStyle = '#255b3c';
      ctx.fill();
      ctx.strokeStyle = 'rgba(128, 206, 152, 0.48)';
      ctx.lineWidth = Math.max(0.7, 1.0 / viewport.pxPerMeter);
      ctx.stroke();
    }
    ctx.fillStyle = '#38a2c8';
    ctx.beginPath();
    ctx.arc(FONTANA_CERERE_CENTER.x, FONTANA_CERERE_CENTER.z, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 240, 250, 0.78)';
    ctx.lineWidth = Math.max(0.9, 1.2 / viewport.pxPerMeter);
    ctx.stroke();

    ctx.fillStyle = '#38a2c8';
    ctx.beginPath();
    ctx.arc(PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.x, PIAZZA_CAVOUR_SOUTH_FOUNTAIN_CENTER.z, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // 3. Single authoritative full-city 1:1 OSM road network in visible AABB
    if (cityData?.forEachOsmRoadInAABB) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const showMinor = viewport.pxPerMeter >= 0.24;
      cityData.forEachOsmRoadInAABB(minVisX, maxVisX, minVisZ, maxVisZ, (rd) => {
        const pts = rd.pts;
        if (pts.length < 2) return;
        const major =
          rd.c === 'primary' || rd.c === 'secondary' || rd.c === 'trunk' || rd.c === 'motorway';
        if (!major && !showMinor) return;
        ctx.strokeStyle = major ? '#c4a45c' : 'rgba(120, 136, 158, 0.56)';
        ctx.lineWidth = Math.max(major ? 2.2 / viewport.pxPerMeter : 1.0 / viewport.pxPerMeter, rd.w * 0.74);
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let p = 1; p < pts.length; p++) {
          ctx.lineTo(pts[p][0], pts[p][1]);
        }
        ctx.stroke();
      });
      ctx.restore();
    }

    // 4. Real-aligned standalone monuments, churches (including cruciform Cathedral), palazzi & parks from single registry
    for (let i = 0; i < FULLMAP_SOLID_SHAPES.length; i++) {
      const item = FULLMAP_SOLID_SHAPES[i];
      const { x, z } = item.spec;
      if (
        x + item.radius < minVisX ||
        x - item.radius > maxVisX ||
        z + item.radius < minVisZ ||
        z - item.radius > maxVisZ
      ) {
        continue;
      }
      drawPoly(item.poly);
      if (item.kind === 'park') {
        ctx.fillStyle = '#255b3c';
        ctx.strokeStyle = 'rgba(128, 206, 152, 0.55)';
      } else if (item.kind === 'water') {
        ctx.fillStyle = '#38a2c8';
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
      ctx.lineWidth = Math.max(0.85, 1.35 / viewport.pxPerMeter);
      ctx.stroke();
    }

    // 4B. Monastero dei Benedettini & Piazza Dante 1:1 architectural interior cutouts (Cloisters, Cafféhaus, Fountain, Meridiana, Gardens)
    if (maxVisX >= -765 && minVisX <= -490 && maxVisZ >= -355 && minVisZ <= -100) {
      // Giardino di Via Biblioteca & Orto dei Novizi
      for (const gardenPoly of [GIARDINO_BIBLIOTECA_POLYGON, ORTO_NOVIZI_POLYGON]) {
        drawPoly(gardenPoly);
        ctx.fillStyle = '#255b3c';
        ctx.fill();
        ctx.strokeStyle = 'rgba(128, 206, 152, 0.52)';
        ctx.lineWidth = Math.max(0.7, 1.0 / viewport.pxPerMeter);
        ctx.stroke();
      }
      // Twin Giant Ficus Groves framing Piazza Dante & Southern Umbrella-Pine Promenade
      ctx.fillStyle = '#215436';
      for (const fg of FICUS_GROVES) {
        ctx.fillRect(fg.minX, fg.minZ, fg.maxX - fg.minX, fg.maxZ - fg.minZ);
      }
      ctx.fillRect(
        SOUTHERN_PINES_RECT.minX,
        SOUTHERN_PINES_RECT.minZ,
        SOUTHERN_PINES_RECT.maxX - SOUTHERN_PINES_RECT.minX,
        SOUTHERN_PINES_RECT.maxZ - SOUTHERN_PINES_RECT.minZ,
      );
      // Scavi Archeologici Romani Sud pit
      ctx.fillStyle = '#282522';
      ctx.fillRect(
        SCAVI_ROMANI_SUD_RECT.minX,
        SCAVI_ROMANI_SUD_RECT.minZ,
        SCAVI_ROMANI_SUD_RECT.maxX - SCAVI_ROMANI_SUD_RECT.minX,
        SCAVI_ROMANI_SUD_RECT.maxZ - SCAVI_ROMANI_SUD_RECT.minZ,
      );
      // Hollow Chiostro di Levante (garden + Neogothic Majolica Cafféhaus jewel)
      ctx.fillStyle = '#255b3c';
      ctx.fillRect(
        CHIOSTRO_LEVANTE_RECT.minX,
        CHIOSTRO_LEVANTE_RECT.minZ,
        CHIOSTRO_LEVANTE_RECT.maxX - CHIOSTRO_LEVANTE_RECT.minX,
        CHIOSTRO_LEVANTE_RECT.maxZ - CHIOSTRO_LEVANTE_RECT.minZ,
      );
      ctx.strokeStyle = 'rgba(232, 212, 166, 0.65)';
      ctx.lineWidth = Math.max(0.7, 1.0 / viewport.pxPerMeter);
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
      // Hollow Chiostro di Ponente / dei Marmi (Carrara marble court + central Fontana)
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
      ctx.fillStyle = '#38a2c8';
      ctx.beginPath();
      ctx.arc(CHIOSTRO_PONENTE_RECT.fountainX, CHIOSTRO_PONENTE_RECT.fountainZ, 4.6, 0, Math.PI * 2);
      ctx.fill();
      // Chiesa di San Nicolò l'Arena: 1841 Meridiana Solare brass rule + 62m crossing dome ring
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = Math.max(1.0, 1.5 / viewport.pxPerMeter);
      ctx.beginPath();
      ctx.moveTo(BENEDETTINI_METRICS.church.meridianaX, BENEDETTINI_METRICS.church.meridianaMinZ);
      ctx.lineTo(BENEDETTINI_METRICS.church.meridianaX, BENEDETTINI_METRICS.church.meridianaMaxZ);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(BENEDETTINI_METRICS.church.domeX, BENEDETTINI_METRICS.church.domeZ, 9.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(246, 224, 168, 0.85)';
      ctx.stroke();
    }

    // 5. Villa Bellini Cavalcavia & Curved Archi della Marina Viaduct passing OVER real OSM roads
    ctx.fillStyle = 'rgba(54, 120, 76, 0.9)';
    drawPoly(VILLA_SANT_EUPLIO_BRIDGE_POLYGON);
    ctx.fill();
    ctx.strokeStyle = 'rgba(225, 200, 128, 0.85)';
    ctx.lineWidth = Math.max(1.0, 1.4 / viewport.pxPerMeter);
    ctx.stroke();

    // 5B. Piazza dei Martiri della Libertà (1:1 oval park, twin lawns, stone plaza & Statua di Sant'Agata)
    drawPoly(FULLMAP_MARTIRI_GEO.outerPolygon);
    ctx.fillStyle = '#4e4c45';
    ctx.fill();
    ctx.strokeStyle = 'rgba(218, 206, 180, 0.48)';
    ctx.lineWidth = Math.max(0.8, 1.1 / viewport.pxPerMeter);
    ctx.stroke();

    for (const lawn of [FULLMAP_MARTIRI_GEO.northLawn, FULLMAP_MARTIRI_GEO.southLawn]) {
      drawPoly(lawn);
      ctx.fillStyle = '#255b3c';
      ctx.fill();
      ctx.strokeStyle = 'rgba(128, 206, 152, 0.45)';
      ctx.lineWidth = Math.max(0.7, 1.0 / viewport.pxPerMeter);
      ctx.stroke();
    }

    drawPoly(FULLMAP_MARTIRI_GEO.centralPlaza);
    ctx.fillStyle = '#737067';
    ctx.fill();

    ctx.fillStyle = '#7d7a70';
    ctx.beginPath();
    ctx.arc(
      FULLMAP_MARTIRI_GEO.terraceCenter[0],
      FULLMAP_MARTIRI_GEO.terraceCenter[1],
      FULLMAP_MARTIRI_GEO.terraceRadius,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.strokeStyle = 'rgba(218, 206, 180, 0.55)';
    ctx.lineWidth = Math.max(0.8, 1.1 / viewport.pxPerMeter);
    ctx.stroke();

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(
      FULLMAP_MARTIRI_GEO.statuePos[0],
      FULLMAP_MARTIRI_GEO.statuePos[1],
      3.1,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // 5B-bis. Giardinetto Nord, Passeggiata alla Marina promenade & Historic Perimeter Palazzi
    drawPoly(FULLMAP_MARTIRI_GEO.giardinettoNord);
    ctx.fillStyle = '#255b3c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(128, 206, 152, 0.45)';
    ctx.lineWidth = Math.max(0.7, 1.0 / viewport.pxPerMeter);
    ctx.stroke();

    drawPoly(FULLMAP_MARTIRI_GEO.passeggiataPolygon);
    ctx.fillStyle = '#62666b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 224, 204, 0.65)';
    ctx.lineWidth = Math.max(0.8, 1.2 / viewport.pxPerMeter);
    ctx.stroke();

    // Subtle limestone centerline ticks representing Passeggiata alla Marina diamond medallions
    const pSp = FULLMAP_MARTIRI_GEO.passeggiataSpline;
    if (pSp.length >= 2) {
      ctx.save();
      ctx.strokeStyle = 'rgba(240, 232, 212, 0.58)';
      ctx.lineWidth = Math.max(1.2, 2.0 / viewport.pxPerMeter);
      ctx.setLineDash([4, 18]);
      ctx.beginPath();
      ctx.moveTo(pSp[0][0], pSp[0][1]);
      for (let i = 1; i < pSp.length; i++) ctx.lineTo(pSp[i][0], pSp[i][1]);
      ctx.stroke();
      ctx.restore();
    }

    for (const pal of FULLMAP_MARTIRI_GEO.perimeterPalazzi) {
      drawPoly(pal.polygon);
      ctx.fillStyle = '#5a4e44';
      ctx.fill();
      ctx.strokeStyle = 'rgba(235, 222, 198, 0.52)';
      ctx.lineWidth = Math.max(0.7, 1.0 / viewport.pxPerMeter);
      ctx.stroke();
    }

    // 5C. Ground-level FS Coastal Railway behind Piazza dei Martiri & Via VI Aprile -> Stazione Centrale
    const coastalRailPts = FULLMAP_PACINI_GEO.coastalRailwayPoints;
    if (coastalRailPts.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(116, 128, 142, 0.72)';
      ctx.lineWidth = Math.max(4.5, 9.5);
      ctx.beginPath();
      ctx.moveTo(coastalRailPts[0][0], coastalRailPts[0][1]);
      for (let i = 1; i < coastalRailPts.length; i++) {
        ctx.lineTo(coastalRailPts[i][0], coastalRailPts[i][1]);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(214, 224, 236, 0.78)';
      ctx.lineWidth = Math.max(1.0, 1.8 / viewport.pxPerMeter);
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 5D. Curved Archi della Marina Masonry Viaduct (Giardino Pacini -> Piazza San Francesco di Paola)
    const archiPts = FULLMAP_PACINI_GEO.archiPoints;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#c87c5d';
    ctx.lineWidth = Math.max(2.4, 3.6);
    ctx.beginPath();
    ctx.moveTo(archiPts[0][0], archiPts[0][1]);
    for (let i = 1; i < archiPts.length; i++) {
      ctx.lineTo(archiPts[i][0], archiPts[i][1]);
    }
    ctx.stroke();
    ctx.restore();

    // Exit world transform and draw crisp screen-space markers, entities & typography
    ctx.restore();

    // Sea watermark-free clean geographic label
    const seaPt = worldToScreen(1950, 260, viewport, W, H);
    if (seaPt.x > 40 && seaPt.x < W - 40 && seaPt.y > 40 && seaPt.y < H - 40) {
      ctx.font = '600 12px "Avenir Next", "Segoe UI", sans-serif';
      ctx.fillStyle = 'rgba(148, 212, 248, 0.52)';
      ctx.textAlign = 'center';
      ctx.fillText('MAR IONIO', seaPt.x, seaPt.y);
    }

    // 7. Route line from player to selected destination
    const playerPt = worldToScreen(snap.player.x, snap.player.z, viewport, W, H);
    if (selected) {
      const selPt = worldToScreen(selected.x, selected.z, viewport, W, H);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(playerPt.x, playerPt.y);
      ctx.lineTo(selPt.x, selPt.y);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Live tactical units (hostile squads, 118 ambulances, police cruisers & officers)
    for (let i = 0; i < snap.enemies.length; i++) {
      const e = snap.enemies[i];
      const pt = worldToScreen(e.x, e.z, viewport, W, H);
      if (pt.x < -12 || pt.x > W + 12 || pt.y < -12 || pt.y > H + 12) continue;
      ctx.fillStyle = e.combat ? '#ff4757' : 'rgba(255, 128, 96, 0.78)';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, e.combat ? 4.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0d1118';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    for (let i = 0; i < snap.ambulances.length; i++) {
      const a = snap.ambulances[i];
      const pt = worldToScreen(a.x, a.z, viewport, W, H);
      if (pt.x < -12 || pt.x > W + 12 || pt.y < -12 || pt.y > H + 12) continue;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e63946';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#e63946';
      ctx.fillRect(pt.x - 3, pt.y - 1, 6, 2);
      ctx.fillRect(pt.x - 1, pt.y - 3, 2, 6);
    }

    if (snap.player.wantedLevel > 0) {
      for (let i = 0; i < snap.police.length; i++) {
        const p = snap.police[i];
        const pt = worldToScreen(p.x, p.z, viewport, W, H);
        if (pt.x < -12 || pt.x > W + 12 || pt.y < -12 || pt.y > H + 12) continue;
        ctx.fillStyle = '#3b9eff';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff4d5a';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      for (let i = 0; i < snap.officers.length; i++) {
        const o = snap.officers[i];
        const pt = worldToScreen(o.x, o.z, viewport, W, H);
        if (pt.x < -12 || pt.x > W + 12 || pt.y < -12 || pt.y > H + 12) continue;
        ctx.fillStyle = '#ff4d5a';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }

    // 9. Place markers (filtered places prioritized, with collision-avoiding labels)
    const placedLabels: Array<{ x: number; y: number; w: number; h: number }> = [];
    const drawMarker = (p: MapPlace, dimmed: boolean) => {
      const pt = worldToScreen(p.x, p.z, viewport, W, H);
      if (pt.x < -20 || pt.x > W + 20 || pt.y < -20 || pt.y > H + 20) return;

      const isSelected = selected?.id === p.id;
      const isHovered = hoveredId === p.id;
      const color = CATEGORY_COLORS[p.category];
      const r = isSelected ? 7.5 : isHovered ? 6.5 : dimmed ? 3.5 : 5;

      if (isSelected || isHovered) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r + 5, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? 'rgba(255, 209, 102, 0.25)' : 'rgba(255, 255, 255, 0.16)';
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fillStyle = dimmed ? 'rgba(180, 192, 210, 0.35)' : color;
      ctx.fill();
      ctx.lineWidth = isSelected ? 2.2 : 1.5;
      ctx.strokeStyle = isSelected ? '#ffffff' : '#0c1118';
      ctx.stroke();

      if (dimmed && !isHovered && !isSelected) return;
      const label = p.shortName;
      ctx.font = isSelected || isHovered
        ? '700 12px "Avenir Next", "Segoe UI", sans-serif'
        : '600 11px "Avenir Next", "Segoe UI", sans-serif';
      const tw = ctx.measureText(label).width + 8;
      const th = 16;
      const lx = pt.x;
      const ly = pt.y - r - 9;

      if (!isSelected && !isHovered) {
        const collides = placedLabels.some(
          (b) => Math.abs(b.x - lx) < (b.w + tw) * 0.5 && Math.abs(b.y - ly) < (b.h + th) * 0.5,
        );
        if (collides) return;
      }
      placedLabels.push({ x: lx, y: ly, w: tw, h: th });

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(10, 14, 20, 0.92)';
      ctx.strokeText(label, lx, ly);
      ctx.fillStyle = isSelected ? '#ffffff' : '#eef4fc';
      ctx.fillText(label, lx, ly);
    };

    const activeIds = new Set(filteredPlaces.map((p) => p.id));
    for (let i = 0; i < snap.places.length; i++) {
      const p = snap.places[i];
      if (!activeIds.has(p.id)) drawMarker(p, true);
    }
    for (let i = 0; i < filteredPlaces.length; i++) {
      drawMarker(filteredPlaces[i], false);
    }

    // 10. Custom clicked map pin (if not bound to a catalog place)
    if (selected && selected.id === null) {
      const pt = worldToScreen(selected.x, selected.z, viewport, W, H);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 209, 102, 0.24)';
      ctx.fill();
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#0d1118';
      ctx.lineWidth = 2;
      ctx.fillRect(-5.5, -5.5, 11, 11);
      ctx.strokeRect(-5.5, -5.5, 11, 11);
      ctx.restore();
    }

    // 11. Live player chevron + tactical view cone
    ctx.save();
    ctx.translate(playerPt.x, playerPt.y);
    const viewAngle = Math.PI - snap.player.heading;
    ctx.rotate(viewAngle);
    ctx.fillStyle = 'rgba(92, 225, 255, 0.22)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 26, -Math.PI * 0.5 - 0.42, -Math.PI * 0.5 + 0.42);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#5ce1ff';
    ctx.strokeStyle = '#0a1018';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 7);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 12. Gamepad central crosshair cursor with magnetic place snap indicator
    if (gpConnected && gpFocusMode === 'map') {
      const cx = W * 0.5;
      const cy = H * 0.5;
      const snapped = findNearestPlaceOnScreen(filteredPlaces, cx, cy, viewport, W, H, 28);
      ctx.save();
      ctx.strokeStyle = snapped ? '#ffd166' : 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = snapped ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, snapped ? 14 : 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy);
      ctx.lineTo(cx - 6, cy);
      ctx.moveTo(cx + 6, cy);
      ctx.lineTo(cx + 18, cy);
      ctx.moveTo(cx, cy - 18);
      ctx.lineTo(cx, cy - 6);
      ctx.moveTo(cx, cy + 6);
      ctx.lineTo(cx, cy + 18);
      ctx.stroke();
      if (snapped) {
        ctx.font = '700 11.5px "Avenir Next", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const tag = `${snapped.shortName}`;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(10, 14, 20, 0.92)';
        ctx.strokeText(tag, cx, cy + 20);
        ctx.fillStyle = '#ffd166';
        ctx.fillText(tag, cx, cy + 20);
      }
      ctx.restore();
    }

    ctx.restore();
  }, [snap, canvasSize, viewport, filteredPlaces, selected, hoveredId, gpConnected, gpFocusMode]);

  if (!snap.open) return null;

  const zoomPct = Math.round((viewport.pxPerMeter / 0.42) * 100);
  const selectedDistM = selected
    ? computeDistanceMeters(snap.player.x, snap.player.z, selected.x, selected.z)
    : 0;

  const getLocalCanvasXY = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { sx: 0, sy: 0 };
    return { sx: clientX - rect.left, sy: clientY - rect.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== 'touch' && e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore InvalidStateError when pointer is synthetic or inactive
    }

    if (e.pointerType === 'touch') {
      const touches = activeTouchesRef.current;
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        const pts = Array.from(touches.values());
        pinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        pinchedRef.current = true;
        dragRef.current.active = false;
        setDragging(false);
        return;
      }
      pinchedRef.current = false;
    }

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      movedPx: 0,
    };
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') {
      const touches = activeTouchesRef.current;
      if (touches.has(e.pointerId)) {
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (touches.size === 2) {
        const pts = Array.from(touches.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const prevDist = pinchDistRef.current;
        pinchDistRef.current = dist;
        if (prevDist && prevDist > 8 && dist > 8) {
          const factor = dist / prevDist;
          const midClientX = (pts[0].x + pts[1].x) * 0.5;
          const midClientY = (pts[0].y + pts[1].y) * 0.5;
          const { sx, sy } = getLocalCanvasXY(midClientX, midClientY);
          setViewport((prev) =>
            zoomViewportAt(prev, factor, sx, sy, canvasSize.w, canvasSize.h, CATANIA_MAP_BOUNDS),
          );
        }
        return;
      }
    }

    const d = dragRef.current;
    if (d.active && d.pointerId === e.pointerId) {
      const dx = e.clientX - d.lastX;
      const dy = e.clientY - d.lastY;
      d.lastX = e.clientX;
      d.lastY = e.clientY;
      d.movedPx += Math.hypot(dx, dy);
      setViewport((prev) => panViewportByPixels(prev, dx, dy, CATANIA_MAP_BOUNDS));
      return;
    }
    if (e.pointerType === 'touch') return;
    const { sx, sy } = getLocalCanvasXY(e.clientX, e.clientY);
    const hit = findNearestPlaceOnScreen(
      filteredPlaces,
      sx,
      sy,
      viewport,
      canvasSize.w,
      canvasSize.h,
      18,
    );
    setHoveredId(hit?.id ?? null);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') {
      const touches = activeTouchesRef.current;
      touches.delete(e.pointerId);
      if (touches.size < 2) {
        pinchDistRef.current = null;
      }
      if (pinchedRef.current) {
        if (touches.size === 0) pinchedRef.current = false;
        dragRef.current.active = false;
        setDragging(false);
        return;
      }
    }

    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    d.active = false;
    setDragging(false);

    const tapSlop = e.pointerType === 'touch' ? 12 : 6;
    const hitRadius = e.pointerType === 'touch' ? 28 : 18;
    if (d.movedPx < tapSlop) {
      const { sx, sy } = getLocalCanvasXY(e.clientX, e.clientY);
      const hit = findNearestPlaceOnScreen(
        filteredPlaces,
        sx,
        sy,
        viewport,
        canvasSize.w,
        canvasSize.h,
        hitRadius,
      );
      if (hit) {
        handleSelectPlace(hit);
      } else {
        const wPt = screenToWorld(sx, sy, viewport, canvasSize.w, canvasSize.h);
        const locName = snap.callbacks?.getLocationName(wPt.x, wPt.z) ?? 'Catania';
        setSelected({
          id: null,
          name: locName,
          subtitle: 'Punto selezionato sulla mappa',
          category: 'GPS',
          x: wPt.x,
          z: wPt.z,
        });
      }
    }
  };

  const onDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { sx, sy } = getLocalCanvasXY(e.clientX, e.clientY);
    const hit = findNearestPlaceOnScreen(
      filteredPlaces,
      sx,
      sy,
      viewport,
      canvasSize.w,
      canvasSize.h,
      18,
    );
    if (hit) {
      handleTeleport(hit.x, hit.z, hit.name);
      return;
    }
    const wPt = screenToWorld(sx, sy, viewport, canvasSize.w, canvasSize.h);
    const locName = snap.callbacks?.getLocationName(wPt.x, wPt.z) ?? 'Catania';
    handleTeleport(wPt.x, wPt.z, locName);
  };

  const onPointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activeTouchesRef.current.delete(e.pointerId);
    if (activeTouchesRef.current.size < 2) pinchDistRef.current = null;
    dragRef.current.active = false;
    setDragging(false);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { sx, sy } = getLocalCanvasXY(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      setViewport((prev) =>
        zoomViewportAt(prev, factor, sx, sy, canvasSize.w, canvasSize.h, CATANIA_MAP_BOUNDS),
      );
    };
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      canvas.removeEventListener('wheel', handleWheel);
    };
  }, [canvasSize.w, canvasSize.h]);

  const modalContent = (
    <div
      className="catania-map-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cataniaMapTitle"
      data-testid="catania-full-map"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="catania-map-modal">
        {/* Header */}
        <header className="catania-map-head">
          <div className="catania-map-head-left">
            <h2 id="cataniaMapTitle" className="catania-map-title">
              Mappa di Catania
            </h2>
            <span className="catania-map-location">
              Posizione attuale · {snap.player.streetName}
              {snap.player.wantedLevel > 0 ? ` · ${snap.player.wantedLevel} stelle` : ''}
            </span>
          </div>
          <div className="catania-map-head-right">
            <span className="catania-map-shortcut">M / Select / Esc</span>
            <button
              type="button"
              className="catania-map-close"
              onClick={handleClose}
              aria-label="Chiudi mappa"
            >
              Chiudi
            </button>
          </div>
        </header>

        {/* Body: 2-column Canvas + Search/Teleport Sidebar */}
        <div className="catania-map-body">
          <div
            className={`catania-map-canvas-pane ${gpConnected && gpFocusMode === 'map' ? 'gp-pane-active' : ''}`}
            ref={canvasWrapRef}
          >
            <canvas
              ref={canvasRef}
              data-testid="catania-map-canvas"
              className={`catania-map-canvas ${dragging ? 'is-dragging' : hoveredId ? 'is-hovering' : ''}`}
              style={{ width: `${canvasSize.w}px`, height: `${canvasSize.h}px` }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
              onLostPointerCapture={onPointerCancel}
              onDoubleClick={onDoubleClick}
            />

            {/* Floating map zoom & center toolbar */}
            <div className="catania-map-controls" role="toolbar" aria-label="Controlli mappa">
              <button
                type="button"
                className="catania-map-tool-btn"
                onClick={() => handleZoomBy(1.3)}
                aria-label="Ingrandisci mappa"
                title="Ingrandisci (+)"
              >
                +
              </button>
              <button
                type="button"
                className="catania-map-tool-btn"
                onClick={() => handleZoomBy(1 / 1.3)}
                aria-label="Riduci mappa"
                title="Riduci (−)"
              >
                −
              </button>
              <button
                type="button"
                className="catania-map-tool-btn text"
                onClick={handleCenterOnPlayer}
                aria-label="Centra sulla tua posizione"
              >
                Centra su di me
              </button>
              <button
                type="button"
                className="catania-map-tool-btn text"
                onClick={handleFitCity}
                aria-label="Mostra tutta Catania"
              >
                Tutta Catania
              </button>
            </div>

            {/* Clean unboxed bottom-left legend & zoom percentage */}
            <div className="catania-map-footer-hint">
              {gpConnected ? (
                (() => {
                  const g = getGamepadGlyphs(gpFamily);
                  return (
                    <>
                      <span>{gpFocusMode === 'map' ? 'Stick Muovi' : 'D-Pad/Stick Lista'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{g.rt}/{g.lt} Zoom ({zoomPct}%)</span>
                      <span aria-hidden="true">·</span>
                      <span>{g.lb}/{g.rb} Categorie</span>
                      <span aria-hidden="true">·</span>
                      <span>{g.altX} {gpFocusMode === 'map' ? 'Lista' : 'Mappa'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{g.altY} Centra</span>
                      <span aria-hidden="true">·</span>
                      <span>{g.confirm} Teletrasporto</span>
                    </>
                  );
                })()
              ) : (
                <>
                  <span>Trascina per spostare</span>
                  <span aria-hidden="true">·</span>
                  <span>Rotella per zoom ({zoomPct}%)</span>
                  <span aria-hidden="true">·</span>
                  <span>Doppio clic teletrasporto</span>
                </>
              )}
            </div>
          </div>

          <aside
            className={`catania-map-sidebar ${gpConnected && gpFocusMode === 'list' ? 'gp-pane-active' : ''}`}
            aria-label="Ricerca luoghi e teletrasporto"
          >
            <div className="catania-map-search-box">
              <label htmlFor="cataniaMapSearch" className="sr-only">
                Cerca luoghi, piazze o monumenti
              </label>
              <input
                ref={searchInputRef}
                id="cataniaMapSearch"
                type="search"
                className="catania-map-search"
                placeholder="Cerca piazze, monumenti, quartieri..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoComplete="off"
              />
              {query && (
                <button
                  type="button"
                  className="catania-map-search-clear"
                  onClick={() => setQuery('')}
                  aria-label="Cancella ricerca"
                >
                  ×
                </button>
              )}
            </div>

            <div className="catania-map-cats" role="tablist" aria-label="Filtra per area">
              {MAP_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={category === cat}
                  className={`catania-map-cat-btn ${category === cat ? 'active' : ''}`}
                  onClick={() => {
                    setCategory(cat);
                    setGpListIdx(0);
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div
              ref={listRef}
              className="catania-map-list"
              role="list"
              aria-label="Elenco luoghi di Catania"
            >
              {filteredPlaces.length === 0 ? (
                <div className="catania-map-empty">
                  Nessun luogo trovato per &ldquo;{query}&rdquo;. Prova a cercare una piazza o clicca direttamente sulla mappa.
                </div>
              ) : (
                filteredPlaces.map((place, idx) => {
                  const isSel = selected?.id === place.id;
                  const isGpFocused = gpConnected && gpFocusMode === 'list' && gpListIdx === idx;
                  return (
                    <button
                      key={place.id}
                      type="button"
                      role="listitem"
                      className={`catania-map-row ${isSel ? 'selected' : ''} ${isGpFocused ? 'gp-focus' : ''}`}
                      onClick={() => {
                        setGpListIdx(idx);
                        handleSelectPlace(place);
                      }}
                      onDoubleClick={() => handleTeleport(place.x, place.z, place.name)}
                    >
                      <span className="catania-map-row-main">
                        <span className="catania-map-row-name">{place.name}</span>
                        <span className="catania-map-row-meta">
                          {place.category}
                          {place.subtitle ? ` · ${place.subtitle}` : ''}
                        </span>
                      </span>
                      <span className="catania-map-row-dist">
                        {formatDistanceMeters(place.distanceM)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="catania-map-action-dock">
              {selected ? (
                <>
                  <div className="catania-map-sel-info">
                    <div className="catania-map-sel-name">{selected.name}</div>
                    <div className="catania-map-sel-meta">
                      {selected.category} · {formatDistanceMeters(selectedDistM)} · X {Math.round(selected.x)} Z {Math.round(selected.z)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="catania-map-tp-btn"
                    onClick={() => handleTeleport(selected.x, selected.z, selected.name)}
                  >
                    {gpConnected
                      ? `Teletrasportati qui (${getGamepadGlyphs(gpFamily).confirm})`
                      : 'Teletrasportati qui'}
                  </button>
                </>
              ) : (
                <div className="catania-map-sel-placeholder">
                  {gpConnected
                    ? `Muovi il mirino con lo stick o premi ${getGamepadGlyphs(gpFamily).altX} per l'elenco luoghi, poi ${getGamepadGlyphs(gpFamily).confirm} per teletrasportarti.`
                    : "Seleziona un luogo dall'elenco o clicca un punto sulla mappa per teletrasportarti."}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
