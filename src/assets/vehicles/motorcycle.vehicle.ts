import * as THREE from 'three';
import type { AssetBuildOptions } from '../core/types';
import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

const baseMotorcycleVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_motorcycle',
  vehicleType: 'motorcycle',
  displayNameIt: 'Moto Stradale',
  sourceFile: 'src/assets/vehicles/motorcycle.vehicle.ts',
  nosBoostMultiplier: 1.5,
  seatCapacity: 2,
});

/** Moto stradale sportiva con cupolino fumé, winglets aerodinamiche, scarico sportivo, specchietti, TFT e portatarga corto. */
export const motorcycleVehicleAsset = {
  ...baseMotorcycleVehicleAsset,
  build(options: AssetBuildOptions = {}) {
    const base = baseMotorcycleVehicleAsset.build(options);
    const castShadow = options.castShadow ?? true;

    // Calcola gli ingombri reali del modello base per ancorare i dettagli senza compenetrazioni
    base.group.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(base.group);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    if (bounds.isEmpty()) {
      size.set(0.76, 1.12, 2.08);
      center.set(0, 0.56, 0);
    } else {
      bounds.getSize(size);
      bounds.getCenter(center);
    }

    const halfW = size.x * 0.5;
    const halfL = size.z * 0.5;
    const minY = bounds.isEmpty() ? 0 : bounds.min.y;

    const kit = new THREE.Group();
    kit.name = 'motorcycle_sport_kit';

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

    // Materiali sportivi
    const carbonMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.45, metalness: 0.25 }));
    const titaniumMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.3, metalness: 0.85 }));
    const smokedGlassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x101822,
        roughness: 0.12,
        metalness: 0.2,
        transparent: true,
        opacity: 0.72,
      }),
    );
    const mirrorGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdbe6f2, roughness: 0.08, metalness: 0.95 }));
    const tftScreenMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b1624,
        emissive: 0x1c7ed6,
        emissiveIntensity: 0.85,
        roughness: 0.2,
      }),
    );
    const drlWhiteMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xe7f5ff,
        emissiveIntensity: 1.4,
        roughness: 0.15,
      }),
    );
    const tailRedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe03131,
        emissive: 0xc92a2a,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      }),
    );
    const amberLedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59f00,
        emissive: 0xe67700,
        emissiveIntensity: 1.1,
        roughness: 0.25,
      }),
    );
    const whitePlateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.45 }));
    const euBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1864ab, roughness: 0.45 }));

    // 1. Cupolino fumé aerodinamico + strumentazione TFT
    const windshield = addPart(
      kit,
      new THREE.BoxGeometry(size.x * 0.46, size.y * 0.24, 0.018),
      smokedGlassMat,
      center.x,
      minY + size.y * 0.84,
      center.z + size.z * 0.26,
      false,
    );
    windshield.rotation.x = -0.68;

    const tft = addPart(
      kit,
      new THREE.BoxGeometry(0.13, 0.072, 0.016),
      tftScreenMat,
      center.x,
      minY + size.y * 0.78,
      center.z + size.z * 0.21,
      false,
    );
    tft.rotation.x = -0.55;

    // 2. Specchietti retrovisori sportivi sul cupolino
    for (const side of [-1, 1] as const) {
      const mirror = new THREE.Group();
      mirror.position.set(center.x + side * (halfW * 0.62), minY + size.y * 0.82, center.z + size.z * 0.27);
      const stalk = addPart(mirror, new THREE.CylinderGeometry(0.008, 0.01, 0.15, 6), carbonMat, side * 0.055, 0.05, 0, false);
      stalk.rotation.z = -side * 0.85;
      const head = addPart(mirror, new THREE.BoxGeometry(0.11, 0.052, 0.024), carbonMat, side * 0.13, 0.095, -0.01, false);
      head.rotation.y = side * 0.22;
      const glass = addPart(mirror, new THREE.BoxGeometry(0.095, 0.04, 0.006), mirrorGlassMat, side * 0.13, 0.095, -0.023, false);
      glass.rotation.y = side * 0.22;
      kit.add(mirror);
    }

    // 3. Winglets aerodinamiche laterali (stile superbike) + strisce DRL anteriori
    for (const side of [-1, 1] as const) {
      const wing = addPart(
        kit,
        new THREE.BoxGeometry(0.13, 0.016, 0.16),
        carbonMat,
        center.x + side * (halfW * 0.62),
        minY + size.y * 0.62,
        center.z + size.z * 0.28,
      );
      wing.rotation.set(0.18, -side * 0.22, -side * 0.12);

      // DRL anteriore sottile
      const drl = addPart(
        kit,
        new THREE.BoxGeometry(0.11, 0.018, 0.02),
        drlWhiteMat,
        center.x + side * 0.085,
        minY + size.y * 0.68,
        center.z + halfL * 0.82,
        false,
      );
      drl.rotation.z = side * 0.24;
    }

    // 4. Tappo serbatoio in alluminio fresato
    addPart(
      kit,
      new THREE.CylinderGeometry(0.042, 0.046, 0.014, 12),
      titaniumMat,
      center.x,
      minY + size.y * 0.78,
      center.z + size.z * 0.04,
      false,
    );

    // 5. Terminale di scarico sportivo laterale destro (carbonio + fondello titanio)
    const exhaust = new THREE.Group();
    exhaust.position.set(center.x + halfW * 0.56, minY + size.y * 0.34, center.z - size.z * 0.24);
    exhaust.rotation.x = 0.26;
    const midPipe = addPart(exhaust, new THREE.CylinderGeometry(0.026, 0.028, 0.28, 8), titaniumMat, -0.01, -0.02, 0.22, false);
    midPipe.rotation.x = Math.PI * 0.5;
    const muffler = addPart(exhaust, new THREE.CylinderGeometry(0.048, 0.04, 0.38, 10), carbonMat, 0, 0, -0.06);
    muffler.rotation.x = Math.PI * 0.5;
    const tip = addPart(exhaust, new THREE.CylinderGeometry(0.042, 0.047, 0.055, 10), titaniumMat, 0, 0, -0.265, false);
    tip.rotation.x = Math.PI * 0.5;
    kit.add(exhaust);

    // 6. Codino: luce posteriore LED + portatarga corto (tail tidy) con frecce
    const tailZ = center.z - halfL * 0.84;
    addPart(kit, new THREE.BoxGeometry(0.14, 0.032, 0.026), tailRedMat, center.x, minY + size.y * 0.74, tailZ, false);

    const tailTidy = new THREE.Group();
    tailTidy.position.set(center.x, minY + size.y * 0.64, tailZ - 0.04);
    tailTidy.rotation.x = 0.42;
    addPart(tailTidy, new THREE.BoxGeometry(0.036, 0.14, 0.014), carbonMat, 0, 0.03, 0, false);
    // Targa moto quadrata (formato italiano)
    addPart(tailTidy, new THREE.BoxGeometry(0.155, 0.155, 0.01), whitePlateMat, 0, -0.07, -0.008, false);
    addPart(tailTidy, new THREE.BoxGeometry(0.024, 0.14, 0.012), euBlueMat, -0.06, -0.07, -0.008, false);
    // Frecce LED posteriori
    for (const side of [-1, 1] as const) {
      addPart(tailTidy, new THREE.BoxGeometry(0.045, 0.016, 0.018), amberLedMat, side * 0.105, 0.02, -0.004, false);
    }
    kit.add(tailTidy);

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