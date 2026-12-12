// maze-generator.js — carves a fresh labyrinth for every run.
//
// A recursive backtracker digs the corridors, then a few extra walls are
// knocked through ("braiding") so the maze has loops: a wrong turn is a
// detour that costs time, not a dead stop. Breadth-first search then finds
// the true solution route, which decides where the exit, the brass key, the
// locked gate and the oil flasks belong.

import { makeRng, shuffleInPlace } from './rng.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

function blankCells(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) {
      row.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
    cells.push(row);
  }
  return cells;
}

function carveWithBacktracker(rng, cells, cols, rows) {
  const stack = [cells[0][0]];
  cells[0][0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!cells[ny][nx].visited) options.push({ dir, cell: cells[ny][nx] });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const { dir, cell: next } = options[Math.floor(rng() * options.length)];
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
}

function braidLoops(rng, cells, cols, rows, loopChance) {
  // Knock through some remaining interior walls so routes can loop back.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (rng() > loopChance) continue;
      const cell = cells[y][x];
      const closed = DIRS.filter((dir) => {
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        return cell.walls[dir.wall] && nx >= 0 && ny >= 0 && nx < cols && ny < rows;
      });
      if (closed.length === 0) continue;
      const dir = closed[Math.floor(rng() * closed.length)];
      cell.walls[dir.wall] = false;
      cells[y + dir.dy][x + dir.dx].walls[dir.opposite] = false;
    }
  }
}

export function neighboursOf(cells, cols, rows, cell) {
  const open = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = cell.x + dir.dx;
    const ny = cell.y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    open.push(cells[ny][nx]);
  }
  return open;
}

export function shortestPath(cells, cols, rows, from, to) {
  const key = (c) => c.y * cols + c.x;
  const cameFrom = new Map([[key(from), null]]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift();
    if (current === to) break;
    for (const next of neighboursOf(cells, cols, rows, current)) {
      if (!cameFrom.has(key(next))) {
        cameFrom.set(key(next), current);
        queue.push(next);
      }
    }
  }
  if (!cameFrom.has(key(to))) return [];
  const path = [];
  let cursor = to;
  while (cursor) {
    path.unshift(cursor);
    cursor = cameFrom.get(key(cursor));
  }
  return path;
}

function distancesFrom(cells, cols, rows, from) {
  const dist = new Map();
  const queue = [from];
  dist.set(from.y * cols + from.x, 0);
  while (queue.length > 0) {
    const current = queue.shift();
    const d = dist.get(current.y * cols + current.x);
    for (const next of neighboursOf(cells, cols, rows, current)) {
      const k = next.y * cols + next.x;
      if (!dist.has(k)) {
        dist.set(k, d + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

function farthestCell(cells, cols, rows, dist) {
  let best = cells[0][0];
  let bestDist = -1;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const d = dist.get(y * cols + x) ?? 0;
      if (d > bestDist) {
        bestDist = d;
        best = cells[y][x];
      }
    }
  }
  return best;
}

function deadEnds(cells, cols, rows) {
  const ends = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (neighboursOf(cells, cols, rows, cells[y][x]).length === 1) ends.push(cells[y][x]);
    }
  }
  return ends;
}

export function generateMaze(level, seed) {
  const { cols, rows } = level;
  const rng = makeRng(seed);
  const cells = blankCells(cols, rows);
  carveWithBacktracker(rng, cells, cols, rows);
  braidLoops(rng, cells, cols, rows, 0.09);

  const start = cells[0][0];
  const distFromStart = distancesFrom(cells, cols, rows, start);
  const exit = farthestCell(cells, cols, rows, distFromStart);
  const solution = shortestPath(cells, cols, rows, start, exit);
  const onSolution = new Set(solution.map((c) => c.y * cols + c.x));

  // The locked gate sits on the solution route, a little before the exit,
  // so the key is always needed and the exit is always just beyond it.
  let gate = null;
  if (level.hasKey && solution.length > 8) {
    gate = solution[solution.length - 4];
  }

  // The key hides in a dead end away from the solution route: a real detour.
  let keyCell = null;
  if (gate) {
    const hidingSpots = deadEnds(cells, cols, rows).filter((c) => {
      const k = c.y * cols + c.x;
      return !onSolution.has(k) && c !== start && (distFromStart.get(k) ?? 0) > solution.length * 0.25;
    });
    shuffleInPlace(rng, hidingSpots);
    keyCell = hidingSpots[0] ?? solution[Math.floor(solution.length / 3)];
  }

  // Oil flasks reward exploring dead ends and side corridors.
  const flaskSpots = deadEnds(cells, cols, rows).filter((c) => {
    const k = c.y * cols + c.x;
    return c !== start && c !== exit && c !== keyCell && c !== gate;
  });
  shuffleInPlace(rng, flaskSpots);
  const flasks = flaskSpots.slice(0, level.oilFlasks).map((cell) => ({
    x: cell.x, y: cell.y, taken: false,
  }));

  return { cols, rows, cells, start, exit, gate, keyCell, flasks, solution, seed };
}
