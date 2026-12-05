/**
 * Pre-Boot Hardware Probe & WebGL2 Capability Auto-Calibrator.
 *
 * Runs BEFORE the 3D Catania city map is constructed so the engine selects
 * optimal WebGL2 settings (DPR, hardware MSAA, CSM shadows, GTAO, draw distance,
 * reflections, foliage wind, population density) for every hardware tier —
 * from software/mobile GPUs up to high-end dedicated GPUs.
 */

export type HardwareTier = 'low' | 'medium' | 'high' | 'ultra';
export type RecommendedPreset = 'performance' | 'medio' | 'alto' | 'ultra';
export type ProbeAntiAliasingMode = 'off' | 'msaa2' | 'msaa4' | 'smaa';
export type ProbeShadowQuality = 'off' | 'low' | 'medium' | 'ultra';
export type ProbeAoQuality = 'off' | 'low' | 'high';
export type ProbeReflectionsQuality = 'off' | 'static' | 'dynamic';

export interface HardwareCapabilitiesInput {
  rendererName: string;
  vendorName: string;
  webgl2: boolean;
  maxTextureSize: number;
  maxSamples: number;
  hardwareConcurrency: number;
  deviceMemoryGb: number;
  devicePixelRatio: number;
  gpuBenchMs: number;
  isMobile?: boolean;
}

export interface AutoGraphicsRecommendation {
  resolutionScale: number;
  aaMode: ProbeAntiAliasingMode;
  shadowQuality: ProbeShadowQuality;
  drawDistance: number;
  aoQuality: ProbeAoQuality;
  bloom: boolean;
  reflectionsQuality: ProbeReflectionsQuality;
  foliageWind: boolean;
  populationScale: number;
  adaptiveFps: boolean;
}

export interface HardwareProfile {
  tier: HardwareTier;
  recommendedPreset: RecommendedPreset;
  isSoftwareRenderer: boolean;
  rendererName: string;
  vendorName: string;
  webgl2: boolean;
  maxTextureSize: number;
  maxSamples: number;
  hardwareConcurrency: number;
  deviceMemoryGb: number;
  devicePixelRatio: number;
  gpuBenchMs: number;
  summaryLabelIt: string;
  recommendation: AutoGraphicsRecommendation;
  probedAt: number;
}

const SOFTWARE_RENDERER_RE =
  /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Microsoft Basic|Mesa OffScreen|Apple Paravirtual/i;

const ULTRA_GPU_RE =
  /RTX\s*(30[7-9]0|40[6-9]0|50[6-9]0)|RX\s*(6[89]00|7[89]00|90[7-9]0)|Apple\s*M[2-4]\s*(Pro|Max|Ultra)|Radeon\s*Pro\s*W/i;

const HIGH_GPU_RE =
  /RTX|GTX\s*1[06]|RX\s*(5[6-9]00|6[5-7]00|7[6-7]00)|Arc\s*A[57]|Apple\s*M[1-4]|GeForce|Radeon\s*RX|Quadro|A1[6-9]\s*GPU/i;

const INTEGRATED_GPU_RE =
  /Intel\(R\)\s*(UHD|HD|Iris)|AMD\s*Radeon\(TM\)\s*Graphics|Vega\s*[3-8]|Adreno|Mali|PowerVR|Apple\s*A1[0-5]/i;

let cachedProfile: HardwareProfile | null = null;

export function getCachedHardwareProfile(): HardwareProfile | null {
  return cachedProfile;
}

export function setCachedHardwareProfile(profile: HardwareProfile): void {
  cachedProfile = profile;
}

export function isSoftwareRendererName(rendererName: string): boolean {
  return SOFTWARE_RENDERER_RE.test(rendererName);
}

/**
 * Pure, deterministic classifier converting detected WebGL2 + host capabilities
 * into a HardwareTier and concrete AutoGraphicsRecommendation.
 */
