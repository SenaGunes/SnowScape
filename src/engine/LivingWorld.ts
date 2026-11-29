import { GiftSystem, type GiftBox } from './GiftSystem';
import type { GiftReward } from '../../shared/giftRewards';
import { groundShadow, railY, wheel } from './winterArt';
import type { ThemePalette } from '../themes/themes';
import type { ChimneyAnchor } from './SceneRenderer';
import type { ParticleSystem } from './ParticleSystem';
import type { SnowEngine } from './SnowEngine';
import type { WinterTree } from './TreeSnow';
import { drawOrnament } from './ornamentArt';
import type { SoundEngine } from './SoundEngine';
import { planSleighFlight } from '../../shared/sleighRoutes';
import type { WinterReward } from '../../shared/winterCollection';

interface Critter {
  id: string;
  kind: 'penguin' | 'cat' | 'bunny' | 'deer' | 'fox' | 'fawn';
  color?: string;
  x: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
  pauseTimer: number;
}

interface ForestBird {
  color?: string;
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  targetX: number;
  targetY: number;
  flight: number;
  rest: number;
  dir: 1 | -1;
}

interface SantaSleigh {
  x: number;
  y: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
  drops: number;
  giftCount: number;
  flight: ReturnType<typeof planSleighFlight>;
  origin: number;
  height: number;
  progress: number;
}

interface DistantTrain {
  x: number;
  dir: 1 | -1;
  speed: number;
}

export class LivingWorld {
  private footprints: { x: number; age: number }[] = [];
  private critters: Critter[] = [];
  private sleigh: SantaSleigh | null = null;
  private train: DistantTrain | null = null;
  private gifts = new GiftSystem();
  private birds: ForestBird[] = [];

  private critterCooldown = 4;
  private sleighCooldown = 9 + Math.random() * 6;
  private trainCooldown = 9;
  private nextCritter = 0;
  private smokeAccumulator = 0;
  private nextChimney = 0;
  private birdCooldown = 7;
  private lastRoute = -1;
  private animalId?: string;

