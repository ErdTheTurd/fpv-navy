export const CHANNEL_PREFIX = 'fpv-navy:';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Uppercase letters and digits only, capped so channel names stay predictable. */
export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function generateRoomCode(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length]!;
  return out;
}

/** Returns `fpv-navy:CODE` or null. This is the only place channel names are formed. */
export function channelNameForRoom(raw: string): string | null {
  const room = normalizeRoomCode(raw);
  if (room.length < 3 || room.length > 8) return null;
  const name = `${CHANNEL_PREFIX}${room}`;
  if (!/^fpv-navy:[A-Z0-9]{3,8}$/.test(name)) return null;
  return name;
}

export function assertFleetChannel(name: string): void {
  if (!/^fpv-navy:[A-Z0-9]{3,8}$/.test(name)) {
    throw new Error('Refusing to join a channel outside the fpv-navy: prefix.');
  }
}

export function shareUrl(code: string): string {
  const url = new URL(location.href);
  url.searchParams.set('room', normalizeRoomCode(code));
  url.searchParams.delete('screenshot');
  return url.toString();
}
