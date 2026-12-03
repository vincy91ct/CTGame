import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

/** Coupé sportiva ad alte prestazioni (modificabile individualmente in questo file) */
export const sportsVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_sports',
  vehicleType: 'sports',
  displayNameIt: 'Auto Sportiva GT',
  sourceFile: 'src/assets/vehicles/sports.vehicle.ts',
  nosBoostMultiplier: 1.55,
  seatCapacity: 2,
});
