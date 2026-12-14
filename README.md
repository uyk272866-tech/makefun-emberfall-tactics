# Emberfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/uyk272866-tech/makefun-emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/uyk272866-tech/makefun-emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Built for the [make.fun bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

A turn-based tactics game in plain canvas and ES modules — no build step,
no dependencies, no network. Open `game/index.html` through any static
server (or run `node serve.ts`) and play in desktop Chrome.

## The game

Five heroes — a knight, an archer, a splash-damage mage, a healing cleric
and a critical-happy scout — fight through two chapters on a 12×9 grid:

1. **The Ford at Emberfall** — brigands hold the only bridge over a river.
2. **The Warlord's Fort** — nine enemies behind fort walls, the Ash
   Warlord among them.

Terrain matters: forests blunt incoming damage, highlands extend attack
range, forts mend wounds each turn, and the river can only be crossed at
the bridge. Selecting a hero shows movement in blue and strike range in
red; hovering a target shows an honest damage forecast, counter included.
Heroes gain experience, level up, and carry their growth into chapter 2.
The enemy pack focuses fire on your weakest hero — protect the cleric.

## Controls

- **Mouse**: click a hero, click a blue tile to move, click a marked
  target to strike. Buttons end the turn or make a hero wait.
- **Keyboard**: arrow keys move the cursor, Enter selects/confirms,
  Tab cycles heroes, W waits, E ends the turn, Esc cancels.

## Layout

- `game/index.html` — the page; loads `game/src/main.js` as a module.
- `game/src/config.js` — board geometry, terrain rules, unit classes.
- `game/src/maps.js` — the two chapters.
- `game/src/state.js` — battle state and queries.
- `game/src/pathfinding.js` — movement, range rings, threat overlay.
- `game/src/combat.js` — forecasts, strikes, counters, splash, XP.
- `game/src/ai.js` — enemy planning: focus fire on the weak.
- `game/src/render.js` — all canvas drawing.
- `game/src/input.js` — mouse/keyboard intents.
- `game/src/audio.js` — synthesized WebAudio effects and motif.
- `game/src/main.js` — screen flow and the enemy phase.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`.
