export interface ShipState {
  x: number;
  z: number;
  heading: number;
  speed: number;
  throttle: number;
  rudder: number;
  health: number;
  maxHealth: number;
  sinking: boolean;
  sinkT: number;
}

export interface Shell {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  owner: 'player' | 'enemy';
  alive: boolean;
  fuse: number;
}

export const PLAYER_MAX_HP = 100;
export const ENEMY_MAX_HP = 60;
export const SHELL_DAMAGE_PLAYER = 12;
export const SHELL_DAMAGE_ENEMY = 25;