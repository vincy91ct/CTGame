import * as THREE from 'three';
import { clamp, damp } from '../utils';
import {
  CATANIA_Z,
  etneaLocalToWorld,
  etneaWorldToLocal,
} from '../world/duomoEtneaLayout';
import { CORSO_PLAZAS, corsoPoint } from '../world/corsoItaliaLayout';
import { coastXAtZ } from '../world/cataniaCoastline';
import {
  MONUMENTO_EXEDRA,
  OGNINA_SPECS,
  PIAZZA_NETTUNO_CENTER,
} from '../world/lungomare/lungomareLayout';
import {
  STRUCTURE_BY_ID,
  specLocalToWorld,
} from '../world/cataniaRegistry';
import { pointInPolygon2D } from '../world/orientedFrame';
import { GIARDINO_PACINI_POLYGON } from '../world/sectors/giardinoPaciniLayout';
import { PIAZZA_MARTIRI_STATUE_POS } from '../world/sectors/piazzaMartiriLayout';
import {
  isInViaSantEuplioRoadway,
  VILLA_BELLINI_MONUMENTS,
  VILLA_BELLINI_POLYGON,
} from '../world/sectors/villaBelliniLayout';

export interface StreetlampAnchor {
  x: number;
  /** Ground elevation under the pole (for additive ground pool decal) */
  y: number;
  z: number;
  /** Actual 3D lantern head height in world Y */
  lampY: number;
  /** True for modern warm-white boulevard LEDs (Viale Africa / Corso Italia / Lungomare) */
  isModern: boolean;
}

export interface MonumentFloodlightSpec {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
}

function etneaFlood(
  id: string,
  name: string,
  lx: number,
  lz: number,
  y: number,
  intensity: number,
  distance: number,
  color = 0xffcf86,
): MonumentFloodlightSpec {
  const w = etneaLocalToWorld(lx, lz);
  return { id, name, x: w.x, y, z: w.z, color, intensity, distance };
}

function structFlood(
  id: string,
  structId: string,
  localOffsetX: number,
  localOffsetZ: number,
  y: number,
  intensity: number,
  distance: number,
  color = 0xffcf86,
): MonumentFloodlightSpec {
  const spec = STRUCTURE_BY_ID[structId];
  const w = specLocalToWorld(localOffsetX, localOffsetZ, spec);
  return {
    id,
    name: spec.name,
    x: Math.round(w.x * 10) / 10,
    y,
    z: Math.round(w.z * 10) / 10,
    color,
    intensity,
    distance,
  };
}

const EUROPA_CENTER = corsoPoint(CORSO_PLAZAS.europa.sCenter, 0);

/**
 * Authoritative architectural night floodlights illuminating Catania's iconic
 * standalone Baroque monuments, cathedrals, fountains, palaces, and historic plazas.
 */
