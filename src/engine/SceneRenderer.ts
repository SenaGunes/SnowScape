import type { ThemePalette } from '../themes/themes';

export interface ChimneyAnchor {
  x: number;
  y: number;
}

export interface WindowAnchor {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface MistBand {
  yRatio: number;
  speed: number;
  phase: number;
  widthRatio: number;
  height: number;
}

export class SceneRenderer {
  private staticCanvas: HTMLCanvasElement;
  private staticCtx: CanvasRenderingContext2D;
  private cachedKey = '';
  private chimneys: ChimneyAnchor[] = [];
  private windows: WindowAnchor[] = [];
  private wallpaperImage: HTMLImageElement | null = null;
  private wallpaperUrl: string | null = null;
  private mistBands: MistBand[] = [
    { yRatio: 0.78, speed: 9, phase: 0.2, widthRatio: 0.45, height: 34 },
    { yRatio: 0.85, speed: -6, phase: 2.1, widthRatio: 0.52, height: 28 },
    { yRatio: 0.90, speed: 5, phase: 4.3, widthRatio: 0.38, height: 22 }
  ];

  constructor() {
    this.staticCanvas = document.createElement('canvas');
    const ctx = this.staticCanvas.getContext('2d');
    if (!ctx) throw new Error('Offscreen 2D canvas unavailable');
    this.staticCtx = ctx;
  }

  public setCustomWallpaper(url: string | null): void {
    if (url === this.wallpaperUrl) return;
    this.wallpaperUrl = url;
    this.cachedKey = '';
    if (!url) {
      this.wallpaperImage = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      this.wallpaperImage = img;
      this.cachedKey = '';
    };
    img.onerror = () => {
      this.wallpaperImage = null;
    };
    img.src = url;
  }

  public getChimneys(): ChimneyAnchor[] {
    return this.chimneys;
  }

  private drawPineTree(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    height: number,
    theme: ThemePalette
  ): void {
    const width = height * 0.56;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Tiny trunk
    ctx.fillStyle = theme.cottageWood;
    ctx.fillRect(x - width * 0.08, baseY - height * 0.12, width * 0.16, height * 0.14);

    // Three layered soft pastel tiers
    const tiers = [
      { topY: baseY - height * 0.56, botY: baseY - height * 0.1, halfW: width * 0.5, fill: theme.pineDark },
      { topY: baseY - height * 0.8, botY: baseY - height * 0.34, halfW: width * 0.4, fill: theme.pineLight },
      { topY: baseY - height, botY: baseY - height * 0.58, halfW: width * 0.28, fill: theme.pineDark }
    ];

    for (const t of tiers) {
      ctx.beginPath();
      ctx.moveTo(x, t.topY);
      ctx.quadraticCurveTo(x + t.halfW * 0.55, (t.topY + t.botY) * 0.55, x + t.halfW, t.botY);
      ctx.quadraticCurveTo(x, t.botY + 5, x - t.halfW, t.botY);
      ctx.quadraticCurveTo(x - t.halfW * 0.55, (t.topY + t.botY) * 0.55, x, t.topY);
      ctx.closePath();
      ctx.fillStyle = t.fill;
      ctx.fill();
      ctx.strokeStyle = theme.inkStroke;
      ctx.globalAlpha = 0.24;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Soft snow cap on tip
      ctx.beginPath();
      ctx.moveTo(x, t.topY);
      ctx.quadraticCurveTo(x + t.halfW * 0.32, t.topY + (t.botY - t.topY) * 0.35, x + t.halfW * 0.42, t.topY + (t.botY - t.topY) * 0.38);
      ctx.quadraticCurveTo(x, t.topY + (t.botY - t.topY) * 0.45, x - t.halfW * 0.42, t.topY + (t.botY - t.topY) * 0.38);
      ctx.quadraticCurveTo(x - t.halfW * 0.32, t.topY + (t.botY - t.topY) * 0.35, x, t.topY);
      ctx.fillStyle = theme.snowFill;
      ctx.fill();
    }

    ctx.restore();
  }

