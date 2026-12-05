import * as THREE from 'three';
import { mulberry32 } from '../../utils';
import type { Point2D } from '../orientedFrame';
import {
  GIARDINO_PROSERPINA_SOUTH_POLYGON,
  GIARDINO_PROSERPINA_Y,
} from '../sectors/piazzaMartiriLayout';
import {
  PROSERPINA_CHORISIA_POS,
  PROSERPINA_FOUNTAIN_CENTER,
} from './vialeAfricaLayout';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

/**
 * Museum-grade 1:1 3D Rebuild of:
 *  1. Fontana del Ratto di Proserpina (Giulio Moschetti, 1904) in front of Stazione
 *     Catania Centrale:
 *       - Naturalistic irregular concrete-curb pool with dark shimmering reflective water;
 *       - Animated parabolic "corona" water-jet spray arcs & base foam shimmer;
 *       - Sculpted dark volcanic-rock central crag & foreground grotto outcrop;
 *       - 4 composite multi-part rearing sea-horses (hippocampi) + 4 sculpted sirens/nymphs;
 *       - Towering crowning sculptural group of muscular bearded Pluto (Ade) lifting
 *         twisting Proserpina (Persefone) with raised arms in weathered pale-grey stone cement;
 *       - Warm monumental uplights synchronized with night lighting.
 *  2. Giardino della Fontana di Proserpina:
 *       - Green lawn surround right beside the fountain featuring the iconic blooming pink
 *         Chorisia / Ceiba speciosa (silk-floss tree) & fan palms framing Stazione Centrale;
 *       - Triangular south park nestled cleanly between Via VI Aprile & Passeggiata alla Marina
 *         with curved stone walkways, mature umbrella stone pines, palms, benches & lamps.
 */

export interface ProserpinaFountainHandle {
  update: (elapsed: number) => void;
}

function makeCanvasTex(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repX = 1,
  repY = 1,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function extrudeWorldPolygon(poly: readonly Point2D[], depthY: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(poly[0][0], -poly[0][1]);
  for (let i = 1; i < poly.length; i++) {
    shape.lineTo(poly[i][0], -poly[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: depthY, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function createNaturalisticBasinShape(baseRadius: number, radialInset = 0): THREE.Shape {
  const shape = new THREE.Shape();
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    // Subtle organic naturalistic lobes echoing Giulio Moschetti's irregular 1904 pool rim
    const r =
      baseRadius -
      radialInset +
      Math.sin(a * 3 + 0.4) * 0.34 +
      Math.cos(a * 5 - 0.7) * 0.16;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

/**
 * Builds one composite multi-part rearing Hippocampus (sea-horse) bursting radially outward
 * from the volcanic crag: muscular barrel, arched neck, sculpted head + mane, rearing front
 * legs, and coiled serpentine fish tail with fanned fin.
 */
function buildRearingHippocampus(
  stoneMat: THREE.Material,
  darkAccentMat: THREE.Material,
): THREE.Group {
  const h = new THREE.Group();

  // Muscular equine barrel / chest
  const barrel = new THREE.Mesh(new THREE.SphereGeometry(0.56, 12, 10), stoneMat);
  barrel.scale.set(0.88, 1.08, 1.48);
  barrel.position.set(0, 0.72, 0.25);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  h.add(barrel);

  // Powerful arched neck via smooth TubeGeometry
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.92, 0.52),
    new THREE.Vector3(0, 1.48, 0.76),
    new THREE.Vector3(0, 1.98, 0.98),
    new THREE.Vector3(0, 2.16, 1.32),
  ]);
  const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 12, 0.28, 10, false), stoneMat);
  neck.castShadow = true;
  h.add(neck);

  // Sculpted equine head & forward-stretching muzzle
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.29, 10, 8), stoneMat);
  skull.scale.set(0.85, 0.92, 1.35);
  skull.position.set(0, 2.14, 1.36);
  skull.rotation.x = 0.32;
  skull.castShadow = true;
  h.add(skull);

  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.56, 8), stoneMat);
  muzzle.position.set(0, 1.98, 1.72);
  muzzle.rotation.x = Math.PI * 0.42;
  muzzle.castShadow = true;
  h.add(muzzle);

  // Carved stone ears & dynamic windswept mane crest along the back of the neck
  for (const sx of [-0.14, 0.14]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 5), stoneMat);
    ear.position.set(sx, 2.42, 1.24);
    ear.rotation.x = -0.25;
    h.add(ear);
  }
  const maneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2.32, 1.15),
    new THREE.Vector3(0, 1.95, 0.72),
    new THREE.Vector3(0, 1.4, 0.42),
  ]);
  const mane = new THREE.Mesh(new THREE.TubeGeometry(maneCurve, 8, 0.11, 6, false), darkAccentMat);
  h.add(mane);

  // Two rearing equine forelegs pawing dramatically above the water
  for (const side of [-1, 1]) {
    const upperLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.72, 7), stoneMat);
    upperLeg.position.set(side * 0.32, 0.74, 0.98);
    upperLeg.rotation.x = Math.PI * 0.34 - (side > 0 ? 0.18 : -0.1);
    upperLeg.castShadow = true;
    h.add(upperLeg);

    const lowerLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.65, 7), stoneMat);
    lowerLeg.position.set(side * 0.34, 0.46 + (side > 0 ? 0.18 : 0), 1.44);
    lowerLeg.rotation.x = Math.PI * 0.18;
    lowerLeg.castShadow = true;
    h.add(lowerLeg);
  }

  // Coiled serpentine fish tail curving back into the central crag + scalloped caudal fin
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.56, -0.35),
    new THREE.Vector3(0.28, 0.35, -0.95),
    new THREE.Vector3(0.12, 0.72, -1.45),
    new THREE.Vector3(-0.18, 0.45, -1.85),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.21, 8, false), stoneMat);
  tail.castShadow = true;
  h.add(tail);

  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.55, 5), darkAccentMat);
  fin.scale.set(0.35, 1.0, 1.25);
  fin.position.set(-0.24, 0.56, -2.02);
  fin.rotation.x = -0.65;
  h.add(fin);

  return h;
}