export const CATANIA_MONUMENT_FLOODLIGHTS: readonly MonumentFloodlightSpec[] = [
  // Piazza del Duomo: Cattedrale di Sant'Agata, Fontana dell'Elefante, Fontana dell'Amenano, Palazzo degli Elefanti & Badia
  structFlood('duomo_cathedral', 'cattedrale_sant_agata', -14, 0, 13.5, 76, 86, 0xffd28c),
  structFlood('duomo_elephant', 'fontana_elefante', 0, 0, 9.5, 64, 74, 0xffc978),
  structFlood('duomo_amenano', 'fontana_amenano', 0, 0, 8.5, 56, 68, 0xffcd80),
  structFlood('duomo_elefanti_palace', 'palazzo_elefanti', 0, 12, 11.5, 58, 72, 0xffcf84),
  structFlood('duomo_badia', 'badia_sant_agata', -6, 6, 13.0, 56, 70, 0xffd490),
  structFlood('duomo_chierici', 'palazzo_chierici', 0, -14, 12.0, 56, 70, 0xffcf84),
  structFlood('duomo_san_demetrio', 'palazzo_san_demetrio', 0, 0, 10.5, 48, 62, 0xffcd80),
  structFlood('duomo_porta_uzeda', 'porta_uzeda', 0, 0, 11.0, 58, 72, 0xffd086),
  structFlood('duomo_curia_sud', 'palazzo_arcivescovile_sud', -8, 6, 12.0, 52, 68, 0xffcf86),

  // Piazza Università, Basilica della Collegiata, Quattro Canti, Piazza Stesicoro
  structFlood('piazza_universita', 'piazza_universita_plaza', 0, 0, 12.0, 68, 82, 0xffd188),
  structFlood('collegiata', 'basilica_collegiata', 8, 0, 11.5, 54, 68, 0xffcf86),
  etneaFlood('quattro_canti', 'Quattro Canti · Via Sangiuliano', 0, CATANIA_Z.quattroCanti, 11.0, 54, 68, 0xffca7a),
  structFlood('stesicoro_anfiteatro', 'anfiteatro_romano', 0, 0, 12.5, 72, 86, 0xffcf84),
  structFlood('stesicoro_bellini', 'monumento_bellini_stesicoro', 0, 0, 11.5, 62, 74, 0xffd188),

  // Villa Bellini monumental Via Etnea entrance staircase ONLY (inner park stays naturally dark)
  {
    id: 'villa_bellini_gate',
    name: 'Ingresso Monumentale Villa Bellini',
    x: VILLA_BELLINI_MONUMENTS.etneaGate.x,
    y: 10.0,
    z: VILLA_BELLINI_MONUMENTS.etneaGate.z,
    color: 0xffcc80,
    intensity: 50,
    distance: 64,
  },
  structFlood('piazza_roma', 'piazza_roma', 0, 0, 11.0, 54, 70, 0xffd698),
  etneaFlood('piazza_cavour', 'Piazza Cavour (Il Borgo)', 0, CATANIA_Z.piazzaCavourBorgo, 11.5, 58, 74, 0xffce82),

  // Iconic standalone Catania monuments (rotated local offsets!)
  structFlood('castello_ursino', 'castello_ursino', 0, -14, 13.0, 72, 86, 0xffcc7e),
  structFlood('teatro_massimo', 'teatro_massimo', 0, 14, 13.5, 74, 86, 0xffd38c),
  {
    id: 'san_nicolo_piazza_dante',
    name: "Chiesa di San Nicolò l'Arena · Piazza Dante",
    x: -552.0,
    y: 15.0,
    z: -235.0,
    color: 0xffd086,
    intensity: 78,
    distance: 94,
  },
  {
    id: 'san_nicolo_meridiana',
    name: "Interno San Nicolò l'Arena · Meridiana",
    x: -619.5,
    y: 14.0,
    z: -235.0,
    color: 0xffdca0,
    intensity: 64,
    distance: 78,
  },
  {
    id: 'benedettini_chiostro_levante',
    name: 'Monastero dei Benedettini · Chiostro di Levante',
    x: -636.0,
    y: 11.5,
    z: -163.5,
    color: 0xffcf84,
    intensity: 62,
    distance: 76,
  },
  {
    id: 'benedettini_chiostro_marmi',
    name: 'Monastero dei Benedettini · Chiostro dei Marmi',
    x: -713.5,
    y: 11.5,
    z: -163.5,
    color: 0xffd696,
    intensity: 58,
    distance: 74,
  },
  structFlood('porta_garibaldi', 'porta_garibaldi', 0, 0, 10.5, 64, 76, 0xffcf84),
  {
    id: 'statua_sant_agata_martiri',
    name: "Statua di Sant'Agata · Piazza dei Martiri",
    x: PIAZZA_MARTIRI_STATUE_POS[0],
    y: 12.5,
    z: PIAZZA_MARTIRI_STATUE_POS[1],
    color: 0xffd592,
    intensity: 62,
    distance: 78,
  },
  { id: 'stazione_centrale', name: 'Stazione Catania Centrale', x: 1132.0, y: 14.5, z: -518.0, color: 0xffe0b0, intensity: 68, distance: 92 },
  { id: 'proserpina_fountain', name: 'Fontana del Ratto di Proserpina', x: 1098.0, y: 10.5, z: -535.0, color: 0xffe8be, intensity: 58, distance: 74 },
  { id: 'metro_giovanni_xxiii', name: 'Metro Giovanni XXIII', x: 1084.5, y: 9.5, z: -632.0, color: 0xfff0d4, intensity: 48, distance: 66 },
  { id: 'le_ciminiere', name: 'Le Ciminiere · Padiglioni e Ciminiere', x: 1344.0, y: 18.0, z: -805.0, color: 0xffd28c, intensity: 68, distance: 96 },
  { id: 'teatro_ciminiere', name: 'Teatro & Auditorium Le Ciminiere', x: 1425.0, y: 16.5, z: -825.0, color: 0xffe2b8, intensity: 60, distance: 84 },
  { id: 'zo_ciminiere', name: 'Zō Centro Culture Contemporanee', x: 1384.0, y: 12.5, z: -880.0, color: 0xffd89e, intensity: 54, distance: 72 },
  structFlood('stadio_massimino', 'stadio_massimino', 0, -24, 16.0, 62, 88, 0xffe8c4),

  // Corso Italia & Piazza Europa / Lungomare 1:1 landmarks
  { id: 'piazza_europa', name: 'Piazza Europa', x: EUROPA_CENTER.x, y: 11.5, z: EUROPA_CENTER.z, color: 0xffdeb0, intensity: 56, distance: 76 },
  { id: 'li_cuti_molo', name: 'Borgo & Molo San Giovanni Li Cuti', x: 2066.5, y: 8.5, z: -1953.5, color: 0xffcf88, intensity: 46, distance: 66 },
  { id: 'monumento_caduti', name: 'Monumento ai Caduti', x: MONUMENTO_EXEDRA.x, y: 11.0, z: MONUMENTO_EXEDRA.z, color: 0xffd496, intensity: 58, distance: 74 },
  { id: 'piazza_nettuno', name: 'Piazza Nettuno', x: PIAZZA_NETTUNO_CENTER.x, y: 11.0, z: PIAZZA_NETTUNO_CENTER.z, color: 0xffe0b2, intensity: 54, distance: 72 },
  { id: 'santuario_ognina', name: 'Santuario di Santa Maria di Ognina', x: OGNINA_SPECS.santuario.x, y: 13.0, z: OGNINA_SPECS.santuario.z, color: 0xffd28c, intensity: 56, distance: 74 },
];

