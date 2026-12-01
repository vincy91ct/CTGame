import { mulberry32 } from '../../utils';
import { isPointOnPolylineRoad, segmentWidthAt } from '../streetPolylines';
import { isPointInHeroZone, isPointInLandmarkZone } from '../cataniaMasks';
import { getTargetUrbanCorridors, isPointInlandOfSea } from './cataniaCorridors';

/**
 * Modular JSON-driven street furniture & urban vegetation catalog (`kit.json` + `placements.json`
 * pattern inspired by `hec-ovi/urbe-streets`), kept 100% Three.js-free so placements can be
 * audited deterministically in Node unit tests.
 */

export type StreetPropKind =
  | 'lamp_classic'
  | 'lamp_modern'
  | 'traffic_light'
  | 'bench'
  | 'bollard'
  | 'bike_rack'
  | 'street_sign'
  | 'shop_sign'
  | 'tree_bitter_orange'
  | 'tree_holm_oak'
  | 'tree_plane'
  | 'tree_palm';

export interface StreetPropKitEntry {
  id: StreetPropKind;
  label: string;
  category: 'lighting' | 'signal' | 'furniture' | 'signage' | 'vegetation';
  district: 'historic' | 'modern' | 'both';
  /** Spacing in meters along a corridor */
  spacingMeters: number;
  /** Lateral offset (meters) outward from the curb edge onto the sidewalk */
  curbOffsetMeters: number;
  /** Collision radius in meters (0 = no player/vehicle circle collider needed) */
  colliderRadius: number;
}

export const STREET_PROPS_KIT: Record<StreetPropKind, StreetPropKitEntry> = {
  lamp_classic: {
    id: 'lamp_classic',
    label: 'Lampione Storico in Ghisa (Centro Storico)',
    category: 'lighting',
    district: 'historic',
    spacingMeters: 26,
    curbOffsetMeters: 0.62,
    colliderRadius: 0.28,
  },
  lamp_modern: {
    id: 'lamp_modern',
    label: 'Palo LED Moderno (Viale Africa / Lungomare)',
    category: 'lighting',
    district: 'modern',
    spacingMeters: 30,
    curbOffsetMeters: 0.72,
    colliderRadius: 0.28,
  },
  traffic_light: {
    id: 'traffic_light',
    label: 'Semaforo 3 Luci (Incrocio Urbano)',
    category: 'signal',
    district: 'both',
    spacingMeters: 120,
    curbOffsetMeters: 0.55,
    colliderRadius: 0.26,
  },
  bench: {
    id: 'bench',
    label: 'Panchina in Pietra Lavica e Legno',
    category: 'furniture',
    district: 'both',
    spacingMeters: 48,
    curbOffsetMeters: 1.25,
    colliderRadius: 0.45,
  },
  bollard: {
    id: 'bollard',
    label: 'Dissuasore in Pietra Lavica / Ghisa',
    category: 'furniture',
    district: 'both',
    spacingMeters: 14,
    curbOffsetMeters: 0.34,
    colliderRadius: 0,
  },
  bike_rack: {
    id: 'bike_rack',
    label: 'Rastrelliera Portabici',
    category: 'furniture',
    district: 'both',
    spacingMeters: 78,
    curbOffsetMeters: 1.15,
    colliderRadius: 0,
  },
  street_sign: {
    id: 'street_sign',
    label: 'Segnaletica Verticale Urbana',
    category: 'signage',
    district: 'both',
    spacingMeters: 64,
    curbOffsetMeters: 0.48,
    colliderRadius: 0,
  },
  shop_sign: {
    id: 'shop_sign',
    label: 'Insegna Commerciale a Bandiera',
    category: 'signage',
    district: 'historic',
    spacingMeters: 34,
    curbOffsetMeters: 1.95,
    colliderRadius: 0,
  },
  tree_bitter_orange: {
    id: 'tree_bitter_orange',
    label: 'Arancio Amaro (Citrus aurantium)',
    category: 'vegetation',
    district: 'historic',
    spacingMeters: 30,
    curbOffsetMeters: 1.35,
    colliderRadius: 0.36,
  },
  tree_holm_oak: {
    id: 'tree_holm_oak',
    label: 'Leccio Mediterraneo (Quercus ilex)',
    category: 'vegetation',
    district: 'historic',
    spacingMeters: 34,
    curbOffsetMeters: 1.45,
    colliderRadius: 0.42,
  },
  tree_plane: {
    id: 'tree_plane',
    label: 'Platano Monumentale (Platanus)',
    category: 'vegetation',
    district: 'modern',
    spacingMeters: 32,
    curbOffsetMeters: 1.55,
    colliderRadius: 0.48,
  },
  tree_palm: {
    id: 'tree_palm',
    label: 'Palma Costiera / Viale Africa (Washingtonia)',
    category: 'vegetation',
    district: 'modern',
    spacingMeters: 28,
    curbOffsetMeters: 1.65,
    colliderRadius: 0.44,
  },
};

