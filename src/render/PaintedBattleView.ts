import type { CharacterConfig } from '../character/types';
import { hex } from '../palette';
import { drawEnemyShipSilhouette } from './drawShipSilhouette';
import { paintClouds, paintHorizonHaze, paintSeaBand } from './paintUtils';
import { drawBridgeOverlay } from './drawBridgeOverlay';

export interface ViewShip {
  x: number;
  z: number;
  sinking: boolean;
  sinkT: number;
}

export interface ViewShell {
  x: number;
  y: number;
  z: number;
}

export interface ViewSplash {
  x: number;
  z: number;
  age: number;
}

export interface PaintedViewState {
  playerX: number;
  playerZ: number;
  heading: number;
  lookYaw: number;
  lookPitch: number;
  ships: ViewShip[];
  shells: ViewShell[];
  splashes: ViewSplash[];
  time: number;
  recoil: number;
  muzzle: number;
  shakeX: number;
  shakeY: number;
  hitFlash: number;
}

/**
 * Full hand-painted 2D battle compositor.
 * Projects world XZ into a deck-view illustration.
 */
export class PaintedBattleView {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private skyCache: HTMLCanvasElement;
  private shipArt: HTMLCanvasElement;
  private character: CharacterConfig;
  private skySeed = 2;

  constructor(character: CharacterConfig) {
    this.character = character;
    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'display:block;width:100%;height:100%;';
    this.ctx = this.canvas.getContext('2d')!;

    this.skyCache = document.createElement('canvas');
    this.skyCache.width = 1280;
    this.skyCache.height = 480;
    paintClouds(this.skyCache.getContext('2d')!, 1280, 480, this.skySeed);

    this.shipArt = document.createElement('canvas');
    this.shipArt.width = 384;
    this.shipArt.height = 192;
    drawEnemyShipSilhouette(this.shipArt.getContext('2d')!, 384, 192);
  }

  resize(w: number, h: number): void {
    this.canvas.width = Math.max(2, Math.floor(w));
    this.canvas.height = Math.max(2, Math.floor(h));
  }

  render(state: PaintedViewState): void {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(state.shakeX, state.shakeY);

    // Horizon shifts with pitch
    const horizon = h * (0.42 + state.lookPitch * 0.35);

    // Sky
    ctx.drawImage(this.skyCache, 0, 0, w, Math.max(1, horizon + 20));
    paintHorizonHaze(ctx, w, horizon);

    // Sea band with brush waves
    const sea = document.createElement('canvas');
    sea.width = w;
    sea.height = Math.max(1, Math.floor(h - horizon));
    paintSeaBand(sea.getContext('2d')!, sea.width, sea.height, state.time);
    ctx.drawImage(sea, 0, horizon);

    // Soft fog near horizon
    ctx.fillStyle = 'rgba(230,215,184,0.25)';
    ctx.fillRect(0, horizon - 8, w, 24);

    // Project ships
    const yaw = state.heading + state.lookYaw;
    for (const ship of state.ships) {
      const dx = ship.x - state.playerX;
      const dz = ship.z - state.playerZ;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < 8 || dist > 320) continue;
      // Camera-relative angle
      const worldAng = Math.atan2(dx, dz);
      let rel = worldAng - yaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      if (Math.abs(rel) > 1.1) continue;

      const screenX = w * 0.5 + (rel / 1.0) * (w * 0.55);
      const scale = Math.max(0.15, Math.min(1.6, 90 / dist));
      const sink = ship.sinking ? ship.sinkT * 18 : 0;
      const screenY = horizon + 8 + scale * 10 + sink;
      const sw = 220 * scale;
      const sh = 110 * scale;
      ctx.globalAlpha = ship.sinking ? Math.max(0.2, 1 - ship.sinkT * 0.25) : 1;
      ctx.drawImage(this.shipArt, screenX - sw / 2, screenY - sh * 0.75, sw, sh);
      ctx.globalAlpha = 1;

      // Smoke from funnels
      if (!ship.sinking) {
        ctx.fillStyle = 'rgba(61,83,102,0.35)';
        for (let i = 0; i < 3; i++) {
          const sx = screenX + 10 * scale + i * 6;
          const sy = screenY - sh * 0.7 - i * 8 - Math.sin(state.time * 2 + i) * 3;
          ctx.beginPath();
          ctx.ellipse(sx, sy, 6 + i * 2, 4, -0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Shells
    ctx.fillStyle = hex('rust');
    for (const s of state.shells) {
      const dx = s.x - state.playerX;
      const dz = s.z - state.playerZ;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const worldAng = Math.atan2(dx, dz);
      let rel = worldAng - yaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      if (Math.abs(rel) > 1.2) continue;
      const sx = w * 0.5 + (rel / 1.0) * (w * 0.55);
      const sy = horizon - s.y * 4 - (1 - Math.min(1, dist / 120)) * 40;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hex('ink');
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Splashes
    for (const sp of state.splashes) {
      const dx = sp.x - state.playerX;
      const dz = sp.z - state.playerZ;
      const worldAng = Math.atan2(dx, dz);
      let rel = worldAng - yaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      if (Math.abs(rel) > 1.2) continue;
      const sx = w * 0.5 + (rel / 1.0) * (w * 0.55);
      const sy = horizon + 12;
      const age = sp.age;
      ctx.strokeStyle = hex('paper');
      ctx.globalAlpha = Math.max(0, 0.9 - age * 0.7);
      ctx.lineWidth = 2;
      for (let r = 0; r < 3; r++) {
        ctx.beginPath();
        ctx.ellipse(sx, sy, (12 + age * 40) * (1 + r * 0.4), (5 + age * 12) * (1 + r * 0.3), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Spray dots
      ctx.fillStyle = hex('paper');
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(
          sx + Math.cos(i) * age * 30,
          sy - 10 - age * 25 - i * 2,
          2,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Bridge overlay
    const bridge = document.createElement('canvas');
    bridge.width = w;
    bridge.height = h;
    drawBridgeOverlay(bridge.getContext('2d')!, w, h, this.character, {
      recoil: state.recoil,
      muzzle: state.muzzle,
    });
    ctx.drawImage(bridge, 0, 0);

    // Hit flash
    if (state.hitFlash > 0.02) {
      ctx.fillStyle = `rgba(140,74,50,${state.hitFlash * 0.35})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }
}