import type { CityBlock } from '../City';
import type { StreetEW, StreetNS } from './villaBellini';
import { CATANIA_GEO_ANCHORS, latLonToWorld } from '../geoProjection';

/**
 * Pure Three.js-free 1:1 Real Catania Giardino / Villa Bellini layout & walkable ground-height model.
 *
 * Mounted directly in 1:1 Pure Geographic North world space on Catania's real Giardino Bellini
 * perimeter (~218 m E–W × 390 m N–S, ~8.5 ha) bounded by:
 *   - East:  Via Etnea (real OSM frontage from Via Pacini to Piazza Roma)
 *   - East-interior underpass: Via Sant'Euplio passing beneath the Cavalcavia Monumentale
 *   - West:  Via Salvatore Tomaselli (flanking the Viale degli Uomini Illustri)
 *   - North: Viale Regina Margherita / Piazza Roma (northern monumental gate)
 *   - South: Via Giovanni Pacini & southern terraced balustrade
 */

/** World-space oriented frame aligned directly with real OSM Via Etnea & Via Tomaselli. */
export const VILLA_BELLINI_FRAME = {
  originX: -286.0,
  originZ: -1000.0,
  /** +11.17° CCW around Y so local -Z follows real Via Etnea NNW toward Piazza Roma. */
  yaw: 0.195,
  cosYaw: Math.cos(0.195),
  sinYaw: Math.sin(0.195),
} as const;

/** Convert Villa Bellini local (lx, lz) into 1:1 Pure Geographic North world (x, z). */
export function villaLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  const { originX, originZ, cosYaw, sinYaw } = VILLA_BELLINI_FRAME;
  return {
    x: originX + lx * cosYaw + lz * sinYaw,
    z: originZ - lx * sinYaw + lz * cosYaw,
  };
}

/** Convert 1:1 Pure Geographic North world (wx, wz) into Villa Bellini local (lx, lz). */
export function villaWorldToLocal(wx: number, wz: number): { x: number; z: number } {
  const { originX, originZ, cosYaw, sinYaw } = VILLA_BELLINI_FRAME;
  const dx = wx - originX;
  const dz = wz - originZ;
  return {
    x: dx * cosYaw - dz * sinYaw,
    z: dx * sinYaw + dz * cosYaw,
  };
}

const PIAZZA_ROMA_WORLD = latLonToWorld(CATANIA_GEO_ANCHORS.roma.lat, CATANIA_GEO_ANCHORS.roma.lon);
const PIAZZA_ROMA_LOCAL = villaWorldToLocal(PIAZZA_ROMA_WORLD.x, PIAZZA_ROMA_WORLD.z);

