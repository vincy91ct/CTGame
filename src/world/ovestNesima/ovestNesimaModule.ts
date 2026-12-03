import * as THREE from 'three';
import type { CircleCollider } from '../City';
import { buildCirconvallazioneMedianStrip } from '../circonvallazioneShared';
import { BOLANO_MEDIAN_POSTS, USODIMARE_MEDIAN_POSTS } from './ovestNesimaLayout';

/**
 * Modular 1:1 3D builder for Western Circonvallazione (Viale Antoniotto Usodimare -> Viale Lorenzo Bolano).
 * Emits OSM-verified planted medians, coastal umbrella pines, and twin-arm LED streetlamps
 * with zero legacy road-ribbon overlap and zero invisible walls.
 */
export function buildOvestNesimaModule(
  circles: CircleCollider[] = [],
  isSoftwareGl = false,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'ovest-nesima-1to1-district';

  buildCirconvallazioneMedianStrip(root, circles, USODIMARE_MEDIAN_POSTS, isSoftwareGl);
  buildCirconvallazioneMedianStrip(root, circles, BOLANO_MEDIAN_POSTS, isSoftwareGl);

  return root;
}
