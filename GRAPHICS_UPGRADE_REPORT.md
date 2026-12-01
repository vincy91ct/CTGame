# GRAPHICS UPGRADE REPORT — Catania 3D Photorealistic PBR Pipeline

## Fase 0 — Discovery della Pipeline Grafica Baseline

### Dipendenze e Ambiente
- **Engine**: `three@0.187.0` (`@types/three@0.187.0`)
- **Build & Tooling**: `vite@8.4.0`, `typescript@5.9.3`, `playwright-core@1.65.1`
- **Moduli nativi `three/addons/...`** (nessun pacchetto esterno `postprocessing` / `n8ao` installato):
  - `three/addons/objects/Sky.js`
  - `three/addons/csm/CSM.js`
  - `three/addons/postprocessing/EffectComposer.js`
  - `three/addons/postprocessing/RenderPass.js`
  - `three/addons/postprocessing/GTAOPass.js`
  - `three/addons/postprocessing/UnrealBloomPass.js`
  - `three/addons/postprocessing/SMAAPass.js`
  - `three/addons/postprocessing/OutputPass.js`

### Baseline Pre-Upgrade
- **Renderer (`src/game/Game.ts`)**: `WebGLRenderer` con una singola `DirectionalLight` (frustum `±80`, map `1024`/`2048`), soggetta a perdita di dettaglio o taglio ombre oltre 80u su una città di >1 km.
- **Atmosfera**: `CataniaAtmosphere.ts` con sky-dome GLSL custom e `THREE.Fog` lineare, priva di scattering fisico Rayleigh/Mie `THREE.Sky`, `FogExp2` e preset orari rapidi nell'HUD.
- **Materiali & Vegetazione**: `osmCataniaStreamer.ts` con asfalto piatto (`0x353941`), facciate prive di mappe `roughnessMap`/`normalMap` derivate via Sobel, chiome alberi in icosaedri solidi statici e fronde delle palme in coni statici senza alpha-cutout né vento.
- **HUD**: selettore qualità legacy (`low`/`medium`/`high`) solo nel menu di pausa, senza controlli rapidi `Orario` e `Qualità` a schermo.

---

## Elenco Completo dei File Creati e Aggiornati

### Nuovi Moduli Grafici (`src/graphics/`)
1. [src/graphics/AtmosphereManager.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/graphics/AtmosphereManager.ts)
2. [src/graphics/ShadowCSMManager.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/graphics/ShadowCSMManager.ts)
3. [src/graphics/PostFXPipeline.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/graphics/PostFXPipeline.ts)
4. [src/graphics/FoliageWind.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/graphics/FoliageWind.ts)

