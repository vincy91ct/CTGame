import * as THREE from 'three';
import type { AABB, CircleCollider, CityBlock } from '../City';

export type Span = [number, number];

export interface StreetNS {
  x: number;
  w: number;
  name: string;
  spans?: Span[];
}

export interface StreetEW {
  z: number;
  w: number;
  name: string;
  xs?: Span[];
}

export const VILLA_BELLINI_NS_STREETS: StreetNS[] = [
  { x: -55, w: 4.5, name: 'Via Sant\'Euplio', spans: [[-373, -245]] },
  { x: 36, w: 4.5, name: 'Via Umberto I (prosecuzione est)', spans: [[-373, -245]] },
];

export const VILLA_BELLINI_EW_STREETS: StreetEW[] = [
  { z: -280, w: 6, name: 'Via Umberto I', xs: [[-100, 100]] },
  { z: -370, w: 6, name: 'Viale Regina Margherita', xs: [[-100, 100]] },
];

export const VILLA_BELLINI_BLOCKS: CityBlock[] = [
  // Fascia tra Piazza Stesicoro (z = -245) e Via Umberto I (z = -277)
  { x: -78.625, z: -261, w: 42.75, d: 32, type: 'buildings', name: 'Montevergine / Cibali Sud' },
  { x: -28.625, z: -261, w: 48.25, d: 32, type: 'historic-buildings', style: 'lots', name: 'Via Etnea / Via Sant\'Euplio' },
  { x: 19.125, z: -261, w: 29.25, d: 32, type: 'historic-buildings', style: 'lots', name: 'Palazzi Via Etnea Est' },
  { x: 69.125, z: -261, w: 61.75, d: 32, type: 'buildings', name: 'Quartiere Umberto Sud' },

  // Fascia tra Via Umberto I (z = -283) e Viale Regina Margherita (z = -367)
  { x: -78.625, z: -325, w: 42.75, d: 84, type: 'buildings', name: 'Borgo / Via Caronda Ovest' },
  { x: -28.625, z: -325, w: 48.25, d: 84, type: 'park', style: 'bare', name: 'Giardino Bellini (Villa Bellini)' },
  { x: 19.125, z: -325, w: 29.25, d: 84, type: 'historic-buildings', style: 'lots', name: 'Via Etnea / Villa Bellini Est' },
  { x: 69.125, z: -325, w: 61.75, d: 84, type: 'buildings', name: 'Quartiere Umberto Nord' },
];

export const VILLA_BELLINI_LANDMARKS: { name: string; x: number; z: number }[] = [
  { name: 'Villa Bellini', x: -28.625, z: -325 },
  { name: 'Via Umberto I', x: 0, z: -280 },
];

/**
 * Populates the bare 'Giardino Bellini (Villa Bellini)' park block with
 * a central circular fountain/gazebo plaza and perimeter trees using instanced meshes.
 */
export function buildVillaBelliniLandmark(
  group: THREE.Group,
  circles: CircleCollider[],
  groundY: number,
): void {
  const cx = -28.625;
  const cz = -325;

  // Central circular fountain basin
  const basinMat = new THREE.MeshStandardMaterial({ color: 0xd8cfc0, roughness: 0.75 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x3b7a8c, roughness: 0.2, metalness: 0.1 });

  const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.6, 20), basinMat);
  basin.position.set(cx, groundY + 0.3, cz);
  basin.castShadow = true;
  basin.receiveShadow = true;
  group.add(basin);

  const water = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.12, 20), waterMat);
  water.position.set(cx, groundY + 0.56, cz);
  water.receiveShadow = true;
  group.add(water);

  circles.push({ x: cx, z: cz, r: 4.5 });

  // Instanced cypress/pine trees along the park perimeter
  const treePositions: [number, number][] = [];
  for (let z = -360; z <= -290; z += 14) {
    treePositions.push([cx - 19, z]);
    treePositions.push([cx + 19, z]);
  }
  for (let x = -44; x <= -12; x += 16) {
    treePositions.push([x, cz - 36]);
    treePositions.push([x, cz + 36]);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 2.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
  const crownGeo = new THREE.ConeGeometry(1.6, 4.2, 7);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.85 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  crowns.castShadow = true;
  crowns.receiveShadow = true;

  const dummy = new THREE.Object3D();
  treePositions.forEach(([tx, tz], i) => {
    dummy.position.set(tx, groundY + 1.1, tz);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, groundY + 3.8, tz);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    circles.push({ x: tx, z: tz, r: 0.6 });
  });

  group.add(trunks);
  group.add(crowns);
}