/**
 * Builds a sculpted siren/nymph twisting amid the foaming rocks between the sea-horses.
 */
function buildSculptedSiren(stoneMat: THREE.Material): THREE.Group {
  const s = new THREE.Group();
  // Curving lower body resting on the rocks
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.22, -0.45),
    new THREE.Vector3(0.12, 0.42, 0.0),
    new THREE.Vector3(0, 0.78, 0.32),
  ]);
  s.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 10, 0.18, 8, false), stoneMat));
  // Torso & head
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.62, 8), stoneMat);
  torso.position.set(0, 1.04, 0.38);
  torso.rotation.x = 0.28;
  torso.castShadow = true;
  s.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), stoneMat);
  head.position.set(0, 1.42, 0.5);
  s.add(head);
  // Outstretched expressive arm toward the sky
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.68, 6), stoneMat);
  arm.position.set(0.24, 1.38, 0.56);
  arm.rotation.z = -0.62;
  arm.rotation.x = 0.32;
  s.add(arm);
  return s;
}

/**
 * Builds the iconic crowning 1904 sculptural group by Giulio Moschetti:
 * Muscular bearded Pluto (Ade) striding atop the volcanic pinnacle while powerfully
 * lifting twisting Proserpina (Persefone) with both arms raised in struggle.
 */