### Moduli Mondo, Shader, Impostazioni e HUD Aggiornati
5. [src/world/Textures.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/world/Textures.ts)
6. [src/world/IonianSea.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/world/IonianSea.ts)
7. [src/world/City.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/world/City.ts)
8. [src/world/corsoItalia.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/world/corsoItalia.ts)
9. [src/world/osmCataniaStreamer.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/world/osmCataniaStreamer.ts)
10. [src/game/Settings.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/game/Settings.ts)
11. [src/ui/HUD.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/ui/HUD.ts)
12. [src/ui/PauseMenu.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/ui/PauseMenu.ts)
13. [src/style.css](file:///C:/Users/Vincenzo/Documents/GTA/src/style.css)
14. [src/game/Game.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/game/Game.ts)

*(Nota: logica di gioco, collider `AABB`/`CircleCollider`, `getGroundHeight`, traffico, streaming OSM e controlli camera non sono stati alterati.)*

---

## Architettura Implementata (Fasi 1–5)

### 1. Renderer Fisico, Sky Atmosferico, IBL & Ciclo Orario (`AtmosphereManager.ts`)
- **Spazio colore & Tone Mapping**: `renderer.outputColorSpace = THREE.SRGBColorSpace`, `renderer.toneMapping = THREE.ACESFilmicToneMapping`, `renderer.shadowMap.type = THREE.PCFShadowMap` (soft PCF nativo in Three.js r187).
- **Sky Fisico (`THREE.Sky`)**: Scattering Rayleigh/Mie calibrato su Catania (`37.50° N`, `-Z` Etna/Nord, `+X` Ionio/Est). La radianza grezza Preetham viene compressa dolcemente (`texColor / (1.0 + texColor * 0.78)`) e `showSunDisc` disattivato sul cielo principale per evitare picchi HDR non tone-mappati nel composer `HalfFloatType`.
- **IBL Dinamico (`PMREMGenerator`)**: Un dome gradiente dedicato nell'offscreen `envScene` genera `scene.environment` tramite `PMREMGenerator.fromScene(envScene, 0.04)`, aggiornandosi solo quando `sunDir`, `turbidity` o `nightWeight` variano oltre soglia (`0.04`), con `.dispose()` sistematico del precedente `WebGLRenderTarget`.
- **Nebbia Esp. (`THREE.FogExp2`)** e **4 Preset Orari Interpolati** (`PRESET_DAMP_LAMBDA = 3.2`):

| Preset | Direzione Luce (Sole/Luna) | Exposure | Sun Intensity | Hemi Intensity | Env Intensity | FogExp2 Density | Lamp / Window Emissive |
|---|---|---:|---:|---:|---:|---:|---:|
| **`mattina`** (Default) | SE sopra lo Ionio `(0.62, 0.72, 0.32)` | `0.96` | `2.35` | `0.52` | `0.48` | `0.00018` | `0.0` / `0.0` |
| **`pomeriggio`** | SO verso l'Etna `(-0.68, 0.52, 0.52)` | `0.96` | `2.15` | `0.50` | `0.45` | `0.00030` | `0.1` / `0.05` |
| **`tramonto`** | O/NO dietro l'Etna `(-0.92, 0.16, -0.35)` | `1.02` | `2.05` | `0.48` | `0.50` | `0.00042` | `0.7` / `0.7` |
| **`notte`** | Luna NE `(0.42, 0.62, -0.66)` | `1.14` | `0.95` | `0.58` | `0.42` | `0.00052` | `1.8` / `1.45` |

### 2. Upgrade PBR Completo (`Textures.ts`, `City.ts`, `corsoItalia.ts`, `osmCataniaStreamer.ts`)
- **Spazi colore**:
  - `map`, `emissiveMap`, albedo vegetazione → `THREE.SRGBColorSpace`
  - `roughnessMap`, `normalMap`, `bumpMap` → `THREE.NoColorSpace` (helper `finishDataShared` e `finishNormalFromHeightKey`)
- **Generatore Normal Map Sobel (`buildNormalCanvasFromHeight`)**: filtro Sobel 3x3 con wrapping seamless sui bordi per derivare normal map tangenti da ogni mappa altezza procedurale.
- **Set PBR (`makePBRMaterialSet`)**:
  - **Facciate**: micro-grana intonaco, variazione tonale per piano, marcapiani, persiane siciliane; `roughnessMap` (`0.88–0.94` intonaco, `0.72` cornici, `0.14–0.20` vetri riflettenti), `normalMap`, `bumpMap`, `emissiveMap` (~25–35% finestre calde `#ffdfa8`–`#ffd089` sincronizzate 1:1).
  - **Pietra Lavica Etnea**: basole vulcaniche con centri levigati (`roughness 0.42–0.58`), pori (`0.80–0.88`) e fughe ruvide (`0.95`) + `normalMap`.
  - **Travertino & Marciapiedi (`makePlaza*`, `makeSidewalk*`)**: venature calcaree, giunti, `roughnessMap` + `normalMap`.
  - **Asfalto (`makeAsphalt*`, inclusa la rete `osmCataniaStreamer.roadMaterial`)**: aggregato bituminoso, tracce longitudinali di pneumatici, `roughnessMap` per riflessi radenti al tramonto/notte e `normalMap`/`bumpMap`.
  - **Tetti (`makeRoof*`, `makeTerracottaRoof*`)**: coppi siciliani e guaina/ghiaia moderna con `roughnessMap` e `normalMap`/`bumpMap`.

### 3. Cascaded Shadow Maps (`ShadowCSMManager.ts`)
- **Configurazione `CSM` (`three/addons/csm/CSM.js`)**:
  - **`alto`**: `cascades: 3`, `maxFar: 420`, `shadowMapSize: 2048`, `mode: 'practical'`, `lightMargin: 120`, `shadowBias: -0.0004`, `normalBias: 0.025`, `fade: true`.
  - **`ultra`**: `cascades: 4`, `maxFar: 520`, `shadowMapSize: 2048`, `mode: 'practical'`, `lightMargin: 140`, `shadowBias: -0.00035`, `normalBias: 0.025`, `fade: true`.
  - **`performance` / Software GL**: singola `DirectionalLight` fallback (`1024px`, frustum `±70`) allineata alla griglia texel per eliminare lo shimmer.
- **Chaining `onBeforeCompile`**: `ShadowCSMManager` preserva e concatena eventuali hook preesistenti (es. il vento fogliare di `FoliageWind.ts`) su `mat.userData.__preCsmOnBeforeCompile` e ripristina stato e cache-key al cambio preset senza leak di shadow map.
- Registrati tutti i materiali di città, Corso Italia, chunk OSM (`streamer.getAllMaterials()`), veicoli statici/traffico dinamico (`registerNewCarsForCsm()`), pedoni ed edifici.

### 4. Mare Ionio (`IonianSea.ts`) & Vegetazione Organica (`FoliageWind.ts`, `City.ts`, `corsoItalia.ts`)
- **Ionio (`IonianSea.ts`)**:
  - Onde Gerstner a 5 componenti + increspature normal-mapped a **2 ottave cross-flowing** calcolate per differenze finite nel fragment shader.
  - **Fresnel Schlick realistico** (`F0 = 0.02`), assorbimento cromatico su fondale basaltico costiero verso turchese-smeraldo e blu cobalto al largo.
  - Schiuma costiera dual-octave controllata per qualità (`setQuality`: `0.25` / `0.85` / `1.0`) e nebbia `FogExp2` (`uFogDensity`) allineata all'orizzonte di `AtmosphereManager`.
  - Taggato `excludeFromGtao = true` per escluderlo da `GTAOPass`.
- **Vegetazione & Palme**:
  - Alberi di `City.ts` (`makeTree`) e `corsoItalia.ts` (`CORSO_TREES` in `InstancedMesh` al 100%) potenziati con chioma interna occlusa + cluster di fronde incrociate con `makeFoliageAlphaTexture()` (`alphaTest: 0.45`, `DoubleSide`) e animazione al vento in vertex shader (`applyFoliageWindShader`).
  - **Palme da dattero di Piazza Europa**: tronchi curvi anellati (`makePalmBarkTexture` + `makePalmBarkBumpMap`) e fronde pennate arcuate (`createArchedPalmFrondGeo` + `makePalmFrondTexture`, `alphaTest: 0.45`, `InstancedMesh`) animate dal vento.

### 5. Post-Processing (`PostFXPipeline.ts`) & Preset Qualità + Barra HUD
- **Ordine dei passaggi** (`WebGLRenderTarget` `HalfFloatType` non-MSAA):
  1. `RenderPass`
  2. `GTAOPass` (half-res, `radius: 0.95`, `samples: 12`; nasconde temporaneamente `Sky`, `IonianSea`, pioggia, particelle FX e vetrine/vetri `excludeFromGtao` durante la cattura depth/normal)
  3. `UnrealBloomPass` (half-res, `threshold: 1.42`, `radius: 0.45`, `strength` modulata `0.20..0.40` tra giorno e notte)
  4. `OutputPass` (`ACESFilmicToneMapping` + linear→sRGB)
  5. `SMAAPass` (edge anti-aliasing post-tone-mapping)
- **Preset Scalabili** (salvati in `localStorage` via [Settings.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/game/Settings.ts), selezionabili da barra HUD top-left `.hud-env-bar` o da [PauseMenu.ts](file:///C:/Users/Vincenzo/Documents/GTA/src/ui/PauseMenu.ts)):
  - **`Performance`**: rendering diretto (bypassa composer), shadow map singola `1024px`, schiuma ridotta.
  - **`Alto`** *(Default)*: PBR completo + IBL + CSM 3 cascate (`2048px`) + `UnrealBloomPass` + `SMAAPass`.
  - **`Ultra`**: CSM 4 cascate (`2048px`) + `GTAOPass` half-res + `UnrealBloomPass` + `SMAAPass` + acqua completa.

---

## Verifica Fase 6 — Build, Telemetria Playwright & Screenshot

### Risultati Build
- `npx tsc --noEmit`: exit code `0` (0 errori).
- `npm run build` (`tsc --noEmit && vite build`): exit code `0` (`105 modules transformed`, bundle `dist/assets/index-Dn7JTegO.js` compilato in `301ms`).

### Verifica Runtime Playwright (`http://localhost:4173/`, `1280x720`, ANGLE D3D11)
- **Errori JS / Shader GLSL**: `pageErrors: []`, `consoleErrors: []` (0 errori su tutti i preset orari e qualità).
- **Controllo Memoria & Switching Preset**:
  - `performance`: `csmActive: false`, `csmCascades: 0`, `activeComposer: false`, `drawCalls: 1574`, `triangles: 1968648`, `memory: { geometries: 866, textures: 212 }`
  - `alto`: `csmActive: true`, `csmCascades: 3`, `bloomEnabled: true`, `smaaEnabled: true`, `gtaoEnabled: false`, `memory: { geometries: 931, textures: 219 }`
  - `ultra`: `csmActive: true`, `csmCascades: 4`, `bloomEnabled: true`, `smaaEnabled: true`, `gtaoEnabled: true`, `memory: { geometries: 931, textures: 225 }`
  - Clic diretti sulla barra HUD `.hud-env-bar` (`Notte` → `Perf` → `Alto`) verificati con aggiornamento immediato (`timeOfDay: "notte"`, `graphicsPreset: "alto"`, `csmCascades: 3`).
- **Screenshot Comparativi (`qa-screenshots-pbr/`)**:
  - [01_mattina.png](file:///C:/Users/Vincenzo/Documents/GTA/qa-screenshots-pbr/01_mattina.png) — Luce mediterranea nitida su Piazza del Duomo, ombre CSM definite, GTAO sotto i portici.
  - [02_tramonto.png](file:///C:/Users/Vincenzo/Documents/GTA/qa-screenshots-pbr/02_tramonto.png) — Golden hour calda sul basolato lavico e sulle facciate barocche, prime finestre illuminate.
  - [03_notte.png](file:///C:/Users/Vincenzo/Documents/GTA/qa-screenshots-pbr/03_notte.png) — Cielo notturno profondo, finestre calde emissive, globi dei lampioni e lettura notturna pulita.
  - [04_corso_italia_mare.png](file:///C:/Users/Vincenzo/Documents/GTA/qa-screenshots-pbr/04_corso_italia_mare.png) — Corso Italia, palme di Piazza Europa con ombre proiettate, scogliera lavica e Mare Ionio con increspature Fresnel e schiuma costiera.

---

## Note sulle Prestazioni & Suggerimenti Futuri (Asset `.glb` Blender)

1. **Budget GPU & Draw Calls**:
   - L'aggiunta di 3–4 cascate CSM moltiplica i passaggi di shadow map per gli oggetti che proiettano ombre (`castShadow = true`). Su GPU integrate conviene mantenere **`Alto`** (3 cascate, GTAO off) o **`Performance`** (1 shadow map, composer bypassato).
   - La vegetazione di Corso Italia usa `InstancedMesh` con `alphaTest: 0.45` (evita alpha-sorting costoso ed è compatibile con l'early-depth rejection dopo il cutout).
2. **Asset `.glb` Blender Futuri**:
   - Esportare in **glTF/GLB binario** con compressione **Draco** o **Meshopt** e texture **KTX2 (Basis Universal)** per ridurre VRAM e tempi di caricamento.
   - Per edifici eroici (Cattedrale di Sant'Agata, Palazzo degli Elefanti, Fontana dell'Elefante / Malavoglia, chioschi e veicoli hero), esportare materiali PBR conformi `KHR_materials_clearcoat` / `KHR_materials_specular`, normal map tangenti linear-space, e includere **2–3 livelli LOD** (`LOD0` < 5k tri, `LOD1` < 1.2k tri) così `ShadowCSMManager.applyToObject(gltf.scene)` li integri automaticamente nelle cascate CSM senza saturare il vertex throughput.
