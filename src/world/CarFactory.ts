import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { VehicleType } from '../config';

export type CarType = VehicleType;

export interface DriverArmsRig {
  /** Forearm+sleeve groups scaled/oriented from fixed shoulders to moving hand grips */
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  /** Shoulder anchor positions in interiorGroup local space */
  leftShoulder: THREE.Vector3;
  rightShoulder: THREE.Vector3;
  /** Target markers mounted directly on the rotating steering wheel / handlebars */
  leftGripTarget: THREE.Object3D;
  rightGripTarget: THREE.Object3D;
}

export interface MotoRiderRig {
  root: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  /** Dynamic upper/forearm groups connecting rider shoulders to handlebar grips */
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftShoulderMarker: THREE.Object3D;
  rightShoulderMarker: THREE.Object3D;
  /** Hands mounted on handlebars visible only when 3rd-person rider is shown */
  handlebarHands: THREE.Group;
  /** Swappable rider jacket & helmet materials (player outfit vs AI commuter) */
  jacketMat: THREE.MeshStandardMaterial;
  helmetMat: THREE.MeshStandardMaterial;
}

export interface VehicleCockpit {
  /** Driver eye position in unscaled car local space (+Z forward, +Y up, +X driver's left) */
  seatLocal: { x: number; y: number; z: number };
  /** Exterior meshes hidden only when player drives THIS vehicle in 1st-person */
  exteriorHide: THREE.Object3D[];
  /** Interior cockpit (dashboard, steering wheel, A-pillars, mirrors, driver arms) visible only in 1st-person */
  interiorGroup: THREE.Group;
  /** Animated steering wheel / handlebar pivot rotated with steering input */
  steeringWheel: THREE.Object3D | null;
  /** True if steering wheel spins on local Z (wheel) vs Y (motorcycle handlebars) */
  steerAxis?: 'z' | 'y';
  /** Animated speedometer needle pivot rotated by speed */
  speedNeedle?: THREE.Object3D | null;
  /** Animated tachometer (RPM) needle pivot rotated by live engine RPM */
  rpmNeedle?: THREE.Object3D | null;
  /** 5 LED shift-light indicators across the binnacle brow */
  shiftLights?: THREE.Mesh[];
  /** Articulated first-person driver arms tracking steering wheel / handlebars */
  driverArms?: DriverArmsRig | null;
}

export interface BuiltCar {
  group: THREE.Group;
  /** Optional suspended chassis pivot for 4/6-wheel pitch/roll/heave dynamics */
  chassisGroup?: THREE.Group | null;
  /** Optional ground-pivoted lean group (motorcycle cornering lean + kickstand tilt) */
  leanGroup?: THREE.Group | null;
  /** Optional articulated 3rd-person seated rider (motorcycle) */
  motoRider?: MotoRiderRig | null;
  /** every wheel — {group, spinner, isFront, lx, lz} (motorcycle has 2, truck has 6) */
  wheels: { group: THREE.Group; spinner: THREE.Group; isFront: boolean; lx: number; lz: number }[];
  lightBar: { left: THREE.Mesh; right: THREE.Mesh } | null;
  taillightMats: THREE.MeshStandardMaterial[];
  taillightMeshes?: THREE.Mesh[];
  /** True once a GLB exterior mesh has replaced the procedural shell (uses UV-free ruby taillight mats) */
  usesGlbTaillights?: boolean;
  /** Resolved GLB model identifier (e.g. 'bmw' or 'chevrolet' for dual-model 'sedan') */
  glbModelKey?: string;
  /** Additive exhaust flame meshes toggled during NOS boost & upshift backfire */
  exhaustFlames?: THREE.Mesh[];
  bodyMat: THREE.MeshStandardMaterial;
  cabinMat: THREE.MeshStandardMaterial;
  name: CarType;
  cockpit: VehicleCockpit;
  dims: {
    width: number;
    length: number;
    /** collision circle radius (traffic + player) */
    bodyR: number;
    /** lateral axle offset from center (for rear wheel FX) */
    rearAxleZ: number;
    /** nose position for smoke FX */
    noseZ: number;
  };
}

// ============================================================================
// PROCEDURAL TEXTURE CACHE & GENERATORS
// ============================================================================

const textureCache = new Map<string, THREE.CanvasTexture>();

function getCachedTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  options?: {
    srgb?: boolean;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
  }
): THREE.CanvasTexture {
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (options?.repeatX || options?.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  if (options?.srgb !== false) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = options?.anisotropy ?? 4;
  tex.needsUpdate = true;

  textureCache.set(key, tex);
  return tex;
}

/** Micro-grana metallizzata per vernice carrozzeria (roughnessMap) */
function getPaintFlakeMap(): THREE.CanvasTexture {
  return getCachedTexture(
    'paint_flake',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#5a5a5a';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 6500; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const v = 65 + Math.floor(Math.random() * 60);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
      // Sottili linee di giunzione pannelli
      ctx.strokeStyle = '#999999';
      ctx.lineWidth = 2;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    },
    { srgb: false, repeatX: 2, repeatY: 2 }
  );
}

/** Battistrada pneumatico (colore + bump) */
function getTireTreadMap(isBump = false): THREE.CanvasTexture {
  return getCachedTexture(
    isBump ? 'tire_tread_bump' : 'tire_tread_color',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = isBump ? '#404040' : '#1c1d20';
      ctx.fillRect(0, 0, w, h);

      // Scanalature longitudinali
      ctx.fillStyle = isBump ? '#101010' : '#101113';
      for (const gx of [w * 0.25, w * 0.5, w * 0.75]) {
        ctx.fillRect(gx - 5, 0, 10, h);
      }

      // Tasselli a spina di pesce
      ctx.strokeStyle = isBump ? '#d0d0d0' : '#2a2c30';
      ctx.lineWidth = 8;
      for (let y = -32; y < h + 32; y += 28) {
        ctx.beginPath();
        ctx.moveTo(8, y);
        ctx.lineTo(w * 0.45, y + 16);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(w - 8, y);
        ctx.lineTo(w * 0.55, y + 16);
        ctx.stroke();
      }
    },
    { srgb: !isBump, repeatX: 1, repeatY: 4 }
  );
}

/** Cerchione in lega a 5 razze */
function getRimMap(): THREE.CanvasTexture {
  return getCachedTexture('alloy_rim', 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    // Fondo scuro (interno freno)
    ctx.fillStyle = '#181a1e';
    ctx.fillRect(0, 0, w, h);

    // Disco freno metallico sullo sfondo
    const brakeGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, w * 0.42);
    brakeGrad.addColorStop(0, '#3a3e45');
    brakeGrad.addColorStop(0.7, '#5c616a');
    brakeGrad.addColorStop(1, '#26292e');
    ctx.fillStyle = brakeGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.42, 0, Math.PI * 2);
    ctx.fill();

    // 5 razze metalliche
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 5; i++) {
      ctx.rotate((Math.PI * 2) / 5);
      const spokeGrad = ctx.createLinearGradient(-16, 0, 16, 0);
      spokeGrad.addColorStop(0, '#9ea4ad');
      spokeGrad.addColorStop(0.5, '#eef2f6');
      spokeGrad.addColorStop(1, '#858b94');
      ctx.fillStyle = spokeGrad;
      ctx.beginPath();
      ctx.moveTo(-14, 18);
      ctx.lineTo(-9, w * 0.44);
      ctx.lineTo(9, w * 0.44);
      ctx.lineTo(14, 18);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Bordo esterno del cerchione
    ctx.strokeStyle = '#dfe4ea';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.45, 0, Math.PI * 2);
    ctx.stroke();

    // Mozzo centrale + bulloni
    ctx.fillStyle = '#cfd5dc';
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#25282e';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.fillStyle = '#40454e';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/** Fibra di carbonio intrecciata (per sports / trim) */
function getCarbonFiberMap(): THREE.CanvasTexture {
  return getCachedTexture(
    'carbon_fiber',
    64,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#15161a';
      ctx.fillRect(0, 0, w, h);
      const cell = 8;
      for (let y = 0; y < h; y += cell) {
        for (let x = 0; x < w; x += cell) {
          const even = ((x / cell) + (y / cell)) % 2 === 0;
          const grad = ctx.createLinearGradient(x, y, x + cell, y + cell);
          if (even) {
            grad.addColorStop(0, '#2c2f36');
            grad.addColorStop(1, '#141619');
          } else {
            grad.addColorStop(0, '#191b1f');
            grad.addColorStop(1, '#32363e');
          }
          ctx.fillStyle = grad;
          ctx.fillRect(x, y, cell - 1, cell - 1);
        }
      }
    },
    { repeatX: 6, repeatY: 6 }
  );
}

/** Vetro cabina con riflesso diagonale e sfumatura */
function getGlassMap(baseHex: string, pillars = 0): THREE.CanvasTexture {
  return getCachedTexture(`glass_${baseHex}_${pillars}`, 512, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0e151d');
    grad.addColorStop(0.45, baseHex);
    grad.addColorStop(1, '#121922');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Riflessi diagonali morbidi
    ctx.fillStyle = 'rgba(220, 240, 255, 0.14)';
    ctx.beginPath();
    ctx.moveTo(w * 0.12, 0);
    ctx.lineTo(w * 0.28, 0);
    ctx.lineTo(w * 0.1, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(220, 240, 255, 0.08)';
    ctx.beginPath();
    ctx.moveTo(w * 0.55, 0);
    ctx.lineTo(w * 0.65, 0);
    ctx.lineTo(w * 0.48, h);
    ctx.lineTo(w * 0.38, h);
    ctx.closePath();
    ctx.fill();

    // Guarnizione superiore e inferiore
    ctx.fillStyle = '#0c0e11';
    ctx.fillRect(0, 0, w, 12);
    ctx.fillRect(0, h - 12, w, 12);

    // Montanti verticali (es. finestrini bus/van)
    if (pillars > 0) {
      const step = w / pillars;
      ctx.fillStyle = '#14171c';
      for (let i = 1; i < pillars; i++) {
        ctx.fillRect(i * step - 8, 0, 16, h);
      }
    }
  });
}

/** Lente rigata per fari anteriori, fanali posteriori e lampeggianti */
function getLightLensMap(kind: 'head' | 'tail' | 'red' | 'blue' | 'amber'): THREE.CanvasTexture {
  return getCachedTexture(`light_lens_${kind}`, 256, 128, (ctx, w, h) => {
    const colors: Record<typeof kind, [string, string]> = {
      head: ['#fffbe6', '#ffd98a'],
      tail: ['#ff4d4d', '#b80000'],
      red: ['#ff5a4f', '#c71208'],
      blue: ['#5ca2ff', '#134eb8'],
      amber: ['#ffe169', '#e87a00'],
    };
    const [c1, c2] = colors[kind];

    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.55);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Griglia ottica Fresnel / LED
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < h; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Cornice scura del faro
    ctx.strokeStyle = '#1b1d22';
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, w, h);
  });
}

/** Scacchiera classica per le strisce laterali del Taxi */
function getTaxiCheckerMap(): THREE.CanvasTexture {
  return getCachedTexture(
    'taxi_checker',
    256,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#f6c945';
      ctx.fillRect(0, 0, w, h);
      const sq = 32;
      ctx.fillStyle = '#18181c';
      for (let y = 0; y < h; y += sq) {
        for (let x = 0; x < w; x += sq) {
          if (((x / sq) + (y / sq)) % 2 === 0) {
            ctx.fillRect(x, y, sq, sq);
          }
        }
      }
    },
    { repeatX: 5, repeatY: 1 }
  );
}

/** Insegna luminosa TAXI sul tetto */
function getTaxiSignMap(): THREE.CanvasTexture {
  return getCachedTexture('taxi_sign', 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1b1b1e';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#141417';
    ctx.font = 'bold 68px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TAXI', w / 2, h / 2 + 4);
  });
}

/** Striscia laterale POLICE */
function getPoliceStripeMap(): THREE.CanvasTexture {
  return getCachedTexture('police_stripe', 512, 64, (ctx, w, h) => {
    ctx.fillStyle = '#1d56b8';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f4f7fb';
    ctx.fillRect(0, 0, w, 8);
    ctx.fillRect(0, h - 8, w, 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POLICE', w / 2, h / 2 + 2);
  });
}

/** Striscia laterale Arma dei Carabinieri (rosso cremisi + bianco su blu notte) */
function getCarabinieriStripeMap(): THREE.CanvasTexture {
  return getCachedTexture('carabinieri_stripe', 512, 64, (ctx, w, h) => {
    ctx.fillStyle = '#0b182e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d41b2c';
    ctx.fillRect(0, 8, w, h - 16);
    ctx.fillStyle = '#f7f9fc';
    ctx.fillRect(0, 4, w, 4);
    ctx.fillRect(0, h - 8, w, 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 31px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CARABINIERI · 112', w / 2, h / 2 + 1);
  });
}

/** Fiancata APS Vigili del Fuoco 115 (rosso fuoco + banda bianca + serrande) */
function getFireTruckSideMap(): THREE.CanvasTexture {
  return getCachedTexture('firetruck_side_livery', 512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#cc1b1e';
    ctx.fillRect(0, 0, w, h);

    // Banda riflettente bianca centrale
    ctx.fillStyle = '#f4f6f8';
    ctx.fillRect(0, 26, w, 40);

    // Scritta Vigili del Fuoco 115
    ctx.fillStyle = '#b91216';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VIGILI DEL FUOCO · 115', w / 2, 47);

    // Tre vani serranda metallica in alluminio zigrinato
    const bays = [
      { x: 24, w: 142 },
      { x: 184, w: 144 },
      { x: 346, w: 142 },
    ];
    for (const bay of bays) {
      ctx.fillStyle = '#b9c0c8';
      ctx.fillRect(bay.x, 82, bay.w, 152);
      ctx.strokeStyle = '#4c535c';
      ctx.lineWidth = 4;
      ctx.strokeRect(bay.x, 82, bay.w, 152);
      for (let y = 92; y < 228; y += 12) {
        ctx.fillStyle = 'rgba(30,36,44,0.22)';
        ctx.fillRect(bay.x + 4, y, bay.w - 8, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(bay.x + 4, y + 3, bay.w - 8, 2);
      }
      // Maniglia chiusura serranda
      ctx.fillStyle = '#252a30';
      ctx.fillRect(bay.x + bay.w * 0.34, 212, bay.w * 0.32, 8);
    }
  });
}

/** Fiancata compattatore raccolta rifiuti Catania Ambiente */
function getGarbageSideMap(): THREE.CanvasTexture {
  return getCachedTexture('garbage_side_livery', 512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2d7d4b';
    ctx.fillRect(0, 0, w, h);

    // Costole di rinforzo del cassone compattatore
    for (let x = 28; x < w; x += 68) {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, 0, 8, h);
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(x + 8, 0, 4, h);
    }

    // Banda inferiore bianca + linea gialla riflettente
    ctx.fillStyle = '#edf1f3';
    ctx.fillRect(0, h - 78, w, 50);
    ctx.fillStyle = '#f2b824';
    ctx.fillRect(0, h - 24, w, 14);

    // Scritta municipale raccolta rifiuti
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CATANIA AMBIENTE', w / 2, h * 0.34);

    ctx.fillStyle = '#1d5a34';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('RACCOLTA RIFIUTI · SERVIZIO NOTTURNO', w / 2, h - 52);
  });
}

/** Pannello posteriore a strisce diagonali giallo/nero per compattatore rifiuti */
function getGarbageRearHazardMap(): THREE.CanvasTexture {
  return getCachedTexture('garbage_rear_hazard', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#245e3a';
    ctx.fillRect(0, 0, w, h);

    // Zona inferiore ad alta visibilità giallo/nero
    ctx.save();
    ctx.beginPath();
    ctx.rect(12, h - 92, w - 24, 76);
    ctx.clip();
    ctx.fillStyle = '#f5c224';
    ctx.fillRect(12, h - 92, w - 24, 76);
    ctx.fillStyle = '#191b1f';
    for (let x = -80; x < w + 80; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, h - 92);
      ctx.lineTo(x + 17, h - 92);
      ctx.lineTo(x - 12, h - 16);
      ctx.lineTo(x - 29, h - 16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = '#18201b';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, h - 92, w - 24, 76);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ATTENZIONE', w / 2, 62);
    ctx.fillStyle = '#f5c224';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('SOSTE FREQUENTI', w / 2, 100);
  });
}

/** Pelle/tessuto traforato per sella moto (bumpMap) */
function getLeatherBumpMap(): THREE.CanvasTexture {
  return getCachedTexture(
    'leather_bump',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#4a4a4a';
      for (let y = 4; y < h; y += 8) {
        for (let x = 4; x < w; x += 8) {
          ctx.beginPath();
          ctx.arc(x, y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    { srgb: false, repeatX: 3, repeatY: 3 }
  );
}

/** Pannelli metallici scanalati per furgone (bumpMap) */
function getRibbedPanelBumpMap(): THREE.CanvasTexture {
  return getCachedTexture(
    'van_ribbed_bump',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let y = 16; y < h; y += 28) {
        ctx.fillStyle = '#b5b5b5';
        ctx.fillRect(0, y, w, 6);
        ctx.fillStyle = '#484848';
        ctx.fillRect(0, y + 6, w, 4);
      }
    },
    { srgb: false, repeatX: 1, repeatY: 1 }
  );
}

/** Porta autobus con vetri e guarnizione centrale */
function getBusDoorMap(): THREE.CanvasTexture {
  return getCachedTexture('bus_door', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#eceff2';
    ctx.fillRect(0, 0, w, h);

    // Finestrini delle due ante
    ctx.fillStyle = '#1e2c38';
    ctx.fillRect(20, 22, 92, 125);
    ctx.fillRect(144, 22, 92, 125);

    // Riflesso sui vetri
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(26, 28, 22, 113);
    ctx.fillRect(150, 28, 22, 113);

    // Guarnizione centrale e bordo
    ctx.fillStyle = '#1c1f24';
    ctx.fillRect(w / 2 - 5, 0, 10, h);
    ctx.strokeStyle = '#252930';
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, w, h);
  });
}

/** Display LED frontale autobus catanese */
function getBusDestMap(): THREE.CanvasTexture {
  return getCachedTexture('bus_dest_amts', 256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#0e1116';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#2a303a';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#ffaa28';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AMTS 421 STESICORO', w / 2, h / 2 + 1);
  });
}

/** Fiancata camion merci catanese */
function getTruckCargoMap(): THREE.CanvasTexture {
  return getCachedTexture('truck_cargo_livery', 512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e7e4da';
    ctx.fillRect(0, 0, w, h);

    // Scanalature verticali pannello furgonato
    for (let x = 0; x < w; x += 24) {
      ctx.fillStyle = 'rgba(0,0,0,0.055)';
      ctx.fillRect(x, 0, 4, h);
    }

    // Banda inferiore blu mediterraneo + striscia rossa/gialla
    ctx.fillStyle = '#1f4e82';
    ctx.fillRect(0, h - 62, w, 46);
    ctx.fillStyle = '#d98c2b';
    ctx.fillRect(0, h - 72, w, 10);

    // Scritta logistica siciliana
    ctx.fillStyle = '#1b3f6b';
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TRASPORTI ETNA', w / 2, h * 0.42);
    ctx.fillStyle = '#b84227';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('CATANIA · PORTO & MERCI', w / 2, h * 0.62);
  });
}

/** Bande riflettenti posteriori camion */
function getTruckRearChevronMap(): THREE.CanvasTexture {
  return getCachedTexture('truck_rear_chevron', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#dcd9cf';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b9bcc2';
    ctx.fillRect(w / 2 - 4, 10, 8, h - 70);
    ctx.strokeStyle = '#70747d';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 70);

    // Strisce giallo/rosso alta visibilità in basso
    for (let x = -32; x < w + 32; x += 32) {
      ctx.fillStyle = (Math.floor(x / 32) % 2 === 0) ? '#e03528' : '#f4c630';
      ctx.beginPath();
      ctx.moveTo(x, h - 46);
      ctx.lineTo(x + 20, h - 46);
      ctx.lineTo(x + 6, h - 6);
      ctx.lineTo(x - 14, h - 6);
      ctx.closePath();
      ctx.fill();
    }
  });
}

