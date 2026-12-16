import { drawCharacter } from '../character/CharacterDrawer';
import {
  DEFAULT_CHARACTER,
  saveCharacter,
  type CharacterConfig,
} from '../character/types';
import { hex } from '../palette';

export type CreatorDone = (character: CharacterConfig, portraitUrl: string) => void;

export class CharacterCreatorScreen {
  readonly root: HTMLElement;
  private cfg: CharacterConfig = { ...DEFAULT_CHARACTER };
  private previewCanvas: HTMLCanvasElement;
  private onDone: CreatorDone;

  constructor(onDone: CreatorDone) {
    this.onDone = onDone;
    this.root = document.createElement('div');
    this.root.className = 'creator-screen';
    this.root.style.cssText = `
      width: 100%; height: 100%; display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      background: linear-gradient(180deg, ${hex('skyHaze')} 0%, ${hex('canvas')} 45%, ${hex('seaMist')} 100%);
      padding: 24px; overflow: auto;
    `;

    const title = document.createElement('h1');
    title.textContent = 'FPV Navy — Ship & Sailor';
    title.style.cssText = `font-size: 2.2rem; margin-bottom: 8px; color: ${hex('ink')}; font-weight: 700;`;

    const subtitle = document.createElement('p');
    subtitle.textContent = 'Commission your captain before weighing anchor.';
    subtitle.style.cssText = `margin-bottom: 20px; font-size: 1.1rem; color: ${hex('deepSea')};`;

    const card = document.createElement('div');
    card.style.cssText = `
      display: grid; grid-template-columns: minmax(200px, 280px) 1fr; gap: 24px;
      max-width: 860px; width: 100%;
      background: ${hex('canvas')}f0; border: 3px solid ${hex('ink')};
      box-shadow: 6px 6px 0 ${hex('ink')}55; padding: 20px;
    `;

    this.previewCanvas = document.createElement('canvas');
    this.previewCanvas.width = 280;
    this.previewCanvas.height = 320;
    this.previewCanvas.style.cssText = `border: 2px solid ${hex('ink')}; width: 100%; height: auto;`;

    const form = document.createElement('div');
    form.style.cssText = 'display: flex; flex-direction: column; gap: 12px;';

    const addRange = (label: string, key: keyof CharacterConfig, min: number, max: number, step = 1) => {
      const wrap = document.createElement('label');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:4px;font-size:1rem;';
      wrap.textContent = label;
      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(this.cfg[key]);
      input.addEventListener('input', () => {
        if (key === 'name') this.cfg.name = input.value;
        else (this.cfg[key] as number) = Number(input.value);
        this.redraw();
      });
      wrap.appendChild(input);
      form.appendChild(wrap);
    };

    const nameLabel = document.createElement('label');
    nameLabel.style.cssText = 'display:flex;flex-direction:column;gap:4px;';
    nameLabel.textContent = 'Name';
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.maxLength = 24;
    nameInput.value = this.cfg.name;
    nameInput.style.cssText = `padding: 6px 8px; border: 2px solid ${hex('ink')}; background: ${hex('foam')}; font-size: 1.1rem;`;
    nameInput.addEventListener('input', () => {
      this.cfg.name = nameInput.value || 'Captain';
      this.redraw();
    });
    nameLabel.appendChild(nameInput);
    form.appendChild(nameLabel);

    addRange('Face shape', 'faceShape', 0, 2);
    addRange('Skin tone', 'skinTone', 0, 1, 0.05);
    addRange('Hair style', 'hairStyle', 0, 3);
    addRange('Hair color', 'hairColor', 0, 1, 0.05);
    addRange('Facial hair', 'facialHair', 0, 3);
    addRange('Hat / cap', 'hat', 0, 3);
    addRange('Uniform hue', 'uniformHue', 0, 1, 0.05);
    addRange('Insignia', 'insignia', 0, 3);

    const startBtn = document.createElement('button');
    startBtn.textContent = 'Weigh anchor — enter battle';
    startBtn.style.cssText = `
      margin-top: 12px; padding: 12px 18px; font-size: 1.15rem; font-weight: 700;
      background: ${hex('deepSea')}; color: ${hex('foam')}; border: 2px solid ${hex('ink')};
    `;
    startBtn.addEventListener('click', () => {
      saveCharacter(this.cfg);
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      drawCharacter(c.getContext('2d')!, this.cfg, 128, 128, 'portrait');
      this.onDone(this.cfg, c.toDataURL('image/png'));
    });

    form.appendChild(startBtn);
    card.appendChild(this.previewCanvas);
    card.appendChild(form);
    this.root.appendChild(title);
    this.root.appendChild(subtitle);
    this.root.appendChild(card);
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