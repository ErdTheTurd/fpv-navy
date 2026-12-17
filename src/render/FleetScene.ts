import { sound } from '../audio/SoundBus';
import type { CharacterConfig } from '../character/types';
import { juice } from '../feel/Juice';
import { fireShell, shellSplashDamage, tickShell } from '../game/ballistics';
import { angleTo, distXZ, forward, tickShip } from '../game/shipMath';
import {
  ENEMY_MAX_HP,
  PLAYER_MAX_HP,
  SHELL_DAMAGE_ENEMY,
  SHELL_DAMAGE_PLAYER,
  type Shell,
  type ShipState,
} from '../game/types';
import { publishDebug } from '../net/debug';
import type { RoomSession } from '../net/RoomSession';
import {
  RESPAWN_SECONDS,
  SCORE_TO_WIN,
  type EnemyBroadcast,
  type FireBroadcast,
  type HitBroadcast,
  type MatchBroadcast,
  type RespawnBroadcast,
  type ShipBroadcast,
  type SinkBroadcast,
  type SpawnPoint,
} from '../net/protocol';
import {
  PaintedBattleView,
  type ViewShell,
  type ViewShip,
  type ViewSplash,
} from './PaintedBattleView';

const LOOK_SENS = 0.0024;

interface Enemy {
  id: number;
  state: ShipState;
  fireCooldown: number;
}

interface Snap {
  t: number;
  x: number;
  z: number;
  heading: number;
  speed: number;
  health: number;
  sinking: boolean;
  sinkT: number;
}

interface RemoteShip {
  id: string;
  name: string;
  snapshots: Snap[];
  render: Snap;
}

interface LiveShell extends Shell {
  id: string;
  shooterId: string;
  authoritative: boolean;
  round: number;
}

export interface FleetScoreRow {
  id: string;
  name: string;
  score: number;
  hp: number;
  sinking: boolean;
  self: boolean;
}

export interface FleetHud {
  playerHp: number;
  phase: 'countdown' | 'playing' | 'ended';
  countdown: number;
  respawnIn: number;
  rows: FleetScoreRow[];
  hostileLeft: number;
  winnerId: string | null;
  portraitUrl: string;
  roomCode: string;
}

/**
 * Head-to-head battle on the same sea as solo play.
 * Each captain is authoritative for their own hull. Hostile sails belong to the admiral.
 * Splash damage lands on this client when a shell reaches the local ship.
 */
export class FleetScene {
  readonly canvas: HTMLCanvasElement;
  private view: PaintedBattleView;
  private session: RoomSession;
  private character: CharacterConfig;
  private portraitUrl: string;
  private unsub: (() => void) | null = null;
  private player: ShipState;
  private remotes = new Map<string, RemoteShip>();
  private names = new Map<string, string>();
  private enemies: Enemy[] = [];
  private shells: LiveShell[] = [];
  private splashes: ViewSplash[] = [];
  private spawns: SpawnPoint[] = [];
  private spawnIds = new Set<string>();
  private scores: Record<string, number> = {};
  private round: number;
  private startsAt: number;
  private phase: 'countdown' | 'playing' | 'ended' = 'countdown';
  private winnerId: string | null = null;
  private lookYaw = 0;
  private lookPitch = 0;
  private gunPitch = -0.08;
  private fireCooldown = 0;
  private keys = new Set<string>();
  private pointerLocked = false;
  private mouseDx = 0;
  private mouseDy = 0;
  private sensMul = 1;
  private time = 0;
  private sendAcc = 0;
  private enemyAcc = 0;
  private beaconAcc = 0;
  private aloneFor = 0;
  private guard = 0;
  private respawnIn = 0;
  private shellSeq = 1;
  private sinkSeq = 1;
  private aiReady = false;
  private knownShells = new Set<string>();
  private seenHits = new Set<string>();
  private scored = new Set<string>();
  private lastAttacker = 'tide';
  private lastFireFrom: string | null = null;
  private lastHit: { from: string; victimId: string; damage: number } | null = null;
  private onHud?: (hud: FleetHud) => void;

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

