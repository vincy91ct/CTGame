import * as THREE from 'three';

export interface EtnaBackdropHandle {
  group: THREE.Group;
  update: (dt: number, dayFactor: number) => void;
}

/** Deterministic 2D value noise for volcanic ridges, lava gullies, and caldera sculpting. */
function hash2(ix: number, iz: number): number {
  let h = (ix * 374761393 + iz * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function vnoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return (a * (1 - ux) + b * ux) * (1 - uz) + (c * (1 - ux) + d * ux) * uz;
}

function fbm(x: number, z: number): number {
  let v = 0;
  let amp = 0.52;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    v += amp * vnoise(x * freq, z * freq);
    freq *= 2.08;
    amp *= 0.48;
  }
  return v;
}

/**
 * Topographic elevation model for Mount Etna (Mongibello), Sicily:
 * - Broad shield lower apron merging smoothly into the Catania plain
 * - Asymmetric stratovolcano summit with Central Crater (Voragine/Bocca Nuova),
 *   slightly higher North-East Crater, and iconic South-East Crater facing Catania
 * - Valle del Bove eastern caldera depression
 * - Radial erosional ridges and volcanic lava gullies
 */
function sampleEtnaHeight(lx: number, lz: number): number {
  // Normalize coordinates against Etna's massive ~2600-unit half-span
  const nx = lx / 2450;
  const nz = lz / 2100;
  const r2 = nx * nx + nz * nz;
  const r = Math.sqrt(r2);

  // Broad volcanic shield base + steeper Mongibello central stratovolcano cone
  const shield = 540 * Math.exp(-r2 * 2.15);
  const cone = 610 * Math.exp(-Math.pow(r * 2.55, 1.55));
  let h = shield + cone;

  // Radial ridges & volcanic gullies
  const angle = Math.atan2(lz, lx);
  const radialRibs =
    Math.sin(angle * 7 + 0.6) * 0.45 +
    Math.sin(angle * 13 - 1.1) * 0.3 +
    Math.sin(angle * 23 + 2.2) * 0.18;
  const nVal = fbm(nx * 5.2 + 3.1, nz * 5.2 - 1.7);
  const flankMask = Math.min(1, r * 3.0) * Math.exp(-r2 * 1.45);
  h += (radialRibs * 34 + (nVal - 0.5) * 115) * flankMask;

  // Secondary summit cones: North-East Crater & South-East Crater (Catania-facing silhouette)
  const dNE = Math.hypot(nx - 0.045, nz + 0.055);
  const dSE = Math.hypot(nx - 0.095, nz - 0.065);
  const dWest = Math.hypot(nx + 0.11, nz - 0.02);
  h += 125 * Math.exp(-(dNE * dNE) / 0.0045);
  h += 110 * Math.exp(-(dSE * dSE) / 0.0055);
  h += 55 * Math.exp(-(dWest * dWest) / 0.012);

  // Summit Central Crater rim depression (Voragine / Bocca Nuova)
  const dCentral = Math.hypot(nx - 0.01, nz + 0.005);
  h -= 72 * Math.exp(-(dCentral * dCentral) / 0.0022);

  // Iconic Valle del Bove: huge horseshoe caldera depression on the East flank (+X)
  const vbDx = (nx - 0.27) / 0.18;
  const vbDz = (nz - 0.02) / 0.15;
  const vbDist2 = vbDx * vbDx + vbDz * vbDz;
  const valleDelBove = 175 * Math.exp(-vbDist2 * 1.55) * (nx > 0.08 ? 1 : 0.2);
  h -= valleDelBove;

  // Monti Rossi / lower parasitic cones on southern Catania flank (Nicolosi ridge)
  const dRossi = Math.hypot(nx - 0.04, nz - 0.42);
  h += 78 * Math.exp(-(dRossi * dRossi) / 0.007);

  // Smooth fade to zero along outer mesh perimeter so there is never a cliff edge
  const edgeFade = Math.max(0, 1 - Math.pow(Math.max(Math.abs(nx), Math.abs(nz)) / 0.96, 4));
  return Math.max(0, h * edgeFade);
}

/**
 * Builds the realistic 3D Mount Etna topographic backdrop positioned NNW of Catania
 * (aligning visibly straight along Via Etnea and across panoramic city views) with
 * altitude/slope vertex coloring and a subtle animated summit steam plume.
 */
