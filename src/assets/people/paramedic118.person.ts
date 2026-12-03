import * as THREE from 'three';
import type { AssetBuildOptions, AssetDescriptor } from '../core/types';
import { buildHumanRig } from './_shared/humanRig';

/** Quote di ancoraggio sul rig umano standard (~1.75 m), facili da rifinire se cambi le proporzioni di humanRig. */
const ANCHOR = {
  waistY: 0.92,
  chestY: 1.24,
  neckY: 1.44,
  torsoHalfDepth: 0.125,
  torsoHalfWidth: 0.19,
  ankleY: 0.24,
} as const;

function createCrossBadge(
  bgMat: THREE.Material,
  crossMat: THREE.Material,
  size: number,
): THREE.Group {
  const badge = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(size, size, 0.008), bgMat);
  const vBar = new THREE.Mesh(new THREE.BoxGeometry(size * 0.26, size * 0.74, 0.012), crossMat);
  const hBar = new THREE.Mesh(new THREE.BoxGeometry(size * 0.74, size * 0.26, 0.012), crossMat);
  badge.add(base, vBar, hBar);
  return badge;
}

/** Soccorritore Paramedico 118 con dotazione tecnica (zaino emergenza, stetoscopio, radio, cinturone e bande alta visibilità). */
export const paramedic118PersonAsset: AssetDescriptor = {
  id: 'person_paramedic_118',
  category: 'people',
  displayNameIt: 'Paramedico 118',
  sourceFile: 'src/assets/people/paramedic118.person.ts',
  build(options: AssetBuildOptions = {}) {
    const castShadow = options.castShadow ?? true;
    const rig = buildHumanRig(
      'person_paramedic_118',
      {
        skinColor: 0xe6bc96,
        hairColor: 0x35271d,
        torsoColor: 0xf05a14, // Arancione alta visibilità 118
        pantsColor: 0x1b2f4a, // Blu operativo
        shoesColor: 0x171a20, // Scarponcino antinfortunistico
        highVisStripes: true,
      },
      options,
    );

    const gear = new THREE.Group();
    gear.name = 'paramedic_118_gear';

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

    // Materiali dedicati alla dotazione
    const reflectiveMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe4f07a,
        emissive: 0x3a4212,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.25,
      }),
    );
    const bagRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.72 }));
    const darkGearMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.82 }));
    const metalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb8c0cc, roughness: 0.28, metalness: 0.85 }));
    const whiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.5 }));
    const blueBadgeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x134b8a, roughness: 0.55 }));

    // 1. Cinturone tecnico con fibbia e tasca porta-strumenti
    addPart(gear, new THREE.BoxGeometry(ANCHOR.torsoHalfWidth * 2.08, 0.055, ANCHOR.torsoHalfDepth * 2.12), darkGearMat, 0, ANCHOR.waistY, 0);
    addPart(gear, new THREE.BoxGeometry(0.065, 0.06, 0.02), metalMat, 0, ANCHOR.waistY, ANCHOR.torsoHalfDepth * 1.08, false);
    addPart(gear, new THREE.BoxGeometry(0.075, 0.11, 0.055), darkGearMat, ANCHOR.torsoHalfWidth + 0.025, ANCHOR.waistY - 0.02, 0.02);

    // 2. Bretelle verticali alta visibilità sulle spalle + patch 118 sul petto
    for (const side of [-1, 1] as const) {
      addPart(
        gear,
        new THREE.BoxGeometry(0.042, 0.24, ANCHOR.torsoHalfDepth * 2.06),
        reflectiveMat,
        side * 0.115,
        ANCHOR.chestY + 0.06,
        0,
        false,
      );
    }
    const chestBadge = createCrossBadge(blueBadgeMat, whiteMat, 0.075);
    chestBadge.position.set(-0.085, ANCHOR.chestY + 0.04, ANCHOR.torsoHalfDepth + 0.008);
    gear.add(chestBadge);

    // 3. Radio VHF agganciata sulla spalla sinistra con antenna
    const radio = new THREE.Group();
    radio.position.set(0.125, ANCHOR.chestY + 0.08, ANCHOR.torsoHalfDepth + 0.022);
    addPart(radio, new THREE.BoxGeometry(0.048, 0.095, 0.03), darkGearMat, 0, 0, 0, false);
    addPart(radio, new THREE.CylinderGeometry(0.004, 0.005, 0.11, 5), darkGearMat, 0.015, 0.095, 0, false);
    gear.add(radio);

    // 4. Stetoscopio attorno al collo
    const stethoArc = addPart(
      gear,
      new THREE.TorusGeometry(0.088, 0.009, 6, 14, Math.PI * 1.25),
      darkGearMat,
      0,
      ANCHOR.neckY - 0.03,
      0.01,
      false,
    );
    stethoArc.rotation.set(Math.PI * 0.42, 0, Math.PI * 0.875);
    const chestPiece = addPart(
      gear,
      new THREE.CylinderGeometry(0.022, 0.022, 0.012, 10),
      metalMat,
      0.045,
      ANCHOR.chestY - 0.02,
      ANCHOR.torsoHalfDepth + 0.014,
      false,
    );
    chestPiece.rotation.x = Math.PI * 0.5;

    // 5. Zaino medico 118 sulla schiena con banda riflettente e croce bianca
    const pack = new THREE.Group();
    pack.position.set(0, ANCHOR.chestY - 0.05, -(ANCHOR.torsoHalfDepth + 0.095));
    addPart(pack, new THREE.BoxGeometry(0.28, 0.38, 0.15), bagRedMat, 0, 0, 0);
    addPart(pack, new THREE.BoxGeometry(0.29, 0.04, 0.156), reflectiveMat, 0, -0.10, 0, false);
    addPart(pack, new THREE.BoxGeometry(0.11, 0.025, 0.025), darkGearMat, 0, 0.205, 0, false); // Maniglia superiore
    const backBadge = createCrossBadge(whiteMat, bagRedMat, 0.11);
    backBadge.position.set(0, 0.05, -0.078);
    pack.add(backBadge);
    gear.add(pack);

    // 6. Bande riflettenti sulle caviglie dei pantaloni
    for (const side of [-1, 1] as const) {
      addPart(gear, new THREE.CylinderGeometry(0.068, 0.068, 0.038, 10), reflectiveMat, side * 0.095, ANCHOR.ankleY, 0, false);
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