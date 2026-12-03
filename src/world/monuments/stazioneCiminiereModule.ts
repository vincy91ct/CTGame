import * as THREE from 'three';
import type { AABB, CircleCollider } from '../City';
import { MONUMENT_METRICS, MONUMENT_ORIGINS } from './monumentsLayout';
import {
  applySpecTransform,
  pushSpecLocalAABB,
  pushSpecLocalBox,
  pushSpecLocalCircle,
} from '../standaloneMount';
import {
  addInstancedPalms,
  addInstancedPlazaLamps,
  StaticMeshBatcher,
  type MonumentMaterialPalette,
} from './monumentsMaterials';

export interface StazioneCiminiereHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
}

/**
 * High-detail modular builder for the Eastern Transit & Cultural Corridor:
 *  4A. Stazione Centrale di Catania (1867 neoclassical ochre-yellow terminal,
 *      vaulted iron-and-glass train shed, platforms, tracks & regional trains)
 *  4B. Piazza Papa Giovanni XXIII (Giulio Moschetti's 1904 Fontana del Ratto
 *      di Proserpina + Loredana Cucinotta's undulating white-steel & glass
 *      Metro Catania Stazione Centrale wave canopies)
 *  4C. Le Ciminiere (Viale Africa industrial archaeology sulfur-refinery halls,
 *      curved glazed exhibition auditorium & 6 tall tapered red-brick chimneys)
 */
