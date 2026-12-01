import { STREET_POLYLINES, type StreetPolyline } from '../streetPolylines';
import { isBoxInHeroZone, isBoxInLandmarkZone } from '../cataniaMasks';
import { LUNGOMARE_METRICS, lungomareWorldToLocal } from '../lungomare/lungomareLayout';
import { makeOBB, obbToAABB } from '../orientedFrame';

/** Northern quay edge of the Catania harbor water basin (south of Via Cardinale Dusmet / Piazza Alcalà). */
const HARBOR_NORTH_EDGE_Z = 135.0;

/**
 * Shared Three.js-free registry of Catania urban corridors targeted for:
 * - Basolato Lavico PBR paving (historic center arteries)
 * - Raised sidewalks, beveled dark lava curbs, crosswalks, and cast-iron drain grates
 * - Continuous 3-5 story Sicilian Baroque / 19th-century palazzo street curtains
 * - Modular urbe-streets / night-street procedural street furniture & trees
 *
 * Covers ALL historic center connecting arteries + Viale Africa + Lungomare.
 */

export type CorridorStyle = 'historic' | 'boulevard' | 'lungomare';

export interface TargetCorridor {
  id: string;
  name: string;
  style: CorridorStyle;
  poly: StreetPolyline;
  /** Whether to generate continuous street-aligned palazzi along this corridor */
  buildCurtains: boolean;
  /** Whether to lay Basolato Lavico PBR paving over the roadway */
  basolatoPaving: boolean;
  /** Restrict building curtains to one side only ('inland' skips the Ionian Sea / railway side) */
  curtainSide?: 'both' | 'west' | 'east';
}

const HISTORIC_CURTAIN_IDS = new Set<string>([
  'plebiscito_via_garibaldi_centro',
  'plebiscito_via_garibaldi_ovest',
  'plebiscito_via_vittorio_emanuele_ovest',
  'plebiscito_via_teatro_greco',
  'plebiscito_via_sangiuliano_ovest',
  'plebiscito_via_plebiscito',
  'plebiscito_via_antico_corso',
  'plebiscito_via_rocca_romana',
  'plebiscito_via_lago_di_nicito',
  'plebiscito_via_cappuccini',
  'plebiscito_via_santa_maddalena',
  'plebiscito_via_gisira',
  'plebiscito_via_san_calogero',
  'plebiscito_via_transito',
  'plebiscito_via_zurria',
  'plebiscito_via_san_cristoforo',
  'est_via_teatro_massimo',
  'est_via_landolina_rapisardi',
  'est_via_perrotta_civita',
  'est_via_monsignor_ventimiglia',
  'est_via_francesco_crispi',
  'est_via_umberto_viale_ionio',
  'est_via_archimede',
]);

const BOULEVARD_IDS = new Set<string>([
  'est_corso_sicilia',
  'est_corso_martiri_liberta',
  'est_viale_della_liberta',
  'est_viale_africa',
  'est_viale_vittorio_veneto_sud',
  'est_viale_vittorio_veneto',
  'est_corso_province_dannunzio',
  'est_viale_alcide_de_gasperi',
  'est_via_messina_sud',
  'est_via_messina',
  'est_via_vi_aprile',
  'plebiscito_viale_regina_margherita_ovest',
]);

export function getTargetUrbanCorridors(): TargetCorridor[] {
  const out: TargetCorridor[] = [];
  for (const poly of STREET_POLYLINES) {
    const id = poly.id;
    if (!id) continue;

    if (HISTORIC_CURTAIN_IDS.has(id)) {
      out.push({
        id,
        name: poly.name,
        style: 'historic',
        poly,
        buildCurtains: true,
        basolatoPaving: true,
        curtainSide: 'both',
      });
    } else if (BOULEVARD_IDS.has(id)) {
      out.push({
        id,
        name: poly.name,
        style: 'boulevard',
        poly,
        buildCurtains: id !== 'est_via_vi_aprile',
        basolatoPaving: id === 'est_corso_sicilia',
        // Viale Africa runs alongside railway/Le Ciminiere on the east; prioritize west (city) side
        curtainSide: id === 'est_viale_africa' ? 'west' : 'both',
      });
    } else if (id === 'lungomare_viale_ruggero_lauria') {
      out.push({
        id,
        name: poly.name,
        style: 'lungomare',
        poly,
        buildCurtains: false, // Lungomare already has bespoke coastal seafront & inland villas
        basolatoPaving: false,
      });
    }
  }
  return out;
}

/** True if world point (x, z) is safely inland of the Ionian Sea and Catania harbor basin. */
export function isPointInlandOfSea(x: number, z: number, coastMargin = 14.0): boolean {
  if (z > HARBOR_NORTH_EDGE_Z - coastMargin && x > 220) {
    return false;
  }
  const coastLocal = lungomareWorldToLocal(x, z);
  if (
    coastLocal.z <= LUNGOMARE_METRICS.zSouthEnd + 200 &&
    coastLocal.z >= LUNGOMARE_METRICS.zNorthEnd - 200 &&
    coastLocal.x > LUNGOMARE_METRICS.coastX + 3.0 - coastMargin
  ) {
    return false;
  }
  return true;
}

/**
 * True if an oriented building footprint (cx, cz, w, d, yaw) is strictly clear of
 * Hero Corridors, Iconic Landmark precincts, and the Ionian Sea / Porto basin.
 */
export function isOrientedFootprintOutsideProtectedZones(
  cx: number,
  cz: number,
  w: number,
  d: number,
  yaw: number,
  pad = 2.4,
): boolean {
  if (!isPointInlandOfSea(cx, cz, Math.max(w, d) * 0.5 + 8.0)) {
    return false;
  }
  const obb = makeOBB(cx, cz, w * 0.5, d * 0.5, yaw);
  const aabb = obbToAABB(obb);
  if (isBoxInHeroZone(aabb.minX, aabb.maxX, aabb.minZ, aabb.maxZ, pad)) {
    return false;
  }
  if (isBoxInLandmarkZone(aabb.minX, aabb.maxX, aabb.minZ, aabb.maxZ, pad)) {
    return false;
  }
  return true;
}