  constructor(
    container: HTMLElement,
    character: CharacterConfig,
    portraitUrl: string,
    session: RoomSession,
    match: MatchBroadcast,
  ) {
    this.session = session;
    this.character = character;
    this.portraitUrl = portraitUrl;
    this.round = match.round;
    this.startsAt = match.startsAt;
    this.phase = match.phase === 'playing' ? 'playing' : 'countdown';
    this.spawns = match.spawns;
    this.view = new PaintedBattleView(character);
    this.canvas = this.view.canvas;
    container.appendChild(this.canvas);

    const mine = match.spawns.find((spawn) => spawn.id === session.selfId);
    this.player = {
      x: mine?.x ?? 0,
      z: mine?.z ?? 0,
      heading: mine?.heading ?? 0,
      speed: 0,
      throttle: 0,
      rudder: 0,
      health: PLAYER_MAX_HP,
      maxHealth: PLAYER_MAX_HP,
      sinking: false,
      sinkT: 0,
    };

    for (const spawn of match.spawns) {
      this.spawnIds.add(spawn.id);
      this.scores[spawn.id] = match.scores[spawn.id] ?? 0;
    }
    this.syncPresence(session.getPlayers());
    for (const spawn of match.spawns) {
      if (spawn.id === session.selfId) continue;
      this.ensureRemote(spawn.id, this.names.get(spawn.id) ?? 'Captain', spawn.x, spawn.z, spawn.heading);
    }

    this.unsub = session.subscribe((event) => this.onNet(event));
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('pointerlockchange', this.onPointerLock);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('resize', this.onResize);
    this.resize();
    void sound.resume();
    sound.setAmbience(true);
  }

  setHudCallback(cb: (hud: FleetHud) => void): void {
    this.onHud = cb;
  }

  setSensitivity(value: number): void {
    this.sensMul = value;
  }

  requestPointerLock(): void {
    this.canvas.requestPointerLock();
  }

  getPhase(): 'countdown' | 'playing' | 'ended' {
    return this.phase;
  }

  getCountdown(): number {
    if (this.phase !== 'countdown') return 0;
    return Math.max(0, (this.startsAt - Date.now()) / 1000);
  }

  getRespawnIn(): number {
    return this.player.sinking && this.phase === 'playing' ? Math.max(0, this.respawnIn) : 0;
  }

  getWinnerId(): string | null {
    return this.winnerId;
  }

  getRound(): number {
    return this.round;
  }

  getScoreboard(): FleetScoreRow[] {
    const rows: FleetScoreRow[] = [];
    for (const id of this.spawnIds) {
      const self = id === this.session.selfId;
      const remote = this.remotes.get(id);
      rows.push({
        id,
        name: self ? this.character.name : remote?.name || this.names.get(id) || 'Captain',
        score: this.scores[id] ?? 0,
        hp: self ? this.player.health : (remote?.render.health ?? PLAYER_MAX_HP),
        sinking: self ? this.player.sinking : (remote?.render.sinking ?? false),
        self,
      });
    }
    return rows;
  }

  tick(dt: number): void {
    this.applyLook();
    juice.tick(dt);
    if (this.guard > 0) this.guard -= dt;
    if (this.phase === 'countdown' && Date.now() >= this.startsAt) this.phase = 'playing';

    const sailing = this.phase === 'playing' && !this.player.sinking;
    if (sailing) {
      if (this.keys.has('KeyW')) this.player.throttle = Math.min(1, this.player.throttle + dt);
      if (this.keys.has('KeyS')) this.player.throttle = Math.max(-0.3, this.player.throttle - dt * 1.2);
      if (!this.keys.has('KeyW') && !this.keys.has('KeyS')) this.player.throttle *= 0.995;
      if (this.keys.has('KeyA')) this.player.rudder = -1;
      else if (this.keys.has('KeyD')) this.player.rudder = 1;
      else this.player.rudder = 0;
    } else {
      this.player.throttle = 0;
      this.player.rudder = 0;
    }
    tickShip(this.player, dt);
    this.fireCooldown -= dt;

    if (this.player.sinking && this.phase === 'playing') {
      this.respawnIn -= dt;
      if (this.respawnIn <= 0) this.respawn();
    }

    this.tickHostiles(dt);
    this.tickShells(dt);
    this.sampleRemotes();
    this.tickForfeit(dt);
    this.tickBroadcast(dt);
    this.time += dt;
    this.render();
    this.publishDebugState();
    this.onHud?.(this.hud());
  }

