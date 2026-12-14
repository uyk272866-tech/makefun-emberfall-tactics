// Combat resolution: damage forecasts the player can trust, attacks with
// counters and splash, healing, experience and level-ups, and the checks
// that end a chapter. The forecast and the real strike share one formula,
// so what the panel promises is what happens (critical hits aside).

import { CLASSES, LEVEL_GAIN, XP_PER_LEVEL } from './config.js';
import { aliveUnits, pushLog, terrainAt } from './state.js';
import { inRange, manhattan } from './pathfinding.js';

export function classOf(unit) {
  return CLASSES[unit.cls];
}

// Flat damage of one strike: attack minus defense minus terrain cover,
// never below 1. A critical multiplies by 1.5, rounded down.
export function strikeDamage(state, attacker, defender, crit) {
  const cover = terrainAt(state, defender.x, defender.y)?.defense ?? 0;
  let dmg = Math.max(1, attacker.atk - defender.def - cover);
  if (crit) dmg = Math.max(1, Math.floor(dmg * 1.5));
  return dmg;
}

// Can `defender` hit back after being struck from (fromX, fromY)?
export function canCounter(state, defender, fromX, fromY) {
  if (defender.hp <= 0) return false;
  const cls = classOf(defender);
  if (cls.healPower > 0 && defender.side === 'hero') return false;
  const [lo, hi] = [cls.range[0], cls.range[1] + (terrainAt(state, defender.x, defender.y)?.rangeBonus ?? 0)];
  const d = manhattan(defender.x, defender.y, fromX, fromY);
  return d >= lo && d <= hi;
}

// The forecast panel's numbers for attacker striking defender from a tile.
export function forecast(state, attacker, fromX, fromY, defender) {
  const cls = classOf(attacker);
  if (cls.healPower > 0 && defender.side === attacker.side) {
    const healed = Math.min(cls.healPower, defender.maxHp - defender.hp);
    return { kind: 'heal', amount: healed, counter: 0, critChance: 0, kills: false };
  }
  const dmg = strikeDamage(state, attacker, defender, false);
  const splashTargets = cls.splash
    ? aliveUnits(state, defender.side).filter(
        (u) => u.id !== defender.id && manhattan(u.x, u.y, defender.x, defender.y) === 1,
      )
    : [];
  const counter = dmg >= defender.hp
    ? 0
    : canCounter(state, defender, fromX, fromY)
      ? strikeDamage(state, defender, { ...attacker, x: fromX, y: fromY }, false)
      : 0;
  return {
    kind: 'attack',
    amount: dmg,
    critChance: cls.crit,
    kills: dmg >= defender.hp,
    counter,
    splash: splashTargets.map((u) => ({
      name: u.name,
      amount: Math.max(1, Math.floor(strikeDamage(state, attacker, u, false) / 2)),
    })),
  };
}

function addFloater(state, unit, text, color) {
  state.floaters.push({ x: unit.x, y: unit.y, text, color, born: performance.now() });
}

export function gainXp(state, unit, amount, events) {
  if (unit.side !== 'hero' || unit.hp <= 0) return;
  unit.xp += amount;
  while (unit.xp >= XP_PER_LEVEL) {
    unit.xp -= XP_PER_LEVEL;
    unit.level += 1;
    unit.maxHp += LEVEL_GAIN.hp;
    unit.hp = Math.min(unit.maxHp, unit.hp + LEVEL_GAIN.hp);
    unit.atk += LEVEL_GAIN.atk;
    unit.def += LEVEL_GAIN.def;
    pushLog(state, `${unit.name} reaches level ${unit.level}!`);
    addFloater(state, unit, 'LEVEL UP', '#ffd75e');
    events.push({ type: 'levelup', unit });
  }
}

