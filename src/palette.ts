/** Canonical palette — see docs/PALETTE.md */
export const PALETTE = {
  ink: 0x1a2332,
  deepSea: 0x1e4d6b,
  seaMist: 0x4a7c9b,
  foam: 0xc8dde8,
  skyDawn: 0xe8c9a0,
  skyHaze: 0x9cb8c9,
  brass: 0xb8860b,
  rope: 0x8b6914,
  canvas: 0xe8dcc8,
  uniformBlue: 0x2c4a6e,
  bloodRust: 0x8b3a3a,
  smoke: 0x5a5a5a,
} as const;

export function hex(css: keyof typeof PALETTE): string {
  const n = PALETTE[css];
  return '#' + n.toString(16).padStart(6, '0');
}

export function skinHex(tone: number): string {
  const t = Math.max(0, Math.min(1, tone));
  const r = Math.round(0xe8 - t * 0x50);
  const g = Math.round(0xdc - t * 0x48);
  const b = Math.round(0xc8 - t * 0x40);
  return `rgb(${r},${g},${b})`;
}

export function uniformHex(hueShift: number): string {
  const h = hueShift * 0.35;
  const r = Math.round(44 + h * 20);
  const g = Math.round(74 + h * 10);
  const b = Math.round(110 - h * 30);
  return `rgb(${r},${g},${b})`;
}