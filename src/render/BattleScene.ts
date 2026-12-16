import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { CharacterConfig } from '../character/types';
import { drawCharacter } from '../character/CharacterDrawer';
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
import { PALETTE } from '../palette';
import { painterlyFragment, painterlyVertex } from '../shaders/painterly.glsl';
import { createOceanMaterial, createShipMesh } from './createShipMesh';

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
  private time = 0;
  private oceanTime = { value: 0 };

  private player: ShipState;
  private enemies: EnemyShip[] = [];
  private shells: Shell[] = [];
  private wave = 1;
  private maxWaves = 3;
  private lookYaw = 0;
  private lookPitch = 0;
  private gunPitch = -0.08;
  private fireCooldown = 0;
  private keys = new Set<string>();
  private pointerLocked = false;
  private sensitivity = 0.0022;
  private handsCanvas: HTMLCanvasElement;
  private handsTexture: THREE.CanvasTexture;
  private deckGroup: THREE.Group;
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

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(PALETTE.skyDawn);
    this.scene.fog = new THREE.Fog(PALETTE.seaMist, 80, 420);

    this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 800);
    this.scene.add(this.camera);

    const hemi = new THREE.HemisphereLight(PALETTE.skyDawn, PALETTE.deepSea, 0.9);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(PALETTE.foam, 0.65);
    sun.position.set(40, 80, 20);
    this.scene.add(sun);

    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(1200, 1200, 64, 64),
      createOceanMaterial(this.oceanTime),
    );
    ocean.rotation.x = -Math.PI / 2;
    this.scene.add(ocean);

    this.deckGroup = new THREE.Group();
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(14, 1.2, 0.4),
      new THREE.MeshLambertMaterial({ color: PALETTE.rope }),
    );
    rail.position.set(0, 3.5, -6);
    this.deckGroup.add(rail);
    this.scene.add(this.deckGroup);

    this.handsCanvas = document.createElement('canvas');
    this.handsCanvas.width = 512;
    this.handsCanvas.height = 256;
    const hctx = this.handsCanvas.getContext('2d')!;
    drawCharacter(hctx, character, 512, 256, 'hands');
    this.handsTexture = new THREE.CanvasTexture(this.handsCanvas);
    this.handsTexture.colorSpace = THREE.SRGBColorSpace;

    const handsPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1.6),
      new THREE.MeshBasicMaterial({ map: this.handsTexture, transparent: true, depthTest: false }),
    );
    handsPlane.position.set(0, -0.55, -1.1);
    handsPlane.renderOrder = 999;
    this.camera.add(handsPlane);

    const gunSight = new THREE.Mesh(
      new THREE.RingGeometry(0.02, 0.035, 16),
      new THREE.MeshBasicMaterial({ color: PALETTE.brass, transparent: true, opacity: 0.85 }),
    );
    gunSight.position.set(0, 0.02, -1.4);
    this.camera.add(gunSight);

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
    this.resize();
    window.addEventListener('resize', () => this.resize());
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
    const mx = this.player.x + f.x * 12;
    const mz = this.player.z + f.z * 12;
    this.shells.push(fireShell(mx, 4.5, mz, pitch, yaw, 'player'));
  }

  private spawnWave(): void {
    const count = 1 + this.wave;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const dist = 120 + this.wave * 25 + Math.random() * 30;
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
      const group = createShipMesh(true);
      group.position.set(state.x, 0, state.z);
      group.rotation.y = state.heading;
      this.scene.add(group);
      this.enemies.push({
        id: this.nextEnemyId++,
        state,
        aiCooldown: 0.5 + Math.random(),
        fireCooldown: 2 + Math.random() * 2,
        group,
      });
    }
  }

  private updateCamera(): void {
    this.deckGroup.position.set(this.player.x, 0, this.player.z);
    this.deckGroup.rotation.y = this.player.heading;

    const f = forward(this.player);
    const camHeight = 5.8 - (this.player.sinking ? this.player.sinkT * 0.5 : 0);
    this.camera.position.set(
      this.player.x + f.x * 2,
      camHeight,
      this.player.z + f.z * 2,
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.player.heading + this.lookYaw;
    this.camera.rotation.x = this.lookPitch;
  }

  private tickEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.state.sinking) {
        e.state.sinkT += dt;
        e.group.position.y = -e.state.sinkT * 2;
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
      e.group.position.set(e.state.x, 0, e.state.z);
      e.group.rotation.y = e.state.heading;

      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0 && d < 200 && !this.player.sinking) {
        e.fireCooldown = 2.8 + Math.random() * 2;
        const lead = 0.8;
        const tx = this.player.x + Math.sin(this.player.heading) * this.player.speed * lead;
        const tz = this.player.z + Math.cos(this.player.heading) * this.player.speed * lead;
        const aim = angleTo(e.state.x, e.state.z, tx, tz);
        const pitch = -0.05 - d * 0.00015;
        const f = forward(e.state);
        this.shells.push(
          fireShell(
            e.state.x + f.x * 10,
            4,
            e.state.z + f.z * 10,
            pitch,
            aim,
            'enemy',
          ),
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
        const splash = new THREE.Mesh(
          new THREE.SphereGeometry(2 + Math.random() * 3, 8, 8),
          new THREE.MeshBasicMaterial({
            color: PALETTE.foam,
            transparent: true,
            opacity: 0.6,
          }),
        );
        splash.position.set(s.x, 0.5, s.z);
        this.scene.add(splash);
        this.splashMeshes.push(splash);

        if (s.owner === 'player') {
          for (const e of this.enemies) {
            if (e.state.sinking) continue;
            const falloff = shellSplashDamage(s, e.state.x, e.state.z, 10);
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
      m.scale.multiplyScalar(1.03);
      (m.material as THREE.MeshBasicMaterial).opacity *= 0.92;
    }
    this.splashMeshes = this.splashMeshes.filter((m) => {
      if ((m.material as THREE.MeshBasicMaterial).opacity < 0.05) {
        this.scene.remove(m);
        return false;
      }
      return true;
    });
  }

  private tickPlayer(dt: number): void {
    if (this.keys.has('KeyW')) this.player.throttle = Math.min(1, this.player.throttle + dt);
    if (this.keys.has('KeyS')) this.player.throttle = Math.max(-0.3, this.player.throttle - dt * 1.2);
    if (!this.keys.has('KeyW') && !this.keys.has('KeyS')) {
      this.player.throttle *= 0.995;
    }
    if (this.keys.has('KeyA')) this.player.rudder = -1;
    else if (this.keys.has('KeyD')) this.player.rudder = 1;
    else this.player.rudder = 0;

    tickShip(this.player, dt);
    this.fireCooldown -= dt;
  }

  tick(dt: number): void {
    if (this.outcome !== 'playing' && this.player.sinking) {
      this.updateCamera();
      this.oceanTime.value = this.time;
      this.renderFrame();
      return;
    }

    if (this.outcome === 'playing') {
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
    }

    this.time += dt;
    this.oceanTime.value = this.time;
    this.updateCamera();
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