// Resolve one full action: attacker (already moved to fromX/fromY) strikes
// or heals target. Returns a list of events for sound and animation.
export function resolveAction(state, attacker, target) {
  const events = [];
  const cls = classOf(attacker);
  attacker.acted = true;

  if (cls.healPower > 0 && target.side === attacker.side) {
    const healed = Math.min(cls.healPower, target.maxHp - target.hp);
    target.hp += healed;
    pushLog(state, `${attacker.name} mends ${target.name} for ${healed}.`);
    addFloater(state, target, `+${healed}`, '#8fe388');
    events.push({ type: 'heal', unit: target });
    gainXp(state, attacker, 30, events);
    return events;
  }

  const crit = state.rng() * 100 < cls.crit;
  const dmg = strikeDamage(state, attacker, target, crit);
  target.hp -= dmg;
  pushLog(state, `${attacker.name} hits ${target.name} for ${dmg}${crit ? ' — critical!' : ''}.`);
  addFloater(state, target, crit ? `${dmg}!` : `${dmg}`, crit ? '#ffb13a' : '#ffffff');
  events.push({ type: crit ? 'crit' : 'hit', unit: target });
  state.shake = crit ? 6 : 3;

  if (cls.splash) {
    for (const bystander of aliveUnits(state, target.side)) {
      if (bystander.id === target.id) continue;
      if (manhattan(bystander.x, bystander.y, target.x, target.y) !== 1) continue;
      const splashDmg = Math.max(1, Math.floor(strikeDamage(state, attacker, bystander, false) / 2));
      bystander.hp -= splashDmg;
      pushLog(state, `Embers splash ${bystander.name} for ${splashDmg}.`);
      addFloater(state, bystander, `${splashDmg}`, '#ffb13a');
      if (bystander.hp <= 0) killUnit(state, bystander, attacker, events);
    }
  }

  if (target.hp <= 0) {
    killUnit(state, target, attacker, events);
  } else if (canCounter(state, target, attacker.x, attacker.y)) {
    const counterCrit = state.rng() * 100 < classOf(target).crit;
    const counterDmg = strikeDamage(state, target, attacker, counterCrit);
    attacker.hp -= counterDmg;
    pushLog(state, `${target.name} counters ${attacker.name} for ${counterDmg}.`);
    addFloater(state, attacker, `${counterDmg}`, '#ff8a7a');
    events.push({ type: 'counter', unit: attacker });
    if (attacker.hp <= 0) killUnit(state, attacker, target, events);
  }

  gainXp(state, attacker, target.hp <= 0 ? 60 : 25, events);
  return events;
}

function killUnit(state, unit, killer, events) {
  unit.hp = 0;
  pushLog(state, `${unit.name} falls!`);
  addFloater(state, unit, 'DOWN', '#ff5a4a');
  events.push({ type: 'death', unit });
  if (killer && killer.side === 'hero') gainXp(state, killer, 20, events);
}

// Targets a unit may act on from a given tile: enemies in range for most,
// wounded allies in range for the cleric (plus enemies at need).
export function validTargets(state, unit, fromX, fromY) {
  const cls = classOf(unit);
  const targets = [];
  for (const other of state.units) {
    if (other.hp <= 0 || other.id === unit.id) continue;
    if (!inRange(state, unit, fromX, fromY, other, cls.range)) continue;
    if (other.side !== unit.side) targets.push(other);
    else if (cls.healPower > 0 && other.hp < other.maxHp) targets.push(other);
  }
  return targets;
}

// After any action, decide whether the chapter is won or lost.
export function checkChapterEnd(state) {
  if (aliveUnits(state, 'enemy').length === 0) {
    state.phase = 'won';
    pushLog(state, 'The field is yours.');
    return 'won';
  }
  if (aliveUnits(state, 'hero').length === 0) {
    state.phase = 'lost';
    pushLog(state, 'The company has fallen.');
    return 'lost';
  }
  return null;
}

// Fort healing at the start of a side's turn.
export function applyFortHealing(state, side) {
  for (const unit of aliveUnits(state, side)) {
    const heal = terrainAt(state, unit.x, unit.y)?.heal ?? 0;
    if (heal > 0 && unit.hp < unit.maxHp) {
      const amount = Math.min(heal, unit.maxHp - unit.hp);
      unit.hp += amount;
      pushLog(state, `${unit.name} rests in the fort (+${amount}).`);
      addFloater(state, unit, `+${amount}`, '#8fe388');
    }
  }
}
