// game/src/maps.js

// Chapter one: the crossing at Gloamford
export const CHAPTERS = [
  {
    name: "The Gloamford Crossing",
    objective: "Defeat the Ashen Host and their warlord",
    grid: [
      "............",
      "..F..W..H...",
      "..F..W..H...",
      "....FW..F...",
      ".....B...T..",
      "....FW..F...",
      "..H..W..F...",
      "..F..W..H...",
      "............",
    ],
    player: [
      { cls: "knight", x: 1, y: 3, name: "Seren Vale" },
      { cls: "archer", x: 2, y: 2, name: "Tamsin Reed" },
      { cls: "mage", x: 1, y: 1, name: "Orren Voss" },
      { cls: "cleric", x: 0, y: 4, name: "Mira Sol" },
      { cls: "scout", x: 3, y: 5, name: "Perrin Ash" },
    ],
    enemy: [
      { cls: "brute", x: 9, y: 4, name: "Kharvek the Cinder", boss: true },
      { cls: "knight", x: 8, y: 2, name: "Drenn Blackthorn" },
      { cls: "archer", x: 10, y: 2, name: "Vaska Flint" },
      { cls: "mage", x: 9, y: 1, name: "Ilyra of the Veil" },
      { cls: "scout", x: 8, y: 6, name: "Rook Marr" },
      { cls: "knight", x: 10, y: 6, name: "Hadrik Stonejaw" },
      { cls: "archer", x: 7, y: 7, name: "Sella Crow" },
    ],
  },

  // Chapter two: the march through Emberfen
  {
    name: "The Emberfen March",
    objective: "Break the warband and silence both hexers",
    grid: [
      "............",
      "..F..W..H...",
      "....FB......",
      "...F.W..F...",
      "....FW...T..",
      "....FW..F...",
      ".....B......",
      "..H..W..F...",
      "............",
    ],
    player: [
      { cls: "knight", x: 1, y: 3, name: "Seren Vale" },
      { cls: "archer", x: 2, y: 2, name: "Tamsin Reed" },
      { cls: "mage", x: 1, y: 1, name: "Orren Voss" },
      { cls: "cleric", x: 0, y: 4, name: "Mira Sol" },
      { cls: "scout", x: 3, y: 5, name: "Perrin Ash" },
    ],
    enemy: [
      { cls: "brute", x: 9, y: 4, name: "Mauldrin Embermaw", boss: true },
      { cls: "hexer", x: 8, y: 1, name: "Veyra Thornspell" },
      { cls: "hexer", x: 10, y: 2, name: "Nox of the Hollow" },
      { cls: "knight", x: 8, y: 3, name: "Bramm Coalhand" },
      { cls: "archer", x: 10, y: 3, name: "Ketta Vane" },
      { cls: "scout", x: 8, y: 6, name: "Sorn Quickblade" },
      { cls: "knight", x: 10, y: 6, name: "Ulric Grayshield" },
      { cls: "archer", x: 7, y: 7, name: "Merek Flint" },
      { cls: "mage", x: 10, y: 7, name: "Ysolde Dusk" },
    ],
  },
];