export function buildCataniaEtnaBackdrop(isSoftwareGl = false): EtnaBackdropHandle {
  const group = new THREE.Group();
  group.name = 'catania-etna-backdrop';

  // Positioned NNW of 1:1 Catania along Via Etnea's true 13.3° W of North sightline
  const ETNA_X = -1950;
  const ETNA_Z = -8400;
  group.position.set(ETNA_X, -2.0, ETNA_Z);
  group.scale.set(1.65, 1.55, 1.65);

  const width = 5200;
  const depth = 4400;
  const segX = isSoftwareGl ? 76 : 124;
  const segZ = isSoftwareGl ? 68 : 110;

  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  let summitY = 0;
  let summitLocalX = 0;
  let summitLocalZ = 0;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = sampleEtnaHeight(x, z);
    pos.setY(i, y);
    if (y > summitY) {
      summitY = y;
      summitLocalX = x;
      summitLocalZ = z;
    }
  }
  geo.computeVertexNormals();

  // Altitude + slope vertex colors (Mediterranean green foothills -> dark basalt -> snow peaks)
  const norm = geo.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const colFoothill = new THREE.Color(0x2e4128);
  const colMidForest = new THREE.Color(0x3b4833);
  const colBasalt = new THREE.Color(0x36343a);
  const colDarkLava = new THREE.Color(0x232227);
  const colSnow = new THREE.Color(0xeef4fb);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = Math.max(0, Math.min(1, norm.getY(i)));
    const slope = 1 - ny; // 0 = flat, higher = steeper rock face
    const detailNoise = fbm(x * 0.0045 + 1.3, z * 0.0045 - 2.1);

    const altNorm = y / Math.max(1, summitY);
    if (altNorm < 0.28) {
      const t = altNorm / 0.28;
      tmpCol.copy(colFoothill).lerp(colMidForest, t);
    } else if (altNorm < 0.62) {
      const t = (altNorm - 0.28) / 0.34;
      tmpCol.copy(colMidForest).lerp(colBasalt, t);
    } else {
      tmpCol.copy(colBasalt).lerp(colDarkLava, Math.min(1, (altNorm - 0.62) * 1.6));
    }

    // Exposed steep ridges & Valle del Bove cliffs reveal darker Etna lava basalt
    if (slope > 0.14) {
      const rockMix = Math.min(0.75, (slope - 0.14) * 2.4);
      tmpCol.lerp(colDarkLava, rockMix);
    }

    // Crisp winter/spring snowcap above ~62% altitude, broken naturally by steep dark ridges & noise
    const snowLine = 0.6 + (detailNoise - 0.5) * 0.11 + slope * 0.24;
    if (altNorm > snowLine) {
      const snowBlend = Math.min(1, (altNorm - snowLine) / 0.14);
      tmpCol.lerp(colSnow, snowBlend * 0.94);
    }

    // Subtle dark volcanic ash rim right inside the active summit crater
    const distSummit = Math.hypot(x - summitLocalX, z - summitLocalZ);
    if (distSummit < 110 && altNorm > 0.85) {
      tmpCol.lerp(colDarkLava, 0.38 * (1 - distSummit / 110));
    }

    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const etnaMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
    flatShading: false,
    fog: true,
  });

  const etnaMesh = new THREE.Mesh(geo, etnaMat);
  etnaMesh.receiveShadow = false;
  etnaMesh.castShadow = false;
  etnaMesh.frustumCulled = false;
  group.add(etnaMesh);

  // Subtle animated volcanic steam plume rising from Etna's summit craters and drifting ESE
  const plumeCount = isSoftwareGl ? 10 : 18;
  const plumeGroup = new THREE.Group();
  plumeGroup.position.set(summitLocalX + 40, summitY + 8, summitLocalZ + 20);
  const puffGeo = new THREE.IcosahedronGeometry(38, 1);
  const puffMat = new THREE.MeshBasicMaterial({
    color: 0xe6eef6,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    fog: true,
  });

  const puffs: { mesh: THREE.Mesh; phase: number; speed: number; driftZ: number }[] = [];
  for (let i = 0; i < plumeCount; i++) {
    const m = new THREE.Mesh(puffGeo, puffMat);
    plumeGroup.add(m);
    puffs.push({
      mesh: m,
      phase: i / plumeCount,
      speed: 0.045 + (i % 4) * 0.006,
      driftZ: ((i % 5) - 2) * 26,
    });
  }
  group.add(plumeGroup);

  const update = (dt: number, dayFactor: number) => {
    puffMat.opacity = 0.09 + dayFactor * 0.16;
    puffMat.color.setRGB(
      0.58 + dayFactor * 0.35,
      0.64 + dayFactor * 0.31,
      0.74 + dayFactor * 0.24,
    );
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      p.phase = (p.phase + dt * p.speed) % 1;
      const t = p.phase;
      // Rise from crater and drift ESE toward the Ionian Sea
      p.mesh.position.set(
        t * 580 + Math.sin(t * 6 + i) * 24,
        t * 210 + Math.sin(t * Math.PI) * 42,
        t * 140 + p.driftZ * t,
      );
      const s = 0.45 + t * 2.4;
      p.mesh.scale.set(s * 1.35, s * 0.72, s);
    }
  };

  return { group, update };
}
