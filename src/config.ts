/** Tunable game parameters — Soft 3D GTA2 prototype */
export type VehicleType = 'taxi' | 'sedan' | 'sports' | 'police' | 'bus' | 'van' | 'motorcycle';

export interface VehicleProfile {
  maxSpeed: number;          // forward units/s
  reverseSpeed: number;
  grassMaxSpeed: number;
  accel: number;             // engine force
  grassAccelMul: number;
  brakeForce: number;
  handbrakeGrip: number;     // lateral grip while handbraking
  grip: number;              // normal lateral grip
  steerMaxLow: number;
  steerMaxHigh: number;
  steerSpeedRef: number;
  yawResponse: number;
  drag: number;
  grassDrag: number;
  collisionRadius: number;
  collisionOffset: number;
  collisionRestitution: number;
  driftLatThreshold: number;
}

/** per-vehicle physics — the arcade model runs per type */
export const VEHICLE_PROFILES: Record<VehicleType, VehicleProfile> = {
  taxi:       { maxSpeed: 32, reverseSpeed: 10, grassMaxSpeed: 13, accel: 26, grassAccelMul: 0.45, brakeForce: 55, handbrakeGrip: 1.35, grip: 8.0, steerMaxLow: 0.62, steerMaxHigh: 0.24, steerSpeedRef: 22, yawResponse: 3.2, drag: 0.35, grassDrag: 1.9, collisionRadius: 1.5, collisionOffset: 1.5, collisionRestitution: 0.32, driftLatThreshold: 3.5 },
  sedan:      { maxSpeed: 34, reverseSpeed: 10, grassMaxSpeed: 13, accel: 26, grassAccelMul: 0.45, brakeForce: 55, handbrakeGrip: 1.35, grip: 8.0, steerMaxLow: 0.62, steerMaxHigh: 0.24, steerSpeedRef: 22, yawResponse: 3.2, drag: 0.35, grassDrag: 1.9, collisionRadius: 1.5, collisionOffset: 1.5, collisionRestitution: 0.32, driftLatThreshold: 3.5 },
  sports:     { maxSpeed: 42, reverseSpeed: 10, grassMaxSpeed: 15, accel: 33, grassAccelMul: 0.5, brakeForce: 60, handbrakeGrip: 1.25, grip: 8.8, steerMaxLow: 0.7, steerMaxHigh: 0.27, steerSpeedRef: 26, yawResponse: 3.7, drag: 0.3, grassDrag: 1.7, collisionRadius: 1.45, collisionOffset: 1.5, collisionRestitution: 0.3, driftLatThreshold: 3.8 },
  police:     { maxSpeed: 36, reverseSpeed: 10, grassMaxSpeed: 13, accel: 28, grassAccelMul: 0.45, brakeForce: 58, handbrakeGrip: 1.3, grip: 9.0, steerMaxLow: 0.62, steerMaxHigh: 0.25, steerSpeedRef: 24, yawResponse: 3.5, drag: 0.34, grassDrag: 1.85, collisionRadius: 1.5, collisionOffset: 1.5, collisionRestitution: 0.32, driftLatThreshold: 3.6 },
  bus:        { maxSpeed: 27, reverseSpeed: 8, grassMaxSpeed: 11, accel: 17, grassAccelMul: 0.4, brakeForce: 48, handbrakeGrip: 1.7, grip: 6.8, steerMaxLow: 0.5, steerMaxHigh: 0.2, steerSpeedRef: 18, yawResponse: 2.7, drag: 0.42, grassDrag: 2.2, collisionRadius: 2.05, collisionOffset: 1.75, collisionRestitution: 0.28, driftLatThreshold: 4.2 },
  van:        { maxSpeed: 30, reverseSpeed: 9, grassMaxSpeed: 12, accel: 22, grassAccelMul: 0.42, brakeForce: 52, handbrakeGrip: 1.45, grip: 7.4, steerMaxLow: 0.56, steerMaxHigh: 0.22, steerSpeedRef: 21, yawResponse: 2.9, drag: 0.4, grassDrag: 2.0, collisionRadius: 1.7, collisionOffset: 1.6, collisionRestitution: 0.3, driftLatThreshold: 3.9 },
  motorcycle: { maxSpeed: 42, reverseSpeed: 7, grassMaxSpeed: 17, accel: 31, grassAccelMul: 0.75, brakeForce: 70, handbrakeGrip: 0.9, grip: 4.6, steerMaxLow: 0.78, steerMaxHigh: 0.33, steerSpeedRef: 30, yawResponse: 4.3, drag: 0.3, grassDrag: 1.5, collisionRadius: 1.0, collisionOffset: 1.05, collisionRestitution: 0.34, driftLatThreshold: 2.7 },
};