/** Quadro strumenti sportivo dual-dial retroilluminato (senza lancette statiche dipinte!) */
function getDashGaugeMap(): THREE.CanvasTexture {
  return getCachedTexture('cockpit_gauges_v2', 512, 160, (ctx, w, h) => {
    // Deep matte carbon-slate cluster backing
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#090d14');
    bg.addColorStop(1, '#111722');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle sport grid hairline
    ctx.strokeStyle = 'rgba(90, 150, 210, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    const cy = h * 0.52;
    const r = 60;
    const startA = Math.PI * 0.78;
    const sweepA = Math.PI * 1.44;

    const drawDial = (
      cx: number,
      title: string,
      labels: string[],
      accent: string,
      redStartFrac: number,
    ) => {
      // Metallic outer bezel
      const bez = ctx.createRadialGradient(cx, cy, r - 6, cx, cy, r + 6);
      bez.addColorStop(0, '#10151f');
      bez.addColorStop(0.65, '#3b4658');
      bez.addColorStop(1, '#161c26');
      ctx.fillStyle = bez;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
      ctx.fill();

      // Inner dark face
      ctx.fillStyle = '#070a10';
      ctx.beginPath();
      ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
      ctx.fill();

      // Illuminated arc track
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 10, startA, startA + sweepA);
      ctx.stroke();

      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 10, startA, startA + sweepA * redStartFrac);
      ctx.stroke();

      if (redStartFrac < 1) {
        ctx.strokeStyle = '#ff3838';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 10, startA + sweepA * redStartFrac, startA + sweepA);
        ctx.stroke();
      }

      // Crisp ticks + numerals
      const majorCount = labels.length - 1;
      const totalTicks = majorCount * 2;
      for (let i = 0; i <= totalTicks; i++) {
        const frac = i / totalTicks;
        const a = startA + frac * sweepA;
        const isMajor = i % 2 === 0;
        const isRed = frac >= redStartFrac;
        ctx.strokeStyle = isRed ? '#ff4d4d' : isMajor ? '#eef6ff' : 'rgba(200,220,240,0.45)';
        ctx.lineWidth = isMajor ? 2.5 : 1.4;
        const r0 = r - (isMajor ? 18 : 14);
        const r1 = r - 6;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();

        if (isMajor) {
          const lbl = labels[i / 2];
          ctx.fillStyle = isRed ? '#ff7066' : '#dce8f8';
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(lbl, cx + Math.cos(a) * (r - 29), cy + Math.sin(a) * (r - 29));
        }
      }

      // Center cap & unit label
      ctx.fillStyle = '#1b2230';
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, cx, cy + 30);
    };

    // Left dial: KM/H speedometer (maps to driver's left on rotation.y = PI plane)
    drawDial(118, 'KM/H', ['0', '40', '80', '120', '160', '200', '240'], '#3ad6ff', 0.86);
    // Right dial: RPM x1000 tachometer
    drawDial(394, 'RPM x1000', ['0', '1', '2', '3', '4', '5', '6', '7', '8'], '#ffaa38', 0.78);

    // Center telemetry recess frame (live LCD mesh overlays this cleanly)
    ctx.fillStyle = '#06090f';
    ctx.fillRect(198, 22, 116, 116);
    ctx.strokeStyle = '#2d3b50';
    ctx.lineWidth = 2;
    ctx.strokeRect(198, 22, 116, 116);
  });
}

/** Shared live digital cockpit LCD canvas (updated ONLY by the player's active cockpit car, ~0 cost on AI cars) */
let _liveCockpitLcd: {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  mat: THREE.MeshStandardMaterial;
  lastKey: string;
} | null = null;

function getLiveCockpitLcdMat(): THREE.MeshStandardMaterial {
  if (_liveCockpitLcd) return _liveCockpitLcd.mat;
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 1.05,
    roughness: 0.2,
    metalness: 0.1,
  });
  _liveCockpitLcd = { canvas, ctx, tex, mat, lastKey: '' };
  updateLiveCockpitDisplay(0, 0, 75, false, false);
  return mat;
}

/** Draw live Gear, KM/H, NOS bar, and DRIFT status onto the active first-person dashboard LCD */
export function updateLiveCockpitDisplay(
  kmh: number,
  gear: number,
  nos: number,
  nosActive: boolean,
  drifting: boolean,
): void {
  if (!_liveCockpitLcd) return;
  const kInt = Math.max(0, Math.round(kmh));
  const nosBucket = Math.round(nos / 3);
  const key = `${kInt}|${gear}|${nosBucket}|${nosActive ? 1 : 0}|${drifting ? 1 : 0}`;
  if (key === _liveCockpitLcd.lastKey) return;
  _liveCockpitLcd.lastKey = key;

  const { ctx, canvas, tex } = _liveCockpitLcd;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = nosActive ? '#06182c' : drifting ? '#221208' : '#070d16';
  ctx.fillRect(0, 0, w, h);

  // Subtle top accent bar
  ctx.fillStyle = nosActive ? '#22d3ee' : drifting ? '#ff7b29' : '#38bdf8';
  ctx.fillRect(0, 0, w, 5);

  // Gear badge
  const gearStr = gear < 0 ? 'R' : gear === 0 ? 'N' : String(gear);
  ctx.fillStyle = gear < 0 ? '#ff5c5c' : nosActive ? '#5ef2ff' : '#ffd166';
  ctx.font = 'bold 54px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(gearStr, w * 0.5, 44);

  // Digital KM/H readout
  ctx.fillStyle = '#f4f8ff';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(String(kInt).padStart(3, '0'), w * 0.5, 92);

  ctx.fillStyle = 'rgba(180, 210, 240, 0.72)';
  ctx.font = 'bold 11px monospace';
  ctx.fillText(drifting ? 'DRIFT ACTIVE' : nosActive ? 'NITRO BOOST' : 'KM/H', w * 0.5, 114);

  // NOS bar along bottom
  const bx = 14, by = 130, bw = w - 28, bh = 16;
  ctx.fillStyle = '#132033';
  ctx.fillRect(bx, by, bw, bh);
  const fillW = Math.max(0, Math.min(1, nos / 100)) * bw;
  ctx.fillStyle = nosActive ? '#38f8ff' : nos >= 14 ? '#00c2ff' : '#4a5d75';
  ctx.fillRect(bx, by, fillW, bh);
  ctx.strokeStyle = 'rgba(130, 205, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bx, by, bw, bh);

  tex.needsUpdate = true;
}

// ============================================================================
// MATERIAL & GEOMETRY HELPERS (CACHED)
// ============================================================================

const geoCache = new Map<string, THREE.BufferGeometry>();
function cachedGeo<T extends THREE.BufferGeometry>(key: string, create: () => T): T {
  let g = geoCache.get(key) as T | undefined;
  if (!g) {
    g = create();
    geoCache.set(key, g);
  }
  return g;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function cachedMat(key: string, create: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = matCache.get(key);
  if (!m) {
    m = create();
    matCache.set(key, m);
  }
  return m;
}

function roundedBox(w: number, h: number, d: number, segs: number, radius: number): RoundedBoxGeometry {
  return cachedGeo(`rbox|${w}|${h}|${d}|${segs}|${radius}`, () => new RoundedBoxGeometry(w, h, d, segs, radius));
}

function makeCarPaintMat(
  color: number,
  opts?: { roughness?: number; metalness?: number; clearcoat?: number; bumpMap?: THREE.Texture; bumpScale?: number }
): THREE.MeshStandardMaterial {
  const r = opts?.roughness ?? 0.24;
  const m = opts?.metalness ?? 0.38;
  const bs = opts?.bumpScale ?? 0.008;
  const bumpId = opts?.bumpMap ? opts.bumpMap.uuid : 'flake';
  return cachedMat(`car_paint|${color}|${r}|${m}|${bs}|${bumpId}`, () => {
    const flake = getPaintFlakeMap();
    return new THREE.MeshStandardMaterial({
      color,
      roughness: r,
      metalness: m,
      envMapIntensity: 1.25,
      roughnessMap: flake,
      bumpMap: opts?.bumpMap ?? flake,
      bumpScale: bs,
    });
  });
}

function makeGlassMat(hex: string, pillars = 0): THREE.MeshStandardMaterial {
  return cachedMat(`car_glass|${hex}|${pillars}`, () => new THREE.MeshStandardMaterial({
    map: getGlassMap(hex, pillars),
    roughness: 0.08,
    metalness: 0.24,
    envMapIntensity: 1.45,
  }));
}

function headlightMat(): THREE.MeshStandardMaterial {
  return cachedMat('car_headlight_mat', () => {
    const lens = getLightLensMap('head');
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: lens,
      emissive: 0xffedb8,
      emissiveMap: lens,
      emissiveIntensity: 2.2,
      roughness: 0.18,
    });
  });
}

export function getTaillightMaterial(state: 'normal' | 'brake' | 'off'): THREE.MeshStandardMaterial {
  if (state === 'brake') {
    return cachedMat('car_taillight_brake', () => {
      const lens = getLightLensMap('tail');
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: lens,
        emissive: 0xff2820,
        emissiveMap: lens,
        emissiveIntensity: 2.6,
        roughness: 0.22,
      });
    });
  }
  if (state === 'off') {
    return cachedMat('car_taillight_off', () => {
      const lens = getLightLensMap('tail');
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: lens,
        emissive: 0xff2820,
        emissiveMap: lens,
        emissiveIntensity: 0.08,
        roughness: 0.22,
      });
    });
  }
  return cachedMat('car_taillight_normal', () => {
    const lens = getLightLensMap('tail');
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: lens,
      emissive: 0xff2820,
      emissiveMap: lens,
      emissiveIntensity: 1.3,
      roughness: 0.22,
    });
  });
}

function taillightMat(): THREE.MeshStandardMaterial {
  return getTaillightMaterial('normal');
}

export function getSharedRiderMaterials(isPlayer: boolean): {
  jacketMat: THREE.MeshStandardMaterial;
  helmetMat: THREE.MeshStandardMaterial;
} {
  if (isPlayer) {
    return {
      jacketMat: cachedMat('rider_jacket_player', () => new THREE.MeshStandardMaterial({ color: 0x2b5fb8, roughness: 0.70, metalness: 0.05 })),
      helmetMat: cachedMat('rider_helmet_player', () => new THREE.MeshStandardMaterial({ color: 0xcf3e3e, roughness: 0.20, metalness: 0.35 })),
    };
  }
  return {
    jacketMat: cachedMat('rider_jacket_ai', () => new THREE.MeshStandardMaterial({ color: 0x2e3540, roughness: 0.72, metalness: 0.05 })),
    helmetMat: cachedMat('rider_helmet_ai', () => new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.22, metalness: 0.28 })),
  };
}

/** Soft radial ground contact shadow texture (lazily created & cached) */
function getBlobShadowMap(): THREE.CanvasTexture {
  const tex = getCachedTexture(
    'car_blob_shadow',
    128,
    128,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w * 0.5;
      const cy = h * 0.5;
      const r = w * 0.48;
      const grad = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0.94)');
      grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.66)');
      grad.addColorStop(0.76, 'rgba(0, 0, 0, 0.20)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    },
    { srgb: true, anisotropy: 1 }
  );
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

let cachedBlobShadowMat: THREE.MeshBasicMaterial | null = null;
function getBlobShadowMat(): THREE.MeshBasicMaterial {
  if (!cachedBlobShadowMat) {
    cachedBlobShadowMat = new THREE.MeshBasicMaterial({
      map: getBlobShadowMap(),
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
  }
  return cachedBlobShadowMat;
}

function makeBlobShadow(width: number, length: number): THREE.Mesh {
  const geo = cachedGeo('car_blob_shadow_plane', () => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  });
  const shadow = new THREE.Mesh(geo, getBlobShadowMat());
  shadow.name = 'blobShadow';
  shadow.position.set(0, 0.035, 0);
  shadow.scale.set(width * 1.16, 1, length * 1.08);
  shadow.renderOrder = 1;
  shadow.castShadow = false;
  shadow.receiveShadow = false;
  return shadow;
}

// ============================================================================
// SHARED GEOMETRY HELPERS
// ============================================================================

function makeWheel(x: number, z: number, radius = 0.42, width = 0.34) {
  const group = new THREE.Group();
  group.position.set(x, radius, z);
  const spinner = new THREE.Group();

  const treadMat = cachedMat('wheel_tread', () => new THREE.MeshStandardMaterial({
    map: getTireTreadMap(false),
    bumpMap: getTireTreadMap(true),
    bumpScale: 0.04,
    roughness: 0.9,
  }));

  // Single material per mesh (1 draw call instead of 3 CylinderGeometry material groups)
  const tireGeo = cachedGeo(`tire_cyl|${radius}|${width}`, () => new THREE.CylinderGeometry(radius, radius, width, 14));
  const tire = new THREE.Mesh(tireGeo, treadMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = false;

  const rimFaceMat = cachedMat('wheel_rim_face', () => new THREE.MeshStandardMaterial({
    map: getRimMap(),
    roughness: 0.26,
    metalness: 0.72,
  }));

  const hubGeo = cachedGeo(`hub_cyl|${radius}|${width}`, () => new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.03, 12));
  const hub = new THREE.Mesh(hubGeo, rimFaceMat);
  hub.rotation.z = Math.PI / 2;

  spinner.add(tire);
  spinner.add(hub);
  group.add(spinner);
  return { group, spinner };
}

function addRectLight(
  group: THREE.Group,
  mat: THREE.MeshStandardMaterial,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number
) {
  const m = new THREE.Mesh(roundedBox(w, h, d, 1, 0.05), mat);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

/** Shared materials for first-person driver arms & motorcycle rider (matching protagonist outfit) */
function getDriverMaterials() {
  const jacketMat = cachedMat('driver_jacket_blue', () => new THREE.MeshStandardMaterial({
    color: 0x2b5fb8,
    roughness: 0.72,
    metalness: 0.04,
  }));
  const cuffMat = cachedMat('driver_cuff_blue', () => new THREE.MeshStandardMaterial({
    color: 0x1e478c,
    roughness: 0.76,
  }));
  const skinMat = cachedMat('driver_skin', () => new THREE.MeshStandardMaterial({
    color: 0xe6b186,
    roughness: 0.56,
  }));
  const leatherMat = cachedMat('driver_leather', () => new THREE.MeshStandardMaterial({
    color: 0x231d1a,
    roughness: 0.48,
    metalness: 0.12,
  }));
  const metalMat = cachedMat('driver_metal', () => new THREE.MeshStandardMaterial({
    color: 0xd0d6de,
    roughness: 0.24,
    metalness: 0.85,
  }));
  return { jacketMat, cuffMat, skinMat, leatherMat, metalMat };
}

/**
 * Builds a unit-length (+Z from 0 to 1) articulated driver arm (sleeve + rolled cuff + forearm + optional watch)
 * that scales along Z cleanly from shoulder anchor to the moving grip target on the steering wheel / handlebars.
 */
function makeDynamicDriverArm(isLeft: boolean, jacketMatOverride?: THREE.MeshStandardMaterial): THREE.Group {
  const { jacketMat, cuffMat, skinMat, leatherMat, metalMat } = getDriverMaterials();
  const sleeveMat = jacketMatOverride ?? jacketMat;
  const arm = new THREE.Group();

  // Blue jacket sleeve (0 -> 0.56)
  const sleeve = new THREE.Mesh(
    cachedGeo('drv_arm_sleeve', () => {
      const g = new THREE.CylinderGeometry(0.052, 0.068, 0.56, 10);
      g.rotateX(Math.PI / 2);
      g.translate(0, 0, 0.28);
      return g;
    }),
    sleeveMat,
  );
  arm.add(sleeve);

  // Rolled cuff ring (0.54 -> 0.62)
  const cuff = new THREE.Mesh(
    cachedGeo('drv_arm_cuff', () => {
      const g = new THREE.CylinderGeometry(0.056, 0.058, 0.08, 10);
      g.rotateX(Math.PI / 2);
      g.translate(0, 0, 0.58);
      return g;
    }),
    jacketMatOverride ? sleeveMat : cuffMat,
  );
  arm.add(cuff);

  // Tanned forearm (0.60 -> 0.98)
  const forearm = new THREE.Mesh(
    cachedGeo('drv_arm_forearm', () => {
      const g = new THREE.CylinderGeometry(0.036, 0.048, 0.40, 10);
      g.rotateX(Math.PI / 2);
      g.translate(0, 0, 0.79);
      return g;
    }),
    skinMat,
  );
  arm.add(forearm);

  // Wristwatch on protagonist's left wrist
  if (isLeft && !jacketMatOverride) {
    const band = new THREE.Mesh(
      cachedGeo('drv_watch_band', () => {
        const g = new THREE.CylinderGeometry(0.041, 0.041, 0.028, 10);
        g.rotateX(Math.PI / 2);
        g.translate(0, 0, 0.90);
        return g;
      }),
      leatherMat,
    );
    arm.add(band);
    const dial = new THREE.Mesh(
      cachedGeo('drv_watch_dial', () => new THREE.CylinderGeometry(0.022, 0.022, 0.012, 10)),
      metalMat,
    );
    dial.position.set(0.01, 0.038, 0.90);
    arm.add(dial);
  }

  return arm;
}

/** Sculpted gripping hand (palm + wrapped fingers + thumb) mounted directly onto a wheel rim or handlebar grip. */
function makeGrippingHand(side: 1 | -1, skinMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const palm = new THREE.Mesh(roundedBox(0.068, 0.086, 0.068, 2, 0.022), skinMat);
  g.add(palm);
  const fingers = new THREE.Mesh(roundedBox(0.056, 0.078, 0.054, 2, 0.018), skinMat);
  fingers.position.set(-side * 0.02, 0, 0.032);
  g.add(fingers);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.036, 4, 6), skinMat);
  thumb.position.set(-side * 0.024, 0.042, 0.008);
  thumb.rotation.z = side * 0.65;
  g.add(thumb);
  return g;
}

