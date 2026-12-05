import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

/** Nissan GT-R R35 (modello GLB di David Sirera con assetto AWD sportivo e varianti vernice). */
export const gtrVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_gtr',
  vehicleType: 'gtr',
  displayNameIt: 'Nissan GT-R',
  sourceFile: 'src/assets/vehicles/gtr.vehicle.ts',
  nosBoostMultiplier: 1.65,
  seatCapacity: 2,
});
