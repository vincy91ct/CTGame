import * as THREE from 'three';
import { CONFIG, COLORS } from '../config';
import { clamp } from '../utils';
import { AtmosphereManager, type TimeOfDayPreset } from '../graphics/AtmosphereManager';
import { CataniaNightLighting } from '../graphics/CataniaNightLighting';
import { ShadowCSMManager, type GraphicsQualityPreset } from '../graphics/ShadowCSMManager';
import { PostFXPipeline } from '../graphics/PostFXPipeline';
import { setFoliageWindEnabled } from '../graphics/FoliageWind';
import { AdaptiveQualityController } from '../graphics/AdaptiveQualityController';
import { isSoftwareRendererName, runPreBootHardwareProbe, type HardwareProfile } from '../graphics/HardwareProbe';
import { buildCity, clearActiveOsmStreamer, type City } from '../world/City';
import {
  CATANIA_Z,
  PIAZZA_UNIVERSITA,
  etneaLocalToWorld,
} from '../world/duomoEtneaLayout';
import { STESICORO_LANDMARKS, STESICORO_Z, stesicoroLocalToWorld } from '../world/stesicoroLayout';
import { SANGIULIANO_Z } from '../world/sangiulianoSlope';
import { villaLocalToWorld } from '../world/sectors/villaBelliniLayout';
import {
  GIARDINO_PACINI_PEDESTRIAN_LOOPS,
  paciniLocalToWorld,
} from '../world/sectors/giardinoPaciniLayout';
import { isPointInSea, signedCoastDistance } from '../world/cataniaCoastline';
import { CORSO_PLAZAS, corsoPoint } from '../world/corsoItaliaLayout';
import { CIBALI_PEDESTRIAN_LOOPS } from '../world/cibali/cibaliLayout';
import { LANDMARK_BY_ID } from '../world/cataniaMasks';
import { STRUCTURE_BY_ID, specLocalToWorld, worldToSpecLocal } from '../world/cataniaRegistry';
import {
  rayIntersectColliderXZ,
  resolveCircleAgainstCollider,
  type OrientedAABB,
} from '../world/orientedFrame';
import { getCircleGrid, getColliderGrid } from '../world/colliderGrid';
import {
  buildFallbackCataniaWeather,
  fetchCataniaLiveWeather,
  resolveEffectiveEnvironment,
  type CataniaLiveWeather,
  type EffectiveCataniaEnvironment,
} from '../world/CataniaEnvironmentData';
import { CataniaAtmosphere } from '../world/CataniaAtmosphere';
import { IonianSea } from '../world/IonianSea';
import { ArcadeCar } from '../vehicles/ArcadeCar';
import { getGlbTaillightMaterial, preloadVehicleGlbs, setVehicleGlbMaterialHook } from '../world/vehicleGlbLoader';
import { setNatureGlbAnisotropy, setNatureGlbMaterialHook } from '../world/natureGlbLoader';
import { setAerialMaterialHook } from '../world/aerialAndAirport';
import { setTexturesDefaultAnisotropy } from '../world/Textures';
import { setWeaponViewmodelMaterialHook } from '../fps/WeaponViewmodel';
import { publishDrivingHudSnapshot, resetDrivingHudSnapshot } from '../vehicles/drivingHudStore';
import { STADIO_PITCH_TELEPORT_POS } from '../world/stadio/stadioLayout';
import { OPPONENT_TEAMS, pickRandomOpponent } from '../football/footballTeams';
import {
  PITCH_HALF_X,
  PITCH_HALF_Z,
  PITCH_WORLD_Y,
  createFootballMatch,
  damageAmbientFootballPlayer,
  getMatchDisplayMinute,
  isPointInsideMassiminoStadium,
  reviveAmbientFootballPlayer,
  stepFootballMatch,
  stepSuspendedFootballMatch,
  type FootballInput,
  type FootballMatchState,
  type FootballPlayer,
} from '../football/footballEngine';
import { FootballMatchScene } from '../football/FootballMatchScene';
import {
  footballHudActions,
  publishFootballHudSnapshot,
  resetFootballHudSnapshot,
} from '../football/footballHudStore';
import { getSharedRiderMaterials, getTaillightMaterial } from '../world/CarFactory';
import { Player } from '../player/Player';
import { CameraRig } from '../player/CameraRig';
import { SkidMarks } from '../fx/SkidMarks';
import { Smoke } from '../fx/Smoke';
import { Input } from './Input';
import { HUD, type MinimapCityData } from '../ui/HUD';
import { Sfx } from './Audio';
import { Fire } from '../fx/Fire';
import { Scorch } from '../fx/Scorch';
import { evaluateCitySchedule } from '../world/citySchedule';
import {
  TrafficDirector,
  isPedestrianOnlyPoint,
  type TrafficPedestrianLike,
} from '../traffic/TrafficDirector';
import {
  Pedestrian,
  type PedestrianCorpseRef,
  type PedestrianEmsRef,
  type PedestrianStepContext,
  type PedestrianVehicleThreat,
} from '../people/Pedestrian';
import { Animal, type AnimalSpecies } from '../people/Animal';
import { BirdFlock } from '../people/Birds';
import {
  disposeProceduralAnimalPool,
  setFaunaBuildFocus,
} from '../people/proceduralAnimalPool';
import { GangMember, type GangCombatContext, type GangId, type NpcShotEvent } from '../people/GangMember';
import { Combat } from './Combat';
import { WantedSystem } from './WantedSystem';
import { PoliceAI, type PoliceCombatHooks, type PoliceOfficer, type PoliceTarget } from './PoliceAI';
import { Emergency118, type EmergencyCasualty } from './Emergency118';
import { Emergency115 } from './Emergency115';
import type { ObstacleVehicleLike } from './emergencyRouting';
import { Pickups } from './Pickups';
import { Sparks } from '../fx/Sparks';
import { ObjectiveArrow } from '../fx/ObjectiveArrow';
import { mulberry32 } from '../utils';
import {
  applyGraphicsPresetDefaults,
  applyHardwareProfileToSettings,
  computeEffectivePixelRatio,
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  syncLegacyGraphicsFlags,
  type GameSettings,
} from './Settings';
import { PauseMenu } from '../ui/PauseMenu';
import { GamepadManager, createEmptyGamepadFrame, type GamepadFrame } from './GamepadManager';
import { TouchControls, type TouchFrame } from '../ui/TouchControls';
import {
  buildCataniaPlaceCatalog,
  cataniaMapGamepadBridge,
  updateCataniaMapSnapshot,
} from '../fps/cataniaMapStore';
import type { MapPlace } from '../fps/cataniaMapLogic';
import {
  createFpsMovementState,
  getFirstPersonEyeOffset,
  getMovementSpeedMultiplier,
  getPlayerHitboxHeight,
  getThirdPersonPivotOffset,
  stepFpsMovement,
  type FpsMovementState,
} from '../fps/fpsMovement';
import {
  computeWeaponSpreadRad,
  createWeaponLoadout,
  getActiveSlot,
  getActiveSpec,
  getReloadProgress,
  getSwapProgress,
  selectWeaponSlot,
  startWeaponReload,
  stepWeaponLoadout,
  toggleWeaponSlot,
  tryFireActiveWeapon,
  type WeaponLoadoutState,
} from '../fps/fpsWeapons';
import {
  applyHealthDamage,
  createHealthRegenState,
  getRegenCountdownSec,
  healHealth,
  stepHealthRegen,
  type HealthRegenState,
} from '../fps/fpsHealthRegen';
import {
  createDamageIndicatorState,
  pushDirectionalHit,
  stepDamageIndicators,
  type DamageIndicatorState,
} from '../fps/fpsDamageIndicator';
import {
  fpsWeaponViewState,
  publishFpsHudSnapshot,
  type FpsStance,
} from '../fps/fpsHudStore';

export interface GameExternalContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  externalLoop?: boolean;
  hardwareProfile?: HardwareProfile;
  onPixelRatioChange?: (pr: number) => void;
}

const VEHICLE_HUD_LABELS: Readonly<Record<string, string>> = {
  taxi: 'TAXI CATANIA',
  sedan: 'BERLINA GT',
  sports: 'SPORTIVA V8',
  gtr: 'NISSAN GT-R R35',
  lambo: 'LAMBORGHINI AVENTADOR',
  police: 'VOLANTE POLIZIA',
  carabinieri: 'GAZZELLA CARABINIERI 112',
  ambulance: 'AMBULANZA 118',
  firetruck: 'AUTOPOMPA VIGILI DEL FUOCO 115',
  garbage: 'COMPATTATORE RIFIUTI',
  bus: 'AMTS BUS',
  truck: 'CAMION TIR',
  van: 'FURGONE',
  motorcycle: 'SUPERBIKE',
  scooter: 'VESPA 150',
};

export class Game {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private externalLoop = false;
  private onPixelRatioChange?: (pr: number) => void;
  private disposed = false;
  private lastExternalFrameAt = performance.now();
  private adaptiveWarmupFrames = 12;
  private dirtyPausedFrame = true;
  private mapDistrictsMerged = false;
  private lastGraphicsKey = '';
  private wrecks: ArcadeCar[] = [];
  private readonly _carHitRes = { hit: false, nx: 0, nz: 0 };
  private hardwareProfile: HardwareProfile;
  private adaptiveQuality = new AdaptiveQualityController();
  private atmosphereManager!: AtmosphereManager;
  private csmManager!: ShadowCSMManager;
  private postFX!: PostFXPipeline;
  private input = new Input();
  private city: City;
  private cars: ArcadeCar[] = [];
  private player = new Player();
  private rig: CameraRig;
  private skids = new SkidMarks();
  private smoke = new Smoke();
  private hud: HUD;
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private atmosphere: CataniaAtmosphere;
  private ionianSea: IonianSea;
  private liveWeather: CataniaLiveWeather = buildFallbackCataniaWeather();
  private currentEnv: EffectiveCataniaEnvironment;
  private lastEnvRefreshAt = 0;
  private lastAstroSyncAt = 0;
  private envRefreshInFlight = false;
  private clock = { last: performance.now() };
  private held: ArcadeCar | null = null;
  private gunOnCamera = false;
  private expectLockRelease = false;
  private wasPointerLocked = false;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private aimPoint = new THREE.Vector3(0, 0, 10);
  private aimHasTarget = false;
  private lastSkidX = 0;
  private lastSkidZ = 0;
  private lastSmokeT = 0;
  private frameCount = 0;

  private sfx = new Sfx();
  private fire = new Fire();
  private scorch = new Scorch(16);
  private fireLight = new THREE.PointLight(0xffc070, 0, 16, 2);
  private cityNightGlow = new THREE.PointLight(0xffc476, 0, 98, 1.25);
  private headlightSpot = new THREE.SpotLight(0xfff2d6, 0, 98, 0.58, 0.62, 1.22);
  private headlightTarget = new THREE.Object3D();
  private nightLighting!: CataniaNightLighting;
  private readonly _urbanHemiSky = new THREE.Color(0x324a74);
  private readonly _urbanHemiGround = new THREE.Color(0x56412b);
  private traffic!: TrafficDirector;
  private pedestrians: Pedestrian[] = [];
  private animals: Animal[] = [];
  private birds: BirdFlock[] = [];
  private engineSmokeT = 0;
  private fireT = 0;

  // ——— Step 4: combat, wanted, police & 118 emergency ———
  private combat!: Combat;
  private wanted = new WantedSystem();
  private police!: PoliceAI;
  private emergency!: Emergency118;
  private fireDept!: Emergency115;
  private _fireScanBuf: ArcadeCar[] = [];
  private _lastWasteActive = false;
  private _wasteShiftInit = false;
  private emsSirenOn = false;
  private sparks = new Sparks();
  private arrow = new ObjectiveArrow();
  private pickups = new Pickups();
  private gangs: GangMember[] = [];
  private gangRng = mulberry32((Date.now() & 0xfffffff) ^ 0x51a7c3);
  private nextGangGroupId = 1;
  private gangRespawnT = 8;
  private armor: number = 0; // 0..100
  private playerInvuln = 0;
  private gameOver = false;
  private comboMult = 1;
  private comboT = 0;
  private killStreak = 0;
  private gangPct: number[] = [...CONFIG.gangs.respectStart];
  private cash = CONFIG.cash;
  private aimPrev = new THREE.Vector3();
  private sirenLevel = 0;

  // ————— Halo Classic FPS Gameplay State —————
  private fpsMovement: FpsMovementState = createFpsMovementState();
  private fpsWeapons: WeaponLoadoutState = createWeaponLoadout();
  private fpsHealth: HealthRegenState = createHealthRegenState(100);
  private fpsDamage: DamageIndicatorState = createDamageIndicatorState();
  private hitmarkerAlpha = 0;
  private hitmarkerKill = false;
  private muzzleFlashT = 0;
  private lastHudPushAt = 0;
  private hudDirty = true;
  private lastPublishedAiming = false;
  private fpsSpreadVec = new THREE.Vector3();
  private fpsRightVec = new THREE.Vector3();
  private fpsUpVec = new THREE.Vector3();
  private fpsRayOrigin = new THREE.Vector3();

  // ————— settings, pause & full-screen map —————
  private settings: GameSettings = loadSettings();
  private paused = false;
  private fullMapOpen = false;
  private waitingForStart = false;
  private startBackdropRendered = false;
  private pauseMenu!: PauseMenu;
  private minimapCityData: MinimapCityData | null = null;
  private mapPlaces: MapPlace[] = [];
  private isSoftwareGl = false;
  private knownSceneCars = new WeakSet<object>();
  private lastKnownCarTotal = -1;
  private cachedLocationName = 'Piazza del Duomo';
  private lastLocX = Number.NaN;
  private lastLocZ = Number.NaN;
  private lastLocAt = 0;
  private lastCsmFov: number = CONFIG.camera.fov;
  private qaCameraHold: { pos: [number, number, number]; target: [number, number, number] } | null = null;
  private readonly _legacyAtmosScene = new THREE.Scene();
  private readonly _legacyAtmosSun = new THREE.DirectionalLight();
  private readonly _legacyAtmosHemi = new THREE.HemisphereLight();
  private readonly _legacyAtmosRenderer = { toneMappingExposure: 1 } as THREE.WebGLRenderer;
  private hitStopRemaining = 0;
  private hitStopScale = 1;

  // ————— reusable per-frame scratch (zero GC) —————
  private _aimNdc = new THREE.Vector2();
  private _aimHit = new THREE.Vector3();
  private _aimSky = new THREE.Vector3();
  private _bulletDir = new THREE.Vector3();
  private _bulletEnd = new THREE.Vector3();
  private _npcFrom = new THREE.Vector3();
  private _npcEnd = new THREE.Vector3();
  private _blockingCircles: Array<{ x: number; z: number; r: number }> = [];
  private _objTarget = { x: 0, z: 0 };
  private _policeTarget: PoliceTarget = { x: 0, z: 0, y: 0, onFoot: true, speed: 0, alive: true };
  private _carInput = { throttle: 0, steer: 0, handbrake: false, boost: false };
  private lastDrivingHudPushAt = 0;
  private driftBankFlash = 0;
  private lastDriftBankValue = 0;
  private nearMissCooldown = 0;
  private lastScheduleTrafficScale = -1;
  private lastSchedulePedScale = 1.0;
  private _pedThreatBuf: PedestrianVehicleThreat[] = [];
  private _pedCorpsesBuf: PedestrianCorpseRef[] = [];
  private _pedEmsBuf: PedestrianEmsRef[] = [];
  private _obstacleVehBuf: ObstacleVehicleLike[] = [];
  private _trafficPedsBuf: TrafficPedestrianLike[] = [];
  private _pedStepCtx: PedestrianStepContext = {
    colliders: [],
    vehicles: this._pedThreatBuf,
    corpses: this._pedCorpsesBuf,
    emsResponders: this._pedEmsBuf,
  };
  private _footballCasualties = new Map<number, EmergencyCasualty>();
  // ————— Isolated FIFA '98 Stadio Angelo Massimino match state —————
  private footballMatch: FootballMatchState | null = null;
  private footballScene: FootballMatchScene | null = null;
  private ambientFootballMatch: FootballMatchState | null = null;
  private ambientFootballScene: FootballMatchScene | null = null;
  private readonly _idleFootballInput: FootballInput = {
    moveX: 0,
    moveZ: 0,
    sprint: false,
    passPressed: false,
    shootHeld: false,
    shootPressed: false,
    shootReleased: false,
    lobPressed: false,
  };
  private footballShootPrev = false;
  private footballPassPrev = false;
  private footballRewardPaid = false;
  private lastFootballHudPushAt = 0;
  private lastOpponentId: string | undefined = undefined;
  private _footballPitchInput = { moveX: 0, moveZ: 0 };
  private _footballInput: FootballInput = {
    moveX: 0,
    moveZ: 0,
    sprint: false,
    passPressed: false,
    shootHeld: false,
    shootPressed: false,
    shootReleased: false,
    lobPressed: false,
  };
  private _playerInput = {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    axisX: 0,
    axisY: 0,
    speedMultiplier: 1,
    airborne: false,
    jumpY: 0,
    crouchAlpha: 0,
  };
  private _worldInfo!: { onRoad: (x: number, z: number) => boolean; circles: any[]; colliders: any[]; bounds: any };
  private _colOut = { x: 0, z: 0, hit: false };
  private _pedActive: Pedestrian[] = [];
  private _aniActive: Animal[] = [];
  private _nearbyColCars: ArcadeCar[] = [];
  private _emergCarsBuf: ArcadeCar[] = [];
  private _casualtiesBuf: EmergencyCasualty[] = [];
  private _minimapEnemiesBuf: { x: number; z: number; combat: boolean }[] = [];
  private _gangCtx!: GangCombatContext;
  private _policeHooks!: PoliceCombatHooks;

  // ————— gamepad & touch controls —————
  private gamepad!: GamepadManager;
  private touch!: TouchControls;
  private gpFrame: GamepadFrame = createEmptyGamepadFrame();
  private touchFrame!: TouchFrame;
  private activeInput: 'keyboard' | 'gamepad' | 'touch' = 'keyboard';
  private canBoardVehicle = false;
  private pointerLockBlocked = false;
  private lastPointerLockReqAt = 0;

  constructor(container: HTMLElement, external?: GameExternalContext) {
    this.container = container;
    this.scene = external?.scene ?? new THREE.Scene();
    this.externalLoop = !!external?.externalLoop;
    this.onPixelRatioChange = external?.onPixelRatioChange;

    this.hardwareProfile = external?.hardwareProfile ?? runPreBootHardwareProbe(false);
    // Auto-calibrate graphics on first run or while graphicsProfile === 'auto'
    if (applyHardwareProfileToSettings(this.settings, this.hardwareProfile, false)) {
      saveSettings(this.settings);
    }

    // renderer (reuse React Three Fiber WebGLRenderer when mounted inside <Canvas>)
    this.renderer = external?.renderer ?? new THREE.WebGLRenderer({ antialias: !this.hardwareProfile.isSoftwareRenderer && this.settings.aaMode !== 'off', powerPreference: 'high-performance' });
    const gl = this.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const glRenderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '') : '';
    this.isSoftwareGl =
      this.hardwareProfile.isSoftwareRenderer ||
      isSoftwareRendererName(glRenderer);

    // Calibrate procedural & GLB texture anisotropy to GPU capabilities (up to 8x for crisp grazing roads/foliage)
    const maxAniso = this.isSoftwareGl
      ? 1
      : Math.min(8, Math.max(2, this.renderer.capabilities.getMaxAnisotropy()));
    setTexturesDefaultAnisotropy(maxAniso);
    setNatureGlbAnisotropy(this.isSoftwareGl ? 1 : Math.min(4, maxAniso));