export const VILLA_BELLINI_LAYOUT = {
  // Local park extents (~218 m E-W × 390 m N-S, real Catania Giardino Bellini footprint)
  cx: 13.0,
  cz: -1.0,
  minX: -96.0,
  maxX: 122.0,
  minZ: -196.0,
  maxZ: 194.0,
  w: 218.0,
  d: 390.0,

  // Perimeter retaining wall & railings
  wallH: 2.2,
  railH: 1.05,

  // 1. East Entrance on real Via Etnea (1932 Monumental Portal + Grand Ceremonial Staircase)
  etneaEntrance: {
    gateX: 120.5,
    stairStartX: 118.0,
    stairEndX: 84.0,
    bridgeDeckY: 4.5,
    cz: 36.0,
    halfW: 16.0,
    portalW: 11.0,
    portalH: 5.8,
  },

  // 2. Via Sant'Euplio depressed urban roadway passing right underneath the Cavalcavia Monumentale
  santEuplio: {
    x: 67.0,
    w: 16.5,
    minX: 58.75,
    maxX: 75.25,
    spanMinZ: -206.0,
    spanMaxZ: 204.0,
    tunnelMinZ: 12.0,
    tunnelMaxZ: 60.0,
    bridgeMinX: 55.0,
    bridgeMaxX: 84.0,
    deckY: 4.5,
    clearanceY: 4.1,
  },

  // 3. West slope descending from Cavalcavia deck (4.5 m) into main Giardino Bellini parterre (1.6 m)
  westRamp: {
    startX: 55.0,
    endX: 32.0,
    cz: 36.0,
    halfW: 14.5,
    topY: 4.5,
    parterreY: 1.6,
  },

  // 4. Lower-Central Parterre: Vasca dei Cigni (Swan Pond) & Busto di Vincenzo Bellini
  parterre: {
    minX: -48.0,
    maxX: 48.0,
    minZ: -64.0,
    maxZ: 96.0,
    baseY: 1.6,
  },
  vascaCigni: {
    x: 20.0,
    z: 36.0,
    rx: 13.5,
    rz: 17.5,
    rimH: 0.72,
    waterH: 0.48,
    baseY: 1.6,
  },
  bustoBellini: {
    x: 10.0,
    z: 8.0,
    baseY: 1.6,
  },

  // 5. Orologio Floreale & "CATANIA · GIARDINO BELLINI" botanical calendar (facing Via Etnea)
  orologioFloreale: {
    x: 98.0,
    z: -48.0,
    radius: 12.0,
    baseY: 2.0,
  },

  // 6. Piazzale Centrale / Piazzale delle Carrozze (grand elliptical limestone plaza)
  piazzaleCentrale: {
    x: -14.0,
    z: -28.0,
    rx: 32.0,
    rz: 38.0,
    baseY: 2.4,
  },

  // 7. Collina Sud (Southern Hill + 1879 Neo-Moorish / Liberty Chiosco della Musica)
  collinaSud: {
    x: -16.0,
    z: 134.0,
    rx: 56.0,
    rz: 44.0,
    topY: 7.4,
    pavilionR: 9.2,
  },

  // 8. Collina Nord — Collina del Salvatore (Northern panoramic hill overlooking Etna)
  collinaNord: {
    x: -20.0,
    z: -124.0,
    rx: 54.0,
    rz: 44.0,
    topY: 8.2,
    belvedereR: 13.5,
  },

  // 9. Viale degli Uomini Illustri (iconic marble-bust promenade along Via Tomaselli)
  vialeUominiIllustri: {
    x: -74.0,
    minZ: -176.0,
    maxZ: 162.0,
    halfW: 11.5,
    baseY: 2.2,
    bustCountPerSide: 10,
  },

  // 10. West Entrance (Via Salvatore Tomaselli) & North Entrance (Piazza Roma / Viale Regina Margherita)
  tomaselliGate: {
    x: -95.0,
    z: -16.0,
    halfW: 7.5,
  },
  northGate: {
    x: 10.0,
    z: -194.5,
    halfW: 14.0,
  },
  piazzaRoma: {
    cx: PIAZZA_ROMA_LOCAL.x,
    cz: PIAZZA_ROMA_LOCAL.z,
    fountainX: PIAZZA_ROMA_LOCAL.x,
    fountainZ: PIAZZA_ROMA_LOCAL.z,
    worldX: PIAZZA_ROMA_WORLD.x,
    worldZ: PIAZZA_ROMA_WORLD.z,
  },
} as const;

/** Exact 4-corner 1:1 world polygon tracing the expanded real Giardino Bellini boundary. */
export const VILLA_BELLINI_POLYGON: readonly [number, number][] = (() => {
  const L = VILLA_BELLINI_LAYOUT;
  const corners = [
    villaLocalToWorld(L.minX, L.minZ),
    villaLocalToWorld(L.maxX, L.minZ),
    villaLocalToWorld(L.maxX, L.maxZ),
    villaLocalToWorld(L.minX, L.maxZ),
  ];
  return corners.map((c) => [Math.round(c.x * 10) / 10, Math.round(c.z * 10) / 10] as [number, number]);
})();

