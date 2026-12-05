import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { makeOBB, obbToAABB } from '../orientedFrame';
import { buildCirconvallazioneMedianStrip } from '../circonvallazioneShared';
import {
  CITTADELLA_REAL_SPECS,
  DORIA_MEDIAN_POSTS,
  POLICLINICO_REAL_SPECS,
  PORDENONE_MEDIAN_POSTS,
  TONDO_GIOENI_REAL_COORDS,
} from './borgoNordLayout';
import { getActiveCityNatureCollector } from '../natureGlbLoader';

function pushOBB(colliders: AABB[], cx: number, cz: number, hw: number, hd: number, yaw = 0): void {
  const obb = makeOBB(cx, cz, hw, hd, yaw);
  const aabb = obbToAABB(obb);
  colliders.push({ ...aabb, obb });
}

/**
 * Modular 1:1 3D builder for Northern Catania & Circonvallazione:
 * - Dual-carriageway planted medians + LED streetlamps on Viale Odorico da Pordenone & Viale Andrea Doria
 * - Tondo Gioeni & Parco Gioeni Belvedere terraced fountain & cypress grove
 * - Cittadella Universitaria (CUS Catania open monumental gate, athletics track, striped turf pitches, pines)
 * - Policlinico Universitario (H elipad & healing garden)
 * Zero legacy road-ribbon overlap with real OSM chunks and zero invisible walls.
 */
