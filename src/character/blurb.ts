import { FACIAL_HAIR_OPTIONS, HAT_OPTIONS, UNIFORM_SWATCHES } from './options';
import type { CharacterConfig } from './types';

export function captainBlurb(c: CharacterConfig): string {
  const hat = HAT_OPTIONS[Math.abs(Math.round(c.hat)) % HAT_OPTIONS.length] ?? 'Bare headed';
  const beard =
    FACIAL_HAIR_OPTIONS[Math.abs(Math.round(c.facialHair)) % FACIAL_HAIR_OPTIONS.length] ??
    'Clean shaven';
  let coat: string = UNIFORM_SWATCHES[0]!.label;
  let best = Infinity;
  for (const swatch of UNIFORM_SWATCHES) {
    const diff = Math.abs(swatch.hue - c.uniformHue);
    if (diff < best) {
      best = diff;
      coat = swatch.label;
    }
  }
  return `${hat} · ${beard} · ${coat} coat`;
}
