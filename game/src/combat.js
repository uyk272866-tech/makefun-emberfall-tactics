// game/src/combat.js
import { TERRAIN } from "./config.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function hillBonus(game, unit) {
  const terrain = TERRAIN[game.terrainAt(unit.x, unit.y)];
  return terrain?.rangeBonus && unit.rangeMax > 1 ? terrain.rangeBonus : 0;
}

function canReach(game, attacker, defender) {
  const range = attacker.rangeMax + hillBonus(game, attacker);
  const d = distance(attacker, defender);
  return d >= attacker.rangeMin && d <= range;
}

function damageAgainst(game, attacker, defender) {
  const terrain = TERRAIN[game.terrainAt(defender.x, defender.y)];
  return Math.max(0, attacker.atk - defender.def - (terrain?.def ?? 0));
}

function hitAgainst(game, attacker, defender) {
  const terrain = TERRAIN[game.terrainAt(defender.x, defender.y)];
  return clamp(
    attacker.hit + (attacker.spd - defender.spd) * 2 - (terrain?.avoid ?? 0),
    5,
    100,
  );
}

export function forecast(game, attacker, defender) {
  const canCounter = canReach(game, defender, attacker);
  return {
    dmg: damageAgainst(game, attacker, defender),
    hit: hitAgainst(game, attacker, defender),
    crit: attacker.crit ?? 0,
    canCounter,
    counterDmg: canCounter ? damageAgainst(game, defender, attacker) : 0,
    counterHit: canCounter ? hitAgainst(game, defender, attacker) : 0,
  };
}

export function resolveAttack(game, attacker, defender) {
  const rng = typeof game.rng === "function" ? game.rng : Math.random;
  const events = [];
  const attackForecast = forecast(game, attacker, defender);

  if (rng() * 100 >= attackForecast.hit) {
    events.push({ type: "miss", unit: defender, amount: 0, by: attacker });
  } else {
    const critical = rng() * 100 < attackForecast.crit;
    const amount = attackForecast.dmg * (critical ? 3 : 1);
    defender.hp = Math.max(0, defender.hp - amount);
    events.push({
      type: critical ? "crit" : "hit",
      unit: defender,
      amount,
      by: attacker,
    });
    if (defender.hp <= 0) {
      events.push({ type: "death", unit: defender, amount: 0, by: attacker });
    }
  }

  if (defender.hp > 0 && attackForecast.canCounter) {
    const counterForecast = forecast(game, defender, attacker);
    if (rng() * 100 >= counterForecast.hit) {
      events.push({ type: "miss", unit: attacker, amount: 0, by: defender, counter: true });
    } else {
      const critical = rng() * 100 < counterForecast.crit;
      const amount = counterForecast.dmg * (critical ? 3 : 1);
      attacker.hp = Math.max(0, attacker.hp - amount);
      events.push({
        type: "counter",
        unit: attacker,
        amount,
        by: defender,
        crit: critical,
      });
      if (attacker.hp <= 0) {
        events.push({ type: "death", unit: attacker, amount: 0, by: defender });
      }
    }
  }

  return events;
}

export function splashTargets(game, defender) {
  return game.units.filter(
    (unit) =>
      unit.hp > 0 &&
      unit.id !== defender.id &&
      unit.side === defender.side &&
      Math.abs(unit.x - defender.x) + Math.abs(unit.y - defender.y) === 1,
  );
}

