import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

/** Scooter urbano mediterraneo (modificabile individualmente in questo file) */
export const scooterVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_scooter',
  vehicleType: 'scooter',
  displayNameIt: 'Scooter Urbano',
  sourceFile: 'src/assets/vehicles/scooter.vehicle.ts',
  nosBoostMultiplier: 1.30,
  seatCapacity: 2,
});
