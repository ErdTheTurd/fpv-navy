import { drawCharacter } from '../character/CharacterDrawer';
import { captainBlurb } from '../character/blurb';
import type { CharacterConfig } from '../character/types';
import { RoomSession } from '../net/RoomSession';
import {
  COUNTDOWN_MS,
  electHost,
  planSpawns,
  type CaptainPresence,
  type MatchBroadcast,
} from '../net/protocol';
import { channelNameForRoom, generateRoomCode, normalizeRoomCode, shareUrl } from '../net/roomCode';
import { hex } from '../palette';
import { injectCreatorStyles } from '../ui/creatorWidgets';

export interface LobbyHandlers {
  onBattle: (session: RoomSession, match: MatchBroadcast) => void;
  onLeaveToCreator: () => void;
}

export class LobbyScreen {
  readonly root: HTMLElement;
  private character: CharacterConfig;
  private session: RoomSession | null;
  private handlers: LobbyHandlers;
  private unsub: (() => void) | undefined;
  private handedOff = false;
  private disposed = false;
  private busy = false;
  private roster!: HTMLElement;
  private chooser: HTMLElement;
  private roomPanel: HTMLElement;
  private codeInput!: HTMLInputElement;
  private codeEl!: HTMLElement;
  private channelEl!: HTMLElement;
  private statusEl!: HTMLElement;
  private errorEl!: HTMLElement;
  private bannerEl: HTMLElement;
  private hintEl!: HTMLElement;
  private readyBtn!: HTMLButtonElement;
  private startBtn!: HTMLButtonElement;
  private createBtn!: HTMLButtonElement;
  private joinBtn!: HTMLButtonElement;

  constructor(
    character: CharacterConfig,
    _portraitUrl: string,
    existing: RoomSession | null,
    handlers: LobbyHandlers,
  ) {
    injectCreatorStyles();
    this.character = character;
    this.session = existing;
    this.handlers = handlers;
    this.root = document.createElement('div');
    this.root.className = 'creator-cabin lobby-screen';

    const style = document.createElement('style');
    style.textContent = lobbyCss();
    this.root.appendChild(style);

    const inner = document.createElement('div');
    inner.className = 'cabin-inner';

    const title = document.createElement('h1');
    title.className = 'creator-title';
    title.textContent = 'FPV Navy';

    const sub = document.createElement('p');
    sub.className = 'creator-sub';
    sub.textContent = 'Muster a fleet, or sail back to the logbook and go alone.';

    this.bannerEl = document.createElement('p');
    this.bannerEl.className = 'lobby-banner';
    this.bannerEl.hidden = true;

    this.chooser = document.createElement('div');
    this.chooser.className = 'logbook lobby-book';
    this.chooser.append(this.buildCreatePage(), this.buildJoinPage());

    this.roomPanel = document.createElement('div');
    this.roomPanel.className = 'logbook lobby-book';
    this.roomPanel.hidden = true;
    const room = this.buildRoomPages();
    this.roomPanel.append(room.left, room.right);

    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'fpv-btn lobby-back';
    back.id = 'back-logbook';
    back.textContent = 'Return to the logbook';
    back.addEventListener('click', () => this.handlers.onLeaveToCreator());

    inner.append(title, sub, this.bannerEl, this.chooser, this.roomPanel, back);
    this.root.appendChild(inner);

    if (existing) {
      this.attach(existing);
    } else {
      const invited = normalizeRoomCode(new URLSearchParams(location.search).get('room') ?? '');
      if (invited.length >= 3) {
        this.codeInput.value = invited;
        this.joinBtn.disabled = false;
        void this.connect(invited);
      }
    }
  }

  dispose(): void {
    this.disposed = true;
    this.unsub?.();
    this.unsub = undefined;
    if (!this.handedOff) void this.session?.leave();
    this.root.remove();
  }