function buildPlutoAndProserpinaGroup(
  stoneMat: THREE.Material,
  shadowStoneMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'PlutoAndProserpinaSculpture';

  // --- PLUTO (ADE) ---
  // Powerful striding legs anchored on the crag
  const pLeftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 1.35, 10), stoneMat);
  pLeftLeg.position.set(-0.28, 0.66, 0.06);
  pLeftLeg.rotation.z = 0.14;
  pLeftLeg.castShadow = true;
  g.add(pLeftLeg);

  const pRightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 1.4, 10), stoneMat);
  pRightLeg.position.set(0.24, 0.68, -0.14);
  pRightLeg.rotation.z = -0.12;
  pRightLeg.rotation.x = -0.18;
  pRightLeg.castShadow = true;
  g.add(pRightLeg);

  // Flowing sculpted stone cloak/drapery sweeping behind Pluto's legs
  const drapeGeo = new THREE.ConeGeometry(0.58, 1.65, 8);
  const drape = new THREE.Mesh(drapeGeo, shadowStoneMat);
  drape.scale.set(0.85, 1.0, 0.55);
  drape.position.set(-0.34, 0.92, -0.34);
  drape.rotation.z = 0.22;
  drape.castShadow = true;
  g.add(drape);

  // Broad muscular torso & shoulders
  const pTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 1.12, 12), stoneMat);
  pTorso.position.set(-0.08, 1.76, -0.02);
  pTorso.rotation.z = -0.12;
  pTorso.castShadow = true;
  g.add(pTorso);

  const pShoulders = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 10), stoneMat);
  pShoulders.scale.set(1.22, 0.72, 0.78);
  pShoulders.position.set(-0.04, 2.24, -0.02);
  pShoulders.castShadow = true;
  g.add(pShoulders);

  // Bearded classical head of Pluto turned intensely toward Proserpina
  const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), stoneMat);
  pHead.scale.set(0.92, 1.14, 0.98);
  pHead.position.set(-0.18, 2.66, 0.04);
  pHead.rotation.y = 0.45;
  pHead.castShadow = true;
  g.add(pHead);
  const pBeard = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 7), shadowStoneMat);
  pBeard.position.set(-0.1, 2.48, 0.14);
  pBeard.rotation.x = Math.PI;
  g.add(pBeard);

  // Pluto's muscular gripping arms wrapping firmly around Proserpina's waist & thigh
  const pRightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.95, 8), stoneMat);
  pRightArm.position.set(0.28, 2.02, 0.26);
  pRightArm.rotation.z = 0.92;
  pRightArm.rotation.x = 0.35;
  pRightArm.castShadow = true;
  g.add(pRightArm);

  const pLeftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.88, 8), stoneMat);
  pLeftArm.position.set(-0.14, 1.78, 0.36);
  pLeftArm.rotation.z = -1.12;
  pLeftArm.rotation.x = 0.48;
  pLeftArm.castShadow = true;
  g.add(pLeftArm);

  // --- PROSERPINA (PERSEFONE) ---
  // Lifted high across Pluto's right side, twisting dramatically skyward
  const sHip = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), stoneMat);
  sHip.position.set(0.32, 1.92, 0.24);
  sHip.castShadow = true;
  g.add(sHip);

  // Proserpina's bent struggling legs lifted off the rock
  const sLeg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.92, 8), stoneMat);
  sLeg1.position.set(0.46, 1.48, 0.42);
  sLeg1.rotation.x = 0.55;
  sLeg1.rotation.z = -0.25;
  sLeg1.castShadow = true;
  g.add(sLeg1);

  const sLeg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.095, 0.95, 8), stoneMat);
  sLeg2.position.set(0.56, 1.38, 0.06);
  sLeg2.rotation.z = 0.22;
  sLeg2.rotation.x = -0.28;
  sLeg2.castShadow = true;
  g.add(sLeg2);

  // Slender arching torso leaning back against Pluto's grasp
  const sTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.88, 10), stoneMat);
  sTorso.position.set(0.44, 2.42, 0.22);
  sTorso.rotation.z = -0.24;
  sTorso.rotation.x = -0.14;
  sTorso.castShadow = true;
  g.add(sTorso);

  // Sculpted head of Proserpina turning away in plea
  const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), stoneMat);
  sHead.scale.set(0.92, 1.08, 0.96);
  sHead.position.set(0.54, 2.98, 0.2);
  sHead.castShadow = true;
  g.add(sHead);

  // Iconic raised struggling arms (creating the unmistakable silhouette from `image_5a37cec0.png`)
  const sLeftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.88, 8), stoneMat);
  sLeftArm.position.set(0.22, 3.04, 0.22);
  sLeftArm.rotation.z = 0.62;
  sLeftArm.castShadow = true;
  g.add(sLeftArm);

  const sRightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.86, 8), stoneMat);
  sRightArm.position.set(0.84, 3.02, 0.16);
  sRightArm.rotation.z = -0.52;
  sRightArm.castShadow = true;
  g.add(sRightArm);

  return g;
}

/**
 * Builds the signature blooming pink Chorisia / Ceiba speciosa (silk-floss tree) standing
 * immediately behind Fontana del Ratto di Proserpina facing Stazione Catania Centrale
 * (clearly prominent in the user's real photo `image_5a37cec0.png`).
 */