export function buildStazioneCiminiereModule(
  mats: MonumentMaterialPalette,
  colliders: AABB[],
  circles: CircleCollider[],
  isSoftwareGl: boolean,
): StazioneCiminiereHandle {
  const root = new THREE.Group();
  root.name = 'monument-stazione-ciminiere';

  let waterMesh: THREE.Mesh | null = null;

  // =========================================================================
  // 4A & 4B: STAZIONE CENTRALE + PIAZZA PAPA GIOVANNI XXIII (PROSERPINA + METRO)
  // =========================================================================
  {
    const origin = MONUMENT_ORIGINS.stazioneCentrale;
    const spec = origin.spec;
    const m = MONUMENT_METRICS.stazione;
    const g = new THREE.Group();
    g.name = 'monument-stazione-centrale';
    applySpecTransform(g, spec);
    root.add(g);

    const batch = new StaticMeshBatcher();

    // Main Piazza Papa Giovanni XXIII stone forecourt & rear rail yard ballast apron
    batch.addBox(mats.twoToneSquare, m.apronHalfW * 2, 0.22, 37.0, 0, -0.06, -14.5);
    batch.addBox(mats.darkBasalt, 96.0, 0.22, 29.0, 0, -0.04, 18.0);

    // --- Neoclassical Ochre-Yellow Traveler Building (Fabbricato Viaggiatori) ---
    const bldZ = -5.5;
    // Volcanic lava-stone rusticated plinth + entrance steps
    batch.addBox(mats.lavaAshlar, 76.0, 1.8, 15.2, 0, m.plazaY, bldZ);
    batch.addBox(mats.warmMarble, 28.0, 0.32, 3.6, 0, m.plazaY, bldZ - 9.2);

    // Main ochre-yellow neoclassical wings (West & East)
    batch.addBox(mats.stationOchre, 74.0, 9.6, 14.2, 0, m.plazaY + 1.8, bldZ, true);
    // Projecting central neoclassical pavilion with clock & pediment
    batch.addBox(mats.stationOchre, 24.0, 13.4, 15.6, 0, m.plazaY + 1.8, bldZ, true);
    batch.addBox(mats.syracuseLimestone, 25.2, 0.9, 16.4, 0, m.plazaY + 15.1, bldZ);

    // Classical triangular pediment & station clock above central pavilion
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-10.5, 0);
    pedShape.lineTo(10.5, 0);
    pedShape.lineTo(0, 3.4);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 2.2, bevelEnabled: false });
    batch.add(pedGeo, mats.syracuseLimestone, 0, m.plazaY + 16.0, bldZ - 8.1);

    // Readable "CATANIA CENTRALE" fascia & circular neoclassical station clock on north facade
    batch.addBox(mats.stazioneClockFascia, 15.6, 1.5, 0.28, 0, m.plazaY + 12.2, bldZ - 7.95);
    const clkGeo = new THREE.CylinderGeometry(1.15, 1.15, 0.24, 18);
    batch.add(clkGeo, mats.portaGaribaldiClock, 0, m.plazaY + 17.5, bldZ - 8.18, Math.PI / 2, 0, 0);

    // Arched station portals & pedimented upper windows along the entire north facade
    for (let x = -32; x <= 32; x += 5.33) {
      batch.addBox(mats.warmWindowGlow, 2.5, 4.1, 0.35, x, m.plazaY + 1.8, bldZ - 7.25);
      batch.addBox(mats.syracuseLimestone, 3.0, 0.42, 0.45, x, m.plazaY + 5.9, bldZ - 7.3);
      batch.addBox(mats.warmWindowGlow, 2.2, 3.1, 0.35, x, m.plazaY + 7.2, bldZ - 7.25);
      batch.addBox(mats.syracuseLimestone, 2.8, 0.36, 0.45, x, m.plazaY + 10.35, bldZ - 7.3);
    }
    // Iron-and-glass entrance portico awning facing Piazza Papa Giovanni XXIII
    batch.addBox(mats.wroughtIron, 23.0, 0.42, 4.6, 0, m.plazaY + 6.2, bldZ - 10.1);
    batch.addBox(mats.architecturalGlass, 22.0, 0.16, 3.9, 0, m.plazaY + 6.58, bldZ - 10.1);
    for (let x = -9.6; x <= 9.7; x += 4.8) {
      batch.addCyl(mats.wroughtIron, 0.18, 0.22, 6.2, x, m.plazaY, bldZ - 11.9, 8);
    }

    // --- Rear Vaulted Iron-and-Glass Train Shed, Platforms, Tracks & Regional Trains ---
    // Two raised concrete/stone passenger platforms
    batch.addBox(mats.basolatoPaving, 84.0, 0.42, 5.2, 0, 0.08, 4.6);
    batch.addBox(mats.basolatoPaving, 84.0, 0.42, 4.8, 0, 0.08, 16.4);
    // Vaulted iron truss canopy + glazed roof skylights
    batch.addBox(mats.wroughtIron, 80.0, 0.55, 19.2, 0, 7.6, 11.2, true);
    batch.addBox(mats.architecturalGlass, 76.0, 0.3, 12.8, 0, 8.15, 11.2);
    for (let x = -34; x <= 34; x += 13.6) {
      batch.addCyl(mats.wroughtIron, 0.24, 0.28, 7.6, x, 0.45, 4.6, 8);
      batch.addCyl(mats.wroughtIron, 0.24, 0.28, 7.6, x, 0.45, 16.4, 8);
    }
    // 3 Parallel Steel Railway Tracks
    for (const tz of [10.4, 21.8, 26.2]) {
      batch.addBox(mats.wroughtIron, 94.0, 0.14, 0.2, 0, 0.18, tz - 0.72);
      batch.addBox(mats.wroughtIron, 94.0, 0.14, 0.2, 0, 0.18, tz + 0.72);
    }
    // Two sleek Italian Regional Train silhouettes (silver body + blue/red window stripe)
    for (const [trainX, trainZ] of [
      [-14, 10.4],
      [18, 21.8],
    ] as [number, number][]) {
      batch.addBox(mats.whiteSteel, 36.0, 3.4, 2.75, trainX, 0.55, trainZ, true);
      batch.addBox(mats.architecturalGlass, 34.4, 1.15, 2.86, trainX, 2.15, trainZ);
      batch.addBox(mats.darkBasalt, 35.6, 0.48, 2.4, trainX, 0.18, trainZ);
    }

    // --- Fontana del Ratto di Proserpina (Giulio Moschetti, 1904) in Piazza Papa Giovanni XXIII ---
    const proX = m.proserpinaLocalX; // 0
    const proZ = m.proserpinaLocalZ; // -23.8
    // Wide stepped circular limestone & lava basin with sculpted torus coping rim
    batch.addCyl(mats.lavaAshlar, 7.6, 7.9, 0.35, proX, m.plazaY, proZ, 24);
    batch.addCyl(mats.syracuseLimestone, 6.9, 7.1, 0.68, proX, m.plazaY + 0.32, proZ, 24);
    const rimGeo = new THREE.TorusGeometry(6.72, 0.28, 10, 28);
    rimGeo.rotateX(Math.PI / 2);
    batch.add(rimGeo, mats.warmMarble, proX, m.plazaY + 1.12, proZ);
    // Dramatic central volcanic rockwork pinnacle
    const rockBase = new THREE.DodecahedronGeometry(2.65, 1);
    rockBase.scale(1.1, 0.92, 1.1);
    batch.add(rockBase, mats.lavaFlow1669, proX, m.plazaY + 1.9, proZ);
    const rockMid = new THREE.DodecahedronGeometry(1.7, 1);
    rockMid.scale(1.0, 1.15, 1.0);
    batch.add(rockMid, mats.lavaFlow1669, proX, m.plazaY + 3.45, proZ);
    // 4 Rearing Bronze/Marble Sea Horses (Cavalli Marini) bursting radially from the rockwork
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const hx = proX + Math.cos(a) * 2.9;
      const hz = proZ + Math.sin(a) * 2.9;
      batch.addBox(mats.warmMarble, 0.72, 1.65, 1.55, hx, m.plazaY + 1.15, hz, false, -a);
      batch.addCyl(mats.warmMarble, 0.28, 0.38, 1.25, hx + Math.cos(a) * 0.45, m.plazaY + 2.35, hz + Math.sin(a) * 0.45, 8);
    }
    // Crowning Sculptural Group of Pluto & Proserpina
    batch.addCyl(mats.warmMarble, 0.55, 0.72, 2.35, proX - 0.25, m.plazaY + 4.35, proZ, 10);
    batch.addCyl(mats.warmMarble, 0.42, 0.52, 2.05, proX + 0.35, m.plazaY + 4.9, proZ + 0.12, 10);
    pushSpecLocalCircle(circles, spec, proX, proZ, 7.4);

    // --- Metro Catania Stazione Centrale: Undulating White-Steel & Glass Wave Canopies ---
    const metX = m.metroLocalX; // -32.9
    const metZ = m.metroLocalZ; // -23.3
    // Recessed stairwell parapet & handrail
    batch.addBox(mats.syracuseLimestone, 14.5, 0.85, 5.2, metX, m.plazaY, metZ);
    batch.addBox(mats.darkBasalt, 12.8, 0.55, 3.8, metX, m.plazaY + 0.36, metZ);
    // Iconic undulating sinusoidal wave canopy (8 sculptural white-steel rib bays + translucent glass panels)
    const waveRibs = 9;
    for (let i = 0; i < waveRibs; i++) {
      const t = i / (waveRibs - 1);
      const rx = metX - 7.8 + t * 15.6;
      const waveH = 4.35 + Math.sin(t * Math.PI * 2.0) * 1.15;
      // Sleek V-columns supporting wave ribs
      if (i % 2 === 0) {
        batch.addCyl(mats.whiteSteel, 0.14, 0.18, waveH, rx, m.plazaY, metZ - 2.6, 8);
        batch.addCyl(mats.whiteSteel, 0.14, 0.18, waveH, rx, m.plazaY, metZ + 2.6, 8);
      }
      // Sculptural arching rib
      batch.addBox(mats.whiteSteel, 0.32, 0.36, 6.4, rx, m.plazaY + waveH, metZ, true);
      if (i < waveRibs - 1) {
        const nextT = (i + 1) / (waveRibs - 1);
        const nextH = 4.35 + Math.sin(nextT * Math.PI * 2.0) * 1.15;
        const midH = (waveH + nextH) * 0.5;
        const pitch = Math.atan2(nextH - waveH, 15.6 / (waveRibs - 1));
        const panel = new THREE.BoxGeometry(2.05, 0.14, 6.0);
        batch.add(panel, mats.architecturalGlass, rx + 0.98, m.plazaY + midH + 0.12, metZ, 0, 0, pitch);
      }
    }
    // Crisp "M STAZIONE CENTRALE · FCE" Metro Totem Sign
    batch.addBox(mats.wroughtIron, 0.35, 4.4, 0.35, metX + 8.6, m.plazaY, metZ - 2.4);
    batch.addBox(mats.metroCataniaSign, 2.4, 1.25, 0.28, metX + 8.6, m.plazaY + 3.2, metZ - 2.4);
    pushSpecLocalAABB(colliders, spec, metX, metZ, 14.8, 5.6);

    // AMTS Bus Shelter canopy on the east forecourt
    batch.addBox(mats.wroughtIron, 11.0, 0.22, 3.2, 28.0, m.plazaY + 3.2, -23.0);
    batch.addBox(mats.architecturalGlass, 10.6, 0.1, 2.8, 28.0, m.plazaY + 3.4, -23.0);
    for (const sx of [23.2, 28.0, 32.8]) {
      batch.addCyl(mats.wroughtIron, 0.1, 0.12, 3.2, sx, m.plazaY, -21.8, 8);
    }

    batch.flush(g, isSoftwareGl, 'stazione-centrale');

    // Animated shimmering turquoise water disc inside Fontana del Ratto di Proserpina
    const wGeo = new THREE.CylinderGeometry(6.48, 6.48, 0.12, 24);
    waterMesh = new THREE.Mesh(wGeo, mats.fountainWater);
    waterMesh.position.set(proX, m.plazaY + 1.08, proZ);
    waterMesh.name = 'proserpina-fountain-water';
    g.add(waterMesh);

    // Instanced palms & modern/historic lamps across Piazza Papa Giovanni XXIII
    addInstancedPalms(
      g,
      [
        [-42, m.plazaY, -18, 1.12],
        [-22, m.plazaY, -28, 1.05],
        [15, m.plazaY, -27, 1.15],
        [26, m.plazaY, -27, 1.06],
        [40, m.plazaY, -22, 1.1],
      ],
      mats.palmBark,
      mats.foliageGreen,
      'stazione',
    );
    addInstancedPlazaLamps(
      g,
      [
        [-14, m.plazaY, -19],
        [14, m.plazaY, -19],
        [-10, m.plazaY, -28],
        [10, m.plazaY, -28],
        [36, m.plazaY, -19],
        [-38, m.plazaY, -14],
      ],
      mats.wroughtIron,
      mats.lampGlow,
      'stazione',
    );

    // Solid building collider for Stazione Centrale terminal building
    pushSpecLocalBox(colliders, spec, {
      minX: -37.5,
      maxX: 37.5,
      minZ: bldZ - 7.8,
      maxZ: bldZ + 7.8,
    });
  }

  // =========================================================================
  // 4C: LE CIMINIERE (Viale Africa — Industrial Archaeology & Red-Brick Chimneys)
  // =========================================================================
  {
    const origin = MONUMENT_ORIGINS.leCiminiere;
    const spec = origin.spec;
    const m = MONUMENT_METRICS.ciminiere;
    const g = new THREE.Group();
    g.name = 'monument-le-ciminiere';
    applySpecTransform(g, spec);
    root.add(g);

    const batch = new StaticMeshBatcher();

    // Open landscaped pedestrian courtyard facing Viale Africa
    batch.addBox(mats.basolatoPaving, m.apronHalfW * 2, 0.22, m.apronHalfD * 2, 0, -0.06, 0);

    // Historic Sulfur-Refinery Lava-Stone & Brick Exhibition Halls (West & South)
    batch.addBox(mats.lavaAshlar, 38.0, 10.6, 20.0, -14.0, m.plazaY, -11.5, true);
    batch.addBox(mats.terracottaRoof, 39.2, 1.5, 21.0, -14.0, m.plazaY + 10.6, -11.5);
    // Tall arched industrial windows on the sulfur refinery hall
    for (let x = -28; x <= 0; x += 5.6) {
      batch.addBox(mats.warmWindowGlow, 2.4, 5.4, 0.32, x, m.plazaY + 2.6, -1.4);
      batch.addBox(mats.redKilnBrick, 3.0, 0.55, 0.42, x, m.plazaY + 8.0, -1.35);
    }

    // Hall detailing: basalt plinth course, limestone cornice, pilasters, sills, side windows
    batch.addBox(mats.darkBasalt, 38.5, 0.7, 20.5, -14.0, m.plazaY, -11.5);
    batch.addBox(mats.syracuseLimestone, 38.6, 0.5, 20.6, -14.0, m.plazaY + 10.0, -11.5);
    for (let i = 0; i < 5; i++) {
      // Lava-stone pilasters between the tall arched windows (south facade)
      batch.addBox(mats.darkBasalt, 0.9, 10.0, 0.5, -25.2 + i * 5.6, m.plazaY, -1.25);
    }
    for (const qx of [-32.5, 4.5]) {
      batch.addBox(mats.darkBasalt, 1.0, 10.0, 0.5, qx, m.plazaY, -1.25);
    }
    for (let i = 0; i < 6; i++) {
      batch.addBox(mats.syracuseLimestone, 3.0, 0.3, 0.55, -28 + i * 5.6, m.plazaY + 2.3, -1.25);
    }
    // West gable (Viale Africa side) windows with brick lintels & limestone sills
    for (const wz of [-17.5, -11.5, -5.5]) {
      batch.addBox(mats.warmWindowGlow, 0.32, 5.4, 2.4, -33.1, m.plazaY + 2.6, wz);
      batch.addBox(mats.redKilnBrick, 0.42, 0.55, 3.0, -33.05, m.plazaY + 8.0, wz);
      batch.addBox(mats.syracuseLimestone, 0.55, 0.3, 3.0, -33.05, m.plazaY + 2.3, wz);
    }
    // North facade windows (x = -28 is hidden behind the first chimney base)
    for (let i = 1; i < 6; i++) {
      const nx = -28 + i * 5.6;
      batch.addBox(mats.warmWindowGlow, 2.4, 5.4, 0.32, nx, m.plazaY + 2.6, -21.6);
      batch.addBox(mats.redKilnBrick, 3.0, 0.55, 0.42, nx, m.plazaY + 8.0, -21.55);
      batch.addBox(mats.syracuseLimestone, 3.0, 0.3, 0.55, nx, m.plazaY + 2.3, -21.55);
    }
    // Iron-and-glass clerestory monitor along the hall ridge
    batch.addBox(mats.wroughtIron, 31.0, 0.35, 3.4, -14.0, m.plazaY + 12.1, -11.5);
    batch.addBox(mats.architecturalGlass, 30.0, 1.5, 2.6, -14.0, m.plazaY + 12.45, -11.5);
    batch.addBox(mats.wroughtIron, 31.0, 0.3, 3.4, -14.0, m.plazaY + 13.95, -11.5);

    // Secondary Red-Brick Industrial Pavilion (South-East)
    batch.addBox(mats.redKilnBrick, 32.0, 9.4, 18.5, 18.0, m.plazaY, 13.0, true);
    batch.addBox(mats.wroughtIron, 33.0, 0.85, 19.4, 18.0, m.plazaY + 9.4, 13.0);
    for (let x = 6; x <= 30; x += 6.0) {
      batch.addBox(mats.architecturalGlass, 3.2, 5.2, 0.35, x, m.plazaY + 2.0, 3.65);
    }

    // Pavilion detailing: cornice, limestone pilasters/lintels/sills, sawtooth north-light roof
    batch.addBox(mats.syracuseLimestone, 32.5, 0.4, 19.0, 18.0, m.plazaY + 9.0, 13.0);
    for (const px of [9, 15, 21, 27]) {
      batch.addBox(mats.syracuseLimestone, 0.8, 9.0, 0.4, px, m.plazaY, 3.55);
    }
    for (let x = 6; x <= 30; x += 6.0) {
      batch.addBox(mats.syracuseLimestone, 3.8, 0.45, 0.5, x, m.plazaY + 7.2, 3.55);
      batch.addBox(mats.syracuseLimestone, 3.6, 0.25, 0.5, x, m.plazaY + 1.75, 3.55);
    }
    const sawShape = new THREE.Shape();
    sawShape.moveTo(0, 0);
    for (let i = 0; i < 5; i++) {
      sawShape.lineTo(i * 6.0, 1.9);
      sawShape.lineTo((i + 1) * 6.0, 0);
    }
    sawShape.closePath();
    const sawGeo = new THREE.ExtrudeGeometry(sawShape, { depth: 15.4, bevelEnabled: false });
    batch.add(sawGeo, mats.wroughtIron, 3.0, m.plazaY + 10.25, 5.3);
    for (let i = 0; i < 5; i++) {
      batch.addBox(mats.architecturalGlass, 0.12, 1.8, 15.0, 3.0 + i * 6.0 - 0.05, m.plazaY + 10.3, 13.0);
    }

    // Contemporary Curved Steel-and-Glass Auditorium Drum (North-East, Giacomo Leone)
    batch.addCyl(mats.architecturalGlass, 12.0, 12.6, 11.4, 21.0, m.plazaY, -12.0, 20, true);
    batch.addCyl(mats.whiteSteel, 12.8, 13.1, 1.05, 21.0, m.plazaY + 11.4, -12.0, 20);
    batch.addCyl(mats.wroughtIron, 12.4, 12.4, 0.45, 21.0, m.plazaY + 5.8, -12.0, 20);
    // Vertical steel structural fin ribs wrapping the glazed drum
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      batch.addBox(
        mats.whiteSteel,
        0.38,
        11.6,
        0.72,
        21.0 + Math.cos(a) * 12.5,
        m.plazaY,
        -12.0 + Math.sin(a) * 12.5,
        false,
        -a,
      );
    }
    // Drum base ring, shallow conical steel roof and glazed lantern
    batch.addCyl(mats.darkBasalt, 13.3, 13.3, 0.35, 21.0, m.plazaY, -12.0, 24);
    batch.addCyl(mats.whiteSteel, 7.0, 12.9, 1.6, 21.0, m.plazaY + 12.45, -12.0, 20);
    batch.addCyl(mats.architecturalGlass, 3.4, 4.2, 0.9, 21.0, m.plazaY + 14.05, -12.0, 16);
    batch.addCyl(mats.whiteSteel, 3.6, 3.6, 0.25, 21.0, m.plazaY + 14.95, -12.0, 16);
    // Modern cantilevered entrance canopy facing Viale Africa (West)
    batch.addBox(mats.whiteSteel, 12.0, 0.45, 8.5, -34.0, m.plazaY + 4.4, 6.0);
    batch.addBox(mats.architecturalGlass, 10.8, 0.16, 7.2, -34.0, m.plazaY + 4.82, 6.0);
    batch.addCyl(mats.whiteSteel, 0.22, 0.26, 4.4, -38.5, m.plazaY, 2.5, 8);
    batch.addCyl(mats.whiteSteel, 0.22, 0.26, 4.4, -38.5, m.plazaY, 9.5, 8);

    // 6 Iconic Tall Tapered Red-Brick Smokestacks ("Le Ciminiere") with Iron Tension Rings
    // Last value = side of the kiln base that stays visible (1 = +z, -1 = -z)
    const chimneys: [number, number, number, 1 | -1][] = [
      [-31.0, 14.0, 34.0, 1],
      [-18.5, 18.0, 30.5, 1],
      [-5.0, 15.0, 36.5, 1],
      [6.0, 2.0, 28.0, -1],
      [-28.0, -22.5, 31.5, -1],
      [33.5, -24.0, 27.5, 1],
    ];
    for (const [cx, cz, ch, face] of chimneys) {
      // Square volcanic lava-stone kiln base + arched furnace flue recess
      batch.addBox(mats.lavaAshlar, 4.5, 4.6, 4.5, cx, m.plazaY, cz, true);
      batch.addBox(mats.syracuseLimestone, 4.85, 0.42, 4.85, cx, m.plazaY + 4.55, cz);
      // Tapered red kiln-brick chimney shaft
      batch.addCyl(mats.redKilnBrick, 0.92, 1.92, ch, cx, m.plazaY + 4.9, cz, 14, true);
      // Dark wrought-iron reinforcement tension rings along the shaft
      for (const frac of [0.25, 0.5, 0.75]) {
        const r = 1.92 + (0.92 - 1.92) * frac + 0.06;
        batch.addCyl(mats.wroughtIron, r, r, 0.35, cx, m.plazaY + 4.9 + ch * frac, cz, 14);
      }
      // Corbeled brick & limestone crown ring
      batch.addCyl(mats.syracuseLimestone, 1.35, 1.05, 1.15, cx, m.plazaY + 4.8 + ch, cz, 14);
      batch.addCyl(mats.darkBasalt, 1.18, 1.25, 0.55, cx, m.plazaY + 5.95 + ch, cz, 14);
      // Arched furnace flue opening on the visible face of the kiln base
      batch.addBox(mats.darkBasalt, 1.5, 2.5, 0.16, cx, m.plazaY, cz + face * 2.3);
      batch.addBox(mats.syracuseLimestone, 2.1, 0.32, 0.26, cx, m.plazaY + 2.5, cz + face * 2.3);
      // Flared brick corbel course under the crown
      batch.addCyl(mats.redKilnBrick, 1.12, 0.98, 0.5, cx, m.plazaY + 4.4 + ch, cz, 14);
      pushSpecLocalCircle(circles, spec, cx, cz, 2.7);
    }

    batch.flush(g, isSoftwareGl, 'le-ciminiere');

    addInstancedPalms(
      g,
      [
        [-38, m.plazaY, -16, 1.05],
        [-38, m.plazaY, 22, 1.1],
        [-10, m.plazaY, 26, 1.0],
        [36, m.plazaY, 24, 1.08],
      ],
      mats.palmBark,
      mats.foliageGreen,
      'ciminiere',
    );
    addInstancedPlazaLamps(
      g,
      [
        [-28, m.plazaY, 2],
        [-14, m.plazaY, 5],
        [-2, m.plazaY, 5],
        [10, m.plazaY, -2],
        [-24, m.plazaY, 22],
      ],
      mats.wroughtIron,
      mats.lampGlow,
      'ciminiere',
    );

    pushSpecLocalBox(colliders, spec, {
      minX: -33.5,
      maxX: 5.5,
      minZ: -22.0,
      maxZ: -1.0,
    });
    pushSpecLocalBox(colliders, spec, {
      minX: 1.5,
      maxX: 34.5,
      minZ: 3.5,
      maxZ: 22.5,
    });
    pushSpecLocalCircle(circles, spec, 21.0, -12.0, 12.8);
  }

  const update = (_dt: number, elapsed: number) => {
    if (waterMesh) {
      waterMesh.rotation.y = elapsed * 0.14;
      const mat = waterMesh.material as THREE.MeshStandardMaterial;
      mat.opacity = 0.84 + Math.sin(elapsed * 2.1) * 0.05;
    }
  };

  return { group: root, update };
}