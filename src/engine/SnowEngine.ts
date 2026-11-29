import type { ThemePalette } from '../themes/themes';

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftPhase: number;
  driftAmp: number;
  depth: 0 | 1 | 2;
  alpha: number;
}

const BUCKET_PX = 4;
const BASE_SNOW_FLOOR = 18;
const MAX_SNOW_HEIGHT = 78;

function snowDrift(x: number, spacing: number, seed: number): number {
  const cell = Math.floor(x / spacing);
  const fraction = x / spacing - cell;
  const blend = fraction * fraction * (3 - 2 * fraction);
  const sample = (index: number) => {
    const value = Math.sin(index * 127.1 + seed * 311.7) * 43758.5453;
    return value - Math.floor(value);
  };
  return sample(cell) + (sample(cell + 1) - sample(cell)) * blend;
}

export class SnowEngine {
  private flakes: Snowflake[] = [];
  private heightMap: Float32Array = new Float32Array(0);
  private width = 1280;
  private height = 720;

  constructor(width: number, height: number) {
    this.resize(width, height);
    this.seedInitialSnow();
  }

  public resize(width: number, height: number): void {
    const safeW = Math.max(320, Math.floor(width));
    const safeH = Math.max(240, Math.floor(height));
    const newCount = Math.ceil(safeW / BUCKET_PX) + 1;

    if (this.heightMap.length === 0) {
      this.heightMap = new Float32Array(newCount);
      for (let i = 0; i < newCount; i++) {
        this.heightMap[i] = BASE_SNOW_FLOOR + snowDrift(i * BUCKET_PX, 215, 2) * 10 + snowDrift(i * BUCKET_PX, 53, 7) * 3;
      }
    } else if (newCount !== this.heightMap.length) {
      const next = new Float32Array(newCount);
      const oldLen = this.heightMap.length;
      for (let i = 0; i < newCount; i++) {
        const srcIdx = Math.min(oldLen - 1, Math.floor((i / newCount) * oldLen));
        next[i] = this.heightMap[srcIdx];
      }
      this.heightMap = next;
    }

    this.width = safeW;
    this.height = safeH;
  }

  private seedInitialSnow(): void {
    this.flakes = [];
    for (let i = 0; i < 80; i++) {
      this.flakes.push(this.createFlake(Math.random() * this.height));
    }
  }

  private createFlake(startY = -12): Snowflake {
    const depth = (Math.random() < 0.25 ? 2 : Math.random() < 0.55 ? 1 : 0) as 0 | 1 | 2;
    const radius = depth === 2 ? 3.4 + Math.random() * 2.1 : depth === 1 ? 2.1 + Math.random() * 1.4 : 1.2 + Math.random() * 1.1;
    const speedY = depth === 2 ? 48 + Math.random() * 28 : depth === 1 ? 30 + Math.random() * 20 : 18 + Math.random() * 14;
    return {
      x: Math.random() * this.width,
      y: startY,
      radius,
      speedY,
      driftPhase: Math.random() * Math.PI * 2,
      driftAmp: 8 + Math.random() * 18,
      depth,
      alpha: [0.23, 0.57, 0.77][depth] * (0.65 + Math.random() * 0.35)
    };
  }

  public getHeightAt(x: number): number {
    if (this.heightMap.length === 0) return BASE_SNOW_FLOOR;
    const idx = Math.max(0, Math.min(this.heightMap.length - 1, Math.floor(x / BUCKET_PX)));
    const fraction = Math.max(0, Math.min(1, x / BUCKET_PX - idx));
    const next = this.heightMap[Math.min(idx + 1, this.heightMap.length - 1)];
    return this.heightMap[idx] + (next - this.heightMap[idx]) * fraction;
  }

  public getSurfaceY(x: number, screenHeight = this.height): number {
    return screenHeight - this.getHeightAt(x);
  }

  public addSnowAt(x: number, spreadPx: number, amount: number): void {
    if (this.heightMap.length === 0 || amount <= 0) return;
    const center = Math.floor(x / BUCKET_PX);
    const radiusBuckets = Math.max(1, Math.round(spreadPx / BUCKET_PX));
    for (let offset = -radiusBuckets; offset <= radiusBuckets; offset++) {
      const idx = center + offset;
      if (idx < 0 || idx >= this.heightMap.length) continue;
      const falloff = 1 - Math.abs(offset) / (radiusBuckets + 1);
      this.heightMap[idx] = Math.min(MAX_SNOW_HEIGHT, this.heightMap[idx] + amount * falloff);
    }
  }

  public depositSnow(x: number, spreadPx: number, mass: number, canDeposit: (x: number) => boolean = () => true): number {
    if (mass <= 0) return 0;
    const center = Math.round(x / BUCKET_PX);
    const radius = Math.max(1, Math.round(spreadPx / BUCKET_PX));
    let deposited = 0;
    for (let offset = -radius; offset <= radius; offset++) {
      const index = center + offset;
      if (index < 0 || index >= this.heightMap.length || !canDeposit(index * BUCKET_PX)) continue;
      const weight = (1 - Math.abs(offset) / (radius + 1)) / (radius + 1);
      const before = this.heightMap[index];
      this.heightMap[index] = Math.min(MAX_SNOW_HEIGHT, before + mass * weight);
      deposited += this.heightMap[index] - before;
    }
    return deposited;
  }