export function classifyHardwareCapabilities(input: HardwareCapabilitiesInput): HardwareProfile {
  const rendererName = (input.rendererName || 'WebGL GPU').trim();
  const vendorName = (input.vendorName || 'Unknown').trim();
  const isSoftware = isSoftwareRendererName(rendererName);
  const webgl2 = Boolean(input.webgl2);
  const maxTextureSize = Math.max(1024, input.maxTextureSize || 4096);
  const maxSamples = Math.max(0, Math.min(8, input.maxSamples || 0));
  const cores = Math.max(1, input.hardwareConcurrency || 4);
  const memGb = Math.max(1, input.deviceMemoryGb || 4);
  const dpr = Math.max(1, Math.min(3, input.devicePixelRatio || 1));
  const benchMs = Math.max(0, input.gpuBenchMs || 0);
  const isMobile = Boolean(input.isMobile);

  let tier: HardwareTier = 'medium';

  if (isSoftware || !webgl2) {
    tier = 'low';
  } else {
    let score = 0;

    // 1. GPU class heuristic
    if (ULTRA_GPU_RE.test(rendererName)) score += 45;
    else if (HIGH_GPU_RE.test(rendererName)) score += 32;
    else if (INTEGRATED_GPU_RE.test(rendererName)) score += 16;
    else score += 22;

    // 2. WebGL2 capability headroom
    if (maxTextureSize >= 16384) score += 15;
    else if (maxTextureSize >= 8192) score += 10;
    else if (maxTextureSize >= 4096) score += 5;

    if (maxSamples >= 4) score += 10;
    else if (maxSamples >= 2) score += 5;

    // 3. Host CPU & memory headroom (for OSM worker + dynamic AI population)
    if (cores >= 8) score += 12;
    else if (cores >= 4) score += 7;
    else score += 2;

    if (memGb >= 8) score += 10;
    else if (memGb >= 4) score += 5;
    else score += 1;

    // 4. Micro-benchmark timing adjustment (lower ms = faster GPU fill-rate)
    if (benchMs > 0) {
      if (benchMs <= 4.5) score += 18;
      else if (benchMs <= 12) score += 10;
      else if (benchMs <= 26) score += 3;
      else if (benchMs > 45) score -= 22;
      else score -= 10;
    }

    if (isMobile) {
      score -= 14;
    }

    if (score >= 92) tier = 'ultra';
    else if (score >= 60) tier = 'high';
    else if (score >= 36) tier = 'medium';
    else tier = 'low';
  }

  const recommendation = buildRecommendationForTier(tier, {
    isSoftware,
    maxSamples,
    dpr,
    isMobile,
  });

  const recommendedPreset: RecommendedPreset =
    tier === 'ultra' ? 'ultra' : tier === 'high' ? 'alto' : tier === 'medium' ? 'medio' : 'performance';

  const tierLabelIt =
    tier === 'ultra'
      ? 'Ultra'
      : tier === 'high'
        ? 'Alta'
        : tier === 'medium'
          ? 'Media'
          : isSoftware
            ? 'Software / Base'
            : 'Performance';

  const msaaSuffix = !isSoftware && webgl2 && maxSamples >= 2 ? ` · WebGL2 MSAA ${Math.min(4, maxSamples)}×` : webgl2 ? ' · WebGL2' : ' · WebGL';
  const shortGpu = shortenGpuName(rendererName);
  const summaryLabelIt = `${shortGpu} · Fascia ${tierLabelIt}${msaaSuffix}`;

  return {
    tier,
    recommendedPreset,
    isSoftwareRenderer: isSoftware,
    rendererName,
    vendorName,
    webgl2,
    maxTextureSize,
    maxSamples,
    hardwareConcurrency: cores,
    deviceMemoryGb: memGb,
    devicePixelRatio: dpr,
    gpuBenchMs: Math.round(benchMs * 10) / 10,
    summaryLabelIt,
    recommendation,
    probedAt: Date.now(),
  };
}

function buildRecommendationForTier(
  tier: HardwareTier,
  opts: { isSoftware: boolean; maxSamples: number; dpr: number; isMobile: boolean },
): AutoGraphicsRecommendation {
  if (tier === 'low') {
    return {
      resolutionScale: opts.isSoftware || opts.isMobile ? 0.75 : 0.85,
      aaMode: opts.isSoftware ? 'off' : opts.maxSamples >= 2 ? 'msaa2' : 'off',
      shadowQuality: opts.isSoftware ? 'off' : 'low',
      drawDistance: opts.isSoftware || opts.isMobile ? 220 : 280,
      aoQuality: 'off',
      bloom: false,
      reflectionsQuality: 'off',
      foliageWind: false,
      populationScale: opts.isSoftware ? 0.65 : 0.8,
      adaptiveFps: !opts.isSoftware,
    };
  }
  if (tier === 'medium') {
    return {
      resolutionScale: opts.isMobile ? 0.9 : 1.0,
      aaMode: opts.maxSamples >= 2 ? 'msaa2' : 'smaa',
      shadowQuality: 'medium',
      drawDistance: opts.isMobile ? 300 : 360,
      aoQuality: 'off',
      bloom: true,
      reflectionsQuality: 'static',
      foliageWind: true,
      populationScale: 1.0,
      adaptiveFps: true,
    };
  }
  if (tier === 'high') {
    return {
      resolutionScale: opts.isMobile
        ? 1.0
        : Math.min(1.25, Math.max(1.0, Math.round(opts.dpr * 4) / 4)),
      aaMode: opts.maxSamples >= 4 ? 'msaa4' : opts.maxSamples >= 2 ? 'msaa2' : 'smaa',
      shadowQuality: 'medium',
      drawDistance: opts.isMobile ? 360 : 460,
      aoQuality: 'off',
      bloom: true,
      reflectionsQuality: 'dynamic',
      foliageWind: true,
      populationScale: 1.0,
      adaptiveFps: true,
    };
  }
  // ultra
  return {
    resolutionScale: opts.isMobile
      ? 1.0
      : Math.min(1.5, Math.max(1.0, Math.round(opts.dpr * 4) / 4)),
    aaMode: 'smaa',
    shadowQuality: 'ultra',
    drawDistance: opts.isMobile ? 360 : 560,
    aoQuality: 'low',
    bloom: true,
    reflectionsQuality: 'dynamic',
    foliageWind: true,
    populationScale: 1.25,
    adaptiveFps: true,
  };
}