/** Shared procedural 1st-person cockpit interior (sculpted sport dashboard, dual live gauges, live digital LCD, shift lights, sport wheel with paddles & hands, slim A-pillars & mirrors) */
function makeCockpitInterior(opts: {
  seatX: number;
  seatY: number;
  seatZ: number;
  dashY: number;
  dashZ: number;
  dashW: number;
  roofY: number;
  roofZ: number;
  pillarTopZ: number;
  pillarBotZ: number;
  wheelR: number;
  wheelTilt: number;
  heavy?: boolean;
  sport?: boolean;
}): {
  interiorGroup: THREE.Group;
  steeringWheel: THREE.Group;
  speedNeedle: THREE.Group;
  rpmNeedle: THREE.Group;
  shiftLights: THREE.Mesh[];
  driverArms: DriverArmsRig;
} {
  const interiorGroup = new THREE.Group();
  interiorGroup.visible = false;

  const { skinMat } = getDriverMaterials();

  const dashMat = cachedMat('cockpit_dash_mat_v2', () => new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    emissive: 0x0d1522,
    emissiveIntensity: 0.45,
    roughness: 0.68,
    metalness: 0.18,
  }));
  const dashTopMat = cachedMat('cockpit_dashtop_mat_v2', () => new THREE.MeshStandardMaterial({
    color: 0x28303e,
    emissive: 0x101826,
    emissiveIntensity: 0.4,
    roughness: 0.80,
    metalness: 0.12,
  }));
  const carbonTrimMat = cachedMat('cockpit_carbon_trim_v2', () => new THREE.MeshStandardMaterial({
    map: getCarbonFiberMap(),
    emissive: 0x101a28,
    emissiveIntensity: 0.35,
    roughness: 0.32,
    metalness: 0.44,
  }));
  const trimMat = cachedMat('cockpit_trim_mat_v2', () => new THREE.MeshStandardMaterial({
    color: 0x181d26,
    emissive: 0x0c1320,
    emissiveIntensity: 0.42,
    roughness: 0.50,
    metalness: 0.32,
  }));
  const chromeTrimMat = cachedMat('cockpit_chrome_trim', () => new THREE.MeshStandardMaterial({
    color: 0xc8d2de,
    emissive: 0x1b2738,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.84,
  }));
  const cabinLedMat = cachedMat('cockpit_ambient_led', () => new THREE.MeshStandardMaterial({
    color: 0x38e8ff,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.55,
    roughness: 0.2,
  }));
  const mirrorGlassMat = cachedMat('cockpit_mirror_glass', () => new THREE.MeshStandardMaterial({
    color: 0xa4c6df,
    roughness: 0.08,
    metalness: 0.88,
  }));
  const screenMat = cachedMat('cockpit_infotainment_mat_v2', () => {
    const tex = getCachedTexture('cockpit_center_screen', 256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#09121d';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#12283d';
      ctx.fillRect(8, 8, w - 16, 22);
      ctx.fillStyle = '#5ee8ff';
      ctx.font = 'bold 13px monospace';
      ctx.fillText('CATANIA GT · TELEMETRY', 16, 23);
      // Stylized mini route line
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(24, 102);
      ctx.bezierCurveTo(75, 92, 95, 48, 152, 56);
      ctx.bezierCurveTo(190, 62, 212, 86, 236, 44);
      ctx.stroke();
      ctx.fillStyle = '#ff6b4a';
      ctx.beginPath();
      ctx.arc(152, 56, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(220,235,250,0.75)';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('BOOST READY · ABS ON', 16, 114);
    });
    return new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0x62b4e8,
      emissiveMap: tex,
      emissiveIntensity: 0.72,
      roughness: 0.2,
    });
  });
  const gaugeMat = cachedMat('cockpit_gauge_mat_v2', () => {
    const tex = getDashGaugeMap();
    return new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xd8eeff,
      emissiveMap: tex,
      emissiveIntensity: 1.05,
      roughness: 0.28,
    });
  });
  const liveLcdMat = getLiveCockpitLcdMat();
  const speedNeedleMat = cachedMat('cockpit_speed_needle_mat', () => new THREE.MeshStandardMaterial({
    color: 0xff3f2e,
    emissive: 0xff3b26,
    emissiveIntensity: 1.75,
    roughness: 0.25,
  }));
  const rpmNeedleMat = cachedMat('cockpit_rpm_needle_mat', () => new THREE.MeshStandardMaterial({
    color: 0xffa629,
    emissive: 0xff8c1a,
    emissiveIntensity: 1.75,
    roughness: 0.25,
  }));
  const sunStripMat = cachedMat('cockpit_sunstrip_mat', () => new THREE.MeshStandardMaterial({
    color: 0x0b1018,
    transparent: true,
    opacity: 0.46,
    roughness: 0.15,
    metalness: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  }));

  const { seatX, seatY, seatZ, dashY, dashZ, dashW, roofY, roofZ, pillarTopZ, pillarBotZ, wheelR, wheelTilt, heavy, sport } = opts;

  // Main dashboard cowl + matte anti-glare upper pad + sport carbon fascia + ambient LED light pipe
  const dashH = heavy ? 0.24 : 0.18;
  const dash = new THREE.Mesh(roundedBox(dashW, dashH, 0.42, 1, 0.045), dashMat);
  dash.position.set(0, dashY, dashZ);
  interiorGroup.add(dash);

  const dashPad = new THREE.Mesh(roundedBox(dashW - 0.04, 0.042, 0.38, 1, 0.020), dashTopMat);
  dashPad.position.set(0, dashY + dashH * 0.5 + 0.008, dashZ + 0.02);
  interiorGroup.add(dashPad);

  const dashAccentStrip = new THREE.Mesh(
    roundedBox(dashW - 0.08, 0.028, 0.026, 1, 0.006),
    sport ? carbonTrimMat : chromeTrimMat,
  );
  dashAccentStrip.position.set(0, dashY + 0.032, dashZ - 0.205);
  interiorGroup.add(dashAccentStrip);

  // Thin glowing NFS ambient light strip running across the dashboard face
  const ambientLedPipe = new THREE.Mesh(new THREE.BoxGeometry(dashW - 0.14, 0.007, 0.012), cabinLedMat);
  ambientLedPipe.position.set(0, dashY + 0.012, dashZ - 0.214);
  interiorGroup.add(ambientLedPipe);

  // Twin side air-vent pods with metallic bezels
  const halfW = dashW * 0.49;
  for (const sx of [-1, 1]) {
    const ventBezel = new THREE.Mesh(roundedBox(0.11, 0.068, 0.038, 1, 0.014), chromeTrimMat);
    ventBezel.position.set(sx * (halfW - 0.11), dashY + 0.02, dashZ - 0.202);
    interiorGroup.add(ventBezel);
    const ventCore = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.046, 0.044), trimMat);
    ventCore.position.set(sx * (halfW - 0.11), dashY + 0.02, dashZ - 0.204);
    interiorGroup.add(ventCore);
  }

  // Center console, telemetry screen & sport gear shifter (to driver's right = -X)
  const consoleX = seatX - (heavy ? 0.46 : 0.35);
  const centerStack = new THREE.Mesh(roundedBox(0.30, 0.18, 0.20, 1, 0.028), sport ? carbonTrimMat : trimMat);
  centerStack.position.set(consoleX, dashY - 0.01, dashZ - 0.13);
  interiorGroup.add(centerStack);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.115), screenMat);
  screen.position.set(consoleX, dashY + 0.012, dashZ - 0.233);
  screen.rotation.y = Math.PI;
  interiorGroup.add(screen);

  const consoleTunnel = new THREE.Mesh(roundedBox(0.26, 0.11, 0.72, 1, 0.03), dashMat);
  consoleTunnel.position.set(consoleX, dashY - 0.105, dashZ - 0.46);
  interiorGroup.add(consoleTunnel);

  const shifterRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.007, 6, 16), chromeTrimMat);
  shifterRing.rotation.x = Math.PI / 2;
  shifterRing.position.set(consoleX, dashY - 0.046, dashZ - 0.34);
  interiorGroup.add(shifterRing);

  const shifterStick = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.014, 0.11, 8), chromeTrimMat);
  shifterStick.position.set(consoleX, dashY + 0.004, dashZ - 0.34);
  shifterStick.rotation.x = -0.15;
  interiorGroup.add(shifterStick);

  const shifterKnob = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), sport ? speedNeedleMat : trimMat);
  shifterKnob.position.set(consoleX, dashY + 0.062, dashZ - 0.352);
  interiorGroup.add(shifterKnob);

  // Interior left & right door panels + armrests
  for (const sx of [-1, 1]) {
    const doorPanel = new THREE.Mesh(roundedBox(0.08, 0.24, 1.12, 1, 0.024), dashMat);
    doorPanel.position.set(sx * (halfW + 0.02), dashY - 0.02, dashZ - 0.54);
    interiorGroup.add(doorPanel);

    const doorSill = new THREE.Mesh(roundedBox(0.105, 0.048, 1.10, 1, 0.018), dashTopMat);
    doorSill.position.set(sx * (halfW + 0.01), dashY + 0.095, dashZ - 0.54);
    interiorGroup.add(doorSill);
  }

  // Sculpted hooded instrument binnacle raised cleanly above steering hub so ALL gauges + live LCD are 100% readable!
  const binnacleY = dashY + 0.168;
  const binnacleZ = dashZ - 0.04;
  const binnacle = new THREE.Mesh(roundedBox(0.49, 0.168, 0.15, 1, 0.034), dashMat);
  binnacle.position.set(seatX, binnacleY, binnacleZ);
  interiorGroup.add(binnacle);

  // Anti-glare upper binnacle hood visor
  const binnacleVisor = new THREE.Mesh(roundedBox(0.50, 0.022, 0.125, 1, 0.010), dashTopMat);
  binnacleVisor.position.set(seatX, binnacleY + 0.086, binnacleZ - 0.042);
  interiorGroup.add(binnacleVisor);

  // High-res dual-dial gauge backing (KM/H on left +X, RPM on right -X)
  const gaugeW = 0.44;
  const gaugeH = 0.136;
  const gauges = new THREE.Mesh(new THREE.PlaneGeometry(gaugeW, gaugeH), gaugeMat);
  gauges.position.set(seatX, binnacleY, binnacleZ - 0.079);
  gauges.rotation.y = Math.PI; // facing driver (-Z)
  interiorGroup.add(gauges);

  // Live digital center LCD (Gear / KM/H / NOS / DRIFT) sitting inside the center bay
  const liveLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.096, 0.095), liveLcdMat);
  liveLcd.position.set(seatX, binnacleY, binnacleZ - 0.0815);
  liveLcd.rotation.y = Math.PI;
  interiorGroup.add(liveLcd);

  // Live red speedometer needle pivoted over the left KM/H dial (cx = 118/512 -> +0.118)
  const speedNeedle = new THREE.Group();
  speedNeedle.position.set(seatX + 0.118, binnacleY - 0.002, binnacleZ - 0.084);
  const speedBlade = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.047, 0.004), speedNeedleMat);
  speedBlade.position.y = 0.019;
  const speedCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 10), chromeTrimMat);
  speedCap.rotation.x = Math.PI / 2;
  speedNeedle.add(speedBlade, speedCap);
  interiorGroup.add(speedNeedle);

  // Live amber tachometer needle pivoted over the right RPM dial (cx = 394/512 -> -0.118)
  const rpmNeedle = new THREE.Group();
  rpmNeedle.position.set(seatX - 0.118, binnacleY - 0.002, binnacleZ - 0.084);
  const rpmBlade = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.047, 0.004), rpmNeedleMat);
  rpmBlade.position.y = 0.019;
  const rpmCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 10), chromeTrimMat);
  rpmCap.rotation.x = Math.PI / 2;
  rpmNeedle.add(rpmBlade, rpmCap);
  interiorGroup.add(rpmNeedle);

  // 5 LED Shift-Light indicators mounted on the top brow of the binnacle (green -> amber -> red)
  const shiftLights: THREE.Mesh[] = [];
  const ledColors = [0x22e584, 0x22e584, 0xffbe2e, 0xff8a1e, 0xff2e3b];
  const ledGeo = cachedGeo('cockpit_shift_led', () => new THREE.BoxGeometry(0.024, 0.010, 0.008));
  for (let i = 0; i < 5; i++) {
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x1a1f28,
      emissive: ledColors[i],
      emissiveIntensity: 0.12,
      roughness: 0.25,
    });
    const led = new THREE.Mesh(ledGeo, ledMat);
    // Ordered left (+X) to right (-X) from driver's perspective
    led.position.set(seatX + (2 - i) * 0.034, binnacleY + 0.070, binnacleZ - 0.083);
    interiorGroup.add(led);
    shiftLights.push(led);
  }

  // Steering column & animated sport steering wheel (framed cleanly below gauges with zero clipping!)
  const colMount = new THREE.Group();
  colMount.position.set(seatX, dashY + 0.032, dashZ - 0.185);
  colMount.rotation.x = wheelTilt;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.044, 0.24, 8), trimMat);
  col.rotation.x = Math.PI / 2;
  col.position.z = 0.10;
  colMount.add(col);

  // Metallic paddle shifters mounted just behind the wheel
  const paddleGeo = cachedGeo('cockpit_paddle', () => new THREE.BoxGeometry(0.032, 0.072, 0.007));
  for (const sx of [-1, 1]) {
    const paddle = new THREE.Mesh(paddleGeo, chromeTrimMat);
    paddle.position.set(sx * (wheelR * 0.62), 0.015, 0.032);
    colMount.add(paddle);
  }

  const steeringWheel = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelR, 0.021, 10, 28), trimMat);
  steeringWheel.add(rim);
  const spokeMat = cachedMat('cockpit_spoke_mat', () => new THREE.MeshStandardMaterial({
    color: 0x7b8594,
    roughness: 0.34,
    metalness: 0.68,
  }));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.27, wheelR * 0.27, 0.042, 14), dashMat);
  hub.rotation.x = Math.PI / 2;
  steeringWheel.add(hub);
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.11, wheelR * 0.11, 0.046, 12), chromeTrimMat);
  emblem.rotation.x = Math.PI / 2;
  steeringWheel.add(emblem);
  for (const ang of [0, Math.PI, -Math.PI / 2]) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(wheelR * 0.86, 0.025, 0.020), spokeMat);
    spoke.position.set(Math.cos(ang) * wheelR * 0.43, Math.sin(ang) * wheelR * 0.43, 0);
    spoke.rotation.z = ang;
    steeringWheel.add(spoke);
  }
  // Motorsport red 12-o'clock center stripe
  const topMarker = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.032, 0.048),
    cachedMat('cockpit_wheel_mark', () => new THREE.MeshStandardMaterial({
      color: 0xff3b2f,
      emissive: 0x66120c,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    })),
  );
  topMarker.position.set(0, wheelR, 0);
  steeringWheel.add(topMarker);

  // Left (9 o'clock = +X) and Right (3 o'clock = -X) driver hands gripping the steering wheel rim!
  const leftHand = makeGrippingHand(1, skinMat);
  leftHand.position.set(wheelR * 0.98, 0.012, -0.012);
  steeringWheel.add(leftHand);
  const leftGripTarget = new THREE.Object3D();
  leftGripTarget.position.set(wheelR * 1.0, 0.0, -0.045);
  steeringWheel.add(leftGripTarget);

  const rightHand = makeGrippingHand(-1, skinMat);
  rightHand.position.set(-wheelR * 0.98, 0.012, -0.012);
  steeringWheel.add(rightHand);
  const rightGripTarget = new THREE.Object3D();
  rightGripTarget.position.set(-wheelR * 1.0, 0.0, -0.045);
  steeringWheel.add(rightGripTarget);

  colMount.add(steeringWheel);
  interiorGroup.add(colMount);

  // Articulated driver arms extending from behind the camera shoulders into the hands on the wheel
  const leftShoulder = new THREE.Vector3(seatX + 0.25, seatY - 0.36, seatZ - 0.18);
  const rightShoulder = new THREE.Vector3(seatX - 0.25, seatY - 0.36, seatZ - 0.18);
  const leftArmPivot = makeDynamicDriverArm(true);
  leftArmPivot.position.copy(leftShoulder);
  const rightArmPivot = makeDynamicDriverArm(false);
  rightArmPivot.position.copy(rightShoulder);
  interiorGroup.add(leftArmPivot, rightArmPivot);

  // Slim left & right A-pillars raked cleanly forward-bottom to rearward-top (negative rotation.x tilts +Y toward -Z!)
  const pLen = Math.hypot(roofY - dashY, pillarBotZ - pillarTopZ);
  const pAngle = Math.atan2(pillarBotZ - pillarTopZ, roofY - dashY);
  const pillarHalfW = dashW * 0.505;
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.052, pLen + 0.04, 0.062), trimMat);
    pillar.position.set(sx * pillarHalfW, (roofY + dashY) * 0.5, (pillarBotZ + pillarTopZ) * 0.5);
    pillar.rotation.x = -pAngle;
    interiorGroup.add(pillar);

    // Exterior side wing mirror with reflective glass pane
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.036, 0.042), trimMat);
    arm.position.set(sx * (pillarHalfW + 0.09), dashY + 0.14, dashZ + 0.10);
    interiorGroup.add(arm);
    const mH = heavy ? 0.30 : 0.12;
    const mirrorHousing = new THREE.Mesh(roundedBox(0.12, mH, 0.078, 1, 0.02), trimMat);
    mirrorHousing.position.set(sx * (pillarHalfW + 0.20), dashY + (heavy ? 0.24 : 0.16), dashZ + 0.10);
    interiorGroup.add(mirrorHousing);
    const mirrorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.10, mH - 0.022), mirrorGlassMat);
    mirrorFace.position.set(sx * (pillarHalfW + 0.20), dashY + (heavy ? 0.24 : 0.16), dashZ + 0.058);
    mirrorFace.rotation.y = Math.PI;
    interiorGroup.add(mirrorFace);
  }

  // Sleek upper roof header + sporty tinted sun-strip + tucked rear-view mirror (positioned forward of driver eye)
  const header = new THREE.Mesh(new THREE.BoxGeometry(dashW + 0.08, 0.068, 0.14), trimMat);
  header.position.set(0, roofY, roofZ);
  interiorGroup.add(header);

  const sunStrip = new THREE.Mesh(new THREE.PlaneGeometry(dashW - 0.04, 0.062), sunStripMat);
  sunStrip.position.set(0, roofY - 0.048, pillarTopZ + 0.032);
  sunStrip.rotation.x = -pAngle;
  interiorGroup.add(sunStrip);

  const rvStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.038, 6), trimMat);
  rvStalk.position.set(0, roofY - 0.038, roofZ + 0.04);
  interiorGroup.add(rvStalk);
  const rvBody = new THREE.Mesh(roundedBox(0.20, 0.050, 0.030, 1, 0.010), trimMat);
  rvBody.position.set(0, roofY - 0.064, roofZ + 0.032);
  interiorGroup.add(rvBody);
  const rvGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.180, 0.038), mirrorGlassMat);
  rvGlass.position.set(0, roofY - 0.064, roofZ + 0.016);
  rvGlass.rotation.y = Math.PI;
  interiorGroup.add(rvGlass);

  return {
    interiorGroup,
    steeringWheel,
    speedNeedle,
    rpmNeedle,
    shiftLights,
    driverArms: {
      leftArmPivot,
      rightArmPivot,
      leftShoulder,
      rightShoulder,
      leftGripTarget,
      rightGripTarget,
    },
  };
}

// ============================================================================
// VEHICLE BUILDERS
// ============================================================================