  public update(
    dt: number,
    enabled: boolean,
    screenWidth: number,
    screenHeight: number,
    chimneys: readonly ChimneyAnchor[],
    snowEngine: SnowEngine,
    particles: ParticleSystem,
    sceneryVisible: boolean,
    precipitation = 0,
    trees: readonly WinterTree[] = [],
    sound?: SoundEngine,
    animal?: WinterReward
  ): void {
    if (chimneys.length > 0) {
      this.smokeAccumulator += dt;
      const interval = .78 / chimneys.length;
      if (this.smokeAccumulator >= interval) {
        this.smokeAccumulator -= interval;
        const chimney = chimneys[this.nextChimney % chimneys.length];
        this.nextChimney = (this.nextChimney + 1) % chimneys.length;
        particles.emit('chimney-smoke', chimney.x, chimney.y - 2, 1);
      }
    } else {
      this.smokeAccumulator = 0;
    }

    if (!enabled) {
      this.critters = [];
      this.footprints = [];
      this.sleigh = null;
      this.train = null;
      this.gifts.clear();
      this.birds = [];
      return;
    }

    for (const step of this.footprints) step.age += dt * (.25 + precipitation * 2.7);
    while (this.footprints.length && (this.footprints[0].age >= 9 || this.footprints.length > 90)) this.footprints.shift();

    // Spawn max 2 cute ground critters periodically
    if (animal?.id !== this.animalId) {
      this.animalId = animal?.id;
      this.critterCooldown = Math.min(2, this.critterCooldown);
      this.birdCooldown = Math.min(2, this.birdCooldown);
    }
    this.critterCooldown -= dt;
    if (this.critterCooldown <= 0 && this.critters.length < 2) {
      const kinds: Critter['kind'][] = ['bunny', 'deer', 'penguin', 'cat'];
      const preferred = { rabbit: 'bunny', fox: 'fox', fawn: 'fawn', penguin: 'penguin' } as const;
      const choice = animal?.kind as keyof typeof preferred | undefined;
      const kind = choice && preferred[choice] ? preferred[choice] : kinds[this.nextCritter++ % kinds.length];
      const fromLeft = Math.random() < 0.5;
      this.critters.push({
        id: `critter-${Date.now()}-${Math.random()}`,
        kind,
        color: choice && preferred[choice] ? animal?.color : undefined,
        x: fromLeft ? -30 : screenWidth + 30,
        dir: fromLeft ? 1 : -1,
        speed: kind === 'bunny' ? 42 : kind === 'deer' ? 31 : kind === 'penguin' ? 28 : 34,
        phase: Math.random() * Math.PI * 2,
        pauseTimer: 0
      });
      this.critterCooldown = 12 + Math.random() * 14;
    }

    this.birdCooldown -= dt;
    if (this.birdCooldown <= 0 && this.birds.length < 2 && trees.length) {
      const eligible = trees.filter((tree) => tree.layer !== 'back' && tree.x > 20 && tree.x < screenWidth - 20);
      const tree = eligible[Math.floor(Math.random() * eligible.length)];
      if (tree) {
        const fromLeft = Math.random() < .5;
        this.birds.push({
          color: animal?.kind === 'bird' ? animal.color : undefined,
          x: fromLeft ? -15 : screenWidth + 15,
          y: tree.y - 85,
          fromX: fromLeft ? -15 : screenWidth + 15,
          fromY: tree.y - 85,
          targetX: tree.x + (Math.random() - .5) * 10,
          targetY: tree.y - tree.scale * (31 + Math.random() * 17),
          flight: 0,
          rest: 7 + Math.random() * 8,
          dir: fromLeft ? 1 : -1
        });
      }
      this.birdCooldown = 16 + Math.random() * 18;
    }
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const bird = this.birds[i];
      if (bird.flight < 1) {
        bird.flight = Math.min(1, bird.flight + dt * .42);
        const eased = 1 - (1 - bird.flight) ** 3;
        bird.x = bird.fromX + (bird.targetX - bird.fromX) * eased;
        bird.y = bird.fromY + (bird.targetY - bird.fromY) * eased - Math.sin(bird.flight * Math.PI) * 24;
      } else if ((bird.rest -= dt) <= 0) {
        bird.x += bird.dir * 84 * dt;
        bird.y -= 19 * dt;
        if (bird.x < -20 || bird.x > screenWidth + 20) this.birds.splice(i, 1);
      }
    }

    for (let i = this.critters.length - 1; i >= 0; i--) {
      const c = this.critters[i];
      c.phase += dt * 6;
      if (c.pauseTimer > 0) {
        c.pauseTimer -= dt;
      } else {
        const previous = c.x;
        c.x += c.dir * c.speed * dt;
        if (c.x > 0 && c.x < screenWidth && Math.floor(previous / 12) !== Math.floor(c.x / 12)) {
          this.footprints.push({ x: c.x, age: 0 });
        }
        if (Math.random() < dt * 0.14) {
          c.pauseTimer = 1.2 + Math.random() * 1.6;
        }
      }
      if ((c.dir === 1 && c.x > screenWidth + 45) || (c.dir === -1 && c.x < -45)) {
        this.critters.splice(i, 1);
      }
    }

