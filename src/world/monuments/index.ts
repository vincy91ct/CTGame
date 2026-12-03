import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { createMonumentMaterials } from './monumentsMaterials';
import { buildCastelloUrsinoModule } from './castelloUrsinoModule';
import { buildTeatroMassimoModule } from './teatroMassimoModule';
import { buildPortaGaribaldiModule } from './portaGaribaldiModule';
import { buildStazioneCiminiereModule } from './stazioneCiminiereModule';
import { buildVialeAfricaBoulevardModule } from './vialeAfricaBoulevardModule';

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

export {
  CIMINIERE_CHIMNEYS,
  CIMINIERE_HALLS,
  COASTAL_RAIL_MASTER_SPINE,
  LE_CIMINIERE_POLYGON,
  METRO_GIOVANNI_XXIII_CENTER,
  METRO_GIOVANNI_XXIII_POLYGON,
  MUSEO_SBARCO_CENTER,
  PIAZZA_GALATEA_ROUNDABOUT,
  PIAZZA_GIOVANNI_XXIII_CENTER,
  PIAZZA_GIOVANNI_XXIII_POLYGON,
  PROSERPINA_FOUNTAIN_CENTER,
  STAZIONE_CENTRALE_POLYGON,
  TEATRO_CIMINIERE_DOME,
  VIALE_AFRICA_CROSSWALKS,
  VIALE_AFRICA_MEDIAN_SEGMENTS,
  VIALE_AFRICA_TELEPORTS,
  ZO_CULTURE_CENTER,
  vialeAfricaGroundHeight,
  vialeAfricaLocationName,
} from './vialeAfricaLayout';

export interface CataniaMonumentsResult {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

/**
 * Builds all 4 high-detail Catania Monument Plazas + 1:1 Viale Africa Boulevard sharing a single PBR material palette:
 *  1. Castello Ursino & Piazza Federico di Svevia
 *  2. Teatro Massimo Bellini & Piazza Vincenzo Bellini
 *  3. Porta Garibaldi ("Il Fortino") & Piazza Palestro
 *  4. Stazione Centrale, Piazza Papa Giovanni XXIII (Proserpina + Metro), Le Ciminiere & Viale Africa (SS114)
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
  const vialeAfricaBoulevard = buildVialeAfricaBoulevardModule(mats, circles, isSoftwareGl);

  root.add(ursino, teatro, porta, stazioneCiminiere.group, vialeAfricaBoulevard);

  return {
    group: root,
    update: (dt: number, elapsed: number) => {
      stazioneCiminiere.update(dt, elapsed);
    },
  };
}
