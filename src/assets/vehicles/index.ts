import type { AssetDescriptor } from '../core/types';

/**
 * All 19 Catania vehicles (sedan/BMW/Chevrolet, sports, GT-R, Lambo, taxi, police,
 * ambulance, fire truck, cargo truck, van, bus/Montreal Bus, motorcycle, Vespa scooter,
 * helicopter & spaceships) are now loaded directly from `.glb` files via
 * `src/world/vehicleGlbLoader.ts` and `src/world/aerialAndAirport.ts`.
 */
export const VEHICLE_ASSETS: readonly AssetDescriptor[] = [] as const;
