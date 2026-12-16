import type { CharacterConfig } from './types';
import { skinHex, uniformHex, hex } from '../palette';
import { handLine, handQuadratic, paperTexture, hairColor, wobble } from './drawHand';

export type DrawMode = 'portrait' | 'hands';

export function drawCharacter(
  ctx: CanvasRenderingContext2D,
  cfg: CharacterConfig,
  w: number,
  h: number,
  mode: DrawMode = 'portrait',
): void {
  ctx.clearRect(0, 0, w, h);
  if (mode === 'portrait') drawPortrait(ctx, cfg, w, h);
  else drawHands(ctx, cfg, w, h);
}

function shadeSkin(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  const g = ctx.createRadialGradient(cx - rx * 0.3, cy - ry * 0.2, rx * 0.2, cx, cy, rx * 1.1);
  g.addColorStop(0, 'rgba(255,240,220,0.55)');
  g.addColorStop(1, 'rgba(60,40,30,0.12)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPortrait(ctx: CanvasRenderingContext2D, cfg: CharacterConfig, w: number, h: number): void {
  ctx.fillStyle = hex('canvas');
  ctx.fillRect(0, 0, w, h);
  paperTexture(ctx, w, h);

  const cx = w / 2;
  const cy = h * 0.46;
  const scale = Math.min(w, h) / 240;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  drawShoulders(ctx, cfg);
  drawNeck(ctx, cfg);
  drawHairBack(ctx, cfg);
  drawHead(ctx, cfg);
  drawEars(ctx, cfg);
  drawHairFront(ctx, cfg);
  if (cfg.facialHair > 0) drawFacialHair(ctx, cfg);
  drawHat(ctx, cfg);
  drawCollar(ctx, cfg);
  drawInsignia(ctx, cfg);

  ctx.restore();
}

function faceDims(cfg: CharacterConfig) {
  const shapes = [
    { rx: 36, ry: 46, jaw: 10, ear: 8 },
    { rx: 40, ry: 42, jaw: 6, ear: 9 },
    { rx: 32, ry: 48, jaw: 14, ear: 7 },
  ];
  return shapes[cfg.faceShape % shapes.length]!;
}

function drawShoulders(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const u = uniformHex(cfg.uniformHue);
  const shadow = ctx.createLinearGradient(0, 70, 0, 130);
  shadow.addColorStop(0, u);
  shadow.addColorStop(1, '#1a2838');
  ctx.fillStyle = shadow;
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-72, 68);
  handQuadratic(ctx, -72, 68, -88, 95, -62, 125, 1.2);
  ctx.lineTo(62, 125);
  handQuadratic(ctx, 62, 125, 88, 95, 72, 68, 1.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawNeck(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const skin = skinHex(cfg.skinTone);
  ctx.fillStyle = skin;
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 1.8;
  ctx.fillRect(-16, 38, 32, 34);
  ctx.strokeRect(-16, 38, 32, 34);
  shadeSkin(ctx, 0, 52, 14, 18);
  handLine(ctx, -4, 42, -4, 70, 0.3);
  handLine(ctx, 4, 42, 4, 70, 0.3);
}

function drawHead(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const s = faceDims(cfg);
  const skin = skinHex(cfg.skinTone);
  ctx.fillStyle = skin;
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, -8, s.rx, s.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  shadeSkin(ctx, 0, -8, s.rx, s.ry);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  handQuadratic(ctx, -s.rx * 0.35, s.ry * 0.15, 0, s.ry + s.jaw, s.rx * 0.35, s.ry * 0.15);

  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-10, -18, 5, 3, -0.2, 0, Math.PI * 2);
  ctx.fill();

  drawEye(ctx, -15, -20, cfg.faceShape);
  drawEye(ctx, 15, -20, cfg.faceShape);

  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 1.5;
  handQuadratic(ctx, -3, -10, 0, -8, 3, -10, 0.5);

  ctx.strokeStyle = hex('bloodRust');
  ctx.lineWidth = 1.3;
  handQuadratic(ctx, -7, 10, 0, 14, 7, 10, 0.5);
}

function drawEars(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const s = faceDims(cfg);
  const skin = skinHex(cfg.skinTone);
  ctx.fillStyle = skin;
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * (s.rx + 2), -6, s.ear, s.ear + 4, side * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    handLine(ctx, side * (s.rx + 1), -10, side * (s.rx + 3), 2, 0.4);
  }
}

