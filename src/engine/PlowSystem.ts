import type { ThemePalette } from '../themes/themes';
import type { SnowEngine } from './SnowEngine';
import type { ParticleSystem } from './ParticleSystem';

export interface SnowPlow {
  id: number;
  x: number;
  dir: 1 | -1;
  speed: number;
  carriedSnow: number;
  bodyColor: string;
  accentColor: string;
  bobPhase: number;
  dropZoneRatio: number;
  mode: 'patrol' | 'deliver';
}

const PLOW_COLORS = [
  { body: '#A8D0E6', accent: '#F4C2D7' }, // Buz mavisi & pudra pembe
  { body: '#F4C8D8', accent: '#FFF3D6' }, // Pudra pembe & krem
  { body: '#C7BEE8', accent: '#BFE3D8' }  // Lavanta & nane yeşili
];

export class PlowSystem {
  private plows: SnowPlow[] = [];
  private dropZoneRatios = [0.16, 0.5, 0.84];

  public syncCount(count: number, screenWidth: number): void {
    const safeCount = Math.max(0, Math.min(3, Math.round(count)));
    while (this.plows.length < safeCount) {
      const idx = this.plows.length;
      const palette = PLOW_COLORS[idx % PLOW_COLORS.length];
      this.plows.push({
        id: idx,
        x: Math.max(80, Math.min(screenWidth - 80, screenWidth * (0.2 + idx * 0.3))),
        dir: idx % 2 === 0 ? 1 : -1,
        speed: 38 + idx * 5,
        carriedSnow: 0,
        bodyColor: palette.body,
        accentColor: palette.accent,
        bobPhase: idx * 1.7,
        dropZoneRatio: this.dropZoneRatios[idx % this.dropZoneRatios.length],
        mode: 'patrol'
      });
    }
    if (this.plows.length > safeCount) {
      this.plows.length = safeCount;
    }
  }

  public update(
    dt: number,
    screenWidth: number,
    screenHeight: number,
    snowEngine: SnowEngine,
    particles: ParticleSystem,
    onSnowCollected: (amount: number) => void
  ): void {
    const margin = 52;
    for (const plow of this.plows) {
      plow.bobPhase += dt * 7;

      const dropX = Math.max(margin + 20, Math.min(screenWidth - margin - 20, screenWidth * plow.dropZoneRatio));

      if (plow.mode === 'deliver') {
        const dx = dropX - plow.x;
        if (Math.abs(dx) < 12) {
          // Deposit carried snow into a neat collection mound + add to usable reserve
          const deposited = Math.max(4, plow.carriedSnow);
          snowEngine.addSnowAt(dropX, 34, Math.min(18, deposited * 0.65));
          onSnowCollected(deposited * 0.55);
          particles.emit('snow-puff', dropX, snowEngine.getSurfaceY(dropX, screenHeight) - 6, 6, ['#FFFFFF', '#EAF4FC']);
          plow.carriedSnow = 0;
          plow.mode = 'patrol';
          plow.dir = plow.x > screenWidth * 0.5 ? -1 : 1;
        } else {
          plow.dir = dx >= 0 ? 1 : -1;
        }
      }

      plow.x += plow.dir * plow.speed * dt;
      if (plow.x <= margin) {
        plow.x = margin;
        plow.dir = 1;
      } else if (plow.x >= screenWidth - margin) {
        plow.x = screenWidth - margin;
        plow.dir = -1;
      }

      // Scoop excess snow in front of the blade when patrolling
      if (plow.mode === 'patrol') {
        const bladeX = plow.x + plow.dir * 26;
        const heightHere = snowEngine.getHeightAt(bladeX);
        if (heightHere > 24) {
          const scooped = snowEngine.scoopSnow(bladeX, 18, dt * 8.5);
          if (scooped > 0) {
            plow.carriedSnow += scooped;
            if (Math.random() < dt * 7) {
              particles.emit(
                'snow-puff',
                bladeX,
                snowEngine.getSurfaceY(bladeX, screenHeight) - 3,
                1,
                ['#FFFFFF']
              );
            }
          }
        }
        if (plow.carriedSnow >= 24) {
          plow.mode = 'deliver';
        }
      }
    }
  }

