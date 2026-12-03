import * as THREE from 'three';
import { applyFoliageWindShader } from '../../graphics/FoliageWind';

export interface CataniaAssetMaterials {
  barkDark: THREE.MeshStandardMaterial;
  barkPalm: THREE.MeshStandardMaterial;
  barkOlive: THREE.MeshStandardMaterial;
  foliagePine: THREE.MeshStandardMaterial;
  foliagePalm: THREE.MeshStandardMaterial;
  foliageCitrus: THREE.MeshStandardMaterial;
  foliageHolm: THREE.MeshStandardMaterial;
  foliageOlive: THREE.MeshStandardMaterial;
  foliageCypress: THREE.MeshStandardMaterial;
  foliageHedge: THREE.MeshStandardMaterial;
  foliageCactus: THREE.MeshStandardMaterial;
  citrusFruit: THREE.MeshStandardMaterial;
  blossomPink: THREE.MeshStandardMaterial;
  blossomWhite: THREE.MeshStandardMaterial;
  blossomMagenta: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  modernPole: THREE.MeshStandardMaterial;
  lampGlassWarm: THREE.MeshStandardMaterial;
  lampGlassLed: THREE.MeshStandardMaterial;
  lavaStone: THREE.MeshStandardMaterial;
  limestone: THREE.MeshStandardMaterial;
  baroquePlaster: THREE.MeshStandardMaterial;
  umbertinoPlaster: THREE.MeshStandardMaterial;
  modernPlaster: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  sidewalkLava: THREE.MeshStandardMaterial;
  roadMarkingWhite: THREE.MeshStandardMaterial;
  windowGlass: THREE.MeshStandardMaterial;
  roofTile: THREE.MeshStandardMaterial;
}

let cached: CataniaAssetMaterials | null = null;

function foliageMat(color: number, roughness = 0.84, swayAmp = 0.12, freq = 1.5): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
  applyFoliageWindShader(m, swayAmp, freq);
  return m;
}

export function getSharedAssetMaterials(): CataniaAssetMaterials {
  if (cached) return cached;

  cached = {
    barkDark: new THREE.MeshStandardMaterial({ color: 0x4f3b2c, roughness: 0.94, metalness: 0.02 }),
    barkPalm: new THREE.MeshStandardMaterial({ color: 0x6b5642, roughness: 0.92, metalness: 0.02 }),
    barkOlive: new THREE.MeshStandardMaterial({ color: 0x73695c, roughness: 0.95, metalness: 0.02 }),
    foliagePine: foliageMat(0x284e2c, 0.85, 0.14, 1.35),
    foliagePalm: foliageMat(0x3a6e34, 0.80, 0.18, 1.7),
    foliageCitrus: foliageMat(0x2e642d, 0.78, 0.10, 1.8),
    foliageHolm: foliageMat(0x23492a, 0.84, 0.11, 1.45),
    foliageOlive: foliageMat(0x6c7c60, 0.86, 0.11, 1.55),
    foliageCypress: foliageMat(0x1f4124, 0.88, 0.09, 1.3),
    foliageHedge: foliageMat(0x2d5c2b, 0.88, 0.05, 1.9),
    foliageCactus: new THREE.MeshStandardMaterial({ color: 0x4c7442, roughness: 0.82, metalness: 0.03 }),
    citrusFruit: new THREE.MeshStandardMaterial({ color: 0xe6841c, roughness: 0.48, metalness: 0.04 }),
    blossomPink: new THREE.MeshStandardMaterial({ color: 0xe87ea1, roughness: 0.72, metalness: 0.02 }),
    blossomWhite: new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.75, metalness: 0.02 }),
    blossomMagenta: new THREE.MeshStandardMaterial({ color: 0xc22b6e, roughness: 0.70, metalness: 0.02 }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0xb55d3c, roughness: 0.84, metalness: 0.04 }),
    castIron: new THREE.MeshStandardMaterial({ color: 0x20252a, roughness: 0.56, metalness: 0.68 }),
    modernPole: new THREE.MeshStandardMaterial({ color: 0x626b74, roughness: 0.44, metalness: 0.72 }),
    lampGlassWarm: new THREE.MeshStandardMaterial({
      color: 0xfff0cc,
      emissive: new THREE.Color(0xffc76e),
      emissiveIntensity: 1.6,
      roughness: 0.25,
      metalness: 0.05,
    }),
    lampGlassLed: new THREE.MeshStandardMaterial({
      color: 0xf6f9ff,
      emissive: new THREE.Color(0xffe9c8),
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.05,
    }),
    lavaStone: new THREE.MeshStandardMaterial({ color: 0x3f434a, roughness: 0.88, metalness: 0.06 }),
    limestone: new THREE.MeshStandardMaterial({ color: 0xe4dac6, roughness: 0.78, metalness: 0.03 }),
    baroquePlaster: new THREE.MeshStandardMaterial({ color: 0xd9c39e, roughness: 0.84, metalness: 0.02 }),
    umbertinoPlaster: new THREE.MeshStandardMaterial({ color: 0xd9b8a9, roughness: 0.82, metalness: 0.02 }),
    modernPlaster: new THREE.MeshStandardMaterial({ color: 0xcfd2d4, roughness: 0.85, metalness: 0.04 }),
    asphalt: new THREE.MeshStandardMaterial({ color: 0x35393f, roughness: 0.9, metalness: 0.03 }),
    sidewalkLava: new THREE.MeshStandardMaterial({ color: 0x52565e, roughness: 0.86, metalness: 0.04 }),
    roadMarkingWhite: new THREE.MeshStandardMaterial({ color: 0xebeae4, roughness: 0.85, metalness: 0.02 }),
    windowGlass: new THREE.MeshStandardMaterial({ color: 0x28384a, roughness: 0.18, metalness: 0.55 }),
    roofTile: new THREE.MeshStandardMaterial({ color: 0x9b573b, roughness: 0.88, metalness: 0.03 }),
  };

  return cached;
}

export function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}
