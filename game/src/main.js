// main.js — Lantern Labyrinth game state and loop.
//
// You are the keeper of a lantern in a night labyrinth. Walk the corridors
// to chart the map, gather oil to widen your light, fetch the brass key
// where a locked gate bars the way, and reach the golden exit gate before
// the clock shames you: the timer and step counter run the whole way, so
// every wrong turn costs something.

import { LEVELS, levelByIndex } from './levels.js';
import { generateMaze, shortestPath } from './maze-generator.js';
import { makePlayer, movePlayer } from './player.js';
import { makeInput } from './input.js';
import { sounds, unlockAudio } from './audio.js';
import { burst, makeParticles, spawnEmber, updateParticles } from './particles.js';
import { drawBackdrop, drawMazeScene, drawMinimap, mazeLayout } from './renderer.js';
import { drawSidebarCard, drawToast, drawTopBar } from './hud.js';
import { drawPauseScreen, drawTitleScreen, drawWinScreen, makeButtons } from './screens.js';
import { hashSeed, makeRng } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvasToWindow() {
  const scale = Math.min(window.innerWidth / canvas.width, window.innerHeight / canvas.height);
  canvas.style.width = `${Math.floor(canvas.width * scale)}px`;
  canvas.style.height = `${Math.floor(canvas.height * scale)}px`;
}
window.addEventListener('resize', fitCanvasToWindow);
fitCanvasToWindow();

function loadBestTimes() {
  try {
    const raw = window.localStorage.getItem('lantern-labyrinth-best');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    // Storage can be unavailable; best times simply do not persist.
  }
  return LEVELS.map(() => null);
}

function saveBestTimes(bestTimes) {
  try {
    window.localStorage.setItem('lantern-labyrinth-best', JSON.stringify(bestTimes));
  } catch (err) {
    // See loadBestTimes.
  }
}

const game = {
  screen: 'title', // title | playing | paused | win
  levelIndex: 0,
  level: LEVELS[0],
  maze: null,
  player: null,
  explored: [],
  trail: [],
  steps: 0,
  elapsedSeconds: 0,
  flasksFound: 0,
  oilBoostSeconds: 0,
  hasKey: false,
  gateOpen: false,
  gateShake: 0,
  gateWarnCooldown: 0,
  toast: '',
  toastSeconds: 0,
  particles: makeParticles(),
  bestTimes: loadBestTimes(),
  newBest: false,
  seed: 1,
  runCount: 0,
  emberRng: makeRng(987654321),
  footstepAlternate: false,
  frozenForShot: false,

  lanternRadiusCells() {
    const boost = this.oilBoostSeconds > 0 ? 1.05 : 0;
    return this.level.lanternCells + boost;
  },

  exploredPercent() {
    let seen = 0;
    let total = 0;
    for (const row of this.explored) {
      for (const cell of row) {
        total++;
        if (cell) seen++;
      }
    }
    return total === 0 ? 0 : Math.round((seen / total) * 100);
  },

  objectiveCell() {
    if (!this.maze) return null;
    if (this.maze.gate && !this.gateOpen && !this.hasKey) return this.maze.keyCell;
    return this.maze.exit;
  },

  objectiveText() {
    if (this.maze.gate && !this.gateOpen && !this.hasKey) {
      return 'A locked gate bars the exit.\nFind the brass key — the\narrow points the way.';
    }
    if (this.maze.gate && !this.gateOpen && this.hasKey) {
      return 'Key in hand! Open the\nlocked gate, then reach\nthe golden EXIT.';
    }
    return 'Reach the golden EXIT gate.\nFollow the arrow, chart\nthe map, beat par time.';
  },
};

function showToast(text, seconds = 2.6) {
  game.toast = text;
  game.toastSeconds = seconds;
}

function chartAroundPlayer() {
  const radius = game.lanternRadiusCells();
  const cx = Math.floor(game.player.x);
  const cy = Math.floor(game.player.y);
  const reach = Math.ceil(radius);
  for (let y = cy - reach; y <= cy + reach; y++) {
    for (let x = cx - reach; x <= cx + reach; x++) {
      if (x < 0 || y < 0 || x >= game.maze.cols || y >= game.maze.rows) continue;
      const dist = Math.hypot(x + 0.5 - game.player.x, y + 0.5 - game.player.y);
      if (dist <= radius) game.explored[y][x] = true;
    }
  }
}

