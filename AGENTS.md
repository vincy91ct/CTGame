# AGENTS.md — Guida Agenti per Importazione Asset 3D e Ottimizzazione (`CTGame`)

Questo documento istruisce gli agenti AI su come importare nuovi modelli 3D (`.glb`), mantenerli leggeri su **PC desktop, laptop con GPU integrata, mobile/WebGL2 ridotto e software rendering**, e validare ogni modifica senza introdurre regressioni.

---

## 1. Regole Fondamentali (Non Negoziabili)

1. **Usa sempre il loader condiviso**: importa `getSharedGltfLoader()` da `src/world/sharedGltfLoader.ts` (ha `THREE.Cache.enabled = true`, `DRACOLoader` e `MeshoptDecoder` già configurati).
   - **NON** creare mai un nuovo `new GLTFLoader()` in altri file (tutti i loader runtime, inclusi natura, veicoli, dashboard e `src/world/aerialAndAirport.ts`, usano `getSharedGltfLoader()`).
2. **Non toccare i dati mappa generati**: non modificare `public/data/catania/` se non richiesto esplicitamente da una rigenerazione OSM.
3. **Nessun file orfano nel repo**: qualsiasi `.glb` aggiunto in `src/assets/nature/` o `src/assets/vehicles/` deve essere referenziato nel rispettivo registro (`natureGlbLoader.ts`, `vehicleGlbLoader.ts` o `aerialAndAirport.ts`). Evita di lasciare varianti inutilizzate su disco.
4. **Comprimi sempre i `.glb` prima dell'importazione**: i modelli grezzi (2–3 MB senza Draco/Meshopt) gonfiano `dist/`, tempi di download, parsing main-thread e VRAM.
5. **Ombre minime indispensabili**:
   - Vegetazione bassa, fiori, cespugli, erba, funghi, ciottoli, arredi piccoli (`micro` / `mid`): **`castShadow = false`**.
   - Veicoli GLB: `castShadow = true` **solo** sulla carrozzeria principale (`role === 'paint'`), mai su `trim`, `glass`, luci o dettagli interni.
   - Alberi ad alto fusto (`tree`): ombre consentite solo tramite celle prossime (`<= 260m + radius`), disattivate su software WebGL e tier bassi.

---

## 2. Mappa dei Loader e Dove Aggiungere Asset

| Categoria 3D | Cartella asset | Modulo di registrazione / caricamento | Strategia di rendering |
|---|---|---|---|
| **Natura, alberi, rocce, erba, fiori** | `src/assets/nature/*.glb` | `src/world/natureGlbLoader.ts` (`NATURE_GLB_SPECS`) | `NatureInstancedCollector` con celle spaziali `280m × 280m`, `InstancedMesh` con `frustumCulled = true` e distance culling |
| **Veicoli guidabili / traffico / emergenza** | `src/assets/vehicles/*.glb` | `src/world/vehicleGlbLoader.ts` (`GLB_VEHICLE_SPECS`) + `src/config.ts` (`VEHICLE_PROFILES`) | Template normalizzato e condiviso in `templateCache`, clonato leggero per istanza con varianti colore |
| **Cruscotto abitacolo 1ª persona** | `src/assets/vehicles/car-dashboard.glb` | `src/world/dashboardGlbLoader.ts` | Mesh condivisa con `CanvasTexture` live tachimetro/giri |
| **Veicoli aerei / Fontanarossa** | `src/assets/vehicles/*.glb` | `src/world/aerialAndAirport.ts` | Loader condiviso `getSharedGltfLoader()` (supporta Draco/Meshopt) + `polishMeshMaterials` e `dispose()` |
| **Animali procedurali / uccelli** | pacchetto `procedural-animals` + `src/people/` | `src/people/proceduralAnimalPool.ts`, `src/people/animalWorker.ts` | Build asincrona su Web Worker (max 2 job concorrenti) |
| **Monumenti / edifici procedurali** | `src/assets/monuments/`, `src/assets/buildings/`, `src/assets/streets/`, `src/assets/lamps/` | `src/assets/registry.ts` + moduli `src/world/` | Mantenere merge statici (`mergeStaticMeshes`) e distanza di culling settoriale in `src/world/City.ts` |