function shortenGpuName(raw: string): string {
  // Strip verbose ANGLE(...) wrapper commonly reported by Chromium
  const angleMatch = raw.match(/ANGLE\s*\([^,]+,\s*([^,)]+)/i);
  const clean = (angleMatch ? angleMatch[1] : raw)
    .replace(/Direct3D11.*|OpenGL.*|Vulkan.*|vs_\d+_\d+.*|ps_\d+_\d+.*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return 'GPU WebGL2';
  return clean.length > 34 ? `${clean.slice(0, 32)}…` : clean;
}

/**
 * Executes a tiny WebGL2 shader fill-rate micro-benchmark (< 40 ms) on a 128x128 offscreen canvas.
 * Skips immediately for software renderers so startup stays snappy on headless/low-end systems.
 */
function measureWebGL2FillMs(gl: WebGL2RenderingContext): number {
  try {
    const vsSrc = `#version 300 es
      in vec2 aPos;
      out vec2 vUv;
      void main() {
        vUv = aPos * 0.5 + 0.5;
        gl_Position = vec4(aPos, 0.0, 1.0);
      }`;
    const fsSrc = `#version 300 es
      precision highp float;
      in vec2 vUv;
      uniform float uPhase;
      out vec4 outColor;
      void main() {
        vec3 acc = vec3(0.0);
        vec2 p = vUv * 6.0;
        for (int i = 0; i < 16; i++) {
          float fi = float(i) + uPhase;
          acc += vec3(sin(p.x * fi), cos(p.y * fi), sin((p.x + p.y) * 0.5 * fi));
        }
        outColor = vec4(acc * 0.05 + 0.5, 1.0);
      }`;

    const vs = gl.createShader(gl.VERTEX_SHADER);
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    if (!vs || !fs) return 0;
    gl.shaderSource(vs, vsSrc);
    gl.compileShader(vs);
    gl.shaderSource(fs, fsSrc);
    gl.compileShader(fs);

    const prog = gl.createProgram();
    if (!prog) return 0;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return 0;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, -1, 1, 1, -1, 1]),
      gl.STATIC_DRAW,
    );
    const loc = gl.getAttribLocation(prog, 'aPos');
    const uPhase = gl.getUniformLocation(prog, 'uPhase');
    gl.useProgram(prog);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, 128, 128);

    // Warmup draw
    gl.uniform1f(uPhase, 0.5);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.finish();

    const t0 = performance.now();
    for (let i = 0; i < 18; i++) {
      gl.uniform1f(uPhase, i * 0.37);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    gl.finish();
    const dt = performance.now() - t0;

    gl.deleteBuffer(buf);
    gl.deleteProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return dt;
  } catch {
    return 0;
  }
}

/**
 * Runs the pre-boot hardware check synchronously (fast offscreen WebGL2 probe),
 * caches the resulting HardwareProfile, and releases the temporary WebGL context.
 */
export function runPreBootHardwareProbe(forceRefresh = false): HardwareProfile {
  if (cachedProfile && !forceRefresh) {
    return cachedProfile;
  }

  let rendererName = 'WebGL GPU';
  let vendorName = 'Unknown';
  let webgl2 = false;
  let maxTextureSize = 4096;
  let maxSamples = 0;
  let gpuBenchMs = 0;

  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const attrs: WebGLContextAttributes = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: false,
    };

    const gl2 = canvas.getContext('webgl2', attrs) as WebGL2RenderingContext | null;
    const gl = gl2 ?? (canvas.getContext('webgl', attrs) as WebGLRenderingContext | null);

    if (gl) {
      webgl2 = gl2 !== null;
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        rendererName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? rendererName);
        vendorName = String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) ?? vendorName);
      } else {
        rendererName = String(gl.getParameter(gl.RENDERER) ?? rendererName);
        vendorName = String(gl.getParameter(gl.VENDOR) ?? vendorName);
      }
      maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) ?? 4096);
      if (gl2) {
        maxSamples = Number(gl2.getParameter(gl2.MAX_SAMPLES) ?? 0);
        if (!isSoftwareRendererName(rendererName)) {
          gpuBenchMs = measureWebGL2FillMs(gl2);
        }
      }
      const loseCtx = gl.getExtension('WEBGL_lose_context');
      loseCtx?.loseContext();
    }
  }

  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : null;
  const ua = nav?.userAgent ?? '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);

  const profile = classifyHardwareCapabilities({
    rendererName,
    vendorName,
    webgl2,
    maxTextureSize,
    maxSamples,
    hardwareConcurrency: nav?.hardwareConcurrency ?? 4,
    deviceMemoryGb: nav?.deviceMemory ?? (isMobile ? 4 : 8),
    devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    gpuBenchMs,
    isMobile,
  });

  cachedProfile = profile;
  return profile;
}