/** Exact 4-corner 1:1 world polygon for the Via Sant'Euplio underpass tunnel / Cavalcavia bridge. */
export const VILLA_SANT_EUPLIO_BRIDGE_POLYGON: readonly [number, number][] = (() => {
  const se = VILLA_BELLINI_LAYOUT.santEuplio;
  const corners = [
    villaLocalToWorld(se.bridgeMinX, se.tunnelMinZ),
    villaLocalToWorld(se.bridgeMaxX, se.tunnelMinZ),
    villaLocalToWorld(se.bridgeMaxX, se.tunnelMaxZ),
    villaLocalToWorld(se.bridgeMinX, se.tunnelMaxZ),
  ];
  return corners.map((c) => [Math.round(c.x * 10) / 10, Math.round(c.z * 10) / 10] as [number, number]);
})();

/** World-space center of the expanded Giardino Bellini park. */
export const VILLA_BELLINI_WORLD_CENTER = villaLocalToWorld(
  VILLA_BELLINI_LAYOUT.cx,
  VILLA_BELLINI_LAYOUT.cz,
);

/**
 * Legacy empty exports kept for backwards-compatibility with City.ts & street builders
 * (Villa Bellini is now mounted directly in 1:1 world space, no longer in the drifted Etnea group).
 */
export const VILLA_BELLINI_NS_STREETS: StreetNS[] = [];
export const VILLA_BELLINI_EW_STREETS: StreetEW[] = [];
export const VILLA_BELLINI_BLOCKS: CityBlock[] = [];

/** Authoritative 1:1 world-space landmark list inside the expanded Giardino Bellini. */
export const VILLA_BELLINI_LANDMARKS: { name: string; x: number; z: number }[] = [
  {
    name: 'Villa Bellini (Ingresso Via Etnea)',
    ...villaLocalToWorld(VILLA_BELLINI_LAYOUT.etneaEntrance.gateX, VILLA_BELLINI_LAYOUT.etneaEntrance.cz),
  },
  {
    name: "Sottopasso Via Sant'Euplio",
    ...villaLocalToWorld(VILLA_BELLINI_LAYOUT.santEuplio.x, VILLA_BELLINI_LAYOUT.etneaEntrance.cz),
  },
  {
    name: 'Vasca dei Cigni · Villa Bellini',
    ...villaLocalToWorld(VILLA_BELLINI_LAYOUT.vascaCigni.x, VILLA_BELLINI_LAYOUT.vascaCigni.z),
  },
  {
    name: 'Orologio Floreale · Villa Bellini',
    ...villaLocalToWorld(VILLA_BELLINI_LAYOUT.orologioFloreale.x, VILLA_BELLINI_LAYOUT.orologioFloreale.z),
  },
  {
    name: 'Piazzale delle Carrozze · Villa Bellini',
    ...villaLocalToWorld(VILLA_BELLINI_LAYOUT.piazzaleCentrale.x, VILLA_BELLINI_LAYOUT.piazzaleCentrale.z),
  },
  {
    name: 'Chiosco della Musica · Collina Sud',
    ...villaLocalToWorld(VILLA_BELLINI_LAYOUT.collinaSud.x, VILLA_BELLINI_LAYOUT.collinaSud.z),
  },
  {
    name: 'Collina del Salvatore · Belvedere Nord',
    ...villaLocalToWorld(VILLA_BELLINI_LAYOUT.collinaNord.x, VILLA_BELLINI_LAYOUT.collinaNord.z),
  },
  {
    name: 'Viale degli Uomini Illustri · Villa Bellini',
    ...villaLocalToWorld(VILLA_BELLINI_LAYOUT.vialeUominiIllustri.x, 0),
  },
  {
    name: 'Piazza Roma (Ingresso Nord Villa Bellini)',
    x: PIAZZA_ROMA_WORLD.x,
    z: PIAZZA_ROMA_WORLD.z,
  },
].map((lm) => ({
  name: lm.name,
  x: Math.round(lm.x * 10) / 10,
  z: Math.round(lm.z * 10) / 10,
}));

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** True when world (wx, wz) lies inside the expanded real Giardino Bellini footprint. */
export function isPointInExpandedVillaBellini(wx: number, wz: number, margin = 0): boolean {
  const local = villaWorldToLocal(wx, wz);
  const L = VILLA_BELLINI_LAYOUT;
  return (
    local.x >= L.minX - margin &&
    local.x <= L.maxX + margin &&
    local.z >= L.minZ - margin &&
    local.z <= L.maxZ + margin
  );
}

