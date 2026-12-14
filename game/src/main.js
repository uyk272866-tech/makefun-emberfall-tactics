// Emberfall Tactics — game flow. Owns the screen state machine (title,
// chapter card, battle, end screen), hero selection and movement, the
// enemy phase with step-by-step animation, and the view model handed to
// render.js each frame. Rules live in combat.js; this file conducts.

import { CLASSES } from './config.js';
import { CHAPTERS } from './maps.js';
import {
  aliveUnits, applyFortHealingSafe, carryOver, newBattle, pushLog, selectedUnit, unitAt,
} from './state-bridge.js';
import { key, pathTo, reachableTiles, threatTiles } from './pathfinding.js';
import { checkChapterEnd, forecast, resolveAction, validTargets } from './combat.js';
import { executeEnemyPlan, planEnemyAction } from './ai.js';
import { draw } from './render.js';
import { attachInput, buttonFromPixel } from './input.js';
import { sfx, startMusic } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  screen: 'title', // title | chapter | play | end
  state: newBattle(0, null),
  carry: null,
  reach: null,
  threat: null,
  path: null,
  hoverTile: null,
  hoverButton: null,
  movedThisSelection: false,
  busy: false, // enemy phase or animation running
  hint: '',
};

function refreshOverlays() {
  const unit = selectedUnit(game.state);
  if (!unit || unit.acted || game.state.phase !== 'hero') {
    game.reach = null;
    game.threat = null;
    game.path = null;
    return;
  }
  if (game.movedThisSelection) {
    game.reach = null;
    game.threat = null;
  } else {
    game.reach = reachableTiles(game.state, unit);
    game.threat = threatTiles(game.state, unit, CLASSES[unit.cls].range);
  }
  updatePathPreview();
}

function updatePathPreview() {
  const unit = selectedUnit(game.state);
  if (!unit || !game.reach || !game.hoverTile) {
    game.path = null;
    return;
  }
  game.path = pathTo(game.reach, unit, game.hoverTile.x, game.hoverTile.y);
}

function currentTargets() {
  const unit = selectedUnit(game.state);
  if (!unit || unit.acted) return [];
  return validTargets(game.state, unit, unit.x, unit.y);
}

function forecastView() {
  const unit = selectedUnit(game.state);
  if (!unit || !game.hoverTile) return null;
  const target = unitAt(game.state, game.hoverTile.x, game.hoverTile.y);
  if (!target || target.id === unit.id) return null;
  if (!currentTargets().some((t) => t.id === target.id)) return null;
  const fc = forecast(game.state, unit, unit.x, unit.y, target);
  if (fc.kind === 'heal') {
    return {
      title: `${unit.name} mends ${target.name}`,
      lines: [`Restores ${fc.amount} HP`, `${target.name}: ${target.hp} → ${target.hp + fc.amount} HP`],
    };
  }
  const lines = [
    `Deals ${fc.amount} damage${fc.kills ? ' — lethal!' : ''}`,
    `${target.name}: ${target.hp} → ${Math.max(0, target.hp - fc.amount)} HP`,
  ];
  if (fc.critChance > 0) lines.push(`Critical chance ${fc.critChance}%`);
  if (fc.counter > 0) lines.push(`Counter: ${fc.counter} damage back`);
  for (const s of fc.splash || []) lines.push(`Splash: ${s.name} takes ${s.amount}`);
  return { title: `${unit.name} strikes ${target.name}`, lines: lines.slice(0, 3) };
}

function focusUnit() {
  if (game.hoverTile) {
    const hovered = unitAt(game.state, game.hoverTile.x, game.hoverTile.y);
    if (hovered) return hovered;
  }
  return selectedUnit(game.state) || aliveUnits(game.state, 'hero')[0] || null;
}

function defaultHint() {
  const state = game.state;
  if (state.phase === 'enemy') return 'The enemy moves…';
  const unit = selectedUnit(state);
  if (!unit) return 'Select a hero. Blue tiles are movement, red is strike range.';
  if (game.movedThisSelection) {
    return currentTargets().length > 0
      ? `${unit.name} can strike — click a marked target, or Wait.`
      : `${unit.name} has no target in reach. Press Wait.`;
  }
  return `${unit.name}: click a blue tile to move, or a marked enemy to strike now.`;
}

function selectHero(unit) {
  game.state.selectedId = unit.id;
  game.state.cursor = { x: unit.x, y: unit.y };
  game.movedThisSelection = false;
  sfx.select();
  refreshOverlays();
}

function deselect() {
  game.state.selectedId = null;
  game.movedThisSelection = false;
  refreshOverlays();
}

function finishHeroAction() {
  deselect();
  if (checkChapterEnd(game.state)) {
    endChapter();
    return;
  }
  const remaining = aliveUnits(game.state, 'hero').filter((u) => !u.acted);
  if (remaining.length === 0) {
    startEnemyPhase();
  } else {
    selectHero(remaining[0]);
  }
}

