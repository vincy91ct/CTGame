import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

/** Volante della Polizia di Stato (modificabile individualmente in questo file) */
export const policeVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_police',
  vehicleType: 'police',
  displayNameIt: 'Volante Polizia',
  sourceFile: 'src/assets/vehicles/police.vehicle.ts',
  nosBoostMultiplier: 1.46,
  seatCapacity: 4,
  isEmergency: true,
});
