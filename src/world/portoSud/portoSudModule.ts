import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { buildLaPlayaModule } from './laPlayaModule';

/**
 * Modular 1:1 coastal & southern beach builder for Catania (Faro Sciara Biscari & full La Playa shoreline).
 * Renders the sand shoreline, Pineta della Plaia, boardwalks, and beaches directly atop 1:1 OSM chunks
 * without overlapping legacy road ribbons.
 */
export function buildPortoSudModule(
  colliders: AABB[] = [],
  circles: CircleCollider[] = [],
  isSoftwareGl = false,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'porto-sud-module';

  const playa = buildLaPlayaModule(colliders, circles, isSoftwareGl);
  root.add(playa);

  return root;
}
