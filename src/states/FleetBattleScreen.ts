import { sound } from '../audio/SoundBus';
import type { CharacterConfig } from '../character/types';
import { PLAYER_MAX_HP } from '../game/types';
import type { RoomSession } from '../net/RoomSession';
import type { MatchBroadcast } from '../net/protocol';
import { hex } from '../palette';
import { FleetScene, type FleetHud } from '../render/FleetScene';
import { createControlsHint } from '../ui/controlsHint';
import { escapeHtml } from '../ui/escapeHtml';

export interface FleetBattleHandlers {
  onRematch: () => void;
  onLeave: () => void;
}

export class FleetBattleScreen {
  readonly root: HTMLElement;
  private scene: FleetScene;
  private session: RoomSession;
  private handlers: FleetBattleHandlers;
  private raf = 0;
  private last = performance.now();
  private hud: HTMLElement;
  private banner: HTMLElement;
  private endEl: HTMLElement;
  private overlay: HTMLElement;
  private unsub: (() => void) | undefined;
  private endShown = false;
  private leaving = false;

  private onPointerLock = (): void => {
    this.overlay.style.display = document.pointerLockElement ? 'none' : 'flex';
  };

  constructor(
    character: CharacterConfig,
    portraitUrl: string,
    session: RoomSession,
    match: MatchBroadcast,
    handlers: FleetBattleHandlers,
  ) {
    this.session = session;
    this.handlers = handlers;
    this.root = document.createElement('div');
    this.root.style.cssText = 'width:100%;height:100%;position:relative;background:#1c2430;';
    this.root.dataset.room = session.roomCode;

    const viewport = document.createElement('div');
    viewport.style.cssText = 'width:100%;height:100%;';
    this.root.appendChild(viewport);

    this.scene = new FleetScene(viewport, character, portraitUrl, session, match);
    this.root.appendChild(createControlsHint());

    this.hud = document.createElement('div');
    this.hud.style.cssText = `
      position:absolute;top:12px;left:12px;right:12px;
      display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;z-index:3;
    `;
    this.root.appendChild(this.hud);

    this.banner = document.createElement('div');
    this.banner.className = 'fleet-banner';
    this.banner.hidden = true;
    this.root.appendChild(this.banner);

    this.endEl = document.createElement('div');
    this.endEl.className = 'fleet-end';
    this.endEl.hidden = true;
    this.root.appendChild(this.endEl);

    const style = document.createElement('style');
    style.textContent = `
      .fpv-hud-plate {
        background:${hex('paper')};border:3px solid ${hex('ink')};color:${hex('ink')};
        font-family:'Cinzel',serif;padding:8px 12px;box-shadow:3px 3px 0 ${hex('ink')}55;
      }
      .fpv-battle-sens { accent-color:${hex('sea')}; width:90px; height:6px; }
      .fleet-meta { font-family:'EB Garamond',Georgia,serif; font-size:1.05rem; line-height:1.3; }
      .fleet-banner {
        position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
        pointer-events:none;z-index:6;font-family:'Cinzel',serif;color:${hex('paper')};
        font-size:4rem;text-shadow:3px 3px 0 ${hex('ink')};
      }
      .fleet-banner p { font-family:'EB Garamond',Georgia,serif; font-size:1.6rem; text-align:center; }
      .fleet-end {
        position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
        background:rgba(28,36,48,0.55);z-index:7;
      }
      .fleet-end-card {
        max-width:460px;width:90%;background:${hex('paper')};border:4px solid ${hex('ink')};
        box-shadow:8px 8px 0 ${hex('ink')};padding:24px;text-align:center;color:${hex('ink')};
      }
      .fleet-end-card h2 { font-family:'Cinzel',serif; font-size:1.8rem; margin-bottom:8px; }
      .fleet-end-card p, .fleet-end-card li { font-family:'EB Garamond',Georgia,serif; font-size:1.15rem; }
      .fleet-end-card ol { list-style:none; margin:12px 0 16px; }
      .fleet-end-card button { margin-top:8px; }
    `;
    this.root.appendChild(style);

    const sensWrap = document.createElement('label');
    sensWrap.className = 'fpv-hud-plate';
    sensWrap.style.cssText = 'position:absolute;bottom:12px;right:12px;z-index:3;font-size:12px;pointer-events:auto;';
    sensWrap.append('Look ');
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

    this.overlay = document.createElement('div');
    this.overlay.style.cssText = `
      position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
      background:rgba(28,36,48,0.55);color:${hex('paper')};font-size:1.2rem;
      cursor:pointer;text-align:center;padding:20px;font-family:'Cinzel',serif;z-index:5;
    `;
    this.overlay.innerHTML =
      '<p>Click to man the deck<br/><span class="fleet-meta">Pointer lock enables mouse look</span></p>';
    this.overlay.addEventListener('click', () => {
      void sound.resume();
      this.scene.requestPointerLock();
    });
    document.addEventListener('pointerlockchange', this.onPointerLock);
    this.root.appendChild(this.overlay);

    this.unsub = session.subscribe((event) => {
      if (event.type === 'match' && event.msg.phase === 'lobby') this.exitToLobby();
    });
    this.scene.setHudCallback((hud) => this.updateHud(hud));
    requestAnimationFrame(() => this.scene.resize());
    this.loop();
  }