function buildBloomingChorisiaTree(
  x: number,
  baseY: number,
  z: number,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, baseY, z);
  g.name = 'ChorisiaSpeciosaProserpina';

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x6b675c, roughness: 0.9, metalness: 0.03 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x457537, roughness: 0.82, metalness: 0.02 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xdf7ca4, roughness: 0.7, metalness: 0.02 });
  const softPinkMat = new THREE.MeshStandardMaterial({ color: 0xf1a8c4, roughness: 0.72, metalness: 0.02 });

  // Swollen bottle-shaped Chorisia trunk via LatheGeometry
  const trunkProfile = [
    new THREE.Vector2(0.58, 0),
    new THREE.Vector2(0.64, 0.9),
    new THREE.Vector2(0.52, 2.2),
    new THREE.Vector2(0.38, 3.6),
    new THREE.Vector2(0.32, 4.4),
  ];
  const trunk = new THREE.Mesh(new THREE.LatheGeometry(trunkProfile, 12), barkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Spreading gnarled primary boughs
  const branchSpecs: readonly [number, number, number, number, number][] = [
    [0.9, 5.2, 0.5, 0.52, -0.35],
    [-1.1, 5.4, 0.3, -0.58, -0.22],
    [0.3, 5.6, -1.0, 0.25, 0.58],
    [-0.5, 5.3, -0.9, -0.38, 0.45],
    [1.4, 4.9, -0.4, 0.75, 0.25],
  ];
  for (const [bx, by, bz, rz, rx] of branchSpecs) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.22, 3.2, 7), barkMat);
    br.position.set(bx, by, bz);
    br.rotation.set(rx, 0, rz);
    br.castShadow = true;
    g.add(br);
  }

  // Broad airy leafy umbrella canopy
  const canopyCenters: readonly [number, number, number, number][] = [
    [0, 7.2, 0, 2.6],
    [2.1, 6.7, 0.9, 2.1],
    [-2.2, 6.9, 0.6, 2.15],
    [0.8, 7.1, -1.9, 2.0],
    [-1.2, 6.8, -1.7, 1.95],
    [2.6, 6.2, -0.8, 1.75],
  ];
  for (const [cx, cy, cz, r] of canopyCenters) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
    puff.position.set(cx, cy, cz);
    puff.scale.set(1.18, 0.64, 1.12);
    puff.castShadow = true;
    puff.receiveShadow = true;
    g.add(puff);
  }

  // Vivid pink Chorisia speciosa blossom clusters scattered across the sunlit crown
  const rng = mulberry32(1904);
  const blossomGeo = new THREE.DodecahedronGeometry(0.32, 0);
  const blossomCount = 46;
  const pinkInst = new THREE.InstancedMesh(blossomGeo, pinkMat, Math.ceil(blossomCount * 0.6));
  const softInst = new THREE.InstancedMesh(blossomGeo, softPinkMat, Math.floor(blossomCount * 0.4));
  const dummy = new THREE.Object3D();
  let pIdx = 0;
  let sIdx = 0;
  for (let i = 0; i < blossomCount; i++) {
    const a = rng() * Math.PI * 2;
    const rad = 0.8 + rng() * 3.8;
    const y = 6.2 + rng() * 2.4;
    dummy.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad);
    dummy.rotation.set(rng() * 3, rng() * 3, 0);
    const sc = 0.72 + rng() * 0.65;
    dummy.scale.set(sc, sc * 0.75, sc);
    dummy.updateMatrix();
    if (i % 5 < 3 && pIdx < pinkInst.count) {
      pinkInst.setMatrixAt(pIdx++, dummy.matrix);
    } else if (sIdx < softInst.count) {
      softInst.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  pinkInst.instanceMatrix.needsUpdate = true;
  softInst.instanceMatrix.needsUpdate = true;
  pinkInst.computeBoundingSphere();
  softInst.computeBoundingSphere();
  g.add(pinkInst, softInst);

  return g;
}

/**
 * Mounts the rebuilt 1904 Fontana del Ratto di Proserpina + its green forecourt garden
 * (with Chorisia speciosa & palms) + the triangular Giardino di Proserpina south park
 * connecting Via VI Aprile and Passeggiata alla Marina.
 */
