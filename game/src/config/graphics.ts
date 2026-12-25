export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GraphicsPreset {
  pixelRatioCap: number;
  shadows: boolean;
  shadowMapSize: number;
  antialias: boolean;
  particleCount: number;
  foliageDensity: number;
  godRays: boolean;
  /** Realism pass (Milestone 1.5) */
  postFX: boolean; // HDR composer + bloom + cinematic grade
  ambientOcclusion: boolean; // GTAO (high only — costly)
  msaaSamples: number; // MSAA on the HDR target when postFX is on
  textureSize: number; // procedural PBR texture resolution (0 = untextured)
  grassPerM2: number; // instanced wind-animated grass blades per m²
  canopyDetail: number; // icosphere subdivision for tree canopies
  environmentMap: boolean; // image-based lighting from the sky
  softShadows: boolean;
}

/**
 * Every preset smooths its edges and draws at least one and a half picture points per screen
 * unit. Without that a phone stretches a small jagged picture, and each edge crawls as soon as
 * the camera moves (the "scattering" players saw while running).
 */
export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsPreset> = {
  // drawn straight to the screen: phone chips multisample that almost for free
  low: {
    pixelRatioCap: 1.5, shadows: true, shadowMapSize: 1024, antialias: true, particleCount: 60, foliageDensity: 0.6, godRays: true,
    postFX: false, ambientOcclusion: false, msaaSamples: 0, textureSize: 256, grassPerM2: 1.3, canopyDetail: 1, environmentMap: true, softShadows: false,
  },
  medium: {
    pixelRatioCap: 2, shadows: true, shadowMapSize: 2048, antialias: false, particleCount: 120, foliageDensity: 0.8, godRays: true,
    postFX: true, ambientOcclusion: false, msaaSamples: 4, textureSize: 512, grassPerM2: 2.6, canopyDetail: 2, environmentMap: true, softShadows: true,
  },
  high: {
    pixelRatioCap: 2, shadows: true, shadowMapSize: 4096, antialias: false, particleCount: 200, foliageDensity: 1, godRays: true,
    postFX: true, ambientOcclusion: true, msaaSamples: 4, textureSize: 512, grassPerM2: 4, canopyDetail: 3, environmentMap: true, softShadows: true,
  },
};

/** Phone graphics chips with power to spare for glow and full shadows. */
const STRONG_PHONE_GPU = /Apple|Adreno[^0-9]*(6[5-9]\d|7[2-9]\d|8\d\d)|Mali-G(7[7-9]|[67][12]\d)|Immortalis|Xclipse/i;

/** Pick a sensible default from device hints. `gpu`: the graphics chip's name, where the browser tells it. */
export function detectDefaultQuality(isTouch: boolean, screenMin: number, cores: number, gpu = ''): GraphicsQuality {
  if (!isTouch) return 'high';
  if (STRONG_PHONE_GPU.test(gpu)) return 'medium';
  return screenMin < 500 || cores <= 4 ? 'low' : 'medium';
}

/** Can the graphics chip keep pictures packed? Without that the fine set would fill the memory of a phone. */
let packed: boolean | null = null;
export function keepsPacked(): boolean {
  return (packed ??= askPacked());
}

function askPacked(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const ok = ['WEBGL_compressed_texture_astc', 'WEBGL_compressed_texture_etc', 'EXT_texture_compression_bptc', 'WEBGL_compressed_texture_s3tc'].some((n) => gl.getExtension(n));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch {
    return false;
  }
}

/** The graphics chip's name, or '' when the browser keeps it to itself. */
export function gpuName(): string {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return '';
  }
}
