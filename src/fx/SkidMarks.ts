import * as THREE from 'three';
import { CONFIG } from '../config';
import { makeSkidTexture } from '../world/Textures';

interface Mark {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  active: boolean;
}

/** Persistent skid marks pool (fades over ~9 s) */
export class SkidMarks {
  group = new THREE.Group();
  private marks: Mark[] = [];
  private cursor = 0;
  private tex: THREE.CanvasTexture;

  constructor() {
    this.tex = makeSkidTexture();
    const geo = new THREE.PlaneGeometry(0.5, 2.1);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < CONFIG.fx.maxSkids; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 1;
      mesh.position.set(0, 0.08, 0);
      mesh.visible = false;
      this.marks.push({ mesh, age: 0, life: 1, active: false });
      this.group.add(mesh);
    }
  }

  add(x: number, z: number, heading: number, opacity = 0.55, y = 0.06) {
    const m = this.marks[this.cursor];
    this.cursor = (this.cursor + 1) % this.marks.length;
    if (!m) return;
    m.active = true;
    m.age = 0;
    m.life = CONFIG.fx.skidLifetime;
    m.mesh.visible = true;
    m.mesh.position.set(x, y, z);
    m.mesh.rotation.y = heading + (Math.random() - 0.5) * 0.06;
    (m.mesh.material as THREE.MeshBasicMaterial).opacity = opacity;
  }

  update(dt: number) {
    for (const m of this.marks) {
      if (!m.active) continue;
      m.age += dt;
      if (m.age >= m.life) {
        m.active = false;
        m.mesh.visible = false;
        continue;
      }
      const t = m.age / m.life;
      (m.mesh.material as THREE.MeshBasicMaterial).opacity = 0.58 * (1 - t);
    }
  }
}
