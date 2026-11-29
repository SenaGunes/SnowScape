import { ORNAMENT_KINDS } from '../../shared/ornaments';
import type { WinterReward } from '../../shared/winterCollection';

export function drawOrnament(ctx: CanvasRenderingContext2D, id: number, x: number, y: number, scale = 1,
  reward?: WinterReward): void {
  const original = ORNAMENT_KINDS[id % ORNAMENT_KINDS.length];
  const applies = reward && (reward.kind === original || (original === 'ball' && reward.kind === 'crystal'));
  const kind = applies ? reward.kind : original;
  const warm = id < ORNAMENT_KINDS.length;
  const rose = applies ? reward.color : warm ? '#D58F9D' : '#AAB7DA';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = applies ? reward.color : '#E8BC73';
  if (kind === 'crystal') {
    ctx.beginPath(); ctx.moveTo(0,-7); ctx.lineTo(4,-1); ctx.lineTo(0,7); ctx.lineTo(-4,-1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#F9F1FA'; ctx.beginPath(); ctx.moveTo(0,-7); ctx.lineTo(0,7); ctx.lineTo(-4,-1); ctx.closePath(); ctx.fill();
  } else if (kind === 'ball') {
    ctx.fillRect(-1.4, -6, 2.8, 2);
    ctx.fillStyle = rose;
    ctx.beginPath(); ctx.arc(0, .2, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(92,76,105,.28)'; ctx.lineWidth = .65; ctx.stroke();
    ctx.fillStyle = '#FFF3DE';
    ctx.beginPath(); ctx.ellipse(-1.4, -1.4, 1.15, .65, -.5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'ribbon') {
    ctx.fillStyle = rose;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-8, -9, -8, 6, 0, 1);
    ctx.bezierCurveTo(8, 6, 8, -9, 0, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(255,242,222,.58)'; ctx.lineWidth = .65;
    ctx.beginPath(); ctx.moveTo(-1.5, -.6); ctx.quadraticCurveTo(-3.4, -2.9, -5, -2);
    ctx.moveTo(1.5, -.6); ctx.quadraticCurveTo(3.4, -2.9, 5, -2); ctx.stroke();
    ctx.strokeStyle = rose; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-.7, 1); ctx.lineTo(-3.2, 5); ctx.moveTo(.7, 1); ctx.lineTo(3.2, 5); ctx.stroke();
    ctx.fillStyle = '#EFC8C5'; ctx.fillRect(-1.1, -1.5, 2.2, 3);
  } else if (kind === 'lights') {
    ctx.strokeStyle = '#739087'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-8, -3); ctx.quadraticCurveTo(0, 5, 8, -3); ctx.stroke();
    for (const [dx, dy] of [[-6, 0], [-2, 2], [2, 2], [6, 0]]) {
      ctx.fillStyle = dx % 3 ? '#FFE39B' : applies ? reward.color : '#F1B8AD';
      ctx.beginPath(); ctx.ellipse(dx, dy, 1.35, 1.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFF0CA'; ctx.beginPath(); ctx.arc(dx - .26, dy - .44, .55, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'bell') {
    ctx.beginPath(); ctx.moveTo(-5, 3); ctx.bezierCurveTo(-2, 0, -4, -5, 0, -5);
    ctx.bezierCurveTo(4, -5, 2, 0, 5, 3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(139,96,72,.34)'; ctx.lineWidth = .65; ctx.stroke();
    ctx.fillStyle = '#FFE4A6'; ctx.fillRect(-5, 2, 10, 1.8);
    ctx.beginPath(); ctx.arc(0, 4, 1.25, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'cane') {
    const cane = new Path2D();
    cane.moveTo(-3, -2); cane.bezierCurveTo(-3, -7, 3, -7, 3, -2); cane.lineTo(3, 5);
    ctx.strokeStyle = '#FFF4E5'; ctx.lineWidth = 2.8; ctx.stroke(cane);
    ctx.strokeStyle = rose; ctx.setLineDash([1.1, 2.2]); ctx.stroke(cane);
  } else {
    ctx.fillStyle = applies ? reward.color : warm ? '#FFE1A1' : '#FFF0CE';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI / 5 - Math.PI / 2;
      const r = i % 2 ? 2.5 : 6.2;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(139,96,72,.36)'; ctx.lineWidth = .65; ctx.stroke();
  }
  ctx.restore();
}