> **Nota su Vite (`vite.config.ts`)**: `assetsInclude: ['**/*.glb']` è attivo. Importa i nuovi GLB con `new URL('../assets/.../NomeFile.glb', import.meta.url).href` esattamente come in `natureGlbLoader.ts` e `vehicleGlbLoader.ts` così Vite genera URL hash-safe anche con spazi nel nome file.

---

## 3. Budget Tecnici per Tipologia di Asset

Rispetta questi limiti massimi per mantenere `60 FPS` su fascia media e giocabilità su hardware integrato/mobile:

| Tipo di Asset | Max Triangoli (LOD0) | Max Draw Calls / Mesh nel GLB | Max Texture per Asset | Max Risoluzione Texture | Peso Target `.glb` (Draco/Meshopt) | `castShadow` |
|---|---:|---:|---:|---:|---:|---|
| **Micro-natura** (erba, trifoglio, fiori, funghi, ciottoli) | `<= 300` (ideale `< 150`) | `1` (idealmente 1 materiale) | `0–1` (preferisci vertex color / palette unica) | `256×256` | `< 40 KB` | `false` |
| **Arbusti / Rocce medie** (`mid`) | `<= 900` | `1–2` | `0–1` | `512×512` | `< 120 KB` | `false` |
| **Alberi / Palme / Pini** (`tree`) | `<= 2,500` (evita `> 4,000`) | `1–2` (`trunk` + `foliage`) | `1–2` | `512×512` | `< 350 KB` | Solo vicino (`<= 260m`) |
| **Veicolo traffico / civile** | `<= 4,500` | `<= 4` ruoli (`paint`, `trim`, `glass`, `light`) | `0–1` | `512×512` | `< 350 KB` | Solo `paint` |
| **Veicolo Hero / Speciale** | `<= 8,000` | `<= 5` | `1–2` | `1024×1024` | `< 700 KB` | Solo `paint` |
| **Arredo urbano ripetuto** (panchine, lampioni, bidoni) | `<= 400` | `1` (compatibile con instancing / merge) | `0–1` | `256×256` | `< 60 KB` | Solo elementi alti (`>= 2.5m`) |

