import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { mulberry32 } from '../../utils';
import {
  LUNGOMARE_METRICS,
  LUNGOMARE_SOLARIUMS,
  LUNGOMARE_STATIONS,
} from './lungomareLayout';
import type { LungomareMaterials } from './materials';

/**
 * Builds the continuous Lungomare di Catania waterfront corridor:
 * - Viale Ruggero di Lauria & Viale Artale Alagona 2-way avenue + terracotta pista ciclabile + Etna lava promenade
 * - Monumento ai Caduti coastal war memorial exedra & obelisk
 * - Piazza Nettuno coastal park, sculptural trident fountain, palms & semicircular sea belvedere
 * - Two iconic Catania wooden Solarium sunbathing decks projecting over the black volcanic cliff (with sea ladders & umbrellas)
 * - Traditional Cataniote "chioschi", coastal streetlamps, wooden benches & sculpted volcanic lava reef boulders
 */
export function buildVialeRuggeroLauriaModule(
  mats: LungomareMaterials,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): { group: THREE.Group; update(dt: number, elapsed: number): void } {
  const group = new THREE.Group();
  group.name = 'lungomare-viale-ruggero-lauria';
  const cast = !isSoftwareGl;
  const rng = mulberry32(944864);

  const zStart = LUNGOMARE_METRICS.zSouthEnd; // -290
  const zEnd = LUNGOMARE_METRICS.zNorthEnd; // -1485
  const totalLen = Math.abs(zEnd - zStart);
  const midZ = (zStart + zEnd) * 0.5;

  // 1. CONTINUOUS COASTAL CORRIDOR: Roadway + Pista Ciclabile + Lava Promenade + Basalt Seawall
  {
    // Main coastal asphalt carriageway (Viale Ruggero di Lauria -> Viale Artale Alagona -> Scogliera)
    const road = new THREE.Mesh(new THREE.PlaneGeometry(LUNGOMARE_METRICS.roadWidth + 1.4, totalLen), mats.asphalt);
    road.rotation.x = -Math.PI / 2;
    road.position.set(LUNGOMARE_METRICS.roadX, LUNGOMARE_METRICS.roadY, midZ);
    road.receiveShadow = true;
    group.add(road);

    // Center white dashed divider line (instanced for crisp Italian road markings)
    const dashCount = Math.floor(totalLen / 11);
    const dashGeo = new THREE.PlaneGeometry(0.18, 4.2);
    dashGeo.rotateX(-Math.PI / 2);
    const dashInst = new THREE.InstancedMesh(dashGeo, mats.laneWhite, dashCount);
    dashInst.frustumCulled = false;
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < dashCount; i++) {
      m4.makeTranslation(LUNGOMARE_METRICS.roadX, LUNGOMARE_METRICS.roadY + 0.008, zStart - 6 - i * 11);
      dashInst.setMatrixAt(i, m4);
    }
    dashInst.instanceMatrix.needsUpdate = true;
    group.add(dashInst);

    // Continuous terracotta Pista Ciclabile (Catania's iconic red-ochre coastal bike path)
    const cycle = new THREE.Mesh(
      new THREE.BoxGeometry(LUNGOMARE_METRICS.cycleLaneWidth, LUNGOMARE_METRICS.cycleY, totalLen),
      mats.cycleTerracotta,
    );
    cycle.position.set(LUNGOMARE_METRICS.cycleLaneX, LUNGOMARE_METRICS.cycleY * 0.5, midZ);
    cycle.receiveShadow = true;
    group.add(cycle);

    // Wide Etna lava-stone pedestrian promenade
    const prom = new THREE.Mesh(
      new THREE.BoxGeometry(LUNGOMARE_METRICS.promenadeWidth, LUNGOMARE_METRICS.promenadeY, totalLen),
      mats.lavaBasalt,
    );
    prom.position.set(LUNGOMARE_METRICS.promenadeX, LUNGOMARE_METRICS.promenadeY * 0.5, midZ);
    prom.receiveShadow = true;
    group.add(prom);

    // Solid black volcanic basalt retaining seawall plunging beneath the Ionian Sea
    const seawall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.1, totalLen + 60), mats.lavaDark);
    seawall.position.set(LUNGOMARE_METRICS.coastX + 1.6, -1.22, midZ);
    seawall.receiveShadow = true;
    group.add(seawall);

    // Low seaside lava parapet & iron railing (interrupted cleanly at San Giovanni Li Cuti cove, Solariums & Ognina harbor)
    const lc = LUNGOMARE_STATIONS.sanGiovanniLiCuti;
    const pn = LUNGOMARE_STATIONS.piazzaNettuno;
    const og = LUNGOMARE_STATIONS.porticcioloOgnina;
    const sol0 = LUNGOMARE_SOLARIUMS[0];
    const sol1 = LUNGOMARE_SOLARIUMS[1];
    const parapetSegments: [number, number][] = [
      [zStart, LUNGOMARE_STATIONS.monumentoCaduti.zMax + 10],
      [LUNGOMARE_STATIONS.monumentoCaduti.zMin - 8, lc.zMax + 6],
      [lc.zMin - 8, sol0.zCenter + sol0.lengthZ * 0.5 + 4],
      [sol0.zCenter - sol0.lengthZ * 0.5 - 4, pn.zCenter + 24],
      [pn.zCenter - 24, sol1.zCenter + sol1.lengthZ * 0.5 + 4],
      [sol1.zCenter - sol1.lengthZ * 0.5 - 4, og.zMax + 6],
      [og.zMin - 6, zEnd],
    ].filter(([a, b]) => a - b > 3.0) as [number, number][];
    for (const [za, zb] of parapetSegments) {
      const segLen = Math.abs(zb - za);
      const segZ = (za + zb) * 0.5;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, segLen), mats.lavaBasalt);
      wall.position.set(LUNGOMARE_METRICS.promenadeX + LUNGOMARE_METRICS.promenadeWidth * 0.5 - 0.25, LUNGOMARE_METRICS.promenadeY + 0.275, segZ);
      wall.receiveShadow = true;
      group.add(wall);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, segLen), mats.ironRail);
      rail.position.set(LUNGOMARE_METRICS.promenadeX + LUNGOMARE_METRICS.promenadeWidth * 0.5 - 0.25, LUNGOMARE_METRICS.promenadeY + 0.98, segZ);
      group.add(rail);
    }
  }

  // 2. MONUMENTO AI CADUTI — Stepped coastal war memorial exedra & victory obelisk (z = -666)
  {
    const mc = LUNGOMARE_STATIONS.monumentoCaduti;
    const pW = mc.plazaMaxX - mc.plazaMinX;
    const pD = mc.zMax - mc.zMin;
    const pCx = (mc.plazaMinX + mc.plazaMaxX) * 0.5;

    // Stepped travertine memorial terrace
    const base = new THREE.Mesh(new THREE.BoxGeometry(pW, mc.plazaY, pD), mats.travertine);
    base.position.set(pCx, mc.plazaY * 0.5, mc.zCenter);
    base.receiveShadow = true;
    group.add(base);

    const innerStep = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.55, 24.0), mats.limestone);
    innerStep.position.set(pCx - 1.5, mc.plazaY + 0.275, mc.zCenter);
    innerStep.receiveShadow = true;
    group.add(innerStep);

    // Monumental stepped plinth + tall Sicilian limestone obelisk + bronze winged victory finial
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.4, 7.2), mats.travertine);
    plinth.position.set(pCx - 1.5, mc.plazaY + 1.75, mc.zCenter);
    plinth.castShadow = cast;
    plinth.receiveShadow = true;
    group.add(plinth);

    const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.15, 13.5, 4), mats.limestone);
    obelisk.position.set(pCx - 1.5, mc.plazaY + 9.6, mc.zCenter);
    obelisk.rotation.y = Math.PI * 0.25;
    obelisk.castShadow = cast;
    group.add(obelisk);

    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(1.35, 0), mats.bronze);
    finial.position.set(pCx - 1.5, mc.plazaY + 17.2, mc.zCenter);
    finial.castShadow = cast;
    group.add(finial);

    // Semicircular memorial colonnade behind the obelisk framing the sea vista
    const colCount = 7;
    for (let i = 0; i < colCount; i++) {
      const ang = -Math.PI * 0.42 + (i / (colCount - 1)) * Math.PI * 0.84;
      const cx = pCx - 2.0 - Math.cos(ang) * 11.2;
      const cz = mc.zCenter + Math.sin(ang) * 12.2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 6.2, 10), mats.travertine);
      col.position.set(cx, mc.plazaY + 3.4, cz);
      col.castShadow = cast;
      group.add(col);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.35, 1.15), mats.limestone);
      cap.position.set(cx, mc.plazaY + 6.65, cz);
      group.add(cap);
    }

    // Flanking Mediterranean cypresses & laurel beds
    for (const side of [-1, 1]) {
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.22, 11.0), mats.grass);
      lawn.position.set(pCx, mc.plazaY + 0.11, mc.zCenter + side * 19.5);
      group.add(lawn);
      for (let k = -1; k <= 1; k++) {
        const cyp = new THREE.Mesh(new THREE.ConeGeometry(1.1, 6.8, 8), mats.hedge);
        cyp.position.set(pCx - 4.0 + k * 4.2, mc.plazaY + 3.6, mc.zCenter + side * 20.0);
        cyp.castShadow = cast;
        group.add(cyp);
      }
    }
    circles.push({ x: pCx - 1.5, z: mc.zCenter, r: 4.5 });
  }

  // 3. PIAZZA NETTUNO — Landmark coastal park, sculptural Neptune trident fountain & sea belvedere (z = -864)
  let nettunoJet: THREE.Mesh;
  {
    const pn = LUNGOMARE_STATIONS.piazzaNettuno;
    const pW = pn.plazaMaxX - pn.plazaMinX;
    const pD = pn.zMax - pn.zMin;
    const pCx = (pn.plazaMinX + pn.plazaMaxX) * 0.5;

    // Main lava & travertine piazza floor
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(pW, pn.plazaY, pD), mats.lavaBasalt);
    plaza.position.set(pCx, pn.plazaY * 0.5, pn.zCenter);
    plaza.receiveShadow = true;
    group.add(plaza);

    const centralCarpet = new THREE.Mesh(new THREE.BoxGeometry(pW - 8, 0.04, 38), mats.travertine);
    centralCarpet.position.set(pCx + 1.5, pn.plazaY + 0.02, pn.zCenter);
    centralCarpet.receiveShadow = true;
    group.add(centralCarpet);

    // Lush north & south Mediterranean garden parterres
    for (const side of [-1, 1]) {
      const gz = pn.zCenter + side * 31.5;
      const rim = new THREE.Mesh(new THREE.BoxGeometry(pW - 7.0, 0.42, 22.0), mats.travertine);
      rim.position.set(pCx - 1.0, pn.plazaY + 0.21, gz);
      rim.receiveShadow = true;
      group.add(rim);
      const lawn = new THREE.Mesh(new THREE.BoxGeometry(pW - 8.6, 0.14, 20.4), mats.grass);
      lawn.position.set(pCx - 1.0, pn.plazaY + 0.41, gz);
      group.add(lawn);
      // Stone maritime pines shading the garden
      for (const ox of [-9.5, 2.5, 11.5]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 5.2, 7), mats.woodDark);
        trunk.position.set(pCx + ox, pn.plazaY + 2.8, gz);
        trunk.castShadow = cast;
        group.add(trunk);
        const canopy = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.6, 1.8, 10), mats.hedge);
        canopy.position.set(pCx + ox, pn.plazaY + 5.9, gz);
        canopy.castShadow = cast;
        group.add(canopy);
      }
    }

    // Sculptural Neptune Fountain (circular travertine pool + volcanic rock centerpiece + bronze trident)
    const fx = pCx + 1.5;
    const fPool = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.2, 0.72, 28), mats.travertine);
    fPool.position.set(fx, pn.plazaY + 0.36, pn.zCenter);
    fPool.castShadow = cast;
    fPool.receiveShadow = true;
    group.add(fPool);
    const fWater = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 6.0, 0.2, 28), mats.fountainWater);
    fWater.position.set(fx, pn.plazaY + 0.66, pn.zCenter);
    group.add(fWater);
    const fRock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 1), mats.lavaDark);
    fRock.scale.set(1.1, 0.85, 1.1);
    fRock.position.set(fx, pn.plazaY + 1.4, pn.zCenter);
    group.add(fRock);
    // Bronze trident spire
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 4.8, 8), mats.bronze);
    shaft.position.set(fx, pn.plazaY + 4.1, pn.zCenter);
    group.add(shaft);
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 0.22), mats.bronze);
    crossbar.position.set(fx, pn.plazaY + 5.5, pn.zCenter);
    group.add(crossbar);
    for (const tx of [-0.95, 0, 0.95]) {
      const prong = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.45, 6), mats.bronze);
      prong.position.set(fx + tx, pn.plazaY + 6.3, pn.zCenter);
      group.add(prong);
    }
    nettunoJet = new THREE.Mesh(
      new THREE.ConeGeometry(0.58, 2.6, 12),
      new THREE.MeshStandardMaterial({
        color: 0xdff5ff,
        emissive: 0x6ec3e8,
        emissiveIntensity: 0.32,
        transparent: true,
        opacity: 0.7,
        roughness: 0.16,
      }),
    );
    nettunoJet.position.set(fx, pn.plazaY + 3.1, pn.zCenter);
    nettunoJet.userData.dynamic = true;
    group.add(nettunoJet);
    circles.push({ x: fx, z: pn.zCenter, r: 7.4 });

    // Semicircular panoramic Piazza Nettuno seaside belvedere projecting over the volcanic cliff
    const belv = new THREE.Mesh(new THREE.CylinderGeometry(20.5, 21.2, 2.5, 24, 1, false, 0, Math.PI), mats.lavaDark);
    belv.position.set(pn.belvedereX0, LUNGOMARE_METRICS.promenadeY - 1.2, pn.zCenter);
    belv.receiveShadow = true;
    group.add(belv);
    const belvTop = new THREE.Mesh(new THREE.CylinderGeometry(19.6, 19.6, 0.14, 24, 1, false, 0, Math.PI), mats.travertine);
    belvTop.position.set(pn.belvedereX0, LUNGOMARE_METRICS.promenadeY + 0.06, pn.zCenter);
    belvTop.receiveShadow = true;
    group.add(belvTop);

    // Classic octagonal Cataniote "Chiosco" (seltz, limone e sale kiosk) at Piazza Nettuno
    addCataniaChiosco(group, pCx - 10.5, pn.plazaY, pn.zCenter - 15.5, mats, cast, colliders);
    // Second Chiosco near Viale Ruggero di Lauria / Solarium Sud
    addCataniaChiosco(group, 932.5, LUNGOMARE_METRICS.promenadeY, LUNGOMARE_SOLARIUMS[0].zCenter, mats, cast, colliders);
  }

  // 4. TWO ICONIC WOODEN SOLARIUM SUNBATHING DECKS PROJECTING OVER THE VOLCANIC LAVA CLIFF
  for (const sol of LUNGOMARE_SOLARIUMS) {
    const deckW = sol.deckX1 - sol.deckX0;
    const deckCx = (sol.deckX0 + sol.deckX1) * 0.5;

    // Slatted wooden timber deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.34, sol.lengthZ), mats.woodDeck);
    deck.position.set(deckCx, sol.deckY - 0.17, sol.zCenter);
    deck.castShadow = cast;
    deck.receiveShadow = true;
    group.add(deck);

    // Entry ramp connecting promenade to wooden solarium deck
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 6.2), mats.woodDeck);
    ramp.position.set(sol.deckX0 - 1.4, sol.deckY - 0.18, sol.zCenter);
    ramp.rotation.z = 0.07;
    group.add(ramp);

    // Timber pilings anchored into the black volcanic reef rocks below
    for (let px = sol.deckX0 + 1.4; px <= sol.deckX1 - 1.0; px += 4.2) {
      for (let pz = sol.zCenter - sol.lengthZ * 0.45; pz <= sol.zCenter + sol.lengthZ * 0.45; pz += 6.2) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.8, 6), mats.woodDark);
        piling.position.set(px, sol.deckY - 1.5, pz);
        group.add(piling);
      }
    }

    // White wooden seaside changing cabins along the north edge of the solarium
    for (let ci = 0; ci < 3; ci++) {
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.35, 2.4), mats.beaconWhite);
      cabin.position.set(sol.deckX0 + 2.8 + ci * 3.1, sol.deckY + 1.18, sol.zCenter - sol.lengthZ * 0.5 + 2.2);
      cabin.castShadow = cast;
      group.add(cabin);
      const cRoof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, 2.6), mats.chioscoAwning);
      cRoof.position.set(sol.deckX0 + 2.8 + ci * 3.1, sol.deckY + 2.42, sol.zCenter - sol.lengthZ * 0.5 + 2.2);
      group.add(cRoof);
    }

    // Stainless-steel swimming ladders descending directly from the wooden deck into the Ionian Sea
    for (const lz of [-sol.lengthZ * 0.28, sol.lengthZ * 0.24]) {
      for (const railOff of [-0.36, 0.36]) {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.9, 6), mats.steelLadder);
        rail.position.set(sol.deckX1 + 0.12, sol.deckY - 0.55, sol.zCenter + lz + railOff);
        group.add(rail);
      }
      for (let r = 0; r < 5; r++) {
        const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), mats.steelLadder);
        rung.rotation.x = Math.PI * 0.5;
        rung.position.set(sol.deckX1 + 0.12, sol.deckY - 1.55 + r * 0.45, sol.zCenter + lz);
        group.add(rung);
      }
    }

    // Summer beach umbrellas & wooden sun-loungers across the Solarium deck
    for (let ui = 0; ui < sol.umbrellaCount; ui++) {
      const col = ui % 2;
      const row = Math.floor(ui / 2);
      const rows = Math.ceil(sol.umbrellaCount / 2);
      const ux = sol.deckX0 + 5.2 + col * (deckW - 9.2);
      const uz = sol.zCenter - sol.lengthZ * 0.34 + (row / Math.max(1, rows - 1)) * (sol.lengthZ * 0.68);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.45, 6), mats.woodDark);
      pole.position.set(ux, sol.deckY + 1.22, uz);
      group.add(pole);
      const umb = new THREE.Mesh(
        new THREE.ConeGeometry(1.75, 0.62, 8),
        mats.umbrellaStripes[ui % mats.umbrellaStripes.length],
      );
      umb.position.set(ux, sol.deckY + 2.52, uz);
      umb.castShadow = cast;
      group.add(umb);
      // Sun lounger beside each umbrella
      const lounger = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.24, 0.75), mats.beaconWhite);
      lounger.position.set(ux, sol.deckY + 0.18, uz + 1.25);
      group.add(lounger);
    }
  }

  // 5. INSTANCED COASTAL PALMS, WARM LED STREETLAMPS, WOODEN BENCHES & VOLCANIC CLIFF ROCKS
  {
    const lampPositions: number[] = [];
    for (let z = zStart - 12; z >= zEnd + 12; z -= 24) {
      if (z <= -502 && z >= -588) continue; // Piazza Europa has its own Belvedere lamps
      lampPositions.push(z);
    }
    const lampCount = lampPositions.length;
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.13, 5.4, 7);
    const armGeo = new THREE.BoxGeometry(1.35, 0.1, 0.1);
    const bulbGeo = new THREE.BoxGeometry(0.55, 0.22, 0.36);

    const poleInst = new THREE.InstancedMesh(poleGeo, mats.ironRail, lampCount);
    const armInst = new THREE.InstancedMesh(armGeo, mats.ironRail, lampCount);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, mats.lampGlow, lampCount);
    poleInst.frustumCulled = armInst.frustumCulled = bulbInst.frustumCulled = false;

    const m4 = new THREE.Matrix4();
    const lampX = LUNGOMARE_METRICS.promenadeX - 1.35;
    lampPositions.forEach((z, i) => {
      m4.makeTranslation(lampX, LUNGOMARE_METRICS.promenadeY + 2.7, z);
      poleInst.setMatrixAt(i, m4);
      m4.makeTranslation(lampX - 0.55, LUNGOMARE_METRICS.promenadeY + 5.35, z);
      armInst.setMatrixAt(i, m4);
      m4.makeTranslation(lampX - 1.15, LUNGOMARE_METRICS.promenadeY + 5.22, z);
      bulbInst.setMatrixAt(i, m4);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    group.add(poleInst, armInst, bulbInst);

    // Coastal promenade timber benches facing the Ionian Sea
    const benchZs = lampPositions.filter((_, idx) => idx % 2 === 0);
    const benchGeo = new THREE.BoxGeometry(0.68, 0.45, 2.4);
    const benchInst = new THREE.InstancedMesh(benchGeo, mats.woodDeck, benchZs.length);
    benchInst.frustumCulled = false;
    benchZs.forEach((z, i) => {
      m4.makeTranslation(LUNGOMARE_METRICS.promenadeX + 0.75, LUNGOMARE_METRICS.promenadeY + 0.24, z + 6.5);
      benchInst.setMatrixAt(i, m4);
    });
    benchInst.instanceMatrix.needsUpdate = true;
    group.add(benchInst);

    // Sculpted Etna black volcanic lava boulders ("scogliera lavica") lining the entire coast
    const rockCount = 135;
    const rockGeo = new THREE.DodecahedronGeometry(3.4, 1);
    const rockInst = new THREE.InstancedMesh(rockGeo, mats.lavaDark, rockCount);
    rockInst.frustumCulled = false;
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const eul = new THREE.Euler();
    let ri = 0;
    for (let i = 0; i < rockCount; i++) {
      const rz = zStart - (i / rockCount) * totalLen + (rng() - 0.5) * 6;
      // Leave open navigable water inside San Giovanni Li Cuti sandy cove and Ognina harbor mouth
      const lc = LUNGOMARE_STATIONS.sanGiovanniLiCuti;
      const og = LUNGOMARE_STATIONS.porticcioloOgnina;
      const pn = LUNGOMARE_STATIONS.piazzaNettuno;
      if (rz <= lc.zMax && rz >= lc.zMin) continue;
      if (rz <= og.zMax && rz >= og.zMin) continue;
      // Push rocks outside Piazza Nettuno semicircular belvedere and Solarium wooden decks
      const nearNettuno = Math.abs(rz - pn.zCenter) <= 24;
      const nearSolarium = LUNGOMARE_SOLARIUMS.some((s) => Math.abs(rz - s.zCenter) <= s.lengthZ * 0.5 + 3);
      const minSeaOffset = nearNettuno ? 22.0 : nearSolarium ? 23.0 : 3.2;
      const rx = LUNGOMARE_METRICS.coastX + minSeaOffset + rng() * 14.0;
      pos.set(rx, -1.25 + rng() * 0.78, rz);
      eul.set(rng() * 0.6, rng() * Math.PI * 2, rng() * 0.6);
      quat.setFromEuler(eul);
      scl.set(0.75 + rng() * 1.55, 0.34 + rng() * 0.52, 0.8 + rng() * 1.6);
      m4.compose(pos, quat, scl);
      rockInst.setMatrixAt(ri++, m4);
    }
    rockInst.count = ri;
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    group.add(rockInst);
  }

  return {
    group,
    update(_dt: number, elapsed: number) {
      const p = 1.0 + Math.sin(elapsed * 4.1 + 1.2) * 0.09;
      nettunoJet.scale.set(1.0 + Math.cos(elapsed * 5.0) * 0.07, p, 1.0 + Math.sin(elapsed * 4.7) * 0.07);
    },
  };
}

/** Builds a traditional octagonal Cataniote street kiosk ("Chiosco" for seltz, limone e sale). */
function addCataniaChiosco(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  mats: LungomareMaterials,
  cast: boolean,
  colliders: AABB[],
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const counter = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.65, 1.15, 8), mats.travertine);
  counter.position.y = 0.58;
  counter.castShadow = cast;
  g.add(counter);

  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 2.75, 8), mats.glassShop);
  core.position.y = 1.95;
  g.add(core);

  const canopy = new THREE.Mesh(new THREE.ConeGeometry(3.45, 1.45, 8), mats.chioscoAwning);
  canopy.position.y = 3.85;
  canopy.castShadow = cast;
  g.add(canopy);

  const signBand = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, 0.36, 8), mats.lampGlow);
  signBand.position.y = 3.05;
  g.add(signBand);

  parent.add(g);
  colliders.push({ minX: x - 2.8, maxX: x + 2.8, minZ: z - 2.8, maxZ: z + 2.8 });
}
