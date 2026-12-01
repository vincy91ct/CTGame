import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import {
  CORSO_ANGLE_RAD,
  CORSO_PLAZAS,
  corsoPoint,
} from '../corsoItaliaLayout';
import type { LungomareMaterials } from './materials';
import { makeOBB, obbToAABB } from '../orientedFrame';

const PAVE_Y = 0.36;

const BOULEVARD_YAW = -CORSO_ANGLE_RAD;

function addBoulevardBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  s: number,
  yBottom: number,
  u: number,
  mat: THREE.Material,
  castShadow: boolean,
  receiveShadow: boolean,
): THREE.Mesh {
  const pt = corsoPoint(s, u);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(pt.x, yBottom + h * 0.5, pt.z);
  m.rotation.y = BOULEVARD_YAW;
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

/**
 * Builds Piazza Europa, Borghetto Europa (stepped commercial urban courtyard with
 * covered timber/limestone arcades, café pergolas, ramps & Parcheggio Europa entrance),
 * and Belvedere Leonardo Sciascia overlooking the Ionian Sea.
 */
export function buildPiazzaEuropaModule(
  mats: LungomareMaterials,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): { group: THREE.Group; update(dt: number, elapsed: number): void } {
  const group = new THREE.Group();
  group.name = 'lungomare-piazza-europa';
  const cast = !isSoftwareGl;

  const eu = CORSO_PLAZAS.europa;
  const roadU = 13.0;
  const roadEndDS = 22.0;
  const northD = Math.abs(eu.uMin) - roadU;
  const southD = eu.uMax - roadU;
  const eastS = eu.halfS - roadEndDS;

  // 1. Primary Etna lava-stone esplanade & Corso Italia terminal roadway
  addBoulevardBox(group, eu.halfS * 2, PAVE_Y, northD, eu.sCenter, 0, eu.uMin + northD * 0.5, mats.lavaBasalt, false, true);
  addBoulevardBox(group, eu.halfS * 2, PAVE_Y, southD, eu.sCenter, 0, roadU + southD * 0.5, mats.lavaBasalt, false, true);
  addBoulevardBox(group, eastS + 6.5, PAVE_Y, roadU * 2, eu.sCenter + roadEndDS + (eastS + 6.5) * 0.5, 0, 0, mats.lavaBasalt, false, true);

  // Travertine panoramic carpet on Belvedere Leonardo Sciascia (east waterfront side)
  addBoulevardBox(
    group,
    eastS + 1.5,
    0.035,
    eu.uMax - eu.uMin - 5.0,
    eu.sCenter + roadEndDS + eastS * 0.5 + 1.8,
    PAVE_Y,
    (eu.uMin + eu.uMax) * 0.5,
    mats.travertine,
    false,
    true,
  );

  // Corso Italia terminal junction asphalt & lava curbs
  const turnLen = eu.halfS + roadEndDS;
  const turnMidS = eu.sCenter - eu.halfS + turnLen * 0.5;
  addBoulevardBox(group, turnLen, PAVE_Y + 0.03, 0.45, turnMidS, 0, -roadU - 0.225, mats.concreteCurb, false, true);
  addBoulevardBox(group, turnLen, PAVE_Y + 0.03, 0.45, turnMidS, 0, +roadU + 0.225, mats.concreteCurb, false, true);
  addBoulevardBox(group, turnLen + 1.5, 0.068, roadU * 2 + 0.4, turnMidS, 0, 0, mats.asphalt, false, true);

  // Central landscaped elliptical roundabout island with sculpted palm planter
  const islPt = corsoPoint(eu.sCenter + 5.0, 0);
  const euIsland = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.1, PAVE_Y + 0.16, 24), mats.travertine);
  euIsland.scale.set(1.8, 1, 0.72);
  euIsland.rotation.y = BOULEVARD_YAW;
  euIsland.position.set(islPt.x, (PAVE_Y + 0.16) * 0.5, islPt.z);
  euIsland.receiveShadow = true;
  group.add(euIsland);

  const euIslandGrass = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.1, 0.09, 24), mats.grass);
  euIslandGrass.scale.set(1.78, 1, 0.68);
  euIslandGrass.rotation.y = BOULEVARD_YAW;
  euIslandGrass.position.set(islPt.x, PAVE_Y + 0.16, islPt.z);
  group.add(euIslandGrass);
  circles.push({ x: islPt.x, z: islPt.z, r: 4.8 });

  // 2. BORGHETTO EUROPA — Stepped contemporary urban village terraces, covered arcades & café pergolas
  // North terrace: Borghetto Europa covered artisan pavilions + shaded wood seating decks
  {
    const baseU = eu.uMin + northD * 0.52;
    // Lower travertine podium & lawn frame
    addBoulevardBox(group, 46.0, 0.56, 15.2, eu.sCenter - 5.0, PAVE_Y, baseU, mats.travertine, cast, true);
    addBoulevardBox(group, 43.2, 0.14, 12.6, eu.sCenter - 5.0, PAVE_Y + 0.54, baseU, mats.grass, false, true);
    addBoulevardBox(group, 44.0, 0.42, 0.6, eu.sCenter - 5.0, PAVE_Y + 0.56, baseU + 6.4, mats.hedge, cast, true);

    // Two-bay contemporary Borghetto Europa glass-and-limestone boutique pavilions
    for (const sOff of [-15.5, 4.5]) {
      const pS = eu.sCenter + sOff;
      const pU = baseU - 1.2;
      // Limestone arcade shell
      addBoulevardBox(group, 14.5, 4.1, 7.2, pS, PAVE_Y + 0.62, pU, mats.limestone, cast, true);
      // Warm illuminated glass storefronts facing the square
      addBoulevardBox(group, 12.6, 2.8, 0.22, pS, PAVE_Y + 0.9, pU + 3.65, mats.glassShop, false, false);
      // Overhanging timber & steel brise-soleil pergola canopy
      addBoulevardBox(group, 15.6, 0.34, 9.8, pS, PAVE_Y + 4.72, pU + 0.9, mats.woodDark, cast, true);
      // Front colonnade pillars
      for (let pi = -2; pi <= 2; pi++) {
        addBoulevardBox(group, 0.38, 4.1, 0.38, pS + pi * 3.5, PAVE_Y + 0.62, pU + 5.2, mats.travertine, cast, true);
      }
      // Wooden outdoor café deck in front of shops
      addBoulevardBox(group, 14.2, 0.12, 3.6, pS, PAVE_Y + 0.62, pU + 5.1, mats.woodDeck, false, true);
      const pt = corsoPoint(pS, pU);
      colliders.push(obbToAABB(makeOBB(pt.x, pt.z, 7.5, 4.2, BOULEVARD_YAW)));
    }

    // Grand travertine steps descending from Borghetto Europa toward the Belvedere
    for (let st = 0; st < 4; st++) {
      addBoulevardBox(group, 1.15, 0.14 * (4 - st), 9.6, eu.sCenter + 18.6 + st * 0.95, PAVE_Y, baseU, mats.travertine, false, true);
    }
  }

  // South terrace: Parcheggio Europa entrance portal, landscaped amphitheater steps & green planters
  {
    const baseU = roadU + southD * 0.48;
    addBoulevardBox(group, 44.0, 0.56, 13.8, eu.sCenter - 6.0, PAVE_Y, baseU, mats.travertine, cast, true);
    addBoulevardBox(group, 41.4, 0.14, 11.2, eu.sCenter - 6.0, PAVE_Y + 0.54, baseU, mats.grass, false, true);
    addBoulevardBox(group, 42.0, 0.44, 0.58, eu.sCenter - 6.0, PAVE_Y + 0.56, baseU - 5.9, mats.hedge, cast, true);

    // Parcheggio Europa covered underground access ramp + architectural portal frame
    addBoulevardBox(group, 16.5, 1.35, 6.8, eu.sCenter - 12.0, PAVE_Y + 0.56, baseU + 1.0, mats.concreteCurb, cast, true);
    addBoulevardBox(group, 14.2, 0.12, 4.8, eu.sCenter - 12.0, PAVE_Y + 0.62, baseU + 1.0, mats.asphalt, false, true);
    addBoulevardBox(group, 17.2, 0.38, 7.6, eu.sCenter - 12.0, PAVE_Y + 3.65, baseU + 1.0, mats.limestone, cast, true);
    for (const sx of [-7.8, 7.8]) {
      addBoulevardBox(group, 0.55, 3.1, 0.55, eu.sCenter - 12.0 + sx, PAVE_Y + 0.56, baseU - 2.2, mats.travertine, cast, true);
      addBoulevardBox(group, 0.55, 3.1, 0.55, eu.sCenter - 12.0 + sx, PAVE_Y + 0.56, baseU + 4.2, mats.travertine, cast, true);
    }
    const pPt = corsoPoint(eu.sCenter - 12.0, baseU + 1.0);
    colliders.push(obbToAABB(makeOBB(pPt.x, pPt.z, 8.6, 4.0, BOULEVARD_YAW)));

    // Contemporary curved-style stepped wooden benches & shade pergola (south esplanade)
    addBoulevardBox(group, 14.0, 0.14, 7.0, eu.sCenter + 8.0, PAVE_Y + 0.56, baseU, mats.woodDeck, false, true);
    addBoulevardBox(group, 13.4, 0.28, 6.4, eu.sCenter + 8.0, PAVE_Y + 3.6, baseU, mats.woodDark, cast, true);
    for (const sx of [-6.0, 0, 6.0]) {
      addBoulevardBox(group, 0.3, 3.05, 0.3, eu.sCenter + 8.0 + sx, PAVE_Y + 0.56, baseU - 2.8, mats.ironRail, cast, true);
      addBoulevardBox(group, 0.3, 3.05, 0.3, eu.sCenter + 8.0 + sx, PAVE_Y + 0.56, baseU + 2.8, mats.ironRail, cast, true);
    }

    for (let st = 0; st < 4; st++) {
      addBoulevardBox(group, 1.15, 0.14 * (4 - st), 8.2, eu.sCenter + 16.5 + st * 0.95, PAVE_Y, baseU, mats.travertine, false, true);
    }
  }

  // 3. BELVEDERE LEONARDO SCIASCIA — Panoramic seaside balcony, circular fountain & balustrade
  const fountainPt = corsoPoint(eu.sCenter + eu.halfS - 8.5, 0);
  const fBase = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.1, 0.62, 28), mats.travertine);
  fBase.position.set(fountainPt.x, PAVE_Y + 0.31, fountainPt.z);
  fBase.castShadow = cast;
  fBase.receiveShadow = true;
  group.add(fBase);

  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(4.85, 4.85, 0.18, 28), mats.fountainWater);
  fWater.position.set(fountainPt.x, PAVE_Y + 0.56, fountainPt.z);
  group.add(fWater);

  const fTier = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.6, 1.55, 20), mats.travertine);
  fTier.position.set(fountainPt.x, PAVE_Y + 1.25, fountainPt.z);
  fTier.castShadow = cast;
  group.add(fTier);

  const fBowl = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 1.4, 0.45, 22), mats.limestone);
  fBowl.position.set(fountainPt.x, PAVE_Y + 2.15, fountainPt.z);
  fBowl.castShadow = cast;
  group.add(fBowl);

  const fJet = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 2.3, 12),
    new THREE.MeshStandardMaterial({
      color: 0xdff5ff,
      emissive: 0x6ec3e8,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.72,
      roughness: 0.15,
    }),
  );
  fJet.position.set(fountainPt.x, PAVE_Y + 3.4, fountainPt.z);
  fJet.userData.dynamic = true;
  group.add(fJet);
  circles.push({ x: fountainPt.x, z: fountainPt.z, r: 6.2 });

  // Stone balustrade & modern sea-view stainless rail along Belvedere edge
  const balS = eu.sCenter + eu.halfS + 3.8;
  addBoulevardBox(group, 0.72, 0.58, eu.uMax - eu.uMin - 4.0, balS, PAVE_Y, (eu.uMin + eu.uMax) * 0.5, mats.lavaBasalt, cast, true);
  addBoulevardBox(group, 0.08, 0.08, eu.uMax - eu.uMin - 4.0, balS, PAVE_Y + 1.1, (eu.uMin + eu.uMax) * 0.5, mats.steelLadder, false, false);
  for (let u = eu.uMin + 4; u <= eu.uMax - 4; u += 6.5) {
    addBoulevardBox(group, 0.96, 1.16, 0.96, balS, PAVE_Y, u, mats.travertine, cast, true);
    // Warm architectural coastal lamp atop alternating pilasters
    if (Math.round(u) % 2 === 0) {
      addBoulevardBox(group, 0.14, 2.9, 0.14, balS, PAVE_Y + 1.16, u, mats.ironRail, false, false);
      addBoulevardBox(group, 0.42, 0.36, 0.42, balS, PAVE_Y + 4.05, u, mats.lampGlow, false, false);
    }
  }

  return {
    group,
    update(_dt: number, elapsed: number) {
      // Gentle living water jet pulse on Piazza Europa fountain
      const pulse = 1.0 + Math.sin(elapsed * 3.8) * 0.08;
      fJet.scale.set(1.0 + Math.sin(elapsed * 5.2) * 0.06, pulse, 1.0 + Math.cos(elapsed * 4.5) * 0.06);
    },
  };
}
