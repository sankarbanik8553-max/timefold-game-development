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

export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsPreset> = {
  low: {
    pixelRatioCap: 1, shadows: false, shadowMapSize: 512, antialias: false, particleCount: 60, foliageDensity: 0.45, godRays: false,
    postFX: false, ambientOcclusion: false, msaaSamples: 0, textureSize: 256, grassPerM2: 2, canopyDetail: 1, environmentMap: true, softShadows: false,
  },
  medium: {
    pixelRatioCap: 1.5, shadows: true, shadowMapSize: 1024, antialias: false, particleCount: 160, foliageDensity: 0.75, godRays: true,
    postFX: true, ambientOcclusion: false, msaaSamples: 2, textureSize: 512, grassPerM2: 7, canopyDetail: 2, environmentMap: true, softShadows: true,
  },
  high: {
    pixelRatioCap: 2, shadows: true, shadowMapSize: 2048, antialias: true, particleCount: 320, foliageDensity: 1, godRays: true,
    postFX: true, ambientOcclusion: true, msaaSamples: 4, textureSize: 512, grassPerM2: 16, canopyDetail: 3, environmentMap: true, softShadows: true,
  },
};

/** Pick a sensible default from device hints (touch + small screen → low). */
export function detectDefaultQuality(isTouch: boolean, screenMin: number, cores: number): GraphicsQuality {
  if (isTouch && (screenMin < 500 || cores <= 4)) return 'low';
  if (isTouch) return 'medium';
  return 'high';
}
