import * as THREE from 'three';
import { makeSmokeTexture } from '../world/Textures';

interface FireP {
  sprite: THREE.Sprite;
  age: number; life: number;
  velX: number; velY: number; velZ: number;
  startScale: number; endScale: number;
  active: boolean;
}

/** Rising fire puffs — additive blending, warm colors */
export class Fire {
  group = new THREE.Group();
  private particles: FireP[] = [];
  private cursor = 0;

  constructor(count = 72) {
    const tex = makeSmokeTexture();
    const colors = [0xffd98a, 0xffb03a, 0xff7a2a, 0xff5a1a, 0xfff2cf];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending, color: colors[i % colors.length],
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.particles.push({ sprite, age: 0, life: 1, velX: 0, velY: 0, velZ: 0, startScale: 1, endScale: 3, active: false });
      this.group.add(sprite);
    }
  }

  emit(x: number, y: number, z: number, opts?: { up?: number; scale?: number; life?: number; jitter?: number }) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.particles.length;
    if (!p) return;
    p.active = true; p.age = 0;
    p.life = opts?.life ?? (0.5 + Math.random() * 0.7);
    p.velX = (Math.random() - 0.5) * 3.4 * (opts?.jitter ?? 1);
    p.velZ = (Math.random() - 0.5) * 3.4 * (opts?.jitter ?? 1);
    p.velY = (opts?.up ?? 6.5) + Math.random() * 3.5;
    p.startScale = (opts?.scale ?? 1.6) * (0.8 + Math.random() * 0.5);
    p.endScale = p.startScale * (1.9 + Math.random());
    p.sprite.visible = true;
    p.sprite.position.set(x + (Math.random() - 0.5) * 0.9, y, z + (Math.random() - 0.5) * 0.9);
    p.sprite.scale.set(p.startScale, p.startScale, 1);
    p.sprite.material.opacity = 0.85;
  }

  update(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) { p.active = false; p.sprite.visible = false; continue; }
      const t = p.age / p.life;
      p.sprite.position.x += p.velX * dt;
      p.sprite.position.y += p.velY * dt;
      p.sprite.position.z += p.velZ * dt;
      p.velY *= Math.exp(-2.2 * dt);
      const s = p.startScale + (p.endScale - p.startScale) * t;
      p.sprite.scale.set(s, s, 1);
      p.sprite.material.opacity = 0.85 * (1 - t);
    }
  }
}
