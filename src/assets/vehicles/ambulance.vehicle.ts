import * as THREE from 'three';
import type { AssetBuildOptions } from '../core/types';
import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

const baseAmbulanceVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_ambulance',
  vehicleType: 'ambulance',
  displayNameIt: 'Ambulanza 118',
  sourceFile: 'src/assets/vehicles/ambulance.vehicle.ts',
  nosBoostMultiplier: 1.36,
  seatCapacity: 3,
  isEmergency: true,
});

/** Crea una croce di soccorso in rilievo (utilizzata su fiancate, cofano e portelloni). */
function createRescueCross(
  size: number,
  thickness: number,
  crossMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): THREE.Group {
  const cross = new THREE.Group();
  cross.add(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(thickness, size, size * 0.3)), crossMat));
  cross.add(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(thickness, size * 0.3, size)), crossMat));
  return cross;
}

/** Crea una targa italiana (bianca con bande blu EU laterali). */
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

/** Ambulanza 118 Emergenza Sanitaria con barra LED, lampeggianti posteriori, livrea alta visibilità, clima tetto e pedana barella. */
export const ambulanceVehicleAsset = {
  ...baseAmbulanceVehicleAsset,
  build(options: AssetBuildOptions = {}) {
    const base = baseAmbulanceVehicleAsset.build(options);
    const castShadow = options.castShadow ?? true;

    // Calcola gli ingombri reali del furgone base per ancorare gli accessori senza compenetrazioni
    base.group.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(base.group);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    if (bounds.isEmpty()) {
      size.set(2.05, 2.38, 5.45);
      center.set(0, 1.19, 0);
    } else {
      bounds.getSize(size);
      bounds.getCenter(center);
    }

    const halfW = size.x * 0.5;
    const halfL = size.z * 0.5;
    const minY = bounds.isEmpty() ? 0 : bounds.min.y;
    const roofY = bounds.isEmpty() ? 2.38 : bounds.max.y;
    const beltY = minY + size.y * 0.46;
    const bumperY = minY + size.y * 0.2;

    const kit = new THREE.Group();
    kit.name = 'ambulance_118_kit';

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

    // Materiali 118 Emergenza Sanitaria
    const whiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.36 }));
    const orange118Mat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf25c05, roughness: 0.42 }));
    const hiVisYellowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe4f07a,
        emissive: 0x3a4212,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.2,
      }),
    );
    const euBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1864ab, roughness: 0.45 }));
    const darkMetalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.58, metalness: 0.55 }));
    const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xaeb6bf, roughness: 0.35, metalness: 0.8 }));
    const ledBlueMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x228be6,
        emissive: 0x1c7ed6,
        emissiveIntensity: 1.7,
        roughness: 0.16,
      }),
    );
    const sceneLightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xe7f5ff,
        emissiveIntensity: 1.15,
        roughness: 0.18,
      }),
    );

    // 1. Barra lampeggiante LED anteriore sul tetto cabina
    const frontBar = new THREE.Group();
    frontBar.name = 'ambulance_front_lightbar';
    frontBar.position.set(center.x, roofY + 0.055, center.z + halfL * 0.56);
    const barW = size.x * 0.78;
    addPart(frontBar, new THREE.BoxGeometry(barW * 0.34, 0.095, 0.24), whiteMat, 0, 0.015, 0);
    for (const side of [-1, 1] as const) {
      addPart(frontBar, new THREE.BoxGeometry(barW * 0.32, 0.09, 0.23), ledBlueMat, side * (barW * 0.33), 0.015, 0, false);
    }
    kit.add(frontBar);

    // 2. Unità climatizzatore vano sanitario + antenna radio 118 + lampeggianti posteriori sul tetto
    addPart(kit, new THREE.BoxGeometry(size.x * 0.44, 0.14, size.z * 0.16), whiteMat, center.x, roofY + 0.07, center.z - size.z * 0.06);
    addPart(kit, new THREE.BoxGeometry(size.x * 0.38, 0.06, 0.03), darkMetalMat, center.x, roofY + 0.08, center.z - size.z * 0.14, false);

    const antZ = center.z - size.z * 0.24;
    addPart(kit, new THREE.CylinderGeometry(0.016, 0.024, 0.025, 8), darkMetalMat, center.x, roofY + 0.012, antZ, false);
    const whip = addPart(kit, new THREE.CylinderGeometry(0.0035, 0.0055, 0.38, 5), darkMetalMat, center.x, roofY + 0.2, antZ - 0.03, false);
    whip.rotation.x = -0.2;

    for (const side of [-1, 1] as const) {
      addPart(
        kit,
        new THREE.BoxGeometry(0.16, 0.09, 0.14),
        ledBlueMat,
        center.x + side * (halfW * 0.78),
        roofY + 0.045,
        center.z - halfL * 0.86,
        false,
      );
    }

    // 3. Livrea laterale 118: fascia arancione + filetto riflettente + croce di soccorso + faretti laterali
    for (const side of [-1, 1] as const) {
      const sideX = center.x + side * (halfW + 0.008);
      addPart(kit, new THREE.BoxGeometry(0.014, size.y * 0.12, size.z * 0.74), orange118Mat, sideX, beltY, center.z - size.z * 0.04, false);
      addPart(kit, new THREE.BoxGeometry(0.016, size.y * 0.028, size.z * 0.74), hiVisYellowMat, sideX, beltY - size.y * 0.075, center.z - size.z * 0.04, false);

      // Croce 118 sul vano sanitario
      const cross = createRescueCross(size.y * 0.22, 0.018, orange118Mat, trackGeo);
      cross.position.set(sideX, beltY + size.y * 0.22, center.z - size.z * 0.16);
      kit.add(cross);

      // Faretto laterale di lavoro in alto
      addPart(kit, new THREE.BoxGeometry(0.02, 0.06, 0.18), sceneLightMat, sideX, roofY - 0.14, center.z - size.z * 0.14, false);
    }

    // 4. Frontale: strobo blu in calandra + fascia alta visibilità + targa anteriore
    const frontZ = center.z + halfL + 0.01;
    for (const side of [-1, 1] as const) {
      addPart(kit, new THREE.BoxGeometry(0.12, 0.04, 0.024), ledBlueMat, center.x + side * (halfW * 0.36), bumperY + 0.24, frontZ, false);
    }
    const frontPlate = createItalianPlate(0.36, 0.09, whiteMat, euBlueMat, darkMetalMat, trackGeo);
    frontPlate.position.set(center.x, bumperY, frontZ + 0.008);
    kit.add(frontPlate);

    // 5. Posteriore: luci di lavoro sopra i portelloni, bande alta visibilità, pedana carico barella e targa
    const rearZ = center.z - halfL - 0.012;
    addPart(kit, new THREE.BoxGeometry(0.24, 0.065, 0.024), sceneLightMat, center.x, roofY - 0.12, rearZ, false);

    for (const side of [-1, 1] as const) {
      addPart(kit, new THREE.BoxGeometry(size.x * 0.36, size.y * 0.1, 0.014), orange118Mat, center.x + side * (halfW * 0.48), beltY, rearZ, false);
      addPart(kit, new THREE.BoxGeometry(size.x * 0.36, size.y * 0.032, 0.016), hiVisYellowMat, center.x + side * (halfW * 0.48), beltY - size.y * 0.07, rearZ, false);
    }

    // Pedana/gradino posteriore antiscivolo per il carico barella
    addPart(kit, new THREE.BoxGeometry(size.x * 0.72, 0.045, 0.16), steelMat, center.x, minY + 0.24, rearZ - 0.07);
    addPart(kit, new THREE.BoxGeometry(size.x * 0.7, 0.012, 0.12), darkMetalMat, center.x, minY + 0.266, rearZ - 0.07, false);

    const rearPlate = createItalianPlate(0.38, 0.095, whiteMat, euBlueMat, darkMetalMat, trackGeo);
    rearPlate.position.set(center.x, bumperY + 0.18, rearZ - 0.004);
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