import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

/** Autobus urbano AMTS Catania (modificabile individualmente in questo file) */
export const busVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_bus',
  vehicleType: 'bus',
  displayNameIt: 'Autobus Urbano AMTS',
  sourceFile: 'src/assets/vehicles/bus.vehicle.ts',
  nosBoostMultiplier: 1.22,
  seatCapacity: 24,
});
