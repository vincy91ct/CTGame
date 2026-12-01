import type * as THREE from 'three';
import { buildRoadNetworkGroup } from '../roadRibbonBuilder';
import { PLEBISCITO_JUNCTIONS, PLEBISCITO_POLYLINES } from './plebiscitoLayout';

/**
 * Modular 3D road-network builder for Quartiere Plebiscito and the western
 * historic center of Catania (Castello Ursino, San Cristoforo, Piazza Palestro,
 * Piazza Santa Maria dell'Idria, Piazza Risorgimento, Piazza Dante, Antico Corso,
 * Via Rocca Romana / Via Lago di Nicito, and Piazza Santa Maria di Gesù).
 */
export function buildPlebiscitoModule(isSoftwareGl = false): THREE.Group {
  const group = buildRoadNetworkGroup({
    name: 'plebiscito-road-network',
    polylines: PLEBISCITO_POLYLINES,
    junctions: PLEBISCITO_JUNCTIONS,
    isSoftwareGl,
    historicBasalt: true,
  });

  // TODO(details-pass): Add historic palazzi, Porta Garibaldi (Fortino), streetlamps, and neighborhood props.
  return group;
}
