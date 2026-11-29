import { RoofSnow, type SnowRoof } from './RoofSnow';
import type { SnowEngine } from './SnowEngine';
import { TreeSnow, landscapeBand, type WinterTree } from './TreeSnow';
import type { ThemePalette } from '../themes/themes';
import { groundShadow, railY } from './winterArt';

type Building = 'cabin' | 'chalet' | 'house' | 'station';

function hillRidge(width: number, y: number, band: number, crest: number) {
  const curves: [number, number, number, number, number, number][] = [
    [width * .19, y - band * crest, width * .35, y + band * .21, width * .57, y],
    [width * .75, y - band * (crest + .13), width * .91, y - band * .03, width, y - band * .08]
  ];
  return { startY: y + band * .15, curves };
}

function ridgeYAt(x: number, ridge: ReturnType<typeof hillRidge>): number {
  const [first, second] = ridge.curves;
  const segment = x <= first[4] ? first : second;
  const startX = segment === first ? 0 : first[4];
  const startY = segment === first ? ridge.startY : first[5];
  const interpolate = (t: number, start: number, a: number, b: number, end: number) => {
    const u = 1 - t;
    return u * u * u * start + 3 * u * u * t * a + 3 * u * t * t * b + t * t * t * end;
  };
  let low = 0;
  let high = 1;
  for (let i = 0; i < 10; i++) {
    const t = (low + high) / 2;
    if (interpolate(t, startX, segment[0], segment[2], segment[4]) < x) low = t;
    else high = t;
  }
  return interpolate((low + high) / 2, startY, segment[1], segment[3], segment[5]);
}

export interface ChimneyAnchor { x: number; y: number }

export class SceneRenderer {
  private distant = document.createElement('canvas');
  private foreground = document.createElement('canvas');
  private wallpaper: HTMLImageElement | null = null;
  private wallpaperUrl: string | null = null;
  private key = '';
  private treeStamps = new Map<number, HTMLCanvasElement>();
  public readonly roofSnow = new RoofSnow();
  public lamps: { x: number; y: number }[] = [];
  private roofGeometry: Omit<SnowRoof, 'mass'>[] = [];
  private chimneys: ChimneyAnchor[] = [];
  private enabled = false;
  public readonly treeSnow = new TreeSnow();

  public hitTree(x: number, y: number): WinterTree | undefined {
    return this.enabled ? this.treeSnow.hit(x, y) : undefined;
  }
  private layerTop = 0;

  public setCustomWallpaper(url: string | null): void {
    if (url === this.wallpaperUrl) return;
    this.wallpaperUrl = url;
    this.wallpaper = null;
    if (!url) return;
    const image = new Image();
    image.onload = () => { if (this.wallpaperUrl === url) this.wallpaper = image; };
    image.src = url;
  }

  public getChimneys(): readonly ChimneyAnchor[] {
    return this.enabled ? this.chimneys : [];
  }

  private drawHill(ctx: CanvasRenderingContext2D, w: number, h: number, depth: number, crest: number, color: string, foot: string): void {
    const unit = landscapeBand(h);
    const y = h - depth * unit;
    const fill = ctx.createLinearGradient(0, y - unit * 0.25, 0, h);
    fill.addColorStop(0, color);
    fill.addColorStop(1, foot);
    ctx.fillStyle = fill;
    ctx.beginPath();
    const ridge = hillRidge(w, y, unit, crest);
    ctx.moveTo(0, ridge.startY);
    for (const curve of ridge.curves) ctx.bezierCurveTo(...curve);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  }

  private drawTree(ctx: CanvasRenderingContext2D, theme: ThemePalette, tree: WinterTree): void {
    const snowStep = Math.round(tree.snow / 8);
    const key = snowStep * 9 + tree.tone * 3 + ['back', 'middle', 'front'].indexOf(tree.layer);
    let stamp = this.treeStamps.get(key);
    if (!stamp) {
      stamp = document.createElement('canvas');
      stamp.width = 112;
      stamp.height = 156;
      const paint = stamp.getContext('2d')!;
      paint.setTransform(2, 0, 0, 2, 56, 136);
      if (tree.layer === 'front') groundShadow(paint, 25);
      this.paintTree(paint, theme, snowStep / 12, tree.tone);
      this.treeStamps.set(key, stamp);
    }
    ctx.save();
    ctx.translate(tree.x, tree.y);
    ctx.scale(tree.scale * tree.width, tree.scale);
    ctx.rotate(0.023 * tree.snow / 96 + Math.sin(tree.sway * 24) * tree.sway * tree.impulse * 0.22);
    ctx.drawImage(stamp, -28, -68, 56, 78);
    ctx.restore();
  }