/** standard sedan-like chassis — taxi / sedan / sports / police / carabinieri */
function buildSedanLike(type: CarType): BuiltCar {
  const group = new THREE.Group();

  const palettes: Record<string, { body: number; cabinHex: string; metalness: number }> = {
    taxi: { body: 0xf6c945, cabinHex: '#2c3540', metalness: 0.22 },
    sedan: { body: 0x2b313a, cabinHex: '#2f3d4a', metalness: 0.38 },
    sports: { body: 0xe23232, cabinHex: '#1f232b', metalness: 0.45 },
    gtr: { body: 0x1f4da8, cabinHex: '#15202b', metalness: 0.48 },
    lambo: { body: 0xf4c41c, cabinHex: '#121820', metalness: 0.52 },
    police: { body: 0xf4f6f8, cabinHex: '#24313d', metalness: 0.22 },
    carabinieri: { body: 0x0c1930, cabinHex: '#1a2533', metalness: 0.34 },
  };
  const pal = palettes[type] ?? palettes.sedan;

  const bodyMat = makeCarPaintMat(pal.body, { metalness: pal.metalness });
  const cabinMat = makeGlassMat(pal.cabinHex, 0);

  // lower shell (nose = +z)
  const body = new THREE.Mesh(roundedBox(1.9, 0.62, 3.95, 2, 0.26), bodyMat);
  body.position.y = 0.72;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // hood / trunk inset panels
  const panelColor = new THREE.Color(pal.body).multiplyScalar(0.86).getHex();
  const panelMat = cachedMat(`car_panel_${type}`, () => makeCarPaintMat(panelColor, {
    roughness: 0.38,
    metalness: pal.metalness,
  }));
  const hood = new THREE.Mesh(roundedBox(1.58, 0.12, 1.1, 1, 0.06), panelMat);
  hood.position.set(0, 1.02, 1.35);
  const trunk = new THREE.Mesh(roundedBox(1.58, 0.12, 0.95, 1, 0.06), panelMat);
  trunk.position.set(0, 1.02, -1.4);
  group.add(hood, trunk);

  // front grille
  const grilleMat = cachedMat('car_grille_carbon', () => new THREE.MeshStandardMaterial({
    map: getCarbonFiberMap(),
    roughness: 0.45,
    metalness: 0.55,
  }));
  addRectLight(group, grilleMat, 0, 0.66, 1.98, 0.86, 0.24, 0.08);

  // cabin
  const cabin = new THREE.Mesh(roundedBox(1.58, 0.55, 1.9, 2, 0.24), cabinMat);
  cabin.position.set(0, 1.3, -0.22);
  cabin.castShadow = true;
  group.add(cabin);

  let whiteRoof: THREE.Mesh | null = null;
  if (type === 'carabinieri') {
    const roofMat = cachedMat('carabinieri_white_roof', () => makeCarPaintMat(0xf4f7fb, { roughness: 0.26, metalness: 0.15 }));
    whiteRoof = new THREE.Mesh(roundedBox(1.52, 0.12, 1.66, 2, 0.05), roofMat);
    whiteRoof.position.set(0, 1.56, -0.22);
    whiteRoof.castShadow = true;
    group.add(whiteRoof);
  }

  // side stripes (specifiche per tipo veicolo)
  let stripeMat: THREE.MeshStandardMaterial;
  if (type === 'taxi') {
    stripeMat = cachedMat('stripe_taxi', () => new THREE.MeshStandardMaterial({ map: getTaxiCheckerMap(), roughness: 0.4 }));
  } else if (type === 'police') {
    stripeMat = cachedMat('stripe_police', () => new THREE.MeshStandardMaterial({ map: getPoliceStripeMap(), roughness: 0.35, metalness: 0.15 }));
  } else if (type === 'carabinieri') {
    stripeMat = cachedMat('stripe_carabinieri', () => new THREE.MeshStandardMaterial({ map: getCarabinieriStripeMap(), roughness: 0.32, metalness: 0.18 }));
  } else if (type === 'sports' || type === 'gtr' || type === 'lambo') {
    stripeMat = cachedMat('stripe_sports', () => new THREE.MeshStandardMaterial({ map: getCarbonFiberMap(), roughness: 0.3, metalness: 0.35 }));
  } else {
    stripeMat = cachedMat('stripe_sedan', () => new THREE.MeshStandardMaterial({ color: 0x6c7582, roughness: 0.32, metalness: 0.55 }));
  }

  const stripeGeo = roundedBox(0.08, 0.24, 3.7, 1, 0.03);
  for (const sx of [-0.97, 0.97]) {
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.position.set(sx, 0.78, 0);
    group.add(stripe);
  }

  // wheel arch trim
  const trimMat = cachedMat('car_arch_trim', () => new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: 0.78, metalness: 0.1 }));
  const archGeo = roundedBox(0.44, 0.5, 0.94, 1, 0.12);
  for (const zz of [1.35, -1.35]) {
    for (const xx of [-0.82, 0.82]) {
      const arch = new THREE.Mesh(archGeo, trimMat);
      arch.position.set(xx, 0.55, zz);
      group.add(arch);
    }
  }

  // headlights (front = +z)
  const headMat = headlightMat();
  for (const xx of [-0.6, 0.6]) {
    addRectLight(group, headMat, xx, 0.8, 1.97, 0.42, 0.2, 0.16);
  }

  // taillights
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  for (const xx of [-0.58, 0.58]) {
    const tlMat = taillightMat();
    taillightMats.push(tlMat);
    addRectLight(group, tlMat, xx, 0.82, -1.97, 0.46, 0.2, 0.14);
  }

  // wheels
  const fl = makeWheel(-0.82, 1.35);
  const fr = makeWheel(0.82, 1.35);
  const rl = makeWheel(-0.82, -1.35);
  const rr = makeWheel(0.82, -1.35);
  group.add(fl.group, fr.group, rl.group, rr.group);

  let lightBar: BuiltCar['lightBar'] = null;

  if (type === 'police' || type === 'carabinieri') {
    const barBase = new THREE.Mesh(
      roundedBox(type === 'carabinieri' ? 0.86 : 0.7, 0.2, 0.52, 1, 0.08),
      cachedMat('police_bar_base', () => new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.45, metalness: 0.4 }))
    );
    barBase.position.set(0, type === 'carabinieri' ? 1.69 : 1.66, -0.15);
    group.add(barBase);

    const redLens = getLightLensMap('red');
    const blueLens = getLightLensMap('blue');
    const lightGeo = roundedBox(0.32, 0.16, 0.34, 1, 0.04);
    const leftIsBlue = type === 'carabinieri';
    const left = new THREE.Mesh(
      lightGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: leftIsBlue ? blueLens : redLens,
        emissive: leftIsBlue ? 0x3fa8ff : 0xff5240,
        emissiveMap: leftIsBlue ? blueLens : redLens,
        emissiveIntensity: leftIsBlue ? 1.55 : 1.35,
        roughness: 0.16,
      })
    );
    left.position.set(leftIsBlue ? -0.22 : -0.17, leftIsBlue ? 1.84 : 1.82, -0.15);

    const right = new THREE.Mesh(
      lightGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: blueLens,
        emissive: 0x5cb8ff,
        emissiveMap: blueLens,
        emissiveIntensity: 1.55,
        roughness: 0.16,
      })
    );
    right.position.set(leftIsBlue ? 0.22 : 0.17, leftIsBlue ? 1.84 : 1.82, -0.15);
    group.add(left, right);
    lightBar = { left, right };
  }

  if (type === 'taxi') {
    const sign = new THREE.Mesh(
      roundedBox(0.62, 0.26, 0.62, 1, 0.08),
      cachedMat('taxi_sign_mat', () => {
        const signTex = getTaxiSignMap();
        return new THREE.MeshStandardMaterial({
          map: signTex,
          emissive: 0x6b5810,
          emissiveMap: signTex,
          emissiveIntensity: 0.55,
          roughness: 0.3,
        });
      })
    );
    sign.position.set(0, 1.68, -0.35);
    group.add(sign);
  }

  let sportsStripe: THREE.Mesh | null = null;
  if (type === 'sports' || type === 'gtr' || type === 'lambo') {
    const carbonMat = cachedMat('sports_carbon_trim', () => new THREE.MeshStandardMaterial({
      map: getCarbonFiberMap(),
      roughness: 0.28,
      metalness: 0.4,
    }));
    const wing = new THREE.Mesh(roundedBox(1.72, 0.1, 0.42, 1, 0.04), carbonMat);
    wing.position.set(0, 1.42, -1.88);
    group.add(wing);
    const finGeo = roundedBox(0.12, 0.42, 0.3, 1, 0.03);
    for (const xx of [-0.62, 0.62]) {
      const fin = new THREE.Mesh(finGeo, carbonMat);
      fin.position.set(xx, 1.2, -1.84);
      group.add(fin);
    }
    sportsStripe = new THREE.Mesh(roundedBox(0.6, 0.1, 3.2, 1, 0.03), carbonMat);
    sportsStripe.position.set(0, 1.06, 0.2);
    group.add(sportsStripe);
  }

  const interior = makeCockpitInterior({
    seatX: 0.34,
    seatY: 1.46,
    seatZ: -0.14,
    dashY: 1.15,
    dashZ: 0.56,
    dashW: 1.58,
    roofY: 1.74,
    roofZ: 0.28,
    pillarTopZ: 0.30,
    pillarBotZ: 0.72,
    wheelR: 0.130,
    wheelTilt: -0.26,
    sport: type === 'sports' || type === 'gtr' || type === 'lambo' || type === 'police' || type === 'carabinieri',
  });
  group.add(interior.interiorGroup);

  const wheels = [
    { group: fl.group, spinner: fl.spinner, isFront: true, lx: -0.82, lz: 1.35 },
    { group: fr.group, spinner: fr.spinner, isFront: true, lx: 0.82, lz: 1.35 },
    { group: rl.group, spinner: rl.spinner, isFront: false, lx: -0.82, lz: -1.35 },
    { group: rr.group, spinner: rr.spinner, isFront: false, lx: 0.82, lz: -1.35 },
  ];

  const exteriorHide: THREE.Object3D[] = [cabin];
  if (sportsStripe) exteriorHide.push(sportsStripe);
  if (whiteRoof) exteriorHide.push(whiteRoof);

  return {
    group,
    wheels,
    lightBar,
    taillightMats,
    bodyMat,
    cabinMat,
    name: type,
    cockpit: {
      seatLocal: { x: 0.34, y: 1.46, z: -0.14 },
      exteriorHide,
      interiorGroup: interior.interiorGroup,
      steeringWheel: interior.steeringWheel,
      steerAxis: 'z',
      speedNeedle: interior.speedNeedle,
      rpmNeedle: interior.rpmNeedle,
      shiftLights: interior.shiftLights,
      driverArms: interior.driverArms,
    },
    dims: { width: 1.9, length: 3.95, bodyR: 1.5, rearAxleZ: -1.35, noseZ: 1.95 },
  };
}

/** the bus — Catania AMTS city bus, long, wide and heavy */
function buildBus(): BuiltCar {
  const group = new THREE.Group();
  const bodyMat = makeCarPaintMat(0xe8912d, { roughness: 0.38, metalness: 0.18 });
  const cabinMat = makeGlassMat('#1e2c38', 5);
  const windshieldMat = cachedMat('bus_windshield', () => makeGlassMat('#1e2c38', 0));

  // Lower skirt hull (stays visible even in 1st-person below the windshield!)
  const lowerHull = new THREE.Mesh(roundedBox(2.35, 0.84, 7.2, 2, 0.18), bodyMat);
  lowerHull.position.y = 0.88;
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  group.add(lowerHull);

  // Upper body shell (hidden in 1st-person so player sees unobstructed out of the cockpit!)
  const upperHull = new THREE.Mesh(roundedBox(2.35, 0.92, 7.2, 2, 0.18), bodyMat);
  upperHull.position.y = 1.72;
  upperHull.castShadow = true;
  upperHull.receiveShadow = true;
  group.add(upperHull);

  // window band (dark glass con montanti)
  const band = new THREE.Mesh(roundedBox(2.38, 0.66, 5.3, 1, 0.12), cabinMat);
  band.position.set(0, 1.72, 0.3);
  band.castShadow = true;
  group.add(band);

  // roof
  const roof = new THREE.Mesh(roundedBox(2.08, 0.18, 6.6, 1, 0.08), bodyMat);
  roof.position.set(0, 2.24, 0);
  roof.castShadow = true;
  group.add(roof);

  // front windshield + AMTS digital destination board
  const windshield = addRectLight(group, windshieldMat, 0, 1.66, 3.62, 1.95, 0.72, 0.14);
  const destBoard = addRectLight(
    group,
    cachedMat('bus_dest_mat', () => {
      const tex = getBusDestMap();
      return new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffaa28, emissiveMap: tex, emissiveIntensity: 0.75, roughness: 0.3 });
    }),
    0, 2.12, 3.62, 1.48, 0.24, 0.12
  );

  // side stripes
  const stripeMat = cachedMat('bus_stripe_mat', () => new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.48, metalness: 0.25 }));
  for (const sx of [-1.2, 1.2]) {
    addRectLight(group, stripeMat, sx, 0.9, 0, 0.08, 0.4, 7.1);
  }

  // side door con vetri
  const doorMat = cachedMat('bus_door_mat', () => new THREE.MeshStandardMaterial({
    map: getBusDoorMap(),
    roughness: 0.32,
    metalness: 0.2,
  }));
  const doorMesh = addRectLight(group, doorMat, 1.2, 1.25, 2.2, 0.08, 1.3, 1.5);

  // headlights / taillights
  const headMat = headlightMat();
  for (const xx of [-0.78, 0.78]) addRectLight(group, headMat, xx, 0.95, 3.62, 0.44, 0.2, 0.14);
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  for (const xx of [-0.85, 0.85]) {
    const tlMat = taillightMat();
    taillightMats.push(tlMat);
    addRectLight(group, tlMat, xx, 0.95, -3.62, 0.42, 0.22, 0.14);
  }

  // wheels — bigger, chunkier
  const fl = makeWheel(-0.98, 2.45, 0.5, 0.46);
  const fr = makeWheel(0.98, 2.45, 0.5, 0.46);
  const rl = makeWheel(-0.98, -2.45, 0.5, 0.46);
  const rr = makeWheel(0.98, -2.45, 0.5, 0.46);
  group.add(fl.group, fr.group, rl.group, rr.group);

  const interior = makeCockpitInterior({
    seatX: 0.48,
    seatY: 1.88,
    seatZ: 2.80,
    dashY: 1.54,
    dashZ: 3.40,
    dashW: 2.15,
    roofY: 2.24,
    roofZ: 3.32,
    pillarTopZ: 3.40,
    pillarBotZ: 3.56,
    wheelR: 0.18,
    wheelTilt: -0.56, // classic flat-angled bus steering wheel
    heavy: true,
  });
  group.add(interior.interiorGroup);

  const wheels = [
    { group: fl.group, spinner: fl.spinner, isFront: true, lx: -0.98, lz: 2.45 },
    { group: fr.group, spinner: fr.spinner, isFront: true, lx: 0.98, lz: 2.45 },
    { group: rl.group, spinner: rl.spinner, isFront: false, lx: -0.98, lz: -2.45 },
    { group: rr.group, spinner: rr.spinner, isFront: false, lx: 0.98, lz: -2.45 },
  ];

  return {
    group,
    wheels,
    lightBar: null,
    taillightMats,
    bodyMat,
    cabinMat,
    name: 'bus',
    cockpit: {
      seatLocal: { x: 0.48, y: 1.88, z: 2.80 },
      exteriorHide: [upperHull, band, roof, windshield, destBoard, doorMesh],
      interiorGroup: interior.interiorGroup,
      steeringWheel: interior.steeringWheel,
      steerAxis: 'z',
      speedNeedle: interior.speedNeedle,
      rpmNeedle: interior.rpmNeedle,
      shiftLights: interior.shiftLights,
      driverArms: interior.driverArms,
    },
    dims: { width: 2.35, length: 7.2, bodyR: 2.05, rearAxleZ: -2.45, noseZ: 3.55 },
  };
}

/** the truck (camion) — heavy 6-wheel European cab-over-engine freight truck */
function buildTruck(): BuiltCar {
  const group = new THREE.Group();
  const bodyMat = makeCarPaintMat(0x25538a, { roughness: 0.34, metalness: 0.28 });
  const cabinMat = makeGlassMat('#1c2733', 2);
  const windshieldMat = cachedMat('truck_windshield', () => makeGlassMat('#1c2733', 0));
  const chassisMat = cachedMat('truck_chassis_steel', () => new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.72, metalness: 0.45 }));
  const chromeMat = cachedMat('truck_chrome', () => new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.2, metalness: 0.85 }));

  // Long steel chassis frame & heavy front/rear bumpers
  const chassis = new THREE.Mesh(roundedBox(2.15, 0.44, 7.6, 1, 0.08), chassisMat);
  chassis.position.set(0, 0.72, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  const frontBumper = new THREE.Mesh(roundedBox(2.42, 0.34, 0.38, 1, 0.08), chromeMat);
  frontBumper.position.set(0, 0.68, 3.74);
  group.add(frontBumper);

  // Side diesel fuel tanks & boarding step cutouts
  for (const sx of [-1.08, 1.08]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.45, 10), chromeMat);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(sx, 0.68, 0.55);
    group.add(tank);
  }

  // Forward cab lower apron (stays visible below eye level in 1st-person!)
  const cabLower = new THREE.Mesh(roundedBox(2.40, 0.92, 2.05, 2, 0.16), bodyMat);
  cabLower.position.set(0, 1.36, 2.75);
  cabLower.castShadow = true;
  cabLower.receiveShadow = true;
  group.add(cabLower);

  // Cab grille & triple amber roof lights
  const grilleMat = cachedMat('truck_grille_mat', () => new THREE.MeshStandardMaterial({ map: getCarbonFiberMap(), roughness: 0.45, metalness: 0.5 }));
  addRectLight(group, grilleMat, 0, 1.24, 3.79, 1.62, 0.54, 0.08);

  // Cab upper shell & glass (hidden only in 1st-person so driver sits cleanly inside!)
  const cabUpper = new THREE.Mesh(roundedBox(2.38, 1.16, 2.0, 2, 0.16), bodyMat);
  cabUpper.position.set(0, 2.34, 2.74);
  cabUpper.castShadow = true;
  cabUpper.receiveShadow = true;
  group.add(cabUpper);

  const windshield = addRectLight(group, windshieldMat, 0, 2.26, 3.75, 2.04, 0.68, 0.12);
  const sideGlassL = addRectLight(group, cabinMat, -1.2, 2.26, 2.75, 0.08, 0.62, 1.35);
  const sideGlassR = addRectLight(group, cabinMat, 1.2, 2.26, 2.75, 0.08, 0.62, 1.35);

  // Twin vertical chrome exhaust stacks behind cab
  for (const sx of [-1.05, 1.05]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 2.2, 8), chromeMat);
    stack.position.set(sx, 2.15, 1.62);
    stack.castShadow = true;
    group.add(stack);
  }

  // Sun visor & amber clearance beacons on cab roof
  const visor = new THREE.Mesh(roundedBox(2.36, 0.14, 0.34, 1, 0.04), chassisMat);
  visor.position.set(0, 2.86, 3.80);
  group.add(visor);
  const amberMat = cachedMat('truck_amber_marker', () => new THREE.MeshStandardMaterial({ color: 0xffb32c, emissive: 0xff9a14, emissiveIntensity: 1.5, roughness: 0.2 }));
  for (const ax of [-0.65, 0, 0.65]) {
    addRectLight(group, amberMat, ax, 2.97, 3.55, 0.16, 0.09, 0.14);
  }

  // Tall heavy cargo box behind the cab ("TRASPORTI ETNA · CATANIA")
  const cargoSideMat = cachedMat('truck_cargo_side_mat', () => new THREE.MeshStandardMaterial({
    map: getTruckCargoMap(),
    bumpMap: getRibbedPanelBumpMap(),
    bumpScale: 0.015,
    roughness: 0.56,
    metalness: 0.1,
  }));
  const cargoTopMat = cachedMat('truck_cargo_top_mat', () => new THREE.MeshStandardMaterial({ color: 0xe6e3d8, roughness: 0.62 }));
  const cargoRearMat = cachedMat('truck_cargo_rear_mat', () => new THREE.MeshStandardMaterial({ map: getTruckRearChevronMap(), roughness: 0.45 }));
  const cargoBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.48, 2.38, 5.25),
    [cargoSideMat, cargoSideMat, cargoTopMat, chassisMat, cargoTopMat, cargoRearMat]
  );
  cargoBox.position.set(0, 2.16, -1.12);
  cargoBox.castShadow = true;
  cargoBox.receiveShadow = true;
  group.add(cargoBox);

  // Headlights & taillights
  const headMat = headlightMat();
  for (const xx of [-0.9, 0.9]) addRectLight(group, headMat, xx, 0.94, 3.78, 0.42, 0.2, 0.14);
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  for (const xx of [-0.95, 0.95]) {
    const tlMat = taillightMat();
    taillightMats.push(tlMat);
    addRectLight(group, tlMat, xx, 0.78, -3.82, 0.42, 0.2, 0.14);
  }

  // 6 heavy-duty wheels (1 steering front axle + 2 tandem rear drive axles)
  const fl = makeWheel(-1.02, 2.65, 0.52, 0.46);
  const fr = makeWheel(1.02, 2.65, 0.52, 0.46);
  const ml = makeWheel(-1.02, -1.35, 0.52, 0.46);
  const mr = makeWheel(1.02, -1.35, 0.52, 0.46);
  const rl = makeWheel(-1.02, -2.7, 0.52, 0.46);
  const rr = makeWheel(1.02, -2.7, 0.52, 0.46);
  group.add(fl.group, fr.group, ml.group, mr.group, rl.group, rr.group);

  const interior = makeCockpitInterior({
    seatX: 0.50,
    seatY: 2.40,
    seatZ: 2.90,
    dashY: 2.08,
    dashZ: 3.50,
    dashW: 2.16,
    roofY: 2.88,
    roofZ: 3.48,
    pillarTopZ: 3.55,
    pillarBotZ: 3.66,
    wheelR: 0.185,
    wheelTilt: -0.54,
    heavy: true,
  });
  group.add(interior.interiorGroup);

  const wheels = [
    { group: fl.group, spinner: fl.spinner, isFront: true, lx: -1.02, lz: 2.65 },
    { group: fr.group, spinner: fr.spinner, isFront: true, lx: 1.02, lz: 2.65 },
    { group: ml.group, spinner: ml.spinner, isFront: false, lx: -1.02, lz: -1.35 },
    { group: mr.group, spinner: mr.spinner, isFront: false, lx: 1.02, lz: -1.35 },
    { group: rl.group, spinner: rl.spinner, isFront: false, lx: -1.02, lz: -2.7 },
    { group: rr.group, spinner: rr.spinner, isFront: false, lx: 1.02, lz: -2.7 },
  ];

  return {
    group,
    wheels,
    lightBar: null,
    taillightMats,
    bodyMat,
    cabinMat,
    name: 'truck',
    cockpit: {
      seatLocal: { x: 0.50, y: 2.40, z: 2.90 },
      exteriorHide: [cabUpper, windshield, sideGlassL, sideGlassR, visor],
      interiorGroup: interior.interiorGroup,
      steeringWheel: interior.steeringWheel,
      steerAxis: 'z',
      speedNeedle: interior.speedNeedle,
      rpmNeedle: interior.rpmNeedle,
      shiftLights: interior.shiftLights,
      driverArms: interior.driverArms,
    },
    dims: { width: 2.48, length: 7.6, bodyR: 2.15, rearAxleZ: -2.7, noseZ: 3.75 },
  };
}

