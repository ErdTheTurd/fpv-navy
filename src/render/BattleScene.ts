import { sound } from '../audio/SoundBus';
import type { CharacterConfig } from '../character/types';
import { SCREENSHOT_MODE } from '../config';
import { juice } from '../feel/Juice';
import {
  ENEMY_MAX_HP,
  PLAYER_MAX_HP,
  SHELL_DAMAGE_ENEMY,
  SHELL_DAMAGE_PLAYER,
  type Shell,
  type ShipState,
} from '../game/types';
import { fireShell, shellSplashDamage, tickShell } from '../game/ballistics';
import { angleTo, distXZ, forward, tickShip } from '../game/shipMath';
import {
  PaintedBattleView,
  type ViewShell,
  type ViewShip,
  type ViewSplash,
} from './PaintedBattleView';

export type BattleOutcome = 'playing' | 'won' | 'lost';

export interface BattleHud {
  playerHp: number;
  wave: number;
  enemiesLeft: number;
  portraitUrl: string;
}

interface Enemy {
  id: number;
  state: ShipState;
  fireCooldown: number;
}

/** RedHot classic look: accumulate deltas, sens 0.0024, no acceleration. */
const LOOK_SENS = 0.0024;

export class BattleScene {
  readonly canvas: HTMLCanvasElement;
  private view: PaintedBattleView;
  private time = 0;
  private player: ShipState;
  private enemies: Enemy[] = [];
  private shells: Shell[] = [];
  private splashes: ViewSplash[] = [];
  private wave = 1;
  private maxWaves = 3;
  private lookYaw = 0;
  private lookPitch = 0;
  private gunPitch = -0.08;
  private fireCooldown = 0;
  private keys = new Set<string>();
  private pointerLocked = false;
  private mouseDx = 0;
  private mouseDy = 0;
  private sensMul = 1;
  private outcome: BattleOutcome = 'playing';
  private nextEnemyId = 1;
  private onHud?: (h: BattleHud) => void;
  private portraitUrl: string;
  private container: HTMLElement;

