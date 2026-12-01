import type * as THREE from 'three';
import { buildRoadNetworkGroup } from '../roadRibbonBuilder';
import {
  OVEST_NESIMA_JUNCTIONS,
  OVEST_NESIMA_POLYLINES,
} from './ovestNesimaLayout';

/**
 * Modular 3D road-network builder for Western Catania & Nesima / Rapisardi / Monte Po / San Nullo.
 * Emits batched asphalt ribbons, curbs, road markings, and roundabout islands via `buildRoadNetworkGroup`.
 */
export function buildOvestNesimaModule(isSoftwareGl = false): THREE.Group {
  const group = buildRoadNetworkGroup({
    name: 'ovest-nesima-road-network',
    polylines: OVEST_NESIMA_POLYLINES,
    junctions: OVEST_NESIMA_JUNCTIONS,
    isSoftwareGl,
  });

  // TODO(details-pass): Add district architectural blocks, Metro Nesima pavilion,
  // Piazza Eroi d'Ungheria monument, streetlamps, Mediterranean trees, and props.
  return group;
}
