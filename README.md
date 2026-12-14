# Emberfall Tactics

An original turn-based tactics game in the browser: five heroes, two chapters,
terrain that matters (forest cover, hill range, fort healing, a river to cross),
damage forecasts, counterattacks, splash magic, XP and levels, and an enemy AI
that focus-fires your weakest unit.

Play: serve `game/` with any static server and open `index.html`.
Click a hero to see move tiles, click a tile to move, hover an enemy for the
damage forecast, click to attack. Clerics heal adjacent allies. `E` ends the
turn, `Tab` cycles heroes, arrows/WASD move the cursor, `Esc` cancels.

Source layout: `game/src/` split by job — config, maps, state, pathfinding,
combat, ai, render, input, audio, main. No libraries, no network.
