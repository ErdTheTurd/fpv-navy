/** Imperfect hand-drawn stroke helpers for canvas illustration. */

export function wobble(amount: number, seed: number): number {
  return (Math.sin(seed * 12.9898) * 43758.5453) % 1 * amount * 2 - amount;
}

export function handLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  wobblePx = 1.2,
  segments = 8,
): void {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const x = x0 + (x1 - x0) * t + wobble(wobblePx, x0 + y0 + t * 100);
    const y = y0 + (y1 - y0) * t + wobble(wobblePx, x1 + y1 + t * 77);
    ctx.lineTo(x, y);
  }
  ctx.stroke();
}

export function handQuadratic(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  wobblePx = 1.4,
): void {
  ctx.beginPath();
  ctx.moveTo(x0 + wobble(wobblePx, 1), y0 + wobble(wobblePx, 2));
  ctx.quadraticCurveTo(cx + wobble(wobblePx, 5), cy + wobble(wobblePx, 6), x1, y1);
  ctx.stroke();
}

export function paperTexture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 18;
    img.data[i] = 232 + n;
    img.data[i + 1] = 220 + n;
    img.data[i + 2] = 200 + n;
    img.data[i + 3] = 12 + Math.random() * 20;
  }
  ctx.putImageData(img, 0, 0);
}

export function hairColor(c: number): string {
  const hues = ['#2a2018', '#4a3828', '#6b4e32', '#8b6914', '#c4a574'];
  const i = Math.floor(c * (hues.length - 1));
  const f = c * (hues.length - 1) - i;
  return hues[Math.min(i + (f > 0.5 ? 1 : 0), hues.length - 1)];
}