import type { SnowmanData } from '../../shared/types';
import { STACK_OVERLAP } from './stacking.ts';

export interface SnowCircle { x: number; y: number; radius: number }

export function snowmanCircles(snowman: SnowmanData, x: number, ground: number): SnowCircle[] {
  let y = ground;
  let previous = 0;
  return snowman.radii.map((radius, index) => {
    const r = radius * snowman.scale;
    y -= index === 0 ? r * 0.93 : (previous + r) * STACK_OVERLAP;
    previous = r;
    return { x, y, radius: r };
  });
}

export function placeSnowman(snowman: SnowmanData, others: readonly SnowmanData[], width: number, fromX?: number): SnowmanData | null {
  const radius = Math.max(...snowman.radii) * snowman.scale;
  const desired = snowman.xRatio * width;
  let left = radius + 3;
  let right = width - left;
  const blockers = others.filter((other) => other.id !== snowman.id).map((other) => {
    const x = other.xRatio * width;
    const clearance = radius + Math.max(...other.radii) * other.scale + 3;
    return { x, left: x - clearance, right: x + clearance };
  }).sort((a, b) => a.left - b.left);
  if (fromX !== undefined) {
    for (const block of blockers) {
      if (block.x < fromX) left = Math.max(left, block.right);
      else right = Math.min(right, block.left);
    }
  }
  let best = Infinity;
  let distance = Infinity;
  for (const barrier of [...blockers, { left: right, right: Infinity }]) {
    if (barrier.right < left) continue;
    const end = Math.min(right, barrier.left);
    if (left <= end) {
      const candidate = Math.max(left, Math.min(end, desired));
      if (Math.abs(candidate - desired) < distance) {
        distance = Math.abs(candidate - desired);
        best = candidate;
      }
    }
    left = Math.max(left, barrier.right);
    if (left > right) break;
  }
  return Number.isFinite(best) ? { ...snowman, xRatio: best / width, bottomOffset: 0 } : null;
}
