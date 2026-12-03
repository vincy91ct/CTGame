import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

/** Taxi urbano di Catania (modificabile individualmente in questo file) */
export const taxiVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_taxi',
  vehicleType: 'taxi',
  displayNameIt: 'Taxi Catania',
  sourceFile: 'src/assets/vehicles/taxi.vehicle.ts',
  nosBoostMultiplier: 1.34,
  seatCapacity: 4,
});