/** True when local (lx, lz) lies inside the depressed Via Sant'Euplio urban roadway corridor. */
export function isInViaSantEuplioRoadwayLocal(lx: number, lz: number): boolean {
  const se = VILLA_BELLINI_LAYOUT.santEuplio;
  return lx >= se.minX && lx <= se.maxX && lz >= se.spanMinZ && lz <= se.spanMaxZ;
}

/** True when world (wx, wz) lies inside the depressed Via Sant'Euplio roadway corridor. */
export function isInViaSantEuplioRoadway(wx: number, wz: number): boolean {
  const local = villaWorldToLocal(wx, wz);
  return isInViaSantEuplioRoadwayLocal(local.x, local.z);
}

/**
 * Exact continuous walkable ground height inside the expanded Giardino Bellini (local coordinates).
 * Returns null outside the park footprint so City.ts falls back cleanly to standard street height.
 *
 * Supports dual-level traversal at Via Sant'Euplio:
 *  - On the street/car below (`currentY < 2.2`): returns street elevation `0` under the Cavalcavia bridge.
 *  - On the monumental staircase / Cavalcavia pedestrian bridge (`currentY >= 2.2` or walking from Via Etnea):
 *    returns smooth ramp elevation up to `4.5 m` and down into the central parterre (`1.6 m`),
 *    then smoothly climbs Collina Sud (`7.4 m`) and Collina Nord (`8.2 m`)!
 */