  private drawCottage(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    scale: number,
    theme: ThemePalette
  ): void {
    const w = 58 * scale;
    const h = 38 * scale;
    const roofH = 26 * scale;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Chimney
    const chimX = x + w * 0.22;
    const chimY = baseY - h - roofH * 0.85;
    const chimW = 9 * scale;
    const chimH = 18 * scale;
    ctx.fillStyle = theme.cottageWood;
    ctx.fillRect(chimX, chimY, chimW, chimH);
    ctx.strokeStyle = theme.inkStroke;
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(chimX, chimY, chimW, chimH);
    ctx.globalAlpha = 1;

    this.chimneys.push({ x: chimX + chimW * 0.5, y: chimY });

    // Cottage body
    ctx.fillStyle = theme.cottageWood;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, baseY - h, w, h, 4 * scale);
    ctx.fill();
    ctx.strokeStyle = theme.inkStroke;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Snow-covered pitched roof
    ctx.beginPath();
    ctx.moveTo(x - w * 0.62, baseY - h + 3 * scale);
    ctx.quadraticCurveTo(x - w * 0.28, baseY - h - roofH * 0.55, x, baseY - h - roofH);
    ctx.quadraticCurveTo(x + w * 0.28, baseY - h - roofH * 0.55, x + w * 0.62, baseY - h + 3 * scale);
    ctx.quadraticCurveTo(x, baseY - h + 7 * scale, x - w * 0.62, baseY - h + 3 * scale);
    ctx.closePath();
    ctx.fillStyle = theme.cottageRoof;
    ctx.fill();
    ctx.strokeStyle = theme.inkStroke;
    ctx.globalAlpha = 0.32;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Warm door
    const doorW = 11 * scale;
    const doorH = 17 * scale;
    ctx.fillStyle = theme.inkStroke;
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.roundRect(x - doorW / 2 - w * 0.14, baseY - doorH, doorW, doorH, [4 * scale, 4 * scale, 0, 0]);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Warm glowing window
    const winW = 13 * scale;
    const winH = 12 * scale;
    const winX = x + w * 0.08;
    const winY = baseY - h * 0.62;
    ctx.fillStyle = theme.windowGlow;
    ctx.beginPath();
    ctx.roundRect(winX, winY, winW, winH, 3 * scale);
    ctx.fill();
    ctx.strokeStyle = theme.inkStroke;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    ctx.stroke();
    // Window crossbars
    ctx.beginPath();
    ctx.moveTo(winX + winW / 2, winY);
    ctx.lineTo(winX + winW / 2, winY + winH);
    ctx.moveTo(winX, winY + winH / 2);
    ctx.lineTo(winX + winW, winY + winH / 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    this.windows.push({ x: winX, y: winY, w: winW, h: winH });

    ctx.restore();
  }

  private rebuildStaticLayer(
    width: number,
    height: number,
    theme: ThemePalette,
    backgroundOpacity: number,
    customWallpaperOpacity: number
  ): void {
    this.staticCanvas.width = Math.max(1, Math.floor(width));
    this.staticCanvas.height = Math.max(1, Math.floor(height));
    const ctx = this.staticCtx;
    ctx.clearRect(0, 0, width, height);

    this.chimneys = [];
    this.windows = [];

    // Optional scenic sky gradient (scaled by backgroundOpacity so desktop stays visible when low)
    if (backgroundOpacity > 0.01) {
      ctx.save();
      ctx.globalAlpha = backgroundOpacity;
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, theme.skyTop);
      skyGrad.addColorStop(0.58, theme.skyMid);
      skyGrad.addColorStop(1, theme.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Soft sun or crescent moon
      const cx = width * 0.82;
      const cy = height * 0.16;
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 90);
      glow.addColorStop(0, theme.celestialGlow);
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 90, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = theme.celestialColor;
      ctx.beginPath();
      ctx.arc(cx, cy, theme.isNight ? 20 : 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Optional user-chosen wallpaper blended softly inside SnowScape's own layer
    if (this.wallpaperImage && customWallpaperOpacity > 0.01) {
      ctx.save();
      ctx.globalAlpha = customWallpaperOpacity;
      const img = this.wallpaperImage;
      const scale = Math.max(width / img.width, height / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
      ctx.restore();
    }

    // Horizon hills along the lower area (subtle soft opacity when transparent overlay mode)
    const hillAlpha = Math.max(0.45, Math.min(1, backgroundOpacity + 0.48));
    ctx.save();
    ctx.globalAlpha = hillAlpha;

    // Far hill
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * 0.82);
    ctx.bezierCurveTo(width * 0.22, height * 0.72, width * 0.45, height * 0.86, width * 0.68, height * 0.75);
    ctx.bezierCurveTo(width * 0.84, height * 0.69, width * 0.94, height * 0.78, width, height * 0.76);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = theme.farHill;
    ctx.fill();

    // Mid hill
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * 0.87);
    ctx.bezierCurveTo(width * 0.18, height * 0.81, width * 0.36, height * 0.77, width * 0.56, height * 0.85);
    ctx.bezierCurveTo(width * 0.74, height * 0.91, width * 0.88, height * 0.79, width, height * 0.84);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = theme.midHill;
    ctx.fill();

    // Near hill
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * 0.91);
    ctx.bezierCurveTo(width * 0.25, height * 0.86, width * 0.52, height * 0.92, width * 0.78, height * 0.87);
    ctx.bezierCurveTo(width * 0.90, height * 0.85, width * 0.96, height * 0.89, width, height * 0.90);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = theme.nearHill;
    ctx.fill();