    // Periodic Santa sleigh across upper sky
    if (!this.sleigh) {
      this.sleighCooldown -= dt;
      if (this.sleighCooldown <= 0) {
        const flight = planSleighFlight(this.lastRoute);
        this.lastRoute = flight.route;
        const origin = flight.direction === 1 ? -140 : screenWidth + 140;
        this.sleigh = {
          x: origin, origin, flight, height: screenHeight, progress: 0,
          y: screenHeight * (flight.height - flight.slope * .5),
          dir: flight.direction,
          speed: flight.speed,
          phase: 0,
          drops: 0, giftCount: flight.gifts
        };
        this.sleighCooldown = flight.cooldown;
        sound?.playSleighBells();
      }
    } else {
      const sleigh = this.sleigh;
      sleigh.phase += dt;
      sleigh.x += sleigh.dir * sleigh.speed * dt;
      sleigh.progress = Math.min(1, Math.abs(sleigh.x - sleigh.origin) / (screenWidth + 280));
      const { height, arc, slope } = sleigh.flight;
      sleigh.y = sleigh.height * (height + slope * (sleigh.progress - .5) - Math.sin(Math.PI * sleigh.progress) * arc);
      if (sleigh.x > 0 && sleigh.x < screenWidth && Math.random() < dt * 2.4) {
        particles.emit('glint', sleigh.x - sleigh.dir * 91, sleigh.y + this.flightLift(sleigh.phase) + 8, 1, ['#FFE7BD', '#F1E7FF']);
      }
      const dropY = sleigh.y + this.flightLift(sleigh.phase) + 5;
      const giftX = sleigh.x - 56 * sleigh.dir;
      const landingX = screenWidth * .515 + sleigh.dir * (sleigh.drops * 62 - (sleigh.giftCount - 1) * 31);
      const fallTime = Math.sqrt(2 * Math.max(0, screenHeight - dropY - 38) / 230);
      if (sleigh.drops < sleigh.giftCount && (giftX - landingX) * sleigh.dir + 28 * fallTime >= 0) {
        this.gifts.drop(giftX, dropY, sleigh.dir * 28);
        sleigh.drops++;
      }
      if ((this.sleigh.dir === 1 && this.sleigh.x > screenWidth + 180) || (this.sleigh.dir === -1 && this.sleigh.x < -180)) {
        this.sleigh = null;
      }
    }

    // Distant miniature winter train along hillside
    if (!this.train) {
      this.trainCooldown -= dt;
      if (this.trainCooldown <= 0) {
        const fromLeft = Math.random() < 0.5;
        this.train = {
          x: fromLeft ? -140 : screenWidth + 140,
          dir: fromLeft ? 1 : -1,
          speed: 36
        };
        this.trainCooldown = 28 + Math.random() * 20;
      }
    } else {
      const before = this.train.x;
      this.train.x += this.train.dir * this.train.speed * dt;
      const whistleX = screenWidth * (this.train.dir === 1 ? .37 : .67);
      if ((before - whistleX) * this.train.dir < 0 && (this.train.x - whistleX) * this.train.dir >= 0) sound?.playTrainWhistle();
      if (sceneryVisible && Math.random() < dt * 3.5) {
        particles.emit('smoke', this.train.x + this.train.dir * 17, railY(this.train.x, screenWidth, screenHeight) - 20, 1, ['#FFFFFF']);
      }
      if ((this.train.dir === 1 && this.train.x > screenWidth + 180) || (this.train.dir === -1 && this.train.x < -180)) {
        this.train = null;
      }
    }

