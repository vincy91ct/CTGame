import * as THREE from 'three';

export type AssetCategory =
  | 'vehicles'
  | 'people'
  | 'monuments'
  | 'streets'
  | 'buildings'
  | 'trees'
  | 'plants'
  | 'lamps';

export type AssetLod = 'high' | 'medium' | 'low';

export interface AssetBuildOptions {
  lod?: AssetLod;
  variant?: number;
  scale?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Optional dimensions override (used by procedural buildings and street segments) */
  width?: number;
  depth?: number;
  height?: number;
  length?: number;
  /** Optional custom tint color */
  color?: THREE.ColorRepresentation;
}

export interface AssetInstancingPart {
  geometry: THREE.BufferGeometry;
  materialKey: string;
}

export interface AssetBuildResult {
  readonly id: string;
  readonly category: AssetCategory;
  readonly group: THREE.Group;
  readonly instancingParts?: AssetInstancingPart[];
  dispose: () => void;
}

export interface AssetDescriptor<TOpts extends AssetBuildOptions = AssetBuildOptions> {
  readonly id: string;
  readonly category: AssetCategory;
  readonly displayNameIt: string;
  readonly sourceFile: string;
  /** Optional link to `cataniaRegistry.ts` structure ID (for georeferenced monuments) */
  readonly registryStructureId?: string;
  build: (options?: TOpts) => AssetBuildResult;
}

/**
 * Helper that builds a safe `dispose()` closure disposing all non-shared geometries
 * inside a generated `THREE.Group` while preserving shared PBR materials.
 */
export function createGroupDisposer(group: THREE.Group): () => void {
  return () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry && obj.userData?.sharedGeometry !== true) {
        obj.geometry.dispose();
      }
    });
  };
}