  resize(): void {
    const parent = this.canvas.parentElement;
    const w = parent?.clientWidth || window.innerWidth;
    const h = parent?.clientHeight || window.innerHeight;
    this.view.resize(w, h);
  }

  dispose(): void {
    this.unsub?.();
    this.unsub = null;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('pointerlockchange', this.onPointerLock);
    window.removeEventListener('resize', this.onResize);
    sound.setAmbience(false);
    this.canvas.remove();
  }

  private onNet(event: { type: string; msg?: unknown; players?: { id: string; name: string }[] }): void {
    if (event.type === 'presence' && event.players) {
      this.syncPresence(event.players as Parameters<FleetScene['syncPresence']>[0]);
      return;
    }
    if (event.type === 'ship') this.onShip(event.msg as ShipBroadcast);
    else if (event.type === 'fire') this.onFire(event.msg as FireBroadcast);
    else if (event.type === 'hit') this.onHit(event.msg as HitBroadcast);
    else if (event.type === 'sink') this.onSink(event.msg as SinkBroadcast);
    else if (event.type === 'enemy') this.onEnemy(event.msg as EnemyBroadcast);
    else if (event.type === 'respawn') this.onRespawn(event.msg as RespawnBroadcast);
    else if (event.type === 'match') this.onMatch(event.msg as MatchBroadcast);
  }

  private syncPresence(players: { id: string; name: string }[]): void {
    const ids = new Set<string>();
    this.names.clear();
    for (const player of players) {
      ids.add(player.id);
      this.names.set(player.id, player.name);
      const remote = this.remotes.get(player.id);
      if (remote) remote.name = player.name;
    }
    for (const id of [...this.remotes.keys()]) {
      if (!ids.has(id)) this.remotes.delete(id);
    }
  }

  private onShip(msg: ShipBroadcast): void {
    if (msg.round !== this.round || msg.from === this.session.selfId) return;
    const remote = this.ensureRemote(msg.from, this.names.get(msg.from) ?? 'Captain', msg.x, msg.z, msg.heading);
    if (!remote) return;
    remote.snapshots.push({
      t: performance.now(),
      x: msg.x,
      z: msg.z,
      heading: msg.heading,
      speed: msg.speed,
      health: msg.health,
      sinking: msg.sinking,
      sinkT: msg.sinkT,
    });
    if (remote.snapshots.length > 8) remote.snapshots.shift();
    remote.render.health = msg.health;
    remote.render.sinking = msg.sinking;
    remote.render.sinkT = msg.sinking ? Math.max(remote.render.sinkT, msg.sinkT) : 0;
    remote.render.speed = msg.speed;
  }

  private onFire(msg: FireBroadcast): void {
    if (msg.from === this.session.selfId || msg.round !== this.round) return;
    if (msg.owner === 'enemy' && (msg.from !== this.session.hostId() || !msg.shooterId.startsWith('ai:'))) return;
    this.lastFireFrom = msg.from;
    const shell = this.makeShell({
      id: msg.shellId,
      shooterId: msg.shooterId,
      authoritative: false,
      owner: msg.owner,
      x: msg.x,
      y: msg.y,
      z: msg.z,
      pitch: msg.pitch,
      yaw: msg.yaw,
    });
    this.pushShell(shell, 0.12);
  }

