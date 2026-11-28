import type { SnowmanData } from '../../shared/types';
import type { SnowballEntity, StackPreview } from './PhysicsWorld';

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
  const dx = dragged.body.position.x;
  const dy = dragged.body.position.y;

  // 1. Check upgrading an existing 2-tier snowman into a 3-tier snowman
  for (const sm of snowmen) {
    if (sm.radii.length >= 3) continue;
    const b = getSnowmanBounds(sm);
    if (dragged.radius > b.headRadius * 1.12) continue;
    if (Math.abs(dx - b.centerX) > b.headRadius * 0.95) continue;

    const snapY = b.headCenterY - b.headRadius * 0.72 - dragged.radius * 0.72;
    if (dy >= snapY - 34 && dy <= b.headCenterY + 6) {
      return {
        targetType: 'snowman',
        targetId: sm.id,
        snapX: b.centerX,
        snapY,
        targetRadius: dragged.radius
      };
    }
  }

  // 2. Check stacking onto another loose snowball to form a 2-tier snowman
  for (const other of otherBalls) {
    if (other.id === dragged.id || other.isDragging) continue;
    const ox = other.body.position.x;
    const oy = other.body.position.y;
    if (dragged.radius > other.radius * 1.08) continue;
    if (Math.abs(dx - ox) > other.radius * 0.85) continue;

    const snapY = oy - other.radius * 0.72 - dragged.radius * 0.72;
    if (dy >= snapY - 34 && dy <= oy + 4) {
      return {
        targetType: 'ball',
        targetId: other.id,
        snapX: ox,
        snapY,
        targetRadius: dragged.radius
      };
    }
  }

  return null;
}

export function createSnowmanFromBalls(
  bottomRadius: number,
  topRadius: number,
  x: number,
  screenWidth: number
): SnowmanData {
  return {
    id: `snowman-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    xRatio: Math.max(0.05, Math.min(0.95, x / Math.max(1, screenWidth))),
    bottomOffset: 0,
    scale: 1,
    radii: [bottomRadius, topRadius],
    customization: {
      name: '',
      hat: 'none',
      face: 'classic',
      outfit: 'scarf',
      outfitColor: '#E8A8BE',
      accessory: 'none'
    },
    createdAt: Date.now()
  };
}
