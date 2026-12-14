// game/src/pathfinding.js
import { COLS, ROWS, TERRAIN } from "./config.js";

const keyOf = (x, y) => `${x},${y}`;

export function reachableTiles(game, unit) {
  const reachable = new Map();
  const best = new Map();
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];

  best.set(keyOf(unit.x, unit.y), 0);

  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift();
    const currentKey = keyOf(current.x, current.y);

    if (current.cost !== best.get(currentKey)) continue;

    const occupant = game.unitAt(current.x, current.y);
    if (
      current.cost <= unit.move &&
      (!occupant || occupant.id === unit.id || occupant.side === unit.side)
    ) {
      // Allies can be crossed, but cannot be selected as destinations.
      if (!occupant || occupant.id === unit.id) {
        reachable.set(currentKey, {
          x: current.x,
          y: current.y,
          cost: current.cost,
          prev: currentKey === keyOf(unit.x, unit.y) ? null : best.get(`${current.x},${current.y}:prev`) ?? null,
        });
      }
    }

    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = current.x + dx;
      const y = current.y + dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;

      const terrain = TERRAIN[game.terrainAt(x, y)];
      if (!terrain || !Number.isFinite(terrain.moveCost)) continue;

      const nextKey = keyOf(x, y);
      const nextCost = current.cost + terrain.moveCost;
      if (nextCost > unit.move || nextCost >= (best.get(nextKey) ?? Infinity)) continue;

      const nextOccupant = game.unitAt(x, y);
      if (nextOccupant && nextOccupant.side !== unit.side) continue;

      best.set(nextKey, nextCost);
      best.set(`${nextKey}:prev`, currentKey);
      queue.push({ x, y, cost: nextCost });
    }
  }

  // Store the final predecessor links after Dijkstra has found each shortest path.
  for (const [key, tile] of reachable) {
    tile.prev = key === keyOf(unit.x, unit.y) ? null : best.get(`${key}:prev`) ?? null;
  }

  return reachable;
}

export function attackTiles(game, unit, fromX, fromY) {
  const tiles = new Set();
  const terrain = TERRAIN[game.terrainAt(fromX, fromY)];
  const hillBonus = terrain?.rangeBonus && unit.rangeMax > 1 ? terrain.rangeBonus : 0;
  const maxRange = unit.rangeMax + hillBonus;

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const distance = Math.abs(x - fromX) + Math.abs(y - fromY);
      if (distance >= unit.rangeMin && distance <= maxRange) {
        tiles.add(keyOf(x, y));
      }
    }
  }

  return tiles;
}

export function pathTo(reachable, x, y) {
  const key = keyOf(x, y);
  if (!reachable.has(key)) return [];

  const path = [];
  let currentKey = key;

  while (currentKey) {
    const tile = reachable.get(currentKey);
    if (!tile) return [];
    path.push({ x: tile.x, y: tile.y });
    currentKey = tile.prev;
  }

  return path.reverse();
}

