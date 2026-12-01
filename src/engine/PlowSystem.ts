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
  bladeTravel: number;
  sprayDistance: number;
}

const DISPATCH_DEPTH = 31;
const CLEARED_DEPTH = 26;
const FLOOR = 22;
const CAPACITY = 900;
export const VEHICLE_SCALE = 1.32 * 1.20;
const BLADE_OFFSET = 21 * VEHICLE_SCALE;
const FRONT_EDGE = 30 * VEHICLE_SCALE;
const REAR_EDGE = 23 * VEHICLE_SCALE;
const OFFSCREEN_MARGIN = Math.ceil(FRONT_EDGE + 12);
const BYPASS_LANE = 41 * VEHICLE_SCALE;
const WHEEL_RADIUS = 6.2;
const COLORS = ['#92B9C0', '#A5B9A4', '#C2A6AC'];
const COLLECTION_INSET = 52;
const ZONE_MARGIN = 96;

export class PlowSystem {
  private tracks: { x: number; life: number; cutsSnow: boolean }[] = [];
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
    const margin = ZONE_MARGIN;
    if (width <= margin * 2) return null;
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
          const end = side === 1 ? candidate.start + FRONT_EDGE - BLADE_OFFSET
            : candidate.end - FRONT_EDGE + BLADE_OFFSET;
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
          bladeTravel: 0, sprayDistance: 0,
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
    plow.reverseRemaining = (FRONT_EDGE - REAR_EDGE) + 15 * VEHICLE_SCALE;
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
    const bladeTarget = plow.mode === 'clear' ? 1 : plow.mode === 'deliver' ? .72 : 0;
    plow.bladeTravel += (bladeTarget - plow.bladeTravel) * Math.min(1, dt * 11);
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
        !this.pathOpen(plow.x, lead + movement * travelled, width, canClear)) {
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
    let cutsSnow = false;
    if (plow.mode === 'clear') {
      const bladeX = plow.x + plow.dir * BLADE_OFFSET;
      const depth = Math.max(0, snow.getHeightAt(bladeX) - FLOOR);
      const collected = snow.scoopSnow(bladeX, 16 * VEHICLE_SCALE, dt * (9 + depth * .48), FLOOR, scoopAllowed, CAPACITY - plow.carriedSnow);
      plow.carriedSnow += collected;
      cutsSnow = collected > .01;
      if (collected > 0) {
        plow.sprayDistance += distance;
        if (plow.sprayDistance >= 5 * VEHICLE_SCALE) {
          plow.sprayDistance %= 5 * VEHICLE_SCALE;
          const lipX = plow.x + plow.dir * (FRONT_EDGE - 3);
          particles.emitPlowSpray(lipX, snow.getSurfaceY(lipX, height) - 3, plow.dir, collected / dt);
        }
      }
    }
    if (!plow.bypass && plow.x >= 0 && plow.x <= width && Math.abs(plow.x - plow.lastTrackX) >= 5 * VEHICLE_SCALE) {
      if (this.tracks.length >= 160) this.tracks.shift();
      this.tracks.push({ x: plow.x, life: 7, cutsSnow });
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
      const fade = Math.min(1, track.life / 4);
      if (track.cutsSnow) {
        ctx.globalAlpha = .13 * fade;
        ctx.fillStyle = '#82AEC4';
        ctx.beginPath();
        ctx.ellipse(track.x, y + 7, 7.8, 2.15, .05, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.globalAlpha = (track.cutsSnow ? .32 : .18) * fade;
      ctx.beginPath();
      ctx.moveTo(track.x - 2.7 * VEHICLE_SCALE, y + 2.5);
      ctx.lineTo(track.x, y + 4);
      ctx.lineTo(track.x + 2.7 * VEHICLE_SCALE, y + 4.5);
      ctx.moveTo(track.x - 2.1 * VEHICLE_SCALE, y + 6);
      ctx.lineTo(track.x + 1.4 * VEHICLE_SCALE, y + 7.15);
      ctx.stroke();
    }
    ctx.restore();
    for (const plow of this.active) this.drawVehicle(ctx, plow, snow, height, theme, time, paint, cabin, trim);
  }

  public drawRewardPreview(ctx: CanvasRenderingContext2D, reward: WinterReward, theme: ThemePalette): void {
    const truck = { id: 0, x: 0, dir: 1 as const, facing: 1, mode: 'approach' as const, laneOffset: 0,
      wheelAngle: .31, flash: 0, bladeTravel: 0, carriedSnow: 0 };
    ctx.save();
    ctx.translate(34, 52);
    ctx.scale(.77, .77);
    this.drawVehicle(ctx, truck, { getSurfaceY: () => 0 }, 0, theme, 0,
      reward.kind === 'paint' ? reward : undefined, reward.kind === 'cabin' ? reward : undefined,
      reward.kind === 'trim' ? reward : undefined);
    ctx.restore();
  }

  private drawVehicle(ctx: CanvasRenderingContext2D, plow: Pick<SnowPlow,
    'id' | 'x' | 'dir' | 'facing' | 'mode' | 'laneOffset' | 'wheelAngle' | 'flash' | 'bladeTravel' | 'carriedSnow'>,
    snow: Pick<SnowEngine, 'getSurfaceY'>, height: number, theme: ThemePalette, time: number,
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
    const bob = Math.sin(plow.wheelAngle * 1.6) * 0.34;
    ctx.translate(0, bob);
    const panoramic = !!cabin && !cabin.variant;
    const touring = cabin?.variant ?? plow.id === 2;
    const utility = !cabin && plow.id === 1;
    const roofY = panoramic || utility ? -31 : touring ? -27 : -29;
    const cabBack = utility ? -15 : panoramic ? -13 : -11;
    const cabFront = panoramic ? 12 : utility ? 6 : 9;
    const paintColor = paint?.color ?? COLORS[plow.id];
    const body = ctx.createLinearGradient(-8, roofY, 8, -4);
    body.addColorStop(0, '#EEF1EC');
    body.addColorStop(.51, paintColor);
    body.addColorStop(.78, paintColor);
    body.addColorStop(1, '#6D8995');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-21, -8);
    ctx.quadraticCurveTo(-22, -15, -17, -18);
    ctx.lineTo(cabBack, roofY + 4);
    ctx.quadraticCurveTo(cabBack + 1, roofY, cabBack + 6, roofY);
    ctx.lineTo(cabFront - 6, roofY);
    ctx.quadraticCurveTo(cabFront - 2, roofY, cabFront, -18);
    ctx.bezierCurveTo(14, -18, touring ? 21 : 17, -17, 21, -13);
    ctx.quadraticCurveTo(23, -7, 17, -5);
    ctx.lineTo(-17, -5);
    ctx.quadraticCurveTo(-21, -5, -21, -8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(67,98,115,.45)'; ctx.lineWidth = .85;
    ctx.stroke();
    ctx.strokeStyle = '#829AA3';
    ctx.beginPath(); ctx.roundRect(cabBack + 2.6, roofY + 2, cabFront - cabBack - 5, -roofY - 9, 2.9); ctx.stroke();
    ctx.fillStyle = '#EBF0E9';
    ctx.beginPath(); ctx.roundRect(cabFront - 7.1, -13.8, 3.7, 1.15, .5); ctx.fill();
    ctx.fillStyle = '#718896';
    ctx.beginPath(); ctx.roundRect(-4.7, -7.6, 9.4, 2.6, .8); ctx.fill();

    const glass = ctx.createLinearGradient(-5, roofY + 3, 5, -17);
    glass.addColorStop(0, '#EEF6F4');
    glass.addColorStop(.46, cabin?.color ?? '#B8D1DA');
    glass.addColorStop(1, '#688A9E');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.moveTo(cabBack + 4, -16.8);
    ctx.lineTo(cabBack + 4, roofY + 5.5);
    ctx.quadraticCurveTo(cabBack + 5, roofY + 3.2, cabBack + 7, roofY + 3.2);
    ctx.lineTo(cabFront - 5.5, roofY + 3.2);
    ctx.quadraticCurveTo(cabFront - 3.2, roofY + 5, cabFront - 1.7, -16.8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(250,250,236,.76)'; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.moveTo(cabBack + 6, roofY + 5.3); ctx.lineTo(cabFront - 6, roofY + 5.3); ctx.stroke();
    if (panoramic || utility) {
      ctx.strokeStyle = '#607A88';
      ctx.beginPath(); ctx.moveTo(-2, roofY + 3.5); ctx.lineTo(-2, -17); ctx.stroke();
    }
    ctx.fillStyle = '#879CA5';
    ctx.beginPath(); ctx.roundRect(cabFront - 2, -18.2, 3.3, 2.6, 1); ctx.fill();

    ctx.strokeStyle = trim?.color ?? 'rgba(246,248,232,.6)';
    ctx.lineWidth = trim?.variant ? 1.9 : 1.15;
    ctx.beginPath();
    ctx.moveTo(-19, -11.5);
    ctx.bezierCurveTo(-12, -13.2, 10, -12, 16, -14.2);
    ctx.stroke();
    ctx.fillStyle = '#C88781'; ctx.fillRect(-20.5, -13.5, 2.4, 2.4);
    ctx.fillStyle = 'rgba(255,225,161,.24)';
    ctx.beginPath(); ctx.ellipse(20, -12.5, 5.5, 2.9, .12, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = '#FFF0BD';
    ctx.beginPath(); ctx.roundRect(16.1, -14.6, 4.6, 3.6, 1.35); ctx.fill();
    ctx.fillStyle = '#8093A0';
    ctx.beginPath(); ctx.roundRect(19.5, -9.8, 2.7, 2.4, .65); ctx.fill();

    ctx.fillStyle = plow.flash > 0 || (plow.mode === 'clear' && Math.sin(time * 7) > 0) ? '#FFF0B4' : '#D8AA72';
    ctx.beginPath();
    ctx.roundRect(utility ? -9 : -4, roofY - 3.2, touring ? 7 : 5.6, 3.5, [2, 2, 0, 0]);
    ctx.fill();
    for (const axle of [-11, 11]) {
      ctx.strokeStyle = '#6E8795'; ctx.lineWidth = utility ? 2.65 : 2.25;
      ctx.beginPath(); ctx.arc(axle, -WHEEL_RADIUS, WHEEL_RADIUS + 1.52, Math.PI, 2 * Math.PI); ctx.stroke();
      ctx.strokeStyle = trim?.color ?? 'rgba(236,243,235,.76)'; ctx.lineWidth = .8;
      ctx.beginPath(); ctx.arc(axle, -WHEEL_RADIUS, WHEEL_RADIUS + 2.3, Math.PI * 1.13, Math.PI * 1.85); ctx.stroke();
      this.drawTire(ctx, axle, plow.wheelAngle);
    }

    const bladeY = -9 + plow.bladeTravel * 4.3 + Math.sin(plow.wheelAngle * 2.1) * .34 * plow.bladeTravel;
    ctx.strokeStyle = '#6C899A'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(14, -8); ctx.lineTo(22, bladeY - 1.5); ctx.stroke();
    ctx.strokeStyle = '#ADC3C9'; ctx.lineWidth = 1.15;
    ctx.beginPath(); ctx.moveTo(17, -10); ctx.lineTo(22, bladeY - 2.8); ctx.stroke();
    ctx.translate(18, bladeY);
    const fill = ctx.createLinearGradient(1, -7, 7, 5);
    fill.addColorStop(0, '#E6EFF0');
    fill.addColorStop(.58, '#AAC0C9');
    fill.addColorStop(1, '#718D9E');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-1, -5);
    ctx.quadraticCurveTo(2, -8.4, 8.1, -6.6);
    ctx.quadraticCurveTo(5.2, -.2, 11.1, 4);
    ctx.quadraticCurveTo(6, 6, 1.7, 3.8);
    ctx.quadraticCurveTo(-1.3, -.2, -1, -5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#577586'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(1.7, 3.8); ctx.quadraticCurveTo(6, 6, 11.1, 4); ctx.stroke();
    ctx.strokeStyle = trim?.color ?? '#EDF3F0'; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.moveTo(1, -5); ctx.quadraticCurveTo(2.6, 1, 7.9, 3.4); ctx.stroke();
    ctx.fillStyle = '#EBF1EF';
    ctx.beginPath(); ctx.arc(2.3, -4.4, .7, 0, Math.PI * 2); ctx.fill();

    if (plow.carriedSnow > 0) {
      const rise = 3 + Math.sqrt(plow.carriedSnow / CAPACITY) * 10;
      const ripple = Math.sin(plow.wheelAngle * 2.6) * 1.15 * plow.bladeTravel;
      const snowFront = ctx.createLinearGradient(0, 3 - rise, 2, 5);
      snowFront.addColorStop(0, '#FBFCF8');
      snowFront.addColorStop(.57, theme.snowFill);
      snowFront.addColorStop(1, '#8DB4C9');
      ctx.fillStyle = snowFront;
      ctx.beginPath();
      ctx.moveTo(7, 4);
      ctx.bezierCurveTo(7.8, 3 - rise, 11.2, 2 - rise + ripple, 13, 4 - rise * 0.48);
      ctx.quadraticCurveTo(17, 2 - rise * 0.38, 18.4, 4.7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(250,252,249,.78)';
      ctx.lineWidth = .7;
      ctx.beginPath();
      ctx.moveTo(8.5, 2.4 - rise * .50);
      ctx.quadraticCurveTo(10.5, 1.4 - rise * .56 + ripple, 13.6, 2.7 - rise * .25);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTire(ctx: CanvasRenderingContext2D, x: number, rotation: number): void {
    const r = WHEEL_RADIUS;
    ctx.save(); ctx.translate(x, -r); ctx.rotate(rotation);
    ctx.fillStyle = '#485963'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#778995'; ctx.lineWidth = .75;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI * 2 / 10;
      ctx.moveTo(Math.cos(angle) * (r - .55), Math.sin(angle) * (r - .55));
      ctx.lineTo(Math.cos(angle + .16) * (r - 1.7), Math.sin(angle + .16) * (r - 1.7));
    }
    ctx.stroke();
    ctx.fillStyle = '#AAC1C8'; ctx.beginPath(); ctx.arc(0, 0, r * .53, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#697F8E'; ctx.lineWidth = .85;
    ctx.beginPath(); ctx.moveTo(-2.3, .8); ctx.lineTo(2.3, -.8); ctx.moveTo(-.8,-2.3); ctx.lineTo(.8,2.3); ctx.stroke();
    ctx.fillStyle = '#ECF1ED'; ctx.beginPath(); ctx.arc(0, 0, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(200,218,221,.32)'; ctx.lineWidth = .6;
    ctx.beginPath(); ctx.arc(x, -r, r - .28, Math.PI * 1.08, Math.PI * 1.65); ctx.stroke();
  }
}
