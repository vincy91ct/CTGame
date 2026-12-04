import * as THREE from 'three';
import { mulberry32 } from '../../utils';
import type { OrientedAABB, Point2D } from '../orientedFrame';
import {
  PASSEGGIATA_HALF_WIDTH,
  PASSEGGIATA_MARINA_POLYGON,
  PASSEGGIATA_MARINA_SPLINE,
  PASSEGGIATA_MARINA_Y,
  VIA_VI_APRILE_CROSSWALKS,
  VIA_VI_APRILE_WEST_TREES,
} from './piazzaMartiriLayout';

/**
 * Real-aligned 1:1 3D Builder for:
 *  1. "Passeggiata alla Marina" ("Il Passiatore") — continuous ~510 m coastal pedestrian
 *     promenade from Via Dusmet / Piazza San Francesco di Paola along Piazza dei Martiri
 *     and Via VI Aprile straight into Stazione Catania Centrale:
 *       - Dark grey diagonal volcanic basalt paving with pale Siracusa limestone border bands;
 *       - Repeating pale-limestone diamond/star medallions ("losanghe") every ~26 m;
 *       - Iconic black wrought-iron balustrade railings featuring circular ring frieze motifs
 *         between capped dark basalt square pilasters (matching Google Street View);
 *       - Staked white-blooming Mediterranean oleanders, cast-iron slatted benches, twin
 *         cylindrical dark street trash bins, warm night-lit coastal streetlamps, and parallel
 *         roadside parking bays with painted lines & parked cars.
 *  2. Via VI Aprile (SS114) Urban Corridor:
 *       - Zebra pedestrian crosswalks, western tree-lined sidewalk with instanced mature plane
 *         trees, AMTS bus stop shelters, and streetlamps strictly clear of drivable lanes.
 */

interface PasseggiataMats {
  basaltDiagonal: THREE.MeshStandardMaterial;
  basaltCurb: THREE.MeshStandardMaterial;
  limestone: THREE.MeshStandardMaterial;
  wroughtIron: THREE.MeshStandardMaterial;
  benchWood: THREE.MeshStandardMaterial;
  binDark: THREE.MeshStandardMaterial;
  binLiner: THREE.MeshStandardMaterial;
  poleDark: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshStandardMaterial;
  oleanderTrunk: THREE.MeshStandardMaterial;
  oleanderStake: THREE.MeshStandardMaterial;
  oleanderLeaf: THREE.MeshStandardMaterial;
  oleanderBlossom: THREE.MeshStandardMaterial;
  planeTrunk: THREE.MeshStandardMaterial;
  planeCrown: THREE.MeshStandardMaterial;
  crosswalkWhite: THREE.MeshStandardMaterial;
  busGlass: THREE.MeshStandardMaterial;
  busBlue: THREE.MeshStandardMaterial;
  carBody: THREE.MeshStandardMaterial;
  carGlass: THREE.MeshStandardMaterial;
  carWheel: THREE.MeshStandardMaterial;
}

interface SampledSplinePoint {
  x: number;
  z: number;
  /** Unit forward tangent along promenade (SW -> NE) */
  tx: number;
  tz: number;
  /** Unit right normal (ESE toward coastal railway) */
  nx: number;
  nz: number;
  yaw: number;
  dist: number;
}

