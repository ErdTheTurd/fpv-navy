import type { CharacterConfig } from './types';
import { skinHex, uniformHex, hex, hairHex } from '../palette';
import { fillWobblyEllipse, handLine, handQuadratic, inkWash, paperTexture, wobble } from './drawHand';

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

function drawPortrait(ctx: CanvasRenderingContext2D, cfg: CharacterConfig, w: number, h: number): void {
  ctx.fillStyle = hex('paper');
  ctx.fillRect(0, 0, w, h);
  paperTexture(ctx, w, h, 22);

  // Painted cabin wall wash behind bust
  ctx.fillStyle = hex('steel');
  ctx.globalAlpha = 0.18;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;

  const cx = w / 2;
  const cy = h * 0.48;
  const scale = Math.min(w, h) / 260;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = hex('ink');

  drawCoat(ctx, cfg);
  drawNeck(ctx, cfg);
  drawHairMass(ctx, cfg, true);
  drawHead(ctx, cfg);
  drawEars(ctx, cfg);
  drawFeatures(ctx, cfg);
  drawHairMass(ctx, cfg, false);
  if (cfg.facialHair > 0) drawFacialHair(ctx, cfg);
  drawHat(ctx, cfg);
  drawInsignia(ctx, cfg);

  ctx.restore();

  // Wooden frame
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.lineWidth = 2;
  ctx.strokeStyle = hex('rust');
  ctx.strokeRect(10, 10, w - 20, h - 20);
}

function face(cfg: CharacterConfig) {
  const shapes = [
    { rx: 38, ry: 48, chin: 14, brow: -2 },
    { rx: 44, ry: 44, chin: 8, brow: 0 },
    { rx: 34, ry: 52, chin: 18, brow: -4 },
  ];
  return shapes[cfg.faceShape % shapes.length]!;
}

