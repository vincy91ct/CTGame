import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

/** Berlina cittadina standard di Catania (modificabile individualmente in questo file) */
export const sedanVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_sedan',
  vehicleType: 'sedan',
  displayNameIt: 'Berlina Cittadina',
  sourceFile: 'src/assets/vehicles/sedan.vehicle.ts',
  nosBoostMultiplier: 1.32,
  seatCapacity: 4,
});
