import * as THREE from 'three';
import {
  makeAsphaltTexture,
  makeGrassTexture,
  makeLavaStoneTexture,
  makePlazaTexture,
} from '../Textures';

export interface LungomareMaterials {
  asphalt: THREE.MeshStandardMaterial;
  laneWhite: THREE.MeshStandardMaterial;
  cycleTerracotta: THREE.MeshStandardMaterial;
  lavaBasalt: THREE.MeshStandardMaterial;
  lavaDark: THREE.MeshStandardMaterial;
  volcanicSand: THREE.MeshStandardMaterial;
  travertine: THREE.MeshStandardMaterial;
  limestone: THREE.MeshStandardMaterial;
  concreteCurb: THREE.MeshStandardMaterial;
  concreteWall: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  hedge: THREE.MeshStandardMaterial;
  pineCrown: THREE.MeshStandardMaterial;
  pineTrunk: THREE.MeshStandardMaterial;
  woodDeck: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  terracottaRoof: THREE.MeshStandardMaterial;
  brickIndustrial: THREE.MeshStandardMaterial;
  corrugatedRoof: THREE.MeshStandardMaterial;
  ballast: THREE.MeshStandardMaterial;
  railSteel: THREE.MeshStandardMaterial;
  cortenVela: THREE.MeshStandardMaterial;
  sportCourtRed: THREE.MeshStandardMaterial;
  ironRail: THREE.MeshStandardMaterial;
  steelLadder: THREE.MeshStandardMaterial;
  bronze: THREE.MeshStandardMaterial;
  glassShop: THREE.MeshStandardMaterial;
  fountainWater: THREE.MeshStandardMaterial;
  lampGlow: THREE.MeshStandardMaterial;
  beaconRed: THREE.MeshStandardMaterial;
  beaconWhite: THREE.MeshStandardMaterial;
  stuccoPastels: THREE.MeshStandardMaterial[];
  umbrellaStripes: THREE.MeshStandardMaterial[];
  poseidoneMural: THREE.MeshStandardMaterial;
  chioscoAwning: THREE.MeshStandardMaterial;
  monumentoConcrete: THREE.MeshStandardMaterial;
  safetyOrange: THREE.MeshStandardMaterial;
}

function makeWoodPlankTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#9f754d';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    const shade = 148 + ((y * 13) % 24) - 12;
    g.fillStyle = `rgb(${shade + 18}, ${shade - 16}, ${shade - 52})`;
    g.fillRect(0, y, 256, 14);
    g.fillStyle = 'rgba(42, 26, 14, 0.55)';
    g.fillRect(0, y + 14, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 6);
  return tex;
}

function makeVolcanicSandTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#242529';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137 + Math.floor(i / 256) * 29) % 256;
    const v = 26 + (i % 34);
    g.fillStyle = `rgb(${v},${v},${v + 3})`;
    g.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 10);
  return tex;
}

function makeBallastTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#404247';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const x = (i * 61) % 256;
    const y = (i * 113 + Math.floor(i / 256) * 37) % 256;
    const v = 46 + (i % 40);
    g.fillStyle = `rgb(${v + 4},${v + 2},${v})`;
    g.fillRect(x, y, 3, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

function makeCorrugatedRoofTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#9aa1a7';
  g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(x, 0, 3, 256);
    g.fillStyle = 'rgba(35,40,46,0.28)';
    g.fillRect(x + 4, 0, 3, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  return tex;
}

/** Stylized Poseidone sea-god mural inspired by San Giovanni Li Cuti's famous harbor wall art. */
function makePoseidoneMuralTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, '#103556');
  grad.addColorStop(0.55, '#1d6b8f');
  grad.addColorStop(1, '#2691a6');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 192);

  // Stylized sea waves
  g.strokeStyle = 'rgba(225, 244, 255, 0.55)';
  g.lineWidth = 4;
  for (let row = 0; row < 4; row++) {
    g.beginPath();
    const by = 128 + row * 16;
    for (let x = 0; x <= 512; x += 24) {
      g.lineTo(x, by + Math.sin(x * 0.05 + row) * 7);
    }
    g.stroke();
  }

  // Abstract golden trident & maritime sunburst
  g.strokeStyle = '#f2c14e';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(256, 165);
  g.lineTo(256, 42);
  g.moveTo(222, 84);
  g.quadraticCurveTo(222, 106, 256, 106);
  g.quadraticCurveTo(290, 106, 290, 84);
  g.moveTo(222, 84);
  g.lineTo(222, 54);
  g.moveTo(290, 84);
  g.lineTo(290, 54);
  g.stroke();

  g.fillStyle = 'rgba(246, 240, 224, 0.9)';
  g.font = '700 22px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText('SAN GIOVANNI LI CUTI', 256, 32);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Shared PBR material library reused across every modular Lungomare zone
 * (Piazza Europa, Deposito Locomotive, San Giovanni Li Cuti, Viale Ruggero di Lauria, Piazza Nettuno,
 * Solarium, Porticciolo di Ognina, Scogliera Nord) to keep draw calls and memory crisp.
 */