/** Vigili del Fuoco 115 — Italian APS 6-wheel fire engine with roof ladder, water turret & blue LED strobes */
function buildFireTruck(): BuiltCar {
  const group = new THREE.Group();
  const bodyMat = makeCarPaintMat(0xcc1a1d, { roughness: 0.3, metalness: 0.24 });
  const cabinMat = makeGlassMat('#1c2733', 2);
  const windshieldMat = cachedMat('firetruck_windshield', () => makeGlassMat('#1c2733', 0));
  const chassisMat = cachedMat('truck_chassis_steel', () => new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.72, metalness: 0.45 }));
  const chromeMat = cachedMat('truck_chrome', () => new THREE.MeshStandardMaterial({ color: 0xd8dfe6, roughness: 0.2, metalness: 0.85 }));
  const whiteMat = cachedMat('firetruck_white_trim', () => new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.34, metalness: 0.1 }));

  // Steel frame & heavy white/chrome front bumper
  const chassis = new THREE.Mesh(roundedBox(2.2, 0.44, 7.65, 1, 0.08), chassisMat);
  chassis.position.set(0, 0.72, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  const frontBumper = new THREE.Mesh(roundedBox(2.46, 0.36, 0.4, 1, 0.08), whiteMat);
  frontBumper.position.set(0, 0.68, 3.76);
  group.add(frontBumper);

  // Cab lower apron
  const cabLower = new THREE.Mesh(roundedBox(2.42, 0.94, 2.2, 2, 0.16), bodyMat);
  cabLower.position.set(0, 1.36, 2.68);
  cabLower.castShadow = true;
  cabLower.receiveShadow = true;
  group.add(cabLower);

  // White front stripe & black radiator grille
  const frontBand = new THREE.Mesh(roundedBox(2.44, 0.18, 0.08, 1, 0.02), whiteMat);
  frontBand.position.set(0, 1.62, 3.78);
  group.add(frontBand);
  const grilleMat = cachedMat('truck_grille_mat', () => new THREE.MeshStandardMaterial({ map: getCarbonFiberMap(), roughness: 0.45, metalness: 0.5 }));
  addRectLight(group, grilleMat, 0, 1.18, 3.80, 1.66, 0.48, 0.08);

  // Cab upper shell & glass (hidden in 1st-person)
  const cabUpper = new THREE.Mesh(roundedBox(2.4, 1.16, 2.15, 2, 0.16), bodyMat);
  cabUpper.position.set(0, 2.34, 2.67);
  cabUpper.castShadow = true;
  cabUpper.receiveShadow = true;
  group.add(cabUpper);

  const windshield = addRectLight(group, windshieldMat, 0, 2.28, 3.75, 2.08, 0.68, 0.12);
  const sideGlassL = addRectLight(group, cabinMat, -1.21, 2.28, 2.68, 0.08, 0.62, 1.48);
  const sideGlassR = addRectLight(group, cabinMat, 1.21, 2.28, 2.68, 0.08, 0.62, 1.48);

  // Dual-blue LED roof lightbar on forward cab roof
  const barBase = new THREE.Mesh(
    roundedBox(1.56, 0.14, 0.36, 1, 0.05),
    cachedMat('police_bar_base', () => new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.45, metalness: 0.4 }))
  );
  barBase.position.set(0, 2.97, 3.15);
  group.add(barBase);

  const blueLens = getLightLensMap('blue');
  const lightGeo = roundedBox(0.56, 0.16, 0.30, 1, 0.04);
  const left = new THREE.Mesh(
    lightGeo,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: blueLens,
      emissive: 0x3caeff,
      emissiveMap: blueLens,
      emissiveIntensity: 1.6,
      roughness: 0.14,
    })
  );
  left.position.set(-0.46, 3.09, 3.15);
  const right = new THREE.Mesh(
    lightGeo,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: blueLens,
      emissive: 0x3caeff,
      emissiveMap: blueLens,
      emissiveIntensity: 1.6,
      roughness: 0.14,
    })
  );
  right.position.set(0.46, 3.09, 3.15);
  group.add(left, right);

  // Rear apparatus body with aluminum roller-shutter bays & "VIGILI DEL FUOCO · 115" livery
  const sideMat = cachedMat('firetruck_side_mat', () => new THREE.MeshStandardMaterial({
    map: getFireTruckSideMap(),
    bumpMap: getRibbedPanelBumpMap(),
    bumpScale: 0.018,
    roughness: 0.42,
    metalness: 0.25,
  }));
  const topMat = cachedMat('firetruck_top_mat', () => new THREE.MeshStandardMaterial({ color: 0xc41a1d, roughness: 0.38, metalness: 0.2 }));
  const rearMat = cachedMat('firetruck_rear_mat', () => new THREE.MeshStandardMaterial({ map: getTruckRearChevronMap(), roughness: 0.44 }));
  const apparatus = new THREE.Mesh(
    new THREE.BoxGeometry(2.48, 2.15, 5.18),
    [sideMat, sideMat, topMat, chassisMat, topMat, rearMat]
  );
  apparatus.position.set(0, 2.02, -1.16);
  apparatus.castShadow = true;
  apparatus.receiveShadow = true;
  group.add(apparatus);

  // Roof-mounted aluminum extension ladder (side rails + rungs)
  for (const lx of [-0.66, -0.18]) {
    const rail = new THREE.Mesh(roundedBox(0.08, 0.14, 4.7, 1, 0.02), chromeMat);
    rail.position.set(lx, 3.22, -1.12);
    rail.castShadow = true;
    group.add(rail);
  }
  const rungGeo = new THREE.BoxGeometry(0.48, 0.05, 0.06);
  for (let rz = -3.2; rz <= 1.0; rz += 0.42) {
    const rung = new THREE.Mesh(rungGeo, chromeMat);
    rung.position.set(-0.42, 3.22, rz);
    group.add(rung);
  }

  // Roof-mounted water monitor cannon turret (right side of apparatus roof)
  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.36, 10), chromeMat);
  turretBase.position.set(0.55, 3.26, 0.45);
  group.add(turretBase);
  const turretNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.10, 0.85, 8), chromeMat);
  turretNozzle.rotation.x = Math.PI * 0.42;
  turretNozzle.position.set(0.55, 3.48, 0.82);
  group.add(turretNozzle);

  // Rear chrome hose reel & side grab rails
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 12), chromeMat);
  reel.rotation.z = Math.PI / 2;
  reel.position.set(0, 1.55, -3.84);
  group.add(reel);

  // Headlights & taillights
  const headMat = headlightMat();
  for (const xx of [-0.92, 0.92]) addRectLight(group, headMat, xx, 0.96, 3.80, 0.44, 0.2, 0.14);
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  for (const xx of [-0.96, 0.96]) {
    const tlMat = taillightMat();
    taillightMats.push(tlMat);
    addRectLight(group, tlMat, xx, 0.80, -3.84, 0.44, 0.22, 0.14);
  }

  // 6 heavy wheels
  const fl = makeWheel(-1.02, 2.62, 0.52, 0.46);
  const fr = makeWheel(1.02, 2.62, 0.52, 0.46);
  const ml = makeWheel(-1.02, -1.35, 0.52, 0.46);
  const mr = makeWheel(1.02, -1.35, 0.52, 0.46);
  const rl = makeWheel(-1.02, -2.7, 0.52, 0.46);
  const rr = makeWheel(1.02, -2.7, 0.52, 0.46);
  group.add(fl.group, fr.group, ml.group, mr.group, rl.group, rr.group);

  const interior = makeCockpitInterior({
    seatX: 0.50,
    seatY: 2.40,
    seatZ: 2.86,
    dashY: 2.08,
    dashZ: 3.48,
    dashW: 2.18,
    roofY: 2.88,
    roofZ: 3.46,
    pillarTopZ: 3.53,
    pillarBotZ: 3.64,
    wheelR: 0.185,
    wheelTilt: -0.54,
    heavy: true,
  });
  group.add(interior.interiorGroup);

  const wheels = [
    { group: fl.group, spinner: fl.spinner, isFront: true, lx: -1.02, lz: 2.62 },
    { group: fr.group, spinner: fr.spinner, isFront: true, lx: 1.02, lz: 2.62 },
    { group: ml.group, spinner: ml.spinner, isFront: false, lx: -1.02, lz: -1.35 },
    { group: mr.group, spinner: mr.spinner, isFront: false, lx: 1.02, lz: -1.35 },
    { group: rl.group, spinner: rl.spinner, isFront: false, lx: -1.02, lz: -2.7 },
    { group: rr.group, spinner: rr.spinner, isFront: false, lx: 1.02, lz: -2.7 },
  ];

  return {
    group,
    wheels,
    lightBar: { left, right },
    taillightMats,
    bodyMat,
    cabinMat,
    name: 'firetruck',
    cockpit: {
      seatLocal: { x: 0.50, y: 2.40, z: 2.86 },
      exteriorHide: [cabUpper, windshield, sideGlassL, sideGlassR],
      interiorGroup: interior.interiorGroup,
      steeringWheel: interior.steeringWheel,
      steerAxis: 'z',
      speedNeedle: interior.speedNeedle,
      rpmNeedle: interior.rpmNeedle,
      shiftLights: interior.shiftLights,
      driverArms: interior.driverArms,
    },
    dims: { width: 2.48, length: 7.65, bodyR: 2.18, rearAxleZ: -2.7, noseZ: 3.78 },
  };
}

/** Catania Ambiente — nocturnal municipal waste compactor truck with amber beacons & rear hopper */
function buildGarbageTruck(): BuiltCar {
  const group = new THREE.Group();
  const bodyMat = makeCarPaintMat(0xe8ecef, { roughness: 0.36, metalness: 0.16 });
  const cabinMat = makeGlassMat('#1c2733', 2);
  const windshieldMat = cachedMat('garbage_windshield', () => makeGlassMat('#1c2733', 0));
  const chassisMat = cachedMat('truck_chassis_steel', () => new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.72, metalness: 0.45 }));
  const greenBodyMat = cachedMat('garbage_green_paint', () => new THREE.MeshStandardMaterial({ color: 0x2b7a48, roughness: 0.44, metalness: 0.14 }));
  const steelMat = cachedMat('garbage_steel', () => new THREE.MeshStandardMaterial({ color: 0x4b535c, roughness: 0.52, metalness: 0.62 }));

  // Steel chassis frame & dark municipal bumper
  const chassis = new THREE.Mesh(roundedBox(2.15, 0.44, 7.55, 1, 0.08), chassisMat);
  chassis.position.set(0, 0.72, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  const frontBumper = new THREE.Mesh(roundedBox(2.42, 0.34, 0.38, 1, 0.08), chassisMat);
  frontBumper.position.set(0, 0.68, 3.70);
  group.add(frontBumper);

  // White forward cab lower apron
  const cabLower = new THREE.Mesh(roundedBox(2.38, 0.92, 2.02, 2, 0.16), bodyMat);
  cabLower.position.set(0, 1.36, 2.70);
  cabLower.castShadow = true;
  cabLower.receiveShadow = true;
  group.add(cabLower);

  // Green municipal accent band & radiator grille
  const cabStripe = new THREE.Mesh(roundedBox(2.41, 0.16, 2.04, 1, 0.03), greenBodyMat);
  cabStripe.position.set(0, 1.66, 2.70);
  group.add(cabStripe);
  const grilleMat = cachedMat('truck_grille_mat', () => new THREE.MeshStandardMaterial({ map: getCarbonFiberMap(), roughness: 0.45, metalness: 0.5 }));
  addRectLight(group, grilleMat, 0, 1.20, 3.73, 1.60, 0.48, 0.08);

  // White cab upper shell & glass (hidden in 1st-person)
  const cabUpper = new THREE.Mesh(roundedBox(2.36, 1.14, 1.98, 2, 0.16), bodyMat);
  cabUpper.position.set(0, 2.32, 2.69);
  cabUpper.castShadow = true;
  cabUpper.receiveShadow = true;
  group.add(cabUpper);

  const windshield = addRectLight(group, windshieldMat, 0, 2.26, 3.70, 2.02, 0.66, 0.12);
  const sideGlassL = addRectLight(group, cabinMat, -1.19, 2.26, 2.70, 0.08, 0.60, 1.34);
  const sideGlassR = addRectLight(group, cabinMat, 1.19, 2.26, 2.70, 0.08, 0.60, 1.34);

  // Twin rotating/flashing AMBER municipal roof beacons
  const amberLens = getLightLensMap('amber');
  const beaconPedGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.12, 10);
  const beaconDomeGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.22, 12);
  const leftPed = new THREE.Mesh(beaconPedGeo, chassisMat);
  leftPed.position.set(-0.78, 2.94, 3.12);
  const rightPed = new THREE.Mesh(beaconPedGeo, chassisMat);
  rightPed.position.set(0.78, 2.94, 3.12);
  group.add(leftPed, rightPed);

  const left = new THREE.Mesh(
    beaconDomeGeo,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: amberLens,
      emissive: 0xff9a00,
      emissiveMap: amberLens,
      emissiveIntensity: 1.5,
      roughness: 0.18,
    })
  );
  left.position.set(-0.78, 3.10, 3.12);
  const right = new THREE.Mesh(
    beaconDomeGeo,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: amberLens,
      emissive: 0xff9a00,
      emissiveMap: amberLens,
      emissiveIntensity: 1.5,
      roughness: 0.18,
    })
  );
  right.position.set(0.78, 3.10, 3.12);
  group.add(left, right);

  // Main green compactor body ("CATANIA AMBIENTE · RACCOLTA RIFIUTI")
  const sideMat = cachedMat('garbage_side_mat', () => new THREE.MeshStandardMaterial({
    map: getGarbageSideMap(),
    bumpMap: getRibbedPanelBumpMap(),
    bumpScale: 0.016,
    roughness: 0.48,
    metalness: 0.14,
  }));
  const rearHazardMat = cachedMat('garbage_rear_hazard_mat', () => new THREE.MeshStandardMaterial({
    map: getGarbageRearHazardMap(),
    roughness: 0.44,
  }));
  const compactorMain = new THREE.Mesh(
    new THREE.BoxGeometry(2.44, 2.28, 3.85),
    [sideMat, sideMat, greenBodyMat, chassisMat, greenBodyMat, greenBodyMat]
  );
  compactorMain.position.set(0, 2.12, -0.45);
  compactorMain.castShadow = true;
  compactorMain.receiveShadow = true;
  group.add(compactorMain);

  // Sloped rear compactor tailgate hopper + hazard panel + hydraulic bin-lifter arms + rear worker step
  const hopperUpper = new THREE.Mesh(
    new THREE.BoxGeometry(2.38, 1.82, 1.22),
    [greenBodyMat, greenBodyMat, greenBodyMat, chassisMat, greenBodyMat, rearHazardMat]
  );
  hopperUpper.position.set(0, 2.02, -2.95);
  hopperUpper.rotation.x = 0.24;
  hopperUpper.castShadow = true;
  hopperUpper.receiveShadow = true;
  group.add(hopperUpper);

  // Hydraulic bin-lifter arms & rear footboard
  for (const sx of [-0.72, 0.72]) {
    const lifterArm = new THREE.Mesh(roundedBox(0.14, 0.92, 0.22, 1, 0.03), steelMat);
    lifterArm.position.set(sx, 1.15, -3.72);
    lifterArm.rotation.x = -0.22;
    group.add(lifterArm);
  }
  const lifterBar = new THREE.Mesh(roundedBox(1.62, 0.14, 0.18, 1, 0.03), steelMat);
  lifterBar.position.set(0, 1.38, -3.78);
  group.add(lifterBar);
  const footBoard = new THREE.Mesh(roundedBox(2.26, 0.10, 0.44, 1, 0.02), steelMat);
  footBoard.position.set(0, 0.56, -3.72);
  group.add(footBoard);

  // Rear roof amber marker lamp
  const rearAmberMat = cachedMat('garbage_rear_amber_lamp', () => new THREE.MeshStandardMaterial({
    color: 0xffc63a,
    emissive: 0xff9500,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  }));
  const rearBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.11, 0.18, 10), rearAmberMat);
  rearBeacon.position.set(0, 3.30, -2.55);
  group.add(rearBeacon);

  // Headlights & taillights
  const headMat = headlightMat();
  for (const xx of [-0.90, 0.90]) addRectLight(group, headMat, xx, 0.94, 3.74, 0.42, 0.2, 0.14);
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  for (const xx of [-0.95, 0.95]) {
    const tlMat = taillightMat();
    taillightMats.push(tlMat);
    addRectLight(group, tlMat, xx, 0.80, -3.62, 0.42, 0.2, 0.14);
  }

  // 6 heavy wheels
  const fl = makeWheel(-1.02, 2.60, 0.52, 0.46);
  const fr = makeWheel(1.02, 2.60, 0.52, 0.46);
  const ml = makeWheel(-1.02, -1.25, 0.52, 0.46);
  const mr = makeWheel(1.02, -1.25, 0.52, 0.46);
  const rl = makeWheel(-1.02, -2.55, 0.52, 0.46);
  const rr = makeWheel(1.02, -2.55, 0.52, 0.46);
  group.add(fl.group, fr.group, ml.group, mr.group, rl.group, rr.group);

  const interior = makeCockpitInterior({
    seatX: 0.50,
    seatY: 2.38,
    seatZ: 2.86,
    dashY: 2.06,
    dashZ: 3.45,
    dashW: 2.14,
    roofY: 2.86,
    roofZ: 3.44,
    pillarTopZ: 3.51,
    pillarBotZ: 3.62,
    wheelR: 0.185,
    wheelTilt: -0.54,
    heavy: true,
  });
  group.add(interior.interiorGroup);

  const wheels = [
    { group: fl.group, spinner: fl.spinner, isFront: true, lx: -1.02, lz: 2.60 },
    { group: fr.group, spinner: fr.spinner, isFront: true, lx: 1.02, lz: 2.60 },
    { group: ml.group, spinner: ml.spinner, isFront: false, lx: -1.02, lz: -1.25 },
    { group: mr.group, spinner: mr.spinner, isFront: false, lx: 1.02, lz: -1.25 },
    { group: rl.group, spinner: rl.spinner, isFront: false, lx: -1.02, lz: -2.55 },
    { group: rr.group, spinner: rr.spinner, isFront: false, lx: 1.02, lz: -2.55 },
  ];

  return {
    group,
    wheels,
    lightBar: { left, right },
    taillightMats,
    bodyMat,
    cabinMat,
    name: 'garbage',
    cockpit: {
      seatLocal: { x: 0.50, y: 2.38, z: 2.86 },
      exteriorHide: [cabUpper, windshield, sideGlassL, sideGlassR],
      interiorGroup: interior.interiorGroup,
      steeringWheel: interior.steeringWheel,
      steerAxis: 'z',
      speedNeedle: interior.speedNeedle,
      rpmNeedle: interior.rpmNeedle,
      shiftLights: interior.shiftLights,
      driverArms: interior.driverArms,
    },
    dims: { width: 2.46, length: 7.55, bodyR: 2.15, rearAxleZ: -2.55, noseZ: 3.72 },
  };
}

