// NOVA SALVAGE — main.js
// The game itself: state machine (title / playing / paused / game over),
// the fixed-step update loop, collisions, scoring with a combo multiplier,
// wave flow and the render call. Boots from index.html, nothing else.

import { ARENA, PARTICLES, PICKUPS, PLAYER, SCORING, SHAKE, WAVES } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Bolt, Drone, FloatText, Particle, Pickup, PlayerShip, burstExplosion, burstSparks } from './entities.js';
import { WaveDirector, edgeSpawn, waveIsCleared } from './waves.js';
import { clamp, distance, mulberry32, range } from './rng.js';
import { drawBackground, drawGameOver, drawHUD, drawPause, drawTitle, drawWorld } from './render.js';
import { applyShotMode } from './shots.js';

export class NovaSalvageGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.canvas.width = ARENA.width;
    this.canvas.height = ARENA.height;
    this.input = new Input(canvas);
    this.input.onGesture = () => this.sounds.unlock();
    this.sounds = new SoundBank();
    this.rng = mulberry32((Date.now() ^ 0x9e3779b9) >>> 0);

    this.state = 'title';
    this.time = 0;
    this.frozen = false; // screenshot staging freezes the loop after setup
    this.best = 0;

    this.player = new PlayerShip(ARENA.width / 2, ARENA.height / 2 + 60);
    this.director = new WaveDirector(this.rng);
    this.enemies = [];
    this.bullets = [];
    this.particles = [];
    this.pickups = [];
    this.texts = [];

    this.score = 0;
    this.lives = PLAYER.maxLives;
    this.wave = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.kills = 0;
    this.cores = 0;
    this.shots = 0;
    this.bestCombo = 0;
    this.finalStats = { wave: 0, kills: 0, cores: 0, bestCombo: 0, shots: 0 };

    this.bannerText = '';
    this.bannerSub = '';
    this.bannerTimer = 0;
    this.betweenTimer = 0;
    this.respawnTimer = 0;
    this.shake = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.prevMouseDown = false;

    this.seedTitleBackdrop();
    this.lastTimestamp = 0;
    requestAnimationFrame((t) => this.frame(t));
  }

  // A few drones drifting behind the title screen so it never looks empty.
  seedTitleBackdrop() {
    for (let i = 0; i < 7; i++) {
      const type = i % 3 === 0 ? 'wasp' : 'mite';
      const drone = new Drone(type, range(this.rng, 80, ARENA.width - 80), range(this.rng, 90, ARENA.height - 120), this.rng, 1);
      drone.warpIn = 0;
      this.enemies.push(drone);
    }
  }

  startRun() {
    this.score = 0;
    this.lives = PLAYER.maxLives;
    this.wave = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.kills = 0;
    this.cores = 0;
    this.shots = 0;
    this.bestCombo = 0;
    this.enemies = [];
    this.bullets = [];
    this.particles = [];
    this.pickups = [];
    this.texts = [];
    this.director.stop();
    this.player.reset(ARENA.width / 2, ARENA.height / 2 + 60);
    this.state = 'playing';
    this.beginWave(1);
  }

  beginWave(n) {
    this.wave = n;
    this.bannerText = `WAVE ${n}`;
    this.bannerSub = n === 1
      ? 'Rogue drones inbound — hold the line'
      : n === 3 ? 'Bulwarks detected — aim for the core'
      : n === 4 ? 'Comets streaking through the field'
      : 'The swarm grows bolder';
    this.bannerTimer = 2.2;
    this.director.startWave(n);
    this.sounds.waveStart();
  }

  gameOver() {
    this.state = 'gameover';
    this.bannerTimer = 0; // no wave banner behind the game-over screen
    this.finalStats = {
      wave: this.wave,
      kills: this.kills,
      cores: this.cores,
      bestCombo: this.bestCombo,
      shots: this.shots,
    };
    if (this.score > this.best) this.best = this.score;
    this.sounds.gameOver();
  }

  addScore(base, x, y, label = null) {
    const gained = Math.round(base * this.multiplier);
    this.score += gained;
    if (x !== undefined) {
      this.texts.push(new FloatText(x, y, label ?? `+${gained}`, '#ffd23e', 17));
    }
    return gained;
  }

  bumpCombo() {
    this.combo += 1;
    this.comboTimer = SCORING.comboWindow;
    this.multiplier = Math.min(
      SCORING.comboMax,
      1 + Math.floor(this.combo / SCORING.comboStep) * SCORING.comboStepBonus,
    );
    if (this.multiplier > this.bestCombo) this.bestCombo = this.multiplier;
  }

  spawnEnemy(type) {
    const pos = edgeSpawn(this.rng, this.player);
    this.enemies.push(new Drone(type, pos.x, pos.y, this.rng, this.wave));
  }

  spawnPickup(kind, x, y) {
    this.pickups.push(new Pickup(kind, x, y, this.rng));
  }

  dropLoot(enemy) {
    const roll = this.rng();
    if (roll < PICKUPS.coreChance) {
      this.spawnPickup('core', enemy.x, enemy.y);
    } else if (roll < PICKUPS.coreChance + PICKUPS.dropChanceShield && !this.player.shield) {
      this.spawnPickup('shield', enemy.x, enemy.y);
    } else if (roll < PICKUPS.coreChance + PICKUPS.dropChanceShield + PICKUPS.dropChanceOverdrive) {
      this.spawnPickup('overdrive', enemy.x, enemy.y);
    }
  }

  killEnemy(enemy, award = true) {
    enemy.dead = true;
    this.kills += 1;
    this.bumpCombo();
    if (award) this.addScore(enemy.def.score, enemy.x, enemy.y - 18);
    burstExplosion(this.particles, this.rng, enemy.x, enemy.y, enemy.def.color);
    this.shake = Math.max(this.shake, enemy.type === 'bulwark' ? SHAKE.explosion + 4 : SHAKE.explosion);
    if (enemy.type === 'bulwark') {
      this.sounds.bigPop();
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2 + 0.5;
        const mite = new Drone('mite', enemy.x + Math.cos(angle) * 30, enemy.y + Math.sin(angle) * 30, this.rng, this.wave);
        mite.warpIn = 0.2;
        this.enemies.push(mite);
      }
    } else {
      this.sounds.enemyPop();
    }
    this.dropLoot(enemy);
  }

  damagePlayer() {
    if (this.player.invulnerable > 0 || !this.player.alive) return;
    if (this.player.shield) {
      this.player.shield = false;
      this.player.invulnerable = 1.2;
      burstSparks(this.particles, this.rng, this.player.x, this.player.y, '#6db7ff', 22);
      this.texts.push(new FloatText(this.player.x, this.player.y - 30, 'SHIELD DOWN', '#6db7ff', 18));
      this.sounds.playerHit();
      return;
    }
    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.lives -= 1;
    this.player.alive = false;
    burstExplosion(this.particles, this.rng, this.player.x, this.player.y, '#37e0ff', 40);
    this.shake = SHAKE.playerHit;
    this.sounds.playerHit();
    if (this.lives <= 0) {
      this.gameOver();
    } else {
      this.respawnTimer = 1.3;
    }
  }

  collectPickup(pickup) {
    pickup.dead = true;
    if (pickup.kind === 'core') {
      this.cores += 1;
      this.addScore(PICKUPS.coreScore, pickup.x, pickup.y - 14);
      burstSparks(this.particles, this.rng, pickup.x, pickup.y, '#7dffb2', 8);
      this.sounds.pickupCore();
    } else if (pickup.kind === 'shield') {
      this.player.shield = true;
      this.texts.push(new FloatText(pickup.x, pickup.y - 16, 'SHIELD UP', '#6db7ff', 18));
      this.sounds.powerup();
    } else {
      this.player.overdrive = PICKUPS.overdriveSeconds;
      this.texts.push(new FloatText(pickup.x, pickup.y - 16, 'OVERDRIVE!', '#ff9f43', 20));
      this.sounds.powerup();
    }
  }

  // Controls for one tick: live input, or a scripted stand-in used by the
  // screenshot stager (same code path, different source of truth).
  readControls(script) {
    if (script) {
      return { move: script.move, aim: script.aim, firing: script.firing };
    }
    return {
      move: this.input.moveVector(),
      aim: { x: this.input.mouse.x, y: this.input.mouse.y },
      firing: this.input.firing(),
    };
  }

  update(dt, script = null) {
    this.time += dt;
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - SHAKE.decay * dt);
      this.shakeX = range(this.rng, -this.shake, this.shake);
      this.shakeY = range(this.rng, -this.shake, this.shake);
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    // Title backdrop: drones wander, particles drift.
    if (this.state === 'title') {
      const dummy = { x: ARENA.width / 2, y: ARENA.height / 2 };
      for (const enemy of this.enemies) enemy.update(dt, dummy, this.rng);
      this.updateParticles(dt);
      return;
    }

    if (this.state === 'paused') return;

    if (this.state === 'gameover') {
      const dummy = { x: ARENA.width / 2, y: ARENA.height / 2 };
      for (const enemy of this.enemies) enemy.update(dt, dummy, this.rng);
      this.updateParticles(dt);
      this.updateTexts(dt);
      return;
    }

    // --- playing ---
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.multiplier = 1;
      }
    }

    if (!this.player.alive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0 && this.lives > 0) {
        this.player.reset(ARENA.width / 2, ARENA.height / 2 + 60);
      }
    } else {
      const controls = this.readControls(script);
      const adapted = {
        moveVector: () => controls.move,
        firing: () => controls.firing,
        mouse: controls.aim,
      };
      this.player.update(dt, adapted, (x, y, angle) => {
        this.bullets.push(new Bolt(x, y, angle));
        this.shots += 1;
        this.sounds.shoot();
      }, (x, y) => {
        if (this.particles.length < PARTICLES.maxParticles) {
          this.particles.push(new Particle(x, y, range(this.rng, -16, 16), range(this.rng, -16, 16), 0.35, 2.5, '#37e0ff', 3));
        }
      });
    }

    // Wave spawner.
    const next = this.director.update(dt, this.wave, this.enemies.length);
    if (next) this.spawnEnemy(next);

    // Wave cleared: bonus, breather, next wave.
    if (this.player.alive && waveIsCleared(this.director, this.enemies)) {
      if (this.betweenTimer <= 0) {
        this.addScore(WAVES.waveClearBonus, ARENA.width / 2, 380, `WAVE CLEAR +${WAVES.waveClearBonus}`);
        this.bannerText = 'WAVE CLEARED';
        this.bannerSub = `Bonus +${WAVES.waveClearBonus} — next wave inbound`;
        this.bannerTimer = 2.0;
        this.betweenTimer = WAVES.betweenWaves;
        this.sounds.waveClear();
      }
    }
    if (this.betweenTimer > 0) {
      this.betweenTimer -= dt;
      if (this.betweenTimer <= 0) this.beginWave(this.wave + 1);
    }

    // Enemies, with light separation so they never stack.
    for (const enemy of this.enemies) enemy.update(dt, this.player, this.rng);
    for (let i = 0; i < this.enemies.length; i++) {
      for (let j = i + 1; j < this.enemies.length; j++) {
        const a = this.enemies[i];
        const b = this.enemies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = a.radius + b.radius;
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }

    for (const bullet of this.bullets) bullet.update(dt);
    for (const pickup of this.pickups) pickup.update(dt, this.player);
    this.updateParticles(dt);
    this.updateTexts(dt);
    this.collide();
    this.sweep();
  }

  updateParticles(dt) {
    for (const p of this.particles) p.update(dt);
    this.particles = this.particles.filter((p) => !p.dead);
  }

  updateTexts(dt) {
    for (const t of this.texts) t.update(dt);
    this.texts = this.texts.filter((t) => !t.dead);
  }

  collide() {
    // Bolts vs drones.
    for (const bullet of this.bullets) {
      if (bullet.dead) continue;
      for (const enemy of this.enemies) {
        if (enemy.dead || enemy.warpIn > 0.15) continue;
        const d = distance(bullet.x, bullet.y, enemy.x, enemy.y);
        if (d < bullet.radius + enemy.radius) {
          bullet.dead = true;
          enemy.hp -= PLAYER.bulletDamage;
          enemy.flash = 0.09;
          burstSparks(this.particles, this.rng, bullet.x, bullet.y, enemy.def.core, 5);
          if (enemy.hp <= 0) this.killEnemy(enemy);
          break;
        }
        // Near miss: a bolt that whips past pays a little for the risk.
        if (!enemy.nearMissPaid && d < SCORING.nearMissRadius) {
          enemy.nearMissPaid = true;
          this.addScore(SCORING.nearMissScore, enemy.x, enemy.y - enemy.radius - 8 + range(this.rng, -16, 16), `NEAR MISS +${SCORING.nearMissScore}`);
        }
      }
    }

    // Drones vs the skiff.
    if (this.player.alive && this.player.invulnerable <= 0) {
      for (const enemy of this.enemies) {
        if (enemy.dead || enemy.warpIn > 0.15) continue;
        if (distance(enemy.x, enemy.y, this.player.x, this.player.y) < enemy.radius + this.player.radius - 2) {
          if (enemy.type === 'bulwark') {
            enemy.hp -= 3;
            enemy.flash = 0.12;
            if (enemy.hp <= 0) this.killEnemy(enemy);
          } else {
            this.killEnemy(enemy, false);
          }
          this.damagePlayer();
          break;
        }
      }
    }

    // Pickups vs the skiff.
    if (this.player.alive) {
      for (const pickup of this.pickups) {
        if (pickup.dead) continue;
        if (distance(pickup.x, pickup.y, this.player.x, this.player.y) < pickup.radius + this.player.radius) {
          this.collectPickup(pickup);
        }
      }
    }
  }

  sweep() {
    this.bullets = this.bullets.filter((b) => !b.dead);
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.pickups = this.pickups.filter((p) => !p.dead);
  }

  handleKeys() {
    if (this.input.pressed('KeyM')) {
      const muted = this.sounds.toggleMute();
      this.texts.push(new FloatText(ARENA.width / 2, 120, muted ? 'MUTED' : 'SOUND ON', '#8fa3c8', 16));
    }
    if (this.state === 'title') {
      if (this.input.pressed('Enter') || this.input.pressed('NumpadEnter') || this.input.pressed('Space')) {
        this.sounds.unlock();
        this.startRun();
      }
    } else if (this.state === 'playing') {
      if (this.input.pressed('KeyP') || this.input.pressed('Escape')) {
        this.state = 'paused';
      }
    } else if (this.state === 'paused') {
      if (this.input.pressed('KeyP') || this.input.pressed('Escape') || this.input.pressed('Enter')) {
        this.state = 'playing';
      }
    } else if (this.state === 'gameover') {
      if (this.input.pressed('KeyR') || this.input.pressed('Enter')) {
        this.startRun();
      }
    }
  }

  handleClick() {
    const down = this.input.mouse.down;
    const clicked = down && !this.prevMouseDown;
    this.prevMouseDown = down;
    if (!clicked) return;
    if (this.state === 'title') {
      this.sounds.unlock();
      this.startRun();
    } else if (this.state === 'paused') {
      this.state = 'playing';
    } else if (this.state === 'gameover') {
      this.startRun();
    }
  }

  frame(timestamp) {
    const dt = clamp((timestamp - this.lastTimestamp) / 1000, 0, 1 / 30);
    this.lastTimestamp = timestamp;
    if (!this.frozen) {
      this.handleKeys();
      this.handleClick();
      this.update(dt);
    }
    this.render();
    this.input.endFrame();
    requestAnimationFrame((t) => this.frame(t));
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shakeX !== 0 || this.shakeY !== 0) ctx.translate(this.shakeX, this.shakeY);
    drawBackground(ctx, this.time);
    if (this.state === 'title') {
      drawWorld(ctx, this, this.time);
      drawTitle(ctx, this, this.time);
    } else if (this.state === 'playing' || this.state === 'paused') {
      drawWorld(ctx, this, this.time);
      drawHUD(ctx, this);
      if (this.state === 'paused') drawPause(ctx, this);
    } else {
      drawWorld(ctx, this, this.time);
      drawHUD(ctx, this);
      drawGameOver(ctx, this);
    }
    ctx.restore();
  }
}

// Boot: index.html owns the <canvas id="game"> element.
const canvas = document.getElementById('game');
const game = new NovaSalvageGame(canvas);
// ?shot=play|storm|over|title stages a late-game state for screenshots;
// with no query the game starts on its title screen, ready to play.
applyShotMode(game);
window.__novaSalvage = game;
export { game };