function drawEye(ctx: CanvasRenderingContext2D, x: number, y: number, shape: number): void {
  const squint = shape === 2 ? 2.5 : 0;
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 1.8;
  handQuadratic(ctx, x - 9, y + squint, x, y - 3, x + 9, y + squint, 0.6);
  ctx.fillStyle = hex('ink');
  ctx.beginPath();
  ctx.ellipse(x, y + 1, 2.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hex('foam');
  ctx.beginPath();
  ctx.arc(x + 1, y, 0.9, 0, Math.PI * 2);
  ctx.fill();
}

function drawHairBack(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  if (cfg.hat === 1 || cfg.hat === 2) return;
  paintHair(ctx, cfg, true);
}

function drawHairFront(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  paintHair(ctx, cfg, false);
}

function paintHair(ctx: CanvasRenderingContext2D, cfg: CharacterConfig, back: boolean): void {
  const style = cfg.hairStyle % 4;
  const col = hairColor(cfg.hairColor);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 2.2;
  const y0 = back ? -42 : -50;

  if (style === 0) {
    if (back) return;
    for (let i = -4; i <= 4; i++) {
      handQuadratic(ctx, i * 7, y0, i * 9 + wobble(2, i), y0 - 22, i * 5, y0 - 28, 1);
    }
  } else if (style === 1) {
    if (!back) {
      handQuadratic(ctx, -38, y0 + 8, -18, y0 - 18, 0, y0 + 2, 1);
      ctx.fill();
    }
    if (back) {
      handQuadratic(ctx, 0, y0 + 2, 18, y0 - 18, 38, y0 + 8, 1);
      ctx.fill();
    }
  } else if (style === 2) {
    if (!back) {
      for (const x of [-22, 0, 22]) handLine(ctx, x, y0 + 4, x + wobble(2, x), y0 - 26, 1);
    }
  } else {
    if (!back) {
      ctx.beginPath();
      ctx.arc(0, y0 + 6, 40, Math.PI * 1.05, Math.PI * 1.95);
      ctx.fill();
      ctx.stroke();
    }
  }
}

function drawFacialHair(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  ctx.strokeStyle = hairColor(cfg.hairColor);
  ctx.fillStyle = hairColor(cfg.hairColor);
  ctx.lineWidth = 1.5;
  const f = cfg.facialHair;
  if (f === 1) {
    handQuadratic(ctx, -20, 16, 0, 26, 20, 16, 0.7);
    for (let i = -3; i <= 3; i++) handLine(ctx, i * 3.5, 20, i * 3.5 + 1, 30, 0.4);
  } else if (f === 2) {
    handQuadratic(ctx, -24, 12, 0, 34, 24, 12, 1);
    handLine(ctx, -22, 18, -24, 36, 0.6);
    handLine(ctx, 22, 18, 24, 36, 0.6);
  } else if (f >= 3) {
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, 20, 26, 18, 0, 0, Math.PI);
    ctx.fill();
    ctx.globalAlpha = 1;
    handQuadratic(ctx, -12, 12, 0, 8, 12, 12, 0.5);
  }
}