  private buildCreatePage(): HTMLElement {
    const page = document.createElement('section');
    page.className = 'logbook-page left';
    const heading = document.createElement('h2');
    heading.className = 'lobby-heading';
    heading.textContent = 'Create room';
    const copy = document.createElement('p');
    copy.className = 'lobby-copy';
    copy.textContent =
      'Open a short channel and pass the code to the captains who will fight beside you. A shareable link carries the same room.';
    this.createBtn = document.createElement('button');
    this.createBtn.type = 'button';
    this.createBtn.className = 'fpv-start-btn';
    this.createBtn.id = 'create-room';
    this.createBtn.textContent = 'Create room';
    this.createBtn.addEventListener('click', () => {
      void this.connect(generateRoomCode());
    });
    page.append(heading, copy, this.createBtn);
    return page;
  }

  private buildJoinPage(): HTMLElement {
    const page = document.createElement('section');
    page.className = 'logbook-page right';
    const heading = document.createElement('h2');
    heading.className = 'lobby-heading';
    heading.textContent = 'Join room';
    const copy = document.createElement('p');
    copy.className = 'lobby-copy';
    copy.textContent = 'Enter the room code from your admiral. Letters and numbers only.';
    const label = document.createElement('label');
    label.className = 'fpv-text-field';
    label.textContent = 'Room code';
    this.codeInput = document.createElement('input');
    this.codeInput.id = 'room-input';
    this.codeInput.type = 'text';
    this.codeInput.maxLength = 8;
    this.codeInput.autocomplete = 'off';
    this.codeInput.spellcheck = false;
    this.codeInput.placeholder = 'ABCD';
    this.codeInput.addEventListener('input', () => {
      this.codeInput.value = normalizeRoomCode(this.codeInput.value);
      this.joinBtn.disabled = !channelNameForRoom(this.codeInput.value);
      this.errorEl.textContent = '';
    });
    this.codeInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') void this.connect(this.codeInput.value);
    });
    label.appendChild(this.codeInput);
    this.joinBtn = document.createElement('button');
    this.joinBtn.type = 'button';
    this.joinBtn.className = 'fpv-start-btn';
    this.joinBtn.id = 'join-room';
    this.joinBtn.textContent = 'Join room';
    this.joinBtn.disabled = true;
    this.joinBtn.addEventListener('click', () => {
      void this.connect(this.codeInput.value);
    });
    this.errorEl = document.createElement('p');
    this.errorEl.className = 'lobby-error';
    this.errorEl.id = 'lobby-error';
    page.append(heading, copy, label, this.joinBtn, this.errorEl);
    return page;
  }

  private buildRoomPages(): { left: HTMLElement; right: HTMLElement } {
    const left = document.createElement('section');
    left.className = 'logbook-page left';
    const kicker = document.createElement('p');
    kicker.className = 'lobby-kicker';
    kicker.textContent = 'Room';
    this.codeEl = document.createElement('p');
    this.codeEl.className = 'room-code';
    this.codeEl.id = 'room-code';
    this.channelEl = document.createElement('p');
    this.channelEl.className = 'lobby-channel';
    this.channelEl.id = 'channel-name';
    const copies = document.createElement('div');
    copies.className = 'lobby-copies';
    const copyCode = document.createElement('button');
    copyCode.type = 'button';
    copyCode.className = 'fpv-btn';
    copyCode.id = 'copy-code';
    copyCode.textContent = 'Copy code';
    copyCode.addEventListener('click', () => {
      void this.copyText(this.session?.roomCode ?? '', copyCode, 'Copy code');
    });
    const copyLink = document.createElement('button');
    copyLink.type = 'button';
    copyLink.className = 'fpv-btn';
    copyLink.id = 'copy-link';
    copyLink.textContent = 'Copy link';
    copyLink.addEventListener('click', () => {
      if (!this.session) return;
      void this.copyText(shareUrl(this.session.roomCode), copyLink, 'Copy link');
    });
    copies.append(copyCode, copyLink);
    this.statusEl = document.createElement('p');
    this.statusEl.className = 'lobby-status';
    this.statusEl.id = 'lobby-status';
    this.statusEl.setAttribute('aria-live', 'polite');
    this.readyBtn = document.createElement('button');
    this.readyBtn.type = 'button';
    this.readyBtn.className = 'fpv-start-btn';
    this.readyBtn.id = 'ready-toggle';
    this.readyBtn.textContent = 'Mark ready';
    this.readyBtn.addEventListener('click', () => {
      if (!this.session) return;
      const mine = this.session.getPlayers().find((player) => player.id === this.session?.selfId);
      void this.session.setReady(!mine?.ready);
    });
    this.hintEl = document.createElement('p');
    this.hintEl.className = 'lobby-hint';
    this.hintEl.id = 'start-hint';
    this.startBtn = document.createElement('button');
    this.startBtn.type = 'button';
    this.startBtn.className = 'fpv-start-btn';
    this.startBtn.id = 'start-match';
    this.startBtn.textContent = 'Weigh anchor';
    this.startBtn.disabled = true;
    this.startBtn.addEventListener('click', () => {
      void this.startMatch();
    });
    const leave = document.createElement('button');
    leave.type = 'button';
    leave.className = 'fpv-btn lobby-leave';
    leave.id = 'leave-room';
    leave.textContent = 'Leave room';
    leave.addEventListener('click', () => {
      void this.leaveRoom();
    });
    left.append(kicker, this.codeEl, this.channelEl, copies, this.statusEl, this.readyBtn, this.hintEl, this.startBtn, leave);

    const right = document.createElement('section');
    right.className = 'logbook-page right';
    const heading = document.createElement('h2');
    heading.className = 'lobby-heading';
    heading.textContent = 'Captains on station';
    const note = document.createElement('p');
    note.className = 'lobby-copy';
    note.textContent = 'Names, rig, and ready flags come from Presence. The earliest captain is admiral.';
    this.roster = document.createElement('ul');
    this.roster.className = 'roster';
    this.roster.id = 'roster';
    right.append(heading, note, this.roster);
    return { left, right };
  }

  private async connect(raw: string): Promise<void> {
    if (this.busy || this.disposed) return;
    const code = normalizeRoomCode(raw);
    if (!channelNameForRoom(code)) {
      this.errorEl.textContent = 'Use 3–8 letters or numbers.';
      return;
    }
    this.busy = true;
    this.errorEl.textContent = '';
    this.createBtn.disabled = true;
    this.joinBtn.disabled = true;
    this.statusEl.textContent = `Opening fpv-navy:${code}…`;
    try {
      const session = await RoomSession.join(code, this.character);
      if (this.disposed) {
        await session.leave();
        return;
      }
      this.busy = false;
      history.replaceState(null, '', shareUrl(code));
      this.attach(session);
    } catch (err) {
      if (this.disposed) return;
      this.busy = false;
      this.createBtn.disabled = false;
      this.showChooser();
      this.codeInput.value = code;
      this.joinBtn.disabled = !channelNameForRoom(code);
      this.errorEl.textContent = err instanceof Error ? err.message : 'Could not join that room.';
    }
  }

  private attach(session: RoomSession): void {
    this.session = session;
    this.unsub?.();
    this.unsub = session.subscribe((event) => {
      if (event.type === 'presence') this.renderRoster(event.players);
      if (event.type === 'status' && event.detail) this.statusEl.textContent = event.detail;
      if (event.type === 'match') this.onMatch(event.msg);
    });
    this.chooser.hidden = true;
    this.roomPanel.hidden = false;
    this.codeEl.textContent = session.roomCode;
    this.channelEl.textContent = session.channelName;
    this.statusEl.textContent = 'Channel open. Mark ready when your crew is stood to.';
    if (session.getLastMatch()?.phase === 'lobby') void session.setReady(false);
    this.renderRoster(session.getPlayers());
    const match = session.getLastMatch();
    if (
      match &&
      (match.phase === 'playing' || match.phase === 'countdown') &&
      !match.spawns.some((spawn) => spawn.id === session.selfId)
    ) {
      this.showBanner('A battle is already underway. You will muster on the next rematch.');
    }
  }

  private onMatch(msg: MatchBroadcast): void {
    if (!this.session || this.handedOff) return;
    const mine = msg.spawns.some((spawn) => spawn.id === this.session?.selfId);
    if (msg.phase === 'countdown' && mine) {
      this.goBattle(msg);
      return;
    }
    if ((msg.phase === 'playing' || msg.phase === 'countdown') && !mine) {
      this.showBanner('A battle is already underway. You will muster on the next rematch.');
    } else if (msg.phase === 'lobby') {
      this.showBanner('');
    }
  }

  private async startMatch(): Promise<void> {
    const session = this.session;
    if (!session || !session.isHost() || this.handedOff || this.busy) return;
    const players = session.getPlayers();
    if (players.length < 2 || players.some((player) => !player.ready)) return;
    this.busy = true;
    this.startBtn.disabled = true;
    const scores: Record<string, number> = {};
    for (const player of players) scores[player.id] = 0;
    const round = (session.getLastMatch()?.round ?? 0) + 1;
    const ok = await session.sendMatch({
      from: session.selfId,
      phase: 'countdown',
      round,
      startsAt: Date.now() + COUNTDOWN_MS,
      scores,
      winnerId: null,
      spawns: planSpawns(players.map((player) => player.id)),
    });
    this.busy = false;
    if (!ok && !this.handedOff) this.renderRoster(session.getPlayers());
  }

  private goBattle(msg: MatchBroadcast): void {
    if (this.handedOff || !this.session) return;
    this.handedOff = true;
    this.unsub?.();
    this.unsub = undefined;
    this.handlers.onBattle(this.session, msg);
  }

  private async leaveRoom(): Promise<void> {
    const session = this.session;
    this.session = null;
    this.unsub?.();
    this.unsub = undefined;
    await session?.leave();
    if (this.disposed) return;
    const url = new URL(location.href);
    url.searchParams.delete('room');
    history.replaceState(null, '', url);
    this.showBanner('');
    this.showChooser();
  }

  private showChooser(): void {
    this.chooser.hidden = false;
    this.roomPanel.hidden = true;
    this.createBtn.disabled = false;
    this.statusEl.textContent = '';
  }

  private showBanner(text: string): void {
    this.bannerEl.hidden = !text;
    this.bannerEl.textContent = text;
  }

  private renderRoster(players: CaptainPresence[]): void {
    const host = electHost(players);
    this.roster.replaceChildren();
    for (const player of players) {
      const item = document.createElement('li');
      item.className = 'roster-card';
      item.dataset.captainId = player.id;
      const canvas = document.createElement('canvas');
      canvas.width = 72;
      canvas.height = 88;
      canvas.className = 'roster-portrait';
      const ctx = canvas.getContext('2d');
      if (ctx) drawCharacter(ctx, player.character, 72, 88, 'portrait');
      const body = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'roster-name';
      name.textContent = player.id === this.session?.selfId ? `${player.name} (you)` : player.name;
      const badges = document.createElement('div');
      badges.className = 'roster-badges';
      if (player.id === host) badges.append(badge('Admiral'));
      badges.append(badge(player.ready ? 'Ready' : 'Waiting'));
      const blurb = document.createElement('p');
      blurb.className = 'roster-blurb';
      blurb.textContent = captainBlurb(player.character);
      body.append(name, badges, blurb);
      item.append(canvas, body);
      this.roster.append(item);
    }
    if (!players.length) {
      const empty = document.createElement('li');
      empty.className = 'roster-empty';
      empty.textContent = 'Waiting for presence…';
      this.roster.append(empty);
    }

    const mine = players.find((player) => player.id === this.session?.selfId);
    this.readyBtn.textContent = mine?.ready ? 'Stand down' : 'Mark ready';
    const allReady = players.length >= 2 && players.every((player) => player.ready);
    const isHost = !!this.session?.isHost();
    this.startBtn.hidden = !isHost;
    this.startBtn.disabled = !allReady || this.busy;
    if (players.length < 2) this.hintEl.textContent = 'Waiting for another captain.';
    else if (!allReady) this.hintEl.textContent = 'Every captain marks ready, then the admiral weighs anchor.';
    else if (isHost) this.hintEl.textContent = 'The fleet is ready. Weigh anchor when you choose.';
    else this.hintEl.textContent = 'Waiting for the admiral to weigh anchor.';
  }

  private async copyText(text: string, button: HTMLButtonElement, label: string): Promise<void> {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      this.root.appendChild(area);
      area.select();
      ok = document.execCommand('copy');
      area.remove();
    }
    button.textContent = ok ? 'Copied' : 'Copy failed';
    window.setTimeout(() => {
      button.textContent = label;
    }, 1200);
  }
}

