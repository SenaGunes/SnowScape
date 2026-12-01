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
const SCOOP_FLOOR = 8;
// Horizontal alignment with groves, house fronts, path verges and open ground.
const DRIFT_SITES = [[.084, .031, .42], [.173, .025, .59], [.255, .030, .35], [.335, .035, .46],
  [.420, .043, .39], [.515, .034, .45], [.638, .039, .48], [.764, .026, .56], [.829, .022, .44],
  [.915, .034, .48]] as const;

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
  private weather = { count: 1, size: 1, speed: 1, wind: 1, accumulation: 1 };
  private population = 80;
  private windLean = 0;
  private lamps: readonly { x: number; y: number }[] = [];
  private flakes: Snowflake[] = [];
  private readonly flakeLayers: [Snowflake[], Snowflake[], Snowflake[]] = [[], [], []];
  private heightMap: Float64Array = new Float64Array(0);
  private shelter = new Float32Array(0);
  private pendingSnow = 0;
  private width = 1280;
  private height = 720;
  private bankPaint?: { theme: ThemePalette; height: number; pixelHeight: number; gradient: CanvasGradient };
  private bankLayer?: {
    canvas: HTMLCanvasElement; width: number; height: number; ratio: number; theme: ThemePalette;
    checkedAt: number; depths: Float64Array;
  };

  constructor(width: number, height: number) {
    this.resize(width, height);
    this.seedInitialSnow();
  }

  public resize(width: number, height: number): void {
    const safeW = Math.max(320, Math.floor(width));
    const safeH = Math.max(240, Math.floor(height));
    const newCount = Math.ceil(safeW / BUCKET_PX) + 1;
    if (this.shelter.length !== newCount || this.width !== safeW) {
      this.shelter = Float32Array.from({ length: newCount }, (_, index) => {
        const x = index * BUCKET_PX;
        const at = x / safeW;
        let shelter = .11 + snowDrift(x, 75, 23) * .22 + snowDrift(x, 165, 13) * .35;
        for (const [center, width, strength] of DRIFT_SITES) {
          const influence = Math.max(0, 1 - Math.abs(at - center) / width);
          shelter += influence ** 1.6 * strength;
        }
        return Math.min(1, shelter);
      });
    }

    if (this.heightMap.length === 0) {
      this.heightMap = new Float64Array(newCount);
      for (let i = 0; i < newCount; i++) {
        this.heightMap[i] = BASE_SNOW_FLOOR + snowDrift(i * BUCKET_PX, 215, 2) * 8 +
          snowDrift(i * BUCKET_PX, 53, 7) * 3 + this.shelter[i] * 3.2;
      }
    } else if (newCount !== this.heightMap.length) {
      const next = new Float64Array(newCount);
      const oldLen = this.heightMap.length;
      for (let i = 0; i < newCount; i++) {
        const from = i * oldLen / newCount;
        const to = (i + 1) * oldLen / newCount;
        let mass = 0;
        for (let j = Math.floor(from); j < Math.min(oldLen, Math.ceil(to)); j++) {
          mass += Math.max(0, this.heightMap[j] - 8) * Math.max(0, Math.min(j + 1, to) - Math.max(j, from));
        }
        next[i] = Math.min(MAX_SNOW_HEIGHT, 8 + mass);
        this.pendingSnow += mass - (next[i] - 8);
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

  private createFlake(startY = -12, existing?: Snowflake): Snowflake {
    const depth = (Math.random() < 0.25 ? 2 : Math.random() < 0.55 ? 1 : 0) as 0 | 1 | 2;
    const radius = depth === 2 ? 3.4 + Math.random() * 2.1 : depth === 1 ? 2.1 + Math.random() * 1.4 : 1.2 + Math.random() * 1.1;
    const speedY = depth === 2 ? 48 + Math.random() * 28 : depth === 1 ? 30 + Math.random() * 20 : 18 + Math.random() * 14;
    const flake = existing ?? {} as Snowflake;
    flake.x = Math.random() * this.width;
    flake.y = startY;
    flake.radius = radius;
    flake.speedY = speedY;
    flake.driftPhase = Math.random() * Math.PI * 2;
    flake.driftAmp = 8 + Math.random() * 18;
    flake.depth = depth;
    flake.alpha = (depth === 2 ? .77 : depth === 1 ? .57 : .23) * (.65 + Math.random() * .35);
    return flake;
  }

  public getSnowMass(): number {
    return this.getUsableSnowMass() + this.pendingSnow;
  }

  public getUsableSnowMass(): number {
    return this.heightMap.reduce((sum, depth) => sum + Math.max(0, depth - SCOOP_FLOOR), 0);
  }

  public averageDepth(start: number, end: number, eligible: (x: number) => boolean): number {
    let sum = 0;
    let count = 0;
    for (let x = start + 4; x < end; x += 8) {
      if (!eligible(x)) continue;
      sum += this.getHeightAt(x);
      count++;
    }
    return count ? sum / count : 0;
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
    x: number, spreadPx: number, amount: number, floor = 8, canClear?: (x: number) => boolean, maxMass = Infinity, minimum = 0
  ): number {
    if (this.heightMap.length === 0 || amount <= 0) return 0;
    const center = Math.floor(x / BUCKET_PX);
    const radiusBuckets = Math.max(1, Math.round(spreadPx / BUCKET_PX));
    let collected = 0;
    const removals: [number, number][] = [];

    for (let offset = -radiusBuckets; offset <= radiusBuckets; offset++) {
      const idx = center + offset;
      if (idx < 0 || idx >= this.heightMap.length || (canClear && !canClear(idx * BUCKET_PX))) continue;
      const falloff = 1 - Math.abs(offset) / (radiusBuckets + 1);
      const available = Math.max(0, this.heightMap[idx] - floor);
      const take = Math.min(available, amount * falloff, maxMass - collected);
      if (take > 0) removals.push([idx, take]);
      collected += take;
    }
    if (collected < minimum) return 0;
    for (const [idx, take] of removals) this.heightMap[idx] -= take;
    return collected;
  }

  public receiveSnow(x: number, spread: number, mass: number): void {
    this.pendingSnow += Math.max(0, mass - this.depositSnow(x, spread, mass));
  }

  public sweepSnow(from: number, to: number): number {
    const movement = to - from;
    if (Math.abs(movement) < 3 || Math.abs(movement) > 90) return 0;
    const mass = this.scoopSnow(from, 15, Math.min(2, Math.abs(movement) * .17), 8, undefined, 14);
    this.receiveSnow(to + Math.sign(movement) * 13, 17, mass);
    return mass;
  }

  public update(
    dt: number,
    snowDensity: number,
    windStrength: number,
    lowPowerMode: boolean,
    weather = this.weather,
    lamps: readonly { x: number; y: number }[] = [],
    wake?: { x: number; y: number; dx: number; dy: number },
    flakeBudget = lowPowerMode ? 105 : 220
  ): void {
    this.weather = weather;
    this.lamps = lamps;
    const target = Math.min(380, snowDensity / 100 * flakeBudget * weather.count);
    this.population += (target - this.population) * (1 - Math.exp(-dt / 2));
    const maxFlakes = Math.round(this.population);

    while (this.flakes.length < maxFlakes) {
      this.flakes.push(this.createFlake(-10 - Math.random() * 80));
    }
    if (this.flakes.length > maxFlakes) {
      this.flakes.length = maxFlakes;
    }

    const windPxPerSec = windStrength * 1.45 * weather.wind;
    this.windLean = Math.max(-.68, Math.min(.68, -windPxPerSec / 150));
    for (const layer of this.flakeLayers) layer.length = 0;
    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      f.driftPhase += dt * (1.1 + f.depth * 0.35);
      f.x += (windPxPerSec * (0.55 + f.depth * 0.25) + Math.sin(f.driftPhase) * f.driftAmp) * dt;
      f.y += f.speedY * weather.speed * dt;
      if (wake) {
        const dx = f.x - wake.x;
        const dy = f.y - wake.y;
        const distance = dx * dx + dy * dy;
        if (distance < 80 ** 2) {
          const push = (1 - distance / 80 ** 2) * (.12 + f.depth * .08);
          f.x += wake.dx * push;
          f.y += wake.dy * push;
        }
      }

      if (f.x < -12) f.x += this.width + 24;
      if (f.x > this.width + 12) f.x -= this.width + 24;

      if (f.y >= this.height - 80 && f.y >= this.getSurfaceY(f.x)) {
        this.createFlake(-8, f);
      }
      if (f.y >= -8 && f.x >= -8 && f.x <= this.width + 8) this.flakeLayers[f.depth].push(f);
    }

    // Gentle snowbank smoothing diffusion so drifts look soft and organic
    const len = this.heightMap.length;
    // The same physical layer serves plows, snowballs and the visible terrain.
    const snowfall = dt * snowDensity / 100 * weather.accumulation * .39;
    if (snowfall > 0) {
      const wind = Math.max(-60, Math.min(60, windStrength * weather.wind));
      const shift = Math.round(wind * .24);
      for (let i = 0; i < len; i++) {
        const lee = this.shelter[Math.max(0, Math.min(len - 1, i - shift))];
        const depth = this.heightMap[i];
        // Exposed stretches compact earlier. Deposited piles still use the hard 78 px ceiling.
        const capacity = 35 + this.shelter[i] * 21 + lee * 19;
        const available = capacity - depth;
        if (available > 0) {
          const settling = Math.min(1, available / 13);
          this.heightMap[i] = depth + Math.min(available, snowfall * (.40 + lee * 1.58) * settling);
        }
      }
    }
    const diffusion = Math.min(0.24, dt * 5);
    if (this.pendingSnow > 0.000001) {
      const share = this.pendingSnow / len;
      for (let i = 0; i < len; i++) {
        const restored = Math.min(share, MAX_SNOW_HEIGHT - this.heightMap[i]);
        this.heightMap[i] += restored;
        this.pendingSnow -= restored;
      }
    }
    // Compacted snow holds shallow slopes. Paired flux moves only the excess,
    // so the banks keep their shape without gaining or losing mass.
    let incoming = 0;
    for (let i = 0; i < len - 1; i++) {
      const slope = this.heightMap[i + 1] - this.heightMap[i];
      const outgoing = slope > .16 ? (slope - .16) * diffusion
        : slope < -.16 ? (slope + .16) * diffusion : 0;
      this.heightMap[i] += outgoing - incoming;
      incoming = outgoing;
    }
    this.heightMap[len - 1] -= incoming;
  }

  public drawFlakes(ctx: CanvasRenderingContext2D, theme: ThemePalette, layer: 0 | 1 | 2, halo = true): void {
    ctx.save();
    ctx.fillStyle = theme.flakeTint;
    let previousLit = false;
    for (const flake of this.flakeLayers[layer]) {
      const r = flake.radius * this.weather.size;
      const lit = flake.y > this.height * .55 &&
        this.isLampLit(flake.x, flake.y);
      if (lit !== previousLit) {
        ctx.fillStyle = lit ? '#FFE4AE' : theme.flakeTint;
        previousLit = lit;
      }
      ctx.globalAlpha = flake.alpha;
      ctx.beginPath();
      ctx.ellipse(flake.x, flake.y, r * (0.67 + Math.sin(flake.driftPhase) * 0.13),
        r, this.windLean + Math.sin(flake.driftPhase * 0.6) * 0.25, 0, Math.PI * 2);
      ctx.fill();
      if (layer === 2 && halo) {
        ctx.globalAlpha = flake.alpha * .10;
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, r * 1.28, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private isLampLit(x: number, y: number): boolean {
    for (const lamp of this.lamps) {
      if (y >= lamp.y - 12 && y < lamp.y + 39 && Math.abs(x - lamp.x) < 24) return true;
    }
    return false;
  }

  private bankNeedsRepaint(previous: Float64Array, ratio: number): boolean {
    const current = this.heightMap;
    if (current.length !== previous.length) return true;
    // Accumulate movement against the last painted surface, not the previous tick.
    // Reuse subpixel changes unless they reveal/hide a ridge or a crystal.
    const tolerance = 0.125 / ratio;
    for (let i = 0; i < current.length; i++) {
      if (Math.abs(current[i] - previous[i]) >= tolerance) return true;
    }
    for (let i = 4; i < current.length - 4; i += 4) {
      if (current[i] < 28 && previous[i] < 28) continue;
      const slope = current[i + 4] - current[i - 4];
      const oldSlope = previous[i + 4] - previous[i - 4];
      if ((current[i] >= 28 && slope >= .68) !== (previous[i] >= 28 && oldSlope >= .68) ||
          (current[i] >= 28 && slope <= -.68) !== (previous[i] >= 28 && oldSlope <= -.68)) return true;
    }
    for (let i = 5; i < current.length - 3; i += 6 + i % 7) {
      if ((current[i] >= 34) !== (previous[i] >= 34)) return true;
    }
    return false;
  }

  public draw(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    theme: ThemePalette,
    time: number
  ): void {
    // The physical surface still updates every tick. Repaint only its shallow
    // foreground strip at up to 30 Hz and reuse it for intervening frames.
    const top = Math.max(0, height - MAX_SNOW_HEIGHT - 3);
    const ratio = ctx.canvas.width / width;
    let layer = this.bankLayer;
    const rebuilt = !layer || layer.width !== width || layer.height !== height || layer.ratio !== ratio || layer.theme !== theme;
    if (!layer || rebuilt) {
      const canvas = layer?.canvas ?? ctx.canvas.ownerDocument.createElement('canvas');
      canvas.width = ctx.canvas.width;
      canvas.height = Math.ceil((height - top) * ratio);
      layer = this.bankLayer = { canvas, width, height, ratio, theme, checkedAt: -Infinity,
        depths: new Float64Array(this.heightMap.length) };
      this.bankPaint = undefined;
    }
    if (time - layer.checkedAt >= 1 / 30 - .002) {
      layer.checkedAt = time;
      if (rebuilt || this.bankNeedsRepaint(layer.depths, ratio)) {
        const paint = layer.canvas.getContext('2d')!;
        paint.setTransform(ratio, 0, 0, ratio, 0, -top * ratio);
        paint.clearRect(0, top, width, layer.canvas.height / ratio);
        this.paintBank(paint, width, height, theme);
        layer.depths.set(this.heightMap);
      }
    }
    ctx.drawImage(layer.canvas, 0, top, width, layer.canvas.height / ratio);
  }

  private paintBank(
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

    const pixelHeight = ctx.canvas.height;
    if (this.bankPaint?.theme !== theme || this.bankPaint.height !== height || this.bankPaint.pixelHeight !== pixelHeight) {
      const gradient = ctx.createLinearGradient(0, height - MAX_SNOW_HEIGHT, 0, height);
      gradient.addColorStop(0, '#F9FCFA');
      gradient.addColorStop(.39, theme.snowHighlight);
      gradient.addColorStop(.7, theme.snowFill);
      gradient.addColorStop(1, theme.snowShadow);
      this.bankPaint = { theme, height, pixelHeight, gradient };
    }
    ctx.fillStyle = this.bankPaint.gradient;
    ctx.fill();

    // Keep the ridge shading attached to the height map as snow is moved.
    ctx.save();
    ctx.clip();
    // Shade actual relief, leaving the cleared floor free of decorative ridges.
    const relief = (lit: boolean) => {
      ctx.beginPath();
      for (let i = 4; i < len - 4; i += 4) {
        const depth = this.heightMap[i];
        const slope = this.heightMap[i + 4] - this.heightMap[i - 4];
        if (depth < 28 || (lit ? slope < .68 : slope > -.68)) continue;
        const x = i * BUCKET_PX;
        const y = height - depth;
        const rise = Math.min(14, (depth - 25) * .29);
        const span = 11 + (i % 15) * .55;
        ctx.moveTo(x - span, y + 4.5);
        ctx.quadraticCurveTo(x - 1, y + 2, x + span * 1.3, y + 6 + Math.abs(slope) * .28);
        ctx.quadraticCurveTo(x + 2, y + 8 + rise, x - span, y + 4.5);
      }
      ctx.fill();
    };
    ctx.fillStyle = 'rgba(120,158,183,.21)';
    relief(false);
    ctx.fillStyle = 'rgba(255,253,248,.43)';
    relief(true);
    ctx.fillStyle = 'rgba(249,253,255,.61)';
    ctx.beginPath();
    for (let i = 5; i < len - 3; i += 6 + i % 7) {
      const depth = this.heightMap[i];
      if (depth < 34) continue;
      const x = i * BUCKET_PX, y = height - depth + 5 + i % 11;
      const r = .6 + (i % 5) * .25;
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r * .65, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r * .65, y);
      ctx.closePath();
    }
    ctx.fill();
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
