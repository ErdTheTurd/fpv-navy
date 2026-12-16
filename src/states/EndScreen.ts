import { sound } from '../audio/SoundBus';
import type { BattleOutcome } from '../render/BattleScene';
import { hex } from '../palette';

export class EndScreen {
  readonly root: HTMLElement;

  constructor(outcome: BattleOutcome, wave: number, onRestart: () => void) {
    this.root = document.createElement('div');
    this.root.className = 'end-cabin';
    this.root.innerHTML = `
      <div class="end-logbook">
        <h1 class="end-title">${outcome === 'won' ? 'Victory at sea' : 'Ship lost'}</h1>
        <p class="end-copy">${
          outcome === 'won'
            ? 'All hostile squadrons broke. The harbor awaits your return.'
            : `Your vessel foundered during wave ${wave}. The crew remembers your name.`
        }</p>
        <button type="button" class="fpv-start-btn end-btn">New voyage</button>
      </div>
    `;
    const style = document.createElement('style');
    style.textContent = `
      .end-cabin {
        width:100%;height:100%;display:flex;align-items:center;justify-content:center;
        background:${hex('steel')};
        background-image:linear-gradient(90deg,rgba(28,36,48,.12) 1px,transparent 1px);
        background-size:40px 40px;
      }
      .end-logbook {
        max-width:440px;width:90%;background:${hex('paper')};border:4px solid ${hex('ink')};
        box-shadow:8px 8px 0 ${hex('ink')};padding:28px;text-align:center;
        font-family:'Cinzel',serif;color:${hex('ink')};
      }
      .end-title { font-size:1.8rem; margin-bottom:12px; color:${outcome === 'won' ? hex('sea') : hex('rust')}; }
      .end-copy { font-size:0.95rem; margin-bottom:22px; line-height:1.45; }
      .end-btn { width:100%; }
    `;
    this.root.appendChild(style);
    this.root.querySelector('button')!.addEventListener('click', () => {
      sound.playClick();
      onRestart();
    });
  }

  dispose(): void {
    this.root.remove();
  }
}