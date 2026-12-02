// NOVA SALVAGE — config.js
// Every tunable number of the game in one place: arena size, palette, player
// handling, enemy types, wave scaling and scoring. Nothing here reads the
// network or the DOM; it is pure data the other modules import.

export const ARENA = { width: 1280, height: 720 };

export const PALETTE = {
  spaceTop: '#0a0e2a',
  spaceBottom: '#1a0b33',
  nebulaPink: 'rgba(214, 51, 132, 0.20)',
  nebulaTeal: 'rgba(32, 201, 151, 0.16)',
  nebulaGold: 'rgba(255, 176, 32, 0.12)',
  starWhite: '#e8f1ff',
  starBlue: '#9fc4ff',
  starGold: '#ffe9a8',
  hudText: '#f2f6ff',
  hudDim: '#8fa3c8',
  hudAccent: '#ffd23e',
  hudDanger: '#ff5d6c',
  playerHull: '#37e0ff',
  playerTrim: '#ffffff',
  playerGlow: 'rgba(55, 224, 255, 0.55)',
  bulletCore: '#fff6c9',
  bulletGlow: 'rgba(255, 210, 62, 0.8)',
  coreColor: '#7dffb2',
  shieldColor: '#6db7ff',
  overdriveColor: '#ff9f43',
  titleA: '#37e0ff',
  titleB: '#ffd23e',
};

export const PLAYER = {
  radius: 16,
  accel: 1500,
  maxSpeed: 380,
  drag: 3.2,
  fireInterval: 0.13,
  overdriveFireInterval: 0.055,
  bulletSpeed: 640,
  bulletRadius: 5,
  bulletLife: 0.85,
  bulletDamage: 1,
  invulnerableSeconds: 2.0,
  maxLives: 3,
  trailEvery: 0.016,
};

export const BULLET = {
  radius: 5,
  speed: 640,
  life: 0.85,
};

// Enemy roster. Every type is an original shape with its own movement and
// score value; the wave director spends a point budget on them.
//   cost   — points of the wave budget one of these costs
//   hp     — hits to destroy
//   speed  — cruise speed in px/s
//   radius — collision radius
//   score  — base points on destruction
//   color  — body colour
export const ENEMY_TYPES = {
  mite: {
    name: 'Scrap Mite', cost: 1, hp: 1, speed: 95, radius: 13,
    score: 50, color: '#ff7a59', core: '#ffd166',
  },
  wasp: {
    name: 'Hex Wasp', cost: 2, hp: 2, speed: 185, radius: 15,
    score: 100, color: '#c77dff', core: '#e0aaff',
  },
  bulwark: {
    name: 'Bulwark', cost: 4, hp: 6, speed: 42, radius: 32,
    score: 250, color: '#ff5d6c', core: '#ffb3ba',
  },
  comet: {
    name: 'Comet', cost: 2, hp: 1, speed: 330, radius: 17,
    score: 150, color: '#ffd23e', core: '#fff3b0',
  },
};

export const WAVES = {
  baseBudget: 6,        // points of enemies in wave 1
  budgetPerWave: 4,     // extra points each later wave
  spawnIntervalStart: 1.15, // seconds between spawns in wave 1
  spawnIntervalMin: 0.28,   // fastest the spawner ever gets
  spawnIntervalStep: 0.07,  // seconds faster per wave
  waveClearBonus: 500,  // flat bonus for clearing a wave
  betweenWaves: 2.4,    // seconds of breather between waves
  maxAlive: 26,         // never more than this many enemies at once
};

export const PICKUPS = {
  coreChance: 0.45,     // chance a destroyed enemy drops a core
  coreScore: 25,        // base points for collecting a core
  magnetRadius: 110,    // cores drift to the player inside this radius
  shieldSeconds: 0,     // shield absorbs one hit, no timer
  overdriveSeconds: 6,  // rapid-fire duration
  dropChanceShield: 0.10,
  dropChanceOverdrive: 0.10,
};

export const SCORING = {
  comboWindow: 4.0,     // seconds without a kill before the combo resets
  comboStep: 5,         // kills per +0.5 multiplier step
  comboStepBonus: 0.5,
  comboMax: 5.0,        // multiplier cap (x5.0)
  nearMissRadius: 46,   // a bullet passing this close without hitting pays
  nearMissScore: 10,
};

export const PARTICLES = {
  explosionCount: 26,
  sparkCount: 8,
  maxParticles: 420,
};

export const SHAKE = {
  explosion: 7,
  playerHit: 14,
  decay: 26,
};
