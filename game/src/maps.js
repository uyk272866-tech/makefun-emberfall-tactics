// The two chapters of Emberfall Tactics.
// Terrain rows use the legend from config.js; each row is 12 tiles, 9 rows.
// Heroes always deploy on the left, the enemy force holds the right.

export const CHAPTERS = [
  {
    id: 1,
    title: 'Chapter 1 — The Ford at Emberfall',
    intro: 'Brigands hold the only bridge. Cross the river and drive them off.',
    objective: 'Defeat all 7 enemies',
    terrain: [
      '..T...~~..T.',
      '.T....~~....',
      '....T.~~.T..',
      '..^...~~....',
      '......==..F.',
      '..T...~~....',
      '....^.~~..T.',
      '.T....~~....',
      '..T...~~..T.',
    ],
    heroes: [
      { cls: 'knight', name: 'Bram', x: 2, y: 4 },
      { cls: 'archer', name: 'Wren', x: 1, y: 3 },
      { cls: 'mage', name: 'Sola', x: 1, y: 5 },
      { cls: 'cleric', name: 'Mira', x: 0, y: 4 },
      { cls: 'scout', name: 'Pip', x: 2, y: 2 },
    ],
    enemies: [
      { cls: 'brigand', name: 'Rook', x: 8, y: 4 },
      { cls: 'brigand', name: 'Vex', x: 9, y: 3 },
      { cls: 'brigand', name: 'Hobb', x: 9, y: 5 },
      { cls: 'archer', name: 'Sable', x: 10, y: 2 },
      { cls: 'hexer', name: 'Mother Ash', x: 10, y: 6 },
      { cls: 'brigand', name: 'Tam', x: 8, y: 7 },
      { cls: 'scout', name: 'Quick Nix', x: 8, y: 1 },
    ],
  },
  {
    id: 2,
    title: 'Chapter 2 — The Warlord\'s Fort',
    intro: 'The Ash Warlord waits behind his walls. Break the fort and end it.',
    objective: 'Defeat all 9 enemies, including the Warlord',
    terrain: [
      '.T....T...T.',
      '...^^...F...',
      '..T....T....',
      '.....~~..F..',
      '.F...==.....',
      '.....~~..T..',
      '..T....T....',
      '...^^...F...',
      '.T....T...T.',
    ],
    heroes: [
      { cls: 'knight', name: 'Bram', x: 2, y: 4 },
      { cls: 'archer', name: 'Wren', x: 1, y: 2 },
      { cls: 'mage', name: 'Sola', x: 1, y: 6 },
      { cls: 'cleric', name: 'Mira', x: 0, y: 4 },
      { cls: 'scout', name: 'Pip', x: 2, y: 6 },
    ],
    enemies: [
      { cls: 'brigand', name: 'Garr', x: 8, y: 3 },
      { cls: 'brigand', name: 'Odo', x: 8, y: 5 },
      { cls: 'archer', name: 'Sable', x: 9, y: 1 },
      { cls: 'archer', name: 'Fenn', x: 9, y: 7 },
      { cls: 'hexer', name: 'Mother Ash', x: 10, y: 4 },
      { cls: 'knight', name: 'Ser Cinder', x: 9, y: 4 },
      { cls: 'scout', name: 'Quick Nix', x: 8, y: 2 },
      { cls: 'brigand', name: 'Tam', x: 8, y: 6 },
      { cls: 'warlord', name: 'Ash Warlord', x: 11, y: 4 },
    ],
  },
];
