/** Sea-and-steel limited palette. See docs/PALETTE.md */
export const PALETTE = {
  ink: 0x1c2430,
  steel: 0x3d5366,
  sea: 0x2f6f7a,
  paper: 0xe6d7b8,
  rust: 0x8c4a32,
} as const;

export type PaletteKey = keyof typeof PALETTE;

export function hex(key: PaletteKey): string {
  return '#' + PALETTE[key].toString(16).padStart(6, '0');
}

/** Skin tones stay paper-adjacent with flat ink shading, not gradients. */
export function skinHex(tone: number): string {
  const t = Math.max(0, Math.min(1, tone));
  const r = Math.round(230 - t * 110);
  const g = Math.round(200 - t * 90);
  const b = Math.round(170 - t * 70);
  return `rgb(${r},${g},${b})`;
}

export function uniformHex(hue: number): string {
  // Hue maps across steel → sea → ink, still within the five-color family.
  if (hue < 0.33) return hex('ink');
  if (hue < 0.66) return hex('steel');
  return hex('sea');
}

export function hairHex(c: number): string {
  if (c < 0.2) return hex('ink');
  if (c < 0.45) return '#2a2018';
  if (c < 0.7) return hex('rust');
  return hex('steel');
}