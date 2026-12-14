// Game state: one object describing the whole battle, plus helpers to
// build it from a chapter definition and to query units and terrain.

import { CLASSES, LEGEND, TERRAIN, makeRng } from './config.js';
import { CHAPTERS } from './maps.js';

let nextUnitId = 1;

export function makeUnit(spec, side) {
  const base = CLASSES[spec.cls];
  return {
    id: nextUnitId++,
    cls: spec.cls,
    name: spec.name,
    side, // 'hero' or 'enemy'
    x: spec.x,
    y: spec.y,
    level: 1,
    xp: 0,
    maxHp: base.hp,
    hp: base.hp,
    atk: base.atk,
    def: base.def,
    move: base.move,
    acted: false, // has finished its turn
    moved: false, // has used its movement this turn
  };
}

// Build a fresh battle for a chapter. `carry` optionally maps hero names to
// {level, xp, maxHp, atk, def} so veterans keep their growth between chapters.
export function newBattle(chapterIndex, carry) {
  const chapter = CHAPTERS[chapterIndex];
  const grid = chapter.terrain.map((row) =>
    row.split('').map((ch) => LEGEND[ch] || 'plain'),
  );
  const heroes = chapter.heroes.map((spec) => {
    const unit = makeUnit(spec, 'hero');
    const veteran = carry && carry[spec.name];
    if (veteran) {
      unit.level = veteran.level;
      unit.xp = veteran.xp;
      unit.maxHp = veteran.maxHp;
      unit.hp = veteran.maxHp;
      unit.atk = veteran.atk;
      unit.def = veteran.def;
    }
    return unit;
  });
  const enemies = chapter.enemies.map((spec) => makeUnit(spec, 'enemy'));
  return {
    chapterIndex,
    chapter,
    grid,
    units: [...heroes, ...enemies],
    turn: 1,
    phase: 'hero', // 'hero' | 'enemy' | 'won' | 'lost'
    selectedId: null,
    cursor: { x: heroes[0].x, y: heroes[0].y },
    log: [`${chapter.title}. ${chapter.objective}.`],
    rng: makeRng(20261214 + chapterIndex * 7919),
    floaters: [], // transient damage numbers drawn by render.js
    shake: 0,
  };
}

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || x >= state.grid[0].length || y >= state.grid.length) {
    return null;
  }
  return TERRAIN[state.grid[y][x]];
}

export function terrainKindAt(state, x, y) {
  if (x < 0 || y < 0 || x >= state.grid[0].length || y >= state.grid.length) {
    return null;
  }
  return state.grid[y][x];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

export function aliveUnits(state, side) {
  return state.units.filter((u) => u.hp > 0 && u.side === side);
}

export function selectedUnit(state) {
  return state.units.find((u) => u.id === state.selectedId) || null;
}

export function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

// Snapshot hero growth so the next chapter can carry it over.
export function carryOver(state) {
  const carry = {};
  for (const unit of aliveUnits(state, 'hero')) {
    carry[unit.name] = {
      level: unit.level,
      xp: unit.xp,
      maxHp: unit.maxHp,
      atk: unit.atk,
      def: unit.def,
    };
  }
  return carry;
}