function makeCanvasTex(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repX: number,
  repY: number,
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

function createPasseggiataMaterials(): PasseggiataMats {
  // Diagonal dark volcanic basalt paving tiles (matching Street View `image_eb33d458.png`)
  const diagBasaltTex = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#53585e';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(8123);
      ctx.save();
      ctx.translate(s * 0.5, s * 0.5);
      ctx.rotate(Math.PI / 4);
      const tile = 36;
      for (let r = -6; r <= 6; r++) {
        for (let c = -6; c <= 6; c++) {
          const v = 96 + Math.floor(rng() * 24);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
          ctx.fillRect(c * tile + 1.5, r * tile + 1.5, tile - 3, tile - 3);
          for (let k = 0; k < 8; k++) {
            const d = v - 14 + Math.floor(rng() * 22);
            ctx.fillStyle = `rgb(${d},${d + 1},${d + 3})`;
            ctx.fillRect(
              c * tile + 3 + rng() * (tile - 6),
              r * tile + 3 + rng() * (tile - 6),
              2.2,
              2.2,
            );
          }
        }
      }
      ctx.restore();
    },
    0.26,
    0.26,
  );

  const basaltCurbTex = makeCanvasTex(
    128,
    (ctx, s) => {
      ctx.fillStyle = '#383d44';
      ctx.fillRect(0, 0, s, s);
      const rng = mulberry32(8147);
      for (let i = 0; i < 900; i++) {
        const v = 50 + Math.floor(rng() * 26);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
        ctx.fillRect(rng() * s, rng() * s, 2.5, 2.5);
      }
    },
    1,
    1,
  );

  return {
    basaltDiagonal: new THREE.MeshStandardMaterial({
      map: diagBasaltTex,
      roughness: 0.84,
      metalness: 0.06,
    }),
    basaltCurb: new THREE.MeshStandardMaterial({
      map: basaltCurbTex,
      roughness: 0.86,
      metalness: 0.08,
    }),
    limestone: new THREE.MeshStandardMaterial({
      color: 0xe7dfd0,
      roughness: 0.72,
      metalness: 0.03,
    }),
    wroughtIron: new THREE.MeshStandardMaterial({
      color: 0x1e2226,
      roughness: 0.38,
      metalness: 0.78,
    }),
    benchWood: new THREE.MeshStandardMaterial({
      color: 0x6f4a2e,
      roughness: 0.82,
      metalness: 0.04,
    }),
    binDark: new THREE.MeshStandardMaterial({
      color: 0x22292f,
      roughness: 0.45,
      metalness: 0.55,
    }),
    binLiner: new THREE.MeshStandardMaterial({
      color: 0xc8d0d6,
      roughness: 0.55,
      metalness: 0.05,
    }),
    poleDark: new THREE.MeshStandardMaterial({
      color: 0x2f353b,
      roughness: 0.42,
      metalness: 0.72,
    }),
    // Warm luminaire head automatically discovered by City.collectStreetlampPoolPositions
    lampGlow: new THREE.MeshStandardMaterial({
      color: 0xfff4da,
      emissive: new THREE.Color(0xffe2a8),
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
    oleanderTrunk: new THREE.MeshStandardMaterial({
      color: 0x6e5b48,
      roughness: 0.9,
      metalness: 0.02,
    }),
    oleanderStake: new THREE.MeshStandardMaterial({
      color: 0x9b8262,
      roughness: 0.92,
      metalness: 0.02,
    }),
    oleanderLeaf: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.8,
      metalness: 0.03,
    }),
    oleanderBlossom: new THREE.MeshStandardMaterial({
      color: 0xf7f5ef,
      roughness: 0.72,
      metalness: 0.02,
    }),
    planeTrunk: new THREE.MeshStandardMaterial({
      color: 0x62503e,
      roughness: 0.92,
      metalness: 0.02,
    }),
    planeCrown: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.02,
    }),
    crosswalkWhite: new THREE.MeshStandardMaterial({
      color: 0xebede9,
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    busGlass: new THREE.MeshStandardMaterial({
      color: 0x9ec4d8,
      roughness: 0.16,
      metalness: 0.2,
      transparent: true,
      opacity: 0.52,
    }),
    busBlue: new THREE.MeshStandardMaterial({
      color: 0x1e5c9e,
      roughness: 0.45,
      metalness: 0.2,
    }),
    carBody: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.34,
      metalness: 0.58,
    }),
    carGlass: new THREE.MeshStandardMaterial({
      color: 0x1d2a36,
      roughness: 0.18,
      metalness: 0.32,
    }),
    carWheel: new THREE.MeshStandardMaterial({
      color: 0x1b1e21,
      roughness: 0.85,
      metalness: 0.15,
    }),
  };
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

/**
 * Resamples the Passeggiata alla Marina spline at uniform arc-length intervals (meters).
 */
function samplePolylineUniform(
  pts: readonly Point2D[],
  spacing: number,
): { samples: SampledSplinePoint[]; totalLength: number } {
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segLens.push(l);
    total += l;
  }

  const samples: SampledSplinePoint[] = [];
  const count = Math.max(2, Math.floor(total / spacing));
  for (let s = 0; s <= count; s++) {
    const target = Math.min(total, s * spacing);
    let acc = 0;
    let idx = 0;
    while (idx < segLens.length - 1 && acc + segLens[idx] < target) {
      acc += segLens[idx];
      idx++;
    }
    const segLen = Math.max(1e-5, segLens[idx]);
    const t = Math.max(0, Math.min(1, (target - acc) / segLen));
    const a = pts[idx];
    const b = pts[idx + 1];
    const tx = (b[0] - a[0]) / segLen;
    const tz = (b[1] - a[1]) / segLen;
    // Right normal (ESE toward coastal railway)
    const nx = -tz;
    const nz = tx;
    samples.push({
      x: a[0] + (b[0] - a[0]) * t,
      z: a[1] + (b[1] - a[1]) * t,
      tx,
      tz,
      nx,
      nz,
      yaw: Math.atan2(tx, tz),
      dist: target,
    });
  }
  return { samples, totalLength: total };
}

/**
 * Builds an instanced geometric diamond/star medallion ("losanga") embedded in the dark
 * basalt deck every ~26 m along Passeggiata alla Marina (exact satellite pattern `image_81fbbd59.png`).
 */
