import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { STRUCTURE_BY_ID } from '../cataniaRegistry';
import { applySpecTransform, pushSpecLocalAABB } from '../standaloneMount';
import { addBaroqueLamp, type CentroPalette } from './centroMaterials';

/**
 * 1:1 Via Vittorio Emanuele II Monumental Heritage Module:
 *   - Piazza San Francesco d'Assisi & Gravina Cruyllas (west of Duomo)
 *   - Palazzo Valle (Vaccarini Baroque palazzo)
 *   - Piazza San Placido (concave Baroque facade) & Palazzo Platamone (Palazzo della Cultura)
 *   - Palazzo Biscari (~76 m × 42 m aristocratic wing above 16th-century Mura di Carlo V)
 *   - Convitto Nazionale Mario Cutelli (Neoclassical square palace with circular courtyard)
 */
export function buildViaVittorioEmanueleModule(
  P: CentroPalette,
  colliders: AABB[],
  _circles: CircleCollider[],
  isSoftwareGl = false,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'centro-via-vittorio-emanuele-module';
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

  // ── 1. CHIESA DI SAN FRANCESCO D'ASSISI & GRAVINA CRUYLLAS ────────────────
  {
    const spec = STRUCTURE_BY_ID.san_francesco_assisi;
    const g = new THREE.Group();
    g.name = 'san-francesco-assisi';
    applySpecTransform(g, spec);

    box(g, 41.0, 17.5, 31.0, 0, 8.75, 0, P.ivoryStucco, true);
    box(g, 41.8, 1.3, 31.8, 0, 18.1, 0, P.terracotta);
    // East limestone church facade facing Piazza San Francesco d'Assisi (+X)
    box(g, 2.2, 20.5, 22.0, 20.2, 10.25, 0, P.limestone, true);
    for (const pz of [-8.0, -4.0, 4.0, 8.0]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 10.5, 10), P.limestone);
      col.position.set(21.4, 6.2, pz);
      g.add(col);
    }
    box(g, 1.8, 2.8, 13.0, 20.4, 21.5, 0, P.limestone);
    box(g, 3.8, 0.65, 16.0, 22.2, 0.32, 0, P.limestone);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5.6, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), P.terracotta);
    dome.position.set(-2.0, 18.6, 0);
    g.add(dome);

    pushSpecLocalAABB(colliders, spec, 0, 0, 42.0, 32.0);
    root.add(g);
  }

  // Street apron for Piazza San Francesco d'Assisi
  const sfApron = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 0.08, 20), P.basolato);
  sfApron.position.set(-215, 0.05, -65);
  sfApron.receiveShadow = true;
  root.add(sfApron);
  addBaroqueLamp(root, P, -206, 0.08, -56);
  addBaroqueLamp(root, P, -221, 0.08, -76);

  // ── 2. PALAZZO VALLE (Vaccarini Baroque palazzo on Via Vittorio Emanuele) ─
  {
    const spec = STRUCTURE_BY_ID.palazzo_valle;
    const g = new THREE.Group();
    g.name = 'palazzo-valle';
    applySpecTransform(g, spec);

    box(g, 36.5, 19.0, 22.5, 0, 9.5, 0, P.ivoryStucco, true);
    box(g, 37.2, 1.0, 23.2, 0, 19.5, 0, P.terracotta);
    // Basalt rusticated base + limestone corner quoins + Baroque balconies facing +Z street
    box(g, 36.8, 4.4, 0.8, 0, 2.2, 11.4, P.basalt);
    for (const bx of [-12.0, -4.0, 4.0, 12.0]) {
      box(g, 3.2, 0.35, 1.35, bx, 8.8, 11.9, P.limestone);
      box(g, 3.0, 1.0, 0.14, bx, 9.5, 12.5, P.darkIron);
      box(g, 2.6, 2.2, 0.25, bx, 10.1, 11.4, P.glass);
    }
    // Central grand portal
    box(g, 4.2, 5.0, 1.2, 0, 2.5, 11.5, P.limestone);

    pushSpecLocalAABB(colliders, spec, 0, 0, 37.0, 23.0);
    root.add(g);
  }

  // ── 3. PIAZZA SAN PLACIDO — CHIESA DI SAN PLACIDO (Concave Baroque Facade)
  {
    const spec = STRUCTURE_BY_ID.chiesa_san_placido;
    const g = new THREE.Group();
    g.name = 'chiesa-san-placido';
    applySpecTransform(g, spec);

    box(g, 23.0, 18.8, 31.0, 1.2, 9.4, 0, P.ivoryStucco, true);
    box(g, 23.6, 1.2, 31.6, 1.2, 19.4, 0, P.terracotta);

    // Concave Syracuse limestone Baroque facade facing -X onto Piazza San Placido
    box(g, 2.4, 21.0, 9.0, -10.8, 10.5, -9.2, P.limestone, true);
    box(g, 2.4, 21.0, 9.0, -10.8, 10.5, 9.2, P.limestone, true);
    box(g, 2.2, 22.2, 11.0, -9.2, 11.1, 0, P.limestone, true); // Recessed central concave bay
    box(g, 2.6, 3.4, 4.2, -10.4, 23.0, 0, P.limestone); // Central bell-gable belfry
    for (const pz of [-5.5, -2.5, 2.5, 5.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 9.5, 10), P.limestone);
      col.position.set(-10.8, 5.4, pz);
      g.add(col);
    }
    box(g, 3.0, 0.55, 14.0, -11.4, 0.28, 0, P.limestone);

    pushSpecLocalAABB(colliders, spec, 0.5, 0, 24.5, 32.0);
    root.add(g);
  }

  // ── 4. PALAZZO PLATAMONE (Palazzo della Cultura overlooking Piazza San Placido)
  {
    const spec = STRUCTURE_BY_ID.palazzo_platamone;
    const g = new THREE.Group();
    g.name = 'palazzo-platamone';
    applySpecTransform(g, spec);

    box(g, 38.5, 17.5, 16.5, 0, 8.75, 0, P.ochreStucco, true);
    box(g, 39.2, 1.0, 17.2, 0, 18.0, 0, P.terracotta);
    // Loggia arcade terrace + limestone pilasters
    box(g, 38.8, 0.9, 17.0, 0, 6.4, 0, P.limestone);
    for (let bx = -15.0; bx <= 15.0; bx += 6.0) {
      box(g, 1.2, 16.8, 1.0, bx, 8.5, -8.3, P.limestone);
      box(g, 2.8, 2.4, 0.3, bx, 10.4, -8.3, P.glass);
    }

    pushSpecLocalAABB(colliders, spec, 0, 0, 39.0, 17.0);
    root.add(g);
  }

  // Piazza San Placido stone plaza & lamps
  const spSlab = new THREE.Mesh(new THREE.BoxGeometry(20, 0.08, 42), P.basolato);
  spSlab.position.set(227, 0.05, -76);
  spSlab.rotation.y = 0.14;
  spSlab.receiveShadow = true;
  root.add(spSlab);
  addBaroqueLamp(root, P, 222, 0.08, -62);
  addBaroqueLamp(root, P, 232, 0.08, -88);

  // ── 5. PALAZZO BISCARI (~76 m × 42 m Grand Baroque Palace on Mura di Carlo V)
  {
    const spec = STRUCTURE_BY_ID.palazzo_biscari;
    const g = new THREE.Group();
    g.name = 'palazzo-biscari';
    applySpecTransform(g, spec);

    // 16th-century Charles V dark volcanic stone bastion wall plinth along southern/seaward face (+Z)
    box(g, 75.0, 6.2, 41.0, 0, 3.1, 0, P.basalt, true);
    box(g, 75.6, 0.75, 41.6, 0, 6.45, 0, P.limestone);

    // 4-wing aristocratic Baroque palazzo enclosing open central courtyard (lightwell)
    box(g, 73.5, 16.5, 12.5, 0, 14.5, 13.5, P.ochreStucco, true);  // Iconic seaward Gallery wing (+Z)
    box(g, 73.5, 15.0, 11.5, 0, 13.8, -13.5, P.ivoryStucco, true); // North street wing
    box(g, 13.0, 15.0, 26.0, -30.2, 13.8, 0, P.ivoryStucco, true); // West wing
    box(g, 13.0, 15.0, 26.0, 30.2, 13.8, 0, P.ivoryStucco, true);  // East wing

    // Terracotta roofs
    box(g, 74.2, 1.2, 13.2, 0, 23.2, 13.5, P.terracotta);
    box(g, 74.2, 1.1, 12.2, 0, 21.8, -13.5, P.terracotta);
    box(g, 13.6, 1.1, 26.5, -30.2, 21.8, 0, P.terracotta);
    box(g, 13.6, 1.1, 26.5, 30.2, 21.8, 0, P.terracotta);

    // Iconic Rococo Sculpted White Limestone Window Surrounds & Projecting Salone Balcony facing Via Dusmet (+Z)
    for (let wx = -28; wx <= 28; wx += 7.0) {
      box(g, 3.2, 4.4, 0.8, wx, 15.0, 19.9, P.limestone);
      box(g, 2.2, 3.2, 0.4, wx, 15.0, 20.2, P.glass);
      box(g, 3.8, 0.9, 1.2, wx, 17.5, 20.1, P.limestone);
      box(g, 4.2, 0.4, 1.6, wx, 12.5, 20.5, P.limestone);
      box(g, 4.0, 1.0, 0.16, wx, 13.2, 21.2, P.darkIron);
    }
    // Curved central royal Salone balcony projecting over Via Museo Biscari
    const saloneBalc = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.55, 16, 1, false, -Math.PI * 0.5, Math.PI), P.limestone);
    saloneBalc.position.set(0, 12.5, 19.8);
    g.add(saloneBalc);

    pushSpecLocalAABB(colliders, spec, 0, 0, 74.5, 40.5);
    root.add(g);
  }

  // ── 6. CONVITTO NAZIONALE MARIO CUTELLI (Neoclassical Palace & Cortile) ─────
  {
    const spec = STRUCTURE_BY_ID.convitto_cutelli;
    const g = new THREE.Group();
    g.name = 'convitto-cutelli';
    applySpecTransform(g, spec);

    // 4-wing symmetrical Neoclassical quadrangle around walkable/open courtyard
    box(g, 40.5, 15.5, 10.5, 0, 7.75, -14.8, P.ivoryStucco, true);
    box(g, 40.5, 15.5, 10.5, 0, 7.75, 14.8, P.ivoryStucco, true);
    box(g, 10.5, 15.5, 20.0, -15.0, 7.75, 0, P.ivoryStucco, true);
    box(g, 10.5, 15.5, 20.0, 15.0, 7.75, 0, P.ivoryStucco, true);
    box(g, 41.2, 1.0, 11.2, 0, 16.0, -14.8, P.terracotta);
    box(g, 41.2, 1.0, 11.2, 0, 16.0, 14.8, P.terracotta);
    box(g, 11.2, 1.0, 20.6, -15.0, 16.0, 0, P.terracotta);
    box(g, 11.2, 1.0, 20.6, 15.0, 16.0, 0, P.terracotta);

    // Giant-order Tuscan portico pediment facing north onto Via Vittorio Emanuele II (-Z)
    box(g, 16.0, 17.5, 1.6, 0, 8.75, -20.2, P.limestone, true);
    for (const cx of [-5.5, -2.0, 2.0, 5.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 12.0, 10), P.limestone);
      col.position.set(cx, 6.2, -21.2);
      g.add(col);
    }

    pushSpecLocalAABB(colliders, spec, 0, 0, 41.0, 41.0);
    root.add(g);
  }

  return root;
}
