import { sound } from '../audio/SoundBus';
import { drawCharacter } from '../character/CharacterDrawer';
import { hairColor } from '../character/drawHand';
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
import { normalizeRoomCode } from '../net/roomCode';
import { skinHex, uniformHex } from '../palette';
import {
  cyclePicker,
  injectCreatorStyles,
  paintedTextInput,
  swatchPicker,
} from '../ui/creatorWidgets';

export type CreatorDone = (character: CharacterConfig, portraitUrl: string) => void;

function nearestSwatch<T extends Record<string, number | string>>(
  swatches: readonly T[],
  key: keyof T,
  value: number,
): number {
  let best = 0;
  let d = Infinity;
  swatches.forEach((s, i) => {
    const diff = Math.abs(Number(s[key]) - value);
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
  private onFleet?: CreatorDone;

  constructor(onDone: CreatorDone, onFleet?: CreatorDone) {
    injectCreatorStyles();
    this.onDone = onDone;
    this.onFleet = onFleet;
    this.root = document.createElement('div');
    this.root.className = 'creator-cabin';

    // Cabin wall background with painted texture via CSS + overlays
    const cabin = document.createElement('div');
    cabin.className = 'cabin-inner';

    const title = document.createElement('h1');
    title.className = 'creator-title';
    title.textContent = 'FPV Navy';

    const subtitle = document.createElement('p');
    subtitle.className = 'creator-sub';
    subtitle.textContent = 'Ship and Sailor. Commission your captain in the logbook.';

    const invited = normalizeRoomCode(new URLSearchParams(location.search).get('room') ?? '');
    const invite = document.createElement('p');
    invite.className = 'fpv-invite';
    invite.hidden = invited.length < 3;
    invite.textContent = invited
      ? `You were hailed to room ${invited}. Commission your captain, then signal the fleet.`
      : '';

    const logbook = document.createElement('div');
    logbook.className = 'logbook';

    const leftPage = document.createElement('div');
    leftPage.className = 'logbook-page left';
    const frame = document.createElement('div');
    frame.className = 'portrait-frame';
    this.previewCanvas = document.createElement('canvas');
    this.previewCanvas.width = 320;
    this.previewCanvas.height = 380;
    this.previewCanvas.className = 'creator-portrait';
    frame.appendChild(this.previewCanvas);
    const plate = document.createElement('div');
    plate.className = 'brass-plate';
    plate.textContent = 'Ship portrait';
    leftPage.append(frame, plate);

    const rightPage = document.createElement('div');
    rightPage.className = 'logbook-page right';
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
        sound.playClick();
        this.redraw();
      }),
    );
    form.appendChild(
      swatchPicker(
        'Complexion',
        SKIN_SWATCHES,
        (s) => skinHex(s.tone),
        nearestSwatch(SKIN_SWATCHES, 'tone', this.cfg.skinTone),
        (_i, s) => {
          this.cfg.skinTone = s.tone;
          sound.playClick();
          this.redraw();
        },
      ),
    );
    form.appendChild(
      cyclePicker('Hair', HAIR_STYLE_OPTIONS, this.cfg.hairStyle, (i) => {
        this.cfg.hairStyle = i;
        sound.playClick();
        this.redraw();
      }),
    );
    form.appendChild(
      swatchPicker(
        'Hair color',
        HAIR_SWATCHES,
        (s) => hairColor(s.color),
        nearestSwatch(HAIR_SWATCHES, 'color', this.cfg.hairColor),
        (_i, s) => {
          this.cfg.hairColor = s.color;
          sound.playClick();
          this.redraw();
        },
      ),
    );
    form.appendChild(
      cyclePicker('Facial hair', FACIAL_HAIR_OPTIONS, this.cfg.facialHair, (i) => {
        this.cfg.facialHair = i;
        sound.playClick();
        this.redraw();
      }),
    );
    form.appendChild(
      cyclePicker('Headgear', HAT_OPTIONS, this.cfg.hat, (i) => {
        this.cfg.hat = i;
        sound.playClick();
        this.redraw();
      }),
    );
    form.appendChild(
      swatchPicker(
        'Uniform',
        UNIFORM_SWATCHES,
        (s) => uniformHex(s.hue),
        nearestSwatch(UNIFORM_SWATCHES, 'hue', this.cfg.uniformHue),
        (_i, s) => {
          this.cfg.uniformHue = s.hue;
          sound.playClick();
          this.redraw();
        },
      ),
    );
    form.appendChild(
      cyclePicker('Insignia', INSIGNIA_OPTIONS, this.cfg.insignia, (i) => {
        this.cfg.insignia = i;
        sound.playClick();
        this.redraw();
      }),
    );

    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'fpv-start-btn';
    startBtn.textContent = 'Weigh anchor. Enter battle.';
    startBtn.addEventListener('click', () => {
      void sound.resume();
      sound.playClick();
      saveCharacter(this.cfg);
      this.onDone(this.cfg, this.portraitDataUrl());
    });
    form.appendChild(startBtn);

    if (this.onFleet) {
      const fleetBtn = document.createElement('button');
      fleetBtn.type = 'button';
      fleetBtn.className = 'fpv-fleet-btn';
      fleetBtn.textContent = 'Signal the fleet';
      fleetBtn.addEventListener('click', () => {
        void sound.resume();
        sound.playClick();
        saveCharacter(this.cfg);
        this.onFleet?.(this.cfg, this.portraitDataUrl());
      });
      const note = document.createElement('p');
      note.className = 'fpv-mode-note';
      note.textContent = 'Sail alone, or open a room and fight other captains.';
      form.append(fleetBtn, note);
    }

    rightPage.appendChild(form);
    logbook.append(leftPage, rightPage);
    cabin.append(title, subtitle, invite, logbook);
    this.root.appendChild(cabin);
    this.redraw();
  }

  private portraitDataUrl(): string {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    drawCharacter(canvas.getContext('2d')!, this.cfg, 160, 160, 'portrait');
    return canvas.toDataURL('image/png');
  }

  private redraw(): void {
    const ctx = this.previewCanvas.getContext('2d')!;
    drawCharacter(ctx, this.cfg, this.previewCanvas.width, this.previewCanvas.height, 'portrait');
  }

  dispose(): void {
    this.root.remove();
  }
}