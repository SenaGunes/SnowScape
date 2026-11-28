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
const MAX_SNOW_HEIGHT = 96;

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
        this.heightMap[i] = BASE_SNOW_FLOOR + Math.sin(i * 0.06) * 4 + 4;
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
      alpha: depth === 2 ? 0.92 : depth === 1 ? 0.78 : 0.55
    };
  }

  public getHeightAt(x: number): number {
    if (this.heightMap.length === 0) return BASE_SNOW_FLOOR;
    const idx = Math.max(0, Math.min(this.heightMap.length - 1, Math.floor(x / BUCKET_PX)));
    return this.heightMap[idx];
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

  public scoopSnow(x: number, spreadPx: number, amount: number): number {
    if (this.heightMap.length === 0 || amount <= 0) return 0;
    const center = Math.floor(x / BUCKET_PX);
    const radiusBuckets = Math.max(1, Math.round(spreadPx / BUCKET_PX));
    let collected = 0;

    for (let offset = -radiusBuckets; offset <= radiusBuckets; offset++) {
      const idx = center + offset;
      if (idx < 0 || idx >= this.heightMap.length) continue;
      const falloff = 1 - Math.abs(offset) / (radiusBuckets + 1);
      const available = Math.max(0, this.heightMap[idx] - 8);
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
        this.addSnowAt(f.x, 16, 0.22 + f.radius * 0.06);
        this.flakes[i] = this.createFlake(-8);
      }
    }

    // Gentle snowbank smoothing diffusion so drifts look soft and organic
    const len = this.heightMap.length;
    if (len > 3) {
      for (let i = 1; i < len - 1; i++) {
        const avg = (this.heightMap[i - 1] + this.heightMap[i] * 6 + this.heightMap[i + 1]) / 8;
        this.heightMap[i] = avg;
      }
    }
  }

  public draw(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    theme: ThemePalette
  ): void {
    // Draw falling snowflakes
    ctx.save();
    ctx.fillStyle = theme.flakeTint;
    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      ctx.globalAlpha = f.alpha;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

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
    grad.addColorStop(0, theme.snowHighlight);
    grad.addColorStop(0.55, theme.snowFill);
    grad.addColorStop(1, theme.snowShadow);
    ctx.fillStyle = grad;
    ctx.fill();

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
