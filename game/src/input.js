// Input translation: raw mouse and keyboard events become game intents
// (tile clicked, tile hovered, button pressed, cursor moved) that main.js
// interprets. This module knows pixels; main.js knows rules.

import { BOARD_X, BOARD_Y, COLS, ROWS, TILE } from './config.js';
import { BUTTONS } from './render.js';

export function tileFromPixel(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

export function buttonFromPixel(px, py, names) {
  for (const name of names) {
    const b = BUTTONS[name];
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return name;
  }
  return null;
}

// Attach listeners to the canvas. Handlers receive plain intent objects:
// {type:'click'|'hover', tile, button, px, py} or {type:'key', key}.
export function attachInput(canvas, handler) {
  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      px: (event.clientX - rect.left) * scaleX,
      py: (event.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const { px, py } = toCanvas(event);
    handler({ type: 'hover', tile: tileFromPixel(px, py), px, py });
  });

  canvas.addEventListener('click', (event) => {
    const { px, py } = toCanvas(event);
    handler({ type: 'click', tile: tileFromPixel(px, py), px, py });
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handler({ type: 'key', key: 'Escape' });
  });

  window.addEventListener('keydown', (event) => {
    const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', ' ', 'Escape', 'e', 'E', 'w', 'W', 'Tab'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    handler({ type: 'key', key: event.key });
  });
}
