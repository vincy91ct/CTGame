import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { coastXAtZ } from '../cataniaCoastline';
import { makeOBB, obbToCollider } from '../orientedFrame';
import { makeCathedralMarbleTexture, makeLavaStoneTexture, makeTerracottaRoofTexture } from '../Textures';
import { PT_FARO_BISCARI_BEACON } from './portoSudLayout';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

/**
 * 1:1 La Playa di Catania & Faro Sciara Biscari Coastal Module (`1 world unit = 1 real meter`).
 *
 * Covers the coastal belt from Faro Sciara Biscari (37.48889° N, 15.08500° E -> [-180.3, 1470.8])
 * south along Viale Presidente Kennedy (`z = 1520..2550`), modeling:
 *   - Monumental Faro Sciara Biscari lighthouse + stone keeper bastion
 *   - Wide (~100–130 m) sloping golden sandy shore hugging `coastXAtZ(z)`
 *   - Coastal Pineta della Plaia maritime umbrella pinewoods east of Viale Kennedy
 *   - Iconic Lidi balneari & Spiagge Libere (boardwalks, cabanas, pergolas, lifeguard towers,
 *     and ~240 instanced Mediterranean sun umbrellas & loungers)
 */

interface PlayaLidoSpec {
  readonly id: string;
  readonly name: string;
  readonly zCenter: number;
  readonly length: number;
  readonly paletteHex: number;
  readonly isFreeBeach: boolean;
}

export const LA_PLAYA_LIDI: readonly PlayaLidoSpec[] = [
  { id: 'spiaggia_libera_1', name: 'Spiaggia Libera n. 1 · La Playa', zCenter: 1620, length: 110, paletteHex: 0x2b82b8, isFreeBeach: true },
  { id: 'lido_azzurro', name: 'Lido Azzurro · La Playa', zCenter: 1790, length: 140, paletteHex: 0x1d70b8, isFreeBeach: false },
  { id: 'lido_capannine', name: 'Lido Le Capannine · La Playa', zCenter: 1975, length: 150, paletteHex: 0xd9483b, isFreeBeach: false },
  { id: 'spiaggia_libera_2', name: 'Spiaggia Libera n. 2 · La Playa', zCenter: 2145, length: 120, paletteHex: 0xe2a825, isFreeBeach: true },
  { id: 'lido_bellini_plaia', name: 'Lido Bellini & Risacca · La Playa', zCenter: 2330, length: 155, paletteHex: 0x238a66, isFreeBeach: false },
];

function kennedyRoadEastX(z: number): number {
  // Linear interpolation along east curb of real Viale Presidente Kennedy (-245..-326)
  const t = Math.max(0, Math.min(1, (z - 1575) / (2550 - 1575)));
  return -244 - t * 80;
}

/** Exact walkable ground height (Y) across La Playa sandy shore, boardwalks & Faro Biscari plinth. */
export function laPlayaGroundHeight(x: number, z: number): number | null {
  const [fx, fz] = PT_FARO_BISCARI_BEACON;
  if (Math.hypot(x - fx, z - fz) <= 13.0) {
    return 0.72;
  }

  if (z < 1515 || z > 2560) return null;
  const shoreX = coastXAtZ(z);
  const roadEast = kennedyRoadEastX(z);
  if (x < roadEast || x > shoreX + 12) return null;

  // Check raised timber boardwalks along Lidi
  for (const lido of LA_PLAYA_LIDI) {
    if (!lido.isFreeBeach && Math.abs(z - lido.zCenter) <= lido.length * 0.45) {
      if (x >= roadEast + 16 && x <= shoreX - 18 && Math.abs(z - lido.zCenter) <= 2.4) {
        return 0.34;
      }
    }
  }

  // Coastal pinewood dune terrace just east of Viale Kennedy (+0.26m), sloping gently toward waterline (-0.75m)
  const pineEdge = roadEast + 26;
  if (x <= pineEdge) {
    return 0.26;
  }
  const beachT = Math.max(0, Math.min(1, (x - pineEdge) / Math.max(12, shoreX + 8 - pineEdge)));
  return 0.24 - beachT * 1.02;
}

