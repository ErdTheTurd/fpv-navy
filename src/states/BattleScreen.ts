import type { CharacterConfig } from '../character/types';
import { SCREENSHOT_MODE } from '../config';
import { BattleScene, type BattleOutcome } from '../render/BattleScene';
import { hex } from '../palette';
import { createControlsHint } from '../ui/controlsHint';
import { PLAYER_MAX_HP } from '../game/types';

export type BattleEnd = (outcome: BattleOutcome, wave: number) => void;

export class BattleScreen {
  readonly root: HTMLElement;
  private scene: BattleScene;
  private raf = 0;
  private last = performance.now();
  private hint: HTMLElement;
  private hud: HTMLElement;
  private clickOverlay: HTMLElement;
  private onEnd: BattleEnd;
  private ended = false;

  constructor(character: CharacterConfig, portraitUrl: string, onEnd: BattleEnd) {
    this.onEnd = onEnd;
    this.root = document.createElement('div');
    this.root.style.cssText = 'width:100%;height:100%;position:relative;background:#1a2332;';

    const viewport = document.createElement('div');
    viewport.style.cssText = 'width:100%;height:100%;';
    this.root.appendChild(viewport);

    this.scene = new BattleScene(viewport, character, portraitUrl);
    this.hint = createControlsHint();
    this.root.appendChild(this.hint);

    this.hud = document.createElement('div');
    this.hud.style.cssText = `
      position: absolute; top: 12px; left: 12px; right: 12px;
      display: flex; justify-content: space-between; align-items: flex-start;
      pointer-events: none;
    `;
    this.root.appendChild(this.hud);

    this.clickOverlay = document.createElement('div');
    const overlay = this.clickOverlay;
    overlay.style.cssText = `
      position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
      background: ${hex('ink')}66; color: ${hex('foam')}; font-size: 1.4rem;
      cursor: pointer; text-align: center; padding: 20px;
    `;
    overlay.innerHTML = '<p>Click to man the deck<br/><span style="font-size:0.95rem">Pointer lock enables mouse look</span></p>';
    overlay.addEventListener('click', () => this.scene.requestPointerLock());
    document.addEventListener('pointerlockchange', () => {
      if (!SCREENSHOT_MODE) overlay.style.display = document.pointerLockElement ? 'none' : 'flex';
    });
    if (SCREENSHOT_MODE) overlay.style.display = 'none';
    this.root.appendChild(overlay);

    const sensWrap = document.createElement('label');
    sensWrap.style.cssText = `position:absolute;top:72px;right:12px;background:${hex('canvas')}ee;padding:8px;border:2px solid ${hex('ink')};font-size:13px;z-index:2;`;
    sensWrap.innerHTML = 'Look sensitivity ';
    const sens = document.createElement('input');
    sens.type = 'range';
    sens.className = 'fpv-battle-sens';
    sens.min = '0.5';
    sens.max = '3';
    sens.step = '0.1';
    sens.value = '1';
    sens.addEventListener('input', () => this.scene.setSensitivity(0.0022 * Number(sens.value)));
    sensWrap.appendChild(sens);
    this.root.appendChild(sensWrap);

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
      <div style="display:flex;gap:12px;align-items:center;background:${hex('canvas')}ee;padding:10px;border:2px solid ${hex('ink')};">
        <img src="${h.portraitUrl}" width="56" height="56" alt="" style="border:2px solid ${hex('ink')};image-rendering:auto;" />
        <div>
          <div style="font-weight:700;font-size:1.1rem;">${escapeHtml(name)}</div>
          <div style="width:160px;height:10px;border:1px solid ${hex('ink')};background:${hex('foam')};margin-top:4px;">
            <div style="width:${pct}%;height:100%;background:${pct < 30 ? hex('bloodRust') : hex('deepSea')};"></div>
          </div>
        </div>
      </div>
      <div style="background:${hex('canvas')}ee;padding:10px 14px;border:2px solid ${hex('ink')};text-align:right;">
        <div style="font-weight:700;">Wave ${h.wave} / 3</div>
        <div>Contacts: ${h.enemiesLeft}</div>
      </div>
    `;

    const outcome = this.scene.getOutcome();
    if (!this.ended && outcome !== 'playing') {
      this.ended = true;
      document.exitPointerLock();
      setTimeout(() => this.onEnd(outcome, this.scene.getWave()), 800);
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
    this.scene.dispose();
    this.root.remove();
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
}