import * as THREE from 'three';
import type { CharacterConfig } from '../character/types';
import { drawCharacter } from '../character/CharacterDrawer';
import { hex, uniformHex } from '../palette';
import { handLine, handQuadratic, paperTexture } from '../character/drawHand';

/** Lower-deck illustrated overlay (transparent above deck line). */
export function drawBridgeOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: CharacterConfig,
): void {
  ctx.clearRect(0, 0, w, h);

  const deckTop = h * 0.46;
  const wood = ctx.createLinearGradient(0, deckTop, 0, h);
  wood.addColorStop(0, '#6b5340');
  wood.addColorStop(0.35, hex('rope'));
  wood.addColorStop(1, '#3d3024');
  ctx.fillStyle = wood;
  ctx.fillRect(0, deckTop, w, h - deckTop);
  paperTexture(ctx, w, Math.floor(h - deckTop));

  ctx.strokeStyle = 'rgba(26,35,50,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const y = deckTop + 14 + i * ((h - deckTop) / 10);
    handLine(ctx, 0, y, w, y + (i % 2 ? 1.5 : -1), 0.5);
  }

  const u = uniformHex(cfg.uniformHue);
  ctx.fillStyle = u;
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2.2;
  const colW = w * 0.11;
  ctx.fillRect(w * 0.06, deckTop - 6, colW, h * 0.42);
  ctx.strokeRect(w * 0.06, deckTop - 6, colW, h * 0.42);
  ctx.fillRect(w * 0.83, deckTop - 6, colW, h * 0.42);
  ctx.strokeRect(w * 0.83, deckTop - 6, colW, h * 0.42);

  ctx.fillStyle = 'rgba(160,195,220,0.5)';
  const winX = w * 0.065;
  ctx.fillRect(winX, deckTop, colW * 0.88, h * 0.12);
  ctx.strokeRect(winX, deckTop, colW * 0.88, h * 0.12);
  handLine(ctx, winX + colW * 0.44, deckTop, winX + colW * 0.44, deckTop + h * 0.12, 0.35);
  handLine(ctx, winX, deckTop + h * 0.06, winX + colW * 0.88, deckTop + h * 0.06, 0.35);

  ctx.strokeStyle = hex('rope');
  ctx.lineWidth = 3.5;
  handQuadratic(ctx, w * 0.18, deckTop + 24, w * 0.5, deckTop - 18, w * 0.82, deckTop + 24, 1);
  for (let i = 0; i < 7; i++) {
    const x = w * 0.2 + i * (w * 0.6 / 6);
    handLine(ctx, x, deckTop + 20, x, deckTop - 4, 0.45);
  }

  ctx.fillStyle = hex('ink');
  ctx.save();
  ctx.translate(w * 0.54, deckTop + h * 0.06);
  ctx.rotate(-0.04);
  ctx.fillRect(-6, -5, w * 0.22, 12);
  ctx.beginPath();
  ctx.arc(w * 0.22 - 6, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hex('brass');
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const handsH = Math.floor(h * 0.5);
  const hands = document.createElement('canvas');
  hands.width = w;
  hands.height = handsH;
  drawCharacter(hands.getContext('2d')!, cfg, w, handsH, 'hands');
  ctx.drawImage(hands, 0, h - handsH, w, handsH);
}

export function bridgeOverlayTexture(cfg: CharacterConfig, w = 1024, h = 512): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawBridgeOverlay(c.getContext('2d')!, w, h, cfg);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}