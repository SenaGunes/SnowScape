import { snowmanCircles } from './snowmanGeometry';
import { getWinterReward } from '../../shared/winterCollection';
import { drawPackedSnow } from './packedSnow';
import type { SnowmanData } from '../../shared/types';
import type { ThemePalette } from '../themes/themes';
import type { SnowEngine } from './SnowEngine';

export interface SnowmanRuntimeAnim {
  blinkTimer: number;
  isBlinking: boolean;
  waveTimer: number;
  isWaving: boolean;
  mergeSquash: number; // 0..1 decaying spring after formation/upgrade
  clickBounce: number; // 0..1 decaying spring on click
  lookX: number;
  lookY: number;
  hatSnow: number;
}

export interface SnowmanBounds {
  centerX: number;
  baseY: number;
  topY: number;
  headCenterY: number;
  headRadius: number;
  maxRadius: number;
}

export class SnowmanSystem {
  private coating = 0;
  private snowfall = 0;
  public setSnowfall(dt: number, precipitation: number): void {
    this.snowfall = dt * precipitation * .019;
    this.coating = Math.min(1, this.coating + this.snowfall);
  }

  private anims = new Map<string, SnowmanRuntimeAnim>();

  private getAnim(id: string): SnowmanRuntimeAnim {
    let a = this.anims.get(id);
    if (!a) {
      a = {
        blinkTimer: 1.5 + Math.random() * 3.5,
        isBlinking: false,
        waveTimer: 2 + Math.random() * 5,
        isWaving: false,
        mergeSquash: 0,
        clickBounce: 0,
        lookX: 0,
        lookY: 0,
        hatSnow: 0
      };
      this.anims.set(id, a);
    }
    return a;
  }

  public triggerMerge(id: string): void {
    const a = this.getAnim(id);
    a.mergeSquash = 1;
    a.isWaving = true;
    a.waveTimer = 1.6;
  }

  public triggerClick(id: string): void {
    const a = this.getAnim(id);
    a.clickBounce = 1;
    a.isWaving = true;
    a.waveTimer = 1.4;
  }

  public releaseHatSnow(snowman: SnowmanData, x: number, y: number, bounds: SnowmanBounds): number {
    if ((snowman.customization.hat === 'none' && !snowman.customization.cosmetics?.hat) ||
        Math.abs(x - bounds.centerX) > bounds.headRadius * .88 ||
        y > bounds.headCenterY - bounds.headRadius * .67 ||
        y < bounds.headCenterY - bounds.headRadius * 2.35) return 0;
    const anim = this.getAnim(snowman.id);
    if (anim.hatSnow < .07) return 0;
    const mass = anim.hatSnow * bounds.headRadius * .75;
    anim.hatSnow = 0;
    return mass;
  }

  public getBounds(
    snowman: SnowmanData,
    screenWidth: number,
    screenHeight: number,
    snowEngine: SnowEngine
  ): SnowmanBounds {
    const cx = snowman.xRatio * screenWidth;
    const groundY = snowEngine.getSurfaceY(cx, screenHeight);
    const circles = snowmanCircles(snowman, cx, groundY);
    const head = circles[circles.length - 1];
    const headCenterY = head.y;
    const headRadius = head.radius;
    return {
      centerX: cx,
      baseY: groundY,
      topY: headCenterY - headRadius,
      headCenterY,
      headRadius,
      maxRadius: Math.max(...circles.map(({ radius }) => radius))
    };
  }

  public hitTest(
    x: number,
    y: number,
    snowmen: readonly SnowmanData[],
    screenWidth: number,
    screenHeight: number,
    snowEngine: SnowEngine
  ): SnowmanData | null {
    for (let i = snowmen.length - 1; i >= 0; i--) {
      const sm = snowmen[i];
      const b = this.getBounds(sm, screenWidth, screenHeight, snowEngine);
      if (
        Math.abs(x - b.centerX) <= b.maxRadius + 16 &&
        y >= b.topY - 26 &&
        y <= b.baseY + 8
      ) {
        return sm;
      }
    }
    return null;
  }

