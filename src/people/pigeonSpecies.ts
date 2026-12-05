import crowMod, { EYE_LOOK as CROW_EYE_LOOK } from 'procedural-animals/species/crow';

export type PigeonMorph = 'rock' | 'white' | 'checkered';

const srgb = (hex: number): [number, number, number] => {
  const c = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  return [c[0] / 255, c[1] / 255, c[2] / 255].map((v) =>
    v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  ) as [number, number, number];
};

const mix3 = (
  a: readonly number[],
  b: readonly number[],
  t: number
): [number, number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0 || 1));
  return t * t * (3 - 2 * t);
};

// Material ids matching procedural-animals coatKit
const MAT_KERATIN = 5;
const MAT_SCALES = 6;
const MAT_FEATHER = 9;

const PALETTE = {
  rockHead: srgb(0x414855),
  rockBody: srgb(0x8a95a5),
  rockBreast: srgb(0x6e7888),
  rockRump: srgb(0xc6cdd6),
  rockBar: srgb(0x232730),
  rockNeckGreen: srgb(0x2d6852),
  rockNeckPurple: srgb(0x6c3d6a),
  rockBill: srgb(0x292b30),
  rockCere: srgb(0xd8d7d3),
  rockLeg: srgb(0xb8555a),

  whiteBody: srgb(0xf2f3f5),
  whiteShade: srgb(0xdfe3e8),
  whiteBill: srgb(0xd9bdb2),
  whiteLeg: srgb(0xc86d72),

  checkHead: srgb(0x2b3038),
  checkBody: srgb(0x6d7583),
  checkSpot: srgb(0x282c34),
  checkLight: srgb(0xa3adbc),
};

const PIGEON_EYE_AMBER = {
  ...CROW_EYE_LOOK,
  iris: {
    inner: srgb(0xe87d1e),
    mid: srgb(0xd45b12),
    hi: srgb(0xf49d37),
    outer: srgb(0x7c2d08),
  },
  lidColor: srgb(0x4a505c),
};

const PIGEON_EYE_PEARL = {
  ...CROW_EYE_LOOK,
  iris: {
    inner: srgb(0x2c1b18),
    mid: srgb(0x4d2a20),
    hi: srgb(0x784434),
    outer: srgb(0x241410),
  },
  lidColor: srgb(0xd8c8c6),
};

const crowWing = crowMod.motion.wing;
const pigeonWing = {
  ...crowWing,
  flap: {
    ...crowWing.flap,
    freq: 5.2,
    amp: 98,
    sweep: 12,
  },
  power: {
    ...crowWing.power,
    freq: 6.1,
    amp: 116,
  },
  glideShare: 0.24,
};

const pigeonMotion = {
  ...crowMod.motion,
  gears: { walk: 0.42, hop: 1.05, fly: 9.8 },
  maxSpeed: 13.5,
  ground: { ...crowMod.motion.ground, maxSpeed: 1.7, turnRate: 5.0 },
  wing: pigeonWing,
  flight: {
    ...crowMod.motion.flight,
    minSpeed: 5.0,
    cruise: 9.8,
    maxSpeed: 13.5,
    bankMax: 58,
    turnRate: 2.8,
  },
};

