import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { createMonumentMaterials } from './monumentsMaterials';
import { buildCastelloUrsinoModule } from './castelloUrsinoModule';
import { buildTeatroMassimoModule } from './teatroMassimoModule';
import { buildPortaGaribaldiModule } from './portaGaribaldiModule';
import { buildStazioneCiminiereModule } from './stazioneCiminiereModule';

export {
  MONUMENT_CAMERA_PRESETS,
  MONUMENT_METRICS,
  MONUMENT_ORIGINS,
  isPointInPortaGaribaldiArch,
  isPointInUrsinoCourtyard,
  monumentsGroundHeight,
  monumentsLocationName,
  toMonumentLocal,
  type MonumentCameraPreset,
  type MonumentOrigin,
} from './monumentsLayout';

export interface CataniaMonumentsResult {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

/**
 * Builds all 4 high-detail Catania Monument Plazas sharing a single PBR material palette:
 *  1. Castello Ursino & Piazza Federico di Svevia
 *  2. Teatro Massimo Bellini & Piazza Vincenzo Bellini
 *  3. Porta Garibaldi ("Il Fortino") & Piazza Palestro
 *  4. Stazione Centrale, Piazza Papa Giovanni XXIII (Proserpina + Metro) & Le Ciminiere
 */
export function buildCataniaMonumentPlazas(
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): CataniaMonumentsResult {
  const root = new THREE.Group();
  root.name = 'catania-monument-plazas';

  const mats = createMonumentMaterials();

  const ursino = buildCastelloUrsinoModule(mats, colliders, circles, isSoftwareGl);
  const teatro = buildTeatroMassimoModule(mats, colliders, circles, isSoftwareGl);
  const porta = buildPortaGaribaldiModule(mats, colliders, circles, isSoftwareGl);
  const stazioneCiminiere = buildStazioneCiminiereModule(mats, colliders, circles, isSoftwareGl);

  root.add(ursino, teatro, porta, stazioneCiminiere.group);

  return {
    group: root,
    update: (dt: number, elapsed: number) => {
      stazioneCiminiere.update(dt, elapsed);
    },
  };
}
