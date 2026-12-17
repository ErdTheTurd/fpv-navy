import type { RealtimeChannel } from '@supabase/supabase-js';
import type { CharacterConfig } from '../character/types';
import { publishDebug } from './debug';
import {
  electHost,
  parseEnemy,
  parseFire,
  parseHit,
  parseMatch,
  parsePresence,
  parseRespawn,
  parseShip,
  parseSink,
  sanitizeCharacter,
  type CaptainPresence,
  type EnemyBroadcast,
  type FireBroadcast,
  type HitBroadcast,
  type MatchBroadcast,
  type NetEvent,
  type RespawnBroadcast,
  type ShipBroadcast,
  type SinkBroadcast,
} from './protocol';
import { assertFleetChannel, channelNameForRoom, normalizeRoomCode } from './roomCode';
import { getSupabase } from './supabase';

export type SessionStatus = 'connecting' | 'joined' | 'error' | 'closed';

/**
 * One Realtime channel named `fpv-navy:<room>`.
 * Presence tracks captains. Broadcast carries the live fight. No database writes.
 */
export class RoomSession {
  readonly selfId: string;
  readonly roomCode: string;
  readonly channelName: string;

  private channel: RealtimeChannel | null = null;
  private players: CaptainPresence[] = [];
  private listeners = new Set<(event: NetEvent) => void>();
  private status: SessionStatus = 'connecting';
  private ready = false;
  private character: CharacterConfig;
  private readonly joinedAt = Date.now();
  private lastMatch: MatchBroadcast | null = null;
  private leaving = false;

  private constructor(channelName: string, roomCode: string, character: CharacterConfig) {
    assertFleetChannel(channelName);
    this.selfId = crypto.randomUUID();
    this.channelName = channelName;
    this.roomCode = roomCode;
    this.character = sanitizeCharacter(character);
  }

  static async join(rawRoom: string, character: CharacterConfig): Promise<RoomSession> {
    const channelName = channelNameForRoom(rawRoom);
    if (!channelName) {
      throw new Error('Room codes are 3–8 letters or numbers.');
    }
    const session = new RoomSession(channelName, normalizeRoomCode(rawRoom), character);
    try {
      await session.connect();
      return session;
    } catch (err) {
      await session.leave();
      throw err;
    }
  }

  subscribe(listener: (event: NetEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getPlayers(): CaptainPresence[] {
    return this.players;
  }

  hostId(): string | null {
    return electHost(this.players);
  }

  isHost(): boolean {
    return this.hostId() === this.selfId;
  }

  getStatus(): SessionStatus {
    return this.status;
  }

  getLastMatch(): MatchBroadcast | null {
    return this.lastMatch;
  }

  async setReady(ready: boolean): Promise<void> {
    this.ready = ready;
    try {
      await this.pushPresence();
    } catch (err) {
      this.emit({
        type: 'status',
        status: 'error',
        detail: err instanceof Error ? err.message : 'Could not update your ready flag.',
      });
    }
  }

  async setCharacter(character: CharacterConfig): Promise<void> {
    this.character = sanitizeCharacter(character);
    await this.pushPresence();
  }

  sendShip(msg: ShipBroadcast): void {
    if (msg.from !== this.selfId) return;
    void this.broadcast('ship', msg);
  }

  sendFire(msg: FireBroadcast): void {
    if (msg.from !== this.selfId) return;
    void this.broadcast('fire', msg);
  }

  sendHit(msg: HitBroadcast): void {
    if (msg.from !== this.selfId && !msg.from.startsWith('ai:')) return;
    void this.broadcast('hit', msg);
  }

  sendSink(msg: SinkBroadcast): void {
    if (msg.from !== this.selfId) return;
    void this.broadcast('sink', msg);
  }

  sendRespawn(msg: RespawnBroadcast): void {
    if (msg.from !== this.selfId) return;
    void this.broadcast('respawn', msg);
  }

  sendEnemy(msg: EnemyBroadcast): void {
    if (!this.isHost() || msg.from !== this.selfId) return;
    void this.broadcast('enemy', msg);
  }

  async sendMatch(msg: MatchBroadcast): Promise<boolean> {
    if (!this.isHost() || msg.from !== this.selfId) return false;
    const result = await this.broadcast('match', msg);
    if (result !== 'ok') {
      this.emit({
        type: 'status',
        status: 'error',
        detail: 'The fleet did not hear that order. Try again.',
      });
      return false;
    }
    this.lastMatch = msg;
    this.emit({ type: 'match', msg });
    return true;
  }

  async leave(): Promise<void> {
    if (this.leaving) return;
    this.leaving = true;
    this.status = 'closed';
    const channel = this.channel;
    this.channel = null;
    if (!channel) return;
    try {
      await channel.untrack();
    } catch {
      /* already detached */
    }
    try {
      await channel.unsubscribe();
    } catch {
      /* already detached */
    }
    await getSupabase().removeChannel(channel);
  }

  private async connect(): Promise<void> {
    assertFleetChannel(this.channelName);
    const channel = getSupabase().channel(this.channelName, {
      config: {
        private: false,
        broadcast: { self: false, ack: false },
        presence: { key: this.selfId, enabled: true },
      },
    });
    this.channel = channel;

    channel
      .on('presence', { event: 'sync' }, () => this.readPresence())
      .on('presence', { event: 'join' }, () => this.readPresence())
      .on('presence', { event: 'leave' }, () => this.readPresence())
      .on('broadcast', { event: 'ship' }, ({ payload }) => this.ingest('ship', payload))
      .on('broadcast', { event: 'fire' }, ({ payload }) => this.ingest('fire', payload))
      .on('broadcast', { event: 'hit' }, ({ payload }) => this.ingest('hit', payload))
      .on('broadcast', { event: 'sink' }, ({ payload }) => this.ingest('sink', payload))
      .on('broadcast', { event: 'enemy' }, ({ payload }) => this.ingest('enemy', payload))
      .on('broadcast', { event: 'respawn' }, ({ payload }) => this.ingest('respawn', payload))
      .on('broadcast', { event: 'match' }, ({ payload }) => this.ingest('match', payload));

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error('The fleet channel timed out. Try the code again.'));
      }, 10000);