/**
 * Pure Three.js-free spatial classifier determining how naturally dark vs. urbanized
 * a location (x, z) is at night:
 * - Returns ~0.06..0.22 on the Ionian coast/beaches/sea and inside large green parks
 *   without buildings (inner Villa Bellini lawns, Parco Gioeni, Giardino Pacini interior,
 *   or sparse peripheral green areas far from streetlamps).
 * - Returns ~0.75..1.00 inside built-up Catania streets, historic center, plazas, and
 *   around floodlit monuments.
 */
export function computeUrbanNightFactor(
  x: number,
  z: number,
  nearbyLampCount: number,
  nearestMonumentDist: number,
): number {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 0.5;
  const safeLampCount = Number.isFinite(nearbyLampCount) ? Math.max(0, nearbyLampCount) : 0;
  const safeMonumentDist = Number.isFinite(nearestMonumentDist) ? Math.max(0, nearestMonumentDist) : 9999;
  // 1. Ionian Coast / Sea / Volcanic Scogliera / Beaches (naturally unlit & dark!)
  const shoreDist = coastXAtZ(z) - x;
  if (z < 135 && shoreDist < 18) {
    // Rapid drop along real coastline/cliffs into dark Ionian Sea water
    const seaDepth = clamp((18 - shoreDist) / 26, 0, 1);
    const monumentLift = safeMonumentDist < 55 ? (1 - safeMonumentDist / 55) * 0.22 : 0;
    return clamp(0.28 * (1 - seaDepth) + 0.06 + monumentLift, 0.05, 0.45);
  }
  // Southern Catania harbor water & Plaia beach (south of Via Dusmet / Porto)
  if (z > 135 && x > 210) {
    return 0.08;
  }
  if (z > 620 && x > -260) {
    // Plaia sandy beaches & open southern coastline
    return 0.12;
  }

  // 2. Large Green Parks without buildings (naturally dark green areas at night!)
  const et = etneaWorldToLocal(x, z);
  // Inner Giardino Bellini park lawns (exact 1:1 OSM polygon west of Via Sant'Euplio)
  if (
    pointInPolygon2D(x, z, VILLA_BELLINI_POLYGON) &&
    !isInViaSantEuplioRoadway(x, z) &&
    x < -215
  ) {
    return 0.14;
  }
  // Parco Gioeni (northwestern hillside green park at Circonvallazione)
  if (et.x < -8 && et.x > -72 && et.z < -2520 && et.z > -2768) {
    return 0.12;
  }
  // Giardino Pacini inner park grove (exact 1:1 OSM WAY 5029615)
  if (pointInPolygon2D(x, z, GIARDINO_PACINI_POLYGON)) {
    return 0.24;
  }

  // 3. Lamp & Monument proximity drive urban brightness organically
  const lampSignal = clamp(safeLampCount / 4.5, 0, 1);
  const monumentSignal = clamp(1 - (safeMonumentDist - 24) / 86, 0, 1);
  // Historic center baseline even in narrow side alleys between streetlamps
  const distFromDuomo = Math.hypot(x, z);
  const historicCore = clamp(1 - (distFromDuomo - 680) / 720, 0, 1);

  const combined = Math.max(lampSignal * 0.92, monumentSignal * 0.98, historicCore * 0.56);
  // Sparse unlit outer green fields with 0 lamps & far from monuments naturally drop to ~0.14
  return clamp(0.14 + combined * 0.86, 0.12, 1.0);
}

