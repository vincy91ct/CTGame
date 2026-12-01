import type * as THREE from 'three';
import { buildRoadNetworkGroup } from '../roadRibbonBuilder';
import { BORGO_NORD_JUNCTIONS, BORGO_NORD_POLYLINES } from './borgoNordLayout';

/**
 * Modular 3D road-network builder for Northern Catania (Borgo-Sanzio, Vulcania,
 * Cittadella Universitaria, Policlinico, Tondo Gioeni, Barriera del Bosco,
 * Canalicchio, Trappeto, and Leucatia).
 */
export function buildBorgoNordModule(isSoftwareGl = false): THREE.Group {
  const group = buildRoadNetworkGroup({
    name: 'borgo-nord-road-network',
    polylines: BORGO_NORD_POLYLINES,
    junctions: BORGO_NORD_JUNCTIONS,
    isSoftwareGl,
  });

  // TODO(details-pass): Add Borgo Nord, Vulcania, Cittadella, and Barriera buildings, streetlamps, trees, and props.
  return group;
}
