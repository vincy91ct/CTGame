import * as THREE from 'three';
import type { AssetBuildOptions } from '../core/types';
import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

const baseTaxiVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_taxi',
  vehicleType: 'taxi',
  displayNameIt: 'Taxi Catania',
  sourceFile: 'src/assets/vehicles/taxi.vehicle.ts',
  nosBoostMultiplier: 1.34,
  seatCapacity: 4,
});

/** Crea una targa civile italiana (bianca con bande blu EU laterali). */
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
  // Traccia caratteri centrale
  const chars = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width * 0.54, height * 0.36, 0.015)), darkMat);
  plate.add(chars);

  return plate;
}

/** Taxi urbano di Catania con insegna luminosa sul tetto, scacchiera laterale, stemma licenza, antenna radio e targhe. */
export const taxiVehicleAsset = {
  ...baseTaxiVehicleAsset,
  build(options: AssetBuildOptions = {}) {
    const base = baseTaxiVehicleAsset.build(options);
    const castShadow = options.castShadow ?? true;

    // Calcola gli ingombri reali della scocca base per ancorare gli accessori senza compenetrazioni
    base.group.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(base.group);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    if (bounds.isEmpty()) {
      size.set(1.82, 1.46, 4.35);
      center.set(0, 0.73, 0);
    } else {
      bounds.getSize(size);
      bounds.getCenter(center);
    }

    const halfW = size.x * 0.5;
    const halfL = size.z * 0.5;
    const roofY = bounds.isEmpty() ? 1.46 : bounds.max.y;
    const beltY = bounds.isEmpty() ? 0.64 : bounds.min.y + size.y * 0.44;
    const bumperY = bounds.isEmpty() ? 0.42 : bounds.min.y + size.y * 0.28;

    const kit = new THREE.Group();
    kit.name = 'taxi_catania_kit';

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

    // Materiali dedicati Taxi urbano
    const taxiYellowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffc400,
        emissive: 0xd99b00,
        emissiveIntensity: 0.75,
        roughness: 0.28,
      }),
    );
    const freeGreenLedMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2f9e44,
        emissive: 0x2b8a3e,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      }),
    );
    const darkTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.65, metalness: 0.25 }));
    const whiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.42 }));
    const cataniaRedMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.48 }));
    const cataniaBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1864ab, roughness: 0.48 }));
    const fogLightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfff4c2,
        emissive: 0xffe066,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      }),
    );

    // 1. Insegna luminosa "TAXI" sul tetto con spia verde "LIBERO"
    const roofSign = new THREE.Group();
    roofSign.name = 'taxi_roof_sign';
    roofSign.position.set(center.x, roofY + 0.01, center.z + size.z * 0.04);

    // Base magnetica nera
    addPart(roofSign, new THREE.BoxGeometry(0.46, 0.024, 0.16), darkTrimMat, 0, 0.012, 0, false);
    // Corpo luminoso giallo leggermente rastremato
    addPart(roofSign, new THREE.BoxGeometry(0.42, 0.11, 0.13), taxiYellowMat, 0, 0.075, 0);
    // Bordo superiore nero + barra scritta centrale stilizzata fronte/retro
    addPart(roofSign, new THREE.BoxGeometry(0.43, 0.014, 0.136), darkTrimMat, 0, 0.132, 0, false);
    addPart(roofSign, new THREE.BoxGeometry(0.26, 0.042, 0.136), darkTrimMat, 0, 0.075, 0, false);
    // Spia laterale verde (taxi libero)
    addPart(roofSign, new THREE.BoxGeometry(0.036, 0.036, 0.04), freeGreenLedMat, 0.22, 0.06, 0, false);
    kit.add(roofSign);

    // 2. Antenna radio taxi sul tetto posteriore
    const antennaZ = center.z - size.z * 0.24;
    addPart(kit, new THREE.CylinderGeometry(0.015, 0.022, 0.024, 8), darkTrimMat, center.x, roofY + 0.01, antennaZ, false);
    const whip = addPart(kit, new THREE.CylinderGeometry(0.003, 0.005, 0.34, 5), darkTrimMat, center.x, roofY + 0.175, antennaZ - 0.035, false);
    whip.rotation.x = -0.22;

    // 3. Scacchiera laterale (banda taxi) + stemma licenza comunale Catania sulle portiere anteriori
    const checkCount = 12;
    const stripeLen = size.z * 0.56;
    const cellLen = stripeLen / checkCount;
    const cellH = 0.032;

    for (const side of [-1, 1] as const) {
      const sideX = center.x + side * (halfW + 0.008);

      // Doppia fila sfalsata a scacchiera
      for (let i = 0; i < checkCount; i++) {
        const zPos = center.z - stripeLen * 0.5 + (i + 0.5) * cellLen;
        const topMat = i % 2 === 0 ? darkTrimMat : taxiYellowMat;
        const botMat = i % 2 === 0 ? taxiYellowMat : darkTrimMat;
        addPart(kit, new THREE.BoxGeometry(0.012, cellH, cellLen * 0.96), topMat, sideX, beltY + cellH * 0.5, zPos, false);
        addPart(kit, new THREE.BoxGeometry(0.012, cellH, cellLen * 0.96), botMat, sideX, beltY - cellH * 0.5, zPos, false);
      }

      // Stemma licenza comunale Catania (rosso-blu) sulla portiera anteriore
      const badgeZ = center.z + size.z * 0.08;
      const badgeY = beltY - 0.11;
      addPart(kit, new THREE.BoxGeometry(0.014, 0.12, 0.16), whiteMat, sideX, badgeY, badgeZ, false);
      addPart(kit, new THREE.BoxGeometry(0.016, 0.055, 0.068), cataniaRedMat, sideX, badgeY + 0.018, badgeZ + 0.034, false);
      addPart(kit, new THREE.BoxGeometry(0.016, 0.055, 0.068), cataniaBlueMat, sideX, badgeY + 0.018, badgeZ - 0.034, false);
      addPart(kit, new THREE.BoxGeometry(0.016, 0.022, 0.11), darkTrimMat, sideX, badgeY - 0.034, badgeZ, false);
    }

    // 4. Fendinebbia anteriori + targhe italiane anteriore e posteriore
    const frontZ = center.z + halfL + 0.01;
    for (const side of [-1, 1] as const) {
      addPart(kit, new THREE.BoxGeometry(0.095, 0.042, 0.02), fogLightMat, center.x + side * (halfW * 0.62), bumperY - 0.02, frontZ, false);
    }

    const frontPlate = createItalianPlate(0.36, 0.09, whiteMat, cataniaBlueMat, darkTrimMat, trackGeo);
    frontPlate.position.set(center.x, bumperY - 0.01, frontZ + 0.008);
    kit.add(frontPlate);

    const rearPlate = createItalianPlate(0.38, 0.095, whiteMat, cataniaBlueMat, darkTrimMat, trackGeo);
    rearPlate.position.set(center.x, bumperY + 0.09, center.z - halfL - 0.012);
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