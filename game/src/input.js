// input.js — keyboard (WASD / arrows) plus hold-the-mouse-to-walk.
// The game asks this module for one movement vector each frame; menus get
// discrete key presses and clicks through callbacks.

export function makeInput(canvas, toMazeCoords, handlers) {
  const keysDown = new Set();
  const pointer = { down: false, mazeX: 0, mazeY: 0, px: 0, py: 0 };

  const MOVE_KEYS = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
    if (!event.repeat) handlers.onKey(event.code);
    keysDown.add(event.code);
  });
  window.addEventListener('keyup', (event) => keysDown.delete(event.code));
  window.addEventListener('blur', () => {
    keysDown.clear();
    pointer.down = false;
  });

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      px: ((event.clientX - rect.left) / rect.width) * canvas.width,
      py: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const point = canvasPoint(event);
    pointer.down = true;
    pointer.px = point.px;
    pointer.py = point.py;
    const mazePoint = toMazeCoords(point.px, point.py);
    pointer.mazeX = mazePoint.x;
    pointer.mazeY = mazePoint.y;
    handlers.onPointerDown(point.px, point.py);
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(event);
    pointer.px = point.px;
    pointer.py = point.py;
    const mazePoint = toMazeCoords(point.px, point.py);
    pointer.mazeX = mazePoint.x;
    pointer.mazeY = mazePoint.y;
  });
  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });

  // The movement the player wants right now, in cells/second direction
  // (not yet scaled by speed). Mouse hold walks toward the pointer and
  // eases off as the keeper arrives, so corners stay controllable.
  function movementVector(player) {
    let vx = 0;
    let vy = 0;
    for (const code of keysDown) {
      const dir = MOVE_KEYS[code];
      if (dir === 'up') vy -= 1;
      if (dir === 'down') vy += 1;
      if (dir === 'left') vx -= 1;
      if (dir === 'right') vx += 1;
    }
    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      return { vx: vx / len, vy: vy / len, active: true };
    }
    if (pointer.down) {
      const dx = pointer.mazeX - player.x;
      const dy = pointer.mazeY - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.12) {
        const ease = Math.min(1, dist / 0.9);
        return { vx: (dx / dist) * ease, vy: (dy / dist) * ease, active: true };
      }
    }
    return { vx: 0, vy: 0, active: false };
  }

  return { movementVector, pointer };
}