function badge(text: string): HTMLElement {
  const el = document.createElement('span');
  el.className = 'roster-badge';
  el.textContent = text;
  return el;
}

function lobbyCss(): string {
  return `
    .lobby-heading {
      font-family: 'Cinzel', serif;
      font-size: 1.35rem;
      margin-bottom: 8px;
    }
    .lobby-copy, .lobby-hint, .lobby-status, .lobby-channel, .roster-blurb, .lobby-banner {
      font-family: 'EB Garamond', Georgia, serif;
      font-size: 1.12rem;
      line-height: 1.35;
      color: ${hex('ink')};
    }
    .lobby-copy { margin-bottom: 14px; }
    .lobby-kicker {
      font-family: 'Cinzel', serif;
      letter-spacing: 0.14em;
      font-size: 0.78rem;
      text-transform: uppercase;
    }
    .room-code {
      font-family: 'Cinzel', serif;
      font-size: 2.5rem;
      letter-spacing: 0.28em;
      text-align: center;
      margin: 4px 0 2px;
    }
    .lobby-channel { text-align: center; margin-bottom: 10px; color: ${hex('steel')}; }
    .lobby-copies { display: flex; gap: 8px; justify-content: center; margin-bottom: 12px; }
    .lobby-status { min-height: 1.4em; margin-bottom: 8px; text-align: center; }
    .lobby-hint { margin: 8px 0; text-align: center; }
    .lobby-error { color: ${hex('rust')}; min-height: 1.2em; margin-top: 8px; font-family: 'EB Garamond', Georgia, serif; }
    .lobby-banner {
      background: ${hex('paper')};
      border: 3px solid ${hex('rust')};
      padding: 8px 12px;
      margin-bottom: 12px;
      max-width: 960px;
    }
    .lobby-back { margin-top: 16px; }
    .lobby-leave { margin-top: 10px; width: 100%; }
    .roster { list-style: none; display: flex; flex-direction: column; gap: 8px; max-height: 420px; overflow: auto; }
    .roster-card {
      display: flex; gap: 10px; align-items: center;
      border: 2px solid ${hex('ink')}; padding: 6px; background: ${hex('paper')};
    }
    .roster-portrait { width: 72px; height: 88px; border: 2px solid ${hex('ink')}; background: ${hex('paper')}; flex: none; }
    .roster-name { font-family: 'Cinzel', serif; font-size: 1rem; }
    .roster-badges { display: flex; gap: 6px; margin: 4px 0; }
    .roster-badge {
      font-family: 'Cinzel', serif; font-size: 0.72rem; letter-spacing: 0.04em;
      border: 2px solid ${hex('ink')}; padding: 1px 6px; background: ${hex('paper')};
    }
    .roster-empty { font-family: 'EB Garamond', Georgia, serif; }
    #room-input { letter-spacing: 0.2em; text-transform: uppercase; font-size: 1.3rem; }
    button:disabled { opacity: 0.45; cursor: not-allowed; }
  `;
}