  private updateHud(hud: FleetHud): void {
    this.root.dataset.phase = hud.phase;
    const pct = Math.max(0, (hud.playerHp / PLAYER_MAX_HP) * 100);
    const self = hud.rows.find((row) => row.self);
    const scoreLines = hud.rows
      .map((row) => {
        const tag = row.self ? ' (you)' : '';
        const state = row.sinking ? ' · foundering' : '';
        return `<div class="fleet-meta">${escapeHtml(row.name)}${tag} · ${row.score}${state}</div>`;
      })
      .join('');
    this.hud.innerHTML = `
      <div class="fpv-hud-plate" style="display:flex;gap:10px;align-items:center;">
        <img src="${hud.portraitUrl}" width="52" height="52" alt="" style="border:2px solid ${hex('ink')};" />
        <div>
          <div style="font-weight:700;">${escapeHtml(self?.name ?? 'Captain')}</div>
          <div style="width:150px;height:9px;border:2px solid ${hex('ink')};background:${hex('paper')};margin-top:4px;">
            <div style="width:${pct}%;height:100%;background:${pct < 30 ? hex('rust') : hex('sea')};"></div>
          </div>
          <div class="fleet-meta">Hull ${Math.round(hud.playerHp)}</div>
        </div>
      </div>
      <div class="fpv-hud-plate" style="text-align:right;min-width:190px;">
        <div style="font-weight:700;">Room ${escapeHtml(hud.roomCode)}</div>
        <div class="fleet-meta">fpv-navy:${escapeHtml(hud.roomCode)}</div>
        <div class="fleet-meta">First to 3 sinkings</div>
        ${scoreLines}
        <div class="fleet-meta">Hostile sails ${hud.hostileLeft}</div>
      </div>
    `;

    if (hud.phase === 'countdown') {
      this.banner.hidden = false;
      const n = Math.ceil(hud.countdown);
      this.banner.textContent = n > 0 ? String(n) : 'Sail';
    } else if (hud.respawnIn > 0) {
      this.banner.hidden = false;
      this.banner.replaceChildren();
      const line = document.createElement('p');
      line.textContent = `Foundering. Back on the water in ${Math.ceil(hud.respawnIn)}.`;
      this.banner.appendChild(line);
    } else if (!this.endShown) {
      this.banner.hidden = true;
      this.banner.replaceChildren();
    }

    if (!this.endShown && hud.phase === 'ended') this.showEnd();
  }

  private showEnd(): void {
    this.endShown = true;
    this.banner.hidden = true;
    document.exitPointerLock();
    const winnerId = this.scene.getWinnerId();
    const rows = this.scene.getScoreboard();
    const winner = rows.find((row) => row.id === winnerId);
    const youWon = winnerId === this.session.selfId;
    this.endEl.hidden = false;
    this.endEl.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'fleet-end-card';
    const title = document.createElement('h2');
    title.textContent = youWon ? 'Victory at sea' : winner ? 'Colors struck' : 'The battle closes';
    title.style.color = youWon ? hex('sea') : hex('rust');
    const copy = document.createElement('p');
    copy.textContent = youWon
      ? 'The opposing captains are scattered. The channel is yours.'
      : winner
        ? `${winner.name} holds the sea.`
        : 'The fleet stands down.';
    const list = document.createElement('ol');
    for (const row of rows) {
      const item = document.createElement('li');
      item.textContent = `${row.name} — ${row.score}`;
      list.appendChild(item);
    }
    card.append(title, copy, list);
    if (this.session.isHost()) {
      const rematch = document.createElement('button');
      rematch.type = 'button';
      rematch.className = 'fpv-start-btn';
      rematch.id = 'rematch';
      rematch.textContent = 'Call a rematch';
      rematch.addEventListener('click', () => {
        void this.session.sendMatch({
          from: this.session.selfId,
          phase: 'lobby',
          round: this.scene.getRound() + 1,
          startsAt: 0,
          scores: {},
          winnerId: null,
          spawns: [],
        });
      });
      card.appendChild(rematch);
    } else {
      const wait = document.createElement('p');
      wait.textContent = 'The admiral calls the next muster.';
      card.appendChild(wait);
    }
    const leave = document.createElement('button');
    leave.type = 'button';
    leave.className = 'fpv-start-btn';
    leave.id = 'leave-battle';
    leave.textContent = 'Leave the channel';
    leave.style.width = '100%';
    leave.addEventListener('click', () => this.exitToCreator());
    card.appendChild(leave);
    this.endEl.appendChild(card);
    this.overlay.style.display = 'none';
  }

  private exitToLobby(): void {
    if (this.leaving) return;
    this.leaving = true;
    void this.session.setReady(false);
    this.handlers.onRematch();
  }

  private exitToCreator(): void {
    if (this.leaving) return;
    this.leaving = true;
    void this.session.leave();
    this.handlers.onLeave();
  }

  private loop = (): void => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.scene.tick(dt);
    this.raf = requestAnimationFrame(this.loop);
  };

  dispose(): void {
    this.unsub?.();
    cancelAnimationFrame(this.raf);
    document.removeEventListener('pointerlockchange', this.onPointerLock);
    this.scene.dispose();
    this.root.remove();
  }
}
