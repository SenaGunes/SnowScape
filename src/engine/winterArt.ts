/** Wheel contact line shared by the landscape, train and its steam. */
export function railY(x: number, width: number, height: number): number {
  const progress = x / width;
  return height - Math.min(height * 0.175, 188) + Math.sin(progress * Math.PI * 2.1 - 0.52) * 6
    + (progress - 0.5) * 8;
}

let shadowStamp: HTMLCanvasElement | undefined;

export function groundShadow(ctx: CanvasRenderingContext2D, radius: number, alpha = 0.22): void {
  if (!shadowStamp) {
    const stamp = ctx.canvas.ownerDocument.createElement('canvas');
    stamp.width = 64; stamp.height = 64;
    const paint = stamp.getContext('2d')!;
    const shade = paint.createRadialGradient(30, 29, 1, 32, 32, 31);
    shade.addColorStop(0, 'rgba(70,92,118,.94)');
    shade.addColorStop(.40, 'rgba(91,114,141,.58)');
    shade.addColorStop(1, 'rgba(102,123,150,0)');
    paint.fillStyle = shade; paint.fillRect(0, 0, 64, 64);
    shadowStamp = stamp;
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.drawImage(shadowStamp, -radius * .89, -radius * .16, radius * 2, radius * .49);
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