export function villaBelliniGroundHeightLocal(
  lx: number,
  lz: number,
  sidewalkY: number,
  currentY = 0,
): number | null {
  const L = VILLA_BELLINI_LAYOUT;
  if (lx < L.minX - 2 || lx > L.maxX + 2 || lz < L.minZ - 2 || lz > L.maxZ + 2) {
    return null;
  }

  const se = L.santEuplio;
  const ent = L.etneaEntrance;
  const ramp = L.westRamp;

  // 1. Via Sant'Euplio roadway & Cavalcavia Monumentale dual-level bridge
  const inBridgeZ = lz >= se.tunnelMinZ && lz <= se.tunnelMaxZ;
  if (lx >= se.minX && lx <= se.maxX) {
    if (inBridgeZ && currentY >= 2.2) {
      return se.deckY;
    }
    // Lower roadway passing straight underneath the Cavalcavia bridge (and open-cut north/south of it)
    return 0;
  }

  // 2. East Terrace (between Via Sant'Euplio and Via Etnea)
  if (lx > se.maxX) {
    // Grand ceremonial staircase ascending from Via Etnea (sidewalkY) to Cavalcavia deck (4.5 m)
    if (lz >= ent.cz - ent.halfW && lz <= ent.cz + ent.halfW) {
      if (lx >= ent.stairEndX && lx <= ent.stairStartX) {
        const t = (ent.stairStartX - lx) / (ent.stairStartX - ent.stairEndX);
        return sidewalkY + smoothstep(0, 1, t) * (ent.bridgeDeckY - sidewalkY);
      }
      if (lx < ent.stairEndX) {
        return ent.bridgeDeckY;
      }
      return sidewalkY;
    }

    // Gentle east garden terraces (Orologio Floreale + palm slopes flanking the entrance)
    const distFromEtnea = Math.max(0, L.maxX - lx);
    const terraceRise = smoothstep(2, 34, distFromEtnea) * 1.9;
    // Blend smoothly into staircase side shoulders
    const stairShoulder = 1 - smoothstep(ent.halfW, ent.halfW + 14, Math.abs(lz - ent.cz));
    const stairBlend = smoothstep(ent.stairStartX, ent.stairEndX, lx) * (ent.bridgeDeckY - sidewalkY - terraceRise);
    return sidewalkY + terraceRise + stairShoulder * Math.max(0, stairBlend) * 0.65;
  }

  // 3. Main Western Giardino Bellini (west of Via Sant'Euplio all the way to Via Tomaselli)
  // Smooth outer edge feathering near Via Tomaselli, Viale Regina Margherita & Via Pacini gates
  const edgeW = smoothstep(L.minX, L.minX + 14, lx);
  const edgeN = smoothstep(L.minZ, L.minZ + 18, lz);
  const edgeS = smoothstep(L.maxZ, L.maxZ - 16, lz);
  const edgeE = smoothstep(se.minX, se.minX - 10, lx);
  const interiorFactor = Math.min(edgeW, edgeN, edgeS, edgeE);

  let y = sidewalkY + (L.parterre.baseY - sidewalkY) * smoothstep(0, 1, interiorFactor);

  // West descent ramp from Cavalcavia bridge (4.5 m) down into the Swan Pond parterre (1.6 m)
  if (lx >= ramp.endX && lx <= ramp.startX && Math.abs(lz - ramp.cz) <= ramp.halfW + 6) {
    const zBlend = 1 - smoothstep(ramp.halfW - 2, ramp.halfW + 6, Math.abs(lz - ramp.cz));
    const t = (lx - ramp.endX) / (ramp.startX - ramp.endX);
    const rampY = ramp.parterreY + smoothstep(0, 1, t) * (ramp.topY - ramp.parterreY);
    y = Math.max(y, y + (rampY - y) * zBlend);
  } else if (lx > ramp.startX && inBridgeZ) {
    y = Math.max(y, se.deckY);
  }

  // Piazzale Centrale gentle plateau (+0.8 m above parterre)
  const pc = L.piazzaleCentrale;
  const pcDist = Math.hypot((lx - pc.x) / (pc.rx * 1.25), (lz - pc.z) / (pc.rz * 1.25));
  if (pcDist < 1) {
    const pcLift = (1 - smoothstep(0.55, 1.0, pcDist)) * (pc.baseY - L.parterre.baseY);
    y = Math.max(y, L.parterre.baseY + pcLift);
  }

  // Collina Sud (Chiosco della Musica hill, rising smoothly to 7.4 m with flat crown plateau)
  const cs = L.collinaSud;
  const csDist = Math.hypot((lx - cs.x) / cs.rx, (lz - cs.z) / cs.rz);
  if (csDist < 1) {
    const hillProfile = 1 - smoothstep(0.24, 1.0, csDist);
    const hillY = L.parterre.baseY + hillProfile * (cs.topY - L.parterre.baseY);
    y = Math.max(y, hillY);
  }

  // Collina Nord (Collina del Salvatore Belvedere, rising smoothly to 8.2 m with flat crown)
  const cn = L.collinaNord;
  const cnDist = Math.hypot((lx - cn.x) / cn.rx, (lz - cn.z) / cn.rz);
  if (cnDist < 1) {
    const hillProfile = 1 - smoothstep(0.26, 1.0, cnDist);
    const hillY = L.parterre.baseY + hillProfile * (cn.topY - L.parterre.baseY);
    y = Math.max(y, hillY);
  }

  // Viale degli Uomini Illustri gently elevated promenade along the western flank
  const vi = L.vialeUominiIllustri;
  if (lz >= vi.minZ && lz <= vi.maxZ && Math.abs(lx - vi.x) <= vi.halfW + 8) {
    const vBlend = 1 - smoothstep(vi.halfW, vi.halfW + 8, Math.abs(lx - vi.x));
    const vY = sidewalkY + (vi.baseY - sidewalkY) * smoothstep(L.minZ, L.minZ + 18, lz) * smoothstep(L.maxZ, L.maxZ - 18, lz);
    y = Math.max(y, y + (vY - y) * vBlend * 0.5);
  }

  // Smooth grade down to exact sidewalk level right at North Gate (Piazza Roma) & West Gate (Via Tomaselli)
  const ng = L.northGate;
  if (lz < L.minZ + 22 && Math.abs(lx - ng.x) <= ng.halfW + 8) {
    const t = smoothstep(L.minZ, L.minZ + 22, lz);
    y = sidewalkY + (y - sidewalkY) * t;
  }
  const tg = L.tomaselliGate;
  if (lx < L.minX + 18 && Math.abs(lz - tg.z) <= tg.halfW + 6) {
    const t = smoothstep(L.minX, L.minX + 18, lx);
    y = sidewalkY + (y - sidewalkY) * t;
  }

  return y;
}

