import * as THREE from 'three';
import { hex } from '../palette';
import { handLine, paperTexture } from '../character/drawHand';

export function drawEnemyShipSilhouette(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgba(232,220,200,0)');
  bg.addColorStop(1, hex('canvas'));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  paperTexture(ctx, w, h);

  ctx.save();
  ctx.translate(w / 2, h * 0.64);
  ctx.scale(w / 200, h / 110);

  const hullGrad = ctx.createLinearGradient(0, -6, 0, 20);
  hullGrad.addColorStop(0, hex('bloodRust'));
  hullGrad.addColorStop(1, '#2a1212');
  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(-75, 10);
  ctx.quadraticCurveTo(-40, 22, -10, 14);
  ctx.quadraticCurveTo(25, 8, 70, 10);
  ctx.quadraticCurveTo(82, 2, 78, -8);
  ctx.lineTo(55, -10);
  ctx.quadraticCurveTo(0, -12, -68, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = hex('ink');
  ctx.beginPath();
  ctx.moveTo(-10, -8);
  ctx.lineTo(14, -8);
  ctx.lineTo(10, -32);
  ctx.lineTo(-6, -32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = hex('smoke');
  ctx.fillRect(18, -38, 9, 28);
  ctx.strokeRect(18, -38, 9, 28);
  ctx.fillStyle = 'rgba(210,210,220,0.4)';
  ctx.beginPath();
  ctx.ellipse(22, -42, 7, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-42, 6);
  ctx.lineTo(-62, 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(38, 4);
  ctx.lineTo(62, 0);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(184,134,11,0.8)';
  ctx.lineWidth = 1.4;
  handLine(ctx, -30, 0, 30, -4, 0.5);

  ctx.restore();
}

export function shipSilhouetteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  drawEnemyShipSilhouette(c.getContext('2d')!, 256, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}