    if (!external) {
      this.renderer.setPixelRatio(computeEffectivePixelRatio(this.settings, this.isSoftwareGl, 1));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    this.atmosphereManager = new AtmosphereManager(this.isSoftwareGl);
    this.atmosphereManager.configureRenderer(this.renderer);
    this.renderer.toneMappingExposure = 1.05;
    if (!external) {
      container.appendChild(this.renderer.domElement);
    }

    // Unifica il target di Pointer Lock tra Input e Game (evita lock spuri su documentElement)
    this.input.attach(this.renderer.domElement);
    this.input.autoLock = false;
    this.input.allowUnlockedLook = true;

    // scene & physically based Catania atmosphere (Preetham Sky + single PMREM IBL + FogExp2)
    this.scene.background = new THREE.Color(0xcbe2f5);
    this.scene.fog = new THREE.FogExp2(0xcbe2f5, 0.00018);
    this.currentEnv = this.computeEffectiveEnvironment();
    const initialTod = this.resolveAtmospherePreset(this.currentEnv);
    this.settings.timeOfDay = initialTod;
    this.atmosphereManager.setPreset(initialTod, true);
    this.atmosphereManager.setIblEnabled(!this.isSoftwareGl && this.settings.reflectionsQuality !== 'off', this.scene);
    const skyMesh = this.atmosphereManager.getSkyMesh();
    skyMesh.renderOrder = -10;
    this.scene.add(skyMesh);

    // lights (sun serves as fallback directional light when CSM is off)
    this.hemi = new THREE.HemisphereLight(COLORS.hemiSky, COLORS.hemiGround, 0.95);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(COLORS.sun, 2.5);
    this.sun.castShadow = !this.isSoftwareGl && this.settings.shadowQuality !== 'off';

    // Lightweight celestial & weather rig (stars, lunar disc, 3D rain, thunder only — zero duplicate Sky/PMREM!)
    this.atmosphere = new CataniaAtmosphere(this.isSoftwareGl, {
      onThunder: (strength) => this.sfx.thunder(strength),
      skipSkyAndIbl: true,
    });
    this.atmosphere.skyGroup.userData.excludeFromGtao = true;
    this.atmosphere.rainGroup.userData.excludeFromGtao = true;
    this.scene.add(this.atmosphere.skyGroup);
    this.scene.add(this.atmosphere.rainGroup);
    this.ionianSea = new IonianSea(this.isSoftwareGl);
    this.scene.add(this.ionianSea.group);

    // world
    this.city = buildCity(this.isSoftwareGl);
    this.scene.add(this.city.group);
    this.nightLighting = new CataniaNightLighting(this.city.streetlampPositions);
    this.scene.add(this.nightLighting.group);
    this._worldInfo = {
      onRoad: this.city.onRoad,
      circles: this.city.circles,
      colliders: this.city.colliders,
      bounds: this.city.bounds,
    };

    // cars
    for (const spawn of this.city.parkedCars) {
      const car = new ArcadeCar(spawn.type, spawn.x, spawn.z, spawn.heading);
      car.setGroundY(this.city.getGroundHeight(spawn.x, spawn.z));
      this.scene.add(car.group);
      this.cars.push(car);
    }

    // player — inside real-aligned Piazza del Duomo facing Fontana dell'Elefante & Cattedrale di Sant'Agata
    const spawnW = specLocalToWorld(-12, 10, STRUCTURE_BY_ID.piazza_duomo_plaza);
    const spawnX = spawnW.x;
    const spawnZ = spawnW.z;
    const spawnY = this.city.getGroundHeight(spawnX, spawnZ);
    const fountain = STRUCTURE_BY_ID.fontana_elefante;
    const lookDx = fountain.x - spawnX;
    const lookDz = fountain.z - spawnZ;
    const duomoLookYaw = Math.atan2(-lookDx, -lookDz);
    this.player.place(spawnX, spawnZ, duomoLookYaw + Math.PI, spawnY);
    this.scene.add(this.player.group);

    // fx
    this.scene.add(this.skids.group);
    this.scene.add(this.smoke.group);

    // camera rig (shares React Three Fiber PerspectiveCamera when mounted inside <Canvas>)
    this.rig = new CameraRig(CONFIG.camera.fov, window.innerWidth / window.innerHeight, external?.camera);
    if (this.isSoftwareGl) {
      this.rig.camera.far = 420;
      this.rig.camera.updateProjectionMatrix();
      const swSky = this.atmosphereManager.getSkyMesh();
      swSky.scale.setScalar(320);
      const u = (swSky.material as THREE.ShaderMaterial).uniforms;
      if (u?.cloudCoverage) u.cloudCoverage.value = 0;
      if (u?.cloudDensity) u.cloudDensity.value = 0;
    }
    this.rig.snapTo(spawnX, spawnZ, spawnY);
    this.rig.setColliders(this.city.colliders);
    this.rig.yaw = duomoLookYaw; this.rig.pitch = -0.02;
    if (!this.rig.camera.parent) {
      this.scene.add(this.rig.camera);
    }
    this.player.useExternalFpViewmodel = !!external;
    this.player.setActiveWeapon(getActiveSlot(this.fpsWeapons).id);

    // HUD (fullscreen control is integrated exclusively inside PauseMenu)
    this.hud = new HUD(container);
    this.hud.setGameOverRestartHandler(() => this.locationRestart());
    this.hud.setMinimapClickHandler(() => {
      if (!this.gameOver && !this.footballMatch) this.setFullMapOpen(true, false);
    });
    this.hud.setCash(CONFIG.cash);
    this.hud.setWanted(0);
    this.hud.setAmmo(12);
    this.hud.setArmor(0);

    // Expose read/camera/map inspection handle for automated QA verification
    (window as unknown as Record<string, unknown>).__CATANIA_APP__ = {
      openFullMap: (open = true) => this.setFullMapOpen(open, false),
      isFullMapOpen: () => this.fullMapOpen,
      teleportTo: (x: number, z: number, label?: string) => this.teleportPlayerTo(x, z, label),
      setPaused: (v: boolean) => this.setPaused(v, false),
      setWantedLevel: (level: number) => {
        this.wanted.reset();
        if (level > 0) this.wanted.crime(level);
        this.hud.setWanted(this.wanted.level);
        this.publishFpsHud(true);
      },
      getTelemetry: () => {
        const postFX = this.postFX.getStatus();
        return {
          streamer: this.city.streamer?.getTelemetry() ?? null,
          drawCalls: this.renderer.info.render.calls,
          triangles: this.renderer.info.render.triangles,
          cameraPos: this.rig.camera.position.toArray(),
          location: this.city.getLocationName(this.rig.camera.position.x, this.rig.camera.position.z),
          timeOfDay: this.settings.timeOfDay,
          graphicsPreset: this.settings.graphicsPreset,
          csmActive: this.csmManager.isCsmActive(),
          csmCascades: this.csmManager.getCascadeCount(),
          postFX,
          bloom: postFX.bloomEnabled,
          smaa: postFX.smaaEnabled,
          ibl: !this.isSoftwareGl && this.settings.reflections,
          toneMapping: this.renderer.toneMapping,
          outputColorSpace: this.renderer.outputColorSpace,
          hasEnvironment: !!this.scene.environment,
          shadowMap: this.renderer.shadowMap.enabled,
          memory: {
            geometries: this.renderer.info.memory.geometries,
            textures: this.renderer.info.memory.textures,
          },
        };
      },
      setWeatherPreset: (timePreset: 'day' | 'sunset' | 'night', weatherPreset: 'clear' | 'rain' = 'clear') => {
        this.settings.envWeatherPreset = weatherPreset;
        const todMap: Record<'day' | 'sunset' | 'night', TimeOfDayPreset> = {
          day: 'mattina',
          sunset: 'tramonto',
          night: 'notte',
        };
        this.setTimeOfDayPreset(todMap[timePreset], true);
      },
      setTimeOfDayPreset: (preset: TimeOfDayPreset) => this.setTimeOfDayPreset(preset, true),
      setGraphicsPreset: (preset: GraphicsQualityPreset) => this.setGraphicsPreset(preset),
      setCameraView: (pos: [number, number, number], target: [number, number, number]) => {
        this.qaCameraHold = { pos: [...pos], target: [...target] };
        this.rig.camera.position.set(pos[0], pos[1], pos[2]);
        this.rig.camera.lookAt(target[0], target[1], target[2]);
        this.rig.camera.updateMatrixWorld();
        const st = this.atmosphereManager.currentState;
        this.csmManager.update(st.sunDir, this.atmosphereManager.effectiveSunColor, this.atmosphereManager.effectiveSunIntensity, target[0], target[1], target[2]);
        this.renderFrame();
      },
      clearCameraView: () => {
        this.qaCameraHold = null;
      },
      getFpsState: () => {
        const active = getActiveSlot(this.fpsWeapons);
        return {
          hp: Math.round(this.fpsHealth.hp * 10) / 10,
          maxHp: this.fpsHealth.maxHp,
          ghostHp: Math.round(this.fpsHealth.ghostHp * 10) / 10,
          isRegenerating: this.fpsHealth.isRegenerating,
          critical: this.fpsHealth.critical,
          cameraMode: this.settings.cameraMode,
          activeSlot: this.fpsWeapons.activeIndex,
          activeWeaponId: active.id,
          mag: active.mag,
          reserve: active.reserve,
          crouching: this.fpsMovement.crouching,
          grounded: this.fpsMovement.grounded,
          jumpY: Math.round(this.fpsMovement.y * 100) / 100,
          damageArcCount: this.fpsDamage.arcs.length,
          damageEdges: { ...this.fpsDamage.edges },
          policeOfficers: this.police.officers.length,
          onFoot: !this.held && !this.gameOver,
          playerPos: [this.player.x, this.player.groundY + this.fpsMovement.y, this.player.z],
          camYaw: this.rig.yaw,
        };
      },
      triggerTestHit: (fromX: number, fromZ: number, damage = 24) => {
        this.playerInvuln = 0;
        const px = this.held ? this.held.x : this.player.x;
        const pz = this.held ? this.held.z : this.player.z;
        const dx = px - fromX;
        const dz = pz - fromZ;
        const len = Math.hypot(dx, dz) || 1;
        this.applyPlayerHit(damage, dx / len, dz / len, fromX, fromZ);
        this.publishFpsHud(true);
      },
      setCameraMode: (mode: 'first' | 'third' | 'top') => {
        this.settings.cameraMode = mode;
        this.applySettings();
        this.publishFpsHud(true);
      },
      swapWeapon: () => {
        if (toggleWeaponSlot(this.fpsWeapons)) {
          const active = getActiveSlot(this.fpsWeapons);
          this.player.setActiveWeapon(active.id);
          this.publishFpsHud(true);
        }
      },
      setCrouch: (crouch: boolean) => {
        this.fpsMovement.crouchToggled = crouch;
        this.fpsMovement.crouching = crouch;
        this.fpsMovement.crouchAlpha = crouch ? 1 : 0;
        this.publishFpsHud(true);
      },
      triggerJump: () => {
        stepFpsMovement(this.fpsMovement, 0.016, {
          jumpPressed: true,
          jumpHeld: true,
          crouchHold: false,
          crouchTogglePressed: false,
        });
        this.publishFpsHud(true);
      },
      spawnPoliceSquad: () => {
        this.wanted.crime(2);
        this.hud.setWanted(this.wanted.level);
        this.police.setActiveCount(this.wanted.targetPoliceCount, this.wanted.level);
        const count = this.police.spawnTacticalSquadNear(
          this.player.x,
          this.player.z,
          this.city.colliders,
          this.city.getGroundHeight,
          17,
        );
        if (count > 0) this.hud.showToast(`SQUADRA POLIZIA IN POSIZIONE (${count})`);
        return count;
      },
    };

    // Gamepad & Touch controls
    this.gamepad = new GamepadManager((connected, label) => {
      if (connected) {
        // Non sottrae il controllo al mouse: passa a gamepad solo quando il giocatore lo usa davvero
        this.hud.showToast(`CONTROLLER CONNESSO · ${label.toUpperCase()}`);
        this.sfx.beep();
      } else {
        if (this.activeInput === 'gamepad') {
          this.activeInput = this.touch?.enabled ? 'touch' : 'keyboard';
        }
        this.hud.showToast('CONTROLLER DISCONNESSO');
      }
      this.hud.setHint(this.currentLocationHint());
    });
    this.touch = new TouchControls(
      container,
      this.settings.touchControls,
      () => {
        if (!this.input.isMousePriorityActive()) {
          this.activeInput = 'touch';
        }
        this.sfx.ensure();
      },
      this.settings.touchSteerMode,
    );
    if (this.touch.enabled) {
      this.activeInput = 'touch';
    }
    this.touchFrame = this.touch.poll();
    this.hud.setHint(this.defaultHint());

    // Step 3: AI, people, animals, birds, traffic, audio
    this.sfx.ensure();
    this.scene.add(this.fire.group);
    this.scene.add(this.scorch.group);
    this.scene.add(this.fireLight);
    this.scene.add(this.cityNightGlow);
    this.headlightSpot.castShadow = false;
    this.headlightSpot.target = this.headlightTarget;
    this.scene.add(this.headlightSpot);
    this.scene.add(this.headlightTarget);
    window.addEventListener('keydown', this.onAudioUnlock, { once: true });
    window.addEventListener('mousedown', this.onAudioUnlock, { once: true });
    window.addEventListener('touchstart', this.onAudioUnlock, { once: true, passive: true });

    // traffic — rush-hour pool headroom (~1.32x baseline on GPU, scaled dynamically by schedule)
    this.traffic = new TrafficDirector(
      this.city,
      () => this.held,
      this.sfx,
      (car) => { this.onExplode(car); },
      (this.isSoftwareGl ? 0.55 : 1.0) * 1.32,
    );
    this.traffic.setScene(this.scene);
    {
      const initSched = evaluateCitySchedule(this.currentEnv.astronomy.local.localHourDecimal);
      const popMult = this.settings.populationScale;
      this.lastScheduleTrafficScale = initSched.trafficScale * popMult;
      this.lastSchedulePedScale = initSched.pedestrianScale * popMult;
      this.traffic.setDensityScale(this.lastScheduleTrafficScale, this.player.x, this.player.z);
    }

    // pedestrians — populate Piazza del Duomo, sidewalks along major blocks, avenues & piazzas
    const rng = mulberry32(99);
    const colGridInit = getColliderGrid(this.city.colliders);
    const circGridInit = getCircleGrid(this.city.circles);
    const isSpotClear = (x: number, z: number, pad = 0.65) => {
      if (colGridInit.intersectsCircle(x, z, pad)) return false;
      if (circGridInit.intersectsCircle(x, z, pad)) return false;
      return true;
    };
    const addPed = (homeX: number, homeZ: number, ring: number, waypoints?: Array<{ x: number; z: number }>, seedOffset = 0) => {
      let sx = homeX, sz = homeZ;
      if (waypoints && waypoints.length >= 2) {
        sx = waypoints[0].x;
        sz = waypoints[0].z;
      } else if (!isSpotClear(sx, sz, 0.7)) {
        return;
      }
      const ped = new Pedestrian(
        sx,
        sz,
        mulberry32(this.pedestrians.length * 137 + 5 + seedOffset),
        ring,
        this.city.getGroundHeight(sx, sz),
        waypoints
      );
      const r = this.resolvePointVsObstacles(ped.x, ped.z, 0.55, false);
      if (r.hit) ped.setPos(r.x, r.z, this.city.getGroundHeight(r.x, r.z));
      this.pedestrians.push(ped);
      this.scene.add(ped.group);
    };

    const etPt = (lx: number, lz: number) => etneaLocalToWorld(lx, lz);
    const etLoop = (pts: Array<{ x: number; z: number }>) => pts.map((p) => etneaLocalToWorld(p.x, p.z));

    const a1 = etPt(-7.5, -14.5);
    const a2 = etPt(8.0, -21.0);
    const anchor = new Pedestrian(a1.x, a1.z, mulberry32(101), 11, this.city.getGroundHeight(a1.x, a1.z));
    const anchor2 = new Pedestrian(a2.x, a2.z, mulberry32(202), 11, this.city.getGroundHeight(a2.x, a2.z));
    this.pedestrians.push(anchor, anchor2);
    this.scene.add(anchor.group);
    this.scene.add(anchor2.group);

    // Extra walkers in Piazza del Duomo, Giardino della Floretta & Via Vittorio Emanuele II
    const duomoLoops: Array<Array<{ x: number; z: number }>> = [
      etLoop([{ x: -19, z: -16 }, { x: 17, z: -16 }, { x: 17, z: -22 }, { x: -19, z: -22 }]),
      etLoop([{ x: -19, z: -43 }, { x: 17, z: -43 }, { x: 17, z: -47.5 }, { x: -19, z: -47.5 }]),
      etLoop([{ x: -24.5, z: -14 }, { x: -19.5, z: -14 }, { x: -19.5, z: -46 }, { x: -24.5, z: -46 }]),
      etLoop([{ x: 8.5, z: -20 }, { x: 16.5, z: -20 }, { x: 16.5, z: -44 }, { x: 8.5, z: -44 }]),
      etLoop([{ x: -13.2, z: -24.0 }, { x: -1.0, z: -24.0 }, { x: -1.0, z: -42.0 }, { x: -13.2, z: -42.0 }]),
      etLoop([{ x: 38, z: -44.2 }, { x: 65, z: -44.2 }, { x: 65, z: -42.8 }, { x: 38, z: -42.8 }]),
    ];
    for (let i = 0; i < duomoLoops.length; i++) {
      const p0 = duomoLoops[i][0];
      addPed(p0.x, p0.z, 10, duomoLoops[i], 300 + i);
    }

    // Sidewalk perimeter walkers around Etnea corridor blocks (transformed into 1:1 Pure North world space)
    const sidewalkBlocks = this.city.blocks.filter(
      (b) =>
        (b.type === 'buildings' || b.type === 'historic-buildings' || b.type === 'park') &&
        b.name !== 'Giardino Bellini (Villa Bellini)' &&
        b.w > 12 &&
        b.d > 12
    );
    sidewalkBlocks.sort((a, b) => Math.hypot(a.x, a.z + 250) - Math.hypot(b.x, b.z + 250));
    let blockPedCount = 0;
    for (let i = 0; i < sidewalkBlocks.length && blockPedCount < 64; i++) {
      const b = sidewalkBlocks[i];
      const shrink = b.style !== 'church' && b.w > 10 && b.d > 10 ? 1.8 : 0;
      const effW = b.w - shrink;
      const effD = b.d - shrink;
      const rx = effW * 0.5 - 0.52;
      const rz = effD * 0.5 - 0.52;
      if (rx < 3.5 || rz < 3.5) continue;
      const ccw = rng() < 0.5;
      const localCorners = ccw
        ? [
            { x: b.x - rx, z: b.z - rz },
            { x: b.x - rx, z: b.z + rz },
            { x: b.x + rx, z: b.z + rz },
            { x: b.x + rx, z: b.z - rz },
          ]
        : [
            { x: b.x - rx, z: b.z - rz },
            { x: b.x + rx, z: b.z - rz },
            { x: b.x + rx, z: b.z + rz },
            { x: b.x - rx, z: b.z + rz },
          ];
      const corners = etLoop(localCorners);
      if (!corners.every((pt) => isSpotClear(pt.x, pt.z, 0.5))) continue;
      addPed(corners[0].x, corners[0].z, 12, corners, 500 + i * 7);
      blockPedCount++;
      if (blockPedCount < 64 && (b.w > 24 || b.d > 24) && i % 2 === 0) {
        addPed(corners[2].x, corners[2].z, 12, [corners[2], corners[3], corners[0], corners[1]], 900 + i * 11);
        blockPedCount++;
      }
    }

    // Promenade & plaza walkers along 1:1 Via Etnea, Piazza Università, Piazza Stesicoro, Villa Bellini, Teatro Massimo, Corso Italia & Lungomare
    const uniZ = PIAZZA_UNIVERSITA.cz;
    const tmLm = LANDMARK_BY_ID.teatro_massimo;
    const europaPt = corsoPoint(CORSO_PLAZAS.europa.sCenter, 0);
    const promenadeLoops: Array<Array<{ x: number; z: number }>> = [
      // Via Etnea west & east sidewalks (Duomo -> Università -> Quattro Canti -> Stesicoro -> Villa Bellini)
      etLoop([{ x: -5.35, z: -72 }, { x: -5.35, z: uniZ + 32 }, { x: -4.85, z: uniZ + 32 }, { x: -4.85, z: -72 }]),
      etLoop([{ x: 5.35, z: uniZ + 32 }, { x: 5.35, z: -72 }, { x: 4.85, z: -72 }, { x: 4.85, z: uniZ + 32 }]),
      etLoop([{ x: -5.35, z: uniZ - 35 }, { x: -5.35, z: SANGIULIANO_Z + 18 }, { x: -4.85, z: SANGIULIANO_Z + 18 }, { x: -4.85, z: uniZ - 35 }]),
      etLoop([{ x: 5.35, z: SANGIULIANO_Z + 18 }, { x: 5.35, z: uniZ - 35 }, { x: 4.85, z: uniZ - 35 }, { x: 4.85, z: SANGIULIANO_Z + 18 }]),
      etLoop([{ x: -5.35, z: SANGIULIANO_Z - 18 }, { x: -5.35, z: CATANIA_Z.viaUmbertoSud + 16 }, { x: -4.85, z: CATANIA_Z.viaUmbertoSud + 16 }, { x: -4.85, z: SANGIULIANO_Z - 18 }]),
      etLoop([{ x: 5.35, z: CATANIA_Z.viaUmbertoSud + 16 }, { x: 5.35, z: SANGIULIANO_Z - 18 }, { x: 4.85, z: SANGIULIANO_Z - 18 }, { x: 4.85, z: CATANIA_Z.viaUmbertoSud + 16 }]),
      // Via Vittorio Emanuele II promenade (south sidewalk past Floretta & Palazzo Elefanti)
      etLoop([{ x: -34, z: -60.2 }, { x: 64, z: -60.2 }, { x: 64, z: -60.9 }, { x: -34, z: -60.9 }]),
      // Piazza Università (west & east wings + courtyard)
      etLoop([{ x: -12.5, z: uniZ + 18 }, { x: -6.5, z: uniZ + 18 }, { x: -6.5, z: uniZ - 18 }, { x: -12.5, z: uniZ - 18 }]),
      etLoop([{ x: 6.5, z: uniZ + 18 }, { x: 12.5, z: uniZ + 18 }, { x: 12.5, z: uniZ - 18 }, { x: 6.5, z: uniZ - 18 }]),
      etLoop([{ x: -48, z: uniZ + 9 }, { x: -38, z: uniZ + 9 }, { x: -38, z: uniZ - 9 }, { x: -48, z: uniZ - 9 }]),
      // Piazza Stesicoro (realigned Bellini Monument promenade & Anfiteatro perimeter)
      (() => {
        const s0 = STESICORO_LANDMARKS[0];
        if (!s0) return [];
        return [
          { x: s0.x + 12, z: s0.z + 14 },
          { x: s0.x + 26, z: s0.z + 14 },
          { x: s0.x + 26, z: s0.z - 14 },
          { x: s0.x + 12, z: s0.z - 14 },
        ];
      })(),
      // Expanded Villa Bellini promenades (Piazzale delle Carrozze & Viale degli Uomini Illustri)
      [
        villaLocalToWorld(-26, -12),
        villaLocalToWorld(-2, -12),
        villaLocalToWorld(-2, -44),
        villaLocalToWorld(-26, -44),
      ],
      [
        villaLocalToWorld(-78, 120),
        villaLocalToWorld(-70, 120),
        villaLocalToWorld(-70, -120),
        villaLocalToWorld(-78, -120),
      ],
      // Via Sangiuliano covered portici
      etLoop([{ x: -48, z: SANGIULIANO_Z - 0.2 }, { x: 48, z: SANGIULIANO_Z - 0.2 }, { x: 48, z: SANGIULIANO_Z + 0.6 }, { x: -48, z: SANGIULIANO_Z + 0.6 }]),
      [
        stesicoroLocalToWorld(41.5, STESICORO_Z - 7.3),
        stesicoroLocalToWorld(82.0, STESICORO_Z - 7.3),
        stesicoroLocalToWorld(82.0, STESICORO_Z - 7.8),
        stesicoroLocalToWorld(41.5, STESICORO_Z - 7.8),
      ],
      [
        stesicoroLocalToWorld(41.5, STESICORO_Z + 7.3),
        stesicoroLocalToWorld(82.0, STESICORO_Z + 7.3),
        stesicoroLocalToWorld(82.0, STESICORO_Z + 7.8),
        stesicoroLocalToWorld(41.5, STESICORO_Z + 7.8),
      ],
      // Piazza Teatro Massimo (1:1 monument plaza)
      [
        { x: tmLm.x - 16, z: tmLm.z + 20 },
        { x: tmLm.x + 16, z: tmLm.z + 20 },
        { x: tmLm.x + 16, z: tmLm.z + 26 },
        { x: tmLm.x - 16, z: tmLm.z + 26 },
      ],
      // Via Garibaldi / Amenano esplanade, La Pescheria, Via Cardinale Dusmet, Giardino Pacini & Piazza Alcalà
      etLoop([{ x: -35, z: 0.8 }, { x: -6.0, z: 0.8 }, { x: -6.0, z: 1.6 }, { x: -35, z: 1.6 }]),
      etLoop([{ x: -14.0, z: 4.5 }, { x: -7.5, z: 4.5 }, { x: -7.5, z: 13.0 }, { x: -14.0, z: 13.0 }]),
      etLoop([{ x: -20.0, z: 18.2 }, { x: 36.0, z: 18.2 }, { x: 36.0, z: 19.4 }, { x: -20.0, z: 19.4 }]),
      ...GIARDINO_PACINI_PEDESTRIAN_LOOPS.map((lp) => [...lp]),
      // Corso Italia & Piazza Europa promenades (1:1)
      [corsoPoint(240, 8.2), corsoPoint(680, 8.2), corsoPoint(680, 9.2), corsoPoint(240, 9.2)],
      [corsoPoint(1080, -8.2), corsoPoint(1640, -8.2), corsoPoint(1640, -9.2), corsoPoint(1080, -9.2)],
      [
        { x: europaPt.x - 18, z: europaPt.z + 10 },
        { x: europaPt.x + 14, z: europaPt.z + 10 },
        { x: europaPt.x + 14, z: europaPt.z + 24 },
        { x: europaPt.x - 18, z: europaPt.z + 24 },
      ],
      // Complete 1:1 Lungomare di Catania waterfront promenades (San Giovanni Li Cuti, Monumento ai Caduti, Piazza Nettuno, Ognina)
      [
        { x: 1892, z: -1923 },
        { x: 1938, z: -1954 },
        { x: 1972, z: -1964 },
        { x: 1936, z: -1948 },
      ],
      [
        { x: 2156, z: -2054 },
        { x: 2222, z: -2068 },
        { x: 2218, z: -2042 },
        { x: 2166, z: -2032 },
      ],
      [
        { x: 2558, z: -2454 },
        { x: 2580, z: -2452 },
        { x: 2578, z: -2368 },
        { x: 2554, z: -2372 },
      ],
      [
        { x: 2345, z: -2950 },
        { x: 2385, z: -3006 },
        { x: 2445, z: -3006 },
        { x: 2382, z: -3000 },
      ],
    ];
    for (let i = 0; i < promenadeLoops.length; i++) {
      const loop = promenadeLoops[i];
      if (loop.some((pt) => !isSpotClear(pt.x, pt.z, 0.45))) continue;
      addPed(loop[0].x, loop[0].z, 12, loop, 1400 + i * 19);
      if (i < 24 || i >= promenadeLoops.length - 6) {
        addPed(loop[2].x, loop[2].z, 12, [loop[2], loop[3], loop[0], loop[1]], 1900 + i * 23);
      }
    }

    // Quartiere Cibali & Stadio Angelo Massimino pedestrians
    for (let li = 0; li < CIBALI_PEDESTRIAN_LOOPS.length; li++) {
      const cfg = CIBALI_PEDESTRIAN_LOOPS[li];
      const pts = cfg.waypoints.map(([x, z]) => ({ x, z }));
      for (let k = 0; k < cfg.count; k++) {
        const startIdx = Math.floor((k / cfg.count) * pts.length) % pts.length;
        const rotated = [...pts.slice(startIdx), ...pts.slice(0, startIdx)];
        const sp = rotated[0];
        if (!isSpotClear(sp.x, sp.z, 0.35)) continue;
        addPed(sp.x, sp.z, 18, rotated, 3100 + li * 97 + k * 17);
      }
    }

    // animals — procedural urban fauna across Catania: Piazze, Parchi, Vicoli & Lungomare
    const dog0 = etPt(-14, -22);
    const cat0 = etPt(12, -26);
    const centerDog = new Animal('dog', dog0.x, dog0.z, mulberry32(9), this.city.getGroundHeight(dog0.x, dog0.z));
    const centerCat = new Animal('cat', cat0.x, cat0.z, mulberry32(21), this.city.getGroundHeight(cat0.x, cat0.z));
    this.animals.push(centerDog, centerCat);
    this.scene.add(centerDog.group);
    this.scene.add(centerCat.group);
    const animalSpots: Array<{ species: AnimalSpecies; variant?: string; x: number; z: number }> = [
      // Piazze del Centro (Piazza del Duomo, Università, Stesicoro, Teatro Massimo)
      { species: 'pigeon', variant: 'rock', ...etPt(-4.5, -18) },
      { species: 'pigeon', variant: 'white', ...etPt(-1.5, -21) },
      { species: 'pigeon', variant: 'checkered', ...etPt(3.8, -19.5) },
      { species: 'pigeon', variant: 'rock', ...etPt(6.5, -23.5) },
      { species: 'crow', variant: 'carrion', ...etPt(-9.0, -30) },
      { species: 'dog', ...etPt(-9.5, uniZ + 2) },
      { species: 'cat', ...etPt(9.5, uniZ - 4) },
      { species: 'pigeon', variant: 'rock', ...etPt(-8.0, uniZ - 9) },
      { species: 'pigeon', variant: 'white', ...etPt(7.8, uniZ + 11) },
      { species: 'cat', ...stesicoroLocalToWorld(14, STESICORO_Z - 8) },
      { species: 'dog', ...stesicoroLocalToWorld(28, STESICORO_Z + 12) },
      { species: 'pigeon', variant: 'rock', ...stesicoroLocalToWorld(18, STESICORO_Z + 5) },
      { species: 'pigeon', variant: 'checkered', ...stesicoroLocalToWorld(23, STESICORO_Z - 3) },
      { species: 'dog', x: tmLm.x, z: tmLm.z + 22 },
      { species: 'pigeon', variant: 'rock', x: tmLm.x + 8, z: tmLm.z + 21 },

      // Parchi (Villa Bellini & Giardino Pacini / Piazza Alcalà)
      { species: 'dog', ...villaLocalToWorld(14, 18) },
      { species: 'cat', ...villaLocalToWorld(-28, -28) },
      { species: 'dog', ...villaLocalToWorld(-24, -184) },
      { species: 'pigeon', variant: 'white', ...villaLocalToWorld(-14, -26) },
      { species: 'crow', variant: 'hooded', ...villaLocalToWorld(-74, 40) },
      { species: 'crow', variant: 'carrion', ...villaLocalToWorld(-16, -64) },
      { species: 'dog', ...paciniLocalToWorld(6.5, -18.0) },
      { species: 'cat', ...paciniLocalToWorld(14.5, -24.0) },
      { species: 'dog', ...paciniLocalToWorld(-6.0, 22.0) },
      { species: 'pigeon', variant: 'rock', ...paciniLocalToWorld(1.5, 11.0) },
      { species: 'crow', variant: 'carrion', ...paciniLocalToWorld(10.0, -8.0) },

      // Vicoli del Centro Storico (Pescheria, Via Garibaldi, Civita, Via Sangiuliano, Via Vittorio Emanuele)
      { species: 'cat', ...etPt(-10.6, 8.5) },
      { species: 'rat', variant: 'wild', ...etPt(-12.5, 11.0) },
      { species: 'rat', variant: 'dark', ...etPt(-9.0, 14.5) },
      { species: 'cat', ...etPt(-22.0, 1.2) },
      { species: 'rat', variant: 'dark', ...etPt(24.0, 18.8) },
      { species: 'rat', variant: 'agouti', ...etPt(-17.5, 18.6) },
      { species: 'rat', variant: 'wild', ...etPt(-26.0, SANGIULIANO_Z + 0.3) },
      { species: 'cat', ...etPt(32.0, SANGIULIANO_Z - 0.1) },
      { species: 'cat', ...etPt(-28.0, -60.5) },
      { species: 'rat', variant: 'dark', ...etPt(54.0, -60.5) },

      // Lungomare & Corso Italia
      { species: 'dog', x: europaPt.x, z: europaPt.z + 18 },
      { species: 'pigeon', variant: 'rock', x: europaPt.x - 10, z: europaPt.z + 15 },
      { species: 'dog', ...corsoPoint(460, 8.6) },
      { species: 'cat', ...corsoPoint(1320, -8.6) },
      { species: 'dog', x: 1938, z: -1952 },
      { species: 'crow', variant: 'carrion', x: 1966, z: -1961 },
      { species: 'pigeon', variant: 'rock', x: 2204, z: -2056 },
      { species: 'crow', variant: 'hooded', x: 2566, z: -2410 },
      { species: 'dog', x: 2385, z: -3003 },
    ];
    for (let i = 0; i < animalSpots.length; i++) {
      const sp = animalSpots[i];
      if (!isSpotClear(sp.x, sp.z, 0.8)) continue;
      const ani = new Animal(
        sp.species,
        sp.x,
        sp.z,
        mulberry32(i * 311 + 7),
        this.city.getGroundHeight(sp.x, sp.z),
        sp.variant ? { variant: sp.variant } : undefined
      );
      const r = this.resolvePointVsObstacles(ani.x, ani.z, 0.5, false);
      if (r.hit) ani.setPos(r.x, r.z, this.city.getGroundHeight(r.x, r.z));
      this.animals.push(ani);
      this.scene.add(ani.group);
    }
    // birds — circling flocks of pigeons and crows over Catania historic center, parks & Lungomare
    const skyDuomo = etPt(-12, -32);
    const skyEtnea = etPt(-40, -140);
    const skyVilla = villaLocalToWorld(-28, -40);
    const skyTeatro = etPt(60, -60);
    const skyPorto = etPt(0, 60);
    this.birds.push(
      new BirdFlock(skyDuomo.x, skyDuomo.z, mulberry32(3), { species: 'pigeon', count: 5, height: 16, radius: 24 }),
      new BirdFlock(skyEtnea.x, skyEtnea.z, mulberry32(11), { species: 'pigeon', count: 5, height: 18, radius: 26 }),
      new BirdFlock(skyVilla.x, skyVilla.z, mulberry32(19), { species: 'crow', count: 4, height: 21, radius: 30 }),
      new BirdFlock(skyTeatro.x, skyTeatro.z, mulberry32(23), { species: 'pigeon', count: 5, height: 17, radius: 24 }),
      new BirdFlock(skyPorto.x, skyPorto.z, mulberry32(31), { species: 'crow', count: 4, height: 18, radius: 26 }),
      new BirdFlock(europaPt.x, europaPt.z + 10, mulberry32(43), { species: 'crow', count: 4, height: 20, radius: 30 })
    );
    for (const f of this.birds) this.scene.add(f.group);

    // ————— Step 4: combat, wanted, gangs, police, pickups —————
    this.scene.add(this.sparks.group);
    this.scene.add(this.arrow.group);
    this.scene.add(this.pickups.group);

    this.combat = new Combat(this.scene);
    this.player.setGunVisible(true);

    this.police = new PoliceAI(this.city, (speed, car) => this.onRam(speed, car));
    this.police.onCarabinieriJoin = () => {
      this.hud.showToast('RINFORZI ARMA DEI CARABINIERI (112) IN ARRIVO!');
    };
    this.police.attach(this.scene);

    // Pronto Soccorso 118 — autonomous ambulances & paramedics (permitted in Duomo, lower Via Etnea & Stadio Massimino pitch)
    this.emergency = new Emergency118(this.city, {
      onDispatched: () => {
        this.hud.showToast('118 IN ARRIVO · SOCCORSI ATTIVATI');
      },
      onRevived: () => {
        this.sfx.reviveChime();
        this.hud.showToast('118: FERITO RIANIMATO SUL POSTO');
      },
      onBodyLoaded: () => {
        this.hud.showToast('118: SALMA CARICATA IN AMBULANZA');
      },
    });
    this.emergency.attach(this.scene);

    // Vigili del Fuoco 115 — autonomous fire engines responding to burning or exploded vehicles
    this.fireDept = new Emergency115(this.city, {
      onDispatched: () => {
        this.hud.showToast('VIGILI DEL FUOCO 115 IN ARRIVO!');
      },
      onExtinguished: () => {
        this.hud.showToast('115: INCENDIO DOMATO!');
      },
      onSteamPuff: (x, y, z) => {
        this.smoke.emit(x, y, z, { up: 2.5, scale: 1.05, life: [0.55, 1.05] });
      },
    });
    this.fireDept.attach(this.scene);

    // Reusable zero-GC combat hooks for gang members & dismounted police officers
    this._gangCtx = {
      playerX: spawnX,
      playerY: spawnY,
      playerZ: spawnZ,
      playerAlive: true,
      hasLineOfSight: (x1, y1, z1, x2, y2, z2) => this.hasLineOfSight(x1, y1, z1, x2, y2, z2),
      colliders: this.city.colliders,
      onShot: (shot) => this.handleNpcShot(shot),
      onAlertSquad: (gid, tx, tz) => this.alertGangSquad(gid, tx, tz),
    };
    this._policeHooks = {
      hasLineOfSight: (x1, y1, z1, x2, y2, z2) => this.hasLineOfSight(x1, y1, z1, x2, y2, z2),
      onShot: (shot) => this.handleNpcShot(shot),
      onDismount: (count) => {
        this.hud.showToast(count > 1 ? 'AGENTI DI POLIZIA A PIEDI!' : 'AGENTE DI POLIZIA A PIEDI!');
      },
    };

    // Randomized city-wide armed enemy squads (no fixed circles or predictable territories)
    this.spawnRandomGangSquads(CONFIG.gangs.maxActiveGroups, spawnX, spawnZ, true);

    // pickups: 2x armor + 1x health inside the enlarged Piazza del Duomo (verified clear)
    this.pickups.add('armor', -22, -14, this.city.getGroundHeight(-22, -14));
    this.pickups.add('armor', 15, -42, this.city.getGroundHeight(15, -42));
    this.pickups.add('health', -24, -46, this.city.getGroundHeight(-24, -46));

    this.hud.setAmmo(this.combat.mag, this.combat.reserve);
    this.hud.setArmor(this.armor);
    this.hud.setHint(this.defaultHint());
    this.minimapCityData = {
      bounds: this.city.bounds,
      blocks: this.city.blocks,
      streetsNS: this.city.streetsNS,
      streetsEW: this.city.streetsEW,
      streetPolylines: this.city.streetPolylines,
      landmarks: this.city.landmarks,
      forEachOsmRoadInAABB: this.city.streamer
        ? (minX, maxX, minZ, maxZ, visitor) => this.city.streamer!.forEachNetworkRoadInAABB(minX, maxX, minZ, maxZ, visitor)
        : undefined,
    };
    this.hud.initMinimap(this.minimapCityData);
    this.mapPlaces = buildCataniaPlaceCatalog(this.city.streamer?.getDistricts() ?? []);
    updateCataniaMapSnapshot({
      open: false,
      places: this.mapPlaces,
      cityData: this.minimapCityData,
      callbacks: {
        onClose: () => this.setFullMapOpen(false, false),
        onTeleport: (x, z, label) => this.teleportPlayerTo(x, z, label),
        getLocationName: (x, z) => this.city.getLocationName(x, z),
      },
    });

    // Cascaded Shadow Maps & Post-Processing Pipeline (build ONCE with target shadow map size!)
    const isMobileBoot =
      typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    const initialMediumShadowSize: 1024 | 1536 =
      isMobileBoot || this.hardwareProfile.tier !== 'ultra' ? 1024 : 1536;
    const initialShadowQuality = this.settings.shadowQuality;
    const initialCsmPreset: GraphicsQualityPreset =
      initialShadowQuality === 'ultra'
        ? 'ultra'
        : initialShadowQuality === 'medium'
          ? 'alto'
          : 'performance';
    this.csmManager = new ShadowCSMManager({
      camera: this.rig.camera,
      scene: this.scene,
      fallbackLight: this.sun,
      quality: initialCsmPreset,
      shadowsEnabled: !this.isSoftwareGl && initialShadowQuality !== 'off',
      isSoftwareGl: this.isSoftwareGl,
      mediumShadowMapSize: initialMediumShadowSize,
      onRebuild: () => this.registerAllSharedCsmMaterials(),
    });
    const setupCsmMat = (mat: THREE.Material) => this.csmManager.setupMaterial(mat);
    ArcadeCar.onMaterialCloned = setupCsmMat;
    setNatureGlbMaterialHook(setupCsmMat);
    setAerialMaterialHook(setupCsmMat);
    setVehicleGlbMaterialHook(setupCsmMat);
    setWeaponViewmodelMaterialHook(setupCsmMat);
    this.registerAllSharedCsmMaterials();
    preloadVehicleGlbs();
    this.registerNewCarsForCsm();

    this.postFX = new PostFXPipeline(this.renderer, this.scene, this.rig.camera, {
      isSoftwareGl: this.isSoftwareGl,
      excludeFromGtao: [
        this.atmosphereManager.getSkyMesh(),
        this.atmosphere.skyGroup,
        this.atmosphere.rainGroup,
        this.ionianSea.group,
        this.skids.group,
        this.smoke.group,
        this.sparks.group,
        this.fire.group,
        this.arrow.group,
        ...(this.city.natureGroup ? [this.city.natureGroup] : []),
      ],
    });

    // ————— pause menu & settings —————
    this.pauseMenu = new PauseMenu(container, this.settings, {
      onResume: () => this.setPaused(false),
      onRestart: () => this.locationRestart(),
      onResetSettings: () => this.resetSettings(),
      onRefreshEnv: () => { void this.refreshCataniaWeather(true); },
      onRerunHardwareCheck: () => this.rerunHardwareCheck(),
      onOpenMap: () => {
        this.setPaused(false, false);
        this.setFullMapOpen(true, false);
      },
      onToggleFullscreen: () => this.toggleFullscreen(),
      onChange: (s) => {
        this.settings = s;
        this.applySettings();
      },
      beep: () => this.sfx.beep(),
    });
    this.pauseMenu.setHardwareProfile(this.hardwareProfile);
    footballHudActions.onRematch = () => {
      this.startFootballMatch();
    };
    footballHudActions.onExit = () => {
      this.exitFootballMatch();
    };
    footballHudActions.onCycleCamera = () => {
      if (!this.footballScene || !this.footballMatch) return;
      this.footballScene.cycleCameraPreset();
      this.sfx.beep();
      this.publishFootballHud(true);
    };
    window.addEventListener('resize', this.onResize);
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('keydown', this.onCaptureKeydown);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
    this.renderer.domElement.addEventListener('pointerdown', this.onCanvasPointerDown);
    this.renderer.domElement.addEventListener('click', this.onCanvasClick);
    if (this.settings.fullscreen && !document.fullscreenElement) {
      // fullscreen without a user gesture is rejected — don't pretend it is on
      this.settings.fullscreen = false;
      saveSettings(this.settings);
    }
    this.applySettings();

    // Prime Catania atmosphere, CSM shadows & Ionian Sea before the very first rendered frame
    this.updateEnvironmentAndLighting(0.016, spawnX, spawnY, spawnZ, true);
    this.pauseMenu.setEnvironmentSummary(this.currentEnv);
    void this.refreshCataniaWeather(false);

    // Position camera cleanly on Piazza del Duomo so frame 1 is immediately framed (no blocking full-scene compile)
    this.rig.update(0.016, spawnX, spawnZ, 0, 0, true, spawnX, spawnZ, {
      sprint: false,
      speed: 0,
      groundY: spawnY,
      aiming: false,
      vehicle: null,
      unscaledDt: 0.016,
      eyeOffsetY: getFirstPersonEyeOffset(this.fpsMovement),
      thirdPivotOffsetY: getThirdPersonPivotOffset(this.fpsMovement),
    });

    this.publishFpsHud(true);
    this.clock.last = performance.now();
    if (!this.externalLoop) {
      this.loop();
    }
  }

  private deferExternalRender = false;

  /** True when running on software WebGL (SwiftShader/llvmpipe) */
  get isSoftwareRenderer(): boolean {
    return this.isSoftwareGl;
  }

  /** Enter or exit the Start Screen standby state (keeps live 3D Piazza del Duomo visible behind card) */
  setStartScreenActive(active: boolean, lockPointerOnStart = false): void {
    if (this.disposed) return;
    this.waitingForStart = active;
    const hudEl = this.container.querySelector('#hud') as HTMLElement | null;
    if (active) {
      this.startBackdropRendered = false;
      this.unlockPointer();
      this.input.enabled = false;
      this.input.clear();
      this.hud.setCrosshair(0, 0, false);
      this.hud.setLockHint(false);
      fpsWeaponViewState.visible = false;
      this.player.setBodyVisible(false);
      if (hudEl) hudEl.style.display = 'none';
      // Aim camera at Piazza del Duomo; R3F renderExternalFrame() will paint the live backdrop frame on next invalidate()
      const pGroundY = this.city.getGroundHeight(this.player.x, this.player.z);
      this.rig.update(0.016, this.player.x, this.player.z, 0, 0, true, this.player.x, this.player.z, {
        sprint: false,
        speed: 0,
        groundY: pGroundY,
        aiming: false,
        vehicle: null,
        unscaledDt: 0.016,
        eyeOffsetY: getFirstPersonEyeOffset(this.fpsMovement),
        thirdPivotOffsetY: getThirdPersonPivotOffset(this.fpsMovement),
      });
    } else {
      if (hudEl) hudEl.style.display = '';
      this.player.setBodyVisible(this.settings.cameraMode !== 'first');
      this.input.enabled = true;
      this.input.clear();
      this.sfx.ensure();
      this.sfx.resume();
      this.clock.last = performance.now();
      this.publishFpsHud(true);
      if (lockPointerOnStart) {
        this.lockPointer();
      }
    }
  }