function buildLosangheMedallions(
  parent: THREE.Object3D,
  M: PasseggiataMats,
  samples: readonly SampledSplinePoint[],
): void {
  const medallions: SampledSplinePoint[] = [];
  let nextDist = 14.0;
  for (const sp of samples) {
    if (sp.dist >= nextDist && sp.dist < 495) {
      medallions.push(sp);
      nextDist += 26.5;
    }
  }
  if (medallions.length === 0) return;

  const dummy = new THREE.Object3D();
  const outerWhiteGeo = new THREE.BoxGeometry(3.85, 0.025, 3.85);
  const innerDarkGeo = new THREE.BoxGeometry(2.75, 0.028, 2.75);
  const coreWhiteGeo = new THREE.BoxGeometry(1.18, 0.032, 1.18);

  const outerInst = new THREE.InstancedMesh(outerWhiteGeo, M.limestone, medallions.length);
  const innerInst = new THREE.InstancedMesh(innerDarkGeo, M.basaltCurb, medallions.length);
  const coreInst = new THREE.InstancedMesh(coreWhiteGeo, M.limestone, medallions.length);
  outerInst.receiveShadow = innerInst.receiveShadow = coreInst.receiveShadow = true;

  medallions.forEach((sp, i) => {
    const y = PASSEGGIATA_MARINA_Y + 0.008;
    // Outer limestone diamond (rotated 45° relative to promenade axis)
    dummy.position.set(sp.x, y, sp.z);
    dummy.rotation.set(0, sp.yaw + Math.PI / 4, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    outerInst.setMatrixAt(i, dummy.matrix);

    // Nested dark basalt square rotated cleanly to create the 8-point star motif
    dummy.position.set(sp.x, y + 0.005, sp.z);
    dummy.rotation.set(0, sp.yaw, 0);
    dummy.updateMatrix();
    innerInst.setMatrixAt(i, dummy.matrix);

    // Center pale limestone diamond keystone
    dummy.position.set(sp.x, y + 0.01, sp.z);
    dummy.rotation.set(0, sp.yaw + Math.PI / 4, 0);
    dummy.updateMatrix();
    coreInst.setMatrixAt(i, dummy.matrix);
  });

  outerInst.instanceMatrix.needsUpdate = true;
  innerInst.instanceMatrix.needsUpdate = true;
  coreInst.instanceMatrix.needsUpdate = true;
  outerInst.computeBoundingSphere();
  innerInst.computeBoundingSphere();
  coreInst.computeBoundingSphere();
  parent.add(outerInst, innerInst, coreInst);
}

/**
 * Checks whether a promenade coordinate sits immediately beside a pedestrian crosswalk so
 * the western railing leaves a smooth walkable access opening.
 */
function isNearCrosswalkGap(x: number, z: number): boolean {
  // Include Piazza dei Martiri crosswalk gaps + Via VI Aprile crosswalks
  const gaps: readonly [number, number][] = [
    [774.2, -55.5], // Start ramp at Via Dusmet crossing
    [804.6, -171.2],
    [818.8, -199.0],
    ...VIA_VI_APRILE_CROSSWALKS.map((c): [number, number] => [c.x, c.z]),
    [1078.5, -483.0], // Open arrival at Stazione Centrale south wing
  ];
  for (const [gx, gz] of gaps) {
    if (Math.hypot(x - gx, z - gz) < 13.5) return true;
  }
  return false;
}

/**
 * Builds the signature Passeggiata alla Marina wrought-iron balustrade railings with
 * circular ring frieze motifs and capped dark volcanic-basalt square pilasters
 * (matching Street View `image_eb33d458.png`) using InstancedMesh for 60 FPS performance.
 */
function buildSignatureRailingsAndCurbs(
  parent: THREE.Object3D,
  M: PasseggiataMats,
  samples: readonly SampledSplinePoint[],
): void {
  const dummy = new THREE.Object3D();

  // Continuous white Siracusa limestone border stripes + basalt edge curbs along both sides
  const segCount = (samples.length - 1) * 2;
  const bandGeo = new THREE.BoxGeometry(0.46, 0.025, 1.0);
  const curbGeo = new THREE.BoxGeometry(0.32, 0.14, 1.0);
  const bandInst = new THREE.InstancedMesh(bandGeo, M.limestone, segCount);
  const curbInst = new THREE.InstancedMesh(curbGeo, M.basaltCurb, segCount);
  bandInst.receiveShadow = curbInst.receiveShadow = true;

  let bIdx = 0;
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const mx = (a.x + b.x) * 0.5;
    const mz = (a.z + b.z) * 0.5;
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const nx = -(b.z - a.z) / Math.max(1e-5, segLen);
    const nz = (b.x - a.x) / Math.max(1e-5, segLen);

    for (const side of [-1, 1]) {
      const bandOff = side * (PASSEGGIATA_HALF_WIDTH - 0.55);
      dummy.position.set(mx + nx * bandOff, PASSEGGIATA_MARINA_Y + 0.006, mz + nz * bandOff);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, segLen + 0.12);
      dummy.updateMatrix();
      bandInst.setMatrixAt(bIdx, dummy.matrix);

      const curbOff = side * (PASSEGGIATA_HALF_WIDTH - 0.16);
      dummy.position.set(mx + nx * curbOff, PASSEGGIATA_MARINA_Y + 0.02, mz + nz * curbOff);
      dummy.scale.set(1, 1, segLen + 0.14);
      dummy.updateMatrix();
      curbInst.setMatrixAt(bIdx, dummy.matrix);
      bIdx++;
    }
  }
  bandInst.instanceMatrix.needsUpdate = true;
  curbInst.instanceMatrix.needsUpdate = true;
  bandInst.computeBoundingSphere();
  curbInst.computeBoundingSphere();
  parent.add(bandInst, curbInst);

  // Collect railing bays (pilasters every 4.8 m on both sides; street side skips crosswalk openings)
  interface Bay {
    ax: number;
    az: number;
    bx: number;
    bz: number;
    yaw: number;
    len: number;
  }
  const pilasters: [number, number, number][] = [];
  const bays: Bay[] = [];

  for (const side of [-1, 1]) {
    const off = side * (PASSEGGIATA_HALF_WIDTH - 0.24);
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      const ax = a.x + a.nx * off;
      const az = a.z + a.nz * off;
      const bx = b.x + b.nx * off;
      const bz = b.z + b.nz * off;
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;

      // Keep western side open near crosswalks & Giardino di Proserpina south park entry
      if (side === -1 && (isNearCrosswalkGap(mx, mz) || (mx > 995 && mz < -430))) {
        continue;
      }
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.8) continue;
      const yaw = Math.atan2(bx - ax, bz - az);
      pilasters.push([ax, az, yaw]);
      bays.push({ ax, az, bx, bz, yaw, len });
    }
  }

  // 1. Dark volcanic basalt square pilasters with beveled stone caps
  const pilBodyGeo = new THREE.BoxGeometry(0.42, 1.12, 0.42);
  const pilCapGeo = new THREE.BoxGeometry(0.5, 0.14, 0.5);
  const pilBodyInst = new THREE.InstancedMesh(pilBodyGeo, M.basaltCurb, pilasters.length);
  const pilCapInst = new THREE.InstancedMesh(pilCapGeo, M.basaltCurb, pilasters.length);
  pilBodyInst.castShadow = pilCapInst.castShadow = true;
  pilBodyInst.receiveShadow = pilCapInst.receiveShadow = true;

  pilasters.forEach(([px, pz, pyaw], i) => {
    dummy.position.set(px, PASSEGGIATA_MARINA_Y + 0.56, pz);
    dummy.rotation.set(0, pyaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pilBodyInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, PASSEGGIATA_MARINA_Y + 1.16, pz);
    dummy.updateMatrix();
    pilCapInst.setMatrixAt(i, dummy.matrix);
  });
  pilBodyInst.instanceMatrix.needsUpdate = true;
  pilCapInst.instanceMatrix.needsUpdate = true;
  pilBodyInst.computeBoundingSphere();
  pilCapInst.computeBoundingSphere();
  parent.add(pilBodyInst, pilCapInst);

  // 2. Wrought-iron top/mid/bottom horizontal rails per bay
  const railGeo = new THREE.BoxGeometry(0.055, 0.05, 1.0);
  const railInst = new THREE.InstancedMesh(railGeo, M.wroughtIron, bays.length * 3);
  let rIdx = 0;
  for (const bay of bays) {
    const mx = (bay.ax + bay.bx) * 0.5;
    const mz = (bay.az + bay.bz) * 0.5;
    for (const hOff of [0.16, 0.84, 1.04]) {
      dummy.position.set(mx, PASSEGGIATA_MARINA_Y + hOff, mz);
      dummy.rotation.set(0, bay.yaw, 0);
      dummy.scale.set(1, 1, bay.len);
      dummy.updateMatrix();
      railInst.setMatrixAt(rIdx++, dummy.matrix);
    }
  }
  railInst.instanceMatrix.needsUpdate = true;
  railInst.computeBoundingSphere();
  parent.add(railInst);

  // 3. Signature circular ring frieze motifs along the top bar + vertical iron pickets
  const ringPositions: [number, number, number][] = [];
  const picketPositions: [number, number, number][] = [];
  for (const bay of bays) {
    const ringCount = Math.max(3, Math.floor((bay.len - 0.5) / 0.24));
    for (let k = 0; k < ringCount; k++) {
      const t = (k + 0.5) / ringCount;
      const rx = bay.ax + (bay.bx - bay.ax) * t;
      const rz = bay.az + (bay.bz - bay.az) * t;
      ringPositions.push([rx, rz, bay.yaw]);
      if (k % 2 === 0) {
        picketPositions.push([rx, rz, bay.yaw]);
      }
    }
  }

  const ringGeo = new THREE.TorusGeometry(0.088, 0.017, 6, 12);
  ringGeo.rotateY(Math.PI / 2);
  const ringInst = new THREE.InstancedMesh(ringGeo, M.wroughtIron, ringPositions.length);
  ringPositions.forEach(([rx, rz, ryaw], i) => {
    dummy.position.set(rx, PASSEGGIATA_MARINA_Y + 0.94, rz);
    dummy.rotation.set(0, ryaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ringInst.setMatrixAt(i, dummy.matrix);
  });
  ringInst.instanceMatrix.needsUpdate = true;
  ringInst.computeBoundingSphere();
  parent.add(ringInst);

  const picketGeo = new THREE.BoxGeometry(0.026, 0.68, 0.026);
  const picketInst = new THREE.InstancedMesh(picketGeo, M.wroughtIron, picketPositions.length);
  picketPositions.forEach(([px, pz, pyaw], i) => {
    dummy.position.set(px, PASSEGGIATA_MARINA_Y + 0.5, pz);
    dummy.rotation.set(0, pyaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    picketInst.setMatrixAt(i, dummy.matrix);
  });
  picketInst.instanceMatrix.needsUpdate = true;
  picketInst.computeBoundingSphere();
  parent.add(picketInst);
}

/**
 * Adds staked white-blooming Mediterranean oleander trees, benches, twin cylindrical dark
 * street trash bins, and warm night-lit coastal streetlamps along Passeggiata alla Marina.
 */
function buildPromenadeFurnitureAndOleanders(
  parent: THREE.Object3D,
  M: PasseggiataMats,
  samples: readonly SampledSplinePoint[],
  circles: { x: number; z: number; r: number }[],
): void {
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const oleanders: SampledSplinePoint[] = [];
  const lamps: SampledSplinePoint[] = [];
  const benches: SampledSplinePoint[] = [];
  const bins: SampledSplinePoint[] = [];

  for (let i = 1; i < samples.length - 1; i++) {
    const sp = samples[i];
    if (i % 3 === 1 && !isNearCrosswalkGap(sp.x, sp.z)) {
      oleanders.push(sp);
    }
    if (i % 5 === 2) {
      lamps.push(sp);
    }
    if (i % 6 === 3) {
      benches.push(sp);
    }
    if (i % 7 === 1) {
      bins.push(sp);
    }
  }

  // 1. Staked white-blooming Mediterranean oleanders along the western railing (matching `image_eb33d458.png`)
  if (oleanders.length > 0) {
    const trunkInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.065, 0.095, 2.05, 6),
      M.oleanderTrunk,
      oleanders.length,
    );
    const stakeInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.032, 0.036, 1.85, 5),
      M.oleanderStake,
      oleanders.length * 2,
    );
    const leafInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.95, 1),
      M.oleanderLeaf,
      oleanders.length * 2,
    );
    const blossomInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.24, 0),
      M.oleanderBlossom,
      oleanders.length * 5,
    );
    trunkInst.castShadow = leafInst.castShadow = true;
    leafInst.receiveShadow = true;

    const leafPalette = [0x3d6d38, 0x487a3f, 0x356232];
    const rng = mulberry32(8311);
    oleanders.forEach((sp, i) => {
      // Positioned cleanly beside the western railing curb
      const ox = sp.x - sp.nx * (PASSEGGIATA_HALF_WIDTH - 0.92);
      const oz = sp.z - sp.nz * (PASSEGGIATA_HALF_WIDTH - 0.92);
      const s = 0.88 + rng() * 0.26;

      dummy.position.set(ox, PASSEGGIATA_MARINA_Y + 1.02 * s, oz);
      dummy.rotation.set(0, sp.yaw, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      // Twin wooden support stakes flanking each young oleander trunk
      for (const st of [0, 1]) {
        const sOff = st === 0 ? -0.22 : 0.22;
        dummy.position.set(ox + sp.tx * sOff, PASSEGGIATA_MARINA_Y + 0.92 * s, oz + sp.tz * sOff);
        dummy.rotation.set(0, sp.yaw, 0);
        dummy.scale.set(1, s, 1);
        dummy.updateMatrix();
        stakeInst.setMatrixAt(i * 2 + st, dummy.matrix);
      }

      // Two overlapping airy Mediterranean foliage clusters
      for (let c = 0; c < 2; c++) {
        dummy.position.set(
          ox + (c === 0 ? 0 : sp.tx * 0.35),
          PASSEGGIATA_MARINA_Y + (2.35 + c * 0.42) * s,
          oz + (c === 0 ? 0 : sp.tz * 0.35),
        );
        dummy.rotation.set(0, i * 1.1 + c, 0);
        dummy.scale.set(1.12 * s, 0.84 * s, 1.05 * s);
        dummy.updateMatrix();
        leafInst.setMatrixAt(i * 2 + c, dummy.matrix);
        color.setHex(leafPalette[(i + c) % leafPalette.length]);
        leafInst.setColorAt(i * 2 + c, color);
      }

      // Crisp white oleander flower clusters peeking out of the canopy
      for (let b = 0; b < 5; b++) {
        const a = (b / 5) * Math.PI * 2 + i * 0.7;
        dummy.position.set(
          ox + Math.cos(a) * 0.72 * s,
          PASSEGGIATA_MARINA_Y + (2.25 + (b % 2) * 0.55) * s,
          oz + Math.sin(a) * 0.72 * s,
        );
        dummy.rotation.set(a, b, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        blossomInst.setMatrixAt(i * 5 + b, dummy.matrix);
      }
      circles.push({ x: ox, z: oz, r: 0.28 });
    });

    trunkInst.instanceMatrix.needsUpdate = true;
    stakeInst.instanceMatrix.needsUpdate = true;
    leafInst.instanceMatrix.needsUpdate = true;
    blossomInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    stakeInst.computeBoundingSphere();
    leafInst.computeBoundingSphere();
    blossomInst.computeBoundingSphere();
    parent.add(trunkInst, stakeInst, leafInst, blossomInst);
  }

  // 2. Vintage dark coastal streetlamps along the eastern promenade edge (night-lit automatically)
  for (const sp of lamps) {
    const lx = sp.x + sp.nx * (PASSEGGIATA_HALF_WIDTH - 0.85);
    const lz = sp.z + sp.nz * (PASSEGGIATA_HALF_WIDTH - 0.85);
    const lamp = new THREE.Group();
    lamp.position.set(lx, PASSEGGIATA_MARINA_Y, lz);
    lamp.rotation.y = sp.yaw - Math.PI / 2;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.75, 8), M.poleDark);
    base.position.y = 0.375;
    lamp.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 4.75, 8), M.poleDark);
    pole.position.y = 2.95;
    pole.castShadow = true;
    lamp.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.85), M.poleDark);
    arm.position.set(0, 5.25, 0.38);
    lamp.add(arm);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), M.lampGlow);
    head.position.set(0, 5.2, 0.76);
    lamp.add(head);
    parent.add(lamp);
  }

  // 3. Cast-iron & wooden-slat coastal benches along the eastern overlook
  for (const sp of benches) {
    const bx = sp.x + sp.nx * (PASSEGGIATA_HALF_WIDTH - 1.15);
    const bz = sp.z + sp.nz * (PASSEGGIATA_HALF_WIDTH - 1.15);
    const bench = new THREE.Group();
    bench.position.set(bx, PASSEGGIATA_MARINA_Y, bz);
    bench.rotation.y = sp.yaw - Math.PI / 2;
    for (const sx of [-0.78, 0.78]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 0.46), M.wroughtIron);
      leg.position.set(sx, 0.225, 0);
      bench.add(leg);
    }
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.06, 0.46), M.benchWood);
    seat.position.set(0, 0.46, 0.02);
    seat.castShadow = true;
    bench.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.42, 0.055), M.benchWood);
    back.position.set(0, 0.74, -0.2);
    back.rotation.x = -0.18;
    back.castShadow = true;
    bench.add(back);
    parent.add(bench);
  }

  // 4. Twin dark cylindrical street trash bins (direct detail from Street View `image_eb33d458.png`)
  if (bins.length > 0) {
    const bodyGeo = new THREE.CylinderGeometry(0.18, 0.16, 0.62, 10);
    const linerGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.08, 10);
    const postGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.92, 6);
    const bodyInst = new THREE.InstancedMesh(bodyGeo, M.binDark, bins.length * 2);
    const linerInst = new THREE.InstancedMesh(linerGeo, M.binLiner, bins.length * 2);
    const postInst = new THREE.InstancedMesh(postGeo, M.wroughtIron, bins.length);

    bins.forEach((sp, i) => {
      const rx = sp.x - sp.nx * (PASSEGGIATA_HALF_WIDTH - 0.78);
      const rz = sp.z - sp.nz * (PASSEGGIATA_HALF_WIDTH - 0.78);
      dummy.position.set(rx, PASSEGGIATA_MARINA_Y + 0.46, rz);
      dummy.rotation.set(0, sp.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);

      for (const side of [0, 1]) {
        const sOff = side === 0 ? -0.22 : 0.22;
        dummy.position.set(rx + sp.tx * sOff, PASSEGGIATA_MARINA_Y + 0.44, rz + sp.tz * sOff);
        dummy.updateMatrix();
        bodyInst.setMatrixAt(i * 2 + side, dummy.matrix);
        dummy.position.set(rx + sp.tx * sOff, PASSEGGIATA_MARINA_Y + 0.76, rz + sp.tz * sOff);
        dummy.updateMatrix();
        linerInst.setMatrixAt(i * 2 + side, dummy.matrix);
      }
    });
    bodyInst.instanceMatrix.needsUpdate = true;
    linerInst.instanceMatrix.needsUpdate = true;
    postInst.instanceMatrix.needsUpdate = true;
    bodyInst.computeBoundingSphere();
    linerInst.computeBoundingSphere();
    postInst.computeBoundingSphere();
    parent.add(postInst, bodyInst, linerInst);
  }
}