/** the van — boxy and tall */
function buildVan(): BuiltCar {
  const group = new THREE.Group();
  const bodyMat = makeCarPaintMat(0xe6e2d8, {
    roughness: 0.4,
    metalness: 0.14,
    bumpMap: getRibbedPanelBumpMap(),
    bumpScale: 0.015,
  });
  const cabinMat = makeGlassMat('#222832', 2);

  // lower shell
  const body = new THREE.Mesh(roundedBox(2.0, 0.85, 4.3, 2, 0.2), bodyMat);
  body.position.y = 0.95;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // tall cabin
  const cabin = new THREE.Mesh(roundedBox(1.9, 0.85, 3.1, 2, 0.16), bodyMat);
  cabin.position.set(0, 1.78, 0.15);
  cabin.castShadow = true;
  group.add(cabin);

  // windshield strip
  const glass = new THREE.Mesh(
    roundedBox(1.72, 0.56, 1.3, 1, 0.1),
    cachedMat('van_windshield', () => makeGlassMat('#222832', 0))
  );
  glass.position.set(0, 1.72, 1.45);
  group.add(glass);

  // dark window bands along the cabin
  const sideBands: THREE.Mesh[] = [];
  for (const sx of [-0.96, 0.96]) {
    sideBands.push(addRectLight(group, cabinMat, sx, 1.78, -0.15, 0.08, 0.5, 2.2));
  }

  // side stripe (teal)
  const stripeMat = cachedMat('van_teal_stripe', () => makeCarPaintMat(0x2e9a8a, { roughness: 0.35 }));
  for (const sx of [-1.02, 1.02]) {
    addRectLight(group, stripeMat, sx, 1.05, 0, 0.07, 0.22, 3.9);
  }

  // headlights / taillights
  const headMat = headlightMat();
  for (const xx of [-0.68, 0.68]) addRectLight(group, headMat, xx, 0.88, 2.13, 0.4, 0.2, 0.14);
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  for (const xx of [-0.7, 0.7]) {
    const tlMat = taillightMat();
    taillightMats.push(tlMat);
    addRectLight(group, tlMat, xx, 0.95, -2.13, 0.4, 0.22, 0.14);
  }

  // wheels
  const fl = makeWheel(-0.85, 1.5, 0.46, 0.36);
  const fr = makeWheel(0.85, 1.5, 0.46, 0.36);
  const rl = makeWheel(-0.85, -1.5, 0.46, 0.36);
  const rr = makeWheel(0.85, -1.5, 0.46, 0.36);
  group.add(fl.group, fr.group, rl.group, rr.group);

  const interior = makeCockpitInterior({
    seatX: 0.42,
    seatY: 1.86,
    seatZ: 0.78,
    dashY: 1.54,
    dashZ: 1.40,
    dashW: 1.78,
    roofY: 2.18,
    roofZ: 1.25,
    pillarTopZ: 1.28,
    pillarBotZ: 1.65,
    wheelR: 0.165,
    wheelTilt: -0.44,
  });
  group.add(interior.interiorGroup);

  const wheels = [
    { group: fl.group, spinner: fl.spinner, isFront: true, lx: -0.85, lz: 1.5 },
    { group: fr.group, spinner: fr.spinner, isFront: true, lx: 0.85, lz: 1.5 },
    { group: rl.group, spinner: rl.spinner, isFront: false, lx: -0.85, lz: -1.5 },
    { group: rr.group, spinner: rr.spinner, isFront: false, lx: 0.85, lz: -1.5 },
  ];

  return {
    group,
    wheels,
    lightBar: null,
    taillightMats,
    bodyMat,
    cabinMat,
    name: 'van',
    cockpit: {
      seatLocal: { x: 0.42, y: 1.86, z: 0.78 },
      exteriorHide: [cabin, glass, ...sideBands],
      interiorGroup: interior.interiorGroup,
      steeringWheel: interior.steeringWheel,
      steerAxis: 'z',
      speedNeedle: interior.speedNeedle,
      rpmNeedle: interior.rpmNeedle,
      shiftLights: interior.shiftLights,
      driverArms: interior.driverArms,
    },
    dims: { width: 2.0, length: 4.3, bodyR: 1.7, rearAxleZ: -1.5, noseZ: 2.1 },
  };
}

/** Procedural side decal map for Italian 118 Emergenza Sanitaria ambulance */
function getAmbulanceSideMap(): THREE.CanvasTexture {
  return getCachedTexture('ambulance_side_118', 512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f6f8fb';
    ctx.fillRect(0, 0, w, h);

    // High-vis safety orange longitudinal stripe with thin dark trim
    ctx.fillStyle = '#ff5a1f';
    ctx.fillRect(0, Math.round(h * 0.56), w, Math.round(h * 0.2));
    ctx.fillStyle = '#d93d08';
    ctx.fillRect(0, Math.round(h * 0.75), w, 6);

    // Emerald & crimson Italian 118 medical cross emblem
    const cx = Math.round(w * 0.24);
    const cy = Math.round(h * 0.31);
    ctx.fillStyle = '#0d8a55';
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 12, cy - 30, 24, 60);
    ctx.fillRect(cx - 30, cy - 12, 60, 24);
    ctx.fillStyle = '#e53935';
    ctx.fillRect(cx - 7, cy - 23, 14, 46);
    ctx.fillRect(cx - 23, cy - 7, 46, 14);

    // Bold "118" & "EMERGENZA SANITARIA · CATANIA"
    ctx.fillStyle = '#153a6e';
    ctx.font = '900 72px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('118', Math.round(w * 0.42), Math.round(h * 0.30));

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText('PRONTO SOCCORSO  ·  CATANIA', Math.round(w * 0.08), Math.round(h * 0.66));
  });
}

/** Procedural rear doors livery with high-visibility red/yellow chevrons */
function getAmbulanceRearMap(): THREE.CanvasTexture {
  return getCachedTexture('ambulance_rear_118', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f5f7fa';
    ctx.fillRect(0, 0, w, h);

    // Lower chevron hazard band
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, Math.round(h * 0.56), w, Math.round(h * 0.44));
    ctx.clip();
    ctx.fillStyle = '#ffd53d';
    ctx.fillRect(0, Math.round(h * 0.56), w, Math.round(h * 0.44));
    ctx.fillStyle = '#e63928';
    for (let i = -4; i < 10; i++) {
      const y0 = Math.round(h * 0.56) + i * 28;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, y0);
      ctx.lineTo(w, y0 + 46);
      ctx.lineTo(w, y0 + 62);
      ctx.lineTo(w * 0.5, y0 + 16);
      ctx.lineTo(0, y0 + 62);
      ctx.lineTo(0, y0 + 46);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Door seam
    ctx.strokeStyle = '#9aa6b5';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 10);
    ctx.lineTo(w * 0.5, h - 10);
    ctx.stroke();

    // "118" upper header
    ctx.fillStyle = '#153a6e';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('118', w * 0.5, Math.round(h * 0.28));
  });
}

/** Italian 118 Pronto Soccorso high-roof rescue ambulance */
function buildAmbulance(): BuiltCar {
  const group = new THREE.Group();
  const bodyMat = makeCarPaintMat(0xf7f9fc, { roughness: 0.28, metalness: 0.16 });
  const cabinMat = makeGlassMat('#1c2735', 2);
  const bumperMat = cachedMat('amb_bumper', () => new THREE.MeshStandardMaterial({ color: 0x262c35, roughness: 0.65, metalness: 0.25 }));
  const stripeMat = cachedMat('amb_orange_stripe', () => makeCarPaintMat(0xff5a1f, { roughness: 0.32, metalness: 0.12 }));
  const sideLiveryMat = cachedMat('amb_side_livery', () => new THREE.MeshStandardMaterial({
    map: getAmbulanceSideMap(),
    roughness: 0.32,
    metalness: 0.12,
  }));
  const rearLiveryMat = cachedMat('amb_rear_livery', () => new THREE.MeshStandardMaterial({
    map: getAmbulanceRearMap(),
    roughness: 0.35,
    metalness: 0.12,
  }));

  // Lower chassis skirt + front & rear bumpers
  const lowerHull = new THREE.Mesh(roundedBox(2.12, 0.86, 4.85, 2, 0.16), bodyMat);
  lowerHull.position.set(0, 0.94, 0.05);
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  group.add(lowerHull);

  const frontBumper = new THREE.Mesh(roundedBox(2.14, 0.30, 0.28, 1, 0.06), bumperMat);
  frontBumper.position.set(0, 0.54, 2.44);
  group.add(frontBumper);

  const rearStep = new THREE.Mesh(roundedBox(2.08, 0.22, 0.34, 1, 0.05), bumperMat);
  rearStep.position.set(0, 0.50, -2.38);
  group.add(rearStep);

  // High-roof rear medical box
  const medicalBox = new THREE.Mesh(
    new THREE.BoxGeometry(2.14, 1.48, 3.15),
    [sideLiveryMat, sideLiveryMat, bodyMat, bumperMat, bodyMat, rearLiveryMat]
  );
  medicalBox.position.set(0, 1.72, -0.74);
  medicalBox.castShadow = true;
  medicalBox.receiveShadow = true;
  group.add(medicalBox);

  // Roof cap & AC medical ventilation unit
  const roofCap = new THREE.Mesh(roundedBox(2.02, 0.18, 4.35, 2, 0.08), bodyMat);
  roofCap.position.set(0, 2.48, -0.18);
  roofCap.castShadow = true;
  group.add(roofCap);

  const acUnit = new THREE.Mesh(roundedBox(1.15, 0.16, 0.95, 1, 0.04), bodyMat);
  acUnit.position.set(0, 2.62, -1.05);
  group.add(acUnit);

  // Forward cab upper shell & angled windshield (hidden in 1st-person)
  const cabUpper = new THREE.Mesh(roundedBox(2.04, 1.02, 1.56, 2, 0.16), bodyMat);
  cabUpper.position.set(0, 1.88, 1.46);
  cabUpper.castShadow = true;
  group.add(cabUpper);

  const windshield = new THREE.Mesh(
    roundedBox(1.84, 0.62, 0.16, 1, 0.05),
    cachedMat('amb_windshield', () => makeGlassMat('#1c2735', 0))
  );
  windshield.position.set(0, 1.88, 2.22);
  windshield.rotation.x = -0.22;
  group.add(windshield);

  const sideCabGlass: THREE.Mesh[] = [];
  for (const sx of [-1.03, 1.03]) {
    sideCabGlass.push(addRectLight(group, cabinMat, sx, 1.88, 1.48, 0.06, 0.54, 1.06));
  }

  // Front orange emergency fascia & black radiator grille
  addRectLight(group, stripeMat, 0, 1.16, 2.46, 1.86, 0.18, 0.08);
  const grilleMat = cachedMat('amb_grille', () => new THREE.MeshStandardMaterial({ color: 0x1a1f26, roughness: 0.5, metalness: 0.4 }));
  addRectLight(group, grilleMat, 0, 0.84, 2.47, 1.24, 0.34, 0.07);

  // Roof blue/white dual strobe lightbar (front + rear amber/blue pods)
  const barBaseMat = cachedMat('amb_bar_base', () => new THREE.MeshStandardMaterial({ color: 0x202733, roughness: 0.4, metalness: 0.5 }));
  const barBase = new THREE.Mesh(roundedBox(1.64, 0.10, 0.34, 1, 0.03), barBaseMat);
  barBase.position.set(0, 2.60, 1.54);
  group.add(barBase);

  const leftStrobeMat = new THREE.MeshStandardMaterial({
    color: 0x2f9bff,
    emissive: 0x1f8fff,
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.1,
  });
  const rightStrobeMat = new THREE.MeshStandardMaterial({
    color: 0x7ad6ff,
    emissive: 0x3eb8ff,
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.1,
  });
  const leftStrobe = new THREE.Mesh(roundedBox(0.68, 0.16, 0.28, 1, 0.04), leftStrobeMat);
  leftStrobe.position.set(-0.42, 2.68, 1.54);
  group.add(leftStrobe);

  const rightStrobe = new THREE.Mesh(roundedBox(0.68, 0.16, 0.28, 1, 0.04), rightStrobeMat);
  rightStrobe.position.set(0.42, 2.68, 1.54);
  group.add(rightStrobe);

  // Rear roof blue corner strobes (linked visually via shared strobe materials)
  for (const sx of [-0.82, 0.82]) {
    const rearPod = new THREE.Mesh(roundedBox(0.24, 0.14, 0.18, 1, 0.04), sx < 0 ? leftStrobeMat : rightStrobeMat);
    rearPod.position.set(sx, 2.58, -2.18);
    group.add(rearPod);
  }

  // Headlights & taillights
  const headMat = headlightMat();
  for (const xx of [-0.74, 0.74]) addRectLight(group, headMat, xx, 0.88, 2.46, 0.42, 0.22, 0.12);
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  for (const xx of [-0.86, 0.86]) {
    const tlMat = taillightMat();
    taillightMats.push(tlMat);
    addRectLight(group, tlMat, xx, 1.05, -2.34, 0.24, 0.42, 0.10);
  }

  // 4 heavy-duty commercial van wheels
  const fl = makeWheel(-0.92, 1.62, 0.46, 0.36);
  const fr = makeWheel(0.92, 1.62, 0.46, 0.36);
  const rl = makeWheel(-0.92, -1.52, 0.46, 0.36);
  const rr = makeWheel(0.92, -1.52, 0.46, 0.36);
  group.add(fl.group, fr.group, rl.group, rr.group);

  const interior = makeCockpitInterior({
    seatX: 0.44,
    seatY: 1.92,
    seatZ: 1.24,
    dashY: 1.60,
    dashZ: 1.88,
    dashW: 1.86,
    roofY: 2.34,
    roofZ: 1.64,
    pillarTopZ: 1.72,
    pillarBotZ: 2.12,
    wheelR: 0.165,
    wheelTilt: -0.44,
  });
  group.add(interior.interiorGroup);

  const wheels = [
    { group: fl.group, spinner: fl.spinner, isFront: true, lx: -0.92, lz: 1.62 },
    { group: fr.group, spinner: fr.spinner, isFront: true, lx: 0.92, lz: 1.62 },
    { group: rl.group, spinner: rl.spinner, isFront: false, lx: -0.92, lz: -1.52 },
    { group: rr.group, spinner: rr.spinner, isFront: false, lx: 0.92, lz: -1.52 },
  ];

  return {
    group,
    wheels,
    lightBar: { left: leftStrobe, right: rightStrobe },
    taillightMats,
    bodyMat,
    cabinMat,
    name: 'ambulance',
    cockpit: {
      seatLocal: { x: 0.44, y: 1.92, z: 1.24 },
      exteriorHide: [cabUpper, windshield, ...sideCabGlass, roofCap, barBase, leftStrobe, rightStrobe],
      interiorGroup: interior.interiorGroup,
      steeringWheel: interior.steeringWheel,
      steerAxis: 'z',
      speedNeedle: interior.speedNeedle,
      rpmNeedle: interior.rpmNeedle,
      shiftLights: interior.shiftLights,
      driverArms: interior.driverArms,
    },
    dims: { width: 2.14, length: 4.9, bodyR: 1.82, rearAxleZ: -1.52, noseZ: 2.42 },
  };
}

/**
 * The motorcycle — detailed composite street-sport bike with ground-pivoted cornering lean,
 * dual forks, engine fins, twin chrome exhausts, mirrors, flyscreen, 1st-person hands on bars,
 * and an articulated 3rd-person seated rider (player outfit or AI commuter).
 */
