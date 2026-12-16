import { hex } from '../palette';
import { wobble } from '../character/drawHand';

export function paintClouds(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 1): void {
  // Flat banded sky (no digital gradient, no vertical noise)
  ctx.fillStyle = '#c9c0a6';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = hex('paper');
  ctx.fillRect(0, h * 0.2, w, h * 0.35);
  ctx.fillStyle = '#d2c8ae';
  ctx.fillRect(0, h * 0.55, w, h * 0.45);

  // Wobbly band edges
  ctx.fillStyle = hex('paper');
  ctx.beginPath();
  ctx.moveTo(0, h * 0.2);
  for (let x = 0; x <= w; x += 24) {
    ctx.lineTo(x, h * 0.2 + wobble(5, seed + x));
  }
  ctx.lineTo(w, h * 0.55);
  ctx.lineTo(0, h * 0.55);
  ctx.closePath();
  ctx.fill();

  // Soft horizontal cloud masses (never vertical streaks)
  for (let i = 0; i < 7; i++) {
    const cx = ((seed * 41 + i * 113) % (w - 80)) + 40;
    const cy = h * (0.15 + ((i * 17) % 35) / 100);
    const rw = 55 + (i % 3) * 25;
    const rh = 14 + (i % 2) * 8;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(230,215,184,0.9)' : 'rgba(61,83,102,0.16)';
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 2; a += 0.3) {
      const x = cx + Math.cos(a) * rw + wobble(3, i * 10 + a * 4);
      const y = cy + Math.sin(a) * rh;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }
}

export function paintSeaBand(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
): void {
  ctx.fillStyle = hex('sea');
  ctx.fillRect(0, 0, w, h);

  for (let row = 0; row < 16; row++) {
    const y = (row / 16) * h;
    ctx.strokeStyle = row % 3 === 0 ? hex('ink') : row % 3 === 1 ? hex('steel') : hex('paper');
    ctx.globalAlpha = row % 3 === 2 ? 0.4 : 0.25;
    ctx.lineWidth = 2 + (row % 2);
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const yy =
        y +
        Math.sin(x * 0.018 + time * 1.5 + row * 0.4) * (5 + row * 0.35) +
        Math.sin(x * 0.04 - time * 0.8 + row) * 2.5;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Foam near top
  ctx.strokeStyle = hex('paper');
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 4; i++) {
    const y = 6 + i * 9;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 12) {
      const yy = y + Math.sin(x * 0.03 + time * 2.2 + i) * 2.5;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function paintHorizonHaze(ctx: CanvasRenderingContext2D, w: number, y: number): void {
  ctx.fillStyle = 'rgba(230,215,184,0.5)';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(0, y - 14 + i * 5 + wobble(1.5, i), w, 7);
  }
}