  /** Open Pause Menu directly on the custom Graphics settings tab (e.g. from Start Screen). */
  openGraphicsSettingsMenu(): void {
    this.setPaused(true, false);
    this.pauseMenu.openTab('graphics');
  }

  /** Re-run pre-boot WebGL2 hardware check and apply auto-calibrated settings live. */
  rerunHardwareCheck(): void {
    this.hardwareProfile = runPreBootHardwareProbe(true);
    applyHardwareProfileToSettings(this.settings, this.hardwareProfile, true);
    this.pauseMenu.setHardwareProfile(this.hardwareProfile);
    this.pauseMenu.setSettings({ ...this.settings });
    this.applySettings();
    this.hud.showToast(`HARDWARE CALIBRATO · ${this.hardwareProfile.recommendedPreset.toUpperCase()}`);
  }

  /** Step simulation only from React Three Fiber useFrame (priority 1, before WeaponViewmodel sync) */
  stepExternalFrame(realDt: number): void {
    if (this.disposed) return;
    const now = performance.now();
    const unscaledDt = Math.max(0.001, (now - this.lastExternalFrameAt) / 1000);
    this.lastExternalFrameAt = now;
    const clampedDt = Math.min(Math.max(realDt, 0.001), 0.05);
    if (this.adaptiveWarmupFrames > 0) {
      if (!this.paused && !this.fullMapOpen && !this.waitingForStart) {
        this.adaptiveWarmupFrames--;
      }
    } else if (
      !this.paused &&
      !this.fullMapOpen &&
      !this.waitingForStart &&
      !this.isSoftwareGl &&
      this.adaptiveQuality.sample(unscaledDt)
    ) {
      this.applyEffectiveQualityFromAdaptive();
    }
    this.deferExternalRender = true;
    this.runFrame(clampedDt);
    this.deferExternalRender = false;
  }

  /** Rebuilds GPU render targets, shadow cascades, IBL, and live settings after a WebGL context restore. */
  onWebGLContextRestored(): void {
    if (this.disposed) return;
    this.csmManager?.onContextRestored?.(this.scene);
    this.postFX?.onContextRestored?.();
    this.atmosphereManager?.onContextRestored(this.renderer, this.scene);
    this.lastGraphicsKey = '';
    this.dirtyPausedFrame = true;
    this.applySettings();
  }

  /** Execute single PostFX render pass from React Three Fiber useFrame (priority 3, after WeaponViewmodel sync) */
  renderExternalFrame(): void {
    if (this.disposed) return;
    if (this.fullMapOpen || this.paused) {
      if (!this.dirtyPausedFrame) return;
      this.dirtyPausedFrame = false;
    }
    if (this.isSoftwareGl && this.waitingForStart) {
      if (this.startBackdropRendered) return;
      this.startBackdropRendered = true;
    }
    this.renderFrame();
  }

