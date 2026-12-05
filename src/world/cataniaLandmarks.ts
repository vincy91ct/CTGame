import * as THREE from 'three';
import type { AABB, CircleCollider } from './City';
import { buildPortoCataniaModule } from './portoSud/portoCataniaModule';

export interface CataniaLandmarksResult {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

/**
 * Builds the 1:1 georeferenced Porto di Catania complex (connected flush to
 * Via Dusmet & Via Cristoforo Colombo: Vecchia Dogana, Capitaneria, Stazione Marittima,
 * Molo Crispi, Sporgente Centrale, Molo di Mezzogiorno, Diga Foranea, 6 gantry cranes,
 * container yards, moored vessels, and rotating lighthouse beacon).
 */
export function buildCataniaLandmarks(
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): CataniaLandmarksResult {
  const root = new THREE.Group();
  root.name = 'catania-landmarks';

  const porto = buildPortoCataniaModule(colliders, circles, isSoftwareGl);
  porto.lighthouseBeam.userData.noMerge = true;
  root.add(porto.group);

  const update = (dt: number, _elapsed: number) => {
    porto.lighthouseBeam.rotation.y += dt * 0.55;
  };

  return { group: root, update };
}
