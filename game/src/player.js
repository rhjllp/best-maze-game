// player.js — the lantern keeper: smooth continuous movement with wall
// collision, so corridors feel walked rather than stepped tile by tile.

const WALL_HALF_THICKNESS = 0.09; // in cell units

export function makePlayer(startCell) {
  return {
    x: startCell.x + 0.5, // position in cell units
    y: startCell.y + 0.5,
    radius: 0.30,
    facing: 0,            // radians, for the lantern swing
    walkPhase: 0,         // bobbing while moving
    speedCellsPerSecond: 3.4,
    cellX: startCell.x,
    cellY: startCell.y,
    bumpCooldown: 0,
  };
}

// Every wall segment near the player as an axis-aligned box.
function nearbyWallBoxes(maze, px, py) {
  const boxes = [];
  const t = WALL_HALF_THICKNESS;
  const cx = Math.floor(px);
  const cy = Math.floor(py);
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      const cell = maze.cells[y][x];
      if (cell.walls.n) boxes.push({ x0: x - t, y0: y - t, x1: x + 1 + t, y1: y + t });
      if (cell.walls.s) boxes.push({ x0: x - t, y0: y + 1 - t, x1: x + 1 + t, y1: y + 1 + t });
      if (cell.walls.w) boxes.push({ x0: x - t, y0: y - t, x1: x + t, y1: y + 1 + t });
      if (cell.walls.e) boxes.push({ x0: x + 1 - t, y0: y - t, x1: x + 1 + t, y1: y + 1 + t });
    }
  }
  return boxes;
}

function pushCircleOutOfBox(player, box) {
  const nearestX = Math.max(box.x0, Math.min(box.x1, player.x));
  const nearestY = Math.max(box.y0, Math.min(box.y1, player.y));
  const dx = player.x - nearestX;
  const dy = player.y - nearestY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= player.radius * player.radius) return false;
  if (distSq > 1e-9) {
    const dist = Math.sqrt(distSq);
    player.x = nearestX + (dx / dist) * player.radius;
    player.y = nearestY + (dy / dist) * player.radius;
  } else {
    // Centre inside the box: leave by the shallowest side.
    const exits = [
      { push: player.x - box.x0, axis: 'x', to: box.x0 - player.radius },
      { push: box.x1 - player.x, axis: 'x', to: box.x1 + player.radius },
      { push: player.y - box.y0, axis: 'y', to: box.y0 - player.radius },
      { push: box.y1 - player.y, axis: 'y', to: box.y1 + player.radius },
    ].sort((a, b) => a.push - b.push);
    player[exits[0].axis] = exits[0].to;
  }
  return true;
}

// Move by (vx, vy) cells/second for dt seconds. Returns what happened:
// whether the keeper actually moved, bumped a wall, or entered a new cell.
export function movePlayer(player, maze, gateLocked, vx, vy, dt) {
  const beforeX = player.x;
  const beforeY = player.y;
  player.x += vx * dt;
  player.y += vy * dt;

  // The locked gate cell is solid until the brass key opens it.
  const boxes = nearbyWallBoxes(maze, player.x, player.y);
  if (gateLocked && maze.gate) {
    boxes.push({
      x0: maze.gate.x + 0.06, y0: maze.gate.y + 0.06,
      x1: maze.gate.x + 0.94, y1: maze.gate.y + 0.94,
    });
  }
  let bumped = false;
  for (let pass = 0; pass < 3; pass++) {
    for (const box of boxes) {
      if (pushCircleOutOfBox(player, box)) bumped = true;
    }
  }
  player.x = Math.max(player.radius, Math.min(maze.cols - player.radius, player.x));
  player.y = Math.max(player.radius, Math.min(maze.rows - player.radius, player.y));

  const moved = Math.hypot(player.x - beforeX, player.y - beforeY);
  if (moved > 0.0001) {
    player.facing = Math.atan2(player.y - beforeY, player.x - beforeX);
    player.walkPhase += moved * 9;
  }
  const newCellX = Math.floor(player.x);
  const newCellY = Math.floor(player.y);
  const enteredNewCell = newCellX !== player.cellX || newCellY !== player.cellY;
  player.cellX = newCellX;
  player.cellY = newCellY;
  return { moved, bumped: bumped && moved < Math.hypot(vx, vy) * dt * 0.45, enteredNewCell };
}
