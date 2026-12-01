import * as THREE from 'three';

export type PickupKind = 'armor' | 'health';

export interface Pickup {
  kind: PickupKind;
  x: number; z: number;
  active: boolean;
  mesh: THREE.Group;
  baseY: number;
  phase: number;
}

let _sharedGeo: {
  box: THREE.BoxGeometry;
  glow: THREE.BoxGeometry;
  shield: THREE.CylinderGeometry;
  armH: THREE.BoxGeometry;
  armV: THREE.BoxGeometry;
} | null = null;
let _sharedMat: {
  crate: THREE.MeshStandardMaterial;
  armorGlow: THREE.MeshStandardMaterial;
  healthGlow: THREE.MeshStandardMaterial;
  armorSign: THREE.MeshStandardMaterial;
  healthSign: THREE.MeshStandardMaterial;
} | null = null;

function ensureShared() {
  if (!_sharedGeo) {
    _sharedGeo = {
      box: new THREE.BoxGeometry(0.85, 0.85, 0.85),
      glow: new THREE.BoxGeometry(0.54, 0.54, 0.54),
      shield: new THREE.CylinderGeometry(0.32, 0.32, 0.16, 4),
      armH: new THREE.BoxGeometry(0.46, 0.13, 0.13),
      armV: new THREE.BoxGeometry(0.13, 0.46, 0.13),
    };
  }
  if (!_sharedMat) {
    _sharedMat = {
      crate: new THREE.MeshStandardMaterial({ color: 0x22303f, roughness: 0.55, metalness: 0.1 }),
      armorGlow: new THREE.MeshStandardMaterial({ color: 0x35c07f, emissive: 0x35c07f, emissiveIntensity: 0.8, roughness: 0.4 }),
      healthGlow: new THREE.MeshStandardMaterial({ color: 0xff5b64, emissive: 0xff5b64, emissiveIntensity: 0.8, roughness: 0.4 }),
      armorSign: new THREE.MeshStandardMaterial({ color: 0xdffcf0, emissive: 0x35c07f, emissiveIntensity: 0.6, roughness: 0.4 }),
      healthSign: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff5b64, emissiveIntensity: 0.5, roughness: 0.4 }),
    };
  }
  return { g: _sharedGeo, m: _sharedMat };
}

/** Spinning crates dropped in the world — armor and health pickups. */
export class Pickups {
  group = new THREE.Group();
  list: Pickup[] = [];
  time = 0;

  add(kind: PickupKind, x: number, z: number, baseY = 0) {
    const { g, m } = ensureShared();
    const mesh = new THREE.Group();
    const box = new THREE.Mesh(g.box, m.crate);
    box.position.y = 0.92;
    box.castShadow = true;
    mesh.add(box);

    const glow = new THREE.Mesh(g.glow, kind === 'armor' ? m.armorGlow : m.healthGlow);
    glow.position.y = 0.92;
    mesh.add(glow);

    if (kind === 'armor') {
      const sign = new THREE.Mesh(g.shield, m.armorSign);
      sign.position.y = 1.72;
      sign.rotation.y = Math.PI / 4;
      mesh.add(sign);
    } else {
      const sign = new THREE.Group();
      sign.add(new THREE.Mesh(g.armH, m.healthSign));
      sign.add(new THREE.Mesh(g.armV, m.healthSign));
      sign.position.y = 1.72;
      mesh.add(sign);
    }

    mesh.position.set(x, baseY, z);
    this.group.add(mesh);
    this.list.push({ kind, x, z, active: true, mesh, baseY, phase: Math.random() * Math.PI * 2 });
  }

  /** returns kind of pickup collected this frame, or null */
  update(dt: number, px: number, pz: number, collectRadius = 2.0): PickupKind | null {
    this.time += dt;
    for (const p of this.list) {
      if (!p.active) continue;
      p.mesh.rotation.y += dt * 1.7;
      p.mesh.position.y = p.baseY + Math.sin(this.time * 2.1 + p.phase) * 0.28;
      const d = Math.hypot(px - p.x, pz - p.z);
      if (d < collectRadius) {
        p.active = false;
        p.mesh.visible = false;
        return p.kind;
      }
    }
    return null;
  }
}
