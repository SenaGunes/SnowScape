import { RoofSnow, type SnowRoof } from './RoofSnow';
import type { SnowEngine } from './SnowEngine';
import { TreeSnow, landscapeBand, type WinterTree } from './TreeSnow';
import type { ThemePalette } from '../themes/themes';
import { groundShadow, railY } from './winterArt';
import { drawOrnament } from './ornamentArt';
import type { WinterReward } from '../../shared/winterCollection';
import { ORNAMENT_KINDS } from '../../shared/ornaments';

const PLAZA_TREE_SCALE = 1.28 * 1.4 * 1.2 * 1.10 * 1.10;
const PLAZA_TREE_WIDTH = 1.11;
const PLAZA_ORNAMENT_SCALE = .85 * 1.10 * 1.10;
// Keep slot order stable. Saves reference an index, not the former screen coordinates.
const PLAZA_BRANCH_ANCHORS = [[0,-53,0], [-4,-48,0], [4,-46,0], [0,-41,1], [-6,-37,1], [7,-35,1],
  [-7,-29,2], [8,-28,2], [-12,-15,2], [-5,-19,2], [5,-17,2], [12,-14,2]] as const;

type Building = 'cabin' | 'chalet' | 'house' | 'station';
type DriftBank = { x: number; y: number; span: number; scale: number };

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

interface VillageWindow { x: number; y: number; scale: number; phase: number; lit: boolean; nextChange: number }

interface VillageHouse {
  id: string;
  x: number;
  ground: number;
  scale: number;
  windows: VillageWindow[];
}

interface ForestLayer {
  trees: WinterTree[];
  canvas: HTMLCanvasElement;
  paintedAngles: Float64Array;
  paintedSnow: Uint8Array;
  angles: Float64Array;
  top: number;
  bottom: number;
  ratio: number;
  opacity: number;
}

export class SceneRenderer {
  private distant = document.createElement('canvas');
  private foreground = document.createElement('canvas');
  private wallpaper: HTMLImageElement | null = null;
  private wallpaperUrl: string | null = null;
  private layoutWidth = 0;
  private layoutHeight = 0;
  private layoutTheme?: ThemePalette;
  private veilPaint?: { height: number; pixelHeight: number; gradient: CanvasGradient };
  private forest = new Map<WinterTree['layer'], ForestLayer>();
  private treeStamps = new Map<number, HTMLCanvasElement>();
  private windowGlowStamp: HTMLCanvasElement | null = null;
  private driftStamps: HTMLCanvasElement[] = [];
  private driftBanks: DriftBank[] = [];
  public readonly roofSnow = new RoofSnow();
  public lamps: { x: number; y: number }[] = [];
  private roofGeometry: Omit<SnowRoof, 'mass'>[] = [];
  private chimneys: ChimneyAnchor[] = [];
  private enabled = false;
  private houses: VillageHouse[] = [];
  private elapsed = 0;
  private installedOrnaments = 0;
  private breeze = 0;
  /** Reserved attachment points for the Stage 3 tree ornaments. */
  public plazaOrnamentSlots: { x: number; y: number; branch: number }[] = [];
  private plazaTreeBase = { x: 0, y: 0, scale: 1 };

  public hitOrnamentSlot(x: number, y: number, placed: readonly (number | null)[]): number {
    if (!this.enabled) return -1;
    let closest = Math.max(8, 13 * 1.10 * 1.10 * this.plazaTreeBase.scale / 1.1) ** 2;
    let slot = -1;
    this.plazaOrnamentSlots.forEach((point, index) => {
      if (placed[index] != null) return;
      const distance = (point.x - x) ** 2 + (point.y - y) ** 2;
      if (distance < closest) { closest = distance; slot = index; }
    });
    return slot;
  }
  public readonly treeSnow = new TreeSnow();

  public getVillageSnapshot() {
    const windows = this.houses.flatMap((house) => house.windows);
    return {
      houses: this.houses.length,
      windows: windows.length,
      litWindows: windows.filter((window) => window.lit).length,
      ornamentSlots: this.plazaOrnamentSlots.length,
      ornamentsInstalled: this.installedOrnaments,
      lamps: this.lamps.length,
      chimneys: this.chimneys.length
    };
  }

  public update(dt: number, windStrength = 0): void {
    this.elapsed += dt;
    this.breeze += (Math.max(-1, Math.min(1, windStrength / 20)) - this.breeze) * Math.min(1, dt * .7);
    for (const house of this.houses) {
      for (const window of house.windows) {
        window.nextChange -= dt;
        if (window.nextChange > 0) continue;
        window.lit = !window.lit;
        window.nextChange = window.lit ? 16 + window.phase * 23 : 4 + window.phase * 11;
      }
    }
  }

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

