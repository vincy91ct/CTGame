import * as THREE from 'three';
import { mulberry32 } from '../utils';

interface BirdMesh {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  phase: number;
  angle: number;
  radius: number;
  speed: number;
  height: number;
  wobble: number;
}

let sharedBodyGeo: THREE.CapsuleGeometry | null = null;
let sharedWingGeoR: THREE.PlaneGeometry | null = null;
let sharedWingGeoL: THREE.PlaneGeometry | null = null;
let sharedHeadGeo: THREE.SphereGeometry | null = null;
let sharedBodyMat: THREE.MeshStandardMaterial | null = null;
let sharedHeadMat: THREE.MeshStandardMaterial | null = null;
const sharedWingMats = new Map<number, THREE.MeshStandardMaterial>();

function buildBird(rng: () => number): BirdMesh {
  if (!sharedBodyGeo) {
    sharedBodyGeo = new THREE.CapsuleGeometry(0.16, 0.42, 3, 8);
    sharedWingGeoR = new THREE.PlaneGeometry(1.35, 0.42);
    sharedWingGeoR.translate(0.68, 0, 0);
    sharedWingGeoR.rotateX(-Math.PI / 2);
    sharedWingGeoL = new THREE.PlaneGeometry(1.35, 0.42);
    sharedWingGeoL.translate(-0.68, 0, 0);
    sharedWingGeoL.rotateX(-Math.PI / 2);
    sharedHeadGeo = new THREE.SphereGeometry(0.13, 8, 6);
    sharedBodyMat = new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.8 });
    sharedHeadMat = new THREE.MeshStandardMaterial({ color: 0x2f333a, roughness: 0.8 });
  }
  const group = new THREE.Group();
  const body = new THREE.Mesh(sharedBodyGeo, sharedBodyMat!);
  body.rotation.x = Math.PI / 2;
  group.add(body);

  const wingCol = pickWing(rng, [0xf2f4f6, 0xe8ecf0, 0xccd4da]);
  let wingMat = sharedWingMats.get(wingCol);
  if (!wingMat) {
    wingMat = new THREE.MeshStandardMaterial({ color: wingCol, roughness: 0.7, side: THREE.DoubleSide });
    sharedWingMats.set(wingCol, wingMat);
  }
  const wingL = new THREE.Mesh(sharedWingGeoL!, wingMat);
  const wingR = new THREE.Mesh(sharedWingGeoR!, wingMat);
  group.add(wingL, wingR);

  const head = new THREE.Mesh(sharedHeadGeo!, sharedHeadMat!);
  head.position.set(0, 0.05, 0.35);
  group.add(head);

  return { group, wingL, wingR, phase: rng() * Math.PI * 2, angle: 0, radius: 1, speed: 0, height: 0, wobble: rng() * Math.PI * 2 };
}

function pickWing(rng: () => number, colors: number[]) {
  return colors[Math.floor(rng() * colors.length) % colors.length];
}

/** A small flock of circling birds above the city */
export class BirdFlock {
  group = new THREE.Group();
  private birds: BirdMesh[] = [];
  private center: { x: number; z: number };
  private baseHeight: number;
  private baseRadius: number;

  constructor(centerX: number, centerZ: number, rng: () => number) {
    this.center = { x: centerX, z: centerZ };
    this.baseHeight = 22 + rng() * 14;
    this.baseRadius = 26 + rng() * 18;
    const count = 5 + Math.floor(rng() * 2);
    for (let i = 0; i < count; i++) {
      const bird = buildBird(rng);
      bird.angle = (i / count) * Math.PI * 2 + rng() * 0.4;
      bird.radius = this.baseRadius + (rng() - 0.5) * 7;
      bird.speed = 0.42 + rng() * 0.25;  // radians/sec
      bird.height = this.baseHeight + (rng() - 0.5) * 6;
      bird.phase = rng() * Math.PI * 2;
      this.birds.push(bird);
      this.group.add(bird.group);
    }
  }

  update(dt: number, t: number) {
    for (const b of this.birds) {
      b.angle += b.speed * dt;
      const wobble = Math.sin(t * 0.7 + b.wobble) * 2.2;
      const x = this.center.x + Math.cos(b.angle) * b.radius;
      const z = this.center.z + Math.sin(b.angle) * b.radius;
      const y = b.height + Math.sin(t * 1.8 + b.wobble) * 1.4 + wobble * 0.15;
      b.group.position.set(x, y, z);
      // heading = tangent direction
      const tx = -Math.sin(b.angle) * b.radius;
      const tz = Math.cos(b.angle) * b.radius;
      b.group.rotation.y = Math.atan2(tx, tz);
      // flap
      const flap = Math.sin(t * 10.5 + b.phase) * 0.55 + 0.18;
      b.wingL.rotation.z = -flap;
      b.wingR.rotation.z = flap;
    }
  }
}