  /** Clean up window/document listeners, workers, GPU targets, and DOM overlays on React unmount */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.loopRafId !== null) {
      cancelAnimationFrame(this.loopRafId);
      this.loopRafId = null;
    }
    if (this.loopTimerId !== null) {
      window.clearTimeout(this.loopTimerId);
      this.loopTimerId = null;
    }
    if (this.loopSync) {
      try {
        const gl = this.renderer.getContext() as WebGL2RenderingContext;
        gl.deleteSync(this.loopSync);
      } catch { /* ignore */ }
      this.loopSync = null;
    }
    window.removeEventListener('keydown', this.onAudioUnlock);
    window.removeEventListener('mousedown', this.onAudioUnlock);
    window.removeEventListener('touchstart', this.onAudioUnlock);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('keydown', this.onCaptureKeydown);
    window.removeEventListener('keydown', this.onPauseKeydown);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    this.renderer.domElement.removeEventListener('pointerdown', this.onCanvasPointerDown);
    this.renderer.domElement.removeEventListener('click', this.onCanvasClick);
    this.input.dispose();
    this.gamepad.dispose();
    this.touch.dispose();
    this.hud.dispose();
    if (typeof document !== 'undefined') {
      document.body.classList.remove('in-vehicle');
    }
    this.sfx.updateStadiumCrowd(false);
    this.sfx.dispose();
    this.cleanupAmbientFootballMatch();
    this.cleanupFootballMatchScene();
    for (let i = 0; i < this.animals.length; i++) this.animals[i].dispose();
    for (let i = 0; i < this.birds.length; i++) this.birds[i].dispose();
    disposeProceduralAnimalPool();
    this.city.streamer?.dispose();
    clearActiveOsmStreamer(this.city.streamer);
    this.city.dispose?.();
    this.ionianSea?.dispose();
    this.postFX?.dispose();
    this.csmManager?.dispose();
    this.atmosphereManager?.dispose();
    this.atmosphere?.dispose();
    this.nightLighting?.dispose();
    ArcadeCar.onMaterialCloned = null;
    setNatureGlbMaterialHook(null);
    setAerialMaterialHook(null);
    setVehicleGlbMaterialHook(null);
    setWeaponViewmodelMaterialHook(null);
    footballHudActions.onRematch = undefined;
    footballHudActions.onExit = undefined;
    footballHudActions.onCycleCamera = undefined;
    delete (window as unknown as Record<string, unknown>).__CATANIA_APP__;
    this.pauseMenu?.dispose?.();
    const pauseEl = this.container.querySelector('#pauseMenu');
    pauseEl?.remove();
  }

  private _cityMaterials: {
    asphaltMat: THREE.MeshStandardMaterial | null;
    lampMats: THREE.MeshStandardMaterial[];
    facadeMats: THREE.MeshStandardMaterial[];
    lampPoolMat: THREE.MeshBasicMaterial | null;
    wetReflectionsEnabled: boolean;
  } = {
    asphaltMat: null,
    lampMats: [],
    facadeMats: [],
    lampPoolMat: null,
    wetReflectionsEnabled: true,
  };

  private atmosphereCityMaterials() {
    this._cityMaterials.asphaltMat = this.city.asphaltMat;
    this._cityMaterials.lampMats = this.city.lampMats;
    this._cityMaterials.facadeMats = this.city.facadeMats;
    this._cityMaterials.lampPoolMat = this.city.lampPoolMat ?? null;
    this._cityMaterials.wetReflectionsEnabled = this.settings.reflections;
    return this._cityMaterials;
  }

  private computeEffectiveEnvironment(now: Date = new Date()): EffectiveCataniaEnvironment {
    return resolveEffectiveEnvironment(now, this.liveWeather, {
      liveSync: this.settings.envSyncLive,
      timePreset: this.settings.envTimePreset,
      weatherPreset: this.settings.envWeatherPreset,
      seaPreset: this.settings.envSeaPreset,
    });
  }

  private resolveAtmospherePreset(env: EffectiveCataniaEnvironment): TimeOfDayPreset {
    const effTime = this.settings.envSyncLive ? 'live' : this.settings.envTimePreset;
    if (effTime === 'dawn') return 'alba';
    if (effTime === 'morning' || effTime === 'day') return 'mattina';
    if (effTime === 'afternoon') return 'pomeriggio';
    if (effTime === 'sunset') return 'tramonto';
    if (effTime === 'night') return 'notte';

    // Real Catania local astronomy → physically calibrated AtmosphereManager preset
    const a = env.astronomy;
    if (a.nightFactor >= 0.65) return 'notte';
    if (a.twilightFactor >= 0.45) return a.local.localHourDecimal < 12 ? 'alba' : 'tramonto';
    return a.local.localHourDecimal < 12.5 ? 'mattina' : 'pomeriggio';
  }

  private syncEnvironmentState(nowMs: number = Date.now(), immediateAtmosphere = false) {
    this.lastAstroSyncAt = nowMs;
    this.currentEnv = this.computeEffectiveEnvironment(new Date(nowMs));
    const targetPreset = this.resolveAtmospherePreset(this.currentEnv);
    this.settings.timeOfDay = targetPreset;
    this.atmosphereManager?.setPreset(targetPreset, immediateAtmosphere);
    this.pauseMenu?.setEnvironmentSummary(this.currentEnv);

    const sched = evaluateCitySchedule(this.currentEnv.astronomy.local.localHourDecimal);
    const popMult = this.settings.populationScale;
    this.lastSchedulePedScale = sched.pedestrianScale * popMult;
    const targetTrafficScale = sched.trafficScale * popMult;
    if (this.traffic && Math.abs(targetTrafficScale - this.lastScheduleTrafficScale) > 0.015) {
      this.lastScheduleTrafficScale = targetTrafficScale;
      const fx = this.held ? this.held.x : this.player.x;
      const fz = this.held ? this.held.z : this.player.z;
      this.traffic.setDensityScale(targetTrafficScale, fx, fz);
    }
    if (!sched.stadiumMatchActive && this.ambientFootballMatch) {
      this.cleanupAmbientFootballMatch();
    }
  }

  private async refreshCataniaWeather(showToast: boolean) {
    if (this.envRefreshInFlight) return;
    this.envRefreshInFlight = true;
    try {
      const fresh = await fetchCataniaLiveWeather();
      this.liveWeather = fresh;
      this.lastEnvRefreshAt = Date.now();
      this.syncEnvironmentState(this.lastEnvRefreshAt, this.paused);
      if (showToast) {
        const w = this.currentEnv.weather;
        const src = fresh.source === 'live' ? 'CATANIA LIVE' : 'MODALITÀ OFFLINE';
        this.hud.showToast(`${src} · ${Math.round(w.temperatureC)}° ${w.weatherLabelIt.toUpperCase()} · IONIO ${w.seaLabelIt.toUpperCase()}`);
      }
      if (this.paused) {
        const fx = this.held ? this.held.x : this.player.x;
        const fy = this.held ? this.held.y : this.player.groundY;
        const fz = this.held ? this.held.z : this.player.z;
        this.updateEnvironmentAndLighting(0.016, fx, fy, fz, true);
        this.renderFrame();
      }
    } finally {
      this.envRefreshInFlight = false;
    }
  }

  private registerNewCarsForCsm() {
    if (!this.csmManager) return;
    const total =
      this.cars.length +
      (this.traffic ? this.traffic.cars.length : 0) +
      (this.police ? this.police.live.length : 0) +
      (this.emergency ? this.emergency.activeCars.length : 0) +
      (this.fireDept ? this.fireDept.activeCars.length : 0);
    if (total === this.lastKnownCarTotal) return;
    this.lastKnownCarTotal = total;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (!this.knownSceneCars.has(c)) {
        this.knownSceneCars.add(c);
        this.csmManager.applyToObject(c.group);
      }
    }
    if (this.traffic) {
      for (let i = 0; i < this.traffic.cars.length; i++) {
        const c = this.traffic.cars[i];
        if (!this.knownSceneCars.has(c)) {
          this.knownSceneCars.add(c);
          this.csmManager.applyToObject(c.group);
        }
      }
    }
    if (this.police) {
      for (let i = 0; i < this.police.live.length; i++) {
        const c = this.police.live[i];
        if (!this.knownSceneCars.has(c)) {
          this.knownSceneCars.add(c);
          this.csmManager.applyToObject(c.group);
        }
      }
    }
    if (this.emergency) {
      const ambs = this.emergency.activeCars;
      for (let i = 0; i < ambs.length; i++) {
        const c = ambs[i];
        if (!this.knownSceneCars.has(c)) {
          this.knownSceneCars.add(c);
          this.csmManager.applyToObject(c.group);
        }
      }
    }
    if (this.fireDept) {
      const fts = this.fireDept.activeCars;
      for (let i = 0; i < fts.length; i++) {
        const c = fts[i];
        if (!this.knownSceneCars.has(c)) {
          this.knownSceneCars.add(c);
          this.csmManager.applyToObject(c.group);
        }
      }
    }
  }

  private updateEnvironmentAndLighting(dt: number, fx: number, fy: number, fz: number, immediate = false) {
    if (Math.abs(this.rig.camera.fov - this.lastCsmFov) > 0.05) {
      this.lastCsmFov = this.rig.camera.fov;
      this.csmManager.onCameraProjectionChanged();
    }

    // Update CataniaAtmosphere first for stars, lunar disc, 3D slanted rain streaks, and thunder/lightning telemetry
    this.atmosphere.update(
      dt,
      this.currentEnv,
      this.rig.camera,
      fx,
      fy,
      fz,
      this._legacyAtmosScene,
      this._legacyAtmosSun,
      this._legacyAtmosHemi,
      this._legacyAtmosRenderer,
      undefined,
      immediate,
    );

    this.atmosphereManager.update(
      dt,
      this.renderer,
      this.scene,
      this.rig.camera,
      this.hemi,
      this.atmosphereCityMaterials(),
      {
        weatherKind: this.currentEnv.weather.weatherKind,
        cloudCover: this.currentEnv.weather.cloudCover,
        rainIntensity: this.atmosphere.rainIntensity,
        lightningFlash: this.atmosphere.lightningPulse,
        immediate,
      },
    );

    const st = this.atmosphereManager.currentState;
    this.csmManager.update(
      st.sunDir,
      this.atmosphereManager.effectiveSunColor,
      this.atmosphereManager.effectiveSunIntensity,
      fx,
      fy,
      fz,
    );
    this.syncNightPracticalLights(dt, fx, fy, fz, immediate);
    this.ionianSea.update(dt, this.currentEnv, this.atmosphereManager.seaLighting, immediate);
  }

  setTimeOfDayPreset(preset: TimeOfDayPreset, immediate = false): void {
    this.settings.timeOfDay = preset;
    const legacyTimeMap: Record<TimeOfDayPreset, 'dawn' | 'morning' | 'afternoon' | 'sunset' | 'night'> = {
      alba: 'dawn',
      mattina: 'morning',
      pomeriggio: 'afternoon',
      tramonto: 'sunset',
      notte: 'night',
    };
    this.settings.envTimePreset = legacyTimeMap[preset];
    this.settings.envSyncLive = false;
    this.syncEnvironmentState(Date.now(), immediate || this.paused);
    saveSettings(this.settings);
    this.pauseMenu?.setSettings({ ...this.settings });
    if (immediate || this.paused) {
      const fx = this.held ? this.held.x : this.player.x;
      const fy = this.held ? this.held.y : this.player.groundY;
      const fz = this.held ? this.held.z : this.player.z;
      this.updateEnvironmentAndLighting(0.016, fx, fy, fz, true);
      this.renderFrame();
    }
  }

  setGraphicsPreset(preset: GraphicsQualityPreset): void {
    applyGraphicsPresetDefaults(this.settings, preset);
    this.applySettings();
    this.pauseMenu?.setSettings({ ...this.settings });
  }

  /** Re-registers all off-scene & async shared materials with the active CSM instance. */
  private registerAllSharedCsmMaterials(): void {
    if (!this.csmManager?.isCsmActive()) return;
    const setup = (m: THREE.Material) => this.csmManager.setupMaterial(m);
    setup(getTaillightMaterial('normal'));
    setup(getTaillightMaterial('brake'));
    setup(getTaillightMaterial('off'));
    setup(getGlbTaillightMaterial('normal'));
    setup(getGlbTaillightMaterial('brake'));
    setup(getGlbTaillightMaterial('off'));
    const pRider = getSharedRiderMaterials(true);
    const aRider = getSharedRiderMaterials(false);
    setup(pRider.jacketMat);
    setup(pRider.helmetMat);
    setup(aRider.jacketMat);
    setup(aRider.helmetMat);
    this.city.streamer?.getAllMaterials().forEach(setup);
    setNatureGlbMaterialHook(setup);
    setAerialMaterialHook(setup);
    setVehicleGlbMaterialHook(setup);
    setWeaponViewmodelMaterialHook(setup);
  }

  /** Applies adaptive dynamic resolution & secondary quality overrides without triggering shader recompiles. */
  private applyEffectiveQualityFromAdaptive(): void {
    const s = this.settings;
    const pr = computeEffectivePixelRatio(s, this.isSoftwareGl, this.adaptiveQuality.scaleMultiplier);
    if (this.onPixelRatioChange) {
      this.onPixelRatioChange(pr);
    } else {
      this.renderer.setPixelRatio(pr);
    }
    this.postFX.setSize(window.innerWidth, window.innerHeight, pr);

    const effectiveDrawDistance = Math.max(180, s.drawDistance + this.adaptiveQuality.drawDistanceOffset);
    if (this.city.setDrawDistance) {
      this.city.setDrawDistance(effectiveDrawDistance);
    } else {
      this.city.streamer?.setDrawDistance(effectiveDrawDistance);
    }

    const effectiveWind = !this.isSoftwareGl && s.foliageWind && !this.adaptiveQuality.disableFoliageWind;
    setFoliageWindEnabled(effectiveWind);

    // Toggle bloom cheaply without destroying/rebuilding the composer or CSM shaders mid-gameplay!
    const effectiveBloom = s.bloom && !this.adaptiveQuality.disableBloom;
    this.postFX.setBloomEnabledFast(effectiveBloom);
    const adaptiveLowPower = this.adaptiveQuality.shadowDowngradeSteps > 0;
    if (adaptiveLowPower) {
      this.nightLighting.setLightBudget(1, 1);
    }
  }

  /** push settings → live engine effects (dirty-checked so volume/camera tweaks never rebuild GPU buffers) */
  private applySettings() {
    const s = this.settings;
    syncLegacyGraphicsFlags(s);
    this.sfx.setMasterVolume(s.masterVolume);
    this.sfx.setSfxVolume(s.sfxVolume);
    this.rig.shakeEnabled = s.screenShake;
    this.rig.aimPeekScale = s.mouseSensitivity;
    const prevMode = this.rig.mode;
    this.rig.mode = s.cameraMode;
    if (this.held) {
      if (s.cameraMode !== prevMode && s.cameraMode !== 'top') {
        this.rig.resetVehicleLook(this.held.heading);
      }
      this.held.setCockpitView(s.cameraMode === 'first');
      this.publishDrivingHud(true);
    }

    this.adaptiveQuality.setEnabled(!this.isSoftwareGl && s.adaptiveFps);
    const isMobileHost =
      typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');

    const graphicsKey = [
      s.graphicsPreset,
      s.shadowQuality,
      s.aoQuality,
      s.bloom ? 1 : 0,
      s.aaMode,
      s.resolutionScale,
      s.drawDistance,
      s.foliageWind ? 1 : 0,
      s.reflectionsQuality,
      s.graphicsProfile,
    ].join('|');

    if (graphicsKey !== this.lastGraphicsKey) {
      this.lastGraphicsKey = graphicsKey;
      this.csmManager.setMediumShadowMapSize(
        isMobileHost || this.hardwareProfile.tier !== 'ultra' ? 1024 : 1536,
        this.scene,
      );
      this.csmManager.setShadowQuality(s.shadowQuality, this.scene);
      this.postFX.applyPreset(s.graphicsPreset, {
        aoQuality: s.aoQuality,
        bloom: s.bloom && !this.adaptiveQuality.disableBloom,
        aaMode: s.aaMode,
      });
      this.applyEffectiveQualityFromAdaptive();
      this.registerAllSharedCsmMaterials();
      this.ionianSea.setQuality(s.graphicsPreset);
      this.atmosphereManager.setIblMode(this.isSoftwareGl ? 'off' : s.reflectionsQuality, this.scene);
      const lowPower =
        this.isSoftwareGl ||
        isMobileHost ||
        this.hardwareProfile.tier === 'low' ||
        s.graphicsProfile === 'performance';
      this.nightLighting.setLightBudget(lowPower ? 1 : 3, lowPower ? 1 : 2);
      this.city.streamer?.setLowPowerMode(lowPower);
      this.dirtyPausedFrame = true;
    }

    if (s.cameraMode !== 'top') {
      this.arrow.group.visible = false;
      this.arrow.visible = false;
    }

    // fullscreen — request on documentElement so HUD, PauseMenu & TouchControls remain visible
    const isFs = !!document.fullscreenElement;
    if (s.fullscreen && !isFs) {
      const targetEl = document.documentElement;
      const p = targetEl.requestFullscreen?.();
      if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => {});
    } else if (!s.fullscreen && isFs) {
      const p = document.exitFullscreen?.();
      if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => {});
    }
    this.pauseMenu?.syncFullscreenSwitch(isFs);

    this.touch?.setMode(s.touchControls);
    this.touch?.setSteerMode(s.touchSteerMode);
    if (this.touch?.enabled) {
      if (this.isLocked()) this.unlockPointer();
      if (this.activeInput === 'keyboard' && !this.input.isMousePriorityActive()) {
        this.activeInput = 'touch';
      }
    } else if (this.activeInput === 'touch') {
      this.activeInput = 'keyboard';
    }
    this.hud.setHintsVisible(s.hudHints);
    this.hud.setHint(this.currentLocationHint());
    this.syncEnvironmentState(Date.now(), this.paused);
    if (this.paused && this.atmosphereManager && this.ionianSea) {
      const fx = this.held ? this.held.x : this.player.x;
      const fy = this.held ? this.held.y : this.player.groundY;
      const fz = this.held ? this.held.z : this.player.z;
      this.updateEnvironmentAndLighting(0.016, fx, fy, fz, true);
      this.city.updateDynamic?.(
        0,
        this._elapsed,
        this.atmosphereManager.currentState.dayFactor,
        fx,
        fz,
        fx,
        fz,
      );
      this.renderFrame();
    }
    saveSettings(s);
  }

  /** Spatially-pooled streetlamps, monument floodlights, urban-vs-dark-coast/park contrast & car headlights */
  private syncNightPracticalLights(
    dt: number,
    focusX: number,
    focusY: number,
    focusZ: number,
    immediate = false,
  ) {
    const atm = this.atmosphereManager.currentState;
    const nightWeight = clamp(atm.nightFactor + atm.twilightFactor * 0.45, 0, 1);

    this.postFX.setNightWeight(nightWeight);

    // Update 6 dynamic streetlamp PointLights + 4 monument architectural floodlights
    const urbanFactor = this.nightLighting.update(dt, nightWeight, focusX, focusY, focusZ, immediate);

    // Lift nocturnal hemisphere fill & warm ground bounce ONLY in lit urban streets/plazas
    // while keeping the Ionian coast, beaches, and large unlit green parks authentically dark
    if (nightWeight > 0.01) {
      const urbanNight = nightWeight * urbanFactor;
      this.hemi.intensity += urbanNight * 0.42;
      this.hemi.color.lerp(this._urbanHemiSky, urbanNight * 0.52);
      this.hemi.groundColor.lerp(this._urbanHemiGround, urbanNight * 0.78);
      this.renderer.toneMappingExposure += urbanNight * 0.12;
    }

    // Broad warm Sicilian urban street canopy bounce (permanently visible=true; intensity=0 when off to prevent shader recompiles)
    this.cityNightGlow.position.set(focusX, focusY + 14.0, focusZ);
    const nightGlowIntensity = nightWeight * urbanFactor * 24.0;
    this.cityNightGlow.intensity = nightGlowIntensity > 0.08 ? nightGlowIntensity : 0;

    // Real forward headlights when driving a vehicle at dusk or night (permanently visible=true to prevent shader recompiles)
    if (this.held && !this.held.exploded && nightWeight > 0.08) {
      const fx = this.held.forwardX;
      const fz = this.held.forwardZ;
      this.headlightSpot.position.set(this.held.x + fx * 1.9, this.held.y + 1.15, this.held.z + fz * 1.9);
      this.headlightTarget.position.set(this.held.x + fx * 28, this.held.y - 0.4, this.held.z + fz * 28);
      this.headlightTarget.updateMatrixWorld();
      this.headlightSpot.intensity = nightWeight * 28.0;
    } else {
      this.headlightSpot.intensity = 0;
    }
  }

  private rumble(durationMs: number, weak: number, strong: number) {
    this.gamepad?.rumble(durationMs, weak, strong, this.settings.gamepadVibration);
  }

  private usesPointerLock(): boolean {
    if (this.footballMatch) return false;
    return this.activeInput === 'keyboard' && !this.touch?.enabled;
  }

  private currentLocationHint(): string {
    const px = this.held ? this.held.x : this.player.x;
    const pz = this.held ? this.held.z : this.player.z;
    const py = this.held ? this.held.y : this.player.groundY;
    const loc = this.city.getLocationName(px, pz, py);
    if (this.activeInput === 'touch') {
      return `${loc} · Catania`;
    }
    if (this.activeInput === 'gamepad') {
      if (this.held) {
        return `${loc} · Catania — RT gas · LT freno · Stick SX sterza · A freno a mano · Select mappa · R3 visuale · Y scendi`;
      }
      const s = this.settings.cameraMode;
      if (s === 'top') return `${loc} · Catania — Stick SX muovi · Stick DX mira · RT spara · X ricarica · Select mappa · R3 visuale · Y sali`;
      return `${loc} · Catania — Stick SX muovi · Stick DX guarda · RT spara · LT mira · X ricarica · Select mappa · R3 visuale · Y sali`;
    }
    if (this.held) {
      return `${loc} · Catania — W A S D guida · Spazio drift · Shift Nitro · V abitacolo/esterno · B retro · E scendi`;
    }
    const s = this.settings.cameraMode;
    if (s === 'top') return `${loc} · Catania — W A S D muovi · mouse mira · clic spara · R ricarica · V visuale · M mappa · E sali`;
    return `${loc} · Catania — W A S D muovi · mouse guarda · clic sx spara · clic dx mira · R ricarica · V visuale · M mappa · E sali`;
  }

  private defaultHint(): string {
    return this.currentLocationHint();
  }

  private lookSensitivity(): number {
    return CONFIG.shooter.lookSens * this.settings.mouseSensitivity;
  }

  private isLocked() { return document.pointerLockElement === this.renderer.domElement; }

  private requestRawPointerLock() {
    if (this.isLocked()) return;
    const now = performance.now();
    if (now - this.lastPointerLockReqAt < 60) return;
    this.lastPointerLockReqAt = now;
    this.input.requestLock(this.renderer.domElement);
  }

  /** request pointer capture — top-down keeps the cursor; skipped when using touch or gamepad */
  private lockPointer() {
    if (this.waitingForStart || this.paused || this.fullMapOpen || this.gameOver) return;
    if (!this.usesPointerLock()) return;
    if (this.settings.cameraMode === 'top') return; // top-down keeps the cursor
    this.requestRawPointerLock();
  }

  private unlockPointer() {
    if (!document.pointerLockElement) return;
    this.expectLockRelease = true;
    this.wasPointerLocked = false;
    document.exitPointerLock();
  }

  private onPointerLockChange = () => {
    const locked = this.isLocked();
    if (this.expectLockRelease) {
      this.expectLockRelease = false;
      this.wasPointerLocked = locked;
      return;
    }
    if (locked) {
      this.wasPointerLocked = true;
      this.pointerLockBlocked = false;
      return;
    }
    const exitedFromLock = this.wasPointerLocked;
    this.wasPointerLocked = false;
    if (
      exitedFromLock &&
      !this.waitingForStart &&
      !this.paused &&
      !this.fullMapOpen &&
      !this.gameOver &&
      this.settings.cameraMode !== 'top' &&
      this.usesPointerLock()
    ) {
      this.setPaused(true); // Escape exited the pointer lock → pause the game
    }
  };

  private onPointerLockError = () => {
    this.pointerLockBlocked = true;
  };

  private onCaptureKeydown = (e: KeyboardEvent) => {
    if (this.waitingForStart || this.paused || this.fullMapOpen || this.gameOver) return;
    if (e.code === 'KeyM') {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      this.setFullMapOpen(true, false);
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') return; // handled by pause toggle, never by capture
    if (e.code === 'KeyV' && this.usesPointerLock() && this.settings.cameraMode === 'top') {
      // Pressing V in top-down switches into FPS/TPS; lock right inside the user gesture!
      this.requestRawPointerLock();
      return;
    }
    this.lockPointer();
  };

  private onCanvasPointerDown = (e: PointerEvent) => {
    if (this.waitingForStart) return;
    if (e.pointerType === 'touch') return;
    if (this.settings.touchControls === 'auto' && this.touch.enabled) {
      this.touch.setDesktopActive();
    }
    if (this.settings.touchControls !== 'on' && this.activeInput !== 'keyboard') {
      this.activeInput = 'keyboard';
      this.hud.setHint(this.currentLocationHint());
    }
    if (!this.usesPointerLock()) return;
    this.lockPointer();
  };

  private onCanvasClick = () => {
    if (this.waitingForStart) return;
    if (!this.usesPointerLock()) return;
    this.lockPointer();
  };

  private onGameOver() {
    // cursor back for the restart screen
    this.unlockPointer();
  }

  private resetSettings() {
    this.settings = { ...DEFAULT_SETTINGS };
    applyHardwareProfileToSettings(this.settings, this.hardwareProfile, true);
    this.adaptiveQuality.reset();
    this.applySettings();
    this.pauseMenu.setSettings(this.settings);
  }

  private toggleFullscreen() {
    this.sfx.beep();
    const isFs = !!document.fullscreenElement;
    if (!isFs) {
      const el = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      const req = el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.();
      if (req && typeof (req as Promise<void>).catch === 'function') {
        (req as Promise<void>).catch(() => {
          this.hud.showToast('SCHERMO INTERO NON DISPONIBILE');
        });
      } else if (!el.requestFullscreen && !el.webkitRequestFullscreen) {
        this.hud.showToast('SCHERMO INTERO NON SUPPORTATO');
      }
    } else {
      const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> | void };
      const ex = doc.exitFullscreen?.() ?? doc.webkitExitFullscreen?.();
      if (ex && typeof (ex as Promise<void>).catch === 'function') {
        (ex as Promise<void>).catch(() => {});
      }
    }
  }

  private onFullscreenChange = () => {
    const isFs = !!document.fullscreenElement;
    this.settings.fullscreen = isFs;
    saveSettings(this.settings);
    this.pauseMenu.syncFullscreenSwitch(isFs);
  };

  private onVisibilityChange = () => {
    if (document.hidden && !this.waitingForStart && !this.paused && !this.fullMapOpen) this.setPaused(true);
  };

  /** Open or close the full-screen interactive Catania Map popup (pauses simulation cleanly). */
  private setFullMapOpen(open: boolean, lockPointerOnClose = false) {
    if ((this.gameOver || this.footballMatch) && open) return;
    if (this.fullMapOpen === open) return;
    if (open && this.paused) {
      this.setPaused(false, false);
    }
    this.fullMapOpen = open;
    if (open) {
      this.hitStopRemaining = 0;
      this.hitStopScale = 1;
      this.unlockPointer();
      this.input.enabled = false;
      this.input.clear();
      this.gamepad.stopRumble();
      this.sfx.beep();
      this.sfx.suspend();
      this.dirtyPausedFrame = true;
      this.hud.setCrosshair(0, 0, false);
      this.hud.setLockHint(false);

      // Refresh district list once streamer has loaded manifest districts
      const districts = this.city.streamer?.getDistricts() ?? [];
      if (districts.length > 0 && !this.mapDistrictsMerged) {
        this.mapDistrictsMerged = true;
        this.mapPlaces = buildCataniaPlaceCatalog(districts);
      }
      const px = this.held ? this.held.x : this.player.x;
      const pz = this.held ? this.held.z : this.player.z;
      const py = this.held ? this.held.y : this.player.groundY;
      const heading = this.held ? this.held.heading : this.player.heading;
      const streetName = this.city.getLocationName(px, pz, py);
      this.cachedLocationName = streetName;

      updateCataniaMapSnapshot({
        open: true,
        places: this.mapPlaces,
        cityData: this.minimapCityData,
        player: {
          x: px,
          z: pz,
          heading,
          camYaw: this.rig.yaw,
          inVehicle: !!this.held,
          streetName,
          wantedLevel: this.wanted.level,
        },
        police: this.police.live.filter((c) => !c.exploded).map((c) => ({ x: c.x, z: c.z })),
        officers: this.police.officers.filter((o) => o.alive).map((o) => ({ x: o.x, z: o.z })),
        ambulances: this.emergency.activeCars.filter((c) => !c.exploded).map((c) => ({ x: c.x, z: c.z })),
        enemies: this.gangs
          .filter((g) => g.alive)
          .map((g) => ({ x: g.x, z: g.z, combat: g.combatState === 'combat' || g.combatState === 'alert' })),
      });
      this.publishFpsHud(true);
      this.publishDrivingHud(true);
    } else {
      cataniaMapGamepadBridge.panX = 0;
      cataniaMapGamepadBridge.panY = 0;
      cataniaMapGamepadBridge.zoomDelta = 0;
      updateCataniaMapSnapshot({ open: false });
      this.input.enabled = true;
      this.input.clear();
      this.clock.last = performance.now();
      this.lastExternalFrameAt = this.clock.last;
      this.adaptiveWarmupFrames = 4;
      this.sfx.resume();
      this.sfx.beep();
      if (lockPointerOnClose) this.lockPointer();
      this.publishFpsHud(true);
      this.publishDrivingHud(true);
    }
  }

  /** Fast-travel the player (or occupied vehicle) to safe ground coordinates from the full-screen map. */
  private teleportPlayerTo(x: number, z: number, label?: string) {
    const gy = this.city.getGroundHeight(x, z);
    if (this.held) {
      this.held.x = x;
      this.held.z = z;
      this.held.speed = 0;
      this.held.setGroundY(gy);
    } else {
      this.fpsMovement.y = 0;
      this.fpsMovement.vy = 0;
      this.fpsMovement.grounded = true;
      this.player.place(x, z, this.player.heading, gy);
    }
    this.rig.snapTo(x, z, gy);
    this.city.streamer?.update(x, z);
    this.lastLocX = Number.NaN;
    this.lastLocZ = Number.NaN;
    const dest = label || this.city.getLocationName(x, z, gy);
    this.cachedLocationName = dest;
    this.hud.setHint(this.currentLocationHint());
    this.hud.updateMinimap({
      x,
      z,
      heading: this.held ? this.held.heading : this.player.heading,
      camYaw: this.rig.yaw,
      streetName: dest,
      wantedLevel: this.wanted.level,
      police: this.police.livePolizia.filter((c) => !c.exploded).map((c) => ({ x: c.x, z: c.z })),
      carabinieri: this.police.liveCarabinieri.filter((c) => !c.exploded).map((c) => ({ x: c.x, z: c.z })),
      officers: this.police.officers.filter((o) => o.alive).map((o) => ({ x: o.x, z: o.z })),
      ambulances: this.emergency.activeCars.filter((c) => !c.exploded).map((c) => ({ x: c.x, z: c.z })),
      firetrucks: this.fireDept.activeCars.filter((c) => !c.exploded).map((c) => ({ x: c.x, z: c.z })),
      enemies: [],
      objective: null,
    });
    this.setFullMapOpen(false, false);
    this.hud.showToast(`TELETRASPORTO · ${dest.toUpperCase()}`);
    this.renderFrame();
  }

  /** open/close the pause menu — freezes the world, suspends audio, drops stale input */
  private setPaused(v: boolean, lockPointerOnResume = true) {
    if (v && this.fullMapOpen) {
      this.setFullMapOpen(false, false);
    }
    if (this.paused === v) {
      if (!v) this.pauseMenu.hide();
      return;
    }
    this.paused = v;
    if (v) {
      this.hitStopRemaining = 0;
      this.hitStopScale = 1;
      this.unlockPointer();
      this.input.enabled = false;
      this.input.clear();
      this.gamepad.stopRumble();
      this.sfx.suspend();
      this.dirtyPausedFrame = true;
      this.hud.setCrosshair(0, 0, false);
      this.hud.setLockHint(false);
      this.pauseMenu.setSettings({ ...this.settings });
      this.pauseMenu.setRunStats({
        cash: this.cash,
        wanted: this.wanted.level,
        cameraMode: this.settings.cameraMode,
      });
      this.pauseMenu.setEnvironmentSummary(this.currentEnv);
      this.pauseMenu.show();
      window.addEventListener('keydown', this.onPauseKeydown);
    } else {
      window.removeEventListener('keydown', this.onPauseKeydown);
      this.pauseMenu.hide();
      this.input.enabled = true;
      this.input.clear();
      this.clock.last = performance.now();
      this.lastExternalFrameAt = this.clock.last;
      this.adaptiveWarmupFrames = 4;
      this.sfx.resume();
      if (lockPointerOnResume) this.lockPointer();
    }
    if (this.footballMatch) {
      if (v) this.sfx.updateStadiumCrowd(false);
      this.publishFootballHud(true);
    }
    this.publishFpsHud(true);
    this.publishDrivingHud(true);
  }

  /** Escape / P closes the pause menu; M transitions directly to the full-screen Catania map */
  private onPauseKeydown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      this.setPaused(false);
    } else if (e.code === 'KeyM') {
      e.preventDefault();
      this.setPaused(false, false);
      this.setFullMapOpen(true, false);
    }
  };

  private onResize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    const pr = computeEffectivePixelRatio(this.settings, this.isSoftwareGl, this.adaptiveQuality.scaleMultiplier);
    if (this.onPixelRatioChange) {
      this.onPixelRatioChange(pr);
    } else if (!this.externalLoop) {
      this.renderer.setPixelRatio(pr);
      this.renderer.setSize(w, h);
    }
    this.rig.resize(w / h);
    this.postFX.setSize(w, h, pr);
    this.csmManager.onCameraProjectionChanged();
    this.dirtyPausedFrame = true;
  };

  private rayCylinderT(
    ox: number, oy: number, oz: number,
    dx: number, dy: number, dz: number,
    cx: number, cz: number, yMin: number, yMax: number,
    r: number, tMin: number, tMax: number
  ): number | null {
    const fx = ox - cx, fz = oz - cz;
    const a = dx * dx + dz * dz;
    if (a < 1e-8) {
      if (fx * fx + fz * fz > r * r) return null;
      if (Math.abs(dy) < 1e-8) return oy >= yMin && oy <= yMax ? tMin : null;
      const ty1 = (yMin - oy) / dy;
      const ty2 = (yMax - oy) / dy;
      const tEnter = Math.max(tMin, Math.min(ty1, ty2));
      const tExit = Math.min(tMax, Math.max(ty1, ty2));
      return tEnter <= tExit ? tEnter : null;
    }
    const b = 2 * (fx * dx + fz * dz);
    const c = fx * fx + fz * fz - r * r;
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const sqrtD = Math.sqrt(disc);
    const t0 = (-b - sqrtD) / (2 * a);
    const t1 = (-b + sqrtD) / (2 * a);
    if (t0 > tMax || t1 < tMin) return null;
    const tCheck = t0 >= tMin ? t0 : tMin;
    if (tCheck > t1) return null;
    const hy = oy + dy * tCheck;
    if (hy >= yMin && hy <= yMax) return tCheck;
    if (Math.abs(dy) > 1e-6) {
      const tCap = dy < 0 ? (yMax - oy) / dy : (yMin - oy) / dy;
      if (tCap >= Math.max(tMin, t0) && tCap <= Math.min(tMax, t1)) return tCap;
    }
    return null;
  }

  private rayColliderT(
    ox: number, oy: number, oz: number,
    dx: number, dy: number, dz: number,
    b: OrientedAABB,
    tMinInit: number, tMaxInit: number
  ): number | null {
    let tMin = tMinInit, tMax = tMaxInit;
    if (Math.abs(dy) < 1e-8) {
      if (oy < 0 || oy > 45) return null;
    } else {
      let t1 = (0 - oy) / dy;
      let t2 = (45 - oy) / dy;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return null;
    }
    return rayIntersectColliderXZ(ox, oz, dx, dz, b, tMin, tMax);
  }

  /** crosshair/cursor → 3D target (full 3D cylinder/wall raycast in shooter modes) */
  private updateAim(playerGroundY = 0) {
    const w = window.innerWidth, h = window.innerHeight;
    const locked = this.isLocked();
    const shooter = !this.held && !this.gameOver && this.settings.cameraMode !== 'top';

    if (!shooter && !this.usesPointerLock()) {
      this.aimHasTarget = false;
      const aimY = playerGroundY + 0.9;
      const gpStickLen = Math.hypot(this.gpFrame.lookX, this.gpFrame.lookY);
      if (this.activeInput === 'gamepad' && gpStickLen > 0.15) {
        this.aimPoint.set(
          this.player.x + (this.gpFrame.lookX / gpStickLen) * 18,
          aimY,
          this.player.z + (this.gpFrame.lookY / gpStickLen) * 18
        );
      } else {
        const heading =
          Math.hypot(this.player.vX, this.player.vZ) > 0.45
            ? Math.atan2(this.player.vX, this.player.vZ)
            : this.player.heading;
        this.aimPoint.set(
          this.player.x + Math.sin(heading) * 14,
          aimY,
          this.player.z + Math.cos(heading) * 14
        );
      }
      return;
    }

    // In third/first person, camera rotates with mouse even before lock -> aim stays centered
    if (locked || shooter) {
      this._aimNdc.set(0, 0);
    } else {
      this._aimNdc.set((this.input.mouseX / w) * 2 - 1, -(this.input.mouseY / h) * 2 + 1);
    }
    this.raycaster.setFromCamera(this._aimNdc, this.rig.camera);

    if (!shooter) {
      this.aimHasTarget = false;
      this.groundPlane.constant = -(playerGroundY + 0.9);
      if (this.raycaster.ray.intersectPlane(this.groundPlane, this._aimHit)) {
        this.aimPoint.copy(this._aimHit);
      } else {
        this.aimPoint.copy(this.raycaster.ray.at(70, this._aimSky));
      }
      return;
    }

    const ro = this.raycaster.ray.origin;
    const rd = this.raycaster.ray.direction;
    const minT = this.settings.cameraMode === 'third' ? 2.2 : 0.4;
    let bestT = CONFIG.combat.maxRange + (this.settings.cameraMode === 'third' ? 4.5 : 0);
    let hostile = false;
    const figR = CONFIG.combat.figureHitR;

    for (let i = 0; i < this.gangs.length; i++) {
      const m = this.gangs[i];
      if (!m.alive) continue;
      const gy = m.pos3.y;
      const t = this.rayCylinderT(ro.x, ro.y, ro.z, rd.x, rd.y, rd.z, m.x, m.z, gy, gy + 1.72, figR, minT, bestT);
      if (t !== null && t < bestT) { bestT = t; hostile = true; }
    }
    for (let i = 0; i < this.police.officers.length; i++) {
      const o = this.police.officers[i];
      if (!o.alive) continue;
      const gy = o.pos3.y;
      const t = this.rayCylinderT(ro.x, ro.y, ro.z, rd.x, rd.y, rd.z, o.x, o.z, gy, gy + 1.72, figR, minT, bestT);
      if (t !== null && t < bestT) { bestT = t; hostile = true; }
    }
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isDown || p.state === 'fall' || p.state === 'rest') continue;
      const gy = p.pos3.y;
      const t = this.rayCylinderT(ro.x, ro.y, ro.z, rd.x, rd.y, rd.z, p.x, p.z, gy, gy + 1.62, figR * 0.9, minT, bestT);
      if (t !== null && t < bestT) { bestT = t; hostile = false; }
    }
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      if (!a.alive || !a.group.visible) continue;
      const gy = a.pos3.y;
      const t = this.rayCylinderT(ro.x, ro.y, ro.z, rd.x, rd.y, rd.z, a.x, a.z, gy - 0.05, gy + a.hitHeight, a.hitRadius, minT, bestT);
      if (t !== null && t < bestT) { bestT = t; hostile = false; }
    }
    for (let i = 0; i < this.police.live.length; i++) {
      const c = this.police.live[i];
      if (c.exploded) continue;
      const t = this.rayCylinderT(ro.x, ro.y, ro.z, rd.x, rd.y, rd.z, c.x, c.z, c.y, c.y + 2.0, CONFIG.combat.carHitR, minT, bestT);
      if (t !== null && t < bestT) { bestT = t; hostile = true; }
    }
    const scanAimCarList = (list: ArcadeCar[]) => {
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (!c.group.visible) continue;
        const t = this.rayCylinderT(ro.x, ro.y, ro.z, rd.x, rd.y, rd.z, c.x, c.z, c.y, c.y + 2.1, Math.max(CONFIG.combat.carHitR, c.bodyRadius), minT, bestT);
        if (t !== null && t < bestT) { bestT = t; hostile = !c.exploded && c.onFire; }
      }
    };
    scanAimCarList(this.traffic.cars);
    scanAimCarList(this.cars);
    scanAimCarList(this.emergency.activeCars);
    scanAimCarList(this.fireDept.activeCars);
    getColliderGrid(this.city.colliders).forEachAlongRayXZ(
      ro.x,
      ro.z,
      rd.x,
      rd.z,
      minT,
      bestT,
      (col) => {
        const t = this.rayColliderT(ro.x, ro.y, ro.z, rd.x, rd.y, rd.z, col, minT, bestT);
        if (t !== null && t < bestT) { bestT = t; hostile = false; }
      },
    );
    getCircleGrid(this.city.circles).forEachAlongRayXZ(
      ro.x,
      ro.z,
      rd.x,
      rd.z,
      minT,
      bestT,
      (cir) => {
        const cy = this.city.getGroundHeight(cir.x, cir.z);
        const t = this.rayCylinderT(ro.x, ro.y, ro.z, rd.x, rd.y, rd.z, cir.x, cir.z, cy - 0.1, cy + 4.4, cir.r, minT, bestT);
        if (t !== null && t < bestT) { bestT = t; hostile = false; }
      },
    );
    this.groundPlane.constant = -playerGroundY;
    if (this.raycaster.ray.intersectPlane(this.groundPlane, this._aimHit)) {
      const tPlane = ro.distanceTo(this._aimHit);
      if (tPlane >= minT && tPlane < bestT) {
        bestT = tPlane;
        hostile = false;
      }
    }

    this.raycaster.ray.at(bestT, this.aimPoint);
    this.aimHasTarget = hostile;
  }

  /** local city collision circles + nearby cars as solid circle pairs (O(1) spatial query) */
  private playerBlockingCircles() {
    const out = this._blockingCircles;
    out.length = 0;
    const px = this.player.x;
    const pz = this.player.z;
    const queryR = 10;
    getCircleGrid(this.city.circles).forEachInAABB(
      px - queryR,
      px + queryR,
      pz - queryR,
      pz + queryR,
      (c) => { out.push(c); },
    );
    const carRangeSq = 18 * 18;
    const pushCars = (list: ArcadeCar[]) => {
      for (let i = 0; i < list.length; i++) {
        const car = list[i];
        if (car === this.held || !car.group.visible || (car as any)._dormant) continue;
        const dx = car.x - px, dz = car.z - pz;
        if (dx * dx + dz * dz > carRangeSq) continue;
        const cc = car.collisionCircles;
        for (let j = 0; j < cc.length; j++) out.push(cc[j]);
      }
    };
    pushCars(this.cars);
    pushCars(this.traffic.cars);
    pushCars(this.police.live);
    pushCars(this.emergency.activeCars);
    pushCars(this.fireDept.activeCars);
    return out;
  }

  private nearestCar(maxDist: number): ArcadeCar | null {
    const edgeLimit = Math.max(1.8, maxDist - 1.0);
    let best: ArcadeCar | null = null;
    let bestD = edgeLimit;
    const scan = (list: ArcadeCar[]) => {
      for (let i = 0; i < list.length; i++) {
        const car = list[i];
        if (car.controlled || car.exploded) continue; // wrecks can't be driven
        const d = car.boardingDistTo(this.player.x, this.player.z);
        if (d < bestD) { best = car; bestD = d; }
      }
    };
    scan(this.cars);
    scan(this.traffic.cars);
    scan(this.emergency.activeCars);
    scan(this.fireDept.activeCars);
    return best;
  }

  private handleInteraction() {
    if (this.gameOver) {
      this.canBoardVehicle = false;
      return;
    }
    const wantInteract =
      this.input.pressed('KeyE') ||
      this.gpFrame.interactPressed ||
      this.touchFrame.interactPressed;

    if (!this.held) {
      const car = this.exitCooldown > 0 ? null : this.nearestCar(CONFIG.player.interactDist);
      this.canBoardVehicle = !!car;
      if (wantInteract && this.exitCooldown <= 0) {
        if (car) {
          // If commandeering a live traffic vehicle, transfer it to player-owned parked list
          if (this.traffic.removeCar(car) && !this.cars.includes(car)) {
            this.cars.push(car);
          }
          this.held = car;
          this.canBoardVehicle = false;
          if (typeof document !== 'undefined') {
            document.body.classList.add('in-vehicle');
          }
          car.enter();
          car.justExitedAt = -10;
          car.setCockpitView(this.settings.cameraMode === 'first');
          this.publishDrivingHud(true);
          this.rig.resetVehicleLook(car.heading);
          this.input.drainLook();
          this.player.group.visible = false;
          this.player.setGunVisible(false);
          this.hud.setHint(this.currentLocationHint());
          if (this.settings.cameraMode !== 'top') {
            this.lockPointer();
          } else if (this.isLocked()) {
            this.unlockPointer();
          }
          // crime: entering a car — worse if the car is Polizia, Carabinieri 112, 118 ambulance, or 115 fire engine
          if (car.type === 'police') {
            this.wanted.crime(2);
            this.hud.showToast('FURTO AUTO DELLA POLIZIA · +2 STELLE');
            this.sfx.beep();
          } else if (car.type === 'carabinieri') {
            this.wanted.crime(2);
            this.hud.showToast('FURTO GAZZELLA CARABINIERI · +2 STELLE');
            this.sfx.beep();
          } else if (car.type === 'ambulance') {
            this.wanted.crime(2);
            this.hud.showToast('FURTO AMBULANZA 118 · +2 STELLE');
            this.sfx.beep();
          } else if (car.type === 'firetruck') {
            this.wanted.crime(2);
            this.hud.showToast('FURTO MEZZO VIGILI DEL FUOCO 115 · +2 STELLE');
            this.sfx.beep();
          } else {
            this.wanted.crime(1);
          }
          this.hud.setWanted(this.wanted.level);
          this.police.setActiveCount(this.wanted.targetPoliceCount, this.wanted.level);
          if (this.wanted.level >= 1 && this.sirenLevel === 0) this.sfx.sirenStart();
          this.sirenLevel = this.wanted.level;
          return;
        }
      }
      if (car) {
        const vehicleLabels: Record<string, string> = {
          taxi: 'TAXI',
          sedan: 'BERLINA',
          sports: 'SPORTIVA',
          gtr: 'NISSAN GT-R',
          lambo: 'LAMBORGHINI AVENTADOR',
          police: 'AUTO DELLA POLIZIA',
          carabinieri: 'GAZZELLA CARABINIERI 112',
          ambulance: 'AMBULANZA 118',
          firetruck: 'AUTOPOMPA VIGILI DEL FUOCO 115',
          garbage: 'COMPATTATORE RIFIUTI',
          bus: 'AUTOBUS',
          truck: 'CAMION',
          van: 'FURGONE',
          motorcycle: 'MOTO',
          scooter: 'VESPA',
        };
        const label =
          car.type === 'sedan' && car.glbModelKey === 'bmw'
            ? 'BMW CABRIO'
            : car.type === 'sedan' && car.glbModelKey === 'chevrolet'
              ? 'CHEVROLET'
              : (vehicleLabels[car.type] ?? car.type.toUpperCase());
        if (this.touch.visible) {
          this.hud.setPrompt(`TOCCA SALI · ${label}`);
        } else {
          const badge = this.activeInput === 'gamepad' ? 'Y' : 'E';
          this.hud.setPrompt(`<span class="key">${badge}</span> SALI SU ${label}`);
        }
      } else if (isPointInsideMassiminoStadium(this.player.x, this.player.z)) {
        this.canBoardVehicle = true;
        if (wantInteract && this.exitCooldown <= 0) {
          this.startFootballMatch();
          return;
        }
        const liveLabel = this.ambientFootballMatch
          ? 'SCENDI IN CAMPO · PARTITA CATANIA FC'
          : 'GIOCA PARTITA · CATANIA FC (3 MIN)';
        if (this.touch.visible) {
          this.hud.setPrompt(`TOCCA SALI · ${liveLabel}`);
        } else {
          const badge = this.activeInput === 'gamepad' ? 'Y' : 'E';
          this.hud.setPrompt(`<span class="key">${badge}</span> ${liveLabel}`);
        }
      } else {
        this.hud.setPrompt(null);
      }
      this.hud.setVehiclePrompt(null);
    } else {
      this.canBoardVehicle = false;
      this.hud.setPrompt(null);
      if (this.touch.visible) {
        this.hud.setVehiclePrompt(null);
      } else {
        const badge = this.activeInput === 'gamepad' ? 'Y' : 'E';
        this.hud.setVehiclePrompt(`<span class="key">${badge}</span> ESCI DAL VEICOLO`);
      }
      if (wantInteract) {
        const car = this.held;
        const fx = car.forwardX, fz = car.forwardZ;
        const sideOffset = car.bodyRadius + 1.05;
        const fwdOffset = car.type === 'bus' || car.type === 'truck' ? 1.5 : -2.4;
        const rawX = car.x + fx * fwdOffset + car.sideX * sideOffset;
        const rawZ = car.z + fz * fwdOffset + car.sideZ * sideOffset;
        this.held = null;
        if (typeof document !== 'undefined') {
          document.body.classList.remove('in-vehicle');
        }
        car.exit();
        const safe = this.resolvePointVsObstacles(rawX, rawZ, CONFIG.player.radius, true);
        const px = safe.x, pz = safe.z;
        this.player.place(px, pz, car.heading, this.city.getGroundHeight(px, pz, car.y));
        this.player.setSpeedFromImpulse(-fx * 1.5, -fz * 1.5);
        this.player.group.visible = true;
        this.exitCooldown = 0.6;
        this.hud.setSpeed(0, false);
        this.hud.setCarHealth(1, false);
        this.hud.setPrompt(null);
        this.hud.setVehiclePrompt(null);
        this.sfx.updateVehicleDriveAudio(false);
        resetDrivingHudSnapshot();
        this.driftBankFlash = 0;
        this.input.drainLook();
        // pointer capture is back for on-foot shooter modes (top-down keeps the cursor)
        const mode = this.settings.cameraMode;
        if (mode === 'top') {
          if (this.isLocked()) this.unlockPointer();
        } else {
          this.rig.yaw = car.heading + Math.PI;
          this.rig.pitch = -0.10;
          this.lockPointer();
        }
        this.hud.setHint(this.defaultHint());
        return;
      }
    }
  }

  private exitCooldown = 0;

  private triggerHitStop(durationSec = 0.055, slowScale = 0.12) {
    if (this.hitStopRemaining > 0) return;
    this.hitStopRemaining = durationSec;
    this.hitStopScale = slowScale;
  }

  private tick(dt: number, unscaledDt: number = dt) {
    this.frameCount++;
    this.exitCooldown = Math.max(0, this.exitCooldown - dt);

    if (this.footballMatch && this.footballScene) {
      this.tickFootballMatch(dt);
      return;
    }

    this.checkGameOverRestart();
    // camera mode toggle — V / Gamepad R3 / Touch Visuale (toggles 1st ↔ 3rd person tailored for FPS/TPS!)
    if (!this.gameOver && (this.input.pressed('KeyV') || this.gpFrame.cameraPressed || this.touchFrame.cameraPressed)) {
      const next: GameSettings['cameraMode'] =
        this.settings.cameraMode === 'first' ? 'third' : 'first';
      this.settings.cameraMode = next;
      this.input.drainLook();
      if (this.held) {
        this.rig.resetVehicleLook(this.held.heading);
      } else {
        // Keep exact look direction when switching between 1st & 3rd person (no snap spin)
        if (this.rig.mode === 'top') {
          this.rig.yaw = this.player.heading + Math.PI;
          this.rig.pitch = -0.06;
        }
      }
      this.applySettings();
      if (this.held) {
        this.held.setCockpitView(next === 'first');
      }
      const wantsLock = this.usesPointerLock();
      if (wantsLock && !this.isLocked()) this.lockPointer();
      const labels = {
        top: "VISUALE DALL'ALTO",
        third: 'VISUALE IN TERZA PERSONA',
        first: 'VISUALE IN PRIMA PERSONA',
      } as const;
      this.hud.showToast(labels[next]);
      this.hud.setHint(this.defaultHint());
      this.sfx.beep();
      this.hudDirty = true;
    }
    if (this.gameOver) {
      this.arrow.group.visible = false;
    }
    const onFoot = !this.held && !this.gameOver;

    // shooter/vehicle framing + first-person visibility
    this.rig.mode = this.settings.cameraMode;
    const isFirstPerson = onFoot && this.settings.cameraMode === 'first';
    const isShooter = onFoot && this.settings.cameraMode !== 'top';
    const aiming = onFoot && isShooter && (this.input.rightMouseDown || this.gpFrame.aim || this.touchFrame.aim);
    this.player.setBodyVisible(!isFirstPerson);
    if (!this.player.useExternalFpViewmodel) {
      if (isFirstPerson && !this.gunOnCamera) {
        this.player.attachGunToCamera(this.rig.camera);
        this.gunOnCamera = true;
      } else if (!isFirstPerson && this.gunOnCamera) {
        this.player.attachGunToBody();
        this.gunOnCamera = false;
      }
    } else if (this.gunOnCamera) {
      this.player.attachGunToBody();
      this.gunOnCamera = false;
    }
    if (this.held) {
      this.held.setCockpitView(this.settings.cameraMode === 'first');
    }

    // Strict camera-look arbitration: mouse ALWAYS has priority over gamepad & touch
    const mouseLook = this.input.drainLook();
    const touchLook = this.touch.drainLook();
    const hasMouseLook = mouseLook.dx !== 0 || mouseLook.dy !== 0;
    const mousePriority = hasMouseLook || this.input.isMousePriorityActive();

    let totalLookDX = 0;
    let totalLookDY = 0;
    if (mousePriority) {
      totalLookDX = mouseLook.dx;
      totalLookDY = mouseLook.dy;
    } else if (this.activeInput === 'touch') {
      totalLookDX = touchLook.dx;
      totalLookDY = touchLook.dy;
    } else if (this.activeInput === 'gamepad' && this.gpFrame.connected) {
      totalLookDX = this.gpFrame.lookX * dt * 640;
      totalLookDY = this.gpFrame.lookY * dt * 440;
    }

    const lookActive = !this.gameOver && this.settings.cameraMode !== 'top' && (!!this.held || isShooter);
    if (lookActive && (totalLookDX !== 0 || totalLookDY !== 0)) {
      this.rig.addLook(
        totalLookDX,
        totalLookDY,
        this.lookSensitivity() * (aiming ? CONFIG.shooter.adsSensMul : 1),
        !!this.held
      );
    }

    // aim
    const playerGroundY = this.city.getGroundHeight(this.player.x, this.player.z, this.player.groundY);
    this.updateAim(playerGroundY);

    // shooter modes: movement + facing follow the camera (W = toward the crosshair)
    if (isShooter) {
      this.player.setCameraRelative(this.rig.yaw);
      this.player.setHeadingOverride(this.rig.yaw + Math.PI);
      this.player.setAimPitch(this.rig.pitch);
    } else {
      this.player.setCameraRelative(null);
      this.player.setHeadingOverride(null);
      this.player.setAimPitch(0);
    }

    // player or car control (frozen while dead)
    this.driftBankFlash = Math.max(0, this.driftBankFlash - dt * 0.72);
    this.nearMissCooldown = Math.max(0, this.nearMissCooldown - dt);

    if (!this.gameOver && this.held) {
      const car = this.held;
      const fwd = this.input.down('KeyW') || this.input.down('ArrowUp');
      const rev = this.input.down('KeyS') || this.input.down('ArrowDown');
      const left = this.input.down('KeyA') || this.input.down('ArrowLeft');
      const right = this.input.down('KeyD') || this.input.down('ArrowRight');
      const kbThrottle = (fwd ? 1 : 0) - (rev ? 1 : 0);
      const gpThrottle = this.gpFrame.throttle - this.gpFrame.brake;
      const touchThrottle = this.touchFrame.throttle - this.touchFrame.brake;
      this._carInput.throttle = clamp(kbThrottle + gpThrottle + touchThrottle, -1, 1);
      this._carInput.steer = clamp(((right ? 1 : 0) - (left ? 1 : 0)) + this.gpFrame.steer + this.touchFrame.steer, -1, 1);
      this._carInput.handbrake = this.input.down('Space') || this.gpFrame.handbrake || this.touchFrame.handbrake;
      this._carInput.boost =
        this.input.down('ShiftLeft') ||
        this.input.down('ShiftRight') ||
        this.gpFrame.sprint ||
        this.touchFrame.boost ||
        this.touchFrame.sprint;
      car.update(
        dt,
        this._carInput,
        this._worldInfo,
        this.city.getGroundHeight(car.x, car.z, car.y),
        this.city.getGroundHeight,
      );

      // Bank completed drift combos cleanly into player cash
      if (car.lastBankedDriftScore > 0) {
        this.lastDriftBankValue = car.lastBankedDriftScore;
        this.driftBankFlash = 1.0;
        const cashBonus = Math.min(450, Math.max(15, Math.round(car.lastBankedDriftScore * 0.08)));
        this.cash += cashBonus;
        this.hud.setCash(this.cash, this.comboMult);
      }

      // NFS Near-Miss NOS recharge when blasting past traffic without hitting them
      // (All vehicle-vs-vehicle collisions including player vs traffic/parked/police/118/115/wrecks
      // are resolved in TrafficDirector's unified spatial-hashed pass below.)
      if (car.impactImpulse < 1.5 && this.nearMissCooldown <= 0 && car.speedAbs > 17.5) {
        for (let i = 0; i < this.traffic.cars.length; i++) {
          const tc = this.traffic.cars[i];
          if (tc === car || tc.exploded) continue;
          const dx = tc.x - car.x;
          const dz = tc.z - car.z;
          const d2 = dx * dx + dz * dz;
          const minR = car.bodyRadius + tc.bodyRadius + 0.35;
          const maxR = minR + 2.35;
          if (d2 > minR * minR && d2 < maxR * maxR) {
            if (car.registerNearMiss() > 0) {
              this.nearMissCooldown = 1.35;
              this.sfx.beep();
              break;
            }
          }
        }
      }

      // impact feedback
      if (car.impactImpulse > 4.5) {
        this.rig.addShake(Math.min(1.1, car.impactImpulse * 0.045));
        this.rumble(120, 0.38, Math.min(0.85, car.impactImpulse * 0.07));
      }
      if (car.impactImpulse > 6.2) {
        const massMul = Math.max(0.45, 1 / Math.sqrt(Math.max(0.35, car.mass)));
        const dmg = Math.min(24, (car.impactImpulse - 6.2) * 2.0 * massMul);
        if (car.addDamage(dmg)) this.onExplode(car);
      }

      // Hide legacy plain speedo/health bar while driving (superseded by rich NfsDrivingHud)
      this.hud.setCarHealth(1, false);
      this.hud.setSpeed(0, false);

      // Procedural NFS vehicle engine, turbo, tire screech & NOS audio (strictly while driving)
      const isMoto = car.type === 'motorcycle' || car.type === 'scooter';
      const isHeavy =
        car.type === 'bus' ||
        car.type === 'truck' ||
        car.type === 'van' ||
        car.type === 'ambulance' ||
        car.type === 'firetruck' ||
        car.type === 'garbage';
      this.sfx.updateVehicleDriveAudio(true, {
        rpmNorm: car.nfs.rpmNorm,
        throttle: this._carInput.throttle,
        speedNorm: clamp(car.speedAbs / 55, 0, 1.2),
        driftIntensity: car.nfs.driftIntensity,
        nosActive: car.nfs.nosActive,
        justShifted: car.nfs.justShifted,
        isMoto,
        isHeavy,
        inCockpit: this.settings.cameraMode === 'first',
      });

      this.updateCarFx(dt, car);
    } else if (!this.gameOver) {
      this.sfx.updateVehicleDriveAudio(false);
      resetDrivingHudSnapshot();
      // Halo Classic jump (Space) + crouch (Ctrl hold / C toggle)
      const wantSprint =
        !aiming &&
        (this.input.down('ShiftLeft') ||
          this.input.down('ShiftRight') ||
          this.gpFrame.sprint ||
          this.touchFrame.sprint);
      const moveRes = stepFpsMovement(this.fpsMovement, dt, {
        jumpPressed: this.input.pressed('Space'),
        jumpHeld: this.input.down('Space'),
        crouchHold: this.input.down('ControlLeft') || this.input.down('ControlRight'),
        crouchTogglePressed: this.input.pressed('KeyC'),
        sprinting: wantSprint,
      });
      if (moveRes.justJumped) {
        this.hudDirty = true;
      }
      if (moveRes.justLanded && moveRes.landImpulse > 0.22) {
        this.rig.addShake(moveRes.landImpulse * 0.14);
      }

      this._playerInput.up = this.input.down('KeyW') || this.input.down('ArrowUp');
      this._playerInput.down = this.input.down('KeyS') || this.input.down('ArrowDown');
      this._playerInput.left = this.input.down('KeyA') || this.input.down('ArrowLeft');
      this._playerInput.right = this.input.down('KeyD') || this.input.down('ArrowRight');
      this._playerInput.sprint = !this.fpsMovement.crouching && wantSprint;
      this._playerInput.axisX = clamp(this.gpFrame.moveX + this.touchFrame.moveX, -1, 1);
      this._playerInput.axisY = clamp(this.gpFrame.moveY + this.touchFrame.moveY, -1, 1);
      this._playerInput.jumpY = this.fpsMovement.y;
      this._playerInput.crouchAlpha = this.fpsMovement.crouchAlpha;
      this._playerInput.airborne = !this.fpsMovement.grounded;
      this._playerInput.speedMultiplier = getMovementSpeedMultiplier(this.fpsMovement);
      this._worldInfo.circles = this.playerBlockingCircles();
      this.player.update(dt, this._playerInput, this._worldInfo, this.aimPoint.x, this.aimPoint.z, playerGroundY);
      this._worldInfo.circles = this.city.circles;

      this.hud.setSpeed(0, false);
      this.lastSkidX = this.player.x; this.lastSkidZ = this.player.z;
    }

    // interaction (entering/exiting)
    this.handleInteraction();
    if (this.footballMatch && this.footballScene) {
      this.footballScene.updateCamera(this.rig.camera, this.footballMatch, 0.016);
      fpsWeaponViewState.visible = false;
      this.renderFrame();
      this.input.frameEnd();
      return;
    }
    this.touch.setContext({
      inVehicle: !!this.held,
      inFootballMatch: false,
      canBoard: this.canBoardVehicle,
      cameraMode: this.settings.cameraMode,
      paused: this.paused,
      gameOver: this.gameOver,
      nosRatio: this.held ? this.held.nfs.nos / 100 : 0,
      nosActive: this.held ? this.held.nfs.nosActive : false,
    });

    // ————— Step 4 & FPS systems —————
    this.updateCombat(dt, onFoot, aiming);

    // Health regeneration after taking cover + directional red damage glow decay
    const inCoverNow = onFoot && (this.fpsMovement.crouching || this.fpsHealth.timeSinceDamage >= 2.2);
    if (!this.gameOver) {
      stepHealthRegen(this.fpsHealth, dt, inCoverNow);
    }
    const dmgFocusX = this.held ? this.held.x : this.player.x;
    const dmgFocusZ = this.held ? this.held.z : this.player.z;
    stepDamageIndicators(this.fpsDamage, dt, dmgFocusX, dmgFocusZ, this.rig.yaw);
    this.hitmarkerAlpha = Math.max(0, this.hitmarkerAlpha - dt * 4.4);
    this.muzzleFlashT = Math.max(0, this.muzzleFlashT - dt);

    // Push 60Hz mutable viewmodel state for R3F WeaponViewmodel (or fallback local FP viewmodel)
    const activeSlot = getActiveSlot(this.fpsWeapons);
    const activeSpec = getActiveSpec(this.fpsWeapons);
    const reloadPct = getReloadProgress(this.fpsWeapons);
    const swapPct = getSwapProgress(this.fpsWeapons);
    fpsWeaponViewState.visible = isFirstPerson && !this.held && !this.paused && !this.gameOver && !this.footballMatch;
    fpsWeaponViewState.weaponId = activeSlot.id;
    fpsWeaponViewState.aiming = aiming;
    fpsWeaponViewState.recoil = this.fpsWeapons.recoil;
    fpsWeaponViewState.reloading = this.fpsWeapons.reloading;
    fpsWeaponViewState.reloadPct = reloadPct;
    fpsWeaponViewState.swapping = this.fpsWeapons.swapTimer > 0;
    fpsWeaponViewState.swapPct = swapPct;
    fpsWeaponViewState.speed = this.player.speed;
    fpsWeaponViewState.sprinting = this.player.sprinting;
    fpsWeaponViewState.crouchAlpha = this.fpsMovement.crouchAlpha;
    fpsWeaponViewState.airborne = !this.fpsMovement.grounded;
    fpsWeaponViewState.lookDX = totalLookDX;
    fpsWeaponViewState.lookDY = totalLookDY;
    fpsWeaponViewState.mag = activeSlot.mag;
    fpsWeaponViewState.magSize = activeSpec.magSize;
    fpsWeaponViewState.muzzleFlashT = this.muzzleFlashT;
    fpsWeaponViewState.landImpulse = this.fpsMovement.landImpulse;
    fpsWeaponViewState.verticalVel = this.fpsMovement.vy;

    if (isFirstPerson && !this.held && !this.player.useExternalFpViewmodel) {
      this.player.updateFirstPersonViewmodel(dt, {
        aiming,
        recoil: this.fpsWeapons.recoil,
        reloading: this.fpsWeapons.reloading,
        reloadPct,
        speed: this.player.speed,
        sprinting: this.player.sprinting,
        lookDX: totalLookDX,
        lookDY: totalLookDY,
      });
    }
    this.updateWanted(dt);

    const focusX = this.held ? this.held.x : this.player.x;
    const focusZ = this.held ? this.held.z : this.player.z;

    // Gather nearby obstacle vehicles (zero-GC) so 118 ambulances & police cruisers avoid slamming into cars
    const obsVehs = this._obstacleVehBuf;
    obsVehs.length = 0;
    const obsRangeSq = 155 * 155;
    if (this.held && !this.held.exploded) obsVehs.push(this.held);
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c === this.held || c.exploded) continue;
      const dx = c.x - focusX, dz = c.z - focusZ;
      if (dx * dx + dz * dz < obsRangeSq) obsVehs.push(c);
    }
    const tCarsPre = this.traffic.cars;
    for (let i = 0; i < tCarsPre.length; i++) {
      const c = tCarsPre[i];
      if (c.exploded || (c as any)._dormant) continue;
      const dx = c.x - focusX, dz = c.z - focusZ;
      if (dx * dx + dz * dz < obsRangeSq) obsVehs.push(c);
    }
    for (let i = 0; i < this.police.live.length; i++) {
      const c = this.police.live[i];
      if (!c.exploded) obsVehs.push(c);
    }
    const activeAmbsPre = this.emergency.activeCars;
    for (let i = 0; i < activeAmbsPre.length; i++) {
      const c = activeAmbsPre[i];
      if (!c.exploded) obsVehs.push(c);
    }
    const activeFirePre = this.fireDept.activeCars;
    for (let i = 0; i < activeFirePre.length; i++) {
      const c = activeFirePre[i];
      if (!c.exploded) obsVehs.push(c);
    }

    this.police.update(dt, this.policeTarget(), this._worldInfo, this.city.getGroundHeight, this._policeHooks, obsVehs);
    this.updatePickupsAndArrow(dt);

    // Gather casualties (injured/dead pedestrians, dead enemies, fallen officers, downed stadium footballers) & corpse refs
    const casualties = this._casualtiesBuf;
    casualties.length = 0;
    const pedCorpses = this._pedCorpsesBuf;
    pedCorpses.length = 0;

    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isLoaded) continue;
      if (p.needsMedicalAttention || p.emsClaimed) casualties.push(p);
      if (p.isDead || p.isInjured) {
        pedCorpses.push({ id: i, x: p.x, z: p.z, isDead: p.isDead });
      }
    }
    for (let i = 0; i < this.gangs.length; i++) {
      const g = this.gangs[i];
      if (g.isLoaded) continue;
      if (!g.alive && (g.needsMedicalAttention || g.emsClaimed)) casualties.push(g);
      if (!g.alive) {
        pedCorpses.push({ id: 10000 + i, x: g.x, z: g.z, isDead: true });
      }
    }
    for (let i = 0; i < this.police.fallenOfficers.length; i++) {
      const o = this.police.fallenOfficers[i];
      if (o.isLoaded) continue;
      if (o.needsMedicalAttention || o.emsClaimed) casualties.push(o);
      pedCorpses.push({ id: 20000 + i, x: o.x, z: o.z, isDead: true });
    }
    if (this.ambientFootballMatch) {
      const fPlayers = this.ambientFootballMatch.players;
      for (let i = 0; i < fPlayers.length; i++) {
        const fp = fPlayers[i];
        if (fp.lifeState !== 'injured' && fp.lifeState !== 'dead') continue;
        const cas = this.getOrSyncFootballCasualty(fp);
        if (cas.needsMedicalAttention || cas.emsClaimed) casualties.push(cas);
      }
    }

    this.emergency.update(dt, casualties, this._worldInfo, this.city.getGroundHeight, focusX, focusZ, obsVehs);

    // Vigili del Fuoco 115 — scan burning or smoldering exploded vehicles (zero-GC)
    const fireScan = this._fireScanBuf;
    fireScan.length = 0;
    const collectFireCandidates = (list: ArcadeCar[]) => {
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (c.needsFireResponse || c.fireClaimed) fireScan.push(c);
      }
    };
    collectFireCandidates(this.cars);
    collectFireCandidates(this.wrecks);
    collectFireCandidates(this.traffic.cars);
    collectFireCandidates(this.police.live);
    collectFireCandidates(this.emergency.activeCars);
    if (this.held && (this.held.needsFireResponse || this.held.fireClaimed) && !this.cars.includes(this.held)) {
      fireScan.push(this.held);
    }
    this.fireDept.update(dt, fireScan, focusX, focusZ, this._worldInfo, this.city.getGroundHeight, obsVehs);

    // Sync Italian bitonal 118 / 115 siren audio
    const wantEmsSiren = !this.gameOver && (this.emergency.sirenActive || this.fireDept.hasActiveSiren);
    if (wantEmsSiren && !this.emsSirenOn) {
      this.sfx.ambulanceSirenStart();
      this.emsSirenOn = true;
    } else if (!wantEmsSiren && this.emsSirenOn) {
      this.sfx.ambulanceSirenStop();
      this.emsSirenOn = false;
    }

    // Gather active emergency vehicles so rush-hour traffic yields for sirens
    const emergCars = this._emergCarsBuf;
    emergCars.length = 0;
    for (let i = 0; i < this.police.live.length; i++) emergCars.push(this.police.live[i]);
    const activeAmbs = this.emergency.activeCars;
    for (let i = 0; i < activeAmbs.length; i++) emergCars.push(activeAmbs[i]);
    const activeFires = this.fireDept.activeCars;
    for (let i = 0; i < activeFires.length; i++) emergCars.push(activeFires[i]);

    // Step 3 — dynamic time-of-day urban schedule × user populationScale
    const sched = evaluateCitySchedule(this.currentEnv.astronomy.local.localHourDecimal);
    const popMult = this.settings.populationScale;
    this.lastSchedulePedScale = sched.pedestrianScale * popMult;
    const targetTrafficScale = sched.trafficScale * popMult;
    if (Math.abs(targetTrafficScale - this.lastScheduleTrafficScale) > 0.015) {
      this.lastScheduleTrafficScale = targetTrafficScale;
      this.traffic.setDensityScale(targetTrafficScale, focusX, focusZ);
    }
    // Sync nocturnal waste collection compactor fleet (22:00–05:30)
    this.traffic.setWasteCollectionActive(sched.wasteCollectionActive, focusX, focusZ);
    if (this._wasteShiftInit && sched.wasteCollectionActive && !this._lastWasteActive) {
      this.hud.showToast('RACCOLTA RIFIUTI NOTTURNA ATTIVA (22:00–05:30)');
    }
    this._lastWasteActive = sched.wasteCollectionActive;
    this._wasteShiftInit = true;

    // Gather nearby live pedestrians + player on foot (zero-GC) so bot drivers brake & yield cleanly
    const trafficPeds = this._trafficPedsBuf;
    trafficPeds.length = 0;
    if (!this.held && !this.gameOver) {
      trafficPeds.push(this.player);
    }
    const pedDetectSq = 145 * 145;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isDead || p.isLoaded || (p as any)._dormant) continue;
      const dx = p.x - focusX;
      const dz = p.z - focusZ;
      if (dx * dx + dz * dz < pedDetectSq) trafficPeds.push(p);
    }

    this.traffic.update(
      dt,
      this._worldInfo,
      this.city.getGroundHeight,
      focusX,
      focusZ,
      emergCars,
      this.cars,
      trafficPeds,
      (_other, impactSpeed) => {
        const norm = clamp(impactSpeed / 14, 0.28, 1.0);
        this.sfx.impact(0.55 + norm * 0.4);
        this.rig.addShake(0.22 + norm * 0.38);
        this.rumble(110, 0.25 + norm * 0.35, 0.4 + norm * 0.45);
      },
    );

    // Gather nearby moving vehicles (zero-GC) for pedestrian curb-dodge reflex
    const pedThreats = this._pedThreatBuf;
    pedThreats.length = 0;
    const threatRangeSq = 118 * 118;
    if (this.held && !this.held.exploded) {
      pedThreats.push(this.held);
    }
    const tCars = this.traffic.cars;
    for (let i = 0; i < tCars.length; i++) {
      const c = tCars[i];
      if (c.exploded || (c as any)._dormant) continue;
      if (c.vx * c.vx + c.vz * c.vz < 16) continue;
      const dx = c.x - focusX, dz = c.z - focusZ;
      if (dx * dx + dz * dz < threatRangeSq) pedThreats.push(c);
    }
    for (let i = 0; i < emergCars.length; i++) {
      const c = emergCars[i];
      if (c.exploded) continue;
      if (c.vx * c.vx + c.vz * c.vz < 16) continue;
      const dx = c.x - focusX, dz = c.z - focusZ;
      if (dx * dx + dz * dz < threatRangeSq) pedThreats.push(c);
    }
    this.emergency.fillResponderRefs(this._pedEmsBuf);
    this._pedStepCtx.colliders = this.city.colliders;
    this._pedStepCtx.vehicles = pedThreats;
    this._pedStepCtx.corpses = pedCorpses;
    this._pedStepCtx.emsResponders = this._pedEmsBuf;

    const pedActiveFrac = clamp(this.lastSchedulePedScale / 1.35, 0.38, 1.0);
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isLoaded) {
        p.group.visible = false;
        p.setShadowsEnabled(false);
        continue;
      }
      const dx = p.x - focusX, dz = p.z - focusZ;
      const d2 = dx * dx + dz * dz;
      if (p.isDead || p.isInjured || p.needsMedicalAttention || p.emsClaimed) {
        (p as any)._dormant = false;
      } else {
        const rank = (i * 0.61803398875) % 1;
        const wantDormant = rank > pedActiveFrac;
        if (wantDormant !== !!(p as any)._dormant && d2 > 110 * 110) {
          (p as any)._dormant = wantDormant;
        }
      }
      if ((p as any)._dormant) {
        p.group.visible = false;
        p.setShadowsEnabled(false);
        continue;
      }
      const near = d2 < 115 * 115;
      p.group.visible = near || p.isDead || p.isInjured;
      p.setShadowsEnabled(d2 < 58 * 58);
      const gy = (p.isDead || !near) ? p.pos3.y : this.city.getGroundHeight(p.x, p.z, p.pos3.y);
      p.update(dt, gy, d2 < 90 * 90, near ? this._pedStepCtx : undefined);
    }
    this.updateAmbientFootballMatch(dt, focusX, focusZ, sched.stadiumMatchActive);
    const ax = focusX;
    const az = focusZ;
    setFaunaBuildFocus(focusX, focusZ);
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      const dx = a.x - focusX, dz = a.z - focusZ;
      const d2 = dx * dx + dz * dz;
      const near = d2 < 105 * 105;
      a.group.visible = near;
      const gy = near ? this.city.getGroundHeight(a.x, a.z) : a.pos3.y;
      a.update(dt, ax, az, gy, d2 < 85 * 85);
    }
    this.resolveCharacterCollisions(focusX, focusZ);
    for (let i = 0; i < this.birds.length; i++) this.birds[i].update(dt, this._elapsed, focusX, focusZ);
    this.updateCarFires(dt);
    this.fire.update(dt);
    this.checkVehicleHits();
    this.updateEngineSmoke(dt);
    this.fireLight.intensity = Math.max(0, this.fireLight.intensity - dt * 22);

    // Distance-cull parked cars & tick idle animation only for visible nearby parked cars
    const parkedVisSq = 250 * 250;
    const parkedShadowSq = 72 * 72;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c === this.held) {
        c.group.visible = true;
        c.setShadowsEnabled(true);
        continue;
      }
      const cdx = c.x - focusX, cdz = c.z - focusZ;
      const d2 = cdx * cdx + cdz * cdz;
      const vis = d2 < parkedVisSq || c.onFire;
      c.group.visible = vis;
      c.setShadowsEnabled(vis && d2 < parkedShadowSq);
      if (vis) c.tickIdle(dt);
    }

    // camera
    const camFocusX = this.held ? this.held.x : this.player.x;
    const camFocusZ = this.held ? this.held.z : this.player.z;
    const focusGroundY = this.held ? this.held.y : this.city.getGroundHeight(this.player.x, this.player.z, this.player.groundY);
    const velX = this.held ? this.held.vx : this.player.vX;
    const velZ = this.held ? this.held.vz : this.player.vZ;
    const sprinting = this.player.sprinting && !aiming;
    const speedNorm = Math.hypot(velX, velZ);
    if (this.qaCameraHold) {
      const { pos, target } = this.qaCameraHold;
      this.rig.camera.position.set(pos[0], pos[1], pos[2]);
      this.rig.camera.lookAt(target[0], target[1], target[2]);
      this.rig.camera.updateMatrixWorld();
    } else {
      const activeWepSpec = getActiveSpec(this.fpsWeapons);
      this.rig.update(dt, camFocusX, camFocusZ, velX, velZ, onFoot, this.aimPoint.x, this.aimPoint.z, {
        sprint: sprinting,
        speed: speedNorm,
        groundY: focusGroundY,
        aiming,
        vehicle: this.held,
        unscaledDt,
        eyeOffsetY: onFoot ? getFirstPersonEyeOffset(this.fpsMovement) : undefined,
        thirdPivotOffsetY: onFoot ? getThirdPersonPivotOffset(this.fpsMovement) : undefined,
        crouchAlpha: onFoot ? this.fpsMovement.crouchAlpha : 0,
        airborne: onFoot ? !this.fpsMovement.grounded : false,
        adsFovFirst: activeWepSpec.adsFovFirst,
        adsFovThird: activeWepSpec.adsFovThird,
        lookBehind: !!this.held && this.input.down('KeyB'),
      });
    }

    const enemiesRadar = this._minimapEnemiesBuf;
    enemiesRadar.length = 0;
    for (let i = 0; i < this.gangs.length; i++) {
      const g = this.gangs[i];
      if (!g.alive) continue;
      enemiesRadar.push({ x: g.x, z: g.z, combat: g.combatState === 'combat' || g.combatState === 'alert' });
    }

    // Cache location name so full multi-district toponymy only runs on movement >= 2.5m or every 250ms
    const locNow = performance.now();
    const locMovedSq = Number.isNaN(this.lastLocX)
      ? Infinity
      : (camFocusX - this.lastLocX) * (camFocusX - this.lastLocX) + (camFocusZ - this.lastLocZ) * (camFocusZ - this.lastLocZ);
    if (locMovedSq >= 6.25 || locNow - this.lastLocAt >= 250) {
      this.lastLocX = camFocusX;
      this.lastLocZ = camFocusZ;
      this.lastLocAt = locNow;
      this.cachedLocationName = this.city.getLocationName(camFocusX, camFocusZ, focusGroundY);
    }

    this.hud.updateMinimap({
      x: camFocusX,
      z: camFocusZ,
      heading: this.held ? this.held.heading : this.player.heading,
      camYaw: this.rig.getCompassYaw(onFoot, this.held),
      streetName: this.cachedLocationName,
      wantedLevel: this.wanted.level,
      police: this.police.livePolizia,
      carabinieri: this.police.liveCarabinieri,
      officers: this.police.officers,
      ambulances: activeAmbs,
      firetrucks: activeFires,
      enemies: enemiesRadar,
      objective: this.gameOver ? null : this.pickObjective(),
    });

    // Real-time Catania astronomy, weather & Ionian Sea synchronization
    const nowMs = Date.now();
    if (nowMs - this.lastAstroSyncAt >= 1000) {
      this.syncEnvironmentState(nowMs);
    }
    if (this.settings.envSyncLive && nowMs - this.lastEnvRefreshAt >= 600_000) {
      void this.refreshCataniaWeather(false);
    }
    this.registerNewCarsForCsm();
    const lightFocusX = this.qaCameraHold ? this.qaCameraHold.target[0] : camFocusX;
    const lightFocusY = this.qaCameraHold ? this.qaCameraHold.target[1] : focusGroundY;
    const lightFocusZ = this.qaCameraHold ? this.qaCameraHold.target[2] : camFocusZ;
    this.updateEnvironmentAndLighting(dt, lightFocusX, lightFocusY, lightFocusZ);
    this.city.updateDynamic?.(
      dt,
      this._elapsed,
      this.atmosphereManager.currentState.dayFactor,
      camFocusX,
      camFocusZ,
      camFocusX,
      camFocusZ,
    );

    const distCoast = Math.max(0, -signedCoastDistance(camFocusX, camFocusZ));
    const coastProx = clamp(1 - distCoast / 240, 0, 1);
    const seaRough = clamp((this.currentEnv.weather.waveHeightM - 0.15) / 2.6, 0, 1);
    this.sfx.setWeatherAmbience(this.atmosphere.rainIntensity, seaRough, coastProx);

    // fx
    this.skids.update(dt);
    this.smoke.update(dt);
    this.sparks.update(dt);

    // Legacy top-down crosshair only when in top-down mode (FPS/TPS uses FpsHudOverlay dynamic reticle)
    const locked = this.isLocked();
    const pointerLockMode = this.usesPointerLock();
    const lockBlocked = this.pointerLockBlocked || this.input.lockFailed;
    if (!this.held && !this.gameOver && this.settings.cameraMode === 'top' && pointerLockMode) {
      const w = window.innerWidth, h = window.innerHeight;
      const cx = locked ? w / 2 : this.input.mouseX;
      const cy = locked ? h / 2 : this.input.mouseY;
      this.hud.setCrosshair(cx, cy, true);
      this.hud.setCrosshairRecoil(this.fpsWeapons.recoil);
      this.hud.setCrosshairState(false, false);
    } else {
      this.hud.setCrosshair(this.input.mouseX, this.input.mouseY, false);
      this.hud.setCrosshairState(false, false);
    }
    // "click to capture" hint — only on keyboard/mouse in 3rd/1st person when pointer isn't locked
    const wantLock = !this.gameOver && !this.paused && this.settings.cameraMode !== 'top' && pointerLockMode && !lockBlocked;
    this.hud.setLockHint(wantLock && !locked);

    // Publish throttled React FPS HUD snapshot (<= 15Hz or immediate on combat/input events)
    this.publishFpsHud(false, aiming);
    // Publish isolated NFS Driving HUD snapshot (strictly when inside a vehicle)
    this.publishDrivingHud();

    // render
    this.renderFrame();

    this.input.frameEnd();
  }

  private publishFpsHud(force = false, aiming = false) {
    const now = performance.now();
    const swapping = this.fpsWeapons.swapTimer > 0;
    const hasLiveFx =
      this.fpsDamage.arcs.length > 0 ||
      this.hitmarkerAlpha > 0.01 ||
      this.fpsHealth.isRegenerating ||
      this.fpsHealth.ghostHp - this.fpsHealth.hp > 0.25 ||
      this.fpsWeapons.reloading ||
      swapping;
    const minIntervalMs = hasLiveFx ? 50 : 95;
    const aimChanged = aiming !== this.lastPublishedAiming;
    if (!force && !this.hudDirty && !aimChanged && now - this.lastHudPushAt < minIntervalMs) return;
    this.lastHudPushAt = now;
    this.hudDirty = false;
    this.lastPublishedAiming = aiming;

    const onFoot = !this.held && !this.gameOver;
    const s0 = this.fpsWeapons.slots[0];
    const s1 = this.fpsWeapons.slots[1];
    const speedNorm = clamp(this.player.speed / Math.max(0.1, CONFIG.player.speed), 0, 1.2);
    const spreadRad = computeWeaponSpreadRad(this.fpsWeapons, {
      speedNorm,
      crouching: this.fpsMovement.crouching,
      airborne: !this.fpsMovement.grounded,
      aiming,
    });
    const spreadPx = clamp(10 + spreadRad * 540, 9, 36);
    const stance: FpsStance = !this.fpsMovement.grounded
      ? 'air'
      : this.fpsMovement.crouching
        ? 'crouch'
        : 'stand';
    const inCover = onFoot && (this.fpsMovement.crouching || this.fpsHealth.timeSinceDamage >= 2.2);
    const regenCountdownSec = getRegenCountdownSec(this.fpsHealth, inCover);

    publishFpsHudSnapshot({
      hp: this.fpsHealth.hp,
      maxHp: this.fpsHealth.maxHp,
      ghostHp: this.fpsHealth.ghostHp,
      armor: this.armor,
      isRegenerating: this.fpsHealth.isRegenerating,
      regenCountdownSec,
      critical: this.fpsHealth.critical,
      inCover,
      activeSlot: this.fpsWeapons.activeIndex,
      slots: [
        { id: s0.id, name: "Fucile d'Assalto MA5", shortName: 'MA5', mag: s0.mag, magSize: 32, reserve: s0.reserve },
        { id: s1.id, name: 'Pistola Magnum M6', shortName: 'M6', mag: s1.mag, magSize: 8, reserve: s1.reserve },
      ],
      reloading: this.fpsWeapons.reloading,
      reloadPct: getReloadProgress(this.fpsWeapons),
      swapping,
      spreadPx,
      aiming,
      onTarget: onFoot && this.settings.cameraMode !== 'top' && this.aimHasTarget,
      hitmarkerAlpha: this.hitmarkerAlpha,
      hitmarkerKill: this.hitmarkerKill,
      stance,
      cameraMode: this.settings.cameraMode,
      onFoot,
      paused: this.paused || this.fullMapOpen || this.footballMatch !== null,
      gameOver: this.gameOver,
      damageFlashEnabled: this.settings.damageFlash,
      damageArcs: this.fpsDamage.arcs.map((a) => ({ ...a })),
      damageEdges: { ...this.fpsDamage.edges },
    });
  }

  /** Fast-travels the player directly onto Stadio Angelo Massimino's pitch center. */
  public teleportToMassiminoPitch(): void {
    this.teleportPlayerTo(
      STADIO_PITCH_TELEPORT_POS[0],
      STADIO_PITCH_TELEPORT_POS[1],
      'Stadio Angelo Massimino · Campo di Gioco',
    );
  }

  /** Returns true while the player is currently playing a FIFA '98 stadium match. */
  public isFootballMatchActive(): boolean {
    return this.footballMatch !== null;
  }

  private cleanupAmbientFootballMatch(): void {
    if (this.ambientFootballScene) {
      this.scene.remove(this.ambientFootballScene.root);
      this.ambientFootballScene.dispose();
      this.ambientFootballScene = null;
    }
    this.ambientFootballMatch = null;
    this._footballCasualties.clear();
  }

  private getOrSyncFootballCasualty(fp: FootballPlayer): EmergencyCasualty {
    const spec = STRUCTURE_BY_ID.stadio_massimino;
    const wp = specLocalToWorld(fp.x, fp.z, spec);
    let cas = this._footballCasualties.get(fp.id);
    if (!cas) {
      const pos3 = new THREE.Vector3(wp.x, PITCH_WORLD_Y, wp.z);
      cas = {
        x: wp.x,
        z: wp.z,
        pos3,
        get isDead() { return fp.lifeState === 'dead'; },
        get isInjured() { return fp.lifeState === 'injured'; },
        get emsClaimed() { return !!fp.emsClaimed; },
        set emsClaimed(v: boolean) { fp.emsClaimed = v; },
        get emsAssessed() { return !!fp.emsAssessed; },
        set emsAssessed(v: boolean) { fp.emsAssessed = v; },
        get needsMedicalAttention() {
          return (fp.lifeState === 'injured' || fp.lifeState === 'dead') && !fp.emsAssessed && !fp.carryLocalPos;
        },
        reviveByParamedic: () => {
          reviveAmbientFootballPlayer(fp);
        },
        setCarryPosition: (wx: number, wy: number, wz: number, worldHeading: number) => {
          const loc = worldToSpecLocal(wx, wz, spec);
          fp.x = loc.lx;
          fp.z = loc.lz;
          fp.carryLocalPos = {
            x: loc.lx,
            y: Math.max(PITCH_WORLD_Y, wy) + 0.56,
            z: loc.lz,
            facing: worldHeading - spec.yaw,
          };
        },
        finishLoadedByParamedic: () => {
          fp.lifeState = 'loaded';
          fp.carryLocalPos = null;
          fp.emsClaimed = false;
          fp.emsAssessed = true;
        },
      };
      this._footballCasualties.set(fp.id, cas);
    } else {
      cas.x = wp.x;
      cas.z = wp.z;
      cas.pos3.set(wp.x, PITCH_WORLD_Y, wp.z);
    }
    return cas;
  }

  private hitAmbientFootballer(
    fp: FootballPlayer,
    damage: number,
    worldImpX: number,
    worldImpZ: number,
    attackerWorldX: number,
    attackerWorldZ: number,
  ): 'injured' | 'dead' {
    const match = this.ambientFootballMatch;
    if (!match) return 'dead';
    const spec = STRUCTURE_BY_ID.stadio_massimino;
    const invLoc = worldToSpecLocal(attackerWorldX, attackerWorldZ, spec);
    const cosR = Math.cos(spec.yaw);
    const sinR = Math.sin(spec.yaw);
    const impLocX = worldImpX * cosR - worldImpZ * sinR;
    const impLocZ = worldImpX * sinR + worldImpZ * cosR;
    const res = damageAmbientFootballPlayer(match, fp.id, damage, impLocX, impLocZ, invLoc.lx, invLoc.lz);

    const wp = specLocalToWorld(fp.x, fp.z, spec);
    this.sparks.burst(wp.x, PITCH_WORLD_Y + 0.95, wp.z, { color: 0xffe4b5, count: 9, speed: 5.0, scale: 0.78 });
    this.notifyPedestriansOfKilling(wp.x, wp.z, attackerWorldX, attackerWorldZ, 36);

    if (res.newlySuspended) {
      this.sfx.playRefereeWhistle('fulltime');
      this.hud.showToast('PARTITA SOSPESA · INVASIONE DI CAMPO! SOCCORSI E POLIZIA IN CAMPO!');
      this.wanted.crime(2);
    } else {
      this.wanted.crime(1);
    }
    if (res.outcome === 'dead') this.sfx.kill();
    else this.sfx.hurt();

    this.hud.setWanted(this.wanted.level);
    this.police.setActiveCount(this.wanted.targetPoliceCount, this.wanted.level);
    if (this.wanted.level >= 1 && this.sirenLevel === 0) this.sfx.sirenStart();
    this.sirenLevel = this.wanted.level;
    return res.outcome;
  }

  private updateAmbientFootballMatch(
    dt: number,
    focusX: number,
    focusZ: number,
    stadiumMatchActive: boolean,
  ): void {
    const keepSuspended = !!this.ambientFootballMatch?.suspended;
    if (this.footballMatch || (!stadiumMatchActive && !keepSuspended)) {
      if (this.ambientFootballMatch) this.cleanupAmbientFootballMatch();
      return;
    }
    const [sx, sz] = STADIO_PITCH_TELEPORT_POS;
    const dx = focusX - sx;
    const dz = focusZ - sz;
    const distSq = dx * dx + dz * dz;

    if (!this.ambientFootballMatch) {
      if (distSq > 195 * 195) return;
      const hourBucket = Math.floor(this.currentEnv.astronomy.local.localHourDecimal);
      const oppIdx = Math.abs(hourBucket * 3 + 1) % OPPONENT_TEAMS.length;
      const opponent = OPPONENT_TEAMS[oppIdx] ?? OPPONENT_TEAMS[0];
      const match = createFootballMatch({
        opponent,
        seed: (hourBucket + 1) * 1946 + 77,
        aiVsAi: true,
        warmupSec: 6.0,
      });
      const matchScene = new FootballMatchScene(match, { spectatorMode: true });
      this.ambientFootballMatch = match;
      this.ambientFootballScene = matchScene;
      this.scene.add(matchScene.root);
      this.csmManager.applyToObject(matchScene.root);
      matchScene.syncVisuals(match, 0.016);
      return;
    }

    const cleanupDist = keepSuspended ? 275 : 225;
    if (distSq > cleanupDist * cleanupDist) {
      this.cleanupAmbientFootballMatch();
      return;
    }

    if (this.ambientFootballMatch.suspended) {
      const invLoc = worldToSpecLocal(focusX, focusZ, STRUCTURE_BY_ID.stadio_massimino);
      stepSuspendedFootballMatch(this.ambientFootballMatch, dt, invLoc.lx, invLoc.lz);
    } else {
      stepFootballMatch(this.ambientFootballMatch, this._idleFootballInput, dt);
    }
    this.ambientFootballScene?.syncVisuals(this.ambientFootballMatch, dt);
  }

  private cleanupFootballMatchScene(): void {
    if (this.footballScene) {
      this.scene.remove(this.footballScene.root);
      this.footballScene.dispose();
      this.footballScene = null;
    }
    this.footballMatch = null;
  }

  /**
   * Starts a 3-minute FIFA '98 arcade match inside Stadio Angelo Massimino
   * (Catania FC vs a randomly chosen rival team). Strictly isolated from open-world gameplay.
   */
  public startFootballMatch(options?: { opponentId?: string }): boolean {
    if (this.gameOver) return false;
    if (this.fullMapOpen) this.setFullMapOpen(false, false);
    if (this.paused) this.setPaused(false, false);
    if (this.held) {
      this.held.exit();
      this.held = null;
      if (typeof document !== 'undefined') {
        document.body.classList.remove('in-vehicle');
      }
      resetDrivingHudSnapshot();
      this.sfx.updateVehicleDriveAudio(false);
    }

    this.cleanupAmbientFootballMatch();
    this.cleanupFootballMatchScene();

    const chosenOpp = options?.opponentId
      ? OPPONENT_TEAMS.find((t) => t.id === options.opponentId) ?? pickRandomOpponent(Math.random, this.lastOpponentId)
      : pickRandomOpponent(Math.random, this.lastOpponentId);
    this.lastOpponentId = chosenOpp.id;

    const match = createFootballMatch({ opponent: chosenOpp });
    const matchScene = new FootballMatchScene(match);
    this.footballMatch = match;
    this.footballScene = matchScene;
    this.footballShootPrev = false;
    this.footballPassPrev = false;
    this.footballRewardPaid = false;
    this.exitCooldown = 0.65;

    this.scene.add(matchScene.root);
    this.csmManager.applyToObject(matchScene.root);

    // Ensure Stadio Massimino & surrounding Cibali chunks are streamed and player is cleanly hidden
    const [px, pz] = STADIO_PITCH_TELEPORT_POS;
    this.city.streamer?.update(px, pz);
    this.player.place(px, pz, 0, this.city.getGroundHeight(px, pz, 0.36));
    this.player.group.visible = false;
    this.player.setGunVisible(false);
    this.arrow.group.visible = false;
    fpsWeaponViewState.visible = false;

    this.unlockPointer();
    this.input.clear();
    this.hud.setPrompt(null);
    this.hud.setVehiclePrompt(null);
    this.hud.setLockHint(false);
    this.hud.setCrosshair(0, 0, false);
    this.hud.setMatchHidden(true);
    this.sfx.sirenStop();
    this.sfx.ambulanceSirenStop();
    this.sfx.ensure();
    this.sfx.playRefereeWhistle('kickoff');
    this.sfx.updateStadiumCrowd(true, match.crowdExcitement);

    matchScene.updateCamera(this.rig.camera, match, 0.016);
    this.touch.setContext({
      inVehicle: false,
      inFootballMatch: true,
      footballHasBall: match.ball.ownerId === match.controlledPlayerId,
      footballShotPower: match.shotPower,
      footballFulltime: match.phase === 'fulltime',
      canBoard: false,
      cameraMode: this.settings.cameraMode,
      paused: this.paused,
      gameOver: this.gameOver,
    });
    this.publishFpsHud(true);
    this.publishFootballHud(true);
    return true;
  }

  /** Exits the stadium football match and seamlessly restores normal Catania on-foot gameplay. */
  public exitFootballMatch(): void {
    if (!this.footballMatch) return;
    this.cleanupFootballMatchScene();
    this.sfx.updateStadiumCrowd(false);
    this.sfx.beep();
    resetFootballHudSnapshot();

    const [px, pz] = STADIO_PITCH_TELEPORT_POS;
    const gy = this.city.getGroundHeight(px, pz, 0.36);
    this.player.place(px, pz, 0, gy);
    this.player.group.visible = true;
    this.player.setGunVisible(this.settings.cameraMode !== 'first');
    this.rig.snapTo(px, pz, gy);
    this.hud.setMatchHidden(false);
    this.hud.setHint(this.currentLocationHint());
    this.exitCooldown = 0.7;
    this.input.clear();
    this.touch.setContext({
      inVehicle: false,
      inFootballMatch: false,
      canBoard: false,
      cameraMode: this.settings.cameraMode,
      paused: this.paused,
      gameOver: this.gameOver,
    });
    this.publishFpsHud(true);
  }

  private tickFootballMatch(dt: number): void {
    const match = this.footballMatch;
    const scene = this.footballScene;
    if (!match || !scene) return;

    // Exit match cleanly with E (or Gamepad Y)
    const wantExit =
      this.exitCooldown <= 0 &&
      (this.input.pressed('KeyE') || this.gpFrame.interactPressed || this.touchFrame.interactPressed);
    if (wantExit) {
      this.exitFootballMatch();
      this.input.frameEnd();
      return;
    }

    // Cycle FIFA '98 broadcast camera angles with V
    if (this.input.pressed('KeyV') || this.gpFrame.cameraPressed || this.touchFrame.cameraPressed) {
      scene.cycleCameraPreset();
      this.sfx.beep();
      this.publishFootballHud(true);
    }

    // Read screen-space directional movement (WASD + Arrows + Gamepad stick + Touch stick)
    const rightIn =
      ((this.input.down('KeyD') || this.input.down('ArrowRight')) ? 1 : 0) -
      ((this.input.down('KeyA') || this.input.down('ArrowLeft')) ? 1 : 0) +
      this.gpFrame.moveX +
      this.touchFrame.moveX;
    const upIn =
      ((this.input.down('KeyW') || this.input.down('ArrowUp')) ? 1 : 0) -
      ((this.input.down('KeyS') || this.input.down('ArrowDown')) ? 1 : 0) -
      this.gpFrame.moveY -
      this.touchFrame.moveY;
    scene.mapScreenInputToPitch(clamp(rightIn, -1, 1), clamp(upIn, -1, 1), this._footballPitchInput);

    const shootDown =
      this.input.down('KeyK') ||
      this.input.down('Space') ||
      this.input.leftMouseDown ||
      this.gpFrame.fire ||
      this.touchFrame.footballShootHeld;
    const passDown =
      this.input.down('KeyJ') ||
      this.input.rightMouseDown ||
      this.gpFrame.reloadPressed ||
      this.touchFrame.footballPassPressed;
    const shootQuickTap = this.touchFrame.footballShootPressed && !shootDown;

    this._footballInput.moveX = this._footballPitchInput.moveX;
    this._footballInput.moveZ = this._footballPitchInput.moveZ;
    this._footballInput.sprint =
      this.input.down('ShiftLeft') ||
      this.input.down('ShiftRight') ||
      this.gpFrame.sprint ||
      this.touchFrame.footballSprintHeld;
    this._footballInput.passPressed =
      this.input.pressed('KeyJ') ||
      this.gpFrame.reloadPressed ||
      this.touchFrame.footballPassPressed ||
      (passDown && !this.footballPassPrev);
    this._footballInput.shootHeld = shootDown;
    this._footballInput.shootPressed =
      this.input.pressed('KeyK') ||
      this.input.pressed('Space') ||
      this.touchFrame.footballShootPressed ||
      (shootDown && !this.footballShootPrev);
    this._footballInput.shootReleased = (!shootDown && this.footballShootPrev) || shootQuickTap;
    this._footballInput.lobPressed =
      this.input.pressed('KeyL') ||
      this.input.pressed('KeyQ') ||
      this.gpFrame.aimPressed ||
      this.touchFrame.footballLobPressed;

    this.footballShootPrev = shootDown;
    this.footballPassPrev = passDown;

    const prevPhase = match.phase;
    const prevHomeScore = match.homeScore;
    const prevAwayScore = match.awayScore;

    const events = stepFootballMatch(match, this._footballInput, dt);
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.kind === 'kick' || ev.kind === 'pass') {
        this.sfx.playBallKick(ev.power);
      } else if (ev.kind === 'tackle') {
        this.sfx.impact(0.45);
      } else if (ev.kind === 'post') {
        this.sfx.playPostHit();
        this.rumble(140, 0.4, 0.7);
      } else if (ev.kind === 'save') {
        this.sfx.playBallKick(0.85);
      } else if (ev.kind === 'goal') {
        this.sfx.playGoalRoar(ev.team === 'home');
        this.rumble(260, 0.65, 0.9);
      } else if (ev.kind === 'whistle_kickoff') {
        this.sfx.playRefereeWhistle('kickoff');
      } else if (ev.kind === 'whistle_halftime') {
        this.sfx.playRefereeWhistle('halftime');
      } else if (ev.kind === 'whistle_fulltime') {
        this.sfx.playRefereeWhistle('fulltime');
      } else if (ev.kind === 'whistle_short') {
        this.sfx.playRefereeWhistle('short');
      }
    }

    // Award Catania match prize cash once when Full-Time whistle blows
    if (match.phase === 'fulltime' && !this.footballRewardPaid) {
      this.footballRewardPaid = true;
      this.cash += match.rewardCash;
      this.hud.setCash(this.cash, this.comboMult);
    }

    this.sfx.updateStadiumCrowd(true, match.crowdExcitement);

    // Sync 3D footballers, spinning ball, selection ring & FIFA '98 broadcast camera
    scene.syncVisuals(match, dt);
    scene.updateCamera(this.rig.camera, match, dt);

    // Keep Catania sky, lighting, and atmosphere alive around Stadio Angelo Massimino
    const [sx, sz] = STADIO_PITCH_TELEPORT_POS;
    this.updateEnvironmentAndLighting(dt, sx, 0.36, sz);
    fpsWeaponViewState.visible = false;

    this.touch.setContext({
      inVehicle: false,
      inFootballMatch: true,
      footballHasBall: match.ball.ownerId === match.controlledPlayerId,
      footballShotPower: match.shotPower,
      footballFulltime: match.phase === 'fulltime',
      canBoard: false,
      cameraMode: this.settings.cameraMode,
      paused: this.paused,
      gameOver: this.gameOver,
    });

    const forceHud =
      match.phase !== prevPhase ||
      match.homeScore !== prevHomeScore ||
      match.awayScore !== prevAwayScore;
    this.publishFootballHud(forceHud);

    this.renderFrame();
    this.input.frameEnd();
  }

  private publishFootballHud(force = false): void {
    const match = this.footballMatch;
    const scene = this.footballScene;
    if (!match || !scene) {
      resetFootballHudSnapshot();
      return;
    }
    const now = performance.now();
    if (!force && now - this.lastFootballHudPushAt < 50) return;
    this.lastFootballHudPushAt = now;

    const controlled =
      match.players.find((p) => p.id === match.controlledPlayerId) ?? match.players[6];
    const totalPoss = match.homePossessionSec + match.awayPossessionSec;
    const homePossPct =
      totalPoss > 0.25 ? Math.round((match.homePossessionSec / totalPoss) * 100) : 50;

    publishFootballHudSnapshot({
      active: true,
      paused: this.paused || this.fullMapOpen,
      phase: match.phase,
      half: match.half,
      remainingSec: match.remainingSec,
      matchMinute: getMatchDisplayMinute(match.elapsedSec),
      homeName: match.homeTeam.name,
      homeCode: match.homeTeam.shortCode,
      homePrimary: match.homeTeam.primaryHex,
      homeSecondary: match.homeTeam.secondaryHex,
      homeScore: match.homeScore,
      awayName: match.awayTeam.name,
      awayCode: match.awayTeam.shortCode,
      awayPrimary: match.awayTeam.primaryHex,
      awaySecondary: match.awayTeam.secondaryHex,
      awayScore: match.awayScore,
      homeShots: match.homeShots,
      awayShots: match.awayShots,
      homeShotsOnTarget: match.homeShotsOnTarget,
      awayShotsOnTarget: match.awayShotsOnTarget,
      homePossessionPct: homePossPct,
      controlledName: controlled.name,
      controlledNumber: controlled.number,
      controlledStamina: controlled.stamina,
      humanHasBall: match.ball.ownerId === controlled.id,
      shotCharging: match.shotCharging,
      shotPower: match.shotPower,
      cameraPreset: scene.cameraPreset,
      bannerTitle: match.bannerTitle,
      bannerSubtitle: match.bannerSubtitle,
      bannerTeam: match.bannerTeam,
      bannerVisible: match.bannerTimer > 0,
      goals: match.goals.map((g) => ({ ...g })),
      rewardCash: match.rewardCash,
      radarPlayers: match.players.map((p) => ({
        xNorm: clamp(p.x / PITCH_HALF_X, -1, 1),
        zNorm: clamp(p.z / PITCH_HALF_Z, -1, 1),
        team: p.team,
        controlled: p.id === match.controlledPlayerId,
        isGk: p.role === 'GK',
      })),
      radarBallX: clamp(match.ball.x / PITCH_HALF_X, -1, 1),
      radarBallZ: clamp(match.ball.z / PITCH_HALF_Z, -1, 1),
    });
  }

  private publishDrivingHud(force = false) {
    if (!this.held || this.gameOver) {
      resetDrivingHudSnapshot();
      return;
    }
    const now = performance.now();
    if (!force && now - this.lastDrivingHudPushAt < 42) return;
    this.lastDrivingHudPushAt = now;

    const car = this.held;
    const vehicleLabel =
      car.type === 'sedan' && car.glbModelKey === 'bmw'
        ? 'BMW CABRIO'
        : car.type === 'sedan' && car.glbModelKey === 'chevrolet'
          ? 'CHEVROLET COUPÉ'
          : (VEHICLE_HUD_LABELS[car.type] ?? car.type.toUpperCase());
    publishDrivingHudSnapshot({
      active: true,
      paused: this.paused || this.fullMapOpen,
      gameOver: this.gameOver,
      vehicleLabel,
      cameraMode: this.settings.cameraMode,
      speedKmh: car.nfs.speedKmh,
      rpmNorm: car.nfs.rpmNorm,
      gear: car.nfs.gear,
      nos: car.nfs.nos,
      nosActive: car.nfs.nosActive,
      nosLockout: car.nfs.nosLockout,
      drifting: car.nfs.drifting,
      driftScore: car.nfs.driftScore,
      driftCombo: car.nfs.driftCombo,
      driftAngleDeg: Math.abs(car.nfs.driftAngleRad) * (180 / Math.PI),
      lastBankedScore: this.lastDriftBankValue,
      bankedFlash: this.driftBankFlash,
      nearMissFlash: car.nfs.nearMissFlash,
      exitBoostActive: car.nfs.exitBoostTimer > 0,
      healthPct: car.health / Math.max(1, car.maxHealth),
      lookingBehind: this.input.down('KeyB'),
    });
  }


  /** player target used by police AI (cars & dismounted foot officers) */
  private policeTarget(): PoliceTarget {
    this._policeTarget.x = this.held ? this.held.x : this.player.x;
    this._policeTarget.z = this.held ? this.held.z : this.player.z;
    this._policeTarget.y = this.held ? this.held.y : this.player.groundY;
    this._policeTarget.onFoot = !this.held;
    this._policeTarget.speed = this.held ? this.held.speedAbs : this.player.speed;
    this._policeTarget.alive = !this.gameOver;
    return this._policeTarget;
  }

  /** shooting, 2-slot Halo weapon swap, reload, recoil and combo decay */
  private updateCombat(dt: number, onFoot: boolean, aiming = false) {
    if (this.gameOver) return;
    this.playerInvuln = Math.max(0, this.playerInvuln - dt);

    // combo decay
    this.comboT -= dt;
    if (this.comboT <= 0) {
      this.comboMult = 1;
      this.killStreak = 0;
    }

    // Keep bullet tracer & muzzle flash pools ticking
    this.combat.update(dt);

    const { reloaded, swapped } = stepWeaponLoadout(this.fpsWeapons, dt);
    if (reloaded) {
      this.sfx.reload();
      this.hud.showToast('CARICATORE RICARICATO');
      this.hudDirty = true;
    }
    if (swapped) {
      this.hudDirty = true;
    }

    // 2-slot Halo weapon swap: Q, mouse wheel, or keys 1 / 2
    const wheelDelta = this.input.drainWheel();
    if (onFoot && !this.gameOver) {
      let didSwap = false;
      if (this.input.pressed('KeyQ') || wheelDelta !== 0) {
        didSwap = toggleWeaponSlot(this.fpsWeapons);
      } else if (this.input.pressed('Digit1')) {
        didSwap = selectWeaponSlot(this.fpsWeapons, 0);
      } else if (this.input.pressed('Digit2')) {
        didSwap = selectWeaponSlot(this.fpsWeapons, 1);
      }
      if (didSwap) {
        const active = getActiveSlot(this.fpsWeapons);
        this.player.setActiveWeapon(active.id);
        this.sfx.beep();
        this.hudDirty = true;
      }

      // Reload active weapon
      if (this.input.pressed('KeyR') || this.gpFrame.reloadPressed || this.touchFrame.reloadPressed) {
        if (startWeaponReload(this.fpsWeapons)) {
          this.sfx.reload();
          this.hudDirty = true;
        }
      }

      // Firing (full-auto MA5 vs semi-auto Magnum M6)
      const triggerHeld = (this.input.leftTriggerActive || this.gpFrame.fire || this.touchFrame.fire) && !this.held;
      const speedNorm = clamp(this.player.speed / Math.max(0.1, CONFIG.player.speed), 0, 1.2);
      const fireRes = tryFireActiveWeapon(this.fpsWeapons, triggerHeld, {
        speedNorm,
        crouching: this.fpsMovement.crouching,
        airborne: !this.fpsMovement.grounded,
        aiming,
      });
      if (fireRes.autoReloadStarted) {
        this.sfx.reload();
        this.hudDirty = true;
      }
      if (fireRes.fired) {
        this.muzzleFlashT = 0.055;
        fpsWeaponViewState.fireCount += 1;
        this.fireBullets(aiming, fireRes.spreadRad, fireRes.kickPitch, fireRes.kickYaw);
        this.hudDirty = true;
      }
    }

    const active = getActiveSlot(this.fpsWeapons);
    if (this.held) {
      this.player.setGunVisible(false);
      this.hud.setReload(null);
      this.hud.setAmmo(active.mag, active.reserve);
      return;
    }
    this.player.setGunVisible(true);
    this.hud.setAmmo(active.mag, active.reserve);
    this.hud.setReload(null);
  }

  /** fire one bullet from active Halo weapon — 3D hitscan with spread cone, recoil kick & hitmarkers */
  private fireBullets(_aiming = false, spreadRad = 0, kickPitch = 0, kickYaw = 0) {
    const spec = getActiveSpec(this.fpsWeapons);
    const isFp = this.settings.cameraMode === 'first' && !this.held;
    const muzzle = isFp && fpsWeaponViewState.muzzleWorldValid
      ? this.aimPrev.copy(fpsWeaponViewState.muzzleWorldPos)
      : this.player.muzzleWorld(this.aimPrev);
    const target = this.aimPoint;

    // In 1st person, raycast from camera eye along reticle line so point-blank shots never invert behind the barrel
    const rayOrigin = isFp
      ? this.fpsRayOrigin.copy(this.rig.camera.position)
      : this.fpsRayOrigin.copy(muzzle);

    const dir = this._bulletDir.set(target.x - rayOrigin.x, target.y - rayOrigin.y, target.z - rayOrigin.z);
    const len = dir.length();
    if (len < 0.001) {
      this.rig.camera.getWorldDirection(dir);
    } else {
      dir.divideScalar(len);
    }

    // Apply authentic Halo weapon spread cone (tightens when crouching or ADS)
    if (spreadRad > 0.0005) {
      this.fpsUpVec.set(0, 1, 0);
      this.fpsRightVec.crossVectors(dir, this.fpsUpVec);
      if (this.fpsRightVec.lengthSq() < 1e-5) this.fpsRightVec.set(1, 0, 0);
      else this.fpsRightVec.normalize();
      this.fpsUpVec.crossVectors(this.fpsRightVec, dir).normalize();
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * spreadRad;
      this.fpsSpreadVec
        .copy(dir)
        .addScaledVector(this.fpsRightVec, Math.cos(ang) * rad)
        .addScaledVector(this.fpsUpVec, Math.sin(ang) * rad)
        .normalize();
      dir.copy(this.fpsSpreadVec);
    }

    // Crisp camera recoil kick & subtle shake
    this.rig.addRecoilKick(kickPitch, kickYaw);
    this.rig.addShake(spec.id === 'magnum' ? 0.14 : 0.06);

    const min = this.settings.cameraMode === 'top' ? 0.8 : isFp ? 0.25 : 0.45;
    const max: number = spec.maxRange;
    let bestT: number = max;
    let bestKind = null as 'wall' | 'gang' | 'ped' | 'officer' | 'car' | 'footballer' | 'animal' | null;
    let bestGang: GangMember | null = null;
    let bestPed: Pedestrian | null = null;
    let bestOfficer: PoliceOfficer | null = null;
    let bestCar: ArcadeCar | null = null;
    let bestFootballer: FootballPlayer | null = null;
    let bestAnimal: Animal | null = null;

    // 1. Building walls (spatial-grid OBB raycast) & circular props (trees, lamps, fountains, statues, poles)
    getColliderGrid(this.city.colliders).forEachAlongRayXZ(
      rayOrigin.x,
      rayOrigin.z,
      dir.x,
      dir.z,
      min,
      bestT,
      (col) => {
        const t = this.rayColliderT(rayOrigin.x, rayOrigin.y, rayOrigin.z, dir.x, dir.y, dir.z, col, min, bestT);
        if (t !== null && t < bestT) { bestT = t; bestKind = 'wall'; }
      },
    );
    getCircleGrid(this.city.circles).forEachAlongRayXZ(
      rayOrigin.x,
      rayOrigin.z,
      dir.x,
      dir.z,
      min,
      bestT,
      (cir) => {
        const cy = this.city.getGroundHeight(cir.x, cir.z);
        const t = this.rayCylinderT(rayOrigin.x, rayOrigin.y, rayOrigin.z, dir.x, dir.y, dir.z, cir.x, cir.z, cy - 0.1, cy + 4.4, cir.r, min, bestT);
        if (t !== null && t < bestT) { bestT = t; bestKind = 'wall'; }
      },
    );

    // 2. Living gang members
    const figR = CONFIG.combat.figureHitR;
    for (let i = 0; i < this.gangs.length; i++) {
      const m = this.gangs[i];
      if (!m.alive) continue;
      const gy = m.pos3.y;
      const t = this.rayCylinderT(rayOrigin.x, rayOrigin.y, rayOrigin.z, dir.x, dir.y, dir.z, m.x, m.z, gy - 0.1, gy + 1.78, figR, min, bestT);
      if (t !== null && t < bestT) { bestT = t; bestKind = 'gang'; bestGang = m; }
    }

    // 3. Dismounted police officers
    for (let i = 0; i < this.police.officers.length; i++) {
      const o = this.police.officers[i];
      if (!o.alive) continue;
      const gy = o.pos3.y;
      const t = this.rayCylinderT(rayOrigin.x, rayOrigin.y, rayOrigin.z, dir.x, dir.y, dir.z, o.x, o.z, gy - 0.1, gy + 1.78, figR, min, bestT);
      if (t !== null && t < bestT) { bestT = t; bestKind = 'officer'; bestOfficer = o; }
    }

    // 4. Upright pedestrians
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isDown || p.state === 'fall' || p.state === 'rest') continue;
      const gy = p.pos3.y;
      const t = this.rayCylinderT(rayOrigin.x, rayOrigin.y, rayOrigin.z, dir.x, dir.y, dir.z, p.x, p.z, gy - 0.1, gy + 1.68, figR * 0.9, min, bestT);
      if (t !== null && t < bestT) { bestT = t; bestKind = 'ped'; bestPed = p; }
    }

    // 4a. Living urban animals (dogs, cats, rats, crows, pigeons)
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      if (!a.alive || !a.group.visible) continue;
      const gy = a.pos3.y;
      const t = this.rayCylinderT(rayOrigin.x, rayOrigin.y, rayOrigin.z, dir.x, dir.y, dir.z, a.x, a.z, gy - 0.08, gy + a.hitHeight + 0.08, a.hitRadius, min, bestT);
      if (t !== null && t < bestT) { bestT = t; bestKind = 'animal'; bestAnimal = a; }
    }

    // 4b. Ambient Stadio Angelo Massimino footballers (pitch-invader combat!)
    if (this.ambientFootballMatch) {
      const spec = STRUCTURE_BY_ID.stadio_massimino;
      const fPlayers = this.ambientFootballMatch.players;
      for (let i = 0; i < fPlayers.length; i++) {
        const fp = fPlayers[i];
        if (fp.lifeState === 'dead' || fp.lifeState === 'loaded') continue;
        const wp = specLocalToWorld(fp.x, fp.z, spec);
        const t = this.rayCylinderT(rayOrigin.x, rayOrigin.y, rayOrigin.z, dir.x, dir.y, dir.z, wp.x, wp.z, PITCH_WORLD_Y - 0.1, PITCH_WORLD_Y + 1.85, figR, min, bestT);
        if (t !== null && t < bestT) { bestT = t; bestKind = 'footballer'; bestFootballer = fp; }
      }
    }

    // 5. ALL vehicles (police/carabinieri cruisers, traffic cars, parked cars, 118 ambulances, 115 fire engines + wrecks)
    const carLists = [this.police.live, this.traffic.cars, this.cars, this.emergency.activeCars, this.fireDept.activeCars];
    for (let li = 0; li < carLists.length; li++) {
      const list = carLists[li];
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (c === this.held || !c.group.visible) continue;
        const r = Math.max(CONFIG.combat.carHitR, c.bodyRadius);
        const t = this.rayCylinderT(rayOrigin.x, rayOrigin.y, rayOrigin.z, dir.x, dir.y, dir.z, c.x, c.z, c.y - 0.1, c.y + 2.25, r, min, bestT);
        if (t !== null && t < bestT) {
          bestT = t;
          if (c.exploded) {
            bestKind = 'wall';
            bestCar = null;
          } else {
            bestKind = 'car';
            bestCar = c;
          }
        }
      }
    }

    const end = this._bulletEnd.set(rayOrigin.x + dir.x * bestT, rayOrigin.y + dir.y * bestT, rayOrigin.z + dir.z * bestT);
    const tracerStart = isFp && bestT < 0.85
      ? muzzle.set(rayOrigin.x + dir.x * 0.22, rayOrigin.y + dir.y * 0.22, rayOrigin.z + dir.z * 0.22)
      : muzzle;
    this.combat.bullet(tracerStart, end, {
      color: spec.tracerColor,
      thickness: spec.id === 'magnum' ? 1.35 : 0.95,
      life: spec.id === 'magnum' ? 0.105 : 0.075,
    });
    this.sfx.shot();
    this.rumble(spec.id === 'magnum' ? 75 : 42, spec.id === 'magnum' ? 0.45 : 0.25, spec.id === 'magnum' ? 0.28 : 0.12);

    // Close gunfire startles bystanders & living animals near the shooter & alerts close gang members
    this.panicPedestriansNear(this.player.x, this.player.z, bestKind === 'ped' || bestKind === 'gang' || bestKind === 'officer' ? 11 : 20);
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      if (!a.alive || a === bestAnimal) continue;
      const adx = a.x - this.player.x;
      const adz = a.z - this.player.z;
      if (adx * adx + adz * adz < 22 * 22) {
        a.startle(adx, adz);
      }
    }
    for (let i = 0; i < this.gangs.length; i++) {
      const g = this.gangs[i];
      if (!g.alive) continue;
      if (Math.hypot(g.x - this.player.x, g.z - this.player.z) < 18) {
        g.alertTo(this.player.x, this.player.z);
      }
    }

    if (bestKind === 'gang' && bestGang) {
      const st = bestGang.hit(dir.x, dir.z, (gid, ax, az) => this.alertGangSquad(gid, ax, az), this.player.x, this.player.z);
      this.hitmarkerAlpha = 1;
      this.hitmarkerKill = st === 'dead';
      this.hudDirty = true;
      this.sparks.burst(bestGang.x, this.city.getGroundHeight(bestGang.x, bestGang.z) + 0.95, bestGang.z, { color: 0xffe28a, count: 10, speed: 5.5, scale: 0.9 });
      if (st === 'dead') {
        this.onGangKill(bestGang);
        this.notifyPedestriansOfKilling(bestGang.x, bestGang.z, this.player.x, this.player.z, 30);
      } else {
        this.sfx.beep();
      }
    } else if (bestKind === 'officer' && bestOfficer) {
      const dmgToOfficer = spec.id === 'magnum' ? 1.4 : 0.72;
      const st = bestOfficer.hit(dir.x, dir.z, dmgToOfficer);
      this.hitmarkerAlpha = 1;
      this.hitmarkerKill = st === 'dead';
      this.hudDirty = true;
      this.sparks.burst(bestOfficer.x, this.city.getGroundHeight(bestOfficer.x, bestOfficer.z) + 0.95, bestOfficer.z, { color: 0x9fd3e8, count: 10, speed: 5.5, scale: 0.85 });
      if (st === 'dead') {
        this.sfx.kill();
        this.wanted.crime(2);
        this.hud.showToast('AGENTE ABBATTUTO · +2 STELLE');
        this.notifyPedestriansOfKilling(bestOfficer.x, bestOfficer.z, this.player.x, this.player.z, 30);
      } else {
        this.sfx.hurt();
        this.wanted.crime(1);
      }
      this.hud.setWanted(this.wanted.level);
      this.police.setActiveCount(this.wanted.targetPoliceCount, this.wanted.level);
      if (this.wanted.level >= 1 && this.sirenLevel === 0) this.sfx.sirenStart();
      this.sirenLevel = this.wanted.level;
    } else if (bestKind === 'ped' && bestPed) {
      const dmgToPed = spec.id === 'magnum' ? 2 : (Math.random() < 0.65 ? 2 : 1);
      const outcome = bestPed.hitByBullet(dir.x * 3.2, dir.z * 3.2, dmgToPed);
      this.hitmarkerAlpha = 1;
      this.hitmarkerKill = outcome === 'dead';
      this.hudDirty = true;
      this.sparks.burst(bestPed.x, this.city.getGroundHeight(bestPed.x, bestPed.z) + 0.9, bestPed.z, { color: 0xfff0c8, count: 7, speed: 4.5, scale: 0.7 });
      this.notifyPedestriansOfKilling(bestPed.x, bestPed.z, this.player.x, this.player.z, 32);
      if (outcome === 'dead') this.sfx.kill();
      else this.sfx.hurt();
      this.wanted.crime(1);
      this.hud.setWanted(this.wanted.level);
      this.police.setActiveCount(this.wanted.targetPoliceCount, this.wanted.level);
      if (this.wanted.level >= 1 && this.sirenLevel === 0) this.sfx.sirenStart();
      this.sirenLevel = this.wanted.level;
    } else if (bestKind === 'animal' && bestAnimal) {
      const dmgToAnimal = spec.id === 'magnum' ? 2.0 : 1.0;
      const outcome = bestAnimal.hitByBullet(dir.x * 4.2, dir.z * 4.2, dmgToAnimal);
      this.hitmarkerAlpha = 1;
      this.hitmarkerKill = outcome === 'dead';
      this.hudDirty = true;
      this.sparks.burst(
        bestAnimal.x,
        this.city.getGroundHeight(bestAnimal.x, bestAnimal.z) + bestAnimal.hitHeight * 0.55,
        bestAnimal.z,
        { color: 0xd9383a, count: 8, speed: 4.2, scale: 0.65 },
      );
      if (outcome === 'dead') this.sfx.kill();
      else this.sfx.hurt();
      this.panicPedestriansNear(bestAnimal.x, bestAnimal.z, 16);
      for (let i = 0; i < this.animals.length; i++) {
        const other = this.animals[i];
        if (!other.alive || other === bestAnimal) continue;
        const adx = other.x - bestAnimal.x;
        const adz = other.z - bestAnimal.z;
        if (adx * adx + adz * adz < 18 * 18) other.startle(adx, adz);
      }
    } else if (bestKind === 'footballer' && bestFootballer) {
      const dmgToPlayer = spec.id === 'magnum' ? 2 : 1.5;
      const outcome = this.hitAmbientFootballer(bestFootballer, dmgToPlayer, dir.x * 4.5, dir.z * 4.5, this.player.x, this.player.z);
      this.hitmarkerAlpha = 1;
      this.hitmarkerKill = outcome === 'dead';
      this.hudDirty = true;
    } else if (bestKind === 'car' && bestCar) {
      const hood = bestCar.getHoodWorld();
      const hitEngine = Math.hypot(end.x - hood.x, end.z - hood.z) < 1.55;
      const dmg =
        bestCar.type === 'police' || bestCar.type === 'carabinieri'
          ? CONFIG.combat.policeBulletDamage
          : CONFIG.combat.civilianCarBulletDamage;
      const res = bestCar.applyBulletHit(dmg, hitEngine);
      this.sparks.burst(end.x, end.y, end.z, { color: hitEngine ? 0xffa63d : 0xcfe8ff, count: hitEngine ? 12 : 8, speed: 5.5, scale: 0.82 });
      this.smoke.emit(hood.x, bestCar.y + 1.15, hood.z, { up: 2.2, scale: 0.85, life: [0.55, 1.1] });
      this.panicPedestriansNear(bestCar.x, bestCar.z, 26);
      this.sfx.hurt();
      if (res.exploded) {
        this.onExplode(bestCar);
      } else if (res.ignited) {
        this.hud.showToast('VEICOLO IN FIAMME!');
        for (let f = 0; f < 6; f++) {
          this.fire.emit(hood.x, bestCar.y + 1.05, hood.z, { up: 3.5 + Math.random() * 2.5, scale: 1.0 + Math.random() * 0.6, life: 0.4 + Math.random() * 0.35 });
        }
        this.wanted.crime(1);
        this.hud.setWanted(this.wanted.level);
        this.police.setActiveCount(this.wanted.targetPoliceCount, this.wanted.level);
        if (this.wanted.level >= 1 && this.sirenLevel === 0) this.sfx.sirenStart();
        this.sirenLevel = this.wanted.level;
      } else if (
        bestCar.type === 'police' ||
        bestCar.type === 'carabinieri' ||
        bestCar.type === 'ambulance' ||
        bestCar.type === 'firetruck'
      ) {
        this.wanted.crime(1);
        this.hud.setWanted(this.wanted.level);
        this.police.setActiveCount(this.wanted.targetPoliceCount, this.wanted.level);
        if (this.wanted.level >= 1 && this.sirenLevel === 0) this.sfx.sirenStart();
        this.sirenLevel = this.wanted.level;
      }
    } else if (bestKind === 'wall') {
      this.sparks.burst(end.x, end.y, end.z, { color: 0xffe28a, count: 6, speed: 4.0, scale: 0.55 });
    } else {
      const gy = this.city.getGroundHeight(end.x, end.z);
      if (end.y <= gy + 0.35) {
        this.sparks.burst(end.x, gy + 0.08, end.z, { color: 0xffe28a, count: 5, speed: 3.5, scale: 0.55 });
      }
    }
  }

  private updateWanted(dt: number) {
    const before = this.wanted.level;
    this.wanted.update(dt);
    if (this.wanted.level !== before) {
      this.hud.setWanted(this.wanted.level);
      this.police.setActiveCount(this.wanted.targetPoliceCount, this.wanted.level);
      if (this.wanted.level === 0) this.sfx.sirenStop();
      else if (before === 0) this.sfx.sirenStart();
    }
    if (this.wanted.level >= 1 && this.sirenLevel === 0) this.sfx.sirenStart();
    if (this.wanted.level === 0 && this.sirenLevel !== 0) this.sfx.sirenStop();
    this.sirenLevel = this.wanted.level;
  }

  private updatePickupsAndArrow(dt: number) {
    const px = this.held ? this.held.x : this.player.x;
    const pz = this.held ? this.held.z : this.player.z;

    // pickups
    const kind = this.pickups.update(dt, px, pz);
    if (kind === 'armor') {
      this.armor = clamp(this.armor + CONFIG.combat.armorPickup, 0, 100);
      this.hud.setArmor(this.armor);
      this.hud.showToast(`+${CONFIG.combat.armorPickup}% ARMATURA`);
      this.sfx.pickup();
    } else if (kind === 'health') {
      const gained = healHealth(this.fpsHealth, 40);
      this.hud.showToast(`+${Math.round(gained || 40)} SALUTE`);
      this.sfx.pickup();
      this.hudDirty = true;
    }

    // objective arrow — visible ONLY in top-down camera mode (hidden in 3rd & 1st person)
    if (this.gameOver || this.settings.cameraMode !== 'top') {
      this.arrow.group.visible = false;
      this.arrow.visible = false;
      if (this.gameOver) return;
    } else {
      const target = this.pickObjective();
      const arrowGroundY = this.held ? this.held.y : this.player.groundY;
      this.arrow.update(dt, px, pz, target, this.city.getGroundHeight(px, pz, arrowGroundY));
      if (target) {
        if (this.wanted.level > 0) {
          this.arrow.setColor(0xff5b64);
        } else {
          const g = this.pickObjectiveGang();
          this.arrow.setColor(g !== null ? CONFIG.gangs.colors[g] : 0xffd166);
        }
      }
    }

    // gangs — balanced proximity aggro & ranged combat; killed bodies remain permanently on the ground
    this._gangCtx.playerX = px;
    this._gangCtx.playerY = this.held ? this.held.y : this.player.groundY;
    this._gangCtx.playerZ = pz;
    this._gangCtx.playerAlive = !this.gameOver;
    for (let i = 0; i < this.gangs.length; i++) {
      const g = this.gangs[i];
      const dx = g.x - px, dz = g.z - pz;
      const d2 = dx * dx + dz * dz;
      const near = d2 < 140 * 140;
      g.group.visible = near || !g.alive;
      const gy = (!g.alive || !near) ? g.pos3.y : this.city.getGroundHeight(g.x, g.z);
      g.update(dt, gy, this._gangCtx);
    }
    this.maintainRandomGangSquads(dt, px, pz);
  }

  private pickObjective(): { x: number; z: number } | null {
    const px = this.held ? this.held.x : this.player.x;
    const pz = this.held ? this.held.z : this.player.z;

    // Priority 1: nearest live police
    if (this.wanted.level > 0) {
      let best: ArcadeCar | null = null;
      let bestD = Infinity;
      const live = this.police.live;
      for (let i = 0; i < live.length; i++) {
        const c = live[i];
        if (c.exploded) continue;
        const d = Math.hypot(c.x - px, c.z - pz);
        if (d < bestD) { bestD = d; best = c; }
      }
      if (best) {
        this._objTarget.x = best.x;
        this._objTarget.z = best.z;
        return this._objTarget;
      }
      return null;
    }

    // Priority 2: nearest living gang member
    let best: GangMember | null = null;
    let bestD = Infinity;
    for (let i = 0; i < this.gangs.length; i++) {
      const g = this.gangs[i];
      if (!g.alive) continue;
      const d = Math.hypot(g.x - px, g.z - pz);
      if (d < bestD) { bestD = d; best = g; }
    }
    if (!best) return null;
    this._objTarget.x = best.x;
    this._objTarget.z = best.z;
    return this._objTarget;
  }

  private pickObjectiveGang(): GangId | null {
    if (this.wanted.level > 0) return null;
    const px = this.held ? this.held.x : this.player.x;
    const pz = this.held ? this.held.z : this.player.z;
    let best: GangMember | null = null, bestD = Infinity;
    for (const g of this.gangs) {
      if (!g.alive) continue;
      const d = Math.hypot(g.x - px, g.z - pz);
      if (d < bestD) { bestD = d; best = g; }
    }
    return best ? best.gang : null;
  }

  private onGangKill(m: GangMember) {
    this.killStreak++;
    this.comboT = 6;
    this.comboMult = Math.min(5, 1 + this.killStreak - 1);
    for (let i = 0; i < 3; i++) {
      if (i === m.gang) this.setGangPct(i, clamp(this.gangPct[i] - CONFIG.gangs.respectDrop, 0, 100));
      else this.setGangPct(i, clamp(this.gangPct[i] + CONFIG.gangs.respectGain, 0, 100));
    }
    const reward = CONFIG.gangs.cashReward * this.comboMult;
    this.cash += reward;
    this.hud.setCash(this.cash, this.comboMult);
    this.sfx.kill();
    this.hud.showToast(`+€${reward.toLocaleString('it-IT')}`);
    this.wanted.crime(1);
    this.hud.setWanted(this.wanted.level);
    this.police.setActiveCount(this.wanted.targetPoliceCount, this.wanted.level);
    if (this.wanted.level >= 1 && this.sirenLevel === 0) this.sfx.sirenStart();
    this.sirenLevel = this.wanted.level;
  }

  private setGangPct(i: number, pct: number) {
    this.gangPct[i] = pct;
  }

  /** player struck by a ram — shake, flash, damage */
  private onRam(speed: number, car: ArcadeCar) {
    if (this.gameOver) return;
    const px = this.held ? this.held.x : this.player.x;
    const pz = this.held ? this.held.z : this.player.z;
    const dirX = px - car.x, dirZ = pz - car.z;
    const d = Math.hypot(dirX, dirZ) || 1;
    const dir = { x: dirX / d, z: dirZ / d };

    this.sfx.impact(1.15);
    this.sfx.hurt();
    this.rig.addShake(0.85);

    if (this.held) {
      const held = this.held;
      const dmg = Math.min(40, 14 + speed * 1.1);
      held.x += dir.x * 1.4;
      held.z += dir.z * 1.4;
      if (held.addDamage(dmg)) this.onExplode(held);
      this.applyPlayerHit(22, dir.x, dir.z, car.x, car.z);
    } else {
      this.applyPlayerHit(26, dir.x, dir.z, car.x, car.z);
      this.player.setSpeedFromImpulse(dir.x * 6.5, dir.z * 6.5);
    }
  }

  /** Continuous 0–100 HP & armor damage pipeline + 360° directional red damage glow */
  private applyPlayerHit(damage: number, _knockX: number, _knockZ: number, sourceX?: number, sourceZ?: number) {
    if (this.playerInvuln > 0 || this.gameOver) return;
    const hitRes = applyHealthDamage(this.fpsHealth, damage, this.armor);
    this.armor = hitRes.remainingArmor;
    this.playerInvuln = 0.22;
    this.hud.setArmor(Math.round(this.armor));

    if (this.settings.damageFlash) {
      const px = this.held ? this.held.x : this.player.x;
      const pz = this.held ? this.held.z : this.player.z;
      const sx = sourceX ?? (px - _knockX * 10);
      const sz = sourceZ ?? (pz - _knockZ * 10);
      pushDirectionalHit(this.fpsDamage, px, pz, this.rig.yaw, sx, sz, Math.max(8, hitRes.netDamage));
    }
    this.hudDirty = true;
    this.rumble(180, 0.52, 0.84);

    if (hitRes.died) {
      this.gameOver = true;
      this.hud.setPrompt(null);
      this.hud.setVehiclePrompt(null);
      this.onGameOver();
      this.hud.showGameOver('€' + this.cash.toLocaleString('it-IT'));
      this.sfx.sirenStop();
      if (this.emsSirenOn) {
        this.sfx.ambulanceSirenStop();
        this.emsSirenOn = false;
      }
      this.sirenLevel = 0;
      this.publishFpsHud(true);
    }
  }

  private checkGameOverRestart() {
    if (this.gameOver && (this.input.pressed('KeyR') || this.gpFrame.restartPressed)) {
      this.locationRestart();
    }
  }

  private locationRestart() {
    if (typeof window !== 'undefined' && window.location) window.location.reload();
  }


  /** skid marks + drift/burnout smoke + wall-scrape sparks for the driven car */
  private updateCarFx(_dt: number, car: ArcadeCar) {
    const speed = car.speedAbs;
    const rears = car.rearWheels();
    const driftInt = car.nfs.driftIntensity;
    const burnout = car.nfs.burnout;

    // skid marks (drifting, burnout launch, or hard braking)
    const wantMarks = (car.drifting && speed > 5.5) || burnout > 0.45 || (car.braking && speed > 7.5);
    if (wantMarks) {
      let moved = false;
      for (const w of rears) {
        const d = Math.hypot(w.x - this.lastSkidX, w.z - this.lastSkidZ);
        if (d > CONFIG.fx.skidMinDist) {
          const alpha = car.drifting ? clamp(0.42 + driftInt * 0.34, 0.42, 0.76) : car.braking ? 0.48 : 0.56;
          this.skids.add(w.x, w.z, car.heading, alpha, car.y + 0.03);
          moved = true;
        }
      }
      if (moved) { this.lastSkidX = rears[0].x; this.lastSkidZ = rears[0].z; }
    }

    // smoke from rear wheels (thick NFS drift plumes + burnout clouds)
    const driftingHard = car.drifting || driftInt > 0.22;
    const hardBrake = car.braking && speed > 7;
    if ((driftingHard && speed > 3.2) || hardBrake || burnout > 0.5) {
      const now = this.clockTime();
      const smokeInterval = driftingHard ? 0.038 : 0.055;
      if (now - this.lastSmokeT > smokeInterval) {
        this.lastSmokeT = now;
        for (const w of rears) {
          this.smoke.emit(w.x, car.y + 0.32, w.z, {
            up: driftingHard ? 2.1 + driftInt * 0.9 : 2.3,
            scale: driftingHard ? 1.2 + driftInt * 0.55 : 1.05,
            life: [0.65, 1.45],
          });
        }
      }
    }

    // Golden wall-scrape spark shower when grazing barriers/buildings at speed
    if (car.wallScrapeIntensity > 0.22 && speed > 5) {
      const sparkCount = car.wallScrapeIntensity > 0.65 ? 8 : 4;
      this.sparks.burst(car.x, car.y + 0.65, car.z, {
        count: sparkCount,
        color: 0xffcc5c,
        speed: 7.5,
        up: 3.2,
      });
    }
  }

  /** Collision damage: cars vs pedestrians/gangs/officers/animals/player (zero allocations) */
  private checkVehicleHits() {
    const fx = this.held ? this.held.x : this.player.x;
    const fz = this.held ? this.held.z : this.player.z;
    const maxDistSq = 155 * 155;
    if (this.held) this.checkSingleVehicleHits(this.held);
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (c === this.held || c.speedAbs <= 2.5) continue;
      const dx = c.x - fx, dz = c.z - fz;
      if (dx * dx + dz * dz > maxDistSq) continue;
      this.checkSingleVehicleHits(c);
    }
    for (let i = 0; i < this.traffic.cars.length; i++) {
      const c = this.traffic.cars[i];
      if ((c as any)._dormant || !c.group.visible) continue;
      const dx = c.x - fx, dz = c.z - fz;
      if (dx * dx + dz * dz > maxDistSq) continue;
      this.checkSingleVehicleHits(c);
    }
    for (let i = 0; i < this.police.live.length; i++) {
      this.checkSingleVehicleHits(this.police.live[i]);
    }
    const activeAmbs = this.emergency.activeCars;
    for (let i = 0; i < activeAmbs.length; i++) {
      this.checkSingleVehicleHits(activeAmbs[i]);
    }
    const activeFireTrucks = this.fireDept.activeCars;
    for (let i = 0; i < activeFireTrucks.length; i++) {
      this.checkSingleVehicleHits(activeFireTrucks[i]);
    }
  }

  /** Tests whether an entity circle (px, pz, entityR) overlaps either chassis circle of vehicle `v` (true zero-GC). */
  private carHitsCircle(
    v: ArcadeCar,
    px: number,
    pz: number,
    entityR: number,
  ): { hit: boolean; nx: number; nz: number } {
    const out = this._carHitRes;
    const reach = v.bodyRadius + entityR + 3.6;
    const cdx = px - v.x;
    const cdz = pz - v.z;
    if (cdx * cdx + cdz * cdz > reach * reach) {
      out.hit = false;
      return out;
    }
    const cc = v.collisionCircles;
    for (let i = 0; i < cc.length; i++) {
      const c = cc[i];
      const dx = px - c.x;
      const dz = pz - c.z;
      const min = c.r + entityR;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 1;
        out.hit = true;
        out.nx = dx / d;
        out.nz = dz / d;
        return out;
      }
    }
    out.hit = false;
    return out;
  }

  private checkSingleVehicleHits(v: ArcadeCar) {
    if (v.exploded) return;
    const speed = v.speedAbs;
    if (speed <= 2.5) return;

    // pedestrians (high speed kills permanently, moderate speed injures so 118 can revive)
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isDead || p.state === 'fall') continue;
      if (Math.abs(p.pos3.y - v.y) > 2.2) continue;
      const res = this.carHitsCircle(v, p.pos3.x, p.pos3.z, 0.45);
      if (res.hit) {
        const impulse = speed * 0.55 + 2.2;
        const outcome = p.hitByVehicle(res.nx * impulse, res.nz * impulse, speed);
        const massMul = Math.max(0.4, 1 / Math.sqrt(Math.max(0.4, v.mass)));
        v.addDamage(Math.min(10, (3.2 + speed * 0.34) * massMul));
        v.kickSuspension(-0.04, 0, 0.05);
        this.shakeIfPlayer(v, 0.28);
        this.sfx.impact(0.8);
        if (outcome === 'dead' || outcome === 'injured') {
          this.notifyPedestriansOfKilling(p.x, p.z, v.x, v.z, 26);
        }
        if (v === this.held && this.wanted.crimePedHit()) {
          this.hud.setWanted(this.wanted.level);
          this.police.setActiveCount(this.wanted.targetPoliceCount, this.wanted.level);
          if (this.wanted.level >= 1 && this.sirenLevel === 0) this.sfx.sirenStart();
          this.sirenLevel = this.wanted.level;
        }
      }
    }

    // Ambient Stadio Angelo Massimino footballers hit by a vehicle driven onto the pitch!
    if (this.ambientFootballMatch && speed > 3.5) {
      const spec = STRUCTURE_BY_ID.stadio_massimino;
      const fPlayers = this.ambientFootballMatch.players;
      for (let i = 0; i < fPlayers.length; i++) {
        const fp = fPlayers[i];
        if (fp.lifeState === 'dead' || fp.lifeState === 'loaded') continue;
        const wp = specLocalToWorld(fp.x, fp.z, spec);
        const res = this.carHitsCircle(v, wp.x, wp.z, 0.55);
        if (res.hit) {
          const imp = speed * 0.65 + 2.8;
          const dmg = speed >= 9.5 ? 2 : 1;
          this.hitAmbientFootballer(fp, dmg, res.nx * imp, res.nz * imp, v.x, v.z);
          this.shakeIfPlayer(v, 0.3);
          this.sfx.impact(0.85);
        }
      }
    }

    // gang members & police officers hit by moving vehicles
    if (speed > 4.2) {
      for (let i = 0; i < this.gangs.length; i++) {
        const g = this.gangs[i];
        if (!g.alive) continue;
        if (Math.abs(g.pos3.y - v.y) > 2.2) continue;
        const res = this.carHitsCircle(v, g.x, g.z, 0.52);
        if (res.hit) {
          const imp = speed * 0.55 + 2.4;
          if (speed > 7.5 ? g.killByImpact(res.nx * imp, res.nz * imp) : g.hit(res.nx * imp, res.nz * imp) === 'dead') {
            if (v === this.held) this.onGangKill(g);
          }
          const massMul = Math.max(0.4, 1 / Math.sqrt(Math.max(0.4, v.mass)));
          v.addDamage(Math.min(9, (3.0 + speed * 0.28) * massMul));
          this.shakeIfPlayer(v, 0.3);
          this.sfx.impact(0.85);
        }
      }

      // dismounted police officers hit by moving vehicles
      for (let i = 0; i < this.police.officers.length; i++) {
        const o = this.police.officers[i];
        if (!o.alive) continue;
        if (Math.abs(o.pos3.y - v.y) > 2.2) continue;
        const res = this.carHitsCircle(v, o.x, o.z, 0.52);
        if (res.hit) {
          const imp = speed * 0.55 + 2.4;
          if (speed > 7.5) o.killByImpact(res.nx * imp, res.nz * imp);
          else o.hit(res.nx * imp, res.nz * imp, 1);
          const massMul = Math.max(0.4, 1 / Math.sqrt(Math.max(0.4, v.mass)));
          v.addDamage(Math.min(9, (3.0 + speed * 0.28) * massMul));
          this.shakeIfPlayer(v, 0.3);
          this.sfx.impact(0.85);
          if (v === this.held) {
            this.wanted.crime(2);
            this.hud.setWanted(this.wanted.level);
            this.police.setActiveCount(this.wanted.targetPoliceCount, this.wanted.level);
          }
        }
      }
    }

    // animals — run-over / vehicle impact physics (can be injured or killed on contact!)
    const warnDistSq = (v.bodyRadius + 4.4) * (v.bodyRadius + 4.4);
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      if (!a.alive) continue;
      if (Math.abs(a.pos3.y - v.y) > 2.2) continue;
      const res = this.carHitsCircle(v, a.x, a.z, a.colRadius);
      if (res.hit) {
        const imp = speed * 0.62 + 2.4;
        const outcome = a.hitByVehicle(res.nx * imp, res.nz * imp, speed);
        this.sparks.burst(
          a.x,
          a.pos3.y + a.hitHeight * 0.5,
          a.z,
          { color: 0xd9383a, count: outcome === 'dead' ? 9 : 5, speed: 4.2, scale: 0.62 },
        );
        v.kickSuspension(-0.025, 0, 0.03);
        this.shakeIfPlayer(v, 0.16);
        this.sfx.impact(0.55);
        for (let k = 0; k < this.animals.length; k++) {
          const other = this.animals[k];
          if (!other.alive || other === a) continue;
          const odx = other.x - a.x;
          const odz = other.z - a.z;
          if (odx * odx + odz * odz < 14 * 14) other.startle(odx, odz);
        }
      } else {
        const dx = a.x - v.x;
        const dz = a.z - v.z;
        if (dx * dx + dz * dz < warnDistSq) {
          a.startle(dx, dz);
        }
      }
    }

    // player on foot
    if (!this.held && !this.gameOver && Math.abs(this.player.groundY - v.y) <= 2.2) {
      const res = this.carHitsCircle(v, this.player.pos3.x, this.player.pos3.z, 0.48);
      if (res.hit) {
        this.applyPlayerHit(26, res.nx, res.nz, v.x, v.z);
        this.player.setSpeedFromImpulse(res.nx * 6.5, res.nz * 6.5);
        this.rig.addShake(0.7);
        this.sfx.hurt();
        const massMul = Math.max(0.4, 1 / Math.sqrt(Math.max(0.4, v.mass)));
        v.addDamage(Math.min(10, (3.2 + speed * 0.34) * massMul));
        this.sfx.impact(0.8);
      }
    }
  }

  /** Zero-GC pushout of a point against world bounds, building AABBs, circle props, and optionally nearby vehicles */
  private resolvePointVsObstacles(x: number, z: number, r: number, includeCars: boolean, carListOverride?: ArcadeCar[]) {
    const bnd = this.city.bounds;
    let cx = clamp(x, bnd.xMin + r, bnd.xMax - r);
    let cz = clamp(z, bnd.zMin + r, bnd.zMax - r);
    let hit = cx !== x || cz !== z;

    const cols = this.city.colliders;
    getColliderGrid(cols).forEachInAABB(cx - r, cx + r, cz - r, cz + r, (b) => {
      const res = resolveCircleAgainstCollider(cx, cz, r, b);
      if (res) {
        hit = true;
        cx += res.pushX;
        cz += res.pushZ;
      }
    });

    getCircleGrid(this.city.circles).forEachInAABB(cx - r - 4, cx + r + 4, cz - r - 4, cz + r + 4, (c) => {
      const min = r + c.r;
      const dx = cx - c.x, dz = cz - c.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < min * min) {
        hit = true;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          const pen = min - d;
          cx += (dx / d) * pen;
          cz += (dz / d) * pen;
        } else {
          cx += min;
        }
      }
    });

    if (includeCars) {
      const checkCarList = (list: ArcadeCar[]) => {
        for (let i = 0; i < list.length; i++) {
          const car = list[i];
          if (car === this.held || !car.group.visible || (car as any)._dormant) continue;
          const reach = car.bodyRadius + r + 3.4;
          const cdx = cx - car.x;
          const cdz = cz - car.z;
          if (cdx * cdx + cdz * cdz > reach * reach) continue;
          const cc = car.collisionCircles;
          for (let j = 0; j < cc.length; j++) {
            const c = cc[j];
            const min = r + c.r;
            const dx = cx - c.x, dz = cz - c.z;
            const d2 = dx * dx + dz * dz;
            if (d2 < min * min && d2 > 1e-8) {
              hit = true;
              const d = Math.sqrt(d2);
              const pen = min - d;
              cx += (dx / d) * pen;
              cz += (dz / d) * pen;
            }
          }
        }
      };
      if (carListOverride) {
        checkCarList(carListOverride);
      } else {
        checkCarList(this.cars);
        checkCarList(this.traffic.cars);
        checkCarList(this.police.live);
        checkCarList(this.emergency.activeCars);
        checkCarList(this.fireDept.activeCars);
      }
    }

    this._colOut.x = cx;
    this._colOut.z = cz;
    this._colOut.hit = hit;
    return this._colOut;
  }

  /** Smooth zero-GC collision between ALL entities (player, pedestrians, animals, gangs, officers) & ALL solid world objects/vehicles */
  private resolveCharacterCollisions(fx: number, fz: number) {
    const activePeds = this._pedActive;
    const activeAnis = this._aniActive;
    const nearCars = this._nearbyColCars;
    activePeds.length = 0;
    activeAnis.length = 0;
    nearCars.length = 0;
    const rangeSq = 105 * 105;
    const carRangeSq = 115 * 115;

    // 0. Collect nearby visible vehicles (including exploded wrecks) once per frame so every character collides with them cleanly
    const gatherCars = (list: ArcadeCar[]) => {
      for (let i = 0; i < list.length; i++) {
        const car = list[i];
        if (!car.group.visible || (car as any)._dormant) continue;
        const dx = car.x - fx;
        const dz = car.z - fz;
        if (dx * dx + dz * dz < carRangeSq) nearCars.push(car);
      }
    };
    gatherCars(this.cars);
    gatherCars(this.traffic.cars);
    gatherCars(this.police.live);
    gatherCars(this.emergency.activeCars);
    gatherCars(this.fireDept.activeCars);
    if (this.held && this.held.group.visible && !nearCars.includes(this.held)) {
      nearCars.push(this.held);
    }

    // 1. Gather nearby pedestrians & keep them out of buildings, props, AND vehicles
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isLoaded) continue;
      const dx = p.x - fx, dz = p.z - fz;
      if (dx * dx + dz * dz < rangeSq) {
        activePeds.push(p);
        const includeVeh = !p.isDown && p.state !== 'fall' && p.state !== 'rest';
        const obs = this.resolvePointVsObstacles(p.x, p.z, 0.42, includeVeh, nearCars);
        if (obs.hit) {
          p.setPos(obs.x, obs.z, this.city.getGroundHeight(obs.x, obs.z));
          if (p.state === 'walk') p.advanceWaypoint();
        }
      }
    }

    // 2. Soft separation between nearby upright pedestrians
    const pedMin = 0.78;
    const pedMinSq = pedMin * pedMin;
    for (let i = 0; i < activePeds.length; i++) {
      const a = activePeds[i];
      if (a.state !== 'walk') continue;
      for (let j = i + 1; j < activePeds.length; j++) {
        const b = activePeds[j];
        if (b.state !== 'walk') continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < pedMinSq) {
          const d = Math.sqrt(d2);
          const nx = d > 1e-4 ? dx / d : 1;
          const nz = d > 1e-4 ? dz / d : 0;
          const halfPen = (pedMin - d) * 0.5;
          const ax = a.x - nx * halfPen, az = a.z - nz * halfPen;
          const bx = b.x + nx * halfPen, bz = b.z + nz * halfPen;
          a.setPos(ax, az, this.city.getGroundHeight(ax, az));
          b.setPos(bx, bz, this.city.getGroundHeight(bx, bz));
        }
      }
    }

    // 3. Keep nearby animals out of buildings, props, AND vehicles + separate from other animals & pedestrians
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      const dx = a.x - fx, dz = a.z - fz;
      if (dx * dx + dz * dz < rangeSq) {
        activeAnis.push(a);
        const obs = this.resolvePointVsObstacles(a.x, a.z, a.colRadius, a.alive, nearCars);
        if (obs.hit) {
          a.setPos(obs.x, obs.z, this.city.getGroundHeight(obs.x, obs.z));
        }
      }
    }
    for (let i = 0; i < activeAnis.length; i++) {
      const a = activeAnis[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < activeAnis.length; j++) {
        const b = activeAnis[j];
        if (!b.alive) continue;
        const minD = a.colRadius + b.colRadius;
        const dx = b.x - a.x, dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const nx = d > 1e-4 ? dx / d : 1;
          const nz = d > 1e-4 ? dz / d : 0;
          const halfPen = (minD - d) * 0.5;
          a.setPos(a.x - nx * halfPen, a.z - nz * halfPen, this.city.getGroundHeight(a.x - nx * halfPen, a.z - nz * halfPen));
          b.setPos(b.x + nx * halfPen, b.z + nz * halfPen, this.city.getGroundHeight(b.x + nx * halfPen, b.z + nz * halfPen));
        }
      }
      for (let j = 0; j < activePeds.length; j++) {
        const p = activePeds[j];
        if (p.isDown || p.state === 'fall' || p.state === 'rest') continue;
        const minD = a.colRadius + 0.42;
        const dx = a.x - p.x, dz = a.z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const nx = d > 1e-4 ? dx / d : 1;
          const nz = d > 1e-4 ? dz / d : 0;
          const pen = minD - d;
          a.setPos(a.x + nx * pen * 0.72, a.z + nz * pen * 0.72, this.city.getGroundHeight(a.x + nx * pen * 0.72, a.z + nz * pen * 0.72));
          p.setPos(p.x - nx * pen * 0.28, p.z - nz * pen * 0.28, this.city.getGroundHeight(p.x - nx * pen * 0.28, p.z - nz * pen * 0.28));
        }
      }
    }

    // 4. Keep living gang members out of buildings/props/vehicles & separated from each other and pedestrians
    for (let i = 0; i < this.gangs.length; i++) {
      const g = this.gangs[i];
      if (!g.alive) continue;
      const obs = this.resolvePointVsObstacles(g.x, g.z, 0.48, true, nearCars);
      if (obs.hit) g.setPos(obs.x, obs.z, this.city.getGroundHeight(obs.x, obs.z));
    }
    const gangMin = 0.88;
    const gangMinSq = gangMin * gangMin;
    for (let i = 0; i < this.gangs.length; i++) {
      const a = this.gangs[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.gangs.length; j++) {
        const b = this.gangs[j];
        if (!b.alive) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < gangMinSq) {
          const d = Math.sqrt(d2);
          const nx = d > 1e-4 ? dx / d : 1;
          const nz = d > 1e-4 ? dz / d : 0;
          const halfPen = (gangMin - d) * 0.5;
          a.setPos(a.x - nx * halfPen, a.z - nz * halfPen, this.city.getGroundHeight(a.x - nx * halfPen, a.z - nz * halfPen));
          b.setPos(b.x + nx * halfPen, b.z + nz * halfPen, this.city.getGroundHeight(b.x + nx * halfPen, b.z + nz * halfPen));
        }
      }
      for (let j = 0; j < activePeds.length; j++) {
        const p = activePeds[j];
        if (p.isDown || p.state === 'fall' || p.state === 'rest') continue;
        const dx = p.x - a.x, dz = p.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < gangMinSq) {
          const d = Math.sqrt(d2);
          const nx = d > 1e-4 ? dx / d : 1;
          const nz = d > 1e-4 ? dz / d : 0;
          const pen = gangMin - d;
          a.setPos(a.x - nx * pen * 0.45, a.z - nz * pen * 0.45, this.city.getGroundHeight(a.x - nx * pen * 0.45, a.z - nz * pen * 0.45));
          p.setPos(p.x + nx * pen * 0.55, p.z + nz * pen * 0.55, this.city.getGroundHeight(p.x + nx * pen * 0.55, p.z + nz * pen * 0.55));
        }
      }
    }

    // 4b. Keep dismounted police officers out of buildings/props/vehicles & separated from each other
    const officers = this.police.officers;
    for (let i = 0; i < officers.length; i++) {
      const o = officers[i];
      if (!o.alive) continue;
      const obs = this.resolvePointVsObstacles(o.x, o.z, 0.48, true, nearCars);
      if (obs.hit) o.setPos(obs.x, obs.z, this.city.getGroundHeight(obs.x, obs.z));
    }
    for (let i = 0; i < officers.length; i++) {
      const a = officers[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < officers.length; j++) {
        const b = officers[j];
        if (!b.alive) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < gangMinSq) {
          const d = Math.sqrt(d2);
          const nx = d > 1e-4 ? dx / d : 1;
          const nz = d > 1e-4 ? dz / d : 0;
          const halfPen = (gangMin - d) * 0.5;
          a.setPos(a.x - nx * halfPen, a.z - nz * halfPen, this.city.getGroundHeight(a.x - nx * halfPen, a.z - nz * halfPen));
          b.setPos(b.x + nx * halfPen, b.z + nz * halfPen, this.city.getGroundHeight(b.x + nx * halfPen, b.z + nz * halfPen));
        }
      }
    }

    // 5. Player on foot vs pedestrians, living animals, gang members & police officers
    if (this.held || this.gameOver) return;

    const pr = CONFIG.player.radius;
    let px = this.player.x, pz = this.player.z;
    let playerMoved = false;

    // Player vs Pedestrians (walk over permanently fallen bodies smoothly)
    const pPedMin = pr + 0.42;
    const pPedMinSq = pPedMin * pPedMin;
    for (let i = 0; i < activePeds.length; i++) {
      const ped = activePeds[i];
      if (ped.isDown || ped.state === 'fall' || ped.state === 'rest') continue;
      const dx = ped.x - px, dz = ped.z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < pPedMinSq) {
        const d = Math.sqrt(d2);
        const toPedX = d > 1e-4 ? dx / d : Math.sin(this.player.heading);
        const toPedZ = d > 1e-4 ? dz / d : Math.cos(this.player.heading);
        const pen = pPedMin - d;

        const toward = this.player.vX * toPedX + this.player.vZ * toPedZ;
        if (this.player.sprinting && this.player.speed > 9.5 && toward > 4.5) {
          const shove = this.player.speed * 0.45 + 1.8;
          ped.knock(toPedX * shove, toPedZ * shove);
          this.sfx.impact(0.42);
          px -= toPedX * pen * 0.25;
          pz -= toPedZ * pen * 0.25;
          playerMoved = true;
          this.player.slideAlongNormal(-toPedX, -toPedZ, 0.72);
          const obs = this.resolvePointVsObstacles(ped.x + toPedX * pen * 0.75, ped.z + toPedZ * pen * 0.75, 0.42, true, nearCars);
          ped.setPos(obs.x, obs.z, this.city.getGroundHeight(obs.x, obs.z));
        } else {
          px -= toPedX * pen * 0.42;
          pz -= toPedZ * pen * 0.42;
          playerMoved = true;
          this.player.slideAlongNormal(-toPedX, -toPedZ, 0.55);
          const obs = this.resolvePointVsObstacles(ped.x + toPedX * pen * 0.58, ped.z + toPedZ * pen * 0.58, 0.42, true, nearCars);
          ped.setPos(obs.x, obs.z, this.city.getGroundHeight(obs.x, obs.z));
        }
      }
    }

    // Player vs Living Animals (walk over dead animals smoothly)
    for (let i = 0; i < activeAnis.length; i++) {
      const a = activeAnis[i];
      if (!a.alive) continue;
      const ar = a.colRadius;
      const minD = pr + ar;
      const dx = a.x - px, dz = a.z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD) {
        const d = Math.sqrt(d2);
        const toAniX = d > 1e-4 ? dx / d : Math.sin(this.player.heading);
        const toAniZ = d > 1e-4 ? dz / d : Math.cos(this.player.heading);
        const pen = minD - d;
        a.startle(toAniX, toAniZ);
        px -= toAniX * pen * 0.25;
        pz -= toAniZ * pen * 0.25;
        playerMoved = true;
        this.player.slideAlongNormal(-toAniX, -toAniZ, 0.7);
        const obs = this.resolvePointVsObstacles(a.x + toAniX * pen * 0.75, a.z + toAniZ * pen * 0.75, ar, true, nearCars);
        a.setPos(obs.x, obs.z, this.city.getGroundHeight(obs.x, obs.z));
      }
    }

    // Player vs GangMembers
    const pGangMin = pr + 0.48;
    const pGangMinSq = pGangMin * pGangMin;
    for (let i = 0; i < this.gangs.length; i++) {
      const g = this.gangs[i];
      if (!g.alive) continue;
      const dx = g.x - px, dz = g.z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < pGangMinSq) {
        const d = Math.sqrt(d2);
        const toGangX = d > 1e-4 ? dx / d : Math.sin(this.player.heading);
        const toGangZ = d > 1e-4 ? dz / d : Math.cos(this.player.heading);
        const pen = pGangMin - d;
        px -= toGangX * pen * 0.55;
        pz -= toGangZ * pen * 0.55;
        playerMoved = true;
        this.player.slideAlongNormal(-toGangX, -toGangZ, 0.45);
        const obs = this.resolvePointVsObstacles(g.x + toGangX * pen * 0.45, g.z + toGangZ * pen * 0.45, 0.48, true, nearCars);
        g.setPos(obs.x, obs.z, this.city.getGroundHeight(obs.x, obs.z));
      }
    }

    // Player vs PoliceOfficers
    for (let i = 0; i < officers.length; i++) {
      const o = officers[i];
      if (!o.alive) continue;
      const dx = o.x - px, dz = o.z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < pGangMinSq) {
        const d = Math.sqrt(d2);
        const toOffX = d > 1e-4 ? dx / d : Math.sin(this.player.heading);
        const toOffZ = d > 1e-4 ? dz / d : Math.cos(this.player.heading);
        const pen = pGangMin - d;
        px -= toOffX * pen * 0.55;
        pz -= toOffZ * pen * 0.55;
        playerMoved = true;
        this.player.slideAlongNormal(-toOffX, -toOffZ, 0.45);
        const obs = this.resolvePointVsObstacles(o.x + toOffX * pen * 0.45, o.z + toOffZ * pen * 0.45, 0.48, true, nearCars);
        o.setPos(obs.x, obs.z, this.city.getGroundHeight(obs.x, obs.z));
      }
    }

    if (playerMoved) {
      const finalObs = this.resolvePointVsObstacles(px, pz, pr, true, nearCars);
      this.player.setPos(finalObs.x, finalObs.z, this.city.getGroundHeight(finalObs.x, finalObs.z, this.player.groundY));
    }
  }

  private shakeIfPlayer(v: ArcadeCar, amount: number) {
    if (this.held === v) this.rig.addShake(amount);
  }

  private emitCarSmoke(v: ArcadeCar) {
    if (v.exploded) {
      const h = v.getHoodWorld();
      this.smoke.emit(h.x, v.y + 1.3, h.z, { up: 1.1, scale: 1.15, life: [1.2, 2.2] });
      return;
    }
    const r = v.damageRatio;
    if (r > 0.16 && v.speedAbs > 1) {
      const h = v.getHoodWorld();
      this.smoke.emit(h.x, v.y + 1.25, h.z, { up: 1.5 + r * 2.2, scale: 0.75 + r * 0.8, life: [0.55, 1.1] });
    }
  }

  /** engine smoke + wreck smoke for damaged / wrecked cars */
  private updateEngineSmoke(dt: number) {
    this.engineSmokeT -= dt;
    if (this.engineSmokeT > 0) return;
    for (let i = 0; i < this.traffic.cars.length; i++) this.emitCarSmoke(this.traffic.cars[i]);
    for (let i = 0; i < this.police.live.length; i++) this.emitCarSmoke(this.police.live[i]);
    for (let i = 0; i < this.cars.length; i++) this.emitCarSmoke(this.cars[i]);
    const activeAmbs = this.emergency.activeCars;
    for (let i = 0; i < activeAmbs.length; i++) this.emitCarSmoke(activeAmbs[i]);
    const activeFires = this.fireDept.activeCars;
    for (let i = 0; i < activeFires.length; i++) this.emitCarSmoke(activeFires[i]);
    if (this.held) this.emitCarSmoke(this.held);
    this.engineSmokeT = 0.32;
  }

  /** Step progressive burn-down fire & lingering smolder on all burning or exploded vehicles */
  private updateCarFires(dt: number) {
    this.fireT -= dt;
    const emitFx = this.fireT <= 0;
    if (emitFx) this.fireT = 0.085;

    const processList = (list: ArcadeCar[]) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const c = list[i];
        if (!c || ((!c.onFire || c.exploded) && !c.isSmoldering)) continue;
        this.stepSingleCarFire(c, dt, emitFx);
      }
    };
    processList(this.traffic.cars);
    processList(this.cars);
    processList(this.wrecks);
    processList(this.police.live);
    processList(this.emergency.activeCars);
    processList(this.fireDept.activeCars);
    if (this.held && ((this.held.onFire && !this.held.exploded) || this.held.isSmoldering) && !this.cars.includes(this.held)) {
      this.stepSingleCarFire(this.held, dt, emitFx);
    }
  }

  private stepSingleCarFire(car: ArcadeCar, dt: number, emitFx: boolean) {
    const smolderingOnly = car.exploded && car.isSmoldering;
    const detonate = car.stepFire(dt);
    if (emitFx) {
      const hood = car.getHoodWorld();
      const intensity = smolderingOnly ? 0.55 : Math.max(0.25, car.fireIntensity);
      const count = smolderingOnly ? 1 : intensity > 0.65 ? 3 : 2;
      for (let k = 0; k < count; k++) {
        this.fire.emit(
          hood.x + (Math.random() - 0.5) * 0.85,
          car.y + 0.92 + Math.random() * 0.35,
          hood.z + (Math.random() - 0.5) * 0.85,
          { up: 2.5 + intensity * 3.4 + Math.random() * 1.2, scale: 0.72 + intensity * 0.95, life: 0.32 + Math.random() * 0.32 },
        );
      }
      this.smoke.emit(
        hood.x + (Math.random() - 0.5) * 0.55,
        car.y + 1.45,
        hood.z + (Math.random() - 0.5) * 0.55,
        { up: 2.2 + intensity * 2.0, scale: 1.0 + intensity * 0.9, life: [0.85, 1.65] },
      );
      this.fireLight.position.set(hood.x, car.y + 2.3, hood.z);
      this.fireLight.intensity = Math.max(this.fireLight.intensity, 6 + intensity * 11);
    }
    if (detonate) {
      this.onExplode(car);
    }
  }

  private hasLineOfSight(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): boolean {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.2) return true;
    const inv = 1 / dist;
    const rdx = dx * inv, rdy = dy * inv, rdz = dz * inv;
    let blocked = false;
    getColliderGrid(this.city.colliders).forEachAlongRayXZ(
      x1,
      z1,
      rdx,
      rdz,
      0.25,
      dist - 0.25,
      (col) => {
        const t = this.rayColliderT(x1, y1, z1, rdx, rdy, rdz, col, 0.25, dist - 0.25);
        if (t !== null) {
          blocked = true;
          return true;
        }
      },
    );
    return !blocked;
  }

  private handleNpcShot(shot: NpcShotEvent) {
    const maxDist = 36;
    let bestT = maxDist;

    // Occlude against building walls (spatial-grid OBB raycast)
    getColliderGrid(this.city.colliders).forEachAlongRayXZ(
      shot.fromX,
      shot.fromZ,
      shot.dirX,
      shot.dirZ,
      0.2,
      bestT,
      (col) => {
        const t = this.rayColliderT(shot.fromX, shot.fromY, shot.fromZ, shot.dirX, shot.dirY, shot.dirZ, col, 0.2, bestT);
        if (t !== null && t < bestT) bestT = t;
      },
    );

    // Check hit on player (or player's current vehicle)
    let hitPlayer = false;
    let hitVehicle: ArcadeCar | null = null;
    if (!this.gameOver) {
      if (this.held && !this.held.exploded) {
        const c = this.held;
        const t = this.rayCylinderT(shot.fromX, shot.fromY, shot.fromZ, shot.dirX, shot.dirY, shot.dirZ, c.x, c.z, c.y, c.y + 2.1, c.bodyRadius + 0.25, 0.2, bestT);
        if (t !== null && t < bestT) {
          bestT = t;
          hitVehicle = c;
        }
      } else {
        const py = this.player.groundY + this.fpsMovement.y;
        const hitboxH = getPlayerHitboxHeight(this.fpsMovement);
        const t = this.rayCylinderT(shot.fromX, shot.fromY, shot.fromZ, shot.dirX, shot.dirY, shot.dirZ, this.player.x, this.player.z, py, py + hitboxH, 0.56, 0.2, bestT);
        if (t !== null && t < bestT) {
          bestT = t;
          hitPlayer = true;
        }
      }
    }

    this._npcFrom.set(shot.fromX, shot.fromY, shot.fromZ);
    this._npcEnd.set(
      shot.fromX + shot.dirX * bestT,
      shot.fromY + shot.dirY * bestT,
      shot.fromZ + shot.dirZ * bestT,
    );
    // Vivid red-orange enemy tracers for crisp readability in FPS firefights
    this.combat.bullet(this._npcFrom, this._npcEnd, {
      color: shot.source === 'police' ? 0xff4b3e : 0xff9248,
      flashColor: 0xff7040,
      thickness: 1.25,
      life: 0.11,
    });

    const px = this.held ? this.held.x : this.player.x;
    const pz = this.held ? this.held.z : this.player.z;
    const dist = Math.hypot(shot.fromX - px, shot.fromZ - pz);
    this.sfx.enemyShot(dist);

    if (hitPlayer) {
      const scaledDmg = shot.source === 'police' ? shot.damage : Math.max(10, shot.damage * 0.65);
      this.applyPlayerHit(scaledDmg, shot.dirX, shot.dirZ, shot.fromX, shot.fromZ);
      this.sfx.hurt();
      this.rig.addShake(0.32);
    } else if (hitVehicle) {
      const res = hitVehicle.applyBulletHit(shot.damage * 0.45, false);
      this.sparks.burst(this._npcEnd.x, this._npcEnd.y, this._npcEnd.z, { color: 0xffd28a, count: 6, speed: 4.5, scale: 0.7 });
      this.rig.addShake(0.18);
      if (res.exploded) this.onExplode(hitVehicle);
      else if (res.ignited) this.hud.showToast('IL TUO VEICOLO È IN FIAMME!');
    }
  }

  private panicPedestriansNear(x: number, z: number, radius: number) {
    const r2 = radius * radius;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isDown) continue;
      const dx = p.x - x, dz = p.z - z;
      if (dx * dx + dz * dz < r2) {
        p.reactToIncident(x, z, 'threat', x, z);
      }
    }
  }

  /** Witness reaction to a killing/victim: ~50% flee in panic immediately, ~50% stop curiously around the body. */
  private notifyPedestriansOfKilling(victimX: number, victimZ: number, attackerX: number, attackerZ: number, radius = 30) {
    const r2 = radius * radius;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isDown) continue;
      const dx = p.x - victimX, dz = p.z - victimZ;
      if (dx * dx + dz * dz < r2) {
        p.reactToIncident(victimX, victimZ, 'killing', attackerX, attackerZ);
      }
    }
  }

  private alertGangSquad(groupId: number, tx: number, tz: number) {
    for (let i = 0; i < this.gangs.length; i++) {
      const g = this.gangs[i];
      if (g.alive && g.groupId === groupId) {
        g.alertTo(tx, tz);
      }
    }
  }

  private isSpotClearForNpc(x: number, z: number, pad = 1.1): boolean {
    const bnd = this.city.bounds;
    if (x < bnd.xMin + 10 || x > bnd.xMax - 10) return false;
    if (z < bnd.zMin + 10 || z > bnd.zMax - 10) return false;
    if (isPointInSea(x, z, -16)) return false;
    if (getColliderGrid(this.city.colliders).intersectsCircle(x, z, pad)) return false;
    if (getCircleGrid(this.city.circles).intersectsCircle(x, z, pad)) return false;
    return true;
  }

  private findRandomUrbanSpawn(avoidX: number, avoidZ: number, minDistFromPlayer: number, avoidDuomo: boolean): { x: number; z: number } | null {
    const routes = this.city.trafficRoutes ?? [];
    const blocks = this.city.blocks;
    for (let attempt = 0; attempt < 48; attempt++) {
      let cx = 0, cz = 0;
      if (routes.length > 0 && this.gangRng() < 0.65) {
        const r = routes[Math.floor(this.gangRng() * routes.length)];
        if (r.kind === 'polyline') {
          const pt = r.points[Math.floor(this.gangRng() * r.points.length)];
          cx = pt[0] + (this.gangRng() - 0.5) * 14;
          cz = pt[1] + (this.gangRng() - 0.5) * 14;
        } else {
          const along = r.min + this.gangRng() * Math.max(1, r.max - r.min);
          const sideOff = (r.width * 0.5 + 3.2) * (this.gangRng() < 0.5 ? 1 : -1);
          cx = r.axis === 'x' ? along : r.center + sideOff;
          cz = r.axis === 'x' ? r.center + sideOff : along;
        }
      } else if (blocks.length > 0) {
        const b = blocks[Math.floor(this.gangRng() * blocks.length)];
        const side = Math.floor(this.gangRng() * 4);
        const ox = b.w * 0.5 + 1.8;
        const oz = b.d * 0.5 + 1.8;
        const lx = b.x + (side === 0 ? ox : side === 1 ? -ox : (this.gangRng() - 0.5) * b.w);
        const lz = b.z + (side === 2 ? oz : side === 3 ? -oz : (this.gangRng() - 0.5) * b.d);
        const wp = etneaLocalToWorld(lx, lz);
        cx = wp.x;
        cz = wp.z;
      }

      if (avoidDuomo && isPedestrianOnlyPoint(cx, cz)) continue;
      if (Math.hypot(cx - avoidX, cz - avoidZ) < minDistFromPlayer) continue;
      if (!this.isSpotClearForNpc(cx, cz, 1.35)) continue;

      let tooCloseToSquad = false;
      for (let i = 0; i < this.gangs.length; i++) {
        const g = this.gangs[i];
        if (!g.alive) continue;
        if (Math.hypot(g.x - cx, g.z - cz) < 42) {
          tooCloseToSquad = true;
          break;
        }
      }
      if (tooCloseToSquad) continue;
      return { x: cx, z: cz };
    }
    return null;
  }

  private spawnRandomGangSquads(count: number, avoidX: number, avoidZ: number, avoidDuomo: boolean) {
    const minDist = avoidDuomo ? 72 : 85;
    for (let s = 0; s < count; s++) {
      const spot = this.findRandomUrbanSpawn(avoidX, avoidZ, minDist, avoidDuomo);
      if (!spot) continue;
      const gang = (Math.floor(this.gangRng() * 3) as GangId);
      const groupId = this.nextGangGroupId++;
      const gy = this.city.getGroundHeight(spot.x, spot.z);
      for (let i = 0; i < CONFIG.gangs.membersPerGroup; i++) {
        const seed = ((groupId * 997 + i * 31 + 17) ^ Math.floor(this.gangRng() * 100000)) >>> 0;
        const m = new GangMember(gang, spot.x, spot.z, mulberry32(seed), gy, groupId);
        const r = this.resolvePointVsObstacles(m.x, m.z, 0.55, false);
        if (r.hit) m.setPos(r.x, r.z, this.city.getGroundHeight(r.x, r.z));
        this.scene.add(m.group);
        this.csmManager?.applyToObject(m.group);
        this.gangs.push(m);
      }
    }
  }

  private maintainRandomGangSquads(dt: number, px: number, pz: number) {
    this.gangRespawnT -= dt;
    if (this.gangRespawnT > 0) return;
    this.gangRespawnT = 9.0;
    if (this.gangs.length >= 42) return; // keep permanent corpses + living enemies comfortably bounded

    const activeGroups = new Set<number>();
    for (let i = 0; i < this.gangs.length; i++) {
      if (this.gangs[i].alive) activeGroups.add(this.gangs[i].groupId);
    }
    if (activeGroups.size < 5) {
      this.spawnRandomGangSquads(1, px, pz, false);
    }
  }

  private onExplode(car: ArcadeCar) {
    const gy = car.y;
    const blastR = CONFIG.combat.blastRadius;
    // scorch decal + volumetric fire & smoke burst
    this.scorch.add(car.x, car.z, 1.15, gy + 0.03);
    for (let i = 0; i < 24; i++) {
      this.fire.emit(car.x, gy + 0.8 + Math.random() * 0.8, car.z, { up: 5.5 + Math.random() * 6.5, scale: 1.8 + Math.random() * 1.7, life: 0.45 + Math.random() * 0.75 });
    }
    for (let i = 0; i < 6; i++) {
      this.smoke.emit(car.x + (Math.random() - 0.5) * 1.8, gy + 1.5, car.z + (Math.random() - 0.5) * 1.8, { up: 2.8 + Math.random() * 2.2, scale: 2.1 + Math.random() * 1.5, life: [1.4, 2.5] });
    }
    this.fireLight.position.set(car.x, gy + 3.4, car.z);
    this.fireLight.intensity = 34;
    this.sfx.explosion();
    this.rig.addShake(0.95);
    this.triggerHitStop(0.055, 0.12);
    this.rumble(360, 0.85, 1.0);
    const wasTrafficOrPolice =
      this.traffic.cars.includes(car) || this.police.live.includes(car);
    this.traffic.cleanupWrecks();
    if (this.police.live.includes(car)) this.police.removeExploded(car);
    if (wasTrafficOrPolice && !this.cars.includes(car) && !this.wrecks.includes(car)) {
      this.wrecks.push(car);
      while (this.wrecks.length > 10) {
        const old = this.wrecks.shift()!;
        old.group.userData.__disposed = true;
        this.scene.remove(old.group);
      }
    }

    // 1. Blast shockwave vs pedestrians (fatal inside blastR -> permanent ground bodies; panic within 32m)
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      if (p.isDead) continue;
      const dx = p.x - car.x, dz = p.z - car.z;
      const d = Math.hypot(dx, dz);
      if (d < blastR) {
        const nx = dx / (d || 1), nz = dz / (d || 1);
        const f = 5.5 + (1 - d / blastR) * 5.0;
        p.kill(nx * f, nz * f);
      } else if (d < 32) {
        p.fleeFrom(car.x, car.z);
      }
    }

    // 2. Blast shockwave vs gang members & dismounted police officers
    for (let i = 0; i < this.gangs.length; i++) {
      const g = this.gangs[i];
      if (!g.alive) continue;
      const dx = g.x - car.x, dz = g.z - car.z;
      const d = Math.hypot(dx, dz);
      if (d < blastR) {
        const nx = dx / (d || 1), nz = dz / (d || 1);
        if (g.killByImpact(nx * 7, nz * 7)) this.onGangKill(g);
      }
    }
    for (let i = 0; i < this.police.officers.length; i++) {
      const o = this.police.officers[i];
      if (!o.alive) continue;
      const dx = o.x - car.x, dz = o.z - car.z;
      const d = Math.hypot(dx, dz);
      if (d < blastR) {
        const nx = dx / (d || 1), nz = dz / (d || 1);
        o.killByImpact(nx * 7, nz * 7);
      }
    }
    if (this.ambientFootballMatch) {
      const spec = STRUCTURE_BY_ID.stadio_massimino;
      const fPlayers = this.ambientFootballMatch.players;
      for (let i = 0; i < fPlayers.length; i++) {
        const fp = fPlayers[i];
        if (fp.lifeState === 'dead' || fp.lifeState === 'loaded') continue;
        const wp = specLocalToWorld(fp.x, fp.z, spec);
        const dx = wp.x - car.x, dz = wp.z - car.z;
        const d = Math.hypot(dx, dz);
        if (d < blastR) {
          const nx = dx / (d || 1), nz = dz / (d || 1);
          this.hitAmbientFootballer(fp, 2, nx * 8, nz * 8, car.x, car.z);
        }
      }
    }

    // 3. Chain-reaction fire & shockwave on nearby vehicles
    const damageNearbyCars = (list: ArcadeCar[]) => {
      for (let i = 0; i < list.length; i++) {
        const other = list[i];
        if (other === car || other.exploded) continue;
        const dx = other.x - car.x, dz = other.z - car.z;
        const d = Math.hypot(dx, dz);
        if (d < blastR + 2.5) {
          const nx = dx / (d || 1), nz = dz / (d || 1);
          const falloff = clamp(1 - d / (blastR + 2.5), 0.15, 1);
          other.applyCollisionImpulse(nx * falloff * 11, nz * falloff * 11);
          other.addDamage(falloff * 78);
          if (!other.exploded && !other.onFire && d < blastR) {
            other.ignite(2.2 + Math.random() * 1.8);
          }
        }
      }
    };
    damageNearbyCars(this.traffic.cars);
    damageNearbyCars(this.cars);
    damageNearbyCars(this.police.live);
    damageNearbyCars(this.emergency.activeCars);
    damageNearbyCars(this.fireDept.activeCars);

    // 4. Player inside or near the blast radius
    if (this.held === car) {
      this.held = null;
      if (typeof document !== 'undefined') {
        document.body.classList.remove('in-vehicle');
      }
      this.hud.setVehiclePrompt(null);
      car.exit();
      const fx = car.forwardX, fz = car.forwardZ;
      const px = car.x - fx * 3.4, pz = car.z - fz * 3.4;
      this.player.place(px, pz, car.heading, this.city.getGroundHeight(px, pz));
      this.player.setSpeedFromImpulse(-fx * 4.5, -fz * 4.5);
      this.player.group.visible = true;
      this.applyPlayerHit(42, -fx, -fz, car.x, car.z);
      this.hud.setHint(this.defaultHint());
    } else if (!this.gameOver) {
      const px = this.held ? this.held.x : this.player.x;
      const pz = this.held ? this.held.z : this.player.z;
      const dx = px - car.x, dz = pz - car.z;
      const d = Math.hypot(dx, dz);
      if (d < blastR) {
        const nx = dx / (d || 1), nz = dz / (d || 1);
        this.applyPlayerHit(45 * (1.2 - 0.5 * (d / blastR)), nx, nz, car.x, car.z);
        if (!this.held) this.player.setSpeedFromImpulse(nx * 6.5, nz * 6.5);
      }
    }
  }

  private readonly onAudioUnlock = () => {
    if (!this.disposed) this.sfx.ensure();
  };
  private loopRafId: number | null = null;
  private loopTimerId: number | null = null;
  private loopSync: WebGLSync | null = null;

  private _elapsed = 0;
  private clockTime() { return this._elapsed; }

  private renderFrame() {
    if (this.deferExternalRender) return;
    this.postFX.render();
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (!this.isSoftwareGl) {
      this.loopRafId = requestAnimationFrame(this.loop);
      return;
    }
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      this.loopSync = sync;
      gl.flush();
      let tries = 0;
      const poll = () => {
        if (this.disposed) {
          if (sync) {
            gl.deleteSync(sync);
            if (this.loopSync === sync) this.loopSync = null;
          }
          return;
        }
        tries++;
        const status = sync ? gl.clientWaitSync(sync, 0, 0) : gl.ALREADY_SIGNALED;
        if (
          status === gl.ALREADY_SIGNALED ||
          status === gl.CONDITION_SATISFIED ||
          status === gl.WAIT_FAILED ||
          tries >= 45
        ) {
          if (sync) {
            gl.deleteSync(sync);
            if (this.loopSync === sync) this.loopSync = null;
          }
          this.loopTimerId = window.setTimeout(() => {
            if (!this.disposed) this.loopRafId = requestAnimationFrame(this.loop);
          }, 420);
        } else {
          this.loopTimerId = window.setTimeout(poll, 24);
        }
      };
      this.loopTimerId = window.setTimeout(poll, 32);
    } else {
      this.loopTimerId = window.setTimeout(() => {
        if (!this.disposed) this.loopRafId = requestAnimationFrame(this.loop);
      }, 420);
    }
  }

  private runFrame(realDt: number) {
    if (this.waitingForStart) {
      fpsWeaponViewState.visible = false;
      this.touch.setContext({
        inVehicle: false,
        inFootballMatch: false,
        canBoard: false,
        cameraMode: this.settings.cameraMode,
        paused: true,
        gameOver: false,
      });
      if (!this.isSoftwareGl) {
        const pGroundY = this.city.getGroundHeight(this.player.x, this.player.z);
        this.updateEnvironmentAndLighting(realDt, this.player.x, pGroundY, this.player.z, false);
        this.renderFrame();
      }
      this.input.frameEnd();
      return;
    }

    const now = performance.now();

    // Automatic device recognition — Mouse & Keyboard always have top priority
    this.gpFrame = this.gamepad.poll(realDt);
    this.touchFrame = this.touch.poll();

    const mousePriority = !this.paused && this.input.isMousePriorityActive(now);
    const kbMouseActivity = !this.paused && this.input.consumeKeyboardMouseActivity();

    if (mousePriority || kbMouseActivity) {
      if (this.settings.touchControls !== 'on') {
        this.touch.setDesktopActive();
        if (this.activeInput !== 'keyboard') {
          this.activeInput = 'keyboard';
          this.hud.setHint(this.currentLocationHint());
        }
      }
    } else if (this.gpFrame.active) {
      if (this.activeInput !== 'gamepad') {
        this.activeInput = 'gamepad';
        if (this.isLocked()) this.unlockPointer();
        this.hud.setHint(this.currentLocationHint());
      }
      this.sfx.ensure();
    } else if (this.touchFrame.active) {
      if (this.activeInput !== 'touch') {
        this.activeInput = 'touch';
        if (this.isLocked()) this.unlockPointer();
        this.hud.setHint(this.currentLocationHint());
      }
    }

    // Full-screen map & pause toggles (M / Select / Touch Mappa, Esc / P / Start / B)
    if (this.fullMapOpen) {
      cataniaMapGamepadBridge.connected = this.gpFrame.connected;
      cataniaMapGamepadBridge.family = this.gpFrame.family;
      if (this.gpFrame.mapPressed || this.gpFrame.backPressed) {
        this.setFullMapOpen(false, false);
      } else if (this.gpFrame.pausePressed) {
        this.setFullMapOpen(false, false);
        this.setPaused(true);
      } else {
        cataniaMapGamepadBridge.panX = this.gpFrame.moveX;
        cataniaMapGamepadBridge.panY = this.gpFrame.moveY;
        cataniaMapGamepadBridge.zoomDelta = this.gpFrame.throttle - this.gpFrame.brake;
        if (this.gpFrame.navX !== 0) {
          cataniaMapGamepadBridge.navXDir = this.gpFrame.navX;
          cataniaMapGamepadBridge.navXSeq++;
        }
        if (this.gpFrame.navY !== 0) {
          cataniaMapGamepadBridge.navYDir = this.gpFrame.navY;
          cataniaMapGamepadBridge.navYSeq++;
        }
        if (this.gpFrame.lbPressed) cataniaMapGamepadBridge.lbSeq++;
        if (this.gpFrame.rbPressed) cataniaMapGamepadBridge.rbSeq++;
        if (this.gpFrame.confirmPressed) cataniaMapGamepadBridge.confirmSeq++;
        if (this.gpFrame.reloadPressed) cataniaMapGamepadBridge.switchFocusSeq++;
        if (this.gpFrame.interactPressed) cataniaMapGamepadBridge.centerPlayerSeq++;
        if (this.gpFrame.cameraPressed) cataniaMapGamepadBridge.fitCitySeq++;
      }
      this.touch.setContext({
        inVehicle: !!this.held,
        inFootballMatch: !!this.footballMatch,
        canBoard: false,
        cameraMode: this.settings.cameraMode,
        paused: true,
        gameOver: this.gameOver,
      });
      if (!this.isSoftwareGl && this.dirtyPausedFrame) {
        this.dirtyPausedFrame = false;
        this.renderFrame();
      }
      this.input.frameEnd();
      return;
    }

    if (!this.paused) {
      if (
        !this.gameOver &&
        !this.footballMatch &&
        (this.gpFrame.mapPressed || this.touchFrame.mapPressed)
      ) {
        this.setFullMapOpen(true, false);
        this.input.frameEnd();
        return;
      }
      if (this.input.pressed('Escape') || this.input.pressed('KeyP') || this.gpFrame.pausePressed || this.touchFrame.pausePressed) {
        this.setPaused(true);
      }
    } else if (this.gpFrame.mapPressed && !this.footballMatch) {
      this.setPaused(false, false);
      this.setFullMapOpen(true, false);
    } else if (this.gpFrame.pausePressed || this.gpFrame.backPressed) {
      this.setPaused(false);
    } else {
      this.pauseMenu.handleGamepad(this.gpFrame);
    }

    if (this.paused) {
      this.touch.setContext({
        inVehicle: !!this.held,
        inFootballMatch: !!this.footballMatch,
        canBoard: false,
        cameraMode: this.settings.cameraMode,
        paused: true,
        gameOver: this.gameOver,
      });
      if (!this.isSoftwareGl && this.dirtyPausedFrame) {
        this.dirtyPausedFrame = false;
        this.renderFrame();
      }
      this.input.frameEnd();
      return;
    }

    let dt = realDt;
    if (this.hitStopRemaining > 0) {
      this.hitStopRemaining = Math.max(0, this.hitStopRemaining - realDt);
      dt = realDt * (this.hitStopRemaining > 0 ? this.hitStopScale : 1);
    }

    this._elapsed += dt;
    this.tick(dt, realDt);
  }

  private loop = () => {
    if (this.disposed) return;
    if (!this.isSoftwareGl) this.loopRafId = requestAnimationFrame(this.loop);

    const now = performance.now();
    const realDt = Math.min((now - this.clock.last) / 1000, 0.05);
    this.clock.last = now;

    this.runFrame(realDt);
    if (this.isSoftwareGl && !this.disposed) {
      if (this.paused) {
        this.loopTimerId = window.setTimeout(() => {
          if (!this.disposed) this.loopRafId = requestAnimationFrame(this.loop);
        }, 240);
      } else {
        this.scheduleNextFrame();
      }
    }
  };
}