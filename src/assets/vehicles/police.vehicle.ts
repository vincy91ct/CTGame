import * as THREE from 'three';
import type { AssetBuildOptions } from '../core/types';
import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

const basePoliceVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_police',
  vehicleType: 'police',
  displayNameIt: 'Volante Polizia',
  sourceFile: 'src/assets/vehicles/police.vehicle.ts',
  nosBoostMultiplier: 1.46,
  seatCapacity: 4,
  isEmergency: true,
});

/** Crea una targa stilizzata "POLIZIA" (bianca con banda cremisi e banda blu laterale). */
function createPolicePlate(
  width: number,
  height: number,
  whiteMat: THREE.Material,
  crimsonMat: THREE.Material,
  blueMat: THREE.Material,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
): THREE.Group {
  const plate = new THREE.Group();
  plate.add(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, height, 0.014)), whiteMat));

  const leftBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width * 0.14, height * 0.88, 0.017)), blueMat);
  leftBand.position.x = -width * 0.41;
  plate.add(leftBand);

  const textStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width * 0.62, height * 0.34, 0.017)), crimsonMat);
  textStripe.position.x = width * 0.08;
  plate.add(textStripe);

  return plate;
}

/** Volante della Polizia di Stato con barra LED aerodinamica, strobo in calandra, livrea laterale, antenne TETRA e targhe. */
export const policeVehicleAsset = {
  ...basePoliceVehicleAsset,
  build(options: AssetBuildOptions = {}) {
    const base = basePoliceVehicleAsset.build(options);
    const castShadow = options.castShadow ?? true;

    // Calcola gli ingombri reali della scocca base per ancorare gli accessori senza compenetrazioni
    base.group.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(base.group);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    if (bounds.isEmpty()) {
      size.set(1.85, 1.45, 4.45);
      center.set(0, 0.72, 0);
    } else {
      bounds.getSize(size);
      bounds.getCenter(center);
    }

    const halfW = size.x * 0.5;
    const halfL = size.z * 0.5;
    const roofY = bounds.isEmpty() ? 1.44 : bounds.max.y;
    const beltY = bounds.isEmpty() ? 0.62 : bounds.min.y + size.y * 0.44;
    const bumperY = bounds.isEmpty() ? 0.42 : bounds.min.y + size.y * 0.28;

    const kit = new THREE.Group();
    kit.name = 'police_volante_kit';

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

    // Materiali dedicati Volante Polizia di Stato
    const whiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.35, metalness: 0.08 }));
    const policeBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0b5ea8, roughness: 0.38, metalness: 0.15 }));
    const crimsonMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9e1b32, roughness: 0.48 }));
    const darkMetalMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x191d24, roughness: 0.52, metalness: 0.65 }));
    const ledBlueMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x228be6,
        emissive: 0x1c7ed6,
        emissiveIntensity: 1.6,
        roughness: 0.18,
        metalness: 0.1,
      }),
    );
    const alleyLightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xdbeeff,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      }),
    );

    // 1. Barra lampeggiante LED aerodinamica sul tetto + faretti laterali (alley lights)
    const lightbar = new THREE.Group();
    lightbar.name = 'police_lightbar';
    lightbar.position.set(center.x, roofY + 0.055, center.z + size.z * 0.02);

    const barW = size.x * 0.68;
    // Piedini di fissaggio al tetto
    for (const side of [-1, 1] as const) {
      addPart(lightbar, new THREE.BoxGeometry(0.08, 0.05, 0.18), darkMetalMat, side * (barW * 0.4), -0.035, 0, false);
    }
    // Corpo centrale bianco con pannello superiore scuro
    addPart(lightbar, new THREE.BoxGeometry(barW * 0.32, 0.085, 0.22), whiteMat, 0, 0.015, 0);
    addPart(lightbar, new THREE.BoxGeometry(barW * 0.34, 0.016, 0.23), darkMetalMat, 0, 0.06, 0, false);

    // Moduli LED blu destro e sinistro
    for (const side of [-1, 1] as const) {
      addPart(lightbar, new THREE.BoxGeometry(barW * 0.33, 0.08, 0.21), ledBlueMat, side * (barW * 0.33), 0.015, 0, false);
      // Faretto laterale di ricerca
      addPart(lightbar, new THREE.BoxGeometry(0.018, 0.055, 0.12), alleyLightMat, side * (barW * 0.505), 0.015, 0, false);
    }
    kit.add(lightbar);

    // 2. Doppia antenna radio TETRA / VHF sulla parte posteriore del tetto
    const antennaZ = center.z - size.z * 0.22;
    addPart(kit, new THREE.CylinderGeometry(0.018, 0.026, 0.03, 8), darkMetalMat, center.x, roofY + 0.01, antennaZ, false);
    const mainWhip = addPart(kit, new THREE.CylinderGeometry(0.004, 0.006, 0.42, 5), darkMetalMat, center.x, roofY + 0.22, antennaZ - 0.04, false);
    mainWhip.rotation.x = -0.22;

    addPart(kit, new THREE.CylinderGeometry(0.012, 0.018, 0.022, 8), darkMetalMat, center.x + 0.14, roofY + 0.008, antennaZ - 0.05, false);
    const auxWhip = addPart(kit, new THREE.CylinderGeometry(0.003, 0.0045, 0.24, 5), darkMetalMat, center.x + 0.14, roofY + 0.125, antennaZ - 0.07, false);
    auxWhip.rotation.x = -0.18;

    // 3. Livrea laterale Polizia di Stato (banda bianca + profilo cremisi su entrambe le fiancate)
    for (const side of [-1, 1] as const) {
      const sideX = center.x + side * (halfW + 0.008);
      addPart(kit, new THREE.BoxGeometry(0.014, size.y * 0.13, size.z * 0.62), whiteMat, sideX, beltY, center.z, false);
      addPart(kit, new THREE.BoxGeometry(0.016, size.y * 0.026, size.z * 0.62), crimsonMat, sideX, beltY - size.y * 0.075, center.z, false);
      // Banda obliqua posteriore in stile livrea moderna
      const slash = addPart(kit, new THREE.BoxGeometry(0.016, size.y * 0.22, 0.16), whiteMat, sideX, beltY + size.y * 0.06, center.z - size.z * 0.26, false);
      slash.rotation.x = 0.48;
    }

    // 4. Strobo blu integrati nella calandra anteriore + bullbar discreto
    const frontZ = center.z + halfL + 0.01;
    for (const side of [-1, 1] as const) {
      addPart(kit, new THREE.BoxGeometry(0.11, 0.036, 0.024), ledBlueMat, center.x + side * (halfW * 0.34), bumperY + 0.14, frontZ, false);
    }
    // Barra di protezione anteriore compatta
    const pushBar = new THREE.Group();
    pushBar.position.set(center.x, bumperY + 0.06, frontZ + 0.04);
    addPart(pushBar, new THREE.BoxGeometry(size.x * 0.48, 0.042, 0.042), darkMetalMat, 0, 0.08, 0);
    addPart(pushBar, new THREE.BoxGeometry(size.x * 0.48, 0.042, 0.042), darkMetalMat, 0, -0.06, 0);
    for (const side of [-1, 1] as const) {
      addPart(pushBar, new THREE.BoxGeometry(0.045, 0.26, 0.055), darkMetalMat, side * (size.x * 0.22), 0.01, -0.01);
    }
    kit.add(pushBar);

    // 5. Targhe "POLIZIA" anteriore e posteriore
    const frontPlate = createPolicePlate(0.36, 0.095, whiteMat, crimsonMat, policeBlueMat, trackGeo);
    frontPlate.position.set(center.x, bumperY - 0.01, frontZ + 0.012);
    kit.add(frontPlate);

    const rearPlate = createPolicePlate(0.38, 0.10, whiteMat, crimsonMat, policeBlueMat, trackGeo);
    rearPlate.position.set(center.x, bumperY + 0.10, center.z - halfL - 0.012);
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