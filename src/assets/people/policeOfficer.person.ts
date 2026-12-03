import * as THREE from 'three';
import type { AssetBuildOptions, AssetDescriptor } from '../core/types';
import { buildHumanRig } from './_shared/humanRig';

/** Quote di ancoraggio sul rig umano (già tarate per heightScale: 1.03). */
const ANCHOR = {
  waistY: 0.95,
  chestY: 1.28,
  shoulderY: 1.44,
  torsoHalfDepth: 0.128,
  torsoHalfWidth: 0.195,
  legMidY: 0.49,
  legOuterX: 0.165,
} as const;

/** Agente di Polizia di Stato con cinturone d'ordinanza, bande cremisi, fondina, radio, placca e paletta di segnalazione. */
export const policeOfficerPersonAsset: AssetDescriptor = {
  id: 'person_police_officer',
  category: 'people',
  displayNameIt: 'Agente di Polizia',
  sourceFile: 'src/assets/people/policeOfficer.person.ts',
  build(options: AssetBuildOptions = {}) {
    const castShadow = options.castShadow ?? true;
    const rig = buildHumanRig(
      'person_police_officer',
      {
        skinColor: 0xe2b690,
        hairColor: 0x1e1a18,
        torsoColor: 0x162d50, // Blu Polizia di Stato
        pantsColor: 0x132440,
        shoesColor: 0x121417,
        accentColor: 0x162b4c,
        headgear: 'police_cap',
        heightScale: 1.03,
      },
      options,
    );

    const gear = new THREE.Group();
    gear.name = 'police_officer_gear';

    const localGeos: THREE.BufferGeometry[] = [];
    const localMats: THREE.Material[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      localGeos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      localMats.push(m);
      return m;
    };

    const addPart = (
      parent: THREE.Object3D,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      shadow = castShadow,
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(trackGeo(geo), mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    // Materiali d'ordinanza Polizia di Stato
    const leatherMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.65, metalness: 0.08 }));
    const crimsonMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9e1b32, roughness: 0.62 })); // Cremisi istituzionale
    const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.85 }));
    const silverMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc2c9d2, roughness: 0.28, metalness: 0.88 }));
    const whiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.45 }));
    const paddleRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.4 }));
    const darkNavyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f1f38, roughness: 0.78 }));

    // 1. Cinturone d'ordinanza con fibbia, fondina (destra) e portamanette/tasche (sinistra)
    addPart(
      gear,
      new THREE.BoxGeometry(ANCHOR.torsoHalfWidth * 2.1, 0.058, ANCHOR.torsoHalfDepth * 2.14),
      leatherMat,
      0,
      ANCHOR.waistY,
      0,
    );
    addPart(gear, new THREE.BoxGeometry(0.068, 0.062, 0.022), silverMat, 0, ANCHOR.waistY, ANCHOR.torsoHalfDepth * 1.1, false);

    // Fondina laterale destra
    const holster = new THREE.Group();
    holster.position.set(-(ANCHOR.torsoHalfWidth + 0.032), ANCHOR.waistY - 0.075, 0.01);
    holster.rotation.z = 0.08;
    addPart(holster, new THREE.BoxGeometry(0.052, 0.16, 0.075), leatherMat, 0, 0, 0);
    addPart(holster, new THREE.BoxGeometry(0.042, 0.045, 0.055), leatherMat, 0, 0.085, -0.025, false); // Calcio sporgente
    gear.add(holster);

    // Portamanette e tasca porta-caricatori sul lato sinistro
    addPart(gear, new THREE.BoxGeometry(0.065, 0.085, 0.052), leatherMat, ANCHOR.torsoHalfWidth + 0.028, ANCHOR.waistY - 0.015, 0.035);
    addPart(gear, new THREE.BoxGeometry(0.055, 0.095, 0.045), leatherMat, ANCHOR.torsoHalfWidth + 0.022, ANCHOR.waistY - 0.015, -0.045);

    // 2. Paletta di segnalazione infilata al cinturone (lato sinistro-posteriore)
    const paddle = new THREE.Group();
    paddle.position.set(ANCHOR.torsoHalfWidth + 0.025, ANCHOR.waistY + 0.09, -0.085);
    paddle.rotation.set(0.15, 0.25, -0.18);
    addPart(paddle, new THREE.CylinderGeometry(0.01, 0.01, 0.15, 6), whiteMat, 0, -0.07, 0, false);
    const discOuter = addPart(paddle, new THREE.CylinderGeometry(0.068, 0.068, 0.01, 14), whiteMat, 0, 0.05, 0, false);
    discOuter.rotation.x = Math.PI * 0.5;
    const discInner = addPart(paddle, new THREE.CylinderGeometry(0.046, 0.046, 0.013, 14), paddleRedMat, 0, 0.05, 0, false);
    discInner.rotation.x = Math.PI * 0.5;
    gear.add(paddle);

    // 3. Spalline con gradi dorati e profilo cremisi
    for (const side of [-1, 1] as const) {
      addPart(gear, new THREE.BoxGeometry(0.105, 0.016, 0.052), darkNavyMat, side * 0.155, ANCHOR.shoulderY, 0, false);
      addPart(gear, new THREE.BoxGeometry(0.018, 0.019, 0.054), goldMat, side * 0.185, ANCHOR.shoulderY, 0, false);
      addPart(gear, new THREE.BoxGeometry(0.012, 0.019, 0.054), crimsonMat, side * 0.12, ANCHOR.shoulderY, 0, false);
    }

    // 4. Placca metallica sul petto sinistro + fascia scritta "POLIZIA" sulla schiena
    addPart(gear, new THREE.BoxGeometry(0.052, 0.064, 0.01), goldMat, 0.085, ANCHOR.chestY + 0.04, ANCHOR.torsoHalfDepth + 0.008, false);
    addPart(gear, new THREE.BoxGeometry(0.032, 0.036, 0.013), crimsonMat, 0.085, ANCHOR.chestY + 0.04, ANCHOR.torsoHalfDepth + 0.009, false);
    addPart(gear, new THREE.BoxGeometry(0.22, 0.042, 0.008), whiteMat, 0, ANCHOR.chestY + 0.07, -(ANCHOR.torsoHalfDepth + 0.006), false);

    // 5. Radio d'ordinanza con microfono a spalla (lato destro)
    const radio = new THREE.Group();
    radio.position.set(-0.115, ANCHOR.chestY + 0.07, ANCHOR.torsoHalfDepth + 0.02);
    addPart(radio, new THREE.BoxGeometry(0.046, 0.088, 0.028), leatherMat, 0, 0, 0, false);
    addPart(radio, new THREE.CylinderGeometry(0.0035, 0.0045, 0.12, 5), leatherMat, -0.014, 0.095, 0, false);
    gear.add(radio);

    // 6. Bande laterali cremisi sui pantaloni (segno distintivo Polizia di Stato)
    for (const side of [-1, 1] as const) {
      addPart(gear, new THREE.BoxGeometry(0.012, 0.68, 0.024), crimsonMat, side * ANCHOR.legOuterX, ANCHOR.legMidY, 0, false);
    }

    rig.group.add(gear);

    return {
      id: this.id,
      category: this.category,
      group: rig.group,
      dispose: () => {
        rig.dispose();
        for (const g of localGeos) g.dispose();
        for (const m of localMats) m.dispose();
      },
    };
  },
};