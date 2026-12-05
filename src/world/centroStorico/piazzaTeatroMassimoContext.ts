import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { STRUCTURE_BY_ID } from '../cataniaRegistry';
import { applySpecTransform, pushSpecLocalAABB } from '../standaloneMount';
import { addBaroqueLamp, type CentroPalette } from './centroMaterials';

/**
 * 1:1 Piazza Vincenzo Bellini (Piazza Teatro Massimo) Contextual Palazzi Module:
 * Frames `teatroMassimoModule.ts` with Umbertine & Sicilian Baroque perimeter palazzi,
 * ground arched portico galleries, wrought-iron balconies, semicircular plaza paving
 * and open-air café tables/umbrellas east of Teatro Massimo Bellini.
 */
export function buildPiazzaTeatroMassimoContext(
  P: CentroPalette,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'centro-piazza-teatro-massimo-context';
  const cast = !isSoftwareGl;

  const box = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    shadow = false,
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow && cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Semicircular limestone & lava paving in front of Teatro Massimo east facade (331.5, -245.5)
  const plazaPad = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 18.8, 0.10, 28), P.limestone);
  plazaPad.position.set(331.5, 0.06, -245.5);
  plazaPad.receiveShadow = true;
  root.add(plazaPad);
  const lavaBorder = new THREE.Mesh(new THREE.RingGeometry(16.8, 18.4, 28), P.basolato);
  lavaBorder.rotation.x = -Math.PI * 0.5;
  lavaBorder.position.set(331.5, 0.115, -245.5);
  root.add(lavaBorder);

  for (const [lx, lz] of [[322, -234], [341, -234], [322, -257], [341, -257]]) {
    addBaroqueLamp(root, P, lx, 0.11, lz);
  }

  // Helper building cohesive Umbertine Baroque perimeter palazzo
  const buildPalazzo = (
    specId: 'bellini_palazzo_est' | 'bellini_palazzo_sud' | 'bellini_palazzo_nord',
    stuccoMat: THREE.Material,
    height: number,
    faceDir: 'west' | 'north' | 'south',
  ) => {
    const spec = STRUCTURE_BY_ID[specId];
    const g = new THREE.Group();
    g.name = specId;
    applySpecTransform(g, spec);

    const w = spec.nativeW - 1.5;
    const d = spec.nativeD - 1.5;
    box(g, w, height, d, 0, height * 0.5, 0, stuccoMat, true);
    box(g, w + 0.8, 1.1, d + 0.8, 0, height + 0.55, 0, P.terracotta);
    box(g, w + 0.4, 0.8, d + 0.4, 0, height - 0.5, 0, P.limestone);

    // Rusticated basalt ground base + arched shop windows & upper wrought-iron balconies
    if (faceDir === 'west') {
      box(g, 0.8, 4.4, d, -w * 0.5 - 0.1, 2.2, 0, P.basalt);
      for (let bz = -d * 0.36; bz <= d * 0.36; bz += 6.8) {
        box(g, 0.4, 3.2, 2.8, -w * 0.5 - 0.35, 1.8, bz, P.glass);
        for (const by of [8.2, 13.0]) {
          box(g, 1.2, 0.3, 3.0, -w * 0.5 - 0.5, by, bz, P.limestone);
          box(g, 0.12, 0.9, 2.8, -w * 0.5 - 1.0, by + 0.55, bz, P.darkIron);
          box(g, 0.3, 2.2, 1.8, -w * 0.5 - 0.2, by + 1.2, bz, P.glass);
        }
      }
    } else {
      const fz = faceDir === 'north' ? -d * 0.5 : d * 0.5;
      const sign = faceDir === 'north' ? -1 : 1;
      box(g, w, 4.4, 0.8, 0, 2.2, fz + sign * 0.1, P.basalt);
      for (let bx = -w * 0.38; bx <= w * 0.38; bx += 6.8) {
        box(g, 2.8, 3.2, 0.4, bx, 1.8, fz + sign * 0.35, P.glass);
        for (const by of [8.2, 13.0]) {
          box(g, 3.0, 0.3, 1.2, bx, by, fz + sign * 0.5, P.limestone);
          box(g, 2.8, 0.9, 0.12, bx, by + 0.55, fz + sign * 1.0, P.darkIron);
          box(g, 1.8, 2.2, 0.3, bx, by + 1.2, fz + sign * 0.2, P.glass);
        }
      }
    }

    pushSpecLocalAABB(colliders, spec, 0, 0, w + 0.5, d + 0.5);
    root.add(g);
  };

  buildPalazzo('bellini_palazzo_est', P.ochreStucco, 17.5, 'west');
  buildPalazzo('bellini_palazzo_sud', P.baroquePink, 16.8, 'north');
  buildPalazzo('bellini_palazzo_nord', P.ivoryStucco, 18.2, 'south');

  // Outdoor piazza café parasols near southern Piazza Bellini edge (clear of central walkway)
  const parasolMat = new THREE.MeshStandardMaterial({ color: 0xf0e4ce, roughness: 0.75 });
  for (const [cx, cz] of [[329, -225], [336, -224], [343, -226]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 6), P.darkIron);
    pole.position.set(cx, 1.35, cz);
    root.add(pole);
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.55, 8), parasolMat);
    top.position.set(cx, 2.65, cz);
    top.castShadow = cast;
    root.add(top);
    circles.push({ x: cx, z: cz, r: 0.7 });
  }

  return root;
}
