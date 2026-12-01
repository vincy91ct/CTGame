# OVERNIGHT REPORT — Mappa Completa 3D di Catania (Three.js + OSM + Landmark + Streaming)

---

## FASE 0 — Discovery della Codebase

### Architettura e Stack
- **Runtime**: Three.js `^0.187.0`, TypeScript `^5.9.3`, Vite `^8.4.0` (`package.json` con script `dev`, `build: tsc --noEmit && vite build`, `preview`).
- **Git**: repository git non inizializzato in questo container (`NO_GIT`); i checkpoint vengono eseguiti rigorosamente via `npx tsc --noEmit`, `npm run build` e suite di test automatici.
- **Entry point**: `src/main.ts` istanzia `Game` (`src/game/Game.ts`) su `#app`.
- **Motore grafico**:
  - `CameraRig.ts`: `PerspectiveCamera(fov, aspect, 0.065, 2400)` — `far` attuale 2400 (da estendere in Fase 4 a `14000` per Etna e skyline urbano completo).
  - `CataniaAtmosphere.ts`: sky dome di raggio `1550`, starfield `1380`, luna `1240`, `scene.fog` lineare (`fogNear` 215→68, `fogFar` 550→240) — da ampliare in Fase 4 per supportare LOD1 e vista panoramica dell'Etna.
  - `Game.ts`: include rilevamento `isSoftwareGl`, gestione `fenceSync`, loop deterministico e sistema collisioni (`city.colliders` + `city.circles`).
- **Sistema Coordinate Esistente**:
  - `North = -Z`, `East = +X`, `Up = +Y`, scala longitudinale ~1:2 (Via Etnea Duomo → Borgo ≈ 970 u vs ~1.950 m reali).
  - `CITY_BOUNDS` iniziale: `{ xMin: -235, xMax: 956, zMin: -1285, zMax: 130 }`.

### Hero Zones & Monumenti Già Presenti (da NON duplicare né alterare)
1. **Piazza del Duomo, Cattedrale di Sant'Agata, Giardino della Floretta, Palazzo degli Elefanti, Porta Uzeda, La Pescheria, Archi della Marina, Giardino Pacini, Piazza Alcalà, Badia di Sant'Agata** (`src/world/duomoEtneaLayout.ts`, `src/world/duomoEtnea.ts`).
   - `PLAZA`: `x ∈ [-44, 30], z ∈ [-59.5, -2.75]`, centro `(-7.0, -31.125)`.
   - `VIA_ETNEA_HALF_W = 5.5` lungo `x = 0`, `z ∈ [-1250, -59.5]`.
2. **Piazza Università, Palazzo dell'Università, Palazzo San Giuliano, Basilica della Collegiata, Quattro Canti** (`duomoEtneaLayout.ts`, `duomoEtnea.ts`).
3. **Piazza Stesicoro & Anfiteatro Romano** (`src/world/stesicoroLayout.ts`, `src/world/piazzaStesicoro.ts`, scavo archeologico a `y = -2.2` con cutout nel piano ground/asfalto di `City.ts`).
4. **Villa Bellini (Giardino Bellini) & Piazza Roma** (`src/world/sectors/villaBelliniLayout.ts`, `src/world/sectors/villaBellini.ts`, `CORSO_ORIGIN = (0, -671.0)`).
5. **Viale XX Settembre, Piazza Trento, Corso Italia, Piazza Giovanni Verga (Palazzo di Giustizia + Fontana dei Malavoglia), Metro Italia, Piazza Europa, Lungomare (Viale Ruggero di Lauria)** (`src/world/corsoItaliaLayout.ts`, `src/world/corsoItalia.ts`).
   - Inclinazione ESE `CORSO_ANGLE_DEG = 8.0°`, `CORSO_METRICS.lungomareX = 944.0`, `coastlineX = 952.0`.
6. **Mare Ionio (`IonianSea.ts`)**: shader Gerstner 5-onde, `PORTO_COASTLINE_Z = 126.0`, `SEA_MEAN_Y = -1.18`.
7. **Settori legacy in `City.ts`** (`castelloUrsino.ts`, `benedettiniCrociferi.ts`, `teatroMassimoCivita.ts`, `piazzaEuropa.ts`, `cataniaNorth.ts`): contengono lotti generici e piccoli segnaposto dentro `CITY_BOUNDS`; i nuovi landmark georiferiti di Fase 3 verranno integrati evitando ogni compenetrazione con i lotti generici e mantenendo intatti tutti i test in `tests/cityLayout.test.ts`.
8. **Sistemi `groundHeight` e `locationName`**:
   - `getGroundHeight(x, z)` in `City.ts` delega in ordine a: `duomoEtneaGroundHeight`, `stesicoroGroundHeight`, `villaBelliniGroundHeight`, `corsoItaliaGroundHeight`, `sangiulianoGroundHeight`, poi blocchi e fallback.
   - `getLocationName(x, z)` in `City.ts` delega in ordine a: `duomoEtneaLocationName`, `stesicoroLocationName`, `villaBelliniLocationName`, `corsoItaliaLocationName`, strade/blocchi.

---

## FASE 1 — Proiezione Geografica Calibrata (`src/world/geoProjection.ts`)

- Implementata trasformazione di similitudine 2D conforme esatta (`latLonToWorld`, `worldToLatLon`, `metersToWorld`, `worldToMeters`) su piano tangente WGS84 centrato su Catania (`LAT_REF = 37.508°`, `110987.3 m/°lat`, `88321.5 m/°lon`).
- **Confronto coppie di ancore sui 5 punti di controllo Hero**:
  - Coppia A (*Piazza Duomo + Piazza Europa*): `WORLD_SCALE = 0.45293`, `NORTH_ROTATION = +8.623°`, **RMSE = 117.67 m** (residui: Roma 164.27 m, Trento 164.15 m, Verga 123.69 m).
  - Coppia B (*Piazza Roma + Piazza Europa*) — **SELEZIONATA (RMSE inferiore)**: `WORLD_SCALE = 0.43099`, `NORTH_ROTATION = +12.277°` (allineamento quasi esatto di Via Etnea sull'asse `-Z` e di Corso Italia sull'angolo ESE `8°`), **RMSE = 114.63 m** (residui: Duomo 189.09 m / `dx=+13.92 u`, Roma 0.00 m, Trento 115.91 m, Verga 128.51 m, Europa 0.00 m).
- **Coordinate mondo risultanti per i Landmark di Fase 3**:
  - Castello Ursino (`37.4989, 15.0846`) → `(-118.0, +32.7)`
  - Porto di Catania (`37.4965, 15.0955`) → `(+263.4, +233.2)`
  - Teatro Massimo Bellini (`37.5042, 15.0933`) → `(+259.8, -144.5)`
  - Monastero dei Benedettini (`37.5037, 15.0801`) → `(-236.8, -228.1)`
  - Stazione Centrale (`37.5070, 15.1003`) → `(+548.9, -218.7)`
  - Le Ciminiere (`37.5103, 15.1021`) → `(+649.5, -358.3)`
  - Porticciolo di Ognina (`37.5268, 15.1154`) → `(+1312.6, -1021.8)`
  - Stadio Angelo Massimino (`37.5159, 15.0717`) → `(-425.5, -866.4)`
- **Checkpoint Fase 1**: `tests/geoProjection.test.ts` (4/4 pass), `npx tsc --noEmit` & `npm run build` PASS (0 errori).

---