/**
 * Adds painted white parallel roadside parking bays along the west curb of Passeggiata alla
 * Marina (strictly inset inside the curb bay, clear of Via VI Aprile's driving lane) plus
 * a realistic low-poly instanced row of parked Mediterranean urban cars.
 */
function buildParallelParkingBays(
  parent: THREE.Object3D,
  M: PasseggiataMats,
  samples: readonly SampledSplinePoint[],
): void {
  const bays: SampledSplinePoint[] = [];
  for (let i = 3; i < samples.length - 5; i += 2) {
    const sp = samples[i];
    // Only along Piazza dei Martiri East & Via VI Aprile straight stretches, clear of crosswalks & park
    if (sp.z > -105 || sp.z < -410) continue;
    if (isNearCrosswalkGap(sp.x, sp.z)) continue;
    bays.push(sp);
  }
  if (bays.length === 0) return;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // Crisp white painted parking bay ticks along the asphalt edge
  const tickGeo = new THREE.PlaneGeometry(2.05, 0.14);
  tickGeo.rotateX(-Math.PI / 2);
  const tickInst = new THREE.InstancedMesh(tickGeo, M.crosswalkWhite, bays.length);
  bays.forEach((sp, i) => {
    const px = sp.x - sp.nx * (PASSEGGIATA_HALF_WIDTH + 1.05);
    const pz = sp.z - sp.nz * (PASSEGGIATA_HALF_WIDTH + 1.05);
    dummy.position.set(px, 0.086, pz);
    dummy.rotation.set(0, sp.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tickInst.setMatrixAt(i, dummy.matrix);
  });
  tickInst.instanceMatrix.needsUpdate = true;
  tickInst.computeBoundingSphere();
  parent.add(tickInst);

  // Curated row of realistic parked compact cars (leaving ~45% of bays naturally open)
  const rng = mulberry32(8429);
  const parkedCars = bays.filter(() => rng() > 0.48);
  if (parkedCars.length === 0) return;

  const chassisInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.74, 0.66, 3.85),
    M.carBody,
    parkedCars.length,
  );
  const cabinInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.48, 0.56, 2.05),
    M.carGlass,
    parkedCars.length,
  );
  const wheelInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.31, 0.31, 0.22, 10),
    M.carWheel,
    parkedCars.length * 4,
  );
  chassisInst.castShadow = cabinInst.castShadow = true;
  chassisInst.receiveShadow = true;

  const carColors = [0xdde2e6, 0x3b4552, 0x8f9aa6, 0x2a313a, 0x9b3634, 0xc9b99b, 0x2e4c6d];
  parkedCars.forEach((sp, i) => {
    const cx = sp.x - sp.nx * (PASSEGGIATA_HALF_WIDTH + 1.08);
    const cz = sp.z - sp.nz * (PASSEGGIATA_HALF_WIDTH + 1.08);

    dummy.position.set(cx, 0.62, cz);
    dummy.rotation.set(0, sp.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    chassisInst.setMatrixAt(i, dummy.matrix);
    color.setHex(carColors[i % carColors.length]);
    chassisInst.setColorAt(i, color);

    dummy.position.set(cx - sp.tx * 0.12, 1.18, cz - sp.tz * 0.12);
    dummy.rotation.set(0, sp.yaw, 0);
    dummy.updateMatrix();
    cabinInst.setMatrixAt(i, dummy.matrix);

    const wOffsets: readonly [number, number][] = [
      [-0.84, 1.2],
      [0.84, 1.2],
      [-0.84, -1.2],
      [0.84, -1.2],
    ];
    wOffsets.forEach(([wx, wz], wi) => {
      const worldX = cx + sp.nx * wx + sp.tx * wz;
      const worldZ = cz + sp.nz * wx + sp.tz * wz;
      dummy.position.set(worldX, 0.34, worldZ);
      dummy.rotation.set(0, sp.yaw, Math.PI / 2);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      wheelInst.setMatrixAt(i * 4 + wi, dummy.matrix);
    });
  });

  chassisInst.instanceMatrix.needsUpdate = true;
  cabinInst.instanceMatrix.needsUpdate = true;
  wheelInst.instanceMatrix.needsUpdate = true;
  if (chassisInst.instanceColor) chassisInst.instanceColor.needsUpdate = true;
  chassisInst.computeBoundingSphere();
  cabinInst.computeBoundingSphere();
  wheelInst.computeBoundingSphere();
  parent.add(chassisInst, cabinInst, wheelInst);
}

