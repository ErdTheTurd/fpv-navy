import type { CharacterConfig } from '../character/types';
import { hex, skinHex, uniformHex } from '../palette';
import { handLine, handQuadratic, inkWash, wobble } from '../character/drawHand';

/** Illustrated bridge/deck overlay. Keeps the open sea visible. */
export function drawBridgeOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: CharacterConfig,
  opts: { recoil?: number; muzzle?: number } = {},
): void {
  ctx.clearRect(0, 0, w, h);
  const deckTop = h * 0.58;
  const recoil = opts.recoil ?? 0;

  // Deck planks (lower third only)
  ctx.fillStyle = hex('rust');
  ctx.beginPath();
  ctx.moveTo(0, deckTop + wobble(3, 1));
  ctx.lineTo(w, deckTop + wobble(3, 2));
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  inkWash(ctx, 0, deckTop, w, h - deckTop, 0.18);

  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const y = deckTop + 14 + i * ((h - deckTop) / 9) + wobble(2.5, i);
    handLine(ctx, 0, y, w, y + wobble(2, i + 4), 0.9);
  }

  // Uneven rivets
  ctx.fillStyle = hex('ink');
  for (let i = 0; i < 14; i++) {
    const x = 30 + i * (w / 13) + wobble(5, i);
    ctx.beginPath();
    ctx.arc(x, deckTop + 8 + wobble(2, i), 2 + (i % 3 === 0 ? 1 : 0), 0, Math.PI * 2);
    ctx.fill();
  }

  // Thin bridge pillars (do not cover the view)
  const pillar = (x: number) => {
    ctx.fillStyle = hex('steel');
    ctx.strokeStyle = hex('ink');
    ctx.lineWidth = 2.2;
    const pw = 18;
    ctx.fillRect(x, deckTop - 70, pw, 70 + 40);
    ctx.strokeRect(x, deckTop - 70, pw, 70 + 40);
    // Small window pane on pillar
    ctx.fillStyle = 'rgba(230,215,184,0.4)';
    ctx.fillRect(x + 3, deckTop - 55, 12, 18);
    ctx.strokeRect(x + 3, deckTop - 55, 12, 18);
    ctx.strokeStyle = hex('rust');
    handLine(ctx, x + 4, deckTop - 20, x + 3, deckTop + 30, 0.7);
  };
  pillar(w * 0.04);
  pillar(w * 0.92);

  // Railing
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 3;
  handQuadratic(ctx, w * 0.1, deckTop + 10, w * 0.5, deckTop - 22, w * 0.9, deckTop + 14, 1.6);
  for (let i = 0; i < 9; i++) {
    const x = w * 0.12 + i * (w * 0.75 / 8) + wobble(5, i);
    handLine(ctx, x, deckTop + 8, x + wobble(2, i), deckTop - 10, 0.7);
  }

  // Rope coil on deck
  ctx.strokeStyle = hex('paper');
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w * 0.18, h * 0.82, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w * 0.18, h * 0.82, 14, 0, Math.PI * 2);
  ctx.stroke();

  // Deck gun
  ctx.save();
  ctx.translate(w * 0.62, deckTop + 8 + recoil * 18);
  ctx.rotate(-0.08 - recoil * 0.1);
  ctx.fillStyle = hex('ink');
  ctx.fillRect(0, -7, w * 0.2, 14);
  ctx.strokeStyle = hex('steel');
  ctx.lineWidth = 2;
  ctx.strokeRect(0, -7, w * 0.2, 14);
  ctx.beginPath();
  ctx.arc(w * 0.2, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hex('rust');
  ctx.stroke();
  ctx.fillStyle = hex('rust');
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(18 + i * 32, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if ((opts.muzzle ?? 0) > 0.05) {
    const a = opts.muzzle!;
    ctx.fillStyle = `rgba(230,215,184,${a})`;
    ctx.beginPath();
    ctx.arc(w * 0.82, deckTop + 4, 32 * a, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(140,74,50,${a * 0.85})`;
    ctx.beginPath();
    ctx.arc(w * 0.82, deckTop + 4, 16 * a, 0, Math.PI * 2);
    ctx.fill();
  }

  // Illustrated sleeves and hands (not blobs)
  drawBridgeHands(ctx, cfg, w, h, recoil);
}

function drawBridgeHands(
  ctx: CanvasRenderingContext2D,
  cfg: CharacterConfig,
  w: number,
  h: number,
  recoil: number,
): void {
  const u = uniformHex(cfg.uniformHue);
  const skin = skinHex(cfg.skinTone);
  const y0 = h + recoil * 4;

  // Left sleeve (wide, bottom-left corner)
  ctx.fillStyle = u;
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, y0);
  ctx.lineTo(0, y0 - h * 0.22);
  ctx.quadraticCurveTo(w * 0.12, y0 - h * 0.34, w * 0.28, y0 - h * 0.26);
  ctx.quadraticCurveTo(w * 0.22, y0 - h * 0.12, w * 0.16, y0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  inkWash(ctx, 4, y0 - h * 0.3, w * 0.2, h * 0.2, 0.12);

  // Left hand
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(w * 0.26, y0 - h * 0.24, 28, 18, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  handLine(ctx, w * 0.22, y0 - h * 0.26, w * 0.34, y0 - h * 0.3, 0.6);
  handLine(ctx, w * 0.23, y0 - h * 0.22, w * 0.35, y0 - h * 0.22, 0.6);

  // Right sleeve
  ctx.fillStyle = u;
  ctx.beginPath();
  ctx.moveTo(w, y0);
  ctx.lineTo(w, y0 - h * 0.22);
  ctx.quadraticCurveTo(w * 0.88, y0 - h * 0.34, w * 0.7, y0 - h * 0.24);
  ctx.quadraticCurveTo(w * 0.78, y0 - h * 0.1, w * 0.84, y0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right hand on gun
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(w * 0.68, y0 - h * 0.22, 26, 16, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  handLine(ctx, w * 0.64, y0 - h * 0.24, w * 0.76, y0 - h * 0.26, 0.6);

  // Gun breech (chunkier)
  ctx.fillStyle = hex('ink');
  ctx.fillRect(w * 0.55, y0 - h * 0.28 + recoil * 10, w * 0.22, 18);
  ctx.strokeStyle = hex('steel');
  ctx.lineWidth = 2;
  ctx.strokeRect(w * 0.55, y0 - h * 0.28 + recoil * 10, w * 0.22, 18);
  ctx.fillStyle = hex('rust');
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(w * 0.58 + i * 28, y0 - h * 0.28 + 9 + recoil * 10, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}