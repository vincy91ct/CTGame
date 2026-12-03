import * as THREE from 'three';
import type { AssetBuildOptions } from '../core/types';
import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

const baseScooterVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_scooter',
  vehicleType: 'scooter',
  displayNameIt: 'Scooter Urbano',
  sourceFile: 'src/assets/vehicles/scooter.vehicle.ts',
  nosBoostMultiplier: 1.3,
  seatCapacity: 2,
});

/** Scooter urbano mediterraneo con parabrezza, specchietti cromati, bauletto posteriore con poggiaschiena, pedana e targa. */
export const scooterVehicleAsset = {
  ...baseScooterVehicleAsset,
  build(options: AssetBuildOptions = {}) {
    const base = baseScooterVehicleAsset.build(options);
    const castShadow = options.castShadow ?? true;

    // Calcola gli ingombri reali del modello base per ancorare i dettagli senza compenetrazioni
    base.group.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(base.group);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    if (bounds.isEmpty()) {
      size.set(0.72, 1.14, 1.88);
      center.set(0, 0.57, 0);
    } else {
      bounds.getSize(size);
      bounds.getCenter(center);
    }

    const halfW = size.x * 0.5;
    const halfL = size.z * 0.5;
    const minY = bounds.isEmpty() ? 0 : bounds.min.y;

    const kit = new THREE.Group();
    kit.name = 'scooter_urban_kit';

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

    // Materiali tipici da scooter urbano mediterraneo
    const chromeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9e1e8, roughness: 0.16, metalness: 0.92 }));
    const mirrorGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe3edf7, roughness: 0.08, metalness: 0.96 }));
    const clearWindshieldMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdff2ff,
        roughness: 0.1,
        metalness: 0.1,
        transparent: true,
        opacity: 0.42,
      }),
    );
    const darkPlasticMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.72, metalness: 0.08 }));
    const rubberMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.9 }));
    const seatCushionMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2b211c, roughness: 0.78 }));
    const headlightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff9db,
        emissive: 0xfff3bf,
        emissiveIntensity: 1.35,
        roughness: 0.18,
      }),
    );
    const reflectorRedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xd62828,
        emissive: 0xb51717,
        emissiveIntensity: 1.2,
        roughness: 0.22,
      }),
    );
    const amberMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59f00,
        emissive: 0xe67700,
        emissiveIntensity: 0.95,
        roughness: 0.25,
      }),
    );
    const whitePlateMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.45 }));
    const euBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1864ab, roughness: 0.45 }));

    // 1. Parabrezza trasparente urbano con staffe cromate
    const windshieldGroup = new THREE.Group();
    windshieldGroup.position.set(center.x, minY + size.y * 0.98, center.z + size.z * 0.27);
    const screen = addPart(windshieldGroup, new THREE.BoxGeometry(size.x * 0.68, size.y * 0.34, 0.014), clearWindshieldMat, 0, 0.14, 0.02, false);
    screen.rotation.x = -0.18;
    for (const side of [-1, 1] as const) {
      const rod = addPart(windshieldGroup, new THREE.CylinderGeometry(0.007, 0.007, 0.26, 6), chromeMat, side * (size.x * 0.22), 0.02, 0.01, false);
      rod.rotation.x = -0.18;
    }
    kit.add(windshieldGroup);

    // 2. Specchietti retrovisori tondi cromati sul manubrio
    for (const side of [-1, 1] as const) {
      const mirror = new THREE.Group();
      mirror.position.set(center.x + side * (halfW * 0.72), minY + size.y * 0.88, center.z + size.z * 0.25);
      const stalk = addPart(mirror, new THREE.CylinderGeometry(0.006, 0.007, 0.18, 6), chromeMat, side * 0.045, 0.075, 0, false);
      stalk.rotation.z = -side * 0.42;
      const housing = addPart(mirror, new THREE.CylinderGeometry(0.048, 0.048, 0.018, 14), chromeMat, side * 0.095, 0.15, 0, false);
      housing.rotation.x = Math.PI * 0.5;
      const glass = addPart(mirror, new THREE.CylinderGeometry(0.041, 0.041, 0.006, 14), mirrorGlassMat, side * 0.095, 0.15, -0.009, false);
      glass.rotation.x = Math.PI * 0.5;
      kit.add(mirror);
    }

    // 3. Faro anteriore tondo con ghiera cromata + frecce sullo scudo
    const headlight = new THREE.Group();
    headlight.position.set(center.x, minY + size.y * 0.84, center.z + halfL * 0.74);
    const bezel = addPart(headlight, new THREE.CylinderGeometry(0.072, 0.072, 0.024, 16), chromeMat, 0, 0, 0, false);
    bezel.rotation.x = Math.PI * 0.5;
    const lens = addPart(headlight, new THREE.CylinderGeometry(0.06, 0.06, 0.014, 16), headlightMat, 0, 0, 0.01, false);
    lens.rotation.x = Math.PI * 0.5;
    kit.add(headlight);

    for (const side of [-1, 1] as const) {
      addPart(
        kit,
        new THREE.BoxGeometry(0.065, 0.028, 0.02),
        amberMat,
        center.x + side * (halfW * 0.44),
        minY + size.y * 0.62,
        center.z + halfL * 0.82,
        false,
      );
    }

    // 4. Pedana piatta con listelli antiscivolo in gomma + gancio portaborse sul retroscudo
    for (const offset of [-0.12, -0.04, 0.04, 0.12]) {
      addPart(kit, new THREE.BoxGeometry(0.022, 0.012, size.z * 0.28), rubberMat, center.x + offset, minY + size.y * 0.26, center.z + size.z * 0.08, false);
    }
    addPart(kit, new THREE.BoxGeometry(0.028, 0.045, 0.03), chromeMat, center.x, minY + size.y * 0.58, center.z + size.z * 0.2, false);

    // 5. Portapacchi cromato + bauletto posteriore (top case) con poggiaschiena e catadiottro
    const topCase = new THREE.Group();
    topCase.position.set(center.x, minY + size.y * 0.78, center.z - halfL * 0.88);
    // Piastra portapacchi cromata
    addPart(topCase, new THREE.BoxGeometry(0.28, 0.022, 0.28), chromeMat, 0, -0.145, 0.02, false);
    // Corpo del bauletto
    addPart(topCase, new THREE.BoxGeometry(0.38, 0.27, 0.34), darkPlasticMat, 0, 0, 0);
    // Fascia catadiottro rossa posteriore
    addPart(topCase, new THREE.BoxGeometry(0.3, 0.042, 0.014), reflectorRedMat, 0, 0.015, -0.172, false);
    // Cuscino poggiaschiena anteriore per il passeggero
    addPart(topCase, new THREE.BoxGeometry(0.24, 0.12, 0.036), seatCushionMat, 0, -0.02, 0.18, false);
    kit.add(topCase);

    // 6. Marmitta laterale destra con paracalore cromato
    const muffler = new THREE.Group();
    muffler.position.set(center.x + halfW * 0.58, minY + size.y * 0.25, center.z - size.z * 0.24);
    muffler.rotation.x = 0.14;
    const body = addPart(muffler, new THREE.CylinderGeometry(0.044, 0.044, 0.34, 10), darkPlasticMat, 0, 0, 0);
    body.rotation.x = Math.PI * 0.5;
    addPart(muffler, new THREE.BoxGeometry(0.016, 0.052, 0.24), chromeMat, 0.042, 0.005, 0, false);
    kit.add(muffler);

    // 7. Fanale posteriore + portatarga scooter (quadrato piccolo)
    const rearZ = center.z - halfL * 0.9;
    addPart(kit, new THREE.BoxGeometry(0.11, 0.055, 0.028), reflectorRedMat, center.x, minY + size.y * 0.56, rearZ, false);

    const plateHolder = new THREE.Group();
    plateHolder.position.set(center.x, minY + size.y * 0.42, rearZ - 0.02);
    plateHolder.rotation.x = 0.22;
    addPart(plateHolder, new THREE.BoxGeometry(0.135, 0.135, 0.01), whitePlateMat, 0, 0, 0, false);
    addPart(plateHolder, new THREE.BoxGeometry(0.022, 0.12, 0.012), euBlueMat, -0.052, 0, -0.002, false);
    kit.add(plateHolder);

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