  public scoopSnow(
    x: number, spreadPx: number, amount: number, floor = 8, canClear?: (x: number) => boolean
  ): number {
    if (this.heightMap.length === 0 || amount <= 0) return 0;
    const center = Math.floor(x / BUCKET_PX);
    const radiusBuckets = Math.max(1, Math.round(spreadPx / BUCKET_PX));
    let collected = 0;

    for (let offset = -radiusBuckets; offset <= radiusBuckets; offset++) {
      const idx = center + offset;
      if (idx < 0 || idx >= this.heightMap.length || (canClear && !canClear(idx * BUCKET_PX))) continue;
      const falloff = 1 - Math.abs(offset) / (radiusBuckets + 1);
      const available = Math.max(0, this.heightMap[idx] - floor);
      const take = Math.min(available, amount * falloff);
      this.heightMap[idx] -= take;
      collected += take;
    }
    return collected;
  }

  public update(
    dt: number,
    snowDensity: number,
    windStrength: number,
    lowPowerMode: boolean
  ): void {
    const maxFlakes = lowPowerMode
      ? Math.round((snowDensity / 100) * 110)
      : Math.round((snowDensity / 100) * 240);

    while (this.flakes.length < maxFlakes) {
      this.flakes.push(this.createFlake(-10 - Math.random() * 80));
    }
    if (this.flakes.length > maxFlakes) {
      this.flakes.length = maxFlakes;
    }

    const windPxPerSec = windStrength * 1.45;
    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      f.driftPhase += dt * (1.1 + f.depth * 0.35);
      f.x += (windPxPerSec * (0.55 + f.depth * 0.25) + Math.sin(f.driftPhase) * f.driftAmp) * dt;
      f.y += f.speedY * dt;

      if (f.x < -12) f.x += this.width + 24;
      if (f.x > this.width + 12) f.x -= this.width + 24;

      const surfaceY = this.getSurfaceY(f.x);
      if (f.y >= surfaceY) {
        const drift = 0.66 + snowDrift(f.x, 183, 13) * (0.55 + snowDensity / 100 * 0.72);
        this.addSnowAt(f.x, 15 + f.depth * 2, (0.11 + f.radius * 0.05) * drift * (0.82 + snowDensity / 135));
        this.flakes[i] = this.createFlake(-8);
      }
    }

    // Gentle snowbank smoothing diffusion so drifts look soft and organic
    const len = this.heightMap.length;
    const diffusion = Math.min(0.24, dt * 5);
    let previous = this.heightMap[0];
    for (let i = 1; i < len - 1; i++) {
      const current = this.heightMap[i];
      this.heightMap[i] = current + (previous + this.heightMap[i + 1] - current * 2) * diffusion;
      previous = current;
    }
  }

  public drawFlakes(ctx: CanvasRenderingContext2D, theme: ThemePalette, foreground: boolean): void {
    ctx.save();
    ctx.fillStyle = theme.flakeTint;
    for (const flake of this.flakes) {
      if ((flake.depth === 2) !== foreground) continue;
      ctx.globalAlpha = flake.alpha;
      ctx.beginPath();
      ctx.ellipse(flake.x, flake.y, flake.radius * (0.67 + Math.sin(flake.driftPhase) * 0.13),
        flake.radius, -0.3 + Math.sin(flake.driftPhase * 0.6) * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  public draw(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    theme: ThemePalette
  ): void {
    // Draw accumulated soft snowbank at bottom
    const len = this.heightMap.length;
    if (len < 2) return;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, height);
    let prevX = 0;
    let prevY = height - this.heightMap[0];
    ctx.lineTo(prevX, prevY);

    for (let i = 1; i < len; i++) {
      const x = Math.min(width, i * BUCKET_PX);
      const y = height - this.heightMap[i];
      const midX = (prevX + x) * 0.5;
      const midY = (prevY + y) * 0.5;
      ctx.quadraticCurveTo(prevX, prevY, midX, midY);
      prevX = x;
      prevY = y;
    }
    ctx.lineTo(width, height - this.heightMap[len - 1]);
    ctx.lineTo(width, height);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, height - MAX_SNOW_HEIGHT, 0, height);
    grad.addColorStop(0, theme.snowFill);
    grad.addColorStop(0.52, theme.snowHighlight);
    grad.addColorStop(1, theme.snowShadow);
    ctx.fillStyle = grad;
    ctx.fill();

    // Keep the ridge shading attached to the height map as snow is moved.
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    for (let i = 1; i < len - 1; i += 2) {
      const depth = this.heightMap[i];
      if (depth < 34) continue;
      const x = i * BUCKET_PX;
      const y = height - depth + 3 + (depth - 34) * .13;
      ctx.moveTo(x - 5, y + .7);
      ctx.quadraticCurveTo(x, y - .6, x + 5, y);
    }
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = theme.snowHighlight;
    ctx.globalAlpha = .53;
    ctx.stroke();
    ctx.restore();

    // Soft pastel rim line on top of snowbank
    ctx.beginPath();
    ctx.moveTo(0, height - this.heightMap[0]);
    for (let i = 1; i < len; i += 2) {
      const x = Math.min(width, i * BUCKET_PX);
      const y = height - this.heightMap[i];
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = theme.inkStroke;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }
}