  private onHit(msg: HitBroadcast): void {
    if (msg.round !== this.round || this.phase !== 'playing') return;
    const key = `${msg.shellId}|${msg.victimId}`;
    if (this.seenHits.has(key)) return;
    this.seenHits.add(key);
    if (!this.session.isHost() || !msg.victimId.startsWith('ai:')) return;
    const enemy = this.enemies.find((entry) => entry.id === Number(msg.victimId.slice(3)));
    if (!enemy || enemy.state.sinking) return;
    if (distXZ(msg.x, msg.z, enemy.state.x, enemy.state.z) > 42) return;
    this.damageEnemy(enemy, msg.damage);
    this.lastHit = { from: msg.from, victimId: msg.victimId, damage: msg.damage };
  }

  private onSink(msg: SinkBroadcast): void {
    if (msg.victimId !== this.session.selfId) {
      const remote = this.remotes.get(msg.victimId);
      if (remote) {
        remote.render.sinking = true;
        remote.render.health = 0;
      }
    }
    this.noteSink(msg);
  }

  private onEnemy(msg: EnemyBroadcast): void {
    if (msg.round !== this.round || this.session.isHost() || msg.from !== this.session.hostId()) return;
    this.enemies = msg.enemies.map((enemy) => ({
      id: enemy.id,
      fireCooldown: 99,
      state: {
        x: enemy.x,
        z: enemy.z,
        heading: enemy.heading,
        speed: enemy.speed,
        throttle: 0,
        rudder: 0,
        health: enemy.health,
        maxHealth: ENEMY_MAX_HP,
        sinking: enemy.sinking,
        sinkT: enemy.sinkT,
      },
    }));
  }

  private onRespawn(msg: RespawnBroadcast): void {
    if (msg.round !== this.round || msg.from === this.session.selfId) return;
    const remote = this.ensureRemote(msg.from, this.names.get(msg.from) ?? 'Captain', msg.x, msg.z, msg.heading);
    if (!remote) return;
    const snap: Snap = {
      t: performance.now(),
      x: msg.x,
      z: msg.z,
      heading: msg.heading,
      speed: 0,
      health: PLAYER_MAX_HP,
      sinking: false,
      sinkT: 0,
    };
    remote.snapshots = [snap];
    remote.render = { ...snap };
  }

  private onMatch(msg: MatchBroadcast): void {
    if (msg.round !== this.round) return;
    if (msg.phase === 'playing' || msg.phase === 'ended') {
      for (const [id, score] of Object.entries(msg.scores)) {
        if (!this.spawnIds.has(id)) continue;
        this.scores[id] = Math.max(this.scores[id] ?? 0, score);
      }
    }
    if (msg.phase === 'ended') this.finish(msg.winnerId, false);
    else if (msg.phase === 'playing') this.maybeFinish();
  }

  private tryFire(): void {
    if (this.phase !== 'playing' || this.fireCooldown > 0 || this.player.sinking) return;
    this.fireCooldown = 1.35;
    juice.recoil();
    juice.muzzleFlash();
    void sound.resume();
    sound.playGun();
    const yaw = this.player.heading + this.lookYaw;
    const pitch = this.gunPitch + this.lookPitch * 0.5 - juice.recoilPitch * 0.2;
    const aim = forward(this.player);
    const shellId = `${this.session.selfId}:${this.shellSeq++}`;
    const x = this.player.x + aim.x * 10;
    const z = this.player.z + aim.z * 10;
    this.pushShell(
      this.makeShell({
        id: shellId,
        shooterId: this.session.selfId,
        authoritative: true,
        owner: 'player',
        x,
        y: 5,
        z,
        pitch,
        yaw,
      }),
      0,
    );
    this.session.sendFire({
      from: this.session.selfId,
      shooterId: this.session.selfId,
      shellId,
      round: this.round,
      x,
      y: 5,
      z,
      pitch,
      yaw,
      owner: 'player',
    });
  }