  public update(
    dt: number,
    snowmen: readonly SnowmanData[],
    pointerX: number,
    pointerY: number,
    screenWidth: number,
    screenHeight: number,
    snowEngine: SnowEngine
  ): void {
    const activeIds = new Set(snowmen.map((s) => s.id));
    for (const id of this.anims.keys()) {
      if (!activeIds.has(id)) this.anims.delete(id);
    }

    for (const sm of snowmen) {
      const a = this.getAnim(sm.id);
      a.hatSnow = sm.customization.hat === 'none' && !sm.customization.cosmetics?.hat ? 0 : Math.min(1, a.hatSnow + this.snowfall);
      const b = this.getBounds(sm, screenWidth, screenHeight, snowEngine);

      // Natural blinking
      a.blinkTimer -= dt;
      if (a.blinkTimer <= 0) {
        if (a.isBlinking) {
          a.isBlinking = false;
          a.blinkTimer = 2.4 + Math.random() * 3.8;
        } else {
          a.isBlinking = true;
          a.blinkTimer = 0.14;
        }
      }

      // Periodic friendly waving
      a.waveTimer -= dt;
      if (a.waveTimer <= 0) {
        if (a.isWaving) {
          a.isWaving = false;
          a.waveTimer = 5 + Math.random() * 8;
        } else {
          a.isWaving = true;
          a.waveTimer = 1.5;
        }
      }

      if (a.mergeSquash > 0) a.mergeSquash = Math.max(0, a.mergeSquash - dt * 2.4);
      if (a.clickBounce > 0) a.clickBounce = Math.max(0, a.clickBounce - dt * 3.2);

      // Gentle cursor tracking
      const dx = pointerX - b.centerX;
      const dy = pointerY - b.headCenterY;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const targetLookX = Math.max(-1, Math.min(1, dx / Math.max(140, dist))) * 2.4;
      const targetLookY = Math.max(-1, Math.min(1, dy / Math.max(140, dist))) * 1.8;
      a.lookX += (targetLookX - a.lookX) * Math.min(1, dt * 8);
      a.lookY += (targetLookY - a.lookY) * Math.min(1, dt * 8);
    }
  }

  public drawAll(
    ctx: CanvasRenderingContext2D,
    snowmen: readonly SnowmanData[],
    selectedId: string | null,
    hoveredId: string | null,
    screenWidth: number,
    screenHeight: number,
    snowEngine: SnowEngine,
    theme: ThemePalette,
    timeSec: number
  ): void {
    for (const sm of snowmen) {
      this.drawSnowman(
        ctx,
        sm,
        sm.id === selectedId,
        sm.id === hoveredId,
        this.getBounds(sm, screenWidth, screenHeight, snowEngine),
        theme,
        timeSec
      );
    }
  }

  public drawPreview(ctx: CanvasRenderingContext2D, snowman: SnowmanData, theme: ThemePalette): void {
    const sample = { ...snowman, id: 'preview',
      customization: { ...snowman.customization, name: '' } };
    const tiers = snowmanCircles(sample, 0, 0);
    const head = tiers[tiers.length - 1];
    const broadest = Math.max(...tiers.map(({ radius }) => radius));
    const fit = Math.min(1.4, 35 / (broadest * 1.75 + sample.scale * 15),
      62 / (-head.y + head.radius * 2.2), 16 / Math.max(1, tiers[0].radius * .23));
    ctx.save();
    ctx.translate(36, 66);
    ctx.scale(fit, fit);
    this.drawSnowman(ctx, sample, false, false, { centerX: 0, baseY: 0 }, theme, 0);
    ctx.restore();
  }

