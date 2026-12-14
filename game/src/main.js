import { Game } from './state.js';
import { draw } from './render.js';
import { reachableTiles, pathTo } from './pathfinding.js';
import { sfx } from './audio.js';
import { attachInput } from './input.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 7);
const shotMode = params.get('shot');

let game = new Game(seed);
let busy = false;
const ui = {
  hover: null,
  cursor: { x: 0, y: 0 },
  time: 0,
  floaters: [],
  particles: [],
  animUnit: null,
  forecastTarget: null
};

function isEnemy(unit) {
  return unit?.team === 'enemy' ||
    unit?.faction === 'enemy' ||
    unit?.side === 'enemy' ||
    unit?.isEnemy === true ||
    unit?.enemy === true;
}

function unitPosition(unit) {
  return { x: Number(unit?.x) || 0, y: Number(unit?.y) || 0 };
}

function pointFor(unit) {
  return { x: unit?.x ?? 0, y: unit?.y ?? 0 };
}

function animateMove(unit, path, done = () => {}) {
  const start = unitPosition(unit);
  const steps = Array.isArray(path) && path.length ? path : [start];
  const points = steps.map((step) => ({ x: step.x, y: step.y }));
  if (points[0].x !== start.x || points[0].y !== start.y) points.unshift(start);

  const duration = Math.max(1, points.length - 1) * 90;
  const started = performance.now();
  sfx.move?.();

  const tick = (now) => {
    const progress = Math.min(1, (now - started) / duration);
    const scaled = progress * (points.length - 1);
    const segment = Math.min(points.length - 2, Math.floor(scaled));
    const t = points.length <= 1 ? 1 : scaled - segment;
    const from = points[Math.max(0, segment)] || start;
    const to = points[Math.min(points.length - 1, segment + 1)] || from;
    const x = points.length <= 1 ? start.x : from.x + (to.x - from.x) * t;
    const y = points.length <= 1 ? start.y : from.y + (to.y - from.y) * t;

    ui.animUnit = { unit, x, y, px: x, py: y };
    if (progress < 1) {
      requestAnimationFrame(tick);
      return;
    }

    ui.animUnit = null;
    done();
  };

  requestAnimationFrame(tick);
}

function emitParticle(event) {
  const unit = event.unit || event.by;
  if (!unit) return;
  const position = pointFor(unit);
  const now = ui.time;
  const count = event.type === 'death' ? 18 : 7;
  for (let i = 0; i < count; i++) {
    ui.particles.push({
      x: position.x,
      y: position.y,
      vx: (Math.random() - 0.5) * (event.type === 'death' ? 4 : 2),
      vy: (Math.random() - 0.5) * (event.type === 'death' ? 4 : 2),
      born: now,
      color: event.type === 'death' ? '#ff704d' : '#ffd27a',
      life: 900
    });
  }
}

function playEvents(events, attacker, done = () => {}) {
  const sequence = Array.isArray(events) ? events : [];
  if (!sequence.length) {
    done();
    return;
  }

  let index = 0;
  const step = () => {
    if (index >= sequence.length) {
      ui.animUnit = null;
      done();
      return;
    }

    const event = sequence[index++];
    const now = ui.time;
    const subject = event.unit || event.by || attacker;
    if (event.type === 'hit' || event.type === 'crit' || event.type === 'splash' || event.type === 'counter') {
      ui.floaters.push({
        x: subject?.x ?? 0,
        y: subject?.y ?? 0,
        text: event.amount == null ? event.type.toUpperCase() : String(event.amount),
        born: now,
        type: event.type
      });
      emitParticle(event);
      sfx[event.type]?.();
      if (attacker && subject && subject !== attacker) {
        ui.animUnit = { unit: attacker, x: subject.x, y: subject.y, px: subject.x, py: subject.y };
        setTimeout(() => { ui.animUnit = null; }, 120);
      }
    } else if (event.type === 'miss') {
      ui.floaters.push({ x: subject?.x ?? 0, y: subject?.y ?? 0, text: 'MISS', born: now, type: 'miss' });
      sfx.miss?.();
    } else if (event.type === 'heal') {
      ui.floaters.push({ x: subject?.x ?? 0, y: subject?.y ?? 0, text: `+${event.amount ?? ''}`, born: now, type: 'heal' });
      emitParticle(event);
      sfx.heal?.();
    } else if (event.type === 'death') {
      emitParticle(event);
      sfx.death?.();
    } else if (event.type === 'levelup') {
      ui.floaters.push({ x: subject?.x ?? 0, y: subject?.y ?? 0, text: 'LEVEL UP', born: now, type: 'levelup' });
    }

    setTimeout(step, 350);
  };
  step();
}

