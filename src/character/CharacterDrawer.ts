import type { CharacterConfig } from './types';
import { skinHex, uniformHex, hex } from '../palette';
import { handLine, handQuadratic, paperTexture, hairColor } from './drawHand';

export type DrawMode = 'portrait' | 'hands';

export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  cfg: CharacterConfig,
  w: number,
  h: number,
  mode: DrawMode = 'portrait',
): void {
  ctx.clearRect(0, 0, w, h);
  if (mode === 'portrait') {
    drawPortrait(ctx, cfg, w, h);
  } else {
    drawHands(ctx, cfg, w, h);
  }
}

function drawPortrait(ctx: CanvasRenderingContext2D, cfg: CharacterConfig, w: number, h: number): void {
  ctx.fillStyle = hex('canvas');
  ctx.fillRect(0, 0, w, h);
  paperTexture(ctx, w, h);

  const cx = w / 2;
  const cy = h * 0.42;
  const scale = Math.min(w, h) / 220;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  drawTorso(ctx, cfg);
  drawHead(ctx, cfg);
  drawHair(ctx, cfg);
  if (cfg.facialHair > 0) drawFacialHair(ctx, cfg);
  drawHat(ctx, cfg);
  drawInsignia(ctx, cfg);

  ctx.restore();
}

function drawHead(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const shapes = [
    { rx: 38, ry: 48, jaw: 8 },
    { rx: 42, ry: 44, jaw: 4 },
    { rx: 34, ry: 52, jaw: 12 },
  ];
  const s = shapes[cfg.faceShape % shapes.length]!;

  ctx.fillStyle = skinHex(cfg.skinTone);
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, -10, s.rx, s.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.lineWidth = 1.8;
  handQuadratic(ctx, -s.rx * 0.3, s.ry * 0.2, 0, s.ry + s.jaw, s.rx * 0.3, s.ry * 0.2);

  ctx.fillStyle = hex('ink');
  drawEye(ctx, -14, -18, cfg.faceShape);
  drawEye(ctx, 14, -18, cfg.faceShape);

  ctx.lineWidth = 1.4;
  handLine(ctx, -2, -6, 2, -4, 0.8);

  ctx.strokeStyle = hex('bloodRust');
  ctx.lineWidth = 1.2;
  handQuadratic(ctx, -6, 8, 0, 12, 6, 8, 0.6);
}