function drawCoat(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const u = uniformHex(cfg.uniformHue);
  ctx.fillStyle = u;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-78 + wobble(2, 1), 70);
  ctx.quadraticCurveTo(-95, 100, -70, 140);
  ctx.lineTo(70, 140);
  ctx.quadraticCurveTo(95, 100, 78 + wobble(2, 2), 70);
  ctx.quadraticCurveTo(20, 55, 0, 62);
  ctx.quadraticCurveTo(-20, 55, -78, 70);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  inkWash(ctx, -60, 80, 120, 50, 0.1);

  // Lapels
  ctx.fillStyle = hex('paper');
  ctx.beginPath();
  ctx.moveTo(-28, 68);
  ctx.lineTo(-8, 118);
  ctx.lineTo(0, 78);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(28, 68);
  ctx.lineTo(8, 118);
  ctx.lineTo(0, 78);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Buttons uneven
  ctx.fillStyle = hex('rust');
  for (let i = 0; i < 4; i++) {
    const y = 84 + i * 14 + wobble(1.5, i);
    ctx.beginPath();
    ctx.arc(wobble(1, i + 3), y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Collar
  ctx.fillStyle = u;
  ctx.beginPath();
  ctx.moveTo(-32, 62);
  ctx.lineTo(-14, 78);
  ctx.lineTo(0, 64);
  ctx.lineTo(14, 78);
  ctx.lineTo(32, 62);
  ctx.stroke();
}

function drawNeck(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  ctx.fillStyle = skinHex(cfg.skinTone);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, 40);
  ctx.lineTo(-16, 68);
  ctx.lineTo(16, 68);
  ctx.lineTo(18, 40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  inkWash(ctx, -14, 48, 28, 18, 0.08);
}

function drawHead(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const s = face(cfg);
  ctx.fillStyle = skinHex(cfg.skinTone);
  ctx.lineWidth = 2.8;
  fillWobblyEllipse(ctx, 0, -6, s.rx, s.ry, 1.6);
  inkWash(ctx, -s.rx * 0.6, -10, s.rx * 1.2, s.ry, 0.07);

  // Jaw
  ctx.lineWidth = 1.8;
  handQuadratic(ctx, -s.rx * 0.45, s.ry * 0.2, 0, s.ry + s.chin * 0.35, s.rx * 0.45, s.ry * 0.2, 1);
}

function drawEars(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const s = face(cfg);
  ctx.fillStyle = skinHex(cfg.skinTone);
  ctx.lineWidth = 1.8;
  for (const side of [-1, 1] as const) {
    fillWobblyEllipse(ctx, side * (s.rx + 3), -4, 7, 12, 0.8);
    handLine(ctx, side * (s.rx + 1), -10, side * (s.rx + 4), 4, 0.5);
  }
}

function drawFeatures(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const s = face(cfg);
  const browY = -22 + s.brow;

  // Brows
  ctx.strokeStyle = hairHex(cfg.hairColor);
  ctx.lineWidth = 2.2;
  handLine(ctx, -22, browY, -8, browY - 2 + wobble(1, 1), 0.6);
  handLine(ctx, 8, browY - 2, 22, browY + wobble(1, 2), 0.6);

  // Eyes with lids
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 1.9;
  for (const side of [-1, 1] as const) {
    const x = side * 15;
    const y = -16;
    handQuadratic(ctx, x - 9, y + 2, x, y - 4, x + 9, y + 2, 0.7);
    ctx.fillStyle = hex('ink');
    ctx.beginPath();
    ctx.ellipse(x + wobble(0.5, side), y + 1, 2.8, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hex('paper');
    ctx.beginPath();
    ctx.arc(x + 1, y, 1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 1.6;
  handLine(ctx, 0, -10, 3 + wobble(1, 4), 2, 0.5);
  handQuadratic(ctx, -2, 4, 3, 6, 6, 3, 0.5);

  // Mouth
  ctx.strokeStyle = hex('rust');
  ctx.lineWidth = 1.5;
  handQuadratic(ctx, -8, 14, 0, 17 + (cfg.faceShape === 2 ? 2 : 0), 8, 14, 0.6);
}

function drawHairMass(ctx: CanvasRenderingContext2D, cfg: CharacterConfig, back: boolean): void {
  const style = cfg.hairStyle % 4;
  const col = hairHex(cfg.hairColor);
  ctx.fillStyle = col;
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 1.8;
  const s = face(cfg);

  if (style === 0) {
    // Loose curls
    if (back) {
      for (const side of [-1, 1]) {
        fillWobblyEllipse(ctx, side * 36, 8, 14, 28, 1.5);
      }
    } else {
      for (let i = -4; i <= 4; i++) {
        ctx.beginPath();
        ctx.arc(i * 9, -48 + Math.abs(i), 10 + wobble(2, i), Math.PI, 0);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (style === 1) {
    // Parted waves
    if (!back) {
      ctx.beginPath();
      ctx.moveTo(-s.rx - 4, -20);
      ctx.quadraticCurveTo(-30, -70, 0, -58);
      ctx.quadraticCurveTo(30, -70, s.rx + 4, -20);
      ctx.quadraticCurveTo(20, -40, 0, -42);
      ctx.quadraticCurveTo(-20, -40, -s.rx - 4, -20);
      ctx.fill();
      ctx.stroke();
      handLine(ctx, 2, -58, 4, -20, 0.8);
    }
  } else if (style === 2) {
    // Short crop
    if (!back) {
      ctx.beginPath();
      ctx.arc(0, -30, s.rx + 4, Math.PI * 1.05, Math.PI * 1.95);
      ctx.fill();
      ctx.stroke();
      for (let i = -3; i <= 3; i++) {
        handLine(ctx, i * 10, -52, i * 9, -62 - wobble(3, i), 0.7);
      }
    }
  } else {
    // Close cap / balding fringe
    if (!back) {
      for (let i = -2; i <= 2; i++) {
        handLine(ctx, i * 12, -46, i * 11, -54, 0.5);
      }
    }
  }
}

function drawFacialHair(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const col = hairHex(cfg.hairColor);
  ctx.fillStyle = col;
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 1.4;
  const f = cfg.facialHair;
  if (f === 1) {
    // Trim beard
    ctx.beginPath();
    ctx.moveTo(-22, 16);
    ctx.quadraticCurveTo(0, 36, 22, 16);
    ctx.quadraticCurveTo(0, 28, -22, 16);
    ctx.fill();
    ctx.stroke();
  } else if (f === 2) {
    fillWobblyEllipse(ctx, 0, 28, 26, 20, 1);
    handLine(ctx, -24, 20, -28, 40, 0.7);
    handLine(ctx, 24, 20, 28, 40, 0.7);
  } else if (f >= 3) {
    handQuadratic(ctx, -14, 12, 0, 8, 14, 12, 0.5);
    fillWobblyEllipse(ctx, 0, 26, 18, 14, 1);
  }
}

function drawHat(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const h = cfg.hat % 4;
  if (h === 0) return;
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = hex('ink');

  if (h === 1) {
    // Peaked cap
    ctx.fillStyle = uniformHex(cfg.uniformHue);
    fillWobblyEllipse(ctx, 0, -48, 50, 12, 1.2);
    ctx.fillRect(-26 + wobble(1, 1), -74, 52, 28);
    ctx.strokeRect(-26, -74, 52, 28);
    ctx.fillStyle = hex('rust');
    ctx.fillRect(-26, -58, 52, 7);
    ctx.beginPath();
    ctx.arc(28, -52, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (h === 2) {
    // Sou'wester
    ctx.fillStyle = hex('ink');
    ctx.beginPath();
    ctx.moveTo(-48, -34);
    ctx.quadraticCurveTo(-20, -78, 0, -80);
    ctx.quadraticCurveTo(20, -78, 48, -34);
    ctx.quadraticCurveTo(10, -42, -48, -34);
    ctx.fill();
    ctx.stroke();
  } else {
    // Canvas visor
    ctx.fillStyle = hex('paper');
    ctx.beginPath();
    ctx.moveTo(-54, -34);
    ctx.lineTo(54, -34);
    ctx.lineTo(40, -56);
    ctx.lineTo(-40, -56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hex('sea');
    ctx.fillRect(-54, -34, 108, 8);
  }
}

function drawInsignia(ctx: CanvasRenderingContext2D, cfg: CharacterConfig): void {
  const ins = cfg.insignia % 4;
  if (ins === 0) return;
  ctx.strokeStyle = hex('rust');
  ctx.fillStyle = hex('rust');
  ctx.lineWidth = 1.5;
  const y = 96;
  if (ins === 1) {
    for (let i = 0; i < 3; i++) {
      const ox = -14 + i * 14 + wobble(1, i);
      ctx.beginPath();
      ctx.moveTo(ox, y + 6);
      ctx.lineTo(ox - 6, y - 8);
      ctx.lineTo(ox + 6, y - 8);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (ins === 2) {
    ctx.beginPath();
    ctx.arc(0, y, 10, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      handLine(ctx, Math.cos(a) * 4, y + Math.sin(a) * 4, Math.cos(a) * 9, y + Math.sin(a) * 9, 0.3);
    }
  } else {
    handLine(ctx, -12, y + 4, 0, y - 12, 0.5);
    handLine(ctx, 0, y - 12, 12, y + 4, 0.5);
    handLine(ctx, -12, y + 4, 12, y + 4, 0.5);
  }
}

function drawHands(ctx: CanvasRenderingContext2D, cfg: CharacterConfig, w: number, h: number): void {
  const u = uniformHex(cfg.uniformHue);
  const skin = skinHex(cfg.skinTone);
  ctx.clearRect(0, 0, w, h);

  const arm = (side: -1 | 1) => {
    const bx = w / 2 + side * w * 0.18;
    ctx.fillStyle = u;
    ctx.strokeStyle = hex('ink');
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(bx - side * 10, h);
    ctx.lineTo(bx + side * 40, h * 0.55);
    ctx.lineTo(bx + side * 62, h * 0.36);
    ctx.lineTo(bx + side * 48, h * 0.3);
    ctx.lineTo(bx + side * 22, h * 0.52);
    ctx.lineTo(bx + side * 4, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    inkWash(ctx, bx + side * 10, h * 0.55, 40, 40, 0.1);

    // Cuff
    ctx.fillStyle = hex('paper');
    ctx.beginPath();
    ctx.ellipse(bx + side * 55, h * 0.4, 16, 10, side * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = skin;
    fillWobblyEllipse(ctx, bx + side * 68, h * 0.42, 18, 14, 1);
    handLine(ctx, bx + side * 60, h * 0.38, bx + side * 78, h * 0.34, 0.6);
    handLine(ctx, bx + side * 62, h * 0.45, bx + side * 80, h * 0.44, 0.6);

    // Rivet on cuff
    ctx.fillStyle = hex('rust');
    ctx.beginPath();
    ctx.arc(bx + side * 50, h * 0.4, 2, 0, Math.PI * 2);
    ctx.fill();
  };

  arm(-1);
  arm(1);

  // Grip on gun wheel
  ctx.fillStyle = hex('ink');
  ctx.fillRect(w * 0.48, h * 0.38, w * 0.22, 12);
  ctx.strokeStyle = hex('rust');
  ctx.lineWidth = 2;
  ctx.strokeRect(w * 0.48, h * 0.38, w * 0.22, 12);
}

export function portraitToDataUrl(cfg: CharacterConfig, size = 160): string {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  drawCharacter(c.getContext('2d')!, cfg, size, size, 'portrait');
  return c.toDataURL('image/png');
}