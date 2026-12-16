import type { BattleOutcome } from '../render/BattleScene';
import { hex } from '../palette';

export class EndScreen {
  readonly root: HTMLElement;

  constructor(outcome: BattleOutcome, wave: number, onRestart: () => void) {
    this.root = document.createElement('div');
    this.root.style.cssText = `
      width: 100%; height: 100%; display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      background: radial-gradient(ellipse at center, ${hex('seaMist')} 0%, ${hex('ink')} 70%);
      color: ${hex('foam')}; text-align: center; padding: 24px;
    `;

    const won = outcome === 'won';
    const h = document.createElement('h1');
    h.textContent = won ? 'Victory at sea' : 'Ship lost';
    h.style.cssText = 'font-size: 2.5rem; margin-bottom: 12px; color: ' + (won ? hex('brass') : hex('bloodRust'));

    const p = document.createElement('p');
    p.textContent = won
      ? 'All hostile squadrons broke. The harbor awaits your return.'
      : `Your vessel foundered during wave ${wave}. The crew remembers your name.`;
    p.style.cssText = 'font-size: 1.2rem; max-width: 420px; margin-bottom: 28px;';

    const btn = document.createElement('button');
    btn.textContent = 'New voyage';
    btn.style.cssText = `
      padding: 14px 28px; font-size: 1.15rem; font-weight: 700;
      background: ${hex('canvas')}; color: ${hex('ink')}; border: 3px solid ${hex('foam')};
    `;
    btn.addEventListener('click', onRestart);

    this.root.append(h, p, btn);
  }

  dispose(): void {
    this.root.remove();
  }
}