import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { MONUMENT_METRICS, MONUMENT_ORIGINS } from './monumentsLayout';
import { applySpecTransform, pushSpecLocalBox } from '../standaloneMount';
import {
  addInstancedPalms,
  addInstancedPlazaLamps,
  StaticMeshBatcher,
  type MonumentMaterialPalette,
} from './monumentsMaterials';

/**
 * High-detail modular builder for Teatro Massimo Vincenzo Bellini (1890,
 * Andrea Scala & Carlo Sada) & Piazza Vincenzo Bellini.
 *
 * Features:
 * - Second Empire eclectic white Syracuse-limestone opera house
 * - Sweeping south entrance staircase & 5-arch carriage portico with wrought-iron gates
 * - Paired Corinthian columns, upper ceremonial loggia & "TEATRO MASSIMO BELLINI" frieze
 * - Classical sculptural pediment, allegorical urn balustrade, ribbed copper-patina dome & lantern
 * - Raised fly tower (torre scenica) & articulated side facades
 * - Pedestrian salon Piazza Vincenzo Bellini with two-tone lava/limestone paving, lamps & dehors
 */
export function buildTeatroMassimoModule(
  mats: MonumentMaterialPalette,
  colliders: AABB[],
  _circles: CircleCollider[],
  isSoftwareGl: boolean,
): THREE.Group {
  const origin = MONUMENT_ORIGINS.teatroMassimo;
  const spec = origin.spec;
  const m = MONUMENT_METRICS.teatro;
  const group = new THREE.Group();
  group.name = 'monument-teatro-massimo';
  applySpecTransform(group, spec);

  const batch = new StaticMeshBatcher();

  // 1. Two-tone basolato Piazza Vincenzo Bellini forecourt & raised marble podium
  batch.addBox(mats.twoToneSquare, m.plazaHalfW * 2, 0.22, m.plazaHalfD * 2, 0, -0.06, 0);

  // Sweeping south grand staircase (5 marble risers stepping from 0.16 up to 0.72)
  for (let s = 0; s < 5; s++) {
    const stepH = (m.plinthY - m.plazaY) / 5;
    const depth = 4.8 - s * 0.85;
    batch.addBox(
      mats.warmMarble,
      30.4 - s * 0.5,
      stepH,
      depth,
      0,
      m.plazaY + s * stepH,
      15.6 + depth * 0.5,
    );
  }
  // Raised travertine/limestone podium under the entire Opera House
  batch.addBox(mats.syracuseLimestone, 36.8, m.plinthY - m.plazaY, 37.0, 0, m.plazaY, -2.5);

  const yBase = m.plinthY;

  // 2. Main Second Empire Auditorium Body & Raised Fly Tower (Torre Scenica)
  batch.addBox(mats.syracuseLimestone, 32.8, 16.4, 31.0, 0, yBase, -2.8, true);
  // Rusticated base belt around main body
  batch.addBox(mats.warmMarble, 33.4, 5.2, 31.6, 0, yBase, -2.8);
  // Raised fly tower behind the dome
  batch.addBox(mats.syracuseLimestone, 24.4, 21.8, 14.5, 0, yBase, -11.4, true);
  batch.addBox(mats.terracottaRoof, 25.2, 1.35, 15.2, 0, yBase + 21.8, -11.4);

  // Articulated East & West Side Facades (pilasters, arched windows, cornice)
  for (const side of [-1, 1]) {
    for (let z = -14; z <= 10; z += 6.0) {
      // Pilaster strip
      batch.addBox(mats.warmMarble, 0.55, 15.8, 0.9, side * 16.65, yBase, z);
      // Ground & upper arched window bays
      batch.addBox(mats.warmWindowGlow, 0.35, 3.2, 2.0, side * 16.55, yBase + 1.6, z + 3.0);
      batch.addBox(mats.warmWindowGlow, 0.35, 3.8, 2.2, side * 16.55, yBase + 8.4, z + 3.0);
      batch.addBox(mats.warmMarble, 0.6, 0.45, 2.8, side * 16.68, yBase + 12.2, z + 3.0);
    }
    batch.addBox(mats.warmMarble, 1.1, 1.1, 32.2, side * 16.7, yBase + 16.0, -2.8);
  }

  // 3. Grand South Entrance Facade — 5-Arch Carriage Portico & Upper Corinthian Loggia
  // Portico main mass projecting south toward Piazza Vincenzo Bellini
  batch.addBox(mats.syracuseLimestone, 31.6, 16.8, 6.2, 0, yBase, 14.2, true);

  // 5 Deep Ground-Floor Carriage Arches with Ornate Wrought-Iron Gates & Upper Arched Loggia
  for (let i = -2; i <= 2; i++) {
    const ax = i * 5.6;
    // Ground-floor dark arch recess + wrought-iron grille bars
    batch.addBox(mats.darkBasalt, 3.6, 5.4, 1.1, ax, yBase, 17.0);
    batch.addBox(mats.wroughtIron, 3.4, 4.4, 0.16, ax, yBase, 17.42);
    // Decorative wrought-iron vertical spears inside each carriage arch
    for (let b = -1.2; b <= 1.21; b += 0.6) {
      batch.addBox(mats.wroughtIron, 0.08, 4.8, 0.12, ax + b, yBase, 17.48);
    }
    // Limestone arch keystone & molded lintel
    batch.addBox(mats.warmMarble, 4.2, 0.65, 0.65, ax, yBase + 5.35, 17.35);

    // Upper ceremonial loggia recessed arched bays (warm interior foyer glow)
    batch.addBox(mats.warmWindowGlow, 3.1, 5.6, 0.9, ax, yBase + 8.4, 17.05);
    batch.addBox(mats.warmMarble, 3.7, 0.48, 0.72, ax, yBase + 8.1, 17.4); // Balustrade sill
    batch.addBox(mats.warmMarble, 3.7, 0.55, 0.65, ax, yBase + 14.0, 17.35);
  }

  // Paired Fluted Corinthian Columns framing the ground portico & upper loggia
  for (let i = -2.5; i <= 2.51; i += 1.0) {
    const cx = i * 5.6;
    // Ground floor paired rusticated piers + columns
    batch.addBox(mats.warmMarble, 1.45, 6.4, 1.35, cx, yBase, 17.45);
    // Upper paired Corinthian columns
    batch.addCyl(mats.warmMarble, 0.36, 0.42, 6.8, cx - 0.38, yBase + 7.2, 17.75, 10);
    batch.addCyl(mats.warmMarble, 0.36, 0.42, 6.8, cx + 0.38, yBase + 7.2, 17.75, 10);
    // Capitals & plinth bases
    batch.addBox(mats.warmMarble, 1.45, 0.45, 1.15, cx, yBase + 6.95, 17.75);
    batch.addBox(mats.warmMarble, 1.5, 0.5, 1.2, cx, yBase + 13.95, 17.75);
  }

  // Mid-level entablature belt + readable "TEATRO MASSIMO BELLINI" frieze plaque
  batch.addBox(mats.warmMarble, 32.8, 0.95, 7.2, 0, yBase + 6.35, 14.5);
  batch.addBox(mats.teatroFriezeSign, 17.8, 1.65, 0.32, 0, yBase + 14.65, 17.65);

  // Grand crowning cornice, sculptural pediment & allegorical roof balustrade/urns
  batch.addBox(mats.warmMarble, 33.4, 1.25, 7.6, 0, yBase + 16.4, 14.6);

  // Classical triangular pediment centered over the 3 middle bays
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-11.8, 0);
  pedShape.lineTo(11.8, 0);
  pedShape.lineTo(0, 4.1);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 2.8, bevelEnabled: false });
  batch.add(pedGeo, mats.syracuseLimestone, 0, yBase + 17.55, 14.9, 0, 0, 0, true);
  // Golden bronze lyre / Apollo crest crowning the pediment apex
  batch.addCyl(mats.bronzeSculpture, 0.65, 0.9, 1.8, 0, yBase + 21.5, 16.3, 10);

  // Roof parapet urns & muse silhouettes flanking the pediment
  for (const ux of [-14.2, -10.8, 10.8, 14.2]) {
    batch.addBox(mats.warmMarble, 1.1, 1.4, 1.1, ux, yBase + 17.6, 17.2);
    batch.addCyl(mats.bronzeSculpture, 0.36, 0.28, 1.45, ux, yBase + 19.0, 17.2, 8);
  }

  // 4. Ribbed Copper-Patina Opera Dome & Classical Lantern
  const domeZ = 1.6;
  batch.addCyl(mats.syracuseLimestone, 8.6, 9.1, 3.6, 0, yBase + 16.3, domeZ, 18, true);
  batch.addCyl(mats.warmMarble, 9.15, 9.15, 0.55, 0, yBase + 19.8, domeZ, 18);
  const domeGeo = new THREE.SphereGeometry(8.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
  batch.add(domeGeo, mats.copperPatina, 0, yBase + 20.1, domeZ, 0, 0, 0, true);
  // 8 vertical sculptural dome ribs
  for (let r = 0; r < 8; r++) {
    const a = (r / 8) * Math.PI * 2;
    batch.addBox(
      mats.warmMarble,
      0.28,
      5.6,
      0.55,
      Math.cos(a) * 6.8,
      yBase + 20.5,
      domeZ + Math.sin(a) * 6.8,
      false,
      -a,
    );
  }
  // Open classical lantern cupola + finial
  batch.addCyl(mats.warmMarble, 1.85, 2.05, 2.8, 0, yBase + 28.2, domeZ, 12);
  const capGeo = new THREE.ConeGeometry(2.15, 1.9, 12);
  batch.add(capGeo, mats.copperPatina, 0, yBase + 31.8, domeZ);

  // 5. Piazza Vincenzo Bellini Pedestrian Salon (Benches, Stone Planters & Café Dehors)
  for (const [bx, bz] of [
    [-19.5, 23.0],
    [-12.0, 25.4],
    [12.0, 25.4],
    [19.5, 23.0],
  ] as [number, number][]) {
    batch.addBox(mats.warmMarble, 2.8, 0.54, 0.72, bx, m.plazaY, bz);
  }

  // Historic café parasols flanking the West and East corners of Piazza Bellini
  for (const [ux, uz] of [
    [-26.5, 21.5],
    [-22.0, 25.0],
    [22.0, 25.0],
    [26.5, 21.5],
  ] as [number, number][]) {
    batch.addCyl(mats.wroughtIron, 0.07, 0.09, 2.8, ux, m.plazaY, uz, 8);
    const paraGeo = new THREE.ConeGeometry(2.25, 0.7, 8);
    batch.add(paraGeo, mats.awningCream, ux, m.plazaY + 2.95, uz);
  }

  batch.flush(group, isSoftwareGl, 'teatro-massimo');

  // Instanced historic multi-globe lamps framing Piazza Vincenzo Bellini & the theater flanks
  addInstancedPlazaLamps(
    group,
    [
      [-15.5, m.plazaY, 22.8],
      [-6.5, m.plazaY, 24.8],
      [6.5, m.plazaY, 24.8],
      [15.5, m.plazaY, 22.8],
      [-24.5, m.plazaY, 12.0],
      [24.5, m.plazaY, 12.0],
      [-24.5, m.plazaY, -8.0],
      [24.5, m.plazaY, -8.0],
    ],
    mats.wroughtIron,
    mats.lampGlow,
    'teatro-massimo',
  );

  // Ornamental Mediterranean palms in limestone planters at the salon corners
  addInstancedPalms(
    group,
    [
      [-28.5, m.plazaY, 25.5, 0.95],
      [28.5, m.plazaY, 25.5, 0.95],
      [-28.5, m.plazaY, -23.0, 1.0],
      [28.5, m.plazaY, -23.0, 1.0],
    ],
    mats.palmBark,
    mats.foliageGreen,
    'teatro-massimo',
  );

  // Solid building collider for the Opera House body (keeping steps & Piazza Vincenzo Bellini completely open)
  pushSpecLocalBox(colliders, spec, {
    minX: -17.2,
    maxX: 17.2,
    minZ: -19.2,
    maxZ: 17.4,
  });

  return group;
}
