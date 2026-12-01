export const PERFORMANCE_PROFILES = {
  low: { fps: 30, pixelRatio: 1, flakes: 105, particles: 110 },
  balanced: { fps: 60, pixelRatio: 1.5, flakes: 220, particles: 200 },
  high: { fps: 60, pixelRatio: 2, flakes: 275, particles: 260 }
} as const;

export type PerformanceProfile = keyof typeof PERFORMANCE_PROFILES;

export function resolvePerformanceProfile(settings: {
  performanceProfile?: PerformanceProfile;
  lowPowerMode?: boolean;
  targetFps?: number;
}): PerformanceProfile {
  const profile = settings.performanceProfile;
  if (profile === 'low' || profile === 'balanced' || profile === 'high') return profile;
  return settings.lowPowerMode || settings.targetFps === 30 ? 'low' : 'balanced';
}