  private paintTree(ctx: CanvasRenderingContext2D, theme: ThemePalette, load: number, tone: number): void {
    ctx.fillStyle = '#9B9184';
    ctx.fillRect(-2, -16, 4, 17);
    for (let i = 2; i >= 0; i--) {
      const top = -65 + i * 13;
      const spread = 12 + i * 4;
      const bough = ctx.createLinearGradient(-spread, top + 8, spread, top + 29);
      bough.addColorStop(0, theme.pineLight);
      bough.addColorStop(tone === 0 ? .44 : tone === 1 ? .67 : .91, theme.pineDark);
      bough.addColorStop(1, theme.pineDark);
      ctx.fillStyle = bough;
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.bezierCurveTo(spread * 0.14, top + 10, spread * 0.68, top + 21, spread, top + 29);
      ctx.quadraticCurveTo(spread * 0.28, top + 34, -spread, top + 29);
      ctx.quadraticCurveTo(-spread * 0.32, top + 19, 0, top);
      ctx.fill();
      if (load < .025) continue;
      const edge = 0.45 + load * .49;
      const bank = ctx.createLinearGradient(0, top + 10, 0, top + 25 + load * 6);
      bank.addColorStop(0, theme.snowHighlight);
      bank.addColorStop(.72, theme.snowFill);
      bank.addColorStop(1, theme.snowShadow);
      const snowAlpha = .69 + load * .31;
      ctx.globalAlpha *= snowAlpha;
      ctx.fillStyle = bank;
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.quadraticCurveTo(spread * 0.32, top + 14, spread * edge, top + 22);
      ctx.quadraticCurveTo(spread * 0.23, top + 24 + load * 7, -1, top + 18 + load * 5);
      ctx.quadraticCurveTo(-spread * 0.25, top + 23, -spread * edge * .89, top + 21);
      ctx.quadraticCurveTo(-spread * 0.20, top + 12, 0, top);
      ctx.fill();
      ctx.globalAlpha /= snowAlpha;
    }
  }