const LAMP_CELL_SIZE = 32;
const LAMP_POOL_COUNT = 3;
const MONUMENT_POOL_COUNT = 2;

function packLampCell(gx: number, gz: number): number {
  return ((gx + 32768) << 16) | ((gz + 32768) & 0xffff);
}

interface LampSlot {
  light: THREE.PointLight;
  anchor: StreetlampAnchor | null;
  targetIntensity: number;
}

interface MonumentSlot {
  light: THREE.PointLight;
  spec: MonumentFloodlightSpec | null;
  targetIntensity: number;
}

/**
 * Dynamic, zero-GC pooled night lighting rig for 1:1 Catania:
 * - 4 dynamic real `THREE.PointLight`s tracking the closest streetlamps around the camera/player
 *   so dark volcanic basolato lavico streets & Baroque facades are brightly illuminated.
 * - 3 dynamic architectural floodlight `THREE.PointLight`s bathing nearby monuments & plazas
 *   in warm Sicilian golden uplight.
 * - Spatial `urbanFactor` estimator keeping the Ionian coast, beaches, and large unlit green
 *   parks naturally dark under moonlight.
 */
export class CataniaNightLighting {
  readonly group = new THREE.Group();

  private readonly lampGrid = new Map<number, StreetlampAnchor[]>();
  private readonly lampSlots: LampSlot[] = [];
  private readonly monumentSlots: MonumentSlot[] = [];

  // Reusable zero-GC scratch buffers for per-frame closest selection
  private readonly nearLampCandidates: { anchor: StreetlampAnchor; d2: number }[] = [];
  private nearLampCount = 0;
  private readonly pickedLamps: StreetlampAnchor[] = [];
  private readonly pickedMonuments: { spec: MonumentFloodlightSpec; dist: number }[] = [];
  private pickedMonumentCount = 0;

  private curUrbanFactor = 0.85;
  private lastScanX = Number.NaN;
  private lastScanZ = Number.NaN;
  private lastTargetUrban = 0.85;
  private maxActiveLamps = LAMP_POOL_COUNT;
  private maxActiveMonuments = MONUMENT_POOL_COUNT;

