// All drawing: the board with its terrain, move and threat overlays,
// unit silhouettes, the side panel with forecast and log, and the title,
// chapter and end screens. Pure canvas, no images — every shape is drawn
// from code so the game ships as plain text files.

import { BOARD_X, BOARD_Y, CLASSES, COLS, PANEL_X, ROWS, TERRAIN, TILE, VIEW_H, VIEW_W } from './config.js';
import { aliveUnits, terrainKindAt } from './state.js';
import { key } from './pathfinding.js';

export const BUTTONS = {
  endTurn: { x: PANEL_X, y: 640, w: 150, h: 44, label: 'End Turn (E)' },
  wait: { x: PANEL_X + 162, y: 640, w: 150, h: 44, label: 'Wait (W)' },
  start: { x: VIEW_W / 2 - 150, y: 470, w: 300, h: 58, label: 'Begin the Campaign' },
  next: { x: VIEW_W / 2 - 150, y: 470, w: 300, h: 58, label: 'Next Chapter' },
  retry: { x: VIEW_W / 2 - 150, y: 470, w: 300, h: 58, label: 'Try Again' },
};

function tileCenter(x, y) {
  return { cx: BOARD_X + x * TILE + TILE / 2, cy: BOARD_Y + y * TILE + TILE / 2 };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#1d2433');
  grad.addColorStop(1, '#12161f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Drifting embers.
  ctx.fillStyle = 'rgba(255, 150, 60, 0.5)';
  const t = performance.now() / 1000;
  for (let i = 0; i < 36; i++) {
    const ex = ((i * 173 + t * (6 + (i % 5) * 3)) % VIEW_W);
    const ey = VIEW_H - ((i * 97 + t * (14 + (i % 7) * 4)) % VIEW_H);
    ctx.globalAlpha = 0.25 + 0.35 * Math.abs(Math.sin(t + i));
    ctx.beginPath();
    ctx.arc(ex, ey, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTerrainTile(ctx, kind, x, y) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const terrain = TERRAIN[kind];
  ctx.fillStyle = terrain.color;
  ctx.fillRect(px, py, TILE, TILE);
  // Checker shading so the grid reads at a glance.
  if ((x + y) % 2 === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(px, py, TILE, TILE);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  const { cx, cy } = tileCenter(x, y);

  if (kind === 'forest') {
    for (const [ox, oy, s] of [[-14, 8, 1], [12, 10, 0.85], [0, -10, 1.1]]) {
      ctx.fillStyle = '#5a4028';
      ctx.fillRect(cx + ox - 2, cy + oy + 8 * s, 4, 8 * s);
      ctx.fillStyle = '#2c5226';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - 18 * s);
      ctx.lineTo(cx + ox - 13 * s, cy + oy + 10 * s);
      ctx.lineTo(cx + ox + 13 * s, cy + oy + 10 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a6b31';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - 18 * s);
      ctx.lineTo(cx + ox - 8 * s, cy + oy + 2 * s);
      ctx.lineTo(cx + ox + 8 * s, cy + oy + 2 * s);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'hill') {
    ctx.fillStyle = '#8f7a4c';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + TILE - 10);
    ctx.lineTo(cx - 6, py + 16);
    ctx.lineTo(cx + 12, py + TILE - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9b47e';
    ctx.beginPath();
    ctx.moveTo(cx + 2, py + TILE - 10);
    ctx.lineTo(cx + 16, py + 26);
    ctx.lineTo(px + TILE - 4, py + TILE - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(cx - 6, py + 16);
    ctx.lineTo(cx - 11, py + 26);
    ctx.lineTo(cx - 1, py + 26);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'fort') {
    ctx.fillStyle = '#6e6353';
    ctx.fillRect(px + 8, py + 14, TILE - 16, TILE - 22);
    ctx.fillStyle = '#857863';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 13, py + 6, 8, 12);
    ctx.fillStyle = '#4a4234';
    ctx.fillRect(cx - 7, py + TILE - 26, 14, 18);
    ctx.fillStyle = '#c94a3a';
    ctx.beginPath();
    ctx.moveTo(cx, py + 6);
    ctx.lineTo(cx + 14, py + 11);
    ctx.lineTo(cx, py + 16);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'river') {
    ctx.strokeStyle = 'rgba(190, 225, 255, 0.55)';
    ctx.lineWidth = 2;
    const t = performance.now() / 600;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18;
      ctx.beginPath();
      for (let wx = 0; wx <= TILE; wx += 8) {
        const yy = wy + Math.sin(t + (px + wx) / 14 + i) * 2.5;
        if (wx === 0) ctx.moveTo(px + wx, yy);
        else ctx.lineTo(px + wx, yy);
      }
      ctx.stroke();
    }
    ctx.lineWidth = 1;
  } else if (kind === 'bridge') {
    ctx.fillStyle = '#7d5f3a';
    ctx.fillRect(px, py + 8, TILE, TILE - 16);
    ctx.fillStyle = '#96754a';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + 4 + i * 12, py + 10, 9, TILE - 20);
    ctx.fillStyle = '#5f4729';
    ctx.fillRect(px, py + 6, TILE, 4);
    ctx.fillRect(px, py + TILE - 10, TILE, 4);
  }
}

// Distinct silhouette per class so units read without labels.
function drawUnitShape(ctx, unit, cx, cy, r) {
  const cls = CLASSES[unit.cls];
  ctx.fillStyle = cls.color;
  ctx.strokeStyle = cls.dark;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (unit.cls === 'knight' || unit.cls === 'warlord') {
    // Shield.
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.85, cy - r * 0.55);
    ctx.lineTo(cx + r * 0.85, cy + r * 0.25);
    ctx.quadraticCurveTo(cx + r * 0.8, cy + r * 0.85, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.8, cy + r * 0.85, cx - r * 0.85, cy + r * 0.25);
    ctx.lineTo(cx - r * 0.85, cy - r * 0.55);
    ctx.closePath();
  } else if (unit.cls === 'archer') {
    // Arrowhead.
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.8, cy + r * 0.8);
    ctx.lineTo(cx, cy + r * 0.35);
    ctx.lineTo(cx - r * 0.8, cy + r * 0.8);
    ctx.closePath();
  } else if (unit.cls === 'mage' || unit.cls === 'hexer') {
    // Star.
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.48;
      const px = cx + Math.cos(angle) * rad;
      const py = cy + Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (unit.cls === 'cleric') {
    // Cross.
    const a = r * 0.38;
    ctx.moveTo(cx - a, cy - r);
    ctx.lineTo(cx + a, cy - r);
    ctx.lineTo(cx + a, cy - a);
    ctx.lineTo(cx + r, cy - a);
    ctx.lineTo(cx + r, cy + a);
    ctx.lineTo(cx + a, cy + a);
    ctx.lineTo(cx + a, cy + r);
    ctx.lineTo(cx - a, cy + r);
    ctx.lineTo(cx - a, cy + a);
    ctx.lineTo(cx - r, cy + a);
    ctx.lineTo(cx - r, cy - a);
    ctx.lineTo(cx - a, cy - a);
    ctx.closePath();
  } else if (unit.cls === 'scout') {
    // Diamond.
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.7, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.7, cy);
    ctx.closePath();
  } else {
    ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1;
}

function drawUnit(ctx, state, unit, view) {
  const { cx, cy } = tileCenter(unit.x, unit.y);
  const bob = unit.acted ? 0 : Math.sin(performance.now() / 350 + unit.id) * 1.6;
  // Team ring on the ground.
  ctx.fillStyle = unit.side === 'hero' ? 'rgba(70, 140, 255, 0.35)' : 'rgba(230, 60, 45, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 22, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  if (unit.acted && unit.side === 'hero') ctx.globalAlpha = 0.45;
  drawUnitShape(ctx, unit, cx, cy - 4 + bob, 21);
  ctx.globalAlpha = 1;
  // Class glyph.
  ctx.fillStyle = '#1a1f2a';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(CLASSES[unit.cls].glyph, cx, cy - 3 + bob);
  // HP bar.
  const w = 46;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(cx - w / 2 - 1, cy + 17, w + 2, 8);
  ctx.fillStyle = frac > 0.5 ? '#5ec95e' : frac > 0.25 ? '#e8b93a' : '#e04a3a';
  ctx.fillRect(cx - w / 2, cy + 18, w * frac, 6);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.fillText(`${unit.hp}`, cx, cy + 21.5);
  // Level pips for heroes.
  if (unit.side === 'hero' && unit.level > 1) {
    ctx.fillStyle = '#ffd75e';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText('★'.repeat(Math.min(5, unit.level - 1)), cx, cy - 30 + bob);
  }
  if (view.selectedId === unit.id) {
    ctx.strokeStyle = '#ffd75e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 29 + Math.sin(performance.now() / 200) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  if (view.targetIds && view.targetIds.has(unit.id)) {
    ctx.strokeStyle = unit.side === 'enemy' ? '#ff5a4a' : '#8fe388';
    ctx.lineWidth = 3;
    const px = BOARD_X + unit.x * TILE;
    const py = BOARD_Y + unit.y * TILE;
    const c = 13;
    for (const [ox, oy, sx, sy] of [[0, 0, 1, 1], [TILE, 0, -1, 1], [0, TILE, 1, -1], [TILE, TILE, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(px + ox + sx * c, py + oy);
      ctx.lineTo(px + ox, py + oy);
      ctx.lineTo(px + ox, py + oy + sy * c);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
  }
}

function drawBoard(ctx, state, view) {
  // Frame.
  ctx.fillStyle = '#0d1017';
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, COLS * TILE + 16, ROWS * TILE + 16, 10);
  ctx.fill();
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainTile(ctx, terrainKindAt(state, x, y), x, y);
  }
  // Threat overlay (where the selected unit could strike after moving).
  if (view.threat) {
    ctx.fillStyle = 'rgba(230, 60, 45, 0.16)';
    for (const k of view.threat) {
      const [x, y] = k.split(',').map(Number);
      if (view.reach && view.reach.dist.has(k)) continue;
      ctx.fillRect(BOARD_X + x * TILE + 1, BOARD_Y + y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
  // Move overlay.
  if (view.reach) {
    for (const k of view.reach.dist.keys()) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(80, 160, 255, 0.38)';
      ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160, 205, 255, 0.7)';
      ctx.strokeRect(BOARD_X + x * TILE + 2.5, BOARD_Y + y * TILE + 2.5, TILE - 5, TILE - 5);
    }
  }
  // Path preview to the hovered tile.
  if (view.path && view.path.length > 1) {
    ctx.strokeStyle = 'rgba(255, 215, 94, 0.9)';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    view.path.forEach((p, i) => {
      const { cx, cy } = tileCenter(p.x, p.y);
      if (i === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
  }
  // Cursor.
  if (view.cursor) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(BOARD_X + view.cursor.x * TILE + 3, BOARD_Y + view.cursor.y * TILE + 3, TILE - 6, TILE - 6);
    ctx.lineWidth = 1;
  }
  for (const unit of state.units) {
    if (unit.hp > 0) drawUnit(ctx, state, unit, view);
  }
  // Floating damage numbers.
  const now = performance.now();
  state.floaters = state.floaters.filter((f) => now - f.born < 1100);
  for (const f of state.floaters) {
    const age = (now - f.born) / 1100;
    const { cx, cy } = tileCenter(f.x, f.y);
    ctx.globalAlpha = 1 - age;
    ctx.fillStyle = f.color;
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 4;
    const fy = cy - 34 - age * 34;
    ctx.strokeText(f.text, cx, fy);
    ctx.fillText(f.text, cx, fy);
    ctx.lineWidth = 1;
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lineHeight;
}

function drawButton(ctx, btn, enabled, hovered) {
  ctx.fillStyle = !enabled ? '#2a2f3a' : hovered ? '#8a5a2a' : '#5f4423';
  roundRect(ctx, btn.x, btn.y, btn.w, btn.h, 8);
  ctx.fill();
  ctx.strokeStyle = enabled ? '#d8b25a' : '#4a505e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = enabled ? '#ffe9b8' : '#7a8090';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
}

function drawUnitCard(ctx, state, unit, y) {
  const cls = CLASSES[unit.cls];
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  roundRect(ctx, PANEL_X, y, 312, 118, 10);
  ctx.fill();
  drawUnitShape(ctx, unit, PANEL_X + 36, y + 40, 24);
  ctx.fillStyle = '#1a1f2a';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(cls.glyph, PANEL_X + 36, y + 41);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(`${unit.name}`, PANEL_X + 72, y + 26);
  ctx.fillStyle = '#aeb8c8';
  ctx.font = '15px Georgia, serif';
  const side = unit.side === 'hero' ? `Lv ${unit.level} ${cls.label}` : cls.label;
  ctx.fillText(side, PANEL_X + 72, y + 48);
  ctx.fillStyle = '#dfe6f2';
  ctx.font = '16px Georgia, serif';
  const range = cls.range[0] === cls.range[1] ? `${cls.range[0]}` : `${cls.range[0]}–${cls.range[1]}`;
  ctx.fillText(`HP ${unit.hp}/${unit.maxHp}   ATK ${unit.atk}   DEF ${unit.def}`, PANEL_X + 16, y + 78);
  ctx.fillText(`Move ${unit.move}   Range ${range}   Crit ${cls.crit}%`, PANEL_X + 16, y + 100);
  if (unit.side === 'hero') {
    ctx.fillStyle = '#8a94a8';
    ctx.font = '13px Georgia, serif';
    ctx.fillText(`XP ${unit.xp}/100`, PANEL_X + 236, y + 100);
  }
  return y + 128;
}

function drawForecast(ctx, view, y) {
  const fc = view.forecast;
  if (!fc) return y;
  ctx.fillStyle = 'rgba(120, 40, 30, 0.35)';
  roundRect(ctx, PANEL_X, y, 312, 104, 10);
  ctx.fill();
  ctx.strokeStyle = '#e07a5a';
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd9c9';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(fc.title, PANEL_X + 14, y + 24);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#ffffff';
  let yy = y + 48;
  for (const line of fc.lines) {
    ctx.fillText(line, PANEL_X + 14, yy);
    yy += 22;
  }
  return y + 114;
}

function drawPanel(ctx, state, view) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Chapter + turn banner above the board.
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(state.chapter.title, BOARD_X, 42);
  ctx.fillStyle = '#aeb8c8';
  ctx.font = '16px Georgia, serif';
  ctx.fillText(state.chapter.objective, BOARD_X, 68);
  const phaseText = state.phase === 'hero'
    ? `Turn ${state.turn} — Your move`
    : state.phase === 'enemy'
      ? `Turn ${state.turn} — Enemy phase`
      : state.phase === 'won' ? 'Victory' : 'Defeat';
  ctx.fillStyle = state.phase === 'hero' ? '#8fe388' : '#ff9a8a';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(phaseText, BOARD_X + COLS * TILE, 42);
  ctx.textAlign = 'left';
  const heroesLeft = aliveUnits(state, 'hero').length;
  const enemiesLeft = aliveUnits(state, 'enemy').length;
  ctx.fillStyle = '#aeb8c8';
  ctx.font = '16px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Heroes ${heroesLeft}  ·  Enemies ${enemiesLeft}`, BOARD_X + COLS * TILE, 68);
  ctx.textAlign = 'left';

  let y = BOARD_Y;
  const focus = view.focusUnit;
  if (focus) y = drawUnitCard(ctx, state, focus, y);
  y = drawForecast(ctx, view, y);

  // Hint line.
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'italic 15px Georgia, serif';
  y = wrapText(ctx, view.hint || '', PANEL_X, y + 6, 312, 20) + 4;

  // Battle log.
  ctx.fillStyle = '#8a94a8';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('BATTLE LOG', PANEL_X, y + 8);
  ctx.font = '14.5px Georgia, serif';
  ctx.fillStyle = '#c8d2e2';
  const lines = state.log.slice(-7);
  let ly = y + 32;
  for (const line of lines) {
    ly = wrapText(ctx, line, PANEL_X, ly, 312, 19);
  }

  const heroTurn = state.phase === 'hero' && !view.busy;
  drawButton(ctx, BUTTONS.endTurn, heroTurn, view.hoverButton === 'endTurn');
  drawButton(ctx, BUTTONS.wait, heroTurn && !!view.selectedId, view.hoverButton === 'wait');

  // Terrain legend under the board.
  ctx.textAlign = 'left';
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#8a94a8';
  ctx.fillText('Forest −3 dmg · Highland +1 range · Fort heals 4 · River blocks', BOARD_X, BOARD_Y + ROWS * TILE + 34);
}

function drawTitle(ctx, view) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb13a';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('EMBERFALL', VIEW_W / 2, 190);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('T A C T I C S', VIEW_W / 2, 252);
  ctx.fillStyle = '#c8d2e2';
  ctx.font = '19px Georgia, serif';
  ctx.fillText('Five heroes. Two chapters. One burning ford.', VIEW_W / 2, 306);
  ctx.font = '16.5px Georgia, serif';
  ctx.fillStyle = '#93a2ba';
  const lines = [
    'Click a hero to see where they can move (blue) and strike (red).',
    'Hover an enemy for the damage forecast — counters included.',
    'Forests blunt blows, highlands extend range, forts mend wounds.',
    'The enemy pack hunts your weakest hero. Protect the cleric.',
    'Keyboard: arrows move the cursor, Enter selects, E ends the turn.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 352 + i * 27));
  drawButton(ctx, BUTTONS.start, true, view.hoverButton === 'start');
  // Hero silhouettes marching along the bottom.
  const march = ['knight', 'archer', 'mage', 'cleric', 'scout'];
  march.forEach((cls, i) => {
    const fake = { cls, side: 'hero' };
    const cx = VIEW_W / 2 - 240 + i * 120;
    const bob = Math.sin(performance.now() / 300 + i * 1.3) * 4;
    drawUnitShape(ctx, fake, cx, 620 + bob, 30);
    ctx.fillStyle = '#1a1f2a';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText(CLASSES[cls].glyph, cx, 622 + bob);
    ctx.fillStyle = '#aeb8c8';
    ctx.font = '15px Georgia, serif';
    ctx.fillText(CLASSES[cls].label, cx, 672);
  });
}

function drawChapterCard(ctx, state, view) {
  ctx.fillStyle = 'rgba(10, 12, 18, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText(state.chapter.title, VIEW_W / 2, 270);
  ctx.fillStyle = '#c8d2e2';
  ctx.font = '20px Georgia, serif';
  ctx.fillText(state.chapter.intro, VIEW_W / 2, 322);
  ctx.fillStyle = '#ffd75e';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(state.chapter.objective, VIEW_W / 2, 362);
  ctx.fillStyle = '#93a2ba';
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Click anywhere to take the field', VIEW_W / 2, 410);
}

function drawEndScreen(ctx, state, view) {
  const won = state.phase === 'won';
  const finalChapter = state.chapterIndex >= 1;
  ctx.fillStyle = 'rgba(10, 12, 18, 0.8)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd75e' : '#ff7a6a';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText(won ? (finalChapter ? 'THE FORD IS FREE' : 'CHAPTER CLEAR') : 'THE COMPANY FALLS', VIEW_W / 2, 250);
  ctx.fillStyle = '#c8d2e2';
  ctx.font = '20px Georgia, serif';
  const sub = won
    ? finalChapter
      ? `The Ash Warlord is broken in ${state.turn} turns. Emberfall breathes again.`
      : `The bridge is yours in ${state.turn} turns. The fort awaits.`
    : 'The embers scatter. Regroup and try another plan.';
  ctx.fillText(sub, VIEW_W / 2, 304);
  // Surviving heroes and their levels.
  const heroes = aliveUnits(state, 'hero');
  heroes.forEach((hero, i) => {
    const cx = VIEW_W / 2 - (heroes.length - 1) * 70 + i * 140;
    drawUnitShape(ctx, hero, cx, 386, 30);
    ctx.fillStyle = '#1a1f2a';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText(CLASSES[hero.cls].glyph, cx, 388);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = '16px Georgia, serif';
    ctx.fillText(`${hero.name} · Lv ${hero.level}`, cx, 438);
  });
  drawButton(ctx, won && !finalChapter ? BUTTONS.next : BUTTONS.retry, true, view.hoverButton === 'next' || view.hoverButton === 'retry');
}

// view: {screen, reach, threat, path, cursor, selectedId, targetIds,
//        focusUnit, forecast, hint, busy, hoverButton}
export function draw(ctx, state, view) {
  drawBackdrop(ctx);
  if (view.screen === 'title') {
    drawTitle(ctx, view);
    return;
  }
  drawBoard(ctx, state, view);
  drawPanel(ctx, state, view);
  if (view.screen === 'chapter') drawChapterCard(ctx, state, view);
  if (view.screen === 'end') drawEndScreen(ctx, state, view);
}

export { key as tileKey };
