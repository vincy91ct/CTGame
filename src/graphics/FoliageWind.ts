import * as THREE from 'three';

/**
 * Shared wind shader uniforms updated once per frame for all foliage materials.
 */
export const foliageWindUniforms = {
  uTime: { value: 0 },
  uWindStrength: { value: 1 },
};

/**
 * Advances the global foliage wind clock (in seconds).
 */
export function updateFoliageWind(elapsedSec: number): void {
  if (foliageWindUniforms.uWindStrength.value <= 0) return;
  foliageWindUniforms.uTime.value = elapsedSec;
}

/**
 * Enables or disables GPU foliage wind sway live without recompiling materials.
 */
export function setFoliageWindEnabled(enabled: boolean): void {
  foliageWindUniforms.uWindStrength.value = enabled ? 1 : 0;
}

type CompileHook = (
  shader: THREE.WebGLProgramParametersWithUniforms,
  renderer: THREE.WebGLRenderer,
) => void;

/**
 * Injects an organic vertex wind sway into a MeshStandardMaterial without
 * clobbering existing non-CSM shader hooks. Supports both instanced meshes
 * (`USE_INSTANCING` via `instanceMatrix[3].xz`) and regular meshes (`modelMatrix[3].xz`).
 */
export function applyFoliageWindShader(
  mat: THREE.MeshStandardMaterial,
  swayAmp = 0.14,
  freq = 1.6,
): void {
  if (mat.userData.__windOnBeforeCompile) {
    return;
  }

  const prevOnBeforeCompile =
    typeof mat.onBeforeCompile === 'function' ? mat.onBeforeCompile : null;
  const prevCacheKey =
    typeof mat.customProgramCacheKey === 'function'
      ? mat.customProgramCacheKey
      : null;

  const ampLit = swayAmp.toFixed(4);
  const freqLit = freq.toFixed(4);
  const gustFreqLit = (freq * 0.58).toFixed(4);
  const flutterFreqLit = (freq * 2.35).toFixed(4);

  const windCompile: CompileHook = function (
    this: THREE.Material,
    shader: THREE.WebGLProgramParametersWithUniforms,
    renderer: THREE.WebGLRenderer,
  ) {
    if (prevOnBeforeCompile && prevOnBeforeCompile !== THREE.Material.prototype.onBeforeCompile) {
      prevOnBeforeCompile.call(this, shader, renderer);
    }

    // Bind by reference so updating foliageWindUniforms updates every material at once.
    shader.uniforms.uWindTime = foliageWindUniforms.uTime;
    shader.uniforms.uWindStrength = foliageWindUniforms.uWindStrength;

    if (!shader.vertexShader.includes('uWindTime')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
uniform float uWindTime;
uniform float uWindStrength;`,
      );
    }

    if (!shader.vertexShader.includes('windSwayOffset')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  #ifdef USE_INSTANCING
    vec2 windAnchor = instanceMatrix[3].xz;
  #else
    vec2 windAnchor = modelMatrix[3].xz;
  #endif
  float windHeight = max(0.0, transformed.y);
  float windWeight = (windHeight / (1.0 + windHeight * 0.12)) * uWindStrength;
  float windPhase = windAnchor.x * 0.37 + windAnchor.y * 0.53 + transformed.x * 0.45 + transformed.z * 0.45;
  float windPrimary = sin(uWindTime * ${freqLit} + windPhase);
  float windGust = cos(uWindTime * ${gustFreqLit} + windPhase * 1.7 + windAnchor.x * 0.13);
  float windFlutter = sin(uWindTime * ${flutterFreqLit} + transformed.y * 2.1 + windPhase * 2.3) * 0.22;
  vec2 windSwayOffset = vec2(
    (windPrimary * 0.72 + windGust * 0.28 + windFlutter) * ${ampLit},
    (windGust * 0.65 - windPrimary * 0.35 + windFlutter * 0.8) * (${ampLit} * 0.75)
  ) * windWeight;
  transformed.x += windSwayOffset.x;
  transformed.z += windSwayOffset.y;
}`,
      );
    }
  };

  const windKey = `foliage-wind-v1-${swayAmp}-${freq}`;
  mat.userData.__windOnBeforeCompile = windCompile;
  mat.onBeforeCompile = windCompile;
  mat.customProgramCacheKey = function (this: THREE.Material) {
    const base =
      prevCacheKey && prevCacheKey !== THREE.Material.prototype.customProgramCacheKey
        ? prevCacheKey.call(this)
        : '';
    return base ? `${base}|${windKey}` : windKey;
  };
  mat.needsUpdate = true;
}