  constructor(streetlamps: readonly StreetlampAnchor[]) {
    this.group.name = 'catania-night-lighting-rig';

    for (let i = 0; i < streetlamps.length; i++) {
      const l = streetlamps[i];
      const gx = Math.floor(l.x / LAMP_CELL_SIZE);
      const gz = Math.floor(l.z / LAMP_CELL_SIZE);
      const key = packLampCell(gx, gz);
      let list = this.lampGrid.get(key);
      if (!list) {
        list = [];
        this.lampGrid.set(key, list);
      }
      list.push(l);
    }

    // 4 pooled real streetlamp PointLights (always visible=true with intensity=0 when idle to avoid Three.js shader recompiles)
    for (let i = 0; i < LAMP_POOL_COUNT; i++) {
      const light = new THREE.PointLight(0xffc676, 0, 48, 1.32);
      light.castShadow = false;
      light.visible = true;
      this.group.add(light);
      this.lampSlots.push({ light, anchor: null, targetIntensity: 0 });
    }

    // 3 pooled architectural monument floodlight PointLights (always visible=true to prevent shader recompilations)
    for (let i = 0; i < MONUMENT_POOL_COUNT; i++) {
      const light = new THREE.PointLight(0xffd088, 0, 84, 1.22);
      light.castShadow = false;
      light.visible = true;
      this.group.add(light);
      this.monumentSlots.push({ light, spec: null, targetIntensity: 0 });
    }
  }

  get urbanFactor(): number {
    return this.curUrbanFactor;
  }

  /** Caps active streetlamp and monument lights without changing `.visible` (zero shader recompiles). */
  setLightBudget(maxLamps: number, maxMonuments: number): void {
    this.maxActiveLamps = Math.round(clamp(maxLamps, 0, LAMP_POOL_COUNT));
    this.maxActiveMonuments = Math.round(clamp(maxMonuments, 0, MONUMENT_POOL_COUNT));
  }

  /**
   * Updates pooled streetlamp & monument lights around `(focusX, focusZ)` with zero GC
   * and returns the smoothly damped `urbanFactor` (0 = dark coast/park, 1 = lit city core).
   */
  update(
    dt: number,
    nightWeight: number,
    focusX: number,
    _focusY: number,
    focusZ: number,
    immediate = false,
  ): number {
    if (!Number.isFinite(this.curUrbanFactor)) {
      this.curUrbanFactor = 0.85;
    }
    if (!Number.isFinite(focusX) || !Number.isFinite(focusZ)) {
      return this.curUrbanFactor;
    }
    const safeDt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.1) : 0;
    const activeNight = Number.isFinite(nightWeight) ? clamp(nightWeight, 0, 1) : 0;

    // Fast path during full daylight: skip spatial grid scan & sorting; just decay any remaining light intensity to 0
    if (activeNight <= 0.01 && !immediate) {
      let anyLit = false;
      const lightAlpha = damp(7.0, safeDt);
      for (let i = 0; i < LAMP_POOL_COUNT; i++) {
        const slot = this.lampSlots[i];
        slot.anchor = null;
        slot.targetIntensity = 0;
        if (slot.light.intensity > 0.001) {
          slot.light.intensity = THREE.MathUtils.lerp(slot.light.intensity, 0, lightAlpha);
          if (slot.light.intensity <= 0.005) slot.light.intensity = 0;
          else anyLit = true;
        }
      }
      for (let i = 0; i < MONUMENT_POOL_COUNT; i++) {
        const slot = this.monumentSlots[i];
        slot.spec = null;
        slot.targetIntensity = 0;
        if (slot.light.intensity > 0.001) {
          slot.light.intensity = THREE.MathUtils.lerp(slot.light.intensity, 0, lightAlpha);
          if (slot.light.intensity <= 0.005) slot.light.intensity = 0;
          else anyLit = true;
        }
      }
      if (!anyLit) return this.curUrbanFactor;
    }

    // Re-scan spatial lamp grid & monuments only when focus moves >= 1.5m (or immediate)
    const movedSq = Number.isNaN(this.lastScanX)
      ? Infinity
      : (focusX - this.lastScanX) * (focusX - this.lastScanX) + (focusZ - this.lastScanZ) * (focusZ - this.lastScanZ);