function buildMotorcycle(): BuiltCar {
  const group = new THREE.Group();
  // Ground-contact lean pivot (y = 0) so wheels stay planted when banking into turns
  const leanGroup = new THREE.Group();
  group.add(leanGroup);

  const bodyMat = makeCarPaintMat(0x282d34, { roughness: 0.32, metalness: 0.56 });
  const cabinMat = cachedMat('moto_seat_leather', () => new THREE.MeshStandardMaterial({
    color: 0x16181d,
    bumpMap: getLeatherBumpMap(),
    bumpScale: 0.025,
    roughness: 0.72,
  }));
  const chromeMat = cachedMat('moto_chrome', () => new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.16, metalness: 0.90 }));
  const engineMat = cachedMat('moto_engine', () => new THREE.MeshStandardMaterial({ color: 0x3a404a, roughness: 0.45, metalness: 0.72 }));
  const carbonMat = cachedMat('moto_carbon', () => new THREE.MeshStandardMaterial({ map: getCarbonFiberMap(), roughness: 0.34, metalness: 0.35 }));
  const tankMat = cachedMat('moto_tank', () => makeCarPaintMat(0xf4b938, { roughness: 0.20, metalness: 0.38 }));
  const shockRedMat = cachedMat('moto_shock_red', () => new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.35, metalness: 0.4 }));
  const flyscreenMat = cachedMat('moto_flyscreen', () => new THREE.MeshStandardMaterial({
    color: 0x121822,
    transparent: true,
    opacity: 0.68,
    roughness: 0.10,
    metalness: 0.35,
  }));
  const mirrorGlassMat = cachedMat('cockpit_mirror_glass', () => new THREE.MeshStandardMaterial({
    color: 0x9ec0d8,
    roughness: 0.08,
    metalness: 0.88,
  }));
  const needleMat = cachedMat('cockpit_needle_mat', () => new THREE.MeshStandardMaterial({
    color: 0xff4632,
    emissive: 0xff3b26,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  }));

  // 1. Main trellis chassis & lower belly fairing
  const frame = new THREE.Mesh(roundedBox(0.24, 0.26, 1.48, 2, 0.07), bodyMat);
  frame.position.set(0, 0.68, 0.08);
  frame.castShadow = true;
  leanGroup.add(frame);

  const bellyPan = new THREE.Mesh(roundedBox(0.28, 0.18, 0.92, 1, 0.06), carbonMat);
  bellyPan.position.set(0, 0.36, 0.22);
  bellyPan.castShadow = true;
  leanGroup.add(bellyPan);

  // Sculpted V-twin engine block + cooling fins + crankcase covers
  const engineBlock = new THREE.Mesh(roundedBox(0.32, 0.36, 0.56, 2, 0.06), engineMat);
  engineBlock.position.set(0, 0.56, 0.20);
  engineBlock.castShadow = true;
  leanGroup.add(engineBlock);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.018, 0.44), chromeMat);
    fin.position.set(0, 0.48 + i * 0.055, 0.22);
    leanGroup.add(fin);
  }
  for (const sx of [-0.18, 0.18]) {
    const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 12), engineMat);
    cover.rotation.z = Math.PI / 2;
    cover.position.set(sx, 0.47, 0.16);
    leanGroup.add(cover);

    // Rider aluminum footpegs
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8), chromeMat);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(sx * 1.45, 0.42, -0.18);
    leanGroup.add(peg);
  }

  // Twin chrome exhaust headers & beveled mufflers
  for (const sx of [-0.20, 0.20]) {
    const header = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.72, 8), chromeMat);
    header.rotation.x = Math.PI / 2 - 0.18;
    header.position.set(sx, 0.40, -0.10);
    leanGroup.add(header);

    const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.74, 10), chromeMat);
    muffler.rotation.x = Math.PI / 2 + 0.18;
    muffler.position.set(sx * 1.08, 0.50, -0.78);
    muffler.castShadow = true;
    leanGroup.add(muffler);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.054, 0.09, 10), bodyMat);
    tip.rotation.x = Math.PI / 2 + 0.18;
    tip.position.set(sx * 1.08, 0.565, -1.14);
    leanGroup.add(tip);
  }

  // Rear swingarm & angled red coil-over rear shocks
  for (const sx of [-0.17, 0.17]) {
    const arm = new THREE.Mesh(roundedBox(0.055, 0.09, 0.86, 1, 0.02), engineMat);
    arm.position.set(sx, 0.46, -0.62);
    leanGroup.add(arm);

    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.44, 8), shockRedMat);
    shock.position.set(sx * 0.92, 0.68, -0.72);
    shock.rotation.x = -0.45;
    leanGroup.add(shock);
  }

  // 2. Sculpted glossy fuel tank + center racing stripe + billet cap + aerodynamic side shrouds
  const tank = new THREE.Mesh(roundedBox(0.38, 0.30, 0.80, 3, 0.13), tankMat);
  tank.position.set(0, 0.90, 0.36);
  tank.castShadow = true;
  leanGroup.add(tank);

  const tankStripe = new THREE.Mesh(roundedBox(0.11, 0.315, 0.72, 1, 0.03), carbonMat);
  tankStripe.position.set(0, 0.905, 0.36);
  leanGroup.add(tankStripe);

  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.026, 12), chromeMat);
  fuelCap.position.set(0, 1.06, 0.42);
  leanGroup.add(fuelCap);

  for (const sx of [-0.21, 0.21]) {
    const shroud = new THREE.Mesh(roundedBox(0.075, 0.28, 0.46, 2, 0.03), tankMat);
    shroud.position.set(sx, 0.78, 0.56);
    shroud.rotation.y = sx > 0 ? -0.18 : 0.18;
    shroud.castShadow = true;
    leanGroup.add(shroud);
  }

  // Two-tier contoured leather saddle (rider + pillion)
  const seat = new THREE.Mesh(roundedBox(0.34, 0.17, 0.62, 2, 0.075), cabinMat);
  seat.position.set(0, 0.92, -0.30);
  seat.castShadow = true;
  leanGroup.add(seat);

  const pillion = new THREE.Mesh(roundedBox(0.28, 0.15, 0.42, 2, 0.065), cabinMat);
  pillion.position.set(0, 0.98, -0.74);
  pillion.rotation.x = 0.10;
  pillion.castShadow = true;
  leanGroup.add(pillion);

  // Tapered sport tail cowl + rear mudguard + LED brake light
  const tail = new THREE.Mesh(roundedBox(0.26, 0.16, 0.62, 2, 0.065), tankMat);
  tail.position.set(0, 0.90, -0.94);
  tail.rotation.x = 0.12;
  tail.castShadow = true;
  leanGroup.add(tail);

  const plateBracket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 0.03), bodyMat);
  plateBracket.position.set(0, 0.72, -1.26);
  plateBracket.rotation.x = -0.38;
  leanGroup.add(plateBracket);

  const taillightMats: THREE.MeshStandardMaterial[] = [];
  const tlMat = taillightMat();
  taillightMats.push(tlMat);
  addRectLight(leanGroup, tlMat, 0, 0.92, -1.26, 0.22, 0.11, 0.10);

  // 3. Front steering assembly (twin telescopic chrome forks, triple-trees, cowl, flyscreen, bars, mirrors, dash)
  const steerGroup = new THREE.Group();
  steerGroup.position.set(0, 0.95, 0.96);

  // Upper & lower triple-tree clamps
  for (const ty of [0.14, -0.06]) {
    const clampPlate = new THREE.Mesh(roundedBox(0.32, 0.04, 0.12, 1, 0.015), bodyMat);
    clampPlate.position.set(0, ty, 0.02);
    steerGroup.add(clampPlate);
  }
  // Twin telescopic chrome front forks
  for (const fx of [-0.135, 0.135]) {
    const upperLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.44, 10), bodyMat);
    upperLeg.position.set(fx, -0.04, 0.04);
    upperLeg.rotation.x = 0.36;
    steerGroup.add(upperLeg);

    const lowerLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.56, 10), chromeMat);
    lowerLeg.position.set(fx, -0.34, 0.15);
    lowerLeg.rotation.x = 0.36;
    steerGroup.add(lowerLeg);
  }

  // Front mudguard hugging front tire
  const frontFender = new THREE.Mesh(roundedBox(0.24, 0.06, 0.54, 2, 0.03), tankMat);
  frontFender.position.set(0, -0.14, 0.16);
  frontFender.rotation.x = 0.25;
  steerGroup.add(frontFender);

  // Sport headlight cowl + twin LED headlights + tinted sport flyscreen
  const headCowl = new THREE.Mesh(roundedBox(0.34, 0.26, 0.32, 2, 0.09), tankMat);
  headCowl.position.set(0, 0.12, 0.22);
  headCowl.castShadow = true;
  steerGroup.add(headCowl);

  const headMat = headlightMat();
  addRectLight(steerGroup, headMat, 0, 0.12, 0.37, 0.28, 0.14, 0.08);

  const flyscreen = new THREE.Mesh(roundedBox(0.32, 0.24, 0.035, 1, 0.015), flyscreenMat);
  flyscreen.position.set(0, 0.32, 0.21);
  flyscreen.rotation.x = -0.52;
  steerGroup.add(flyscreen);

  // Handlebars, rubber grips, brake/clutch levers & twin stalk rear-view mirrors
  const bar = new THREE.Mesh(cachedGeo('moto_bar', () => new THREE.CylinderGeometry(0.026, 0.026, 0.72, 10)), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.22, -0.02);
  steerGroup.add(bar);

  const gripMat = cachedMat('moto_grip', () => new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.88 }));
  for (const sx of [-1, 1] as const) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 10), gripMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(sx * 0.32, 0.22, -0.02);
    steerGroup.add(grip);

    // Brake / clutch lever
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.018), chromeMat);
    lever.position.set(sx * 0.29, 0.21, 0.045);
    lever.rotation.y = sx * 0.14;
    steerGroup.add(lever);

    // Mirror stalk & mirror head
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.19, 6), bodyMat);
    stalk.position.set(sx * 0.28, 0.31, 0.02);
    stalk.rotation.z = -sx * 0.38;
    steerGroup.add(stalk);

    const mHead = new THREE.Mesh(roundedBox(0.13, 0.075, 0.045, 1, 0.02), bodyMat);
    mHead.position.set(sx * 0.34, 0.39, 0.025);
    steerGroup.add(mHead);

    const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.056), mirrorGlassMat);
    mGlass.position.set(sx * 0.34, 0.39, 0.001);
    mGlass.rotation.y = Math.PI;
    steerGroup.add(mGlass);
  }

  // Digital glowing moto dashboard + live speedometer needle
  const motoDash = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.105, 0.06),
    cachedMat('moto_dash_mat', () => {
      const tex = getDashGaugeMap();
      return new THREE.MeshStandardMaterial({ map: tex, emissive: 0x7ac8ff, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.28 });
    }),
  );
  motoDash.position.set(0, 0.28, 0.10);
  motoDash.rotation.x = -0.52;
  steerGroup.add(motoDash);

  const speedNeedle = new THREE.Group();
  speedNeedle.position.set(0.065, 0.285, 0.066);
  speedNeedle.rotation.x = -0.52;
  const motoBlade = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.036, 0.004), needleMat);
  motoBlade.position.y = 0.014;
  speedNeedle.add(motoBlade);
  steerGroup.add(speedNeedle);

  // Target markers on left (+X) & right (-X) handlebar grips for BOTH 1st-person arms AND 3rd-person rider arms
  const { skinMat } = getDriverMaterials();
  const leftGripTarget = new THREE.Object3D();
  leftGripTarget.position.set(0.32, 0.22, -0.05);
  steerGroup.add(leftGripTarget);
  const rightGripTarget = new THREE.Object3D();
  rightGripTarget.position.set(-0.32, 0.22, -0.05);
  steerGroup.add(rightGripTarget);

  // 1st-person hands on grips (shown only in 1st-person)
  const fpGripHands = new THREE.Group();
  const fpLeftHand = makeGrippingHand(1, skinMat);
  fpLeftHand.position.set(0.32, 0.23, -0.02);
  fpLeftHand.rotation.set(-0.4, 0, Math.PI / 2);
  const fpRightHand = makeGrippingHand(-1, skinMat);
  fpRightHand.position.set(-0.32, 0.23, -0.02);
  fpRightHand.rotation.set(-0.4, 0, -Math.PI / 2);
  fpGripHands.add(fpLeftHand, fpRightHand);
  steerGroup.add(fpGripHands);

  // 3rd-person rider hands on grips (shown whenever 3rd-person rider is visible)
  const handlebarHands = new THREE.Group();
  const tpLeftHand = makeGrippingHand(1, skinMat);
  tpLeftHand.position.set(0.32, 0.23, -0.02);
  tpLeftHand.rotation.set(-0.4, 0, Math.PI / 2);
  const tpRightHand = makeGrippingHand(-1, skinMat);
  tpRightHand.position.set(-0.32, 0.23, -0.02);
  tpRightHand.rotation.set(-0.4, 0, -Math.PI / 2);
  handlebarHands.add(tpLeftHand, tpRightHand);
  handlebarHands.visible = false;
  steerGroup.add(handlebarHands);

  leanGroup.add(steerGroup);

  // 4. Wheels (inside leanGroup so bike + tires tilt cleanly around ground contact y = 0)
  const front = makeWheel(0, 1.12, 0.42, 0.24);
  const rear = makeWheel(0, -1.04, 0.45, 0.30);
  leanGroup.add(front.group, rear.group);

  // 5. First-person motorcycle arms rig (visible ONLY in 1st-person!)
  const interiorGroup = new THREE.Group();
  interiorGroup.visible = false;
  const fpLeftShoulder = new THREE.Vector3(0.24, 1.24, -0.10);
  const fpRightShoulder = new THREE.Vector3(-0.24, 1.24, -0.10);
  const fpLeftArm = makeDynamicDriverArm(true);
  fpLeftArm.position.copy(fpLeftShoulder);
  const fpRightArm = makeDynamicDriverArm(false);
  fpRightArm.position.copy(fpRightShoulder);
  interiorGroup.add(fpLeftArm, fpRightArm);
  // Keep fpGripHands synced with interiorGroup via a proxy flag or visibility sync in ArcadeCar
  fpGripHands.visible = false;
  interiorGroup.userData.fpGripHands = fpGripHands;
  leanGroup.add(interiorGroup);

  // 6. Articulated 3rd-person seated rider (visible when ridden by player or AI traffic; hidden when parked or 1st-person)
  const riderRoot = new THREE.Group();
  riderRoot.position.set(0, 0.99, -0.32);
  riderRoot.visible = false;

  const { jacketMat: riderJacketMat, helmetMat: riderHelmetMat } = getSharedRiderMaterials(false);
  const riderDenimMat = cachedMat('rider_denim_mat', () => new THREE.MeshStandardMaterial({ color: 0x2c3d55, roughness: 0.82 }));
  const riderShirtMat = cachedMat('rider_shirt_mat', () => new THREE.MeshStandardMaterial({ color: 0xe6e9ef, roughness: 0.78 }));
  const riderBootMat = cachedMat('rider_boot_mat', () => new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.62 }));
  const riderSoleMat = cachedMat('rider_sole_mat', () => new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.75 }));
  const riderVisorMat = cachedMat('rider_visor_mat', () => new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.08, metalness: 0.85 }));

  // Seated pelvis resting cleanly on the perforated leather saddle
  const pelvis = new THREE.Mesh(roundedBox(0.38, 0.18, 0.28, 2, 0.08), riderDenimMat);
  pelvis.castShadow = true;
  riderRoot.add(pelvis);

  // Articulated forward-leaning torso
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.08, 0.02);
  torsoPivot.rotation.x = 0.36;
  riderRoot.add(torsoPivot);

  const innerTee = new THREE.Mesh(roundedBox(0.36, 0.44, 0.23, 2, 0.07), riderShirtMat);
  innerTee.position.set(0, 0.22, 0.02);
  torsoPivot.add(innerTee);

  const jacketBack = new THREE.Mesh(roundedBox(0.44, 0.46, 0.20, 2, 0.08), riderJacketMat);
  jacketBack.position.set(0, 0.23, -0.04);
  jacketBack.castShadow = true;
  torsoPivot.add(jacketBack);

  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(roundedBox(0.16, 0.44, 0.17, 2, 0.05), riderJacketMat);
    lapel.position.set(side * 0.145, 0.22, 0.055);
    lapel.castShadow = true;
    torsoPivot.add(lapel);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), riderJacketMat);
    shoulder.position.set(side * 0.24, 0.39, 0.01);
    shoulder.castShadow = true;
    torsoPivot.add(shoulder);
  }

  // Shoulder markers in torsoPivot space so arms stay locked between moving torso and turning handlebars!
  const leftShoulderMarker = new THREE.Object3D();
  leftShoulderMarker.position.set(0.24, 0.39, 0.02);
  torsoPivot.add(leftShoulderMarker);
  const rightShoulderMarker = new THREE.Object3D();
  rightShoulderMarker.position.set(-0.24, 0.39, 0.02);
  torsoPivot.add(rightShoulderMarker);

  // Articulated neck & sleek glossy Cataniote sport helmet with dark visor
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.48, 0.02);
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.10, 10), skinMat);
  neck.position.set(0, 0.03, 0);
  headPivot.add(neck);

  const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.195, 18, 14), riderHelmetMat);
  helmetShell.scale.set(0.95, 1.0, 1.08);
  helmetShell.position.set(0, 0.19, 0.01);
  helmetShell.castShadow = true;
  headPivot.add(helmetShell);

  const helmetChin = new THREE.Mesh(roundedBox(0.22, 0.11, 0.18, 2, 0.045), riderHelmetMat);
  helmetChin.position.set(0, 0.095, 0.105);
  helmetChin.castShadow = true;
  headPivot.add(helmetChin);

  const helmetVisor = new THREE.Mesh(new THREE.SphereGeometry(0.198, 16, 10, -Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.30, Math.PI * 0.28), riderVisorMat);
  helmetVisor.scale.set(0.96, 1.0, 1.08);
  helmetVisor.position.set(0, 0.195, 0.022);
  helmetVisor.rotation.y = Math.PI * 0.5; // face +Z
  // Orient sphere cutout cleanly toward +Z (front of helmet)
  helmetVisor.rotation.y = 0;
  headPivot.add(helmetVisor);
  // Add curved front visor shield directly on +Z face so dark glossy visor reads crisply from every angle
  const visorFront = new THREE.Mesh(roundedBox(0.26, 0.105, 0.12, 2, 0.045), riderVisorMat);
  visorFront.position.set(0, 0.195, 0.145);
  headPivot.add(visorFront);
  helmetVisor.visible = false;

  const helmetStripe = new THREE.Mesh(roundedBox(0.055, 0.025, 0.34, 1, 0.01), bodyMat);
  helmetStripe.position.set(0, 0.382, 0.0);
  headPivot.add(helmetStripe);

  // Articulated legs straddling the fuel tank down to the footpegs (left leg lowers to asphalt when stopped!)
  const buildRiderLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.165, -0.02, 0.04);
    riderRoot.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.24, 6, 10), riderDenimMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.34, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), riderDenimMat);
    knee.add(kneeCap);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.058, 0.30, 10), riderDenimMat);
    calf.position.y = -0.17;
    calf.castShadow = true;
    knee.add(calf);

    const boot = new THREE.Mesh(roundedBox(0.11, 0.08, 0.22, 2, 0.03), riderBootMat);
    boot.position.set(0, -0.35, 0.045);
    boot.castShadow = true;
    knee.add(boot);

    const sole = new THREE.Mesh(roundedBox(0.118, 0.032, 0.24, 1, 0.014), riderSoleMat);
    sole.position.set(0, -0.39, 0.045);
    knee.add(sole);

    return { hip, knee };
  };

  const leftLeg = buildRiderLeg(1);
  const rightLeg = buildRiderLeg(-1);
  // Default sporty straddle riding posture
  leftLeg.hip.rotation.set(-0.98, 0, 0.24);
  leftLeg.knee.rotation.set(1.38, 0, -0.12);
  rightLeg.hip.rotation.set(-0.98, 0, -0.24);
  rightLeg.knee.rotation.set(1.38, 0, 0.12);

  // Dynamic 3rd-person rider arms connecting rider shoulders -> handlebar grips (parented to riderRoot)
  const tpLeftArm = makeDynamicDriverArm(true, riderJacketMat);
  const tpRightArm = makeDynamicDriverArm(false, riderJacketMat);
  tpLeftArm.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  tpRightArm.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  riderRoot.add(tpLeftArm, tpRightArm);

  leanGroup.add(riderRoot);

  const wheels = [
    { group: front.group, spinner: front.spinner, isFront: true, lx: 0, lz: 1.12 },
    { group: rear.group, spinner: rear.spinner, isFront: false, lx: 0, lz: -1.04 },
  ];

  return {
    group,
    leanGroup,
    motoRider: {
      root: riderRoot,
      torsoPivot,
      headPivot,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      leftArmPivot: tpLeftArm,
      rightArmPivot: tpRightArm,
      leftShoulderMarker,
      rightShoulderMarker,
      handlebarHands,
      jacketMat: riderJacketMat,
      helmetMat: riderHelmetMat,
    },
    wheels,
    lightBar: null,
    taillightMats,
    bodyMat,
    cabinMat,
    name: 'motorcycle',
    cockpit: {
      seatLocal: { x: 0, y: 1.56, z: -0.02 },
      exteriorHide: [],
      interiorGroup,
      steeringWheel: steerGroup,
      steerAxis: 'y',
      speedNeedle,
      driverArms: {
        leftArmPivot: fpLeftArm,
        rightArmPivot: fpRightArm,
        leftShoulder: fpLeftShoulder,
        rightShoulder: fpRightShoulder,
        leftGripTarget,
        rightGripTarget,
      },
    },
    dims: { width: 1.05, length: 2.5, bodyR: 1.0, rearAxleZ: -1.04, noseZ: 1.2 },
  };
}

let _scooterColorIdx = 0;
const SCOOTER_PALETTE = [
  0xeee7d7, // classic Vespa ivory cream
  0x2c7ec8, // Sicilian Mediterranean azure
  0xc83232, // rosso corsa
  0x6da898, // vintage pistachio mint
  0x343c48, // graphite urbano
  0xe4b23c, // Catania warm gold
];

/**
 * Iconic Italian urban scooter (Vespa / SH style) — step-through floorboard, curved front leg shield,
 * round headlight cowl, rear side panels, commuter top case (bauletto), cornering leanGroup,
 * 1st-person handlebars rig, and articulated 3rd-person upright rider.
 */
