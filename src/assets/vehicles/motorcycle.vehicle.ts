import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

/** Moto stradale sportiva (modificabile individualmente in questo file) */
export const motorcycleVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_motorcycle',
  vehicleType: 'motorcycle',
  displayNameIt: 'Moto Stradale',
  sourceFile: 'src/assets/vehicles/motorcycle.vehicle.ts',
  nosBoostMultiplier: 1.50,
  seatCapacity: 2,
});
