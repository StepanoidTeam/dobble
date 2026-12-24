// ===== Bonuses =====
// Rewards for the levels. They work until the end of the run.
// max: how many times the bonus can be taken. price: in the shop, in coins.

import { SUPPORT } from '../abilities/support.js';

export const MAX_LIVES = 5;
export const HAND_SIZE = 3; // debuffs the player takes to the duel
const HASTE_FACTOR = 0.8; // every one makes the cooldown shorter
const SLOW_FACTOR = 1.12; // every one gives the rival more time to search
const LUCK_FACTOR = 1.5;

export const BONUSES = {
  shield: { icon: SUPPORT.shield.ICON, max: 1, price: 30 },
  mirror: { icon: SUPPORT.mirror.ICON, max: 1, price: 35 },
  hint: { icon: SUPPORT.hint.ICON, max: 1, price: 35 },
  haste: { icon: '⏰', max: 3, price: 25 },
  headStart: { icon: '🚀', max: 2, price: 30 },
  slow: { icon: '🐢', max: 3, price: 30 },
  slot: { icon: '✋', max: 1, price: 45 },
  luck: { icon: '🍀', max: 1, price: 25 },
  life: { icon: '❤️', max: Infinity, price: 25 },
};
export const KEY_PRICE = 20;

const percent = (share) => Math.round(Math.abs(share) * 100);

// Numbers for the texts run.bonusText.*
export const BONUS_NUMBERS = {
  shield: { seconds: SUPPORT.shield.COOLDOWN_MS / 1000 },
  mirror: { seconds: SUPPORT.mirror.COOLDOWN_MS / 1000 },
  hint: { seconds: SUPPORT.hint.COOLDOWN_MS / 1000 },
  haste: { percent: percent(1 - HASTE_FACTOR) },
  slow: { percent: percent(SLOW_FACTOR - 1) },
  luck: { percent: percent(LUCK_FACTOR - 1) },
};

export function getAvailableBonuses({ bonuses, lives }) {
  return Object.keys(BONUSES).filter((key) =>
    key === 'life' ? lives < MAX_LIVES : (bonuses[key] ?? 0) < BONUSES[key].max,
  );
}

export const getHandSize = (bonuses) => HAND_SIZE + (bonuses.slot ?? 0);

export const getCoinReward = (coins, bonuses) =>
  Math.round(coins * (bonuses.luck ? LUCK_FACTOR : 1));

// What the bonuses give in the duel
export function getDuelBonuses(bonuses) {
  return {
    supports: ['mirror', 'shield', 'hint'].filter((key) => bonuses[key]),
    cooldownFactor: HASTE_FACTOR ** (bonuses.haste ?? 0),
    headStart: bonuses.headStart ?? 0,
  };
}

export function slowDown(level, bonuses) {
  const factor = SLOW_FACTOR ** (bonuses.slow ?? 0);
  return { ...level, findMs: level.findMs.map((ms) => ms * factor) };
}
