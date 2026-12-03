import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { createCentroPalette } from './centroMaterials';
import { buildViaCrociferiModule } from './viaCrociferiModule';
import { buildViaVittorioEmanueleModule } from './viaVittorioEmanueleModule';
import { buildViaGaribaldiMazziniModule } from './viaGaribaldiMazziniModule';
import { buildPiazzaTeatroMassimoContext } from './piazzaTeatroMassimoContext';

export {
  CENTRO_STORICO_TELEPORTS,
  centroStoricoGroundHeight,
  centroStoricoLocationName,
} from './centroStoricoLayout';

/**
 * Mounts all 1:1 Monumental Historic Center modules (`1 world unit = 1 real meter`):
 *   1. Via Crociferi (Arco San Benedetto, San Benedetto, S.F. Borgia, San Giuliano, San Camillo, Villa Cerami)
 *   2. Via Vittorio Emanuele II (S. Francesco d'Assisi, Palazzo Valle, San Placido, Platamone, Biscari, Cutelli)
 *   3. Via Giuseppe Garibaldi & Piazza Mazzini (4 walkable Doric colonnade porticos)
 *   4. Piazza Vincenzo Bellini (Teatro Massimo surrounding palazzi & café esplanade)
 */
export function buildCentroStoricoModule(
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'centro-storico-monumentale';

  const P = createCentroPalette();
  root.add(buildViaCrociferiModule(P, colliders, circles, isSoftwareGl));
  root.add(buildViaVittorioEmanueleModule(P, colliders, circles, isSoftwareGl));
  root.add(buildViaGaribaldiMazziniModule(P, colliders, circles, isSoftwareGl));
  root.add(buildPiazzaTeatroMassimoContext(P, colliders, circles, isSoftwareGl));

  return root;
}
