import { drawCharacter } from '../character/CharacterDrawer';
import {
  FACE_OPTIONS,
  FACIAL_HAIR_OPTIONS,
  HAIR_STYLE_OPTIONS,
  HAIR_SWATCHES,
  HAT_OPTIONS,
  INSIGNIA_OPTIONS,
  SKIN_SWATCHES,
  UNIFORM_SWATCHES,
} from '../character/options';
import {
  DEFAULT_CHARACTER,
  saveCharacter,
  type CharacterConfig,
} from '../character/types';
import { hairColor } from '../character/drawHand';
import { hex, skinHex, uniformHex } from '../palette';
import {
  cyclePicker,
  injectCreatorStyles,
  paintedTextInput,
  swatchPicker,
} from '../ui/creatorWidgets';

export type CreatorDone = (character: CharacterConfig, portraitUrl: string) => void;

function nearestSwatch<T extends Record<string, number | string>>(swatches: readonly T[], key: keyof T, value: number): number {
  let best = 0;
  let d = Infinity;
  swatches.forEach((s, i) => {
    const diff = Math.abs((s[key] as number) - value);
    if (diff < d) {
      d = diff;
      best = i;
    }
  });
  return best;
}

export class CharacterCreatorScreen {
  readonly root: HTMLElement;
  private cfg: CharacterConfig = { ...DEFAULT_CHARACTER };
  private previewCanvas: HTMLCanvasElement;
  private onDone: CreatorDone;

  constructor(onDone: CreatorDone) {
    injectCreatorStyles();
    this.onDone = onDone;
    this.root = document.createElement('div');
    this.root.className = 'creator-screen';
    this.root.style.cssText = `
      width: 100%; height: 100%; display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      background: linear-gradient(180deg, ${hex('skyHaze')} 0%, ${hex('canvas')} 50%, ${hex('seaMist')} 100%);
      padding: 24px; overflow: auto;
    `;

    const title = document.createElement('h1');
    title.textContent = 'FPV Navy';
    title.className = 'creator-title';

    const subtitle = document.createElement('p');
    subtitle.className = 'creator-sub';
    subtitle.textContent = 'Ship & Sailor — commission your captain before weighing anchor.';

    const card = document.createElement('div');
    card.className = 'creator-card';

    this.previewCanvas = document.createElement('canvas');
    this.previewCanvas.width = 300;
    this.previewCanvas.height = 360;
    this.previewCanvas.className = 'creator-portrait';

    const form = document.createElement('div');
    form.className = 'creator-form';

    form.appendChild(
      paintedTextInput('Name', this.cfg.name, (v) => {
        this.cfg.name = v || 'Captain';
        this.redraw();
      }),
    );

    form.appendChild(
      cyclePicker('Face', FACE_OPTIONS, this.cfg.faceShape, (i) => {
        this.cfg.faceShape = i;
        this.redraw();
      }),
    );

    form.appendChild(
      swatchPicker('Complexion', SKIN_SWATCHES, (s) => skinHex(s.tone), nearestSwatch(SKIN_SWATCHES, 'tone', this.cfg.skinTone), (_i, s) => {
        this.cfg.skinTone = s.tone;
        this.redraw();
      }),
    );

    form.appendChild(
      cyclePicker('Hair', HAIR_STYLE_OPTIONS, this.cfg.hairStyle, (i) => {
        this.cfg.hairStyle = i;
        this.redraw();
      }),
    );

    form.appendChild(
      swatchPicker('Hair color', HAIR_SWATCHES, (s) => hairColor(s.color), nearestSwatch(HAIR_SWATCHES, 'color', this.cfg.hairColor), (_i, s) => {
        this.cfg.hairColor = s.color;
        this.redraw();
      }),
    );

    form.appendChild(
      cyclePicker('Facial hair', FACIAL_HAIR_OPTIONS, this.cfg.facialHair, (i) => {
        this.cfg.facialHair = i;
        this.redraw();
      }),
    );

    form.appendChild(
      cyclePicker('Headgear', HAT_OPTIONS, this.cfg.hat, (i) => {
        this.cfg.hat = i;
        this.redraw();
      }),
    );

    form.appendChild(
      swatchPicker('Uniform', UNIFORM_SWATCHES, (s) => uniformHex(s.hue), nearestSwatch(UNIFORM_SWATCHES, 'hue', this.cfg.uniformHue), (_i, s) => {
        this.cfg.uniformHue = s.hue;
        this.redraw();
      }),
    );

    form.appendChild(
      cyclePicker('Insignia', INSIGNIA_OPTIONS, this.cfg.insignia, (i) => {
        this.cfg.insignia = i;
        this.redraw();
      }),
    );

    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'fpv-start-btn';
    startBtn.textContent = 'Weigh anchor — enter battle';
    startBtn.addEventListener('click', () => {
      saveCharacter(this.cfg);
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      drawCharacter(c.getContext('2d')!, this.cfg, 128, 128, 'portrait');
      this.onDone(this.cfg, c.toDataURL('image/png'));
    });
    form.appendChild(startBtn);

    card.append(this.previewCanvas, form);
    this.root.append(title, subtitle, card);
    this.redraw();
  }

  private redraw(): void {
    const ctx = this.previewCanvas.getContext('2d')!;
    drawCharacter(ctx, this.cfg, this.previewCanvas.width, this.previewCanvas.height, 'portrait');
  }

  dispose(): void {
    this.root.remove();
  }
}