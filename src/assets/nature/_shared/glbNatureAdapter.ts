import * as THREE from 'three';
import {
  createGroupDisposer,
  type AssetBuildOptions,
  type AssetBuildResult,
} from '../../core/types';
import {
  attachNatureGlbToGroup,
  NATURE_GLB_SPECS,
  type NatureGlbKey,
} from '../../../world/natureGlbLoader';

export interface GlbNatureBuildSpec {
  readonly id: string;
  readonly groupName: string;
  readonly variants: readonly NatureGlbKey[];
  /** Scale multiplier relative to the GLB template's 1:1 `targetHeight` */
  readonly defaultScale?: number;
  /** Optional subtle foliage color tint */
  readonly tint?: THREE.ColorRepresentation;
  /** Placeholder color shown briefly during async GLB load / headless tests */
  readonly fallbackColor: number;
  /** Approximate fallback radius (meters) */
  readonly fallbackRadius: number;
  /** Approximate fallback height (meters) */
  readonly fallbackHeight: number;
}

/**
 * Builds a GLB-backed modular nature `THREE.Group` for `src/assets/nature/*.ts`.
 * Emits a tiny grounded placeholder mesh synchronously (keeps headless Node tests & frame-0
 * bounding checks working) and immediately swaps it for the real 1:1 GLB mesh once cached/loaded.
 */
export function buildGlbNatureAsset(
  spec: GlbNatureBuildSpec,
  options: AssetBuildOptions = {},
): AssetBuildResult {
  const variantIdx = Math.abs(Math.floor(options.variant ?? 0)) % spec.variants.length;
  const glbKey = spec.variants[variantIdx];
  const tplSpec = NATURE_GLB_SPECS[glbKey];

  const baseScale = spec.defaultScale ?? 1.0;
  const userScale = options.scale ?? 1.0;
  const heightRatio =
    options.height !== undefined
      ? options.height / Math.max(tplSpec.targetHeight, 0.1)
      : 1.0;
  const finalScale = baseScale * userScale * heightRatio;

  const group = new THREE.Group();
  group.name = spec.groupName;
  group.userData.glbNatureKey = glbKey;

  const placeholderGeo = new THREE.CylinderGeometry(
    spec.fallbackRadius * 0.65,
    spec.fallbackRadius,
    Math.max(0.15, spec.fallbackHeight),
    6,
  );
  const placeholderMat = new THREE.MeshStandardMaterial({
    color: spec.fallbackColor,
    roughness: 0.9,
  });
  const placeholder = new THREE.Mesh(placeholderGeo, placeholderMat);
  placeholder.position.y = Math.max(0.15, spec.fallbackHeight) * 0.5;
  placeholder.scale.setScalar(finalScale);
  placeholder.userData.isGlbFallback = true;
  group.add(placeholder);

  attachNatureGlbToGroup(group, glbKey, {
    scale: finalScale,
    castShadow: options.castShadow ?? tplSpec.castShadow,
    receiveShadow: options.receiveShadow ?? true,
    tint: options.color ?? spec.tint,
  });

  const baseDispose = createGroupDisposer(group);
  const dispose = (): void => {
    group.userData.__disposed = true;
    placeholderMat.dispose();
    baseDispose();
  };

  return {
    id: spec.id,
    category: 'nature',
    group,
    dispose,
  };
}
