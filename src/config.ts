/** Tunable game parameters — Soft 3D GTA2 prototype */
export type VehicleType =
  | 'taxi'
  | 'sedan'
  | 'sports'
  | 'gtr'
  | 'lambo'
  | 'police'
  | 'carabinieri'
  | 'ambulance'
  | 'firetruck'
  | 'garbage'
  | 'bus'
  | 'van'
  | 'motorcycle'
  | 'scooter'
  | 'truck';

export interface VehicleProfile {
  mass: number;              // relative collision mass (1 = sedan, >3 = heavy truck/bus)
  maxHealth: number;         // vehicle structural durability (doubled+ baseline, heavy classes even tougher)
  fireThreshold: number;     // HP threshold below which engine catches fire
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

/** per-vehicle physics — arcade-fast calibration for 1:1 real-scale Catania avenues (minimal off-road speed loss) */
export const VEHICLE_PROFILES: Record<VehicleType, VehicleProfile> = {
  taxi:        { mass: 1.0,  maxHealth: 220, fireThreshold: 54, maxSpeed: 48, reverseSpeed: 13, grassMaxSpeed: 44, accel: 37, grassAccelMul: 0.92, brakeForce: 72, handbrakeGrip: 1.35, grip: 8.6, steerMaxLow: 0.62, steerMaxHigh: 0.22, steerSpeedRef: 34, yawResponse: 3.4, drag: 0.32, grassDrag: 0.42, collisionRadius: 1.28, collisionOffset: 1.32, collisionRestitution: 0.32, driftLatThreshold: 4.2 },
  sedan:       { mass: 1.0,  maxHealth: 220, fireThreshold: 54, maxSpeed: 50, reverseSpeed: 13, grassMaxSpeed: 46, accel: 38, grassAccelMul: 0.92, brakeForce: 74, handbrakeGrip: 1.35, grip: 8.6, steerMaxLow: 0.62, steerMaxHigh: 0.22, steerSpeedRef: 35, yawResponse: 3.4, drag: 0.32, grassDrag: 0.42, collisionRadius: 1.28, collisionOffset: 1.32, collisionRestitution: 0.32, driftLatThreshold: 4.2 },
  sports:      { mass: 0.95, maxHealth: 210, fireThreshold: 52, maxSpeed: 64, reverseSpeed: 14, grassMaxSpeed: 59, accel: 48, grassAccelMul: 0.92, brakeForce: 84, handbrakeGrip: 1.25, grip: 9.6, steerMaxLow: 0.7, steerMaxHigh: 0.25, steerSpeedRef: 42, yawResponse: 3.9, drag: 0.28, grassDrag: 0.38, collisionRadius: 1.25, collisionOffset: 1.32, collisionRestitution: 0.3, driftLatThreshold: 4.6 },
  gtr:         { mass: 1.05, maxHealth: 235, fireThreshold: 58, maxSpeed: 70, reverseSpeed: 15, grassMaxSpeed: 64, accel: 54, grassAccelMul: 0.93, brakeForce: 90, handbrakeGrip: 1.20, grip: 10.6, steerMaxLow: 0.72, steerMaxHigh: 0.26, steerSpeedRef: 45, yawResponse: 4.15, drag: 0.26, grassDrag: 0.36, collisionRadius: 1.26, collisionOffset: 1.36, collisionRestitution: 0.3, driftLatThreshold: 4.7 },
  lambo:       { mass: 1.02, maxHealth: 225, fireThreshold: 56, maxSpeed: 74, reverseSpeed: 16, grassMaxSpeed: 67, accel: 57, grassAccelMul: 0.92, brakeForce: 94, handbrakeGrip: 1.18, grip: 10.8, steerMaxLow: 0.74, steerMaxHigh: 0.27, steerSpeedRef: 47, yawResponse: 4.25, drag: 0.25, grassDrag: 0.35, collisionRadius: 1.28, collisionOffset: 1.40, collisionRestitution: 0.3, driftLatThreshold: 4.8 },
  police:      { mass: 1.15, maxHealth: 260, fireThreshold: 64, maxSpeed: 55, reverseSpeed: 14, grassMaxSpeed: 51, accel: 42, grassAccelMul: 0.93, brakeForce: 78, handbrakeGrip: 1.3, grip: 9.5, steerMaxLow: 0.62, steerMaxHigh: 0.23, steerSpeedRef: 38, yawResponse: 3.7, drag: 0.31, grassDrag: 0.40, collisionRadius: 1.28, collisionOffset: 1.32, collisionRestitution: 0.32, driftLatThreshold: 4.4 },
  carabinieri: { mass: 1.18, maxHealth: 280, fireThreshold: 68, maxSpeed: 58, reverseSpeed: 14, grassMaxSpeed: 53, accel: 44, grassAccelMul: 0.93, brakeForce: 80, handbrakeGrip: 1.28, grip: 9.8, steerMaxLow: 0.64, steerMaxHigh: 0.24, steerSpeedRef: 39, yawResponse: 3.85, drag: 0.30, grassDrag: 0.39, collisionRadius: 1.28, collisionOffset: 1.32, collisionRestitution: 0.32, driftLatThreshold: 4.5 },
  ambulance:   { mass: 1.85, maxHealth: 320, fireThreshold: 76, maxSpeed: 49, reverseSpeed: 12, grassMaxSpeed: 45, accel: 36, grassAccelMul: 0.92, brakeForce: 76, handbrakeGrip: 1.5, grip: 8.5, steerMaxLow: 0.58, steerMaxHigh: 0.21, steerSpeedRef: 34, yawResponse: 3.3, drag: 0.34, grassDrag: 0.44, collisionRadius: 1.55, collisionOffset: 1.55, collisionRestitution: 0.28, driftLatThreshold: 4.4 },
  firetruck:   { mass: 3.9,  maxHealth: 460, fireThreshold: 105, maxSpeed: 42, reverseSpeed: 10.5, grassMaxSpeed: 38, accel: 27, grassAccelMul: 0.91, brakeForce: 68, handbrakeGrip: 1.75, grip: 7.4, steerMaxLow: 0.50, steerMaxHigh: 0.19, steerSpeedRef: 28, yawResponse: 2.8, drag: 0.38, grassDrag: 0.49, collisionRadius: 1.85, collisionOffset: 1.85, collisionRestitution: 0.24, driftLatThreshold: 4.7 },
  garbage:     { mass: 3.7,  maxHealth: 420, fireThreshold: 98, maxSpeed: 34, reverseSpeed: 9.0, grassMaxSpeed: 31, accel: 20, grassAccelMul: 0.90, brakeForce: 58, handbrakeGrip: 1.8, grip: 6.9, steerMaxLow: 0.48, steerMaxHigh: 0.18, steerSpeedRef: 25, yawResponse: 2.6, drag: 0.42, grassDrag: 0.54, collisionRadius: 1.85, collisionOffset: 1.85, collisionRestitution: 0.24, driftLatThreshold: 4.7 },
  bus:         { mass: 3.2,  maxHealth: 380, fireThreshold: 90, maxSpeed: 38, reverseSpeed: 10, grassMaxSpeed: 35, accel: 24, grassAccelMul: 0.90, brakeForce: 62, handbrakeGrip: 1.7, grip: 7.2, steerMaxLow: 0.5, steerMaxHigh: 0.19, steerSpeedRef: 26, yawResponse: 2.8, drag: 0.39, grassDrag: 0.50, collisionRadius: 1.85, collisionOffset: 1.95, collisionRestitution: 0.26, driftLatThreshold: 4.6 },
  truck:       { mass: 3.6,  maxHealth: 400, fireThreshold: 95, maxSpeed: 36, reverseSpeed: 9.5, grassMaxSpeed: 33, accel: 21, grassAccelMul: 0.90, brakeForce: 58, handbrakeGrip: 1.8, grip: 6.8, steerMaxLow: 0.46, steerMaxHigh: 0.17, steerSpeedRef: 25, yawResponse: 2.5, drag: 0.42, grassDrag: 0.54, collisionRadius: 1.85, collisionOffset: 1.85, collisionRestitution: 0.24, driftLatThreshold: 4.7 },
  van:         { mass: 1.65, maxHealth: 270, fireThreshold: 65, maxSpeed: 44, reverseSpeed: 11.5, grassMaxSpeed: 40, accel: 32, grassAccelMul: 0.91, brakeForce: 68, handbrakeGrip: 1.45, grip: 7.9, steerMaxLow: 0.56, steerMaxHigh: 0.21, steerSpeedRef: 31, yawResponse: 3.1, drag: 0.37, grassDrag: 0.48, collisionRadius: 1.48, collisionOffset: 1.44, collisionRestitution: 0.3, driftLatThreshold: 4.3 },
  motorcycle:  { mass: 0.45, maxHealth: 165, fireThreshold: 40, maxSpeed: 62, reverseSpeed: 9, grassMaxSpeed: 58, accel: 46, grassAccelMul: 0.94, brakeForce: 88, handbrakeGrip: 0.9, grip: 5.2, steerMaxLow: 0.78, steerMaxHigh: 0.31, steerSpeedRef: 44, yawResponse: 4.4, drag: 0.28, grassDrag: 0.36, collisionRadius: 0.78, collisionOffset: 0.85, collisionRestitution: 0.34, driftLatThreshold: 3.2 },
  scooter:     { mass: 0.36, maxHealth: 155, fireThreshold: 38, maxSpeed: 42, reverseSpeed: 7, grassMaxSpeed: 39, accel: 33, grassAccelMul: 0.94, brakeForce: 74, handbrakeGrip: 1.0, grip: 5.6, steerMaxLow: 0.84, steerMaxHigh: 0.35, steerSpeedRef: 32, yawResponse: 4.8, drag: 0.32, grassDrag: 0.42, collisionRadius: 0.68, collisionOffset: 0.68, collisionRestitution: 0.32, driftLatThreshold: 3.2 },
};

export const CONFIG = {
  city: {
    blocks: 5,          // blocks per axis
    blockSize: 40,      // interior block size (sidewalk edge)
    roadWidth: 12,      // road strip total width
    sidewalkThickness: 0.55,
  },
  player: {
    radius: 0.5,
    speed: 8.8,
    sprintMultiplier: 1.5,
    accel: 60,
    interactDist: 3.4,  // interaction radius for vehicles
  },
  car: {
    maxSpeed: 50,          // forward m/s (arcade-fast 1:1 traversal)
    reverseSpeed: 13,
    grassMaxSpeed: 46,
    accel: 38,             // engine force
    grassAccelMul: 0.92,
    brakeForce: 74,
    handbrakeGrip: 1.35,   // lateral grip while handbraking
    grip: 8.6,             // normal lateral grip
    steerMaxLow: 0.62,
    steerMaxHigh: 0.22,
    steerSpeedRef: 35,
    yawResponse: 3.4,
    drag: 0.32,
    grassDrag: 0.42,
    wheelBase: 2.7,
    collisionRadius: 1.28,
    collisionOffset: 1.32,
    collisionRestitution: 0.32,
    impactShake: 0.4,
    driftLatThreshold: 4.2,
  },
  /** first/third-person shooter framing (on foot) */
  shooter: {
    lookSens: 0.0024,      // radians per pixel at mouseSensitivity 1.0
    adsSensMul: 0.68,      // mouse sensitivity multiplier while ADS
    maxPitch: 0.95,
    minPitch: -0.95,
    thirdDist: 4.45,
    thirdAdsDist: 2.95,
    thirdHeight: 1.52,
    shoulderOffset: 0.62,
    adsShoulderOffset: 0.52,
    thirdFov: 58,
    thirdAdsFov: 44,
    firstHeight: 1.54,
    firstFov: 74,
    firstAdsFov: 56,
    sprintFovKick: 8,
    headBobAmp: 0.036,
    headBobAmpSprint: 0.062,
    fovDamp: 8,
  },
  /** third-person chase & first-person cockpit framing inside vehicles */
  vehicleCam: {
    thirdFov: 60,
    thirdSpeedFovKick: 14,
    firstFov: 74,
    firstSpeedFovKick: 9,
    autoCenterDelay: 0.9,
    autoCenterRate: 3.2,
    firstYawLimit: 1.85,
    firstMinPitch: -0.45,
    firstMaxPitch: 0.55,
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
    shooterShakeMul: 0.45,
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
    maxRange: 72,
    figureHitR: 0.85,
    carHitR: 2.15,
    policeBulletDamage: 12,
    civilianCarBulletDamage: 15,
    carFireThreshold: 28,
    carBurnDuration: 5.4,
    blastRadius: 11.5,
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
    maxCars: 4,
    maxOfficers: 8,
    respawnDelay: 2.5,
    ramCooldown: 1.4,
    stuckRescueDelay: 3.2,
    dismountDist: 23,
    reboardDist: 42,
    officerRange: 30,
    officerFireCd: 1.15,
    officerDamage: 18,
  },
  emergency: {
    maxAmbulances: 2,
    paramedicsPerAmbulance: 2,
    treatDuration: 3.6,
    arriveDist: 6.8,
  },
  fireDept: {
    maxTrucks: 2,
    firefightersPerTruck: 2,
    extinguishDuration: 5.4,
    arriveDist: 10.5,
  },
  gangs: {
    names: ['Rossi', 'Giada', 'Azzurri'] as const,
    colors: [0xf0564a, 0x52c48c, 0x4aa8ff] as const,
    cssColors: ['#f0564a', '#52c48c', '#4aa8ff'] as const,
    membersPerGang: 5,
    maxActiveGroups: 7,
    membersPerGroup: 3,
    hpPerMember: 2,
    respectStart: [58, 72, 46] as const,
    respectDrop: 10,      // victim gang loses this much respect
    respectGain: 5,       // each other gang gains this much
    cashReward: 500,
    corpseTime: 8,        // kept for compatibility (bodies now stay permanently)
    respawnDelay: 18,     // interval to spawn fresh roaming encounters elsewhere
    patrolRadius: 8,
    aggroRange: 21,
    fireRange: 26,
    fireCd: 1.55,
    bulletDamage: 16,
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
