import { TERRAIN } from "./config.js";
import { attackTiles, reachableTiles } from "./pathfinding.js";
import { forecast } from "./combat.js";

const keyOf = (x, y) => `${x},${y}`;
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function planEnemyTurn(game) {
  const enemies = game.units
    .filter((unit) => unit.side === "enemy" && unit.hp > 0)
    .slice()
    .sort((a, b) => (a.turnOrder ?? 0) - (b.turnOrder ?? 0));
  const players = game.units.filter((unit) => unit.side === "player" && unit.hp > 0);
  const positions = new Map(game.units.map((unit) => [unit.id, { x: unit.x, y: unit.y }]));
  const plans = [];

  const proxyFor = (actingUnit) => ({
    units: game.units,
    terrainAt: (x, y) => game.terrainAt(x, y),
    unitAt(x, y) {
      for (const unit of game.units) {
        const position = positions.get(unit.id);
        if (position?.x === x && position?.y === y && unit.hp > 0) return unit;
      }
      return null;
    },
  });

  for (const original of enemies) {
    const start = positions.get(original.id);
    if (!start || original.hp <= 0) continue;

    const unit = { ...original, x: start.x, y: start.y };
    const localGame = proxyFor(unit);
    const reachable = reachableTiles(localGame, unit);
    const destinations = [...reachable.values()];
    const stayingKey = keyOf(unit.x, unit.y);
    if (!reachable.has(stayingKey)) {
      destinations.push({ x: unit.x, y: unit.y, cost: 0, prev: null });
    }

    let bestAttack = null;
    for (const tile of destinations) {
      const tiles = attackTiles(localGame, unit, tile.x, tile.y);
      for (const target of players) {
        if (target.hp <= 0) continue;
        const position = positions.get(target.id);
        if (!position || !tiles.has(keyOf(position.x, position.y))) continue;

        const targetAtTile = { ...target, x: position.x, y: position.y };
        const attackerAtTile = { ...unit, x: tile.x, y: tile.y };
        const estimate = forecast(localGame, attackerAtTile, targetAtTile);
        const expectedDamage = estimate.dmg * estimate.hit / 100;
        const killBonus = estimate.dmg >= target.hp ? 50 : 0;
        const focusBonus = Math.max(0, 18 - target.hp) * 0.35;
        const exposed = players.reduce((count, player) => {
          if (player.hp <= 0) return count;
          const playerPosition = positions.get(player.id);
          if (!playerPosition) return count;
          const playerAtPosition = { ...player, x: playerPosition.x, y: playerPosition.y };
          const range = playerAtPosition.rangeMax;
          const d = distance(tile, playerAtPosition);
          return count + (d >= playerAtPosition.rangeMin && d <= range ? 1 : 0);
        }, 0);
        const terrain = TERRAIN[game.terrainAt(tile.x, tile.y)];
        const score = expectedDamage + killBonus + focusBonus - exposed * 1.25 +
          (terrain?.def ?? 0) * 0.2;

        if (!bestAttack || score > bestAttack.score) {
          bestAttack = {
            score,
            moveTo: tile.x === unit.x && tile.y === unit.y ? null : { x: tile.x, y: tile.y },
            targetId: target.id,
          };
        }
      }
    }

    if (bestAttack) {
      const destination = bestAttack.moveTo ?? { x: unit.x, y: unit.y };
      positions.set(original.id, destination);
      plans.push({ unit: original, moveTo: bestAttack.moveTo, targetId: bestAttack.targetId, healTargetId: null });
      continue;
    }

    const nearestDistance = players.reduce((minimum, player) => {
      const position = positions.get(player.id);
      return position && player.hp > 0
        ? Math.min(minimum, distance(start, position))
        : minimum;
    }, Infinity);

    if (original.boss && nearestDistance > original.move + original.rangeMax + 2) {
      plans.push({ unit: original, moveTo: null, targetId: null, healTargetId: null });
      continue;
    }

    let bestMove = null;
    for (const tile of destinations) {
      const nearest = players.reduce((minimum, player) => {
        const position = positions.get(player.id);
        return position && player.hp > 0
          ? Math.min(minimum, distance(tile, position))
          : minimum;
      }, Infinity);
      const terrain = TERRAIN[game.terrainAt(tile.x, tile.y)];
      const playerRanges = players.reduce((count, player) => {
        const position = positions.get(player.id);
        if (!position || player.hp <= 0) return count;
        const d = distance(tile, position);
        return count + (d >= player.rangeMin && d <= player.rangeMax ? 1 : 0);
      }, 0);
      const score = -nearest + (terrain?.def ?? 0) * 0.35 +
        (terrain?.avoid ?? 0) * 0.015 - playerRanges * 0.7;

      if (
        !bestMove ||
        score > bestMove.score ||
        (score === bestMove.score && tile.cost < bestMove.cost)
      ) {
        bestMove = { score, cost: tile.cost, x: tile.x, y: tile.y };
      }
    }

    const moveTo = bestMove && (bestMove.x !== unit.x || bestMove.y !== unit.y)
      ? { x: bestMove.x, y: bestMove.y }
      : null;
    if (moveTo) positions.set(original.id, moveTo);
    plans.push({ unit: original, moveTo, targetId: null, healTargetId: null });
  }

  return plans;
}

