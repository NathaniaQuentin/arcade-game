// Keyboard + mouse input for Starlight Salvage. The game reads a fresh pad
// every simulation step; clicks and one-shot actions are queued and taken.
import { H, W } from './config.js';

export const ACTION_PAUSE = 1;
export const ACTION_MUTE = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_CONTINUE = 8;

const MOVE_KEYS = {
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
};

export function createInput(canvas) {
  const keys = new Set();
  const clicks = [];
  const actions = { bits: 0, shopBuy: -1 };
  const mouse = { x: W / 2, y: H / 2 - 120, down: false, seen: false };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'KeyP' || event.code === 'Escape') actions.bits |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions.bits |= ACTION_MUTE;
    if (event.code === 'Enter' || event.code === 'Space') actions.bits |= ACTION_CONFIRM;
    if (event.code.startsWith('Digit')) {
      const n = Number(event.code.slice(5));
      if (n >= 1 && n <= 6) actions.shopBuy = n - 1;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.seen = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.seen = true;
    clicks.push({ x: p.x, y: p.y });
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });

  return {
    takePad() {
      const pad = { up: false, down: false, left: false, right: false, fire: false, aimX: mouse.x, aimY: mouse.y, aimSeen: mouse.seen };
      for (const code of keys) {
        const dir = MOVE_KEYS[code];
        if (dir) pad[dir] = true;
      }
      pad.fire = mouse.down || keys.has('Space');
      return pad;
    },
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    takeActions() {
      const out = { bits: actions.bits, shopBuy: actions.shopBuy };
      actions.bits = 0;
      actions.shopBuy = -1;
      return out;
    },
  };
}