    if (immediate || movedSq >= 2.25) {
      this.lastScanX = focusX;
      this.lastScanZ = focusZ;

      // 1. Gather streetlamp candidates from 5x5 spatial hash cells (~160m x 160m) with zero object allocations
      this.nearLampCount = 0;
      const cgx = Math.floor(focusX / LAMP_CELL_SIZE);
      const cgz = Math.floor(focusZ / LAMP_CELL_SIZE);
      let nearbyLampCount = 0;
      const maxLampR2 = 66 * 66;
      const densityR2 = 44 * 44;

      for (let gx = cgx - 2; gx <= cgx + 2; gx++) {
        for (let gz = cgz - 2; gz <= cgz + 2; gz++) {
          const list = this.lampGrid.get(packLampCell(gx, gz));
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const l = list[i];
            const dx = l.x - focusX;
            const dz = l.z - focusZ;
            const d2 = dx * dx + dz * dz;
            if (d2 <= densityR2) nearbyLampCount++;
            if (d2 <= maxLampR2) {
              const idx = this.nearLampCount++;
              if (idx < this.nearLampCandidates.length) {
                this.nearLampCandidates[idx].anchor = l;
                this.nearLampCandidates[idx].d2 = d2;
              } else {
                this.nearLampCandidates.push({ anchor: l, d2 });
              }
            }
          }
        }
      }

      // Partial selection sort for up to LAMP_POOL_COUNT well-spaced closest lamps (>= 11m apart)
      this.pickedLamps.length = 0;
      const minSep2 = 11.0 * 11.0;
      const nCand = this.nearLampCount;
      for (let pick = 0; pick < nCand && this.pickedLamps.length < LAMP_POOL_COUNT; pick++) {
        let bestIdx = pick;
        let bestD2 = this.nearLampCandidates[pick].d2;
        for (let k = pick + 1; k < nCand; k++) {
          if (this.nearLampCandidates[k].d2 < bestD2) {
            bestD2 = this.nearLampCandidates[k].d2;
            bestIdx = k;
          }
        }
        if (bestIdx !== pick) {
          const tmp = this.nearLampCandidates[pick];
          this.nearLampCandidates[pick] = this.nearLampCandidates[bestIdx];
          this.nearLampCandidates[bestIdx] = tmp;
        }
        const cand = this.nearLampCandidates[pick].anchor;
        let tooClose = false;
        for (let j = 0; j < this.pickedLamps.length; j++) {
          const prev = this.pickedLamps[j];
          const sdx = cand.x - prev.x;
          const sdz = cand.z - prev.z;
          if (sdx * sdx + sdz * sdz < minSep2) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) {
          this.pickedLamps.push(cand);
        }
      }

      // 2. Find nearest monuments within 115m (keeps dark open coastline completely unlit)
      this.pickedMonumentCount = 0;
      let nearestMonumentDist = 9999;
      for (let i = 0; i < CATANIA_MONUMENT_FLOODLIGHTS.length; i++) {
        const m = CATANIA_MONUMENT_FLOODLIGHTS[i];
        const dist = Math.hypot(m.x - focusX, m.z - focusZ);
        if (dist < nearestMonumentDist) nearestMonumentDist = dist;
        if (dist < 115) {
          const idx = this.pickedMonumentCount++;
          if (idx < this.pickedMonuments.length) {
            this.pickedMonuments[idx].spec = m;
            this.pickedMonuments[idx].dist = dist;
          } else {
            this.pickedMonuments.push({ spec: m, dist });
          }
        }
      }
      // Small insertion sort on active monuments (usually 0..6 entries)
      for (let i = 1; i < this.pickedMonumentCount; i++) {
        const keyItem = this.pickedMonuments[i];
        let j = i - 1;
        while (j >= 0 && this.pickedMonuments[j].dist > keyItem.dist) {
          this.pickedMonuments[j + 1] = this.pickedMonuments[j];
          j--;
        }
        this.pickedMonuments[j + 1] = keyItem;
      }
      if (this.pickedMonumentCount > MONUMENT_POOL_COUNT) {
        this.pickedMonumentCount = MONUMENT_POOL_COUNT;
      }

