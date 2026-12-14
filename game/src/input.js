import { BOARD_X, BOARD_Y, TILE } from './config.js';
import { END_TURN_RECT, RESTART_RECT, START_RECT, NEXT_RECT } from './render.js';
import { pathTo } from './pathfinding.js';
import { sfx } from './audio.js';

export function attachInput(canvas, game, ui, hooks) {
  const tileAt = (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);
    return {
      x: Math.floor((x - BOARD_X) / TILE),
      y: Math.floor((y - BOARD_Y) / TILE),
      canvasX: x,
      canvasY: y
    };
  };

  const inside = (point, rect) =>
    !!rect &&
    point.canvasX >= rect.x &&
    point.canvasX <= rect.x + rect.width &&
    point.canvasY >= rect.y &&
    point.canvasY <= rect.y + rect.height;

  const unitAtTile = (x, y) => game.unitAt(x, y);

  function updateHover(event) {
    const point = tileAt(event);
    const onBoard =
      point.x >= 0 &&
      point.y >= 0 &&
      point.x < 12 &&
      point.y < 9;

    ui.hover = onBoard ? { x: point.x, y: point.y } : null;
    ui.forecastTarget = null;
    game.pathPreview = null;

    if (!onBoard) return;

    if (game.selected && game.phase === 'player') {
      ui.forecastTarget =
        (game.targets || []).find((unit) => unitAtTile(point.x, point.y) === unit) || null;

      if (game.reachable instanceof Map && game.reachable.has(`${point.x},${point.y}`)) {
        game.pathPreview = pathTo(game.reachable, point.x, point.y);
      }
    }
  }

  function handleClick(event) {
    const point = tileAt(event);

    if (game.screen === 'title') {
      if (inside(point, START_RECT)) hooks.onStart?.();
      return;
    }

    if (game.phase === 'chapter-clear') {
      if (inside(point, NEXT_RECT)) hooks.onNext?.();
      return;
    }

    if (game.phase === 'won' || game.phase === 'lost') {
      if (inside(point, RESTART_RECT)) hooks.onRestart?.();
      return;
    }

    if (game.phase !== 'player' || hooks.busy?.()) return;

    if (inside(point, RESTART_RECT)) {
      hooks.onRestart?.();
      return;
    }

    if (inside(point, END_TURN_RECT)) {
      hooks.onEndTurn?.();
      return;
    }

    if (
      point.x < 0 ||
      point.y < 0 ||
      point.x >= 12 ||
      point.y >= 9
    ) {
      return;
    }

    const selected = game.selected;
    const occupant = unitAtTile(point.x, point.y);

    if (selected && selected.moved) {
      if ((game.targets || []).includes(occupant)) {
        hooks.onAction?.(game.attack(selected, occupant), selected);
        return;
      }

      if ((game.healTargets || []).includes(occupant)) {
        hooks.onAction?.(game.healUnit(selected, occupant), selected);
        return;
      }

      if (occupant === selected || !occupant) {
        game.wait(selected);
      }
      return;
    }

    if (
      selected &&
      game.reachable instanceof Map &&
      game.reachable.has(`${point.x},${point.y}`) &&
      !occupant
    ) {
      const path = pathTo(game.reachable, point.x, point.y);
      hooks.onMove?.(selected, path);
      return;
    }

    if (
      occupant &&
      occupant.team !== 'enemy' &&
      occupant.faction !== 'enemy' &&
      occupant.side !== 'enemy' &&
      !occupant.isEnemy &&
      !occupant.enemy
    ) {
      game.select(occupant);
      sfx.select?.();
      return;
    }

    game.deselect();
  }

  canvas.addEventListener('mousemove', updateHover);
  canvas.addEventListener('click', handleClick);

  const cursorTile = () => {
    const cursor = ui.cursor || { x: 0, y: 0 };
    return {
      x: BOARD_X + (cursor.x + 0.5) * TILE,
      y: BOARD_Y + (cursor.y + 0.5) * TILE
    };
  };

  function activateCursor() {
    const point = cursorTile();
    handleClick({
      clientX: point.x,
      clientY: point.y,
      // handleClick expects canvas client coordinates; convert below via a synthetic
      // event routed through the canvas rectangle.
      _canvasPoint: true
    });
  }

  function clickCursor() {
    const rect = canvas.getBoundingClientRect();
    const point = cursorTile();
    handleClick({
      clientX: rect.left + point.x * (rect.width / canvas.width),
      clientY: rect.top + point.y * (rect.height / canvas.height)
    });
  }

  function keydown(event) {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', ' ', 'enter', 'tab', 'escape'].includes(key) || key === 'e') {
      event.preventDefault();
    }

    if (key === 'escape') {
      game.deselect();
      return;
    }

    if (key === 'e') {
      if (game.phase === 'player' && !hooks.busy?.()) hooks.onEndTurn?.();
      return;
    }

    if (key === 'tab') {
      if (game.phase !== 'player' || hooks.busy?.()) return;
      const units = (game.units || []).filter((unit) =>
        unit.team !== 'enemy' &&
        unit.faction !== 'enemy' &&
        unit.side !== 'enemy' &&
        !unit.isEnemy &&
        !unit.enemy &&
        !unit.acted
      );
      if (!units.length) return;
      const index = units.indexOf(game.selected);
      const next = units[(index + 1) % units.length];
      game.select(next);
      sfx.select?.();
      ui.cursor = { x: next.x, y: next.y };
      return;
    }

    let dx = 0;
    let dy = 0;
    if (key === 'arrowup' || key === 'w') dy = -1;
    if (key === 'arrowdown' || key === 's') dy = 1;
    if (key === 'arrowleft' || key === 'a') dx = -1;
    if (key === 'arrowright' || key === 'd') dx = 1;

    if (dx || dy) {
      const cursor = ui.cursor || { x: 0, y: 0 };
      ui.cursor = {
        x: Math.max(0, Math.min(11, cursor.x + dx)),
        y: Math.max(0, Math.min(8, cursor.y + dy))
      };
      return;
    }

    if (key === 'enter' || key === ' ') clickCursor();
  }

  window.addEventListener('keydown', keydown);

  return () => {
    canvas.removeEventListener('mousemove', updateHover);
    canvas.removeEventListener('click', handleClick);
    window.removeEventListener('keydown', keydown);
  };
}

