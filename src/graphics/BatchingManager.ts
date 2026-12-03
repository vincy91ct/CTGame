import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface InstancedTransform {
  x: number;
  y: number;
  z: number;
  rotY?: number;
  rotX?: number;
  rotZ?: number;
  scaleX?: number;
  scaleY?: number;
  scaleZ?: number;
  color?: THREE.ColorRepresentation;
}

export interface BatchedEntry {
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  color?: THREE.ColorRepresentation;
}

export interface BatchHandle {
  mesh: THREE.Mesh;
  count: number;
  dispose: () => void;
}

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();

/**
 * Hardware WebGL2 `THREE.InstancedMesh` builder with optional per-instance color tinting
 * and frozen static transform matrices for minimal CPU/GPU draw-call overhead.
 */
export function createInstancedBatch(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  transforms: readonly InstancedTransform[],
  options?: {
    name?: string;
    castShadow?: boolean;
    receiveShadow?: boolean;
    frustumCulled?: boolean;
  },
): BatchHandle | null {
  if (transforms.length === 0) return null;

  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  mesh.name = options?.name ?? 'instanced-batch';
  mesh.castShadow = options?.castShadow ?? true;
  mesh.receiveShadow = options?.receiveShadow ?? true;
  mesh.frustumCulled = options?.frustumCulled ?? true;

  let hasColors = false;
  for (let i = 0; i < transforms.length; i++) {
    const t = transforms[i];
    _dummy.position.set(t.x, t.y, t.z);
    _dummy.rotation.set(t.rotX ?? 0, t.rotY ?? 0, t.rotZ ?? 0);
    _dummy.scale.set(t.scaleX ?? 1, t.scaleY ?? 1, t.scaleZ ?? 1);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
    if (t.color !== undefined) {
      _tmpColor.set(t.color);
      mesh.setColorAt(i, _tmpColor);
      hasColors = true;
    }
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (hasColors && mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }
  mesh.computeBoundingSphere();
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();

  return {
    mesh,
    count: transforms.length,
    dispose: () => {
      mesh.dispose();
    },
  };
}

/**
 * Hardware WebGL2 `THREE.BatchedMesh` builder (Three.js r187) packing multiple distinct
 * geometries sharing one PBR material into a SINGLE GPU draw call with per-instance culling.
 */
export function createBatchedMeshGroup(
  entries: readonly BatchedEntry[],
  material: THREE.Material,
  options?: {
    name?: string;
    castShadow?: boolean;
    receiveShadow?: boolean;
  },
): BatchHandle | null {
  if (entries.length === 0) return null;

  // Deduplicate geometry templates by UUID to minimize GPU buffer uploads
  const uniqueGeos = new Map<string, { geo: THREE.BufferGeometry; geoId: number }>();
  let totalVertices = 0;
  let totalIndices = 0;

  for (let i = 0; i < entries.length; i++) {
    const g = entries[i].geometry;
    if (!uniqueGeos.has(g.uuid)) {
      const posAttr = g.getAttribute('position');
      if (!posAttr || posAttr.count === 0) continue;
      totalVertices += posAttr.count;
      totalIndices += g.index ? g.index.count : posAttr.count;
      uniqueGeos.set(g.uuid, { geo: g, geoId: -1 });
    }
  }

  if (uniqueGeos.size === 0 || totalVertices === 0) return null;

  const batched = new THREE.BatchedMesh(
    entries.length,
    totalVertices,
    Math.max(totalIndices, totalVertices),
    material,
  );
  batched.name = options?.name ?? 'batched-mesh-group';
  batched.castShadow = options?.castShadow ?? true;
  batched.receiveShadow = options?.receiveShadow ?? true;
  batched.perObjectFrustumCulled = true;
  batched.sortObjects = false;

  for (const rec of uniqueGeos.values()) {
    rec.geoId = batched.addGeometry(rec.geo);
  }

  let placed = 0;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const rec = uniqueGeos.get(e.geometry.uuid);
    if (!rec || rec.geoId < 0) continue;
    const instanceId = batched.addInstance(rec.geoId);
    batched.setMatrixAt(instanceId, e.matrix);
    if (e.color !== undefined) {
      _tmpColor.set(e.color);
      batched.setColorAt(instanceId, _tmpColor);
    }
    placed++;
  }

  batched.computeBoundingBox();
  batched.computeBoundingSphere();
  batched.matrixAutoUpdate = false;
  batched.updateMatrix();

  return {
    mesh: batched,
    count: placed,
    dispose: () => {
      batched.dispose();
    },
  };
}

/**
 * Merges static child meshes of a `THREE.Group` by shared `THREE.Material` identity,
 * collapsing dozens of individual draw calls into 1 mesh per material.
 * Preserves shadow flags and skips animated/excluded subtrees (`userData.noMerge === true`).
 */
export function mergeStaticGroupByMaterial(root: THREE.Group): {
  mergedGroup: THREE.Group;
  originalDrawCalls: number;
  mergedDrawCalls: number;
  dispose: () => void;
} {
  root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();

  interface Bucket {
    material: THREE.Material;
    castShadow: boolean;
    receiveShadow: boolean;
    geometries: THREE.BufferGeometry[];
  }

  const buckets = new Map<string, Bucket>();
  const passthrough: THREE.Object3D[] = [];
  let originalDrawCalls = 0;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData?.noMerge === true || Array.isArray(obj.material)) {
      passthrough.push(obj.clone());
      return;
    }
    const geo = obj.geometry;
    if (!geo || !geo.getAttribute('position')) return;
    originalDrawCalls++;

    const mat = obj.material as THREE.Material;
    const key = `${mat.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        geometries: [],
      };
      buckets.set(key, bucket);
    }

    const cloned = geo.index ? geo.toNonIndexed() : geo.clone();
    // Normalize attribute set to position + normal + uv so mergeGeometries never fails
    if (!cloned.getAttribute('normal')) cloned.computeVertexNormals();
    if (!cloned.getAttribute('uv')) {
      const count = cloned.getAttribute('position').count;
      cloned.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const attrName of Object.keys(cloned.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
        cloned.deleteAttribute(attrName);
      }
    }

    relMatrix.multiplyMatrices(invRoot, obj.matrixWorld);
    cloned.applyMatrix4(relMatrix);
    bucket.geometries.push(cloned);
  });

  const mergedGroup = new THREE.Group();
  mergedGroup.name = `${root.name || 'asset'}-merged`;
  const createdGeometries: THREE.BufferGeometry[] = [];
  let mergedDrawCalls = 0;

  for (const bucket of buckets.values()) {
    const merged = mergeGeometries(bucket.geometries, false);
    for (let i = 0; i < bucket.geometries.length; i++) {
      bucket.geometries[i].dispose();
    }
    if (!merged) continue;
    merged.computeBoundingSphere();
    createdGeometries.push(merged);
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mergedGroup.add(mesh);
    mergedDrawCalls++;
  }

  for (const obj of passthrough) {
    mergedGroup.add(obj);
    mergedDrawCalls++;
  }

  return {
    mergedGroup,
    originalDrawCalls,
    mergedDrawCalls,
    dispose: () => {
      for (let i = 0; i < createdGeometries.length; i++) {
        createdGeometries[i].dispose();
      }
    },
  };
}
