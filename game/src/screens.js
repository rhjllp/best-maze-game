// screens.js — title, pause and victory overlays, with clickable buttons.
// The title shows the labyrinth behind it, dimmed, so the first thing a
// player sees is the maze, the lantern and the golden gate.

import { LEVELS, starsForTime } from './levels.js';
import { formatTime } from './hud.js';
import { VIEW } from './renderer.js';

export function makeButtons() {
  return [];
}

function drawButton(ctx, buttons, id, x, y, w, h, label, sublabel, highlighted) {
  buttons.push({ id, x, y, w, h });
  ctx.fillStyle = highlighted ? 'rgba(245, 176, 65, 0.92)' : 'rgba(16, 26, 64, 0.92)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = highlighted ? '#ffe9a8' : 'rgba(94, 234, 212, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = highlighted ? '#3a2403' : '#f3e5c3';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText(label, x + w / 2, sublabel ? y + h / 2 - 13 : y + h / 2 + 1);
  if (sublabel) {
    ctx.font = '14px Georgia, serif';
    ctx.fillStyle = highlighted ? '#6b4505' : '#9fb4d8';
    ctx.fillText(sublabel, x + w / 2, y + h / 2 + 15);
  }
}

function dimScene(ctx, alpha) {
  ctx.fillStyle = `rgba(4, 6, 22, ${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawBigLantern(ctx, cx, cy, scale, timeSeconds) {
  const flicker = 0.9 + 0.1 * Math.sin(timeSeconds * 9);
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 150 * scale * flicker);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.75)');
  glow.addColorStop(0.45, 'rgba(245, 176, 65, 0.28)');
  glow.addColorStop(1, 'rgba(245, 176, 65, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 160 * scale, cy - 160 * scale, 320 * scale, 320 * scale);
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 5 * scale;
  ctx.beginPath();
  ctx.arc(cx, cy - 58 * scale, 26 * scale, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#3a2a12';
  ctx.beginPath();
  ctx.roundRect(cx - 34 * scale, cy - 58 * scale, 68 * scale, 116 * scale, 10 * scale);
  ctx.fill();
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath();
  ctx.roundRect(cx - 25 * scale, cy - 46 * scale, 50 * scale, 92 * scale, 8 * scale);
  ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 6 * scale, 11 * scale * flicker, 26 * scale * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a12';
  ctx.fillRect(cx - 38 * scale, cy - 66 * scale, 76 * scale, 12 * scale);
  ctx.fillRect(cx - 38 * scale, cy + 54 * scale, 76 * scale, 12 * scale);
}

export function drawTitleScreen(ctx, game, buttons, timeSeconds) {
  dimScene(ctx, 0.62);
  const cx = VIEW.width / 2;
  drawBigLantern(ctx, cx, 168, 1.05, timeSeconds);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f3e5c3';
  ctx.font = 'bold 76px Georgia, serif';
  ctx.shadowColor = 'rgba(245, 176, 65, 0.55)';
  ctx.shadowBlur = 26;
  ctx.fillText('Lantern Labyrinth', cx, 316);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'italic 25px Georgia, serif';
  ctx.fillText('Carry the light · fill the map · beat the clock', cx, 362);
  ctx.fillStyle = '#dbe7ff';
  ctx.font = '19px Georgia, serif';
  ctx.fillText('Your lantern reveals the corridors and charts the map as you walk.', cx, 404);
  ctx.fillText('Oil flasks widen the light. Later mazes hide a brass key for a locked gate.', cx, 432);
  ctx.fillText('The clock never stops — every wrong turn costs you time.', cx, 460);

  // Level select: five doors into five labyrinths.
  const buttonW = 208;
  const gap = 16;
  const totalW = LEVELS.length * buttonW + (LEVELS.length - 1) * gap;
  const startX = cx - totalW / 2;
  LEVELS.forEach((level, i) => {
    const best = game.bestTimes[i];
    drawButton(
      ctx, buttons, `level-${i}`,
      startX + i * (buttonW + gap), 502, buttonW, 86,
      `Level ${i + 1}`,
      `${level.name} ${level.cols}×${level.rows}${best ? ` · ${formatTime(best)}` : ''}`,
      i === game.levelIndex,
    );
  });
  drawButton(ctx, buttons, 'play', cx - 170, 618, 340, 64,
    `▶  Enter Level ${game.levelIndex + 1}`, 'or press Enter', true);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Walk with WASD / arrow keys, or hold the mouse to walk toward the pointer.', cx, 724);
  ctx.fillText('P pauses · R restarts the maze · M returns here', cx, 752);
}

export function drawPauseScreen(ctx, game, buttons) {
  dimScene(ctx, 0.66);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f3e5c3';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('Paused', cx, 268);
  ctx.fillStyle = '#dbe7ff';
  ctx.font = '22px Georgia, serif';
  ctx.fillText(
    `Level ${game.levelIndex + 1} · ${game.level.name} — ${formatTime(game.elapsedSeconds)} · ${game.steps} steps · map ${game.exploredPercent()}% charted`,
    cx, 326,
  );
  drawButton(ctx, buttons, 'resume', cx - 160, 382, 320, 60, 'Resume', 'P or Enter', true);
  drawButton(ctx, buttons, 'restart', cx - 160, 462, 320, 60, 'Restart maze', 'R — a fresh labyrinth', false);
  drawButton(ctx, buttons, 'menu', cx - 160, 542, 320, 60, 'Menu', 'M — choose a level', false);
}

function drawStars(ctx, cx, cy, earned, timeSeconds) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * 92;
    const scale = i < earned ? 1 + 0.08 * Math.sin(timeSeconds * 4 + i) : 1;
    ctx.save();
    ctx.translate(x, cy);
    ctx.scale(scale, scale);
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const angle = -Math.PI / 2 + (p * Math.PI) / 5;
      const radius = p % 2 === 0 ? 38 : 16;
      const sx = Math.cos(angle) * radius;
      const sy = Math.sin(angle) * radius;
      if (p === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    if (i < earned) {
      ctx.fillStyle = '#ffd97a';
      ctx.shadowColor = 'rgba(245, 176, 65, 0.8)';
      ctx.shadowBlur = 22;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#8a5a05';
    } else {
      ctx.fillStyle = 'rgba(90, 100, 140, 0.35)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(159, 180, 216, 0.6)';
    }
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }
}

export function drawWinScreen(ctx, game, buttons, timeSeconds) {
  dimScene(ctx, 0.58);
  const cx = VIEW.width / 2;
  const isFinalLevel = game.levelIndex >= LEVELS.length - 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.shadowColor = 'rgba(245, 176, 65, 0.6)';
  ctx.shadowBlur = 24;
  ctx.fillText(isFinalLevel ? 'The Long Night is lit!' : 'You found the way out!', cx, 196);
  ctx.shadowBlur = 0;
  drawStars(ctx, cx, 282, starsForTime(game.level, game.elapsedSeconds), timeSeconds);

  const stats = [
    ['TIME', formatTime(game.elapsedSeconds)],
    ['STEPS', String(game.steps)],
    ['MAP CHARTED', `${game.exploredPercent()}%`],
    ['OIL FOUND', `${game.flasksFound} / ${game.maze.flasks.length}`],
  ];
  const cardW = 220;
  const gap = 18;
  const totalW = stats.length * cardW + (stats.length - 1) * gap;
  stats.forEach(([label, value], i) => {
    const x = cx - totalW / 2 + i * (cardW + gap);
    ctx.fillStyle = 'rgba(16, 26, 64, 0.94)';
    ctx.beginPath();
    ctx.roundRect(x, 348, cardW, 108, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 176, 65, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#9fb4d8';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(label, x + cardW / 2, 378);
    ctx.fillStyle = '#f3e5c3';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText(value, x + cardW / 2, 420);
  });

  const best = game.bestTimes[game.levelIndex];
  ctx.fillStyle = '#5eead4';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText(
    game.newBest
      ? `A new best time for ${game.level.name}!`
      : `Best on ${game.level.name}: ${best ? formatTime(best) : '—'} · par ${formatTime(game.level.parSeconds)}`,
    cx, 500,
  );

  if (!isFinalLevel) {
    drawButton(ctx, buttons, 'next', cx - 330, 552, 310, 64,
      `Next: Level ${game.levelIndex + 2}`, LEVELS[game.levelIndex + 1].name, true);
  }
  drawButton(ctx, buttons, 'replay', isFinalLevel ? cx - 330 : cx + 20, 552, 310, 64,
    'Replay level', 'R — new maze, same level', isFinalLevel);
  drawButton(ctx, buttons, 'menu', cx - 160, 640, 320, 58, 'Menu', 'M — choose a level', false);
}
