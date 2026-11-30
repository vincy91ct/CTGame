import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CONFIG, COLORS } from '../config';
import { clamp, damp } from '../utils';
import { buildCity, type City } from '../world/City';
import { ArcadeCar } from '../vehicles/ArcadeCar';
import { Player } from '../player/Player';
import { CameraRig } from '../player/CameraRig';
import { SkidMarks } from '../fx/SkidMarks';
import { Smoke } from '../fx/Smoke';
import { Input } from './Input';
import { HUD } from '../ui/HUD';
import { Sfx } from './Audio';
import { Fire } from '../fx/Fire';
import { Scorch } from '../fx/Scorch';
import { TrafficDirector } from '../traffic/TrafficDirector';
import { Pedestrian } from '../people/Pedestrian';
import { Animal } from '../people/Animal';
import { BirdFlock } from '../people/Birds';
import { GangMember, type GangId } from '../people/GangMember';
import { Combat } from './Combat';
import { WantedSystem } from './WantedSystem';
import { PoliceAI } from './PoliceAI';
import { Pickups } from './Pickups';
import { Sparks } from '../fx/Sparks';
import { ObjectiveArrow } from '../fx/ObjectiveArrow';
import { mulberry32 } from '../utils';
import { DEFAULT_SETTINGS, loadSettings, qualityPixelRatio, saveSettings, type GameSettings } from './Settings';
import { PauseMenu } from '../ui/PauseMenu';

export class Game {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private composer: EffectComposer;
  private input = new Input();
  private city: City;
  private cars: ArcadeCar[] = [];
  private player = new Player();
  private rig: CameraRig;
  private skids = new SkidMarks();
  private smoke = new Smoke();
  private hud: HUD;
  private sun: THREE.DirectionalLight;
  private clock = { last: performance.now() };
  private held: ArcadeCar | null = null;
  private gunOnCamera = false;
  private expectLockRelease = false;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private aimPoint = new THREE.Vector3(0, 0, 10);
  private lastSkidX = 0;
  private lastSkidZ = 0;
  private lastSmokeT = 0;
  private frameCount = 0;

  private sfx = new Sfx();
  private fire = new Fire();
  private scorch = new Scorch(16);
  private fireLight = new THREE.PointLight(0xffc070, 0, 16, 2);
  private traffic!: TrafficDirector;
  private pedestrians: Pedestrian[] = [];
  private animals: Animal[] = [];
  private birds: BirdFlock[] = [];
  private engineSmokeT = 0;
  private fireT = 0;

  // ——— Step 4: combat & wanted ———
  private combat!: Combat;
  private wanted = new WantedSystem();
  private police!: PoliceAI;
  private sparks = new Sparks();
  private arrow = new ObjectiveArrow();
  private pickups = new Pickups();
  private gangs: GangMember[] = [];
  private gangTerritories: { center: { x: number; z: number }; gang: GangId }[] = [];
  private playerHp: number = CONFIG.combat.maxHp;
  private armor: number = 0; // 0..100
  private playerInvuln = 0;
  private gameOver = false;
  private comboMult = 1;
  private comboT = 0;
  private killStreak = 0;
  private gangPct: number[] = [...CONFIG.gangs.respectStart];
  private cash = CONFIG.cash;
  private recoilHud = 0;
  private aimPrev = new THREE.Vector3();
  private sirenLevel = 0;

  // ————— settings & pause —————
  private settings: GameSettings = loadSettings();
  private paused = false;
  private pauseMenu!: PauseMenu;
  private gtaoPass: GTAOPass;
  /** pointer capture: requested from keydown/click gestures, never from the loop */

