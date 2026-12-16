import { hex } from '../palette';

const STYLE_ID = 'fpv-logbook-chrome-css';

/** Seeded wobble for paper-edge borders (canvas path). */
export function wobbleRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed = 1,
  amp = 2.2,
): void {
  const steps = Math.max(8, Math.floor((w + h) / 18));
  const rand = (i: number) => {
    const n = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
    return n - Math.floor(n);
  };
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x + t * w + (rand(i) - 0.5) * amp;
    const py = y + (rand(i + 40) - 0.5) * amp;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x + w + (rand(i + 80) - 0.5) * amp;
    const py = y + t * h + (rand(i + 120) - 0.5) * amp;
    ctx.lineTo(px, py);
  }
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x + w - t * w + (rand(i + 160) - 0.5) * amp;
    const py = y + h + (rand(i + 200) - 0.5) * amp;
    ctx.lineTo(px, py);
  }
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x + (rand(i + 240) - 0.5) * amp;
    const py = y + h - t * h + (rand(i + 280) - 0.5) * amp;
    ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** Draw a filled paper panel with ink wobble border. */
export function drawLogbookPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed = 3,
): void {
  wobbleRect(ctx, x, y, w, h, seed, 2.4);
  ctx.fillStyle = hex('paper');
  ctx.fill();
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Soft paper grain
  ctx.save();
  wobbleRect(ctx, x, y, w, h, seed, 2.4);
  ctx.clip();
  ctx.globalAlpha = 0.06;
  for (let i = 0; i < 40; i++) {
    const gx = x + ((i * 37 + seed * 11) % w);
    const gy = y + ((i * 53 + seed * 7) % h);
    ctx.fillStyle = i % 2 === 0 ? hex('ink') : hex('steel');
    ctx.fillRect(gx, gy, 1.5, 1.5);
  }
  ctx.restore();
}

function ensureChromeCss(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    :root {
      --ink: ${hex('ink')};
      --steel: ${hex('steel')};
      --sea: ${hex('sea')};
      --paper: ${hex('paper')};
      --rust: ${hex('rust')};
    }
    .fpv-logbook-page {
      background:
        radial-gradient(ellipse at 20% 10%, rgba(28, 36, 48, 0.04), transparent 50%),
        linear-gradient(135deg, var(--paper) 0%, #dcc9a4 48%, var(--paper) 100%);
      color: var(--ink);
      border: 3px solid var(--ink);
      box-shadow:
        5px 5px 0 rgba(28, 36, 48, 0.28),
        inset 0 0 40px rgba(61, 83, 102, 0.08);
      padding: 20px 22px;
      position: relative;
      font-family: 'EB Garamond', Georgia, serif;
    }
    .fpv-logbook-page::before {
      content: '';
      pointer-events: none;
      position: absolute;
      inset: 6px;
      border: 1px dashed rgba(61, 83, 102, 0.35);
    }
    .fpv-brass-plaque {
      background:
        linear-gradient(160deg, #9a5a3c 0%, var(--rust) 40%, #6e3a26 100%);
      color: var(--paper);
      border: 3px solid var(--ink);
      box-shadow:
        3px 3px 0 rgba(28, 36, 48, 0.4),
        inset 0 1px 0 rgba(230, 215, 184, 0.25),
        inset 0 -2px 4px rgba(28, 36, 48, 0.25);
      padding: 10px 14px;
      font-family: 'Cinzel', 'EB Garamond', serif;
      letter-spacing: 0.03em;
      position: relative;
    }
    .fpv-brass-plaque::after {
      content: '';
      pointer-events: none;
      position: absolute;
      inset: 4px;
      border: 1px solid rgba(230, 215, 184, 0.35);
    }
    .fpv-brass-plaque .fpv-plaque-title {
      font-size: 0.85rem;
      opacity: 0.9;
      margin-bottom: 4px;
      text-transform: uppercase;
    }
    .fpv-brass-plaque .fpv-plaque-body {
      font-size: 1.15rem;
      font-weight: 700;
      color: var(--paper);
    }
  `;
  document.head.appendChild(style);
}

/**
 * Paper logbook page wrapper for menus and overlays.
 * Uses sea-and-steel CSS variables. No emoji.
 */
export function logbookPage(inner?: HTMLElement | string): HTMLElement {
  ensureChromeCss();
  const el = document.createElement('div');
  el.className = 'fpv-logbook-page';
  if (typeof inner === 'string') {
    el.textContent = inner;
  } else if (inner) {
    el.appendChild(inner);
  }
  return el;
}

/**
 * Rust-toned plaque panel for battle HUD (range, shells, status).
 * Visually reads as aged brass within the five-color palette.
 */
export function brassPlaqueHud(opts: {
  title?: string;
  body: string;
  id?: string;
}): HTMLElement {
  ensureChromeCss();
  const el = document.createElement('div');
  el.className = 'fpv-brass-plaque';
  if (opts.id) el.id = opts.id;
  if (opts.title) {
    const t = document.createElement('div');
    t.className = 'fpv-plaque-title';
    t.textContent = opts.title;
    el.appendChild(t);
  }
  const body = document.createElement('div');
  body.className = 'fpv-plaque-body';
  body.textContent = opts.body;
  el.appendChild(body);
  return el;
}

/** Update plaque body text without rebuilding the node. */
export function setPlaqueBody(el: HTMLElement, body: string): void {
  const node = el.querySelector('.fpv-plaque-body');
  if (node) node.textContent = body;
  else el.textContent = body;
}
