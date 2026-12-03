import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

/** Furgone commerciale cittadino (modificabile individualmente in questo file) */
export const vanVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_van',
  vehicleType: 'van',
  displayNameIt: 'Furgone Commerciale',
  sourceFile: 'src/assets/vehicles/van.vehicle.ts',
  nosBoostMultiplier: 1.28,
  seatCapacity: 3,
});