  private tickHostiles(dt: number): void {
    const host = this.session.isHost();
    if (this.phase === 'playing' && host) {
      if (!this.aiReady) {
        this.aiReady = true;
        if (this.enemies.length === 0) this.spawnAi();
      }
      this.simulateAi(dt);
      this.enemyAcc += dt;
      if (this.enemyAcc >= 0.15) {
        this.enemyAcc = 0;
        this.session.sendEnemy({
          from: this.session.selfId,
          round: this.round,
          enemies: this.enemies.map((enemy) => ({
            id: enemy.id,
            x: enemy.state.x,
            z: enemy.state.z,
            heading: enemy.state.heading,
            speed: enemy.state.speed,
            health: enemy.state.health,
            sinking: enemy.state.sinking,
            sinkT: enemy.state.sinkT,
          })),
        });
      }
      return;
    }
    if (!host) this.aiReady = false;
    for (const enemy of this.enemies) {
      if (enemy.state.sinking) enemy.state.sinkT += dt;
    }
  }

  private spawnAi(): void {
    this.enemies = [0, 1].map((index) => {
      const angle = index * Math.PI + 0.7;
      return {
        id: index + 1,
        fireCooldown: 1.4 + index,
        state: {
          x: Math.sin(angle) * 155,
          z: Math.cos(angle) * 155,
          heading: angle + Math.PI,
          speed: 4,
          throttle: 0.45,
          rudder: 0,
          health: ENEMY_MAX_HP,
          maxHealth: ENEMY_MAX_HP,
          sinking: false,
          sinkT: 0,
        },
      };
    });
  }

  private simulateAi(dt: number): void {
    for (const enemy of this.enemies) {
      if (enemy.state.sinking) {
        enemy.state.sinkT += dt;
        if (enemy.state.sinkT > 6) this.refloat(enemy);
        continue;
      }
      const target = this.nearestHuman(enemy.state.x, enemy.state.z);
      if (!target) continue;
      const distance = distXZ(enemy.state.x, enemy.state.z, target.x, target.z);
      const desired = angleTo(enemy.state.x, enemy.state.z, target.x, target.z);
      let diff = desired - enemy.state.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      enemy.state.rudder = Math.max(-1, Math.min(1, diff * 1.5));
      enemy.state.throttle = distance > 90 ? 0.7 : distance < 42 ? -0.15 : 0.4;
      tickShip(enemy.state, dt);
      enemy.fireCooldown -= dt;
      if (enemy.fireCooldown <= 0 && distance < 200) {
        enemy.fireCooldown = 2.8 + Math.random();
        this.fireAi(enemy, target, distance);
      }
    }
  }

  private refloat(enemy: Enemy): void {
    const angle = Math.random() * Math.PI * 2;
    enemy.state.sinking = false;
    enemy.state.sinkT = 0;
    enemy.state.health = ENEMY_MAX_HP;
    enemy.state.speed = 4;
    enemy.state.x = Math.sin(angle) * 160;
    enemy.state.z = Math.cos(angle) * 160;
    enemy.state.heading = angle + Math.PI;
    enemy.fireCooldown = 2;
  }