function drawHat(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const h = cfg.hat % 4;
  if (h === 0) return;
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2;

  if (h === 1) {
    ctx.fillStyle = uniformHex(cfg.uniformHue);
    ctx.beginPath();
    ctx.ellipse(0, -46, 48, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-24, -70, 48, 26);
    ctx.strokeRect(-24, -70, 48, 26);
    const band = ctx.createLinearGradient(-24, -58, 24, -58);
    band.addColorStop(0, hex('brass'));
    band.addColorStop(1, '#8a7020');
    ctx.fillStyle = band;
    ctx.fillRect(-24, -58, 48, 6);
    ctx.fillStyle = hex('brass');
    ctx.beginPath();
    ctx.arc(30, -52, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (h === 2) {
    ctx.fillStyle = hex('ink');
    ctx.beginPath();
    ctx.moveTo(-44, -38);
    handQuadratic(ctx, -44, -38, -20, -72, 0, -74, 1);
    handQuadratic(ctx, 0, -74, 20, -72, 44, -38, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = hex('brass');
    handLine(ctx, -36, -46, 36, -46, 0.5);
  } else {
    ctx.fillStyle = hex('canvas');
    ctx.beginPath();
    ctx.moveTo(-52, -36);
    ctx.lineTo(52, -36);
    ctx.lineTo(38, -54);
    ctx.lineTo(-38, -54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hex('deepSea');
    ctx.fillRect(-52, -36, 104, 8);
  }
}

function drawCollar(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const u = uniformHex(cfg.uniformHue);
  ctx.fillStyle = u;
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-34, 62);
  ctx.lineTo(-12, 78);
  ctx.lineTo(0, 64);
  ctx.lineTo(12, 78);
  ctx.lineTo(34, 62);
  ctx.stroke();
  ctx.fillStyle = hex('canvas');
  ctx.fillRect(-7, 60, 14, 42);
  ctx.strokeRect(-7, 60, 14, 42);
  ctx.fillStyle = hex('brass');
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(0, 72 + i * 9, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawInsignia(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const ins = cfg.insignia % 4;
  if (ins === 0) return;
  const y = 58;
  ctx.strokeStyle = hex('brass');
  ctx.fillStyle = hex('brass');
  ctx.lineWidth = 1.4;
  if (ins === 1) {
    for (let i = 0; i < 3; i++) {
      const ox = -12 + i * 12;
      ctx.beginPath();
      ctx.moveTo(ox, y + 6);
      ctx.lineTo(ox - 5, y - 6);
      ctx.lineTo(ox + 5, y - 6);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (ins === 2) {
    ctx.beginPath();
    ctx.arc(0, y, 9, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      handLine(ctx, Math.cos(a) * 4, y + Math.sin(a) * 4, Math.cos(a) * 8, y + Math.sin(a) * 8, 0.3);
    }
  } else {
    handLine(ctx, -10, y + 4, 0, y - 10, 0.4);
    handLine(ctx, 0, y - 10, 10, y + 4, 0.4);
    handLine(ctx, -10, y + 4, 10, y + 4, 0.4);
  }
}

function drawHands(ctx: CanvasRenderingContext2D, cfg: CharacterConfig, w: number, h: number): void {
  const u = uniformHex(cfg.uniformHue);
  const skin = skinHex(cfg.skinTone);
  ctx.clearRect(0, 0, w, h);

  const drawArm = (side: -1 | 1) => {
    const baseX = w / 2 + side * w * 0.2;
    const grad = ctx.createLinearGradient(baseX, h, baseX + side * 40, 0);
    grad.addColorStop(0, u);
    grad.addColorStop(1, '#1e3248');
    ctx.fillStyle = grad;
    ctx.strokeStyle = hex('ink');
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(baseX - side * 8, h);
    ctx.lineTo(baseX + side * 35, h * 0.58);
    ctx.lineTo(baseX + side * 55, h * 0.38);
    ctx.lineTo(baseX + side * 48, h * 0.32);
    ctx.lineTo(baseX + side * 25, h * 0.55);
    ctx.lineTo(baseX + side * 5, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(baseX + side * 58, h * 0.45, 20, 15, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    handLine(ctx, baseX + side * 52, h * 0.4, baseX + side * 68, h * 0.36, 0.5);
    handLine(ctx, baseX + side * 54, h * 0.48, baseX + side * 70, h * 0.46, 0.5);

    if (side === 1) {
      ctx.fillStyle = hex('ink');
      ctx.fillRect(baseX + 20, h * 0.41, 55, 11);
    }
  };

  drawArm(-1);
  drawArm(1);
}

export function portraitToDataUrl(cfg: CharacterConfig, size = 128): string {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  drawCharacter(ctx, cfg, size, size, 'portrait');
  return c.toDataURL('image/png');
}