  private drawHouse(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, theme: ThemePalette, kind: Building): void {
    const width = { cabin: 43, chalet: 53, house: 39, station: 78 }[kind];
    const wall = { cabin: 24, chalet: 25, house: 43, station: 23 }[kind];
    const rise = { cabin: 23, chalet: 35, house: 22, station: 16 }[kind];
    const half = width / 2;
    const roof = half + (kind === 'chalet' ? 11 : 6);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    groundShadow(ctx, roof + 19, .24);
    if (kind === 'station') {
      ctx.fillStyle = '#9EAEB5';
      ctx.beginPath();
      ctx.roundRect(-52, -1, 104, 5, 2);
      ctx.fill();
    }
    ctx.fillStyle = kind === 'house' ? '#D9C6B8' : theme.cottageWood;
    ctx.beginPath();
    ctx.roundRect(-half, -wall, width, wall + 1, [0, 0, 2, 2]);
    ctx.fill();
    if (kind === 'cabin' || kind === 'chalet') {
      ctx.strokeStyle = 'rgba(119,93,83,.23)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let line = 5; line < wall; line += 5) {
        ctx.moveTo(-half + 1, -line);
        ctx.lineTo(half - 1, -line);
      }
      ctx.stroke();
    }
    const chimneyX = kind === 'chalet' ? -half * .64 : half * .63;
    const chimneyTop = -wall - rise * .82;
    ctx.fillStyle = '#B19686';
    ctx.fillRect(chimneyX - 3, chimneyTop, 6, -wall - chimneyTop + 1);
    ctx.fillStyle = theme.cottageRoof;
    ctx.fillRect(chimneyX - 4, chimneyTop, 8, 2);
    ctx.fillStyle = '#A58D87';
    ctx.beginPath();
    ctx.moveTo(-roof, -wall + 3);
    ctx.lineTo(0, -wall - rise + 2);
    ctx.lineTo(roof, -wall + 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = theme.cottageRoof;
    ctx.beginPath();
    ctx.moveTo(-roof, -wall);
    ctx.quadraticCurveTo(-roof * .48, -wall - rise * .53, -3, -wall - rise);
    ctx.quadraticCurveTo(0, -wall - rise - 2, 4, -wall - rise + 1);
    ctx.quadraticCurveTo(roof * .53, -wall - rise * .49, roof, -wall);
    ctx.quadraticCurveTo(roof * .47, -wall + 4, 0, -wall + .3);
    ctx.quadraticCurveTo(-roof * .48, -wall + 4, -roof, -wall);
    ctx.fill();

    ctx.fillStyle = '#9E8579';
    ctx.beginPath();
    ctx.roundRect(-4, -13, 8, 14, [2, 2, 0, 0]);
    ctx.fill();
    const windows = kind === 'house' ? [[-11,-14],[10,-14],[-11,-33],[10,-33]]
      : kind === 'station' ? [[-27,-14],[-15,-14],[15,-14],[27,-14]] : [[-13,-14],[13,-14]];
    for (const [wx, wy] of windows) {
      const light = ctx.createRadialGradient(wx, wy, 2, wx, wy, 12);
      light.addColorStop(0, 'rgba(255,189,80,.62)');
      light.addColorStop(1, 'rgba(255,192,85,0)');
      ctx.fillStyle = light;
      ctx.fillRect(wx - 12, wy - 12, 24, 24);
      ctx.fillStyle = '#AB8767';
      ctx.fillRect(wx - 5, wy - 5, 10, 10);
      ctx.fillStyle = '#FFD38A';
      ctx.fillRect(wx - 4, wy - 4, 8, 8);
      ctx.fillStyle = '#FFF2C3';
      ctx.fillRect(wx - 3.5, wy - 3.5, 7, 3);
      ctx.fillStyle = '#B8936D';
      ctx.fillRect(wx - .4, wy - 4, .8, 8);
      ctx.fillRect(wx - 4, wy - .4, 8, .8);
    }
    if (kind === 'station') {
      ctx.fillStyle = '#71898C';
      ctx.beginPath();
      ctx.roundRect(-13, -24, 26, 5, 1.3);
      ctx.fill();
      ctx.fillStyle = '#F0E9D9';
      ctx.font = '3.4px Segoe UI';
      ctx.textAlign = 'center';
      ctx.fillText('İSTASYON', 0, -20.2);
      ctx.fillStyle = '#857D73';
      ctx.fillRect(-48, -11, 1.5, 11);
      ctx.fillRect(46, -11, 1.5, 11);
      ctx.fillStyle = '#F4EEE9';
      ctx.fillRect(-50, -13, 16, 2.5);
      ctx.fillRect(34, -13, 16, 2.5);
      ctx.strokeStyle = '#E7D7AE';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-46, 2);
      ctx.lineTo(46, 2);
      ctx.stroke();
    }
    ctx.restore();
    if (kind !== 'station') this.roofGeometry.push({ x, y: y - wall * scale, width: roof * scale, height: rise * scale });
    if (kind !== 'station') this.chimneys.push({ x: x + chimneyX * scale, y: y + chimneyTop * scale });
  }

  private drawPaths(ctx: CanvasRenderingContext2D, width: number, height: number, band: number): void {
    const x = (at: number) => width * at;
    const y = (depth: number) => height - band * depth;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(3, Math.min(8, width * .004));
    ctx.strokeStyle = 'rgba(144,164,181,.28)';
    ctx.beginPath();
    ctx.moveTo(x(.204), y(.26));
    ctx.bezierCurveTo(x(.243), y(.15), x(.289), y(.13), x(.367), y(.16));
    ctx.moveTo(x(.39), y(.17));
    ctx.bezierCurveTo(x(.46), y(.22), x(.505), y(.12), x(.58), y(.19));
    ctx.moveTo(x(.603), y(.21));
    ctx.bezierCurveTo(x(.668), y(.29), x(.72), y(.20), x(.767), y(.36));
    ctx.moveTo(x(.488), y(.185));
    ctx.quadraticCurveTo(x(.55), y(.29), x(.548), y(.35));
    ctx.moveTo(x(.547), y(.39));
    ctx.quadraticCurveTo(x(.537), y(.445), x(.55), y(.48));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(251,252,253,.56)';
    ctx.lineWidth *= .48;
    ctx.beginPath();
    ctx.moveTo(x(.291), y(.133));
    ctx.quadraticCurveTo(x(.322), y(.134), x(.351), y(.146));
    ctx.moveTo(x(.584), y(.18));
    ctx.quadraticCurveTo(x(.611), y(.19), x(.629), y(.23));
    ctx.stroke();
    ctx.restore();
  }

  private drawFence(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, lean: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(lean);
    ctx.lineCap = 'round';
    for (const rail of [-6, -10]) {
      ctx.strokeStyle = '#AC998A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, rail);
      ctx.lineTo(31, rail - 1.6);
      ctx.stroke();
      ctx.strokeStyle = '#F3F5F5';
      ctx.lineWidth = .7;
      ctx.beginPath();
      ctx.moveTo(0, rail - .8);
      ctx.lineTo(30, rail - 2.3);
      ctx.stroke();
    }
    for (let post = 0; post <= 30; post += 10) {
      ctx.fillStyle = '#9B887C';
      ctx.fillRect(post, -13 - post * .05, 2.3, 13);
      ctx.fillStyle = '#F5F5F4';
      ctx.fillRect(post, -13 - post * .05, 2.3, 1.6);
    }
    ctx.restore();
  }

  private drawLamp(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    groundShadow(ctx, 9, .15);
    ctx.fillStyle = '#77878C';
    ctx.fillRect(-.85, -18, 1.7, 19);
    ctx.fillRect(-3.5, -21, 7, 6);
    const glow = ctx.createRadialGradient(0, -18, 1, 0, -18, 13);
    glow.addColorStop(0, 'rgba(255,204,113,.57)');
    glow.addColorStop(1, 'rgba(255,204,113,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-13, -31, 26, 26);
    ctx.fillStyle = '#FFE3A6';
    ctx.fillRect(-2.5, -20, 5, 4);
    ctx.fillStyle = '#F3F4F1';
    ctx.fillRect(-3.5, -22, 7, 1.5);
    ctx.restore();
  }

  private rebuild(w: number, h: number, theme: ThemePalette): void {
    this.chimneys = [];
    this.lamps = [];
    this.roofGeometry = [];
    this.treeStamps.clear();
    const unit = landscapeBand(h);
    this.layerTop = Math.max(0, Math.floor(h - unit * 1.13 - 15));
    for (const layer of [this.distant, this.foreground]) {
      layer.width = w;
      layer.height = h - this.layerTop;
    }
    const far = this.distant.getContext('2d')!;
    const near = this.foreground.getContext('2d')!;
    far.translate(0, -this.layerTop);
    near.translate(0, -this.layerTop);
    this.drawHill(far, w, h, 0.91, 0.24, theme.farHill, '#CBDDE6');
    this.drawHill(far, w, h, 0.77, 0.19, theme.midHill, '#D7E5EC');
    this.treeSnow.layout(w, h);
    const backRidge = hillRidge(w, h - unit * .91, unit, .24);
    for (const tree of this.treeSnow.trees) {
      if (tree.layer === 'back') tree.y = Math.max(tree.y, ridgeYAt(tree.x, backRidge) + 5);
    }

    const houseScale = Math.min(1.1, Math.max(.48, Math.min(h / 720, w / 980)));
    this.drawHouse(far, w * .548, railY(w * .548, w, h) - 7, houseScale * .96, theme, 'station');
    far.lineCap = 'round';
    for (const [offset, color, thickness] of [[3, '#B9CBD4', 7], [5, '#A7B6BD', 1], [0, '#98AAB5', 1]] as const) {
      far.strokeStyle = color;
      far.lineWidth = thickness;
      far.beginPath();
      far.moveTo(0, railY(0, w, h) + offset);
      for (let x = 12; x < w; x += 12) far.lineTo(x, railY(x, w, h) + offset);
      far.lineTo(w, railY(w, w, h) + offset);
      far.stroke();
    }
    far.strokeStyle = '#A1A9A9';
    far.lineWidth = 1;
    far.beginPath();
    for (let x = 4; x < w; x += 12) {
      const y = railY(x, w, h);
      far.moveTo(x - 2, y + 6);
      far.lineTo(x + 1, y + 1);
    }
    far.stroke();

    this.drawHill(near, w, h, .51, .32, theme.nearHill, '#EAF1F3');
    this.drawHill(near, w, h, .30, .23, '#F4F6F5', '#DBE8EE');
    this.drawPaths(near, w, h, unit);
    const village = [
      [.119,.349,.74,'cabin'], [.173,.279,1.02,'chalet'], [.225,.379,.85,'house'],
      [.282,.277,.74,'cabin'], [.764,.372,1.04,'house'], [.818,.306,.86,'chalet'],
      [.889,.35,.72,'cabin']
    ] as const;
    for (const [x, depth, scale, kind] of [...village].sort((a, b) => b[1] - a[1])) {
      this.drawHouse(near, w * x, h - unit * depth, houseScale * scale, theme, kind);
    }
    for (const [x, depth, lean] of [[.146,.231,.09],[.233,.356,-.045],[.788,.289,.08],[.855,.291,-.07]]) {
      this.drawFence(near, w * x, h - unit * depth, houseScale * .90, lean);
    }
    for (const [x, depth] of [[.211,.24],[.299,.142],[.493,.179],[.549,.422],[.742,.329],[.832,.266]]) {
      this.drawLamp(near, w * x, h - unit * depth, houseScale * .88);
      this.lamps.push({ x: w * x, y: h - unit * depth - 18 * houseScale * .88 });
    }
    this.roofSnow.layout(this.roofGeometry);
  }

  public hitRoof(x: number, y: number) {
    return this.enabled ? this.roofSnow.hit(x, y) : undefined;
  }

  public draw(ctx: CanvasRenderingContext2D, w: number, h: number, theme: ThemePalette, opacity: number, wallpaperOpacity: number): void {
    const key = [w, h, theme.id].join(':');
    if (key !== this.key) {
      this.key = key;
      this.rebuild(w, h, theme);
    }
    this.enabled = opacity > 0;
    ctx.save();
    const image = this.wallpaper;
    if (image) {
      const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
      const dw = image.naturalWidth * scale;
      const dh = image.naturalHeight * scale;
      ctx.globalAlpha = wallpaperOpacity;
      ctx.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }
    if (this.enabled) {
      if (!this.wallpaperUrl) {
        const veil = ctx.createLinearGradient(0, h * .44, 0, h);
        veil.addColorStop(0, 'rgba(221,210,243,0)');
        veil.addColorStop(.55, 'rgba(224,216,244,.075)');
        veil.addColorStop(1, 'rgba(187,220,236,.24)');
        ctx.globalAlpha = opacity;
        ctx.fillStyle = veil;
        ctx.fillRect(0, h * .44, w, h * .56);
      }
      ctx.globalAlpha = this.sceneryAlpha(opacity);
      ctx.drawImage(this.distant, 0, this.layerTop);
      this.drawTrees(ctx, theme, 'back');
    }
    ctx.restore();
  }

  public sceneryAlpha(opacity: number): number {
    return Math.sqrt(opacity);
  }

  private drawTrees(ctx: CanvasRenderingContext2D, theme: ThemePalette, layer: WinterTree['layer']): void {
    ctx.save();
    ctx.globalAlpha *= layer === 'back' ? .72 : layer === 'middle' ? .88 : 1;
    for (const tree of this.treeSnow.trees) {
      if (tree.layer === layer) this.drawTree(ctx, theme, tree);
    }
    ctx.restore();
  }

  public drawForeground(ctx: CanvasRenderingContext2D, opacity: number, theme: ThemePalette, snow: SnowEngine): void {
    if (!this.enabled) return;
    ctx.save();
    ctx.globalAlpha = this.sceneryAlpha(opacity);
    ctx.drawImage(this.foreground, 0, this.layerTop);
    for (const roof of this.roofSnow.roofs) {
      if (roof.mass < 2) continue;
      ctx.strokeStyle = theme.snowHighlight;
      ctx.lineWidth = .7 + roof.mass * .026;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(roof.x - roof.width * .86, roof.y - roof.height * .08);
      ctx.quadraticCurveTo(roof.x - roof.width * .36, roof.y - roof.height * .65, roof.x, roof.y - roof.height);
      ctx.quadraticCurveTo(roof.x + roof.width * .42, roof.y - roof.height * .59, roof.x + roof.width * .86, roof.y - roof.height * .08);
      ctx.stroke();
    }
    for (const slide of this.roofSnow.slides) {
      const y = slide.y + (snow.getSurfaceY(slide.x) - slide.y) * slide.progress ** 1.8;
      ctx.fillStyle = theme.snowHighlight;
      ctx.beginPath();
      ctx.ellipse(slide.x, y, Math.min(10, 3 + slide.mass * .055), 3, .17, 0, Math.PI * 2);
      ctx.fill();
    }
    this.drawTrees(ctx, theme, 'middle');
    this.drawTrees(ctx, theme, 'front');
    for (const { tree, time, duration, ground, mass } of this.treeSnow.getFallingSnow()) {
      const progress = 1 - time / duration;
      const branchY = tree.y - tree.scale * 32;
      const dropY = branchY + (ground - branchY) * progress ** 1.65;
      ctx.fillStyle = theme.snowHighlight;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const radius = Math.min(4.8, 1.6 + mass / 25) * (1 - i * .11);
        const x = tree.x + Math.sin(i * 2.3 + progress * 4) * (5 + progress * 8);
        const y = Math.min(ground - radius, dropY - (i % 3) * 5);
        ctx.moveTo(x + radius, y);
        ctx.ellipse(x, y, radius, radius * .82, .15, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.restore();
  }
}
