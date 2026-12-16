import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { CharacterConfig } from '../character/types';
import { SCREENSHOT_MODE } from '../config';
import {
  ENEMY_MAX_HP,
  PLAYER_MAX_HP,
  SHELL_DAMAGE_ENEMY,
  SHELL_DAMAGE_PLAYER,
  type EnemyShip,
  type Shell,
  type ShipState,
} from '../game/types';
import { fireShell, shellSplashDamage, tickShell } from '../game/ballistics';
import { angleTo, distXZ, forward, tickShip } from '../game/shipMath';
import { painterlyFragment, painterlyVertex } from '../shaders/painterly.glsl';
import { bridgeOverlayTexture } from './drawBridgeOverlay';
import { createPaintedOceanMaterial } from './paintedOcean';
import { createSkyDome, setSkyTime } from './paintedSky';
import { createEnemyShipVisual } from './createShipMesh';

export type BattleOutcome = 'playing' | 'won' | 'lost';

export interface BattleHud {
  playerHp: number;
  wave: number;
  enemiesLeft: number;
  portraitUrl: string;
}

export class BattleScene {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer;
  private skyMesh: THREE.Mesh;
  private time = 0;
  private oceanTime = { value: 0 };

  private player: ShipState;
  private enemies: EnemyShip[] = [];
  private shells: Shell[] = [];
  private shellMeshes = new Map<Shell, THREE.Mesh>();
  private wave = 1;
  private maxWaves = 3;
  private lookYaw = 0;
  private lookPitch = 0;
  private gunPitch = -0.08;
  private fireCooldown = 0;
  private keys = new Set<string>();
  private pointerLocked = false;
  private sensitivity = 0.0022;
  private bridgeTexture: THREE.CanvasTexture;
  private outcome: BattleOutcome = 'playing';
  private nextEnemyId = 1;
  private splashMeshes: THREE.Mesh[] = [];
  private onHud?: (h: BattleHud) => void;
  private portraitUrl: string;

