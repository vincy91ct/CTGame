import * as THREE from 'three';
import { CONFIG } from '../config';

interface Tracer {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  active: boolean;
}

/** Bullet tracers, muzzle flash, ammo and reload — the shooting half of combat. */
export class Combat {
  group = new THREE.Group();
  mag = CONFIG.combat.magSize;
  reserve = CONFIG.combat.reserveStart;
  reloading = false;
  reloadT = 0;
  private fireCd = 0;
  private tracers: Tracer[] = [];
  private sparksPool: THREE.Mesh[] = [];
  private flashT = 0;
  recoil = 0;
  private cursor = 0;

  constructor(scene: THREE.Scene) {
    // tracer pool (thin stretched boxes, additive) — 36 slots for full-auto AR + police squads
    const sharedTracerGeo = new THREE.BoxGeometry(0.085, 0.085, 1);
    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(
        sharedTracerGeo,
        new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      mesh.visible = false;
      scene.add(mesh);
      this.tracers.push({ mesh, age: 0, life: 0.095, active: false });
    }
    // muzzle flash pool
    const sharedFlashGeo = new THREE.SphereGeometry(0.32, 8, 6);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(
        sharedFlashGeo,
        new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      m.visible = false;
      scene.add(m);
      this.sparksPool.push(m);
    }
    scene.add(this.group);
  }

  get reloadingPct(): number {
    if (!this.reloading) return 0;
    return Math.min(1, this.reloadT / CONFIG.combat.reloadTime);
  }

  get isEmpty(): boolean { return this.mag <= 0; }

  startReload(): boolean {
    if (this.reloading || this.mag >= CONFIG.combat.magSize || this.reserve <= 0) return false;
    this.reloading = true;
    this.reloadT = 0;
    return true;
  }

  update(dt: number): { reloaded: boolean } {
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.recoil = Math.max(0, this.recoil - dt * 5.5);
    this.flashT = Math.max(0, this.flashT - dt);

    let reloaded = false;
    if (this.reloading) {
      this.reloadT += dt;
      if (this.reloadT >= CONFIG.combat.reloadTime) {
        const need = CONFIG.combat.magSize - this.mag;
        const take = Math.min(need, this.reserve);
        this.mag += take;
        this.reserve -= take;
        this.reloading = false;
        this.reloadT = 0;
        reloaded = true;
      }
    }

    // tracers fade
    for (const t of this.tracers) {
      if (!t.active) continue;
      t.age += dt;
      if (t.age >= t.life) { t.active = false; t.mesh.visible = false; continue; }
      (t.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95 * (1 - t.age / t.life);
    }
    // muzzle flash pool fade
    for (const m of this.sparksPool) {
      if (!m.visible) continue;
      m.scale.multiplyScalar(1.09);
      (m.material as THREE.MeshBasicMaterial).opacity -= dt * 9;
      if ((m.material as THREE.MeshBasicMaterial).opacity <= 0.03) m.visible = false;
    }

    return { reloaded };
  }

  /** returns true and moves the gun — the caller should call bullet() afterwards */
  tryFire(): boolean {
    if (this.reloading || this.fireCd > 0) return false;
    if (this.mag <= 0) return false;
    this.fireCd = 1 / CONFIG.combat.fireRate;
    this.mag -= 1;
    this.recoil = Math.min(1, this.recoil + 0.55);
    return true;
  }

  /** fires the visual: tracer from -> to + muzzle flash */
  bullet(
    from: THREE.Vector3,
    to: THREE.Vector3,
    opts?: { color?: number; thickness?: number; life?: number; flashColor?: number },
  ) {
    const tracer = this.tracers.find((t) => !t.active) ?? this.tracers[0];
    const dist = from.distanceTo(to);
    const thick = opts?.thickness ?? 1.0;
    tracer.active = true;
    tracer.age = 0;
    tracer.life = opts?.life ?? 0.095;
    tracer.mesh.visible = true;
    tracer.mesh.position.copy(from).lerp(to, 0.5);
    tracer.mesh.lookAt(to);
    tracer.mesh.scale.set(thick, thick, Math.max(0.001, dist));
    const mat = tracer.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(opts?.color ?? 0xffe9a8);
    mat.opacity = 0.96;

    // muzzle flash chunk
    const flash = this.sparksPool[this.cursor];
    this.cursor = (this.cursor + 1) % this.sparksPool.length;
    flash.visible = true;
    flash.position.copy(from);
    flash.scale.setScalar(thick * 0.95);
    const fmat = flash.material as THREE.MeshBasicMaterial;
    fmat.color.setHex(opts?.flashColor ?? opts?.color ?? 0xffe28a);
    fmat.opacity = 0.95;
  }
}
