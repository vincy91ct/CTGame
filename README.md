# Catania — Arcade Night

![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-r187-black?logo=threedotjs&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Status](https://img.shields.io/badge/status-prototype-orange)

**Catania — Arcade Night** è un prototipo arcade 3D per browser, ispirato
alla visuale e al ritmo di **GTA 2**. Esplora una ricostruzione stilizzata
di Catania, guida tra le sue strade, affronta bande e polizia e passa dalla
prospettiva classica dall’alto alle visuali in terza e prima persona.

Il progetto usa **Three.js, TypeScript e Vite**. La città e i suoi veicoli
sono costruiti con geometrie e materiali procedurali, per un’estetica da
diorama: forme pulite, superfici satinate e ombre morbide. I luoghi di
gioco includono Piazza del Duomo, il centro barocco, il Castello Ursino,
Villa Bellini e il porto.

> Progetto indipendente e non ufficiale, non affiliato né approvato da
> Rockstar Games. Grand Theft Auto è un marchio dei rispettivi titolari.

> No pixel-art textures, no realistic shader complexity — everything is
> built from clean procedural geometry, satin/pastel materials, soft
> shadows and GTAO ambient occlusion.

## Run it

```bash
# 1. Install dependencies (Node.js 20.19+ or 22.12+)
npm install

# 2. Start the dev server  (play at http://localhost:3000)
npm run dev

# — or — build and serve the production bundle (http://localhost:4173)
npm run build
npm run preview

# Type-check & unit tests
npm run lint
npm test

# OSM map data pipeline
npm run fetch:catania
npm run scan:catania
npm run verify:catania
```

The browser opens the top-down city immediately.

## Controls

**On foot**
| Input | Action |
| --- | --- |
| `W A S D` / arrow keys | Move in 8 directions |
| Mouse | Aim |
| Left click | Shoot (hold for burst-fire, 12-round mag, `R` to reload) |
| `Shift` | Sprint |
| `E` / `Enter` | Enter / exit the nearest vehicle |

**Driving**
| Input | Action |
| --- | --- |
| `W` / `↑` | Throttle |
| `S` / `↓` | Brake / reverse |
| `A D` / `← →` | Steering |
| `Space` | Handbrake — spins the car, smoke and persistent skid marks |
| `E` | Exit the car |

The camera follows with smoothing and **zooms out with speed** (bigger
gap, higher angle — GTA 2 style), looking a touch ahead of the player.

## Cameras

Press **`C`** to cycle the framing — **top-down** (classic GTA 2) →
**third-person** (over-the-shoulder shooter, 54° fov) → **first-person**
(eye-level, 68° fov, body hidden, gun at your chest). The mode glides
in smoothly and is stored in settings, so it persists between runs.

- Third/first-person are on-foot modes: while you're driving the camera
  smoothly falls back to the top-down GTA 2 framing, and back to the
  shooter mode as soon as you're on foot.
- The mode persists in settings — pick it once in the pause menu's Game
  tab, press **`C`** to cycle.
- In shooter modes **movement runs relative to the camera** (W runs toward
  the cursor, A/D strafe screen-left/right) — so you can actually approach
  cars, pick up items and line up shots. Top-down keeps the classic
  north-up world movement.

## Pause & settings

Press **`Esc`** or **`P`** at any time to open the pause menu — the world
freezes (the last frame stays on screen behind the menu), audio suspends,
and your pressed keys are dropped so nothing gets stuck on resume.

| Tab | What it does |
| --- | --- |
| **Game** | Mouse sensitivity (how far the camera leans toward your crosshair), screen shake, HUD hints, damage flash — all live |
| **Audio** | Master volume + SFX volume (synth voice, police siren included) — live |
| **Graphics** | Quality preset (Low / Medium / High), directional shadows, ambient occlusion, fullscreen — all live |
| **System** | Reset settings to defaults (two-click confirm) + controls cheat sheet |

Settings persist to `localStorage` (`catania-arcane-settings`) and apply
on startup — fullscreen is only requested when you toggle it from inside
the menu, since browsers reject fullscreen without a user gesture.
**`Esc`** or **`P`** (or clicking the scrim) resumes; **Restart Run**
reloads the page; **`1`–`4`** jump between tabs.

## What is built right now

### Catania — the world
- **Piazza del Duomo** at the spawn — a N-S elongated baroque square,
  faithful to the real monument: Via Vittorio Emanuele II crosses it
  E-W as a pedestrian street; the **bronze elephant fountain** (Liotru)
  stands in the centre with its trunk toward the cathedral, the
  **Amenano Fountain** in the south lobe, the **Cattedrale di Sant'Agata**
  on the east side (facade facing the square), the **Palazzo degli
  Elefanti** town hall on the north side (two elephants in front of its
  facade), the **Palazzo del Seminario dei Chierici** on the south side
  (campanile tower), the **Porta Uzeda** arch at the south-east corner
  bridging to Via Dusmet, and **La Pescheria** fish stalls along the
  south edge — plus lamps and benches.
- **Via Etnea** running north from the square, **Via Beato Cardinale
  Giuseppe Benedetto Dusmet** along the square's south edge, **Via Crociferi**
  on the west and **Via Maria Callas** on the east — all in baroque
  sandstone, with zebra crossings at every junction.
- **Monastero dei Benedettini** on Via Crociferi, **Teatro Massimo**
  to the north-east, the **Castello Ursino**, the Bellini park and giardino, and the
  **Porto di Catania** — containers, gantry crane and docks to the south.
- Distant skyline + **Mount Etna** silhouette on the northern horizon.
- Real landmark positions were derived from OpenStreetMap geocoding of the
  piazze and monuments (see `catania-geo.json`); proportions are stylized
  for gameplay, not survey-grade.
- Deterministic layout (`mulberry32`). World = a single city grid with
  named streets.

### Step 2 — Player & driving
- Player character (capsule body, head, cap) with 8-direction movement,
  mouse aim (twin-stick style), grass slowdown, building / trunk /
  planter collision and a small sprint.
- 4 parked vehicles — taxi, black sedan, red sports car, police cruiser
  with flashing light bar — enter/exit with `E`.
- Custom arcade car physics (velocity-vs-heading model): throttle/brake,
  handbrake drift, grass drag, speed-based steering, AABB collision with
  bounce impulse and a small camera shake.
- **Persistent skid marks** (pool, fade after ~9 s) and **soft smoke
  particles** at the rear wheels.
- Dynamic camera rig: smoothed focus, look-ahead and speed-based zoom.
- Flat/vector modern HUD: gang reputation bars (Crimson / Jade / Azure),
  wanted stars (1–6, currently 0), cash, hearts, weapon + ammo, armor,
  contextual prompt ("E — enter taxi"), live speedo, and a mouse
  crosshair.

### Step 3 — AI traffic, people, animals, birds
- Civilian traffic follows road routes, yields at busy intersections,
  slows/stops behind cars and **honks** when stuck.
- Explosions turn cars into burnt-out wrecks (scorch decal + fire burst)
  and the traffic director cleans up the wrecks.
- Sidewalk pedestrians on the center plaza and city blocks walk routes,
  get knocked flying on contact with vehicles and can recover after a
  moment.
- Dogs and cats roam the plazas and parks and shy away from the player;
  bird flocks circling the city.

### Step 4 — Combat, wanted system, gangs and full HUD
- **Combat (on foot)** — twin-stick aiming with mouse, hold-to-fire burst
  shooting with a pistol (12-round mag, `R` to reload), tracers, muzzle
  flash, impact sparks and screen-shake. Hitscan against gang members,
  pedestrians and police cruisers.
- **Wanted level 0–6** — crimes (killing gang members, hitting pedestrians,
  shooting, robbing a car — especially a police cruiser — adds stars)
  raise the stars; the stars fade slowly once you stop acting up.
  Activating the stars spawns **police cruisers** that patrol the city,
  chase with flashing light bars + alternating red/blue siren light,
  ram the player and damage the driven car. Stopping pays off — wanted
  level decays.
- **Three gangs — Crimson / Jade / Azure** — territories marked by
  pulsing ground rings. Members patrol their zone; killing one drains
  their gang's respect bar while the rival gangs gain ground. Respect
  bars live in the top-left HUD.
- **Pickups** — armor crates (+40% armor) and a health crate (+1 heart)
  spinning in the center plaza.
- **Damage pipeline** — 3 hearts, armor that absorbs hits, screen-flash
  and heart/armor HUD updates, brief invulnerability after each hit,
  game-over overlay (press `R` to restart) when you flat-line.
- **Objective arrow** — holographic diegetic ring + chevron on the
  ground pointing at the nearest objective (police cruiser when wanted,
  living gang member otherwise).
- **Full HUD** — gang reputation bars, wanted stars (1–6, flashing), cash
  counter with live combo multiplier (x1–x5), hearts, weapon + ammo +
  reserve, armor %, reload pill with progress bar, damage flash, toast
  notifications, prompt, speedo, car-health bar and animated crosshair.

## Architecture

```
src/
  config.ts        All tunables (city, player, car, camera, fx)
  utils.ts         Seeded RNG + math helpers
  world/
    City.ts        Stylized Catania: named streets, Duomo plaza + landmarks, parks, docks, colliders
    Textures.ts    Canvas-generated textures (asphalt, sidewalk, plaza, facade, skid, smoke)
    CarFactory.ts  Stylized chunky car meshes (taxi / police / sedan / sports)
  vehicles/
    ArcadeCar.ts   Arcade motion model + mesh/wheel/lights binding
  player/
    Player.ts      On-foot character (movement, aim, collisions)
    CameraRig.ts   Smooth-follow camera with dynamic zoom-out
  fx/
    SkidMarks.ts   Persistent decal pool
    Smoke.ts       Soft particle pool
  game/
    Game.ts        Scene/postprocessing setup, game loop, interactions
    Input.ts       Keyboard/mouse state
  ui/
    HUD.ts         DOM HUD (gang bars, wanted, cash, hearts, ammo, armor, prompt, speedo)
  main.tsx         Entry point (React + React Three Fiber canvas)
  App.tsx          Hardware probe, R3F world bridge & HUD overlays
```

Physics note: the brief suggests Cannon-es / Rapier for vehicle and
collision physics. The current build uses a **custom 2D arcade
velocity-vs-heading model** instead — it reproduces the GTA 2 driving
feel with zero dependency and very tight integration with the top-down
camera. The collision model (2 circles vs AABBs) is deliberately
self-contained and easy to slot into Cannon-es later without touching
the arcade feel.

## Roadmap (next steps)

- Next: more landmark neighborhoods, richer missions, multiple weapons.

## Notes

- Desktop-first (WASD + mouse). 120 FPS target on a discrete GPU; the
  scene is small by design.
- All materials are `MeshStandardMaterial` with roughness 0.6–0.85 —
  matte / satin toy-like look.
- Text rendering is DOM/CSS; the 3D scene is pure geometry.
