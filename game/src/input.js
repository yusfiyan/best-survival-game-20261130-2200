// Keyboard and pointer input. Held keys give a movement direction; the mouse gives an
// aim angle; one-shot presses (use a tool, gather, feed the fire, cook, eat, pause) are
// queued as bit flags and taken once by the loop, so a press between two frames is never
// lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_USE = 4;
export const ACTION_INTERACT = 8;
export const ACTION_FEED = 16;
export const ACTION_COOK = 32;
export const ACTION_UPGRADE = 64;
export const ACTION_EAT = 128;
export const ACTION_TOOL_AXE = 256;
export const ACTION_TOOL_TORCH = 512;
export const ACTION_TOOL_SNARE = 1024;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let mouseX = 0;
  let mouseY = 0;
  let mouseIn = false;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (event.code === 'KeyE') { if (!event.repeat) actions |= ACTION_INTERACT; }
    else if (event.code === 'KeyF') { if (!event.repeat) actions |= ACTION_FEED; }
    else if (event.code === 'KeyC') { if (!event.repeat) actions |= ACTION_COOK; }
    else if (event.code === 'KeyU') { if (!event.repeat) actions |= ACTION_UPGRADE; }
    else if (event.code === 'KeyQ') { if (!event.repeat) actions |= ACTION_EAT; }
    else if (event.code === 'Digit1') { if (!event.repeat) actions |= ACTION_TOOL_AXE; }
    else if (event.code === 'Digit2') { if (!event.repeat) actions |= ACTION_TOOL_TORCH; }
    else if (event.code === 'Digit3') { if (!event.repeat) actions |= ACTION_TOOL_SNARE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseIn = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
    mouseIn = true;
    actions |= ACTION_USE;
  });

  return {
    /** Normalised movement vector from the held keys. */
    move() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** The mouse position in canvas pixels, and whether it has ever been seen. */
    mouse() {
      return { x: mouseX, y: mouseY, in: mouseIn };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