  constructor(container: HTMLElement, character: CharacterConfig, portraitUrl: string) {
    this.portraitUrl = portraitUrl;

    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'display:block;width:100%;height:100%;';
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

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x9cb8c9, 100, 450);

    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 800);
    this.scene.add(this.camera);

    this.skyMesh = createSkyDome();
    this.scene.add(this.skyMesh);

    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(1200, 1200, 96, 96),
      createPaintedOceanMaterial(this.oceanTime),
    );
    ocean.rotation.x = -Math.PI / 2;
    this.scene.add(ocean);

    this.bridgeTexture = bridgeOverlayTexture(character);
    const bridge = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 1.35),
      new THREE.MeshBasicMaterial({
        map: this.bridgeTexture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    bridge.position.set(0, -0.08, -0.85);
    bridge.renderOrder = 1000;
    this.camera.add(bridge);

    const composer = new EffectComposer(this.renderer);
    composer.addPass(new RenderPass(this.scene, this.camera));
    const painterly = new ShaderPass(
      new THREE.ShaderMaterial({
        uniforms: {
          tDiffuse: { value: null },
          time: { value: 0 },
          resolution: { value: new THREE.Vector2() },
        },
        vertexShader: painterlyVertex,
        fragmentShader: painterlyFragment,
      }),
    );
    composer.addPass(painterly);
    this.composer = composer;

    this.bindInput();
    this.spawnWave();
    if (SCREENSHOT_MODE) this.setupScreenshotPose();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private setupScreenshotPose(): void {
    this.player.heading = 0;
    if (this.enemies[0]) {
      const e = this.enemies[0];
      e.state.x = this.player.x + 42;
      e.state.z = this.player.z + 48;
      e.group.position.set(e.state.x, 0, e.state.z);
    }
    const e = this.enemies[0]!;
    const aim = angleTo(this.player.x, this.player.z, e.state.x, e.state.z);
    this.lookYaw = aim - this.player.heading + 0.02;
    this.lookPitch = -0.04;
    const pitch = -0.06;
    const f = forward(this.player);
    this.shells.push(
      fireShell(this.player.x + f.x * 12, 4.5, this.player.z + f.z * 12, pitch, aim, 'player'),
    );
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
    this.sensitivity = v;
  }

  requestPointerLock(): void {
    this.canvas.requestPointerLock();
  }

  fireDeckGun(): void {
    this.tryFire();
  }

  private bindInput(): void {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'Space') {
        e.preventDefault();
        this.tryFire();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });
    this.canvas.addEventListener('mousemove', (e) => {
      if (!this.pointerLocked) return;
      this.lookYaw -= e.movementX * this.sensitivity;
      this.lookPitch -= e.movementY * this.sensitivity;
      this.lookPitch = Math.max(-0.35, Math.min(0.4, this.lookPitch));
    });
    this.canvas.addEventListener('mousedown', () => {
      if (!this.pointerLocked) this.requestPointerLock();
      else this.tryFire();
    });
  }

  private tryFire(): void {
    if (this.outcome !== 'playing' || this.fireCooldown > 0 || this.player.sinking) return;
    this.fireCooldown = 1.4;
    const yaw = this.player.heading + this.lookYaw;
    const pitch = this.gunPitch + this.lookPitch * 0.5;
    const f = forward(this.player);
    this.shells.push(fireShell(this.player.x + f.x * 12, 4.5, this.player.z + f.z * 12, pitch, yaw, 'player'));
  }

  private spawnWave(): void {
    const count = SCREENSHOT_MODE ? 1 : 1 + this.wave;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const dist = SCREENSHOT_MODE ? 95 : 120 + this.wave * 25 + Math.random() * 30;
      const state: ShipState = {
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
      };
      const group = createEnemyShipVisual();
      group.position.set(state.x, 3, state.z);
      group.rotation.y = state.heading;
      this.scene.add(group);
      this.enemies.push({
        id: this.nextEnemyId++,
        state,
        aiCooldown: 0.5,
        fireCooldown: 99,
        group,
      });
    }
  }

  private updateWorldPositions(): void {
    this.skyMesh.position.copy(this.camera.position);
    const f = forward(this.player);
    const camHeight = 6.2 - (this.player.sinking ? this.player.sinkT * 0.5 : 0);
    this.camera.position.set(this.player.x + f.x * 1.5, camHeight, this.player.z + f.z * 1.5);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.player.heading + this.lookYaw;
    this.camera.rotation.x = this.lookPitch;
  }

  private tickEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.state.sinking) {
        e.state.sinkT += dt;
        e.group.position.y = 3 - e.state.sinkT * 2.5;
        continue;
      }
      if (SCREENSHOT_MODE) {
        e.group.lookAt(this.camera.position.x, e.group.position.y, this.camera.position.z);
        continue;
      }
      const d = distXZ(e.state.x, e.state.z, this.player.x, this.player.z);
      const desired = angleTo(e.state.x, e.state.z, this.player.x, this.player.z);
      let diff = desired - e.state.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      e.state.rudder = Math.max(-1, Math.min(1, diff * 1.5));
      e.state.throttle = d > 80 ? 0.7 : d < 40 ? -0.2 : 0.4;
      tickShip(e.state, dt);
      e.group.position.set(e.state.x, 3, e.state.z);
      e.group.rotation.y = e.state.heading;

      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0 && d < 200 && !this.player.sinking) {
        e.fireCooldown = 2.8 + Math.random() * 2;
        const tx = this.player.x + Math.sin(this.player.heading) * this.player.speed * 0.8;
        const tz = this.player.z + Math.cos(this.player.heading) * this.player.speed * 0.8;
        const aim = angleTo(e.state.x, e.state.z, tx, tz);
        const f = forward(e.state);
        this.shells.push(
          fireShell(e.state.x + f.x * 10, 4, e.state.z + f.z * 10, -0.05 - d * 0.00015, aim, 'enemy'),
        );
      }

      const sprite = e.group.getObjectByName('silhouette') as THREE.Sprite | undefined;
      if (sprite) {
        const scale = Math.min(52, 28 + d * 0.12);
        sprite.scale.set(scale, scale * 0.5, 1);
      }
    }
    this.enemies = this.enemies.filter((e) => !(e.state.sinking && e.state.sinkT > 4));
  }

  private addSplash(s: Shell): void {
    for (let ring = 0; ring < 3; ring++) {
      const splash = new THREE.Mesh(
        new THREE.RingGeometry(0.5 + ring * 0.8, 1.2 + ring * 1.1, 24),
        new THREE.MeshBasicMaterial({
          color: ring === 0 ? 0xc8dde8 : 0x4a7c9b,
          transparent: true,
          opacity: 0.75 - ring * 0.15,
          side: THREE.DoubleSide,
        }),
      );
      splash.rotation.x = -Math.PI / 2;
      splash.position.set(s.x, 0.4 + ring * 0.1, s.z);
      this.scene.add(splash);
      this.splashMeshes.push(splash);
    }
  }

  private tickShells(dt: number): void {
    for (const s of this.shells) {
      if (!s.alive) continue;
      tickShell(s, dt);
      let mesh = this.shellMeshes.get(s);
      if (!mesh) {
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.35, 6, 6),
          new THREE.MeshBasicMaterial({ color: 0xb8860b }),
        );
        this.scene.add(mesh);
        this.shellMeshes.set(s, mesh);
      }
      mesh.position.set(s.x, s.y, s.z);

      if (!s.alive) {
        this.scene.remove(mesh);
        this.shellMeshes.delete(s);
        this.addSplash(s);

        if (s.owner === 'player') {
          for (const e of this.enemies) {
            if (e.state.sinking) continue;
            const falloff = shellSplashDamage(s, e.state.x, e.state.z, 12);
            if (falloff > 0) {
              e.state.health -= SHELL_DAMAGE_ENEMY * falloff;
              if (e.state.health <= 0 && !e.state.sinking) {
                e.state.sinking = true;
                e.state.health = 0;
              }
            }
          }
        } else {
          const falloff = shellSplashDamage(s, this.player.x, this.player.z, 9);
          if (falloff > 0 && !this.player.sinking) {
            this.player.health -= SHELL_DAMAGE_PLAYER * falloff;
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
    for (const m of this.splashMeshes) {
      m.scale.multiplyScalar(1.04);
      (m.material as THREE.MeshBasicMaterial).opacity *= 0.9;
    }
    this.splashMeshes = this.splashMeshes.filter((m) => {
      if ((m.material as THREE.MeshBasicMaterial).opacity < 0.04) {
        this.scene.remove(m);
        return false;
      }
      return true;
    });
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
    if (this.outcome !== 'playing' && this.player.sinking) {
      this.time += dt;
      setSkyTime(this.skyMesh, this.time);
      this.oceanTime.value = this.time;
      this.updateWorldPositions();
      this.renderFrame();
      return;
    }

    if (this.outcome === 'playing' && !SCREENSHOT_MODE) {
      this.tickPlayer(dt);
      this.tickEnemies(dt);
      this.tickShells(dt);
      const alive = this.enemies.filter((e) => !e.state.sinking);
      if (alive.length === 0) {
        if (this.wave >= this.maxWaves) this.outcome = 'won';
        else {
          this.wave++;
          this.spawnWave();
        }
      }
    } else if (SCREENSHOT_MODE) {
      this.tickEnemies(dt);
      this.tickShells(dt);
    }

    this.time += dt;
    setSkyTime(this.skyMesh, this.time);
    this.oceanTime.value = this.time;
    this.updateWorldPositions();
    this.onHud?.({
      playerHp: this.player.health,
      wave: this.wave,
      enemiesLeft: this.enemies.filter((e) => !e.state.sinking).length,
      portraitUrl: this.portraitUrl,
    });
    this.renderFrame();
  }

  private renderFrame(): void {
    const pass = this.composer.passes[1] as ShaderPass;
    const mat = pass.material as THREE.ShaderMaterial;
    mat.uniforms.time!.value = this.time;
    mat.uniforms.resolution!.value.set(this.canvas.width, this.canvas.height);
    this.composer.render();
  }

  resize(): void {
    const parent = this.canvas.parentElement;
    let w = parent?.clientWidth ?? 0;
    let h = parent?.clientHeight ?? 0;
    if (w < 2 || h < 2) {
      w = window.innerWidth;
      h = window.innerHeight;
    }
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.renderer.dispose();
    window.removeEventListener('resize', () => this.resize());
  }
}