import type { ThemePalette } from '../themes/themes';
import type { SnowEngine } from './SnowEngine';
import type { ParticleSystem } from './ParticleSystem';
import { groundShadow } from './winterArt.ts';
import type { WinterReward } from '../../shared/winterCollection';

interface SnowZone {
  start: number;
  end: number;
  density: number;
}

type PlowMode = 'approach' | 'clear' | 'deliver' | 'exit';

export interface SnowPlow {
  id: number;
  x: number;
  dir: 1 | -1;
  facing: number;
  mode: PlowMode;
  zone: SnowZone;
  entrySide: 1 | -1;
  passes: number;
  carriedSnow: number;
  wheelAngle: number;
  lastTrackX: number;
  flash: number;
  blockedFor: number;
  returnSide: 1 | -1;
  bypass: boolean;
  laneOffset: number;
  reverseRemaining: number;
  recoveryAttempts: number;
}

const DISPATCH_DEPTH = 31;
const CLEARED_DEPTH = 26;
const FLOOR = 22;
const CAPACITY = 900;
export const VEHICLE_SCALE = 1.1 * 1.20;
const BLADE_OFFSET = 21 * VEHICLE_SCALE;
const FRONT_EDGE = 30 * VEHICLE_SCALE;
const REAR_EDGE = 23 * VEHICLE_SCALE;
const OFFSCREEN_MARGIN = Math.ceil(FRONT_EDGE + 8);
const BYPASS_LANE = 45 * 1.20;
const WHEEL_RADIUS = 6.2;
const COLORS = ['#92B9C0', '#A5B9A4', '#C2A6AC'];
const COLLECTION_INSET = 52;

export class PlowSystem {
  private tracks: { x: number; life: number }[] = [];
  private active: SnowPlow[] = [];
  private fleetSize = 0;
  private nextVehicle = 0;
  private scanDelay = 0;
  private width = 0;
  private snowfall = 0;

  public setSnowfall(rate: number): void { this.snowfall = rate; }
  private deferredZone: { start: number; time: number } | null = null;

  public syncCount(count: number, width: number): void {
    const fleetSize = Math.max(0, Math.min(3, Math.round(count)));
    if (this.fleetSize === 0 && fleetSize > 0) this.scanDelay = 0;
    this.fleetSize = fleetSize;
    this.nextVehicle %= Math.max(1, fleetSize);
    if (this.width > 0 && this.width !== width) {
      const scale = width / this.width;
      for (const plow of this.active) {
        plow.x *= scale;
        plow.lastTrackX *= scale;
        plow.zone.start *= scale;
        plow.zone.end *= scale;
      }
      this.tracks = [];
    }
    this.width = width;
  }

  private collectionX(width: number, side: 1 | -1): number {
    return side === 1 ? COLLECTION_INSET : width - COLLECTION_INSET;
  }

  private findZone(snow: SnowEngine, width: number, canClear: (x: number) => boolean, accept: (zone: SnowZone) => boolean): SnowZone | null {
    const margin = COLLECTION_INSET + FRONT_EDGE + 4;
    const count = Math.max(3, Math.ceil((width - margin * 2) / 200));
    const span = (width - margin * 2) / count;
    let best: SnowZone | null = null;
    for (let i = 0; i < count; i++) {
      const start = margin + i * span;
      const end = start + span;
      const density = snow.averageDepth(start, end, canClear);
      const zone = { start, end, density };
      if (density >= DISPATCH_DEPTH && (!best || density > best.density) && accept(zone)) best = zone;
    }
    return best;
  }

