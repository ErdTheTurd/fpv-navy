import type { ShipState } from './types';

const MAX_SPEED = 14;
const ACCEL = 8;
const RUDDER_RATE = 1.1;
const DRAG = 0.985;

export function tickShip(state: ShipState, dt: number): void {
  if (state.sinking) {
    state.sinkT += dt;
    state.speed *= 0.98;
    return;
  }

  state.throttle = Math.max(-0.4, Math.min(1, state.throttle));
  state.rudder = Math.max(-1, Math.min(1, state.rudder));

  const targetSpeed = state.throttle * MAX_SPEED;
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * ACCEL);
  state.speed *= DRAG;

  state.heading += state.rudder * RUDDER_RATE * dt * (0.4 + Math.abs(state.speed) / MAX_SPEED);

  const dx = Math.sin(state.heading) * state.speed * dt;
  const dz = Math.cos(state.heading) * state.speed * dt;
  state.x += dx;
  state.z += dz;
}

export function forward(state: ShipState): { x: number; z: number } {
  return { x: Math.sin(state.heading), z: Math.cos(state.heading) };
}

export function distXZ(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return Math.sqrt(dx * dx + dz * dz);
}

export function angleTo(ax: number, az: number, bx: number, bz: number): number {
  return Math.atan2(bx - ax, bz - az);
}