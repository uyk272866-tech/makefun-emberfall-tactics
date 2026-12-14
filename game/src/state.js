import { CLASSES, TERRAIN } from './config.js';
import { CHAPTERS } from './maps.js';
import { reachableTiles, attackTiles } from './pathfinding.js';
import { forecast, resolveAttack, splashTargets } from './combat.js';
import { planEnemyTurn } from './ai.js';

function mulberry32(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function statFor(classData, ...keys) {
  for (const key of keys) {
    if (classData[key] !== undefined) return classData[key];
  }
  return 0;
}

function makeUnit(definition, side, id) {
  const cls = definition.cls ?? definition.class ?? definition.type;
  const classData = CLASSES[cls] ?? {};
  const unit = {
    id: definition.id ?? `${side}-${id}`,
    cls,
    name: definition.name ?? cls,
    side,
    x: definition.x,
    y: definition.y,
    hp: definition.hp ?? statFor(classData, 'hp', 'maxHp'),
    maxHp: definition.maxHp ?? statFor(classData, 'maxHp', 'hp'),
    atk: definition.atk ?? statFor(classData, 'atk', 'attack'),
    def: definition.def ?? statFor(classData, 'def', 'defense'),
    spd: definition.spd ?? statFor(classData, 'spd', 'speed'),
    move: definition.move ?? statFor(classData, 'move', 'movement'),
    rangeMin: definition.rangeMin ?? classData.rangeMin ?? classData.range?.[0] ?? 1,
    rangeMax: definition.rangeMax ?? classData.rangeMax ?? classData.range?.[1] ?? 1,
    hit: definition.hit ?? classData.hit ?? 100,
    crit: definition.crit ?? classData.crit ?? 0,
    heal: definition.heal ?? classData.heal ?? 0,
    splash: definition.splash ?? classData.splash ?? 0,
    level: definition.level ?? 1,
    xp: definition.xp ?? 0,
    acted: false,
    moved: false,
    boss: !!definition.boss,
    alive: true
  };

  if (unit.hp === undefined) unit.hp = 1;
  if (unit.maxHp === undefined) unit.maxHp = unit.hp;
  return unit;
}

export class Game {
  constructor(seed = 1) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.screen = 'title';
    this.loadChapter(0, true);
  }

  // Chapter setup and unit persistence
  loadChapter(index, fresh = false) {
    const previousPlayers = !fresh && index > 0
      ? this.aliveUnits('player').map(unit => ({
          name: unit.name,
          level: unit.level,
          xp: unit.xp,
          maxHp: unit.maxHp,
          atk: unit.atk,
          def: unit.def,
          spd: unit.spd,
          hp: unit.hp
        }))
      : [];

    this.chapterIndex = index;
    this.chapter = CHAPTERS[index];
    if (!this.chapter) throw new RangeError(`Unknown chapter: ${index}`);

    const rows = this.chapter.grid ?? this.chapter.map ?? this.chapter.terrain ?? [];
    this.grid = rows.map(row => {
      const chars = typeof row === 'string' ? [...row] : row;
      return chars.map(char => {
        if (char === '.') return 'plain';
        if (char === 'F') return 'forest';
        if (char === 'H') return 'hill';
        if (char === 'W') return 'water';
        if (char === 'T') return 'fort';
        if (char === 'B') return 'bridge';
        return char;
      });
    });

    const players = (this.chapter.player ?? []).map((unit, i) =>
      makeUnit(unit, 'player', i)
    );

    // Balance: the player's five heroes are veterans — tougher than the
    // warband rank and file, so positioning (not raw numbers) decides.
    for (const unit of players) {
      unit.maxHp += 8;
      unit.hp = unit.maxHp;
      unit.atk += 2;
      unit.def += 1;
    }

    for (const unit of players) {
      const carry = previousPlayers.find(saved => saved.name === unit.name);
      if (!carry) continue;
      unit.level = carry.level;
      unit.xp = carry.xp;
      unit.maxHp = carry.maxHp;
      unit.atk = carry.atk;
      unit.def = carry.def;
      unit.spd = carry.spd;
      unit.hp = unit.maxHp;
    }

    const enemies = (this.chapter.enemy ?? []).map((unit, i) =>
      makeUnit(unit, 'enemy', i)
    );

    this.units = [...players, ...enemies];
    this.turn = 1;
    this.phase = 'player';
    this.selected = null;
    this.reachable = null;
    this.targets = [];
    this.healTargets = [];
    this.pendingMove = null;
    this.log = [this.chapter.objective ?? 'Defeat all enemies.'];
    this.winner = null;
    return this;
  }

  // Board and unit lookup
  inBoard(x, y) {
    return Number.isInteger(x) && Number.isInteger(y) &&
      y >= 0 && y < this.grid.length &&
      x >= 0 && x < (this.grid[y]?.length ?? 0);
  }

  terrainAt(x, y) {
    return this.inBoard(x, y) ? this.grid[y][x] : null;
  }

  unitAt(x, y) {
    return this.units.find(unit =>
      unit.alive && unit.x === x && unit.y === y
    ) ?? null;
  }

  aliveUnits(side) {
    return this.units.filter(unit => unit.alive && (!side || unit.side === side));
  }

  // Selection, movement, and targeting
  select(unit) {
    if (this.phase !== 'player' || !unit?.alive ||
        unit.side !== 'player' || unit.acted) {
      return false;
    }

    this.selected = unit;
    this.reachable = reachableTiles(this, unit);
    this.targets = this.targetsFrom(unit, unit.x, unit.y);
    this.healTargets = this.healTargetsFrom(unit, unit.x, unit.y);
    this.pendingMove = null;
    return true;
  }

  deselect() {
    this.selected = null;
    this.reachable = null;
    this.targets = [];
    this.healTargets = [];
    this.pendingMove = null;
  }

  targetsFrom(unit, x, y) {
    const tileSet = attackTiles(this, unit, x, y);
    return this.aliveUnits(unit.side === 'player' ? 'enemy' : 'player')
      .filter(target => tileSet.has(`${target.x},${target.y}`));
  }

  healTargetsFrom(cleric, x = cleric.x, y = cleric.y) {
    if (cleric.heal <= 0) return [];
    return this.aliveUnits(cleric.side).filter(ally =>
      Math.abs(ally.x - x) + Math.abs(ally.y - y) <= 1 &&
      ally.hp < ally.maxHp
    );
  }

  moveUnit(unit, x, y) {
    if (!unit?.alive || !this.inBoard(x, y)) return false;
    unit.x = x;
    unit.y = y;
    unit.moved = true;
    this.targets = this.targetsFrom(unit, x, y);
    this.healTargets = this.healTargetsFrom(unit, x, y);
    return true;
  }

  // Combat, healing, and turn actions
  attack(attacker, defender) {
    if (!attacker?.alive || !defender?.alive) return [];

    const events = resolveAttack(this, attacker, defender) ?? [];
    const hit = events.some(event =>
      event.unit === defender &&
      (event.type === 'hit' || event.type === 'crit')
    );

    if (attacker.splash && hit) {
      const splash = splashTargets(this, defender) ?? [];
      for (const target of splash) {
        if (!target?.alive || target === defender) continue;
        const prediction = forecast(this, attacker, target);
        const predictedDamage = typeof prediction === 'number'
          ? prediction
          : prediction?.damage ?? prediction?.dmg ?? 0;
        const amount = Math.max(1, Math.floor(predictedDamage / 2));
        target.hp -= amount;
        events.push({ type: 'splash', unit: target, amount });
      }
    }

    const killed = new Set();
    for (const unit of this.units) {
      if (unit.alive && unit.hp <= 0) {
        unit.alive = false;
        if (!events.some(event => event.type === 'death' && event.unit === unit)) {
          events.push({ type: 'death', unit });
        }
        killed.add(unit);
      }
    }

    if (attacker.side === 'player' && hit) {
      attacker.xp += 10;
      for (const unit of killed) {
        if (unit.side === 'enemy') attacker.xp += 30;
      }
      this.checkLevelUp(attacker, events);
    }

    attacker.acted = true;
    this.deselect();
    this.checkEnd();
    return events;
  }

  healUnit(cleric, target) {
    if (!cleric?.alive || !target?.alive || cleric.heal <= 0) return [];
    const amount = Math.min(cleric.heal, target.maxHp - target.hp);
    if (amount <= 0) return [];

    target.hp += amount;
    cleric.acted = true;
    cleric.xp += 15;
    const events = [{ type: 'heal', unit: target, amount, by: cleric }];
    this.checkLevelUp(cleric, events);
    this.deselect();
    return events;
  }

  checkLevelUp(unit, events) {
    while (unit.xp >= 100) {
      unit.xp -= 100;
      unit.level += 1;
      unit.maxHp += 3;
      unit.hp += 3;
      unit.atk += 1;
      unit.def += 1;
      unit.spd += 1;
      events.push({ type: 'levelup', unit });
    }
  }

  wait(unit) {
    if (!unit?.alive) return;
    unit.acted = true;
    this.deselect();
  }

  endPlayerPhase() {
    if (this.phase !== 'player') return [];
    this.phase = 'enemy';

    for (const unit of this.aliveUnits('enemy')) {
      if (this.terrainAt(unit.x, unit.y) === 'fort') {
        unit.hp = Math.min(unit.maxHp, unit.hp + (TERRAIN.fort?.heal ?? 0));
      }
    }

    return planEnemyTurn(this);
  }

  applyEnemyAction(action) {
    if (!action?.unit?.alive) return [];
    const unit = action.unit;
    if (action.moveTo) {
      this.moveUnit(unit, action.moveTo.x, action.moveTo.y);
    }

    let events = [];
    const target = action.targetId
      ? this.units.find(candidate => candidate.id === action.targetId && candidate.alive)
      : action.target;

    if (target) {
      events = this.attack(unit, target);
    } else {
      unit.acted = true;
    }
    unit.acted = true;
    this.deselect();
    this.checkEnd();
    return events;
  }

  startPlayerPhase() {
    this.turn += 1;
    this.phase = 'player';

    for (const unit of this.aliveUnits('player')) {
      unit.acted = false;
      unit.moved = false;
      if (this.terrainAt(unit.x, unit.y) === 'fort') {
        unit.hp = Math.min(unit.maxHp, unit.hp + (TERRAIN.fort?.heal ?? 0));
      }
    }

    this.log.push(`Turn ${this.turn}`);
    return this.phase;
  }

  // Chapter and game completion
  checkEnd() {
    if (this.aliveUnits('player').length === 0) {
      this.phase = 'lost';
      this.winner = 'enemy';
    } else if (this.aliveUnits('enemy').length === 0) {
      if (this.chapterIndex < CHAPTERS.length - 1) {
        this.phase = 'chapter-clear';
      } else {
        this.phase = 'won';
        this.winner = 'player';
      }
    }
    return this.phase;
  }

  nextChapter() {
    if (this.chapterIndex >= CHAPTERS.length - 1) return false;
    this.loadChapter(this.chapterIndex + 1);
    this.screen = 'game';
    return true;
  }

  startGame() {
    this.screen = 'game';
    this.loadChapter(0, true);
    return this.phase;
  }

  // Stable UI ordering for the turn list
  turnOrder() {
    return this.aliveUnits()
      .slice()
      .sort((a, b) =>
        b.spd - a.spd ||
        (a.side === b.side ? 0 : a.side === 'player' ? -1 : 1) ||
        a.name.localeCompare(b.name)
      )
      .map(unit => ({
        id: unit.id,
        name: unit.name,
        side: unit.side,
        hp: unit.hp
      }));
  }
}
