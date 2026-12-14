// Enemy AI. Each foe scores every (destination, target) pair it can reach
// and takes the best: finishing a wounded hero beats raw damage, damage
// beats advancing, and standing in cover breaks ties. Heroes left at low
// health are hunted first — the pack focuses the weak.

import { CLASSES } from './config.js';
import { aliveUnits, terrainAt } from './state.js';
import { manhattan, reachableTiles } from './pathfinding.js';
import { forecast, resolveAction, validTargets } from './combat.js';

function scoreStrike(state, enemy, fromX, fromY, target) {
  const fc = forecast(state, enemy, fromX, fromY, target);
  let score = fc.amount * 10;
  if (fc.kills) score += 500;
  // Focus fire: prefer the hero closest to death.
  score += (1 - target.hp / target.maxHp) * 120;
  // The cleric is worth hunting.
  if (target.cls === 'cleric') score += 60;
  // Splash value.
  for (const s of fc.splash || []) score += s.amount * 6;
  // Avoid suicidal counters unless the strike kills.
  score -= fc.counter * 7;
  // Prefer ending the move in cover.
  const terrain = terrainAt(state, fromX, fromY);
  if (terrain) score += terrain.defense * 8 + terrain.heal * 4;
  return score;
}

// Decide one enemy's whole action: where to stand and whom to strike.
// Returns {x, y, target} — target null means "advance and wait".
export function planEnemyAction(state, enemy) {
  const heroes = aliveUnits(state, 'hero');
  if (heroes.length === 0) return { x: enemy.x, y: enemy.y, target: null };
  const { dist } = reachableTiles(state, enemy);
  let best = null;

  for (const k of dist.keys()) {
    const [x, y] = k.split(',').map(Number);
    for (const target of validTargets(state, enemy, x, y)) {
      if (target.side !== 'hero') continue;
      const score = scoreStrike(state, enemy, x, y, target);
      if (!best || score > best.score) best = { x, y, target, score };
    }
  }
  if (best) return best;

  // No strike in reach: advance toward the weakest hero, preferring cover.
  const prey = [...heroes].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  let advance = { x: enemy.x, y: enemy.y, target: null, score: -Infinity };
  for (const k of dist.keys()) {
    const [x, y] = k.split(',').map(Number);
    const terrain = terrainAt(state, x, y);
    const cover = terrain ? terrain.defense * 2 + terrain.heal : 0;
    const score = -manhattan(x, y, prey.x, prey.y) * 10 + cover;
    if (score > advance.score) advance = { x, y, target: null, score };
  }
  return advance;
}

// Run one enemy's action immediately (movement is animated by main.js
// through the returned plan; this applies the strike itself).
export function executeEnemyPlan(state, enemy, plan) {
  enemy.x = plan.x;
  enemy.y = plan.y;
  enemy.moved = true;
  if (plan.target && plan.target.hp > 0) {
    return resolveAction(state, enemy, plan.target);
  }
  enemy.acted = true;
  return [];
}

export function enemyClassLabel(enemy) {
  return CLASSES[enemy.cls].label;
}
