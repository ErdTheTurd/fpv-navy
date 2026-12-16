/** Canonical palette. See docs/PALETTE.md */
export const PALETTE = {
  ink: 0x1c2430,
  steel: 0x3d5366,
  sea: 0x2f6f7a,
  paper: 0xe6d7b8,
  rust: 0x8c4a32,
} as const;

export function hex(css: keyof typeof PALETTE): string {
  const n = PALETTE[css];
  return '#' + n.toString(16).padStart(6, '0');
}

/** Skin tone from paper base, darkened toward ink. */
export function skinHex(tone: number): string {
  const t = Math.max(0, Math.min(1, tone));
  const r = Math.round(0xe6 - t * 0x55);
  const g = Math.round(0xd7 - t * 0x4c);
  const b = Math.round(0xb8 - t * 0x40);
  return `rgb(${r},${g},${b})`;
}

/** Uniform hue between steel and sea. */
export function uniformHex(hueShift: number): string {
  const h = Math.max(-1, Math.min(1, hueShift));
  const r = Math.round(61 + h * 8);
  const g = Math.round(83 + h * 12);
  const b = Math.round(102 + h * 10);
  return `rgb(${r},${g},${b})`;
}