  constructor(container: HTMLElement) {
    this.container = container;

    // renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    // scene
    this.scene.background = new THREE.Color(COLORS.sky);
    this.scene.fog = new THREE.Fog(COLORS.fog, 160, 430);

    // lights
    const hemi = new THREE.HemisphereLight(COLORS.hemiSky, COLORS.hemiGround, 0.95);
    this.scene.add(hemi);
    this.sun = new THREE.DirectionalLight(COLORS.sun, 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -80; sc.right = 80; sc.top = 80; sc.bottom = -80;
    sc.near = 10; sc.far = 260;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.35;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // world
    this.city = buildCity();
    this.scene.add(this.city.group);

    // cars
    for (const spawn of this.city.parkedCars) {
      const car = new ArcadeCar(spawn.type, spawn.x, spawn.z, spawn.heading);
      this.scene.add(car.group);
      this.cars.push(car);
    }

    // player — standing on Via Dusmet right in front of the Duomo, facing the square
    this.player.place(0, 2.4, Math.PI);
    this.scene.add(this.player.group);

    // fx
    this.scene.add(this.skids.group);
    this.scene.add(this.smoke.group);

    // camera rig
    this.rig = new CameraRig(CONFIG.camera.fov, window.innerWidth / window.innerHeight);
    this.rig.snapTo(0, 2.4); // plaza-centre spawn
    this.rig.setColliders(this.city.colliders);
    this.rig.yaw = 0; this.rig.pitch = 0.32;
    this.scene.add(this.rig.camera);

    // HUD
    this.hud = new HUD(container);
    this.hud.setCash(CONFIG.cash);
    this.hud.setWanted(0);
    this.hud.setAmmo(12);
    this.hud.setArmor(0);
    this.hud.setHint(this.defaultHint());

    // Step 3: AI, people, animals, birds, traffic, audio
    this.sfx.ensure();
    this.scene.add(this.fire.group);
    this.scene.add(this.scorch.group);
    this.scene.add(this.fireLight);
    window.addEventListener('keydown', () => this.sfx.ensure(), { once: true });
    window.addEventListener('mousedown', () => this.sfx.ensure(), { once: true });

    // traffic
    this.traffic = new TrafficDirector(this.city, () => this.held, this.sfx, (car) => { this.onExplode(car); });
    this.traffic.setScene(this.scene);

    // pedestrians — two on the Duomo square + the rest in the baroque blocks
    const rng = mulberry32(99);
    const blocks: Array<{ x: number; z: number }> = this.city.blocks.filter(b => b.type === 'buildings' || b.type === 'historic-buildings' || b.type === 'plaza').map(b => ({ x: b.x, z: b.z }));
    const anchor = new Pedestrian(-5.5, -11.5, mulberry32(101));
    const anchor2 = new Pedestrian(4, -15.5, mulberry32(202));
    this.pedestrians.push(anchor, anchor2);
    this.scene.add(anchor.group);
    this.scene.add(anchor2.group);
    for (let i = 0; i < 12; i++) {
      const b = blocks[Math.floor(rng() * blocks.length)];
      this.pedestrians.push(new Pedestrian(b.x, b.z, mulberry32(i * 137 + 5)));
      this.scene.add(this.pedestrians[this.pedestrians.length - 1].group);
    }
    // animals — one dog and one cat on the Duomo, the rest in the parks
    const parkBlocks = this.city.blocks.filter(b => b.type === 'park').map(b => ({ x: b.x, z: b.z }));
    const centerDog = new Animal('dog', -8, -13, mulberry32(9));
    const centerCat = new Animal('cat', 12, -13, mulberry32(21));
    this.animals.push(centerDog, centerCat);
    this.scene.add(centerDog.group);
    this.scene.add(centerCat.group);
    for (let i = 0; i < 4; i++) {
      const b = parkBlocks[Math.floor(rng() * parkBlocks.length)] ?? { x: 60, z: -60 };
      const species = rng() < 0.5 ? 'dog' : 'cat';
      this.animals.push(new Animal(species, b.x, b.z, mulberry32(i * 311 + 7)));
      this.scene.add(this.animals[this.animals.length - 1].group);
    }
    // birds — over the historic center and the parks
    this.birds.push(new BirdFlock(-40, -80, mulberry32(3)));
    this.birds.push(new BirdFlock(60, -30, mulberry32(11)));
    this.birds.push(new BirdFlock(0, 60, mulberry32(31)));
    for (const f of this.birds) this.scene.add(f.group);

    // ————— Step 4: combat, wanted, gangs, police, pickups —————
    this.scene.add(this.sparks.group);
    this.scene.add(this.arrow.group);
    this.scene.add(this.pickups.group);

    this.combat = new Combat(this.scene);
    this.player.setGunVisible(true);

    this.police = new PoliceAI(this.city, (speed, car) => this.onRam(speed, car));
    this.police.attach(this.scene);

    // gang territories — real neighborhoods: the port (Crimson), the east park (Jade), the castle quarter (Azure)
    const gangTerrs: { center: { x: number; z: number }; gang: GangId }[] = [
      { center: { x: 10.6, z: 86.1 }, gang: 0 },   // Crimson — Porto di Catania docks
      { center: { x: 69.1, z: -85.75 }, gang: 1 },  // Jade — Parco Bellini
      { center: { x: -10.6, z: 31.25 }, gang: 2 },  // Azure — Castello Ursino
    ];
    this.gangTerritories = gangTerrs;

    for (const t of gangTerrs) {
      for (let i = 0; i < CONFIG.gangs.membersPerGang; i++) {
        const m = new GangMember(t.gang, t.center.x, t.center.z, mulberry32(t.gang * 1000 + i * 17 + 3));
        this.scene.add(m.group);
        this.gangs.push(m);
      }
    }

    // HUD gang reputation bars start at the configured levels
    CONFIG.gangs.respectStart.forEach((pct, i) => this.hud.setGang(i, pct));

    // territory marker rings
    for (const t of gangTerrs) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(CONFIG.gangs.patrolRadius + 1.6, CONFIG.gangs.patrolRadius + 2.7, 48),
        new THREE.MeshBasicMaterial({ color: CONFIG.gangs.colors[t.gang], transparent: true, opacity: 0.32, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(t.center.x, 0.1, t.center.z);
      this.scene.add(ring);
    }

    // pickups: 2x armor + 1x health inside the Duomo square
    this.pickups.add('armor', -9, -7);
    this.pickups.add('armor', 12, -25);
    this.pickups.add('health', 2, -6.5);

    this.hud.setAmmo(this.combat.mag, this.combat.reserve);
    this.hud.setArmor(this.armor);
    this.hud.setHint(this.defaultHint());

    // post-processing
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.rig.camera));
    this.gtaoPass = new GTAOPass(this.scene, this.rig.camera, Math.floor(window.innerWidth / 2), Math.floor(window.innerHeight / 2));
    const gtao = this.gtaoPass;
    gtao.updateGtaoMaterial({
      radius: 1.1,
      distanceExponent: 2.0,
      thickness: 0.75,
      distanceFallOff: 1.15,
      scale: 1.0,
      samples: 16,
    });
    gtao.blendIntensity = 1.0;
    // FX (sprites / flat decals) have no usable normals — exclude them from the G-buffer pass
    const origRender = gtao.render.bind(gtao);
    gtao.render = (renderer: any, writeBuffer: any, readBuffer: any, deltaTime: any, maskActive: any) => {
      this.skids.group.visible = false;
      this.smoke.group.visible = false;
      this.sparks.group.visible = false;
      this.arrow.group.visible = false;
      origRender(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
      this.skids.group.visible = true;
      this.smoke.group.visible = true;
      this.sparks.group.visible = true;
      this.arrow.group.visible = this.arrow.visible;
    };
    this.composer.addPass(gtao);
    this.composer.addPass(new OutputPass());

    // ————— pause menu & settings —————
    this.pauseMenu = new PauseMenu(container, this.settings, {
      onResume: () => this.setPaused(false),
      onRestart: () => this.locationRestart(),
      onResetSettings: () => this.resetSettings(),
      onChange: (s) => {
        this.settings = s;
        this.applySettings();
      },
      beep: () => this.sfx.beep(),
    });
    window.addEventListener('resize', this.onResize);
    window.addEventListener('fullscreenchange', this.onFullscreenChange);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('keydown', this.onCaptureKeydown);
    window.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('click', this.onCanvasClick);
    if (this.settings.fullscreen && !document.fullscreenElement) {
      // fullscreen without a user gesture is rejected — don't pretend it is on
      this.settings.fullscreen = false;
      saveSettings(this.settings);
    }
    this.applySettings();

    this.clock.last = performance.now();
    this.loop();
  }

  /** push settings → live engine effects (volumes, shadows, quality, shake, HUD) */
  private applySettings() {
    const s = this.settings;
    this.sfx.setMasterVolume(s.masterVolume);
    this.sfx.setSfxVolume(s.sfxVolume);
    this.rig.shakeEnabled = s.screenShake;
    this.rig.aimPeekScale = s.mouseSensitivity;
    this.rig.mode = s.cameraMode;
    this.sun.castShadow = s.shadows;
    this.gtaoPass.enabled = s.ambientOcclusion;

    const pr = qualityPixelRatio(s.quality);
    this.renderer.setPixelRatio(pr);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(window.innerWidth, window.innerHeight);

    // fullscreen — only achievable inside a user gesture
    const isFs = !!document.fullscreenElement;
    if (s.fullscreen && !isFs) {
      const p = this.renderer.domElement.requestFullscreen?.();
      if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => {});
    } else if (!s.fullscreen && isFs) {
      const p = document.exitFullscreen?.();
      if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => {});
    }