export function createLungomareMaterials(): LungomareMaterials {
  const asphaltTex = makeAsphaltTexture().clone();
  asphaltTex.needsUpdate = true;
  asphaltTex.repeat.set(1.2, 65);

  const lavaTex = makeLavaStoneTexture().clone();
  lavaTex.needsUpdate = true;
  lavaTex.repeat.set(4, 34);

  const travTex = makePlazaTexture().clone();
  travTex.needsUpdate = true;
  travTex.repeat.set(3, 3);

  const grassTex = makeGrassTexture().clone();
  grassTex.needsUpdate = true;
  grassTex.repeat.set(3, 3);

  const woodTex = makeWoodPlankTexture();
  const sandTex = makeVolcanicSandTexture();
  const ballastTex = makeBallastTexture();
  const corrugatedTex = makeCorrugatedRoofTexture();
  const muralTex = makePoseidoneMuralTexture();

  const stuccoHexes = [
    0xeedec5, // warm Sicilian cream
    0xe6c39c, // sandy ochre
    0xdba286, // sun-baked terracotta rose
    0xc8dbe3, // pale maritime azure
    0xe8d9b8, // Catania limestone honey
    0xd8c6b2, // weathered stone
  ];

  const umbrellaHexes = [0x1b6ea8, 0xd95f3c, 0xf2b73b, 0x228b7b];

  return {
    asphalt: new THREE.MeshStandardMaterial({ map: asphaltTex, color: 0xffffff, roughness: 0.94, metalness: 0.02 }),
    laneWhite: new THREE.MeshStandardMaterial({ color: 0xebe7dc, roughness: 0.8 }),
    cycleTerracotta: new THREE.MeshStandardMaterial({ color: 0xa64935, roughness: 0.86, metalness: 0.02 }),
    lavaBasalt: new THREE.MeshStandardMaterial({ map: lavaTex, color: 0xffffff, roughness: 0.9, metalness: 0.03 }),
    lavaDark: new THREE.MeshStandardMaterial({ color: 0x2a2c32, roughness: 0.96, metalness: 0.03 }),
    volcanicSand: new THREE.MeshStandardMaterial({ map: sandTex, color: 0xffffff, roughness: 0.98, metalness: 0.01 }),
    travertine: new THREE.MeshStandardMaterial({ map: travTex, color: 0xffffff, roughness: 0.82, metalness: 0.02 }),
    limestone: new THREE.MeshStandardMaterial({ color: 0xe6dac5, roughness: 0.84, metalness: 0.02 }),
    concreteCurb: new THREE.MeshStandardMaterial({ color: 0x77767b, roughness: 0.88 }),
    concreteWall: new THREE.MeshStandardMaterial({ color: 0x90908b, roughness: 0.87, metalness: 0.03 }),
    grass: new THREE.MeshStandardMaterial({ map: grassTex, color: 0xffffff, roughness: 0.94 }),
    hedge: new THREE.MeshStandardMaterial({ color: 0x2f6338, roughness: 0.9 }),
    pineCrown: new THREE.MeshStandardMaterial({ color: 0x295630, roughness: 0.91 }),
    pineTrunk: new THREE.MeshStandardMaterial({ color: 0x5c4230, roughness: 0.95 }),
    woodDeck: new THREE.MeshStandardMaterial({ map: woodTex, color: 0xffffff, roughness: 0.84, metalness: 0.02 }),
    woodDark: new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.9 }),
    terracottaRoof: new THREE.MeshStandardMaterial({ color: 0xa8553a, roughness: 0.86 }),
    brickIndustrial: new THREE.MeshStandardMaterial({ color: 0xc29876, roughness: 0.89, metalness: 0.02 }),
    corrugatedRoof: new THREE.MeshStandardMaterial({ map: corrugatedTex, color: 0xd0d4d8, roughness: 0.56, metalness: 0.36 }),
    ballast: new THREE.MeshStandardMaterial({ map: ballastTex, color: 0xffffff, roughness: 0.96, metalness: 0.02 }),
    railSteel: new THREE.MeshStandardMaterial({ color: 0x747b84, roughness: 0.32, metalness: 0.72 }),
    cortenVela: new THREE.MeshStandardMaterial({ color: 0x4b352c, roughness: 0.44, metalness: 0.58 }),
    sportCourtRed: new THREE.MeshStandardMaterial({ color: 0xa74238, roughness: 0.86 }),
    ironRail: new THREE.MeshStandardMaterial({ color: 0x242830, roughness: 0.48, metalness: 0.24 }),
    steelLadder: new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.28, metalness: 0.25 }),
    bronze: new THREE.MeshStandardMaterial({ color: 0x6f5b3e, roughness: 0.42, metalness: 0.25 }),
    glassShop: new THREE.MeshStandardMaterial({
      color: 0x8eb8d0,
      roughness: 0.18,
      metalness: 0.22,
      emissive: 0x4b3b24,
      emissiveIntensity: 0.35,
    }),
    fountainWater: new THREE.MeshStandardMaterial({
      color: 0x4fa6c4,
      roughness: 0.14,
      metalness: 0.18,
      transparent: true,
      opacity: 0.84,
    }),
    lampGlow: new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xffd084,
      emissiveIntensity: 1.55,
      roughness: 0.25,
    }),
    beaconRed: new THREE.MeshStandardMaterial({
      color: 0xd93829,
      emissive: 0xff4530,
      emissiveIntensity: 1.4,
      roughness: 0.3,
    }),
    beaconWhite: new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.55 }),
    stuccoPastels: stuccoHexes.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.88 })),
    umbrellaStripes: umbrellaHexes.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 })),
    poseidoneMural: new THREE.MeshStandardMaterial({ map: muralTex, color: 0xffffff, roughness: 0.85 }),
    chioscoAwning: new THREE.MeshStandardMaterial({ color: 0x1e5c82, roughness: 0.75 }),
    monumentoConcrete: new THREE.MeshStandardMaterial({ color: 0xdad4c8, roughness: 0.82, metalness: 0.04 }),
    safetyOrange: new THREE.MeshStandardMaterial({ color: 0xe05428, roughness: 0.74, metalness: 0.05 }),
  };
}