function drawEye(ctx: CanvasRenderingContext2D, x: number, y: number, shape: number): void {
  const squint = shape === 2 ? 3 : 0;
  handQuadratic(ctx, x - 8, y + squint, x, y - 2, x + 8, y + squint, 0.5);
  ctx.beginPath();
  ctx.arc(x, y, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawHair(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const style = cfg.hairStyle % 4;
  ctx.strokeStyle = hairColor(cfg.hairColor);
  ctx.fillStyle = hairColor(cfg.hairColor);
  ctx.lineWidth = 2;

  if (style === 0) {
    for (let i = -3; i <= 3; i++) {
      handQuadratic(ctx, i * 8, -52, i * 10, -70, i * 6, -78, 1.2);
    }
  } else if (style === 1) {
    ctx.beginPath();
    handQuadratic(ctx, -40, -35, -20, -65, 0, -48, 1);
    ctx.fill();
    handQuadratic(ctx, 0, -48, 20, -65, 40, -35, 1);
    ctx.fill();
  } else if (style === 2) {
    handLine(ctx, -42, -40, -38, -58, 1);
    handLine(ctx, -20, -48, -15, -72, 1);
    handLine(ctx, 0, -50, 0, -75, 1);
    handLine(ctx, 20, -48, 15, -72, 1);
    handLine(ctx, 42, -40, 38, -58, 1);
  } else {
    ctx.beginPath();
    ctx.arc(0, -45, 44, Math.PI, 0);
    ctx.fill();
  }
}

function drawFacialHair(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  ctx.strokeStyle = hairColor(cfg.hairColor);
  ctx.lineWidth = 1.6;
  const f = cfg.facialHair;
  if (f === 1) {
    handQuadratic(ctx, -18, 18, 0, 28, 18, 18, 0.8);
    for (let i = -2; i <= 2; i++) handLine(ctx, i * 4, 22, i * 4 + 2, 32, 0.5);
  } else if (f === 2) {
    handQuadratic(ctx, -22, 14, 0, 32, 22, 14, 1);
    handLine(ctx, -20, 20, -22, 38, 0.8);
    handLine(ctx, 20, 20, 22, 38, 0.8);
  } else if (f >= 3) {
    ctx.fillStyle = hairColor(cfg.hairColor);
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 22, 28, 20, 0, 0, Math.PI);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawHat(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const h = cfg.hat % 4;
  if (h === 0) return;

  ctx.fillStyle = uniformHex(cfg.uniformHue);
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 1.8;

  if (h === 1) {
    ctx.beginPath();
    ctx.ellipse(0, -48, 46, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-22, -68, 44, 22);
    ctx.strokeRect(-22, -68, 44, 22);
    ctx.fillStyle = hex('brass');
    ctx.beginPath();
    ctx.arc(32, -55, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (h === 2) {
    ctx.fillStyle = hex('ink');
    ctx.beginPath();
    ctx.ellipse(0, -52, 40, 28, 0, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hex('brass');
    handLine(ctx, -30, -52, 30, -52, 0.5);
  } else {
    ctx.fillStyle = hex('canvas');
    ctx.beginPath();
    ctx.moveTo(-50, -42);
    ctx.lineTo(50, -42);
    ctx.lineTo(35, -55);
    ctx.lineTo(-35, -55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawTorso(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  ctx.fillStyle = uniformHex(cfg.uniformHue);
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-50, 55);
  ctx.lineTo(-35, 120);
  ctx.lineTo(35, 120);
  ctx.lineTo(50, 55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hex('canvas');
  ctx.fillRect(-8, 58, 16, 50);
  ctx.strokeRect(-8, 58, 16, 50);
}

function drawInsignia(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const ins = cfg.insignia % 4;
  if (ins === 0) return;
  ctx.strokeStyle = hex('brass');
  ctx.fillStyle = hex('brass');
  ctx.lineWidth = 1.2;
  const y = 72;
  if (ins === 1) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-12 + i * 12, y);
      ctx.lineTo(-6 + i * 12, y - 10);
      ctx.lineTo(0 + i * 12, y);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (ins === 2) {
    ctx.beginPath();
    ctx.arc(0, y - 4, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = hex('ink');
    ctx.font = '10px serif';
    ctx.fillText('N', -4, y);
  } else {
    handLine(ctx, -10, y, 0, y - 14, 0.4);
    handLine(ctx, 0, y - 14, 10, y, 0.4);
    handLine(ctx, -10, y, 10, y, 0.4);
  }
}

function drawHands(ctx: CanvasRenderingContext2D, cfg: CharacterConfig, w: number, h: number): void {
  const u = uniformHex(cfg.uniformHue);
  const skin = skinHex(cfg.skinTone);
  ctx.fillStyle = 'transparent';
  ctx.clearRect(0, 0, w, h);

  const drawSleeve = (side: -1 | 1) => {
    const x = w / 2 + side * w * 0.22;
    ctx.fillStyle = u;
    ctx.strokeStyle = hex('ink');
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + side * 40, h * 0.55);
    ctx.lineTo(x + side * 70, h * 0.35);
    ctx.lineTo(x + side * 85, h * 0.42);
    ctx.lineTo(x + side * 55, h * 0.65);
    ctx.lineTo(x + side * 20, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(x + side * 82, h * 0.48, 18, 14, side * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    handLine(ctx, x + side * 75, h * 0.44, x + side * 90, h * 0.38, 0.6);
    handLine(ctx, x + side * 78, h * 0.5, x + side * 92, h * 0.48, 0.6);
  };

  drawSleeve(-1);
  drawSleeve(1);
}

export function portraitToDataUrl(cfg: CharacterConfig, size = 128): string {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  drawCharacter(ctx, cfg, size, size, 'portrait');
  return c.toDataURL('image/png');
}