    this.hud.setHintsVisible(s.hudHints);
    saveSettings(s);
  }

  private defaultHint(): string {
    const s = this.settings.cameraMode;
    if (s === 'top') return 'Piazza del Duomo · Catania — W A S D move · mouse — aim · click — shoot · R — reload · C — camera · Shift — sprint · E — enter vehicle';
    return 'Piazza del Duomo · Catania — W A S D move · mouse — look · click — shoot · R — reload · C — camera · Shift — sprint · E — enter vehicle';
  }

  private lookSensitivity(): number {
    return CONFIG.shooter.lookSens * this.settings.mouseSensitivity;
  }

  private isLocked() { return document.pointerLockElement === this.renderer.domElement; }

  /** request pointer capture — top-down (twin-stick) keeps the cursor; called from user gestures */
  private lockPointer() {
    if (this.paused || this.gameOver) return;
    if (this.settings.cameraMode === 'top' && !this.held) return; // twin-stick needs the cursor
    if (this.isLocked()) return;
    const el = this.renderer.domElement as HTMLElement & { requestPointerLock?: () => Promise<void> | void };
    try {
      const p = el.requestPointerLock?.();
      if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => {});
    } catch { /* pointer lock unavailable — fall back to cursor aim */ }
  }

  private unlockPointer() {
    if (!document.pointerLockElement) return;
    this.expectLockRelease = true;
    document.exitPointerLock();
  }

  private onPointerLockChange = () => {
    if (this.expectLockRelease) { this.expectLockRelease = false; return; }
    const locked = this.isLocked();
    if (!locked && !this.paused && !this.gameOver) {
      this.setPaused(true); // Escape exited the pointer lock → pause the game
    }
  };

  private onCaptureKeydown = (e: KeyboardEvent) => {
    if (this.paused || this.gameOver) return;
    if (e.code === 'Escape' || e.code === 'KeyP') return; // handled by the pause toggle, never by capture
    this.lockPointer();
  };

  private onCanvasClick = () => { this.lockPointer(); };

  private onGameOver() {
    // cursor back for the restart screen
    this.unlockPointer();
  }

  private resetSettings() {
    this.settings = { ...DEFAULT_SETTINGS };
    this.applySettings();
    this.pauseMenu.setSettings(this.settings);
  }

  private onFullscreenChange = () => {
    const isFs = !!document.fullscreenElement;
    this.settings.fullscreen = isFs;
    saveSettings(this.settings);
    this.pauseMenu.syncFullscreenSwitch(isFs);
  };

  private onVisibilityChange = () => {
    if (document.hidden && !this.paused) this.setPaused(true);
  };

  /** open/close the pause menu — freezes the world, suspends audio, drops stale input */
  private setPaused(v: boolean) {
    if (this.paused === v) return;
    this.paused = v;
    if (v) {
      this.unlockPointer();
      this.input.enabled = false;
      this.input.clear();
      this.sfx.suspend();
      this.hud.setCrosshair(0, 0, false);
      this.hud.setLockHint(false);
      this.pauseMenu.setSettings({ ...this.settings });
      this.pauseMenu.show();
      window.addEventListener('keydown', this.onPauseKeydown);
    } else {
      window.removeEventListener('keydown', this.onPauseKeydown);
      this.pauseMenu.hide();
      this.input.enabled = true;
      this.input.clear();
      this.sfx.resume();
      this.lockPointer();
    }
  }

  /** Escape / P closes the menu — window-level so it works even when focus leaves the card */
  private onPauseKeydown = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      this.setPaused(false);
    }
  };

  private onResize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.rig.resize(w / h);
  };

  /** crosshair/cursor → ground point (center ray when the pointer is captured) */
  private updateAim() {
    const w = window.innerWidth, h = window.innerHeight;
    const locked = this.isLocked();
    const ndc = locked
      ? new THREE.Vector2(0, 0)
      : new THREE.Vector2((this.input.mouseX / w) * 2 - 1, -(this.input.mouseY / h) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.rig.camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      this.aimPoint.copy(hit);
    } else {
      // aiming at the sky — keep a far-away point ahead for a coherent aim
      this.aimPoint.copy(this.raycaster.ray.at(70, new THREE.Vector3()));
    }
  }

  /** city collision circles + every car as a solid circle pair (explosion wrecks too) */
  private playerBlockingCircles() {
    const out = this.city.circles.slice();
    const seen = new Set<ArcadeCar>();
    const push = (car: ArcadeCar) => {
      if (car === this.held || seen.has(car)) return; // the car you're driving is
      seen.add(car);
      for (const c of car.collisionCircles) out.push(c);
    };
    for (const car of this.cars) push(car);
    for (const car of this.traffic.cars) push(car);
    for (const car of this.police.live) push(car);
    return out;
  }

  private nearestCar(maxDist: number): ArcadeCar | null {
    let best: ArcadeCar | null = null;
    let bestD = maxDist;
    for (const car of this.cars) {
      if (car.controlled || car.exploded) continue; // wrecks can't be driven
      const d = car.distTo(this.player.x, this.player.z);
      if (d < bestD) { best = car; bestD = d; }
    }
    return best;
  }

  private currentSpeed(): number {
    if (this.held) return this.held.speedAbs;
    return this.player.speed;
  }

  private handleInteraction() {
    if (this.gameOver) return;
    if (!this.held) {
      const car = this.exitCooldown > 0 ? null : this.nearestCar(CONFIG.player.interactDist);
      if (this.input.pressed('KeyE') && this.exitCooldown <= 0) {
        if (car) {
          this.held = car;
          car.enter();
          car.justExitedAt = -10;
          this.player.group.visible = false;
          this.player.setGunVisible(false);
          this.hud.setHint('W A S D / arrows — drive · Space — handbrake · C — camera · E — exit car');
          this.lockPointer();
          // crime: entering a car — worse if the car is a police cruiser
          if (car.type === 'police') {
            this.wanted.crime(2);
            this.hud.showToast('STEALING POLICE CAR +2');
            this.sfx.beep();
          } else {
            this.wanted.crime(1);
          }
          this.hud.setWanted(this.wanted.level);
          this.police.setActiveCount(this.wanted.targetPoliceCount);
          if (this.wanted.level >= 1 && this.sirenLevel === 0) this.sfx.sirenStart();
          this.sirenLevel = this.wanted.level;
          return;
        }
      }
      if (car) {
        const label = car.type.charAt(0).toUpperCase() + car.type.slice(1);
        this.hud.setPrompt(`<span class="key">E</span> ENTER ${label}`);
      } else {
        this.hud.setPrompt(null);
      }
    } else {
      this.hud.setPrompt(`<span class="key">E</span> EXIT CAR`);
      if (this.input.pressed('KeyE')) {
        const car = this.held;
        const fx = car.forwardX, fz = car.forwardZ;
        // place player behind the car, slightly to the side
        const px = car.x - fx * 2.9 - Math.cos(car.heading) * 1.2;
        const pz = car.z - fz * 2.9 + Math.sin(car.heading) * 1.2;
        this.held = null;
        car.exit();
        this.player.place(px, pz, car.heading);
        this.player.setSpeedFromImpulse(-fx * 2.5, -fz * 2.5);
        this.player.group.visible = true;
        this.exitCooldown = 0.6;
        // pointer capture is back for on-foot shooter modes (top-down keeps the cursor)
        const mode = this.settings.cameraMode;
        if (mode === 'top') {
          if (this.isLocked()) this.unlockPointer();
        } else {
          this.rig.yaw = car.heading + Math.PI;
          this.lockPointer();
        }
        this.hud.setHint(this.defaultHint());
        return;
      }
    }
  }

  private exitCooldown = 0;

  private tick(dt: number) {
    this.frameCount++;
    this.exitCooldown = Math.max(0, this.exitCooldown - dt);
    this.checkGameOverRestart();
    // camera mode cycling — C / cockpit toggle stays in settings
    if (!this.gameOver && this.input.pressed('KeyC')) {
      const modes = ['top', 'third', 'first'] as const;
      const i = modes.indexOf(this.settings.cameraMode);
      const next = modes[(i + 1) % modes.length];
      this.settings.cameraMode = next;
      if (next !== 'top') {
        // aim the camera where the player faces — no snap spin
        this.rig.yaw = this.player.heading + Math.PI;
        this.rig.pitch = 0.32;
      }
      this.applySettings();
      // pointer capture follows the mode — top-down keeps the cursor
      const wantsLock = !!this.held || next !== 'top';
      if (wantsLock && !this.isLocked()) this.lockPointer();
      else if (!wantsLock && this.isLocked()) this.unlockPointer();
      const labels = { top: 'TOP-DOWN CAM', third: 'THIRD-PERSON CAM', first: 'FIRST-PERSON CAM' } as const;
      this.hud.showToast(labels[next]);
      this.hud.setHint(this.defaultHint());
      this.sfx.beep();
    }
    if (this.gameOver) {
      this.arrow.group.visible = false;
    }
    const onFoot = !this.held && !this.gameOver;

    // shooter/top-down framing + first-person visibility (rig.mode is the base;
    // the rig itself falls back to top-down when driving/dead)
    this.rig.mode = this.settings.cameraMode;
    const isFirstPerson = onFoot && this.settings.cameraMode === 'first';
    const isShooter = onFoot && this.settings.cameraMode !== 'top';
    this.player.setBodyVisible(!isFirstPerson);
    if (isFirstPerson && !this.gunOnCamera) {
      this.player.attachGunToCamera(this.rig.camera);
      this.gunOnCamera = true;
    } else if (!isFirstPerson && this.gunOnCamera) {
      this.player.attachGunToBody();
      this.gunOnCamera = false;
    }

    // consume pointer-lock deltas (drive camera yaw/pitch)
    const look = this.input.drainLook();
    if (!this.gameOver && !this.held && isShooter && (look.dx !== 0 || look.dy !== 0)) {
      this.rig.addLook(look.dx, look.dy, this.lookSensitivity());
    }

    // aim
    this.updateAim();

    // shooter modes: movement + facing follow the camera (W = toward the crosshair)
    if (isShooter) {
      this.player.setCameraRelative(this.rig.yaw);
      this.player.setHeadingOverride(this.rig.yaw + Math.PI);
    } else {
      this.player.setCameraRelative(null);
      this.player.setHeadingOverride(null);
    }

    // player or car control (frozen while dead)
    if (!this.gameOver && this.held) {
      const car = this.held;
      const fwd = this.input.down('KeyW') || this.input.down('ArrowUp');
      const rev = this.input.down('KeyS') || this.input.down('ArrowDown');
      const left = this.input.down('KeyA') || this.input.down('ArrowLeft');
      const right = this.input.down('KeyD') || this.input.down('ArrowRight');
      const handbrake = this.input.down('Space');
      const carInput = {
        throttle: fwd ? 1 : rev ? -1 : 0,
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        handbrake,
      };
      car.update(dt, carInput, {
        onRoad: this.city.onRoad,
        colliders: this.city.colliders,
        bounds: this.city.bounds,
      });

      // impact feedback
      if (car.impactImpulse > 4.5) {
        this.rig.addShake(Math.min(1.1, car.impactImpulse * 0.045));
      }
      if (car.impactImpulse > 5.5) {
        const dmg = Math.min(30, (car.impactImpulse - 5.5) * 2.6);
        if (car.addDamage(dmg)) this.onExplode(car);
      }
      this.hud.setCarHealth(car.health / 100, true);

      // HUD speed
      this.hud.setSpeed(car.speedAbs * 3.1, true);

      this.updateCarFx(dt, car);
    } else if (!this.gameOver) {
      const input = {
        up: this.input.down('KeyW') || this.input.down('ArrowUp'),
        down: this.input.down('KeyS') || this.input.down('ArrowDown'),
        left: this.input.down('KeyA') || this.input.down('ArrowLeft'),
        right: this.input.down('KeyD') || this.input.down('ArrowRight'),
        sprint: this.input.down('ShiftLeft') || this.input.down('ShiftRight'),
      };
      this.player.update(dt, input, {
        colliders: this.city.colliders,
        circles: this.playerBlockingCircles(),
        bounds: this.city.bounds,
        onRoad: this.city.onRoad,
      }, this.aimPoint.x, this.aimPoint.z);

      this.hud.setSpeed(0, false);
      this.lastSkidX = this.player.x; this.lastSkidZ = this.player.z;
    }

    // interaction (entering/exiting)
    this.handleInteraction();

    // ————— Step 4 systems —————
    this.updateCombat(dt, onFoot);
    this.updateWanted(dt);
    this.police.update(dt, this.policeTarget(), {
      onRoad: this.city.onRoad,
      colliders: this.city.colliders,
      bounds: this.city.bounds,
    });
    this.updatePickupsAndArrow(dt);

    // Step 3 — traffic, people, animals, birds
    const info = { onRoad: this.city.onRoad, circles: this.city.circles, colliders: this.city.colliders, bounds: this.city.bounds };
    this.traffic.update(dt, info);
    for (const p of this.pedestrians) p.update(dt);
    const ax = this.held ? this.held.x : this.player.x;
    const az = this.held ? this.held.z : this.player.z;
    for (const a of this.animals) a.update(dt, ax, az);
    for (const f of this.birds) f.update(dt, this._elapsed);
    this.fire.update(dt);
    this.checkVehicleHits(info);
    this.updateEngineSmoke(dt);
    this.fireLight.intensity = Math.max(0, this.fireLight.intensity - dt * 22);

    // camera
    const focusX = this.held ? this.held.x : this.player.x;
    const focusZ = this.held ? this.held.z : this.player.z;
    const velX = this.held ? this.held.vx : this.player.vX;
    const velZ = this.held ? this.held.vz : this.player.vZ;
    const sprinting = this.player.sprinting;
    const speedNorm = Math.hypot(velX, velZ);
    this.rig.update(dt, focusX, focusZ, velX, velZ, onFoot, this.aimPoint.x, this.aimPoint.z, { sprint: sprinting, speed: speedNorm });

    // sun follows focus (shadows stay crisp)
    this.sun.position.set(focusX + 55, 85, focusZ + 45);
    this.sun.target.position.set(focusX, 0, focusZ);
    this.sun.target.updateMatrixWorld();

    // fx
    this.skids.update(dt);
    this.smoke.update(dt);
    this.sparks.update(dt);

    // crosshair (+ recoil bloom) — center when the pointer is captured
    const locked = this.isLocked();
    if (!this.held && !this.gameOver) {
      const w = window.innerWidth, h = window.innerHeight;
      const cx = locked ? w / 2 : this.input.mouseX;
      const cy = locked ? h / 2 : this.input.mouseY;
      this.hud.setCrosshair(cx, cy, true);
      this.hud.setCrosshairRecoil(this.combat.recoil);
    } else {
      this.hud.setCrosshair(this.input.mouseX, this.input.mouseY, false);
    }
    // "click to capture" hint — only in shooter modes when we expected the lock
    const wantLock = !this.gameOver && !this.paused && this.settings.cameraMode !== 'top' && !this.held;
    this.hud.setLockHint(wantLock && !locked);

    // render
    this.composer.render();

    this.input.frameEnd();
  }


  /** player target used by police AI */
  private policeTarget() {
    return this.held ? { x: this.held.x, z: this.held.z } : { x: this.player.x, z: this.player.z };
  }

  /** shooting, reload, ammo HUD, recoil and combo decay */
  private updateCombat(dt: number, onFoot: boolean) {
    if (this.gameOver) return;
    this.playerInvuln = Math.max(0, this.playerInvuln - dt);

    // combo decay
    this.comboT -= dt;
    if (this.comboT <= 0) {
      this.comboMult = 1;
      this.killStreak = 0;
    }

    const { reloaded } = this.combat.update(dt);
    if (reloaded) {
      this.sfx.reload();
      this.hud.showToast('MAG RELOADED');
    }

    // reload input
    if (onFoot && !this.gameOver && this.input.pressed('KeyR')) {
      if (this.combat.startReload()) this.sfx.reload();
    }

    // firing (only on foot, never while driving)
    if (onFoot && !this.gameOver) {
      const wantFire = this.input.leftMouseDown && !this.held;
      if (wantFire && this.combat.tryFire()) {
        this.fireBullets();
      }
    }

    if (this.held) {
      this.player.setGunVisible(false);
      this.hud.setReload(null);
      this.hud.setAmmo(this.combat.mag, this.combat.reserve);
      return;
    }
    this.player.setGunVisible(true);
    this.hud.setAmmo(this.combat.mag, this.combat.reserve);
    this.hud.setReload(this.combat.reloading ? this.combat.reloadingPct : null);
  }

  /** fire one bullet — hitscan against gang members, pedestrians, police cars */
  private fireBullets() {
    const muzzle = this.player.muzzleWorld(this.aimPrev);
    const target = this.aimPoint;

    const dir = new THREE.Vector3(target.x - muzzle.x, 0, target.z - muzzle.z);
    const len = dir.length();
    if (len < 0.001) return;
    dir.divideScalar(len);

    const min = 1.4;
    const max: number = CONFIG.combat.maxRange;
    let bestT: number = max;
    let bestHit:
      | { kind: 'gang'; m: GangMember }
      | { kind: 'ped'; p: Pedestrian }
      | { kind: 'police'; c: ArcadeCar }
      | null = null;

    const figR = CONFIG.combat.figureHitR;
    const testFig = (x: number, z: number, r: number): number | null => {
      const px = x - muzzle.x, pz = z - muzzle.z;
      const t = Math.max(min, Math.min(max, px * dir.x + pz * dir.z));
      const cx = muzzle.x + dir.x * t, cz = muzzle.z + dir.z * t;
      const d = Math.hypot(x - cx, z - cz);
      return d < r ? t : null;
    };

    for (const m of this.gangs) {
      if (!m.alive) continue;
      const t = testFig(m.x, m.z, figR);
      if (t !== null && t < bestT) { bestT = t; bestHit = { kind: 'gang', m }; }
    }
    for (const p of this.pedestrians) {
      if (p.state === 'fall' || p.state === 'rest') continue;
      const t = testFig(p.x, p.z, figR);
      if (t !== null && t < bestT) { bestT = t; bestHit = { kind: 'ped', p }; }
    }
    for (const c of this.police.live) {
      if (c.exploded) continue;
      const t = testFig(c.x, c.z, CONFIG.combat.carHitR);
      if (t !== null && t < bestT) { bestT = t; bestHit = { kind: 'police', c }; }
    }

    const end = new THREE.Vector3(muzzle.x + dir.x * bestT, 1.15, muzzle.z + dir.z * bestT);
    this.combat.bullet(muzzle, end);
    this.sfx.shot();

    if (bestHit) {
      if (bestHit.kind === 'gang') {
        const m = bestHit.m;
        const st = m.hit(dir.x, dir.z);
        this.sparks.burst(m.x, 1.1, m.z, { color: 0xffe28a, count: 10, speed: 5.5, scale: 0.9 });
        if (st === 'dead') this.onGangKill(m);
        else this.sfx.beep();
      } else if (bestHit.kind === 'ped') {
        const p = bestHit.p;
        p.knock(dir.x * 3.2, dir.z * 3.2);
        this.sparks.burst(p.x, 1.0, p.z, { color: 0xfff0c8, count: 7, speed: 4.5, scale: 0.7 });
        this.sfx.kill();
        this.wanted.crime(1);
        this.hud.setWanted(this.wanted.level);
        this.police.setActiveCount(this.wanted.targetPoliceCount);
      } else if (bestHit.kind === 'police') {
        const c = bestHit.c;
        if (c.addDamage(CONFIG.combat.policeBulletDamage)) this.onExplode(c);
        this.sparks.burst(c.x, 1.2, c.z, { color: 0x9fd3e8, count: 8, speed: 5, scale: 0.8 });
        this.sfx.hurt();
      }
    } else {
      this.sparks.burst(end.x, 0.12, end.z, { color: 0xffe28a, count: 5, speed: 3.5, scale: 0.55 });
    }
  }

  /** criminal event helper — cash + wanted + toast */
  private awardCrime(pts: number, cashBonus: number, text?: string) {
    const gained = this.wanted.crime(pts);
    if (gained) this.sfx.beep();
    if (cashBonus > 0) {
      const amount = cashBonus * this.comboMult;
      this.cash += amount;
      this.hud.setCash(this.cash, this.comboMult);
      this.hud.showToast(`+$${amount.toLocaleString('en-US')}`);
    } else if (text) {
      this.hud.showToast(text);
    }
  }

  private updateWanted(dt: number) {
    const before = this.wanted.level;
    this.wanted.update(dt);
    if (this.wanted.level !== before) {
      this.hud.setWanted(this.wanted.level);
      this.police.setActiveCount(this.wanted.targetPoliceCount);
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
      this.hud.showToast(`+${CONFIG.combat.armorPickup}% ARMOR`);
      this.sfx.pickup();
    } else if (kind === 'health') {
      this.playerHp = Math.min(CONFIG.combat.maxHp, this.playerHp + 1);
      this.hud.updateHearts(this.playerHp);
      this.hud.showToast('+1 HEALTH');
      this.sfx.pickup();
    }

    // objective arrow
    if (this.gameOver) { this.arrow.group.visible = false; this.arrow.visible = false; return; }
    const target = this.pickObjective();
    this.arrow.update(dt, px, pz, target);
    if (target) {
      if (this.wanted.level > 0) {
        this.arrow.setColor(0xff5b64);
      } else {
        const g = this.pickObjectiveGang();
        this.arrow.setColor(g !== null ? CONFIG.gangs.colors[g] : 0xffd166);
      }
    }

    // gangs
    for (const g of this.gangs) g.update(dt);
  }

  private pickObjective(): { x: number; z: number } | null {
    // Priority 1: nearest live police
    if (this.wanted.level > 0) {
      const live = this.police.live.filter(c => !c.exploded);
      if (live.length > 0) {
        const px = this.held ? this.held.x : this.player.x;
        const pz = this.held ? this.held.z : this.player.z;
        let best = live[0], bestD = Infinity;
        for (const c of live) {
          const d = Math.hypot(c.x - px, c.z - pz);
          if (d < bestD) { bestD = d; best = c; }
        }
        return { x: best.x, z: best.z };
      }
      return null; // wanted, but all cops down — no objective to chase
    }
    // Priority 2: nearest living gang member
    const px = this.held ? this.held.x : this.player.x;
    const pz = this.held ? this.held.z : this.player.z;
    let best: GangMember | null = null, bestD = Infinity;
    for (const g of this.gangs) {
      if (!g.alive) continue;
      const d = Math.hypot(g.x - px, g.z - pz);
      if (d < bestD) { bestD = d; best = g; }
    }
    return best ? { x: best.x, z: best.z } : null;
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
    this.hud.showToast(`+$${reward.toLocaleString('en-US')}`);
    this.wanted.crime(1);
    this.hud.setWanted(this.wanted.level);
    this.police.setActiveCount(this.wanted.targetPoliceCount);
    if (this.wanted.level >= 1 && this.sirenLevel === 0) this.sfx.sirenStart();
    this.sirenLevel = this.wanted.level;
  }

  private setGangPct(i: number, pct: number) {
    this.gangPct[i] = pct;
    this.hud.setGang(i, pct);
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
      this.applyPlayerHit(CONFIG.combat.ramDamage, dir.x, dir.z);
    } else {
      this.applyPlayerHit(CONFIG.combat.ramDamage, dir.x, dir.z);
      this.player.setSpeedFromImpulse(dir.x * 6.5, dir.z * 6.5);
    }
  }

  /** heart/armor damage pipeline */
  private applyPlayerHit(damage: number, knockX: number, knockZ: number) {
    if (this.playerInvuln > 0 || this.gameOver) return;
    const absorb = this.armor / 100 * CONFIG.combat.armorAbsorb;
    const net = damage * (1 - absorb);
    const heartsLost = Math.max(1, Math.round(net / (100 / CONFIG.combat.maxHp)));
    this.armor = Math.max(0, this.armor - net * 0.85);
    this.playerHp = Math.max(0, this.playerHp - heartsLost);
    this.playerInvuln = CONFIG.combat.invulnTime;
    this.hud.updateHearts(this.playerHp);
    this.hud.setArmor(this.armor);
    if (this.settings.damageFlash) this.hud.flashDamage();

    if (this.playerHp <= 0) {
      this.gameOver = true;
      this.onGameOver();
      this.hud.showGameOver('$' + this.cash.toLocaleString('en-US'));
      this.sfx.sirenStop();
      this.sirenLevel = 0;
    }
  }

  private checkGameOverRestart() {
    if (this.gameOver && this.input.pressed('KeyR')) {
      this.locationRestart();
    }
  }

  private locationRestart() {
    if (typeof window !== 'undefined' && window.location) window.location.reload();
  }


  /** skid marks + smoke for the driven car */
  private updateCarFx(dt: number, car: ArcadeCar) {
    const speed = car.speedAbs;
    const rears = car.rearWheels();

    // skid marks (drifting hard, or hard braking)
    const wantMarks = car.drifting && (speed > 6 || car.braking);
    if (wantMarks) {
      let moved = false;
      for (const w of rears) {
        const d = Math.hypot(w.x - this.lastSkidX, w.z - this.lastSkidZ);
        if (d > CONFIG.fx.skidMinDist) {
          this.skids.add(w.x, w.z, car.heading, car.braking ? 0.44 : 0.58);
          moved = true;
        }
      }
      if (moved) { this.lastSkidX = rears[0].x; this.lastSkidZ = rears[0].z; }
    }

    // smoke from rear wheels (stronger when drifting)
    const driftingHard = car.drifting;
    const hardBrake = car.braking && speed > 7;
    if ((driftingHard || hardBrake) && speed > 3.5) {
      const now = this.clockTime();
      if (now - this.lastSmokeT > 0.055) {
        this.lastSmokeT = now;
        for (const w of rears) {
          this.smoke.emit(w.x, 0.34, w.z, {
            up: driftingHard ? 1.9 : 2.5,
            scale: driftingHard ? 1.3 : 1.05,
            life: [0.7, 1.5],
          });
        }
      }
    }
  }

  /** Collision damage: cars vs pedestrians/animals */
  private checkVehicleHits(info?: any) {
    const allVehicles: ArcadeCar[] = [];
    if (this.held) allVehicles.push(this.held);
    for (const c of this.traffic.cars) if (!c.exploded) allVehicles.push(c);

    const knockables: { knock: (vx: number, vz: number) => void; pos3: THREE.Vector3; radius: number; kind: string }[] = [
      ...this.pedestrians.filter(p => p.state !== 'fall').map(p => ({ knock: (vx: number, vz: number) => p.knock(vx, vz), pos3: p.pos3, radius: 0.5, kind: 'ped' })),
      ...this.animals.map(a => ({ knock: () => {}, pos3: a.pos3, radius: 0.55, kind: 'animal' })),
    ];
    // on foot, the player is knocked back by traffic like everyone else (and damaged)
    if (!this.held && !this.gameOver) {
      knockables.push({
        knock: (vx: number, vz: number) => {
          const d = Math.hypot(vx, vz) || 1;
          const dx = vx / d, dz = vz / d;
          this.applyPlayerHit(CONFIG.combat.ramDamage, dx, dz);
          this.player.setSpeedFromImpulse(dx * 6.5, dz * 6.5);
          this.rig.addShake(0.7);
          this.sfx.hurt();
        },
        pos3: this.player.pos3,
        radius: 0.55,
        kind: 'player',
      });
    }

    for (const v of allVehicles) {
      if (v.exploded) continue;
      const speed = v.speedAbs;
      if (speed < 1.2) continue;
      const fx = v.forwardX, fz = v.forwardZ;
      for (const k of knockables) {
        const dx = k.pos3.x - v.x, dz = k.pos3.z - v.z;
        const d = Math.hypot(dx, dz);
        const min = 1.55 + k.radius;
        if (d < min) {
          if (speed > 2.5) {
            const nx = dx / (d || 1), nz = dz / (d || 1);
            const impulse = speed * 0.55 + 2.2;
            if (k.kind === 'ped' || k.kind === 'player') {
              k.knock(nx * impulse, nz * impulse);
              v.addDamage(Math.min(16, 6 + speed * 0.55));
              this.shakeIfPlayer(v, 0.28);
              this.sfx.impact(0.8);
              if (k.kind === 'ped' && v === this.held && this.wanted.crimePedHit()) {
                this.hud.setWanted(this.wanted.level);
                this.police.setActiveCount(this.wanted.targetPoliceCount);
                if (this.wanted.level >= 1 && this.sirenLevel === 0) this.sfx.sirenStart();
                this.sirenLevel = this.wanted.level;
              }
            } else {
              // animals just scurry — no damage, small nudge
              k.knock(nx * impulse * 0.6, nz * impulse * 0.6);
            }
          }
        }
      }
    }
  }

  private shakeIfPlayer(v: ArcadeCar, amount: number) {
    if (this.held === v) this.rig.addShake(amount);
  }

  /** engine smoke + wreck smoke for damaged / wrecked cars */
  private updateEngineSmoke(dt: number) {
    this.engineSmokeT -= dt;
    if (this.engineSmokeT > 0) return;
    for (const v of [...this.traffic.cars, ...this.police.live, ...(this.held ? [this.held] : [])]) {
      if (v.exploded) {
        const h = v.getHoodWorld();
        this.smoke.emit(h.x, 1.3, h.z, { up: 1.1, scale: 1.15, life: [1.2, 2.2] });
        continue;
      }
      const r = v.damageRatio;
      if (r > 0.16 && v.speedAbs > 1) {
        const h = v.getHoodWorld();
        this.smoke.emit(h.x, 1.25, h.z, { up: 1.5 + r * 2.2, scale: 0.75 + r * 0.8, life: [0.55, 1.1] });
      }
    }
    this.engineSmokeT = 0.32;
  }

  private onExplode(car: ArcadeCar) {
    {
      // scorch decal + fire burst
      this.scorch.add(car.x, car.z, 1.05);
      for (let i = 0; i < 20; i++) this.fire.emit(car.x, 0.8 + Math.random() * 0.7, car.z, { up: 5.5 + Math.random() * 6, scale: 1.7 + Math.random() * 1.6, life: 0.45 + Math.random() * 0.7 });
      for (let i = 0; i < 5; i++) this.smoke.emit(car.x + (Math.random() - 0.5) * 1.6, 1.5, car.z + (Math.random() - 0.5) * 1.6, { up: 2.8 + Math.random() * 2, scale: 2.0 + Math.random() * 1.5, life: [1.3, 2.3] });
      this.fireLight.position.set(car.x, 3.2, car.z);
      this.fireLight.intensity = 30;
      this.sfx.explosion();
      this.rig.addShake(0.85);
      this.traffic.cleanupWrecks();
      if (this.police.live.includes(car)) this.police.removeExploded(car);
      if (this.held === car) {
        // knock the player out of the wreck
        this.held = null;
        car.exit();
        const fx = car.forwardX, fz = car.forwardZ;
        this.player.place(car.x - fx * 3.4, car.z - fz * 3.4, car.heading);
        this.player.setSpeedFromImpulse(-fx * 3.5, -fz * 3.5);
        this.player.group.visible = true;
        this.hud.setHint(this.defaultHint());
      }
    }
  }

  private _elapsed = 0;
  private clockTime() { return this._elapsed; }

  private loop = () => {
    requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min((now - this.clock.last) / 1000, 0.05);
    this.clock.last = now;

    // pause toggle (only when not already paused — while paused the dedicated window listener handles it)
    if (!this.paused && (this.input.pressed('Escape') || this.input.pressed('KeyP'))) {
      this.setPaused(true);
    }

    if (this.paused) {
      // frozen world — keep rendering the last frame behind the menu
      this.composer.render();
      this.input.frameEnd();
      return;
    }

    this._elapsed += dt;

    // animate police light bar periodically (even when parked)
    for (const car of this.cars) car.tickIdle(dt);

    this.tick(dt);
  };
}
