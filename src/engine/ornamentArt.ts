import { ORNAMENT_KINDS } from '../../shared/ornaments';
import type { WinterReward } from '../../shared/winterCollection';

export function drawOrnament(ctx: CanvasRenderingContext2D, id: number, x: number, y: number, scale = 1,
  reward?: WinterReward): void {
  const original = ORNAMENT_KINDS[id % ORNAMENT_KINDS.length];
  const applies = reward && (reward.kind === original || (original === 'ball' && reward.kind === 'crystal'));
  const kind = applies ? reward.kind : original;
  const warm = id < ORNAMENT_KINDS.length;
  const rose = applies ? reward.color : warm ? '#BC768B' : '#879AC9';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.fillStyle = applies ? reward.color : '#E8BC73';
  if (kind === 'crystal') {
    ctx.beginPath(); ctx.moveTo(0,-7); ctx.lineTo(4,-1); ctx.lineTo(0,7); ctx.lineTo(-4,-1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7D7397'; ctx.lineWidth = .58; ctx.stroke();
    ctx.fillStyle = '#DCD3ED'; ctx.beginPath(); ctx.moveTo(0,-6.5); ctx.lineTo(0,5.7); ctx.lineTo(-3.2,-1); ctx.closePath(); ctx.fill();
  } else if (kind === 'ball') {
    ctx.fillRect(-1.4, -6, 2.8, 2);
    const sheen = ctx.createRadialGradient(-1.7, -1.5, .25, .7, .9, 5);
    sheen.addColorStop(0, '#F4D6CF'); sheen.addColorStop(.52, rose); sheen.addColorStop(1, warm ? '#A06982' : '#7D83B0');
    ctx.fillStyle = sheen;
    ctx.beginPath(); ctx.arc(0, .2, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(86,69,105,.54)'; ctx.lineWidth = .66; ctx.stroke();
    ctx.fillStyle = '#FFF3DE';
    ctx.beginPath(); ctx.ellipse(-1.4, -1.4, 1.15, .65, -.5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'ribbon') {
    ctx.fillStyle = rose;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-8, -9, -8, 6, 0, 1);
    ctx.bezierCurveTo(8, 6, 8, -9, 0, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(106,72,105,.56)'; ctx.lineWidth = .57; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,242,222,.58)'; ctx.lineWidth = .65;
    ctx.beginPath(); ctx.moveTo(-1.5, -.6); ctx.quadraticCurveTo(-3.4, -2.9, -5, -2);
    ctx.moveTo(1.5, -.6); ctx.quadraticCurveTo(3.4, -2.9, 5, -2); ctx.stroke();
    ctx.strokeStyle = rose; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-.7, 1); ctx.lineTo(-3.2, 5); ctx.moveTo(.7, 1); ctx.lineTo(3.2, 5); ctx.stroke();
    ctx.fillStyle = '#EFC8C5'; ctx.fillRect(-1.1, -1.5, 2.2, 3);
  } else if (kind === 'lights') {
    ctx.strokeStyle = '#55766C'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-8, -3); ctx.quadraticCurveTo(0, 5, 8, -3); ctx.stroke();
    for (const [dx, dy] of [[-6, 0], [-2, 2], [2, 2], [6, 0]]) {
      ctx.fillStyle = dx % 3 ? '#FFE39B' : applies ? reward.color : '#F1B8AD';
      ctx.beginPath(); ctx.ellipse(dx, dy, 1.35, 1.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(139,105,80,.55)'; ctx.lineWidth = .5; ctx.stroke();
      ctx.fillStyle = '#FFF0CA'; ctx.beginPath(); ctx.arc(dx - .26, dy - .44, .55, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'bell') {
    const brass = ctx.createLinearGradient(-4, -3, 5, 1);
    brass.addColorStop(0, '#B98452'); brass.addColorStop(.39, applies ? reward.color : '#E5B361');
    brass.addColorStop(.72, applies ? reward.color : '#EBC782'); brass.addColorStop(1, '#B68358');
    ctx.fillStyle = brass;
    ctx.beginPath(); ctx.moveTo(-5, 3); ctx.bezierCurveTo(-2, 0, -4, -5, 0, -5);
    ctx.bezierCurveTo(4, -5, 2, 0, 5, 3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(129,85,63,.58)'; ctx.lineWidth = .7; ctx.stroke();
    ctx.fillStyle = '#FFE4A6'; ctx.fillRect(-5, 2, 10, 1.8);
    ctx.beginPath(); ctx.arc(0, 4, 1.25, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'cane') {
    const cane = new Path2D();
    cane.moveTo(-3, -2); cane.bezierCurveTo(-3, -7, 3, -7, 3, -2); cane.lineTo(3, 5);
    ctx.strokeStyle = 'rgba(124,90,111,.58)'; ctx.lineWidth = 3.5; ctx.stroke(cane);
    ctx.strokeStyle = '#FFF4E5'; ctx.lineWidth = 2.55; ctx.stroke(cane);
    ctx.strokeStyle = rose; ctx.setLineDash([1.1, 2.2]); ctx.stroke(cane);
  } else {
    const gold = ctx.createLinearGradient(-4, -5, 4, 5);
    gold.addColorStop(0, '#FFEDBF'); gold.addColorStop(.52, applies ? reward.color : '#E8BC70');
    gold.addColorStop(1, '#C9975A'); ctx.fillStyle = gold;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI / 5 - Math.PI / 2;
      const r = i % 2 ? 2.5 : 6.2;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(129,85,65,.58)'; ctx.lineWidth = .67; ctx.stroke();
  }
  ctx.restore();
}
