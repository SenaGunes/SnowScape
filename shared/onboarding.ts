export const GUIDE_STEPS = [
  'create', 'grow', 'delete', 'stack', 'outfit', 'color', 'accessory',
  'settings', 'plow-on', 'plow-off', 'tree', 'roof', 'gift', 'ornament',
  'collection', 'weather', 'profile', 'pause', 'resume'
] as const;

export type GuideStep = typeof GUIDE_STEPS[number];
export type GuideStatus = 'seen' | 'skipped' | 'closed' | 'completed';

export function isGuideStatus(value: unknown): value is GuideStatus {
  return value === 'seen' || value === 'skipped' || value === 'closed' || value === 'completed';
}

export function advanceGuide(step: GuideStep, action: GuideStep): GuideStep | 'completed' | null {
  if (step !== action) return null;
  return GUIDE_STEPS[GUIDE_STEPS.indexOf(step) + 1] ?? 'completed';
}
