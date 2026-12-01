import * as THREE from 'three';

/** Holographic diegetic arrow ring around the player, pointing at the active objective. */
export class ObjectiveArrow {
  group = new THREE.Group();
  private ring: THREE.Mesh;
  private chevron: THREE.Mesh;
  private ringMat: THREE.MeshBasicMaterial;
  private chevronMat: THREE.MeshBasicMaterial;
  private time = 0;
  visible = false;

  constructor() {
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.8, 40), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.08;
    this.group.add(this.ring);

    this.chevronMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    // triangle chevron
    const tri = new THREE.BufferGeometry();
    const verts = new Float32Array([
      0, 0, -0.75,
      -0.45, 0, 0.55,
      0.45, 0, 0.55,
    ]);
    tri.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    tri.computeVertexNormals();
    this.chevron = new THREE.Mesh(tri, this.chevronMat);
    this.chevron.position.y = 0.1;
    this.group.add(this.chevron);

    this.group.visible = false;
  }

  setColor(hex: number) {
    this.ringMat.color.setHex(hex);
    this.chevronMat.color.setHex(hex);
  }

  /** show/hide. target = {x,z} of the objective. radius = lookout distance */
  update(dt: number, px: number, pz: number, target: { x: number; z: number } | null, groundY = 0) {
    this.time += dt;
    if (!target) { this.group.visible = false; this.visible = false; return; }
    this.visible = true;
    this.group.visible = true;

    const dx = target.x - px, dz = target.z - pz;
    const d = Math.hypot(dx, dz);
    if (d < 2.6) { this.group.visible = false; return; }

    this.group.position.set(px, groundY, pz);
    // chevron at edge pointing outward, bobbing toward the target
    const dist = Math.min(d - 0.9, 2.55);
    const ang = Math.atan2(dx, dz);
    this.chevron.position.set(Math.sin(ang) * dist, 0.1 + Math.sin(this.time * 4) * 0.12, Math.cos(ang) * dist);
    this.chevron.rotation.y = ang;
    this.chevron.scale.setScalar(0.9 + Math.sin(this.time * 4) * 0.12);

    const pulse = 0.45 + Math.sin(this.time * 3.2) * 0.18;
    this.ringMat.opacity = pulse;
    this.chevronMat.opacity = 0.65 + Math.sin(this.time * 3.2) * 0.2;
  }
}