export const CONFIG = {
  city: {
    blocks: 5,          // blocks per axis
    blockSize: 40,      // interior block size (sidewalk edge)
    roadWidth: 12,      // road strip total width
    sidewalkThickness: 0.55,
  },
  player: {
    radius: 0.85,
    speed: 9.5,
    sprintMultiplier: 1.45,
    accel: 60,
    interactDist: 2.9,  // interaction radius for vehicles
  },
  car: {
    maxSpeed: 34,          // forward units/s
    reverseSpeed: 10,
    grassMaxSpeed: 13,
    accel: 26,             // engine force
    grassAccelMul: 0.45,
    brakeForce: 55,
    handbrakeGrip: 1.35,   // lateral grip while handbraking
    grip: 8.0,             // normal lateral grip
    steerMaxLow: 0.62,
    steerMaxHigh: 0.24,
    steerSpeedRef: 22,
    yawResponse: 3.2,
    drag: 0.35,
    grassDrag: 1.9,
    wheelBase: 3.1,
    collisionRadius: 1.5,
    collisionOffset: 1.5,
    collisionRestitution: 0.32,
    impactShake: 0.4,
    driftLatThreshold: 3.5,
  },
  /** first/third-person shooter framing (on foot) */
  shooter: {
    lookSens: 0.0026,      // radians per pixel at mouseSensitivity 1.0
    maxPitch: 1.15,
    minPitch: -1.2,
    thirdDist: 6.3,
    thirdHeight: 2.35,
    thirdFov: 56,
    firstHeight: 1.62,
    firstFov: 74,
    sprintFovKick: 9,
    headBobAmp: 0.045,
    headBobAmpSprint: 0.075,
    fovDamp: 6,
  },
  camera: {
    fov: 33,
    baseHeight: 72,
    baseDepth: 36,
    zoomHeight: 42,
    zoomDepth: 26,
    maxLookAhead: 9,
    lookAheadFactor: 0.34,
    smoothing: 4.6,
    aimPeek: 3.2,
    impactShakeDecay: 6.5,
    shooterShakeMul: 0.5,
  },
  fx: {
    skidLifetime: 9.0,
    smokeLifetime: [0.8, 1.7] as [number, number],
    maxSkids: 260,
    maxSmoke: 130,
    skidMinDist: 2.4,
  },
  combat: {
    maxHp: 3,             // hearts
    fireRate: 3.1,        // shots per second
    magSize: 12,
    reserveStart: 36,
    reloadTime: 1.15,
    maxRange: 62,
    figureHitR: 1.15,
    carHitR: 2.0,
    policeBulletDamage: 11,
    ramDamage: 30,        // full heart on ram
    armorAbsorb: 0.85,    // armor reduces damage by this fraction
    armorPickup: 40,      // % armor per pickup
    healthPickup: 1,      // hearts per pickup
    invulnTime: 1.2,
  },
  wanted: {
    stars: 6,
    decayDelay: 10,       // seconds calm before a star fades
    decayEvery: 4.0,      // seconds between star fades
    pedHitCooldown: 1.8,  // min time between two pedestrian-hit crimes
  },
  police: {
    maxCars: 3,
    respawnDelay: 2.5,
    ramCooldown: 1.4,
    stuckRescueDelay: 3.2,
  },
  gangs: {
    names: ['Crimson', 'Jade', 'Azure'] as const,
    colors: [0xf0564a, 0x52c48c, 0x4aa8ff] as const,
    cssColors: ['#f0564a', '#52c48c', '#4aa8ff'] as const,
    membersPerGang: 5,
    hpPerMember: 2,
    respectStart: [58, 72, 46] as const,
    respectDrop: 10,      // victim gang loses this much respect
    respectGain: 5,       // each other gang gains this much
    cashReward: 500,
    corpseTime: 8,        // corpse stays visible this long
    respawnDelay: 18,     // time until the gang re-populates
    patrolRadius: 8,
  },
  cash: 24800,
} as const;

export const COLORS = {
  sky: 0xcfe3ec,
  fog: 0xd8e6df,
  hemiSky: 0xcfe6f7,
  hemiGround: 0xd9c9a8,
  sun: 0xfff1da,
  ground: 0x8fcf74,
  sidewalk: 0xe7e2d2,
  asphalt: 0x3b3f46,
  buildingPalette: [
    0xe8a0a0, 0xa4c4de, 0xf0d090, 0xb6d8a4,
    0xd2b0d8, 0xf2b98c, 0x9fd4c0, 0xf0e0a8,
  ],
  roof: 0x8a7f74,
};
