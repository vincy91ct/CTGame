import * as THREE from 'three';
import { CONFIG } from '../config';

let cachedSoftSmokeTex: THREE.CanvasTexture | null = null;
function getSoftSmokeTexture(): THREE.CanvasTexture {
  if (cachedSoftSmokeTex) return cachedSoftSmokeTex;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  const puffs = [
    { x: cx, y: cy, r: 90, a: 0.72 },
    { x: cx - 28, y: cy - 16, r: 64, a: 0.44 },
    { x: cx + 30, y: cy - 12, r: 60, a: 0.42 },
    { x: cx - 16, y: cy + 26, r: 62, a: 0.40 },
    { x: cx + 22, y: cy + 22, r: 58, a: 0.36 },
    { x: cx, y: cy - 30, r: 54, a: 0.34 },
  ];
  for (const p of puffs) {
    const g = ctx.createRadialGradient(p.x, p.y, p.r * 0.08, p.x, p.y, p.r);
    g.addColorStop(0, `rgba(255,255,255,${p.a})`);
    g.addColorStop(0.5, `rgba(244,247,252,${p.a * 0.42})`);
    g.addColorStop(1, 'rgba(240,244,248,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smooth radial falloff envelope guaranteeing alpha hits 0 well before quad edges
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(cx, cy, size * 0.08, cx, cy, size * 0.46);
  mask.addColorStop(0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.55, 'rgba(255,255,255,0.72)');
  mask.addColorStop(0.84, 'rgba(255,255,255,0.16)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  cachedSoftSmokeTex = tex;
  return tex;
}

interface Particle {
  sprite: THREE.Sprite;
  age: number;
  life: number;
  velX: number; velY: number; velZ: number;
  startScale: number; endScale: number;
  active: boolean;
}

/** Soft smoke particles (billboard sprites with smooth radial falloff) */
export class Smoke {
  group = new THREE.Group();
  private particles: Particle[] = [];
  private cursor = 0;

  constructor() {
    const tex = getSoftSmokeTexture();
    for (let i = 0; i < CONFIG.fx.maxSmoke; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        alphaTest: 0,
        depthWrite: false,
        blending: THREE.NormalBlending,
        color: 0xffffff,
      });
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
    p.sprite.material.opacity = 0.62 * 0.25;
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
      const fadeIn = 0.25 + 0.75 * Math.min(1, t / 0.1);
      const fadeOut = Math.pow(1 - t, 1.35);
      p.sprite.material.opacity = 0.62 * fadeIn * fadeOut;
    }
  }
}
