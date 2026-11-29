/** Wheel contact line shared by the landscape, train and its steam. */
export function railY(x: number, width: number, height: number): number {
  const progress = x / width;
  return height - Math.min(height * 0.175, 188) + Math.sin(progress * Math.PI * 2.1 - 0.52) * 6
    + (progress - 0.5) * 8;
}

export function groundShadow(ctx: CanvasRenderingContext2D, radius: number, alpha = 0.22): void {
  ctx.save();
  ctx.scale(1, 0.24);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  shade.addColorStop(0, `rgba(72,98,111,${alpha})`);
  shade.addColorStop(1, 'rgba(72,98,111,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();
}

export function wheel(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#526672';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#B7CBD0';
  ctx.lineWidth = Math.max(0.65, r * 0.17);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.moveTo(-r * 0.57, 0);
    ctx.lineTo(r * 0.57, 0);
    ctx.rotate(Math.PI / 4);
  }
  ctx.stroke();
  ctx.fillStyle = '#E4EAE7';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
