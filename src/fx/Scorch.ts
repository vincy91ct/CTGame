import * as THREE from 'three';
import { makeSmokeTexture } from '../world/Textures';

/** Dark scorch decal left behind after an explosion */
export class Scorch {
  group = new THREE.Group();
  private items: { mesh: THREE.Mesh; age: number }[] = [];
  private cursor = 0;

  constructor(count = 16) {
    const tex = makeSmokeTexture();
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: 0x101012 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 2;
      mesh.visible = false;
      this.items.push({ mesh, age: 0 });
      this.group.add(mesh);
    }
  }

  add(x: number, z: number, radius = 1, y = 0.05) {
    const item = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    item.mesh.visible = true;
    item.mesh.position.set(x + (Math.random() - 0.5), y, z + (Math.random() - 0.5));
    item.mesh.scale.setScalar(radius * (2.1 + Math.random() * 0.5));
    item.mesh.rotation.y = Math.random() * Math.PI;
    (item.mesh.material as THREE.MeshBasicMaterial).opacity = 0.78;
    item.age = 0;
  }
}
