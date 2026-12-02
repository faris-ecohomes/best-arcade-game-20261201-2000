// NOVA SALVAGE — input.js
// Keyboard + mouse input, translated into the game's own coordinates. The
// canvas is a fixed 1280x720 arena scaled by CSS, so mouse positions are
// mapped back through the canvas bounding box. Keys are tracked as a held
// set plus an edge-triggered queue for single-press actions (Enter, P, R, M).

import { ARENA } from './config.js';

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressedQueue = [];
    this.mouse = { x: ARENA.width / 2, y: ARENA.height / 2 - 120, down: false };
    this.anyGesture = false;
    this.onGesture = null;
    this.attach();
  }

  attach() {
    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressedQueue.push(event.code);
      this.keys.add(event.code);
      this.noteGesture();
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });
    this.canvas.addEventListener('mousemove', (event) => {
      const pos = this.toArena(event.clientX, event.clientY);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
    });
    this.canvas.addEventListener('mousedown', (event) => {
      const pos = this.toArena(event.clientX, event.clientY);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      if (event.button === 0) this.mouse.down = true;
      this.noteGesture();
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) this.mouse.down = false;
    });
    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  noteGesture() {
    if (!this.anyGesture) {
      this.anyGesture = true;
      if (this.onGesture) this.onGesture();
    }
  }

  toArena(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * ARENA.width,
      y: ((clientY - rect.top) / rect.height) * ARENA.height,
    };
  }

  held(code) {
    return this.keys.has(code);
  }

  // True once, on the frame the key went down. Consumed by endFrame().
  pressed(code) {
    return this.pressedQueue.includes(code);
  }

  endFrame() {
    this.pressedQueue.length = 0;
  }

  // Movement vector from WASD or arrow keys, normalized.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.held('KeyA') || this.held('ArrowLeft')) x -= 1;
    if (this.held('KeyD') || this.held('ArrowRight')) x += 1;
    if (this.held('KeyW') || this.held('ArrowUp')) y -= 1;
    if (this.held('KeyS') || this.held('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  firing() {
    return this.mouse.down || this.held('Space');
  }
}
