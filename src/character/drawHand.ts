/** Imperfect hand-drawn stroke helpers. */

export function wobble(amount: number, seed: number): number {
  const n = Math.sin(seed * 12.9898) * 43758.5453;
  return (n - Math.floor(n)) * amount * 2 - amount;
}

export function handLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  wobblePx = 1.4,
  segments = 10,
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

export function fillWobblyEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  wob = 1.2,
): void {
  ctx.beginPath();
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rrx = rx + wobble(wob, cx + i * 3);
    const rry = ry + wobble(wob, cy + i * 5);
    const x = cx + Math.cos(a) * rrx;
    const y = cy + Math.sin(a) * rry;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function paperTexture(ctx: CanvasRenderingContext2D, w: number, h: number, alpha = 28): void {
  const img = ctx.createImageData(w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 22;
    img.data[i] = 230 + n;
    img.data[i + 1] = 215 + n;
    img.data[i + 2] = 184 + n;
    img.data[i + 3] = Math.random() * alpha;
  }
  ctx.putImageData(img, 0, 0);
}

export function inkWash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 0.12,
): void {
  ctx.fillStyle = `rgba(28,36,48,${alpha})`;
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(
      x + wobble(3, i),
      y + i * (h / 6) + wobble(2, i + 9),
      w + wobble(4, i + 2),
      h / 5,
    );
  }
}

export { hairHex as hairColor } from '../palette';