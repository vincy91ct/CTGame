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
 * High-detail modular builder for Castello Ursino (1239-1250, Riccardo da Lentini)
 * & Piazza Federico di Svevia.
 *
 * Features:
 * - Square Swabian lava-stone keep with walkable inner courtyard & pointed-arch loggia
 * - 4 cylindrical corner towers with flared "zampa d'elefante" battered bases & merlons
 * - 3 semicircular mid-wall bastions (West, East, South)
 * - North stone bridge across the sunken dry moat & 1669 Etna lava flow outcrops
 * - Gothic limestone portal crowned by the carved Swabian Eagle (Aquila Sveva) relief
 * - Piazza Federico di Svevia basolato paving, perimeter balustrade, lamps, palms & dehors
 */
export function buildCastelloUrsinoModule(
  mats: MonumentMaterialPalette,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): THREE.Group {
  const origin = MONUMENT_ORIGINS.castelloUrsino;
  const m = MONUMENT_METRICS.ursino;
  const group = new THREE.Group();
  group.name = 'monument-castello-ursino';
  group.position.set(origin.x, 0, origin.z);

  const batch = new StaticMeshBatcher();

  const pushAABB = (lx: number, lz: number, w: number, d: number) => {
    colliders.push({
      minX: origin.x + lx - w * 0.5,
      maxX: origin.x + lx + w * 0.5,
      minZ: origin.z + lz - d * 0.5,
      maxZ: origin.z + lz + d * 0.5,
    });
  };

  // 1. Piazza Federico di Svevia outer basolato apron (4 strips framing the sunken dry moat)
  const outerH = m.plazaHalfW; // 29
  const moatH = m.moatHalf; // 19.6
  const stripW = outerH - moatH; // 9.4
  batch.addBox(mats.basolatoPaving, outerH * 2, 0.22, stripW, 0, -0.06, -(moatH + stripW * 0.5));
  batch.addBox(mats.basolatoPaving, outerH * 2, 0.22, stripW, 0, -0.06, moatH + stripW * 0.5);
  batch.addBox(mats.basolatoPaving, stripW, 0.22, moatH * 2, -(moatH + stripW * 0.5), -0.06, 0);
  batch.addBox(mats.basolatoPaving, stripW, 0.22, moatH * 2, moatH + stripW * 0.5, -0.06, 0);

  // Sunken dry moat floor & battered lava retaining walls
  batch.addBox(mats.darkBasalt, moatH * 2 + 0.6, 0.2, moatH * 2 + 0.6, 0, m.moatY - 0.2, 0);
  const moatWallH = m.plazaY - m.moatY + 0.72;
  // Moat perimeter low parapet (with opening for North bridge)
  batch.addBox(mats.lavaAshlar, 16.4, moatWallH, 0.8, -11.4, m.moatY, -moatH);
  batch.addBox(mats.lavaAshlar, 16.4, moatWallH, 0.8, 11.4, m.moatY, -moatH);
  batch.addBox(mats.lavaAshlar, moatH * 2 + 0.8, moatWallH, 0.8, 0, m.moatY, moatH);
  batch.addBox(mats.lavaAshlar, 0.8, moatWallH, moatH * 2, -moatH, m.moatY, 0);
  batch.addBox(mats.lavaAshlar, 0.8, moatWallH, moatH * 2, moatH, m.moatY, 0);
  // White limestone coping cap along moat parapet
  batch.addBox(mats.syracuseLimestone, 16.6, 0.16, 0.96, -11.4, m.plazaY + 0.68, -moatH);
  batch.addBox(mats.syracuseLimestone, 16.6, 0.16, 0.96, 11.4, m.plazaY + 0.68, -moatH);
  batch.addBox(mats.syracuseLimestone, moatH * 2 + 1.0, 0.16, 0.96, 0, m.plazaY + 0.68, moatH);
  batch.addBox(mats.syracuseLimestone, 0.96, 0.16, moatH * 2, -moatH, m.plazaY + 0.68, 0);
  batch.addBox(mats.syracuseLimestone, 0.96, 0.16, moatH * 2, moatH, m.plazaY + 0.68, 0);

  // 1669 Etna volcanic lava-flow jagged outcrops inside the western & southern moat
  const lavaRocks: [number, number, number, number][] = [
    [-16.2, -5.5, 2.6, 1.4],
    [-16.8, 2.2, 3.1, 1.8],
    [-15.6, 9.8, 2.8, 1.6],
    [-14.8, 15.8, 3.0, 1.9],
    [-7.5, 16.4, 2.9, 1.6],
    [1.8, 16.7, 3.2, 1.8],
    [10.2, 16.2, 2.5, 1.5],
    [16.2, 11.4, 2.4, 1.3],
    [16.4, -7.2, 2.2, 1.2],
  ];
  for (let i = 0; i < lavaRocks.length; i++) {
    const [rx, rz, rad, h] = lavaRocks[i];
    const rockGeo = new THREE.DodecahedronGeometry(rad, 1);
    rockGeo.scale(1.15, h / rad, 0.95);
    batch.add(rockGeo, mats.lavaFlow1669, rx, m.moatY + h * 0.42, rz, i * 0.2, i * 0.9, 0);
  }

  // 2. Inner Swabian Keep Plinth & Walkable Courtyard Floor
  batch.addBox(mats.basolatoPaving, m.keepHalf * 2, m.courtyardY - m.moatY, m.keepHalf * 2, 0, m.moatY, 0);
  // Sloped battered plinth ("scarpa") around base of keep
  batch.addBox(mats.darkBasalt, m.keepHalf * 2 + 1.4, 2.1, m.keepHalf * 2 + 1.4, 0, m.moatY, 0);
  // Re-lay inner walkable courtyard basolato slab cleanly at courtyardY
  batch.addBox(mats.twoToneSquare, m.courtyardHalf * 2 + 0.6, 0.16, m.courtyardHalf * 2 + 0.6, 0, m.courtyardY - 0.16, 0);

  // 3. Four Massive Swabian Curtain Walls (Open North Portal into Courtyard!)
  const wallH = 14.6;
  const wallT = 3.2;
  const span = 24.4;
  const yWallBase = m.courtyardY;

  // South, West, East full curtain walls
  batch.addBox(mats.lavaAshlar, span, wallH, wallT, 0, yWallBase, 11.6, true);
  batch.addBox(mats.lavaAshlar, wallT, wallH, span, -11.6, yWallBase, 0, true);
  batch.addBox(mats.lavaAshlar, wallT, wallH, span, 11.6, yWallBase, 0, true);

  // North curtain wall split around the open Gothic entrance portal (clear opening 5.8m wide x 5.6m high)
  batch.addBox(mats.lavaAshlar, 9.3, wallH, wallT, -7.55, yWallBase, -11.6, true);
  batch.addBox(mats.lavaAshlar, 9.3, wallH, wallT, 7.55, yWallBase, -11.6, true);
  batch.addBox(mats.lavaAshlar, 6.2, wallH - 5.6, wallT, 0, yWallBase + 5.6, -11.6, true);

  // Horizontal Syracuse-limestone stringcourse belt & cornice along all 4 walls
  batch.addBox(mats.syracuseLimestone, span + 0.5, 0.35, wallT + 0.35, 0, yWallBase + 7.6, 11.6);
  batch.addBox(mats.syracuseLimestone, wallT + 0.35, 0.35, span + 0.5, -11.6, yWallBase + 7.6, 0);
  batch.addBox(mats.syracuseLimestone, wallT + 0.35, 0.35, span + 0.5, 11.6, yWallBase + 7.6, 0);
  batch.addBox(mats.syracuseLimestone, span + 0.5, 0.35, wallT + 0.35, 0, yWallBase + 7.6, -11.6);

  // Renaissance carved limestone mullioned windows (bifore) on upper story of all 4 curtain walls
  for (const wx of [-6.8, 0, 6.8]) {
    // South & North facades (skip center of North for Swabian Eagle edicola)
    if (wx !== 0) {
      batch.addBox(mats.syracuseLimestone, 2.3, 3.1, 0.36, wx, yWallBase + 9.2, -13.28);
      batch.addBox(mats.darkBasalt, 1.5, 2.3, 0.42, wx, yWallBase + 9.5, -13.3);
      batch.addBox(mats.syracuseLimestone, 0.24, 2.3, 0.46, wx, yWallBase + 9.5, -13.32);
    }
    batch.addBox(mats.syracuseLimestone, 2.3, 3.1, 0.36, wx, yWallBase + 9.2, 13.28);
    batch.addBox(mats.darkBasalt, 1.5, 2.3, 0.42, wx, yWallBase + 9.5, 13.3);
    batch.addBox(mats.syracuseLimestone, 0.24, 2.3, 0.46, wx, yWallBase + 9.5, 13.32);
  }
  for (const wz of [-6.2, 6.2]) {
    for (const side of [-1, 1]) {
      batch.addBox(mats.syracuseLimestone, 0.36, 3.1, 2.3, side * 13.28, yWallBase + 9.2, wz);
      batch.addBox(mats.darkBasalt, 0.42, 2.3, 1.5, side * 13.3, yWallBase + 9.5, wz);
      batch.addBox(mats.syracuseLimestone, 0.46, 2.3, 0.24, side * 13.32, yWallBase + 9.5, wz);
    }
  }

  // Battlements / Guelph merlons & stone cornice crowning all 4 curtain walls
  for (let i = -8.4; i <= 8.5; i += 2.8) {
    batch.addBox(mats.darkBasalt, 1.35, 1.25, 0.72, i, yWallBase + wallH, 12.8);
    batch.addBox(mats.darkBasalt, 1.35, 1.25, 0.72, i, yWallBase + wallH, -12.8);
    batch.addBox(mats.darkBasalt, 0.72, 1.25, 1.35, -12.8, yWallBase + wallH, i);
    batch.addBox(mats.darkBasalt, 0.72, 1.25, 1.35, 12.8, yWallBase + wallH, i);
  }

  // 4. North Entrance Gothic Portal, Carved Swabian Eagle Relief & Arched Stone Bridge
  // Limestone Gothic surround jambs & arch lintel
  batch.addBox(mats.syracuseLimestone, 0.95, 5.8, 3.7, -3.1, yWallBase, -11.6);
  batch.addBox(mats.syracuseLimestone, 0.95, 5.8, 3.7, 3.1, yWallBase, -11.6);
  batch.addBox(mats.syracuseLimestone, 7.2, 1.15, 3.8, 0, yWallBase + 5.5, -11.6);
  // Carved gabled niche housing the Swabian Eagle (Aquila Sveva) above the gate
  batch.addBox(mats.syracuseLimestone, 3.6, 3.8, 0.65, 0, yWallBase + 7.6, -13.45);
  batch.addBox(mats.swabianEaglePlaque, 2.7, 2.8, 0.25, 0, yWallBase + 8.05, -13.72);
  batch.addBox(mats.syracuseLimestone, 4.1, 0.42, 0.9, 0, yWallBase + 11.4, -13.52);

  // Walkable stone drawbridge spanning the northern moat (z: -20.2 .. -11.4)
  batch.addBox(mats.basolatoPaving, 6.2, 0.65, 8.8, 0, m.bridgeY - 0.65, -15.8);
  // Stone bridge supporting arches rising from the moat floor
  batch.addBox(mats.lavaAshlar, 5.8, 0.85, 1.4, 0, m.moatY, -13.5);
  batch.addBox(mats.lavaAshlar, 5.8, 0.85, 1.4, 0, m.moatY, -18.2);
  // Side bridge parapets & limestone caps
  batch.addBox(mats.lavaAshlar, 0.55, 1.05, 8.6, -2.9, m.bridgeY, -15.8);
  batch.addBox(mats.lavaAshlar, 0.55, 1.05, 8.6, 2.9, m.bridgeY, -15.8);
  batch.addBox(mats.syracuseLimestone, 0.68, 0.16, 8.7, -2.9, m.bridgeY + 1.05, -15.8);
  batch.addBox(mats.syracuseLimestone, 0.68, 0.16, 8.7, 2.9, m.bridgeY + 1.05, -15.8);

  // 5. Four Cylindrical Corner Towers with Flared "Zampa d'Elefante" Battered Bases
  const corners: [number, number][] = [
    [-12.6, -12.6],
    [12.6, -12.6],
    [-12.6, 12.6],
    [12.6, 12.6],
  ];
  for (const [tx, tz] of corners) {
    // Flared "zampa d'elefante" battered conical plinth grounded in moat
    batch.addCyl(mats.darkBasalt, 3.85, 4.95, 4.2, tx, m.moatY, tz, 16, true);
    // Main cylindrical lava-stone tower shaft
    batch.addCyl(mats.lavaAshlar, 3.55, 3.85, 15.8, tx, m.moatY + 4.1, tz, 16, true);
    // Limestone stringcourse collar
    batch.addCyl(mats.syracuseLimestone, 3.85, 3.85, 0.36, tx, m.moatY + 12.4, tz, 16);
    // Machicolation crown ring + parapet
    batch.addCyl(mats.darkBasalt, 4.05, 3.62, 1.45, tx, m.moatY + 19.8, tz, 16);
    batch.addCyl(mats.lavaAshlar, 4.08, 4.05, 1.1, tx, m.moatY + 21.2, tz, 16);
    circles.push({ x: origin.x + tx, z: origin.z + tz, r: 4.5 });
  }

  // 3 Semicircular Mid-Wall Bastions (West, East, South)
  for (const [mx, mz] of [
    [-13.4, 0],
    [13.4, 0],
    [0, 13.4],
  ] as [number, number][]) {
    batch.addCyl(mats.darkBasalt, 2.6, 3.25, 3.6, mx, m.moatY, mz, 14, true);
    batch.addCyl(mats.lavaAshlar, 2.38, 2.58, 12.8, mx, m.moatY + 3.5, mz, 14, true);
    batch.addCyl(mats.darkBasalt, 2.7, 2.45, 1.1, mx, m.moatY + 16.2, mz, 14);
    circles.push({ x: origin.x + mx, z: origin.z + mz, r: 2.9 });
  }

  // 6. Walkable Inner Swabian Courtyard Details (Inner Arcades, Stone Wellhead & Corner Stairs)
  // Ground-floor pointed arcade pilasters along South, West, and East courtyard faces
  for (let i = -6.0; i <= 6.1; i += 4.0) {
    batch.addBox(mats.syracuseLimestone, 0.72, 4.8, 0.72, i, yWallBase, 9.6);
    batch.addBox(mats.syracuseLimestone, 0.72, 4.8, 0.72, -9.6, yWallBase, i);
    batch.addBox(mats.syracuseLimestone, 0.72, 4.8, 0.72, 9.6, yWallBase, i);
  }
  batch.addBox(mats.syracuseLimestone, 19.6, 0.7, 0.9, 0, yWallBase + 4.8, 9.6);
  batch.addBox(mats.syracuseLimestone, 0.9, 0.7, 19.6, -9.6, yWallBase + 4.8, 0);
  batch.addBox(mats.syracuseLimestone, 0.9, 0.7, 19.6, 9.6, yWallBase + 4.8, 0);

  // Central medieval limestone & wrought-iron courtyard wellhead (Pozzo del Castello)
  batch.addCyl(mats.syracuseLimestone, 1.45, 1.55, 0.35, 0, yWallBase, 0, 12);
  batch.addCyl(mats.syracuseLimestone, 0.95, 1.0, 1.1, 0, yWallBase + 0.35, 0, 12);
  batch.addCyl(mats.darkBasalt, 0.74, 0.74, 0.1, 0, yWallBase + 1.38, 0, 12);
  batch.addBox(mats.wroughtIron, 0.1, 1.75, 0.1, -0.82, yWallBase + 1.42, 0);
  batch.addBox(mats.wroughtIron, 0.1, 1.75, 0.1, 0.82, yWallBase + 1.42, 0);
  batch.addBox(mats.wroughtIron, 1.85, 0.1, 0.12, 0, yWallBase + 3.12, 0);
  circles.push({ x: origin.x, z: origin.z, r: 1.7 });

  // 7. Piazza Federico di Svevia Furnishing (Stone Benches, Café Dehors Umbrellas, Lamps, Palms)
  for (const [bx, bz, ry] of [
    [-10.5, -24.5, 0],
    [10.5, -24.5, 0],
    [-24.2, -10.0, Math.PI / 2],
    [-24.2, 10.0, Math.PI / 2],
    [24.2, -10.0, Math.PI / 2],
    [24.2, 10.0, Math.PI / 2],
    [-10.5, 24.5, 0],
    [10.5, 24.5, 0],
  ] as [number, number, number][]) {
    batch.addBox(mats.syracuseLimestone, 2.6, 0.52, 0.68, bx, m.plazaY, bz, false, ry);
  }

  // Café dehors umbrellas on the northern corners of Piazza Federico di Svevia
  for (const [ux, uz] of [
    [-22.5, -23.5],
    [-17.2, -23.5],
    [17.2, -23.5],
    [22.5, -23.5],
  ] as [number, number][]) {
    batch.addCyl(mats.wroughtIron, 0.07, 0.08, 2.7, ux, m.plazaY, uz, 8);
    const canopyGeo = new THREE.ConeGeometry(2.1, 0.68, 8);
    batch.add(canopyGeo, mats.awningCream, ux, m.plazaY + 2.85, uz);
  }

  batch.flush(group, isSoftwareGl, 'ursino');

  // Instanced historic Catania streetlamps around Piazza Federico di Svevia + courtyard
  addInstancedPlazaLamps(
    group,
    [
      [-6.5, m.plazaY, -23.5],
      [6.5, m.plazaY, -23.5],
      [-23.5, m.plazaY, -16.0],
      [23.5, m.plazaY, -16.0],
      [-23.5, m.plazaY, 16.0],
      [23.5, m.plazaY, 16.0],
      [-12.0, m.plazaY, 23.5],
      [12.0, m.plazaY, 23.5],
      [-6.5, yWallBase, -6.5],
      [6.5, yWallBase, 6.5],
    ],
    mats.wroughtIron,
    mats.lampGlow,
    'ursino',
  );

  // Instanced Mediterranean palms framing the four square corners
  addInstancedPalms(
    group,
    [
      [-25.5, m.plazaY, -25.5, 1.05],
      [25.5, m.plazaY, -25.5, 1.0],
      [-25.5, m.plazaY, 25.5, 1.1],
      [25.5, m.plazaY, 25.5, 1.02],
    ],
    mats.palmBark,
    mats.foliageGreen,
    'ursino',
  );

  // Wall colliders (North portal stays completely open for walkable courtyard entry!)
  pushAABB(0, 11.6, span, wallT + 0.6);
  pushAABB(-11.6, 0, wallT + 0.6, span);
  pushAABB(11.6, 0, wallT + 0.6, span);
  pushAABB(-7.55, -11.6, 9.3, wallT + 0.6);
  pushAABB(7.55, -11.6, 9.3, wallT + 0.6);

  return group;
}
