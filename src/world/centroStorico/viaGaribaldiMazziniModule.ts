import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { STRUCTURE_BY_ID } from '../cataniaRegistry';
import { applySpecTransform, pushSpecLocalAABB, pushSpecLocalCircle } from '../standaloneMount';
import { addBaroqueLamp, type CentroPalette } from './centroMaterials';

/**
 * 1:1 Via Giuseppe Garibaldi & Piazza Mazzini Module (`1 world unit = 1 real meter`):
 *   - Piazza Mazzini (`[-290.7, 62.8]`, yaw = 0.238 rad): Catania's symmetrical square
 *     surrounded by 4 identical L-shaped corner palaces resting on walkable Syracuse limestone
 *     Doric porticos (3 arched bays per face, 8 columns per corner = 32 classical columns).
 *     Via Giuseppe Garibaldi and the cross-street remain 100% open & driveable; every Doric
 *     portico colonnade is walkable underneath (colliders strictly on masonry back walls + columns).
 *   - Via Giuseppe Garibaldi antique heritage 5-globe streetlamps toward Porta Garibaldi.
 */
export function buildViaGaribaldiMazziniModule(
  P: CentroPalette,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'centro-via-garibaldi-mazzini-module';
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

  // ── 1. PIAZZA MAZZINI — 4 Walkable Corner Doric Limestone Porticos ─────────
  {
    const spec = STRUCTURE_BY_ID.piazza_mazzini;
    const g = new THREE.Group();
    g.name = 'piazza-mazzini-doric-porticos';
    applySpecTransform(g, spec);

    // Central open lava-stone cross-square apron (flush with Via Garibaldi)
    box(g, 66.0, 0.08, 50.0, 0, 0.04, 0, P.basolato);

    // 4 identical corner palazzo blocks seated at signs (sx = ±1, sz = ±1)
    // Inner street lanes stay |z| <= 5.4 m (Via Garibaldi) and |x| <= 4.8 m (Via della Lettera)
    // Open portico arcade walk stands at |x| in [11..15.5] & |z| in [9.5..13.5], completely walkable!
    const colGeo = new THREE.CylinderGeometry(0.38, 0.46, 5.2, 12);
    const abacusGeo = new THREE.BoxGeometry(1.05, 0.28, 1.05);
    const colBaseGeo = new THREE.CylinderGeometry(0.54, 0.58, 0.42, 12);

    for (const sx of [-1, 1] as const) {
      for (const sz of [-1, 1] as const) {
        const corner = new THREE.Group();
        // Corner floor slab (+0.24 m sidewalk elevation)
        box(corner, 21.0, 0.24, 15.5, sx * 22.0, 0.12, sz * 17.5, P.limestone);

        // Recessed upper corner palazzo & back solid core (set back 4.2m behind the Doric colonnade!)
        const wallCx = sx * 24.5;
        const wallCz = sz * 19.6;
        box(corner, 16.0, 15.6, 11.2, wallCx, 8.04, wallCz, P.ochreStucco, true);
        box(corner, 16.6, 0.85, 11.8, wallCx, 16.2, wallCz, P.terracotta);
        // Projecting cornice wing resting ON TOP of the Doric columns (y = 5.8..15.8 -> open below!)
        box(corner, 21.0, 10.2, 15.4, sx * 22.0, 11.0, sz * 17.5, P.ochreStucco, true);
        box(corner, 21.6, 0.85, 16.0, sx * 22.0, 16.4, sz * 17.5, P.terracotta);
        // Limestone upper entablature frieze & wrought-iron Piano Nobile balconies
        box(corner, 21.3, 0.9, 15.7, sx * 22.0, 5.85, sz * 17.5, P.limestone);
        for (const bx of [sx * 16.5, sx * 22.5, sx * 28.0]) {
          box(corner, 2.4, 0.3, 1.0, bx, 8.8, sz * 9.8, P.limestone);
          box(corner, 2.2, 0.9, 0.12, bx, 9.4, sz * 9.35, P.darkIron);
          box(corner, 1.8, 2.2, 0.25, bx, 10.0, sz * 9.8, P.glass);
        }

        // Solid back-wall core collider ONLY (colonnade arcade in front remains 100% walkable!)
        pushSpecLocalAABB(colliders, spec, wallCx, wallCz, 16.0, 11.2);

        // 8 Syracuse limestone Doric columns framing the corner arcade (front face + side face)
        const innerX = sx * 12.2;
        const innerZ = sz * 10.4;
        const colCoords: [number, number][] = [
          [innerX, innerZ],
          [innerX + sx * 4.5, innerZ],
          [innerX + sx * 9.0, innerZ],
          [innerX + sx * 13.5, innerZ],
          [innerX, innerZ + sz * 4.2],
          [innerX, innerZ + sz * 8.4],
          [innerX, innerZ + sz * 12.6],
          [innerX + sx * 18.0, innerZ],
        ];
        for (const [cx, cz] of colCoords) {
          const base = new THREE.Mesh(colBaseGeo, P.basalt);
          base.position.set(cx, 0.45, cz);
          corner.add(base);
          const shaft = new THREE.Mesh(colGeo, P.limestone);
          shaft.position.set(cx, 3.05, cz);
          shaft.castShadow = cast;
          shaft.receiveShadow = true;
          corner.add(shaft);
          const cap = new THREE.Mesh(abacusGeo, P.limestone);
          cap.position.set(cx, 5.65, cz);
          corner.add(cap);

          pushSpecLocalCircle(circles, spec, cx, cz, 0.56);
        }

        // Diagonal corner lamp standard
        addBaroqueLamp(corner, P, sx * 11.0, 0.24, sz * 9.0);
        g.add(corner);
      }
    }

    root.add(g);
  }

  // ── 2. VIA GIUSEPPE GARIBALDI HERITAGE STREETLAMPS (Duomo -> Mazzini -> Porta Garibaldi)
  const garibaldiPts: [number, number][] = [
    [-55, 6],
    [-125, 22],
    [-195, 39],
    [-250, 52],
    [-345, 75],
    [-440, 98],
    [-540, 122],
    [-640, 147],
    [-740, 171],
    [-840, 196],
    [-935, 219],
  ];
  for (let i = 0; i < garibaldiPts.length; i++) {
    const [gx, gz] = garibaldiPts[i];
    const side = i % 2 === 0 ? 1 : -1;
    addBaroqueLamp(root, P, gx - 1.1 * side, 0.14, gz + 4.4 * side);
  }

  return root;
}