### Regole di preparazione in Blender / `gltf-transform`
Prima di inserire un nuovo `.glb`:
1. Applica tutte le trasformazioni (`Ctrl+A -> All Transforms`), imposta origine a terra (`Y = 0` al punto d'appoggio centrato in XZ) e scala metrica reale `1 unit = 1 meter`.
2. Unisci mesh che condividono lo stesso materiale (`Join`) per ridurre il numero di sub-part (`parts.length`) e quindi di `InstancedMesh` / draw call.
3. Rimuovi nodi vuoti, camere, luci di scena Blender, UV channel inutilizzati e animazioni non necessarie.
4. Ottimizza e comprimi (Meshopt o Draco + resize texture):
   ```powershell
   npx --yes @gltf-transform/cli optimize input.glb output.glb --compress meshopt --texture-compress webp --texture-size 512
   ```
   *(In alternativa usa `--compress draco`; `getSharedGltfLoader()` supporta entrambi senza pacchetti extra).*
5. Riduci i poligoni di alberi/rocce complessi se superano i budget sopra (es. Blender `Decimate` o `gltf-transform simplify`) prima di committare.

---

## 4. Checklist Operativa per Aggiungere un Nuovo Asset

### Caso A — Nuovo Asset Naturale / Vegetazione / Roccia
1. Salva il `.glb` ottimizzato in `src/assets/nature/` (usa nomi puliti senza spazi multipli finali, es. `OliveTree.glb`).
2. Apri `src/world/natureGlbLoader.ts`:
   - Aggiungi la nuova chiave al type `NatureGlbKey`.
   - Aggiungi l'entry in `NATURE_GLB_SPECS`:
     - `fileName`: nome esatto del file `.glb`.
     - `targetHeight`: altezza reale attesa in metri a `scale = 1`.
     - `foliageRole`: `'foliage'` | `'bark'` | `'rock'` | `'flower'` (controlla `AlphaTest`, vento su foliage in `applyFoliageWindShader` e tinta per istanza).
     - `distanceClass` (classificazione automatica o esplicita verso `'micro'` / `'mid'` / `'tree'` per il distance culling e ombre).
3. Posiziona l'asset nei moduli di settore (`src/world/natureCityDressing.ts`, `villaBellini.ts`, `giardinoPacini.ts`, ecc.) usando **`getActiveCityNatureCollector()?.add(...)` o `.addAtHeight(...)`** — **MAI** creare decine di `THREE.Mesh` standalone o `new GLTFLoader()` per ogni singolo albero/pianta!
4. Se l'asset appartiene a una famiglia con varianti (`broadleaf`, `pine`, `palm`, `rock`, ecc.), aggiornane il selettore in `pickNatureVariant(...)` e copri la nuova chiave nei test in `src/world/natureGlbLoader.test.ts`.

### Caso B — Nuovo Veicolo
1. Salva il `.glb` ottimizzato in `src/assets/vehicles/` con orientamento muso consistente e dimensioni realistiche.
2. Apri `src/world/vehicleGlbLoader.ts`:
   - Aggiungi la chiave a `GlbModelKey` e la configurazione in `GLB_VEHICLE_SPECS` (`fileName`, `targetLength`, `paintColors`, eventuale `seatY`/`steerPos`, ecc.).
   - Verifica che i nomi dei materiali rientrino in `classifyBodyRole()` (`paint`, `trim`, `glass`, `emissive`, `wheel`) in modo che `castShadow` sia attivo **solo** su `paint` e la vernice dinamica si applichi correttamente.
   - Se le ruote sono separate o integrate nella carrozzeria, verifica il flag corrispondente (`bakeWheels` / sostituzione `car.wheels`) per evitare doppie ruote sovrapposte.
3. Se è una nuova classe fisica (`VehicleType`), aggiungi il profilo in `src/config.ts` (`VEHICLE_PROFILES`) e gli spawn in `src/world/vehicleSpawns.ts`.
4. Verifica che `src/world/vehicleGlbLoader.test.ts` e `src/world/vehicleSpawns.test.ts` validino il nuovo file GLB e i relativi spawn.

### Caso C — Nuova Struttura Statica / Settore di Catania
1. Inserisci geometrie ripetitive (pali, alberi, aiuole) attraverso `NatureInstancedCollector` oppure `InstancedMesh`.
2. Raggruppa geometrie statiche che condividono lo stesso materiale tramite `mergeStaticMeshes(...)` in `src/world/City.ts`.
3. Se il modulo è periferico/locale, registralo nell'array di culling settoriale in `src/world/City.ts` con bounding sphere XZ così venga nascosto automaticamente oltre `drawDistance`.
4. Aggiungi eventuali esclusioni OSM in `src/world/cataniaMasks.ts` se il monumento sostituisce edifici/strade OSM, **senza modificare i JSON in `public/data/catania/`**.

---

## 5. Gate di Verifica Obbligatori Dopo Ogni Importazione

Prima di dichiarare completata l'importazione di un nuovo asset 3D, esegui sempre in PowerShell:

```powershell
# 1. Typecheck e test completi
npm run lint
npm test
npx --yes tsx --test src/world/natureGlbLoader.test.ts src/world/vehicleGlbLoader.test.ts src/world/vehicleSpawns.test.ts

# 2. Build produzione e controllo dimensione dist/
npm run build
[math]::Round(((Get-ChildItem dist -Recurse -File | Measure-Object Length -Sum).Sum / 1MB), 2)
```

Controlla infine in browser (o via Playwright headless su `dist/`):
- **0 errori 404** sulle richieste `.glb` e `.wasm` (attenzione a caratteri speciali / spazi nei nomi file).
- **0 errori console / WebGL**.
- Posizione, scala metrica, orientamento e ombre coerenti con strada/terreno e nessuna comparsa di doppi modelli procedurali.
- Draw call e triangoli medi per frame sotto controllo rispetto al benchmark precedente (`~1,460` draw calls e `~3.1M` triangoli su preset `alto`).
