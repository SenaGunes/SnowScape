export type ParticleKind = 'snow-puff' | 'smoke' | 'chimney-smoke' | 'sparkle' | 'confetti' | 'glint' | 'snowman-trail';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  kind: ParticleKind;
  pinprick?: boolean;
}

export class ParticleSystem {
  private smokeStamp: HTMLCanvasElement | null = null;
  private particles: Particle[] = [];
  private readonly pool: Particle[] = [];
  private readonly maxParticles = 260;
  private budget = this.maxParticles;

  public setBudget(budget: number): void {
    this.budget = Math.max(1, Math.min(this.maxParticles, budget));
    while (this.particles.length > this.budget) this.pool.push(this.particles.pop()!);
  }

  public emitPlowSpray(x: number, y: number, direction: number, loadRate: number): void {
    const depth = Math.min(1, loadRate / 45);
    const count = depth >= .7 ? 4 : depth >= .32 ? 3 : 2;
    this.emit('snow-puff', x, y, count, ['#FBFCFA', '#E4F0F5']);
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particles.length - count + i];
      const fine = i % 2 === 0;
      p.x += direction * (1.5 + Math.random() * 4);
      p.vx = direction * (12 + depth * 16 + Math.random() * (fine ? 26 : 12));
      p.vy = -12 - depth * 17 - Math.random() * (fine ? 22 : 9);
      p.radius = (fine ? .85 : 1.7) + Math.random() * (fine ? .65 : 1.4);
      p.maxLife = .28 + Math.random() * .23;
    }
  }

  public emitSnowmanTrail(x: number, y: number, direction: number, lowPower: boolean): void {
    const limit = lowPower ? 12 : 28;
    let active = 0;
    for (const p of this.particles) if (p.kind === 'snowman-trail') active++;
    const count = Math.min(lowPower ? 1 : 2, limit - active);
    if (count <= 0) return;
    this.emit('snowman-trail', x, y, count, ['#FFEDC5', '#F1F7FF']);
    for (const p of this.particles.slice(-count)) {
      p.x += (Math.random() - .5) * 12;
      p.y += (Math.random() - .5) * 11;
      p.vx = -direction * (4 + Math.random() * 10);
      p.vy = -4 - Math.random() * 7;
      p.radius = 1.1 + Math.random() * 2.1;
      p.maxLife = 1.2 + Math.random() * .65;
      p.pinprick = Math.random() < .36;
    }
  }

  public emit(
    kind: ParticleKind,
    x: number,
    y: number,
    count: number,
    colors: string[] = ['#FFFFFF']
  ): void {
    const chimneySmoke = kind === 'chimney-smoke';
    const smoke = kind === 'smoke' || chimneySmoke;
    for (let i = 0; i < count; i++) {
      const particle = (this.particles.length >= this.budget ? this.particles.shift() : this.pool.pop()) ?? {} as Particle;
      const angle = Math.random() * Math.PI * 2;
      const speed =
        smoke
          ? 8 + Math.random() * 10
          : kind === 'confetti'
            ? 35 + Math.random() * 75
            : 18 + Math.random() * 45;

      particle.x = x;
      particle.y = y;
      particle.vx = kind === 'glint' ? Math.cos(angle) * 9 : smoke ? (Math.random() - 0.5) * 10 : Math.cos(angle) * speed;
      particle.vy =
          kind === 'glint' ? 4
          : chimneySmoke ? -(11 + Math.random() * 9)
          : smoke
            ? -(14 + Math.random() * 14)
            : kind === 'sparkle'
              ? -Math.abs(Math.sin(angle) * speed) - 10
              : Math.sin(angle) * speed - 18;
      particle.radius =
          kind === 'glint' ? .65 + Math.random() * 1.2
          : smoke
            ? 1.6 + Math.random() * 2.2
            : kind === 'confetti'
              ? 3 + Math.random() * 2.5
              : 2 + Math.random() * 2.8;
      particle.life = 0;
      particle.maxLife =
          smoke
            ? 2.8 + Math.random() * 1.6
            : kind === 'confetti'
              ? 1.4 + Math.random() * 0.7
              : 0.55 + Math.random() * 0.45;
      particle.color = colors[i % colors.length];
      particle.kind = kind;
      particle.pinprick = false;
      this.particles.push(particle);
    }
  }

  public update(dt: number, windStrength: number): void {
    let active = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.pool.push(p);
        continue;
      }

      if (p.kind === 'smoke' || p.kind === 'chimney-smoke') {
        const chimney = p.kind === 'chimney-smoke';
        const curl = chimney ? Math.sin(p.life * 2.4 + p.maxLife * 8) * 4 : 0;
        p.vx += (windStrength * 0.35 + curl - p.vx) * dt * 0.8;
        p.radius += dt * (chimney ? 3.8 : 3.2);
      } else if (p.kind === 'confetti' || p.kind === 'snow-puff') {
        p.vy += 120 * dt;
        p.vx *= 1 - dt * 1.4;
      } else if (p.kind !== 'snowman-trail') {
        p.vy += 20 * dt;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      this.particles[active++] = p;
    }
    this.particles.length = active;
  }

  private getSmokeStamp(ctx: CanvasRenderingContext2D): HTMLCanvasElement {
    if (this.smokeStamp) return this.smokeStamp;
    const stamp = ctx.canvas.ownerDocument.createElement('canvas');
    stamp.width = stamp.height = 32;
    const paint = stamp.getContext('2d')!;
    const gradient = paint.createRadialGradient(16, 16, 1, 16, 16, 16);
    gradient.addColorStop(0, '#EDF1F6');
    gradient.addColorStop(0.5, 'rgba(229,236,243,0.44)');
    gradient.addColorStop(1, 'rgba(229,236,243,0)');
    paint.fillStyle = gradient;
    paint.fillRect(0, 0, 32, 32);
    this.smokeStamp = stamp;
    return stamp;
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    if (this.particles.length === 0) return;
    ctx.save();
    for (const p of this.particles) {
      const progress = p.life / p.maxLife;
      const chimney = p.kind === 'chimney-smoke';
      const smoke = chimney || p.kind === 'smoke';
      const alpha = chimney ? Math.min(1, p.life / .24) * (1 - progress) ** 1.45 * .14
        : p.kind === 'snowman-trail' ? Math.min(1, p.life / .08) * (1 - progress) ** 1.22 * .80
          : (1 - progress) * (smoke ? .17 : p.kind === 'glint' ? .35 : .88);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = p.color;

      if (smoke) {
        const r = p.radius * 1.4;
        const halfWidth = chimney ? r * (1 + progress * .35) : r;
        ctx.drawImage(this.getSmokeStamp(ctx), p.x - halfWidth, p.y - r, halfWidth * 2, r * 2);
      } else if (p.kind === 'sparkle' || p.kind === 'glint' || (p.kind === 'snowman-trail' && !p.pinprick)) {
        ctx.beginPath();
        const r = p.radius;
        ctx.moveTo(p.x, p.y - r * 1.5);
        ctx.lineTo(p.x + r * 0.45, p.y - r * 0.45);
        ctx.lineTo(p.x + r * 1.5, p.y);
        ctx.lineTo(p.x + r * 0.45, p.y + r * 0.45);
        ctx.lineTo(p.x, p.y + r * 1.5);
        ctx.lineTo(p.x - r * 0.45, p.y + r * 0.45);
        ctx.lineTo(p.x - r * 1.5, p.y);
        ctx.lineTo(p.x - r * 0.45, p.y - r * 0.45);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.fillRect(p.x - p.radius, p.y - p.radius * 0.6, p.radius * 2, p.radius * 1.2);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
