// NOVA SALVAGE — render.js
// Everything the eye sees: the nebula starfield, the world (entities), the
// HUD (score top-centre, lives top-left, wave top-right, combo and power-up
// chips), and the title / pause / game-over screens. The HUD is drawn on
// the canvas so screenshots always show the full arcade frame.

import { ARENA, PALETTE } from './config.js';
import { mulberry32, range } from './rng.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

// A pre-rendered nebula backdrop: three soft radial glows on the deep-space
// gradient, painted once and blitted every frame.
let nebulaCanvas = null;
export function getNebula() {
  if (nebulaCanvas) return nebulaCanvas;
  nebulaCanvas = document.createElement('canvas');
  nebulaCanvas.width = ARENA.width;
  nebulaCanvas.height = ARENA.height;
  const c = nebulaCanvas.getContext('2d');
  const base = c.createLinearGradient(0, 0, 0, ARENA.height);
  base.addColorStop(0, PALETTE.spaceTop);
  base.addColorStop(1, PALETTE.spaceBottom);
  c.fillStyle = base;
  c.fillRect(0, 0, ARENA.width, ARENA.height);
  const blobs = [
    { x: 220, y: 150, r: 330, color: PALETTE.nebulaPink },
    { x: 1060, y: 110, r: 300, color: PALETTE.nebulaTeal },
    { x: 640, y: 560, r: 360, color: PALETTE.nebulaGold },
    { x: 1140, y: 620, r: 260, color: PALETTE.nebulaPink },
  ];
  for (const b of blobs) {
    const g = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  return nebulaCanvas;
}

// Three star layers, each with its own drift speed for parallax.
const STAR_LAYERS = [];
(function buildStars() {
  const rng = mulberry32(1337);
  const layers = [
    { count: 90, size: 1.2, speed: 4, color: PALETTE.starWhite },
    { count: 55, size: 1.8, speed: 9, color: PALETTE.starBlue },
    { count: 28, size: 2.4, speed: 16, color: PALETTE.starGold },
  ];
  for (const layer of layers) {
    const stars = [];
    for (let i = 0; i < layer.count; i++) {
      stars.push({
        x: range(rng, 0, ARENA.width),
        y: range(rng, 0, ARENA.height),
        twinkle: range(rng, 0, Math.PI * 2),
      });
    }
    STAR_LAYERS.push({ ...layer, stars });
  }
})();

export function drawBackground(ctx, time) {
  ctx.drawImage(getNebula(), 0, 0);
  for (const layer of STAR_LAYERS) {
    ctx.fillStyle = layer.color;
    for (const star of layer.stars) {
      const x = (star.x - time * layer.speed) % ARENA.width;
      const sx = x < 0 ? x + ARENA.width : x;
      const alpha = 0.45 + 0.55 * Math.abs(Math.sin(time * 1.4 + star.twinkle));
      ctx.globalAlpha = alpha;
      ctx.fillRect(sx, star.y, layer.size, layer.size);
    }
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, game, time) {
  for (const pickup of game.pickups) pickup.draw(ctx, time);
  for (const enemy of game.enemies) enemy.draw(ctx);
  for (const bullet of game.bullets) bullet.draw(ctx);
  game.player.draw(ctx, time);
  for (const particle of game.particles) particle.draw(ctx);
  for (const text of game.texts) text.draw(ctx);
}

// A small skiff icon used for the lives counter.
function drawLifeIcon(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-7, 7);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-7, -7);
  ctx.closePath();
  ctx.fillStyle = PALETTE.playerHull;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = PALETTE.playerTrim;
  ctx.stroke();
  ctx.restore();
}

function hudPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6, 10, 30, 0.55)';
  ctx.strokeStyle = 'rgba(140, 170, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

