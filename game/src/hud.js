// hud.js — the run, timed and counted: a big clock that never stops while
// you play (wrong turns cost time), a step counter, the level name, best
// times, and the sidebar card with the current objective and controls.

import { SIDEBAR, VIEW, drawBrassKey } from './renderer.js';

export function formatTime(seconds) {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  const whole = Math.floor(rest);
  const tenths = Math.floor((rest - whole) * 10);
  return `${minutes}:${String(whole).padStart(2, '0')}.${tenths}`;
}

function panel(ctx, x, y, w, h, stroke) {
  ctx.fillStyle = 'rgba(10, 16, 48, 0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function statBlock(ctx, x, y, label, value, valueColor) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = valueColor;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText(value, x, y + 30);
}

export function drawTopBar(ctx, game) {
  panel(ctx, 16, 14, VIEW.width - 32, 66, 'rgba(245, 176, 65, 0.4)');
  // Lantern mark + title.
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath();
  ctx.arc(52, 47, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2a12';
  ctx.fillRect(44, 28, 16, 6);
  ctx.fillRect(44, 60, 16, 5);
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.ellipse(52, 48, 4.5, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f3e5c3';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText('Lantern Labyrinth', 78, 38);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '16px Georgia, serif';
  ctx.fillText(`Level ${game.levelIndex + 1} · ${game.level.name} · ${game.maze.cols}×${game.maze.rows}`, 79, 64);

  statBlock(ctx, 520, 30, 'TIME — WRONG TURNS COST YOU', formatTime(game.elapsedSeconds), '#ffd97a');
  statBlock(ctx, 800, 30, 'STEPS', String(game.steps), '#5eead4');
  const best = game.bestTimes[game.levelIndex];
  statBlock(ctx, 960, 30, 'BEST TIME', best ? formatTime(best) : '--:--', '#f3e5c3');
  statBlock(ctx, 1120, 30, 'PAR', formatTime(game.level.parSeconds), '#c4b5fd');
}

export function drawSidebarCard(ctx, game) {
  const x = SIDEBAR.x;
  const y = SIDEBAR.y + 266;
  const w = SIDEBAR.width;
  const h = SIDEBAR.height - 266;
  panel(ctx, x, y, w, h, 'rgba(94, 234, 212, 0.35)');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#f3e5c3';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Objective', x + 18, y + 30);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#dbe7ff';
  const objectiveLines = game.objectiveText().split('\n');
  objectiveLines.forEach((line, i) => {
    ctx.fillText(line, x + 18, y + 60 + i * 23);
  });

  let cursorY = y + 60 + objectiveLines.length * 23 + 16;
  // Oil: lantern radius boost meter.
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('LANTERN OIL', x + 18, cursorY);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x + 18, cursorY + 14, w - 36, 16, 8);
  ctx.fill();
  const oilFrac = Math.min(1, game.oilBoostSeconds / 12);
  if (oilFrac > 0) {
    const gradient = ctx.createLinearGradient(x + 18, 0, x + w - 18, 0);
    gradient.addColorStop(0, '#f59e0b');
    gradient.addColorStop(1, '#ffd97a');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.roundRect(x + 18, cursorY + 14, (w - 36) * oilFrac, 16, 8);
    ctx.fill();
  }
  ctx.fillStyle = '#dbe7ff';
  ctx.font = '15px Georgia, serif';
  ctx.fillText(
    game.oilBoostSeconds > 0
      ? `Bright! Light widened (${Math.ceil(game.oilBoostSeconds)}s)`
      : `Flasks found: ${game.flasksFound} / ${game.maze.flasks.length}`,
    x + 18, cursorY + 48,
  );
  cursorY += 76;

  // Key status, when the level has one.
  if (game.maze.gate) {
    ctx.fillStyle = '#9fb4d8';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText('BRASS KEY', x + 18, cursorY);
    if (game.hasKey || game.gateOpen) {
      drawBrassKey(ctx, x + 46, cursorY + 30, 34, -0.4);
      ctx.fillStyle = '#ffd97a';
      ctx.font = 'bold 17px Georgia, serif';
      ctx.fillText(game.gateOpen ? 'Gate open!' : 'In your pocket', x + 84, cursorY + 30);
    } else {
      ctx.fillStyle = '#dbe7ff';
      ctx.font = '16px Georgia, serif';
      ctx.fillText('Hidden in a dead end…', x + 18, cursorY + 30);
    }
    cursorY += 62;
  }

  ctx.strokeStyle = 'rgba(159, 180, 216, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 18, cursorY);
  ctx.lineTo(x + w - 18, cursorY);
  ctx.stroke();
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('CONTROLS', x + 18, cursorY + 22);
  ctx.fillStyle = '#dbe7ff';
  ctx.font = '16px Georgia, serif';
  const controls = [
    'WASD / arrows — walk',
    'Hold mouse — walk to pointer',
    'P — pause    R — restart maze',
    'M — menu     N — next level',
  ];
  controls.forEach((line, i) => {
    ctx.fillText(line, x + 18, cursorY + 48 + i * 23);
  });
}

export function drawToast(ctx, game) {
  if (!game.toast || game.toastSeconds <= 0) return;
  const alpha = Math.min(1, game.toastSeconds / 0.4);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 24px Georgia, serif';
  const width = ctx.measureText(game.toast).width + 48;
  const x = (VIEW.width - 300) / 2 - width / 2 + 10;
  const y = 118;
  ctx.fillStyle = 'rgba(20, 16, 48, 0.92)';
  ctx.beginPath();
  ctx.roundRect(x, y, width, 48, 12);
  ctx.fill();
  ctx.strokeStyle = '#f5b041';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd97a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.toast, x + width / 2, y + 25);
  ctx.restore();
}