function startLevel(levelIndex, seed) {
  game.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
  game.level = levelByIndex(game.levelIndex);
  game.seed = seed;
  game.maze = generateMaze(game.level, seed);
  game.player = makePlayer(game.maze.start);
  game.explored = Array.from({ length: game.maze.rows }, () => Array(game.maze.cols).fill(false));
  game.trail = [{ x: game.player.x, y: game.player.y }];
  game.steps = 0;
  game.elapsedSeconds = 0;
  game.flasksFound = 0;
  game.oilBoostSeconds = 0;
  game.hasKey = false;
  game.gateOpen = !game.maze.gate;
  game.gateShake = 0;
  game.gateWarnCooldown = 0;
  game.particles = makeParticles();
  game.newBest = false;
  chartAroundPlayer();
}

function beginRun(levelIndex) {
  game.runCount++;
  const seed = hashSeed(`lantern-${levelIndex}-${Date.now()}-${game.runCount}`);
  startLevel(levelIndex, seed);
  game.screen = 'playing';
  showToast(`Level ${levelIndex + 1} · ${game.level.name} — find the EXIT!`);
}

function finishRun() {
  game.screen = 'win';
  sounds.reachExit();
  burst(game.particles, game.maze.exit.x + 0.5, game.maze.exit.y + 0.5, 90, game.emberRng, 45);
  burst(game.particles, game.player.x, game.player.y, 40, game.emberRng, 165);
  const previousBest = game.bestTimes[game.levelIndex];
  if (!previousBest || game.elapsedSeconds < previousBest) {
    game.bestTimes[game.levelIndex] = game.elapsedSeconds;
    game.newBest = true;
    saveBestTimes(game.bestTimes);
  }
}

function checkPickupsAndExit() {
  const { player, maze } = game;
  for (const flask of maze.flasks) {
    if (flask.taken) continue;
    if (Math.hypot(flask.x + 0.5 - player.x, flask.y + 0.5 - player.y) < 0.55) {
      flask.taken = true;
      game.flasksFound++;
      game.oilBoostSeconds = 12;
      sounds.pickUpOil();
      burst(game.particles, flask.x + 0.5, flask.y + 0.5, 26, game.emberRng, 42);
      showToast('Oil flask! Your lantern light widens.');
    }
  }
  if (maze.keyCell && !game.hasKey && !game.gateOpen) {
    if (Math.hypot(maze.keyCell.x + 0.5 - player.x, maze.keyCell.y + 0.5 - player.y) < 0.6) {
      game.hasKey = true;
      sounds.pickUpKey();
      burst(game.particles, maze.keyCell.x + 0.5, maze.keyCell.y + 0.5, 34, game.emberRng, 50);
      showToast('Brass key found! Head for the locked gate.');
    }
  }
  if (maze.gate && !game.gateOpen) {
    const distToGate = Math.hypot(maze.gate.x + 0.5 - player.x, maze.gate.y + 0.5 - player.y);
    if (distToGate < 1.25 && game.hasKey) {
      game.gateOpen = true;
      game.hasKey = false;
      sounds.gateOpens();
      burst(game.particles, maze.gate.x + 0.5, maze.gate.y + 0.5, 44, game.emberRng, 275);
      showToast('The gate swings open. The EXIT is near!');
    } else if (distToGate < 1.1 && game.gateWarnCooldown <= 0) {
      game.gateShake = 1;
      game.gateWarnCooldown = 2.2;
      sounds.gateLocked();
      showToast('Locked. The brass key is hidden in a dead end.');
    }
  }
  if (Math.hypot(maze.exit.x + 0.5 - player.x, maze.exit.y + 0.5 - player.y) < 0.62) {
    finishRun();
  }
}

