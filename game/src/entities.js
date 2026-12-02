// NOVA SALVAGE — entities.js
// Everything that moves in the arena: the salvage skiff (player), its bolts,
// the four rogue drone types, pickups, particles and floating score text.
// Each class owns its own update and draw so the main loop stays small.
// All drawing is plain canvas vector art — original shapes, no images.

import { ARENA, BULLET, ENEMY_TYPES, PALETTE, PARTICLES, PLAYER, PICKUPS } from './config.js';
import { angleTo, clamp, distance, range } from './rng.js';

export class PlayerShip {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.radius = PLAYER.radius;
    this.fireTimer = 0;
    this.trailTimer = 0;
    this.invulnerable = 0;
    this.shield = false;
    this.overdrive = 0;
    this.thrust = 0;
    this.alive = true;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.invulnerable = PLAYER.invulnerableSeconds;
    this.shield = false;
    this.overdrive = 0;
    this.alive = true;
  }

  update(dt, input, spawnBullet, spawnTrail) {
    if (!this.alive) return;
    const move = input.moveVector();
    this.vx += move.x * PLAYER.accel * dt;
    this.vy += move.y * PLAYER.accel * dt;
    const drag = Math.exp(-PLAYER.drag * dt);
    this.vx *= drag;
    this.vy *= drag;
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > PLAYER.maxSpeed) {
      this.vx = (this.vx / speed) * PLAYER.maxSpeed;
      this.vy = (this.vy / speed) * PLAYER.maxSpeed;
    }
    this.x = clamp(this.x + this.vx * dt, this.radius, ARENA.width - this.radius);
    this.y = clamp(this.y + this.vy * dt, this.radius, ARENA.height - this.radius);
    this.angle = angleTo(this.x, this.y, input.mouse.x, input.mouse.y);
    this.thrust = Math.min(1, speed / PLAYER.maxSpeed);
    if (this.invulnerable > 0) this.invulnerable -= dt;
    if (this.overdrive > 0) this.overdrive -= dt;

    this.trailTimer -= dt;
    if (this.thrust > 0.25 && this.trailTimer <= 0) {
      this.trailTimer = PLAYER.trailEvery;
      spawnTrail(this.x - Math.cos(this.angle) * 18, this.y - Math.sin(this.angle) * 18);
    }

    this.fireTimer -= dt;
    if (input.firing() && this.fireTimer <= 0) {
      this.fireTimer = this.overdrive > 0 ? PLAYER.overdriveFireInterval : PLAYER.fireInterval;
      const noseX = this.x + Math.cos(this.angle) * 22;
      const noseY = this.y + Math.sin(this.angle) * 22;
      spawnBullet(noseX, noseY, this.angle);
    }
  }

  draw(ctx, time) {
    if (!this.alive) return;
    if (this.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Engine flame, flickering with thrust.
    if (this.thrust > 0.1) {
      const flame = 14 + Math.sin(time * 40) * 4 + this.thrust * 10;
      ctx.beginPath();
      ctx.moveTo(-14, 6);
      ctx.lineTo(-14 - flame, 0);
      ctx.lineTo(-14, -6);
      ctx.closePath();
      ctx.fillStyle = this.overdrive > 0 ? '#ffb347' : '#ff9f43';
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Hull: a swept dart with a cockpit jewel.
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(-12, 12);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -12);
    ctx.closePath();
    const hull = ctx.createLinearGradient(-12, 0, 22, 0);
    hull.addColorStop(0, '#1b7fa8');
    hull.addColorStop(1, PALETTE.playerHull);
    ctx.fillStyle = hull;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.playerTrim;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e8fbff';
    ctx.fill();

    // Shield ring when a shield pickup is held.
    if (this.shield) {
      ctx.beginPath();
      ctx.arc(0, 0, 26 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = PALETTE.shieldColor;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.75;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

export class Bolt {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * BULLET.speed;
    this.vy = Math.sin(angle) * BULLET.speed;
    this.radius = BULLET.radius;
    this.life = BULLET.life;
    this.dead = false;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
    if (this.life <= 0 || this.x < -20 || this.x > ARENA.width + 20 || this.y < -20 || this.y > ARENA.height + 20) {
      this.dead = true;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.strokeStyle = PALETTE.bulletGlow;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(this.x - this.vx * 0.022, this.y - this.vy * 0.022);
    ctx.lineTo(this.x, this.y);
    ctx.stroke();
    ctx.fillStyle = PALETTE.bulletCore;
    ctx.beginPath();
    ctx.arc(this.x, this.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class Drone {
  constructor(type, x, y, rng, wave) {
    const def = ENEMY_TYPES[type];
    this.type = type;
    this.def = def;
    this.x = x;
    this.y = y;
    this.radius = def.radius;
    this.hp = def.hp + (type === 'bulwark' ? Math.floor(wave / 4) : 0);
    this.maxHp = this.hp;
    this.speed = def.speed * (1 + Math.min(0.45, wave * 0.03));
    this.angle = range(rng, 0, Math.PI * 2);
    this.spin = range(rng, -1.6, 1.6);
    this.wobblePhase = range(rng, 0, Math.PI * 2);
    this.age = 0;
    this.flash = 0;
    this.warpIn = 0.45;
    this.dead = false;
    this.nearMissPaid = false;
    if (type === 'comet') {
      // Comets streak straight across from a random edge.
      const edge = Math.floor(rng() * 4);
      if (edge === 0) { this.x = -30; this.y = range(rng, 60, ARENA.height - 60); this.angle = range(rng, -0.5, 0.5); }
      else if (edge === 1) { this.x = ARENA.width + 30; this.y = range(rng, 60, ARENA.height - 60); this.angle = Math.PI + range(rng, -0.5, 0.5); }
      else if (edge === 2) { this.x = range(rng, 60, ARENA.width - 60); this.y = -30; this.angle = Math.PI / 2 + range(rng, -0.5, 0.5); }
      else { this.x = range(rng, 60, ARENA.width - 60); this.y = ARENA.height + 30; this.angle = -Math.PI / 2 + range(rng, -0.5, 0.5); }
      this.vx = Math.cos(this.angle) * this.speed;
      this.vy = Math.sin(this.angle) * this.speed;
    }
  }

  update(dt, player, rng) {
    this.age += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.warpIn > 0) this.warpIn -= dt;
    if (this.type === 'comet') {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.x < -60 || this.x > ARENA.width + 60 || this.y < -60 || this.y > ARENA.height + 60) this.dead = true;
      return;
    }
    const target = angleTo(this.x, this.y, player.x, player.y);
    let steer = target;
    if (this.type === 'wasp') {
      steer += Math.sin(this.age * 4.5 + this.wobblePhase) * 0.85;
    } else if (this.type === 'mite') {
      steer += Math.sin(this.age * 2.6 + this.wobblePhase) * 0.35;
    }
    const turnRate = this.type === 'wasp' ? 5.5 : 3.2;
    let diff = steer - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.angle += clamp(diff, -turnRate * dt, turnRate * dt);
    const speed = this.warpIn > 0 ? this.speed * 0.25 : this.speed;
    this.x += Math.cos(this.angle) * speed * dt;
    this.y += Math.sin(this.angle) * speed * dt;
    // Keep drones inside the arena; they circle back at the edges.
    if (this.x < this.radius) { this.x = this.radius; this.angle = Math.PI - this.angle; }
    if (this.x > ARENA.width - this.radius) { this.x = ARENA.width - this.radius; this.angle = Math.PI - this.angle; }
    if (this.y < this.radius) { this.y = this.radius; this.angle = -this.angle; }
    if (this.y > ARENA.height - this.radius) { this.y = ARENA.height - this.radius; this.angle = -this.angle; }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.warpIn > 0) {
      const t = 1 - this.warpIn / 0.45;
      ctx.globalAlpha = t;
      const s = 0.4 + t * 0.6;
      ctx.scale(s, s);
    }
    ctx.rotate(this.angle);
    const body = this.flash > 0 ? '#ffffff' : this.def.color;
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.fillStyle = body;

    if (this.type === 'mite') {
      // Small tri-blade scrap drone.
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, 10);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-10, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = this.def.core;
      ctx.fill();
    } else if (this.type === 'wasp') {
      // Hexagonal wasp with a stinger.
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * 15;
        const py = Math.sin(a) * 15;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(24, 0);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fillStyle = this.def.core;
      ctx.fill();
    } else if (this.type === 'bulwark') {
      // Heavy armoured square, slowly rotating plates.
      ctx.rotate(Math.sin(this.age * 0.8) * 0.15);
      ctx.beginPath();
      ctx.rect(-24, -24, 48, 48);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(-13, -13, 26, 26);
      ctx.strokeStyle = this.def.core;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fillStyle = this.def.core;
      ctx.fill();
      // Health bar above the hull.
      ctx.rotate(-Math.sin(this.age * 0.8) * 0.15);
      const w = 44;
      const pct = this.hp / this.maxHp;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(-w / 2, -40, w, 5);
      ctx.fillStyle = '#7dffb2';
      ctx.fillRect(-w / 2, -40, w * pct, 5);
    } else {
      // Comet: a burning rock with a tail.
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-12, 6);
      ctx.lineTo(-34, 0);
      ctx.lineTo(-12, -6);
      ctx.closePath();
      ctx.fillStyle = this.def.core;
      ctx.globalAlpha = 0.8;
      ctx.fill();
    }
    ctx.restore();
  }
}

export class Particle {
  constructor(x, y, vx, vy, life, size, color, drag = 2.2) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.maxLife = life;
    this.size = size;
    this.color = color;
    this.drag = drag;
    this.dead = false;
  }

  update(dt) {
    const d = Math.exp(-this.drag * dt);
    this.vx *= d;
    this.vy *= d;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx) {
    const t = Math.max(0, this.life / this.maxLife);
    ctx.globalAlpha = t;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * t + 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

export function burstExplosion(particles, rng, x, y, color, count = PARTICLES.explosionCount) {
  for (let i = 0; i < count; i++) {
    if (particles.length >= PARTICLES.maxParticles) return;
    const a = range(rng, 0, Math.PI * 2);
    const speed = range(rng, 60, 340);
    particles.push(new Particle(
      x, y,
      Math.cos(a) * speed, Math.sin(a) * speed,
      range(rng, 0.35, 0.9),
      range(rng, 2, 5.5),
      Math.random() < 0.5 ? color : '#ffffff',
    ));
  }
}

export function burstSparks(particles, rng, x, y, color, count = PARTICLES.sparkCount) {
  for (let i = 0; i < count; i++) {
    if (particles.length >= PARTICLES.maxParticles) return;
    const a = range(rng, 0, Math.PI * 2);
    const speed = range(rng, 120, 320);
    particles.push(new Particle(
      x, y,
      Math.cos(a) * speed, Math.sin(a) * speed,
      range(rng, 0.12, 0.3),
      range(rng, 1.5, 3),
      color, 3.5,
    ));
  }
}

export class Pickup {
  constructor(kind, x, y, rng) {
    this.kind = kind; // 'core' | 'shield' | 'overdrive'
    this.x = x;
    this.y = y;
    this.vx = range(rng, -40, 40);
    this.vy = range(rng, -40, 40);
    this.radius = kind === 'core' ? 10 : 14;
    this.age = 0;
    this.life = 9;
    this.dead = false;
  }

  update(dt, player) {
    this.age += dt;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
    const d = distance(this.x, this.y, player.x, player.y);
    if (d < PICKUPS.magnetRadius && d > 1) {
      const pull = 520 * (1 - d / PICKUPS.magnetRadius);
      this.vx += ((player.x - this.x) / d) * pull * dt;
      this.vy += ((player.y - this.y) / d) * pull * dt;
    }
    const drag = Math.exp(-1.6 * dt);
    this.vx *= drag;
    this.vy *= drag;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  draw(ctx, time) {
    const bob = Math.sin(time * 4 + this.age * 3) * 2;
    const blink = this.life < 2.5 ? (Math.floor(time * 8) % 2 === 0 ? 0.25 : 1) : 1;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.translate(this.x, this.y + bob);
    if (this.kind === 'core') {
      ctx.rotate(time * 1.5);
      ctx.fillStyle = PALETTE.coreColor;
      ctx.strokeStyle = '#eafff1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 9);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (this.kind === 'shield') {
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(109, 183, 255, 0.25)';
      ctx.fill();
      ctx.strokeStyle = PALETTE.shieldColor;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.shieldColor;
      ctx.fill();
    } else {
      ctx.rotate(time * 2);
      ctx.fillStyle = PALETTE.overdriveColor;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(4, -3);
      ctx.lineTo(11, -3);
      ctx.lineTo(5, 3);
      ctx.lineTo(8, 11);
      ctx.lineTo(0, 5);
      ctx.lineTo(-8, 11);
      ctx.lineTo(-5, 3);
      ctx.lineTo(-11, -3);
      ctx.lineTo(-4, -3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffe1b3';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }
}

export class FloatText {
  constructor(x, y, text, color = '#ffffff', size = 18) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.size = size;
    this.life = 0.9;
    this.maxLife = 0.9;
    this.dead = false;
  }

  update(dt) {
    this.y -= 42 * dt;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx) {
    const t = Math.max(0, this.life / this.maxLife);
    ctx.save();
    ctx.globalAlpha = t;
    ctx.font = `bold ${this.size}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = this.color;
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}
