import { DEFAULT_CHARACTER, type CharacterConfig } from '../character/types';

export const SCORE_TO_WIN = 3;
export const COUNTDOWN_MS = 3200;
export const RESPAWN_SECONDS = 4;

export interface CaptainPresence {
  id: string;
  name: string;
  character: CharacterConfig;
  ready: boolean;
  joinedAt: number;
}

export interface SpawnPoint {
  id: string;
  x: number;
  z: number;
  heading: number;
}

export interface ShipBroadcast {
  from: string;
  round: number;
  x: number;
  z: number;
  heading: number;
  speed: number;
  health: number;
  sinking: boolean;
  sinkT: number;
}

export interface FireBroadcast {
  from: string;
  shooterId: string;
  shellId: string;
  round: number;
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  owner: 'player' | 'enemy';
}

export interface HitBroadcast {
  from: string;
  victimId: string;
  shellId: string;
  damage: number;
  x: number;
  z: number;
  round: number;
}

export interface SinkBroadcast {
  from: string;
  victimId: string;
  killerId: string;
  eventId: string;
  round: number;
}

export interface RespawnBroadcast {
  from: string;
  x: number;
  z: number;
  heading: number;
  round: number;
}

export interface EnemyStateMsg {
  id: number;
  x: number;
  z: number;
  heading: number;
  speed: number;
  health: number;
  sinking: boolean;
  sinkT: number;
}

export interface EnemyBroadcast {
  from: string;
  round: number;
  enemies: EnemyStateMsg[];
}

export interface MatchBroadcast {
  from: string;
  phase: 'countdown' | 'playing' | 'ended' | 'lobby';
  round: number;
  startsAt: number;
  scores: Record<string, number>;
  winnerId: string | null;
  spawns: SpawnPoint[];
}

export type NetEvent =
  | { type: 'presence'; players: CaptainPresence[] }
  | { type: 'status'; status: 'connecting' | 'joined' | 'error' | 'closed'; detail?: string }
  | { type: 'ship'; msg: ShipBroadcast }
  | { type: 'fire'; msg: FireBroadcast }
  | { type: 'hit'; msg: HitBroadcast }
  | { type: 'sink'; msg: SinkBroadcast }
  | { type: 'enemy'; msg: EnemyBroadcast }
  | { type: 'respawn'; msg: RespawnBroadcast }
  | { type: 'match'; msg: MatchBroadcast };

function isRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object';
}

function asId(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  if (!/^[A-Za-z0-9:_-]{4,80}$/.test(v)) return null;
  return v;
}

function asNum(v: unknown, min: number, max: number): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  if (!Number.isFinite(n)) return null;
  if (n < min || n > max) return null;
  return n;
}

function asName(v: unknown): string {
  if (typeof v !== 'string') return 'Captain';
  const clean = v.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 24);
  return clean || 'Captain';
}

export function sanitizeCharacter(raw: unknown): CharacterConfig {
  const fallback = { ...DEFAULT_CHARACTER };
  if (!isRecord(raw)) return fallback;
  const num = (key: keyof CharacterConfig, min: number, max: number, integer: boolean): number => {
    const n = asNum(raw[key], min, max);
    if (n == null) return fallback[key] as number;
    return integer ? Math.round(n) : n;
  };
  return {
    name: asName(raw.name),
    faceShape: num('faceShape', 0, 2, true),
    skinTone: num('skinTone', 0, 1, false),
    hairStyle: num('hairStyle', 0, 3, true),
    hairColor: num('hairColor', 0, 1, false),
    facialHair: num('facialHair', 0, 3, true),
    hat: num('hat', 0, 3, true),
    uniformHue: num('uniformHue', 0, 1, false),
    insignia: num('insignia', 0, 3, true),
  };
}

export function parsePresence(raw: unknown): CaptainPresence | null {
  if (!isRecord(raw)) return null;
  const id = asId(raw.id);
  const joinedAt = asNum(raw.joinedAt, 0, 4e12);
  if (!id || joinedAt == null) return null;
  return {
    id,
    name: asName(raw.name),
    character: sanitizeCharacter(raw.character),
    ready: raw.ready === true,
    joinedAt,
  };
}

export function electHost(players: readonly CaptainPresence[]): string | null {
  if (!players.length) return null;
  let best = players[0]!;
  for (const player of players) {
    if (player.joinedAt < best.joinedAt || (player.joinedAt === best.joinedAt && player.id < best.id)) {
      best = player;
    }
  }
  return best.id;
}

export function planSpawns(ids: readonly string[]): SpawnPoint[] {
  const sorted = [...ids].sort((a, b) => a.localeCompare(b));
  const count = Math.max(1, sorted.length);
  return sorted.map((id, index) => {
    const angle = (index / count) * Math.PI * 2;
    return {
      id,
      x: Math.round(Math.sin(angle) * 78 * 100) / 100,
      z: Math.round(Math.cos(angle) * 78 * 100) / 100,
      heading: Math.round((angle + Math.PI) * 1000) / 1000,
    };
  });
}

export function parseShip(raw: unknown): ShipBroadcast | null {
  if (!isRecord(raw)) return null;
  const from = asId(raw.from);
  const round = asNum(raw.round, 1, 9999);
  const x = asNum(raw.x, -8000, 8000);
  const z = asNum(raw.z, -8000, 8000);
  const heading = asNum(raw.heading, -20, 20);
  const speed = asNum(raw.speed, -40, 40);
  const health = asNum(raw.health, 0, 100);
  if (!from || round == null || x == null || z == null || heading == null || speed == null || health == null) {
    return null;
  }
  return {
    from,
    round,
    x,
    z,
    heading,
    speed,
    health,
    sinking: raw.sinking === true,
    sinkT: asNum(raw.sinkT, 0, 30) ?? 0,
  };
}

