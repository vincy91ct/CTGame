import { STRUCTURE_BY_ID, worldToSpecLocal } from '../cataniaRegistry';
import { pointInOBB } from '../orientedFrame';

/**
 * Pure Three.js-free 1:1 Centro Storico Monumentale layout, ground heights,
 * toponymy & teleport coordinates:
 *   - Via Crociferi (Arco San Benedetto, San Benedetto, S.F. Borgia, San Giuliano, San Camillo, Villa Cerami)
 *   - Via Vittorio Emanuele II (P. S. Francesco d'Assisi, Palazzo Valle, San Placido, Platamone, Biscari, Cutelli)
 *   - Via Giuseppe Garibaldi & Piazza Mazzini (4 walkable Doric porticos)
 *   - Piazza Vincenzo Bellini (Piazza Teatro Massimo flanking palazzi)
 */

export const CENTRO_STORICO_TELEPORTS = {
  viaCrociferi: { x: -199.0, z: -228.0 },
  arcoSanBenedetto: { x: -200.5, z: -138.0 },
  sanGiuliano: { x: -197.0, z: -238.0 },
  villaCerami: { x: -194.5, z: -440.0 },
  piazzaSanFrancescoAssisi: { x: -214.0, z: -64.0 },
  piazzaSanPlacido: { x: 227.5, z: -76.0 },
  palazzoBiscari: { x: 198.0, z: -38.0 },
  convittoCutelli: { x: 454.0, z: -132.0 },
  piazzaMazzini: { x: -290.7, z: 62.8 },
  piazzaBelliniEast: { x: 331.5, z: -245.5 },
} as const;

export function centroStoricoGroundHeight(x: number, z: number, _sidewalk = 0.24): number | null {
  // 1. Passable Arco di San Benedetto roadway beneath the bridge
  const arco = STRUCTURE_BY_ID.arco_san_benedetto;
  if (pointInOBB(x, z, arco.obb, 1.5)) {
    return 0.068;
  }

  // 2. Via Crociferi basolato pedestrian corridor (z = -465 .. -85)
  if (z >= -465 && z <= -85) {
    const t = Math.max(0, Math.min(1, (-z - 85) / 380));
    const roadX = -201.8 + t * 8.0;
    if (Math.abs(x - roadX) <= 4.4) {
      return 0.068;
    }
  }

  // 3. Villa Cerami forecourt & staircase apron (passable entrance)
  const cerami = STRUCTURE_BY_ID.villa_cerami_crociferi;
  if (pointInOBB(x, z, cerami.obb, 0)) {
    const { lz } = worldToSpecLocal(x, z, cerami);
    return lz > 6 ? 0.16 : 0.34;
  }

  // 4. Piazza Mazzini open plaza & 4 walkable corner Doric portico floors
  const mazzini = STRUCTURE_BY_ID.piazza_mazzini;
  if (pointInOBB(x, z, mazzini.obb, 0.5)) {
    const { lx, lz } = worldToSpecLocal(x, z, mazzini);
    if (Math.abs(lz) <= 5.2 || Math.abs(lx) <= 4.5) {
      return 0.066; // Via Garibaldi & cross-street straight through
    }
    if (Math.abs(lx) >= 13.5 && Math.abs(lz) >= 10.5) {
      return 0.24; // Walkable Doric corner portico floor
    }
    return 0.10;
  }

  // 5. Piazza San Francesco d'Assisi & Piazza San Placido stone paving
  if (Math.hypot(x - -215, z - -65) <= 22) {
    return 0.08;
  }
  if (x >= 216 && x <= 238 && z >= -98 && z <= -54) {
    return 0.08;
  }

  // 6. Piazza Vincenzo Bellini circular esplanade east of Teatro Massimo
  if (Math.hypot(x - 331.5, z - -245.5) <= 20) {
    return 0.12;
  }

  return null;
}

export function centroStoricoLocationName(x: number, z: number): string | null {
  const arco = STRUCTURE_BY_ID.arco_san_benedetto;
  if (pointInOBB(x, z, arco.obb, 2.0)) {
    return 'Arco di San Benedetto · Via Crociferi';
  }
  const cerami = STRUCTURE_BY_ID.villa_cerami_crociferi;
  if (pointInOBB(x, z, cerami.obb, 2.0)) {
    return 'Villa Cerami · Via Crociferi';
  }
  if (z >= -455 && z <= -92) {
    const t = Math.max(0, Math.min(1, (-z - 92) / 363));
    const roadX = -201.8 + t * 8.0;
    if (Math.abs(x - roadX) <= 7.5) {
      if (z < -215 && z > -265) return 'Via Crociferi · Chiesa di San Giuliano';
      if (z < -150 && z > -205) return 'Via Crociferi · Badia di San Benedetto';
      if (z < -335 && z > -385) return 'Via Crociferi · Chiesa di San Camillo';
      return 'Via Crociferi (Patrimonio UNESCO)';
    }
  }

  const mazzini = STRUCTURE_BY_ID.piazza_mazzini;
  if (pointInOBB(x, z, mazzini.obb, 1.5)) {
    return 'Piazza Mazzini · Via Giuseppe Garibaldi';
  }

  if (Math.hypot(x - -215, z - -65) <= 24) {
    return "Piazza San Francesco d'Assisi · Via Vittorio Emanuele II";
  }
  if (x >= 216 && x <= 242 && z >= -98 && z <= -54) {
    return 'Piazza San Placido · Palazzo Platamone';
  }
  if (pointInOBB(x, z, STRUCTURE_BY_ID.palazzo_biscari.obb, 4.0)) {
    return 'Palazzo Biscari · Mura di Carlo V';
  }
  if (pointInOBB(x, z, STRUCTURE_BY_ID.convitto_cutelli.obb, 4.0)) {
    return 'Convitto Nazionale Mario Cutelli · Via Vittorio Emanuele II';
  }
  if (Math.hypot(x - 331.5, z - -245.5) <= 23) {
    return 'Piazza Vincenzo Bellini (Piazza Teatro Massimo)';
  }

  return null;
}