/**
 * Builds the Via VI Aprile (SS114) urban streetscape: zebra crosswalks, western tree-lined
 * volcanic-basalt sidewalk with mature Mediterranean plane trees, AMTS bus stop shelters,
 * and coastal streetlamps.
 */
function buildViaViAprileStreetscape(
  parent: THREE.Object3D,
  M: PasseggiataMats,
  circles: { x: number; z: number; r: number }[],
): void {
  const g = new THREE.Group();
  g.name = 'ViaViAprileStreetscape';

  // 1. Crisp painted white zebra crosswalks across Via Dusmet & Via VI Aprile
  const stripeGeo = new THREE.PlaneGeometry(0.54, 1.0);
  stripeGeo.rotateX(-Math.PI / 2);
  for (const cw of VIA_VI_APRILE_CROSSWALKS) {
    const cg = new THREE.Group();
    cg.position.set(cw.x, 0.088, cw.z);
    cg.rotation.y = cw.yaw;
    const count = Math.max(5, Math.floor(cw.span / 1.08));
    for (let i = 0; i < count; i++) {
      const off = -((count - 1) * 0.5) * 1.05 + i * 1.05;
      const m = new THREE.Mesh(stripeGeo, M.crosswalkWhite);
      m.position.set(off, 0, 0);
      m.scale.set(1, 1, cw.width);
      m.receiveShadow = true;
      cg.add(m);
    }
    g.add(cg);
  }

  // 2. Mature shade plane trees lining the western sidewalk of Via VI Aprile
  if (VIA_VI_APRILE_WEST_TREES.length > 0) {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const trunkInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.2, 0.34, 3.6, 8),
      M.planeTrunk,
      VIA_VI_APRILE_WEST_TREES.length,
    );
    const crownInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(2.6, 1),
      M.planeCrown,
      VIA_VI_APRILE_WEST_TREES.length,
    );
    trunkInst.castShadow = crownInst.castShadow = true;
    crownInst.receiveShadow = true;

    const palette = [0x3d7034, 0x497d3b, 0x35642f, 0x518640];
    VIA_VI_APRILE_WEST_TREES.forEach(([x, z, s], i) => {
      dummy.position.set(x, 0.14 + 1.8 * s, z);
      dummy.rotation.set(0, i * 1.3, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 0.14 + 4.45 * s, z);
      dummy.scale.set(1.22 * s, 0.8 * s, 1.22 * s);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);
      color.setHex(palette[i % palette.length]);
      crownInst.setColorAt(i, color);
      circles.push({ x, z, r: 0.42 * s });
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    g.add(trunkInst, crownInst);
  }

  // 3. AMTS urban glass-and-steel bus stop shelters along Via VI Aprile (west sidewalk & Piazza Martiri NE)
  const busStops: readonly [number, number, number][] = [
    [876.0, -327.0, 0.64],
    [956.0, -430.5, 0.64],
  ];
  for (const [bx, bz, byaw] of busStops) {
    const sh = new THREE.Group();
    sh.position.set(bx, 0.14, bz);
    sh.rotation.y = byaw;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 1.55), M.poleDark);
    roof.position.set(0, 2.55, 0);
    roof.castShadow = true;
    sh.add(roof);
    const backGlass = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.2, 0.06), M.busGlass);
    backGlass.position.set(0, 1.35, -0.68);
    sh.add(backGlass);
    for (const sx of [-1.72, 1.72]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.55, 6), M.poleDark);
      post.position.set(sx, 1.275, -0.68);
      sh.add(post);
    }
    const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.8, 6), M.poleDark);
    signPole.position.set(2.2, 1.4, 0.2);
    sh.add(signPole);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.08), M.busBlue);
    signBoard.position.set(2.2, 2.55, 0.2);
    sh.add(signBoard);
    g.add(sh);
  }

  parent.add(g);
}

