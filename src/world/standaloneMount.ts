import * as THREE from 'three';
import type { AABB, CircleCollider } from './City';
import {
  specLocalToWorld,
  worldToSpecLocal,
  type StandaloneStructureSpec,
} from './cataniaRegistry';
import {
  localToWorld,
  transformLocalCollider,
} from './orientedFrame';

export { specLocalToWorld, worldToSpecLocal };

/**
 * Push a native builder-space AABB (centered at lx, lz with dimensions w, d)
 * into world colliders with exact scaling + OBB rotation matching `spec`.
 */
export function pushSpecLocalAABB(
  colliders: AABB[],
  spec: StandaloneStructureSpec,
  lx: number,
  lz: number,
  w: number,
  d: number,
): void {
  const sx = spec.scaleX;
  const sz = spec.scaleZ;
  const minX = (lx - w * 0.5) * sx;
  const maxX = (lx + w * 0.5) * sx;
  const minZ = (lz - d * 0.5) * sz;
  const maxZ = (lz + d * 0.5) * sz;
  colliders.push(
    transformLocalCollider(
      {
        minX: Math.min(minX, maxX),
        maxX: Math.max(minX, maxX),
        minZ: Math.min(minZ, maxZ),
        maxZ: Math.max(minZ, maxZ),
      },
      spec.frame,
    ),
  );
}

/**
 * Push a native builder-space AABB defined by explicit (minX, maxX, minZ, maxZ)
 * into world colliders with exact scaling + OBB rotation matching `spec`.
 */
export function pushSpecLocalBox(
  colliders: AABB[],
  spec: StandaloneStructureSpec,
  box: AABB,
): void {
  const sx = spec.scaleX;
  const sz = spec.scaleZ;
  const minX = box.minX * sx;
  const maxX = box.maxX * sx;
  const minZ = box.minZ * sz;
  const maxZ = box.maxZ * sz;
  colliders.push(
    transformLocalCollider(
      {
        minX: Math.min(minX, maxX),
        maxX: Math.max(minX, maxX),
        minZ: Math.min(minZ, maxZ),
        maxZ: Math.max(minZ, maxZ),
      },
      spec.frame,
    ),
  );
}

/**
 * Push a native builder-space circular collider into world space with exact
 * scaling + rotation matching `spec`.
 */
export function pushSpecLocalCircle(
  circles: CircleCollider[],
  spec: StandaloneStructureSpec,
  lx: number,
  lz: number,
  r: number,
): void {
  const w = localToWorld(lx * spec.scaleX, lz * spec.scaleZ, spec.frame);
  const sr = Math.max(spec.scaleX, spec.scaleZ);
  circles.push({ x: w.x, z: w.z, r: r * sr });
}

/**
 * Apply exact standalone georeferenced transform (position, yaw, scale) to a
 * Three.js Group / Object3D and optionally attach it to a parent container.
 */
export function applySpecTransform(
  obj: THREE.Object3D,
  spec: StandaloneStructureSpec,
  yBase = 0,
): void {
  obj.position.set(spec.x, yBase, spec.z);
  obj.rotation.set(0, spec.yaw, 0);
  obj.scale.set(spec.scaleX, spec.scaleY, spec.scaleZ);
}

/**
 * Mount a local-space builder group at a StandaloneStructureSpec's exact 1:1
 * world position, yaw, and scale, recentering the inner mesh if its native
 * origin differs from its geometric center, and transforming all local colliders.
 */
export function mountStandaloneStructure(
  parent: THREE.Object3D,
  inner: THREE.Object3D,
  spec: StandaloneStructureSpec,
  opts?: {
    yBase?: number;
    innerOffsetX?: number;
    innerOffsetY?: number;
    innerOffsetZ?: number;
    innerRotY?: number;
    localBoxes?: readonly AABB[];
    localCircles?: readonly CircleCollider[];
    worldColliders?: AABB[];
    worldCircles?: CircleCollider[];
  },
): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.name = `standalone:${spec.id}`;
  applySpecTransform(wrapper, spec, opts?.yBase ?? 0);

  if (opts?.innerOffsetX || opts?.innerOffsetY || opts?.innerOffsetZ) {
    inner.position.set(
      opts.innerOffsetX ?? 0,
      opts.innerOffsetY ?? 0,
      opts.innerOffsetZ ?? 0,
    );
  }
  if (opts?.innerRotY) {
    inner.rotation.y += opts.innerRotY;
  }

  wrapper.add(inner);
  parent.add(wrapper);

  if (opts?.localBoxes && opts.worldColliders) {
    for (const box of opts.localBoxes) {
      pushSpecLocalBox(opts.worldColliders, spec, box);
    }
  }
  if (opts?.localCircles && opts.worldCircles) {
    for (const c of opts.localCircles) {
      pushSpecLocalCircle(opts.worldCircles, spec, c.x, c.z, c.r);
    }
  }

  return wrapper;
}
