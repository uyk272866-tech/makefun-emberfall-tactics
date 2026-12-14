import { TILE, COLS, ROWS, BOARD_X, BOARD_Y, TERRAIN, CLASSES } from './config.js';
import { forecast } from './combat.js';

export const END_TURN_RECT = { x: 836, y: 438, w: 276, h: 40 };
export const RESTART_RECT = { x: 1041, y: 486, w: 71, h: 24 };
export const START_RECT = { x: 396, y: 556, w: 360, h: 54 };
export const NEXT_RECT = { x: 426, y: 420, w: 300, h: 48 };

const W = 1152;
const H = 720;
const PANEL_X = 816;
const PANEL_W = 312;
const FONT = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

function rr(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function tileXY(x, y) {
  return { x: BOARD_X + x * TILE, y: BOARD_Y + y * TILE };
}

function hash(x, y = 0, seed = 0) {
  let n = Math.imul((x | 0) + 374761393, 668265263);
  n = Math.imul(n ^ ((y | 0) + seed * 1013), 2246822519);
  n = Math.imul(n ^ (n >>> 13), 3266489917);
  n ^= n >>> 16;
  return (n >>> 0) / 4294967295;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function unitId(unit) {
  return unit?.id ?? unit?.name ?? `${unit?.cls || unit?.class || 'unit'}-${unit?.x}-${unit?.y}`;
}

function unitClass(unit) {
  return unit?.cls ?? unit?.class ?? unit?.type ?? 'knight';
}

function unitName(unit) {
  return unit?.name ?? CLASSES[unitClass(unit)]?.name ?? 'Unit';
}

function isEnemy(unit) {
  return unit?.side === 'enemy' || unit?.team === 'enemy' || unit?.faction === 'enemy' || unit?.enemy === true;
}

function unitList(game) {
  return Array.isArray(game?.units) ? game.units : Array.isArray(game?.roster) ? game.roster : [];
}

function isAlive(unit) {
  return unit && unit.alive !== false && (unit.hp == null || unit.hp > 0);
}

function tileTerrain(game, x, y) {
  const raw = game?.grid?.[y]?.[x] ?? game?.terrain?.[y]?.[x] ?? game?.map?.[y]?.[x] ?? game?.tiles?.[y]?.[x];
  if (typeof raw === 'string') return raw;
  if (raw && typeof raw === 'object') return raw.type ?? raw.terrain ?? 'plain';
  return 'plain';
}

function terrainData(game, x, y) {
  const key = tileTerrain(game, x, y);
  return { key, data: TERRAIN[key] ?? TERRAIN.plain };
}

function selectedUnit(game) {
  if (game?.selected && typeof game.selected === 'object') return game.selected;
  if (game?.selectedUnit && typeof game.selectedUnit === 'object') return game.selectedUnit;
  const id = game?.selected ?? game?.selectedUnitId;
  return unitList(game).find(u => u.id === id) ?? null;
}

function unitPosition(unit, ui) {
  const anim = ui?.animUnit;
  if (anim?.unit === unit && Number.isFinite(anim.px) && Number.isFinite(anim.py)) {
    return { x: anim.px, y: anim.py };
  }
  const x = Number(unit?.x) || 0;
  const y = Number(unit?.y) || 0;
  return { x: BOARD_X + x * TILE + TILE / 2, y: BOARD_Y + y * TILE + TILE / 2 };
}

function colorAlpha(color, alpha) {
  if (!color) return `rgba(255,255,255,${alpha})`;
  if (color.startsWith('#')) {
    let hex = color.slice(1);
    if (hex.length === 3) hex = hex.split('').map(ch => ch + ch).join('');
    const n = parseInt(hex, 16);
    if (Number.isFinite(n)) return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }
  return color;
}

function drawBackground(ctx, time) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#101625');
  bg.addColorStop(0.52, '#171b2c');
  bg.addColorStop(1, '#0d1220');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(540, 340, 60, 540, 340, 620);
  glow.addColorStop(0, 'rgba(82,62,72,0.13)');
  glow.addColorStop(1, 'rgba(8,10,20,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 34; i++) {
    const seed = hash(i, 17, 9);
    const speed = 0.000012 + seed * 0.000025;
    const x = (hash(i, 3, 4) * W + Math.sin(time * speed + i) * 12 + W) % W;
    const y = (hash(i, 5, 12) * H - (time * (0.005 + seed * 0.009)) % (H + 30) + H + 30) % H;
    const pulse = 0.28 + 0.48 * (0.5 + 0.5 * Math.sin(time / 420 + i));
    ctx.globalAlpha = pulse;
    ctx.fillStyle = i % 4 === 0 ? '#ffbd67' : '#dc7148';
    ctx.beginPath();
    ctx.arc(x, y, 1 + seed * 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const vignette = ctx.createRadialGradient(W / 2, H / 2, 220, W / 2, H / 2, 760);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(3,5,14,0.62)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}

function drawPlain(ctx, x, y, px, py) {
  const g = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
  g.addColorStop(0, '#617752');
  g.addColorStop(1, '#3d5946');
  ctx.fillStyle = g;
  ctx.fillRect(px, py, TILE, TILE);
  for (let i = 0; i < 9; i++) {
    const hx = hash(x * 17 + i, y * 31 + i, 3);
    const hy = hash(x * 13 + i, y * 23 + i, 6);
    ctx.fillStyle = i % 2 ? 'rgba(197,177,110,0.12)' : 'rgba(20,38,32,0.16)';
    ctx.beginPath();
    ctx.ellipse(px + 5 + hx * 54, py + 5 + hy * 54, 1 + hx * 1.5, 0.8 + hy, hx, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawForest(ctx, x, y, px, py) {
  ctx.fillStyle = '#29493f';
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = 'rgba(11,25,28,0.18)';
  ctx.fillRect(px, py, TILE, TILE);
  for (let i = 0; i < 3; i++) {
    const cx = px + 13 + i * 19 + hash(x + i, y, 5) * 5;
    const base = py + 53 - (i % 2) * 4;
    const height = 29 + hash(x, y + i, 2) * 9;
    ctx.fillStyle = '#172f32';
    ctx.fillRect(cx - 2, base - 2, 4, 10);
    ctx.fillStyle = i === 1 ? '#54775a' : '#365b4c';
    ctx.beginPath();
    ctx.moveTo(cx, base - height);
    ctx.lineTo(cx - 12, base - 9);
    ctx.lineTo(cx + 12, base - 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(133,166,112,0.24)';
    ctx.beginPath();
    ctx.moveTo(cx, base - height + 2);
    ctx.lineTo(cx - 5, base - 17);
    ctx.lineTo(cx + 2, base - 19);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHill(ctx, x, y, px, py) {
  ctx.fillStyle = '#806b4c';
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = '#a58758';
  ctx.beginPath();
  ctx.ellipse(px + 34, py + 43, 30, 16, -0.14, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c19a60';
  ctx.beginPath();
  ctx.moveTo(px + 8, py + 47);
  ctx.quadraticCurveTo(px + 24, py + 19, px + 38, py + 29);
  ctx.quadraticCurveTo(px + 51, py + 34, px + 60, py + 48);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(62,48,42,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px + 9, py + 51);
  ctx.quadraticCurveTo(px + 30, py + 43, px + 56, py + 50);
  ctx.stroke();
}

function drawWater(ctx, x, y, px, py, time) {
  const g = ctx.createLinearGradient(px, py, px + 10, py + TILE);
  g.addColorStop(0, '#315e75');
  g.addColorStop(1, '#1a304b');
  ctx.fillStyle = g;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const yy = py + 16 + i * 17;
    ctx.strokeStyle = `rgba(119,177,185,${0.24 + 0.08 * Math.sin(time / 700 + i + x)})`;
    ctx.beginPath();
    for (let j = 0; j <= 5; j++) {
      const xx = px + j * 13;
      const waveY = yy + Math.sin((j * 0.9) + time / 550 + y + i) * 2.3;
      if (j === 0) ctx.moveTo(xx, waveY);
      else ctx.lineTo(xx, waveY);
    }
    ctx.stroke();
  }
}

function drawFort(ctx, x, y, px, py) {
  ctx.fillStyle = '#666c6a';
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = '#77766e';
  ctx.fillRect(px + 7, py + 14, 50, 42);
  ctx.fillStyle = '#8d8978';
  ctx.fillRect(px + 12, py + 23, 40, 31);
  ctx.fillStyle = '#464d54';
  for (let i = 0; i < 5; i++) ctx.fillRect(px + 7 + i * 11, py + 10, 6, 9);
  ctx.fillStyle = '#363d43';
  ctx.fillRect(px + 27, py + 39, 11, 17);
  ctx.fillStyle = '#b5a982';
  ctx.fillRect(px + 13, py + 26, 4, 8);
  ctx.fillRect(px + 46, py + 26, 4, 8);
  ctx.fillStyle = '#a8484b';
  ctx.beginPath();
  ctx.moveTo(px + 38, py + 12);
  ctx.lineTo(px + 54, py + 16);
  ctx.lineTo(px + 38, py + 23);
  ctx.closePath();
  ctx.fill();
}

function drawBridge(ctx, x, y, px, py, time) {
  drawWater(ctx, x, y, px, py, time);
  ctx.fillStyle = '#735b45';
  ctx.fillRect(px + 2, py + 9, 60, 46);
  ctx.fillStyle = '#b28d5e';
  ctx.fillRect(px + 4, py + 11, 56, 42);
  for (let i = 0; i < 5; i++) {
    const yy = py + 15 + i * 8;
    ctx.fillStyle = i % 2 ? '#96734e' : '#c19b68';
    ctx.fillRect(px + 5, yy, 54, 5);
    ctx.strokeStyle = 'rgba(57,44,37,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 8, yy + 4);
    ctx.lineTo(px + 58, yy + 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#554e48';
  ctx.fillRect(px + 1, py + 6, 4, 53);
  ctx.fillRect(px + 59, py + 6, 4, 53);
}

function drawTile(ctx, game, x, y, time) {
  const { x: px, y: py } = tileXY(x, y);
  const { key } = terrainData(game, x, y);
  if (key === 'forest') drawForest(ctx, x, y, px, py);
  else if (key === 'hill') drawHill(ctx, x, y, px, py);
  else if (key === 'water') drawWater(ctx, x, y, px, py, time);
  else if (key === 'fort') drawFort(ctx, x, y, px, py);
  else if (key === 'bridge') drawBridge(ctx, x, y, px, py, time);
  else drawPlain(ctx, x, y, px, py);

  ctx.strokeStyle = 'rgba(11,18,27,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  ctx.strokeStyle = 'rgba(220,220,190,0.08)';
  ctx.strokeRect(px + 2.5, py + 2.5, TILE - 5, TILE - 5);
}

function containsTile(list, x, y) {
  if (!list) return false;
  if (list instanceof Map || list instanceof Set) return list.has(`${x},${y}`);
  return Array.isArray(list) && list.some(p => p && p.x === x && p.y === y);
}

function drawOverlays(ctx, game, ui) {
  const selected = selectedUnit(game);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const p = tileXY(x, y);
      const reachable = containsTile(game?.reachable, x, y);
      const attackable = containsTile(game?.targets, x, y) || containsTile(game?.attackable, x, y);
      const healable = containsTile(game?.healTargets, x, y) || containsTile(game?.healable, x, y);

      if (reachable) {
        ctx.fillStyle = 'rgba(67,150,230,0.38)';
        rr(ctx, p.x + 5, p.y + 5, TILE - 10, TILE - 10, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(142,207,255,0.37)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (healable) {
        ctx.fillStyle = 'rgba(64,202,133,0.24)';
        rr(ctx, p.x + 5, p.y + 5, TILE - 10, TILE - 10, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(123,255,181,0.46)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      if (attackable) {
        ctx.fillStyle = 'rgba(220,61,69,0.34)';
        rr(ctx, p.x + 5, p.y + 5, TILE - 10, TILE - 10, 8);
        ctx.fill();
        const s = 9;
        ctx.strokeStyle = 'rgba(255,121,105,0.92)';
        ctx.lineWidth = 2;
        for (const [cx, cy, sx, sy] of [[p.x + 6, p.y + 6, 1, 1], [p.x + TILE - 6, p.y + 6, -1, 1], [p.x + 6, p.y + TILE - 6, 1, -1], [p.x + TILE - 6, p.y + TILE - 6, -1, -1]]) {
          ctx.beginPath();
          ctx.moveTo(cx, cy + sy * s);
          ctx.lineTo(cx, cy);
          ctx.lineTo(cx + sx * s, cy);
          ctx.stroke();
        }
      }
    }
  }

  const hover = ui?.hover;
  if (selected && hover && containsTile(game?.reachable, hover.x, hover.y)) {
    const path = Array.isArray(game?.pathPreview) ? game.pathPreview : [];
    ctx.save();
    ctx.setLineDash([3, 5]);
    ctx.strokeStyle = 'rgba(203,227,255,0.65)';
    ctx.lineWidth = 2;
    if (path.length > 1) {
      ctx.beginPath();
      path.forEach((point, i) => {
        const cx = BOARD_X + point.x * TILE + TILE / 2;
        const cy = BOARD_Y + point.y * TILE + TILE / 2;
        if (!i) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.stroke();
    }
    for (const point of path) {
      const cx = BOARD_X + point.x * TILE + TILE / 2;
      const cy = BOARD_Y + point.y * TILE + TILE / 2;
      ctx.fillStyle = 'rgba(219,240,255,0.85)';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (hover && hover.x >= 0 && hover.y >= 0 && hover.x < COLS && hover.y < ROWS) {
    const p = tileXY(hover.x, hover.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    rr(ctx, p.x + 2, p.y + 2, TILE - 4, TILE - 4, 7);
    ctx.stroke();
  }

  const cursor = ui?.cursor;
  if (cursor && cursor.x >= 0 && cursor.y >= 0 && cursor.x < COLS && cursor.y < ROWS) {
    const p = tileXY(cursor.x, cursor.y);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -(ui?.time || 0) / 90;
    ctx.strokeStyle = '#f6c66f';
    ctx.lineWidth = 2;
    rr(ctx, p.x + 4, p.y + 4, TILE - 8, TILE - 8, 6);
    ctx.stroke();
    ctx.restore();
  }
}

function drawUnitFigure(ctx, unit, cx, cy, scale = 1) {
  const cls = unitClass(unit);
  const info = CLASSES[cls] ?? CLASSES.knight;
  const enemy = isEnemy(unit);
  const primary = info.color;
  const accent = info.accent;
  const outline = enemy ? '#311d26' : '#182d36';

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Cloak / body silhouette
  ctx.fillStyle = primary;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-10, -2);
  ctx.quadraticCurveTo(-13, 4, -13, 15);
  ctx.lineTo(-9, 20);
  ctx.lineTo(10, 20);
  ctx.lineTo(13, 14);
  ctx.quadraticCurveTo(11, 4, 8, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shoulder and belt details
  ctx.fillStyle = enemy ? '#492c34' : '#213c46';
  ctx.fillRect(-10, 9, 20, 3);
  ctx.fillStyle = accent;
  ctx.fillRect(-2, 7, 4, 5);

  // Head
  ctx.fillStyle = enemy ? '#d2aaa0' : '#e8c9a3';
  ctx.beginPath();
  ctx.ellipse(0, -8, 8, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  if (cls === 'knight') {
    ctx.fillStyle = enemy ? '#653c43' : '#768f91';
    ctx.beginPath();
    ctx.moveTo(-9, -9);
    ctx.lineTo(-7, -18);
    ctx.lineTo(7, -18);
    ctx.lineTo(10, -8);
    ctx.lineTo(7, -3);
    ctx.lineTo(-7, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-2, -18);
    ctx.quadraticCurveTo(3, -28, 7, -20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d8c99d';
    ctx.beginPath();
    ctx.moveTo(-12, 1);
    ctx.lineTo(-20, 3);
    ctx.lineTo(-18, 15);
    ctx.lineTo(-9, 18);
    ctx.lineTo(-5, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#e2e4d5';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(13, 10);
    ctx.lineTo(19, -9);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 8);
    ctx.lineTo(17, 10);
    ctx.stroke();
  } else if (cls === 'archer') {
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(-11, -9);
    ctx.quadraticCurveTo(-9, -22, 1, -18);
    ctx.quadraticCurveTo(11, -17, 11, -8);
    ctx.lineTo(5, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#d7c398';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(16, 3, 11, -1.2, 1.2);
    ctx.stroke();
    ctx.strokeStyle = '#f0dfb8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(11, -7);
    ctx.lineTo(11, 13);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(11, 2);
    ctx.lineTo(21, 2);
    ctx.lineTo(17, 0);
    ctx.moveTo(21, 2);
    ctx.lineTo(17, 4);
    ctx.stroke();
  } else if (cls === 'mage') {
    ctx.fillStyle = '#493e7b';
    ctx.beginPath();
    ctx.moveTo(-12, -11);
    ctx.lineTo(0, -28);
    ctx.lineTo(12, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(0, -11, 12, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#a58b62';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(15, 18);
    ctx.lineTo(17, -14);
    ctx.stroke();
    ctx.fillStyle = '#a9a0ff';
    ctx.shadowColor = '#b7a3ff';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.arc(17, -17, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (cls === 'cleric') {
    ctx.fillStyle = '#e2ddc8';
    ctx.beginPath();
    ctx.moveTo(-9, -15);
    ctx.lineTo(0, -21);
    ctx.lineTo(9, -15);
    ctx.lineTo(9, -7);
    ctx.lineTo(0, -3);
    ctx.lineTo(-9, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(-2, 0, 4, 13);
    ctx.fillRect(-7, 4, 14, 4);
    ctx.strokeStyle = '#f2e9cb';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(15, 17);
    ctx.lineTo(16, -14);
    ctx.stroke();
    ctx.fillStyle = '#fff2bd';
    ctx.beginPath();
    ctx.arc(16, -16, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (cls === 'scout') {
    ctx.fillStyle = '#503e39';
    ctx.beginPath();
    ctx.moveTo(-10, -11);
    ctx.quadraticCurveTo(-8, -22, 2, -18);
    ctx.lineTo(11, -7);
    ctx.lineTo(5, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ded6c2';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.lineTo(-20, 11);
    ctx.moveTo(13, 4);
    ctx.lineTo(19, 11);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(-20, 11, 1.7, 0, Math.PI * 2);
    ctx.arc(19, 11, 1.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (cls === 'brute') {
    ctx.fillStyle = '#565056';
    ctx.beginPath();
    ctx.moveTo(-12, -7);
    ctx.lineTo(-10, -19);
    ctx.lineTo(-3, -14);
    ctx.lineTo(0, -22);
    ctx.lineTo(4, -14);
    ctx.lineTo(12, -19);
    ctx.lineTo(11, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#c6b7a0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, 15);
    ctx.lineTo(19, -14);
    ctx.stroke();
    ctx.fillStyle = '#a79b86';
    ctx.beginPath();
    ctx.moveTo(14, -16);
    ctx.lineTo(23, -13);
    ctx.lineTo(18, -6);
    ctx.lineTo(11, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (cls === 'hexer') {
    ctx.fillStyle = '#382b49';
    ctx.beginPath();
    ctx.moveTo(-12, -7);
    ctx.lineTo(-11, -16);
    ctx.lineTo(-4, -13);
    ctx.lineTo(0, -22);
    ctx.lineTo(5, -13);
    ctx.lineTo(12, -17);
    ctx.lineTo(10, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d27bb6';
    ctx.shadowColor = '#d27bb6';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(16, 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#9b78a9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, 7);
    ctx.lineTo(19, -3);
    ctx.stroke();
  } else {
    ctx.fillStyle = accent;
    ctx.fillRect(-2, -14, 4, 12);
  }

  // Face marks
  ctx.fillStyle = enemy ? '#542d37' : '#31464a';
  ctx.beginPath();
  ctx.arc(-3, -8, 1, 0, Math.PI * 2);
  ctx.arc(3, -8, 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBossMark(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy - 25 * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#f4c65d';
  ctx.strokeStyle = '#714c28';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-8, 3);
  ctx.lineTo(-11, -7);
  ctx.lineTo(-4, -3);
  ctx.lineTo(0, -11);
  ctx.lineTo(4, -3);
  ctx.lineTo(11, -7);
  ctx.lineTo(8, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#af3846';
  ctx.beginPath();
  ctx.arc(0, -3, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawUnit(ctx, unit, game, ui) {
  const time = ui?.time || 0;
  const pos = unitPosition(unit, ui);
  const bob = Math.sin(time / 400 + (Number(unit.id) || 0)) * 1.5;
  let cx = pos.x;
  let cy = pos.y + bob;
  const anim = ui?.animUnit?.unit === unit ? ui.animUnit : null;
  if (anim) {
    cx += Number(anim.lungeX) || 0;
    cy += Number(anim.lungeY) || 0;
  }
  const selected = selectedUnit(game) === unit;
  const targeted = ui?.forecastTarget === unit;
  const cls = unitClass(unit);
  const info = CLASSES[cls] ?? CLASSES.knight;
  const hp = Math.max(0, Number(unit.hp ?? info.hp));
  const maxHp = Math.max(1, Number(unit.maxHp ?? unit.hpMax ?? info.hp));
  const frac = clamp(hp / maxHp, 0, 1);
  const scale = 0.91;

  ctx.save();
  if (unit.acted || unit.hasActed || unit.used) ctx.globalAlpha = 0.56;
  ctx.fillStyle = 'rgba(4,8,14,0.52)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 21, 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Side ring: teal for the company, crimson for the Ashen Host.
  ctx.strokeStyle = isEnemy(unit) ? 'rgba(232,84,84,0.95)' : 'rgba(64,214,196,0.95)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20, 19, 6.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (selected) {
    const pulse = 0.5 + 0.5 * Math.sin(time / 210);
    ctx.strokeStyle = `rgba(255,194,91,${0.65 + pulse * 0.32})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 17, 21 + pulse * 2, 7 + pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,210,116,0.23)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 17, 22 + pulse * 2, 8 + pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (targeted) {
    const pulse = 0.5 + 0.5 * Math.sin(time / 140);
    ctx.strokeStyle = `rgba(255,74,78,${0.65 + pulse * 0.3})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy + 1, 25 + pulse * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawUnitFigure(ctx, unit, cx, cy, scale);
  if (unit.boss || unit.isBoss || unit.bossId) drawBossMark(ctx, cx, cy, scale);

  if (anim?.flash) {
    ctx.globalAlpha = clamp(Number(anim.flash), 0, 1) * 0.72;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx, cy, 19, 0, Math.PI * 2);
    ctx.fill();
  }

  const barW = 35;
  const barX = cx - barW / 2;
  const barY = cy + 22;
  ctx.fillStyle = 'rgba(7,10,15,0.84)';
  rr(ctx, barX - 1, barY - 1, barW + 2, 6, 3);
  ctx.fill();
  const hpColor = frac > 0.55 ? '#6fd08b' : frac > 0.25 ? '#e1c354' : '#ea6658';
  ctx.fillStyle = hpColor;
  rr(ctx, barX, barY, Math.max(2, barW * frac), 4, 2);
  ctx.fill();

  const level = Math.max(1, Number(unit.level) || 1);
  for (let i = 0; i < Math.min(level, 5); i++) {
    ctx.fillStyle = i === 0 ? '#f4cf77' : '#ecd9a4';
    ctx.beginPath();
    ctx.arc(cx - 7 + i * 4, barY + 9, 1.25, 0, Math.PI * 2);
    ctx.fill();
  }

  if (unit.acted || unit.hasActed || unit.used) {
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#c3c4cb';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBoard(ctx, game, ui) {
  const x = BOARD_X - 5;
  const y = BOARD_Y - 5;
  const w = COLS * TILE + 10;
  const h = ROWS * TILE + 10;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.56)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 7;
  ctx.fillStyle = '#171d29';
  rr(ctx, x, y, w, h, 13);
  ctx.fill();
  ctx.restore();

  ctx.save();
  rr(ctx, x, y, w, h, 13);
  ctx.clip();
  ctx.fillStyle = '#1d2630';
  ctx.fillRect(x, y, w, h);
  for (let yy = 0; yy < ROWS; yy++) {
    for (let xx = 0; xx < COLS; xx++) drawTile(ctx, game, xx, yy, ui?.time || 0);
  }
  drawOverlays(ctx, game, ui);
  for (const unit of unitList(game)) {
    if (isAlive(unit)) drawUnit(ctx, unit, game, ui);
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(195,174,132,0.37)';
  ctx.lineWidth = 1;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 13);
  ctx.stroke();
}

function drawText(ctx, text, x, y, size, color, weight = 500, font = FONT, align = 'left') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(String(text ?? ''), x, y);
}

function drawTopBar(ctx, game) {
  const g = ctx.createLinearGradient(0, 0, 0, 58);
  g.addColorStop(0, 'rgba(23,29,44,0.98)');
  g.addColorStop(1, 'rgba(16,22,35,0.98)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 58);
  ctx.fillStyle = '#d5aa61';
  ctx.fillRect(0, 56, W, 2);

  drawText(ctx, 'EMBERFALL', 25, 27, 18, '#f1d18b', 800, SERIF);
  drawText(ctx, 'TACTICS', 25, 45, 11, '#98a3ad', 700, FONT);

  const chapter = game.chapterName ?? game.chapter?.name ?? game.chapter ?? 'The Ashen March';
  const objective = game.objective ?? game.chapter?.objective ?? 'Hold the line and break the siege';
  drawText(ctx, chapter, 304, 25, 17, '#f2eee0', 700, SERIF);
  drawText(ctx, objective, 304, 44, 12, '#9da6ad', 500, FONT);

  const turn = game.turn ?? game.turnNumber ?? 1;
  rr(ctx, 833, 12, 95, 34, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.055)';
  ctx.fill();
  drawText(ctx, `TURN ${turn}`, 880, 34, 13, '#dfd8c6', 800, FONT, 'center');

  const enemyPhase = game.phase === 'enemy' || game.phase === 'enemy-turn' || game.phase === 'enemyTurn' || game.currentSide === 'enemy';
  const label = enemyPhase ? 'ENEMY TURN' : 'YOUR TURN';
  const phaseColor = enemyPhase ? '#e56c69' : '#5cd0bd';
  ctx.fillStyle = colorAlpha(phaseColor, 0.17);
  rr(ctx, 944, 12, 176, 34, 17);
  ctx.fill();
  ctx.strokeStyle = colorAlpha(phaseColor, 0.48);
  ctx.lineWidth = 1;
  rr(ctx, 944, 12, 176, 34, 17);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(963, 29, 4, 0, Math.PI * 2);
  ctx.fillStyle = phaseColor;
  ctx.fill();
  drawText(ctx, label, 1032, 34, 12, phaseColor, 800, FONT, 'center');
}

function drawButton(ctx, rect, label, color, enabled = true, small = false) {
  const { x, y, w, h } = rect;
  ctx.save();
  ctx.shadowColor = enabled ? colorAlpha(color, 0.25) : 'transparent';
  ctx.shadowBlur = enabled ? 10 : 0;
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, enabled ? color : '#454957');
  grad.addColorStop(1, enabled ? '#9b6038' : '#353b49');
  ctx.fillStyle = grad;
  rr(ctx, x, y, w, h, small ? 7 : 10);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = enabled ? 'rgba(255,229,172,0.38)' : 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, small ? 7 : 10);
  ctx.stroke();
  drawText(ctx, label, x + w / 2, y + h / 2 + (small ? 4 : 5), small ? 12 : 15, enabled ? '#fff3d5' : '#a7a9b0', 800, FONT, 'center');
  ctx.restore();
}

function drawPanelCard(ctx) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.34)';
  ctx.shadowBlur = 15;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#1c2231';
  rr(ctx, PANEL_X, 68, PANEL_W, 638, 12);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(202,178,126,0.2)';
  ctx.lineWidth = 1;
  rr(ctx, PANEL_X + 0.5, 68.5, PANEL_W - 1, 637, 12);
  ctx.stroke();
}

function statLabel(ctx, label, value, x, y) {
  drawText(ctx, label, x, y, 12, '#929ba9', 600);
  drawText(ctx, value, x + 56, y, 13, '#e9e5d9', 750);
}

function getForecast(game, attacker, target) {
  try {
    return forecast(game, attacker, target);
  } catch (_) {
    try {
      return forecast(attacker, target);
    } catch (_) {
      return null;
    }
  }
}

function readForecast(f, key, fallback) {
  if (!f) return fallback;
  const aliases = {
    damage: ['damage', 'dmg', 'attackDamage'],
    hit: ['hit', 'hitRate', 'accuracy'],
    crit: ['crit', 'critRate', 'critical'],
    counterDamage: ['counterDamage', 'counterDmg', 'counter'],
    counterHit: ['counterHit', 'counterHitRate', 'counterAccuracy'],
    canKill: ['canKill', 'kill'],
  };
  for (const name of aliases[key] ?? [key]) {
    if (f[name] != null) {
      const value = f[name];
      if (typeof value === 'object' && value !== null) {
        if (key === 'counterDamage') return value.damage ?? value.dmg ?? fallback;
        if (key === 'counterHit') return value.hit ?? value.hitRate ?? fallback;
      }
      return value;
    }
  }
  return fallback;
}

function percentValue(value, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return n <= 1 ? Math.round(n * 100) : Math.round(n);
}

function drawForecastBox(ctx, game, ui, selected) {
  const target = ui?.forecastTarget;
  if (!selected || !target) return;
  const f = getForecast(game, selected, target);
  const atk = readForecast(f, 'damage', selected.atk ?? CLASSES[unitClass(selected)]?.atk ?? 0);
  const hit = percentValue(readForecast(f, 'hit', CLASSES[unitClass(selected)]?.hit), 0);
  const crit = percentValue(readForecast(f, 'crit', CLASSES[unitClass(selected)]?.crit), 0);
  const counterDmg = readForecast(f, 'counterDamage', 0);
  const counterHit = percentValue(readForecast(f, 'counterHit', 0), 0);
  const canKill = readForecast(f, 'canKill', Number(atk) >= Number(target.hp ?? 999));

  ctx.fillStyle = 'rgba(122,66,57,0.22)';
  rr(ctx, 831, 292, 282, 83, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(221,118,91,0.35)';
  ctx.lineWidth = 1;
  rr(ctx, 831.5, 292.5, 281, 82, 8);
  ctx.stroke();
  drawText(ctx, `${unitName(selected)}  →  ${unitName(target)}`, 842, 311, 12, '#f0c5a3', 750);
  drawText(ctx, `DMG ${atk}   HIT ${hit}%   CRIT ${crit}%`, 842, 334, 12, '#f2eee3', 700);
  drawText(ctx, `Counter  DMG ${counterDmg}   HIT ${counterHit}%`, 842, 354, 11, '#b8b2ae', 600);
  if (canKill) drawText(ctx, 'LETHAL', 1098, 311, 10, '#ff9d74', 900, FONT, 'right');
}

function terrainBonuses(terrain) {
  const bits = [];
  if (terrain.def) bits.push(`DEF +${terrain.def}`);
  if (terrain.avoid) bits.push(`AVO +${terrain.avoid}%`);
  if (terrain.rangeBonus) bits.push(`RNG +${terrain.rangeBonus}`);
  if (terrain.heal) bits.push(`HEAL +${terrain.heal}/turn`);
  return bits.length ? bits.join('   ') : 'No defensive bonus';
}

function drawTurnOrder(ctx, game) {
  drawText(ctx, 'TURN ORDER', 834, 498, 11, '#aab1bd', 800);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.moveTo(834, 505);
  ctx.lineTo(1032, 505);
  ctx.stroke();

  const sorted = unitList(game).filter(isAlive).slice().sort((a, b) => {
    const sa = Number(a.spd ?? CLASSES[unitClass(a)]?.spd ?? 0);
    const sb = Number(b.spd ?? CLASSES[unitClass(b)]?.spd ?? 0);
    return sb - sa;
  }).slice(0, 8);
  sorted.forEach((unit, i) => {
    const y = 522 + i * 15;
    const enemy = isEnemy(unit);
    ctx.fillStyle = enemy ? '#dd6969' : '#57cbb6';
    ctx.beginPath();
    ctx.arc(840, y - 4, 3.3, 0, Math.PI * 2);
    ctx.fill();
    const hp = Math.max(0, Number(unit.hp ?? 0));
    drawText(ctx, unitName(unit), 850, y, 11, unit.acted || unit.hasActed ? '#77808e' : '#d0d3d5', 600);
    drawText(ctx, `${hp}`, 1106, y, 11, hp <= 6 ? '#e87d70' : '#aab5ac', 700, FONT, 'right');
  });
}

function drawLog(ctx, game) {
  const log = Array.isArray(game.log) ? game.log : Array.isArray(game.battleLog) ? game.battleLog : [];
  drawText(ctx, 'BATTLE LOG', 834, 648, 10, '#77818e', 800);
  const lines = log.slice(-2);
  lines.forEach((entry, i) => {
    const text = typeof entry === 'string' ? entry : entry?.text ?? entry?.message ?? '';
    drawText(ctx, text.length > 42 ? `${text.slice(0, 39)}…` : text, 834, 664 + i * 14, 10, '#a5abb4', 500);
  });
}

function drawPanel(ctx, game, ui) {
  drawPanelCard(ctx);
  const selected = selectedUnit(game);
  const hoveredUnit = ui?.hover
    ? unitList(game).find(u => isAlive(u) && Number(u.x) === ui.hover.x && Number(u.y) === ui.hover.y)
    : null;
  const unit = selected ?? hoveredUnit;

  if (unit) {
    const cls = unitClass(unit);
    const info = CLASSES[cls] ?? CLASSES.knight;
    const maxHp = Number(unit.maxHp ?? unit.hpMax ?? info.hp);
    const hp = clamp(Number(unit.hp ?? maxHp), 0, maxHp);
    const frac = maxHp > 0 ? hp / maxHp : 0;
    const { data: terrain } = terrainData(game, Number(unit.x) || 0, Number(unit.y) || 0);
    const sideColor = isEnemy(unit) ? '#e47770' : '#5dd0bc';

    drawText(ctx, isEnemy(unit) ? 'HOSTILE' : 'ALLY', 834, 96, 10, sideColor, 850);
    drawText(ctx, unitName(unit), 834, 121, 23, '#f2eee0', 750, SERIF);
    drawText(ctx, info.name.toUpperCase(), 834, 141, 11, info.color, 800);
    drawText(ctx, isEnemy(unit) ? 'Enemy forces' : 'Emberfall Company', 1110, 141, 11, '#8993a1', 600, FONT, 'right');

    ctx.fillStyle = 'rgba(7,11,18,0.8)';
    rr(ctx, 834, 153, 276, 10, 5);
    ctx.fill();
    const hpGrad = ctx.createLinearGradient(834, 0, 1110, 0);
    hpGrad.addColorStop(0, '#5ecb86');
    hpGrad.addColorStop(0.63, '#d4c45e');
    hpGrad.addColorStop(1, '#e35c53');
    ctx.fillStyle = hpGrad;
    rr(ctx, 834, 153, 276 * frac, 10, 5);
    ctx.fill();
    drawText(ctx, `HP  ${hp} / ${maxHp}`, 834, 180, 12, '#d7d9d5', 700);

    statLabel(ctx, 'ATK', unit.atk ?? info.atk, 834, 205);
    statLabel(ctx, 'DEF', unit.def ?? info.def, 970, 205);
    statLabel(ctx, 'SPD', unit.spd ?? info.spd, 834, 228);
    statLabel(ctx, 'MOVE', unit.move ?? info.move, 970, 228);
    statLabel(ctx, 'RNG', Array.isArray(unit.range) ? `${unit.range[0]}–${unit.range[1]}` : Array.isArray(info.range) ? `${info.range[0]}–${info.range[1]}` : '1', 834, 251);
    drawText(ctx, `LV ${unit.level ?? 1}`, 970, 251, 12, '#e9d49d', 750);

    const xp = clamp(Number(unit.xp ?? 0), 0, Number(unit.xpToNext ?? 100));
    const xpToNext = Math.max(1, Number(unit.xpToNext ?? 100));
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    rr(ctx, 1018, 242, 92, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#c49b5b';
    rr(ctx, 1018, 242, 92 * xp / xpToNext, 6, 3);
    ctx.fill();
    drawText(ctx, `${xp}/${xpToNext} XP`, 1110, 260, 9, '#8e98a5', 600, FONT, 'right');

    drawForecastBox(ctx, game, ui, selected);
    const terrainY = selected ? 389 : 302;
    drawText(ctx, 'POSITION', 834, terrainY, 10, '#919ba8', 800);
    drawText(ctx, terrain.name, 834, terrainY + 19, 13, '#d7d2c2', 700);
    drawText(ctx, terrainBonuses(terrain), 834, terrainY + 37, 10, '#9da69c', 600);
    drawTurnOrder(ctx, game);
  } else {
    drawText(ctx, 'FIELD REPORT', 834, 100, 11, '#cfaa69', 800);
    drawText(ctx, game.objective ?? 'The line must hold.', 834, 127, 15, '#eee8d8', 700, SERIF);
    drawText(ctx, 'Select a unit to inspect its status.', 834, 151, 12, '#a0a8b2', 500);
    drawTurnOrder(ctx, game);
  }

  const playerPhase = game.phase !== 'enemy' && game.phase !== 'enemy-turn' && game.phase !== 'enemyTurn' && game.currentSide !== 'enemy';
  drawButton(ctx, END_TURN_RECT, 'End Turn  ›', '#bb8248', playerPhase);
  drawButton(ctx, RESTART_RECT, 'Restart', '#555968', true, true);
  drawLog(ctx, game);
  drawText(ctx, 'CLICK: SELECT / MOVE     A: ATTACK     E: END TURN', 834, 703, 9, '#687383', 650);
}

function drawFloater(ctx, floater, time) {
  const elapsed = Math.max(0, time - (Number(floater.t0) || 0));
  const life = Math.max(1, Number(floater.life) || 900);
  const t = clamp(elapsed / life, 0, 1);
  ctx.save();
  ctx.globalAlpha = (1 - t) * (1 - t * 0.15);
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(17,15,20,0.88)';
  ctx.strokeText(floater.text ?? '', floater.x, floater.y - t * 31);
  ctx.fillStyle = floater.color ?? '#fff1d0';
  ctx.fillText(floater.text ?? '', floater.x, floater.y - t * 31);
  ctx.restore();
}

function drawParticle(ctx, particle, time) {
  const elapsed = Math.max(0, time - (Number(particle.t0) || 0));
  const life = Math.max(1, Number(particle.life) || 600);
  const t = clamp(elapsed / life, 0, 1);
  const x = particle.x + (Number(particle.vx) || 0) * elapsed / 1000;
  const y = particle.y + (Number(particle.vy) || 0) * elapsed / 1000;
  const size = Math.max(0.5, Number(particle.size) || 3) * (1 - t * 0.35);
  ctx.save();
  ctx.globalAlpha = 1 - t;
  ctx.fillStyle = particle.color ?? '#ffb75f';
  if (particle.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.translate(x, y);
    ctx.rotate(t * 2.4);
    ctx.fillRect(-size / 2, -size / 2, size, size);
  }
  ctx.restore();
}

function drawTitlePreview(ctx, time) {
  const ox = 382;
  const oy = 182;
  const size = 37;
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 9; x++) {
      const px = ox + x * size;
      const py = oy + y * size;
      const terrain = (x === 4 && (y === 1 || y === 2)) ? 'water' : ((x + y * 3) % 7 === 0 ? 'forest' : 'plain');
      if (terrain === 'water') drawWater(ctx, x, y, px, py, time);
      else if (terrain === 'forest') drawForest(ctx, x, y, px, py);
      else drawPlain(ctx, x, y, px, py);
      ctx.fillStyle = 'rgba(10,15,25,0.36)';
      ctx.fillRect(px, py, size, size);
      ctx.strokeStyle = 'rgba(198,198,177,0.12)';
      ctx.strokeRect(px + 0.5, py + 0.5, size - 1, size - 1);
    }
  }
  const mini = [
    { x: 1, y: 1, cls: 'knight', enemy: false },
    { x: 2, y: 3, cls: 'archer', enemy: false },
    { x: 3, y: 2, cls: 'mage', enemy: false },
    { x: 7, y: 1, cls: 'brute', enemy: true },
    { x: 6, y: 3, cls: 'hexer', enemy: true },
  ];
  mini.forEach((m, i) => {
    const unit = { ...m, side: m.enemy ? 'enemy' : 'player', id: i };
    drawUnitFigure(ctx, unit, ox + m.x * size + size / 2, oy + m.y * size + size / 2, 0.55);
  });
  ctx.strokeStyle = 'rgba(224,186,115,0.22)';
  rr(ctx, ox - 4, oy - 4, size * 9 + 8, size * 5 + 8, 10);
  ctx.stroke();
}

function drawRoster(ctx) {
  const cards = [
    ['knight', 'Knight', 'Front line'],
    ['archer', 'Archer', 'Long range'],
    ['mage', 'Mage', 'Arcane force'],
    ['cleric', 'Cleric', 'Field healer'],
    ['scout', 'Scout', 'Quick strike'],
  ];
  const cardW = 124;
  const gap = 13;
  const total = cards.length * cardW + (cards.length - 1) * gap;
  const start = (W - total) / 2;
  cards.forEach(([cls, name, role], i) => {
    const x = start + i * (cardW + gap);
    const y = 447;
    ctx.fillStyle = 'rgba(25,31,46,0.88)';
    rr(ctx, x, y, cardW, 76, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(205,183,137,0.17)';
    ctx.lineWidth = 1;
    rr(ctx, x + 0.5, y + 0.5, cardW - 1, 75, 10);
    ctx.stroke();
    drawUnitFigure(ctx, { cls, side: 'player' }, x + 26, y + 39, 0.72);
    drawText(ctx, name, x + 48, y + 31, 12, '#eee7d5', 750);
    drawText(ctx, role, x + 48, y + 50, 10, '#929ca9', 500);
  });
}

function drawTitle(ctx, ui) {
  drawTitlePreview(ctx, ui?.time || 0);
  ctx.fillStyle = 'rgba(12,17,29,0.51)';
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 48px ${SERIF}`;
  const titleGrad = ctx.createLinearGradient(0, 218, 0, 275);
  titleGrad.addColorStop(0, '#fff0bd');
  titleGrad.addColorStop(0.48, '#f7c56f');
  titleGrad.addColorStop(1, '#df8050');
  ctx.shadowColor = 'rgba(244,139,76,0.25)';
  ctx.shadowBlur = 20;
  ctx.fillStyle = titleGrad;
  ctx.fillText('EMBERFALL TACTICS', W / 2, 245);
  ctx.restore();

  drawText(ctx, 'A COMPANY OF HEROES  •  A KINGDOM ON THE BRINK', W / 2, 281, 12, '#c4bba8', 700, FONT, 'center');
  drawText(ctx, 'Lead your company through the ash and reclaim the fallen realm.', W / 2, 312, 15, '#d6d3c8', 500, FONT, 'center');
  drawRoster(ctx);
  drawButton(ctx, START_RECT, 'Begin the Campaign', '#c18243', true);
  drawText(ctx, 'CLICK TO COMMAND     •     WASD / ARROWS TO MOVE     •     SPACE TO END TURN', W / 2, 633, 11, '#959eaa', 650, FONT, 'center');
  drawText(ctx, 'A tactical tale of courage, fire, and the last light of Emberfall', W / 2, 676, 12, '#757f8e', 500, SERIF, 'center');
}

function drawOutcome(ctx, game) {
  const screen = game.phase;
  if (!['chapter-clear', 'won', 'lost'].includes(screen)) return;

  ctx.fillStyle = 'rgba(6,9,17,0.66)';
  ctx.fillRect(0, 0, W, H);

  const box = { x: 350, y: 220, w: 452, h: 285 };
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 28;
  ctx.fillStyle = '#1b2231';
  rr(ctx, box.x, box.y, box.w, box.h, 18);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(222,184,111,0.44)';
  ctx.lineWidth = 1.2;
  rr(ctx, box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1, 18);
  ctx.stroke();

  const title = screen === 'chapter-clear' ? 'Chapter Clear!' : screen === 'won' ? 'Victory — Emberfall is free' : 'Defeat';
  const sub = screen === 'chapter-clear'
    ? (game.chapterResult ?? 'The road ahead is open.')
    : screen === 'won'
      ? `The kingdom stands again after ${game.turn ?? game.turnNumber ?? 1} turns.`
      : (game.resultText ?? 'Your company has fallen. Regroup and try again.');
  drawText(ctx, title, W / 2, 292, screen === 'won' ? 31 : 36, screen === 'lost' ? '#e78a79' : '#f1d08a', 700, SERIF, 'center');
  drawText(ctx, sub, W / 2, 333, 14, '#c5c7c7', 500, FONT, 'center');
  if (screen === 'chapter-clear') {
    drawButton(ctx, NEXT_RECT, 'Next Chapter  ›', '#bd8247', true);
    drawButton(ctx, RESTART_RECT, 'Restart', '#555968', true, true);
  } else {
    drawButton(ctx, { x: 426, y: 420, w: 300, h: 48 }, 'Play Again', '#bd8247', true);
  }
}

export function draw(ctx, game, ui) {
  if (!ctx || !game) return;
  const time = Number(ui?.time) || 0;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  drawBackground(ctx, time);

  if (game.screen === 'title') {
    drawTitle(ctx, ui);
    ctx.restore();
    return;
  }

  drawTopBar(ctx, game);
  drawBoard(ctx, game, ui);
  drawPanel(ctx, game, ui);

  if (Array.isArray(ui?.particles)) {
    for (const particle of ui.particles) drawParticle(ctx, particle, time);
  }
  if (Array.isArray(ui?.floaters)) {
    for (const floater of ui.floaters) drawFloater(ctx, floater, time);
  }

  drawOutcome(ctx, game);
  ctx.restore();
}