function updatePlaying(dt) {
  game.elapsedSeconds += dt;
  if (game.oilBoostSeconds > 0) game.oilBoostSeconds = Math.max(0, game.oilBoostSeconds - dt);
  if (game.gateShake > 0) game.gateShake = Math.max(0, game.gateShake - dt * 2.2);
  if (game.gateWarnCooldown > 0) game.gateWarnCooldown -= dt;

  const want = input.movementVector(game.player);
  if (want.active) {
    const speed = game.player.speedCellsPerSecond;
    const result = movePlayer(
      game.player, game.maze, !game.gateOpen,
      want.vx * speed, want.vy * speed, dt,
    );
    if (result.enteredNewCell) {
      game.steps++;
      game.trail.push({ x: game.player.cellX + 0.5, y: game.player.cellY + 0.5 });
      game.footstepAlternate = !game.footstepAlternate;
      sounds.footstep(game.footstepAlternate);
      chartAroundPlayer();
    }
    if (result.bumped && game.player.bumpCooldown <= 0) {
      game.player.bumpCooldown = 0.28;
      sounds.bumpWall();
    }
    if (result.moved > 0) chartAroundPlayer();
  }
  if (game.player.bumpCooldown > 0) game.player.bumpCooldown -= dt;

  // Lantern embers drift up while you walk the dark.
  if (game.emberRng() < dt * 14) {
    spawnEmber(game.particles, game.player.x, game.player.y - 0.25, game.emberRng);
  }
  checkPickupsAndExit();
}

let buttons = makeButtons();
function handleButton(id) {
  unlockAudio();
  sounds.uiClick();
  if (id.startsWith('level-')) {
    beginRun(Number(id.slice('level-'.length)));
  } else if (id === 'play') {
    beginRun(game.levelIndex);
  } else if (id === 'resume') {
    game.screen = 'playing';
  } else if (id === 'restart' || id === 'replay') {
    beginRun(game.levelIndex);
  } else if (id === 'next') {
    beginRun(Math.min(LEVELS.length - 1, game.levelIndex + 1));
  } else if (id === 'menu') {
    game.screen = 'title';
  }
}

function toMazeCoords(px, py) {
  const layout = mazeLayout(game.maze);
  return {
    x: (px - layout.originX) / layout.cellPx,
    y: (py - layout.originY) / layout.cellPx,
  };
}

const input = makeInput(canvas, toMazeCoords, {
  onKey(code) {
    unlockAudio();
    if (code === 'KeyM') {
      game.screen = 'title';
      return;
    }
    if (game.screen === 'title') {
      if (code === 'Enter' || code === 'Space') beginRun(game.levelIndex);
      const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(code);
      if (digit >= 0) beginRun(digit);
    } else if (game.screen === 'playing') {
      if (code === 'KeyP' || code === 'Escape') game.screen = 'paused';
      if (code === 'KeyR') beginRun(game.levelIndex);
    } else if (game.screen === 'paused') {
      if (code === 'KeyP' || code === 'Escape' || code === 'Enter') game.screen = 'playing';
      if (code === 'KeyR') beginRun(game.levelIndex);
    } else if (game.screen === 'win') {
      if (code === 'KeyN' || code === 'Enter') {
        if (game.levelIndex < LEVELS.length - 1) beginRun(game.levelIndex + 1);
      }
      if (code === 'KeyR') beginRun(game.levelIndex);
    }
  },
  onPointerDown(px, py) {
    unlockAudio();
    for (const button of buttons) {
      if (px >= button.x && px <= button.x + button.w && py >= button.y && py <= button.y + button.h) {
        handleButton(button.id);
        return;
      }
    }
  },
});

// ---- Deterministic screenshot states (?shot=play|title|level3|win) ----
// These pose the real game mid-run: the keeper part-way along the true
// solution route, the map charted behind them, the clock mid-count.
function poseAlongSolution(fraction) {
  const path = shortestPath(
    game.maze.cells, game.maze.cols, game.maze.rows, game.maze.start, game.maze.exit,
  );
  const upto = Math.max(2, Math.floor(path.length * fraction));
  game.trail = [];
  for (let i = 0; i <= upto && i < path.length; i++) {
    const cell = path[i];
    game.player.x = cell.x + 0.5;
    game.player.y = cell.y + 0.5;
    game.player.cellX = cell.x;
    game.player.cellY = cell.y;
    game.trail.push({ x: cell.x + 0.5, y: cell.y + 0.5 });
    chartAroundPlayer();
  }
  const here = path[Math.min(upto, path.length - 1)];
  const next = path[Math.min(upto + 1, path.length - 1)];
  game.player.facing = Math.atan2(next.y - here.y, next.x - here.x);
  game.steps = upto + 14; // a few wrong turns happened on the way
  return path;
}

