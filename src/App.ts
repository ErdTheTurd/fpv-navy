import type { CharacterConfig } from './character/types';
import { loadCharacter } from './character/types';
import { portraitToDataUrl } from './character/CharacterDrawer';
import type { RoomSession } from './net/RoomSession';
import type { MatchBroadcast } from './net/protocol';
import { BattleScreen } from './states/BattleScreen';
import { CharacterCreatorScreen } from './states/CharacterCreatorScreen';
import { EndScreen } from './states/EndScreen';
import { FleetBattleScreen } from './states/FleetBattleScreen';
import { LobbyScreen } from './states/LobbyScreen';
import type { BattleOutcome } from './render/BattleScene';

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

  private remember(character: CharacterConfig, portraitUrl: string): void {
    this.character = character;
    this.portraitUrl = portraitUrl;
  }

  private showCreator(): void {
    this.clearScreen();
    const creator = new CharacterCreatorScreen(
      (character, url) => {
        this.remember(character, url);
        this.showBattle();
      },
      (character, url) => {
        this.remember(character, url);
        this.showLobby(null);
      },
    );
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

  private showLobby(session: RoomSession | null): void {
    if (!this.character) return;
    this.clearScreen();
    const lobby = new LobbyScreen(this.character, this.portraitUrl, session, {
      onBattle: (live, match) => this.showFleet(live, match),
      onLeaveToCreator: () => this.showCreator(),
    });
    this.screen = lobby;
    this.mount.appendChild(lobby.root);
  }

  private showFleet(session: RoomSession, match: MatchBroadcast): void {
    if (!this.character) return;
    this.clearScreen();
    const battle = new FleetBattleScreen(this.character, this.portraitUrl, session, match, {
      onRematch: () => this.showLobby(session),
      onLeave: () => this.showCreator(),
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