  private nearestHuman(x: number, z: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let bestDistance = Infinity;
    const consider = (px: number, pz: number, sinking: boolean) => {
      if (sinking) return;
      const distance = distXZ(x, z, px, pz);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { x: px, z: pz };
      }
    };
    consider(this.player.x, this.player.z, this.player.sinking);
    for (const remote of this.remotes.values()) {
      consider(remote.render.x, remote.render.z, remote.render.sinking);
    }
    return best;
  }

  private fireAi(enemy: Enemy, target: { x: number; z: number }, distance: number): void {
    const aim = angleTo(enemy.state.x, enemy.state.z, target.x, target.z);
    const nose = forward(enemy.state);
    const x = enemy.state.x + nose.x * 10;
    const z = enemy.state.z + nose.z * 10;
    const pitch = -0.05 - distance * 0.00015;
    const shooterId = `ai:${enemy.id}`;
    const shellId = `${this.session.selfId}:ai:${enemy.id}:${this.shellSeq++}`;
    this.pushShell(
      this.makeShell({
        id: shellId,
        shooterId,
        authoritative: true,
        owner: 'enemy',
        x,
        y: 4,
        z,
        pitch,
        yaw: aim,
      }),
      0,
    );
    this.session.sendFire({
      from: this.session.selfId,
      shooterId,
      shellId,
      round: this.round,
      x,
      y: 4,
      z,
      pitch,
      yaw: aim,
      owner: 'enemy',
    });
  }

  private tickShells(dt: number): void {
    for (const shell of this.shells) {
      if (!shell.alive) continue;
      tickShell(shell, dt);
      if (!shell.alive) this.onShellImpact(shell);
    }
    this.shells = this.shells.filter((shell) => shell.alive);
    for (const splash of this.splashes) splash.age += dt;
    this.splashes = this.splashes.filter((splash) => splash.age < 1.4);
  }

  private onShellImpact(shell: LiveShell): void {
    this.splashes.push({ x: shell.x, z: shell.z, age: 0 });
    sound.playSplash();
    if (this.phase !== 'playing' || shell.round !== this.round) return;
    if (shell.authoritative && !shell.shooterId.startsWith('ai:')) this.resolveAiHits(shell);
    if (shell.shooterId !== this.session.selfId) this.splashOnSelf(shell);
  }

  private resolveAiHits(shell: LiveShell): void {
    for (const enemy of this.enemies) {
      if (enemy.state.sinking) continue;
      const falloff = shellSplashDamage(shell, enemy.state.x, enemy.state.z, 14);
      if (falloff <= 0) continue;
      const damage = Math.round(SHELL_DAMAGE_ENEMY * falloff * 10) / 10;
      if (this.session.isHost()) this.damageEnemy(enemy, damage);
      else {
        this.session.sendHit({
          from: this.session.selfId,
          victimId: `ai:${enemy.id}`,
          shellId: shell.id,
          damage,
          x: shell.x,
          z: shell.z,
          round: this.round,
        });
        sound.playHit();
      }
      this.lastHit = { from: this.session.selfId, victimId: `ai:${enemy.id}`, damage };
    }
  }

  private splashOnSelf(shell: LiveShell): void {
    const falloff = shellSplashDamage(shell, this.player.x, this.player.z, 10);
    if (falloff <= 0) return;
    this.applyLocalDamage(Math.round(SHELL_DAMAGE_PLAYER * falloff * 10) / 10, shell.shooterId);
  }

  private damageEnemy(enemy: Enemy, amount: number): void {
    if (enemy.state.sinking) return;
    enemy.state.health = Math.max(0, enemy.state.health - Math.min(SHELL_DAMAGE_ENEMY, amount));
    juice.hitFlash();
    sound.playHit();
    if (enemy.state.health <= 0) {
      enemy.state.health = 0;
      enemy.state.sinking = true;
      enemy.state.sinkT = 0;
    }
  }

  private applyLocalDamage(amount: number, attackerId: string): void {
    if (this.phase !== 'playing' || this.player.sinking || this.guard > 0) return;
    const damage = Math.max(0, Math.min(SHELL_DAMAGE_PLAYER, amount));
    if (damage <= 0) return;
    this.lastAttacker = attackerId;
    this.player.health = Math.max(0, this.player.health - damage);
    this.lastHit = { from: attackerId, victimId: this.session.selfId, damage };
    juice.hitFlash();
    sound.playHit();
    this.publishShip();
    if (this.player.health <= 0) this.sinkLocal();
  }

  private sinkLocal(): void {
    if (this.player.sinking) return;
    this.player.health = 0;
    this.player.sinking = true;
    this.respawnIn = RESPAWN_SECONDS;
    const msg: SinkBroadcast = {
      from: this.session.selfId,
      victimId: this.session.selfId,
      killerId: this.lastAttacker,
      eventId: `${this.session.selfId}:sink:${this.sinkSeq++}`,
      round: this.round,
    };
    this.noteSink(msg);
    this.session.sendSink(msg);
    this.publishShip();
  }

  private noteSink(msg: SinkBroadcast): void {
    if (msg.round !== this.round || this.scored.has(msg.eventId)) return;
    this.scored.add(msg.eventId);
    if (this.scores[msg.killerId] != null) this.scores[msg.killerId] += 1;
    this.maybeFinish();
  }

  private maybeFinish(): void {
    if (this.phase === 'ended' || !this.session.isHost()) return;
    const winner = Object.entries(this.scores).find(([, score]) => score >= SCORE_TO_WIN);
    if (winner) this.finish(winner[0], true);
  }

  private finish(winnerId: string | null, announce: boolean): void {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.winnerId = winnerId;
    if (!announce || !this.session.isHost() || !winnerId) return;
    void this.session.sendMatch({
      from: this.session.selfId,
      phase: 'ended',
      round: this.round,
      startsAt: this.startsAt,
      scores: { ...this.scores },
      winnerId,
      spawns: this.spawns,
    });
  }

  private respawn(): void {
    const spawn = this.spawns.find((entry) => entry.id === this.session.selfId);
    this.player.x = spawn?.x ?? 0;
    this.player.z = spawn?.z ?? 0;
    this.player.heading = spawn?.heading ?? 0;
    this.player.speed = 0;
    this.player.throttle = 0;
    this.player.rudder = 0;
    this.player.health = PLAYER_MAX_HP;
    this.player.sinking = false;
    this.player.sinkT = 0;
    this.guard = 1.8;
    this.respawnIn = 0;
    this.session.sendRespawn({
      from: this.session.selfId,
      x: this.player.x,
      z: this.player.z,
      heading: this.player.heading,
      round: this.round,
    });
    this.publishShip();
  }

  private tickForfeit(dt: number): void {
    if (this.phase !== 'playing' || !this.session.isHost()) {
      this.aloneFor = 0;
      return;
    }
    const present = this.session.getPlayers().filter((player) => this.spawnIds.has(player.id));
    if (present.length < 2) this.aloneFor += dt;
    else this.aloneFor = 0;
    if (this.aloneFor > 8) this.finish(present[0]?.id ?? this.session.selfId, true);
  }

  private tickBroadcast(dt: number): void {
    if (this.phase === 'countdown' || this.phase === 'playing') {
      this.sendAcc += dt;
      if (this.sendAcc >= 0.1) {
        this.sendAcc = 0;
        this.publishShip();
      }
    }
    if (this.phase !== 'playing' || !this.session.isHost()) return;
    this.beaconAcc += dt;
    if (this.beaconAcc < 2) return;
    this.beaconAcc = 0;
    void this.session.sendMatch({
      from: this.session.selfId,
      phase: 'playing',
      round: this.round,
      startsAt: this.startsAt,
      scores: { ...this.scores },
      winnerId: null,
      spawns: this.spawns,
    });
  }

  private publishShip(): void {
    this.session.sendShip({
      from: this.session.selfId,
      round: this.round,
      x: this.player.x,
      z: this.player.z,
      heading: this.player.heading,
      speed: this.player.speed,
      health: this.player.health,
      sinking: this.player.sinking,
      sinkT: this.player.sinkT,
    });
  }

  private sampleRemotes(): void {
    const renderTime = performance.now() - 100;
    for (const remote of this.remotes.values()) {
      if (remote.render.sinking) remote.render.sinkT += 1 / 60;
      const snaps = remote.snapshots;
      if (!snaps.length) continue;
      const newest = snaps[snaps.length - 1]!;
      if (renderTime >= newest.t) {
        const extra = Math.min(0.2, (renderTime - newest.t) / 1000);
        remote.render.x = newest.x + Math.sin(newest.heading) * newest.speed * extra;
        remote.render.z = newest.z + Math.cos(newest.heading) * newest.speed * extra;
        remote.render.heading = newest.heading;
        continue;
      }
      let older = snaps[0]!;
      let newer = newest;
      for (let i = 0; i < snaps.length - 1; i++) {
        if (snaps[i]!.t <= renderTime && snaps[i + 1]!.t >= renderTime) {
          older = snaps[i]!;
          newer = snaps[i + 1]!;
          break;
        }
      }
      const span = Math.max(1, newer.t - older.t);
      const blend = (renderTime - older.t) / span;
      remote.render.x = older.x + (newer.x - older.x) * blend;
      remote.render.z = older.z + (newer.z - older.z) * blend;
      let turn = newer.heading - older.heading;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      remote.render.heading = older.heading + turn * blend;
    }
  }

  private render(): void {
    const ships: ViewShip[] = [];
    for (const enemy of this.enemies) {
      ships.push({
        x: enemy.state.x,
        z: enemy.state.z,
        sinking: enemy.state.sinking,
        sinkT: enemy.state.sinkT,
        kind: 'enemy',
        heading: enemy.state.heading,
      });
    }
    for (const remote of this.remotes.values()) {
      ships.push({
        x: remote.render.x,
        z: remote.render.z,
        sinking: remote.render.sinking,
        sinkT: remote.render.sinkT,
        kind: 'captain',
        name: remote.name,
        heading: remote.render.heading,
        health: remote.render.health,
        maxHealth: PLAYER_MAX_HP,
      });
    }
    const shells: ViewShell[] = this.shells.map((shell) => ({
      x: shell.x,
      y: shell.y,
      z: shell.z,
      tone: shell.owner === 'enemy' ? 'enemy' : 'player',
    }));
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
  }

  private hud(): FleetHud {
    return {
      playerHp: this.player.health,
      phase: this.phase,
      countdown: this.getCountdown(),
      respawnIn: this.getRespawnIn(),
      rows: this.getScoreboard(),
      hostileLeft: this.enemies.filter((enemy) => !enemy.state.sinking).length,
      winnerId: this.winnerId,
      portraitUrl: this.portraitUrl,
      roomCode: this.session.roomCode,
    };
  }

  private publishDebugState(): void {
    publishDebug({
      phase: this.phase,
      self: {
        x: this.player.x,
        z: this.player.z,
        health: this.player.health,
        heading: this.player.heading,
      },
      remotes: [...this.remotes.values()].map((remote) => ({
        id: remote.id,
        name: remote.name,
        x: remote.render.x,
        z: remote.render.z,
        health: remote.render.health,
      })),
      enemies: this.enemies.map((enemy) => ({
        id: enemy.id,
        x: enemy.state.x,
        z: enemy.state.z,
        health: enemy.state.health,
      })),
      lastFireFrom: this.lastFireFrom,
      lastHit: this.lastHit,
      scores: { ...this.scores },
      shells: this.shells.length,
    });
  }

  private ensureRemote(id: string, name: string, x: number, z: number, heading: number): RemoteShip | null {
    if (id === this.session.selfId) return null;
    let remote = this.remotes.get(id);
    if (!remote) {
      const snap: Snap = {
        t: performance.now(),
        x,
        z,
        heading,
        speed: 0,
        health: PLAYER_MAX_HP,
        sinking: false,
        sinkT: 0,
      };
      remote = { id, name, snapshots: [snap], render: { ...snap } };
      this.remotes.set(id, remote);
    }
    return remote;
  }

  private makeShell(opts: {
    id: string;
    shooterId: string;
    authoritative: boolean;
    owner: 'player' | 'enemy';
    x: number;
    y: number;
    z: number;
    pitch: number;
    yaw: number;
  }): LiveShell {
    const shell = fireShell(opts.x, opts.y, opts.z, opts.pitch, opts.yaw, opts.owner) as LiveShell;
    shell.id = opts.id;
    shell.shooterId = opts.shooterId;
    shell.authoritative = opts.authoritative;
    shell.round = this.round;
    return shell;
  }

  private pushShell(shell: LiveShell, fastForward: number): void {
    if (this.knownShells.has(shell.id)) return;
    this.knownShells.add(shell.id);
    let elapsed = 0;
    while (elapsed < fastForward && shell.alive) {
      tickShell(shell, 1 / 30);
      elapsed += 1 / 30;
    }
    if (!shell.alive) {
      this.onShellImpact(shell);
      return;
    }
    this.shells.push(shell);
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
}