function strikeTarget(target) {
  const unit = selectedUnit(game.state);
  if (!unit) return;
  const events = resolveAction(game.state, unit, target);
  playEventSounds(events);
  finishHeroAction();
}

function playEventSounds(events) {
  for (const event of events) {
    if (event.type === 'hit') sfx.hit();
    else if (event.type === 'crit') sfx.crit();
    else if (event.type === 'counter') sfx.counter();
    else if (event.type === 'heal') sfx.heal();
    else if (event.type === 'death') sfx.death();
    else if (event.type === 'levelup') sfx.levelup();
  }
}

function moveSelectedTo(tile) {
  const unit = selectedUnit(game.state);
  if (!unit || !game.reach || !game.reach.dist.has(key(tile.x, tile.y))) return;
  unit.x = tile.x;
  unit.y = tile.y;
  unit.moved = true;
  game.movedThisSelection = true;
  game.state.cursor = { x: tile.x, y: tile.y };
  sfx.move();
  refreshOverlays();
  if (currentTargets().length === 0) {
    unit.acted = true;
    pushLog(game.state, `${unit.name} advances and waits.`);
    finishHeroAction();
  }
}

function waitSelected() {
  const unit = selectedUnit(game.state);
  if (!unit) return;
  unit.acted = true;
  pushLog(game.state, `${unit.name} waits.`);
  finishHeroAction();
}

