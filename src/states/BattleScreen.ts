import { sound } from '../audio/SoundBus';
import type { CharacterConfig } from '../character/types';
import { SCREENSHOT_MODE } from '../config';
import { PLAYER_MAX_HP } from '../game/types';
import { hex } from '../palette';
import { BattleScene, type BattleOutcome } from '../render/BattleScene';
import { createControlsHint } from '../ui/controlsHint';

export type BattleEnd = (outcome: BattleOutcome, wave: number) => void;

export class BattleScreen {
  readonly root: HTMLElement;
  private scene: BattleScene;
  private raf = 0;
  private last = performance.now();
  private hud: HTMLElement;
  private flashEl: HTMLElement;
  private onEnd: BattleEnd;
  private ended = false;
  private overlay!: HTMLElement;

  private onPointerLock = (): void => {
    if (!SCREENSHOT_MODE) this.overlay.style.display = document.pointerLockElement ? 'none' : 'flex';
  };

  constructor(character: CharacterConfig, portraitUrl: string, onEnd: BattleEnd) {
    this.onEnd = onEnd;
    this.root = document.createElement('div');
    this.root.style.cssText = 'width:100%;height:100%;position:relative;background:#1c2430;';

    const viewport = document.createElement('div');
    viewport.style.cssText = 'width:100%;height:100%;';
    this.root.appendChild(viewport);

    this.scene = new BattleScene(viewport, character, portraitUrl);
    this.root.appendChild(createControlsHint());

    this.hud = document.createElement('div');
    this.hud.style.cssText = `
      position:absolute;top:12px;left:12px;right:12px;
      display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;z-index:3;
    `;
    this.root.appendChild(this.hud);

    this.flashEl = document.createElement('div');
    this.flashEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:4;';
    this.root.appendChild(this.flashEl);

    this.overlay = document.createElement('div');
    this.overlay.style.cssText = `
      position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
      background:rgba(28,36,48,0.55);color:${hex('paper')};font-size:1.2rem;
      cursor:pointer;text-align:center;padding:20px;font-family:'Cinzel',serif;z-index:5;
    `;
    this.overlay.innerHTML = '<p>Click to man the deck<br/><span style="font-size:0.9rem">Pointer lock enables mouse look</span></p>';
    this.overlay.addEventListener('click', () => {
      void sound.resume();
      this.scene.requestPointerLock();
    });
    document.addEventListener('pointerlockchange', this.onPointerLock);
    if (SCREENSHOT_MODE) this.overlay.style.display = 'none';
    this.root.appendChild(this.overlay);

    const sensWrap = document.createElement('label');
    sensWrap.className = 'fpv-hud-plate';
    sensWrap.style.cssText = `position:absolute;top:78px;right:12px;z-index:3;font-size:12px;pointer-events:auto;`;
    sensWrap.innerHTML = 'Look ';
    const sens = document.createElement('input');
    sens.type = 'range';
    sens.className = 'fpv-battle-sens';
    sens.min = '0.5';
    sens.max = '2.5';
    sens.step = '0.1';
    sens.value = '1';
    sens.addEventListener('input', () => this.scene.setSensitivity(Number(sens.value)));
    sensWrap.appendChild(sens);
    this.root.appendChild(sensWrap);

    const style = document.createElement('style');
    style.textContent = `
      .fpv-hud-plate {
        background:${hex('paper')};border:3px solid ${hex('ink')};color:${hex('ink')};
        font-family:'Cinzel',serif;padding:8px 12px;box-shadow:3px 3px 0 ${hex('ink')}55;
      }
      .fpv-battle-sens { accent-color:${hex('sea')}; width:90px; height:6px; }
    `;
    this.root.appendChild(style);

    this.scene.setHudCallback((h) => this.updateHud(h, character.name));
    requestAnimationFrame(() => this.scene.resize());
    this.loop();
  }

  private updateHud(
    h: { playerHp: number; wave: number; enemiesLeft: number; portraitUrl: string },
    name: string,
  ): void {
    const pct = Math.max(0, (h.playerHp / PLAYER_MAX_HP) * 100);
    this.hud.innerHTML = `
      <div class="fpv-hud-plate" style="display:flex;gap:10px;align-items:center;">
        <img src="${h.portraitUrl}" width="52" height="52" alt="" style="border:2px solid ${hex('ink')};" />
        <div>
          <div style="font-weight:700;font-size:0.95rem;">${escapeHtml(name)}</div>
          <div style="width:140px;height:9px;border:2px solid ${hex('ink')};background:${hex('paper')};margin-top:4px;">
            <div style="width:${pct}%;height:100%;background:${pct < 30 ? hex('rust') : hex('sea')};"></div>
          </div>
        </div>
      </div>
      <div class="fpv-hud-plate" style="text-align:right;">
        <div style="font-weight:700;">Wave ${h.wave} / 3</div>
        <div style="font-size:0.85rem;">Contacts ${h.enemiesLeft}</div>
      </div>
    `;

    const outcome = this.scene.getOutcome();
    if (!this.ended && outcome !== 'playing') {
      this.ended = true;
      document.exitPointerLock();
      setTimeout(() => this.onEnd(outcome, this.scene.getWave()), 700);
    }
  }

  private loop = (): void => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.scene.tick(dt);
    this.raf = requestAnimationFrame(this.loop);
  };

  dispose(): void {
    cancelAnimationFrame(this.raf);
    document.removeEventListener('pointerlockchange', this.onPointerLock);
    this.scene.dispose();
    this.root.remove();
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}