export function buildFontanaAndGiardinoProserpina(
  parent: THREE.Object3D,
  circles: { x: number; z: number; r: number }[],
): ProserpinaFountainHandle {
  const root = new THREE.Group();
  root.name = 'FontanaAndGiardinoProserpina';

  // Procedural textures for weathered 1904 sculpted stone-cement, dark Etna lava crag, and park lawn
  const cementTex = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#c5bfb4';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(19041);
      for (let i = 0; i < 3200; i++) {
        const v = 162 + Math.floor(rng() * 58);
        ctx.fillStyle = `rgb(${v},${v - 4},${v - 11})`;
        ctx.fillRect(rng() * s, rng() * s, 2.5, 2.5);
      }
    },
    2,
    2,
  );
  const lavaRockTex = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#33363b';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(19049);
      for (let i = 0; i < 3600; i++) {
        const v = 36 + Math.floor(rng() * 44);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        ctx.fillRect(rng() * s, rng() * s, 3, 2.5);
      }
    },
    2,
    2,
  );
  const grassTex = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#4d7c38';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(19057);
      for (let i = 0; i < 3400; i++) {
        const g = 104 + Math.floor(rng() * 48);
        ctx.fillStyle = `rgb(${Math.floor(g * 0.64)},${g},${Math.floor(g * 0.42)})`;
        ctx.fillRect(rng() * s, rng() * s, 2.2, 2.4);
      }
    },
    0.16,
    0.16,
  );

  const sculptureStoneMat = new THREE.MeshStandardMaterial({
    map: cementTex,
    roughness: 0.66,
    metalness: 0.04,
  });
  const sculptureShadowMat = new THREE.MeshStandardMaterial({
    color: 0xa29a8d,
    roughness: 0.74,
    metalness: 0.04,
  });
  const poolCurbMat = new THREE.MeshStandardMaterial({
    color: 0x8b8a87,
    roughness: 0.72,
    metalness: 0.06,
  });
  const lavaCragMat = new THREE.MeshStandardMaterial({
    map: lavaRockTex,
    roughness: 0.86,
    metalness: 0.08,
  });
  const darkWaterMat = new THREE.MeshStandardMaterial({
    color: 0x1c353a,
    emissive: new THREE.Color(0x0b1f24),
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.42,
    transparent: true,
    opacity: 0.92,
  });
  const sprayMat = new THREE.MeshStandardMaterial({
    color: 0xeaf6fb,
    emissive: new THREE.Color(0xbce0ee),
    emissiveIntensity: 0.42,
    roughness: 0.18,
    metalness: 0.05,
    transparent: true,
    opacity: 0.66,
  });
  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xf4fafc,
    roughness: 0.4,
    transparent: true,
    opacity: 0.56,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    roughness: 0.94,
    metalness: 0.02,
  });
  const basaltCurbMat = new THREE.MeshStandardMaterial({
    color: 0x3b4047,
    roughness: 0.86,
    metalness: 0.08,
  });
  const walkwayMat = new THREE.MeshStandardMaterial({
    color: 0x999ea2,
    roughness: 0.82,
    metalness: 0.04,
  });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4635, roughness: 0.92 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
  const palmBarkMat = new THREE.MeshStandardMaterial({ color: 0x715a44, roughness: 0.94 });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    color: 0x437435,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });
  const benchIronMat = new THREE.MeshStandardMaterial({ color: 0x242a30, roughness: 0.45, metalness: 0.7 });
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0x704c2f, roughness: 0.84 });
  const uplightMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: new THREE.Color(0xffd284),
    emissiveIntensity: 1.65,
    roughness: 0.2,
  });

  // =========================================================================
  // 1. UNIFIED TRIANGULAR GIARDINO DI PROSERPINA PARK (SW OF PIAZZA GIOVANNI XXIII)
  // =========================================================================
  const proX = PROSERPINA_FOUNTAIN_CENTER.x;
  const proZ = PROSERPINA_FOUNTAIN_CENTER.z;
  const fY = GIARDINO_PROSERPINA_Y;

  {
    const park = new THREE.Group();
    park.name = 'GiardinoDiProserpinaPark';

    // Lush lawn + volcanic basalt border curb strictly inside the real triangular park
    const slab = new THREE.Mesh(
      extrudeWorldPolygon(GIARDINO_PROSERPINA_SOUTH_POLYGON, GIARDINO_PROSERPINA_Y),
      grassMat,
    );
    slab.receiveShadow = true;
    park.add(slab);

    for (let i = 0; i < GIARDINO_PROSERPINA_SOUTH_POLYGON.length; i++) {
      const a = GIARDINO_PROSERPINA_SOUTH_POLYGON[i];
      const b =
        GIARDINO_PROSERPINA_SOUTH_POLYGON[(i + 1) % GIARDINO_PROSERPINA_SOUTH_POLYGON.length];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, len + 0.18), basaltCurbMat);
      curb.position.set((a[0] + b[0]) * 0.5, GIARDINO_PROSERPINA_Y + 0.04, (a[1] + b[1]) * 0.5);
      curb.rotation.y = Math.atan2(dx, dz);
      curb.receiveShadow = true;
      park.add(curb);
    }

    // Circular stone viewing esplanade directly encircling Fontana di Proserpina inside the park
    const plazaRing = new THREE.Mesh(
      new THREE.CylinderGeometry(9.2, 9.4, 0.045, 32),
      walkwayMat,
    );
    plazaRing.position.set(proX, GIARDINO_PROSERPINA_Y + 0.012, proZ);
    plazaRing.receiveShadow = true;
    park.add(plazaRing);

    // Curved stone footpaths linking Via VI Aprile, the fountain esplanade, and Passeggiata alla Marina
    const pathSegments: readonly [Point2D, Point2D][] = [
      [[1014.5, -455.0], [1031.0, -472.0]],
      [[1031.0, -472.0], [1044.0, -484.0]],
      [[1052.0, -488.0], [1067.5, -497.5]],
      [[1052.0, -488.0], [1061.5, -478.0]],
    ];
    for (const [a, b] of pathSegments) {
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.04, len + 1.0), walkwayMat);
      seg.position.set((a[0] + b[0]) * 0.5, GIARDINO_PROSERPINA_Y + 0.015, (a[1] + b[1]) * 0.5);
      seg.rotation.y = Math.atan2(dx, dz);
      seg.receiveShadow = true;
      park.add(seg);
    }

    // Signature blooming pink Chorisia speciosa right behind the fountain facing Stazione Centrale
    park.add(buildBloomingChorisiaTree(PROSERPINA_CHORISIA_POS[0], GIARDINO_PROSERPINA_Y, PROSERPINA_CHORISIA_POS[1]));
    circles.push({ x: PROSERPINA_CHORISIA_POS[0], z: PROSERPINA_CHORISIA_POS[1], r: 0.65 });

    const natureCollector = getActiveCityNatureCollector();

    // Companion Mediterranean fan palms framing the fountain garden
    const gardenPalms: readonly [number, number, number][] = [
      [1041.0, -490.5, 0.96],
      [1066.5, -490.5, 0.88],
      [1030.0, -478.5, 0.92],
    ];
    if (natureCollector) {
      gardenPalms.forEach(([px, pz, ps], i) => {
        natureCollector.addTreeByHeight('palm', px, GIARDINO_PROSERPINA_Y, pz, 7.8 * ps, i * 1.7 + 0.3, px + pz);
        circles.push({ x: px, z: pz, r: 0.34 * ps });
      });
    } else {
      for (const [px, pz, ps] of gardenPalms) {
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * ps, 0.27 * ps, 4.6 * ps, 8), palmBarkMat);
        tr.position.set(px, GIARDINO_PROSERPINA_Y + 2.3 * ps, pz);
        tr.castShadow = true;
        park.add(tr);
        for (let f = 0; f < 7; f++) {
          const a = (f / 7) * Math.PI * 2;
          const fr = new THREE.Mesh(new THREE.ConeGeometry(0.42 * ps, 2.35 * ps, 5), palmFrondMat);
          fr.position.set(
            px + Math.cos(a) * 0.98 * ps,
            GIARDINO_PROSERPINA_Y + 4.55 * ps,
            pz + Math.sin(a) * 0.98 * ps,
          );
          fr.rotation.z = -Math.cos(a) * 1.05;
          fr.rotation.x = Math.sin(a) * 1.05;
          park.add(fr);
        }
        circles.push({ x: px, z: pz, r: 0.34 * ps });
      }
    }

    // Mature umbrella stone pines & tall plane trees matching real Google Maps aerial & Street View
    // (strictly clear of the 7.4 m fountain basin at [1052, -488] and Chorisia at [1062, -495.5])
    const pineSpecs: readonly [number, number, number][] = [
      [1007.5, -451.0, 1.16],
      [1019.5, -461.0, 1.2],
      [1027.0, -469.5, 1.14],
      [1036.5, -474.0, 1.18],
      [1043.0, -473.5, 1.12],
      [1065.5, -486.0, 1.16],
      [1055.0, -498.5, 1.1],
    ];
    if (natureCollector) {
      pineSpecs.forEach(([px, pz, ps], i) => {
        natureCollector.addTreeByHeight('pine', px, GIARDINO_PROSERPINA_Y, pz, 9.6 * ps, i * 1.3, i + 5);
        circles.push({ x: px, z: pz, r: 0.44 * ps });
      });
    } else {
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      const trunkInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.24, 0.38, 6.2, 8),
        trunkMat,
        pineSpecs.length,
      );
      const crownInst = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(3.3, 1),
        foliageMat,
        pineSpecs.length,
      );
      trunkInst.castShadow = crownInst.castShadow = true;
      crownInst.receiveShadow = true;
      const pinePalette = [0x356430, 0x3f7136, 0x2e592b, 0x45793a];
      pineSpecs.forEach(([px, pz, ps], i) => {
        dummy.position.set(px, GIARDINO_PROSERPINA_Y + 3.0 * ps, pz);
        dummy.rotation.set(0, i * 1.3, 0);
        dummy.scale.set(ps, ps, ps);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(px, GIARDINO_PROSERPINA_Y + 6.7 * ps, pz);
        dummy.scale.set(1.42 * ps, 0.6 * ps, 1.42 * ps);
        dummy.updateMatrix();
        crownInst.setMatrixAt(i, dummy.matrix);
        color.setHex(pinePalette[i % pinePalette.length]);
        crownInst.setColorAt(i, color);
        circles.push({ x: px, z: pz, r: 0.44 * ps });
      });
      trunkInst.instanceMatrix.needsUpdate = true;
      crownInst.instanceMatrix.needsUpdate = true;
      if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      crownInst.computeBoundingSphere();
      park.add(trunkInst, crownInst);
    }

    // Park benches facing Fontana di Proserpina and along the stone footpaths
    const benchSpecs: readonly [number, number, number][] = [
      [1027.0, -474.5, 0.62],
      [1039.5, -481.5, 0.72],
      [1044.5, -495.0, -0.35],
      [1059.5, -482.5, 2.35],
    ];
    for (const [bx, bz, byaw] of benchSpecs) {
      const b = new THREE.Group();
      b.position.set(bx, GIARDINO_PROSERPINA_Y + 0.02, bz);
      b.rotation.y = byaw;
      for (const sx of [-0.78, 0.78]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.44, 0.46), benchIronMat);
        leg.position.set(sx, 0.22, 0);
        b.add(leg);
      }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.45), benchWoodMat);
      seat.position.set(0, 0.45, 0);
      b.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.4, 0.055), benchWoodMat);
      back.position.set(0, 0.72, -0.2);
      back.rotation.x = -0.18;
      b.add(back);
      park.add(b);
    }

    root.add(park);
  }

  // =========================================================================
  // 2. FONTANA DEL RATTO DI PROSERPINA (GIULIO MOSCHETTI, 1904)
  // =========================================================================
  const fountain = new THREE.Group();
  fountain.name = 'FontanaDelRattoDiProserpina1904';
  fountain.position.set(proX, fY, proZ);

  // 2a. Stepped basalt footing + naturalistic irregular concrete-curb pool rim
  const outerFootShape = createNaturalisticBasinShape(7.22, 0);
  const outerFootGeo = new THREE.ExtrudeGeometry(outerFootShape, { depth: 0.3, bevelEnabled: false });
  outerFootGeo.rotateX(-Math.PI / 2);
  const footMesh = new THREE.Mesh(outerFootGeo, basaltCurbMat);
  footMesh.receiveShadow = true;
  fountain.add(footMesh);

  // Hollow thick naturalistic pool wall (outer irregular rim with inner basin cutout)
  const rimShape = createNaturalisticBasinShape(6.88, 0);
  const innerHole = createNaturalisticBasinShape(6.88, 0.64);
  rimShape.holes.push(innerHole);
  const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
    depth: 0.88,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  rimGeo.rotateX(-Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, poolCurbMat);
  rimMesh.position.y = 0.28;
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  fountain.add(rimMesh);

  // Pool interior floor & dark reflective shimmering water surface
  const waterShape = createNaturalisticBasinShape(6.35, 0);
  const waterGeo = new THREE.ExtrudeGeometry(waterShape, { depth: 0.08, bevelEnabled: false });
  waterGeo.rotateX(-Math.PI / 2);
  const waterMesh = new THREE.Mesh(waterGeo, darkWaterMat);
  waterMesh.position.y = 0.94;
  waterMesh.receiveShadow = true;
  waterMesh.name = 'proserpina-fountain-water';
  waterMesh.userData.noMerge = true;
  fountain.add(waterMesh);

  // 2b. Rugged central volcanic-rock outcrop ("scogliera") + dramatic foreground grotto rock
  const cragConfigs: readonly [number, number, number, number, number, number, number, boolean][] = [
    [0, 1.35, 0, 2.85, 1.15, 0.68, 1.1, false],
    [0.2, 2.35, -0.1, 2.05, 1.0, 0.88, 1.0, false],
    [-0.1, 3.25, 0.05, 1.25, 1.05, 0.92, 1.05, false],
    // Dark foreground volcanic rock arch/grotto clearly visible in `image_5a37cec0.png`
    [3.15, 1.32, 1.85, 1.35, 1.45, 0.76, 0.95, true],
    [-2.75, 1.22, 1.75, 1.18, 1.25, 0.62, 0.9, true],
    [1.75, 1.25, -2.85, 1.28, 1.2, 0.68, 1.0, true],
    [-1.95, 1.28, -2.55, 1.22, 1.15, 0.72, 0.95, true],
  ];
  for (const [rx, ry, rz, rad, sx, sy, sz, isLava] of cragConfigs) {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rad, 1),
      isLava ? lavaCragMat : sculptureShadowMat,
    );
    rock.position.set(rx, ry, rz);
    rock.scale.set(sx, sy, sz);
    rock.rotation.set(rx * 0.4, ry * 0.7, rz * 0.3);
    rock.castShadow = true;
    rock.receiveShadow = true;
    fountain.add(rock);
  }

  // 2c. Four composite multi-part rearing sea-horses (Hippocampi) bursting outward around the crag
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.2;
    const hippo = buildRearingHippocampus(sculptureStoneMat, sculptureShadowMat);
    hippo.position.set(Math.cos(a) * 2.15, 1.05, Math.sin(a) * 2.15);
    hippo.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
    fountain.add(hippo);
  }

  // 2d. Four sculpted sirens/nymphs twisting amid spray between the sea-horses
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.45;
    const siren = buildSculptedSiren(sculptureStoneMat);
    siren.position.set(Math.cos(a) * 2.25, 1.02, Math.sin(a) * 2.25);
    siren.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
    fountain.add(siren);
  }

  // 2e. Crowning Sculptural Group: Pluto (Ade) lifting Proserpina (Persefone)
  const heroGroup = buildPlutoAndProserpinaGroup(sculptureStoneMat, sculptureShadowMat);
  heroGroup.position.set(0, 3.85, 0);
  // Orient toward Piazza Papa Giovanni XXIII & Via VI Aprile
  heroGroup.rotation.y = -Math.PI * 0.72;
  fountain.add(heroGroup);

  // 2f. Animated parabolic peripheral "corona" water-jet arcs + central spray & foam rings
  const jetArcs: THREE.Mesh[] = [];
  const foamRings: THREE.Mesh[] = [];
  const arcCount = 12;
  for (let i = 0; i < arcCount; i++) {
    const a = (i / arcCount) * Math.PI * 2;
    const rOuter = 5.95;
    const rInner = 2.65 + (i % 2) * 0.55;
    const peakH = 2.35 + (i % 3) * 0.35;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(Math.cos(a) * rOuter, 1.1, Math.sin(a) * rOuter),
      new THREE.Vector3(Math.cos(a) * ((rOuter + rInner) * 0.5), peakH, Math.sin(a) * ((rOuter + rInner) * 0.5)),
      new THREE.Vector3(Math.cos(a) * rInner, 1.05, Math.sin(a) * rInner),
    );
    const arcMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.045, 5, false), sprayMat);
    arcMesh.userData.noMerge = true;
    fountain.add(arcMesh);
    jetArcs.push(arcMesh);
  }

  // Base splashing foam rings around the central crag & sea-horses
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.2;
    const foam = new THREE.Mesh(new THREE.RingGeometry(0.45, 1.25, 16), foamMat);
    foam.userData.noMerge = true;
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(Math.cos(a) * 3.15, 1.04, Math.sin(a) * 3.15);
    fountain.add(foam);
    foamRings.push(foam);
  }

  // 2g. Subtle warm monumental architectural uplight fixtures around the basin rim (night glow)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.22, 8), uplightMat);
    lamp.position.set(Math.cos(a) * 6.5, 1.26, Math.sin(a) * 6.5);
    fountain.add(lamp);
  }

  root.add(fountain);
  // Tight fountain basin collider matching outer curb (zero invisible walls on surrounding paths!)
  circles.push({ x: proX, z: proZ, r: 7.35 });

  parent.add(root);

  return {
    update(elapsed: number) {
      // Gentle shimmering water heave
      waterMesh.position.y = 0.94 + Math.sin(elapsed * 2.1) * 0.022;
      // Subtle animated jet pulse along the 12 arching corona jets
      for (let i = 0; i < jetArcs.length; i++) {
        const pulse = 0.94 + Math.sin(elapsed * 4.4 + i * 0.85) * 0.07;
        jetArcs[i].scale.set(1, pulse, 1);
      }
      // Expanding/breathing foam rings around the rearing hippocampi
      for (let i = 0; i < foamRings.length; i++) {
        const sc = 0.92 + Math.sin(elapsed * 3.1 + i * 1.57) * 0.14;
        foamRings[i].scale.set(sc, sc, 1);
      }
    },
  };
}
