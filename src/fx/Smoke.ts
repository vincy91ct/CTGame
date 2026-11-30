import * as THREE from 'three';
import { CONFIG } from '../config';
import { makeSmokeTexture } from '../world/Textures';

interface Particle {
  sprite: THREE.Sprite;
  age: number;
  life: number;
  velX: number; velY: number; velZ: number;
  startScale: number; endScale: number;
  active: boolean;
}

/** Soft smoke particles (billboard sprites) */
export class Smoke {
  group = new THREE.Group();
  private particles: Particle[] = [];
  private cursor = 0;

  constructor() {
    const tex = makeSmokeTexture();
    for (let i = 0; i < CONFIG.fx.maxSmoke; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: 0xffffff });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.scale.set(1, 1, 1);
      this.particles.push({ sprite, age: 0, life: 1, velX: 0, velY: 0, velZ: 0, startScale: 1, endScale: 3, active: false });
      this.group.add(sprite);
    }
  }

  emit(x: number, y: number, z: number, opts?: { spreadX?: number; spreadZ?: number; up?: number; life?: [number, number]; scale?: number; speed?: number }) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.particles.length;
    if (!p) return;
    const [l0, l1] = opts?.life ?? CONFIG.fx.smokeLifetime;
    p.active = true;
    p.age = 0;
    p.life = l0 + Math.random() * (l1 - l0);
    p.velX = (Math.random() - 0.5) * 2.2 * (opts?.spreadX ?? 1);
    p.velZ = (Math.random() - 0.5) * 2.2 * (opts?.spreadZ ?? 1);
    p.velY = (opts?.up ?? 2.4) + Math.random() * 1.6;
    p.startScale = (opts?.scale ?? 1.4) * (0.85 + Math.random() * 0.5);
    p.endScale = p.startScale * (2.9 + Math.random() * 1.5);
    p.sprite.visible = true;
    p.sprite.position.set(x, y, z);
    p.sprite.scale.set(p.startScale, p.startScale, 1);
    p.sprite.material.opacity = 0.62;
  }

  update(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.life;
      p.sprite.position.x += p.velX * dt;
      p.sprite.position.y += p.velY * dt;
      p.sprite.position.z += p.velZ * dt;
      p.velY *= Math.exp(-1.2 * dt);
      const scale = p.startScale + (p.endScale - p.startScale) * t;
      p.sprite.scale.set(scale, scale, 1);
      p.sprite.material.opacity = 0.62 * (1 - t);
    }
  }
}