  public getPlows(): readonly SnowPlow[] {
    return this.plows;
  }

  public hitTest(x: number, y: number, screenHeight: number, snowEngine: SnowEngine): SnowPlow | null {
    for (const plow of this.plows) {
      const groundY = snowEngine.getSurfaceY(plow.x, screenHeight);
      if (Math.abs(x - plow.x) <= 34 && y >= groundY - 36 && y <= groundY + 8) {
        return plow;
      }
    }
    return null;
  }

  public nudgePlow(plow: SnowPlow): void {
    plow.dir = plow.dir === 1 ? -1 : 1;
  }

  public draw(
    ctx: CanvasRenderingContext2D,
    screenHeight: number,
    snowEngine: SnowEngine,
    theme: ThemePalette,
    timeSec: number
  ): void {
    for (const plow of this.plows) {
      const groundY = snowEngine.getSurfaceY(plow.x, screenHeight);
      const bob = Math.sin(plow.bobPhase) * 1.1;

      ctx.save();
      ctx.translate(plow.x, groundY + bob);
      ctx.scale(plow.dir, 1);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Soft ground shadow
      ctx.fillStyle = theme.snowShadow;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.ellipse(0, 2, 24, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Snow carried inside scoop mound
      if (plow.carriedSnow > 2) {
        const moundR = Math.min(11, 4 + plow.carriedSnow * 0.25);
        ctx.fillStyle = theme.snowHighlight;
        ctx.beginPath();
        ctx.arc(24, -moundR * 0.55, moundR, Math.PI, 0);
        ctx.fill();
      }

      // Main chubby plow body
      ctx.fillStyle = plow.bodyColor;
      ctx.strokeStyle = theme.inkStroke;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-20, -20, 34, 15, 6);
      ctx.fill();
      ctx.stroke();

      // Cabin top
      ctx.fillStyle = plow.accentColor;
      ctx.beginPath();
      ctx.roundRect(-14, -31, 20, 13, [6, 6, 2, 2]);
      ctx.fill();
      ctx.stroke();

      // Cozy window
      ctx.fillStyle = '#FFF9E8';
      ctx.beginPath();
      ctx.roundRect(-4, -28, 8, 7, 2.5);
      ctx.fill();
      ctx.stroke();

      // Rotating soft amber beacon on roof
      const beaconPulse = 0.55 + 0.45 * Math.sin(timeSec * 6 + plow.id);
      ctx.fillStyle = `rgba(255, 224, 130, ${beaconPulse})`;
      ctx.beginPath();
      ctx.arc(-4, -33.5, 3, 0, Math.PI * 2);
      ctx.fill();

      // Soft warm headlight cone
      const beam = ctx.createLinearGradient(14, -13, 38, -10);
      beam.addColorStop(0, 'rgba(255, 238, 175, 0.42)');
      beam.addColorStop(1, 'rgba(255, 238, 175, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(14, -15);
      ctx.lineTo(38, -22);
      ctx.lineTo(38, -5);
      ctx.lineTo(14, -10);
      ctx.closePath();
      ctx.fill();

      // Curved front scoop blade
      ctx.fillStyle = '#E8EEF5';
      ctx.beginPath();
      ctx.moveTo(14, -18);
      ctx.quadraticCurveTo(23, -10, 21, -1);
      ctx.lineTo(15, -1);
      ctx.quadraticCurveTo(17, -9, 12, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Two cute wheels
      for (const wx of [-11, 6]) {
        ctx.fillStyle = theme.inkStroke;
        ctx.beginPath();
        ctx.arc(wx, -3.5, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFDF9';
        ctx.beginPath();
        ctx.arc(wx, -3.5, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }
}