function endTurn() {
  if (game.state.phase !== 'hero' || game.busy) return;
  for (const hero of aliveUnits(game.state, 'hero')) hero.acted = true;
  deselect();
  startEnemyPhase();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function animateEnemyMove(enemy, plan) {
  const reach = reachableTiles(game.state, enemy);
  const path = pathTo(reach, enemy, plan.x, plan.y);
  for (const step of path.slice(1)) {
    enemy.x = step.x;
    enemy.y = step.y;
    sfx.move();
    await sleep(130);
  }
  enemy.x = plan.x;
  enemy.y = plan.y;
}

async function startEnemyPhase() {
  const state = game.state;
  state.phase = 'enemy';
  game.busy = true;
  applyFortHealingSafe(state, 'enemy');
  await sleep(450);
  for (const enemy of aliveUnits(state, 'enemy')) {
    if (state.phase !== 'enemy') break;
    if (enemy.hp <= 0) continue;
    state.cursor = { x: enemy.x, y: enemy.y };
    const plan = planEnemyAction(state, enemy);
    await animateEnemyMove(enemy, plan);
    await sleep(160);
    const events = executeEnemyPlan(state, enemy, plan);
    playEventSounds(events);
    if (checkChapterEnd(state)) {
      game.busy = false;
      endChapter();
      return;
    }
    await sleep(340);
  }
  state.turn += 1;
  state.phase = 'hero';
  for (const hero of aliveUnits(state, 'hero')) {
    hero.acted = false;
    hero.moved = false;
  }
  applyFortHealingSafe(state, 'hero');
  game.busy = false;
  sfx.turn();
  pushLog(state, `Turn ${state.turn}. Your move.`);
  const first = aliveUnits(state, 'hero')[0];
  if (first) selectHero(first);
}

function endChapter() {
  const state = game.state;
  game.screen = 'end';
  game.busy = false;
  if (state.phase === 'won') {
    game.carry = carryOver(state);
    sfx.victory();
  } else {
    sfx.defeat();
  }
}

function startChapter(index) {
  game.state = newBattle(index, index > 0 ? game.carry : null);
  game.screen = 'chapter';
  game.busy = false;
  deselect();
}

function beginBattle() {
  game.screen = 'play';
  sfx.unlock();
  startMusic();
  const first = aliveUnits(game.state, 'hero')[0];
  if (first) selectHero(first);
}

function handleClick(intent) {
  sfx.unlock();
  if (game.screen === 'title') {
    if (buttonFromPixel(intent.px, intent.py, ['start'])) startChapter(0);
    return;
  }
  if (game.screen === 'chapter') {
    beginBattle();
    return;
  }
  if (game.screen === 'end') {
    const won = game.state.phase === 'won';
    const finalChapter = game.state.chapterIndex >= CHAPTERS.length - 1;
    if (won && !finalChapter && buttonFromPixel(intent.px, intent.py, ['next'])) {
      startChapter(game.state.chapterIndex + 1);
    } else if (buttonFromPixel(intent.px, intent.py, ['retry'])) {
      if (won && finalChapter) game.carry = null;
      startChapter(won && finalChapter ? 0 : game.state.chapterIndex);
    }
    return;
  }
  if (game.busy || game.state.phase !== 'hero') return;
  const button = buttonFromPixel(intent.px, intent.py, ['endTurn', 'wait']);
  if (button === 'endTurn') return endTurn();
  if (button === 'wait') return waitSelected();
  if (!intent.tile) return;
  const { x, y } = intent.tile;
  game.state.cursor = { x, y };
  const clicked = unitAt(game.state, x, y);
  const unit = selectedUnit(game.state);

  // Strike a marked target.
  if (unit && clicked && currentTargets().some((t) => t.id === clicked.id)) {
    return strikeTarget(clicked);
  }
  // Select (or reselect) a hero who can still act.
  if (clicked && clicked.side === 'hero' && !clicked.acted && !game.movedThisSelection) {
    return selectHero(clicked);
  }
  // Move the selected hero.
  if (unit && !game.movedThisSelection && game.reach && game.reach.dist.has(key(x, y))) {
    return moveSelectedTo({ x, y });
  }
}

function handleHover(intent) {
  game.hoverTile = intent.tile;
  const names = game.screen === 'title'
    ? ['start']
    : game.screen === 'end'
      ? ['next', 'retry']
      : ['endTurn', 'wait'];
  game.hoverButton = buttonFromPixel(intent.px, intent.py, names);
  updatePathPreview();
}

function handleKey(keyName) {
  sfx.unlock();
  if (game.screen === 'title' && (keyName === 'Enter' || keyName === ' ')) return startChapter(0);
  if (game.screen === 'chapter') return beginBattle();
  if (game.screen !== 'play' || game.busy || game.state.phase !== 'hero') return;
  const cursor = game.state.cursor;
  if (keyName === 'ArrowUp') cursor.y = Math.max(0, cursor.y - 1);
  else if (keyName === 'ArrowDown') cursor.y = Math.min(8, cursor.y + 1);
  else if (keyName === 'ArrowLeft') cursor.x = Math.max(0, cursor.x - 1);
  else if (keyName === 'ArrowRight') cursor.x = Math.min(11, cursor.x + 1);
  else if (keyName === 'Enter' || keyName === ' ') {
    game.hoverTile = { ...cursor };
    handleClick({ tile: { ...cursor }, px: -1, py: -1 });
    return;
  } else if (keyName === 'e' || keyName === 'E') return endTurn();
  else if (keyName === 'w' || keyName === 'W') return waitSelected();
  else if (keyName === 'Escape') {
    if (game.movedThisSelection) return waitSelected();
    return deselect();
  } else if (keyName === 'Tab') {
    const ready = aliveUnits(game.state, 'hero').filter((u) => !u.acted);
    if (ready.length > 0) {
      const idx = ready.findIndex((u) => u.id === game.state.selectedId);
      selectHero(ready[(idx + 1) % ready.length]);
    }
    return;
  } else {
    return;
  }
  game.hoverTile = { ...cursor };
  updatePathPreview();
}

attachInput(canvas, (intent) => {
  if (intent.type === 'click') handleClick(intent);
  else if (intent.type === 'hover') handleHover(intent);
  else if (intent.type === 'key') handleKey(intent.key);
});

// Screenshot presets: real game states, arranged deterministically so the
// cover shot shows a mid-battle forecast with overlays up.
function setupShot(kind) {
  if (kind === 'start') {
    game.screen = 'title';
    return;
  }
  if (kind === 'end') {
    game.state = newBattle(1, null);
    game.state.phase = 'won';
    game.state.turn = 9;
    for (const enemy of aliveUnits(game.state, 'enemy')) enemy.hp = 0;
    for (const hero of aliveUnits(game.state, 'hero')) hero.level = 3;
    game.screen = 'end';
    return;
  }
  // play: chapter 1, turn 3, knight at the bridge about to strike.
  game.state = newBattle(0, null);
  game.screen = 'play';
  game.state.turn = 3;
  const byName = (name) => game.state.units.find((u) => u.name === name);
  const bram = byName('Bram');
  bram.x = 6; bram.y = 4; bram.hp = 24; bram.level = 2;
  const wren = byName('Wren');
  wren.x = 4; wren.y = 3;
  const sola = byName('Sola');
  sola.x = 4; sola.y = 5;
  const mira = byName('Mira');
  mira.x = 3; mira.y = 4;
  const pip = byName('Pip');
  pip.x = 5; pip.y = 2;
  const rook = byName('Rook');
  rook.x = 7; rook.y = 4; rook.hp = 13;
  byName('Vex').hp = 16;
  pushLog(game.state, 'Wren hits Vex for 6.');
  pushLog(game.state, 'Bram crosses the bridge.');
  pushLog(game.state, 'Turn 3. Your move.');
  selectHero(bram);
  game.hoverTile = { x: 7, y: 4 };
  game.state.cursor = { x: 7, y: 4 };
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) setupShot(shot);

function frame() {
  if (game.state.shake > 0) game.state.shake = Math.max(0, game.state.shake - 0.7);
  const targets = game.screen === 'play' ? currentTargets() : [];
  draw(ctx, game.state, {
    screen: game.screen,
    reach: game.reach,
    threat: game.threat,
    path: game.path,
    cursor: game.screen === 'play' ? game.state.cursor : null,
    selectedId: game.state.selectedId,
    targetIds: new Set(targets.map((t) => t.id)),
    focusUnit: focusUnit(),
    forecast: game.screen === 'play' ? forecastView() : null,
    hint: defaultHint(),
    busy: game.busy,
    hoverButton: game.hoverButton,
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
