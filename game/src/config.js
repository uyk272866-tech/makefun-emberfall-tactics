// Emberfall Tactics — shared constants: board geometry, terrain rules, unit classes.
// Every other module reads its numbers from here so balance lives in one place.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 64;
export const BOARD_X = 24;
export const BOARD_Y = 96;
export const VIEW_W = 1152;
export const VIEW_H = 720;
export const PANEL_X = BOARD_X + COLS * TILE + 20;

// Terrain kinds. moveCost Infinity means impassable.
// defense: flat damage shaved off attacks against a unit standing here.
// rangeBonus: extra attack range granted to a unit standing here.
// heal: hit points restored at the start of the owner's turn.
export const TERRAIN = {
  plain:    { name: 'Plain',    moveCost: 1,        defense: 0, rangeBonus: 0, heal: 0, color: '#7fa653', edge: '#6b8f45' },
  forest:   { name: 'Forest',   moveCost: 2,        defense: 3, rangeBonus: 0, heal: 0, color: '#3e6b35', edge: '#33592b' },
  hill:     { name: 'Highland', moveCost: 2,        defense: 1, rangeBonus: 1, heal: 0, color: '#b09a63', edge: '#97824f' },
  fort:     { name: 'Fort',     moveCost: 1,        defense: 2, rangeBonus: 0, heal: 4, color: '#9a8f7d', edge: '#7d7260' },
  river:    { name: 'River',    moveCost: Infinity, defense: 0, rangeBonus: 0, heal: 0, color: '#3d6e9e', edge: '#2f5982' },
  bridge:   { name: 'Bridge',   moveCost: 1,        defense: 0, rangeBonus: 0, heal: 0, color: '#8a6a44', edge: '#6f5434' },
};

// Map legend characters used by maps.js.
export const LEGEND = {
  '.': 'plain',
  'T': 'forest',
  '^': 'hill',
  'F': 'fort',
  '~': 'river',
  '=': 'bridge',
};

// Unit classes. range is [min, max] Manhattan distance for a normal attack.
// splash: enemies adjacent to the target take half damage (mage).
// healPower: the cleric heals an ally instead of attacking.
// crit: percent chance of a critical hit for 1.5x damage.
export const CLASSES = {
  knight: {
    label: 'Knight', glyph: 'K', hp: 30, atk: 11, def: 6, move: 4,
    range: [1, 1], crit: 5, splash: false, healPower: 0,
    blurb: 'Armored front line. Shrugs off blows.',
    color: '#d8b25a', dark: '#8a6d2a',
  },
  archer: {
    label: 'Archer', glyph: 'A', hp: 20, atk: 10, def: 2, move: 5,
    range: [2, 3], crit: 15, splash: false, healPower: 0,
    blurb: 'Longbow. Deadly from the highland.',
    color: '#7fc46a', dark: '#4a7a3a',
  },
  mage: {
    label: 'Mage', glyph: 'M', hp: 18, atk: 13, def: 1, move: 4,
    range: [1, 2], crit: 10, splash: true, healPower: 0,
    blurb: 'Ember blast splashes neighbours.',
    color: '#b07fd4', dark: '#6f4a8f',
  },
  cleric: {
    label: 'Cleric', glyph: 'C', hp: 20, atk: 6, def: 3, move: 5,
    range: [1, 2], crit: 0, splash: false, healPower: 12,
    blurb: 'Mends allies. Keep her standing.',
    color: '#f2e3b3', dark: '#b39b55',
  },
  scout: {
    label: 'Scout', glyph: 'S', hp: 22, atk: 9, def: 3, move: 7,
    range: [1, 1], crit: 35, splash: false, healPower: 0,
    blurb: 'Fast blade, frequent criticals.',
    color: '#5ab8c9', dark: '#2f7284',
  },
  brigand: {
    label: 'Brigand', glyph: 'B', hp: 22, atk: 9, def: 3, move: 5,
    range: [1, 1], crit: 10, splash: false, healPower: 0,
    blurb: 'Roadside cutthroat.',
    color: '#c96a5a', dark: '#7d3a2f',
  },
  hexer: {
    label: 'Hexer', glyph: 'H', hp: 17, atk: 12, def: 1, move: 4,
    range: [1, 2], crit: 10, splash: true, healPower: 0,
    blurb: 'Cursed fire, splashing wide.',
    color: '#9e4a6b', dark: '#5f2a40',
  },
  warlord: {
    label: 'Warlord', glyph: 'W', hp: 44, atk: 15, def: 7, move: 4,
    range: [1, 1], crit: 15, splash: false, healPower: 0,
    blurb: 'The Ash Warlord himself.',
    color: '#e04a3a', dark: '#7d1f14',
  },
};

// Experience needed to gain a level, and what a level grants.
export const XP_PER_LEVEL = 100;
export const LEVEL_GAIN = { hp: 4, atk: 2, def: 1 };

// Deterministic pseudo-random generator so battles are reproducible
// and screenshots always render the same scene.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
