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
  /** Unset in solo play. Captains and hostiles are marked only in a fleet battle. */
  kind?: 'enemy' | 'captain';
  name?: string;
  heading?: number;
  health?: number;
  maxHealth?: number;
}

export interface ViewShell {
  x: number;
  y: number;
  z: number;
  tone?: 'player' | 'enemy';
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
    void document.fonts?.load('700 16px Cinzel');
    void document.fonts?.load("700 16px 'EB Garamond'");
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

    // Project ships. Solo enemies have no kind, so their draw path stays as it was.
    const yaw = state.heading + state.lookYaw;
    const fleet = state.ships.some((ship) => ship.kind === 'captain' || ship.kind === 'enemy');
    const drawShips = fleet
      ? [...state.ships].sort((a, b) => {
          const da = (a.x - state.playerX) ** 2 + (a.z - state.playerZ) ** 2;
          const db = (b.x - state.playerX) ** 2 + (b.z - state.playerZ) ** 2;
          return db - da;
        })
      : state.ships;
    for (const ship of drawShips) {
      const dx = ship.x - state.playerX;
      const dz = ship.z - state.playerZ;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const minDist = ship.kind === 'captain' ? 3 : 8;
      if (dist < minDist || dist > 320) continue;
      // Camera-relative angle
      const worldAng = Math.atan2(dx, dz);
      let rel = worldAng - yaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      if (Math.abs(rel) > 1.1) {
        if (ship.kind === 'captain' && ship.name) drawEdgeMarker(ctx, w, horizon, ship.name, rel, dist);
        continue;
      }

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

      if (ship.kind === 'captain') drawCaptainPlate(ctx, ship, screenX, screenY, scale, sh, state.playerX, state.playerZ);
      else if (ship.kind === 'enemy') drawHostileTag(ctx, screenX, screenY - sh * 0.82, scale);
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
      ctx.fillStyle = s.tone === 'enemy' ? hex('ink') : hex('rust');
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

function drawCaptainPlate(
  ctx: CanvasRenderingContext2D,
  ship: ViewShip,
  screenX: number,
  screenY: number,
  scale: number,
  sh: number,
  playerX: number,
  playerZ: number,
): void {
  const name = (ship.name || 'Captain').slice(0, 18);
  ctx.save();
  ctx.strokeStyle = hex('sea');
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(screenX, screenY + 6, 28 * scale + 10, 8 * scale + 3, 0, 0, Math.PI * 2);
  ctx.stroke();

  const mastX = screenX + 18 * scale;
  const mastY = screenY - sh * 0.72;
  ctx.fillStyle = hex('paper');
  ctx.strokeStyle = hex('rust');
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(mastX, mastY);
  ctx.lineTo(mastX + 18 * Math.max(scale, 0.45), mastY - 7 * Math.max(scale, 0.45));
  ctx.lineTo(mastX, mastY - 14 * Math.max(scale, 0.45));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.font = `700 ${Math.round(Math.max(13, 16 * scale))}px Cinzel, serif`;
  const width = ctx.measureText(name).width;
  const boxW = width + 14;
  const boxH = Math.max(18, 20 * scale);
  const boxX = screenX - boxW / 2;
  const boxY = screenY - sh * 0.78 - boxH - 8;
  ctx.fillStyle = hex('paper');
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2;
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeRect(boxX, boxY, boxW, boxH);
  ctx.fillStyle = hex('ink');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, screenX, boxY + boxH / 2);

  if (ship.maxHealth) {
    const pct = Math.max(0, Math.min(1, (ship.health ?? 0) / ship.maxHealth));
    ctx.fillStyle = hex('ink');
    ctx.fillRect(boxX, boxY + boxH + 2, boxW, 4);
    ctx.fillStyle = pct < 0.3 ? hex('rust') : hex('sea');
    ctx.fillRect(boxX, boxY + boxH + 2, boxW * pct, 4);
  }

  if (ship.heading != null) {
    const bowX = ship.x + Math.sin(ship.heading) * 18;
    const bowZ = ship.z + Math.cos(ship.heading) * 18;
    const dx = bowX - playerX;
    const dz = bowZ - playerZ;
    const worldAng = Math.atan2(dx, dz);
    const shipAng = Math.atan2(ship.x - playerX, ship.z - playerZ);
    let turn = worldAng - shipAng;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    ctx.strokeStyle = hex('sea');
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(screenX, screenY - 4);
    ctx.lineTo(screenX + turn * 70, screenY - sh * 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHostileTag(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  const tagW = Math.max(58, 74 * scale);
  const tagH = Math.max(14, 16 * scale);
  ctx.save();
  ctx.fillStyle = hex('rust');
  ctx.fillRect(x - tagW / 2, y, tagW, tagH);
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - tagW / 2, y, tagW, tagH);
  ctx.fillStyle = hex('paper');
  ctx.font = `700 ${Math.max(9, 11 * scale)}px Cinzel, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HOSTILE', x, y + tagH / 2);
  ctx.restore();
}

function drawEdgeMarker(
  ctx: CanvasRenderingContext2D,
  w: number,
  horizon: number,
  name: string,
  rel: number,
  dist: number,
): void {
  const x = rel > 0 ? w - 86 : 86;
  const y = horizon + 34;
  const label = name.slice(0, 18);
  ctx.save();
  ctx.font = '700 13px Cinzel, serif';
  const textW = ctx.measureText(label).width;
  const boxW = textW + 16;
  ctx.fillStyle = hex('paper');
  ctx.strokeStyle = hex('ink');
  ctx.lineWidth = 2;
  ctx.fillRect(x - boxW / 2, y - 12, boxW, 22);
  ctx.strokeRect(x - boxW / 2, y - 12, boxW, 22);
  ctx.fillStyle = hex('ink');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
  ctx.fillStyle = hex('sea');
  ctx.beginPath();
  if (rel > 0) {
    ctx.moveTo(x + boxW / 2 + 8, y);
    ctx.lineTo(x + boxW / 2, y - 6);
    ctx.lineTo(x + boxW / 2, y + 6);
  } else {
    ctx.moveTo(x - boxW / 2 - 8, y);
    ctx.lineTo(x - boxW / 2, y - 6);
    ctx.lineTo(x - boxW / 2, y + 6);
  }
  ctx.closePath();
  ctx.fill();
  ctx.font = "600 12px 'EB Garamond', serif";
  ctx.fillStyle = hex('steel');
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(dist)} yd`, x, y + 20);
  ctx.restore();
}