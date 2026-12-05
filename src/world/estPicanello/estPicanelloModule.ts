import * as THREE from 'three';
import type { CircleCollider } from '../City';
import { buildCirconvallazioneMedianStrip } from '../circonvallazioneShared';
import { ULISSE_MEDIAN_POSTS } from './estPicanelloLayout';

/**
 * Modular 1:1 3D builder for Eastern Circonvallazione (Viale Ulisse -> Rotatoria Ognina).
 * Emits OSM-verified planted medians, coastal umbrella pines, and twin-arm LED streetlamps
 * with zero legacy road-ribbon overlap and zero invisible walls.
 */
export function buildEstPicanelloModule(
  circles: CircleCollider[] = [],
  isSoftwareGl = false,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'est-picanello-1to1-district';

  buildCirconvallazioneMedianStrip(root, circles, ULISSE_MEDIAN_POSTS, isSoftwareGl);

  return root;
}
