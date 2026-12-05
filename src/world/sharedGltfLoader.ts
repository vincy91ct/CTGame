import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader, DRACO_GLTF_CONFIG } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

let sharedLoader: GLTFLoader | null = null;
let sharedDraco: DRACOLoader | null = null;

/**
 * Returns a singleton GLTFLoader configured with DRACOLoader and MeshoptDecoder
 * so all GLB modules share one loader, one decoder pool, and THREE.Cache.
 */
export function getSharedGltfLoader(): GLTFLoader {
  if (!sharedLoader) {
    THREE.Cache.enabled = true;
    sharedDraco = new DRACOLoader().setDecoderPath(DRACO_GLTF_CONFIG);
    sharedLoader = new GLTFLoader()
      .setDRACOLoader(sharedDraco)
      .setMeshoptDecoder(MeshoptDecoder);
  }
  return sharedLoader;
}
