import type { AssetBuildOptions, AssetBuildResult, AssetDescriptor } from '../core/types';
import { buildGlbNatureAsset } from './_shared/glbNatureAdapter';

/**
 * Pino Marittimo Mediterraneo (Pinus pinea) — Piazza Duomo, Villa Bellini, Giardino Pacini e La Playa (GLB).
 */
export function buildPinoMarittimo(options: AssetBuildOptions = {}): AssetBuildResult {
  return buildGlbNatureAsset(
    {
      id: 'pino_marittimo',
      groupName: 'tree_pino_marittimo',
      variants: ['pine_1', 'pine_3', 'pine_2'],
      defaultScale: 1.05,
      fallbackColor: 0x2d5e31,
      fallbackRadius: 2.2,
      fallbackHeight: 9.0,
    },
    options,
  );
}

export const PINO_MARITTIMO_ASSET: AssetDescriptor = {
  id: 'pino_marittimo',
  category: 'nature',
  displayNameIt: 'Pino Marittimo (Pinus pinea)',
  sourceFile: 'src/assets/nature/pinoMarittimo.tree.ts',
  build: buildPinoMarittimo,
};