/**
 * Mounts the complete 1:1 Passeggiata alla Marina ("Il Passiatore") coastal promenade and
 * the upgraded Via VI Aprile (SS114) urban corridor.
 */
export function buildPasseggiataMarinaEnsemble(
  parent: THREE.Object3D,
  _colliders: OrientedAABB[],
  circles: { x: number; z: number; r: number }[],
): void {
  const M = createPasseggiataMaterials();
  const root = new THREE.Group();
  root.name = 'PasseggiataAllaMarinaEnsemble';

  // 1. Continuous extruded dark diagonal volcanic basalt deck
  const deckGeo = extrudeWorldPolygon(PASSEGGIATA_MARINA_POLYGON, PASSEGGIATA_MARINA_Y);
  const deck = new THREE.Mesh(deckGeo, M.basaltDiagonal);
  deck.receiveShadow = true;
  root.add(deck);

  // Sample promenade centerline uniformly every 4.8 m (exact pilaster bay rhythm)
  const { samples } = samplePolylineUniform(PASSEGGIATA_MARINA_SPLINE, 4.8);

  // 2. Repeating pale-limestone diamond/star medallions ("losanghe")
  buildLosangheMedallions(root, M, samples);

  // 3. Signature black wrought-iron ring-frieze balustrades & capped dark basalt pilasters
  buildSignatureRailingsAndCurbs(root, M, samples);

  // 4. Staked white-blooming oleanders, benches, twin dark trash bins, and warm night lamps
  buildPromenadeFurnitureAndOleanders(root, M, samples, circles);

  // 5. Parallel roadside parking bays + parked Mediterranean cars along SS114 / Via VI Aprile
  buildParallelParkingBays(root, M, samples);

  // 6. Via VI Aprile (SS114) crosswalks, western shade plane trees & AMTS bus stops
  buildViaViAprileStreetscape(root, M, circles);

  parent.add(root);
}
