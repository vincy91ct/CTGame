import * as THREE from 'three';

let cachedFireTex: THREE.CanvasTexture | null = null;
function getFireTexture(): THREE.CanvasTexture {
  if (cachedFireTex) return cachedFireTex;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  const lobes = [
    { x: cx, y: cy, r: 92, a: 0.92 },
    { x: cx - 22, y: cy - 16, r: 62, a: 0.55 },
    { x: cx + 24, y: cy - 14, r: 58, a: 0.52 },
    { x: cx - 14, y: cy + 22, r: 60, a: 0.48 },
    { x: cx + 18, y: cy + 20, r: 56, a: 0.45 },
    { x: cx, y: cy - 28, r: 54, a: 0.46 },
  ];
  for (const p of lobes) {
    const g = ctx.createRadialGradient(p.x, p.y, p.r * 0.06, p.x, p.y, p.r);
    g.addColorStop(0, `rgba(255,255,255,${p.a})`);
    g.addColorStop(0.45, `rgba(255,248,236,${p.a * 0.52})`);
    g.addColorStop(1, 'rgba(255,240,220,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smooth radial falloff mask so alpha reaches 0 well inside quad edges
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(cx, cy, size * 0.08, cx, cy, size * 0.47);
  mask.addColorStop(0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.55, 'rgba(255,255,255,0.72)');
  mask.addColorStop(0.84, 'rgba(255,255,255,0.18)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  cachedFireTex = tex;
  return tex;
}

interface FireP {
  sprite: THREE.Sprite;
  age: number; life: number;
  velX: number; velY: number; velZ: number;
  startScale: number; endScale: number;
  active: boolean;
}

/** Rising fire puffs — additive blending, HDR-boosted warm colors for crisp bloom */
export class Fire {
  group = new THREE.Group();
  private particles: FireP[] = [];
  private cursor = 0;

  constructor(count = 72) {
    const tex = getFireTexture();
    const colors = [0xffdf9a, 0xffb342, 0xff7e2b, 0xff5e1f, 0xfff4d6];
    const hdrBoost = [2.25, 2.15, 2.0, 1.9, 2.4];
    for (let i = 0; i < count; i++) {
      const idx = i % colors.length;
      const col = new THREE.Color(colors[idx]).multiplyScalar(hdrBoost[idx]);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        alphaTest: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: col,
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
    p.sprite.material.opacity = 0.92;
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
      p.sprite.material.opacity = 0.92 * Math.pow(1 - t, 1.35);
    }
  }
}
