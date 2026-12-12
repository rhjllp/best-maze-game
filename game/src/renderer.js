// renderer.js — draws the night labyrinth: teal stone corridors, hedges
// of deep indigo, the keeper's warm lantern light with fog of war, the
// golden exit gate that stays findable, and the corner map that fills in
// as explored cells are charted.

import { drawParticles } from './particles.js';

export const VIEW = { width: 1280, height: 800 };
export const MAZE_AREA = { x: 26, y: 92, width: 928, height: 682 };
export const SIDEBAR = { x: 978, y: 92, width: 276, height: 682 };

export function mazeLayout(maze) {
  const cellPx = Math.min(MAZE_AREA.width / maze.cols, MAZE_AREA.height / maze.rows);
  const width = cellPx * maze.cols;
  const height = cellPx * maze.rows;
  return {
    cellPx,
    originX: MAZE_AREA.x + (MAZE_AREA.width - width) / 2,
    originY: MAZE_AREA.y + (MAZE_AREA.height - height) / 2,
    width,
    height,
  };
}

export function cellToPx(layout, x, y) {
  return { px: layout.originX + x * layout.cellPx, py: layout.originY + y * layout.cellPx };
}

const PALETTE = {
  night: '#070b1e',
  floorA: '#173f4a',
  floorB: '#143845',
  floorEdge: 'rgba(94, 234, 212, 0.10)',
  wall: '#232a63',
  wallTop: '#39419c',
  wallEdge: '#5963c9',
  gold: '#f5b041',
  goldBright: '#ffd97a',
  parchment: '#f3e5c3',
  teal: '#5eead4',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackdrop(ctx, timeSeconds) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, '#0a1030');
  gradient.addColorStop(0.6, '#0a1a33');
  gradient.addColorStop(1, '#071426');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // A few quiet stars in the margins.
  ctx.fillStyle = 'rgba(243, 229, 195, 0.5)';
  for (let i = 0; i < 70; i++) {
    const x = ((i * 173) % 1280) + Math.sin(timeSeconds * 0.7 + i) * 1.5;
    const y = (i * 97) % 800;
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(i * 1.7 + timeSeconds * 0.5));
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawFloorAndWalls(ctx, game, layout) {
  const { maze } = game;
  const c = layout.cellPx;
  // Stone floor, chequered so distance reads at a glance.
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const { px, py } = cellToPx(layout, x, y);
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
      ctx.fillRect(px, py, c + 1, c + 1);
      ctx.strokeStyle = PALETTE.floorEdge;
      ctx.strokeRect(px + 0.5, py + 0.5, c - 1, c - 1);
    }
  }
  // The golden breadcrumb trail of everywhere the keeper has walked.
  if (game.trail.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 176, 65, 0.55)';
    ctx.lineWidth = Math.max(2, c * 0.09);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([0.1, c * 0.34]);
    ctx.beginPath();
    game.trail.forEach((point, i) => {
      const { px, py } = cellToPx(layout, point.x, point.y);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();
  }
  // Walls as raised indigo hedges with a lit top edge.
  const t = Math.max(5, c * 0.20);
  const drawSegment = (x0, y0, x1, y1) => {
    ctx.fillStyle = PALETTE.wall;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = PALETTE.wallTop;
    ctx.fillRect(x0, y0, x1 - x0, Math.min(4, (y1 - y0) * 0.4));
    ctx.strokeStyle = 'rgba(89, 99, 201, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, x1 - x0 - 1, y1 - y0 - 1);
  };
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const cell = maze.cells[y][x];
      const { px, py } = cellToPx(layout, x, y);
      if (cell.walls.n) drawSegment(px - t / 2, py - t / 2, px + c + t / 2, py + t / 2);
      if (cell.walls.w) drawSegment(px - t / 2, py - t / 2, px + t / 2, py + c + t / 2);
      if (y === maze.rows - 1 && cell.walls.s) {
        drawSegment(px - t / 2, py + c - t / 2, px + c + t / 2, py + c + t / 2);
      }
      if (x === maze.cols - 1 && cell.walls.e) {
        drawSegment(px + c - t / 2, py - t / 2, px + c + t / 2, py + c + t / 2);
      }
    }
  }
  // Corner posts where hedges meet.
  ctx.fillStyle = PALETTE.wallEdge;
  for (let y = 0; y <= maze.rows; y++) {
    for (let x = 0; x <= maze.cols; x++) {
      const { px, py } = cellToPx(layout, x, y);
      ctx.beginPath();
      ctx.arc(px, py, t * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawOilFlask(ctx, layout, flask, timeSeconds) {
  const c = layout.cellPx;
  const { px, py } = cellToPx(layout, flask.x + 0.5, flask.y + 0.5);
  const bob = Math.sin(timeSeconds * 2.4 + flask.x * 1.3 + flask.y) * c * 0.045;
  const glow = ctx.createRadialGradient(px, py + bob, 0, px, py + bob, c * 0.62);
  glow.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
  glow.addColorStop(1, 'rgba(255, 190, 80, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - c * 0.62, py + bob - c * 0.62, c * 1.24, c * 1.24);
  // Little amber bottle with a cork.
  const w = c * 0.30;
  const h = c * 0.44;
  ctx.fillStyle = '#b96a12';
  roundRect(ctx, px - w / 2, py + bob - h / 2, w, h, w * 0.32);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  roundRect(ctx, px - w / 2 + 2, py + bob - h / 2 + 2, w - 4, h - 4, w * 0.28);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath();
  ctx.ellipse(px - w * 0.16, py + bob - h * 0.1, w * 0.13, h * 0.24, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(px - w * 0.18, py + bob - h / 2 - c * 0.10, w * 0.36, c * 0.11);
}

export function drawBrassKey(ctx, px, py, size, angle) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.strokeStyle = PALETTE.goldBright;
  ctx.fillStyle = PALETTE.gold;
  ctx.lineWidth = size * 0.16;
  ctx.beginPath();
  ctx.arc(-size * 0.34, 0, size * 0.30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillRect(-size * 0.1, -size * 0.08, size * 0.85, size * 0.16);
  ctx.fillRect(size * 0.48, size * 0.06, size * 0.15, size * 0.34);
  ctx.fillRect(size * 0.72, size * 0.06, size * 0.15, size * 0.26);
  ctx.restore();
}

function drawLockedGate(ctx, game, layout, timeSeconds) {
  const { maze } = game;
  if (!maze.gate || game.gateOpen) return;
  const c = layout.cellPx;
  const { px, py } = cellToPx(layout, maze.gate.x, maze.gate.y);
  const shake = game.gateShake > 0 ? Math.sin(timeSeconds * 70) * 2.5 * game.gateShake : 0;
  ctx.save();
  ctx.translate(shake, 0);
  ctx.fillStyle = 'rgba(20, 16, 48, 0.88)';
  ctx.fillRect(px + c * 0.08, py + c * 0.08, c * 0.84, c * 0.84);
  ctx.strokeStyle = '#9aa3e8';
  ctx.lineWidth = Math.max(2.5, c * 0.07);
  for (let i = 0; i < 4; i++) {
    const bx = px + c * (0.22 + i * 0.19);
    ctx.beginPath();
    ctx.moveTo(bx, py + c * 0.10);
    ctx.lineTo(bx, py + c * 0.90);
    ctx.stroke();
  }
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(2, c * 0.05);
  ctx.strokeRect(px + c * 0.08, py + c * 0.08, c * 0.84, c * 0.84);
  // Padlock.
  const lx = px + c / 2;
  const ly = py + c / 2;
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, lx - c * 0.17, ly - c * 0.05, c * 0.34, c * 0.30, c * 0.06);
  ctx.fill();
  ctx.strokeStyle = PALETTE.goldBright;
  ctx.lineWidth = Math.max(2.5, c * 0.06);
  ctx.beginPath();
  ctx.arc(lx, ly - c * 0.05, c * 0.13, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#5b3a05';
  ctx.beginPath();
  ctx.arc(lx, ly + c * 0.09, c * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawExitGate(ctx, game, layout, timeSeconds, afterFog) {
  const { maze } = game;
  const c = layout.cellPx;
  const { px, py } = cellToPx(layout, maze.exit.x + 0.5, maze.exit.y + 0.5);
  const pulse = 0.5 + 0.5 * Math.sin(timeSeconds * 2.6);
  if (afterFog) {
    // A beam of light and a halo: the way out stays findable in the dark.
    const beam = ctx.createLinearGradient(px, py - c * 3.4, px, py);
    beam.addColorStop(0, 'rgba(255, 217, 122, 0)');
    beam.addColorStop(1, `rgba(255, 217, 122, ${0.30 + 0.14 * pulse})`);
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(px - c * 0.16, py - c * 0.2);
    ctx.lineTo(px + c * 0.16, py - c * 0.2);
    ctx.lineTo(px + c * 0.55, py - c * 3.4);
    ctx.lineTo(px - c * 0.55, py - c * 3.4);
    ctx.closePath();
    ctx.fill();
    const halo = ctx.createRadialGradient(px, py, 0, px, py, c * (1.25 + 0.2 * pulse));
    halo.addColorStop(0, 'rgba(255, 205, 92, 0.65)');
    halo.addColorStop(1, 'rgba(255, 205, 92, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(px - c * 1.5, py - c * 1.5, c * 3, c * 3);
  }
  // The golden arch itself.
  const w = c * 0.86;
  const h = c * 0.92;
  const x0 = px - w / 2;
  const y0 = py - h / 2;
  ctx.save();
  ctx.globalAlpha = afterFog ? 1 : 0.0;
  if (afterFog) {
    const door = ctx.createLinearGradient(x0, y0, x0, y0 + h);
    door.addColorStop(0, '#ffe9a8');
    door.addColorStop(0.55, PALETTE.gold);
    door.addColorStop(1, '#c47b12');
    ctx.fillStyle = door;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + h);
    ctx.lineTo(x0, y0 + w * 0.42);
    ctx.arc(px, y0 + w * 0.42, w / 2, Math.PI, 0);
    ctx.lineTo(x0 + w, y0 + h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = Math.max(2, c * 0.055);
    ctx.stroke();
    // Door slats and a bright keyhole of light.
    ctx.strokeStyle = 'rgba(120, 70, 5, 0.55)';
    ctx.lineWidth = Math.max(1.5, c * 0.035);
    for (const frac of [0.33, 0.5, 0.67]) {
      ctx.beginPath();
      ctx.moveTo(x0 + w * frac, y0 + h * 0.18);
      ctx.lineTo(x0 + w * frac, y0 + h);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff8dc';
    ctx.beginPath();
    ctx.arc(px, py + c * 0.08, c * 0.075, 0, Math.PI * 2);
    ctx.fill();
    // EXIT plaque above the arch.
    ctx.font = `bold ${Math.max(11, c * 0.34)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelAbove = y0 - c * 0.48 > MAZE_AREA.y;
    const labelY = labelAbove ? y0 - c * 0.24 : y0 + h + c * 0.26;
    const labelW = ctx.measureText('EXIT').width + 14;
    ctx.fillStyle = 'rgba(43, 28, 4, 0.92)';
    roundRect(ctx, px - labelW / 2, labelY - c * 0.20, labelW, c * 0.40, 6);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText('EXIT', px, labelY + 1);
  }
  ctx.restore();
}

function drawKeeper(ctx, game, layout, timeSeconds) {
  const { player } = game;
  const c = layout.cellPx;
  const { px, py } = cellToPx(layout, player.x, player.y);
  const bob = Math.sin(player.walkPhase) * c * 0.035;
  const lean = Math.cos(player.facing) * c * 0.05;
  // Soft shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(px, py + c * 0.30, c * 0.30, c * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak: a deep teal bell with a lighter rim.
  const cloak = ctx.createLinearGradient(px, py - c * 0.42, px, py + c * 0.34);
  cloak.addColorStop(0, '#1d7a74');
  cloak.addColorStop(1, '#0d3f4a');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(px + lean, py - c * 0.46 + bob);
  ctx.quadraticCurveTo(px + c * 0.36, py - c * 0.1 + bob, px + c * 0.30, py + c * 0.34);
  ctx.quadraticCurveTo(px, py + c * 0.44, px - c * 0.30, py + c * 0.34);
  ctx.quadraticCurveTo(px - c * 0.36, py - c * 0.1 + bob, px + lean, py - c * 0.46 + bob);
  ctx.fill();
  ctx.strokeStyle = 'rgba(94, 234, 212, 0.7)';
  ctx.lineWidth = Math.max(1.5, c * 0.04);
  ctx.stroke();
  // Hood and face in shadow, two kind eyes.
  ctx.fillStyle = '#0a2e3a';
  ctx.beginPath();
  ctx.arc(px + lean, py - c * 0.30 + bob, c * 0.20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f3e5c3';
  ctx.beginPath();
  ctx.arc(px + lean, py - c * 0.27 + bob, c * 0.145, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#22303a';
  const eyeShift = Math.cos(player.facing) * c * 0.045;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(px + lean + eyeShift + side * c * 0.06, py - c * 0.29 + bob, c * 0.026, 0, Math.PI * 2);
    ctx.fill();
  }
  // The lantern, held out toward the facing direction, flame flickering.
  const swing = Math.sin(timeSeconds * 3.1) * 0.12;
  const lanternAngle = player.facing + swing;
  const lx = px + Math.cos(lanternAngle) * c * 0.42;
  const ly = py + Math.sin(lanternAngle) * c * 0.30 + bob * 0.6;
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = Math.max(2, c * 0.05);
  ctx.beginPath();
  ctx.moveTo(px + lean * 0.5, py - c * 0.02 + bob);
  ctx.lineTo(lx, ly - c * 0.16);
  ctx.stroke();
  const flicker = 0.85 + 0.15 * Math.sin(timeSeconds * 11) + 0.08 * Math.sin(timeSeconds * 23);
  const flameGlow = ctx.createRadialGradient(lx, ly, 0, lx, ly, c * 0.85 * flicker);
  flameGlow.addColorStop(0, 'rgba(255, 214, 120, 0.85)');
  flameGlow.addColorStop(0.4, 'rgba(245, 176, 65, 0.35)');
  flameGlow.addColorStop(1, 'rgba(245, 176, 65, 0)');
  ctx.fillStyle = flameGlow;
  ctx.fillRect(lx - c, ly - c, c * 2, c * 2);
  ctx.fillStyle = '#3a2a12';
  roundRect(ctx, lx - c * 0.13, ly - c * 0.20, c * 0.26, c * 0.40, c * 0.05);
  ctx.fill();
  ctx.fillStyle = '#ffd97a';
  roundRect(ctx, lx - c * 0.095, ly - c * 0.15, c * 0.19, c * 0.30, c * 0.04);
  ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.ellipse(lx, ly + c * 0.02, c * 0.045 * flicker, c * 0.10 * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCompassHint(ctx, game, layout, timeSeconds) {
  // A small golden arrow orbiting the keeper, pointing the way onward:
  // to the key while the gate is locked, then to the exit.
  if (game.screen !== 'playing') return;
  const target = game.objectiveCell();
  if (!target) return;
  const { player } = game;
  const c = layout.cellPx;
  const angle = Math.atan2(target.y + 0.5 - player.y, target.x + 0.5 - player.x);
  const distCells = Math.hypot(target.x + 0.5 - player.x, target.y + 0.5 - player.y);
  if (distCells < 1.6) return;
  const { px, py } = cellToPx(layout, player.x, player.y);
  const orbit = c * (0.95 + 0.07 * Math.sin(timeSeconds * 3));
  const ax = px + Math.cos(angle) * orbit;
  const ay = py + Math.sin(angle) * orbit;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(255, 217, 122, 0.95)';
  ctx.strokeStyle = 'rgba(90, 58, 5, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(c * 0.20, 0);
  ctx.lineTo(-c * 0.13, -c * 0.13);
  ctx.lineTo(-c * 0.05, 0);
  ctx.lineTo(-c * 0.13, c * 0.13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

let fogCanvas = null;
function drawFogOfWar(ctx, game, layout) {
  const { maze, player } = game;
  const c = layout.cellPx;
  if (!fogCanvas) fogCanvas = document.createElement('canvas');
  fogCanvas.width = VIEW.width;
  fogCanvas.height = VIEW.height;
  const fog = fogCanvas.getContext('2d');
  fog.clearRect(0, 0, VIEW.width, VIEW.height);
  // Unexplored cells are near-black; charted cells stay dimly remembered.
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const { px, py } = cellToPx(layout, x, y);
      fog.fillStyle = game.explored[y][x]
        ? 'rgba(6, 10, 30, 0.30)'
        : 'rgba(4, 6, 22, 0.80)';
      fog.fillRect(px - 1, py - 1, c + 2, c + 2);
    }
  }
  // The lantern burns a warm hole in the dark; the exit glows through too.
  fog.globalCompositeOperation = 'destination-out';
  const cutHole = (cx, cy, radiusCells, strength) => {
    const { px, py } = cellToPx(layout, cx, cy);
    const r = radiusCells * c;
    const gradient = fog.createRadialGradient(px, py, 0, px, py, r);
    gradient.addColorStop(0, `rgba(0,0,0,${strength})`);
    gradient.addColorStop(0.55, `rgba(0,0,0,${strength * 0.92})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    fog.fillStyle = gradient;
    fog.fillRect(px - r, py - r, r * 2, r * 2);
  };
  cutHole(player.x, player.y, game.lanternRadiusCells(), 1);
  cutHole(maze.exit.x + 0.5, maze.exit.y + 0.5, 1.35, 0.96);
  if (maze.keyCell && !game.hasKey) cutHole(maze.keyCell.x + 0.5, maze.keyCell.y + 0.5, 0.8, 0.55);
  fog.globalCompositeOperation = 'source-over';
  ctx.drawImage(fogCanvas, 0, 0);
  // Warm tint inside the lantern light.
  const { px, py } = cellToPx(layout, player.x, player.y);
  const r = game.lanternRadiusCells() * c;
  const warm = ctx.createRadialGradient(px, py, 0, px, py, r);
  warm.addColorStop(0, 'rgba(255, 196, 86, 0.20)');
  warm.addColorStop(0.7, 'rgba(255, 170, 60, 0.07)');
  warm.addColorStop(1, 'rgba(255, 170, 60, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(px - r, py - r, r * 2, r * 2);
}

export function drawMazeScene(ctx, game, timeSeconds) {
  const layout = mazeLayout(game.maze);
  // Frame around the labyrinth.
  ctx.fillStyle = 'rgba(10, 16, 48, 0.85)';
  roundRect(ctx, MAZE_AREA.x - 10, MAZE_AREA.y - 10, MAZE_AREA.width + 20, MAZE_AREA.height + 20, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 176, 65, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawFloorAndWalls(ctx, game, layout);
  for (const flask of game.maze.flasks) {
    if (!flask.taken) drawOilFlask(ctx, layout, flask, timeSeconds);
  }
  if (game.maze.keyCell && !game.hasKey && !game.gateOpen) {
    const { px, py } = cellToPx(layout, game.maze.keyCell.x + 0.5, game.maze.keyCell.y + 0.5);
    const glow = ctx.createRadialGradient(px, py, 0, px, py, layout.cellPx * 0.8);
    glow.addColorStop(0, 'rgba(255, 217, 122, 0.6)');
    glow.addColorStop(1, 'rgba(255, 217, 122, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - layout.cellPx, py - layout.cellPx, layout.cellPx * 2, layout.cellPx * 2);
    drawBrassKey(ctx, px, py + Math.sin(timeSeconds * 2.2) * layout.cellPx * 0.05,
      layout.cellPx * 0.62, -0.5 + Math.sin(timeSeconds * 1.6) * 0.15);
  }
  drawLockedGate(ctx, game, layout, timeSeconds);
  drawFogOfWar(ctx, game, layout);
  drawExitGate(ctx, game, layout, timeSeconds, true);
  drawParticles(ctx, game.particles, (x, y) => cellToPx(layout, x, y), layout.cellPx);
  drawKeeper(ctx, game, layout, timeSeconds);
  drawCompassHint(ctx, game, layout, timeSeconds);
  return layout;
}

// The corner map: charted corridors fill in gold-teal as you explore,
// the rest stays dark. The exit star and the keeper are always marked.
export function drawMinimap(ctx, game, timeSeconds) {
  const { maze } = game;
  const panel = { x: SIDEBAR.x, y: SIDEBAR.y, width: SIDEBAR.width, height: 252 };
  ctx.fillStyle = 'rgba(10, 16, 48, 0.88)';
  roundRect(ctx, panel.x, panel.y, panel.width, panel.height, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(94, 234, 212, 0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = PALETTE.parchment;
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MAP', panel.x + 16, panel.y + 26);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = PALETTE.teal;
  ctx.fillText('fills as you explore', panel.x + 74, panel.y + 27);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.goldBright;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(`${game.exploredPercent()}%`, panel.x + panel.width - 16, panel.y + 26);

  const mapArea = { x: panel.x + 14, y: panel.y + 48, width: panel.width - 28, height: panel.height - 62 };
  const cell = Math.min(mapArea.width / maze.cols, mapArea.height / maze.rows);
  const ox = mapArea.x + (mapArea.width - cell * maze.cols) / 2;
  const oy = mapArea.y + (mapArea.height - cell * maze.rows) / 2;
  ctx.fillStyle = '#05081c';
  ctx.fillRect(ox - 3, oy - 3, cell * maze.cols + 6, cell * maze.rows + 6);

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!game.explored[y][x]) continue;
      ctx.fillStyle = '#1b5e63';
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
    }
  }
  // Charted walls on the map.
  ctx.strokeStyle = 'rgba(148, 163, 255, 0.85)';
  ctx.lineWidth = Math.max(1.2, cell * 0.16);
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!game.explored[y][x]) continue;
      const walls = maze.cells[y][x].walls;
      const px = ox + x * cell;
      const py = oy + y * cell;
      if (walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (walls.s) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      if (walls.e) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    }
  }
  ctx.stroke();
  // Walked trail on the map.
  if (game.trail.length > 1) {
    ctx.strokeStyle = 'rgba(245, 176, 65, 0.8)';
    ctx.lineWidth = Math.max(1.6, cell * 0.22);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    game.trail.forEach((point, i) => {
      const px = ox + point.x * cell;
      const py = oy + point.y * cell;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  // Key, gate, exit star, keeper.
  if (maze.keyCell && !game.hasKey && game.explored[maze.keyCell.y][maze.keyCell.x]) {
    drawBrassKey(ctx, ox + (maze.keyCell.x + 0.5) * cell, oy + (maze.keyCell.y + 0.5) * cell,
      cell * 1.15, -0.5);
  }
  if (maze.gate && !game.gateOpen) {
    ctx.fillStyle = '#c084fc';
    const gx = ox + maze.gate.x * cell;
    const gy = oy + maze.gate.y * cell;
    ctx.fillRect(gx + cell * 0.18, gy + cell * 0.18, cell * 0.64, cell * 0.64);
  }
  const exitPx = ox + (maze.exit.x + 0.5) * cell;
  const exitPy = oy + (maze.exit.y + 0.5) * cell;
  const starPulse = 1 + 0.18 * Math.sin(timeSeconds * 3.2);
  ctx.fillStyle = PALETTE.goldBright;
  ctx.strokeStyle = '#8a5a05';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = (i % 2 === 0 ? cell * 0.62 : cell * 0.27) * starPulse;
    const sx = exitPx + Math.cos(angle) * radius;
    const sy = exitPy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const playerPx = ox + game.player.x * cell;
  const playerPy = oy + game.player.y * cell;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(playerPx, playerPy, Math.max(3.5, cell * 0.34), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  return panel;
}
