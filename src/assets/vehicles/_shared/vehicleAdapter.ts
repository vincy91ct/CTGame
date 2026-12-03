import * as THREE from 'three';
import { VEHICLE_PROFILES, type VehicleProfile, type VehicleType } from '../../../config';
import { buildCar, type BuiltCar } from '../../../world/CarFactory';
import {
  type AssetBuildOptions,
  type AssetBuildResult,
  type AssetDescriptor,
  createGroupDisposer,
} from '../../core/types';

export interface VehicleAssetOptions extends AssetBuildOptions {
  /** Optional custom paint override applied to the primary body material */
  paintColor?: THREE.ColorRepresentation;
  /** Optional NOS tuning multiplier override */
  nosPower?: number;
}

export interface VehicleAssetBuildResult extends AssetBuildResult {
  readonly vehicleType: VehicleType;
  readonly physicsProfile: VehicleProfile;
  readonly builtCar: BuiltCar;
}

export interface VehicleAssetConfig {
  readonly id: string;
  readonly vehicleType: VehicleType;
  readonly displayNameIt: string;
  readonly sourceFile: string;
  readonly defaultPaintColor?: THREE.ColorRepresentation;
  readonly nosBoostMultiplier: number;
  readonly seatCapacity: number;
  readonly isEmergency?: boolean;
}

/**
 * Shared adapter linking each dedicated 1-vehicle-1-file module to `CarFactory`
 * and `VEHICLE_PROFILES`. Editing a vehicle's file lets you customize paint,
 * scale, physics defaults, or attach extra trim without touching other vehicles.
 */
export function createVehicleAssetDescriptor(
  config: VehicleAssetConfig,
  customize?: (built: BuiltCar, options: VehicleAssetOptions) => void,
): AssetDescriptor<VehicleAssetOptions> & {
  readonly vehicleType: VehicleType;
  readonly config: VehicleAssetConfig;
  readonly physicsProfile: VehicleProfile;
  build: (options?: VehicleAssetOptions) => VehicleAssetBuildResult;
} {
  const physicsProfile = VEHICLE_PROFILES[config.vehicleType];

  return {
    id: config.id,
    category: 'vehicles',
    displayNameIt: config.displayNameIt,
    sourceFile: config.sourceFile,
    vehicleType: config.vehicleType,
    config,
    physicsProfile,
    build(options: VehicleAssetOptions = {}): VehicleAssetBuildResult {
      const built = buildCar(config.vehicleType);
      const group = built.group;
      group.name = config.id;

      const paint = options.paintColor ?? options.color ?? config.defaultPaintColor;
      if (paint !== undefined && built.bodyMat) {
        built.bodyMat.color.set(paint);
      }

      if (options.scale !== undefined && options.scale !== 1) {
        group.scale.setScalar(options.scale);
      }

      const castShadow = options.castShadow ?? true;
      const receiveShadow = options.receiveShadow ?? true;
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.castShadow = castShadow;
          obj.receiveShadow = receiveShadow;
        }
      });

      if (customize) {
        customize(built, options);
      }

      return {
        id: config.id,
        category: 'vehicles',
        group,
        vehicleType: config.vehicleType,
        physicsProfile,
        builtCar: built,
        dispose: createGroupDisposer(group),
      };
    },
  };
}
