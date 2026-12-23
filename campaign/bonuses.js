// ===== Bonuses =====
// Rewards for the levels. They work until the end of the run.
// max: how many times the bonus can be taken.

import { SUPPORT } from '../abilities/support.js';

export const MAX_LIVES = 5;
const HASTE_FACTOR = 0.8; // every one makes the cooldown shorter

export const BONUSES = {
  shield: { icon: SUPPORT.shield.ICON, max: 1 },
  mirror: { icon: SUPPORT.mirror.ICON, max: 1 },
  hint: { icon: SUPPORT.hint.ICON, max: 1 },
  haste: { icon: '⏰', max: 3 },
  headStart: { icon: '🚀', max: 2 },
  life: { icon: '❤️', max: Infinity },
};

export function getAvailableBonuses({ bonuses, lives }) {
  return Object.keys(BONUSES).filter((key) =>
    key === 'life' ? lives < MAX_LIVES : (bonuses[key] ?? 0) < BONUSES[key].max,
  );
}

// What the bonuses give in the duel
export function getDuelBonuses(bonuses) {
  return {
    supports: ['mirror', 'shield', 'hint'].filter((key) => bonuses[key]),
    cooldownFactor: HASTE_FACTOR ** (bonuses.haste ?? 0),
    headStart: bonuses.headStart ?? 0,
  };
}
