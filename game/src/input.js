// Keyboard and mouse, read fresh every frame so controls answer in the
// same frame they are pressed. Mouse position maps into arena coordinates.
import { VIEW_H, VIEW_W } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_BOMB = 'bomb';
export const ACTION_MUTE = 'mute';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: VIEW_W / 2, y: VIEW_H / 2, down: false, rightDown: false };

  function toArena(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * VIEW_W;
    mouse.y = ((event.clientY - rect.top) / rect.height) * VIEW_H;
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (!keys.has(code)) pressed.add(code);
    keys.add(code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
    mouse.rightDown = false;
  });
  canvas.addEventListener('mousemove', toArena);
  canvas.addEventListener('mousedown', (event) => {
    toArena(event);
    if (event.button === 0) mouse.down = true;
    if (event.button === 2) {
      mouse.rightDown = true;
      pressed.add('MouseRight');
    }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) mouse.down = false;
    if (event.button === 2) mouse.rightDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function moveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  function firing() {
    return mouse.down || keys.has('Space') || keys.has('KeyZ');
  }

  function takeAction() {
    let action = null;
    if (pressed.has('Enter') || pressed.has('Space')) action = ACTION_CONFIRM;
    else if (pressed.has('KeyP') || pressed.has('Escape')) action = ACTION_PAUSE;
    else if (pressed.has('KeyB') || pressed.has('KeyX') || pressed.has('MouseRight')) action = ACTION_BOMB;
    else if (pressed.has('KeyM')) action = ACTION_MUTE;
    pressed.clear();
    return action;
  }

  return { mouse, moveVector, firing, takeAction };
}