      channel.subscribe((status, err) => {
        if (this.leaving) return;
        if (status === 'SUBSCRIBED') {
          void this.pushPresence().then(
            () => {
              if (settled) return;
              settled = true;
              window.clearTimeout(timer);
              this.status = 'joined';
              this.emit({ type: 'status', status: 'joined' });
              this.publish();
              resolve();
            },
            (trackErr: unknown) => {
              if (settled) return;
              settled = true;
              window.clearTimeout(timer);
              reject(trackErr instanceof Error ? trackErr : new Error('Could not announce your captain.'));
            },
          );
          return;
        }
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          const message = err?.message || 'Could not join the fleet channel.';
          this.status = 'error';
          this.emit({ type: 'status', status: 'error', detail: message });
          if (!settled) {
            settled = true;
            window.clearTimeout(timer);
            reject(new Error(message));
          }
        } else if (status === 'CLOSED') {
          this.status = 'closed';
          this.emit({ type: 'status', status: 'closed' });
        }
      });
    });
  }

  private async pushPresence(): Promise<void> {
    if (!this.channel || this.leaving) return;
    const character = sanitizeCharacter(this.character);
    await this.channel.track({
      id: this.selfId,
      name: character.name,
      character,
      ready: this.ready,
      joinedAt: this.joinedAt,
    });
    this.readPresence();
  }

  private readPresence(): void {
    if (!this.channel) return;
    const state = this.channel.presenceState() as Record<string, unknown[]>;
    const players: CaptainPresence[] = [];
    for (const metas of Object.values(state)) {
      if (!Array.isArray(metas) || metas.length === 0) continue;
      const parsed = parsePresence(metas[metas.length - 1]);
      if (parsed) players.push(parsed);
    }
    players.sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
    this.players = players;
    this.emit({ type: 'presence', players });
    this.publish();
  }

  private ingest(event: string, payload: unknown): void {
    if (this.leaving) return;
    const record = payload && typeof payload === 'object' ? (payload as { from?: unknown }) : null;
    if (record?.from === this.selfId) return;

    if (event === 'ship') {
      const msg = parseShip(payload);
      if (msg) this.emit({ type: 'ship', msg });
    } else if (event === 'fire') {
      const msg = parseFire(payload);
      if (msg) this.emit({ type: 'fire', msg });
    } else if (event === 'hit') {
      const msg = parseHit(payload);
      if (msg) this.emit({ type: 'hit', msg });
    } else if (event === 'sink') {
      const msg = parseSink(payload);
      if (msg) this.emit({ type: 'sink', msg });
    } else if (event === 'enemy') {
      const msg = parseEnemy(payload);
      if (msg && msg.from === this.hostId()) this.emit({ type: 'enemy', msg });
    } else if (event === 'respawn') {
      const msg = parseRespawn(payload);
      if (msg) this.emit({ type: 'respawn', msg });
    } else if (event === 'match') {
      const msg = parseMatch(payload);
      if (!msg || msg.from !== this.hostId()) return;
      this.lastMatch = msg;
      this.emit({ type: 'match', msg });
    }
  }

  private async broadcast(event: string, payload: object): Promise<string> {
    if (!this.channel || this.status !== 'joined' || this.leaving) return 'error';
    try {
      const result = await this.channel.send({ type: 'broadcast', event, payload });
      return result === 'ok' ? 'ok' : 'error';
    } catch {
      return 'error';
    }
  }

  private emit(event: NetEvent): void {
    for (const listener of [...this.listeners]) listener(event);
  }

  private publish(): void {
    const host = this.hostId();
    publishDebug({
      status: this.status,
      room: this.roomCode,
      channel: this.channelName,
      selfId: this.selfId,
      players: this.players.map((player) => ({
        id: player.id,
        name: player.name,
        ready: player.ready,
        host: player.id === host,
      })),
    });
  }
}