    // Soft feather fade at top of hills when in transparent overlay mode
    if (backgroundOpacity < 0.35) {
      const feather = ctx.createLinearGradient(0, height * 0.68, 0, height * 0.84);
      feather.addColorStop(0, 'rgba(255,255,255,0)');
      feather.addColorStop(1, 'rgba(255,255,255,1)');
      ctx.globalCompositeOperation = 'destination-in';
      ctx.fillStyle = feather;
      ctx.fillRect(0, height * 0.68, width, height * 0.32);
      ctx.globalCompositeOperation = 'source-over';
    }

    // Minimalist hand-drawn pine trees & cozy wooden cottages
    const treePositions = [
      { rx: 0.05, ry: 0.875, h: 66 },
      { rx: 0.09, ry: 0.865, h: 86 },
      { rx: 0.135, ry: 0.875, h: 58 },
      { rx: 0.28, ry: 0.85, h: 72 },
      { rx: 0.32, ry: 0.855, h: 54 },
      { rx: 0.67, ry: 0.885, h: 62 },
      { rx: 0.71, ry: 0.878, h: 84 },
      { rx: 0.89, ry: 0.865, h: 76 },
      { rx: 0.94, ry: 0.875, h: 60 }
    ];

    for (const tp of treePositions) {
      this.drawPineTree(ctx, width * tp.rx, height * tp.ry, tp.h, theme);
    }

    this.drawCottage(ctx, width * 0.19, height * 0.868, 0.92, theme);
    this.drawCottage(ctx, width * 0.79, height * 0.88, 1.0, theme);
    if (theme.id === 'cozy-village') {
      this.drawCottage(ctx, width * 0.48, height * 0.865, 0.8, theme);
    }

    ctx.restore();
  }

  public draw(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    timeSec: number,
    theme: ThemePalette,
    backgroundOpacity: number,
    customWallpaperOpacity: number,
    lowPowerMode: boolean
  ): void {
    const key = `${Math.floor(width)}x${Math.floor(height)}:${theme.id}:${backgroundOpacity.toFixed(2)}:${customWallpaperOpacity.toFixed(2)}:${this.wallpaperUrl ?? ''}:${Boolean(this.wallpaperImage)}`;
    if (key !== this.cachedKey) {
      this.rebuildStaticLayer(width, height, theme, backgroundOpacity, customWallpaperOpacity);
      this.cachedKey = key;
    }

    ctx.drawImage(this.staticCanvas, 0, 0);

    // Subtle warm pulse over cottage windows
    if (!lowPowerMode) {
      const pulse = 0.18 + 0.1 * Math.sin(timeSec * 1.8);
      ctx.save();
      for (const win of this.windows) {
        const cx = win.x + win.w * 0.5;
        const cy = win.y + win.h * 0.5;
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, win.w * 1.9);
        g.addColorStop(0, `rgba(255, 224, 150, ${pulse})`);
        g.addColorStop(1, 'rgba(255, 224, 150, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, win.w * 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Soft drifting mist bands across valley
    ctx.save();
    for (const band of this.mistBands) {
      const bandW = width * band.widthRatio;
      const travel = width + bandW * 1.2;
      let bx = ((timeSec * band.speed + band.phase * 180) % travel) - bandW * 0.6;
      if (bx < -bandW) bx += travel;
      const by = height * band.yRatio;
      const grad = ctx.createLinearGradient(bx, by, bx + bandW, by);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, theme.mistColor);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(bx + bandW / 2, by, bandW / 2, band.height / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