  public update(
    dt: number,
    width: number,
    height: number,
    snow: SnowEngine,
    particles: ParticleSystem,
    onSnowCollected: (amount: number) => void,
    canClear: (x: number) => boolean = () => true
  ): void {
    for (const track of this.tracks) track.life -= dt * (.45 + this.snowfall * 2.4);
    while (this.tracks.length && this.tracks[0].life <= 0) this.tracks.shift();
    this.scanDelay -= dt;
    if (this.deferredZone) {
      this.deferredZone.time -= dt;
      if (this.deferredZone.time <= 0) this.deferredZone = null;
    }
    if (this.scanDelay <= 0 && this.fleetSize > 0 && this.active.length === 0) {
      this.scanDelay = 0.85;
      let entrySide: 1 | -1 = 1;
      const zone = this.findZone(snow, width, canClear, (candidate) => {
        if (candidate.start === this.deferredZone?.start) return false;
        const preferred = (candidate.start + candidate.end) / 2 < width / 2 ? 1 : -1;
        for (const side of [preferred, -preferred] as (1 | -1)[]) {
          const end = side === 1 ? candidate.start : candidate.end;
          if (this.pathOpen(side === 1 ? -OFFSCREEN_MARGIN : width + OFFSCREEN_MARGIN, end, width, canClear)) {
            entrySide = side;
            return true;
          }
        }
        return false;
      });
      if (zone) {
        const x = entrySide === 1 ? -OFFSCREEN_MARGIN : width + OFFSCREEN_MARGIN;
        this.active.push({
          id: this.nextVehicle, x, dir: entrySide, facing: entrySide, mode: 'approach', zone, entrySide,
          returnSide: entrySide, bypass: false, laneOffset: 0, reverseRemaining: 0, recoveryAttempts: 0,
          passes: 0, carriedSnow: 0, wheelAngle: 0, lastTrackX: x, flash: 0, blockedFor: 0
        });
        this.nextVehicle = (this.nextVehicle + 1) % this.fleetSize;
      }
    }
    for (const plow of [...this.active]) this.advance(plow, dt, width, height, snow, particles, onSnowCollected, canClear);
  }

  private pathOpen(from: number, to: number, width: number, canClear: (x: number) => boolean): boolean {
    const dir = Math.sign(to - from);
    if (dir === 0) return true;
    for (let x = from + dir * 5; dir * (to - x) >= 0; x += dir * 5) {
      if (x >= 0 && x <= width && !canClear(x)) return false;
    }
    return to < 0 || to > width || canClear(to);
  }

  private recover(plow: SnowPlow, width: number, canClear: (x: number) => boolean): void {
    this.deferredZone = { start: plow.zone.start, time: 7 };
    const sides = [plow.returnSide, -plow.returnSide] as (1 | -1)[];
    const reachable = sides.find((side) =>
      this.pathOpen(plow.x, side === 1 ? -OFFSCREEN_MARGIN : width + OFFSCREEN_MARGIN, width, canClear)
    );
    const alreadyRecovering = ++plow.recoveryAttempts >= 2;
    plow.returnSide = reachable ?? (plow.x < width / 2 ? 1 : -1);
    plow.bypass = reachable === undefined || alreadyRecovering;
    plow.reverseRemaining = 22 * VEHICLE_SCALE;
    plow.blockedFor = 0;
    plow.mode = plow.carriedSnow > 0 ? 'deliver' : 'exit';
  }

