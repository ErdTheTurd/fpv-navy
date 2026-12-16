import * as THREE from 'three';
import { hex } from '../palette';
import { handLine, paperTexture, wobble } from '../character/drawHand';

/** Detailed illustrated warship (side view) for billboards. */
export function drawEnemyShipSilhouette(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  // Transparent-ish paper for edges
  ctx.fillStyle = 'rgba(230,215,184,0.02)';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w * 0.5, h * 0.62);
  ctx.scale(w / 220, h / 120);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2.4;

  // Hull
  ctx.fillStyle = hex('ink');
  ctx.beginPath();
  ctx.moveTo(-90, 6);
  ctx.quadraticCurveTo(-50, 22, -10, 14);
  ctx.lineTo(55, 12);
  ctx.quadraticCurveTo(85, 8, 92, -4);
  ctx.lineTo(70, -12);
  ctx.lineTo(-75, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Deck stripe / rust wear
  ctx.strokeStyle = hex('rust');
  ctx.lineWidth = 1.6;
  handLine(ctx, -70, -2, 65, -6, 0.8);
  for (let i = 0; i < 8; i++) {
    const x = -60 + i * 16 + wobble(2, i);
    ctx.fillStyle = hex('rust');
    ctx.beginPath();
    ctx.arc(x, 2 + wobble(1, i), 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Superstructure
  ctx.fillStyle = hex('steel');
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, -8);
  ctx.lineTo(22, -10);
  ctx.lineTo(18, -36);
  ctx.lineTo(-12, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bridge windows
  ctx.fillStyle = hex('paper');
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(-8 + i * 8, -30, 5, 6);
    ctx.strokeRect(-8 + i * 8, -30, 5, 6);
  }

  // Funnels with smoke
  for (const fx of [28, 40]) {
    ctx.fillStyle = hex('ink');
    ctx.fillRect(fx, -48, 8, 36);
    ctx.strokeRect(fx, -48, 8, 36);
    ctx.fillStyle = hex('rust');
    ctx.fillRect(fx, -48, 8, 5);
  }
  ctx.fillStyle = 'rgba(61,83,102,0.45)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(36 + i * 5, -54 - i * 6, 8 + i, 5, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mast + yard
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-4, -36);
  ctx.lineTo(-4, -72);
  ctx.stroke();
  handLine(ctx, -18, -58, 12, -60, 0.5);

  // Guns
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-55, 0);
  ctx.lineTo(-78, -2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(48, -4);
  ctx.lineTo(72, -8);
  ctx.stroke();

  // Rope / railing
  ctx.lineWidth = 1.2;
  handLine(ctx, -40, -8, 30, -12, 0.6);
  for (let i = 0; i < 5; i++) {
    const x = -35 + i * 14;
    handLine(ctx, x, -8, x, 0, 0.4);
  }

  ctx.restore();
}

export function shipSilhouetteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 192;
  drawEnemyShipSilhouette(c.getContext('2d')!, 384, 192);
  paperTexture(c.getContext('2d')!, 384, 192, 8);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}