/** World-space walkable ground height inside the expanded Giardino Bellini. */
export function villaBelliniGroundHeight(
  wx: number,
  wz: number,
  sidewalkY: number,
  currentY = 0,
): number | null {
  const local = villaWorldToLocal(wx, wz);
  return villaBelliniGroundHeightLocal(local.x, local.z, sidewalkY, currentY);
}

/** Contextual Catania toponymy inside the expanded Giardino Bellini. */
export function villaBelliniLocationName(wx: number, wz: number, currentY = 0): string | null {
  const local = villaWorldToLocal(wx, wz);
  const L = VILLA_BELLINI_LAYOUT;

  // Piazza Roma just outside the north gate
  if (Math.hypot(wx - L.piazzaRoma.worldX, wz - L.piazzaRoma.worldZ) <= 38) {
    return 'Piazza Roma (Ingresso Nord Villa Bellini)';
  }

  if (local.x < L.minX - 2 || local.x > L.maxX + 2 || local.z < L.minZ - 2 || local.z > L.maxZ + 2) {
    return null;
  }

  const se = L.santEuplio;
  if (local.x >= se.minX && local.x <= se.maxX) {
    if (local.z >= se.tunnelMinZ && local.z <= se.tunnelMaxZ && currentY >= 2.2) {
      return "Cavalcavia Monumentale · Villa Bellini (su Via Sant'Euplio)";
    }
    return "Via Sant'Euplio · Sottopasso Villa Bellini";
  }

  if (local.x > se.maxX) {
    if (Math.abs(local.z - L.etneaEntrance.cz) <= L.etneaEntrance.halfW + 4) {
      return 'Villa Bellini · Scalinata Monumentale Via Etnea';
    }
    if (Math.hypot(local.x - L.orologioFloreale.x, local.z - L.orologioFloreale.z) <= L.orologioFloreale.radius + 14) {
      return 'Orologio Floreale · Giardino Bellini';
    }
    return 'Giardino Bellini · Terrazza Via Etnea';
  }

  if (Math.hypot((local.x - L.collinaSud.x) / L.collinaSud.rx, (local.z - L.collinaSud.z) / L.collinaSud.rz) <= 0.85) {
    return 'Chiosco della Musica · Collina Sud (Villa Bellini)';
  }
  if (Math.hypot((local.x - L.collinaNord.x) / L.collinaNord.rx, (local.z - L.collinaNord.z) / L.collinaNord.rz) <= 0.85) {
    return 'Collina del Salvatore · Belvedere Nord (Villa Bellini)';
  }
  if (Math.hypot(local.x - L.vascaCigni.x, local.z - L.vascaCigni.z) <= 24) {
    return 'Vasca dei Cigni · Giardino Bellini';
  }
  if (Math.hypot((local.x - L.piazzaleCentrale.x) / L.piazzaleCentrale.rx, (local.z - L.piazzaleCentrale.z) / L.piazzaleCentrale.rz) <= 1.0) {
    return 'Piazzale delle Carrozze · Giardino Bellini';
  }
  if (Math.abs(local.x - L.vialeUominiIllustri.x) <= L.vialeUominiIllustri.halfW + 6) {
    return 'Viale degli Uomini Illustri · Giardino Bellini';
  }

  return 'Giardino Bellini (Villa Bellini)';
}
