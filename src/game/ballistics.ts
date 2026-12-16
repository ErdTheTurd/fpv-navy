import type { Shell } from './types';

const GRAVITY = 18;
const MUZZLE_SPEED = 55;

export function fireShell(
  x: number,
  y: number,
  z: number,
  pitch: number,
  yaw: number,
  owner: 'player' | 'enemy',
): Shell {
  const cy = Math.cos(pitch);
  const vx = Math.sin(yaw) * cy * MUZZLE_SPEED;
  const vz = Math.cos(yaw) * cy * MUZZLE_SPEED;
  const vy = Math.sin(pitch) * MUZZLE_SPEED;
  return { x, y, z, vx, vy, vz, owner, alive: true, fuse: 6 };
}

export function tickShell(s: Shell, dt: number): void {
  if (!s.alive) return;
  s.fuse -= dt;
  s.vy -= GRAVITY * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.z += s.vz * dt;
  if (s.y < 0 || s.fuse <= 0) {
    s.alive = false;
    s.y = Math.max(0, s.y);
  }
}

export function shellSplashDamage(
  s: Shell,
  targetX: number,
  targetZ: number,
  radius = 8,
): number {
  if (s.y > 2) return 0;
  const dx = s.x - targetX;
  const dz = s.z - targetZ;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d > radius) return 0;
  const falloff = 1 - d / radius;
  return falloff * falloff;
}