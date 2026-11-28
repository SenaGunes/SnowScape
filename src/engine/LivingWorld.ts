import type { ThemePalette } from '../themes/themes';
import type { ChimneyAnchor } from './SceneRenderer';
import type { ParticleSystem } from './ParticleSystem';
import type { SnowEngine } from './SnowEngine';

interface Critter {
  id: string;
  kind: 'penguin' | 'cat' | 'bunny';
  x: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
  pauseTimer: number;
}

interface SantaSleigh {
  x: number;
  y: number;
  dir: 1 | -1;
  speed: number;
}

interface DistantTrain {
  x: number;
  dir: 1 | -1;
  speed: number;
}

export interface GiftBox {
  id: string;
  x: number;
  y: number;
  landed: boolean;
  color: string;
  ribbonColor: string;
  swayPhase: number;
  life: number;
}

export class LivingWorld {
  private critters: Critter[] = [];
  private sleigh: SantaSleigh | null = null;
  private train: DistantTrain | null = null;
  private gifts: GiftBox[] = [];

  private critterCooldown = 4;
  private sleighCooldown = 14;
  private trainCooldown = 9;
  private giftCooldown = 12;
  private smokeAccumulator = 0;

  public update(
    dt: number,
    enabled: boolean,
    screenWidth: number,
    screenHeight: number,
    chimneys: readonly ChimneyAnchor[],
    snowEngine: SnowEngine,
    particles: ParticleSystem
  ): void {
    // Always emit cozy chimney smoke even if extra critters are minimal
    this.smokeAccumulator += dt;
    if (this.smokeAccumulator >= 0.42 && chimneys.length > 0) {
      this.smokeAccumulator = 0;
      for (const c of chimneys) {
        particles.emit('smoke', c.x, c.y - 2, 1, ['#FAF8FF']);
      }
    }

    if (!enabled) {
      this.critters = [];
      this.sleigh = null;
      this.train = null;
      return;
    }

    // Spawn max 2 cute ground critters periodically
    this.critterCooldown -= dt;
    if (this.critterCooldown <= 0 && this.critters.length < 2) {
      const kinds: Critter['kind'][] = ['penguin', 'cat', 'bunny'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const fromLeft = Math.random() < 0.5;
      this.critters.push({
        id: `critter-${Date.now()}-${Math.random()}`,
        kind,
        x: fromLeft ? -30 : screenWidth + 30,
        dir: fromLeft ? 1 : -1,
        speed: kind === 'bunny' ? 42 : kind === 'penguin' ? 28 : 34,
        phase: Math.random() * Math.PI * 2,
        pauseTimer: 0
      });
      this.critterCooldown = 12 + Math.random() * 14;
    }

    for (let i = this.critters.length - 1; i >= 0; i--) {
      const c = this.critters[i];
      c.phase += dt * 6;
      if (c.pauseTimer > 0) {
        c.pauseTimer -= dt;
      } else {
        c.x += c.dir * c.speed * dt;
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
        const fromLeft = Math.random() < 0.7;
        this.sleigh = {
          x: fromLeft ? -140 : screenWidth + 140,
          y: screenHeight * (0.14 + Math.random() * 0.12),
          dir: fromLeft ? 1 : -1,
          speed: 78
        };
        this.sleighCooldown = 36 + Math.random() * 25;
      }
    } else {
      this.sleigh.x += this.sleigh.dir * this.sleigh.speed * dt;
      if (Math.random() < dt * 9) {
        particles.emit('sparkle', this.sleigh.x - this.sleigh.dir * 38, this.sleigh.y + 4, 1, ['#FFF6D2', '#FFFFFF']);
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
      this.train.x += this.train.dir * this.train.speed * dt;
      if (Math.random() < dt * 3.5) {
        particles.emit('smoke', this.train.x + this.train.dir * 26, screenHeight * 0.805 - 12, 1, ['#FFFFFF']);
      }
      if ((this.train.dir === 1 && this.train.x > screenWidth + 180) || (this.train.dir === -1 && this.train.x < -180)) {
        this.train = null;
      }
    }

    // Occasional gift box gently parachuting down (max 2 on screen)
    this.giftCooldown -= dt;
    if (this.giftCooldown <= 0 && this.gifts.length < 2) {
      const palette = [
        { box: '#F2B8CB', ribbon: '#FFF4D2' },
        { box: '#B3D5EE', ribbon: '#F7D0DF' },
        { box: '#C8BEEA', ribbon: '#FFFDF7' }
      ];
      const pick = palette[Math.floor(Math.random() * palette.length)];
      this.gifts.push({
        id: `gift-${Date.now()}-${Math.random()}`,
        x: 90 + Math.random() * Math.max(200, screenWidth - 180),
        y: -28,
        landed: false,
        color: pick.box,
        ribbonColor: pick.ribbon,
        swayPhase: Math.random() * Math.PI * 2,
        life: 0
      });
      this.giftCooldown = 22 + Math.random() * 18;
    }

    for (let i = this.gifts.length - 1; i >= 0; i--) {
      const g = this.gifts[i];
      g.swayPhase += dt * 2.2;
      const surfaceY = snowEngine.getSurfaceY(g.x, screenHeight);
      if (!g.landed) {
        g.y += 42 * dt;
        g.x += Math.sin(g.swayPhase) * 14 * dt;
        if (g.y >= surfaceY - 10) {
          g.y = surfaceY - 10;
          g.landed = true;
        }
      } else {
        g.life += dt;
        if (g.life > 28) {
          this.gifts.splice(i, 1);
        }
      }
    }
  }

  public hitTestGift(x: number, y: number): GiftBox | null {
    for (let i = this.gifts.length - 1; i >= 0; i--) {
      const g = this.gifts[i];
      if (Math.abs(x - g.x) <= 18 && Math.abs(y - g.y) <= 18) {
        return g;
      }
    }
    return null;
  }

  public openGift(id: string, particles: ParticleSystem): boolean {
    const idx = this.gifts.findIndex((g) => g.id === id);
    if (idx === -1) return false;
    const [gift] = this.gifts.splice(idx, 1);
    particles.emit('confetti', gift.x, gift.y - 6, 18, ['#F4B8CC', '#A8D0E6', '#FFE39D', '#C5BBE8']);
    particles.emit('sparkle', gift.x, gift.y - 8, 8, ['#FFFFFF', '#FFE8A8']);
    return true;
  }

  public draw(
    ctx: CanvasRenderingContext2D,
    screenHeight: number,
    snowEngine: SnowEngine,
    theme: ThemePalette,
    timeSec: number
  ): void {
    if (this.train) {
      this.drawTrain(ctx, this.train, screenHeight, theme);
    }
    if (this.sleigh) {
      this.drawSleigh(ctx, this.sleigh, theme, timeSec);
    }
    for (const g of this.gifts) {
      this.drawGift(ctx, g, theme);
    }
    for (const c of this.critters) {
      this.drawCritter(ctx, c, screenHeight, snowEngine, theme);
    }
  }

  private drawTrain(ctx: CanvasRenderingContext2D, train: DistantTrain, screenHeight: number, theme: ThemePalette): void {
    const y = screenHeight * 0.805;
    ctx.save();
    ctx.translate(train.x, y);
    ctx.scale(train.dir, 1);
    ctx.globalAlpha = 0.78;
    ctx.strokeStyle = theme.inkStroke;
    ctx.lineWidth = 1;

    // Two cozy carriages + miniature locomotive
    for (const cx of [-44, -20]) {
      ctx.fillStyle = theme.cottageWood;
      ctx.beginPath();
      ctx.roundRect(cx, -10, 20, 9, 2.5);
      ctx.fill();
      ctx.fillStyle = theme.windowGlow;
      ctx.fillRect(cx + 3, -8, 4, 4);
      ctx.fillRect(cx + 10, -8, 4, 4);
    }

    // Locomotive
    ctx.fillStyle = theme.pineDark;
    ctx.beginPath();
    ctx.roundRect(5, -13, 24, 12, 3);
    ctx.fill();
    ctx.fillRect(21, -18, 4.5, 6); // chimney stack
    ctx.fillStyle = theme.windowGlow;
    ctx.fillRect(9, -10, 5, 4);

    ctx.restore();
  }

  private drawSleigh(ctx: CanvasRenderingContext2D, sleigh: SantaSleigh, theme: ThemePalette, timeSec: number): void {
    ctx.save();
    ctx.translate(sleigh.x, sleigh.y + Math.sin(timeSec * 3) * 4);
    ctx.scale(sleigh.dir, 1);
    ctx.globalAlpha = 0.82;
    ctx.strokeStyle = theme.inkStroke;
    ctx.lineWidth = 1.2;

    // Sleigh runner & body
    ctx.fillStyle = '#E7A3B4';
    ctx.beginPath();
    ctx.roundRect(-34, -10, 28, 12, 4);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-38, 5);
    ctx.quadraticCurveTo(-20, 7, -2, 3);
    ctx.stroke();

    // Cute Santa hat silhouette in sleigh
    ctx.fillStyle = '#FFFDF9';
    ctx.beginPath();
    ctx.arc(-20, -14, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E58B9A';
    ctx.beginPath();
    ctx.moveTo(-25, -15);
    ctx.lineTo(-19, -24);
    ctx.lineTo(-15, -15);
    ctx.closePath();
    ctx.fill();

    // Reindeer duo ahead
    ctx.strokeStyle = 'rgba(130, 140, 165, 0.5)';
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(36, -6);
    ctx.stroke();

    for (const rx of [16, 36]) {
      ctx.fillStyle = '#C9A894';
      ctx.beginPath();
      ctx.ellipse(rx, -6, 7, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(rx + 6, -11, 3.5, 0, Math.PI * 2);
      ctx.fill();
      // Tiny glowing Rudolph nose on front reindeer
      if (rx === 36) {
        ctx.fillStyle = '#FF9AA8';
        ctx.beginPath();
        ctx.arc(rx + 9.5, -11, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawGift(ctx: CanvasRenderingContext2D, gift: GiftBox, theme: ThemePalette): void {
    ctx.save();
    ctx.translate(gift.x, gift.y);
    ctx.strokeStyle = theme.inkStroke;
    ctx.lineWidth = 1.2;

    if (!gift.landed) {
      // Soft parachute canopy
      ctx.strokeStyle = theme.inkStroke;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.moveTo(-9, -8);
      ctx.lineTo(-12, -24);
      ctx.moveTo(9, -8);
      ctx.lineTo(12, -24);
      ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.arc(0, -24, 13, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.globalAlpha = 1;
    ctx.fillStyle = gift.color;
    ctx.beginPath();
    ctx.roundRect(-10, -10, 20, 18, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = gift.ribbonColor;
    ctx.fillRect(-2, -10, 4, 18);
    ctx.fillRect(-10, -3, 20, 4);
    ctx.restore();
  }

  private drawCritter(
    ctx: CanvasRenderingContext2D,
    c: Critter,
    screenHeight: number,
    snowEngine: SnowEngine,
    theme: ThemePalette
  ): void {
    const groundY = snowEngine.getSurfaceY(c.x, screenHeight);
    const hop = c.pauseTimer > 0 ? 0 : Math.abs(Math.sin(c.phase)) * (c.kind === 'bunny' ? 7 : 2.2);

    ctx.save();
    ctx.translate(c.x, groundY - hop);
    ctx.scale(c.dir, 1);
    ctx.strokeStyle = theme.inkStroke;
    ctx.lineWidth = 1.2;

    if (c.kind === 'penguin') {
      // Pastel slate-blue & cream penguin
      ctx.fillStyle = '#7D8FA8';
      ctx.beginPath();
      ctx.ellipse(0, -10, 7.5, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.ellipse(1.5, -9, 4.8, 7.2, 0, 0, Math.PI * 2);
      ctx.fill();
      // Beak & eye
      ctx.fillStyle = '#F5BA86';
      ctx.beginPath();
      ctx.moveTo(6.5, -14);
      ctx.lineTo(10.5, -12.5);
      ctx.lineTo(6.5, -11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#474F66';
      ctx.beginPath();
      ctx.arc(3.5, -14.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.kind === 'cat') {
      // Cozy cream-apricot cat with pastel scarf
      ctx.fillStyle = '#F5DFC8';
      ctx.beginPath();
      ctx.ellipse(0, -7, 9, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Tail
      ctx.beginPath();
      ctx.moveTo(-8, -8);
      ctx.quadraticCurveTo(-15, -15, -11, -18);
      ctx.stroke();
      // Head + ears
      ctx.beginPath();
      ctx.arc(7, -12.5, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4, -17);
      ctx.lineTo(5.5, -21.5);
      ctx.lineTo(7.5, -17.5);
      ctx.moveTo(8, -17.5);
      ctx.lineTo(10, -21.5);
      ctx.lineTo(11, -16.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E8A8BE';
      ctx.fillRect(3.5, -8.5, 6.5, 2.5);
      ctx.fillStyle = '#474F66';
      ctx.beginPath();
      ctx.arc(9, -13, 1.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Soft snow bunny
      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.ellipse(0, -6.5, 7.5, 5.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(5.5, -11, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Long ears
      ctx.beginPath();
      ctx.ellipse(4.5, -18.5, 1.8, 5, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F5C4D4';
      ctx.beginPath();
      ctx.arc(9.8, -10.8, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#474F66';
      ctx.beginPath();
      ctx.arc(7, -12, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
