import type { ThemePalette } from '../themes/themes';

export function drawPackedSnow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  theme: ThemePalette,
  rotation = 0
): void {
  const gradient = ctx.createRadialGradient(x - radius * 0.33, y - radius * 0.40, radius * 0.10, x, y, radius);
  gradient.addColorStop(0, theme.snowHighlight);
  gradient.addColorStop(0.54, theme.snowFill);
  gradient.addColorStop(0.91, theme.snowShadow);
  gradient.addColorStop(1, '#C2D4E0');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = 'rgba(121,151,178,0.13)';
  ctx.beginPath();
  for (let i = 1; i <= 8; i++) {
    const angle = i * 2.39996;
    const offset = Math.sqrt(i / 9) * radius * 0.77;
    const px = Math.cos(angle) * offset;
    const py = Math.sin(angle) * offset;
    const grain = Math.max(0.35, radius * (0.019 + (i % 3) * 0.009));
    ctx.moveTo(px + grain, py);
    ctx.ellipse(px, py, grain, grain * 0.65, angle, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.restore();
}
