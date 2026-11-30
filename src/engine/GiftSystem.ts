import { GIFT_REWARDS, type GiftReward } from '../../shared/giftRewards.ts';
import type { ParticleSystem } from './ParticleSystem';
import type { SnowEngine } from './SnowEngine';

export const MAX_GIFTS = 3;
const PALETTES = [['#D9A7B4', '#FFF0C9'], ['#A5C3DA', '#FAE1D0'], ['#A9C8B6', '#FFECCA'], ['#C6B6D9', '#FFF1D8'],
  ['#DCB696', '#FFF2DB'], ['#9FB5C5', '#F2CDD1']];
const REWARDS = Object.keys(GIFT_REWARDS) as GiftReward[];

export interface GiftBox {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  size: number;
  color: string;
  ribbonColor: string;
  pattern: number;
  ornament?: number;
  reveal?: string;
  phase: 'fall' | 'bounce' | 'landed' | 'opening';
  age: number;
  reward: GiftReward | null;
  practice?: boolean;
}

export class GiftSystem {
  public readonly boxes: GiftBox[] = [];
  private nextId = 0;

  public drop(x: number, y: number, vx: number): boolean {
    if (this.boxes.length >= MAX_GIFTS) return false;
    const pattern = Math.floor(Math.random() * PALETTES.length);
    const [color, ribbonColor] = PALETTES[pattern];
    this.boxes.push({
      id: 'gift-' + this.nextId++, x, y, vx, vy: 18, angle: 0,
      spin: (Math.random() < .5 ? -1 : 1) * (1.5 + Math.random()),
      size: (8 + Math.random() * 4) * 1.3, color, ribbonColor, pattern, phase: 'fall', age: 0, reward: null
    });
    return true;
  }

  public clear(): void {
    this.boxes.length = 0;
  }

  public placePracticeGift(x: number, y: number): GiftBox | undefined {
    if (!this.drop(x, y, 0)) return;
    const box = this.boxes[this.boxes.length - 1];
    box.phase = 'landed';
    box.vy = 0;
    box.practice = true;
    return box;
  }

  public update(dt: number, width: number, height: number, snow: SnowEngine, particles: ParticleSystem): void {
    for (let i = this.boxes.length - 1; i >= 0; i--) {
      const box = this.boxes[i];
      box.age += dt;
      if (box.phase === 'fall' || box.phase === 'bounce') {
        box.vy += 230 * dt;
        box.x = Math.max(box.size + 4, Math.min(width - box.size - 4, box.x + box.vx * dt));
        box.y += box.vy * dt;
        box.angle += box.spin * dt;
        const floor = snow.getSurfaceY(box.x, height) - box.size * .75;
        if (box.y < floor || box.vy <= 0) continue;
        box.y = floor;
        if (box.phase === 'fall') {
          box.phase = 'bounce';
          box.vy = -Math.min(64, box.vy * .18);
          box.vx *= .35;
          box.spin *= .26;
          particles.emit('snow-puff', box.x, floor + box.size * .65, 6, ['#FFFCF5', '#E7EFF7']);
        } else {
          box.phase = 'landed';
          box.age = 0;
          box.angle = 0;
          box.vx = box.vy = 0;
        }
      } else {
        box.y = snow.getSurfaceY(box.x, height) - box.size * .75;
        if (box.phase === 'opening' ? box.age >= 1.75 : !box.practice && box.age >= 52) this.boxes.splice(i, 1);
      }
    }
  }

  public hit(x: number, y: number): GiftBox | null {
    return this.boxes.find((box) => box.phase === 'landed' &&
      Math.abs(x - box.x) <= box.size + 5 && Math.abs(y - box.y) <= box.size + 5) ?? null;
  }

  public open(id: string, unlocked: readonly GiftReward[], particles: ParticleSystem): { reward: GiftReward | null } | null {
    const box = this.boxes.find((item) => item.id === id && item.phase === 'landed');
    if (!box) return null;
    const available = REWARDS.filter((reward) => !unlocked.includes(reward));
    box.reward = available[Math.floor(Math.random() * available.length)] ?? null;
    box.phase = 'opening';
    box.age = 0;
    particles.emit('sparkle', box.x, box.y - 6, 10, ['#FFFCF3', '#FFE4A4', box.ribbonColor]);
    particles.emit('confetti', box.x, box.y - 6, 8, [box.color, box.ribbonColor, '#E3EEF4']);
    return { reward: box.reward };
  }
}
