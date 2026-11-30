export type QualityLevel = 'low' | 'medium' | 'high';

export interface QualityPreset {
  /** Texture folder under /textures. */
  textureTier: 'low' | 'high';
  /** Sphere width segments (height = half). */
  segments: number;
  /** Upper bound for device pixel ratio. */
  maxDpr: number;
  antialias: boolean;
  anisotropy: number;
  starCount: number;
}

export const QUALITY_PRESETS: Record<QualityLevel, QualityPreset> = {
  low: { textureTier: 'low', segments: 64, maxDpr: 1, antialias: false, anisotropy: 2, starCount: 1500 },
  medium: { textureTier: 'high', segments: 96, maxDpr: 1.5, antialias: true, anisotropy: 4, starCount: 3000 },
  high: { textureTier: 'high', segments: 128, maxDpr: 2, antialias: true, anisotropy: 8, starCount: 4000 },
};

export const QUALITY_LEVELS: readonly QualityLevel[] = ['low', 'medium', 'high'];
