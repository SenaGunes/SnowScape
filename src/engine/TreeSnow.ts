import type { SnowEngine } from './SnowEngine.ts';
import type { ParticleSystem } from './ParticleSystem.ts';

export interface WinterTree {
  x: number;
  y: number;
  scale: number;
  width: number;
  tone: number;
  layer: 'back' | 'middle' | 'front';
  snow: number;
  sway: number;
  cooldown: number;
  impulse: number;
}

const GROVES = [
  { center: .083, depth: .78, scale: .48, count: 9, spread: .98, layer: 'back' },
  { center: .177, depth: .75, scale: .46, count: 7, spread: .78, layer: 'back' },
  { center: .33, depth: .86, scale: .40, count: 5, spread: .92, layer: 'back' },
  { center: .737, depth: .87, scale: .43, count: 7, spread: .91, layer: 'back' },
  { center: .916, depth: .80, scale: .49, count: 9, spread: 1.07, layer: 'back' },
  { center: .095, depth: .54, scale: .69, count: 9, spread: 1.23, layer: 'middle' },
  { center: .357, depth: .56, scale: .60, count: 6, spread: .77, layer: 'middle' },
  { center: .826, depth: .54, scale: .67, count: 8, spread: 1, layer: 'middle' },
  { center: .948, depth: .49, scale: .71, count: 7, spread: .84, layer: 'middle' },
  { center: .091, depth: .27, scale: .92, count: 9, spread: 1.19, layer: 'front' },
  { center: .331, depth: .24, scale: .73, count: 6, spread: .74, layer: 'front' },
  { center: .916, depth: .26, scale: .91, count: 9, spread: 1.29, layer: 'front' }
] as const;

const OFFSETS = [[-.058,.036,.68,.87],[-.044,-.045,1.05,.71],[-.029,.061,.76,1.16],
  [-.017,-.012,1.16,.93],[-.006,.092,.84,1.05],[.009,-.068,1.08,1.16],
  [.022,.026,1.22,.79],[.032,-.021,.90,1.03],[.049,.056,.73,1.12]];

const PLANTINGS = GROVES.flatMap((grove, group) => OFFSETS.slice(0, grove.count).map(([x, y, scale, width], i) => ({
  x: grove.center + x * grove.spread * (group % 2 === 0 ? 1 : -1),
  depth: grove.depth + y * (0.70 + group % 3 * .17),
  scale: grove.scale * scale,
  width,
  tone: (group * 2 + i) % 3,
  layer: grove.layer
}))).sort((a, b) => b.depth - a.depth);

export function landscapeBand(height: number): number {
  return height * 0.32;
}

export class TreeSnow {
  public readonly trees: WinterTree[] = PLANTINGS.map((planting, i) => ({
    x: 0, y: 0, scale: 1, width: planting.width, tone: planting.tone, layer: planting.layer, snow: 29 + (i % 5) * 6, sway: 0, cooldown: 0, impulse: 0
  }));

  private falling: { tree: WinterTree; mass: number; time: number; duration: number; ground: number }[] = [];

  public getFallingSnow() {
    return this.falling;
  }

  public layout(width: number, height: number): void {
    const band = landscapeBand(height);
    this.trees.forEach((tree, i) => {
      const { x: at, depth, scale } = PLANTINGS[i];
      tree.x = width * at;
      tree.y = height - band * depth;
      tree.scale = scale * Math.min(1.12, Math.max(0.48, Math.min(height / 720, width / 900)));
    });
  }

  public hit(x: number, y: number): WinterTree | undefined {
    for (let i = this.trees.length - 1; i >= 0; i--) {
      const tree = this.trees[i];
      const above = (tree.y - y) / tree.scale;
      if (above >= 0 && above <= 65 && Math.abs(tree.x - x) <= tree.scale * tree.width * Math.max(5, 19 - above * 0.23)) return tree;
    }
  }

  public shake(tree: WinterTree, strength: number, particles: ParticleSystem): void {
    if (tree.cooldown > 0) return;
    const force = Math.max(0.25, Math.min(1, strength));
    tree.cooldown = 1.4;
    tree.sway = 0.8;
    tree.impulse = force;
    const mass = tree.snow * (0.20 + force * 0.58);
    if (mass < 2) return;
    tree.snow -= mass;
    const duration = tree.layer === 'back' ? 0.84 : tree.layer === 'middle' ? 0.64 : 0.46;
    this.falling.push({ tree, mass, time: duration, duration, ground: tree.y });
    particles.emit('snow-puff', tree.x - 6 * tree.scale, tree.y - 29 * tree.scale,
      Math.min(12, Math.ceil(mass / 5)), ['#F8FBFF', '#E3ECF5']);
  }

  public update(dt: number, density: number, snow: SnowEngine): number {
    let overflow = 0;
    for (const tree of this.trees) {
      tree.cooldown = Math.max(0, tree.cooldown - dt);
      tree.sway = Math.max(0, tree.sway - dt);
      tree.snow = Math.min(96, tree.snow + dt * (density / 100) ** 1.4 * 2.75);
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const fall = this.falling[i];
      fall.time -= dt;
      fall.ground = snow.getSurfaceY(fall.tree.x);
      if (fall.time > 0) continue;
      const deposited = snow.depositSnow(fall.tree.x, 17 + fall.tree.scale * 12, fall.mass);
      overflow += Math.max(0, fall.mass - deposited);
      this.falling.splice(i, 1);
    }
    return overflow;
  }
}
