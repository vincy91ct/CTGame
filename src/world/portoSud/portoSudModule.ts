import * as THREE from 'three';
import { buildRoadNetworkGroup } from '../roadRibbonBuilder';
import { PORTO_SUD_JUNCTIONS, PORTO_SUD_POLYLINES } from './portoSudLayout';

/**
 * Modular 3D road-network builder for Southern & Port Catania
 * (Porto Sud, Via Cristoforo Colombo, Via Cardinale Dusmet Est / SS114,
 * Via Domenico Tempio, Via Acquicella, Via Zia Lisa, Viale Kennedy / Plaia,
 * Via San Giuseppe La Rena, Viale Fontanarossa, Asse dei Servizi, and Librino).
 *
 * Uses `buildRoadNetworkGroup` to emit ~6-7 merged draw calls for 60 FPS performance.
 */
export function buildPortoSudModule(isSoftwareGl = false): THREE.Group {
  const root = buildRoadNetworkGroup({
    name: 'porto-sud-module',
    polylines: PORTO_SUD_POLYLINES,
    junctions: PORTO_SUD_JUNCTIONS,
    isSoftwareGl,
  });

  // TODO(details-pass): Add southern & port architectural landmarks, Aeroporto Fontanarossa terminal,
  // Plaia lidos, Faro Biscari lighthouse, streetlamps, trees, and neighborhood buildings.
  return root;
}
