import { sedanVehicleAsset } from './sedan.vehicle';
import { sportsVehicleAsset } from './sports.vehicle';
import { gtrVehicleAsset } from './gtr.vehicle';
import { lamboVehicleAsset } from './lambo.vehicle';
import { taxiVehicleAsset } from './taxi.vehicle';
import { policeVehicleAsset } from './police.vehicle';
import { ambulanceVehicleAsset } from './ambulance.vehicle';
import { busVehicleAsset } from './bus.vehicle';
import { truckVehicleAsset } from './truck.vehicle';
import { vanVehicleAsset } from './van.vehicle';
import { motorcycleVehicleAsset } from './motorcycle.vehicle';
import { scooterVehicleAsset } from './scooter.vehicle';

export {
  sedanVehicleAsset,
  sportsVehicleAsset,
  gtrVehicleAsset,
  lamboVehicleAsset,
  taxiVehicleAsset,
  policeVehicleAsset,
  ambulanceVehicleAsset,
  busVehicleAsset,
  truckVehicleAsset,
  vanVehicleAsset,
  motorcycleVehicleAsset,
  scooterVehicleAsset,
};

export const VEHICLE_ASSETS = [
  sedanVehicleAsset,
  sportsVehicleAsset,
  gtrVehicleAsset,
  lamboVehicleAsset,
  taxiVehicleAsset,
  policeVehicleAsset,
  ambulanceVehicleAsset,
  busVehicleAsset,
  truckVehicleAsset,
  vanVehicleAsset,
  motorcycleVehicleAsset,
  scooterVehicleAsset,
] as const;
