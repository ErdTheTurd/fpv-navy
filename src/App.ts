import type { CharacterConfig } from './character/types';
import { loadCharacter } from './character/types';
import { BattleScreen } from './states/BattleScreen';
import { CharacterCreatorScreen } from './states/CharacterCreatorScreen';
import { EndScreen } from './states/EndScreen';
import type { BattleOutcome } from './render/BattleScene';
import { portraitToDataUrl } from './character/CharacterDrawer';

export class App {
  private mount: HTMLElement;
  private screen: { dispose: () => void } | null = null;
  private character: CharacterConfig | null = null;
  private portraitUrl = '';

  constructor(mount: HTMLElement) {
    this.mount = mount;
    const saved = loadCharacter();
    if (saved) {
      this.character = saved;
      this.portraitUrl = portraitToDataUrl(saved);
    }
    this.showCreator();
  }

  private clearScreen(): void {
    this.screen?.dispose();
    this.screen = null;
    this.mount.innerHTML = '';
  }

  private showCreator(): void {
    this.clearScreen();
    const creator = new CharacterCreatorScreen((c, url) => {
      this.character = c;
      this.portraitUrl = url;
      this.showBattle();
    });
    this.screen = creator;
    this.mount.appendChild(creator.root);
  }

  private showBattle(): void {
    if (!this.character) return;
    this.clearScreen();
    const battle = new BattleScreen(this.character, this.portraitUrl, (outcome, wave) => {
      this.showEnd(outcome, wave);
    });
    this.screen = battle;
    this.mount.appendChild(battle.root);
  }

  private showEnd(outcome: BattleOutcome, wave: number): void {
    this.clearScreen();
    const end = new EndScreen(outcome, wave, () => this.showCreator());
    this.screen = end;
    this.mount.appendChild(end.root);
  }
}