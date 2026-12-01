import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { MONUMENT_METRICS, MONUMENT_ORIGINS } from './monumentsLayout';
import {
  addInstancedPalms,
  addInstancedPlazaLamps,
  StaticMeshBatcher,
  type MonumentMaterialPalette,
} from './monumentsMaterials';

/**
 * High-detail modular builder for Porta Garibaldi ("Il Fortino", 1768,
 * Stefano Ittar & Francesco Battaglia) & Piazza Palestro.
 *
 * Features:
 * - Authentic Catania zebra bichromy (alternating dark volcanic lava stone &
 *   bright white Syracuse limestone horizontal courses)
 * - Open, drivable & walkable central triumphal arch (9.6 m wide x 8.4 m high)
 *   so Via Giuseppe Garibaldi passes directly under the arch into Piazza Palestro
 * - Flanking zebra-striped side wings with arched niches & baroque scrolls
 * - Grand upper attic with double-sided ornate Roman-numeral clock dial,
 *   flanking sculpted military trophies & winged angels
 * - Crowning Phoenix sculpture & readable "MELIOR DE CINERE SURGO" inscription
 * - Piazza Palestro landscaped side garden beds, palms, benches & wrought-iron lamps
 */
export function buildPortaGaribaldiModule(
  mats: MonumentMaterialPalette,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): THREE.Group {
  const origin = MONUMENT_ORIGINS.portaGaribaldi;
  const m = MONUMENT_METRICS.portaGaribaldi;
  const root = new THREE.Group();
  root.name = 'monument-porta-garibaldi';

  // Sub-group aligned to Via Garibaldi centerline for the Triumphal Arch itself
  const archGroup = new THREE.Group();
  archGroup.position.set(origin.x, 0, origin.z);
  archGroup.rotation.y = origin.yaw;
  root.add(archGroup);

  const archBatch = new StaticMeshBatcher();

  const halfOpen = m.archHalfWidth; // 4.8m -> 9.6m clear central arch span along local Z
  const clearH = m.archClearHeight; // 8.4m clear height
  const depth = m.archDepth; // 5.4m thickness along local X (East-West road direction)

  // 1. Two Massive Zebra-Striped Triumphal Piers (North & South of the open carriageway)
  const pierW = 3.2; // width along Z
  const pierZ = halfOpen + pierW * 0.5; // +/- 6.4m
  for (const side of [-1, 1]) {
    const pz = side * pierZ;
    // Lava-stone rusticated plinth protecting pier base
    archBatch.addBox(mats.darkBasalt, depth + 0.6, 1.35, pierW + 0.5, 0, 0.04, pz);
    // Main zebra-striped pier shaft (lava & Syracuse limestone courses)
    archBatch.addBox(mats.zebraBichromy, depth, clearH + 1.2, pierW, 0, 1.35, pz, true);
    // Paired classical white-limestone pilasters on both East & West facades
    for (const face of [-1, 1]) {
      archBatch.addBox(mats.syracuseLimestone, 0.55, clearH + 0.8, 0.72, face * (depth * 0.5 + 0.15), 1.35, pz - 1.05);
      archBatch.addBox(mats.syracuseLimestone, 0.55, clearH + 0.8, 0.72, face * (depth * 0.5 + 0.15), 1.35, pz + 1.05);
      // Decorative carved niche inside pier face
      archBatch.addBox(mats.darkBasalt, 0.32, 3.2, 1.15, face * (depth * 0.5 + 0.08), 2.8, pz);
      archBatch.addBox(mats.warmMarble, 0.42, 0.35, 1.45, face * (depth * 0.5 + 0.12), 2.55, pz);
    }

    // Flanking Lower Zebra Side Wings (creating the iconic triumphal silhouette)
    const wingW = 3.6;
    const wingZ = side * (halfOpen + pierW + wingW * 0.5); // +/- 9.8m
    archBatch.addBox(mats.darkBasalt, depth - 0.8, 1.1, wingW + 0.3, 0, 0.04, wingZ);
    archBatch.addBox(mats.zebraBichromy, depth - 1.1, 6.4, wingW, 0, 1.1, wingZ, true);
    archBatch.addBox(mats.syracuseLimestone, depth - 0.6, 0.65, wingW + 0.4, 0, 7.5, wingZ);
    // Baroque scroll volute & sculptural trophy urn atop each side wing
    archBatch.addBox(mats.warmMarble, 1.6, 1.4, 1.4, 0, 8.15, wingZ - side * 0.6);
    archBatch.addCyl(mats.bronzeSculpture, 0.42, 0.32, 1.35, 0, 9.55, wingZ - side * 0.6, 8);
    // Side pedestrian apron plinth under each pier/wing
    archBatch.addBox(mats.basolatoPaving, depth + 2.4, 0.18, pierW + wingW + 1.4, 0, 0.04, side * (halfOpen + (pierW + wingW) * 0.5 + 0.3));
  }

  // 2. Sculpted Triumphal Arch Bridge & Smooth Semicircular Archivolt Spandrel (100% clear below y = 8.4m!)
  const archR = halfOpen; // 4.8m radius, springing from y = 3.6m -> crown at y = 8.4m
  const springY = clearH - archR; // 3.6m
  const spandrelTopH = archR + 2.55; // reaches y = 10.95m right under main entablature

  // True semicircular triumphal arch spandrel extruded cleanly along local X (East-West)
  const spandrelShape = new THREE.Shape();
  spandrelShape.moveTo(-halfOpen, 0);
  spandrelShape.lineTo(-halfOpen, spandrelTopH);
  spandrelShape.lineTo(halfOpen, spandrelTopH);
  spandrelShape.lineTo(halfOpen, 0);
  spandrelShape.absarc(0, 0, archR, 0, Math.PI, false);
  spandrelShape.closePath();

  const spandrelGeo = new THREE.ExtrudeGeometry(spandrelShape, {
    depth,
    bevelEnabled: false,
    curveSegments: 24,
  });
  // ExtrudeGeometry builds in XY and extrudes along +Z; center along Z then rotate Y so shape lies in ZY and thickness spans X
  spandrelGeo.translate(0, 0, -depth * 0.5);
  spandrelGeo.rotateY(Math.PI / 2);
  archBatch.add(spandrelGeo, mats.zebraBichromy, 0, springY, 0, 0, 0, 0, true);

  // Crisp projecting white Syracuse-limestone archivolt molding & carved keystone on both East & West faces
  for (const face of [-1, 1]) {
    const fx = face * (depth * 0.5 + 0.08);
    const archivoltGeo = new THREE.TorusGeometry(archR + 0.14, 0.24, 8, 24, Math.PI);
    archivoltGeo.rotateY(Math.PI / 2);
    archBatch.add(archivoltGeo, mats.syracuseLimestone, fx, springY, 0);
    // Projecting springer imposts on inner pier faces
    archBatch.addBox(mats.syracuseLimestone, depth + 0.5, 0.42, 0.72, 0, springY - 0.22, -halfOpen - 0.12);
    archBatch.addBox(mats.syracuseLimestone, depth + 0.5, 0.42, 0.72, 0, springY - 0.22, halfOpen + 0.12);
    // Carved keystone at arch apex
    archBatch.addBox(mats.warmMarble, 0.68, 1.35, 0.95, face * (depth * 0.5 + 0.22), clearH - 0.1, 0);
  }

  // Grand Projecting Classical Entablature & Cornice
  archBatch.addBox(mats.syracuseLimestone, depth + 1.25, 1.05, (halfOpen + pierW) * 2 + 1.4, 0, clearH + 2.55, 0, true);
  archBatch.addBox(mats.warmMarble, depth + 1.55, 0.45, (halfOpen + pierW) * 2 + 1.8, 0, clearH + 3.55, 0);

  // 3. Upper Baroque Attic: Double-Sided Ornate Clock, Motto Scroll, Trophies & Crowning Phoenix
  const yAttic = clearH + 4.0; // 12.4m
  // Central zebra attic mass
  archBatch.addBox(mats.zebraBichromy, depth - 0.8, 5.2, 8.6, 0, yAttic, 0, true);
  // Flanking white-limestone baroque volute buttresses
  for (const side of [-1, 1]) {
    archBatch.addBox(mats.syracuseLimestone, depth - 1.4, 3.8, 2.2, 0, yAttic, side * 5.2);
    // Winged angel / baroque trophy statues perched atop the outer piers
    archBatch.addBox(mats.warmMarble, 1.2, 1.6, 1.2, 0, yAttic + 0.2, side * 6.8);
    archBatch.addCyl(mats.warmMarble, 0.35, 0.5, 2.1, 0, yAttic + 1.8, side * 6.8, 8);
  }

  // Double-sided un-mirrored Roman-numeral Clock Dial & "MELIOR DE CINERE SURGO" Motto Plaque (East & West faces)
  for (const face of [-1, 1]) {
    const fx = face * ((depth - 0.8) * 0.5 + 0.12);
    // Bronze clock housing bezel
    const bezelGeo = new THREE.CylinderGeometry(1.74, 1.74, 0.24, 24);
    archBatch.add(bezelGeo, mats.bronzeSculpture, fx, yAttic + 2.65, 0, 0, 0, Math.PI / 2);
    // Crisp outward-facing circular clock dial (proper UVs so XII is top and III is right from both sides)
    const dialGeo = new THREE.CircleGeometry(1.62, 24);
    archBatch.add(dialGeo, mats.portaGaribaldiClock, fx + face * 0.14, yAttic + 2.65, 0, 0, face * (Math.PI / 2), 0);
    // Motto inscription scroll right above the main cornice
    archBatch.addBox(mats.portaGaribaldiMotto, 0.22, 0.85, 5.8, fx + face * 0.1, yAttic + 0.12, 0);
  }

  // Crowning Broken Pediment + Sculpted Phoenix Rising from Flames
  archBatch.addBox(mats.syracuseLimestone, depth - 0.2, 0.72, 9.6, 0, yAttic + 5.15, 0);
  const crownPed = new THREE.ConeGeometry(3.2, 2.1, 4);
  crownPed.rotateY(Math.PI / 4);
  crownPed.scale(0.65, 1.0, 1.45);
  archBatch.add(crownPed, mats.syracuseLimestone, 0, yAttic + 6.75, 0);
  // Phoenix sculpture crest (body + outstretched wings in warm marble & bronze)
  archBatch.addCyl(mats.bronzeSculpture, 0.32, 0.55, 1.65, 0, yAttic + 7.45, 0, 8);
  archBatch.addBox(mats.bronzeSculpture, 0.32, 0.95, 2.8, 0, yAttic + 8.05, 0);

  archBatch.flush(archGroup, isSoftwareGl, 'porta-garibaldi-arch');

  // 4. Piazza Palestro Forecourt Gardens (West of Via Plebiscito, flanking Via Palermo cleanly)
  const palestroGroup = new THREE.Group();
  palestroGroup.name = 'monument-piazza-palestro';
  root.add(palestroGroup);
  const pBatch = new StaticMeshBatcher();

  const gx = m.palestroGardenCenterX; // -434
  const gz = m.palestroGardenCenterZ; // -74
  // North & South landscaped lava-curb garden islands (leaving central Via Palermo open!)
  for (const side of [-1, 1]) {
    const iz = gz + side * 12.6;
    pBatch.addBox(mats.basolatoPaving, 30.0, 0.2, 11.4, gx, 0.04, iz);
    pBatch.addBox(mats.lavaAshlar, 27.0, 0.45, 8.6, gx, 0.24, iz);
    pBatch.addBox(mats.foliageGreen, 25.6, 0.16, 7.2, gx, 0.62, iz);
    // Limestone benches facing the square
    pBatch.addBox(mats.syracuseLimestone, 2.6, 0.5, 0.65, gx - 6.5, 0.24, iz - side * 4.9);
    pBatch.addBox(mats.syracuseLimestone, 2.6, 0.5, 0.65, gx + 6.5, 0.24, iz - side * 4.9);
    // Low garden perimeter collider (keeps cars off the flowerbeds while leaving roads wide open)
    colliders.push({
      minX: gx - 13.5,
      maxX: gx + 13.5,
      minZ: iz - 4.3,
      maxZ: iz + 4.3,
    });
  }

  pBatch.flush(palestroGroup, isSoftwareGl, 'piazza-palestro');

  // Instanced Mediterranean palms in Piazza Palestro garden islands
  addInstancedPalms(
    palestroGroup,
    [
      [gx - 9.5, 0.68, gz - 12.6, 1.08],
      [gx, 0.68, gz - 12.6, 1.15],
      [gx + 9.5, 0.68, gz - 12.6, 1.02],
      [gx - 9.5, 0.68, gz + 12.6, 1.05],
      [gx, 0.68, gz + 12.6, 1.12],
      [gx + 9.5, 0.68, gz + 12.6, 1.0],
    ],
    mats.palmBark,
    mats.foliageGreen,
    'piazza-palestro',
  );

  // Instanced historic streetlamps flanking Porta Garibaldi pier aprons & Piazza Palestro (strictly clear of roadway)
  addInstancedPlazaLamps(
    palestroGroup,
    [
      [origin.x + 6.2, 0.22, origin.z - 8.6],
      [origin.x + 6.2, 0.22, origin.z + 8.6],
      [origin.x - 5.2, 0.22, origin.z - 9.4],
      [origin.x - 5.2, 0.22, origin.z + 9.4],
      [gx - 12.5, 0.24, gz - 7.6],
      [gx + 12.5, 0.24, gz - 7.6],
      [gx - 12.5, 0.24, gz + 7.6],
      [gx + 12.5, 0.24, gz + 7.6],
    ],
    mats.wroughtIron,
    mats.lampGlow,
    'piazza-palestro',
  );

  // Colliders strictly on the two flanking arch piers/wings (central 9.6m arch stays 100% open!)
  const cosY = Math.cos(origin.yaw);
  const sinY = Math.sin(origin.yaw);
  for (const side of [-1, 1]) {
    const localZ = side * (halfOpen + (pierW + 3.6) * 0.5);
    const wx = origin.x - localZ * sinY;
    const wz = origin.z + localZ * cosY;
    circles.push({ x: wx, z: wz, r: 3.1 });
    colliders.push({
      minX: wx - 2.9,
      maxX: wx + 2.9,
      minZ: wz - 3.3,
      maxZ: wz + 3.3,
    });
  }

  return root;
}