export function buildBorgoNordModule(
  colliders: AABB[] = [],
  circles: CircleCollider[] = [],
  isSoftwareGl = false,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'borgo-nord-1to1-district';

  const lavaMat = new THREE.MeshStandardMaterial({ color: 0x3b3f47, roughness: 0.9 });
  const limestoneMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.78 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0x9c4632, roughness: 0.86 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xbcc1c8, roughness: 0.88 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x3596b8,
    roughness: 0.16,
    metalness: 0.12,
    transparent: true,
    opacity: 0.86,
  });
  waterMat.userData.excludeFromGtao = true;
  const turfAMat = new THREE.MeshStandardMaterial({ color: 0x3c8444, roughness: 0.92 });
  const turfBMat = new THREE.MeshStandardMaterial({ color: 0x45944c, roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2b6236, roughness: 0.88 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.94 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x383f47, roughness: 0.42, metalness: 0.65 });
  const whitePaintMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.72 });
  const amberEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0xffd27a,
    emissive: 0xffa833,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  const floodLampMat = new THREE.MeshStandardMaterial({
    color: 0xf6faff,
    emissive: 0xffe8c2,
    emissiveIntensity: 1.45,
    roughness: 0.25,
  });

  // 1. Viale Odorico da Pordenone & Viale Andrea Doria Circonvallazione medians
  buildCirconvallazioneMedianStrip(root, circles, PORDENONE_MEDIAN_POSTS, isSoftwareGl);
  buildCirconvallazioneMedianStrip(root, circles, DORIA_MEDIAN_POSTS, isSoftwareGl);

  // 2. Tondo Gioeni Island & Parco Gioeni Belvedere
  {
    const tg = new THREE.Group();
    const { belvedereX, belvedereZ, islandX, islandZ, southLawnX, southLawnZ } = TONDO_GIOENI_REAL_COORDS;

    // Belvedere terrace fountain at (-362.7, -2702.9) (fits cleanly inside rd=4.0m clearance)
    const terrace = new THREE.Group();
    terrace.position.set(belvedereX, 0, belvedereZ);
    const stepBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.28, 24), lavaMat);
    stepBase.position.y = 0.14;
    stepBase.receiveShadow = true;
    terrace.add(stepBase);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.75, 0.56, 24), limestoneMat);
    basin.position.y = 0.42;
    basin.castShadow = true;
    basin.receiveShadow = true;
    terrace.add(basin);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.1, 20), waterMat);
    pool.position.y = 0.68;
    pool.userData.excludeFromGtao = true;
    terrace.add(pool);
    const cascadeWall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.9, 0.65), lavaMat);
    cascadeWall.position.set(0, 1.15, -1.35);
    cascadeWall.castShadow = true;
    terrace.add(cascadeWall);
    const coping = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.18, 0.8), limestoneMat);
    coping.position.set(0, 2.15, -1.35);
    terrace.add(coping);
    tg.add(terrace);
    circles.push({ x: belvedereX, z: belvedereZ, r: 2.65 });

    const natureCollector = getActiveCityNatureCollector();

    // Tondo Gioeni west island landmark centerpiece (-392, -2758)
    const island = new THREE.Group();
    island.position.set(islandX, 0, islandZ);
    const curbRing = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.45, 0.26, 20), lavaMat);
    curbRing.position.y = 0.13;
    curbRing.receiveShadow = true;
    island.add(curbRing);
    if (natureCollector) {
      natureCollector.addTreeByHeight('pine', islandX, 0.24, islandZ, 8.2, 0.4, 71, 0x7aa874);
      natureCollector.add({ key: 'bush_flowers', x: islandX + 1.1, y: 0.24, z: islandZ + 0.7, yaw: 0.8, scale: 0.8 });
      natureCollector.add({ key: 'bush', x: islandX - 1.0, y: 0.24, z: islandZ - 0.8, yaw: 2.4, scale: 0.85 });
    } else {
      const cypressTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 2.8, 7), trunkMat);
      cypressTrunk.position.y = 1.6;
      island.add(cypressTrunk);
      const cypressCrown = new THREE.Mesh(new THREE.ConeGeometry(1.15, 4.4, 9), pineMat);
      cypressCrown.position.y = 4.3;
      cypressCrown.castShadow = true;
      island.add(cypressCrown);
    }
    tg.add(island);
    circles.push({ x: islandX, z: islandZ, r: 2.1 });

    // Parco Gioeni South panoramic lawn & cypress grove (-343.4, -2358.0)
    const lawn = new THREE.Group();
    lawn.position.set(southLawnX, 0, southLawnZ);
    const lawnSlab = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.18, 9.0), turfAMat);
    lawnSlab.position.y = 0.09;
    lawnSlab.receiveShadow = true;
    lawn.add(lawnSlab);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.9, 0.45), lavaMat);
    wall.position.set(0, 0.54, -4.3);
    wall.castShadow = true;
    lawn.add(wall);
    const lawnTrees = [[-3.8, 2.2], [3.8, 2.2], [-3.8, -2.1], [3.8, -2.1]] as const;
    for (let li = 0; li < lawnTrees.length; li++) {
      const [tx, tz] = lawnTrees[li];
      if (natureCollector) {
        natureCollector.addTreeByHeight('pine', southLawnX + tx, 0.18, southLawnZ + tz, 7.6 + (li % 2) * 1.1, li * 1.5, li + 83);
      } else {
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 3.6, 7), trunkMat);
        tr.position.set(tx, 1.9, tz);
        lawn.add(tr);
        const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 1), pineMat);
        cr.position.set(tx, 4.1, tz);
        cr.scale.set(1.15, 0.72, 1.15);
        lawn.add(cr);
      }
      circles.push({ x: southLawnX + tx, z: southLawnZ + tz, r: 0.35 });
    }
    tg.add(lawn);
    root.add(tg);
  }

  // 3. Cittadella Universitaria & CUS Catania
  {
    const campus = new THREE.Group();
    const [gx, gz] = CITTADELLA_REAL_SPECS.gate;
    const gate = new THREE.Group();
    gate.position.set(gx, 0, gz);
    gate.rotation.y = 0.42;

    // Open monumental gate with 11 m clear walkable arch span (pillar-only OBBs)
    const ap = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.16, 6.2), limestoneMat);
    ap.position.y = 0.08;
    ap.receiveShadow = true;
    gate.add(ap);
    for (const sx of [-6.0, +6.0]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.4, 1.4), lavaMat);
      pillar.position.set(sx, 3.2, 0);
      pillar.castShadow = true;
      gate.add(pillar);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 1.7), limestoneMat);
      cap.position.set(sx, 6.55, 0);
      gate.add(cap);
      const cosY = Math.cos(0.42);
      const sinY = Math.sin(0.42);
      pushOBB(colliders, gx + sx * cosY, gz - sx * sinY, 0.72, 0.78, 0.42);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(13.6, 1.15, 1.25), limestoneMat);
    lintel.position.set(0, 7.25, 0);
    lintel.castShadow = true;
    gate.add(lintel);
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.48, 1.38), terracottaMat);
    emblem.position.set(0, 7.25, 0);
    gate.add(emblem);
    campus.add(gate);

    // Striped CUS turf sports pitches + goalposts (zero interior colliders)
    const buildPitch = (px: number, pz: number, len: number, wid: number, yaw: number) => {
      const pitch = new THREE.Group();
      pitch.position.set(px, 0, pz);
      pitch.rotation.y = yaw;
      const stripes = 6;
      const stripeLen = len / stripes;
      for (let i = 0; i < stripes; i++) {
        const s = new THREE.Mesh(
          new THREE.BoxGeometry(stripeLen, 0.06, wid),
          i % 2 === 0 ? turfAMat : turfBMat,
        );
        s.position.set(-len * 0.5 + stripeLen * (i + 0.5), 0.03, 0);
        s.receiveShadow = true;
        pitch.add(s);
      }
      // Touchlines
      const topL = new THREE.Mesh(new THREE.BoxGeometry(len - 0.8, 0.07, 0.18), whitePaintMat);
      topL.position.set(0, 0.04, -wid * 0.5 + 0.6);
      const botL = new THREE.Mesh(new THREE.BoxGeometry(len - 0.8, 0.07, 0.18), whitePaintMat);
      botL.position.set(0, 0.04, wid * 0.5 - 0.6);
      const midL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, wid - 1.2), whitePaintMat);
      midL.position.set(0, 0.04, 0);
      pitch.add(topL, botL, midL);
      for (const endX of [-len * 0.5 + 0.7, len * 0.5 - 0.7]) {
        const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 6), whitePaintMat);
        pL.position.set(endX, 1.15, -2.5);
        const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 6), whitePaintMat);
        pR.position.set(endX, 1.15, +2.5);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 5.12), whitePaintMat);
        bar.position.set(endX, 2.3, 0);
        pitch.add(pL, pR, bar);
      }
      campus.add(pitch);
    };

    buildPitch(CITTADELLA_REAL_SPECS.pitchW[0], CITTADELLA_REAL_SPECS.pitchW[1], 36, 22, 0.15);
    buildPitch(CITTADELLA_REAL_SPECS.pitchE[0], CITTADELLA_REAL_SPECS.pitchE[1], 28, 16, 0.15);

    // Athletics track oval + floodlight masts (castShadow = false)
    const [tx, tz] = CITTADELLA_REAL_SPECS.track;
    const trackGrp = new THREE.Group();
    trackGrp.position.set(tx, 0, tz);
    const oval = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 8.8, 0.08, 28), terracottaMat);
    oval.scale.set(1.45, 1, 0.78);
    oval.position.y = 0.04;
    oval.receiveShadow = true;
    const infield = new THREE.Mesh(new THREE.CylinderGeometry(6.1, 6.1, 0.095, 24), turfAMat);
    infield.scale.set(1.45, 1, 0.78);
    infield.position.y = 0.05;
    infield.receiveShadow = true;
    trackGrp.add(oval, infield);

    for (const [mx, mz] of [[-12.5, -6.5], [12.5, -6.5], [-12.5, 6.5], [12.5, 6.5]] as const) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 11.5, 7), metalMat);
      mast.position.set(mx, 5.75, mz);
      const bank = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 0.35), floodLampMat);
      bank.position.set(mx, 11.4, mz);
      trackGrp.add(mast, bank);
      circles.push({ x: tx + mx, z: tz + mz, r: 0.32 });
    }
    campus.add(trackGrp);

    // Campus green garden pines (meadow & garden)
    for (const [cx, cz] of [CITTADELLA_REAL_SPECS.meadow, CITTADELLA_REAL_SPECS.garden]) {
      for (const [ox, oz] of [[-6, -4], [6, -4], [-5, 5], [5, 5], [0, 0]] as const) {
        const px = cx + ox;
        const pz = cz + oz;
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 4.0, 7), trunkMat);
        tr.position.set(px, 2.0, pz);
        const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(2.15, 1), pineMat);
        cr.position.set(px, 4.4, pz);
        cr.scale.set(1.2, 0.72, 1.2);
        campus.add(tr, cr);
        circles.push({ x: px, z: pz, r: 0.36 });
      }
    }
    root.add(campus);
  }

  // 4. Policlinico Universitario Elisoccorso Helipad & Healing Garden
  {
    const [hx, hz] = POLICLINICO_REAL_SPECS.helipad;
    const heli = new THREE.Group();
    heli.position.set(hx, 0, hz);

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.0, 0.14, 32), concreteMat);
    pad.position.y = 0.07;
    pad.receiveShadow = true;
    heli.add(pad);
    const circleRing = new THREE.Mesh(new THREE.RingGeometry(8.8, 9.4, 32), amberEmissiveMat);
    circleRing.rotation.x = -Math.PI * 0.5;
    circleRing.position.y = 0.15;
    heli.add(circleRing);

    const hLeft = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 6.8), whitePaintMat);
    hLeft.position.set(-2.1, 0.15, 0);
    const hRight = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 6.8), whitePaintMat);
    hRight.position.set(+2.1, 0.15, 0);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.04, 0.95), whitePaintMat);
    hBar.position.set(0, 0.15, 0);
    heli.add(hLeft, hRight, hBar);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.28, 8), amberEmissiveMat);
      b.position.set(Math.cos(a) * 10.6, 0.24, Math.sin(a) * 10.6);
      heli.add(b);
    }

    root.add(heli);
  }

  return root;
}