export interface StreetPropPlacement {
  kind: StreetPropKind;
  x: number;
  z: number;
  /** World yaw (radians) facing inward toward the street centerline */
  yaw: number;
  /** Organic scale factor (1.0 for architectural props, 0.85..1.15 for trees) */
  scale: number;
  /** Deterministic color tint seed 0..1 */
  colorSeed: number;
  corridorId: string;
}

/**
 * Generates deterministic, non-overlapping placements along all target Catania historic
 * arteries, Viale Africa, and Lungomare. Strictly avoids placing props inside any road
 * carriageway, monument precinct, or the Ionian Sea.
 */
export function generateCataniaStreetPlacements(): StreetPropPlacement[] {
  const corridors = getTargetUrbanCorridors();
  const rng = mulberry32(842913);
  const placements: StreetPropPlacement[] = [];

  // Spatial deduplication grid (cell = 4 m) to prevent stacked/overlapping street props
  const occupiedCells = new Set<string>();
  const trafficLightCells = new Set<string>();

  const tryPush = (
    kind: StreetPropKind,
    x: number,
    z: number,
    yaw: number,
    corridorId: string,
    allowInLungomareHero: boolean,
  ) => {
    // 1. NEVER inside any street carriageway!
    if (isPointOnPolylineRoad(x, z, 0.15)) return;
    // 2. NEVER in the sea!
    if (!isPointInlandOfSea(x, z, allowInLungomareHero ? 2.5 : 6.0)) return;
    // 3. Skip protected Monument & Hero zones (except Lungomare roadside promenade strip)
    if (isPointInLandmarkZone(x, z, 2.0)) return;
    if (!allowInLungomareHero && isPointInHeroZone(x, z, 1.8)) return;

    const cellKey = `${Math.round(x / 3.2)},${Math.round(z / 3.2)}`;
    if (occupiedCells.has(cellKey)) return;
    occupiedCells.add(cellKey);

    const isTree = STREET_PROPS_KIT[kind].category === 'vegetation';
    const scale = isTree ? 0.85 + rng() * 0.30 : 1.0;

    placements.push({
      kind,
      x: Math.round(x * 100) / 100,
      z: Math.round(z * 100) / 100,
      yaw,
      scale,
      colorSeed: rng(),
      corridorId,
    });
  };

  for (const cor of corridors) {
    const pts = cor.poly.points;
    const isHistoric = cor.style === 'historic';
    const isLungomare = cor.style === 'lungomare';
    const isVialeAfrica = cor.id === 'est_viale_africa';
    const lampKind: StreetPropKind = isHistoric ? 'lamp_classic' : 'lamp_modern';

    for (let s = 0; s < pts.length - 1; s++) {
      const [x1, z1] = pts[s];
      const [x2, z2] = pts[s + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 14.0) continue;

      const ux = dx / segLen;
      const uz = dz / segLen;
      const rx = -uz;
      const rz = ux;
      const roadW = segmentWidthAt(cor.poly, s);
      const hw = roadW * 0.5;

      // Lungomare: place props along inland sidewalk (-1) and coastal promenade edge (+1)
      const sides: (-1 | 1)[] = isVialeAfrica ? [-1] : [-1, 1];

      for (const side of sides) {
        // Yaw pointing inward toward the street
        const faceNx = -side * rx;
        const faceNz = -side * rz;
        const yawToRoad = Math.atan2(faceNx, faceNz);

        // A. Traffic lights & vertical street signs at major junction approaches
        if (segLen >= 28.0 && side === 1 && (cor.poly.major || isVialeAfrica || isLungomare)) {
          const jx = x1 + ux * 6.5 + rx * (side * (hw + STREET_PROPS_KIT.traffic_light.curbOffsetMeters));
          const jz = z1 + uz * 6.5 + rz * (side * (hw + STREET_PROPS_KIT.traffic_light.curbOffsetMeters));
          const tlKey = `${Math.round(jx / 48)},${Math.round(jz / 48)}`;
          if (!trafficLightCells.has(tlKey)) {
            trafficLightCells.add(tlKey);
            tryPush('traffic_light', jx, jz, yawToRoad, cor.id, isLungomare);
          }
        }

        // B. Streetlamps staggered on alternating sides for balanced evening illumination
        const lampStep = STREET_PROPS_KIT[lampKind].spacingMeters;
        const lampStart = side === 1 ? 11.0 : 11.0 + lampStep * 0.5;
        for (let d = lampStart; d <= segLen - 9.0; d += lampStep) {
          const lat = hw + STREET_PROPS_KIT[lampKind].curbOffsetMeters;
          const px = x1 + ux * d + rx * (side * lat);
          const pz = z1 + uz * d + rz * (side * lat);
          tryPush(lampKind, px, pz, yawToRoad, cor.id, isLungomare);
        }

        // C. Catania Street Trees (aranci amari & lecci in historic center; platani & palme on boulevards/Viale Africa/Lungomare)
        const treeStep = isLungomare ? 30 : isHistoric ? 34 : 30;
        const treeStart = side === 1 ? 20.0 : 15.0;
        for (let d = treeStart; d <= segLen - 11.0; d += treeStep) {
          let treeKind: StreetPropKind;
          if (isLungomare || isVialeAfrica) {
            treeKind = rng() < 0.72 ? 'tree_palm' : 'tree_plane';
          } else if (isHistoric) {
            treeKind = rng() < 0.62 ? 'tree_bitter_orange' : 'tree_holm_oak';
          } else {
            treeKind = rng() < 0.55 ? 'tree_plane' : 'tree_palm';
          }
          const lat = hw + STREET_PROPS_KIT[treeKind].curbOffsetMeters;
          const px = x1 + ux * d + rx * (side * lat);
          const pz = z1 + uz * d + rz * (side * lat);
          tryPush(treeKind, px, pz, yawToRoad, cor.id, isLungomare);
        }

        // D. Benches, bike racks, vertical street signs, and historic hanging commercial signs
        if (segLen >= 34.0) {
          const midD = segLen * 0.5 + (side === 1 ? 4.0 : -4.0);
          if (midD > 12 && midD < segLen - 12) {
            const benchLat = hw + STREET_PROPS_KIT.bench.curbOffsetMeters;
            tryPush(
              'bench',
              x1 + ux * midD + rx * (side * benchLat),
              z1 + uz * midD + rz * (side * benchLat),
              yawToRoad,
              cor.id,
              isLungomare,
            );
          }

          if (rng() < 0.45 && segLen >= 46.0) {
            const rackD = segLen * 0.32;
            const rackLat = hw + STREET_PROPS_KIT.bike_rack.curbOffsetMeters;
            tryPush(
              'bike_rack',
              x1 + ux * rackD + rx * (side * rackLat),
              z1 + uz * rackD + rz * (side * rackLat),
              yawToRoad,
              cor.id,
              isLungomare,
            );
          }

          // Vertical street sign near far end of segment
          const signD = segLen - 10.5;
          if (signD > 14.0 && rng() < 0.55) {
            const signLat = hw + STREET_PROPS_KIT.street_sign.curbOffsetMeters;
            tryPush(
              'street_sign',
              x1 + ux * signD + rx * (side * signLat),
              z1 + uz * signD + rz * (side * signLat),
              yawToRoad,
              cor.id,
              isLungomare,
            );
          }

          // Historic wrought-iron hanging shop signs along commercial streets
          if (isHistoric) {
            for (let d = 16.0; d <= segLen - 14.0; d += STREET_PROPS_KIT.shop_sign.spacingMeters) {
              const lat = hw + STREET_PROPS_KIT.shop_sign.curbOffsetMeters;
              tryPush(
                'shop_sign',
                x1 + ux * d + rx * (side * lat),
                z1 + uz * d + rz * (side * lat),
                yawToRoad,
                cor.id,
                false,
              );
            }
          }
        }

        // E. Pedestrian safety bollards near corners (protecting sidewalks & crosswalks)
        if (!isLungomare && segLen >= 26.0) {
          for (const bOff of [8.2, 10.2, segLen - 10.2, segLen - 8.2]) {
            const bLat = hw + STREET_PROPS_KIT.bollard.curbOffsetMeters;
            tryPush(
              'bollard',
              x1 + ux * bOff + rx * (side * bLat),
              z1 + uz * bOff + rz * (side * bLat),
              yawToRoad,
              cor.id,
              false,
            );
          }
        }
      }
    }
  }

  return placements;
}