export function drawHUD(ctx, game) {
  const pad = 14;

  // --- Lives, top-left corner: icons plus a count.
  hudPanel(ctx, pad, pad, 170, 46);
  for (let i = 0; i < game.lives; i++) {
    drawLifeIcon(ctx, pad + 24 + i * 30, pad + 23);
  }
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  if (game.lives === 1) {
    ctx.fillStyle = PALETTE.hudDanger;
    ctx.fillText('LOW!', pad + 112, pad + 24);
  } else {
    ctx.fillText('LIVES', pad + 112, pad + 24);
  }

  // --- Score, top-centre: the biggest number on screen.
  const scoreText = String(game.score).padStart(6, '0');
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('SCORE', ARENA.width / 2, pad + 10);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 34px ${FONT}`;
  ctx.shadowColor = 'rgba(55, 224, 255, 0.6)';
  ctx.shadowBlur = 12;
  ctx.fillText(scoreText, ARENA.width / 2, pad + 34);
  ctx.shadowBlur = 0;

  // Combo multiplier under the score.
  if (game.combo >= 5) {
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText(`COMBO x${game.multiplier.toFixed(1)}  ·  ${game.combo} KILLS`, ARENA.width / 2, pad + 64);
  }

  // --- Wave, top-right corner, with the enemies still to clear.
  hudPanel(ctx, ARENA.width - pad - 170, pad, 170, 46);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(`WAVE ${game.wave}`, ARENA.width - pad - 18, pad + 19);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `bold 13px ${FONT}`;
  const remaining = game.enemies.length + game.director.remaining;
  ctx.fillText(`${remaining} DRONES LEFT`, ARENA.width - pad - 18, pad + 37);

  // --- Power-up chips under the lives panel.
  let chipY = pad + 56;
  if (game.player.shield) {
    hudPanel(ctx, pad, chipY, 132, 28);
    ctx.fillStyle = PALETTE.shieldColor;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('◈ SHIELD', pad + 12, chipY + 15);
    chipY += 36;
  }
  if (game.player.overdrive > 0) {
    hudPanel(ctx, pad, chipY, 168, 28);
    ctx.fillStyle = PALETTE.overdriveColor;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`⚡ OVERDRIVE ${game.player.overdrive.toFixed(1)}s`, pad + 12, chipY + 15);
  }

  // --- Wave banner, centre screen, fading out.
  if (game.bannerTimer > 0) {
    const t = Math.min(1, game.bannerTimer / 0.4);
    const fade = game.bannerTimer > 1.8 ? 1 : t;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `bold 52px ${FONT}`;
    ctx.shadowColor = 'rgba(255, 210, 62, 0.7)';
    ctx.shadowBlur = 24;
    ctx.fillText(game.bannerText, ARENA.width / 2, 208);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText(game.bannerSub, ARENA.width / 2, 244);
    ctx.restore();
  }

  // --- Mute + controls hint along the bottom, fading after wave 1.
  if (game.wave === 1 && game.state === 'playing') {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - game.time / 12);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('WASD / ARROWS — FLY    ·    MOUSE — AIM    ·    HOLD CLICK / SPACE — FIRE    ·    P — PAUSE    ·    M — MUTE', ARENA.width / 2, ARENA.height - 16);
    ctx.restore();
  }
}

export function drawTitle(ctx, game, time) {
  ctx.save();
  ctx.textAlign = 'center';
  // Logo.
  ctx.fillStyle = PALETTE.titleA;
  ctx.font = `bold 84px ${FONT}`;
  ctx.shadowColor = 'rgba(55, 224, 255, 0.8)';
  ctx.shadowBlur = 30;
  ctx.fillText('NOVA', ARENA.width / 2, 218);
  ctx.fillStyle = PALETTE.titleB;
  ctx.shadowColor = 'rgba(255, 210, 62, 0.8)';
  ctx.fillText('SALVAGE', ARENA.width / 2, 300);
  ctx.shadowBlur = 0;

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('BLAST THE ROGUE DRONES · HAUL THE CORES · SURVIVE THE SWARM', ARENA.width / 2, 348);

  // Blinking launch prompt.
  if (Math.floor(time * 1.6) % 2 === 0) {
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', ARENA.width / 2, 428);
  }

  // How to play, in one readable block.
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `17px ${FONT}`;
  ctx.fillText('WASD / ARROWS fly   ·   MOUSE aims   ·   HOLD CLICK or SPACE to fire', ARENA.width / 2, 486);
  ctx.fillText('Chain kills to raise your COMBO multiplier  ·  Grab cores, shields and overdrive', ARENA.width / 2, 514);
  ctx.fillText('P pauses  ·  M mutes  ·  R restarts after a run', ARENA.width / 2, 542);

  if (game.best > 0) {
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText(`BEST RUN: ${game.best.toLocaleString('en-US')} PTS`, ARENA.width / 2, 596);
  }
  ctx.restore();
}

export function drawPause(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 24, 0.62)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 54px ${FONT}`;
  ctx.fillText('PAUSED', ARENA.width / 2, 330);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Press P or click to resume', ARENA.width / 2, 376);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText(`SCORE ${game.score.toLocaleString('en-US')}  ·  WAVE ${game.wave}`, ARENA.width / 2, 414);
  ctx.restore();
}

export function drawGameOver(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 4, 20, 0.66)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';

  ctx.fillStyle = PALETTE.hudDanger;
  ctx.font = `bold 64px ${FONT}`;
  ctx.shadowColor = 'rgba(255, 93, 108, 0.8)';
  ctx.shadowBlur = 26;
  ctx.fillText('SIGNAL LOST', ARENA.width / 2, 208);
  ctx.shadowBlur = 0;

  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText('FINAL SCORE', ARENA.width / 2, 268);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 72px ${FONT}`;
  ctx.shadowColor = 'rgba(55, 224, 255, 0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(game.score.toLocaleString('en-US'), ARENA.width / 2, 336);
  ctx.shadowBlur = 0;

  // Run summary: wave, kills, accuracy, best.
  const stats = game.finalStats;
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillText(
    `WAVE ${stats.wave}  ·  ${stats.kills} DRONES DOWN  ·  ${stats.cores} CORES HAULED`,
    ARENA.width / 2, 402,
  );
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = `18px ${FONT}`;
  ctx.fillText(`Best combo x${stats.bestCombo.toFixed(1)}  ·  Shots fired ${stats.shots}`, ARENA.width / 2, 436);

  if (game.score >= game.best && game.score > 0) {
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('★ NEW BEST RUN ★', ARENA.width / 2, 486);
  } else if (game.best > 0) {
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(`Best run: ${game.best.toLocaleString('en-US')} pts`, ARENA.width / 2, 486);
  }

  if (Math.floor(game.time * 1.6) % 2 === 0) {
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', ARENA.width / 2, 556);
  }
  ctx.restore();
}
