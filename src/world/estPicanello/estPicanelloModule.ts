import type * as THREE from 'three';
import { buildRoadNetworkGroup } from '../roadRibbonBuilder';
import {
  EST_PICANELLO_JUNCTIONS,
  EST_PICANELLO_POLYLINES,
} from './estPicanelloLayout';

/**
 * Builds the modular Eastern Catania, Stazione Centrale, San Berillo, Picanello,
 * Guardia & Ognina/Rotolo inland road network group via `buildRoadNetworkGroup`.
 */
export function buildEstPicanelloModule(isSoftwareGl = false): THREE.Group {
  const group = buildRoadNetworkGroup({
    name: 'est-picanello-road-network',
    polylines: EST_PICANELLO_POLYLINES,
    junctions: EST_PICANELLO_JUNCTIONS,
    isSoftwareGl,
  });

  // TODO(details-pass): Add district architectural buildings, streetlamps, trees, and props.
  return group;
}
