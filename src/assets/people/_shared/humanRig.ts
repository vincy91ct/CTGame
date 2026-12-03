import * as THREE from 'three';
import { addMesh } from '../../core/sharedMaterials';
import { type AssetBuildOptions, createGroupDisposer } from '../../core/types';

export interface HumanOutfitSpec {
  readonly skinColor: number;
  readonly hairColor: number;
  readonly torsoColor: number;
  readonly pantsColor: number;
  readonly shoesColor: number;
  readonly accentColor?: number;
  readonly headgear?: 'none' | 'police_cap' | 'helmet' | 'bandana';
  readonly highVisStripes?: boolean;
  readonly jerseyStripeColor?: number;
  readonly heightScale?: number;
}

export interface BuiltHumanRig {
  group: THREE.Group;
  head: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  dispose: () => void;
}

const matCache = new Map<number, THREE.MeshStandardMaterial>();

function cachedStandardMat(color: number, roughness = 0.78, metalness = 0.04): THREE.MeshStandardMaterial {
  const key = (color << 8) ^ Math.round(roughness * 100);
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    matCache.set(key, m);
  }
  return m;
}

/**
 * Shared articulated character mesh builder used by every individual file in `src/assets/people/`.
 * Uses cached PBR materials so multiple characters of the same archetype share GPU shaders.
 */
export function buildHumanRig(
  name: string,
  outfit: HumanOutfitSpec,
  options: AssetBuildOptions = {},
): BuiltHumanRig {
  const group = new THREE.Group();
  group.name = name;

  const castShadow = options.castShadow ?? true;
  const receiveShadow = options.receiveShadow ?? true;
  const low = options.lod === 'low';
  const seg = low ? 6 : 10;

  const skinMat = cachedStandardMat(outfit.skinColor, 0.72, 0.02);
  const hairMat = cachedStandardMat(outfit.hairColor, 0.85, 0.02);
  const torsoMat = cachedStandardMat(
    options.color !== undefined ? new THREE.Color(options.color).getHex() : outfit.torsoColor,
    0.78,
    0.04,
  );
  const pantsMat = cachedStandardMat(outfit.pantsColor, 0.84, 0.02);
  const shoesMat = cachedStandardMat(outfit.shoesColor, 0.75, 0.08);

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.11, 0.78, 0);
  addMesh(leftLeg, new THREE.CylinderGeometry(0.085, 0.072, 0.72, seg), pantsMat, 0, -0.36, 0, castShadow, receiveShadow);
  addMesh(leftLeg, new THREE.BoxGeometry(0.14, 0.09, 0.24), shoesMat, 0, -0.73, 0.04, castShadow, receiveShadow);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.11, 0.78, 0);
  addMesh(rightLeg, new THREE.CylinderGeometry(0.085, 0.072, 0.72, seg), pantsMat, 0, -0.36, 0, castShadow, receiveShadow);
  addMesh(rightLeg, new THREE.BoxGeometry(0.14, 0.09, 0.24), shoesMat, 0, -0.73, 0.04, castShadow, receiveShadow);
  group.add(rightLeg);

  // Torso
  addMesh(group, new THREE.BoxGeometry(0.42, 0.58, 0.23), torsoMat, 0, 1.07, 0, castShadow, receiveShadow);

  // Optional jersey central vertical stripe (e.g. Catania Rossoazzurro)
  if (outfit.jerseyStripeColor !== undefined) {
    const stripeMat = cachedStandardMat(outfit.jerseyStripeColor, 0.76, 0.04);
    addMesh(group, new THREE.BoxGeometry(0.11, 0.56, 0.242), stripeMat, 0, 1.07, 0, false, receiveShadow);
  }

  // Optional reflective safety bands (Paramedic 118)
  if (outfit.highVisStripes) {
    const reflMat = cachedStandardMat(0xeef5f8, 0.32, 0.35);
    addMesh(group, new THREE.BoxGeometry(0.435, 0.055, 0.245), reflMat, 0, 0.94, 0, false, receiveShadow);
    addMesh(group, new THREE.BoxGeometry(0.435, 0.055, 0.245), reflMat, 0, 1.15, 0, false, receiveShadow);
  }

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.27, 1.30, 0);
  addMesh(leftArm, new THREE.CylinderGeometry(0.068, 0.058, 0.54, seg), torsoMat, 0, -0.25, 0, castShadow, receiveShadow);
  addMesh(leftArm, new THREE.SphereGeometry(0.058, seg, seg), skinMat, 0, -0.54, 0, castShadow, receiveShadow);
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.27, 1.30, 0);
  addMesh(rightArm, new THREE.CylinderGeometry(0.068, 0.058, 0.54, seg), torsoMat, 0, -0.25, 0, castShadow, receiveShadow);
  addMesh(rightArm, new THREE.SphereGeometry(0.058, seg, seg), skinMat, 0, -0.54, 0, castShadow, receiveShadow);
  group.add(rightArm);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.50, 0);
  addMesh(head, new THREE.SphereGeometry(0.145, seg + 2, seg), skinMat, 0, 0, 0, castShadow, receiveShadow);

  if (outfit.headgear === 'helmet') {
    const helmetMat = cachedStandardMat(outfit.accentColor ?? 0x1e252e, 0.28, 0.35);
    const visorMat = cachedStandardMat(0x121820, 0.14, 0.65);
    addMesh(head, new THREE.SphereGeometry(0.168, seg + 2, seg), helmetMat, 0, 0.015, 0, castShadow, receiveShadow);
    addMesh(head, new THREE.BoxGeometry(0.22, 0.09, 0.10), visorMat, 0, 0.01, 0.12, false, receiveShadow);
  } else if (outfit.headgear === 'police_cap') {
    const capMat = cachedStandardMat(outfit.accentColor ?? 0x162642, 0.68, 0.08);
    addMesh(head, new THREE.CylinderGeometry(0.155, 0.148, 0.09, seg + 2), capMat, 0, 0.11, 0, castShadow, receiveShadow);
    addMesh(head, new THREE.BoxGeometry(0.17, 0.025, 0.12), shoesMat, 0, 0.075, 0.12, false, receiveShadow);
  } else if (outfit.headgear === 'bandana') {
    const bandMat = cachedStandardMat(outfit.accentColor ?? 0xb8222a, 0.82, 0.02);
    addMesh(head, new THREE.CylinderGeometry(0.152, 0.152, 0.06, seg + 2), bandMat, 0, 0.065, 0, false, receiveShadow);
    addMesh(head, new THREE.SphereGeometry(0.142, seg, seg, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat, 0, 0.03, 0, false, receiveShadow);
  } else {
    addMesh(head, new THREE.SphereGeometry(0.152, seg, seg, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat, 0, 0.018, -0.01, castShadow, receiveShadow);
  }

  group.add(head);

  const scale = (outfit.heightScale ?? 1.0) * (options.scale ?? 1.0);
  if (scale !== 1) group.scale.setScalar(scale);

  return {
    group,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    dispose: createGroupDisposer(group),
  };
}
