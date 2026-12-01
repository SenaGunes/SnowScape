import type { SnowmanCustomization } from './types';

export const GIFT_REWARDS = {
  'frost-cap': { field: 'hat', label: 'Kırağı Beresi' },
  'winter-scarf': { field: 'outfit', label: 'Buz Mavisi Atkı' },
  lantern: { field: 'accessory', label: 'Kış Feneri' },
  'pine-sprig': { field: 'accessory', label: 'Çam Dalı' }
} as const satisfies Record<string, { field: keyof SnowmanCustomization; label: string }>;

export type GiftReward = keyof typeof GIFT_REWARDS;

export function sanitizeGiftRewards(raw: unknown): GiftReward[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((item): item is GiftReward =>
    typeof item === 'string' && Object.hasOwn(GIFT_REWARDS, item)))];
}