function runPlayerMove(unit, path) {
  busy = true;
  animateMove(unit, path, () => {
    const destination = path?.[path.length - 1];
    if (destination) game.moveUnit(unit, destination.x, destination.y);
    busy = false;
  });
}

function runPlayerAction(events, attacker) {
  busy = true;
  playEvents(events, attacker, () => { busy = false; });
}

function runEnemyPhase() {
  busy = true;
  const actions = game.endPlayerPhase() || [];
  let index = 0;

  const nextAction = () => {
    if (index >= actions.length) {
      game.startPlayerPhase();
      sfx.turn?.();
      busy = false;
      return;
    }

    const action = actions[index++];
    const unit = action?.unit;
    const moveTo = action?.moveTo;

    const commit = () => {
      const events = game.applyEnemyAction(action) || [];
      playEvents(events, unit, nextAction);
    };

    if (!unit || !moveTo || (unit.x === moveTo.x && unit.y === moveTo.y)) {
      commit();
      return;
    }

    let path = [];
    try {
      const reachable = reachableTiles(game, unit);
      path = pathTo(reachable, moveTo.x, moveTo.y) || [];
    } catch {
      path = [];
    }

    if (!path.length) {
      const from = unitPosition(unit);
      path = [from, { x: moveTo.x, y: moveTo.y }];
    }
    animateMove(unit, path, commit);
  };

  nextAction();
}

function restart() {
  game = new Game(seed);
  game.screen = 'game';
  ui.floaters.length = 0;
  ui.particles.length = 0;
  ui.animUnit = null;
  ui.forecastTarget = null;
  busy = false;
}

attachInput(canvas, game, ui, {
  onAction: runPlayerAction,
  onMove: runPlayerMove,
  onEndTurn: () => {
    if (game.phase === 'player' && !busy) runEnemyPhase();
  },
  onRestart: restart,
  onStart: () => game.startGame(),
  onNext: () => game.nextChapter(),
  busy: () => busy
});

function addShotFloater(unit, text, type) {
  if (!unit) return;
  ui.floaters.push({
    x: unit.x,
    y: unit.y,
    text,
    type,
    born: 1000
  });
}

function prepareShot() {
  if (shotMode === 'start') {
    game.screen = 'title';
    return;
  }

  game.startGame();

  const units = game.units || [];
  if (shotMode === 'play') {
    // Deterministic mid-battle tableau: the company has crossed the river and
    // the mage is lining up a splash shot, forecast open.
    const byName = (n) => units.find((u) => u.name === n);
    const place = (n, x, y, hp) => { const u = byName(n); if (u) { u.x = x; u.y = y; if (hp) u.hp = hp; } return u; };
    place('Seren Vale', 6, 4, 27);
    place('Tamsin Reed', 4, 2, 26);
    const mage = place('Orren Voss', 7, 3, 20);
    place('Mira Sol', 4, 5, 26);
    place('Perrin Ash', 7, 6, 19);
    place('Drenn Blackthorn', 8, 2, 14);
    place('Vaska Flint', 10, 2, 18);
    place('Ilyra of the Veil', 9, 1, 16);
    place('Rook Marr', 8, 6, 11);
    game.turn = 4;
    game.log = ['Seren Vale holds the bridge.', 'Orren Voss gathers emberlight...'];
    if (mage) {
      game.select(mage);
      const foe = byName('Drenn Blackthorn');
      ui.forecastTarget = game.targets.includes(foe) ? foe : (game.targets[0] || null);
      ui.hover = ui.forecastTarget ? { x: ui.forecastTarget.x, y: ui.forecastTarget.y } : { x: mage.x, y: mage.y };
      ui.cursor = ui.hover;
    }
    addShotFloater(byName('Seren Vale'), '-6', 'hit');
    addShotFloater(byName('Rook Marr'), 'CRIT', 'crit');
  }

  if (shotMode === 'end') {
    for (const enemy of units.filter(isEnemy)) { enemy.hp = 0; enemy.alive = false; }
    game.phase = 'won';
    game.turn = 9;
    game.log = ['Kharvek the Cinder has fallen.', 'Emberfall is free.'];
  }
}

if (shotMode) prepareShot();

function frame(now) {
  ui.time = shotMode ? 1000 : now;

  ui.floaters = ui.floaters.filter((item) => ui.time - item.born <= 1200);
  ui.particles = ui.particles.filter((item) => ui.time - item.born <= 1200);

  for (const particle of ui.particles) {
    const age = Math.max(0, ui.time - particle.born);
    particle.x += particle.vx * (age / 1000);
    particle.y += particle.vy * (age / 1000);
  }

  draw(ctx, game, ui);
  if (shotMode && !window.__shotReady) window.__shotReady = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

