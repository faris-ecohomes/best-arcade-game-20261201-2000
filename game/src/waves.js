// NOVA SALVAGE — waves.js
// The wave director: turns a wave number into a spawn queue, then feeds
// drones into the arena on a timer that quickens as waves climb. Enemy mix
// shifts with the wave — mites early, wasps from wave 2, bulwarks from
// wave 3, comets from wave 4 — so each wave reads differently.

import { ARENA, ENEMY_TYPES, WAVES } from './config.js';
import { chance, pick, range } from './rng.js';

export function waveBudget(wave) {
  return WAVES.baseBudget + (wave - 1) * WAVES.budgetPerWave;
}

export function spawnInterval(wave) {
  return Math.max(
    WAVES.spawnIntervalMin,
    WAVES.spawnIntervalStart - (wave - 1) * WAVES.spawnIntervalStep,
  );
}

// Build the ordered list of drone types for a wave from its point budget.
// The mix unlocks new types as waves climb, and the queue is shuffled so
// spawns never arrive in a predictable order.
export function buildSpawnQueue(rng, wave) {
  let budget = waveBudget(wave);
  const queue = [];
  const table = ['mite'];
  if (wave >= 2) table.push('wasp');
  if (wave >= 3) table.push('bulwark');
  if (wave >= 4) table.push('comet');
  let guard = 0;
  while (budget > 0 && guard < 400) {
    guard++;
    const type = pick(rng, table);
    const cost = ENEMY_TYPES[type].cost;
    if (cost > budget) continue;
    budget -= cost;
    queue.push(type);
  }
  // Fisher–Yates shuffle with the game's own rng.
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  return queue;
}

// Pick a spawn point on the arena edge, far from the player so nothing
// appears on top of the skiff.
export function edgeSpawn(rng, player) {
  for (let tries = 0; tries < 12; tries++) {
    const edge = Math.floor(rng() * 4);
    let x;
    let y;
    const margin = 36;
    if (edge === 0) { x = range(rng, margin, ARENA.width - margin); y = margin; }
    else if (edge === 1) { x = range(rng, margin, ARENA.width - margin); y = ARENA.height - margin; }
    else if (edge === 2) { x = margin; y = range(rng, margin, ARENA.height - margin); }
    else { x = ARENA.width - margin; y = range(rng, margin, ARENA.height - margin); }
    const dx = x - player.x;
    const dy = y - player.y;
    if (dx * dx + dy * dy > 260 * 260) return { x, y };
  }
  return { x: ARENA.width / 2, y: 40 };
}

export class WaveDirector {
  constructor(rng) {
    this.rng = rng;
    this.queue = [];
    this.spawnTimer = 0;
    this.active = false;
  }

  startWave(wave) {
    this.queue = buildSpawnQueue(this.rng, wave);
    this.spawnTimer = 0.6;
    this.active = true;
  }

  stop() {
    this.queue = [];
    this.active = false;
  }

  // Returns the next type to spawn, or null. Respects the alive cap so the
  // arena never floods.
  update(dt, wave, aliveCount) {
    if (!this.active) return null;
    if (this.queue.length === 0) {
      this.active = false;
      return null;
    }
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return null;
    if (aliveCount >= WAVES.maxAlive) {
      this.spawnTimer = 0.25;
      return null;
    }
    this.spawnTimer = spawnInterval(wave) * range(this.rng, 0.75, 1.25);
    return this.queue.shift();
  }

  get remaining() {
    return this.queue.length;
  }
}

// A small helper the main loop uses to decide whether the wave is over.
export function waveIsCleared(director, enemies) {
  return !director.active && director.remaining === 0 && enemies.length === 0;
}
