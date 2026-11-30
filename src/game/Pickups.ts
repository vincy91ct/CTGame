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

/** Spinning crates dropped in the world — armor and health pickups. */
export class Pickups {
  group = new THREE.Group();
  list: Pickup[] = [];
  time = 0;

  add(kind: PickupKind, x: number, z: number) {
    const mesh = new THREE.Group();
    const colors = kind === 'armor' ? 0x35c07f : 0xff5b64;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 1.15, 1.15),
      new THREE.MeshStandardMaterial({ color: 0x22303f, roughness: 0.55, metalness: 0.1 })
    );
    box.position.y = 1.15;
    box.castShadow = true;
    mesh.add(box);

    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.72, 0.72),
      new THREE.MeshStandardMaterial({ color: colors, emissive: colors, emissiveIntensity: 0.8, roughness: 0.4 })
    );
    glow.position.y = 1.15;
    mesh.add(glow);

    // shape: shield-ish for armor, plus for health
    let sign: THREE.Mesh;
    if (kind === 'armor') {
      sign = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.22, 4), new THREE.MeshStandardMaterial({ color: 0xdffcf0, emissive: 0x35c07f, emissiveIntensity: 0.6, roughness: 0.4 }));
      sign.position.y = 2.15;
      sign.rotation.y = Math.PI / 4;
    } else {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.16), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff5b64, emissiveIntensity: 0.5, roughness: 0.4 }));
      const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.6, 0.16), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xff5b64, emissiveIntensity: 0.5, roughness: 0.4 }));
      sign = new THREE.Group() as unknown as THREE.Mesh;
      sign.add(arm); sign.add(arm2);
      sign.position.y = 2.15;
    }
    mesh.add(sign);

    mesh.position.set(x, 0, z);
    this.group.add(mesh);
    this.list.push({ kind, x, z, active: true, mesh, baseY: 0, phase: Math.random() * Math.PI * 2 });
  }

  /** returns kind of pickup collected this frame, or null */
  update(dt: number, px: number, pz: number, collectRadius = 2.3): PickupKind | null {
    this.time += dt;
    for (const p of this.list) {
      if (!p.active) continue;
      p.mesh.rotation.y += dt * 1.7;
      p.mesh.position.y = Math.sin(this.time * 2.1 + p.phase) * 0.28;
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
