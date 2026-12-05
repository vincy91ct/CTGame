import * as THREE from 'three';
import {
  makeCathedralMarbleTexture,
  makeLavaStoneTexture,
  makeTerracottaRoofTexture,
} from '../Textures';

export interface CentroPalette {
  basalt: THREE.MeshStandardMaterial;
  limestone: THREE.MeshStandardMaterial;
  ivoryStucco: THREE.MeshStandardMaterial;
  ochreStucco: THREE.MeshStandardMaterial;
  baroquePink: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  darkIron: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  basolato: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshStandardMaterial;
  foliage: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  slateRoof: THREE.MeshStandardMaterial;
}

export function createCentroPalette(): CentroPalette {
  const lavaTex = makeLavaStoneTexture();
  const marbleTex = makeCathedralMarbleTexture();
  const roofTex = makeTerracottaRoofTexture();

  return {
    basalt: new THREE.MeshStandardMaterial({
      color: 0x3b3e45,
      map: lavaTex,
      roughness: 0.92,
      metalness: 0.06,
    }),
    limestone: new THREE.MeshStandardMaterial({
      color: 0xe8dec9,
      map: marbleTex,
      roughness: 0.72,
      metalness: 0.04,
    }),
    ivoryStucco: new THREE.MeshStandardMaterial({
      color: 0xdfd3bc,
      roughness: 0.78,
      metalness: 0.03,
    }),
    ochreStucco: new THREE.MeshStandardMaterial({
      color: 0xd8b47b,
      roughness: 0.80,
      metalness: 0.03,
    }),
    baroquePink: new THREE.MeshStandardMaterial({
      color: 0xc98f74,
      roughness: 0.82,
      metalness: 0.02,
    }),
    terracotta: new THREE.MeshStandardMaterial({
      color: 0xb6593a,
      map: roofTex,
      roughness: 0.84,
      metalness: 0.02,
    }),
    darkIron: new THREE.MeshStandardMaterial({
      color: 0x20242a,
      roughness: 0.44,
      metalness: 0.76,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x3a546b,
      roughness: 0.18,
      metalness: 0.58,
    }),
    basolato: new THREE.MeshStandardMaterial({
      color: 0x45474e,
      map: lavaTex,
      roughness: 0.88,
      metalness: 0.05,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xd8ae48,
      roughness: 0.34,
      metalness: 0.72,
    }),
    lampGlow: new THREE.MeshStandardMaterial({
      color: 0xfff0c8,
      emissive: 0xffce72,
      emissiveIntensity: 1.55,
      roughness: 0.25,
    }),
    foliage: new THREE.MeshStandardMaterial({
      color: 0x2f6033,
      roughness: 0.86,
    }),
    trunk: new THREE.MeshStandardMaterial({
      color: 0x5c4332,
      roughness: 0.92,
    }),
    slateRoof: new THREE.MeshStandardMaterial({
      color: 0x4b5159,
      roughness: 0.76,
      metalness: 0.18,
    }),
  };
}

export function addBaroqueLamp(
  parent: THREE.Object3D,
  P: CentroPalette,
  x: number,
  y: number,
  z: number,
): void {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 4.6, 8), P.darkIron);
  pole.position.set(x, y + 2.3, z);
  parent.add(pole);
  const cross = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), P.darkIron);
  cross.position.set(x, y + 4.45, z);
  parent.add(cross);
  for (const gx of [-0.48, 0, 0.48]) {
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), P.lampGlow);
    globe.position.set(x + gx, y + (gx === 0 ? 4.82 : 4.6), z);
    parent.add(globe);
  }
}
