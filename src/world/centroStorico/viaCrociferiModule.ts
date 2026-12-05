import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { STRUCTURE_BY_ID } from '../cataniaRegistry';
import { applySpecTransform, pushSpecLocalAABB, specLocalToWorld } from '../standaloneMount';
import { addBaroqueLamp, type CentroPalette } from './centroMaterials';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

/**
 * 1:1 UNESCO Via Crociferi Module (`1 world unit = 1 real meter`):
 *   - Arco di San Benedetto (passable overhead Baroque arch gallery bridging the street)
 *   - Chiesa e Badia di San Benedetto (stairway facade, wrought-iron grilles & nave)
 *   - Chiesa di San Francesco Borgia & Collegio dei Gesuiti (dual stairs, paired columns)
 *   - Chiesa di San Giuliano (Vaccarini's convex Baroque facade, dark basalt pilasters, octagonal dome)
 *   - Chiesa di San Camillo dei Mercedari (Baroque oval portal & dome)
 *   - Villa Cerami (monumental three-bay Baroque portal, staircase courtyard & wings)
 */
export function buildViaCrociferiModule(
  P: CentroPalette,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'centro-via-crociferi-module';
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

  // ── 0. Basolato lavico paving & stone curbs along Via Crociferi ─────────────
  const streetPts: [number, number][] = [
    [-201.6, -125],
    [-199.1, -187],
    [-198.0, -254],
    [-196.9, -319],
    [-194.2, -404],
    [-193.9, -466],
  ];
  for (let i = 0; i < streetPts.length - 1; i++) {
    const [ax, az] = streetPts[i];
    const [bx, bz] = streetPts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const yaw = Math.atan2(bx - ax, bz - az);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.06, len + 0.5), P.basolato);
    seg.position.set((ax + bx) * 0.5, 0.04, (az + bz) * 0.5);
    seg.rotation.y = yaw;
    seg.receiveShadow = true;
    root.add(seg);
  }
  for (let z = -110; z >= -445; z -= 34) {
    const t = (-z - 110) / 335;
    const cx = -201.4 + t * 7.5;
    addBaroqueLamp(root, P, cx + (z % 68 === 0 ? 3.8 : -3.8), 0.08, z);
  }

  // ── 1. ARCO DI SAN BENEDETTO (Passable Vaulted Bridge Spanning Via Crociferi)
  {
    const spec = STRUCTURE_BY_ID.arco_san_benedetto;
    const g = new THREE.Group();
    g.name = 'arco-di-san-benedetto';
    applySpecTransform(g, spec);

    // Side basalt/limestone piers OUTSIDE the 8.2m clear street lane (|x| >= 4.2m)
    for (const sx of [-5.1, 5.1]) {
      box(g, 1.8, 12.6, 12.0, sx, 6.3, 0, P.limestone, true);
      box(g, 2.0, 0.5, 12.4, sx, 7.2, 0, P.basalt);
      pushSpecLocalAABB(colliders, spec, sx, 0, 1.9, 12.2);
    }
    // Semicircular vaulted arch spanning high overhead (clear headroom >= 7.2 m)
    const archCurve = new THREE.Shape();
    archCurve.moveTo(-4.3, 0);
    archCurve.lineTo(-4.1, 0);
    archCurve.absarc(0, 0, 4.1, Math.PI, 0, true);
    archCurve.lineTo(4.3, 0);
    archCurve.lineTo(4.3, 5.6);
    archCurve.lineTo(-4.3, 5.6);
    archCurve.closePath();
    const archGeo = new THREE.ExtrudeGeometry(archCurve, { depth: 11.4, bevelEnabled: false, curveSegments: 18 });
    archGeo.translate(0, 0, -5.7);
    const archMesh = new THREE.Mesh(archGeo, P.limestone);
    archMesh.position.set(0, 5.8, 0);
    archMesh.castShadow = cast;
    archMesh.receiveShadow = true;
    g.add(archMesh);

    // Upper covered Benedictine passage gallery + Baroque windows & balustrade
    box(g, 12.0, 3.8, 11.8, 0, 13.2, 0, P.ivoryStucco, true);
    box(g, 12.4, 0.65, 12.4, 0, 15.3, 0, P.terracotta);
    for (const wx of [-2.4, 0, 2.4]) {
      box(g, 1.2, 2.1, 12.1, wx, 13.2, 0, P.glass);
      box(g, 1.5, 0.3, 12.3, wx, 14.35, 0, P.limestone);
    }
    root.add(g);
  }

  // ── 2. CHIESA E BADIA DI SAN BENEDETTO (West side, facing +X onto Via Crociferi)
  {
    const spec = STRUCTURE_BY_ID.chiesa_san_benedetto;
    const g = new THREE.Group();
    g.name = 'chiesa-san-benedetto';
    applySpecTransform(g, spec);

    box(g, 33.0, 19.5, 44.0, -2.2, 9.75, 0, P.ivoryStucco, true);
    box(g, 33.5, 1.4, 44.5, -2.2, 20.1, 0, P.terracotta);
    // Rich Baroque limestone facade facing +X (x = +14.3)
    box(g, 2.4, 21.5, 24.0, 14.8, 10.75, 0, P.limestone, true);
    box(g, 2.8, 3.2, 16.0, 15.0, 22.8, 0, P.limestone, true); // Upper broken pediment crown
    for (const pz of [-9.5, -4.8, 4.8, 9.5]) {
      box(g, 1.0, 18.0, 1.1, 16.1, 9.2, pz, P.basalt);
    }
    // Arched Baroque portal & wrought-iron grille stairway apron
    box(g, 1.4, 6.2, 4.4, 16.0, 3.1, 0, P.darkIron);
    box(g, 3.6, 0.7, 14.0, 16.8, 0.35, 0, P.limestone);
    // Oval dome rising over nave
    const domeDrum = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.8, 4.2, 14), P.ivoryStucco);
    domeDrum.position.set(1.0, 21.8, 0);
    g.add(domeDrum);
    const domeCupola = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      P.terracotta,
    );
    domeCupola.position.set(1.0, 23.9, 0);
    g.add(domeCupola);

    pushSpecLocalAABB(colliders, spec, -1.5, 0, 35.5, 45.0);
    root.add(g);
  }

  // ── 3. CHIESA DI SAN FRANCESCO BORGIA & COLLEGIO DEI GESUITI (West side) ────
  {
    const spec = STRUCTURE_BY_ID.san_francesco_borgia;
    const g = new THREE.Group();
    g.name = 'san-francesco-borgia';
    applySpecTransform(g, spec);

    // Jesuit church nave (north half) + Collegio cortile block (south half)
    box(g, 36.0, 20.5, 34.0, -2.0, 10.25, -18.0, P.ivoryStucco, true);
    box(g, 36.5, 1.5, 34.5, -2.0, 21.1, -18.0, P.terracotta);
    box(g, 35.0, 16.5, 36.0, -2.5, 8.25, 18.5, P.ochreStucco, true);
    box(g, 35.5, 1.1, 36.5, -2.5, 17.0, 18.5, P.terracotta);

    // Grand dual stairway facade facing +X onto Via Crociferi
    box(g, 2.8, 22.8, 26.0, 16.8, 11.4, -18.0, P.limestone, true);
    for (const pz of [-27.5, -23.0, -13.0, -8.5]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 11.5, 10), P.limestone);
      col.position.set(18.5, 7.2, pz);
      g.add(col);
    }
    // Triangular pediment & twin staircase landing
    box(g, 2.0, 3.0, 16.0, 17.2, 24.0, -18.0, P.limestone);
    box(g, 3.8, 1.6, 18.0, 18.4, 0.8, -18.0, P.limestone);

    pushSpecLocalAABB(colliders, spec, -1.0, 0, 38.5, 72.0);
    root.add(g);
  }

  // ── 4. CHIESA DI SAN GIULIANO (East side — Vaccarini Convex Baroque Facade & Octagonal Dome)
  {
    const spec = STRUCTURE_BY_ID.chiesa_san_giuliano;
    const g = new THREE.Group();
    g.name = 'chiesa-san-giuliano';
    applySpecTransform(g, spec);

    // Octagonal church body & lateral wings
    const body = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 17.0, 21.0, 8), P.ivoryStucco);
    body.position.set(1.5, 10.5, 0);
    body.castShadow = cast;
    body.receiveShadow = true;
    g.add(body);

    box(g, 32.0, 17.5, 42.0, 2.5, 8.75, 0, P.ivoryStucco, true);

    // Iconic Convex Bowing Limestone Facade facing -X toward Via Crociferi!
    const convexCurve = new THREE.Mesh(
      new THREE.CylinderGeometry(13.5, 13.5, 22.4, 18, 1, false, Math.PI * 1.18, Math.PI * 0.64),
      P.limestone,
    );
    convexCurve.position.set(-5.0, 11.2, 0);
    convexCurve.castShadow = cast;
    convexCurve.receiveShadow = true;
    g.add(convexCurve);

    // Dark basalt framing pilasters flanking convex portal
    for (const pz of [-9.0, -4.6, 4.6, 9.0]) {
      box(g, 1.2, 20.5, 1.2, -16.8 + Math.abs(pz) * 0.16, 10.4, pz, P.basalt);
    }
    box(g, 1.6, 6.2, 4.4, -18.0, 3.1, 0, P.darkIron);
    box(g, 3.2, 0.75, 13.0, -18.2, 0.38, 0, P.limestone);

    // Tall Octagonal Baroque Lantern Dome (~34 m)
    const octDrum = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.6, 6.8, 8), P.limestone);
    octDrum.position.set(1.5, 24.4, 0);
    octDrum.castShadow = cast;
    g.add(octDrum);
    const octCupola = new THREE.Mesh(new THREE.ConeGeometry(8.4, 6.2, 8), P.terracotta);
    octCupola.position.set(1.5, 30.8, 0);
    g.add(octCupola);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.0, 3.2, 8), P.limestone);
    lantern.position.set(1.5, 34.4, 0);
    g.add(lantern);

    pushSpecLocalAABB(colliders, spec, 0.5, 0, 36.5, 44.0);
    root.add(g);
  }

  // ── 5. CHIESA DI SAN CAMILLO DEI MERCEDARI (West side) ────────────────────
  {
    const spec = STRUCTURE_BY_ID.chiesa_san_camillo;
    const g = new THREE.Group();
    g.name = 'chiesa-san-camillo';
    applySpecTransform(g, spec);

    box(g, 30.0, 18.5, 40.0, -1.5, 9.25, 0, P.ivoryStucco, true);
    box(g, 30.5, 1.2, 40.5, -1.5, 19.0, 0, P.terracotta);
    box(g, 2.2, 20.2, 21.0, 14.2, 10.1, 0, P.limestone, true);
    for (const pz of [-6.5, -3.2, 3.2, 6.5]) {
      box(g, 0.85, 16.0, 0.85, 15.4, 8.4, pz, P.basalt);
    }
    box(g, 1.2, 5.4, 3.8, 15.3, 2.7, 0, P.darkIron);
    const camDome = new THREE.Mesh(
      new THREE.SphereGeometry(5.2, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      P.terracotta,
    );
    camDome.position.set(-1.5, 19.6, 0);
    g.add(camDome);

    pushSpecLocalAABB(colliders, spec, -1.0, 0, 33.0, 42.0);
    root.add(g);
  }

  // ── 6. VILLA CERAMI (Monumental Northern Termination of Via Crociferi) ─────
  {
    const spec = STRUCTURE_BY_ID.villa_cerami_crociferi;
    const g = new THREE.Group();
    g.name = 'villa-cerami-crociferi';
    applySpecTransform(g, spec);

    // Courtyard limestone paving (`passable` entrance)
    box(g, 44.0, 0.32, 40.0, 0, 0.16, 0, P.limestone);

    // South Baroque 3-Bay Portal Gate facing down Via Crociferi (z = +19.0) — central arch open!
    box(g, 12.0, 7.6, 2.2, -11.0, 3.8, 18.8, P.limestone, true);
    box(g, 12.0, 7.6, 2.2, 11.0, 3.8, 18.8, P.limestone, true);
    box(g, 14.0, 2.8, 2.6, 0, 8.8, 18.8, P.limestone, true); // Heraldic shield entablature above central gate
    box(g, 4.2, 2.0, 2.9, 0, 11.1, 18.8, P.basalt);
    pushSpecLocalAABB(colliders, spec, -11.0, 18.8, 12.0, 2.2);
    pushSpecLocalAABB(colliders, spec, 11.0, 18.8, 12.0, 2.2);

    // U-Shaped Aristocratic Villa Wings surrounding courtyard (walkable into courtyard!)
    box(g, 44.0, 13.5, 13.0, 0, 6.75, -13.5, P.baroquePink, true); // Main North Villa facade
    box(g, 44.6, 1.1, 13.6, 0, 14.0, -13.5, P.terracotta);
    box(g, 9.5, 11.0, 26.0, -17.5, 5.5, 4.0, P.ivoryStucco, true);
    box(g, 9.5, 11.0, 26.0, 17.5, 5.5, 4.0, P.ivoryStucco, true);

    // Balcony & twin staircase entrance to Piano Nobile
    box(g, 14.0, 1.4, 4.5, 0, 0.7, -5.8, P.limestone);
    box(g, 14.0, 0.9, 1.6, 0, 5.6, -6.6, P.limestone);

    pushSpecLocalAABB(colliders, spec, 0, -13.5, 44.0, 13.0);
    pushSpecLocalAABB(colliders, spec, -17.5, 4.0, 9.5, 26.0);
    pushSpecLocalAABB(colliders, spec, 17.5, 4.0, 9.5, 26.0);

    // Courtyard citrus trees
    const natureCollector = getActiveCityNatureCollector();
    const courtyardTrees: [number, number][] = [[-8.5, 2.5], [8.5, 2.5]];
    for (let ti = 0; ti < courtyardTrees.length; ti++) {
      const [tx, tz] = courtyardTrees[ti];
      const w = specLocalToWorld(tx, tz, spec);
      if (natureCollector) {
        natureCollector.addTreeByHeight('broadleaf', w.x, 0.2, w.z, 4.5, ti * 2.1, ti + 43, 0xd8f0c8);
      } else {
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.4, 6), P.trunk);
        tr.position.set(tx, 1.4, tz);
        g.add(tr);
        const cn = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 1), P.foliage);
        cn.position.set(tx, 3.1, tz);
        g.add(cn);
      }
      circles.push({ x: w.x, z: w.z, r: 0.4 });
    }

    root.add(g);
  }

  return root;
}
