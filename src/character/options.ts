export const FACE_OPTIONS = ['Narrow', 'Broad', 'Strong jaw'] as const;
export const HAIR_STYLE_OPTIONS = ['Loose curls', 'Parted waves', 'Short crop', 'Close cap'] as const;
export const FACIAL_HAIR_OPTIONS = ['Clean shaven', 'Trim beard', 'Full beard', 'Mustache and chin'] as const;
export const HAT_OPTIONS = ['Bare headed', 'Peaked cap', "Sou'wester", 'Canvas visor'] as const;
export const INSIGNIA_OPTIONS = ['None', 'Three chevrons', 'Compass rose', 'Crossed anchors'] as const;

export const SKIN_SWATCHES = [
  { label: 'Fair', tone: 0.12 },
  { label: 'Light', tone: 0.28 },
  { label: 'Olive', tone: 0.42 },
  { label: 'Brown', tone: 0.58 },
  { label: 'Deep', tone: 0.78 },
] as const;

export const HAIR_SWATCHES = [
  { label: 'Black', color: 0.05 },
  { label: 'Chestnut', color: 0.22 },
  { label: 'Auburn', color: 0.38 },
  { label: 'Sandy', color: 0.55 },
  { label: 'Steel', color: 0.82 },
] as const;

export const UNIFORM_SWATCHES = [
  { label: 'Ink', hue: 0.15 },
  { label: 'Steel', hue: 0.4 },
  { label: 'Sea', hue: 0.7 },
  { label: 'Harbor', hue: 0.85 },
  { label: 'Night', hue: 0.95 },
] as const;