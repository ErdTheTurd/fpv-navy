export interface FpvDebug {
  status?: string;
  room?: string;
  channel?: string;
  selfId?: string;
  players?: { id: string; name: string; ready: boolean; host: boolean }[];
  phase?: string;
  self?: { x: number; z: number; health: number; heading: number };
  remotes?: { id: string; name: string; x: number; z: number; health: number }[];
  enemies?: { id: number; x: number; z: number; health: number }[];
  lastFireFrom?: string | null;
  lastHit?: { from: string; victimId: string; damage: number } | null;
  scores?: Record<string, number>;
  shells?: number;
}

declare global {
  interface Window {
    __fpv?: FpvDebug;
  }
}

export function publishDebug(patch: Partial<FpvDebug>): void {
  if (!new URLSearchParams(location.search).has('netdebug')) return;
  window.__fpv = { ...window.__fpv, ...patch };
}
