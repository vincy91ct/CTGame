import * as THREE from 'three';
import type { AssetBuildOptions } from '../core/types';
import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

const baseSportsVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_sports',
  vehicleType: 'sports',
  displayNameIt: 'Auto Sportiva GT',
  sourceFile: 'src/assets/vehicles/sports.vehicle.ts',
  nosBoostMultiplier: 1.55,
  seatCapacity: 2,
});

/** Crea una targa italiana compatta (bianca con bande blu EU laterali). */
function createItalianPlate(
  width: number,
  height: number,
  whiteMat: THREE.Material,
  euBlueMat: THREE.Material,
  darkMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): THREE.Group {
  const plate = new THREE.Group();
  plate.add(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, height, 0.012)), whiteMat));

  for (const side of [-1, 1] as const) {
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width * 0.11, height * 0.88, 0.015)), euBlueMat);
    band.position.x = side * (width * 0.43);
    plate.add(band);
  }
  const chars = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width * 0.54, height * 0.36, 0.015)), darkMat);
  plate.add(chars);

  return plate;
}

/** Coupé sportiva GT con kit aerodinamico in carbonio (ala posteriore, splitter, minigonne, diffusore), quadruplo scarico e DRL. */
export const sportsVehicleAsset = {
  ...baseSportsVehicleAsset,
  build(options: AssetBuildOptions = {}) {
    const base = baseSportsVehicleAsset.build(options);
    const castShadow = options.castShadow ?? true;

    // Calcola gli ingombri reali della scocca base per ancorare il kit aerodinamico senza compenetrazioni
    base.group.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(base.group);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    if (bounds.isEmpty()) {
      size.set(1.94, 1.24, 4.48);
      center.set(0, 0.62, 0);
    } else {
      bounds.getSize(size);
      bounds.getCenter(center);
    }

    const halfW = size.x * 0.5;
    const halfL = size.z * 0.5;
    const minY = bounds.isEmpty() ? 0 : bounds.min.y;
    const roofY = bounds.isEmpty() ? 1.24 : bounds.max.y;
    const lowerY = minY + size.y * 0.14;
    const deckY = minY + size.y * 0.68;

    const kit = new THREE.Group();
    kit.name = 'sports_gt_aero_kit';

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

    // Materiali GT ad alte prestazioni
    const carbonMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.36, metalness: 0.32 }));
    const titaniumMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xaab2bc, roughness: 0.24, metalness: 0.9 }));
    const accentRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.34, metalness: 0.2 }));
    const stripeWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.38 }));
    const euBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1864ab, roughness: 0.45 }));
    const drlLedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xdbeeff,
        emissiveIntensity: 1.5,
        roughness: 0.15,
      }),
    );
    const rainLightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff2a2a,
        emissive: 0xe03131,
        emissiveIntensity: 1.8,
        roughness: 0.18,
      }),
    );

    // 1. Ala posteriore GT in carbonio con supporti e paratie laterali (endplates)
    const wing = new THREE.Group();
    wing.name = 'gt_rear_wing';
    wing.position.set(center.x, deckY + 0.16, center.z - halfL * 0.88);

    const wingW = size.x * 0.92;
    const blade = addPart(wing, new THREE.BoxGeometry(wingW, 0.032, 0.24), carbonMat, 0, 0.06, 0);
    blade.rotation.x = 0.12;
    // Filetto rosso sul bordo d'uscita dell'ala
    const gurneyFlap = addPart(wing, new THREE.BoxGeometry(wingW, 0.016, 0.016), accentRedMat, 0, 0.082, -0.115, false);
    gurneyFlap.rotation.x = 0.12;

    for (const side of [-1, 1] as const) {
      // Supporti verticali
      addPart(wing, new THREE.BoxGeometry(0.026, 0.18, 0.14), carbonMat, side * (wingW * 0.26), -0.03, 0.02);
      // Paratie laterali (endplates)
      addPart(wing, new THREE.BoxGeometry(0.018, 0.15, 0.28), carbonMat, side * (wingW * 0.505), 0.055, 0);
    }
    kit.add(wing);

    // 2. Splitter anteriore in carbonio con tiranti metallici, canard laterali e DRL aggressivi
    const frontZ = center.z + halfL;
    addPart(kit, new THREE.BoxGeometry(size.x * 0.96, 0.028, 0.22), carbonMat, center.x, lowerY, frontZ + 0.02);
    addPart(kit, new THREE.BoxGeometry(size.x * 0.94, 0.012, 0.016), accentRedMat, center.x, lowerY + 0.012, frontZ + 0.125, false);

    for (const side of [-1, 1] as const) {
      // Tiranti splitter
      const strut = addPart(kit, new THREE.CylinderGeometry(0.006, 0.006, 0.13, 6), titaniumMat, side * (halfW * 0.42), lowerY + 0.07, frontZ + 0.07, false);
      strut.rotation.x = -0.3;
      // Canard aerodinamici sugli angoli del paraurti
      const canard = addPart(kit, new THREE.BoxGeometry(0.08, 0.014, 0.18), carbonMat, center.x + side * (halfW + 0.015), lowerY + 0.16, frontZ - 0.16, false);
      canard.rotation.set(0.24, 0, -side * 0.18);
      // Strisce DRL LED affilate
      const drl = addPart(kit, new THREE.BoxGeometry(0.26, 0.022, 0.022), drlLedMat, center.x + side * (halfW * 0.62), minY + size.y * 0.46, frontZ + 0.008, false);
      drl.rotation.z = side * 0.12;
    }

    // 3. Minigonne laterali (side skirts) in carbonio con filetto rosso + prese d'aria laterali
    for (const side of [-1, 1] as const) {
      const skirtX = center.x + side * (halfW + 0.012);
      addPart(kit, new THREE.BoxGeometry(0.055, 0.036, size.z * 0.56), carbonMat, skirtX, lowerY + 0.015, center.z);
      addPart(kit, new THREE.BoxGeometry(0.014, 0.014, size.z * 0.54), accentRedMat, skirtX + side * 0.024, lowerY + 0.025, center.z, false);
      // Presa d'aria laterale davanti al passaruota posteriore
      addPart(kit, new THREE.BoxGeometry(0.022, size.y * 0.22, 0.24), carbonMat, center.x + side * (halfW + 0.006), minY + size.y * 0.44, center.z - size.z * 0.16, false);
    }

    // 4. Diffusore posteriore con pinne verticali, luce pioggia LED centrale e quadruplo scarico in titanio
    const rearZ = center.z - halfL;
    addPart(kit, new THREE.BoxGeometry(size.x * 0.84, 0.11, 0.14), carbonMat, center.x, lowerY + 0.05, rearZ - 0.01);
    for (const fx of [-0.46, -0.22, 0.22, 0.46]) {
      addPart(kit, new THREE.BoxGeometry(0.018, 0.12, 0.16), carbonMat, center.x + fx, lowerY + 0.05, rearZ - 0.02, false);
    }
    // Luce pioggia LED stile GT3 al centro del diffusore
    addPart(kit, new THREE.BoxGeometry(0.075, 0.045, 0.022), rainLightMat, center.x, lowerY + 0.06, rearZ - 0.085, false);

    // Quadruplo terminale di scarico (2 a sinistra, 2 a destra)
    for (const side of [-1, 1] as const) {
      for (const offset of [-0.055, 0.055]) {
        const pipe = addPart(
          kit,
          new THREE.CylinderGeometry(0.038, 0.038, 0.14, 12),
          titaniumMat,
          center.x + side * (halfW * 0.56) + offset,
          lowerY + 0.065,
          rearZ - 0.045,
          false,
        );
        pipe.rotation.x = Math.PI * 0.5;
      }
    }

    // 5. Doppia striscia racing sul tetto + sfogo aria sul cofano anteriore
    for (const side of [-1, 1] as const) {
      addPart(kit, new THREE.BoxGeometry(0.11, 0.008, size.z * 0.34), stripeWhiteMat, center.x + side * 0.1, roofY + 0.004, center.z - size.z * 0.04, false);
    }
    addPart(kit, new THREE.BoxGeometry(0.36, 0.018, 0.22), carbonMat, center.x, minY + size.y * 0.63, center.z + size.z * 0.26, false);

    // 6. Targhe italiane anteriore e posteriore
    const frontPlate = createItalianPlate(0.34, 0.085, stripeWhiteMat, euBlueMat, carbonMat, trackGeo);
    frontPlate.position.set(center.x, lowerY + 0.16, frontZ + 0.014);
    kit.add(frontPlate);

    const rearPlate = createItalianPlate(0.36, 0.09, stripeWhiteMat, euBlueMat, carbonMat, trackGeo);
    rearPlate.position.set(center.x, lowerY + 0.28, rearZ - 0.014);
    rearPlate.rotation.y = Math.PI;
    kit.add(rearPlate);

    base.group.add(kit);

    return {
      ...base,
      dispose: () => {
        base.dispose();
        for (const g of localGeos) g.dispose();
        for (const m of localMats) m.dispose();
      },
    };
  },
};