// Movement and targeting geometry: Dijkstra over terrain costs for the
// move overlay, Manhattan rings for attack range, and path reconstruction
// so the renderer can draw the route a unit will take.

import { COLS, ROWS } from './config.js';
import { terrainAt, unitAt } from './state.js';

export function key(x, y) {
  return x + ',' + y;
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

// Every tile `unit` can end its move on, with the cheapest cost to reach it.
// Allies may be passed through but not stopped on; enemies block entirely.
export function reachableTiles(state, unit) {
  const dist = new Map();
  const prev = new Map();
  dist.set(key(unit.x, unit.y), 0);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > dist.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const terrain = terrainAt(state, nx, ny);
      if (!terrain || terrain.moveCost === Infinity) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terrain.moveCost;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (cost < (dist.get(k) ?? Infinity)) {
        dist.set(k, cost);
        prev.set(k, key(cur.x, cur.y));
        queue.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Tiles occupied by allies are pass-through only, never a destination.
  for (const k of [...dist.keys()]) {
    const [x, y] = k.split(',').map(Number);
    const occupant = unitAt(state, x, y);
    if (occupant && occupant.id !== unit.id) dist.delete(k);
  }
  return { dist, prev };
}

// Rebuild the tile-by-tile route from the unit's start to (tx, ty).
export function pathTo(reach, unit, tx, ty) {
  const path = [];
  let k = key(tx, ty);
  if (!reach.dist.has(k)) return path;
  while (k) {
    const [x, y] = k.split(',').map(Number);
    path.unshift({ x, y });
    if (x === unit.x && y === unit.y) break;
    k = reach.prev.get(k);
  }
  return path;
}

// Attack range of a unit standing on a given tile: class range plus any
// highland bonus from the tile under its feet.
export function rangeFrom(state, unit, x, y, classRange) {
  const terrain = terrainAt(state, x, y);
  const bonus = terrain ? terrain.rangeBonus : 0;
  return [classRange[0], classRange[1] + bonus];
}

export function inRange(state, unit, fromX, fromY, target, classRange) {
  const [lo, hi] = rangeFrom(state, unit, fromX, fromY, classRange);
  const d = manhattan(fromX, fromY, target.x, target.y);
  return d >= lo && d <= hi;
}

// All tiles a unit could strike after moving: union of range rings around
// every reachable destination. Drawn as the red danger overlay.
export function threatTiles(state, unit, classRange) {
  const { dist } = reachableTiles(state, unit);
  const threat = new Set();
  for (const k of dist.keys()) {
    const [x, y] = k.split(',').map(Number);
    const [lo, hi] = rangeFrom(state, unit, x, y, classRange);
    for (let ty = 0; ty < ROWS; ty++) {
      for (let tx = 0; tx < COLS; tx++) {
        const d = manhattan(x, y, tx, ty);
        if (d >= lo && d <= hi) threat.add(key(tx, ty));
      }
    }
  }
  return threat;
}