  private drawSnowman(
    ctx: CanvasRenderingContext2D,
    sm: SnowmanData,
    isSelected: boolean,
    isHovered: boolean,
    bounds: Pick<SnowmanBounds, 'centerX' | 'baseY'>,
    theme: ThemePalette,
    timeSec: number
  ): void {
    const anim = this.getAnim(sm.id);
    const cosmetics = sm.customization.cosmetics;
    const hatReward = getWinterReward(cosmetics?.hat);
    const outfitReward = getWinterReward(cosmetics?.bow ?? cosmetics?.scarf);
    const faceReward = getWinterReward(cosmetics?.face);
    if (hatReward || outfitReward || faceReward) {
      sm = { ...sm, customization: {
        ...sm.customization,
        hat: hatReward ? (hatReward.variant ? 'tophat' : 'beanie') : sm.customization.hat,
        outfit: outfitReward ? (outfitReward.kind === 'bow' ? 'bowtie' : 'scarf') : sm.customization.outfit,
        outfitColor: outfitReward?.color ?? sm.customization.outfitColor,
        face: faceReward ? (faceReward.variant ? 'surprised' : 'happy') : sm.customization.face
      } };
    }
    const scaled = sm.radii.map((r) => r * sm.scale);

    // Compute squash-and-stretch factor from merge or click bounce
    const springImpulse = Math.max(anim.mergeSquash, anim.clickBounce);
    const squashWave = springImpulse > 0 ? Math.sin((1 - springImpulse) * Math.PI * 3.4) * springImpulse * 0.18 : 0;
    const scaleX = 1 + squashWave;
    const scaleY = 1 - squashWave;

    ctx.save();
    ctx.translate(bounds.centerX, bounds.baseY);
    ctx.scale(scaleX, scaleY);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Soft ground shadow
    ctx.fillStyle = theme.snowShadow;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(0, 2, scaled[0] * 1.05, Math.max(5, scaled[0] * 0.22), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Selection halo
    if (isSelected || isHovered) {
      ctx.strokeStyle = theme.uiAccent;
      ctx.globalAlpha = isSelected ? 0.55 : 0.29;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 2, scaled[0] * 1.24, Math.max(8, scaled[0] * 0.32), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // Compute local tier center Y positions relative to bounds.baseY (y=0 at bottom)
    const centersY = snowmanCircles(sm, 0, 0).map(({ y }) => y);

    // Draw twig arms (behind/beside torso)
    const torsoIdx = scaled.length === 3 ? 1 : 0;
    const torsoY = centersY[torsoIdx];
    const torsoR = scaled[torsoIdx];
    const waveAngle = anim.isWaving ? Math.sin(timeSec * 10) * 0.36 - 0.35 : Math.sin(timeSec * 1.6 + sm.createdAt) * 0.05;

    this.drawArms(ctx, torsoR, torsoY, waveAngle, sm.customization.outfitColor, sm.customization.accessory,
      sm.customization.outfit, theme, sm.scale, sm.customization.accessoryColor ?? sm.customization.outfitColor);

    // Draw snow tiers bottom -> top
    for (let i = 0; i < scaled.length; i++) {
      const r = scaled[i];
      const y = centersY[i];
      drawPackedSnow(ctx, 0, y, r, theme, i * 0.14);
    }

    // Draw torso outfit
    const headIdx = scaled.length - 1;
    const headY = centersY[headIdx];
    const headR = scaled[headIdx];
    const gap = torsoY - headY;
    const overlap = (gap * gap + torsoR * torsoR - headR * headR) / (2 * gap);
    const neckY = torsoY - Math.min(torsoR * .92, Math.max(torsoR * .39, overlap));
    this.drawOutfit(ctx, sm, torsoY, torsoR, neckY, headR, theme);

    // Draw head expression
    this.drawFace(ctx, sm, headY, headR, anim, theme);

    // Draw hat
    this.drawHat(ctx, sm.customization.hat, hatReward?.color ?? sm.customization.outfitColor, headY, headR, theme);
    const glasses = getWinterReward(cosmetics?.glasses);
    const muffs = getWinterReward(cosmetics?.earmuffs);
    const pattern = getWinterReward(cosmetics?.pattern);
    if (muffs) {
      ctx.strokeStyle = muffs.color; ctx.lineWidth = headR * .13;
      ctx.beginPath(); ctx.ellipse(0, headY, headR * .95, headR * .87, 0, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      ctx.fillStyle = muffs.color;
      for (const sign of [-1,1]) {
        ctx.beginPath(); ctx.ellipse(sign * headR * .91, headY - headR * .10, headR * .20, headR * .31, 0, 0, 2 * Math.PI); ctx.fill();
      }
    }
    if (glasses) {
      const y = headY - headR * .16 + anim.lookY;
      ctx.strokeStyle = glasses.color; ctx.lineWidth = 1.45 * sm.scale;
      for (const x of [-headR * .34 + anim.lookX, headR * .34 + anim.lookX]) {
        ctx.beginPath(); ctx.ellipse(x, y, headR * .25, headR * .22, 0, 0, 2 * Math.PI); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(anim.lookX - headR * .09, y); ctx.quadraticCurveTo(anim.lookX,y - 2,anim.lookX + headR * .09,y); ctx.stroke();
    }
    if (pattern) {
      ctx.fillStyle = pattern.color;
      for (const x of [-.55,-.31,.31,.55]) {
        ctx.save(); ctx.translate(x * torsoR, torsoY + torsoR * .14);
        if (pattern.variant) ctx.rotate(Math.PI / 4);
        ctx.beginPath(); ctx.roundRect(-1.8 * sm.scale, -1.8 * sm.scale, 3.6 * sm.scale, 3.6 * sm.scale, pattern.variant ? 0 : 1.8 * sm.scale); ctx.fill();
        ctx.restore();
      }
    }

    if (timeSec > 0 && this.coating > .02) {
      ctx.save();
      ctx.globalAlpha *= this.coating * .77;
      ctx.fillStyle = theme.snowHighlight;
      for (const offset of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(offset * torsoR * .62, torsoY - torsoR * .58, torsoR * .23, 1.8 * sm.scale,
          offset * .48, 0, Math.PI * 2);
        ctx.fill();
      }
      if (sm.customization.hat !== 'none') {
        ctx.globalAlpha = anim.hatSnow * .77;
        ctx.beginPath();
        ctx.ellipse(0, headY - headR * 1.59, headR * .33, 1.6 * sm.scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw held accessory (broom, cocoa, flower, gift)
    this.drawAccessory(ctx, sm.customization.accessory, torsoY, torsoR, waveAngle, theme, sm.scale, sm.customization.accessoryColor);

    // Name pill tag if named (or subtle hover hint)
    if (sm.customization.name.trim()) {
      const label = sm.customization.name.trim();
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      const textW = ctx.measureText(label).width;
      const pillW = textW + 16;
      const pillY = headY - headR - (sm.customization.hat === 'none' ? 24 : 42);
      ctx.fillStyle = theme.uiGlass;
      ctx.strokeStyle = theme.uiBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-pillW / 2, pillY, pillW, 20, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = theme.uiText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, pillY + 10.5);
    }

    ctx.restore();
  }

  private drawArms(
    ctx: CanvasRenderingContext2D,
    torsoR: number,
    torsoY: number,
    waveAngle: number,
    outfitColor: string,
    accessory: string,
    outfit: string,
    theme: ThemePalette,
    scale: number,
    mittenColor: string
  ): void {
    const armLen = Math.max(18, torsoR * 0.95);
    const sleeveColor = outfit === 'coat' || outfit === 'sweater' ? outfitColor : outfit === 'tuxedo' ? '#494E66' : null;

    // Left arm
    ctx.save();
    ctx.translate(-torsoR * 0.85, torsoY - torsoR * 0.12);
    ctx.rotate(-0.35);
    ctx.strokeStyle = sleeveColor ?? '#8D7260';
    ctx.lineWidth = sleeveColor ? 6 * scale : 2.6 * scale;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-armLen, -armLen * 0.28);
    ctx.stroke();
    if (!sleeveColor) {
      ctx.lineWidth = 1.8 * scale;
      ctx.beginPath();
      ctx.moveTo(-armLen * 0.72, -armLen * 0.2);
      ctx.lineTo(-armLen * 0.86, -armLen * 0.44);
      ctx.stroke();
    }
    if (accessory === 'mittens') {
      ctx.fillStyle = mittenColor;
      ctx.beginPath();
      ctx.arc(-armLen, -armLen * 0.28, 5.2 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.inkStroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();

    // Right arm (waving)
    ctx.save();
    ctx.translate(torsoR * 0.85, torsoY - torsoR * 0.12);
    ctx.rotate(waveAngle);
    ctx.strokeStyle = sleeveColor ?? '#8D7260';
    ctx.lineWidth = sleeveColor ? 6 * scale : 2.6 * scale;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(armLen, -armLen * 0.35);
    ctx.stroke();
    if (!sleeveColor) {
      ctx.lineWidth = 1.8 * scale;
      ctx.beginPath();
      ctx.moveTo(armLen * 0.74, -armLen * 0.26);
      ctx.lineTo(armLen * 0.9, -armLen * 0.5);
      ctx.stroke();
    }
    if (accessory === 'mittens') {
      ctx.fillStyle = mittenColor;
      ctx.beginPath();
      ctx.arc(armLen, -armLen * 0.35, 5.2 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.inkStroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawOutfit(
    ctx: CanvasRenderingContext2D,
    sm: SnowmanData,
    torsoY: number,
    torsoR: number,
    neckY: number,
    headR: number,
    theme: ThemePalette
  ): void {
    const { outfit, outfitColor } = sm.customization;
    const s = sm.scale;

    // Classic coal buttons when no full-coverage coat/sweater
    if (outfit === 'none' || outfit === 'scarf' || outfit === 'winter-scarf' || outfit === 'bowtie') {
      ctx.fillStyle = sm.customization.buttonColor ?? theme.inkStroke;
      for (const dy of [-torsoR * 0.22, torsoR * 0.14, torsoR * 0.48]) {
        ctx.beginPath();
        ctx.arc(0, torsoY + dy, 2.6 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (outfit === 'scarf' || outfit === 'winter-scarf') {
      ctx.fillStyle = outfit === 'winter-scarf' ? '#ABC9DF' : outfitColor;
      ctx.strokeStyle = theme.inkStroke;
      ctx.lineWidth = 1.1;
      // Neck wrap
      ctx.beginPath();
      ctx.roundRect(-headR * 0.85, neckY - 4 * s, headR * 1.7, 9 * s, 4.5 * s);
      ctx.fill();
      ctx.stroke();
      // Hanging tail
      ctx.beginPath();
      ctx.roundRect(headR * 0.2, neckY + 2 * s, 8.5 * s, torsoR * 0.72, 4 * s);
      ctx.fill();
      ctx.stroke();
      this.drawKnit(ctx, -headR * 0.64, neckY - 2 * s, headR * 1.28, 5 * s, 2.8 * s);
      this.drawKnit(ctx, headR * 0.2 + s, neckY + 4 * s, 6 * s, torsoR * 0.56, 2.4 * s);
      if (outfit === 'winter-scarf') {
        ctx.strokeStyle = '#EEF6FA';
        ctx.lineWidth = 1.35 * s;
        ctx.beginPath();
        ctx.moveTo(-headR * .74, neckY + 2.4 * s);
        ctx.lineTo(headR * .76, neckY + 2.4 * s);
        for (let i = 0; i < 3; i++) {
          const fringe = headR * .20 + (1.6 + i * 2.2) * s;
          ctx.moveTo(fringe, neckY + torsoR * .69);
          ctx.lineTo(fringe, neckY + torsoR * .72 + 3 * s);
        }
        ctx.stroke();
      }
    } else if (outfit === 'sweater') {
      ctx.fillStyle = outfitColor;
      ctx.strokeStyle = theme.inkStroke;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, torsoY + torsoR * 0.06, torsoR * 0.92, torsoR * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.clip();
      this.drawKnit(ctx, -torsoR * 0.88, torsoY - torsoR * 0.64, torsoR * 1.76, torsoR * 1.4, 3.6 * s);
      ctx.restore();
      // Cozy knit stripe
      ctx.strokeStyle = '#FFFDF9';
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2.4 * s;
      ctx.beginPath();
      ctx.moveTo(-torsoR * 0.72, torsoY);
      ctx.lineTo(torsoR * 0.72, torsoY);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (outfit === 'coat') {
      ctx.save();
      ctx.beginPath(); ctx.arc(0, torsoY, torsoR * .98, 0, 2 * Math.PI); ctx.clip();
      ctx.fillStyle = outfitColor;
      ctx.strokeStyle = theme.inkStroke;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-torsoR * 0.88, torsoY - torsoR * 0.62, torsoR * 1.76, torsoR * 1.4, 10 * s);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // Fluffy collar + buttons
      ctx.fillStyle = '#FFFDF8';
      ctx.beginPath();
      ctx.roundRect(-headR * 0.7, neckY - 4 * s, headR * 1.4, 7 * s, 3.5 * s);
      ctx.fill();
      ctx.fillStyle = sm.customization.buttonColor ?? theme.inkStroke;
      for (const dy of [-torsoR * 0.15, torsoR * 0.25]) {
        ctx.beginPath();
        ctx.arc(0, torsoY + dy, 2.5 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (outfit === 'bowtie') {
      ctx.fillStyle = outfitColor;
      ctx.strokeStyle = theme.inkStroke;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, neckY);
      ctx.lineTo(-10 * s, neckY - 5.5 * s);
      ctx.lineTo(-10 * s, neckY + 5.5 * s);
      ctx.closePath();
      ctx.moveTo(0, neckY);
      ctx.lineTo(10 * s, neckY - 5.5 * s);
      ctx.lineTo(10 * s, neckY + 5.5 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, neckY, 2.8 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (outfit === 'tuxedo') {
      ctx.fillStyle = '#4B5069';
      ctx.strokeStyle = theme.inkStroke;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, torsoY + torsoR * 0.08, torsoR * 0.9, torsoR * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Crisp shirt V
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-headR * 0.48, neckY);
      ctx.lineTo(headR * 0.48, neckY);
      ctx.lineTo(0, torsoY + torsoR * 0.45);
      ctx.closePath();
      ctx.fill();
      // Bowtie
      ctx.fillStyle = outfitColor;
      ctx.beginPath();
      ctx.moveTo(0, neckY + 2 * s);
      ctx.lineTo(-8 * s, neckY - 3 * s);
      ctx.lineTo(-8 * s, neckY + 6 * s);
      ctx.closePath();
      ctx.moveTo(0, neckY + 2 * s);
      ctx.lineTo(8 * s, neckY - 3 * s);
      ctx.lineTo(8 * s, neckY + 6 * s);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawKnit(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, stitch: number): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,253,244,0.58)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let row = 0; row * stitch < h; row++) {
      for (let col = 0; col * stitch < w; col++) {
        const px = x + col * stitch;
        const py = y + row * stitch;
        ctx.moveTo(px, py);
        ctx.quadraticCurveTo(px + stitch * 0.15, py + stitch * 0.55, px + stitch * 0.43, py + stitch * 0.68);
        ctx.quadraticCurveTo(px + stitch * 0.75, py + stitch * 0.55, px + stitch * 0.88, py);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawFace(
    ctx: CanvasRenderingContext2D,
    sm: SnowmanData,
    headY: number,
    headR: number,
    anim: SnowmanRuntimeAnim,
    theme: ThemePalette
  ): void {
    const face = sm.customization.face;
    const s = sm.scale;
    const eyeY = headY - headR * 0.16 + anim.lookY;
    const eyeSpread = headR * 0.34;
    const lx = -eyeSpread + anim.lookX;
    const rx = eyeSpread + anim.lookX;

    // Rosy pastel cheeks
    ctx.fillStyle = 'rgba(244, 168, 192, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-headR * 0.48, headY + headR * 0.12, 4.4 * s, 2.7 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(headR * 0.48, headY + headR * 0.12, 4.4 * s, 2.7 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = theme.inkStroke;
    ctx.fillStyle = '#474F66';
    ctx.lineWidth = 1.6 * s;

    if (anim.isBlinking || face === 'sleepy') {
      // Closed soft curved eyelids
      for (const ex of [lx, rx]) {
        ctx.beginPath();
        ctx.arc(ex, eyeY + 1, 3.2 * s, 0.15, Math.PI - 0.15);
        ctx.stroke();
      }
    } else if (face === 'happy') {
      // Cheerful upturned arc eyes
      for (const ex of [lx, rx]) {
        ctx.beginPath();
        ctx.arc(ex, eyeY + 1.5 * s, 3.2 * s, Math.PI + 0.25, -0.25);
        ctx.stroke();
      }
    } else if (face === 'surprised') {
      for (const ex of [lx, rx]) {
        ctx.beginPath();
        ctx.arc(ex, eyeY, 3.3 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex - 0.8 * s, eyeY - 0.8 * s, 1.1 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#474F66';
      }
    } else {
      // Classic button eyes with sparkle
      for (const ex of [lx, rx]) {
        ctx.beginPath();
        ctx.arc(ex, eyeY, 2.6 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex - 0.7 * s, eyeY - 0.7 * s, 0.85 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#474F66';
      }
    }

    // Carrot nose
    const noseY = headY + headR * 0.06 + anim.lookY * 0.5;
    ctx.fillStyle = '#F3A678';
    ctx.beginPath();
    ctx.moveTo(anim.lookX * 0.6, noseY - 2.4 * s);
    ctx.lineTo(headR * 0.56 + anim.lookX * 0.6, noseY + 1.5 * s);
    ctx.lineTo(anim.lookX * 0.6, noseY + 3.2 * s);
    ctx.closePath();
    ctx.fill();

    // Mouth
    const mouthY = headY + headR * 0.34;
    ctx.strokeStyle = '#525970';
    ctx.lineWidth = 1.5 * s;
    if (face === 'surprised') {
      ctx.beginPath();
      ctx.ellipse(anim.lookX * 0.4, mouthY + 1.5 * s, 2.8 * s, 3.6 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (face === 'sleepy') {
      ctx.beginPath();
      ctx.moveTo(-4 * s, mouthY + 1.5 * s);
      ctx.quadraticCurveTo(0, mouthY + 3.2 * s, 4 * s, mouthY + 1.5 * s);
      ctx.stroke();
    } else if (face === 'happy') {
      ctx.beginPath();
      ctx.arc(0, mouthY - 2 * s, 6.2 * s, 0.25, Math.PI - 0.25);
      ctx.stroke();
    } else {
      // Dotted classic coal smile
      ctx.fillStyle = '#525970';
      for (const [dx, dy] of [
        [-5, 0],
        [-2.5, 2],
        [0, 2.7],
        [2.5, 2],
        [5, 0]
      ]) {
        ctx.beginPath();
        ctx.arc(dx * s, mouthY + dy * s, 1.3 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawHat(
    ctx: CanvasRenderingContext2D,
    hat: SnowmanData['customization']['hat'],
    color: string,
    headY: number,
    headR: number,
    theme: ThemePalette
  ): void {
    if (hat === 'none') return;
    const topY = headY - headR * 0.78;
    ctx.save();
    ctx.strokeStyle = theme.inkStroke;
    ctx.lineWidth = 1.3;

    if (hat === 'beanie' || hat === 'frost-cap') {
      ctx.fillStyle = hat === 'frost-cap' ? '#9BBCCF' : color;
      ctx.beginPath();
      ctx.arc(0, topY + 2, headR * 0.92, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Ribbed cuff
      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.roundRect(-headR * 0.96, topY - 2, headR * 1.92, headR * 0.34, 4);
      ctx.fill();
      ctx.stroke();
      // Pom-pom
      ctx.beginPath();
      ctx.arc(0, topY - headR * 0.92, headR * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (hat === 'frost-cap') {
        ctx.strokeStyle = '#E4F0F5';
        ctx.lineWidth = 1.1;
        for (const offset of [-.40, 0, .40]) {
          ctx.beginPath();
          ctx.moveTo(headR * offset, topY - headR * .61);
          ctx.lineTo(headR * (offset + .12), topY - headR * .38);
          ctx.lineTo(headR * offset, topY - headR * .16);
          ctx.stroke();
        }
      }
    } else if (hat === 'santa') {
      ctx.fillStyle = '#E58B9A'; // Soft pastel berry-red
      ctx.beginPath();
      ctx.moveTo(-headR * 0.92, topY + 2);
      ctx.quadraticCurveTo(-headR * 0.2, topY - headR * 1.3, headR * 0.95, topY - headR * 0.55);
      ctx.quadraticCurveTo(headR * 0.4, topY - headR * 0.25, headR * 0.92, topY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFDF9';
      ctx.beginPath();
      ctx.roundRect(-headR * 0.98, topY - 2, headR * 1.96, headR * 0.34, 5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(headR * 0.98, topY - headR * 0.52, headR * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (hat === 'tophat') {
      ctx.fillStyle = '#555C73';
      // Crown
      ctx.beginPath();
      ctx.roundRect(-headR * 0.65, topY - headR * 1.08, headR * 1.3, headR * 1.05, [4, 4, 0, 0]);
      ctx.fill();
      ctx.stroke();
      // Ribbon
      ctx.fillStyle = color;
      ctx.fillRect(-headR * 0.65, topY - headR * 0.28, headR * 1.3, headR * 0.22);
      // Brim
      ctx.fillStyle = '#555C73';
      ctx.beginPath();
      ctx.roundRect(-headR * 1.08, topY - 3, headR * 2.16, headR * 0.24, 3);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawAccessory(
    ctx: CanvasRenderingContext2D,
    accessory: SnowmanData['customization']['accessory'],
    torsoY: number,
    torsoR: number,
    waveAngle: number,
    theme: ThemePalette,
    scale: number,
    accent?: string
  ): void {
    if (accessory === 'none' || accessory === 'mittens') return;

    const arm = Math.max(18, torsoR * .95);
    const handX = torsoR * .85 + arm * (Math.cos(waveAngle) + .35 * Math.sin(waveAngle));
    const handY = torsoY - torsoR * .12 + arm * (Math.sin(waveAngle) - .35 * Math.cos(waveAngle));

    ctx.save();
    ctx.strokeStyle = theme.inkStroke;
    ctx.lineWidth = 1.2;

    if (accessory === 'broom') {
      const bx = -torsoR * .85 - arm * (Math.cos(.35) + .28 * Math.sin(.35));
      const hand = torsoY - torsoR * .12 + arm * (Math.sin(.35) - .28 * Math.cos(.35));
      ctx.strokeStyle = '#9D826E';
      ctx.lineWidth = 2.6 * scale;
      ctx.beginPath();
      ctx.moveTo(bx + 1.5 * scale, hand - torsoR * .93);
      ctx.lineTo(bx - 1.5 * scale, hand + torsoR * .85);
      ctx.stroke();

      ctx.fillStyle = accent ?? '#E5CAA3';
      ctx.strokeStyle = theme.inkStroke;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(bx + 1.5 * scale, hand - torsoR * .82);
      ctx.lineTo(bx - 7 * scale, hand - torsoR * 1.43);
      ctx.lineTo(bx + 10 * scale, hand - torsoR * 1.39);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (accessory === 'cocoa') {
      ctx.fillStyle = accent ?? '#F2C1CF';
      ctx.beginPath();
      ctx.roundRect(handX - 5 * scale, handY - 4 * scale, 10 * scale, 10 * scale, 2.5 * scale);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9E7363';
      ctx.fillRect(handX - 4 * scale, handY - 3 * scale, 8 * scale, 2.4 * scale);
    } else if (accessory === 'flower') {
      ctx.strokeStyle = '#89B29B';
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(handX, handY + 5 * scale);
      ctx.lineTo(handX + 3 * scale, handY - 8 * scale);
      ctx.stroke();

      ctx.fillStyle = accent ?? '#F7C4D6';
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(
          handX + 3 * scale + Math.cos(ang) * 4.2 * scale,
          handY - 9 * scale + Math.sin(ang) * 4.2 * scale,
          2.6 * scale,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = '#FFE28F';
      ctx.beginPath();
      ctx.arc(handX + 3 * scale, handY - 9 * scale, 2.3 * scale, 0, Math.PI * 2);
      ctx.fill();
    } else if (accessory === 'lantern' || accessory === 'pine-sprig') {
      ctx.translate(handX, handY);
      ctx.scale(scale, scale);
      if (accessory === 'lantern') {
        const glow = ctx.createRadialGradient(0, 3, 1, 0, 3, 12);
        glow.addColorStop(0, 'rgba(255,216,131,.48)');
        glow.addColorStop(1, 'rgba(255,216,131,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(-12, -9, 24, 24);
        ctx.fillStyle = accent ?? '#EAC687';
        ctx.strokeStyle = '#8B8176';
        ctx.beginPath();
        ctx.roundRect(-4.5, -1, 9, 10, 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, -1, 3.0, Math.PI, 0);
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 8);
        ctx.stroke();
      } else {
        ctx.strokeStyle = accent ?? '#7D9F91';
        ctx.beginPath();
        ctx.moveTo(-1, 4);
        ctx.quadraticCurveTo(3, -1, 6, -11);
        for (const [x, y] of [[2,-1],[4,-5],[5,-8]]) {
          ctx.moveTo(x - 4, y - 3);
          ctx.lineTo(x, y);
          ctx.lineTo(x + 4, y - 2);
        }
        ctx.stroke();
        ctx.fillStyle = '#F5EEE6';
        ctx.beginPath();
        ctx.arc(3.5, -5.5, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (accessory === 'gift') {
      const gx = handX;
      const gy = handY + 3 * scale;
      ctx.fillStyle = accent ?? '#EBB3C5';
      ctx.beginPath();
      ctx.roundRect(gx - 8 * scale, gy - 7 * scale, 16 * scale, 14 * scale, 3 * scale);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF5D6';
      ctx.fillRect(gx - 1.5 * scale, gy - 7 * scale, 3 * scale, 14 * scale);
      ctx.fillRect(gx - 8 * scale, gy - 1.5 * scale, 16 * scale, 3 * scale);
    }

    ctx.restore();
  }
}
