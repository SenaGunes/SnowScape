import type { SnowmanData } from '../../shared/types';
import type { SnowballEntity, StackPreview } from './PhysicsWorld';

export const STACK_OVERLAP = 0.78;

export interface SnowmanBoundsLike {
  centerX: number;
  headCenterY: number;
  headRadius: number;
}

export function findStackTarget(
  dragged: SnowballEntity,
  otherBalls: readonly SnowballEntity[],
  snowmen: readonly SnowmanData[],
  getSnowmanBounds: (sm: SnowmanData) => SnowmanBoundsLike
): StackPreview | null {
  const { x, y } = dragged.body.position;
  let best: StackPreview | null = null;
  let bestDistance = Infinity;

  function consider(targetType: StackPreview['targetType'], targetId: string, cx: number, cy: number, radius: number) {
    const horizontalLimit = radius * (targetType === 'snowman' ? 0.95 : 0.85);
    const snapY = cy - (radius + dragged.radius) * STACK_OVERLAP;
    if (Math.abs(x - cx) > horizontalLimit || y < snapY - 34 || y > cy + 5) return;
    const distance = Math.hypot(x - cx, (y - snapY) * 0.75);
    if (distance >= bestDistance) return;
    bestDistance = distance;
    best = { targetType, targetId, snapX: cx, snapY, targetRadius: dragged.radius };
  }

  for (const snowman of snowmen) {
    if (snowman.radii.length >= 3) continue;
    const bounds = getSnowmanBounds(snowman);
    if (dragged.radius > bounds.headRadius * 1.12) continue;
    consider('snowman', snowman.id, bounds.centerX, bounds.headCenterY, bounds.headRadius);
  }

  for (const ball of otherBalls) {
    if (ball.id === dragged.id || ball.isDragging || dragged.radius > ball.radius * 1.08) continue;
    consider('ball', ball.id, ball.body.position.x, ball.body.position.y, ball.radius);
  }

  return best;
}

export function createSnowmanFromBalls(
  bottomRadius: number,
  topRadius: number,
  x: number,
  screenWidth: number
): SnowmanData {
  const faces = ['classic', 'happy', 'sleepy'] as const;
  return {
    id: `snowman-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    xRatio: Math.max(0.05, Math.min(0.95, x / Math.max(1, screenWidth))),
    bottomOffset: 0,
    scale: 1,
    radii: [bottomRadius, topRadius],
    customization: {
      name: '',
      hat: 'none',
      face: faces[Math.floor(Math.random() * faces.length)],
      outfit: 'none',
      outfitColor: '#AFCBDA',
      accessory: 'none'
    },
    createdAt: Date.now()
  };
}