function setupShotState(shot, seed) {
  game.frozenForShot = true;
  game.bestTimes = [38.4, 64.2, null, null, null];
  if (shot === 'title') {
    startLevel(0, seed);
    poseAlongSolution(0.35);
    game.elapsedSeconds = 24.6;
    game.screen = 'title';
  } else if (shot === 'level3') {
    startLevel(2, seed);
    // Pose on the way to the key: chart the solution, then stand near it.
    poseAlongSolution(0.45);
    if (game.maze.keyCell) {
      const keyPath = shortestPath(
        game.maze.cells, game.maze.cols, game.maze.rows, game.maze.start, game.maze.keyCell,
      );
      game.trail = keyPath.map((cell) => ({ x: cell.x + 0.5, y: cell.y + 0.5 }));
      for (const cell of keyPath) {
        game.player.x = cell.x + 0.5;
        game.player.y = cell.y + 0.5;
        chartAroundPlayer();
      }
      const beforeKey = keyPath[Math.max(0, keyPath.length - 3)];
      game.player.x = beforeKey.x + 0.5;
      game.player.y = beforeKey.y + 0.5;
      game.player.cellX = beforeKey.x;
      game.player.cellY = beforeKey.y;
      game.player.facing = Math.atan2(
        game.maze.keyCell.y - beforeKey.y, game.maze.keyCell.x - beforeKey.x,
      );
      game.steps = keyPath.length + 19;
    }
    game.elapsedSeconds = 78.3;
    game.flasksFound = 1;
    game.oilBoostSeconds = 8;
    game.screen = 'playing';
    showToast('The brass key glints ahead — the gate is locked.', 99);
  } else if (shot === 'win') {
    startLevel(0, seed);
    poseAlongSolution(1);
    game.player.x = game.maze.exit.x + 0.5;
    game.player.y = game.maze.exit.y + 0.5;
    chartAroundPlayer();
    game.elapsedSeconds = 36.8;
    game.steps = game.maze.solution.length + 11;
    game.flasksFound = 1;
    game.bestTimes[0] = 36.8;
    game.newBest = true;
    burst(game.particles, game.maze.exit.x + 0.5, game.maze.exit.y + 0.5, 70, game.emberRng, 45);
    for (const p of game.particles) p.life = p.maxLife * 0.35;
    game.screen = 'win';
  } else {
    // 'play', the cover: mid-run on level 1, map half charted behind you.
    startLevel(0, seed);
    poseAlongSolution(0.52);
    game.elapsedSeconds = 42.3;
    game.flasksFound = 1;
    game.oilBoostSeconds = 7;
    game.screen = 'playing';
    showToast('Oil flask! Your lantern light widens.', 99);
  }
}

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
if (shotParam) {
  setupShotState(shotParam, Number(params.get('seed') || 7));
} else {
  startLevel(0, hashSeed(`lantern-title-${Date.now()}`));
  poseAlongSolution(0.3);
  game.screen = 'title';
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  const timeSeconds = now / 1000;

  if (!game.frozenForShot) {
    if (game.screen === 'playing') updatePlaying(dt);
    if (game.toastSeconds > 0) game.toastSeconds -= dt;
    updateParticles(game.particles, dt);
  }

  buttons = makeButtons();
  drawBackdrop(ctx, timeSeconds);
  drawMazeScene(ctx, game, timeSeconds);
  drawTopBar(ctx, game);
  drawMinimap(ctx, game, timeSeconds);
  drawSidebarCard(ctx, game);
  if (game.screen === 'playing' || game.screen === 'paused') drawToast(ctx, game);
  if (game.screen === 'title') drawTitleScreen(ctx, game, buttons, timeSeconds);
  if (game.screen === 'paused') drawPauseScreen(ctx, game, buttons);
  if (game.screen === 'win') drawWinScreen(ctx, game, buttons, timeSeconds);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