const pigeonSpecies = {
  ...crowMod,
  id: 'pigeon',
  name: 'Urban Pigeon',
  latin: 'Columba livia',
  variants: [
    { id: 'rock', name: 'Rock pigeon', latin: 'Columba livia' },
    { id: 'white', name: 'White dove', latin: 'Columba livia alba' },
    { id: 'checkered', name: 'Checkered pigeon', latin: 'Columba livia' },
  ],

  variation(R: () => number, o: Record<string, any> = {}) {
    const base = crowMod.variation(R, { ...o, variant: 'american' });
    const morphPool: PigeonMorph[] = ['rock', 'rock', 'checkered', 'white'];
    const morph: PigeonMorph =
      o.variant === 'rock' || o.variant === 'white' || o.variant === 'checkered'
        ? o.variant
        : morphPool[Math.floor(R() * morphPool.length) % morphPool.length];
    const baseScale = typeof o.size === 'number' && Number.isFinite(o.size) ? o.size : 1.15;
    const size = baseScale * (0.96 + R() * 0.08);
    const warps = Array.isArray(base.warps)
      ? base.warps.map((w: any) =>
          w?.type === 'scaleAbout' && Array.isArray(w.c) && w.c[2] > 0.12
            ? { ...w, k: 0.72 }
            : w?.type === 'girth'
              ? { ...w, k: (w.k || 1) * 1.14 }
              : w
        )
      : [];

    return {
      ...base,
      morph,
      variant: morph,
      size,
      wear: Math.min(0.18, base.wear || 0.05),
      gloss: morph === 'white' ? 0.5 : 1.0,
      tailK: 0.82,
      warps,
    };
  },

  coat(ctx: any) {
    const res = crowMod.coat(ctx);
    const { tint, surf } = res;
    const { pos, nrm, weights, rig, nV, params } = ctx;
    const boneNames: string[] = rig.BONES.map((b: any) => b.name || '');
    const morph: PigeonMorph = (params?.morph as PigeonMorph) || 'rock';

    for (let v = 0; v < nV; v++) {
      const mat = tint[v * 4 + 3];
      const bn = boneNames[weights.dominant[v]] || '';
      const px = pos[v * 3];
      const py = pos[v * 3 + 1];
      const pz = pos[v * 3 + 2];
      const ny = nrm[v * 3 + 1];

      let col: [number, number, number] | null = null;
      let gloss = surf[v * 4];
      let irid = surf[v * 4 + 3];

      if (mat === MAT_SCALES) {
        col = morph === 'white' ? PALETTE.whiteLeg : PALETTE.rockLeg;
        gloss = 0.28;
        irid = 0;
      } else if (mat === MAT_KERATIN) {
        const isCere = pz > 0.145 && pz < 0.172 && py > 0.284;
        if (morph === 'white') {
          col = PALETTE.whiteBill;
        } else {
          col = isCere ? PALETTE.rockCere : PALETTE.rockBill;
        }
        gloss = isCere ? 0.22 : 0.48;
        irid = 0;
      } else if (mat === MAT_FEATHER) {
        if (morph === 'white') {
          const dorsal = smoothstep(-0.2, 0.55, ny);
          col = mix3(PALETTE.whiteShade, PALETTE.whiteBody, dorsal);
          gloss = 0.35;
          irid = 0.04;
        } else if (morph === 'checkered') {
          const isHeadNeck = bn === 'head' || bn.startsWith('neck');
          const isWing = /^(humerus|ulna|hand)/.test(bn);
          const isTail = bn === 'tail' || bn.startsWith('rec');
          if (isHeadNeck) {
            const collar = smoothstep(0.20, 0.24, py) * (1 - smoothstep(0.26, 0.29, py));
            const sheen = Math.sin(py * 90 + pz * 70) > 0 ? PALETTE.rockNeckGreen : PALETTE.rockNeckPurple;
            col = mix3(PALETTE.checkHead, sheen, collar * 0.42);
            irid = 0.2 + collar * 0.72;
          } else if (isWing) {
            const checker = Math.sin(px * 95 + pz * 110) * Math.cos(py * 85 - pz * 95);
            col = checker > 0.05 ? PALETTE.checkSpot : mix3(PALETTE.checkBody, PALETTE.checkLight, 0.4);
            irid = 0.08;
          } else if (isTail) {
            const band = pz < -0.15 ? 0.85 : 0.2;
            col = mix3(PALETTE.checkBody, PALETTE.checkSpot, band);
            irid = 0.05;
          } else {
            const dorsal = smoothstep(-0.2, 0.5, ny);
            col = mix3(PALETTE.checkBody, PALETTE.checkLight, dorsal * 0.45);
            irid = 0.1;
          }
          gloss = 0.42;
        } else {
          // Rock pigeon (classic Catania piazza pigeon)
          const isHead = bn === 'head';
          const isNeck = bn.startsWith('neck');
          const isWing = /^(humerus|ulna|hand)/.test(bn);
          const isTail = bn === 'tail' || bn.startsWith('rec');

          if (isHead) {
            col = PALETTE.rockHead;
            irid = 0.12;
          } else if (isNeck) {
            const collar = smoothstep(0.20, 0.235, py) * (1 - smoothstep(0.265, 0.29, py));
            const iridHue = Math.sin(py * 80 + px * 60) > 0 ? PALETTE.rockNeckGreen : PALETTE.rockNeckPurple;
            col = mix3(PALETTE.rockHead, iridHue, collar * 0.48);
            irid = 0.18 + collar * 0.8;
          } else if (isWing) {
            // Two characteristic dark wing bars on the rock dove
            const barA = smoothstep(0.012, 0.0, Math.abs(pz + 0.045));
            const barB = smoothstep(0.012, 0.0, Math.abs(pz + 0.082));
            const barMask = Math.max(barA, barB) * smoothstep(-0.1, 0.3, ny);
            col = mix3(PALETTE.rockBody, PALETTE.rockBar, barMask * 0.9);
            irid = 0.08;
          } else if (isTail) {
            const termBand = smoothstep(-0.145, -0.175, pz);
            col = mix3(PALETTE.rockBreast, PALETTE.rockBar, termBand * 0.9);
            irid = 0.05;
          } else {
            const dorsal = smoothstep(-0.25, 0.55, ny);
            const rumpMask = smoothstep(-0.02, -0.09, pz) * smoothstep(0.05, 0.5, ny);
            const baseBody = mix3(PALETTE.rockBreast, PALETTE.rockBody, dorsal);
            col = mix3(baseBody, PALETTE.rockRump, rumpMask * 0.72);
            irid = 0.08;
          }
          gloss = 0.44;
        }
      }

      if (col) {
        tint[v * 4] = col[0];
        tint[v * 4 + 1] = col[1];
        tint[v * 4 + 2] = col[2];
        surf[v * 4] = gloss;
        surf[v * 4 + 3] = irid;
      }
    }

    return res;
  },

  surfaces(ctx: any) {
    const cards = crowMod.surfaces(ctx);
    const morph: PigeonMorph = (ctx?.params?.morph as PigeonMorph) || 'rock';
    const { nV, tint, surf, pos, nrm } = cards;

    for (let v = 0; v < nV; v++) {
      const along = Number(surf[v * 4 + 3]) || 0;
      const pz = Number(pos[v * 3 + 2]) || 0;
      const ny = Number(nrm[v * 3 + 1]) || 0;
      const isTail = pz < -0.14;
      const top = ny > 0 ? 1 : 0.75;

      let rgb: [number, number, number];
      if (morph === 'white') {
        rgb = ny > 0 ? PALETTE.whiteBody : PALETTE.whiteShade;
      } else if (morph === 'checkered') {
        const darkTip = smoothstep(0.55, 0.85, along);
        const dappled = Math.sin(v * 0.73 + pz * 45) > 0.1 ? 0.55 : 0.15;
        rgb = mix3(PALETTE.checkLight, PALETTE.checkSpot, Math.max(darkTip, dappled));
      } else {
        // Rock pigeon wings: silvery blue-grey inner feathers with dark charcoal outer tips + terminal tail band
        const darkTip = smoothstep(isTail ? 0.62 : 0.52, isTail ? 0.84 : 0.88, along);
        const wingBar = !isTail && along < 0.38 ? 0.3 : 0;
        rgb = mix3(PALETTE.rockBody, PALETTE.rockBar, Math.max(darkTip, wingBar));
      }

      tint[v * 4] = rgb[0] * top;
      tint[v * 4 + 1] = rgb[1] * top;
      tint[v * 4 + 2] = rgb[2] * top;
      surf[v * 4] = morph === 'white' ? 0.35 : 0.42;
      surf[v * 4 + 1] = morph === 'white' ? 0.03 : 0.08;
    }

    return cards;
  },

  eyeSpecs(params: Record<string, any>) {
    const look = params?.morph === 'white' ? PIGEON_EYE_PEARL : PIGEON_EYE_AMBER;
    return crowMod.eyeSpecs(params).map((spec: any) => ({
      ...spec,
      look,
    }));
  },

  motion: pigeonMotion,
  render: {
    markColor: PALETTE.rockBar,
    strandDensity: 850,
    clumpDensity: 1.35,
    shellScale: 1,
    finWidth: 0.28,
    featherEdge: 0.32,
  },
};

export default pigeonSpecies;