      this.lastTargetUrban = computeUrbanNightFactor(focusX, focusZ, nearbyLampCount, nearestMonumentDist);
      // Out on naturally dark unlit coastline/sea (urbanFactor <= 0.16), power down distant monument spill
      if (this.lastTargetUrban <= 0.16 && nearestMonumentDist > 80) {
        this.pickedMonumentCount = 0;
      }
    }

    // 3. Smoothly damp urban vs. dark-zone factor
    const alpha = immediate ? 1 : damp(3.0, safeDt);
    this.curUrbanFactor = THREE.MathUtils.lerp(this.curUrbanFactor, this.lastTargetUrban, alpha);

    // 4. Update pooled streetlamp PointLights (NEVER toggle .visible — keeps shader NUM_POINT_LIGHTS constant!)
    const lightAlpha = immediate ? 1 : damp(7.0, safeDt);
    for (let i = 0; i < LAMP_POOL_COUNT; i++) {
      const slot = this.lampSlots[i];
      if (i >= this.maxActiveLamps) {
        slot.anchor = null;
        slot.targetIntensity = 0;
        slot.light.intensity = 0;
        continue;
      }
      const targetLamp = i < this.pickedLamps.length && activeNight > 0.02 ? this.pickedLamps[i] : null;

      if (targetLamp) {
        const dist = Math.hypot(targetLamp.x - focusX, targetLamp.z - focusZ);
        const distFade = clamp(1 - (dist - 34) / 32, 0, 1);
        const baseIntensity = targetLamp.isModern ? 34 : 38;
        slot.targetIntensity = activeNight * baseIntensity * distFade;

        if (slot.anchor !== targetLamp) {
          slot.anchor = targetLamp;
          slot.light.position.set(targetLamp.x, targetLamp.lampY - 0.15, targetLamp.z);
          slot.light.color.setHex(targetLamp.isModern ? 0xffe6c4 : 0xffc36e);
          slot.light.distance = targetLamp.isModern ? 50 : 48;
          if (immediate) {
            slot.light.intensity = slot.targetIntensity;
          }
        }
        slot.light.intensity = immediate
          ? slot.targetIntensity
          : THREE.MathUtils.lerp(slot.light.intensity, slot.targetIntensity, lightAlpha);
      } else {
        slot.anchor = null;
        slot.targetIntensity = 0;
        slot.light.intensity = immediate ? 0 : THREE.MathUtils.lerp(slot.light.intensity, 0, lightAlpha);
        if (slot.light.intensity <= 0.005) slot.light.intensity = 0;
      }
    }

    // 5. Update pooled monument architectural floodlights (NEVER toggle .visible!)
    for (let i = 0; i < MONUMENT_POOL_COUNT; i++) {
      const slot = this.monumentSlots[i];
      if (i >= this.maxActiveMonuments) {
        slot.spec = null;
        slot.targetIntensity = 0;
        slot.light.intensity = 0;
        continue;
      }
      const hit = i < this.pickedMonumentCount && activeNight > 0.02 ? this.pickedMonuments[i] : null;

      if (hit) {
        const dist = Math.hypot(hit.spec.x - focusX, hit.spec.z - focusZ);
        const distFade = clamp(1 - (dist - 55) / 60, 0, 1);
        slot.targetIntensity = activeNight * hit.spec.intensity * distFade;
        if (slot.spec !== hit.spec) {
          slot.spec = hit.spec;
          slot.light.position.set(hit.spec.x, hit.spec.y, hit.spec.z);
          slot.light.color.setHex(hit.spec.color);
          slot.light.distance = hit.spec.distance;
          if (immediate) {
            slot.light.intensity = slot.targetIntensity;
          }
        }
        slot.light.intensity = immediate
          ? slot.targetIntensity
          : THREE.MathUtils.lerp(slot.light.intensity, slot.targetIntensity, lightAlpha);
      } else {
        slot.spec = null;
        slot.targetIntensity = 0;
        slot.light.intensity = immediate ? 0 : THREE.MathUtils.lerp(slot.light.intensity, 0, lightAlpha);
        if (slot.light.intensity <= 0.005) slot.light.intensity = 0;
      }
    }

    return this.curUrbanFactor;
  }

  dispose(): void {
    for (const s of this.lampSlots) this.group.remove(s.light);
    for (const s of this.monumentSlots) this.group.remove(s.light);
  }
}