  private drawTree(ctx: CanvasRenderingContext2D, theme: ThemePalette, tree: WinterTree, layer: number,
    ratio: number, top: number, angle: number): void {
    const snowStep = Math.round(tree.snow / 8);
    const key = snowStep * 9 + tree.tone * 3 + layer;
    let stamp = this.treeStamps.get(key);
    if (!stamp) {
      stamp = document.createElement('canvas');
      stamp.width = 112;
      stamp.height = 156;
      const paint = stamp.getContext('2d')!;
      paint.setTransform(2, 0, 0, 2, 56, 136);
      groundShadow(paint, 24, tree.layer === 'front' ? .24 : tree.layer === 'middle' ? .15 : .09);
      this.paintTree(paint, theme, snowStep / 12, tree.tone);
      this.treeStamps.set(key, stamp);
    }
    const cosine = Math.cos(angle), sine = Math.sin(angle);
    const scaleY = tree.scale * ratio, scaleX = scaleY * tree.width;
    ctx.setTransform(scaleX * cosine, scaleY * sine, -scaleX * sine, scaleY * cosine,
      tree.x * ratio, (tree.y - top) * ratio);
    ctx.drawImage(stamp, -28, -68, 56, 78);
  }

  private paintTree(ctx: CanvasRenderingContext2D, theme: ThemePalette, load: number, tone: number, plaza = false): void {
    if (plaza) {
      const bark = ctx.createLinearGradient(-2, -3, 2, 0);
      bark.addColorStop(0, '#897E71'); bark.addColorStop(.64, '#AF9F8C'); bark.addColorStop(1, '#877D70');
      ctx.fillStyle = bark;
    } else ctx.fillStyle = '#9B9184';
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
      if (plaza) {
        ctx.strokeStyle = 'rgba(80,117,111,.42)';
        ctx.lineWidth = .72;
        ctx.beginPath();
        ctx.moveTo(-spread * .68, top + 27); ctx.quadraticCurveTo(-spread * .23, top + 30.9, -2, top + 27.3);
        ctx.moveTo(1, top + 27.9); ctx.quadraticCurveTo(spread * .4, top + 30, spread * .77, top + 27.6);
        ctx.stroke();
      }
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

  private drawHouse(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, scale: number, theme: ThemePalette, kind: Building): void {
    const width = { cabin: 43, chalet: 53, house: 39, station: 78 }[kind];
    const wall = { cabin: 24, chalet: 25, house: 43, station: 23 }[kind];
    const rise = { cabin: 23, chalet: 35, house: 22, station: 16 }[kind];
    const half = width / 2;
    const roof = half + (kind === 'chalet' ? 11 : 6);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    groundShadow(ctx, roof + 19, .24);
    groundShadow(ctx, half * .89, .18);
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
      ctx.fillStyle = '#AB8767';
      ctx.fillRect(wx - 5, wy - 5, 10, 10);
      ctx.fillStyle = '#AAB8B7';
      ctx.fillRect(wx - 4, wy - 4, 8, 8);
      ctx.fillStyle = '#DDE4DF';
      ctx.fillRect(wx - 3.5, wy - 3.5, 7, 3);
      ctx.fillStyle = '#B8936D';
      ctx.fillRect(wx - .4, wy - 4, .8, 8);
      ctx.fillRect(wx - 4, wy - .4, 8, .8);
    }
    // Keep framing outside the illuminated panes so it reads in either light state.
    if (kind !== 'station') {
      const porchX = kind === 'chalet' ? -17 : -8;
      const porchWidth = kind === 'chalet' ? 34 : 16;
      ctx.fillStyle = kind === 'house' ? '#829694' : '#A58A78';
      for (const [wx, wy] of windows) {
        ctx.fillRect(wx - 6, wy + 4.5, 12, 1.8);
        if (kind === 'house') {
          ctx.fillRect(wx - 7, wy - 5, 2, 10);
          ctx.fillRect(wx + 5, wy - 5, 2, 10);
        }
      }
      if (kind === 'chalet') {
        ctx.fillStyle = '#A38B7B';
        ctx.fillRect(-half, -wall + 1, width, 2);
        ctx.fillRect(-half + 2, -wall + 3, 3, wall - 3);
        ctx.fillRect(half - 5, -wall + 3, 3, wall - 3);
      }
      ctx.fillStyle = '#A58A78';
      ctx.fillRect(porchX, -4, porchWidth, 3);
      ctx.fillRect(-6, -1, 12, 2);
      ctx.fillRect(-7, 1, 14, 1.5);
      ctx.fillStyle = '#8E786B';
      if (kind === 'chalet') {
        ctx.fillRect(porchX + 1, -9, 1.5, 6);
        ctx.fillRect(-16, -8, 8, 1.4);
        ctx.fillRect(8, -8, 8, 1.4);
        ctx.fillRect(15, -9, 1.5, 6);
      } else {
        ctx.fillRect(-6, -15, 12, 2);
        ctx.fillStyle = theme.cottageRoof;
        ctx.fillRect(-6, -16, 12, 1.5);
      }
      if (kind === 'cabin') {
        ctx.fillStyle = '#887365';
        for (let log = 0; log < 3; log++) {
          ctx.beginPath();
          ctx.roundRect(-half - 5 + log * 3, -3 - (log % 2) * 3, 8, 2.4, 1.2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = '#9A8170';
        ctx.fillRect(half + 5, -11, 1.4, 11);
        ctx.beginPath();
        ctx.roundRect(half + 1, -13, 9, 5, 1.5);
        ctx.fill();
        ctx.fillStyle = '#F3F5F3';
        ctx.fillRect(half + 1, -13, 9, 1.4);
      }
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
    this.houses.push({ id, x, ground: y, scale, windows: windows.map(([wx, wy], index) => ({
      x: x + wx * scale,
      y: y + wy * scale,
      scale,
      phase: ((id.charCodeAt(0) + index * 7) % 13) / 13,
      lit: (id.charCodeAt(id.length - 1) + index) % 3 !== 0,
      nextChange: 6 + ((id.charCodeAt(0) + index * 11) % 19)
    })) });
    if (kind !== 'station') this.roofGeometry.push({ x, y: y - wall * scale, width: roof * scale, height: rise * scale });
    if (kind !== 'station') this.chimneys.push({ x: x + chimneyX * scale, y: y + chimneyTop * scale });
  }

  private drawPlaza(ctx: CanvasRenderingContext2D, w: number, h: number, unit: number, theme: ThemePalette, scale: number): void {
    const x = w * .515;
    const y = h - unit * .35;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    const packedSnow = ctx.createLinearGradient(0, -18, 0, 26);
    packedSnow.addColorStop(0, '#D3DFE3');
    packedSnow.addColorStop(.64, '#E6EDF0');
    packedSnow.addColorStop(1, '#F0F4F4');
    ctx.fillStyle = packedSnow;
    ctx.beginPath();
    ctx.moveTo(-119, 7);
    ctx.bezierCurveTo(-122, -7, -67, -16, -18, -17);
    ctx.bezierCurveTo(42, -22, 116, -10, 123, 6);
    ctx.bezierCurveTo(130, 17, 84, 29, 24, 26);
    ctx.bezierCurveTo(-32, 30, -111, 23, -119, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.66)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-108, 15);
    ctx.quadraticCurveTo(-72, 25, -34, 24);
    ctx.moveTo(40, 25);
    ctx.quadraticCurveTo(95, 24, 116, 14);
    ctx.stroke();

    ctx.save();
    ctx.translate(-37, -3);
    groundShadow(ctx, 56, .19);
    ctx.fillStyle = '#C8A892';
    ctx.beginPath(); ctx.roundRect(-70, -29, 62, 29, 3); ctx.fill();
    ctx.fillStyle = '#B39480';
    for (const board of [-26, -21, -16, -11, -6]) ctx.fillRect(-69, board, 60, .85);
    ctx.fillStyle = '#9A8580';
    ctx.beginPath();
    ctx.moveTo(-76, -27); ctx.lineTo(-42, -49); ctx.lineTo(-3, -27); ctx.closePath(); ctx.fill();
    ctx.fillStyle = theme.snowHighlight;
    ctx.beginPath();
    ctx.moveTo(-76, -29); ctx.quadraticCurveTo(-47, -50, -42, -50);
    ctx.quadraticCurveTo(-26, -41, -3, -29); ctx.quadraticCurveTo(-45, -25, -76, -29); ctx.fill();
    ctx.fillStyle = '#8C7368'; ctx.fillRect(-43, -17, 9, 17);
    ctx.fillStyle = '#E8BE83'; ctx.fillRect(-41, -15, 5, 6);
    for (const wx of [-56, -22]) {
      const glow = ctx.createRadialGradient(wx, -13, 2, wx, -13, 21);
      glow.addColorStop(0, 'rgba(255,193,109,.72)'); glow.addColorStop(.45, 'rgba(255,206,133,.24)');
      glow.addColorStop(1, 'rgba(255,207,121,0)');
      ctx.fillStyle = glow; ctx.fillRect(wx - 21, -34, 42, 42);
      ctx.fillStyle = '#9A7E70'; ctx.fillRect(wx - 10, -19, 20, 14);
      ctx.fillStyle = '#FFD293'; ctx.fillRect(wx - 9, -18, 18, 12);
      ctx.fillStyle = '#FFEBC1'; ctx.fillRect(wx - 8, -17, 16, 4);
      ctx.fillStyle = '#BA9574';
      ctx.fillRect(wx - .5, -18, 1, 12);
      ctx.fillRect(wx - 9, -10, 18, 1);
    }
    ctx.fillStyle = '#748B8B';
    ctx.beginPath(); ctx.roundRect(-57, -35, 34, 6, 1.5); ctx.fill();
    ctx.fillStyle = '#F7E9D1'; ctx.font = '4px Segoe UI'; ctx.textAlign = 'center'; ctx.fillText('KIŞ KAFESİ', -40, -30.5);
    ctx.fillStyle = '#C79E96';
    ctx.beginPath(); ctx.moveTo(-66, -25); ctx.lineTo(-12, -25); ctx.lineTo(-8, -20);
    ctx.quadraticCurveTo(-39, -16, -70, -20); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#EBD3C4'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let stripe = -62; stripe < -12; stripe += 7) {
      ctx.moveTo(stripe, -24); ctx.lineTo(stripe + (stripe + 39) * .12, -20);
    }
    ctx.stroke();
    ctx.fillStyle = '#A38773'; ctx.fillRect(-73, -2, 68, 4);
    ctx.fillStyle = '#C7AB92'; ctx.fillRect(-72, -2, 66, 1.2);
    ctx.fillStyle = '#927767';
    for (const seam of [-65, -54, -39, -24, -12]) ctx.fillRect(seam, -1, .75, 2.6);
    ctx.fillStyle = '#BBA18C'; ctx.fillRect(-51, 2, 25, 2); ctx.fillRect(-53, 4, 29, 1.8);
    ctx.fillStyle = theme.snowFill; ctx.fillRect(-72, -3, 15, 1.5); ctx.fillRect(-22, -3, 16, 1.5);
    ctx.restore();

    ctx.save();
    ctx.translate(12, 0);
    groundShadow(ctx, 53.2, .23);
    ctx.scale(PLAZA_TREE_SCALE * PLAZA_TREE_WIDTH, PLAZA_TREE_SCALE);
    this.paintTree(ctx, theme, .57, 2, true);
    ctx.restore();
    for (const [bx, by, angle] of [[61, -4, -.06], [82, 12, .09]]) {
      ctx.save(); ctx.translate(bx, by); ctx.rotate(angle);
      groundShadow(ctx, 15, .17);
      ctx.fillStyle = '#9A8374'; ctx.fillRect(-11, -11, 22, 3); ctx.fillRect(-11, -6, 22, 2.7);
      ctx.fillRect(-8, -10, 2, 10); ctx.fillRect(6, -10, 2, 10);
      ctx.fillStyle = theme.snowHighlight; ctx.beginPath(); ctx.roundRect(-12, -7, 24, 2.5, 1.25); ctx.fill();
      ctx.restore();
    }
    for (const [lx, ly] of [[-88, 12], [105, 1]]) {
      this.drawLamp(ctx, lx, ly, .88);
      this.lamps.push({ x: x + lx * scale, y: y + (ly - 18 * .88) * scale });
    }
    ctx.restore();
    this.plazaTreeBase = { x: x + 12 * scale, y, scale };
    this.plazaOrnamentSlots = PLAZA_BRANCH_ANCHORS
      .map(([dx, dy, branch]) => ({
        x: this.plazaTreeBase.x + dx * PLAZA_TREE_SCALE * PLAZA_TREE_WIDTH * scale,
        y: y + dy * PLAZA_TREE_SCALE * scale,
        branch
      }));
  }

  private drawVillageWindows(ctx: CanvasRenderingContext2D): void {
    if (!this.windowGlowStamp) {
      const stamp = document.createElement('canvas');
      stamp.width = stamp.height = 40;
      const paint = stamp.getContext('2d')!;
      const glow = paint.createRadialGradient(20, 20, 1, 20, 20, 19);
      glow.addColorStop(0, 'rgba(255,205,126,.78)');
      glow.addColorStop(.42, 'rgba(255,192,107,.32)');
      glow.addColorStop(1, 'rgba(255,200,126,0)');
      paint.fillStyle = glow; paint.fillRect(0, 0, 40, 40);
      this.windowGlowStamp = stamp;
    }
    ctx.save();
    const opacity = ctx.globalAlpha;
    for (const house of this.houses) {
      let lit = 0;
      for (const window of house.windows) {
        if (!window.lit) continue;
        lit++;
        const pulse = .93 + Math.sin(this.elapsed * .45 + window.phase * 8) * .07;
        const radius = 15 * window.scale;
        ctx.globalAlpha = opacity * pulse;
        ctx.drawImage(this.windowGlowStamp, window.x - radius, window.y - radius, radius * 2, radius * 2);
        const s = window.scale;
        ctx.fillStyle = '#FFD59C';
        ctx.fillRect(window.x - 3.7 * s, window.y - 3.7 * s, 7.4 * s, 7.4 * s);
        ctx.fillStyle = '#FFF0C6';
        ctx.fillRect(window.x - 3.4 * s, window.y - 3.5 * s, 6.8 * s, 2.5 * s);
        ctx.fillStyle = 'rgba(155,108,81,.52)';
        ctx.fillRect(window.x - .36 * s, window.y - 3.7 * s, .72 * s, 7.4 * s);
      }
      if (lit > 0) {
        ctx.globalAlpha = opacity * (.10 + .17 * lit / house.windows.length);
        ctx.drawImage(this.windowGlowStamp, house.x - 32 * house.scale, house.ground - 2.5 * house.scale,
          64 * house.scale, 13 * house.scale);
      }
    }
    ctx.restore();
  }

  private drawPaths(ctx: CanvasRenderingContext2D, width: number, height: number, band: number): void {
    const x = (at: number) => width * at;
    const y = (depth: number) => height - band * depth;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(3, Math.min(8, width * .004));
    ctx.strokeStyle = 'rgba(144,164,181,.28)';
    ctx.beginPath();
    ctx.moveTo(x(.173), y(.279));
    ctx.bezierCurveTo(x(.243), y(.15), x(.289), y(.13), x(.367), y(.16));
    ctx.bezierCurveTo(x(.46), y(.22), x(.505), y(.12), x(.58), y(.19));
    ctx.bezierCurveTo(x(.668), y(.29), x(.72), y(.20), x(.764), y(.372));
    ctx.moveTo(x(.488), y(.185));
    ctx.quadraticCurveTo(x(.55), y(.29), x(.548), y(.35));
    ctx.quadraticCurveTo(x(.541), y(.40), x(.515), y(.35));
    ctx.moveTo(x(.515), y(.35));
    ctx.bezierCurveTo(x(.46), y(.30), x(.37), y(.26), x(.282), y(.277));
    ctx.moveTo(x(.515), y(.35));
    ctx.bezierCurveTo(x(.60), y(.31), x(.69), y(.30), x(.764), y(.372));
    ctx.moveTo(x(.515), y(.35));
    const station = this.stationX(width);
    ctx.bezierCurveTo(x(.564), y(.43), station - 4, y(.49), station + 23, railY(station, width, height) + 3);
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

  private drawLamp(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, color = '#77878C'): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    groundShadow(ctx, 9, .15);
    ctx.save(); ctx.scale(1, .29);
    const reflection = ctx.createRadialGradient(1, 7, 1, 2, 9, 24);
    reflection.addColorStop(0, 'rgba(255,211,130,.48)');
    reflection.addColorStop(.43, 'rgba(255,223,152,.27)');
    reflection.addColorStop(1, 'rgba(255,223,159,0)');
    ctx.fillStyle = reflection; ctx.fillRect(-22, -15, 48, 48); ctx.restore();
    ctx.fillStyle = color;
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

  private drawBirdhouse(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, feeder = false): void {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    ctx.strokeStyle = '#927B6D'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -22); ctx.stroke();
    ctx.fillStyle = '#B99A82';
    if (feeder) {
      ctx.beginPath(); ctx.roundRect(-6, -24, 12, 5, 1.5); ctx.fill();
      ctx.fillStyle = '#F2F1EA'; ctx.beginPath(); ctx.ellipse(0, -24, 7, 1.8, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.roundRect(-5, -31, 10, 10, 1.5); ctx.fill();
      ctx.fillStyle = '#8B7468'; ctx.beginPath(); ctx.moveTo(-7, -30); ctx.lineTo(0, -37); ctx.lineTo(7, -30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#67767A'; ctx.beginPath(); ctx.arc(0, -26.5, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F3F5F3'; ctx.beginPath(); ctx.moveTo(-7, -31); ctx.lineTo(0, -38); ctx.lineTo(7, -31); ctx.quadraticCurveTo(0, -33, -7, -31); ctx.fill();
    }
    ctx.restore();
  }

  private drawGarden(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    for (const [dx, size, color] of [[-9,7,'#91AAA3'],[0,10,'#789A91'],[10,6,'#A3B5AC']] as const) {
      ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(dx, -size * .42, size, size * .58, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F4F6F4'; ctx.beginPath(); ctx.ellipse(dx, -size * .78, size * .85, size * .28, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  private drawEntryFootprints(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, direction: number): void {
    ctx.save(); ctx.fillStyle = 'rgba(137,158,169,.34)';
    for (let i = 0; i < 5; i++) {
      const px = x + direction * i * 6 * scale;
      const py = y + i * 2.1 * scale;
      ctx.beginPath(); ctx.ellipse(px, py, 1.6 * scale, .75 * scale, direction * .23, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  private rebuild(w: number, h: number, theme: ThemePalette): void {
    this.chimneys = [];
    this.lamps = [];
    this.roofGeometry = [];
    const previousLights = new Map(this.houses.flatMap((house) => house.windows.map((window, i) => [`${house.id}:${i}`, window] as const)));
    this.houses = [];
    this.driftStamps = [];
    this.driftBanks = [];
    this.plazaOrnamentSlots = [];
    this.treeStamps.clear();
    this.forest.clear();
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
    const stationX = this.stationX(w);
    this.drawHouse(far, 'station', stationX, railY(stationX, w, h) - 7, houseScale * .96, theme, 'station');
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
      ['west-cabin',.119,.349,.74,'cabin'], ['west-chalet',.173,.279,1.02,'chalet'], ['west-house',.225,.379,.85,'house'],
      ['hill-cabin',.282,.277,.74,'cabin'], ['east-house',.764,.372,1.04,'house'], ['east-chalet',.818,.306,.86,'chalet'],
      ['east-cabin',.889,.35,.72,'cabin']
    ] as const;
    for (const [id, x, depth, scale, kind] of [...village].sort((a, b) => b[2] - a[2])) {
      this.drawHouse(near, id, w * x, h - unit * depth, houseScale * scale, theme, kind);
      this.driftBanks.push({ x: w * x + 16 * houseScale, y: h - unit * depth + 5 * houseScale,
        span: 39, scale: houseScale * scale });
    }
    this.drawPlaza(near, w, h, unit, theme, houseScale);
    for (const [at, depth, span] of [[.085,.254,42], [.168,.164,31], [.328,.199,41], [.42,.153,49],
      [.515,.304,62], [.641,.190,46], [.744,.266,31], [.926,.219,48]]) {
      this.driftBanks.push({ x: w * at, y: h - unit * depth, span, scale: houseScale });
    }
    for (const [x, depth, scale] of [[.105,.315,.72],[.257,.253,.62],[.795,.35,.78],[.905,.327,.67]] as const) {
      this.drawGarden(near, w * x, h - unit * depth, houseScale * scale);
    }
    for (const [x, depth, direction] of [[.119,.349,1],[.173,.279,-1],[.225,.379,1],[.764,.372,-1],[.818,.306,1]] as const) {
      this.drawEntryFootprints(near, w * x, h - unit * depth + 2, houseScale, direction);
    }
    this.drawBirdhouse(near, w * .071, h - unit * .37, houseScale * .76);
    this.drawBirdhouse(near, w * .928, h - unit * .40, houseScale * .82, true);
    for (const [x, depth, lean] of [[.146,.231,.09],[.233,.356,-.045],[.788,.289,.08],[.855,.291,-.07]]) {
      this.drawFence(near, w * x, h - unit * depth, houseScale * .90, lean);
    }
    for (const [x, depth] of [[.211,.24],[.299,.142],[.742,.329],[.832,.266]]) {
      this.drawLamp(near, w * x, h - unit * depth, houseScale * .88);
      this.lamps.push({ x: w * x, y: h - unit * depth - 18 * houseScale * .88 });
    }
    this.roofSnow.layout(this.roofGeometry);
    for (const house of this.houses) house.windows.forEach((window, i) => {
      const old = previousLights.get(`${house.id}:${i}`);
      if (old) { window.lit = old.lit; window.nextChange = old.nextChange; }
    });
  }

  public hitRoof(x: number, y: number) {
    return this.enabled ? this.roofSnow.hit(x, y) : undefined;
  }

  public draw(ctx: CanvasRenderingContext2D, w: number, h: number, theme: ThemePalette, opacity: number, wallpaperOpacity: number): void {
    if (w !== this.layoutWidth || h !== this.layoutHeight || theme !== this.layoutTheme) {
      this.layoutWidth = w;
      this.layoutHeight = h;
      this.layoutTheme = theme;
      this.rebuild(w, h, theme);
    }
    this.enabled = opacity > 0;
    ctx.save();
    const image = this.wallpaper;
    if (image?.complete && image.naturalWidth > 0 && image.naturalHeight > 0) {
      const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
      const dw = image.naturalWidth * scale;
      const dh = image.naturalHeight * scale;
      ctx.globalAlpha = wallpaperOpacity;
      ctx.drawImage(image, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }
    if (this.enabled) {
      if (!this.wallpaperUrl) {
        const pixelHeight = ctx.canvas.height;
        if (this.veilPaint?.height !== h || this.veilPaint.pixelHeight !== pixelHeight) {
          const gradient = ctx.createLinearGradient(0, h * .44, 0, h);
          gradient.addColorStop(0, 'rgba(221,210,243,0)');
          gradient.addColorStop(.55, 'rgba(224,216,244,.075)');
          gradient.addColorStop(1, 'rgba(187,220,236,.24)');
          this.veilPaint = { height: h, pixelHeight, gradient };
        }
        ctx.globalAlpha = opacity;
        ctx.fillStyle = this.veilPaint.gradient;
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

  private stationX(width: number): number {
    return width * .515 + Math.min(width * .19, Math.max(width * .075, 95));
  }

  private drawTrees(ctx: CanvasRenderingContext2D, theme: ThemePalette, layer: WinterTree['layer']): void {
    let band = this.forest.get(layer);
    if (!band) {
      const trees = this.treeSnow.trees.filter((tree) => tree.layer === layer);
      const paintedAngles = new Float64Array(trees.length);
      band = { trees, paintedAngles, angles: new Float64Array(trees.length), paintedSnow: new Uint8Array(trees.length),
        canvas: ctx.canvas.ownerDocument.createElement('canvas'), ratio: 0, opacity: 0,
        top: Math.max(0, Math.min(...trees.map((tree) => tree.y - tree.scale * 80))),
        bottom: Math.min(this.layoutHeight, Math.max(...trees.map((tree) => tree.y + tree.scale * 27))) };
      this.forest.set(layer, band);
    }
    const ratio = ctx.getTransform().a;
    const index = layer === 'back' ? 0 : layer === 'middle' ? 1 : 2;
    const originalAlpha = ctx.globalAlpha;
    const opacity = originalAlpha * (index === 0 ? .72 : index === 1 ? .88 : 1);
    let repaint = band.opacity !== opacity || band.ratio !== ratio;
    const time = this.elapsed * .72;
    for (let i = 0; i < band.trees.length; i++) {
      const tree = band.trees[i];
      const angle = .023 * tree.snow / 96 + (tree.sway > 0 ? Math.sin(tree.sway * 24) * tree.sway * tree.impulse * .22 : 0)
        + Math.sin(time + tree.x * .008) * this.breeze * .008;
      band.angles[i] = angle;
      // Reuse paint only while sway stays below one eighth of a device pixel.
      if (tree.sway > 0 || band.paintedSnow[i] !== Math.round(tree.snow / 8) ||
          Math.abs(angle - band.paintedAngles[i]) * 80 * tree.scale * ratio >= .125) repaint = true;
    }
    const top = Math.floor(band.top * ratio) / ratio;
    if (repaint) {
      const pixelHeight = Math.ceil((band.bottom - top) * ratio);
      if (band.canvas.width !== ctx.canvas.width || band.canvas.height !== pixelHeight) {
        band.canvas.width = ctx.canvas.width;
        band.canvas.height = pixelHeight;
      }
      const paint = band.canvas.getContext('2d')!;
      paint.resetTransform();
      paint.clearRect(0, 0, band.canvas.width, pixelHeight);
      paint.globalAlpha = opacity;
      for (let i = 0; i < band.trees.length; i++) {
        const tree = band.trees[i];
        this.drawTree(paint, theme, tree, index, ratio, top, band.angles[i]);
        band.paintedSnow[i] = Math.round(tree.snow / 8);
      }
      band.paintedAngles.set(band.angles);
      band.opacity = opacity;
      band.ratio = ratio;
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(band.canvas, 0, top, band.canvas.width / ratio, band.canvas.height / ratio);
    ctx.globalAlpha = originalAlpha;
  }

  public drawForeground(ctx: CanvasRenderingContext2D, opacity: number, theme: ThemePalette, snow: SnowEngine,
    placed: readonly (number | null)[] = [], showSlots = false, village?: WinterReward, treeReward?: WinterReward): void {
    if (!this.enabled) return;
    ctx.save();
    ctx.globalAlpha = this.sceneryAlpha(opacity);
    ctx.drawImage(this.foreground, 0, this.layerTop);
    this.drawTerrainBanks(ctx, theme, snow);
    this.installedOrnaments = 0;
    const complete = placed.length > 0 && placed.every((id) => id !== null);
    const hasLights = placed.some((id) => id != null && ORNAMENT_KINDS[id % ORNAMENT_KINDS.length] === 'lights');
    const ornamentSize = this.plazaTreeBase.scale / 1.1;
    this.drawVillageWindows(ctx);
    if (this.plazaOrnamentSlots.length) {
      const { x, y: ground, scale } = this.plazaTreeBase;
      if (this.windowGlowStamp) {
        ctx.save();
        ctx.globalAlpha *= .28;
        ctx.drawImage(this.windowGlowStamp, x - 121 * scale, ground - 4 * scale, 96 * scale, 20 * scale);
        ctx.restore();
      }
      if ((complete || hasLights) && this.windowGlowStamp) {
        ctx.save();
        const opacity = ctx.globalAlpha;
        ctx.globalAlpha = opacity * (complete ? .38 : .20);
        ctx.drawImage(this.windowGlowStamp, x - 63 * scale, ground - 11 * scale, 126 * scale, 31 * scale);
        ctx.globalAlpha = opacity * (complete ? .17 : .09);
        ctx.drawImage(this.windowGlowStamp, x - 28 * scale, ground - 6 * scale, 88 * scale, 23 * scale);
        ctx.restore();
      }
      if (village) this.drawVillageReward(ctx, village, x + 40 * scale, ground + 10 * scale, scale, theme);
    }
    this.plazaOrnamentSlots.forEach((point, index) => {
      const id = placed[index];
      if (id != null) {
        this.installedOrnaments++;
        if (complete) {
          ctx.fillStyle = 'rgba(255,213,123,.36)';
          ctx.beginPath(); ctx.arc(point.x, point.y, ornamentSize * (6.5 + Math.sin(this.elapsed * 2 + index) * 1.5), 0, Math.PI * 2); ctx.fill();
        }
        drawOrnament(ctx, id, point.x, point.y, PLAZA_ORNAMENT_SCALE * ornamentSize, treeReward);
      } else if (showSlots) {
        ctx.strokeStyle = '#FFF1CE'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(point.x, point.y, Math.max(3, 4.4 * ornamentSize), 0, Math.PI * 2); ctx.stroke();
      }
    });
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

  private drawTerrainBanks(ctx: CanvasRenderingContext2D, theme: ThemePalette, snow: SnowEngine): void {
    if (!this.driftStamps.length) {
      this.driftStamps = [0, 1, 2].map((variant) => {
        const stamp = document.createElement('canvas');
        stamp.width = 64; stamp.height = 24;
        const paint = stamp.getContext('2d')!;
        const fill = paint.createLinearGradient(0, 4, 0, 23);
        fill.addColorStop(0, theme.snowHighlight);
        fill.addColorStop(.44, theme.snowFill);
        fill.addColorStop(1, theme.snowShadow);
        paint.fillStyle = fill;
        paint.beginPath(); paint.moveTo(0, 20);
        const crest = 19 + variant * 9;
        paint.bezierCurveTo(12, 19, crest - 10, 5 + variant, crest, 5);
        paint.bezierCurveTo(crest + 13, 4, 51, 17 - variant, 64, 19);
        paint.bezierCurveTo(52, 23, 14, 24, 0, 20); paint.fill();
        paint.strokeStyle = 'rgba(161,193,210,.57)';
        paint.lineWidth = .8; paint.lineCap = 'round';
        paint.beginPath();
        paint.moveTo(crest - 4, 11); paint.quadraticCurveTo(crest + 5, 9, crest + 14, 13);
        paint.moveTo(crest + 3, 16); paint.lineTo(crest + 8, 16.8);
        paint.stroke();
        return stamp;
      });
    }
    ctx.save();
    const opacity = ctx.globalAlpha;
    for (const [index, bank] of this.driftBanks.entries()) {
      const x = bank.x + this.breeze * 9 * bank.scale;
      const depth = snow.getHeightAt(x);
      if (depth <= 28) continue;
      const relief = Math.min(1, (depth - 28) / 32);
      const width = bank.span * bank.scale * (.64 + relief * .36);
      const height = bank.scale * (6 + relief * (13 + index % 4));
      ctx.globalAlpha = opacity * (.38 + relief * .57);
      ctx.drawImage(this.driftStamps[index % this.driftStamps.length], x - width / 2, bank.y - height * .82, width, height);
    }
    ctx.restore();
  }

  public drawRewardPreview(ctx: CanvasRenderingContext2D, reward: WinterReward, theme: ThemePalette): void {
    this.drawVillageReward(ctx, reward, 36, 53, 1.35, theme);
  }

  private drawVillageReward(ctx: CanvasRenderingContext2D, reward: WinterReward, x: number, y: number,
    scale: number, theme: ThemePalette): void {
    if (reward.kind === 'lamp') {
      this.drawLamp(ctx, x, y, 1.15 * scale, reward.color);
      return;
    }
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    groundShadow(ctx, 21, .23);
    ctx.fillStyle = reward.color;
    if (reward.kind === 'bench') {
      ctx.fillRect(-13, -12, 26, 4); ctx.fillRect(-13, -6, 26, 3);
      ctx.fillRect(-9, -9, 2, 9); ctx.fillRect(7, -9, 2, 9);
      ctx.fillStyle = theme.snowHighlight; ctx.fillRect(-13, -6, 26, 1.5);
    } else if (reward.kind === 'fence') {
      ctx.fillRect(-15, -10, 30, 2); ctx.fillRect(-15, -5, 30, 2);
      for (const at of [-13,-4,5,13]) { ctx.beginPath(); ctx.roundRect(at, -14, 2, 14, 1); ctx.fill(); }
    } else if (reward.kind === 'birdhouse' || reward.kind === 'feeder') {
      ctx.fillRect(-1, -24, 2, 24); ctx.fillRect(-6, -27, 12, reward.kind === 'birdhouse' ? 8 : 3);
      ctx.strokeStyle = theme.snowHighlight; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-8, -28); ctx.lineTo(0, -34); ctx.lineTo(8, -28); ctx.stroke();
      ctx.fillStyle = '#5E6D72'; ctx.beginPath(); ctx.arc(0, -24, 1.8, 0, 2 * Math.PI); ctx.fill();
    } else if (reward.kind === 'garden') {
      for (const [dx, dy, radius] of [[-10,-3,6],[0,-5,8],[11,-3,5]]) {
        ctx.fillStyle = reward.color; ctx.beginPath(); ctx.ellipse(dx, dy, radius, radius * .65, 0, 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = theme.snowHighlight; ctx.beginPath(); ctx.ellipse(dx, dy - 3, radius * .7, 1.5, 0, 0, 2 * Math.PI); ctx.fill();
      }
    } else {
      ctx.fillRect(-15, -21, 2, 21); ctx.fillRect(13, -22, 2, 22);
      ctx.strokeStyle = reward.color; ctx.beginPath(); ctx.moveTo(-14, -20); ctx.quadraticCurveTo(0, -8, 14, -21); ctx.stroke();
      for (let i = -2; i <= 2; i++) {
        const at = i * 5; const height = -14 - i * i;
        ctx.fillStyle = '#FFE09F'; ctx.beginPath(); ctx.ellipse(at, height, 1.7, 2.4, 0, 0, 2 * Math.PI); ctx.fill();
      }
    }
    ctx.restore();
  }
}