  private advance(plow: SnowPlow, dt: number, width: number, height: number, snow: SnowEngine,
    particles: ParticleSystem, onSnowCollected: (amount: number) => void, canClear: (x: number) => boolean): void {
    plow.flash = Math.max(0, plow.flash - dt);
    plow.facing += (plow.dir - plow.facing) * Math.min(1, dt * 12);
    if (this.fleetSize === 0 && (plow.mode === 'approach' || plow.mode === 'clear')) {
      plow.mode = plow.carriedSnow > 0 ? 'deliver' : 'exit';
    }
    const { zone, returnSide } = plow;
    const scoopAllowed = (x: number) => x >= zone.start && x <= zone.end && canClear(x);
    if (plow.bypass && plow.laneOffset < BYPASS_LANE) {
      plow.laneOffset = Math.min(BYPASS_LANE, plow.laneOffset + dt * 86);
      return;
    }
    let target: number;
    let speed: number;
    if (plow.mode === 'approach') {
      target = (plow.dir === 1 ? zone.start : zone.end) - plow.dir * BLADE_OFFSET;
      speed = 155;
    } else if (plow.mode === 'clear') {
      target = (plow.dir === 1 ? zone.end + 12 : zone.start - 12) - plow.dir * BLADE_OFFSET;
      const depth = Math.max(0, snow.getHeightAt(plow.x + plow.dir * BLADE_OFFSET) - FLOOR);
      speed = Math.max(40, 94 - depth * 1.6);
    } else if (plow.mode === 'deliver') {
      const stop = this.collectionX(width, returnSide) + returnSide * BLADE_OFFSET;
      target = returnSide === 1 ? Math.min(stop, plow.x) : Math.max(stop, plow.x);
      speed = 123;
    } else {
      target = returnSide === 1 ? -OFFSCREEN_MARGIN : width + OFFSCREEN_MARGIN;
      speed = 142;
    }

    const delta = target - plow.x;
    const movement = Math.sign(delta);
    const travelled = Math.min(Math.abs(delta), speed * dt);
    const reversing = plow.reverseRemaining > 0 && movement !== plow.dir;
    const lead = plow.x + (reversing ? REAR_EDGE : FRONT_EDGE) * movement;
    if (!plow.bypass && travelled > 0 &&
        !this.pathOpen(lead - 5 * movement, lead + movement * travelled, width, canClear)) {
      plow.blockedFor += dt;
      if (plow.blockedFor >= 1.25) this.recover(plow, width, canClear);
      return;
    }
    plow.blockedFor = 0;
    if (!reversing && plow.mode !== 'clear' && movement !== 0) plow.dir = movement as 1 | -1;
    const distance = reversing ? Math.min(travelled, 65 * dt) : travelled;
    plow.x += movement * distance;
    plow.wheelAngle += distance / (WHEEL_RADIUS * VEHICLE_SCALE) * (reversing ? -1 : 1);
    plow.reverseRemaining = Math.max(0, plow.reverseRemaining - distance);
    if (plow.mode === 'clear') {
      const bladeX = plow.x + plow.dir * BLADE_OFFSET;
      const depth = Math.max(0, snow.getHeightAt(bladeX) - FLOOR);
      const collected = snow.scoopSnow(bladeX, 16 * VEHICLE_SCALE, dt * (9 + depth * .48), FLOOR, scoopAllowed, CAPACITY - plow.carriedSnow);
      plow.carriedSnow += collected;
      if (collected > .15 && Math.random() < dt * 12) {
        particles.emitPlowSpray(bladeX, snow.getSurfaceY(bladeX, height) - 3, plow.dir, collected);
      }
    }
    if (!plow.bypass && plow.x >= 0 && plow.x <= width && Math.abs(plow.x - plow.lastTrackX) >= 8) {
      this.tracks.push({ x: plow.x, life: 7 });
      plow.lastTrackX = plow.x;
    }

    const arrived = distance >= Math.abs(delta);
    if (plow.mode === 'approach' && arrived) {
      plow.mode = 'clear';
    } else if (plow.mode === 'clear' && (arrived || plow.carriedSnow >= CAPACITY)) {
      plow.passes++;
      if (arrived && plow.carriedSnow < CAPACITY && plow.passes < 3 &&
          snow.averageDepth(zone.start, zone.end, canClear) > CLEARED_DEPTH) {
        plow.dir = plow.dir === 1 ? -1 : 1;
      } else {
        plow.mode = plow.carriedSnow > 0 ? 'deliver' : 'exit';
      }
    } else if (plow.mode === 'deliver' && arrived) {
      const site = this.collectionX(width, returnSide);
      // Keep the reserve and the usable ground pile as separate portions of the load.
      const deposited = snow.depositSnow(site, 27, plow.carriedSnow * .64, canClear);
      onSnowCollected(Math.max(0, plow.carriedSnow - deposited));
      particles.emit('snow-puff', site, snow.getSurfaceY(site, height) - 2, 6, ['#FFFFFF', '#E5EEF4']);
      plow.carriedSnow = 0;
      plow.mode = 'exit';
    } else if (plow.mode === 'exit' && arrived) {
      this.active = this.active.filter((other) => other !== plow);
      this.scanDelay = 1.6;
    }
  }

  public getPlows(): readonly SnowPlow[] {
    return this.active;
  }

  public hitTest(x: number, y: number, height: number, snow: SnowEngine): SnowPlow | null {
    return this.active.find((plow) => {
      const ground = snow.getSurfaceY(plow.x, height) - plow.laneOffset;
      const forward = (x - plow.x) * plow.dir;
      return forward >= -REAR_EDGE && forward <= FRONT_EDGE &&
        y >= ground - 35 * VEHICLE_SCALE && y <= ground + 5;
    }) ?? null;
  }