    this.gifts.update(dt, screenWidth, screenHeight, snowEngine, particles);
  }

  private flightLift(phase: number): number {
    return Math.sin(phase * 1.25) * 9 + Math.sin(phase * .51) * 13;
  }

  public hitTestGift(x: number, y: number): GiftBox | null {
    return this.gifts.hit(x, y);
  }

  public openGift(id: string, unlocked: readonly GiftReward[], particles: ParticleSystem) {
    return this.gifts.open(id, unlocked, particles);
  }

  public draw(
    ctx: CanvasRenderingContext2D,
    screenHeight: number,
    snowEngine: SnowEngine,
    theme: ThemePalette,
  ): void {
    ctx.save();
    ctx.fillStyle = theme.snowShadow;
    for (const step of this.footprints) {
      ctx.globalAlpha = .75 * Math.max(0, 1 - step.age / 9);
      ctx.beginPath();
      ctx.ellipse(step.x, snowEngine.getSurfaceY(step.x, screenHeight) + 2, 2.5, 1.1, -.26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (this.sleigh) this.drawSleigh(ctx, this.sleigh);
    for (const gift of this.gifts.boxes) this.drawGift(ctx, gift, theme);
    for (const critter of this.critters) this.drawCritter(ctx, critter, screenHeight, snowEngine);
    for (const bird of this.birds) this.drawBird(ctx, bird);
  }

  private drawBird(ctx: CanvasRenderingContext2D, bird: ForestBird): void {
    const flying = bird.flight < 1 || bird.rest <= 0;
    const flap = flying ? Math.sin(bird.flight * 42 + bird.x * .02) : 0;
    ctx.save(); ctx.translate(bird.x, bird.y); ctx.scale(bird.dir, 1);
    ctx.fillStyle = bird.color ?? '#7F9294';
    ctx.beginPath(); ctx.ellipse(0, 0, 4.7, 3.1, -.12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#AAB9B6';
    ctx.beginPath(); ctx.ellipse(-1.5, -1 + flap * 1.5, 4.4, 1.8, -.45 * flap, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#C59D78'; ctx.beginPath(); ctx.moveTo(4, -.5); ctx.lineTo(8, .5); ctx.lineTo(4, 1.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#51666D'; ctx.beginPath(); ctx.arc(2.1, -1.1, .55, 0, Math.PI * 2); ctx.fill();
    if (!flying) {
      ctx.strokeStyle = '#8D7566'; ctx.lineWidth = .65; ctx.beginPath(); ctx.moveTo(-1,2); ctx.lineTo(-1,5); ctx.moveTo(2,2); ctx.lineTo(2,5); ctx.stroke();
    }
    ctx.restore();
  }

  public drawRailTraffic(ctx: CanvasRenderingContext2D, width: number, height: number, opacity: number): void {
    const train = this.train;
    if (!train || opacity <= 0) return;
    ctx.save();
    ctx.globalAlpha = opacity;
    for (const offset of [0, -32, -60]) {
      const x = train.x + offset * train.dir;
      ctx.save();
      ctx.translate(x, railY(x, width, height));
      ctx.rotate(Math.atan2(railY(x + 12, width, height) - railY(x - 12, width, height), 24));
      ctx.scale(train.dir, 1);
      groundShadow(ctx, 25, 0.25);
      ctx.fillStyle = '#899B99';
      ctx.fillRect(-19, -7, 40, 2);
      ctx.fillStyle = offset === 0 ? '#729591' : '#AA9F8B';
      ctx.beginPath();
      ctx.roundRect(-14, -15, offset === 0 ? 35 : 25, 11, 3);
      ctx.fill();
      ctx.fillStyle = '#617C7C';
      ctx.beginPath();
      ctx.roundRect(-13, -20, offset === 0 ? 13 : 23, 6, 2.6);
      ctx.fill();
      if (offset === 0) {
        ctx.fillRect(11, -19, 4, 7);
        ctx.fillRect(10, -20, 7, 2);
      }
      ctx.fillStyle = '#F7DE9E';
      ctx.beginPath();
      ctx.roundRect(-10, -16, 6, 6, 1.6);
      ctx.roundRect(offset === 0 ? 17 : 2, offset === 0 ? -12 : -16, offset === 0 ? 3 : 6, 4, 1.1);
      ctx.fill();
      for (const at of [-8, offset === 0 ? 14 : 6]) wheel(ctx, at, -3, 3, train.x * train.dir / 3);
      ctx.restore();
    }
    ctx.restore();
  }

  private drawSleigh(ctx: CanvasRenderingContext2D, sleigh: SantaSleigh): void {
    const time = sleigh.phase;
    ctx.save();
    ctx.translate(sleigh.x, sleigh.y + this.flightLift(time));
    ctx.scale(sleigh.dir, 1);
    ctx.rotate((sleigh.flight.slope - Math.cos(sleigh.progress * Math.PI) * Math.PI * sleigh.flight.arc) * .36
      + Math.cos(time * 1.25) * .035);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#917460';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-91, 6);
    ctx.quadraticCurveTo(-67, 13, -40, 5);
    ctx.quadraticCurveTo(-33, 3, -35, -2);
    ctx.stroke();
    ctx.strokeStyle = '#D3B592'; ctx.lineWidth = .8;
    ctx.beginPath(); ctx.moveTo(-88, 6); ctx.quadraticCurveTo(-61, 10, -38, 4); ctx.stroke();
    ctx.fillStyle = '#A08970';
    ctx.beginPath(); ctx.ellipse(-84, -15, 11, 9, -.37, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#C9AE91';
    ctx.beginPath(); ctx.ellipse(-86, -18, 7, 5, -.37, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#B39376'; ctx.lineWidth = .65;
    ctx.beginPath(); ctx.moveTo(-92, -17); ctx.quadraticCurveTo(-84, -17, -83, -23); ctx.stroke();
    ctx.strokeStyle = '#E2C4A1'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-92, -23); ctx.quadraticCurveTo(-88, -21, -84, -24); ctx.stroke();
    const bodyShade = ctx.createLinearGradient(0, -16, 0, 5);
    bodyShade.addColorStop(0, '#D6A39A'); bodyShade.addColorStop(1, '#AD7C78');
    ctx.fillStyle = bodyShade;
    ctx.beginPath();
    ctx.moveTo(-90, -17);
    ctx.quadraticCurveTo(-74, -9, -43, -13);
    ctx.quadraticCurveTo(-42, 2, -54, 4);
    ctx.lineTo(-78, 4);
    ctx.quadraticCurveTo(-90, 1, -90, -17);
    ctx.fill();
    ctx.strokeStyle = '#E6BAA2'; ctx.lineWidth = 1.1;
    for (const y of [-6, -2]) {
      ctx.beginPath(); ctx.moveTo(-86, y); ctx.quadraticCurveTo(-69, y + 4, -50, y - 1); ctx.stroke();
    }
    ctx.strokeStyle = '#985F66'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-88, -11); ctx.quadraticCurveTo(-65, -5, -48, -9); ctx.stroke();
    ctx.strokeStyle = '#CFAC8D';
    ctx.beginPath(); ctx.moveTo(-86, -8); ctx.quadraticCurveTo(-82, -5, -78, -7); ctx.stroke();
    ctx.fillStyle = '#A66970';
    ctx.beginPath();
    ctx.ellipse(-66, -18, 10, 11, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#755F64';
    ctx.fillRect(-73, -13, 16, 2.2);
    ctx.strokeStyle = '#E8BB7E'; ctx.lineWidth = .9; ctx.strokeRect(-64, -13.5, 3.5, 3.2);
    ctx.fillStyle = '#E8BA9D';
    ctx.beginPath();
    ctx.arc(-64, -28, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FAF5EF';
    ctx.beginPath();
    ctx.ellipse(-60, -23.5, 6.5, 7, 0.3, 0, Math.PI * 2);
    ctx.ellipse(-64, -23, 4, 5.3, -.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#D8D0CB'; ctx.lineWidth = .75;
    ctx.beginPath(); ctx.moveTo(-65, -24); ctx.quadraticCurveTo(-65, -20, -61, -19);
    ctx.moveTo(-61, -25); ctx.quadraticCurveTo(-61, -21, -58, -20); ctx.stroke();
    ctx.fillStyle = '#FFF5EB';
    ctx.beginPath(); ctx.ellipse(-58, -26.2, 3.7, 1.7, -.13, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = '#725F66';
    ctx.beginPath(); ctx.arc(-61, -29, .9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#AA746C'; ctx.lineWidth = .65;
    ctx.beginPath(); ctx.moveTo(-63, -30.4); ctx.quadraticCurveTo(-61, -31.7, -59.5, -30.2); ctx.stroke();
    ctx.fillStyle = '#DFA78F';
    ctx.beginPath(); ctx.ellipse(-56.5, -27, 2.2, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#B97978';
    ctx.beginPath();
    ctx.moveTo(-72, -29);
    ctx.quadraticCurveTo(-79, -40, -68, -39);
    ctx.quadraticCurveTo(-62, -40, -57, -30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#FFF2E4'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(-72, -30); ctx.quadraticCurveTo(-66, -32, -57, -30); ctx.stroke();
    ctx.fillStyle = '#FFF2E4';
    ctx.beginPath(); ctx.arc(-76, -33, 2.5, 0, Math.PI * 2); ctx.fill();
    const waveClock = time % 7;
    const waveAmount = Math.min(1, Math.max(0, (waveClock - 1) * 3), Math.max(0, (3.3 - waveClock) * 3));
    const palmX = -57 + (-20 + Math.sin(time * 7.7) * 4) * waveAmount;
    const palmY = -17 - (13 + Math.cos(time * 7.7) * 3) * waveAmount;
    ctx.strokeStyle = '#B97978';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-69, -20);
    ctx.quadraticCurveTo(-80, -23, palmX, palmY);
    ctx.stroke();
    ctx.fillStyle = '#F3E7DE';
    ctx.beginPath();
    ctx.ellipse(palmX, palmY - 2, 2.8, 3.5, -.2, 0, Math.PI * 2);
    ctx.fill();

    const gait = (index: number) => time * 10 - index * 1.65;
    const harnessY = (index: number) => -17 + Math.sin(gait(index)) * 2.3;
    ctx.strokeStyle = '#9A8172';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(-59, -17);
    ctx.quadraticCurveTo(-28, -7 + Math.sin(time * 7) * 3, 2, harnessY(0));
    ctx.quadraticCurveTo(24, -10 + Math.sin(time * 7 - 1) * 3, 47, harnessY(1));
    ctx.stroke();
    for (let i = 0; i < 2; i++) {
      const stride = gait(i);
      ctx.save();
      ctx.translate(i * 45, harnessY(i) + 17);
      for (const side of [1, -1]) {
        ctx.strokeStyle = side === 1 ? '#A18672' : '#C3A993';
        ctx.lineWidth = side === 1 ? 2.25 : 1.8;
        ctx.beginPath();
        for (const leg of [-9, 5]) {
          const phase = stride + (leg > 0 ? 1.4 : 0) + (side === 1 ? 0 : Math.PI * .8);
          const swing = Math.sin(phase) * 7.4;
          const hoofY = 2 - Math.max(0, Math.cos(phase)) * 7;
          ctx.moveTo(leg, -11);
          ctx.quadraticCurveTo(leg + swing * .45, -5 - Math.max(0, Math.cos(phase)) * 2, leg + swing, hoofY);
          ctx.lineTo(leg + swing + 1.6, hoofY - .3);
        }
        ctx.stroke();
      }
      const fur = ctx.createLinearGradient(0, -26, 0, -7);
      fur.addColorStop(0, '#D8BA9C'); fur.addColorStop(1, '#AE8C77');
      ctx.fillStyle = fur;
      ctx.beginPath();
      ctx.ellipse(-2, -13, 13, 6.6, -0.20, 0, Math.PI * 2);
      ctx.ellipse(9, -19, 5, 8, 0.5, 0, Math.PI * 2);
      ctx.ellipse(15, -23, 7, 4, 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E5C5A7';
      ctx.beginPath(); ctx.ellipse(-5, -12, 7, 2.9, -.12, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(8, -25, 4.4, 2, .58, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#A46F73'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(7, -20); ctx.lineTo(12, -14); ctx.stroke();
      ctx.fillStyle = '#E9C28A'; ctx.beginPath(); ctx.arc(11, -14, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8B7668';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(13, -24);
      ctx.quadraticCurveTo(11, -32, 8, -35);
      ctx.moveTo(11, -31);
      ctx.lineTo(14, -35);
      ctx.moveTo(9, -33);
      ctx.lineTo(5, -34);
      ctx.stroke();
      ctx.strokeStyle = '#AC8C79'; ctx.lineWidth = 1.05;
      ctx.beginPath(); ctx.moveTo(15, -24); ctx.quadraticCurveTo(15, -34, 12, -37);
      ctx.moveTo(15, -32); ctx.lineTo(18, -36); ctx.moveTo(14, -34); ctx.lineTo(10, -35); ctx.stroke();
      ctx.fillStyle = '#7B5F59';
      ctx.beginPath();
      ctx.arc(17, -24, 1, 0, Math.PI * 2);
      ctx.ellipse(21, -22, 1.8, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawGift(ctx: CanvasRenderingContext2D, gift: GiftBox, theme: ThemePalette): void {
    const size = gift.size;
    const opened = gift.phase === 'opening' ? Math.min(1, gift.age / .55) : 0;
    ctx.save();
    ctx.translate(gift.x, gift.y);
    if (gift.phase === 'landed' || gift.phase === 'opening') {
      ctx.save();
      ctx.translate(0, size * .72);
      groundShadow(ctx, size * 1.7, .22);
      ctx.restore();
    }
    if (gift.phase === 'landed') {
      ctx.save();
      ctx.globalAlpha *= .26 + .25 * Math.sin(gift.age * 2.4) ** 2;
      ctx.strokeStyle = '#FFF2C8'; ctx.lineWidth = 1.2;
      for (const [x, y] of [[size, -size * .95], [-size * .88, -size * .60]]) {
        ctx.beginPath(); ctx.moveTo(x - 2.7, y); ctx.lineTo(x + 2.7, y);
        ctx.moveTo(x, y - 2.7); ctx.lineTo(x, y + 2.7); ctx.stroke();
      }
      ctx.restore();
    }
    if (gift.ornament !== undefined && opened > 0) {
      drawOrnament(ctx, gift.ornament, 2, -size * (1 + opened * 1.8), 1.3 + opened * .4);
    }
    if (gift.reveal && gift.phase === 'opening' && gift.age > .28) {
      ctx.save();
      ctx.globalAlpha *= Math.min(1, (1.75 - gift.age) * 4);
      ctx.font = '600 12px Segoe UI'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const width = ctx.measureText(gift.reveal).width + 18;
      const y = -size * 3.2 - opened * 7;
      ctx.fillStyle = theme.uiGlass;
      ctx.beginPath(); ctx.roundRect(-width / 2, y - 10, width, 20, 9); ctx.fill();
      ctx.fillStyle = theme.uiText; ctx.fillText(gift.reveal, 0, y);
      ctx.restore();
    }
    ctx.rotate(gift.angle);
    ctx.globalAlpha *= 1 - opened * .75;
    ctx.lineWidth = 1;
    ctx.strokeStyle = theme.inkStroke;
    ctx.fillStyle = gift.color;
    ctx.beginPath();
    ctx.roundRect(-size, -size * .38, size * 2, size * 1.10, 2.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.24)';
    if (gift.pattern % 2 === 0) {
      for (const x of [-.67, -.36, .36, .67]) {
        ctx.beginPath(); ctx.arc(size * x, size * (.2 + x * .18), 1.05, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      for (const y of [0, .36]) ctx.fillRect(-size + 2, size * y, size * 2 - 4, 1);
    }
    ctx.fillStyle = gift.ribbonColor;
    ctx.save();
    ctx.translate(opened * size * .82, 0); ctx.rotate(-opened * .65);
    ctx.fillRect(-size * .15, -size * .38, size * .30, size * 1.1 * (1 - opened * .42));
    ctx.restore();

    ctx.translate(-opened * size * .8, -opened * size * 2.1);
    ctx.rotate(-opened * .68);
    ctx.fillStyle = gift.color;
    ctx.beginPath();
    ctx.roundRect(-size * 1.05, -size * .67, size * 2.1, size * .40, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = gift.ribbonColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-opened * size * .35, -size * .63);
    ctx.bezierCurveTo(-size * .75, -size * (1.27 - opened * .35), -size, -size * .63, 0, -size * .63);
    ctx.bezierCurveTo(size * .69, -size * 1.23, size * .75, -size * (.63 - opened * .4), opened * size * .7, -size * .63);
    ctx.stroke();
    ctx.restore();
  }

  private drawCritter(
    ctx: CanvasRenderingContext2D,
    c: Critter,
    screenHeight: number,
    snowEngine: SnowEngine
  ): void {
    const groundY = snowEngine.getSurfaceY(c.x, screenHeight);
    const step = c.pauseTimer > 0 ? 0 : Math.sin(c.phase * 1.8);
    const hop = c.kind === 'bunny' ? Math.max(0, step) * 3.8 : 0;
    ctx.save();
    ctx.translate(c.x, groundY + 1);
    groundShadow(ctx, 17, 0.24 - hop * 0.02);
    ctx.scale(c.dir, 1);
    if (c.kind === 'fawn') ctx.scale(.78, .78);
    ctx.translate(0, -hop);
    ctx.lineCap = 'round';
    if (c.kind === 'penguin') {
      ctx.fillStyle = '#C59E79';
      for (const [x, phase] of [[-4, 1], [5, -1]]) {
        ctx.beginPath();
        ctx.ellipse(x + step * phase * 2.4, -1, 4.2, 1.9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = c.color ?? '#718895';
      ctx.beginPath();
      ctx.ellipse(0, -11, 8.4, 10.4, -step * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F6F3ED';
      ctx.beginPath();
      ctx.ellipse(2, -10, 5.4, 7.4, 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#CCA780';
      ctx.beginPath();
      ctx.moveTo(5, -14);
      ctx.quadraticCurveTo(13, -13, 6, -10);
      ctx.fill();
    } else if (c.kind !== 'deer' && c.kind !== 'fawn') {
      const rabbit = c.kind === 'bunny';
      const fox = c.kind === 'fox';
      const color = c.color ?? (rabbit ? '#E8E2D8' : fox ? '#C99D86' : '#BEA790');
      const shade = rabbit ? '#C7BAAE' : '#9A836F';
      ctx.strokeStyle = shade;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (const [x, phase] of [[-8, 1], [6, -1]]) {
        ctx.moveTo(x, -7);
        ctx.quadraticCurveTo(x - step * phase * 1.5, -3, x + step * phase * 3, -1);
      }
      ctx.stroke();
      if (fox) {
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.ellipse(-13, -8, 9, 3.7, -.32, 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = '#F5E7D6';
        ctx.beginPath(); ctx.ellipse(-19, -6, 3.7, 2.4, -.32, 0, 2 * Math.PI); ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(-9, -8);
      ctx.quadraticCurveTo(-17, -7, -15, rabbit ? -10 : -17 + step);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(-2, -8, 11, 6.5, -0.12, 0, Math.PI * 2);
      ctx.ellipse(7, -11, 6.1, 5.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      if (rabbit) {
        ctx.ellipse(5, -18, 2.2, 6.7, -0.26, 0, Math.PI * 2);
        ctx.ellipse(9, -18, 2, 5.7, 0.08, 0, Math.PI * 2);
      } else {
        ctx.moveTo(2, -13);
        ctx.quadraticCurveTo(1, -25, 7, -16);
        ctx.moveTo(7, -15);
        ctx.quadraticCurveTo(12, -24, 12, -12);
      }
      ctx.fill();
    } else {
      ctx.strokeStyle = '#927965'; ctx.lineWidth = 2.1;
      ctx.beginPath();
      for (const [x, phase] of [[-7,1],[7,-1]] as const) {
        ctx.moveTo(x, -8); ctx.quadraticCurveTo(x + step * phase * 3, -3, x - step * phase * 4, 0);
      }
      ctx.stroke();
      ctx.fillStyle = c.color ?? '#B99D81';
      ctx.beginPath(); ctx.ellipse(-1, -12, 12, 7, -.1, 0, Math.PI * 2); ctx.ellipse(10, -18, 5, 8, .35, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#E8D9C6'; ctx.beginPath(); ctx.ellipse(-5, -12, 5, 3, -.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#806B5E'; ctx.lineWidth = 1.2;
      if (c.kind === 'deer') {
        ctx.beginPath(); ctx.moveTo(11,-24); ctx.lineTo(8,-31); ctx.moveTo(9,-28); ctx.lineTo(5,-30); ctx.moveTo(12,-27); ctx.lineTo(15,-31); ctx.stroke();
      } else {
        ctx.fillStyle = '#F0E0CD';
        for (const x of [-8,-3,2]) { ctx.beginPath(); ctx.arc(x, -14, 1.4, 0, 2 * Math.PI); ctx.fill(); }
      }
      ctx.fillStyle = '#806B5E'; ctx.beginPath(); ctx.moveTo(7,-23); ctx.lineTo(3,-28); ctx.lineTo(9,-26); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#596A74';
    ctx.beginPath();
    ctx.arc(c.kind === 'penguin' ? 4.5 : 10, c.kind === 'penguin' ? -15 : -12, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