/** Authoritative Italian beach & lighthouse toponymy along La Playa. */
export function laPlayaLocationName(x: number, z: number): string | null {
  const [fx, fz] = PT_FARO_BISCARI_BEACON;
  if (Math.hypot(x - fx, z - fz) <= 24.0) {
    return 'Faro Sciara Biscari · La Playa';
  }

  if (z < 1520 || z > 2560) return null;
  const shoreX = coastXAtZ(z);
  const roadEast = kennedyRoadEastX(z);
  if (x < roadEast + 4 || x > shoreX + 10) return null;

  for (const lido of LA_PLAYA_LIDI) {
    if (Math.abs(z - lido.zCenter) <= lido.length * 0.5) {
      return lido.name;
    }
  }
  return x < roadEast + 26 ? 'Pineta della Plaia · Viale Kennedy' : 'Spiaggia della Plaia · Catania';
}

export function buildLaPlayaModule(
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl = false,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'la-playa-faro-biscari-module';
  const cast = !isSoftwareGl;

  const lavaTex = makeLavaStoneTexture();
  const marbleTex = makeCathedralMarbleTexture();
  const roofTex = makeTerracottaRoofTexture();

  const goldenSandMat = new THREE.MeshStandardMaterial({
    color: 0xe3c896,
    roughness: 0.92,
    metalness: 0.01,
  });
  const pineGroundMat = new THREE.MeshStandardMaterial({
    color: 0x6f6848,
    roughness: 0.95,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x9b6d43,
    roughness: 0.85,
  });
  const limestoneMat = new THREE.MeshStandardMaterial({
    color: 0xe9dfcb,
    map: marbleTex,
    roughness: 0.72,
  });
  const basaltMat = new THREE.MeshStandardMaterial({
    color: 0x3b3d44,
    map: lavaTex,
    roughness: 0.94,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xbe5f3e,
    map: roofTex,
    roughness: 0.84,
  });
  const pineCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x2d5e35,
    roughness: 0.86,
  });
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x5c4230,
    roughness: 0.92,
  });
  const whitePaintMat = new THREE.MeshStandardMaterial({
    color: 0xf4f2ec,
    roughness: 0.58,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfff5cf,
    emissive: 0xffd578,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  // ── 1. FARO SCIARA BISCARI (37.48889° N, 15.08500° E -> [-180.3, 1470.8])
  {
    const [fx, fz] = PT_FARO_BISCARI_BEACON;
    const faro = new THREE.Group();
    faro.position.set(fx, 0, fz);

    // Keeper's basalt & ochre plinth building
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 16), basaltMat);
    plinth.position.set(0, 0.35, 0);
    plinth.receiveShadow = true;
    faro.add(plinth);

    const house = new THREE.Mesh(new THREE.BoxGeometry(11.5, 4.8, 11.5), limestoneMat);
    house.position.set(0, 3.1, 0);
    house.castShadow = cast;
    house.receiveShadow = true;
    faro.add(house);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.6, 12.2), terracottaMat);
    roof.position.set(0, 5.75, 0);
    faro.add(roof);

    // Octagonal ~28 m lighthouse tower
    const lowerShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 3.0, 14.0, 8), whitePaintMat);
    lowerShaft.position.set(0, 12.6, 0);
    lowerShaft.castShadow = cast;
    faro.add(lowerShaft);

    const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.3, 9.0, 8), limestoneMat);
    upperShaft.position.set(0, 23.6, 0);
    upperShaft.castShadow = cast;
    faro.add(upperShaft);

    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 2.0, 1.1, 10), basaltMat);
    gallery.position.set(0, 28.4, 0);
    faro.add(gallery);

    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.6, 10), lanternMat);
    lantern.position.set(0, 30.1, 0);
    faro.add(lantern);

    const cupola = new THREE.Mesh(new THREE.SphereGeometry(1.75, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), basaltMat);
    cupola.position.set(0, 31.3, 0);
    faro.add(cupola);

    root.add(faro);
    colliders.push(obbToCollider(makeOBB(fx, fz, 6.2, 6.2, 0)));
  }

  // ── 2. CONTINOUS LA PLAYA GOLDEN SANDY BEACH & COASTAL PINEWOOD STRIP ──────
  {
    const zRows: number[] = [];
    for (let z = 1520; z <= 2550; z += 40) {
      zRows.push(z);
    }
    if (zRows[zRows.length - 1] !== 2550) zRows.push(2550);

    // Build custom contoured beach mesh sloping gently into shallow surf
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];
    const cols = 4; // [roadEast, pineEdge, midBeach, submergedToe]

    for (let r = 0; r < zRows.length; r++) {
      const z = zRows[r];
      const roadE = kennedyRoadEastX(z);
      const pineE = roadE + 25;
      const shore = coastXAtZ(z);
      const toeX = shore + 14;
      const xs = [roadE, pineE, (pineE + toeX) * 0.5, toeX];
      const ys = [0.24, 0.24, -0.28, -0.92];
      for (let c = 0; c < cols; c++) {
        positions.push(xs[c], ys[c], z);
        normals.push(0, 1, 0);
      }
    }
    for (let r = 0; r < zRows.length - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = r * cols + c + 1;
        const d = (r + 1) * cols + c;
        const e = (r + 1) * cols + c + 1;
        indices.push(a, d, b, b, d, e);
      }
    }

    const beachGeo = new THREE.BufferGeometry();
    beachGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    beachGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    beachGeo.setIndex(indices);
    beachGeo.computeVertexNormals();
    const beachMesh = new THREE.Mesh(beachGeo, goldenSandMat);
    beachMesh.receiveShadow = true;
    root.add(beachMesh);

    // Pinewood needle verge just east of Viale Kennedy curb
    const pineGeo = new THREE.PlaneGeometry(24, 990);
    pineGeo.rotateX(-Math.PI / 2);
    const pineStrip = new THREE.Mesh(pineGeo, pineGroundMat);
    pineStrip.position.set(-270, 0.26, 2060);
    pineStrip.rotation.y = Math.atan2(-80, 975);
    pineStrip.receiveShadow = true;
    root.add(pineStrip);
  }

  // ── 3. INSTANCED MARITIME UMBRELLA PINES (PINETA DELLA PLAIA) ───────────────
  {
    const pineCount = 72;
    const natureCollector = getActiveCityNatureCollector();
    if (natureCollector) {
      for (let i = 0; i < pineCount; i++) {
        const z = 1585 + i * 13.4;
        const roadE = kennedyRoadEastX(z);
        const px = roadE + 7 + (i % 3) * 6.2;
        const sc = 0.88 + ((i * 13) % 7) * 0.07;
        natureCollector.addTreeByHeight('pine', px, 0.2, z, 11.2 * sc, (i * 1.7) % (Math.PI * 2), i + 7);
        if (i % 3 === 0) {
          natureCollector.add({
            key: i % 6 === 0 ? 'tall_grass' : 'grass_wispy',
            x: px + 2.4,
            y: 0.2,
            z: z + 1.8,
            yaw: i * 1.1,
            scale: 1.05,
          });
        }
      }
    } else {
      const trGeo = new THREE.CylinderGeometry(0.28, 0.42, 7.2, 6);
      const canGeo = new THREE.SphereGeometry(4.2, 9, 6);
      canGeo.scale(1.25, 0.44, 1.25);

      const trunks = new THREE.InstancedMesh(trGeo, trunkMat, pineCount);
      const canopies = new THREE.InstancedMesh(canGeo, pineCanopyMat, pineCount);
      const m4 = new THREE.Matrix4();
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const scl = new THREE.Vector3();

      for (let i = 0; i < pineCount; i++) {
        const z = 1585 + i * 13.4;
        const roadE = kennedyRoadEastX(z);
        const px = roadE + 7 + (i % 3) * 6.2;
        const sc = 0.85 + ((i * 13) % 7) * 0.07;
        pos.set(px, 3.6 * sc + 0.2, z);
        quat.identity();
        scl.set(sc, sc, sc);
        m4.compose(pos, quat, scl);
        trunks.setMatrixAt(i, m4);

        pos.set(px, 7.4 * sc + 0.2, z);
        m4.compose(pos, quat, scl);
        canopies.setMatrixAt(i, m4);
      }
      trunks.instanceMatrix.needsUpdate = true;
      canopies.instanceMatrix.needsUpdate = true;
      root.add(trunks, canopies);
    }
  }

  // ── 4. LIDI BALNEARI (Cabanas, Boardwalks, Pergolas, Lifeguard Towers & ~240 Umbrellas)
  const umbCanopyGeo = new THREE.ConeGeometry(1.55, 0.55, 8);
  const umbPoleGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.35, 6);
  const umbCanopyMat = new THREE.MeshStandardMaterial({ roughness: 0.72 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe6e6e6, roughness: 0.4 });
  const umbCanopies = new THREE.InstancedMesh(umbCanopyGeo, umbCanopyMat, 260);
  const umbPoles = new THREE.InstancedMesh(umbPoleGeo, poleMat, 260);
  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3(1, 1, 1);
  let ui = 0;

  for (const lido of LA_PLAYA_LIDI) {
    const roadE = kennedyRoadEastX(lido.zCenter);
    const shore = coastXAtZ(lido.zCenter);
    const lidoMat = new THREE.MeshStandardMaterial({ color: lido.paletteHex, roughness: 0.72 });

    if (!lido.isFreeBeach) {
      // Main beachfront wooden bar & pergola pavilion (behind beach rows)
      const pavX = roadE + 24;
      const pav = new THREE.Mesh(new THREE.BoxGeometry(10, 3.6, 22), woodMat);
      pav.position.set(pavX, 2.0, lido.zCenter - 16);
      pav.castShadow = cast;
      pav.receiveShadow = true;
      root.add(pav);

      const awning = new THREE.Mesh(new THREE.BoxGeometry(13, 0.28, 25), lidoMat);
      awning.position.set(pavX + 1.5, 3.9, lido.zCenter - 16);
      root.add(awning);
      colliders.push(obbToCollider(makeOBB(pavX, lido.zCenter - 16, 5.2, 11.2, 0)));

      // Timber boardwalk leading toward sea
      const walkLen = Math.max(30, shore - (roadE + 36));
      const walk = new THREE.Mesh(new THREE.BoxGeometry(walkLen, 0.16, 4.2), woodMat);
      walk.position.set(roadE + 24 + walkLen * 0.5, 0.26, lido.zCenter);
      walk.receiveShadow = true;
      root.add(walk);

      // Colorful row of beach cabanas (north side of lido)
      const cabRow = new THREE.Mesh(new THREE.BoxGeometry(28, 2.55, 3.2), lidoMat);
      cabRow.position.set(roadE + 44, 1.45, lido.zCenter - lido.length * 0.36);
      cabRow.castShadow = cast;
      root.add(cabRow);
      colliders.push(obbToCollider(makeOBB(roadE + 44, lido.zCenter - lido.length * 0.36, 14.2, 1.8, 0)));

      // Lifeguard tower near waterline
      const twX = shore - 14;
      const towerDeck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 2.6), woodMat);
      towerDeck.position.set(twX, 1.3, lido.zCenter + 14);
      root.add(towerDeck);
      const towerRoof = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.35, 3.1), lidoMat);
      towerRoof.position.set(twX, 3.5, lido.zCenter + 14);
      root.add(towerRoof);
      circles.push({ x: twX, z: lido.zCenter + 14, r: 1.9 });
    }

    // Umbrella grid rows facing the sea
    const colStart = roadE + (lido.isFreeBeach ? 46 : 42);
    const colEnd = shore - 16;
    const colStep = 9.5;
    const rowStep = 10.5;
    const zMin = lido.zCenter - lido.length * 0.32;
    const zMax = lido.zCenter + lido.length * 0.36;
    const cColor = new THREE.Color(lido.paletteHex);
    const altColor = new THREE.Color(0xf6f2e8);

    for (let ux = colStart; ux <= colEnd && ui < 260; ux += colStep) {
      for (let uz = zMin; uz <= zMax && ui < 260; uz += rowStep) {
        if (Math.abs(uz - lido.zCenter) < 4.5) continue; // Keep boardwalk unobstructed
        const sandY = Math.max(-0.55, (laPlayaGroundHeight(ux, uz) ?? 0.0));
        pos.set(ux, sandY + 1.18, uz);
        m4.compose(pos, quat, scl);
        umbPoles.setMatrixAt(ui, m4);

        pos.set(ux, sandY + 2.38, uz);
        m4.compose(pos, quat, scl);
        umbCanopies.setMatrixAt(ui, m4);
        umbCanopies.setColorAt(
          ui,
          lido.isFreeBeach ? (ui % 2 === 0 ? cColor : new THREE.Color(0xd96b27)) : (ui % 2 === 0 ? cColor : altColor),
        );
        ui++;
      }
    }
  }

  umbPoles.count = ui;
  umbCanopies.count = ui;
  umbPoles.instanceMatrix.needsUpdate = true;
  umbCanopies.instanceMatrix.needsUpdate = true;
  if (umbCanopies.instanceColor) umbCanopies.instanceColor.needsUpdate = true;
  root.add(umbPoles, umbCanopies);

  return root;
}