  public nudgePlow(plow: SnowPlow): void {
    plow.flash = 0.8;
  }

  public draw(ctx: CanvasRenderingContext2D, height: number, snow: SnowEngine, theme: ThemePalette, time: number,
    paint?: WinterReward, cabin?: WinterReward, trim?: WinterReward): void {
    ctx.save();
    ctx.strokeStyle = '#829FAE';
    ctx.lineWidth = 1.2;
    for (const track of this.tracks) {
      const y = snow.getSurfaceY(track.x, height);
      ctx.globalAlpha = 0.22 * Math.min(1, track.life / 4);
      ctx.beginPath();
      ctx.moveTo(track.x - 3, y + 2.5);
      ctx.lineTo(track.x + 1, y + 4.4);
      ctx.stroke();
    }
    ctx.restore();
    for (const plow of this.active) this.drawVehicle(ctx, plow, snow, height, theme, time, paint, cabin, trim);
  }

  private drawVehicle(ctx: CanvasRenderingContext2D, plow: SnowPlow, snow: SnowEngine, height: number, theme: ThemePalette, time: number,
    paint?: WinterReward, cabin?: WinterReward, trim?: WinterReward): void {
    ctx.save();
    ctx.translate(plow.x, snow.getSurfaceY(plow.x, height) + 1 - plow.laneOffset);
    if (plow.laneOffset > 0) ctx.globalAlpha *= 0.86;
    groundShadow(ctx, 29 * VEHICLE_SCALE, 0.35);
    const facing = Math.sign(plow.facing) || plow.dir;
    ctx.scale(facing * Math.max(.68, Math.abs(plow.facing)) * VEHICLE_SCALE, VEHICLE_SCALE);
    const halfAxle = 11 * VEHICLE_SCALE;
    const slope = (snow.getSurfaceY(plow.x + facing * halfAxle, height) -
      snow.getSurfaceY(plow.x - facing * halfAxle, height)) / (2 * halfAxle);
    ctx.rotate(Math.max(-0.19, Math.min(0.19, slope)));
    const bob = Math.sin(plow.wheelAngle * 1.6) * 0.38;
    ctx.translate(0, bob);
    const body = ctx.createLinearGradient(0, -28, 0, 0);
    body.addColorStop(0, '#D8E3E3');
    body.addColorStop(0.57, paint?.color ?? COLORS[plow.id]);
    body.addColorStop(1, '#7996A0');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-19, -9);
    ctx.quadraticCurveTo(-21, -16, -15, -17);
    if (cabin) {
      ctx.lineTo(-13, -27);
      ctx.quadraticCurveTo(-12, -31, -6, -31);
      ctx.lineTo(5, -31);
      ctx.quadraticCurveTo(10, -30, 11, -18);
    } else {
      ctx.lineTo(-11, -26);
      ctx.quadraticCurveTo(-10, -30, -4, -29);
      ctx.lineTo(3, -29);
      ctx.quadraticCurveTo(8, -29, 10, -18);
    }
    ctx.lineTo(16, -16);
    ctx.quadraticCurveTo(20, -14, 19, -8);
    ctx.quadraticCurveTo(18, -5, 14, -5);
    ctx.lineTo(-16, -5);
    ctx.quadraticCurveTo(-20, -5, -19, -9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,105,124,.50)'; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.roundRect(-10, -27, 15, 17, 2.5); ctx.stroke();
    ctx.fillStyle = '#E1E9E5'; ctx.fillRect(1, -14, 3, 1);
    const glass = ctx.createLinearGradient(0, -27, 5, -17);
    glass.addColorStop(0, '#EEF6F4'); glass.addColorStop(.54, cabin?.color ?? '#B8D1DA'); glass.addColorStop(1, '#7299AC');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.roundRect(cabin ? -9 : -7, -25, cabin ? 15 : 12, 8, cabin ? 3.4 : 2.5);
    ctx.fill();
    ctx.strokeStyle = '#F2F5F3'; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(-5, -23); ctx.lineTo(2, -23); ctx.stroke();
    if (cabin) { ctx.strokeStyle = '#526E7F'; ctx.beginPath(); ctx.moveTo(-1, -25); ctx.lineTo(-1, -17); ctx.stroke(); }
    ctx.fillStyle = '#FFF0BE';
    ctx.beginPath(); ctx.roundRect(15, -14.5, 4.8, 3, 1); ctx.fill();
    ctx.fillStyle = '#C88781'; ctx.fillRect(-19, -13, 2.4, 2.1);
    ctx.fillStyle = 'rgba(255,224,158,.25)';
    ctx.beginPath(); ctx.ellipse(20, -12.9, 5, 2.6, .08, 0, 2 * Math.PI); ctx.fill();
    if (trim) { ctx.strokeStyle = trim.color; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-17,-10); ctx.lineTo(13,-10); ctx.stroke(); }
    ctx.fillStyle = plow.flash > 0 || (plow.mode === 'clear' && Math.sin(time * 7) > 0) ? '#FFF0B4' : '#D8AA72';
    ctx.beginPath();
    ctx.roundRect(-4, -33, 5, 4, [2, 2, 0, 0]);
    ctx.fill();
    for (const axle of [-11, 11]) {
      ctx.strokeStyle = trim?.color ?? '#708B97'; ctx.lineWidth = 2.25;
      ctx.beginPath(); ctx.arc(axle, -WHEEL_RADIUS, WHEEL_RADIUS + 1.25, Math.PI, 2 * Math.PI); ctx.stroke();
      this.drawTire(ctx, axle, plow.wheelAngle);
    }

    const lowered = plow.mode === 'clear' || plow.mode === 'deliver';
    ctx.strokeStyle = '#7897A6'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(15, -7); ctx.lineTo(22, lowered ? -4 : -9); ctx.stroke();
    ctx.translate(18, lowered ? -4 + Math.sin(time * 13) * 0.45 : -8);
    const fill = ctx.createLinearGradient(1, -7, 7, 5);
    fill.addColorStop(0, '#D7E5E8');
    fill.addColorStop(1, '#829BA6');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-2, -5);
    ctx.quadraticCurveTo(1, -8, 7, -6);
    ctx.quadraticCurveTo(4, 1, 10, 4);
    ctx.quadraticCurveTo(3, 6, 0, 3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#577586'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(1, 3); ctx.quadraticCurveTo(6, 6, 10, 4); ctx.stroke();
    ctx.strokeStyle = trim?.color ?? '#EDF3F0'; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.quadraticCurveTo(2, 0, 7, 3.8); ctx.stroke();

    if (plow.carriedSnow > 0) {
      const rise = 3 + Math.min(1, plow.carriedSnow / CAPACITY) * 10;
      const ripple = lowered ? Math.sin(plow.wheelAngle * 1.7) * .8 : 0;
      ctx.fillStyle = theme.snowFill;
      ctx.beginPath();
      ctx.moveTo(7, 4);
      ctx.bezierCurveTo(8, 3 - rise, 14, 2 - rise + ripple, 17, 4 - rise * 0.48);
      ctx.quadraticCurveTo(22, 2 - rise * 0.36, 22, 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTire(ctx: CanvasRenderingContext2D, x: number, rotation: number): void {
    const r = WHEEL_RADIUS;
    ctx.save(); ctx.translate(x, -r); ctx.rotate(rotation);
    ctx.fillStyle = '#414F59'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#778995'; ctx.lineWidth = .75;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const angle = i * Math.PI * 2 / 9;
      ctx.moveTo(Math.cos(angle) * (r - .55), Math.sin(angle) * (r - .55));
      ctx.lineTo(Math.cos(angle + .12) * (r - 1.7), Math.sin(angle + .12) * (r - 1.7));
    }
    ctx.stroke();
    ctx.fillStyle = '#AAC1C8'; ctx.beginPath(); ctx.arc(0, 0, r * .53, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#697F8E'; ctx.lineWidth = .85;
    ctx.beginPath(); ctx.moveTo(-2.3, .8); ctx.lineTo(2.3, -.8); ctx.moveTo(-.8,-2.3); ctx.lineTo(.8,2.3); ctx.stroke();
    ctx.fillStyle = '#ECF1ED'; ctx.beginPath(); ctx.arc(0, 0, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}
