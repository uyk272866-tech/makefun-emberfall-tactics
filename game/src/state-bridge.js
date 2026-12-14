// Bridge between the battle state and the turn conductor in main.js:
// re-exports the state helpers main.js needs and adapts fort healing
// from combat.js so main.js imports its whole vocabulary from one place.

import { applyFortHealing } from './combat.js';

export {
  aliveUnits,
  carryOver,
  newBattle,
  pushLog,
  selectedUnit,
  unitAt,
} from './state.js';

// Fort healing never throws mid-animation; guard it so a rendering
// hiccup can never stall the enemy phase.
export function applyFortHealingSafe(state, side) {
  try {
    applyFortHealing(state, side);
  } catch {
    // Healing is a bonus, not a blocker.
  }
}