  private onKeyDown = (event: KeyboardEvent): void => {
    this.keys.add(event.code);
    if (event.code === 'Space') {
      event.preventDefault();
      this.tryFire();
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private onPointerLock = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  };

  private onMouseMove = (event: MouseEvent): void => {
    if (!this.pointerLocked) return;
    this.mouseDx += event.movementX || 0;
    this.mouseDy += event.movementY || 0;
  };

  private onMouseDown = (): void => {
    if (!this.pointerLocked) this.requestPointerLock();
    else this.tryFire();
  };

  private onResize = (): void => {
    this.resize();
  };

  constructor(container: HTMLElement, character: CharacterConfig, portraitUrl: string) {
    this.container = container;
    this.portraitUrl = portraitUrl;
    this.view = new PaintedBattleView(character);
    this.canvas = this.view.canvas;
    container.appendChild(this.canvas);

    this.player = {
      x: 0,
      z: 0,
      heading: 0,
      speed: 0,
      throttle: 0,
      rudder: 0,
      health: PLAYER_MAX_HP,
      maxHealth: PLAYER_MAX_HP,
      sinking: false,
      sinkT: 0,
    };

    this.bindInput();
    this.spawnWave();
    if (SCREENSHOT_MODE) this.setupScreenshotPose();
    this.resize();
    window.addEventListener('resize', this.onResize);
    void sound.resume();
    sound.setAmbience(true);
  }

  private setupScreenshotPose(): void {
    if (!this.enemies[0]) return;
    const e = this.enemies[0];
    e.state.x = 32;
    e.state.z = 48;
    const aim = angleTo(0, 0, e.state.x, e.state.z);
    this.lookYaw = aim;
    this.lookPitch = -0.04;
    this.shells.push(fireShell(8, 5, 10, -0.1, aim, 'player'));
    // Pre-seed a splash near the ship for the capture frame
    this.splashes.push({ x: e.state.x - 4, z: e.state.z - 2, age: 0.15 });
  }

  setHudCallback(cb: (h: BattleHud) => void): void {
    this.onHud = cb;
  }

  getOutcome(): BattleOutcome {
    return this.outcome;
  }

  getWave(): number {
    return this.wave;
  }

  setSensitivity(v: number): void {
    this.sensMul = v;
  }

  requestPointerLock(): void {
    this.canvas.requestPointerLock();
  }

  private bindInput(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('pointerlockchange', this.onPointerLock);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
  }

  private applyLook(): void {
    const dx = this.mouseDx;
    const dy = this.mouseDy;
    this.mouseDx = 0;
    this.mouseDy = 0;
    const sens = LOOK_SENS * this.sensMul;
    this.lookYaw -= dx * sens;
    this.lookPitch -= dy * sens;
    this.lookPitch = Math.max(-0.5, Math.min(0.85, this.lookPitch));
  }

  private tryFire(): void {
    if (this.outcome !== 'playing' || this.fireCooldown > 0 || this.player.sinking) return;
    this.fireCooldown = 1.35;
    juice.recoil();
    juice.muzzleFlash();
    void sound.resume();
    sound.playGun();
    const yaw = this.player.heading + this.lookYaw;
    const pitch = this.gunPitch + this.lookPitch * 0.5 - juice.recoilPitch * 0.2;
    const f = forward(this.player);
    this.shells.push(
      fireShell(this.player.x + f.x * 10, 5, this.player.z + f.z * 10, pitch, yaw, 'player'),
    );
  }

  private spawnWave(): void {
    const count = SCREENSHOT_MODE ? 1 : 1 + this.wave;
    for (let i = 0; i < count; i++) {
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4;
      const dist = SCREENSHOT_MODE ? 55 : 100 + this.wave * 18 + Math.random() * 20;
      this.enemies.push({
        id: this.nextEnemyId++,
        state: {
          x: this.player.x + Math.sin(angle) * dist,
          z: this.player.z + Math.cos(angle) * dist,
          heading: angle + Math.PI,
          speed: 4,
          throttle: 0.5,
          rudder: 0,
          health: ENEMY_MAX_HP,
          maxHealth: ENEMY_MAX_HP,
          sinking: false,
          sinkT: 0,
        },
        fireCooldown: SCREENSHOT_MODE ? 99 : 2 + Math.random() * 2,
      });
    }
  }

  private tickEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.state.sinking) {
        e.state.sinkT += dt;
        continue;
      }
      if (SCREENSHOT_MODE) continue;
      const d = distXZ(e.state.x, e.state.z, this.player.x, this.player.z);
      const desired = angleTo(e.state.x, e.state.z, this.player.x, this.player.z);
      let diff = desired - e.state.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      e.state.rudder = Math.max(-1, Math.min(1, diff * 1.5));
      e.state.throttle = d > 80 ? 0.7 : d < 40 ? -0.2 : 0.4;
      tickShip(e.state, dt);

      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0 && d < 200 && !this.player.sinking) {
        e.fireCooldown = 2.8 + Math.random() * 2;
        const aim = angleTo(e.state.x, e.state.z, this.player.x, this.player.z);
        const f = forward(e.state);
        this.shells.push(
          fireShell(e.state.x + f.x * 10, 4, e.state.z + f.z * 10, -0.05 - d * 0.00015, aim, 'enemy'),
        );
      }
    }
    this.enemies = this.enemies.filter((e) => !(e.state.sinking && e.state.sinkT > 4));
  }

  private tickShells(dt: number): void {
    for (const s of this.shells) {
      if (!s.alive) continue;
      tickShell(s, dt);
      if (!s.alive) {
        this.splashes.push({ x: s.x, z: s.z, age: 0 });
        sound.playSplash();

        if (s.owner === 'player') {
          for (const e of this.enemies) {
            if (e.state.sinking) continue;
            const falloff = shellSplashDamage(s, e.state.x, e.state.z, 14);
            if (falloff > 0) {
              e.state.health -= SHELL_DAMAGE_ENEMY * falloff;
              juice.hitFlash();
              sound.playHit();
              if (e.state.health <= 0) {
                e.state.sinking = true;
                e.state.health = 0;
              }
            }
          }
        } else {
          const falloff = shellSplashDamage(s, this.player.x, this.player.z, 10);
          if (falloff > 0 && !this.player.sinking) {
            this.player.health -= SHELL_DAMAGE_PLAYER * falloff;
            juice.hitFlash();
            sound.playHit();
            if (this.player.health <= 0) {
              this.player.health = 0;
              this.player.sinking = true;
              this.outcome = 'lost';
            }
          }
        }
      }
    }
    this.shells = this.shells.filter((s) => s.alive);
    for (const sp of this.splashes) sp.age += dt;
    this.splashes = this.splashes.filter((sp) => sp.age < 1.4);
  }

  private tickPlayer(dt: number): void {
    if (this.keys.has('KeyW')) this.player.throttle = Math.min(1, this.player.throttle + dt);
    if (this.keys.has('KeyS')) this.player.throttle = Math.max(-0.3, this.player.throttle - dt * 1.2);
    if (!this.keys.has('KeyW') && !this.keys.has('KeyS')) this.player.throttle *= 0.995;
    if (this.keys.has('KeyA')) this.player.rudder = -1;
    else if (this.keys.has('KeyD')) this.player.rudder = 1;
    else this.player.rudder = 0;
    tickShip(this.player, dt);
    this.fireCooldown -= dt;
  }

  tick(dt: number): void {
    this.applyLook();
    juice.tick(dt);

    if (this.outcome === 'playing' && !SCREENSHOT_MODE) {
      this.tickPlayer(dt);
      this.tickEnemies(dt);
      this.tickShells(dt);
      if (this.enemies.filter((e) => !e.state.sinking).length === 0) {
        if (this.wave >= this.maxWaves) this.outcome = 'won';
        else {
          this.wave++;
          this.spawnWave();
        }
      }
    } else if (SCREENSHOT_MODE) {
      this.tickShells(dt);
      // Keep splash alive for capture
      if (this.splashes.length === 0 && this.enemies[0]) {
        this.splashes.push({
          x: this.enemies[0].state.x - 3,
          z: this.enemies[0].state.z - 1,
          age: 0.2,
        });
      }
    } else if (this.player.sinking) {
      this.tickEnemies(dt);
    }

    this.time += dt;

    const ships: ViewShip[] = this.enemies.map((e) => ({
      x: e.state.x,
      z: e.state.z,
      sinking: e.state.sinking,
      sinkT: e.state.sinkT,
    }));
    const shells: ViewShell[] = this.shells.map((s) => ({ x: s.x, y: s.y, z: s.z }));

    this.view.render({
      playerX: this.player.x,
      playerZ: this.player.z,
      heading: this.player.heading,
      lookYaw: this.lookYaw,
      lookPitch: this.lookPitch,
      ships,
      shells,
      splashes: this.splashes,
      time: this.time,
      recoil: juice.recoilPitch,
      muzzle: juice.flashAlpha,
      shakeX: juice.shakeX,
      shakeY: juice.shakeY,
      hitFlash: juice.hitFlashAlpha,
    });

    this.onHud?.({
      playerHp: this.player.health,
      wave: this.wave,
      enemiesLeft: this.enemies.filter((e) => !e.state.sinking).length,
      portraitUrl: this.portraitUrl,
    });
  }

  resize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.view.resize(w, h);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('pointerlockchange', this.onPointerLock);
    window.removeEventListener('resize', this.onResize);
    sound.setAmbience(false);
    this.canvas.remove();
  }
}