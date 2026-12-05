import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

/** Lamborghini Aventador V12 (modello GLB 1:1 ad altissime prestazioni). */
export const lamboVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_lambo',
  vehicleType: 'lambo',
  displayNameIt: 'Lamborghini Aventador',
  sourceFile: 'src/assets/vehicles/lambo.vehicle.ts',
  nosBoostMultiplier: 1.72,
  seatCapacity: 2,
});