function buildScooter(): BuiltCar {
  const group = new THREE.Group();
  const leanGroup = new THREE.Group();
  group.add(leanGroup);

  const paintHex = SCOOTER_PALETTE[_scooterColorIdx++ % SCOOTER_PALETTE.length];
  const bodyMat = makeCarPaintMat(paintHex, { roughness: 0.24, metalness: 0.28 });
  const trimMat = cachedMat('scooter_trim', () => new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.78 }));
  const cabinMat = cachedMat('scooter_seat_leather', () => new THREE.MeshStandardMaterial({
    color: 0x3b2a22,
    bumpMap: getLeatherBumpMap(),
    bumpScale: 0.02,
    roughness: 0.74,
  }));
  const chromeMat = cachedMat('moto_chrome', () => new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.16, metalness: 0.90 }));
  const screenMat = cachedMat('scooter_windscreen', () => new THREE.MeshStandardMaterial({
    color: 0xcfe4f5,
    transparent: true,
    opacity: 0.36,
    roughness: 0.12,
    metalness: 0.2,
  }));
  const mirrorGlassMat = cachedMat('cockpit_mirror_glass', () => new THREE.MeshStandardMaterial({
    color: 0x9ec0d8,
    roughness: 0.08,
    metalness: 0.88,
  }));
  const needleMat = cachedMat('cockpit_needle_mat', () => new THREE.MeshStandardMaterial({
    color: 0xff4632,
    emissive: 0xff3b26,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  }));

  // 1. Step-through flat floorboard + rubber mat + rear sculpted side-cheeks
  const floorboard = new THREE.Mesh(roundedBox(0.46, 0.10, 0.78, 2, 0.03), bodyMat);
  floorboard.position.set(0, 0.34, 0.14);
  floorboard.castShadow = true;
  leanGroup.add(floorboard);

  const floorMat = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.025, 0.62), trimMat);
  floorMat.position.set(0, 0.395, 0.14);
  leanGroup.add(floorMat);

  // Curved front leg shield (Vespa signature silhouette)
  const legShield = new THREE.Mesh(roundedBox(0.50, 0.72, 0.22, 2, 0.07), bodyMat);
  legShield.position.set(0, 0.66, 0.56);
  legShield.rotation.x = -0.18;
  legShield.castShadow = true;
  leanGroup.add(legShield);

  // Front horn tie / chrome nose trim
  const noseTie = new THREE.Mesh(roundedBox(0.11, 0.44, 0.06, 1, 0.02), chromeMat);
  noseTie.position.set(0, 0.68, 0.68);
  noseTie.rotation.x = -0.18;
  leanGroup.add(noseTie);

  // Sculpted rear monocoque cowling / side cheeks
  const rearBody = new THREE.Mesh(roundedBox(0.52, 0.44, 0.92, 3, 0.14), bodyMat);
  rearBody.position.set(0, 0.58, -0.44);
  rearBody.castShadow = true;
  leanGroup.add(rearBody);

  // Contoured long leather scooter saddle
  const seat = new THREE.Mesh(roundedBox(0.40, 0.16, 0.78, 2, 0.07), cabinMat);
  seat.position.set(0, 0.85, -0.36);
  seat.castShadow = true;
  leanGroup.add(seat);

  // Chrome rear rack & urban top case (bauletto)
  const rack = new THREE.Mesh(roundedBox(0.32, 0.04, 0.36, 1, 0.015), chromeMat);
  rack.position.set(0, 0.84, -0.92);
  leanGroup.add(rack);

  const topCase = new THREE.Mesh(roundedBox(0.38, 0.28, 0.34, 2, 0.06), trimMat);
  topCase.position.set(0, 1.00, -0.95);
  topCase.castShadow = true;
  leanGroup.add(topCase);

  const caseAccent = new THREE.Mesh(roundedBox(0.34, 0.08, 0.30, 1, 0.03), bodyMat);
  caseAccent.position.set(0, 1.11, -0.95);
  leanGroup.add(caseAccent);

  // Compact side muffler
  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.54, 8), trimMat);
  muffler.rotation.x = Math.PI / 2 + 0.1;
  muffler.position.set(-0.24, 0.34, -0.62);
  leanGroup.add(muffler);

  // Rear LED taillight
  const taillightMats: THREE.MeshStandardMaterial[] = [];
  const tlMat = taillightMat();
  taillightMats.push(tlMat);
  addRectLight(leanGroup, tlMat, 0, 0.68, -0.92, 0.22, 0.11, 0.08);

  // 2. Front steering column, mudguard, round headlight cowl, windscreen, handlebars & mirrors
  const steerGroup = new THREE.Group();
  steerGroup.position.set(0, 0.96, 0.54);

  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 10), chromeMat);
  fork.position.set(0, -0.34, 0.14);
  fork.rotation.x = 0.24;
  steerGroup.add(fork);

  const frontFender = new THREE.Mesh(roundedBox(0.24, 0.14, 0.44, 2, 0.06), bodyMat);
  frontFender.position.set(0, -0.44, 0.22);
  frontFender.castShadow = true;
  steerGroup.add(frontFender);

  // Rounded handlebar fairing cowl
  const cowl = new THREE.Mesh(roundedBox(0.46, 0.20, 0.26, 2, 0.08), bodyMat);
  cowl.position.set(0, 0.14, 0.08);
  cowl.castShadow = true;
  steerGroup.add(cowl);

  // Round classic Italian headlight with chrome bezel
  const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.05, 14), chromeMat);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.set(0, 0.14, 0.21);
  steerGroup.add(bezel);
  const headMat = headlightMat();
  addRectLight(steerGroup, headMat, 0, 0.14, 0.24, 0.15, 0.15, 0.04);

  // Clear urban windscreen
  const screen = new THREE.Mesh(roundedBox(0.42, 0.34, 0.025, 1, 0.01), screenMat);
  screen.position.set(0, 0.36, 0.14);
  screen.rotation.x = -0.22;
  steerGroup.add(screen);

  // Grips + mirrors
  const gripMat = cachedMat('moto_grip', () => new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.88 }));
  for (const sx of [-1, 1] as const) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 10), gripMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(sx * 0.29, 0.14, 0.02);
    steerGroup.add(grip);

    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 6), chromeMat);
    stalk.position.set(sx * 0.22, 0.29, 0.04);
    stalk.rotation.z = -sx * 0.28;
    steerGroup.add(stalk);

    const mHead = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.025, 12), chromeMat);
    mHead.rotation.x = Math.PI / 2;
    mHead.position.set(sx * 0.26, 0.40, 0.04);
    steerGroup.add(mHead);

    const mGlass = new THREE.Mesh(new THREE.CircleGeometry(0.045, 12), mirrorGlassMat);
    mGlass.position.set(sx * 0.26, 0.40, 0.025);
    mGlass.rotation.y = Math.PI;
    steerGroup.add(mGlass);
  }

  // Compact speedometer gauge & live needle
  const scDash = new THREE.Mesh(
    new THREE.BoxGeometry(0.20, 0.08, 0.05),
    cachedMat('moto_dash_mat', () => {
      const tex = getDashGaugeMap();
      return new THREE.MeshStandardMaterial({ map: tex, emissive: 0x7ac8ff, emissiveMap: tex, emissiveIntensity: 0.9, roughness: 0.28 });
    }),
  );
  scDash.position.set(0, 0.22, 0.06);
  scDash.rotation.x = -0.65;
  steerGroup.add(scDash);

  const speedNeedle = new THREE.Group();
  speedNeedle.position.set(0.04, 0.23, 0.035);
  speedNeedle.rotation.x = -0.65;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.03, 0.004), needleMat);
  blade.position.y = 0.012;
  speedNeedle.add(blade);
  steerGroup.add(speedNeedle);

  const { skinMat } = getDriverMaterials();
  const leftGripTarget = new THREE.Object3D();
  leftGripTarget.position.set(0.29, 0.14, -0.01);
  steerGroup.add(leftGripTarget);
  const rightGripTarget = new THREE.Object3D();
  rightGripTarget.position.set(-0.29, 0.14, -0.01);
  steerGroup.add(rightGripTarget);

  const fpGripHands = new THREE.Group();
  const fpLeftHand = makeGrippingHand(1, skinMat);
  fpLeftHand.position.set(0.29, 0.15, 0.02);
  fpLeftHand.rotation.set(-0.35, 0, Math.PI / 2);
  const fpRightHand = makeGrippingHand(-1, skinMat);
  fpRightHand.position.set(-0.29, 0.15, 0.02);
  fpRightHand.rotation.set(-0.35, 0, -Math.PI / 2);
  fpGripHands.add(fpLeftHand, fpRightHand);
  fpGripHands.visible = false;
  steerGroup.add(fpGripHands);

  const handlebarHands = new THREE.Group();
  const tpLeftHand = makeGrippingHand(1, skinMat);
  tpLeftHand.position.set(0.29, 0.15, 0.02);
  tpLeftHand.rotation.set(-0.35, 0, Math.PI / 2);
  const tpRightHand = makeGrippingHand(-1, skinMat);
  tpRightHand.position.set(-0.29, 0.15, 0.02);
  tpRightHand.rotation.set(-0.35, 0, -Math.PI / 2);
  handlebarHands.add(tpLeftHand, tpRightHand);
  handlebarHands.visible = false;
  steerGroup.add(handlebarHands);

  leanGroup.add(steerGroup);

  // 3. Compact 12" scooter wheels
  const front = makeWheel(0, 0.78, 0.30, 0.18);
  const rear = makeWheel(0, -0.74, 0.30, 0.20);
  leanGroup.add(front.group, rear.group);

  // 4. First-person arms rig
  const interiorGroup = new THREE.Group();
  interiorGroup.visible = false;
  const fpLeftShoulder = new THREE.Vector3(0.22, 1.24, -0.18);
  const fpRightShoulder = new THREE.Vector3(-0.22, 1.24, -0.18);
  const fpLeftArm = makeDynamicDriverArm(true);
  fpLeftArm.position.copy(fpLeftShoulder);
  const fpRightArm = makeDynamicDriverArm(false);
  fpRightArm.position.copy(fpRightShoulder);
  interiorGroup.add(fpLeftArm, fpRightArm);
  interiorGroup.userData.fpGripHands = fpGripHands;
  leanGroup.add(interiorGroup);

  // 5. Articulated 3rd-person upright urban scooter commuter rider
  const riderRoot = new THREE.Group();
  riderRoot.position.set(0, 0.94, -0.26);
  riderRoot.visible = false;

  const { jacketMat: riderJacketMat, helmetMat: riderHelmetMat } = getSharedRiderMaterials(false);
  const riderDenimMat = cachedMat('rider_denim_mat', () => new THREE.MeshStandardMaterial({ color: 0x2c3d55, roughness: 0.82 }));
  const riderBootMat = cachedMat('rider_boot_mat', () => new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.62 }));
  const riderVisorMat = cachedMat('rider_visor_mat', () => new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.08, metalness: 0.85 }));

  const pelvis = new THREE.Mesh(roundedBox(0.36, 0.17, 0.26, 2, 0.07), riderDenimMat);
  pelvis.castShadow = true;
  riderRoot.add(pelvis);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.08, 0.02);
  torsoPivot.rotation.x = 0.14; // relaxed upright Italian scooter posture
  riderRoot.add(torsoPivot);

  const torso = new THREE.Mesh(roundedBox(0.42, 0.46, 0.24, 2, 0.08), riderJacketMat);
  torso.position.set(0, 0.23, 0);
  torso.castShadow = true;
  torsoPivot.add(torso);

  const leftShoulderMarker = new THREE.Object3D();
  leftShoulderMarker.position.set(0.22, 0.39, 0.02);
  torsoPivot.add(leftShoulderMarker);
  const rightShoulderMarker = new THREE.Object3D();
  rightShoulderMarker.position.set(-0.22, 0.39, 0.02);
  torsoPivot.add(rightShoulderMarker);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.48, 0.02);
  torsoPivot.add(headPivot);

  // Open-face jet helmet (classic Cataniote scooter helmet!)
  const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 12), riderHelmetMat);
  helmetShell.scale.set(0.95, 1.0, 1.04);
  helmetShell.position.set(0, 0.18, 0.0);
  helmetShell.castShadow = true;
  headPivot.add(helmetShell);

  const visorFront = new THREE.Mesh(roundedBox(0.24, 0.095, 0.11, 2, 0.04), riderVisorMat);
  visorFront.position.set(0, 0.185, 0.135);
  headPivot.add(visorFront);

  // Legs resting neatly forward on the step-through floorboard
  const buildScooterLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.135, -0.02, 0.06);
    riderRoot.add(hip);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.24, 6, 8), riderDenimMat);
    thigh.position.y = -0.16;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.set(0, -0.32, 0);
    hip.add(knee);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.054, 0.28, 8), riderDenimMat);
    calf.position.y = -0.15;
    knee.add(calf);
    const shoe = new THREE.Mesh(roundedBox(0.10, 0.075, 0.20, 1, 0.025), riderBootMat);
    shoe.position.set(0, -0.32, 0.04);
    knee.add(shoe);
    return { hip, knee };
  };

  const leftLeg = buildScooterLeg(1);
  const rightLeg = buildScooterLeg(-1);
  leftLeg.hip.rotation.set(-1.28, 0, 0.08);
  leftLeg.knee.rotation.set(1.24, 0, -0.04);
  rightLeg.hip.rotation.set(-1.28, 0, -0.08);
  rightLeg.knee.rotation.set(1.24, 0, 0.04);

  const tpLeftArm = makeDynamicDriverArm(true, riderJacketMat);
  const tpRightArm = makeDynamicDriverArm(false, riderJacketMat);
  riderRoot.add(tpLeftArm, tpRightArm);
  leanGroup.add(riderRoot);

  const wheels = [
    { group: front.group, spinner: front.spinner, isFront: true, lx: 0, lz: 0.78 },
    { group: rear.group, spinner: rear.spinner, isFront: false, lx: 0, lz: -0.74 },
  ];

  return {
    group,
    leanGroup,
    motoRider: {
      root: riderRoot,
      torsoPivot,
      headPivot,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      leftArmPivot: tpLeftArm,
      rightArmPivot: tpRightArm,
      leftShoulderMarker,
      rightShoulderMarker,
      handlebarHands,
      jacketMat: riderJacketMat,
      helmetMat: riderHelmetMat,
    },
    wheels,
    lightBar: null,
    taillightMats,
    bodyMat,
    cabinMat,
    name: 'scooter',
    cockpit: {
      seatLocal: { x: 0, y: 1.50, z: -0.10 },
      exteriorHide: [],
      interiorGroup,
      steeringWheel: steerGroup,
      steerAxis: 'y',
      speedNeedle,
      driverArms: {
        leftArmPivot: fpLeftArm,
        rightArmPivot: fpRightArm,
        leftShoulder: fpLeftShoulder,
        rightShoulder: fpRightShoulder,
        leftGripTarget,
        rightGripTarget,
      },
    },
    dims: { width: 0.90, length: 1.96, bodyR: 0.86, rearAxleZ: -0.74, noseZ: 0.94 },
  };
}

function mergeStaticChassisMeshes(
  root: THREE.Group,
  excludeSet: Set<THREE.Object3D>,
): void {
  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();
  const buckets = new Map<string, { mat: THREE.Material; castShadow: boolean; receiveShadow: boolean; meshes: THREE.Mesh[] }>();
  const toCheck: THREE.Mesh[] = [];

  for (let i = 0; i < root.children.length; i++) {
    const child = root.children[i];
    if (excludeSet.has(child)) continue;
    if (child instanceof THREE.Mesh && !Array.isArray(child.material) && child.children.length === 0) {
      toCheck.push(child);
    }
  }

  for (let i = 0; i < toCheck.length; i++) {
    const m = toCheck[i];
    const mat = m.material as THREE.Material;
    const key = `${mat.uuid}|${m.castShadow ? 1 : 0}|${m.receiveShadow ? 1 : 0}`;
    let b = buckets.get(key);
    if (!b) {
      b = { mat, castShadow: m.castShadow, receiveShadow: m.receiveShadow, meshes: [] };
      buckets.set(key, b);
    }
    b.meshes.push(m);
  }

  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;
    const geos: THREE.BufferGeometry[] = [];
    let ok = true;
    for (let i = 0; i < b.meshes.length; i++) {
      const m = b.meshes[i];
      const baseGeo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      // Keep only position, normal, uv so attributes match cleanly across Box/RoundedBox/Cylinder
      for (const attrName of Object.keys(baseGeo.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          baseGeo.deleteAttribute(attrName);
        }
      }
      if (!baseGeo.attributes.uv) {
        const count = baseGeo.attributes.position.count;
        baseGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      if (!baseGeo.attributes.normal) {
        baseGeo.computeVertexNormals();
      }
      const rel = invRoot.clone().multiply(m.matrixWorld);
      baseGeo.applyMatrix4(rel);
      geos.push(baseGeo);
    }
    const merged = ok ? mergeGeometries(geos, false) : null;
    for (let i = 0; i < geos.length; i++) geos[i].dispose();
    if (!merged) continue;
    for (let i = 0; i < b.meshes.length; i++) {
      root.remove(b.meshes[i]);
    }
    const mergedMesh = new THREE.Mesh(merged, b.mat);
    mergedMesh.castShadow = b.castShadow;
    mergedMesh.receiveShadow = b.receiveShadow;
    root.add(mergedMesh);
  }
}

export function buildCar(type: CarType): BuiltCar {
  const car =
    type === 'bus' ? buildBus()
    : type === 'truck' ? buildTruck()
    : type === 'firetruck' ? buildFireTruck()
    : type === 'garbage' ? buildGarbageTruck()
    : type === 'van' ? buildVan()
    : type === 'ambulance' ? buildAmbulance()
    : type === 'motorcycle' ? buildMotorcycle()
    : type === 'scooter' ? buildScooter()
    : buildSedanLike(type);

  // Decouple chassis from wheels on 4/6-wheel vehicles for 3D spring-damper suspension
  if (!car.leanGroup) {
    const wheelSet = new Set<THREE.Object3D>(car.wheels.map((w) => w.group));
    const chassisGroup = new THREE.Group();
    const toMove: THREE.Object3D[] = [];
    for (let i = 0; i < car.group.children.length; i++) {
      const child = car.group.children[i];
      if (!wheelSet.has(child)) toMove.push(child);
    }
    for (let i = 0; i < toMove.length; i++) {
      chassisGroup.add(toMove[i]);
    }
    car.group.add(chassisGroup);
    car.chassisGroup = chassisGroup;
  }

  // Collect taillight meshes so ArcadeCar swaps shared normal/brake/off materials instead of cloning per-car materials
  const normalTailMat = getTaillightMaterial('normal');
  const taillightMeshes: THREE.Mesh[] = [];
  car.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material === normalTailMat) {
      taillightMeshes.push(obj);
    }
  });
  car.taillightMeshes = taillightMeshes;

  // Attach lightweight additive NOS / backfire exhaust flame cones (hidden unless player boosts/shifts)
  const flameTarget = car.chassisGroup ?? car.leanGroup ?? car.group;
  const flameGeo = cachedGeo('car_exhaust_flame_cone', () => {
    const g = new THREE.ConeGeometry(0.11, 0.72, 8, 1, true);
    g.rotateX(-Math.PI / 2); // tip points toward -Z (behind vehicle)
    g.translate(0, 0, -0.36);
    return g;
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38e8ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const exhaustFlames: THREE.Mesh[] = [];
  const isTwoWheel = type === 'motorcycle' || type === 'scooter';
  const flameOffsetsX = isTwoWheel ? [-0.22] : [-car.dims.width * 0.24, car.dims.width * 0.24];
  const flameY = isTwoWheel ? 0.42 : 0.44;
  const flameZ = -car.dims.length * 0.5 - 0.04;
  for (const fx of flameOffsetsX) {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(fx, flameY, flameZ);
    flame.visible = false;
    flameTarget.add(flame);
    exhaustFlames.push(flame);
  }
  car.exhaustFlames = exhaustFlames;

  // Merge static exterior chassis meshes by material (cuts per-car draw calls by ~60%)
  // Skip for GLB-backed vehicles whose fallback procedural shell is swapped cleanly with the GLB rig
  const isGlbBacked =
    type === 'police' ||
    type === 'sports' ||
    type === 'gtr' ||
    type === 'ambulance' ||
    type === 'taxi' ||
    type === 'sedan' ||
    type === 'lambo' ||
    type === 'motorcycle' ||
    type === 'scooter';
  const mergeTarget = car.chassisGroup ?? car.leanGroup;
  if (mergeTarget && !isGlbBacked) {
    const exclude = new Set<THREE.Object3D>();
    for (const o of car.cockpit.exteriorHide) exclude.add(o);
    if (car.cockpit.interiorGroup) exclude.add(car.cockpit.interiorGroup);
    if (car.lightBar) {
      exclude.add(car.lightBar.left);
      exclude.add(car.lightBar.right);
    }
    for (const tm of taillightMeshes) exclude.add(tm);
    for (const fm of exhaustFlames) exclude.add(fm);
    for (const w of car.wheels) exclude.add(w.group);
    if (car.motoRider) exclude.add(car.motoRider.root);
    mergeStaticChassisMeshes(mergeTarget, exclude);
  }

  // Detach hidden 1st-person cockpit interior from the live scene graph until the player actually enters 1st-person mode
  if (car.cockpit?.interiorGroup && car.cockpit.interiorGroup.parent) {
    car.cockpit.interiorGroup.userData.attachParent = car.cockpit.interiorGroup.parent;
    car.cockpit.interiorGroup.parent.remove(car.cockpit.interiorGroup);
  }

  car.group.add(makeBlobShadow(car.dims.width, car.dims.length));
  return car;
}