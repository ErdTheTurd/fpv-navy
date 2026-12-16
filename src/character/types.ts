export interface CharacterConfig {
  name: string;
  faceShape: number;
  skinTone: number;
  hairStyle: number;
  hairColor: number;
  facialHair: number;
  hat: number;
  uniformHue: number;
  insignia: number;
}

export const DEFAULT_CHARACTER: CharacterConfig = {
  name: 'Captain',
  faceShape: 1,
  skinTone: 0.35,
  hairStyle: 2,
  hairColor: 0.25,
  facialHair: 1,
  hat: 1,
  uniformHue: 0.5,
  insignia: 1,
};

export function loadCharacter(): CharacterConfig | null {
  try {
    const raw = localStorage.getItem('fpv-navy-character');
    if (!raw) return null;
    return { ...DEFAULT_CHARACTER, ...JSON.parse(raw) };
  } catch {
    return null;
  }
}

export function saveCharacter(c: CharacterConfig): void {
  localStorage.setItem('fpv-navy-character', JSON.stringify(c));
}