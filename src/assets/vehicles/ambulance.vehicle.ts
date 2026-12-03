import { createVehicleAssetDescriptor } from './_shared/vehicleAdapter';

/** Ambulanza 118 Emergenza Sanitaria (modificabile individualmente in questo file) */
export const ambulanceVehicleAsset = createVehicleAssetDescriptor({
  id: 'vehicle_ambulance',
  vehicleType: 'ambulance',
  displayNameIt: 'Ambulanza 118',
  sourceFile: 'src/assets/vehicles/ambulance.vehicle.ts',
  nosBoostMultiplier: 1.36,
  seatCapacity: 3,
  isEmergency: true,
});
