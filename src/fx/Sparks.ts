import * as THREE from 'three';

interface Spark {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  vx: number; vy: number; vz: number;
  active: boolean;
  startScale: number;
}

const SPARK_HDR_BOOST = 2.6;

/** Small pooled spark bursts — HDR-boosted additive chunks that fly out and fade with bloom glow. */
export class Sparks {
  group = new THREE.Group();
  private pool: Spark[] = [];
  private cursor = 0;

  constructor(count = 56) {
    const sharedGeo = new THREE.OctahedronGeometry(0.16, 0);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xffe28a).multiplyScalar(SPARK_HDR_BOOST),
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(sharedGeo, mat);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      this.pool.push({ mesh, age: 0, life: 0.4, vx: 0, vy: 0, vz: 0, active: false, startScale: 1 });
      this.group.add(mesh);
    }
  }

  /** emit n sparks at a point */
  burst(x: number, y: number, z: number, opts?: { color?: number; count?: number; speed?: number; up?: number; life?: number; scale?: number }) {
    const count = opts?.count ?? 6;
    const speed = opts?.speed ?? 6;
    const up = opts?.up ?? 3.2;
    const life = opts?.life ?? 0.5;
    const scale = opts?.scale ?? 1;
    const color = opts?.color ?? 0xffe28a;
    for (let i = 0; i < count; i++) {
      const p = this.pool[this.cursor];
      this.cursor = (this.cursor + 1) % this.pool.length;
      p.active = true;
      p.age = 0;
      p.life = life * (0.65 + Math.random() * 0.7);
      const ang = Math.random() * Math.PI * 2;
      const sp = speed * (0.45 + Math.random() * 0.75);
      p.vx = Math.cos(ang) * sp;
      p.vz = Math.sin(ang) * sp;
      p.vy = up * (0.6 + Math.random() * 0.8);
      p.startScale = scale * (0.7 + Math.random() * 0.8);
      p.mesh.visible = true;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(p.startScale);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(color).multiplyScalar(SPARK_HDR_BOOST);
      mat.opacity = 1;
    }
  }

  update(dt: number) {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) { p.active = false; p.mesh.visible = false; continue; }
      const t = p.age / p.life;
      p.vy -= 16 * dt; // gravity
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.mesh.position.y < 0.04) { p.mesh.position.y = 0.04; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7; }
      const s = p.startScale * (1 - t * 0.7);
      p.mesh.scale.setScalar(Math.max(0.01, s));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
    }
  }
}