export function parseFire(raw: unknown): FireBroadcast | null {
  if (!isRecord(raw)) return null;
  const from = asId(raw.from);
  const shooterId = asId(raw.shooterId);
  const shellId = asId(raw.shellId);
  const round = asNum(raw.round, 1, 9999);
  const x = asNum(raw.x, -8000, 8000);
  const y = asNum(raw.y, -5, 80);
  const z = asNum(raw.z, -8000, 8000);
  const pitch = asNum(raw.pitch, -1.6, 1.6);
  const yaw = asNum(raw.yaw, -20, 20);
  const owner = raw.owner === 'enemy' ? 'enemy' : raw.owner === 'player' ? 'player' : null;
  if (!from || !shooterId || !shellId || round == null || x == null || y == null || z == null || pitch == null || yaw == null || !owner) {
    return null;
  }
  return { from, shooterId, shellId, round, x, y, z, pitch, yaw, owner };
}

export function parseHit(raw: unknown): HitBroadcast | null {
  if (!isRecord(raw)) return null;
  const from = asId(raw.from);
  const victimId = asId(raw.victimId);
  const shellId = asId(raw.shellId);
  const damage = asNum(raw.damage, 0, 30);
  const x = asNum(raw.x, -8000, 8000);
  const z = asNum(raw.z, -8000, 8000);
  const round = asNum(raw.round, 1, 9999);
  if (!from || !victimId || !shellId || damage == null || x == null || z == null || round == null) return null;
  return { from, victimId, shellId, damage, x, z, round };
}

export function parseSink(raw: unknown): SinkBroadcast | null {
  if (!isRecord(raw)) return null;
  const from = asId(raw.from);
  const victimId = asId(raw.victimId);
  const killerId = asId(raw.killerId);
  const eventId = asId(raw.eventId);
  const round = asNum(raw.round, 1, 9999);
  if (!from || !victimId || !killerId || !eventId || round == null) return null;
  return { from, victimId, killerId, eventId, round };
}

export function parseRespawn(raw: unknown): RespawnBroadcast | null {
  if (!isRecord(raw)) return null;
  const from = asId(raw.from);
  const x = asNum(raw.x, -8000, 8000);
  const z = asNum(raw.z, -8000, 8000);
  const heading = asNum(raw.heading, -20, 20);
  const round = asNum(raw.round, 1, 9999);
  if (!from || x == null || z == null || heading == null || round == null) return null;
  return { from, x, z, heading, round };
}

export function parseEnemy(raw: unknown): EnemyBroadcast | null {
  if (!isRecord(raw) || !Array.isArray(raw.enemies)) return null;
  const from = asId(raw.from);
  const round = asNum(raw.round, 1, 9999);
  if (!from || round == null) return null;
  const enemies: EnemyStateMsg[] = [];
  for (const entry of raw.enemies.slice(0, 8)) {
    if (!isRecord(entry)) continue;
    const id = asNum(entry.id, 1, 32);
    const x = asNum(entry.x, -8000, 8000);
    const z = asNum(entry.z, -8000, 8000);
    const heading = asNum(entry.heading, -20, 20);
    const speed = asNum(entry.speed, -40, 40);
    const health = asNum(entry.health, 0, 100);
    if (id == null || x == null || z == null || heading == null || speed == null || health == null) continue;
    enemies.push({
      id,
      x,
      z,
      heading,
      speed,
      health,
      sinking: entry.sinking === true,
      sinkT: asNum(entry.sinkT, 0, 30) ?? 0,
    });
  }
  return { from, round, enemies };
}

function parseScores(raw: unknown): Record<string, number> {
  if (!isRecord(raw)) return {};
  const scores: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!asId(key)) continue;
    const n = asNum(value, 0, 99);
    if (n == null) continue;
    scores[key] = n;
  }
  return scores;
}

function parseSpawns(raw: unknown): SpawnPoint[] {
  if (!Array.isArray(raw)) return [];
  const spawns: SpawnPoint[] = [];
  for (const entry of raw.slice(0, 16)) {
    if (!isRecord(entry)) continue;
    const id = asId(entry.id);
    const x = asNum(entry.x, -8000, 8000);
    const z = asNum(entry.z, -8000, 8000);
    const heading = asNum(entry.heading, -20, 20);
    if (!id || x == null || z == null || heading == null) continue;
    spawns.push({ id, x, z, heading });
  }
  return spawns;
}

export function parseMatch(raw: unknown): MatchBroadcast | null {
  if (!isRecord(raw)) return null;
  const from = asId(raw.from);
  const round = asNum(raw.round, 1, 9999);
  const startsAt = asNum(raw.startsAt, 0, 4e12);
  const phase = raw.phase;
  if (!from || round == null || startsAt == null) return null;
  if (phase !== 'countdown' && phase !== 'playing' && phase !== 'ended' && phase !== 'lobby') return null;
  const winnerId = raw.winnerId == null ? null : asId(raw.winnerId);
  if (raw.winnerId != null && !winnerId) return null;
  return {
    from,
    phase,
    round,
    startsAt,
    scores: parseScores(raw.scores),
    winnerId,
    spawns: parseSpawns(raw.spawns),
  };
}
