import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

/** Autocarro pesante merci (modificabile individualmente in questo file) */
export const truckVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_truck',
  vehicleType: 'truck',
  displayNameIt: 'Camion Trasporto Merci',
  sourceFile: 'src/assets/vehicles/truck.vehicle.ts',
  nosBoostMultiplier: 1.20,
  seatCapacity: 2,
});
